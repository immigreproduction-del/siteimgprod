/* L'Oasis — à droite de la Plage, au bout de la grande rue. Le décor est une illustration
   (assets/monde/oasis/place.webp) dont le ciel est découpé : le vrai ciel de jour et de nuit passe
   derrière, avec quelques nuages et, au loin, le mirage du Kebab Géant, qui s'efface quand on s'en approche.
   Tout ce que l'image n'a pas est posé par-dessus : l'enseigne du Kebab des Sables et son menu à la craie,
   la broche qui tourne, la guirlande sous l'auvent, les flèches PLAGE et GRAND ERG, la liane de la falaise,
   l'eau du bassin qui ondule (reflets, poissons), l'ampoule Love pendue sous l'arche.
   Tout le décor réagit (ce que chacun fait se voit chez tous) :
   - ↓ devant le comptoir (ou sur un tabouret) ouvre la carte du Kebab des Sables, comme au KafBar : kebab
     samouraï, kebab algérienne ou thé à la menthe, payés en Kafpoints. L'ardoise se balance quand on lit la
     carte ; à chaque commande, la broche s'emballe, la bouteille de la sauce gicle ou le gobelet saute, le
     vendeur lance une phrase, et la commande glisse sur le comptoir jusqu'à la main ;
   - ↓ devant un objet : la petite vitre (on toque, deux yeux regardent), l'ampoule sous l'arche, les deux
     flèches ; devant le panneau VŒUX, sur la berge droite, ↓ lance une pièce dans le bassin ;
   - atterrir : sur une palme (dattes et feuilles), un tabouret, le comptoir (les gobelets sautent, le
     vendeur râle), le tonneau, le toit ou l'enseigne (les lettres sautent, les lampes s'allument, la
     guirlande se balance), le petit auvent (il rebondit), le dessus de l'arche (l'ampoule se balance) ;
   - passer : les touffes d'herbe se froissent, le coquillage et l'étoile de mer font boing, la liane se
     balance sous qui grimpe, les algues font des bulles quand on nage, les poissons s'enfuient ;
   - la grande dune lisse est un toboggan.
   La nuit, l'échoppe, son enseigne, la guirlande, l'ampoule, les pièces et le bassin s'allument.
   Chemins : falaise → dune-toboggan → terrasse ; terrasse → sentier de la dune → liane → falaise (retour à
   la Plage) ; tabouret ou tonneau → toit → enseigne ; tonneau → petit auvent (rebond) → couronne du premier
   palmier ; corniche → rocher → palme basse → palme droite → couronne du second palmier → sa palme droite
   → dessus de l'arche ; bassin → berge → rochers en marches → arche. Le bord droit mène au Grand Erg, la
   suite de la grande rue (le sable rejoint le sien à la même hauteur). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const Physics = window.WorldPhysics;
  const { sparkle } = Props;
  const { W, SIGN } = Maps;
  const { INK, paint, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  // Ce qui est posé sur l'image se dessine directement en coordonnées de l'image (onImage).
  const K = W / 1672;
  const P = (v) => v * K;
  const at = (points) => points.map(([x, y]) => [P(x), P(y)]);
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  // Plateforme qui suit une ligne (palme, crête de dune) : on la traverse par en dessous.
  const ledge = (points, extra = {}) => Ink.ledge(at(points)).map((s) => Object.assign(s, extra));
  const place = () => Maps.oasis?.img?.place || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Le sol : le haut de la falaise (on arrive de la Plage), sa paroi, le sentier qui monte sur le flanc de la
  // grande dune, la terrasse de l'échoppe, le bassin (son fond), la berge, puis le sable jusqu'au bord droit.
  const GROUND = [[-50, 406], [0, 406], [70, 405], [130, 406], [148, 408], [152, 430], [154, 480], [156, 540], [158, 559], [175, 563], [200, 571], [250, 591], [285, 606], [305, 614], [322, 618], [360, 618], [440, 618], [545, 618], [563, 621], [569, 634], [573, 665], [578, 705], [586, 745], [600, 776], [625, 795], [660, 801], [760, 803], [880, 806], [1000, 805], [1120, 801], [1185, 797], [1212, 782], [1234, 755], [1250, 722], [1262, 692], [1272, 660], [1290, 655], [1340, 661], [1380, 667], [1420, 678], [1460, 684], [1520, 684], [1570, 678], [1620, 668], [1672, 672], [1720, 672]];
  const land = Ink.terrain(at(GROUND));
  const gy = land.heightAt;

  const WATER = { x1: P(572), x2: P(1268), y: P(684), bottom: P(808) };

  // La lèvre d'herbe au bord de la falaise (on y arrive en haut de la liane).
  const LIP = span(134, 163, 406);
  // La grande dune lisse : sa crête est un toboggan qui descend vers l'échoppe. Le sentier passe plus bas sur
  // son flanc (on le remonte à pied) ; un saut depuis le sentier retombe sur la crête… et ça glisse.
  const CREST = [[154, 528], [200, 537], [250, 560], [282, 578], [318, 597]];
  const SLIDE = ledge(CREST, { slide: 1 });
  // La liane qui pend de la falaise, au-dessus du pied du sentier. La zone ne mord pas dans la paroi : lâcher
  // prise à gauche y ferait passer à travers la roche (voir outOfCliff).
  const VINE = { x1: P(154), x2: P(166), y1: P(404), y2: P(566) };

  // L'échoppe du Kebab des Sables. Le comptoir n'est praticable qu'entre les tabourets : au-dessus d'un
  // tabouret, on retombe dessus (et s'y asseoir, c'est commander).
  const STOOLS = [[338, 378], [403, 443], [466, 507]].map(([x1, x2]) => span(x1, x2, 575, { seat: true }));
  const COUNTER = { x1: 305, x2: 537, y: 553 };
  const COUNTER_TOPS = [[305, 336], [380, 401], [445, 464], [509, 537]].map(([x1, x2]) => span(x1, x2, COUNTER.y));
  const BARREL = span(545, 590, 539);
  const ROOF = span(300, 560, 417);
  const SIGN_TOP = span(345, 515, 367);
  const AWNING = span(566, 672, 458, { bounce: 1000 });     // le petit auvent rayé, à droite
  const SIGNBOARD = { x: 428, y1: 375, y2: 410 };
  const CHALK = { x: 356, y: 492, w: 32, h: 46 };
  // La broche : le contour (un peu en dedans du trait de l'image) et la bande de viande qui sert de texture.
  const DONER = { x1: 405, x2: 443, y1: 489, y2: 544, tex: [414, 490, 20, 53] };
  const DONER_SHAPE = [[407, 494], [411, 490], [437, 490], [441, 494], [442, 506], [440, 522], [438, 536], [434, 543], [414, 543], [410, 536], [407, 522], [406, 506]];
  const SIDE_WINDOW = [533, 485, 22, 50];
  // Ce qui réagit dans l'échoppe et autour : l'ardoise, les trois sauces de l'étagère (de gauche à droite),
  // les gobelets du comptoir, le tonneau, les tabourets, les deux lampes de l'enseigne, le petit auvent.
  // Chaque objet est découpé de l'image (rectangle, ovale ou contour) et fait « boing » par-dessus l'original.
  const SLATE = { rect: [332, 485, 48, 62], top: true };
  const SAUCES = [
    { x: 476.5, rect: [470, 494, 14, 28], color: "#ff5f9e" },
    { x: 490.5, rect: [484, 494, 14, 28], color: "#ffa21f" },
    { x: 504.5, rect: [498, 494, 14, 28], color: "#43c04c" },
  ];
  const CUPS = [[451, 528, 22, 25], [474, 531, 20, 22], [494, 535, 18, 18]].map((rect) => ({ rect }));
  const BARREL_ART = { rect: [537, 533, 57, 83] };
  const STOOL_ART = [[336, 381], [401, 446], [464, 509]].map(([x1, x2]) => ({ rect: [x1, 569, x2 - x1, 53] }));
  const LAMPS = [[351, 356], [507, 355.5]].map(([x, y]) => ({ x, y, rect: [x - 11, y - 11, 22, 22], round: true }));
  const SIDE_AWNING = { rect: [526, 444, 151, 40], shape: [[527, 456], [541, 447], [650, 445], [673, 455], [676, 483], [527, 483]] };
  // Devant : le coquillage et l'étoile de mer dans le sable, sous la terrasse ; les deux flèches de bois.
  const SHELL = { x: 416, rect: [393, 686, 46, 33], round: true };
  const STAR = { x: 485, rect: [462, 692, 46, 34], round: true };
  const PLAGE_SIGN = { rect: [18, 336, 88, 70] };
  const SOON_SIGN = { rect: [1586, 588, 84, 78] };
  // Le panneau VŒUX, planté sur la berge droite (poteau, pied), et où l'on se tient pour lancer une pièce :
  // de la fin de la berge de grès jusque devant le panneau.
  const WISH = { post: 1368, y: 665, spot: 1343, half: 61 };

  // Au bord du bassin : la corniche de grès (au-dessus de l'eau) et le gros rocher gris.
  const LEDGE = span(566, 655, 636);
  const ROCK = span(645, 705, 620);

  // Les deux palmiers penchés. Premier : la palme basse, la palme droite, la couronne. Second : la couronne
  // (on passe par le creux du cœur) et la palme droite, au-dessus de l'arche.
  const FROND_LOW = ledge([[695, 524], [730, 512], [790, 507], [840, 510], [876, 524]]);
  const FROND_R1 = ledge([[852, 392], [880, 378], [920, 371], [970, 371], [1005, 380], [1031, 392]]);
  const CROWN1 = ledge([[672, 268], [705, 248], [750, 232], [800, 213], [835, 222], [880, 236], [925, 240], [962, 262]]);
  const CROWN2 = ledge([[1033, 378], [1063, 362], [1097, 358], [1128, 368], [1150, 388], [1172, 364], [1200, 342], [1232, 334], [1257, 344]]);
  const FROND_R2 = ledge([[1180, 396], [1230, 384], [1265, 391], [1302, 414]]);
  const PALM1 = [...FROND_LOW, ...FROND_R1, ...CROWN1];
  const PALM2 = [...CROWN2, ...FROND_R2];
  // Les grappes de dattes (centre, largeur, hauteur) et leur palmier.
  const DATES = [
    { palm: 1, x: 790, y: 362, w: 66, h: 66 },
    { palm: 1, x: 880, y: 440, w: 42, h: 52 },
    { palm: 2, x: 1128, y: 486, w: 36, h: 58 },
    { palm: 2, x: 1190, y: 462, w: 30, h: 34 },
  ];

  // À droite : la berge de grès au-dessus de l'eau (elle rejoint le sable de la rive droite), les rochers en
  // marches, le dessus de l'arche.
  const BANK = span(1100, 1280, 655);
  const STEPS = [span(1166, 1256, 618), span(1212, 1304, 580), span(1268, 1350, 533)];
  const ARCH_TOP = span(1312, 1566, 486);
  // L'ampoule Love pendue sous l'arche (son crochet), et où l'on se tient pour l'allumer.
  const BULB = { x: 1430, y: 548, cord: 18 };
  // Les algues du bassin (d'où montent les bulles) et les touffes d'herbe qu'on froisse en passant
  // (x1, x2 et le sol où l'on marche).
  const SEAWEED = [[585, 752], [660, 760], [785, 760], [822, 762], [875, 778], [1128, 774], [1180, 780]];
  const TUFTS = [[4, 40, 406], [78, 152, 406], [565, 612, 636], [1210, 1255, 618], [1245, 1300, 580], [1288, 1312, 533], [1350, 1400, 486], [1470, 1570, 486], [1384, 1412, 676], [1524, 1546, 684], [1640, 1672, 666]];

  const surfaces = [
    ...land.surfaces,
    LIP,
    ...SLIDE,
    ...STOOLS,
    ...COUNTER_TOPS,
    BARREL,
    ROOF,
    SIGN_TOP,
    AWNING,
    LEDGE,
    ROCK,
    ...PALM1,
    ...PALM2,
    BANK,
    ...STEPS,
    ARCH_TOP,
  ];
  const climbs = [VINE];

  // ---------- Petits outils ----------

  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }

  // Pixels d'une zone de l'image gardés selon leur couleur (le reste devient transparent), recolorés au
  // besoin. null si l'image ne se lit pas.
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
  const drawPicked = (c, piece) => piece && c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);

  // Un objet de l'image découpé tel quel : son rectangle, ou l'ovale qu'il contient (round), ou un contour
  // (shape, en coordonnées de l'image). null si l'image ne se lit pas.
  function cutPiece(image, { rect: [x, y, w, h], round = false, shape = null }) {
    try {
      const s = pixels(image);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d");
      if (round || shape) {
        g.beginPath();
        if (round) g.ellipse(canvas.width / 2, canvas.height / 2, canvas.width / 2, canvas.height / 2, 0, 0, TAU);
        else shape.forEach(([px, py], i) => (i ? g.lineTo : g.moveTo).call(g, (px - x) * s, (py - y) * s));
        g.closePath();
        g.clip();
      }
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, canvas.width, canvas.height);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }

  // « Boing » : l'objet s'étire en hauteur, puis s'élargit, de moins en moins. Il ne rapetisse jamais et
  // reste ancré en bas (ou en haut, s'il est pendu) : sa copie recouvre toujours l'original de l'image.
  // draw (facultatif) dessine ce qui est posé dessus (texte, yeux) et suit le même mouvement ; art: false
  // ne bouge que lui (la nuit, la copie de l'objet est déjà passée sous le voile).
  const kicks = new Map();
  const kick = (key, t) => kicks.set(key, t);
  function boing(c, piece, key, t, amount = 0.2, { top = false, draw = null, art = true } = {}) {
    const age = t - (kicks.get(key) ?? -99);
    const live = piece && age >= 0 && age < 1.3;
    if (!live && !draw) return;
    c.save();
    if (live) {
      const e = Math.exp(-age * 3.6);
      const wave = Math.sin(age * 20);
      const ax = piece.x + piece.w / 2;
      const ay = top ? piece.y : piece.y + piece.h;
      c.translate(ax, ay);
      c.scale(1 + amount * 0.55 * Math.max(0, -wave) * e, 1 + amount * Math.max(0, wave) * e);
      c.translate(-ax, -ay);
      if (art) c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);
    }
    draw?.(c);
    c.restore();
  }

  // Ce que l'image donne une fois chargée : l'eau du bassin (pour les reflets), les rochers de devant (ils
  // cachent ceux qui nagent derrière), la vitre violette de l'échoppe, la texture de la broche.
  const WATER_BLUE = (r, g, b) => b > 110 && b > r + 70 && g > 60;
  const FRONT_ROCK = (r, g, b) => b >= r - 6 && b > g && r < 200 && b < r + 70;
  const PURPLE_GLASS = (r, g, b) => b > 100 && r > 90 && g < 90;
  let picked = null;
  function readArt(image) {
    const water = pickPixels(image, [562, 676, 712, 134], WATER_BLUE);
    // Le masque de l'eau, une fois en petit (une unité de l'image par pixel) : les reflets y sont découpés.
    let mask = null;
    if (water) {
      mask = document.createElement("canvas");
      mask.width = water.w;
      mask.height = water.h;
      mask.getContext("2d").drawImage(water.canvas, 0, 0, water.w, water.h);
    }
    const cut = (item) => cutPiece(image, item);
    return {
      mask,
      rocks: pickPixels(image, [1186, 690, 100, 116], FRONT_ROCK),
      window: pickPixels(image, SIDE_WINDOW, PURPLE_GLASS, () => [255, 196, 228]),
      doner: donerTexture(image),
      slate: cut(SLATE),
      sauces: SAUCES.map(cut),
      cups: CUPS.map(cut),
      barrel: cut(BARREL_ART),
      stools: STOOL_ART.map(cut),
      lamps: LAMPS.map(cut),
      awning: cut(SIDE_AWNING),
      shell: cut(SHELL),
      star: cut(STAR),
      plage: cut(PLAGE_SIGN),
      soon: cut(SOON_SIGN),
    };
  }

  // ---------- Ciel ----------

  const SKY = { colors: ["#4f86e8", "#93bdf2", "#ffcfa0", "#ffe7c8"], bottom: P(560) };
  function paintSky() {}

  const CLOUDS = [
    { x: 180, y: 80, s: 0.75, speed: 5, seed: 41 },
    { x: 640, y: 54, s: 0.95, speed: 3.5, seed: 46 },
    { x: 1010, y: 120, s: 0.6, speed: 7, seed: 52 },
  ];

  function animateSky(ctx, t) {
    for (const cloud of CLOUDS) {
      const x = ((cloud.x + t * cloud.speed) % (W + 320)) - 160;
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, fill: "#fff8f0", dark: "rgba(250, 190, 150, .45)", ink: "rgba(200, 120, 90, .45)" });
    }
    mirage(ctx, t);
  }

  // Le mirage : très loin au-dessus de l'horizon, un kebab géant et la nappe d'eau qui n'existe pas, qui
  // tremblent dans la chaleur. Sur PC, leurs contours pâlissent au clair de lune. Il est derrière le décor et
  // s'efface quand on s'en approche : un mirage, c'est à chacun le sien (il suit ma position à moi).
  const MIRAGE = { x: 1505, y: 424, s: 3.2 };
  const mirageReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let mirageSeen = 1;
  let mirageArt = null;
  function mirage(ctx, t) {
    const light = window.WorldSky?.state?.().light ?? 1;
    const still = Maps.desktop && (window.kafMotionReduced ?? mirageReduced?.matches);
    const phase = still ? 0 : t;
    const night = Maps.desktop ? (1 - smooth(0.13, 0.6, light)) * .42 : 0;
    const breadth = Maps.desktop ? 1.33 : 1;
    const me = lastCrowd.find((p) => p.isMe);
    const far = me ? smooth(280, 650, Math.abs(me.body.x / K - MIRAGE.x)) : 1;
    mirageSeen = still ? far : mirageSeen + (far - mirageSeen) * 0.04;
    const alpha = (smooth(0.5, 0.85, light) + night) * mirageSeen;
    if (alpha < 0.02) return;
    if (!mirageArt) mirageArt = buildMirage();
    const { canvas, w, h } = mirageArt;
    const left = MIRAGE.x - w / 2;
    const top = MIRAGE.y - h;
    // Plus il s'efface, plus il tremble.
    const shake = 1.6 + (1 - mirageSeen) * 5;
    onImage(ctx, (c) => {
      c.save();
      c.translate(MIRAGE.x, MIRAGE.y);
      c.scale(breadth, breadth);
      c.translate(-MIRAGE.x, -MIRAGE.y);
      c.globalAlpha = alpha * (Maps.desktop ? .62 : .5);
      const rows = Math.ceil(h / 3);
      for (let i = 0; i < rows; i += 1) {
        const y = i * 3;
        const dx = Math.sin(y * 0.33 + phase * 4.2) * shake + Math.sin(y * 0.07 - phase * 1.3) * shake * 0.6;
        c.drawImage(canvas, 0, (y / h) * canvas.height, canvas.width, (3 / h) * canvas.height, left + dx, top + y, w, 3.2);
      }
      // Son reflet dans la fausse nappe d'eau, à l'envers et plus flou.
      c.globalAlpha = alpha * 0.2;
      for (let i = 0; i < 6; i += 1) {
        const y = i * 3;
        const dx = Math.sin(y * 0.5 + phase * 5) * shake * 1.6;
        c.save();
        c.translate(0, MIRAGE.y + 4 + y);
        c.scale(1, -1);
        c.drawImage(canvas, 0, ((h - y - 3) / h) * canvas.height, canvas.width, (3 / h) * canvas.height, left + dx, -3, w, 3.2);
        c.restore();
      }
      // La nappe : des traits clairs qui scintillent.
      c.globalAlpha = alpha * 0.7;
      c.lineCap = "round";
      for (let i = 0; i < 9; i += 1) {
        const y = MIRAGE.y + 2 + (i % 3) * 5;
        const x = MIRAGE.x - 70 + ((i * 37 + phase * (8 + (i % 4) * 3)) % 140);
        const len = 10 + ((i * 13) % 14);
        c.strokeStyle = i % 2 ? "rgba(255, 255, 255, .85)" : "rgba(170, 225, 255, .9)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x - len / 2, y);
        c.lineTo(x + len / 2, y);
        c.stroke();
      }
      if (Maps.desktop) {
        c.globalAlpha = alpha * .5;
        c.strokeStyle = night > .15 ? "#bee3f4" : "#fae5d0";
        for (let i = 0; i < 3; i++) {
          const x = MIRAGE.x + 8 * Math.sin(phase * 1.7 + i);
          const y = MIRAGE.y + 2 + i * 5;
          c.beginPath();
          c.ellipse(x, y, 37 + i * 13, 3.5 + i * 1.2, 0, .13, 2.92);
          c.stroke();
        }
      }
      c.restore();
    });
  }

  // Le kebab du mirage, dessiné une fois, un peu bleui (la brume de chaleur).
  function buildMirage() {
    const s = MIRAGE.s;
    const w = 30 * s;
    const h = 32 * s;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * 2);
    canvas.height = Math.round(h * 2);
    const g = canvas.getContext("2d");
    g.scale(2, 2);
    // Le même kebab que celui qu'on tient en main, en géant.
    g.translate(w / 2, h - 3);
    g.scale(s * 1.35, s * 1.35);
    Art.drawDrink(g, "kebab", 0, 0, 1);
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(190, 220, 255, .35)";
    g.fillRect(0, 0, w, h);
    return { canvas, w, h };
  }

  // ---------- Décor fixe : l'illustration, puis ce qu'on écrit dessus ----------

  function paintBack(ctx) {
    const image = place();
    if (!image) {
      fallback(ctx);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
    if (!picked) picked = readArt(image);
    // L'enseigne, le menu, les flèches et la liane bougent : ils se dessinent à chaque image (animate).
  }

  // Sans l'image (réseau coupé) : un sol tout simple, pour qu'on puisse quand même marcher.
  function fallback(ctx) {
    ctx.beginPath();
    land.samples.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(W + 40, Maps.H + 40);
    ctx.lineTo(-40, Maps.H + 40);
    ctx.closePath();
    ctx.fillStyle = "#e9b46e";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#c98a4a";
    ctx.stroke();
  }

  // Comme Ink.signText (même tremblé, même graine), mais chaque lettre peut sauter : lift(i) la monte.
  function letters(c, text, x, y, { size, color, seed, line }, lift) {
    const random = seeded(seed);
    const chars = [...text];
    c.save();
    c.translate(x, y);
    c.font = `700 ${size}px "Monde Oswald", Impact, sans-serif`;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.lineJoin = "round";
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.fillStyle = color;
    const widths = chars.map((ch) => c.measureText(ch).width);
    let cursor = -widths.reduce((a, b) => a + b, 0) / 2;
    chars.forEach((ch, i) => {
      const dy = (random() - 0.5) * size * 0.08;
      const rot = (random() - 0.5) * 0.08;
      c.save();
      c.translate(cursor + widths[i] / 2, dy - lift(i));
      c.rotate(rot);
      c.strokeText(ch, 0, 0);
      c.fillText(ch, 0, 0);
      c.restore();
      cursor += widths[i];
    });
    c.restore();
  }

  // L'enseigne vide du bandeau : KEBAB en gros, DES SABLES dessous. Atterrir dessus fait sauter les lettres
  // une à une, et les deux lampes font boing en s'allumant.
  let signAt = -99;
  const hop = (t, i, size) => {
    const age = t - signAt - i * 0.07;
    return age > 0 && age < 0.45 ? Math.sin((age / 0.45) * Math.PI) * size : 0;
  };
  function shopSign(c, t) {
    letters(c, "KEBAB", SIGNBOARD.x, 386, { size: 21, color: "#9b4dff", seed: 61, line: 4 }, (i) => hop(t, i, 7));
    letters(c, "DES SABLES", SIGNBOARD.x, 403, { size: 12, color: "#ffb02e", seed: 62, line: 3.2 }, (i) => hop(t, i + 3, 4));
  }
  function lamps(c, t, art = true) {
    LAMPS.forEach((lamp, i) => {
      boing(c, picked?.lamps[i], `lamp${i}`, t, 0.3, { art });
      const age = t - signAt;
      if (age < 0 || age > 1.4) return;
      c.save();
      c.globalCompositeOperation = "lighter";
      glow(c, lamp.x, lamp.y, 26, 0.55 * (1 - age / 1.4), GOLD_LIGHT);
      c.restore();
    });
  }

  // L'ardoise pendue à ses ficelles, avec le menu : ↓ devant la fait balancer (boing vers le bas).
  function slate(c, t, { art = true, text = true } = {}) {
    boing(c, picked?.slate, "slate", t, 0.12, { top: true, art, draw: text ? menu : null });
  }

  // Le menu à la craie sur l'ardoise : le mot, un kebab griffonné.
  function menu(c) {
    c.save();
    c.font = `700 10px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "rgba(246, 244, 236, .92)";
    c.fillText("MENU", CHALK.x, CHALK.y + 8);
    c.strokeStyle = "rgba(246, 244, 236, .85)";
    c.lineWidth = 1.1;
    c.lineCap = "round";
    // Le kebab à la craie : la demi-lune, la salade, le papier.
    const x = CHALK.x;
    const y = CHALK.y + 30;
    c.beginPath();
    c.arc(x, y - 4, 8, 0, Math.PI);
    c.closePath();
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 4; i += 1) c.arc(x - 5.5 + i * 3.7, y - 5, 2, Math.PI, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(x - 7, y);
    c.lineTo(x - 5, y + 7);
    c.lineTo(x + 5, y + 7);
    c.lineTo(x + 7, y);
    c.stroke();
    c.restore();
  }

  // Les deux flèches de bois des bords : où elles mènent. ↓ devant les fait boing (le mot avec).
  function arrows(c, t, art = true) {
    boing(c, picked?.plage, "plage", t, 0.14, { art, draw: (g) => Ink.signText(g, "PLAGE", 78, 365, { size: 13, color: "#fff4e0", seed: 63, line: 3.4 }) });
    boing(c, picked?.soon, "soon", t, 0.14, { art, draw: (g) => Ink.signText(g, "GRAND ERG", 1616, 618, { size: 11, color: "#fff4e0", seed: 64, line: 3.2 }) });
  }

  // La liane qui pend de la lèvre d'herbe jusqu'au pied du sentier : on y grimpe pour rentrer à la Plage.
  // Elle se balance sous ceux qui grimpent (plus fort vers le bas) et perd des feuilles.
  const VINE_TOP = 418;
  const VINE_BOTTOM = 566;
  let vineAt = -99;
  const vineX = (y, t = 0) => {
    const depth = (y - VINE_TOP) / (VINE_BOTTOM - VINE_TOP);
    const sway = 3.5 * Math.exp(-Math.max(0, t - vineAt) * 1.4) * depth * Math.sin(t * 4.5 - depth * 1.2);
    return 157 + Math.sin(y * 0.055) * 2.4 + depth * 2 + sway;
  };
  function vine(c, t) {
    const points = [];
    for (let y = VINE_TOP; y <= VINE_BOTTOM; y += 4) points.push([vineX(y, t), y]);
    Ink.stroke(c, points, { width: 3.4, color: INK, inner: "#3f8f2e", innerWidth: 1.8 });
    for (let y = VINE_TOP + 8, i = 0; y < VINE_BOTTOM - 2; y += 11, i += 1) {
      const side = i % 2 ? 1 : -1;
      c.save();
      c.translate(vineX(y, t) + side * 4, y);
      c.rotate(side * 0.7);
      c.beginPath();
      c.ellipse(0, 0, 4.6, 2.6, 0, 0, TAU);
      c.fillStyle = i % 3 ? "#6ccc4c" : "#58b843";
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = INK;
      c.stroke();
      c.beginPath();
      c.moveTo(-2.6, -0.4);
      c.lineTo(2.4, -0.4);
      c.strokeStyle = "rgba(220, 255, 170, .7)";
      c.lineWidth = 0.7;
      c.stroke();
      c.restore();
    }
  }

  // ---------- Le Kebab des Sables ----------

  // La broche tourne : une bande de viande de l'image (et son miroir, pour faire le tour sans couture)
  // défile en tranches verticales, plus vite au milieu qu'aux bords, comme sur un cylindre. Elle s'emballe
  // un moment quand on sert un kebab. Même horloge pour tout le monde.
  function donerTexture(image) {
    try {
      const s = pixels(image);
      const [x, y, w, h] = DONER.tex;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s * 2);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d");
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, w * s, h * s);
      g.translate(w * s * 2, 0);
      g.scale(-1, 1);
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, w * s, h * s);
      return { canvas, s };
    } catch {
      return null;
    }
  }
  const DONER_PATH = Ink.pathOf(DONER_SHAPE);
  let boosts = [];
  const donerSpin = (t) => t * 0.9 + boosts.reduce((sum, b) => sum + 4 * (1 - Math.exp(-1.4 * Math.max(0, t - b))), 0);
  function doner(c, t) {
    const tex = picked?.doner;
    if (!tex) return;
    const { canvas, s } = tex;
    const [, , tw, th] = DONER.tex;
    const period = tw * 2;
    const spin = donerSpin(t);
    const w = DONER.x2 - DONER.x1;
    const h = DONER.y2 - DONER.y1;
    const N = 14;
    c.save();
    c.clip(DONER_PATH);
    for (let i = 0; i < N; i += 1) {
      const u0 = -1 + (2 * i) / N;
      const u1 = -1 + (2 * (i + 1)) / N;
      const a0 = Math.asin(u0);
      const len = ((Math.asin(u1) - a0) / Math.PI) * tw;
      let from = (((a0 + spin) / Math.PI) * tw) % period;
      if (from < 0) from += period;
      const dx = DONER.x1 + ((u0 + 1) / 2) * w;
      const dw = w / N + 0.4;
      const first = Math.min(len, period - from);
      c.drawImage(canvas, from * s, 0, first * s, th * s, dx, DONER.y1, (dw * first) / len, h);
      if (first < len) c.drawImage(canvas, 0, 0, (len - first) * s, th * s, dx + (dw * first) / len, DONER.y1, (dw * (len - first)) / len, h);
    }
    // L'ombre du cylindre, et un reflet gras qui reste sur le devant.
    const shade = c.createLinearGradient(DONER.x1, 0, DONER.x2, 0);
    shade.addColorStop(0, "rgba(80, 18, 0, .6)");
    shade.addColorStop(0.28, "rgba(255, 210, 140, .16)");
    shade.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    shade.addColorStop(1, "rgba(80, 18, 0, .62)");
    c.fillStyle = shade;
    c.fillRect(DONER.x1, DONER.y1, w, h);
    c.restore();
  }

  // Une commande de la carte : la broche s'emballe et fume, la bouteille de la sauce choisie gicle (ou le
  // grand gobelet saute pour un thé), et le vendeur lance une phrase. La commande elle-même glisse sur le
  // comptoir jusqu'à la main (c'est le moteur qui la dessine, comme au KafBar).
  const KEBAB_LINES = window.WorldMaps.noel(["un kebab, un !", "salade tomate oignon ?", "chaud devant !", "le meilleur des sables", "et une sauce, une !", "bon appétit"], ["un kebab de Noël, un !", "salade tomate oignon marrons ?", "chaud devant, il fait froid !", "le meilleur des sables, même en décembre", "et une sauce, une ! joyeux Noël", "bon appétit, bonnes fêtes"]);
  const TEA_LINES = window.WorldMaps.noel(["un thé à la menthe", "attention, c'est chaud", "bien sucré, comme il faut", "un verre, un !"], ["un thé à la menthe, ça réchauffe", "attention, c'est chaud. dehors, non.", "bien sucré, comme un sucre d'orge", "un verre de Noël, un !"]);
  const SAUCE_OF = { kebab: 0, kebabalg: 1 };
  function served(person, item, t) {
    boosts = [...boosts.filter((b) => t - b < 6), t];
    burst("spark", DONER.x1 + 19, 500, 5, t, { spread: 60, up: 40, area: 20 });
    sfx("steam", DONER.x1 + 19, 515, 0.3);
    if (item in SAUCE_OF) {
      later(t + 0.35, () => squirt(SAUCE_OF[item], person, t + 0.35));
      stallNote(SIGNBOARD.x, pick(KEBAB_LINES, person, t, 1), t);
    } else {
      kick("cup0", t);
      stallNote(461, pick(TEA_LINES, person, t, 22), t);
    }
  }
  // La guirlande sous le grand auvent : des festons de petites ampoules, pastel le jour, allumées la nuit.
  const GARLAND_HOOKS = [290, 349, 407, 466, 524].map((x) => [x, 479]);
  const GARLAND = [];
  for (let i = 1; i < GARLAND_HOOKS.length; i += 1) {
    const [x0, y0] = GARLAND_HOOKS[i - 1];
    const [x1, y1] = GARLAND_HOOKS[i];
    for (const k of [0.25, 0.5, 0.75]) GARLAND.push([lerp(x0, x1, k), lerp(y0, y1, k) + Math.sin(k * Math.PI) * 7 + 3]);
  }
  const GARLAND_COLORS = ["#ffe9a8", "#ffb3e0", "#b8f0ff"];
  const GARLAND_LIGHTS = [[255, 215, 120], [255, 120, 205], [120, 220, 255]];
  // Atterrir sur le toit ou l'enseigne la secoue : les festons se balancent et, le jour, clignotent.
  let garlandAt = -99;
  function garland(c, t, lit) {
    const age = t - garlandAt;
    const amp = age >= 0 ? 5 * Math.exp(-age * 1.6) : 0;
    const sway = (i) => amp * Math.sin(age * 8 - i * 0.55);
    const blink = !lit && age >= 0 && age < 1.6 && Math.sin(age * 18) > 0;
    c.save();
    c.beginPath();
    for (let i = 1; i < GARLAND_HOOKS.length; i += 1) {
      const [x0, y0] = GARLAND_HOOKS[i - 1];
      const [x1, y1] = GARLAND_HOOKS[i];
      const mid = (i - 1) * 3 + 1;
      c.moveTo(x0, y0);
      c.quadraticCurveTo((x0 + x1) / 2 + sway(mid) * 2, y0 + 14 + Math.abs(sway(mid)) * 0.6, x1, y1);
    }
    c.strokeStyle = "rgba(40, 22, 30, .85)";
    c.lineWidth = 1.1;
    c.stroke();
    GARLAND.forEach(([gx, gy], i) => {
      // Les ampoules du milieu d'un feston bougent plus que celles près des crochets.
      const reach = i % 3 === 1 ? 1 : 0.6;
      const x = gx + sway(i) * reach;
      const y = gy + Math.abs(sway(i)) * 0.3 * reach;
      const on = lit ? 0.75 + 0.25 * Math.sin(t * 2.4 + i * 1.7) : blink ? 0.8 : 0;
      if (on) glow(c, x, y + 2, 9, 0.5 * on, GARLAND_LIGHTS[i % 3]);
      c.beginPath();
      c.ellipse(x, y + 2.2, 2.2, 2.9, 0, 0, TAU);
      c.fillStyle = on ? "#fffaf0" : GARLAND_COLORS[i % 3];
      c.fill();
      c.lineWidth = 0.9;
      c.strokeStyle = INK;
      c.stroke();
    });
    c.restore();
  }

  // ---------- L'ampoule Love, sous l'arche ----------
  // Elle se balance un peu au bout de son fil. ↓ dessous : elle s'allume un moment, le jour, et lâche des
  // cœurs ; la nuit elle est toujours allumée et s'emballe.
  // Atterrir sur le dessus de l'arche la fait aussi se balancer (sans l'allumer).
  let bulbAt = -99;
  let bulbNudge = -99;
  const bulbLit = (t) => t - bulbAt < 15;
  const swing = (t, at, force) => Math.exp(-Math.max(0, t - at) * 1.2) * Math.sin((t - at) * 9) * force;
  const bulbAngle = (t) => Math.sin(t * 1.3) * 0.08 + swing(t, bulbAt, 0.35) + swing(t, bulbNudge, 0.25);
  function bulbCenter(t) {
    const a = bulbAngle(t);
    const r = BULB.cord + 9;
    return [BULB.x + Math.sin(a) * r, BULB.y + Math.cos(a) * r];
  }
  function loveBulb(c, t, lit) {
    const a = bulbAngle(t);
    c.save();
    c.translate(BULB.x, BULB.y);
    c.rotate(-a);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, BULB.cord);
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.stroke();
    // Le culot en laiton.
    paint(c, [[-3.5, BULB.cord], [3.5, BULB.cord], [3, BULB.cord + 6], [-3, BULB.cord + 6]], { fill: "#d8a945", dark: "rgba(90, 50, 0, .35)", line: 1.2, heavy: false });
    // Le verre, et le filament en cœur.
    c.beginPath();
    c.arc(0, BULB.cord + 13, 7.5, 0, TAU);
    c.fillStyle = lit ? "rgba(255, 214, 240, .95)" : "rgba(240, 248, 255, .75)";
    c.fill();
    c.lineWidth = 1.3;
    c.strokeStyle = INK;
    c.stroke();
    heart(c, 0, BULB.cord + 13, 3.2);
    c.fillStyle = lit ? "#ff3fae" : "rgba(200, 90, 150, .55)";
    c.fill();
    c.restore();
  }

  // ---------- Le bassin ----------

  // Des reflets de lumière qui ondulent au fond de l'eau (découpés selon l'eau de l'image : ils ne passent
  // pas sur les rochers ni le sable de devant).
  const POOL = { x: 562, y: 676, w: 712, h: 134 };
  let caustic = null;
  function ripples(c, t, strength) {
    if (!picked?.mask || strength < 0.01) return;
    if (!caustic) {
      caustic = document.createElement("canvas");
      caustic.width = POOL.w;
      caustic.height = POOL.h;
    }
    const g = caustic.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, POOL.w, POOL.h);
    g.lineCap = "round";
    for (let i = 0; i < 9; i += 1) {
      const base = 14 + i * 13;
      g.beginPath();
      for (let x = 0; x <= POOL.w; x += 12) {
        const y = base + Math.sin(x * 0.028 + t * 1.1 + i * 1.9) * 5 + Math.sin(x * 0.067 - t * 0.8 + i) * 2.5;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = i % 3 ? "rgba(200, 255, 255, .5)" : "rgba(255, 255, 255, .6)";
      g.lineWidth = 1.6 + (i % 2);
      g.stroke();
    }
    g.globalCompositeOperation = "destination-in";
    g.drawImage(picked.mask, 0, 0);
    c.save();
    c.globalCompositeOperation = "screen";
    c.globalAlpha = strength;
    c.drawImage(caustic, POOL.x, POOL.y, POOL.w, POOL.h);
    c.restore();
  }

  // Trois poissons qui font des longueurs (horloge commune) et filent vers le fond quand quelqu'un nage près.
  const FISH = [
    { y: 722, speed: 0.11, phase: 0, color: "#ff9a3c", size: 1 },
    { y: 756, speed: 0.08, phase: 2.1, color: "#ff6fa8", size: 0.8 },
    { y: 740, speed: 0.13, phase: 4.2, color: "#ffd23e", size: 0.7 },
  ].map((f) => ({ ...f, scare: 0 }));
  const fishGroupAt = FISH.map(() => -99);
  function fishes(c, t, dt, crowd) {
    FISH.forEach((f, i) => {
      const u = Math.sin(t * f.speed + f.phase);
      const x = lerp(650, 1170, 0.5 + 0.5 * u);
      const dir = Math.cos(t * f.speed + f.phase) >= 0 ? 1 : -1;
      const swimmers = crowd.filter((p) => p.body.swim && Math.abs(p.body.x / K - x) < (window.WorldMaps.desktop ? 95 : 70));
      const swimmer = swimmers.length > 0;
      f.scare = clamp(f.scare + (swimmer ? 3 : -0.8) * dt, 0, 1);
      const y = f.y + f.scare * 26 + Math.sin(t * 2 + f.phase) * 3;
      if (window.WorldMaps.desktop && swimmers.length > 1 && t - fishGroupAt[i] > 4) {
        fishGroupAt[i] = t;
        burst("bubble", x, y, 5, t, { spread: 22, up: 35, area: 12 });
      }
      // Le poisson (faune.js), un peu fondu dans l'eau ; il bat plus vite de la queue quand il a peur.
      window.Faune.fish(c, x, y, { color: f.color, dir, size: f.size, t, phase: f.phase, wag: Math.sin(t * (8 + f.scare * 10) + f.phase) * 0.35, alpha: 0.85 });
    });
  }

  // Devant les personnages : qui nage passe sous l'eau. On recopie l'eau de l'image par-dessus, un peu
  // transparente, et les rochers de devant (à droite) en entier : ils cachent ceux qui plongent derrière.
  const POOL_EDGE = [[572, 684], [1268, 684], [1262, 697], [1250, 722], [1234, 755], [1212, 782], [1185, 797], [1120, 801], [1000, 805], [880, 806], [760, 803], [660, 801], [625, 795], [600, 776], [586, 745], [578, 705]];
  const POOL_PATH = Ink.pathOf(at(POOL_EDGE));
  const CLEAR = "rgba(0, 0, 0, 0)";
  const BED = land.samples.filter(([x]) => x >= WATER.x1 - 10 && x <= WATER.x2 + 10);
  function underwater(ctx, crowd) {
    const image = place();
    if (!image) return;
    let wet = false;
    for (const person of crowd) {
      const { x, y } = person.body;
      if (x < WATER.x1 || x > WATER.x2 || y <= WATER.y + 2) continue;
      wet = true;
      const left = x - 36;
      const s = pixels(image) / K;
      const h = WATER.bottom - WATER.y;
      ctx.save();
      ctx.clip(POOL_PATH);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(image, left * s, WATER.y * s, 72 * s, h * s, left, WATER.y, 72, h);
      ctx.restore();
    }
    if (wet && picked?.rocks) onImage(ctx, (c) => drawPicked(c, picked.rocks));
  }

  // ---------- Ce qui tombe, gicle ou s'envole (coordonnées de l'image) ----------

  const bits = [];
  const BITS = {
    heart: { life: 1.6, gravity: -60, drag: 1.5 },
    spark: { life: 0.9, gravity: 0, drag: 3 },
    crumb: { life: 0.8, gravity: 520, drag: 0.6 },
    sand: { life: 0.55, gravity: 640, drag: 1.4 },
    dust: { life: 0.7, gravity: -12, drag: 3.5 },
    leaf: { life: 2.2, gravity: 45, drag: 2.4 },
    bubble: { life: 3, gravity: -40, drag: 1.2 },
    chalk: { life: 0.9, gravity: 30, drag: 3 },
    sauce: { life: 0.65, gravity: 650, drag: 0.3 },
    steam: { life: 1.4, gravity: -36, drag: 2 },
  };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0, vx = 0, color = null } = {}) {
    if (bits.length > 400) return;
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t, color,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: vx + (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 6, size: 0.7 + Math.random() * 0.6, seed: Math.random() * TAU,
      });
    }
  }
  function drawBits(c, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const kind = BITS[b.kind];
      const age = t - b.at;
      // Une bulle crève en arrivant à la surface du bassin.
      if (age > kind.life || age < 0 || (b.kind === "bubble" && b.y < WATER.y / K + 2)) {
        if (age >= 0) bits.splice(i, 1);
        continue;
      }
      b.vx *= Math.exp(-kind.drag * dt);
      b.vy = b.vy * Math.exp(-kind.drag * dt) + kind.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Les feuilles et les bulles ondulent en chemin.
      if (b.kind === "leaf") b.x += Math.sin(age * 4 + b.seed) * 26 * dt;
      if (b.kind === "bubble") b.x += Math.sin(age * 6 + b.seed) * 10 * dt;
      c.save();
      c.globalAlpha = Math.min(1, (kind.life - age) * 2.5);
      c.translate(b.x, b.y);
      if (b.kind !== "bubble") c.rotate(b.spin * age);
      c.scale(b.size, b.size);
      if (b.kind === "leaf") {
        c.beginPath();
        c.ellipse(0, 0, 4.4, 2.2, 0, 0, TAU);
        c.fillStyle = b.size > 1 ? "#6ccc4c" : "#8fdc5a";
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = INK;
        c.stroke();
      } else if (b.kind === "bubble") {
        c.beginPath();
        c.arc(0, 0, 2.4, 0, TAU);
        c.fillStyle = "rgba(220, 250, 255, .25)";
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = "rgba(240, 255, 255, .85)";
        c.stroke();
      } else if (b.kind === "dust" || b.kind === "steam") {
        c.globalAlpha *= b.kind === "dust" ? 0.55 : 0.4;
        c.beginPath();
        c.arc(0, 0, 2.2 + age * (b.kind === "dust" ? 9 : 6), 0, TAU);
        c.fillStyle = b.kind === "dust" ? "#f6d7a0" : "#ffffff";
        c.fill();
      } else if (b.kind === "chalk") {
        c.fillStyle = "rgba(250, 250, 244, .8)";
        c.fillRect(-1, -1, 2, 2);
      } else if (b.kind === "sauce") {
        c.beginPath();
        c.arc(0, 0, 2.5, 0, TAU);
        c.fillStyle = b.color;
        c.fill();
        c.lineWidth = 0.6;
        c.strokeStyle = INK;
        c.stroke();
      } else if (b.kind === "heart") {
        heart(c, 0, 0, 5);
        c.fillStyle = "#ff4fa3";
        c.fill();
        c.lineWidth = 1.3;
        c.strokeStyle = INK;
        c.stroke();
      } else if (b.kind === "crumb") {
        c.fillStyle = b.size > 1 ? "#7fd34f" : "#eab36a";
        c.fillRect(-1.6, -1.6, 3.2, 3.2);
      } else if (b.kind === "sand") {
        c.beginPath();
        c.arc(0, 0, 1.8, 0, TAU);
        c.fillStyle = "#f6cf8e";
        c.fill();
      } else sparkle(c, 0, 0, 6);
      c.restore();
    }
  }

  // Les dattes qui tombent quand on atterrit sur une palme : elles partent de la grappe, tombent sur ce
  // qu'il y a dessous (palme, sable ou eau), rebondissent une fois, restent un moment puis s'en vont.
  const dates = [];
  const surfaceY = Physics.surfaceY;
  function floorBelow(x, y, t) {
    let best = { y: Infinity, water: false };
    for (const surface of surfaces) {
      const sy = surfaceY(surface, P(x), t);
      if (sy !== null && sy > P(y) + 2 && sy < best.y) best = { y: sy, water: false };
    }
    if (P(x) > WATER.x1 && P(x) < WATER.x2 && WATER.y > P(y) && WATER.y < best.y) best = { y: WATER.y, water: true };
    return { y: best.y / K, water: best.water };
  }
  function shake(palm, person, t) {
    const body = person.body;
    sfx("flap", body.x / K, body.y / K, 0.45);
    const clusters = DATES.filter((d) => d.palm === palm);
    burst("leaf", body.x / K, body.y / K - 6, 5, t, { spread: 90, up: 70, area: 50 });
    const count = 2 + Math.floor(luck(person, t, 3) * 3);
    for (let i = 0; i < count; i += 1) {
      const cluster = clusters[i % clusters.length];
      const x = cluster.x + (Math.random() - 0.5) * cluster.w * 0.8;
      const y = cluster.y + (Math.random() - 0.2) * cluster.h * 0.5;
      dates.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 50, at: t + i * 0.14, spin: Math.random() * TAU, floor: floorBelow(x, y, t), hit: 0 });
    }
  }
  function drawDates(c, t, dt) {
    for (let i = dates.length - 1; i >= 0; i -= 1) {
      const d = dates[i];
      const age = t - d.at;
      if (age < 0) continue;
      if (!d.hit) {
        d.vy += 900 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.spin += d.vx * 0.05 * dt + 3 * dt;
        if (d.y >= d.floor.y - 6) {
          d.y = d.floor.y - 6;
          d.hit = t;
          if (d.floor.water) {
            sfx("plop", d.x, d.y, 0.5);
            burst("spark", d.x, d.y, 3, t, { spread: 40, up: 30 });
          } else {
            sfx("thunk", d.x, d.y, 0.22);
            d.vy = -d.vy * 0.28;
            d.bounce = d.vy < -40 ? t : 0;
          }
        }
      } else if (d.floor.water) {
        d.y += 26 * dt;
      } else if (d.bounce) {
        d.vy += 900 * dt;
        d.y = Math.min(d.floor.y - 6, d.y + d.vy * dt);
        d.x += d.vx * 0.5 * dt;
        if (d.y >= d.floor.y - 6 && d.vy > 0) d.bounce = 0;
      }
      const life = d.floor.water ? 1.6 : 5;
      const left = d.hit ? life - (t - d.hit) : 1;
      if (left <= 0) {
        dates.splice(i, 1);
        continue;
      }
      c.save();
      c.globalAlpha = Math.min(1, left * 1.5);
      c.translate(d.x, d.y);
      c.rotate(d.spin);
      c.beginPath();
      c.ellipse(0, 0, 5, 7.5, 0, 0, TAU);
      c.fillStyle = "#d9822b";
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
      c.beginPath();
      c.ellipse(-1.6, -2.6, 1.4, 2.5, 0, 0, TAU);
      c.fillStyle = "rgba(255, 220, 160, .8)";
      c.fill();
      c.restore();
    }
  }

  // ---------- Bulles de texte (coordonnées du monde), une par objet ----------

  const notes = new Map();
  function note(key, x, y, text, t, { big = false, color = "#5b4a60", dur = 3 } = {}) {
    notes.set(key, { x, y, text, at: t, big, color, dur });
  }
  function drawNotes(ctx, t) {
    for (const [key, n] of notes) {
      const age = t - n.at;
      if (age > n.dur) {
        notes.delete(key);
        continue;
      }
      if (age < 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, age * 6, (n.dur - age) * 3);
      ctx.font = n.big ? `800 17px ${SIGN}` : `500 12px ${Art.FONT}`;
      const w = ctx.measureText(n.text).width + (n.big ? 22 : 18);
      const h = n.big ? 28 : 22;
      const pop = n.big ? 1 + 0.25 * Math.max(0, 1 - age * 4) : 1;
      ctx.translate(clamp(n.x, w / 2 + 4, W - w / 2 - 4), n.y - h / 2);
      ctx.scale(pop, pop);
      Art.roundRect(ctx, -w / 2, -h / 2, w, h, n.big ? 12 : 9);
      ctx.fillStyle = n.big ? "rgba(32, 16, 44, .92)" : "rgba(240, 222, 238, .95)";
      ctx.fill();
      ctx.lineWidth = n.big ? 2.4 : 1.4;
      ctx.strokeStyle = n.color;
      ctx.stroke();
      ctx.fillStyle = n.big ? n.color : "#2a2230";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.text, 0, 1);
      ctx.restore();
    }
  }

  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ au comptoir se voit chez tout le monde,
  // sans message de plus, comme s'asseoir sur un tabouret, atterrir sur une palme ou glisser sur la dune.
  // Les tirages (phrases du vendeur, nombre de dattes) viennent de qui l'a fait et d'où : les mêmes partout.
  const KEY = Physics.KEY;
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  // Un bruitage placé dans le décor (coordonnées de l'image).
  const sfx = (name, x, y, vol = 1) => window.WorldSound?.play(name, { x: P(x), y: P(y), vol });

  // Ce qui se passe un peu plus tard (le second « toc », la gorgée après le thé).
  const pending = [];
  const later = (at, fn) => pending.push({ at, fn });
  function runLater(t) {
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      if (t >= pending[i].at) pending.splice(i, 1)[0].fn();
    }
  }

  // Les bulles de l'échoppe partagent une place (une nouvelle remplace l'autre), sur l'auvent, au-dessus de
  // l'objet (la flèche ↓ est juste dessous).
  const stallNote = (x, text, t, dur = 2.6) => note("stall", P(x), P(455), text, t, { dur });

  // L'ardoise : quand quelqu'un ouvre la carte (↓ devant le comptoir), elle se balance et la craie s'effrite.
  function readMenu(t) {
    kick("slate", t);
    burst("chalk", CHALK.x, CHALK.y + 22, 8, t, { spread: 50, up: 30, area: 26 });
    sfx("squeak", CHALK.x, CHALK.y + 20, 0.35);
  }

  // Les sauces : la bouteille du kebab commandé fait boing et gicle sur le comptoir, où il reste une tache un
  // moment.
  const splots = [];
  function squirt(i, p, t) {
    const sauce = SAUCES[i];
    kick(`sauce${i}`, t);
    burst("sauce", sauce.x, 496, 7, t, { spread: 50, up: 110, color: sauce.color });
    splots.push({ x: sauce.x + (luck(p, t, 23) - 0.5) * 14, color: sauce.color, at: t + 0.3, r: 3 + luck(p, t, 24) * 2 });
    if (splots.length > 8) splots.shift();
    sfx("slurp", sauce.x, 500, 0.5);
    later(t + 0.3, () => sfx("pop", sauce.x, COUNTER.y, 0.35));
  }
  function drawSplots(c, t) {
    for (let i = splots.length - 1; i >= 0; i -= 1) {
      const s = splots[i];
      const age = t - s.at;
      if (age < 0) continue;
      if (age > 9) {
        splots.splice(i, 1);
        continue;
      }
      c.save();
      c.globalAlpha = Math.min(1, (9 - age) * 0.8);
      c.beginPath();
      c.ellipse(s.x, COUNTER.y + 0.5, s.r * Math.min(1, age * 8), s.r * 0.45, 0, 0, TAU);
      c.fillStyle = s.color;
      c.fill();
      c.lineWidth = 0.8;
      c.strokeStyle = INK;
      c.stroke();
      c.restore();
    }
  }

  // La petite vitre violette, sur le côté : ↓ devant, on toque… et deux yeux regardent qui c'est.
  const WINDOW_LINES = window.WorldMaps.noel(["qui toque ?", "c'est fermé de ce côté", "passe par devant", "chut, je compte les frites", "on t'a vu"], ["qui toque ? le Père Noël ?", "c'est fermé de ce côté, même à Noël", "passe par devant, il y a le palmier décoré", "chut, j'emballe les frites", "on t'a vu. joyeux Noël quand même"]);
  let knockAt = -99;
  function knock(p, t) {
    knockAt = t;
    sfx("thunk", 544, 505, 0.5);
    later(t + 0.2, () => sfx("thunk", 544, 505, 0.45));
    stallNote(544, pick(WINDOW_LINES, p, t, 25), t + 0.5);
  }
  function eyes(c, t) {
    const age = t - knockAt;
    if (age < 0.3 || age > 3) return;
    const open = smooth(0.3, 0.45, age) * (1 - smooth(2.7, 3, age));
    const blink = Math.abs(age - 1.6) < 0.08 ? 0.15 : 1;
    const look = smooth(0.5, 0.9, age) * 1.8;
    c.save();
    // Une ombre derrière la vitre…
    c.globalAlpha *= 0.55 * open;
    Art.roundRect(c, 536, 496, 13, 36, 6);
    c.fillStyle = "#2a1240";
    c.fill();
    c.restore();
    for (const ex of [539.5, 547.5]) {
      c.beginPath();
      c.ellipse(ex, 505, 3.1, 4 * open * blink, 0, 0, TAU);
      c.fillStyle = "#fffaf0";
      c.fill();
      c.lineWidth = 0.9;
      c.strokeStyle = INK;
      c.stroke();
      if (open * blink < 0.5) continue;
      c.beginPath();
      c.arc(ex, 505 + look, 1.6, 0, TAU);
      c.fillStyle = INK;
      c.fill();
    }
  }

  // Les flèches de bois : ↓ devant, elle fait boing et dit où elle mène.
  const PLAGE_LINES = ["la Plage, c'est par là", "la mer, le Kafbar, les crabes", "la Plage : tout droit, à gauche"];
  const EDGE_LINES = ["le Grand Erg, c'est par là", "du sable, des dunes, un puits", "le désert : tout droit, à droite"];
  function plageSign(p, t) {
    kick("plage", t);
    note("plage", P(62), P(326), pick(PLAGE_LINES, p, t, 26), t, { dur: 2.8 });
    sfx("gull", 62, 360, 0.45);
  }
  function soonSign(p, t) {
    kick("soon", t);
    note("edge", P(1610), P(574), pick(EDGE_LINES, p, t, 27), t, { dur: 2.8 });
    sfx("blip", 1624, 610, 0.5);
  }

  // ↓ devant : x et la demi-largeur de la zone, en coordonnées de l'image (debout sur le sable). Le comptoir
  // n'y est pas : ↓ devant lui ouvre la carte (map.bar, comme au KafBar).
  const USES = [
    { x: 62, half: 30, use: plageSign },
    // Devant la vitre, la flèche se met à côté : au-dessus de la tête, elle cacherait les yeux.
    { x: 544, half: 13, hint: [568, 503], use: knock },
    {
      // La flèche se met à côté de l'ampoule : au-dessus de la tête, elle la cacherait.
      x: BULB.x, half: 24, hint: [BULB.x + 34, BULB.y + BULB.cord + 9],
      use: (p, t) => {
        bulbAt = t;
        const [x, y] = bulbCenter(t);
        burst("heart", x, y, 7, t, { spread: 80, up: 50 });
        sfx("clink", x, y, 0.8);
      },
    },
    // Devant le panneau VŒUX, sur la berge droite : la pièce part vers le bassin.
    { x: WISH.spot, half: WISH.half, use: wish },
    { x: 1624, half: 22, use: soonSign },
  ];

  // Devant le comptoir, au sol ou sur un tabouret : là où ↓ ouvre la carte (map.bar, plus bas).
  const BAR = { x1: P(305), x2: P(528), top: P(COUNTER.y), tap: P(DONER.x1 + 19), slide: [P(320), P(520)], menu: "kafkebab" };
  const atCounter = (body) => body.x >= BAR.x1 && body.x <= BAR.x2 && body.y > BAR.top + 8 && !body.climb && !body.swim;

  // L'objet devant lequel on se tient (au sol, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || !land.surfaces.includes(body.ground) || body.sit || body.climb || body.swim || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => Math.abs(x - u.x) <= u.half) || null;
  }

  // Les vœux : ↓ devant le panneau VŒUX, sur la berge droite, lance une pièce vers le bassin (pas depuis la
  // corniche ni le rocher : ↓ y fait sauter dans l'eau). Elle fait plouf, coule en se balançant et reste
  // briller au fond un moment.
  const WISH_LINES = ["fais un vœu", "plouf, un vœu", "un vœu pour Kafkalino", "vœu noté", "garde-le secret"];
  const coins = [];
  // Un vœu coûte 1 Kafpoint (WISH_COST côté site), pris sur mon solde : la pièce part tout de suite et le
  // site débite derrière. Chez les autres, elle part avec ma touche ↓. Une pièce toutes les 6 s au plus.
  const WISH_COST = 1;
  const WISH_GAP = 6;
  const wishedAt = new Map();
  function wish(person, t) {
    if (t - (wishedAt.get(person.id) ?? -99) < WISH_GAP) return;
    if (person.isMe) {
      const hud = window.WorldHud;
      const why = !hud?.state.ready ? "Konnecte-toi pour faire un vœu." : hud.state.balance < WISH_COST ? "Il te faut 1 Kafpoint pour faire un vœu." : "";
      if (why) return note(`wish-${person.id}`, person.body.x, person.body.y - 122, why, t, { dur: 2.8 });
      hud.setBalance(hud.state.balance - WISH_COST);
      payWish();
    }
    wishedAt.set(person.id, t);
    toss(person, t);
  }
  async function payWish() {
    try {
      const response = await fetch("/api/monde", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "wish" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Le vœu n'est pas passé. Réessaie.");
      window.WorldHud.setBalance(data.balance);
    } catch (error) {
      // Pas payé : le vrai solde revient, et je le lis au-dessus de ma tête.
      window.WorldHud.load();
      const me = lastCrowd.find((p) => p.isMe);
      if (me) note(`wish-${me.id}`, me.body.x, me.body.y - 122, error.message, lastT, { dur: 3 });
    }
  }
  function toss(person, t) {
    const body = person.body;
    const [x, y] = [body.x / K - 8, body.y / K - 50];
    // Elle retombe dans le bassin d'où qu'on la lance : le temps de sa chute fixe sa vitesse.
    const fall = (230 + Math.sqrt(230 * 230 + 1400 * (WATER.y / K - y))) / 700;
    const aim = 1130 + luck(person, t, 28) * 90;
    coins.push({ x, y, vx: (aim - x) / fall, vy: -230, at: t, state: "air", spin: 0 });
    if (coins.length > 14) coins.shift();
    // Chez moi, la bulle rappelle ce que ça m'a coûté.
    const line = pick(WISH_LINES, person, t, 29);
    note(`wish-${person.id}`, body.x, body.y - 122, person.isMe ? `${line} · −${WISH_COST} Kafpoint` : line, t, { dur: 2.4 });
    kick("wish", t);
    sfx("coin", body.x / K, body.y / K, 0.5);
  }
  function drawCoins(c, t, dt) {
    for (let i = coins.length - 1; i >= 0; i -= 1) {
      const k = coins[i];
      if (t < k.at) continue;
      if (k.state === "air") {
        k.vy += 700 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.spin += dt * 14;
        if (k.y >= WATER.y / K && k.x > 580 && k.x < 1260) {
          k.state = "sink";
          k.y = WATER.y / K;
          k.floor = floorBelow(k.x, k.y + 6, t).y - 4;
          sfx("plop", k.x, k.y, 0.5);
          burst("spark", k.x, k.y, 4, t, { spread: 50, up: 40 });
          burst("bubble", k.x, k.y + 10, 3, t, { spread: 10, up: 10, area: 8 });
          if (window.WorldMaps.desktop) {
            const swimmers = lastCrowd.filter((p) => p.body.swim && Math.hypot(p.body.x / K - k.x, p.body.y / K - k.y) < 115);
            if (swimmers.length > 1) {
              burst("bubble", k.x, k.y + 12, 8, t, { spread: 34, up: 42, area: 16 });
              note("wish-fish-party", P(k.x), P(k.y - 26), "Le banc valide le vœu !", t, { color: "#267d9b", dur: 2.2 });
            }
          }
        } else if (k.y > 941) {
          coins.splice(i, 1);
          continue;
        }
      } else if (k.state === "sink") {
        k.y += 34 * dt;
        k.x += Math.sin((t - k.at) * 3) * 8 * dt;
        k.spin += dt * 3;
        if (k.y >= k.floor) {
          k.y = k.floor;
          k.state = "rest";
          k.rest = t;
        }
      } else if (t - k.rest > 90) {
        coins.splice(i, 1);
        continue;
      }
      c.save();
      c.globalAlpha = k.state === "air" ? 1 : 0.8;
      c.translate(k.x, k.y);
      c.scale(Math.max(0.15, Math.abs(Math.cos(k.spin))), 1);
      Art.kafCoin(c, 0, 0, 7);
      c.restore();
      if (k.state === "rest" && (t - k.rest + i * 0.7) % 3 < 0.35) sparkle(c, k.x + 3, k.y - 3, 5);
    }
  }

  // Le panneau VŒUX : une flèche de bois plantée sur la berge, tournée vers le bassin, une pièce dessus. Il
  // fait boing à chaque pièce lancée.
  function wishSign(c, t) {
    const age = t - (kicks.get("wish") ?? -99);
    const wobble = age >= 0 && age < 1.3 ? Math.sin(age * 20) * Math.exp(-age * 3.6) * 0.12 : 0;
    c.save();
    c.translate(WISH.post, WISH.y);
    c.rotate(wobble);
    c.scale(1.2, 1.2);
    c.lineJoin = "round";
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.beginPath();
    c.rect(-2.6, -36, 5.2, 38);
    c.fillStyle = "#9a5a2a";
    c.fill();
    c.stroke();
    const board = () => {
      c.beginPath();
      c.moveTo(-36, -46);
      c.lineTo(-25, -58);
      c.lineTo(27, -58);
      c.lineTo(27, -34);
      c.lineTo(-25, -34);
      c.closePath();
    };
    board();
    c.fillStyle = "#d58c45";
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "rgba(255, 230, 170, .35)";
    c.fillRect(-36, -58, 64, 6);
    c.strokeStyle = "rgba(120, 60, 20, .35)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-20, -40);
    c.lineTo(22, -40);
    c.moveTo(-14, -52);
    c.lineTo(10, -52);
    c.stroke();
    c.restore();
    board();
    c.lineWidth = 2.4;
    c.stroke();
    Art.kafCoin(c, -18, -46, 6);
    Ink.signText(c, "VŒUX", 6, -46, { size: 13, color: "#fff4e0", seed: 65, line: 3.4 });
    c.restore();
  }

  // Les bulles des algues : une de temps en temps (même horloge pour tout le monde), une gerbe quand on nage
  // à travers.
  const weedSeen = SEAWEED.map(() => -1);
  const weedStir = SEAWEED.map(() => -99);
  function seaweed(t, crowd) {
    SEAWEED.forEach(([x, y], i) => {
      const n = Math.floor(t * 0.3 + i * 0.37);
      if (n !== weedSeen[i]) {
        if (weedSeen[i] >= 0) burst("bubble", x, y, 1, t, { spread: 8, up: 12, area: 10 });
        weedSeen[i] = n;
      }
      if (t - weedStir[i] < 0.6) return;
      if (crowd.some((p) => p.body.swim && Math.abs(p.body.x / K - x) < 40 && p.body.y / K > WATER.y / K + 10)) {
        weedStir[i] = t;
        burst("bubble", x, y - 10, 4, t, { spread: 16, up: 18, area: 16 });
        burst("leaf", x, y - 20, 1, t, { spread: 30, up: 10 });
      }
    });
  }

  // La paroi de la falaise, le long de la liane : qui lâche prise ou saute du côté du mur se retrouverait dans
  // la roche, sous le sol (et tomberait dans le vide), ou collé à la paroi. Il retombe au pied de la falaise.
  function groundAt(x) {
    const s = land.surfaces.find((q) => x >= q.x1 && x <= q.x2);
    return s ? s.y1 + ((s.y2 - s.y1) * (x - s.x1)) / (s.x2 - s.x1) : Infinity;
  }
  function outOfCliff(body) {
    if (body.climb || body.swim || body.x < P(100) || body.x > P(159) || body.y > P(580)) return;
    const inside = !body.ground && body.y > groundAt(body.x) + 10;
    const onWall = land.surfaces.includes(body.ground) && body.y > P(425);
    if (inside || onWall) Object.assign(body, { x: P(160), vx: 0, ground: null });
  }

  // Les touffes d'herbe et les buissons qu'on froisse en passant (quelques feuilles, un bruissement).
  const tuftAt = TUFTS.map(() => -99);
  function rustle(person, t) {
    const body = person.body;
    if (!body.ground || Math.abs(body.vx) < 40) return;
    const x = body.x / K;
    const y = body.y / K;
    TUFTS.forEach(([x1, x2, ty], i) => {
      if (x < x1 || x > x2 || Math.abs(y - ty) > 12 || t - tuftAt[i] < 0.35) return;
      const sound = t - tuftAt[i] > 1;
      tuftAt[i] = t;
      burst("leaf", x, ty - 16, 2, t, { spread: 60, up: 70, area: 14 });
      if (sound) sfx("flap", x, ty, 0.12);
    });
  }

  // Ce qui se passe quand on atterrit sur quelque chose (même instant chez tout le monde : body.landed).
  let counterAt = -99;
  const COUNTER_LINES = window.WorldMaps.noel(["les pieds sur le comptoir ?!", "descends de là", "on mange pas debout sur le comptoir"], ["les pieds sur le comptoir ?! à Noël ?!", "descends de là, t'es pas l'étoile du sapin", "on réveillonne pas debout sur le comptoir"]);
  const SANDY = [...land.surfaces, LIP, ...STEPS, BANK, LEDGE, ROCK, ARCH_TOP];
  function landedOn(person, ground, t) {
    const body = person.body;
    const x = body.x / K;
    const y = body.y / K;
    if (PALM1.includes(ground)) shakePalm(1, person, t);
    else if (PALM2.includes(ground)) shakePalm(2, person, t);
    else if (STOOLS.includes(ground)) {
      kick(`stool${STOOLS.indexOf(ground)}`, t);
      sfx("squeak", x, y, 0.3);
    } else if (COUNTER_TOPS.includes(ground)) {
      CUPS.forEach((_, i) => kick(`cup${i}`, t + i * 0.06));
      sfx("clink", x, y, 0.45);
      if (t - counterAt > 6) {
        counterAt = t;
        stallNote(x, pick(COUNTER_LINES, person, t, 30), t);
      }
    } else if (ground === BARREL) {
      kick("barrel", t);
      sfx("thunk", x, y, 0.5);
      burst("dust", 565, 612, 5, t, { spread: 70, up: 15, area: 40 });
    } else if (ground === SIGN_TOP) {
      signAt = t;
      garlandAt = t;
      LAMPS.forEach((_, i) => kick(`lamp${i}`, t + i * 0.1));
      sfx("clong", x, y, 0.3);
    } else if (ground === ROOF) {
      garlandAt = t;
      burst("sand", x, 472, 6, t, { spread: 50, up: 10, area: 40 });
      sfx("flap", x, y, 0.25);
    } else if (ground === ARCH_TOP) {
      bulbNudge = t;
      burst("leaf", x, y - 12, 4, t, { spread: 80, up: 80, area: 30 });
    }
    // Un atterrissage un peu fort sur le sable ou la pierre soulève un nuage.
    if (SANDY.includes(ground) && (body.landSpeed || 0) > 260) burst("dust", x, y - 2, 4, t, { spread: 80, up: 12, area: 16 });
  }

  const palmPartners = [null, null];
  const palmPairAt = [-99, -99];
  function shakePalm(palm, person, t) {
    shake(palm, person, t);
    if (!window.WorldMaps.desktop) return;
    const prior = palmPartners[palm - 1];
    if (prior && prior.id !== person.id && t - prior.at < 1.8 && t - palmPairAt[palm - 1] > 5) {
      palmPairAt[palm - 1] = t;
      const cluster = DATES.find((date) => date.palm === palm);
      burst("leaf", cluster.x, cluster.y, 10, t, { spread: 100, up: 90, area: 45 });
      note(`palm-duo-${palm}`, P(cluster.x), P(cluster.y - 28), "Récolte à deux : ça tombe !", t, { color: "#8a5a25", dur: 2.5 });
    }
    palmPartners[palm - 1] = { id: person.id, at: t };
  }

  // Le coquillage et l'étoile de mer, dans le sable sous la terrasse : ils font boing quand on passe au-dessus.
  let shellAt = -99;
  let starAt = -99;
  function stir(person, t) {
    const body = person.body;
    if (!body.ground || Math.abs(body.vx) < 40 || Math.abs(body.y / K - 618) > 6) return;
    const x = body.x / K;
    if (Math.abs(x - SHELL.x) < 20 && t - shellAt > 1.2) {
      shellAt = t;
      kick("shell", t);
      burst("spark", SHELL.x, 694, 2, t, { spread: 40, up: 30 });
      sfx("pop", SHELL.x, 700, 0.2);
    }
    if (Math.abs(x - STAR.x) < 20 && t - starAt > 1.2) {
      starAt = t;
      kick("star", t);
      burst("spark", STAR.x, 700, 2, t, { spread: 40, up: 30 });
      sfx("squeak", STAR.x, 708, 0.2);
    }
  }

  const seen = new WeakMap();
  let leafAt = -99;
  function uses(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const order = person.drink?.serve || 0;
      const was = seen.get(person) || { down: true, landed: body.landed, bounced: body.bounced, sit: body.sit, sliding: body.sliding, order };
      const down = Boolean(body.k & KEY.down);
      if (down && !was.down) {
        if (atCounter(body)) readMenu(t);
        else useAt(person)?.use(person, t);
      }
      // Une commande vient d'être servie (le moteur pose drink.serve) : l'échoppe s'active.
      if (order && order !== was.order) served(person, person.drink.i, t);
      if (body.landed !== was.landed && body.ground) landedOn(person, body.ground, t);
      // Le petit auvent (le seul trampoline ici) s'enfonce et remonte à chaque rebond.
      if (body.bounced !== was.bounced) {
        kick("awning", t);
        burst("sand", body.x / K, 482, 5, t, { spread: 50, up: 10, area: 50 });
      }
      // Le toboggan : whoosh au départ, puis une gerbe de sable derrière soi.
      if (body.sliding && !was.sliding) sfx("whoosh", body.x / K, body.y / K, 0.55);
      if (body.sliding && Math.random() < 0.6) burst("sand", body.x / K - 6, body.y / K - 2, 1, t, { spread: 50, up: 120, vx: -Math.sign(body.vx || 1) * 60 });
      // La liane se balance sous qui grimpe, et perd une feuille quand il bouge.
      if (body.climb) {
        vineAt = t;
        if (Math.abs(body.vy) > 20 && t - leafAt > 0.35) {
          leafAt = t;
          burst("leaf", vineX(body.y / K - 30, t), body.y / K - 30, 1, t, { spread: 40, up: 20 });
        }
      }
      outOfCliff(body);
      rustle(person, t);
      stir(person, t);
      seen.set(person, { down, landed: body.landed, bounced: body.bounced, sit: body.sit, sliding: body.sliding, order });
    }
    seaweed(t, crowd);
  }

  // La petite flèche au-dessus de ma tête : ↓ devant un objet, ↑ au pied de la liane (celle du comptoir, c'est
  // le moteur qui la montre, comme au KafBar).
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me) return;
    const body = me.body;
    const spot = useAt(me);
    const climb = !spot && !body.climb && body.ground && land.surfaces.includes(body.ground) && body.x >= VINE.x1 && body.x <= VINE.x2 && body.y > VINE.y1 + 40;
    if (!spot && !climb) return;
    const x = spot?.hint ? P(spot.hint[0]) : spot ? clamp(body.x, P(spot.x - spot.half), P(spot.x + spot.half)) : body.x;
    const y = (spot?.hint ? P(spot.hint[1]) : spot?.hintY ? P(spot.hintY) : body.y - 92) + Math.sin(t * 6) * 4;
    const up = climb ? -1 : 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = climb ? "rgba(140, 230, 110, .95)" : "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1a1030";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 6 * up);
    ctx.lineTo(x, y + 5 * up);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y + 6 * up);
    ctx.lineTo(x + 5, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // Le vent du désert, de temps en temps (chacun l'entend à son rythme).
  let windAt = 4;
  function wind(t) {
    if (t < windAt) return;
    windAt = t + 10 + Math.random() * 10;
    window.WorldSound?.play("whoosh", { vol: 0.1 });
  }

  let lastT = 0;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    uses(t, crowd);
    runLater(t);
    wind(t);
    onImage(ctx, (c) => {
      arrows(c, t);
      wishSign(c, t);
      vine(c, t);
      boing(c, picked?.shell, "shell", t, 0.3);
      boing(c, picked?.star, "star", t, 0.35);
      slate(c, t);
      inside(c, t);
      doner(c, t);
      eyes(c, t);
      boing(c, picked?.barrel, "barrel", t, 0.16);
      STOOL_ART.forEach((_, i) => boing(c, picked?.stools[i], `stool${i}`, t, 0.2));
      boing(c, picked?.awning, "awning", t, 0.3);
      lamps(c, t);
      shopSign(c, t);
      garland(c, t, false);
      loveBulb(c, t, bulbLit(t));
      ripples(c, t, 0.35);
      fishes(c, t, dt, crowd);
      drawCoins(c, t, dt);
      drawDates(c, t, dt);
    });
  }

  // Dans l'échoppe : les sauces et les gobelets (quand ils font boing), les taches de sauce sur le comptoir.
  function inside(c, t, art = true) {
    SAUCES.forEach((_, i) => boing(c, picked?.sauces[i], `sauce${i}`, t, 0.3, { art }));
    CUPS.forEach((_, i) => boing(c, picked?.cups[i], `cup${i}`, t, 0.25, { art }));
    drawSplots(c, t);
  }

  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    underwater(ctx, crowd);
    // L'eau du bassin qui ondule : la ligne de surface et ses reflets bougent par-dessus ceux de l'image,
    // avec les ronds autour de ceux qui nagent et les éclaboussures.
    Props.water(ctx, t, dt, crowd, WATER, BED, { colors: [CLEAR, CLEAR], line: "rgba(235, 252, 255, .8)", glints: 5 });
    onImage(ctx, (c) => drawBits(c, t, dt));
    // La nuit, c'est light qui dessine les bulles et la flèche, par-dessus le voile.
    if (nightOn < 0.01) {
      drawNotes(ctx, t);
      useHint(ctx, t, crowd);
    }
  }

  // ---------- La nuit : l'échoppe allumée, le bassin qui luit ----------

  function glow(c, x, y, r, alpha, [red, green, blue]) {
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${alpha})`);
    g.addColorStop(0.35, `rgba(${red}, ${green}, ${blue}, ${alpha * 0.4})`);
    g.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const WARM_LIGHT = [255, 200, 110];
  const GOLD_LIGHT = [255, 210, 120];
  const FIRE_LIGHT = [255, 130, 50];
  const PINK_LIGHT = [255, 100, 205];
  const TEAL_LIGHT = [90, 230, 240];
  const flicker = (t, i) => (0.9 + 0.1 * Math.sin(t * 19 + i * 2.1)) * ((t * 0.37 + i * 0.29) % 1 < 0.025 ? 0.5 : 1);

  // Le champ de lumière (voir kafville.js) : posé en « color-dodge » après le voile, il rend ses couleurs au
  // décor là où c'est éclairé. [x, y, rayon, couleur, force, étirement vertical], en coordonnées de l'image.
  const MOON = [50, 56, 84];
  const NIGHT_LIGHTS = [
    [428, 520, 170, WARM_LIGHT, 0.36, 0.9],     // l'intérieur de l'échoppe
    [420, 610, 210, WARM_LIGHT, 0.24, 0.5],     // la terrasse et les tabourets
    [428, 390, 120, GOLD_LIGHT, 0.26, 0.7],     // l'enseigne et ses deux lampes
    [424, 515, 60, FIRE_LIGHT, 0.3, 1.2],       // la broche
    [543, 508, 60, PINK_LIGHT, 0.22, 1],        // la petite vitre
    [905, 745, 330, TEAL_LIGHT, 0.26, 0.42],    // le bassin
    [BULB.x, BULB.y + 27, 120, PINK_LIGHT, 0.3, 1.2],
  ];
  let lightField = null;
  function buildLightField(image) {
    const field = document.createElement("canvas");
    field.width = W;
    field.height = Maps.H;
    const g = field.getContext("2d");
    g.fillStyle = `rgb(${MOON.join(", ")})`;
    g.fillRect(0, 0, W, Maps.H);
    g.scale(K, K);
    g.globalCompositeOperation = "lighter";
    for (const [x, y, r, [red, green, blue], force, stretch] of NIGHT_LIGHTS) {
      g.save();
      g.translate(x, y);
      g.scale(1, stretch);
      const pool = g.createRadialGradient(0, 0, 0, 0, 0, r);
      pool.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${force})`);
      pool.addColorStop(0.45, `rgba(${red}, ${green}, ${blue}, ${force * 0.55})`);
      pool.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
      g.fillStyle = pool;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
    // Seulement sur le décor : le ciel garde sa nuit.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(image, 0, 0, W, Maps.H);
    return field;
  }

  // Les lucioles de la nuit, autour des palmiers et du bassin.
  const FIREFLIES = Array.from({ length: 10 }, (_, i) => {
    const random = seeded(700 + i);
    return { x: 640 + random() * 640, y: 420 + random() * 220, phase: random() * TAU };
  });
  // Les lucioles (faune.js) : leur ventre s'allume et s'éteint, un halo autour.
  function fireflies(c, t, on) {
    for (const f of FIREFLIES) {
      const x = f.x + Math.sin(t * 0.35 + f.phase) * 40 + Math.sin(t * 1.3 + f.phase * 2) * 8;
      const y = f.y + Math.cos(t * 0.42 + f.phase * 1.7) * 26;
      const blink = Math.max(0, Math.sin(t * 1.8 + f.phase * 3));
      if (blink < 0.05) continue;
      c.save();
      c.globalCompositeOperation = "lighter";
      glow(c, x, y, 10, 0.4 * blink * on, [210, 255, 120]);
      c.restore();
      c.save();
      c.globalAlpha *= on;
      window.Faune.firefly(c, x, y, { t, size: 0.8, glow: blink, seed: f.phase });
      c.restore();
    }
  }

  // Peint après le voile de la nuit : le champ de lumière, des halos autour des sources, puis les sources
  // elles-mêmes, nettes (l'intérieur de l'échoppe, la vitre, la broche, l'enseigne, la guirlande, l'ampoule,
  // l'eau). Tout s'allume au crépuscule.
  let nightOn = 0;
  function light(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
    nightOn = on;
    if (on < 0.01) return;
    const image = place();
    if (image && !lightField) lightField = buildLightField(image);
    if (lightField) {
      ctx.save();
      ctx.globalCompositeOperation = "color-dodge";
      ctx.globalAlpha = on;
      ctx.drawImage(lightField, 0, 0, W, Maps.H);
      ctx.restore();
    }
    onImage(ctx, (c) => {
      // L'eau du bassin luit doucement, ses reflets bougent encore.
      if (picked?.mask) {
        c.save();
        c.globalCompositeOperation = "screen";
        c.globalAlpha = 0.22 * on;
        c.drawImage(picked.mask, POOL.x, POOL.y, POOL.w, POOL.h);
        c.restore();
      }
      ripples(c, t, 0.35 * on);
      c.globalCompositeOperation = "screen";
      glow(c, 424, 515, 42, 0.32 * on, FIRE_LIGHT);
      glow(c, 350, 356, 18, 0.6 * on * flicker(t, 1), GOLD_LIGHT);
      glow(c, 507, 356, 18, 0.6 * on * flicker(t, 2), GOLD_LIGHT);
      glow(c, 543, 508, 26, 0.3 * on, PINK_LIGHT);
      const flash = 1 + 1.2 * Math.exp(-Math.max(0, t - bulbAt) * 2);
      const [bx, by] = bulbCenter(t);
      glow(c, bx, by, 40 * Math.min(1.5, flash), Math.min(0.9, 0.45 * flicker(t, 3) * on * flash), PINK_LIGHT);
      c.globalCompositeOperation = "source-over";
      // L'intérieur de l'échoppe éclairé : on repeint le fond (bouteilles, ardoise) un peu plus clair.
      if (image) {
        const s = pixels(image);
        c.globalAlpha = 0.5 * on;
        c.drawImage(image, 318 * s, 480 * s, 226 * s, 74 * s, 318, 480, 226, 74);
        c.globalAlpha = 0.75 * on;
        c.drawImage(image, 340 * s, 364 * s, 180 * s, 50 * s, 340, 364, 180, 50);
      }
      // Ce qui bouge dans l'échoppe, repeint avec elle (sinon l'image d'origine passerait par-dessus).
      c.globalAlpha = 0.5 * on;
      slate(c, t, { text: false });
      inside(c, t);
      c.globalAlpha = on;
      drawPicked(c, picked?.window);
      eyes(c, t);
      c.globalAlpha = on * 0.85;
      doner(c, t);
      c.globalAlpha = on;
      lamps(c, t, false);
      shopSign(c, t);
      c.globalAlpha = on * 0.8;
      slate(c, t, { art: false });
      c.globalAlpha = on * 0.9;
      arrows(c, t, false);
      c.globalAlpha = on;
      garland(c, t, true);
      loveBulb(c, t, true);
      c.globalAlpha = on * 0.9;
      wishSign(c, t);
      c.globalAlpha = on;
      // Les pièces des vœux brillent au fond du bassin.
      c.globalCompositeOperation = "screen";
      for (const k of coins) if (k.state === "rest") glow(c, k.x, k.y, 9, 0.5 * on * (0.7 + 0.3 * Math.sin(t * 3 + k.x)), GOLD_LIGHT);
      c.globalCompositeOperation = "source-over";
      fireflies(c, t, on);
    });
    // Les bulles et la flèche passent au-dessus du voile de la nuit.
    drawNotes(ctx, t);
    useHint(ctx, t, lastCrowd);
  }

  Maps.define({
    id: "oasis",
    name: "L'Oasis",
    art: { place: "/assets/monde/oasis/place.webp?v=1" },
    spawn: { x: P(548), y: gy(P(548)) - 2 },
    surfaces,
    climbs,
    waters: [WATER],
    bar: BAR,
    sky: SKY,
    exits: [
      // Retour sur le haut de la falaise de la Plage, au bord droit.
      { side: "left", to: "plage", spawn: { x: 1240, y: 390, d: -1 } },
      // La suite de la grande rue : le Grand Erg, sur le sable de son bord gauche.
      { side: "right", to: "erg", spawn: { x: 36, y: 526, d: 1 } },
    ],
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    animateLight: light,
  });
})();
