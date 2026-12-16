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

## 進站流程

`js/entry.js` 在 `<body>` 最前面載入：年齡確認 → 入場動畫 → 內容。內容預設隱藏，通過後才顯示。

- 未滿 18 歲或按取消會跳轉到 `LEAVE_URL`。
- 生日不儲存也不送出。勾選「今日不再顯示」時只記通過日期，沒勾選時只在同一個分頁內有效。
- 入場動畫每個分頁工作階段播一次，可略過；圖片 1 秒內沒載到就直接進站。
- 本機要重看時，清除該網址的 localStorage 與 sessionStorage，或開無痕視窗。

## 動態效果

- `js/site.js`：選單、輪播、柴犬逐格動畫、主視覺視差。
- `js/projectm.js`：ProjectM 剪影的 WebGL 網格動態，擺動位置在 `BONES`。

動畫離開畫面或分頁隱藏時暫停；系統設定「減少動態效果」時全部停用。

## 部署

推送到 `main` 會**自動上線**到網站根目錄，推送到 `dev` 會更新 `/dev/`，兩者都發布到 `gh-pages` 分支。
GitHub Pages 的來源要設為 `gh-pages` 分支的 `/`。

這個 repo 是公開的，不要提交原始素材（PSD、PSB 等）或金鑰。

## 訂閱

與 18Light 官網共用同一支 Cloudflare Worker，上線前 Worker 需要調整，見 [docs/subscribe-worker.md](docs/subscribe-worker.md)。
