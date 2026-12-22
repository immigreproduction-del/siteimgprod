// Le perso du joueur sur le bureau de Windows, quand l'appli Kafmonde est réduite. La fenêtre est transparente, toujours
// devant, et couvre l'écran sans la barre des tâches ; la souris la traverse, sauf sur le perso.
// Il marche sur la barre des tâches, s'arrête, danse parfois, fait un smiley, s'assoit pour une sieste quand on l'oublie.
// On peut jouer avec lui :
//   - l'attraper (il fait les gros yeux et pendouille sous la souris, se balance quand on le remue, pleure si ça dure,
//     se fâche si on le secoue) ;
//   - le lancer : il vole en tournant, rebondit sur les bords de l'écran et sur la barre, s'écrase un peu en atterrissant
//     (ravi après un petit vol, fâché après un gros) ;
//   - le pousser d'un clic (il sursaute ; trop de clics d'affilée l'agacent), le caresser en restant sur lui, le
//     chatouiller en passant vite dessus ; il regarde la souris quand elle est sur lui ;
//   - double clic : retour au jeu ; clic droit : il se range jusqu'à la prochaine fois.
// Quand un message arrive, il sursaute et porte le compte au-dessus de la tête. Il raconte aussi le Kafmonde (le jeu le
// lui dit, par l'appli) : un ami qui arrive (coucou, clic : le rejoindre), un chuchotement (il apporte une lettre, clic :
// il la lit, clic sur la bulle : répondre). La nuit (de minuit à 7 h), il dort ; le matin, il s'étire. Clic droit : son
// petit menu, pour lui donner à manger ou à boire ce qu'il y a dans le sac (ça compte pour la faim et la soif du jeu).
// Le dessin est celui du jeu (art.js et compagnie), avec son apparence à lui.
(() => {
  const Art = window.WorldArt;
  const Persos = window.WorldPersos;
  const Pet = window.kafmondePet || null;
  const canvas = document.getElementById("bureau");
  const ctx = canvas.getContext("2d");
  // Les persos du jeu sont à l'échelle du monde (1280 de large) : un peu agrandis, comme le jeu en grand écran.
  const ZOOM = 1.6;
  const WALK = 95;          // vitesse en marchant (unités du monde par seconde)
  const FLOOR = 3;          // les pieds, au-dessus du bas de la fenêtre (le haut de la barre des tâches)
  const GRAVITY = 2300;     // px/s²
  const BOUNCE = 0.42;      // ce qu'il garde de sa vitesse en rebondissant sur la barre
  const WALL = 0.6;         // … sur les bords de l'écran
  const MAX_THROW = 4200;   // px/s
  const E = { smile: 0, lol: 1, love: 2, cry: 3, wink: 4, shock: 5, angry: 6, shy: 7, cool: 8, sleep: 9 };

  const params = new URLSearchParams(location.search);
  const parse = (text) => { try { const value = JSON.parse(text); return value && typeof value === "object" ? value : null; } catch { return null; } };

  const body = { x: 0, y: 0, vx: 0, vy: 0, d: -1, ground: {}, dance: false, sit: false, climb: false, time: 0, landed: -9, jumped: -9, landSpeed: 600 };
  const me = {
    id: "bureau", name: "", look: parse(params.get("look")) || { p: 0, c: 0, e: 0, h: 0 }, player: true, xp: 0, drink: null, mob: false,
    body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, joinedAt: performance.now(),
    anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: -1, breath: 0, still: 0, settling: false },
  };
  let count = Math.max(0, Number(params.get("n")) || 0);
  const emote = (e, ms = 1600) => { const now = performance.now(); me.emote = { e, at: now, until: now + ms }; };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // La nuit, comme dans le Kafmonde (à partir de minuit) : il dort jusqu'à 7 h. ?heure=2 pour le banc.
  const forcedHour = params.has("heure") ? Number(params.get("heure")) : NaN;
  const hour = () => (Number.isFinite(forcedHour) ? forcedHour : new Date().getHours());
  const night = () => hour() < 7;
  let sleptAtNight = false;
  // Parti en visite sur le bureau d'un autre joueur (leave) : il sort par un bord, et revient après.
  let away = null;                  // { name, exit, back }
  // Un visiteur : le perso d'un autre joueur, sur ce bureau le temps d'une visite (visit, appli.js).
  let guest = null;
  // Une bulle au-dessus de sa tête (un ami arrive, une lettre…) ; action : ce que fait un clic dessus.
  let bubble = null;
  const say = (text, ms = 4000, action = null) => { bubble = { text: String(text), until: performance.now() + ms, action, rect: null }; };
  const letters = [];
  let gift, rain = false, replying, perch, pendingEdge = false;
  const quick = document.getElementById("quick");
  const answer = document.getElementById("answer");
  function closeReply() {
    if (!replying) return;
    replying = null;
    quick.hidden = true;
    answer.value = "";
    Pet.type(false);
    sendBox(performance.now());
  }
  async function reply(letter) {
    if (!letter.key || !Pet?.type) return Pet?.ask?.("whisper", { open: true });
    replying = letter;
    quick.querySelector("label").textContent = "À " + letter.name;
    quick.hidden = false;
    quick.style.left = Math.max(8, Math.min(W - quick.offsetWidth - 8, x - quick.offsetWidth / 2)) + "px";
    quick.style.top = Math.max(8, y - heightPx() - quick.offsetHeight - 8) + "px";
    quick.querySelector("button[type=submit]").disabled = false;
    sendBox(performance.now());
    if (await Pet.type(true)) answer.focus();
  }
  quick.querySelector("button").onclick = closeReply;
  quick.onkeydown = e => { if (e.key === "Escape") closeReply(); };
  quick.onsubmit = e => {
    e.preventDefault();
    if (!replying || !answer.value.trim() || quick.querySelector("[type=submit]").disabled) return;
    quick.querySelector("[type=submit]").disabled = true;
    Pet.ask("reply", { key: replying.key, text: answer.value });
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) closeReply(); });
  // Sa faim et sa soif : celles du perso du jeu (needs, envoyées par l'appli). tier 1 à 3 : il traîne des pieds, se
  // ternit et le réclame. quiet : « Ne pas déranger », il dort dans son coin.
  const needs = { food: 100, thirst: 100 };
  let quiet = false;
  let hungryAt = performance.now();
  const PACE = [1, 0.8, 0.6, 0.42];
  const walkSpeed = () => WALK * PACE[me.tier || 0];
  const hungerDue = (now) => Boolean(me.tier) && !quiet && now - hungryAt > [0, 60000, 35000, 18000][me.tier];
  // Clic sur sa bulle « J'ai faim » : son petit menu.
  const askFood = () => { if (Pet?.ask) { menuWanted = performance.now(); Pet.ask("foods"); } };

  // ---------------------------------------------------------------- la toile, à la taille de la fenêtre
  let W = 0, H = 0, dpr = 1;
  const fit = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4200000 / Math.max(1, innerWidth * innerHeight)));
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  fit();
  addEventListener("resize", fit);
  const floor = () => H - FLOOR;
  const heightPx = () => ((Persos?.height?.(me) || 58) + 1) * ZOOM;
  const half = () => 20 * ZOOM;

  // ---------------------------------------------------------------- où il est, ce qu'il fait
  let x = W + 40, y = floor();      // ses pieds, en px de la fenêtre
  let vx = 0, vy = 0;               // en vol (px/s)
  let rot = 0, spin = 0;            // il tourne sur lui-même en vol
  let mode = "walk";                // walk, idle, dance, nap, air, slide, held, dizzy
  let until = 0, target = W * 0.72;
  let lastTouch = performance.now();
  const airborne = () => mode === "air" || mode === "held";
  const margin = () => Math.min(140, W * 0.1);
  const settle = (next, ms) => {
    mode = next;
    until = performance.now() + ms;
    body.dance = next === "dance";
    body.sit = next === "nap";
  };
  const choose = (now) => {
    const r = Math.random();
    // En partance pour une visite : il file vers le bord.
    if (away) { settle("walk", 0); target = away.exit; return; }
    // De la visite : il fait comme son invité, tourné vers lui.
    if (guest) {
      const act = guest.phase === "play" ? guest.act : "";
      settle(act === "dance" ? "dance" : act === "nap" ? "nap" : "idle", act ? 4000 : 1500);
      if (act === "nap") emote(E.sleep, 4000);
      else if (act === "love") emote(E.love, 4000);
      body.d = guest.x > x ? 1 : -1;
      return;
    }
    // La nuit : il dort, assis, les yeux fermés.
    if (night()) { settle("nap", 20000); emote(E.sleep, 20000); sleptAtNight = true; return; }
    // Ne pas déranger : il dort aussi, sans rien dire.
    if (quiet) { settle("nap", 20000); emote(E.sleep, 20000); return; }
    // Le matin, après sa nuit : il s'étire et dit bonjour.
    if (sleptAtNight) {
      sleptAtNight = false;
      settle("idle", 2600);
      emote(E.smile, 2400);
      say(pick(["Bien dormi !", "Bonjour !", "Déjà le matin ?"]), 2600);
      return;
    }
    // Oublié depuis un moment : une petite sieste, assis.
    // Le ventre vide ou la gorge sèche : il le réclame, plus souvent quand c'est grave.
    const tier = me.tier || 0;
    if (hungerDue(now)) {
      hungryAt = now;
      settle("idle", 3200);
      emote(tier === 3 ? E.cry : E.shy, 2800);
      const thirsty = needs.thirst < needs.food;
      say(`${thirsty ? pick(["J'ai soif…", "Un verre ?", "Ma gorge…"]) : pick(["J'ai faim…", "Mon ventre gargouille…", "Un petit truc à manger ?"])}
Donne-moi ›`, 5000, askFood);
      return;
    }
    if (!gift && !letters.length && !replying && now - lastTouch > 180000) {
      settle("nap", 30000); emote(E.sleep, 30000); return;
    }
    if (now - lastTouch > 60000 && r < 0.3) { settle("nap", 9000 + Math.random() * 9000); emote(E.sleep, until - now); return; }
    if (r < 0.5) { settle("walk", 0); target = margin() + Math.random() * (W - 2 * margin()); }
    else if (r < 0.78) settle("idle", 2500 + Math.random() * 5500);
    else if (r < 0.9 && tier < 2) settle("dance", 6000 + Math.random() * 7000);
    else { settle("idle", 3200); emote(pick([E.smile, E.lol, E.wink, E.cool]), 2400); }
  };
  const hop = (power = 620) => {
    if (airborne()) return;
    settle("air", 0);
    vy = -power;
    vx = 0;
    spin = 0;
    body.jumped = body.time;
  };
  // Il revient (l'appli vient d'être réduite) : il entre en marchant par le bord le plus proche de là où il était.
  const arrive = () => {
    const fromLeft = x < W / 2 && x > -100;
    x = fromLeft ? -40 : W + 40;
    away = null;
    y = floor();
    vx = vy = rot = spin = 0;
    settle("walk", 0);
    target = fromLeft ? W * 0.28 : W * 0.72;
  };

  // ---------------------------------------------------------------- la souris
  // La fenêtre laisse passer la souris partout (l'appli la fait quand même suivre) ; sur le perso, elle la prend.
  const mouse = { x: -1e4, y: -1e4, trail: [], flips: [], lastDx: 0, overSince: 0, petted: false };
  let held = null;                  // { dx, dy, at, moved, since, shaken }
  let pokes = [];
  let throws = [];
  // Le centre du perso (pour le tenir, le faire tourner, savoir si la souris est dessus).
  const middle = () => y - heightPx() * 0.5;
  const inBubble = (cx, cy) => Boolean(bubble?.action && bubble.rect && cx >= bubble.rect[0] && cx <= bubble.rect[0] + bubble.rect[2] && cy >= bubble.rect[1] && cy <= bubble.rect[1] + bubble.rect[3]);
  const over = (cx, cy) => inBubble(cx, cy) || (Math.abs(cx - x) < half() + 6 && cy > y - heightPx() - (count ? 30 : 6) && cy < y + 6);
  let hovering = false;
  const setHover = (on) => {
    if (on === hovering) return;
    hovering = on;
    document.body.classList.toggle("is-over", on);
    document.body.classList.toggle("is-held", Boolean(held));
    Pet?.hover?.(on);
  };

  // La souris : par les évènements de la page quand la fenêtre la prend, et par l'appli (qui suit le curseur elle-même)
  // quand elle la laisse passer.
  const moveTo = (cx, cy) => {
    const now = performance.now();
    const dx = cx - mouse.x;
    mouse.x = cx;
    mouse.y = cy;
    mouse.trail.push({ x: mouse.x, y: mouse.y, t: now });
    while (mouse.trail.length && now - mouse.trail[0].t > 120) mouse.trail.shift();
    if (held) {
      if (Math.hypot(mouse.x - held.downX, mouse.y - held.downY) > 6) held.moved = true;
      return;
    }
    followPass(cx, cy, now);
    const on = over(mouse.x, mouse.y);
    setHover(on);
    if (!on) { mouse.overSince = 0; mouse.petted = false; mouse.flips = []; return; }
    if (!mouse.overSince) mouse.overSince = now;
    // Des allers-retours rapides sur lui : ça chatouille.
    if (Math.abs(dx) > 3) {
      const way = Math.sign(dx);
      if (way !== mouse.lastDx) mouse.flips.push(now);
      mouse.lastDx = way;
      mouse.flips = mouse.flips.filter((t) => now - t < 900);
      if (mouse.flips.length >= 5 && !airborne()) {
        mouse.flips = [];
        lastTouch = now;
        settle("idle", 2000);
        emote(E.lol, 1800);
      }
    }
  };
  addEventListener("pointermove", (event) => {
    // Le bouton relâché sans qu'on l'ait vu (hors de la fenêtre…) : il est lâché quand même.
    if (held && event.buttons === 0) return release(event);
    moveTo(event.clientX, event.clientY);
  });
  Pet?.onMouse?.((point) => { if (point && (point.x !== mouse.x || point.y !== mouse.y)) moveTo(point.x, point.y); });
  addEventListener("pointerleave", () => { if (!held && !Pet?.onMouse) setHover(false); });
  // Sa place, pour l'appli : sur elle, la fenêtre prend la souris (et la garde tant qu'on le tient).
  let sentBox = "";
  let sentAt = 0;
  const sendBox = (now) => {
    if (!Pet?.box) return;
    let left = x - half() - 6, top = y - heightPx() - (count ? 30 : 6), right = x + half() + 6;
    if (bubble?.action && bubble.rect) {
      left = Math.min(left, bubble.rect[0]);
      right = Math.max(right, bubble.rect[0] + bubble.rect[2]);
      top = Math.min(top, bubble.rect[1]);
    }
    // Tenu, ou son menu ouvert : la fenêtre garde la souris (un clic à côté ferme le menu).
    if (replying) {
      const area = quick.getBoundingClientRect();
      left = Math.min(left, area.left);
      top = Math.min(top, area.top);
      right = Math.max(right, area.right);
    }
    const box = [Math.round(left), Math.round(top), Math.round(right - left), Math.round(y + 6 - top), Boolean(held || menuOpen)];
    const key = box.join();
    if (key === sentBox || (now - sentAt < 40 && box[4] === (sentBox.split(",")[4] === "true"))) return;
    sentBox = key;
    sentAt = now;
    Pet.box(...box);
  };

  addEventListener("pointerdown", (event) => {
    if (replying) { if (!quick.contains(event.target)) closeReply(); return; }
    if (menuOpen) {
      if (!menu.contains(event.target)) closeMenu();
      return;
    }
    if (event.button !== 0) return;
    // Un clic sur sa bulle : ce qu'elle propose (rejoindre l'ami, répondre à la lettre).
    if (inBubble(event.clientX, event.clientY)) {
      const action = bubble.action;
      bubble = null;
      emote(E.love, 900);
      action();
      return;
    }
    if (!over(event.clientX, event.clientY)) return;
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    const now = performance.now();
    lastTouch = now;
    // On le tient là où on l'a pris ; il pend en dessous.
    held = { dx: x - event.clientX, dy: Math.max(heightPx() * 0.15, y - event.clientY), downX: event.clientX, downY: event.clientY, at: now, moved: false, cried: false };
    perch = ledge = scene = crossing = null;
    mode = "held";
    body.dance = body.sit = false;
    vx = vy = spin = 0;
    mouse.trail = [{ x: event.clientX, y: event.clientY, t: now }];
    // Réveillé en pleine nuit : pas content.
    emote(night() ? E.angry : E.shock, 1200);
    document.body.classList.add("is-held");
    sendBox(performance.now());
  });
  const release = (event) => {
    if (!held) return;
    const now = performance.now();
    const grab = held;
    held = null;
    document.body.classList.remove("is-held");
    // Un clic, pas une prise : il est poussé.
    if (!grab.moved && now - grab.at < 300 && letters.length) {
      // Il a une lettre : un clic, il la lit.
      x = grab.downX + grab.dx;
      y = Math.min(floor(), y);
      mode = "idle";
      if (y < floor() - 1) mode = "air";
      readLetter();
    } else if (!grab.moved && now - grab.at < 300) {
      x = grab.downX + grab.dx;
      y = Math.min(floor(), y);
      pokes = pokes.filter((t) => now - t < 2500);
      pokes.push(now);
      mode = "idle";
      hop(380);
      emote(pokes.length >= 5 ? E.angry : pick([E.shock, E.lol, E.smile, E.love]), 1500);
      if (pokes.length >= 5) pokes = [];
    } else {
      // Lâché : il part avec la vitesse de la souris.
      const first = mouse.trail[0], lastPoint = mouse.trail[mouse.trail.length - 1];
      const span = first && lastPoint ? Math.max(16, lastPoint.t - first.t) / 1000 : 1;
      vx = first ? (lastPoint.x - first.x) / span : 0;
      vy = first ? (lastPoint.y - first.y) / span : 0;
      const speed = Math.hypot(vx, vy);
      if (speed > MAX_THROW) { vx *= MAX_THROW / speed; vy *= MAX_THROW / speed; }
      spin = vx / 420;
      mode = "air";
      if (Pet?.edge && grab.moved && speed < 640 && y < floor() - 24) {
        const at = { x, y };
        Pet.edge().then(edge => {
          if (!edge || held || mode !== "air" || Math.abs(at.y - edge.top) > 40 ||
              at.x < edge.left + half() || at.x > edge.right - half() || edge.top < heightPx() + 10) return;
          perch = edge;
          x = at.x;
          y = edge.top;
          vx = vy = rot = spin = 0;
          settle("sit", 45000);
          const dir = x - edge.left < edge.right - x ? -1 : 1;
          ledge = { dir, at: performance.now() + 3800, walking: false };
          body.sit = true;
        }).catch(() => {});
      }
      if (speed > 1500) {
        throws = throws.filter((t) => now - t < 20000);
        throws.push(now);
        emote(E.shock, 900);
      }
    }
    setHover(over(event.clientX, event.clientY));
  };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  addEventListener("dblclick", (event) => {
    if (!over(event.clientX, event.clientY)) return;
    emote(E.love, 900);
    setTimeout(() => Pet?.open?.(), 200);
  });
  // Clic droit sur lui : son petit menu (à manger, à boire, le ranger). Avec une vieille appli : il se range.
  addEventListener("contextmenu", (event) => {
    event.preventDefault();
    if (menuOpen || !over(event.clientX, event.clientY)) return;
    if (Pet?.ask) { menuWanted = performance.now(); Pet.ask("foods"); }
    else Pet?.hide?.();
  });

  // ---------------------------------------------------------------- son menu
  const menu = document.getElementById("bureauMenu");
  let menuOpen = false;
  let menuWanted = 0;
  const closeMenu = () => { menu.hidden = true; menuOpen = false; };
  const openMenu = ({ items = [], food = 100, thirst = 100 } = {}) => {
    const Inventory = window.WorldInventory;
    menu.replaceChildren();
    const head = document.createElement("p");
    head.className = "bm-head";
    head.innerHTML = `<b>Ton sac</b><span>Faim ${Math.round(food)} % · Soif ${Math.round(thirst)} %</span>`;
    menu.append(head);
    const list = document.createElement("div");
    list.className = "bm-list";
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "bm-empty";
      empty.textContent = "Ton sac est vide. Le supermarché est à Kafville.";
      list.append(empty);
    }
    for (const item of items.slice(0, 12)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bm-item";
      try { if (Inventory?.icon) button.append(Inventory.icon(item.id, 30)); } catch {}
      const label = document.createElement("span");
      label.textContent = `${item.drink ? "Boire" : "Manger"} : ${item.name}`;
      const n = document.createElement("small");
      n.textContent = `×${item.n}`;
      button.append(label, n);
      button.addEventListener("click", () => { closeMenu(); Pet?.ask?.("eat", { id: item.id }); });
      list.append(button);
    }
    menu.append(list);
    const away = document.createElement("button");
    away.type = "button";
    away.className = "bm-away";
    away.textContent = "Le ranger jusqu'à la prochaine fois";
    away.addEventListener("click", () => { closeMenu(); Pet?.hide?.(); });
    menu.append(away);
    menu.hidden = false;
    menuOpen = true;
    bubble = null;
    // Au-dessus de lui, sans sortir de l'écran.
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = `${Math.round(Math.max(8, Math.min(W - w - 8, x - w / 2)))}px`;
    menu.style.top = `${Math.round(Math.max(8, y - heightPx() - h - 14))}px`;
    sendBox(performance.now());
  };

  // ---------------------------------------------------------------- le compte des messages, au-dessus de sa tête
  const drawCount = (top) => {
    if (!count) return;
    const text = count > 99 ? "99+" : String(count);
    ctx.font = `800 15px "Segoe UI", system-ui, sans-serif`;
    const w = Math.max(30, ctx.measureText(text).width + 30);
    const h = 24, left = Math.round(x - w / 2), yy = Math.round(top - h - 3);
    ctx.fillStyle = "#ff3d7f";
    ctx.strokeStyle = "rgba(255,255,255,.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left, yy, w, h, h / 2);
    ctx.fill();
    ctx.stroke();
    // La pointe de la bulle, vers la tête.
    ctx.beginPath();
    ctx.moveTo(x - 5, yy + h - 1);
    ctx.lineTo(x, yy + h + 6);
    ctx.lineTo(x + 5, yy + h - 1);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Une petite bulle de tchat dessinée devant le nombre.
    const bx = left + 13, by = yy + h / 2;
    ctx.beginPath();
    ctx.ellipse(bx, by - 1, 6, 4.6, 0, 0, Math.PI * 2);
    ctx.moveTo(bx - 3, by + 2);
    ctx.lineTo(bx - 5, by + 6);
    ctx.lineTo(bx + 1, by + 3);
    ctx.fill();
    ctx.fillText(text, left + w / 2 + 7, by + 1);
  };

  // ---------------------------------------------------------------- sa bulle, sa lettre
  const wrap = (text, width) => {
    const lines = [];
    for (const part of text.split("\n")) {
      let line = "";
      for (const word of part.split(" ")) {
        const next = line ? `${line} ${word}` : word;
        if (ctx.measureText(next).width > width && line) { lines.push(line); line = word; }
        else line = next;
      }
      lines.push(line);
    }
    return lines.slice(0, 7);
  };
  const drawBubble = (top, b = bubble, bx = x) => {
    if (!b) return;
    ctx.font = `600 13px "Segoe UI", system-ui, sans-serif`;
    const lines = wrap(b.text, 250);
    const lh = 17, pad = 10;
    const w = Math.min(270, Math.max(...lines.map((line) => ctx.measureText(line).width)) + pad * 2);
    const h = lines.length * lh + pad * 2 - 4;
    const left = Math.round(Math.max(6, Math.min(W - w - 6, bx - w / 2)));
    const yy = Math.round(Math.max(6, top - h - 10));
    b.rect = [left, yy, w, h + 8];
    ctx.fillStyle = "rgba(255,255,255,.97)";
    ctx.strokeStyle = "#1a1420";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left, yy, w, h, 10);
    ctx.fill();
    ctx.stroke();
    const tip = Math.max(left + 12, Math.min(left + w - 12, bx));
    ctx.beginPath();
    ctx.moveTo(tip - 6, yy + h - 1);
    ctx.lineTo(tip, yy + h + 7);
    ctx.lineTo(tip + 6, yy + h - 1);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(tip - 5, yy + h - 3, 10, 3);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((line, i) => {
      // La dernière ligne d'une bulle qui propose quelque chose (« Rejoindre › ») : en rose.
      ctx.fillStyle = b.action && i === lines.length - 1 && /›$/.test(line) ? "#e0306f" : "#1a1420";
      ctx.fillText(line, left + pad, yy + pad - 2 + i * lh);
    });
  };
  // La lettre qu'il apporte, tenue devant lui.
  const drawLetter = (now) => {
    if (!letters.length || held) return;
    const ex = x + body.d * 15 * ZOOM, ey = y - heightPx() * 0.42 + Math.sin(now / 260) * 1.5;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(body.d * -0.18);
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "#1a1420";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-11, -8, 22, 16, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(0, 1);
    ctx.lineTo(10, -7);
    ctx.stroke();
    ctx.fillStyle = "#ff3d7f";
    ctx.beginPath();
    ctx.arc(0, 1.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const readLetter = () => {
    const letter = letters.shift();
    if (!letter) return;
    emote(E.smile, 1600);
    say(`${letter.name} : ${letter.text}\nRépondre ›`, 12000, () => reply(letter));
  };

  // Réactions du compagnon. Les gestes ne prennent jamais la souris et n'ajoutent
  // aucun minuteur. La fenêtre active est déjà suivie pour la pose assise.
  const Mimics = window.WorldMimics;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let scene, nap, burst, crossing, ledge;
  let curiousAfter = 0;
  let knockAfter = performance.now() + 48000 + Math.random() * 65000;
  let habitAfter = performance.now() + 15000 + Math.random() * 16000;
  const free = () => !quiet && !held && !menuOpen && !replying && !guest
    && !away && !gift && !bubble && !letters.length && !me.drink && !me.emote
    && !(me.gesture?.until > performance.now());
  function play(kind, now, dir = body.d) {
    scene = { kind, at: now, dir };
    if (kind !== "balance") settle("idle", Mimics.duration[kind] + 450);
  }
  function followPass(cx, cy, now) {
    if (now < curiousAfter || scene || (mode !== "walk" && mode !== "idle") || !free()) return;
    if (Math.abs(cy - middle()) > heightPx() * .76 || Math.abs(cx - x) > 195) { crossing = null; return; }
    // Mesurer une traversée, pas la vitesse d'un seul évènement (souris 125 à 1000 Hz).
    if (!crossing || now - crossing.at > 235) crossing = { x: cx, at: now };
    const delta = cx - crossing.x;
    if (Math.abs(delta) > 77 && Math.abs(delta) > (now - crossing.at) * .63
        && (cx - x) * (crossing.x - x) <= 0) {
      play("curious", now, Math.sign(delta));
      curiousAfter = now + 9000;
      crossing = null;
    }
  }

  function onLedge(now, dt) {
    if (!ledge || now < ledge.at) return;
    if (!free() || night() || perch.right - perch.left < 110) {
      ledge = null;
      body.sit = true;
      return;
    }

    const dir = ledge.dir;
    const edge = dir < 0 ? perch.left : perch.right;
    if (edge < 0 || edge > W || Math.abs(edge - x) > 720) { ledge = null; body.sit = true; return; }
    body.sit = false;
    body.d = dir;
    const gap = edge - dir * half() - x;
    if (Math.abs(gap) > 1) {
      x += Math.sign(gap) * Math.min(Math.abs(gap), 88 * dt);
      ledge.walking = true;
    } else {
      play("balance", now, dir);
      ledge = null;
    }
  }

  function expressions(now, dt) {
    const a = me.anim;
    a.mimic = null;
    if (mode === "nap" && me.emote?.e === E.sleep) {
      nap ??= { at: now };
      nap.time = now - nap.at;
      a.mimic = { nap, dir: body.d };
    } else if (nap) {
      if (nap.origin && mode !== "nap") burst = { ...nap, at: now };
      nap = null;
    }
    if (scene && (!free() || (scene.kind === "balance" ? mode !== "sit" : mode !== "idle")
        || now - scene.at >= Mimics.duration[scene.kind])) {
      if (scene.kind === "balance" && mode === "sit") body.sit = true;
      scene = null;
    }
    if (!scene && mode === "idle" && !hovering && free() && !night() && until - now > 950) {
      if (now > knockAfter && !rain && !count) {
        play("knock", now);
        knockAfter = now + 180000 + Math.random() * 210000;
      } else if (now > habitAfter) {
        play("habit", now);
        habitAfter = now + 38000 + Math.random() * 38000;
      }
    }
    if (scene) {
      const m = a.mimic = Mimics.pose(scene.kind, Math.max(0, now - scene.at), me.look, scene.dir);
      if (scene.kind === "curious" && now - scene.at < 540) {
        m.gx = Math.max(-1, Math.min(1, (mouse.x - x) / 57));
        m.gy = Math.max(-.8, Math.min(.8, (mouse.y - middle()) / 55));
        m.focus = 1;
      }
    }
    const m = a.mimic;
    if (!m && !a.focus && a.gazeX == null) return;
    if (!m && Math.abs(a.gazeX - a.turn) < .005 && Math.abs(a.gazeY) < .005) {
      a.gazeX = a.gazeY = undefined;
      a.focus = 0;
      return;
    }
    const follow = 1 - Math.exp(-dt * 17);
    a.gazeX = (a.gazeX ?? a.turn) + ((m?.gx ?? a.turn) - (a.gazeX ?? a.turn)) * follow;
    a.gazeY = (a.gazeY || 0) + ((m?.gy || 0) - (a.gazeY || 0)) * follow;
    a.focus = m?.focus || 0;
  }

  function popBubble(now) {
    const f = (now - burst.at) / 310;
    if (f >= 1) { burst = null; return; }
    ctx.save();
    ctx.setTransform(burst.origin);
    ctx.globalAlpha = (1 - f) ** 2;
    ctx.fillStyle = "#dcfaff"; ctx.strokeStyle = "#f4feff"; ctx.lineWidth = .58;
    const r = burst.radius + Math.max(f, 0) ** .55 * (reduced.matches ? 3 : 8);
    for (let i = 0; i < 7; i++) {
      const a = i * 2 * Math.PI / 7, h = r * (i % 2 ? 1 : .86);
      ctx.beginPath(); ctx.arc(h * Math.cos(a), h * Math.sin(a) + 4 * f * f, i % 2 ? .72 : 1.12, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- chaque image
  const land = (impact, now) => {
    body.landed = body.time;
    body.landSpeed = Math.min(1600, impact);
    rot = 0;
    spin = 0;
    throws = throws.filter(t => now - t < 20000);
    if (throws.length >= 3 && me.emote?.e === E.shock) me.emote = null;
    if (throws.length >= 3 && free()) {
      throws = [];
      play("sulk", now);
    } else if (impact > 1700) {
      // Gros vol : sonné, puis fâché (encore plus s'il vient d'être lancé plusieurs fois).
      settle("dizzy", 2400);
      emote(throws.length >= 3 ? E.angry : pick([E.angry, E.cry]), 2300);
      if (throws.length >= 3) throws = [];
    } else if (impact > 700) {
      settle("idle", 1800);
      emote(pick([E.lol, E.cool, E.smile]), 1700);
    } else settle("idle", 900 + Math.random() * 1500);
    lastTouch = now;
  };

  // ---------------------------------------------------------------- le visiteur
  // Il entre par un bord, vient à côté, fait coucou, puis ils font deux choses ensemble (danser, un câlin, une
  // sieste ; la nuit, la sieste) et il repart par le bord. On ne peut pas l'attraper : il n'est pas à nous.
  const GUEST_GAP = 52;             // entre eux deux, en unités du monde
  const guestHeight = () => ((Persos?.height?.(guest.p) || 58) + 1) * ZOOM;
  const makeGuest = (look, name) => ({
    id: "visiteur", name, look, player: true, xp: 0, drink: null, mob: false,
    body: { x: 0, y: 0, vx: 0, vy: 0, d: 1, ground: {}, dance: false, sit: false, climb: false, time: 0, landed: -9, jumped: -9, landSpeed: 600 },
    offsetX: 0, offsetY: 0, bubbles: [], emote: null, joinedAt: performance.now(),
    anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: 0, still: 0, settling: false },
  });
  const stepGuest = (now, dt) => {
    const g = guest, p = g.p, b = p.body;
    const wave = (ms) => { p.gesture = { g: WAVE, at: now, until: now + ms }; };
    let walking = false;
    if (g.phase === "in" || g.phase === "out") {
      const side = g.x < x ? -1 : 1;
      const goal = g.phase === "in" ? x + side * GUEST_GAP * ZOOM : g.exit;
      const gap = goal - g.x;
      if (Math.abs(gap) < 3) {
        if (g.phase === "out") {
          guest = null;
          if (!held && !airborne() && mode !== "gone") { settle("idle", 2600); emote(E.smile, 2000); }
          say(pick([`À plus, ${g.name} !`, "C'était bien.", "Il reviendra ?"]), 2600);
          return;
        }
        g.phase = "hello";
        g.until = now + 2600;
        wave(1800);
        g.bubble = { text: `Coucou ! C'est ${g.name}.`, until: now + 2600 };
        if (!held && !airborne()) { settle("idle", 2600); body.d = g.x > x ? 1 : -1; me.gesture = { g: WAVE, at: now + 300, until: now + 2100 }; }
      } else {
        b.d = gap > 0 ? 1 : -1;
        g.x += Math.min(Math.abs(gap), WALK * 1.1 * ZOOM * dt) * b.d;
        walking = true;
      }
    } else if (now > g.until) {
      if (g.phase === "hello" || (g.phase === "play" && g.acts.length)) {
        g.phase = "play";
        g.act = g.acts.shift();
        g.until = now + 17000;
        b.dance = g.act === "dance";
        b.sit = g.act === "nap";
        p.emote = g.act === "nap" ? { e: E.sleep, at: now, until: g.until } : g.act === "love" ? { e: E.love, at: now, until: g.until } : null;
        if (!held && !airborne()) choose(now);
      } else if (g.phase === "play") {
        g.phase = "bye";
        g.until = now + 2400;
        b.dance = b.sit = false;
        p.emote = null;
        wave(1800);
        g.bubble = { text: pick(["Je rentre !", "Salut !", "À plus !"]), until: now + 2400 };
        if (!held && !airborne()) { settle("idle", 2400); me.emote = null; }
      } else if (g.phase === "bye") {
        g.phase = "out";
        g.exit = g.x < W / 2 ? -70 : W + 70;
      }
    }
    if (!walking && guest) b.d = x > g.x ? 1 : -1;
    // Son hôte s'envole (attrapé, lancé) : il a peur pour lui.
    if (airborne() && g.phase !== "out" && p.emote?.e !== E.shock) p.emote = { e: E.shock, at: now, until: now + 1400 };
    if (g.bubble && now > g.bubble.until) g.bubble = null;
    b.time = now / 1000;
    b.vx = walking ? WALK * 1.1 * b.d : 0;
    b.ground = {};
    p.anim.walk += walking ? WALK * 1.1 * dt * 0.052 : 0;
    if (!walking) p.anim.walk += (Math.round(p.anim.walk / Math.PI) * Math.PI - p.anim.walk) * Math.min(1, dt * 12);
    p.anim.turn += (b.d - p.anim.turn) * Math.min(1, dt * 12);
    p.anim.breath = now / 1000;
    p.anim.blinkUntil = b.sit || now % 4700 > 4560 ? now + 1 : 0;
    if (p.emote && now > p.emote.until) p.emote = null;
    if (p.gesture && now > p.gesture.until) p.gesture = null;
  };
  const drawGuest = (now) => {
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.beginPath();
    ctx.ellipse(guest.x, floor(), 17 * ZOOM, 3.2 * ZOOM, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.scale(ZOOM, ZOOM);
    try { Art.drawCharacter(ctx, guest.p, guest.x / ZOOM, floor() / ZOOM, now); } catch {}
    ctx.restore();
  };

  let last = performance.now();
  function parcel(now) {
    ctx.save();
    ctx.translate(x + body.d * 20, y - heightPx() * .32 + Math.sin(now / 200) * 1.4);
    ctx.rotate(.1 * body.d);
    ctx.strokeStyle = "#30152e";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#e34266";
    ctx.beginPath(); ctx.roundRect(-13, -10, 26, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff7590";
    ctx.beginPath(); ctx.roundRect(-15, -12, 30, 7, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffdc70"; ctx.fillRect(-3, -11, 6, 22);
    ctx.strokeStyle = "#ffdc70"; ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0,-12); ctx.bezierCurveTo(16*dir,-28,12*dir,-9,0,-12); ctx.stroke();
    }
    ctx.restore();
  }
  // Le temps du Kafmonde le suit : un petit nuage au-dessus de lui, qui pleut ou qui neige sur lui seulement.
  let sky = null, cloudX = null, cloudK = 0;
  function cloud(now, dt) {
    const wet = Number(sky?.pluie) || 0, snow = Number(sky?.neige) || 0;
    cloudK += ((Math.max(wet, snow) > .15 ? 1 : 0) - cloudK) * Math.min(1, dt * 1.5);
    if (cloudK < .02) return;
    cloudX = cloudX === null ? x : cloudX + (x - cloudX) * Math.min(1, dt * 2.2);
    const top = Math.max(30, y - heightPx() - 92), fall = y - top, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    ctx.save();
    ctx.globalAlpha = cloudK;
    for (let i = 0; i < 16; i++) {
      const seed = (i * .618) % 1, k = calm ? seed : (now / (snow > wet ? 2600 : 520) + seed) % 1;
      const px = cloudX - 42 + ((i * 37) % 84) + (snow > wet ? Math.sin(now / 500 + i) * 5 : 0), py = top + 8 + fall * k;
      // Sous le parapluie, rien ne passe.
      if (rain && !held && Math.abs(px - x) < 44 && py > y - heightPx() - 34) continue;
      if (snow > wet) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(px, py, 1.6 + seed * 1.6, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.strokeStyle = "#8fc8ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 9); ctx.stroke(); }
    }
    ctx.lineWidth = 2.5; ctx.strokeStyle = "#20152b"; ctx.fillStyle = snow > wet ? "#eef4ff" : "#aab6d0";
    const puff = new Path2D();
    puff.moveTo(cloudX - 44, top + 8);
    puff.bezierCurveTo(cloudX - 62, top - 12, cloudX - 34, top - 24, cloudX - 24, top - 14);
    puff.bezierCurveTo(cloudX - 16, top - 38, cloudX + 18, top - 36, cloudX + 22, top - 15);
    puff.bezierCurveTo(cloudX + 42, top - 24, cloudX + 60, top - 6, cloudX + 44, top + 8);
    puff.closePath();
    ctx.fill(puff); ctx.stroke(puff);
    ctx.restore();
  }
  function umbrella(now) {
    ctx.save();
    ctx.translate(x, y - heightPx() - 14);
    ctx.rotate(.06 * Math.sin(now / 650));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#20152b";
    ctx.beginPath(); ctx.moveTo(0,-27); ctx.lineTo(0,5); ctx.lineTo(24,44); ctx.stroke();
    for (let i=0; i<4; i++) {
      const a = i * 22 - 44;
      ctx.fillStyle = ["#8546ba","#ce77e7","#aa54d6","#8138ac"][i];
      ctx.beginPath(); ctx.moveTo(0,-24); ctx.quadraticCurveTo(a*.86,-22,a,2);
      ctx.quadraticCurveTo(a+11,-6,a+22,2); ctx.quadraticCurveTo((a+22)*.86,-22,0,-24);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // Seul le bord de la fenêtre au premier plan est suivi, pendant la pose assise.
  setInterval(async () => {
    if (!perch || pendingEdge || document.hidden || replying) return;
    if (mode !== "sit") { perch = null; return; }
    pendingEdge = true;
    const before = perch;
    const edge = await Pet.edge().catch(() => null);
    pendingEdge = false;
    if (before !== perch || mode !== "sit") return;
    if (!edge || Math.abs(edge.left - before.left) > 180 || Math.abs(edge.top - before.top) > 160 || edge.top < heightPx()) {
      perch = null;
      body.sit = false;
      mode = "air";
    } else {
      x = Math.min(edge.right - half(), Math.max(edge.left + half(), x + edge.left - before.left));
      y = edge.top;
      perch = edge;
    }
  }, 1400);
  const frame = (now) => {
    requestAnimationFrame(frame);
    // Le compagnon reste visible quand le jeu est réduit. Suivre chaque rafraîchissement de l’écran.
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    body.time = now / 1000;
    if (!Art?.drawCharacter || !W) return;

    if (gift && gift.until < now) gift = null;
    if (replying) {
      body.vx = 0;
    } else if (perch && mode === "sit") {
      if (now >= until) { perch = ledge = null; body.sit = false; mode = "air"; }
      else onLedge(now, dt);
    } else if (held) {
      // Tenu : il suit la souris avec un peu de retard et se balance dans le sens du mouvement.
      const tx = mouse.x + held.dx, ty = Math.min(floor(), mouse.y + held.dy);
      const px = x;
      x += (tx - x) * Math.min(1, dt * 22);
      y += (ty - y) * Math.min(1, dt * 22);
      const swing = Math.max(-0.75, Math.min(0.75, -(x - px) / Math.max(dt, 0.001) / 2600));
      rot += (swing - rot) * Math.min(1, dt * 9);
      const speed = Math.hypot(x - px, 0) / Math.max(dt, 0.001);
      // Secoué fort : il se fâche ; tenu longtemps : il pleure ; sinon, les gros yeux.
      if (speed > 2600) { if (!me.emote || me.emote.e !== E.angry) emote(E.angry, 1400); }
      else if (now - held.at > 4500 && !held.cried) { held.cried = true; emote(E.cry, 4000); }
      else if (!me.emote || now > me.emote.until - 100) emote(held.cried ? E.cry : night() ? E.angry : E.shock, 1200);
      vx = vy = 0;
    } else if (mode === "air") {
      vy += GRAVITY * dt;
      vx *= Math.pow(0.82, dt);
      x += vx * dt;
      y += vy * dt;
      rot += spin * dt;
      // Les bords de l'écran (et le haut).
      if (x < half()) { x = half(); vx = Math.abs(vx) * WALL; spin = -spin * 0.7; }
      if (x > W - half()) { x = W - half(); vx = -Math.abs(vx) * WALL; spin = -spin * 0.7; }
      if (y - heightPx() < 0 && vy < 0) { y = heightPx(); vy = Math.abs(vy) * WALL; }
      if (y >= floor()) {
        y = floor();
        const impact = vy;
        if (impact > 420) {
          // Il rebondit, plus doucement à chaque fois, et se redresse.
          body.landed = body.time;
          body.landSpeed = Math.min(1600, impact);
          vy = -impact * BOUNCE;
          vx *= 0.7;
          spin *= 0.5;
          rot *= 0.4;
          if (impact > 1700) me.anim.bigFall = impact;
        } else {
          vy = 0;
          const big = me.anim.bigFall || impact;
          me.anim.bigFall = 0;
          if (Math.abs(vx) > 60) { mode = "slide"; me.anim.slideImpact = big; }
          else land(big, now);
        }
      }
    } else if (mode === "slide") {
      // Il glisse sur la barre jusqu'à s'arrêter.
      const slow = 2200 * dt;
      vx = Math.abs(vx) <= slow ? 0 : vx - Math.sign(vx) * slow;
      x += vx * dt;
      if (x < half()) { x = half(); vx = Math.abs(vx) * WALL; }
      if (x > W - half()) { x = W - half(); vx = -Math.abs(vx) * WALL; }
      rot *= Math.pow(0.001, dt);
      if (!vx) land(me.anim.slideImpact || 0, now);
    } else {
      y = floor();
      rot *= Math.pow(0.0005, dt);
      // Regardé : il s'arrête et regarde la souris ; caressé (la souris reste sur lui), il est content.
      if ((hovering || menuOpen) && mode !== "dizzy" && mode !== "nap") {
        if (mode === "walk" || mode === "dance") settle("idle", 1500);
        until = Math.max(until, now + 800);
        body.d = mouse.x >= x ? 1 : -1;
        if (mouse.overSince && now - mouse.overSince > 1400 && !mouse.petted) {
          mouse.petted = true;
          lastTouch = now;
          emote(E.love, 2200);
        }
      } else if (mode === "walk") {
        const gap = target - x;
        if (away && Math.abs(gap) < 3) { settle("gone", 0); until = away.back; }
        else if (Math.abs(gap) < 3 || (!away && !guest && hungerDue(now))) choose(now);
        else {
          body.d = gap > 0 ? 1 : -1;
          x += Math.min(Math.abs(gap), walkSpeed() * ZOOM * dt) * body.d;
        }
      } else if (now > until) {
        if (mode === "gone") {
          // Retour de visite.
          const name = away?.name || "";
          arrive();
          say(pick(["Je suis rentré !", name ? `C'était bien chez ${name}.` : "Me revoilà !"]), 3000);
        } else {
          if (mode === "nap") me.emote = null;
          choose(now);
        }
      }
    }
    if (mode === "air" || mode === "slide") body.d = vx > 30 ? 1 : vx < -30 ? -1 : body.d;

    // Ce que le dessin du jeu lit : marche, en l'air, sens.
    const edging = mode === "sit" && ledge?.walking;
    const walking = (mode === "walk" && !hovering) || edging;
    const pace = edging ? 88 / ZOOM : walkSpeed();
    body.vx = walking ? pace * body.d : mode === "slide" ? vx / ZOOM : 0;
    body.vy = mode === "air" ? vy / ZOOM : 0;
    body.ground = airborne() ? null : {};
    me.anim.walk += walking ? pace * dt * 0.052 : 0;
    if (!walking) me.anim.walk += (Math.round(me.anim.walk / Math.PI) * Math.PI - me.anim.walk) * Math.min(1, dt * 12);
    me.anim.turn += (body.d - me.anim.turn) * Math.min(1, dt * 12);
    me.anim.breath = now / 1000;
    // Les yeux fermés pendant la sieste, sinon un clignement de temps en temps.
    me.anim.blinkUntil = mode === "nap" || now % 4200 > 4060 ? now + 1 : 0;
    if (me.emote && now > me.emote.until) me.emote = null;
    if (bubble && now > bubble.until) bubble = null;
    if (me.drink && now > me.drink.until + 600) me.drink = null;

    // Le dessin.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (guest) stepGuest(now, dt);
    if (guest) drawGuest(now);
    expressions(now, dt);
    if (burst) popBubble(now);
    if (mode === "gone") { sendBox(now); return; }
    // Une ombre sur la barre, plus petite et plus pâle quand il est haut.
    const high = Math.max(0, floor() - y);
    const shadow = perch ? 0 : Math.max(0.2, 1 - high / 400);
    ctx.fillStyle = `rgba(0,0,0,${0.28 * shadow})`;
    ctx.beginPath();
    ctx.ellipse(x, floor(), 17 * ZOOM * shadow, 3.2 * ZOOM * shadow, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (rot) {
      // Il tourne autour de son milieu (tenu : autour de la main qui le tient).
      const cx = held ? mouse.x : x, cy = held ? mouse.y : middle();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.translate(-cx, -cy);
    }
    ctx.scale(ZOOM, ZOOM);
    try { Art.drawCharacter(ctx, me, x / ZOOM, y / ZOOM, now); } catch {}
    ctx.restore();
    if (!bubble && !replying && !perch) cloud(now, dt);
    if (rain && !held && !bubble && !replying && mode !== "nap") umbrella(now);
    if (gift && !held) parcel(now);
    else drawLetter(now);
    if (!held) {
      drawCount(y - heightPx());
      drawBubble(y - heightPx() - (count ? 30 : 4));
    }
    if (guest?.bubble) drawBubble(floor() - guestHeight() - 4, guest.bubble, guest.x);
    sendBox(now);
  };
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------- l'appli
  Pet?.onShow?.((data) => {
    Pet?.ask?.("here", { on: true });
    hovering = false;
    lastTouch = performance.now();
    perch = ledge = scene = crossing = nap = burst = null;
    throws = [];
    me.anim.mimic = null;
    guest = null;
    held = null;
    document.body.classList.remove("is-over", "is-held");
    if (data?.look && typeof data.look === "object") me.look = data.look;
    count = Math.max(0, Number(data?.count) || 0);
    last = performance.now();
    arrive();
  });
  const onCount = (n) => {
    n = Math.max(0, Number(n) || 0);
    if (n > count && !held) {
      body.dance = body.sit = false;
      hop();
      emote(E.shock, 1600);
    }
    count = n;
  };
  Pet?.onCount?.(onCount);
  // Ce que le jeu lui raconte.
  const WAVE = Math.max(0, window.WorldGestes?.LIST?.findIndex((g) => g.id === "wave") ?? 0);
  const onEvent = (type, data = {}) => {
    const now = performance.now();
    const name = String(data.name || "Quelqu'un").slice(0, 24);
    if (type === "gift") {
      gift = { id: data.id, until: now + data.ms };
      if (!held && !airborne()) settle("idle", 3000);
      say(name + " t’offre " + data.item + "\nVoir le cadeau ›", data.ms, () => Pet.ask("gift", { id: data.id, open: true }));
    } else if (type === "gift-end" && gift?.id === data.id) {
      gift = null;
      if (bubble?.text.includes("Voir le cadeau")) bubble = null;
    } else if (type === "replied" && data.key === replying?.key) {
      if (data.ok) { closeReply(); say("Réponse envoyée !", 1800); }
      else { quick.querySelector("label").textContent = "Envoi impossible"; quick.querySelector("[type=submit]").disabled = false; }
    } else if (type === "miss") {
      say(name + " n’est plus disponible.", 4000);
    } else if (type === "friend") {
      // Un ami arrive : il se tourne vers le bord le plus proche et fait coucou.
      if (!held && !airborne()) settle("idle", 2600);
      body.d = x < W / 2 ? -1 : 1;
      me.gesture = { g: WAVE, at: now, until: now + 1800 };
      say(`${name} est là !\nRejoindre ›`, 7000, () => Pet?.ask?.("friends", { open: true }));
    } else if (type === "letter") {
      // Un chuchotement : il l'apporte. Un clic sur lui, il la lit.
      letters.push({ key: data.key, name, text: String(data.text || "").slice(0, 280) });
      if (letters.length > 5) letters.shift();
      if (!held && !airborne()) { settle("idle", 2400); hop(420); }
      emote(E.shock, 1000);
      say(`Une lettre de ${name} !\nClique-moi pour la lire.`, 5000);
    } else if (type === "foods") {
      if (now - menuWanted < 3000) openMenu(data);
      menuWanted = 0;
    } else if (type === "ate") {
      // Il mange (ou boit) : le produit dans la main, le temps qu'il faut.
      const ms = Math.max(5, Math.min(40, Number(data.seconds) || 10)) * 1000;
      me.drink = { i: `sac-${String(data.id)}`, at: now, until: now + ms, serve: 0, ready: 0 };
      if (!held && !airborne()) settle("idle", ms);
      say(data.drink ? "Glou glou…" : "Miam !", 1800);
    } else if (type === "visit") {
      // De la visite : le perso d'un autre joueur arrive par le bord le plus proche.
      if (mode === "gone" || away) return;
      const acts = night() ? ["nap"] : ["dance", "love", "nap"].sort(() => Math.random() - 0.5).slice(0, 2);
      const enter = x < W / 2 ? -60 : W + 60;
      guest = { name, p: makeGuest(data.look && typeof data.look === "object" ? data.look : {}, name), x: enter, phase: "in", until: 0, acts, act: "", bubble: null, exit: enter };
      if (!held && !airborne()) { bubble = null; settle("idle", 4000); body.d = enter < x ? -1 : 1; emote(E.shock, 1000); }
    } else if (type === "leave") {
      // Il part en visite chez un autre joueur, le temps qu'il faut.
      if (guest || away) return;
      const ms = Math.max(20, Math.min(180, (Number(data.ms) || 75000) / 1000)) * 1000;
      away = { name, exit: x < W / 2 ? -80 : W + 80, back: now + ms };
      bubble = null;
      say(`Je vais voir ${name} !`, 2600);
      if (!held && !airborne()) { settle("walk", 0); target = away.exit; }
    } else if (type === "needs") {
      needs.food = Number(data.food) || 0;
      needs.thirst = Number(data.thirst) || 0;
      me.tier = body.tier = Math.max(0, Math.min(3, Number(data.tier) | 0));
      const wasQuiet = quiet;
      rain = Boolean(data.rain);
      sky = data.meteo && typeof data.meteo === "object" ? data.meteo : null;
      quiet = Boolean(data.quiet);
      // Il passe en « ne pas déranger » : il va dormir tout de suite ; il en sort : il se réveille.
      if (quiet && !wasQuiet && !held && !airborne()) { bubble = null; settle("nap", 20000); emote(E.sleep, 20000); }
      else if (!quiet && wasQuiet && mode === "nap" && !night()) { me.emote = null; settle("idle", 1500); }
    } else if (type === "full") {
      emote(E.shy, 1600);
      say(data.drink ? "J'ai pas soif." : "J'ai plus faim.", 2200);
    }
  };
  Pet?.onEvent?.(onEvent);
  // Ce qu'il doit savoir en arrivant : sa faim, et s'il faut se faire discret.
  Pet?.ask?.("hello");
  // Le jeu doit savoir s'il est sur le bureau (pour accepter une visite) : rangé, sa fenêtre est cachée.
  document.addEventListener("visibilitychange", () => Pet?.ask?.("here", { on: !document.hidden }));
  // Pour le banc de test : kafBureau.count(3), state(), place(x), throw(vx, vy), event(type, data), menu(data), click().
  window.kafBureau = {
    count: onCount,
    event: onEvent,
    menu: (data) => { menuWanted = performance.now(); onEvent("foods", data); },
    click: () => { const action = bubble?.action; if (action) { bubble = null; action(); } else if (letters.length) readLetter(); },
    state: () => ({ x: Math.round(x), y: Math.round(y), mode, rot: +rot.toFixed(2), count, W, H, over: hovering, emote: me.emote?.e ?? -1, bubble: bubble?.text || "", letters: letters.length, menu: menuOpen, drink: me.drink?.i || "", night: night(), tier: me.tier || 0, quiet, guest: guest ? `${guest.phase}:${guest.act}` : "", away: Boolean(away) }),
    place: (px) => { x = px; y = floor(); vx = vy = rot = 0; settle("idle", 60000); },
    throw: (tx, ty) => { held = null; mode = "air"; y = Math.min(y, floor() - 200); vx = tx; vy = ty; spin = tx / 420; },
  };
})();
