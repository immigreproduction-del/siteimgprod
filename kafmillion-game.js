(() => {
  "use strict";

  const PUBLIC_ENABLED = true;
  const PRIVATE_TESTERS = new Set(["luigi", "louisdegigi", "misty"]);
  const GAIN_LADDER = [0, 1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 750, 1000];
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
    transition: "/assets/games/kafmillion-media/transition.mp3?v=2",
    audience: "/assets/games/kafmillion-media/vote-public.mp3",
    phone: "/assets/games/kafmillion-media/appel-ami.mp3",
    fifty: "/assets/games/kafmillion-media/fifty.mp3",
    abandon: "/assets/games/kafmillion-media/abandon.mp3",
    palier1: "/assets/games/kafmillion-media/palier-1.mp3",
    palier2: "/assets/games/kafmillion-media/palier-2.mp3",
    palier3: "/assets/games/kafmillion-media/palier-3.mp3",
    finalQuestion: "/assets/games/kafmillion-media/question-1000-kp.mp3",
    finalLastWord: "/assets/games/kafmillion-media/dernier-mot-1000-kp.mp3",
    finalLost: "/assets/games/kafmillion-media/perdu-1000-kp.mp3",
    finalWon: "/assets/games/kafmillion-media/gagne-1000-kp.mp3"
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
    finalLastWord: 23000,
    finalLost: 9000,
    finalWon: 24000,
  };
  const FINAL_AUDIO_NAMES = ["finalQuestion", "finalLastWord", "finalLost", "finalWon"];
  const PHONE_MEMBERS = [
    { name: "Omegatron", image: "/assets/games/kafmillion-callers/omegatron.png" },
    { name: "Kieffer", image: "/assets/games/kafmillion-callers/kieffer.png" },
    { name: "Skyjames", image: "/assets/games/kafmillion-callers/skyjames.gif" },
    { name: "Kafkalino", image: "/assets/games/kafmillion-callers/kafkalino.png" },
    { name: "Stephane (FRC)", image: "/assets/games/kafmillion-callers/stephane-frc.png" },
    { name: "Fafanou", image: "/assets/games/kafmillion-callers/fafanou.png" }
  ];
  const LETTERS = ["A", "B", "C", "D"];
  const THEME_CATEGORIES = [
    "BD française",
    "Cuisine du monde",
    "Football",
    "Mangas",
    "Disney",
    "Super-héros",
    "Séries TV",
    "Star Wars",
    "Harry Potter",
  ];
  const THEME_CATEGORY_SET = new Set(THEME_CATEGORIES);
  const THEME_STORAGE_KEY = "immigre-kafmillion-themes-v1";
  const QUESTION_BANK_URL = "/assets/data/kafmillion-questions-fr.json?v=1";
  let questionBank = null;
  let questionBankPromise = null;
  let QUESTIONS = [];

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
    pausableTimers: new Set(),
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
    abandonQuestion: false,
    soundPromptOpen: false,
    removedAnswers: new Set(),
    phoneSuggestion: null,
    audienceValues: null,
    effectWatchdog: 0,
    launchToken: 0,
    launchPending: false,
    startingGame: false,
    runId: "",
    resultSubmitted: false,
    rewardStatus: { rewardedGames: 0, remaining: 3, limit: 3, personalBonusGames: 0, day: "", resetsAt: "" },
    correctAnswers: 0,
    outcome: "defeat",
    selectedThemes: new Set(),
    themePanelParent: null,
    themePanelNextSibling: null,
    hostDialogueToken: 0,
    lastHostDialogue: Object.create(null),
    lifecycleSuspended: false,
    lifecycleAudio: null,
    lifecycleAudioRetry: null,
    playerName: "Candidat",
    finalAudioPreloads: [],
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
  const isFinalQuestion = () => state.questionIndex === QUESTIONS.length - 1;
  const shuffle = (items) => {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[target]] = [copy[target], copy[index]];
    }
    return copy;
  };
  const validateQuestionBank = (bank) => {
    if (!bank || bank.total !== 6385 || !bank.levels) return false;
    return Array.from({ length: 15 }, (_, level) => bank.levels[level]).every((items) => Array.isArray(items) && items.length > 0);
  };
  const normalizedQuestionText = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  const readSelectedThemes = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) || "[]");
      return new Set(Array.isArray(saved) ? saved.filter((category) => THEME_CATEGORY_SET.has(category)) : []);
    } catch {
      return new Set();
    }
  };

  const saveSelectedThemes = () => {
    try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify([...state.selectedThemes])); } catch {}
  };

  const loadQuestionBank = () => {
    if (validateQuestionBank(questionBank)) return Promise.resolve(questionBank);
    if (questionBankPromise) return questionBankPromise;
    questionBankPromise = fetch(QUESTION_BANK_URL, {
      credentials: "same-origin",
      cache: "force-cache",
      headers: { Accept: "application/json" },
    }).then((response) => {
      if (!response.ok) throw new Error(`Banque indisponible (${response.status})`);
      return response.json();
    }).then((bank) => {
      if (!validateQuestionBank(bank)) throw new Error("Banque française invalide ou incomplète");
      questionBank = bank;
      renderThemeSelector();
      return bank;
    }).catch((error) => {
      questionBankPromise = null;
      throw error;
    });
    return questionBankPromise;
  };

  const createSessionQuestions = () => {
    if (!validateQuestionBank(questionBank)) return [];
    const selectedTexts = new Set();
    return Array.from({ length: 15 }, (_, level) => {
      const pool = questionBank.levels[level].filter((item) => state.selectedThemes.size
        ? state.selectedThemes.has(item.category)
        : !THEME_CATEGORY_SET.has(item.category));
      if (!pool.length) return null;
      const uniquePool = pool.filter((item) => !selectedTexts.has(normalizedQuestionText(item.question)));
      const candidates = uniquePool.length ? uniquePool : pool;
      const selected = candidates[Math.floor(Math.random() * candidates.length)];
      selectedTexts.add(normalizedQuestionText(selected.question));
      return selected;
    }).filter(Boolean);
  };

  function themeQuestionCount() {
    if (!validateQuestionBank(questionBank)) return null;
    return Object.values(questionBank.levels).flat().filter((item) => state.selectedThemes.size
      ? state.selectedThemes.has(item.category)
      : !THEME_CATEGORY_SET.has(item.category)).length;
  }

  function renderThemeSelector() {
    const selector = $("#kqmThemeSelector");
    if (!selector) return;
    selector.innerHTML = THEME_CATEGORIES.map((category) => {
      const checked = state.selectedThemes.has(category) ? " checked" : "";
      return `<label><input type="checkbox" value="${category}"${checked} /><span>${category}</span></label>`;
    }).join("");
    const mode = $("#kqmThemeMode");
    const count = themeQuestionCount();
    const countLabel = count === null ? "banque chargée au lancement" : `${count.toLocaleString("fr-FR")} questions`;
    const hasBonusThemes = state.selectedThemes.size > 0;
    const generalChoice = $("#kqmThemeReset");
    const generalState = generalChoice?.querySelector("em");
    const themeOpenMeta = $("#kqmThemeOpen small");
    generalChoice?.classList.toggle("is-active", !hasBonusThemes);
    generalChoice?.setAttribute("aria-pressed", String(!hasBonusThemes));
    if (generalState) generalState.textContent = hasBonusThemes ? "Réactiver" : "Mode actif";
    if (themeOpenMeta) themeOpenMeta.textContent = hasBonusThemes
      ? `${state.selectedThemes.size} thème${state.selectedThemes.size > 1 ? "s" : ""} activé${state.selectedThemes.size > 1 ? "s" : ""}`
      : "9 thèmes bonus";
    if (mode) {
      mode.innerHTML = hasBonusThemes
        ? `<strong>Mode bonus activé</strong><span>${[...state.selectedThemes].join(" · ")} · ${countLabel}</span>`
        : `<strong>Jeu principal · Général activé</strong><span>${countLabel} · questions générales uniquement</span>`;
    }
  }
  const armPausableTimer = (record) => {
    record.startedAt = Date.now();
    record.timer = window.setTimeout(() => {
      state.timers.delete(record.timer);
      state.pausableTimers.delete(record);
      record.timer = 0;
      record.callback();
    }, Math.max(0, record.remaining));
    state.timers.add(record.timer);
    return record.timer;
  };
  const later = (callback, delay) => {
    const record = { callback, remaining: Math.max(0, Number(delay || 0)), startedAt: 0, timer: 0 };
    state.pausableTimers.add(record);
    return armPausableTimer(record);
  };

  function clearTimers() {
    state.timers.forEach((timer) => window.clearTimeout(timer));
    state.timers.clear();
    state.pausableTimers.clear();
    state.effectWatchdog = 0;
    game?.classList.remove("is-entering-game");
  }

  function pauseLifecycleTimers() {
    const now = Date.now();
    state.pausableTimers.forEach((record) => {
      if (!record.timer) return;
      window.clearTimeout(record.timer);
      state.timers.delete(record.timer);
      record.remaining = Math.max(0, record.remaining - (now - record.startedAt));
      record.timer = 0;
    });
    if (state.effectWatchdog) {
      window.clearTimeout(state.effectWatchdog);
      state.timers.delete(state.effectWatchdog);
      state.effectWatchdog = 0;
    }
  }

  function resumeLifecycleTimers() {
    state.pausableTimers.forEach((record) => { if (!record.timer) armPausableTimer(record); });
  }

  function stopCue() {
    state.effectToken += 1;
    state.effectActive = false;
    cuePlayer.onended = null;
    cuePlayer.onerror = null;
    cuePlayer.onloadedmetadata = null;
    if (state.effectWatchdog) {
      window.clearTimeout(state.effectWatchdog);
      state.timers.delete(state.effectWatchdog);
      state.effectWatchdog = 0;
    }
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
    if (state.lifecycleSuspended) return;
    if (!state.introThemeSource) chooseIntroTheme();
    introThemePlayer.play().catch(() => { $("#kqmIntroPlay").hidden = false; });
  }

  function stopIntroTheme(reset = true) {
    introThemePlayer.pause();
    if (reset) {
      try { introThemePlayer.currentTime = 0; } catch {}
    }
  }

  function preloadFinalAudio() {
    if (state.finalAudioPreloads.length) return;
    state.finalAudioPreloads = FINAL_AUDIO_NAMES.map((name) => {
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = CUES[name];
      audio.load();
      return audio;
    });
  }

  function playBackground(index = state.questionIndex) {
    if (state.lifecycleSuspended || !state.experienceOpen || game.dataset.screen !== "question" || state.effectActive) return;
    const name = index === QUESTIONS.length - 1 ? "finalQuestion" : tierCue(index);
    const source = CUES[name];
    if (!source) return;
    if (state.backgroundCue !== name) {
      stopBackground(true);
      state.backgroundCue = name;
      backgroundPlayer.src = source;
    }
    backgroundPlayer.volume = name === "finalQuestion" ? .56 : .4;
    backgroundPlayer.play().catch(() => {});
  }

  function stopAllAudio() {
    state.lifecycleSuspended = false;
    state.lifecycleAudio = null;
    state.lifecycleAudioRetry = null;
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

  function playEffect(name, { volume = .9, resumeBackground = false, maxDurationMs = 0, fadeOutMs = 0, onEnded = null } = {}) {
    if (state.lifecycleSuspended) return;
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
      cuePlayer.onloadedmetadata = null;
      if (state.effectWatchdog) {
        window.clearTimeout(state.effectWatchdog);
        state.timers.delete(state.effectWatchdog);
        state.effectWatchdog = 0;
      }
      if (maxDurationMs > 0 && !cuePlayer.ended) cuePlayer.pause();
      state.effectActive = false;
      if (resumeBackground) playBackground();
      onEnded?.();
    };
    const armWatchdog = (delay) => {
      if (state.effectWatchdog) {
        window.clearTimeout(state.effectWatchdog);
        state.timers.delete(state.effectWatchdog);
      }
      const timer = window.setTimeout(() => {
        state.timers.delete(timer);
        if (state.effectWatchdog === timer) state.effectWatchdog = 0;
        finishEffect();
      }, delay);
      state.effectWatchdog = timer;
      state.timers.add(timer);
    };
    cuePlayer.onended = finishEffect;
    cuePlayer.onerror = finishEffect;
    cuePlayer.onloadedmetadata = () => {
      if (maxDurationMs > 0) return;
      const durationMs = Number.isFinite(cuePlayer.duration) ? cuePlayer.duration * 1000 : 0;
      armWatchdog(Math.min(60000, Math.max(15000, durationMs + 3000)));
    };
    if (maxDurationMs > 0) {
      const fadeDuration = Math.min(maxDurationMs, Math.max(0, fadeOutMs));
      if (fadeDuration > 0) {
        for (let step = 1; step <= 6; step += 1) {
          later(() => {
            if (!settled && token === state.effectToken) cuePlayer.volume = volume * (1 - step / 6);
          }, maxDurationMs - fadeDuration + fadeDuration * step / 6);
        }
      }
      later(finishEffect, maxDurationMs);
    }
    else armWatchdog(Math.max(15000, (CUE_FALLBACK_MS[name] ?? 800) + 8000));
    cuePlayer.play().catch(() => later(finishEffect, CUE_FALLBACK_MS[name] ?? 800));
  }

  function suspendForLifecycle() {
    if (state.lifecycleSuspended || (!state.experienceOpen && !state.soundPromptOpen)) return;
    const introVideo = $("#kqmIntroVideo");
    state.lifecycleSuspended = true;
    state.lifecycleAudio = {
      cue: (!cuePlayer.paused && !cuePlayer.ended) || Boolean(state.lifecycleAudioRetry?.cue),
      background: (!backgroundPlayer.paused && !backgroundPlayer.ended) || Boolean(state.lifecycleAudioRetry?.background),
      introTheme: (!introThemePlayer.paused && !introThemePlayer.ended) || Boolean(state.lifecycleAudioRetry?.introTheme),
      introVideo: Boolean(introVideo && !introVideo.paused && !introVideo.ended) || Boolean(state.lifecycleAudioRetry?.introVideo),
    };
    state.lifecycleAudioRetry = null;
    cuePlayer.pause();
    backgroundPlayer.pause();
    introThemePlayer.pause();
    introVideo?.pause();
    pauseLifecycleTimers();
  }

  function resumeFromLifecycleGesture() {
    if (document.visibilityState !== "visible" || (!state.lifecycleSuspended && !state.lifecycleAudioRetry)) return;
    const snapshot = state.lifecycleSuspended ? state.lifecycleAudio || {} : state.lifecycleAudioRetry || {};
    if (state.lifecycleSuspended) {
      state.lifecycleSuspended = false;
      state.lifecycleAudio = null;
      resumeLifecycleTimers();
    }
    state.lifecycleAudioRetry = null;
    if (!state.experienceOpen) return;
    const resumeAudio = (key, player) => {
      if (!snapshot[key] || !player) return;
      player.play().catch((error) => {
        if (key === "cue" && error?.name !== "NotAllowedError") return cuePlayer.onerror?.();
        if (state.experienceOpen) state.lifecycleAudioRetry = { ...state.lifecycleAudioRetry, [key]: true };
      });
    };
    resumeAudio("cue", cuePlayer);
    resumeAudio("background", backgroundPlayer);
    resumeAudio("introTheme", introThemePlayer);
    resumeAudio("introVideo", $("#kqmIntroVideo"));
  }

  function applyAccess(user) {
    const identities = [user?.username, user?.displayName].map(normalizeIdentity);
    state.playerName = String(user?.displayName || user?.username || "Candidat").trim().slice(0, 40) || "Candidat";
    state.betaAccess = identities.some((identity) => PRIVATE_TESTERS.has(identity));
    const allowed = canPlay();
    if (!allowed) {
      state.launchToken += 1;
      state.launchPending = false;
      state.startingGame = false;
      if (state.experienceOpen || game.classList.contains("is-immersive")) exitImmersive();
    }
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
      if (label) label.textContent = allowed ? "Disponible maintenant" : "Bientôt disponible";
      if (isHomeTeaser) { const action = $("b", entry); if (action) action.innerHTML = allowed ? 'Jouer <i aria-hidden="true">›</i>' : 'Bientôt disponible <i aria-hidden="true">›</i>'; }
    });
  }

  const HOST = window.KAFMILLION_HOST || { name: "MR SKYJAMES", assets: {}, dialogues: {} };
  const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const hostStateForMood = (mood) => ({
    easy: "asking",
    neutral: "idle",
    hard: "waiting",
    suspense: "suspense",
    correct: "correct",
    wrong: "wrong",
  })[mood] || "idle";
  const interpolateHostLine = (line, vars = {}) => String(line || "").replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");

  function writeHostLine(line) {
    const output = $("#kqmPresenterLine");
    const caption = output?.closest("figcaption");
    if (!output) return;
    const token = ++state.hostDialogueToken;
    const text = String(line || "");
    const animate = HOST.typewriter !== false && !reducedMotionQuery?.matches && text.length > 18;
    caption?.classList.toggle("is-typing", animate);
    if (!animate) {
      output.textContent = text;
      return;
    }
    output.textContent = "";
    let index = 0;
    const tick = () => {
      if (token !== state.hostDialogueToken) return;
      index += 1;
      output.textContent = text.slice(0, index);
      if (index < text.length) window.setTimeout(tick, Math.max(7, Number(HOST.typewriterDelay) || 12));
      else caption?.classList.remove("is-typing");
    };
    tick();
  }

  function setMood(mood, line, hostState = hostStateForMood(mood)) {
    game.dataset.mood = mood;
    game.dataset.hostState = hostState;
    const configuredAssets = HOST.assets?.[hostState] || HOST.assets?.idle;
    const assets = Array.isArray(configuredAssets) ? configuredAssets : [configuredAssets];
    const presenter = $("#kqmPresenterAsset");
    if (presenter && assets.length) {
      const current = presenter.getAttribute("src");
      const choices = assets.filter((asset) => asset && asset !== current);
      const asset = choices[Math.floor(Math.random() * choices.length)] || assets[0];
      if (asset && current !== asset) presenter.src = asset;
    }
    const name = $("#kqmPresenterName");
    if (name) name.textContent = HOST.name || "MR SKYJAMES";
    if (line) writeHostLine(line);
  }

  function setHostDialogue(key, { mood = "neutral", hostState = hostStateForMood(mood), vars = {}, fallback = "" } = {}) {
    const lines = Array.isArray(HOST.dialogues?.[key]) ? HOST.dialogues[key] : [];
    let candidates = lines;
    const previous = state.lastHostDialogue[key];
    if (lines.length > 1 && previous) candidates = lines.filter((line) => line !== previous);
    const selected = candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : fallback;
    if (selected) state.lastHostDialogue[key] = selected;
    setMood(mood, interpolateHostLine(selected || fallback, vars), hostState);
  }

  function finalHaptic(kind = "selection") {
    window.ImmigreV2Polish?.haptic?.(kind);
  }

  function hideFinalResult() {
    const overlay = $("#kqmFinalResult");
    if (!overlay) return;
    overlay.hidden = true;
    delete overlay.dataset.outcome;
  }

  function showFinalResult(outcome, gain) {
    const overlay = $("#kqmFinalResult");
    if (!overlay) return;
    const victory = outcome === "victory";
    overlay.dataset.outcome = outcome;
    $("#kqmFinalResultEyebrow").textContent = victory ? "EXPLOIT ACCOMPLI" : "À UNE RÉPONSE DU SOMMET";
    $("#kqmFinalResultTitle").textContent = victory ? "KAFMILLIONNAIRE" : "LE RÊVE S'ARRÊTE ICI";
    $("#kqmFinalResultGain").textContent = victory ? "1 000 KAFPOINTS" : `${gain.toLocaleString("fr-FR")} KP SÉCURISÉS`;
    $("#kqmFinalResultCopy").textContent = victory
      ? `${state.playerName}, tu viens de franchir les quinze questions.`
      : `${state.playerName}, le plateau se souviendra de ce parcours.`;
    overlay.hidden = false;
    game.dataset.phase = victory ? "finalVictory" : "finalDefeat";
    finalHaptic(victory ? "success" : "warning");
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
    game.dataset.phase = name;
    if (name !== "question") game.classList.remove("is-audience-visible");
    $("#kqmIntro").hidden = name !== "intro";
    $("#kqmWelcomeScreen").hidden = name !== "menu";
    $("#kqmQuestionScreen").hidden = name !== "question";
    $("#kqmFinishScreen").hidden = name !== "finish";
    if (name !== "question") {
      $("#kqmFinalIntro").hidden = true;
      hideFinalResult();
    }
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
      const passed = game.dataset.screen === "finish" ? gain > 0 && gain <= state.gain : gain < currentGain;
      const classes = [SAFETY_GAINS.has(gain) ? "is-safe" : "", gain === currentGain && game.dataset.screen === "question" ? "is-current" : "", passed ? "is-passed" : ""].filter(Boolean).join(" ");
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
    const tierNumber = questionTier();
    const finalQuestion = isFinalQuestion();
    if (state.questionIndex >= QUESTIONS.length - 3) preloadFinalAudio();
    document.activeElement?.blur?.();
    clearPendingAnswer();
    hideAbandonConfirmation();
    hideFinalResult();
    state.abandonQuestion = false;
    state.removedAnswers = new Set();
    state.phoneSuggestion = null;
    state.audienceValues = null;
    state.locked = true;
    state.jokerBusy = false;
    game.dataset.phase = "questionEntering";
    game.dataset.tier = String(tierNumber);
    game.dataset.final = String(finalQuestion);
    delete game.dataset.result;
    game.classList.remove("is-correct", "is-wrong", "is-suspense", "is-transitioning");
    game.classList.remove("is-audience-visible");
    $("#kqmQuestionCounter").textContent = `${state.questionIndex + 1} / ${QUESTIONS.length}`;
    $("#kqmDifficulty").textContent = item.difficulty;
    const tier = PALIER_INFO[tierNumber];
    $("#kqmCurrentPalier").textContent = `${tier.label} · ${tier.range}`;
    $("#kqmCurrentGain").textContent = `${questionGain(state.questionIndex).toLocaleString("fr-FR")} KP`;
    $("#kqmQuit").disabled = false;
    updateAbandonControl();
    $("#kqmQuestionText").textContent = item.question;
    $("#kqmAudience").hidden = true;
    $("#kqmFriendHint").hidden = true;
    hideJokerOverlay();
    const answers = $("#kqmAnswers");
    answers.classList.add("is-entering");
    const answerDelay = finalQuestion ? 260 : 80;
    answers.innerHTML = item.answers.map((answer, index) => `<div class="kqm-capsule" style="--answer-delay:${index * answerDelay}ms"><button class="kqm-answer" style="--answer-delay:${index * answerDelay}ms" type="button" data-answer="${index}"><b>${LETTERS[index]}</b><span>${answer}</span></button></div>`).join("");
    if (finalQuestion) {
      setMood("hard", `${state.playerName}, nous y sommes. Une seule réponse te sépare des 1 000 Kafpoints.`, "finalQuestion");
    } else {
      setHostDialogue(tierNumber === 1 ? "easyQuestion" : tierNumber === 2 ? "mediumQuestion" : "hardQuestion", {
        mood: tierNumber === 1 ? "easy" : tierNumber === 2 ? "neutral" : "hard",
        hostState: "asking",
        vars: { amount: questionGain(state.questionIndex).toLocaleString("fr-FR") },
      });
    }
    renderLadder();
    game.classList.add("is-transitioning");
    requestAnimationFrame(() => requestAnimationFrame(() => game.classList.remove("is-transitioning")));
    const unlockQuestion = () => {
      answers.classList.remove("is-entering");
      if (finalQuestion) answers.classList.add("is-final-entering");
      state.locked = false;
      game.dataset.phase = finalQuestion ? "finalAnswering" : "answering";
      if (finalQuestion) later(() => answers.classList.remove("is-final-entering"), 1500);
    };
    const openQuestion = () => playEffect("newQuestion", { volume: .9, resumeBackground: true, onEnded: unlockQuestion });
    if (finalQuestion) {
      const finalIntro = $("#kqmFinalIntro");
      $("#kqmFinalPlayer").textContent = state.playerName;
      game.dataset.phase = "finalQuestionIntro";
      finalIntro.hidden = false;
      playBackground();
      finalHaptic("warning");
      later(() => {
        finalIntro.classList.add("is-leaving");
        later(() => {
          finalIntro.hidden = true;
          finalIntro.classList.remove("is-leaving");
          unlockQuestion();
        }, 650);
      }, 4750);
    } else openQuestion();
  }

  function securedGainAfterFailure() {
    return [...SAFETY_GAINS].filter((gain) => gain <= state.gain).sort((a, b) => b - a)[0] || 0;
  }

  function showRewardLimitNotice(result) {
    if (!result?.rewardLimitReached) return;
    let alreadySeen = false;
    const noticeKey = `immigre-kafmillion-reward-limit-notice-v2:${result.day || new Date().toISOString().slice(0, 10)}`;
    try { alreadySeen = localStorage.getItem(noticeKey) === "1"; } catch {}
    if (alreadySeen) return;
    try { localStorage.setItem(noticeKey, "1"); } catch {}
    const notice = $("#kqmRewardLimitNotice");
    if (!notice) return;
    notice.hidden = false;
    document.body.classList.add("kqm-reward-limit-open");
  }

  function hideRewardLimitNotice() {
    const notice = $("#kqmRewardLimitNotice");
    if (!notice) return;
    notice.hidden = true;
    document.body.classList.remove("kqm-reward-limit-open");
  }

  function showDailyBonusNotice(status = {}) {
    const bonusGames = Math.max(0, Math.trunc(Number(status.bonusGames || 0)));
    if (!bonusGames) return;
    const day = String(status.day || parisDay());
    const noticeKey = `immigre-kafmillion-daily-bonus-v1:${day}`;
    try { if (localStorage.getItem(noticeKey) === "1") return; } catch {}
    try { localStorage.setItem(noticeKey, "1"); } catch {}
    window.dispatchEvent(new CustomEvent("immigre:toast", { detail: { message: `🎁 ${bonusGames} partie${bonusGames > 1 ? "s" : ""} de QVGDK offerte${bonusGames > 1 ? "s" : ""} aujourd’hui`, duration: 4200 } }));
  }

  function hideDailyBonusNotice() {
    const notice = $("#kqmBonusRewardNotice");
    if (!notice) return;
    notice.hidden = true;
    document.body.classList.remove("kqm-reward-limit-open");
  }

  let rewardStatusRevision = 0;

  function updateRewardCounter(status = {}) {
    rewardStatusRevision += 1;
    const limit = Math.max(1, Number(status.rewardLimit || status.limit || state.rewardStatus.limit || 3));
    const rewardedGames = Math.max(0, Math.min(limit, Number(status.rewardedGames ?? state.rewardStatus.rewardedGames ?? 0)));
    const suppliedRemaining = Number(status.remaining);
    state.rewardStatus = {
      rewardedGames,
      remaining: Number.isFinite(suppliedRemaining) ? Math.max(0, suppliedRemaining) : Math.max(0, limit - rewardedGames),
      limit,
      personalBonusGames: Math.max(0, Number(status.personalBonusGames || 0)),
      day: String(status.day || state.rewardStatus.day || ""),
      resetsAt: String(status.resetsAt || state.rewardStatus.resetsAt || ""),
    };
    const counter = $("#kqmRewardCounter");
    if (counter) {
      counter.textContent = `${state.rewardStatus.remaining} / ${limit}`;
      const label = counter.parentElement?.querySelector("small");
      if (label) label.textContent = state.rewardStatus.personalBonusGames
        ? `KP RESTANTES · +${state.rewardStatus.personalBonusGames} PERSO`
        : "KP RESTANTES";
      counter.parentElement?.classList.toggle("has-personal-bonus", state.rewardStatus.personalBonusGames > 0);
    }
    scheduleRewardReset();
  }

  let rewardResetTimer = 0;

  function parisDay() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function scheduleRewardReset() {
    if (rewardResetTimer) window.clearTimeout(rewardResetTimer);
    const resetAt = Date.parse(state.rewardStatus.resetsAt);
    const delay = Number.isFinite(resetAt) ? Math.max(1000, resetAt - Date.now() + 250) : 60000;
    rewardResetTimer = window.setTimeout(() => {
      rewardResetTimer = 0;
      void loadRewardStatus();
    }, Math.min(delay, 2147483647));
  }

  function refreshRewardStatusForCurrentDay() {
    void loadRewardStatus();
  }

  async function loadRewardStatus() {
    if (state.startingGame) return;
    const revision = ++rewardStatusRevision;
    try {
      const response = await fetch("/api/kafpoints?view=kafmillion-rewards", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Compteur indisponible");
      const status = await response.json();
      if (revision !== rewardStatusRevision) return;
      updateRewardCounter(status);
      showDailyBonusNotice(status);
    } catch {
      if (revision !== rewardStatusRevision) return;
      if (!state.rewardStatus.day) $("#kqmRewardCounter").textContent = "—";
      scheduleRewardReset();
    }
  }

  function isActiveRound() {
    return state.experienceOpen && game.dataset.screen === "question" && !state.resultSubmitted;
  }

  function hideExitConfirmation() {
    const confirmation = $("#kqmExitConfirmation");
    if (!confirmation) return;
    confirmation.hidden = true;
    document.body.classList.remove("kqm-exit-confirmation-open");
  }

  function openExitConfirmation() {
    const confirmation = $("#kqmExitConfirmation");
    if (!confirmation) return false;
    const remainingAfter = state.rewardStatus.remaining;
    const label = remainingAfter === 1 ? "Il te restera 1 partie rémunérable." : `Il te restera ${remainingAfter} parties rémunérables.`;
    $("#kqmExitConfirmationRemaining").textContent = label;
    confirmation.hidden = false;
    document.body.classList.add("kqm-exit-confirmation-open");
    return true;
  }

  async function confirmExitFromGame() {
    hideExitConfirmation();
    if (isActiveRound()) {
      state.outcome = "quit";
      stopAllAudio();
      await submitGameReward(0);
      hideRewardLimitNotice();
    }
    await exitImmersive();
    leaveGame();
  }

  // Leaving the game goes back where the player came from (Jeux by default), never to an in-page game.
  function leaveGame() {
    if (document.body.dataset.appScreen !== "kafmillion") return;
    if (window.ImmigreNav?.back?.()) return;
    (document.querySelector('.app-bottom-nav [data-app-view="games"]') || document.querySelector('[data-app-view="home"]'))?.click();
  }

  function closeSoundPromptAndLeave() {
    hideSoundPrompt();
    if (!state.experienceOpen) leaveGame();
  }

  function handleExitRequest() {
    if (isActiveRound()) {
      openExitConfirmation();
      return;
    }
    void exitImmersive().then(leaveGame);
  }

  async function submitGameReward(gain, runId = state.runId, attempt = 0) {
    if (!runId || state.resultSubmitted) return;
    state.resultSubmitted = true;
    try {
      const response = await fetch("/api/kafpoints", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "claim-kafmillion-result", gain, runId, correctAnswers: state.correctAnswers, reachedQuestion: Math.min(15, state.questionIndex + 1), reachedTier: Math.min(3, Math.floor(state.questionIndex / 5) + 1), used: state.used, outcome: state.outcome }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok !== true) throw new Error(data.error || "Récompense indisponible.");
      updateRewardCounter(data.result);
      showRewardLimitNotice(data.result);
      window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
    } catch (error) {
      if (attempt < 1 && state.runId === runId) {
        state.resultSubmitted = false;
        later(() => { if (state.runId === runId) submitGameReward(gain, runId, attempt + 1); }, 1800);
        return;
      }
      console.error("Crédit Kafmillion impossible", error);
      window.dispatchEvent(new CustomEvent("immigre:toast", { detail: "Les gains n'ont pas pu être crédités. Réessaie plus tard." }));
    }
  }

  async function startRewardedRun() {
    // A pre-start GET must never restore the quota from before this reservation.
    rewardStatusRevision += 1;
    const response = await fetch("/api/kafpoints", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ action: "start-kafmillion-run", themes: [...state.selectedThemes] }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok || !data.result?.runId) throw new Error(data.error || "Impossible de démarrer la partie rémunérable.");
    state.runId = data.result.runId;
    QUESTIONS = data.result.questions;
    updateRewardCounter(data.result);
  }

  function finish(reason, gain, result = gain >= 1000 ? "victory" : "defeat") {
    clearTimers();
    stopAllAudio();
    hideFinalResult();
    hideJokerOverlay();
    clearPendingAnswer();
    hideAbandonConfirmation();
    state.jokerBusy = false;
    state.abandonQuestion = false;
    state.locked = true;
    state.gain = Math.max(0, Number(gain || 0));
    state.outcome = result;
    game.dataset.result = result;
    game.dataset.final = "false";
    showScreen("finish");
    game.dataset.phase = result === "victory" ? "victory" : result === "quit" ? "quitting" : "defeat";
    $("#kqmFinishTitle").textContent = result === "victory"
      ? `${gain.toLocaleString("fr-FR")} Kafpoints`
      : `Tu repars avec ${gain.toLocaleString("fr-FR")} KP`;
    $("#kqmFinishCopy").textContent = reason;
    $("#kqmFinishEyebrow").textContent = result === "victory" ? "VOUS AVEZ GAGNÉ" : result === "quit" ? "GAINS SÉCURISÉS" : "LA PARTIE S'ARRÊTE ICI";
    const achievement = $("#kqmFinalAchievement");
    if (achievement) achievement.hidden = result !== "victory";
    $("#kqmQuestionCounter").textContent = "FIN";
    setHostDialogue(result === "victory" ? "victory" : result === "quit" ? "quit" : "defeat", {
      mood: result === "victory" ? "correct" : result === "quit" ? "neutral" : "wrong",
      hostState: result === "victory" ? "victory" : result === "quit" ? "quit" : "wrong",
      vars: { amount: state.gain.toLocaleString("fr-FR"), safeAmount: state.gain.toLocaleString("fr-FR") },
    });
    renderLadder();
    submitGameReward(state.gain);
  }

  function advanceAfterCorrect() {
    state.questionIndex += 1;
    if (state.questionIndex >= QUESTIONS.length) finish("Tu as franchi toute la pyramide des gains.", 1000, "victory");
    else renderQuestion();
  }

  function showMilestone(gain) {
    const milestone = MILESTONES[gain];
    if (!milestone) return advanceAfterCorrect();
    const overlay = $("#kqmMilestone");
    game.dataset.phase = "milestone";
    $("#kqmMilestoneGain").textContent = `${gain.toLocaleString("fr-FR")} KP`;
    $("#kqmMilestoneName").textContent = milestone.name;
    overlay.hidden = false;
    setHostDialogue("milestone", { mood: "correct", hostState: "milestone", vars: { amount: gain.toLocaleString("fr-FR") } });
    playEffect("transition", { volume: .92, onEnded: () => {
      overlay.classList.add("is-leaving");
      later(() => {
        overlay.hidden = true;
        overlay.classList.remove("is-leaving");
        advanceAfterCorrect();
      }, 420);
    } });
  }

  function revealFinalAnswer(index, item, buttons, selected) {
    const victory = index === item.correct;
    const finalGain = victory ? 1000 : securedGainAfterFailure();
    document.activeElement?.blur?.();
    buttons[item.correct]?.classList.add("is-correct");
    if (!victory) selected.classList.add("is-wrong");
    game.classList.remove("is-suspense");
    game.classList.add(victory ? "is-correct" : "is-wrong");
    game.dataset.phase = victory ? "finalAnswerCorrect" : "finalAnswerWrong";
    state.gain = finalGain;
    state.outcome = victory ? "victory" : "defeat";
    if (victory) state.correctAnswers += 1;
    setMood(
      victory ? "correct" : "wrong",
      victory
        ? `${state.playerName}… c'est la bonne réponse. Tu es Kafmillionnaire !`
        : `${state.playerName}… malheureusement, ce n'était pas la bonne réponse.`,
      victory ? "victory" : "wrong"
    );
    void submitGameReward(finalGain);
    later(() => showFinalResult(state.outcome, finalGain), 850);
    playEffect(victory ? "finalWon" : "finalLost", {
      volume: .98,
      onEnded: () => finish(
        victory ? "Tu as franchi toute la pyramide des gains." : "Une mauvaise réponse te ramène à ton dernier palier.",
        finalGain,
        state.outcome
      ),
    });
  }

  async function revealAnswer(index, item, buttons, selected) {
    const round = state.questionIndex;
    const runId = state.runId;
    try {
      const response = await fetch("/api/kafpoints", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000), body: JSON.stringify({ action: "answer-kafmillion", runId: state.runId, round, answer: index }) });
      const data = await response.json();
      if (!response.ok || !data.result?.accepted) throw new Error(data.error || "Réponse non enregistrée.");
      if (runId !== state.runId || round !== state.questionIndex || game.dataset.screen !== "question") return;
      item.correct = data.result.correct;
    } catch (error) {
      if (runId !== state.runId || round !== state.questionIndex || game.dataset.screen !== "question") return;
      game.classList.remove("is-suspense");
      state.locked = false;
      selected.classList.remove("is-selected");
      buttons.forEach((button) => { button.disabled = false; });
      ["#kqmFifty", "#kqmAudienceButton", "#kqmPhone", "#kqmQuit"].forEach((selector) => { $(selector).disabled = false; });
      setMood("wrong", "Connexion interrompue. Sélectionne à nouveau ta réponse pour réessayer.");
      return;
    }
    if (isFinalQuestion()) {
      revealFinalAnswer(index, item, buttons, selected);
      return;
    }
    document.activeElement?.blur?.();
    buttons[item.correct]?.classList.add("is-correct");
    if (index !== item.correct) selected.classList.add("is-wrong");
    game.classList.remove("is-suspense");
    if (index === item.correct) {
      state.correctAnswers += 1;
      game.dataset.phase = "correct";
      state.gain = questionGain(state.questionIndex);
      if (SAFETY_GAINS.has(state.gain)) state.securedGain = state.gain;
      setHostDialogue("correct", { mood: "correct", hostState: "correct", vars: { amount: state.gain.toLocaleString("fr-FR") } });
      game.classList.add("is-correct");
      playEffect("correct", { volume: .94, onEnded: () => showMilestone(state.gain) });
    } else {
      game.dataset.phase = "wrong";
      setHostDialogue("wrong", { mood: "wrong", hostState: "wrong" });
      game.classList.add("is-wrong");
      playEffect("lost", {
        volume: .95,
        onEnded: () => finish("Une mauvaise réponse te ramène à ton dernier palier.", securedGainAfterFailure(), "defeat")
      });
    }
  }

  function revealAbandonAnswer(index, item, buttons, selected) {
    document.activeElement?.blur?.();
    buttons[item.correct]?.classList.add("is-correct");
    if (index !== item.correct) selected.classList.add("is-wrong");
    game.classList.remove("is-suspense");
    game.dataset.phase = index === item.correct ? "abandonCorrect" : "abandonWrong";
    game.classList.toggle("is-correct", index === item.correct);
    game.classList.toggle("is-wrong", index !== item.correct);
    setHostDialogue(index === item.correct ? "correct" : "wrong", {
      mood: index === item.correct ? "correct" : "wrong",
      hostState: index === item.correct ? "correct" : "wrong",
      vars: { amount: state.gain.toLocaleString("fr-FR") },
    });
    const finalReason = index === item.correct
      ? "Bonne intuition. Tu repars avec tes gains sécurisés."
      : "Ce n'était pas la bonne réponse, mais tu repars avec tes gains sécurisés.";
    const playExit = () => playEffect("abandon", {
      volume: .94,
      onEnded: () => finish(finalReason, state.gain, "quit"),
    });
    playEffect(index === item.correct ? "correct" : "lost", {
      volume: .94,
      onEnded: playExit,
    });
  }

  function chooseAbandonAnswer(index) {
    if (!canPlay() || state.locked || game.dataset.screen !== "question") return;
    const item = QUESTIONS[state.questionIndex];
    const buttons = $$(".kqm-answer", $("#kqmAnswers"));
    const selected = buttons[index];
    if (!selected || selected.classList.contains("is-removed")) return;
    state.locked = true;
    game.dataset.phase = "abandonSuspense";
    selected.classList.add("is-selected");
    stopBackground();
    game.classList.add("is-suspense");
    setHostDialogue("suspense", { mood: "suspense", hostState: "suspense" });
    const reveal = () => revealAbandonAnswer(index, item, buttons, selected);
    if (questionTier() === 1) later(reveal, 420);
    else playEffect("lastWord", { volume: .9, onEnded: reveal });
  }

  function chooseAnswer(index) {
    if (state.abandonQuestion) {
      chooseAbandonAnswer(index);
      return;
    }
    if (!canPlay() || state.locked || state.jokerBusy) return;
    const item = QUESTIONS[state.questionIndex];
    const buttons = $$(".kqm-answer", $("#kqmAnswers"));
    const selected = buttons[index];
    if (!selected || selected.classList.contains("is-removed")) return;
    state.locked = true;
    game.dataset.phase = "answerSelected";
    selected.classList.add("is-selected");
    if (questionTier() === 1) {
      stopBackground();
      game.classList.add("is-suspense");
      setHostDialogue("suspense", { mood: "suspense", hostState: "suspense" });
      later(() => revealAnswer(index, item, buttons, selected), 320);
      return;
    }
    state.pendingAnswer = index;
    const finalQuestion = isFinalQuestion();
    $("#kqmAnswerConfirmation").classList.toggle("is-final", finalQuestion);
    $("#kqmAnswerConfirmationEyebrow").textContent = finalQuestion ? "POUR 1 000 KAFPOINTS" : "MOMENT DÉCISIF";
    $("#kqmAnswerConfirmationTitle").textContent = finalQuestion ? `${state.playerName}, est-ce ta dernière kafouille ?` : "C'est votre dernière kafouille ?";
    $("#kqmAnswerChange").textContent = finalQuestion ? "Je veux encore réfléchir" : "Changer de réponse";
    $("#kqmAnswerConfirm").textContent = finalQuestion ? "Oui, c'est ma dernière kafouille" : "Dernière kafouille";
    $("#kqmAnswerConfirmationChoice").textContent = `${LETTERS[index]} · ${item.answers[index]}`;
    $("#kqmAnswerConfirmation").hidden = false;
    if (finalQuestion) {
      setMood("suspense", `${state.playerName}, tu choisis la réponse ${LETTERS[index]}. Une dernière confirmation.`, "waiting");
    } else {
      setHostDialogue("answerSelected", {
        mood: "suspense",
        hostState: "waiting",
        vars: { selectedAnswer: `${LETTERS[index]} · ${item.answers[index]}` },
      });
    }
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
    const finalQuestion = isFinalQuestion();
    if (finalQuestion) {
      setMood("suspense", "Le choix est définitif. Le plateau retient son souffle…", "suspense");
      game.dataset.phase = "finalSuspense";
      buttons.forEach((button) => { button.disabled = true; });
      ["#kqmFifty", "#kqmAudienceButton", "#kqmPhone", "#kqmQuit"].forEach((selector) => { $(selector).disabled = true; });
      finalHaptic("warning");
    } else {
      setHostDialogue("suspense", { mood: "suspense", hostState: "suspense" });
      game.dataset.phase = "suspense";
    }
    game.classList.add("is-suspense");
    stopBackground();
    playEffect(finalQuestion ? "finalLastWord" : "lastWord", {
      volume: finalQuestion ? .98 : .9,
      maxDurationMs: finalQuestion ? 23000 : 0,
      fadeOutMs: finalQuestion ? 900 : 0,
      onEnded: () => {
        if (!finalQuestion) return revealAnswer(index, item, buttons, selected);
        game.dataset.phase = "finalSilence";
        writeHostLine("…");
        later(() => revealAnswer(index, item, buttons, selected), 850);
      },
    });
  }

  function changePendingAnswer() {
    if (state.pendingAnswer === null) return;
    $(`.kqm-answer[data-answer="${state.pendingAnswer}"]`)?.classList.remove("is-selected");
    clearPendingAnswer();
    state.locked = false;
    game.dataset.phase = isFinalQuestion() ? "finalAnswering" : "answering";
    if (isFinalQuestion()) setMood("hard", "Prends tout le temps nécessaire. Cette réponse vaut 1 000 Kafpoints.", "finalQuestion");
    else setHostDialogue("changeAnswer", { mood: questionTier() === 2 ? "neutral" : "hard", hostState: "waiting" });
  }

  function useFifty() {
    if (!canPlay() || state.locked || state.jokerBusy || state.used.fifty || game.dataset.screen !== "question") return;
    const item = QUESTIONS[state.questionIndex];
    const correct = item.correct;
    const wrong = activeAnswerIndexes().filter((index) => index !== correct);
    const configuredWrong = wrong.includes(item.fiftyWrong) ? item.fiftyWrong : null;
    const protectedSuggestion = wrong.includes(state.phoneSuggestion)
      ? state.phoneSuggestion
      : configuredWrong;
    const removableFirst = shuffle(wrong.filter((index) => index !== protectedSuggestion));
    const fallback = protectedSuggestion === null ? [] : [protectedSuggestion];
    const removed = [...removableFirst, ...fallback].slice(0, Math.min(2, wrong.length));
    state.used.fifty = true;
    state.jokerBusy = true;
    game.dataset.phase = "lifeline";
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmFifty").classList.add("is-used");
    $("#kqmFifty").disabled = true;
    showJokerOverlay("50:50", "Ordinateur, nous allons retirer deux mauvaises réponses");
    setHostDialogue("fiftyFifty", { mood: "neutral", hostState: "fifty" });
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
        game.dataset.phase = "answering";
        setHostDialogue("fiftyDone", { mood: "neutral", hostState: "asking" });
      } });
    }, 3500);
  }

  // Public vote: confident on easy questions, more and more divided as the difficulty rises.
  // The tempting wrong answer (the one 50:50 keeps) gathers the hesitant voters, and on hard
  // questions the public can even be fooled. Seeded by the question, so it is stable.
  function audiencePercentages(correct, activeIndexes) {
    const item = QUESTIONS[state.questionIndex] || {};
    const active = activeIndexes.length ? activeIndexes : [0, 1, 2, 3];
    const values = [0, 0, 0, 0];
    if (active.length === 1) { values[active[0]] = 100; return values; }
    let seed = 2166136261;
    for (const char of String(item.id ?? item.question ?? state.questionIndex) + active.join("")) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822507); seed = Math.imul(seed ^ (seed >>> 13), 3266489909); return ((seed ^= seed >>> 16) >>> 0) / 4294967296; };
    const level = Number.isFinite(Number(item.level)) ? Number(item.level) : state.questionIndex;
    const sourceShift = item.source === "expert" ? .08 : item.source === "enfant" ? -.1 : 0;
    const difficulty = Math.min(1, Math.max(0, level / 14 + sourceShift));
    const correctIsActive = active.includes(correct);
    const wrong = active.filter((index) => index !== correct);
    const decoy = wrong.includes(item.fiftyWrong) ? item.fiftyWrong : wrong[Math.floor(random() * wrong.length)];

    let correctShare = active.length === 2
      ? 95 - 40 * difficulty + (random() - .5) * 8
      : 88 - 46 * Math.pow(difficulty, 1.1) + (random() - .5) * 10;
    if (!correctIsActive) correctShare = 0;
    const remainder = 100 - correctShare;
    const shares = new Map();
    if (wrong.length === 1) shares.set(wrong[0], remainder);
    else if (wrong.length) {
      const decoyShare = remainder * (.35 + .2 * difficulty + random() * .08);
      shares.set(decoy, decoyShare);
      const others = wrong.filter((index) => index !== decoy);
      const weights = others.map(() => .6 + random());
      const total = weights.reduce((sum, value) => sum + value, 0);
      others.forEach((index, position) => shares.set(index, (remainder - decoyShare) * weights[position] / total));
    }
    // Trap: on questions where everyone hesitates, the tempting answer can come out on top.
    const trapChance = difficulty < .45 ? 0 : (.08 + .32 * (difficulty - .45)) * (active.length === 2 ? .5 : 1);
    if (correctIsActive && wrong.length && random() < trapChance) {
      const fooled = shares.get(decoy);
      shares.set(decoy, correctShare + 2 + random() * 8);
      correctShare = fooled;
    }
    // The phone call spreads in the room: its suggestion gains a few votes.
    if (Number.isInteger(state.phoneSuggestion) && active.includes(state.phoneSuggestion) && active.length > 1) {
      const boost = 3 + random() * 3;
      if (state.phoneSuggestion === correct) correctShare += boost; else shares.set(state.phoneSuggestion, shares.get(state.phoneSuggestion) + boost);
    }
    if (correctIsActive) shares.set(correct, correctShare);
    // Whole percentages that add up to 100, at least 1 % for any answer still in play.
    const entries = active.map((index) => ({ index, raw: Math.max(1, shares.get(index) || 0) }));
    const total = entries.reduce((sum, entry) => sum + entry.raw, 0);
    entries.forEach((entry) => { entry.value = Math.max(1, Math.floor(entry.raw / total * 100)); entry.rest = entry.raw / total * 100 - entry.value; });
    let missing = 100 - entries.reduce((sum, entry) => sum + entry.value, 0);
    entries.sort((left, right) => right.rest - left.rest);
    for (let position = 0; missing > 0; position = (position + 1) % entries.length, missing -= 1) entries[position].value += 1;
    for (let position = entries.length - 1; missing < 0; position = (position + entries.length - 1) % entries.length) { if (entries[position].value > 1) { entries[position].value -= 1; missing += 1; } }
    entries.forEach((entry) => { values[entry.index] = entry.value; });
    return values;
  }

  function renderAudienceChart(values, activeIndexes, pending = false) {
    const chart = $("#kqmAudience");
    game.classList.add("is-audience-visible");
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
    game.dataset.phase = "lifeline";
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmAudienceButton").classList.add("is-used");
    $("#kqmAudienceButton").disabled = true;
    $("#kqmAudience").hidden = true;
    game.classList.remove("is-audience-visible");
    setHostDialogue("audience", { mood: "neutral", hostState: "audience" });
    let resultsShown = false;
    const showResults = () => {
      if (resultsShown || jokerToken !== state.jokerToken) return;
      resultsShown = true;
      hideJokerOverlay();
      renderAudienceChart(values, activeIndexes);
      setHostDialogue("audienceDone", { mood: "neutral", hostState: "asking" });
    };
    const finishAudience = () => {
      if (jokerToken !== state.jokerToken) return;
      showResults();
      state.jokerToken += 1;
      state.jokerBusy = false;
      state.locked = false;
      game.dataset.phase = "answering";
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
    game.dataset.phase = "lifeline";
    state.locked = true;
    const jokerToken = ++state.jokerToken;
    $("#kqmPhone").classList.add("is-used");
    $("#kqmPhone").disabled = true;
    setHostDialogue("phoneAFriend", { mood: "neutral", hostState: "phone" });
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
      game.dataset.phase = "answering";
      playBackground();
    }, 11000);
  }

  function openRules() { $("#kqmRules").hidden = false; }
  function closeRules() { $("#kqmRules").hidden = true; }

  const safeText = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const formatProfileDate = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Date inconnue" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
  };
  const outcomeLabel = { victory: "Victoire", quit: "Abandon", defeat: "Défaite" };
  function renderLeaderboardProfile(profile) {
    const content = $("#kqmLeaderboardProfileContent");
    if (!content) return;
    const fallbackAvatar = "/assets/logos/immigre-production-logo.png";
    const avatar = safeText(profile.avatarUrl || fallbackAvatar);
    const games = Array.isArray(profile.games) ? profile.games : [];
    const stats = [
      ["Parties", profile.gamesPlayed],
      ["Bonnes réponses moy.", `${profile.averageCorrect}/15`],
      ["Meilleur score", `${profile.bestCorrect}/15`],
      ["Kafpoints gagnés", `${Number(profile.totalGain || 0).toLocaleString("fr-FR")} KP`],
    ];
    content.innerHTML = `<div class="kqm-profile-heading"><img data-kqm-avatar src="${avatar}" alt="" /><div><strong>${safeText(profile.displayName || profile.username)}</strong><small>@${safeText(profile.username)} · ${profile.gamesPlayed} partie${profile.gamesPlayed > 1 ? "s" : ""}</small><span>Dernière partie : ${safeText(formatProfileDate(profile.lastPlayedAt))}</span></div></div><div class="kqm-profile-stats">${stats.map(([label, value]) => `<div><small>${safeText(label)}</small><strong>${safeText(value)}</strong></div>`).join("")}</div><div class="kqm-profile-history"><div class="kqm-profile-history-title"><small>HISTORIQUE DES PARTIES</small><span>${games.length} dernières</span></div>${games.length ? `<ol>${games.map((game, index) => { const jokers = [game.jokers?.fifty ? "50:50" : "", game.jokers?.phone ? "ami" : "", game.jokers?.audience ? "public" : ""].filter(Boolean); const outcome = game.outcome || "defeat"; return `<li><b>#${games.length - index}</b><div><strong><span class="kqm-profile-outcome is-${safeText(outcome)}">${outcomeLabel[outcome] || "Partie"}</span> · ${Number(game.gain).toLocaleString("fr-FR")} KP</strong><small>${game.correctAnswers}/15 bonnes réponses · question ${game.reachedQuestion}/15 · palier ${game.reachedTier}${jokers.length ? ` · jokers : ${safeText(jokers.join(", "))}` : " · aucun joker"}</small><span>${safeText(formatProfileDate(game.createdAt))}</span></div></li>`; }).join("")}</ol>` : '<p class="kqm-leaderboard-empty">Aucune partie enregistrée.</p>'}</div>`;
    content.querySelector("[data-kqm-avatar]")?.addEventListener("error", (event) => { event.currentTarget.src = fallbackAvatar; });
  }
  async function openLeaderboardProfile(userId) {
    const modal = $("#kqmLeaderboardProfile"); const content = $("#kqmLeaderboardProfileContent");
    if (!modal || !content || !userId) return;
    $("#kqmLeaderboard").hidden = true;
    modal.hidden = false;
    content.innerHTML = '<p class="kqm-leaderboard-empty">Chargement du profil…</p>';
    try {
      const response = await fetch(`/api/kafpoints?view=kafmillion-profile&userId=${encodeURIComponent(userId)}`, { cache: "no-store", credentials: "same-origin" });
      const data = await response.json();
      if (!response.ok || !data.profile) throw new Error(data.error || "Profil indisponible.");
      renderLeaderboardProfile(data.profile);
    } catch (error) { content.innerHTML = `<p class="kqm-leaderboard-empty">${safeText(error.message)}</p>`; }
  }
  function closeLeaderboardProfile(showLeaderboard = true) {
    const modal = $("#kqmLeaderboardProfile");
    if (modal) modal.hidden = true;
    if (showLeaderboard && $("#kqmLeaderboard")) $("#kqmLeaderboard").hidden = false;
  }
  async function openLeaderboard() {
    const modal = $("#kqmLeaderboard"); const list = $("#kqmLeaderboardList");
    if (!modal || !list) return;
    closeLeaderboardProfile(false);
    modal.hidden = false; list.innerHTML = '<p class="kqm-leaderboard-empty">Chargement du classement…</p>';
    try {
      const response = await fetch("/api/kafpoints?view=kafmillion-leaderboard", { cache: "no-store", credentials: "same-origin" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Classement indisponible.");
      const fallbackAvatar = "/assets/logos/immigre-production-logo.png";
      list.innerHTML = data.leaderboard?.length ? data.leaderboard.map((entry) => `<article class="kqm-leaderboard-row ${entry.rank <= 3 ? "is-podium" : ""} is-rank-${Math.min(3, Number(entry.rank) || 4)}" data-kqm-player="${safeText(entry.userId)}" role="button" tabindex="0" aria-label="Ouvrir le profil de ${safeText(entry.displayName || entry.username)}"><b class="kqm-leaderboard-rank">${entry.rank}</b><div class="kqm-leaderboard-user"><img data-kqm-avatar loading="lazy" decoding="async" src="${safeText(entry.avatarUrl || fallbackAvatar)}" alt="" /><span><strong>${safeText(entry.displayName || entry.username)}</strong><small>@${safeText(entry.username)} · ${entry.gamesPlayed} partie${entry.gamesPlayed > 1 ? "s" : ""}</small></span></div><span class="kqm-leaderboard-stat"><small>Parties</small><strong>${Number(entry.gamesPlayed || 0).toLocaleString("fr-FR")}</strong></span><span class="kqm-leaderboard-stat"><small>Bonnes réponses moy.</small><strong>${Number(entry.averageCorrect || 0).toLocaleString("fr-FR")}/15</strong></span><span class="kqm-leaderboard-stat"><small>Meilleur score</small><strong>${Number(entry.bestCorrect || 0).toLocaleString("fr-FR")}/15</strong></span><span class="kqm-leaderboard-stat"><small>Kafpoints gagnés</small><strong>${Number(entry.totalGain || 0).toLocaleString("fr-FR")} KP</strong></span></article>`).join("") : '<p class="kqm-leaderboard-empty">Aucune partie officielle pour le moment. À toi d’ouvrir le classement.</p>';
      list.querySelectorAll("[data-kqm-avatar]").forEach((image) => image.addEventListener("error", (event) => { event.currentTarget.src = fallbackAvatar; }));
    } catch (error) { list.innerHTML = `<p class="kqm-leaderboard-empty">${safeText(error.message)}</p>`; }
  }
  function closeLeaderboard() { closeLeaderboardProfile(false); const modal = $("#kqmLeaderboard"); if (modal) modal.hidden = true; }

  function openThemePicker() {
    const panel = $("#kqmThemePanel");
    if (!panel) return;
    state.themePanelParent = panel.parentNode;
    state.themePanelNextSibling = panel.nextSibling;
    game.appendChild(panel);
    panel.classList.add("is-open");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    $("#kqmThemeOpen")?.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => $("#kqmThemeClose")?.focus());
  }

  function closeThemePicker(restoreFocus = true) {
    const panel = $("#kqmThemePanel");
    if (!panel?.classList.contains("is-open")) return;
    panel.classList.remove("is-open");
    panel.removeAttribute("role");
    panel.removeAttribute("aria-modal");
    const parent = state.themePanelParent;
    if (parent) {
      if (state.themePanelNextSibling?.parentNode === parent) parent.insertBefore(panel, state.themePanelNextSibling);
      else parent.appendChild(panel);
    }
    state.themePanelParent = null;
    state.themePanelNextSibling = null;
    $("#kqmThemeOpen")?.setAttribute("aria-expanded", "false");
    if (restoreFocus) $("#kqmThemeOpen")?.focus();
  }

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
    state.launchToken += 1;
    state.launchPending = false;
    state.startingGame = false;
    clearTimers();
    stopAllAudio();
    hideSoundPrompt();
    closeThemePicker(false);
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
    game.dataset.tier = "1";
    game.dataset.final = "false";
    delete game.dataset.result;
    if (state.experienceOpen) playIntroTheme();
    $("#kqmQuestionCounter").textContent = "0 / 15";
    setHostDialogue("menu", { mood: "neutral", hostState: "menu" });
    renderLadder();
    renderThemeSelector();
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
    setHostDialogue("intro", { mood: "neutral", hostState: "intro" });
    attemptIntroPlayback();
  }

  async function launchExperience() {
    if (!canPlay() || state.experienceOpen || state.soundPromptOpen || state.launchPending) return;
    const launchToken = ++state.launchToken;
    state.launchPending = true;
    clearTimers();
    stopAllAudio();
    try {
      await Promise.all([loadQuestionBank(), loadRewardStatus()]);
      if (launchToken !== state.launchToken || !canPlay()) return;
      showSoundPrompt();
    } catch (error) {
      console.error("Chargement de la banque Kafmillion impossible", error);
      setMood("wrong", "Impossible de charger les questions françaises. Vérifie ta connexion et réessaie.");
      // The page behind the game is hidden: say it and go back instead of leaving a blank screen.
      window.dispatchEvent(new CustomEvent("immigre:toast", { detail: { message: "Qui veut gagner des Kafpoints n'a pas pu se charger. Vérifie ta connexion.", tone: "error" } }));
      if (launchToken === state.launchToken) later(leaveGame, 0);
    } finally {
      if (launchToken === state.launchToken) state.launchPending = false;
    }
  }

  async function startGame() {
    if (!canPlay() || state.startingGame) return;
    state.startingGame = true;
    if (!state.experienceOpen) {
      await launchExperience();
      state.startingGame = false;
      return;
    }
    try {
      await loadQuestionBank();
    } catch (error) {
      console.error("Chargement de la banque Kafmillion impossible", error);
      setMood("wrong", "La banque française n'a pas pu être chargée.");
      state.startingGame = false;
      return;
    }
    closeThemePicker(false);
    clearTimers();
    stopAllAudio();
    QUESTIONS = createSessionQuestions();
    if (QUESTIONS.length !== 15) {
      setMood("wrong", "Les thèmes choisis ne couvrent pas les 15 niveaux. Modifie ta sélection.");
      state.startingGame = false;
      return;
    }
    try {
      await startRewardedRun();
    } catch (error) {
      state.runId = "";
      setMood("wrong", "Impossible de réserver cette partie rémunérable. Vérifie ta connexion puis réessaie.");
      state.startingGame = false;
      return;
    }
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    state.resultSubmitted = false;
    state.correctAnswers = 0;
    state.outcome = "defeat";
    resetJokers();
    game.classList.add("is-entering-game");
    showScreen("question");
    enterImmersive();
    renderQuestion();
    later(() => game.classList.remove("is-entering-game"), 760);
    state.startingGame = false;
  }

  function resetToMenu() {
    closeThemePicker(false);
    clearTimers();
    stopAllAudio();
    state.jokerToken += 1;
    state.jokerBusy = false;
    hideJokerOverlay();
    clearPendingAnswer();
    hideAbandonConfirmation();
    state.abandonQuestion = false;
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    state.runId = "";
    state.resultSubmitted = false;
    updateAbandonControl();
    showMenu();
  }

  function abandonGame() {
    if (!canPlay() || state.locked || state.jokerBusy || state.abandonQuestion || game.dataset.screen !== "question") return;
    clearPendingAnswer();
    state.abandonOpen = true;
    game.dataset.phase = "quitting";
    updateAbandonControl();
    $("#kqmAbandonConfirmation").hidden = false;
    setHostDialogue("quit", { mood: "suspense", hostState: "quit", vars: { amount: state.gain.toLocaleString("fr-FR") } });
  }

  function cancelAbandon() {
    hideAbandonConfirmation();
    state.abandonQuestion = false;
    game.dataset.phase = "answering";
    setHostDialogue("changeAnswer", { mood: questionTier() === 1 ? "easy" : questionTier() === 2 ? "neutral" : "hard", hostState: "asking" });
  }

  function confirmAbandon() {
    if (!state.abandonOpen || game.dataset.screen !== "question") return;
    hideAbandonConfirmation();
    state.abandonQuestion = true;
    state.pendingAnswer = null;
    state.locked = false;
    game.dataset.phase = "abandonChallenge";
    ["#kqmFifty", "#kqmAudienceButton", "#kqmPhone"].forEach((selector) => { $(selector).disabled = true; });
    setHostDialogue("abandonChallenge", {
      mood: "suspense",
      hostState: "waiting",
      fallback: "Pour la kafdingz, qu'est-ce que vous auriez choisi ?",
    });
  }

  $("#kqmAnswers").addEventListener("click", (event) => {
    const answer = event.target.closest("[data-answer]");
    if (answer) chooseAnswer(Number(answer.dataset.answer));
  });
  $("#kqmAnswerConfirm").addEventListener("click", confirmPendingAnswer);
  $("#kqmAnswerChange").addEventListener("click", changePendingAnswer);
  $("#kqmStart").addEventListener("click", startGame);
  $("#kqmPlayAgain").addEventListener("click", startGame);
  $("#kqmRestart").addEventListener("click", resetToMenu);
  $("#kqmFifty").addEventListener("click", useFifty);
  $("#kqmAudienceButton").addEventListener("click", useAudience);
  $("#kqmPhone").addEventListener("click", usePhone);
  $("#kqmQuit").addEventListener("click", abandonGame);
  $("#kqmAbandonCancel").addEventListener("click", cancelAbandon);
  $("#kqmAbandonConfirm").addEventListener("click", confirmAbandon);
  $("#kqmSoundOn").addEventListener("click", () => beginIntro(true));
  $("#kqmSoundOff").addEventListener("click", () => beginIntro(false));
  $("#kqmThemeSelector").addEventListener("change", (event) => {
    const input = event.target.closest('input[type="checkbox"]');
    if (!input || !THEME_CATEGORY_SET.has(input.value)) return;
    if (input.checked) state.selectedThemes.add(input.value);
    else state.selectedThemes.delete(input.value);
    saveSelectedThemes();
    renderThemeSelector();
  });
  $("#kqmThemeReset").addEventListener("click", () => {
    state.selectedThemes.clear();
    saveSelectedThemes();
    renderThemeSelector();
  });
  $("#kqmThemeGeneral").addEventListener("click", () => {
    state.selectedThemes.clear();
    saveSelectedThemes();
    renderThemeSelector();
    closeThemePicker();
  });
  $("#kqmThemeOpen").addEventListener("click", openThemePicker);
  $("#kqmThemeClose").addEventListener("click", () => closeThemePicker());
  $("#kqmSoundPromptClose").addEventListener("click", closeSoundPromptAndLeave);
  $("#kqmSoundToggle").addEventListener("click", () => setSoundEnabled(!state.soundEnabled));
  $("#kqmExit").addEventListener("click", handleExitRequest);
  $("#kqmRulesOpen").addEventListener("click", openRules);
  $("#kqmRulesClose").addEventListener("click", closeRules);
  $("#kqmRulesDone").addEventListener("click", closeRules);
  $("#kqmLeaderboardOpen")?.addEventListener("click", openLeaderboard);
  $("#kqmLeaderboardClose")?.addEventListener("click", closeLeaderboard);
  $("#kqmLeaderboardBackdrop")?.addEventListener("click", closeLeaderboard);
  $("#kqmLeaderboardList")?.addEventListener("click", (event) => {
    const row = event.target.closest("[data-kqm-player]");
    if (row) openLeaderboardProfile(row.dataset.kqmPlayer);
  });
  $("#kqmLeaderboardList")?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const row = event.target.closest("[data-kqm-player]");
    if (row) { event.preventDefault(); openLeaderboardProfile(row.dataset.kqmPlayer); }
  });
  $("#kqmLeaderboardProfileClose")?.addEventListener("click", () => closeLeaderboardProfile(false));
  $("#kqmLeaderboardProfileBack")?.addEventListener("click", () => { closeLeaderboardProfile(true); openLeaderboard(); });
  $("#kqmLeaderboardProfileBackdrop")?.addEventListener("click", () => closeLeaderboardProfile(false));
  $("#kqmRewardLimitClose")?.addEventListener("click", hideRewardLimitNotice);
  $("#kqmRewardLimitContinue")?.addEventListener("click", hideRewardLimitNotice);
  $("#kqmBonusRewardClose")?.addEventListener("click", hideDailyBonusNotice);
  $("#kqmBonusRewardContinue")?.addEventListener("click", hideDailyBonusNotice);
  $("#kqmExitConfirmationClose")?.addEventListener("click", hideExitConfirmation);
  $("#kqmExitConfirmationStay")?.addEventListener("click", hideExitConfirmation);
  $("#kqmExitConfirmationConfirm")?.addEventListener("click", confirmExitFromGame);
  $("#kqmRulesBackdrop").addEventListener("click", closeRules);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("#kqmThemePanel")?.classList.contains("is-open")) {
      event.preventDefault();
      closeThemePicker();
    }
  });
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
    else {
      state.launchToken += 1;
      state.launchPending = false;
      if (game.classList.contains("is-immersive")) exitImmersive();
      else hideSoundPrompt();
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && game.classList.contains("is-immersive") && game.dataset.screen === "question") game.classList.add("is-browser-fullscreen-exited");
  });

  window.addEventListener("immigre:authchange", (event) => { applyAccess(event.detail?.user || null); void loadRewardStatus(); });
  window.addEventListener("focus", refreshRewardStatusForCurrentDay);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") suspendForLifecycle();
    else { resumeFromLifecycleGesture(); refreshRewardStatusForCurrentDay(); }
  });
  window.addEventListener("pagehide", suspendForLifecycle);
  document.addEventListener("freeze", suspendForLifecycle);
  document.addEventListener("pointerdown", resumeFromLifecycleGesture, true);
  document.addEventListener("keydown", resumeFromLifecycleGesture, true);
  window.Capacitor?.Plugins?.App?.addListener?.("appStateChange", ({ isActive }) => {
    if (!isActive) suspendForLifecycle();
    else { resumeFromLifecycleGesture(); refreshRewardStatusForCurrentDay(); }
  });
  applyAccess(null);
  $("#kqmRewardCounter").textContent = "…";
  fetch("/api/community?view=session", { credentials: "same-origin", headers: { Accept: "application/json" } }).then((response) => response.ok ? response.json() : null).then((data) => { applyAccess(data?.user || null); if (data?.user) void loadRewardStatus(); }).catch(() => {});
  setSoundEnabled(true);
  state.selectedThemes = readSelectedThemes();
  resetToMenu();

  window.ImmigreKafmillion = {
    get enabled() { return canPlay(); },
    get questions() { return questionBank?.total || 6385; },
    gains: [...GAIN_LADDER]
  };
})();
