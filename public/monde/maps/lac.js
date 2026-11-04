/* Le Lac gelé — au fond de la vallée, à gauche des Pistes : un lac pris par la glace, une cascade gelée, une cabane de
   pêcheur et, au bout, le panneau « DON'T TRESPASS ». Le décor est une illustration (assets/monde/lac/lac.webp) dont le
   ciel est découpé : le vrai ciel passe derrière, et la nuit une aurore boréale s'y allume.
   La glace (physics.js, surface ice) : on y glisse à pied. On pousse lentement, on garde son élan, on dérape en faisant
   demi-tour, on a du mal à s'arrêter, et un demi-tour lancé trop vite fait tomber sur les fesses. Sur la neige des rives,
   le ponton et la terrasse de la cabane, on marche normalement.
   Le bout du monde : personne ne va au-delà du panneau. Le bord gauche de la carte (walls[0]) est posé juste devant lui :
   physics.js l'impose à chaque pas, à toute hauteur (même au-dessus de l'écran), saut, glisse, rebond et chute compris ;
   ce lieu remet en plus devant le panneau quiconque arriverait derrière (état reçu d'un autre joueur, position gardée).
   Y buter fait « bonk », et lancé trop vite, on tombe à la renverse.
   Ce qui vit : la glace qui brille, les reflets qui bougent (ceux des gens, de la cabane la nuit), les fissures qui
   craquent sous les pas et aux atterrissages (avec leur son), la cascade où la lumière coule, la neige qui tombe, la buée,
   les traces de pas et de glisse qui s'effacent, la fumée de la cheminée, la fenêtre et les lanternes chaudes le soir,
   et la nuit l'aurore (et son reflet sur la glace). Firmin, le pêcheur, est assis à côté du trou ; de temps en temps il
   va se faire un café dans la cabane (sur l'horloge commune, le même pour tous). Il parle quand on vient le voir, et ne
   dit jamais deux fois la même chose avant d'avoir tout dit.
   Ce qui sert (↓, la flèche jaune le dit) : le panneau, la cascade, l'écho au milieu du lac, le trou de pêche (↓ pour
   lancer la ligne, ↓ quand ça mord), Firmin, la glace sous le ponton, le ponton, la lanterne, la porte, la fenêtre, les
   bûches, le réverbère, les rochers et le sapin de la rive. S'asseoir (↓) : les pieux du ponton, les bûches, le banc,
   la poutre du réverbère, la cheminée. Le bord droit ramène aux Pistes. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Physics = window.WorldPhysics;
  const A = window.Appartakaf;
  const Ink = window.Ink;
  const { W, H } = Maps;
  const { KEY, CRASH_T } = Physics;
  const { TAU, clamp } = A;
  const INK = Ink.INK;
  const Art = () => window.WorldArt;
  const img = () => Maps.lac?.img || {};
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const frac = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const mod = (a, n) => ((a % n) + n) % n;
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, x, y, vol);
  const span = (x1, x2, y, extra = {}) => ({ x1, x2, y1: y, y2: y, ...extra });
  const slope = (x1, y1, x2, y2, extra = {}) => ({ x1, y1, x2, y2, ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => slope(points[i][0], points[i][1], x2, y2, extra));

  // Le lieu voisin : les Pistes, par le bord droit.
  const RIGHT_TO = "piste";

  // ---------- Le décor où l'on marche (relevé sur l'illustration, en px de carte) ----------

  // Le bout du monde : le panneau « DON'T TRESPASS » (x 10 → 80). Personne ne va plus à gauche que WALL_X.
  const WALL_X = 94;
  const SIGN = { x1: 10, x2: 80, top: 560, base: 637 };
  const ICE_Y = 618;
  const ICE = span(0, 995, ICE_Y, { solid: true, ice: true });             // la glace : on y glisse
  const SHORE = span(995, W, ICE_Y, { solid: true });                        // la neige de la rive droite
  const DOCK = span(636, 866, 548, { keep: true });                          // le ponton
  const PILES = [652, 703, 757, 804].map((x) => span(x - 10, x + 10, 529, { seat: true }));   // ses pieux
  // La terrasse de la cabane : ↓ n'en fait pas descendre devant ce qui sert (porte, fenêtre, bûches, réverbère).
  const TERRACE = [
    slope(866, 548, 892, 566, { keep: true }),
    span(892, 1012, 566, { keep: true }),
    span(1012, 1040, 566),
    span(1040, 1190, 566, { keep: true }),
    span(1190, W, 566),
  ];
  const LOGS = span(1050, 1122, 528, { seat: true });
  const BENCH = span(1196, 1268, 548, { seat: true });
  const POST_TOP = span(1146, 1206, 442, { seat: true });
  const ROOF = path([[852, 484], [965, 432], [1084, 488]]);
  const CHIMNEY = span(1006, 1040, 424, { seat: true });
  const SNOWY = new Set([SHORE, DOCK, ...TERRACE]);
  const surfaces = [ICE, SHORE, DOCK, ...PILES, ...TERRACE, LOGS, BENCH, POST_TOP, ...ROOF, CHIMNEY];

  // La glace visible (pour la faire briller et y poser les reflets).
  const ICE_POLY = [[60, 551], [1000, 551], [1012, 600], [884, 636], [60, 636]];
  const HOLE = { x: 482, y: 604 };
  const STOOL = { x: 560, y: 589 };
  const DOOR = { x1: 895, x2: 936, y1: 500, y2: 565 };
  const WINDOW = { x1: 951, x2: 1000, y1: 492, y2: 538 };
  const CHIMNEY_TOP = { x: 1022, y: 420 };
  const LANTERN_DOOR = { x: 861, y: 516 };
  const LANTERN_POST = { x: 1193, y: 474 };

  // ---------- Petits outils de dessin ----------

  const sprites = new Map();
  function glowSprite(rgb) {
    if (sprites.has(rgb)) return sprites.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.4, `rgba(${rgb}, .5)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    sprites.set(rgb, canvas);
    return canvas;
  }
  function glow(c, x, y, r, alpha, rgb, sy = 1) {
    if (alpha < 0.01) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glowSprite(rgb), x - r, y - r * sy, r * 2, r * 2 * sy);
    c.globalAlpha = 1;
  }
  const WARM = "255, 186, 96";
  const LAMP = "255, 214, 130";
  const BREATH = "245, 250, 255";
  const ICY = "200, 236, 255";
  function polyPath(c, points) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, x, y, text, t, extra);
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  const above = (person) => person.body.y - topOf(person) - 34;
  const feetY = (person) => person.body.y + (person.offsetY || 0);
  const feetX = (person) => person.body.x + (person.offsetX || 0);
  const onIce = (b) => b.ground === ICE;
  const fallenNow = (b) => b.time - (b.crash ?? -9) < CRASH_T;

  // ---------- Particules (neige soulevée, copeaux de glace, buée, fumée, étoiles) ----------

  const parts = [];
  function puff(x, y, opts = {}) {
    if (parts.length > 600) return;
    parts.push({
      x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -10, life: 0, max: opts.life ?? 2, r: opts.r ?? 4, grow: opts.grow ?? 3,
      kind: opts.kind || "snow", alpha: opts.alpha ?? 0.4, fall: opts.fall ?? 0, floor: opts.floor ?? Infinity,
    });
  }
  function spray(x, y, dir, power, count, kind = "snow") {
    for (let i = 0; i < count; i += 1) {
      puff(x + (Math.random() - 0.5) * 10, y - 2, {
        kind, vx: dir * (40 + Math.random() * 120) * power + (Math.random() - 0.5) * 50, vy: -(50 + Math.random() * 140) * power,
        fall: 700, life: 0.5 + Math.random() * 0.5, r: 1 + Math.random() * 1.6, floor: y + 2,
      });
    }
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      p.life += dt;
      if (p.life > p.max) {
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.fall * dt;
      p.x += p.vx * dt;
      p.y = Math.min(p.floor, p.y + p.vy * dt);
      if (p.kind === "smoke") p.vx -= 6 * dt;
      else if (p.kind !== "snow" && p.kind !== "shard") p.vx *= 1 - 0.8 * dt;
    }
  }
  function drawParts(c, kinds) {
    for (const p of parts) {
      if (!kinds.includes(p.kind)) continue;
      const k = p.life / p.max;
      if (p.kind === "snow" || p.kind === "shard" || p.kind === "star") {
        c.globalAlpha = 0.95 * (1 - k * k);
        c.fillStyle = p.kind === "star" ? "#ffe066" : p.kind === "shard" ? "#d8f2ff" : "#fbfdff";
        c.beginPath();
        if (p.kind === "shard") c.rect(p.x - p.r, p.y - p.r * 0.5, p.r * 2, p.r);
        else c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      if (p.kind === "smoke") {
        c.globalAlpha = 0.32 * Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.05));
        c.fillStyle = "#e8ecf6";
        c.beginPath();
        c.arc(p.x, p.y, p.r * (1 + p.grow * k), 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + p.grow * k);
      glow(c, p.x, p.y, r, p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.25 + 0.05)), BREATH);
    }
    c.globalAlpha = 1;
  }

  // ---------- La buée ----------

  const breathAt = new Map();
  function breathe(id, x, y, d, t, cold) {
    const period = 2.5 + (hash(id) % 10) / 10;
    const next = breathAt.get(id) ?? t + (hash(id) % 17) / 10;
    if (t < next) {
      if (!breathAt.has(id)) breathAt.set(id, next);
      return;
    }
    // Revenu d'une absence (onglet en arrière-plan) : une seule bouffée, pas une rafale.
    breathAt.set(id, Math.max(next, t - period) + period);
    if (y < 0 || y > H) return;
    for (let i = 0; i < 3; i += 1) {
      puff(x + d * (8 + i * 2), y, { kind: "breath", vx: d * (26 + i * 8) + (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 6, life: 1.1 + i * 0.2, r: 2.2 + i * 0.6, grow: 2.4, alpha: (0.45 + 0.2 * cold) * (1 - i * 0.2) });
    }
  }

  // ---------- La neige qui tombe ----------

  // Les flocons tombent sur l'horloge commune (positions calculées, pas simulées) : légers derrière, quelques gros devant.
  const FLAKES = Array.from({ length: 96 }, (_, i) => ({
    x: frac(i * 3.1) * W, y: frac(i * 7.7) * (H + 40), v: 16 + frac(i * 1.3) * 24, sway: 6 + frac(i * 2.9) * 12,
    f: 0.4 + frac(i * 5.3) * 0.8, r: i < 80 ? 0.9 + frac(i * 4.1) * 0.9 : 1.8 + frac(i * 4.1) * 1.1, front: i >= 80,
  }));
  function snowfall(c, t, front) {
    const wind = -6 + Math.sin(t * 0.11) * 9;
    c.fillStyle = "#ffffff";
    for (const f of FLAKES) {
      if (f.front !== front) continue;
      const y = mod(f.y + t * f.v * (front ? 1.5 : 1), H + 40) - 20;
      const x = mod(f.x + t * wind + Math.sin(t * f.f + f.y) * f.sway, W + 20) - 10;
      c.globalAlpha = front ? 0.85 : 0.6;
      c.beginPath();
      c.arc(x, y, f.r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---------- Les traces : pas dans la neige, rayures de glisse sur la glace ----------

  const marks = [];
  const lastMark = new Map();
  function leaveMark(id, x, y, kind, t) {
    const last = lastMark.get(id);
    if (kind === "pas") {
      if (last && last.kind === kind && Math.abs(x - last.x) < 15) return;
      const foot = !(last?.foot);
      lastMark.set(id, { x, y, kind, foot });
      marks.push({ kind, x: x + (foot ? 2 : -2), y: y + (foot ? 1.2 : -0.4), at: t });
    } else {
      if (last && last.kind === kind && Math.hypot(x - last.x, y - last.y) < 7) return;
      lastMark.set(id, { x, y, kind });
      if (last && last.kind === kind && Math.hypot(x - last.x, y - last.y) < 40) marks.push({ kind, x0: last.x, y0: last.y, x, y, at: t, w: kind === "derapage" ? 2.6 : 1 });
    }
    if (marks.length > 700) marks.shift();
  }
  function drawMarks(c, t) {
    c.lineCap = "round";
    for (let i = marks.length - 1; i >= 0; i -= 1) {
      const m = marks[i];
      const age = t - m.at;
      if (age > 60 || age < 0) {
        marks.splice(i, 1);
        continue;
      }
      const a = 1 - smooth(15, 60, age);
      if (m.kind === "pas") {
        c.globalAlpha = 0.5 * a;
        c.fillStyle = "#7d86c4";
        c.beginPath();
        c.ellipse(m.x, m.y, 4.4, 1.5, 0, 0, TAU);
        c.fill();
        continue;
      }
      // Sur la glace : des rayures claires (glisse), plus larges et râpées au dérapage.
      c.globalAlpha = (m.kind === "derapage" ? 0.55 : 0.45) * a;
      c.strokeStyle = "#f2fbff";
      c.lineWidth = m.w;
      for (const o of m.kind === "derapage" ? [0] : [-1.2, 1.6]) {
        c.beginPath();
        c.moveTo(m.x0, m.y0 + o);
        c.lineTo(m.x, m.y + o);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  // ---------- Les fissures ----------

  // Une étoile de fissures aplatie (la glace est vue de biais), qui s'ouvre puis se referme lentement.
  const cracks = [];
  function crack(x, power, t, seed) {
    const branches = [];
    const n = 3 + Math.floor(frac(seed) * 3) + Math.round(power * 2);
    for (let k = 0; k < n; k += 1) {
      let a = (k / n) * TAU + frac(seed + k * 1.7) * 0.8;
      let px = 0;
      let py = 0;
      const pts = [[0, 0]];
      const segs = 2 + Math.floor(frac(seed * 3 + k) * 3);
      for (let s = 0; s < segs; s += 1) {
        const len = (6 + frac(seed + k * 9 + s) * 14) * (0.6 + power);
        a += (frac(seed * 7 + k + s * 3) - 0.5) * 0.9;
        px += Math.cos(a) * len;
        py += Math.sin(a) * len * 0.26;
        pts.push([px, py]);
      }
      branches.push(pts);
    }
    cracks.push({ x, y: ICE_Y + 2 + frac(seed * 5) * 8, at: t, power, branches, life: power > 0.6 ? 40 : 18 });
    if (cracks.length > 60) cracks.shift();
  }
  function drawCracks(c, t) {
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let i = cracks.length - 1; i >= 0; i -= 1) {
      const k = cracks[i];
      const age = t - k.at;
      if (age > k.life || age < 0) {
        cracks.splice(i, 1);
        continue;
      }
      const open = Math.min(1, age / 0.18);
      const a = 1 - smooth(k.life * 0.4, k.life, age);
      c.save();
      c.translate(k.x, k.y);
      for (const [pass, color, width] of [[0, "rgba(40, 70, 140, .55)", 2.2], [1, "rgba(250, 254, 255, .95)", 1]]) {
        c.globalAlpha = a;
        c.strokeStyle = color;
        c.lineWidth = width * (0.7 + k.power * 0.5);
        c.beginPath();
        for (const pts of k.branches) {
          const m = Math.max(1, Math.ceil((pts.length - 1) * open));
          pts.slice(0, m + 1).forEach(([x, y], j) => (j ? c.lineTo(x, y + pass * -0.6) : c.moveTo(x, y + pass * -0.6)));
        }
        c.stroke();
      }
      // L'éclat blanc au moment où ça craque.
      if (age < 0.4) glow(c, 0, 0, 22 + k.power * 30, 0.6 * (1 - age / 0.4), "235, 248, 255", 0.4);
      c.restore();
    }
    c.restore();
    c.globalAlpha = 1;
  }

  // ---------- La glace qui brille, les reflets, la cascade ----------

  const SPARKS = Array.from({ length: 46 }, (_, i) => ({ x: 70 + frac(i * 2.3) * 920, y: 556 + frac(i * 5.9) * 74, ph: frac(i * 8.1) * TAU, f: 0.6 + frac(i * 1.9) * 1.6 }));
  function iceShine(c, t) {
    c.save();
    polyPath(c, ICE_POLY);
    c.clip();
    c.globalCompositeOperation = "lighter";
    // Deux grandes lueurs qui balaient la glace, de biais.
    for (const [period, width, alpha, off] of [[11, 120, 0.16, 0], [17, 60, 0.12, 0.45]]) {
      const k = mod(t / period + off, 1);
      const x = -200 + k * (W + 400);
      const g = c.createLinearGradient(x - width, 0, x + width, 0);
      g.addColorStop(0, "rgba(200, 236, 255, 0)");
      g.addColorStop(0.5, `rgba(220, 244, 255, ${alpha})`);
      g.addColorStop(1, "rgba(200, 236, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - width - 40, 551);
      c.lineTo(x + width - 40, 551);
      c.lineTo(x + width + 40, 636);
      c.lineTo(x - width + 40, 636);
      c.closePath();
      c.fill();
    }
    // Les reflets qui ondulent : de fines lignes claires qui glissent lentement.
    c.strokeStyle = "rgba(230, 246, 255, .22)";
    c.lineWidth = 1.2;
    for (let i = 0; i < 9; i += 1) {
      const y = 560 + i * 8.5;
      const x = mod(frac(i * 4.7) * W + t * (6 + i * 1.5), W + 200) - 100;
      const len = 40 + frac(i * 3.3) * 80;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.7 + i);
      c.beginPath();
      c.moveTo(x, y + Math.sin(t * 1.3 + i) * 0.8);
      c.lineTo(x + len, y + Math.sin(t * 1.3 + i + 1) * 0.8);
      c.stroke();
    }
    c.globalAlpha = 1;
    // Les paillettes qui scintillent.
    for (const s of SPARKS) {
      const v = Math.sin(t * s.f + s.ph);
      if (v < 0.75) continue;
      const a = (v - 0.75) / 0.25;
      const r = 1.5 + a * 2.6;
      c.globalAlpha = a;
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(s.x - r, s.y);
      c.lineTo(s.x, s.y - r * 0.35);
      c.lineTo(s.x + r, s.y);
      c.lineTo(s.x, s.y + r * 0.35);
      c.closePath();
      c.moveTo(s.x, s.y - r);
      c.lineTo(s.x + r * 0.25, s.y);
      c.lineTo(s.x, s.y + r);
      c.lineTo(s.x - r * 0.25, s.y);
      c.closePath();
      c.fill();
    }
    c.restore();
    c.globalAlpha = 1;
  }

  // Le reflet de ceux qui sont sur la glace : renversé, écrasé, pâle, et il ondule un peu.
  function reflections(c, crowd, now, t) {
    const art = Art();
    if (!art) return;
    for (const person of crowd) {
      const b = person.body;
      if (b.swim) continue;
      const x = feetX(person);
      const y = feetY(person);
      if (x < 60 || x > 1000 || y < ICE_Y - 120 || y > ICE_Y + 2) continue;
      if (!onIce(b) && b.ground) continue;
      const lift = ICE_Y - y;
      c.save();
      polyPath(c, ICE_POLY);
      c.clip();
      c.globalAlpha = 0.22 * (1 - lift / 120);
      c.translate(x + Math.sin(t * 2.2 + x * 0.05) * 1.2, ICE_Y + lift * 0.45);
      c.scale(1, -0.45);
      art.drawCharacter(c, person, 0, 0, now);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  // La lumière qui coule dans la cascade gelée.
  const FALLS = [[64, 70, 40, 480], [112, 140, 34, 400], [150, 240, 44, 300], [196, 380, 30, 170]];
  function waterfall(c, t) {
    c.save();
    c.beginPath();
    for (const [x, y, w, h] of FALLS) c.rect(x, y, w, h);
    c.clip();
    c.globalCompositeOperation = "lighter";
    FALLS.forEach(([x, y, w, h], i) => {
      for (let k = 0; k < 2; k += 1) {
        const yy = y + mod(t * (34 + i * 7) + k * h * 0.5 + i * 90, h + 80) - 40;
        const g = c.createLinearGradient(0, yy - 40, 0, yy + 40);
        g.addColorStop(0, "rgba(180, 230, 255, 0)");
        g.addColorStop(0.5, "rgba(210, 244, 255, .2)");
        g.addColorStop(1, "rgba(180, 230, 255, 0)");
        c.fillStyle = g;
        c.fillRect(x + w * 0.15, yy - 40, w * 0.7, 80);
      }
    });
    c.restore();
  }

  // ---------- Firmin, le pêcheur ----------

  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look) {
    const body = Physics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, windLean: 0,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  function pose(n, { vx = 0, d = 0, dt, sit = false, lean = 0 }) {
    const { body, anim } = n.person;
    body.vx = vx;
    body.vy = 0;
    body.ground = body.ground || {};
    body.sit = sit;
    if (d) body.d = d;
    body.time += dt;
    n.person.windLean = lean;
    anim.walk += Math.abs(vx) * dt * 0.052;
    anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(c, n, x, y, now) {
    const art = Art();
    if (!art) return;
    art.drawCharacter(c, n.person, x, y, now);
  }
  const FIRMIN = npc("firmin", "Firmin", { c: 5, e: 0, h: 3, p: persoOf(3) });

  // Sa journée, sur l'horloge commune : assis à pêcher, puis il va se faire un café dans la cabane et revient.
  const CYCLE = 240;
  const BEHIND = 604;                // la profondeur où il marche (derrière ceux qui passent sur la glace)
  const PORCH = { x: 905, y: 566 };
  // La nuit, il dort dans la cabane. On décide par tour entier (au début de chaque tour, sur l'horloge commune) : le
  // tour d'avant la nuit, il rentre faire son café et ne ressort pas ; le tour du réveil, il reste couché, se fait un
  // café et ne sort qu'à la fin. Il ne disparaît donc jamais sous nos yeux.
  const sleeps = (n) => Boolean(window.WorldSky?.asleep?.("firmin", n * CYCLE));
  const ZZZ = { x: 985, y: 486 };
  function firminAt(t) {
    const k = mod(t, CYCLE);
    const n = Math.floor(t / CYCLE);
    const bed = { x: 975, y: 540, d: 1, phase: "dort", k };
    if (sleeps(n)) return bed;
    if (sleeps(n - 1) && k < 171) return bed;
    if (sleeps(n + 1) && k >= 205) return bed;
    return dayAt(k);
  }
  function dayAt(k) {
    const walk = (u, from, to) => ({ x: from + (to - from) * u, y: BEHIND, moving: true, d: Math.sign(to - from) });
    if (k < 150) return { x: STOOL.x, y: STOOL.y, sit: true, d: -1, phase: "peche", k };
    if (k < 153) return { x: STOOL.x + 6, y: BEHIND, d: 1, phase: "debout", k };
    if (k < 167) return { ...walk((k - 153) / 14, STOOL.x + 6, 880), phase: "aller", k };
    if (k < 169) {
      const u = (k - 167) / 2;
      return { x: 880 + (PORCH.x - 880) * u, y: BEHIND + (PORCH.y - BEHIND) * u - Math.sin(u * Math.PI) * 18, moving: true, d: 1, phase: "aller", k };
    }
    if (k < 171) return { x: PORCH.x + 10, y: PORCH.y, d: 1, phase: "entre", k };
    if (k < 205) return { x: 975, y: 540, d: 1, phase: "dedans", k };
    if (k < 207) return { x: PORCH.x + 10, y: PORCH.y, d: -1, phase: "sort", k };
    if (k < 209) {
      const u = (k - 207) / 2;
      return { x: PORCH.x + (880 - PORCH.x) * u, y: PORCH.y + (BEHIND - PORCH.y) * u - Math.sin(u * Math.PI) * 14, moving: true, d: -1, phase: "retour", k };
    }
    if (k < 224) return { ...walk((k - 209) / 15, 880, STOOL.x + 6), phase: "retour", k };
    return { x: STOOL.x + 6, y: BEHIND, d: -1, phase: "assoit", k };
  }
  // Ses prises à lui, à des moments fixes de sa pêche (les mêmes pour tous).
  const FIRMIN_CATCH = [38, 96, 131];
  const FIRMIN_CATCH_KIND = ["truite", "botte", "perche"];

  // Ce qu'il raconte : une conversation qui avance à chaque ↓, sans jamais se répéter avant la fin. Après, de petites
  // phrases, elles aussi dans l'ordre.
  const STORY = [
    "« Chut. Tu fais peur aux poissons. »",
    "« Bon. Ils avaient déjà peur. Firmin. »",
    "« Je pêche ici depuis que le lac est gelé. »",
    "« Il est gelé depuis toujours. Fais le calcul. »",
    "« Le trou, je l'ai creusé à la cuillère. Trois hivers. »",
    "« Tu veux pêcher ? ↓ devant le trou. Et ↓ quand ça mord. »",
    "« Ça mord rarement. Ça boude souvent. »",
    "« Il y a un poisson, là-dessous. Gérard. »",
    "« Je ne l'ai jamais attrapé. Lui ne m'a jamais lâché. »",
    "« Une fois, il a mordu. J'ai tiré. Il a tiré plus fort. »",
    "« J'ai gardé l'hameçon. Pas la fierté. »",
    "« Le panneau, au bout ? Ce n'est pas moi qui l'ai mis. »",
    "« Personne ne sait qui l'a planté. Il était là avant le lac. »",
    "« Tout le monde essaie de passer. Personne ne passe. »",
    "« Derrière, il n'y a rien. J'ai regardé. Enfin… j'ai essayé. »",
    "« La nuit, la glace chante. Elle fait « piou ». Ne réponds pas. »",
    "« Si ça craque sous tes pieds, c'est normal. »",
    "« Si ça craque sous les miens, cours. »",
    "« La cabane, c'est chez moi. Le poêle tire bien. Le café, moins. »",
    "« Je descends à Kafville une fois par an. Trop de bruit. »",
    "« Les skieurs d'en haut passent parfois. Ils glissent mal. Ils tombent bien. »",
    "« Le lac est grand. Moi, je ne vois que le trou. Ça me suffit. »",
    "« L'aurore, la nuit, c'est gratuit. Profites-en, rien d'autre ne l'est. »",
    "« Ma femme pêchait mieux que moi. »",
    "« Elle disait que je parlais trop aux poissons. »",
    "« Elle avait raison. Je leur dis bonjour. Ils ne répondent pas. »",
    "« Un conseil : sur la glace, ne fais pas demi-tour trop vite. »",
    "« Le lac pardonne. Le derrière, moins. »",
    "« Si un jour tu attrapes Gérard, tu le remets. On a un accord. »",
    "« Quel accord ? Il reste. Je reste. C'est tout. »",
    "« Tu reviendras ? Les gens reviennent rarement. Le froid, sûrement. »",
    "« Ou moi. Sûrement aussi. »",
    "« Bon. J'ai assez parlé pour l'hiver. »",
    "« … »",
    "« Tu es toujours là ? Alors pêche. Ça réchauffe. »",
    "« Ici, le silence, c'est la conversation. »",
  ];
  const AFTER = [
    "« Ça ne mord pas. Ça mordra. »",
    "« Écoute. … Tu entends ? Moi non plus. »",
    "« Le café est froid. Comme prévu. »",
    "« Encore toi. Bien. »",
    "« La glace tient. Toi aussi. »",
    "« J'ai vu une étoile filante. J'ai souhaité un poisson. »",
    "« Les jours se ressemblent. C'est pour ça qu'on les aime. »",
    "« Pas de poisson, pas de problème. »",
    "« La sortie, c'est à droite. Jamais à gauche. »",
    "« Il neige. On ne se plaint pas, on regarde. »",
    "« Tu poses beaucoup de questions pour quelqu'un qui ne dit rien. »",
    "« Gérard a bougé. Je le sens dans le fil. »",
  ];
  const CONTEXT = {
    mur: ["« Tu as essayé le panneau, hein. Tout le monde essaie. »", "« J'ai entendu le bonk d'ici. »", "« Le panneau gagne toujours. Il n'a rien d'autre à faire. »", "« Ce panneau a déjà arrêté un ours. Et un skieur. Le même jour. »"],
    chute: ["« Joli. Tu veux un coussin ? »", "« La glace t'a eu. Elle a le temps, elle. »", "« Les fesses d'abord. C'est la technique. »"],
    nuit: ["« Il fait nuit. Regarde en haut, pas moi. »", "« La nuit, Gérard remonte. Je le sais. »"],
    gerard: ["« Tu… tu as eu Gérard ? Remets-le. Doucement. »", "« Gérard ! Tu vas bien, mon vieux ? »"],
    dort: ["« Zzz… Gérard… »", "« … Mmh ? Il fait nuit. Va dormir. »", "« Zzz… la sortie… à droite… »", "« On frappe pas chez les gens à cette heure-là. »", "« … Ronf. »"],
    dedans: ["« Entrez pas, c'est le bazar ! »", "« Je fais chauffer le café. Deux minutes. »", "« Qui c'est ? … Ah. Toi. »", "« La porte est gelée. Moi aussi. J'arrive. »", "« C'est fermé. C'est toujours fermé. »"],
    marche: ["« Pas maintenant, je vais au chaud. »", "« Je reviens. Garde le trou. »", "« Le café n'attend pas. »"],
  };
  // Ce qu'il marmonne tout seul, une phrase par moment, la même chez tout le monde.
  const MUTTER = ["« Mmh. »", "« Allez, Gérard. »", "« Ça ne mord pas. »", "« J'ai les pieds gelés. Normal. »", "« Petit poisson… »", "« Pas aujourd'hui, donc. »", "« Hop ! … Non. Fausse alerte. »", "« Le vent se lève. »", "« Quelqu'un a marché fort, là. »", "« On a le temps. »"];

  // Où j'en suis de sa conversation (gardé d'une visite à l'autre) ; les autres repartent de zéro sur mon écran.
  const TALK_KEY = "kafmonde-lac-firmin";
  const talks = new Map();
  function talkCount(person) {
    if (talks.has(person.id)) return talks.get(person.id);
    let n = 0;
    if (person.isMe) try { n = Number(localStorage.getItem(TALK_KEY)) || 0; } catch {}
    talks.set(person.id, n);
    return n;
  }
  function nextTalk(person) {
    const n = talkCount(person);
    talks.set(person.id, n + 1);
    if (person.isMe) try { localStorage.setItem(TALK_KEY, String(n + 1)); } catch {}
    return n < STORY.length ? STORY[n] : AFTER[(n - STORY.length) % AFTER.length];
  }
  const ctxUsed = new Map();
  function contextLine(kind, person) {
    const key = `${kind}|${person.id}`;
    const n = ctxUsed.get(key) ?? 0;
    ctxUsed.set(key, n + 1);
    return CONTEXT[kind][n % CONTEXT[kind].length];
  }

  // ---------- La pêche ----------

  // ↓ devant le trou : la ligne descend ; un peu plus tard ça mord (le bouchon plonge, « ! ») ; ↓ à ce moment remonte la
  // prise. Trop tard : raté. On s'éloigne : la ligne remonte. Le moment de la touche et la prise dépendent de qui pêche
  // et de combien de fois il a pêché : les mêmes sur tous les écrans.
  const CATCHES = [
    { kind: "truite", line: "Une truite. Elle a froid aussi.", w: 5 },
    { kind: "botte", line: "Une botte. Pointure 44. Gauche.", w: 3 },
    { kind: "perche", line: "Une perche. Elle te regarde mal.", w: 4 },
    { kind: "glacon", line: "Un glaçon en forme de poisson. Presque.", w: 3 },
    { kind: "piece", line: "Une Kafpièce gelée. Le lac paie mal.", w: 2 },
    { kind: "chaussette", line: "Une chaussette. Sans la paire. Évidemment.", w: 3 },
    { kind: "brochet", line: "Un brochet vexé. Il voulait dormir.", w: 3 },
    { kind: "lettre", line: "Une lettre : « Arrête de pêcher. Signé : le lac. »", w: 2 },
    { kind: "rien", line: "Rien. Mais un beau rien.", w: 3 },
    { kind: "gerard", line: "GÉRARD. Le légendaire. Il a l'air déçu.", w: 1 },
  ];
  const CATCH_TOTAL = CATCHES.reduce((s, c) => s + c.w, 0);
  function catchFor(id, n) {
    let r = frac(hash(id) * 0.013 + n * 7.31) * CATCH_TOTAL;
    for (const c of CATCHES) {
      r -= c.w;
      if (r < 0) return c;
    }
    return CATCHES[0];
  }
  const fishing = new Map();         // id → { start, bite, n }
  const casts = new Map();           // id → combien de lancers
  const flying = [];                 // les prises qui sortent du trou : { kind, at, x0, y0, x1, y1 }
  const BITE_WINDOW = 1.4;
  const FISH_LINES = {
    cast: ["La ligne descend.", "Plouf. Discret.", "On attend. C'est ça, la pêche.", "Allez, petit."],
    miss: ["Raté. Le poisson a ri.", "Trop tard. Il a mangé l'appât.", "Il est parti. Avec ta dignité.", "Ça a mordu. Toi, non."],
    away: ["Ligne remontée.", "Bon. Une autre fois."],
    gone: ["Le poisson est reparti pendant que tu regardais ailleurs.", "Ta ligne a gelé. Tu étais où ?"],
  };
  const usedLines = new Map();
  function lineFor(kind, person, table = FISH_LINES) {
    const key = `${kind}|${person.id}`;
    const n = usedLines.get(key) ?? hash(person.id);
    usedLines.set(key, n + 1);
    const list = table[kind];
    return list[n % list.length];
  }
  function startFishing(person, t) {
    const n = casts.get(person.id) ?? 0;
    casts.set(person.id, n + 1);
    const bite = t + 3 + frac(hash(person.id) * 0.007 + n * 3.9) * 5;
    fishing.set(person.id, { start: t, bite, n });
    person.body.d = person.body.x < HOLE.x ? 1 : -1;
    sfx("plop", HOLE.x, HOLE.y, 0.5);
    say(`spot-${person.id}`, person.body.x, above(person), lineFor("cast", person), t, { dur: 1.8 });
  }
  function reel(person, t) {
    const f = fishing.get(person.id);
    fishing.delete(person.id);
    const b = person.body;
    if (t < f.bite) {
      say(`spot-${person.id}`, b.x, above(person), lineFor("away", person), t, { dur: 1.6 });
      return;
    }
    if (t > f.bite + BITE_WINDOW) {
      say(`spot-${person.id}`, b.x, above(person), lineFor("miss", person), t, { dur: 2.2 });
      return;
    }
    const got = catchFor(person.id, f.n);
    flying.push({ kind: got.kind, at: t, x0: HOLE.x, y0: HOLE.y, x1: b.x + (b.d || 1) * 26, y1: b.y - topOf(person) * 0.7 });
    for (let i = 0; i < 10; i += 1) puff(HOLE.x, HOLE.y, { kind: "shard", vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 120, fall: 600, life: 0.7, r: 1.4, floor: HOLE.y + 4 });
    sfx("splash", HOLE.x, HOLE.y, 0.5);
    if (got.kind === "gerard") sfx("jackpot", HOLE.x, HOLE.y, 0.6);
    else if (got.kind === "piece") sfx("coin", HOLE.x, HOLE.y, 0.6);
    say(`spot-${person.id}`, b.x, above(person), got.line, t + 0.5, { dur: 3, big: got.kind === "gerard" });
    if (got.kind === "gerard") {
      firminNotes.set(person.id, { kind: "gerard", at: t });
      say("firmin", FIRMIN.x ?? STOOL.x, (FIRMIN.y ?? STOOL.y) - 90, contextLine("gerard", person), t + 2.2, { dur: 3 });
    }
  }
  function fishingStep(crowd, t, gap) {
    for (const person of crowd) {
      const f = fishing.get(person.id);
      if (!f) continue;
      const b = person.body;
      if (Math.abs(b.x - HOLE.x) > 42 || !onIce(b) || Math.abs(b.vx) > 80) {
        fishing.delete(person.id);
        say(`spot-${person.id}`, b.x, above(person), lineFor("away", person), t, { dur: 1.4 });
        continue;
      }
      // Revenu d'une absence pendant que ça mordait : le poisson n'a pas attendu.
      if (gap > 1 && t > f.bite + BITE_WINDOW) {
        fishing.delete(person.id);
        say(`spot-${person.id}`, b.x, above(person), lineFor("gone", person), t, { dur: 2.6 });
        continue;
      }
      if (!f.bit && t >= f.bite && t < f.bite + BITE_WINDOW) {
        f.bit = true;
        sfx("plop", HOLE.x, HOLE.y, 0.8);
        if (person.isMe) say(`bite-${person.id}`, HOLE.x, HOLE.y - 40, "!", t, { dur: BITE_WINDOW, big: true });
      }
      if (t > f.bite + BITE_WINDOW + 0.2 && !f.missed) {
        f.missed = true;
        sfx("plop", HOLE.x, HOLE.y, 0.3);
        say(`spot-${person.id}`, b.x, above(person), lineFor("miss", person), t, { dur: 2.2 });
        fishing.delete(person.id);
      }
    }
  }
  // La canne de celui qui pêche, le fil et le bouchon dans le trou.
  function drawLines(c, crowd, t) {
    for (const person of crowd) {
      const f = fishing.get(person.id);
      if (!f) continue;
      const x = feetX(person);
      const y = feetY(person);
      const d = HOLE.x >= x ? 1 : -1;
      const handX = x + d * 9;
      const handY = y - 30;
      const tipX = HOLE.x - d * 4;
      const tipY = HOLE.y - 46;
      const biting = t >= f.bite && t < f.bite + BITE_WINDOW;
      const bob = biting ? 3 + Math.sin(t * 30) * 2 : Math.sin(t * 2.4) * 0.8;
      c.save();
      c.lineCap = "round";
      c.strokeStyle = INK;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(handX, handY);
      c.quadraticCurveTo((handX + tipX) / 2, tipY - (biting ? 2 : 8), tipX, tipY + (biting ? 6 : 0));
      c.stroke();
      c.strokeStyle = "#8a5a32";
      c.lineWidth = 1.2;
      c.stroke();
      c.strokeStyle = "rgba(240, 248, 255, .9)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(tipX, tipY + (biting ? 6 : 0));
      c.lineTo(HOLE.x, HOLE.y - 2 + bob);
      c.stroke();
      c.fillStyle = "#e5363a";
      c.beginPath();
      c.arc(HOLE.x, HOLE.y - 3 + bob, 2.6, Math.PI, 0);
      c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(HOLE.x, HOLE.y - 3 + bob, 2.6, 0, Math.PI);
      c.fill();
      c.restore();
      if (biting) glow(c, HOLE.x, HOLE.y, 16, 0.4, ICY, 0.5);
    }
  }

  // Les prises dessinées : une truite, une perche, un brochet, Gérard, une botte, un glaçon, une pièce, une chaussette,
  // une lettre, ou rien (une petite bulle).
  function drawItem(c, kind, x, y, rot = 0, s = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(s, s);
    c.lineWidth = 1.8;
    c.strokeStyle = INK;
    const fish = (body, belly, len, fin) => {
      c.beginPath();
      c.ellipse(0, 0, len, len * 0.38, 0, 0, TAU);
      c.fillStyle = body;
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-len * 0.9, 0);
      c.lineTo(-len * 1.45, -len * 0.4);
      c.lineTo(-len * 1.45, len * 0.4);
      c.closePath();
      c.fillStyle = fin;
      c.fill();
      c.stroke();
      c.fillStyle = belly;
      c.beginPath();
      c.ellipse(0, len * 0.14, len * 0.7, len * 0.14, 0, 0, TAU);
      c.fill();
      c.fillStyle = INK;
      c.beginPath();
      c.arc(len * 0.6, -len * 0.08, 1.4, 0, TAU);
      c.fill();
    };
    switch (kind) {
      case "truite": fish("#7cb3a0", "#f2c3b8", 11, "#5f8f80"); break;
      case "perche": fish("#c4b04a", "#f4ecd0", 10, "#e0703a"); break;
      case "brochet": fish("#6f8a4a", "#dfe6c0", 14, "#4f6a34"); break;
      case "gerard":
        fish("#ffcf3a", "#fff2c4", 15, "#ff9f1c");
        c.fillStyle = INK;
        c.fillRect(4, -9, 10, 2);           // un sourcil : Gérard juge
        break;
      case "botte":
        c.beginPath();
        c.moveTo(-5, -12);
        c.lineTo(4, -12);
        c.lineTo(4, 4);
        c.lineTo(12, 6);
        c.lineTo(12, 11);
        c.lineTo(-5, 11);
        c.closePath();
        c.fillStyle = "#4a3a30";
        c.fill();
        c.stroke();
        break;
      case "glacon":
        c.beginPath();
        c.ellipse(0, 0, 10, 5, 0, 0, TAU);
        c.fillStyle = "rgba(210, 240, 255, .9)";
        c.fill();
        c.stroke();
        break;
      case "piece":
        c.beginPath();
        c.arc(0, 0, 8, 0, TAU);
        c.fillStyle = "#ffd23e";
        c.fill();
        c.stroke();
        c.fillStyle = INK;
        c.font = `800 10px ${Maps.SIGN}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("K", 0, 0.5);
        break;
      case "chaussette":
        c.beginPath();
        c.moveTo(-4, -12);
        c.lineTo(4, -12);
        c.lineTo(4, 3);
        c.quadraticCurveTo(12, 3, 12, 8);
        c.quadraticCurveTo(12, 12, 4, 12);
        c.lineTo(-4, 10);
        c.closePath();
        c.fillStyle = "#e5363a";
        c.fill();
        c.stroke();
        c.fillStyle = "#ffffff";
        c.fillRect(-4, -8, 8, 3);
        break;
      case "lettre":
        c.fillStyle = "#f4ecd8";
        c.fillRect(-10, -7, 20, 14);
        c.strokeRect(-10, -7, 20, 14);
        c.beginPath();
        c.moveTo(-10, -7);
        c.lineTo(0, 1);
        c.lineTo(10, -7);
        c.stroke();
        break;
      default:
        c.beginPath();
        c.arc(0, 0, 5, 0, TAU);
        c.strokeStyle = "rgba(240, 250, 255, .9)";
        c.stroke();
    }
    c.restore();
  }
  function drawFlying(c, t) {
    for (let i = flying.length - 1; i >= 0; i -= 1) {
      const f = flying[i];
      const age = t - f.at;
      if (age > 3.2 || age < 0) {
        flying.splice(i, 1);
        continue;
      }
      const u = Math.min(1, age / 0.6);
      const x = f.x0 + (f.x1 - f.x0) * u;
      const y = f.y0 + (f.y1 - f.y0) * u - Math.sin(u * Math.PI) * 50;
      const wiggle = age > 0.6 ? Math.sin(age * 18) * 0.35 * Math.max(0, 1 - (age - 0.6) / 2) : age * 12;
      c.globalAlpha = Math.min(1, (3.2 - age) * 2);
      drawItem(c, f.kind, x, y, wiggle, f.kind === "gerard" ? 1.7 : 1.3);
      c.globalAlpha = 1;
    }
  }

  // ---------- Ce qu'on fait avec ↓ ----------

  const ICE_SURF = [ICE];
  const SPOTS = [
    { id: "panneau", x1: WALL_X - 1, x2: WALL_X + 30, on: ICE_SURF },
    { id: "cascade", x1: 128, x2: 232, on: ICE_SURF },
    { id: "echo", x1: 262, x2: 432, on: ICE_SURF },
    { id: "trou", x1: 452, x2: 514, on: ICE_SURF },
    { id: "pecheur", x1: 516, x2: 612, on: ICE_SURF, firmin: true },
    { id: "glace", x1: 690, x2: 840, on: ICE_SURF },
    { id: "rochers", x1: 1000, x2: 1112, on: [SHORE] },
    { id: "sapin", x1: 1218, x2: W, on: [SHORE] },
    { id: "ponton", x1: 640, x2: 846, on: [DOCK] },
    { id: "lanterne", x1: 846, x2: 884, on: [DOCK, TERRACE[0]] },
    { id: "porte", x1: 892, x2: 944, on: [TERRACE[1]] },
    { id: "fenetre", x1: 944, x2: 1010, on: [TERRACE[1]] },
    { id: "buches", x1: 1042, x2: 1134, on: [TERRACE[3]] },
    { id: "reverbere", x1: 1134, x2: 1190, on: [TERRACE[3]] },
  ];
  // Firmin assis : on lui parle depuis la glace à côté de son tabouret ; en route : là où il passe.
  function spotFor(body, t) {
    if (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60 || fallenNow(body)) return null;
    const f = firminAt(t);
    if (onIce(body) && (f.phase === "aller" || f.phase === "retour" || f.phase === "debout" || f.phase === "assoit") && f.y === BEHIND && Math.abs(body.x - f.x) < 40) return { id: "pecheur" };
    return SPOTS.find((s) => s.on.includes(body.ground) && body.x >= s.x1 && body.x < s.x2 && (!s.firmin || f.phase === "peche")) || null;
  }

  const LINES = {
    panneau: ["DON'T TRESPASS. Peint à la main. En colère.", "Derrière, c'est la fin de la carte. Pour de vrai.", "Quelqu'un a gravé « j'ai essayé » dans le bois.", "Il est en anglais pour que tu ne discutes pas.", "Le panneau te regarde. Il a gagné."],
    cascade: ["Clinggg. Un glaçon de moins.", "La cascade dort. Ne la réveille pas.", "De l'eau qui a oublié de tomber.", "Elle coule. Très, très lentement."],
    echo: ["OHÉ !", "IL Y A QUELQU'UN ?", "GÉRARD !", "COUCOU !", "J'AI FROID !"],
    glace: ["Toc toc. Elle tient. Pour l'instant.", "Il y a des bulles dedans. Et un regard.", "Épaisse comme ça. Environ.", "Ça a fait crac. C'était toi."],
    rochers: ["Un rocher. Sous la neige, un autre rocher.", "Il est froid. Les rochers, ça ne s'arrange pas.", "Quelqu'un y a écrit « F + G ». Firmin et Gérard ?"],
    sapin: ["Brr ! La neige du sapin.", "Elle était perchée. Elle est dans ton cou.", "Le sapin s'est secoué. Pas toi."],
    ponton: ["Le ponton craque. Il a son âge.", "Ici, en été, on plonge. Il n'y a jamais d'été.", "Une planche bouge. Elle bouge toujours.", "Firmin y a gravé sa taille. Il a rétréci."],
    lanterne: ["Elle se balance. Toi aussi, un peu.", "Une flamme qui a froid.", "Elle éclaire la porte. La porte la remercie."],
    fenetre: ["Ça sent le café brûlé.", "Un poêle, un fauteuil, une photo de poisson.", "La vitre est chaude. Tu restes collé un peu.", "Sur le mur, une carte : « le lac ». Juste le lac."],
    buches: ["Tu prends une bûche. Tu la reposes. Bravo.", "Rangées au cordeau. Firmin a le temps.", "Une araignée dort dedans. Elle aussi a froid."],
    reverbere: ["Il grésille.", "Lampe chaude, mains froides.", "Il éclaire la terrasse. Un peu."],
    porte: ["Toc toc.", "Toc toc toc.", "Toc. … Toc ?"],
  };
  const WALL_LINES = [
    "Le panneau a dit non.", "DON'T. Même en français, c'est non.", "Fin du monde. Merci de faire demi-tour.", "Au-delà, il n'y a rien. Même pas de rien.",
    "Tu as lu le panneau ? Lui, il t'a lu.", "Le bout du monde est très solide.", "Même le vent fait demi-tour ici.", "Interdit d'entrer. Interdit de rêver.",
    "Tu peux pousser. Le panneau a l'habitude.", "Ici s'arrête la carte. Et ta dignité.",
  ];
  const BONK_LINES = ["BONK.", "AÏE. Le monde est dur.", "Le panneau n'a pas bougé. Toi, si.", "J'ai vu des étoiles. Et le panneau."];
  const fx = { tree: [], lamp: -99, post: -99, door: -99, icicles: [], sign: -99, logs: -99, dock: -99 };

  function useSpot(person, spot, t) {
    const b = person.body;
    const key = `spot-${person.id}`;
    const y = above(person);
    switch (spot.id) {
      case "panneau":
        fx.sign = t;
        sfx("thunk", SIGN.x2, SIGN.top + 30, 0.3);
        say(key, b.x, y, lineFor("panneau", person, LINES), t, { dur: 2.6 });
        return;
      case "cascade": {
        const x = clamp(b.x + (Math.random() - 0.5) * 40, 120, 225);
        fx.icicles.push({ x, at: t, from: 360 + Math.random() * 120 });
        say(key, b.x, y, lineFor("cascade", person, LINES), t + 0.5, { dur: 2.2 });
        return;
      }
      case "echo": {
        const word = lineFor("echo", person, LINES);
        sfx("echo", b.x, b.y, 0.7);
        say(key, b.x, y, word, t, { dur: 1.6 });
        const soft = word.replace(/ !|\?/g, "").toLowerCase();
        say("echo-1", 820, 380, `${soft}…`, t + 1.1, { dur: 1.5 });
        say("echo-2", 660, 340, `…${soft.slice(-4)}…`, t + 2.1, { dur: 1.4 });
        say("echo-3", 1000, 360, `…${soft.slice(-2)}`, t + 2.9, { dur: 1.2 });
        return;
      }
      case "trou":
        if (fishing.has(person.id)) reel(person, t);
        else startFishing(person, t);
        return;
      case "pecheur":
        talkToFirmin(person, t);
        return;
      case "glace":
        crack(b.x + b.d * 18, 0.45, t, t * 13.7 + hash(person.id));
        sfx("craque", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("glace", person, LINES), t + 0.3, { dur: 2.2 });
        return;
      case "rochers":
        say(key, b.x, y, lineFor("rochers", person, LINES), t, { dur: 2.4 });
        return;
      case "sapin":
        fx.tree.push({ x: 1246, y: 590, at: t, floor: ICE_Y + 2 });
        sfx("brr", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("sapin", person, LINES), t + 0.4, { dur: 2.2 });
        return;
      case "ponton":
        fx.dock = t;
        sfx("creak", b.x, b.y, 0.6);
        say(key, b.x, y, lineFor("ponton", person, LINES), t + 0.3, { dur: 2.4 });
        return;
      case "lanterne":
        fx.lamp = t;
        sfx("tintement", LANTERN_DOOR.x, LANTERN_DOOR.y, 0.25);
        say(key, b.x, y, lineFor("lanterne", person, LINES), t, { dur: 2.2 });
        return;
      case "porte": {
        fx.door = t;
        sfx("toctoc", 915, 530, 0.7);
        say(key, b.x, y, lineFor("porte", person, LINES), t, { dur: 1.4 });
        const f = firminAt(t);
        const inside = f.phase === "dedans" || f.phase === "dort" || f.phase === "entre" || f.phase === "sort";
        say("firmin", inside ? 975 : f.x, inside ? 470 : f.y - 90, inside ? contextLine(f.phase === "dort" ? "dort" : "dedans", person) : "« C'est vide. Je suis là, moi. »", t + 0.9, { dur: 2.6 });
        return;
      }
      case "fenetre":
        say(key, b.x, y, lineFor("fenetre", person, LINES), t, { dur: 2.6 });
        return;
      case "buches":
        fx.logs = t;
        sfx("thunk", b.x, b.y, 0.5);
        for (let k = 0; k < 10; k += 1) puff(1086 + (Math.random() - 0.5) * 60, 524, { kind: "snow", vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, fall: 700, life: 0.8, r: 1.2 + Math.random(), floor: 566 });
        say(key, b.x, y, lineFor("buches", person, LINES), t + 0.2, { dur: 2.4 });
        return;
      case "reverbere":
        fx.post = t;
        sfx("buzzer", LANTERN_POST.x, LANTERN_POST.y, 0.08);
        say(key, b.x, y, lineFor("reverbere", person, LINES), t, { dur: 2 });
        return;
      default:
    }
  }

  // Ce que dit Firmin à qui vient le voir : d'abord ce qui vient de se passer (une chute, le panneau, la nuit), sinon la
  // suite de la conversation.
  const firminNotes = new Map();       // id → { kind, at } : ce que Firmin a vu de lui
  const nightSaid = new Set();
  function talkToFirmin(person, t) {
    const f = firminAt(t);
    const x = f.x;
    const y = (f.sit ? f.y - 16 : f.y) - 92;
    sfx("hey", x, y, 0.15);
    if (f.phase !== "peche") {
      say("firmin", x, y, contextLine("marche", person), t + 0.3, { dur: 2.4 });
      return;
    }
    const note = firminNotes.get(person.id);
    let line;
    if (note && t - note.at < 30 && note.kind !== "gerard") {
      firminNotes.delete(person.id);
      line = contextLine(note.kind, person);
    } else if (A.night() > 0.6 && !nightSaid.has(person.id)) {
      nightSaid.add(person.id);
      line = contextLine("nuit", person);
    } else line = nextTalk(person);
    say("firmin", x, y, line, t + 0.3, { dur: Math.max(2.4, line.length * 0.07) });
  }

  // ---------- Ce que font les persos ----------

  const seen = new WeakMap();
  const crashes = new Map();
  const walked = new Map();            // id → px parcourus sur la glace depuis la dernière fissure
  const bumps = new Map();             // id → { at, n } : le dernier coup contre le panneau
  const frozenWalk = new WeakMap();
  function uses(t, crowd, dt) {
    for (const person of crowd) {
      const b = person.body;
      const now = { down: Boolean(b.k & KEY.down), landed: b.landed, vx: b.vx, x: b.x };
      const was = seen.get(person);
      seen.set(person, now);

      // Une chute sur la glace : les copeaux giclent, la glace craque, les étoiles tournent, Firmin a vu.
      if (b.crash !== undefined && crashes.get(person.id) !== b.crash) {
        crashes.set(person.id, b.crash);
        {
          spray(b.x, b.y, Math.sign(b.vx) || 1, 1.2, 18, "shard");
          crack(b.x, 0.9, t, b.crash * 31 + hash(person.id));
          for (let i = 0; i < 5; i += 1) puff(b.x, b.y - topOf(person) * 0.4 - 6, { kind: "star", vx: 0, vy: 0, life: CRASH_T, r: 2.2, fall: 0 });
          sfx("splat", b.x, b.y, 0.4);
          sfx("craque", b.x, b.y, 0.7);
          if (!bumps.get(person.id) || t - bumps.get(person.id).at > 1) say(`spot-${person.id}`, b.x, above(person), lineFor("chute", person, FALL), t + 0.3, { dur: 2.4 });
          firminNotes.set(person.id, { kind: "chute", at: t });
        }
      }
      if (!was) continue;

      // Le bout du monde : on bute contre le panneau.
      const atWall = b.x <= WALL_X + 0.5;
      const bump = bumps.get(person.id);
      if (atWall) {
        const hit = Math.min(was.vx, 0);
        const pushing = b.k & KEY.left;
        if ((hit < -40 || pushing) && (!bump || (t - bump.at > 3.5) || (hit < -330 && t - bump.at > 1))) bumpWall(person, t, -hit);
      }

      // Les pas sur la glace : de temps en temps, une petite fissure qui craque.
      if (onIce(b) && !b.sit) {
        const step = Math.abs(b.x - was.x);
        const pushing = Boolean(b.k & (KEY.left | KEY.right));
        if (pushing && step < 30) {
          const total = (walked.get(person.id) || 0) + step;
          const every = 120 + (hash(person.id) % 80);
          if (total > every) {
            walked.set(person.id, 0);
            crack(b.x - (b.d || 1) * 6, 0.15 + Math.random() * 0.2, t, t * 7.3 + b.x);
            if (person.isMe || Math.random() < 0.5) sfx("craque", b.x, b.y, 0.12);
          } else walked.set(person.id, total);
        }
      }
      // Atterrir sur la glace : ça craque d'autant plus qu'on tombe de haut.
      if (now.landed !== was.landed && onIce(b) && Math.abs(b.landSpeed || 0) > 420 && !fallenNow(b)) {
        const power = clamp((Math.abs(b.landSpeed) - 420) / 600, 0.2, 1);
        crack(b.x, power, t, b.landed * 17 + b.x);
        spray(b.x, b.y, 1, power * 0.6, 6, "shard");
        spray(b.x, b.y, -1, power * 0.6, 6, "shard");
        sfx("craque", b.x, b.y, 0.25 + power * 0.5);
      }
      const pressed = now.down && !was.down;
      if (!pressed) continue;
      const spot = spotFor(b, t);
      if (spot) useSpot(person, spot, t);
    }
  }
  const FALL = { chute: ["Aïe.", "Je voulais m'asseoir.", "La glace était plus dure que prévu.", "Personne n'a rien vu.", "Mes fesses ont froid.", "Ça compte comme une figure ?", "Le lac 1, moi 0."] };

  function bumpWall(person, t, speed) {
    const b = person.body;
    const n = bumps.get(person.id)?.n ?? hash(person.id);
    bumps.set(person.id, { at: t, n: n + 1 });
    fx.sign = t;
    const big = speed > 330;
    sfx("thunk", WALL_X, b.y - 30, big ? 0.9 : 0.45);
    if (big) {
      sfx("bounce", WALL_X, b.y - 30, 0.5);
      // Lancé trop vite : à la renverse, et un peu de recul (le perso repart en glissant sur les fesses).
      b.crash = b.time;
      crashes.set(person.id, b.crash);
      b.vx = 90 + Math.min(160, speed * 0.2);
      for (let i = 0; i < 6; i += 1) puff(b.x, b.y - topOf(person) - 4, { kind: "star", vx: 0, vy: 0, life: CRASH_T, r: 2.4, fall: 0 });
      spray(WALL_X - 4, b.y - 40, 1, 0.8, 14, "snow");
      say(`spot-${person.id}`, b.x + 40, above(person), BONK_LINES[n % BONK_LINES.length], t, { dur: 2.4, big: n % BONK_LINES.length === 0 });
    } else {
      spray(WALL_X - 6, SIGN.top + 4, 1, 0.4, 6, "snow");
      say(`spot-${person.id}`, b.x + 40, above(person), WALL_LINES[n % WALL_LINES.length], t, { dur: 2.6 });
    }
    firminNotes.set(person.id, { kind: "mur", at: t });
  }

  // Personne derrière le panneau, quoi qu'il arrive (état reçu d'un autre écran, position gardée…) : la physique
  // l'interdit déjà à chaque pas, ceci couvre ce qui arrive entre deux pas, jusqu'à l'image affichée.
  function keepOutOfTheEnd(crowd) {
    for (const person of crowd) {
      const b = person.body;
      if (b.x < WALL_X) {
        b.x = WALL_X;
        if (b.vx < 0) b.vx = 0;
      }
      if (b.prevX !== undefined && b.prevX < WALL_X) b.prevX = WALL_X;
      if (b.x + (person.offsetX || 0) < WALL_X) person.offsetX = WALL_X - b.x;
    }
  }

  // ---------- La glisse : traces, copeaux, penché, jambes ----------

  const glideState = { speed: 0, braking: false, air: false, gear: null };
  function trails(crowd, t, dt) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.ground || b.sit) continue;
      const x = b.x;
      const y = b.y;
      if (onIce(b)) {
        const pushing = Boolean(b.k & (KEY.left | KEY.right)) && !b.braking;
        if (b.braking && Math.abs(b.vx) > 30) {
          leaveMark(person.id, x, y + 1, "derapage", t);
          if (Math.random() < dt * 30) spray(x + Math.sign(b.vx) * 12, y, Math.sign(b.vx), clamp(Math.abs(b.vx) / 400, 0.3, 1), 2, "shard");
        } else if (!pushing && Math.abs(b.vx) > 50) leaveMark(person.id, x, y + 1, "glisse", t);
        else if (Math.abs(b.vx) > 30) lastMark.delete(person.id);
      } else if (SNOWY.has(b.ground) && Math.abs(b.vx) > 30) leaveMark(person.id, x, y, "pas", t);
    }
    const me = crowd.find((p) => p.isMe)?.body;
    const gliding = me && onIce(me) && !me.sit;
    glideState.speed = gliding ? Math.abs(me.vx) : 0;
    glideState.braking = Boolean(gliding && me.braking);
    glideState.air = Boolean(me && !me.ground);
  }
  // Le penché : on dérape le buste en arrière, on mouline un peu à pleine vitesse, on tombe à la renverse.
  function leanOf(person, t) {
    const b = person.body;
    const since = b.time - (b.crash ?? -9);
    if (since >= 0 && since < CRASH_T && !b.gear) {
      const dir = b.d || 1;
      if (since < 0.3) return -dir * (since / 0.3) * 1.45;
      if (since < CRASH_T - 0.3) return -dir * 1.45;
      return -dir * 1.45 * ((CRASH_T - since) / 0.3);
    }
    if (!onIce(b) || b.sit) return 0;
    if (b.braking) return -Math.sign(b.vx) * 0.2 + Math.sin(t * 22) * 0.04;
    const fast = clamp((Math.abs(b.vx) - 250) / 200, 0, 1);
    return Math.sign(b.vx) * 0.06 * fast + Math.sin(t * 9 + hash(person.id)) * 0.07 * fast;
  }
  // Sur la glace, sans pousser : les jambes s'arrêtent (on glisse, on ne marche pas).
  function freezeLegs(person) {
    const b = person.body;
    const anim = person.anim;
    if (!anim) return;
    const pushing = Boolean(b.k & (KEY.left | KEY.right)) && !b.braking;
    if (onIce(b) && !b.sit && !pushing && Math.abs(b.vx) > 5 && frozenWalk.has(person)) anim.walk = frozenWalk.get(person);
    else frozenWalk.set(person, anim.walk);
  }

  // ---------- Ce qui bouge dans le décor (réactions aux ↓) ----------

  function reactions(c, t) {
    for (let i = fx.tree.length - 1; i >= 0; i -= 1) {
      const f = fx.tree[i];
      if (t - f.at > 1.5) {
        fx.tree.splice(i, 1);
        continue;
      }
      if (!f.burst && t - f.at > 0.05) {
        f.burst = true;
        for (let k = 0; k < 18; k += 1) puff(f.x, f.y, { kind: "snow", vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 100, fall: 800, life: 0.9, r: 1.2 + Math.random() * 1.6, floor: f.floor });
      }
    }
    // Les glaçons de la cascade qui tombent et éclatent sur la glace.
    for (let i = fx.icicles.length - 1; i >= 0; i -= 1) {
      const f = fx.icicles[i];
      const age = t - f.at;
      const fallT = Math.sqrt((2 * (ICE_Y - 6 - f.from)) / 1400);
      if (age > fallT + 0.05) {
        if (!f.done) {
          f.done = true;
          sfx("tintement", f.x, ICE_Y, 0.4);
          for (let k = 0; k < 12; k += 1) puff(f.x, ICE_Y - 4, { kind: "shard", vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 140, fall: 900, life: 0.7, r: 1 + Math.random() * 1.4, floor: ICE_Y + 2 });
          crack(f.x, 0.3, t, f.at * 9);
        }
        fx.icicles.splice(i, 1);
        continue;
      }
      if (age < 0) continue;
      const y = f.from + 0.5 * 1400 * age * age;
      c.save();
      c.translate(f.x, y);
      c.beginPath();
      c.moveTo(-4, -14);
      c.lineTo(4, -14);
      c.lineTo(0, 10);
      c.closePath();
      c.fillStyle = "rgba(220, 245, 255, .95)";
      c.fill();
      c.strokeStyle = "rgba(60, 110, 180, .8)";
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    }
    // La porte s'entrouvre quand on frappe ou quand Firmin passe.
    const f = firminAt(t);
    const doorAge = t - fx.door;
    let open = doorAge >= 0 && doorAge < 2.2 ? Math.sin(Math.min(1, doorAge / 0.3, (2.2 - doorAge) / 0.3) * Math.PI / 2) * 0.5 : 0;
    if (f.phase === "entre" || f.phase === "sort") open = Math.max(open, 0.9);
    if (open > 0.01) {
      c.fillStyle = `rgba(36, 16, 14, ${0.85 * open})`;
      c.fillRect(DOOR.x1 + 2, DOOR.y1 + 6, (DOOR.x2 - DOOR.x1 - 4) * open, DOOR.y2 - DOOR.y1 - 6);
      glow(c, DOOR.x1 + 6 + 14 * open, DOOR.y2 - 26, 30 * open, 0.35 * open, WARM, 1.4);
    }
    // Le ponton tremble un peu.
    const dock = t - fx.dock;
    if (dock >= 0 && dock < 0.8) {
      for (let k = 0; k < 3; k += 1) puff(650 + Math.random() * 210, 548, { kind: "snow", vx: (Math.random() - 0.5) * 30, vy: 10, fall: 500, life: 0.6, r: 1, floor: 610 });
      fx.dock = -99;
    }
  }

  // La fenêtre : le feu du poêle qui danse derrière, la silhouette de Firmin quand il est dedans.
  function cabinWindow(c, t) {
    const f = firminAt(t);
    const flame = 0.5 + 0.25 * Math.sin(t * 7.1) * Math.sin(t * 3.3) + 0.15 * Math.sin(t * 13.7);
    c.save();
    c.beginPath();
    c.rect(WINDOW.x1, WINDOW.y1, WINDOW.x2 - WINDOW.x1, WINDOW.y2 - WINDOW.y1);
    c.clip();
    c.globalCompositeOperation = "lighter";
    glow(c, WINDOW.x1 + 14, WINDOW.y2 - 4, 26, (f.phase === "dort" ? 0.07 : 0.18) * flame, WARM);
    c.globalCompositeOperation = "source-over";
    if (f.phase === "dedans") {
      const k = f.k - 171;
      const x = WINDOW.x1 + 12 + (k < 8 ? k * 3 : k < 22 ? 24 + Math.sin(k) * 2 : 24 - (k - 22) * 1.5);
      c.fillStyle = "rgba(60, 24, 16, .6)";
      c.beginPath();
      c.arc(x, 516 + Math.sin(t * 1.4) * 0.8, 7, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(x, 540, 14, 11, 0, Math.PI, 0);
      c.fill();
      c.beginPath();
      c.arc(x, 511, 6.6, Math.PI, 0);       // son bonnet
      c.fill();
      // La tasse qui fume.
      if (k > 10 && k < 30) {
        c.fillStyle = "rgba(255, 240, 220, .55)";
        c.fillRect(x + 8, 524, 5, 6);
      }
    }
    c.restore();
  }

  // La fumée de la cheminée (plus épaisse quand Firmin fait chauffer le café).
  let smokeAcc = 0;
  function chimney(dt, t) {
    const f = firminAt(t);
    smokeAcc += dt * (f.phase === "dedans" ? 3.2 : f.phase === "dort" ? 0.6 : 1.4);
    while (smokeAcc > 1) {
      smokeAcc -= 1;
      puff(CHIMNEY_TOP.x + (Math.random() - 0.5) * 6, CHIMNEY_TOP.y, { kind: "smoke", vx: -8 - Math.random() * 6, vy: -22 - Math.random() * 10, life: 4 + Math.random() * 2, r: 4, grow: 2.2 });
    }
  }

  // Firmin : assis sur le tabouret avec sa canne, ou en route vers la cabane.
  let ctxRef = null;
  let mutterBeat = -1;
  let catchSeen = -1;
  function firminStep(c, t, dt, now, cold, gap) {
    const f = firminAt(t);
    FIRMIN.x = f.x;
    FIRMIN.y = f.y;
    if (f.phase === "dedans") return null;
    if (f.phase === "dort") {
      // Il ronfle : des « z » sortent de la fenêtre.
      return { x: ZZZ.x, y: WINDOW.y2, draw: () => {
        const c = ctxRef;
        c.save();
        for (let i = 0; i < 3; i += 1) {
          const age = mod(t * 0.45 + i / 3, 1);
          c.globalAlpha = Math.sin(age * Math.PI) * 0.85;
          Ink.signText(c, "z", ZZZ.x + age * 18 + Math.sin(age * 6 + i) * 3, ZZZ.y - age * 34, { size: 12 + age * 9, color: "#fff2c4", seed: 5 + i });
        }
        c.restore();
      } };
    }
    const lean = f.sit ? Math.sin(t * 0.6) * 0.03 : f.phase === "debout" ? -0.06 : 0;
    pose(FIRMIN, { vx: f.moving ? 60 * (f.d || 1) : 0, d: f.d, dt, sit: Boolean(f.sit), lean });
    // Ses prises : le poisson jaillit du trou (seulement en direct, pas en rattrapant une absence).
    if (f.phase === "peche") {
      const n = FIRMIN_CATCH.findIndex((at) => f.k >= at && f.k < at + 3);
      const id = n >= 0 ? Math.floor(t / CYCLE) * 10 + n : -1;
      if (n >= 0 && id !== catchSeen) {
        catchSeen = id;
        if (gap < 0.5 && f.k - FIRMIN_CATCH[n] < 0.5) {
          flying.push({ kind: FIRMIN_CATCH_KIND[n], at: t, x0: HOLE.x, y0: HOLE.y, x1: STOOL.x - 6, y1: STOOL.y - 70 });
          sfx("splash", HOLE.x, HOLE.y, 0.35);
          say("firmin", STOOL.x, STOOL.y - 108, n === 1 ? "« Encore cette botte. »" : n === 0 ? "« Petite. Je la remets. »" : "« Pas Gérard. »", t + 0.8, { dur: 2.4 });
        }
      }
      // Il marmonne, une phrase par moment, la même chez tout le monde.
      const beat = Math.floor(t / 17);
      if (beat !== mutterBeat) {
        mutterBeat = beat;
        if (gap < 0.5 && frac(beat * 1.37) < 0.4) say("firmin", STOOL.x, STOOL.y - 108, MUTTER[beat % MUTTER.length], t, { dur: 2.4 });
      }
    }
    const x = f.x;
    const y = f.y;
    return { x, y, draw: () => {
      if (f.phase === "peche") drawFirminRod(ctxRef, t);
      drawPerson(ctxRef, FIRMIN, x, y, now);
      breathe(FIRMIN.person.id, x + (f.d || -1) * 2, y - (f.sit ? 44 : 52), f.d || -1, t, cold);
    } };
  }
  function drawFirminRod(c, t) {
    const handX = STOOL.x - 12;
    const handY = STOOL.y - 22;
    const tipX = HOLE.x + 14;
    const tipY = HOLE.y - 50 + Math.sin(t * 1.7) * 1.5;
    c.save();
    c.lineCap = "round";
    c.strokeStyle = INK;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(handX, handY);
    c.quadraticCurveTo((handX + tipX) / 2, tipY - 6, tipX, tipY);
    c.stroke();
    c.strokeStyle = "#a06a3a";
    c.lineWidth = 1.2;
    c.stroke();
    c.strokeStyle = "rgba(240, 248, 255, .85)";
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(tipX, tipY);
    c.lineTo(HOLE.x + 8, HOLE.y - 1);
    c.stroke();
    c.restore();
  }

  // ---------- Le décor ----------

  function paintSky() {}
  function paintBack(ctx) {
    const image = img().decor;
    if (!image) {
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(0, 400, W, H - 400);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
  }

  let lastT = null;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const gap = lastT === null ? 0 : Math.abs(t - lastT);
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    lastCrowd = crowd;
    ctxRef = ctx;
    const now = performance.now();
    const cold = A.night();
    // Revenu d'une longue absence : les particules d'avant ne repartent pas en rafale.
    if (gap > 2) parts.length = 0;

    keepOutOfTheEnd(crowd);
    uses(t, crowd, dt);
    fishingStep(crowd, t, gap);
    stepParts(dt);
    chimney(dt, t);
    waterfall(ctx, t);
    iceShine(ctx, t);
    drawCracks(ctx, t);
    trails(crowd, t, dt);
    drawMarks(ctx, t);
    reflections(ctx, crowd, now, t);
    cabinWindow(ctx, t);
    drawParts(ctx, ["smoke"]);
    snowfall(ctx, t, false);
    reactions(ctx, t);

    const firmin = firminStep(ctx, t, dt, now, cold, gap);
    if (firmin) firmin.draw();
    drawLines(ctx, crowd, t);

    for (const person of crowd) {
      person.windLean = leanOf(person, t);
      freezeLegs(person);
      const b = person.body;
      if (b.swim) continue;
      breathe(person.id, feetX(person) + (b.d || 1) * 2, feetY(person) - topOf(person) * 0.52, b.d || 1, t, cold);
    }
    drawParts(ctx, ["snow", "shard"]);
  }

  function animateFront(ctx, t) {
    drawFlying(ctx, t);
    drawParts(ctx, ["breath", "star"]);
    snowfall(ctx, t, true);
  }

  // ---------- Le soir et la nuit ----------

  const LIGHTS = [
    { x: LANTERN_DOOR.x, y: LANTERN_DOOR.y, r: 46, rgb: WARM, key: "lamp" },
    { x: LANTERN_POST.x, y: LANTERN_POST.y, r: 64, rgb: LAMP, key: "post" },
    { x: 975, y: 515, r: 50, rgb: WARM, key: "window" },
  ];
  // L'aurore : trois voiles qui ondulent, derrière les montagnes (peintes « par-dessous » le décor, avant le ciel).
  const RIBBONS = [
    { y: 120, h: 170, hue: [80, 255, 170], speed: 0.13, amp: 46, f: 0.006, alpha: 0.5 },
    { y: 70, h: 140, hue: [120, 220, 255], speed: 0.09, amp: 38, f: 0.0085, alpha: 0.35 },
    { y: 165, h: 120, hue: [190, 120, 255], speed: 0.17, amp: 30, f: 0.011, alpha: 0.3 },
  ];
  // Peinte en petit (1 px de calque = 4 px de carte, colonnes jointives) puis agrandie en lissant : pas de couture.
  const AURORA_K = 4;
  const AURORA_H = 360;
  let auroraCanvas = null;
  const strips = new Map();
  function strip([cr, cg, cb]) {
    const key = `${cr},${cg},${cb}`;
    if (strips.has(key)) return strips.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 64;
    const c = canvas.getContext("2d");
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    g.addColorStop(0.25, `rgba(${cr}, ${cg}, ${cb}, 1)`);
    g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 64);
    strips.set(key, canvas);
    return canvas;
  }
  function aurora(ctx, t, on) {
    if (!auroraCanvas) {
      auroraCanvas = document.createElement("canvas");
      auroraCanvas.width = W / AURORA_K;
      auroraCanvas.height = AURORA_H / AURORA_K;
    }
    const c = auroraCanvas.getContext("2d");
    c.clearRect(0, 0, auroraCanvas.width, auroraCanvas.height);
    for (const r of RIBBONS) {
      const sprite = strip(r.hue);
      for (let i = 0; i < auroraCanvas.width; i += 1) {
        const x = i * AURORA_K;
        const wave = Math.sin(x * r.f + t * r.speed) * r.amp + Math.sin(x * r.f * 2.3 - t * r.speed * 1.7) * r.amp * 0.4;
        const pulse = 0.55 + 0.45 * Math.sin(x * 0.02 + t * 0.6 + r.y) * Math.sin(x * 0.007 - t * 0.25);
        const a = on * r.alpha * Math.max(0, pulse);
        if (a < 0.01) continue;
        c.globalAlpha = a;
        c.drawImage(sprite, i, (r.y + wave) / AURORA_K, 1, r.h / AURORA_K);
      }
    }
    c.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(auroraCanvas, 0, 0, W, AURORA_H);
    ctx.restore();
  }
  function animateLight(ctx, t, sky) {
    const dark = 1 - sky.light;
    const on = smooth(0.15, 0.6, dark);
    if (on > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      LIGHTS.forEach((l, i) => {
        let buzz = 1;
        if (l.key === "post" && t - fx.post < 0.8) buzz = Math.sin(t * 60) > 0 ? 0.3 : 1;
        if (l.key === "lamp" && t - fx.lamp < 1.5) buzz = 0.7 + 0.3 * Math.sin(t * 25);
        const flicker = 0.9 + 0.1 * Math.sin(t * (6 + i) + i * 3) * Math.sin(t * 2.3 + i);
        glow(ctx, l.x, l.y, l.r, 0.6 * on * flicker * buzz, l.rgb);
      });
      // Les flaques de lumière sur la neige, et leurs reflets qui tremblent sur la glace.
      glow(ctx, LANTERN_POST.x, 566, 90, 0.3 * on, LAMP, 0.18);
      glow(ctx, 920, 566, 90, 0.3 * on, WARM, 0.2);
      for (const [x, w, rgb] of [[870, 30, WARM], [975, 34, WARM]]) {
        for (let k = 0; k < 5; k += 1) {
          const y = 584 + k * 9;
          const dx = Math.sin(t * 2.1 + k * 1.3) * 4;
          glow(ctx, x + dx, y, w - k * 3, 0.16 * on * (1 - k / 6), rgb, 0.18);
        }
      }
      ctx.restore();
    }
    const night = smooth(0.45, 0.85, dark);
    if (night > 0.01) {
      aurora(ctx, t, night);
      // L'aurore se reflète sur la glace : quelques lueurs douces qui dérivent lentement.
      ctx.save();
      polyPath(ctx, ICE_POLY);
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 4; k += 1) {
        const x = 160 + mod(k * 260 + t * (4 + k), 900);
        const a = night * 0.14 * (0.6 + 0.4 * Math.sin(t * 0.5 + k * 2));
        glow(ctx, x, 572, 150, a, k % 2 ? "120, 220, 255" : "90, 255, 180", 0.14);
      }
      ctx.restore();
    }
    overlay(ctx, t);
  }

  // Les bulles et la flèche jaune, au-dessus du voile de la nuit.
  function overlay(ctx, t) {
    bubbles.draw(ctx, t);
    const me = lastCrowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b) return;
    const y = feetY(me) - topOf(me) - 26 + Math.sin(t * 6) * 4;
    if (spotFor(b, t)) A.chip(ctx, b.x, y, 1);
  }

  function leave() {
    parts.length = 0;
    marks.length = 0;
    cracks.length = 0;
    flying.length = 0;
    fx.tree.length = 0;
    fx.icicles.length = 0;
    fishing.clear();
    breathAt.clear();
    lastMark.clear();
    for (const person of lastCrowd) person.windLean = 0;
    lastT = null;
  }

  Maps.define({
    id: "lac",
    name: "Le Lac gelé",
    art: { decor: "/assets/monde/lac/lac.webp?v=1" },
    // Le bout du monde à gauche : le panneau. Rien ne passe (physics.js impose walls à chaque pas, à toute hauteur).
    walls: [WALL_X, W - 14],
    spawn: { x: 1236, y: 564, d: -1 },
    surfaces,
    // La neige crisse sous les pas (app.js) ; sur la glace, ce sont les fissures qui craquent.
    steps: (b) => (SNOWY.has(b.ground) ? "snow" : null),
    sky: { colors: ["#4c64b0", "#8aa2dc", "#d6c4ec", "#eedcf2"], bottom: 470 },
    exits: [
      // Les Pistes, par le bord droit (la route du bas).
      { side: "right", to: RIGHT_TO, get spawn() { return Maps[RIGHT_TO]?.fromLac; } },
    ],
    // Où arrive celui qui vient des Pistes : sur la terrasse de la cabane, à droite.
    fromPiste: { x: 1236, y: 564, d: -1 },
    // Ma glisse sur la glace (sound.js : le chuintement, le crissement du dérapage).
    glide: () => glideState,
    paintSky,
    paintBack,
    animate,
    animateFront,
    animateLight,
    leave,
  });
})();
