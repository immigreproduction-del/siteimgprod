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
// Quand un message arrive, il sursaute et porte le compte au-dessus de la tête. Le dessin est celui du jeu (art.js et
// compagnie), avec son apparence à lui.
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

  // ---------------------------------------------------------------- la toile, à la taille de la fenêtre
  let W = 0, H = 0, dpr = 1;
  const fit = () => {
    dpr = window.devicePixelRatio || 1;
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
    // Oublié depuis un moment : une petite sieste, assis.
    if (now - lastTouch > 60000 && r < 0.3) { settle("nap", 9000 + Math.random() * 9000); emote(E.sleep, until - now); return; }
    if (r < 0.5) { settle("walk", 0); target = margin() + Math.random() * (W - 2 * margin()); }
    else if (r < 0.78) settle("idle", 2500 + Math.random() * 5500);
    else if (r < 0.9) settle("dance", 6000 + Math.random() * 7000);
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
  const over = (cx, cy) => Math.abs(cx - x) < half() + 6 && cy > y - heightPx() - (count ? 30 : 6) && cy < y + 6;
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
    const top = y - heightPx() - (count ? 30 : 6);
    const box = [Math.round(x - half() - 6), Math.round(top), Math.round(half() * 2 + 12), Math.round(y + 6 - top), Boolean(held)];
    const key = box.join();
    if (key === sentBox || (now - sentAt < 40 && box[4] === (sentBox.split(",")[4] === "true"))) return;
    sentBox = key;
    sentAt = now;
    Pet.box(...box);
  };

  addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !over(event.clientX, event.clientY)) return;
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    const now = performance.now();
    lastTouch = now;
    // On le tient là où on l'a pris ; il pend en dessous.
    held = { dx: x - event.clientX, dy: Math.max(heightPx() * 0.15, y - event.clientY), downX: event.clientX, downY: event.clientY, at: now, moved: false, cried: false };
    mode = "held";
    body.dance = body.sit = false;
    vx = vy = spin = 0;
    mouse.trail = [{ x: event.clientX, y: event.clientY, t: now }];
    emote(E.shock, 1200);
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
    if (!grab.moved && now - grab.at < 300) {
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
  // Clic droit sur lui : il se range jusqu'à la prochaine fois que l'appli est réduite.
  addEventListener("contextmenu", (event) => {
    event.preventDefault();
    if (over(event.clientX, event.clientY)) Pet?.hide?.();
  });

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

  // ---------------------------------------------------------------- chaque image
  const land = (impact, now) => {
    body.landed = body.time;
    body.landSpeed = Math.min(1600, impact);
    rot = 0;
    spin = 0;
    if (impact > 1700) {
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

  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    body.time = now / 1000;
    if (!Art?.drawCharacter || !W) return;

    if (held) {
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
      else if (!me.emote || now > me.emote.until - 100) emote(held.cried ? E.cry : E.shock, 1200);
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
      if (hovering && mode !== "dizzy" && mode !== "nap") {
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
        if (Math.abs(gap) < 3) choose(now);
        else {
          body.d = gap > 0 ? 1 : -1;
          x += Math.min(Math.abs(gap), WALK * ZOOM * dt) * body.d;
        }
      } else if (now > until) {
        if (mode === "nap") me.emote = null;
        choose(now);
      }
    }
    if (mode === "air" || mode === "slide") body.d = vx > 30 ? 1 : vx < -30 ? -1 : body.d;

    // Ce que le dessin du jeu lit : marche, en l'air, sens.
    const walking = mode === "walk" && !hovering;
    body.vx = walking ? WALK * body.d : mode === "slide" ? vx / ZOOM : 0;
    body.vy = mode === "air" ? vy / ZOOM : 0;
    body.ground = airborne() ? null : {};
    me.anim.walk += walking ? WALK * dt * 0.052 : 0;
    if (!walking) me.anim.walk += (Math.round(me.anim.walk / Math.PI) * Math.PI - me.anim.walk) * Math.min(1, dt * 12);
    me.anim.turn += (body.d - me.anim.turn) * Math.min(1, dt * 12);
    me.anim.breath = now / 1000;
    // Les yeux fermés pendant la sieste, sinon un clignement de temps en temps.
    me.anim.blinkUntil = mode === "nap" || now % 4200 > 4060 ? now + 1 : 0;
    if (me.emote && now > me.emote.until) me.emote = null;

    // Le dessin.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Une ombre sur la barre, plus petite et plus pâle quand il est haut.
    const high = Math.max(0, floor() - y);
    const shadow = Math.max(0.2, 1 - high / 400);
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
    if (!held) drawCount(y - heightPx());
    sendBox(now);
  };
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------- l'appli
  Pet?.onShow?.((data) => {
    hovering = false;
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
  // Pour le banc de test : kafBureau.count(3), kafBureau.state(), kafBureau.place(x), kafBureau.throw(vx, vy).
  window.kafBureau = {
    count: onCount,
    state: () => ({ x: Math.round(x), y: Math.round(y), mode, rot: +rot.toFixed(2), count, W, H, over: hovering, emote: me.emote?.e ?? -1 }),
    place: (px) => { x = px; y = floor(); vx = vy = rot = 0; settle("idle", 60000); },
    throw: (tx, ty) => { held = null; mode = "air"; y = Math.min(y, floor() - 200); vx = tx; vy = ty; spin = tx / 420; },
  };
})();
