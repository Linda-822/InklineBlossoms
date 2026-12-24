/* 序厅「梅园序曲」：远景 → 落瓣入池 → 镜头推近案前 → 抽出毛笔 → 选随行笔。
   轻量 3D 用 CSS 透视与指针视差完成；不加载 WebGL，也不改动原有笔性数据。 */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduced = !!(reduceQuery && reduceQuery.matches);
  var fine = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  var NATIVE_W = 1206;
  var NATIVE_H = 620;
  var CAMERA_MS = 4800;
  var state = "wide";
  var brushList = [];
  var currentId = null;
  var zoomTimer = 0;
  var replayTimer = 0;
  var focusBeforeDossier = null;
  var pickFocusTimer = 0;
  var resizeRaf = 0;
  var prefetchStarted = false;
  var els = {};

  function clamp01(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
  function px(v) { return v.toFixed(2) + "px"; }
  function deg(v) { return v.toFixed(2) + "deg"; }

  function prefetchNetwork() {
    if (location.protocol === "file:") return;
    var conn = navigator.connection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return;
    var jobs = [
      ["network.html", "document"],
      ["assets/vendor/d3.v7.min.js", "script"],
      ["assets/js/network.js", "script"],
      ["assets/js/map3d.js", "script"],
      ["assets/img/plum-intro-poster.jpg", "image"]
    ];
    if (!reduced) jobs.push(["assets/video/plum-intro.mp4", "video"]);
    ["m04", "m13", "m16", "m31", "m38", "m47"].forEach(function (id) {
      jobs.push(["assets/thumb/" + id + ".jpg", "image"]);
    });
    jobs.forEach(function (job) {
      var l = document.createElement("link");
      l.rel = "prefetch";
      l.as = job[1];
      l.href = job[0];
      document.head.appendChild(l);
    });
  }

  function measureStage() {
    var rect = els.viewport.getBoundingClientRect();
    var W = rect.width;
    var H = rect.height;
    if (W < 10 || H < 10) return null;
    var cover = Math.max(W / NATIVE_W, H / NATIVE_H);
    var planeW = NATIVE_W * cover;
    var planeH = NATIVE_H * cover;
    var dx = (W - planeW) / 2;
    var dy = (H - planeH) / 2;
    // The camera is a full plane, not an object-fit image box. That lets the
    // lens pan from the centre of the courtyard all the way to the left desk
    // on portrait screens, where the initial cover crop cuts the desk away.
    els.camera.style.width = planeW.toFixed(2) + "px";
    els.camera.style.height = planeH.toFixed(2) + "px";
    els.camera.style.left = dx.toFixed(2) + "px";
    els.camera.style.top = dy.toFixed(2) + "px";
    return { W: W, H: H, cover: cover, dx: dx, dy: dy };
  }

  function getCameraTarget() {
    var m = measureStage();
    if (!m) return null;
    var narrow = m.W < 880;
    var compact = m.W < 520;
    var zoom = compact ? 1.8 : narrow ? 1.9 : 2.05;
    // The pen pot sits near source (134, 445). On wide screens zoom there and
    // leave the right side for the brush drawer; on narrow screens put it high
    // above the bottom sheet.
    var screenX = narrow ? Math.min(m.W * 0.5, 134 * m.cover * zoom - 2) : m.W * 0.23;
    var screenY = m.H * (compact ? 0.20 : narrow ? 0.24 : 0.49);
    var tx = screenX - m.dx - 134 * m.cover * zoom;
    var ty = screenY - m.dy - 445 * m.cover * zoom;
    return { transform: "translate3d(" + tx.toFixed(2) + "px," + ty.toFixed(2) + "px,0) scale(" + zoom + ")", zoom: zoom };
  }

  function setCamera(immediate) {
    if (!els.camera) return;
    // Even in the wide state the cover plane must follow viewport resizes.
    measureStage();
    var target = state === "wide" || state === "rewinding" ? { transform: "translate3d(0,0,0) scale(1)" } : getCameraTarget();
    if (!target) return;
    if (immediate) {
      var previous = els.camera.style.transition;
      els.camera.style.transition = "none";
      els.camera.style.transform = target.transform;
      els.camera.getBoundingClientRect();
      els.camera.style.transition = previous;
    } else {
      els.camera.style.transform = target.transform;
    }
  }

  function buildBrushButtons() {
    if (!els.brushRow) return;
    els.brushRow.innerHTML = brushList.map(function (b) {
      var name = Ink.pick(b.nameZh, b.nameEn);
      var title = Ink.pick(b.titleZh, b.titleEn);
      var en = Ink.pick(b.nameEn, b.nameZh);
      return [
        '<button class="garden__brush" type="button" data-garden-brush="' + Ink.esc(b.id) + '"',
        ' style="--accent:' + Ink.esc(b.color) + ';--tint:' + Ink.esc(b.tint) + '"',
        ' aria-label="' + Ink.esc(Ink.t("index.brushAria", { name: name, title: title })) + '" aria-haspopup="dialog">',
        '<span class="garden__brushart"><img src="' + Ink.esc(b.image) + '" width="360" height="360" loading="lazy" alt=""></span>',
        '<span class="garden__brushword"><span class="garden__brushname">' + Ink.esc(name) + '</span>',
        '<span class="garden__brushen">' + Ink.esc(en) + '</span>',
        '<span class="garden__brushtitle">' + Ink.esc(title) + '</span></span>',
        '</button>'
      ].join("");
    }).join("");
  }

  function findBrush(id) {
    for (var i = 0; i < brushList.length; i++) if (brushList[i].id === id) return brushList[i];
    return null;
  }

  function fillDossier(brush) {
    if (!brush) return;
    var name = Ink.pick(brush.nameZh, brush.nameEn);
    var title = Ink.pick(brush.titleZh, brush.titleEn);
    var quote = Ink.pick(brush.catchphraseZh, brush.catchphraseEn);
    els.dossier.style.setProperty("--d-accent", brush.color);
    els.dossier.style.setProperty("--tint", brush.tint);
    els.dossierImg.src = brush.image;
    els.dossierImg.alt = name + " · " + title;
    els.dossierEn.textContent = Ink.pick(brush.nameEn, brush.nameZh);
    els.dossierName.textContent = name;
    els.dossierTitle.textContent = title;
    els.dossierQuote.textContent = "“" + quote + "”";
    els.dossierDesc.textContent = Ink.pick(brush.personalityZh, brush.personalityEn);
    els.dossierScripts.textContent = Ink.pick(brush.scriptsZh, brush.scriptsEn);
    els.dossierFlaw.textContent = Ink.pick(brush.flawZh, brush.flawEn);
    els.dossierDaily.textContent = Ink.pick(brush.dailyZh, brush.dailyEn);
  }

  function openDossier(id) {
    var brush = findBrush(id);
    if (!brush || state === "wide" || state === "zooming" || state === "rewinding") return;
    currentId = id;
    focusBeforeDossier = document.activeElement;
    fillDossier(brush);
    els.pick.classList.remove("is-visible");
    els.pick.hidden = true;
    els.dossier.hidden = false;
    // A fresh class application restarts the little pull-out transition.
    window.requestAnimationFrame(function () {
      els.dossier.classList.add("is-visible");
      var close = els.dossier.querySelector("[data-garden-close]");
      if (close) close.focus({ preventScroll: true });
    });
    state = "dossier";
  }

  function closeDossier() {
    if (state !== "dossier") return;
    state = "asking";
    els.dossier.classList.remove("is-visible");
    els.dossier.hidden = true;
    els.pick.hidden = false;
    window.requestAnimationFrame(function () { els.pick.classList.add("is-visible"); });
    var back = els.brushRow.querySelector('[data-garden-brush="' + currentId + '"]') || els.brushRow.querySelector("[data-garden-brush]");
    if (back) back.focus({ preventScroll: true });
  }

  function enterNetworkAfterPick() {
    if (!currentId || state === "leaving") return;
    state = "leaving";
    Ink.setBrush(currentId);
    if (window.InkJourney) window.InkJourney.beginNetwork();
    window.location.href = "network.html";
  }

  function finishZoom() {
    if (state !== "zooming") return;
    if (!brushList.length) {
      // Brush JSON normally resolves well before the 4.8 s camera move ends.
      zoomTimer = window.setTimeout(finishZoom, 160);
      return;
    }
    state = "asking";
    els.viewport.removeAttribute("aria-busy");
    els.hero.classList.add("is-asking");
    els.pick.hidden = false;
    window.requestAnimationFrame(function () { els.pick.classList.add("is-visible"); });
    window.clearTimeout(pickFocusTimer);
    pickFocusTimer = window.setTimeout(function () {
      if (state !== "asking") return;
      var first = els.brushRow.querySelector("[data-garden-brush]");
      if (first) first.focus({ preventScroll: true });
    }, 500);
  }

  function openPickNow() {
    if (state !== "wide") return false;
    window.clearTimeout(pickFocusTimer);
    window.clearTimeout(zoomTimer);
    state = "zooming";
    if (!prefetchStarted) {
      prefetchStarted = true;
      window.setTimeout(prefetchNetwork, 120);
    }
    els.hero.classList.remove("is-asking");
    els.hero.classList.add("is-zoomed");
    els.viewport.setAttribute("aria-busy", "true");
    els.camera.style.transition = "none";
    setCamera(false);
    zoomTimer = window.setTimeout(function () {
      els.camera.style.transition = "";
      finishZoom();
    }, 30);
    return true;
  }

  function startZoom() {
    if (state !== "wide") return false;
    window.clearTimeout(pickFocusTimer);
    window.clearTimeout(zoomTimer);
    state = "zooming";
    if (!prefetchStarted) {
      prefetchStarted = true;
      window.setTimeout(prefetchNetwork, 120);
    }
    els.hero.classList.remove("is-asking");
    els.hero.classList.add("is-zoomed");
    els.viewport.setAttribute("aria-busy", "true");
    els.camera.style.transition = "";
    setCamera(false);
    zoomTimer = window.setTimeout(finishZoom, reduced ? 80 : CAMERA_MS + 180);
    return true;
  }

  function replay() {
    if (state !== "asking" && state !== "dossier") return;
    window.clearTimeout(zoomTimer);
    window.clearTimeout(pickFocusTimer);
    if (state === "dossier") {
      els.dossier.classList.remove("is-visible");
      els.dossier.hidden = true;
    }
    state = "rewinding";
    els.pick.classList.remove("is-visible");
    els.pick.hidden = true;
    els.hero.classList.remove("is-zoomed", "is-asking");
    els.camera.style.transitionDuration = reduced ? ".01ms" : "1.15s";
    els.camera.style.transform = "translate3d(0,0,0) scale(1)";
    window.clearTimeout(replayTimer);
    replayTimer = window.setTimeout(function () {
      els.camera.style.transitionDuration = "";
      els.camera.style.transition = "";
      if (state !== "rewinding") return;
      state = "wide";
      startZoom();
    }, reduced ? 80 : 1300);
  }

  function bindDossierKeys() {
    document.addEventListener("keydown", function (e) {
      if (state !== "dossier") return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeDossier();
        return;
      }
      if (e.key !== "Tab") return;
      var focusables = Array.prototype.slice.call(els.dossier.querySelectorAll('button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ----------------------------------------------------------------------
     Canvas petals: seeded from the blossom canopy, carried leftwards by wind,
     landing inside the pond ellipse with expanding rings. All drawing happens
     in the source photo's 1206×620 coordinate space, then is mapped exactly
     like object-fit:cover.
     ---------------------------------------------------------------------- */
  function initPetals() {
    var canvas = els.petals;
    if (!canvas || reduced) return;
    var ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;

    var w = 0, h = 0, dpr = 1, cover = 1;
    var petals = [];
    var ripples = [];
    var last = 0;
    var visible = true;
    var raf = 0;
    var COLORS = ["#e7b6b7", "#f2d5cf", "#cf9294", "#f8e8de", "#c15f67", "#dda0a0"];
    // Loose clusters rather than exact flower centres: the point is a light,
    // natural stream, not a botanical diagram.
    var CLUSTERS = [
      { x: 770, y: 35, rx: 100, ry: 45 },
      { x: 900, y: 105, rx: 95, ry: 50 },
      { x: 1010, y: 165, rx: 70, ry: 70 },
      { x: 820, y: 215, rx: 90, ry: 40 },
      { x: 620, y: 190, rx: 105, ry: 42 },
      { x: 470, y: 285, rx: 90, ry: 30 },
      { x: 700, y: 310, rx: 55, ry: 30 }
    ];
    var POND = { x: 535, y: 498, rx: 222, ry: 63 };
    var COUNT = window.innerWidth < 700 ? 13 : 20;

    function rnd(a, b) { return a + Math.random() * (b - a); }

    function sourcePoint() {
      var c = CLUSTERS[Math.floor(Math.random() * CLUSTERS.length)];
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * 0.83;
      return { x: c.x + Math.cos(a) * c.rx * r, y: c.y + Math.sin(a) * c.ry * r };
    }

    function targetPoint() {
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * 0.82;
      return { x: POND.x + Math.cos(a) * POND.rx * r, y: POND.y + Math.sin(a) * POND.ry * r };
    }

    function makePetal(initial) {
      var s = sourcePoint();
      var t = targetPoint();
      var start = { x: s.x, y: s.y };
      var end = { x: t.x, y: t.y };
      return {
        sx: start.x, sy: start.y, ex: end.x, ey: end.y,
        c1x: start.x - rnd(55, 150), c1y: start.y + (end.y - start.y) * rnd(.16, .31),
        c2x: end.x + rnd(70, 145), c2y: end.y - rnd(34, 80),
        t: initial ? Math.random() * 0.93 : 0,
        dur: rnd(6.5, 12.5) * 1000,
        size: rnd(4.4, 8.8),
        alpha: rnd(.55, .9),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        spin: rnd(-1.8, 1.8),
        phase: Math.random() * Math.PI * 2,
        sway: rnd(4, 13)
      };
    }

    function seed() {
      petals = [];
      for (var i = 0; i < COUNT; i++) petals.push(makePetal(true));
    }

    function cubic(p, t) {
      var u = 1 - t;
      return {
        x: u * u * u * p.sx + 3 * u * u * t * p.c1x + 3 * u * t * t * p.c2x + t * t * t * p.ex,
        y: u * u * u * p.sy + 3 * u * u * t * p.c1y + 3 * u * t * t * p.c2y + t * t * t * p.ey
      };
    }

    function measure() {
      var r = els.viewport.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cover = Math.max(w / NATIVE_W, h / NATIVE_H);
      // The canvas lives inside the cover-sized camera plane, so source
      // coordinates map directly; no letterbox offsets are involved.
      canvas.width = Math.round(NATIVE_W * cover * dpr);
      canvas.height = Math.round(NATIVE_H * cover * dpr);
      if (!petals.length) seed();
    }

    function drawPetal(p) {
      var s = p.size;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.flip || 1, 1);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.08);
      ctx.bezierCurveTo(s * .87, -s * .56, s * 1.04, s * .38, 0, s * 1.04);
      ctx.bezierCurveTo(-s * 1.04, s * .38, -s * .87, -s * .56, 0, -s * 1.08);
      ctx.fill();
      ctx.globalAlpha = p.alpha * .42;
      ctx.strokeStyle = "#985f65";
      ctx.lineWidth = Math.max(.45, s * .085);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * .62);
      ctx.quadraticCurveTo(s * .08, 0, 0, s * .72);
      ctx.globalAlpha = p.alpha * .3;
      ctx.stroke();
      ctx.restore();
    }

    function tick(now) {
      raf = window.requestAnimationFrame(tick);
      if (!visible || document.hidden) { last = now; return; }
      if (state === "asking" || state === "dossier" || state === "leaving") { last = now; return; }
      if (!last) last = now;
      var dt = Math.min(.05, (now - last) / 1000);
      last = now;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var S = cover * dpr;
      ctx.setTransform(S, 0, 0, S, 0, 0);

      for (var i = ripples.length - 1; i >= 0; i--) {
        var rp = ripples[i];
        rp.age += dt;
        if (rp.age >= rp.life) { ripples.splice(i, 1); continue; }
        var k = rp.age / rp.life;
        ctx.save();
        ctx.globalAlpha = (1 - k) * .58;
        ctx.strokeStyle = "rgba(255,250,238,.95)";
        ctx.lineWidth = Math.max(.65, 1.36 * (1 - k));
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, 8 + rp.age * 22, 2.4 + rp.age * 5.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = (1 - k) * .28;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, 2 + rp.age * 12, .8 + rp.age * 3.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (var j = 0; j < petals.length; j++) {
        var p = petals[j];
        p.t += dt * 1000 / p.dur;
        if (p.t >= 1) {
          ripples.push({ x: p.ex, y: p.ey, age: 0, life: rnd(2.3, 3.4) });
          petals[j] = makePetal(false);
          continue;
        }
        var pos = cubic(p, p.t);
        var glide = 1 - Math.pow(p.t, 1.8);
        p.x = pos.x + Math.sin(p.phase + p.t * 13) * p.sway * glide;
        p.y = pos.y + Math.sin(p.phase * 1.7 + p.t * 7) * 1.8 * glide;
        p.rot += p.spin * dt;
        p.flip = .38 + .62 * Math.abs(Math.cos(p.phase + p.t * 6.7));
        drawPetal(p);
      }
    }

    measure();
    window.requestAnimationFrame(function () { measure(); });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { measure(); });
      ro.observe(els.viewport);
    } else {
      window.addEventListener("resize", measure);
    }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        visible = entries[0] ? entries[0].isIntersecting : true;
      }, { rootMargin: "120px" }).observe(els.viewport);
    }
    raf = window.requestAnimationFrame(tick);
    window.__inkGardenPetals = function () { return { petals: petals.length, ripples: ripples.length }; };
  }

  function bindSceneTilt() {
    if (!fine || reduced) return;
    var nx = 0, ny = 0, raf = 0;
    function apply() {
      els.tilt.style.setProperty("--garden-ry", deg(nx * 1.25));
      els.tilt.style.setProperty("--garden-rx", deg(-ny * .85));
    }
    els.viewport.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch" || state === "zooming" || state === "rewinding" || state === "leaving") return;
      if (e.target.closest && e.target.closest(".garden__pick, .garden__dossier")) return;
      var r = els.viewport.getBoundingClientRect();
      nx = clamp01(((e.clientX - r.left) / r.width) * 2 - 1);
      ny = clamp01(((e.clientY - r.top) / r.height) * 2 - 1);
      if (!raf) raf = window.requestAnimationFrame(function () { raf = 0; apply(); });
    }, { passive: true });
    function reset() { nx = 0; ny = 0; apply(); }
    els.viewport.addEventListener("pointerleave", reset);
    els.viewport.addEventListener("pointercancel", reset);
  }

  function bindCardTilt(root, selector, useClass, rxVar, ryVar) {
    if (!root || !fine || reduced) return;
    var active = null;
    function reset(card) {
      if (!card) return;
      card.style.removeProperty("--" + rxVar);
      card.style.removeProperty("--" + ryVar);
      if (useClass) card.classList.remove("is-plum-tilt");
    }
    root.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var card = e.target.closest(selector);
      if (!card) return;
      if (active && active !== card) reset(active);
      active = card;
      var r = card.getBoundingClientRect();
      var nx = clamp01(((e.clientX - r.left) / r.width) * 2 - 1);
      var ny = clamp01(((e.clientY - r.top) / r.height) * 2 - 1);
      card.style.setProperty("--" + rxVar, deg(-ny * 4.6));
      card.style.setProperty("--" + ryVar, deg(nx * 5.4));
      if (useClass) card.classList.add("is-plum-tilt");
    }, { passive: true });
    function end() { if (active) reset(active); active = null; }
    root.addEventListener("pointerleave", end);
    root.addEventListener("pointercancel", end);
  }

  function bindBrushes() {
    if (!els.brushRow) return;
    els.brushRow.addEventListener("click", function (e) {
      var b = e.target.closest("[data-garden-brush]");
      if (b) openDossier(b.getAttribute("data-garden-brush"));
    });
    bindCardTilt(els.brushRow, ".garden__brush", false, "bg-rx", "bg-ry");
  }

  function onResize() {
    window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(function () {
      measureStage();
      if (state !== "wide" && state !== "rewinding") setCamera(true);
    });
  }

  function init() {
    if (!document.body || document.body.getAttribute("data-page") !== "index") return;
    els.hero = document.querySelector("[data-garden]");
    if (!els.hero) return;
    els.viewport = els.hero.querySelector("[data-garden-viewport]");
    els.tilt = els.hero.querySelector("[data-garden-tilt]");
    els.camera = els.hero.querySelector("[data-garden-camera]");
    els.petals = els.hero.querySelector("[data-garden-petals]");
    els.pick = els.hero.querySelector("[data-garden-pick]");
    els.dossier = els.hero.querySelector("[data-garden-dossier]");
    els.brushRow = els.hero.querySelector("[data-garden-brushes]");
    els.dossierImg = els.hero.querySelector("[data-garden-dossier-img]");
    els.dossierEn = els.hero.querySelector("[data-garden-dossier-en]");
    els.dossierName = els.hero.querySelector("[data-garden-dossier-name]");
    els.dossierTitle = els.hero.querySelector("[data-garden-dossier-title]");
    els.dossierQuote = els.hero.querySelector("[data-garden-dossier-quote]");
    els.dossierDesc = els.hero.querySelector("[data-garden-dossier-desc]");
    els.dossierScripts = els.hero.querySelector("[data-garden-dossier-scripts]");
    els.dossierFlaw = els.hero.querySelector("[data-garden-dossier-flaw]");
    els.dossierDaily = els.hero.querySelector("[data-garden-dossier-daily]");

    window.InkGarden = {
      open: function () {
        if (state === "wide") return startZoom();
        return state === "zooming" || state === "asking" || state === "dossier" || state === "leaving" || state === "rewinding";
      },
      replay: replay
    };

    measureStage();
    els.hero.querySelector("[data-garden-close]").addEventListener("click", closeDossier);
    els.hero.querySelector("[data-garden-confirm]").addEventListener("click", enterNetworkAfterPick);
    var replayBtn = els.hero.querySelector("[data-garden-replay]");
    if (replayBtn) replayBtn.addEventListener("click", replay);
    bindDossierKeys();
    bindSceneTilt();
    bindBrushes();
    initPetals();
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(els.viewport);
    else window.addEventListener("resize", onResize);

    if (window.Ink && Ink.ready) {
      Ink.ready.then(function () {
        brushList = Ink.brushes ? Ink.brushes() : [];
        buildBrushButtons();
        if (state === "dossier" && currentId) fillDossier(findBrush(currentId));
      });
    }
    document.addEventListener("ink:langchange", function () {
      if (window.Ink && Ink.brushes) {
        brushList = Ink.brushes();
        buildBrushButtons();
        if (state === "dossier" && currentId) {
          var b = findBrush(currentId);
          if (b) fillDossier(b);
        }
      }
    });

    // Header / footer links point at index.html#garden: open straight at the
    // pen pot instead of making the visitor watch the whole camera move again.
    if (location.hash === "#garden") {
      window.setTimeout(function () { if (state === "wide") openPickNow(); }, 80);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
