/* 留墨纪念厅：只读取 data/calli_char_lib.json 中真正存在的单字，
 * 在 Canvas 上拼成 1080×2280、9:19 的羊年竖版壁纸并导出 PNG。 */
(function () {
  "use strict";
  var lib = null;
  var C = { W: 1080, H: 2280 };
  var state = { keywordIndex: 0, styleId: "kaishu", artistId: null, backgroundId: "bg1" };
  var drawSeq = 0;
  var imageCache = new Map();
  var tinCache = new Map();
  var lastDrawOk = false;
  var hasRenderedOnce = false;
  var prewarmStarted = false;
  var HISTORY_KEY = "inkline.wallpaperHistory.v1";
  var HISTORY_LIMIT = 30;
  var historyRecords = [];

  var el = {};

  /* ---------- 工具 ---------- */
  function currentKeyword() { return lib.keywords[state.keywordIndex]; }
  function currentStyle() { return lib.styles.filter(function (s) { return s.id === state.styleId; })[0]; }
  function currentArtist() {
    var st = currentStyle();
    if (!st) return null;
    return st.artists.filter(function (a) { return a.id === state.artistId; })[0] || null;
  }
  function currentBg() {
    return lib.backgrounds.filter(function (b) { return b.id === state.backgroundId; })[0] || lib.backgrounds[0];
  }
  function artistsFor(style, keyword) {
    if (!style || !keyword) return [];
    return style.artists.filter(function (a) {
      return keyword.chars.every(function (ch) { return !!(a.characters && a.characters[ch]); });
    });
  }
  function ensureValidSelection() {
    var kw = currentKeyword();
    var st = lib.styles.filter(function (s) { return s.id === state.styleId; })[0];
    var valid = artistsFor(st, kw);
    if (!valid.length) {
      var fallback = lib.styles.filter(function (s) { return artistsFor(s, kw).length; })[0] || lib.styles[0];
      state.styleId = fallback.id;
      valid = artistsFor(fallback, kw);
    }
    if (!valid.some(function (a) { return a.id === state.artistId; })) {
      state.artistId = valid.length ? valid[0].id : null;
    }
  }
  function fmtNumber(num) { return String(num).padStart(2, "0"); }

  /* ---------- 旁白 ---------- */
  function memoryProvider(brush) {
    var lines = {
      langhao: { zh: "别磨蹭，选好吉语、书家和岁纸，就落墨！", en: "No dawdling—pick the blessing, the hand and the ground, then let the ink fall!" },
      zihao: { zh: "嗯……先看单字是否齐备。少一个字，我可不凑合。", en: "Hmm… first check that every character is available. I won't make do with a missing one." },
      yanghao: { zh: "慢慢选。挑一句你喜欢的，再挑一张看着舒服的岁纸。", en: "Choose slowly. Pick a blessing you like, then a ground that feels right." },
      jianhao: { zh: "四种书体都可以试；不过下拉里只会出现备齐了字的书家。", en: "Try any of the four scripts; only calligraphers with every needed glyph appear in the list." }
    };
    return lines[brush.id] || lines.langhao;
  }

  /* ---------- 动态界面 ---------- */
  function renderKeywords() {
    el.keywordGrid.innerHTML = lib.keywords.map(function (kw, i) {
      var on = i === state.keywordIndex;
      var english = Ink.lang() === "en";
      // 中文版、英文版都先展示简体中文词面；英文版在下方另给英文释义。
      // 这样既能看到真正进入壁纸的汉字，也能读懂原来的文化含义。
      var secondary = english ? kw.glossEn : "";
      return '<button class="keyword-card' + (on ? " is-selected" : "") + (english ? " is-en" : "") + '" type="button" role="radio" aria-checked="' + (on ? "true" : "false") + '" data-keyword="' + i + '" aria-label="' + Ink.esc(Ink.t("memory.keywordAria", { text: kw.text + (english ? " — " + kw.glossEn : "") })) + '"><span class="keyword-card__num" aria-hidden="true">' + fmtNumber(i + 1) + '</span><span class="keyword-card__pinyin">' + Ink.esc(kw.pinyin) + '</span><strong class="keyword-card__text">' + Ink.esc(kw.text) + '</strong><span class="keyword-card__sub">' + Ink.esc(secondary) + '</span></button>';
    }).join("");
  }

  function renderMeaning() {
    var kw = currentKeyword();
    var original = kw.original && kw.original !== kw.text ? (Ink.lang() === "zh" ? "原词「" + kw.original + "」 · " : "Original: " + kw.original + " · ") : "";
    el.keywordMeaningText.textContent = original + (Ink.lang() === "zh" ? kw.meaningZh : kw.meaningEn);
  }

  function renderStyles() {
    var kw = currentKeyword();
    el.styleTabs.innerHTML = lib.styles.map(function (st) {
      var valid = artistsFor(st, kw);
      var on = st.id === state.styleId;
      var disabled = valid.length === 0;
      var name = Ink.pick(st.nameZh, st.nameEn);
      var sub = disabled ? Ink.t("memory.styleUnavailable") : Ink.t("memory.styleCount", { n: valid.length });
      return '<button class="style-tab' + (on ? " is-active" : "") + (disabled ? " is-disabled" : "") + '" type="button" role="button" data-style="' + st.id + '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + Ink.esc(Ink.t("memory.styleAria", { name: name, n: valid.length })) + '"' + (disabled ? " disabled" : "") + '><strong>' + Ink.esc(name) + '</strong><small>' + Ink.esc(sub) + '</small></button>';
    }).join("");
  }

  function renderArtistSelect() {
    var st = currentStyle();
    var kw = currentKeyword();
    var valid = artistsFor(st, kw);
    var styleName = Ink.pick(st.nameZh, st.nameEn);
    el.artistSelect.innerHTML = valid.map(function (a) {
      var label = [Ink.pick(a.nameZh, a.nameEn), Ink.pick(a.dynastyZh, a.dynastyEn), styleName].join(" · ");
      return '<option value="' + Ink.esc(a.id) + '">' + Ink.esc(label) + '</option>';
    }).join("");
    el.artistSelect.value = state.artistId || "";
    renderArtistMeta();
  }

  function renderArtistMeta() {
    var a = currentArtist(), st = currentStyle();
    if (!a || !st) { el.artistMeta.textContent = ""; return; }
    el.artistMeta.textContent = Ink.t("memory.artistMeta", {
      name: Ink.pick(a.nameZh, a.nameEn),
      dynasty: Ink.pick(a.dynastyZh, a.dynastyEn),
      style: Ink.pick(st.nameZh, st.nameEn),
      count: Object.keys(a.characters || {}).length
    });
  }

  function rewardsNow() {
    return Ink.rewards ? Ink.rewards.get() : { points: 0, unlockedCount: 3 };
  }
  function walletTextState(r) {
    var total = (Ink.rewards && Ink.rewards.costs ? Ink.rewards.costs.length : lib.backgrounds.length);
    return { points: r.points, unlocked: r.unlockedCount, total: total };
  }
  function renderWallet() {
    var r = rewardsNow(), s = walletTextState(r);
    document.querySelectorAll("[data-wallet-points]").forEach(function (node) { node.textContent = s.points; });
    document.querySelectorAll("[data-wallet-unlocked]").forEach(function (node) { node.textContent = Ink.t("gallery.rewardUnlocked", { unlocked: s.unlocked, total: s.total }); });
  }
  function renderBackgrounds() {
    var wallet = rewardsNow();
    el.backgroundGrid.innerHTML = lib.backgrounds.map(function (bg, i) {
      var on = bg.id === state.backgroundId;
      var unlocked = i < wallet.unlockedCount;
      var cost = (Ink.rewards && Ink.rewards.costs[i]) || 0;
      var name = Ink.pick(bg.nameZh, bg.nameEn);
      var alpha = unlocked ? Ink.t("memory.bgAria", { name: name }) : Ink.t("memory.bgLockedAria", { name: name, cost: cost, points: wallet.points });
      var lock = unlocked ? "" : '<span class="background-card__lock" aria-hidden="true">' + Ink.esc(Ink.t("memory.bgLockCost", { cost: cost })) + '</span>';
      return '<button class="background-card' + (on ? " is-selected" : "") + (unlocked ? "" : " is-locked") + '" type="button" role="radio" aria-checked="' + (on ? "true" : "false") + '" data-background="' + bg.id + '" data-background-index="' + i + '" aria-label="' + Ink.esc(alpha) + '"><span class="background-card__frame"><img src="' + Ink.esc(bg.file) + '" alt="" loading="lazy" draggable="false">' + lock + '</span><span class="background-card__meta"><span class="background-card__num" aria-hidden="true">' + fmtNumber(i + 1) + '</span><span class="background-card__name">' + Ink.esc(Ink.lang() === "zh" ? bg.nameZh : bg.nameEn.replace(/^Ground [IVX]+ · /, "")) + '</span></span></button>';
    }).join("");
  }
  function tryUnlockBackground(index) {
    var bg = lib.backgrounds[index];
    if (!bg || !Ink.rewards) return;
    var r = rewardsNow();
    if (index < r.unlockedCount) { state.backgroundId = bg.id; renderBackgrounds(); renderWallet(); drawWallpaper(); return; }
    if (index > r.unlockedCount) { Ink.toast(Ink.t("memory.bgUnlockOrder")); return; }
    var cost = Ink.rewards.costs[index] || 0;
    if (r.points < cost) {
      Ink.toast(Ink.t("memory.bgUnlockNeed", { gap: cost - r.points }));
      return;
    }
    var name = Ink.pick(bg.nameZh, bg.nameEn);
    if (!window.confirm(Ink.t("memory.bgUnlockConfirm", { cost: cost, name: name }))) return;
    var result = Ink.rewards.unlockNext(index);
    if (!result.ok) {
      if (result.reason === "order") Ink.toast(Ink.t("memory.bgUnlockOrder"));
      else Ink.toast(Ink.t("memory.bgUnlockNeed", { gap: Math.max(0, (result.cost || cost) - r.points) }));
      return;
    }
    state.backgroundId = bg.id;
    renderAll();
    Ink.toast(Ink.t("memory.bgUnlocked", { name: name }));
  }

  function renderPreviewMeta() {
    var kw = currentKeyword(), a = currentArtist(), st = currentStyle();
    el.previewPhrase.textContent = Ink.lang() === "zh" ? kw.text : kw.text + " · " + kw.glossEn;
    el.previewArtist.textContent = a && st ? [Ink.pick(a.nameZh, a.nameEn), Ink.pick(a.dynastyZh, a.dynastyEn), Ink.pick(st.nameZh, st.nameEn)].join(" · ") : "";
  }

  function renderAll() {
    renderKeywords();
    renderMeaning();
    renderStyles();
    renderArtistSelect();
    renderBackgrounds();
    renderWallet();
    renderPreviewMeta();
    drawWallpaper();
  }

  function explainKeyword() {
    var kw = currentKeyword();
    var speech = {
      zh: "吉语「" + kw.text + "」" + (kw.original && kw.original !== kw.text ? "，原词「" + kw.original + "」" : "") + "：" + kw.meaningZh,
      en: "Blessing, displayed as “" + kw.text + "”" + (kw.original && kw.original !== kw.text ? " (original: " + kw.original + ")" : "") + ". " + kw.meaningEn
    };
    Ink.speak(speech, { force: true });
  }

  /* ---------- Canvas 合成 ---------- */
  function loadImage(src) {
    if (!imageCache.has(src)) {
      imageCache.set(src, new Promise(function (resolve, reject) {
        var img = new Image();
        img.decoding = "async";
        img.onload = function () {
          // Resolve after decoding so the canvas draw does not pay the decoder
          // cost on the main thread at the moment a selection changes.
          if (img.decode) img.decode().then(function () { resolve(img); }, function () { resolve(img); });
          else resolve(img);
        };
        img.onerror = function () { reject(new Error("Image failed: " + src)); };
        img.dataset.src = src;
        var mapped = window.location.protocol === "file:" && window.INK_FILE_IMAGES ? window.INK_FILE_IMAGES[src] : null;
        img.src = mapped || encodeURI(src);
      }));
    }
    return imageCache.get(src);
  }

  function tintGlyph(img, ink) {
    // 透明墨迹单字 -> 染成岁纸指定的墨色，并把小幅投影一起烘焙进缓存。
    // 旧版每次换选项都在 1080×2280 主画布上重算 shadowBlur，耗时明显。
    var key = (img.dataset.src || img.src || "") + "|" + ink;
    if (tinCache.has(key)) return tinCache.get(key);
    var flat = document.createElement("canvas");
    flat.width = img.naturalWidth;
    flat.height = img.naturalHeight;
    var fc = flat.getContext("2d");
    fc.drawImage(img, 0, 0);
    fc.globalCompositeOperation = "source-in";
    fc.fillStyle = ink;
    fc.fillRect(0, 0, flat.width, flat.height);
    fc.globalCompositeOperation = "source-over";
    var pad = 44;
    var canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth + pad * 2;
    canvas.height = img.naturalHeight + pad * 2;
    var c = canvas.getContext("2d");
    c.shadowColor = (ink === "#2A1C16" || ink === "#321E16" || ink === "#302019") ? "rgba(255,248,230,.28)" : "rgba(50,16,10,.28)";
    c.shadowBlur = 24;
    c.shadowOffsetY = 6;
    c.drawImage(flat, pad, pad);
    var tile = { canvas: canvas, pad: pad };
    if (tinCache.size >= 16) tinCache.clear();
    tinCache.set(key, tile);
    return tile;
  }

  function schedulePrewarm() {
    if (prewarmStarted || !lib) return;
    prewarmStarted = true;
    var conn = navigator.connection;
    if (conn && conn.saveData) return;
    var first = !hasRenderedOnce;
    if (first) return;
    var jobs = [];
    var seen = {};
    function add(src) {
      if (!src || seen[src] || imageCache.has(src)) return;
      seen[src] = true;
      jobs.push(src);
    }
    lib.backgrounds.forEach(function (bg) { add(bg.file); });
    var all = window.innerWidth >= 760;
    (all ? lib.styles : [currentStyle()]).forEach(function (st) {
      if (!st) return;
      st.artists.forEach(function (a) {
        Object.keys(a.characters || {}).forEach(function (ch) { add(a.characters[ch]); });
      });
    });
    function next() {
      if (!jobs.length) return;
      loadImage(jobs.shift()).catch(function () {}).then(function () {
        window.setTimeout(next, 18);
      });
    }
    if (window.requestIdleCallback) window.requestIdleCallback(next, { timeout: 1800 });
    else window.setTimeout(next, 450);
  }

  async function drawWallpaper() {
    if (!lib) return;
    var seq = ++drawSeq;
    var kw = currentKeyword(), a = currentArtist(), st = currentStyle(), cfg = currentBg();
    if (!kw || !a || !st || !cfg) return;
    var refreshing = hasRenderedOnce;
    el.canvasFrame.classList.toggle("is-refreshing", refreshing);
    el.canvasFrame.setAttribute("aria-busy", "true");
    el.canvasLoading.hidden = false;
    el.canvasLoading.classList.remove("is-error");
    el.canvasLoading.innerHTML = '<span class="ink-loader" aria-hidden="true"></span><span>' + Ink.esc(Ink.t("memory.loading")) + '</span>';
    lastDrawOk = false;
    el.exportPng.disabled = true;
    try {
      var glyphSrcs = kw.chars.map(function (ch) { return a.characters[ch]; });
      var loaded = await Promise.all([loadImage(cfg.file)].concat(glyphSrcs.map(loadImage)));
      if (seq !== drawSeq) return;
      var bgImg = loaded[0];
      var glyphImgs = loaded.slice(1);
      var ctx = el.canvas.getContext("2d");
      ctx.clearRect(0, 0, C.W, C.H);

      // 背景：按 9:19 居中 cover 裁切
      var scale = Math.max(C.W / bgImg.naturalWidth, C.H / bgImg.naturalHeight);
      var sw = C.W / scale, sh = C.H / scale;
      var sx = (bgImg.naturalWidth - sw) / 2, sy = (bgImg.naturalHeight - sh) / 2;
      ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, C.W, C.H);

      // 只绘制竖排集字与岁纸本身；不再加入题签、落款、印章、年份或水印文字。
      // 四字都来自同一书家、同一书体；单字素材已归一化为 600×600 方形.
      // 字形按同一 cell 尺寸绘制，并且共用一条竖直中轴，不左右错落。
      for (var i = 0; i < glyphImgs.length; i++) {
        var img = glyphImgs[i];
        var cell = cfg.cell;
        var cx = cfg.centerX;
        var cy = cfg.textTop + i * cell + cell / 2;
        var maxSide = cell * 0.94;
        var gs = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight);
        var gw = img.naturalWidth * gs, gh = img.naturalHeight * gs;
        var tile = tintGlyph(img, cfg.ink);
        ctx.save();
        ctx.globalAlpha = 0.97;
        // The shadow is already baked into the padded tile; draw the whole
        // tile centred on the glyph's original frame, not on the padded image.
        ctx.drawImage(tile.canvas,
          cx - gw / 2 - tile.pad * gs, cy - gh / 2 - tile.pad * gs,
          (img.naturalWidth + tile.pad * 2) * gs, (img.naturalHeight + tile.pad * 2) * gs);
        ctx.restore();
      }

      if (seq !== drawSeq) return;
      lastDrawOk = true;
      hasRenderedOnce = true;
      el.canvasFrame.classList.remove("is-refreshing");
      el.canvasFrame.setAttribute("aria-busy", "false");
      el.canvasLoading.hidden = true;
      el.exportPng.disabled = false;
      schedulePrewarm();
    } catch (err) {
      if (seq !== drawSeq) return;
      console.error(err);
      el.canvasFrame.classList.remove("is-refreshing");
      el.canvasFrame.setAttribute("aria-busy", "false");
      el.exportPng.disabled = true;
      el.canvasLoading.classList.add("is-error");
      el.canvasLoading.innerHTML = '<span>' + Ink.esc(Ink.t("memory.error")) + '</span>';
      Ink.toast(Ink.t("memory.canvasError"));
    }
  }

  /* ---------- 留墨手记：可检索的壁纸历史 ---------- */
  function historyDate(iso) {
    try {
      return new Intl.DateTimeFormat(Ink.lang() === "en" ? "en-US" : "zh-CN", {
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
      }).format(new Date(iso));
    } catch (e) { return new Date(iso).toLocaleString(); }
  }
  function historySearchText(r) {
    return [r.kw, r.kwEn, r.original, r.pinyin, r.artistZh, r.artistEn,
      r.styleZh, r.styleEn, r.bgZh, r.bgEn, r.createdAt, historyDate(r.createdAt)].join(" ").toLowerCase();
  }
  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      historyRecords = Array.isArray(arr) ? arr.filter(function (r) { return r && r.id; }).slice(0, HISTORY_LIMIT) : [];
    } catch (e) { historyRecords = []; }
  }
  function persistHistory(list) {
    var attempt = list.slice();
    try {
      while (attempt.length) {
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(attempt));
          historyRecords = attempt;
          return true;
        } catch (err) { attempt.pop(); }
      }
      try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* no-op */ }
      historyRecords = [];
      return false;
    } catch (e) { return false; }
  }
  function makeHistoryThumb() {
    try {
      var c = document.createElement("canvas");
      c.width = 300; c.height = Math.round(300 * C.H / C.W);
      c.getContext("2d").drawImage(el.canvas, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.72);
    } catch (e) { return ""; }
  }
  function addHistoryRecord(snap) {
    var kw = lib.keywords[snap.keywordIndex], st = lib.styles.filter(function (x) { return x.id === snap.styleId; })[0];
    var a = st && st.artists.filter(function (x) { return x.id === snap.artistId; })[0];
    var bg = lib.backgrounds.filter(function (x) { return x.id === snap.backgroundId; })[0] || lib.backgrounds[0];
    if (!kw || !st || !a || !bg) return false;
    historyRecords.unshift({
      id: "h" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
      createdAt: new Date().toISOString(),
      keywordIndex: snap.keywordIndex, styleId: snap.styleId, artistId: snap.artistId, backgroundId: snap.backgroundId,
      kw: kw.text, kwEn: kw.glossEn, original: kw.original || "", pinyin: kw.pinyin || "",
      artistZh: a.nameZh, artistEn: a.nameEn, styleZh: st.nameZh, styleEn: st.nameEn,
      bgZh: bg.nameZh, bgEn: bg.nameEn, thumb: snap.thumb || ""
    });
    while (historyRecords.length > HISTORY_LIMIT) historyRecords.pop();
    return persistHistory(historyRecords);
  }
  function historyPhrase(r) {
    return Ink.lang() === "en" ? (r.kw + (r.kwEn ? " · " + r.kwEn : "")) : r.kw;
  }
  function historyByline(r) {
    var en = Ink.lang() === "en";
    var bg = en ? String(r.bgEn || "").replace(/^Ground [IVX]+ · /, "") : (r.bgZh || "");
    return [en ? r.artistEn : r.artistZh, en ? r.styleEn : r.styleZh, bg].filter(Boolean).join(" · ");
  }
  function renderHistory() {
    if (!el.historyGrid) return;
    var q = (el.historySearch.value || "").trim().toLowerCase();
    var list = historyRecords.filter(function (r) { return !q || historySearchText(r).indexOf(q) !== -1; });
    el.historyCount.textContent = historyRecords.length
      ? Ink.t(q ? "memory.historyCountFiltered" : "memory.historyCount", { n: list.length, total: historyRecords.length })
      : "";
    el.historyEmpty.hidden = list.length > 0;
    el.historyEmpty.textContent = Ink.t(historyRecords.length ? "memory.historyNoMatch" : "memory.historyEmpty");
    el.historyClear.disabled = historyRecords.length === 0;
    el.historyGrid.innerHTML = list.map(function (r) {
      var aria = Ink.t("memory.historyReopenAria", { phrase: historyPhrase(r), by: historyByline(r) });
      return '<button class="history-card" type="button" data-history-id="' + Ink.esc(r.id) + '" aria-label="' + Ink.esc(aria) + '">' +
        '<span class="history-card__thumb"><img src="' + Ink.esc(r.thumb || "") + '" alt="" loading="lazy" draggable="false"></span>' +
        '<span class="history-card__copy">' +
          '<span class="history-card__date">' + Ink.esc(historyDate(r.createdAt)) + '</span>' +
          '<strong class="history-card__phrase">' + Ink.esc(historyPhrase(r)) + '</strong>' +
          '<span class="history-card__meta">' + Ink.esc(historyByline(r)) + '</span>' +
          '<span class="history-card__action">' + Ink.esc(Ink.t("memory.historyReopen")) + ' <i aria-hidden="true">→</i></span>' +
        '</span></button>';
    }).join("");
  }
  function reopenHistory(id) {
    var r = historyRecords.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    state.keywordIndex = r.keywordIndex; state.styleId = r.styleId; state.artistId = r.artistId; state.backgroundId = r.backgroundId;
    if (!lib.keywords[state.keywordIndex]) state.keywordIndex = 0;
    if (!lib.backgrounds.some(function (b) { return b.id === state.backgroundId; })) state.backgroundId = "bg1";
    ensureValidSelection();
    renderAll();
    var studio = document.querySelector(".memory-studio");
    if (studio) studio.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    Ink.resetNarration();
    Ink.toast(Ink.t("memory.historyReopened"));
  }
  function clearHistory() {
    if (!historyRecords.length) return;
    if (!window.confirm(Ink.t("memory.historyClearConfirm"))) return;
    historyRecords = [];
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* no-op */ }
    el.historySearch.value = "";
    renderHistory();
    Ink.toast(Ink.t("memory.historyCleared"));
  }

  /* ---------- 交互 ---------- */
  function selectKeyword(index) {
    state.keywordIndex = index;
    ensureValidSelection();
    renderKeywords();
    renderMeaning();
    renderStyles();
    renderArtistSelect();
    renderPreviewMeta();
    explainKeyword();
    drawWallpaper();
  }
  function selectStyle(styleId) {
    state.styleId = styleId;
    state.artistId = null;
    ensureValidSelection();
    renderStyles();
    renderArtistSelect();
    renderPreviewMeta();
    drawWallpaper();
  }
  function resetCreator() {
    state.keywordIndex = 0;
    state.styleId = "kaishu";
    state.artistId = null;
    state.backgroundId = "bg1";
    ensureValidSelection();
    renderAll();
    Ink.resetNarration();
    Ink.toast(Ink.t("memory.resetToast"));
  }

  function exportPng() {
    if (!lastDrawOk || el.exportPng.disabled) return;
    var kw = currentKeyword(), a = currentArtist();
    var snap = { keywordIndex: state.keywordIndex, styleId: state.styleId, artistId: state.artistId, backgroundId: state.backgroundId, thumb: makeHistoryThumb() };
    el.exportPng.disabled = true;
    var old = el.exportPng.querySelector("span").textContent;
    el.exportPng.querySelector("span").textContent = Ink.t("memory.exporting");
    try {
      el.canvas.toBlob(function (blob) {
        el.exportPng.querySelector("span").textContent = old;
        el.exportPng.disabled = false;
        if (!blob) { Ink.toast(Ink.t("memory.exportError")); return; }
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "inkline-blossoms-" + kw.id + "-" + a.id + "-" + lib.meta.year + ".png";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        var kept = addHistoryRecord(snap);
        if (kept) { el.historySearch.value = ""; renderHistory(); }
        Ink.toast(Ink.t(kept ? "memory.exportDoneLedger" : "memory.exportDone"));
      }, "image/png");
    } catch (err) {
      el.exportPng.disabled = false;
      el.exportPng.querySelector("span").textContent = old;
      Ink.toast(Ink.t("memory.exportError"));
    }
  }

  function bindEvents() {
    el.keywordGrid.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-keyword]");
      if (btn) selectKeyword(Number(btn.getAttribute("data-keyword")));
    });
    el.styleTabs.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-style]");
      if (btn && !btn.disabled) selectStyle(btn.getAttribute("data-style"));
    });
    el.artistSelect.addEventListener("change", function () {
      state.artistId = el.artistSelect.value;
      renderArtistMeta();
      renderPreviewMeta();
      drawWallpaper();
    });
    el.backgroundGrid.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-background]");
      if (!btn) return;
      if (btn.classList.contains("is-locked")) { tryUnlockBackground(Number(btn.getAttribute("data-background-index"))); return; }
      state.backgroundId = btn.getAttribute("data-background");
      renderBackgrounds();
      drawWallpaper();
    });
    document.addEventListener("ink:rewardschange", function () { renderWallet(); renderBackgrounds(); });
    el.exportPng.addEventListener("click", exportPng);
    el.resetCreator.addEventListener("click", resetCreator);
    el.historySearch.addEventListener("input", renderHistory);
    el.historyClear.addEventListener("click", clearHistory);
    el.historyGrid.addEventListener("click", function (event) {
      var card = event.target.closest("[data-history-id]");
      if (card) reopenHistory(card.getAttribute("data-history-id"));
    });
    document.addEventListener("ink:langchange", function () {
      // 保留当前选择，仅重绘界面与 Canvas；关键词释义旁白由 common.js 转为英文
      renderAll();
      renderHistory();
    });
  }

  async function init() {
    el.keywordGrid = document.getElementById("keywordGrid");
    el.keywordMeaningText = document.getElementById("keywordMeaningText");
    el.styleTabs = document.getElementById("styleTabs");
    el.artistSelect = document.getElementById("artistSelect");
    el.artistMeta = document.getElementById("artistMeta");
    el.backgroundGrid = document.getElementById("backgroundGrid");
    el.previewPhrase = document.getElementById("previewPhrase");
    el.previewArtist = document.getElementById("previewArtist");
    el.canvas = document.getElementById("wallpaperCanvas");
    el.canvasFrame = document.getElementById("canvasFrame");
    el.canvasLoading = document.getElementById("canvasLoading");
    el.exportPng = document.getElementById("exportPng");
    el.resetCreator = document.getElementById("resetCreator");
    el.historySearch = document.getElementById("historySearch");
    el.historyClear = document.getElementById("historyClear");
    el.historyGrid = document.getElementById("historyGrid");
    el.historyEmpty = document.getElementById("historyEmpty");
    el.historyCount = document.getElementById("historyCount");

    Ink.setNarrationProvider(function (brush) { return memoryProvider(brush); });
    try {
      await Ink.ensureFileImages();
      lib = await Ink.fetchJSON("data/calli_char_lib.json");
      state.keywordIndex = 0;
      state.styleId = "kaishu";
      state.backgroundId = "bg1";
      ensureValidSelection();
      renderAll();
      loadHistory();
      bindEvents();
      renderHistory();
      renderWallet();
      Ink.observeReveal(document);
    } catch (err) {
      console.error(err);
      Ink.toast(Ink.t("memory.error"));
      el.keywordGrid.innerHTML = '<p class="loading-line">' + Ink.esc(Ink.t("memory.error")) + '</p>';
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
