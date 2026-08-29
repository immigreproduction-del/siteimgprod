(() => {
  "use strict";

  const VALUES = [0.01, 0.1, 0.5, 1, 5, 10, 25, 50, 75, 100, 250, 500, 750, 1000, 1500, 2500, 5000, 7500, 10000, 15000, 25000, 50000, 75000, 100000];
  const ROUNDS = [6, 5, 4, 3, 2, 1, 1, 1];
  const OFFER_RATIOS = [0.24, 0.34, 0.45, 0.57, 0.69, 0.8, 0.9];
  const STORAGE_KEY = "immigre-kafcase-beta-state-v1";
  const SOUND_KEY = "immigre-kafcase-sound";

  const $ = (selector) => document.querySelector(selector);
  const elements = {
    shell: $("#showShell"), lobby: $("#lobbyScreen"), selection: $("#selectionScreen"), game: $("#gameScreen"),
    start: $("#startButton"), rules: $("#rulesButton"), rulesStart: $("#rulesStartButton"), rulesModal: $("#rulesModal"),
    selectionGrid: $("#selectionGrid"), gameGrid: $("#gameCaseGrid"), values: $("#valueColumns"), playerCase: $("#playerCase"),
    round: $("#roundCounter"), toOpen: $("#boxesToOpen"), lastOffer: $("#lastOffer"), remainingValues: $("#remainingValueCount"), hostLine: $("#hostLine"),
    bankerModal: $("#bankerModal"), bankerOffer: $("#bankerOffer"), bankerLine: $("#bankerLine"), accept: $("#acceptOffer"), refuse: $("#refuseOffer"),
    revealModal: $("#revealModal"), revealNumber: $("#revealCaseNumber"), revealValue: $("#revealValue"), revealReaction: $("#revealReaction"),
    finishModal: $("#finishModal"), finishEyebrow: $("#finishEyebrow"), finishTitle: $("#finishTitle"), finishCaseNumber: $("#finishCaseNumber"), finishCaseValue: $("#finishCaseValue"), finishCopy: $("#finishCopy"), finishWinnings: $("#finishWinnings"),
    playAgain: $("#playAgainButton"), back: $("#backButton"), finishBack: $("#finishBackButton"), sound: $("#soundButton"), toast: $("#toast"),
  };

  let state = null;
  let audioContext = null;
  let toastTimer = 0;
  let revealTimer = 0;
  let soundEnabled = localStorage.getItem(SOUND_KEY) !== "off";

  function backUrl() {
    return new URLSearchParams(location.search).get("from") === "app" ? "/social-app/" : "/game";
  }

  function randomValues() {
    const values = [...VALUES];
    for (let index = values.length - 1; index > 0; index -= 1) {
      const random = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
      const target = Math.floor(random * (index + 1));
      [values[index], values[target]] = [values[target], values[index]];
    }
    return values;
  }

  function freshState() {
    return {
      version: 1,
      screen: "selection",
      assignments: randomValues(),
      ownCase: null,
      opened: [],
      roundIndex: 0,
      openedThisRound: 0,
      status: "selecting",
      currentOffer: 0,
      previousOffer: 0,
      offers: [],
      acceptedOffer: null,
      finished: false,
      createdAt: Date.now(),
    };
  }

  function validSavedState(candidate) {
    return candidate && candidate.version === 1 && Array.isArray(candidate.assignments) && candidate.assignments.length === 24
      && Array.isArray(candidate.opened) && Number.isInteger(candidate.roundIndex) && !candidate.finished;
  }

  function loadState() {
    try {
      const candidate = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return validSavedState(candidate) ? candidate : null;
    } catch {
      return null;
    }
  }

  function saveState() {
    if (!state || state.finished) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function formatValue(value) {
    if (value < 1) return `${value.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} K`;
    return `${Math.round(value).toLocaleString("fr-FR")} K`;
  }

  function caseLabel(number) {
    return String(number).padStart(2, "0");
  }

  function showScreen(name) {
    elements.shell.dataset.screen = name;
    elements.lobby.classList.toggle("is-active", name === "lobby");
    elements.selection.classList.toggle("is-active", name === "selection");
    elements.game.classList.toggle("is-active", name === "game");
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.hidden = false;
    toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 2800);
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") void audioContext.resume();
    return audioContext;
  }

  function tone(frequency, duration = 0.12, type = "sine", gainValue = 0.055, delay = 0) {
    const context = ensureAudio();
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, context.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(gainValue, context.currentTime + delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + delay);
    oscillator.stop(context.currentTime + delay + duration + 0.02);
  }

  function sound(kind) {
    if (!soundEnabled) return;
    if (kind === "select") { tone(420, .08, "triangle", .035); tone(630, .11, "triangle", .03, .07); }
    if (kind === "open") { tone(92, .18, "sawtooth", .045); tone(220, .16, "triangle", .025, .1); }
    if (kind === "phone") { [0, .28, .56].forEach((delay) => { tone(720, .1, "square", .025, delay); tone(920, .1, "square", .018, delay + .12); }); }
    if (kind === "accept") { tone(330, .16, "triangle", .035); tone(495, .2, "triangle", .04, .14); tone(660, .28, "triangle", .035, .3); }
    if (kind === "refuse") { tone(180, .14, "sawtooth", .03); tone(130, .2, "sawtooth", .025, .13); }
    if (kind === "finish") { tone(392, .18, "triangle", .035); tone(523, .2, "triangle", .04, .16); tone(784, .4, "triangle", .035, .34); }
  }

  function renderCaseButton(number, locationName) {
    const opened = state?.opened.includes(number);
    const own = state?.ownCase === number;
    const disabled = locationName === "selection" ? state?.status !== "selecting" : opened || own || state?.status !== "opening";
    return `<button class="case${opened ? " is-open" : ""}" type="button" data-case="${number}" ${disabled ? "disabled" : ""} aria-label="Boîte ${number}${opened ? ", ouverte" : ""}"><strong>${caseLabel(number)}</strong><small>${opened ? "OUVERTE" : "SCELLÉE"}</small></button>`;
  }

  function renderSelection() {
    elements.selectionGrid.innerHTML = Array.from({ length: 24 }, (_, index) => renderCaseButton(index + 1, "selection")).join("");
  }

  function renderValueBoard() {
    if (!state) return;
    const removedValues = new Set(state.opened.map((number) => state.assignments[number - 1]));
    elements.values.innerHTML = VALUES.map((value, index) => `<span class="value-chip${index >= 12 ? " high" : ""}${removedValues.has(value) ? " is-gone" : ""}">${formatValue(value)}</span>`).join("");
    elements.remainingValues.textContent = `${24 - state.opened.length} valeur${24 - state.opened.length > 1 ? "s" : ""}`;
  }

  function boxesRemainingThisRound() {
    return Math.max(0, ROUNDS[state.roundIndex] - state.openedThisRound);
  }

  function renderGame() {
    if (!state?.ownCase) return;
    elements.gameGrid.innerHTML = Array.from({ length: 24 }, (_, index) => index + 1)
      .filter((number) => number !== state.ownCase)
      .map((number) => renderCaseButton(number, "game"))
      .join("");
    elements.playerCase.querySelector("strong").textContent = caseLabel(state.ownCase);
    elements.round.textContent = `${Math.min(state.roundIndex + 1, ROUNDS.length)} / ${ROUNDS.length}`;
    const remaining = boxesRemainingThisRound();
    elements.toOpen.textContent = `${remaining} boîte${remaining > 1 ? "s" : ""}`;
    elements.lastOffer.textContent = state.previousOffer ? formatValue(state.previousOffer) : "—";
    renderValueBoard();
  }

  function hostSays(message) {
    elements.hostLine.textContent = message;
  }

  function selectOwnCase(number) {
    if (!state || state.status !== "selecting") return;
    state.ownCase = number;
    state.status = "opening";
    state.screen = "game";
    saveState();
    sound("select");
    showScreen("game");
    hostSays(`La boîte ${caseLabel(number)} est à toi. Il faut maintenant en ouvrir 6.`);
    renderGame();
  }

  function revealReaction(value) {
    const remaining = VALUES.filter((candidate) => !state.opened.some((number) => state.assignments[number - 1] === candidate));
    const highCut = [...remaining].sort((a, b) => a - b)[Math.floor(remaining.length * .68)] || 0;
    if (value >= highCut && value >= 1000) return "Aïe. Une grosse valeur quitte le plateau.";
    if (value <= 10) return "Très bon tirage : les grosses valeurs respirent encore.";
    return "Cette valeur est retirée de l'échelle des gains.";
  }

  function openCase(number) {
    if (!state || state.status !== "opening" || number === state.ownCase || state.opened.includes(number)) return;
    state.status = "revealing";
    renderGame();
    const button = elements.gameGrid.querySelector(`[data-case="${number}"]`);
    button?.classList.add("is-opening");
    sound("open");
    window.clearTimeout(revealTimer);
    revealTimer = window.setTimeout(() => {
      const value = state.assignments[number - 1];
      state.opened.push(number);
      state.openedThisRound += 1;
      elements.revealNumber.textContent = caseLabel(number);
      elements.revealValue.textContent = formatValue(value);
      elements.revealReaction.textContent = revealReaction(value);
      elements.revealModal.hidden = false;
      renderValueBoard();
      saveState();
      revealTimer = window.setTimeout(closeReveal, 1550);
    }, 520);
  }

  function closeReveal() {
    elements.revealModal.hidden = true;
    const otherCasesLeft = 23 - state.opened.length;
    if (otherCasesLeft <= 0) {
      finishWithOwnCase();
      return;
    }
    if (state.openedThisRound >= ROUNDS[state.roundIndex]) {
      showBankerOffer();
      return;
    }
    state.status = "opening";
    const remaining = boxesRemainingThisRound();
    hostSays(`Continue. Encore ${remaining} boîte${remaining > 1 ? "s" : ""} avant le banquier.`);
    saveState();
    renderGame();
  }

  function seededFactor() {
    const seed = state.assignments.reduce((sum, value, index) => sum + Math.round(value * 100) * (index + 3), 0) + state.roundIndex * 7919;
    return ((Math.sin(seed) + 1) / 2);
  }

  function roundOffer() {
    const unopened = Array.from({ length: 24 }, (_, index) => index + 1).filter((number) => !state.opened.includes(number));
    const values = unopened.map((number) => state.assignments[number - 1]);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const ratio = OFFER_RATIOS[Math.min(state.roundIndex, OFFER_RATIOS.length - 1)];
    const ownValue = state.assignments[state.ownCase - 1];
    const knowledgeAdjustment = Math.max(.92, Math.min(1.12, .98 + ((ownValue / Math.max(mean, 1)) - 1) * .035));
    const raw = mean * ratio * knowledgeAdjustment * (.92 + seededFactor() * .16);
    const magnitude = raw >= 10000 ? 1000 : raw >= 1000 ? 100 : raw >= 100 ? 10 : raw >= 10 ? 5 : 1;
    return Math.max(1, Math.round(raw / magnitude) * magnitude);
  }

  function bankerMessage(offer) {
    const highValues = VALUES.filter((value) => value >= 10000 && !state.opened.some((number) => state.assignments[number - 1] === value)).length;
    if (state.previousOffer && offer < state.previousOffer) return "Tu as fait tomber une grosse somme. Il revoit son offre à la baisse.";
    if (highValues >= 4) return "Les grosses sommes sont encore là. Il essaie de t'arrêter maintenant.";
    if (state.roundIndex >= 5) return "Il ne reste presque plus de boîtes. Cette décision peut être la dernière.";
    return "Il trouve cette somme très raisonnable. Évidemment, c'est le banquier qui le dit.";
  }

  function showBankerOffer() {
    state.status = "banker";
    state.currentOffer = roundOffer();
    state.offers.push(state.currentOffer);
    elements.bankerOffer.textContent = formatValue(state.currentOffer);
    elements.bankerLine.textContent = bankerMessage(state.currentOffer);
    elements.bankerModal.hidden = false;
    hostSays("Le téléphone sonne. Le banquier veut parler de ta boîte.");
    saveState();
    renderGame();
    sound("phone");
  }

  function acceptOffer() {
    if (state?.status !== "banker") return;
    state.acceptedOffer = state.currentOffer;
    state.finished = true;
    state.status = "finished";
    elements.bankerModal.hidden = true;
    sound("accept");
    finishGame("accepted");
  }

  function refuseOffer() {
    if (state?.status !== "banker") return;
    state.previousOffer = state.currentOffer;
    state.currentOffer = 0;
    state.roundIndex += 1;
    state.openedThisRound = 0;
    state.status = "opening";
    elements.bankerModal.hidden = true;
    sound("refuse");
    hostSays(`Offre refusée. Il faut maintenant ouvrir ${ROUNDS[state.roundIndex]} boîte${ROUNDS[state.roundIndex] > 1 ? "s" : ""}.`);
    saveState();
    renderGame();
  }

  function finishWithOwnCase() {
    state.finished = true;
    state.status = "finished";
    renderGame();
    finishGame("box");
  }

  function finishGame(reason) {
    const ownValue = state.assignments[state.ownCase - 1];
    const winnings = reason === "accepted" ? state.acceptedOffer : ownValue;
    elements.finishEyebrow.textContent = reason === "accepted" ? "OFFRE ACCEPTÉE" : "DERNIÈRE BOÎTE";
    elements.finishTitle.textContent = reason === "accepted" ? "Le banquier a racheté ta boîte." : "Ta boîte contenait...";
    elements.finishCaseNumber.textContent = caseLabel(state.ownCase);
    elements.finishCaseValue.textContent = formatValue(ownValue);
    elements.finishWinnings.textContent = formatValue(winnings);
    if (reason === "accepted" && winnings > ownValue) elements.finishCopy.textContent = "Très belle affaire : ton offre valait plus que le contenu de ta boîte.";
    else if (reason === "accepted") elements.finishCopy.textContent = "Le banquier remporte ce duel, mais tu repars avec une somme assurée.";
    else if (ownValue >= 10000) elements.finishCopy.textContent = "Tu as tenu jusqu'au bout, et ta boîte avait du répondant.";
    else elements.finishCopy.textContent = "Tu es allé jusqu'au bout. C'était bien ta boîte, pour le meilleur ou pour le pire.";
    saveState();
    elements.finishModal.hidden = false;
    sound("finish");
  }

  function startNewGame(forceNew = false) {
    ensureAudio();
    const saved = !forceNew && loadState();
    state = saved || freshState();
    if (state.ownCase) {
      state.status = state.status === "banker" ? "banker" : "opening";
      state.screen = "game";
      showScreen("game");
      hostSays("On reprend exactement là où tu t'étais arrêté.");
      renderGame();
      if (state.status === "banker") {
        elements.bankerOffer.textContent = formatValue(state.currentOffer);
        elements.bankerLine.textContent = bankerMessage(state.currentOffer);
        elements.bankerModal.hidden = false;
      }
    } else {
      showScreen("selection");
      renderSelection();
    }
    saveState();
  }

  function resetGame() {
    elements.finishModal.hidden = true;
    state = freshState();
    saveState();
    showScreen("selection");
    renderSelection();
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    localStorage.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
    elements.sound.textContent = soundEnabled ? "♪" : "×";
    elements.sound.setAttribute("aria-pressed", String(soundEnabled));
    elements.sound.setAttribute("aria-label", soundEnabled ? "Couper le son" : "Activer le son");
    elements.sound.title = soundEnabled ? "Couper le son" : "Activer le son";
    if (soundEnabled) sound("select");
  }

  function bindEvents() {
    elements.back.href = backUrl();
    elements.finishBack.href = backUrl();
    elements.start.addEventListener("click", () => startNewGame(false));
    elements.rules.addEventListener("click", () => { elements.rulesModal.hidden = false; });
    elements.rulesStart.addEventListener("click", () => { elements.rulesModal.hidden = true; startNewGame(false); });
    document.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", () => { elements.rulesModal.hidden = true; }));
    elements.selectionGrid.addEventListener("click", (event) => {
      const button = event.target.closest("[data-case]");
      if (button) selectOwnCase(Number(button.dataset.case));
    });
    elements.gameGrid.addEventListener("click", (event) => {
      const button = event.target.closest("[data-case]");
      if (button) openCase(Number(button.dataset.case));
    });
    elements.accept.addEventListener("click", acceptOffer);
    elements.refuse.addEventListener("click", refuseOffer);
    elements.playAgain.addEventListener("click", resetGame);
    elements.sound.addEventListener("click", toggleSound);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !elements.rulesModal.hidden) elements.rulesModal.hidden = true;
    });
  }

  function init() {
    bindEvents();
    elements.sound.textContent = soundEnabled ? "♪" : "×";
    const saved = loadState();
    if (saved) {
      elements.start.textContent = "Reprendre la partie";
      showToast("Une partie en cours a été retrouvée.");
    }
    showScreen("lobby");
  }

  init();
})();
