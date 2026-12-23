/* 在样式与正文绘制前恢复语言偏好，避免已选英文时闪现中文。 */
(function () {
  try {
    var lang = localStorage.getItem("inkline.lang");
    if (lang === "en" || lang === "zh") {
      document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
      document.documentElement.dataset.lang = lang;
    }
  } catch (e) { /* localStorage 不可用时保持默认中文 */ }
})();

/* 循笔而行：每次进入或刷新都从序厅重新出发。
 * 这里的阶段只放在 sessionStorage：一次观展中不丢，重进/刷新即归零。
 * 1 序厅 → 2 梅谱花厅 → 3 墨宝展区 → 4 留墨纪念厅 → 5 数据说明；
 * 书家档案是梅谱的支页，随第二程开放。
 */
(function () {
  var ORDER = ["index", "network", "gallery", "memory", "about"];
  var JKEY = "inkline.journey.v1";
  var NEXTKEY = "inkline.journey.next";
  var BRUSHKEY = "inkline.brush";

  function pageOfPath(path) {
    var file = String(path || "").split("/").pop() || "index.html";
    file = file.split("?")[0].split("#")[0];
    var name = file.replace(/\.[^.]+$/, "").toLowerCase();
    if (!name) name = "index";
    if (name === "detail") return "detail";
    return ORDER.indexOf(name) === -1 ? null : name;
  }
  function pageOfLocation() {
    var p = pageOfPath(window.location.pathname);
    return p || "index";
  }
  function stepOfPage(name) {
    if (name === "detail") return 1;
    return ORDER.indexOf(name);
  }
  function readState() {
    try {
      var raw = sessionStorage.getItem(JKEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || typeof s.stage !== "number") return null;
      s.stage = Math.max(0, Math.min(ORDER.length - 1, Math.floor(s.stage)));
      s.introPending = !!s.introPending;
      return s;
    } catch (e) { return null; }
  }
  function writeState(s) {
    try { sessionStorage.setItem(JKEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
  }
  function reset() {
    writeState({ stage: 0, introPending: false });
    try {
      sessionStorage.removeItem(BRUSHKEY);
      sessionStorage.removeItem("inkline.introSeen.v2");
      sessionStorage.removeItem("inkline.introSeen");
      sessionStorage.removeItem(NEXTKEY);
      localStorage.removeItem(BRUSHKEY);
    } catch (e) { /* storage unavailable */ }
  }
  function consumeIntro() {
    var s = readState();
    if (!s || !s.introPending) return false;
    s.introPending = false;
    writeState(s);
    return true;
  }
  function beginNetwork() {
    var s = readState() || { stage: 0, introPending: false };
    s.stage = Math.max(s.stage, 1);
    s.introPending = true;
    writeState(s);
    allowNavigation("network");
  }
  function advanceToPage(name) {
    var t = stepOfPage(name);
    if (t < 0) return;
    var s = readState() || { stage: 0, introPending: false };
    if (t > s.stage) {
      s.stage = t;
      if (name !== "network") s.introPending = false;
      writeState(s);
    }
  }
  function allowNavigation(name) {
    try { sessionStorage.setItem(NEXTKEY, name); } catch (e) { /* no-op */ }
  }
  function consumeNavigation(name) {
    try {
      var n = sessionStorage.getItem(NEXTKEY);
      sessionStorage.removeItem(NEXTKEY);
      return n === name;
    } catch (e) { return false; }
  }

  window.InkJourney = {
    order: ORDER.slice(),
    pageOfPath: pageOfPath,
    stepOfPage: stepOfPage,
    getState: function () { return readState() || { stage: 0, introPending: false }; },
    beginNetwork: beginNetwork,
    advanceToPage: advanceToPage,
    allowNavigation: allowNavigation,
    consumeIntro: consumeIntro,
    reset: reset
  };

  var page = pageOfLocation();
  var nav = null;
  try {
    var entries = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation") : [];
    nav = entries && entries[0] ? entries[0].type : "";
    if (!nav && window.performance && performance.navigation) {
      nav = performance.navigation.type === 1 ? "reload" : performance.navigation.type === 2 ? "back_forward" : "navigate";
    }
  } catch (e) { /* older browser: fall through */ }
  var isReload = nav === "reload";

  if (page === "index") {
    // 序厅永远是新的开头：毛笔也重新选。
    reset();
    return;
  }

  var targetStep = stepOfPage(page);
  var marker = consumeNavigation(page);
  var state = readState();
  var cameFromJourney = marker || nav === "back_forward";
  if (isReload || !state || targetStep === null || targetStep < 0 || state.stage < targetStep || (nav === "navigate" && !cameFromJourney)) {
    reset();
    window.location.replace("index.html");
  }
})();
