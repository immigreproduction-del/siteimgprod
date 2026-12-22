/* Kafmonde — les vrais gestes à deux : le check, le câlin, et porter quelqu'un sur son dos. L'un propose, l'autre accepte ; les
   deux marchent l'un vers l'autre, puis bougent ensemble. Tout passe par l'objet partagé « adeux » du lieu, que le serveur
   signe du nom de celui qui l'envoie : personne ne peut accepter à la place d'un autre. */
(() => {
  "use strict";

  const NAME = "adeux";
  const TAU = Math.PI * 2;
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
  let card = null;

  const find = (id) => game.people?.().find((p) => p.id === id && !p.vanish);
  const sceneOf = (person) => scenes.find((s) => s.a === person?.id || s.b === person?.id);
  const free = ({ body, anim }) => Boolean(body.ground) && !body.sit && !body.swim && !body.gear && !body.sliding && !(body.climb && !body.aisle) && !(anim.asleep > 0.5);
  const close = (a, b) => Math.abs(a.body.x - b.body.x) <= REACH && Math.abs(a.body.y - b.body.y) < 26;
  const send = (s) => game.share?.(NAME, s);

  // Proposer à quelqu'un, ou au plus proche.
  function propose(kind, target) {
    const me = game.me?.();
    if (!me || !KINDS[kind]) return;
    if (sceneOf(me)) return stop();
    if (!free(me)) return game.flash?.("Pose-toi d'abord les pieds par terre.");
    if (kind === "dos" && game.deep?.()) return game.flash?.("Pas la place de porter quelqu'un ici.");
    target ||= game.people().filter((p) => p !== me && !p.isMe && !p.vanish && close(me, p)).sort((p, q) => Math.abs(p.body.x - me.body.x) - Math.abs(q.body.x - me.body.x))[0];
    if (!target) return game.flash?.("Personne à côté de toi.");
    if (!close(me, target)) return game.flash?.(`${target.name || "Il"} est trop loin.`);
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
    }
  }

  // La question, avec ses deux boutons.
  function demand(from, k) {
    card?.remove();
    const box = card = document.createElement("div");
    box.className = "monde-demande";
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-label", `${from.name} ${KINDS[k].ask}`);
    const text = document.createElement("p");
    const who = document.createElement("b");
    who.textContent = from.name || "Quelqu'un";
    text.append(`${KINDS[k].icon} `, who, ` ${KINDS[k].ask}.`);
    const close = () => { clearTimeout(timer); box.remove(); if (card === box) card = null; };
    const button = (label, st) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.className = st;
      b.addEventListener("click", () => { close(); b.blur(); send({ st, to: from.id }); if (st === "ok") receive(game.me().id, { st, to: from.id }); });
      return b;
    };
    box.append(text, button(k === "dos" ? "Monter" : "Oui", "ok"), button("Non merci", "non"));
    const timer = setTimeout(close, WAIT);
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
      // On freine à temps : l'élan des deux compte.
      return Math.abs(dx) - (Math.abs(body.vx) + Math.abs(other.body.vx)) * 0.13 > KINDS[scene.k].gap + 6 ? (dx > 0 ? KEY.right : KEY.left) : 0;
    }
    if (scene.k === "dos") {
      if (scene.a === me.id) return k & ~KEY.down;
      if (fresh & (KEY.jump | KEY.down)) { mute = k & (KEY.jump | KEY.down); stop(); }
      return 0;
    }
    if (age > COME + 500 && fresh & (KEY.left | KEY.right | KEY.jump)) { stop(); return k; }
    return 0;
  }

  // Après la physique : celui qui est porté suit son porteur, chez tout le monde.
  function hold() {
    if (!scenes.length) return;
    const now = performance.now();
    for (const scene of [...scenes]) {
      const a = find(scene.a), b = find(scene.b);
      const age = now - scene.at;
      if (!a || !b || age > COME + KINDS[scene.k].ms) { end(scene); continue; }
      const apart = Math.hypot(a.body.x - b.body.x, a.body.y - b.body.y);
      if (scene.k !== "dos") { if (age > COME && apart > 130) end(scene); continue; }
      if (a.body.swim || a.body.gear || a.body.sliding || a.body.climb && !a.body.aisle) { end(scene); continue; }
      if (age < COME) continue;
      const up = ease((age - COME) / 350);
      const back = -(a.body.d || 1) * 11 * (a.depthScale || 1), high = Math.min(62, window.WorldArt.topOf(a)) * 0.46 * up * (a.depthScale || 1);
      Object.assign(b.body, {
        x: a.body.x + back, y: a.body.y - high, prevX: a.body.prevX + back, prevY: a.body.prevY - high,
        aisle: Boolean(a.body.aisle), hop: Boolean(a.body.aisle), lane: a.body.hop ? a.body.lane : a.body.y,
        vx: 0, vy: 0, d: a.body.d, sit: true, climb: false, dance: false, ground: PERCH, landed: -9, jumped: -9,
      });
      b.offsetX = a.offsetX; b.offsetY = a.offsetY;
      b.anim.still = Math.min(b.anim.still || 0, 5);
      b.riding = true;
    }
  }
  const PERCH = { duo: true };

  function tick(now) {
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
          p.anim.mimic = { duo: true, dir: side, lid: 0.96 * on, grin: on, gx: side, gy: 0.1, focus: 1 };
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
    const dx = side * ((Math.abs(other.body.x - person.body.x) - gap) / 2) * on;
    if (scene.k === "calin") {
      const squeeze = Math.sin(age / 260) * 0.5 + 0.5;
      return { dx: dx + side * squeeze * 1.4 * on, dy: 0, rot: side * (0.1 + 0.035 * Math.sin(age / 520)) * on, sx: 1 - 0.05 * squeeze * on, sy: 1 + 0.03 * squeeze * on };
    }
    // L'élan en arrière, le choc, puis le rebond et un petit saut de joie.
    const wind = Math.sin(Math.PI * clamp(age / 380)), hit = Math.sin(Math.PI * clamp((age - 340) / 240)), hop = Math.sin(Math.PI * clamp((age - 540) / 420));
    return { dx: dx + side * (hit * 7 - wind * 4), dy: -hop * 11, rot: side * (hit * 0.16 - wind * 0.1), sx: 1 - hop * 0.04, sy: 1 + hop * 0.07 };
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
          // Les bras, chacun autour de l'autre.
          for (const [p, dir] of [[l, 1], [r, -1]]) {
            const color = furOf(p.look);
            const at = y - (dir > 0 ? 21 : 27) * size;
            ctx.beginPath();
            ctx.moveTo(x - dir * 9 * size, at + 3);
            ctx.quadraticCurveTo(x + dir * 2 * size, at + 7, x + dir * (4 + 10 * on) * size, at - 1);
            ctx.globalAlpha = on;
            ctx.lineWidth = 9.4 * size; ctx.strokeStyle = "#1f1226"; ctx.stroke();
            ctx.lineWidth = 6 * size; ctx.strokeStyle = color; ctx.stroke();
          }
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

  // Un autre lieu : plus rien en cours.
  function reset() { scenes = []; asks.clear(); card?.remove(); card = null; }

  window.WorldDuos = { NAME, KINDS, build: (config) => { game = config; }, propose, stop, receive, keys, hold, tick, move, front, reset, busy: (person) => Boolean(sceneOf(person)) };
})();
