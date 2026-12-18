# 色色柴犬遊戲工作室 官方網站

純靜態 HTML / CSS / JavaScript，部署在 Cloudflare Pages（專案 `hornydoge`，https://hornydoge.pages.dev/ ，正式網域 hornydoge.cc），從本機用 wrangler 上傳，不經過 GitHub。

## 本機預覽

```bash
npx serve .
# 或
php -S 127.0.0.1:8123
```

本機與 `*.pages.dev` 送出訂閱表單只會顯示「預覽環境」，不會打到正式的訂閱服務。

第一次 clone 後先 `npm install`，再 `npm run private-media` 產生 `images/private/` 與 `videos/private/`（見下方「不進 git 的配圖與預告片」）。

## 頁面

| 中文 | 英文 | 內容 |
| --- | --- | --- |
| `index.html` | `en.html` | 首頁 |
| `DormManager.html` | `DormManager_en.html` | 管理員的窺視 |
| `OfficeWorker.html` | `OfficeWorker_en.html` | 辦公室的窺視 |
| `ProjectM.html` | `ProjectM_en.html` | ProjectM |

頁首、頁尾與訂閱表單在每一頁各有一份，修改時 8 頁要一起改。
還沒有網址的社群圖示標了 `data-link-missing`，補上時把 `<span>` 換成 `<a href="...">`。

## SEO

標題、描述、分享預覽（Open Graph）、`hreflang` 與結構化資料（JSON-LD）寫在每頁的 `<head>`，改描述時 `description`、`og:description` 與 JSON-LD 三處要一致。
Cloudflare Pages 會把 `xxx.html` 308 轉址到 `xxx`，所以 canonical、`og:url`、`hreflang`、JSON-LD 與 `sitemap.xml` 的網址都寫無副檔名（例如 `https://hornydoge.cc/DormManager`）。
新增頁面時，同步更新 `sitemap.xml`；新增根目錄檔案（非 `.html`）時，也要加進 `scripts/build.mjs` 的 `FILES`。

## 進站流程

`js/entry.js` 在 `<body>` 最前面載入：載入動畫 → 年齡確認 → 揭幕進站。內容預設隱藏，通過後才顯示。

- 載入動畫每個分頁工作階段播一次，約 2 到 3 秒，可略過（略過後仍要確認年齡）。進度條反映這一頁圖片的實際載入，動畫圖片 1 秒內沒載到就跳過動畫。
- 通過後記下當天日期，當天換頁、開新分頁或重開瀏覽器都不再詢問，隔天重新詢問。生日不儲存也不送出。
- 未滿 18 歲或按取消會跳轉到 `LEAVE_URL`，不記錄。按上一頁可以回來，回來時仍停在年齡確認，生日要重新選。
- 本機要重看時，清除該網址的 localStorage 與 sessionStorage，或開無痕視窗。

## 動態效果

- `js/site.js`：選單、輪播、柴犬逐格動畫、主視覺視差。
- `js/projectm.js`：ProjectM 剪影的 WebGL 網格動態，擺動位置在 `BONES`。

兩款「窺視」遊戲頁主視覺以下的材質與裝飾在 `css/peeping.css` 與 `images/deco_*.svg`，只有那 4 頁載入。

動畫離開畫面或分頁隱藏時暫停；系統設定「減少動態效果」時全部停用。

## 部署（Cloudflare Pages，本機上傳）

網站由 Cloudflare Pages 專案 `hornydoge` 提供（Direct Upload，沒有接 Git），**推送到 GitHub 不會更新網站**，每次上線都在本機執行：

```bash
npm install                # 第一次
npm run private-media      # images/private/、videos/private/ 不存在或素材有更新時（也可分開跑 private-images / private-videos）
npm run deploy             # = node scripts/build.mjs + npx wrangler pages deploy dist --project-name hornydoge --branch main
```

- `scripts/build.mjs` 用白名單把根目錄的 `*.html`、`css/`、`js/`、`images/`（含 `images/private/`）、`videos/`（含 `videos/private/`）、`robots.txt`、`sitemap.xml`、`_headers` 複製到 `dist/`，
  並檢查頁面引用的圖片、影片、封面圖、CSS、JS 都存在；`素材/`、`worker/`、`docs/`、`scripts/`、`.github/` 等不會上傳。`dist/` 不進 git。
