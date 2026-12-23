/* 书家个人详情页：读取 citation_nodes.json 与 citation_edges.json，
 * 按 ?id= 渲染公版画像、双语生平、代表作与双向述及关系。 */
(function () {
  "use strict";
  var content = document.getElementById("detailContent");
  var loading = document.getElementById("detailLoading");
  var error = document.getElementById("detailError");
  var dialog = document.getElementById("localPreviewDialog");
  var localClose = document.getElementById("localPreviewClose");
  var localBody = document.getElementById("localPreviewBody");
  var nodes = [], edges = [], groups = [], node = null, byId = {}, byGroup = {};
  var incoming = [];

  function n(name) { return Ink.pick(name.nameZh, name.nameEn); }
  function pad2(num) { return String(num).padStart(2, "0"); }
  function speech(prefix, tail) { return prefix + " " + tail; }

  function providerFor(brush) {
    if (!node) return { zh: "", en: "" };
    var dc = node.degreeCentrality.toFixed(2);
    var lines = {
      langhao: {
        zh: "别磨蹭，" + node.nameZh + "的字就在眼前。先看画像，再点开代表作！",
        en: "No dawdling—" + node.nameEn + "'s brushwork is right here. Read the portrait first, then open the works!"
      },
      zihao: {
        zh: "嗯……先读生平，再看笔法。" + node.nameZh + "的度中心性是 " + dc + "，一笔一画都有来处。",
        en: "Hmm… read the life first, then the brushwork. " + node.nameEn + "'s degree centrality is " + dc + "; every stroke has a source."
      },
      yanghao: {
        zh: "慢慢来。先看" + node.nameZh + "的画像，再读一件字。不用急着记住所有年份。",
        en: "Take your time. Look at " + node.nameEn + "'s portrait, then read one work. No need to remember every year."
      },
      jianhao: {
        zh: "这位是" + node.nameZh + "，" + node.dynastyZh + "书家。看完代表作，" + (node.degree === 0 ? "再看看他与这张关系图的关系。" : "也去看看谁与他彼此提及。"),
        en: "This is " + node.nameEn + ", a " + node.dynastyEn + " calligrapher. After the works, see " + (node.degree === 0 ? "how this figure stands in the citation map." : "who cites him and whom he cites.")
      }
    };
    return lines[brush.id] || lines.langhao;
  }

  function workCard(w) {
    var title = Ink.pick(w.titleZh, w.titleEn);
    var script = Ink.pick(w.scriptZh, w.scriptEn);
    var note = Ink.pick(w.noteZh, w.noteEn);
    var inst = Ink.pick(w.institutionZh, w.institutionEn);
    var linkName = Ink.pick(w.linkSourceZh, w.linkSourceEn);
    var credit = Ink.pick(w.imageCreditZh, w.imageCreditEn);
    var hasUrl = !!w.url;
    var mediaInner = '<img src="' + Ink.esc(w.thumb) + '" alt="' + Ink.esc(title) + '" loading="lazy" width="960" height="720">';
    var media = hasUrl
      ? '<a class="work-detail__media" href="' + Ink.esc(w.url) + '" target="_blank" rel="noopener" aria-label="' + Ink.esc(Ink.t("detail.workAria", { title: title })) + '">' + mediaInner + '</a>'
      : '<button class="work-detail__media" type="button" data-local-work="' + Ink.esc(w.id) + '" aria-label="' + Ink.esc(Ink.t("detail.localPreview")) + '">' + mediaInner + '</button>';
    var action = hasUrl
      ? '<a class="work-detail__link" href="' + Ink.esc(w.url) + '" target="_blank" rel="noopener"><span>' + Ink.esc(Ink.t("detail.viewAt", { source: linkName })) + '</span><span aria-hidden="true">↗</span></a>'
      : '<button class="work-detail__link" type="button" data-local-work="' + Ink.esc(w.id) + '">' + Ink.esc(Ink.t("detail.localPreview")) + '</button>';
    return [
      '<article class="work-detail" style="--node-accent:' + node.groupColor + '">',
      '  <div class="work-detail__frame">',
      '    <span class="work-detail__num" aria-hidden="true">' + pad2(w.index) + '</span>',
      '    ' + media,
      '    <span class="work-detail__script">' + Ink.esc(script) + '</span>',
      '  </div>',
      '  <div class="work-detail__body">',
      '    <div class="work-detail__heading"><h3>' + Ink.esc(title) + '</h3></div>',
      '    <dl class="work-detail__facts">',
      '      <div><dt>' + Ink.esc(Ink.t("detail.institutionLabel")) + '</dt><dd>' + Ink.esc(inst) + '</dd></div>',
      '      <div><dt>' + Ink.esc(Ink.t("detail.editionLabel")) + '</dt><dd>' + Ink.esc(note) + '</dd></div>',
      '    </dl>',
      '    <div class="work-detail__foot"><span class="work-detail__credit">' + Ink.esc(Ink.t("detail.imageCredit")) + ' · ' + Ink.esc(credit) + '</span>' + action + '</div>',
      '  </div>',
      '</article>'
    ].join("");
  }

  function relationCard(rel) {
    var o = rel.other;
    return [
      '<a class="relation-card" href="detail.html?id=' + o.id + '" aria-label="' + Ink.esc(Ink.t("detail.relationOpenAria", { name: n(o) })) + '">',
      '  <div class="relation-card__top">',
      '    <div><p class="relation-card__kicker">' + Ink.esc(Ink.t("detail.relationOther")) + '</p><h3>' + Ink.esc(n(o)) + '</h3></div>',
      '    <span class="relation-card__meta">' + Ink.esc(Ink.pick(o.dynastyZh, o.dynastyShortEn)) + ' · ' + o.degree + '°</span>',
      '  </div>',
      '  <div class="relation-card__flows">',
      '    <div><span>' + Ink.esc(n(node)) + ' <i aria-hidden="true">→</i> ' + Ink.esc(n(o)) + '</span><b>' + rel.out + '</b></div>',
      '    <div><span>' + Ink.esc(n(o)) + ' <i aria-hidden="true">→</i> ' + Ink.esc(n(node)) + '</span><b>' + rel.inc + '</b></div>',
      '  </div>',
      '  <div class="relation-card__foot"><span>' + Ink.esc(Ink.t("detail.relationTotal", { n: rel.total })) + '</span><span class="relation-card__arrow" aria-hidden="true">→</span></div>',
      '</a>'
    ].join("");
  }

  function render() {
    if (!node) return;
    var name = n(node);
    var prev = byId[node.id === 1 ? 25 : node.id - 1];
    var next = byId[node.id === 25 ? 1 : node.id + 1];
    var works = node.works || [];
    var relationsHTML;
    if (incoming.length) {
      relationsHTML = '<div class="relation-grid">' + incoming.map(relationCard).join("") + '</div>';
    } else {
      relationsHTML = [
        '<div class="relation-empty">',
        '  <div class="relation-empty__flower" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><b></b></div>',
        '  <div><h3>' + Ink.esc(Ink.t("detail.relationEmptyTitle")) + '</h3>',
        '  <p>' + Ink.esc(Ink.t("detail.relationEmptyDesc")) + '</p>',
        '  <a class="text-link" href="network.html"><span>' + Ink.esc(Ink.t("detail.relationEmptyBack")) + '</span><span aria-hidden="true">→</span></a></div>',
        '</div>'
      ].join("");
    }

    content.innerHTML = [
      '<section class="detail-hero" style="--node-accent:' + node.groupColor + '">',
      '  <div class="shell">',
      '    <nav class="crumbs" aria-label="breadcrumb">',
      '      <a href="network.html"><span aria-hidden="true">←</span>' + Ink.esc(Ink.t("detail.backAtlas")) + '</a>',
      '      <span aria-hidden="true">/</span><span>' + Ink.esc(Ink.pick(node.groupZh, node.groupEn)) + '</span>',
      '    </nav>',
      '    <div class="detail-hero__grid">',
      '      <figure class="detail-portrait">',
      '        <div class="detail-portrait__frame">',
      '          <span class="detail-portrait__folio" aria-hidden="true">' + pad2(node.id) + '</span>',
      '          <img src="' + Ink.esc(node.portrait) + '" alt="' + Ink.esc(Ink.t("detail.portraitAlt", { name: name })) + '" width="900" height="1080">',
      '          <span class="detail-portrait__stamp" aria-hidden="true">墨</span>',
      '        </div>',
      '        <figcaption>' + Ink.esc(Ink.t("detail.portraitCaption")) + '</figcaption>',
      '      </figure>',
      '      <div class="detail-copy">',
      '        <p class="eyebrow">' + Ink.esc(Ink.t("detail.eyebrow")) + ' · ' + pad2(node.id) + ' / 25</p>',
      '        <div class="detail-name-row"><h1>' + Ink.esc(name) + '</h1><span class="detail-dynasty">' + Ink.esc(Ink.pick(node.dynastyZh, node.dynastyEn)) + '</span></div>',
      '        <p class="detail-name-latin">' + Ink.esc(node.nameEn) + '</p>',
      '        <dl class="detail-facts">',
      '          <div><dt>' + Ink.esc(Ink.t("detail.lifeLabel")) + '</dt><dd>' + Ink.esc(node.life) + '</dd></div>',
      '          <div><dt>' + Ink.esc(Ink.t("detail.dynastyLabel")) + '</dt><dd>' + Ink.esc(Ink.pick(node.dynastyZh, node.dynastyEn)) + '</dd></div>',
      '          <div><dt>' + Ink.esc(Ink.t("detail.groupLabel")) + '</dt><dd>' + Ink.esc(Ink.pick(node.groupZh, node.groupEn)) + '</dd></div>',
      '          <div><dt>' + Ink.esc(Ink.t("detail.degreeLabel")) + '</dt><dd>' + node.degreeCentrality.toFixed(3) + ' <small>(' + node.degree + ' / 24)</small></dd></div>',
      '        </dl>',
      '        <p class="detail-style">' + Ink.esc(Ink.pick(node.styleZh, node.styleEn)) + '</p>',
      '        <div class="detail-bio"><p>' + Ink.esc(Ink.pick(node.bioZh, node.bioEn)) + '</p></div>',
      '        <div class="detail-actions"><a class="text-link" href="#works"><span>' + Ink.esc(Ink.t("detail.jumpWorks")) + '</span><span aria-hidden="true">↓</span></a><span class="detail-actions__dot" aria-hidden="true"></span><a class="text-link" href="network.html"><span>' + Ink.esc(Ink.t("detail.backAtlasShort")) + '</span><span aria-hidden="true">→</span></a></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</section>',
      '<section class="detail-works" id="works" aria-labelledby="worksTitle">',
      '  <div class="shell">',
      '    <div class="section-heading section-heading--split">',
      '      <div><p class="eyebrow">' + Ink.esc(Ink.t("detail.worksEyebrow")) + ' · ' + Ink.esc(Ink.t("detail.worksCount", { n: works.length })) + '</p><h2 id="worksTitle">' + Ink.esc(Ink.t("detail.worksTitle")) + '</h2></div>',
      '      <p class="section-lead">' + Ink.esc(Ink.t("detail.worksNote")) + '</p>',
      '    </div>',
      '    <div class="works-grid">' + works.map(workCard).join("") + '</div>',
      '    <p class="source-note">' + Ink.esc(Ink.t("detail.sourceNote")) + '</p>',
      '  </div>',
      '</section>',
      '<section class="detail-relations" aria-labelledby="relationsTitle">',
      '  <div class="shell">',
      '    <div class="relation-heading"><div><p class="eyebrow">' + Ink.esc(Ink.t("detail.relationEyebrow")) + '</p><h2 id="relationsTitle">' + Ink.esc(Ink.t("detail.relationTitle")) + '</h2></div><p class="section-lead">' + Ink.esc(Ink.t("detail.relationIntro")) + '</p></div>',
      '    ' + relationsHTML,
      '  </div>',
      '</section>',
      '<nav class="detail-pager shell" aria-label="' + Ink.esc(Ink.t("detail.pagerAria")) + '">',
      '  <a class="pager-link pager-link--prev" href="detail.html?id=' + prev.id + '"><small><span aria-hidden="true">←</span> ' + Ink.esc(Ink.t("detail.prev")) + '</small><strong>' + Ink.esc(n(prev)) + '</strong></a>',
      '  <a class="pager-link pager-link--center" href="network.html">' + Ink.esc(Ink.t("detail.backAtlasShort")) + '</a>',
      '  <a class="pager-link pager-link--next" href="detail.html?id=' + next.id + '"><small>' + Ink.esc(Ink.t("detail.next")) + ' <span aria-hidden="true">→</span></small><strong>' + Ink.esc(n(next)) + '</strong></a>',
      '</nav>',
      '<section class="journey-band detail-journey" aria-labelledby="journeyDetailTitle">',
      '  <div class="shell journey-band__inner">',
      '    <div class="journey-band__copy reveal">',
      '      <p class="eyebrow">' + Ink.esc(Ink.t("journey.detailEyebrow")) + '</p>',
      '      <h2 id="journeyDetailTitle">' + Ink.esc(Ink.t("journey.detailTitle")) + '</h2>',
      '      <p>' + Ink.esc(Ink.t("journey.detailLead")) + '</p>',
      '    </div>',
      '    <a class="btn btn--primary btn--large journey-band__cta" href="gallery.html"><span>' + Ink.esc(Ink.t("journey.detailCta")) + '</span><span class="btn__arrow" aria-hidden="true">→</span></a>',
      '  </div>',
      '</section>',
    ].join("");
    document.title = name + " · " + Ink.pick(node.dynastyZh, node.dynastyShortEn) + "｜" + Ink.t("brand.name");
    document.body.dataset.currentName = name;
  }

  function openLocal(workId) {
    if (!node || !dialog) return;
    var w = (node.works || []).filter(function (x) { return x.id === workId; })[0];
    if (!w) return;
    var title = Ink.pick(w.titleZh, w.titleEn);
    localBody.innerHTML = [
      '<p class="eyebrow">' + Ink.esc(Ink.t("detail.worksEyebrow")) + '</p>',
      '<h2 id="localPreviewTitle">' + Ink.esc(title) + '</h2>',
      '<figure class="local-dialog__figure"><img src="' + Ink.esc(w.thumb) + '" alt="' + Ink.esc(title) + '"></figure>',
      '<p>' + Ink.esc(Ink.pick(w.noteZh, w.noteEn)) + '</p>',
      '<p class="source-note">' + Ink.esc(Ink.t("detail.imageCredit")) + ' · ' + Ink.esc(Ink.pick(w.imageCreditZh, w.imageCreditEn)) + '</p>'
    ].join("");
    dialog.showModal();
  }

  async function init() {
    var params = new URLSearchParams(window.location.search);
    var id = parseInt(params.get("id") || "2", 10);
    if (window.location.search.indexOf("id=") === -1) id = 2;
    try {
      var docs = await Promise.all([
        Ink.fetchJSON("data/citation_nodes.json"),
        Ink.fetchJSON("data/citation_edges.json")
      ]);
      nodes = docs[0].nodes;
      edges = docs[1].edges;
      groups = docs[0].groups;
      nodes.forEach(function (x) { byId[x.id] = x; });
      node = byId[id];
      if (!node) throw new Error("Calligrapher not found: " + id);

      incoming = edges.filter(function (e) { return e.source === id || e.target === id; }).map(function (e) {
        var other = byId[e.source === id ? e.target : e.source];
        return {
          other: other, total: e.total, weight: e.weight,
          out: e.source === id ? e.aToB : e.bToA,
          inc: e.source === id ? e.bToA : e.aToB
        };
      }).sort(function (a, b) { return b.weight - a.weight || b.total - a.total || n(a.other).localeCompare(n(b.other)); });

      render();
      if (loading) loading.hidden = true;
      content.hidden = false;
      if (window.location.hash === "#works") {
        window.setTimeout(function () {
          var worksEl = document.getElementById("works");
          if (worksEl) worksEl.scrollIntoView({ block: "start" });
        }, 80);
      }
      Ink.setNarrationProvider(providerFor);
      document.title = n(node) + " · " + Ink.pick(node.dynastyZh, node.dynastyShortEn) + "｜" + Ink.t("brand.name");

      document.addEventListener("ink:langchange", function () { render(); });
      content.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-local-work]");
        if (btn) openLocal(btn.getAttribute("data-local-work"));
      });
      if (localClose) localClose.addEventListener("click", function () { dialog.close(); });
      if (dialog) dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
    } catch (err) {
      console.error(err);
      if (loading) loading.hidden = true;
      if (error) error.hidden = false;
      if (content) content.hidden = true;
      document.title = Ink.t("detail.errorTitle") + "｜" + Ink.t("brand.name");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
