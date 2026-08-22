(() => {
  "use strict";

  const PUBLIC_ENABLED = false;
  const PRIVATE_TESTERS = new Set(["luigi", "louisdegigi"]);
  const GAIN_LADDER = [0, 1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 1000];
  const SAFETY_GAINS = new Set([20, 100, 400]);
  const LETTERS = ["A", "B", "C", "D"];
  const QUESTIONS = [
    { difficulty: "Question d'échauffement", question: "Combien de lettres contient le mot « Kaf » ?", answers: ["2", "3", "4", "Ça dépend du café"], correct: 1 },
    { difficulty: "Question facile", question: "Quelle planète est surnommée la planète rouge ?", answers: ["Mars", "Vénus", "Jupiter", "Al Marj"], correct: 0 },
    { difficulty: "Question facile", question: "Dans un stream, que signifie généralement « AFK » ?", answers: ["À fond Kaf", "Absent du clavier", "Audio fortement compressé", "Aucune faute connue"], correct: 1 },
    { difficulty: "Question raisonnable", question: "Quel océan sépare principalement l'Europe de l'Amérique ?", answers: ["Pacifique", "Indien", "Atlantique", "La Manche"], correct: 2 },
    { difficulty: "Question raisonnable", question: "Si un titre dure 3 min 20 s, combien dure-t-il en secondes ?", answers: ["180", "190", "200", "220"], correct: 2 },
    { difficulty: "Premier palier", question: "Qui a écrit Les Misérables ?", answers: ["Victor Hugo", "Émile Zola", "Molière", "Kavinsky"], correct: 0 },
    { difficulty: "Question kommu", question: "Quel bouton relance normalement une lecture mise en pause ?", answers: ["Lecture", "Supprimer", "Panier", "Mentions légales"], correct: 0 },
    { difficulty: "Ça commence à chauffer", question: "Quelle est la capitale de l'Australie ?", answers: ["Sydney", "Melbourne", "Canberra", "Perth"], correct: 2 },
    { difficulty: "Question piégeuse", question: "Combien de mois possèdent au moins 28 jours ?", answers: ["1", "2", "6", "12"], correct: 3 },
    { difficulty: "Deuxième palier", question: "Quel élément chimique porte le symbole Fe ?", answers: ["Fluor", "Fer", "Francium", "Fermium"], correct: 1 },
    { difficulty: "Question difficile", question: "En informatique, combien de bits composent généralement un octet ?", answers: ["4", "8", "10", "16"], correct: 1 },
    { difficulty: "Question très difficile", question: "Quel traité signé en 1957 institue la CEE ?", answers: ["Traité de Rome", "Traité de Paris", "Traité de Lisbonne", "Traité de Kaf"], correct: 0 },
    { difficulty: "Palier de sécurité", question: "Quel physicien a formulé le principe d'incertitude ?", answers: ["Bohr", "Heisenberg", "Feynman", "Dirac"], correct: 1 },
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
    immersiveNextSibling: null
  };

  const game = $("#kqmGame");
  if (!game) return;

  const normalizeIdentity = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const canPlay = () => PUBLIC_ENABLED || state.betaAccess;
  const questionGain = (index) => GAIN_LADDER[Math.min(index + 1, GAIN_LADDER.length - 1)];

  function applyAccess(user) {
    const identities = [user?.username, user?.displayName].map(normalizeIdentity);
    state.betaAccess = identities.some((identity) => PRIVATE_TESTERS.has(identity));
    const allowed = canPlay();
    game.classList.toggle("is-locked", !allowed);
    $("#kqmStart").disabled = !allowed;
    $("#kqmStart").innerHTML = allowed ? "<span>▶</span> Entrer sur le plateau" : "<span>▶</span> Bientôt disponible";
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
      if (blockingPopup) return window.setTimeout(show, 1200);
      popup.hidden = false;
      document.body.classList.add("kqm-announcement-open");
    };
    window.setTimeout(show, 1200);
  }

  function setMood(mood, line) {
    game.dataset.mood = mood;
    if (line) $("#kqmPresenterLine").textContent = line;
  }

  function showScreen(name) {
    game.dataset.screen = name;
    $("#kqmWelcomeScreen").hidden = name !== "welcome";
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
    state.used = { fifty: false, audience: false, phone: false };
    $("#kqmFifty").classList.remove("is-used");
    $("#kqmAudienceButton").classList.remove("is-used");
    $("#kqmFifty").disabled = false;
    $("#kqmAudienceButton").disabled = false;
  }

  function renderQuestion() {
    const item = QUESTIONS[state.questionIndex];
    state.locked = false;
    game.classList.remove("is-correct", "is-wrong", "is-suspense");
    $("#kqmQuestionCounter").textContent = `${state.questionIndex + 1} / ${QUESTIONS.length}`;
    $("#kqmDifficulty").textContent = item.difficulty;
    $("#kqmCurrentGain").textContent = `${questionGain(state.questionIndex).toLocaleString("fr-FR")} KP`;
    $("#kqmQuestionText").textContent = item.question;
    $("#kqmAudience").hidden = true;
    $("#kqmAnswers").innerHTML = item.answers.map((answer, index) => `<button class="kqm-answer" type="button" data-answer="${index}"><b>${LETTERS[index]}</b><span>${answer}</span></button>`).join("");
    setMood(state.questionIndex < 5 ? "easy" : state.questionIndex < 11 ? "neutral" : "hard", state.questionIndex < 5 ? "On commence doucement. Enfin, normalement." : state.questionIndex < 11 ? "Réfléchis bien. Je lis la réponse sur ma feuille." : "Là, même le présentateur commence à transpirer.");
    renderLadder();
  }

  function securedGainAfterFailure() {
    return [...SAFETY_GAINS].filter((gain) => gain <= state.gain).sort((a, b) => b - a)[0] || 0;
  }

  function finish(reason, gain) {
    state.locked = true;
    showScreen("finish");
    $("#kqmFinishTitle").textContent = `Tu repars avec ${gain.toLocaleString("fr-FR")} KP`;
    $("#kqmFinishCopy").textContent = reason;
    $("#kqmQuestionCounter").textContent = "FIN";
    setMood(gain >= 500 ? "correct" : gain > 0 ? "neutral" : "wrong", gain >= 500 ? "C'est une performance kaflégendaire." : gain > 0 ? "Tu repars avec quelque chose. C'est déjà beau." : "Le silence du plateau est assez impressionnant.");
    renderLadder();
  }

  function chooseAnswer(index) {
    if (!canPlay() || state.locked) return;
    const item = QUESTIONS[state.questionIndex];
    const buttons = $$(".kqm-answer", $("#kqmAnswers"));
    const selected = buttons[index];
    if (!selected || selected.classList.contains("is-removed")) return;
    state.locked = true;
    selected.classList.add("is-selected");
    setMood("suspense", "C'est ton dernier mot ? Le faux suspense est bien réel.");
    game.classList.add("is-suspense");
    window.setTimeout(() => {
      buttons[item.correct]?.classList.add("is-correct");
      if (index !== item.correct) selected.classList.add("is-wrong");
      game.classList.remove("is-suspense");
      if (index === item.correct) {
        state.gain = questionGain(state.questionIndex);
        if (SAFETY_GAINS.has(state.gain)) state.securedGain = state.gain;
        setMood("correct", "Bonne réponse. La kommu peut respirer.");
        game.classList.add("is-correct");
        window.setTimeout(() => {
          state.questionIndex += 1;
          if (state.questionIndex >= QUESTIONS.length) finish("Tu as franchi toute la montagne des gains.", 1000);
          else renderQuestion();
        }, 1350);
      } else {
        setMood("wrong", "Mauvaise réponse. La feuille ne ment jamais.");
        game.classList.add("is-wrong");
        window.setTimeout(() => finish("Une mauvaise réponse te ramène à ton dernier palier de sécurité.", securedGainAfterFailure()), 1500);
      }
    }, 1500);
  }

  function useFifty() {
    if (!canPlay() || state.locked || state.used.fifty || game.dataset.screen !== "question") return;
    const correct = QUESTIONS[state.questionIndex].correct;
    const wrong = [0, 1, 2, 3].filter((index) => index !== correct).sort(() => Math.random() - .5).slice(0, 2);
    wrong.forEach((index) => $(`.kqm-answer[data-answer="${index}"]`)?.classList.add("is-removed"));
    state.used.fifty = true;
    $("#kqmFifty").classList.add("is-used");
    $("#kqmFifty").disabled = true;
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
    if (!canPlay() || state.locked || state.used.audience || game.dataset.screen !== "question") return;
    const values = audiencePercentages(QUESTIONS[state.questionIndex].correct);
    $("#kqmAudience").innerHTML = values.map((value, index) => `<div><i style="height:${value}%"></i><b>${value}%</b><span>${LETTERS[index]}</span></div>`).join("");
    $("#kqmAudience").hidden = false;
    state.used.audience = true;
    $("#kqmAudienceButton").classList.add("is-used");
    $("#kqmAudienceButton").disabled = true;
    setMood("neutral", "Le public a voté. Rien ne garantit qu'il soit compétent.");
  }

  async function enterImmersive() {
    if (!canPlay()) return;
    window.ImmigreHub?.pause?.();
    state.immersiveParent = game.parentNode;
    state.immersiveNextSibling = game.nextSibling;
    document.body.appendChild(game);
    game.classList.add("is-immersive");
    document.body.classList.add("kqm-immersive");
    try { if (!document.fullscreenElement && game.requestFullscreen) await game.requestFullscreen({ navigationUI: "hide" }); } catch {}
  }

  async function exitImmersive() {
    game.classList.remove("is-immersive");
    document.body.classList.remove("kqm-immersive");
    if (document.fullscreenElement === game && document.exitFullscreen) { try { await document.exitFullscreen(); } catch {} }
    const parent = state.immersiveParent;
    if (parent) {
      if (state.immersiveNextSibling?.parentNode === parent) parent.insertBefore(game, state.immersiveNextSibling);
      else parent.appendChild(game);
    }
  }

  function startGame() {
    if (!canPlay()) return;
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    resetJokers();
    showScreen("question");
    enterImmersive().then(renderQuestion);
  }

  function resetToWelcome() {
    state.questionIndex = 0;
    state.gain = 0;
    state.securedGain = 0;
    showScreen("welcome");
    setMood("neutral", "Bienvenue. Enfin, quand le jeu sera prêt.");
    renderLadder();
  }

  $("#kqmAnswers").addEventListener("click", (event) => {
    const answer = event.target.closest("[data-answer]");
    if (answer) chooseAnswer(Number(answer.dataset.answer));
  });
  $("#kqmStart").addEventListener("click", startGame);
  $("#kqmRestart").addEventListener("click", resetToWelcome);
  $("#kqmFifty").addEventListener("click", useFifty);
  $("#kqmAudienceButton").addEventListener("click", useAudience);
  $("#kqmQuit").addEventListener("click", () => { if (canPlay() && game.dataset.screen === "question") finish("Tu as préféré sécuriser tes gains actuels.", state.gain); });
  $("#kqmExit").addEventListener("click", exitImmersive);
  window.addEventListener("immigre:viewchange", (event) => { if (event.detail?.view !== "kafmillion" && game.classList.contains("is-immersive")) exitImmersive(); });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && game.classList.contains("is-immersive")) exitImmersive(); });

  window.addEventListener("immigre:authchange", (event) => applyAccess(event.detail?.user || null));
  applyAccess(null);
  setupAnnouncement();
  fetch("/api/community?view=session", { credentials: "same-origin", headers: { Accept: "application/json" } }).then((response) => response.ok ? response.json() : null).then((data) => applyAccess(data?.user || null)).catch(() => {});
  resetToWelcome();

  window.ImmigreKafmillion = {
    get enabled() { return canPlay(); },
    questions: QUESTIONS.length,
    gains: [...GAIN_LADDER]
  };
})();
