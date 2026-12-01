# CLAUDE.md

給在這個 repo 工作的程式代理（含 Claude Code 與雲端開發代理）。改網站前先讀完，再動檔案。

## 專案定位與技術棧

`slzpt.com` 是 Cloudflare Pages 靜態網站，加上 Pages Functions 與 D1。沒有前端框架，也沒有打包步驟；HTML、CSS、JS 直接放在 repo。

正式站是「孔哥物理治療師」的診所落地頁，並保留衛教筆記與生活紀錄。

```
index.html  about.html  privacy.html  404.html  _redirects（/book 暫停用 302）
notes/                 文章 HTML 與 notes/img/
assets/                clinic.css、clinic.js、engage.*、mobile.css、scripts/、img/、hero/
functions/api/         comments.js（留言）、weather.js（已停用）
lib/cms.js             db/schema.sql（留言）、db/cms.sql（後台表，介面已移除）
scripts/check-static.py   .claude/check.sh
_headers  robots.txt  sitemap.xml  llms.txt
```

- `assets/clinic.css`、`assets/clinic.js`：全站頁首、頁尾與首頁版面。首頁已改為這組版面，不再走舊的 `home-base.css` 輪播。
- 2026-12 起的視覺是「極簡雜誌風」（版面語言參考 Studio 模板 SimpleMagazine，只借排版節奏，不用對方文字、圖片、圖示或程式）：暖白底 `#FBFBF9`、字 `#111111`、次要字 `#111111a5`、細線 `#11111115`，唯一強調色赭色 `#B36F29`（小字連結用加深的 `#955A1F` 才有 4.5:1）；標題與長文 Noto Serif TC，日期、分類、按鈕 Noto Sans TC（沒加 Merriweather，因為 `/privacy` 列了載入的字型）。版心單欄 624px，精選封面 820px。樣式在 `assets/magazine.css`，載入順序 `clinic.css` → `magazine.css` → `mobile.css`（mobile 一定最後）；`clinic.css` 仍要載入（舊選擇器與 `check-static.py` 依賴的 `.site-header`／`.skip` z-index）。全站 `<body>` 加 `mz`；`/about`、`/notes/*`、`/privacy`（以及恢復後的 `/book`）另加 `t-page`。頁首（標誌、搜尋、LINE 圖示、≡ 選單）與頁尾（`#line` 社群列＋免責聲明＋回到頂端）全站同一份 HTML。首頁結構（2026-12-01 起，照最早版 94f5f0c）：頭像＋`h1` 孔哥物理治療師 → 文章 `#feed`（全部／心情／專業分享，前 6 篇＋「載入更多」）→ 關於 `#about`。首頁第一篇的封面是 `cover-placeholder` 佔位（暖灰漸層＋「封面照片待補」），等孔哥提供照片再換成 `<img>`。頁首搜尋、載入更多、進場淡入寫在 `assets/clinic.js`（非雜湊檔）；閱讀進度條只用 CSS scroll-driven animation。
- `assets/scripts/`：檔名含內容 SHA-256 前 12 碼，`_headers` 設 immutable。改檔後重算檔名並更新 HTML 引用；`check-static.py` 會對。
- 文章分享與留言：在 `notes/*.html` 的 `</head>` 前引入 `engage.css`、`engage.js`、`mobile.css`。留言對到 `<link rel="canonical">`。API 是 `functions/api/comments.js`，資料表 `db/schema.sql`。
- Cloudflare Pages 繫結：`DB`（正式 D1 `slzpt-comments`、預覽 `slzpt-comments-preview`）、`AI`（Workers AI；沒綁定或判斷失敗時，留言只靠規則過濾並公開）。不存原始 IP，只存當日雜湊。
- `functions/api/weather.js`：GET 回 410，不再把位置送到第三方。
- `lib/cms.js` 與 `db/cms.sql` 仍在 repo；`/admin` 與後台 API 已移除。不要自行接回。
- `_headers`：`script-src` 只允許 `'self'`、`'inline-speculation-rules'` 與 Cloudflare 分析腳本，且不含 `unsafe-inline`、`unsafe-eval`；`script-src-attr` 為 `'none'`。樣式仍保留 `style-src 'unsafe-inline'`。新的可執行程式放外部 JS；JSON-LD 可留在頁內。
- 線上預約**暫停**（2026-12-01 孔士硯決定：等治療所官網上線後再放回）。`book.html` 已移除，`_redirects` 以 **302** 把 `/book` 轉到 `/#line`，不要改成 301。全站不得有連到 `/book` 的入口，聯絡只留 LINE @emmsc 與 Instagram @hi_ptkong。恢復與開放步驟見 `README.md`「線上預約開關」。其他頁不得出現 `book.slzpt.com`。
- 品質閘門：`python3 scripts/check-static.py`（`.claude/check.sh` 同一支）。通過時印出 `PASS`，並附頁數與 `booking switch (open|closed)`。改版面後另跑 `scripts/check-layout.js`（需要 puppeteer-core，見 README「版面檢查」），390px 不得有水平捲動。

