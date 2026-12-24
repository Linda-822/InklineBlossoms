/* 序厅：主视觉的镜头/择笔由 garden.js 负责；
   这里只保留全站旁白的口吻与「开始观展」入口，避免与新场景重复。 */
(function () {
  "use strict";

  var heroStart = document.getElementById("heroStart");

  function voice() {
    return {
      zh: "选定了，就落墨前行——先去看二十五位书家的梅谱。",
      en: "Chosen. Let the ink fall—let's go first to the atlas of twenty-five calligraphers."
    };
  }

  async function init() {
    await Ink.ready;
    Ink.setNarrationProvider(function (brush) {
      var v = voice();
      return { zh: "“" + brush.catchphraseZh + "” " + v.zh, en: "“" + brush.catchphraseEn + "” " + v.en };
    });
    if (heroStart) {
      heroStart.addEventListener("click", function (event) {
        if (window.InkGarden && window.InkGarden.open()) event.preventDefault();
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
