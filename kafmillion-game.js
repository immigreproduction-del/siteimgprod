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
    palier1: "/assets/games/kafmillion-media/palier-1.mp3",
    palier2: "/assets/games/kafmillion-media/palier-2.mp3",
    palier3: "/assets/games/kafmillion-media/palier-3.mp3"
  };
  const INTRO_THEMES = [1, 2, 3, 4, 5].map((index) => `/assets/games/kafmillion-media/theme-${index}.mp3`);
  const LETTERS = ["A", "B", "C", "D"];
  const QUESTIONS = [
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
    audioContext: null,
    experienceOpen: false,
    effectToken: 0,
    effectActive: false,
    backgroundCue: "",
    introThemeSource: "",
    previousIntroThemeSource: "",
    jokerBusy: false,
    jokerToken: 0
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
    cuePlayer.play().catch(finishEffect);
  }

  function playSyntheticCue(kind = "success") {
    try {
      state.audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const context = state.audioContext;
      if (context.state === "suspended") context.resume().catch(() => {});
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(kind === "joker" ? 430 : 620, context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(kind === "joker" ? 860 : 930, context.currentTime + .28);
      gain.gain.setValueAtTime(.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.16, context.currentTime + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + .42);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + .45);
    } catch {}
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

  function showJokerOverlay(kicker, message) {
    const overlay = $("#kqmJokerSequence");
    if (!overlay) return;
    $("#kqmJokerSequenceKicker").textContent = kicker;
    $("#kqmJokerSequenceMessage").textContent = message;
    overlay.hidden = false;
  }

  function hideJokerOverlay() {
    const overlay = $("#kqmJokerSequence");
    if (overlay) overlay.hidden = true;
  }

  function showScreen(name) {
    game.dataset.screen = name;
    $("#kqmIntro").hidden = name !== "intro";
    $("#kqmWelcomeScreen").hidden = name !== "menu";
    $("#kqmQuestionScreen").hidden = name !== "question";
    $("#kqmFinishScreen").hidden = name !== "finish";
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
    state.locked = true;
    state.jokerBusy = false;
    game.classList.remove("is-correct", "is-wrong", "is-suspense", "is-transitioning");
    $("#kqmQuestionCounter").textContent = `${state.questionIndex + 1} / ${QUESTIONS.length}`;
    $("#kqmDifficulty").textContent = item.difficulty;
    const tier = PALIER_INFO[questionTier()];
    $("#kqmCurrentPalier").textContent = `${tier.label} · ${tier.range}`;
    $("#kqmCurrentGain").textContent = `${questionGain(state.questionIndex).toLocaleString("fr-FR")} KP`;
    $("#kqmQuestionText").textContent = item.question;
    $("#kqmAudience").hidden = true;
    $("#kqmFriendHint").hidden = true;
    hideJokerOverlay();
    $("#kqmAnswers").innerHTML = item.answers.map((answer, index) => `<button class="kqm-answer" style="--answer-delay:${index * 80}ms" type="button" data-answer="${index}"><b>${LETTERS[index]}</b><span>${answer}</span></button>`).join("");
    setMood(questionTier() === 1 ? "easy" : questionTier() === 2 ? "neutral" : "hard", questionTier() === 1 ? "On commence doucement. Enfin, normalement." : questionTier() === 2 ? "Réfléchis bien. Je lis la réponse sur ma feuille." : "Là, même le présentateur commence à transpirer.");
    renderLadder();
    game.classList.add("is-transitioning");
    requestAnimationFrame(() => requestAnimationFrame(() => game.classList.remove("is-transitioning")));
    playEffect("newQuestion", {
      volume: .9,
      resumeBackground: true,
      onEnded: () => { state.locked = false; }
    });
  }

  function securedGainAfterFailure() {
    return [...SAFETY_GAINS].filter((gain) => gain <= state.gain).sort((a, b) => b - a)[0] || 0;
  }

  function finish(reason, gain) {
    clearTimers();
    stopAllAudio();
    hideJokerOverlay();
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
    setMood("suspense", "C'est ton dernier mot ?");
    game.classList.add("is-suspense");
    stopBackground();
    if (questionTier() === 1) revealAnswer(index, item, buttons, selected);
    else playEffect("lastWord", { volume: .9, onEnded: () => revealAnswer(index, item, buttons, selected) });
  }

  function useFifty() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.fifty || game.dataset.screen !== "question") return;
    const correct = QUESTIONS[state.questionIndex].correct;
    const wrong = [0, 1, 2, 3].filter((index) => index !== correct).sort(() => Math.random() - .5).slice(0, 2);
    wrong.forEach((index) => $(`.kqm-answer[data-answer="${index}"]`)?.classList.add("is-removed"));
    state.used.fifty = true;
    $("#kqmFifty").classList.add("is-used");
    $("#kqmFifty").disabled = true;
    playSyntheticCue("joker");
    setMood("neutral", "Deux réponses viennent de disparaître. C'est déjà plus respirable.");
  }

  function audiencePercentages(correct) {
    const favorCorrect = Math.random() < .78;
    const raw = [0, 1, 2, 3].map((index) => 8 + Math.random() * 22 + (index === correct && favorCorrect ? 28 : 0));
    if (!favorCorrect) raw[Math.floor(Math.random() * 4)] += 24;
    const total = raw.reduce((sum, value) => sum + value, 0);
    const values = raw.map((value) => Math.max(2, Math.round(value / total * 100)));
    values[values.length - 1] += 100 - values.reduce((sum, value) => sum + value, 0);
    return values;
  }

  function useAudience() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.audience || game.dataset.screen !== "question") return;
    const values = audiencePercentages(QUESTIONS[state.questionIndex].correct);
    state.used.audience = true;
    state.jokerBusy = true;
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmAudienceButton").classList.add("is-used");
    $("#kqmAudienceButton").disabled = true;
    $("#kqmAudience").hidden = true;
    setMood("neutral", "La commu des bobots est consultée.");
    playEffect("audience", { volume: .88 });
    later(() => { if (jokerToken === state.jokerToken) showJokerOverlay("VOTE DU PUBLIC", "Nous allons demander à la commu des bobots"); }, 1000);
    later(() => {
      if (jokerToken !== state.jokerToken) return;
      hideJokerOverlay();
      const chart = $("#kqmAudience");
      chart.classList.add("is-pending");
      chart.innerHTML = LETTERS.map((letter) => `<div><i></i><b>…</b><span>${letter}</span></div>`).join("");
      chart.hidden = false;
    }, 5000);
    later(() => {
      if (jokerToken !== state.jokerToken) return;
      state.jokerToken += 1;
      stopCue();
      hideJokerOverlay();
      const chart = $("#kqmAudience");
      chart.classList.remove("is-pending");
      chart.innerHTML = values.map((value, index) => `<div><i style="height:${value}%"></i><b>${value}%</b><span>${LETTERS[index]}</span></div>`).join("");
      chart.hidden = false;
      state.jokerBusy = false;
      state.locked = false;
      setMood("neutral", "Le public a voté. Rien ne garantit qu'il soit compétent.");
      playBackground();
    }, 15500);
  }

  function usePhone() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.phone || game.dataset.screen !== "question") return;
    const item = QUESTIONS[state.questionIndex];
    const alternatives = [0, 1, 2, 3].filter((index) => index !== item.correct);
    const suggestion = Math.random() < .74 ? item.correct : alternatives[Math.floor(Math.random() * alternatives.length)];
    state.used.phone = true;
    state.jokerBusy = true;
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmPhone").classList.add("is-used");
    $("#kqmPhone").disabled = true;
    setMood("neutral", "La ligne sonne. Ton ami essaie de ne pas paniquer.");
    playEffect("phone", { volume: .9 });
    later(() => { if (jokerToken === state.jokerToken) showJokerOverlay("COUP DE FIL À UN AMI", "Nous allons appeler un membre de la kommu"); }, 1000);
    later(() => { if (jokerToken === state.jokerToken) showJokerOverlay("COUP DE FIL À UN AMI", "Connexion avec la kommu…"); }, 6000);
    later(() => {
      if (jokerToken !== state.jokerToken) return;
      state.jokerToken += 1;
      stopCue();
      hideJokerOverlay();
      const hint = $("#kqmFriendHint");
      hint.innerHTML = `<small>AU TÉLÉPHONE</small><strong>« Je dirais ${LETTERS[suggestion]}… mais ne me cite pas si c'est faux. »</strong>`;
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
    state.jokerToken += 1;
    state.jokerBusy = false;
    hideJokerOverlay();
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

  function launchExperience() {
    if (!canPlay() || state.experienceOpen) return;
    state.experienceOpen = true;
    clearTimers();
    stopAllAudio();
    chooseIntroTheme();
    showScreen("intro");
    enterImmersive();
    attemptIntroPlayback();
  }

  function startGame() {
    if (!canPlay()) return;
    clearTimers();
    stopAllAudio();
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
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    showMenu();
  }

  $("#kqmAnswers").addEventListener("click", (event) => {
    const answer = event.target.closest("[data-answer]");
    if (answer) chooseAnswer(Number(answer.dataset.answer));
  });
  $("#kqmStart").addEventListener("click", startGame);
  $("#kqmRestart").addEventListener("click", resetToMenu);
  $("#kqmFifty").addEventListener("click", useFifty);
  $("#kqmAudienceButton").addEventListener("click", useAudience);
  $("#kqmPhone").addEventListener("click", usePhone);
  $("#kqmQuit").addEventListener("click", () => { if (canPlay() && game.dataset.screen === "question") finish("Tu as préféré sécuriser tes gains actuels.", state.gain); });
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
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && game.classList.contains("is-immersive") && game.dataset.screen === "question") game.classList.add("is-browser-fullscreen-exited");
  });

  window.addEventListener("immigre:authchange", (event) => applyAccess(event.detail?.user || null));
  applyAccess(null);
  setupAnnouncement();
  fetch("/api/community?view=session", { credentials: "same-origin", headers: { Accept: "application/json" } }).then((response) => response.ok ? response.json() : null).then((data) => applyAccess(data?.user || null)).catch(() => {});
  resetToMenu();

  window.ImmigreKafmillion = {
    get enabled() { return canPlay(); },
    questions: QUESTIONS.length,
    gains: [...GAIN_LADDER]
  };
})();
