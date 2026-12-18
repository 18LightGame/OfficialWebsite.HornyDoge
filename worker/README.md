# 訂閱代理 Worker（hornydoge-subscribe）

把 Mailchimp 的 audience id / API key 從前端搬到伺服器端，並在中間加上
Turnstile、honeypot、停留時間與速率限制，讓機器人無法直接打 Mailchimp。

程式沿用 18Light 官網的 `18light-subscribe`，是同帳號下另一支獨立的 Worker。
差別是已在名單裡的信箱（`Member Exists`）會補上 `MAILCHIMP_TAGS` 的標籤，不改變訂閱狀態。

| 項目 | 值 |
| --- | --- |
| 網址 | `https://hornydoge-subscribe.a271954.workers.dev` |
| Mailchimp audience | `5392d2dd4e`「Horny Doge Game」（HornyDoge 專用，新訂閱者加標籤 `HornyDoge`） |
| Turnstile widget | `hornydoge-website-subscribe`（網域 `hornydoge.cc`，Managed） |
| 允許來源 | `https://hornydoge.cc`、`https://www.hornydoge.cc` |
| 速率限制 | 未開（未綁 KV，自動略過） |

## 部署

```bash
cd worker
npx wrangler login          # 未登入時
npx wrangler deploy
```

第一次部署後設定兩個 secret（值只輸入在終端機，不要寫進任何檔案或 commit）：

```bash
npx wrangler secret put MAILCHIMP_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
```

- Mailchimp API key：Account → Extras → API keys。
- Turnstile Secret Key：Cloudflare Dashboard → Turnstile → `hornydoge-website-subscribe`。

前端的 Turnstile Site Key 與 Worker 網址寫在 `../js/subscribe.js` 最上面。

### （選用）開啟速率限制

```bash
npx wrangler kv namespace create RATE_LIMIT
```

把回傳的 id 填進 `wrangler.toml` 的 `[[kv_namespaces]]` 區塊並解除註解，再部署一次。

## 驗證有擋住

```bash
# 預檢：允許的來源會帶 Access-Control-Allow-Origin
curl -i -X OPTIONS https://hornydoge-subscribe.a271954.workers.dev \
  -H "Origin: https://hornydoge.cc" -H "Access-Control-Request-Method: POST"

# 沒有 Turnstile token
curl -X POST https://hornydoge-subscribe.a271954.workers.dev \
  -H "Origin: https://hornydoge.cc" -H "content-type: application/json" \
  -d '{"email":"test@example.com","elapsed":9999}'
# → {"ok":false,"code":"captcha_required"}

# 來源不在允許清單
curl -X POST https://hornydoge-subscribe.a271954.workers.dev \
  -H "Origin: https://example.com" -H "content-type: application/json" \
  -d '{"email":"test@example.com"}'
# → {"ok":false,"code":"forbidden_origin"}
```

## 回傳碼

| code | 意義 |
| --- | --- |
| `subscribed` | 成功（`SUBSCRIBE_STATUS = subscribed`，直接加入名單） |
| `already_subscribed` | 這個信箱已在名單中，已補上 `HornyDoge` 標籤（補失敗只記 log，仍回這個碼） |
| `invalid_email` | Email 格式錯誤 |
| `too_fast` | 停留時間過短 |
| `captcha_required` / `captcha_failed` | Turnstile 未通過 |
| `rate_limited` | 同一 IP 超過每小時上限 |
| `rejected_by_mailchimp` | Mailchimp 拒絕（無效信箱、曾退訂等） |
| `forbidden_origin` | 來源網域不在允許清單 |
| `upstream_error` | Mailchimp 連線失敗 |
