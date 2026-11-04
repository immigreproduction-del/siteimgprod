(() => {
  "use strict";

  const params = new URLSearchParams(location.search);
  // Chaque jeu a sa propre adresse (/al-marj-target, /juste-kafpoint), l'ancienne ?game= marche toujours.
  const GAME_PATHS = { "/al-marj-target": "al-marj", "/juste-kafpoint": "juste-kafpoint" };
  const requestedGame = GAME_PATHS[location.pathname.replace(/\/+$/, "")] || params.get("game") || "";
  const allowed = new Set(["luigi", "louisdegigi"]);
  const publicGames = new Set(["daily-kafmusic", "blindtest", "al-marj", "juste-kafpoint"]);
  const app = document.querySelector("#gamesApp");
  const lock = document.querySelector("#gameLock");
  const views = [...document.querySelectorAll("[data-game-view]")];
  const daily = { loaded: null, track: null, day: "", started: false, claimed: false, session: null, starting: null };
  const blind = { active: false, round: 0, score: 0, pool: [], current: null, answered: false, startedAt: 0, duration: 8500, timer: 0, nextTimer: 0, sound: true, token: 0 };

  const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const escapeHtml = (value) => String(value || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  const api = async (url, options) => { const response = await fetch(url, { credentials: "same-origin", ...options }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "Action impossible."); return data; };
  const dayKey = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };
  const dailyIndex = (day, length) => { let hash = 2166136261; for (const character of day) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); } return length ? Math.abs(hash >>> 0) % length : -1; };
  const shuffle = (items) => { const result = [...items]; for (let i = result.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; } return result; };
  const tracksForGames = (tracks) => tracks.filter((track) => track?.streamUrl && track.title);

  // Stage effects (neon studio, turntable, record): only classes and CSS variables, the game logic is unchanged.
  const dailyView = document.querySelector("#dailyKafmusicView");
  const blindView = document.querySelector("#blindtestView");
  const blindFx = { results: [], streak: 0 };
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const clock = (seconds) => { const value = Math.max(0, Math.floor(Number(seconds) || 0)); return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`; };
  function setBlindState(...states) {
    blindView?.classList.remove("is-playing", "is-revealed", "is-correct", "is-wrong", "is-finished", "is-counting");
    states.filter(Boolean).forEach((state) => blindView?.classList.add(state));
  }
  function renderBlindRounds() {
    const row = document.querySelector("#blindRounds");
    if (!row) return;
    const total = blind.pool.length || 10;
    row.innerHTML = Array.from({ length: total }, (_, index) => {
      const result = blindFx.results[index];
      const state = result === true ? "is-good" : result === false ? "is-bad" : index + 1 === blind.round && blind.active ? "is-now" : "";
      return `<i class="${state}"></i>`;
    }).join("");
  }
  function renderBlindStreak() {
    const badge = document.querySelector("#blindStreak");
    if (!badge) return;
    badge.hidden = blindFx.streak < 2;
    badge.textContent = `🔥 ${blindFx.streak} d’affilée`;
    badge.classList.remove("is-bump");
    void badge.offsetWidth;
    if (blindFx.streak >= 2) badge.classList.add("is-bump");
  }
  function confetti(host, count = 26) {
    if (!host || reducedMotion()) return;
    const colors = ["#ff6a3d", "#ffd46a", "#7dffb0", "#8fd0ff", "#ff5c8a", "#c34dff"];
    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement("i");
      piece.className = "game-confetti";
      piece.style.setProperty("--x", `${Math.random() * 100}%`);
      piece.style.setProperty("--drift", `${(Math.random() - .5) * 180}px`);
      piece.style.setProperty("--spin", `${(Math.random() - .5) * 900}deg`);
      piece.style.setProperty("--delay", `${Math.random() * 300}ms`);
      piece.style.background = colors[index % colors.length];
      host.append(piece);
      setTimeout(() => piece.remove(), 2600);
    }
  }
  function blindGrade(score, total) {
    const ratio = total ? score / total : 0;
    if (ratio >= .9) return { label: "Kafmaster", stars: 3 };
    if (ratio >= .6) return { label: "Oreille d’or", stars: 2 };
    if (ratio >= .3) return { label: "En rodage", stars: 1 };
    return { label: "Il faut réviser", stars: 0 };
  }

  // Titles are HLS streams: go through the site's player (hls.js fallback) instead of setting audio.src directly,
  // otherwise browsers without native HLS stay silent.
  function loadStream(audio, track) {
    const url = new URL(track.streamUrl, location.href).href;
    if (!window.ImmigreAudio) { audio.src = url; audio.load(); return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const ready = window.ImmigreAudio.attach(audio, { ...track, streamUrl: url }, reject, resolve);
      if (ready) resolve();
    });
  }

  function showMessage(text) { const status = document.querySelector("#dailyStatus, #blindFeedback"); if (status) status.textContent = text; }
  function showView() { views.forEach((view) => { view.hidden = view.dataset.gameView !== requestedGame; }); }

  async function checkAccess() {
    if (publicGames.has(requestedGame)) return true;
    const data = await api("/api/community?view=session");
    const user = data.user || null;
    return Boolean(user && [user.username, user.displayName].some((value) => allowed.has(normalize(value))));
  }

  async function loadTracks() { const data = await api("/api/tracks"); return tracksForGames(Array.isArray(data.tracks) ? data.tracks : []); }

  async function setupDaily() {
    const tracks = await loadTracks();
    const day = dayKey();
    daily.day = day;
    daily.track = tracks[dailyIndex(day, tracks.length)] || null;
    const artwork = document.querySelector("#dailyArtwork");
    const title = document.querySelector("#dailyTitle");
    const account = document.querySelector("#dailyAccount");
    const dayLabel = document.querySelector("#dailyDay");
    if (dayLabel) dayLabel.textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    if (!daily.track) { title.textContent = "Catalogue indisponible"; return; }
    artwork.src = daily.track.artwork || "/assets/icons/kafmusique-du-jour.gif";
    title.textContent = daily.track.title;
    account.textContent = daily.track.account || "Immigré Production";
    try { daily.claimed = Boolean((await api(`/api/kafpoints?view=daily-kafmusic&trackId=${encodeURIComponent(daily.track.id)}`)).claimed); } catch {}
    dailyView?.classList.toggle("is-claimed", daily.claimed);
  }

  async function claimDaily(sessionId) {
    if (!daily.track || daily.claimed || !sessionId) return;
    const status = document.querySelector("#dailyStatus");
    try {
      await api("/api/kafpoints", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "claim-daily-kafmusic", trackId: daily.track.id, listenSessionId: sessionId }) });
      daily.claimed = true;
      status.textContent = "Lecture terminée : +20 Kafpoints ajoutés.";
      dailyView?.classList.add("is-claimed", "is-rewarded");
      confetti(dailyView?.querySelector(".daily-panel"), 40);
    } catch { status.textContent = "La récompense n'a pas pu être validée."; }
  }

  async function startDailyListenSession() {
    if (!daily.track?.id || daily.session?.trackId === daily.track.id) return daily.session;
    if (daily.starting) return daily.starting;
    daily.starting = api("/api/community", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "listen-start", trackId: daily.track.id, source: "kafgames-daily" }) })
      .then((data) => {
        if (!data?.sessionId) return null;
        daily.session = { id: data.sessionId, trackId: daily.track.id, lastSentAt: 0, sending: false, invalidated: false };
        return daily.session;
      }).catch(() => null).finally(() => { daily.starting = null; });
    return daily.starting;
  }

  async function syncDailyListen(audio, force = false) {
    if (!daily.track?.id || !(Number(audio?.duration) > 0) || Number(audio?.currentTime) < 0 || (!force && audio.paused)) return;
    const session = daily.session || await startDailyListenSession();
    if (!session || session.invalidated || session.sending || (!force && Date.now() - session.lastSentAt < 9000)) return;
    session.sending = true;
    try {
      const data = await api("/api/community", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "listen-progress", sessionId: session.id, position: audio.currentTime, duration: audio.duration }) });
      session.lastSentAt = Date.now();
      session.invalidated = data?.invalidated === true;
      if (session.invalidated) return showMessage("Avance détectée. Relance le titre depuis le début pour valider.");
      if (data?.eligible) await claimDaily(session.id);
    } catch {} finally { session.sending = false; }
  }

  function bindDaily() {
    const audio = document.querySelector("#dailyAudio");
    const button = document.querySelector("#dailyStart");
    const progress = document.querySelector("#dailyProgress");
    button.addEventListener("click", async () => {
      if (!daily.track) return;
      if (daily.started && !audio.paused) { audio.pause(); daily.started = false; showMessage("Lecture en pause. Reprends quand tu veux."); return; }
      if (audio.ended) audio.currentTime = 0;
      try {
        if (!daily.loaded) { showMessage("Chargement du titre..."); button.disabled = true; daily.loaded = loadStream(audio, daily.track); }
        await daily.loaded;
        await audio.play(); daily.started = true; void startDailyListenSession(); showMessage("Lecture en cours. Ne passe pas le titre pour valider."); button.textContent = "Mettre en pause";
      } catch { daily.loaded = null; showMessage("Lecture impossible pour l’instant. Réessaie."); }
      finally { button.disabled = false; }
    });
    const currentTime = document.querySelector("#dailyCurrentTime");
    const totalTime = document.querySelector("#dailyDuration");
    audio.addEventListener("timeupdate", () => {
      progress.style.width = `${audio.duration ? Math.min(100, audio.currentTime / audio.duration * 100) : 0}%`;
      if (currentTime) currentTime.textContent = clock(audio.currentTime);
      if (totalTime && audio.duration) totalTime.textContent = clock(audio.duration);
      dailyView?.classList.toggle("is-past-half", Boolean(audio.duration) && audio.currentTime / audio.duration >= .5);
      void syncDailyListen(audio);
    });
    audio.addEventListener("playing", () => { dailyView?.classList.add("is-playing"); dailyView?.classList.remove("is-ended"); });
    audio.addEventListener("pause", () => { daily.started = false; button.textContent = "Reprendre la lecture"; dailyView?.classList.remove("is-playing"); });
    audio.addEventListener("ended", () => { daily.started = false; button.textContent = "Réécouter le titre"; dailyView?.classList.remove("is-playing"); dailyView?.classList.add("is-ended"); showMessage("Lecture terminée, validation en cours..."); void syncDailyListen(audio, true); });
  }

  function stopBlind() { blind.active = false; blind.token += 1; cancelAnimationFrame(blind.timer); clearTimeout(blind.nextTimer); document.querySelector("#blindAudio")?.pause(); }
  function renderBlindRound() {
    const options = document.querySelector("#blindAnswers");
    blind.options = shuffle([blind.current, ...shuffle(blind.pool.filter((track) => track.id !== blind.current.id)).slice(0, 3)]);
    blind.answered = false;
    blind.duration = Math.max(5200, 9000 - blind.round * 360);
    document.querySelector("#blindRound").textContent = `Manche ${blind.round} / ${blind.pool.length}`;
    document.querySelector("#blindScore").textContent = `${blind.score} point${blind.score > 1 ? "s" : ""}`;
    document.querySelector("#blindPrompt").textContent = "Quel est ce titre ?";
    document.querySelector("#blindFeedback").textContent = "Écoute bien l'extrait surprise.";
    document.querySelector("#blindArtwork").src = blind.current.artwork || "/assets/logos/immigre-production-logo-poster.png";
    document.querySelector("#blindStage").classList.remove("revealed");
    setBlindState();
    blindView?.style.setProperty("--blind-left", "1");
    renderBlindRounds();
    options.innerHTML = blind.options.map((track, index) => `<button type="button" data-answer="${escapeHtml(track.id)}" disabled><span>${String.fromCharCode(65 + index)}</span><strong>${escapeHtml(track.title)}</strong></button>`).join("");
    playBlindAudio();
  }
  function playBlindAudio() {
    const audio = document.querySelector("#blindAudio"); const token = ++blind.token; audio.pause(); audio.muted = !blind.sound; audio.volume = .82;
    audio.onloadedmetadata = () => { if (!blind.active || token !== blind.token) return; const duration = Number(audio.duration); if (Number.isFinite(duration) && duration > 22) { const start = Math.min(12, duration * .18); const end = Math.max(start, duration - Math.max(8, blind.duration / 1000 + 2)); audio.currentTime = start + Math.random() * Math.max(0, end - start); } audio.play().then(startBlindTimer).catch(() => showMessage("Appuie à nouveau pour lancer l'extrait.")); };
    audio.onended = () => answerBlind(""); loadStream(audio, blind.current).catch(() => { if (blind.active && token === blind.token) showMessage("Extrait indisponible, passe au suivant."); });
  }
  function startBlindTimer() { blind.startedAt = performance.now(); const deadline = blind.startedAt + blind.duration; const timer = document.querySelector("#blindTimer"); setBlindState("is-playing"); renderBlindRounds(); const update = () => { const remaining = Math.max(0, deadline - performance.now()); timer.style.width = `${remaining / blind.duration * 100}%`; blindView?.style.setProperty("--blind-left", (remaining / blind.duration).toFixed(3)); if (remaining <= 0) return answerBlind(""); blind.timer = requestAnimationFrame(update); }; document.querySelectorAll("#blindAnswers button").forEach((button) => { button.disabled = false; }); update(); }
  async function answerBlind(id) {
    if (!blind.active || blind.answered) return;
    const runId = blind.runId;
    const round = blind.round;
    blind.answered = true; cancelAnimationFrame(blind.timer); document.querySelector("#blindAudio")?.pause();
    let correct = id === blind.current.id;
    if (blind.runId) {
      try { correct = (await window.ImmigreGameResults.answerBlind(blind.runId, blind.round - 1, id)).result.isCorrect; }
      catch {
        if (!blind.active || blind.runId !== runId || blind.round !== round) return;
        const feedback = document.querySelector("#blindFeedback");
        feedback.innerHTML = 'Connexion interrompue. <button type="button">Réessayer</button>';
        feedback.querySelector("button").addEventListener("click", () => { blind.answered = false; void answerBlind(id); }, { once: true });
        return;
      }
      if (!blind.active || blind.runId !== runId || blind.round !== round) return;
    }
    if (correct) blind.score += 1;
    blindFx.results[blind.round - 1] = correct;
    blindFx.streak = correct ? blindFx.streak + 1 : 0;
    setBlindState("is-revealed", correct ? "is-correct" : "is-wrong");
    renderBlindRounds();
    renderBlindStreak();
    if (correct) confetti(blindView?.querySelector(".blindtest-panel"), blindFx.streak >= 3 ? 40 : 22);
    document.querySelector("#blindScore").textContent = `${blind.score} point${blind.score > 1 ? "s" : ""}`;
    document.querySelector("#blindPrompt").textContent = blind.current.title;
    document.querySelector("#blindFeedback").textContent = correct ? "Bonne réponse !" : "Raté. Voilà le titre qu'il fallait trouver.";
    document.querySelector("#blindStage").classList.add("revealed");
    document.querySelectorAll("#blindAnswers button").forEach((button) => { button.disabled = true; if (button.dataset.answer === blind.current.id) button.classList.add("correct"); else if (button.dataset.answer === id) button.classList.add("wrong"); });
    blind.nextTimer = setTimeout(nextBlind, 1300);
  }
  function nextBlind() { if (!blind.active) return; if (blind.round >= blind.pool.length) { finishBlind(); return; } blind.round += 1; blind.current = blind.pool[blind.round - 1]; renderBlindRound(); }
  async function finishBlind() {
    blind.active = false;
    document.querySelector("#blindAudio")?.pause();
    document.querySelector("#blindPrompt").textContent = `${blind.score} / ${blind.pool.length}`;
    const grade = blindGrade(blind.score, blind.pool.length);
    setBlindState("is-finished");
    blindView?.style.setProperty("--blind-stars", `"${"★".repeat(grade.stars)}${"☆".repeat(3 - grade.stars)}"`);
    document.querySelector("#blindFeedback").dataset.grade = grade.label;
    renderBlindRounds();
    if (grade.stars >= 2) confetti(blindView?.querySelector(".blindtest-panel"), 60);
    document.querySelector("#blindFeedback").textContent = blind.score >= 8 ? "Kafmaster. Tes oreilles sont homologuées." : "Partie terminée. Rejoue pour améliorer ton score.";
    document.querySelector("#blindAnswers").innerHTML = "";
    document.querySelector("#blindStart").hidden = false;
    document.querySelector("#blindStart").textContent = "Rejouer";
    try {
      const data = await window.ImmigreGameResults.submitBlind(blind.runId, blind.userId);
      if (!data) return;
      const awarded = Number(data.reward?.awarded || 0);
      document.querySelector("#blindFeedback").textContent = awarded > 0
        ? `Score enregistré : +${awarded} Kafpoints.`
        : data.reward?.capped
          ? "Score enregistré. Limite quotidienne de Kafpoints atteinte."
          : "Score enregistré dans le classement.";
      void loadBlindBoard(true);
    } catch (error) {
      document.querySelector("#blindFeedback").textContent = "Résultat conservé. Il sera envoyé au retour de la connexion.";
    }
  }
  async function startBlind() { const tracks = await loadTracks(); if (tracks.length < 4) { showMessage("Les titres sont encore en préparation."); return; } const issued = await window.ImmigreGameResults.startBlind(); stopBlind(); blind.active = true; blind.round = 0; blind.score = 0; blind.runId = issued?.runId || ""; blind.userId = issued?.userId || ""; blind.pool = issued?.questions || shuffle(tracks).slice(0, 10); blindFx.results = []; blindFx.streak = 0; renderBlindStreak(); document.querySelector("#blindStart").hidden = true; renderBlindRounds(); const feedback = document.querySelector("#blindFeedback"); const countdown = document.querySelector("#blindCountdown"); let count = 3; setBlindState("is-counting"); const tick = () => { if (!blind.active) return; feedback.textContent = count > 0 ? `Début dans ${count}...` : "C'est parti !"; if (countdown) { countdown.hidden = false; const number = countdown.querySelector("strong"); number.textContent = count > 0 ? String(count) : "GO"; number.classList.remove("is-tick"); void number.offsetWidth; number.classList.add("is-tick"); } if (count <= 0) { setTimeout(() => { if (countdown) countdown.hidden = true; }, 450); return nextBlind(); } count -= 1; setTimeout(tick, 700); }; tick(); }
  // Kafchampions: same board as the app (community-suite), kept 60 s in sessionStorage to spare D1 reads.
  const boardCacheKey = "immigre-kafchampions";
  const blindTime = (ms) => `${(Math.max(0, Number(ms) || 0) / 1000).toFixed(2)} s`;
  async function loadBlindBoard(force = false) {
    const list = document.querySelector("#blindBoard");
    if (!list) return;
    let data = null;
    try { const cached = JSON.parse(sessionStorage.getItem(boardCacheKey) || "null"); if (!force && cached && Date.now() - cached.at < 60_000) data = cached.data; } catch {}
    if (!data) {
      try { data = await api("/api/community-suite?view=blindtest-scores", { cache: "no-store" }); try { sessionStorage.setItem(boardCacheKey, JSON.stringify({ at: Date.now(), data })); } catch {} }
      catch (error) { list.innerHTML = `<p class="status">${escapeHtml(error.message)}</p>`; return; }
    }
    const scores = Array.isArray(data.scores) ? data.scores : [];
    const me = data.user?.id || "";
    list.innerHTML = scores.length ? scores.slice(0, 10).map((score) => {
      const initial = escapeHtml(String(score.displayName || score.username || "K").slice(0, 1).toUpperCase());
      const avatar = score.avatarUrl ? `<img src="${escapeHtml(score.avatarUrl)}" alt="" loading="lazy" decoding="async" />` : `<span>${initial}</span>`;
      const frame = score.kafFrameImage ? `<img class="blind-board-frame" src="${escapeHtml(score.kafFrameImage)}" alt="" loading="lazy" decoding="async" />` : "";
      const games = Number(score.gamesPlayed || 0);
      return `<article class="${score.userId === me ? "is-me" : ""}" data-rank="${Number(score.rank) || ""}"><b>${Number(score.rank) || ""}</b><span class="blind-board-avatar">${avatar}${frame}</span><div><strong>${escapeHtml(score.displayName || score.username)}</strong><small>${games} partie${games > 1 ? "s" : ""}${score.bestTimeMs ? ` · ${blindTime(score.bestTimeMs)}` : ""}</small></div><em>${Number(score.bestScore || 0)}<small>/10</small></em></article>`;
    }).join("") : `<div class="blind-board-empty"><span>?</span><strong>Aucun Kafchampion</strong><small>Le premier score t'attend.</small></div>`;
  }

  function bindBlind() { document.querySelector("#blindStart").addEventListener("click", startBlind); document.querySelector("#blindAnswers").addEventListener("click", (event) => { const answer = event.target.closest("[data-answer]"); if (answer) answerBlind(answer.dataset.answer); }); document.querySelector("#blindSound").addEventListener("click", (event) => { blind.sound = !blind.sound; event.currentTarget.setAttribute("aria-pressed", String(blind.sound)); event.currentTarget.textContent = blind.sound ? "♪" : "×"; const audio = document.querySelector("#blindAudio"); audio.muted = !blind.sound; }); }


  // Ouvert par-dessus la page Jeux (games-frame.js) : « retour » ferme le calque au lieu de recharger le site dedans.
  const embedded = params.get("embed") === "1" && window.parent !== window;
  function leave() {
    if (embedded) window.parent.postMessage("immigre-game-close", location.origin);
    else location.assign("/game");
  }
  if (embedded) document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href="/game"]');
    if (!link) return;
    event.preventDefault();
    leave();
  }, true);

  // Sans accélération graphique (désactivée dans Chrome, ou carte graphique refusée), chaque calque plein écran
  // du décor est redessiné par le processeur : le jeu rame. On le repère via le moteur WebGL et on allège le décor.
  function softwareRendering() {
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      if (!gl) return true;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /swiftshader|software|basic render|llvmpipe|microsoft basic/i.test(renderer);
    } catch { return true; }
  }

  // Filet de sécurité : si le jeu rame quand même (menu ou partie), on mesure les images et on allège tout seul.
  function watchFrames() {
    let times = [];
    let last = 0;
    const tick = (now) => {
      if (document.body.classList.contains("amt-lite")) return;
      const screen = document.querySelector(".amt")?.dataset.screen;
      if (last && !document.hidden && (screen === "menu" || screen === "play")) times.push(now - last);
      else if (screen === "intro") times = [];
      last = now;
      if (times.length >= 90) {
        const slow = times.filter((time) => time > 28).length;
        if (slow > times.length * .2) document.body.classList.add("amt-lite");
        times = [];
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Al Marj sur PC : le menu de l'app (une colonne de téléphone) est rangé en deux colonnes,
  // titre et départ à gauche, dossier de mission à droite (voir al-marj-web.css).
  function webAlMarj() {
    const menu = document.querySelector(".amt-menu");
    if (!menu || menu.classList.contains("is-web")) return;
    // Firefox : mesuré à 16 images/s en partie avec le décor complet, même avec la carte graphique (son moteur
    // recalcule le filtre de la carte et les calques animés au-dessus) ; fluide en mode allégé. Sa détection
    // WebGL annonce la carte graphique même quand il dessine sans elle : on ne s'y fie pas.
    const firefox = /firefox\//i.test(navigator.userAgent);
    if (params.get("lite") === "1" || (params.get("lite") !== "0" && (firefox || softwareRendering()))) document.body.classList.add("amt-lite");
    else if (params.get("lite") !== "0") watchFrames();
    const right = new Set([".amt-legend", ".amt-tip", ".amt-tiers", ".amt-board"].map((selector) => menu.querySelector(selector)));
    const kids = [...menu.children];
    const sides = kids.map((kid, index) => right.has(kid) || (kid.matches(".amt-h") && right.has(kids[index + 1])));
    const columns = ["amt-col amt-col-left", "amt-col amt-col-right"].map((className) => Object.assign(document.createElement("div"), { className }));
    kids.forEach((kid, index) => columns[sides[index] ? 1 : 0].append(kid));
    columns.forEach((column) => [...column.children].forEach((kid, index) => kid.style.setProperty("--i", index)));
    menu.append(...columns);
    menu.classList.add("is-web");
    [...(document.querySelector(".amt-end")?.children || [])].forEach((kid, index) => kid.style.setProperty("--i", index));
  }

  async function boot() {
    if (!views.some((view) => view.dataset.gameView === requestedGame)) { location.replace("/game"); return; }
    let canPlay = false;
    try { canPlay = await checkAccess(); } catch {}
    if (!canPlay) { app.hidden = true; lock.hidden = false; return; }
    showView();
    if (requestedGame === "daily-kafmusic") { bindDaily(); await setupDaily(); }
    if (requestedGame === "blindtest") { bindBlind(); void loadBlindBoard(); }
    // Like QVGDK: the game opens straight away (if the browser holds the sound back, the intro plays muted).
    if (requestedGame === "al-marj") { window.ImmigreAlMarj?.open({ onClose: leave, fullMotion: true }); webAlMarj(); }
  }
  boot();
})();