`robots.txt` 禁止收錄 `/api/`、`/admin/`、`/lib/`。新文章加進 `index.html` 的 `.grid` 最上方，並寫 `data-cat="note"`（專業分享）或 `data-cat="mood"`（心情）；細項規則在 `assets/scripts/index-1-*.js` 的 `CATS`。

改完先對這幾項：

- 每頁恰好一個 `h1`。除 `404.html` 外，canonical 必須是 `https://slzpt.com/` 加上不含 `.html` 的路徑。
- 檢查腳本會呼叫 `node --check` 掃 `assets/**/*.js` 與 `functions/**/*.js`。它不連網、不需安裝套件，本機要有 Node。
- 服務名稱以關於頁為準；首頁目前不放服務與費用區，若之後加回，名稱與關於頁一致，且不出現「分鐘」。
- 對外聯絡維持 LINE @emmsc 與 Instagram @hi_ptkong。不要新增電話、門牌或第三方預約連結。

- 2026-12-01 起「個人網站只留建立信任的內容」（孔士硯）：首頁只留文章與介紹（孔哥：結構和介紹照最早版本，排版用新的），不放行銷口號、服務／價格區塊與裝飾；全家像素小人預設下線（檔案仍在 repo，`check-static.py` 會顯示 `pixel family (off)`，要放回時首頁與所有文章需一起載入）；內部預覽頁 `ip-preview` 已移除並以 302 轉回首頁。資歷只寫孔哥本人提供的事實，不放評價、星等或數字宣傳。

## 品牌與文案規範

- 個人品牌是「孔哥物理治療師」（2026-11-26 起）。本名「孔士硯」留在關於頁、結構化資料（Person `name`）與專業資歷，不要拿來當全站招牌。舊品牌名「阿硯物理治療師」可留在 Person `alternateName`（搜尋延續）與留言保留字。現用暱稱「孔哥」可出現在頁面稱呼，並與「孔哥物理治療師」、「阿硯」、「阿硯物理治療師」、本名一併列為留言保留字，避免他人冒充。
- 治療所名稱是「仁士居家物理治療所」（JSON-LD 為 `MedicalClinic`）。到府主要寫桃園龜山、林口；不要自行擴大服務地區。
- 三項主力服務，名稱保持一致：徒手與運動治療、居家復健、高齡長輩與特殊體適能。
- 治療所所有療程皆為每節 50 分鐘，到府也是一節 50 分鐘。首頁目前沒有服務與費用區；若之後加回，不標示療程分鐘數。預約頁 `book.html`（恢復後）可以標 50 分鐘。林口、龜山區內到府一次 2,500 元、區內車馬費已含；區外依距離加收車馬費，詢問時告知，不寫車馬費金額。
- 語氣保持自然、真誠的台灣物理治療師口吻。不放虛構評價、星等，也不寫誇大療效。衛教附得出處；有爭議就寫還不確定。內容是衛教參考，不能取代當面評估；警訊導向先就醫。
- 不改既有文章路徑、URL 結構與 SEO metadata（title、description、canonical、Open Graph、JSON-LD、`sitemap.xml`），除非需求寫明要改。新文章路徑維持 `/notes/<slug>`，canonical 不帶 `.html`。

## 醫療資安與個資

- 絕不把病人個資、`.env`、API 金鑰或正式環境密鑰提交進 Git。案例若要上站，只用不含身分的衛教描述。
- 前端、留言、API 回應與 log 不得露出病歷、電話、住址、原始 IP 或密鑰。留言過濾已拒絕電話與連結，維持這個界線。
- `.gitignore` 已排除 `.dev.vars*`、`.wrangler/`、`node_modules/`。密鑰只放 Cloudflare 後台或本機，不寫進 HTML、JS 或說明文件。

## 跨工具協作

GitHub 上的 `main` 是唯一真相來源。本機（含 Claude Code）與雲端開發代理會同時改這個 repo。

- 每次開工前先 `git pull`，同步最新 `main`，再從 `main` 開分支。
- 改完務必 commit 並 push。功能改版走分支與 Pull Request，避免直接在 `main` 上互相覆蓋。
- 合併前先跑 `python3 scripts/check-static.py`，確認輸出 `PASS`。
- 再用 Cloudflare Pages 的分支預覽看過頁面（至少首頁、改到的文章、`/about`；`/book` 恢復後也要看），確認後才合併進 `main`。

## 部署與確認

合併進 `main` 會自動部署到正式站 `https://slzpt.com`。`*.pages.dev` 預覽已由 `_headers` 加上 `noindex`；預覽不是正式發布。

以下事項先經創辦人孔士硯確認，再動手：正式發布、網域或 DNS、D1 結構異動（`db/schema.sql`、`db/cms.sql`）、費用或療程分鐘數變更、把線上預約從 `closed` 改成 `open`。
