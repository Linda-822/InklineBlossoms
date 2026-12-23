/* 数据说明尾页：用同一份 JSON 回填统计、权重表和集字素材覆盖，
 * 让页面上的说明与网络/留墨两厅的实际数据保持同步。 */
(function () {
  "use strict";
  var nodesDoc = null, edgesDoc = null, calliDoc = null;

  function setNumber(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function fmtMod(q) { return (q < 0 ? "−" : "") + Math.abs(q).toFixed(3); }

  function renderWeights() {
    var body = document.getElementById("weightBody");
    if (!body || !nodesDoc) return;
    var bins = nodesDoc.meta.weightBins || {};
    var counts = { "1": bins["1"] || 0, "2": bins["2"] || 0, "3": bins["3"] || 0 };
    body.innerHTML = [1, 2, 3].map(function (band) {
      return '<tr><td><span class="weight-pill weight-pill--' + band + '">' + Ink.esc(Ink.t("about.weightRow" + band)) + '</span></td><td>' + Ink.esc(Ink.t("about.weightRange" + band)) + '</td><td><strong>' + counts[band] + '</strong></td></tr>';
    }).join("");
  }

  function renderCoverage() {
    var host = document.getElementById("calliCoverage");
    if (!host || !calliDoc) return;
    host.innerHTML = calliDoc.styles.map(function (style) {
      var artists = style.artists || [];
      var count = artists.reduce(function (sum, a) { return sum + Object.keys(a.characters || {}).length; }, 0);
      var names = artists.map(function (a) { return Ink.pick(a.nameZh, a.nameEn); }).join(" · ") || Ink.t("memory.styleUnavailable");
      return '<div class="coverage-card"><p class="coverage-card__line">' + Ink.esc(Ink.t("about.coverageLine", { style: Ink.pick(style.nameZh, style.nameEn), artists: artists.length, chars: count })) + '</p><p class="coverage-card__names">' + Ink.esc(names) + '</p></div>';
    }).join("");
  }

  function renderExtraSources() {
    var host = document.getElementById("extraSources");
    if (!host || !nodesDoc) return;
    var items = [];
    nodesDoc.nodes.forEach(function (person) {
      (person.works || []).forEach(function (w) {
        // 非故宫官网低清预览的 12 件：逐件披露补充图源
        if (w.imageCreditZh && w.imageCreditZh.indexOf("故宫博物院") === -1) {
          items.push({ w: w, artist: person });
        }
      });
    });
    items.sort(function (a, b) { return a.w.index - b.w.index; });
    host.innerHTML = '<ol class="extra-sources__list">' + items.map(function (it) {
      return '<li>' + Ink.esc(Ink.t("about.extraCredit", {
        num: String(it.w.index).padStart(2, "0"),
        title: Ink.pick(it.w.titleZh, it.w.titleEn),
        artist: Ink.pick(it.artist.nameZh, it.artist.nameEn),
        credit: Ink.pick(it.w.imageCreditZh, it.w.imageCreditEn)
      })) + '</li>';
    }).join("") + '</ol>';
  }

  function refreshAll() {
    if (nodesDoc) {
      setNumber("aboutNodeCount", nodesDoc.meta.nodeCount);
      setNumber("aboutEdgeCount", nodesDoc.meta.edgeCount);
      setNumber("aboutMentionCount", nodesDoc.meta.totalMentions);
      setNumber("aboutGroupCount", nodesDoc.meta.groupCount);
      setNumber("aboutModularity", fmtMod(nodesDoc.meta.weightedModularity));
      renderWeights();
      renderExtraSources();
    }
    if (calliDoc) {
      setNumber("calliArtistCount", calliDoc.meta.artistCount);
      setNumber("calliStyleCount", calliDoc.meta.styleCount);
      setNumber("calliFileCount", calliDoc.meta.characterFileCount);
      setNumber("calliCharCount", calliDoc.meta.distinctCharacterCount);
      renderCoverage();
    }
  }

  async function init() {
    // 公共旁白：这里先用“认真读数据”的四种口吻，再异步回填统计
    Ink.setNarrationProvider(function (brush) {
      var lines = {
        langhao: { zh: "别磨蹭，数据都摆在这里了：看筛选、看权重、看模块度，再回去看梅。", en: "No dawdling—the data is all here. Read the filter, the weights, the modularity; then go back to the plum." },
        zihao: { zh: "嗯……每个数字都有来处。看筛选标准，再看那个为负的模块度。", en: "Hmm… every number has a source. Read the selection rules, then that negative modularity." },
        yanghao: { zh: "慢慢读，不必一口气记住。知道素材从哪里来，就很好了。", en: "Read slowly; there is no need to remember it all at once. Knowing where the images come from is enough." },
        jianhao: { zh: "图要看得明白，也要说得明白。标签不是社区，数据也会留下一枝孤花。", en: "A map should be read clearly and explained clearly. A label is not a community, and data can leave a blossom alone." }
      };
      return lines[brush.id] || lines.langhao;
    });
    try {
      var docs = await Promise.all([
        Ink.fetchJSON("data/citation_nodes.json"),
        Ink.fetchJSON("data/citation_edges.json"),
        Ink.fetchJSON("data/calli_char_lib.json")
      ]);
      nodesDoc = docs[0]; edgesDoc = docs[1]; calliDoc = docs[2];
      refreshAll();
      document.addEventListener("ink:langchange", refreshAll);
      Ink.observeReveal(document);
    } catch (err) {
      console.error(err);
      Ink.toast(Ink.t("common.error"));
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
