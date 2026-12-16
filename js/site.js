/** 共用互動：選單、年齡確認、輪播、柴犬逐格動畫、主視覺視差。 */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 元素在畫面內、分頁開著、且使用者沒有要求減少動態時才算「可動」
  function whenVisible(el, onChange) {
    var inView = false;
    var last = null;
    function update() {
      var active = inView && !document.hidden && !reduceQuery.matches;
      if (active === last) return;
      last = active;
      onChange(active);
    }
    new IntersectionObserver(function (entries) {
      inView = entries[entries.length - 1].isIntersecting;
      update();
    }).observe(el);
    document.addEventListener("visibilitychange", update);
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

  // 年齡確認：同意後記在瀏覽器，不再詢問
  var gate = document.querySelector(".age-gate");
  var behind = document.querySelectorAll(".site-header, main, .site-footer");
  function setGate(open) {
    gate.hidden = !open;
    document.body.classList.toggle("is-gated", open);
    behind.forEach(function (el) {
      el.inert = open;
    });
  }
  var confirmed = false;
  try {
    confirmed = localStorage.getItem("hd-age-ok") === "1";
  } catch (err) {
    /* 瀏覽器禁用儲存時，每次都詢問 */
  }
  setGate(!confirmed);
  if (!confirmed) gate.querySelector(".yes").focus();
  gate.querySelector(".yes").addEventListener("click", function () {
    try {
      localStorage.setItem("hd-age-ok", "1");
    } catch (err) {
      /* 略過 */
    }
    setGate(false);
  });
  gate.querySelector(".no").addEventListener("click", function () {
    gate.querySelector("p").textContent = gate.dataset.denied;
    gate.querySelector(".age-actions").remove();
  });

  // 輪播
  document.querySelectorAll("[data-slider]").forEach(function (root) {
    var slides = Array.prototype.slice.call(root.querySelectorAll(".slide"));
    var controls = Array.prototype.slice.call(root.querySelectorAll("[data-go]"));
    var playBtn = root.querySelector(".autoplay");
    var strip = root.querySelector(".thumbs");
    if (slides.length < 2) return;
    var index = 0;
    var visible = false;
    var hover = false;
    var wanted = !reduceQuery.matches;
    var timer = null;

    function go(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        s.classList.toggle("is-active", n === index);
      });
      controls.forEach(function (c, n) {
        c.setAttribute("aria-current", String(n === index));
      });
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
    root.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return;
      hover = true;
      schedule();
    });
    root.addEventListener("pointerleave", function () {
      hover = false;
      schedule();
    });

    // 手機左右滑
    var startX = 0;
    var area = root.querySelector(".slides");
    area.addEventListener("touchstart", function (e) {
      startX = e.touches[0].clientX;
    }, { passive: true });
    area.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) pick(index + (dx < 0 ? 1 : -1));
    });
    whenVisible(root, function (on) {
      visible = on;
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
