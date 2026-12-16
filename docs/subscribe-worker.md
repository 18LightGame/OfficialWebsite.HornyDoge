# 訂閱 Worker 需要的調整

`js/subscribe.js` 使用和 18Light 官網相同的 Worker（`18light-subscribe`）與 Turnstile widget。
以下依 18Light repo 的 `worker/` 原始碼整理，**尚未套用**，線上版本是否與原始碼一致也需要先確認。

## 不調整會怎樣

1. **訂閱會失敗**：`ALLOWED_ORIGINS` 沒有 `hornydoge.cc`，瀏覽器會在預檢階段就擋下請求。
2. **驗證可能無法通過**：Turnstile widget 的允許網域也要加入 `hornydoge.cc`。
3. **名單會混在一起**：audience 與標籤（`WebSite`）是固定值，兩站的訂閱者會進同一份名單且分不出來源。

Worker 本身不寄信（`SUBSCRIBE_STATUS = "subscribed"`），程式裡沒有 18Light 的信件內容。
Mailchimp 後台若有歡迎信自動化，新訂閱者會收到 18Light 的信，需要到後台確認。

## 建議做法：同一支 Worker，依來源決定標籤

Turnstile 後台：widget 的網域加入 `hornydoge.cc`。

`wrangler.toml`：

```toml
ALLOWED_ORIGINS = "https://18light.cc,https://www.18light.cc,https://18light.aoshen.com.tw,https://hornydoge.cc,https://www.hornydoge.cc"
# 依來源覆寫；沒列到的來源沿用 MAILCHIMP_LIST_ID 與 MAILCHIMP_TAGS
SITE_OVERRIDES = '{"https://hornydoge.cc":{"tags":"HornyDoge"},"https://www.hornydoge.cc":{"tags":"HornyDoge"}}'
```

`src/index.js` 的 `subscribeToMailchimp`（`corsOrigin` 已通過允許清單，不採用前端自報的值）：

```js
const site = JSON.parse(env.SITE_OVERRIDES || "{}")[corsOrigin] || {};
const listId = site.listId || env.MAILCHIMP_LIST_ID;
const tags = (site.tags || env.MAILCHIMP_TAGS || "")
  .split(",").map((s) => s.trim()).filter(Boolean);
```

若要完全分開名單，在 `SITE_OVERRIDES` 再加 `"listId"` 指向另一個 audience。
成人遊戲與一般遊戲的訂閱者性質不同，建議分開。

注意：已在名單裡的信箱會得到 `Member Exists`，Worker 直接回「已訂閱」，**不會補上新標籤**。
共用 audience 時，既有的 18Light 訂閱者在這裡訂閱不會被標記；分開 audience 就沒有這個問題。
