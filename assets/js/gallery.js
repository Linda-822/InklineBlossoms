/* 墨宝展区：横向卷轴、拓片放大预览、辨迹识家与法书修复。
 * 所有图像都来自本地 assets；外链新标签打开；没有新增历史事实。 */
(function () {
  "use strict";

  var track, filtersHost, prevBtn, nextBtn, progress, workDialog, workDialogBody, workDialogClose, workDialogTitle;
  var works = [], workById = {}, allPeople = [], calli = null;
  var activeFilter = "all";
  var openWorkId = null;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var IDENTIFY_LIMIT = 10;
  var identify = { item: null, choices: [], answered: false, selected: null, roundAnswered: 0, roundScore: 0, finished: false, hint: null, hintViaVoice: false };
  var restore = { work: null, dataUrl: "", order: [], selected: null, solved: false, moves: 0, feedbackMode: null, hint: null, loading: false, token: 0 };
  var renderToken = 0;

  /* ---------- 双语模板小工具 ---------- */
  function fill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (_, k) { return vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : "{" + k + "}"; });
  }
  function both(key, zhVars, enVars) {
    var d = window.INK_I18N;
    return { zh: fill(d.zh[key] || key, zhVars || enVars), en: fill(d.en[key] || key, enVars || zhVars) };
  }
  function langOf(obj) { return obj ? (Ink.lang() === "zh" ? obj.zh : obj.en) : ""; }
  function person(p) { return Ink.pick(p.nameZh, p.nameEn); }
  function pTitle(w) { return Ink.pick(w.titleZh, w.titleEn); }
  function workArtist(w) { return person(w.artist); }

  function baseProvider() {
    var lines = {
      langhao: { zh: "别磨蹭，先把卷轴拉开。悬停看释文，点拓片可放大；下面还有两局墨戏，敢不敢来？", en: "No dawdling—unroll the scroll. Hover to read the text and enlarge the rubbings; two rounds of Ink Play wait below." },
      zihao: { zh: "嗯……先读释文，再辨笔意。公版拓片可放大，馆藏只外链，别点错了。", en: "Hmm… read the note first, then the brushwork. Public-domain rubbings enlarge here; museum images link out—mind the difference." },
      yanghao: { zh: "慢慢看，不必一口气读完五十件。累了，就来玩一局辨迹识家。", en: "Take your time; no need to read all fifty at once. When you tire, try a round of Identify the Hand." },
      jianhao: { zh: "先看古人真迹，再去留墨厅集字。两处不同，可别混在一起哦。", en: "See the historical works first, then make a character collage in the Memory Hall. They are different things—don't mix them up." }
    };
    return function (brush) { return lines[brush.id] || lines.langhao; };
  }

  /* ---------- 展览数据 ---------- */
  function flattenWorks(doc) {
    var list = [];
    doc.nodes.forEach(function (p) {
      (p.works || []).forEach(function (w) {
        var copy = Object.assign({}, w, { artist: p });
        list.push(copy);
      });
    });
    list.sort(function (a, b) { return a.index - b.index; });
    return list;
  }

  function buildFilters() {
    var zoomCount = works.filter(function (w) { return w.access === "zoom"; }).length;
    var items = [
      { key: "all", label: Ink.t("gallery.filterAll"), count: works.length },
      { key: "zoom", label: Ink.t("gallery.filterRubbing"), count: zoomCount },
      { key: "external", label: Ink.t("gallery.filterMuseum"), count: works.length - zoomCount }
    ];
    filtersHost.innerHTML = items.map(function (it) {
      return '<button class="filter-pill' + (activeFilter === it.key ? " is-active" : "") + '" type="button" data-filter="' + it.key + '" aria-pressed="' + (activeFilter === it.key ? "true" : "false") + '" aria-label="' + Ink.esc(Ink.t("gallery.filterAria", { name: it.label })) + '">' + Ink.esc(it.label) + '<small>' + it.count + '</small></button>';
    }).join("");
  }

  function filteredWorks() {
    if (activeFilter === "all") return works;
    return works.filter(function (w) { return w.access === activeFilter; });
  }

  function cardHTML(w) {
    var title = pTitle(w), artist = workArtist(w), dynasty = Ink.pick(w.artist.dynastyZh, w.artist.dynastyShortEn);
    var script = Ink.pick(w.scriptZh, w.scriptEn), note = Ink.pick(w.noteZh, w.noteEn);
    var inst = Ink.pick(w.institutionZh, w.institutionEn), source = Ink.pick(w.linkSourceZh, w.linkSourceEn);
    var zoomable = w.access === "zoom";
    var alt = Ink.t("gallery.imageAria", { title: title, artist: artist });
    var media = '<img src="' + Ink.esc(w.thumb) + '" alt="' + Ink.esc(alt) + '" loading="lazy" draggable="false" width="960" height="720">';
    var opener = zoomable
      ? '<button class="work-card__open" type="button" data-zoom="' + Ink.esc(w.id) + '" aria-label="' + Ink.esc(Ink.t("gallery.zoomAria", { title: title })) + '">' + media + '</button>'
      : '<a class="work-card__open" href="' + Ink.esc(w.url) + '" target="_blank" rel="noopener" aria-label="' + Ink.esc(Ink.t("gallery.externalAria", { title: title, source: source })) + '">' + media + '</a>';
    var overlayAction = zoomable
      ? '<button type="button" class="small-action" data-zoom="' + Ink.esc(w.id) + '">' + Ink.esc(Ink.t("gallery.zoomAction")) + '</button>'
      : '';
    var official = w.url
      ? '<a class="small-action small-action--link" href="' + Ink.esc(w.url) + '" target="_blank" rel="noopener">' + Ink.esc(Ink.t("gallery.externalAction")) + ' <span aria-hidden="true">↗</span></a>'
      : '';
    return [
      '<article class="work-card" data-work="' + Ink.esc(w.id) + '">',
      '  <div class="work-card__frame">',
      '    <span class="work-card__index" aria-hidden="true">' + String(w.index).padStart(2, "0") + '</span>',
      '    ' + opener,
      '    <span class="work-card__badge' + (zoomable ? " is-zoom" : "") + '">' + Ink.esc(Ink.t(zoomable ? "gallery.zoomBadge" : "gallery.museumBadge")) + '</span>',
      '    <div class="work-card__overlay">',
      '      <div class="work-card__overlay-inner">',
      '        <p class="work-card__overlay-kicker">' + Ink.esc(Ink.t("gallery.noteLabel")) + '</p>',
      '        <p class="work-card__note">' + Ink.esc(note) + '</p>',
      '        <dl class="work-card__meta">',
      '          <div><dt>' + Ink.esc(Ink.t("gallery.yearLabel")) + '</dt><dd>' + Ink.esc(dynasty) + '</dd></div>',
      '          <div><dt>' + Ink.esc(Ink.t("gallery.provenanceLabel")) + '</dt><dd>' + Ink.esc(inst) + (inst !== source ? ' · ' + Ink.esc(source) : '') + '</dd></div>',
      '        </dl>',
      '        <p class="work-card__credit">' + Ink.esc(Ink.t("gallery.creditLabel")) + ' · ' + Ink.esc(Ink.pick(w.imageCreditZh, w.imageCreditEn)) + '</p>',
      '        <div class="work-card__actions">' + overlayAction + official + '</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="work-card__caption">',
      '    <h3>' + Ink.esc(title) + '</h3>',
      '    <p>' + Ink.esc(artist) + ' <i aria-hidden="true"></i> ' + Ink.esc(dynasty) + '</p>',
      '    <span class="work-card__script">' + Ink.esc(script) + '</span>',
      '  </div>',
      '</article>'
    ].join("");
  }

  function renderGallery() {
    if (!track) return;
    var list = filteredWorks();
    var previous = track.scrollWidth > track.clientWidth ? track.scrollLeft / (track.scrollWidth - track.clientWidth) : 0;
    track.innerHTML = list.map(cardHTML).join("");
    if (track.clientWidth > 0) track.scrollLeft = previous * Math.max(0, track.scrollWidth - track.clientWidth);
    updateScrollControls();
  }

  /* ---------- 横向卷轴 ---------- */
  function updateScrollControls() {
    if (!track) return;
    var max = Math.max(0, track.scrollWidth - track.clientWidth);
    var atStart = track.scrollLeft <= 2, atEnd = track.scrollLeft >= max - 2;
    if (prevBtn) { prevBtn.disabled = atStart; prevBtn.setAttribute("aria-disabled", atStart ? "true" : "false"); }
    if (nextBtn) { nextBtn.disabled = atEnd; nextBtn.setAttribute("aria-disabled", atEnd ? "true" : "false"); }
    var pct = max > 0 ? Math.min(1, Math.max(0, track.scrollLeft / max)) : 0;
    if (progress) progress.style.width = (Math.max(8, pct * 100)) + "%";
  }
  function scrollGallery(dir) {
    if (!track) return;
    var amount = Math.max(280, Math.round(track.clientWidth * 0.72)) * dir;
    track.scrollBy({ left: amount, behavior: reducedMotion ? "auto" : "smooth" });
  }

  /* ---------- 拓片放大预览 ---------- */
  function openZoom(id) {
    var w = workById[id];
    if (!w || w.access !== "zoom" || !workDialog) return;
    openWorkId = id;
    renderDialog(w);
    if (!workDialog.open) workDialog.showModal();
    document.documentElement.classList.add("has-dialog");
  }
  function renderDialog(w) {
    if (!w) return;
    var title = pTitle(w), artist = workArtist(w);
    var script = Ink.pick(w.scriptZh, w.scriptEn), note = Ink.pick(w.noteZh, w.noteEn);
    var inst = Ink.pick(w.institutionZh, w.institutionEn), source = Ink.pick(w.linkSourceZh, w.linkSourceEn);
    var dynasty = Ink.pick(w.artist.dynastyZh, w.artist.dynastyShortEn);
    workDialogBody.innerHTML = [
      '<div class="lightbox__grid">',
      '  <div class="lightbox__figure"><img src="' + Ink.esc(w.thumb) + '" alt="' + Ink.esc(Ink.t("gallery.imageAria", { title: title, artist: artist })) + '"><p>' + Ink.esc(Ink.t("gallery.creditLabel")) + ' · ' + Ink.esc(Ink.pick(w.imageCreditZh, w.imageCreditEn)) + '</p></div>',
      '  <div class="lightbox__copy">',
      '    <p class="eyebrow">' + Ink.esc(Ink.t("gallery.dialogTitle")) + '</p>',
      '    <h2 id="workDialogTitle">' + Ink.esc(title) + '</h2>',
      '    <p class="lightbox__artist">' + Ink.esc(artist) + ' <i aria-hidden="true"></i> ' + Ink.esc(dynasty) + '</p>',
      '    <p class="lightbox__note">' + Ink.esc(note) + '</p>',
      '    <dl class="lightbox__facts">',
      '      <div><dt>' + Ink.esc(Ink.t("detail.scriptLabel")) + '</dt><dd>' + Ink.esc(script) + '</dd></div>',
      '      <div><dt>' + Ink.esc(Ink.t("gallery.yearLabel")) + '</dt><dd>' + Ink.esc(dynasty) + '</dd></div>',
      '      <div><dt>' + Ink.esc(Ink.t("detail.institutionLabel")) + '</dt><dd>' + Ink.esc(inst) + '</dd></div>',
      '      <div><dt>' + Ink.esc(Ink.t("detail.sourceLabel")) + '</dt><dd>' + Ink.esc(source) + '</dd></div>',
      '    </dl>',
      w.url ? '<a class="btn btn--primary btn--small" href="' + Ink.esc(w.url) + '" target="_blank" rel="noopener"><span>' + Ink.esc(Ink.t("gallery.official", { source: source })) + '</span><span aria-hidden="true">↗</span></a>' : '',
      '  </div>',
      '</div>'
    ].join("");
  }

  /* ---------- 游戏一：辨迹识家 ---------- */
  function flattenGlyphs(doc) {
    var items = [];
    doc.styles.forEach(function (style) {
      style.artists.forEach(function (a) {
        Object.keys(a.characters || {}).forEach(function (ch) {
          var reading = (doc.characterReadings || {})[ch] || {};
          items.push({
            char: ch, image: a.characters[ch], styleId: style.id,
            styleZh: style.nameZh, styleEn: style.nameEn, artist: a,
            pinyin: reading.pinyin || "", glossZh: reading.glossZh || "", glossEn: reading.glossEn || ""
          });
        });
      });
    });
    return items;
  }
  function allArtists() {
    var map = {}, out = [];
    calli.styles.forEach(function (s) { s.artists.forEach(function (a) { if (!map[a.nodeId]) { map[a.nodeId] = a; out.push(a); } }); });
    return out;
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function makeQuestion() {
    var glyphs = identify.glyphs;
    if (!glyphs || !glyphs.length) return;
    var item = null, tries = 0;
    do {
      item = glyphs[Math.floor(Math.random() * glyphs.length)];
      tries++;
    } while (identify.item && tries < 12 && item.artist.nodeId === identify.item.artist.nodeId);
    var pool = allArtists().filter(function (a) { return a.nodeId !== item.artist.nodeId; });
    var noChar = shuffle(pool.filter(function (a) { return !a.characters[item.char]; }));
    var hasChar = shuffle(pool.filter(function (a) { return !!a.characters[item.char]; }));
    var picks = noChar.slice(0, 2);
    if (picks.length < 2) picks = picks.concat(hasChar.slice(0, 2 - picks.length));
    identify.item = item;
    identify.choices = shuffle([item.artist].concat(picks));
    identify.answered = false;
    identify.selected = null;
    identify.hint = null;
    identify.hintViaVoice = false;
    renderIdentify();
  }
  function renderIdentify() {
    var item = identify.item;
    if (!item) return;
    var img = document.getElementById("identifyImage");
    var cap = document.getElementById("identifyCaption");
    var opts = document.getElementById("identifyOptions");
    var feedback = document.getElementById("identifyFeedback");
    var next = document.getElementById("identifyNext");
    var score = document.getElementById("identifyScore");
    img.src = encodeURI(item.image);
    var reading = item.pinyin ? item.char + " · " + item.pinyin + (Ink.lang() === "en" ? " · " + item.glossEn : "") : "";
    img.alt = Ink.t("gallery.identifyCaption") + (reading ? " — " + reading : "");
    cap.textContent = reading || Ink.t("gallery.identifyCaption");
    opts.innerHTML = identify.choices.map(function (a) {
      var state = "";
      if (identify.answered) {
        if (a.nodeId === item.artist.nodeId) state = " is-correct";
        else if (a.nodeId === identify.selected) state = " is-wrong";
      }
      return '<button class="option-btn' + state + '" type="button" data-answer="' + a.nodeId + '"' + (identify.answered ? " disabled" : "") + '><span>' + Ink.esc(person(a)) + '</span><small>' + Ink.esc(Ink.pick(a.dynastyZh, a.dynastyEn)) + '</small></button>';
    }).join("");
    feedback.hidden = !identify.answered;
    feedback.classList.toggle("is-correct", identify.answered && identify.selected === item.artist.nodeId);
    feedback.classList.toggle("is-wrong", identify.answered && identify.selected !== item.artist.nodeId);
    if (identify.answered) {
      var ok = identify.selected === item.artist.nodeId;
      var artistName = person(item.artist), styleName = Ink.pick(item.styleZh, item.styleEn);
      var title = Ink.t(ok ? "gallery.correctTitle" : "gallery.incorrectTitle");
      var msg = Ink.t(ok ? "gallery.feedbackCorrect" : "gallery.feedbackIncorrect", { char: item.char, artist: artistName, style: styleName });
      // 答出后把游戏接回展览：到这位书家的档案 #works 看馆藏原作
      feedback.innerHTML = '<strong>' + Ink.esc(title) + '</strong><p>' + Ink.esc(msg) + '</p>' +
        '<p class="game-feedback__source"><a class="text-link" href="detail.html?id=' + item.artist.nodeId + '#works"><span>' + Ink.esc(Ink.t("gallery.viewArtistSource", { name: artistName })) + '</span><span aria-hidden="true">→</span></a></p>';
    } else {
      feedback.innerHTML = "";
    }
    next.hidden = !identify.answered;
    next.textContent = identify.roundAnswered >= IDENTIFY_LIMIT ? Ink.t("gallery.identifySeeResult") : Ink.t("gallery.nextQuestion");
    var current = identify.answered ? identify.roundAnswered : identify.roundAnswered + 1;
    score.textContent = Ink.t("gallery.identifyRoundScore", { current: Math.min(current, IDENTIFY_LIMIT), limit: IDENTIFY_LIMIT, score: identify.roundScore });
    renderIdentifyHint();
  }
  function renderIdentifyHint() {
    var hintEl = document.getElementById("gameHintIdentify");
    if (!hintEl) return;
    if (identify.hint && identify.hintViaVoice) {
      hintEl.hidden = true;
      hintEl.textContent = "";
    } else {
      hintEl.hidden = false;
      hintEl.textContent = langOf(identify.hint) || Ink.t("gallery.identifyHintInitial");
    }
  }
  function answerIdentify(nodeId) {
    if (identify.answered || !identify.item) return;
    identify.answered = true;
    identify.selected = nodeId;
    identify.roundAnswered += 1;
    var ok = nodeId === identify.item.artist.nodeId;
    if (ok) identify.roundScore += 1;
    recordIdentifyAnswer(ok);
    if (ok) grantPoints(2);
    renderIdentify();
    var item = identify.item, brush = Ink.brush();
    var varsZh = { catch: brush ? brush.catchphraseZh : "", cheer: brush ? (brush.cheerZh || "") : "", char: item.char, artist: person(item.artist), style: item.styleZh };
    var varsEn = { catch: brush ? brush.catchphraseEn : "", cheer: brush ? (brush.cheerEn || "") : "", char: item.char, artist: person(item.artist), style: item.styleEn };
    Ink.speak(both(ok ? "gallery.speakCorrect" : "gallery.speakIncorrect", varsZh, varsEn), { force: ok });
  }
  function identifyClue() {
    var item = identify.item, brush = Ink.brush();
    var clue = both("gallery.hintIdentifyClue", { dynasty: item.artist.dynastyZh, style: item.styleZh }, { dynasty: item.artist.dynastyEn, style: item.styleEn });
    var voice = !!(brush && Ink.narrationOn());
    if (!brush || !voice) {
      identify.hint = clue;
    } else {
      var key = "gallery.hint" + brush.id.charAt(0).toUpperCase() + brush.id.slice(1);
      identify.hint = both(key, { clue: clue.zh }, { clue: clue.en });
    }
    identify.hintViaVoice = voice;
    // 有毛笔旁白时只说给他听；无毛笔或旁白关闭时，才在同一处文字提示里显示。
    renderIdentifyHint();
    if (voice) Ink.speak(identify.hint, { force: true });
  }
  function renderIdentifyResult() {
    var scoreEl = document.getElementById("identifyResultScore");
    var textEl = document.getElementById("identifyResultText");
    if (scoreEl) scoreEl.textContent = Ink.t("gallery.identifyRoundResultScore", { score: identify.roundScore, limit: IDENTIFY_LIMIT });
    if (textEl) textEl.textContent = Ink.t("gallery.identifyRoundResultText", { score: identify.roundScore, limit: IDENTIFY_LIMIT });
  }
  function showIdentifyResult() {
    if (identify.finished) return;
    identify.finished = true;
    recordIdentifyRound(identify.roundScore);
    grantPoints(5);
    document.getElementById("identifyPlay").hidden = true;
    document.getElementById("identifyResult").hidden = false;
    renderIdentifyResult();
    Ink.resetNarration();
  }
  function nextIdentify() {
    if (identify.roundAnswered >= IDENTIFY_LIMIT) { showIdentifyResult(); return; }
    makeQuestion();
    Ink.resetNarration();
  }
  function startIdentifyRound() {
    identify.finished = false;
    identify.roundAnswered = 0;
    identify.roundScore = 0;
    identify.item = null;
    identify.answered = false;
    identify.selected = null;
    identify.hint = null;
    identify.hintViaVoice = false;
    document.getElementById("identifyPlay").hidden = false;
    document.getElementById("identifyResult").hidden = true;
    makeQuestion();
    Ink.resetNarration();
  }

  /* ---------- 游戏二：法书修复 ---------- */
  function loadSquareImage(src, size) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas");
        c.width = c.height = size;
        var ctx = c.getContext("2d");
        var side = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
        resolve(c.toDataURL("image/jpeg", 0.92));
      };
      img.onerror = function () { reject(new Error("puzzle image failed: " + src)); };
      var mapped = window.location.protocol === "file:" && window.INK_FILE_IMAGES ? window.INK_FILE_IMAGES[src] : null;
      img.src = mapped || src;
    });
  }
  function shuffledOrder() {
    var a = [0, 1, 2, 3, 4, 5], tries = 0;
    do {
      a = shuffle(a);
      var fixed = a.filter(function (v, i) { return v === i; }).length;
      tries++;
      if (fixed <= 2 && !a.every(function (v, i) { return v === i; })) break;
    } while (tries < 30);
    return a;
  }
  function restoreCandidates() {
    return works.filter(function (w) { return w.access === "zoom"; }).sort(function (a, b) { return a.index - b.index; });
  }
  function populateRestorePicker() {
    var sel = document.getElementById("restoreWorkSelect");
    if (!sel) return;
    sel.innerHTML = restoreCandidates().map(function (w) {
      return '<option value="' + Ink.esc(w.id) + '">' + Ink.esc(pTitle(w) + " · " + workArtist(w)) + '</option>';
    }).join("");
    sel.setAttribute("aria-label", Ink.t("gallery.restoreChooseAria"));
    if (restore.work) sel.value = restore.work.id;
  }
  function newPuzzle(workId) {
    var candidates = restoreCandidates();
    // 默认从《雁塔圣教序记》开始，也可从下拉框换任意一张可放大的公版拓片。
    var w = candidates.filter(function (x) { return x.id === workId; })[0] ||
      candidates.filter(function (x) { return x.index === 9; })[0] || candidates[0] || works[0];
    if (!w) return;
    restore.work = w;
    restore.loading = true;
    var token = ++restore.token;
    restore.order = shuffledOrder();
    restore.selected = null; restore.solved = false; restore.moves = 0; restore.feedbackMode = null; restore.hint = null;
    var refWrap = document.getElementById("restoreReference");
    if (refWrap) refWrap.hidden = true;
    var sel = document.getElementById("restoreWorkSelect");
    if (sel) sel.value = w.id;
    renderRestoreSource();
    document.getElementById("puzzleBoard").innerHTML = '<div class="puzzle-loading"><span class="ink-loader" aria-hidden="true"></span><span>' + Ink.esc(Ink.t("common.loading")) + '</span></div>';
    loadSquareImage(w.thumb, 720).then(function (dataUrl) {
      if (token !== restore.token) return;
      restore.dataUrl = dataUrl;
      restore.loading = false;
      renderPuzzle();
    }).catch(function (err) {
      if (token !== restore.token) return;
      console.error(err);
      restore.loading = false;
      document.getElementById("puzzleBoard").innerHTML = '<p class="loading-line">' + Ink.esc(Ink.t("common.error")) + '</p>';
    });
  }
  function renderRestoreSource() {
    var el = document.getElementById("restoreSource");
    if (!el || !restore.work) return;
    el.textContent = Ink.t("gallery.restoreSource", { title: pTitle(restore.work), artist: workArtist(restore.work) });
  }
  function inPlaceCount() { return restore.order.filter(function (v, i) { return v === i; }).length; }
  function renderPuzzle() {
    if (!restore.work) return;
    renderRestoreSource();
    var board = document.getElementById("puzzleBoard");
    if (!restore.dataUrl) return;
    board.innerHTML = restore.order.map(function (piece, pos) {
      var x = (piece % 3) * 50, y = Math.floor(piece / 3) * 100;
      return '<button class="puzzle-tile' + (restore.selected === pos ? " is-selected" : "") + (restore.solved ? " is-solved" : "") + '" type="button" role="gridcell" data-pos="' + pos + '" aria-label="' + Ink.esc(Ink.t("gallery.restoreTileAria", { pos: pos + 1, piece: piece + 1 })) + '" style="background-image:url(\'' + restore.dataUrl + '\');background-position:' + x + '% ' + y + '%"></button>';
    }).join("");
    var ref = document.getElementById("restoreReference");
    var refImg = document.getElementById("restoreReferenceImg");
    if (ref && refImg) {
      ref.hidden = false;
      refImg.src = restore.dataUrl;
      refImg.alt = Ink.t("gallery.restoreReferenceAlt", { title: pTitle(restore.work) });
    }
    updateRestoreText();
  }
  function updateRestoreText() {
    var chosen = restore.selected !== null ? restore.selected + 1 : 0;
    var moves = document.getElementById("restoreMoves");
    var check = document.getElementById("restoreCheck");
    var prompt = document.getElementById("restorePrompt");
    var feedback = document.getElementById("restoreFeedback");
    if (moves) moves.textContent = Ink.t("gallery.restoreMoves", { n: restore.moves });
    if (check) check.textContent = Ink.t("gallery.restoreCheck", { n: inPlaceCount() });
    if (prompt) prompt.textContent = chosen ? Ink.t("gallery.restoreSelected", { n: chosen }) : Ink.t("gallery.restorePrompt");
    if (feedback) {
      feedback.hidden = restore.feedbackMode === null;
      feedback.classList.toggle("is-correct", restore.feedbackMode === "solved");
      feedback.classList.toggle("is-wrong", restore.feedbackMode === "progress");
      if (restore.feedbackMode === "solved") {
        var sourceLink = restore.work.url ? '<p class="game-feedback__source"><a class="text-link" href="' + Ink.esc(restore.work.url) + '" target="_blank" rel="noopener"><span>' + Ink.esc(Ink.t("gallery.restoreViewSource", { title: pTitle(restore.work) })) + '</span><span aria-hidden="true">↗</span></a></p>' : '';
        feedback.innerHTML = '<strong>' + Ink.esc(Ink.t("gallery.restoreWinTitle")) + '</strong><p>' + Ink.esc(Ink.t("gallery.restoreSolved", { n: restore.moves })) + '</p>' + sourceLink;
      } else if (restore.feedbackMode === "progress") {
        feedback.innerHTML = '<p>' + Ink.esc(Ink.t("gallery.restoreProgress", { n: inPlaceCount() })) + '</p>';
      }
    }
    document.getElementById("gameHintRestore").textContent = langOf(restore.hint) || Ink.t("gallery.restoreHintInitial");
  }
  function swapTiles(pos) {
    if (restore.solved || restore.loading) return;
    if (restore.selected === null) {
      restore.selected = pos;
    } else if (restore.selected === pos) {
      restore.selected = null;
    } else {
      var a = restore.selected;
      var tmp = restore.order[a];
      restore.order[a] = restore.order[pos];
      restore.order[pos] = tmp;
      restore.selected = null;
      restore.moves += 1;
      if (inPlaceCount() === 6) {
        restore.solved = true;
        restore.feedbackMode = "solved";
        recordRestoreSolve(restore.work, restore.moves);
        grantPoints(10);
        var brush = Ink.brush();
        var varsZh = { catch: brush ? brush.catchphraseZh : "", cheer: brush ? (brush.cheerZh || "") : "", n: restore.moves };
        var varsEn = { catch: brush ? brush.catchphraseEn : "", cheer: brush ? (brush.cheerEn || "") : "", n: restore.moves };
        restore.hint = both("gallery.restoreSolvedSpeak", varsZh, varsEn);
        Ink.speak(restore.hint, { force: true });
      } else {
        restore.feedbackMode = "progress";
      }
    }
    renderPuzzle();
  }
  function shufflePuzzle() {
    restore.order = shuffledOrder();
    restore.selected = null; restore.solved = false; restore.moves = 0; restore.feedbackMode = null; restore.hint = null;
    renderPuzzle();
  }
  function restoreHint() {
    var brush = Ink.brush();
    if (brush) {
      restore.hint = both("gallery.hintRestoreVoice", { catch: brush.catchphraseZh }, { catch: brush.catchphraseEn });
    } else {
      restore.hint = both("gallery.restoreHintInitial");
    }
    document.getElementById("gameHintRestore").textContent = langOf(restore.hint);
    Ink.speak(restore.hint);
  }

  /* ---------- 墨戏战绩：可反复查看的本机记录 ---------- */
  var RECORD_KEY = "inkline.gameRecord.v1";
  var gameRecord = null;

  function blankGameRecord() {
    return {
      identify: { answered: 0, correct: 0, rounds: 0, best: 0, history: [] },
      restore: { solved: 0, bestMoves: 0, history: [] }
    };
  }
  function loadGameRecord() {
    var r = blankGameRecord();
    try {
      var raw = localStorage.getItem(RECORD_KEY);
      var got = raw ? JSON.parse(raw) : null;
      if (got && got.identify && got.restore) {
        r.identify.answered = Number(got.identify.answered) || 0;
        r.identify.correct = Number(got.identify.correct) || 0;
        r.identify.rounds = Number(got.identify.rounds) || 0;
        r.identify.best = Number(got.identify.best) || 0;
        r.identify.history = Array.isArray(got.identify.history) ? got.identify.history.slice(0, 12) : [];
        r.restore.solved = Number(got.restore.solved) || 0;
        r.restore.bestMoves = Number(got.restore.bestMoves) || 0;
        r.restore.history = Array.isArray(got.restore.history) ? got.restore.history.slice(0, 12) : [];
      }
    } catch (e) { r = blankGameRecord(); }
    gameRecord = r;
  }
  function saveGameRecord() {
    if (!gameRecord) return;
    try { localStorage.setItem(RECORD_KEY, JSON.stringify(gameRecord)); } catch (e) { /* no-op */ }
    renderRecordTeaser();
  }
  function recordDate(iso) {
    try {
      return new Intl.DateTimeFormat(Ink.lang() === "en" ? "en-US" : "zh-CN", {
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
      }).format(new Date(iso));
    } catch (e) { return ""; }
  }
  function recordIdentifyAnswer(ok) {
    if (!gameRecord) loadGameRecord();
    gameRecord.identify.answered += 1;
    if (ok) gameRecord.identify.correct += 1;
    saveGameRecord();
  }
  function recordIdentifyRound(score) {
    if (!gameRecord) loadGameRecord();
    var r = gameRecord.identify;
    r.rounds += 1;
    r.best = Math.max(r.best, score);
    r.history.unshift({ date: new Date().toISOString(), score: score, limit: IDENTIFY_LIMIT });
    r.history = r.history.slice(0, 12);
    saveGameRecord();
  }
  function recordRestoreSolve(work, moves) {
    if (!work) return;
    if (!gameRecord) loadGameRecord();
    var r = gameRecord.restore;
    r.solved += 1;
    if (!r.bestMoves || moves < r.bestMoves) r.bestMoves = moves;
    r.history.unshift({ date: new Date().toISOString(), workId: work.id, moves: moves, titleZh: work.titleZh, titleEn: work.titleEn });
    r.history = r.history.slice(0, 12);
    saveGameRecord();
  }
  function renderGameWallet() {
    if (!Ink.rewards) return;
    var r = Ink.rewards.get(), total = Ink.rewards.costs.length;
    document.querySelectorAll("[data-wallet-points]").forEach(function (el) { el.textContent = r.points; });
    document.querySelectorAll("[data-wallet-unlocked]").forEach(function (el) { el.textContent = Ink.t("gallery.rewardUnlocked", { unlocked: r.unlockedCount, total: total }); });
  }
  function grantPoints(n) {
    if (!Ink.rewards) return;
    Ink.rewards.add(n);
    renderGameWallet();
    renderRecordTeaser();
  }
  function renderRecordTeaser() {
    var el = document.getElementById("gameRecordsTeaser");
    if (!el || !gameRecord) return;
    var a = gameRecord.identify.answered, s = gameRecord.restore.solved;
    var p = Ink.rewards ? Ink.rewards.get().points : 0;
    el.textContent = (a || s) ? Ink.t("gallery.recordsTeaser", { answered: a, solved: s, points: p }) : Ink.t("gallery.recordsTeaserEmpty");
  }
  function recordRestoreTitle(r) {
    if (Ink.lang() === "en") return r.titleEn || (workById[r.workId] && pTitle(workById[r.workId])) || r.workId || "";
    return r.titleZh || (workById[r.workId] && pTitle(workById[r.workId])) || r.workId || "";
  }
  function recordsBodyHtml() {
    if (!gameRecord) loadGameRecord();
    var id = gameRecord.identify, rs = gameRecord.restore;
    var out = "";
    out += '<section class="records-block records-block--identify">' +
      '<div class="records-block__head"><span class="records-block__seal" aria-hidden="true">辨</span><h3>' + Ink.esc(Ink.t("gallery.recordsIdentifyTitle")) + '</h3></div>';
    if (id.answered) {
      out += '<p class="records-block__summary">' + Ink.esc(Ink.t("gallery.recordsIdentifySummary", { answered: id.answered, correct: id.correct, rounds: id.rounds, best: id.best })) + '</p>';
      if (id.history.length) {
        out += '<p class="records-recent">' + Ink.esc(Ink.t("gallery.recordsRecent")) + '</p><ol class="records-list">' +
          id.history.slice(0, 6).map(function (x) {
            return '<li><span>' + Ink.esc(Ink.t("gallery.recordsRoundRow", { score: x.score || 0, limit: x.limit || IDENTIFY_LIMIT })) + '</span><time>' + Ink.esc(recordDate(x.date)) + '</time></li>';
          }).join("") + '</ol>';
      }
    } else {
      out += '<p class="records-empty">' + Ink.esc(Ink.t("gallery.recordsIdentifyEmpty")) + '</p>';
    }
    out += '</section>';
    out += '<section class="records-block records-block--restore">' +
      '<div class="records-block__head"><span class="records-block__seal" aria-hidden="true">补</span><h3>' + Ink.esc(Ink.t("gallery.recordsRestoreTitle")) + '</h3></div>';
    if (rs.solved) {
      out += '<p class="records-block__summary">' + Ink.esc(Ink.t("gallery.recordsRestoreSummary", { solved: rs.solved, best: rs.bestMoves })) + '</p>';
      if (rs.history.length) {
        out += '<p class="records-recent">' + Ink.esc(Ink.t("gallery.recordsRecent")) + '</p><ol class="records-list">' +
          rs.history.slice(0, 6).map(function (x) {
            return '<li><span>' + Ink.esc(Ink.t("gallery.recordsRestoreRow", { title: recordRestoreTitle(x), moves: x.moves || 0 })) + '</span><time>' + Ink.esc(recordDate(x.date)) + '</time></li>';
          }).join("") + '</ol>';
      }
    } else {
      out += '<p class="records-empty">' + Ink.esc(Ink.t("gallery.recordsRestoreEmpty")) + '</p>';
    }
    out += '</section>';
    return out;
  }
  function renderRecordsDialog() {
    var body = document.getElementById("recordsBody");
    if (!body) return;
    renderGameWallet();
    body.innerHTML = recordsBodyHtml();
    var clear = document.getElementById("recordsClear");
    if (clear) {
      clear.disabled = !(gameRecord.identify.answered || gameRecord.restore.solved || gameRecord.identify.rounds || gameRecord.restore.history.length);
    }
  }
  function openRecordsDialog() {
    if (!gameRecord) loadGameRecord();
    var dlg = document.getElementById("recordsDialog");
    if (!dlg) return;
    renderRecordsDialog();
    if (dlg.open) return;
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }

  /* ---------- 语言切换与交互绑定 ---------- */
  function refreshLanguage() {
    if (!calli) return;
    buildFilters();
    var old = track && track.scrollWidth > track.clientWidth ? track.scrollLeft / (track.scrollWidth - track.clientWidth) : 0;
    renderGallery();
    if (track && track.scrollWidth > track.clientWidth) track.scrollLeft = old * (track.scrollWidth - track.clientWidth);
    if (calli) {
      // 保留当前辨迹题目与得分，只重绘选项与说明
      if (identify.finished) renderIdentifyResult();
      else if (identify.item) renderIdentify();
      if (restore.work) {
        if (restore.dataUrl) renderPuzzle(); else renderRestoreSource();
        populateRestorePicker();
      }
    }
    if (workDialog && workDialog.open && openWorkId) renderDialog(workById[openWorkId]);
    renderRecordTeaser();
    renderGameWallet();
    var recordsDlg = document.getElementById("recordsDialog");
    if (recordsDlg && recordsDlg.open) renderRecordsDialog();
  }

  function switchGame(name) {
    activeGameSet(name);
    Ink.resetNarration();
  }
  function activeGameSet(name) {
    var tabs = document.querySelectorAll(".game-tab");
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("data-game-tab") === name;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.setAttribute("tabindex", on ? "0" : "-1");
    });
    document.getElementById("gameIdentify").hidden = name !== "identify";
    document.getElementById("gameRestore").hidden = name !== "restore";
  }

  function bindStatic() {
    // 筛选、缩放和翻页都走事件委托，重新渲染后仍然有效
    filtersHost.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-filter]");
      if (!btn) return;
      activeFilter = btn.getAttribute("data-filter");
      buildFilters();
      renderGallery();
    });
    track.addEventListener("scroll", function () {
      window.requestAnimationFrame(updateScrollControls);
    }, { passive: true });
    prevBtn.addEventListener("click", function () { scrollGallery(-1); });
    nextBtn.addEventListener("click", function () { scrollGallery(1); });
    track.addEventListener("keydown", function (event) {
      if (event.key === "ArrowRight") { event.preventDefault(); scrollGallery(1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); scrollGallery(-1); }
    });
    track.addEventListener("click", function (event) {
      var zoom = event.target.closest("[data-zoom]");
      if (zoom) openZoom(zoom.getAttribute("data-zoom"));
    }, true);

    // 鼠标拖动卷轴；拖动后抑制误触发的点击
    var drag = { active: false, x: 0, left: 0, moved: false, pointer: null, captured: false };
    var suppressClick = false;
    track.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "touch" || event.button !== 0) return;
      // 先不抢占 pointer capture：普通点击要仍能落到卡片内的按钮/链接上。
      drag.active = true; drag.x = event.clientX; drag.left = track.scrollLeft; drag.moved = false; drag.pointer = event.pointerId; drag.captured = false;
    });
    track.addEventListener("pointermove", function (event) {
      if (!drag.active) return;
      var dx = event.clientX - drag.x;
      if (Math.abs(dx) > 5) {
        drag.moved = true;
        if (!drag.captured) {
          drag.captured = true;
          try { track.setPointerCapture(event.pointerId); } catch (e) { /* no-op */ }
        }
        track.classList.add("is-dragging");
        track.scrollLeft = drag.left - dx;
      }
    });
    function endDrag() {
      if (!drag.active) return;
      drag.active = false;
      track.classList.remove("is-dragging");
      if (drag.moved) { suppressClick = true; window.setTimeout(function () { suppressClick = false; }, 350); }
      try { if (drag.captured && drag.pointer !== null) track.releasePointerCapture(drag.pointer); } catch (e) { /* no-op */ }
      drag.captured = false;
    }
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    // 拖动时阻止浏览器启动原生图片/链接拖放（否则会触发 pointercancel）
    track.addEventListener("dragstart", function (event) { event.preventDefault(); });
    track.addEventListener("click", function (event) {
      if (suppressClick) { event.preventDefault(); event.stopPropagation(); suppressClick = false; }
    }, true);

    // 放大预览 dialog
    if (workDialogClose) workDialogClose.addEventListener("click", function () { workDialog.close(); });
    if (workDialog) {
      workDialog.addEventListener("click", function (event) { if (event.target === workDialog) workDialog.close(); });
      workDialog.addEventListener("close", function () { openWorkId = null; document.documentElement.classList.remove("has-dialog"); });
    }

    // 游戏标签
    document.querySelectorAll(".game-tab").forEach(function (tab) {
      tab.addEventListener("click", function () { switchGame(tab.getAttribute("data-game-tab")); });
      tab.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        var tabs = Array.prototype.slice.call(document.querySelectorAll(".game-tab"));
        var i = tabs.indexOf(tab);
        var nx = tabs[(i + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        nx.focus(); switchGame(nx.getAttribute("data-game-tab"));
      });
    });

    // 辨迹识家
    document.getElementById("identifyOptions").addEventListener("click", function (event) {
      var btn = event.target.closest("[data-answer]");
      if (btn) answerIdentify(Number(btn.getAttribute("data-answer")));
    });
    document.getElementById("identifyHint").addEventListener("click", identifyClue);
    document.getElementById("identifyNext").addEventListener("click", nextIdentify);
    document.getElementById("identifyAgain").addEventListener("click", startIdentifyRound);

    // 法书修复
    document.getElementById("puzzleBoard").addEventListener("click", function (event) {
      var tile = event.target.closest("[data-pos]");
      if (tile) swapTiles(Number(tile.getAttribute("data-pos")));
    });
    document.getElementById("restoreShuffle").addEventListener("click", function () { shufflePuzzle(); Ink.resetNarration(); });
    document.getElementById("restoreHint").addEventListener("click", restoreHint);
    var workSelect = document.getElementById("restoreWorkSelect");
    if (workSelect) workSelect.addEventListener("change", function () { newPuzzle(workSelect.value); Ink.resetNarration(); });

    // 墨戏战绩
    document.querySelectorAll("[data-open-records]").forEach(function (btn) {
      btn.addEventListener("click", openRecordsDialog);
    });
    document.addEventListener("ink:rewardschange", function () { renderGameWallet(); renderRecordTeaser(); });
    renderGameWallet();
    var recordsDlg = document.getElementById("recordsDialog");
    var recordsClose = document.getElementById("recordsClose");
    if (recordsClose) recordsClose.addEventListener("click", function () { if (recordsDlg) recordsDlg.close(); });
    if (recordsDlg) {
      recordsDlg.addEventListener("click", function (event) {
        if (event.target === recordsDlg) { recordsDlg.close(); return; }
        if (event.target.closest("#recordsClear")) {
          if (!window.confirm(Ink.t("gallery.recordsClearConfirm"))) return;
          gameRecord = blankGameRecord();
          try { localStorage.removeItem(RECORD_KEY); } catch (e) { /* no-op */ }
          renderRecordsDialog();
          renderRecordTeaser();
          Ink.toast(Ink.t("gallery.recordsCleared"));
        }
      });
    }
  }

  async function init() {
    track = document.getElementById("galleryTrack");
    filtersHost = document.getElementById("galleryFilters");
    prevBtn = document.getElementById("galleryPrev");
    nextBtn = document.getElementById("galleryNext");
    progress = document.getElementById("galleryProgress");
    workDialog = document.getElementById("workDialog");
    workDialogBody = document.getElementById("workDialogBody");
    workDialogClose = document.getElementById("workDialogClose");
    workDialogTitle = document.getElementById("workDialogTitle");
    Ink.setNarrationProvider(baseProvider());
    try {
      await Ink.ensureFileImages();
      var docs = await Promise.all([
        Ink.fetchJSON("data/citation_nodes.json"),
        Ink.fetchJSON("data/calli_char_lib.json")
      ]);
      allPeople = docs[0].nodes;
      calli = docs[1];
      works = flattenWorks(docs[0]);
      works.forEach(function (w) { workById[w.id] = w; });
      identify.glyphs = flattenGlyphs(calli);

      loadGameRecord();
      buildFilters();
      renderGallery();
      window.requestAnimationFrame(updateScrollControls);
      bindStatic();
      renderRecordTeaser();
      renderGameWallet();
      startIdentifyRound();
      newPuzzle();
      populateRestorePicker();
      document.addEventListener("ink:langchange", refreshLanguage);
      Ink.observeReveal(document);
    } catch (err) {
      console.error(err);
      if (track) track.innerHTML = '<p class="loading-line">' + Ink.esc(Ink.t("common.error")) + '</p>';
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
