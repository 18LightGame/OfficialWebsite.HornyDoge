/**
 * 訂閱表單。與 18Light 官網共用同一支 Cloudflare Worker，送出的欄位與回傳碼相同。
 * Worker 端要先放行 hornydoge.cc 才會成功，見 docs/subscribe-worker.md。
 */
(function () {
  "use strict";

  // Turnstile 的 Site Key 是公開金鑰，可以放在前端
  var TURNSTILE_SITE_KEY = "0x4AAAAAAExHi5OmZoy5EVzw";
  var ENDPOINT = "https://18light-subscribe.a271954.workers.dev";
  // 只有正式網域會真的送出；本機與預覽網址只顯示提示，避免測試資料進到正式名單
  var LIVE_HOSTS = ["hornydoge.cc", "www.hornydoge.cc"];

  var form = document.getElementById("subscribe-form");
  if (!form) return;
  // 暫時隱藏，待訂閱 Worker 設定完成後恢復；隱藏時跳過初始化與 Turnstile 載入
  var section = form.closest(".subscribe");
  if (section && (section.hidden || getComputedStyle(section).display === "none")) return;

  var live = LIVE_HOSTS.indexOf(location.hostname) !== -1;
  var statusEl = form.querySelector(".status");
  var submitBtn = form.querySelector(".submit");
  var isEn = document.documentElement.lang === "en";
  var openedAt = Date.now();
  var widgetId = null;

  // 成功訊息對應 Worker 的 SUBSCRIBE_STATUS = subscribed（直接加入名單、不寄確認信）
  var T = isEn
    ? {
        sending: "Sending...",
        subscribed: "Thanks for subscribing!",
        already: "You are already on our list.",
        emailRequired: "Email is required",
        invalidEmail: "Please enter a valid email address",
        tooFast: "Please take a moment and try again",
        captcha: "Verification failed, please try again",
        rateLimited: "Too many attempts, please try again later",
        upstream: "Service temporarily unavailable, please try again later",
        rejected: "This address was rejected, please use another one",
        failed: "Something went wrong, please try again later",
        preview: "Preview only: nothing was sent."
      }
    : {
        sending: "送出中...",
        subscribed: "感謝訂閱！",
        already: "這個信箱已經訂閱過了。",
        emailRequired: "請輸入 Email",
        invalidEmail: "請輸入正確的 Email 格式",
        tooFast: "請稍候片刻再送出",
        captcha: "驗證未通過，請再試一次",
        rateLimited: "嘗試次數過多，請稍後再試",
        upstream: "訂閱服務暫時無法使用，請稍後再試",
        rejected: "這個信箱無法訂閱，請換一個試試",
        failed: "發送失敗，請稍後再試",
        preview: "預覽環境，沒有送出資料。"
      };

  var ERRORS = {
    invalid_email: T.invalidEmail,
    too_fast: T.tooFast,
    captcha_required: T.captcha,
    captcha_failed: T.captcha,
    rate_limited: T.rateLimited,
    rejected_by_mailchimp: T.rejected,
    upstream_error: T.upstream,
    forbidden_origin: T.upstream
  };

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = "status" + (kind ? " is-" + kind : "");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitBtn.disabled) return;

    var email = form.elements.email.value.trim();
    if (!email) {
      setStatus(T.emailRequired, "error");
      form.elements.email.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setStatus(T.invalidEmail, "error");
      form.elements.email.focus();
      return;
    }
    if (!live) {
      setStatus(T.preview, "");
      return;
    }

    var token = window.turnstile && widgetId !== null ? window.turnstile.getResponse(widgetId) : "";
    if (!token) {
      setStatus(T.captcha, "error");
      return;
    }

    submitBtn.disabled = true;
    setStatus(T.sending, "");
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: email,
        lname: form.elements.lname.value.trim(),
        company: form.elements.company.value,
        elapsed: Date.now() - openedAt,
        token: token
      })
    })
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (data.ok) {
          setStatus(data.code === "already_subscribed" ? T.already : T.subscribed, "ok");
          form.reset();
          return;
        }
        console.warn("subscribe failed:", data.code);
        setStatus(ERRORS[data.code] || T.failed, "error");
      })
      .catch(function () {
        // Worker 未放行來源時，瀏覽器會擋下請求，也會走到這裡
        setStatus(T.failed, "error");
      })
      .then(function () {
        submitBtn.disabled = false;
        window.turnstile.reset(widgetId);
      });
  });

  if (!live) return;

  window.onTurnstileLoad = function () {
    widgetId = window.turnstile.render(form.querySelector(".cf-turnstile"), {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "light",
      language: isEn ? "en" : "zh-tw"
    });
  };
  var script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit";
  script.async = true;
  document.head.appendChild(script);
})();
