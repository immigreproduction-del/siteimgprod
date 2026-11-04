(() => {
  "use strict";

  const game = document.querySelector("#kqmGame");
  const fullscreenButton = document.querySelector("#kqwFullscreen");
  if (!game) return;

  function syncStageLabels() {
    const question = document.querySelector("#kqmQuestionCounter")?.textContent || "0 / 15";
    const difficulty = document.querySelector("#kqmDifficulty")?.textContent || "Prêt";
    const gain = document.querySelector("#kqmCurrentGain")?.textContent || "0 KP";
    const footerQuestion = document.querySelector("#kqwFooterQuestion");
    const footerDifficulty = document.querySelector("#kqwFooterDifficulty");
    const ladderGain = document.querySelector("#kqwLadderGain");
    if (footerQuestion) footerQuestion.textContent = question;
    if (footerDifficulty) footerDifficulty.textContent = difficulty.toUpperCase();
    if (ladderGain) {
      const amount = Number.parseInt(gain.replace(/\D/g, ""), 10) || 0;
      ladderGain.textContent = `${amount.toLocaleString("fr-FR")} KAFPOINT${amount > 1 ? "S" : ""}`;
    }
  }

  const observer = new MutationObserver(() => {
    syncStageLabels();
    lockStagePosition();
  });
  ["#kqmQuestionCounter", "#kqmDifficulty", "#kqmCurrentGain"].forEach((selector) => {
    const target = document.querySelector(selector);
    if (target) observer.observe(target, { childList: true, subtree: true, characterData: true });
  });
  observer.observe(game, { attributes: true, attributeFilter: ["data-screen", "data-phase"] });

  function lockStagePosition() {
    game.scrollTop = 0;
    game.scrollLeft = 0;
  }

  game.addEventListener("scroll", lockStagePosition, { passive: true });
  game.addEventListener("click", () => requestAnimationFrame(lockStagePosition));

  fullscreenButton?.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await game.requestFullscreen?.({ navigationUI: "hide" });
    } catch {}
  });

  document.addEventListener("fullscreenchange", () => {
    fullscreenButton?.setAttribute("aria-label", document.fullscreenElement ? "Quitter le plein écran" : "Afficher en plein écran");
    fullscreenButton?.classList.toggle("is-active", Boolean(document.fullscreenElement));
  });

  window.addEventListener("beforeunload", () => observer.disconnect());
  syncStageLabels();
  lockStagePosition();
})();
