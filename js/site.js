/** 共用互動：選單、輪播、柴犬逐格動畫、主視覺視差。 */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 已進站、元素在畫面內、分頁開著、且使用者沒有要求減少動態時才算「可動」
  function whenVisible(el, onChange) {
    var inView = false;
    var last = null;
    function update() {
      var entered = document.documentElement.classList.contains("is-entered");
      var active = entered && inView && !document.hidden && !reduceQuery.matches;
      if (active === last) return;
      last = active;
      onChange(active);
    }
    new IntersectionObserver(function (entries) {
      inView = entries[entries.length - 1].isIntersecting;
      update();
    }).observe(el);
    document.addEventListener("visibilitychange", update);
    document.addEventListener("hd:enter", update);
    reduceQuery.addEventListener("change", update);
  }
  window.HD = { whenVisible: whenVisible };

  // 選單
  var toggle = document.querySelector(".nav-toggle");
  function setMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", function () {
    setMenu(toggle.getAttribute("aria-expanded") !== "true");
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".nav")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      toggle.focus();
    }
  });

  // 輪播
  document.querySelectorAll("[data-slider]").forEach(function (root) {
    var slides = Array.prototype.slice.call(root.querySelectorAll(".slide"));
    var controls = Array.prototype.slice.call(root.querySelectorAll("[data-go]"));
    var playBtn = root.querySelector(".autoplay");
    var strip = root.querySelector(".thumbs");
    var videos = Array.prototype.slice.call(root.querySelectorAll(".slide video"));
    if (slides.length < 2) return;
    var index = 0;
    var visible = false;
    var hover = false;
    var wanted = !reduceQuery.matches;
    var timer = null;

    function pauseVideos(exceptSlide) {
      videos.forEach(function (v) {
        if (exceptSlide && exceptSlide.contains(v)) return;
        if (!v.paused) v.pause();
      });
    }

    // 目前與下一張才載入圖片
    function prepare() {
      slides[index].classList.add("is-ready");
      slides[(index + 1) % slides.length].classList.add("is-ready");
    }
    function go(i) {
      index = (i + slides.length) % slides.length;
      prepare();
      slides.forEach(function (s, n) {
        s.classList.toggle("is-active", n === index);
      });
      controls.forEach(function (c, n) {
        c.setAttribute("aria-current", String(n === index));
      });
      root.classList.toggle("is-video", slides[index].classList.contains("slide-video"));
      pauseVideos(slides[index]);
      if (strip) {
        var c = controls[index];
        strip.scrollTo({
          left: c.offsetLeft - (strip.clientWidth - c.offsetWidth) / 2,
          behavior: reduceQuery.matches ? "auto" : "smooth"
        });
      }
    }
    function schedule() {
      clearInterval(timer);
      if (wanted && visible && !hover) {
        timer = setInterval(function () {
          go(index + 1);
        }, 6000);
      }
      if (playBtn) {
        playBtn.setAttribute("aria-pressed", String(wanted));
        playBtn.setAttribute("aria-label", wanted ? playBtn.dataset.pause : playBtn.dataset.play);
      }
    }
    function pick(i) {
      go(i);
      wanted = false;
      schedule();
    }
    controls.forEach(function (c, n) {
      c.addEventListener("click", function () {
        pick(n);
      });
    });
    if (playBtn) {
      playBtn.addEventListener("click", function () {
        wanted = !wanted;
        schedule();
      });
    }

    // 預告片：點選播放才掛載來源，初次載入零影片流量；開始播放時停止輪播自動切換
    root.querySelectorAll(".video-player").forEach(function (player) {
      var video = player.querySelector("video");
      var btn = player.querySelector(".video-play");
      var src = player.dataset.video;
      if (!video || !src) return;
      video.controls = false;
      function mountAndPlay() {
        if (!video.getAttribute("src")) video.src = src;
        video.controls = true;
        player.classList.add("is-loaded");
        wanted = false;
        schedule();
        var p = video.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      }
      if (btn) btn.addEventListener("click", mountAndPlay);
      video.addEventListener("play", function () {
        wanted = false;
        schedule();
      });
    });

    root.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return;
      hover = true;
      schedule();
    });
    root.addEventListener("pointerleave", function () {
      hover = false;
      schedule();
    });

    // 手機左右滑（操作影片控制列時不觸發換頁）
    var startX = 0;
    var touchIgnored = false;
    var area = root.querySelector(".slides");
    area.addEventListener("touchstart", function (e) {
      touchIgnored = Boolean(e.target.closest("video"));
      startX = e.touches[0].clientX;
    }, { passive: true });
    area.addEventListener("touchend", function (e) {
      if (touchIgnored) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) pick(index + (dx < 0 ? 1 : -1));
    });
    whenVisible(root, function (on) {
      visible = on;
      if (on) prepare();
      schedule();
    });
    schedule();
  });

  // 柴犬逐格動畫：6x6 圖集，前段是登場，後段循環
  document.querySelectorAll("[data-doge]").forEach(function (el) {
    var FIRST = 1, LOOP = 13, LAST = 32, FRAME_MS = 90;
    var frame = LAST;
    var timer = null;
    function draw() {
      el.style.backgroundPosition = (frame % 6) * 20 + "% " + Math.floor(frame / 6) * 20 + "%";
    }
    function tick() {
      frame = frame >= LAST ? LOOP : frame + 1;
      draw();
    }
    el.addEventListener("click", function () {
      if (timer) frame = FIRST;
    });
    whenVisible(el, function (on) {
      clearInterval(timer);
      timer = null;
      frame = on ? FIRST : LAST;
      draw();
      if (on) timer = setInterval(tick, FRAME_MS);
      el.dataset.state = on ? "running" : "paused";
    });
  });

  // 主視覺：指標位置換成 -1..1，平滑後寫進 CSS 變數
  document.querySelectorAll(".stage").forEach(function (stage) {
    var target = { x: 0, y: 0 };
    var now = { x: 0, y: 0 };
    var raf = 0;
    var active = false;
    var box = stage.closest(".game, .hero");
    stage.pointer = now;

    function loop(t) {
      // 沒有滑鼠的裝置也有緩慢的漂移
      var dx = target.x + Math.sin(t / 2600) * 0.25;
      var dy = target.y + Math.cos(t / 3100) * 0.25;
      now.x += (dx - now.x) * 0.06;
      now.y += (dy - now.y) * 0.06;
      stage.style.setProperty("--px", now.x.toFixed(3));
      stage.style.setProperty("--py", now.y.toFixed(3));
      raf = requestAnimationFrame(loop);
    }
    box.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !active) return;
      var r = box.getBoundingClientRect();
      target.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      target.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    });
    box.addEventListener("pointerleave", function () {
      target.x = target.y = 0;
    });
    whenVisible(stage, function (on) {
      active = on;
      cancelAnimationFrame(raf);
      stage.classList.toggle("is-running", on);
      if (on) raf = requestAnimationFrame(loop);
    });
  });
})();
