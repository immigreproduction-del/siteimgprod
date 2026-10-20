/* Le Juste Kafpoint, édition web : un plateau en largeur dans la page, jouable au clavier.
   Même serveur que l'app (/api/juste-kafpoint garde les prix), mais une mise en scène pensée pour l'écran large :
   Mr SkyJames à gauche, le produit sous le projecteur au centre, le mur des prix à droite. */
(() => {
  "use strict";
  const root = document.querySelector("#jw");
  if (!root) return;
  const MEDIA = "/assets/games/kafmillion-media/";
  // Générique : la version 16:9 sur écran large, la verticale de l'app sur téléphone.
  const INTRO_VIDEO = "/assets/juste-kafpoint/media/intro.mp4?v=2";
  const INTRO_WIDE = "/assets/juste-kafpoint/media/intro-web.mp4?v=1";
  const wideIntro = () => window.matchMedia?.("(min-width: 981px)")?.matches;
  const THEMES = [1, 2, 3].map((index) => `/assets/juste-kafpoint/media/theme-${index}.mp3`);
  const ROUND_INTRO_MS = 1500;
  const REVEAL_MS = 900;
  const HELP = {
    plusmoins: "Trouve le prix à l'euro près. 6 essais.",
    bonprix: "Un seul de ces prix est le bon.",
    duel: "Choisis à chaque fois le produit le plus cher.",
    caddie: "Le total du caddie, à l'euro près.",
    vitrine: "Le plus proche possible, sans dépasser.",
  };
  const POSES = {
    idle: ["presenter/01_pointe_camera.png", "presenter/06_pointe_sur_le_cote.png"],
    think: ["attentereponse.png", "presenter/13_tasse.png", "presenter/04_reflexion.png"],
    plus: ["presenter/15_idee_tempe.png", "presenter/06_pointe_sur_le_cote.png"],
    moins: ["presenter/07_stop.png", "presenter/16_lunettes.png"],
    good: ["bravo.png", "presenter/09_pouce_simple.png", "presenter/10_double_pouce.png"],
    juste: ["presenter/17_victoire.png", "presenter/14_surprise.png"],
    bad: ["tromper.png", "presenter/05_machiavelique.png", "presenter/11_chut.png"],
    rich: ["presenter/08_argent.png", "presenter/12_coeur_mains.png"],
  };
  const LINES = {
    idle: ["Bienvenue à l'Immigré Market.", "Au bled c'est moins cher. Ici, on verra."],
    think: ["Prends ton temps… enfin, pas trop.", "Je dis rien. Je regarde."],
    plus: ["C'est plus ! On n'est pas au bled ici.", "Plus ! Monte, monte."],
    moins: ["Moins ! Tu t'es cru chez Hermès ?", "Moins ! Redescends un peu."],
    good: ["Bien vu.", "Ça, c'est un client.", "Propre."],
    juste: ["LE JUSTE KAFPOINT ! À l'euro près.", "Wallah t'es un expert du bled."],
    bad: ["Raté. Au bled on t'aurait arnaqué.", "Wallah c'est pas ça."],
    over: ["Trop cher ! T'as dépassé, c'est zéro."],
    timeout: ["Le temps, mon frère, le temps !"],
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const $ = (selector) => root.querySelector(selector);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const format = (value) => Math.round(value).toLocaleString("fr-FR");
  const euros = (value) => `${Number(value).toLocaleString("fr-FR", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
  const tag = (value) => {
    const [whole, cents] = Number(value).toFixed(2).split(".");
    return `<b>${Number(whole).toLocaleString("fr-FR")}</b><sup>€${cents === "00" ? "" : cents}</sup>`;
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let profile = null;
  let run = null;
  let timer = 0;
  let theme = null;
  let silentIntro = false;
  let sound = null;

  async function api(body) {
    const response = await fetch("/api/juste-kafpoint", body
      ? { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }
      : { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || "Le Juste Kafpoint est indisponible."), { status: response.status });
    return data;
  }

  // Bips de caisse synthétisés (aucun fichier à charger).
  function beep(kind) {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      sound ||= new Context();
      if (sound.state !== "running") sound.resume?.();
      const now = sound.currentTime;
      const notes = kind === "good" ? [660, 880, 1320] : kind === "juste" ? [523, 659, 784, 1047] : kind === "bad" ? [220, 160] : kind === "scan" ? [1850] : [1000];
      notes.forEach((frequency, index) => {
        const oscillator = sound.createOscillator();
        const gain = sound.createGain();
        oscillator.type = kind === "bad" ? "sawtooth" : kind === "scan" ? "square" : "triangle";
        oscillator.frequency.value = frequency;
        const at = now + index * (kind === "tick" || kind === "scan" ? 0 : .09);
        const length = kind === "tick" ? .06 : kind === "scan" ? .12 : .22;
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(kind === "tick" ? .05 : .12, at + .01);
        gain.gain.exponentialRampToValueAtTime(.0001, at + length);
        oscillator.connect(gain).connect(sound.destination);
        oscillator.start(at);
        oscillator.stop(at + length + .02);
      });
    } catch {}
  }

  // ---------- Musique du plateau ----------
  function playTheme() {
    theme ||= Object.assign(new Audio(), { preload: "auto", volume: .7 });
    theme.src = pick(THEMES);
    theme.loop = true;
    // Ouvert en un clic depuis le hub : sans geste sur cette page le navigateur bloque le son,
    // la musique démarre alors au premier clic ou à la première touche.
    theme.play().catch(() => {
      const resume = () => { if (silentIntro) return; ["pointerdown", "keydown"].forEach((type) => document.removeEventListener(type, resume, true)); if (theme.paused) theme.play().catch(() => {}); };
      ["pointerdown", "keydown"].forEach((type) => document.addEventListener(type, resume, true));
    });
  }
  function stopTheme() { theme?.pause(); }

  // ---------- Écrans ----------
  function setScreen(screen) {
    root.dataset.screen = screen;
    $("[data-jw-video]").toggleAttribute("hidden", screen !== "intro");
  }

  function host(mood, line) {
    const image = $("[data-jw-host]");
    const next = MEDIA + pick(POSES[mood] || POSES.idle);
    if (!image.src.endsWith(next)) image.src = next;
    $("[data-jw-line]").textContent = line || pick(LINES[mood] || LINES.idle);
  }

  function renderMenu() {
    const rounds = profile?.rounds || [];
    $("[data-jw-rounds]").innerHTML = rounds.map((round, index) => `<li><b>${index + 1}</b><span>${escape(round.title)}</span><small>${round.seconds} s</small></li>`).join("");
    const trial = profile?.me?.rewards === false;
    $("[data-jw-tiers]").innerHTML = (profile?.tiers || []).map((tier) => `<li><b>${format(tier.score)}</b><small>${trial ? escape(tier.label) : `+${tier.kp} KP`}</small></li>`).join("");
    const me = profile?.me;
    $("[data-jw-me]").innerHTML = me
      ? `<span><small>Ton record</small><b>${format(me.bestScore)}</b></span>${trial ? `<span><small>Phase d'essai</small><b>0 KP</b></span>` : `<span><small>Parties récompensées</small><b>${me.rewardsLeft} / ${me.rewardsPerDay}</b></span>`}`
      : "";
    const rows = profile?.leaderboard || [];
    $("[data-jw-board]").innerHTML = rows.length
      ? rows.slice(0, 8).map((row) => `<li><i>${row.rank}</i>${row.avatarUrl ? `<img src="${escape(row.avatarUrl)}" alt="" loading="lazy" />` : "<em></em>"}<span>${escape(row.displayName)}</span><b>${format(row.bestScore)}</b></li>`).join("")
      : `<li class="is-empty">Personne n'a encore joué. À toi.</li>`;
    $("[data-jw-fine]").textContent = profile?.pricesDate ? `* Prix constatés en France en ${profile.pricesDate}.` : "";
  }

  async function loadProfile() {
    try { profile = await api(); } catch (error) { profile = { allowed: false, error: error.message, status: error.status }; }
    root.classList.toggle("is-locked", !profile?.allowed);
    if (profile?.allowed) renderMenu();
  }

  function showMenu() {
    stopTimer();
    run = null;
    setScreen("menu");
    host("idle");
    renderMenu();
    // Retour au menu après une partie : la musique du plateau repart.
    if (!theme || theme.paused) playTheme();
  }

  // Le générique de l'app est vertical : sur le web il passe dans un écran géant au milieu du plateau.
  function intro() {
    const video = $("[data-jw-video] video");
    const wide = Boolean(wideIntro());
    const source = new URL(wide ? INTRO_WIDE : INTRO_VIDEO, location.href).href;
    if (video.src !== source) video.src = source;
    $("[data-jw-video]").classList.toggle("is-wide", wide);
    setScreen("intro");
    try { video.currentTime = 0; } catch {}
    video.muted = false;
    silentIntro = false;
    $("[data-jw-video] > small").textContent = "Clic ou Entrée pour passer";
    // Son bloqué (ouverture sans clic) : l'intro tourne en muet et le premier geste remet le son
    // et la musique là où en est la vidéo, sans la relancer.
    video.play().catch(() => {
      silentIntro = true;
      $("[data-jw-video] > small").textContent = "🔊 Clique pour lancer le son";
      video.muted = true;
      video.play().catch(endIntro);
    });
    playTheme();
  }
  function soundIntro() {
    const video = $("[data-jw-video] video");
    silentIntro = false;
    $("[data-jw-video] > small").textContent = "Clic ou Entrée pour passer";
    video.muted = false;
    if (theme?.paused) theme.play().catch(() => {});
  }
  function endIntro() {
    if (root.dataset.screen !== "intro") return;
    silentIntro = false;
    $("[data-jw-video] video").pause();
    showMenu();
  }

  async function enter() {
    if (!profile?.allowed) await loadProfile();
    if (!profile?.allowed) {
      const guest = !profile?.error || profile.status === 401;
      $("[data-jw-locked]").innerHTML = `${escape(profile?.error || "Connecte-toi pour jouer au Juste Kafpoint.")}${guest ? ' <a href="/">Se connecter</a>' : ""}`;
      return;
    }
    intro();
  }

  // ---------- Partie ----------
  async function startGame() {
    stopTheme();
    beep("scan");
    const button = $("[data-jw-play]");
    button.disabled = true;
    try {
      const data = await api({ action: "start" });
      run = { id: data.runId, score: 0, busy: false, input: "" };
      paintScore(0);
      await openRound(data.round);
    } catch (error) {
      $("[data-jw-fine]").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  function paintSteps(round) {
    $("[data-jw-steps]").innerHTML = Array.from({ length: 5 }, (_, index) => `<li class="${index < round.index ? "is-done" : index === round.index ? "is-now" : ""}">${index + 1}</li>`).join("");
  }

  async function openRound(round) {
    if (!run || !round) return;
    run.round = round;
    run.input = "";
    paintSteps(round);
    if (round.kind !== "duel" || round.duel === 0) {
      $("[data-jw-card-kicker]").textContent = `MANCHE ${round.index + 1} / 5`;
      $("[data-jw-card-title]").textContent = round.title;
      $("[data-jw-card-help]").textContent = HELP[round.kind];
      setScreen("round");
      beep("scan");
      await wait(ROUND_INTRO_MS);
      if (!run) return;
      run.deadline = performance.now() + round.seconds * 1000;
    }
    renderRound(round);
    setScreen("game");
    host("think");
    startTimer();
    $("[data-jw-type]")?.focus({ preventScroll: true });
  }

  function productCard(product, extra = "") {
    const picture = product.image ? `<img src="${escape(product.image)}" alt="" />` : `<span class="jw-emoji" aria-hidden="true">${escape(product.emoji)}</span>`;
    return `<figure class="jw-product ${extra}" data-jw-product><div class="jw-shot">${picture}</div><figcaption><b>${escape(product.name)}</b><small>${escape(product.detail)}</small></figcaption><em class="jw-price" data-jw-price>?</em></figure>`;
  }

  function renderRound(round) {
    const stage = $("[data-jw-stage]");
    const wall = $("[data-jw-wall]");
    root.dataset.kind = round.kind;
    if (round.kind === "duel") {
      stage.innerHTML = `<p class="jw-ask${round.ask === "moins" ? " is-cheap" : ""}">Lequel est le <b>${round.ask === "moins" ? "MOINS" : "PLUS"} cher</b> ?</p><div class="jw-duel">${round.products.map((product, index) => `<button type="button" class="jw-pick" data-jw-pick="${index}"><kbd>${index ? "→" : "←"}</kbd>${productCard(product)}</button>`).join('<span class="jw-vs">OU</span>')}</div>`;
      // La question change d'un duel à l'autre : le plus cher OU le moins cher.
      const cheap = round.ask === "moins";
      root.classList.toggle("is-ask-cheap", cheap);
      wall.innerHTML = `<p class="jw-wall-title${cheap ? " is-cheap" : ""}">${cheap ? "Le MOINS cher ?" : "Le PLUS cher ?"}</p><p class="jw-duel-count"><b>${round.duel + 1}</b> / ${round.duels}</p>${round.streak > 1 ? `<p class="jw-streak">Série x${round.streak}</p>` : ""}<p class="jw-keys">Flèches ← → ou clic</p>`;
      return;
    }
    stage.innerHTML = round.kind === "caddie"
      ? `<div class="jw-cart">${round.products.map((product) => productCard(product, "is-small")).join("")}</div>`
      : productCard(round.products[0], "is-hero");
    if (round.kind === "bonprix") {
      wall.innerHTML = `<p class="jw-wall-title">Le bon prix</p><div class="jw-options">${round.options.map((value, index) => `<button type="button" data-jw-option="${index}"><kbd>${index + 1}</kbd><span class="jw-tag">${tag(value)}</span></button>`).join("")}</div><p class="jw-keys">Touches 1 à ${round.options.length} ou clic</p>`;
      return;
    }
    const label = round.kind === "caddie" ? "Total du caddie" : round.kind === "vitrine" ? "Sans dépasser" : `<span data-jw-tries>${round.triesLeft} essais</span>`;
    run.mini = null;
    run.maxi = null;
    wall.innerHTML = `<p class="jw-wall-title">${label}</p>
      ${round.kind === "plusmoins" ? `<div class="jw-range" data-jw-range></div>` : ""}
      <form class="jw-entry" data-jw-entry><label><span class="sr-only">Ton prix en euros</span><input data-jw-type inputmode="numeric" autocomplete="off" maxlength="9" placeholder="0" /></label><b>€</b><button type="submit">Valider</button></form>
      <div class="jw-history" data-jw-history></div>
      <p class="jw-keys">Tape le prix au clavier, puis Entrée</p>`;
    paintRange();
  }

  function paintRange() {
    const node = $("[data-jw-range]");
    if (!node) return;
    node.innerHTML = `<span>Mini<b>${run.mini == null ? "?" : euros(run.mini)}</b></span><span>Maxi<b>${run.maxi == null ? "?" : euros(run.maxi)}</b></span>`;
  }

  root.addEventListener("submit", (event) => {
    if (!event.target.closest("[data-jw-entry]")) return;
    event.preventDefault();
    const input = $("[data-jw-type]");
    const value = Number(String(input.value).replace(/\D/g, ""));
    if (!value || !run || run.busy) return;
    void send(value);
  });
  root.addEventListener("input", (event) => {
    const input = event.target.closest("[data-jw-type]");
    if (input) input.value = input.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9);
  });

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (target.closest("[data-jw-enter]")) return void enter();
    if (root.dataset.screen === "intro") return silentIntro ? soundIntro() : endIntro();
    if (target.closest("[data-jw-replay]")) return intro();
    if (target.closest("[data-jw-play], [data-jw-again]")) return void startGame();
    if (target.closest("[data-jw-menu]")) return showMenu();
    if (!run || run.busy || root.dataset.screen !== "game") return;
    const option = target.closest("[data-jw-option]");
    if (option) { option.classList.add("is-chosen"); return void send(Number(option.dataset.jwOption)); }
    const choice = target.closest("[data-jw-pick]");
    if (choice) { choice.classList.add("is-chosen"); return void send(Number(choice.dataset.jwPick)); }
  });

  document.addEventListener("keydown", (event) => {
    if (root.dataset.screen === "intro" && (event.key === "Escape" || event.key === " " || event.key === "Enter")) { event.preventDefault(); return silentIntro ? soundIntro() : endIntro(); }
    if (root.dataset.screen !== "game" || !run || run.busy) return;
    if (run.round.kind === "bonprix" && /^[1-9]$/.test(event.key)) $(`[data-jw-option="${Number(event.key) - 1}"]`)?.click();
    if (run.round.kind === "duel" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) { event.preventDefault(); $(`[data-jw-pick="${event.key === "ArrowLeft" ? 0 : 1}"]`)?.click(); }
  });

  async function send(value, timeout = false) {
    if (!run || run.busy) return;
    run.busy = true;
    root.classList.add("is-busy");
    if (timeout) stopTimer();
    let data;
    try {
      data = await api({ action: "answer", runId: run.id, value, timeout });
    } catch (error) {
      run.busy = false;
      root.classList.remove("is-busy");
      stamp(error.message, "bad");
      return;
    }
    const { feedback } = data;
    paintScore(data.score);
    if (feedback.end) stopTimer();
    await reveal(feedback);
    if (!run) return;
    // Fin de manche : on laisse le temps de regarder le prix, le joueur passe à la suite quand il veut.
    // Les duels s'enchaînent sous un même chrono : il est mis en pause le temps de la pop-up.
    if (feedback.end || data.result || feedback.kind === "duel") {
      await proceed(feedback, data.result ? "Voir le ticket" : "Question suivante");
      if (!run) return;
    }
    run.busy = false;
    root.classList.remove("is-busy");
    if (data.result) return finish(data);
    if (feedback.end || feedback.kind === "duel") return openRound(data.round);
    run.round = data.round;
    const input = $("[data-jw-type]");
    if (input) { input.value = ""; input.focus({ preventScroll: true }); }
  }

  async function reveal(feedback) {
    const kind = feedback.kind;
    if (kind === "plusmoins") {
      if (feedback.guess != null && feedback.hint === "plus") run.mini = Math.max(run.mini ?? 0, feedback.guess);
      if (feedback.guess != null && feedback.hint === "moins") run.maxi = Math.min(run.maxi ?? Infinity, feedback.guess);
      paintRange();
      if (feedback.guess != null) $("[data-jw-history]")?.insertAdjacentHTML("afterbegin", `<span class="is-${escape(feedback.hint)}">${euros(feedback.guess)} ${feedback.hint === "plus" ? "▲" : feedback.hint === "moins" ? "▼" : "✓"}</span>`);
      if (!feedback.end) {
        const tries = $("[data-jw-tries]");
        if (tries) tries.textContent = `${feedback.triesLeft} essai${feedback.triesLeft > 1 ? "s" : ""}`;
        stamp(feedback.hint === "plus" ? "▲ C'est plus !" : "▼ C'est moins !", feedback.hint);
        host(feedback.hint);
        beep("tick");
        return;
      }
      showPrice(feedback.price);
      const juste = feedback.hint === "juste";
      return judge(juste, feedback.points, juste ? "Le Juste Kafpoint !" : feedback.timeout ? "Temps écoulé" : "Raté !", juste, feedback.timeout);
    }
    if (kind === "bonprix") {
      const buttons = root.querySelectorAll("[data-jw-option]");
      buttons[feedback.answer]?.classList.add("is-right");
      if (!feedback.correct && feedback.choice >= 0) buttons[feedback.choice]?.classList.add("is-wrong");
      showPrice(feedback.price);
      return judge(feedback.correct, feedback.points, feedback.correct ? "Bon prix !" : feedback.timeout ? "Temps écoulé" : "Raté !", false, feedback.timeout);
    }
    if (kind === "duel") {
      root.querySelectorAll("[data-jw-pick]").forEach((node, index) => {
        const price = node.querySelector("[data-jw-price]");
        price.innerHTML = tag(feedback.prices[index]);
        price.classList.add("is-shown");
        const higher = feedback.prices[index] >= feedback.prices[1 - index];
        const lower = feedback.prices[index] <= feedback.prices[1 - index];
        node.classList.add((feedback.ask === "moins" ? lower : higher) ? "is-right" : "is-wrong");
      });
      if (feedback.timeout) return judge(false, 0, "Temps écoulé", false, true);
      if (feedback.correct) { beep("good"); float(`+${feedback.points}`); host("good"); } else { beep("bad"); host("bad"); }
      await wait(reducedMotion() ? 700 : 1100);
      return;
    }
    if (kind === "caddie") {
      root.querySelectorAll("[data-jw-product]").forEach((node, index) => {
        const price = node.querySelector("[data-jw-price]");
        price.innerHTML = tag(feedback.prices[index]);
        price.classList.add("is-shown");
      });
      $("[data-jw-history]")?.insertAdjacentHTML("afterbegin", `<span>Total : ${euros(feedback.total)}</span>`);
      return judge(feedback.points > 0, feedback.points, feedback.exact ? "Le Juste Kafpoint !" : feedback.timeout ? "Temps écoulé" : feedback.points > 600 ? "Pas loin !" : feedback.points ? "Bof…" : "Très loin", feedback.exact, feedback.timeout);
    }
    showPrice(feedback.price);
    if (feedback.over) host("bad", LINES.over[0]);
    return judge(!feedback.over && feedback.points > 0, feedback.points, feedback.exact ? "Le Juste Kafpoint !" : feedback.over ? "Trop cher !" : feedback.timeout ? "Temps écoulé" : feedback.points > 900 ? "Pas loin !" : "Trop bas", feedback.exact, feedback.timeout, feedback.over);
  }

  function showPrice(price) {
    const node = $("[data-jw-price]");
    if (!node) return;
    node.classList.add("is-shown");
    if (reducedMotion()) { node.innerHTML = tag(price); return; }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 700);
      node.innerHTML = tag(progress < 1 ? Math.round(price * (1 - (1 - progress) ** 3)) : price);
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  async function judge(good, points, text, juste = false, timeout = false, over = false) {
    run.verdict = { text, tone: juste ? "juste" : good ? "good" : "bad" };
    stamp(text, juste ? "juste" : good ? "good" : "bad");
    if (!over) host(juste ? "juste" : good ? "good" : "bad", timeout ? LINES.timeout[0] : undefined);
    beep(juste ? "juste" : good ? "good" : "bad");
    if (juste) root.classList.add("is-juste");
    if (points) float(`+${format(points)}`);
    await wait(REVEAL_MS);
    root.classList.remove("is-juste");
  }

  function proceed(feedback, label) {
    return new Promise((resolve) => {
      const verdict = run.verdict || { text: feedback.correct ? "Bien vu !" : "Raté !", tone: feedback.correct ? "good" : "bad" };
      run.verdict = null;
      const price = feedback.price != null ? `<p>Le bon prix : <b>${euros(feedback.price)}</b></p>` : feedback.total != null ? `<p>Ton caddie : <b>${euros(feedback.total)}</b></p>` : "";
      const box = document.createElement("div");
      box.className = `jw-next is-${verdict.tone}`;
      box.setAttribute("role", "dialog");
      box.innerHTML = `<strong>${escape(verdict.text)}</strong>${price}<p class="jw-next-points">${feedback.points ? `+${format(feedback.points)} pts` : "0 pt"}</p><button class="jw-cta" type="button">${label} ▶</button>`;
      $(".jw-center").append(box);
      const button = box.querySelector("button");
      button.focus({ preventScroll: true });
      const opened = performance.now();
      stopTimer();
      const done = () => {
        document.removeEventListener("keydown", onKey, true);
        box.remove();
        if (run?.deadline) run.deadline += performance.now() - opened;
        resolve();
      };
      const onKey = (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        if (performance.now() - opened > 400) done();
      };
      button.addEventListener("click", (event) => { event.stopPropagation(); done(); });
      document.addEventListener("keydown", onKey, true);
    });
  }

  function stamp(text, tone) {
    const node = document.createElement("div");
    node.className = `jw-stamp is-${tone}`;
    node.textContent = text.replace(/ ([!?])/g, " $1");
    $("[data-jw-set]").append(node);
    setTimeout(() => node.remove(), 1400);
  }
  function float(text) {
    const node = document.createElement("div");
    node.className = "jw-float";
    node.textContent = text;
    $("[data-jw-set]").append(node);
    setTimeout(() => node.remove(), 1200);
  }
  function paintScore(score) {
    const node = $("[data-jw-score]");
    node.textContent = format(score);
    node.classList.remove("is-bump");
    void node.offsetWidth;
    node.classList.add("is-bump");
  }

  // ---------- Chrono : l'anneau autour du score se vide ----------
  function startTimer() {
    stopTimer();
    const total = run.round.seconds * 1000;
    let lastSecond = 99;
    const tick = () => {
      if (!run) return;
      const left = Math.max(0, run.deadline - performance.now());
      root.style.setProperty("--jw-left", (left / total).toFixed(3));
      $("[data-jw-seconds]").textContent = Math.ceil(left / 1000);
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
    root.classList.remove("is-hurry");
  }

  // ---------- Fin : le ticket de caisse à côté du présentateur ----------
  function finish(data) {
    const result = data.result;
    run = null;
    stopTimer();
    setScreen("end");
    beep("scan");
    const tiers = profile?.tiers || [];
    const trial = profile?.me?.rewards === false;
    $("[data-jw-when]").textContent = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
    const best = Math.max(1, ...result.rounds.map((value) => value || 0));
    $("[data-jw-stats]").innerHTML = (profile?.rounds || []).map((round, index) => `<li><span>${index + 1}. ${escape(round.title)}</span><i style="--w:${((result.rounds[index] || 0) / best).toFixed(2)}"></i><b>${format(result.rounds[index] || 0)}</b></li>`).join("");
    const node = $("[data-jw-final]");
    const start = performance.now();
    const step = (now) => {
      const progress = reducedMotion() ? 1 : Math.min(1, (now - start) / 1100);
      node.textContent = `${format(result.score * (1 - (1 - progress) ** 3))} pts`;
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    $("[data-jw-rank]").innerHTML = result.tier
      ? `<small>Carte fidélité</small><b>${escape(result.tier.label)}</b><em>${trial ? "essai · 0 KP" : `+${result.tier.kp} KP`}</em>`
      : `<small>Carte fidélité</small><b>Aucune</b><em>${format(tiers[0]?.score || 0)} pts pour la première</em>`;
    const parts = [];
    if (data.record) parts.push("Nouveau record !");
    if (trial) parts.push("Phase d'essai : aucun KP pour l'instant.");
    else if (data.reward?.awarded) parts.push(`+${data.reward.awarded} KP ajoutés.`);
    else if (data.reward?.capped) parts.push(`Limite de ${data.me?.rewardsPerDay || 3} parties récompensées atteinte aujourd'hui.`);
    $("[data-jw-note]").textContent = parts.join(" ");
    host(result.tier ? "rich" : "bad", result.tier ? "Ça, c'est un client fidèle." : "Reviens quand t'auras révisé les prix.");
    if (data.me) profile.me = data.me;
    if (data.leaderboard) profile.leaderboard = data.leaderboard;
    if (data.reward?.awarded) window.dispatchEvent(new CustomEvent("immigre:kafpoints-changed"));
  }

  const introVideo = $("[data-jw-video] video");
  introVideo.addEventListener("ended", endIntro);
  introVideo.addEventListener("error", endIntro);
  host("idle");
  setScreen("curtain");
  // Comme QVGDK : un clic sur la bannière suffit, on entre directement sur le plateau (le rideau reste pour les invités).
  // Ce script est chargé sur toutes les pages de jeux : il ne démarre que sur celle du Juste Kafpoint.
  if (location.pathname.replace(/\/+$/, "") === "/juste-kafpoint" || new URLSearchParams(location.search).get("game") === "juste-kafpoint") {
    void loadProfile().then(() => { if (profile?.allowed) intro(); else void enter(); });
    for (const source of new Set(Object.values(POSES).flat())) new Image().src = MEDIA + source;
  }
})();
