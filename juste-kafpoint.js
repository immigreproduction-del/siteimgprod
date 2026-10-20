/* Le Juste Kafpoint : 5 manches pour trouver le bon prix, présentées par Mr SkyJames.
   DA du vrai Juste Prix (M6) : soleil bleu, cadres à ampoules, étiquette Mini / Maxi, chiffres à volets.
   Le serveur garde les prix : le téléphone envoie chaque réponse et reçoit l'indice ou le prix révélé. */
(() => {
  "use strict";
  const INTRO_MS = 1700;
  const REVEAL_MS = 2000;
  const MEDIA = "/assets/games/kafmillion-media/";
  const LOGO = "/assets/juste-kafpoint/ui/logo.webp?v=1";
  const GENERIQUE_MS = 5600;
  const KINDS = {
    plusmoins: { help: "Trouve le prix à l'euro près. 6 essais.", input: "keypad", line: "Plus ou moins. Six essais, pas un de plus." },
    bonprix: { help: "Un seul de ces prix est le bon.", input: "options", line: "Un seul prix est honnête. Les autres, c'est le marché noir." },
    duel: { help: "Touche le produit le plus cher.", input: "duel", line: "Lequel coûte le plus ? Réfléchis pas trop." },
    caddie: { help: "Le total du caddie, à l'euro près.", input: "keypad", line: "Fais le total. Comme à la caisse, sans calculette." },
    vitrine: { help: "Le plus proche possible, sans dépasser.", input: "keypad", line: "Le plus proche… mais tu dépasses pas. Sinon c'est zéro." },
  };
  // Les poses de Mr SkyJames (les mêmes que dans Qui veut gagner des Kafpoints).
  const POSES = {
    intro: ["presenter/06_pointe_sur_le_cote.png", "presenter/01_pointe_camera.png"],
    think: ["attentereponse.png", "presenter/13_tasse.png", "presenter/04_reflexion.png", "question.png"],
    plus: ["presenter/15_idee_tempe.png", "presenter/06_pointe_sur_le_cote.png"],
    moins: ["presenter/07_stop.png", "presenter/16_lunettes.png"],
    good: ["bravo.png", "presenter/09_pouce_simple.png", "presenter/10_double_pouce.png", "presenter/02_pouce_leve_casque.png"],
    juste: ["presenter/17_victoire.png", "presenter/14_surprise.png"],
    bad: ["tromper.png", "presenter/05_machiavelique.png", "presenter/11_chut.png"],
    over: ["presenter/07_stop.png", "presenter/14_surprise.png"],
    rich: ["presenter/08_argent.png", "presenter/12_coeur_mains.png"],
  };
  const LINES = {
    think: ["Prends ton temps… enfin, pas trop.", "Au bled c'est moins cher, hein.", "Je dis rien. Je regarde."],
    plus: ["C'est plus ! On n'est pas au bled ici.", "Plus ! Paris c'est pas le souk.", "Monte, monte."],
    moins: ["Moins ! Wallah c'est pas si cher.", "Moins ! Tu t'es cru chez Hermès ?", "Redescends un peu."],
    good: ["Bien vu.", "Ça, c'est un client.", "Propre."],
    juste: ["LE JUSTE KAFPOINT ! À l'euro près.", "Wallah t'es un expert du bled."],
    bad: ["Raté. Au bled on t'aurait arnaqué.", "Non non non.", "Wallah c'est pas ça."],
    over: ["Trop cher ! T'as dépassé, c'est zéro."],
    timeout: ["Le temps, mon frère, le temps !"],
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  let root = null;
  let run = null;
  let profile = null;
  let timer = 0;
  let audio = null;

  const $ = (selector) => root?.querySelector(selector);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const format = (value) => Math.round(value).toLocaleString("fr-FR");
  const euros = (value) => `${Number(value).toLocaleString("fr-FR", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
  // Étiquette à la française : « 12€99 », les centimes en petit.
  const tag = (value) => {
    const [whole, cents] = Number(value).toFixed(2).split(".");
    return `<b>${Number(whole).toLocaleString("fr-FR")}</b><sup>€${cents === "00" ? "" : cents}</sup>`;
  };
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

  // Petits sons synthétisés : bip de caisse, bonne réponse, mauvaise.
  function beep(kind) {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio ||= new Context();
      if (audio.state !== "running") audio.resume?.();
      const now = audio.currentTime;
      const notes = kind === "good" ? [660, 880, 1320] : kind === "juste" ? [523, 659, 784, 1047] : kind === "bad" ? [220, 160] : kind === "scan" ? [1850] : [1000];
      notes.forEach((frequency, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = kind === "bad" ? "sawtooth" : kind === "scan" ? "square" : "triangle";
        oscillator.frequency.value = frequency;
        const at = now + index * (kind === "tick" || kind === "scan" ? 0 : .09);
        const length = kind === "tick" ? .06 : kind === "scan" ? .12 : .22;
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(kind === "tick" ? .06 : kind === "scan" ? .05 : .14, at + .01);
        gain.gain.exponentialRampToValueAtTime(.0001, at + length);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(at);
        oscillator.stop(at + length + .03);
      });
    } catch {}
  }

  // ---------- Mr SkyJames ----------
  function host(mood, line) {
    const image = $("[data-jkp-host-img]");
    const bubble = $("[data-jkp-host-line]");
    if (!image || !bubble) return;
    const src = MEDIA + pick(POSES[mood] || POSES.think);
    if (image.getAttribute("src") !== src) image.setAttribute("src", src);
    bubble.textContent = line || pick(LINES[mood] || LINES.think);
    const box = $("[data-jkp-host]");
    box.classList.remove("is-pop");
    void box.offsetWidth;
    box.classList.add("is-pop");
  }

  // ---------- Écrans ----------
  function build() {
    root = document.createElement("div");
    root.className = "jkp";
    root.dataset.screen = "menu";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Le Juste Kafpoint");
    const today = new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
    root.innerHTML = `
      <i class="jkp-sun" aria-hidden="true"></i>
      <header class="jkp-hud">
        <button type="button" class="jkp-close" data-jkp-close aria-label="Quitter">×</button>
        <div class="jkp-score"><small>SCORE</small><strong data-jkp-score>0</strong></div>
        <ol class="jkp-step" data-jkp-step></ol>
      </header>
      <section class="jkp-panel jkp-generique" data-jkp-generique aria-label="Générique">
        <small class="jkp-presents">IMMIGRÉ GAMES présente</small>
        <img class="jkp-generique-logo" src="${LOGO}" alt="Le Juste Kafpoint" />
        <p class="jkp-chant"><span>Allez viens, donne ton prix !</span><span>Au bled c'est moins cher…</span><b>WALLAH C'EST TROP CHER !</b></p>
        <small class="jkp-skip">Touche pour passer</small>
      </section>
      <section class="jkp-panel jkp-menu">
        <div class="jkp-cover">
          <img class="jkp-cover-host" src="${MEDIA}menu.png" alt="" />
          <img class="jkp-logo" src="${LOGO}" alt="Le Juste Kafpoint" />
          <p class="jkp-slogan">Au bled c'est moins cher.</p>
        </div>
        <div class="jkp-frame"><i class="jkp-bulbs" aria-hidden="true"></i><ol class="jkp-rounds" data-jkp-rounds></ol><i class="jkp-bulbs" aria-hidden="true"></i></div>
        <div class="jkp-me" data-jkp-me></div>
        <button type="button" class="jkp-play" data-jkp-play>JOUER</button>
        <ol class="jkp-tiers" data-jkp-tiers></ol>
        <section class="jkp-board"><h2>Meilleurs clients</h2><ol data-jkp-board><li class="is-empty">Chargement…</li></ol></section>
        <p class="jkp-fine" data-jkp-fine></p>
        <button type="button" class="jkp-replay" data-jkp-generique-again>Revoir le générique</button>
      </section>
      <section class="jkp-panel jkp-intro" aria-live="assertive">
        <div class="jkp-screen"><i class="jkp-bulbs" aria-hidden="true"></i><small data-jkp-intro-kicker></small><strong data-jkp-intro-title></strong><p data-jkp-intro-help></p><i class="jkp-bulbs" aria-hidden="true"></i></div>
      </section>
      <section class="jkp-panel jkp-game">
        <div class="jkp-timer"><i data-jkp-timer></i></div>
        <div class="jkp-host" data-jkp-host><img data-jkp-host-img alt="" /><p data-jkp-host-line></p></div>
        <div class="jkp-stage" data-jkp-stage></div>
        <div class="jkp-answer" data-jkp-answer></div>
      </section>
      <section class="jkp-panel jkp-end">
        <img class="jkp-end-logo" src="${LOGO}" alt="" />
        <div class="jkp-receipt">
          <header><b>IMMIGRÉ MARKET</b><small>Le Juste Kafpoint · caisse n°1</small><small data-jkp-when></small></header>
          <dl class="jkp-stats" data-jkp-stats></dl>
          <p class="jkp-total"><span>TOTAL</span><strong data-jkp-final>0</strong></p>
          <p class="jkp-rank" data-jkp-rank></p>
          <p class="jkp-note" data-jkp-note></p>
          <i class="jkp-barcode" aria-hidden="true"></i>
          <footer>Merci de votre visite. Au bled c'est moins cher.</footer>
        </div>
        <img class="jkp-end-host" data-jkp-end-host alt="" />
        <div class="jkp-actions"><button type="button" class="jkp-play" data-jkp-again>REJOUER</button><button type="button" class="jkp-quit" data-jkp-menu>Menu</button></div>
      </section>`;
    root.addEventListener("click", onClick);
    document.body.append(root);
    // On précharge les poses pour qu'elles s'affichent sans trou.
    for (const src of new Set(Object.values(POSES).flat())) new Image().src = MEDIA + src;
  }

  function setScreen(screen) { root.dataset.screen = screen; }

  function renderMenu() {
    const rounds = profile?.rounds || [];
    $("[data-jkp-rounds]").innerHTML = rounds.map((round, index) => `<li><b>${index + 1}</b><span>${escape(round.title)}</span><small>${round.seconds} s</small></li>`).join("");
    const trial = profile?.me?.rewards === false;
    $("[data-jkp-tiers]").innerHTML = (profile?.tiers || []).map((tier) => `<li><b>${format(tier.score)}</b><small>${trial ? escape(tier.label) : `+${tier.kp} KP`}</small></li>`).join("");
    const me = profile?.me;
    $("[data-jkp-me]").innerHTML = me ? `<span class="jkp-sticker"><small>TON RECORD</small><b>${format(me.bestScore)}</b></span>${trial ? `<span class="jkp-sticker is-trial"><small>PHASE D'ESSAI</small><b>0 KP</b></span>` : `<span class="jkp-sticker"><small>PARTIES RÉCOMPENSÉES</small><b>${me.rewardsLeft} / ${me.rewardsPerDay}</b></span>`}` : "";
    const rows = profile?.leaderboard || [];
    $("[data-jkp-board]").innerHTML = rows.length
      ? rows.map((row) => `<li><i>${row.rank}</i>${row.avatarUrl ? `<img src="${escape(row.avatarUrl)}" alt="" loading="lazy" />` : "<em></em>"}<span>${escape(row.displayName)}</span><b>${format(row.bestScore)}</b></li>`).join("")
      : `<li class="is-empty">Personne n'a encore joué. À toi.</li>`;
    $("[data-jkp-fine]").textContent = profile?.pricesDate ? `* Prix constatés en France en ${profile.pricesDate}. Dans la limite des stocks disponibles.` : "";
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
    beep("scan");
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
    $("[data-jkp-step]").innerHTML = Array.from({ length: 5 }, (_, index) => `<li class="${index < round.index ? "is-done" : index === round.index ? "is-now" : ""}">${index + 1}</li>`).join("");
    if (round.kind !== "duel" || round.duel === 0) {
      $("[data-jkp-intro-kicker]").textContent = `MANCHE ${round.index + 1}`;
      $("[data-jkp-intro-title]").textContent = round.title;
      $("[data-jkp-intro-help]").textContent = KINDS[round.kind].help;
      setScreen("intro");
      beep("scan");
      await wait(INTRO_MS);
      if (!run) return;
      run.deadline = performance.now() + round.seconds * 1000;
      host("intro", KINDS[round.kind].line);
    }
    renderRound(round);
    setScreen("game");
    startTimer();
  }

  function productCard(product, extra = "") {
    const picture = product.image
      ? `<img src="${escape(product.image)}" alt="" />`
      : `<span class="jkp-emoji" aria-hidden="true">${escape(product.emoji)}</span>`;
    return `<figure class="jkp-product ${extra}" data-jkp-product="${escape(product.id)}"><div class="jkp-shot">${picture}</div><figcaption><b>${escape(product.name)}</b><small>${escape(product.detail)}</small></figcaption><em class="jkp-price" data-jkp-price>?</em></figure>`;
  }

  function renderRound(round) {
    const stage = $("[data-jkp-stage]");
    const answer = $("[data-jkp-answer]");
    root.dataset.kind = round.kind;
    if (round.kind === "duel") {
      stage.innerHTML = `<p class="jkp-ask">Le plus cher ? <b>${round.duel + 1} / ${round.duels}</b>${round.streak > 1 ? ` <i>SÉRIE x${round.streak}</i>` : ""}</p>
        <div class="jkp-duel">${round.products.map((product, index) => `<button type="button" class="jkp-pick" data-jkp-pick="${index}">${productCard(product)}</button>`).join('<span class="jkp-vs">OU</span>')}</div>`;
      answer.innerHTML = "";
      return;
    }
    if (round.kind === "caddie") stage.innerHTML = `<div class="jkp-cart">${round.products.map((product) => productCard(product, "is-small")).join("")}</div>`;
    else stage.innerHTML = productCard(round.products[0], round.kind === "vitrine" ? "is-big" : "");
    if (round.kind === "bonprix") {
      answer.innerHTML = `<div class="jkp-options">${round.options.map((value, index) => `<button type="button" data-jkp-option="${index}">${tag(value)}</button>`).join("")}</div>`;
      return;
    }
    const label = round.kind === "caddie" ? "TOTAL" : round.kind === "vitrine" ? "SANS DÉPASSER" : `<span data-jkp-tries>${round.triesLeft} essais</span>`;
    // Plus ou moins : l'étiquette Mini / Maxi du vrai Juste Prix resserre la fourchette.
    run.mini = null;
    run.maxi = null;
    const range = round.kind === "plusmoins" ? `<p class="jkp-range" data-jkp-range></p>` : "";
    answer.innerHTML = `${range}<output class="jkp-display" data-jkp-display><small>${label}</small><span class="jkp-flips" data-jkp-flips></span><b>€</b></output>
      <div class="jkp-keypad">${["7", "8", "9", "4", "5", "6", "1", "2", "3", "⌫", "0", "OK"].map((key) => `<button type="button" data-jkp-key="${key}" class="${key === "OK" ? "is-ok" : key === "⌫" ? "is-back" : ""}">${key === "OK" ? "VALIDER" : key === "⌫" ? "CORR." : key}</button>`).join("")}</div>`;
    paintDisplay();
    paintRange();
  }

  // Chiffres à volets, comme le panneau « 1 2 3 4 » du plateau.
  function paintDisplay() {
    const node = $("[data-jkp-flips]");
    if (!node) return;
    const digits = (run.input || "0").split("");
    node.innerHTML = digits.map((digit, index) => `<i class="${index === digits.length - 1 && run.input ? "is-new" : ""}">${digit}</i>`).join("");
    node.classList.toggle("is-empty", !run.input);
  }

  function paintRange() {
    const node = $("[data-jkp-range]");
    if (!node) return;
    node.innerHTML = `<span>Mini : <b>${run.mini == null ? "?" : euros(run.mini)}</b></span><span>Maxi : <b>${run.maxi == null ? "?" : euros(run.maxi)}</b></span>`;
  }

  function onClick(event) {
    const target = event.target;
    if (target.closest("[data-jkp-close]")) return close();
    if (root.dataset.screen === "generique") return endGenerique();
    if (target.closest("[data-jkp-generique-again]")) return generique();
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
    const choice = target.closest("[data-jkp-pick]");
    if (choice) { choice.classList.add("is-chosen"); return void send(Number(choice.dataset.jkpPick)); }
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
      if (feedback.guess != null && feedback.hint === "plus") run.mini = Math.max(run.mini ?? 0, feedback.guess);
      if (feedback.guess != null && feedback.hint === "moins") run.maxi = Math.min(run.maxi ?? Infinity, feedback.guess);
      paintRange();
      if (!feedback.end) {
        const tries = $("[data-jkp-tries]");
        if (tries) tries.textContent = `${feedback.triesLeft} essai${feedback.triesLeft > 1 ? "s" : ""}`;
        stamp(feedback.hint === "plus" ? "▲ C'EST PLUS !" : "▼ C'EST MOINS !", feedback.hint);
        host(feedback.hint);
        beep("tick");
        haptic("light");
        return;
      }
      showPrice(feedback.price);
      const juste = feedback.hint === "juste";
      return judge(juste, feedback.points, juste ? "LE JUSTE KAFPOINT !" : feedback.timeout ? "TEMPS ÉCOULÉ" : "RATÉ !", juste, feedback.timeout);
    }
    if (kind === "bonprix") {
      const buttons = root.querySelectorAll("[data-jkp-option]");
      buttons[feedback.answer]?.classList.add("is-right");
      if (!feedback.correct && feedback.choice >= 0) buttons[feedback.choice]?.classList.add("is-wrong");
      showPrice(feedback.price);
      return judge(feedback.correct, feedback.points, feedback.correct ? "BON PRIX !" : feedback.timeout ? "TEMPS ÉCOULÉ" : "RATÉ !", false, feedback.timeout);
    }
    if (kind === "duel") {
      root.querySelectorAll("[data-jkp-pick]").forEach((node, index) => {
        const price = node.querySelector("[data-jkp-price]");
        price.innerHTML = tag(feedback.prices[index]);
        price.classList.add("is-shown");
        node.classList.add(feedback.prices[index] >= feedback.prices[1 - index] ? "is-right" : "is-wrong");
      });
      if (feedback.timeout) return judge(false, 0, "TEMPS ÉCOULÉ", false, true);
      if (feedback.correct) { beep("good"); haptic("success"); float(`+${feedback.points}`); host("good"); } else { beep("bad"); haptic("heavy"); host("bad"); }
      await wait(reducedMotion() ? 700 : 1100);
      return;
    }
    if (kind === "caddie") {
      root.querySelectorAll("[data-jkp-product]").forEach((node, index) => {
        const price = node.querySelector("[data-jkp-price]");
        price.innerHTML = tag(feedback.prices[index]);
        price.classList.add("is-shown");
      });
      const display = $("[data-jkp-display]");
      if (display) display.innerHTML = `<small>TOTAL</small><span class="jkp-flips">${Number(feedback.total).toFixed(2).replace(".", ",").split("").map((digit) => digit === "," ? "<em>,</em>" : `<i>${digit}</i>`).join("")}</span><b>€</b>`;
      return judge(feedback.points > 0, feedback.points, feedback.exact ? "LE JUSTE KAFPOINT !" : feedback.timeout ? "TEMPS ÉCOULÉ" : `${feedback.points > 600 ? "PAS LOIN !" : feedback.points ? "BOF…" : "TRÈS LOIN"}`, feedback.exact, feedback.timeout);
    }
    showPrice(feedback.price);
    if (feedback.over) host("over");
    return judge(!feedback.over && feedback.points > 0, feedback.points, feedback.exact ? "LE JUSTE KAFPOINT !" : feedback.over ? "TROP CHER !" : feedback.timeout ? "TEMPS ÉCOULÉ" : feedback.points > 900 ? "PAS LOIN !" : "TROP BAS", feedback.exact, feedback.timeout, feedback.over);
  }

  function showPrice(price) {
    const node = $("[data-jkp-price]");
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
    stamp(text, juste ? "juste" : good ? "good" : "bad");
    if (!over) host(juste ? "juste" : timeout ? "bad" : good ? "good" : "bad", timeout ? LINES.timeout[0] : undefined);
    if (juste) { beep("juste"); haptic("success"); root.classList.add("is-juste"); }
    else if (good) { beep("good"); haptic("success"); }
    else { beep("bad"); haptic("heavy"); }
    if (points) float(`+${format(points)}`);
    await wait(REVEAL_MS);
    root?.classList.remove("is-juste");
  }

  // Tampon façon promo collée sur le prospectus.
  function stamp(text, tone) {
    const node = document.createElement("div");
    node.className = `jkp-stamp is-${tone}`;
    node.textContent = text.replace(/ ([!?])/g, "\u00a0$1");
    node.style.setProperty("--tilt", `${(Math.random() * 8 - 4).toFixed(1)}deg`);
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
  function toast(text) { stamp(text, "bad"); }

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

  // ---------- Fin : le ticket de caisse ----------
  function finish(data) {
    const result = data.result;
    run = null;
    stopTimer();
    setScreen("end");
    haptic("success");
    beep("scan");
    $("[data-jkp-when]").textContent = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
    const node = $("[data-jkp-final]");
    const start = performance.now();
    const step = (now) => {
      const progress = reducedMotion() ? 1 : Math.min(1, (now - start) / 1100);
      node.textContent = `${format(result.score * (1 - (1 - progress) ** 3))} pts`;
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    const tiers = profile?.tiers || [];
    const trial = profile?.me?.rewards === false;
    $("[data-jkp-rank]").innerHTML = result.tier
      ? `<span>CARTE FIDÉLITÉ</span><b>${escape(result.tier.label)}</b><em>${trial ? "essai · 0 KP" : `+${result.tier.kp} KP`}</em>`
      : `<span>CARTE FIDÉLITÉ</span><b>Aucune</b><em>${format(tiers[0]?.score || 0)} pts pour la première</em>`;
    $("[data-jkp-stats]").innerHTML = (profile?.rounds || []).map((round, index) => `<div><dt>${index + 1} ${escape(round.title)}</dt><dd>${format(result.rounds[index] || 0)}</dd></div>`).join("");
    const parts = [];
    if (data.record) parts.push("** NOUVEAU RECORD **");
    if (trial) parts.push("Phase d'essai : aucun KP pour l'instant.");
    else if (data.reward?.awarded) parts.push(`+${data.reward.awarded} KP ajoutés.`);
    else if (data.reward?.capped) parts.push(`Limite de ${data.me?.rewardsPerDay || 3} parties récompensées atteinte aujourd'hui.`);
    if (data.me && !trial) parts.push(`Parties récompensées restantes : ${data.me.rewardsLeft}.`);
    $("[data-jkp-note]").textContent = parts.join(" ");
    $("[data-jkp-end-host]").src = MEDIA + pick(result.tier ? POSES.rich : POSES.bad);
    if (data.me) profile.me = data.me;
    if (data.leaderboard) profile.leaderboard = data.leaderboard;
    if (data.reward?.awarded) window.dispatchEvent(new CustomEvent("immigre:kafpoints-changed"));
  }

  // ---------- Générique : logo, chant du bled, puis le menu ----------
  let generiqueTimer = 0;
  function generique() {
    setScreen("generique");
    const node = $("[data-jkp-generique]");
    node.classList.remove("is-playing");
    void node.offsetWidth;
    node.classList.add("is-playing");
    fanfare();
    clearTimeout(generiqueTimer);
    generiqueTimer = setTimeout(endGenerique, reducedMotion() ? 1800 : GENERIQUE_MS);
  }
  function endGenerique() {
    clearTimeout(generiqueTimer);
    if (root?.dataset.screen === "generique") showMenu();
  }
  // Petite fanfare synthétisée : pas la musique du vrai jeu, juste un « ta-da ».
  function fanfare() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio ||= new Context();
      if (audio.state !== "running") audio.resume?.();
      const now = audio.currentTime + .05;
      [[523, 0, .14], [659, .15, .14], [784, .3, .14], [1047, .45, .5], [784, 1.05, .12], [1047, 1.2, .7]].forEach(([frequency, at, length]) => {
        for (const type of ["square", "triangle"]) {
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();
          oscillator.type = type;
          oscillator.frequency.value = frequency * (type === "square" ? 1 : 2);
          gain.gain.setValueAtTime(.0001, now + at);
          gain.gain.exponentialRampToValueAtTime(type === "square" ? .05 : .03, now + at + .02);
          gain.gain.exponentialRampToValueAtTime(.0001, now + at + length);
          oscillator.connect(gain).connect(audio.destination);
          oscillator.start(now + at);
          oscillator.stop(now + at + length + .05);
        }
      });
    } catch {}
  }

  // ---------- Ouverture ----------
  function open() {
    if (!profile?.allowed) return;
    if (!root?.isConnected) build();
    document.body.classList.add("jkp-open");
    renderMenu();
    generique();
    void loadProfile();
  }
  function close() {
    clearTimeout(generiqueTimer);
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
