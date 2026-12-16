/**
 * 進站流程：載入動畫 → 年齡確認 → 揭幕進站。當天已通過的人播完動畫直接進站。
 *
 * 這支要放在 <body> 最前面同步載入。內容預設由 CSS 隱藏，<html> 加上 is-entered 才會正常顯示，
 * 所以 JavaScript 停用或這支沒載入時，內容都不會露出。
 * 生日只在這裡計算一次，不儲存也不送出；瀏覽器只記通過的日期。
 */
(function () {
  "use strict";

  var LEAVE_URL = "https://www.youtube.com/watch?v=acBsZstdFHw";
  var ADULT_AGE = 18;
  var PASS_KEY = "hd-age-day"; // 通過的日期，當天內不再詢問
  var INTRO_KEY = "hd-intro";  // sessionStorage：這個分頁播過載入動畫了
  var SPRITE_WAIT_MS = 1000;   // 動畫圖片超過這個時間沒到就跳過動畫
  var INTRO_MIN_MS = 2200;     // 動畫至少播這麼久，頁面圖片還沒載完時最多等到 INTRO_MAX_MS
  var INTRO_MAX_MS = 3000;
  var FADE_MS = 350;           // 與 style.css 的 .entry 轉場時間一致
  var CURTAIN_MS = 500;
  var BLOCKS = 12;             // 進度條格數

  var root = document.documentElement;
  var T = root.lang === "en"
    ? {
        title: "Are you 18 or older?",
        text: "You are about to enter an adult website featuring games with sexual content and nudity. By selecting “Confirm”, you declare that you are at least 18 years old and have reached the age of majority in your region.",
        birthday: "Please enter your date of birth",
        privacy: "(Used only for this check. We do not keep it.)",
        year: "Year", month: "Month", day: "Day",
        cancel: "Cancel", confirm: "Confirm", skip: "Skip", loading: "Loading",
        logo: "images/logo_en.png"
      }
    : {
        title: "您已經滿18歲了嗎？",
        text: "您即將進入成人網站，內容包含性與裸露等成人遊戲資訊。若您點選「確認」進入網站，即表示您已年滿 18 歲，且達到您所在地區的成人年齡。",
        birthday: "請輸入您的生日",
        privacy: "（此資料僅供確認使用，系統不會保留）",
        year: "年", month: "月", day: "日",
        cancel: "取消", confirm: "確認", skip: "略過", loading: "載入中",
        logo: "images/logo_tc.png"
      };

  // 瀏覽器可能禁用儲存，讀寫都不能讓流程中斷
  function read(area, key) {
    try {
      return window[area].getItem(key);
    } catch (err) {
      return null;
    }
  }
  function write(area, key, value) {
    try {
      window[area].setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  // 日期都換成 20261216 這種整數比較，用的是使用者當地日期
  function toNumber(y, m, d) {
    return y * 10000 + m * 100 + d;
  }
  function todayNumber() {
    var now = new Date();
    return toNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
  // 生日當天算滿 18。2/29 出生者在平年的 3/1 滿 18
  function isAdult(y, m, d) {
    return toNumber(y + ADULT_AGE, m, d) <= todayNumber();
  }
  function daysInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }

  // 平常記在 localStorage；不能寫時退而記在分頁裡，再不行就只放行這一頁
  function hasPassed() {
    var today = String(todayNumber());
    return read("localStorage", PASS_KEY) === today || read("sessionStorage", PASS_KEY) === today;
  }
  function rememberPass() {
    var today = String(todayNumber());
    if (!write("localStorage", PASS_KEY, today)) write("sessionStorage", PASS_KEY, today);
  }

  function setInert(on) {
    document.querySelectorAll(".site-header, main, .site-footer").forEach(function (el) {
      el.inert = on;
    });
  }
  function whenParsed(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  // 動畫與年齡確認共用的全螢幕底層
  var entry = null;
  function openEntry() {
    if (entry) return;
    document.body.insertAdjacentHTML("afterbegin", '<div class="entry"></div>');
    entry = document.body.firstElementChild;
  }

  function enter() {
    whenParsed(function () {
      root.classList.remove("is-locked");
      root.classList.add("is-entered");
      setInert(false);
      document.dispatchEvent(new Event("hd:enter"));
      if (!entry) return;
      // 等內容排版完再揭幕，過場才不會卡
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          entry.classList.add("is-leaving");
          setTimeout(function () {
            entry.remove();
          }, CURTAIN_MS);
        });
      });
    });
  }

  // ---------- 載入動畫 ----------

  // 記不住「播過了」就不播，否則每次換頁都會重播
  function shouldPlayIntro() {
    return read("sessionStorage", INTRO_KEY) !== "1" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      write("sessionStorage", INTRO_KEY, "1");
  }

  function loadImage(src) {
    var img = new Image();
    img.src = src;
    return img.decode();
  }

  // 這一頁需要先載入的圖片完成了幾成（0..1）
  function pageProgress() {
    if (document.readyState === "loading") return 0;
    var images = Array.prototype.filter.call(document.images, function (img) {
      return img.loading !== "lazy";
    });
    return images.filter(function (img) {
      return img.complete;
    }).length / images.length;
  }

  function playIntro(next) {
    openEntry();
    entry.insertAdjacentHTML("beforeend",
      '<div class="intro">' +
        '<div class="intro-doge"></div>' +
        '<img class="intro-name pixel" src="' + T.logo + '" alt="">' +
        '<div class="intro-bar"></div>' +
        '<span class="sr-only" role="status">' + T.loading + "</span>" +
        '<button type="button" class="intro-skip">' + T.skip + "</button>" +
      "</div>"
    );
    var intro = entry.querySelector(".intro");
    var doge = intro.querySelector(".intro-doge");
    var bar = intro.querySelector(".intro-bar");
    var ticker = 0;
    var done = false;

    function finish() {
      if (done) return;
      done = true;
      clearInterval(ticker);
      clearTimeout(giveUp);
      document.removeEventListener("keydown", finish);
      next();
    }
    function start() {
      if (done) return;
      clearTimeout(giveUp);
      // 圖集 6x6：第 1 格起是登場，第 13 格起循環
      var frame = 1;
      var startedAt = performance.now();
      function tick() {
        var elapsed = performance.now() - startedAt;
        var loaded = pageProgress();
        doge.style.backgroundPosition = (frame % 6) * 20 + "% " + Math.floor(frame / 6) * 20 + "%";
        frame = frame >= 32 ? 13 : frame + 1;
        // 取真實載入與播放時間較慢的一個，載入沒完成就不會滿格
        bar.style.setProperty("--filled", Math.floor(Math.min(loaded, elapsed / (INTRO_MIN_MS - 250)) * BLOCKS));
        if (elapsed > 750) intro.classList.add("is-named");
        if (elapsed >= INTRO_MAX_MS || (elapsed >= INTRO_MIN_MS && loaded === 1)) finish();
      }
      intro.classList.add("is-playing");
      tick();
      ticker = setInterval(tick, 65);
    }

    intro.addEventListener("click", finish);
    document.addEventListener("keydown", finish);
    intro.querySelector(".intro-skip").focus({ preventScroll: true });
    var giveUp = setTimeout(finish, SPRITE_WAIT_MS);
    Promise.all([loadImage("images/doge_sheet.webp"), loadImage(T.logo)]).then(start, finish);
  }

  // ---------- 年齡確認 ----------

  function options(label, from, to) {
    var html = '<option value="">' + label + "</option>";
    var step = from <= to ? 1 : -1;
    for (var n = from; n !== to + step; n += step) html += "<option>" + n + "</option>";
    return html;
  }

  function askAge() {
    var thisYear = new Date().getFullYear();
    var intro = entry && entry.querySelector(".intro");
    openEntry();
    entry.insertAdjacentHTML("beforeend",
      '<div class="age-gate">' +
        '<form class="age-box" role="dialog" aria-modal="true" aria-labelledby="age-title" aria-describedby="age-text" tabindex="-1" autocomplete="off">' +
          '<h2 id="age-title">' + T.title + "</h2>" +
          '<p id="age-text">' + T.text + "</p>" +
          '<p class="age-note">* ' + T.birthday + "<br><small>" + T.privacy + "</small></p>" +
          '<div class="age-date">' +
            '<select class="age-year" aria-label="' + T.year + '">' + options(T.year, thisYear, thisYear - 110) + "</select>" +
            '<select class="age-month" aria-label="' + T.month + '">' + options(T.month, 1, 12) + "</select>" +
            '<select class="age-day" aria-label="' + T.day + '">' + options(T.day, 1, 31) + "</select>" +
          "</div>" +
          '<div class="age-actions">' +
            '<button type="button" class="age-cancel">' + T.cancel + "</button>" +
            '<button type="submit" class="age-confirm" disabled>' + T.confirm + "</button>" +
          "</div>" +
        "</form>" +
      "</div>"
    );
    var gate = entry.querySelector(".age-gate");
    var box = gate.querySelector(".age-box");
    var year = gate.querySelector(".age-year");
    var month = gate.querySelector(".age-month");
    var day = gate.querySelector(".age-day");
    var confirm = gate.querySelector(".age-confirm");

    box.reset(); // 有些瀏覽器重新整理後會還原下拉選單

    // 留下歷史紀錄，讓使用者能按上一頁回來；回來時仍停在年齡確認
    function leaveSite() {
      location.assign(LEAVE_URL);
    }

    // 日期數跟著年月變；原本選的日不存在時清空，要重新選
    function refresh() {
      var last = month.value ? daysInMonth(Number(year.value) || 2000, Number(month.value)) : 31;
      if (day.options.length !== last + 1) {
        var picked = Number(day.value);
        day.innerHTML = options(T.day, 1, last);
        day.value = picked && picked <= last ? String(picked) : "";
      }
      confirm.disabled = !(year.value && month.value && day.value);
    }
    box.addEventListener("change", refresh);

    // 從上一頁快取還原時，畫面還停在離開前的樣子，要清成未選；期間若在別的分頁通過了就直接進站
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted || !root.classList.contains("is-locked")) return;
      if (hasPassed()) {
        enter();
        return;
      }
      box.reset();
      refresh();
      box.focus({ preventScroll: true });
    });

    // 焦點留在視窗內
    box.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var items = box.querySelectorAll("select, button:not(:disabled)");
      var first = items[0];
      var last = items[items.length - 1];
      var current = document.activeElement;
      if (e.shiftKey && (current === first || current === box)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    });

    gate.querySelector(".age-cancel").addEventListener("click", leaveSite);
    box.addEventListener("submit", function (e) {
      e.preventDefault();
      if (confirm.disabled) return;
      if (!isAdult(Number(year.value), Number(month.value), Number(day.value))) {
        leaveSite();
        return;
      }
      rememberPass();
      enter();
    });

    whenParsed(function () {
      setInert(true);
      root.classList.add("is-locked");
      entry.classList.add("is-asking");
      if (!intro) {
        box.focus({ preventScroll: true });
        return;
      }
      // 淡入完成前不能操作，免得略過動畫時連點到底下的按鈕
      gate.inert = true;
      setTimeout(function () {
        intro.remove();
        gate.inert = false;
        box.focus({ preventScroll: true });
      }, FADE_MS);
    });
  }

  function proceed() {
    if (hasPassed()) enter();
    else askAge();
  }
  if (shouldPlayIntro()) playIntro(proceed);
  else if (hasPassed()) root.classList.add("is-entered"); // 站內換頁：內容直接顯示，不必等解析完
  else askAge();

  // 已進站的頁面從上一頁快取還原時，確認若已失效（例如隔天）就重新詢問
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted || !root.classList.contains("is-entered") || hasPassed()) return;
    root.classList.remove("is-entered"); // 先藏起內容，再重新載入回到年齡確認
    location.reload();
  });
})();
