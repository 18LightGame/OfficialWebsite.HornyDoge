# 色色柴犬遊戲工作室 官方網站

純靜態 HTML / CSS / JavaScript，沒有建置步驟，部署在 GitHub Pages（hornydoge.cc）。

## 本機預覽

```bash
npx serve .
# 或
php -S 127.0.0.1:8123
```

本機送出訂閱表單只會顯示「預覽環境」，不會打到正式的訂閱服務。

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
新增頁面時，同步更新 `sitemap.xml`；新增根目錄檔案時，也要加進 `.github/workflows/deploy.yml` 的複製清單。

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

## 部署

推送到 `main` 會**自動上線**到網站根目錄，推送到 `dev` 會更新 `/dev/`，兩者都發布到 `gh-pages` 分支。
GitHub Pages 的來源要設為 `gh-pages` 分支的 `/`。

這個 repo 是公開的，不要提交原始素材（PSD、PSB 等）或金鑰。

## 訂閱

表單送到本 repo `worker/` 的 Cloudflare Worker（`hornydoge-subscribe`），再寫進 Mailchimp，見 [docs/subscribe-worker.md](docs/subscribe-worker.md)。
