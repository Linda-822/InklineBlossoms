/* 梅谱花厅：D3.js 梅花形态关系网络
 * 每个书家 = 一片花瓣；同一小簇花 = 一个时代/交游群体。
 * 布局是确定性的梅花布局（避免力导向图每次刷新位置漂移），
 * 缩放、连线、文本与交互全部由 D3 数据绑定。
 */
(function () {
  "use strict";
  var svgEl = document.getElementById("plumNetwork");
  var host = document.getElementById("networkCanvas");
  var tooltip = document.getElementById("networkTooltip");
  var loading = document.getElementById("networkLoading");
  var filterHost = document.getElementById("dynastyFilter");
  var filterCount = document.getElementById("filterCount");
  var meta = null;
  var nodes = [], edges = [];
  var filter = "all";
  var DYN_ORDER = ["三国魏", "东晋", "唐", "五代", "宋", "元", "明", "清"];

  // 每丛梅花的中心、花瓣数量与起始角度。总数必须覆盖该群体所有书家。
  var BLOSSOMS = {
    weijin: [{ cx: 230, cy: 155, count: 3, start: -90 }],
    tang: [{ cx: 546, cy: 255, count: 6, start: -90, radius: 74 }],
    wudai: [{ cx: 340, cy: 350, count: 1, start: 0 }],
    song: [{ cx: 850, cy: 225, count: 5, start: -90 }],
    yuan: [{ cx: 505, cy: 525, count: 3, start: -90 }],
    ming: [{ cx: 820, cy: 520, count: 3, start: -90 }],
    qing: [{ cx: 260, cy: 620, count: 4, start: 0 }]
  };
  var GROUP_LABEL_POS = {
    weijin: { x: 230, y: 34, anchor: "middle" },
    tang: { x: 545, y: 32, anchor: "middle" },
    wudai: { x: 340, y: 466, anchor: "middle" },
    song: { x: 850, y: 78, anchor: "middle" },
    yuan: { x: 397, y: 525, anchor: "end" },
    ming: { x: 820, y: 650, anchor: "middle" },
    qing: { x: 150, y: 626, anchor: "end" }
  };
  var BRANCHES = [
    "M72 752 C132 699 185 646 260 620",
    "M260 620 C330 593 410 570 505 525",
    "M505 525 C545 460 558 350 546 255",
    "M546 255 C465 208 320 155 230 155",
    "M546 255 C650 198 765 220 850 225",
    "M505 525 C600 525 720 520 820 520",
    "M546 255 C475 305 405 340 340 350"
  ];

  var nodeSel, linkSel, haloSel, labelSel, sceneSel, zoomBehavior, svgSel;
  var treeLayerSel, petalScaleFn;
  var introFilm, introVideo, introProgress, introSkip, replayIntro, introReel;
  var introActive = false, introPromise = null, resolveIntro = null, introTimer = null, introHideTimer = null;
  var introRaf = 0, introSlideIndex = -1, introSlides = [];
  var INTRO_WORK_IDS = ["m04", "m13", "m16", "m31", "m38", "m47"];
  var activeDatum = null, activeElement = null;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function provider() {
    var lines = {
      langhao: { zh: "别磨蹭，花瓣就是书家。点一笔，去读他的故事。", en: "No dawdling—each petal is a calligrapher. Click one and read their story." },
      zihao: { zh: "花瓣大，被提及就多；线粗，互述就多。嗯……还差一点，就点开了。", en: "Bigger petals are cited more; thicker threads mean more mutual mentions. Hmm… one more look and it opens." },
      yanghao: { zh: "慢慢看，不急着辨认每一片花瓣。", en: "Take your time. There is no need to name every petal at once." },
      jianhao: { zh: "看，一簇一簇的，像极了互相唱和的旧友。", en: "Look—cluster by cluster, they are like old friends answering one another." }
    };
    return lines;
  }
  function installProvider() {
    var lines = provider();
    Ink.setNarrationProvider(function (brush) { return lines[brush.id] || lines.langhao; });
  }

  function labelLines(d) {
    var en = Ink.lang() === "en";
    var name = en ? d.nameEn : d.nameZh;
    if (!en) {
      if (name.length >= 4) return { lines: [name.slice(0, 2), name.slice(2)], sizes: [12.2, 12.2], ys: [-2, 13] };
      return { lines: [name], sizes: [name.length === 2 ? 16.5 : 14.5], ys: [5] };
    }
    var parts = name.split(" ");
    if (parts.length === 1) return { lines: [name], sizes: [11.5], ys: [4] };
    var first = parts[0], rest = parts.slice(1).join(" ");
    return {
      lines: [first, rest],
      sizes: [first.length > 6 ? 10.6 : 11.4, rest.length > 7 ? 10.2 : 11.2],
      ys: [-2, 11.5]
    };
  }

  function nodeAria(d) {
    var dc = d.degreeCentrality.toFixed(2);
    var style = d.degree === 0 ? Ink.t("network.zeroMsg") : Ink.pick(d.styleZh, d.styleEn);
    return Ink.t("network.nodeAria", {
      name: Ink.pick(d.nameZh, d.nameEn),
      dynasty: Ink.pick(d.dynastyZh, d.dynastyEn),
      group: Ink.pick(d.groupZh, d.groupEn),
      dc: dc, style: style
    });
  }

  function setNodeLabel(nodeSelection) {
    nodeSelection.each(function (d) {
      var g = d3.select(this);
      var spec = labelLines(d);
      var text = g.select("text.node__label");
      text.selectAll("*").remove();
      text.style("font-family", Ink.lang() === "zh" ? "var(--serif-zh)" : "var(--sans)");
      text.attr("aria-hidden", "true");
      spec.lines.forEach(function (line, i) {
        text.append("tspan").attr("x", 0).attr("y", spec.ys[i]).attr("font-size", spec.sizes[i]).text(line);
      });
    });
  }

  function buildLayout(rawNodes) {
    var groups = d3.group(rawNodes, function (d) { return d.groupKey; });
    groups.forEach(function (list, key) {
      var specs = BLOSSOMS[key] || [];
      var index = 0;
      specs.forEach(function (spec, sIdx) {
        var number = spec.count;
        var part = list.slice(index, index + number);
        index += number;
        part.forEach(function (d, j) {
          var angle = number === 1 ? 0 : spec.start + j * 360 / number;
          var rad = angle * Math.PI / 180;
          var r = number === 1 ? 0 : (spec.radius || 56);
          if (number !== 1) {
            // The petal path ends at y=50 and is scaled by the node's
            // degree-centrality scale. Pull smaller petals inward just enough
            // that every base meets / overlaps the centre disc (r=11).
            var ps = 0.74 + Math.sqrt(Math.max(0, Math.min(1, d.degreeCentrality || 0))) * (1.24 - 0.74);
            r = Math.min(r, 50 * ps + 4);
          }
          d._x = spec.cx + r * Math.cos(rad);
          d._y = spec.cy + r * Math.sin(rad);
          d._rot = number === 1 ? 0 : angle + 90;
          d._blossom = key + "-" + sIdx;
          d._spec = spec;
        });
      });
    });
    return rawNodes;
  }

  function tooltipHTML(d) {
    var name = Ink.pick(d.nameZh, d.nameEn);
    var group = Ink.pick(d.groupZh, d.groupEn);
    var dynasty = Ink.pick(d.dynastyZh, d.dynastyEn);
    var style = Ink.pick(d.styleZh, d.styleEn);
    var zero = d.degree === 0;
    return [
      '<div class="tooltip__head"><span class="tooltip__dynasty">' + Ink.esc(dynasty) + '</span><i aria-hidden="true"></i><span class="tooltip__cluster">' + Ink.esc(group) + '</span></div>',
      '<h3 class="tooltip__name">' + Ink.esc(name) + '</h3>',
      zero
        ? '<p class="tooltip__zero">' + Ink.esc(Ink.t("network.zeroMsg")) + '</p>'
        : '<p class="tooltip__style">' + Ink.esc(style) + '</p>',
      d.degree > 0 ? '<p class="tooltip__statline">' + Ink.esc(Ink.t("network.linkedTo", { n: d.degree })) + '</p>' : '',
      '<p class="tooltip__hint">' + Ink.esc(Ink.t("network.clickHint")) + '</p>'
    ].join("");
  }

  function showTooltip(d, event, el) {
    if (!d || !tooltip) return;
    activeDatum = d; activeElement = el || null;
    tooltip.style.setProperty("--tt-accent", d.groupColor);
    tooltip.innerHTML = tooltipHTML(d);
    tooltip.hidden = false;
    positionTooltip(event, el);
  }
  function positionTooltip(event, el) {
    if (!host || !tooltip) return;
    var wr = host.getBoundingClientRect();
    var x, y;
    if (event && event.type !== "focus" && typeof event.clientX === "number" && (event.clientX || event.clientY)) {
      x = event.clientX - wr.left + 18;
      y = event.clientY - wr.top + 18;
    } else if (el) {
      var br = el.getBoundingClientRect();
      x = br.left + br.width / 2 - wr.left + 18;
      y = br.top + br.height / 2 - wr.top + 18;
    } else { x = 250; y = 200; }
    var tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
    if (x + tw > wr.width - 12) x = x - tw - 36;
    if (y + th > wr.height - 12) y = y - th - 36;
    tooltip.style.left = Math.max(10, x) + "px";
    tooltip.style.top = Math.max(10, y) + "px";
  }
  function hideTooltip() {
    if (tooltip) tooltip.hidden = true;
    activeDatum = null; activeElement = null;
  }

  function highlight(d) {
    if (!sceneSel) return;
    var ids = new Set([d.id]);
    edges.forEach(function (e) {
      if (e.source === d.id) ids.add(e.target);
      if (e.target === d.id) ids.add(e.source);
    });
    sceneSel.classed("has-highlight", true);
    nodeSel.classed("is-highlight", function (n) { return ids.has(n.id); });
    linkSel.classed("is-highlight", function (e) { return e.source === d.id || e.target === d.id; });
  }
  function clearHighlight() {
    if (!sceneSel) return;
    sceneSel.classed("has-highlight", false);
    nodeSel.classed("is-highlight", false);
    linkSel.classed("is-highlight", false);
  }

  function filterButtons() {
    if (!filterHost || !nodes.length) return;
    var counts = {};
    nodes.forEach(function (n) { counts[n.dynastyZh] = (counts[n.dynastyZh] || 0) + 1; });
    var byDyn = {};
    nodes.forEach(function (n) { byDyn[n.dynastyZh] = n; });
    var items = [{ key: "all", label: Ink.t("network.filterAll"), count: nodes.length }];
    DYN_ORDER.forEach(function (dyn) {
      if (!counts[dyn]) return;
      var n = byDyn[dyn];
      items.push({ key: dyn, label: Ink.lang() === "zh" ? dyn : n.dynastyShortEn, count: counts[dyn] });
    });
    filterHost.innerHTML = items.map(function (it) {
      return '<button class="filter-btn' + (filter === it.key ? ' is-active' : '') + '" type="button" data-dynasty="' + Ink.esc(it.key) + '" aria-pressed="' + (filter === it.key ? 'true' : 'false') + '" aria-label="' + Ink.esc(Ink.t("network.filterAria", { name: it.label })) + '"><span>' + Ink.esc(it.label) + '</span><small>' + it.count + '</small></button>';
    }).join("");
  }

  function applyFilter(next) {
    if (next) filter = next;
    var visible = nodes.filter(function (n) { return filter === "all" || n.dynastyZh === filter; });
    var ids = new Set(visible.map(function (n) { return n.id; }));
    nodeSel.classed("is-hidden", function (d) { return !ids.has(d.id); })
      .attr("tabindex", function (d) { return ids.has(d.id) ? 0 : -1; })
      .attr("aria-hidden", function (d) { return ids.has(d.id) ? null : "true"; });
    linkSel.classed("is-hidden", function (e) { return !(ids.has(e.source) && ids.has(e.target)); });
    haloSel.classed("is-hidden", function (h) { return !visible.some(function (n) { return n._blossom === h.key; }); });
    labelSel.each(function (g) {
      var key = d3.select(this).attr("data-group");
      var members = nodes.filter(function (n) { return n.groupKey === key; });
      var shown = members.filter(function (n) { return ids.has(n.id); }).length;
      var group = metaGroup(key);
      d3.select(this).classed("is-hidden", shown === 0);
      if (shown > 0) d3.select(this).text(Ink.pick(group.nameZh, group.nameEn) + " · " + shown);
    });
    filterButtons();
    if (filterCount) filterCount.textContent = Ink.t("network.showing", { n: visible.length, total: nodes.length });
    hideTooltip();
    clearHighlight();
  }

  function metaGroup(key) {
    var gs = (window.__networkGroups || []);
    return gs.filter(function (g) { return g.key === key; })[0] || { nameZh: key, nameEn: key };
  }
  function setCountsText() {
    var el = document.getElementById("networkCounts");
    if (el && meta) el.textContent = Ink.t("network.counts", { nodes: meta.nodeCount, edges: meta.edgeCount, isolated: meta.isolatedCount });
  }

  async function loadData() {
    var result = await Promise.all([
      Ink.fetchJSON("data/citation_nodes.json"),
      Ink.fetchJSON("data/citation_edges.json")
    ]);
    return result;
  }

  function render(nodesDoc, edgeDoc) {
    meta = nodesDoc.meta;
    window.__networkGroups = nodesDoc.groups;
    nodes = buildLayout(nodesDoc.nodes.slice());
    edges = edgeDoc.edges.slice().sort(function (a, b) { return a.weight - b.weight; });
    var total = nodes.length;
    setCountsText();

    // ---------- SVG 场景 ----------
    svgSel = d3.select(svgEl);
    svgSel.selectAll("*").remove();
    var defs = svgSel.append("defs");
    defs.append("radialGradient").attr("id", "atlas-wash").attr("cx", "50%").attr("cy", "47%").attr("r", "58%").selectAll("stop").data([
      { offset: "0%", color: "#cfbea2", opacity: 0.15 },
      { offset: "60%", color: "#d9ccb8", opacity: 0.07 },
      { offset: "100%", color: "#f4efe4", opacity: 0 }
    ]).join("stop").attr("offset", function (s) { return s.offset; }).attr("stop-color", function (s) { return s.color; }).attr("stop-opacity", function (s) { return s.opacity; });

    sceneSel = svgSel.append("g").attr("class", "scene");
    var bg = sceneSel.append("g").attr("class", "atmosphere").attr("aria-hidden", "true");
    bg.append("circle").attr("cx", 600).attr("cy", 382).attr("r", 372).attr("fill", "url(#atlas-wash)");
    bg.append("circle").attr("cx", 600).attr("cy", 382).attr("r", 322).attr("fill", "none").attr("stroke", "#8d7c63").attr("stroke-opacity", 0.2).attr("stroke-width", 1).attr("stroke-dasharray", "1 8");
    bg.append("circle").attr("cx", 600).attr("cy", 382).attr("r", 323).attr("fill", "none").attr("stroke", "#a5947c").attr("stroke-opacity", 0.11).attr("stroke-width", 1);
    bg.selectAll("circle.ink-speck").data([[65, 706, 5], [85, 738, 2.6], [105, 711, 1.8], [1002, 92, 3.2], [1041, 120, 1.6], [1110, 680, 2.4], [1088, 716, 1.3], [1130, 710, 1]]).join("circle").attr("class", "ink-speck").attr("cx", function (d) { return d[0]; }).attr("cy", function (d) { return d[1]; }).attr("r", function (d) { return d[2]; }).attr("fill", "#374035").attr("opacity", 0.22);

    treeLayerSel = sceneSel.append("g").attr("class", "tree-sway");
    var branchLayer = treeLayerSel.append("g").attr("class", "branch-layer").attr("aria-hidden", "true");
    branchLayer.selectAll("path.branch").data(BRANCHES).join("path").attr("class", "branch").attr("d", function (d) { return d; });
    branchLayer.selectAll("path.branch-fine").data(BRANCHES).join("path").attr("class", "branch-fine").attr("d", function (d) { return d; });
    // 几片不参与数据的墨叶，只为让一树梅更有生息（随枝干一起微摇）
    branchLayer.append("g").attr("class", "leaf-layer").selectAll("path.leaf-sprig").data([[146, 688, -26, 0.95], [778, 254, 24, 0.85], [744, 562, -18, 0.82], [392, 548, 14, 0.7], [914, 239, 35, 0.65]]).join("path")
      .attr("class", "leaf-sprig").attr("d", "M0 0 C13 -11 30 -9 39 2 C26 13 10 12 0 0 Z")
      .attr("transform", function (d) { return "translate(" + d[0] + "," + d[1] + ") rotate(" + d[2] + ") scale(" + d[3] + ")"; });

    // 背景花托：不是数据节点，只为一簇花瓣提供淡淡的“花心”视觉。
    var blossomMeta = [];
    Object.keys(BLOSSOMS).forEach(function (key) {
      BLOSSOMS[key].forEach(function (spec, idx) {
        blossomMeta.push({ key: key + "-" + idx, cx: spec.cx, cy: spec.cy, groupKey: key, count: spec.count });
      });
    });
    var haloLayer = treeLayerSel.append("g").attr("class", "halo-layer").attr("aria-hidden", "true");
    haloSel = haloLayer.selectAll("circle.blossom-halo").data(blossomMeta).join("circle")
      .attr("class", "blossom-halo").attr("cx", function (d) { return d.cx; }).attr("cy", function (d) { return d.cy; }).attr("r", function (d) { return d.count === 1 ? 38 : (d.count >= 6 ? 92 : 77); })
      .attr("fill", function (d) { return (window.__networkGroups.filter(function (g) { return g.key === d.groupKey; })[0] || {}).color || "#888"; })
      .attr("fill-opacity", 0.055);
    haloLayer.selectAll("circle.blossom-core").data(blossomMeta).join("circle").attr("class", "blossom-core").attr("cx", function (d) { return d.cx; }).attr("cy", function (d) { return d.cy; }).attr("r", 11)
      .attr("fill", function (d) { return (window.__networkGroups.filter(function (g) { return g.key === d.groupKey; })[0] || {}).color || "#888"; }).attr("fill-opacity", 0.62);

    // 连线：粗细映射述及权重；未运行力导向，所有数据均是静态坐标
    var linkLayer = treeLayerSel.append("g").attr("class", "link-layer");
    var linkGen = d3.linkHorizontal().x(function (p) { return p[0]; }).y(function (p) { return p[1]; });
    var pos = {};
    nodes.forEach(function (n) { pos[n.id] = [n._x, n._y]; });
    linkSel = linkLayer.selectAll("path.link").data(edges).join("path")
      .attr("class", function (d) { var a = nodes.find(function (n) { return n.id === d.source; }); var b = nodes.find(function (n) { return n.id === d.target; }); return "link " + (a && b && a.groupKey === b.groupKey ? "is-intra" : "is-inter"); })
      .attr("data-weight", function (d) { return d.weight; })
      .attr("d", function (d) { return linkGen({ source: pos[d.source], target: pos[d.target] }); })
      .attr("stroke-width", d3.scaleLinear().domain([1, 3]).range([0.95, 3.2]))
      .attr("fill", "none").attr("stroke-linecap", "round");

    // 书家节点（花瓣）
    var nodeLayer = treeLayerSel.append("g").attr("class", "node-layer");
    // 节点大小 = 网络度中心性：花瓣面积随度中心性（0–1）的平方根缩放（0.74–1.24 倍）
    var petalScale = d3.scaleSqrt().domain([0, 1]).range([0.74, 1.24]);
    petalScaleFn = petalScale;
    nodeSel = nodeLayer.selectAll("g.node").data(nodes, function (d) { return d.id; }).join("g")
      .attr("class", function (d) { return "node" + (d.degree === 0 ? " is-isolated" : ""); })
      .attr("transform", function (d) { return "translate(" + d._x + "," + d._y + ")"; })
      .attr("tabindex", 0).attr("role", "link").attr("aria-label", nodeAria);
    nodeSel.append("g").attr("class", "node__petal")
      .attr("transform", function (d) { return "rotate(" + d._rot + ") scale(" + petalScale(d.degreeCentrality).toFixed(3) + ")"; })
      .append("path").attr("d", "M0 -36 C-27 -29 -35 -2 -20 20 C-10 35 -3 44 0 50 C3 44 10 35 20 20 C35 -2 27 -29 0 -36 Z")
      .attr("fill", function (d) { return d.groupColor; }).attr("fill-opacity", 0.17)
      .attr("stroke", function (d) { return d.groupColor; }).attr("stroke-opacity", 0.72).attr("stroke-width", 1.3);
    nodeSel.filter(function (d) { return d.degree === 0; }).append("g").attr("class", "node__zero").attr("transform", "translate(0,57)").attr("aria-hidden", "true")
      .call(function (g) { g.append("rect").attr("x", -15).attr("y", 0).attr("width", 30).attr("height", 17).attr("rx", 8.5); g.append("text").attr("text-anchor", "middle").attr("y", 12).text("0°"); });
    nodeSel.append("text").attr("class", "node__label").attr("text-anchor", "middle").attr("y", 4);
    setNodeLabel(nodeSel);

    // 每个大群体的名字（位置避开连线和花瓣）
    var labelLayer = treeLayerSel.append("g").attr("class", "group-label-layer");
    var labelData = Object.keys(GROUP_LABEL_POS).map(function (key) {
      var gm = window.__networkGroups.filter(function (g) { return g.key === key; })[0];
      var p = GROUP_LABEL_POS[key];
      return { key: key, x: p.x, y: p.y, anchor: p.anchor, group: gm };
    });
    labelSel = labelLayer.selectAll("text.group-label").data(labelData).join("text")
      .attr("class", "group-label").attr("data-group", function (d) { return d.key; })
      .attr("x", function (d) { return d.x; }).attr("y", function (d) { return d.y; }).attr("text-anchor", function (d) { return d.anchor; })
      .text(function (d) { return Ink.pick(d.group.nameZh, d.group.nameEn) + " · " + d.group.count; });

    // 几片缓缓飘落的梅瓣：纯装饰，不参与数据和命中测试
    var driftSeeds = [
      { x: 126, y: 102, s: 0.95, rot: -22, dx: "52px", dur: "17s", delay: "-2s", color: "#f7e8df" },
      { x: 294, y: 250, s: 0.62, rot: 36, dx: "-28px", dur: "20s", delay: "-9s", color: "#ecd3c7" },
      { x: 430, y: 70, s: 0.72, rot: 12, dx: "38px", dur: "16s", delay: "-7s", color: "#fbf1e9" },
      { x: 1018, y: 146, s: 0.85, rot: -48, dx: "26px", dur: "18s", delay: "-12s", color: "#f4e0d6" },
      { x: 1080, y: 382, s: 0.6, rot: 58, dx: "-32px", dur: "21s", delay: "-5s", color: "#e7c9bc" },
      { x: 706, y: 396, s: 0.5, rot: -18, dx: "44px", dur: "19s", delay: "-14s", color: "#f8ebe3" },
      { x: 880, y: 628, s: 0.72, rot: 28, dx: "-24px", dur: "18s", delay: "-3s", color: "#f3ddd2" }
    ];
    sceneSel.append("g").attr("class", "drift-layer").attr("aria-hidden", "true")
      .selectAll("g.petal-drift").data(driftSeeds).join("g").attr("class", "petal-drift")
      .attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ") rotate(" + d.rot + ") scale(" + d.s + ")"; })
      .append("path").attr("class", "petal-drift__shape").attr("d", "M0 -11 C-9 -8 -13 -1 -6 8 C-3 13 -1 17 0 20 C1 17 3 13 6 8 C13 -1 9 -8 0 -11 Z")
      .attr("fill", function (d) { return d.color; }).attr("stroke", "#9d776b").attr("stroke-opacity", 0.34).attr("stroke-width", 0.7)
      .style("--drift-x", function (d) { return d.dx; }).style("animation-duration", function (d) { return d.dur; }).style("animation-delay", function (d) { return d.delay; });

    // 初始筛选按钮与计数
    filterButtons();
    applyFilter();

    // 交互
    nodeSel.on("mouseenter", function (event, d) { highlight(d); showTooltip(d, event, this); })
      .on("mouseleave", function () { hideTooltip(); clearHighlight(); })
      .on("focus", function (event, d) { highlight(d); showTooltip(d, event, this); })
      .on("blur", function () { hideTooltip(); clearHighlight(); })
      .on("click", function (event, d) { if (event.defaultPrevented) return; openDetail(d.id); })
      .on("keydown", function (event, d) {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openDetail(d.id); }
      });

    // 缩放和拖拽：d3.zoom + 过渡
    zoomBehavior = d3.zoom().scaleExtent([0.68, 2.5]).on("zoom", function (event) { sceneSel.attr("transform", event.transform); });
    svgSel.call(zoomBehavior).on("dblclick.zoom", null);
    svgSel.attr("aria-busy", "false");

    document.getElementById("zoomIn").addEventListener("click", function () { svgSel.transition().duration(reducedMotion ? 0 : 220).call(zoomBehavior.scaleBy, 1.25); });
    document.getElementById("zoomOut").addEventListener("click", function () { svgSel.transition().duration(reducedMotion ? 0 : 220).call(zoomBehavior.scaleBy, 0.8); });
    document.getElementById("fitView").addEventListener("click", resetView);
    document.getElementById("resetView").addEventListener("click", resetView);

    // 筛选事件：只绑定一次，内容由数据属性决定
    filterHost.addEventListener("click", function (event) {
      var btn = event.target.closest(".filter-btn");
      if (!btn) return;
      filter = btn.getAttribute("data-dynasty");
      applyFilter();
    });

    // 语言切换：更新 D3 生成的文字与标签，保留筛选与缩放
    document.addEventListener("ink:langchange", function () {
      nodeSel.attr("aria-label", nodeAria);
      setNodeLabel(nodeSel);
      labelSel.each(function (d) {
        var key = d3.select(this).attr("data-group");
        var ids = new Set(nodes.filter(function (n) { return filter === "all" || n.dynastyZh === filter; }).map(function (n) { return n.id; }));
        var shown = nodes.filter(function (n) { return n.groupKey === key && ids.has(n.id); }).length;
        d3.select(this).text(Ink.pick(d.group.nameZh, d.group.nameEn) + " · " + shown);
      });
      filterCount.textContent = Ink.t("network.showing", { n: filter === "all" ? nodes.length : nodes.filter(function (n) { return n.dynastyZh === filter; }).length, total: nodes.length });
      filterButtons();
      setCountsText();
      renderIntroReel();
      applyFilter();
    });
  }

  function resetView() {
    if (!svgSel || !zoomBehavior) return;
    svgSel.transition().duration(reducedMotion ? 0 : 420).call(zoomBehavior.transform, d3.zoomIdentity);
  }

  /* ---------- 引子动画与梅谱入场 ---------- */
  function introDisabledByQuery() {
    try { return new URLSearchParams(window.location.search).get("intro") === "0"; } catch (e) { return false; }
  }
  function openDetail(id) {
    if (window.InkJourney) window.InkJourney.allowNavigation("detail");
    window.location.href = "detail.html?id=" + id;
  }
  function scrollToNetwork() {
    var target = document.querySelector(".network-stage") || document.querySelector(".network-layout");
    if (!target) return;
    var header = document.getElementById("headerInner");
    var offset = (header ? header.getBoundingClientRect().height : 76) + 12;
    window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset), behavior: "auto" });
  }
  function introSlideRecords() {
    var byId = {};
    nodes.forEach(function (artist) {
      (artist.works || []).forEach(function (w) { byId[w.id] = { w: w, artist: artist }; });
    });
    return INTRO_WORK_IDS.map(function (id) { return byId[id]; }).filter(Boolean);
  }
  function renderIntroReel() {
    if (!introReel) return;
    introSlides = introSlideRecords();
    if (!introSlides.length) { introReel.innerHTML = ""; return; }
    introReel.innerHTML = introSlides.map(function (rec, i) {
      var w = rec.w, artist = rec.artist;
      var title = Ink.pick(w.titleZh, w.titleEn);
      var name = Ink.pick(artist.nameZh, artist.nameEn);
      var meta = Ink.pick(artist.dynastyZh, artist.dynastyShortEn) + " · " + Ink.pick(w.scriptZh, w.scriptEn) + " · " + Ink.pick(w.institutionZh, w.institutionEn);
      var alt = Ink.t("gallery.imageAria", { title: title, artist: name });
      return '<figure class="intro-slide' + (i === introSlideIndex ? " is-active" : "") + '">' +
        '<div class="intro-slide__sheet"><img src="' + Ink.esc(w.thumb) + '" alt="' + Ink.esc(alt) + '" decoding="async" draggable="false"></div>' +
        '<figcaption class="intro-slide__caption">' +
        '  <p class="intro-slide__meta"><span class="intro-slide__num">' + String(i + 1).padStart(2, "0") + ' <span aria-hidden="true">/</span> ' + String(introSlides.length).padStart(2, "0") + '</span><span class="intro-slide__era">' + Ink.esc(meta) + '</span></p>' +
        '  <h3 class="intro-slide__title">' + Ink.esc(title) + '</h3>' +
        '  <p class="intro-slide__artist">' + Ink.esc(name) + '</p>' +
        '</figcaption></figure>';
    }).join("");
  }
  function setIntroSlideActive(idx) {
    if (!introReel) return;
    var children = introReel.children;
    for (var i = 0; i < children.length; i++) children[i].classList.toggle("is-active", i === idx);
    if (introFilm) introFilm.classList.toggle("is-slide", idx >= 0);
    introSlideIndex = idx;
  }
  function updateIntroReel() {
    if (!introActive || !introVideo || !introSlides.length) return;
    var d = introVideo.duration;
    if (!d || !isFinite(d)) return;
    var n = introSlides.length;
    var start = 1.25;
    var end = Math.max(start + 4, d - 1.25);
    var slot = (end - start) / n;
    var t = introVideo.currentTime;
    var active = -1;
    if (t >= start && t < end) {
      var pos = (t - start) / slot;
      active = Math.floor(pos);
      if (active >= n) active = n - 1;
      // 每张之间留一个很短的换片呼吸，放映感会更明显
      if (pos - active > 0.84) active = -1;
    }
    if (active !== introSlideIndex) setIntroSlideActive(active);
  }
  function introTick() {
    if (!introActive) { introRaf = 0; return; }
    updateIntroReel();
    introRaf = window.requestAnimationFrame(introTick);
  }
  function finishIntro() {
    if (!introActive) return;
    introActive = false;
    window.cancelAnimationFrame(introRaf);
    introRaf = 0;
    setIntroSlideActive(-1);
    if (introVideo) { try { introVideo.pause(); } catch (e) { /* no-op */ } }
    window.clearTimeout(introTimer);
    scrollToNetwork();
    introFilm.classList.add("is-leaving");
    if (resolveIntro) { var done = resolveIntro; resolveIntro = null; done(true); }
    window.clearTimeout(introHideTimer);
    introHideTimer = window.setTimeout(function () {
      introFilm.hidden = true;
      introFilm.classList.remove("is-leaving");
      document.documentElement.classList.remove("intro-active");
      if (replayIntro) replayIntro.focus({ preventScroll: true });
    }, 760);
  }
  function maybePlayIntro(force) {
    if (!introFilm || !introVideo) return Promise.resolve(false);
    var pending = false;
    if (!force) {
      // 每次从序厅择笔出发，都让这份入场引子重新放一遍；普通回访则不再重放。
      pending = !!(window.InkJourney && window.InkJourney.consumeIntro && window.InkJourney.consumeIntro());
      if (!pending || reducedMotion || introDisabledByQuery()) return Promise.resolve(false);
    } else if (reducedMotion) {
      return Promise.resolve(false);
    }
    if (introActive) return introPromise;
    introActive = true;
    introFilm.hidden = false;
    introFilm.classList.remove("is-leaving");
    document.documentElement.classList.add("intro-active");
    if (introProgress) introProgress.style.width = "0%";
    setIntroSlideActive(-1);
    try { introVideo.currentTime = 0; } catch (e) { /* no-op */ }
    introVideo.playbackRate = 0.8;
    introPromise = new Promise(function (resolve) { resolveIntro = resolve; });
    window.cancelAnimationFrame(introRaf);
    introRaf = window.requestAnimationFrame(introTick);
    var playAttempt = introVideo.play();
    if (playAttempt && playAttempt.catch) {
      playAttempt.catch(function () {
        // 自动播放被浏览器拦截时，不让引子卡住整个页面
        if (introActive) window.setTimeout(finishIntro, 350);
      });
    }
    window.clearTimeout(introTimer);
    introTimer = window.setTimeout(function () { if (introActive) finishIntro(); }, 20000);
    window.setTimeout(function () { if (introActive && introSkip) introSkip.focus({ preventScroll: true }); }, 80);
    return introPromise;
  }
  function bindIntroEvents() {
    if (!introFilm || !introVideo) return;
    if (introSkip) introSkip.addEventListener("click", finishIntro);
    introVideo.addEventListener("ended", finishIntro);
    introVideo.addEventListener("error", finishIntro);
    introVideo.addEventListener("timeupdate", function () {
      if (!introProgress) return;
      var d = introVideo.duration;
      introProgress.style.width = (d && isFinite(d) ? Math.min(100, introVideo.currentTime / d * 100) : 0) + "%";
    });
    if (replayIntro) replayIntro.addEventListener("click", function () {
      if (reducedMotion) return;
      maybePlayIntro(true).then(function () { playNetworkEntrance(); });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && introActive) { event.preventDefault(); finishIntro(); }
    });
  }
  function playNetworkEntrance() {
    if (!nodeSel || reducedMotion) return;
    nodeSel.style("opacity", 0);
    nodeSel.select(".node__petal").each(function (d) {
      var petal = d3.select(this);
      var finalTransform = "rotate(" + d._rot + ") scale(" + petalScaleFn(d.degreeCentrality).toFixed(3) + ")";
      petal.attr("transform", "rotate(" + d._rot + ") scale(0)")
        .transition().delay(190 + d.id * 12).duration(760).ease(d3.easeBackOut.overshoot(1.12))
        .attr("transform", finalTransform);
    });
    nodeSel.transition().delay(function (d) { return 150 + d.id * 12; }).duration(470)
      .style("opacity", 1).on("end", function () { d3.select(this).style("opacity", null); });
    linkSel.style("opacity", 0).transition().delay(620).duration(950)
      .style("opacity", 1).on("end", function () { d3.select(this).style("opacity", null); });
    svgSel.selectAll("path.branch, path.branch-fine").each(function (d, i) {
      var path = d3.select(this);
      var len = this.getTotalLength ? this.getTotalLength() : 0;
      if (!len) return;
      path.attr("stroke-dasharray", len + " " + len).attr("stroke-dashoffset", len)
        .transition().delay(Math.min(520, i * 32)).duration(1100).ease(d3.easeCubicOut)
        .attr("stroke-dashoffset", 0)
        .on("end", function () { d3.select(this).attr("stroke-dasharray", null).attr("stroke-dashoffset", null); });
    });
    if (haloSel) haloSel.style("opacity", 0).transition().delay(100).duration(520)
      .style("opacity", 1).on("end", function () { d3.select(this).style("opacity", null); });
  }

  async function init() {
    installProvider();
    introFilm = document.getElementById("introFilm");
    introVideo = document.getElementById("introVideo");
    introProgress = document.getElementById("introProgress");
    introSkip = document.getElementById("introSkip");
    replayIntro = document.getElementById("replayIntro");
    introReel = document.getElementById("introReel");
    bindIntroEvents();
    var introTask = maybePlayIntro(false);
    if (!svgEl || !window.d3) { finishIntro(); return; }
    try {
      var docs = await loadData();
      render(docs[0], docs[1]);
      renderIntroReel();
      updateIntroReel();
      if (loading) loading.hidden = true;
      host.setAttribute("aria-busy", "false");
      Ink.observeReveal(document);
      await introTask;
      playNetworkEntrance();
    } catch (err) {
      console.error(err);
      finishIntro();
      if (loading) {
        loading.classList.add("is-error");
        loading.innerHTML = '<span class="loading-line">' + Ink.esc(Ink.t("common.error")) + '</span>';
        loading.hidden = false;
      }
      host.setAttribute("aria-busy", "false");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
