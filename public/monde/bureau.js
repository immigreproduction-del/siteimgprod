// Le perso du joueur sur la barre des tâches de Windows, quand l'appli Kafmonde est réduite. La fenêtre est transparente,
// toujours devant, posée juste au-dessus de la barre ; la souris la traverse, sauf sur le perso.
// Il arrive par la droite, se promène, s'arrête, danse parfois et fait un smiley de temps en temps. Quand un message
// arrive, il sursaute et porte le compte au-dessus de la tête. Un clic le ramène dans le jeu ; on peut aussi le
// déplacer en le tirant. Le dessin est celui du jeu (art.js et compagnie), avec son apparence à lui.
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
  const GRAVITY = 1500;     // px/s², pour le saut et la chute quand on le lâche
  const EMOTE = { smile: 0, lol: 1, love: 2, wink: 4, shock: 5, cool: 8 };

  const params = new URLSearchParams(location.search);
  const parse = (text) => { try { const value = JSON.parse(text); return value && typeof value === "object" ? value : null; } catch { return null; } };

  const body = { x: 0, y: 0, vx: 0, vy: 0, d: -1, ground: {}, dance: false, sit: false, climb: false };
  const me = {
    id: "bureau", name: "", look: parse(params.get("look")) || { p: 0, c: 0, e: 0, h: 0 }, player: true, xp: 0, drink: null, mob: false,
    body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, joinedAt: performance.now(),
    anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: -1, breath: 0, still: 0, settling: false },
  };
  let count = Math.max(0, Number(params.get("n")) || 0);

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

  // ---------------------------------------------------------------- ce qu'il fait
  let x = W + 40;       // en px de l'écran (le milieu du perso)
  let lift = 0, rise = 0;   // en l'air (px) et sa vitesse vers le haut
  let mode = "walk", until = 0, target = W * 0.72;
  let held = null;      // tiré à la souris : { from, at, moved }
  const margin = () => Math.min(140, W * 0.1);
  const choose = (now) => {
    const r = Math.random();
    me.body.dance = false;
    if (r < 0.5) { mode = "walk"; target = margin() + Math.random() * (W - 2 * margin()); }
    else if (r < 0.78) { mode = "idle"; until = now + 2500 + Math.random() * 5500; }
    else if (r < 0.9) { mode = "dance"; until = now + 6000 + Math.random() * 7000; me.body.dance = true; }
    else {
      mode = "idle";
      until = now + 3200;
      const list = [EMOTE.smile, EMOTE.lol, EMOTE.wink, EMOTE.cool];
      me.emote = { e: list[Math.floor(Math.random() * list.length)], until: now + 2400 };
    }
  };
  const jump = (power = 430) => { if (lift <= 0.5 && !held) rise = power; };
  // Il revient (l'appli vient d'être réduite) : il entre par le bord le plus proche de là où il était.
  const arrive = () => {
    const fromLeft = x < W / 2 && x > -100;
    x = fromLeft ? -40 : W + 40;
    mode = "walk";
    target = fromLeft ? W * 0.28 : W * 0.72;
    me.body.dance = false;
    lift = 0;
    rise = 0;
  };

  const heightPx = () => ((Persos?.height?.(me) || 58) + 1) * ZOOM;
  const feet = () => H - FLOOR - lift;
  const over = (cx, cy) => Math.abs(cx - x) < 26 * ZOOM && cy > feet() - heightPx() - (count ? 30 : 0) && cy < H;

  // ---------------------------------------------------------------- le compte des messages, au-dessus de sa tête
  const drawCount = (top) => {
    if (!count) return;
    const text = count > 99 ? "99+" : String(count);
    ctx.font = `800 15px "Segoe UI", system-ui, sans-serif`;
    const w = Math.max(30, ctx.measureText(text).width + 30);
    const h = 24, left = Math.round(x - w / 2), y = Math.round(top - h - 3);
    ctx.fillStyle = "#ff3d7f";
    ctx.strokeStyle = "rgba(255,255,255,.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left, y, w, h, h / 2);
    ctx.fill();
    ctx.stroke();
    // La pointe de la bulle, vers la tête.
    ctx.beginPath();
    ctx.moveTo(x - 5, y + h - 1);
    ctx.lineTo(x, y + h + 6);
    ctx.lineTo(x + 5, y + h - 1);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Une petite bulle de tchat dessinée devant le nombre.
    const bx = left + 13, by = y + h / 2;
    ctx.beginPath();
    ctx.ellipse(bx, by - 1, 6, 4.6, 0, 0, Math.PI * 2);
    ctx.moveTo(bx - 3, by + 2);
    ctx.lineTo(bx - 5, by + 6);
    ctx.lineTo(bx + 1, by + 3);
    ctx.fill();
    ctx.fillText(text, left + w / 2 + 7, by + 1);
  };

  // ---------------------------------------------------------------- l'image
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!Art?.drawCharacter || !W) return;

    // Le cerveau : marcher jusqu'au but, attendre, danser.
    if (!held) {
      if (mode === "walk") {
        const gap = target - x;
        if (Math.abs(gap) < 3) choose(now);
        else {
          body.d = gap > 0 ? 1 : -1;
          const step = Math.min(Math.abs(gap), WALK * ZOOM * dt);
          x += step * body.d;
        }
      } else if (now > until) choose(now);
    }
    const walking = mode === "walk" && !held && lift <= 0;
    body.vx = walking ? WALK * body.d : 0;
    me.anim.walk += walking ? WALK * dt * 0.052 : 0;
    // Arrêté : la jambe revient au repos (comme dans le jeu).
    if (!walking) me.anim.walk += (Math.round(me.anim.walk / Math.PI) * Math.PI - me.anim.walk) * Math.min(1, dt * 12);

    // En l'air : le saut, ou la chute quand on le lâche.
    if (!held && (lift > 0 || rise > 0)) {
      lift += rise * dt;
      rise -= GRAVITY * dt;
      if (lift <= 0) { lift = 0; rise = 0; }
    }
    body.ground = lift > 0.5 ? null : {};
    body.vy = lift > 0.5 ? -rise : 0;

    me.anim.turn += (body.d - me.anim.turn) * Math.min(1, dt * 12);
    me.anim.breath = now / 1000;
    me.anim.blinkUntil = now % 4200 > 4060 ? now + 1 : 0;
    if (me.emote && now > me.emote.until) me.emote = null;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Une ombre douce sous ses pieds, plus petite quand il est en l'air.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shadow = Math.max(0.35, 1 - lift / 120);
    ctx.fillStyle = `rgba(0,0,0,${0.28 * shadow})`;
    ctx.beginPath();
    ctx.ellipse(x, H - FLOOR, 17 * ZOOM * shadow, 3.2 * ZOOM * shadow, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.setTransform(dpr * ZOOM, 0, 0, dpr * ZOOM, 0, 0);
    try { Art.drawCharacter(ctx, me, x / ZOOM, feet() / ZOOM, now); } catch {}
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCount(feet() - heightPx());
  };
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------- la souris
  // La fenêtre laisse passer la souris partout (l'appli la fait suivre quand même) ; sur le perso, elle la prend.
  let hovering = false;
  const setHover = (on) => {
    if (on === hovering) return;
    hovering = on;
    document.body.classList.toggle("is-over", on);
    Pet?.hover?.(on);
  };
  addEventListener("mousemove", (event) => {
    if (held) {
      const dx = event.clientX - held.from;
      if (Math.abs(dx) > 4) held.moved = true;
      x = Math.max(10, Math.min(W - 10, held.at + dx));
      return;
    }
    setHover(over(event.clientX, event.clientY));
  });
  addEventListener("mouseleave", () => { if (!held) setHover(false); });
  addEventListener("mousedown", (event) => {
    if (event.button !== 0 || !over(event.clientX, event.clientY)) return;
    held = { from: event.clientX, at: x, moved: false };
    lift = 14;
    rise = 0;
    me.body.dance = false;
  });
  addEventListener("mouseup", (event) => {
    if (!held) return;
    const clicked = !held.moved;
    held = null;
    mode = "idle";
    until = performance.now() + 1800;
    setHover(over(event.clientX, event.clientY));
    if (clicked) {
      lift = 0;
      me.emote = { e: EMOTE.love, until: performance.now() + 900 };
      setTimeout(() => Pet?.open?.(), 220);
    }
  });

  // Clic droit sur lui : il se range jusqu'à la prochaine fois que l'appli est réduite.
  addEventListener("contextmenu", (event) => {
    event.preventDefault();
    if (over(event.clientX, event.clientY)) Pet?.hide?.();
  });

  // ---------------------------------------------------------------- l'appli
  Pet?.onShow?.((data) => {
    hovering = false;
    document.body.classList.remove("is-over");
    if (data?.look && typeof data.look === "object") me.look = data.look;
    count = Math.max(0, Number(data?.count) || 0);
    last = performance.now();
    arrive();
  });
  const onCount = (n) => {
    n = Math.max(0, Number(n) || 0);
    if (n > count) {
      jump();
      me.body.dance = false;
      mode = "idle";
      until = performance.now() + 2600;
      me.emote = { e: EMOTE.shock, until: performance.now() + 1600 };
    }
    count = n;
  };
  Pet?.onCount?.(onCount);
  // Pour le banc de test : kafBureau.count(3), kafBureau.state().
  window.kafBureau = { count: onCount, state: () => ({ x, lift, mode, count, W, H, over: hovering }) };
})();
