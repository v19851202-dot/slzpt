# slzpt
個人部落格

## 文章的分享與留言

每篇 `notes/*.html` 文章在 `</head>` 前加入以下資源，文章底部就會出現「分享這篇」與「留言」（2026-12 雜誌版起，`clinic.css`、`magazine.css` 放在 `mobile.css` 前面，`mobile.css` 仍是最後一行）：

```html
<link rel="stylesheet" href="/assets/engage.css">
<script src="/assets/engage.js?v=20261129-a" defer></script>
<link rel="stylesheet" href="/assets/clinic.css?v=20261201-mz">
<link rel="stylesheet" href="/assets/magazine.css?v=20261201-a">
<link rel="stylesheet" href="/assets/mobile.css">
```

`/assets/mobile.css` 是手機版閱讀優化（600px 以下生效）：內文 17px、次要文字至少 13px、按鈕與連結至少 44px 高、輸入框 16px。要放在 `</head>` 前**最後一行**，才能蓋過頁面內的樣式。

- 區塊會自動放在最後一個 `a.back`（文末「← 回到所有文章」）連結前面；文章要有 `<link rel="canonical">`，留言才能對應到那一篇。
- 留言 API：`functions/api/comments.js`；資料表：`db/schema.sql`。
- Cloudflare Pages 繫結：`DB`（正式站 D1 `slzpt-comments`、預覽站 `slzpt-comments-preview`）、`AI`（Workers AI）。
- 過濾：機器人陷阱、送出太快、洗版限制、禁止連結與電話、廣告關鍵字，再由 Workers AI 判斷廣告、無關、攻擊性留言；被擋的留言存成 `status = 'blocked'`，不會公開。AI 沒有綁定或判斷失敗時，留言直接公開（只靠規則過濾）。

## CSP 與首頁媒體

- `_headers` 強制限制腳本為同源及 Cloudflare 分析腳本，不允許 inline JavaScript、事件屬性或 eval。新增可執行程式須放在外部 JS，不能直接插入 `<script>程式碼</script>`。JSON-LD 仍保留為結構化資料。
- `assets/scripts/` 的檔名含內容 SHA-256 前 12 碼，使用 immutable 快取；修改檔案後須重新計算名稱並更新 HTML 引用。`python3 scripts/check-static.py` 會檢查。
- `assets/hero.js`：手機與電腦都自動輪播並播放影片，沒有暫停按鈕；只有分頁在背景或系統開啟「減少動態效果」時停止。輪到某張時才載入該張 MP4。可用方向鍵切換。
- 影片與封面以最高畫質輸出（H.264 CRF 16、原始解析度與影格率；封面 WebP 品質 100）。
- 舊首頁樣式 `assets/home-base.css`、`theme.css`、`theme-m.css` 與 `hero.js` 目前沒有頁面引用（2026-12 雜誌版首頁改用 `clinic.css` → `magazine.css` → `mobile.css`），檔案保留。
- 天氣 API 已停用，回傳 410，不再傳送大略位置至第三方。
- `_headers` 對新的 pages.dev 正式與預覽部署加上 noindex；舊部署不會因此自動更新或變成私密。正式替代域名轉址、歷史預覽存取限制、WAF、正式／預覽 DB 隔離與備份，須在 Cloudflare 後台管理。

## 文章分類（大分類 + 細項自動分類）

首頁貼文分兩個大分類，點了才會展開細項按鈕：

- `data-cat="note"` 專業分享：頸肩・背痛、肩・肘・手、髖・膝・踝、術後復健、運動訓練、CSCS 筆記、其他
- `data-cat="mood"` 心情：騎車、爬山・露營、工作日常、生活碎念

新增文章時，只要在 `index.html` 的 `.grid` 最上面加一張卡片並寫好 `data-cat`，**細項會依卡片標題與摘要的關鍵字自動判斷**，日期前也會自動補上細項名稱。沒有文章的細項不會顯示。

- 規則在首頁引用的 `assets/scripts/index-1-*.js` 的 `CATS`（每個細項一行 `{ id, name, re }`）；陣列順序就是按鈕順序，標 `first: true` 的優先比對。
- 自動判斷不對時，在卡片加 `data-sub="細項代號"` 強制指定，例如 `data-sub="lower"`。
- 網址可直接開到分類，例如 `https://slzpt.com/#note/spine`。

