#!/usr/bin/env node
// 版面檢查（需要 puppeteer-core 與本機 Chrome；不放進 check-static.py，因為那支必須不連網、不需安裝套件）。
// 用法：
//   1. 先開本機伺服器（要支援不帶 .html 的網址），例如：python3 <serve.py> . 8812
//   2. node scripts/check-layout.js [網址根，預設 http://localhost:8812]
// 環境變數：PUPPETEER_CORE（puppeteer-core 路徑，預設 require('puppeteer-core')）、CHROME（預設 /usr/bin/google-chrome）。
// 檢查：首頁、notes/*、/about、/privacy 在 390px 寬沒有水平捲動；console 沒有 CSP 違規或 JS 錯誤；
// 首頁「載入更多」與搜尋可用。CSP 從 _headers 讀出，用請求攔截加在 HTML 回應上，跟正式站一致。
// 任何一項失敗就 exit 1。
const fs = require('fs');
const path = require('path');
const puppeteer = require(process.env.PUPPETEER_CORE || 'puppeteer-core');

const root = path.resolve(__dirname, '..');
const base = (process.argv[2] || 'http://localhost:8812').replace(/\/$/, '');
const csp = fs.readFileSync(path.join(root, '_headers'), 'utf8')
  .split('\n').map(l => l.trim()).find(l => l.startsWith('Content-Security-Policy:'))
  .split(':').slice(1).join(':').trim()
  .replace(/;\s*upgrade-insecure-requests/, ''); // 本機是 http，不升級
const notes = fs.readdirSync(path.join(root, 'notes')).filter(f => f.endsWith('.html')).sort()
  .map(f => '/notes/' + f.replace(/\.html$/, ''));
const pages = ['/', ...notes, '/about', '/privacy'];
// 本機沒有 Pages Functions 與外部網路：留言 API、Google Fonts、Cloudflare 分析載入失敗不算錯。
const IGNORE = /\/api\/|fonts\.googleapis\.com|fonts\.gstatic\.com|cloudflareinsights\.com/;

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const failures = [];
  for (const url of pages) {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const problems = [];
    await page.setRequestInterception(true);
    page.on('request', async req => {
      if (req.resourceType() !== 'document' || !req.url().startsWith(base)) {
        if (/^https?:/.test(req.url()) && !req.url().startsWith(base)) return req.abort();
        return req.continue();
      }
      try {
        const res = await fetch(req.url());
        const headers = {};
        res.headers.forEach((v, k) => { headers[k] = v; });
        headers['content-security-policy'] = csp;
        req.respond({ status: res.status, headers, body: Buffer.from(await res.arrayBuffer()) });
      } catch (e) { req.abort(); }
    });
    page.on('pageerror', e => problems.push('JS 錯誤：' + e.message));
    page.on('console', msg => {
      const text = msg.text();
      const loc = (msg.location() && msg.location().url) || '';
      if (/Content Security Policy|Refused to (execute|load|apply)/i.test(text)) return problems.push('CSP：' + text);
      if (msg.type() === 'error' && !IGNORE.test(loc) && !IGNORE.test(text) && !/net::ERR_FAILED|ERR_BLOCKED_BY_CLIENT/.test(text)) problems.push('console error：' + text + (loc ? ' @ ' + loc : ''));
    });
    await page.evaluateOnNewDocument(() => {
      document.addEventListener('securitypolicyviolation', e => console.error('Content Security Policy violation: ' + e.violatedDirective + ' ' + e.blockedURI));
    });
    await page.goto(base + url, { waitUntil: 'networkidle0', timeout: 60000 }).catch(e => problems.push('載入失敗：' + e.message));
    // 打開選單再量一次，確認選單面板也不會撐出水平捲動
    const widths = await page.evaluate(() => {
      const out = [document.documentElement.scrollWidth];
      const t = document.querySelector('.nav-toggle');
      if (t) { t.click(); out.push(document.documentElement.scrollWidth); t.click(); }
      return out;
    });
    if (Math.max(...widths) > 390) problems.push('水平捲動：scrollWidth=' + widths.join('/'));
    if (url === '/') {
      const r = await page.evaluate(() => {
        const vis = () => [...document.querySelectorAll('.grid > [data-cat]')].filter(p => p.offsetParent !== null).length;
        const total = document.querySelectorAll('.grid > [data-cat]').length;
        const more = document.querySelector('.mz-more');
        const before = vis();
        more.click();
        const after = vis();
        const q = document.getElementById('q');
        q.value = 'CSCS'; q.dispatchEvent(new Event('input', { bubbles: true }));
        const searched = vis();
        const expect = [...document.querySelectorAll('.grid > [data-cat]')].filter(p => p.textContent.toLowerCase().includes('cscs')).length;
        return { before, after, total, searched, expect, line: !!document.getElementById('line') };
      });
      if (!(r.before === Math.min(6, r.total) && r.after === r.total)) problems.push('載入更多：' + JSON.stringify(r));
      if (r.searched !== r.expect) problems.push('搜尋：' + JSON.stringify(r));
      if (!r.line) problems.push('缺少 #line（/book 302 的落點）');
      // 從其他頁的頁首搜尋帶過來：/?q=…
      const p2 = await browser.newPage();
      await p2.setViewport({ width: 390, height: 844 });
      await p2.goto(base + '/?q=' + encodeURIComponent('腳踝'), { waitUntil: 'networkidle0' });
      const n = await p2.evaluate(() => [...document.querySelectorAll('.grid > [data-cat]')].filter(p => p.offsetParent !== null).length);
      if (n !== 1) problems.push('頁首搜尋 ?q=腳踝 應只剩 1 篇，實際 ' + n);
      await p2.close();
    }
    console.log((problems.length ? 'FAIL ' : 'ok   ') + url + '  scrollWidth=' + widths.join('/'));
    problems.forEach(p => console.log('     - ' + p));
    if (problems.length) failures.push(url);
    await page.close();
  }
  await browser.close();
  if (failures.length) { console.log('LAYOUT FAIL: ' + failures.join(', ')); process.exit(1); }
  console.log('LAYOUT PASS: ' + pages.length + ' pages at 390px, no horizontal scroll, no CSP/JS errors');
})().catch(e => { console.error(e); process.exit(1); });
