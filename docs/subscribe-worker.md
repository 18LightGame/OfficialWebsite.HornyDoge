# 訂閱表單與 Worker

全站 8 頁的訂閱表單（`js/subscribe.js`）送到本 repo `worker/` 的 Cloudflare Worker `hornydoge-subscribe`，
由 Worker 驗證 Turnstile 後寫進 Mailchimp。程式沿用 18Light 官網的 `18light-subscribe`（另加了已訂閱者補標籤），但是兩支獨立的 Worker，
各自有自己的允許來源、Turnstile widget、Mailchimp 名單與標籤，改其中一支不影響另一支。

## 設定一覽

| 項目 | 值 | 設在哪裡 |
| --- | --- | --- |
| Worker 網址 | `https://hornydoge-subscribe.a271954.workers.dev` | `js/subscribe.js` 的 `ENDPOINT` |
| Turnstile Site Key（公開） | `0x4AAAAAAGy2ZWYH-INf2Mn0`（widget `hornydoge-website-subscribe`） | `js/subscribe.js` 的 `TURNSTILE_SITE_KEY` |
| 允許來源 | `https://hornydoge.cc`、`https://www.hornydoge.cc` | `worker/wrangler.toml` 的 `ALLOWED_ORIGINS` |
| Mailchimp audience | `5392d2dd4e`（「Horny Doge Game」，HornyDoge 專用，2026-12-18 起） | `worker/wrangler.toml` 的 `MAILCHIMP_LIST_ID` |
| 標籤 | `HornyDoge` | `worker/wrangler.toml` 的 `MAILCHIMP_TAGS` |
| 訂閱狀態 | `subscribed`（直接加入名單，不寄確認信） | `worker/wrangler.toml` 的 `SUBSCRIBE_STATUS` |
| 機密 | `MAILCHIMP_API_KEY`、`TURNSTILE_SECRET_KEY` | 只存在 Cloudflare 的 Worker secret，不進 repo |

部署與 secret 設定步驟見 [worker/README.md](../worker/README.md)。`worker/` 不會上傳到 Cloudflare Pages（`scripts/build.mjs` 只複製網站檔案）。

## 前端行為

- 只有 `hornydoge.cc`、`www.hornydoge.cc` 會載入 Turnstile 並真的送出；本機與 `*.pages.dev` 等其他網址只顯示「預覽環境」，所以 `ALLOWED_ORIGINS` 不用加 `pages.dev`。
- 送出欄位：`email`、`lname`（暱稱）、`company`（honeypot）、`elapsed`（停留毫秒數）、`token`（Turnstile）。

## 注意事項

- **獨立名單**：2026-12-18 起寫進 HornyDoge 自己的 audience「Horny Doge Game」（`5392d2dd4e`），不再與 18Light 共用（舊的共用名單是 `2633d14e4a`，之前在那裡訂閱、帶 `HornyDoge` 標籤的人沒有搬過來，要合併請在 Mailchimp 後台匯出匯入）。
  新訂閱者一樣加上 `HornyDoge` 標籤。已在名單裡的信箱會得到 `Member Exists`，Worker 會另外呼叫
  `POST /lists/{list_id}/members/{subscriber_hash}/tags` 把標籤設為 active，再回「已訂閱」。
  這支 API 只改標籤，**不會改變訂閱狀態**，已退訂的人不會被重新訂閱。補標籤失敗時使用者一樣看到「已訂閱」，錯誤只記在 Worker log
  （`npx wrangler tail hornydoge-subscribe` 可看到 `add tags failed`）。這是 HornyDoge 才有的行為，18Light 的 Worker 沒有改。
- **歡迎信**：Worker 本身不寄信。要寄歡迎信，在 Mailchimp 的「Horny Doge Game」名單設定自動化。
- **自訂路徑**：網站改由 Cloudflare Pages 提供後，可以改用 `hornydoge.cc/api/subscribe` 這類路徑（Pages Functions 或 Worker route），目前仍走 workers.dev，前端不用改。
