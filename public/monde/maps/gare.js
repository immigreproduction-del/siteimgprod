/* La Gare — à gauche des Toits : on y arrive par l'arche du mur rose (le bord droit ramène dans la rue des
   Toits). Le décor est une illustration (assets/monde/gare/gare.webp) dont le ciel est découpé : le vrai ciel
   de jour et de nuit passe derrière, et tout ce qui bouge est posé par-dessus.
   Le quai est en 2,5D, comme le Supermarché (physics.js, zone walk auto) : ← / → longent le quai, ↑ / ↓ vont
   vers les bâtiments ou vers la bande jaune, on rapetisse un peu au fond, on passe devant et derrière les
   autres, et l'on s'enfonce sous l'arche du guichet et le long de la balustrade. Sauter fait un petit bond,
   sauf au pied du décor : un vrai saut, pour grimper.
   Le train, le même pour tout le monde (l'horaire de la ligne, ligne.js, sur l'heure commune) : il passe dans un
   sens puis dans l'autre. À chaque passage, l'annonce, la cloche, il entre en gare en ralentissant, s'arrête,
   ouvre ses portes, des voyageurs descendent et montent, le chef de gare siffle, il repart. À l'aller (entré par
   la gauche, il repart vers la droite), ↓ au bord du quai devant une porte ouverte : on monte, et il emmène à
   Armadillo (un petit trajet à la fenêtre, puis on y arrive dans le train). Au retour, il vient d'Armadillo par
   la droite, on en descend, et il repart vers la gauche sans personne. Deux fois sur trois, un train de marchandises
   passe entre deux, sans s'arrêter, dans un grand souffle. Le tableau des départs donne l'heure du prochain
   train et les lieux du Kafmonde avec le monde qui y est (WorldPlan.counts).
   Le bord gauche mène au Pied des pistes, par le trottoir.
   Ce qui sert (↑ contre le décor, la flèche jaune le dit) : le panneau des pistes (une boule de neige passe
   par-dessus la palissade), le kiosque (un journal et sa une), le guichet (un billet et une réplique), la
   corde de la cloche, le distributeur (une canette tombe et désaltère), le Photomaton (trois flashs, puis la
   bande de photos de ton perso), la balustrade (la vue), le chariot à bagages (il roule), les lampes (elles
   grésillent). S'asseoir (↓) : le banc (à côté du dormeur) et son dossier, les marches des deux escaliers,
   les terrasses, les valises, le panneau, la palissade, les lampadaires, la balustrade, le haut de l'horloge.
   La vie de la gare : le chef de gare et son sifflet, le guichetier, le vendeur de journaux, un voyageur qui
   dort sur le banc, des voyageurs qui tirent leur valise, celui qui court après le train et le rate, des
   pigeons qui s'envolent quand on passe. L'horloge donne la vraie heure de Paris. La nuit, les lampes, les
   fenêtres, le guichet, le tableau et la verrière de la passerelle s'allument.
   Chemins : quai → panneau → palissade ; quai → store du kiosque (rebond) → toit du kiosque → caisses →
   lampe, tuyau → toit de la gare → cheminée, dôme de l'horloge ; quai → banc → dossier → lampadaire → cloche
   → terrasse ; quai → escaliers → passerelle → verrière, lampadaire du mur → mur rose ; quai → valises. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const Physics = window.WorldPhysics;
  const { W, H } = Maps;
  const { TAU, clamp } = A;
  const KEY = Physics.KEY;
  const INK = Ink.INK;
  const Art = () => window.WorldArt;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const slope = (x1, y1, x2, y2, extra = {}) => ({ x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => slope(points[i][0], points[i][1], x2, y2, extra));
  const ledge = (points, extra = {}) => Ink.ledge(points.map(([x, y]) => [P(x), P(y)])).map((s) => Object.assign(s, extra));
  const scene = () => Maps.gare?.img?.scene || null;
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), y === undefined ? undefined : P(y), vol);
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const pick = (list, person, t) => list[(hash(person.id) + Math.floor(t / 2)) % list.length];
  // La nuit, les gens du décor dorment (sky.js) ; seed propre à la gare (le chef d'Armadillo a ses heures à lui).
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`gare-${seed}`, t));
  // Les voyageurs aux vitres du train : les mêmes ici et à Armadillo (c'est le même train).
  const riding = (car, D) => !window.WorldSky?.asleep?.(`train-voiture${car}`, D);
  const bubbles = A.bubbles();
  // Une bulle prévue plus tard (une annonce en deux temps) attend son heure : les bulles jettent celles
  // qui sont trop en avance.
  const waiting = [];
  let sayNow = 0;
  let away = false;
  const say = (key, x, y, text, at, extra) => {
    if (away) return;
    if (at - sayNow > 0.8) waiting.push({ key, x, y, text, at, extra });
    else bubbles.say(key, P(x), P(y), text, at, extra);
  };
  function flushSays(t) {
    sayNow = t;
    for (let i = waiting.length - 1; i >= 0; i -= 1) {
      const n = waiting[i];
      if (n.at - t > 0.8) continue;
      waiting.splice(i, 1);
      bubbles.say(n.key, P(n.x), P(n.y), n.text, n.at, n.extra);
    }
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  }
  function inked(c, fill, line = 3) {
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  }

  // ---------- Le quai, en profondeur ----------

  // Le fond du quai suit le pied du décor (x, y de l'illustration) : la palissade, le kiosque, le mur de la
  // gare, l'arche du guichet où l'on s'enfonce jusqu'au comptoir, le banc, le distributeur, le Photomaton, la
  // balustrade sous la passerelle (plus au fond), le chariot à bagages qui avance, le pied de l'escalier, et
  // l'arche du mur rose ouverte sur les Toits. Devant : la bande jaune, au bord du quai.
  // Les angles sont en biais (moins d'un pour un) : en longeant le fond, on contourne le pilier, le Photomaton
  // ou le chariot au lieu d'y rester coincé (physics.js arrête de côté devant une marche plus raide).
  const FRONT = 722;
  const DEEP = 662;
  const BACK_LINE = [
    [0, 690], [158, 690], [160, 690], [398, 690], [402, 686], [446, 686],
    [474, 664], [620, 664], [650, 690], [660, 692], [806, 692], [810, 690], [996, 690],
    [1022, 668], [1240, 668], [1280, 702], [1390, 702], [1414, 690], [1420, 694], [1454, 694], [1460, 690],
    [1584, 688], [1590, 692], [1610, 692], [1616, 680], [1672, 680],
  ];
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const backAt = (x) => lerpLine(BACK_LINE, x);
  // Un peu plus petit au fond (sous l'arche du guichet), un peu plus grand sur la bande jaune.
  const scaleAt = (y) => 0.88 + 0.14 * clamp((y - DEEP) / (FRONT - DEEP), 0, 1.05);
  const floors = path(BACK_LINE, { solid: true });
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(DEEP), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x) => P(backAt(x / K)),
    scale: (y) => scaleAt(y / K),
    // ↑ au fond sert l'objet devant soi (guichet, distributeur, pied de l'escalier…) là où la flèche jaune le
    // montre : il n'y fait pas sauter. Sous l'arche, il saute comme ailleurs.
    upLeap: (x) => (spotFor(x / K)?.id ?? "arche") === "arche",
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  const atBack = (body) => body.aisle && laneOf(body) <= P(backAt(body.x / K)) + 1.5;
  const atFront = (body) => body.aisle && laneOf(body) >= P(FRONT) - 1.5;

  // ---------- Le décor où l'on grimpe ----------

  const SIGN_TOP = span(28, 146, 568, { seat: true });       // le panneau des pistes
  const FENCE_TOP = span(0, 152, 458, { seat: true });       // le haut de la palissade
  const AWNING = span(168, 392, 552, { bounce: 1000 });      // le store rayé du kiosque rebondit
  const KIOSK_ROOF = span(160, 400, 443, { seat: true });    // le toit-terrasse du kiosque
  const CRATES = span(234, 346, 380, { seat: true });
  const KIOSK_LAMP = span(204, 234, 252, { seat: true });
  const PIPE = span(256, 290, 290);
  const ROOF = span(368, 468, 284, { seat: true });          // le toit de la gare, à gauche de l'horloge
  const CHIMNEY = span(398, 448, 168, { seat: true });
  const DOME = ledge([[462, 266], [492, 228], [522, 198], [548, 181], [566, 177], [584, 181], [610, 198], [640, 228], [668, 266]]);
  const KNOB = span(554, 576, 142, { seat: true });          // la boule au sommet du dôme
  const TERRACE = span(652, 806, 372, { seat: true });       // la terrasse au-dessus du banc
  const BELL = span(672, 732, 424);                          // le haut de la cloche : DONG
  const LAMP_POST = span(672, 700, 476, { seat: true });     // le lampadaire devant la gare
  const COUNTER = span(478, 622, 603);                       // le comptoir du guichet
  const BENCH = span(664, 804, 650, { seat: true });
  const BENCH_BACK = span(670, 798, 598, { seat: true });
  const VENDING = span(812, 896, 530, { seat: true });
  const BOOTH = span(906, 1010, 517, { seat: true });
  const RAIL = span(1016, 1250, 616, { seat: true });        // la balustrade sous la passerelle
  const DECK = span(970, 1390, 398, { seat: true });         // la passerelle
  const GLASS = ledge([[970, 272], [1030, 226], [1100, 198], [1176, 188], [1252, 198], [1322, 226], [1384, 272]]);
  const CASES = [span(1296, 1358, 594, { seat: true }), span(1272, 1296, 613, { seat: true }), span(1358, 1378, 633, { seat: true })];
  const LAMP_RIGHT = span(1424, 1450, 474, { seat: true });
  const LAMP_HIGH = span(1478, 1506, 262, { seat: true });
  const WALL = [span(1508, 1548, 338), span(1548, 1588, 252), span(1588, 1626, 172), span(1626, 1672, 96, { seat: true })];
  // Les escaliers de la passerelle (on s'assoit sur les marches) : à gauche en deux volées, du pied derrière le
  // Photomaton au palier contre la gare, puis jusqu'à la passerelle ; à droite d'une traite, jusqu'au quai.
  const STAIRS = [
    slope(846, 467, 948, 688, { stairs: true, seat: true }),
    slope(846, 465, 974, 398, { stairs: true, seat: true }),
    slope(1388, 398, 1500, 470, { stairs: true, seat: true }),
    slope(1500, 470, 1558, 688, { stairs: true, seat: true }),
  ];
  const surfaces = [
    ...floors, SIGN_TOP, FENCE_TOP, AWNING, KIOSK_ROOF, CRATES, KIOSK_LAMP, PIPE, ROOF, CHIMNEY, ...DOME, KNOB,
    TERRACE, BELL, LAMP_POST, COUNTER, BENCH, BENCH_BACK, VENDING, BOOTH, RAIL, DECK, ...GLASS, ...CASES,
    LAMP_RIGHT, LAMP_HIGH, ...WALL, ...STAIRS,
  ];
  const SEATS = surfaces.filter((s) => s.seat);
  // Ceux qui sont sur une terrasse : sa rambarde repasse devant eux, en transparence (elle est presque aussi
  // haute qu'eux). Sur la passerelle, on marche devant la sienne : on doit se voir regarder passer les trains.
  const BEHIND_RAILS = new Map([[TERRACE, "terrace"], [KIOSK_ROOF, "kiosk"], [CRATES, "kiosk"]]);

  // ---------- Ce qu'on fait contre le décor (↑ au fond du quai) ----------

  const SPOTS = [
    { id: "panneau", x1: -40, x2: 158 },
    { id: "kiosque", x1: 158, x2: 402 },
    { id: "applique", x1: 402, x2: 470, lamp: "applique" },
    { id: "guichet", x1: 470, x2: 628 },
    { id: "lampadaire", x1: 628, x2: 700, lamp: "lampadaire" },
    { id: "cloche", x1: 700, x2: 746 },
    { id: "banc", x1: 746, x2: 806 },
    { id: "distributeur", x1: 806, x2: 904 },
    { id: "photomaton", x1: 904, x2: 1012 },
    { id: "balustrade", x1: 1012, x2: 1250 },
    { id: "chariot", x1: 1250, x2: 1408 },
    { id: "lampadaire2", x1: 1408, x2: 1462, lamp: "lampadaire2" },
    { id: "escalier", x1: 1462, x2: 1590 },
    { id: "arche", x1: 1590, x2: 1720 },
  ];
  const spotFor = (x) => SPOTS.find((s) => x >= s.x1 && x < s.x2) || null;
  const spotAt = (body) => (atBack(body) ? spotFor(body.x / K) : null);

  // ---------- Le train ----------

  // L'horaire est celui de la ligne (ligne.js) : le train passe ici deux fois par tour, vers la droite à l'aller
  // (il va à Armadillo), vers la gauche au retour (il en revient, puis s'en va vers nulle part). Chaque passage se
  // décrit sur PERIOD s qui finissent au départ (phase, de ligne.js) : l'annonce, la cloche, l'entrée en gare (il
  // ralentit), l'arrêt, les portes, le sifflet, le départ.
  const LINE = window.KafLine;
  const PERIOD = LINE.PERIOD;
  const T = { announce: 130, bell: 145, arrive: 151, stop: 160, open: 161.2, call: 169, whistle: 174, close: 176.4, shut: 177.4, horn: 178.6, leave: 10 };
  const RAIL_Y = 858;          // le rail de devant, où roulent les roues
  const LOCO = 360;
  const CAR = 430;
  const GAP = 10;
  const CARS = 3;
  const LENGTH = LOCO + CARS * (CAR + GAP);
  const STOP = 1652;           // le nez de la loco, à l'arrêt (le train remplit le quai)
  const START = -40;           // le nez entre par la gauche
  const PULL = (2 * (1672 + 60 + LENGTH - STOP)) / (T.leave * T.leave);
  const DOOR_AT = [110, 320];  // les deux portes de chaque voiture, depuis son bout gauche
  const DOOR_W = 64;
  const carLeft = (head, i) => head - LOCO - (i + 1) * (CAR + GAP);
  const doorsOf = (head) => {
    const list = [];
    for (let i = 0; i < CARS; i += 1) for (const o of DOOR_AT) list.push(carLeft(head, i) + o);
    return list;
  };
  // Son mouvement et ses sprites sont décrits comme s'il allait vers la droite (head : le nez de la loco). Au retour
  // (heading -1), il entre par la droite et repart vers la gauche : tout est retourné autour du milieu de la gare au
  // dessin (MIR), les portes et les sons aussi.
  let heading = 1;
  const MIR = (x) => (heading < 0 ? 1672 - x : x);
  const mirrored = (c) => { if (heading < 0) { c.translate(1672, 0); c.scale(-1, 1); } };
  const EAST_DOORS = doorsOf(STOP);
  const doorsFor = (dir) => (dir < 0 ? EAST_DOORS.map((x) => 1672 - x) : EAST_DOORS);
  let DOORS = doorsFor(heading);
  // Le passage du moment (ou le prochain) donne le sens : les portes et les voyageurs du décor le suivent.
  function setHeading(dir) {
    if (dir === heading) return;
    heading = dir;
    DOORS = doorsFor(dir);
    placeDoorKeys();
  }

  function passenger(t) {
    const v = LINE.visit("gare", t);
    setHeading(v.dir);
    const phase = v.phase;
    if (phase < T.leave) return { head: STOP + 0.5 * PULL * phase * phase, speed: PULL * phase, doors: 0, phase, state: "depart", departure: v.departure, dir: v.dir, to: v.to };
    if (phase < T.arrive) return null;
    const departure = v.departure;
    if (phase < T.stop) {
      const k = (phase - T.arrive) / (T.stop - T.arrive);
      return { head: START + (STOP - START) * (1 - (1 - k) ** 2), speed: (2 * (STOP - START) / (T.stop - T.arrive)) * (1 - k), doors: 0, phase, state: "arrive", departure, dir: v.dir, to: v.to };
    }
    const doors = phase < T.open - 0.8 ? 0 : phase < T.open ? (phase - (T.open - 0.8)) / 0.8
      : phase < T.close ? 1 : phase < T.shut ? 1 - (phase - T.close) / (T.shut - T.close) : 0;
    return { head: STOP, speed: 0, doors, phase, state: "quai", departure, dir: v.dir, to: v.to };
  }
  // Le prochain départ (vers Armadillo : dir 1).
  const nextDeparture = (t, dir) => LINE.next("gare", t, dir).at;

  // Le train de marchandises : deux passages sur trois, 100 s avant que le train de voyageurs reparte (phase 80,
  // la gare est alors vide), de droite à gauche, sans s'arrêter (le nez à gauche).
  const FREIGHT = { at: 80, call: 72, speed: 1500 };
  const F_LOCO = 300;
  const WAGON = 320;
  const WAGONS = ["box", "tank", "sand", "apples", "coins", "box2"];
  const F_LENGTH = F_LOCO + WAGONS.length * (WAGON + GAP);
  const freightRuns = (n) => n % 3 !== 2;
  function freight(t) {
    const v = LINE.visit("gare", t);
    if (!freightRuns(v.n)) return null;
    const tau = v.phase - FREIGHT.at;
    if (tau < 0 || tau > (1672 + 80 + F_LENGTH) / FREIGHT.speed) return null;
    return { head: 1672 + 40 - FREIGHT.speed * tau, tau };
  }

  // ---------- L'heure de Paris ----------

  const PARIS = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  let parisAt = { s: -1, h: 0, m: 0, sec: 0 };
  function paris(t) {
    const s = Math.floor(t);
    if (s !== parisAt.s) {
      const parts = {};
      for (const part of PARIS.formatToParts(new Date(s * 1000))) parts[part.type] = part.value;
      parisAt = { s, h: Number(parts.hour) % 24, m: Number(parts.minute), sec: Number(parts.second) };
    }
    return parisAt;
  }
  const hhmm = (t) => {
    const { h, m } = paris(t);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  // ---------- Ce que l'image donne une fois chargée ----------

  // Pixels d'une zone de l'image gardés selon leur couleur (le reste devient transparent), recolorés au besoin.
  function pickPixels(image, [x, y, w, h], keep, recolor) {
    try {
      const s = pixels(image);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * s, y * s, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const data = g.getImageData(0, 0, canvas.width, canvas.height);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const [r, gr, b] = [px[i], px[i + 1], px[i + 2]];
        if (px[i + 3] < 110 || !keep(r, gr, b)) px[i + 3] = 0;
        else if (recolor) [px[i], px[i + 1], px[i + 2]] = recolor(r, gr, b);
      }
      g.putImageData(data, 0, 0);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }
  // Un morceau de l'image tel quel (son rectangle).
  function cutPiece(image, [x, y, w, h]) {
    try {
      const s = pixels(image);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      canvas.getContext("2d").drawImage(image, x * s, y * s, w * s, h * s, 0, 0, canvas.width, canvas.height);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }
  const drawPiece = (c, piece) => piece && c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);

  const BELL_ART = [662, 392, 82, 132];
  // La cloche seule (dorée, cernée de noir) et le mur qu'elle cache : quand elle se balance, c'est elle qui
  // bouge, pas le rectangle autour. On part de son or (rempli de proche en proche), on prend son contour,
  // puis le mur dessous est comblé en dégradé d'un bord à l'autre de la cloche.
  function bellPieces(image) {
    try {
      const s = pixels(image);
      const [x, y, w, h] = BELL_ART;
      const W = Math.round(w * s);
      const H = Math.round(h * s);
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * s, y * s, W, H, 0, 0, W, H);
      const data = g.getImageData(0, 0, W, H);
      const px = data.data;
      const gold = (p) => px[p * 4] > 120 && px[p * 4 + 1] > 50 && px[p * 4 + 1] - px[p * 4 + 2] > 40;
      const dark = (p) => px[p * 4] + px[p * 4 + 1] + px[p * 4 + 2] < 150;
      const limit = Math.round(74 * s);        // au-delà : la fenêtre allumée
      const core = new Uint8Array(W * H);
      const stack = [Math.round(H * 0.38) * W + Math.round(W / 2)];
      while (stack.length) {
        const p = stack.pop();
        const px0 = p % W;
        const py0 = (p / W) | 0;
        if (px0 < 0 || px0 >= limit || py0 < 0 || py0 >= H || core[p] || !gold(p)) continue;
        core[p] = 1;
        stack.push(p - 1, p + 1, p - W, p + W);
      }
      const R = Math.round(2.5 * s);
      const near = new Uint8Array(W * H);
      for (let p = 0; p < W * H; p += 1) {
        if (!core[p]) continue;
        const cx = p % W;
        const cy = (p / W) | 0;
        for (let dy = -R; dy <= R; dy += 1) for (let dx = -R; dx <= R; dx += 1) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && nx < Math.min(W, limit) && ny >= 0 && ny < H) near[ny * W + nx] = 1;
        }
      }
      const mask = new Uint8Array(W * H);
      for (let p = 0; p < W * H; p += 1) mask[p] = near[p] && (core[p] || gold(p) || dark(p)) ? 1 : 0;
      // Le mur sous la cloche : chaque rang masqué est comblé d'un bord à l'autre.
      const patch = document.createElement("canvas");
      patch.width = W;
      patch.height = H;
      const pg = patch.getContext("2d");
      const fill = pg.createImageData(W, H);
      for (let row = 0; row < H; row += 1) {
        let a = 0;
        while (a < W) {
          if (!mask[row * W + a]) { a += 1; continue; }
          let b = a;
          while (b + 1 < W && mask[row * W + b + 1]) b += 1;
          const left = Math.max(0, a - 3);
          const right = Math.min(W - 1, b + 3);
          const lp = (row * W + (mask[row * W + left] ? right : left)) * 4;
          const rp = (row * W + (mask[row * W + right] ? left : right)) * 4;
          for (let c = a; c <= b; c += 1) {
            const k = b > a ? (c - a) / (b - a) : 0;
            const o = (row * W + c) * 4;
            for (let ch = 0; ch < 3; ch += 1) fill.data[o + ch] = px[lp + ch] + (px[rp + ch] - px[lp + ch]) * k;
            fill.data[o + 3] = 255;
          }
          a = b + 1;
        }
      }
      pg.putImageData(fill, 0, 0);
      for (let p = 0; p < W * H; p += 1) if (!mask[p]) px[p * 4 + 3] = 0;
      g.putImageData(data, 0, 0);
      return { bell: { canvas, x, y, w, h }, bellHole: { canvas: patch, x, y, w, h } };
    } catch {
      return { bell: cutPiece(image, BELL_ART), bellHole: null };
    }
  }
  const BELL_PIVOT = [702, 404];
  const CART_ART = [1246, 560, 166, 146];
  const AWNING_ART = [150, 444, 252, 122];
  const SIGN_ART = [18, 538, 136, 156];
  const VENDING_ART = [806, 522, 96, 170];
  const BOOTH_ART = [902, 510, 112, 182];
  const BRIDGE_ART = [790, 140, 640, 410];
  const RAILS_ART = { terrace: [648, 300, 166, 76], kiosk: [158, 392, 236, 54] };
  const LIT = (r, g, b) => r > 215 && g > 150 && b < 170;
  const LAMP_LIT = (r, g, b) => r > 225 && g > 175;
  const GLASS_PANE = (r, g, b) => b > 170 && g > 170 && r < 205 && b - r > 25;
  const warmer = (r, g, b) => [255, Math.min(255, g + 18), Math.min(220, b + 50)];
  const LIGHTS = {
    windows: [[412, 326, 58, 68], [728, 480, 66, 82], [244, 542, 84, 102], [470, 428, 160, 236], [828, 542, 52, 90], [926, 522, 74, 26]],
    lamps: [[192, 272, 54, 66], [396, 458, 48, 56], [656, 478, 58, 58], [1406, 474, 60, 62], [1462, 266, 60, 62],
      [1006, 282, 60, 30], [1146, 282, 60, 30], [1284, 282, 62, 30], [1066, 410, 56, 26], [1154, 410, 56, 26], [1242, 410, 56, 26]],
    glass: [[800, 180, 600, 230], [1380, 300, 60, 140]],
  };
  let picked = null;
  function readArt(image) {
    const cut = (rect) => cutPiece(image, rect);
    return {
      ...bellPieces(image),
      cart: cut(CART_ART),
      awning: cut(AWNING_ART),
      sign: cut(SIGN_ART),
      vending: cut(VENDING_ART),
      booth: cut(BOOTH_ART),
      bridge: cut(BRIDGE_ART),
      rails: Object.fromEntries(Object.entries(RAILS_ART).map(([key, rect]) => [key, pickPixels(image, rect, (r, g, b) => r + g + b < 330)])),
      counter: cut([474, 603, 152, 60]),
      windows: LIGHTS.windows.map((rect) => pickPixels(image, rect, LIT, warmer)).filter(Boolean),
      lamps: LIGHTS.lamps.map((rect) => pickPixels(image, rect, LAMP_LIT, warmer)).filter(Boolean),
      lampsOff: LIGHTS.lamps.map((rect) => pickPixels(image, rect, LAMP_LIT, (r, g, b) => [r * 0.45, g * 0.42, b * 0.5])),
      glass: LIGHTS.glass.map((rect) => pickPixels(image, rect, GLASS_PANE, (r, g, b) => [255, 236 + (g - 170) * 0.1, 170 + (b - 170) * 0.3])).filter(Boolean),
    };
  }

  // « Boing » : l'objet s'étire puis s'élargit, de moins en moins, ancré en bas (ou en haut).
  const kicks = new Map();
  const kick = (key, t) => kicks.set(key, t);
  const since = (key, t) => t - (kicks.get(key) ?? -99);
  function boing(c, piece, key, t, amount = 0.15, top = false) {
    const age = since(key, t);
    if (!piece || age < 0 || age > 1.2) return;
    const e = Math.exp(-age * 3.6);
    const wave = Math.sin(age * 20);
    const ax = piece.x + piece.w / 2;
    const ay = top ? piece.y : piece.y + piece.h;
    c.save();
    c.translate(ax, ay);
    c.scale(1 + amount * 0.55 * Math.max(0, -wave) * e, 1 + amount * Math.max(0, wave) * e);
    c.translate(-ax, -ay);
    drawPiece(c, piece);
    c.restore();
  }

  // ---------- Les lumières (calques mis en cache : rien n'est recréé à chaque image) ----------

  const glowCache = new Map();
  function glowSprite([r, g, b]) {
    const key = `${r},${g},${b}`;
    let canvas = glowCache.get(key);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const c = canvas.getContext("2d");
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, `rgba(${key}, 1)`);
      grad.addColorStop(0.35, `rgba(${key}, .42)`);
      grad.addColorStop(1, `rgba(${key}, 0)`);
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
      glowCache.set(key, canvas);
    }
    return canvas;
  }
  function glow(c, x, y, r, alpha, color, stretch = 1) {
    if (alpha < 0.01) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glowSprite(color), x - r, y - r * stretch, r * 2, r * 2 * stretch);
    c.globalAlpha = 1;
  }
  const WARM = [255, 200, 110];
  const GOLD = [255, 214, 120];
  const COLD = [170, 225, 255];
  const AMBER = [255, 170, 60];
  const WHITE = [255, 255, 255];

  // ---------- Les sprites du train (dessinés une fois, en px d'illustration × RES) ----------

  const RES = 1.6;
  const TOP = 548;             // le haut des sprites du train (illustration)
  let backwardText = false;
  function sprite(w, h, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * RES);
    canvas.height = Math.ceil(h * RES);
    const c = canvas.getContext("2d");
    c.scale(RES, RES);
    c.lineJoin = "round";
    c.lineCap = "round";
    // Les sprites du train retourné : leurs inscriptions sont écrites à l'envers, pour se lire à l'endroit une
    // fois le train retourné.
    if (backwardText) {
      for (const name of ["fillText", "strokeText"]) {
        const write = c[name].bind(c);
        c[name] = (text, x, y) => { c.save(); c.translate(x, y); c.scale(-1, 1); write(text, 0, 0); c.restore(); };
      }
    }
    draw(c);
    return canvas;
  }
  const CREAM = "#f4e6c6";
  const GREEN = "#2f6656";
  const GREEN_DARK = "#224c41";
  const GOLDEN = "#e9b949";
  const RED = "#c8503f";
  const STEEL = "#3b3540";
  const FRAME = "#2a2532";
  const WINDOWS = [[18, 64], [158, 204], [226, 272], [366, 412]];
  const WIN_Y = [606, 666];
  const DOOR_Y = [600, 730];

  // Une tête de voyageur derrière une vitre (dans le sprite : elle voyage avec le train).
  function rider(c, x, color, eyes, turn) {
    c.save();
    rr(c, x - 17, 652, 34, 20, 9);
    inked(c, color, 2);
    c.beginPath();
    c.arc(x, 638, 14, 0, TAU);
    inked(c, color, 2);
    c.fillStyle = "#fff";
    for (const dx of [-5, 5]) {
      c.beginPath();
      c.ellipse(x + dx + turn * 3, 636, 3.2, 4, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = INK;
    for (const dx of [-5, 5]) {
      c.beginPath();
      c.arc(x + dx + turn * 4, 637 - eyes, 1.8, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function carSprite(index, empty = false) {
    return sprite(CAR + 8, 300, (c) => {
      c.translate(4, -TOP);
      // Le châssis, les coffres et les cadres des bogies (les roues tournent à part).
      c.fillStyle = FRAME;
      c.fillRect(10, 750, CAR - 20, 34);
      for (const [x, w] of [[146, 54], [214, 40], [262, 34]]) {
        rr(c, x, 758, w, 24, 4);
        inked(c, "#3e3746", 2);
      }
      for (const bx of [70, CAR - 70]) {
        rr(c, bx - 54, 790, 108, 24, 7);
        inked(c, STEEL, 2.5);
        c.strokeStyle = "#5b5363";
        c.lineWidth = 2;
        for (const sx of [-8, 0, 8]) {
          c.beginPath();
          c.moveTo(bx + sx, 794);
          c.lineTo(bx + sx, 810);
          c.stroke();
        }
      }
      // La caisse : crème autour des vitres, vert en bas, filets dorés.
      c.save();
      rr(c, 0, 586, CAR, 168, 12);
      c.clip();
      c.fillStyle = GREEN;
      c.fillRect(0, 586, CAR, 168);
      c.fillStyle = CREAM;
      c.fillRect(0, 586, CAR, 94);
      c.fillStyle = "rgba(255, 255, 255, .35)";
      c.fillRect(0, 588, CAR, 5);
      c.fillStyle = "rgba(0, 0, 0, .16)";
      c.fillRect(0, 734, CAR, 20);
      c.fillStyle = "rgba(255, 255, 255, .12)";
      c.fillRect(0, 686, CAR, 8);
      c.fillStyle = GOLDEN;
      c.fillRect(0, 678, CAR, 6);
      c.fillRect(0, 597, CAR, 2.5);
      c.restore();
      rr(c, 0, 586, CAR, 168, 12);
      c.lineWidth = 3.5;
      c.strokeStyle = INK;
      c.stroke();
      // Le toit arrondi, ses aérateurs.
      c.beginPath();
      c.moveTo(4, 592);
      c.quadraticCurveTo(8, 571, 32, 568);
      c.lineTo(CAR - 32, 568);
      c.quadraticCurveTo(CAR - 8, 571, CAR - 4, 592);
      c.closePath();
      inked(c, "#4c5864", 3);
      c.strokeStyle = "#71808e";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(30, 575);
      c.lineTo(CAR - 30, 575);
      c.stroke();
      for (const vx of [96, 215, 334]) {
        rr(c, vx - 16, 560, 32, 10, 4);
        inked(c, "#5d6a77", 2);
      }
      // Les vitres : trouées (on voit le quai derrière), un voile de verre et un reflet. Quelques voyageurs.
      const riders = empty ? [] : [[], [[1, "#58a6ff", 2, 1], [3, "#ffd32e", 0, -1]], [[0, "#ff5c8a", 1, 1], [2, "#50d2a0", 2, -1]]][index] || [];
      c.globalCompositeOperation = "destination-out";
      for (const [x1, x2] of WINDOWS) {
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
        c.fill();
      }
      for (const dx of DOOR_AT) {
        c.fillRect(dx - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
      }
      c.globalCompositeOperation = "source-over";
      for (const [w, color, eyes, turn] of riders) rider(c, (WINDOWS[w][0] + WINDOWS[w][1]) / 2, color, eyes, turn);
      for (const [x1, x2] of WINDOWS) {
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
        c.fillStyle = "rgba(180, 222, 245, .26)";
        c.fill();
        c.save();
        c.clip();
        c.fillStyle = "rgba(255, 255, 255, .38)";
        c.beginPath();
        c.moveTo(x1 + 8, WIN_Y[1]);
        c.lineTo(x1 + 22, WIN_Y[1]);
        c.lineTo(x2 - 4, WIN_Y[0] + 10);
        c.lineTo(x2 - 4, WIN_Y[0]);
        c.lineTo(x2 - 12, WIN_Y[0]);
        c.closePath();
        c.fill();
        c.restore();
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
        c.lineWidth = 4;
        c.strokeStyle = INK;
        c.stroke();
        rr(c, x1 - 4, WIN_Y[0] - 4, x2 - x1 + 8, WIN_Y[1] - WIN_Y[0] + 8, 12);
        c.lineWidth = 2;
        c.strokeStyle = "#b99a62";
        c.stroke();
      }
      // L'encadrement des portes, les mains courantes dorées, la marche.
      for (const dx of DOOR_AT) {
        c.strokeStyle = INK;
        c.lineWidth = 4;
        c.strokeRect(dx - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
        c.strokeStyle = GOLDEN;
        c.lineWidth = 3;
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(dx + side * (DOOR_W / 2 + 7), 640);
          c.lineTo(dx + side * (DOOR_W / 2 + 7), 712);
          c.stroke();
        }
        rr(c, dx - DOOR_W / 2 - 4, 730, DOOR_W + 8, 12, 3);
        inked(c, "#4a4452", 2.5);
      }
      // KAFRAIL et le numéro de la voiture.
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `700 22px ${Maps.SIGN}`;
      c.lineWidth = 4;
      c.strokeStyle = GREEN_DARK;
      c.strokeText("KAFRAIL", 215, 712);
      c.fillStyle = GOLDEN;
      c.fillText("KAFRAIL", 215, 712);
      for (const nx of [40, CAR - 40]) {
        c.beginPath();
        c.arc(nx, 710, 13, 0, TAU);
        inked(c, GOLDEN, 2.5);
        c.font = `700 16px ${Maps.SIGN}`;
        c.fillStyle = GREEN_DARK;
        c.fillText(String(index + 1), nx, 711);
      }
    });
  }

  function locoSprite() {
    return sprite(LOCO + 60, 300, (c) => {
      c.translate(4, -TOP);
      // Le châssis, la traverse rouge et le chasse-pierres.
      c.fillStyle = FRAME;
      c.fillRect(0, 738, 352, 36);
      rr(c, 340, 724, 26, 34, 4);
      inked(c, RED, 2.5);
      for (const by of [732, 750]) {
        rr(c, 364, by - 4, 12, 8, 3);
        inked(c, "#8a8494", 2);
      }
      c.beginPath();
      c.moveTo(340, 758);
      c.lineTo(402, 812);
      c.lineTo(340, 812);
      c.closePath();
      inked(c, RED, 3);
      c.strokeStyle = "#8e3229";
      c.lineWidth = 2.5;
      for (let i = 1; i < 5; i += 1) {
        c.beginPath();
        c.moveTo(340 + i * 10, 758 + i * 8.7);
        c.lineTo(340 + i * 10, 812);
        c.stroke();
      }
      // La cabine : toit, grande fenêtre (trouée : le mécanicien y passe la tête), plaque K-01.
      rr(c, 0, 574, 114, 180, 8);
      inked(c, GREEN, 3.5);
      c.fillStyle = "rgba(255, 255, 255, .14)";
      c.fillRect(4, 578, 106, 6);
      c.fillStyle = GOLDEN;
      c.fillRect(2, 690, 110, 5);
      rr(c, -8, 560, 130, 18, 6);
      inked(c, "#3a2f3a", 3);
      c.globalCompositeOperation = "destination-out";
      rr(c, 20, 594, 70, 58, 10);
      c.fill();
      c.globalCompositeOperation = "source-over";
      rr(c, 20, 594, 70, 58, 10);
      c.fillStyle = "rgba(180, 222, 245, .2)";
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = INK;
      c.stroke();
      rr(c, 28, 704, 58, 26, 5);
      inked(c, GOLDEN, 2.5);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `700 17px ${Maps.SIGN}`;
      c.fillStyle = GREEN_DARK;
      c.fillText("K-01", 57, 718);
      // La chaudière, ses cerclages, ses dômes, la cheminée, la boîte à fumée et le phare.
      rr(c, 108, 628, 214, 96, 30);
      inked(c, GREEN, 3.5);
      c.fillStyle = "rgba(255, 255, 255, .2)";
      c.fillRect(126, 636, 180, 9);
      c.fillStyle = "rgba(0, 0, 0, .18)";
      c.fillRect(120, 704, 196, 14);
      for (const bx of [158, 212, 266]) {
        c.fillStyle = GOLDEN;
        c.fillRect(bx - 3, 630, 6, 92);
      }
      rr(c, 290, 622, 58, 106, 12);
      inked(c, "#2a2633", 3.5);
      c.fillStyle = "#8a8494";
      for (let ry = 640; ry < 716; ry += 14) {
        c.beginPath();
        c.arc(300, ry, 2, 0, TAU);
        c.fill();
      }
      rr(c, 300, 566, 30, 62, 4);
      inked(c, "#2a2633", 3);
      rr(c, 292, 554, 46, 16, 5);
      inked(c, "#2a2633", 3);
      c.fillStyle = GOLDEN;
      c.fillRect(294, 566, 42, 3);
      c.beginPath();
      c.ellipse(216, 628, 22, 18, 0, Math.PI, TAU);
      inked(c, "#d9a441", 3);
      c.beginPath();
      c.ellipse(156, 630, 14, 11, 0, Math.PI, TAU);
      inked(c, "#d9a441", 2.5);
      rr(c, 118, 600, 8, 28, 3);
      inked(c, "#d9a441", 2);
      rr(c, 318, 596, 30, 26, 5);
      inked(c, "#d9a441", 2.5);
      c.beginPath();
      c.arc(350, 609, 9, 0, TAU);
      inked(c, "#fff1b0", 2.5);
      // La plaque KAF EXPRESS et la passerelle de la chaudière.
      rr(c, 160, 686, 108, 24, 6);
      inked(c, "#d9a441", 2.5);
      c.font = `700 14px ${Maps.SIGN}`;
      c.fillStyle = "#5a2a1e";
      c.fillText("KAF EXPRESS", 214, 699);
      c.fillStyle = "#3a3442";
      c.fillRect(108, 724, 240, 9);
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.strokeRect(108, 724, 240, 9);
      // Le cylindre, au-dessus de la roue avant.
      rr(c, 282, 766, 62, 30, 8);
      inked(c, "#3e3746", 2.5);
    });
  }

  // Le train de marchandises : une loco diesel orange et des wagons (chacun son chargement).
  function freightLocoSprite() {
    return sprite(F_LOCO + 40, 300, (c) => {
      c.translate(4, -TOP);
      c.fillStyle = FRAME;
      c.fillRect(6, 744, F_LOCO - 12, 34);
      c.beginPath();
      c.moveTo(0, 760);
      c.lineTo(-30, 812);
      c.lineTo(10, 812);
      c.closePath();
      inked(c, "#f2c230", 3);
      rr(c, 0, 600, F_LOCO, 150, 14);
      inked(c, "#e8913a", 3.5);
      c.fillStyle = "#2a2633";
      c.fillRect(2, 690, F_LOCO - 4, 18);
      c.fillStyle = "#f2c230";
      for (let x = 10; x < F_LOCO - 10; x += 36) {
        c.beginPath();
        c.moveTo(x, 708);
        c.lineTo(x + 18, 708);
        c.lineTo(x + 6, 690);
        c.lineTo(x - 12, 690);
        c.closePath();
        c.fill();
      }
      rr(c, 0, 576, 92, 34, 10);
      inked(c, "#e8913a", 3);
      c.globalCompositeOperation = "destination-out";
      rr(c, 14, 612, 60, 40, 8);
      c.fill();
      c.globalCompositeOperation = "source-over";
      rr(c, 14, 612, 60, 40, 8);
      c.fillStyle = "rgba(180, 222, 245, .3)";
      c.fill();
      c.lineWidth = 3.5;
      c.strokeStyle = INK;
      c.stroke();
      c.strokeStyle = "rgba(0, 0, 0, .25)";
      c.lineWidth = 2;
      for (let x = 120; x < F_LOCO - 20; x += 22) {
        c.beginPath();
        c.moveTo(x, 618);
        c.lineTo(x, 676);
        c.stroke();
      }
      c.beginPath();
      c.arc(-2, 640, 8, 0, TAU);
      inked(c, "#fff1b0", 2.5);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `700 20px ${Maps.SIGN}`;
      c.lineWidth = 4;
      c.strokeStyle = "#7a3a12";
      c.strokeText("FRET 42", 200, 652);
      c.fillStyle = "#fff4dc";
      c.fillText("FRET 42", 200, 652);
    });
  }
  function wagonSprite(kind) {
    return sprite(WAGON + 8, 300, (c) => {
      c.translate(4, -TOP);
      c.fillStyle = FRAME;
      c.fillRect(8, 746, WAGON - 16, 32);
      for (const bx of [60, WAGON - 60]) {
        rr(c, bx - 48, 786, 96, 24, 7);
        inked(c, STEEL, 2.5);
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      const label = (text, y, fill = "#fff4dc", ink = INK, size = 18) => {
        c.font = `700 ${size}px ${Maps.SIGN}`;
        c.lineWidth = 4;
        c.strokeStyle = ink;
        c.strokeText(text, WAGON / 2, y);
        c.fillStyle = fill;
        c.fillText(text, WAGON / 2, y);
      };
      if (kind === "box" || kind === "box2") {
        const color = kind === "box" ? "#9c4a32" : "#3f7a5c";
        rr(c, 0, 606, WAGON, 144, 8);
        inked(c, color, 3.5);
        c.strokeStyle = "rgba(0, 0, 0, .22)";
        c.lineWidth = 2;
        for (let x = 20; x < WAGON; x += 20) {
          c.beginPath();
          c.moveTo(x, 610);
          c.lineTo(x, 746);
          c.stroke();
        }
        rr(c, WAGON / 2 - 50, 618, 100, 120, 4);
        c.lineWidth = 3;
        c.strokeStyle = INK;
        c.stroke();
        label(kind === "box" ? "KAF CARGO" : "COLIS DU KAFMONDE", 676, "#fff4dc", INK, kind === "box" ? 22 : 16);
      } else if (kind === "tank") {
        rr(c, 6, 640, WAGON - 12, 30, 6);
        c.fillStyle = FRAME;
        c.fill();
        rr(c, 10, 608, WAGON - 20, 120, 60);
        inked(c, "#b8c3cc", 3.5);
        c.fillStyle = "rgba(255, 255, 255, .45)";
        c.fillRect(40, 622, WAGON - 80, 10);
        rr(c, WAGON / 2 - 18, 594, 36, 16, 4);
        inked(c, "#97a3ad", 2.5);
        label("EAU POUR L'OASIS", 676, "#2f6aa8", "#fff", 18);
      } else {
        rr(c, 0, 680, WAGON, 70, 6);
        inked(c, kind === "coins" ? "#3c6fb4" : "#7a5a3a", 3.5);
        if (kind === "sand") {
          c.beginPath();
          c.moveTo(10, 682);
          c.quadraticCurveTo(80, 600, 160, 626);
          c.quadraticCurveTo(240, 590, WAGON - 10, 682);
          c.closePath();
          inked(c, "#f0c98a", 3);
          label("SABLE POUR LE GRAND ERG", 716, "#fff4dc", INK, 15);
        } else if (kind === "apples") {
          const random = Ink.seeded(42);
          for (let i = 0; i < 40; i += 1) {
            const ax = 18 + random() * (WAGON - 36);
            const ay = 676 - random() * 26 * Math.sin((ax / WAGON) * Math.PI);
            c.beginPath();
            c.arc(ax, ay, 9, 0, TAU);
            inked(c, random() < 0.25 ? "#8fd14f" : "#e5484d", 2);
          }
          label("POMMES DE KAFVILLE", 716, "#fff4dc", INK, 16);
        } else {
          const random = Ink.seeded(7);
          for (let i = 0; i < 46; i += 1) {
            const ax = 16 + random() * (WAGON - 32);
            const ay = 676 - random() * 34 * Math.sin((ax / WAGON) * Math.PI);
            c.beginPath();
            c.ellipse(ax, ay, 10, 6, 0, 0, TAU);
            inked(c, "#ffd32e", 2);
          }
          label("KAFPOINTS · FRAGILE", 716, "#ffd32e", INK, 17);
        }
      }
    });
  }

  // Un jeu de sprites par sens : au retour, leurs inscriptions sont écrites à l'envers (le train est retourné).
  const sprites = {};
  let freightSprites = null;
  const trainSprites = () => {
    if (!sprites[heading]) {
      backwardText = heading < 0;
      const loco = locoSprite();
      const cars = Array.from({ length: CARS }, (_, i) => carSprite(i));
      const empty = Array.from({ length: CARS }, (_, i) => carSprite(i, true));
      backwardText = false;
      freightSprites ||= {
        floco: freightLocoSprite(),
        wagons: Object.fromEntries([...new Set(WAGONS)].map((kind) => [kind, wagonSprite(kind)])),
      };
      sprites[heading] = { loco, cars, empty, ...freightSprites };
    }
    return sprites[heading];
  };

  // Une roue : jante, rayons qui tournent (angle), moyeu.
  function wheel(c, x, y, r, angle, color = "#3d3842") {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    inked(c, color, 2.5);
    c.strokeStyle = "rgba(255, 255, 255, .28)";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = angle + (i * TAU) / 6;
      c.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25);
      c.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    }
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.22, 0, TAU);
    inked(c, GOLDEN, 1.8);
  }

  // ---------- Le train à l'écran ----------

  function drawPassengerTrain(c, train, t, crowd, mask) {
    const sp = trainSprites();
    c.save();
    mirrored(c);
    const head = train.head;
    const angle = (head / 32) % TAU;
    const shake = train.speed > 20 ? Math.sin(t * 40) * 0.8 : 0;
    // Les voitures, de la queue à la tête.
    for (let i = CARS - 1; i >= 0; i -= 1) {
      const left = carLeft(head, i);
      if (left > 1700 || left + CAR < -40) continue;
      // Ce qu'on voit par les portes ouvertes : l'intérieur, sombre, et sa lampe.
      for (const dx of DOOR_AT) {
        const x = left + dx;
        if (train.doors > 0) {
          c.fillStyle = `rgba(30, 18, 40, ${0.38 * train.doors})`;
          c.fillRect(x - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
          c.fillStyle = `rgba(255, 220, 150, ${0.55 * train.doors})`;
          c.fillRect(x - DOOR_W / 2, DOOR_Y[0], DOOR_W, 5);
        }
      }
      // La nuit, les voyageurs des vitres sont couchés : la voiture roule vide (sauf un couche-tard).
      c.drawImage(riding(i, train.departure) ? sp.cars[i] : sp.empty[i], left - 4, TOP + shake, CAR + 8, 300);
      for (const dx of DOOR_AT) doorPanels(c, left + dx, train.doors, shake);
      for (const bx of [70, CAR - 70]) for (const wx of [-30, 30]) wheel(c, left + bx + wx, RAIL_Y - 20, 20, angle * 1.6);
      // L'attelage avec la voiture suivante.
      c.fillStyle = STEEL;
      c.fillRect(left + CAR - 2, 764, GAP + 4, 8);
    }
    // La loco : roues motrices et bielle, puis la caisse.
    const loco = head - LOCO;
    const drivers = [150, 222, 294];
    c.drawImage(sp.loco, loco - 4, TOP + shake, LOCO + 60, 300);
    wheel(c, loco + 54, RAIL_Y - 22, 22, angle * 1.45);
    wheel(c, loco + 336, RAIL_Y - 17, 17, angle * 1.9);
    for (const dx of drivers) wheel(c, loco + dx, RAIL_Y - 32, 32, angle, "#a83a30");
    const pin = (dx) => [loco + dx + Math.cos(angle) * 15, RAIL_Y - 32 + Math.sin(angle) * 15];
    const [ax, ay] = pin(drivers[0]);
    const [bx, by] = pin(drivers[2]);
    rr(c, ax - 5, ay - 5, bx - ax + 10, 10, 5);
    inked(c, "#c9c3cf", 2.5);
    c.strokeStyle = "#c9c3cf";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(loco + 314, 781);
    c.lineTo(bx, by);
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.stroke();
    if (!mask) driver(c, loco, t, train);
    // Ceux qui sont montés : à une vitre, près de leur porte.
    for (const person of crowd) {
      const ride = aboard.get(person.id);
      if (!ride) continue;
      const doorX = carLeft(head, ride.car) + DOOR_AT[ride.side];
      seated(c, person, doorX, shake, train);
    }
    c.restore();
  }

  // Les deux battants d'une porte coulissante (open : 0 fermée, 1 ouverte), coupés au cadre.
  function doorPanels(c, x, open, shake) {
    if (open >= 1) return;
    const half = DOOR_W / 2;
    c.save();
    c.beginPath();
    c.rect(x - half, DOOR_Y[0] + shake, DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
    c.clip();
    for (const side of [-1, 1]) {
      const px = x + side * open * half + (side < 0 ? -half : 0);
      rr(c, px + 1, DOOR_Y[0] + 2 + shake, half - 2, DOOR_Y[1] - DOOR_Y[0] - 4, 3);
      inked(c, RED, 2.5);
      rr(c, px + 6, DOOR_Y[0] + 14 + shake, half - 12, 40, 5);
      c.fillStyle = "rgba(180, 222, 245, .55)";
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.restore();
  }

  // Le mécanicien, à la fenêtre de la cabine : il salue au départ.
  function driver(c, loco, t, train) {
    const person = DRIVER.person;
    const art = Art();
    if (!art) return;
    person.body.d = 1;
    person.anim.breath += 0.016;
    if (train.state === "depart" && train.phase < 3 && !(person.gesture && performance.now() < person.gesture.until)) person.gesture = { g: 0, until: performance.now() + 1800 };
    c.save();
    rr(c, loco + 20, 594, 70, 58, 10);
    c.clip();
    c.translate(loco + 52, 700);
    c.scale(1.05 / K, 1.05 / K);
    art.drawCharacter(c, person, 0, 0, performance.now());
    c.restore();
  }

  // Un joueur monté : sa tête et ses épaules à la vitre voisine de sa porte (le reste de lui ne se voit pas).
  function seated(c, person, doorX, shake, train) {
    const art = Art();
    if (!art) return;
    const ride = aboard.get(person.id);
    const [x1, x2] = WINDOWS[ride.side === 0 ? 0 : 3];
    const carX = doorX - DOOR_AT[ride.side];
    const wx = carX + (x1 + x2) / 2;
    const ghost = { ...person, body: { ...person.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d: train.speed > 0 ? -1 : 1 }, vanish: 0, appear: 0 };
    c.save();
    rr(c, carX + x1, WIN_Y[0] + shake, x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
    c.clip();
    // Assis contre la vitre : la tête et les épaules dans la fenêtre, quelle que soit sa taille.
    c.translate(wx, WIN_Y[0] + 16 + (topOf(ghost) * 0.9) / K + shake);
    c.scale(0.9 / K, 0.9 / K);
    art.drawCharacter(c, ghost, 0, 0, performance.now());
    c.restore();
  }

  function drawFreight(c, train, t) {
    const sp = trainSprites();
    const angle = (-train.head / 22) % TAU;
    const shake = Math.sin(t * 55) * 1.2;
    c.save();
    // La loco est en tête, à gauche (le train va vers la gauche) : dessinée retournée.
    c.translate(train.head, 0);
    c.drawImage(sp.floco, -4, TOP + shake, F_LOCO + 40, 300);
    for (const bx of [60, F_LOCO - 60]) for (const wx of [-28, 28]) wheel(c, bx + wx, RAIL_Y - 22, 22, angle);
    let x = F_LOCO + GAP;
    for (const kind of WAGONS) {
      if (train.head + x < 1720 && train.head + x + WAGON > -40) {
        c.drawImage(sp.wagons[kind], x - 4, TOP + shake, WAGON + 8, 300);
        for (const bx of [60, WAGON - 60]) for (const wx of [-26, 26]) wheel(c, x + bx + wx, RAIL_Y - 20, 20, angle * 1.1);
      }
      c.fillStyle = STEEL;
      c.fillRect(x - GAP - 2, 764, GAP + 4, 8);
      x += WAGON + GAP;
    }
    c.restore();
    // Des traits de vitesse.
    c.save();
    c.strokeStyle = "rgba(255, 255, 255, .5)";
    c.lineWidth = 3;
    const random = Ink.seeded(Math.floor(t * 20));
    for (let i = 0; i < 9; i += 1) {
      const y = 600 + random() * 200;
      const x0 = train.head + random() * F_LENGTH;
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x0 + 80 + random() * 120, y);
      c.stroke();
    }
    c.restore();
  }

  // ---------- Les personnages de la gare ----------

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
  const DRIVER = npc("mecanicien", "Le mécanicien", { c: 10, e: 0, h: 2, p: persoOf(2) });
  const CHIEF = npc("chef", "Le chef de gare", { c: 3, e: 2, h: 2, p: persoOf(5), a: 5 }, {
    talk: ["Le train part à l'heure. Toi, je ne sais pas.", "Pas de photos pendant le service.", "Derrière la bande jaune.", "Mon sifflet a plus d'autorité que toi.", "Trente ans de service. Jamais un retard.", "Le quai n'est pas une piste de danse.", "Le dormeur ? Il a un abonnement."],
  });
  const CLERK = npc("guichetier", "Le guichetier", { c: 8, e: 1, h: 0, p: persoOf(4), a: 1 });
  const VENDOR = npc("vendeur", "Le vendeur de journaux", { c: 11, e: 0, h: 4, p: persoOf(3) });
  const SLEEPER = npc("dormeur", "Le dormeur", { c: 5, e: 3, h: 3, p: persoOf(1) });
  // Les voyageurs : un trajet de points [τ, x, y, réglages] autour du départ le plus proche (τ en secondes,
  // négatif avant le départ), seulement certains tours (when). pop : descend du train ; board : monte (il
  // disparaît) ; say : ce qu'il dit en arrivant au point ; bag : sa valise à roulettes.
  const TRAVELERS = [
    npc("valise", "Madame Valise", { c: 1, e: 1, h: 9, p: persoOf(3) }, {
      when: () => true, bag: "#e5484d",
      keys: [[-18.2, 732, 722, { pop: true }], [-17.2, 742, 706], [-13, 1000, 698, { say: "Enfin arrivée." }], [-5, 1660, 690], [-4.4, 1720, 690]],
      talk: ["Pardon, je suis pressée.", "Ma valise a plus de tampons que moi.", "Vous êtes dans le passage.", "J'ai tout rangé par couleur. Sauf moi.", "On se connaît ? Non ? Tant mieux.", "Si vous voyez un taxi, criez."],
    }),
    npc("touriste", "Le touriste", { c: 6, e: 4, h: 4, p: persoOf(5), a: 1 }, {
      when: (n) => n % 3 !== 1, bag: "#ffd32e",
      keys: [[-17.8, 1172, 722, { pop: true }], [-16.8, 1160, 704], [-14, 1110, 700, { say: "Le Kafmonde… enfin." }], [-6, 1110, 700], [12, 300, 696, { say: "Un journal, s'il vous plaît." }],
        [18, 300, 696], [33, 1660, 692], [33.6, 1720, 692]],
      talk: ["C'est par où, Kafville ?", "Belle gare. Un peu rose.", "Je prends des photos. De tout.", "Vous êtes d'ici ? Vous avez de la chance.", "On m'a dit que le Kafé était un incontournable.", "Il faut un visa pour l'Oasis ?"],
    }),
    npc("presse", "Monsieur Pressé", { c: 10, e: 2, h: 11, p: persoOf(4) }, {
      when: () => true, bag: "#3b3f4a",
      keys: [[-56, 1720, 696], [-55.4, 1660, 696], [-44, 1180, 700, { say: "Il est en retard, ce train." }], [-19, 1180, 702], [-17, 1172, 721], [-16.4, 1172, 722, { board: true }]],
      talk: ["Je n'ai pas le temps.", "Mon train. MON train.", "Excusez-moi, je suis attendu.", "Mon agenda est plein jusqu'à jeudi.", "Je dors dans le train. C'est rentable.", "Pardon. Pardon. PARDON."],
    }),
    npc("mamie", "Mamie Kafette", { c: 8, e: 1, h: 3, p: persoOf(6) }, {
      when: (n) => n % 2 === 1, bag: "#8e69ff",
      keys: [[-56, 1720, 694], [-55.4, 1660, 694], [-36, 770, 708, { say: "Pourvu qu'il y ait de la place." }], [-15, 770, 708], [-12.5, 732, 721], [-12, 732, 722, { board: true }]],
      talk: ["De mon temps, le train était à vapeur. Ah, il l'est encore.", "Aide-moi avec ma valise, jeune.", "Armadillo, c'est pour mes rhumatismes.", "Tu as mangé, au moins ?", "J'ai des bonbons. Pas pour toi.", "Mon petit-fils fait du Rocket League. Je ne sais pas ce que c'est."],
    }),
    npc("retard", "Le retardataire", { c: 0, e: 5, h: 2, p: persoOf(2) }, {
      when: (n) => n % 2 === 0, bag: "#50d2a0", run: true,
      keys: [[-6.6, 1720, 712], [-6.2, 1660, 712, { say: "ATTENDEEEZ !" }], [-3.3, 972, 718], [-3, 962, 721, { say: "NOOON !", emote: 6 }], [6, 962, 718, { say: "Le prochain, c'est dans un bon moment." }],
        [9, 962, 712], [22, 1660, 696, { say: "J'irai à pied." }], [22.6, 1720, 696]],
      talk: ["Il était là, il y a une seconde.", "Je cours tout le temps.", "Ne me parle pas de ce train.", "Mon réveil est en retard, pas moi.", "Un jour, je l'aurai.", "J'ai couru depuis la plage. Pour rien."],
    }),
    // Les bavards : deux qui s'assoient sur le banc à côté du dormeur, deux qui discutent debout au kiosque.
    npc("leon", "Léon", { c: 4, e: 0, h: 6, p: persoOf(0) }, {
      when: () => true, bed: "banc", seat: [-74, 72], face: 1,
      keys: [[-90, 1720, 696], [-89.4, 1660, 696], [-76, 760, 700], [74, 760, 700], [88, 1660, 694], [88.6, 1720, 694]],
      talk: ["On discute, là.", "Assieds-toi, il y a de la place. Presque.", "Tu nous écoutes ?", "Le banc est complet. Le dormeur compte double."],
    }),
    npc("zoe", "Zoé", { c: 9, e: 2, h: 8, p: persoOf(6) }, {
      when: () => true, bed: "banc", seat: [-73, 72], face: -1,
      keys: [[-89, 1720, 698], [-88.4, 1660, 698], [-75, 796, 702], [74, 796, 702], [88.5, 1660, 696], [89.1, 1720, 696]],
      talk: ["Chut, il dort à côté.", "On parle de tout et de rien. Surtout de rien.", "Tu veux un bout de banc ?", "Pardon, on refait le monde."],
    }),
    npc("farid", "Farid", { c: 2, e: 1, h: 5, p: persoOf(2) }, {
      when: () => true, bed: "kiosque", face: 1,
      keys: [[-80, 1720, 702], [-79.4, 1660, 702], [-66, 334, 704], [62, 334, 704], [80, 1660, 700], [80.6, 1720, 700]],
      talk: ["On attend quelqu'un.", "Le kiosque a tout. Sauf ce que je cherche.", "Tu as l'heure ? Ah, l'horloge.", "On parle affaires. Petites affaires."],
    }),
    npc("nina", "Nina", { c: 7, e: 3, h: 1, p: persoOf(4) }, {
      when: () => true, bed: "kiosque", face: -1,
      keys: [[-79, 1720, 704], [-78.4, 1660, 704], [-65, 376, 706], [62, 376, 706], [80.5, 1660, 702], [81.1, 1720, 702]],
      talk: ["Il me raconte sa vie. Encore.", "Tu tombes bien, il commençait à radoter.", "On ne prend pas le train. On regarde.", "Reste, c'est le meilleur moment."],
    }),
  ];
  const BY_ID = Object.fromEntries(TRAVELERS.map((n) => [n.id, n]));
  // Vient-il pour le départ D ? Décidé une fois pour tout son trajet : couché, il ne disparaît pas en chemin, il ne
  // revient simplement pas au tour suivant (et revient au matin). Les deux d'un duo se couchent ensemble (bed).
  const comes = (n, D) => !asleep(n.bed || n.id, D);
  // Leurs points près d'une porte sont relevés pour le train de l'aller : au retour, ils suivent la porte retournée.
  function placeDoorKeys() {
    for (const traveler of TRAVELERS) {
      for (const key of traveler.keys) {
        key.east ??= key[1];
        const i = EAST_DOORS.findIndex((d) => Math.abs(d - key.east) <= 16);
        if (i >= 0) key[1] = DOORS[i] + (key.east - EAST_DOORS[i]) * heading;
      }
    }
  }
  // Ceux dont parlent les conversations : couchés, on ne parle pas d'eux.
  const NAMED = [["Valise", BY_ID.valise], ["retardataire", BY_ID.retard]];
  const DUOS = [
    { a: BY_ID.leon, b: BY_ID.zoe, lane: 0 },
    { a: BY_ID.farid, b: BY_ID.nina, lane: 1 },
  ];
  // Leurs conversations : chaque réplique répond à la précédente (a, b, a, b…). Une conversation par créneau,
  // prise dans un paquet battu sur l'horloge commune (le même pour tous) : aucune ne revient avant la fin du paquet.
  const DIALOGUES = [
    ["Tu prends le train ?", "Non. Je regarde les gens qui le prennent.", "C'est un loisir, ça ?", "Le meilleur. Et c'est gratuit."],
    ["Il fait doux ce soir.", "Il fait doux tous les soirs ici.", "Alors pourquoi tu le dis ?", "Pour remplir le silence."],
    ["Tu as goûté le kafé de Chez Kaf ?", "Trois fois aujourd'hui.", "Ça va ton cœur ?", "Il bat plus vite. Il est content."],
    ["Le chef de gare m'a regardé de travers.", "Il regarde tout le monde de travers.", "Même le train ?", "Surtout le train."],
    ["J'ai rêvé que j'étais un pigeon.", "Et alors ?", "Je mangeais des miettes de croissant. C'était bien.", "Tu devrais consulter.", "Un pigeon ?"],
    ["Tu crois qu'il y a vraiment du sable au Grand Erg ?", "Il y a même un wagon de sable qui y va.", "Ils apportent du sable dans le désert ?", "Faut croire qu'il en manquait."],
    ["Combien t'as de Kafpoints ?", "Ça ne se demande pas.", "Moi j'en ai deux cents.", "Moi aussi. Enfin, presque. Vingt."],
    ["Le dormeur, il est là depuis quand ?", "Depuis que je viens ici.", "Et tu viens depuis quand ?", "Depuis qu'il dort."],
    ["Si tu pouvais aller n'importe où ?", "La plage.", "C'est à quatre pas.", "Justement. Pas besoin de train."],
    ["Tu as entendu l'annonce ?", "Personne ne comprend les annonces.", "Moi si.", "Elle disait quoi ?", "Aucune idée. Mais je l'ai entendue."],
    ["Je vais me mettre au sport.", "Lequel ?", "Courir après les trains.", "Le retardataire fait ça tous les jours.", "Et il est en forme ?", "Il est surtout en retard."],
    ["Tu as vu la nouvelle lampe ?", "Laquelle ?", "Celle qui grésille.", "Elles grésillent toutes.", "C'est ça qui est beau."],
    ["Les Toits, tu y montes parfois ?", "Pour voir le coucher de soleil.", "Romantique.", "Non, il y a une antenne. Je capte mieux."],
    ["J'ai perdu mon billet.", "Tu n'en avais pas.", "C'est pour ça que je l'ai perdu.", "Logique imparable."],
    ["Il paraît qu'on peut monter skier.", "Le télésiège marche, oui.", "Et les pistes ?", "Bientôt, c'est bientôt."],
    ["Tu préfères le jour ou la nuit ?", "La nuit. Les lampes sont jolies.", "Moi le jour. On voit les pigeons.", "On voit les pigeons la nuit aussi.", "Pas pareil. Ils dorment."],
    ["J'ai fait des crêpes ce matin.", "Et tu n'en as pas gardé ?", "J'en ai gardé.", "Où ?", "Dans mon ventre."],
    ["Tu crois que le mécanicien connaît le chemin ?", "Il y a des rails.", "Oui mais s'il se trompe de rail ?", "Il n'y en a qu'un.", "Ah. Ça me rassure."],
    ["J'écris un livre.", "Sur quoi ?", "Sur un banc de gare.", "Ça parle de quoi ?", "De deux personnes qui parlent sur un banc.", "Je crois que je l'ai déjà lu."],
    ["Il y a des grenouilles qui parlent à Kafville.", "Des grenouilles ?", "Elles donnent des conseils.", "Bons ?", "Ça dépend du jour."],
    ["Tu as faim ?", "Toujours.", "Il y a des pommes à Kafville.", "Il faut attendre que l'arbre pousse.", "Alors j'attends ici."],
    ["Mon oncle travaillait aux chemins de fer.", "Il faisait quoi ?", "Il disait au train de partir.", "Comme le chef de gare ?", "En moins poli."],
    ["Je n'ai jamais pris ce train.", "Moi non plus.", "On vient quand même tous les jours.", "C'est notre train de vie."],
    ["Tu as entendu le fret passer ?", "Il a failli m'emporter ma casquette.", "Tu n'as pas de casquette.", "Plus maintenant."],
    ["Si les pigeons avaient des Kafpoints ?", "Ils achèteraient du pain.", "Et après ?", "Plus de pain."],
    ["J'ai vu un tatou hier.", "À la gare ?", "Au-delà du Grand Erg.", "Il t'a dit quelque chose ?", "Rien. Très poli."],
    ["Tu crois que la mer est froide ?", "À la plage ? Elle est tiède.", "Tu y es allé ?", "Non, mais elle a l'air tiède."],
    ["Pourquoi la gare est rose ?", "Parce que le gris, c'est triste.", "Et le bleu ?", "Le bleu, c'est le ciel. Faut pas lui voler."],
    ["Le photomaton m'a raté.", "Tu as bougé.", "J'ai cligné.", "Quatre fois ?", "J'étais ému."],
    ["Tu as déjà vu le chef de gare sourire ?", "Une fois.", "Quand ?", "Le train était à l'heure.", "Donc tous les jours ?", "Il a dû oublier de le refaire."],
    ["J'ai envie de partir loin.", "Le Grand Erg ?", "Plus loin.", "Il n'y a rien plus loin.", "Justement, c'est calme."],
    ["Tu connais Misty ?", "Tout le monde connaît Misty.", "Elle passe parfois par ici ?", "On ne sait jamais où elle est. C'est ça, son charme."],
    ["On m'a dit que le Kafé a une platine.", "Avec des vrais disques.", "Du jazz ?", "Et de la bossa. Et du silence, quand le disque est fini."],
    ["Tu as compris comment marche la valise de Madame Valise ?", "Elle roule toute seule.", "Elle a des roulettes.", "C'est ce que je dis."],
    ["J'apprends la flûte.", "Ici ?", "Le sifflet du chef m'inspire.", "Il ne fait qu'une note.", "On commence par une."],
    ["Il fait combien de wagons, le train ?", "Trois.", "Et la loco ?", "Elle ne compte pas, elle tire.", "C'est injuste pour elle."],
    ["Tu as rangé ta chambre ?", "J'ai déménagé à la gare.", "Pour ne pas ranger ?", "Le banc ne se range pas."],
    ["Tu crois aux fantômes ?", "Seulement à la nuit tombée.", "Il fait nuit.", "Alors j'y crois.", "Et maintenant ?", "Je me rapproche de toi."],
    ["Tu as une idée pour ce soir ?", "On reste là.", "Encore ?", "C'est une tradition.", "Depuis quand ?", "Depuis hier."],
    ["J'ai acheté un journal.", "Il dit quoi ?", "Que le train est parti à l'heure.", "C'est une nouvelle ?", "Chez nous, oui."],
    ["Le distributeur m'a donné deux canettes.", "Tu as payé ?", "Une fois.", "C'est ta journée.", "Non, c'est celle du distributeur. Il est généreux."],
    ["Tu sais siffler ?", "Comme le chef ?", "Comme n'importe qui.", "Alors non.", "Moi non plus. On est deux."],
  ];
  let deck = { epoch: -1, order: [] };
  // Les bulles qui viennent toutes seules (bavards, voyageurs qui arrivent) : une seule à la fois à l'écran.
  let ambientUntil = -1;
  function dialogueAt(k) {
    const size = DIALOGUES.length;
    const epoch = Math.floor(k / size);
    if (deck.epoch !== epoch) {
      const random = Ink.seeded(epoch * 7919 + 13);
      const order = DIALOGUES.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      deck = { epoch, order };
    }
    return DIALOGUES[deck.order[((k % size) + size) % size]];
  }
  // Un seul duo parle à la fois (un créneau sur deux chacun), puis un silence avant la conversation suivante.
  const CHAT_SLOT = 40;
  const LINE_GAP = 3.4;
  // Un duo installé (ni l'un ni l'autre en marche) dit la réplique du moment, chacun la sienne à son tour.
  function chatter(duo, t) {
    const wa = where.get(duo.a.id);
    const wb = where.get(duo.b.id);
    if (!wa || !wb || wa.moving || wb.moving) return;
    const slot = Math.floor(t / CHAT_SLOT);
    if (slot % DUOS.length !== duo.lane) return;
    const line = Math.floor((t - slot * CHAT_SLOT) / LINE_GAP);
    const lines = dialogueAt(slot);
    const all = lines.join(" ");
    if (NAMED.some(([name, n]) => all.includes(name) && !comes(n, slot * CHAT_SLOT))) return;
    if (line >= lines.length || duo.said === slot * 100 + line || t < ambientUntil - 0.3) return;
    duo.said = slot * 100 + line;
    const speaker = line % 2 ? duo.b : duo.a;
    const w = line % 2 ? wb : wa;
    ambientUntil = t + LINE_GAP;
    say(`pnj-${speaker.id}`, w.x / K, w.y / K - topOf(speaker.person) * w.s / K - 30, lines[line], t, { dur: LINE_GAP - 0.3 });
    sfx("chatter", w.x / K, w.y / K, 0.35);
  }
  const WALKERS = [CHIEF, ...TRAVELERS];
  // Le chef de gare, sur le tour du train (phase) : à son poste près de l'arche, il fait sa ronde, rejoint le
  // bord du quai quand le train arrive, lève sa palette et siffle, salue le départ, revient.
  const CHIEF_KEYS = [[0, 860, 716], [9, 860, 716], [18, 652, 704], [60, 652, 704], [74, 830, 706], [96, 830, 706], [110, 652, 704], [140, 652, 704], [151, 860, 716], [180, 860, 716]];

  // Où en est un trajet à l'instant tau : position (illustration), en marche ou non, sens.
  function track(keys, tau) {
    if (tau < keys[0][0] || tau > keys[keys.length - 1][0]) return null;
    let i = 1;
    while (i < keys.length - 1 && keys[i][0] < tau) i += 1;
    const [t0, x0, y0] = keys[i - 1];
    const [t1, x1, y1] = keys[i];
    const k = t1 > t0 ? clamp((tau - t0) / (t1 - t0), 0, 1) : 1;
    const moving = (x1 !== x0 || y1 !== y0) && k > 0 && k < 1;
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, moving, d: Math.sign(x1 - x0), speed: Math.hypot(x1 - x0, y1 - y0) / (t1 - t0 || 1) };
  }

  const where = new Map();     // id → { x, y (px de carte), s, d, alpha } : pour dessiner, les bulles, les heurts
  const topOf = (person) => Art()?.topOf?.(person) || 60;

  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    if (d) body.d = d;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }

  let lastTau = null;
  function updateNpcs(t, dt) {
    const near = LINE.nearest("gare", t);
    const D = near.at;
    const tau = t - D;
    const n = near.n;
    const now = performance.now();
    for (const traveler of TRAVELERS) {
      const at = traveler.when(n) && comes(traveler, D) ? track(traveler.keys, tau) : null;
      const person = traveler.person;
      if (!at) {
        where.delete(traveler.id);
        traveler.shown = false;
        continue;
      }
      const first = traveler.keys[0];
      const last = traveler.keys[traveler.keys.length - 1];
      if (!traveler.shown) {
        traveler.shown = true;
        person.vanish = 0;
        person.appear = first[3]?.pop ? now : 0;
        person.emote = null;
      }
      if (last[3]?.board && tau > last[0] - 0.4 && !person.vanish) person.vanish = now;
      // Arrêté : il se tourne vers celui avec qui il parle, et s'assoit s'il a sa place sur le banc.
      const seated = Boolean(traveler.seat && !at.moving && tau >= traveler.seat[0] && tau <= traveler.seat[1]);
      person.body.sit = seated;
      const y = seated ? 650 : at.y;
      const s = seated ? 0.96 : scaleAt(at.y);
      const speed = at.speed * K * (traveler.run ? 1.2 : 1.6);
      pose(traveler, at.moving, at.moving ? at.d || person.body.d : traveler.face || at.d || person.body.d, speed, dt);
      where.set(traveler.id, { x: P(at.x), y: P(y), s, d: person.body.d, bag: traveler.bag, moving: at.moving });
      // Arrivé à un point qui a sa phrase : il la dit.
      if (lastTau !== null && tau >= lastTau && tau - lastTau < 1) {
        for (const key of traveler.keys) {
          if (key[3]?.say && lastTau < key[0] && tau >= key[0] && t >= ambientUntil) {
            ambientUntil = t + 3;
            say(`pnj-${traveler.id}`, at.x, at.y - topOf(person) * s / K - 30, key[3].say, t, { dur: 2.8 });
            sfx("chatter", at.x, at.y, 0.7);
            if (key[3].emote !== undefined) person.emote = { e: key[3].emote, at: now, until: now + 2500 };
          }
        }
      }
      // Une valise qui roule claque sur les joints du quai.
      if (traveler.bag && at.moving && Math.floor(t / 0.9) !== Math.floor((t - dt) / 0.9)) sfx("clac", at.x, at.y, 0.12);
    }
    lastTau = tau;
    for (const duo of DUOS) chatter(duo, t);

    // Le chef de gare.
    const phase = LINE.visit("gare", t).phase;
    const chief = track(CHIEF_KEYS, phase);
    const cs = scaleAt(chief.y);
    pose(CHIEF, chief.moving, chief.moving ? chief.d : phase >= 151 || phase < 9 ? -1 : 1, chief.speed * K * 1.6, dt);
    where.set(CHIEF.id, { x: P(chief.x), y: P(chief.y), s: cs, d: CHIEF.person.body.d, paddle: phase >= 171 && phase < T.shut + 0.6 });
    if (phase >= 2 && phase < 4 && !(CHIEF.person.gesture && now < CHIEF.person.gesture.until)) CHIEF.person.gesture = { g: 0, until: now + 1800 };

    // Le guichetier se tourne vers la vitre puis vers ses papiers ; le vendeur aussi ; le dormeur dort.
    // La nuit, le kiosque ferme (le vendeur est rentré) et le guichetier pique du nez derrière sa vitre.
    CLERK.dozing = asleep(CLERK.id, t);
    VENDOR.gone = asleep(VENDOR.id, t);
    pose(CLERK, false, CLERK.dozing ? 1 : Math.sin(t * 0.5) > 0 ? -1 : 1, 0, dt);
    CLERK.person.anim.asleep = CLERK.dozing && t - (CLERK.wokeAt ?? -99) > 3.2 ? 1 : 0;
    pose(VENDOR, false, Math.sin(t * 0.37 + 1) > 0 ? 1 : -1, 0, dt);
    pose(SLEEPER, false, 1, 0, dt);
    SLEEPER.person.body.sit = true;
    const awake = t - (SLEEPER.wokeAt ?? -99) < 3.2;
    SLEEPER.person.anim.asleep = awake ? 0 : 1;
    if (!awake && Math.floor(t / 5.5) !== Math.floor((t - dt) / 5.5)) sfx("snore", SLEEPER_X, 650, 0.35);
  }

  function drawNpc(ctx, n, now) {
    const w = where.get(n.id);
    const art = Art();
    if (!w || !art) return;
    if (w.bag) suitcase(ctx, w, now);
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.scale(w.s, w.s);
    art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
    if (w.paddle) paddle(ctx, w);
  }

  // La valise à roulettes, tirée derrière son voyageur.
  function suitcase(ctx, w, now) {
    const back = -w.d;
    const bob = w.moving ? Math.abs(Math.sin(now / 90)) * 1.5 : 0;
    ctx.save();
    ctx.translate(w.x + back * 26 * w.s, w.y);
    ctx.scale(w.s, w.s);
    ctx.rotate(w.moving ? back * -0.22 : 0);
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(back * -4, -40 - bob);
    ctx.lineTo(back * -14, -58 - bob);
    ctx.stroke();
    rr(ctx, -12, -40 - bob, 24, 34, 5);
    ctx.fillStyle = w.bag;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .3)";
    ctx.fillRect(-8, -36 - bob, 4, 26);
    ctx.fillStyle = INK;
    for (const wx of [-7, 7]) {
      ctx.beginPath();
      ctx.arc(wx, -3, 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // La palette du chef de gare, levée au moment du départ.
  function paddle(ctx, w) {
    ctx.save();
    ctx.translate(w.x - 14 * w.s, w.y - 50 * w.s);
    ctx.scale(w.s, w.s);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-4, -40);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-5, -46, 10, 0, TAU);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-5, -46, 6, 0, TAU);
    ctx.fillStyle = "#3fbf6a";
    ctx.fill();
    ctx.restore();
  }

  // Le guichetier derrière son comptoir, le vendeur dans la vitrine du kiosque, le dormeur sur le banc.
  function drawStaff(ctx, c, now) {
    const art = Art();
    if (!art) return;
    // Le guichetier dépasse du comptoir de la tête et des épaules, quelle que soit sa taille.
    const clerkTop = (topOf(CLERK.person) * 0.92) / K;
    ctx.save();
    ctx.translate(P(596), P(Math.min(668, 603 - 64 + clerkTop)));
    ctx.scale(0.92, 0.92);
    art.drawCharacter(ctx, CLERK.person, 0, 0, now);
    ctx.restore();
    if (picked?.counter) onImage(ctx, (g) => drawPiece(g, picked.counter));
    if (CLERK.person.anim.asleep) snores(ctx, P(596), P(Math.min(668, 603 - 64 + clerkTop)) - topOf(CLERK.person) * 0.92, now);
    if (!VENDOR.gone) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(P(248), P(546), P(76), P(76));
      ctx.clip();
      ctx.translate(P(286), P(668));
      ctx.scale(0.85, 0.85);
      art.drawCharacter(ctx, VENDOR.person, 0, 0, now);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(P(SLEEPER_X), P(650));
    ctx.scale(0.96, 0.96);
    art.drawCharacter(ctx, SLEEPER.person, 0, 0, now);
    ctx.restore();
    if (SLEEPER.person.anim.asleep) snores(ctx, P(SLEEPER_X), P(650) - topOf(SLEEPER.person) * 0.96, now);
  }
  // Les Z qui montent en grossissant au-dessus d'une tête (comme au-dessus d'un joueur endormi).
  function snores(ctx, x, head, now) {
    ctx.save();
    ctx.font = `800 15px ${Art().FONT}`;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (now / 2400 + i / 3) % 1;
      const size = 0.7 + p * 0.7;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 4) * (1 - p);
      ctx.translate(x + 14 + p * 20 + Math.sin(p * 6 + i) * 4, head - 8 - p * 32);
      ctx.scale(size, size);
      ctx.rotate(-0.2);
      ctx.strokeStyle = INK;
      ctx.strokeText("Z", 0, 0);
      ctx.fillStyle = "#f2f6ff";
      ctx.fillText("Z", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
  const SLEEPER_X = 712;

  const inFront = (w, crowd) => crowd.some((p) => p.body.aisle && laneOf(p.body) < w.y - 2 && Math.abs(p.body.x - w.x) < 50 * w.s);
  const walkers = () => WALKERS.filter((n) => where.get(n.id)).sort((l, r) => where.get(l.id).y - where.get(r.id).y);

  // Rentrer dans quelqu'un (à la même profondeur) : il répond, pas plus d'une fois toutes les 6 s.
  const talked = new Map();
  function bumps(crowd, t) {
    for (const person of crowd) {
      if (!person.body.aisle) continue;
      const lane = laneOf(person.body);
      for (const n of WALKERS) {
        const w = where.get(n.id);
        if (!w || !n.talk || Math.abs(w.x - person.body.x) > 24 * w.s || Math.abs(w.y - lane) > 10 * w.s) continue;
        if (t - (talked.get(n.id) ?? -9) < 6) continue;
        talked.set(n.id, t);
        talk(person, n, t);
      }
    }
  }
  function talk(person, n, t) {
    const w = where.get(n.id);
    if (!w) return;
    // Ses phrases à tour de rôle : aucune ne revient avant qu'il les ait toutes dites.
    n.told = (n.told ?? hash(n.id)) + 1;
    say(`pnj-${n.id}`, w.x / K, w.y / K - topOf(n.person) * w.s / K - 30, n.talk[n.told % n.talk.length], t, { dur: 2.6 });
    sfx("chatter", w.x / K, w.y / K, 0.8);
  }

  // ---------- Les pigeons ----------

  const PIGEONS = [
    { home: [352, 712], perch: [300, 393] },
    { home: [560, 716], perch: [430, 282] },
    { home: [604, 706], perch: [742, 313] },
    { home: [1080, 708], perch: [1110, 331] },
    { home: [1150, 714], perch: [1236, 331] },
    { home: [1500, 712], perch: [1600, 165] },
  ].map((p, i) => ({ ...p, i, mode: "ground", at: -99, x: p.home[0], y: p.home[1], d: i % 2 ? 1 : -1 }));

  function scare(pigeon, t) {
    if (pigeon.mode !== "ground" && pigeon.mode !== "return") return;
    pigeon.mode = "fly";
    pigeon.at = t;
    pigeon.from = [pigeon.x, pigeon.y];
    pigeon.wait = 14 + ((pigeon.i * 7) % 11);
    if (pigeon.i % 3 === 0) sfx("flap", pigeon.x, pigeon.y, 0.6);
  }
  function updatePigeons(t, crowd, train) {
    const scared = (train && train.speed > 30) || since("bell", t) < 1 || since("freight", t) < 3;
    for (const pigeon of PIGEONS) {
      const age = t - pigeon.at;
      if (pigeon.mode === "ground") {
        pigeon.x = pigeon.home[0] + Math.sin(t * 0.3 + pigeon.i * 2) * 22;
        pigeon.y = pigeon.home[1];
        pigeon.d = Math.cos(t * 0.3 + pigeon.i * 2) > 0 ? 1 : -1;
        const near = crowd.some((p) => Math.abs(p.body.x / K - pigeon.x) < 70 && Math.abs(p.body.y / K - pigeon.y) < 40)
          || [...where.values()].some((w) => Math.abs(w.x / K - pigeon.x) < 60 && Math.abs(w.y / K - pigeon.y) < 30);
        if (near || scared) scare(pigeon, t);
      } else if (pigeon.mode === "fly") {
        const k = clamp(age / 1.2, 0, 1);
        const [fx, fy] = pigeon.from;
        const [px, py] = pigeon.perch;
        pigeon.x = fx + (px - fx) * k;
        pigeon.y = fy + (py - fy) * k - Math.sin(k * Math.PI) * 60;
        pigeon.d = px > fx ? 1 : -1;
        if (k >= 1) { pigeon.mode = "perch"; pigeon.at = t; }
      } else if (pigeon.mode === "perch") {
        pigeon.x = pigeon.perch[0];
        pigeon.y = pigeon.perch[1];
        if (age > pigeon.wait && !scared) {
          const busy = crowd.some((p) => Math.abs(p.body.x / K - pigeon.home[0]) < 110);
          if (!busy) { pigeon.mode = "return"; pigeon.at = t; pigeon.from = [pigeon.x, pigeon.y]; }
        }
      } else if (pigeon.mode === "return") {
        const k = clamp(age / 1.5, 0, 1);
        const [fx, fy] = pigeon.from;
        const [hx, hy] = pigeon.home;
        pigeon.x = fx + (hx - fx) * k;
        pigeon.y = fy + (hy - fy) * k - Math.sin(k * Math.PI) * 50;
        pigeon.d = hx > fx ? 1 : -1;
        if (k >= 1) { pigeon.mode = "ground"; pigeon.at = t; }
      }
    }
    if (Math.floor(t / 11) !== Math.floor((t - 0.02) / 11)) {
      const pigeon = PIGEONS[Math.floor(t / 11) % PIGEONS.length];
      if (pigeon.mode === "ground") sfx("roucou", pigeon.x, pigeon.y, 0.5);
    }
  }
  function drawPigeon(c, pigeon, t) {
    const flying = pigeon.mode === "fly" || pigeon.mode === "return";
    const s = pigeon.mode === "perch" ? 0.8 : flying ? 0.95 : scaleAt(pigeon.y);
    const peck = !flying && pigeon.mode === "ground" && Math.sin(t * 3 + pigeon.i * 1.7) > 0.6;
    c.save();
    c.translate(pigeon.x, pigeon.y);
    c.scale(pigeon.d * s, s);
    c.lineJoin = "round";
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    if (!flying) {
      c.strokeStyle = "#e07a3a";
      c.beginPath();
      c.moveTo(-2, -2);
      c.lineTo(-3, 0);
      c.moveTo(3, -2);
      c.lineTo(4, 0);
      c.stroke();
      c.strokeStyle = INK;
    }
    c.beginPath();
    c.moveTo(-14, -9);
    c.lineTo(-22, -12);
    c.lineTo(-20, -6);
    c.closePath();
    c.fillStyle = "#6f7884";
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(0, -9, 13, 8, -0.08, 0, TAU);
    c.fillStyle = "#a1aab6";
    c.fill();
    c.stroke();
    const hx = peck ? 13 : 10;
    const hy = peck ? -6 : -17;
    c.beginPath();
    c.arc(hx, hy, 5.2, 0, TAU);
    c.fillStyle = "#8b94a2";
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(120, 200, 150, .9)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(hx - 2, hy + 4, 4, 0.4, 2.2);
    c.stroke();
    c.fillStyle = "#e8b04a";
    c.beginPath();
    c.moveTo(hx + 4, hy - 1);
    c.lineTo(hx + 9, hy + 1);
    c.lineTo(hx + 4, hy + 2);
    c.closePath();
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(hx + 1.5, hy - 1.5, 1.2, 0, TAU);
    c.fill();
    // L'aile : repliée, ou qui bat.
    const flap = flying ? Math.sin(t * 26 + pigeon.i) : 0;
    c.beginPath();
    c.moveTo(-8, -11);
    if (flying) c.lineTo(-2, -11 - 18 * flap);
    else c.quadraticCurveTo(-2, -16, 6, -10);
    c.lineTo(6, -10);
    c.closePath();
    c.fillStyle = "#7d8691";
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.fill();
    c.stroke();
    c.restore();
  }

  // ---------- Ce qui réagit (horodaté sur l'heure commune) ----------

  const fx = { ball: null, can: null, photo: null, cases: null, ticket: null, paper: null };
  const used = new Map();      // dernière fois que chacun s'est servi de chaque chose (anti-rafale)
  const once = (person, id, t, gap = 1.2) => {
    const key = `${person.id}-${id}`;
    if (t - (used.get(key) ?? -99) < gap) return false;
    used.set(key, t);
    return true;
  };
  // Au-dessus de la tête, du pseudo et de la flèche jaune (en px de l'image).
  const lineAbove = (person) => person.body.y / K - topOf(person) * scaleAt(person.body.y / K) / K - 70;

  const SIGN_LINES = ["Les pistes, c'est à gauche.", "Le télésiège est juste là.", "Une boule de neige ? D'où elle sort ?", "Ça sent la raclette, par là."];
  const HEADLINES = [
    "KAFKALINO PERD ENCORE AU KAFMILLION",
    "LE GRAND ERG MANQUE D'EAU",
    "UN PIGEON ÉLU CHEF DE GARE",
    "LE PRIX DU KEBAB EN KAFPOINTS S'ENVOLE",
    "LES GRENOUILLES PARLENT. EN SILENCE.",
    "LES PISTES OUVRENT BIENTÔT",
    "LE TRAIN ARRIVE À L'HEURE. ENQUÊTE.",
  ];
  const CLERK_LINES = [
    "Un aller pour Armadillo. C'est offert.",
    "Retour ? On ne revient jamais vraiment d'Armadillo.",
    "Composte ton billet. Ou pas. Personne ne vérifie.",
    "Carte de réduction ? Non ? Plein tarif : rien.",
    "Le prochain pour Armadillo part à {heure}. Ne le ratez pas, le suivant se fait attendre.",
    "Guichet fermé. Ah non, c'est moi. Bonjour.",
  ];
  const VIEW_LINES = ["On voit les Toits d'ici.", "Une mouette. Ou un pigeon. Noté.", "Le Kafé est juste derrière.", "Joli. Un peu trop rose."];
  const CART_LINES = ["Il est lourd.", "Les valises de quelqu'un.", "Il roule. Un peu.", "Personne ne réclame ces bagages."];

  function useSpot(person, spot, t) {
    if (!once(person, spot.id, t)) return;
    const x = person.body.x / K;
    const y = lineAbove(person);
    const key = `${spot.id}-${person.id}`;
    switch (spot.id) {
      case "panneau":
        kick("sign", t);
        fx.ball = { at: t };
        sfx("thunk", 80, 600, 0.6);
        sfx("applause", 60, 400, 0.25);
        say(key, x, y, pick(SIGN_LINES, person, t), t, { dur: 2.6 });
        break;
      case "kiosque":
        if (VENDOR.gone) {
          say(key, x, y, pick(["Fermé. Le rideau est tiré.", "Plus de Kafjournal. Il dort.", "Le kiosque rouvre au matin."], person, t), t, { dur: 2.4 });
          break;
        }
        fx.paper = { at: t, text: HEADLINES[Math.floor(t * 7 + hash(person.id)) % HEADLINES.length] };
        sfx("unwrap", 286, 600, 0.7);
        say("vendeur", 286, 520, "Et un Kafjournal !", t, { dur: 2 });
        say(key, x, y - 20, fx.paper.text, t + 0.6, { big: true, dur: 4, color: "#fff2c4" });
        break;
      case "guichet":
        fx.ticket = { at: t, id: person.id, mine: person.isMe };
        if (person.isMe) ticketHeld = { at: t };
        sfx("ticket", 560, 620, 0.8);
        // Endormi : le billet sort quand même, il ne se réveille qu'à moitié.
        if (CLERK.dozing) {
          CLERK.wokeAt = t;
          say("guichetier", 596, 520, pick(["Mmh… servez-vous.", "Zzz… Composté. Zzz…", "Le guichet dort. Moi aussi."], person, t), t, { dur: 2.6 });
          break;
        }
        say("guichetier", 596, 520, CLERK_LINES[Math.floor(t * 3 + hash(person.id)) % CLERK_LINES.length].replace("{heure}", hhmm(nextDeparture(t, 1))), t, { dur: 3.2 });
        sfx("chatter", 596, 600, 0.6);
        break;
      case "applique":
      case "lampadaire":
      case "lampadaire2":
        kick(spot.lamp, t);
        sfx("buzzer", x, 600, 0.25);
        say(key, x, y, pick(["Ça grésille.", "La lampe cligne. Elle te reconnaît.", "Bzz."], person, t), t, { dur: 2 });
        break;
      case "cloche":
        ring(t);
        say(key, x, y, pick(["DONG.", "Tout le quai t'a entendu.", "La cloche, c'est pour les trains. Noté."], person, t), t, { dur: 2.2 });
        break;
      case "banc":
        wake(t, "Hmm ? Pas mon train.");
        break;
      case "distributeur":
        kick("vending", t);
        fx.can = { at: t, x, color: ["#e5484d", "#58a6ff", "#ffd32e", "#50d2a0"][Math.floor(t * 5) % 4], id: person.id };
        sfx("canette", 852, 660, 0.8);
        if (person.isMe && t - (canAt ?? -999) > 90) {
          canAt = t;
          Maps.nourish?.({ t: 18 });
        }
        say(key, x, y, pick(["Glou glou.", "Une canette. Tiède.", "Clonk. Désaltérant."], person, t + 1), t + 1.2, { dur: 2 });
        break;
      case "photomaton":
        fx.photo = { at: t, person, strip: null };
        sfx("flash", 960, 600, 0.6);
        say(key, x, y, "Ne bouge plus…", t, { dur: 1.6 });
        break;
      case "balustrade":
        say(key, x, y, pick(VIEW_LINES, person, t), t, { dur: 2.4 });
        sfx("roucou", 1130, 600, 0.4);
        break;
      case "chariot":
        kick("cart", t);
        fx.cases = { at: t, open: Math.floor(t) % 3 === 0 };
        sfx("cart", 1320, 650, 0.8);
        say(key, x, y, pick(CART_LINES, person, t), t, { dur: 2.2 });
        break;
      case "escalier":
        // ↑ au pied de l'escalier : on pose le pied sur les premières marches (on monte ensuite avec ←).
        if (person.isMe) {
          const body = person.body;
          const steps = STAIRS[3];
          const sx = clamp(body.x, P(1532), P(1556));
          Object.assign(body, { x: sx, y: Physics.surfaceY(steps, sx, 0) - 1, vx: 0, vy: 0, climb: false, aisle: false, hop: false, ground: steps });
          sfx("thunk", x, 640, 0.3);
        }
        say(key, x, y - 60, "← : on monte à la passerelle.", t, { dur: 2 });
        break;
      case "arche":
        say(key, x, y, "Par là, les Toits.", t, { dur: 1.8 });
        break;
      default:
    }
  }
  let canAt = null;
  let ticketHeld = null;

  function ring(t) {
    if (since("bell", t) < 0.6) return;
    kick("bell", t);
    sfx("cloche", 702, 460, 0.9);
    wake(t, "Hein ?! Quoi ? Le train ?");
  }
  function wake(t, line) {
    if (t - (SLEEPER.wokeAt ?? -99) < 4) return;
    SLEEPER.wokeAt = t;
    say("dormeur", SLEEPER_X, 540, line, t, { dur: 2.6 });
    sfx("gasp", 700, 640, 0.5);
  }

  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    const y = lineAbove(person);
    const key = `sit-${person.id}`;
    if (ground === BENCH) {
      if (Math.abs(x - SLEEPER_X) < 70) wake(t, "Chut… je dors.");
      else say(key, x, y, pick(["Le banc est froid.", "On attend le train. Ou pas.", "Assis à côté d'un inconnu. Noté."], person, t), t, { dur: 2.2 });
    } else if (ground === BENCH_BACK) say(key, x, y, "Assis sur le dossier. Rebelle.", t, { dur: 2 });
    else if (STAIRS.includes(ground)) say(key, x, y, pick(["Une pause sur les marches.", "Les marches sont fraîches."], person, t), t, { dur: 2 });
    else if (ground === TERRACE || ground === KIOSK_ROOF) say(key, x, y, pick(["Vue sur les voies.", "D'ici, on voit arriver les trains."], person, t), t, { dur: 2.2 });
    else if (CASES.includes(ground)) {
      kick("cart", t);
      sfx("squeak", x, 600, 0.6);
      say(key, x, y, pick(["Assis sur les valises de quelqu'un.", "Elles ne sont pas à moi. Noté."], person, t), t, { dur: 2.2 });
    } else if (ground === SIGN_TOP) say(key, x, y, "Assis sur le panneau des pistes.", t, { dur: 2 });
    else if (ground === FENCE_TOP) say(key, x, y, "Derrière la palissade : de la neige. Beaucoup.", t, { dur: 2.6 });
    else if (ground === KNOB) say(key, x, y, "Au-dessus de l'heure.", t, { dur: 2 });
    else if (ground === RAIL) say(key, x, y, pick(VIEW_LINES, person, t), t, { dur: 2.2 });
    else if (ground === DECK) say(key, x, y, "Le meilleur endroit pour voir passer les trains.", t, { dur: 2.4 });
  }

  function landOn(person, ground, t) {
    const x = person.body.x / K;
    if (ground === BELL) ring(t);
    else if (ground === AWNING) { kick("awning", t); sfx("bounce", x, 552, 0.6); }
    else if (ground === VENDING) { kick("vending", t); sfx("thunk", x, 530, 0.5); }
    else if (ground === BOOTH) { kick("booth", t); sfx("thunk", x, 517, 0.5); }
    else if (ground === COUNTER) say("guichetier", 596, 520, "Descends de mon comptoir.", t, { dur: 2.2 });
    else if (GLASS.includes(ground) && once(person, "glass", t, 4)) {
      sfx("chime", x, 230, 0.4);
      say(`glass-${person.id}`, x, lineAbove(person), "Le verre tient. Pour l'instant.", t, { dur: 2.2 });
    } else if (CASES.includes(ground)) { kick("cart", t); sfx("squeak", x, 600, 0.5); }
  }

  // ↓ au bord du quai : on monte (devant une porte ouverte), sinon on se fait rappeler à l'ordre.
  const aboard = new Map();    // id → { car, side, at }
  const downHeld = new Map();
  const upHeld = new Map();
  function doorFacing(body, train) {
    if (!train || train.state !== "quai" || train.doors < 0.9) return -1;
    const x = body.x / K;
    return DOORS.findIndex((d) => Math.abs(d - x) < DOOR_W / 2 - 4);
  }
  function edge(person, t, train, fresh) {
    const door = doorFacing(person.body, train);
    if (door >= 0) {
      if (!Maps.armagare) {
        if (fresh && once(person, "noerg", t, 4)) say(`edge-${person.id}`, person.body.x / K, lineAbove(person), "Armadillo n'est pas encore relié. Bientôt.", t, { dur: 2.6 });
        return;
      }
      if (train.to !== "armagare") {
        if (fresh && once(person, "terminus", t, 4)) say(`edge-${person.id}`, person.body.x / K, lineAbove(person), `Terminus. Pour Armadillo : ${hhmm(nextDeparture(t, 1))}.`, t, { dur: 2.6 });
        return;
      }
      if (aboard.has(person.id)) return;
      aboard.set(person.id, { car: Math.floor(door / 2), side: door % 2, at: t, x: person.body.x, lane: laneOf(person.body), departure: train.departure });
      person.vanish = performance.now();
      sfx("portes", DOORS[door], 700, 0.35);
      if (person.isMe) {
        const line = ticketHeld ? "Billet composté. Bon voyage." : "Sans billet ? Bon voyage quand même.";
        say("chef", where.get(CHIEF.id)?.x / K || 860, 560, line, t, { dur: 2.6 });
      }
      return;
    }
    if (fresh && once(person, "edge", t, 12)) {
      say(`edge-${person.id}`, person.body.x / K, lineAbove(person), pick(["Attention à la bordure du quai.", "Derrière la bande jaune.", "Le vide, en bas. Noté."], person, t), t, { dur: 2.2 });
    }
  }
  // Monté puis redescendu (on a bougé, porte encore ouverte), ou parti du lieu : on le retire du train.
  function updateAboard(crowd, t, train) {
    const ids = new Set(crowd.map((p) => p.id));
    for (const [id, ride] of aboard) {
      const person = crowd.find((p) => p.id === id);
      if (!ids.has(id) || !person) { aboard.delete(id); continue; }
      if (ride.arriving) continue;
      // Onglet en arrière-plan pendant le départ : le jeu s'arrête, et au retour le train est déjà parti. On reste dedans.
      if (ride.departure && t >= ride.departure - 2 && (person.isMe || t < ride.departure + TRIP.before + TRIP.length + 30)) continue;
      const moved = Math.abs(person.body.x - ride.x) > 2 || Math.abs(laneOf(person.body) - ride.lane) > 2;
      const open = train && train.state === "quai" && train.phase < T.close;
      const stale = t - ride.at > 70;
      if ((moved && open) || stale || (!train && !trip.departure && t - ride.at > 30)) {
        aboard.delete(id);
        person.vanish = 0;
        person.appear = performance.now();
      }
    }
  }

  // ---------- Arriver en train ----------
  // Le voyageur arrive assis à la fenêtre du train qui entre en gare, puis descend tout seul à sa porte quand
  // elles s'ouvrent. Chez les autres, on le reconnaît ainsi : assis au bord du quai, pile devant une porte,
  // pendant que le train approche ou attend (il ne peut pas s'y asseoir autrement).
  let myRide;                  // mon arrivée en cours : { door } ; undefined tant qu'on n'a pas regardé
  function arrivingDoor(person, train) {
    const body = person.body;
    if (!body.sit || body.y < P(FRONT) - 2 || (train && train.state === "depart")) return -1;
    return DOORS.findIndex((d) => Math.abs(P(d) - body.x) < 3);
  }
  function updateArrivals(crowd, t, train) {
    const now = performance.now();
    for (const person of crowd) {
      const door = arrivingDoor(person, train);
      const ride = aboard.get(person.id);
      if (door >= 0 && !ride) {
        aboard.set(person.id, { car: Math.floor(door / 2), side: door % 2, at: t, x: person.body.x, lane: laneOf(person.body), arriving: true });
        person.vanish = now;
      } else if (door < 0 && ride?.arriving) {
        aboard.delete(person.id);
        person.vanish = 0;
        person.appear = now;
      }
    }
  }
  // Moi : assis dans le train jusqu'à l'ouverture des portes (un peu après les autres selon la porte), puis debout.
  function myArrival(me, t, train) {
    if (!me) return;
    if (myRide === undefined) {
      const ride = window.KafmondeTrain;
      window.KafmondeTrain = null;
      myRide = ride && ride.to === "gare" && performance.now() - ride.at < 30000 ? { door: ride.door % DOORS.length } : null;
    }
    if (!myRide) return;
    const phase = LINE.visit("gare", t).phase;
    const coming = train ? train.state !== "depart" : phase > T.arrive - 25 && phase < T.arrive;
    const open = train && train.state === "quai" && (train.doors > 0.5 || train.phase > T.open + 0.3 + (myRide.door % 3) * 0.35);
    const body = me.body;
    // Une touche de déplacement descend tout de suite : on ne reste jamais coincé assis (30 s au plus).
    const wants = body.k & (KEY.left | KEY.right | KEY.up | KEY.down | KEY.jump);
    if (!coming || open || wants || t - (myRide.since ??= t) > 30) {
      Object.assign(body, { sit: false, vx: 0, vy: 0 });
      if (!wants) body.x -= 6;
      myRide = null;
      const ride = aboard.get(me.id);
      if (ride?.arriving) {
        aboard.delete(me.id);
        me.vanish = 0;
        me.appear = performance.now();
      }
      return;
    }
    Object.assign(body, { x: P(DOORS[myRide.door]), y: P(FRONT), vx: 0, vy: 0, sit: true });
  }
  // Ma porte d'arrivée, pour la gare d'où je pars : sur le quai, juste devant elle, assis (encore dans le train).
  const trainDoor = (i) => ({ x: P(doorsFor(LINE.arriving("gare"))[i % DOORS.length]), y: P(FRONT), d: -1, sit: true });

  // ---------- Le trajet jusqu'à Armadillo (une scène par-dessus la toile, rien que pour moi) ----------

  // On descend du train sur le quai de la gare d'Armadillo, devant le train à l'arrêt (au milieu du quai).
  const KP = 1280 / 2000;
  const armaSpawn = () => ({ x: 1000 * KP, y: 838 * KP, d: -1 });
  const ARMADILLO_NAME = "Armadillo";
  const trip = { departure: null, go: false, layer: null, raf: 0, started: 0 };
  // Le trajet ne commence qu'une fois le train sorti de la gare (T.leave) : on le voit partir en entier. Il dure
  // le temps que le train met à entrer à Armadillo (TRAVEL, ligne.js), moins le chargement : on y arrive avec lui.
  const TRIP = { before: T.leave, length: LINE.TRAVEL - 1.5 };
  function planTrip(t, train) {
    if (trip.departure || !train) return;
    trip.departure = train.departure;
  }
  function tripLayer() {
    if (trip.layer) return trip.layer;
    const stage = document.getElementById("mondeStage");
    const canvas = document.getElementById("mondeCanvas");
    if (!stage || !canvas) return null;
    const layer = document.createElement("canvas");
    layer.setAttribute("aria-hidden", "true");
    Object.assign(layer.style, { position: "absolute", zIndex: "4", pointerEvents: "none", opacity: "0", transition: "opacity .6s", borderRadius: getComputedStyle(canvas).borderRadius });
    stage.append(layer);
    trip.layer = layer;
    return layer;
  }
  function placeLayer(layer) {
    const canvas = document.getElementById("mondeCanvas");
    const stage = document.getElementById("mondeStage");
    if (!canvas || !stage) return;
    const a = canvas.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(layer.style, { left: `${a.left - b.left}px`, top: `${a.top - b.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    const w = Math.round(a.width * dpr);
    const h = Math.round(a.height * dpr);
    if (layer.width !== w || layer.height !== h) {
      layer.width = w;
      layer.height = h;
    }
  }
  function endTrip(fade = true) {
    cancelAnimationFrame(trip.raf);
    const layer = trip.layer;
    trip.layer = null;
    trip.departure = null;
    trip.go = false;
    trip.started = 0;
    if (!layer) return;
    if (!fade) { layer.remove(); return; }
    layer.style.opacity = "0";
    setTimeout(() => layer.remove(), 700);
  }
  function tripTick(t, me) {
    if (!trip.departure) return;
    const age = t - trip.departure - TRIP.before;
    if (age < 0) return;
    if (!trip.started) {
      trip.started = performance.now();
      const layer = tripLayer();
      if (!layer) return;
      placeLayer(layer);
      requestAnimationFrame(() => { layer.style.opacity = "1"; });
      window.WorldSound?.play("klaxon", { x: W / 2, vol: 0.5 });
      const loop = () => {
        if (!trip.layer) return;
        drawTrip(trip.layer, (performance.now() - trip.started) / 1000, me);
        trip.raf = requestAnimationFrame(loop);
      };
      loop();
    }
    if (age > TRIP.length && !trip.go) {
      trip.go = true;
      const ride = me && aboard.get(me.id);
      window.KafmondeTrain = { to: "armagare", door: ride ? ride.car * 2 + ride.side : 1, at: performance.now() };
    }
  }

  // La scène : un compartiment, la fenêtre où défilent les lieux du Kafmonde jusqu'aux dunes, et toi assis.
  // (le trajet traverse l'Erg : Armadillo est juste après)
  const STAGES = ["toits", "foret", "kafville", "plage", "oasis", "erg"];
  function drawTrip(layer, age, me) {
    placeLayer(layer);
    const c = layer.getContext("2d");
    const k = layer.width / W;
    c.setTransform(k, 0, 0, k, 0, 0);
    const bump = Math.sin(age * 9) * 1.5 + (age % 0.62 < 0.06 ? 2 : 0);
    const light = window.WorldSky?.state?.().light ?? 1;
    const day = clamp(light, 0, 1);
    // Le compartiment.
    c.fillStyle = "#3a2638";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255, 255, 255, .04)";
    for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 3, H);
    c.save();
    c.translate(0, bump);
    // La fenêtre et le paysage.
    const win = [170, 120, 860, 400];
    c.save();
    rr(c, ...win, 46);
    c.clip();
    const sky = c.createLinearGradient(0, win[1], 0, win[1] + win[3]);
    sky.addColorStop(0, day > 0.5 ? "#6fa8f0" : "#1b2350");
    sky.addColorStop(1, day > 0.5 ? "#ffd9b8" : "#5a3a6e");
    c.fillStyle = sky;
    c.fillRect(win[0], win[1], win[2], win[3]);
    const p = clamp(age / TRIP.length, 0, 1);
    c.fillStyle = day > 0.5 ? "rgba(255, 240, 180, .95)" : "rgba(240, 240, 255, .9)";
    c.beginPath();
    c.arc(win[0] + win[2] * 0.78, win[1] + 90, 34, 0, TAU);
    c.fill();
    // Les collines au loin (lentes), puis les lieux (plus vite), puis les poteaux (très vite).
    c.fillStyle = day > 0.5 ? "#8fb3a0" : "#3a4a5e";
    c.beginPath();
    c.moveTo(win[0], win[1] + 300);
    for (let x = 0; x <= win[2]; x += 20) c.lineTo(win[0] + x, win[1] + 250 - Math.sin((x + age * 40) / 90) * 26);
    c.lineTo(win[0] + win[2], win[1] + win[3]);
    c.lineTo(win[0], win[1] + win[3]);
    c.fill();
    // Trois choses par lieu traversé, des Toits aux dunes : la dernière passe au milieu de la vitre à la fin.
    const items = STAGES.length * 3;
    const scroll = age * ((60 + (items - 1) * 180 + win[2] / 2) / (TRIP.length - 0.5));
    for (let i = 0; i < items; i += 1) {
      const x = win[0] + win[2] + 60 + i * 180 - scroll;
      if (x < win[0] - 200 || x > win[0] + win[2] + 200) continue;
      scenery(c, STAGES[Math.floor(i / 3)], x, win[1] + 330, i, day);
    }
    c.fillStyle = day > 0.5 ? "#b9a27a" : "#4a3f3a";
    c.fillRect(win[0], win[1] + 340, win[2], 60);
    // Les poteaux le long de la voie, qui filent.
    const span = (win[2] + 300) / 2;
    for (let i = 0; i < 2; i += 1) {
      const x = win[0] - 150 + (((i * span - age * 1400) % (span * 2)) + span * 2) % (span * 2);
      c.fillStyle = "#3a2c34";
      c.fillRect(x - 5, win[1] + 40, 10, win[3]);
      c.fillRect(x - 34, win[1] + 52, 68, 7);
      c.strokeStyle = "rgba(40, 30, 40, .55)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x - 200, win[1] + 70);
      c.quadraticCurveTo(x - 100, win[1] + 92, x, win[1] + 58);
      c.quadraticCurveTo(x + 100, win[1] + 92, x + 200, win[1] + 70);
      c.stroke();
    }
    // Tout à la fin, le sable envahit la vitre.
    const sand = 0.85 * smooth(0.9, 1, p);
    if (sand > 0) {
      c.fillStyle = `rgba(240, 201, 138, ${sand})`;
      c.fillRect(win[0], win[1], win[2], win[3]);
    }
    c.restore();
    rr(c, ...win, 46);
    c.lineWidth = 22;
    c.strokeStyle = "#7a4a2a";
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = GOLDEN;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .08)";
    c.beginPath();
    c.moveTo(win[0] + 60, win[1] + win[3]);
    c.lineTo(win[0] + 200, win[1]);
    c.lineTo(win[0] + 280, win[1]);
    c.lineTo(win[0] + 140, win[1] + win[3]);
    c.fill();
    // La banquette et toi, assis, qui regarde dehors.
    rr(c, 1080, 440, 150, 300, 34);
    inked(c, "#8a3030", 5);
    rr(c, 680, 590, 520, 150, 30);
    inked(c, "#9c3a3a", 5);
    c.strokeStyle = "rgba(0, 0, 0, .18)";
    c.lineWidth = 4;
    for (const x of [810, 940, 1070]) {
      c.beginPath();
      c.moveTo(x, 600);
      c.lineTo(x, 640);
      c.stroke();
    }
    const art = Art();
    if (art && me) {
      const ghost = { ...me, body: { ...me.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d: -1 }, anim: { ...me.anim, turn: -1 }, vanish: 0, appear: 0 };
      c.save();
      c.translate(930, 594);
      c.scale(2.6, 2.6);
      art.drawCharacter(c, ghost, 0, 0, performance.now());
      c.restore();
    }
    c.restore();
    // Le panneau de destination, en haut.
    Ink.signText(c, `DIRECTION : ${ARMADILLO_NAME.toUpperCase()}`, W / 2, 62, { size: 40, color: "#ffd23e", seed: 5, line: 6 });
    if (age > TRIP.length - 0.4) {
      c.fillStyle = `rgba(6, 4, 18, ${clamp((age - TRIP.length + 0.4) / 0.6, 0, 1)})`;
      c.fillRect(0, 0, W, H);
    }
    if (Math.floor(age / 0.62) !== Math.floor((age - 0.017) / 0.62)) window.WorldSound?.play("clac", { x: W / 2, vol: 0.5 });
  }
  // Ce qui passe derrière la vitre, selon le lieu traversé.
  function scenery(c, stage, x, y, i, day) {
    c.save();
    c.lineJoin = "round";
    c.lineWidth = 4;
    c.strokeStyle = INK;
    const dim = day > 0.5 ? 1 : 0.55;
    const fill = (color) => { c.globalAlpha = dim; c.fillStyle = color; c.fill(); c.globalAlpha = 1; c.stroke(); };
    if (stage === "toits" || stage === "kafville") {
      const colors = ["#e8913a", "#e5484d", "#58a6ff", "#ffd32e", "#ff8ac0"];
      const h = 90 + (i % 3) * 40;
      rr(c, x - 50, y - h, 100, h, 6);
      fill(colors[i % colors.length]);
      c.beginPath();
      c.moveTo(x - 60, y - h);
      c.lineTo(x, y - h - 40);
      c.lineTo(x + 60, y - h);
      c.closePath();
      fill(stage === "toits" ? "#5a4aa8" : "#a8433a");
      c.fillStyle = "#ffe9a0";
      for (const wx of [-24, 12]) c.fillRect(x + wx, y - h + 20, 14, 18);
    } else if (stage === "foret") {
      c.beginPath();
      c.arc(x, y - 110, 56, 0, TAU);
      fill(i % 2 ? "#3f9a3a" : "#2f7a3a");
      rr(c, x - 10, y - 60, 20, 60, 4);
      fill("#6b4425");
    } else if (stage === "plage") {
      c.fillStyle = `rgba(80, 160, 230, ${dim})`;
      c.fillRect(x - 80, y - 40, 160, 40);
      c.beginPath();
      c.moveTo(x, y - 40);
      c.lineTo(x, y - 110);
      c.stroke();
      c.beginPath();
      c.arc(x, y - 110, 40, Math.PI, TAU);
      fill(i % 2 ? "#e5484d" : "#ffd32e");
    } else if (stage === "oasis") {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 14, y - 80, x - 6, y - 150);
      c.lineWidth = 12;
      c.strokeStyle = "#8a5a2a";
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = INK;
      for (let a = 0; a < 5; a += 1) {
        c.beginPath();
        c.ellipse(x - 6 + Math.cos(a * 1.3) * 34, y - 150 + Math.sin(a * 1.3) * 10, 44, 12, a * 1.3, 0, TAU);
        fill("#3f9a3a");
      }
    } else {
      c.beginPath();
      c.moveTo(x - 160, y);
      c.quadraticCurveTo(x - 40, y - 120 - (i % 3) * 30, x + 160, y);
      c.closePath();
      fill(i % 2 ? "#f0c98a" : "#e6b672");
    }
    c.restore();
  }

  // ---------- Le tableau des départs ----------

  const PLACES = ["kafville", "plage", "oasis", "foret", "toits", "kafe", "egouts", "supermarche", "studio", "boite", "trone"];
  const board = { canvas: null, rows: [], key: "" };
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const players = (n) => (n > 1 ? `${n} JOUEURS` : n === 1 ? "1 JOUEUR" : "PERSONNE");
  const placeName = (id) => (Maps[id]?.name || id).toUpperCase().replace(/^(LE |LA |LES |L')/, "");
  function boardRows(t) {
    const next = nextDeparture(t, 1);
    const train = passenger(t);
    const counts = window.WorldPlan?.counts?.() || {};
    let status = "VOIE 1 · À L'HEURE";
    if (!Maps.armagare) status = "VOIE 1 · BIENTÔT";
    // Le train du retour vient d'Armadillo et ne prend personne.
    else if (train?.dir < 0) status = train.state === "arrive" ? "ARRIVÉE D'ARMADILLO" : train.state === "quai" ? "TERMINUS · DESCENTE" : "SANS VOYAGEURS";
    else if (train?.state === "quai") status = train.phase < T.close ? "EMBARQUEMENT IMMÉDIAT" : "DÉPART";
    else if (train?.state === "arrive") status = "ENTRE EN GARE";
    else if (train?.state === "depart") status = "PARTI · PROCHAIN À " + hhmm(next);
    else if (freight(t)) status = "TRAIN SANS ARRÊT";
    const list = PLACES.filter((id) => Maps[id]);
    const page = list.length ? list[Math.floor(t / 4) % list.length] : null;
    return [
      { left: hhmm(next), mid: "ARMADILLO", right: players(counts.armagare || 0) },
      { mid: status },
      page ? { left: "À PIED", mid: placeName(page), right: players(counts[page] || 0) } : { mid: "" },
    ];
  }
  // Un rang qui change fait défiler ses lettres (palettes), quelques dixièmes de seconde.
  function flipText(row, now) {
    const age = (now - row.changed) / 1000;
    if (age > 0.9) return row.text;
    return [...row.text].map((ch, i) => (ch === " " || ch === "|" || age > 0.15 + i * 0.025 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join("");
  }
  function drawBoard(c, t) {
    const now = performance.now();
    const rows = boardRows(t);
    if (!board.canvas) {
      board.canvas = document.createElement("canvas");
      board.canvas.width = 452;
      board.canvas.height = 120;
    }
    let flipping = false;
    rows.forEach((row, i) => {
      const text = `${row.left || ""}|${row.mid || ""}|${row.right || ""}`;
      const old = board.rows[i];
      if (!old || old.text !== text) board.rows[i] = { text, changed: old ? now : 0, row };
      if ((now - board.rows[i].changed) / 1000 < 0.9) flipping = true;
    });
    const key = board.rows.map((r) => r.text).join("/");
    if (flipping || key !== board.key) {
      board.key = flipping ? "" : key;
      const g = board.canvas.getContext("2d");
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, 226, 60);
      g.fillStyle = "rgba(255, 255, 255, .05)";
      for (let y = 20; y < 60; y += 19.5) g.fillRect(4, y, 218, 1);
      g.textBaseline = "middle";
      board.rows.forEach((entry, i) => {
        const [left, mid, right] = flipText(entry, now).split("|");
        const y = 10 + i * 19.5;
        g.font = `700 ${i === 0 ? 13 : 11}px ${Maps.SIGN}`;
        if (i === 1) {
          g.textAlign = "center";
          g.fillStyle = /EMBARQUEMENT|ENTRE/.test(mid) ? "#ffb43a" : /SANS ARRÊT|DÉPART/.test(mid) ? "#ff7a6a" : "#7dffb0";
          g.fillText(mid, 113, y);
          return;
        }
        g.textAlign = "left";
        g.fillStyle = i === 0 ? "#ffb43a" : "#b9b0c8";
        g.fillText(left, 6, y);
        g.fillStyle = i === 0 ? "#fff6e0" : "#e6dff0";
        g.fillText(mid, i === 0 ? 50 : 56, y);
        g.textAlign = "right";
        g.fillStyle = right === "PERSONNE" ? "#8a8296" : "#7dffb0";
        g.fillText(right, 220, y);
      });
    }
    c.drawImage(board.canvas, 1066, 444, 226, 60);
    // Sur la barre du bas du cadre : le nom de la gare.
    c.save();
    c.font = `700 8.5px ${Maps.SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#ffd98a";
    c.fillText("GARE KAFVILLE · DÉPARTS", 1179, 513);
    c.restore();
  }

  // ---------- L'horloge ----------

  const CLOCK = { x: 566, y: 293, r: 48 };
  // Le cadran repeint une fois (les aiguilles de l'image en sont effacées), les aiguilles à chaque image.
  function clockFace(c) {
    c.save();
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, CLOCK.r, 0, TAU);
    c.fillStyle = "#ffdcb6";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "rgba(170, 110, 70, .25)";
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, CLOCK.r - 3, 0, TAU);
    c.stroke();
    c.fillStyle = "#2a1418";
    for (let i = 0; i < 12; i += 1) {
      const a = (i * TAU) / 12;
      const big = i % 3 === 0;
      c.save();
      c.translate(CLOCK.x + Math.sin(a) * 39, CLOCK.y - Math.cos(a) * 39);
      c.rotate(a);
      rr(c, big ? -3.2 : -2, big ? -7 : -4.5, big ? 6.4 : 4, big ? 14 : 9, 2);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  function clockHands(c, t) {
    const { h, m, sec } = paris(t);
    const frac = t - Math.floor(t);
    const hand = (angle, length, width, color) => {
      c.save();
      c.translate(CLOCK.x, CLOCK.y);
      c.rotate(angle);
      rr(c, -width / 2, -length, width, length + 8, width / 2);
      c.fillStyle = color;
      c.fill();
      c.restore();
    };
    hand(((h % 12) + m / 60) * (TAU / 12), 24, 7, "#2a1418");
    hand((m + sec / 60) * (TAU / 60), 35, 5.4, "#2a1418");
    const tick = sec + Math.min(1, frac * 6);
    hand(tick * (TAU / 60), 38, 1.8, "#d6362c");
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, 6, 0, TAU);
    c.fillStyle = "#2a1418";
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, .5)";
    c.beginPath();
    c.arc(CLOCK.x - 2, CLOCK.y - 2, 1.6, 0, TAU);
    c.fill();
  }

  // ---------- Dessin ----------

  function paintBack(ctx) {
    const image = scene();
    if (!image) {
      ctx.fillStyle = "#c9a6d8";
      ctx.fillRect(0, P(686), W, P(40));
      ctx.fillStyle = "#6b5a7a";
      ctx.fillRect(0, P(722), W, H - P(722));
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    if (!picked) picked = readArt(image);
    onImage(ctx, (c) => {
      clockFace(c);
      // Le panneau des pistes, sur la planche vide : une flèche vers la gauche, le Pied des pistes et son télésiège.
      c.save();
      c.translate(84, 594);
      c.rotate(-0.02);
      c.beginPath();
      c.moveTo(-50, -9);
      c.lineTo(-36, -22);
      c.lineTo(-36, -15);
      c.lineTo(-24, -15);
      c.lineTo(-24, -3);
      c.lineTo(-36, -3);
      c.lineTo(-36, 4);
      c.closePath();
      c.lineJoin = "round";
      inked(c, "#ffd23e", 3);
      Ink.signText(c, "PISTES", 14, -9, { size: 21, color: "#fff2c4", seed: 31, line: 4 });
      Ink.signText(c, "TÉLÉSIÈGE", 0, 14, { size: 14, color: "#ffd23e", seed: 32, line: 3.4 });
      c.restore();
    });
  }

  // Le ciel derrière l'image (un calque vide suffit pour qu'il soit animé) : de temps en temps une volée d'oiseaux.
  function paintSky() {}
  function animateSky(ctx, t) {
    const lap = (t % 70) / 70;
    if (lap > 0.4) return;
    const x0 = -60 + (lap / 0.4) * (W + 120);
    ctx.save();
    ctx.strokeStyle = "rgba(40, 30, 60, .55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const x = x0 - Math.abs(i - 2) * 16;
      const y = 70 + i * 7 + Math.sin(t * 2 + i) * 3;
      const f = Math.sin(t * 9 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - f);
      ctx.quadraticCurveTo(x - 3, y - 4, x, y);
      ctx.quadraticCurveTo(x + 3, y - 4, x + 7, y - f);
      ctx.stroke();
    }
    ctx.restore();
  }

  let lastT = 0;
  let lastPhase = null;
  let lastCrowd = [];
  let train = null;
  let goods = null;
  // Onglet en arrière-plan ou fenêtre réduite : le navigateur n'anime plus la carte, mais le son continue.
  // Un minuteur reprend alors la frise du train (sans bulles), pour qu'on entende l'annonce, la cloche, le
  // départ. Les navigateurs le ralentissent à une fois par seconde : assez pour des sons à heure fixe.
  let lastFrame = 0;
  let skew = 0;
  let here = false;
  let awayTimer = 0;
  function awayTick() {
    if (!here || performance.now() - lastFrame < 600) return;
    const t = Date.now() / 1000 + skew;
    train = passenger(t);
    goods = freight(t);
    away = true;
    try { timeline(t, lastCrowd); } finally { away = false; }
  }
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastFrame = performance.now();
    skew = t - Date.now() / 1000;
    here = true;
    awayTimer ||= setInterval(awayTick, 500);
    flushSays(t);
    lastCrowd = crowd;
    train = passenger(t);
    goods = freight(t);
    timeline(t, crowd);
    watch(crowd, {
      sit: (person, ground) => sitOn(person, ground, t),
      land: (person, ground) => landOn(person, ground, t),
    });
    for (const person of crowd) {
      const body = person.body;
      // ↑ contre le décor (au fond du quai) : il sert.
      const up = Boolean(body.k & KEY.up);
      if (up && !upHeld.get(person.id) && !body.hop) {
        const spot = spotAt(body);
        if (spot) useSpot(person, spot, t);
      }
      upHeld.set(person.id, up);
      // ↓ au bord du quai : un nouvel appui, ou ↓ tenu un moment devant une porte ouverte.
      const down = Boolean(body.k & KEY.down);
      const held = downHeld.get(person.id);
      if (down && atFront(body) && !body.hop) {
        const fresh = !held;
        const since = fresh ? t : held;
        downHeld.set(person.id, since);
        if (fresh || t - since > 0.45) edge(person, t, train, fresh);
      } else downHeld.set(person.id, down ? held || t : 0);
    }
    updateAboard(crowd, t, train);
    const me = crowd.find((p) => p.isMe);
    myArrival(me, t, train);
    updateArrivals(crowd, t, train);
    if (me && aboard.has(me.id) && train?.state === "quai" && train.phase >= T.shut) planTrip(t, train);
    if (me && aboard.has(me.id) && train?.state === "depart") planTrip(t, { departure: train.departure });
    const myRide = me && aboard.get(me.id);
    if (myRide?.departure && t >= myRide.departure) planTrip(t, { departure: myRide.departure });
    tripTick(t, me);

    updateNpcs(t, dt);
    updatePigeons(t, crowd, train || (goods ? { speed: 999 } : null));
    bumps(crowd, t);
    const now = performance.now();
    onImage(ctx, (c) => {
      clockHands(c, t);
      drawBoard(c, t);
      decor(c, t);
    });
    drawStaff(ctx, null, now);
    onImage(ctx, (c) => {
      for (const pigeon of PIGEONS) if (pigeon.mode === "ground") drawPigeon(c, pigeon, t);
    });
    for (const n of walkers()) if (!inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
  }
  const watch = A.watcher();

  // Ce qui bouge dans le décor : la cloche, le store, le panneau, le distributeur, le chariot, les lampes.
  function decor(c, t) {
    if (!picked) return;
    // La cloche se balance autour de sa potence (et sonne à chaque aller-retour).
    const bellAge = since("bell", t);
    if (bellAge >= 0 && bellAge < 3) {
      const swing = Math.sin(bellAge * 7) * 0.32 * Math.exp(-bellAge * 1.1);
      drawPiece(c, picked.bellHole);
      c.save();
      c.translate(...BELL_PIVOT);
      c.rotate(swing);
      c.translate(-BELL_PIVOT[0], -BELL_PIVOT[1]);
      drawPiece(c, picked.bell);
      c.restore();
      c.strokeStyle = "rgba(255, 230, 150, .8)";
      c.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const r = 50 + i * 16 + bellAge * 40;
        c.globalAlpha = Math.max(0, 0.8 - bellAge * 0.4 - i * 0.2);
        c.beginPath();
        c.arc(702, 470, r, -0.6, 0.6);
        c.stroke();
        c.beginPath();
        c.arc(702, 470, r, Math.PI - 0.6, Math.PI + 0.6);
        c.stroke();
      }
      c.globalAlpha = 1;
      const beat = Math.floor((bellAge * 7) / Math.PI);
      if (beat !== decor.beat && beat > 0 && beat < 4) sfx("cloche", 702, 460, 0.55 / beat);
      decor.beat = beat;
    }
    // La corde de la cloche.
    const pull = bellAge >= 0 && bellAge < 0.6 ? Math.sin((bellAge / 0.6) * Math.PI) * 14 : 0;
    c.strokeStyle = "#c9a26a";
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(712, 512);
    c.quadraticCurveTo(718, 570 + pull, 722, 618 + pull);
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.stroke();
    c.beginPath();
    c.arc(722, 624 + pull, 6, 0, TAU);
    c.fillStyle = "#e05a3a";
    c.fill();
    c.lineWidth = 2;
    c.stroke();

    boing(c, picked.awning, "awning", t, 0.12, true);
    boing(c, picked.sign, "sign", t, 0.2);
    boing(c, picked.vending, "vending", t, 0.08);
    boing(c, picked.booth, "booth", t, 0.06);
    // Le chariot roule un peu, revient ; une valise s'ouvre parfois et du linge s'envole.
    const cartAge = since("cart", t);
    if (picked.cart && cartAge >= 0 && cartAge < 2.4) {
      const roll = Math.sin(Math.min(1, cartAge / 2.4) * Math.PI) * 18;
      c.drawImage(picked.cart.canvas, CART_ART[0] + roll, CART_ART[1] - Math.abs(Math.sin(cartAge * 18)) * 2, CART_ART[2], CART_ART[3]);
      if (fx.cases?.open && cartAge < 2) {
        for (let i = 0; i < 5; i += 1) {
          const k = cartAge / 2;
          const sx = 1330 + roll + (i - 2) * 30 * k * 3;
          const sy = 590 - Math.sin(k * Math.PI) * (90 + i * 14) + k * 60;
          c.save();
          c.translate(sx, sy);
          c.rotate(k * 6 + i);
          rr(c, -9, -6, 18, 12, 3);
          inked(c, ["#ff8ac0", "#58a6ff", "#fff", "#ffd32e", "#50d2a0"][i], 2);
          c.restore();
        }
      }
    }
    // Les lampes qu'on fait grésiller.
    for (const [key, x, y] of [["applique", 420, 485], ["lampadaire", 685, 505], ["lampadaire2", 1436, 503]]) {
      const age = since(key, t);
      if (age < 0 || age > 1.2) continue;
      const on = Math.sin(age * 40) > 0;
      c.save();
      c.globalCompositeOperation = on ? "lighter" : "source-over";
      glow(c, x, y, on ? 46 : 26, on ? 0.6 : 0.5, on ? WARM : [40, 30, 50]);
      c.restore();
    }
    // Une boule de neige passe par-dessus la palissade (elle vient des pistes) et s'écrase sur le quai.
    const ball = fx.ball;
    if (ball) {
      const age = t - ball.at;
      if (age > 3.2) fx.ball = null;
      else if (age >= 0) {
        let bx;
        let by;
        if (age < 1) {
          bx = 40 + age * 120;
          by = 470 - Math.sin(age * Math.PI) * 120 + age * 230;
        } else {
          const k = age - 1;
          bx = 160 + k * 240;
          by = 712 - Math.abs(Math.sin(k * 5)) * 70 * Math.exp(-k * 1.2);
        }
        c.save();
        if (age < 1) {
          c.translate(bx, by);
          c.rotate(age * 8);
          c.beginPath();
          c.arc(0, 0, 13, 0, TAU);
          inked(c, "#fbfdff", 2.5);
          c.fillStyle = "rgba(150, 170, 230, .45)";
          c.beginPath();
          c.arc(4, 4, 7, 0, TAU);
          c.fill();
        } else {
          // Écrasée : une tache de neige qui fond.
          const k = Math.min(1, (age - 1) / 2.2);
          c.globalAlpha = 1 - k * k;
          c.translate(160, 714);
          c.beginPath();
          c.ellipse(0, 0, 26, 7, 0, 0, TAU);
          inked(c, "#fbfdff", 2);
          for (let i = 0; i < 6; i += 1) {
            c.beginPath();
            c.arc(Math.cos(i * 1.1) * 30, -4 - Math.abs(Math.sin(i * 1.7)) * 8, 3.5, 0, TAU);
            inked(c, "#fbfdff", 1.6);
          }
        }
        c.restore();
        if (age > 1 && age - 0.02 < 1) sfx("splat", 160, 714, 0.5);
      }
    }
    // La canette tombe dans le distributeur, saute dans les mains.
    const can = fx.can;
    if (can) {
      const age = t - can.at;
      if (age > 1.4) fx.can = null;
      else if (age >= 0) {
        const k = clamp(age / 1.4, 0, 1);
        const cx = 852 + (can.x - 852) * k;
        const cy = age < 0.4 ? 560 + age * 250 : 660 - Math.sin(((age - 0.4) / 1) * Math.PI) * 70 - (age - 0.4) * 40;
        c.save();
        c.translate(cx, cy);
        c.rotate(age * 5);
        rr(c, -6, -11, 12, 22, 3);
        inked(c, can.color, 2);
        c.fillStyle = "#e8e8f0";
        c.fillRect(-6, -11, 12, 4);
        c.restore();
      }
    }
    // Le Photomaton : trois flashs derrière le rideau.
    const photo = fx.photo;
    if (photo) {
      const age = t - photo.at;
      for (const at of [0.6, 1.4, 2.2]) {
        const f = age - at;
        if (f >= 0 && f < 0.25) {
          c.save();
          c.globalCompositeOperation = "lighter";
          glow(c, 980, 600, 120, 1 - f * 4, WHITE, 1.2);
          c.fillStyle = `rgba(255, 255, 255, ${0.7 * (1 - f * 4)})`;
          c.fillRect(955, 548, 52, 138);
          c.restore();
        }
      }
      if (age > 8) fx.photo = null;
    }
    // Le billet sort de la fente du guichet.
    const ticket = fx.ticket;
    if (ticket) {
      const age = t - ticket.at;
      if (age > 2.2) fx.ticket = null;
      else if (age >= 0) {
        const out = Math.min(1, age * 2.5) * 26;
        c.save();
        c.fillStyle = "#fff4d6";
        c.strokeStyle = INK;
        c.lineWidth = 1.6;
        c.fillRect(546, 604 - out, 28, out);
        c.strokeRect(546, 604 - out, 28, out);
        c.restore();
      }
    }
  }

  // Les sons et les annonces du train, au fil du tour (chacun les entend au même moment).
  function timeline(t, crowd) {
    const v = LINE.visit("gare", t);
    const phase = v.phase;
    const prev = lastPhase;
    lastPhase = phase;
    if (prev === null) return;
    const wrapped = phase < prev;
    // L'horloge a sauté (onglet en veille, resynchronisation) : on ne rejoue pas tout ce qu'on a manqué.
    if ((wrapped ? phase + PERIOD - prev : phase - prev) > (away ? 5 : 2)) return;
    const passed = (at) => (wrapped ? prev < at || phase >= at : prev < at && phase >= at);
    const n = v.n;
    const erg = "la gare d'Armadillo";
    const aller = v.dir > 0;
    if (passed(T.announce)) {
      sfx("sncf", 836, undefined, 1);
      say("annonce", 836, 70, aller ? `Le train pour ${erg} entre en gare, voie 1.` : `Le train en provenance de ${erg} entre en gare, voie 1.`, t + 2.6, { big: true, dur: 5, color: "#ffe27a" });
      say("annonce2", 836, 70, "Éloignez-vous de la bordure du quai.", t + 8.6, { big: true, dur: 4, color: "#ffe27a" });
    }
    // En arrière-plan, le minuteur ne passe qu'une fois par seconde : les trois coups partent d'un bloc.
    if (away && passed(T.bell)) [0, 900, 1800].forEach((ms) => setTimeout(() => sfx("cloche", 702, 460, 0.9), ms));
    else if (!away) for (const at of [T.bell, T.bell + 0.9, T.bell + 1.8]) if (passed(at)) ring(t);
    if (passed(T.arrive)) sfx("klaxon", MIR(40), undefined, 0.8);
    if (passed(T.arrive + 5.5)) sfx("freins", MIR(1200), undefined, 0.7);
    if (passed(T.stop)) {
      sfx("steam", MIR(1500), undefined, 0.8);
      wake(t, "C'est mon train ?… Non.");
    }
    if (passed(T.open - 0.8)) sfx("portes", 836, undefined, 0.6);
    if (passed(T.open + 0.5)) say("annonce", 836, 70, aller ? `Gare Kafville. Départ pour ${erg} à ${hhmm(v.departure)}.` : "Gare Kafville. Terminus, tout le monde descend.", t, { big: true, dur: 4.5, color: "#ffe27a" });
    if (passed(T.call)) {
      sfx("chime", 836, undefined, 0.5);
      say("annonce", 836, 70, "Attention au départ. Les portes vont se fermer.", t, { big: true, dur: 4, color: "#ffe27a" });
    }
    if (passed(T.whistle)) {
      const w = where.get(CHIEF.id);
      sfx("sifflet", w ? w.x / K : 860, 620, 0.9);
      if (w) say("chef", w.x / K, w.y / K - 150, "PRRRT !", t, { dur: 1.6 });
    }
    if (passed(T.close)) sfx("portes", 836, undefined, 0.6);
    if (passed(T.horn)) sfx("klaxon", MIR(1600), undefined, 0.7);
    // Le départ : un vrai enregistrement (pistons qui démarrent, sifflet), lancé 3 s avant que les roues
    // tournent : il commence par la mise en pression. La loco fume au rythme des pistons.
    if (passed(PERIOD - 3)) sfx("depart", MIR(STOP - 50), undefined, 1);
    if (train && train.state === "depart") {
      const beat = Math.floor(Math.sqrt(train.phase * 9));
      if (beat !== timeline.beat) {
        timeline.beat = beat;
        puff(MIR(train.head - 46), 552, 2, t, 1, 1);
      }
    }
    if (train && train.speed > 20 && Math.floor(t * train.speed / 160) !== Math.floor((t - 0.016) * train.speed / 160)) sfx("clac", clamp(MIR(train.head - LENGTH / 2), 40, 1630), undefined, 0.35);
    if (train && train.speed > 20 && Math.floor(t / 1.5) !== Math.floor((t - 0.016) / 1.5)) sfx("roulement", clamp(MIR(train.head - LENGTH / 2), 40, 1630), undefined, 0.5);
    if (train && train.state === "arrive" && Math.floor(t / 0.7) !== Math.floor((t - 0.016) / 0.7)) puff(MIR(train.head - 46), 552, 1, t, 1, 1);
    if (train && train.state === "quai" && Math.floor(t / 2.4) !== Math.floor((t - 0.016) / 2.4)) puff(MIR(train.head - 46), 556, 1, t, 0.5, 1);
    // Le train de marchandises.
    if (freightRuns(n)) {
      if (passed(FREIGHT.call)) {
        sfx("annonce", 836, undefined, 0.85);
        say("annonce", 836, 70, "Un train sans arrêt va passer voie 1.", t + 1.2, { big: true, dur: 4.5, color: "#ffe27a" });
        say("annonce2", 836, 70, "Éloignez-vous de la bordure du quai.", t + 5.8, { big: true, dur: 3.5, color: "#ffe27a" });
      }
      if (passed(FREIGHT.at - 0.8)) sfx("klaxon", 1650, undefined, 1);
      if (passed(FREIGHT.at)) {
        kick("freight", t);
        sfx("whoosh", 836, undefined, 1);
        sfx("roulement", 1200, undefined, 1);
        gust(t);
      }
      if (passed(FREIGHT.at + 1.2)) sfx("roulement", 500, undefined, 1);
      if (goods && Math.floor(t * 12) !== Math.floor((t - 0.016) * 12)) sfx("clac", 836, undefined, 0.4);
    }
    // Ceux qui sont sur la passerelle voient le train passer dessous.
    const moving = (train && train.speed > 30) || goods;
    if (moving) {
      for (const person of crowd) {
        if (person.body.ground !== DECK && !GLASS.includes(person.body.ground)) continue;
        if (once(person, "under", t, 20)) say(`under-${person.id}`, person.body.x / K, lineAbove(person), pick(["Il passe sous mes pieds !", "Ça tremble, là-haut.", "Tchou tchou. Noté."], person, t), t, { dur: 2.4 });
      }
    }
  }

  // La fumée de la loco, la poussière et les feuilles du train de marchandises.
  const smoke = [];
  function puff(x, y, n, t, size = 1, dir = -1) {
    for (let i = 0; i < n; i += 1) {
      if (smoke.length > 60) smoke.shift();
      smoke.push({ kind: "smoke", at: t, life: 2.4 + Math.random(), x: x + (Math.random() - 0.5) * 10, y, vx: dir * (20 + Math.random() * 30), vy: -60 - Math.random() * 40, r: (12 + Math.random() * 8) * size });
    }
  }
  function gust(t) {
    for (let i = 0; i < 26; i += 1) {
      smoke.push({ kind: i % 3 ? "dust" : "leaf", at: t + Math.random() * 1.8, life: 2.2, x: 1700 + Math.random() * 200, y: 520 + Math.random() * 220, vx: -900 - Math.random() * 500, vy: -40 + Math.random() * 60, r: 3 + Math.random() * 4, spin: Math.random() * 6 });
    }
  }
  function drawParticles(c, t, dt) {
    for (let i = smoke.length - 1; i >= 0; i -= 1) {
      const p = smoke[i];
      const age = t - p.at;
      if (age > p.life) { smoke.splice(i, 1); continue; }
      if (age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - age / p.life;
      if (p.kind === "smoke") {
        p.vy *= 0.985;
        const r = p.r * (1 + age * 0.9);
        c.globalAlpha = 0.75 * k;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, TAU);
        c.fillStyle = "#efeae6";
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = "rgba(90, 80, 100, .45)";
        c.stroke();
      } else if (p.kind === "leaf") {
        c.globalAlpha = k;
        c.save();
        c.translate(p.x, p.y + Math.sin(age * 8) * 10);
        c.rotate(age * p.spin);
        c.beginPath();
        c.ellipse(0, 0, 7, 3.5, 0, 0, TAU);
        c.fillStyle = "#d9a441";
        c.fill();
        c.restore();
      } else {
        c.globalAlpha = 0.6 * k;
        c.fillStyle = "#cdb8a0";
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  // Le billet dans la main (au-dessus de ma tête), la une du journal, la bande du Photomaton.
  function drawCards(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (ticketHeld && me) {
      const age = t - ticketHeld.at;
      if (age > 0.4 && age < 4) {
        const s = scaleAt(me.body.y / K);
        const x = me.body.x + (me.body.x > W - 190 ? -96 : 96) * s;
        const y = me.body.y - topOf(me) * s - 14 + Math.sin(age * 3) * 3;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (age - 0.4) * 4, (4 - age) * 3);
        ctx.translate(x, y);
        ctx.rotate(-0.06);
        rr(ctx, -66, -22, 132, 44, 6);
        inked(ctx, "#fff4d6", 2);
        ctx.fillStyle = "#c8503f";
        ctx.fillRect(-66, -22, 18, 44);
        ctx.font = `700 12px ${Maps.SIGN}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#2a1418";
        ctx.fillText("KAFVILLE → ARMADILLO", -42, -8);
        ctx.font = `600 10px ${Maps.SIGN}`;
        ctx.fillText(`${hhmm(nextDeparture(ticketHeld.at, 1))} · VOIE 1 · 0 KP`, -42, 9);
        ctx.restore();
      }
    }
    const photo = fx.photo;
    if (photo && t - photo.at > 2.6) {
      if (!photo.strip) photo.strip = photoStrip(photo.person, photo.at);
      const age = t - photo.at - 2.6;
      if (photo.strip && age < 5.2) {
        const rise = Math.min(1, age * 2.2);
        ctx.save();
        ctx.globalAlpha = Math.min(1, (5.2 - age) * 2);
        ctx.translate(P(960), P(500) - rise * 40);
        ctx.rotate(Math.sin(age * 2) * 0.04);
        ctx.drawImage(photo.strip, -42, -130 * rise, 84, 260 * rise);
        ctx.restore();
      }
    }
  }
  // La bande de photos : trois poses de la personne, sur fond rose, la date en bas.
  function photoStrip(person, at) {
    const art = Art();
    if (!art || !person) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 168;
    canvas.height = 520;
    const c = canvas.getContext("2d");
    c.fillStyle = "#fbf6ec";
    c.fillRect(0, 0, 168, 520);
    const now = performance.now();
    [0, 1, 4].forEach((emote, i) => {
      const y = 12 + i * 158;
      c.fillStyle = ["#ff8ac0", "#8ec5ff", "#ffd88a"][i];
      c.fillRect(12, y, 144, 146);
      const ghost = {
        ...person, vanish: 0, appear: 0, gesture: null,
        body: { ...person.body, vx: 0, vy: 0, sit: false, ground: {}, aisle: false, climb: false, hop: false, d: i === 1 ? -1 : 1 },
        anim: { ...person.anim, turn: i === 1 ? -1 : 1 },
        emote: emote ? { e: emote, at: now - 400, until: now + 99999 } : null,
      };
      c.save();
      c.beginPath();
      c.rect(12, y, 144, 146);
      c.clip();
      c.translate(84, y + 190);
      c.scale(1.9, 1.9);
      art.drawCharacter(c, ghost, 0, 0, now);
      c.restore();
    });
    c.fillStyle = "#6b5b5b";
    c.font = `700 14px ${Maps.SIGN}`;
    c.textAlign = "center";
    c.fillText(`GARE · ${hhmm(at)}`, 84, 508);
    return canvas;
  }

  // Devant les personnages : les voyageurs qui passent devant un joueur, les rambardes, le train, la fumée,
  // les bulles, les flèches.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const now = performance.now();
    for (const n of walkers()) if (inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
    // La rambarde des terrasses repasse devant ceux qui sont derrière, en transparence.
    if (picked) {
      for (const person of crowd) {
        const rail = BEHIND_RAILS.get(person.body.ground);
        const piece = rail && picked.rails[rail];
        if (!piece) continue;
        const top = topOf(person);
        ctx.save();
        ctx.beginPath();
        ctx.rect(person.body.x - 40, person.body.y - top - 10, 80, top + 14);
        ctx.clip();
        ctx.globalAlpha = 0.55;
        onImage(ctx, (c) => drawPiece(c, piece));
        ctx.restore();
      }
    }
    onImage(ctx, (c) => {
      for (const pigeon of PIGEONS) if (pigeon.mode !== "ground") drawPigeon(c, pigeon, t);
      if (train) drawPassengerTrain(c, train, t, crowd);
      if (goods) drawFreight(c, goods, t);
      drawParticles(c, t, dt);
    });
    if (!lightsOn) overlays(ctx, t, crowd);
  }
  // Billets, bulles et flèches : le soir, peints après les lumières (animateLight), sinon les halos passent dessus.
  let lightsOn = false;
  function overlays(ctx, t, crowd) {
    drawCards(ctx, t, crowd);
    bubbles.draw(ctx, t);
    hints(ctx, t, crowd);
  }
  // Le soir, le moteur repeint les persos par-dessus les lumières : le train qui passe devant eux les
  // efface de ce calque-là (le moteur y dessine en destination-out), sinon on les verrait à travers.
  function hideFront(ctx) {
    if (!train && !goods) return;
    onImage(ctx, (c) => {
      if (train) drawPassengerTrain(c, train, lastT, [], true);
      if (goods) drawFreight(c, goods, lastT);
    });
  }

  // Les flèches de ma tête : ↓ sur un siège, ↑ contre ce qui sert, ↓ au bord du quai devant une porte ouverte.
  function hints(ctx, t, crowd) {
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground));
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b || b.hop || Math.abs(b.vx) > 30 || aboard.has(me.id)) return;
    const y = b.y - 92 * scaleAt(laneOf(b) / K) + Math.sin(t * 6) * 4;
    if (atFront(b) && doorFacing(b, train) >= 0 && Maps.armagare) A.chip(ctx, b.x, y, 1);
    else if (Math.abs(b.vy) < 30 && spotAt(b) && spotAt(b).id !== "arche") A.chip(ctx, b.x, y, -1);
  }

  // ---------- La nuit ----------

  const MOON = [48, 54, 84];
  // [x, y, rayon, couleur, force, étirement vertical], en coordonnées de l'image.
  const NIGHT_LIGHTS = [
    [218, 330, 150, WARM, 0.3, 1], [286, 640, 140, WARM, 0.3, 0.6], [552, 560, 190, GOLD, 0.36, 0.9], [420, 500, 90, WARM, 0.26, 1],
    [685, 560, 150, WARM, 0.32, 1], [760, 520, 90, WARM, 0.22, 1], [850, 600, 80, COLD, 0.2, 1], [962, 560, 90, [255, 120, 110], 0.18, 1],
    [1180, 330, 240, GOLD, 0.26, 0.7], [1180, 470, 170, AMBER, 0.2, 0.6], [1436, 560, 150, WARM, 0.32, 1], [1491, 300, 120, WARM, 0.26, 1],
  ];
  let lightField = null;
  function buildLightField() {
    const field = document.createElement("canvas");
    field.width = W;
    field.height = H;
    const g = field.getContext("2d");
    g.fillStyle = `rgb(${MOON.join(", ")})`;
    g.fillRect(0, 0, W, H);
    g.scale(K, K);
    g.globalCompositeOperation = "lighter";
    for (const [x, y, r, color, force, stretch] of NIGHT_LIGHTS) glow(g, x, y, r, force, color, stretch);
    return field;
  }
  function animateLight(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
    lightsOn = on >= 0.01;
    if (!lightsOn) return;
    if (!lightField) lightField = buildLightField();
    ctx.save();
    ctx.globalCompositeOperation = "color-dodge";
    ctx.globalAlpha = on;
    ctx.drawImage(lightField, 0, 0, W, H);
    ctx.restore();
    onImage(ctx, (c) => {
      // Ce qui s'allume dans la gare reste derrière le train qui stationne ou qui passe.
      c.save();
      const hidden = train ? [MIR(train.head + 70), MIR(carLeft(train.head, CARS - 1) - 6)] : goods ? [goods.head - 40, goods.head + F_LENGTH] : null;
      if (hidden) {
        c.beginPath();
        c.rect(-20, -20, 1720, 1000);
        c.rect(hidden[0], 552, hidden[1] - hidden[0], 320);
        c.clip("evenodd");
      }
      c.globalAlpha = on;
      if (picked) {
        picked.windows.forEach((piece) => drawPiece(c, piece));
        // La verrière de la passerelle, éclairée de l'intérieur.
        c.globalAlpha = on * (0.75 + 0.05 * Math.sin(t * 1.3));
        picked.glass.forEach((piece) => drawPiece(c, piece));
        c.globalAlpha = on;
        picked.lamps.forEach((piece, i) => {
          const lamp = ["applique", "lampadaire", "lampadaire2"].find((key) => since(key, t) >= 0 && since(key, t) < 1.2 && LAMP_KEYS[key] === i);
          drawPiece(c, lamp && Math.sin(since(lamp, t) * 40) < 0 ? picked.lampsOff[i] : piece);
        });
      }
      c.globalCompositeOperation = "screen";
      for (const [x, y] of [[218, 300], [420, 485], [685, 505], [1436, 503], [1491, 296], [560, 465], [500, 525], [625, 525]]) glow(c, x, y, 54, 0.55 * on, WARM);
      for (const [x, y] of [[1036, 300], [1175, 300], [1314, 300], [1092, 427], [1180, 427], [1270, 427]]) glow(c, x, y + 10, 40, 0.5 * on, GOLD, 1.3);
      glow(c, 1179, 474, 150, 0.22 * on, AMBER, 0.45);
      if (board.canvas) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.5 * on;
        c.drawImage(board.canvas, 1066, 444, 226, 60);
      }
      c.restore();
      c.globalCompositeOperation = "screen";
      c.globalAlpha = 1;
      // Le train la nuit : ses vitres éclairées, le phare de la loco.
      if (train) {
        c.save();
        mirrored(c);
        const head = train.head;
        for (let i = 0; i < CARS; i += 1) {
          const left = carLeft(head, i);
          for (const [x1, x2] of WINDOWS) glow(c, left + (x1 + x2) / 2, 640, 44, 0.45 * on, WARM, 0.8);
        }
        glow(c, head + 2, 609, 70, 0.8 * on, [255, 240, 190]);
        c.globalAlpha = 0.25 * on;
        c.fillStyle = "rgba(255, 240, 190, 1)";
        c.beginPath();
        c.moveTo(head - 4, 602);
        c.lineTo(head + 420, 540);
        c.lineTo(head + 420, 690);
        c.lineTo(head - 4, 616);
        c.closePath();
        c.fill();
        c.globalAlpha = 1;
        c.restore();
      }
      if (goods) glow(c, goods.head - 4, 640, 80, 0.8 * on, [255, 240, 190]);
    });
    overlays(ctx, t, lastCrowd || []);
  }
  const LAMP_KEYS = { applique: 1, lampadaire: 2, lampadaire2: 3 };

  // Partir de la gare : le trajet s'efface, ceux qu'on avait fait monter redeviennent visibles.
  function leave() {
    here = false;
    endTrip(true);
    for (const id of aboard.keys()) {
      const person = lastCrowd.find((p) => p.id === id);
      if (person) person.vanish = 0;
    }
    aboard.clear();
    myRide = undefined;
    ticketHeld = null;
  }

  // ---------- La carte ----------

  // Monter dans le train : une sortie par le bas qui ne s'ouvre que pour moi, quand le trajet est fini.
  const TRAIN_EXIT = { side: "bottom", to: "armagare", get spawn() { return Maps.armagare?.trainDoor?.(window.KafmondeTrain?.door ?? 1) || armaSpawn(); }, get y() { return trip.go ? -1e6 : 1e9; } };

  Maps.define({
    id: "gare",
    trainDoor,
    name: "Gare Kafville",
    art: { scene: "/assets/monde/gare/gare.webp?v=1" },
    spawn: { x: P(1560), y: P(700), d: -1 },
    surfaces,
    climbs: [ZONE],
    depth: (y, body) => scaleAt(y === null ? backAt(body.x / K) : y / K),
    sky: { colors: ["#6f9be8", "#a9c4f2", "#ffd2bc", "#ffe6d6"], bottom: P(700) },
    exits: [
      // L'arche du mur rose : on ressort au pied du mur des Toits, par le passage.
      { side: "right", to: "toits", spawn: { x: 40, y: P(824) - 2, d: 1 } },
      // Le bord gauche, le long de la palissade : le Pied des pistes, au bout de son trottoir.
      { side: "left", to: "pistes", spawn: { x: 1240, y: 616, d: -1 } },
      TRAIN_EXIT,
    ],
    paintSky,
    paintBack,
    animateSky,
    animate,
    animateFront,
    hideFront,
    animateLight,
    leave,
  });
})();
