/* Al Marj Target : 45 secondes, 3 vagues, des cibles qui surgissent dans Al Marj.
   Touche les têtes, enchaîne pour le combo, attrape les bonus, laisse les barils tranquilles.
   Le score est recalculé par le serveur (al-marj-core.js) avant de donner les KP. */
(() => {
  "use strict";
  const Core = window.AlMarjCore;
  if (!Core) return;
  const ASSET = "/assets/minigame/";
  const IMAGES = { face: `${ASSET}target-face.png`, moving: `${ASSET}target-face.png`, dunk: `${ASSET}bonus-dunk.png`, sniper: `${ASSET}bonus-sniper.png` };
  const BARREL = `<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="amtBarrel" x1="0" x2="1"><stop offset="0" stop-color="#7a130d"/><stop offset=".45" stop-color="#e2321f"/><stop offset="1" stop-color="#6d0f0a"/></linearGradient></defs><rect x="6" y="4" width="52" height="72" rx="9" fill="url(#amtBarrel)"/><rect x="4" y="16" width="56" height="5" rx="2" fill="#3b0805"/><rect x="4" y="59" width="56" height="5" rx="2" fill="#3b0805"/><path d="M32 29l9 16H23z" fill="#ffd32e" stroke="#3b0805" stroke-width="2" stroke-linejoin="round"/><rect x="31" y="34" width="2" height="6" fill="#3b0805"/><rect x="31" y="41.5" width="2" height="2" fill="#3b0805"/></svg>`;
  const WAVE_TITLES = ["", "VAGUE 2 · ÇA ACCÉLÈRE", "VAGUE 3 · DERNIER ASSAUT"];
  const COUNT_MS = 3000;

  let root = null;
  let game = null;
  let frame = 0;
  let audio = null;
  let options = {};
  let profile = { me: null, leaderboard: [] };
  const MUTE_KEY = "immigre-almarj-muted";
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch {}

  const $ = (selector) => root?.querySelector(selector);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const format = (value) => Math.round(value).toLocaleString("fr-FR");
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const haptic = (kind) => {
    if (window.ImmigreV2Polish?.haptic) return window.ImmigreV2Polish.haptic(kind);
    try { navigator.vibrate?.(kind === "heavy" ? 40 : 10); } catch {}
  };

  async function api(body) {
    const response = await fetch("/api/al-marj", body
      ? { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }
      : { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || "Al Marj indisponible."), { status: response.status });
    return data;
  }

  // ---------- Son : un tir synthétisé (aucun fichier à charger) et les sons d'Al Marj ----------
  function sound() {
    if (audio) return audio;
    const Context = window.AudioContext || window.webkitAudioContext;
    const context = Context ? new Context() : null;
    let noise = null;
    if (context) {
      noise = context.createBuffer(1, context.sampleRate * .25, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length) ** 2;
    }
    const clip = (name) => { const element = new Audio(`${ASSET}${name}`); element.preload = "auto"; return element; };
    audio = { context, noise, start: clip("ouibiensur.mp3"), dunk: clip("dunkenchun.mp3"), sniper: clip("sniper.mp3") };
    return audio;
  }
  function play(name) {
    if (muted) return;
    const element = audio?.[name];
    if (!element) return;
    try { element.currentTime = 0; element.play()?.catch(() => {}); } catch {}
  }
  function shot(kind = "hit") {
    if (muted) return;
    const context = audio?.context;
    if (!context || context.state !== "running") return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = audio.noise;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = kind === "miss" ? 900 : kind === "boom" ? 220 : 1800;
    filter.Q.value = kind === "boom" ? .6 : 1.4;
    const gain = context.createGain();
    gain.gain.setValueAtTime(kind === "miss" ? .18 : kind === "boom" ? .9 : .5, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + (kind === "boom" ? .5 : .14));
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + .55);
    if (kind === "miss") return;
    const thump = context.createOscillator();
    const thumpGain = context.createGain();
    thump.frequency.setValueAtTime(kind === "boom" ? 90 : kind === "gold" ? 880 : 160, now);
    thump.frequency.exponentialRampToValueAtTime(kind === "gold" ? 1760 : 40, now + .12);
    thumpGain.gain.setValueAtTime(kind === "gold" ? .18 : .35, now);
    thumpGain.gain.exponentialRampToValueAtTime(.001, now + .16);
    thump.connect(thumpGain).connect(context.destination);
    thump.start(now);
    thump.stop(now + .18);
  }
  function tick(high = false) {
    if (muted) return;
    const context = audio?.context;
    if (!context || context.state !== "running") return;
    const now = context.currentTime;
    const beep = context.createOscillator();
    const gain = context.createGain();
    beep.frequency.value = high ? 1320 : 880;
    gain.gain.setValueAtTime(.12, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .09);
    beep.connect(gain).connect(context.destination);
    beep.start(now);
    beep.stop(now + .1);
  }

  // ---------- Écrans ----------
  function build() {
    root = document.createElement("div");
    root.className = "amt";
    root.dataset.screen = "menu";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Al Marj Target");
    root.innerHTML = `
      <div class="amt-world" aria-hidden="true"><img class="amt-map" src="${ASSET}al-marj.jpg" alt="" /><i class="amt-sun"></i><i class="amt-dust"></i></div>
      <div class="amt-field" data-amt-field></div>
      <div class="amt-fx" data-amt-fx aria-hidden="true"></div>
      <div class="amt-scope" aria-hidden="true"><span>MODE SNIPER · x2</span></div>
      <header class="amt-hud">
        <button type="button" class="amt-close" data-amt-close aria-label="Quitter">×</button>
        <div class="amt-score"><small>SCORE</small><strong data-amt-score>0</strong><em data-amt-best></em></div>
        <button type="button" class="amt-mute" data-amt-mute aria-label="Couper le son" aria-pressed="false">♪</button>
        <div class="amt-clock"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle class="amt-clock-left" cx="22" cy="22" r="19" pathLength="100" data-amt-ring /></svg><b data-amt-time>45</b></div>
      </header>
      <div class="amt-combo" data-amt-combo><b data-amt-multi>x1</b><span><i data-amt-combo-bar></i></span><small data-amt-combo-text>COMBO 0</small></div>
      <div class="amt-banner" data-amt-banner aria-live="polite"></div>
      <section class="amt-panel amt-menu">
        <div class="amt-logo"><small>IMMIGRÉ GAMES</small><h1>AL MARJ<span>TARGET</span></h1></div>
        <p class="amt-pitch">45 secondes · 3 vagues. Touche tout ce qui surgit… sauf les barils.</p>
        <ul class="amt-legend">
          <li><img src="${IMAGES.face}" alt="" /><b>+10</b><small>Cible</small></li>
          <li class="is-gold"><img src="${IMAGES.dunk}" alt="" /><b>+50</b><small>Dunk</small></li>
          <li class="is-blue"><img src="${IMAGES.sniper}" alt="" /><b>x2</b><small>Sniper 5 s</small></li>
          <li class="is-red">${BARREL}<b>−30</b><small>Baril</small></li>
        </ul>
        <p class="amt-tip">Enchaîne sans rater : combo jusqu'à <b>x4</b>.</p>
        <div class="amt-me" data-amt-me></div>
        <button type="button" class="amt-play" data-amt-play>JOUER</button>
        <ol class="amt-tiers">${Core.TIERS.map((tier) => `<li><b>${format(tier.score)}</b><small>+${tier.kp} KP</small></li>`).join("")}</ol>
        <section class="amt-board"><h2>Classement</h2><ol data-amt-board><li class="is-empty">Chargement…</li></ol></section>
      </section>
      <section class="amt-panel amt-pause"><small>PAUSE</small><strong>Mission en attente</strong><p>Le chrono est arrêté.</p><button type="button" class="amt-play" data-amt-resume>REPRENDRE</button></section>
      <section class="amt-panel amt-count" aria-live="assertive"><strong data-amt-count>3</strong><small>PRÉPARE-TOI</small></section>
      <section class="amt-panel amt-end">
        <small class="amt-end-kicker" data-amt-end-kicker>MISSION TERMINÉE</small>
        <strong class="amt-final" data-amt-final>0</strong>
        <div class="amt-rank" data-amt-rank></div>
        <div class="amt-next" data-amt-next></div>
        <dl class="amt-stats" data-amt-stats></dl>
        <p class="amt-note" data-amt-note></p>
        <div class="amt-actions"><button type="button" class="amt-play" data-amt-again>REJOUER</button><button type="button" class="amt-quit" data-amt-menu>Menu</button></div>
      </section>`;
    root.addEventListener("click", (event) => {
      if (event.target.closest("[data-amt-close]")) return close();
      if (event.target.closest("[data-amt-play], [data-amt-again]")) return startGame();
      if (event.target.closest("[data-amt-menu]")) return showMenu();
      if (event.target.closest("[data-amt-resume]")) return resume();
      if (event.target.closest("[data-amt-mute]")) return toggleMute();
    });
    root.querySelector("[data-amt-field]").addEventListener("pointerdown", onShoot);
    document.body.append(root);
    paintMute();
  }

  function setScreen(screen) {
    root.dataset.screen = screen;
  }

  function renderMe() {
    const node = $("[data-amt-me]");
    if (!node) return;
    const me = profile.me;
    node.innerHTML = me
      ? `<span><small>RECORD</small><b>${format(me.bestScore)}</b></span><span><small>PARTIES RÉCOMPENSÉES</small><b>${me.rewardsLeft} / ${me.rewardsPerDay}</b></span>`
      : `<span class="is-wide"><small>MODE ENTRAÎNEMENT</small><b>Connecte-toi pour gagner des KP</b></span>`;
  }

  function renderBoard() {
    const node = $("[data-amt-board]");
    if (!node) return;
    const rows = profile.leaderboard || [];
    node.innerHTML = rows.length
      ? rows.map((row) => `<li${row.rank <= 3 ? ` class="is-top${row.rank}"` : ""}><i>${row.rank}</i>${row.avatarUrl ? `<img src="${escape(row.avatarUrl)}" alt="" loading="lazy" />` : "<em></em>"}<span>${escape(row.displayName)}</span><b>${format(row.bestScore)}</b></li>`).join("")
      : `<li class="is-empty">Personne n'a encore de score. À toi.</li>`;
    const me = profile.me;
    if (me?.rank && me.rank > rows.length && me.bestScore > 0) node.insertAdjacentHTML("beforeend", `<li class="is-me"><i>${me.rank}</i><em></em><span>Toi</span><b>${format(me.bestScore)}</b></li>`);
  }

  async function loadProfile() {
    try {
      const data = await api();
      profile = { me: data.me || null, leaderboard: data.leaderboard || [] };
    } catch {
      profile = { me: null, leaderboard: profile.leaderboard || [] };
    }
    renderMe();
    renderBoard();
  }

  function showMenu() {
    stopLoop();
    clearField();
    setScreen("menu");
    renderMe();
    renderBoard();
  }

  // ---------- Partie ----------
  async function startGame() {
    const sounds = sound();
    sounds.context?.resume?.().catch?.(() => {});
    stopLoop();
    clearField();
    setScreen("count");
    root.classList.remove("is-sniper", "is-hurry", "is-fever", "is-record");
    play("start");
    haptic("selection");
    const begun = performance.now();
    const starting = profile.me ? api({ action: "start" }).catch((error) => ({ error })) : Promise.resolve({ error: null });
    for (const value of ["3", "2", "1"]) {
      $("[data-amt-count]").textContent = value;
      restartAnimation($("[data-amt-count]"));
      await wait(Math.max(0, COUNT_MS / 3 - 20));
      if (!root?.isConnected || root.dataset.screen !== "count") return;
    }
    const started = await Promise.race([starting, wait(Math.max(0, 3500 - (performance.now() - begun))).then(() => ({ error: new Error("Le serveur ne répond pas.") }))]);
    if (!root?.isConnected || root.dataset.screen !== "count") return;
    const online = Boolean(started?.runId);
    const seed = online ? Number(started.seed) : Math.floor(Math.random() * 2 ** 31);
    if (started?.me) profile.me = started.me;
    game = {
      runId: online ? started.runId : "",
      offlineReason: online ? "" : profile.me ? (started?.error?.message || "Partie hors ligne.") : "",
      targets: Core.schedule(seed),
      next: 0,
      live: new Map(),
      escapes: [],
      shots: [],
      score: 0,
      combo: 0,
      sniperUntil: -1,
      wave: 0,
      best: Number(profile.me?.bestScore || 0),
      recordShown: false,
      pausedAt: 0,
      lastSecond: Math.ceil(Core.DURATION / 1000),
      startAt: performance.now(),
    };
    $("[data-amt-count]").textContent = "GO";
    restartAnimation($("[data-amt-count]"));
    setTimeout(() => { if (root?.dataset.screen === "count") setScreen("play"); }, 380);
    $("[data-amt-best]").textContent = game.best ? `RECORD ${format(game.best)}` : "";
    paintScore();
    paintCombo();
    frame = requestAnimationFrame(loop);
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function restartAnimation(node) {
    if (!node) return;
    node.style.animation = "none";
    void node.offsetWidth;
    node.style.removeProperty("animation");
  }

  function loop() {
    frame = 0;
    if (!game || !root?.isConnected || game.pausedAt) return;
    const elapsed = performance.now() - game.startAt;
    // Nouvelles cibles.
    while (game.next < game.targets.length && game.targets[game.next].at <= elapsed) spawn(game.targets[game.next++]);
    // Cibles qui repartent.
    for (const [index, entry] of game.live) {
      if (elapsed >= entry.target.at + entry.target.life) {
        entry.node.classList.add("is-gone");
        setTimeout(() => entry.node.remove(), 220);
        game.live.delete(index);
        if (entry.target.type !== "barrel") game.escapes.push(entry.target.at + entry.target.life + Core.GRACE);
      }
    }
    // Une cible ratée casse le combo (au même moment que dans le calcul du serveur).
    game.escapes = game.escapes.filter((time) => {
      if (elapsed < time) return true;
      breakCombo(false);
      return false;
    });
    // Vagues.
    const wave = Core.WAVES.reduce((current, step, index) => (elapsed >= step.from ? index : current), 0);
    if (wave !== game.wave) {
      game.wave = wave;
      banner(WAVE_TITLES[wave]);
      haptic("medium");
    }
    // Chrono.
    const left = Math.max(0, Core.DURATION - elapsed);
    const seconds = Math.ceil(left / 1000);
    $("[data-amt-time]").textContent = String(seconds);
    $("[data-amt-ring]").style.strokeDashoffset = String(100 - (left / Core.DURATION) * 100);
    if (seconds !== game.lastSecond) {
      game.lastSecond = seconds;
      if (seconds <= 5 && seconds > 0) { tick(seconds <= 3); root.classList.add("is-hurry"); }
    }
    root.classList.toggle("is-sniper", elapsed <= game.sniperUntil);
    if (elapsed >= Core.DURATION) return void finish();
    frame = requestAnimationFrame(loop);
  }

  function spawn(target) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = `amt-target is-${target.type}`;
    node.dataset.amtTarget = String(target.i);
    node.setAttribute("aria-label", target.type === "barrel" ? "Baril" : "Cible");
    node.style.left = `${target.x * 100}%`;
    node.style.top = `${target.y * 100}%`;
    node.style.setProperty("--life", `${target.life}ms`);
    if (target.drift) node.style.setProperty("--drift", `${target.drift * 100}vw`);
    node.innerHTML = `<span class="amt-target-body">${target.type === "barrel" ? BARREL : `<img src="${IMAGES[target.type]}" alt="" draggable="false" />`}</span><i class="amt-life"></i>`;
    $("[data-amt-field]").append(node);
    game.live.set(target.i, { target, node });
  }

  function onShoot(event) {
    if (!game || root.dataset.screen !== "play") return;
    event.preventDefault();
    const t = Math.round(performance.now() - game.startAt);
    const button = event.target.closest("[data-amt-target]");
    const entry = button ? game.live.get(Number(button.dataset.amtTarget)) : nearest(event);
    if (entry && t < entry.target.at + Core.MIN_REACTION) return;
    if (!entry) {
      game.shots.push({ k: "miss", t });
      shot("miss");
      dust(event.clientX, event.clientY);
      breakCombo(true);
      return;
    }
    const { target, node } = entry;
    game.live.delete(target.i);
    game.shots.push({ k: "hit", i: target.i, t });
    node.classList.add("is-hit");
    node.disabled = true;
    setTimeout(() => node.remove(), 420);
    const box = node.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    hitmarker(event.clientX, event.clientY);
    if (target.type === "barrel") {
      game.score += Core.POINTS.barrel;
      breakCombo(true, true);
      float(x, y, `${Core.POINTS.barrel}`, "is-bad");
      explode(x, y);
      shot("boom");
      haptic("heavy");
      paintScore();
      return;
    }
    const sniper = t <= game.sniperUntil;
    const multiplier = Core.multiplierFor(game.combo) * (sniper ? 2 : 1);
    const points = Core.POINTS[target.type] * multiplier;
    game.score += points;
    game.combo += 1;
    float(x, y, `+${points}`, target.type === "dunk" ? "is-gold" : target.type === "sniper" ? "is-blue" : "", multiplier > 1 ? `x${multiplier}` : "");
    burst(x, y, target.type === "dunk" ? 14 : 8, target.type === "dunk" ? "#ffd32e" : target.type === "sniper" ? "#3ec5ff" : "#ffb347");
    if (target.type === "dunk") { play("dunk"); shot("gold"); flash("is-gold"); haptic("success"); }
    else if (target.type === "sniper") {
      game.sniperUntil = t + Core.SNIPER_MS;
      play("sniper");
      shot("hit");
      banner("MODE SNIPER · POINTS x2", "is-blue");
      haptic("success");
    } else { shot("hit"); haptic("light"); }
    if (game.combo > 0 && game.combo % 5 === 0 && Core.multiplierFor(game.combo) > Core.multiplierFor(game.combo - 1)) {
      banner(`COMBO x${Core.multiplierFor(game.combo)}`, "is-combo");
    }
    paintScore();
    paintCombo();
  }

  // Aide à la visée : un doigt est moins précis qu'une souris. Un tap juste à côté d'une cible la touche
  // quand même (jamais un baril : celui-là, il faut vraiment taper dessus).
  function nearest(event) {
    const touch = event.pointerType !== "mouse";
    let best = null;
    let bestDistance = Infinity;
    for (const entry of game.live.values()) {
      if (entry.target.type === "barrel") continue;
      const box = entry.node.getBoundingClientRect();
      const reach = Math.max(box.width, box.height) / 2 + (touch ? 34 : 12);
      const distance = Math.hypot(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2));
      if (distance <= reach && distance < bestDistance) { best = entry; bestDistance = distance; }
    }
    return best;
  }

  function breakCombo(byShot, quiet = false) {
    if (!game) return;
    if (game.combo >= 5 && !quiet) banner("COMBO PERDU", "is-lost");
    game.combo = 0;
    paintCombo();
    if (byShot) root.classList.remove("is-combo-hot");
  }

  function paintScore() {
    const node = $("[data-amt-score]");
    node.textContent = format(Math.max(0, game.score));
    restartAnimation(node);
    if (game.best > 0 && !game.recordShown && game.score > game.best) {
      game.recordShown = true;
      banner("NOUVEAU RECORD !", "is-combo");
      root.classList.add("is-record");
    }
  }

  function paintCombo() {
    const multiplier = Core.multiplierFor(game.combo);
    $("[data-amt-multi]").textContent = `x${multiplier}`;
    $("[data-amt-combo-text]").textContent = `COMBO ${game.combo}`;
    $("[data-amt-combo-bar]").style.width = `${multiplier >= 4 ? 100 : ((game.combo % 5) / 5) * 100}%`;
    root.dataset.multi = String(multiplier);
    root.classList.toggle("is-fever", multiplier >= 4);
  }

  // ---------- Effets ----------
  function fx(className, x, y, html = "") {
    const node = document.createElement("span");
    node.className = className;
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.innerHTML = html;
    $("[data-amt-fx]").append(node);
    node.addEventListener("animationend", () => node.remove(), { once: true });
    setTimeout(() => node.remove(), 1600);
    return node;
  }
  function float(x, y, text, tone = "", extra = "") {
    fx(`amt-float ${tone}`, x, y, `${escape(text)}${extra ? `<small>${escape(extra)}</small>` : ""}`);
  }
  function hitmarker(x, y) { fx("amt-hitmarker", x, y); }
  function dust(x, y) { fx("amt-dust-puff", x, y); }
  function burst(x, y, count, color) {
    if (reducedMotion()) return;
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + Math.random() * .4;
      const distance = 40 + Math.random() * 50;
      const node = fx("amt-spark", x, y);
      node.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
      node.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
      node.style.background = color;
    }
  }
  function explode(x, y) {
    fx("amt-boom", x, y);
    burst(x, y, 12, "#ff6a3d");
    flash("is-red");
    root.classList.remove("is-shaking");
    void root.offsetWidth;
    root.classList.add("is-shaking");
    setTimeout(() => root?.classList.remove("is-shaking"), 420);
  }
  function flash(tone) {
    const node = fx(`amt-flash ${tone}`, 0, 0);
    node.style.left = "0";
    node.style.top = "0";
  }
  function banner(text, tone = "") {
    const node = $("[data-amt-banner]");
    if (!node || !text) return;
    node.className = `amt-banner is-showing ${tone}`;
    node.textContent = text;
    restartAnimation(node);
    clearTimeout(banner.timer);
    banner.timer = setTimeout(() => node.classList.remove("is-showing"), 1300);
  }

  function clearField() {
    $("[data-amt-field]")?.replaceChildren();
    $("[data-amt-fx]")?.replaceChildren();
  }
  function stopLoop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // ---------- Pause : l'appli passe en arrière-plan, le chrono s'arrête ----------
  function pause() {
    if (!game || game.pausedAt || root?.dataset.screen !== "play") return;
    game.pausedAt = performance.now();
    stopLoop();
    for (const { node } of game.live.values()) node.style.animationPlayState = "paused";
    setScreen("pause");
  }
  function resume() {
    if (!game || !game.pausedAt) return;
    const gap = performance.now() - game.pausedAt;
    game.startAt += gap;
    game.pausedAt = 0;
    audio?.context?.resume?.().catch?.(() => {});
    // Les cibles reprennent là où elles étaient.
    for (const { node } of game.live.values()) node.style.animationPlayState = "running";
    setScreen("play");
    frame = requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") pause(); });
  window.addEventListener("pagehide", pause);

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
    paintMute();
  }
  function paintMute() {
    const button = $("[data-amt-mute]");
    if (!button) return;
    button.textContent = muted ? "×" : "♪";
    button.setAttribute("aria-pressed", String(muted));
    button.setAttribute("aria-label", muted ? "Remettre le son" : "Couper le son");
  }

  // ---------- Fin ----------
  async function finish() {
    stopLoop();
    const done = game;
    if (!done) return;
    game = null;
    for (const { node } of done.live.values()) node.classList.add("is-gone");
    setTimeout(clearField, 260);
    root.classList.remove("is-sniper", "is-hurry", "is-fever", "is-record");
    const result = Core.score(done.targets, done.shots);
    setScreen("end");
    haptic("success");
    $("[data-amt-end-kicker]").textContent = result.score >= Core.TIERS.at(-1).score ? "LÉGENDE D'AL MARJ" : "MISSION TERMINÉE";
    countUp($("[data-amt-final]"), result.score);
    $("[data-amt-rank]").innerHTML = result.tier
      ? `<b>${escape(result.tier.label)}</b><span>+${result.tier.kp} KP</span>`
      : `<b>Pas de palier</b><span>${format(Core.TIERS[0].score)} pts pour les premiers KP</span>`;
    const nextTier = Core.TIERS.find((tier) => tier.score > result.score);
    $("[data-amt-next]").innerHTML = nextTier
      ? `<span><i style="width:${Math.min(100, (result.score / nextTier.score) * 100)}%"></i></span><small>Encore <b>${format(nextTier.score - result.score)} pts</b> pour +${nextTier.kp} KP</small>`
      : `<small>Palier maximum atteint.</small>`;
    $("[data-amt-stats]").innerHTML = [
      ["Touchés", format(result.hits)],
      ["Précision", `${result.accuracy}%`],
      ["Meilleur combo", format(result.bestCombo)],
      ["Bonus", format(result.dunks + result.snipers)],
      ["Ratés", format(result.escaped)],
      ["Barils", format(result.barrels)],
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
    const note = $("[data-amt-note]");
    note.className = "amt-note";
    if (!done.runId) {
      note.textContent = done.offlineReason ? `Score non enregistré : ${done.offlineReason}` : "Mode entraînement : connecte-toi pour gagner des KP et entrer au classement.";
      return;
    }
    note.textContent = "Enregistrement du score…";
    try {
      const data = await api({ action: "finish", runId: done.runId, shots: done.shots });
      profile.me = data.me || profile.me;
      profile.leaderboard = data.leaderboard || profile.leaderboard;
      const awarded = Number(data.reward?.awarded || 0);
      const parts = [];
      if (data.record) { parts.push("Nouveau record !"); root.querySelector(".amt-end").classList.add("is-record"); }
      if (awarded) parts.push(`+${awarded} KP ajoutés.`);
      else if (data.reward?.capped) parts.push(`Limite de ${profile.me?.rewardsPerDay || 3} parties récompensées atteinte aujourd'hui.`);
      parts.push(`Parties récompensées restantes : ${profile.me?.rewardsLeft ?? 0}.`);
      note.textContent = parts.join(" ");
      note.classList.toggle("is-good", Boolean(awarded || data.record));
      if (awarded) window.dispatchEvent(new CustomEvent("immigre:kafpoints-changed"));
    } catch (error) {
      note.textContent = `Score non enregistré : ${error.message}`;
      note.classList.add("is-bad");
    }
  }

  function countUp(node, value) {
    if (reducedMotion()) { node.textContent = format(value); return; }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 1100);
      node.textContent = format(value * (1 - (1 - progress) ** 3));
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Ouverture ----------
  function open(settings = {}) {
    options = settings;
    if (!root?.isConnected) build();
    document.body.classList.add("amt-open");
    showMenu();
    void loadProfile();
  }

  function close() {
    stopLoop();
    game = null;
    root?.remove();
    root = null;
    document.body.classList.remove("amt-open");
    options.onClose?.();
  }

  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && root) close(); });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-almarj-open]")) return;
    event.preventDefault();
    open();
  });
  window.ImmigreAlMarj = { open, close };
})();
