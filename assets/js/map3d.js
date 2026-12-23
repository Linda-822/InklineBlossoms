/* 梅谱花厅 · 轻量 3D：沿指针轻微透视，各层以不同深度错动。 */
(function () {
  "use strict";
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var fine = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)").matches : false;
  if ((reduce && reduce.matches) || !fine) return;

  function clamp(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
  function n(v) { return v.toFixed(2); }

  function init() {
    if (!document.body || document.body.getAttribute("data-page") !== "network") return;
    var host = document.getElementById("networkCanvas");
    var svg = document.getElementById("plumNetwork");
    if (!host || !svg) return;
    host.classList.add("is-plum-tilt");
    var raf = 0, nx = 0, ny = 0;

    function apply() {
      host.style.setProperty("--tilt-x", n(-ny * 1.15) + "deg");
      host.style.setProperty("--tilt-y", n(nx * 1.55) + "deg");
      // Different layers travel by different amounts, so the wings feel deeper
      // than the blossoms but the links still meet the blossoms.
      host.style.setProperty("--p1x", n(-nx * 1.7) + "px");
      host.style.setProperty("--p1y", n(-ny * 1.2) + "px");
      host.style.setProperty("--p2x", n(nx * 1.7) + "px");
      host.style.setProperty("--p2y", n(ny * 1.3) + "px");
      host.style.setProperty("--p3x", n(nx * 3.0) + "px");
      host.style.setProperty("--p3y", n(ny * 2.2) + "px");
    }

    host.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      // Do not move a blossom while the visitor is trying to hover or click it.
      if (e.target.closest && e.target.closest("g.node, .node__petal, .node__zero")) return;
      var r = host.getBoundingClientRect();
      nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1);
      ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1);
      if (!raf) raf = window.requestAnimationFrame(function () { raf = 0; apply(); });
    }, { passive: true });

    function reset() { nx = 0; ny = 0; apply(); }
    host.addEventListener("pointerleave", reset);
    host.addEventListener("pointercancel", reset);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
