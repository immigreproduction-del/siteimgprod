/* Le Sommet — la pointe de la plus haute montagne, au-dessus d'une mer de nuages : le bout du monde de ce côté. On y
   arrive par le sentier de crête qui part du haut des Pistes (le bord droit, au premier plan, y ramène).
   Le décor est une illustration (assets/monde/sommet/sommet.webp) dont le ciel est découpé : le vrai ciel passe derrière.
   Le sentier est en 2,5D (physics.js, zone walk auto, follow) : il monte en biais du premier plan, à droite, jusqu'au
   pied de la pointe, au fond à gauche ; ↑ / ↓ le suivent (on glisse le long de ses bords), ← / → vont de côté, et l'on
   rapetisse en s'éloignant. Les sapins et la butte du milieu repassent devant qui est derrière eux (OCCLUDERS).
   Au fond, ↑ saute sur la pointe (upLeap), sauf sous la corniche et devant le cairn, où ↑ s'en sert. La pointe est un
   petit sol vu de côté : le bord est un cul-de-sac (le mur de gauche), le banc se prend d'un saut, et ↓ y sert.
   Ce qui sert (↓ sur la pointe, ↑ au fond du sentier ; la flèche jaune le dit) :
   - la longue-vue (↓) : une vue zoomée du lointain, une par appui (Kafville tout en bas, la plage, la Station,
     l'Oasis, quelqu'un qui fait coucou sur le pic d'en face ; la nuit, la Lune) ;
   - le banc (un saut, puis ↓) : les deux randonneurs saluent qui s'assoit à côté d'eux ;
   - le bord de la corniche (↓) : on se penche, un bloc de neige part dans les nuages ; ↑ dessous : les stalactites ;
   - le cairn (↑ : on y pose une pierre ; trop haut, il s'écroule) et son fanion (↓ : il claque) ;
   - les sapins du sentier : les frôler fait tomber leur neige.
   Ce qui vit, sur l'horloge commune : la mer de nuages qui défile et respire (rose et dorée au coucher du soleil), la
   nuit une aurore boréale et un ciel très étoilé, le vent fort et ses rafales (penché sur la pointe), la neige soufflée
   de la corniche et des crêtes, les traces de pas qui s'effacent, la buée du souffle, un aigle qui tourne au-dessus du
   vide et des choucas qui jouent dans le vent (l'un se pose sur la longue-vue), deux randonneurs assis sur le banc qui
   contemplent et se parlent (une longue conversation, une de jour et une de nuit). Le son : sound.js, ambiance « sommet ». */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Physics = window.WorldPhysics;
  const A = window.Appartakaf;
  const { W, H } = Maps;
  const { KEY } = Physics;
  const { TAU, clamp } = A;
  const Art = () => window.WorldArt;
  const img = () => Maps.sommet?.img || {};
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
  const sky = () => window.WorldSky?.state?.() || { light: 1, warm: 0, sun: { x: 640, y: 200 }, moon: null };

  // Le lieu voisin : le haut des Pistes, par le sentier de crête.
  const BACK_TO = "piste";

  // ---------- Le sentier en profondeur (relevé sur l'illustration, en px de carte) ----------

  const TOP = 285;      // la pointe : le sol du banc et de la longue-vue
  const BACK = 298;     // le fond du sentier, au pied de la pointe
  const FRONT = 570;    // le premier plan, au bord des nuages
  // Les bords du sentier à chaque profondeur [y, gauche, droite] : il monte en biais vers la pointe.
  const EDGES = [
    [298, 340, 552], [320, 345, 568], [345, 395, 590], [370, 440, 610], [395, 480, 640], [420, 520, 660], [433, 540, 662], [435, 545, 860],
    // Au milieu, le sentier passe par-dessus le tas de neige (les traces y montent), pas à travers.
    [445, 600, 960], [455, 690, 1010], [470, 945, 1040], [490, 1000, 1070], [510, 1035, 1130], [530, 1075, 1190],
    [550, 1120, W - 14], [570, 1150, W - 14],
  ];
  function edgesAt(y) {
    if (y <= EDGES[0][0]) return [EDGES[0][1], EDGES[0][2]];
    for (let i = 1; i < EDGES.length; i += 1) {
      const [y1, l1, h1] = EDGES[i];
      if (y <= y1) {
        const [y0, l0, h0] = EDGES[i - 1];
        const k = (y - y0) / (y1 - y0);
        return [l0 + (l1 - l0) * k, h0 + (h1 - h0) * k];
      }
    }
    const last = EDGES[EDGES.length - 1];
    return [last[1], last[2]];
  }
  // La taille selon la profondeur : petit sur la pointe, presque entier au premier plan.
  const scaleAt = (y) => 0.38 + 0.5 * clamp((y - BACK) / (FRONT - BACK), 0, 1);

  // La pointe, vue de côté. Le bord, le cairn et la longue-vue gardent ↓ (keep) ; sous le banc, ↓ redescend.
  // La neige descend un peu vers la corniche : le sol la suit, pour ne pas flotter au-dessus du vide.
  const EDGE = { x1: 340, x2: 352, y1: 294, y2: 291, keep: true };
  const CAIRN_TOP = { x1: 352, x2: 382, y1: 291, y2: TOP, keep: true };
  const UNDER_BENCH = span(382, 488, TOP);
  const SCOPE = span(488, 550, TOP, { keep: true });
  const BENCH = span(392, 466, 268, { seat: true });
  const SUMMIT = [EDGE, CAIRN_TOP, UNDER_BENCH, SCOPE];
  // Le sol du fond du sentier : on y retombe en redescendant de la pointe, et l'on y reprend le sentier.
  const FLOOR = span(340, 556, BACK, { solid: true });

  // Ce qui sert au fond du sentier, avec ↑ (là, ↑ ne fait pas sauter sur la pointe).
  const BACK_SPOTS = [
    { id: "glace", x1: 340, x2: 352 },
    { id: "cairn", x1: 352, x2: 382 },
  ];
  const backSpotAt = (x) => BACK_SPOTS.find((s) => x >= s.x1 && x < s.x2) || null;
  const laneOf = (b) => (b.hop ? b.lane : b.y);
  const atBack = (b) => b.aisle && !b.hop && laneOf(b) <= BACK + 1.5;

  const ZONE = {
    x1: 340, x2: W - 14, y1: BACK, y2: FRONT, walk: true, auto: true, stay: true, follow: true, floor: FLOOR,
    back: BACK, edges: edgesAt,
    leap: () => true,
    // ↑ au fond saute sur la pointe, sauf sous la corniche et devant le cairn : là, ↑ s'en sert.
    upLeap: (x) => !backSpotAt(x),
    scale: scaleAt,
  };

  const surfaces = [...SUMMIT, BENCH, FLOOR];

  // ---------- Le vent ----------

  // Les rafales, les mêmes pour tous (horloge commune) : 0 (accalmie) → 1 (grosse rafale).
  function gust(t) {
    const base = 0.45 + 0.22 * Math.sin(t * 0.23) + 0.14 * Math.sin(t * 0.61 + 1.3) + 0.08 * Math.sin(t * 1.7 + 0.4);
    const burst = Math.max(0, Math.sin(t * 0.097 + 2)) ** 6 * 0.45;
    return clamp(base + burst, 0, 1);
  }
  // Sur la pointe, il pousse vers le vide (à gauche) ; jamais assez pour faire glisser qui ne bouge pas.
  const wind = (x, y, t) => (y < BACK - 2 ? -(25 + 70 * gust(t)) : 0);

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
  const SNOW = "250, 252, 255";
  const BREATH = "245, 250, 255";
  const INK = "#1b1424";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, x, y, text, t, extra);
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  const sizeOf = (person) => person.depthScale || scaleAt(person.body.aisle ? laneOf(person.body) : person.body.y);
  const feetX = (person) => person.body.x + (person.offsetX || 0);
  const feetY = (person) => person.body.y + (person.offsetY || 0);
  const headY = (person) => feetY(person) - topOf(person) * sizeOf(person);

  // ---------- Particules (neige soufflée, buée, glace) ----------

  const parts = [];
  function puff(x, y, opts = {}) {
    if (parts.length > 700) return;
    parts.push({
      x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -10, life: 0, max: opts.life ?? 2, r: opts.r ?? 2, grow: opts.grow ?? 3,
      kind: opts.kind || "snow", alpha: opts.alpha ?? 0.5, fall: opts.fall ?? 0, floor: opts.floor ?? Infinity, spin: opts.spin ?? 0,
    });
  }
  function stepParts(dt, t) {
    const g = gust(t);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      p.life += dt;
      if (p.life > p.max) {
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.fall * dt;
      // La neige soufflée suit les rafales.
      if (p.kind === "drift" || p.kind === "veil") p.vx += (-(60 + 220 * g) - p.vx) * Math.min(1, dt * 1.5);
      p.x += p.vx * dt;
      p.y = Math.min(p.floor, p.y + p.vy * dt);
      if (p.kind === "breath") p.vx *= 1 - 0.8 * dt;
    }
  }
  function drawParts(c, kinds) {
    for (const p of parts) {
      if (!kinds.includes(p.kind)) continue;
      const k = p.life / p.max;
      if (p.kind === "drift" || p.kind === "snow" || p.kind === "ice") {
        c.globalAlpha = p.alpha * (1 - k * k) * Math.min(1, p.life * 6);
        c.fillStyle = p.kind === "ice" ? "#d8f1ff" : "#fbfdff";
        if (p.kind === "ice") {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.spin * p.life);
          c.fillRect(-1, -p.r * 2, 2, p.r * 4);
          c.restore();
          continue;
        }
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      if (p.kind === "chunk") {
        c.globalAlpha = Math.min(1, (p.max - p.life) * 3);
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.spin * p.life);
        c.fillStyle = "#f6f8ff";
        c.strokeStyle = "#8d93cf";
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(0, 0, p.r * 1.3, p.r, 0, 0, TAU);
        c.fill();
        c.stroke();
        c.restore();
        continue;
      }
      const r = p.r * (1 + p.grow * k);
      glow(c, p.x, p.y, r, p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.25 + 0.05)), p.kind === "breath" ? BREATH : SNOW);
    }
    c.globalAlpha = 1;
  }

  // La neige que le vent arrache à la corniche, au haut de la pointe et aux crêtes des buttes.
  const RIDGES = [
    { x1: 318, x2: 352, y: 292, n: 3, veil: true },    // la lèvre de la corniche
    { x1: 352, x2: 548, y: 286, n: 2 },
    { x1: 640, x2: 700, y: 335, n: 1 },
    { x1: 880, x2: 990, y: 384, n: 1 },
  ];
  function blowSnow(t, dt) {
    const g = gust(t);
    for (const r of RIDGES) {
      const rate = r.n * (6 + 40 * g * g) * dt;
      const count = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
      for (let i = 0; i < count; i += 1) {
        puff(r.x1 + Math.random() * (r.x2 - r.x1), r.y + (Math.random() - 0.5) * 4, {
          kind: "drift", vx: -(40 + 160 * g), vy: -(6 + Math.random() * 22), fall: 8, life: 1.2 + Math.random() * 1.6,
          r: 0.6 + Math.random() * 1.2, alpha: 0.75,
        });
      }
      // Un voile de neige poudreuse qui part de la corniche dans les grosses rafales.
      if (r.veil && g > 0.55 && Math.random() < dt * 6 * g) {
        puff(r.x1 + Math.random() * 20, r.y - 2, { kind: "veil", vx: -100, vy: -6, life: 2.2, r: 8, grow: 3.4, alpha: 0.35 * g });
      }
    }
  }

  // ---------- La buée ----------

  const breathAt = new Map();
  function breathe(id, x, y, d, s, t) {
    const period = 2.6 + (hash(id) % 10) / 10;
    const next = breathAt.get(id) ?? t + (hash(id) % 17) / 10;
    if (t < next) {
      if (!breathAt.has(id)) breathAt.set(id, next);
      return;
    }
    // Revenu d'un long moment ailleurs (onglet caché) : on reprend le rythme, sans rattraper.
    breathAt.set(id, Math.max(t, next) + period);
    if (y < 0 || y > H) return;
    for (let i = 0; i < 3; i += 1) {
      puff(x + d * (8 + i * 2) * s, y, {
        kind: "breath", vx: d * (24 + i * 8) * s - 20 * gust(t), vy: -6 - Math.random() * 5, life: 1 + i * 0.2,
        r: (2.2 + i * 0.6) * s, grow: 2.4, alpha: 0.5 * (1 - i * 0.2),
      });
    }
  }

  // ---------- Les traces de pas ----------

  // Des pas qui rapetissent au loin, et que la neige soufflée recouvre doucement.
  const marks = [];
  const lastMark = new Map();
  function leaveMark(id, x, y, s, t) {
    const last = lastMark.get(id);
    if (last && Math.hypot(x - last.x, (y - last.y) * 2) < 13 * s) return;
    const foot = !(last?.foot);
    lastMark.set(id, { x, y, foot });
    marks.push({ x: x + (foot ? 2 : -2) * s, y: y + (foot ? 1 : -0.6) * s, s, at: t });
    if (marks.length > 500) marks.shift();
  }
  function drawMarks(c, t) {
    for (let i = marks.length - 1; i >= 0; i -= 1) {
      const m = marks[i];
      const age = t - m.at;
      if (age > 45 || age < 0) {
        marks.splice(i, 1);
        continue;
      }
      c.globalAlpha = 0.5 * (1 - smooth(10, 45, age));
      c.fillStyle = "#7d86c4";
      c.beginPath();
      c.ellipse(m.x, m.y, 4.4 * m.s, 1.5 * m.s, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---------- Ce qui repasse devant (sapins, buttes) ----------

  // Le contour de ce qui est devant le sentier, et la profondeur de son pied : qui marche plus loin est caché derrière.
  const OCCLUDERS = [
    { base: 352, poly: [[576, 282], [592, 308], [606, 298], [634, 348], [612, 360], [560, 354], [548, 330], [562, 300]] },
    { base: 400, poly: [[457, 368], [474, 402], [442, 402]] },
    { base: 432, poly: [[664, 410], [680, 385], [720, 376], [760, 391], [769, 431], [664, 433]] },
    { base: 528, poly: [[542, 403], [560, 440], [576, 470], [596, 515], [591, 531], [504, 531], [499, 515], [517, 470], [528, 440]] },
    { base: 542, poly: [[688, 470], [702, 498], [712, 518], [724, 498], [746, 540], [700, 549], [654, 546], [664, 510], [676, 488]] },
    // Les trois sapins devant le tas de neige (on passe par-dessus le tas, derrière eux).
    { base: 556, poly: [[919, 446], [935, 478], [948, 510], [952, 568], [885, 568], [889, 510], [903, 478]] },
    { base: 556, poly: [[962, 481], [974, 510], [986, 541], [983, 562], [942, 562], [946, 538], [952, 510]] },
    { base: 556, poly: [[1012, 523], [1030, 562], [995, 562]] },
    { base: 522, poly: [[1115, 403], [1136, 440], [1151, 470], [1169, 515], [1120, 526], [1087, 521], [1094, 480], [1104, 440]] },
  ];
  for (const o of OCCLUDERS) {
    const xs = o.poly.map((p) => p[0]);
    const ys = o.poly.map((p) => p[1]);
    o.box = [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2];
  }
  // Chaque morceau découpé une fois dans l'illustration (deux fois la carte, pour rester net).
  const CUT = 2;
  function cutOut(o) {
    if (o.canvas) return o.canvas;
    const image = img().decor;
    if (!image) return null;
    const [x1, y1, x2, y2] = o.box;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((x2 - x1) * CUT);
    canvas.height = Math.ceil((y2 - y1) * CUT);
    const c = canvas.getContext("2d");
    c.scale(CUT, CUT);
    c.translate(-x1, -y1);
    c.beginPath();
    o.poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.clip();
    c.drawImage(image, 0, 0, W, H);
    o.canvas = canvas;
    return canvas;
  }
  // Le rectangle de chacun (il rapetisse au loin) et la profondeur de ses pieds.
  function figures(crowd) {
    return crowd.map((p) => {
      const s = sizeOf(p);
      const x = feetX(p);
      const y = feetY(p);
      const top = (topOf(p) + 30) * s;
      return { lane: p.body.aisle ? laneOf(p.body) : p.body.y, rect: [x - 44 * s, y - top, 88 * s, top + 12 * s] };
    });
  }
  function overFigures(ctx, list) {
    for (const o of OCCLUDERS) {
      const [bx1, by1, bx2, by2] = o.box;
      const rects = list.filter((f) => f.lane < o.base - 1 && f.rect[0] < bx2 && f.rect[0] + f.rect[2] > bx1 && f.rect[1] < by2 && f.rect[1] + f.rect[3] > by1).map((f) => f.rect);
      if (!rects.length) continue;
      const canvas = cutOut(o);
      if (!canvas) continue;
      ctx.save();
      ctx.beginPath();
      for (const [x, y, w, h] of rects) ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.drawImage(canvas, bx1, by1, bx2 - bx1, by2 - by1);
      ctx.restore();
    }
  }

  // ---------- La mer de nuages ----------

  // La silhouette de la montagne : les voiles de brume du lointain passent derrière elle.
  const MOUNTAIN = [
    [304, 300], [330, 284], [552, 283], [576, 280], [612, 298], [640, 328], [690, 328], [722, 286], [762, 330], [792, 356],
    [822, 418], [860, 392], [905, 378], [962, 378], [1003, 394], [1026, 452], [1050, 472], [1066, 452], [1086, 470], [1112, 402],
    [1132, 430], [1172, 500], [1205, 466], [1236, 422], [1256, 404], [1280, 396], [1280, 720], [360, 720], [356, 500], [332, 370],
  ];
  let mountainPath = null;
  const mountain = () => {
    if (!mountainPath) {
      mountainPath = new Path2D();
      MOUNTAIN.forEach(([x, y], i) => (i ? mountainPath.lineTo(x, y) : mountainPath.moveTo(x, y)));
      mountainPath.closePath();
    }
    return mountainPath;
  };

  // Un cumulus dessiné une fois : une silhouette de boules, ombrée du haut vers le bas, puis le dessus de chaque boule
  // éclairé (pas de bord sombre : il se fond dans la mer de nuages peinte). Une teinte de jour, une du couchant.
  const DAY_CLOUD = ["#ffffff", "#e6e0f8", "#b4aee0"];
  const DUSK_CLOUD = ["#fff0b8", "#ffc0c8", "#c49ad0"];
  function cloudSprite(seed, w, h, [light, mid, dark]) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");
    const n = 5 + Math.floor(frac(seed) * 3);
    const blobs = [];
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1);
      const r = h * (0.26 + 0.14 * frac(seed + i * 3.7)) * (1.1 - Math.abs(u - 0.5) * 0.7);
      blobs.push({ x: w * (0.2 + 0.6 * u) + (frac(seed + i) - 0.5) * w * 0.05, y: h * 0.74 - r * (0.5 + 0.3 * frac(seed + i * 2.2)), r });
    }
    // La silhouette, aux bords doux.
    for (const b of blobs) {
      const g = c.createRadialGradient(b.x, b.y, b.r * 0.7, b.x, b.y, b.r);
      g.addColorStop(0, "rgba(0, 0, 0, 1)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.fill();
    }
    c.fillRect(w * 0.2, h * 0.6, w * 0.6, h * 0.14);
    // La couleur : clair en haut, ombré dessous.
    c.globalCompositeOperation = "source-in";
    const v = c.createLinearGradient(0, h * 0.15, 0, h * 0.85);
    v.addColorStop(0, light);
    v.addColorStop(0.5, mid);
    v.addColorStop(1, dark);
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    // Le dessus de chaque boule, éclairé.
    c.globalCompositeOperation = "source-atop";
    for (const b of blobs) {
      const g = c.createRadialGradient(b.x - b.r * 0.2, b.y - b.r * 0.45, 0, b.x - b.r * 0.2, b.y - b.r * 0.45, b.r * 0.8);
      g.addColorStop(0, light);
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      c.globalAlpha = 0.85;
      c.fillStyle = g;
      c.fillRect(b.x - b.r * 1.2, b.y - b.r * 1.4, b.r * 2.2, b.r * 2);
    }
    c.globalAlpha = 1;
    // Le dessous se perd dans la mer.
    c.globalCompositeOperation = "destination-out";
    const fade = c.createLinearGradient(0, h * 0.6, 0, h * 0.8);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = fade;
    c.fillRect(0, h * 0.6, w, h * 0.4);
    return canvas;
  }
  const CLOUDS = [];
  function cloudSprites(i, w, h) {
    if (!CLOUDS[i]) CLOUDS[i] = { day: cloudSprite(i * 9.1 + 1, w, h, DAY_CLOUD), dusk: cloudSprite(i * 9.1 + 1, w, h, DUSK_CLOUD) };
    return CLOUDS[i];
  }
  // Les voiles du lointain, sur la mer de nuages (derrière la montagne), et les gros moutons du premier plan.
  const WISPS = Array.from({ length: 12 }, (_, i) => ({
    i, x: frac(i * 2.3) * 1700, y: 402 + frac(i * 5.1) * 60, w: 170 + frac(i * 1.7) * 170, v: 4 + frac(i * 3.3) * 7, a: 0.3 + frac(i * 4.4) * 0.25,
  }));
  const BILLOWS = Array.from({ length: 9 }, (_, i) => ({
    i: 20 + i, x: frac(i * 7.9 + 2) * 1900, y: 650 + frac(i * 3.9) * 70, w: 260 + frac(i * 2.1) * 220, v: 3 + frac(i * 6.7) * 5, a: 0.55 + frac(i * 1.1) * 0.3,
  }));
  function drawCloud(c, cl, t, warm, dir) {
    const w = cl.w;
    const h = w * 0.42;
    const sp = cloudSprites(cl.i, 256, 108);
    const span = W + w * 2;
    const x = mod(cl.x + dir * t * cl.v, span) - w;
    // La respiration : ils gonflent et se tassent lentement, chacun à son rythme.
    const breath = Math.sin(t * 0.21 + cl.i * 1.9);
    const y = cl.y + breath * 4;
    const sw = w * (1 + 0.04 * breath);
    const sh = h * (1 + 0.07 * breath);
    if (warm < 0.98) {
      c.globalAlpha = cl.a * (1 - warm);
      c.drawImage(sp.day, x, y - sh, sw, sh);
    }
    if (warm > 0.02) {
      c.globalAlpha = cl.a * warm;
      c.drawImage(sp.dusk, x, y - sh, sw, sh);
    }
    c.globalAlpha = 1;
  }
  // Le couchant (et un peu le lever) : la mer de nuages se teinte de rose et d'or.
  const warmOf = (s) => clamp(s.warm * 1.6, 0, 1);

  let farLayer = null;
  function farClouds(ctx, t, s) {
    if (!farLayer) {
      farLayer = document.createElement("canvas");
      farLayer.width = W;
      farLayer.height = H;
    }
    const c = farLayer.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, W, H);
    const warm = warmOf(s);
    for (const cl of WISPS) drawCloud(c, cl, t, warm, -1);
    // Le souffle de la mer de nuages : elle s'éclaire et s'assombrit très lentement.
    const pulse = 0.05 * (1 + Math.sin(t * 0.17));
    c.fillStyle = warm > 0.05 ? `rgba(255, 196, 170, ${pulse * 0.8 + 0.12 * warm})` : `rgba(255, 255, 255, ${pulse * 0.6})`;
    c.fillRect(0, 395, W, H - 395);
    // Le soleil couchant allume le dessus des nuages près de lui.
    if (warm > 0.02) {
      const sx = clamp(s.sun?.x ?? 640, 0, W);
      c.save();
      c.translate(sx, 420);
      c.scale(1, 0.32);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 760);
      g.addColorStop(0, `rgba(255, 214, 140, ${0.55 * warm})`);
      g.addColorStop(0.35, `rgba(255, 150, 170, ${0.3 * warm})`);
      g.addColorStop(1, "rgba(255, 150, 170, 0)");
      c.fillStyle = g;
      c.fillRect(-760, -760, 1520, 1520);
      c.restore();
    }
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "#000";
    c.fill(mountain());
    c.fillRect(0, 0, W, 392);
    ctx.drawImage(farLayer, 0, 0, W, H);
  }
  function nearClouds(ctx, t, s) {
    const warm = warmOf(s);
    for (const cl of BILLOWS) drawCloud(ctx, cl, t, warm, 1);
  }

  // ---------- La nuit : l'aurore et les étoiles ----------

  let starLayer = null;
  function stars() {
    if (starLayer) return starLayer;
    starLayer = document.createElement("canvas");
    starLayer.width = W;
    starLayer.height = 480;
    const c = starLayer.getContext("2d");
    // La Voie lactée (sky.js) : une bande nette, en biais.
    const band = window.WorldSky?.milkyWay?.({ w: W, h: 480, from: [-60, 470], to: [W + 60, -40], bend: -50, width: 85, seed: 3131 });
    if (band) c.drawImage(band, 0, 0);
    // Le ciel plein d'étoiles, plus quelques grosses.
    for (let i = 0; i < 420; i += 1) {
      const x = frac(i * 3.77) * W;
      const y = frac(i * 9.13) ** 1.3 * 470;
      const r = frac(i * 2.31) < 0.92 ? 0.5 + frac(i * 6.1) * 0.6 : 1.1 + frac(i * 6.1) * 0.7;
      c.globalAlpha = (0.35 + frac(i * 4.7) * 0.65) * (1 - y / 560);
      c.fillStyle = frac(i * 8.2) < 0.15 ? "#ffe2c0" : frac(i * 8.2) < 0.3 ? "#cfe0ff" : "#ffffff";
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    return starLayer;
  }
  const TWINKLE = Array.from({ length: 40 }, (_, i) => [frac(i * 13.7) * W, frac(i * 4.9) ** 1.2 * 400, 1.1 + frac(i * 2.2) * 0.9, frac(i * 6.6) * TAU]);

  // L'aurore : des rideaux verts frangés de violet qui ondulent lentement (une colonne étirée par trait).
  let auroraLayer = null;
  const ribbonSprites = [];
  function ribbon(i) {
    if (ribbonSprites[i]) return ribbonSprites[i];
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 128;
    const c = canvas.getContext("2d");
    const g = c.createLinearGradient(0, 0, 0, 128);
    const [top, mid] = i ? ["150, 110, 255", "90, 240, 220"] : ["210, 90, 255", "90, 255, 160"];
    g.addColorStop(0, `rgba(${top}, 0)`);
    g.addColorStop(0.35, `rgba(${top}, .45)`);
    g.addColorStop(0.78, `rgba(${mid}, 1)`);
    g.addColorStop(0.88, "rgba(220, 255, 230, 1)");
    g.addColorStop(1, `rgba(${mid}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 128);
    ribbonSprites[i] = canvas;
    return canvas;
  }
  function aurora(t, k) {
    if (!auroraLayer) {
      auroraLayer = document.createElement("canvas");
      auroraLayer.width = W / 2;
      auroraLayer.height = 300;
    }
    const c = auroraLayer.getContext("2d");
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, W / 2, 300);
    c.globalCompositeOperation = "lighter";
    for (let r = 0; r < 3; r += 1) {
      const sprite = ribbon(r % 2);
      for (let x = 0; x < W / 2; x += 2) {
        const X = x * 2;
        const base = 64 + r * 34 + 26 * Math.sin(X * 0.004 + t * 0.045 * (r + 1) + r * 2) + 10 * Math.sin(X * 0.017 - t * 0.12 + r);
        const h = 70 + 60 * (0.5 + 0.5 * Math.sin(X * 0.011 + t * 0.07 + r * 2.1));
        const fold = (0.5 + 0.5 * Math.sin(X * 0.007 - t * 0.09 + r * 1.3)) ** 2 * (0.6 + 0.4 * Math.sin(X * 0.031 + t * 0.4 + r));
        c.globalAlpha = clamp(k * fold * (r === 2 ? 0.7 : 1), 0, 1);
        c.drawImage(sprite, x, (base - h) / 2 + 40, 2.4, h / 2);
      }
    }
    c.globalAlpha = 1;
    return auroraLayer;
  }

  // Derrière le décor, par-dessus le ciel du jeu (sky.js le peint après, encore dessous) : l'aurore, puis les étoiles.
  function nightSky(ctx, t, s) {
    const dark = 1 - s.light;
    if (dark < 0.15) return;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    // Une aurore presque toutes les nuits, plus ou moins forte (elle va et vient sur la nuit).
    const k = smooth(0.35, 0.85, dark) * (0.75 + 0.25 * Math.sin(t * 0.013 + 1));
    if (k > 0.02) ctx.drawImage(aurora(t, k), 0, -60, W, 600);
    const shine = smooth(0.2, 0.9, dark);
    const moon = s.moon;
    ctx.globalAlpha = shine;
    for (const [x, y, r, ph] of TWINKLE) {
      if (moon && Math.hypot(x - moon.x, y - moon.y) < 50) continue;
      const a = 0.5 + 0.5 * Math.sin(t * (1.3 + r) + ph);
      glow(ctx, x, y, 2 + r, shine * (0.4 + 0.6 * a), "235, 240, 255");
    }
    ctx.globalAlpha = shine * 0.95;
    ctx.drawImage(stars(), 0, 0);
    ctx.restore();
  }

  // ---------- Les oiseaux ----------

  // Dessinés à l'encre comme le décor : un corps en goutte (ventre plus sombre), une tête ronde avec son œil, le bec,
  // une queue en éventail et deux ailes à « doigts » (les rémiges écartées au bout) qui battent ; l'aile du fond
  // est plus sombre. Repère : l'oiseau regarde vers +x, environ 50 unités du bout de la queue au bec.
  const EAGLE = {
    body: "#6a4326", dark: "#3c2415", light: "#9a683a", belly: "#4e301b", head: "#d9a64e", nape: "#b07a34",
    beak: "#f4c531", hook: "#3b2a1f", tail: "#5a3820", band: "#d8c9a8", foot: "#f2c230", eye: "#f2a51f",
    span: 36, chord: 13, fingers: 6, headR: 5.2, unit: 26, brow: true,
  };
  const CHOUGH = {
    body: "#25222f", dark: "#121019", light: "#4a4766", belly: "#1c1a25", head: "#25222f", nape: "#25222f",
    beak: "#ffd43f", hook: "#e7b11d", tail: "#201d29", band: null, foot: "#e4432f", eye: "#140f12",
    span: 27, chord: 9, fingers: 5, headR: 4.6, unit: 20, brow: false,
  };

  // Une aile vue à plat dans son repère : x le long de l'envergure (0 à l'épaule), y vers le bord de fuite.
  function wingShape(c, k, far) {
    const L = k.span;
    const h = k.chord;
    // Les rémiges du bout, écartées en éventail, la plus longue au milieu.
    c.fillStyle = k.dark;
    for (let i = k.fingers - 1; i >= 0; i -= 1) {
      const u = i / (k.fingers - 1);
      const bx = L * 0.6;
      const by = -h * 0.3 + u * h * 0.78;
      const tx = L * (0.88 + 0.12 * Math.sin(Math.PI * (0.25 + 0.6 * u)));
      const ty = -h * 0.42 + u * h * 1.1;
      const w = h * 0.11;
      c.beginPath();
      c.moveTo(bx, by - w);
      c.quadraticCurveTo((bx + tx) / 2, (by + ty) / 2 - w * 1.4, tx, ty);
      c.quadraticCurveTo((bx + tx) / 2 + 1, (by + ty) / 2 + w * 1.4, bx, by + w);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // Le bras : bord d'attaque bombé jusqu'au poignet, bord de fuite festonné (les rémiges secondaires).
    c.fillStyle = far ? k.belly : k.body;
    c.beginPath();
    c.moveTo(-1, -h * 0.3);
    c.quadraticCurveTo(L * 0.3, -h * 0.66, L * 0.68, -h * 0.4);
    c.quadraticCurveTo(L * 0.74, h * 0.05, L * 0.66, h * 0.58);
    const n = 4;
    for (let j = 0; j < n; j += 1) {
      const xa = L * 0.66 * (1 - j / n);
      const xb = L * 0.66 * (1 - (j + 1) / n);
      c.quadraticCurveTo((xa + xb) / 2, h * 0.88, xb, h * 0.52);
    }
    c.closePath();
    c.fill();
    c.stroke();
    if (far) return;
    // Les couvertures, plus claires le long du bord d'attaque, et la ligne des secondaires.
    c.save();
    c.clip();
    c.fillStyle = k.light;
    c.beginPath();
    c.moveTo(-2, -h * 0.4);
    c.quadraticCurveTo(L * 0.3, -h * 0.72, L * 0.7, -h * 0.5);
    c.lineTo(L * 0.66, h * 0.02);
    c.quadraticCurveTo(L * 0.3, -h * 0.1, -2, h * 0.08);
    c.closePath();
    c.fill();
    c.restore();
    c.save();
    c.lineWidth *= 0.6;
    c.beginPath();
    c.moveTo(L * 0.05, h * 0.12);
    c.quadraticCurveTo(L * 0.32, -h * 0.02, L * 0.64, h * 0.06);
    c.stroke();
    c.restore();
  }
  // Place une aile : levée (lift > 0) ou baissée, ramenée vers l'arrière, raccourcie quand elle pointe vers nous.
  function wing(c, k, sx, sy, lift, far) {
    const vx = -0.6;
    const vy = -Math.sin(lift);
    const len = Math.hypot(vx, vy);
    const ux = vx / len;
    const uy = vy / len;
    // Le bord d'attaque reste devant (vers +x) : on choisit la perpendiculaire en conséquence.
    const [px, py] = vy < 0 ? [uy, -ux] : [-uy, ux];
    c.save();
    c.translate(sx, sy);
    c.transform(ux * len, uy * len, px, py, 0, 0);
    wingShape(c, k, far);
    c.restore();
  }
  // L'aile repliée d'un oiseau posé.
  function foldedWing(c, k) {
    c.fillStyle = k.body;
    c.beginPath();
    c.moveTo(7, -4);
    c.quadraticCurveTo(-4, -8, -21, -1.5);
    c.quadraticCurveTo(-8, 3.5, 6, 1.5);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = k.light;
    c.beginPath();
    c.moveTo(6, -3.4);
    c.quadraticCurveTo(-2, -6.5, -9, -4.2);
    c.quadraticCurveTo(-2, -2.4, 5, -1);
    c.closePath();
    c.fill();
    c.save();
    c.lineWidth *= 0.6;
    c.beginPath();
    c.moveTo(-8, -2.6);
    c.lineTo(-19, -1.2);
    c.moveTo(-8, -0.6);
    c.lineTo(-17, 0.2);
    c.stroke();
    c.restore();
  }
  // L'oiseau entier. flap : l'angle des ailes (0 : planées en V léger, + : levées, - : baissées).
  function bird(c, x, y, size, d, flap, bank, k, perched = false) {
    const s = size / k.unit;
    c.save();
    c.translate(x, y);
    c.scale(d * s, s);
    c.rotate(bank);
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.lineWidth = Math.max(0.9, 1.5 * s) / s;
    const lift = 0.45 + flap * 1.2;
    if (!perched) wing(c, k, 1, -4.5, lift + 0.18, true);
    // La queue en éventail, avec sa barre claire chez l'aigle.
    c.fillStyle = k.tail;
    c.beginPath();
    c.moveTo(-12, -3);
    c.lineTo(-25, -5.5);
    c.quadraticCurveTo(-28.5, 0.5, -25, 5.5);
    c.lineTo(-12, 3);
    c.closePath();
    c.fill();
    if (k.band) {
      c.save();
      c.clip();
      c.fillStyle = k.band;
      c.fillRect(-28.5, -7, 3.2, 14);
      c.restore();
    }
    c.stroke();
    // Les pattes : rentrées sous le ventre en vol, dépliées une fois posé.
    c.fillStyle = k.foot;
    if (perched) {
      c.save();
      c.strokeStyle = k.foot;
      c.lineWidth = Math.max(1, 1.6 * s) / s;
      c.beginPath();
      c.moveTo(-2, 4);
      c.lineTo(-3, 11);
      c.lineTo(0, 11.5);
      c.moveTo(2, 4);
      c.lineTo(2, 11);
      c.lineTo(5, 11.5);
      c.stroke();
      c.restore();
    } else {
      c.beginPath();
      c.ellipse(-7, 5.2, 3.2, 1.8, -0.3, 0, TAU);
      c.fill();
      c.stroke();
    }
    // Le corps : dos en courbe, poitrine ronde, ventre plus sombre.
    c.fillStyle = k.body;
    const body = () => {
      c.beginPath();
      c.moveTo(13, -5);
      c.bezierCurveTo(6, -9.5, -6, -7.5, -14, -3);
      c.lineTo(-14, 3);
      c.bezierCurveTo(-6, 8.5, 8, 8, 14, 1);
      c.closePath();
    };
    body();
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = k.belly;
    c.beginPath();
    c.ellipse(-1, 7.5, 16, 4.6, -0.08, 0, TAU);
    c.fill();
    c.fillStyle = k.light;
    c.globalAlpha *= 0.55;
    c.beginPath();
    c.ellipse(1, -6.6, 10, 2, -0.05, 0, TAU);
    c.fill();
    c.restore();
    body();
    c.stroke();
    // La tête, la nuque dorée de l'aigle, l'œil (sourcil froncé chez l'aigle) et le bec.
    const hx = 13;
    const hy = -4.2;
    c.fillStyle = k.head;
    c.beginPath();
    c.arc(hx, hy, k.headR, 0, TAU);
    c.fill();
    if (k.nape !== k.head) {
      c.save();
      c.clip();
      c.fillStyle = k.nape;
      c.beginPath();
      c.ellipse(hx - 4, hy + 3, 5, 4, 0.3, 0, TAU);
      c.fill();
      c.restore();
      c.beginPath();
      c.arc(hx, hy, k.headR, 0, TAU);
    }
    c.stroke();
    c.fillStyle = k.beak;
    c.beginPath();
    if (k.brow) {
      // Le bec crochu, jaune à la base, sombre au bout.
      c.moveTo(16.4, -6.4);
      c.quadraticCurveTo(22, -6.6, 22.6, -2.6);
      c.quadraticCurveTo(22.2, -1.2, 20.8, -2.2);
      c.quadraticCurveTo(19.6, -2.6, 16.6, -1.6);
    } else {
      // Le long bec fin et arqué du choucas.
      c.moveTo(16.6, -5.2);
      c.quadraticCurveTo(21.5, -5, 24.4, -1.6);
      c.quadraticCurveTo(21, -2.4, 16.8, -2.4);
    }
    c.closePath();
    c.fill();
    if (k.brow) {
      c.save();
      c.clip();
      c.fillStyle = k.hook;
      c.fillRect(20.2, -8, 4, 8);
      c.restore();
    }
    c.stroke();
    c.fillStyle = k.brow ? k.eye : "#f6f2ea";
    c.beginPath();
    c.arc(hx + 1.8, hy - 1, k.brow ? 1.5 : 1.25, 0, TAU);
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(hx + 2.2, hy - 1, k.brow ? 0.8 : 0.85, 0, TAU);
    c.fill();
    if (k.brow) {
      c.save();
      c.lineWidth *= 1.2;
      c.beginPath();
      c.moveTo(hx - 0.6, hy - 3.4);
      c.lineTo(hx + 4.4, hy - 2.2);
      c.stroke();
      c.restore();
    }
    if (perched) foldedWing(c, k);
    else wing(c, k, 3, -3.5, lift, false);
    c.restore();
  }
  // L'aigle tourne au-dessus du vide, à gauche ; il bat des ailes trois fois de temps en temps.
  function eagleAt(t) {
    const a = (t / 38) * TAU;
    const x = 200 + 160 * Math.cos(a) + 40 * Math.sin(t * 0.05);
    const y = 170 + 46 * Math.sin(a) + 12 * Math.sin(t * 0.4);
    const d = Math.sin(a) > 0 ? -1 : 1;
    const beat = mod(t, 13) < 1.2 ? Math.sin(mod(t, 13) * 16) * 0.8 : 0.05 * Math.sin(t * 2);
    return { x, y, d, flap: beat, bank: 0.12 * Math.cos(a) * d, size: 31 - 8 * Math.sin(a) };
  }
  // Les choucas jouent dans le vent au-dessus de la crête (des huit, des piqués) ; de temps en temps l'un se pose
  // sur la longue-vue, et file si quelqu'un s'en approche.
  const PERCH = { x: 516, y: 214.5, every: 80, stay: 26 };
  function choughAt(i, t) {
    const p = t * (0.31 + i * 0.07) + i * 2.1;
    const x = 690 + 130 * Math.sin(p) + 40 * Math.sin(p * 2.3 + i);
    const y = 205 + 45 * Math.sin(p * 2) + 14 * Math.sin(t * 1.3 + i);
    const vx = Math.cos(p) * 130 + Math.cos(p * 2.3 + i) * 92;
    const flap = mod(t + i * 1.7, 4.2) < 0.7 ? Math.sin(t * 24 + i) * 0.9 : 0.1 * Math.sin(t * 3 + i);
    return { x, y, d: vx >= 0 ? 1 : -1, flap, bank: -0.25 * Math.sin(p * 2), size: 15 };
  }
  let scared = -99;
  function perchState(t, crowd) {
    const slot = Math.floor(t / PERCH.every);
    const into = t - slot * PERCH.every;
    const someone = crowd.some((p) => !p.body.aisle && p.body.ground === SCOPE);
    if (someone && into < PERCH.stay) scared = Math.max(scared, slot * PERCH.every);
    if (scared === slot * PERCH.every || into > PERCH.stay) return null;
    // Arrivée (2 s), posé, puis départ (2 s), depuis la ronde des autres.
    const from = choughAt(3, t);
    const k = smooth(0, 2, into) * (1 - smooth(PERCH.stay - 2, PERCH.stay, into));
    const hop = k > 0.98 && mod(into, 5.3) < 0.3 ? -4 * Math.sin(mod(into, 5.3) / 0.3 * Math.PI) : 0;
    return {
      x: from.x + (PERCH.x - from.x) * k, y: from.y + (PERCH.y - from.y) * k + hop, d: k > 0.98 ? (mod(into, 9) < 4.5 ? -1 : 1) : from.d,
      flap: k > 0.98 ? -0.4 : Math.sin(t * 22) * 0.9, bank: 0, size: 15, perched: k > 0.98,
    };
  }
  let cawAt = -99;
  function drawBirds(c, t, s, crowd) {
    const day = smooth(0.15, 0.6, s.light);
    if (day < 0.02) return;
    c.globalAlpha = day;
    const e = eagleAt(t);
    bird(c, e.x, e.y, e.size, e.d, e.flap, e.bank, EAGLE);
    for (let i = 0; i < 3; i += 1) {
      const b = choughAt(i, t);
      bird(c, b.x, b.y, b.size, b.d, b.flap, b.bank, CHOUGH);
    }
    const perched = perchState(t, crowd);
    if (perched) bird(c, perched.x, perched.y, perched.size, perched.d, perched.flap, perched.bank, CHOUGH, perched.perched);
    c.globalAlpha = 1;
    // Un cri de choucas de loin en loin (pas en rafale au retour d'un onglet caché).
    const slot = Math.floor(t / 17);
    if (slot !== cawAt) {
      if (cawAt >= 0 && slot === cawAt + 1 && frac(slot) < 0.6) sfx("caw", 700, 210, 0.18);
      cawAt = slot;
    }
  }

  // ---------- Les randonneurs du banc ----------

  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look, x, d) {
    const body = Physics.create({ x, y: BENCH.y1, d });
    Object.assign(body, { ground: {}, time: 0, sit: true });
    return {
      id, name, x, d,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, windLean: 0,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: d, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  const ODETTE = npc("odette", "Odette", { c: 6, e: 1, h: 2, p: persoOf(3) }, 400, 1);
  const MARCEL = npc("marcel", "Marcel", { c: 3, e: 2, h: 1, p: persoOf(6) }, 421, -1);
  const HIKERS = { O: ODETTE, M: MARCEL };
  // Leur conversation, la même pour tous (une réplique toutes les SLOT secondes, des silences pour contempler).
  // Elle ne se répète qu'au bout de son tour complet ; la nuit, ils parlent d'autre chose.
  const SLOT = 7;
  const DAY_TALK = window.WorldMaps.noel([
    ["O", "Tu crois qu'ils nous voient, d'en bas ?"], ["M", "Non. Et c'est très bien."], [null],
    ["O", "Les nuages ont l'air moelleux."], ["M", "Ne vérifie pas."], [null], [null],
    ["O", "On est montés pour quoi, déjà ?"], ["M", "Pour redescendre. C'est le principe."],
    ["O", "J'ai oublié les sandwichs."], ["M", "Je sais. Je les ai mangés hier soir."], ["O", "…"], [null],
    ["M", "Tu vois le pic, là ? Personne n'y est jamais allé."], ["O", "Sauf l'aigle."], ["M", "L'aigle ne compte pas. Il triche."], [null],
    ["O", "Gérard me regarde."], ["M", "Le choucas ? Il veut ton biscuit."], ["O", "Je n'ai pas de biscuit."], ["M", "Lui, il pense que si."], [null],
    ["O", "À Kafville, le kebab a encore augmenté."], ["M", "Ici, il est gratuit."], ["O", "Il n'y en a pas."], ["M", "Voilà. Gratuit."], [null], [null],
    ["M", "Le vent se lève."], ["O", "Il ne s'est jamais couché, Marcel."], [null],
    ["O", "Si je tombe, je rebondis sur les nuages ?"], ["M", "Une fois. Pas deux."], [null],
    ["M", "Mon genou dit qu'il va neiger."], ["O", "Ton genou dit ça depuis 1987."], ["M", "Et il a souvent raison."], [null],
    ["O", "Quelqu'un a mis un fanion sur le cairn."], ["M", "Il en faut un. Sinon, comment on sait que c'est le haut ?"], [null], [null],
    ["O", "C'est beau, quand même."], ["M", "Oui."], ["O", "…"], ["M", "Oui."], [null], [null], [null],
  ], [
    ["O", "Tu crois qu'ils fêtent Noël, d'en bas ?"], ["M", "Oui. Et nous, on a la vue."], [null],
    ["O", "Les nuages ont l'air d'une bûche."], ["M", "Ne vérifie pas."], [null], [null],
    ["O", "On est montés pour quoi, déjà ?"], ["M", "Pour être plus près du Père Noël."],
    ["O", "J'ai oublié la bûche."], ["M", "Je sais. Je l'ai mangée hier soir."], ["O", "…"], [null],
    ["M", "Tu vois le pic, là ? Le Père Noël s'y pose, paraît-il."], ["O", "Avec les rennes ?"], ["M", "Les rennes restent en l'air. Ils trichent."], [null],
    ["O", "Gérard me regarde."], ["M", "Le choucas ? Il veut ta clémentine."], ["O", "Je n'ai pas de clémentine."], ["M", "Lui, il pense que si."], [null],
    ["O", "À Kafville, il y a un sapin géant."], ["M", "Ici, il y a la montagne."], ["O", "Elle n'a pas de boules."], ["M", "Elle a de la neige. C'est mieux."], [null], [null],
    ["M", "Il neige."], ["O", "C'est Noël, Marcel. Il neige."], [null],
    ["O", "Si je tombe, je rebondis sur les nuages ?"], ["M", "À Noël, peut-être. Une fois."], [null],
    ["M", "Mon genou dit qu'il va neiger pour Noël."], ["O", "Ton genou dit ça depuis 1987."], ["M", "Et cette année, il a raison."], [null],
    ["O", "Quelqu'un a mis une guirlande sur le cairn."], ["M", "Il en faut une. Sinon, comment on sait que c'est Noël ?"], [null], [null],
    ["O", "C'est beau, quand même. Joyeux Noël."], ["M", "Oui."], ["O", "…"], ["M", "Joyeux Noël."], [null], [null], [null],
  ]);
  const NIGHT_TALK = window.WorldMaps.noel([
    ["O", "Elles sont toutes là, ce soir."], ["M", "Les étoiles ? Elles sont toujours là."], ["O", "Pas en bas."], [null],
    ["M", "Regarde, le ciel devient vert."], ["O", "C'est le Kafmonde qui rêve."], ["M", "Ou la soupe de ce midi."], [null], [null],
    ["O", "Tu as froid ?"], ["M", "Non. Je tremble par politesse."], [null],
    ["M", "Celle-là, c'est la Grande Casserole."], ["O", "Ça s'appelle la Grande Ourse."], ["M", "Pas d'ici."], [null],
    ["O", "Une étoile filante !"], ["M", "Fais un vœu."], ["O", "C'est fait."], ["M", "Ne dis rien, ça marche pas sinon."], ["O", "Je voulais un sandwich."], ["M", "Bon. Raté."], [null], [null],
    ["O", "On redescend quand ?"], ["M", "Quand la Lune nous le dira."], ["O", "Elle ne parle pas, Marcel."], ["M", "Justement. On a le temps."], [null], [null], [null],
  ], [
    ["O", "Elles sont toutes là, ce soir."], ["M", "Les étoiles ? Elles attendent le traîneau."], ["O", "Pas en bas."], [null],
    ["M", "Regarde, le ciel devient vert."], ["O", "C'est le Kafmonde qui fête Noël."], ["M", "Ou la fondue de ce midi."], [null], [null],
    ["O", "Tu as froid ?"], ["M", "Non. Je tremble en rythme. Vive le vent."], [null],
    ["M", "Celle-là, c'est l'étoile du sapin."], ["O", "Ça s'appelle l'étoile du Berger."], ["M", "Pas d'ici. Pas à Noël."], [null],
    ["O", "Un traîneau !"], ["M", "Fais un vœu."], ["O", "C'est fait."], ["M", "Ne dis rien, ça marche pas sinon."], ["O", "Je voulais une écharpe."], ["M", "Tiens. Prends la mienne."], [null], [null],
    ["O", "On redescend quand ?"], ["M", "Quand le Père Noël sera passé."], ["O", "Il ne passe pas par ici, Marcel."], ["M", "Justement. On a le temps."], [null], [null], [null],
  ]);
  // La nuit, chacun s'endort sur le banc à son heure (WorldSky.asleep, tirée de son nom) : qui veille parle bas, seul.
  const SOLO = window.WorldMaps.noel({
    O: [["O", "Il ronfle comme le vent."], [null], [null], ["O", "Dors, Marcel. Je surveille les étoiles."], [null], [null], [null]],
    M: [["M", "Elle dort. Parle moins fort."], [null], [null], ["M", "Je garde le vide. Quelqu'un doit le faire."], [null], [null], [null]],
  }, {
    O: [["O", "Il ronfle comme un renne."], [null], [null], ["O", "Dors, Marcel. Je guette le traîneau."], [null], [null], [null]],
    M: [["M", "Elle dort. Elle rêve de cadeaux."], [null], [null], ["M", "Je garde le vide. Et le Père Noël, s'il passe."], [null], [null], [null]],
  });
  const asleep = (n, t) => Boolean(window.WorldSky?.asleep?.(n.id, t));
  // Ce qu'ils disent à qui s'assoit à côté d'eux (chacun entend la suite, sans répétition).
  const GREET = window.WorldMaps.noel([
    ["M", "Pousse-toi pas, il y a de la place."], ["O", "Bienvenue au bout du monde."], ["M", "Tu es monté à pied ? Respect."],
    ["O", "Chut. On regarde."], ["M", "Le banc est gelé. Ça réveille."], ["O", "Tu veux un biscuit ? Je n'en ai pas."],
    ["M", "Encore un qui vient voir le vide."], ["O", "Assieds-toi. Le paysage ne bouge pas."], ["M", "Ici, on se tait. Sauf Odette."],
  ], [
    ["M", "Pousse-toi pas, il y a de la place. C'est Noël."], ["O", "Bienvenue au bout du monde. Joyeux Noël."], ["M", "Tu es monté à pied, à Noël ? Respect."],
    ["O", "Chut. On guette le traîneau."], ["M", "Le banc est gelé. C'est Noël."], ["O", "Tu veux une clémentine ? Je n'en ai pas."],
    ["M", "Encore un qui vient voir le Père Noël."], ["O", "Assieds-toi. Le paysage a mis sa neige de Noël."], ["M", "Ici, on se tait. Sauf Odette. Et les grelots."],
  ]);
  const greeted = new Map();
  let greetUntil = -99;
  let lastLine = -1;
  function hikers(c, t, dt, now, s) {
    const night = s.light < 0.35;
    const awake = Object.keys(HIKERS).filter((key) => !asleep(HIKERS[key], t));
    const talk = awake.length === 2 ? (night ? NIGHT_TALK : DAY_TALK) : awake.length === 1 ? SOLO[awake[0]] : [[null]];
    const slot = Math.floor(t / SLOT);
    const [who, text] = talk[mod(slot, talk.length)];
    const start = slot * SLOT;
    // Qui parle se tourne vers l'autre ; sinon ils regardent la vue (à gauche).
    for (const [key, n] of Object.entries(HIKERS)) {
      const b = n.person.body;
      const speaking = who === key && t - start < 4.5;
      b.d = speaking ? (key === "O" ? 1 : -1) : -1;
      b.time += dt;
      n.person.anim.asleep = awake.includes(key) ? 0 : 1;
      n.person.anim.turn += (b.d - n.person.anim.turn) * Math.min(1, dt * 6);
      n.person.anim.breath += dt;
      n.person.windLean = 0.04 * gust(t);
      const sz = scaleAt(BACK);
      const art = Art();
      if (art) {
        c.save();
        c.translate(n.x, BENCH.y1);
        c.scale(sz, sz);
        art.drawCharacter(c, n.person, 0, 0, now);
        c.restore();
      }
      breathe(n.person.id, n.x + b.d * 4, BENCH.y1 - topOf(n.person) * sz * 0.72, b.d, sz, t);
      if (!awake.includes(key)) snooze(c, n.x + 4, BENCH.y1 - topOf(n.person) * sz - 2, now + n.x * 37);
    }
    if (text && t > greetUntil) {
      const n = HIKERS[who];
      say("hikers", n.x, BENCH.y1 - topOf(n.person) * scaleAt(BACK) - 12, text, start, { dur: 5.6 });
      if (slot !== lastLine && t - start < 0.4) sfx("chatter", n.x, BENCH.y1, 0.35);
    }
    lastLine = slot;
  }
  // Des petits z qui montent au-dessus d'un randonneur endormi.
  function snooze(c, x, y, now) {
    c.save();
    c.font = `800 9px ${Art()?.FONT || "sans-serif"}`;
    c.lineWidth = 2.5;
    c.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (now / 2400 + i / 3) % 1;
      c.globalAlpha = Math.min(1, p * 4) * (1 - p);
      const zx = x + p * 10 + Math.sin(p * 6 + i) * 2;
      const zy = y - p * 18;
      c.strokeStyle = INK;
      c.strokeText("z", zx, zy);
      c.fillStyle = "#f2f6ff";
      c.fillText("z", zx, zy);
    }
    c.restore();
  }
  function greet(person, t) {
    // Endormis tous les deux, personne ne salue ; sinon, la prochaine phrase de qui veille.
    if (asleep(ODETTE, t) && asleep(MARCEL, t)) return;
    let n = greeted.get(person.id) ?? hash(person.id);
    while (asleep(HIKERS[GREET[n % GREET.length][0]], t)) n += 1;
    greeted.set(person.id, n + 1);
    const [who, text] = GREET[n % GREET.length];
    const h = HIKERS[who];
    greetUntil = t + 3.4;
    say("hikers", h.x, BENCH.y1 - topOf(h.person) * scaleAt(BACK) - 12, text, t, { dur: 3.4 });
    sfx("chatter", h.x, BENCH.y1, 0.4);
  }

  // ---------- Le cairn, son fanion, la corniche, les sapins ----------

  const CAIRN = { x: 364, y: 291 };
  const STONES_MIN = 6;
  const STONES_MAX = 13;
  let stones = STONES_MIN;
  let tumble = null;    // les pierres qui roulent quand il s'écroule
  const fx = { flag: -99, cairn: -99, glace: -99, bord: -99, scope: -99 };
  // Une pierre du cairn, dans le style du dessin : un galet un peu irrégulier, éclairé en haut à gauche, son
  // ombre en bas, un reflet, le trait d'encre, et un bourrelet de neige posé dessus.
  const STONE_TONES = [["#a9a6c2", "#7d7899", "#5c5878"], ["#bdb8d0", "#8f8aa9", "#6a6585"], ["#9893b2", "#6f6a8c", "#4f4b6b"]];
  function stoneShape(c, x, y, w, h, i) {
    c.beginPath();
    for (let k = 0; k <= 12; k += 1) {
      const a = (k % 12) / 12 * TAU;
      const r = 1 + (frac(i * 3.7 + (k % 12) * 1.31) - 0.5) * 0.12;
      const px = x + Math.cos(a) * w * r;
      const py = y + Math.sin(a) * h * r * (Math.sin(a) > 0 ? 1.05 : 0.95);
      if (k === 0) c.moveTo(px, py);
      else {
        const pa = ((k - 0.5) % 12) / 12 * TAU;
        c.quadraticCurveTo(x + Math.cos(pa) * w * r * 1.02, y + Math.sin(pa) * h * r * 1.02, px, py);
      }
    }
    c.closePath();
  }
  function stone(c, x, y, w, h, i) {
    const [light, base, dark] = STONE_TONES[i % 3];
    c.save();
    stoneShape(c, x, y, w, h, i);
    c.fillStyle = base;
    c.fill();
    c.save();
    c.clip();
    // L'ombre en bas à droite, le côté éclairé en haut à gauche.
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(x + w * 0.35, y + h * 0.75, w * 1.05, h * 0.75, -0.15, 0, TAU);
    c.fill();
    c.fillStyle = light;
    c.beginPath();
    c.ellipse(x - w * 0.3, y - h * 0.45, w * 0.7, h * 0.55, -0.2, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, 0.55)";
    c.beginPath();
    c.ellipse(x - w * 0.5, y - h * 0.2, w * 0.16, h * 0.18, -0.4, 0, TAU);
    c.fill();
    c.restore();
    stoneShape(c, x, y, w, h, i);
    c.strokeStyle = INK;
    c.lineWidth = 1.1;
    c.stroke();
    // La neige : un bourrelet bosselé sur le dessus, bleuté dessous.
    const sw = w * (0.55 + frac(i * 2.3) * 0.2);
    const sx = x - w * 0.12 + (frac(i * 4.1) - 0.5) * w * 0.3;
    const sy = y - h * 0.72;
    c.beginPath();
    c.moveTo(sx - sw, sy + h * 0.25);
    c.quadraticCurveTo(sx - sw * 0.9, sy - h * 0.55, sx - sw * 0.3, sy - h * 0.45);
    c.quadraticCurveTo(sx, sy - h * 0.85, sx + sw * 0.4, sy - h * 0.5);
    c.quadraticCurveTo(sx + sw * 1.05, sy - h * 0.4, sx + sw, sy + h * 0.25);
    c.quadraticCurveTo(sx + sw * 0.5, sy + h * 0.5, sx, sy + h * 0.3);
    c.quadraticCurveTo(sx - sw * 0.5, sy + h * 0.5, sx - sw, sy + h * 0.25);
    c.closePath();
    c.fillStyle = "#fbfdff";
    c.fill();
    c.strokeStyle = "rgba(40, 46, 90, 0.55)";
    c.lineWidth = 0.7;
    c.stroke();
    c.restore();
  }
  function drawCairn(c, t) {
    const g = gust(t);
    c.save();
    c.lineJoin = "round";
    let y = CAIRN.y;
    let top = y;
    const wobble = t - fx.cairn < 0.6 ? Math.sin((t - fx.cairn) * 40) * (0.6 - (t - fx.cairn)) * 3 : 0;
    for (let i = 0; i < stones; i += 1) {
      const w = 9 - i * 0.45 + frac(i * 3.3) * 2;
      const h = 3.2 + frac(i * 5.7) * 1.2;
      const x = CAIRN.x + (frac(i * 1.9) - 0.5) * 2.4 + wobble * (i / stones);
      stone(c, x, y - h, w, h * 1.08, i);
      y -= h * 1.7;
      top = y;
    }
    // Le fanion planté dedans : il claque au vent, plus fort dans les rafales (et quand on le secoue).
    const pole = top - 26;
    c.strokeStyle = "#4b3424";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(CAIRN.x, top + 2);
    c.lineTo(CAIRN.x, pole);
    c.stroke();
    const shake = t - fx.flag < 1.5 ? 1 - (t - fx.flag) / 1.5 : 0;
    const flutter = 1.4 + g * 2 + shake * 4;
    c.fillStyle = "#e0402e";
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(CAIRN.x, pole);
    const len = 14 + g * 3;
    for (let i = 0; i <= 6; i += 1) {
      const u = i / 6;
      c.lineTo(CAIRN.x - len * u, pole + 3 * u + Math.sin(t * (9 + g * 8) - u * 5) * flutter * u);
    }
    for (let i = 6; i >= 0; i -= 1) {
      const u = i / 6;
      c.lineTo(CAIRN.x - len * u, pole + 9 - 3 * u + Math.sin(t * (9 + g * 8) - u * 5 + 0.4) * flutter * u);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#fff6e0";
    c.font = `700 6px ${Maps.SIGN}`;
    c.textAlign = "center";
    c.fillText("K", CAIRN.x - 5, pole + 7.5 + Math.sin(t * 9 - 2) * flutter * 0.3);
    c.restore();
    // Les pierres d'un cairn écroulé dévalent vers les nuages.
    if (tumble) {
      const age = t - tumble.at;
      if (age > 3) tumble = null;
      else {
        c.fillStyle = "#8c8aa8";
        c.strokeStyle = INK;
        c.lineWidth = 1;
        for (const p of tumble.stones) {
          const x = CAIRN.x + p.vx * age;
          const yy = CAIRN.y - p.h + p.vy * age + 0.5 * 600 * age * age;
          if (yy > H) continue;
          c.beginPath();
          c.ellipse(x, yy, 4, 3, age * p.spin, 0, TAU);
          c.fill();
          c.stroke();
        }
      }
    }
  }

  // Les sapins au bord du sentier : les frôler fait tomber leur neige (pas plus d'une fois toutes les 6 s).
  const TREES = [
    { x: 578, base: 352, top: 286 }, { x: 606, base: 352, top: 300 }, { x: 545, base: 528, top: 407 }, { x: 720, base: 420, top: 290 },
    { x: 688, base: 542, top: 474 }, { x: 726, base: 542, top: 500 }, { x: 917, base: 560, top: 446 }, { x: 962, base: 560, top: 482 },
    { x: 1012, base: 560, top: 524 }, { x: 1118, base: 522, top: 406 }, { x: 1068, base: 488, top: 456 }, { x: 1238, base: 546, top: 412 },
  ];
  const TREE_LINES = ["Flomp.", "Le sapin s'est secoué.", "De la neige dans le cou.", "Il était chargé, celui-là.", "Brr !"];
  const shook = new Map();
  function brushTrees(person, t) {
    const b = person.body;
    if (!b.aisle || b.hop || Math.hypot(b.vx, b.vy) < 30) return;
    const lane = laneOf(b);
    for (const tree of TREES) {
      if (Math.abs(b.x - tree.x) > 26 || Math.abs(lane - tree.base) > 24) continue;
      if (t - (shook.get(tree) ?? -99) < 6) continue;
      shook.set(tree, t);
      sfx("crunch", tree.x, tree.base, 0.35);
      const h = tree.base - tree.top;
      for (let i = 0; i < 14; i += 1) {
        const y = tree.top + h * (0.15 + 0.7 * Math.random());
        puff(tree.x + (Math.random() - 0.5) * h * 0.5 * (1 - (y - tree.top) / h + 0.3), y, {
          kind: "snow", vx: (Math.random() - 0.5) * 40, vy: 10 + Math.random() * 30, fall: 260, life: 0.8 + Math.random() * 0.5,
          r: 1 + Math.random() * 1.6, alpha: 0.95, floor: tree.base,
        });
      }
      puff(tree.x, tree.base - 4, { kind: "veil", vx: 0, vy: -8, life: 1.2, r: 8, grow: 2, alpha: 0.4 });
      if (person.isMe && frac(t) < 0.5) say(`tree-${person.id}`, b.x, headY(person) - 16, TREE_LINES[hash(person.id + Math.floor(t)) % TREE_LINES.length], t, { dur: 1.8 });
    }
  }

  // Les stalactites sous la corniche (dessinées par-dessus : elles tintent et tombent quand on les frappe d'en dessous).
  const ICICLES = [[322, 318, 30], [328, 320, 22], [334, 324, 16], [341, 330, 10]];
  let lastLedgeFall = -1;
  function ledgeFall(t) {
    // Une petite plaque poudreuse se détache du rebord, par bouffées espacées et au même instant pour tous.
    const beat = Math.floor(t / 37);
    if (beat === lastLedgeFall) return;
    lastLedgeFall = beat;
    if ((beat + 2) % 3 !== 0 || t % 37 > 2) return;
    const [x, y, len] = ICICLES[(beat * 7) % ICICLES.length];
    for (let i = 0; i < 8; i += 1) puff(x + (i - 3.5) * 2, y + len, {
      kind: "ice", vx: (i - 3.5) * 13, vy: 24 + (i % 3) * 8, fall: 90, life: 1.3 + (i % 3) * 0.2,
      r: 1.1 + (i % 2) * 0.7, alpha: 0.82, floor: 580,
    });
  }
  function drawIcicles(c, t) {
    const age = t - fx.glace;
    const shiver = age < 0.8 ? Math.sin(age * 60) * (0.8 - age) * 2 : 0;
    c.save();
    c.lineJoin = "round";
    ICICLES.forEach(([x, y, len], i) => {
      const l = age < 6 && i % 2 === 0 ? len * (0.35 + 0.65 * smooth(1, 6, age)) : len;
      const sx = x + shiver * (i % 2 ? 1 : -1);
      const g = c.createLinearGradient(sx, y, sx, y + l);
      g.addColorStop(0, "rgba(230, 246, 255, .95)");
      g.addColorStop(1, "rgba(160, 205, 255, .7)");
      c.fillStyle = g;
      c.strokeStyle = "rgba(90, 100, 170, .8)";
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(sx - 2.6, y);
      c.lineTo(sx + 2.6, y);
      c.lineTo(sx + 0.3, y + l);
      c.closePath();
      c.fill();
      c.stroke();
      // Un reflet qui glisse.
      c.fillStyle = `rgba(255, 255, 255, ${0.5 + 0.5 * Math.sin(t * 1.4 + i)})`;
      c.fillRect(sx - 0.8, y + 2, 1, l * 0.4);
    });
    c.restore();
  }

  // ---------- La longue-vue ----------

  // Ce qu'on voit au bout, une vue par appui (dans l'ordre, sans répétition jusqu'au bout de la liste).
  const VIEWS = [
    { map: "kafville", fx: 0.5, fy: 0.55, zoom: 0.42, text: "Kafville, tout en bas. D'ici, ils ont l'air sages." },
    { map: "plage", fx: 0.45, fy: 0.62, zoom: 0.4, text: "La plage. Une serviette n'a pas bougé depuis l'été." },
    { wink: "coucou", text: "Sur le pic d'en face, quelqu'un te fait coucou." },
    { map: "station", fx: 0.5, fy: 0.5, zoom: 0.45, text: "La Station. Ils font la queue pour la raclette." },
    { map: "oasis", fx: 0.5, fy: 0.55, zoom: 0.42, text: "L'Oasis. Il y fait quarante degrés de plus." },
    { wink: "yeti", text: "Sur la crête… Non. Rien. Tu n'as rien vu." },
  ];
  const MOON_VIEW = { wink: "lune", text: "La Lune. Elle fait semblant de ne pas te voir." };
  const pictures = new Map();
  function picture(view) {
    const art = Maps[view.map]?.art;
    const src = art && Object.values(art)[0];
    if (!src) return null;
    if (!pictures.has(src)) {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
      pictures.set(src, image);
    }
    const image = pictures.get(src);
    return image.complete && image.naturalWidth ? image : null;
  }
  let look = null;      // ma visée : { view, at, end }
  let lookCount = 0;
  function startLook(t) {
    const dark = sky().light < 0.35;
    const views = VIEWS.filter((v) => !v.map || Maps[v.map]?.art);
    const view = dark && lookCount % 3 === 0 ? MOON_VIEW : views[lookCount % views.length];
    lookCount += 1;
    if (view.map) picture(view);
    look = { view, at: t, end: null };
  }
  function drawView(c, view, cx, cy, r, t, s) {
    const x0 = cx - r;
    const y0 = cy - r;
    if (view.map) {
      const image = picture(view);
      c.fillStyle = "#aac4ec";
      c.fillRect(x0, y0, r * 2, r * 2);
      if (image) {
        const sw = image.naturalWidth * view.zoom;
        const sh = sw;
        const sx = clamp(image.naturalWidth * view.fx - sw / 2, 0, image.naturalWidth - sw);
        const sy = clamp(image.naturalHeight * view.fy - sh / 2, 0, image.naturalHeight - Math.min(sh, image.naturalHeight));
        c.drawImage(image, sx, sy, sw, Math.min(sh, image.naturalHeight - sy), x0, y0, r * 2, r * 2 * Math.min(1, (image.naturalHeight - sy) / sh));
      }
      // L'air qui sépare : un voile bleuté, et la nuit, le noir.
      c.fillStyle = "rgba(190, 210, 255, .16)";
      c.fillRect(x0, y0, r * 2, r * 2);
      if (s.light < 0.9) {
        c.fillStyle = `rgba(10, 14, 46, ${0.6 * (1 - s.light)})`;
        c.fillRect(x0, y0, r * 2, r * 2);
      }
      return;
    }
    const night = view.wink === "lune";
    const g = c.createLinearGradient(0, y0, 0, y0 + r * 2);
    g.addColorStop(0, night ? "#070b26" : "#3a7ce8");
    g.addColorStop(1, night ? "#232a62" : "#cfe6ff");
    c.fillStyle = g;
    c.fillRect(x0, y0, r * 2, r * 2);
    if (night) {
      for (let i = 0; i < 40; i += 1) {
        c.fillStyle = `rgba(255, 255, 255, ${0.4 + 0.4 * Math.sin(t * 2 + i)})`;
        c.fillRect(x0 + frac(i * 3.1) * r * 2, y0 + frac(i * 7.7) * r * 2, 1.5, 1.5);
      }
      const mx = cx + 20;
      const my = cy - 10;
      const mr = r * 0.62;
      const mg = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      mg.addColorStop(0, "#fffbe8");
      mg.addColorStop(1, "#d8cfae");
      c.fillStyle = mg;
      c.beginPath();
      c.arc(mx, my, mr, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(150, 140, 120, .35)";
      for (const [u, v, k] of [[-0.3, -0.2, 0.18], [0.25, 0.1, 0.12], [-0.05, 0.35, 0.1], [0.35, -0.35, 0.08], [-0.45, 0.2, 0.07]]) {
        c.beginPath();
        c.arc(mx + u * mr, my + v * mr, k * mr, 0, TAU);
        c.fill();
      }
      // Ses yeux à demi fermés… et un coup d'œil de temps en temps.
      const peek = mod(t, 6) < 0.6;
      c.strokeStyle = "#5a5040";
      c.lineWidth = 3;
      c.lineCap = "round";
      for (const ex of [-0.22, 0.22]) {
        c.beginPath();
        if (peek) c.arc(mx + ex * mr, my - 0.08 * mr, 5, 0, TAU);
        else c.arc(mx + ex * mr, my - 0.1 * mr, 9, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
      }
      return;
    }
    // Le pic d'en face, et dessus, quelqu'un.
    c.fillStyle = "#e9e4ff";
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x0 - 10, y0 + r * 2 + 10);
    c.lineTo(cx - 10, cy - 40);
    c.lineTo(cx + 40, cy + 10);
    c.lineTo(cx + 90, cy - 10);
    c.lineTo(x0 + r * 2 + 10, y0 + r * 2 + 10);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#a9a4dc";
    c.beginPath();
    c.moveTo(cx - 10, cy - 40);
    c.lineTo(cx + 40, cy + 10);
    c.lineTo(cx + 10, cy + 140);
    c.lineTo(cx - 60, cy + 150);
    c.closePath();
    c.fill();
    if (view.wink === "coucou") {
      const who = Maps.IMG?.kafky || Maps.IMG?.bonroi;
      const wave = Math.sin(t * 7) * 0.25;
      if (who) {
        c.save();
        c.translate(cx - 10, cy - 38);
        c.rotate(wave);
        c.drawImage(who, -38, -76, 76, 76);
        c.restore();
      }
      // Un drapeau planté à côté.
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx + 30, cy);
      c.lineTo(cx + 30, cy - 70);
      c.stroke();
      c.fillStyle = "#ffd23e";
      c.beginPath();
      c.moveTo(cx + 30, cy - 70);
      c.lineTo(cx + 66, cy - 62 + Math.sin(t * 8) * 4);
      c.lineTo(cx + 30, cy - 52);
      c.closePath();
      c.fill();
      c.stroke();
      return;
    }
    // Le yéti : il passe derrière la crête, vite, et c'est fini.
    const age = t - look.at;
    const k = clamp((age - 1.2) / 1.6, 0, 1);
    if (k > 0 && k < 1) {
      const yx = cx + 120 - 260 * k;
      const yy = cy - 18 + (cx + 40 - yx) * 0.0;
      c.fillStyle = "#f4f2ff";
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(yx, yy - 30, 18, 30, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(yx - 8, yy - 62, 12, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = "#6c6aa0";
      c.fillRect(yx - 16, yy - 66, 10, 7);
      c.fillStyle = INK;
      c.fillRect(yx - 14, yy - 64, 2, 2);
      c.fillRect(yx - 10, yy - 64, 2, 2);
    }
  }
  function drawScope(ctx, t, s) {
    if (!look) return;
    const fadeIn = smooth(0, 0.45, t - look.at);
    const fadeOut = look.end ? 1 - smooth(look.end, look.end + 0.35, t) : 1;
    const k = fadeIn * fadeOut;
    if (look.end && t > look.end + 0.4) {
      look = null;
      return;
    }
    const cx = 640;
    const cy = 330;
    const r = 210;
    const g = gust(t);
    const dx = Math.sin(t * 1.9) * 2 * (0.4 + g) + Math.sin(t * 5.3) * g;
    const dy = Math.cos(t * 1.4) * 1.6 * (0.4 + g);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.beginPath();
    ctx.rect(-10, -10, W + 20, H + 20);
    ctx.arc(cx, cy, r, 0, TAU, true);
    ctx.fillStyle = "rgba(6, 8, 18, .94)";
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.clip();
    drawView(ctx, look.view, cx + dx, cy + dy, r + 8, t, s);
    // La mise au point, au début : un voile de brume qui se dissipe.
    const haze = 1 - smooth(0.15, 1.1, t - look.at);
    if (haze > 0.01) {
      ctx.fillStyle = `rgba(214, 226, 248, ${0.85 * haze})`;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    const v = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
    v.addColorStop(0, "rgba(0, 0, 0, 0)");
    v.addColorStop(1, "rgba(0, 0, 0, .6)");
    ctx.fillStyle = v;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    // Le réticule, discret.
    ctx.strokeStyle = "rgba(255, 255, 255, .35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      ctx.moveTo(cx + a * 18, cy + b * 18);
      ctx.lineTo(cx + a * 40, cy + b * 40);
    }
    ctx.stroke();
    ctx.restore();
    // La bague en laiton.
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#a86f2a";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.arc(cx, cy, r + 11, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255, 220, 150, .6)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, -2.6, -1.7);
    ctx.stroke();
    ctx.font = `700 22px ${Maps.SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(6, 8, 18, .9)";
    ctx.strokeText(look.view.text, cx, cy + r + 40);
    ctx.fillStyle = "#fff6e0";
    ctx.fillText(look.view.text, cx, cy + r + 40);
    ctx.font = `500 13px ${Art()?.FONT || "sans-serif"}`;
    ctx.fillStyle = "rgba(255, 246, 224, .7)";
    ctx.fillText("↓ autre vue · ← → pour lâcher", cx, cy + r + 68);
    ctx.restore();
  }

  // ---------- Ce que fait chacun ----------

  const SUMMIT_LINES = {
    bord: ["Le vide. Il te regarde aussi.", "Les nuages, très loin dessous.", "Un bloc de neige est parti. Pas toi.", "Pas un pas de plus.", "Le bout du monde. C'est ici."],
    flag: ["Il claque.", "Le fanion du sommet. Personne ne sait qui l'a planté.", "K. Comme Kafmonde. Ou comme Kaillou."],
    cairn: ["Une pierre de plus.", "Le cairn grandit.", "Chacun pose la sienne.", "Il penche un peu, non ?"],
    fall: ["Il s'est écroulé.", "Trop haut. On recommence.", "Les pierres sont parties dans les nuages."],
    glace: ["Ding.", "Les stalactites tintent.", "De la glace qui chante."],
    scope: ["Clic.", "La longue-vue grince.", "Voyons voir."],
    top: ["Le sommet.", "Plus haut, il n'y a que le ciel.", "Tout en haut. Enfin."],
    bench: ["Assis au bout du monde.", "Le banc est froid. La vue, non.", "On respire."],
  };
  const used = new Map();
  function lineFor(kind, person) {
    const key = `${kind}|${person.id}`;
    const n = used.get(key) ?? hash(person.id);
    used.set(key, n + 1);
    const list = SUMMIT_LINES[kind];
    return list[n % list.length];
  }
  const onSummit = (b) => !b.aisle && SUMMIT.includes(b.ground) && !b.sit;
  const summitSpot = (b) => (onSummit(b) && Math.abs(b.vx) < 60 ? (b.ground === EDGE ? "bord" : b.ground === CAIRN_TOP ? "flag" : b.ground === SCOPE ? "scope" : null) : null);

  function useSummit(person, kind, t) {
    const b = person.body;
    const sayIt = (text) => say(`spot-${person.id}`, b.x, headY(person) - 16, text, t, { dur: 2.2 });
    if (kind === "bord") {
      fx.bord = t;
      sfx("whoosh", 330, 300, 0.5);
      puff(328, 296, { kind: "chunk", vx: -30 - Math.random() * 30, vy: -20, fall: 600, life: 2.2, r: 4 + Math.random() * 2, spin: 3 });
      for (let i = 0; i < 10; i += 1) puff(326 + Math.random() * 10, 294, { kind: "snow", vx: -40 - Math.random() * 60, vy: -Math.random() * 40, fall: 300, life: 1.4, r: 1 + Math.random(), alpha: 0.9 });
      sayIt(lineFor("bord", person));
    } else if (kind === "flag") {
      fx.flag = t;
      sfx("flap", CAIRN.x, 260, 0.5);
      sayIt(lineFor("flag", person));
    } else if (kind === "scope") {
      fx.scope = t;
      window.KafRecits?.cue("sommet", "vue", person);
      sfx("creak", 516, 240, 0.4);
      if (person.isMe) {
        if (look && !look.end) sfx("pop", 516, 240, 0.3);
        startLook(t);
      } else sayIt(lineFor("scope", person));
    }
  }
  function useBack(person, spot, t) {
    const b = person.body;
    const sayIt = (text) => say(`spot-${person.id}`, b.x, headY(person) - 16, text, t, { dur: 2.2 });
    if (spot.id === "glace") {
      fx.glace = t;
      sfx("clink", 330, 320, 0.5);
      ICICLES.forEach(([x, y, len], i) => {
        if (i % 2) return;
        puff(x, y + len * 0.6, { kind: "ice", vx: (Math.random() - 0.5) * 20, vy: 20, fall: 700, life: 1.4, r: 2 + len * 0.08, spin: 6, alpha: 0.95 });
      });
      sayIt(lineFor("glace", person));
    } else if (spot.id === "cairn") {
      fx.cairn = t;
      if (stones >= STONES_MAX) {
        tumble = { at: t, stones: Array.from({ length: stones - STONES_MIN }, (_, i) => ({ vx: -30 - frac(t + i) * 80, vy: -60 - frac(t * 2 + i) * 80, h: 8 + i * 5, spin: 4 + i })) };
        stones = STONES_MIN;
        sfx("crunch", CAIRN.x, CAIRN.y, 0.6);
        sayIt(lineFor("fall", person));
      } else {
        stones += 1;
        sfx("thunk", CAIRN.x, CAIRN.y, 0.35);
        sayIt(lineFor("cairn", person));
      }
    }
  }

  const watch = A.watcher();
  const keysHeld = new Map();
  const walkStep = new Map();
  function people(crowd, t, dt) {
    watch(crowd, {
      sit: (person, ground) => {
        if (ground !== BENCH) return;
        sfx("creak", person.body.x, BENCH.y1, 0.35);
        if (person.isMe) say(`bench-${person.id}`, person.body.x, headY(person) - 16, lineFor("bench", person), t, { dur: 2.2 });
        greet(person, t + 1.2);
      },
      land: (person, ground) => {
        if (SUMMIT.includes(ground) && person.isMe && (person.body.landSpeed || 0) > 200 && t - (walkStep.get(`top-${person.id}`) ?? -99) > 30) {
          walkStep.set(`top-${person.id}`, t);
          say(`spot-${person.id}`, person.body.x, headY(person) - 16, lineFor("top", person), t, { dur: 2 });
        }
        if (SUMMIT.includes(ground) || ground === BENCH || ground === FLOOR) {
          for (let i = 0; i < 6; i += 1) puff(person.body.x + (Math.random() - 0.5) * 10, ground.y1, { kind: "snow", vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 30, fall: 300, life: 0.6, r: 0.8 + Math.random() * 0.8, alpha: 0.9, floor: ground.y1 });
        }
      },
    });
    for (const person of crowd) {
      const b = person.body;
      const k = b.k || 0;
      const was = keysHeld.get(person.id) || 0;
      keysHeld.set(person.id, k);
      const pressed = (key) => Boolean(k & key) && !(was & key);
      // ↓ sur la pointe (bord, fanion, longue-vue) ; ↑ au fond du sentier (stalactites, cairn).
      if (pressed(KEY.down)) {
        const kind = summitSpot(b);
        if (kind) useSummit(person, kind, t);
      }
      if (pressed(KEY.up) && atBack(b)) {
        const spot = backSpotAt(b.x);
        if (spot) useBack(person, spot, t);
      }
      brushTrees(person, t);
      // Les pas dans la neige, et la neige soulevée par les pas.
      const s = sizeOf(person);
      const moving = Math.hypot(b.vx, b.vy) > 30;
      if (moving && ((b.aisle && !b.hop) || (onSummit(b) && b.ground))) {
        leaveMark(person.id, b.x, b.aisle ? laneOf(b) : b.y, s, t);
        if (t - (walkStep.get(person.id) ?? -99) > 0.22) {
          walkStep.set(person.id, t);
          puff(b.x - Math.sign(b.vx || 0) * 6 * s, (b.aisle ? laneOf(b) : b.y) - 1, { kind: "snow", vx: -b.vx * 0.15, vy: -20 * s, fall: 200, life: 0.5, r: 0.8 * s + 0.4, alpha: 0.8, floor: b.aisle ? laneOf(b) : b.y });
        }
      }
      breathe(person.id, feetX(person) + (b.d || 1) * 6 * s, headY(person) + topOf(person) * s * 0.25, b.d || 1, s, t);
      // Penché face au vent sur la pointe ; un peu sur le sentier.
      const g = gust(t);
      person.windLean = b.sit ? 0 : onSummit(b) || b.ground === BENCH ? 0.1 * g : b.aisle && laneOf(b) < 380 ? 0.04 * g : 0;
    }
    // Ma visée : elle finit si je bouge ou quitte la longue-vue (ou au bout d'un moment).
    const me = crowd.find((p) => p.isMe);
    if (look && !look.end && me) {
      const b = me.body;
      if (b.k & (KEY.left | KEY.right | KEY.up | KEY.jump) || b.ground !== SCOPE || t - look.at > 16) look.end = t;
    }
  }

  // ---------- Le dessin ----------

  function paintBack(ctx) {
    const image = img().decor;
    if (!image) {
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(0, 390, W, H - 390);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
  }

  let lastT = null;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    // Revenu d'un onglet caché : un seul pas (pas de rattrapage), tout le reste suit l'horloge commune.
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    lastCrowd = crowd;
    const now = performance.now();
    const s = sky();
    stepParts(dt, t);
    if (window.WorldMaps.desktop) ledgeFall(t);
    blowSnow(t, dt);
    people(crowd, t, dt);
    drawBirds(ctx, t, s, crowd);
    farClouds(ctx, t, s);
    drawMarks(ctx, t);
    drawIcicles(ctx, t);
    drawCairn(ctx, t);
    hikers(ctx, t, dt, now, s);
    drawParts(ctx, ["drift", "veil", "snow", "chunk", "ice"]);
    if (Maps.desktop) {
      // La pointe devient un belvédère partagé : une constellation s'allume au-dessus du petit groupe.
      const visitors = crowd.filter((p) => onSummit(p.body) && p.body.x > 340 && p.body.x < 560);
      if (visitors.length >= 3) {
        const x = visitors.reduce((n, p) => n + p.body.x, 0) / visitors.length;
        const y = Math.min(...visitors.map((p) => headY(p))) - 18;
        ctx.save(); ctx.globalAlpha = .55 + .35 * Math.sin(t * 2.4); ctx.strokeStyle = "#e7f4ff"; ctx.fillStyle = "#fff2bb"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x - 4, y - 5); ctx.lineTo(x + 5, y + 1); ctx.lineTo(x + 15, y - 7); ctx.stroke();
        for (const [dx, dy] of [[-15, 0], [-4, -5], [5, 1], [15, -7]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 1.7, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    }
  }

  function animateFront(ctx, t, crowd) {
    // Les sapins et la butte repassent devant ceux qui marchent derrière eux.
    overFigures(ctx, figures(crowd));
    drawParts(ctx, ["breath"]);
    nearClouds(ctx, t, sky());
  }
  // Le soir, les gens sont repeints par-dessus les lumières : ce qui passe devant eux est effacé de ce calque-là.
  function hideFront(ctx, t) {
    overFigures(ctx, figures(lastCrowd));
    nearClouds(ctx, t, sky());
  }

  // Après le voile de la nuit : le ciel étoilé et l'aurore (derrière le décor), puis la longue-vue, les bulles et la flèche.
  function animateLight(ctx, t, s) {
    nightSky(ctx, t, s);
    // La lentille de la longue-vue accroche la lumière quand quelqu'un s'en sert.
    const age = t - fx.scope;
    if (age >= 0 && age < 1) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, 535, 230, 18, 0.8 * (1 - age), "255, 240, 200");
      ctx.restore();
    }
    if (Maps.desktop && age >= 0 && age < 2.2) {
      // La longue-vue accroche une étoile filante dans son champ pendant deux secondes après utilisation.
      const k = age / 2.2;
      ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * k) * (1 - k * .35); ctx.strokeStyle = "#fff3c4"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(506 + k * 52, 220 + k * 22); ctx.lineTo(516 + k * 52, 224 + k * 22); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(516 + k * 52, 224 + k * 22, 2, 0, TAU); ctx.fill(); ctx.restore();
    }
    bubbles.draw(ctx, t);
    hint(ctx, t);
    drawScope(ctx, t, s);
  }

  // La flèche jaune au-dessus de ma tête : ↓ sur la pointe (bord, fanion, longue-vue, banc, ou redescendre), ↑ au fond.
  function hint(ctx, t) {
    const me = lastCrowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b || look || Math.abs(b.vx) > 60 || (b.aisle && Math.abs(b.vy) > 30)) return;
    const y = headY(me) - 22 + Math.sin(t * 6) * 4;
    if (atBack(b)) A.chip(ctx, b.x, y, -1);
    else if (!b.aisle && b.ground && !b.sit && (SUMMIT.includes(b.ground) || b.ground === BENCH)) A.chip(ctx, b.x, y, 1);
  }

  function leave() {
    parts.length = 0;
    marks.length = 0;
    breathAt.clear();
    lastMark.clear();
    keysHeld.clear();
    for (const person of lastCrowd) person.windLean = 0;
    look = null;
    lastT = null;
  }

  Maps.define({
    id: "sommet",
    name: "Le Sommet",
    art: { decor: "/assets/monde/sommet/sommet.webp?v=1" },
    spawn: { x: 1250, y: 562, d: -1 },
    walls: [340, W - 14],  // pas plus loin : au-delà, la corniche surplombe le vide
    surfaces,
    climbs: [ZONE],
    depth: (y, body) => scaleAt(y ?? body.y),
    wind,
    // Tout le sol est de la neige : les pas crissent (app.js).
    steps: "snow",
    sky: { colors: ["#2a63d8", "#5d9ff0", "#c4e2ff", "#ffe6c4"], bottom: 460 },
    exits: [
      // Le sentier de crête, au premier plan à droite : retour au haut des Pistes.
      { side: "right", to: BACK_TO, get spawn() { return Maps[BACK_TO]?.fromSommet; } },
    ],
    // Où arrive celui qui vient du haut des Pistes : au premier plan du sentier, à droite.
    fromPiste: { x: 1250, y: 562, d: -1 },
    gust,
    paintBack,
    animate,
    animateFront,
    hideFront,
    animateLight,
    leave,
  });
})();
