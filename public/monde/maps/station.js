/* La Station — le village de la station de ski, en haut du télésiège. Le décor est une illustration
   (assets/monde/station/station.webp) dont le ciel vert est découpé : le vrai ciel passe derrière. Le siège peint
   à droite en a été effacé et découpé (siege.webp) : c'est lui qui tourne, en plusieurs exemplaires.

   Le télésiège, le même pour tout le monde (horloge commune) : six sièges, un toutes les 6 s, font la boucle.
   Ils arrivent de la traversée (télésiège.js) par le câble du haut, à droite, font le tour de la grande roue par
   devant en descendant au ras de la terrasse (on y débarque tout seul, puis on y embarque), repassent derrière la
   roue et la cabine, et repartent par le câble du bas vers la traversée. Chaque siège est une plateforme mobile
   (physics.js, move) : qui s'y assoit est emporté pour de vrai, et les autres le voient.
   - En arrivant de la traversée (liftLanding, hors de l'écran à droite), on est assis sur le prochain siège ; au
     passage de la terrasse, on en descend tout seul (UNLOAD).
   - ↓ sur la terrasse quand un siège passe à hauteur (BOARD) : on saute dedans. Il passe derrière la roue, repart à
     droite, et la traversée commence (Maps.telesiege.boardDown).

   Ce qui vit : la fumée des cheminées, les fenêtres chaudes le soir (lumieres.webp), les lanternes et le réverbère qui
   s'allument un par un au crépuscule (avec un raté), les guirlandes du balcon, du toit et du sapin, la neige qui
   tombe, les stalactites qui gouttent, les paquets de neige qui glissent des toits, la buée, les empreintes qui
   s'effacent lentement, les petits nuages de neige quand on atterrit.
   Deux bandes de skieurs rentrent des pistes, skis sur l'épaule : Solène et Bertrand s'installent sur la terrasse de
   gauche puis repartent skier ; Jo et Kevin prennent la terrasse de droite puis redescendent en télésiège. Leurs
   conversations ne se répètent pas (un paquet battu sur l'horloge commune). La liftière veille dans sa cabine.
   La nuit (sky.js), chacun va se coucher à son heure : les terrasses se vident, un couche-tard monte parfois seul,
   et la liftière somnole.
   Ce qui sert (↓, la flèche jaune le dit) : la porte du chalet (↑ au pied des marches, qui sont en légère profondeur
   comme au Supermarché : on les monte vers le fond, et ↑ encore en haut, on entre ; ↓ redescend. On longe la façade
   au pied des marches sans les monter ; vers
   maps/chalet.js), les tables des terrasses (un chocolat chaud), les parasols (on y rebondit, leur neige
   tombe), les fenêtres, les jardinières et les lanternes du balcon, les cheminées, le réverbère, le grand sapin, la
   barrière, le panneau des pistes, la cabine, le siège, et la neige elle-même (un ange). S'asseoir (↓) : les
   terrasses, le balcon, les cheminées, le réverbère, le toit de la cabine, le haut de la roue.
   Chemins : neige → marches (↑) → porte ; neige → terrasses (saut) → parasols (rebond) → balcon → toit → cheminées ;
   neige → escalier → plateforme → toit de la cabine → roue. Le bord gauche mène aux Pistes de ski (« piste »). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Physics = window.WorldPhysics;
  const A = window.Appartakaf;
  const Ink = window.Ink;
  const { W, H } = Maps;
  const { KEY } = Physics;
  const { TAU, clamp } = A;
  const INK = Ink.INK;
  const Art = () => window.WorldArt;
  const img = () => Maps.station?.img || {};
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const mod = (a, n) => ((a % n) + n) % n;
  const frac = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, x, y, vol);
  // Le dodo du Kafmonde (sky.js) : qui dort à l'instant t, et la part des gens debout.
  const Sky = () => window.WorldSky;
  const asleep = (seed, t) => Boolean(Sky()?.asleep?.(seed, t));
  const bustle = (t) => Sky()?.bustle?.(t) ?? 1;
  const span = (x1, x2, y, extra = {}) => ({ x1, x2, y1: y, y2: y, ...extra });
  const slope = (x1, y1, x2, y2, extra = {}) => ({ x1, y1, x2, y2, ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => slope(points[i][0], points[i][1], x2, y2, extra));

  // Les cartes voisines : les Pistes de ski à gauche, l'intérieur du chalet, la traversée en télésiège.
  const LEFT_TO = "piste";
  const CHALET_TO = "chalet";
  const LIFT_TO = "telesiege";

  // ---------- Le décor où l'on marche (relevé sur l'illustration, en px de carte) ----------

  const GROUND_Y = 646;
  const GROUND = span(-100, W - 14, GROUND_Y, { solid: true });   // la neige tassée
  // Le bord droit est repoussé (walls) pour que les sièges sortent avec leurs passagers : un mur invisible très
  // haut arrête ceux qui marchent, comme le bord habituel.
  const WALL = span(W - 14, W + 700, -3000, { solid: true });
  const PORCH = span(262, 368, 604, { seat: true, keep: true });    // le perron, devant la porte
  // Les marches de la porte, en légère profondeur (2,5D, physics.js : zone walk) : on passe devant au pied sans
  // les monter ; ↑ au pied y entre et monte vers la porte (on rapetisse un peu, depth), ↓ redescend, ← → de côté
  // entre les rampes. En haut, ↑ encore pousse la porte (la sortie « top » vers le chalet). STEPS : le sol prêté aux
  // pieds dans l'escalier (hors de surfaces : personne n'y tombe dessus).
  const STEPS = span(252, 378, GROUND_Y);
  const ENTRY = {
    walk: true, x1: 252, x2: 378, y1: PORCH.y1, y2: GROUND_Y, floor: STEPS,
    edges: (y) => {
      const k = clamp((GROUND_Y - y) / (GROUND_Y - PORCH.y1), 0, 1);
      return [252 + 10 * k, 378 - 10 * k];
    },
  };
  const ENTRY_SHRINK = 0.07;
  const entryDepth = (y) => 1 - ENTRY_SHRINK * clamp((GROUND_Y - y) / (GROUND_Y - PORCH.y1), 0, 1);
  const DOOR_GAP = [290, 350];   // ↑ en haut des marches, entre ces x : on entre
  const TERRACE_L = span(8, 206, 588, { seat: true, keep: true });  // les terrasses, derrière leur barrière
  const TERRACE_R = span(410, 600, 588, { seat: true, keep: true });
  const PARASOL_L = path([[70, 497], [138, 455], [209, 497]], { bounce: 860 });
  const PARASOL_R = path([[435, 499], [503, 462], [568, 499]], { bounce: 860 });
  const BALCONY = span(34, 594, 440, { seat: true, keep: true });  // le balcon de l'étage
  const ROOF = path([[30, 333], [332, 169], [634, 344]]);
  const CHIMNEY_L = span(174, 228, 180, { seat: true });
  const CHIMNEY_R = span(466, 514, 202, { seat: true });
  const LAMP_TOP = span(648, 680, 400, { seat: true });             // le chapeau du réverbère
  const DECK = span(839, 1195, 533, { keep: true });                 // la plateforme du télésiège
  const STAIRS = slope(1042, 533, 1150, GROUND_Y, { stairs: true, seat: true });
  const BOOTH_ROOF = span(872, 997, 408, { seat: true });
  const WHEEL_TOP = span(892, 1158, 316, { seat: true });
  const SNOWY = new Set([GROUND, STEPS, PORCH, BALCONY, ...ROOF, CHIMNEY_L, CHIMNEY_R, DECK, BOOTH_ROOF, WHEEL_TOP, LAMP_TOP, ...PARASOL_L, ...PARASOL_R]);

  // ---------- Le télésiège ----------

  // La grande roue (vue un peu de dessus), le câble d'arrivée (devant, en haut) et celui du départ (derrière, en bas).
  const WHEEL = { x: 1023, y: 345, rx: 145, ry: 32 };
  const UP_Y = 353;
  const DOWN_Y = 372;
  const PULLEY_X = 1187;
  const RIGHT_X = WHEEL.x + WHEEL.rx;
  // Le siège découpé (siege.webp, en px de carte) : la pince sur le câble (gx, gy), l'assise sous la pince (dy), de x1 à x2.
  const SPRITE = { w: 96.1, h: 128.6, gx: 58.2, gy: 9.6 };
  const SEAT = { dy: 96.8, x1: -46, x2: 30 };
  const SEAT_MID = (SEAT.x1 + SEAT.x2) / 2;
  // La boucle : le câble d'arrivée (TA), le tour de roue par devant (TB), par derrière (TC), le départ (le reste).
  const SPEED = 90;
  const TA = 10;
  const TB = 11;
  const TC = 5;
  const LOOP = 36;
  const COUNT = 6;
  const GAP = LOOP / COUNT;
  const DROP = 30;                     // la suspente s'allonge au-dessus de la terrasse
  const SWAY = 0.55;                   // le siège ralentit au ras de la terrasse
  const UNLOAD = TA + TB * 0.25;       // on y débarque
  const BOARD = [TA + TB * 0.42, TA + TB * 0.62];   // on y embarque
  const phaseOf = (k, t) => mod(t + k * GAP, LOOP);
  const ENTER = TA - (W + 60 - RIGHT_X) / SPEED;   // le siège d'arrivée entre dans l'écran

  // Où est la pince du siège dont la phase est u, la rallonge de la suspente, la taille (au fond, plus petit).
  function gripAt(u) {
    if (u < TA) {
      const x = RIGHT_X + SPEED * (TA - u);
      const y = x > PULLEY_X ? UP_Y : WHEEL.y + ((UP_Y - WHEEL.y) * (x - RIGHT_X)) / (PULLEY_X - RIGHT_X);
      return { x, y, drop: 0, s: 1, part: "up" };
    }
    if (u < TA + TB) {
      const v = (u - TA) / TB;
      const a = Math.PI * (v + (SWAY * Math.sin(TAU * v)) / TAU);
      return { x: WHEEL.x + WHEEL.rx * Math.cos(a), y: WHEEL.y + WHEEL.ry * Math.sin(a), drop: DROP * Math.sin(a), s: 1, part: "front", a };
    }
    if (u < TA + TB + TC) {
      const v = (u - TA - TB) / TC;
      const a = Math.PI * (1 + v);
      return { x: WHEEL.x + WHEEL.rx * Math.cos(a), y: WHEEL.y + WHEEL.ry * Math.sin(a), drop: 0, s: 1 - 0.12 * Math.sin(Math.PI * v), part: "back", a };
    }
    const x = RIGHT_X + SPEED * (u - TA - TB - TC);
    const y = x < RIGHT_X + 22 ? WHEEL.y + ((DOWN_Y - WHEEL.y) * (x - RIGHT_X)) / 22 : DOWN_Y;
    return { x, y, drop: 0, s: 1, part: "down" };
  }
  // Le siège k à l'instant t : sa pince, son assise, son balancement.
  function chairAt(k, t) {
    const u = phaseOf(k, t);
    const g = gripAt(u);
    // Il se balance un peu en route, et tangue quand il quitte le câble pour la roue (et l'inverse).
    const jolt = (at) => {
      const k2 = mod(u - at, LOOP);
      return k2 < 5 ? 0.09 * Math.exp(-k2 * 1.1) * Math.sin(k2 * 5) : 0;
    };
    const angle = 0.025 * Math.sin(t * 0.9 + k * 1.7) + jolt(TA) - jolt(TA + TB + TC);
    return { k, u, ...g, angle, seatX: g.x, seatY: g.y + g.drop + SEAT.dy * g.s };
  }
  const CHAIRS = Array.from({ length: COUNT }, (_, k) => ({
    x1: SEAT.x1, x2: SEAT.x2, y1: 0, y2: 0, seat: true, keep: true, chair: k,
    move: (t) => {
      const c = chairAt(k, t);
      return [c.seatX, c.seatY];
    },
  }));
  const chairOf = (body) => (body.ground && body.ground.chair !== undefined ? body.ground.chair : null);
  const onChair = (body) => chairOf(body) !== null;
  const inBoard = (u) => u >= BOARD[0] && u <= BOARD[1];

  const surfaces = [
    GROUND, WALL, PORCH, TERRACE_L, TERRACE_R, ...PARASOL_L, ...PARASOL_R, BALCONY, ...ROOF, CHIMNEY_L, CHIMNEY_R,
    LAMP_TOP, DECK, STAIRS, BOOTH_ROOF, WHEEL_TOP, ...CHAIRS,
  ];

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
  const WARM = "255, 190, 100";
  const LAMP = "255, 222, 140";
  const SMOKE = "232, 232, 242";
  const BREATH = "245, 250, 255";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, x, y, text, t, extra);
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  const above = (person) => person.body.y - topOf(person) - 34;

  // Des morceaux de l'illustration, découpés une fois (à la résolution × 2), pour repasser devant ce qui est derrière.
  // shapes : rectangles [x, y, w, h] ou ellipses { x, y, rx, ry } ; keep(r, g, b, x, y) trie les pixels (facultatif).
  function cutout(shapes, keep) {
    const image = img().decor;
    if (!image) return null;
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    for (const s of shapes) {
      const [a, b, c, d] = Array.isArray(s) ? [s[0], s[1], s[0] + s[2], s[1] + s[3]] : [s.x - s.rx, s.y - s.ry, s.x + s.rx, s.y + s.ry];
      x1 = Math.min(x1, a); y1 = Math.min(y1, b); x2 = Math.max(x2, c); y2 = Math.max(y2, d);
    }
    x1 = Math.floor(x1); y1 = Math.floor(y1);
    const w = Math.ceil(x2 - x1);
    const h = Math.ceil(y2 - y1);
    const canvas = document.createElement("canvas");
    canvas.width = w * 2;
    canvas.height = h * 2;
    const c = canvas.getContext("2d", { willReadFrequently: Boolean(keep) });
    c.scale(2, 2);
    c.translate(-x1, -y1);
    c.beginPath();
    for (const s of shapes) {
      if (Array.isArray(s)) c.rect(...s);
      else {
        c.moveTo(s.x + s.rx, s.y);
        c.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, TAU);
      }
    }
    c.clip();
    c.drawImage(image, 0, 0, W, H);
    if (keep) {
      const data = c.getImageData(0, 0, canvas.width, canvas.height);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const p = i / 4;
        if (!keep(d[i], d[i + 1], d[i + 2], x1 + (p % canvas.width) / 2, y1 + Math.floor(p / canvas.width) / 2)) d[i + 3] = 0;
      }
      c.putImageData(data, 0, 0);
    }
    return { canvas, x: x1, y: y1, w, h };
  }
  // Un morceau découpé, redessiné seulement dans ces rectangles (ce qui passe derrière lui).
  function over(c, cut, rects) {
    if (!cut || !rects.length) return;
    c.save();
    c.beginPath();
    for (const [x, y, w, h] of rects) c.rect(x, y, w, h);
    c.clip();
    c.drawImage(cut.canvas, cut.x, cut.y, cut.w, cut.h);
    c.restore();
  }
  const luma = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  let cuts = null;
  function makeCuts() {
    if (cuts || !img().decor) return cuts;
    cuts = {
      // La roue, ses poutres, ses piliers, ses lampes, la cabine, et tout le vide entre les piliers (on n'y voit
      // pas un bout de siège entre deux poutres) : devant les sièges qui repassent derrière.
      lift: cutout([{ x: 1023, y: 345, rx: 150, ry: 38 }, [1158, 334, 46, 38], [899, 364, 234, 33], [902, 364, 30, 46], [1092, 364, 39, 172], [994, 372, 44, 52], [1060, 392, 44, 44], [900, 364, 232, 172], [867, 402, 136, 134], [834, 527, 364, 42]]),
      // Les barrières de la plateforme (le bois sombre, la neige de la main courante), sans la cabine ni le pilier.
      deckRail: cutout([[834, 482, 364, 54]], (r, g, b, x, y) => {
        const l = luma(r, g, b);
        const bar = (y >= 486 && y <= 501) || (y >= 507 && y <= 521);
        if (x > 1094 && x < 1131 && !bar) return false;
        return (l < 125 && r < g + 30) || (bar && l > 205);
      }),
      // La rampe de l'escalier, côté nous.
      stairRail: cutout([[1026, 458, 145, 190]], (r, g, b, x, y) => {
        const line = 471 + ((x - 1033) * (588 - 471)) / (1153 - 1033);
        return y > line - 9 && y < line + 30 && (luma(r, g, b) < 125 || (y < line + 4 && luma(r, g, b) > 205));
      }),
      // Les barrières des terrasses (bois du chalet, devant les tables).
      terraceRail: cutout([[0, 565, 214, 36], [403, 565, 204, 36]]),
    };
    return cuts;
  }

  // ---------- Particules (fumée, buée, neige soulevée) ----------

  const parts = [];
  function puff(x, y, opts = {}) {
    if (parts.length > 600) return;
    parts.push({
      x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -10, life: 0, max: opts.life ?? 2, r: opts.r ?? 4, grow: opts.grow ?? 3,
      kind: opts.kind || "smoke", alpha: opts.alpha ?? 0.4, fall: opts.fall ?? 0, floor: opts.floor ?? Infinity,
    });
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
      p.y += p.vy * dt;
      if (p.y > p.floor) {
        p.y = p.floor;
        p.vy = 0;
        p.vx *= 0.5;
      }
      if (p.kind === "smoke" || p.kind === "breath" || p.kind === "cloud") p.vx *= 1 - 0.6 * dt;
    }
  }
  function drawParts(c, kinds) {
    for (const p of parts) {
      if (!kinds.includes(p.kind)) continue;
      const k = p.life / p.max;
      if (p.kind === "snow") {
        c.globalAlpha = 0.9 * (1 - k * k);
        c.fillStyle = "#fbfdff";
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + p.grow * k);
      glow(c, p.x, p.y, r, p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.25 + 0.05)), p.kind === "smoke" ? SMOKE : BREATH);
    }
    c.globalAlpha = 1;
  }
  // Un petit nuage de neige (atterrissage, paquet tombé) : des flocons projetés et une brume qui gonfle.
  function snowBurst(x, y, power = 1) {
    const n = Math.round(6 + 14 * power);
    for (let i = 0; i < n; i += 1) {
      const side = Math.random() < 0.5 ? -1 : 1;
      puff(x + side * Math.random() * 10, y - 2, { kind: "snow", vx: side * (40 + Math.random() * 140) * (0.5 + power), vy: -(60 + Math.random() * 160) * (0.5 + power * 0.7), fall: 900, life: 0.5 + Math.random() * 0.5, r: 1 + Math.random() * 1.8, floor: y + 2 });
    }
    for (let i = 0; i < 2 + power * 2; i += 1) {
      const side = i % 2 ? 1 : -1;
      puff(x + side * 6, y - 4, { kind: "cloud", vx: side * (30 + Math.random() * 30), vy: -12, life: 0.9, r: 5 + power * 3, grow: 2.2, alpha: 0.5 });
    }
  }

  // ---------- La neige qui tombe ----------

  // Une neige fine au loin (derrière les gens), quelques gros flocons devant : la même pour tout le monde.
  function drawSnow(c, t, near) {
    const count = near ? 26 : 90;
    c.fillStyle = near ? "rgba(255, 255, 255, .9)" : "rgba(255, 255, 255, .72)";
    for (let i = 0; i < count; i += 1) {
      const seed = i + (near ? 700 : 0);
      const speed = near ? 55 + frac(seed) * 35 : 22 + frac(seed) * 26;
      const r = near ? 1.8 + frac(seed * 3) * 1.8 : 0.7 + frac(seed * 3) * 1.2;
      const y = mod(frac(seed * 7) * (H + 40) + t * speed, H + 40) - 20;
      const x = mod(frac(seed * 13) * (W + 80) - t * speed * 0.25 + Math.sin(t * 0.6 + seed) * 16, W + 80) - 40;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  }

  // ---------- Les cheminées ----------

  const CHIMNEYS = [
    { x: 201, y: 177, rate: 4.5, size: 6.5 },
    { x: 490, y: 199, rate: 3.2, size: 5.5 },
  ];
  const smokeDue = CHIMNEYS.map(() => 0);
  const wind = (t) => Math.sin(t * 0.11) * 8 - 9;
  function chimneys(t, dt) {
    CHIMNEYS.forEach((ch, i) => {
      // Une bouffée plus épaisse quand on remet une bûche (de temps en temps, chez tout le monde).
      const log = mod(t + i * 17, 41) < 2.5 ? 2.2 : 1;
      smokeDue[i] += dt * ch.rate * log;
      while (smokeDue[i] >= 1) {
        smokeDue[i] -= 1;
        puff(ch.x + (Math.random() - 0.5) * 6, ch.y, { vx: wind(t) + (Math.random() - 0.5) * 6, vy: -18 - Math.random() * 10, life: 3.6 + Math.random() * 1.8, r: ch.size * (log > 1 ? 1.3 : 1), grow: 3.4, alpha: 0.42 });
      }
    });
  }

  // ---------- Stalactites et paquets de neige ----------

  // [x, haut, longueur, période des gouttes, sol où la goutte tombe]
  const ICICLES = [
    [62, 455, 12, 6.4, 588], [118, 456, 8, 8.2, 588], [176, 455, 14, 7.1, 588], [236, 456, 9, 9.3, 618], [298, 455, 13, 6.6, 604],
    [352, 456, 10, 8.7, 632], [420, 455, 15, 5.9, 588], [470, 456, 9, 7.7, 588], [530, 455, 12, 6.9, 588], [584, 456, 8, 9.1, 588],
    [884, 414, 10, 7.4, 533], [928, 415, 13, 6.2, 533], [972, 414, 9, 8.6, 533],
    [44, 340, 11, 8.0, 440], [612, 350, 9, 7.6, 440],
  ].map(([x, y, len, period, floor], i) => ({ x, y, len, period, floor, phase: frac(i * 9.3) * period }));
  const DRIP = 1400;
  function icicles(c, t) {
    for (const ic of ICICLES) {
      const w = 2.4 + ic.len * 0.16;
      c.beginPath();
      c.moveTo(ic.x - w, ic.y);
      c.quadraticCurveTo(ic.x - w * 0.4, ic.y + ic.len * 0.6, ic.x, ic.y + ic.len);
      c.quadraticCurveTo(ic.x + w * 0.4, ic.y + ic.len * 0.6, ic.x + w, ic.y);
      c.closePath();
      c.fillStyle = "rgba(196, 228, 255, .92)";
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = "rgba(40, 52, 110, .8)";
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, .85)";
      c.fillRect(ic.x - w * 0.45, ic.y + 1, 1.2, ic.len * 0.5);
      const k = (t + ic.phase) % ic.period;
      const tip = ic.y + ic.len;
      if (k < 1) {
        const r = 0.6 + 1.4 * k;
        c.fillStyle = "rgba(210, 236, 255, .95)";
        c.beginPath();
        c.arc(ic.x, tip + r * 0.8, r, 0, TAU);
        c.fill();
      } else {
        const fallT = Math.sqrt((2 * (ic.floor - tip)) / DRIP);
        const f = k - 1;
        if (f < fallT) {
          const y = tip + 2 + 0.5 * DRIP * f * f;
          c.fillStyle = "rgba(210, 236, 255, .95)";
          c.beginPath();
          c.ellipse(ic.x, y, 1.6, 2.4 + f * 3, 0, 0, TAU);
          c.fill();
        } else if (f < fallT + 0.35) {
          const s = (f - fallT) / 0.35;
          c.strokeStyle = `rgba(230, 244, 255, ${0.8 * (1 - s)})`;
          c.lineWidth = 1.2;
          c.beginPath();
          c.ellipse(ic.x, ic.floor - 1, 2 + 9 * s, 1 + 2 * s, 0, 0, TAU);
          c.stroke();
        }
      }
    }
  }

  // Les toits perdent un paquet de neige de temps en temps (horloge commune) : il glisse au bord, bascule, tombe et
  // s'écrase en petit nuage. Qui est dessous le reçoit sur la tête.
  // [bord du toit x, y, sens de la glisse, sol d'arrivée]
  const SLIDES = [
    { x: 40, y: 334, d: -1, floor: 588 },
    { x: 626, y: 344, d: 1, floor: GROUND_Y },
    { x: 876, y: 408, d: -1, floor: 533 },
    { x: 150, y: 270, d: -1, floor: 440, roof: true },
    { x: 520, y: 282, d: 1, floor: 440, roof: true },
    { x: 1160, y: 318, d: 1, floor: 533 },
  ];
  const SLIDE_PERIOD = 23;
  const SLIDE_FALL = 1600;
  function slideAt(t) {
    const n = Math.floor(t / SLIDE_PERIOD);
    const s = SLIDES[Math.floor(frac(n * 3.7) * SLIDES.length)];
    const age = t - n * SLIDE_PERIOD - 4 - frac(n * 1.3) * 8;
    return { n, s, age };
  }
  const slideHit = new Set();
  function slides(c, t, crowd) {
    const { n, s, age } = slideAt(t);
    if (age < 0) return;
    const glideT = 1.4;
    const fallT = Math.sqrt((2 * (s.floor - s.y)) / SLIDE_FALL);
    let x = s.x;
    let y = s.y;
    let tilt = 0;
    if (age < glideT) {
      // Il glisse le long du toit (plus haut, plus lentement), puis s'arrête au bord.
      const k = smooth(0, 1, age / glideT);
      x = s.x - s.d * (1 - k) * (s.roof ? 30 : 18);
      y = s.y - (1 - k) * (s.roof ? 16 : 8);
    } else if (age < glideT + fallT) {
      const f = age - glideT;
      x = s.x + s.d * f * 40;
      y = s.y + 0.5 * SLIDE_FALL * f * f;
      tilt = s.d * f * 6;
    } else {
      const key = `${n}`;
      if (!slideHit.has(key)) {
        slideHit.add(key);
        if (slideHit.size > 20) slideHit.delete(slideHit.values().next().value);
        const fx = s.x + s.d * fallT * 40;
        snowBurst(fx, s.floor, 1.2);
        sfx("crunch", fx, s.floor, 0.45);
        // Celui qui était dessous.
        const hit = crowd.find((p) => Math.abs(p.body.x - fx) < 26 && Math.abs(p.body.y - s.floor) < 8);
        if (hit) {
          say(`slide-${hit.id}`, hit.body.x, above(hit), SLIDE_LINES[n % SLIDE_LINES.length], t, { dur: 2.4 });
          sfx("brr", fx, s.floor, 0.6);
        }
      }
      return;
    }
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.fillStyle = "#fbfdff";
    c.strokeStyle = "rgba(70, 80, 150, .75)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-14, 0);
    c.quadraticCurveTo(-14, -11, -4, -12);
    c.quadraticCurveTo(4, -17, 12, -9);
    c.quadraticCurveTo(17, -2, 12, 2);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  const SLIDE_LINES = ["Brr ! Dans le col.", "Le toit m'a visé.", "Merci, le chalet.", "C'était prévu, ça ?"];

  // ---------- Les guirlandes ----------

  // Des ampoules le long du balcon, du bord du toit et dans le sapin. Ternes de jour ; le soir elles s'allument et
  // scintillent chacune à son rythme.
  const BULB_COLORS = ["255, 80, 80", "255, 210, 70", "90, 200, 255", "120, 240, 140", "255, 140, 230"];
  const GARLANDS = (() => {
    const list = [];
    // Le balcon : une guirlande qui pend d'un poteau à l'autre.
    const posts = [40, 104, 186, 258, 330, 404, 474, 546, 592];
    for (let i = 1; i < posts.length; i += 1) {
      const a = posts[i - 1];
      const b = posts[i];
      for (let j = 0; j < 5; j += 1) {
        const u = (j + 0.5) / 5;
        list.push({ x: a + (b - a) * u, y: 397 + Math.sin(u * Math.PI) * 9 });
      }
    }
    // Sous la neige du toit, des deux côtés.
    for (let j = 0; j <= 16; j += 1) {
      const u = j / 16;
      list.push({ x: 46 + (316 - 46) * u, y: 344 - (344 - 196) * u + Math.sin(u * Math.PI * 8) * 2 });
      list.push({ x: 348 + (620 - 348) * u, y: 196 + (352 - 196) * u + Math.sin(u * Math.PI * 8) * 2 });
    }
    // Le sapin : en spirale, de la pointe au pied.
    for (let j = 0; j < 30; j += 1) {
      const u = j / 29;
      const y = 372 + u * 230;
      const half = 10 + u * 60;
      list.push({ x: 740 + Math.sin(u * 13) * half, y, tree: true, back: Math.cos(u * 13) < -0.3 });
    }
    return list.map((b, i) => ({ ...b, color: BULB_COLORS[i % BULB_COLORS.length], rate: 1.2 + frac(i * 2.1) * 2.6, phase: frac(i * 5.3) * TAU }));
  })();
  function garlandWire(c) {
    c.save();
    c.strokeStyle = "rgba(30, 40, 30, .7)";
    c.lineWidth = 1;
    c.beginPath();
    let last = null;
    for (const b of GARLANDS) {
      if (b.tree) continue;
      if (last && Math.hypot(b.x - last.x, b.y - last.y) < 40) c.lineTo(b.x, b.y);
      else c.moveTo(b.x, b.y);
      last = b;
    }
    c.stroke();
    c.restore();
  }
  function bulbs(c, t, on, off = 0) {
    for (const b of GARLANDS) {
      if (b.back && b.tree) continue;
      const lit = b.tree ? on : on * (1 - off);
      const twinkle = 0.55 + 0.45 * Math.sin(t * b.rate + b.phase);
      c.fillStyle = lit > 0.05 ? `rgba(${b.color}, ${0.5 + 0.5 * lit * twinkle})` : `rgba(${b.color}, .55)`;
      c.beginPath();
      c.arc(b.x, b.y + 1.5, 2.1, 0, TAU);
      c.fill();
    }
  }

  // ---------- Les gens du lieu ----------

  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look, extra = {}) {
    const body = Physics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look, ...extra,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  function pose(n, at, dt) {
    const { body, anim } = n.person;
    body.vx = at.moving ? at.d * 64 : 0;
    if (at.d) body.d = at.d;
    body.sit = Boolean(at.sit);
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(c, n, x, y, s, now) {
    const art = Art();
    if (!art) return;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    art.drawCharacter(c, n.person, 0, 0, now);
    c.restore();
  }
  // Une paire de skis : sur l'épaule (derrière le perso), ou plantée droite dans la neige.
  function drawSkis(c, x, y, d, colors, mode) {
    c.save();
    if (mode === "planted") c.translate(x, y + 6);
    else {
      c.translate(x - d * 4, y - (mode === "sit" ? 18 : 10));
      c.rotate(d * (mode === "sit" ? -0.12 : -0.32));
    }
    for (let i = 0; i < 2; i += 1) {
      const ox = i * 5 - 2;
      c.beginPath();
      c.moveTo(ox - 2.6, 4);
      c.lineTo(ox - 2.6, -88);
      c.quadraticCurveTo(ox - 2.6, -100, ox + 4, -102);
      c.lineTo(ox + 2.6, -88);
      c.lineTo(ox + 2.6, 4);
      c.closePath();
      c.fillStyle = colors[i];
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, .55)";
      c.fillRect(ox - 1.6, -80, 1.2, 70);
    }
    c.fillStyle = "#2a2a3a";
    c.fillRect(-4, -46, 12, 6);
    // Plantés : un peu de neige au pied.
    if (mode === "planted") {
      c.fillStyle = "#f6f9ff";
      c.beginPath();
      c.ellipse(0, 2, 9, 3.5, 0, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  const SKI_COLORS = [["#ff7a1a", "#ffb01f"], ["#3c7bff", "#7ab0ff"], ["#e8384f", "#ff8aa0"], ["#20c08a", "#7ee0b8"], ["#9b5cff", "#c9a5ff"], ["#ffd23e", "#ff9f1c"]];

  // Un trajet en étapes : marcher (walk), sauter (hop), s'asseoir (sit), attendre debout (wait), prendre un siège
  // (ride), absent (off). Chaque étape dit où elle finit ; la durée vient de la vitesse ou est donnée.
  function journey(steps) {
    const keys = [];
    let at = 0;
    let from = steps[0].to;
    for (const step of steps.slice(1)) {
      const dist = Math.hypot(step.to[0] - from[0], step.to[1] - from[1]);
      const dur = step.until !== undefined ? step.until - at : step.dur ?? dist / (step.speed || 64);
      keys.push({ t0: at, t1: at + dur, from, to: step.to, act: step.act, skis: step.skis, chair: step.chair, slot: step.slot });
      at += dur;
      from = step.to;
    }
    return keys;
  }
  function where(keys, tau, n) {
    const key = keys.find((k) => tau >= k.t0 && tau < k.t1) || null;
    if (!key) return { off: true };
    const f = key.t1 > key.t0 ? (tau - key.t0) / (key.t1 - key.t0) : 1;
    const [x0, y0] = key.from;
    const [x1, y1] = key.to;
    const d = Math.sign(x1 - x0) || n.face || 1;
    switch (key.act) {
      case "off": return { off: true };
      case "walk": return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, moving: true, d, skis: key.skis };
      case "hop": {
        const k = smooth(0, 1, f);
        return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k - Math.sin(f * Math.PI) * 30, d, skis: key.skis, air: true };
      }
      case "board": {
        // Le saut dans le siège qui passe : on vise l'assise là où elle sera.
        const c = chairAt(key.chair, n.t0 + key.t1);
        const tx = c.seatX + key.slot;
        const k = smooth(0, 1, f);
        return { x: x0 + (tx - x0) * k, y: y0 + (c.seatY - y0) * k - Math.sin(f * Math.PI) * 26, d: 1, skis: "sit", air: true };
      }
      case "ride": {
        const c = chairAt(key.chair, n.t0 + tau);
        return { x: c.seatX + key.slot, y: c.seatY, sit: true, d: c.part === "back" ? 1 : -1, skis: "sit", ride: c };
      }
      case "sit": return { x: x1, y: y1, sit: true, d: n.face, skis: key.skis };
      default: return { x: x1, y: y1, d: n.face, skis: key.skis };
    }
  }

  // Solène et Bertrand rentrent des pistes (par la gauche), plantent leurs skis, s'installent sur la terrasse de
  // gauche, puis repartent skier. Jo et Kevin prennent la terrasse de droite, puis montent à la plateforme et
  // redescendent en télésiège (Jo sur le siège 0, Kevin sur le suivant, 6 s plus tard : un passager par siège ;
  // 216 s = 6 tours de télésiège).
  const CYCLE = 216;
  const G = -60;
  // Attablés, on est assis sur les chaises de la terrasse : le buste au-dessus de la barrière.
  const SEATED = 572;
  const crew = [
    {
      ...npc("solene", "Solène", { c: 8, e: 1, h: 6, p: persoOf(4) }), skis: SKI_COLORS[2], face: -1, group: 0, off: 108, plant: 222,
      keys: journey([
        { to: [G, GROUND_Y] }, { to: [210, GROUND_Y], act: "walk", skis: "shoulder" }, { to: [210, GROUND_Y], act: "wait", dur: 1.4, skis: "plant" },
        { to: [196, SEATED], act: "hop", dur: 0.7, skis: "planted" }, { to: [196, SEATED], act: "sit", until: 150, skis: "planted" },
        { to: [210, GROUND_Y], act: "hop", dur: 0.7, skis: "planted" }, { to: [210, GROUND_Y], act: "wait", dur: 1.2, skis: "shoulder" },
        { to: [G, GROUND_Y], act: "walk", skis: "shoulder" }, { to: [G, GROUND_Y], act: "off", until: CYCLE },
      ]),
    },
    {
      ...npc("bertrand", "Bertrand", { c: 4, e: 2, h: 3, p: persoOf(1), a: 2 }), skis: SKI_COLORS[1], face: 1, group: 0, off: 108, plant: 240,
      keys: journey([
        { to: [G - 40, GROUND_Y] }, { to: [G - 40, GROUND_Y], act: "wait", dur: 0.6 }, { to: [232, GROUND_Y], act: "walk", skis: "shoulder" },
        { to: [232, GROUND_Y], act: "wait", dur: 1.4, skis: "plant" }, { to: [96, SEATED], act: "hop", dur: 0.8, skis: "planted" },
        { to: [96, SEATED], act: "sit", until: 150.4, skis: "planted" }, { to: [232, GROUND_Y], act: "hop", dur: 0.8, skis: "planted" },
        { to: [232, GROUND_Y], act: "wait", dur: 1, skis: "shoulder" }, { to: [G, GROUND_Y], act: "walk", skis: "shoulder" },
        { to: [G, GROUND_Y], act: "off", until: CYCLE },
      ]),
    },
    {
      ...npc("jo", "Mamie Jo", { c: 11, e: 0, h: 9, p: persoOf(7), a: 3 }), skis: SKI_COLORS[5], face: 1, group: 1, off: 0, plant: 606,
      owl: true,     // Mamie Jo ne dort jamais : la nuit, elle monte parfois seule à sa terrasse
      keys: journey([
        { to: [G, GROUND_Y] }, { to: [588, GROUND_Y], act: "walk", skis: "shoulder" }, { to: [588, GROUND_Y], act: "wait", dur: 1.2, skis: "plant" },
        { to: [440, SEATED], act: "hop", dur: 0.8, skis: "planted" }, { to: [440, SEATED], act: "sit", until: 140, skis: "planted" },
        { to: [596, GROUND_Y], act: "hop", dur: 0.8, skis: "planted" }, { to: [596, GROUND_Y], act: "wait", dur: 1, skis: "shoulder" },
        { to: [1150, GROUND_Y], act: "walk", skis: "shoulder" }, { to: [1042, 533], act: "walk", speed: 46, skis: "shoulder" },
        { to: [1012, 533], act: "walk", skis: "shoulder" }, { to: [1012, 533], act: "wait", until: 159.6, skis: "shoulder" },
        { to: [1012, 533], act: "board", dur: 0.45, chair: 0, slot: -8 }, { to: [1012, 533], act: "ride", until: 172, chair: 0, slot: -8 },
        { to: [G, GROUND_Y], act: "off", until: CYCLE },
      ]),
    },
    {
      ...npc("kevin", "Kevin", { c: 2, e: 3, h: 1, p: persoOf(5) }), skis: SKI_COLORS[3], face: -1, group: 1, off: 0, plant: 622,
      keys: journey([
        { to: [G - 50, GROUND_Y] }, { to: [G - 50, GROUND_Y], act: "wait", dur: 0.8 }, { to: [606, GROUND_Y], act: "walk", skis: "shoulder" },
        { to: [606, GROUND_Y], act: "wait", dur: 1.2, skis: "plant" }, { to: [548, SEATED], act: "hop", dur: 0.8, skis: "planted" },
        { to: [548, SEATED], act: "sit", until: 140.5, skis: "planted" }, { to: [614, GROUND_Y], act: "hop", dur: 0.8, skis: "planted" },
        { to: [614, GROUND_Y], act: "wait", dur: 0.8, skis: "shoulder" }, { to: [1150, GROUND_Y], act: "walk", skis: "shoulder" },
        { to: [1042, 533], act: "walk", speed: 46, skis: "shoulder" }, { to: [1036, 533], act: "walk", skis: "shoulder" },
        { to: [1036, 533], act: "wait", until: 165.6, skis: "shoulder" },
        { to: [1036, 533], act: "board", dur: 0.45, chair: 5, slot: -8 }, { to: [1036, 533], act: "ride", until: 178, chair: 5, slot: -8 },
        { to: [G, GROUND_Y], act: "off", until: CYCLE },
      ]),
    },
  ];
  // Monte-t-il à la Station au tour k ? Pas s'il dort ; la nuit, même un couche-tard n'y vient que de temps en
  // temps (seul, si l'autre dort). Décidé au début du tour, quand il est encore sur les pistes.
  function comes(n, k) {
    n.comes ??= new Map();
    if (!n.comes.has(k)) {
      const t0 = k * CYCLE - n.off;
      if (n.comes.size > 8) n.comes.clear();
      n.comes.set(k, (n.owl || !asleep(n.id, t0)) && frac(k * 0.53 + n.group * 3.1) < bustle(t0) * 1.2 + 0.25);
    }
    return n.comes.get(k);
  }
  // Où en est chacun : son cycle (k), son temps dans le cycle (tau), sa position.
  function crewAt(n, t) {
    const tt = t + n.off;
    const k = Math.floor(tt / CYCLE);
    const tau = tt - k * CYCLE;
    n.t0 = t - tau;
    if (!comes(n, k)) return { off: true, k, tau };
    return { ...where(n.keys, tau, n), k, tau };
  }

  // Ce qu'ils se racontent à table (A, B, A…), en marchant et en attendant le siège. Des paquets battus sur l'horloge
  // commune : aucune ne revient avant d'avoir entendu toutes les autres.
  const TALKS = window.WorldMaps.noel([
    [
      ["Tu as vu ma descente ?", "J'ai vu ta chute.", "C'était une descente. Avec des étapes."],
      ["Un chocolat chaud, s'il vous plaît.", "Il n'y a personne au comptoir.", "Je le commande quand même. Pour la forme."],
      ["La rouge était verglacée.", "La rouge était verte.", "Alors c'est moi qui étais rouge."],
      ["Le chalet est ouvert.", "Il y a une fondue.", "Alors pourquoi on est encore dehors ?"],
      ["J'ai perdu un bâton.", "Où ?", "S'il savait où, il ne serait pas perdu."],
      ["En bas, Gaston fait encore la queue.", "Il n'y a qu'un siège, en bas.", "Il dit que c'est pour mieux connaître Inès."],
      ["On remonte après ?", "On est déjà en haut.", "Alors on redescend pour remonter."],
      ["Mes chaussures sont gelées.", "Et tes pieds ?", "Ils ne m'ont rien dit. C'est mauvais signe."],
      ["Regarde la vue.", "Je vois un sapin.", "C'est ça, la vue. Un grand sapin."],
      ["Le moniteur dit de plier les genoux.", "Je les plie.", "Pas pour t'asseoir dans la neige."],
      ["Tu entends la roue ?", "Elle grince.", "Elle chante. Faux, mais elle chante."],
      ["Encore une piste et on rentre.", "Tu as dit ça il y a trois pistes.", "Et j'avais raison trois fois."],
      ["On partage une raclette ?", "Le serveur racle pour la table du fond.", "On attend qu'il racle pour nous.", "Il racle lentement. C'est de l'art."],
      ["J'ai doublé un enfant de six ans.", "Il était assis.", "Il était quand même devant."],
    ],
    [
      ["Kevin, tu as mis ton casque ?", "Mamie, c'est un bonnet.", "Alors tiens-toi droit."],
      ["En 72, je descendais en jupe.", "Il faisait chaud ?", "Non. J'étais pressée."],
      ["Mamie, tu as fait un saut là-haut.", "Une bosse m'a fait un saut.", "Ça compte pareil."],
      ["Tu reprendras un vin chaud ?", "J'ai quinze ans, Mamie.", "Un chocolat chaud, alors. Avec un peu de vin."],
      ["La neige était meilleure avant.", "Avant quoi ?", "Avant toi. Tu la tasses."],
      ["On prend le télésiège pour redescendre ?", "Les jambes, c'est pour monter.", "C'est toi qui le dis."],
      ["J'ai vu un renard sur la piste.", "C'était le moniteur.", "Il avait une queue rousse.", "C'est son écharpe."],
      ["Ton grand-père skiait sans bâtons.", "Il était doué ?", "Il était tête en l'air. Il les oubliait."],
      ["Ne te penche pas sur le garde-corps.", "Il n'y a pas de garde-corps.", "Raison de plus."],
      ["Tu as froid aux mains ?", "Un peu.", "Moi aussi. Garde tes gants, je prends les tiens."],
      ["La liftière me fait coucou.", "Elle fait coucou à tout le monde.", "À moi, elle le fait mieux."],
      ["Demain, je tente la noire.", "Mamie…", "La noire du vin chaud. Calme-toi."],
      ["Ici on mange quoi, d'habitude ?", "De la neige, si tu tombes.", "Alors j'ai bien mangé."],
      ["Tu as pris des photos ?", "Que de toi qui tombes.", "C'est ça, les souvenirs."],
    ],
  ], [
    [
      ["Tu as vu ma descente ?", "J'ai vu ta chute. Dans le sapin.", "C'était une descente. Avec des décorations."],
      ["Un chocolat de Noël, s'il vous plaît.", "Il n'y a personne au comptoir.", "Je le commande quand même. C'est Noël."],
      ["La rouge était verglacée.", "La rouge était décorée.", "Alors c'est moi qui étais une boule de Noël."],
      ["Le chalet sert de la bûche.", "Et de la fondue.", "Alors pourquoi on est encore dehors ?"],
      ["J'ai perdu un gant.", "Où ?", "Dans la neige. Il fera un cadeau à quelqu'un."],
      ["En bas, Gaston fait encore la queue.", "Il n'y a qu'un siège, en bas.", "Il dit que c'est pour offrir un cadeau à Inès."],
      ["On remonte après ?", "On est déjà en haut.", "Alors on redescend ouvrir les cadeaux."],
      ["Mes chaussures sont gelées.", "Mets-les au pied du sapin.", "Pour le Père Noël ?", "Pour qu'elles dégèlent."],
      ["Regarde la vue.", "Je vois un sapin.", "C'est ça, Noël. Un grand sapin et de la neige."],
      ["Le moniteur porte un bonnet de Père Noël.", "Il a une barbe aussi ?", "Il a de la neige dans la barbe. Ça compte."],
      ["Tu entends la roue ?", "Elle grince.", "Elle chante Vive le vent. Faux, mais elle chante."],
      ["Encore une piste et on rentre réveillonner.", "Tu as dit ça il y a trois pistes.", "Et j'avais raison trois fois."],
      ["J'ai vu un traîneau, cette nuit.", "C'était la dameuse.", "Elle avait des rennes ?", "Elle avait des phares. Dors."],
    ],
    [
      ["Kevin, tu as mis ton bonnet de Noël ?", "Mamie, il a un pompon qui clignote.", "Alors tiens-toi droit, tu brilles."],
      ["En 72, je skiais le jour de Noël.", "Il faisait froid ?", "Non. J'avais trop mangé de bûche."],
      ["Mamie, tu as fait un saut là-haut.", "Une bosse m'a fait un cadeau.", "Ça compte pareil."],
      ["Tu reprendras un vin chaud ?", "J'ai quinze ans, Mamie.", "Un chocolat de Noël, alors. Avec un peu de vin."],
      ["La neige était meilleure les Noëls d'avant.", "Avant quoi ?", "Avant toi. Tu la tasses."],
      ["Qu'est-ce que tu as demandé au Père Noël ?", "Des skis neufs.", "Moi, des genoux neufs."],
      ["J'ai vu un renne sur la piste.", "C'était le moniteur.", "Il avait des bois.", "C'est son bonnet de Noël."],
      ["Ton grand-père skiait en costume de Père Noël.", "Il était doué ?", "Il était rouge. On le voyait de loin."],
      ["Tu as froid aux mains ?", "Un peu.", "Moi aussi. C'est Noël, je te prête mes moufles."],
      ["La liftière me souhaite joyeux Noël.", "Elle le souhaite à tout le monde.", "À moi, elle le souhaite mieux."],
      ["Demain, je tente la noire.", "Mamie… c'est Noël.", "La noire du vin chaud. Calme-toi."],
      ["Ici on mange quoi, pour Noël ?", "De la bûche. Et de la neige, si tu tombes.", "Alors j'ai bien réveillonné."],
    ],
  ]);
  const WALKS = window.WorldMaps.noel([
    ["Une terrasse ! Enfin.", "On pose les skis et on souffle.", "Mes cuisses demandent une chaise.", "Je ne sens plus mes orteils. C'est normal ?"],
    ["Allez Kevin, le chalet !", "On s'assoit cinq minutes.", "J'ai de la neige jusque dans les poches.", "Plus vite, Mamie veut sa table."],
  ], [
    ["Une terrasse ! Et un sapin !", "On pose les skis et on souffle. C'est Noël.", "Mes cuisses demandent une chaise et une bûche.", "Je ne sens plus mes orteils. C'est Noël, c'est normal ?"],
    ["Allez Kevin, le chalet ! Il y a de la bûche !", "On s'assoit cinq minutes près du sapin.", "J'ai de la neige jusque dans mes cadeaux.", "Plus vite, Mamie veut son vin chaud."],
  ]);
  const WAITS = window.WorldMaps.noel(["Le siège arrive. Pas de bêtise.", "Bras dedans, Kevin.", "Assis, et on ne gigote pas.", "Le dernier siège avant la nuit."], ["Le siège arrive. Pas de bêtise, c'est Noël.", "Bras dedans, Kevin. Et le bonnet.", "Assis, et on ne gigote pas. Le Père Noël regarde.", "Le dernier siège avant le réveillon."]);
  const decks = new Map();
  function dealt(list, k, salt) {
    const size = list.length;
    const epoch = Math.floor(k / size);
    const id = `${salt}`;
    let deck = decks.get(id);
    if (!deck || deck.epoch !== epoch) {
      const random = Ink.seeded(epoch * 7919 + salt);
      const order = list.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      deck = { epoch, order };
      decks.set(id, deck);
    }
    return list[deck.order[((k % size) + size) % size]];
  }
  const LINE_GAP = 3.6;
  const TALK_EVERY = 24;
  const spoken = new Set();
  function speak(n, at, text, t) {
    say(`pnj-${n.id}`, at.x, at.y - topOf(n.person) - (at.sit ? 18 : 30), text, t, { dur: LINE_GAP - 0.3 });
    sfx("chatter", at.x, at.y, 0.25);
  }
  function once(id) {
    if (spoken.has(id)) return false;
    spoken.add(id);
    if (spoken.size > 80) spoken.delete(spoken.values().next().value);
    return true;
  }
  function chatter(t) {
    for (const group of [0, 1]) {
      const [a, b] = crew.filter((n) => n.group === group);
      const pa = a.at;
      const pb = b.at;
      if (!pa || !pb || pa.off || pb.off) continue;
      const tau = pa.tau;
      const k = pa.k;
      // À table : une conversation toutes les 24 s.
      if (pa.sit && pb.sit && !pa.ride) {
        const start = group ? 15 : 8;
        const slot = Math.floor((tau - start) / TALK_EVERY);
        const inSlot = tau - start - slot * TALK_EVERY;
        if (slot < 0) continue;
        const lines = dealt(TALKS[group], k * 6 + slot, 31 + group * 17);
        const line = Math.floor(inSlot / LINE_GAP);
        if (line >= lines.length || !once(`t${group}-${k}-${slot}-${line}`)) continue;
        const who = line % 2 ? b : a;
        speak(who, who.at, lines[line], t);
        continue;
      }
      // En arrivant (une réplique), en attendant le siège (une autre).
      if (pa.moving && tau < 8 && tau > 2.5 && once(`w${group}-${k}`)) speak(a, pa, dealt(WALKS[group], k, 7 + group), t);
      if (group === 1 && tau > 156 && tau < 159 && once(`s-${k}`)) speak(a, pa, dealt(WAITS, k, 11), t);
      if (group === 1 && pa.ride && tau > 162 && tau < 163 && once(`r-${k}`)) speak(b, pb, k % 2 ? "À demain, la montagne !" : "Mamie, lâche mon bonnet.", t);
    }
  }

  // La liftière, dans sa cabine : on ne voit que le haut d'elle, derrière la vitre. Elle suit les sièges des yeux.
  const LIFTIE = npc("liftiere", "La liftière", { c: 7, e: 1, h: 5, p: persoOf(9) });
  const BOOTH = { x1: 878, x2: 995, y1: 438, y2: 500 };
  let liftieWave = -99;
  function drawLiftie(c, t, now) {
    // Elle va d'une vitre à l'autre, et regarde le siège qui arrive à la terrasse. La nuit, elle somnole.
    const dozing = asleep(LIFTIE.id, t);
    const x = dozing ? 946 : 935 + Math.sin(t * 0.17) * 22;
    const near = dozing ? null : Array.from({ length: COUNT }, (_, k) => chairAt(k, t)).find((ch) => ch.part === "front");
    const d = near ? Math.sign(near.seatX - x) || 1 : 1;
    pose(LIFTIE, { moving: false, d }, 1 / 60);
    LIFTIE.person.anim.asleep = dozing ? 1 : 0;
    const wave = t - liftieWave < 1 ? -Math.abs(Math.sin((t - liftieWave) * 9)) * 4 : 0;
    c.save();
    c.beginPath();
    c.rect(BOOTH.x1, BOOTH.y1, BOOTH.x2 - BOOTH.x1, BOOTH.y2 - BOOTH.y1);
    c.clip();
    c.globalAlpha = 0.92;
    drawPerson(c, LIFTIE, x, 524 + wave, 0.9, now);
    c.restore();
    if (dozing) snooze(c, x + 14, 470, now);
  }
  // Les z qui montent en grossissant au-dessus d'un dormeur.
  function snooze(c, x, y, now) {
    c.save();
    c.font = `800 12px ${Art()?.FONT || "sans-serif"}`;
    c.lineWidth = 3;
    c.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (now / 2400 + i / 3) % 1;
      c.globalAlpha = Math.min(1, p * 4) * (1 - p);
      const zx = x + p * 16 + Math.sin(p * 6 + i) * 3;
      const zy = y - p * 30;
      c.strokeStyle = INK;
      c.strokeText("z", zx, zy);
      c.fillStyle = "#f2f6ff";
      c.fillText("z", zx, zy);
    }
    c.restore();
  }

  // ---------- Empreintes et anges dans la neige ----------

  const prints = [];
  const lastPrint = new WeakMap();
  const PRINT_LIFE = 70;
  function footprints(crowd, t) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.ground || !SNOWY.has(b.ground) || Math.abs(b.vx) < 30 || b.ground.stairs) continue;
      const last = lastPrint.get(person);
      if (last && Math.abs(b.x - last.x) < 15 && Math.abs(b.y - last.y) < 6) continue;
      const foot = !(last?.foot);
      lastPrint.set(person, { x: b.x, y: b.y, foot });
      prints.push({ x: b.x + (foot ? 2 : -2), y: b.y + (foot ? 1.2 : -0.4), at: t, d: Math.sign(b.vx) });
      if (prints.length > 260) prints.shift();
    }
  }
  function drawPrints(c, t) {
    for (let i = prints.length - 1; i >= 0; i -= 1) {
      const p = prints[i];
      const age = t - p.at;
      if (age > PRINT_LIFE || age < 0) {
        prints.splice(i, 1);
        continue;
      }
      // La neige les recouvre doucement.
      const a = 1 - smooth(12, PRINT_LIFE, age);
      if (p.angel) {
        drawAngel(c, p, a);
        continue;
      }
      c.globalAlpha = 0.5 * a;
      c.fillStyle = "#7d86c4";
      c.beginPath();
      c.ellipse(p.x, p.y, 4.4, 1.5, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 0.6 * a;
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.ellipse(p.x - p.d * 1.2, p.y + 0.9, 3.4, 0.8, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  // Un ange dans la neige (vu un peu de dessus) : les ailes, la robe, la tête.
  function drawAngel(c, p, a) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(1, 0.32);
    c.globalAlpha = 0.45 * a;
    c.fillStyle = "#8a93cf";
    for (const side of [-1, 1]) {
      c.beginPath();
      c.ellipse(side * 16, -6, 16, 7, side * -0.5, 0, TAU);
      c.fill();
    }
    c.beginPath();
    c.moveTo(-12, 16);
    c.lineTo(12, 16);
    c.lineTo(6, -10);
    c.lineTo(-6, -10);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(0, -18, 7, 0, TAU);
    c.fill();
    c.restore();
    c.globalAlpha = 1;
  }

  // ---------- La buée, les atterrissages ----------

  const breathAt = new Map();
  function breathe(person, x, y, d, t, cold) {
    const id = person.id;
    const period = 2.6 + (hash(id) % 10) / 10;
    const next = breathAt.get(id) ?? t + (hash(id) % 17) / 10;
    if (t < next) {
      if (!breathAt.has(id)) breathAt.set(id, next);
      return;
    }
    breathAt.set(id, t + period);
    if (y < 0 || y > H || x < -20 || x > W + 20) return;
    for (let i = 0; i < 3; i += 1) {
      puff(x + d * (8 + i * 2), y, { kind: "breath", vx: d * (26 + i * 8) + (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 6, life: 1.1 + i * 0.2, r: 2.2 + i * 0.6, grow: 2.4, alpha: (0.4 + 0.22 * cold) * (1 - i * 0.2) });
    }
  }
  const watch = A.watcher();

  // ---------- Ce qu'on fait avec ↓ ----------

  const SPOTS = [
    { id: "panneau", x1: 14, x2: 66, on: GROUND },
    { id: "table", x1: 80, x2: 200, on: TERRACE_L, table: { x: 146, y: 551 } },
    { id: "porte", x1: 270, x2: 360, on: PORCH },
    { id: "table", x1: 430, x2: 560, on: TERRACE_R, table: { x: 494, y: 551 } },
    { id: "parasol", x1: 8, x2: 80, on: TERRACE_L, parasol: { x: 138, y: 455 } },
    { id: "parasol", x1: 560, x2: 600, on: TERRACE_R, parasol: { x: 503, y: 462 } },
    { id: "fenetre", x1: 136, x2: 192, on: BALCONY, win: { x: 163, y: 360 } },
    { id: "lanterne", x1: 226, x2: 270, on: BALCONY, lamp: 0 },
    { id: "fenetre", x1: 292, x2: 362, on: BALCONY, win: { x: 327, y: 360 } },
    { id: "lanterne", x1: 396, x2: 438, on: BALCONY, lamp: 1 },
    { id: "fenetre", x1: 456, x2: 528, on: BALCONY, win: { x: 492, y: 360 } },
    { id: "jardiniere", x1: 34, x2: 136, on: BALCONY },
    { id: "jardiniere", x1: 528, x2: 594, on: BALCONY },
    { id: "cheminee", x1: 174, x2: 228, on: CHIMNEY_L, chimney: 0 },
    { id: "cheminee", x1: 466, x2: 514, on: CHIMNEY_R, chimney: 1 },
    { id: "reverbere", x1: 640, x2: 688, on: GROUND },
    { id: "sapin", x1: 688, x2: 800, on: GROUND, y: 380 },
    { id: "barriere", x1: 800, x2: 846, on: GROUND },
    { id: "cabine", x1: 839, x2: 990, on: DECK },
    { id: "embarquer", x1: 990, x2: 1195, on: DECK },
  ];
  const spotFor = (body) => (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60 ? null
    : SPOTS.find((s) => s.on === body.ground && body.x >= s.x1 && body.x < s.x2) || null);
  // Un seul passager par siège : pris si quelqu'un d'autre y est assis, ou si un skieur du lieu y monte.
  function taken(k, t, body) {
    if (lastCrowd.some((p) => p.body !== body && chairOf(p.body) === k)) return true;
    return crew.some((n) => {
      const tau = mod(t + n.off, CYCLE);
      return n.keys.some((key) => (key.act === "board" || key.act === "ride") && key.chair === k && tau >= key.t0 - 2 && tau < key.t1);
    });
  }
  // Le siège libre qui passe à hauteur d'embarquement, devant moi (ou null ; taken dit s'il y en a un, mais pris).
  function boardable(body, t, seen) {
    for (let k = 0; k < COUNT; k += 1) {
      const c = chairAt(k, t);
      if (!inBoard(c.u) || Math.abs(body.x - (c.seatX + SEAT_MID)) >= 40) continue;
      if (!taken(k, t, body)) return c;
      if (seen) seen.taken = true;
    }
    return null;
  }
  // Dans combien de secondes le prochain siège libre.
  function nextBoard(t, body) {
    let best = Infinity;
    for (let k = 0; k < COUNT; k += 1) {
      const w = mod(BOARD[0] - phaseOf(k, t), LOOP);
      if (!taken(k, t + w, body)) best = Math.min(best, w);
    }
    return Math.max(1, Math.ceil(best === Infinity ? GAP : best));
  }

  const LINES = window.WorldMaps.noel({
    porte: [
      "« Fermé pour raclette. Revenez fondus. »",
      "Toc toc. « Qui est là ? » « Toi. » « On n'ouvre pas aux gens. »",
      "Une voix : « On repeint l'intérieur. À la fondue. »",
      "« Bientôt ouvert. » Le mot date de l'hiver dernier.",
      "La poignée est gelée. La porte aussi. Le patron aussi.",
      "« Chaussures pleines de neige ? Alors non. »",
      "Ça sent le fromage. C'est tout ce qu'on a le droit de savoir.",
    ],
    table: ["Un chocolat chaud. Sans chocolat. Juste chaud.", "Un vin chaud ? Un jus de neige, plutôt.", "Le serveur est en pause depuis 1987.", "Une tasse fumante. Elle était déjà là.", "Ça réchauffe les mains. Pas le reste."],
    parasol: ["Brr ! Le parasol se secoue.", "Il était chargé, celui-là.", "Un parasol contre la neige. Logique."],
    fenetre: ["Quelqu'un ferme le rideau.", "Une ombre te fait coucou.", "Ça mange de la tartiflette, là-dedans.", "Un chat te regarde. Il ne t'aime pas.", "Buée sur la vitre. Tu y dessines un cœur."],
    lanterne: ["Elle chauffe un peu. Juste assez pour les doigts.", "Une bougie dedans. Elle tient bon.", "Un papillon de nuit en hiver. Courageux."],
    jardiniere: ["Des géraniums gelés. Ils font semblant.", "Des sapins en pot, dans un chalet en sapin.", "De la neige sur les fleurs. Une tarte."],
    cheminee: ["Ça sent le feu de bois.", "Tiède. Les fesses remercient.", "Une bouffée de fumée. Tu toussotes."],
    reverbere: ["Il grésille.", "Il s'allume quand il veut.", "Lampe chaude, mains froides."],
    sapin: ["Brr ! La neige du sapin.", "Elle était perchée. Elle est dans ton cou.", "Le sapin s'est secoué. Pas toi."],
    barriere: ["Elle tient debout grâce à la neige.", "Une barrière. Pour les sapins qui fuguent.", "Un piquet bouge. Il est vivant."],
    cabine: ["Bras dedans en montant, jambes dehors en descendant.", "Le siège ne s'arrête pas. Toi, si.", "Je compte les sièges. Il y en a six. Toujours.", "La roue tourne. Moi aussi, dans ma cabine.", "En bas, Marcel loue des skis. Ici, on les use."],
    cabineNuit: ["« Mmh… six sièges… toujours… »", "Elle dort. La roue, non.", "« Zzz… Bras dedans… »"],
    panneau: ["« ← Pistes de ski. » La neige sent la descente.", "« Pistes de ski : vertes, bleues, rouges, et la noire. »", "Une flèche. Elle ne dit pas jusqu'où."],
    ange: ["Un ange. Un peu tordu.", "Un ange dans la neige. Avec une aile plus courte.", "Tu fais l'ange. La neige fait la tête."],
    off: ["Terminus. Tout le monde descend.", "Pieds sur la planche. Ça tient.", "En haut ! La vue t'attend.", "Bienvenue à la Station."],
  }, {
    porte: [
      "« Fermé pour réveillon. Revenez fondus. »",
      "Toc toc. « Qui est là ? » « Toi. » « On n'ouvre qu'au Père Noël. »",
      "Une voix : « On emballe les cadeaux. À la fondue. »",
      "« Ouvert pour Noël. » Le mot date de l'an dernier.",
      "La poignée est gelée. La guirlande aussi. Le patron aussi.",
      "« Chaussures pleines de neige ? Mets-les sous le sapin. »",
      "Ça sent le fromage et le pain d'épices. C'est tout ce qu'on a le droit de savoir.",
    ],
    cabine: ["Bras dedans en montant, bonnet sur la tête.", "Le siège ne s'arrête pas. Même à Noël.", "Je compte les sièges. Six. Et un traîneau, une fois.", "La roue tourne. Ma guirlande aussi.", "En bas, Marcel loue des skis. Ici, on les offre. Non."],
    cabineNuit: ["« Mmh… six sièges… joyeux Noël… »", "Elle dort, avec son bonnet. La roue, non.", "« Zzz… Bras dedans… cadeaux… »"],
  });
  const used = new Map();
  function lineFor(kind, person) {
    const key = `${kind}|${person.id}`;
    const n = used.get(key) ?? hash(person.id);
    used.set(key, n + 1);
    const list = LINES[kind];
    return list[n % list.length];
  }
  const fx = { tree: [], lamp: -99, fence: -99, mugs: [], curtains: [], lantern: [-99, -99], windowTap: null };

  function useSpot(person, spot, t) {
    const b = person.body;
    const key = `spot-${person.id}`;
    const y = above(person);
    switch (spot.id) {
      case "embarquer": {
        const seen = {};
        const c = boardable(b, t, seen);
        if (!c) {
          say(key, b.x, y, `${seen.taken ? "Celui-là est pris. " : ""}Prochain siège dans ${nextBoard(t, b)} s.`, t, { dur: 2 });
          return;
        }
        // Un petit bond dans le siège : l'atterrissage sur l'assise fait s'asseoir (uses).
        Object.assign(b, { vy: -470, vx: 0, ground: null, sit: false, air: 1, jumped: b.time });
        boarding.set(person, t);
        return;
      }
      case "porte":
        // Le jour où le chalet existe, la porte (exits) s'en charge.
        if (Maps[CHALET_TO]?.name) return;
        fx.door = t;
        sfx("toctoc", 320, 560, 0.7);
        say(key, 320, 470, lineFor("porte", person), t + 0.5, { dur: 3 });
        return;
      case "table": {
        fx.mugs.push({ x: clamp(b.x, spot.table.x - 50, spot.table.x + 50), y: spot.table.y, at: t });
        if (fx.mugs.length > 8) fx.mugs.shift();
        sfx("clink", b.x, b.y, 0.4);
        say(key, b.x, y, lineFor("table", person), t, { dur: 2.6 });
        return;
      }
      case "parasol":
        fx.tree.push({ x: b.x, y: spot.parasol.y + 30, at: t, floor: b.y });
        sfx("brr", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("parasol", person), t + 0.4, { dur: 2.2 });
        return;
      case "fenetre":
        fx.curtains.push({ x: spot.win.x, y: spot.win.y, at: t });
        if (Maps.desktop) fx.windowTap = { x: spot.win.x, y: spot.win.y, at: t };
        sfx("toctoc", spot.win.x, spot.win.y, 0.4);
        say(key, b.x, y, lineFor("fenetre", person), t + 0.6, { dur: 2.6 });
        return;
      case "lanterne":
        fx.lantern[spot.lamp] = t;
        say(key, b.x, y, lineFor("lanterne", person), t, { dur: 2.4 });
        return;
      case "jardiniere":
        for (let i = 0; i < 8; i += 1) puff(b.x, 420, { kind: "snow", vx: (Math.random() - 0.5) * 120, vy: -80 - Math.random() * 80, fall: 900, life: 0.6, r: 1 + Math.random(), floor: 440 });
        sfx("crunch", b.x, b.y, 0.3);
        say(key, b.x, y, lineFor("jardiniere", person), t, { dur: 2.4 });
        return;
      case "cheminee": {
        const ch = CHIMNEYS[spot.chimney];
        for (let i = 0; i < 6; i += 1) puff(ch.x, ch.y, { vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 20, life: 2, r: 7, grow: 3, alpha: 0.6 });
        sfx("steam", ch.x, ch.y, 0.3);
        say(key, b.x, y, lineFor("cheminee", person), t, { dur: 2.2 });
        return;
      }
      case "reverbere":
        fx.lamp = t;
        sfx("buzzer", 663, 425, 0.08);
        say(key, b.x, y, lineFor("reverbere", person), t, { dur: 2 });
        return;
      case "sapin":
        fx.tree.push({ x: b.x, y: spot.y, at: t, floor: b.y });
        sfx("brr", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("sapin", person), t + 0.4, { dur: 2.2 });
        return;
      case "barriere":
        fx.fence = t;
        sfx("clac", b.x, b.y, 0.35);
        say(key, b.x, y, lineFor("barriere", person), t, { dur: 2.2 });
        return;
      case "cabine":
        liftieWave = t;
        say("liftiere", 935, 410, lineFor(asleep(LIFTIE.id, t) ? "cabineNuit" : "cabine", person), t, { dur: 2.8 });
        sfx("toctoc", 935, 470, 0.4);
        return;
      case "panneau":
        sfx("clac", 40, 600, 0.3);
        say(key, b.x, y, Maps[LEFT_TO]?.name ? lineFor("panneau", person) : "« Pistes de ski : bientôt. » On les damera d'abord.", t, { dur: 2.8, big: !Maps[LEFT_TO]?.name, color: "#fff2c4" });
        return;
      default:
    }
  }

  // ---------- Ce que font les persos ----------

  const seen = new WeakMap();
  const boarding = new WeakMap();
  const ride = { go: false, k: null, board: null };
  function uses(t, crowd) {
    for (const person of crowd) {
      const b = person.body;
      const k = chairOf(b);
      const now = { down: Boolean(b.k & KEY.down), sit: b.sit && k !== null, ground: b.ground };
      const was = seen.get(person);
      seen.set(person, now);
      // Sur un siège, on est assis (on ne se promène pas dessus).
      if (k !== null && !b.sit) {
        const c = chairAt(k, t);
        if (c.u < UNLOAD || c.u > UNLOAD + 0.8) Object.assign(b, { sit: true, vx: 0 });
      }
      // Au passage de la terrasse, ceux qui arrivent descendent tout seuls (chez tout le monde, à la même phase).
      if (k !== null && b.sit) {
        const c = chairAt(k, t);
        if (c.u >= UNLOAD && c.u < UNLOAD + 0.6 && (!boarding.has(person) || t - boarding.get(person) > 30)) {
          Object.assign(b, { sit: false, ground: null, vy: 40, vx: 0, air: 1, dropUntil: b.time + 0.6, dropY: b.y });
          if (person.isMe) {
            say(`spot-${person.id}`, b.x, above(person), lineFor("off", person), t + 0.3, { dur: 2.2 });
            sfx("clac", b.x, b.y, 0.5);
          }
          continue;
        }
      }
      // Le bond d'embarquement retombe sur l'assise : on s'y assoit.
      if (boarding.has(person) && t - boarding.get(person) < 1.2) {
        if (k !== null && b.sit !== true) {
          Object.assign(b, { sit: true, vx: 0 });
          sfx("clac", b.x, b.y, 0.5);
        }
      }
      if (!was) continue;
      const pressed = now.down && !was.down;
      if (!pressed || b.sit) continue;
      const spot = spotFor(b);
      if (spot) useSpot(person, spot, t);
      // Dans la neige, loin de tout : un ange.
      else if (b.ground === GROUND && Math.abs(b.vx) < 30 && b.x > 70 && b.x < W - 30) {
        prints.push({ x: b.x, y: b.y + 1, at: t, angel: true });
        snowBurst(b.x, b.y, 0.4);
        sfx("crunch", b.x, b.y, 0.4);
        say(`spot-${person.id}`, b.x, above(person), lineFor("ange", person), t, { dur: 2.2 });
      }
    }
  }
  // Moi : arrivé de la traversée, assis sur le prochain siège ; parti sur un siège qui sort à droite, la traversée.
  function myLift(me, t) {
    const b = me.body;
    const k = chairOf(b);
    if (k === null && b.x > W + 80) {
      // Le siège qui arrive le plus tôt (celui qui vient d'entrer sur le câble d'arrivée, ou le suivant).
      let best = null;
      let wait = Infinity;
      for (let i = 0; i < COUNT; i += 1) {
        const u = phaseOf(i, t);
        const w = u <= ENTER ? ENTER - u : LOOP - u + ENTER;
        if (w < wait && !taken(i, t, b)) { wait = w; best = i; }
      }
      if (best === null) return;
      const c = chairAt(best, t);
      Object.assign(b, { x: c.seatX + SEAT_MID, y: c.seatY, prevX: c.seatX + SEAT_MID, prevY: c.seatY, vx: 0, vy: 0, d: -1, ground: CHAIRS[best], sit: true, air: 0 });
      boarding.delete(me);
      ride.k = best;
      ride.go = false;
      return;
    }
    // Tombé hors de l'écran (sauté d'un siège au loin) : retour au pied de l'escalier.
    if (k === null && (b.y > H + 80 || b.x > W - 6)) {
      Object.assign(b, { x: 1180, y: GROUND_Y - 2, vx: 0, vy: 0, ground: null });
      return;
    }
    if (k !== null) {
      const c = chairAt(k, t);
      // Monté depuis le quai : le Télésiège range les passagers dans l'ordre d'embarquement.
      if (boarding.has(me) && ride.board !== boarding.get(me)) {
        ride.board = boarding.get(me);
        Maps[LIFT_TO]?.boarded?.(t);
      }
      if (c.part === "down" && c.seatX > W + 40) ride.go = true;
    }
  }
  // Onglet en arrière-plan : plus d'images, donc plus d'animate ni de physique. app.js appelle away à la place, une
  // fois par seconde environ. Arrivé par la traversée, on est assis sur le prochain siège et on en descend au passage
  // de la terrasse (la fenêtre est plus large qu'à l'écran : un appel par seconde) ; reparti sur un siège, on suit le
  // siège jusqu'à la sortie de droite, et la traversée commence comme si l'onglet était devant.
  function away(t, crowd) {
    const me = crowd.find((person) => person.isMe);
    if (!me) return;
    const b = me.body;
    myLift(me, t);
    const k = chairOf(b);
    if (k === null || ride.go) return;
    const c = chairAt(k, t);
    Object.assign(b, { x: c.seatX + SEAT_MID, y: c.seatY, prevX: c.seatX + SEAT_MID, prevY: c.seatY, vx: 0, vy: 0 });
    if (b.sit && c.u >= UNLOAD && c.u < UNLOAD + 2.5 && (!boarding.has(me) || t - boarding.get(me) > 30)) {
      Object.assign(b, { sit: false, ground: null, vy: 40, air: 1, dropUntil: b.time + 0.6, dropY: b.y });
    }
  }
  // Debout sur le perron (en sortant du chalet, ou d'un saut) : on est en haut des marches, dans leur profondeur,
  // pour que ↓ redescende vers nous au lieu de rouvrir la porte. Mon état part avec le drapeau climb : les autres suivent.
  function porchToSteps(me) {
    const b = me.body;
    if (b.ground !== PORCH || b.sit || b.climb || Math.abs(b.vy) > 1) return;
    const [lo, hi] = ENTRY.edges(PORCH.y1);
    const x = clamp(b.x, lo, hi);
    Object.assign(b, { climb: true, aisle: true, hop: false, ground: STEPS, x, y: PORCH.y1, lane: PORCH.y1, prevX: x, prevY: PORCH.y1, vx: 0, vy: 0 });
  }
  // Qui est sur un siège qui repasse derrière la roue (ou repart par le câble du fond).
  const behindWheel = (person, t) => {
    const k = chairOf(person.body);
    if (k === null) return false;
    const part = chairAt(k, t).part;
    return part === "back" || part === "down";
  };

  // ---------- Ce qui bouge dans le décor (réactions aux ↓) ----------

  function reactions(c, t) {
    // La neige du sapin (ou du parasol) tombe sur la tête.
    for (let i = fx.tree.length - 1; i >= 0; i -= 1) {
      const f = fx.tree[i];
      const age = t - f.at;
      if (age > 1.6) {
        fx.tree.splice(i, 1);
        continue;
      }
      const fallT = Math.sqrt((2 * Math.max(10, f.floor - 40 - f.y)) / 1600);
      if (age < fallT) {
        const y = f.y + 0.5 * 1600 * age * age;
        c.fillStyle = "#ffffff";
        c.strokeStyle = "rgba(70, 80, 150, .7)";
        c.lineWidth = 1.5;
        for (let k = 0; k < 3; k += 1) {
          c.beginPath();
          c.arc(f.x - 8 + k * 8, y - k * 5, 7 - k, 0, TAU);
          c.fill();
          c.stroke();
        }
      } else if (!f.burst) {
        f.burst = true;
        snowBurst(f.x, f.floor - 46, 0.9);
      }
    }
    // Les tasses fumantes sur les tables.
    for (let i = fx.mugs.length - 1; i >= 0; i -= 1) {
      const m = fx.mugs[i];
      const age = t - m.at;
      if (age > 40) {
        fx.mugs.splice(i, 1);
        continue;
      }
      mug(c, m.x, m.y, t + i, 1 - smooth(34, 40, age));
    }
    // Un rideau qui bouge, une silhouette qui passe.
    for (let i = fx.curtains.length - 1; i >= 0; i -= 1) {
      const f = fx.curtains[i];
      const age = t - f.at;
      if (age > 2.4) {
        fx.curtains.splice(i, 1);
        continue;
      }
      const k = Math.sin((age / 2.4) * Math.PI);
      c.save();
      c.globalAlpha = 0.55 * k;
      c.fillStyle = "#3a1a18";
      c.beginPath();
      c.arc(f.x + Math.sin(age * 2) * 6, f.y - 6, 7, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(f.x + Math.sin(age * 2) * 6, f.y + 14, 11, 14, 0, Math.PI, 0);
      c.fill();
      c.restore();
    }
    // La barrière qui tremble (sa neige tombe).
    if (t - fx.fence < 0.1) for (let i = 0; i < 10; i += 1) puff(700 + Math.random() * 140, 600, { kind: "snow", vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, fall: 900, life: 0.6, r: 1 + Math.random(), floor: GROUND_Y });
  }
  function mug(c, x, y, t, a) {
    c.save();
    c.globalAlpha = a;
    c.fillStyle = "#f4efe6";
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.beginPath();
    c.roundRect(x - 5, y - 10, 10, 10, 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(x + 6, y - 5, 3, -1.2, 1.2);
    c.stroke();
    c.fillStyle = "#6b3a1e";
    c.fillRect(x - 4, y - 9, 8, 2);
    // La vapeur qui ondule.
    c.strokeStyle = "rgba(255, 255, 255, .7)";
    c.lineWidth = 1.4;
    for (let i = 0; i < 2; i += 1) {
      c.beginPath();
      for (let j = 0; j < 8; j += 1) {
        const yy = y - 12 - j * 2.2;
        const xx = x - 2 + i * 4 + Math.sin(t * 3 + j * 0.8 + i) * 2;
        if (j) c.lineTo(xx, yy);
        else c.moveTo(xx, yy);
      }
      c.stroke();
    }
    c.restore();
  }

  // ---------- Le panneau des pistes et l'écriteau de la porte ----------

  // Un poteau planté à gauche, une flèche vers les pistes : devant les gens (on passe derrière).
  function signpost(c) {
    c.save();
    c.lineJoin = "round";
    c.fillStyle = "#6b3f22";
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.rect(36, 560, 7, 88);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(6, 575);
    c.lineTo(20, 562);
    c.lineTo(84, 562);
    c.lineTo(84, 588);
    c.lineTo(20, 588);
    c.closePath();
    c.fillStyle = "#c46a2e";
    c.fill();
    c.stroke();
    c.fillStyle = "#fbfdff";
    c.beginPath();
    c.ellipse(46, 562, 40, 4, 0, Math.PI, 0);
    c.fill();
    c.font = `700 12px ${Maps.SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff4dc";
    c.fillText("PISTES", 50, 576);
    c.restore();
  }
  // L'écriteau pendu à la porte du chalet (sous la vitre), tant qu'il est fermé.
  function signs(c) {
    c.save();
    c.lineJoin = "round";
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (!Maps[CHALET_TO]?.name) {
      c.translate(320, 580);
      c.rotate(Math.sin((performance.now() / 1000) * 1.3) * 0.04);
      c.strokeStyle = "#3a2a1a";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-12, -12);
      c.lineTo(0, -20);
      c.lineTo(12, -12);
      c.stroke();
      c.fillStyle = "#fff2c4";
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(-26, -12, 52, 22, 3);
      c.fill();
      c.stroke();
      c.font = `700 10px ${Maps.SIGN}`;
      c.fillStyle = "#b8321e";
      c.fillText("BIENTÔT", 0, -1);
    }
    c.restore();
  }

  // ---------- Le télésiège à l'écran ----------

  function drawChair(c, ch) {
    const image = img().chair;
    if (ch.x < -120 || ch.x > W + 120) return;
    c.save();
    c.translate(ch.x, ch.y);
    c.scale(ch.s, ch.s);
    // La suspente allongée au-dessus de la terrasse.
    if (ch.drop > 0.5) {
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, ch.drop + 20);
      c.stroke();
      c.strokeStyle = "#3d5ea8";
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.translate(0, ch.drop);
    c.rotate(ch.angle);
    if (image) c.drawImage(image, -SPRITE.gx, -SPRITE.gy, SPRITE.w, SPRITE.h);
    else {
      c.strokeStyle = "#1e2b5a";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, 60);
      c.moveTo(-50, 100);
      c.lineTo(-50, 60);
      c.lineTo(34, 60);
      c.lineTo(34, 100);
      c.stroke();
      c.fillStyle = "#e5363a";
      c.fillRect(-50, 92, 84, 14);
    }
    c.restore();
  }
  const chairRect = (ch) => [ch.x - 64 * ch.s, ch.y - 6, 116 * ch.s, ch.drop + SPRITE.h * ch.s + 8];
  const personRect = (p) => {
    const x = p.body.x + (p.offsetX || 0);
    const y = p.body.y + (p.offsetY || 0);
    const top = topOf(p) + 30;
    return [x - 40, y - top, 80, top + 12];
  };
  // Les poulies du câble d'arrivée et de la roue tournent avec les sièges : des rivets qui défilent sur la roue.
  function wheelTurns(c, t) {
    const turn = (t * SPEED) / WHEEL.rx;
    for (let i = 0; i < 20; i += 1) {
      const a = -turn + (i * TAU) / 20;
      const sin = Math.sin(a);
      if (sin < 0.2) continue;
      const x = WHEEL.x + (WHEEL.rx + 2) * Math.cos(a);
      const y = WHEEL.y + (WHEEL.ry + 2) * sin + 10;
      c.globalAlpha = 0.8 * smooth(0.2, 0.5, sin);
      c.fillStyle = "#5a0f1e";
      c.beginPath();
      c.ellipse(x, y, 2.4 * sin + 0.6, 2.2, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#ff9aa6";
      c.beginPath();
      c.ellipse(x - 0.6, y - 0.8, 1 * sin + 0.2, 0.7, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---------- Le décor ----------

  function paintSky() {}
  function paintBack(ctx) {
    const image = img().decor;
    if (!image) {
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(0, GROUND_Y - 10, W, H - GROUND_Y + 10);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
  }

  let lastT = null;
  let lastCrowd = [];

  function animate(ctx, t, crowd) {
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    lastCrowd = crowd;
    const now = performance.now();
    const cold = A.night();
    const me = crowd.find((p) => p.isMe);
    if (me) myLift(me, t);
    if (me) porchToSteps(me);
    makeCuts();

    drawSnow(ctx, t, false);
    chimneys(t, dt);
    stepParts(dt);
    drawParts(ctx, ["smoke"]);
    wheelTurns(ctx, t);
    garlandWire(ctx);
    chaletAsleep(ctx);
    bulbs(ctx, t, smooth(0.2, 0.6, cold), sleeping());
    icicles(ctx, t);
    signs(ctx);
    footprints(crowd, t);
    drawPrints(ctx, t);
    drawLiftie(ctx, t, now);
    reactions(ctx, t);
    slides(ctx, t, crowd);
    uses(t, crowd);
    // Les atterrissages dans la neige : un petit nuage, plus gros si l'on tombait vite.
    watch(crowd, {
      land: (person, ground) => {
        if (!SNOWY.has(ground) && !ground.bounce) return;
        const k = clamp((person.body.landSpeed || 0) / 1100, 0, 1);
        if (k > 0.25) snowBurst(person.body.x, person.body.y, k);
      },
      bounce: (person) => snowBurst(person.body.x, person.body.y, 0.6),
    });

    // Les sièges : ceux qui repassent derrière la roue (sous le décor découpé), puis ceux de devant.
    const chairs = Array.from({ length: COUNT }, (_, k) => chairAt(k, t));
    const back = chairs.filter((ch) => ch.part === "back" || ch.part === "down");
    for (const ch of back) drawChair(ctx, ch);
    over(ctx, cuts?.lift, back.map(chairRect));

    // Les skieurs : ceux qui sont derrière la roue d'abord.
    for (const n of crew) {
      n.at = crewAt(n, t);
      if (!n.at.off) pose(n, n.at, dt);
    }
    chatter(t);
    for (const n of crew) if (n.at.ride && n.at.ride.part !== "up" && n.at.ride.part !== "front") drawCrew(ctx, n, now, t, cold);
    for (const n of crew) if (n.at.skis === "planted") drawSkis(ctx, n.plant, GROUND_Y, 1, n.skis, "planted");

    const front = chairs.filter((ch) => ch.part === "up" || ch.part === "front");
    for (const ch of front) drawChair(ctx, ch);
    for (const n of crew) if (!n.at.off && !(n.at.ride && (n.at.ride.part === "back" || n.at.ride.part === "down"))) drawCrew(ctx, n, now, t, cold);
    // Ceux qui sont derrière la roue, la barrière des terrasses devant ceux qui y sont assis.
    over(ctx, cuts?.lift, crew.filter((n) => n.at.ride && (n.at.ride.part === "back" || n.at.ride.part === "down")).map((n) => [n.at.x - 40, n.at.y - 90, 80, 100]));
    over(ctx, cuts?.terraceRail, crew.filter((n) => n.at.sit && !n.at.ride).map((n) => [n.at.x - 40, n.at.y - 90, 80, 120]));
    over(ctx, cuts?.deckRail, crew.filter((n) => !n.at.off && !n.at.ride && n.at.y === 533).map((n) => [n.at.x - 40, n.at.y - 90, 80, 100]));

    // La buée des joueurs (à hauteur de bouche).
    for (const person of crowd) {
      const b = person.body;
      if (b.swim || (behindWheel(person, t) && b.x > W)) continue;
      breathe(person, b.x + (person.offsetX || 0), b.y + (person.offsetY || 0) - topOf(person) * 0.52, b.d || 1, t, cold);
    }
  }
  function drawCrew(c, n, now, t, cold) {
    const at = n.at;
    if (at.off || at.x < -80 || at.x > W + 80) return;
    const body = n.person.body;
    // Derrière la roue, les skis du passager dépasseraient au-dessus d'elle : on ne les voit pas.
    const hidden = at.ride && (at.ride.part === "back" || at.ride.part === "down");
    if (!hidden && (at.skis === "shoulder" || at.skis === "plant" || at.skis === "sit")) drawSkis(c, at.x, at.y, body.d || 1, n.skis, at.skis === "sit" ? "sit" : "shoulder");
    drawPerson(c, n, at.x, at.y, 1, now);
    breathe(n.person, at.x, at.y - topOf(n.person) * 0.52, body.d || 1, t, cold);
    // Une tasse fumante devant ceux qui sont attablés.
    if (at.sit && !at.ride) mug(c, at.x + n.face * 20, 551, t + n.face, 1);
  }
  function animateFront(ctx, t, crowd) {
    inFront(ctx, t, crowd);
    drawParts(ctx, ["breath", "snow", "cloud"]);
    drawSnow(ctx, t, true);
    // Les vitres de la terrasse prennent une lueur de bienvenue quand quelqu'un attend le télésiège.
    const waiting = crowd.reduce((n, p) => n + (p.body.x > 836 && p.body.x < 1196 && p.body.y > 490 ? 1 : 0), 0);
    if (waiting && Maps.desktop) {
      const pulse = .12 + .1 * (1 + Math.sin(t * 1.6)) * .5;
      ctx.save(); ctx.globalAlpha = pulse; ctx.fillStyle = "#ffd889";
      for (const x of [870, 1030]) { ctx.beginPath(); ctx.ellipse(x, 414, 24, 10, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (Maps.desktop) {
      // Une tape à la vitre dessine un bref givre en étoile, pile sur la fenêtre touchée.
      const age = t - (fx.windowTap?.at ?? -99);
      if (age >= 0 && age < 1.3) {
        const k = Math.sin(Math.PI * age / 1.3), x = fx.windowTap.x, y = fx.windowTap.y;
        ctx.save(); ctx.globalAlpha = .8 * k; ctx.strokeStyle = "#d8f3ff"; ctx.lineWidth = 1.4;
        for (let i = 0; i < 6; i += 1) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 11 * k, y + Math.sin(a) * 11 * k); ctx.stroke(); }
        ctx.restore();
      }
      // Deux personnes assises à la même table font tinter leurs tasses au même instant.
      for (const [surface, table] of [[TERRACE_L, { x: 146, y: 551 }], [TERRACE_R, { x: 494, y: 551 }]]) {
        const seated = crowd.filter((p) => p.body.sit && p.body.ground === surface);
        if (seated.length < 2) continue;
        const pulse = .45 + .45 * Math.max(0, Math.sin(t * 5));
        ctx.save(); ctx.globalAlpha = pulse; ctx.fillStyle = "#ffe69c";
        for (let i = -1; i <= 1; i += 1) { ctx.beginPath(); ctx.arc(table.x + i * 7, table.y - 7 - Math.abs(i) * 2, 1.6, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    }
  }
  // Ce qui repasse devant les gens : la roue et la cabine devant les passagers qui passent derrière, les barrières
  // devant ceux qui sont sur la plateforme (pas les passagers : on doit voir leur siège), l'escalier et les terrasses.
  function inFront(ctx, t, crowd) {
    signpost(ctx);
    if (!cuts) return;
    const rects = (test) => crowd.filter((p) => test(p)).map(personRect);
    over(ctx, cuts.lift, rects((p) => behindWheel(p, t)));
    over(ctx, cuts.deckRail, rects((p) => {
      const b = p.body;
      if (b.ground === DECK) return true;
      const k = chairOf(b);
      if (k !== null) return false;
      return !b.ground && b.x > 836 && b.x < 1196 && b.y < 536 && b.y > 440;
    }));
    over(ctx, cuts.stairRail, rects((p) => p.body.ground === STAIRS));
    over(ctx, cuts.terraceRail, rects((p) => p.body.ground === TERRACE_L || p.body.ground === TERRACE_R));
  }
  // La nuit, les gens sont repeints par-dessus les lumières : ce qui passe devant eux est effacé de ce calque-là.
  function hideFront(ctx, t) {
    inFront(ctx, t, lastCrowd);
  }

  // ---------- Le soir ----------

  // Le cœur de la nuit (de minuit à 8 h, WorldSky.deepNight) : le chalet dort, ses lumières s'éteignent (fenêtres,
  // lanternes, porte, guirlandes). Le réverbère, le sapin et le télésiège restent allumés. Au rez-de-chaussée, une
  // veilleuse : ses deux fenêtres et la porte gardent une lueur toute faible (NIGHT_LIGHT de la lumière du soir).
  const CHALET_X = 640;
  const NIGHT_LIGHT = 0.2;
  const GROUND_FLOOR = [[100, 490, 130, 80], [440, 490, 100, 80]];
  const sleeping = () => window.WorldSky?.deepNight?.() ?? 0;
  // Les vitres du chalet peintes allumées dans l'illustration : un verre sombre posé dessus quand il dort (la forme
  // vient du calque des lumières).
  let darkGlass = null;
  function chaletAsleep(ctx) {
    const off = sleeping();
    if (off < 0.01) return;
    const lights = img().lights;
    if (!darkGlass && lights?.complete !== false && lights?.width) {
      darkGlass = document.createElement("canvas");
      darkGlass.width = CHALET_X;
      darkGlass.height = H;
      const g = darkGlass.getContext("2d");
      g.drawImage(lights, 0, 0, W, H);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = "#1a2038";
      g.fillRect(0, 0, CHALET_X, H);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#1a2038";
      g.beginPath();
      doorPath(g);
      g.fill();
    }
    if (!darkGlass) return;
    ctx.save();
    ctx.globalAlpha = 0.9 * off;
    ctx.drawImage(darkGlass, 0, 0);
    ctx.restore();
  }

  // Les lampes : chacune s'allume à son heure au crépuscule (seuil de lumière), avec un petit raté au démarrage.
  const LAMPS = [
    { x: 663, y: 425, r: 84, at: 0.66, rgb: LAMP },        // le réverbère
    { x: 248, y: 345, r: 44, at: 0.7, rgb: LAMP, lantern: 0 },  // les lanternes du balcon
    { x: 416, y: 345, r: 44, at: 0.68, rgb: LAMP, lantern: 1 },
    { x: 248, y: 507, r: 46, at: 0.72, rgb: LAMP },        // les lanternes de la porte
    { x: 392, y: 507, r: 46, at: 0.71, rgb: LAMP },
    { x: 1016, y: 404, r: 56, at: 0.64, rgb: LAMP },       // les lampes sous la roue
    { x: 1082, y: 418, r: 50, at: 0.63, rgb: LAMP },
  ];
  const WINDOWS = [[163, 360, 50], [327, 360, 56], [492, 360, 50], [145, 530, 50], [490, 530, 50]];
  function lampLevel(l, i, light, t) {
    const k = smooth(l.at, l.at - 0.12, light);
    // Le raté : en s'allumant, elle clignote deux ou trois fois.
    if (k > 0 && k < 0.6) return Math.sin(t * (23 + i * 3)) > 0.2 ? k : k * 0.2;
    return k;
  }
  // La vitre allumée de la cabine et son halo, sur un calque à part : les sièges qui passent devant (montée,
  // plateforme) y sont découpés, pour qu'ils passent devant la lumière et pas dedans.
  const BOOTH_LIGHT = [850, 400, 160, 140];
  let booth = null;
  function boothLight(ctx, on, t, lights, k) {
    const [bx, by, bw, bh] = BOOTH_LIGHT;
    if (!booth) {
      booth = document.createElement("canvas");
      booth.width = bw;
      booth.height = bh;
    }
    const b = booth.getContext("2d");
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = "source-over";
    b.globalAlpha = 1;
    b.clearRect(0, 0, bw, bh);
    b.translate(-bx, -by);
    b.globalAlpha = on;
    b.drawImage(lights, bx / k, by / k, bw / k, bh / k, bx, by, bw, bh);
    b.globalCompositeOperation = "lighter";
    glow(b, 925, 470, 64, 0.32 * on * (0.94 + 0.06 * Math.sin(t * 3 + 925)), WARM);
    b.globalCompositeOperation = "destination-out";
    b.globalAlpha = 1;
    for (let i = 0; i < COUNT; i += 1) {
      const ch = chairAt(i, t);
      if ((ch.part === "up" || ch.part === "front") && ch.x > bx - 60 && ch.x < bx + bw + 60) drawChair(b, ch);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(booth, bx, by);
  }
  function animateLight(ctx, t, sky) {
    const light = sky.light;
    const on = smooth(0.8, 0.35, light);
    if (on > 0.01) {
      const awake = 1 - sleeping();
      const lights = img().lights;
      if (lights) {
        // Le chalet (à gauche) et le reste, chacun à son niveau.
        const k = W / lights.width;
        ctx.globalAlpha = on * awake;
        if (awake > 0.01) ctx.drawImage(lights, 0, 0, CHALET_X / k, lights.height, 0, 0, CHALET_X, H);
        // La veilleuse du rez-de-chaussée (les fenêtres seules, pas les lanternes).
        ctx.globalAlpha = on * (1 - awake) * NIGHT_LIGHT;
        if (awake < 0.99) for (const [x, y, w, h] of GROUND_FLOOR) ctx.drawImage(lights, x / k, y / k, w / k, h / k, x, y, w, h);
        // Le reste, sauf la vitre de la cabine (boothLight).
        ctx.save();
        ctx.beginPath();
        ctx.rect(CHALET_X, 0, W - CHALET_X, H);
        ctx.rect(...BOOTH_LIGHT);
        ctx.clip("evenodd");
        ctx.globalAlpha = on;
        ctx.drawImage(lights, CHALET_X / k, 0, lights.width - CHALET_X / k, lights.height, CHALET_X, 0, W - CHALET_X, H);
        ctx.restore();
        boothLight(ctx, on, t, lights, k);
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const [x, y, r] of WINDOWS) glow(ctx, x, y, r, 0.32 * on * (x < CHALET_X ? awake : 1) * (0.94 + 0.06 * Math.sin(t * 3 + x)), WARM);
      LAMPS.forEach((l, i) => {
        const k = lampLevel(l, i, light, t) * (l.x < CHALET_X - 40 ? awake : 1);
        const buzz = i === 0 && t - fx.lamp < 0.8 ? (Math.sin(t * 60) > 0 ? 0.3 : 1) : 1;
        const touched = l.lantern !== undefined && t - fx.lantern[l.lantern] < 1.2 ? 1.6 : 1;
        glow(ctx, l.x, l.y, l.r * touched, 0.55 * k * buzz * (0.92 + 0.08 * Math.sin(t * (7 + i))), l.rgb);
      });
      doorGlass(ctx, on * (awake + (1 - awake) * NIGHT_LIGHT), t);
      // Les lampes sur la neige, le reflet des terrasses.
      glow(ctx, 663, GROUND_Y - 2, 110, 0.35 * lampLevel(LAMPS[0], 0, light, t), LAMP, 0.2);
      glow(ctx, 320, GROUND_Y - 4, 160, 0.3 * on * awake, WARM, 0.16);
      glow(ctx, 1040, 534, 140, 0.3 * on, LAMP, 0.16);
      // Les ampoules des guirlandes.
      const bulbOn = smooth(0.75, 0.45, light);
      if (bulbOn > 0.01) {
        GARLANDS.forEach((b) => {
          if (b.back) return;
          const twinkle = 0.55 + 0.45 * Math.sin(t * b.rate + b.phase);
          glow(ctx, b.x, b.y + 1.5, 9, 0.75 * bulbOn * (b.tree ? 1 : awake) * twinkle, b.color);
        });
      }
      ctx.restore();
      // Les ampoules elles-mêmes, nettes par-dessus leur halo.
      bulbs(ctx, t, bulbOn, 1 - awake);
    }
    overlay(ctx, t);
  }

  // La vitre de la porte : ses six carreaux remplis d'une lumière chaude (dessinés, pour ne pas allumer le bois),
  // un halo doux autour, et la lumière qui tombe sur le perron.
  const DOOR_PANES = [[300, 520, 16, 16.5], [321, 520, 17.5, 16.5], [300, 539.5, 16, 15.5], [321, 539.5, 17.5, 15.5]];
  function doorPath(c) {
    for (const [x, y, w, h] of DOOR_PANES) c.roundRect(x, y, w, h, 1.5);
    // L'imposte en demi-lune, coupée par son montant.
    c.moveTo(296, 507.5);
    c.ellipse(320, 507.5, 24, 13.5, 0, Math.PI, Math.PI * 1.47);
    c.lineTo(317.5, 507.5);
    c.closePath();
    c.moveTo(322.5, 507.5);
    c.ellipse(320, 507.5, 24, 13.5, 0, Math.PI * 1.53, 0);
    c.closePath();
  }
  function doorGlass(ctx, on, t) {
    if (on < 0.01) return;
    ctx.globalAlpha = 1;
    const a = on * (0.95 + 0.05 * Math.sin(t * 2.3));
    const fill = ctx.createLinearGradient(0, 494, 0, 556);
    fill.addColorStop(0, `rgba(255, 226, 140, ${0.9 * a})`);
    fill.addColorStop(1, `rgba(255, 170, 70, ${0.8 * a})`);
    ctx.fillStyle = fill;
    ctx.beginPath();
    doorPath(ctx);
    ctx.fill();
    glow(ctx, 320, 528, 44, 0.22 * a, WARM);
    glow(ctx, 320, 604, 52, 0.18 * a, WARM, 0.3);
  }

  // Les bulles et les flèches, au-dessus du voile de la nuit.
  function overlay(ctx, t) {
    bubbles.draw(ctx, t);
    const me = lastCrowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b) return;
    // Mon siège n'est pas encore à l'écran : on me le dit.
    const k = chairOf(b);
    if (k !== null && b.x > W - 10 && chairAt(k, t).part === "up") caption(ctx, "Ton siège arrive à la Station…");
    if (k !== null && chairAt(k, t).part !== "up" && chairAt(k, t).part !== "front") caption(ctx, "Tu redescends. Accroche-toi.");
    // Les marches de la porte : ↑ au pied (on monte) et en haut devant la porte (on entre).
    if (Maps[CHALET_TO]?.name && Math.abs(b.vx) < 60 && !b.sit && !b.hop && b.x >= DOOR_GAP[0] && b.x <= DOOR_GAP[1]
      && ((b.ground === GROUND && !b.climb) || (b.aisle && b.y <= PORCH.y1 + 1))) {
      A.chip(ctx, b.x, b.y - topOf(me) * (b.aisle ? entryDepth(b.y) : 1) - 26 + Math.sin(t * 6) * 4, -1);
      return;
    }
    const spot = spotFor(b);
    if (!spot) return;
    if (spot.id === "embarquer" && !boardable(b, t)) return;
    if (spot.id === "porte" && Maps[CHALET_TO]?.name) return;
    A.chip(ctx, b.x, b.y - topOf(me) - 26 + Math.sin(t * 6) * 4, 1);
  }
  function caption(ctx, text) {
    ctx.save();
    ctx.font = `700 22px ${Maps.SIGN}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(27, 20, 36, .85)";
    ctx.strokeText(text, W - 26, H - 22);
    ctx.fillStyle = "#fffdf6";
    ctx.fillText(text, W - 26, H - 22);
    ctx.restore();
  }

  function leave() {
    parts.length = 0;
    prints.length = 0;
    fx.tree.length = 0;
    fx.mugs.length = 0;
    breathAt.clear();
    ride.go = false;
    ride.k = null;
    ride.board = null;
  }

  Maps.define({
    id: "station",
    steps: (b) => (SNOWY.has(b.ground) && !b.ground.stairs ? "snow" : null),
    name: "La Station",
    art: {
      decor: "/assets/monde/station/station.webp?v=1",
      chair: "/assets/monde/station/siege.webp?v=1",
      lights: "/assets/monde/station/lumieres.webp?v=2",
    },
    spawn: { x: 1100, y: 531, d: -1 },
    surfaces,
    walls: [14, W + 700],
    sky: { colors: ["#6a8fd6", "#a6bfee", "#e4d3ee", "#f4e6f2"], bottom: 400 },
    exits: [
      // Les Pistes de ski, par le bord gauche (elles nous accueillent par leur droite).
      {
        side: "left",
        to: LEFT_TO,
        get spawn() { return Maps[LEFT_TO]?.fromStation || { x: W - 40, y: GROUND_Y - 6, d: -1 }; },
      },
      // La traversée en télésiège : mon siège sort par la droite (une sortie par le bas, ouverte pour moi seul).
      {
        side: "bottom",
        to: LIFT_TO,
        get spawn() { return Maps[LIFT_TO]?.boardDown; },
        get y() { return ride.go ? -1e6 : 1e9; },
      },
      // Le chalet : en haut des marches, ↑ pousse la porte (maps/chalet.js). maskUp : ↑ encore tenu à l'arrivée ne
      // fait pas ressortir aussitôt par la porte d'en face.
      { side: "top", aisle: true, maskUp: true, x1: DOOR_GAP[0], x2: DOOR_GAP[1], y: PORCH.y1 + 1, to: CHALET_TO, get spawn() { return Maps[CHALET_TO]?.fromStation || Maps[CHALET_TO]?.spawn; } },
      // Et ↓ debout sur le perron (le seul instant où l'on y est hors des marches : porchToSteps), comme avant.
      { door: { x: 320, y: 604, w: 70 }, to: CHALET_TO, get spawn() { return Maps[CHALET_TO]?.fromStation || Maps[CHALET_TO]?.spawn; } },
    ],
    climbs: [ENTRY],
    // Dans les marches de la porte, on rapetisse un peu en montant vers elle.
    depth: (y) => (y === null ? 1 : entryDepth(y)),
    // Où arrive celui qui monte en télésiège : hors de l'écran, à droite ; la carte l'assoit sur le prochain siège.
    liftLanding: { x: W + 300, y: 0, d: -1 },
    // En venant des Pistes de ski : au bord gauche, face au chalet.
    fromPiste: { x: 60, y: GROUND_Y - 6, d: 1 },
    // En sortant du chalet : sur le perron, devant la porte.
    fromChalet: { x: 330, y: 604, d: 1 },
    // Pour sound.js : où en sont les sièges (le clac de la pince).
    chairs: (t) => Array.from({ length: COUNT }, (_, k) => chairAt(k, t)),
    paintSky,
    paintBack,
    sceneArrival: t => mod(t - UNLOAD, GAP),
    animate,
    away,
    animateFront,
    hideFront,
    animateLight,
    leave,
  });
})();
