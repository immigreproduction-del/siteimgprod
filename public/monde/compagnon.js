/* Kafmonde — le petit compagnon : un animal choisi dans Apparence, qui suit partout. Il repasse exactement là où son maître est
   passé (il saute, monte et descend aux mêmes endroits), s'assoit quand on s'arrête, se couche et dort avec nous, sautille
   quand on danse. Chaque appareil le fait marcher tout seul : seul son nom part en ligne (l'objet « compagnon » du lieu),
   en arrivant, en en changeant, et quand quelqu'un arrive. */
(() => {
  "use strict";

  const NAME = "compagnon", KEY = "monde-compagnon";
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const GAP = 36;             // la laisse (px de chemin)
  const kit = () => window.WorldPersos.kit;

  // Toujours ajouter à la fin : le numéro part en ligne et reste sur le compte.
  const LIST = [
    { label: "Aucun compagnon", short: "Aucun" },
    { label: "Chaton", short: "Chaton", body: "#f2a65a", belly: "#fff1dc", mark: "#c9742c", ear: "chat", tail: "chat" },
    { label: "Chiot", short: "Chiot", body: "#c98d5b", belly: "#fff3e2", mark: "#7a4a2a", ear: "chien", tail: "chien", snout: 1 },
    { label: "Renardeau", short: "Renard", body: "#e8692c", belly: "#fff6ea", mark: "#3a2230", ear: "renard", tail: "renard", snout: 1, socks: "#3a2230" },
    { label: "Lapin", short: "Lapin", body: "#e9e4ee", belly: "#ffffff", mark: "#f5a8c0", ear: "lapin", tail: "pompon", hop: true },
    { label: "Poussin", short: "Poussin", bird: true, body: "#ffd84a", belly: "#fff0a8", mark: "#ff9a3c", hop: true },
    { label: "Petit loup", short: "Loup", body: "#7f8ea8", belly: "#eef2f8", mark: "#4c5870", ear: "renard", tail: "renard", snout: 1 },
    { label: "Chat noir", short: "Chat noir", body: "#3a3548", belly: "#4d4760", mark: "#241f30", ear: "chat", tail: "chat", eye: "#ffe14d" },
  ];

  // ---------- Le dessin ----------
  // Tourné vers la droite, les pattes en (0, 0), une trentaine de pixels de haut.
  // st : { t, run (0 à 1), phase, sit, sleep, blink, air }
  function draw(ctx, kind, st) {
    const spec = LIST[kind];
    if (!spec?.body) return;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    if (spec.bird) bird(ctx, spec, st); else beast(ctx, spec, st);
    ctx.restore();
  }

  function face(ctx, spec, st, x, y, r) {
    const { edge, spot, oval, tint } = kit();
    const shut = st.sleep > 0.5 || st.blink;
    for (const [ex, k] of [[x + r * 0.02, 0.92], [x + r * 0.66, 0.8]]) {
      const ey = y + r * 0.08;
      if (shut) {
        ctx.beginPath(); ctx.arc(ex, ey - 0.4, 1.7 * k, 0.2, Math.PI - 0.2);
        ctx.lineWidth = 1.2; ctx.strokeStyle = "#1f1226"; ctx.stroke();
      } else {
        if (spec.eye) { spot(ctx, ex, ey, 2.1 * k, 2.5, spec.eye); spot(ctx, ex + 0.2, ey, 0.9, 2.1, "#1f1226"); }
        else spot(ctx, ex, ey, 1.75 * k, 2.35, "#1f1226");
        spot(ctx, ex - 0.45, ey - 0.9, 0.75, 0.75, "#ffffff");
      }
    }
    // Les joues.
    spot(ctx, x - r * 0.28, y + r * 0.46, 1.8, 1.1, "rgba(255, 110, 140, .4)");
    const nx = x + r * (spec.snout ? 0.86 : 0.44), ny = y + r * 0.42;
    if (spec.snout) { oval(ctx, x + r * 0.62, y + r * 0.52, r * 0.42, r * 0.3); ctx.fillStyle = spec.belly; ctx.fill(); }
    oval(ctx, nx, ny, spec.snout ? 1.7 : 1.15, spec.snout ? 1.3 : 0.9);
    ctx.fillStyle = spec.snout || spec.eye ? "#2a1a2a" : "#e8738f"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(nx - 0.2, ny + 1.2); ctx.quadraticCurveTo(nx - 0.8, ny + 2.8, nx - 2.6, ny + 2.1);
    ctx.lineWidth = 0.9; ctx.strokeStyle = tint(spec.body, -0.65); ctx.stroke();
    if (st.run > 0.5 && spec.ear === "chien") { oval(ctx, nx - 1.6, ny + 3.4, 1.3, 2); ctx.fillStyle = "#ff7d9a"; ctx.fill(); edge(ctx, "#ff7d9a", 0.7); }
  }

  function ears(ctx, spec, st, x, y, r, far) {
    const { edge, gloss, tint } = kit();
    const flop = st.sway || 0, col = far ? tint(spec.body, -0.18) : spec.body;
    ctx.save();
    ctx.translate(x + (far ? r * 0.48 : -r * 0.42), y - r * 0.68);
    ctx.rotate((far ? 0.2 : -0.24) + flop * 0.5);
    ctx.beginPath();
    if (spec.ear === "lapin") {
      ctx.rotate(st.sleep > 0.5 ? -1.1 : -0.16 - st.run * 0.4);
      ctx.ellipse(0, -7.4, 2.5, 8.4, 0, 0, TAU);
      ctx.fillStyle = gloss(ctx, col, 0, -7, 8); ctx.fill(); edge(ctx, spec.body, 1.2);
      ctx.beginPath(); ctx.ellipse(0.2, -7, 1.1, 5.6, 0, 0, TAU); ctx.fillStyle = spec.mark; ctx.fill();
    } else if (spec.ear === "chien") {
      ctx.rotate((far ? -0.5 : 0.62) - st.run * 0.35);
      if (!far) ctx.translate(-1.9, 0.2);
      ctx.moveTo(-2.6, 0.6); ctx.quadraticCurveTo(-5.4, 5, -3.4, 9.6); ctx.quadraticCurveTo(0.6, 10.6, 2.4, 1); ctx.closePath();
      ctx.fillStyle = far ? tint(spec.mark, -0.15) : spec.mark; ctx.fill(); edge(ctx, spec.mark, 1.2);
    } else {
      const h = spec.ear === "renard" ? 8.6 : 7;
      ctx.moveTo(-3.7, 2); ctx.quadraticCurveTo(-2.4, -h * 0.7, 0.4, -h); ctx.quadraticCurveTo(3, -h * 0.5, 3.8, 2); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); edge(ctx, spec.body, 1.2);
      ctx.beginPath(); ctx.moveTo(-1.6, 0.9); ctx.quadraticCurveTo(-0.8, -h * 0.4, 0.4, -h * 0.62); ctx.quadraticCurveTo(1.6, -h * 0.3, 2, 0.9); ctx.closePath();
      ctx.fillStyle = spec.ear === "renard" ? spec.mark : "#f59ab0"; ctx.fill();
    }
    ctx.restore();
  }

  function beast(ctx, spec, st) {
    const { edge, gloss, oval, ball, spot, taper, toward, tint } = kit();
    const { t, run, phase, sit, sleep } = st;
    const lie = sleep > 0.5;
    const stride = Math.sin(phase), bob = lie ? 0 : Math.abs(stride) * 1.7 * run;
    const breath = Math.sin(t * (lie ? 1.7 : 3)) * (lie ? 0.05 : 0.02);
    // La queue, derrière.
    const wag = Math.sin(t * (spec.tail === "chien" ? 13 : 2.6)) * (spec.tail === "chien" ? 0.34 : 0.16) + (st.sway || 0) * 0.5;
    const tx = lie ? -10 : sit ? -7 : -9.4, ty = lie ? -4 : sit ? -4.5 : -11 - bob;
    if (spec.tail === "pompon") { oval(ctx, tx - 1.6, ty + 0.4, 3.5, 3.4); ctx.fillStyle = "#ffffff"; ctx.fill(); edge(ctx, spec.body, 1.1); }
    else if (spec.tail === "renard") {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate((lie ? 0.5 : sit ? -0.2 : 0.25) + wag * 0.7);
      const brush = () => { ctx.beginPath(); ctx.moveTo(1, -1.4); ctx.bezierCurveTo(-6, -9, -15, -8.4, -16.4, -2.6); ctx.bezierCurveTo(-13, 3.6, -5, 4, 1, 2); ctx.closePath(); };
      brush();
      ctx.fillStyle = gloss(ctx, spec.body, -7, -2, 9); ctx.fill();
      ctx.save(); ctx.clip(); oval(ctx, -16.6, -3.6, 6.2, 6.4); ctx.fillStyle = spec.belly; ctx.fill(); ctx.restore();
      brush(); edge(ctx, spec.body, 1.2); ctx.restore();
    } else {
      const cat = spec.tail === "chat", pts = [[tx, ty]];
      for (let i = 0; i < 7; i += 1) pts.push(toward(pts[i][0], pts[i][1], (cat && lie ? 2.75 - i * 0.02 : lie ? -1.4 : cat ? -2.35 : -2.2) + i * (cat ? (lie ? 0 : -0.12) : 0.1) + (cat && lie ? 0 : wag * (0.4 + i * 0.16)), cat ? 2.5 : 1.7));
      taper(ctx, pts, 3.3, 2.1, spec.body);
    }
    const sock = spec.socks || spec.belly;
    const leg = (x, swing, far) => {
      const lift = Math.max(0, Math.cos(swing)) * 2.6 * run, fx = x + Math.sin(swing) * 4.4 * run;
      ctx.beginPath(); ctx.moveTo(x, -7 - bob); ctx.lineTo(fx, -1.8 - lift);
      ctx.lineWidth = 5.8; ctx.strokeStyle = tint(spec.body, -0.62); ctx.stroke();
      ctx.lineWidth = 3.6; ctx.strokeStyle = far ? tint(spec.body, -0.22) : spec.body; ctx.stroke();
      oval(ctx, fx + 0.9, -1.6 - lift, 2.7, 1.9); ctx.fillStyle = far ? tint(sock, -0.18) : sock; ctx.fill(); edge(ctx, spec.body, 1);
    };
    if (lie) {
      // En boule : le dos, la tête posée devant.
      ctx.save(); ctx.scale(1, 1 + breath);
      ball(ctx, spec.body, -1.5, -6.4, 11.4, 6.9);
      spot(ctx, 1, -3.4, 7, 2.8, spec.belly);
      ctx.restore();
    } else if (sit) {
      leg(3.6, 0, true);
      ctx.save(); ctx.scale(1, 1 + breath);
      ctx.beginPath(); ctx.moveTo(-8.6, -1.4); ctx.bezierCurveTo(-11, -9, -5, -18, 1.6, -18); ctx.bezierCurveTo(7, -17, 7.4, -8, 5.8, -1.6); ctx.closePath();
      ctx.fillStyle = gloss(ctx, spec.body, -2, -9, 11); ctx.fill(); edge(ctx, spec.body, 1.3);
      oval(ctx, 3.4, -9.4, 2.7, 5.4, -0.1); ctx.fillStyle = spec.belly; ctx.fill();
      ctx.restore();
      oval(ctx, -4.4, -3.6, 4.8, 3.9); ctx.fillStyle = gloss(ctx, spec.body, -4.4, -4, 5); ctx.fill(); edge(ctx, spec.body, 1.1);
      leg(5, 0, false);
      oval(ctx, -1.6, -1.5, 3.2, 1.8); ctx.fillStyle = sock; ctx.fill(); edge(ctx, spec.body, 1);
    } else {
      leg(-5.6, phase + Math.PI, true); leg(5.6, phase, true);
      ctx.save(); ctx.translate(0, -bob); ctx.rotate(st.air ? -0.16 : stride * 0.035 * run);
      ball(ctx, spec.body, -0.6, -10.4, 10.2, 6.3);
      ctx.save(); oval(ctx, -0.6, -10.4, 10.2, 6.3); ctx.clip(); spot(ctx, 1.5, -5.4, 8.4, 3.4, spec.belly);
      // Quelques marques sur le dos (rayures du chat, tache du chien).
      if (spec.ear === "chat") for (const x of [-5.5, -2, 1.5]) spot(ctx, x, -15.6, 1, 3, spec.mark, 0.14);
      if (spec.ear === "chien") spot(ctx, -4.6, -14.4, 4.6, 3.4, spec.mark);
      ctx.restore(); ctx.restore();
      leg(-5, phase, false); leg(6, phase + Math.PI, false);
    }
    // La tête : grosse, avec un léger retard sur le corps.
    const hx = lie ? 8.4 : sit ? 3 : 8.6, hy = lie ? -6 : sit ? -23 : -17.6 - bob * 0.6, r = 7.7;
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(lie ? 0.24 : (sit ? Math.sin(t * 0.9) * 0.07 : stride * 0.04 * run)); ctx.translate(-hx, -hy);
    ears(ctx, spec, st, hx, hy, r, true);
    ball(ctx, spec.body, hx, hy, r * 1.06, r * 0.96, 0, 1.3);
    if (spec.ear === "renard") { ctx.save(); oval(ctx, hx, hy, r * 1.06, r * 0.96); ctx.clip(); spot(ctx, hx + r * 0.5, hy + r * 0.72, r * 0.95, r * 0.62, spec.belly); ctx.restore(); }
    if (spec.ear === "chat") for (const k of [-0.2, 0.12, 0.44]) spot(ctx, hx + r * k, hy - r * 0.68, 0.75, 1.9, spec.mark);
    ears(ctx, spec, st, hx, hy, r, false);
    face(ctx, spec, st, hx, hy, r);
    if (spec.ear === "chat" || spec.ear === "lapin") {
      ctx.beginPath(); for (const k of [-0.6, 1]) { ctx.moveTo(hx - 1, hy + 4 + k * 0.4); ctx.lineTo(hx - 6.6, hy + 3.4 + k * 1.6); }
      ctx.lineWidth = 0.7; ctx.strokeStyle = tint(spec.body, spec.eye ? 0.5 : -0.5); ctx.stroke();
    }
    ctx.restore();
  }

  function bird(ctx, spec, st) {
    const { edge, gloss, oval, ball, spot } = kit();
    const { t, run, phase, sit, sleep } = st;
    const lie = sleep > 0.5, low = lie || sit ? 3.6 : 0;
    const bob = Math.abs(Math.sin(phase)) * 3.6 * run;
    ctx.lineWidth = 1.7; ctx.strokeStyle = "#d9731e";
    if (!low) for (const side of [-1, 1]) {
      const fx = side * 2.6 + Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 3 * run;
      ctx.beginPath(); ctx.moveTo(side * 2.4, -4.6 - bob); ctx.lineTo(fx, -0.6); ctx.lineTo(fx + 2.6, -0.4); ctx.moveTo(fx, -0.6); ctx.lineTo(fx - 1.4, -0.2); ctx.stroke();
    }
    ctx.translate(0, low - bob);
    ctx.scale(1, 1 + Math.sin(t * (lie ? 1.7 : 3.4)) * 0.025);
    ctx.beginPath(); ctx.moveTo(-8.4, -9.6); ctx.lineTo(-13, -13.4); ctx.lineTo(-11.4, -7); ctx.closePath(); ctx.fillStyle = spec.body; ctx.fill(); edge(ctx, spec.body, 1.2);
    ball(ctx, spec.body, 0, -11.6, 9.4, 8.6, 0, 1.3);
    spot(ctx, 2.4, -7.6, 5.4, 3.4, spec.belly);
    // La houppette.
    ctx.beginPath(); for (const a of [-0.5, 0, 0.5]) { ctx.moveTo(0.6, -19.6); ctx.quadraticCurveTo(0.6 + a * 3, -23, 0.6 + a * 6 + (st.sway || 0) * 4, -23.6 + Math.abs(a) * 2); }
    ctx.lineWidth = 1.5; ctx.strokeStyle = "#c98f1c"; ctx.stroke();
    const flap = st.air ? Math.sin(t * 34) * 0.9 : run * Math.sin(phase * 2) * 0.3;
    ctx.save(); ctx.translate(-3, -12.6); ctx.rotate(0.3 - flap);
    oval(ctx, -2.6, 1.4, 4.8, 3, 0.3); ctx.fillStyle = gloss(ctx, "#f5bd2a", -3, 1, 5); ctx.fill(); edge(ctx, spec.body, 1.1); ctx.restore();
    ctx.beginPath(); ctx.moveTo(8, -13.6); ctx.lineTo(13, -11.6); ctx.lineTo(8, -10); ctx.closePath(); ctx.fillStyle = spec.mark; ctx.fill(); edge(ctx, spec.mark, 1);
    if (lie || st.blink) { ctx.beginPath(); ctx.arc(4.6, -14, 1.8, 0.2, Math.PI - 0.2); ctx.lineWidth = 1.3; ctx.strokeStyle = "#1f1226"; ctx.stroke(); }
    else { spot(ctx, 4.6, -13.8, 1.8, 2.3, "#1f1226"); spot(ctx, 4.1, -14.7, 0.75, 0.75, "#ffffff"); }
    spot(ctx, 2.2, -10.8, 1.7, 1, "rgba(255, 110, 100, .45)");
  }

  // ---------- Qui a quoi ----------

  let game = {};
  const kinds = new Map();          // id → numéro ; gardé d'un lieu à l'autre
  const pets = new WeakMap();       // personne → où en est son animal
  let mine = 0;
  try { mine = clamp(Number(localStorage.getItem(KEY)) | 0, 0, LIST.length - 1); } catch {}

  // Une caresse : n'importe qui peut en faire une à n'importe quel compagnon. c : à qui est l'animal.
  let strokeAt = -1e9;
  function stroke(owner, now = performance.now()) {
    if (now - strokeAt < 1300) return;
    strokeAt = now;
    love(owner, now);
    game.share?.(NAME, { p: mine, c: owner.id });
  }
  function love(owner, now) {
    const pet = owner && pets.get(owner);
    if (!pet || now - (pet.loveAt ?? -1e9) < 1200) return;
    pet.loveAt = now;
    game.sound?.("pop", pet.x, 0.5);
  }
  // L'animal sous le doigt (px de carte) ; reach : on vise large sur un petit écran.
  function at(x, y, reach = 20) {
    let best = null;
    for (const person of game.people?.() || []) {
      const pet = pets.get(person);
      if (!pet || !kindOf(person) || pet.alpha < 0.5 || Math.abs(pet.x - x) > reach || y > pet.y + 6 || y < pet.y - 40 * (pet.size || 1)) continue;
      if (!best || Math.abs(pet.x - x) < best.far) best = { person, far: Math.abs(pet.x - x) };
    }
    return best;
  }

  const share = () => game.share?.(NAME, { p: mine });
  let telling = 0;
  // Le redire au lieu (quelqu'un arrive, ou moi) : une fois, un peu plus tard, pas tous en même temps.
  function tell(wait = 400 + Math.random() * 2200) {
    if (!mine) return;
    clearTimeout(telling);
    telling = setTimeout(share, wait);
  }
  function choose(kind) {
    mine = clamp(kind | 0, 0, LIST.length - 1);
    try { localStorage.setItem(KEY, String(mine)); } catch {}
    clearTimeout(telling);
    telling = setTimeout(share, 350);
  }
  function receive(id, s, fresh) {
    if (!id || !Number.isInteger(s?.p) || s.p < 0 || s.p >= LIST.length) return;
    kinds.set(id, s.p);
    if (kinds.size > 300) kinds.delete(kinds.keys().next().value);
    if (fresh && typeof s.c === "string") love(game.people?.().find((p) => p.id === s.c), performance.now());
  }
  const kindOf = (person) => (person.isMe ? mine : kinds.get(person.id) || 0);

  // ---------- La vie ----------

  let place = "";
  function tick(people, dt, now, mapId, map) {
    if (place !== mapId) { place = mapId; for (const p of people) pets.delete(p); }
    for (const person of people) {
      const kind = kindOf(person);
      if (!kind) { pets.delete(person); continue; }
      const { body, anim } = person;
      const x = body.x + (person.offsetX || 0), y = body.y + (person.offsetY || 0) + (person.sink || 0);
      let pet = pets.get(person);
      if (!pet || Math.hypot(pet.x - x, pet.y - y) > 320) {
        const d = body.d || 1;
        const [w0 = 20, w1 = 1260] = map.walls || [];
        const px = clamp(x - d * 30, w0, w1);
        pets.set(person, (pet = { x: px, y, d, trail: [[px, y, true]], phase: 0, run: 0, still: 0, alpha: 0, seen: now, sway: 0 }));
      }
      const away = body.swim || body.gear || body.sliding || person.vanish || person.riding || map.still;
      pet.alpha = clamp(pet.alpha + (away ? -dt * 4 : dt * 3));
      if (away) { pet.lost = true; continue; }
      if (pet.lost && !body.ground) continue;
      if (pet.lost) { pet.lost = false; if (pet.alpha < 0.5) { pet.trail = [[x, y, true]]; pet.x = x; pet.y = y; } }
      // Son chemin : les pas du maître, l'un après l'autre.
      const trail = pet.trail, last = trail[trail.length - 1];
      if (Math.hypot(last[0] - x, last[1] - y) > 3) trail.push([x, y, Boolean(body.ground)]);
      let long = 0;
      for (let i = trail.length - 1; i > 0; i -= 1) long += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
      while (trail.length > 1 && (long > GAP || (!trail[0][2] && body.ground))) {
        long -= Math.hypot(trail[1][0] - trail[0][0], trail[1][1] - trail[0][1]);
        trail.shift();
      }
      if (trail.length > 400) trail.splice(0, 200);
      const [gx, gy, ground] = trail[0];
      const k = 1 - Math.exp(-dt * 13), ox = pet.x;
      pet.x += (gx - pet.x) * k;
      pet.y += (gy - pet.y) * k;
      const speed = Math.abs(pet.x - ox) / Math.max(dt, 0.001);
      if (speed > 14) pet.d = Math.sign(pet.x - ox) || pet.d;
      else if (pet.still > 0.6) pet.d = x >= pet.x ? 1 : -1;
      pet.air = !ground || Math.abs(gy - pet.y) > 7;
      const going = clamp(speed / 130);
      pet.run += (going - pet.run) * Math.min(1, dt * 12);
      pet.phase += dt * (LIST[kind].hop ? 9 : 7) * (0.5 + speed / 95) * (going > 0.05 ? 1 : 0);
      pet.still = going > 0.08 ? 0 : pet.still + dt;
      pet.sway += (clamp(-pet.d * (pet.x - ox) / Math.max(dt, 0.001) / 260, -0.7, 0.7) - pet.sway) * Math.min(1, dt * 7);
      pet.sleep = anim.asleep > 0.6 ? Math.min(1, (pet.sleep || 0) + dt) : 0;
      pet.party = Boolean(body.dance);
      pet.size = 1.16 * (person.depthScale || 1);
      window.WorldPas?.paw(person, pet, now);
    }
  }

  // Derrière les persos ; en 2,5D, app.js les donne un par un, à leur rang (rank).
  const rank = (person) => pets.get(person)?.y ?? person.body.y;
  function back(ctx, people, now) {
    for (const person of people) {
      const pet = pets.get(person), kind = kindOf(person);
      if (!pet || !kind || pet.alpha <= 0.02 || window.WorldArt.offView(ctx, pet.x, pet.y, 50)) continue;
      const joy = (now - (pet.loveAt ?? -1e9)) / 1000, glad = joy < 1.6;
      const hop = glad && !(pet.sleep > 0.5) ? Math.abs(Math.sin(joy * 7)) * 7 * (1 - joy / 1.6) : pet.party ? Math.abs(Math.sin(now / 250)) * 8 : LIST[kind].hop ? Math.abs(Math.sin(pet.phase)) * 5 * pet.run : 0;
      ctx.save();
      ctx.globalAlpha = pet.alpha;
      ctx.translate(pet.x, pet.y);
      ctx.scale(pet.size, pet.size);
      if (!pet.air) { ctx.beginPath(); ctx.ellipse(0, 0.8, 11 - hop * 0.4, 2.6, 0, 0, TAU); ctx.fillStyle = "rgba(10, 6, 24, .26)"; ctx.fill(); }
      ctx.translate(0, -hop);
      ctx.scale(pet.d, 1);
      const t = now / 1000 + (pet.seen % 1000) / 200;
      draw(ctx, kind, { t, run: pet.run, phase: pet.phase, sit: pet.still > 1.2 && !pet.party, sleep: pet.sleep, blink: t % 3.7 < 0.13 || glad && joy > 0.1, air: pet.air, sway: pet.sway });
      ctx.restore();
      if (glad) for (let i = 0; i < 3; i += 1) {
        const u = joy / 1.6 - i * 0.14;
        if (u <= 0 || u >= 0.8) continue;
        ctx.save();
        ctx.globalAlpha = pet.alpha * Math.min(1, u * 8, (0.8 - u) * 4);
        window.WorldArt.heart(ctx, pet.x + (i - 1) * 10 + Math.sin(u * 7 + i) * 3, pet.y - (32 + u * 34) * pet.size, 7 + i % 2 * 3);
        ctx.fillStyle = i % 2 ? "#ff8fb8" : "#ff4f8b"; ctx.fill();
        ctx.lineWidth = 1.6; ctx.strokeStyle = "#1f1226"; ctx.stroke();
        ctx.restore();
      }
      if (pet.sleep >= 1) {
        const u = (t * 0.5) % 1;
        ctx.save();
        ctx.globalAlpha = pet.alpha * Math.min(1, u * 5, (1 - u) * 3);
        ctx.font = `800 ${7 + u * 4}px ${window.WorldArt.FONT}`;
        ctx.lineWidth = 2.4; ctx.strokeStyle = "#1f1226"; ctx.fillStyle = "#f2f6ff";
        const zx = pet.x + pet.d * 12 + Math.sin(u * 5) * 2, zy = pet.y - 14 - u * 15;
        ctx.strokeText("z", zx, zy); ctx.fillText("z", zx, zy);
        ctx.restore();
      }
    }
  }

  // Un bouton par animal, pour l'onglet d'Apparence.
  function picker(box) {
    const buttons = LIST.map((item, kind) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "monde-compagnon";
      button.title = item.label;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 108;
      const c = canvas.getContext("2d");
      if (kind) { c.translate(50, 94); c.scale(2.7, 2.7); draw(c, kind, { t: 0.4, run: 0, phase: 0, sit: true, sleep: 0 }); }
      else { c.lineWidth = 7; c.lineCap = "round"; c.strokeStyle = "rgba(255, 255, 255, .35)"; c.beginPath(); c.arc(54, 54, 26, 0, TAU); c.moveTo(36, 72); c.lineTo(72, 36); c.stroke(); }
      const name = document.createElement("small");
      name.textContent = item.short;
      button.append(canvas, name);
      button.addEventListener("click", () => { choose(kind); mark(); });
      box.append(button);
      return button;
    });
    const mark = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === mine)));
    mark();
  }

  window.WorldCompagnon = { NAME, LIST, build: (config) => { game = config; }, choose, receive, tell, tick, back, rank, at, stroke, draw, picker, mine: () => mine };
})();
