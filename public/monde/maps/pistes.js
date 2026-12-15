/* Le Pied des pistes — tout à gauche de la rue, avant la Gare Kafville : là où la ville s'arrête et où commencent
   les montagnes. Le décor est une illustration (assets/monde/pistes/pistes.webp) dont le ciel est découpé : le vrai
   ciel de jour et de nuit passe derrière.
   Le télésiège, le même pour tout le monde (horloge commune, un tour d'environ 16 s) : son siège (telesiege.webp,
   découpé dans l'illustration) descend le câble depuis le haut de l'écran, passe la poulie et vient se poser sur la
   barre des lampes, sous la grande roue, au ras de la terrasse. Il attend 6 s, repart et remonte le câble jusqu'à
   sortir de l'écran. Une seule place par siège. Le siège est une plateforme mobile (physics.js, move) : qui s'y
   assoit monte pour de vrai, et les autres le voient monter. ↓ sur la terrasse sous le siège à quai : on saute
   dedans ; ↓ assis à quai : on descend. En haut de l'écran, la sortie (UP_TO) mène au Télésiège, la montée ; sans
   cette carte, le siège fait demi-tour et redescend avec ses passagers (une bulle le dit).
   Ce qui vit : la fumée des cheminées, les fenêtres chaudes le soir (lumieres.webp), la poulie et
   le câble qui tournent avec le siège, les stalactites qui gouttent, une dameuse au loin sur la montagne, la buée de chacun dans le froid, les empreintes dans la neige.
   Deux skieurs, Gaston et Inès, montent l'un après l'autre (une place par siège), redescendent, vont s'asseoir
   sous l'abribus et reviennent : leurs conversations ne se répètent pas (un paquet battu sur l'horloge commune). Marcel loue des
   skis au guichet (↓ devant la vitrine : on repart avec une paire sur le dos, ↓ encore : on la rend), le liftier
   veille dans sa cabine. La nuit (sky.js), les skieurs rentrent se coucher (vers la Gare), Marcel aussi, et le
   liftier somnole.
   Ce qui sert (↓, la flèche jaune le dit) : le siège, la cabine du liftier, les planches sous la terrasse, la porte
   du chalet, le guichet, le râtelier à skis, le tonneau de sel, l'affiche de l'abribus, le réverbère, les sapins
   (leur neige tombe sur toi). S'asseoir (↓) : le banc et son dossier, les marches du chalet, le toit de la cabine, le haut de la poulie, les cheminées, les lampes, le tonneau, le siège.
   On ne monte ni ne s'assoit sur les rambardes : celle de la terrasse et la rampe de l'escalier passent même devant
   ceux qui sont derrière (rail-deck.webp, rail-stairs.webp, découpées dans l'illustration) — ceux qui sont sur la
   terrasse, le siège à quai et ses passagers, ceux qui montent l'escalier.
   Chemins : trottoir → escalier → terrasse → siège ; terrasse → toit de la cabine → haut de la poulie ;
   trottoir → comptoir de la vitrine → store (rebond) → toit du chalet → cheminées ; trottoir → banc → dossier → toit de
   l'abribus → réverbère. Le bord droit ramène à la Gare Kafville. */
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
  const img = () => Maps.pistes?.img || {};
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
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
  const GRAVITY = 2700;

  // La carte d'en haut (le domaine skiable), quand elle existera : le télésiège y emmènera.
  const UP_TO = "telesiege";             // la montée en télésiège (sa propre carte)
  const summit = () => Maps[UP_TO] || null;

  // ---------- Le décor où l'on marche (relevé sur l'illustration, en px de carte) ----------

  const GROUND_Y = 618;
  const GROUND = span(0, W, GROUND_Y, { solid: true });          // le trottoir enneigé
  const LANDING = span(80, 190, 428);                             // le palier de la terrasse, en haut de l'escalier
  const DECK = span(190, 282, 428);                               // au-dessus de l'escalier : ↓ y descend
  const BOARD = span(282, 404, 428, { keep: true });              // la plateforme d'embarquement, sous le siège
  const DECK_END = span(404, 546, 428, { keep: true });           // devant la cabine du liftier
  const STAIRS = [
    slope(190, 428, 340, 540, { stairs: true, seat: true }),
    slope(340, 540, 402, GROUND_Y, { stairs: true, seat: true }),
  ];
  const BOOTH_ROOF = span(440, 546, 282, { seat: true });         // le toit de la cabine
  const WHEEL_TOP = span(228, 458, 178, { seat: true });          // le haut de la grande poulie
  const ROOF = [slope(536, 401, 746, 266), slope(746, 266, 966, 408)];
  const CHIMNEY = span(824, 878, 258, { seat: true });
  const CHIMNEY_SMALL = span(569, 617, 327, { seat: true });
  const AWNING = span(676, 861, 418, { bounce: 880 });            // le store rayé rebondit
  const SILL = span(698, 806, 532);                               // le comptoir de la vitrine
  const STEPS = span(600, 680, 588, { seat: true });              // les marches de la porte
  const WALL_LAMP = span(613, 645, 405, { seat: true });
  const LAMP_SMALL = span(940, 972, 462, { seat: true });
  const BARREL = span(946, 990, 570, { seat: true });
  const SHELTER = path([[982, 483], [1002, 472], [1040, 466], [1120, 466], [1162, 471], [1186, 481]]);
  const BENCH = span(1024, 1140, 596, { seat: true });
  const BENCH_BACK = span(1022, 1130, 571, { seat: true });
  const LAMP_BIG = span(1192, 1232, 420, { seat: true });
  const SNOWY = new Set([GROUND, LANDING, DECK, BOARD, DECK_END]);

  // ---------- Le télésiège ----------

  // Le câble de montée de l'illustration (un arc de parabole, relevé pixel par pixel) et celui qui redescend.
  const UP_CABLE = [2.1386e-4, 1.02288, -72.581];
  const DOWN_CABLE = [1.6536e-4, 0.73531, 94.826];
  const cableY = (c, x) => c[0] * x * x + c[1] * x + c[2];
  // Le siège découpé : la pince sur le câble (ox, oy) dans l'image, sa taille en px de carte.
  const SPRITE = { ox: 78.11, oy: 25.24, w: 149.28, h: 176.46, px: 298 / 149.28 };
  // L'assise par rapport à la pince : où l'on s'assoit (dy), de x1 à x2.
  const SEAT = { dx: -6, dy: 122, x1: -56, x2: 46 };
  const BAR = { y1: 135.8, y2: 141.8 };       // la barre de sécurité, dans l'image du siège
  // Le trajet de la pince, du haut (hors de l'écran) jusqu'à quai : le câble, puis elle se décroche, passe devant
  // la poulie et vient rouler sur la barre des lampes, sous la roue.
  const TOP_X = -104;
  const JOIN_X = 226;
  const STOP = { x: 343, y: 283 };
  const ROUTE = (() => {
    const pts = [];
    for (let x = TOP_X; x < JOIN_X; x += 2) pts.push([x, cableY(UP_CABLE, x)]);
    const p0 = [JOIN_X, cableY(UP_CABLE, JOIN_X)];
    const k = 2 * UP_CABLE[0] * JOIN_X + UP_CABLE[1];
    const n = Math.hypot(1, k);
    const p1 = [p0[0] + 34 / n, p0[1] + (34 * k) / n];
    const p2 = [266, STOP.y];
    const p3 = [304, STOP.y];
    for (let i = 0; i <= 48; i += 1) {
      const u = i / 48;
      const v = 1 - u;
      pts.push([0, 1].map((j) => v * v * v * p0[j] + 3 * v * v * u * p1[j] + 3 * v * u * u * p2[j] + u * u * u * p3[j]));
    }
    for (let x = 306; x <= STOP.x; x += 2) pts.push([x, STOP.y]);
    pts.push([STOP.x, STOP.y]);
    const len = [0];
    for (let i = 1; i < pts.length; i += 1) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, len, L: len[len.length - 1], join: len[pts.findIndex(([x]) => x >= JOIN_X)] };
  })();
  // La pince à la distance s du haut du trajet : position et direction.
  function along(s) {
    const { pts, len, L } = ROUTE;
    const d = clamp(s, 0, L);
    let lo = 0;
    let hi = len.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (len[mid] <= d) lo = mid;
      else hi = mid;
    }
    const k = (d - len[lo]) / (len[hi] - len[lo] || 1);
    const [x0, y0] = pts[lo];
    const [x1, y1] = pts[hi];
    const n = Math.hypot(x1 - x0, y1 - y0) || 1;
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, tx: (x1 - x0) / n, ty: (y1 - y0) / n };
  }

  // Le tour (horloge commune) : descente, à quai, montée, là-haut. Un tour d'environ 16 s : qui rate le siège
  // n'attend pas plus de 10 s le suivant.
  const SPEED = 150;                   // px/s sur le câble
  const BRAKE_D = 70;                  // il freine sur les 70 derniers px (et accélère sur les 70 premiers)
  const BRAKE_T = (2 * BRAKE_D) / SPEED;
  const DECEL = (SPEED * SPEED) / (2 * BRAKE_D);
  const RUN = (ROUTE.L - BRAKE_D) / SPEED + BRAKE_T;
  const WAIT = 6;
  const TURN = 0.4;                    // là-haut, hors de l'écran : il fait demi-tour
  const ARRIVE = RUN;                  // à quai
  const DEPART = RUN + WAIT;           // il repart
  const GONE = 2 * RUN + WAIT;         // sorti en haut
  const CYCLE = GONE + TURN;
  function lift(t) {
    const n = Math.floor(t / CYCLE);
    const u = t - n * CYCLE;
    const cruise = RUN - BRAKE_T;
    let s;
    let v;
    let phase;
    if (u < ARRIVE) {
      phase = "down";
      if (u < cruise) { s = SPEED * u; v = SPEED; } else {
        const k = u - cruise;
        s = ROUTE.L - BRAKE_D + SPEED * k - (DECEL * k * k) / 2;
        v = SPEED - DECEL * k;
      }
    } else if (u < DEPART) {
      phase = "stop";
      s = ROUTE.L;
      v = 0;
    } else if (u < GONE) {
      phase = "up";
      const k = u - DEPART;
      if (k < BRAKE_T) { s = ROUTE.L - (DECEL * k * k) / 2; v = -DECEL * k; } else { s = ROUTE.L - BRAKE_D - SPEED * (k - BRAKE_T); v = -SPEED; }
      s = Math.max(0, s);
    } else {
      phase = "top";
      s = 0;
      v = 0;
    }
    return { n, u, s, v, phase, moving: v !== 0 };
  }
  // Le balancement : chaque freinage ou démarrage pousse le siège, qui oscille puis se calme (amorti), plus un
  // petit roulis en route. Calculé, pas simulé : le même chez tout le monde.
  const SWING = { amp: 0.07, w: 3.5, damp: 0.85 };
  const stepResponse = (k) => (k <= 0 ? 0 : 1 - Math.exp(-SWING.damp * k) * (Math.cos(SWING.w * k) + (SWING.damp / SWING.w) * Math.sin(SWING.w * k)));
  function swing(t, state = lift(t)) {
    const { u, n, v } = state;
    // Freinage à l'arrivée (le bas part en avant), arrêt, démarrage (le bas reste en arrière), vitesse de croisière.
    let a = 0;
    a -= 0.85 * stepResponse(u - (RUN - BRAKE_T));
    a += 1 * stepResponse(u - RUN);
    a -= 1 * stepResponse(u - DEPART);
    a += 0.85 * stepResponse(u - DEPART - BRAKE_T);
    return SWING.amp * a + 0.012 * Math.sin(u * 1.9 + n) * (Math.abs(v) / SPEED) + 0.004 * Math.sin(t * 0.7);
  }
  // Où sont la pince, l'angle du siège et l'assise à l'instant t.
  function chairAt(t) {
    const state = lift(t);
    const grip = along(state.s);
    const angle = swing(t, state);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const seatX = grip.x + SEAT.dx * c - SEAT.dy * s;
    const seatY = grip.y + SEAT.dx * s + SEAT.dy * c;
    return { ...state, grip, angle, seatX, seatY, cos: c, sin: s };
  }
  // Un point de l'assise (dx le long du siège) : là où se posent les passagers.
  const onSeat = (chair, dx) => ({ x: chair.seatX + dx * chair.cos, y: chair.seatY + dx * chair.sin });
  // L'assise est une plateforme mobile : posée là où elle est à quai, déplacée par move(t).
  const REST = (() => {
    const grip = along(ROUTE.L);
    return { x: grip.x + SEAT.dx, y: grip.y + SEAT.dy };
  })();
  const CHAIR = {
    x1: REST.x + SEAT.x1 - SEAT.dx, x2: REST.x + SEAT.x2 - SEAT.dx, y1: REST.y, y2: REST.y, seat: true,
    move: (t) => {
      const chair = chairAt(t);
      return [chair.seatX - REST.x, chair.seatY - REST.y];
    },
  };
  const atStation = (state, t) => state.phase === "stop" && state.u < DEPART - 0.5;
  // Le siège sort par la gauche de l'écran : le bord de la carte est repoussé loin (walls), et un mur invisible
  // très haut arrête ceux qui marchent, comme le bord habituel. Seuls les passagers passent.
  const WALL_X = 14;
  const WALL = span(-700, WALL_X, -3000, { solid: true });

  const surfaces = [
    GROUND, WALL, LANDING, DECK, BOARD, DECK_END, ...STAIRS, BOOTH_ROOF, WHEEL_TOP, ...ROOF, CHIMNEY, CHIMNEY_SMALL,
    AWNING, SILL, STEPS, WALL_LAMP, LAMP_SMALL, BARREL, ...SHELTER, BENCH, BENCH_BACK, LAMP_BIG, CHAIR,
  ];

  // ---------- Petits outils de dessin ----------

  // Lueurs et fumée : un dégradé dessiné une fois sur un calque, puis posé.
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

  // ---------- Particules (fumée, buée, neige soulevée, gouttes) ----------

  const parts = [];
  function puff(x, y, opts = {}) {
    if (parts.length > 500) return;
    parts.push({
      x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -10, life: 0, max: opts.life ?? 2, r: opts.r ?? 4, grow: opts.grow ?? 3,
      kind: opts.kind || "smoke", alpha: opts.alpha ?? 0.4, fall: opts.fall ?? 0,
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
      if (p.kind === "smoke" || p.kind === "breath") p.vx *= 1 - 0.4 * dt;
    }
  }
  function drawParts(c, kinds) {
    for (const p of parts) {
      if (!kinds.includes(p.kind)) continue;
      const k = p.life / p.max;
      if (p.kind === "snow") {
        c.globalAlpha = 0.9 * (1 - k);
        c.fillStyle = "#fbfdff";
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + p.grow * k);
      glow(c, p.x, p.y, r, p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.25 + 0.05)), p.kind === "breath" ? BREATH : SMOKE);
    }
    c.globalAlpha = 1;
  }

  // ---------- Les cheminées ----------

  const CHIMNEYS = [
    { x: 851, y: 252, rate: 5, size: 7 },     // la grande, sur le chalet
    { x: 593, y: 320, rate: 3, size: 5 },     // la petite, derrière
    { x: 1106, y: 352, rate: 1.4, size: 3.5 },
    { x: 1203, y: 300, rate: 1.4, size: 3.5 },
    { x: 1001, y: 430, rate: 1, size: 3 },
  ];
  const smokeDue = CHIMNEYS.map(() => 0);
  function chimneys(t, dt) {
    const wind = Math.sin(t * 0.13) * 6 - 6;
    CHIMNEYS.forEach((ch, i) => {
      smokeDue[i] += dt * ch.rate;
      while (smokeDue[i] >= 1) {
        smokeDue[i] -= 1;
        puff(ch.x + (Math.random() - 0.5) * 6, ch.y, { vx: wind + (Math.random() - 0.5) * 6, vy: -16 - Math.random() * 10, life: 3.4 + Math.random() * 1.6, r: ch.size, grow: 3.2, alpha: 0.42 });
      }
    });
  }

  // ---------- Les stalactites ----------

  // [x, haut, longueur, période des gouttes, sol où la goutte tombe]
  const ICICLES = [
    [98, 461, 14, 6.3, GROUND_Y], [128, 462, 8, 8.1, GROUND_Y], [164, 461, 12, 7.2, GROUND_Y],
    [216, 457, 9, 9.4, GROUND_Y], [428, 456, 12, 6.8, GROUND_Y], [472, 456, 17, 5.6, GROUND_Y], [516, 455, 10, 8.8, GROUND_Y],
    [452, 292, 9, 7.7, 428], [500, 293, 13, 6.1, 428], [534, 292, 8, 9.9, 428],
    [956, 414, 15, 6.6, GROUND_Y], [938, 403, 9, 8.4, GROUND_Y], [550, 409, 11, 7.5, 428],
    [994, 486, 10, 7.9, GROUND_Y], [1052, 480, 15, 6.4, GROUND_Y], [1118, 480, 11, 8.6, GROUND_Y], [1174, 486, 9, 7.1, GROUND_Y],
  ].map(([x, y, len, period, floor], i) => ({ x, y, len, period, floor, phase: frac(i * 9.3) * period }));
  const DRIP = 1400;   // px/s² : les gouttes tombent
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
      // La goutte : elle gonfle au bout, tombe, éclabousse la neige.
      const k = ((t + ic.phase) % ic.period);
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

  // ---------- La poulie et le câble qui tournent ----------

  // La roue (vue de dessus, un peu de biais) : son bandeau rouge, de face. Des rivets y défilent avec le câble.
  const WHEEL = { x: 343, y: 202.5, rx: 125, ry: 16.5, band: 21 };
  function wheelTurns(c, chair) {
    const turn = chair.s / WHEEL.rx;
    for (let i = 0; i < 18; i += 1) {
      const a = turn + (i * TAU) / 18;
      const sin = Math.sin(a);
      if (sin < 0.18) continue;
      const x = WHEEL.x + WHEEL.rx * Math.cos(a);
      const y = WHEEL.y + WHEEL.ry * sin + WHEEL.band * 0.55;
      const k = smooth(0.18, 0.45, sin);
      c.globalAlpha = 0.85 * k;
      c.fillStyle = "#5a0f1e";
      c.beginPath();
      c.ellipse(x, y, 2.6 * sin + 0.6, 2.4, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#ff9aa6";
      c.beginPath();
      c.ellipse(x - 0.6, y - 0.9, 1.1 * sin + 0.2, 0.8, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  // Les épissures du câble glissent avec lui : vers la gare sur le câble de montée quand le siège descend, et l'inverse
  // sur le câble du dessous.
  const CABLE_MARKS = (() => {
    const make = (coef, x1, x2) => {
      const pts = [];
      const len = [0];
      for (let x = x1; x <= x2; x += 2) pts.push([x, cableY(coef, x)]);
      for (let i = 1; i < pts.length; i += 1) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return { pts, len, L: len[len.length - 1] };
    };
    return [{ ...make(UP_CABLE, 0, 238), sign: 1 }, { ...make(DOWN_CABLE, 0, 246), sign: -1 }];
  })();
  function cableMarks(c, chair) {
    for (const cable of CABLE_MARKS) {
      const offset = ((cable.sign * chair.s) % 64 + 64) % 64;
      for (let d = offset; d < cable.L; d += 64) {
        let i = 1;
        while (i < cable.len.length - 1 && cable.len[i] < d) i += 1;
        const [x0, y0] = cable.pts[i - 1];
        const [x1, y1] = cable.pts[i];
        const k = (d - cable.len[i - 1]) / (cable.len[i] - cable.len[i - 1] || 1);
        const x = x0 + (x1 - x0) * k;
        const y = y0 + (y1 - y0) * k;
        const a = Math.atan2(y1 - y0, x1 - x0);
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = "rgba(255, 196, 240, .55)";
        c.fillRect(-3, -1.6, 6, 1.4);
        c.fillStyle = "rgba(20, 0, 40, .55)";
        c.fillRect(-3, 0.2, 6, 1.2);
        c.restore();
      }
    }
  }

  // ---------- Le siège ----------

  // Une rambarde découpée de l'illustration, redessinée seulement dans ces rectangles (ce qui passe derrière).
  const RAILS = { railDeck: [84, 374, 540, 425], railStairs: [176, 380, 352, 608] };
  function railOver(c, key, rects) {
    const image = img()[key];
    if (!image || !rects.length) return;
    const [x1, y1, x2, y2] = RAILS[key];
    c.save();
    c.beginPath();
    for (const [x, y, w, h] of rects) c.rect(x, y, w, h);
    c.clip();
    c.drawImage(image, x1, y1, x2 - x1, y2 - y1);
    c.restore();
  }

  function drawChair(c, chair) {
    const image = img().chair;
    if (chair.grip.y < -210) return;
    c.save();
    c.translate(chair.grip.x, chair.grip.y);
    c.rotate(chair.angle);
    if (image) c.drawImage(image, -SPRITE.ox, -SPRITE.oy, SPRITE.w, SPRITE.h);
    else {
      // Sans l'image : un siège tout simple.
      c.strokeStyle = "#1e2b5a";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, 60);
      c.moveTo(-60, 120);
      c.lineTo(-60, 60);
      c.lineTo(50, 60);
      c.lineTo(50, 120);
      c.stroke();
      c.fillStyle = "#e5363a";
      c.fillRect(-58, 110, 106, 16);
    }
    c.restore();
  }
  // La barre de sécurité repasse devant ceux qui sont assis (seulement là où ils sont).
  function chairBar(c, chair, riders) {
    const image = img().chair;
    if (!image || !riders.length || chair.grip.y < -210) return;
    c.save();
    c.translate(chair.grip.x, chair.grip.y);
    c.rotate(chair.angle);
    c.beginPath();
    for (const x of riders) c.rect(x - 24, -SPRITE.oy + BAR.y1 - 2, 48, BAR.y2 - BAR.y1 + 4);
    c.clip();
    const sy = BAR.y1 * SPRITE.px;
    c.drawImage(image, 0, sy, image.width, (BAR.y2 - BAR.y1) * SPRITE.px, -SPRITE.ox, -SPRITE.oy + BAR.y1, SPRITE.w, BAR.y2 - BAR.y1);
    c.restore();
  }
  // Les abscisses des passagers le long du siège (dans le repère du siège), pour la barre.
  function ridersOf(chair, crowd) {
    const xs = [];
    for (const person of crowd) {
      if (person.body.sit && person.body.ground === CHAIR) {
        const dx = person.body.x - chair.grip.x;
        const dy = person.body.y - chair.grip.y;
        xs.push(dx * chair.cos + dy * chair.sin);
      }
    }
    for (const s of skiers) if (s.ride) xs.push(SEAT.dx + s.slot);
    return xs;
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
  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    if (d) body.d = d;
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
  // Une paire de skis sur l'épaule (derrière le perso) : x, y aux pieds, d le sens.
  function drawSkis(c, x, y, d, colors, sitting = false) {
    c.save();
    c.translate(x - d * 4, y - (sitting ? 18 : 10));
    c.rotate(d * (sitting ? -0.12 : -0.32));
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
    // Les fixations.
    c.fillStyle = "#2a2a3a";
    c.fillRect(-4, -46, 12, 6);
    c.restore();
  }
  const SKI_COLORS = [["#ff7a1a", "#ffb01f"], ["#3c7bff", "#7ab0ff"], ["#e8384f", "#ff8aa0"], ["#20c08a", "#7ee0b8"], ["#9b5cff", "#c9a5ff"], ["#ffd23e", "#ff9f1c"]];

  // Gaston et Inès : une place par siège, alors ils montent l'un après l'autre. Gaston prend le siège du tour 0 et
  // redescend au tour 1, où Inès le remplace ; elle redescend au tour 2. Ils vont s'asseoir sous l'abribus,
  // bavardent, puis repartent faire la queue. Trajets en points [τ, x, y] sur huit tours (environ 130 s).
  const SUPER = CYCLE * 8;
  const SKIER_TURNS = [0, 1];          // les tours où un skieur prend le siège (le siège leur est réservé)
  const STAIRS_PATH = [[402, GROUND_Y], [340, 540], [196, 428]];
  function walkKeys(start, points, speed) {
    const keys = [[start, ...points[0]]];
    let at = start;
    for (let i = 1; i < points.length; i += 1) {
      at += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) / speed;
      keys.push([at, ...points[i]]);
    }
    return keys;
  }
  function skierPlan(turn, spotX, benchX, hop, lag) {
    // Au quai du tour `turn`, il saute dans le siège (hop s après l'arrivée) ; le siège revient au tour suivant, il
    // en descend aussitôt (avant que l'autre ne monte).
    const hopIn = turn * CYCLE + ARRIVE + hop;
    const off = (turn + 1) * CYCLE + ARRIVE + 0.3;
    const down = walkKeys(off + 0.6, [[spotX, 428], ...STAIRS_PATH.slice().reverse(), [benchX, GROUND_Y]], 72);
    const sitAt = down[down.length - 1][0];
    const up = walkKeys(SUPER - 28 + lag, [[benchX, GROUND_Y], ...STAIRS_PATH, [spotX, 428]], 72);
    return { slot: 0, spotX, benchX, hopIn, hopOut: off, down, sitAt, standAt: up[0][0], up };
  }
  const skiers = [
    { ...npc("gaston", "Gaston", { c: 6, e: 2, h: 4, p: persoOf(3), a: 1 }), skis: SKI_COLORS[0], plan: skierPlan(0, 330, 1062, 0.9, 0) },
    { ...npc("ines", "Inès", { c: 9, e: 1, h: 8, p: persoOf(6) }), skis: SKI_COLORS[4], plan: skierPlan(1, 376, 1104, 1.5, 0.5) },
  ];
  function track(keys, tau) {
    if (tau < keys[0][0] || tau > keys[keys.length - 1][0]) return null;
    let i = 1;
    while (i < keys.length - 1 && keys[i][0] < tau) i += 1;
    const [t0, x0, y0] = keys[i - 1];
    const [t1, x1, y1] = keys[i];
    const k = t1 > t0 ? clamp((tau - t0) / (t1 - t0), 0, 1) : 1;
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, moving: k > 0 && k < 1, d: Math.sign(x1 - x0) || 0 };
  }
  // Est-il là au tour k (du quai au banc de l'abribus) ? Pas s'il dort ; la nuit, même un couche-tard ne monte
  // que de temps en temps. Décidé au début du tour, le même pour tous.
  function here(s, k) {
    s.here ??= new Map();
    if (!s.here.has(k)) {
      if (s.here.size > 8) s.here.clear();
      s.here.set(k, !asleep(s.id, k * SUPER) && frac(k * 0.37 + hash(s.id) % 97) < bustle(k * SUPER) * 1.2 + 0.25);
    }
    return s.here.get(k);
  }
  const OFF_X = W + 50;                  // hors de l'écran, vers la Gare
  // Où est un skieur à l'instant t : sur le quai, dans le siège (ride), en marche, sur le banc (sit) ; null s'il
  // n'est pas là. Il arrive de la Gare jusqu'au banc avant son premier tour, et y repart après son dernier.
  function skierAt(s, t) {
    const p = s.plan;
    const tau = ((t % SUPER) + SUPER) % SUPER;
    const k = Math.floor(t / SUPER);
    const sitting = { x: p.benchX, y: BENCH.y1, sit: true, bench: true, d: s === skiers[0] ? 1 : -1, k };
    if (tau >= p.standAt ? !here(s, k + 1) : !here(s, k)) {
      const walk = (OFF_X - p.benchX) / 72;
      if (tau >= p.standAt) {
        // Fini pour aujourd'hui : il se lève et rentre vers la Gare.
        if (!here(s, k)) return null;
        const f = (tau - p.standAt) / walk;
        return f < 1 ? { x: p.benchX + (OFF_X - p.benchX) * f, y: GROUND_Y, moving: true, d: 1, k } : null;
      }
      if (!here(s, k + 1) || tau < p.sitAt - 1 - walk) return null;
      // Il arrive de la Gare et s'assoit sur le banc avant de faire la queue.
      const f = (tau - (p.sitAt - 1 - walk)) / walk;
      return f < 1 ? { x: OFF_X + (p.benchX - OFF_X) * f, y: GROUND_Y, moving: true, d: -1, k } : sitting;
    }
    const hop = (from, to, at) => {
      // Un petit bond entre le quai et le siège (0,4 s).
      const f = clamp((tau - at) / 0.4, 0, 1);
      return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f - Math.sin(f * Math.PI) * 26, moving: false, d: 1, air: f > 0 && f < 1 };
    };
    // Dans le siège : du saut d'embarquement (cycle 0) au saut de descente (cycle 1), sauf là-haut.
    const chairPhase = tau >= p.hopIn && tau < p.hopOut;
    if (chairPhase) {
      const chair = chairAt(t);
      const seat = onSeat(chair, p.slot);
      if (tau < p.hopIn + 0.4) return { ...hop({ x: p.spotX, y: 428 }, seat, p.hopIn), ride: false, k };
      return { x: seat.x, y: seat.y, ride: true, sit: true, d: 1, k, chair };
    }
    if (tau >= p.hopOut && tau < p.hopOut + 0.4) {
      const seat = onSeat(chairAt(t), p.slot);
      return { ...hop(seat, { x: p.spotX, y: 428 }, p.hopOut), k };
    }
    if (tau >= p.down[0][0] && tau <= p.sitAt) return { ...track(p.down, tau), k };
    if (tau > p.sitAt && tau < p.standAt) return sitting;
    const up = track(p.up, tau >= p.standAt ? tau : tau + SUPER);
    if (up) return { ...up, k };
    return { x: p.spotX, y: 428, moving: false, d: 1, wait: true, k };
  }

  // Leurs conversations (Gaston, Inès, Gaston…) : sur le banc et en faisant la queue. Un paquet battu sur l'horloge
  // commune : aucune ne revient avant d'avoir entendu toutes les autres.
  const DIALOGUES = window.WorldMaps.noel([
    ["Tu crois qu'ils ouvrent quand, là-haut ?", "Quand la montagne sera finie.", "Elle a l'air finie, pourtant.", "De loin, tout a l'air fini."],
    ["J'ai farté mes skis ce matin.", "Pour monter et redescendre en télésiège ?", "On ne sait jamais.", "Si, on sait."],
    ["En 86, je descendais la noire les yeux fermés.", "Tu avais peur ?", "Non. J'avais de la neige dans les lunettes."],
    ["Le loueur m'a donné des skis en 38.", "Tu chausses du 44.", "Il a dit que ça irait.", "Et ça va ?", "Je marche en canard depuis ce matin."],
    ["Tu as vu la vue, en haut ?", "On fait demi-tour avant.", "Alors je l'imagine.", "Elle est belle, la vue que tu imagines ?", "Magnifique. Avec une raclette."],
    ["On refait un tour ?", "On en a fait douze.", "Treize, ça porte bonheur.", "Pas aux skieurs."],
    ["Le liftier m'a dit de garder les bras dedans.", "Et alors ?", "Je les avais dedans. Il l'a dit quand même."],
    ["Il fait froid, tu ne trouves pas ?", "On est au pied des pistes.", "Justement. C'est le pied qui a froid."],
    ["J'avais un bonnet à pompon.", "Il est où ?", "Le pompon est parti avec le vent.", "Et le bonnet ?", "Il l'a suivi. Par solidarité."],
    ["Tu fais du snow depuis longtemps ?", "Depuis que je suis tombée en ski.", "C'était quand ?", "La première fois que j'en ai fait."],
    ["Il paraît qu'il y a un chalet tout en haut.", "Avec une cheminée ?", "Et une fondue.", "Arrête, j'ai faim."],
    ["Tu as remarqué ? Une seule place par siège.", "C'est pour qu'on se parle moins.", "Ça marche ?", "Pas pendant la queue."],
    ["Le moniteur ne vient pas aujourd'hui ?", "Il est coincé en haut.", "Il n'y a rien, en haut.", "Voilà pourquoi il est coincé."],
    ["Si je tombe du télésiège, tu me rattrapes ?", "Je filme.", "C'est gentil.", "C'est pour les Kafpoints."],
    ["Tu as pris ton forfait ?", "Le liftier ne vérifie jamais.", "Et s'il vérifie ?", "Je lui montre ma carte de la Gare.", "Ça marche ?", "Il est trop poli pour dire non."],
  ], [
    ["Tu crois que le Père Noël skie ?", "Il a un traîneau.", "Un traîneau, c'est une luge de luxe.", "Alors il fait de la luge. Comme toi."],
    ["J'ai farté mes skis pour Noël.", "Pour monter et redescendre en télésiège ?", "C'est Noël. On ne sait jamais.", "Si, on sait."],
    ["En 86, je descendais la noire le soir de Noël.", "Tu avais peur ?", "Non. J'avais de la bûche dans le ventre."],
    ["Le loueur m'a offert des skis en 38.", "Tu chausses du 44.", "Il a dit que c'était un cadeau.", "Et ça va ?", "Je marche en renne depuis ce matin."],
    ["Tu as vu le sapin, en haut ?", "On fait demi-tour avant.", "Alors je l'imagine.", "Il est beau, le sapin que tu imagines ?", "Magnifique. Avec une raclette au pied."],
    ["On refait un tour ?", "On en a fait douze.", "Treize, c'est mon cadeau.", "Pas aux skieurs."],
    ["Le liftier a mis un bonnet de Père Noël.", "Et alors ?", "Il m'a dit de garder les bras dedans. Avec une barbe."],
    ["Il fait froid, tu ne trouves pas ?", "C'est Noël.", "Justement. Noël, c'est le pied qui a froid."],
    ["J'avais un bonnet de Noël à pompon.", "Il est où ?", "Le pompon est parti avec le vent.", "Et le bonnet ?", "Il l'a suivi. C'est Noël, on reste ensemble."],
    ["Tu as eu quoi, au sapin ?", "Un bonnet géant.", "Il te va bien.", "Il me cache les yeux. Je skie au hasard."],
    ["Il paraît qu'il y a une bûche au chalet tout en haut.", "Avec du chocolat ?", "Et une fondue.", "Arrête, j'ai faim."],
    ["Tu as remarqué ? Une seule place par siège.", "Le Père Noël aussi monte seul.", "Ça marche ?", "Pas avec la hotte."],
    ["Le moniteur ne vient pas aujourd'hui ?", "Il réveillonne en haut.", "Il n'y a rien, en haut.", "Il y a le chalet. Et du vin chaud."],
    ["Si je tombe du télésiège, tu me rattrapes ?", "Je filme.", "C'est gentil.", "C'est pour le bêtisier de Noël."],
    ["Tu as pris ton forfait ?", "Le liftier ne vérifie pas à Noël.", "Et s'il vérifie ?", "Je lui offre une clémentine."],
  ]);
  // Dans le siège : deux répliques, en montant ou en redescendant.
  // Seul dans le siège : une réplique en montant, une en redescendant (pour l'autre, resté en bas).
  const RIDES = window.WorldMaps.noel([
    ["À tout de suite, en haut !", "Déjà redescendu. J'ai oublié mes gants."],
    ["Une place par siège. C'est du luxe.", "C'était haut. Je ne regardais pas."],
    ["Si je ne redescends pas, garde mes skis.", "Me revoilà. Rends-moi mes skis."],
    ["Ça balance. C'est normal ? C'est normal.", "Ça balançait. C'était normal."],
    ["Le liftier m'a fait un clin d'œil. Ou il avait froid.", "Le liftier a toujours froid."],
    ["Je n'ai pas peur. Je regarde juste en l'air.", "Tu as vu ? Je n'ai pas eu peur."],
    ["Il me reste une moufle. Une seule.", "J'ai retrouvé l'autre moufle. Elle était dans la première."],
    ["Garde-moi une place sur le banc !", "Elle est où, ma place sur le banc ?"],
  ], [
    ["À tout de suite, en haut ! Joyeux Noël !", "Déjà redescendu. J'ai oublié mes moufles de Noël."],
    ["Une place par siège. Comme un traîneau.", "C'était haut. J'ai cru voir des rennes."],
    ["Si je ne redescends pas, garde mes cadeaux.", "Me revoilà. Rends-moi mes cadeaux."],
    ["Ça balance. C'est le vent de Noël.", "Ça balançait. C'était Noël."],
    ["Le liftier m'a souhaité joyeux Noël. Ou il avait froid.", "Le liftier a toujours froid. Même à Noël."],
    ["Je n'ai pas peur. Je cherche le traîneau.", "Tu as vu ? Pas de traîneau. Pas peur."],
    ["Il me reste une moufle. L'autre est sous le sapin.", "J'ai retrouvé l'autre moufle. Avec un cadeau dedans."],
    ["Garde-moi une place près du sapin !", "Elle est où, ma place près du sapin ?"],
  ]);
  const decks = new Map();
  function dealt(list, k, salt) {
    const size = list.length;
    const epoch = Math.floor(k / size);
    let deck = decks.get(list);
    if (!deck || deck.epoch !== epoch) {
      const random = Ink.seeded(epoch * 7919 + salt);
      const order = list.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      deck = { epoch, order };
      decks.set(list, deck);
    }
    return list[deck.order[((k % size) + size) % size]];
  }
  const LINE_GAP = 3.4;
  const spoken = new Set();
  function chatter(t) {
    const [a, b] = skiers.map((s) => s.at);
    if (!a || !b) return;
    const tau = ((t % SUPER) + SUPER) % SUPER;
    const k = Math.floor(t / SUPER);
    // Sur le banc : une longue conversation. Dans la queue : une plus courte. Dans le siège, en vue : deux répliques.
    let lines = null;
    let from = 0;
    let key = "";
    let speaker = null;
    if (a.bench && b.bench) {
      lines = dealt(DIALOGUES, k * 2, 13);
      from = skiers[1].plan.sitAt + 1.5;
      key = `banc-${k}`;
    } else if (a.wait && b.wait && tau > SUPER - 9) {
      lines = dealt(DIALOGUES, k * 2 + 1, 13).slice(0, 2);
      from = SUPER - 7.5;
      key = `queue-${k}`;
    } else {
      // Seul dans le siège, en vue : une réplique au départ (en montant), une en arrivant (en redescendant).
      const rider = skiers.findIndex((s) => s.at.ride);
      if (rider >= 0) {
        const turn = Math.floor(tau / CYCLE);
        const going = turn === rider;
        lines = [dealt(RIDES, k * 2 + rider, 29)[going ? 0 : 1]];
        from = turn * CYCLE + (going ? DEPART + 0.6 : RUN - 2.5);
        key = `siege-${k}-${rider}-${going}`;
        speaker = skiers[rider];
      }
    }
    if (!lines) return;
    const line = Math.floor((tau - from) / LINE_GAP);
    if (line < 0 || line >= lines.length) return;
    const id = `${key}-${line}`;
    if (spoken.has(id)) return;
    spoken.add(id);
    if (spoken.size > 60) spoken.delete(spoken.values().next().value);
    const who = speaker || (line % 2 ? skiers[1] : skiers[0]);
    const w = who.at;
    if (w.y < 30) return;
    say(`pnj-${who.id}`, w.x, w.y - topOf(who.person) - 30, lines[line], t, { dur: LINE_GAP - 0.3 });
    sfx("chatter", w.x, w.y, 0.3);
  }

  // Marcel, le loueur, derrière la vitrine ; le liftier dans sa cabine. On ne voit que le haut d'eux.
  const RENTER = npc("loueur", "Marcel", { c: 3, e: 0, h: 2, p: persoOf(2), a: 4 });
  const LIFTIE = npc("liftier", "Le liftier", { c: 10, e: 3, h: 4, p: persoOf(5) });
  const SHOP = { x1: 699, x2: 806, y1: 452, y2: 531 };
  const CABIN = { x1: 467, x2: 509, y1: 318, y2: 370 };
  let renterGreets = -99;
  function renterAt(t, crowd) {
    // Il range ses étagères d'un bout à l'autre, et se tourne vers celui qui s'approche.
    const x = 752 + Math.sin(t * 0.21) * 34 + Math.sin(t * 0.53) * 8;
    const near = crowd.find((p) => Math.abs(p.body.x - 752) < 90 && p.body.y > 500);
    const d = near ? Math.sign(near.body.x - x) || 1 : Math.cos(t * 0.21) >= 0 ? 1 : -1;
    return { x, y: 566 + (t - renterGreets < 0.6 ? -Math.sin(((t - renterGreets) / 0.6) * Math.PI) * 5 : 0), d, moving: !near };
  }
  // La nuit, Marcel est couché (la vitrine est vide) et le liftier somnole dans sa cabine.
  function drawLocals(c, t, crowd, now) {
    if (!asleep(RENTER.id, t)) {
      const r = renterAt(t, crowd);
      pose(RENTER, r.moving, r.d, 20, 1 / 60);
      c.save();
      c.beginPath();
      c.rect(SHOP.x1, SHOP.y1, SHOP.x2 - SHOP.x1, SHOP.y2 - SHOP.y1);
      c.clip();
      drawPerson(c, RENTER, r.x, r.y, 0.92, now);
      c.restore();
    }
    // Le liftier regarde le siège (ou dort).
    const chair = chairAt(t);
    const dozing = asleep(LIFTIE.id, t);
    const d = dozing ? 1 : chair.grip.x < 488 ? -1 : 1;
    pose(LIFTIE, false, d, 0, 1 / 60);
    LIFTIE.person.anim.asleep = dozing ? 1 : 0;
    c.save();
    c.beginPath();
    c.rect(CABIN.x1, CABIN.y1, CABIN.x2 - CABIN.x1, CABIN.y2 - CABIN.y1);
    c.clip();
    drawPerson(c, LIFTIE, 489, 392, 0.72, now);
    c.restore();
    if (dozing) snooze(c, 500, 342, now);
  }
  // Les z qui montent en grossissant au-dessus d'un dormeur.
  function snooze(c, x, y, now) {
    c.save();
    c.font = `800 11px ${Art()?.FONT || "sans-serif"}`;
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

  // ---------- La dameuse ----------

  // La dameuse, au loin sur la montagne de gauche : un point qui monte la pente, ses phares la nuit.
  function groomer(t) {
    const k = ((t / 90) % 1 + 1) % 1;
    const u = k < 0.5 ? k * 2 : 2 - k * 2;
    return { x: 40 + u * 150, y: 352 - u * 54, d: k < 0.5 ? 1 : -1 };
  }
  function drawGroomer(c, t) {
    const g = groomer(t);
    c.save();
    c.translate(g.x, g.y);
    c.scale(g.d, 1);
    c.fillStyle = "#e5363a";
    c.fillRect(-4, -4, 8, 3.4);
    c.fillStyle = "#2a2a3a";
    c.fillRect(-5, -1, 10, 2);
    c.restore();
  }

  // ---------- Empreintes dans la neige ----------

  const prints = [];
  const lastPrint = new WeakMap();
  function footprints(crowd, t) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.ground || !SNOWY.has(b.ground) || Math.abs(b.vx) < 30) continue;
      const last = lastPrint.get(person);
      if (last && Math.abs(b.x - last.x) < 15) continue;
      const foot = !(last?.foot);
      lastPrint.set(person, { x: b.x, foot });
      prints.push({ x: b.x + (foot ? 2 : -2), y: b.y + (foot ? 1.2 : -0.4), at: t, d: Math.sign(b.vx) });
      if (prints.length > 200) prints.shift();
    }
  }
  function drawPrints(c, t) {
    for (let i = prints.length - 1; i >= 0; i -= 1) {
      const p = prints[i];
      const age = t - p.at;
      if (age > 45 || age < 0) {
        prints.splice(i, 1);
        continue;
      }
      // La neige les recouvre doucement.
      const a = 1 - smooth(10, 45, age);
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

  // ---------- La buée ----------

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
    if (y < 0 || y > H) return;
    for (let i = 0; i < 3; i += 1) {
      puff(x + d * (8 + i * 2), y, { kind: "breath", vx: d * (26 + i * 8) + (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 6, life: 1.1 + i * 0.2, r: 2.2 + i * 0.6, grow: 2.4, alpha: (0.38 + 0.22 * cold) * (1 - i * 0.2) });
    }
  }

  // ---------- Ce qu'on fait avec ↓ ----------

  const SPOTS = [
    { id: "sapin", x1: 14, x2: 72, on: GROUND, y: 470 },
    { id: "escalier", x1: 190, x2: 282, on: DECK },
    { id: "embarquer", x1: 282, x2: 404, on: BOARD },
    { id: "cabine", x1: 412, x2: 546, on: DECK_END },
    { id: "planches", x1: 466, x2: 582, on: GROUND },
    { id: "porte", x1: 600, x2: 680, on: GROUND },
    { id: "guichet", x1: 690, x2: 812, on: GROUND },
    { id: "skis", x1: 818, x2: 918, on: GROUND },
    { id: "tonneau", x1: 940, x2: 994, on: GROUND },
    { id: "affiche", x1: 1002, x2: 1070, on: GROUND },
    { id: "reverbere", x1: 1190, x2: 1236, on: GROUND },
    { id: "sapin", x1: 1238, x2: 1280, on: GROUND, y: 450 },
  ];
  const spotFor = (body) => (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60 ? null
    : SPOTS.find((s) => s.on === body.ground && body.x >= s.x1 && body.x < s.x2) || null);

  const LINES = window.WorldMaps.noel({
    cabine: ["Garde les bras dedans.", "Il monte, il redescend. C'est tout.", "Là-haut ? Rien. Pour l'instant.", "Un seul siège. On fait la queue.", "Je compte les tours. J'en suis à beaucoup.", "Pas de luge dans le télésiège."],
    cabineNuit: ["« Mmh… les bras… dedans… »", "Il dort. Le siège tourne quand même.", "« Zzz… Siège à quai… zzz. »"],
    planches: ["Les planches du loueur. Pas touche.", "Une planche est fendue. Noté.", "Elles sentent la cire.", "Trop grande pour toi."],
    porte: ["« C'est fermé. Passe au guichet. »", "« Qui est là ? » « Toi. » « Ah. »", "Personne ne répond. Ça sent la fondue.", "« On ne dérange pas un loueur qui mange. »"],
    rent: ["Des skis ? Les pistes sont fermées. Je loue quand même.", "Du 42 ? J'ai que du 38. Ça ira.", "Caution : un Kafpoint. Ou ton bonnet.", "Ils sont fartés. Au beurre demi-sel.", "Rends-les avant la fonte des neiges.", "Le forfait est offert. Les pistes, elles, ne sont pas finies."],
    back: ["Déjà fini ? Tu n'es même pas monté.", "Ils sont secs. Tu n'as pas skié, avoue.", "Merci. Rayon « presque neufs ».", "Retour accepté. Caution gardée. Je plaisante."],
    rentNuit: ["Marcel dort. Une paire traîne sur le comptoir. Prise.", "Le guichet est vide. Les skis, non.", "Personne pour la caution. Personne n'a rien vu."],
    backNuit: ["Rendus. Marcel les trouvera demain.", "Posés sur le comptoir, sans bruit."],
    skis: ["Des skis à louer. C'est au guichet.", "Ils claquent. Ils sont vivants.", "Pas de bâtons. Économies.", "Les orange vont plus vite. Paraît-il."],
    tonneau: ["Du sel. Pour la route. Pas pour les frites.", "Un tonneau de gros sel.", "Grâce à lui, ça glisse moins."],
    affiche: ["« Navette Gare Kafville : à pied, deux minutes. »", "« Les pistes ouvrent bientôt. » Encore.", "« Perdu : un pompon. Récompense. »"],
    reverbere: ["Il grésille.", "Lampe chaude, mains froides.", "Il éclaire même en plein jour. Par principe."],
    sapin: ["Brr ! La neige du sapin.", "Elle était perchée. Elle est dans ton cou.", "Le sapin s'est secoué. Pas toi."],
    off: ["Revenu en bas. Les pistes attendront.", "Terminus. Tout le monde descend.", "Pieds sur terre. Enfin, sur la neige."],
  }, {
    cabine: ["Garde les bras dedans. Et le bonnet.", "Il monte, il redescend. Même à Noël.", "Là-haut ? Le chalet, et de la bûche.", "Un seul siège. Le Père Noël aussi fait la queue.", "Je compte les tours. J'en suis à Noël.", "Pas de traîneau dans le télésiège."],
    cabineNuit: ["« Mmh… les bras… dedans… joyeux Noël… »", "Il dort, avec son bonnet. Le siège tourne quand même.", "« Zzz… Siège à quai… cadeaux… zzz. »"],
    porte: ["« C'est fermé. On réveillonne. »", "« Qui est là ? » « Toi. » « Ah. Joyeux Noël. »", "Personne ne répond. Ça sent la fondue et le sapin.", "« On ne dérange pas un loueur qui ouvre ses cadeaux. »"],
    rent: ["Des skis pour Noël ? Je loue quand même.", "Du 42 ? J'ai que du 38. C'est Noël, ça ira.", "Caution : un Kafpoint. Ou ton bonnet de Noël.", "Ils sont fartés. Au beurre et à la cannelle.", "Rends-les avant le Nouvel An.", "Le forfait est offert. C'est mon cadeau."],
    back: ["Déjà fini ? Tu files ouvrir tes cadeaux ?", "Ils sont secs. Tu n'as pas skié, avoue. Tu as mangé de la bûche.", "Merci. Rayon « presque neufs, comme au pied du sapin ».", "Retour accepté. Joyeux Noël. Caution gardée. Je plaisante."],
  });
  // Là-haut, le siège fait demi-tour : ce que disent ceux qui redescendent (une phrase par tour, sans répétition).
  const RETURNS = [
    "Les pistes ouvrent bientôt. Demi-tour !",
    "Là-haut, c'est encore fermé. On redescend.",
    "Le sommet n'est pas fini. Il manque la montagne.",
    "Le moniteur n'est pas arrivé. Toi si.",
    "Trop de neige là-haut. Ou pas assez.",
    "Belle vue, hein ? Non ? Normal, c'est fermé.",
  ];
  const used = new Map();
  function lineFor(kind, person) {
    const key = `${kind}|${person.id}`;
    const n = used.get(key) ?? hash(person.id);
    used.set(key, n + 1);
    const list = LINES[kind];
    return list[n % list.length];
  }
  const fx = { tree: [], boards: -99, skis: -99, lamp: -99, door: -99, poster: -99, salt: [] };
  const rented = new Map();     // person.id → couleurs de la paire louée
  // La location voyage avec les drapeaux (body.carry, physics.js) : mon guichet pose le mien ; chez les autres, on
  // les voit appuyer sur ↓ au guichet, et qui arrive après lit leur drapeau. Un drapeau qui contredit ce qu'on a vu
  // depuis plus d'une seconde et demie (le temps que l'envoi arrive) l'emporte.
  const rentSeen = new Map();
  function syncRent(person, t) {
    const b = person.body;
    const has = rented.has(person.id);
    if (person.isMe) { b.carry = has; return; }
    if (Boolean(b.carry) === has) { rentSeen.delete(person.id); return; }
    const since = rentSeen.get(person.id) ?? t;
    rentSeen.set(person.id, since);
    if (t - since < 1.5) return;
    rentSeen.delete(person.id);
    if (b.carry) rented.set(person.id, SKI_COLORS[hash(person.id) % SKI_COLORS.length]);
    else rented.delete(person.id);
  }

  function useSpot(person, spot, t) {
    const b = person.body;
    const key = `spot-${person.id}`;
    const y = above(person);
    switch (spot.id) {
      case "embarquer": {
        const chair = chairAt(t);
        const center = chair.seatX;
        if (!atStation(chair, t)) {
          const wait = chair.phase === "down" ? Math.ceil(ARRIVE - chair.u) : Math.ceil(CYCLE - chair.u + ARRIVE);
          say(key, b.x, y, chair.phase === "stop" ? "Trop tard, il repart." : `Le siège arrive dans ${wait} s.`, t, { dur: 2 });
          return;
        }
        // Une place par siège : déjà pris (un joueur, un skieur), ou réservé au skieur de ce tour.
        const turn = Math.floor((((t % SUPER) + SUPER) % SUPER) / CYCLE);
        const taken = lastCrowd.some((p) => p !== person && (p.body.ground === CHAIR || boarding.has(p)))
          || skiers.some((s) => s.at?.ride || s.at?.air) || SKIER_TURNS.includes(turn);
        if (taken) {
          say(key, b.x, y, `Siège pris. Le suivant dans ${Math.ceil(CYCLE - chair.u + ARRIVE)} s.`, t, { dur: 2 });
          return;
        }
        if (Math.abs(b.x - center) > 44) {
          say(key, b.x, y, "Mets-toi juste dessous.", t, { dur: 1.8 });
          return;
        }
        // Un petit bond dans le siège : l'atterrissage sur l'assise fait s'asseoir (uses).
        Object.assign(b, { vy: -418, vx: 0, ground: null, sit: false, air: 1, jumped: b.time });
        boarding.set(person, t);
        window.KafRecits?.cue("pistes", "depart", person);
        return;
      }
      case "cabine":
        say(`liftier`, 489, 300, lineFor(asleep(LIFTIE.id, t) ? "cabineNuit" : "cabine", person), t, { dur: 2.6 });
        sfx("toctoc", 489, 340, 0.4);
        return;
      case "planches":
        fx.boards = t;
        sfx("clac", b.x, b.y, 0.4);
        say(key, b.x, y, lineFor("planches", person), t, { dur: 2.2 });
        return;
      case "porte":
        fx.door = t;
        sfx("toctoc", 640, 520, 0.7);
        say(key, 640, 450, lineFor("porte", person), t + 0.5, { dur: 2.6 });
        return;
      case "guichet": {
        renterGreets = t;
        if (rented.has(person.id)) {
          rented.delete(person.id);
          sfx("clac", 752, 520, 0.6);
          say("loueur", 752, 440, lineFor(asleep(RENTER.id, t) ? "backNuit" : "back", person), t, { dur: 2.8 });
        } else {
          rented.set(person.id, SKI_COLORS[(hash(person.id) + (used.get(`rent|${person.id}`) || 0)) % SKI_COLORS.length]);
          sfx("kaching", 752, 520, 0.4);
          say("loueur", 752, 440, lineFor(asleep(RENTER.id, t) ? "rentNuit" : "rent", person), t, { dur: 3 });
        }
        return;
      }
      case "skis":
        fx.skis = t;
        sfx("clac", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("skis", person), t, { dur: 2.2 });
        return;
      case "tonneau":
        for (let i = 0; i < 14; i += 1) puff(968, 566, { kind: "snow", vx: (Math.random() - 0.4) * 160, vy: -150 - Math.random() * 120, fall: 900, life: 0.8, r: 1 + Math.random() });
        sfx("crunch", 968, 566, 0.4);
        say(key, b.x, y, lineFor("tonneau", person), t, { dur: 2.4 });
        return;
      case "affiche":
        if (Maps.desktop) fx.poster = t;
        sfx("unwrap", 1036, 530, 0.3);
        say(key, 1036, 488, lineFor("affiche", person), t, { dur: 3, big: true, color: "#fff2c4" });
        return;
      case "reverbere":
        fx.lamp = t;
        sfx("buzzer", 1212, 446, 0.08);
        say(key, b.x, y, lineFor("reverbere", person), t, { dur: 2 });
        return;
      case "sapin":
        fx.tree.push({ x: b.x, y: spot.y, at: t, floor: b.y });
        sfx("brr", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("sapin", person), t + 0.4, { dur: 2.2 });
        return;
      default:
    }
  }

  // ---------- Ce que font les persos ----------

  const seen = new WeakMap();
  const boarding = new WeakMap();
  const riding = new WeakMap();
  const seatAt = new WeakMap();      // person → sa place sur l'assise (là où il serait le siège au repos)      // person → numéro du tour où il a pris le siège
  function uses(t, crowd) {
    const chair = chairAt(t);
    for (const person of crowd) {
      const b = person.body;
      const now = { down: Boolean(b.k & KEY.down), sit: b.sit && b.ground === CHAIR, on: b.ground === CHAIR };
      const was = seen.get(person);
      seen.set(person, now);
      // Lâcher le siège loin du quai (hors de l'écran, ou par-delà le bord) : on s'y retrouve rassis.
      if (was?.on && !now.on && !atStation(chair, t) && (b.x < WALL_X + 6 || b.y < 140)) {
        const seat = onSeat(chair, 0);
        Object.assign(b, { x: seat.x, y: seat.y, vx: 0, vy: 0, ground: CHAIR, sit: true, air: 0 });
        seen.set(person, { ...now, sit: true, on: true });
        say(`spot-${person.id}`, b.x, above(person), "Accroche-toi.", t, { dur: 1.6 });
        continue;
      }
      // Le bond d'embarquement retombe sur l'assise : on s'y assoit.
      if (boarding.has(person)) {
        if (b.ground === CHAIR) {
          Object.assign(b, { sit: true, vx: 0 });
          boarding.delete(person);
          sfx("clac", b.x, b.y, 0.5);
        } else if (b.ground || t - boarding.get(person) > 1.2) boarding.delete(person);
      }
      if (now.sit && !was?.sit) {
        riding.set(person, chair.n);
        // Le Télésiège range ses passagers dans l'ordre où ils se sont assis ici.
        if (person.isMe) Maps.telesiege?.boarded?.(t);
      }
      if (now.on) {
        // Accroché au siège : sa place sur l'assise, gardée. Onglet en arrière-plan, le jeu s'arrête et le siège
        // file sans lui (la physique ne rattrape que le dernier pas) : au retour, il est remis à sa place, là où
        // le siège est maintenant — en haut, la sortie l'emmène au Télésiège, comme s'il n'avait pas lâché.
        const [mx, my] = CHAIR.move(t);
        if (!now.sit || !was?.sit || !seatAt.has(person)) seatAt.set(person, [b.x - mx, b.y - my]);   // debout, il marche : on suit
        const [sx, sy] = seatAt.get(person);
        if (Math.abs(b.x - sx - mx) > 3 || Math.abs(b.y - sy - my) > 3) Object.assign(b, { x: sx + mx, y: sy + my, prevX: sx + mx, prevY: sy + my, vx: 0, vy: 0 });
      } else seatAt.delete(person);
      if (!was) continue;
      const pressed = now.down && !was.down;
      if (!pressed) continue;
      // Assis dans le siège à quai, ↓ : on descend sur la terrasse.
      if (now.sit) {
        if (atStation(chair, t) || chair.phase === "stop") {
          Object.assign(b, { sit: false, ground: null, vy: 40, dropUntil: b.time + 0.3, dropY: b.y });
          b.y += 2;
          say(`spot-${person.id}`, b.x, above(person), lineFor("off", person), t, { dur: 2 });
        }
        continue;
      }
      const spot = spotFor(b);
      if (spot) useSpot(person, spot, t);
    }
  }
  // Onglet en arrière-plan (Firefox sur une autre application, une autre page) : plus d'images, donc plus d'animate
  // ni de physique. app.js appelle away à la place, une fois par seconde environ : assis sur le siège, on suit le siège
  // (horloge commune) jusqu'en haut, et la sortie du haut nous emmène au Télésiège comme si l'onglet était devant.
  function away(t, crowd) {
    const me = crowd.find((person) => person.isMe);
    const b = me?.body;
    const seat = me && seatAt.get(me);
    if (!b || b.ground !== CHAIR || !b.sit || !seat) return;
    const [mx, my] = CHAIR.move(t);
    Object.assign(b, { x: seat[0] + mx, y: seat[1] + my, prevX: seat[0] + mx, prevY: seat[1] + my, vx: 0, vy: 0 });
  }
  // Ceux qui reviennent d'en haut : la bulle du demi-tour, quand le siège réapparaît.
  const returned = new Set();
  function returns(t, chair, crowd) {
    if (summit() || chair.phase !== "down" || chair.grip.y < 30 || chair.grip.y > 200) return;
    const riders = crowd.filter((p) => p.body.sit && p.body.ground === CHAIR && riding.get(p) !== chair.n);
    if (!riders.length) return;
    const key = `${chair.n}`;
    if (returned.has(key)) return;
    returned.add(key);
    const line = RETURNS[((chair.n % RETURNS.length) + RETURNS.length) % RETURNS.length];
    say("retour", chair.seatX, chair.seatY - 110, line, t, { dur: 3.4, big: true, color: "#ffd23e" });
    sfx("tintement", chair.seatX, chair.seatY, 0.25);
  }
  // Le liftier annonce le siège à quai et le départ, et la cloche sonne (s'il y a du monde pour l'entendre).
  let announced = "";
  function liftier(t, chair, crowd) {
    if (asleep(LIFTIE.id, t)) return;
    const onBoard = crowd.some((p) => p.body.ground === BOARD || p.body.ground === DECK_END || p.body.ground === DECK)
      || crowd.some((p) => p.body.ground === CHAIR) || skiers.some((s) => s.at?.ride || s.at?.wait);
    if (!onBoard) return;
    if (chair.phase === "stop" && chair.u < ARRIVE + 0.3 && announced !== `a${chair.n}`) {
      announced = `a${chair.n}`;
      sfx("clac", STOP.x, STOP.y, 0.45);
      say("liftier", 489, 300, "Siège à quai !", t, { dur: 2 });
    }
    if (chair.phase === "stop" && chair.u > DEPART - 1.6 && announced !== `d${chair.n}`) {
      announced = `d${chair.n}`;
      sfx("tintement", 489, 330, 0.35);
      say("liftier", 489, 300, "Attention au départ !", t, { dur: 2 });
    }
  }

  // ---------- Ce qui bouge dans le décor (réactions aux ↓) ----------

  function reactions(c, t) {
    // La neige du sapin tombe sur la tête.
    for (let i = fx.tree.length - 1; i >= 0; i -= 1) {
      const f = fx.tree[i];
      const age = t - f.at;
      if (age > 1.6) {
        fx.tree.splice(i, 1);
        continue;
      }
      const fallT = Math.sqrt((2 * (f.floor - 40 - f.y)) / 1600);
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
        for (let k = 0; k < 18; k += 1) puff(f.x, f.floor - 50, { kind: "snow", vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 140, fall: 800, life: 0.9, r: 1.2 + Math.random() * 1.6 });
      }
    }
    // Les planches et les skis du râtelier oscillent.
    const wobble = (since, x, y, w, h) => {
      const age = t - since;
      if (age < 0 || age > 1.2) return;
      const a = Math.sin(age * 18) * 0.05 * (1 - age / 1.2);
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.translate(-x, -y);
      const image = img().decor;
      if (image) {
        const s = image.width / W;
        c.drawImage(image, (x - w / 2) * s, (y - h) * s, w * s, h * s, x - w / 2, y - h, w, h);
      }
      c.restore();
    };
    wobble(fx.boards, 524, 562, 112, 76);
    wobble(fx.skis, 868, 560, 96, 90);
  }

  // ---------- Le décor ----------

  function paintSky() {}
  // ---------- Noël : le Pied des pistes décoré, dessiné ----------
  // À Noël (Fete.season), le Pied des pistes a son propre dessin (pistes-noel.webp), calé sur celui de l'année :
  // ampoules le long du toit de la boutique, couronnes, guirlandes sur le quai, la clôture et le poteau, la neige
  // partout. Les sièges peints du télésiège y sont effacés (le code dessine ceux qui bougent) ; rail-deck-noel et
  // rail-stairs-noel reprennent les rambardes du dessin de Noël. La nuit, les ampoules (guirlandes-noel.webp,
  // chacune détourée en disque doux) restent allumées. L'image change en cours de route si la saison change.
  const SRC = {
    decor: ["/assets/monde/pistes/pistes.webp?v=1", "/assets/monde/pistes/pistes-noel.webp?v=1"],
    railDeck: ["/assets/monde/pistes/rail-deck.webp?v=1", "/assets/monde/pistes/rail-deck-noel.webp?v=1"],
    railStairs: ["/assets/monde/pistes/rail-stairs.webp?v=1", "/assets/monde/pistes/rail-stairs-noel.webp?v=1"],
    // Les fenêtres et les lampes allumées, recalées une à une sur le dessin de Noël.
    lights: ["/assets/monde/pistes/lumieres.webp?v=2", "/assets/monde/pistes/lumieres-noel.webp?v=2"],
  };
  const LAYERS = Object.keys(SRC);
  const GARLAND_SRC = "/assets/monde/pistes/guirlandes-noel.webp?v=1";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /-noel/.test(image?.src || "");
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = img().decor;
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const load = (src) => new Promise((resolve, reject) => {
      const next = new Image();
      next.onload = () => resolve(next);
      next.onerror = reject;
      next.src = src;
    });
    const k = want ? 1 : 0;
    Promise.all(LAYERS.map((key) => load(SRC[key][k]))).then((images) => {
      swapping = false;
      const map = Maps.pistes;
      if (!map.img || wantNoel() !== want) return;
      LAYERS.forEach((key, i) => (map.img[key] = images[i]));
      panes = null;
      window.dispatchEvent(new Event("monde:repaint"));
    }, () => {
      swapping = false;
      swapFailed = performance.now();
    });
  }
  let garlandImage = null;
  function garlandLights(ctx, t, night) {
    if (night < 0.02 || !isNoelImage(img().decor)) return;
    if (!garlandImage) {
      garlandImage = new Image();
      garlandImage.src = GARLAND_SRC;
    }
    if (!garlandImage.complete || !garlandImage.naturalWidth) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, night * 1.3) * (0.9 + 0.1 * Math.sin(t * 1.7));
    ctx.drawImage(garlandImage, 0, 0, W, H);
    ctx.restore();
  }

  function paintBack(ctx) {
    seasonSync();
    const image = img().decor;
    if (!image) {
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = "#8a7aa8";
      ctx.fillRect(0, 632, W, H - 632);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
  }
  // Dans le ciel, derrière le décor : la neige au loin.

  let lastT = null;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    lastCrowd = crowd;
    const now = performance.now();
    const chair = chairAt(t);
    const cold = A.night();

    unlit(ctx);
    drawGroomer(ctx, t);
    chimneys(t, dt);
    stepParts(dt);
    drawParts(ctx, ["smoke"]);
    cableMarks(ctx, chair);
    wheelTurns(ctx, chair);
    icicles(ctx, t);
    footprints(crowd, t);
    drawPrints(ctx, t);
    reactions(ctx, t);
    drawLocals(ctx, t, crowd, now);

    uses(t, crowd);
    returns(t, chair, crowd);
    liftier(t, chair, crowd);

    // Les skieurs : ceux qui sont sur la terrasse, derrière le siège ; ceux qui sont dedans, devant.
    for (const s of skiers) {
      const at = skierAt(s, t);
      s.at = at;
      s.ride = Boolean(at?.ride);
      if (!at) continue;
      const body = s.person.body;
      body.sit = Boolean(at.sit);
      pose(s, Boolean(at.moving), at.d || body.d, 72, dt);
    }
    chatter(t);
    for (const s of skiers) if (s.at && !s.ride && s.at.y < 440) drawSkier(ctx, s, now, t, cold);
    drawChair(ctx, chair);
    for (const s of skiers) if (s.at && (s.ride || s.at.y >= 440)) drawSkier(ctx, s, now, t, cold);
    // Le siège, et les skieurs qui attendent sur la terrasse, derrière la rambarde.
    const waiting = skiers.filter((s) => s.at && !s.ride && s.at.y < 440).map((s) => [s.at.x - 40, s.at.y - topOf(s.person) - 30, 80, topOf(s.person) + 42]);
    railOver(ctx, "railDeck", [[chair.grip.x - 100, chair.grip.y, 200, 175], ...waiting]);
    const climbing = skiers.filter((s) => s.at && !s.ride && s.at.y > 430 && s.at.y < GROUND_Y - 1 && s.at.x < 410)
      .map((s) => [s.at.x - 40, s.at.y - topOf(s.person) - 30, 80, topOf(s.person) + 42]);
    railOver(ctx, "railStairs", climbing);

    // Les skis loués, sur le dos des joueurs (derrière eux).
    for (const person of crowd) syncRent(person, t);
    for (const person of crowd) {
      const colors = rented.get(person.id);
      if (!colors) continue;
      const b = person.body;
      drawSkis(ctx, b.x + (person.offsetX || 0), b.y + (person.offsetY || 0), b.d || 1, colors, b.sit);
    }

    // La buée des joueurs (à hauteur de bouche).
    for (const person of crowd) {
      const b = person.body;
      if (b.swim) continue;
      breathe(person, b.x + (person.offsetX || 0), b.y + (person.offsetY || 0) - topOf(person) * 0.52, b.d || 1, t, cold);
    }
  }
  function drawSkier(c, s, now, t, cold) {
    const at = s.at;
    if (!at || at.y < -120) return;
    const body = s.person.body;
    drawSkis(c, at.x, at.y, body.d || 1, s.skis, Boolean(at.sit));
    drawPerson(c, s, at.x, at.y, 1, now);
    breathe(s.person, at.x, at.y - topOf(s.person) * 0.52, body.d || 1, t, cold);
  }
  function animateFront(ctx, t, crowd) {
    const chair = chairAt(t);
    inFront(ctx, chair, crowd);
    drawParts(ctx, ["breath", "snow"]);
    // Le voyant du guichet pulse doucement quand des skieurs attendent près de la cabine.
    const waiting = crowd.filter((p) => Math.abs(p.body.x - (CABIN.x1 + CABIN.x2) / 2) < 105 && p.body.y > CABIN.y2 + 45).length;
    if (waiting && Maps.desktop) {
      const pulse = .35 + .35 * (1 + Math.sin(t * 3.2)) * .5;
      ctx.save(); ctx.globalAlpha = pulse; ctx.fillStyle = waiting > 2 ? "#ffe28a" : "#b8eaff";
      ctx.beginPath(); ctx.arc((CABIN.x1 + CABIN.x2) / 2, CABIN.y1 - 5, 3 + waiting * .35, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (Maps.desktop) {
      // L'affiche du loueur se décolle une seconde au coin quand on la consulte.
      const age = t - fx.poster;
      if (age >= 0 && age < 1.2) {
        const k = Math.sin(Math.PI * age / 1.2);
        ctx.save(); ctx.globalAlpha = .85 * k; ctx.fillStyle = "#fff0c8"; ctx.strokeStyle = "#3b2b35"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(1062, 488); ctx.lineTo(1073, 488); ctx.lineTo(1073, 499); ctx.quadraticCurveTo(1067, 495, 1062, 488); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      // À plusieurs sur la plateforme, le voyant se met au rythme du siège qui arrive.
      const boardingGroup = crowd.filter((p) => p.body.ground === BOARD || p.body.ground === DECK_END);
      if (boardingGroup.length >= 2 && atStation(chairAt(t), t)) {
        ctx.save(); ctx.globalAlpha = .7 + .25 * Math.sin(t * 7); ctx.fillStyle = "#fff0a8";
        ctx.beginPath(); ctx.arc(CABIN.x1 + (CABIN.x2 - CABIN.x1) / 2, CABIN.y1 - 8, 4, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
  }
  // Ce qui repasse devant les gens : la barre du siège, puis les rambardes devant ceux qui sont derrière (les
  // passagers du siège, ceux qui montent l'escalier).
  function inFront(ctx, chair, crowd) {
    chairBar(ctx, chair, ridersOf(chair, crowd));
    const behind = (test) => crowd.filter((p) => test(p.body)).map((p) => {
      const x = p.body.x + (p.offsetX || 0);
      const y = p.body.y + (p.offsetY || 0);
      const top = topOf(p) + 30;
      return [x - 40, y - top, 80, top + 12];
    });
    railOver(ctx, "railDeck", behind(onDeck));
    railOver(ctx, "railStairs", behind((b) => STAIRS.includes(b.ground)));
  }
  // Derrière la rambarde du fond : ceux qui sont sur la terrasse (ou sautent au-dessus), et les passagers du siège.
  const DECKS = [LANDING, DECK, BOARD, DECK_END];
  const onDeck = (b) => b.ground === CHAIR || DECKS.includes(b.ground) || (!b.ground && b.x > 80 && b.x < 546 && b.y < 432 && b.y > 330);
  // La nuit, les gens sont repeints par-dessus les lumières : ce qui passe devant eux est effacé de ce calque-là.
  function hideFront(ctx, t) {
    inFront(ctx, chairAt(t), lastCrowd);
  }

  // ---------- La nuit ----------

  const LAMPS = [
    { x: 628, y: 437, r: 70, rgb: LAMP },        // la lanterne du chalet
    { x: 955, y: 480, r: 60, rgb: LAMP },        // le petit réverbère
    { x: 1212, y: 448, r: 80, rgb: LAMP },       // le grand réverbère
    { x: 343, y: 302, r: 60, rgb: LAMP },        // les lampes sous la poulie
    { x: 306, y: 323, r: 44, rgb: LAMP },
    { x: 382, y: 323, r: 44, rgb: LAMP },
    { x: 752, y: 494, r: 90, rgb: WARM },        // la vitrine
    { x: 628, y: 500, r: 40, rgb: WARM },        // la porte
    { x: 488, y: 344, r: 46, rgb: WARM },        // la cabine
  ];
  // L'éclairage : les lampes et les fenêtres s'allument au crépuscule, et tout s'éteint au cœur de la nuit, quand
  // le monde dort (WorldSky.deepNight, de minuit à 8 h) : vitrine, chalet, cabine, réverbères, ville, dameuse.
  const lampsOn = (light) => smooth(0.25, 0.7, 1 - light);
  const awake = () => 1 - (Sky()?.deepNight?.() ?? 0);
  // L'illustration peint ses fenêtres et ses lampes allumées. Éteintes, on les repeint à partir de l'illustration
  // elle-même (cadres, croisillons, reflets gardés) : le jour, une vitre qui renvoie le ciel ; au cœur de la nuit,
  // une vitre sombre, bleu nuit. La forme vient du calque des lumières.
  let panes = null;
  function makePane(decor, lights, filter, tint, shine) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.filter = filter;
    g.drawImage(decor, 0, 0, W, H);
    g.filter = "none";
    g.globalCompositeOperation = "multiply";
    g.fillStyle = tint;
    g.fillRect(0, 0, W, H);
    // Un reflet en biais, discret, comme sur une vraie vitre.
    g.globalCompositeOperation = "lighter";
    for (let x = -H; x < W; x += 46) {
      g.fillStyle = `rgba(255, 255, 255, ${shine})`;
      g.beginPath();
      g.moveTo(x, H);
      g.lineTo(x + 9, H);
      g.lineTo(x + 9 + H, 0);
      g.lineTo(x + H, 0);
      g.fill();
    }
    g.globalCompositeOperation = "destination-in";
    g.drawImage(lights, 0, 0, W, H);
    return c;
  }
  function unlit(ctx) {
    const light = Sky()?.state?.().light ?? 1;
    const on = lampsOn(light);
    const day = 1 - on;
    const night = on * (1 - awake());
    if (day < 0.01 && night < 0.01) return;
    const { decor, lights } = img();
    if (!panes && decor?.width && lights?.width) {
      panes = {
        day: makePane(decor, lights, "grayscale(1) brightness(0.95) contrast(0.7)", "#9db2dc", 0.07),
        night: makePane(decor, lights, "grayscale(1) brightness(0.32) contrast(0.85)", "#46557f", 0.03),
      };
    }
    if (!panes) return;
    ctx.save();
    if (day > 0.01) {
      ctx.globalAlpha = day;
      ctx.drawImage(panes.day, 0, 0);
    }
    if (night > 0.01) {
      ctx.globalAlpha = night;
      ctx.drawImage(panes.night, 0, 0);
    }
    ctx.restore();
  }
  function animateLight(ctx, t, sky) {
    garlandLights(ctx, t, lampsOn(sky.light));
    const on = lampsOn(sky.light) * awake();
    if (on > 0.01) {
      const lights = img().lights;
      if (lights) {
        ctx.globalAlpha = on;
        ctx.drawImage(lights, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const flicker = (i) => 0.9 + 0.1 * Math.sin(t * (7 + i) + i * 3) * Math.sin(t * 2.3 + i);
      LAMPS.forEach((l, i) => {
        const buzz = t - fx.lamp < 0.8 && i === 2 ? (Math.sin(t * 60) > 0 ? 0.3 : 1) : 1;
        glow(ctx, l.x, l.y, l.r, 0.5 * on * flicker(i) * buzz, l.rgb);
      });
      // La lumière de la vitrine et des lampes sur la neige du trottoir.
      glow(ctx, 752, 624, 130, 0.35 * on, WARM, 0.18);
      glow(ctx, 955, 624, 70, 0.3 * on, LAMP, 0.2);
      glow(ctx, 1212, 624, 90, 0.35 * on, LAMP, 0.2);
      glow(ctx, 343, 432, 110, 0.3 * on, LAMP, 0.18);
      // Les phares de la dameuse.
      const g = groomer(t);
      glow(ctx, g.x + g.d * 6, g.y - 2, 10, 0.9 * on, LAMP);
      glow(ctx, g.x + g.d * 26, g.y - 4, 26, 0.25 * on, LAMP, 0.4);
      ctx.restore();
    }
    overlay(ctx, t);
  }

  // Les bulles et les flèches, au-dessus du voile de la nuit.
  function overlay(ctx, t) {
    bubbles.draw(ctx, t);
    const me = lastCrowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b) return;
    const chair = chairAt(t);
    const y = b.y - topOf(me) - 26 + Math.sin(t * 6) * 4;
    // Assis à quai : ↓ pour descendre.
    if (b.sit && b.ground === CHAIR) {
      if (chair.phase === "stop") A.chip(ctx, b.x, y, 1);
      // Là-haut, hors de l'écran : un repère au bord du haut.
      if (b.y - topOf(me) < 0) {
        const x = clamp(b.x, 30, W - 30);
        A.chip(ctx, x, 22 + Math.sin(t * 6) * 3, -1);
      }
      return;
    }
    const spot = spotFor(b);
    if (!spot) return;
    if (spot.id === "embarquer" && !(atStation(chair, t) && Math.abs(b.x - chair.seatX) <= 44)) return;
    A.chip(ctx, b.x, y, 1);
  }

  function leave() {
    parts.length = 0;
    prints.length = 0;
    fx.tree.length = 0;
    breathAt.clear();
  }

  Maps.define({
    id: "pistes",
    sceneChair: chairAt,
    sceneQueue(t, crowd) {
      const guests = skiers.map(s => {
        const at = s.at;
        if (!at || at.air || at.moving) return null;
        return { x: at.x, y: at.y - topOf(s.person) * (at.sit ? .83 : 1), ride: at.ride };
      });
      return { guests, renter: asleep(RENTER.id, t) ? null : renterAt(t, crowd) };
    },
    steps: (b) => (SNOWY.has(b.ground) ? "snow" : null),
    name: "Le Pied des pistes",
    art: {
      chair: "/assets/monde/pistes/telesiege.webp?v=1",
    },
    spawn: { x: 1200, y: GROUND_Y - 2, d: -1 },
    surfaces,
    walls: [-700, W - 14],
    sky: { colors: ["#6d86c8", "#a3b6e4", "#e6c7e6", "#f2dcef"], bottom: 420 },
    exits: [
      // La Gare Kafville, au bout du trottoir : on arrive sur le quai, au pied de la palissade.
      { side: "right", to: "gare", spawn: { x: 44, y: 538, d: 1 } },
      // Le haut de l'écran, dans le siège : la carte d'en haut (elle n'existe pas encore, la sortie attend).
      { side: "top", to: UP_TO, y: -30, spawn: { x: 640, y: 300, d: -1 } },
    ],
    // Où en est le télésiège à l'instant t (horloge commune) : sound.js le lit (le câble qui grince).
    lift: (t) => lift(t),
    // Où débarque celui qui redescend de la carte du télésiège : sur le quai, sous la roue.
    liftLanding: { x: 337, y: 428, d: 1 },
    paintSky,
    paintBack,
    animate,
    away,
    animateFront,
    hideFront,
    animateLight,
    leave,
  });
  // Les images, relues à chaque chargement : le Pied des pistes de l'année ou celui de Noël.
  Object.defineProperty(Maps.pistes, "art", {
    enumerable: true,
    configurable: true,
    get: () => ({
      ...Object.fromEntries(LAYERS.map((key) => [key, SRC[key][wantNoel() ? 1 : 0]])),
      chair: "/assets/monde/pistes/telesiege.webp?v=1",
    }),
  });
})();
