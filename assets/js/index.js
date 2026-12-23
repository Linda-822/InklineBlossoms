/* 序厅：选择拟人毛笔。选择结果由 common.js 写入 localStorage，
 * 其他页面读取后统一成为光标与旁白员。 */
(function () {
  "use strict";
  var grid = document.getElementById("brushGrid");
  var enterBtn = document.getElementById("enterNetwork");
  var heroStart = document.getElementById("heroStart");
  var hint = document.getElementById("selectionHint");
  var list = [];
  var selected = null;

  function voice() {
    return {
      zh: "选定了，就落墨前行——先去看二十五位书家的梅谱。",
      en: "Chosen. Let the ink fall—let's go first to the atlas of twenty-five calligraphers."
    };
  }

  function cardHTML(brush, index) {
    var name = Ink.pick(brush.nameZh, brush.nameEn);
    var title = Ink.pick(brush.titleZh, brush.titleEn);
    var scripts = Ink.pick(brush.scriptsZh, brush.scriptsEn);
    var quote = Ink.pick(brush.catchphraseZh, brush.catchphraseEn);
    var personality = Ink.pick(brush.personalityZh, brush.personalityEn);
    var flaw = Ink.pick(brush.flawZh, brush.flawEn);
    var daily = Ink.pick(brush.dailyZh, brush.dailyEn);
    return [
      '<button class="brush-card" type="button" role="radio" aria-checked="false" data-brush="' + Ink.esc(brush.id) + '" style="--accent:' + brush.color + ';--tint:' + brush.tint + '" aria-label="' + Ink.esc(Ink.t("index.brushAria", { name: name, title: title })) + '">',
      '  <span class="brush-card__number" aria-hidden="true">0' + (index + 1) + '</span>',
      '  <span class="brush-card__badge" aria-hidden="true"></span>',
      '  <span class="brush-card__art"><img src="' + Ink.esc(brush.image) + '" alt="" loading="lazy" width="360" height="360"></span>',
      '  <span class="brush-card__body">',
      '    <span class="brush-card__id"><span class="brush-card__name">' + Ink.esc(name) + '</span><span class="brush-card__en">' + Ink.esc(Ink.pick(brush.nameEn, brush.nameZh)) + '</span></span>',
      '    <span class="brush-card__title">' + Ink.esc(title) + '</span>',
      '    <span class="brush-card__script"><span class="brush-card__label">' + Ink.esc(Ink.t("index.scriptLabel")) + '</span><span>' + Ink.esc(scripts) + '</span></span>',
      '    <span class="brush-card__quote">“' + Ink.esc(quote) + '”</span>',
      '    <span class="brush-card__desc">' + Ink.esc(personality) + '</span>',
      '    <span class="brush-card__meta"><span class="brush-card__label">' + Ink.esc(Ink.t("index.flawLabel")) + '</span><span>' + Ink.esc(flaw) + '</span></span>',
      '    <span class="brush-card__meta"><span class="brush-card__label">' + Ink.esc(Ink.t("index.dailyLabel")) + '</span><span>' + Ink.esc(daily) + '</span></span>',
      '  </span>',
      '</button>'
    ].join("");
  }

  function renderCards() {
    if (!grid) return;
    grid.innerHTML = [];
    grid.innerHTML = list.map(cardHTML).join("");
    syncSelection();
  }

  function syncSelection() {
    if (!grid) return;
    grid.querySelectorAll(".brush-card").forEach(function (card) {
      var on = card.getAttribute("data-brush") === selected;
      card.classList.toggle("is-selected", on);
      card.setAttribute("aria-checked", on ? "true" : "false");
      var badge = card.querySelector(".brush-card__badge");
      if (badge) badge.textContent = on ? Ink.t("index.cardBadge") : "";
    });
    if (enterBtn) enterBtn.disabled = !selected;
    var brush = selected ? list.filter(function (b) { return b.id === selected; })[0] : null;
    if (hint) {
      hint.textContent = brush
        ? Ink.t("index.selected", { name: Ink.pick(brush.nameZh, brush.nameEn) })
        : Ink.t("index.selectionHint");
    }
  }

  function choose(id) {
    if (!id || !list.some(function (b) { return b.id === id; })) return;
    selected = id;
    Ink.setBrush(id);
    syncSelection();
    var b = list.filter(function (x) { return x.id === id; })[0];
    if (b) Ink.toast(Ink.t("index.selectedToast", { name: Ink.pick(b.nameZh, b.nameEn) }));
  }

  function bind() {
    if (!grid) return;
    grid.addEventListener("click", function (event) {
      var card = event.target.closest(".brush-card");
      if (card) choose(card.getAttribute("data-brush"));
    });
    grid.addEventListener("keydown", function (event) {
      var card = event.target.closest(".brush-card");
      if (!card) return;
      var keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
      if (keys.indexOf(event.key) === -1) return;
      event.preventDefault();
      var cards = Array.prototype.slice.call(grid.querySelectorAll(".brush-card"));
      var i = cards.indexOf(card);
      var step = (event.key === "ArrowRight" || event.key === "ArrowDown") ? 1 : -1;
      var next = cards[(i + step + cards.length) % cards.length];
      next.focus();
      choose(next.getAttribute("data-brush"));
    });
  }

  function leaveForNetwork() {
    if (window.InkJourney) window.InkJourney.beginNetwork();
    window.location.href = "network.html";
  }
  function goOrAsk(event) {
    if (window.InkGarden && window.InkGarden.open()) {
      event.preventDefault();
      return;
    }
    if (selected) {
      leaveForNetwork();
      return;
    }
    event.preventDefault();
    var target = document.getElementById("choose");
    if (target) target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    Ink.toast(Ink.t("toast.brushNeed"));
    var first = grid && grid.querySelector(".brush-card");
    if (first) window.setTimeout(function () { first.focus({ preventScroll: true }); }, 520);
  }

  async function init() {
    var doc = await Ink.ready;
    if (!doc) {
      if (grid) grid.innerHTML = '<p class="loading-line">' + Ink.esc(Ink.t("common.error")) + '</p>';
      return;
    }
    list = Ink.brushes();
    var saved = Ink.brush();
    selected = saved ? saved.id : null;

    Ink.setNarrationProvider(function (brush) {
      var v = voice();
      return { zh: "“" + brush.catchphraseZh + "” " + v.zh, en: "“" + brush.catchphraseEn + "” " + v.en };
    });

    renderCards();
    bind();

    if (enterBtn) enterBtn.addEventListener("click", function () { if (selected) leaveForNetwork(); });
    if (heroStart) heroStart.addEventListener("click", goOrAsk);

    document.addEventListener("ink:langchange", function () {
      selected = Ink.brush() ? Ink.brush().id : selected;
      renderCards();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