- wrangler 要先登入 Cloudflare 帳號 `c7a69edbf9c7edf7a09d5c807e0c535e`（`npx wrangler login`）。
- `--branch main` 是正式環境；改成其他分支名稱會變成預覽部署（`<分支>.hornydoge.pages.dev`），不影響正式網站。
- 沒有 `404.html` 時 Cloudflare Pages 會把所有不存在的路徑回首頁（200），所以根目錄要保留 `404.html`。
- 2026-12-18 起 hornydoge.cc 與 www.hornydoge.cc 綁在 Pages 專案上（DNS 兩筆 CNAME 指向 `hornydoge.pages.dev`，Proxied）。GitHub Pages 已關閉，部署 workflow 與 `CNAME` 已移除；`gh-pages` 分支是舊站的備份，沒有在用。
- 回滾：Cloudflare Dashboard → Workers & Pages → hornydoge → Deployments，選舊版本 Rollback。

這個 repo 是公開的，不要提交原始素材（PSD、PSB、原片 MP4 等）、`images/private/`、`videos/private/` 或金鑰。

### 不進 git 的配圖與預告片

尺度較高的配圖與預告片放在 `images/private/` 與 `videos/private/`（`.gitignore` 已排除），只隨本機部署上傳到 Cloudflare Pages，**不能 commit 或推到 GitHub**。

- 配圖由 `npm run private-images`（`scripts/private-images.mjs`）從本機 `素材/` 產生，規格比照其他配圖（寬 1280 WebP q80、縮圖 340x154 q72）。
- 預告片由 `npm run private-videos`（`scripts/private-videos.mjs`）從本機 `素材/` 轉檔產生：720p H.264 High@4.0（`yuv420p`）+ AAC 128kbps、`-crf 24 -maxrate 1600k -bufsize 3200k`、`-movflags +faststart`（確保單檔遠低於 Cloudflare Pages 25 MiB 上限且 4G 行動網路透過 HTTP Range 206 秒開串流），同時擷取 WebP 封面與縮圖；若目標檔比來源檔新會自動跳過（加 `-- --force` 可強制重轉）。

| 檔案 | 素材 | 位置 |
| --- | --- | --- |
| `images/private/dorm_cctv_tc`、`dorm_cctv_en`（含縮圖） | 管理員的窺視 `ss_142b8…`（中）、`ss_8de8f…`（英） | 管理員頁輪播第 3 張、「紳士俱樂部」配圖 |
| `images/private/dorm_event`（含縮圖） | 管理員的窺視 `ss_e7291…` | 管理員頁輪播第 5 張（中英共用） |
| `images/private/dorm_cast` | 管理員的窺視 `螢幕擷取畫面 2026-12-10 162332.png` | 管理員頁「遊戲簡介」配圖（中英共用） |
| `videos/private/dorm_trailer.mp4` + `images/private/dorm_trailer_{poster,thumb}.webp` | 管理員的窺視 `預告片/PeepingDormManager_Trailer.mp4` | 管理員頁輪播第 2 格預告片（中英共用） |
| `videos/private/office_trailer_tc.mp4` + `images/private/office_trailer_tc_{poster,thumb}.webp` | 辦公室的窺視 `預告片/PeepingOfficeWorker_Trailer_CN.mp4` | 辦公室頁中文版輪播第 2 格預告片 |
| `videos/private/office_trailer_en.mp4` + `images/private/office_trailer_en_{poster,thumb}.webp` | 辦公室的窺視 `預告片/PeepingOfficeWorker_Trailer_EN.mp4` | 辦公室頁英文版輪播第 2 格預告片 |

新增時先確認 `git status` 不會出現這些圖檔與影片檔。

## 訂閱

表單送到本 repo `worker/` 的 Cloudflare Worker（`hornydoge-subscribe`），再寫進 Mailchimp 名單「Horny Doge Game」（`5392d2dd4e`，與 18Light 分開），見 [docs/subscribe-worker.md](docs/subscribe-worker.md)。
