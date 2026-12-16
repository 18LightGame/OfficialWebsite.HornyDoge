# 訂閱表單與 Worker

全站 8 頁的訂閱表單（`js/subscribe.js`）送到本 repo `worker/` 的 Cloudflare Worker `hornydoge-subscribe`，
由 Worker 驗證 Turnstile 後寫進 Mailchimp。程式沿用 18Light 官網的 `18light-subscribe`（另加了已訂閱者補標籤），但是兩支獨立的 Worker，
各自有自己的允許來源、Turnstile widget 與標籤，改其中一支不影響另一支。

## 設定一覽

| 項目 | 值 | 設在哪裡 |
| --- | --- | --- |
| Worker 網址 | `https://hornydoge-subscribe.a271954.workers.dev` | `js/subscribe.js` 的 `ENDPOINT` |
| Turnstile Site Key（公開） | `0x4AAAAAAGy2ZWYH-INf2Mn0`（widget `hornydoge-website-subscribe`） | `js/subscribe.js` 的 `TURNSTILE_SITE_KEY` |
| 允許來源 | `https://hornydoge.cc`、`https://www.hornydoge.cc` | `worker/wrangler.toml` 的 `ALLOWED_ORIGINS` |
| Mailchimp audience | `2633d14e4a`（與 18Light 共用） | `worker/wrangler.toml` 的 `MAILCHIMP_LIST_ID` |
| 標籤 | `HornyDoge` | `worker/wrangler.toml` 的 `MAILCHIMP_TAGS` |
| 訂閱狀態 | `subscribed`（直接加入名單，不寄確認信） | `worker/wrangler.toml` 的 `SUBSCRIBE_STATUS` |
| 機密 | `MAILCHIMP_API_KEY`、`TURNSTILE_SECRET_KEY` | 只存在 Cloudflare 的 Worker secret，不進 repo |

部署與 secret 設定步驟見 [worker/README.md](../worker/README.md)。`worker/` 不會被複製到 GitHub Pages（見 `.github/workflows/deploy.yml`）。

## 前端行為

- 只有 `hornydoge.cc`、`www.hornydoge.cc`（含 `/dev/`）會載入 Turnstile 並真的送出；本機與其他網址只顯示「預覽環境」。
- 送出欄位：`email`、`lname`（暱稱）、`company`（honeypot）、`elapsed`（停留毫秒數）、`token`（Turnstile）。

## 注意事項

- **共用名單**：與 18Light 共用同一個 audience，靠 `HornyDoge` 標籤分辨來源。
  已在名單裡的信箱會得到 `Member Exists`，Worker 會另外呼叫
  `POST /lists/{list_id}/members/{subscriber_hash}/tags` 把 `HornyDoge` 標籤設為 active，再回「已訂閱」，
  所以既有的 18Light 訂閱者在這裡訂閱也會被標記。這支 API 只改標籤，**不會改變訂閱狀態**，
  已退訂的人不會被重新訂閱。補標籤失敗時使用者一樣看到「已訂閱」，錯誤只記在 Worker log
  （`npx wrangler tail hornydoge-subscribe` 可看到 `add tags failed`）。
  這是 HornyDoge 才有的行為，18Light 的 Worker 沒有改。
- **歡迎信**：Worker 本身不寄信。Mailchimp 後台若有針對整個 audience 的歡迎信自動化，
  HornyDoge 的新訂閱者也會收到；要分開寄，自動化的觸發條件要改用標籤篩選。
- **自訂路徑**：`hornydoge.cc` 的 zone 在同一個 Cloudflare 帳號，但網站放在 GitHub Pages，
  要用 `hornydoge.cc/api/subscribe` 這類路徑，DNS 必須改成經過 Cloudflare 代理，目前不採用。
