/**
 * ProjectM 剪影動態：自寫 WebGL，沒有使用第三方 runtime。
 * 把人物圖鋪在網格上，依「擺動骨」(BONES) 讓耳朵、尾巴、髮尾、衣襬與揮手輕輕擺動。
 * WebGL 不可用或使用者要求減少動態時，保留底下的靜態圖片。
 */
(function () {
  "use strict";

  var ASPECT = 4299 / 2388;
  // 座標是圖片上的比例 (0..1)：根部 x,y、末端 x,y、影響半徑、擺幅(弧度)、速度、相位
  var BONES = [
    [0.17, 0.72, 0.06, 0.46, 0.10, 0.06, 1.1, 0.0],   // 紅：尾巴
    [0.17, 0.34, 0.175, 0.25, 0.04, 0.06, 1.7, 1.0],  // 紅：耳朵
    [0.34, 0.24, 0.32, 0.17, 0.05, 0.07, 1.4, 2.0],   // 黃：髮梢
    [0.43, 0.42, 0.44, 0.56, 0.05, 0.08, 1.3, 0.6],   // 黃：袖襬
    [0.485, 0.19, 0.37, 0.09, 0.06, 0.09, 1.6, 0.3],  // 粉：左耳
    [0.495, 0.19, 0.515, 0.05, 0.05, 0.09, 1.6, 1.4], // 粉：右耳
    [0.57, 0.33, 0.625, 0.11, 0.06, 0.07, 2.4, 0.0],  // 粉：揮手
    [0.38, 0.61, 0.38, 0.49, 0.05, 0.05, 1.5, 2.2],   // 藍紫：耳朵
    [0.60, 0.88, 0.67, 0.82, 0.05, 0.14, 1.2, 0.9],   // 藍紫：尾巴
    [0.69, 0.61, 0.745, 0.58, 0.04, 0.12, 1.5, 1.8],  // 橘：尾巴
    [0.66, 0.36, 0.695, 0.33, 0.04, 0.10, 1.8, 0.2],  // 橘：髮梢
    [0.725, 0.49, 0.757, 0.41, 0.03, 0.06, 1.9, 2.7], // 紫：琴
    [0.835, 0.47, 0.835, 0.36, 0.04, 0.07, 1.4, 0.8], // 藍：右耳
    [0.79, 0.50, 0.775, 0.40, 0.03, 0.07, 1.4, 1.6],  // 藍：左耳
    [0.94, 0.48, 0.995, 0.62, 0.06, 0.06, 1.3, 2.4]   // 桃紅：衣襬
  ];
  var COLS = 72, ROWS = 40, PETALS = 26, MAX_FPS = 40;

  var MESH_VS = [
    "attribute vec2 uv;",
    "uniform vec2 scale, shift; uniform float time, sway, zoom;",
    "uniform vec4 boneA[" + BONES.length + "], boneB[" + BONES.length + "];",
    "varying vec2 v;",
    "void main() {",
    "  v = uv;",
    "  vec2 a = vec2(" + ASPECT.toFixed(5) + ", 1.0);",
    "  vec2 p = uv * a, d = vec2(0.0);",
    "  for (int i = 0; i < " + BONES.length + "; i++) {",
    "    vec2 root = boneA[i].xy * a, dir = boneA[i].zw * a - root;",
    "    float t = clamp(dot(p - root, dir) / dot(dir, dir), 0.0, 1.3);",
    "    float far = distance(p, root + dir * t);",
    "    float w = t * t * (1.0 - smoothstep(boneB[i].x * 0.4, boneB[i].x * 1.6, far));",
    "    d += vec2(-dir.y, dir.x) * w * boneB[i].y * sin(time * boneB[i].z + boneB[i].w);",
    "  }",
    "  d.y += sin(time * 1.1 + uv.x * 9.0) * 0.004 * (1.0 - uv.y);",
    "  vec2 q = uv + d / a * sway;",
    "  q = (q - 0.5) * zoom + 0.5 + shift;",
    "  vec2 c = (q * 2.0 - 1.0) * vec2(1.0, -1.0);",
    // 裁切時和 CSS 的 object-position: 50% 25% 對齊
    "  gl_Position = vec4(c.x * scale.x, c.y * scale.y - (scale.y - 1.0) * 0.5, 0.0, 1.0);",
    "}"
  ].join("\n");
  var MESH_FS = "precision mediump float; varying vec2 v; uniform sampler2D tex; void main() { gl_FragColor = texture2D(tex, v); }";
  var PETAL_VS = [
    "attribute vec4 seed; uniform float time, size; varying float r;",
    "void main() {",
    "  float y = fract(seed.y + time * (0.025 + seed.z * 0.03));",
    "  float x = fract(seed.x - time * 0.018 + sin(time * 0.7 + seed.w * 6.28) * 0.02);",
    "  r = time * (0.6 + seed.z) + seed.w * 6.28;",
    "  gl_Position = vec4(x * 2.2 - 1.1, 1.1 - y * 2.2, 0.0, 1.0);",
    "  gl_PointSize = size * (0.6 + seed.z);",
    "}"
  ].join("\n");
  var PETAL_FS = [
    "precision mediump float; varying float r;",
    "void main() {",
    "  vec2 p = gl_PointCoord * 2.0 - 1.0;",
    "  p = mat2(cos(r), -sin(r), sin(r), cos(r)) * p;",
    "  p.y *= 2.0 + sin(r * 1.7) * 0.6;",
    "  float a = (1.0 - smoothstep(0.75, 1.0, length(p))) * 0.85;",
    "  gl_FragColor = vec4(vec3(1.0, 0.82, 0.9) * a, a);",
    "}"
  ].join("\n");

  function program(gl, vs, fs, attribute) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    });
    gl.bindAttribLocation(p, 0, attribute);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("ProjectM shader: " + gl.getProgramInfoLog(p));
    return p;
  }

  function texture(gl, img) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  }

  function setup(stage) {
    var canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    var gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;

    var layers = stage.querySelectorAll(".layer");
    var mesh = program(gl, MESH_VS, MESH_FS, "uv");
    var petal = program(gl, PETAL_VS, PETAL_FS, "seed");
    var verts = [], idx = [], seeds = [], A = [], B = [], U = {}, x, y, i;
    for (y = 0; y <= ROWS; y++) {
      for (x = 0; x <= COLS; x++) verts.push(x / COLS, y / ROWS);
    }
    for (y = 0; y < ROWS; y++) {
      for (x = 0; x < COLS; x++) {
        i = y * (COLS + 1) + x;
        idx.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1);
      }
    }
    for (i = 0; i < PETALS * 4; i++) seeds.push(Math.random());

    function buffer(type, data) {
      var b = gl.createBuffer();
      gl.bindBuffer(type, b);
      gl.bufferData(type, data, gl.STATIC_DRAW);
      return b;
    }
    var vertexBuffer = buffer(gl.ARRAY_BUFFER, new Float32Array(verts));
    var seedBuffer = buffer(gl.ARRAY_BUFFER, new Float32Array(seeds));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx));
    var textures = [texture(gl, layers[0]), texture(gl, layers[1])];

    BONES.forEach(function (b) {
      A.push(b[0], b[1], b[2], b[3]);
      B.push(b[4], b[5], b[6], b[7]);
    });
    gl.useProgram(mesh);
    gl.uniform4fv(gl.getUniformLocation(mesh, "boneA"), A);
    gl.uniform4fv(gl.getUniformLocation(mesh, "boneB"), B);
    ["scale", "shift", "time", "sway", "zoom"].forEach(function (n) {
      U[n] = gl.getUniformLocation(mesh, n);
    });
    var petalTime = gl.getUniformLocation(petal, "time");
    var petalSize = gl.getUniformLocation(petal, "size");
    gl.enableVertexAttribArray(0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    layers[1].after(canvas);
    var lastTime = 0;
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      draw(lastTime); // 改尺寸會清空畫布，暫停中也要補畫
    }

    function draw(time) {
      lastTime = time;
      var ratio = canvas.width / canvas.height;
      var pt = stage.pointer;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.scale, Math.max(1, ASPECT / ratio), Math.max(1, ratio / ASPECT));
      gl.uniform1f(U.time, time);
      gl.uniform1f(U.zoom, 1.03);
      for (var n = 0; n < 2; n++) {
        gl.bindTexture(gl.TEXTURE_2D, textures[n]);
        gl.uniform1f(U.sway, n);
        gl.uniform2f(U.shift, pt.x * (n ? 0.008 : -0.005), pt.y * (n ? 0.006 : -0.004));
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
      gl.useProgram(petal);
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(petalTime, time);
      gl.uniform1f(petalSize, canvas.width / 90);
      gl.drawArrays(gl.POINTS, 0, PETALS);
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    return { canvas: canvas, draw: draw };
  }

  document.querySelectorAll(".layered").forEach(function (stage) {
    var scene = null;
    var broken = false;
    var raf = 0;
    var clock = 0;
    var last = 0;
    var active = false;

    function loop(t) {
      raf = requestAnimationFrame(loop);
      if (t - last < 1000 / MAX_FPS - 2) return;
      clock += Math.min((t - last) / 1000, 0.1);
      last = t;
      scene.draw(clock);
      stage.classList.add("is-live");
    }
    function start() {
      if (!active || broken) return;
      if (!scene) {
        try {
          scene = setup(stage);
        } catch (err) {
          console.warn(err);
        }
        if (!scene) {
          broken = true;
          return;
        }
        scene.canvas.addEventListener("webglcontextlost", function () {
          broken = true;
          cancelAnimationFrame(raf);
          stage.classList.remove("is-live");
        });
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }
    window.HD.whenVisible(stage, function (on) {
      active = on;
      stage.dataset.state = on ? "running" : "paused";
      cancelAnimationFrame(raf);
      if (!on) return;
      var images = Array.prototype.slice.call(stage.querySelectorAll(".layer"));
      Promise.all(images.map(function (img) {
        return img.decode();
      })).then(start, function () {
        /* 圖片載入失敗就維持靜態 */
      });
    });
  });
})();
