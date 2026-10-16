/* Kafblindtest, mise en scène : platine (bras qui se pose), anneau de chrono, pastilles de manches,
   série de bonnes réponses, confettis et note de fin. Suit seulement les états du jeu. */
(() => {
  "use strict";

  const game = document.getElementById("hubBlindtestGame");
  if (!game) return;
  const $ = (selector) => game.querySelector(selector);
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");

  // Decor: tone arm and time ring on the turntable, round dots and a streak badge.
  const stage = $("#hubBlindtestStage");
  stage?.insertAdjacentHTML("beforebegin", `<div class="blind-deck" aria-hidden="true"><i class="blind-ring"></i><i class="blind-arm"><b></b></i></div>`);
  const deck = $(".blind-deck");
  if (deck && stage) deck.append(stage);
  $(".hub-blindtest-topline")?.insertAdjacentHTML("afterend", `<div class="blind-rounds" aria-hidden="true"></div><div class="blind-streak" aria-live="polite" hidden></div>`);
  const roundsRow = $(".blind-rounds");
  const streakBadge = $(".blind-streak");

  const progress = { total: 10, results: [], streak: 0, best: 0, lastRound: 0 };

  function roundInfo() {
    const match = String($("#hubBlindtestRound")?.textContent || "").match(/Manche\s+(\d+)\s*\/\s*(\d+)/i);
    return match ? { round: Number(match[1]), total: Number(match[2]) } : null;
  }

  function renderRounds() {
    if (!roundsRow) return;
    const info = roundInfo();
    if (info) progress.total = info.total;
    const current = info?.round || 0;
    const markup = Array.from({ length: progress.total }, (_, index) => {
      const result = progress.results[index];
      const state = result === true ? "is-good" : result === false ? "is-bad" : index + 1 === current && game.classList.contains("is-playing") ? "is-now" : "";
      return `<i class="${state}"></i>`;
    }).join("");
    // Only touch the DOM when something changed (the observer below watches this subtree).
    if (roundsRow.innerHTML !== markup) roundsRow.innerHTML = markup;
  }

  function renderStreak() {
    if (!streakBadge) return;
    streakBadge.hidden = progress.streak < 2;
    streakBadge.textContent = `🔥 ${progress.streak} d'affilée`;
    streakBadge.classList.remove("is-bump");
    void streakBadge.offsetWidth;
    if (progress.streak >= 2) streakBadge.classList.add("is-bump");
  }

  function confetti(count = 26) {
    if (reducedMotion()) return;
    const colors = ["#ff6a3d", "#ffd46a", "#7dffb0", "#8fd0ff", "#ff5c8a"];
    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement("i");
      piece.className = "blind-confetti";
      piece.style.setProperty("--x", `${Math.random() * 100}%`);
      piece.style.setProperty("--drift", `${(Math.random() - .5) * 160}px`);
      piece.style.setProperty("--spin", `${(Math.random() - .5) * 900}deg`);
      piece.style.setProperty("--delay", `${Math.random() * 300}ms`);
      piece.style.background = colors[index % colors.length];
      game.append(piece);
      setTimeout(() => piece.remove(), 2600);
    }
  }

  function grade(score, total) {
    const ratio = total ? score / total : 0;
    if (ratio >= .9) return { label: "Kafmaster", stars: 3 };
    if (ratio >= .6) return { label: "Oreille d'or", stars: 2 };
    if (ratio >= .3) return { label: "En rodage", stars: 1 };
    return { label: "Il faut réviser", stars: 0 };
  }

  let wasCorrect = false, wasWrong = false, wasPlaying = false;
  const ownNodes = (node) => node && (roundsRow?.contains(node) || streakBadge?.contains(node) || node.classList?.contains("blind-confetti"));
  new MutationObserver((mutations) => {
    if (mutations.every((mutation) => ownNodes(mutation.target) || [...mutation.addedNodes, ...mutation.removedNodes].every(ownNodes) && mutation.type === "childList")) return;
    const info = roundInfo();
    const roundText = String($("#hubBlindtestRound")?.textContent || "");
    // New game: the first round starts again (or the game was interrupted).
    if ((info?.round === 1 && progress.lastRound !== 1 && game.classList.contains("is-playing")) || /interrompue/i.test(roundText)) {
      progress.results = []; progress.streak = 0; progress.best = 0;
      if (game.classList.contains("is-finished")) game.classList.remove("is-finished");
      renderStreak();
    }
    if (info) progress.lastRound = info.round;
    const correct = game.classList.contains("is-correct");
    const wrong = game.classList.contains("is-wrong");
    if (info && correct && !wasCorrect) {
      progress.results[info.round - 1] = true;
      progress.streak += 1;
      progress.best = Math.max(progress.best, progress.streak);
      renderStreak();
      confetti(progress.streak >= 3 ? 40 : 22);
      haptic("success");
    }
    if (info && wrong && !wasWrong) {
      progress.results[info.round - 1] = false;
      progress.streak = 0;
      renderStreak();
      haptic("medium");
    }
    const playing = game.classList.contains("is-playing");
    if (playing && !wasPlaying) haptic("light");
    // End of game: big score with a grade.
    if (/terminée/i.test(roundText) && !game.classList.contains("is-finished")) {
      game.classList.add("is-finished");
      const [score, total] = String($("#hubBlindtestPrompt")?.textContent || "").split("/").map((part) => Number.parseInt(part, 10));
      const result = grade(score || 0, total || progress.total);
      game.dataset.grade = result.label;
      const feedback = $("#hubBlindtestFeedback");
      if (feedback) feedback.dataset.grade = result.label;
      game.style.setProperty("--blind-stars", `"${"★".repeat(result.stars)}${"☆".repeat(3 - result.stars)}"`);
      if (result.stars >= 2) confetti(60);
    }
    // Only touch the class when it changes: even a no-op remove() is reported to the observer (endless loop).
    if (!/terminée/i.test(roundText) && game.classList.contains("is-finished")) game.classList.remove("is-finished");
    wasCorrect = correct; wasWrong = wrong; wasPlaying = playing;
    renderRounds();
  }).observe(game, { attributes: true, attributeFilter: ["class"], subtree: true, childList: true, characterData: true });
  renderRounds();

  // Leaderboard: the podium gets medals.
  const board = document.getElementById("hubBlindtestLeaderboard");
  if (board) {
    const medal = () => board.querySelectorAll(":scope > article").forEach((row, index) => row.classList.toggle(`is-podium-${index + 1}`, index < 3));
    new MutationObserver(medal).observe(board, { childList: true });
    medal();
  }
})();