## 線上預約開關

### 目前：暫停（2026-12-01 起）

孔士硯決定：「預約先暫時不放，等治療所官網上線後個人網站預約再放上去」。所以：

- `book.html` 已從 repo 移除（原始檔留在 git 歷史，最後版本在 commit `c5e16e3`）。
- `_redirects` 把 `/book`、`/book/`、`/book.html` 用 **302** 暫時轉到首頁聯絡區 `/#line`。之後要放回，**不要改成 301**。
- 全站已拿掉預約入口：頁首「預約」、手機常駐「預約」、首頁第一屏與服務卡片、加 LINE 區的預約按鈕、頁尾「預約」，以及 `/about` 的「預約諮詢」。聯絡方式（LINE @emmsc、Instagram @hi_ptkong）都保留。
- `scripts/check-static.py` 在沒有 `book.html` 時會顯示 `booking switch (paused)`，並擋下任何連到 `/book` 的連結、301 轉址，以及 sitemap 裡的 `/book`。

### 恢復 /book（治療所官網上線、孔哥同意後）

1. 拿回原始頁面：`git show c5e16e3:book.html > book.html`
2. 刪掉 `_redirects` 裡的三行 `/book` 轉址。檔案只剩註解的話，可以整個刪掉。
3. 把入口加回來。可以參考 commit `c5e16e3` 的 `index.html`、`about.html`、`notes/*.html`、`privacy.html`、`404.html`：
   - 頁首的 `<a class="nav-cta" href="/book">預約</a>`
   - 手機常駐的 `nav-quick`
   - 頁尾的 `<a href="/book">預約</a>`
   - 首頁第一屏「加 LINE 預約」、服務卡片按鈕、加 LINE 區按鈕
   - `/about` 的「預約：預約諮詢」
   - `assets/clinic.css` 裡 `.nav-line` 改回描邊樣式
4. 把 `scripts/test-pixel-family.js` 的 `/book` 檢查加回去。
5. 跑 `.claude/check.sh`，應該顯示 `booking switch (closed)`。這時頁面仍是 `noindex`，也不進 sitemap。

### 開放線上預約（之後 /book 已恢復時）

clinic-booking 已部署到 `https://book.slzpt.com`、改期取消的本人驗證也補上之後：

1. 把 `book.html` 裡 `data-booking="closed"` 那一整塊換成：
   ```html
   <div class="status" data-booking="open">
     <b>選時段、留下姓名電話就完成</b>
     <p>送出後我會打電話跟你確認。不方便上網的話，也可以用 LINE 約。</p>
     <a class="btn" href="https://book.slzpt.com">開始線上預約</a>
     <p><a href="https://line.me/R/ti/p/@emmsc" rel="noopener" target="_blank">或用 LINE 預約（@emmsc）</a></p>
   </div>
   ```
2. 刪掉 `<meta name="robots" content="noindex">`，並把 `https://slzpt.com/book` 加進 `sitemap.xml`。
3. 跑 `.claude/check.sh`，應該顯示 `booking switch (open)`。

品質閘門：`.claude/check.sh`（= `python3 scripts/check-static.py`）。

## 版面檢查（手機 390px）

`scripts/check-layout.js` 用無頭 Chrome 打開首頁、`notes/*`、`/about`、`/privacy`，在 390px 寬檢查沒有水平捲動、console 沒有 CSP 違規或 JS 錯誤，並測首頁「載入更多」與搜尋。CSP 從 `_headers` 讀出，攔截 HTML 回應時加上，跟正式站一致。失敗會 exit 1。

- **需要 `puppeteer-core` 與本機 Chrome**（不放進 `check-static.py`，那支必須不連網、不需安裝套件）。
- 先開支援「不帶 `.html` 網址」的本機伺服器，再執行：
  ```bash
  PUPPETEER_CORE=/path/to/node_modules/puppeteer-core CHROME=/usr/bin/google-chrome \
    node scripts/check-layout.js http://localhost:8812
  ```

