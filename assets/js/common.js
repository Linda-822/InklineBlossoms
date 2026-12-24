/* 墨脉梅痕 · 全站公共层
 * 负责：中英切换 / 公共页眉页脚 / 毛笔光标 / 讲解员旁白 / 小提示 / 滚动显现。
 * 其他页面脚本通过 window.Ink 的单一入口读取状态与注册旁白。
 */
(function () {
  "use strict";

  var DICT = window.INK_I18N || { zh: {}, en: {} };
  var ROOT = document.documentElement;
  var PAGE = document.body.dataset.page || "index";
  var KEY_LANG = "inkline.lang", KEY_BRUSH = "inkline.brush", KEY_NARRATION = "inkline.narration", KEY_NARRATOR_POS = "inkline.narratorPos";

  function storageGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function storageSet(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* no-op */ } }
  function storageRemove(key) { try { localStorage.removeItem(key); } catch (e) { /* no-op */ } }
  function sessionGet(key) { try { return sessionStorage.getItem(key); } catch (e) { return null; } }
  function sessionSet(key, value) { try { sessionStorage.setItem(key, value); } catch (e) { /* no-op */ } }
  function sessionRemove(key) { try { sessionStorage.removeItem(key); } catch (e) { /* no-op */ } }

  /* ---------- 墨分钱包：游戏赚分，留墨厅逐张兑换新岁纸 ---------- */
  var KEY_REWARDS = "inkline.rewards.v1";
  var REWARD_COSTS = [0, 0, 0, 12, 24, 36];
  var REWARD_DEFAULT_UNLOCKED = 3;

  function readRewards() {
    var out = { points: 0, earned: 0, unlockedCount: REWARD_DEFAULT_UNLOCKED };
    try {
      var got = JSON.parse(localStorage.getItem(KEY_REWARDS) || "null");
      if (got && typeof got === "object") {
        out.points = Math.max(0, Math.floor(Number(got.points) || 0));
        out.earned = Math.max(out.points, Math.floor(Number(got.earned) || 0));
        out.unlockedCount = Math.max(REWARD_DEFAULT_UNLOCKED, Math.min(REWARD_COSTS.length, Math.floor(Number(got.unlockedCount) || REWARD_DEFAULT_UNLOCKED)));
      }
    } catch (e) { /* corrupted wallet: start from defaults */ }
    return out;
  }
  function saveRewards(r) {
    storageSet(KEY_REWARDS, JSON.stringify(r));
    try { document.dispatchEvent(new CustomEvent("ink:rewardschange", { detail: r })); } catch (e) { /* no-op */ }
    return r;
  }
  function addRewards(n) {
    var r = readRewards();
    n = Math.max(0, Math.floor(Number(n) || 0));
    r.points += n;
    r.earned += n;
    return saveRewards(r);
  }
  function unlockNextReward(expectedIndex) {
    var r = readRewards();
    var index = Math.floor(Number(expectedIndex));
    if (index !== r.unlockedCount) return { ok: false, reason: "order", rewards: r };
    var cost = REWARD_COSTS[index] || 0;
    if (r.points < cost) return { ok: false, reason: "points", cost: cost, rewards: r };
    r.points -= cost;
    r.unlockedCount += 1;
    saveRewards(r);
    return { ok: true, cost: cost, unlockedCount: r.unlockedCount, rewards: r };
  }

  var lang = storageGet(KEY_LANG) === "en" ? "en" : "zh";
  // 毛笔在一次观展中随人走；序厅重进或刷新时由 boot.js 清空。
  var brushId = sessionGet(KEY_BRUSH) || null;
  var narrationOn = storageGet(KEY_NARRATION) !== "off";
  var brushes = [];
  var brushMap = {};
  var brushData = null;
  var provider = null;
  var transient = null;
  var collapsed = false;
  var narratorPos = null;
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });

  var nodes = {};
  var toastTimer = null;
  var narratorSpeakTimer = 0;
  var revealObserver = null;

  /* ---------- 文本与转义 ---------- */
  function t(key, vars) {
    var table = DICT[lang] || {};
    var value = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : (DICT.zh && DICT.zh[key]);
    if (value == null) return key;
    if (vars) {
      value = String(value).replace(/\{(\w+)\}/g, function (_, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : "{" + name + "}";
      });
    }
    return value;
  }
  function pick(zh, en) { return lang === "zh" ? zh : en; }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function getPath(obj, path) {
    return String(path).split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }
  async function fetchJSON(path) {
    var key = String(path).replace(/^\.\//, "");
    // 通过 http(s) 打开时优先请求 JSON 本体；直接双击/打开本地文件时，
    // 浏览器会拦截 file:// 下的 fetch，于是改读 data-bundle.js 的同名数据。
    if (window.location.protocol !== "file:") {
      try {
        var res = await fetch(path, { cache: "no-store" });
        if (res.ok) return res.json();
      } catch (e) { /* 断网或 fetch 被拦时用内嵌包兜底 */ }
    }
    var bundle = window.INK_DATA || {};
    if (Object.prototype.hasOwnProperty.call(bundle, key)) {
      // 返回副本，避免某个页面给节点添加布局字段时污染共享的内嵌数据包。
      return JSON.parse(JSON.stringify(bundle[key]));
    }
    throw new Error("Data not available: " + path);
  }

  /* ---------- 注入公共页眉、页脚、旁白与光标 ---------- */
  function injectHeader() {
    var host = document.getElementById("siteHeader");
    if (!host) return;
    var active = PAGE === "detail" ? "network" : PAGE;
    var nav = [
      ["index", "nav.home", "index.html"],
      ["network", "nav.network", "network.html"],
      ["gallery", "nav.gallery", "gallery.html"],
      ["memory", "nav.memory", "memory.html"],
      ["about", "nav.about", "about.html"]
    ];
    host.innerHTML = [
      '<header class="site-header" id="headerInner">',
      '  <div class="header-inner shell">',
      '    <a class="brand" href="index.html" aria-label="' + esc(t("brand.name")) + '">',
      '      <span class="brand__seal" aria-hidden="true">墨</span>',
      '      <span class="brand__type"><strong class="brand__name" data-i18n="brand.name"></strong><small class="brand__sub" data-i18n="brand.sub"></small></span>',
      '    </a>',
      '    <button class="menu-toggle" id="menuToggle" type="button" aria-expanded="false" aria-controls="mainNav" data-i18n-aria-label="header.menuAria" aria-label="打开导航菜单"><span></span><span></span><span></span></button>',
      '    <nav class="main-nav" id="mainNav" aria-label="' + esc(t("nav.aria")) + '" data-i18n-aria-label="nav.aria">',
      nav.map(function (it) {
        var isActive = it[0] === active;
        return '<a class="nav-link' + (isActive ? ' is-active' : '') + '" href="' + it[2] + '" data-nav="' + it[0] + '"' + (isActive ? ' aria-current="page"' : '') + '><span data-i18n="' + it[1] + '"></span></a>';
      }).join(""),
      '    </nav>',
      '    <div class="header-tools">',
      '      <a class="brush-chip" id="brushChip" href="index.html#garden" data-i18n-aria-label="header.brushAria"></a>',
      '      <button class="narrator-switch" id="narratorToggle" type="button" role="switch" aria-checked="true" disabled data-i18n-aria-label="header.narrationAria">',
      '        <span class="narrator-switch__indicator" aria-hidden="true"></span><span class="narrator-switch__label" data-i18n="header.narrationOn"></span>',
      '      </button>',
      '      <div class="lang-switch" role="group" data-i18n-aria-label="header.langGroup" aria-label="语言切换">',
      '        <button type="button" class="lang-switch__btn" data-set-lang="zh" lang="zh-CN">中</button>',
      '        <span aria-hidden="true">/</span>',
      '        <button type="button" class="lang-switch__btn" data-set-lang="en" lang="en">EN</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</header>'
    ].join("");
  }

  /* ---------- 循笔而行：路线带与顺路导航 ---------- */
  function journeyStepKey(i) {
    return ["nav.home", "nav.network", "nav.gallery", "nav.memory", "nav.about"][i] || "nav.home";
  }
  function currentJourneyStep() {
    if (!window.InkJourney) return 0;
    var n = window.InkJourney.stepOfPage(PAGE);
    return n < 0 ? 0 : n;
  }
  function buildJourneyRail() {
    if (!window.InkJourney) return;
    var host = document.getElementById("siteHeader");
    if (!host || document.getElementById("journeyRail")) return;
    var order = window.InkJourney.order;
    var cur = currentJourneyStep();
    var links = order.map(function (name, i) {
      return '<li><a class="journey-step" href="' + name + '.html" data-journey-page="' + name + '"><span class="journey-step__num" aria-hidden="true">' + fmt2(i + 1) + '</span><span class="journey-step__name" data-i18n="' + journeyStepKey(i) + '"></span></a></li>';
    }).join("");
    host.insertAdjacentHTML("afterend",
      '<nav class="journey-rail" id="journeyRail" aria-label="' + esc(t("journeyRail.aria")) + '" data-i18n-aria-label="journeyRail.aria">' +
      '  <div class="journey-rail__inner shell">' +
      '    <span class="journey-rail__title"><i aria-hidden="true">引</i><span data-i18n="journeyRail.title"></span></span>' +
      '    <ol class="journey-rail__steps">' + links + '</ol>' +
      '    <span class="journey-rail__count" id="journeyRailCount"></span>' +
      '  </div>' +
      '</nav>');
    syncJourneyRail();
  }
  function syncJourneyRail() {
    if (!window.InkJourney) return;
    var cur = currentJourneyStep();
    var st = window.InkJourney.getState();
    var count = document.getElementById("journeyRailCount");
    if (count) count.textContent = t("journeyRail.step", { current: cur + 1, total: 5 });
    document.querySelectorAll("#journeyRail .journey-step").forEach(function (a, i) {
      a.classList.toggle("is-current", i === cur);
      a.classList.toggle("is-locked", i > st.stage);
      a.classList.toggle("is-reached", i <= st.stage);
      if (i === cur) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current");
      a.setAttribute("data-locked", i > st.stage ? "true" : "false");
    });
    document.querySelectorAll(".main-nav .nav-link").forEach(function (a) {
      var step = window.InkJourney.stepOfPage(a.getAttribute("data-nav"));
      var locked = step > st.stage;
      a.classList.toggle("is-locked", locked);
      a.setAttribute("data-locked", locked ? "true" : "false");
    });
  }
  function scrollToBrushPicker() {
    var target = document.getElementById("choose");
    if (target) target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    var first = document.querySelector(".brush-card");
    if (first) window.setTimeout(function () { first.focus({ preventScroll: true }); }, 520);
  }
  function onJourneyLinkClick(event) {
    if (!window.InkJourney || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var a = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!a || a.hasAttribute("download")) return;
    if (a.target && a.target !== "_self") return;
    var raw = a.getAttribute("href") || "";
    if (!raw || /^(mailto:|tel:|javascript:)/i.test(raw)) return;
    var url;
    try { url = new URL(a.href, window.location.href); } catch (e) { return; }
    if (url.protocol !== window.location.protocol || url.host !== window.location.host) return;
    var page = window.InkJourney.pageOfPath(url.pathname);
    if (!page) return;
    // 同一文档里的锚点只做滚动，不当作换页；同页无锚点的链接也不要误触刷新重开
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      if (!url.hash) {
        event.preventDefault();
        if (window.scrollY > 4) window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      return;
    }
    if (page === "index") return; // 回序厅会开启新一轮
    var targetStep = window.InkJourney.stepOfPage(page);
    var st = window.InkJourney.getState();
    if (PAGE === "index" && !currentBrush()) {
      event.preventDefault();
      Ink.toast(t("journeyRail.needBrush"));
      scrollToBrushPicker();
      return;
    }
    if (targetStep <= st.stage) {
      window.InkJourney.allowNavigation(page);
      return;
    }
    if (targetStep !== st.stage + 1) {
      event.preventDefault();
      var nextName = journeyStepKey(st.stage + 1);
      Ink.toast(t("journeyRail.lockedNext", { name: t(nextName) }));
      return;
    }
    if (page === "network") {
      window.InkJourney.beginNetwork();
      return;
    }
    window.InkJourney.advanceToPage(page);
    window.InkJourney.allowNavigation(page);
  }
  function fmt2(n) { return String(n).padStart(2, "0"); }

  function buildJourneyNote() {
    var rail = document.getElementById("journeyRail");
    if (!rail) return;
    var key = "journeyNote." + (PAGE === "detail" ? "detail" : PAGE);
    rail.insertAdjacentHTML("afterend",
      '<details class="journey-note" id="journeyNote">' +
      ' <summary><span class="journey-note__row shell"><i class="journey-note__plus" aria-hidden="true"></i><span data-i18n="journeyNote.open"></span></span></summary>' +
      ' <div class="journey-note__body shell"><p data-i18n="' + key + '"></p></div>' +
      '</details>');
  }

  function injectFooter() {
    var host = document.getElementById("siteFooter");
    if (!host) return;
    host.innerHTML = [
      '<div class="footer-inner shell">',
      '  <div class="footer-main">',
      '    <div class="footer-brand">',
      '      <span class="footer-seal" aria-hidden="true">墨</span>',
      '      <div><p class="footer-eyebrow" data-i18n="footer.eyebrow"></p><p class="footer-tagline" data-i18n="footer.tagline"></p></div>',
      '    </div>',
      '    <div class="footer-cols">',
      '      <div><p class="footer-col-title" data-i18n="footer.explore"></p><a href="index.html" data-i18n="nav.home"></a><a href="network.html" data-i18n="nav.network"></a><a href="gallery.html" data-i18n="nav.gallery"></a><a href="memory.html" data-i18n="nav.memory"></a></div>',
      '      <div><p class="footer-col-title" data-i18n="footer.info"></p><a href="about.html" data-i18n="nav.about"></a><a href="about.html#rights" data-i18n="footer.dataLink"></a><a href="index.html#garden" data-i18n="header.brushAria"></a></div>',
      '    </div>',
      '  </div>',
      '  <div class="footer-bottom">',
      '    <span data-i18n="footer.copy"></span><span data-i18n="footer.note"></span>',
      '    <button class="footer-top" id="backToTop" type="button"><span data-i18n="footer.top"></span><span aria-hidden="true">↑</span></button>',
      '  </div>',
      '</div>'
    ].join("");
  }

  function injectNarrator() {
    var holder = document.createElement("div");
    holder.innerHTML = [
      '<aside class="narrator" id="narrator" role="complementary" aria-label="毛笔讲解员旁白" data-i18n-aria-label="narrator.aria" hidden>',
      '  <div class="narrator__avatar" id="narratorAvatarWrap" title="拖动头像，把旁白放到任意角落" data-i18n-title="narrator.dragTitle"><img id="narratorAvatar" alt=""><span class="narrator__grip" aria-hidden="true">⋮⋮</span></div>',
      '  <div class="narrator__bubble">',
      '    <button class="narrator__close" id="narratorClose" type="button" aria-label="收起旁白" data-i18n-aria-label="narrator.close"><span aria-hidden="true">×</span></button>',
      '    <p class="narrator__overline"><span class="narrator__pulse" aria-hidden="true"></span><span data-i18n="narrator.aria">毛笔讲解员旁白</span></p>',
      '    <p class="narrator__meta" id="narratorMeta"></p>',
      '    <p class="narrator__text" id="narratorText" aria-live="polite"></p>',
      '    <p class="narrator__drag" data-i18n="narrator.dragHint">可拖动 · 双击回原位</p>',
      '  </div>',
      '</aside>',
      '<button class="narrator-reopen" id="narratorReopen" type="button" aria-label="展开旁白" data-i18n-aria-label="narrator.reopen" hidden><img id="narratorReopenImg" alt=""><span class="narrator-reopen__label" data-i18n="narrator.reopen"></span></button>'
    ].join("");
    while (holder.firstChild) document.body.appendChild(holder.firstChild);

    var cursor = document.createElement("div");
    cursor.className = "ink-cursor";
    cursor.id = "inkCursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<img id="inkCursorImg" alt="">';
    document.body.appendChild(cursor);

    var toast = document.createElement("div");
    toast.className = "ink-toast";
    toast.id = "inkToast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }

  function cacheNodes() {
    nodes = {
      header: document.getElementById("headerInner"),
      menuToggle: document.getElementById("menuToggle"),
      mainNav: document.getElementById("mainNav"),
      brushChip: document.getElementById("brushChip"),
      narratorToggle: document.getElementById("narratorToggle"),
      narrator: document.getElementById("narrator"),
      narratorAvatar: document.getElementById("narratorAvatar"),
      narratorMeta: document.getElementById("narratorMeta"),
      narratorText: document.getElementById("narratorText"),
      narratorClose: document.getElementById("narratorClose"),
      narratorReopen: document.getElementById("narratorReopen"),
      narratorReopenImg: document.getElementById("narratorReopenImg"),
      cursor: document.getElementById("inkCursor"),
      cursorImg: document.getElementById("inkCursorImg"),
      toast: document.getElementById("inkToast")
    };
  }

  /* ---------- 语言 ---------- */
  function applyI18n(root) {
    root = root || document;
    root.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    root.querySelectorAll("[data-i18n-aria-label]").forEach(function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria-label")));
    });
    root.querySelectorAll("[data-i18n-title]").forEach(function (el) {
      el.setAttribute("title", t(el.getAttribute("data-i18n-title")));
    });
    root.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });
  }

  function updateLangSwitch() {
    document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
      var active = btn.getAttribute("data-set-lang") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.setAttribute("aria-label", t(btn.getAttribute("data-set-lang") === "zh" ? "lang.switchZh" : "lang.switchEn"));
    });
  }

  function setDocTitle() {
    var b = document.body;
    var title = lang === "zh" ? b.dataset.titleZh : b.dataset.titleEn;
    if (title) document.title = title;
    var desc = document.querySelector('meta[name="description"]');
    if (desc) {
      var text = lang === "zh" ? desc.getAttribute("data-desc-zh") : desc.getAttribute("data-desc-en");
      if (text) desc.setAttribute("content", text);
    }
  }

  function setLang(next) {
    if (next !== "en" && next !== "zh") return;
    var changed = next !== lang;
    lang = next;
    storageSet(KEY_LANG, lang);
    ROOT.lang = lang === "en" ? "en" : "zh-CN";
    ROOT.dataset.lang = lang;
    applyI18n(document);
    syncJourneyRail();
    updateLangSwitch();
    updateHeaderUI();
    setDocTitle();
    refreshNarration();
    if (changed) document.dispatchEvent(new CustomEvent("ink:langchange", { detail: { lang: lang } }));
  }

  /* ---------- 毛笔、光标与页眉状态 ---------- */
  function currentBrush() { return brushId ? brushMap[brushId] || null : null; }

  function updateCursor() {
    var brush = currentBrush();
    if (brush) {
      ROOT.classList.add("has-brush-cursor");
      if (nodes.cursorImg) nodes.cursorImg.src = brush.image;
      ROOT.style.setProperty("--brush-color", brush.color);
      ROOT.style.setProperty("--brush-tint", brush.tint);
      if (ROOT.dataset) ROOT.dataset.brush = brush.id;
    } else {
      ROOT.classList.remove("has-brush-cursor");
      if (nodes.cursor) nodes.cursor.classList.remove("is-visible");
      if (ROOT.dataset) delete ROOT.dataset.brush;
      ROOT.style.removeProperty("--brush-color");
      ROOT.style.removeProperty("--brush-tint");
    }
  }

  function updateHeaderUI() {
    var brush = currentBrush();
    if (nodes.brushChip) {
      if (brush) {
        nodes.brushChip.innerHTML = '<img src="' + esc(brush.image) + '" alt=""><span class="brush-chip__text"><strong>' + esc(pick(brush.nameZh, brush.nameEn)) + '</strong><small>' + esc(t("header.changeBrush")) + '</small></span>';
        nodes.brushChip.setAttribute("aria-label", pick(brush.nameZh, brush.nameEn) + " — " + t("header.chooseBrush"));
      } else {
        nodes.brushChip.innerHTML = '<span class="brush-chip__empty" aria-hidden="true">＋</span><span class="brush-chip__text"><strong>' + esc(t("header.chooseBrush")) + '</strong></span>';
        nodes.brushChip.setAttribute("aria-label", t("header.brushAria"));
      }
    }
    if (nodes.narratorToggle) {
      nodes.narratorToggle.disabled = !brush;
      nodes.narratorToggle.setAttribute("aria-checked", narrationOn ? "true" : "false");
      nodes.narratorToggle.classList.toggle("is-on", narrationOn);
      var label = nodes.narratorToggle.querySelector(".narrator-switch__label");
      if (label) label.textContent = narrationOn ? t("header.narrationOn") : t("header.narrationOff");
    }
    if (nodes.menuToggle) nodes.menuToggle.setAttribute("aria-label", nodes.header && nodes.header.classList.contains("is-menu-open") ? t("header.menuClose") : t("header.menuAria"));
  }

  function setBrush(id) {
    if (!brushMap[id]) return false;
    brushId = id;
    sessionSet(KEY_BRUSH, brushId);
    updateCursor();
    updateHeaderUI();
    refreshNarration();
    document.dispatchEvent(new CustomEvent("ink:brushchange", { detail: { brush: currentBrush() } }));
    return true;
  }

  /* ---------- 讲解员旁白 ---------- */
  function normaliseSpeech(value) {
    if (!value) return null;
    if (typeof value === "string") return { zh: value, en: value };
    if (typeof value === "object" && (value.zh || value.en)) return value;
    return null;
  }
  function speechInLang(speech) {
    if (!speech) return "";
    return (lang === "zh" ? speech.zh : speech.en) || speech.zh || speech.en || "";
  }
  function pulseNarrator() {
    if (!nodes.narrator) return;
    nodes.narrator.classList.remove("is-speaking");
    void nodes.narrator.offsetWidth;
    nodes.narrator.classList.add("is-speaking");
    window.clearTimeout(narratorSpeakTimer);
    narratorSpeakTimer = window.setTimeout(function () {
      if (nodes.narrator) nodes.narrator.classList.remove("is-speaking");
    }, 1450);
  }
  function refreshNarration() {
    if (!nodes.narrator) return;
    var brush = currentBrush();
    var speech = null;
    if (brush) {
      if (transient) speech = transient;
      else if (provider) {
        try { speech = normaliseSpeech(provider(brush)); } catch (e) { speech = null; }
      }
    }
    var active = !!(brush && narrationOn && speech);
    if (!active) {
      nodes.narrator.hidden = true;
      nodes.narratorReopen.hidden = true;
      nodes.narratorText.textContent = "";
      return;
    }
    var text = speechInLang(speech);
    var speechChanged = nodes.narratorText.textContent !== text;
    var wasHidden = nodes.narrator.hidden;
    nodes.narratorText.textContent = text;
    nodes.narratorMeta.textContent = pick(brush.nameZh, brush.nameEn) + " · " + pick(brush.titleZh, brush.titleEn);
    nodes.narratorAvatar.src = brush.image;
    nodes.narratorReopenImg.src = brush.image;
    nodes.narrator.hidden = collapsed;
    nodes.narratorReopen.hidden = !collapsed;
    if ((speechChanged || wasHidden) && !collapsed) pulseNarrator();
    if (narratorPos) window.requestAnimationFrame(function () { placeNarrator(narratorPos.x, narratorPos.y); });
  }
  function setNarrationProvider(fn) {
    provider = typeof fn === "function" ? fn : null;
    transient = null;
    refreshNarration();
  }
  function speak(value, opts) {
    var speech = normaliseSpeech(value);
    if (!speech) return;
    transient = speech;
    if (opts && opts.force === true) collapsed = false;
    refreshNarration();
  }
  function resetNarration() { transient = null; refreshNarration(); }
  function setNarrationOn(value) {
    narrationOn = !!value;
    storageSet(KEY_NARRATION, narrationOn ? "on" : "off");
    updateHeaderUI();
    if (narrationOn) collapsed = false;
    refreshNarration();
  }

  /* ---------- 旁白气泡：可拖拽、记住位置 ---------- */
  function clampNarrator(x, y) {
    var el = nodes.narrator && !nodes.narrator.hidden ? nodes.narrator : nodes.narratorReopen;
    if (!el || el.hidden) return { x: x, y: y };
    var w = el.offsetWidth || (el === nodes.narrator ? 380 : 61);
    var h = el.offsetHeight || (el === nodes.narrator ? 160 : 61);
    return {
      x: Math.max(8, Math.min(window.innerWidth - w - 8, x)),
      y: Math.max(8, Math.min(window.innerHeight - h - 8, y))
    };
  }
  function placeNarrator(x, y) {
    var p = clampNarrator(x, y);
    [nodes.narrator, nodes.narratorReopen].forEach(function (el) {
      if (!el) return;
      el.style.left = p.x + "px";
      el.style.top = p.y + "px";
      el.style.right = "auto";
      el.style.bottom = "auto";
    });
    narratorPos = p;
    return p;
  }
  function restoreNarratorPos() {
    var raw = storageGet(KEY_NARRATOR_POS);
    if (!raw) return;
    try {
      var p = JSON.parse(raw);
      if (p && typeof p.x === "number" && typeof p.y === "number" && isFinite(p.x) && isFinite(p.y)) placeNarrator(p.x, p.y);
    } catch (e) { /* ignore a stale position */ }
  }
  function resetNarratorPos() {
    narratorPos = null;
    storageRemove(KEY_NARRATOR_POS);
    [nodes.narrator, nodes.narratorReopen].forEach(function (el) {
      if (!el) return;
      el.style.left = ""; el.style.top = ""; el.style.right = ""; el.style.bottom = "";
    });
  }
  function bindNarratorDrag() {
    var avatar = document.getElementById("narratorAvatarWrap");
    if (!avatar || !nodes.narrator) return;
    var drag = null, lastTap = 0;
    avatar.addEventListener("pointerdown", function (event) {
      if (event.button !== 0 || event.pointerType === "touch" && event.isPrimary === false) return;
      var r = nodes.narrator.getBoundingClientRect();
      drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY, ox: r.left, oy: r.top, moved: false };
      try { avatar.setPointerCapture(event.pointerId); } catch (e) { /* no-op */ }
      nodes.narrator.classList.add("is-dragging");
      event.preventDefault();
    });
    avatar.addEventListener("pointermove", function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      if (Math.abs(event.clientX - drag.sx) + Math.abs(event.clientY - drag.sy) > 3) drag.moved = true;
      placeNarrator(drag.ox + event.clientX - drag.sx, drag.oy + event.clientY - drag.sy);
    });
    function endDrag(event) {
      if (!drag || event.pointerId !== drag.id) return;
      try { avatar.releasePointerCapture(event.pointerId); } catch (e) { /* no-op */ }
      nodes.narrator.classList.remove("is-dragging");
      var now = Date.now();
      if (!drag.moved && now - lastTap < 380) { resetNarratorPos(); lastTap = 0; }
      else if (drag.moved) { lastTap = 0; }
      else { lastTap = now; }
      if (narratorPos) storageSet(KEY_NARRATOR_POS, JSON.stringify(narratorPos));
      drag = null;
    }
    avatar.addEventListener("pointerup", endDrag);
    avatar.addEventListener("pointercancel", endDrag);
    window.addEventListener("resize", function () {
      if (narratorPos && nodes.narrator && !nodes.narrator.hidden) placeNarrator(narratorPos.x, narratorPos.y);
    });
  }

  /* ---------- 轻提示 ---------- */
  function toast(message) {
    if (!nodes.toast) return;
    window.clearTimeout(toastTimer);
    nodes.toast.textContent = message;
    nodes.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(function () { nodes.toast.classList.remove("is-visible"); }, 3600);
  }

  /* ---------- 滚动显现 ---------- */
  function observeReveal(root) {
    if (!nodes.revealReady) return;
    var list = (root || document).querySelectorAll(".reveal:not(.is-visible)");
    if (!("IntersectionObserver" in window)) {
      list.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.06, rootMargin: "0px 0px -4% 0px" });
    }
    list.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- file:// 图片兜底（仅本地直接打开时按需加载） ---------- */
  var fileImagesPromise = null;
  function ensureFileImages() {
    if (window.location.protocol !== "file:") return Promise.resolve();
    if (window.INK_FILE_IMAGES) return Promise.resolve();
    if (!fileImagesPromise) {
      fileImagesPromise = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = "assets/js/file-images.js";
        script.onload = function () { resolve(); };
        script.onerror = function () { reject(new Error("File image bundle failed to load")); };
        document.head.appendChild(script);
      });
    }
    return fileImagesPromise;
  }

  /* ---------- 启动与事件 ---------- */
  function bindEvents() {
    document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () { setLang(btn.getAttribute("data-set-lang")); });
    });
    if (nodes.narratorToggle) {
      nodes.narratorToggle.addEventListener("click", function () {
        if (!currentBrush()) { toast(t("toast.narrationNeed")); return; }
        setNarrationOn(!narrationOn);
      });
    }
    if (nodes.narratorClose) {
      nodes.narratorClose.addEventListener("click", function () { collapsed = true; refreshNarration(); });
    }
    if (nodes.narratorReopen) {
      nodes.narratorReopen.addEventListener("click", function () { collapsed = false; refreshNarration(); });
    }
    if (nodes.menuToggle) {
      nodes.menuToggle.addEventListener("click", function () {
        if (!nodes.header) return;
        var open = nodes.header.classList.toggle("is-menu-open");
        nodes.menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
        nodes.menuToggle.setAttribute("aria-label", t(open ? "header.menuClose" : "header.menuAria"));
      });
    }
    document.addEventListener("click", function (event) {
      if (!nodes.header || !nodes.header.classList.contains("is-menu-open")) return;
      if (!event.target.closest("#headerInner")) {
        nodes.header.classList.remove("is-menu-open");
        nodes.menuToggle.setAttribute("aria-expanded", "false");
        nodes.menuToggle.setAttribute("aria-label", t("header.menuAria"));
      }
    });
    if (nodes.mainNav) {
      nodes.mainNav.addEventListener("click", function (event) {
        if (event.target.closest("a") && nodes.header.classList.contains("is-menu-open")) {
          nodes.header.classList.remove("is-menu-open");
          nodes.menuToggle.setAttribute("aria-expanded", "false");
        }
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nodes.header && nodes.header.classList.contains("is-menu-open")) {
        nodes.header.classList.remove("is-menu-open");
        nodes.menuToggle.setAttribute("aria-expanded", "false");
        nodes.menuToggle.setAttribute("aria-label", t("header.menuAria"));
        nodes.menuToggle.focus();
      }
    });
    var topBtn = document.getElementById("backToTop");
    if (topBtn) topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });

    // 自定义毛笔光标：跟随鼠标、在可点击元素上轻轻放大
    document.addEventListener("pointermove", function (event) {
      if (!brushId || !nodes.cursor || event.pointerType === "touch") return;
      // 让毛笔圆标在指针的“热点”处居中，点击位置与视觉中心重合。
      nodes.cursor.style.setProperty("--cursor-x", event.clientX + "px");
      nodes.cursor.style.setProperty("--cursor-y", event.clientY + "px");
      nodes.cursor.classList.add("is-visible");
      var target = event.target instanceof Element ? event.target : null;
      nodes.cursor.classList.toggle("is-link", !!(target && target.closest("a,button,select,[role='button'],.brush-card,.node,.keyword-card,.style-tab,.background-card,.game-tab")));
    }, { passive: true });
    document.addEventListener("pointerdown", function () { if (nodes.cursor) nodes.cursor.classList.add("is-down"); }, { passive: true });
    document.addEventListener("pointerup", function () { if (nodes.cursor) nodes.cursor.classList.remove("is-down"); }, { passive: true });
    ROOT.addEventListener("mouseleave", function () { if (nodes.cursor) nodes.cursor.classList.remove("is-visible"); });
    window.addEventListener("blur", function () { if (nodes.cursor) nodes.cursor.classList.remove("is-visible"); });
  }

  async function loadBrushData() {
    try {
      var doc = await fetchJSON("data/brush_config.json");
      brushData = doc;
      brushes = Array.isArray(doc.brushes) ? doc.brushes : [];
      brushMap = {};
      brushes.forEach(function (b) { brushMap[b.id] = b; });
      if (brushId && !brushMap[brushId]) brushId = null;
      if (!brushId) sessionRemove(KEY_BRUSH);
    } catch (e) {
      brushData = null; brushes = []; brushMap = {}; brushId = null;
      console.warn("Brush config failed to load:", e);
    }
    updateCursor();
    updateHeaderUI();
    refreshNarration();
    resolveReady(brushData);
  }

  function start() {
    injectHeader();
    buildJourneyRail();
    buildJourneyNote();
    injectFooter();
    injectNarrator();
    cacheNodes();
    nodes.revealReady = true;
    applyI18n(document);
    syncJourneyRail();
    updateLangSwitch();
    updateHeaderUI();
    setDocTitle();
    bindEvents();
    document.addEventListener("click", onJourneyLinkClick);
    // 模态 dialog 在 top layer 内时，自定义毛笔光标（普通 DOM）会被盖住。
    // 此时临时交还系统指针，否则读者在“战绩 / 手记”里看不到光标、难以点按。
    function syncDialogCursor() {
      ROOT.classList.toggle("has-open-dialog", !!document.querySelector("dialog[open]"));
    }
    document.addEventListener("toggle", syncDialogCursor, true);
    try { new MutationObserver(syncDialogCursor).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] }); } catch (e) { /* no-op */ }
    syncDialogCursor();
    bindNarratorDrag();
    restoreNarratorPos();
    observeReveal(document);
    // 先让公共层可读，再异步加载毛笔配置；各页面 await Ink.ready 后初始化数据区
    window.Ink = {
      ready: ready,
      lang: function () { return lang; },
      setLang: setLang,
      t: t,
      pick: pick,
      esc: esc,
      fmt: function (key, vars) { return t(key, vars); },
      fetchJSON: fetchJSON,
      ensureFileImages: ensureFileImages,
      brush: currentBrush,
      brushes: function () { return brushes.slice(); },
      brushConfig: function () { return brushData; },
      setBrush: setBrush,
      rewards: {
        get: readRewards,
        add: addRewards,
        unlockNext: unlockNextReward,
        costs: REWARD_COSTS,
        defaultUnlocked: REWARD_DEFAULT_UNLOCKED
      },
      narrationOn: function () { return narrationOn; },
      setNarrationProvider: setNarrationProvider,
      resetNarration: resetNarration,
      speak: speak,
      toast: toast,
      observeReveal: observeReveal,
      refreshNarration: refreshNarration
    };
    // 初次打开且已有毛笔偏好时，等配置到达后补一次旁白刷新
    ROOT.dataset.lang = lang;
    ROOT.lang = lang === "en" ? "en" : "zh-CN";
    loadBrushData();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
