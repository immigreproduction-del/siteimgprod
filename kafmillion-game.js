(() => {
  "use strict";

  const PUBLIC_ENABLED = false;
  const PRIVATE_TESTERS = new Set(["luigi", "louisdegigi"]);
  const GAIN_LADDER = [0, 1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 1000];
  const SAFETY_GAINS = new Set([20, 200]);
  const MILESTONES = {
    20: { name: "KAFDÉBUTANT" },
    200: { name: "KAFCONFIRMÉ" }
  };
  const PALIER_INFO = {
    1: { label: "PALIER 1", range: "1 → 20 KP" },
    2: { label: "PALIER 2", range: "40 → 200 KP" },
    3: { label: "PALIER 3", range: "300 → 1 000 KP" }
  };
  const CUES = {
    lastWord: "/assets/games/kafmillion-media/dernier-mot.mp3",
    correct: "/assets/games/kafmillion-media/reponse-bonne.mp3",
    lost: "/assets/games/kafmillion-media/reponse-perdue.mp3",
    newQuestion: "/assets/games/kafmillion-media/nouvelle-question.mp3",
    transition: "/assets/games/kafmillion-media/transition.mp3",
    audience: "/assets/games/kafmillion-media/vote-public.mp3",
    phone: "/assets/games/kafmillion-media/appel-ami.mp3",
    fifty: "/assets/games/kafmillion-media/fifty.mp3",
    abandon: "/assets/games/kafmillion-media/abandon.mp3",
    palier1: "/assets/games/kafmillion-media/palier-1.mp3",
    palier2: "/assets/games/kafmillion-media/palier-2.mp3",
    palier3: "/assets/games/kafmillion-media/palier-3.mp3"
  };
  const INTRO_THEMES = [1, 2, 3, 4, 5].map((index) => `/assets/games/kafmillion-media/theme-${index}.mp3`);
  const CUE_FALLBACK_MS = {
    lastWord: 2600,
    correct: 2400,
    lost: 2600,
    newQuestion: 1500,
    transition: 2500,
    audience: 17500,
    phone: 11000,
    fifty: 3000,
    abandon: 0,
  };
  const PHONE_MEMBERS = [
    { name: "Omegatron", image: "/assets/games/kafmillion-callers/omegatron.png" },
    { name: "Kieffer", image: "/assets/games/kafmillion-callers/kieffer.png" },
    { name: "Skyjames", image: "/assets/games/kafmillion-callers/skyjames.gif" },
    { name: "Kafkalino", image: "/assets/games/kafmillion-callers/kafkalino.png" },
    { name: "Stephane (FRC)", image: "/assets/games/kafmillion-callers/stephane-frc.png" }
  ];
  const LETTERS = ["A", "B", "C", "D"];
  const FALLBACK_QUESTIONS = [
    { difficulty: "Question d'échauffement", question: "Combien de lettres contient le mot « Kaf » ?", answers: ["2", "3", "4", "Ça dépend du café"], correct: 1 },
    { difficulty: "Question facile", question: "Quelle planète est surnommée la planète rouge ?", answers: ["Mars", "Vénus", "Jupiter", "Al Marj"], correct: 0 },
    { difficulty: "Question facile", question: "Dans un stream, que signifie généralement « AFK » ?", answers: ["À fond Kaf", "Absent du clavier", "Audio fortement compressé", "Aucune faute connue"], correct: 1 },
    { difficulty: "Question raisonnable", question: "Quel océan sépare principalement l'Europe de l'Amérique ?", answers: ["Pacifique", "Indien", "Atlantique", "La Manche"], correct: 2 },
    { difficulty: "Premier palier", question: "Si un titre dure 3 min 20 s, combien dure-t-il en secondes ?", answers: ["180", "190", "200", "220"], correct: 2 },
    { difficulty: "Question raisonnable", question: "Qui a écrit Les Misérables ?", answers: ["Victor Hugo", "Émile Zola", "Molière", "Kavinsky"], correct: 0 },
    { difficulty: "Question kommu", question: "Quel bouton relance normalement une lecture mise en pause ?", answers: ["Lecture", "Supprimer", "Panier", "Mentions légales"], correct: 0 },
    { difficulty: "Ça commence à chauffer", question: "Quelle est la capitale de l'Australie ?", answers: ["Sydney", "Melbourne", "Canberra", "Perth"], correct: 2 },
    { difficulty: "Question difficile", question: "Combien de mois possèdent au moins 28 jours ?", answers: ["1", "2", "6", "12"], correct: 3 },
    { difficulty: "Deuxième palier", question: "Quel élément chimique porte le symbole Fe ?", answers: ["Fluor", "Fer", "Francium", "Fermium"], correct: 1 },
    { difficulty: "Troisième palier", question: "En informatique, combien de bits composent généralement un octet ?", answers: ["4", "8", "10", "16"], correct: 1 },
    { difficulty: "Question très difficile", question: "Quel traité signé en 1957 institue la CEE ?", answers: ["Traité de Rome", "Traité de Paris", "Traité de Lisbonne", "Traité de Kaf"], correct: 0 },
    { difficulty: "Question très difficile", question: "Quel physicien a formulé le principe d'incertitude ?", answers: ["Bohr", "Heisenberg", "Feynman", "Dirac"], correct: 1 },
    { difficulty: "Question kaflégendaire", question: "Dans quelle couche de l'atmosphère se trouve principalement la couche d'ozone ?", answers: ["Troposphère", "Stratosphère", "Mésosphère", "Thermosphère"], correct: 1 },
    { difficulty: "Question finale", question: "Quelle proposition garantit à coup sûr de gagner 1 000 Kafpoints ici ?", answers: ["Répondre au hasard", "Faire confiance au faux public", "Attendre le GO officiel", "Appeler un ami indisponible"], correct: 2 }
  ];
  let QUESTIONS = [...FALLBACK_QUESTIONS];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = {
    betaAccess: false,
    questionIndex: 0,
    gain: 0,
    securedGain: 0,
    locked: false,
    used: { fifty: false, audience: false, phone: false },
    immersiveParent: null,
    immersiveNextSibling: null,
    timers: new Set(),
    experienceOpen: false,
    effectToken: 0,
    effectActive: false,
    backgroundCue: "",
    introThemeSource: "",
    previousIntroThemeSource: "",
    jokerBusy: false,
    jokerToken: 0,
    pendingAnswer: null,
    soundEnabled: true,
    abandonOpen: false,
    soundPromptOpen: false,
    removedAnswers: new Set(),
    phoneSuggestion: null,
    audienceValues: null,
  };

  const game = $("#kqmGame");
  const cuePlayer = new Audio();
  cuePlayer.preload = "auto";
  cuePlayer.volume = .9;
  const backgroundPlayer = new Audio();
  backgroundPlayer.preload = "auto";
  backgroundPlayer.loop = true;
  backgroundPlayer.volume = .4;
  const introThemePlayer = new Audio();
  introThemePlayer.preload = "auto";
  introThemePlayer.loop = true;
  introThemePlayer.volume = .68;
  if (!game) return;

  const normalizeIdentity = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const canPlay = () => PUBLIC_ENABLED || state.betaAccess;
  const questionGain = (index) => GAIN_LADDER[Math.min(index + 1, GAIN_LADDER.length - 1)];
  const questionTier = (index = state.questionIndex) => index < 5 ? 1 : index < 10 ? 2 : 3;
  const tierCue = (index = state.questionIndex) => `palier${questionTier(index)}`;
  const activeAnswerIndexes = () => [0, 1, 2, 3].filter((index) => !state.removedAnswers.has(index));
  const shuffle = (items) => {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[target]] = [copy[target], copy[index]];
    }
    return copy;
  };
  const pickTierQuestions = (items, count) => {
    const categories = new Map();
    items.forEach((item) => {
      const category = item.category || "autre";
      if (!categories.has(category)) categories.set(category, []);
      categories.get(category).push(item);
    });
    const selected = [];
    shuffle([...categories.values()]).forEach((group) => {
      if (selected.length < count && group.length) selected.push(shuffle(group)[0]);
    });
    if (selected.length < count) {
      const used = new Set(selected.map((item) => item.question));
      selected.push(...shuffle(items.filter((item) => !used.has(item.question))).slice(0, count - selected.length));
    }
    return shuffle(selected).slice(0, count);
  };
  const createSessionQuestions = () => {
    const bank = globalThis.ImmigreKafmillionQuestionBank?.tiers;
    if (!bank || ![1, 2, 3].every((tier) => Array.isArray(bank[tier]) && bank[tier].length >= 5)) return [...FALLBACK_QUESTIONS];
    return [1, 2, 3].flatMap((tier) => pickTierQuestions(bank[tier], 5));
  };
  const later = (callback, delay) => {
    const timer = window.setTimeout(() => { state.timers.delete(timer); callback(); }, delay);
    state.timers.add(timer);
    return timer;
  };

  function clearTimers() {
    state.timers.forEach((timer) => window.clearTimeout(timer));
    state.timers.clear();
  }

  function stopCue() {
    state.effectToken += 1;
    state.effectActive = false;
    cuePlayer.onended = null;
    cuePlayer.onerror = null;
    cuePlayer.pause();
    try { cuePlayer.currentTime = 0; } catch {}
  }

  function stopBackground(reset = false) {
    backgroundPlayer.pause();
    if (reset) {
      try { backgroundPlayer.currentTime = 0; } catch {}
      state.backgroundCue = "";
    }
  }

  function chooseIntroTheme() {
    const available = INTRO_THEMES.filter((source) => source !== state.previousIntroThemeSource);
    const pool = available.length ? available : INTRO_THEMES;
    state.introThemeSource = pool[Math.floor(Math.random() * pool.length)];
    state.previousIntroThemeSource = state.introThemeSource;
    introThemePlayer.src = state.introThemeSource;
    try { introThemePlayer.currentTime = 0; } catch {}
  }

  function playIntroTheme() {
    if (!state.introThemeSource) chooseIntroTheme();
    introThemePlayer.play().catch(() => { $("#kqmIntroPlay").hidden = false; });
  }

  function stopIntroTheme(reset = true) {
    introThemePlayer.pause();
    if (reset) {
      try { introThemePlayer.currentTime = 0; } catch {}
    }
  }

  function playBackground(index = state.questionIndex) {
    if (!state.experienceOpen || game.dataset.screen !== "question" || state.effectActive) return;
    const name = tierCue(index);
    const source = CUES[name];
    if (!source) return;
    if (state.backgroundCue !== name) {
      stopBackground(true);
      state.backgroundCue = name;
      backgroundPlayer.src = source;
    }
    backgroundPlayer.play().catch(() => {});
  }

  function stopAllAudio() {
    stopCue();
    stopBackground(true);
    stopIntroTheme();
  }

  function updateSoundControl() {
    const button = $("#kqmSoundToggle");
    if (!button) return;
    button.textContent = state.soundEnabled ? "🔊" : "🔇";
    button.setAttribute("aria-pressed", String(state.soundEnabled));
    button.setAttribute("aria-label", state.soundEnabled ? "Couper le son" : "Activer le son");
    button.title = state.soundEnabled ? "Couper le son" : "Activer le son";
    game.classList.toggle("is-muted", !state.soundEnabled);
  }

  function setSoundEnabled(enabled) {
    state.soundEnabled = Boolean(enabled);
    cuePlayer.muted = !state.soundEnabled;
    backgroundPlayer.muted = !state.soundEnabled;
    introThemePlayer.muted = !state.soundEnabled;
    updateSoundControl();
  }

  function playEffect(name, { volume = .9, resumeBackground = false, onEnded = null } = {}) {
    const source = CUES[name];
    if (!source) {
      if (resumeBackground) playBackground();
      onEnded?.();
      return;
    }
    stopCue();
    stopBackground();
    const token = state.effectToken;
    state.effectActive = true;
    let settled = false;
    cuePlayer.src = source;
    cuePlayer.volume = volume;
    const finishEffect = () => {
      if (settled || token !== state.effectToken) return;
      settled = true;
      cuePlayer.onended = null;
      cuePlayer.onerror = null;
      state.effectActive = false;
      if (resumeBackground) playBackground();
      onEnded?.();
    };
    cuePlayer.onended = finishEffect;
    cuePlayer.onerror = finishEffect;
    cuePlayer.play().catch(() => later(finishEffect, CUE_FALLBACK_MS[name] ?? 800));
  }

  function applyAccess(user) {
    const identities = [user?.username, user?.displayName].map(normalizeIdentity);
    state.betaAccess = identities.some((identity) => PRIVATE_TESTERS.has(identity));
    const allowed = canPlay();
    game.classList.toggle("is-locked", !allowed);
    $("#kqmStart").disabled = !allowed;
    $("#kqmStart").innerHTML = allowed ? "<span>▶</span> JOUER" : "<span>▶</span> Bientôt disponible";
    $$('[data-kqm-entry]').forEach((entry) => {
      entry.disabled = !allowed;
      entry.setAttribute("aria-disabled", String(!allowed));
      const inMoreMenu = Boolean(entry.closest(".hub-more-grid"));
      const isHomeTeaser = entry.classList.contains("hub-kqm-teaser");
      entry.classList.toggle(inMoreMenu ? "hub-more-standby" : isHomeTeaser ? "hub-kqm-teaser-locked" : "hub-community-game-locked", !allowed);
      if (allowed) entry.dataset.appView = "kafmillion";
      else delete entry.dataset.appView;
      const label = $("small", entry);
      if (label) label.textContent = allowed ? "Bêta privée · Luigi" : "Bientôt disponible";
    });
  }

  function setupAnnouncement() {
    const popup = $("#kqmAnnouncement");
    if (!popup || localStorage.getItem("immigre-kafmillion-announcement-v1") === "1") return;
    const close = () => {
      localStorage.setItem("immigre-kafmillion-announcement-v1", "1");
      popup.hidden = true;
      document.body.classList.remove("kqm-announcement-open");
    };
    $("#kqmAnnouncementClose")?.addEventListener("click", close);
    $("#kqmAnnouncementBackdrop")?.addEventListener("click", close);
    const show = () => {
      const blockingPopup = ["#hubUpgrade", "#hubNativeUpdate", "#appIntroWelcome", "#appDailyVote", "#appInstallGuide"].some((selector) => {
        const element = $(selector);
        return element && !element.hidden;
      });
      if (blockingPopup) return later(show, 1200);
      popup.hidden = false;
      document.body.classList.add("kqm-announcement-open");
    };
    later(show, 1200);
  }

  function setMood(mood, line) {
    game.dataset.mood = mood;
    if (line) $("#kqmPresenterLine").textContent = line;
  }

  function showJokerOverlay(kicker, message, image = null) {
    const overlay = $("#kqmJokerSequence");
    if (!overlay) return;
    $("#kqmJokerSequenceKicker").textContent = kicker;
    $("#kqmJokerSequenceMessage").textContent = message;
    const visual = $("#kqmJokerSequenceImage");
    if (visual) {
      visual.hidden = !image;
      visual.src = image?.src || "";
      visual.alt = image?.alt || "";
    }
    overlay.hidden = false;
  }

  function hideJokerOverlay() {
    const overlay = $("#kqmJokerSequence");
    if (overlay) overlay.hidden = true;
    const visual = $("#kqmJokerSequenceImage");
    if (visual) {
      visual.hidden = true;
      visual.src = "";
      visual.alt = "";
    }
  }

  function hideAnswerConfirmation() {
    const confirmation = $("#kqmAnswerConfirmation");
    if (confirmation) confirmation.hidden = true;
  }

  function clearPendingAnswer() {
    state.pendingAnswer = null;
    hideAnswerConfirmation();
  }

  function hideAbandonConfirmation() {
    state.abandonOpen = false;
    const confirmation = $("#kqmAbandonConfirmation");
    if (confirmation) confirmation.hidden = true;
  }

  function updateAbandonControl() {
    const gain = Math.max(0, Number(state.gain || 0));
    const button = $("#kqmQuit");
    const gainLabel = $("#kqmQuitGain");
    const confirmationGain = $("#kqmAbandonGain");
    if (gainLabel) gainLabel.textContent = `${gain.toLocaleString("fr-FR")} Kafpoint${gain > 1 ? "s" : ""}`;
    if (confirmationGain) confirmationGain.textContent = `${gain.toLocaleString("fr-FR")} Kafpoint${gain > 1 ? "s" : ""}`;
    if (button) button.setAttribute("aria-label", `Abandonner et repartir avec ${gain} Kafpoints`);
  }

  function showScreen(name) {
    game.dataset.screen = name;
    $("#kqmIntro").hidden = name !== "intro";
    $("#kqmWelcomeScreen").hidden = name !== "menu";
    $("#kqmQuestionScreen").hidden = name !== "question";
    $("#kqmFinishScreen").hidden = name !== "finish";
  }

  function showSoundPrompt() {
    const prompt = $("#kqmSoundPrompt");
    if (!prompt) return;
    state.soundPromptOpen = true;
    prompt.hidden = false;
    document.body.classList.add("kqm-sound-prompt-open");
  }

  function hideSoundPrompt() {
    const prompt = $("#kqmSoundPrompt");
    state.soundPromptOpen = false;
    if (prompt) prompt.hidden = true;
    document.body.classList.remove("kqm-sound-prompt-open");
  }

  function renderLadder() {
    const currentGain = questionGain(state.questionIndex);
    $("#kqmLadder").innerHTML = GAIN_LADDER.map((gain, index) => ({ gain, index })).reverse().map(({ gain, index }) => {
      const classes = [SAFETY_GAINS.has(gain) ? "is-safe" : "", gain === currentGain && game.dataset.screen === "question" ? "is-current" : "", gain < currentGain ? "is-passed" : ""].filter(Boolean).join(" ");
      return `<li class="${classes}"><span>${index || "—"}</span><strong>${gain.toLocaleString("fr-FR")} KP</strong></li>`;
    }).join("");
  }

  function resetJokers() {
    state.jokerBusy = false;
    state.used = { fifty: false, audience: false, phone: false };
    ["#kqmFifty", "#kqmAudienceButton", "#kqmPhone"].forEach((selector) => {
      $(selector).classList.remove("is-used");
      $(selector).disabled = false;
    });
  }

  function renderQuestion() {
    const item = QUESTIONS[state.questionIndex];
    document.activeElement?.blur?.();
    clearPendingAnswer();
    hideAbandonConfirmation();
    state.removedAnswers = new Set();
    state.phoneSuggestion = null;
    state.audienceValues = null;
    state.locked = true;
    state.jokerBusy = false;
    game.classList.remove("is-correct", "is-wrong", "is-suspense", "is-transitioning");
    $("#kqmQuestionCounter").textContent = `${state.questionIndex + 1} / ${QUESTIONS.length}`;
    $("#kqmDifficulty").textContent = item.difficulty;
    const tier = PALIER_INFO[questionTier()];
    $("#kqmCurrentPalier").textContent = `${tier.label} · ${tier.range}`;
    $("#kqmCurrentGain").textContent = `${questionGain(state.questionIndex).toLocaleString("fr-FR")} KP`;
    updateAbandonControl();
    $("#kqmQuestionText").textContent = item.question;
    $("#kqmAudience").hidden = true;
    $("#kqmFriendHint").hidden = true;
    hideJokerOverlay();
    const answers = $("#kqmAnswers");
    answers.classList.add("is-entering");
    answers.innerHTML = item.answers.map((answer, index) => `<button class="kqm-answer" style="--answer-delay:${index * 80}ms" type="button" data-answer="${index}"><b>${LETTERS[index]}</b><span>${answer}</span></button>`).join("");
    setMood(questionTier() === 1 ? "easy" : questionTier() === 2 ? "neutral" : "hard", questionTier() === 1 ? "On commence doucement. Enfin, normalement." : questionTier() === 2 ? "Réfléchis bien. Je lis la réponse sur ma feuille." : "Là, même le présentateur commence à transpirer.");
    renderLadder();
    game.classList.add("is-transitioning");
    requestAnimationFrame(() => requestAnimationFrame(() => game.classList.remove("is-transitioning")));
    playEffect("newQuestion", {
      volume: .9,
      resumeBackground: true,
      onEnded: () => {
        answers.classList.remove("is-entering");
        state.locked = false;
      }
    });
  }

  function securedGainAfterFailure() {
    return [...SAFETY_GAINS].filter((gain) => gain <= state.gain).sort((a, b) => b - a)[0] || 0;
  }

  function finish(reason, gain) {
    clearTimers();
    stopAllAudio();
    hideJokerOverlay();
    clearPendingAnswer();
    hideAbandonConfirmation();
    state.jokerBusy = false;
    state.locked = true;
    showScreen("finish");
    $("#kqmFinishTitle").textContent = `Tu repars avec ${gain.toLocaleString("fr-FR")} KP`;
    $("#kqmFinishCopy").textContent = reason;
    $("#kqmQuestionCounter").textContent = "FIN";
    setMood(gain >= 500 ? "correct" : gain > 0 ? "neutral" : "wrong", gain >= 500 ? "C'est une performance kaflégendaire." : gain > 0 ? "Tu repars avec quelque chose. C'est déjà beau." : "Le silence du plateau est assez impressionnant.");
    renderLadder();
  }

  function advanceAfterCorrect() {
    state.questionIndex += 1;
    if (state.questionIndex >= QUESTIONS.length) finish("Tu as franchi toute la pyramide des gains.", 1000);
    else renderQuestion();
  }

  function showMilestone(gain) {
    const milestone = MILESTONES[gain];
    if (!milestone) return advanceAfterCorrect();
    const overlay = $("#kqmMilestone");
    $("#kqmMilestoneGain").textContent = `${gain.toLocaleString("fr-FR")} KP`;
    $("#kqmMilestoneName").textContent = milestone.name;
    overlay.hidden = false;
    playEffect("transition", { volume: .92, onEnded: () => {
      overlay.classList.add("is-leaving");
      later(() => {
        overlay.hidden = true;
        overlay.classList.remove("is-leaving");
        advanceAfterCorrect();
      }, 420);
    } });
  }

  function revealAnswer(index, item, buttons, selected) {
    document.activeElement?.blur?.();
    buttons[item.correct]?.classList.add("is-correct");
    if (index !== item.correct) selected.classList.add("is-wrong");
    game.classList.remove("is-suspense");
    if (index === item.correct) {
      state.gain = questionGain(state.questionIndex);
      if (SAFETY_GAINS.has(state.gain)) state.securedGain = state.gain;
      setMood("correct", "Bonne réponse. La kommu peut respirer.");
      game.classList.add("is-correct");
      playEffect("correct", { volume: .94, onEnded: () => showMilestone(state.gain) });
    } else {
      setMood("wrong", "Mauvaise réponse. La feuille ne ment jamais.");
      game.classList.add("is-wrong");
      playEffect("lost", {
        volume: .95,
        onEnded: () => finish("Une mauvaise réponse te ramène à ton dernier palier.", securedGainAfterFailure())
      });
    }
  }

  function chooseAnswer(index) {
    if (!canPlay() || state.locked || state.jokerBusy) return;
    const item = QUESTIONS[state.questionIndex];
    const buttons = $$(".kqm-answer", $("#kqmAnswers"));
    const selected = buttons[index];
    if (!selected || selected.classList.contains("is-removed")) return;
    state.locked = true;
    selected.classList.add("is-selected");
    if (questionTier() === 1) {
      stopBackground();
      revealAnswer(index, item, buttons, selected);
      return;
    }
    state.pendingAnswer = index;
    $("#kqmAnswerConfirmationChoice").textContent = `${LETTERS[index]} · ${item.answers[index]}`;
    $("#kqmAnswerConfirmation").hidden = false;
    setMood("suspense", "Le choix est posé. Il reste encore une seconde pour réfléchir.");
  }

  function confirmPendingAnswer() {
    if (state.pendingAnswer === null || game.dataset.screen !== "question") return;
    const index = state.pendingAnswer;
    const item = QUESTIONS[state.questionIndex];
    const buttons = $$(".kqm-answer", $("#kqmAnswers"));
    const selected = buttons[index];
    clearPendingAnswer();
    if (!selected) {
      state.locked = false;
      return;
    }
    setMood("suspense", "C'est votre dernière kafouille.");
    game.classList.add("is-suspense");
    stopBackground();
    playEffect("lastWord", { volume: .9, onEnded: () => revealAnswer(index, item, buttons, selected) });
  }

  function changePendingAnswer() {
    if (state.pendingAnswer === null) return;
    $(`.kqm-answer[data-answer="${state.pendingAnswer}"]`)?.classList.remove("is-selected");
    clearPendingAnswer();
    state.locked = false;
    setMood(questionTier() === 2 ? "neutral" : "hard", "Prends le temps de choisir. La pyramide ne bouge pas.");
  }

  function useFifty() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.fifty || game.dataset.screen !== "question") return;
    const correct = QUESTIONS[state.questionIndex].correct;
    const wrong = activeAnswerIndexes().filter((index) => index !== correct);
    const protectedSuggestion = wrong.includes(state.phoneSuggestion) ? state.phoneSuggestion : null;
    const removableFirst = shuffle(wrong.filter((index) => index !== protectedSuggestion));
    const fallback = protectedSuggestion === null ? [] : [protectedSuggestion];
    const removed = [...removableFirst, ...fallback].slice(0, Math.min(2, wrong.length));
    state.used.fifty = true;
    state.jokerBusy = true;
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmFifty").classList.add("is-used");
    $("#kqmFifty").disabled = true;
    showJokerOverlay("50:50", "Ordinateur, nous allons retirer deux mauvaises réponses");
    setMood("neutral", "L'ordinateur analyse les quatre propositions.");
    later(() => {
      if (jokerToken !== state.jokerToken) return;
      hideJokerOverlay();
      removed.forEach((index) => {
        state.removedAnswers.add(index);
        $(`.kqm-answer[data-answer="${index}"]`)?.classList.add("is-removed");
      });
      if (state.audienceValues) {
        const active = activeAnswerIndexes();
        state.audienceValues = audiencePercentages(correct, active);
        renderAudienceChart(state.audienceValues, active);
      }
      playEffect("fifty", { volume: .92, resumeBackground: true, onEnded: () => {
        if (jokerToken !== state.jokerToken) return;
        state.jokerToken += 1;
        state.jokerBusy = false;
        state.locked = false;
        setMood("neutral", "Deux mauvaises réponses ont disparu.");
      } });
    }, 3500);
  }

  function audiencePercentages(correct, activeIndexes) {
    const tier = questionTier();
    const profiles = {
      1: [86, 82, 78, 84, 76],
      2: [66, 61, 57, 63, 59],
      3: [49, 44, 38, 42, 34]
    };
    const active = activeIndexes.length ? activeIndexes : [0, 1, 2, 3];
    const correctIsActive = active.includes(correct);
    let correctShare = correctIsActive ? profiles[tier][state.questionIndex % profiles[tier].length] : 0;
    if (active.length === 2 && correctIsActive) correctShare = tier === 1 ? 91 : tier === 2 ? 72 : 57;
    if (active.length === 1 && correctIsActive) correctShare = 100;
    if (state.phoneSuggestion === correct && correctIsActive && active.length > 1) correctShare = Math.min(97, correctShare + (tier === 1 ? 3 : 5));
    const values = [0, 0, 0, 0];
    values[correct] = correctShare;
    const wrong = active.filter((index) => index !== correct);
    const remainder = 100 - correctShare;
    const weights = wrong.map((index, position) => 2 + ((state.questionIndex + index * 3 + position) % 5) + (state.phoneSuggestion === index ? 5 : 0));
    const weightTotal = weights.reduce((sum, value) => sum + value, 0) || 1;
    let assigned = 0;
    wrong.forEach((index, position) => {
      const value = position === wrong.length - 1 ? remainder - assigned : Math.round(remainder * weights[position] / weightTotal);
      values[index] = value;
      assigned += value;
    });
    return values;
  }

  function renderAudienceChart(values, activeIndexes, pending = false) {
    const chart = $("#kqmAudience");
    chart.classList.toggle("is-pending", pending);
    chart.innerHTML = values.map((value, index) => `<div class="${activeIndexes.includes(index) ? "" : "is-eliminated"}"><i style="height:${pending ? 5 : value}%"></i><b>${activeIndexes.includes(index) ? pending ? "…" : `${value}%` : "0%"}</b><span>${LETTERS[index]}</span></div>`).join("");
    chart.hidden = false;
  }

  function useAudience() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.audience || game.dataset.screen !== "question") return;
    const activeIndexes = activeAnswerIndexes();
    const values = audiencePercentages(QUESTIONS[state.questionIndex].correct, activeIndexes);
    state.audienceValues = values;
    state.used.audience = true;
    state.jokerBusy = true;
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmAudienceButton").classList.add("is-used");
    $("#kqmAudienceButton").disabled = true;
    $("#kqmAudience").hidden = true;
    setMood("neutral", "La commu des bobots est consultée.");
    let resultsShown = false;
    const showResults = () => {
      if (resultsShown || jokerToken !== state.jokerToken) return;
      resultsShown = true;
      hideJokerOverlay();
      renderAudienceChart(values, activeIndexes);
      setMood("neutral", "Le public a voté. À toi de lire le plateau.");
    };
    const finishAudience = () => {
      if (jokerToken !== state.jokerToken) return;
      showResults();
      state.jokerToken += 1;
      state.jokerBusy = false;
      state.locked = false;
      playBackground();
    };
    playEffect("audience", { volume: .88, onEnded: finishAudience });
    const scheduleResults = () => {
      if (jokerToken !== state.jokerToken) return;
      const duration = Number(cuePlayer.duration);
      const revealAt = Number.isFinite(duration) && duration > 2 ? Math.max(5000, (duration - 2) * 1000) : 15500;
      later(showResults, revealAt);
    };
    if (cuePlayer.readyState >= 1) scheduleResults();
    else cuePlayer.addEventListener("loadedmetadata", scheduleResults, { once: true });
    later(() => { if (jokerToken === state.jokerToken) showJokerOverlay("VOTE DU PUBLIC", "Nous allons demander à la commu des bobots"); }, 1000);
    later(() => {
      if (jokerToken !== state.jokerToken) return;
      hideJokerOverlay();
      renderAudienceChart([0, 0, 0, 0], activeIndexes, true);
    }, 5000);
  }

  function choosePhoneSuggestion(item, activeIndexes) {
    const tier = questionTier();
    const baseAccuracy = { 1: 1, 2: .82, 3: .58 }[tier];
    const reducedBonus = activeIndexes.length === 2 ? (tier === 2 ? .11 : tier === 3 ? .14 : 0) : 0;
    const publicTop = state.audienceValues
      ? activeIndexes.reduce((best, index) => state.audienceValues[index] > state.audienceValues[best] ? index : best, activeIndexes[0])
      : null;
    const publicBonus = publicTop === item.correct ? .04 : publicTop === null ? 0 : -.03;
    const accuracy = Math.max(.35, Math.min(1, baseAccuracy + reducedBonus + publicBonus));
    if (activeIndexes.includes(item.correct) && Math.random() < accuracy) return { index: item.correct, confidence: accuracy };
    const wrong = activeIndexes.filter((index) => index !== item.correct);
    if (!wrong.length) return { index: item.correct, confidence: 1 };
    if (state.audienceValues) {
      const weightedWrong = [...wrong].sort((left, right) => state.audienceValues[right] - state.audienceValues[left]);
      return { index: weightedWrong[0], confidence: accuracy };
    }
    return { index: wrong[Math.floor(Math.random() * wrong.length)], confidence: accuracy };
  }

  function phoneAnswerLine(item, suggestion, confidence) {
    const confidentLines = [
      `Pour moi, c'est ${LETTERS[suggestion]}. Je le sens vraiment bien.`,
      `J'ai déjà vu passer ça : je partirais sur ${LETTERS[suggestion]}.`,
      `Sans trop hésiter, je verrouillerais ${LETTERS[suggestion]}.`,
      `La réponse ${LETTERS[suggestion]} me paraît vraiment solide.`,
      `Je joue ma réputation dans la kommu sur ${LETTERS[suggestion]}.`,
    ];
    const uncertainLines = [
      `J'hésite franchement, mais mon instinct me pousse vers ${LETTERS[suggestion]}.`,
      `C'est très chaud… je tenterais ${LETTERS[suggestion]}.`,
      `Je n'ai pas la certitude, mais je dirais ${LETTERS[suggestion]}.`,
      `Ne m'en veux pas si ça tourne mal : je pars sur ${LETTERS[suggestion]}.`,
      `Après réflexion, je choisirais quand même ${LETTERS[suggestion]}.`,
    ];
    const pool = confidence >= .75 ? confidentLines : uncertainLines;
    const line = pool[Math.floor(Math.random() * pool.length)];
    return `${line} (${item.answers[suggestion]})`;
  }

  function usePhone() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.phone || game.dataset.screen !== "question") return;
    const item = QUESTIONS[state.questionIndex];
    const activeIndexes = activeAnswerIndexes();
    const phoneChoice = choosePhoneSuggestion(item, activeIndexes);
    const suggestion = phoneChoice.index;
    const member = PHONE_MEMBERS[Math.floor(Math.random() * PHONE_MEMBERS.length)];
    state.phoneSuggestion = suggestion;
    state.used.phone = true;
    state.jokerBusy = true;
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmPhone").classList.add("is-used");
    $("#kqmPhone").disabled = true;
    setMood("neutral", "La ligne sonne. Ton ami essaie de ne pas paniquer.");
    playEffect("phone", { volume: .9 });
    later(() => { if (jokerToken === state.jokerToken) showJokerOverlay("COUP DE FIL À UN AMI", "Nous allons appeler un membre de la kommu"); }, 1000);
    later(() => {
      if (jokerToken === state.jokerToken) showJokerOverlay("CONNEXION EN COURS", `Connexion avec ${member.name}…`, { src: member.image, alt: member.name });
    }, 6000);
    later(() => {
      if (jokerToken !== state.jokerToken) return;
      state.jokerToken += 1;
      stopCue();
      hideJokerOverlay();
      const hint = $("#kqmFriendHint");
      hint.innerHTML = `<img src="${member.image}" alt="" /><small>${member.name.toUpperCase()} AU TÉLÉPHONE</small><strong>« ${phoneAnswerLine(item, suggestion, phoneChoice.confidence)} »</strong>`;
      hint.hidden = false;
      state.jokerBusy = false;
      state.locked = false;
      playBackground();
    }, 11000);
  }

  function openRules() { $("#kqmRules").hidden = false; }
  function closeRules() { $("#kqmRules").hidden = true; }

  async function enterImmersive() {
    if (!canPlay() || game.classList.contains("is-immersive")) return;
    window.ImmigreHub?.pause?.();
    state.immersiveParent = game.parentNode;
    state.immersiveNextSibling = game.nextSibling;
    document.body.appendChild(game);
    game.classList.add("is-immersive");
    document.body.classList.add("kqm-immersive");
    try { if (!document.fullscreenElement && game.requestFullscreen) await game.requestFullscreen({ navigationUI: "hide" }); } catch {}
  }

  async function exitImmersive() {
    clearTimers();
    stopAllAudio();
    hideSoundPrompt();
    state.jokerToken += 1;
    state.jokerBusy = false;
    hideJokerOverlay();
    clearPendingAnswer();
    hideAbandonConfirmation();
    const intro = $("#kqmIntroVideo");
    intro.pause();
    state.experienceOpen = false;
    closeRules();
    game.classList.remove("is-immersive");
    document.body.classList.remove("kqm-immersive");
    if (document.fullscreenElement === game && document.exitFullscreen) { try { await document.exitFullscreen(); } catch {} }
    const parent = state.immersiveParent;
    if (parent) {
      if (state.immersiveNextSibling?.parentNode === parent) parent.insertBefore(game, state.immersiveNextSibling);
      else parent.appendChild(game);
    }
    resetToMenu();
  }

  function showMenu() {
    stopCue();
    stopBackground(true);
    const intro = $("#kqmIntroVideo");
    intro.pause();
    showScreen("menu");
    if (state.experienceOpen) playIntroTheme();
    $("#kqmQuestionCounter").textContent = "0 / 15";
    setMood("neutral", "Le plateau est prêt. À toi de jouer.");
    renderLadder();
  }

  function attemptIntroPlayback() {
    const video = $("#kqmIntroVideo");
    video.currentTime = 0;
    video.volume = 0;
    video.muted = true;
    $("#kqmIntroPlay").hidden = true;
    playIntroTheme();
    video.play().catch(() => { $("#kqmIntroPlay").hidden = false; });
  }

  function beginIntro(withSound) {
    hideSoundPrompt();
    state.experienceOpen = true;
    setSoundEnabled(withSound);
    chooseIntroTheme();
    enterImmersive();
    showScreen("intro");
    attemptIntroPlayback();
  }

  function launchExperience() {
    if (!canPlay() || state.experienceOpen || state.soundPromptOpen) return;
    clearTimers();
    stopAllAudio();
    showSoundPrompt();
  }

  function startGame() {
    if (!canPlay()) return;
    if (!state.experienceOpen) {
      launchExperience();
      return;
    }
    clearTimers();
    stopAllAudio();
    QUESTIONS = createSessionQuestions();
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    resetJokers();
    showScreen("question");
    enterImmersive();
    renderQuestion();
  }

  function resetToMenu() {
    clearTimers();
    stopAllAudio();
    state.jokerToken += 1;
    state.jokerBusy = false;
    hideJokerOverlay();
    clearPendingAnswer();
    hideAbandonConfirmation();
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    updateAbandonControl();
    showMenu();
  }

  function abandonGame() {
    if (!canPlay() || state.locked || state.jokerBusy || game.dataset.screen !== "question") return;
    clearPendingAnswer();
    state.abandonOpen = true;
    updateAbandonControl();
    $("#kqmAbandonConfirmation").hidden = false;
    setMood("suspense", "C'est votre dernière kafouille ?");
  }

  function cancelAbandon() {
    hideAbandonConfirmation();
    setMood(questionTier() === 1 ? "easy" : questionTier() === 2 ? "neutral" : "hard", "La partie continue. La pyramide t'attend.");
  }

  function confirmAbandon() {
    if (!state.abandonOpen || game.dataset.screen !== "question") return;
    const secured = state.gain;
    hideAbandonConfirmation();
    finish("Tu as préféré repartir avec tes gains actuels.", secured);
    playEffect("abandon", { volume: .94 });
  }

  $("#kqmAnswers").addEventListener("click", (event) => {
    const answer = event.target.closest("[data-answer]");
    if (answer) chooseAnswer(Number(answer.dataset.answer));
  });
  $("#kqmAnswerConfirm").addEventListener("click", confirmPendingAnswer);
  $("#kqmAnswerChange").addEventListener("click", changePendingAnswer);
  $("#kqmStart").addEventListener("click", startGame);
  $("#kqmRestart").addEventListener("click", resetToMenu);
  $("#kqmFifty").addEventListener("click", useFifty);
  $("#kqmAudienceButton").addEventListener("click", useAudience);
  $("#kqmPhone").addEventListener("click", usePhone);
  $("#kqmQuit").addEventListener("click", abandonGame);
  $("#kqmAbandonCancel").addEventListener("click", cancelAbandon);
  $("#kqmAbandonConfirm").addEventListener("click", confirmAbandon);
  $("#kqmSoundOn").addEventListener("click", () => beginIntro(true));
  $("#kqmSoundOff").addEventListener("click", () => beginIntro(false));
  $("#kqmSoundPromptClose").addEventListener("click", hideSoundPrompt);
  $("#kqmSoundToggle").addEventListener("click", () => setSoundEnabled(!state.soundEnabled));
  $("#kqmExit").addEventListener("click", () => {
    exitImmersive().then(() => document.querySelector('[data-app-view="home"]')?.click());
  });
  $("#kqmRulesOpen").addEventListener("click", openRules);
  $("#kqmRulesClose").addEventListener("click", closeRules);
  $("#kqmRulesDone").addEventListener("click", closeRules);
  $("#kqmRulesBackdrop").addEventListener("click", closeRules);
  $("#kqmIntroVideo").addEventListener("ended", showMenu);
  $("#kqmIntroVideo").addEventListener("error", showMenu);
  $("#kqmIntroSkip").addEventListener("click", showMenu);
  $("#kqmIntroPlay").addEventListener("click", attemptIntroPlayback);
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-kqm-entry]") && canPlay()) later(launchExperience, 0);
  });

  window.addEventListener("immigre:viewchange", (event) => {
    const view = event.detail?.view;
    if (view === "kafmillion") launchExperience();
    else if (game.classList.contains("is-immersive")) exitImmersive();
    else hideSoundPrompt();
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && game.classList.contains("is-immersive") && game.dataset.screen === "question") game.classList.add("is-browser-fullscreen-exited");
  });

  window.addEventListener("immigre:authchange", (event) => applyAccess(event.detail?.user || null));
  applyAccess(null);
  setupAnnouncement();
  fetch("/api/community?view=session", { credentials: "same-origin", headers: { Accept: "application/json" } }).then((response) => response.ok ? response.json() : null).then((data) => applyAccess(data?.user || null)).catch(() => {});
  setSoundEnabled(true);
  resetToMenu();

  window.ImmigreKafmillion = {
    get enabled() { return canPlay(); },
    questions: globalThis.ImmigreKafmillionQuestionBank?.total || QUESTIONS.length,
    gains: [...GAIN_LADDER]
  };
})();
