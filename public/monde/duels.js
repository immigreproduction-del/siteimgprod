/* Kafmonde — les défis entre joueurs : morpion (X/O) et chifoumi (2 manches gagnantes). On défie
   quelqu'un du même lieu depuis sa fiche, il accepte ou refuse, puis la partie se joue dans un petit
   panneau. Le serveur du lieu tient la partie (à qui le tour, case libre, choix du chifoumi secrets
   jusqu'à ce que les deux aient joué) et la montre à tout le lieu ; le résultat part dans le t'chat.
   Quitter le lieu, c'est abandonner. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const desktop = document.documentElement.classList.contains("kafapp");
  const GAME = { morpion: "Morpion", chifoumi: "Chifoumi" };
  const HANDS = { p: { label: "Pierre", icon: "✊" }, f: { label: "Feuille", icon: "✋" }, c: { label: "Ciseaux", icon: "✌️" } };
  const ASK_MS = 25 * 1000;     // sans réponse, le défi tombe
  const SHOW_MS = 12 * 1000;    // une partie finie reste affichée
  // Une manche de chifoumi se joue en spectacle : chi… fou… mi ! (trois secousses des poings), les mains
  // s'ouvrent, la gagnante écrase l'autre (à égalité, elles se cognent), puis seulement le score bouge.
  const SHAKE_MS = 450;
  const REVEAL_AT = 3 * SHAKE_MS;
  const STRIKE_AT = REVEAL_AT + 450;
  const ROUND_MS = STRIKE_AT + 1150;
  const NO = {
    absent: "Cette personne n'est plus dans le coin.",
    occupé: "Déjà en plein défi, réessaie tout à l'heure.",
    toi: "Finis d'abord ta partie.",
    plein: "Trop de défis en cours ici, réessaie dans un instant.",
  };

  const duels = new Map();      // id → défi, tel que le lieu l'envoie
  let options = null;
  let mine = "";                // le défi qui me concerne, dans le panneau
  let myPick = null;            // { id, round, hand } : mon choix de la manche en cours (le serveur le garde secret)
  let dropped = "";             // le défi que je viens d'annuler ou de refuser : pas d'écran de fin
  let askTimer = 0;
  let closeTimer = 0;
  let show = null;              // { id, round, timers } : la manche de chifoumi en train de se jouer à l'écran

  const meId = () => options?.me()?.id || "";
  const sideOf = (duel) => (duel.a === meId() ? "a" : duel.b === meId() ? "b" : "");
  const otherName = (duel, side) => (side === "a" ? duel.bn : duel.an) || "quelqu'un";
  const otherId = (duel, side) => (side === "a" ? duel.b : duel.a);
  const busy = () => [...duels.values()].some((duel) => duel.st === "play" && sideOf(duel));

  function el(tag, className = "", text = "") {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function button(label, className, onClick) {
    const node = el("button", className, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }

  // ---------- Ce qu'on envoie ----------

  function challenge(person, game) {
    if (!GAME[game] || !person?.id) return;
    if (!options.send({ t: "duel", a: "ask", to: person.id, g: game })) options.flash("Hors ligne : pas de défi pour l'instant.");
  }
  const act = (duel, a, extra = {}) => options.send({ t: "duel", a, d: duel.id, ...extra });
  // Annuler mon défi, ou dire non merci : le panneau se ferme aussitôt.
  function drop(duel) {
    dropped = duel.id;
    clearTimeout(askTimer);
    act(duel, "no");
    close();
  }

  // ---------- Ce qui arrive ----------

  function take(duel, quiet = false) {
    if (!duel?.id) return;
    const before = duels.get(duel.id) || null;
    duels.set(duel.id, duel);
    // Une manche de chifoumi vient de tomber : le t'chat et l'écran de fin attendent qu'elle soit jouée.
    const fresh = !quiet && duel.g === "chifoumi" && before?.st === "play" && Boolean(duel.last) && duel.last.round !== before.last?.round;
    const wait = fresh ? ROUND_MS : 0;
    if (duel.st === "end") {
      if (!quiet && before?.st === "play" && duel.win !== null && duel.win !== undefined) setTimeout(() => announce(duel), wait);
      setTimeout(() => { if (duels.get(duel.id) === duel) duels.delete(duel.id); }, SHOW_MS + wait + 1000);
    }
    const side = sideOf(duel);
    if (!side) return;
    if (duel.id === dropped) return;
    // Une partie jouée jusqu'au bout : les missions du jour (missions.js) la comptent.
    if (duel.st === "end" && before?.st === "play" && !quiet && duel.win !== null && duel.win !== undefined) window.WorldMissions?.duel(duel.win === side);
    // La fin d'un ancien défi ne prend pas la place de celui en cours.
    const shown = duels.get(mine);
    if (duel.st === "end" && mine && mine !== duel.id && shown && shown.st !== "end") return;
    mine = duel.id;
    if (fresh) play(duel, side);
    else if (!quiet) cue(before, duel, side);
    clearTimeout(askTimer);
    if (duel.st === "ask" && side === "a") askTimer = setTimeout(() => act(duel, "no", { late: true }), ASK_MS);
    clearTimeout(closeTimer);
    if (duel.st === "end") closeTimer = setTimeout(() => { if (mine === duel.id) close(); }, SHOW_MS + wait);
    render();
  }

  // Le résultat d'une partie jouée, pour tout le lieu.
  function announce(duel) {
    const game = duel.g === "morpion" ? " au morpion" : " au chifoumi";
    const a = { id: duel.a, name: duel.an };
    const b = { id: duel.b, name: duel.bn };
    const [winner, loser] = duel.win === "a" ? [a, b] : [b, a];
    const parts = duel.win === ""
      ? [a, " et ", b, ` font match nul${game}.`]
      : duel.why === "abandon" || duel.why === "parti"
        ? [winner, ` gagne${game} : `, loser, duel.why === "parti" ? " a quitté le lieu." : " abandonne."]
        : [winner, " bat ", loser, `${game} !`];
    options.announce(parts, duel.g === "morpion" ? "⭕" : "✊");
  }

  // Les petits sons de la partie.
  function cue(before, duel, side) {
    const sound = (name) => options.sound(name);
    if (duel.st === "ask") {
      if (!before && side === "b") sound("psst");
    } else if (duel.st === "play") {
      if (duel.g === "morpion") {
        if (before?.cells && before.cells !== duel.cells) sound("plop");
        if (duel.turn === side && before?.turn !== side) setTimeout(() => sound("blip"), 150);
      }
    } else if (before && before.st !== "end") ending(duel, side);
  }
  function ending(duel, side) {
    if (duel.win === side) options.sound("jackpot");
    else if (duel.win === "") options.sound("pop");
    else if (duel.win) options.sound("honk");
  }

  // La manche jouée à l'écran. Les deux choix n'arrivent qu'ici, une fois les deux mains jouées.
  function play(duel, side) {
    stop();
    const last = duel.last;
    const result = last.w === "" ? "tie" : last.w === side ? "win" : "lose";
    show = { id: duel.id, round: last.round, timers: [] };
    const ring = () => panel()?.querySelector(".monde-duel-arena");
    const chant = (text) => { const node = ring()?.querySelector(".monde-duel-chant"); if (node) node.textContent = text; };
    const at = (ms, step) => show.timers.push(setTimeout(step, ms));
    options.sound("thunk");
    at(SHAKE_MS, () => { chant("fou…"); options.sound("thunk"); });
    at(2 * SHAKE_MS, () => { chant("mi !"); options.sound("whoosh"); });
    at(REVEAL_AT, () => {
      const node = ring();
      if (!node) return;
      node.querySelector(".is-me i").textContent = HANDS[last[side]].icon;
      node.querySelector(".is-them i").textContent = HANDS[last[side === "a" ? "b" : "a"]].icon;
      node.dataset.phase = "show";
      options.sound("pop");
    });
    at(STRIKE_AT, () => {
      const node = ring();
      if (node) Object.assign(node.dataset, { phase: "strike", result });
      chant(result === "tie" ? "Égalité !" : result === "win" ? "Pour toi !" : `Pour ${otherName(duel, side)}`);
      options.sound(result === "tie" ? "clong" : "crunch");
    });
    at(ROUND_MS, () => {
      show = null;
      render();
      if (last.w) panel()?.querySelector(".monde-duel-score")?.classList.add("is-bump");
      if (duel.st === "end" && mine === duel.id) ending(duel, side);
    });
  }
  function stop() {
    for (const timer of show?.timers || []) clearTimeout(timer);
    show = null;
  }

  // Les deux poings face à face, pour la manche en train de se jouer.
  function arena(duel, side) {
    const node = el("div", "monde-duel-arena");
    node.dataset.phase = "shake";
    const fighter = (who, label) => {
      const box = el("div", `monde-duel-fighter is-${who}`);
      const hand = el("span", "monde-duel-hand");
      hand.append(el("i", "", HANDS.p.icon));
      box.append(hand, el("small", "", label));
      return box;
    };
    node.append(fighter("me", "Toi"), el("b", "monde-duel-chant", "Chi…"), fighter("them", otherName(duel, side)));
    return node;
  }

  // ---------- Le panneau ----------

  const panel = () => $("#mondeDuel");

  function close() {
    clearTimeout(closeTimer);
    stop();
    mine = "";
    const root = panel();
    root.hidden = true;
    delete root.dataset.folded;
    delete root.dataset.duel;
  }

  function fold(root, folded) {
    root.dataset.folded = String(folded);
    const toggle = root.querySelector(".at-duel-toggle");
    if (!toggle) return;
    toggle.setAttribute("aria-expanded", String(!folded));
    toggle.textContent = folded ? `Afficher · ${GAME[root.dataset.game]}` : "Réduire le défi";
  }

  // Le résultat, vu de mon côté.
  function outcome(duel, side) {
    const name = otherName(duel, side);
    if (duel.win === side) return { title: "Gagné !", text: duel.why === "abandon" ? `${name} abandonne.` : duel.why === "parti" ? `${name} a quitté le lieu.` : `Tu bats ${name}.` };
    if (duel.win === "") return { title: "Égalité", text: `Match nul contre ${name}.` };
    if (duel.win) return { title: "Perdu…", text: duel.why === "abandon" ? "Tu as abandonné." : duel.why === "parti" ? "Tu as quitté le lieu." : `${name} gagne cette fois.` };
    if (duel.why === "refus") return { title: "Défi refusé", text: side === "a" ? `${name} ne veut pas jouer.` : "Tu as refusé." };
    // Un défi jamais accepté n'a ni grille ni score.
    if (duel.why === "temps" && !duel.cells && !duel.score) return side === "a" ? { title: "Pas de réponse", text: `${name} n'a pas répondu.` } : { title: "Trop tard", text: "Le défi a expiré." };
    if (duel.why === "temps") return { title: "Temps écoulé", text: "Plus personne ne jouait : la partie s'arrête." };
    if (duel.why === "parti") return { title: "Défi annulé", text: `${name} a quitté le lieu.` };
    if (duel.why === "annulé") return { title: "Défi annulé", text: side === "b" ? `${name} a retiré son défi.` : "" };
    return { title: "Défi annulé", text: "" };
  }

  function grid(duel, side) {
    const node = el("div", "monde-duel-grid");
    node.setAttribute("role", "grid");
    const mark = side === "a" ? "x" : "o";
    const playable = duel.st === "play" && duel.turn === side;
    [...duel.cells].forEach((cell, index) => {
      const square = button(cell === "." ? "" : cell.toUpperCase(), cell === "." ? "" : `is-${cell}`, () => act(duel, "move", { m: index }));
      square.disabled = !playable || cell !== ".";
      square.setAttribute("aria-label", cell === "." ? `Case ${index + 1}, libre` : `Case ${index + 1}, ${cell.toUpperCase()}`);
      if (duel.row?.includes(index)) square.classList.add("is-row");
      if (playable && cell === ".") square.title = `Jouer ${mark.toUpperCase()} ici`;
      node.append(square);
    });
    return node;
  }

  function hands(duel, side) {
    const node = el("div", "monde-duel-hands");
    const picked = myPick?.id === duel.id && myPick.round === duel.round ? myPick.hand : "";
    const waiting = duel.st !== "play" || duel.ready?.[side];
    for (const [key, hand] of Object.entries(HANDS)) {
      const choice = button("", picked === key ? "is-mine" : "", () => {
        myPick = { id: duel.id, round: duel.round, hand: key };
        act(duel, "move", { m: key });
        render();
      });
      choice.append(el("span", "", hand.icon), document.createTextNode(hand.label));
      choice.disabled = Boolean(waiting || picked);
      node.append(choice);
    }
    return node;
  }

  // Le score du chifoumi, de mon côté d'abord, et la dernière manche jouée. Pendant que la manche
  // se joue à l'écran (before), le score d'avant elle.
  function score(duel, side, before = false) {
    const other = side === "a" ? "b" : "a";
    const last = duel.last;
    const points = [...duel.score];
    if (before && last?.w) points[last.w === "a" ? 0 : 1] -= 1;
    const [mineScore, theirs] = side === "a" ? points : points.reverse();
    const nodes = [el("div", "monde-duel-score", `${mineScore} – ${theirs}`)];
    if (before) return nodes;
    if (last && HANDS[last[side]] && HANDS[last[other]]) {
      const verdict = last.w === "" ? "égalité" : last.w === side ? "pour toi !" : `pour ${otherName(duel, side)}`;
      nodes.push(el("p", "monde-duel-last", `Manche ${last.round} : ${HANDS[last[side]].icon} contre ${HANDS[last[other]].icon}, ${verdict}`));
    }
    return nodes;
  }

  function render() {
    const root = panel();
    const duel = duels.get(mine);
    if (!root || !duel) { if (root) root.hidden = true; return; }
    const side = sideOf(duel);
    const name = otherName(duel, side);
    // La manche se joue à l'écran : rien ne bouge avant la fin (l'autre peut déjà choisir la suivante).
    if (show?.id === duel.id && root.querySelector(".monde-duel-arena")) return;
    const title = el("h3");
    const status = el("p", "monde-duel-status");
    const body = el("div", "monde-duel-body");
    const actions = el("div", "monde-duel-actions");

    if (show?.id === duel.id) {
      title.textContent = `Chifoumi contre ${name}`;
      status.textContent = `Manche ${show.round}`;
      body.append(...score(duel, side, true), arena(duel, side));
    } else if (duel.st === "ask" && side === "a") {
      title.textContent = `Défi ${duel.g === "morpion" ? "au morpion" : "au chifoumi"}`;
      status.textContent = `${name} doit répondre…`;
      actions.append(button("Annuler", "monde-button", () => drop(duel)));
    } else if (duel.st === "ask") {
      title.textContent = `${name} te défie !`;
      status.textContent = duel.g === "morpion" ? "Une partie de morpion ?" : "Un chifoumi en 2 manches gagnantes ?";
      actions.append(button("Jouer", "monde-primary", () => act(duel, "yes")), button("Non merci", "monde-button", () => drop(duel)));
    } else if (duel.st === "play" && duel.g === "morpion") {
      title.textContent = `Morpion contre ${name}`;
      status.textContent = duel.turn === side ? `À toi ! Tu as les ${side === "a" ? "X" : "O"}.` : `${name} réfléchit…`;
      body.append(grid(duel, side));
      actions.append(button("Abandonner", "monde-button", () => act(duel, "quit")));
    } else if (duel.st === "play") {
      const other = side === "a" ? "b" : "a";
      title.textContent = `Chifoumi contre ${name}`;
      body.append(...score(duel, side), hands(duel, side));
      status.textContent = duel.ready?.[side] ? (duel.ready?.[other] ? "…" : `Choisi ! On attend ${name}…`) : duel.ready?.[other] ? `${name} a choisi. À toi !` : `Manche ${duel.round} : choisis ta main.`;
      actions.append(button("Abandonner", "monde-button", () => act(duel, "quit")));
    } else {
      const result = outcome(duel, side);
      title.textContent = result.title;
      status.textContent = result.text;
      if (duel.g === "morpion" && duel.cells) body.append(grid(duel, side));
      else if (duel.score) body.append(...score(duel, side));
      const there = options.people().has(otherId(duel, side));
      if (there && duel.win !== null && duel.win !== undefined && duel.why !== "parti") actions.append(button("Revanche", "monde-primary", () => challenge({ id: otherId(duel, side) }, duel.g)));
      actions.append(button("Fermer", "monde-button", close));
    }
    const toggle = desktop ? root.querySelector(".at-duel-toggle") : null;
    const keepingFocus = toggle && document.activeElement === toggle;
    const folded = root.dataset.duel === duel.id && root.dataset.state === duel.st && root.dataset.folded === "true";
    root.dataset.state = duel.st;
    root.replaceChildren(title, status, ...(body.childElementCount ? [body] : []), actions);
    if (toggle) {
      root.dataset.duel = duel.id;
      root.dataset.game = duel.g;
      root.append(toggle);
      fold(root, folded);
    }
    root.hidden = false;
    if (keepingFocus) toggle.focus({ preventScroll: true });
  }

  // ---------- Branchement ----------

  // options : send(message) (vrai si parti), me(), people() (id → joueur), flash(texte), sound(nom),
  // announce(morceaux, icône) (une ligne du t'chat : textes et { id, name }).
  function build(config) {
    options = config;
    if ($("#mondeDuel")) return;
    const root = el("section", "monde-duel monde-panel");
    root.id = "mondeDuel";
    root.hidden = true;
    root.setAttribute("aria-label", "Défi");
    root.setAttribute("aria-live", "polite");
    if (desktop) {
      const toggle = button("", "monde-button at-duel-toggle", () => fold(root, root.dataset.folded !== "true"));
      root.append(toggle);
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || root.hidden || root.dataset.folded === "true") return;
        const hasFocus = root.contains(document.activeElement);
        fold(root, true);
        if (hasFocus) toggle.focus({ preventScroll: true });
      });
    }
    $("#mondeStage").append(root);
  }

  // En arrivant dans un lieu : les défis en cours ici. Ceux d'avant restent derrière soi.
  function welcome(list) {
    duels.clear();
    clearTimeout(askTimer);
    stop();
    close();
    for (const duel of Array.isArray(list) ? list : []) take(duel, true);
  }

  function receive(message) {
    if (message.t === "duel-no") options.flash(NO[message.why] || "Défi impossible pour l'instant.");
    else if (message.t === "duel") take(message.d);
  }

  window.WorldDuels = { build, welcome, receive, challenge, busy };
})();
