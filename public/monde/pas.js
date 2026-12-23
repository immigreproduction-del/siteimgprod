/* Kafmonde — ce que les pieds font au sol. Chaque sol a sa matière : la neige éclate en poudre et en mottes, le sable gicle,
   la terre lâche de l'herbe et des miettes, la rue sa poussière, le mouillé une couronne de gouttes, l'or des pièces…
   Trois forces : une foulée, un démarrage (ou un freinage), une chute. Tout est dessiné une fois (nuages, mottes, brins)
   puis posé en images : léger, même à plusieurs. Les empreintes restent un moment par terre.
   app.js appelle step (chaque perso, chaque image), back (derrière eux), front (devant eux), prints (par terre). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const { WALK } = window.WorldPhysics;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let game = { ground: () => "street", lite: () => false, prints: () => true };

  // ---------- Les matières ----------
  // [lumière, milieu, ombre]
  const TONES = {
    snow: ["#ffffff", "#dbe7fa", "#86a3d8"],
    sand: ["#ffe9b8", "#ecc27c", "#b27f42"],
    street: ["#f3ebe2", "#d3c6ba", "#978a86"],
    stone: ["#e2dce8", "#b7adc0", "#776d88"],
    floor: ["#faf1e2", "#dccbb4", "#a8937f"],
    earth: ["#b98356", "#8a5a36", "#54331f"],
    water: ["#ffffff", "#bfe6fa", "#5fa9dc"],
    sewer: ["#f2fff0", "#aee6b4", "#569a78"],
    ice: ["#ffffff", "#cfeeff", "#7fb9e6"],
  };
  const GREENS = [["#a8e36a", "#4f9f3c"], ["#8fd65c", "#3d8a3a"], ["#c4ea7c", "#6aa83e"]];
  const PETALS = [["#ffffff", "#f3c9dd"], ["#ffc4e2", "#ee86bb"], ["#ffe58a", "#eeb23c"]];
  const LIGHTS = ["#ff7ad9", "#7af0ff", "#ffe066", "#b98bff"];

  // ---------- Les images, dessinées une fois ----------
  const kept = new Map();
  function image(key, w, h, draw) {
    let img = kept.get(key);
    if (img) return img;
    img = document.createElement("canvas");
    img.width = w; img.height = h;
    draw(img.getContext("2d"), w, h);
    kept.set(key, img);
    return img;
  }
  // Un hasard toujours pareil pour un même dessin.
  const dice = (seed) => { let n = seed * 7919 + 13; return () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; }; };

  // Un nuage de poudre posé au sol : des bosses fondues ensemble, éclairées d'en haut, qui se trouent en vieillissant.
  const PUFF = 112, FOOT = 92, SHAPES = 3, AGES = 6;
  function cloud(tone, shape, age) {
    return image(`n${tone}${shape}${age}`, PUFF, PUFF, (c) => {
      const [light, mid, dark] = TONES[tone];
      const roll = dice(shape + 1);
      const lumps = Array.from({ length: 9 }, (_, i) => {
        const side = (i - 4) / 4;
        const r = 20 - Math.abs(side) * 9 + roll() * 5;
        return { x: PUFF / 2 + side * 33 + (roll() - 0.5) * 5, y: FOOT - r * 0.72 - (1 - side * side) * roll() * 20, r };
      });
      const blob = (x, y, r, color, hard) => {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color); g.addColorStop(hard, color); g.addColorStop(1, `${color}00`);
        c.fillStyle = g;
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      };
      // Un liseré d'ombre : blanc sur blanc, on le voit quand même.
      for (const l of lumps) blob(l.x, l.y + 0.6, l.r * 1.24, `${dark}`, 0.66);
      for (const l of lumps) blob(l.x, l.y, l.r * 1.12, mid, 0.66);
      c.globalCompositeOperation = "source-atop";
      const under = c.createLinearGradient(0, FOOT - 34, 0, FOOT + 4);
      under.addColorStop(0, `${dark}00`); under.addColorStop(1, `${dark}d0`);
      c.fillStyle = under; c.fillRect(0, 0, PUFF, PUFF);
      // Chaque bosse prend la lumière en haut à gauche.
      for (const l of lumps) blob(l.x - l.r * 0.24, l.y - l.r * 0.34, l.r * 0.74, light, 0.05);
      // Il s'effiloche : des trous partent du bas et du cœur.
      c.globalCompositeOperation = "destination-out";
      const k = age / (AGES - 1);
      if (k > 0) for (const l of lumps) {
        blob(l.x + (roll() - 0.5) * 16, l.y + l.r * (1.5 - k * 0.95), l.r * (0.5 + k * 1.05), "#000000", 0.05);
        if (k > 0.35) blob(l.x + (roll() - 0.5) * 30, l.y - roll() * 10, l.r * (k - 0.35) * 1.5, "#000000", 0);
      }
    });
  }
  // Une motte : un petit caillou irrégulier (neige tassée, terre, pierre, glace).
  const BIT = 32;
  function lump(tone, shape) {
    return image(`m${tone}${shape}`, BIT, BIT, (c) => {
      const [light, mid, dark] = TONES[tone];
      const roll = dice(shape + 40);
      const sharp = tone === "stone" || tone === "ice";
      const n = sharp ? 5 : 8;
      const pts = Array.from({ length: n }, (_, i) => {
        const a = (i + roll() * 0.5) / n * TAU, r = 12 * (sharp ? 0.6 + roll() * 0.42 : 0.78 + roll() * 0.24);
        return [16 + Math.cos(a) * r, 16 + Math.sin(a) * r * 0.86];
      });
      c.beginPath();
      if (sharp) pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      else pts.forEach(([x, y], i) => {
        const [nx, ny] = pts[(i + 1) % n];
        if (!i) c.moveTo((pts[n - 1][0] + x) / 2, (pts[n - 1][1] + y) / 2);
        c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      });
      c.closePath();
      const g = c.createLinearGradient(7, 5, 23, 27);
      g.addColorStop(0, light); g.addColorStop(0.5, mid); g.addColorStop(1, dark);
      c.globalAlpha = tone === "ice" ? 0.85 : 1;
      c.fillStyle = g; c.fill();
      c.clip();
      c.globalAlpha = 0.75; c.fillStyle = light;
      c.beginPath(); c.ellipse(11.5, 10.5, 4.6, 2.8, -0.6, 0, TAU); c.fill();
    });
  }
  // Un brin d'herbe, un pétale : une vraie feuille, avec sa nervure.
  function leaf(kind, i) {
    return image(`f${kind}${i}`, 40, 16, (c) => {
      const [light, dark] = (kind === "petal" ? PETALS : GREENS)[i];
      const g = c.createLinearGradient(2, 0, 38, 0);
      g.addColorStop(0, dark); g.addColorStop(0.55, light); g.addColorStop(1, light);
      c.fillStyle = g;
      c.beginPath();
      if (kind === "petal") { c.moveTo(6, 8); c.bezierCurveTo(12, -2, 32, -1, 33, 8); c.bezierCurveTo(32, 17, 12, 17, 6, 8); }
      else { c.moveTo(2, 9); c.quadraticCurveTo(17, 1, 38, 6); c.quadraticCurveTo(19, 9, 3, 13); c.closePath(); }
      c.fill();
      c.strokeStyle = dark; c.globalAlpha = 0.45; c.lineWidth = 1;
      c.beginPath(); c.moveTo(6, 9); c.quadraticCurveTo(18, 6, 32, 7); c.stroke();
    });
  }
  // Une lueur ronde, pour les paillettes.
  const glow = (color) => image(`g${color}`, 48, 48, (c) => {
    const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, `${color}b0`); g.addColorStop(0.35, `${color}40`); g.addColorStop(1, `${color}00`);
    c.fillStyle = g; c.fillRect(0, 0, 48, 48);
  });

  // ---------- Ce qui vole ----------
  let bits = [];
  let drawnAt = 0;
  const MOST = 420;
  // De quoi poser un effet : où est le sol, sa pente, la taille du perso (la 2,5D rapetisse au fond).
  function spot(person, x) {
    const { body } = person;
    const g = body.ground;
    const slope = g && !g.move && g.x2 > g.x1 && !body.aisle ? clamp((g.y2 - g.y1) / (g.x2 - g.x1), -0.8, 0.8) : 0;
    return { x, y: body.y + (person.offsetY || 0) + (g?.sink || 0) * 0.55, slope, s: person.depthScale || 1 };
  }
  function add(at, now, bit) {
    if (bits.length >= MOST) return;
    const x = at.x + (bit.dx || 0) * at.s;
    const lane = (bit.front ? rnd(1, 4) : rnd(-2.5, 0.5)) * at.s;
    bits.push({
      drag: 0, g: 0, spin: rnd(0, TAU), turn: 0, front: false, alpha: 1, ...bit,
      x, x0: at.x, y0: at.y + lane, slope: at.slope, y: at.y + lane + at.slope * (x - at.x) - (bit.lift || 0) * at.s,
      vx: (bit.vx || 0) * at.s, vy: (bit.vy || 0) * at.s, r: bit.r * at.s, at: now + (bit.wait || 0), rest: 0,
    });
  }
  const few = (n) => Math.max(n >= 1 ? 1 : 0, Math.round(n * (calm?.matches ? 0.35 : game.lite() ? 0.6 : 1) * (bits.length > 220 ? 0.5 : 1)));

  // La poudre au ras du sol : elle file d'un coup sur les côtés, freine, gonfle et s'effiloche. side 0 : des deux côtés.
  function powder(at, now, tone, n, power, { side = 0, alpha = 0.9, size = 1, life = 620, up = 14 } = {}) {
    for (let i = 0, all = few(n); i < all; i += 1) {
      const d = side || (i % 2 ? 1 : -1);
      const far = side ? rnd(0.3, 1) : (Math.floor(i / 2) + rnd(0.35, 1)) / Math.max(1, all / 2);
      add(at, now, {
        type: "cloud", tone, shape: Math.floor(Math.random() * SHAPES), flip: d,
        dx: d * rnd(2, 8), vx: d * (70 + 230 * far) * power, vy: -up * (1.5 - far) * power, drag: 5.4, lift: -1,
        r: (13 - far * 4.5 + rnd(-1, 2)) * size * (0.62 + power * 0.42), life: life * rnd(0.8, 1.15), alpha, front: i % 3 === 2, wait: i * 7,
      });
    }
  }
  // Ce qui est projeté et retombe. angle : ouverture depuis la verticale ; side comme au-dessus.
  function throwUp(at, now, n, power, { side = 0, up = [120, 300], out = [30, 170], front = 0.4, ...bit }) {
    for (let i = 0, all = few(n); i < all; i += 1) {
      const d = side || (i % 2 ? 1 : -1);
      const made = Object.fromEntries(Object.entries(bit).map(([key, v]) => [key, Array.isArray(v) ? rnd(v[0], v[1]) : typeof v === "function" ? v() : v]));
      add(at, now, {
        g: 1000, dx: side ? rnd(-9, 9) : d * rnd(1, 9), lift: 1, vx: d * rnd(out[0], out[1]) * power * (side ? 1.5 : 1), vy: -rnd(up[0] * (side ? 0.55 : 1), up[1]) * (0.45 + power * 0.55),
        turn: rnd(-9, 9), front: Math.random() < front, wait: rnd(0, side ? 70 : 26), ...made,
      });
    }
  }
  const mark = (at, now, bit) => add(at, now, { lift: 0, ...bit });

  // event : step (un pas), run (une foulée), start (le pied pousse), skid (il freine), jump (décollage), land (atterrissage).
  // dir : vers où ça part (0 : partout). power : 0.4 (petit saut) à 1.6 (grande chute).
  const HOW = {
    //      nuages, projections, force
    step: [0, 0.3, 0.42], run: [2, 0.75, 0.74], start: [3, 0.7, 0.72], skid: [3, 0.9, 0.8], jump: [3, 0.6, 0.62], land: [6, 1, 1],
  };
  function burst(at, kind, event, dir, power, now, water = "water") {
    const [puffs, share, force] = HOW[event];
    const p = force * power;
    const landed = event === "land";
    const wide = landed ? clamp(0.55 + power * 0.5, 0.6, 1.4) : 1;
    const n = (count) => count * share * wide;
    const side = dir;
    switch (kind) {
      case "snow":
        powder(at, now, "snow", puffs * wide, p, { side, size: 1.12, alpha: 0.95, life: 760, up: 22 });
        throwUp(at, now, n(13), p, { side, type: "lump", tone: "snow", shape: () => Math.floor(Math.random() * 5), r: [1.5, 3.7], life: [620, 1050], g: 880 });
        throwUp(at, now, n(16), p, { side, type: "dot", color: "#ffffff", edge: "#9db8e4", r: [0.6, 1.3], life: [600, 1200], g: 330, drag: 1.6, up: [110, 260] });
        if (landed && power > 0.7) throwUp(at, now, 4, p, { type: "spark", color: "#ffffff", r: [1.6, 2.6], life: [420, 760], g: 60, drag: 2, up: [60, 150] });
        break;
      case "ice":
        powder(at, now, "ice", landed ? 3 : 0.6, p * 0.8, { side, size: 0.7, alpha: 0.6, life: 420 });
        throwUp(at, now, n(9), p, { side, type: "lump", tone: "ice", shape: () => Math.floor(Math.random() * 5), r: [1.1, 2.7], life: [420, 700], g: 1250, bounce: 0.35 });
        if (landed || event === "skid") throwUp(at, now, 4, p, { side, type: "spark", color: "#e6f6ff", r: [1.6, 3], life: [260, 480], g: 0, drag: 4, up: [30, 110] });
        break;
      case "sand":
        powder(at, now, "sand", puffs * wide * 0.8, p, { side, size: 0.95, alpha: 0.72, life: 680, up: 12 });
        // Une gerbe serrée de grains fins, en éventail.
        throwUp(at, now, n(34), p, { side, type: "dot", color: () => pick(["#f6d08a", "#e2ac5c", "#c98d45", "#ffe6b0"]), edge: "#8a5a2a", r: [0.6, 1.5], life: [420, 760], g: 1150, up: [90, 330], out: [20, 210] });
        break;
      case "grass":
        powder(at, now, "earth", landed ? 4 : event === "step" ? 0 : 1.4, p * 0.85, { side, size: 0.84, alpha: 0.72, life: 520 });
        throwUp(at, now, n(13), p, { side, type: "leaf", kind: "blade", i: () => Math.floor(Math.random() * 3), r: [4.6, 8], life: [700, 1150], g: 620, drag: 1.5, up: [130, 300] });
        throwUp(at, now, n(8), p, { side, type: "lump", tone: "earth", shape: () => Math.floor(Math.random() * 5), r: [1.1, 2.6], life: [520, 850], g: 1200, bounce: 0.25 });
        if (landed && Math.random() < 0.5) throwUp(at, now, 2, p, { type: "leaf", kind: "petal", i: () => Math.floor(Math.random() * 3), r: [3.4, 4.6], life: [1000, 1500], g: 170, drag: 1.8, up: [110, 200], sway: 26 });
        break;
      case "stone":
        powder(at, now, "stone", puffs * wide * 0.7, p * 0.9, { side, size: 0.8, alpha: 0.55, life: 520 });
        throwUp(at, now, n(8), p, { side, type: "lump", tone: "stone", shape: () => Math.floor(Math.random() * 5), r: [1.1, 2.6], life: [560, 850], g: 1350, bounce: 0.42 });
        break;
      case "wet":
        if (landed || event === "skid") mark(at, now, { type: "crown", tone: water, r: 13 + 9 * p, life: 330 + 90 * p, side });
        if (event !== "step" || Math.random() < 0.5) mark(at, now, { type: "ripple", tone: water, r: landed ? 30 * wide : 15, life: landed ? 620 : 420, floor: true });
        if (landed) mark(at, now, { type: "ripple", tone: water, r: 19 * wide, life: 560, wait: 110, floor: true });
        throwUp(at, now, n(17), p, { side, type: "drop", tone: water, r: [0.9, 2.2], life: [460, 760], g: 1050, up: [130, 330] });
        break;
      case "glitter":
        if (landed) for (const wait of [0, 90]) mark(at, now, { type: "ring", color: pick(LIGHTS), r: 40 * wide, life: 460, wait, floor: true });
        if (event !== "step") throwUp(at, now, n(9), p, { side, type: "spark", color: () => pick(LIGHTS), r: [2, 4], life: [420, 820], g: 130, drag: 2.2, up: [80, 230], glow: true });
        break;
      case "gold":
        if (event !== "step") {
          throwUp(at, now, n(8), p, { side, type: "coin", r: [2.4, 3.8], life: [640, 980], g: 1150, bounce: 0.45, up: [150, 330] });
          throwUp(at, now, n(6), p, { side, type: "spark", color: "#fff0a0", r: [1.8, 3.2], life: [360, 700], g: 40, drag: 2.6, glow: true });
        }
        break;
      case "floor":
        // Planches, carrelage, tapis : rien en marchant ; un souffle de poussière en tombant ou en freinant.
        if (landed || event === "skid") powder(at, now, "floor", landed ? 4 * wide : 1, p * 0.85, { side, size: 0.66, alpha: 0.42, life: 430, up: 6 });
        break;
      default:
        powder(at, now, "street", puffs * wide * 0.85, p, { side, size: 0.88, alpha: 0.62, life: 560, up: 10 });
        if (landed || event === "skid") throwUp(at, now, n(6), p, { side, type: "dot", color: () => pick(["#b9aca2", "#8f8480"]), edge: "#5d5358", r: [0.7, 1.4], life: [380, 620], g: 1200, up: [80, 200] });
    }
  }

  // ---------- Suivre chacun ----------
  const seen = new WeakMap();
  const STRIDE = 34, RUN_STRIDE = 52;
  // L'eau de la carte (l'eau verte des égouts n'est pas celle d'une flaque).
  const waterOf = (map) => (map === "egouts" ? "sewer" : "water");
  function step(person, mapId, now) {
    const { body } = person;
    if (person.vanish) return;
    const x = body.x + (person.offsetX || 0);
    // En 2,5D (body.aisle), les pieds sont sur l'allée, sans surface sous eux ; body.hop : il saute.
    const y = body.aisle ? (body.hop ? body.lane : body.y) : 0;
    const grounded = (body.aisle ? !body.hop : Boolean(body.ground) && !body.climb) && !body.swim && !body.sit && !(body.gear && body.ground?.glide) && !body.hover;
    let was = seen.get(person);
    // Il vient d'arriver, ou il a sauté d'un endroit à l'autre : on repart de là.
    if (!was || was.mapId !== mapId || Math.abs(x - was.x) > 160) {
      seen.set(person, { mapId, x, y, hop: body.hop, vx: body.vx, landed: body.landed, jumped: body.jumped, walked: 0, fastAt: -9999, soaked: was?.mapId === mapId ? was.soaked : 0, dripAt: 0, foot: false, swim: body.swim });
      return;
    }
    const water = waterOf(mapId);
    // Sorti de l'eau : il goutte, et laisse des pas mouillés.
    if (body.swim) {
      was.soaked = now + 5200;
      // Il nage en surface : chaque brasse soulève un peu d'eau devant lui.
      if (Math.abs(body.vx) > 55 && now > (was.strokeAt || 0)) {
        was.strokeAt = now + 330;
        const pool = window.WorldMaps?.[mapId]?.waters?.find((w) => x >= w.x1 && x <= w.x2 && body.y - w.y > 0 && body.y - w.y < 40);
        const ahead = Math.sign(body.vx);
        if (pool) {
          was.arm = !was.arm;
          const at = { x: x + ahead * (was.arm ? 25 : 17), y: pool.y, slope: 0, s: person.depthScale || 1 };
          mark(at, now, { type: "crown", tone: water, r: 9, life: 300, side: 0, front: true });
          throwUp(at, now, 5, 0.6, { side: ahead, type: "drop", tone: water, r: [0.9, 1.9], life: [380, 600], g: 900, up: [120, 230], out: [10, 80], front: 1 });
        }
      }
    }
    else if (was.soaked > now && now > was.dripAt) {
      const left = (was.soaked - now) / 5200;
      was.dripAt = now + 60 + (1 - left) * 420;
      const at = spot(person, x);
      add(at, now, { type: "drop", tone: water, dx: rnd(-14, 14), lift: rnd(10, 44), vx: body.vx * 0.3, vy: 10, g: 900, r: rnd(0.9, 1.7), life: 700, front: Math.random() < 0.6 });
    }
    // L'allée raccourcit la profondeur : un pas vers le fond compte plus que ses pixels.
    const speed = body.aisle ? Math.hypot(body.vx, body.vy * 1.8) : Math.abs(body.vx);
    const dir = Math.abs(body.vx) > 20 ? Math.sign(body.vx) : 0;
    if (grounded) {
      const kind = game.ground(person);
      const fresh = body.landed !== was.landed;
      const fall = body.landSpeed || 0;
      if (fresh && fall > 380) {
        const power = clamp(fall / 930, 0.42, 1.6);
        const at = spot(person, x);
        burst(at, kind, "land", 0, power, now, water);
        stamp(person, at, kind, power, now);
        was.walked = 0;
      } else {
        const turned = dir && Math.sign(was.vx) === -dir && Math.abs(was.vx) > 160;
        if (speed > WALK * 1.2) was.fastAt = now;
        // Il pousse pour partir ; lancé puis arrêté net, il freine et tout part devant.
        if ((Math.abs(was.vx) < 40 && speed > 120) || (turned && speed > 40)) burst(spot(person, x - dir * 6), kind, "start", -dir, 0.9, now, water);
        else if (speed < WALK * 0.55 && now - was.fastAt < 260) {
          burst(spot(person, x + (Math.sign(was.vx) || body.d) * 9), kind, "skid", Math.sign(was.vx) || body.d, 0.8, now, water);
          was.fastAt = -9999;
        }
        was.walked += Math.hypot(x - was.x, (y - was.y) * 1.8);
        const s = person.depthScale || 1;
        const running = speed > WALK * 1.2;
        if (speed > 20 && was.walked > (running ? RUN_STRIDE : STRIDE) * Math.max(0.6, s)) {
          was.walked = 0;
          was.foot = !was.foot;
          const at = spot(person, x - dir * (running ? 9 : 5) * s);
          burst(at, kind, running ? "run" : "step", -dir, running ? 1 : 0.8, now, water);
          footprint(at, kind, was, now, running, deep(body));
        }
      }
    }
    // Il décolle : le sol quitté réagit, même s'il n'est déjà plus dessous.
    if (body.jumped !== was.jumped && body.jumped > 0 && !body.swim && !body.climb && !body.sit && !body.gear && body.vy < -300 && was.kind && was.kind !== "floor"
      || body.aisle && body.hop && !was.hop && was.kind && was.kind !== "floor") {
      burst({ ...was.at, x }, was.kind, "jump", 0, 0.85, now, water);
    }
    if (grounded) { was.kind = game.ground(person); was.at = spot(person, x); }
    else if (body.swim || (body.climb && !body.aisle) || body.sit) was.kind = null;
    was.x = x; was.y = y; was.hop = body.hop; was.vx = body.vx; was.landed = body.landed; was.jumped = body.jumped;
    // Le plongeon : la gerbe se dresse au-dessus de l'eau (eau.js fait déjà les vagues et les gouttes).
    if (body.splashed !== was.splashed) {
      if (was.splashed !== undefined && body.splashed > 0 && mapId !== "lac") {
        const p = clamp(0.4 + (body.splashSpeed || 0) / 900, 0.5, 1.5);
        const at = { x, y: body.y - 6 + (person.offsetY || 0), slope: 0, s: person.depthScale || 1 };
        mark(at, now, { type: "crown", tone: water, r: 17 + 13 * p, life: 420 + 130 * p, side: 0, front: true });
        throwUp(at, now, 12 * p, p, { type: "drop", tone: water, r: [1, 2.6], life: [600, 900], g: 980, up: [190, 420], out: [10, 120], front: 1 });
      }
      was.splashed = body.splashed;
    }
  }

  // Le petit compagnon (compagnon.js) : pareil que son maître, à sa taille. pet : { x, y, d, air, run, size }.
  const paws = new WeakMap();
  function paw(owner, pet, now) {
    const was = paws.get(owner);
    const kind = seen.get(owner)?.kind;
    if (!was || !kind || pet.alpha < 0.6 || Math.hypot(pet.x - was.x, pet.y - was.y) > 90) { paws.set(owner, { x: pet.x, y: pet.y, air: pet.air, walked: 0, foot: false }); return; }
    const at = { x: pet.x, y: pet.y, slope: 0, s: 0.5 * pet.size };
    if (was.air && !pet.air) burst(at, kind, "land", 0, 0.6, now);
    else if (!pet.air) {
      was.walked += Math.abs(pet.x - was.x);
      if (was.walked > 17 * pet.size) {
        was.walked = 0;
        was.foot = !was.foot;
        const back = { ...at, x: pet.x - pet.d * 7 * pet.size };
        burst(back, kind, pet.run > 0.85 ? "run" : "step", -pet.d, 0.7, now);
        if (PRINT[kind] && deep(owner.body) && game.prints()) print({ type: kind, x: back.x, y: at.y + (was.foot ? 2.4 : 0.4) * pet.size, w: 2.7 * pet.size, h: 1.2 * pet.size, slope: 0, at: now });
      }
    }
    was.x = pet.x; was.y = pet.y; was.air = pet.air;
  }

  // ---------- Les empreintes ----------
  // Un creux : ombre au fond, bord éclairé. La neige les garde longtemps, le sable moins, l'eau sèche vite.
  const PRINT = {
    snow: { life: 45_000, dark: "#6f8fc6", rim: "#ffffff", alpha: 0.62 },
    sand: { life: 16_000, dark: "#9a6a34", rim: "#ffefc6", alpha: 0.5 },
    wet: { life: 4_200, dark: "#33485e", rim: "#d9f2ff", alpha: 0.3 },
  };
  let marks = [];
  function print(mark) {
    marks.push(mark);
    if (marks.length > 280) marks.shift();
  }
  // Seulement dans ce qui est épais : le sol lui-même, pas la neige d'une branche ou d'un toit.
  const deep = (body) => Boolean(body.ground?.solid || body.ground?.sink || body.aisle);
  function footprint(at, kind, was, now, running, soft) {
    const type = PRINT[kind] ? kind : was.soaked > now ? "wet" : null;
    if (!type || kind === "ice" || !soft || !game.prints()) return;
    print({ type, x: at.x, y: at.y + (was.foot ? 2.6 : 0.2) * at.s, w: (running ? 6.6 : 5.6) * at.s, h: 2 * at.s, slope: at.slope, at: now });
  }
  function stamp(person, at, kind, power, now) {
    if (!PRINT[kind] || kind === "wet" || !deep(person.body) || !game.prints()) return;
    print({ type: kind, x: at.x, y: at.y + 1.5, w: (10 + 4 * power) * at.s, h: (2 + power * 0.8) * at.s, slope: at.slope, at: now });
  }
  function prints(ctx, now) {
    if (!marks.length) return;
    marks = marks.filter((m) => now - m.at < PRINT[m.type].life);
    ctx.save();
    for (const m of marks) {
      const look = PRINT[m.type];
      const left = clamp((look.life - (now - m.at)) / (look.life * 0.3), 0, 1) * look.alpha;
      const tilt = Math.atan(m.slope);
      ctx.globalAlpha = left * 0.55;
      ctx.fillStyle = look.rim;
      ctx.beginPath(); ctx.ellipse(m.x, m.y + m.h * 0.42, m.w * 1.02, m.h, tilt, 0, TAU); ctx.fill();
      ctx.globalAlpha = left;
      ctx.fillStyle = look.dark;
      ctx.beginPath(); ctx.ellipse(m.x, m.y, m.w, m.h, tilt, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Dessiner ----------
  function move(b, dt) {
    if (b.floor || b.type === "crown") return;
    if (b.rest) return;
    b.vy += b.g * dt;
    if (b.drag) { const slow = Math.exp(-b.drag * dt); b.vx *= slow; b.vy *= slow; }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += b.turn * dt;
    if (b.type === "cloud") return;
    const floor = b.y0 + b.slope * (b.x - b.x0);
    if (b.vy > 0 && b.y > floor) {
      b.y = floor;
      if (b.bounce && b.vy > 90) { b.vy *= -b.bounce; b.vx *= 0.6; b.turn *= 0.6; }
      else {
        b.rest = 1; b.turn = 0;
        if (b.type === "drop") { b.type = "ripple"; b.floor = true; b.r *= 3.2; b.life = 260; b.at = drawnAt; b.alpha = 0.7; }
        if (b.type === "leaf") b.spin = Math.atan(b.slope) + (Math.cos(b.spin) < 0 ? Math.PI : 0);
      }
    }
  }
  function ellipse(ctx, x, y, rx, ry, tilt) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, tilt, 0, TAU); }

  // La couronne : une nappe d'eau qui se dresse en pointes, s'ouvre, puis retombe.
  function crown(ctx, b, k) {
    const [light, mid, dark] = TONES[b.tone];
    const rise = Math.sin(Math.PI * Math.min(1, Math.sqrt(k) * 1.02));
    const w = b.r * (0.55 + k * 0.85), h = b.r * 1.15 * rise;
    if (h < 0.5) return;
    const roll = dice(Math.floor(b.spin * 100));
    const g = ctx.createLinearGradient(0, b.y - h, 0, b.y + 2);
    g.addColorStop(0, light); g.addColorStop(0.5, `${mid}c0`); g.addColorStop(1, `${dark}50`);
    ctx.fillStyle = g;
    const teeth = 7;
    ctx.beginPath();
    ctx.moveTo(b.x - w * 0.62, b.y);
    for (let i = 0; i < teeth; i += 1) {
      const u = (i + 0.5) / teeth * 2 - 1;
      if (b.side && Math.sign(u) !== b.side && Math.abs(u) > 0.2) continue;
      const tall = h * (0.5 + 0.35 * Math.abs(u) + roll() * 0.4);
      const tip = b.x + u * w * 1.32, foot = b.x + (u + 1 / teeth) * w * 0.72;
      ctx.quadraticCurveTo(b.x + (u - 0.08) * w * 0.92, b.y - tall * 0.42, tip, b.y - tall);
      ctx.quadraticCurveTo(b.x + (u + 0.1) * w * 0.92, b.y - tall * 0.42, foot, b.y - h * 0.24);
    }
    ctx.lineTo(b.x + w * 0.62, b.y);
    ctx.quadraticCurveTo(b.x, b.y + w * 0.16, b.x - w * 0.62, b.y);
    ctx.fill();
  }

  function paint(ctx, now, front) {
    for (const b of bits) {
      if (b.front !== front || now < b.at) continue;
      const k = clamp((now - b.at) / b.life, 0, 1);
      const fade = clamp((1 - k) / 0.35, 0, 1);
      ctx.globalAlpha = b.alpha * fade;
      switch (b.type) {
        case "cloud": {
          // Il gonfle vite puis lentement ; il s'use par images successives, fondues entre elles.
          const size = b.r * (0.55 + 0.95 * (1 - (1 - k) ** 3)) / 26;
          const age = k * (AGES - 1), i = Math.min(AGES - 1, Math.floor(age)), mix = age - i;
          const w = PUFF * size * b.flip, h = PUFF * size * (0.86 - 0.12 * k), y = b.y - h * (FOOT / PUFF);
          ctx.save();
          ctx.translate(b.x, y);
          ctx.scale(b.flip, 1);
          const alpha = b.alpha * clamp((1 - k) / 0.55, 0, 1);
          ctx.globalAlpha = alpha * (1 - mix * 0.5);
          ctx.drawImage(cloud(b.tone, b.shape, i), -Math.abs(w) / 2, 0, Math.abs(w), h);
          if (i < AGES - 1 && mix > 0.05) { ctx.globalAlpha = alpha * mix * 0.6; ctx.drawImage(cloud(b.tone, b.shape, i + 1), -Math.abs(w) / 2, 0, Math.abs(w), h); }
          ctx.restore();
          break;
        }
        case "lump": case "leaf": {
          const img = b.type === "lump" ? lump(b.tone, b.shape) : leaf(b.kind, b.i);
          const w = b.r * 2.6, h = w * img.height / img.width;
          const x = b.x + (b.sway ? Math.sin((now - b.at) / 160 + b.y0) * b.sway * k : 0);
          ctx.save();
          ctx.translate(x, b.y - (b.rest ? h * 0.25 : h * 0.4));
          ctx.rotate(b.spin);
          // Une feuille qui tourne se voit par la tranche.
          if (b.type === "leaf" && !b.rest) ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(b.spin * 1.7)));
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
          ctx.restore();
          break;
        }
        case "dot":
          ctx.fillStyle = b.edge;
          ctx.beginPath(); ctx.arc(b.x + b.r * 0.22, b.y - b.r * 0.6, b.r * 1.12, 0, TAU); ctx.fill();
          ctx.fillStyle = b.color;
          ctx.beginPath(); ctx.arc(b.x, b.y - b.r * 0.8, b.r, 0, TAU); ctx.fill();
          break;
        case "drop": {
          // La goutte s'étire dans le sens de sa course, avec son reflet.
          const [light, mid, dark] = TONES[b.tone];
          const long = clamp(Math.hypot(b.vx, b.vy) / 260, 0, 1.3);
          const a = Math.atan2(b.vy, b.vx);
          ctx.save();
          ctx.translate(b.x, b.y - b.r);
          ctx.rotate(a);
          ctx.fillStyle = dark; ellipse(ctx, 0, 0.3, b.r * (1.08 + long), b.r * 0.98, 0); ctx.fill();
          ctx.fillStyle = mid; ellipse(ctx, 0, 0, b.r * (0.94 + long), b.r * 0.8, 0); ctx.fill();
          ctx.fillStyle = light; ellipse(ctx, b.r * 0.35, -b.r * 0.22, b.r * 0.42, b.r * 0.28, 0); ctx.fill();
          ctx.restore();
          break;
        }
        case "ripple": {
          const [light, , dark] = TONES[b.tone];
          const r = b.r * (0.25 + 0.75 * (1 - (1 - k) ** 2)), tilt = Math.atan(b.slope);
          ctx.globalAlpha = b.alpha * (1 - k) * 0.75;
          ctx.lineWidth = 0.6 + 1.3 * (1 - k);
          ctx.strokeStyle = dark; ellipse(ctx, b.x, b.y0 + 1, r, r * 0.24, tilt); ctx.stroke();
          ctx.strokeStyle = light; ellipse(ctx, b.x, b.y0, r, r * 0.24, tilt); ctx.stroke();
          break;
        }
        case "crown":
          ctx.globalAlpha = 0.9 * clamp((1 - k) / 0.4, 0, 1);
          crown(ctx, b, k);
          break;
        case "ring": {
          const r = b.r * (0.2 + 0.8 * (1 - (1 - k) ** 3));
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = b.color;
          for (const [w, a] of [[6, 0.25], [2, 0.9]]) { ctx.globalAlpha = a * (1 - k); ctx.lineWidth = w * (1 - k * 0.6); ellipse(ctx, b.x, b.y0, r, r * 0.22, 0); ctx.stroke(); }
          ctx.restore();
          break;
        }
        case "coin": {
          // Une pièce qui tourne : pleine, puis par la tranche.
          const flat = Math.max(0.16, Math.abs(Math.cos(b.spin * 1.4)));
          ctx.fillStyle = "#8a5a10"; ellipse(ctx, b.x, b.y - b.r + 0.7, b.r, b.r * flat + 0.6, 0); ctx.fill();
          ctx.fillStyle = "#ffcf3a"; ellipse(ctx, b.x, b.y - b.r, b.r, b.r * flat, 0); ctx.fill();
          ctx.fillStyle = "#fff3b0"; ellipse(ctx, b.x - b.r * 0.25, b.y - b.r * 1.1, b.r * 0.45, b.r * 0.4 * flat, 0); ctx.fill();
          break;
        }
        case "spark": {
          const s = b.r * (0.65 + 0.35 * Math.sin(now / 34 + b.x0 + b.life)) * (k < 0.15 ? k / 0.15 : 1) * 1.5;
          if (b.glow) ctx.drawImage(glow(b.color), b.x - s * 2.4, b.y - s * 2.4, s * 4.8, s * 4.8);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y - s);
          ctx.quadraticCurveTo(b.x, b.y, b.x + s, b.y); ctx.quadraticCurveTo(b.x, b.y, b.x, b.y + s);
          ctx.quadraticCurveTo(b.x, b.y, b.x - s, b.y); ctx.quadraticCurveTo(b.x, b.y, b.x, b.y - s);
          ctx.fill();
          break;
        }
      }
    }
  }
  // Derrière les persos : c'est ici, une fois par image, que tout avance.
  function back(ctx, now) {
    const dt = clamp((now - drawnAt) / 1000, 0, 0.05);
    drawnAt = now;
    if (!bits.length) return;
    bits = bits.filter((b) => now - b.at < b.life);
    for (const b of bits) if (now >= b.at) move(b, dt);
    ctx.save(); paint(ctx, now, false); ctx.restore();
  }
  function front(ctx, now) {
    if (!bits.length) return;
    ctx.save(); paint(ctx, now, true); ctx.restore();
  }
  // Un atterrissage demandé d'ailleurs, et le petit nuage du verre fini (à la main).
  function land(person, x, now, power = 0.8) { burst(spot(person, x), game.ground(person), "land", 0, power, now, waterOf(game.map?.())); }
  function poof(x, y, now) {
    for (let i = 0; i < 4; i += 1) add({ x, y, slope: 0, s: 1 }, now, { type: "cloud", tone: "floor", shape: i % SHAPES, flip: i % 2 ? 1 : -1, vx: rnd(-46, 46), vy: rnd(-40, -10), drag: 4, r: rnd(5, 8), life: 460, alpha: 0.8, front: true });
  }
  function reset() { bits = []; marks = []; }

  window.WorldPas = { build: (config) => { game = { ...game, ...config }; }, step, paw, back, front, prints, land, poof, reset };
})();
