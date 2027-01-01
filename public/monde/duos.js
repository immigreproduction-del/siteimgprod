/* Kafmonde — les vrais gestes à deux : le check, le câlin, et porter quelqu'un sur son dos. L'un propose, l'autre accepte ; les
   deux marchent l'un vers l'autre, puis bougent ensemble. Tout passe par l'objet partagé « adeux » du lieu, que le serveur
   signe du nom de celui qui l'envoie : personne ne peut accepter à la place d'un autre. */
(() => {
  "use strict";

  const NAME = "adeux";
  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const { KEY } = window.WorldPhysics;
  const KINDS = {
    check: { label: "Check", tag: "Check", icon: "🤜", ask: "te propose un check", done: "se font un check", gap: 40, ms: 1150 },
    calin: { label: "Câlin", tag: "Câlin", icon: "🫂", ask: "te propose un câlin", done: "se font un câlin", gap: 27, ms: 3400 },
    dos: { label: "Sur mon dos", tag: "Porter", icon: "🐎", ask: "te propose de monter sur son dos", done: "font la route à deux", gap: 24, ms: Infinity },
  };
  const COME = 1000;         // le temps de se rejoindre (ms)
  const REACH = 260;
  const WAIT = 9000;         // une proposition vaut 9 s

  let game = {};
  const asks = new Map();    // « de>à » → { k, at }
  // La couleur du bras : celle du corps (Kafantôme et Mochi sont plus pâles que leur couleur).
  const PALE = { 3: 0.78, 7: 0.5 };
  const furOf = (look) => {
    const base = window.WorldArt.COLORS[look?.c]?.body || "#ffffff", pale = PALE[look?.p];
    return pale && window.WorldPersos?.kit ? window.WorldPersos.kit.tint(base, pale) : base;
  };
  let scenes = [];           // { a, b, k, at } : a a proposé (c'est lui qui porte)
  let card = null;           // { box, from, close }

  const find = (id) => game.people?.().find((p) => p.id === id && !p.vanish);
  const sceneOf = (person) => scenes.find((s) => s.a === person?.id || s.b === person?.id);
  const free = ({ body, anim }) => Boolean(body.ground) && !body.sit && !body.swim && !body.gear && !body.sliding && !(body.climb && !body.aisle) && !(anim.asleep > 0.5);
  const near = (a, b) => Math.abs(a.body.x - b.body.x) <= REACH && Math.abs(a.body.y - b.body.y) < (a.body.aisle && b.body.aisle ? 80 : 44);
  const send = (s) => game.share?.(NAME, s);

  // Proposer à quelqu'un, ou au plus proche.
  function propose(kind, target) {
    const me = game.me?.();
    if (!me || !KINDS[kind]) return;
    if (sceneOf(me)) return stop();
    if (!free(me)) return game.flash?.("Pose-toi d'abord les pieds par terre.");
    if (kind === "dos" && game.deep?.()) return game.flash?.("Pas la place de porter quelqu'un ici.");
    target ||= game.people().filter((p) => p !== me && !p.isMe && !p.vanish && near(me, p)).sort((p, q) => Math.abs(p.body.x - me.body.x) - Math.abs(q.body.x - me.body.x))[0];
    if (!target) return game.flash?.("Personne à côté de toi.");
    if (!near(me, target)) return game.flash?.(`${target.name || "Il"} est trop loin.`);
    if (sceneOf(target)) return game.flash?.(`${target.name} a déjà quelqu'un dans les bras.`);
    const now = performance.now();
    const last = asks.get(`${me.id}>${target.id}`);
    if (last && now - last.at < 4000) return game.flash?.(`${target.name} réfléchit…`);
    asks.set(`${me.id}>${target.id}`, { k: kind, at: now });
    send({ st: "ask", k: kind, to: target.id });
    game.flash?.(`${KINDS[kind].icon} Proposé à ${target.name}.`);
  }
  // Arrêter (descendre, lâcher).
  function stop() {
    const me = game.me?.();
    const scene = sceneOf(me);
    if (!scene) return;
    send({ st: "fin", to: scene.a === me.id ? scene.b : scene.a });
    end(scene);
  }

  function receive(id, s, muted) {
    if (!s || typeof s.to !== "string" || !id || id === s.to) return;
    const now = performance.now();
    const me = game.me?.();
    const from = find(id), to = find(s.to);
    if (!from || !to) return;
    if (s.st === "ask") {
      if (!KINDS[s.k]) return;
      asks.set(`${id}>${s.to}`, { k: s.k, at: now });
      if (s.to === me?.id && !muted && !sceneOf(me)) demand(from, s.k);
    } else if (s.st === "ok") {
      // Seulement si l'autre l'avait vraiment proposé.
      const ask = asks.get(`${s.to}>${id}`);
      if (!ask || now - ask.at > WAIT + 3000 || sceneOf(from) || sceneOf(to)) return;
      asks.delete(`${s.to}>${id}`);
      begin(to, from, ask.k, now);
    } else if (s.st === "non") {
      if (asks.delete(`${s.to}>${id}`) && s.to === me?.id) game.flash?.(`${from.name} préfère pas.`);
    } else if (s.st === "fin") {
      const scene = sceneOf(from);
      if (scene && (scene.a === s.to || scene.b === s.to)) end(scene);
    } else if (s.st === "porte") {
      // Le porteur change de lieu : son passager le suit. Seul son vrai porteur peut l'emmener.
      const scene = sceneOf(from);
      if (scene?.k !== "dos" || scene.a !== id || scene.b !== s.to || typeof s.m !== "string") return;
      scene.trip ||= now;
      if (s.to === me?.id && id !== me.id) { const route = { a: id, b: s.to, at: now }; if (game.follow?.(s.m, s.i, from)) trip = route; }
    } else if (s.st === "tenu") {
      // J'arrive et ces deux-là font déjà la route ensemble : il faut que les deux le disent.
      kept.set(`${id}>${s.to}`, now);
      if (now - (kept.get(`${s.to}>${id}`) ?? -1e9) > 8000 || sceneOf(from) || sceneOf(to)) return;
      const [a, b] = s.c ? [from, to] : [to, from];
      scenes.push({ a: a.id, b: b.id, k: "dos", at: now - COME - 400 });
    }
  }
  const kept = new Map();

  // ---------- Changer de lieu à deux ----------
  // Chaque lieu est une salle à part : le porteur dit où il va (« porte »), le passager prend la même sortie, et là-bas
  // chacun le remet sur son dos dès que l'autre est là. trip : ces deux-là, en route.
  let trip = null;
  const TRIP = 25000;
  function depart(to, index) {
    const me = game.me?.(), scene = me && sceneOf(me);
    if (scene?.k !== "dos" || scene.a !== me.id || !scene.up || scene.trip) return;
    const now = performance.now();
    scene.trip = now;
    trip = { a: scene.a, b: scene.b, at: now };
    send({ st: "porte", to: scene.b, m: to, i: index });
  }
  function reunite(now = performance.now()) {
    if (!trip) return;
    // Au Télésiège, chacun a son siège : on se retrouve à l'arrivée.
    if (game.deep?.()) { trip.at = now; return; }
    if (now - trip.at > TRIP) { trip = null; return; }
    const me = game.me?.();
    if (game.leaving?.() || me?.id !== trip.a && me?.id !== trip.b) return;
    const a = find(trip.a), b = find(trip.b);
    if (!a || !b) return;
    trip = null;
    if (sceneOf(a) || sceneOf(b)) return;
    const scene = { a: a.id, b: b.id, k: "dos", at: now - COME - 400, up: true };
    scenes.push(scene);
    // Pour ceux qui étaient déjà là. Deux fois : l'autre ne nous voit peut-être pas encore.
    const tell = () => { if (scenes.includes(scene)) send({ st: "tenu", to: a === me ? b.id : a.id, c: a === me }); };
    tell(); setTimeout(tell, 1200);
  }
  // Quelqu'un arrive pendant que je porte, ou qu'on me porte.
  function arrived() {
    reunite();
    const me = game.me?.(), scene = me && sceneOf(me);
    if (scene?.k !== "dos") return;
    setTimeout(() => { if (scenes.includes(scene)) send({ st: "tenu", to: scene.a === me.id ? scene.b : scene.a, c: scene.a === me.id }); }, 1200);
  }

  // La question, avec ses deux boutons.
  function demand(from, k) {
    card?.close();
    const box = document.createElement("div");
    box.className = "monde-demande";
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-label", `${from.name} ${KINDS[k].ask}`);
    const text = document.createElement("p");
    const who = document.createElement("b");
    who.textContent = from.name || "Quelqu'un";
    text.append(`${KINDS[k].icon} `, who, ` ${KINDS[k].ask}.`);
    const close = () => { clearTimeout(timer); box.remove(); if (card?.box === box) card = null; };
    const button = (label, st) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.className = st;
      b.addEventListener("click", () => {
        const now = find(from.id), mine = game.me();
        // Entre-temps, l'un a pu s'éloigner, s'asseoir ou plonger : on le dit, et la question reste.
        if (st === "ok") {
          if (!now) { close(); return; }
          if (!free(mine)) { b.blur(); return game.flash?.("Pose-toi d'abord les pieds par terre."); }
          if (!near(mine, now)) { b.blur(); return game.flash?.(`Rapproche-toi de ${from.name}.`); }
        }
        close(); b.blur(); send({ st, to: from.id });
        if (st === "ok") receive(mine.id, { st, to: from.id });
      });
      return b;
    };
    box.append(text, button(k === "dos" ? "Monter" : "Oui", "ok"), button("Non merci", "non"));
    const timer = setTimeout(close, WAIT);
    card = { box, from: from.id, close };
    (document.getElementById("mondeStage") || document.body).append(box);
    game.sound?.("pop", from.body.x);
  }

  function begin(a, b, k, now) {
    const me = game.me?.();
    scenes.push({ a: a.id, b: b.id, k, at: now });
    if (a.body.dance) a.body.dance = false;
    if (b.body.dance) b.body.dance = false;
    game.say?.(`${a.name} et ${b.name} ${KINDS[k].done}.`, KINDS[k].icon);
    if (k === "dos" && (me === a || me === b)) game.flash?.(me === b ? "🐎 Saute ou appuie sur ↓ pour descendre." : `🐎 ${b.name} grimpe sur ton dos.`, 3600);
  }
  function end(scene) {
    scenes = scenes.filter((s) => s !== scene);
    for (const id of [scene.a, scene.b]) {
      const p = find(id);
      if (!p) continue;
      if (p.anim.mimic?.duo) p.anim.mimic = null;
      p.anim.sceneAfter = performance.now() + 2500;
    }
    const rider = scene.k === "dos" && find(scene.b);
    if (rider) {
      // Il retrouve le sol là où marchait son porteur, d'un petit bond (à la même profondeur, en 2,5D).
      const deep = Boolean(rider.body.aisle), y = rider.body.lane ?? rider.body.y;
      Object.assign(rider.body, { sit: false, ground: null, hop: false, aisle: deep, climb: deep, y, prevY: y, vy: deep ? 0 : -150, vx: 0 });
      rider.riding = false;
    }
  }

  // Mes touches pendant un geste : on marche vers l'autre, puis on ne bouge plus. Bouger exprès y met fin.
  let held = 0, mute = 0;
  function keys(body, k) {
    const me = game.me?.();
    const scene = scenes.length ? sceneOf(me) : null;
    const fresh = k & ~held;
    held = k;
    // La touche qui a fait descendre ne fait pas sauter en plus.
    mute &= k;
    if (!scene) return k & ~mute;
    const other = find(scene.a === me.id ? scene.b : scene.a);
    if (!other) return k;
    const age = performance.now() - scene.at;
    if (age < COME) {
      const dx = other.body.x - body.x;
      // En 2,5D, on se met d'abord à la même profondeur.
      const dy = other.body.y - body.y;
      const lane = body.aisle && other.body.aisle && Math.abs(dy) > 5 + (Math.abs(body.vy) + Math.abs(other.body.vy)) * 0.05 ? (dy > 0 ? KEY.down : KEY.up) : 0;
      // On freine à temps : l'élan des deux compte.
      return lane | (Math.abs(dx) - (Math.abs(body.vx) + Math.abs(other.body.vx)) * 0.13 > KINDS[scene.k].gap + 6 ? (dx > 0 ? KEY.right : KEY.left) : 0);
    }
    if (scene.k === "dos") {
      if (scene.a === me.id) return k & ~KEY.down;
      if (fresh & (KEY.jump | KEY.down)) { mute = k & (KEY.jump | KEY.down); stop(); }
      return 0;
    }
    if (age > COME + 500 && fresh & (KEY.left | KEY.right | KEY.jump)) { stop(); return k; }
    return 0;
  }

  // Le dos du porteur, comme un siège : une vraie place, que les cartes (bruit du banc, bulles…) savent lire.
  function perch(scene, x, y) {
    return Object.assign(scene.perch ||= { duo: true, type: "duo" }, { x1: x - 14, x2: x + 14, y1: y, y2: y });
  }

  // Après la physique : celui qui est porté suit son porteur, chez tout le monde.
  function hold() {
    if (!scenes.length) return;
    const now = performance.now();
    for (const scene of [...scenes]) {
      const a = find(scene.a), b = find(scene.b);
      const age = now - scene.at;
      // En train de passer une porte à deux : l'un disparaît un instant avant l'autre, on ne le lâche pas pour autant.
      if (scene.trip && (!a || !b) && now - scene.trip < 4000) continue;
      if (!a || !b || age > COME + KINDS[scene.k].ms) { end(scene); continue; }
      const apart = Math.hypot(a.body.x - b.body.x, a.body.y - b.body.y);
      if (scene.k !== "dos") { if (age > COME && apart > 130) end(scene); continue; }
      if (a.body.swim || a.body.gear || a.body.sliding || a.body.climb && !a.body.aisle) { end(scene); continue; }
      if (age < COME) continue;
      // Un mur ou un trou entre eux : on n'y va pas d'un bond.
      if (!scene.up && apart > 90 && age < COME + 400) { end(scene); continue; }
      scene.up = true;
      const up = ease((age - COME) / 350);
      const back = -(a.body.d || 1) * 10 * (a.depthScale || 1), high = Math.min(62, window.WorldArt.topOf(a)) * 0.74 * up * (a.depthScale || 1);
      Object.assign(b.body, {
        x: a.body.x + back, y: a.body.y - high, prevX: a.body.prevX + back, prevY: a.body.prevY - high,
        aisle: Boolean(a.body.aisle), hop: Boolean(a.body.aisle), lane: a.body.hop ? a.body.lane : a.body.y,
        vx: 0, vy: 0, d: a.body.d, sit: true, climb: false, dance: false, ground: perch(scene, a.body.x + back, a.body.y - high), landed: -9, jumped: -9,
      });
      b.offsetX = a.offsetX; b.offsetY = a.offsetY;
      b.anim.still = Math.min(b.anim.still || 0, 5);
      b.riding = true;
    }
  }

  function tick(now) {
    reunite(now);
    if (card && !find(card.from)) card.close();
    for (const scene of scenes) {
      const a = find(scene.a), b = find(scene.b);
      if (!a || !b) continue;
      const age = now - scene.at - COME;
      for (const [p, q] of [[a, b], [b, a]]) {
        p.anim.sceneAfter = now + 1500;
        if (scene.k === "dos") continue;
        if (age > -250) p.body.d = q.body.x >= p.body.x ? 1 : -1;
        if (age < 0) continue;
        const side = q.body.x >= p.body.x ? 1 : -1;
        if (scene.k === "check") p.anim.mimic = { duo: true, dir: side, hand: 0.72 * ease(age / 240) * (1 - ease((age - 760) / 300)), grin: ease(age / 500), gx: side, gy: 0, focus: 1 };
        else {
          const on = ease(age / 450) * (1 - ease((age - 3000) / 400));
          p.anim.mimic = { duo: true, hug: on > 0.5, dir: side, lid: 0.96 * on, grin: on, gx: side, gy: 0.1, focus: 1 };
          p.anim.rosy = Math.max(p.anim.rosy || 0, 0.5 * on);
        }
        p.anim.gazeTX = side;
      }
      if (scene.k === "check" && age > 430 && !scene.hit) { scene.hit = now; game.sound?.("coup", (a.body.x + b.body.x) / 2); }
      if (scene.k === "calin" && age > 200 && !scene.hit) { scene.hit = now; game.sound?.("mwah", (a.body.x + b.body.x) / 2, 0.6); }
    }
  }

  // Ce qui s'ajoute à leur pose : l'écart exact, le coup de main, l'étreinte.
  function move(person, now) {
    const scene = scenes.length ? sceneOf(person) : null;
    if (!scene || scene.k === "dos") return null;
    const other = find(scene.a === person.id ? scene.b : scene.a);
    const age = now - scene.at - COME;
    if (!other || age < -150) return null;
    const { ms, gap } = KINDS[scene.k];
    const on = ease((age + 150) / 300) * (1 - ease((age - ms + 350) / 350));
    const side = other.body.x >= person.body.x ? 1 : -1;
    const size = person.depthScale || 1;
    // Le décalage est mis à l'échelle du perso (2,5D) : on le compte dans la sienne.
    const dx = side * ((Math.abs(other.body.x - person.body.x) / size - gap) / 2) * on;
    // Sur une pente ou en 2,5D : à mi-hauteur l'un de l'autre.
    const level = ((other.body.y - person.body.y) / 2 / size) * on;
    if (scene.k === "calin") {
      const squeeze = Math.sin(age / 260) * 0.5 + 0.5;
      return { dx: dx + side * squeeze * 1.4 * on, dy: level, rot: side * (0.1 + 0.035 * Math.sin(age / 520)) * on, sx: 1 - 0.05 * squeeze * on, sy: 1 + 0.03 * squeeze * on };
    }
    // L'élan en arrière, le choc, puis le rebond et un petit saut de joie.
    const wind = Math.sin(Math.PI * clamp(age / 380)), hit = Math.sin(Math.PI * clamp((age - 340) / 240)), hop = Math.sin(Math.PI * clamp((age - 540) / 420));
    return { dx: dx + side * (hit * 7 - wind * 4), dy: level - hop * 11, rot: side * (hit * 0.16 - wind * 0.1), sx: 1 - hop * 0.04, sy: 1 + hop * 0.07 };
  }

  function front(ctx, now) {
    for (const scene of scenes) {
      const a = find(scene.a), b = find(scene.b);
      if (!a || !b || scene.k === "dos") continue;
      const [l, r] = a.body.x <= b.body.x ? [a, b] : [b, a];
      const x = (l.body.x + l.offsetX + r.body.x + r.offsetX) / 2, y = Math.max(l.body.y, r.body.y);
      const size = l.depthScale || 1;
      const age = now - scene.at - COME;
      ctx.save();
      ctx.lineCap = ctx.lineJoin = "round";
      if (scene.k === "check") {
        const k = (age - 440) / 420;
        if (k > 0 && k < 1) {
          ctx.translate(x, y - 34 * size);
          ctx.globalAlpha = 1 - k * k;
          // L'éclat du choc : une étoile qui enfle, puis des traits qui filent.
          const R = 9 + 13 * Math.sqrt(k);
          ctx.beginPath();
          for (let i = 0; i < 16; i += 1) { const q = (i / 16) * TAU - Math.PI / 2, rr = i % 2 ? R * 0.5 : R; ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); }
          ctx.closePath();
          ctx.fillStyle = "#ffe14d"; ctx.fill();
          ctx.lineWidth = 2.2; ctx.strokeStyle = "#1f1226"; ctx.stroke();
          ctx.beginPath();
          for (let i = 0; i < 8; i += 1) { const q = (i / 8) * TAU + 0.2; ctx.moveTo(Math.cos(q) * (R + 5), Math.sin(q) * (R + 5)); ctx.lineTo(Math.cos(q) * (R + 5 + 9 * (1 - k)), Math.sin(q) * (R + 5 + 9 * (1 - k))); }
          ctx.lineWidth = 2.6; ctx.strokeStyle = "#ffffff"; ctx.stroke();
        }
      } else {
        const on = ease(age / 400) * (1 - ease((age - 3000) / 350));
        if (on > 0.02) {
          // Des cœurs qui montent en se balançant.
          for (let i = 0; i < 5; i += 1) {
            const u = ((age / 1500 + i / 5) % 1);
            ctx.globalAlpha = on * Math.min(1, u * 5, (1 - u) * 3);
            window.WorldArt.heart(ctx, x + Math.sin(u * 5 + i * 2) * 13 + (i - 2) * 5, y - (58 + u * 46) * size, 8 + (i % 3) * 3);
            ctx.fillStyle = i % 2 ? "#ff8fb8" : "#ff4f8b"; ctx.fill();
            ctx.lineWidth = 1.8; ctx.strokeStyle = "#1f1226"; ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
  }

  // Juste après l'avoir dessiné, dans son repère (x, y : ses pieds) : les bras, avec la même lumière et la même taille que lui.
  function limb(ctx, points, color, hand) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    ctx.quadraticCurveTo(points[2], points[3], points[4], points[5]);
    ctx.lineWidth = 9.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 6.2; ctx.strokeStyle = color; ctx.stroke();
    if (hand) mitt(ctx, points[4], points[5], color);
  }
  function mitt(ctx, x, y, color) {
    ctx.beginPath(); ctx.ellipse(x, y, 5, 4.3, 0, 0, TAU);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  }
  function over(ctx, person, x, y, now) {
    const scene = scenes.length ? sceneOf(person) : null;
    if (!scene || scene.k === "check") return;
    const age = now - scene.at - COME;
    // Celui de derrière est déjà peint : on attend celui de devant.
    if (scene.k === "calin" && scene.frame !== now) { scene.frame = now; return; }
    if (scene.k === "dos" && scene.a !== person.id) return;
    const other = find(scene.a === person.id ? scene.b : scene.a);
    if (!other || age < 0) return;
    const on = scene.k === "dos" ? ease((age - 150) / 250) : ease(age / 400) * (1 - ease((age - 3000) / 350));
    if (on < 0.02) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.globalAlpha *= on;
    const fur = furOf(person.look), his = furOf(other.look);
    if (scene.k === "dos") {
      // Les mains du passager, serrées devant le cou de son porteur.
      const d = person.body.d || 1, tall = Math.min(62, window.WorldArt.topOf(person));
      ctx.translate(x, y);
      // Le Gloop a le visage tout en bas : on le tient plus bas encore.
      const low = person.look?.p === 5 ? 0.17 : 0;
      limb(ctx, [-d * 14, -tall * (0.66 - low), -d * 12, -tall * (0.32 - low), d * 4, -tall * (0.33 - low)], his, true);
    } else {
      const side = other.body.x >= person.body.x ? 1 : -1;
      const pose = move(person, now);
      ctx.translate(x + (pose?.dx || 0), y + (pose?.dy || 0));
      ctx.rotate(pose?.rot || 0);
      // Le bras de devant fait le tour de l'autre ; de celui de derrière, on ne voit que la main, posée dans le dos.
      mitt(ctx, -side * 12, -19, his);
      limb(ctx, [side * 5, -23, side * 17, -14, side * (16 + 16 * on), -24], fur, true);
    }
    ctx.restore();
  }

  // Le pseudo du porteur passe au-dessus de celui de son passager, sans lui barrer le visage (px à monter).
  function labelLift(person) {
    const scene = scenes.length ? sceneOf(person) : null;
    if (!scene || scene.a !== person.id) return 0;
    if (scene.k !== "dos") {
      // Collés l'un à l'autre : un pseudo au-dessus de l'autre, plutôt que mélangés.
      const age = performance.now() - scene.at - COME, { ms } = KINDS[scene.k];
      return 16 * ease((age + 200) / 300) * (1 - ease((age - ms + 300) / 300));
    }
    if (!scene.up) return 0;
    const rider = find(scene.b);
    if (!rider || rider.bubbles?.length) return 0;
    const size = person.depthScale || 1;
    return Math.max(0, person.body.y - rider.body.y + (window.WorldArt.topOf(rider) - window.WorldArt.topOf(person)) * size + 17);
  }

  // Un autre lieu : plus rien en cours (sauf trip, le voyage à deux).
  function reset() { scenes = []; asks.clear(); kept.clear(); card?.close(); }

  window.WorldDuos = { furOf, NAME, KINDS, build: (config) => { game = config; }, propose, stop, receive, keys, hold, tick, move, over, labelLift, front, arrived, depart, reset, busy: (person) => Boolean(sceneOf(person)) };
})();
