/* Le Juste Kafpoint : 5 manches pour trouver le bon prix.
   Le serveur garde les prix : le téléphone envoie chaque réponse et reçoit l'indice ou le prix révélé. */
(() => {
  "use strict";
  const INTRO_MS = 1500;
  const REVEAL_MS = 2000;
  const KINDS = {
    plusmoins: { help: "Trouve le prix à l'euro près. Le jeu te dit si c'est plus ou moins.", input: "keypad" },
    bonprix: { help: "Un seul de ces prix est le bon.", input: "options" },
    duel: { help: "Touche le produit le plus cher.", input: "duel" },
    caddie: { help: "Combien coûte tout le caddie, à l'euro près ?", input: "keypad" },
    vitrine: { help: "Le plus proche possible… sans dépasser !", input: "keypad" },
  };

  let root = null;
  let run = null;
  let profile = null;
  let timer = 0;
  let audio = null;

  const $ = (selector) => root?.querySelector(selector);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const format = (value) => Math.round(value).toLocaleString("fr-FR");
  const euros = (value) => `${Number(value).toLocaleString("fr-FR", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const haptic = (kind) => {
    if (window.ImmigreV2Polish?.haptic) return window.ImmigreV2Polish.haptic(kind);
    try { navigator.vibrate?.(kind === "heavy" ? 40 : 10); } catch {}
  };

  async function api(body) {
    const response = await fetch("/api/juste-kafpoint", body
      ? { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }
      : { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || "Le Juste Kafpoint est indisponible."), { status: response.status });
    return data;
  }

  // Petits sons synthétisés : bonne réponse, mauvaise, tic du chrono.
  function beep(kind) {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio ||= new Context();
      if (audio.state !== "running") audio.resume?.();
      const now = audio.currentTime;
      const notes = kind === "good" ? [660, 880, 1320] : kind === "juste" ? [523, 659, 784, 1047] : kind === "bad" ? [220, 160] : [1000];
      notes.forEach((frequency, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = kind === "bad" ? "sawtooth" : "triangle";
        oscillator.frequency.value = frequency;
        const at = now + index * (kind === "tick" ? 0 : .09);
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(kind === "tick" ? .06 : .14, at + .01);
        gain.gain.exponentialRampToValueAtTime(.0001, at + (kind === "tick" ? .06 : .22));
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(at);
        oscillator.stop(at + .25);
      });
    } catch {}
  }

  // ---------- Écrans ----------
  function build() {
    root = document.createElement("div");
    root.className = "jkp";
    root.dataset.screen = "menu";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Le Juste Kafpoint");
    root.innerHTML = `
      <i class="jkp-rays" aria-hidden="true"></i>
      <header class="jkp-hud">
        <button type="button" class="jkp-close" data-jkp-close aria-label="Quitter">×</button>
        <div class="jkp-score"><small>SCORE</small><strong data-jkp-score>0</strong></div>
        <div class="jkp-step" data-jkp-step></div>
      </header>
      <section class="jkp-panel jkp-menu">
        <div class="jkp-logo"><small>IMMIGRÉ GAMES</small><h1>LE JUSTE<span>KAFPOINT</span></h1></div>
        <ol class="jkp-rounds" data-jkp-rounds></ol>
        <div class="jkp-me" data-jkp-me></div>
        <button type="button" class="jkp-play" data-jkp-play>JOUER</button>
        <ol class="jkp-tiers" data-jkp-tiers></ol>
        <section class="jkp-board"><h2>Classement</h2><ol data-jkp-board><li class="is-empty">Chargement…</li></ol></section>
        <p class="jkp-fine" data-jkp-fine></p>
      </section>
      <section class="jkp-panel jkp-intro" aria-live="assertive"><small data-jkp-intro-kicker></small><strong data-jkp-intro-title></strong><p data-jkp-intro-help></p></section>
      <section class="jkp-panel jkp-game">
        <div class="jkp-timer"><i data-jkp-timer></i></div>
        <div class="jkp-stage" data-jkp-stage></div>
        <div class="jkp-answer" data-jkp-answer></div>
      </section>
      <section class="jkp-panel jkp-end">
        <small class="jkp-kicker">FIN DE LA PARTIE</small>
        <strong class="jkp-final" data-jkp-final>0</strong>
        <div class="jkp-rank" data-jkp-rank></div>
        <dl class="jkp-stats" data-jkp-stats></dl>
        <p class="jkp-note" data-jkp-note></p>
        <div class="jkp-actions"><button type="button" class="jkp-play" data-jkp-again>REJOUER</button><button type="button" class="jkp-quit" data-jkp-menu>Menu</button></div>
      </section>`;
    root.addEventListener("click", onClick);
    document.body.append(root);
  }

  function setScreen(screen) { root.dataset.screen = screen; }

  function renderMenu() {
    const rounds = profile?.rounds || [];
    $("[data-jkp-rounds]").innerHTML = rounds.map((round, index) => `<li><b>${index + 1}</b><span>${escape(round.title)}</span><small>${round.seconds} s</small></li>`).join("");
    $("[data-jkp-tiers]").innerHTML = (profile?.tiers || []).map((tier) => `<li><b>${format(tier.score)}</b><small>${profile?.me?.rewards === false ? escape(tier.label) : `+${tier.kp} KP`}</small></li>`).join("");
    const me = profile?.me;
    $("[data-jkp-me]").innerHTML = me ? `<span><small>RECORD</small><b>${format(me.bestScore)}</b></span>${me.rewards === false ? `<span><small>PHASE D'ESSAI</small><b>0 KP</b></span>` : `<span><small>PARTIES RÉCOMPENSÉES</small><b>${me.rewardsLeft} / ${me.rewardsPerDay}</b></span>`}` : "";
    const rows = profile?.leaderboard || [];
    $("[data-jkp-board]").innerHTML = rows.length
      ? rows.map((row) => `<li><i>${row.rank}</i>${row.avatarUrl ? `<img src="${escape(row.avatarUrl)}" alt="" loading="lazy" />` : "<em></em>"}<span>${escape(row.displayName)}</span><b>${format(row.bestScore)}</b></li>`).join("")
      : `<li class="is-empty">Personne n'a encore joué. À toi.</li>`;
    $("[data-jkp-fine]").textContent = profile?.pricesDate ? `Prix constatés en France en ${profile.pricesDate}.` : "";
  }

  async function loadProfile() {
    try {
      profile = await api();
    } catch (error) {
      profile = { allowed: false, error: error.message };
    }
    paintLauncher();
    if (root) renderMenu();
  }

  function showMenu() {
    stopTimer();
    run = null;
    setScreen("menu");
    renderMenu();
  }

  // ---------- Partie ----------
  async function startGame() {
    beep("tick");
    haptic("selection");
    const button = $("[data-jkp-play]");
    button.disabled = true;
    try {
      const data = await api({ action: "start" });
      run = { id: data.runId, score: 0, rounds: [], busy: false };
      paintScore(0);
      await openRound(data.round);
    } catch (error) {
      $("[data-jkp-fine]").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  async function openRound(round) {
    if (!run || !round) return;
    run.round = round;
    run.input = "";
    $("[data-jkp-step]").innerHTML = Array.from({ length: 5 }, (_, index) => `<i class="${index < round.index ? "is-done" : index === round.index ? "is-now" : ""}"></i>`).join("");
    if (round.kind !== "duel" || round.duel === 0) {
      $("[data-jkp-intro-kicker]").textContent = `MANCHE ${round.index + 1} / 5`;
      $("[data-jkp-intro-title]").textContent = round.title;
      $("[data-jkp-intro-help]").textContent = KINDS[round.kind].help;
      setScreen("intro");
      beep("tick");
      await wait(INTRO_MS);
      if (!run) return;
      run.deadline = performance.now() + round.seconds * 1000;
    }
    renderRound(round);
    setScreen("game");
    startTimer();
  }

  function productCard(product, extra = "") {
    const picture = product.image
      ? `<img src="${escape(product.image)}" alt="" />`
      : `<span class="jkp-emoji" aria-hidden="true">${escape(product.emoji)}</span>`;
    return `<figure class="jkp-product ${extra}" data-jkp-product="${escape(product.id)}">${picture}<figcaption><b>${escape(product.name)}</b><small>${escape(product.detail)}</small></figcaption><em class="jkp-price" data-jkp-price></em></figure>`;
  }

  function renderRound(round) {
    const stage = $("[data-jkp-stage]");
    const answer = $("[data-jkp-answer]");
    root.dataset.kind = round.kind;
    if (round.kind === "duel") {
      stage.innerHTML = `<p class="jkp-ask">Lequel est le plus cher ? <b>${round.duel + 1} / ${round.duels}</b>${round.streak > 1 ? ` <i>SÉRIE x${round.streak}</i>` : ""}</p>
        <div class="jkp-duel">${round.products.map((product, index) => `<button type="button" class="jkp-pick" data-jkp-pick="${index}">${productCard(product)}</button>`).join('<span class="jkp-vs">VS</span>')}</div>`;
      answer.innerHTML = "";
      return;
    }
    if (round.kind === "caddie") stage.innerHTML = `<div class="jkp-cart">${round.products.map((product) => productCard(product, "is-small")).join("")}</div><p class="jkp-ask">Le total du caddie ?</p>`;
    else stage.innerHTML = `${productCard(round.products[0], round.kind === "vitrine" ? "is-big" : "")}${round.kind === "vitrine" ? `<p class="jkp-ask is-warn">Sans dépasser !</p>` : ""}`;
    if (round.kind === "bonprix") {
      answer.innerHTML = `<div class="jkp-options">${round.options.map((value, index) => `<button type="button" data-jkp-option="${index}">${euros(value)}</button>`).join("")}</div>`;
      return;
    }
    const history = round.kind === "plusmoins" ? `<ol class="jkp-history" data-jkp-history></ol><small class="jkp-tries" data-jkp-tries>${round.triesLeft} essais</small>` : "";
    answer.innerHTML = `${history}<output class="jkp-display" data-jkp-display><span>0</span> €</output>
      <div class="jkp-keypad">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"].map((key) => `<button type="button" data-jkp-key="${key}" class="${key === "OK" ? "is-ok" : key === "⌫" ? "is-back" : ""}">${key}</button>`).join("")}</div>`;
    paintDisplay();
  }

  function paintDisplay() {
    const node = $("[data-jkp-display] span");
    if (node) node.textContent = run.input ? Number(run.input).toLocaleString("fr-FR") : "0";
  }

  function onClick(event) {
    const target = event.target;
    if (target.closest("[data-jkp-close]")) return close();
    if (target.closest("[data-jkp-play], [data-jkp-again]")) return void startGame();
    if (target.closest("[data-jkp-menu]")) return showMenu();
    if (!run || run.busy || root.dataset.screen !== "game") return;
    const key = target.closest("[data-jkp-key]")?.dataset.jkpKey;
    if (key) {
      haptic("selection");
      if (key === "⌫") run.input = run.input.slice(0, -1);
      else if (key === "OK") { if (run.input) return void send(Number(run.input)); }
      else if (run.input.length < 9 && !(key === "0" && !run.input)) run.input += key;
      return paintDisplay();
    }
    const option = target.closest("[data-jkp-option]");
    if (option) { option.classList.add("is-chosen"); return void send(Number(option.dataset.jkpOption)); }
    const pick = target.closest("[data-jkp-pick]");
    if (pick) { pick.classList.add("is-chosen"); return void send(Number(pick.dataset.jkpPick)); }
  }

  document.addEventListener("keydown", (event) => {
    if (!root) return;
    if (event.key === "Escape") return close();
    if (root.dataset.screen !== "game" || !run || run.busy) return;
    if (/^[0-9]$/.test(event.key)) $(`[data-jkp-key="${event.key}"]`)?.click();
    else if (event.key === "Backspace") $('[data-jkp-key="⌫"]')?.click();
    else if (event.key === "Enter") $('[data-jkp-key="OK"]')?.click();
  });

  async function send(value, timeout = false) {
    if (!run || run.busy) return;
    run.busy = true;
    if (timeout) stopTimer();
    let data;
    try {
      data = await api({ action: "answer", runId: run.id, value, timeout });
    } catch (error) {
      run.busy = false;
      toast(error.message);
      return;
    }
    const { feedback } = data;
    paintScore(data.score);
    if (feedback.end) stopTimer();
    await reveal(feedback);
    if (!run) return;
    run.busy = false;
    if (data.result) return finish(data);
    if (feedback.end || feedback.kind === "duel") return openRound(data.round);
    // Plus ou moins : on continue la même manche.
    run.round = data.round;
    run.input = "";
    paintDisplay();
  }

  async function reveal(feedback) {
    const kind = feedback.kind;
    if (kind === "plusmoins") {
      const list = $("[data-jkp-history]");
      if (feedback.guess != null && list) list.insertAdjacentHTML("afterbegin", `<li class="is-${feedback.hint}"><b>${euros(feedback.guess)}</b><span>${feedback.hint === "plus" ? "C'est plus ↑" : feedback.hint === "moins" ? "C'est moins ↓" : "C'est le juste prix !"}</span></li>`);
      if (!feedback.end) {
        $("[data-jkp-tries]").textContent = `${feedback.triesLeft} essai${feedback.triesLeft > 1 ? "s" : ""}`;
        banner(feedback.hint === "plus" ? "C'EST PLUS !" : "C'EST MOINS !", feedback.hint);
        beep("tick");
        haptic("light");
        return;
      }
      showPrice(feedback.price);
      return judge(feedback.hint === "juste", feedback.points, feedback.hint === "juste" ? "LE JUSTE KAFPOINT !" : feedback.timeout ? "TEMPS ÉCOULÉ" : "RATÉ !", true);
    }
    if (kind === "bonprix") {
      const buttons = root.querySelectorAll("[data-jkp-option]");
      buttons[feedback.answer]?.classList.add("is-right");
      if (!feedback.correct && feedback.choice >= 0) buttons[feedback.choice]?.classList.add("is-wrong");
      showPrice(feedback.price);
      return judge(feedback.correct, feedback.points, feedback.correct ? "BON PRIX !" : feedback.timeout ? "TEMPS ÉCOULÉ" : "RATÉ !");
    }
    if (kind === "duel") {
      root.querySelectorAll("[data-jkp-pick]").forEach((node, index) => {
        node.querySelector("[data-jkp-price]").textContent = euros(feedback.prices[index]);
        node.classList.add(feedback.prices[index] >= feedback.prices[1 - index] ? "is-right" : "is-wrong");
      });
      if (feedback.timeout) return judge(false, 0, "TEMPS ÉCOULÉ");
      if (feedback.correct) { beep("good"); haptic("success"); float(`+${feedback.points}`); } else { beep("bad"); haptic("heavy"); }
      await wait(reducedMotion() ? 700 : 1100);
      return;
    }
    if (kind === "caddie") {
      root.querySelectorAll("[data-jkp-product]").forEach((node, index) => { node.querySelector("[data-jkp-price]").textContent = euros(feedback.prices[index]); });
      banner(`TOTAL ${euros(feedback.total)}`, "total");
      return judge(feedback.points > 0, feedback.points, feedback.exact ? "LE JUSTE KAFPOINT !" : feedback.timeout ? "TEMPS ÉCOULÉ" : `${feedback.points > 600 ? "PAS LOIN !" : feedback.points ? "BOF…" : "TRÈS LOIN"}`, feedback.exact);
    }
    showPrice(feedback.price);
    return judge(!feedback.over && feedback.points > 0, feedback.points, feedback.exact ? "LE JUSTE KAFPOINT !" : feedback.over ? "UN EURO DE TROP…" : feedback.timeout ? "TEMPS ÉCOULÉ" : feedback.points > 900 ? "PAS LOIN !" : "TROP BAS", feedback.exact);
  }

  function showPrice(price) {
    const node = $("[data-jkp-price]");
    if (!node) return;
    node.classList.add("is-shown");
    if (reducedMotion()) { node.textContent = euros(price); return; }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 700);
      node.textContent = progress < 1 ? euros(Math.round(price * (1 - (1 - progress) ** 3))) : euros(price);
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  async function judge(good, points, text, juste = false) {
    banner(text, juste ? "juste" : good ? "good" : "bad");
    if (juste) { beep("juste"); haptic("success"); root.classList.add("is-juste"); }
    else if (good) { beep("good"); haptic("success"); }
    else { beep("bad"); haptic("heavy"); }
    if (points) float(`+${format(points)}`);
    await wait(REVEAL_MS);
    root?.classList.remove("is-juste");
  }

  function banner(text, tone) {
    const node = document.createElement("div");
    node.className = `jkp-banner is-${tone}`;
    node.textContent = text;
    root.append(node);
    setTimeout(() => node.remove(), 1500);
  }
  function float(text) {
    const node = document.createElement("div");
    node.className = "jkp-float";
    node.textContent = text;
    root.append(node);
    setTimeout(() => node.remove(), 1200);
  }
  function toast(text) { banner(text, "bad"); }

  function paintScore(score) {
    const node = $("[data-jkp-score]");
    node.textContent = format(score);
    node.style.animation = "none";
    void node.offsetWidth;
    node.style.removeProperty("animation");
  }

  // ---------- Chrono : à zéro, la manche est perdue ----------
  function startTimer() {
    stopTimer();
    const total = run.round.seconds * 1000;
    let lastSecond = 99;
    const tick = () => {
      if (!run) return;
      const left = Math.max(0, run.deadline - performance.now());
      $("[data-jkp-timer]").style.transform = `scaleX(${left / total})`;
      root.classList.toggle("is-hurry", left < 5000);
      const second = Math.ceil(left / 1000);
      if (second !== lastSecond && second <= 5 && second > 0) beep("tick");
      lastSecond = second;
      if (left <= 0) { stopTimer(); if (!run.busy) void send(null, true); }
    };
    tick();
    timer = setInterval(tick, 100);
  }
  function stopTimer() {
    clearInterval(timer);
    timer = 0;
    root?.classList.remove("is-hurry");
  }

  // ---------- Fin ----------
  function finish(data) {
    const result = data.result;
    run = null;
    stopTimer();
    setScreen("end");
    haptic("success");
    const node = $("[data-jkp-final]");
    const start = performance.now();
    const step = (now) => {
      const progress = reducedMotion() ? 1 : Math.min(1, (now - start) / 1100);
      node.textContent = format(result.score * (1 - (1 - progress) ** 3));
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    const tiers = profile?.tiers || [];
    const trial = profile?.me?.rewards === false;
    $("[data-jkp-rank]").innerHTML = result.tier ? `<b>${escape(result.tier.label)}</b><span>${trial ? "Essai" : `+${result.tier.kp} KP`}</span>` : `<b>Pas de palier</b><span>${format(tiers[0]?.score || 0)} pts pour le premier palier</span>`;
    $("[data-jkp-stats]").innerHTML = (profile?.rounds || []).map((round, index) => `<div><dt>${escape(round.title)}</dt><dd>${format(result.rounds[index] || 0)}</dd></div>`).join("");
    const parts = [];
    if (data.record) parts.push("Nouveau record !");
    if (trial) parts.push("Phase d'essai : aucun KP pour l'instant.");
    else if (data.reward?.awarded) parts.push(`+${data.reward.awarded} KP ajoutés.`);
    else if (data.reward?.capped) parts.push(`Limite de ${data.me?.rewardsPerDay || 3} parties récompensées atteinte aujourd'hui.`);
    if (data.me && !trial) parts.push(`Parties récompensées restantes : ${data.me.rewardsLeft}.`);
    $("[data-jkp-note]").textContent = parts.join(" ");
    if (data.me) profile.me = data.me;
    if (data.leaderboard) profile.leaderboard = data.leaderboard;
    if (data.reward?.awarded) window.dispatchEvent(new CustomEvent("immigre:kafpoints-changed"));
  }

  // ---------- Ouverture ----------
  function open() {
    if (!profile?.allowed) return;
    if (!root?.isConnected) build();
    document.body.classList.add("jkp-open");
    showMenu();
    void loadProfile();
  }
  function close() {
    stopTimer();
    run = null;
    root?.remove();
    root = null;
    document.body.classList.remove("jkp-open");
  }

  // Pendant le test, seul Luigi peut ouvrir le jeu : les autres voient le bouton grisé.
  function paintLauncher() {
    for (const button of document.querySelectorAll("[data-justekaf-open]")) {
      const locked = !profile?.allowed;
      button.classList.toggle("is-locked", locked);
      button.setAttribute("aria-disabled", String(locked));
    }
  }

  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-justekaf-open]");
    if (!button) return;
    event.preventDefault();
    // Connecté entre-temps ? On revérifie avant de dire non.
    if (!profile?.allowed) await loadProfile();
    if (profile?.allowed) return open();
    window.dispatchEvent(new CustomEvent("immigre:toast", { detail: "Le Juste Kafpoint arrive bientôt." }));
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => void loadProfile(), { once: true });
  else void loadProfile();
  window.addEventListener("immigre:viewchange", () => { if (!profile?.allowed) void loadProfile(); });
  window.ImmigreJusteKafpoint = { open, close };
})();
