(function () {
  var btn = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.site-nav');
  if (btn && nav) {
    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
    }
    btn.addEventListener('click', function () {
      setOpen(!nav.classList.contains('is-open'));
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  var cards = document.querySelectorAll('.svc-card');
  if (!cards.length) return;
  function select(card) {
    cards.forEach(function (c) {
      var on = c === card;
      c.classList.toggle('is-on', on);
      var tab = c.querySelector('.svc-tab');
      if (tab) tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  cards.forEach(function (card) {
    var tab = card.querySelector('.svc-tab');
    if (!tab) return;
    tab.addEventListener('click', function () { select(card); });
  });
})();

(function () {
  // 頁首搜尋（2026-12 雜誌版）：首頁直接套用 #q 的搜尋（index-1 的邏輯），其他頁帶到 /?q=…#feed。
  var q = document.getElementById('q');
  var feed = document.getElementById('feed');
  function run(term) {
    if (!q) return;
    q.value = term;
    q.dispatchEvent(new Event('input', { bubbles: true }));
    if (feed) feed.scrollIntoView({ block: 'start' });
  }
  document.querySelectorAll('form.mz-search').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      var input = form.querySelector('input[name="q"]');
      var term = input ? input.value.trim() : '';
      if (q) {
        e.preventDefault();
        run(term);
        var nav = document.querySelector('.site-nav.is-open');
        var t = document.querySelector('.nav-toggle');
        if (nav && t) t.click();
      } else if (!term) {
        e.preventDefault();
        location.href = '/#feed';
      }
    });
  });
  if (q) {
    var m = location.search.match(/[?&]q=([^&]*)/);
    if (m) {
      var term = '';
      try { term = decodeURIComponent(m[1].replace(/\+/g, ' ')).trim(); } catch (err) {}
      document.querySelectorAll('form.mz-search input[name="q"]').forEach(function (i) { i.value = term; });
      if (term) run(term);
      try { history.replaceState(null, '', location.pathname + '#feed'); } catch (err) {}
    }
    // 頁首搜尋框與列表上方的 #q 同步顯示
    q.addEventListener('input', function () {
      document.querySelectorAll('form.mz-search input[name="q"]').forEach(function (i) {
        if (i !== document.activeElement) i.value = q.value;
      });
    });
  }
})();

(function () {
  // 載入更多：一開始顯示前 6 篇；搜尋或篩選時直接顯示全部符合者。
  var grid = document.querySelector('.grid');
  var more = document.querySelector('.mz-more');
  var q = document.getElementById('q');
  if (!grid || !more) return;
  var LIMIT = 6, expanded = false;
  function filtering() {
    var pressed = document.querySelector('.tab[aria-pressed="true"]');
    return (q && q.value.trim() !== '') || (pressed && pressed.getAttribute('data-filter') !== 'all');
  }
  function update() {
    var posts = grid.querySelectorAll(':scope > [data-cat]');
    var collapse = !expanded && !filtering();
    var shown = 0, hiddenCount = 0;
    posts.forEach(function (p) {
      var extra = false;
      if (!p.hidden) {
        shown++;
        extra = collapse && shown > LIMIT;
        if (extra) hiddenCount++;
      }
      p.classList.toggle('is-more', extra);
    });
    more.hidden = hiddenCount === 0;
  }
  more.addEventListener('click', function () {
    expanded = true;
    var first = grid.querySelector(':scope > .is-more');
    update();
    if (first) {
      var link = first.querySelector('a[href]') || first;
      link.focus({ preventScroll: true });
    }
  });
  if (q) q.addEventListener('input', update);
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.tab, .subtab')) update();
  });
  update();
})();

(function () {
  // 進場淡入：JS 啟動後才加隱藏 class，沒有 JS 或減少動態時內容直接可見。
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var items = document.querySelectorAll('.mz-post, .mz-reveal-on');
  if (!items.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach(function (el) {
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; // 第一屏已看得到的不再藏
    el.classList.add('mz-reveal');
    io.observe(el);
  });
})();
