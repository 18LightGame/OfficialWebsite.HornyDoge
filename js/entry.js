/**
 * 進站流程：年齡確認 → 入場動畫 → 內容。
 *
 * 這支要放在 <body> 最前面同步載入。內容預設由 CSS 隱藏，<html> 加上 is-entered 才會正常顯示，
 * 所以 JavaScript 停用或這支沒載入時，內容都不會露出。
 * 生日只在這裡計算一次，不儲存也不送出；瀏覽器只記「通過」這件事。
 */
(function () {
  "use strict";

  var LEAVE_URL = "https://www.youtube.com/watch?v=acBsZstdFHw";
  var ADULT_AGE = 18;
  var DAY_KEY = "hd-age-day";         // localStorage：勾選「今日不再顯示」後通過的日期
  var SESSION_KEY = "hd-age-session"; // sessionStorage：沒勾選時，同一個分頁內有效
  var INTRO_KEY = "hd-intro";         // sessionStorage：入場動畫播過了
  var IMAGE_WAIT_MS = 1000;           // 動畫圖片超過這個時間沒到就直接進站

  var root = document.documentElement;
  var T = root.lang === "en"
    ? {
        title: "Are you 18 or older?",
        text: "You are about to enter an adult website featuring games with sexual content and nudity. By selecting “Confirm”, you declare that you are at least 18 years old and have reached the age of majority in your region.",
        birthday: "Please enter your date of birth",
        privacy: "(Used only for this check. We do not keep it.)",
        year: "Year", month: "Month", day: "Day",
        today: "Don't show again today",
        cancel: "Cancel", confirm: "Confirm", skip: "Skip",
        logo: "images/logo_en.png"
      }
    : {
        title: "您已經滿18歲了嗎？",
        text: "您即將進入成人網站，內容包含性與裸露等成人遊戲資訊。若您點選「確認」進入網站，即表示您已年滿 18 歲，且達到您所在地區的成人年齡。",
        birthday: "請輸入您的生日",
        privacy: "（此資料僅供確認使用，系統不會保留）",
        year: "年", month: "月", day: "日",
        today: "今日不再顯示",
        cancel: "取消", confirm: "確認", skip: "略過",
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

  function hasPassed() {
    return read("sessionStorage", SESSION_KEY) === "1" || read("localStorage", DAY_KEY) === String(todayNumber());
  }

  function setInert(on) {
    document.querySelectorAll(".site-header, main, .site-footer").forEach(function (el) {
      el.inert = on;
    });
  }
  function setState(state) {
    root.classList.remove("is-locked", "is-intro", "is-entered");
    root.classList.add(state);
  }
  function whenParsed(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }
  function enter() {
    setState("is-entered");
    setInert(false);
    document.dispatchEvent(new Event("hd:enter"));
  }
  function insert(html) {
    document.body.insertAdjacentHTML("afterbegin", html);
    return document.body.firstElementChild;
  }

  // ---------- 入場動畫 ----------

  var introImages = null;
  function loadIntroImages() {
    introImages = introImages || Promise.all(["images/doge_sheet.webp", T.logo].map(function (src) {
      var img = new Image();
      img.src = src;
      return img.decode();
    }));
    return introImages;
  }
  function wantsIntro() {
    return read("sessionStorage", INTRO_KEY) !== "1" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function playIntro() {
    // 記不住「播過了」就不播，否則每次換頁都會重播
    if (!wantsIntro() || !write("sessionStorage", INTRO_KEY, "1")) {
      enter();
      return;
    }
    setState("is-intro");
    var el = insert(
      '<div class="intro">' +
        '<div class="intro-doge"></div>' +
        '<img class="intro-name pixel" src="' + T.logo + '" alt="">' +
        '<button type="button" class="intro-skip">' + T.skip + "</button>" +
      "</div>"
    );
    var doge = el.querySelector(".intro-doge");
    var skip = el.querySelector(".intro-skip");
    var timers = [];
    var frameTimer = 0;
    var done = false;

    function after(ms, fn) {
      timers.push(setTimeout(fn, ms));
    }
    function leave() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      document.removeEventListener("keydown", leave);
      el.classList.add("is-leaving");
      enter();
      setTimeout(function () {
        clearInterval(frameTimer);
        el.remove();
      }, 500);
    }
    function start() {
      if (done) return;
      timers.forEach(clearTimeout);
      // 圖集 6x6：第 1 格起是登場，第 13 格起循環
      var frame = 1;
      function draw() {
        doge.style.backgroundPosition = (frame % 6) * 20 + "% " + Math.floor(frame / 6) * 20 + "%";
        frame = frame >= 32 ? 13 : frame + 1;
      }
      draw();
      el.classList.add("is-playing");
      frameTimer = setInterval(draw, 65);
      after(750, function () {
        el.classList.add("is-named");
      });
      after(1700, leave);
    }

    el.addEventListener("click", leave);
    document.addEventListener("keydown", leave);
    whenParsed(function () {
      if (done) return;
      setInert(true);
      skip.focus({ preventScroll: true });
    });
    after(IMAGE_WAIT_MS, leave);
    loadIntroImages().then(start, leave);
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
    var gate = insert(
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
          '<label class="age-today"><input type="checkbox">' + T.today + "</label>" +
          '<div class="age-actions">' +
            '<button type="button" class="age-cancel">' + T.cancel + "</button>" +
            '<button type="submit" class="age-confirm" disabled>' + T.confirm + "</button>" +
          "</div>" +
        "</form>" +
      "</div>"
    );
    var box = gate.querySelector(".age-box");
    var year = gate.querySelector(".age-year");
    var month = gate.querySelector(".age-month");
    var day = gate.querySelector(".age-day");
    var confirm = gate.querySelector(".age-confirm");

    box.reset(); // 有些瀏覽器重新整理後會還原下拉選單

    function leaveSite() {
      location.replace(LEAVE_URL);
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

    // 焦點留在視窗內
    box.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var items = box.querySelectorAll("select, input, button:not(:disabled)");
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
      var forToday = box.querySelector("input").checked;
      if (!forToday || !write("localStorage", DAY_KEY, String(todayNumber()))) {
        write("sessionStorage", SESSION_KEY, "1");
      }
      gate.remove();
      playIntro();
    });

    whenParsed(function () {
      setInert(true);
      setState("is-locked");
      if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
    });
    // 先抓動畫圖片，按確認後就能直接播；失敗時 playIntro 會處理
    if (wantsIntro()) loadIntroImages().catch(function () {});
  }

  if (hasPassed()) playIntro();
  else askAge();

  // 從上一頁快取還原時重新確認，例如隔天才按返回
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && root.classList.contains("is-entered") && !hasPassed()) location.reload();
  });
})();
