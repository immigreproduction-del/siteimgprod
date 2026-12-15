/* L'Accueil (son id reste « kafville ») — la carte d'accueil, au pays de Kafkalino. Le décor est une illustration
   (assets/monde/kafville/place.webp) dont le ciel est découpé : le vrai ciel de jour et de nuit passe
   derrière, avec ses nuages et la montgolfière Kafky. Tout ce qui bouge ou s'écrit est posé par-dessus :
   les lettres KAFKALINO plantées sur la colline lilas, le décibelmètre (il mesure le bruit qu'on fait
   autour de lui) et, en dessous, la roue du kaf'rageux, qui n'a rien à voir avec lui, les panneaux
   keur keur / ouin ouin de l'îlot du vote du jour (branchés sur le vrai vote du site) et sa pièce qui tourne, la
   mare vivante (le cochon-bouée et les nénuphars, détachés de l'image, flottent et réagissent), la balançoire sous l'arbre en fleurs, la façade de la Kafboîte (enseigne au néon,
   « ♥ !love », affiche de la fête), le panneau du live, les ampoules du Love pendues aux lampadaires,
   Pepe, la grenouille, l'oiseau sur la couronne et le ver de terre.
   La nuit, ce sont les vraies vitres de l'image qui s'allument (découpées par couleur), plus les néons,
   les ampoules et les écrans : des lumières nettes, pas de brouillard.
   Portes : la grande porte du château mène à l'Appartakaf (l'appartement de Kafkalino), celle du
   bâtiment de droite à la Kafboîte, la grille au sol devant le cachot aux Oubliettes du Bon Roi (↓ devant).
   Chemins : échelle → remparts → trône / haut du donjon ; sol → décibelmètre → îlot → socle → pièce ;
   mare → bouée Kafky → îlot ; tronc → branches → passerelle du panneau ; auvent de la Kafboîte → toit → échelle.
   Le pommier pousse pour de vrai sur la butte de terre retournée (planté le 25 octobre 2026, adulte en dix jours
   et demi, un cap par jour), entre le tableau et le décibelmètre. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { WOOD, near, sparkle, butterfly } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, stroke, spline, terrain, circlesPath, seeded, lerp } = Ink;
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
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const place = () => Maps.kafville?.img?.place || null;
  // Le fichier est agrandi (×2, contours encrés) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Le sol : le chemin qui descend de la grande porte, le champ, la mare (son fond), la remontée vers
  // l'arbre et la Kafboîte.
  const GROUND = [[-50, 592], [0, 592], [50, 595], [100, 594], [150, 589], [200, 582], [240, 579], [280, 588], [320, 606], [360, 630], [400, 651], [450, 660], [500, 664], [550, 667], [600, 671], [650, 676], [680, 690], [700, 706], [722, 720], [742, 728], [756, 740], [766, 760], [776, 795], [788, 835], [802, 862], [830, 874], [900, 878], [980, 877], [1040, 870], [1062, 860], [1080, 845], [1095, 815], [1108, 785], [1118, 760], [1128, 735], [1140, 716], [1160, 707], [1200, 700], [1250, 692], [1300, 686], [1350, 681], [1400, 678], [1450, 676], [1520, 676], [1570, 679], [1620, 684], [1672, 688], [1720, 688]];
  const land = terrain(GROUND.map(([x, y]) => [P(x), P(y)]));
  const gy = land.heightAt;

  const WATER = { x1: P(700), x2: P(1135), y: P(760), bottom: P(885) };
  const THRONE = { x1: 222, x2: 262, y: 350, back: [241, 322] };
  const GATE = { x: 242, w: 80, y: 580 };
  const METER = { x1: 588, x2: 728, top: 497 };
  const SCREEN = { x1: 600, x2: 717.5, y1: 510, y2: 565 };
  const WHEEL = { x: 657.5, y: 630, r: 40, tip: 572 };
  const COIN = { x: 875, y: 368, r: 24 };
  const PIG = { x1: 928, x2: 1036, y: 750, cx: 982, cy: 765 };
  // La Kafboîte : sa porte, l'enseigne sur le bandeau crème, le néon « ♥ !love » planté sur le toit,
  // les deux hublots de la porte et le cadre à droite où l'on colle l'affiche de la fête.
  const CLUB_DOOR = { x: 1490, w: 76, y: 676 };
  const MARQUEE = { x1: 1445, x2: 1555, y1: 513, y2: 540 };
  const LOVE_SIGN = [1500, 468];
  const PORTHOLES = [[1470, 617], [1509, 617]];
  const POSTER = [[1539, 603], [1571, 603], [1571, 649], [1539, 649]];
  // Le panneau du live, agrandi : on repeint celui de l'illustration (découpé dans l'image, la même
  // finesse) 1,45 fois plus grand, sur ses poteaux, poussé un peu à gauche pour tenir dans l'image. BOARD_CUT : le panneau, ses
  // poteaux du haut et ses lianes, sans ce qui est dessous ; SCREEN_QUAD : l'écran sombre (coins relevés).
  const BIG = { x: 1575, y: 287, k: 1.45 };
  const big = ([x, y]) => [BIG.x + (x - BIG.x) * BIG.k, BIG.y + (y - BIG.y) * BIG.k];
  const BOARD_CUT = [[1360, 112], [1642, 112], [1642, 281], [1617, 281], [1387, 292], [1360, 293]];
  const BILLBOARD = [[1403, 164], [1598, 146], [1600, 260], [1404, 272]].map(big);
  // Crochets au bout des volutes des deux lampadaires de la mare (on y pend les ampoules du Love) et le
  // pied de chaque lampadaire, où l'on se tient pour allumer la sienne.
  const HOOKS = [[780, 618], [1097, 622]];
  const LAMP_FEET = [744, 1136];

  const SWING = { x: P(1172), y: P(522), rope: P(134) };
  // L'élan monte et redescend doucement (pareil chez tous : horloge commune) ; la planche suit (swingOffset).
  const swingAngle = (t) => (0.26 + 0.08 * Math.sin(t * 0.23)) * Math.sin(t * 1.9);
  // Décalage de la planche par rapport au repos : un pendule remonte en bout de course.
  const swingOffset = (t) => {
    const a = swingAngle(t);
    return [Math.sin(a) * SWING.rope, -SWING.rope * (1 - Math.cos(a))];
  };
  const SWING_HALF = 28;

  const throneSeat = span(THRONE.x1, THRONE.x2, THRONE.y, { seat: true });
  const ISLAND = span(728, 1012, 428);                     // l'îlot du vote du jour
  // À Noël, l'îlot est coupé en deux îles (voir NOEL) : la seconde, rangée hors de la carte le reste de l'année.
  const OFF = { x1: -9999, x2: -9998 };
  const ISLAND_R = span(0, 0, 428, OFF);
  const onIsland = (ground) => ground === ISLAND || ground === ISLAND_R;
  const RAMPART = span(-30, 445, 362);
  const COIN_TOP = span(COIN.x - 15, COIN.x + 15, COIN.y - COIN.r);
  const SOCLE = span(838, 912, 392);
  const BRANCHES = [span(1032, 1235, 486), span(1305, 1440, 417)];
  const METER_TOP = span(METER.x1, METER.x2, METER.top);
  const PONTOON = span(848, 984, 700);
  const AWNING = span(1392, 1582, 551, { bounce: 980 });
  const ROOF = span(1410, 1660, 490);
  const WALKWAY = span(1345, 1720, 328);
  const SWING_SEAT = { x1: SWING.x - SWING_HALF, x2: SWING.x + SWING_HALF, y1: SWING.y + SWING.rope, y2: SWING.y + SWING.rope, seat: true, move: swingOffset };
  // ---------- La mare vivante ----------
  // Le cochon-bouée et les trois nénuphars sont détachés de l'illustration (mare-*.webp ; l'eau est refaite dessous).
  // Chacun flotte : il dérive, monte et descend, penche, sur l'horloge commune (pareil chez tous, et la surface où l'on
  // se pose suit : floatOf). Par-dessus, ce que les joueurs lui font, chez soi : qui nage contre lui le pousse, qui
  // atterrit ou rebondit dessus l'enfonce, et il revient en se balançant, avec des ronds dans l'eau.
  // box : sa place dans l'illustration ; line : sa ligne de flottaison ; drift, bob, tilt : l'ampleur de son flottement.
  const FLOATERS = [
    { art: "cochon", box: [915, 734, 1046, 797], line: 789, drift: 5, bob: 2.4, tilt: 0.04, pace: 1, reach: 74 },
    { art: "nenupharA", box: [788, 738, 858, 772], line: 765, drift: 3, bob: 1.1, tilt: 0.035, pace: 1.3, reach: 42 },
    { art: "nenupharB", box: [750, 757, 814, 789], line: 783, drift: 3.4, bob: 1.2, tilt: 0.04, pace: 1.15, reach: 40 },
    { art: "nenupharC", box: [822, 778, 884, 801], line: 795, drift: 4, bob: 1, tilt: 0.045, pace: 0.9, reach: 40 },
  ].map((f, i) => ({ ...f, i, cx: (f.box[0] + f.box[2]) / 2, cy: (f.box[1] + f.box[3]) / 2, dx: 0, vx: 0, dip: 0, vdip: 0, rings: [] }));
  const idle = (f, t) => [Math.sin(t * 0.31 * f.pace + f.i * 1.9) * f.drift, Math.sin(t * 0.9 * f.pace + f.i * 2.3) * f.bob, Math.sin(t * 0.55 * f.pace + f.i * 1.1) * f.tilt];
  // Le déplacement d'une surface posée sur un flotteur (px de la carte), pour physics.js.
  const floatOf = (i, t) => { const [x, y] = idle(FLOATERS[i], t); return [P(x), P(y)]; };

  const surfaces = [
    ...land.surfaces,
    RAMPART,                                               // chemin de ronde
    span(158, 330, 240),                                   // haut du donjon
    throneSeat,                                            // le trône du Bon Roi
    METER_TOP,                                             // sur le décibelmètre
    ISLAND,
    ISLAND_R,                                              // la seconde île (Noël)
    SOCLE,                                                 // le socle de la pièce
    COIN_TOP,                                              // sur la pièce
    span(797, 845, 758, { move: (t) => floatOf(1, t) }),   // nénuphar (il flotte : la surface suit)
    // Le ponton de la mare (on y monte en sortant de l'eau ou en sautant) ; de son bout droit, on saute sur la bouée.
    PONTOON,
    // Bouée Kafky trampoline, devant le ponton.
    span(PIG.x1, PIG.x2, PIG.y, { bounce: 1320, move: (t) => floatOf(0, t) }),
    ...BRANCHES,                                           // branche basse, branche haute
    SWING_SEAT,
    AWNING,                                                // auvent de la Kafboîte
    ROOF,                                                  // toit de la Kafboîte
    WALKWAY,                                               // passerelle du panneau
  ];

  const climbs = [
    { x1: P(50), x2: P(96), y1: P(360), y2: P(596) },      // échelle du château
    { x1: P(1248), x2: P(1300), y1: P(484), y2: P(692) },  // tronc de l'arbre en fleurs
    { x1: P(1590), x2: P(1628), y1: P(326), y2: P(684) },  // échelle de la Kafboîte au panneau
  ];

  // ---------- Petits outils ----------

  // Un dessin flouté de lumière (shadowBlur) : peint une fois sur un calque, à deux fois sa taille, puis
  // recopié à chaque image. Le flou recalculé à chaque image coûtait cher, surtout dans Firefox.
  // [x, y, w, h] : ce qu'occupe le dessin, dans les coordonnées où il est peint.
  const bakes = new Map();
  function baked(c, key, [x, y, w, h], draw) {
    let layer = bakes.get(key);
    if (!layer) {
      const pad = 14;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil((w + pad * 2) * 2);
      canvas.height = Math.ceil((h + pad * 2) * 2);
      const g = canvas.getContext("2d");
      // Le flou se compte en pixels du calque : deux fois plus, pour le même rendu une fois réduit.
      const blur = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "shadowBlur");
      Object.defineProperty(g, "shadowBlur", { get: () => blur.get.call(g) / 2, set: (value) => blur.set.call(g, value * 2) });
      g.scale(2, 2);
      g.translate(pad - x, pad - y);
      draw(g);
      layer = { canvas, pad };
      bakes.set(key, layer);
    }
    c.drawImage(layer.canvas, x - layer.pad, y - layer.pad, w + layer.pad * 2, h + layer.pad * 2);
  }
  const fontReady = () => document.fonts?.check?.(`800 15px ${SIGN}`) !== false;

  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }

  function centered(c, font, color) {
    c.font = font;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
  }

  // Points répartis le long d'un contour fermé (ampoules autour d'un cadre).
  function around(points, count) {
    const edges = points.map((p, i) => [p, points[(i + 1) % points.length]]);
    const lengths = edges.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    const out = [];
    for (let i = 0; i < count; i += 1) {
      let d = (i / count) * total;
      let k = 0;
      while (k < lengths.length - 1 && d > lengths[k]) d -= lengths[k++];
      const [a, b] = edges[k];
      out.push([lerp(a[0], b[0], d / lengths[k]), lerp(a[1], b[1], d / lengths[k])]);
    }
    return out;
  }
  const BILLBOARD_FRAME = [[1395, 155], [1608, 137], [1609, 270], [1396, 282]].map(big);
  const BILLBOARD_BULBS = around(BILLBOARD_FRAME, 30);
  const marqueeFrame = () => [[MARQUEE.x1, MARQUEE.y1], [MARQUEE.x2, MARQUEE.y1], [MARQUEE.x2, MARQUEE.y2], [MARQUEE.x1, MARQUEE.y2]];
  const MARQUEE_BULBS = around(marqueeFrame(), 30);

  // ---------- Les lettres KAFKALINO, plantées sur la colline lilas, sous l'îlot ----------

  // Petite police pixel (5 × 7), comme le logo rose de Kafkalino.
  const GLYPHS = {
    K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  };
  const PX = 3.8;
  const HALF = PX * 2.5;
  // Crête de la colline lilas (relevée sur l'image) : les lettres suivent la pente, juste en dessous,
  // entre l'arbre vert de gauche et le lampadaire de droite.
  const RIDGE = [[790, 580], [805, 572], [830, 563], [860, 555], [885, 549], [910, 545], [935, 544], [960, 544], [985, 545], [1010, 547], [1035, 551], [1060, 557], [1080, 563], [1100, 570], [1120, 578]];
  const ridgeAt = (x) => {
    for (let i = 1; i < RIDGE.length; i += 1) if (RIDGE[i][0] >= x) return lerp(RIDGE[i - 1][1], RIDGE[i][1], (x - RIDGE[i - 1][0]) / (RIDGE[i][0] - RIDGE[i - 1][0]));
    return RIDGE[RIDGE.length - 1][1];
  };
  const LETTERS = [..."KAFKALINO"].map((char, i) => {
    const x = 885 + i * 22.8;
    return { char, x, base: ridgeAt(x + HALF) + 30 + [0, 1, -1, 1, 0, 1, -1, 1, 0][i], tilt: [-0.04, 0.03, -0.02, 0.05, -0.03, 0.02, 0.04, -0.03, 0.02][i] };
  });
  // La zone de l'image où sont les lettres.
  const HILL = { x: 880, y: 530, w: 230, h: 80 };

  function pixelLetters(c, { fill, edge, shine, posts }) {
    for (const letter of LETTERS) {
      const rows = GLYPHS[letter.char];
      c.save();
      c.translate(letter.x + HALF, letter.base);
      c.rotate(letter.tilt);
      if (posts) {
        // Les pieds de l'échafaudage, plantés dans la colline.
        c.strokeStyle = "rgba(70, 40, 100, .5)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(-6, -4);
        c.lineTo(-7, 7);
        c.moveTo(6, -4);
        c.lineTo(7, 7);
        c.stroke();
      }
      c.translate(-HALF, -rows.length * PX);
      if (edge) {
        c.fillStyle = edge;
        rows.forEach((row, r) => [...row].forEach((on, k) => on === "1" && c.fillRect(k * PX - 1.2, r * PX - 1.2, PX + 2.4, PX + 2.4)));
      }
      c.fillStyle = fill;
      rows.forEach((row, r) => [...row].forEach((on, k) => on === "1" && c.fillRect(k * PX, r * PX, PX, PX)));
      if (shine) {
        c.fillStyle = shine;
        rows.forEach((row, r) => [...row].forEach((on, k) => on === "1" && c.fillRect(k * PX, r * PX, PX * 0.45, PX * 0.45)));
      }
      c.restore();
    }
  }

  // Les lettres, découpées selon l'image : elles ne restent que sur la colline lilas (et le ciel juste
  // au-dessus) ; l'îlot, les arbres et les buissons de devant les cachent. Calculé une fois, image chargée.
  let hillLetters = null;
  function buildLetters(image) {
    const { x, y, w, h } = HILL;
    let mask = null;
    try {
      const probe = document.createElement("canvas");
      probe.width = w;
      probe.height = h;
      const pc = probe.getContext("2d", { willReadFrequently: true });
      const s = pixels(image);
      pc.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, w, h);
      const data = pc.getImageData(0, 0, w, h);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
        const keep = a < 110 || (r > 160 && r < 218 && g > 125 && g < 188 && b > 185 && b < 235 && b > g + 28);
        px[i] = 0;
        px[i + 1] = 0;
        px[i + 2] = 0;
        px[i + 3] = keep ? 255 : 0;
      }
      pc.putImageData(data, 0, 0);
      mask = probe;
    } catch {
      mask = null;
    }
    const cut = (style) => {
      const canvas = document.createElement("canvas");
      canvas.width = w * 2;
      canvas.height = h * 2;
      const g = canvas.getContext("2d");
      g.scale(2, 2);
      g.translate(-x, -y);
      pixelLetters(g, style);
      if (mask) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "destination-in";
        g.drawImage(mask, 0, 0, canvas.width, canvas.height);
      }
      return canvas;
    };
    return {
      day: cut({ fill: "#ff5fb4", edge: "#9c2a6c", shine: "rgba(255, 225, 242, .9)", posts: true }),
      neon: cut({ fill: "#ffd6ef", edge: "#ff4fb8" }),
    };
  }

  // ---------- Les vitres de l'image, à rallumer la nuit ----------

  // Pixels d'une zone de l'image gardés selon leur couleur (le reste devient transparent), recolorés au
  // besoin : la vitre ou le hublot à sa forme exacte, à la finesse du fichier. null si l'image ne se lit pas.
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

  // Vitres jaunes des trois fenêtres du château, hublots bleus de la porte de la Kafboîte (repeints en
  // rose : la boîte est allumée derrière), fond violet de l'arche de l'Appartakaf.
  const YELLOW_GLASS = (r, g, b) => r > 200 && g > 150 && b < 150 && r - b > 80;
  const BLUE_GLASS = (r, g, b) => b > 170 && g > 150 && r < 190;
  const ARCH_DARK = (r, g, b) => g < 56 && r < 190 && b > 38;
  const CASTLE_WINDOWS = [[78, 265, 30, 50], [383, 293, 34, 44], [375, 443, 32, 52]];
  const ARCH = [197, 452, 92, 116];
  let glass = null;
  function buildGlass(image) {
    const pink = (r, g, b) => {
      const l = (r + g + b) / 3;
      return [255, 70 + l * 0.42, 180 + l * 0.25];
    };
    return {
      windows: CASTLE_WINDOWS.map((box) => pickPixels(image, box, YELLOW_GLASS, (r, g, b) => [255, Math.min(255, g + 28), Math.min(200, b + 70)])).filter(Boolean),
      portholes: PORTHOLES.map(([x, y]) => pickPixels(image, [x - 11, y - 10, 22, 20], BLUE_GLASS, pink)).filter(Boolean),
      arch: archLight(image),
    };
  }

  // Le fond de l'arche, éclairé de l'intérieur : chaud en bas (la lumière vient du couloir), presque
  // rien en haut, bords adoucis.
  function archLight(image) {
    const piece = pickPixels(image, ARCH, ARCH_DARK, () => [255, 186, 112]);
    if (!piece) return null;
    const { width, height } = piece.canvas;
    const g = piece.canvas.getContext("2d");
    const fade = g.createLinearGradient(0, 0, 0, height);
    fade.addColorStop(0, "rgba(0, 0, 0, .05)");
    fade.addColorStop(0.45, "rgba(0, 0, 0, .4)");
    fade.addColorStop(1, "rgba(0, 0, 0, 1)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = fade;
    g.fillRect(0, 0, width, height);
    const soft = document.createElement("canvas");
    soft.width = width;
    soft.height = height;
    const s = soft.getContext("2d");
    s.filter = `blur(${(1.2 * width) / piece.w}px)`;
    s.drawImage(piece.canvas, 0, 0);
    return { ...piece, canvas: soft };
  }
  const drawPicked = (c, piece) => piece && c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);

  // ---------- Ciel ----------

  const SKY = { colors: ["#7a9dff", "#b6b8ff", "#ffc4e2", "#ffe0ee"], bottom: 480 };

  // Le ciel vient de sky.js (derrière l'illustration) ; cette couche vide sert juste à faire passer
  // les nuages et la montgolfière (animateSky) sous le décor.
  function paintSky() {}

  const CLOUDS = [
    { x: 120, y: 90, s: 0.9, speed: 6, seed: 3 },
    { x: 520, y: 60, s: 1.15, speed: 4, seed: 8 },
    { x: 860, y: 150, s: 0.7, speed: 9, seed: 13 },
    { x: 300, y: 130, s: 0.55, speed: 11, seed: 21 },
  ];

  // Kafkalino en direct (WorldLive, voir app.js) : deux projecteurs, violet Twitch et rose, balaient le ciel
  // depuis derrière la colline KAFKALINO, sous les nuages ; plus forts la nuit. Le décor cache leur pied.
  const BEAMS = [
    { x: 760, rgb: "145, 70, 255", phase: 0, speed: 0.42 },
    { x: 1000, rgb: "255, 95, 180", phase: 2.2, speed: 0.35 },
  ];
  function searchlights(ctx, t) {
    const night = 1 - (window.WorldSky?.state?.().light ?? 1);
    const strength = 0.25 + 0.45 * clamp(night, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const beam of BEAMS) {
      const x = P(beam.x);
      const y = P(790);
      const angle = -Math.PI / 2 + Math.sin(t * beam.speed + beam.phase) * 0.5;
      const reach = 1100;
      const spread = 0.085;
      const glow = ctx.createLinearGradient(x, y, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      glow.addColorStop(0, `rgba(${beam.rgb}, ${strength})`);
      glow.addColorStop(1, `rgba(${beam.rgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle - spread) * reach, y + Math.sin(angle - spread) * reach);
      ctx.lineTo(x + Math.cos(angle + spread) * reach, y + Math.sin(angle + spread) * reach);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function animateSky(ctx, t) {
    const reduced = Maps.desktop && (window.kafMotionReduced ?? window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    const skyT = reduced ? 0 : t;
    const winter = isNoelImage(place());
    if (Maps.desktop) onImage(ctx, (c) => skyRibbons(c, skyT, winter));
    if (window.WorldLive?.on) searchlights(ctx, skyT);
    for (const cloud of CLOUDS) {
      const x = ((cloud.x + skyT * cloud.speed) % (W + 320)) - 160;
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, fill: "#fff5fa", dark: "rgba(240, 160, 210, .5)", ink: "rgba(170, 80, 140, .5)" });
    }
    if (Maps.desktop) {
      onImage(ctx, (c) => royalAirship(c, skyT, winter));
      return;
    }
    // Montgolfière Kafky (le cochon rose) qui traverse lentement.
    const bx = ((t * 9) % (W + 300)) - 150;
    const by = 150 + Math.sin(t * 0.5) * 14;
    pigBalloon(ctx, bx, by, t);
  }

  // De grands courants de couleur dessinent la route du courrier royal derrière la place.
  function skyRibbons(c, t, winter) {
    const night = 1 - (window.WorldSky?.state?.().light ?? 1);
    const colors = winter ? [[120, 255, 206], [130, 195, 255], [244, 179, 255]]
      : [[255, 181, 220], [255, 226, 142], [164, 248, 255]];
    const drift = Math.sin(t * 0.18) * 24;
    colors.forEach(([r, g, b], i) => {
      const y = 201 + i * 27 + drift * (i + 1) / 3;
      const ribbon = c.createLinearGradient(0, y - 150, 0, y + 100);
      ribbon.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      ribbon.addColorStop(0.54, `rgba(${r}, ${g}, ${b}, ${0.30 + night * 0.35})`);
      ribbon.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      c.fillStyle = ribbon;
      c.beginPath();
      c.moveTo(-20, y + 150);
      c.bezierCurveTo(339, y + 130, 472, y - 175, 818, y - 114);
      c.bezierCurveTo(1130, y - 58, 1305, y + 57, 1690, y - 107);
      c.lineTo(1690, y - 45);
      c.bezierCurveTo(1280, y + 111, 1103, y + 12, 810, y - 51);
      c.bezierCurveTo(484, y - 119, 359, y + 192, -20, y + 202);
      c.fill();
    });
    c.save();
    for (let i = 0; i < 13; i += 1) {
      const x = 373 + i * 71;
      const y = 144 - Math.sin(i * 0.46) * 84 + Math.sin(i * 6 + t * 0.34) * 12;
      c.globalAlpha = 0.27 + night * 0.22 + 0.10 * Math.sin(i * 3 + t * 0.7);
      sparkle(c, x, y, i % 4 === 0 ? 9 : 4, "#fff5d9");
    }
    c.restore();
  }

  function royalAirship(c, t, winter) {
    const night = 1 - (window.WorldSky?.state?.().light ?? 1);
    const brass = winter ? "#ffd78b" : "#ffd16e";
    const ink = winter ? "#48213a" : "#532654";
    const rim = (color, width) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    };
    c.save();
    c.translate((winter ? 640 : 588) + Math.sin(t * 0.21) * 20,
      (winter ? 201 : 195) + Math.sin(t * 0.62) * 8);
    const size = winter ? 0.72 : 0.80;
    c.scale(size, size);
    c.rotate(Math.sin(t * 0.53) * 0.027 - 0.07);
    c.lineJoin = "round";
    c.lineCap = "round";

    c.strokeStyle = "#5f3754";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-62, 33);
    c.lineTo(-34, 96);
    c.moveTo(55, 33);
    c.lineTo(41, 96);
    c.stroke();
    c.beginPath();
    c.moveTo(116, -10);
    c.quadraticCurveTo(157, -19, 186, -39);
    c.lineTo(171, -3);
    c.lineTo(190, 18);
    c.quadraticCurveTo(144, 16, 114, 30);
    c.closePath();
    c.fillStyle = winter ? "#3d9d82" : "#9a62ad";
    c.fill();
    rim(ink, 4);

    const envelope = new Path2D();
    envelope.moveTo(-139, -13);
    envelope.bezierCurveTo(-145, -87, -77, -112, -5, -110);
    envelope.bezierCurveTo(79, -117, 139, -81, 141, -25);
    envelope.bezierCurveTo(145, 30, 94, 64, 15, 64);
    envelope.bezierCurveTo(-63, 72, -131, 46, -139, -13);
    envelope.closePath();
    const shell = c.createLinearGradient(0, -113, 0, 68);
    shell.addColorStop(0, winter ? "#fff0d6" : "#fff3dd");
    shell.addColorStop(0.30, winter ? "#ff757d" : "#ffa6d5");
    shell.addColorStop(0.78, winter ? "#c92d50" : "#c755a3");
    shell.addColorStop(1, winter ? "#702444" : "#79408f");
    c.fillStyle = shell;
    c.fill(envelope);
    c.save();
    c.clip(envelope);
    for (const [left, right, color] of [[-120, -86, "#fff4d7"], [-47, -16, winter ? "#ffc56f" : "#ffe7ab"],
      [34, 61, winter ? "#ffc56f" : "#eadcff"], [99, 123, "#fff4d7"]]) {
      c.beginPath();
      c.moveTo(left, -119);
      c.bezierCurveTo(left - 33, -50, left - 12, 7, left + 47, 70);
      c.lineTo(right + 34, 70);
      c.bezierCurveTo(right - 23, 7, right - 29, -50, right, -119);
      c.fillStyle = color;
      c.globalAlpha = 0.66;
      c.fill();
      rim("#ac5f8c", 1.7);
    }
    c.restore();
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.stroke(envelope);
    c.beginPath();
    c.moveTo(-115, -44);
    c.bezierCurveTo(-101, -72, -76, -85, -55, -87);
    rim("#fff2df", 5);

    // Cachet en émail et nacelle ajourée, repris dans les couleurs du château.
    c.beginPath();
    c.ellipse(-10, -27, 38, 42, -0.07, 0, TAU);
    c.fillStyle = winter ? "#397b70" : "#8a437e";
    c.fill();
    rim(ink, 4);
    rim(brass, 2);
    c.beginPath();
    c.moveTo(-34, -35);
    c.lineTo(-20, -27);
    c.lineTo(-10, -46);
    c.lineTo(1, -28);
    c.lineTo(14, -35);
    c.lineTo(9, -11);
    c.lineTo(-30, -11);
    c.closePath();
    c.fillStyle = brass;
    c.fill();
    rim(ink, 2);
    c.beginPath();
    c.moveTo(-51, 91);
    c.quadraticCurveTo(2, 103, 56, 87);
    c.quadraticCurveTo(49, 125, 19, 129);
    c.quadraticCurveTo(-43, 134, -51, 91);
    c.closePath();
    const hull = c.createLinearGradient(0, 88, 0, 131);
    hull.addColorStop(0, brass);
    hull.addColorStop(0.45, "#ce8141");
    hull.addColorStop(1, "#7b3b57");
    c.fillStyle = hull;
    c.fill();
    rim(ink, 4);
    for (const x of [-23, 0, 23]) {
      c.beginPath();
      c.ellipse(x, 111, 5, 6, 0, 0, TAU);
      c.fillStyle = night > 0.35 ? "#fff2af" : "#8c4878";
      c.fill();
      rim("#6f3a5a", 1.6);
    }
    c.beginPath();
    c.moveTo(-88, -90);
    c.lineTo(-94, -132);
    rim(ink, 2.5);
    c.beginPath();
    c.moveTo(-94, -131);
    c.quadraticCurveTo(-77, -138, -51, -127 + Math.sin(t * 3) * 4);
    c.lineTo(-67, -116);
    c.quadraticCurveTo(-79, -119, -92, -113);
    c.closePath();
    c.fillStyle = winter ? "#f2566c" : "#ff72b1";
    c.fill();
    rim(ink, 2);
    c.globalAlpha = 0.58 + 0.2 * Math.sin(t * 1.1);
    sparkle(c, -109, -43, 12, "#fffae5");
    sparkle(c, 71, -70, 8, "#fffae5");
    c.restore();
  }

  function pigBalloon(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 0.7) * 0.04);
    stroke(ctx, [[-14, 30], [-9, 58]], { width: 1.6 });
    stroke(ctx, [[14, 30], [9, 58]], { width: 1.6 });
    paint(ctx, hand([[-11, 56], [11, 56], [9, 72], [-9, 72]], { amp: 0.6, seed: 2 }), { fill: "#a8692f", dark: "rgba(80,30,0,.4)", shadow: [3, 2], line: 2 });
    // Oreilles, puis la tête ronde.
    for (const side of [-1, 1]) paint(ctx, [[side * 12, -30], [side * 30, -44], [side * 26, -20]], { fill: "#ff9cc4", dark: "rgba(170, 40, 100, .4)", line: 2.2, heavy: false });
    paint(ctx, circlesPath([[0, -4, 32]]), { fill: "#ffb3d1", dark: "rgba(190, 50, 110, .42)", light: "rgba(255, 240, 248, .7)", shadow: [6, 5], shine: [4, 3], line: 2.4 });
    // Groin et yeux.
    ctx.beginPath();
    ctx.ellipse(0, 4, 12, 8.5, 0, 0, TAU);
    ctx.fillStyle = "#ff8ab8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 4.5, 4, 1.8, 3, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(side * 12, -12, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Décor fixe : l'illustration, puis ce qu'on écrit dessus ----------

  function paintBack(ctx) {
    const image = place();
    if (!image) {
      fallback(ctx);
      return;
    }
    seasonSync();
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    if (!noel && !hillLetters) hillLetters = buildLetters(image);
    if (!glass) glass = buildGlass(image);
    onImage(ctx, (c) => {
      // L'image de Noël a déjà son grand panneau, et plus de colline aux lettres.
      if (!noel) {
        bigBoard(c, image);
        c.drawImage(hillLetters.day, HILL.x, HILL.y, HILL.w, HILL.h);
      }
      castleSigns(c);
      arrows(c);
      voteSigns(c);
      clubFront(c);
      billboard(c);
      buried(c);
    });
  }

  // Le panneau du live de l'image, repeint plus grand par-dessus lui-même (voir BIG). L'image est deux
  // fois plus fine que la carte : agrandi d'un quart, il reste net.
  function bigBoard(c, image) {
    const s = pixels(image);
    const xs = BOARD_CUT.map(([x]) => x);
    const ys = BOARD_CUT.map(([, y]) => y);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
    c.save();
    c.translate(BIG.x, BIG.y);
    c.scale(BIG.k, BIG.k);
    c.translate(-BIG.x, -BIG.y);
    c.clip(Ink.pathOf(BOARD_CUT));
    c.drawImage(image, x * s, y * s, w * s, h * s, x, y, w, h);
    c.restore();
  }

  // Les deux flèches de bois des bords : où elles mènent.
  const ARROWS = { foret: [57, 559], plage: [1615, 650] };
  function arrows(c) {
    Ink.signText(c, "FORÊT", ARROWS.foret[0], ARROWS.foret[1], { size: 11.5, color: "#fff4e0", seed: 31, line: 3.4 });
    Ink.signText(c, "PLAGE", ARROWS.plage[0], ARROWS.plage[1], { size: 12, color: "#fff4e0", seed: 32, line: 3.4 });
  }

  // Sans l'image (réseau coupé) : un sol tout simple, pour qu'on puisse quand même marcher.
  function fallback(ctx) {
    ctx.beginPath();
    land.samples.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(W + 40, H + 40);
    ctx.lineTo(-40, H + 40);
    ctx.closePath();
    ctx.fillStyle = "#c98a4a";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#62c24c";
    ctx.stroke();
  }

  // Le château du Bon Roi : la bannière du donjon, le Bon Roi en personne sur son trône, la plaque de
  // l'Appartakaf au-dessus de la grande porte, celle du cachot. Tout est écrit gros, pour se lire de loin.
  function castleSigns(c) {
    banner(c);
    bonRoi(c);
    gateSign(c, false);
    const y = PRISON.y;
    paint(c, hand([[105, y], [159, y - 1], [159, y + 15], [105, y + 16]], { seed: 65, amp: 0.3 }), { fill: "#e9e4f0", dark: "rgba(0,0,0,.2)", line: 2, heavy: false });
    centered(c, `800 12px ${SIGN}`, "#d8263a");
    c.lineWidth = 3;
    c.strokeStyle = "#fff";
    c.strokeText("!PRISON", 132, y + 8);
    c.fillText("!PRISON", 132, y + 8);
  }
  // La plaque « !PRISON » au-dessus du cachot (son haut), celle de l'Appartakaf au-dessus de la porte.
  const PRISON = { y: 428 };
  const GATE_SIGN = { y1: 410, y2: 443, size: 18 };

  // La bannière du donjon, sur deux lignes pour remplir le tissu : BON ROI en gros et doré.
  function banner(c) {
    Ink.signText(c, "CHÂTEAU DU", 247, 269, { size: 16, color: "#fff4fa", seed: 45, line: 4.2 });
    Ink.signText(c, "BON ROI", 247, 287, { size: 21, color: "#ffe14d", seed: 46, line: 5 });
  }

  // Le Bon Roi (l'emote entière, couronne comprise) assis sur son trône, cerné de sombre pour ressortir
  // sur le velours rouge.
  const BON_ROI = [241, 324];
  function bonRoi(c) {
    if (!IMG.bonroi) return;
    baked(c, "bonroi", [BON_ROI[0] - 23, BON_ROI[1] - 23, 46, 46], (g) => {
      g.shadowColor = "rgba(30, 8, 26, .85)";
      g.shadowBlur = 2.5;
      Maps.imageContain(g, IMG.bonroi, BON_ROI[0] - 23, BON_ROI[1] - 23, 46, 46);
    });
  }

  // Plaque dorée au-dessus de l'arche : l'appartement de Kafkalino. La nuit, la lueur de l'arche
  // l'éclaire par en dessous (voir light).
  function gateSign(c, night) {
    const { y1, y2, size } = GATE_SIGN;
    if (!night) paint(c, hand([[195, y1], [301, y1 - 1], [301, y2 - 1], [195, y2]], { seed: 63, amp: 0.4, round: 3 }), { fill: "#3a1838", dark: "rgba(0,0,0,.4)", light: "rgba(255, 210, 120, .25)", shadow: [3, 3], line: 2.6 });
    Ink.signText(c, "APPARTAKAF", 248, (y1 + y2) / 2, { size, color: night ? "#ffe6a0" : "#ffd23e", seed: 63, line: size * 0.22 });
  }

  // Le tableau de l'école : « si tu es là, tape !présent ». ↓ devant : son nom s'y écrit à la craie,
  // « présent ! » en dessous, le temps de quelques secondes (voir boardUse).
  let board = null;
  const CHALK = { x: 377, y: 545, tilt: 0.17 };
  function chalkboard(c, t) {
    c.save();
    c.translate(CHALK.x, CHALK.y);
    c.rotate(CHALK.tilt);
    const age = board ? t - board.at : 99;
    if (age < 8) {
      // La craie avance de gauche à droite.
      c.beginPath();
      c.rect(-40, -30, 80 * Math.min(1, age / 0.8), 60);
      c.clip();
      let size = 12;
      c.font = `700 ${size}px ${SIGN}`;
      while (size > 7 && c.measureText(board.name).width > 62) c.font = `700 ${(size -= 1)}px ${SIGN}`;
      centered(c, c.font, "rgba(255, 255, 255, .9)");
      c.fillText(board.name, 0, -9);
      centered(c, `800 13px ${SIGN}`, "#ffd1ea");
      c.fillText("présent !", 0, 9);
    } else {
      centered(c, `700 10px ${SIGN}`, "rgba(255, 255, 255, .88)");
      c.fillText("si tu es là", 0, -17);
      c.fillText("tape →", 0, -4);
      centered(c, `800 13px ${SIGN}`, "#ffd1ea");
      c.fillText("!présent", 0, 12);
    }
    c.restore();
  }

  // L'îlot du vote du jour : keur keur et ouin ouin sur les deux panneaux, la plaque sur le flanc.
  // Les panneaux de l'illustration sont trop petits pour lire les emotes de loin : on en repeint de plus
  // grands par-dessus (même cadre, même planche), un peu remontés sur leur poteau. Ils sautent quand
  // leur camp prend une voix (voir voteDecor).
  const SIGNS = [
    { key: "keur", name: "keur keur", x: 780, y: 360, tilt: -0.19, frame: "#d84671", panel: "#3f1838", color: "#ff4fa3" },
    { key: "ouin", name: "ouin ouin", x: 983, y: 364, tilt: 0.24, frame: "#d78654", panel: "#fed28d", color: "#ffd23e" },
  ];
  const BOARD = { w: 104, h: 80, rise: 15 };
  function voteBoard(c, sign, night, pop = 1) {
    const { w, h } = BOARD;
    const box = (m) => [[-w / 2 + m, -h / 2 + m], [w / 2 - m, -h / 2 + m], [w / 2 - m, h / 2 - m], [-w / 2 + m, h / 2 - m]];
    const spot = spotOf(sign);
    c.save();
    c.translate(spot.x, spot.y);
    c.rotate(spot.tilt);
    c.scale(pop * spot.k, pop * spot.k);
    if (!night) {
      paint(c, hand(box(0), { seed: sign.x, amp: 0.5, round: 5 }), { fill: sign.frame, dark: "rgba(0,0,0,.28)", light: "rgba(255,255,255,.2)", shadow: [2, 3], line: 2.8 });
      paint(c, hand(box(8), { seed: sign.x + 1, amp: 0.3, round: 2 }), { fill: sign.panel, line: 1.8, heavy: false });
      for (const [x, y] of box(4)) {
        c.beginPath();
        c.arc(x, y, 1.6, 0, TAU);
        c.fillStyle = INK;
        c.fill();
      }
    }
    if (IMG[sign.key]) Maps.imageContain(c, IMG[sign.key], -w / 2 + 9, -h / 2 + 9, w - 18, h - 18);
    c.restore();
  }
  // La plaque du flanc (le bois et le titre ; la jauge, elle, bouge : voir voteGauge).
  // top : le haut de la plaque ; hang : à Noël, elle pend sous l'île de droite par deux lianes (leurs attaches).
  const PLAQUE = { x: 872, y: 490, top: 465, hang: null };
  function voteSigns(c) {
    const { x, top, hang } = PLAQUE;
    if (hang) {
      for (const [hx, hy] of hang) {
        const bx = x + Math.sign(hx - x) * 66;
        stroke(c, [[hx, hy], [(hx + bx) / 2 + 2, (hy + top) / 2 + 3], [bx, top + 4]], { width: 4.4, color: INK, inner: "#3f8a3a", innerWidth: 2.2 });
      }
    }
    paint(c, hand([[x - 78, top], [x + 78, top - 2], [x + 77, top + 51], [x - 77, top + 52]], { seed: 115, amp: 0.8 }), { ...WOOD, fill: "#7a4423", shadow: [0, 4], shine: [0, 3], line: 2.6 });
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(x + side * 70, top + 9, 2, 0, TAU);
      c.fillStyle = "#d9c6a0";
      c.fill();
    }
    plaqueTitle(c);
  }

  // ---------- Le vote du jour du site, sur l'îlot ----------
  // Le même vote que sur le site (keur keur ou ouin ouin, un par jour, 5 Kafpoints), mêmes chiffres. On
  // les lit en arrivant à Kafville (si la dernière lecture a plus d'une minute et demie), en posant le
  // pied sur l'îlot et après un vote vu sur l'îlot : jamais en boucle. On vote en sautant sous son
  // panneau, deux fois (la première, il demande confirmation) : on ne vote pas par accident, et ça ne
  // se change plus. La plaque du flanc tire la jauge vers le camp en tête, le panneau en tête porte la
  // couronne, l'autre a son petit nuage de pluie, et un panneau saute à chaque voix qu'il prend.
  // Un vote réussi part aussi aux autres joueurs du lieu (objet partagé « vote ») : leur jauge bouge
  // tout de suite, le panneau saute chez eux, avec le nom de celui qui a voté.
  const VOTE_API = "/api/community";
  const VOTE_STALE = 90 * 1000;
  const votes = { data: null, at: 0, busy: false, frame: 0, armed: null, result: null, told: -99, shown: { keur: 0, ouin: 0 }, seen: { keur: null, ouin: null }, bump: { keur: -99, ouin: -99 } };
  const signOf = (key) => SIGNS.find((s) => s.key === key);

  // Des chiffres reçus (du site ou d'un joueur). Dans une même journée ils ne font que monter : une
  // lecture partie juste avant un vote ne fait pas redescendre la jauge.
  function voteTake(data) {
    const old = votes.data;
    if (old?.counts && data.day === old.day) {
      for (const sign of SIGNS) data.counts[sign.key] = Math.max(Number(data.counts[sign.key]) || 0, Number(old.counts[sign.key]) || 0);
    }
    votes.data = data;
  }

  function voteLoad() {
    if (votes.busy) return;
    votes.busy = true;
    fetch(`${VOTE_API}?view=daily-votes`, { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.counts) voteTake(data);
      })
      .catch(() => {})
      .finally(() => {
        votes.busy = false;
        votes.at = Date.now();
      });
  }

  // Le vote, et la réponse du site : le nouveau compte, ou pourquoi ça n'a pas pris (déjà voté : 409,
  // pas connecté : 401).
  function voteSend(key) {
    votes.busy = true;
    fetch(VOTE_API, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ action: "daily-vote", choice: key }),
    })
      .then(async (response) => ({ status: response.status, data: await response.json().catch(() => null) }))
      .then(({ status, data }) => {
        if (data?.counts) voteTake(data);
        votes.result = { status, key, kafpoints: Number(data?.kafpointsAwarded) || 0 };
        if (status === 200 && data?.counts) Maps.share?.("vote", { d: String(data.day || ""), k: key, keur: Number(data.counts.keur) || 0, ouin: Number(data.counts.ouin) || 0 }, true);
      })
      .catch(() => {
        votes.result = { status: 0, key };
      })
      .finally(() => {
        votes.busy = false;
        votes.at = Date.now();
      });
  }

  // Chaque image : relire en arrivant (la carte n'était plus dessinée), et dire ce qu'a répondu le site
  // à mon vote.
  function voteUpdate(t, dt) {
    const now = performance.now();
    if (now - votes.frame > 2500 && Date.now() - votes.at > VOTE_STALE) voteLoad();
    votes.frame = now;
    const counts = votes.data?.counts;
    for (const sign of SIGNS) {
      const target = counts ? Number(counts[sign.key]) || 0 : 0;
      votes.shown[sign.key] += (target - votes.shown[sign.key]) * Math.min(1, dt * 4);
      if (!counts) continue;
      const before = votes.seen[sign.key];
      if (before !== null && target > before) {
        votes.bump[sign.key] = t;
        burst(sign.key === "keur" ? "heart" : "tear", spotOf(sign).x, (spotOf(sign).y + BOARD.rise) - 40, 8, t, { spread: 110, up: 90, area: 40 });
      }
      votes.seen[sign.key] = target;
    }
    const result = votes.result;
    if (!result) return;
    votes.result = null;
    const sign = signOf(result.key);
    const x = P(spotOf(sign).x);
    const y = P((spotOf(sign).y + BOARD.rise) - 70);
    if (result.status === 200) {
      note("vote", x, y, `+1 ${sign.name.toUpperCase()} !`, t, { big: true, color: sign.color, dur: 3.4 });
      if (result.kafpoints > 0) note("vote-kp", P(PLAQUE.x), ISLAND.y1 - P(105), `+${result.kafpoints} Kafpoints`, t + 0.6, { big: true, color: "#ffd23e", dur: 3 });
      burst("spark", spotOf(sign).x, (spotOf(sign).y + BOARD.rise) - 20, 10, t, { spread: 140, up: 110, area: 40 });
      sfx(sign.key === "keur" ? "jackpot" : "honk", spotOf(sign).x, (spotOf(sign).y + BOARD.rise));
    } else if (result.status === 409) {
      const mine = signOf(votes.data?.userChoice);
      note("vote", x, y, mine ? `t'as déjà voté ${mine.name} aujourd'hui` : "t'as déjà voté aujourd'hui", t, { dur: 3 });
    } else if (result.status === 401) {
      note("vote", x, y, "connecte-toi sur le site pour voter", t, { dur: 3.2 });
    } else {
      note("vote", x, y, "le vote ne répond pas… réessaie", t, { dur: 3 });
    }
  }

  // Un saut sous un panneau, depuis l'îlot. Chez tout le monde : le cœur ou les larmes. Le mien : la
  // demande de confirmation, puis le vote (celui d'un autre arrive par voteShared).
  function voteTap(person, sign, t) {
    if (!person.isMe) return;
    const x = P(spotOf(sign).x);
    const y = P((spotOf(sign).y + BOARD.rise) - 70);
    const data = votes.data;
    if (!data) {
      voteLoad();
      note("vote", x, y, "le vote du site arrive…", t, { dur: 2 });
      return;
    }
    const mine = signOf(data.userChoice);
    if (mine) {
      if (t - votes.told > 4) note("vote", x, y, `t'as déjà voté ${mine.name} aujourd'hui`, t, { dur: 3 });
      votes.told = t;
      return;
    }
    if (votes.armed?.key === sign.key && t - votes.armed.at < 6) {
      votes.armed = null;
      if (!votes.busy) voteSend(sign.key);
      return;
    }
    votes.armed = { key: sign.key, at: t };
    note("vote", x, y, `resaute pour voter ${sign.name}`, t, { dur: 6 });
    sfx("blip", spotOf(sign).x, (spotOf(sign).y + BOARD.rise), 0.6);
  }

  // En posant le pied sur l'îlot : les chiffres frais, et où on en est.
  function voteLanding(t) {
    if (Date.now() - votes.at > VOTE_STALE) voteLoad();
    if (t - votes.told < 20 || !votes.data) return;
    votes.told = t;
    const { counts, userChoice } = votes.data;
    const mine = signOf(userChoice);
    const score = `${counts.keur} keur · ${counts.ouin} ouin`;
    note("vote", P(PLAQUE.x), ISLAND.y1 - P(150), mine ? `${score} · t'as voté ${mine.name}` : `${score} · saute sous ton panneau`, t, { dur: 3.6 });
  }

  // Le vote d'un autre joueur, relayé par le lieu (le mien me revient aussi : déjà compté). Des chiffres
  // d'un autre jour que les miens font relire le site ; sinon la jauge suit, son panneau saute (voir
  // voteUpdate) et on voit qui a voté.
  const voteCount = (n) => (Number.isInteger(n) && n >= 0 && n < 1e6 ? n : null);
  function voteShared(state, person, t) {
    const sign = signOf(state.k);
    const counts = { keur: voteCount(state.keur), ouin: voteCount(state.ouin) };
    if (person?.isMe || !sign || counts.keur === null || counts.ouin === null || typeof state.d !== "string") return;
    if (votes.data && state.d !== votes.data.day) {
      voteLoad();
      return;
    }
    // Pas encore lu le site : ces chiffres en attendant, et mon vote à moi avec la lecture.
    if (!votes.data) voteLoad();
    voteTake({ ...(votes.data || { day: state.d }), counts });
    note(`vote-${sign.key}`, P(spotOf(sign).x), P((spotOf(sign).y + BOARD.rise) - 98), `${String(person?.name || "quelqu'un").slice(0, 18)} : +1 ${sign.name}`, t, { color: sign.color, dur: 3.2 });
    sfx(sign.key === "keur" ? "jackpot" : "honk", spotOf(sign).x, (spotOf(sign).y + BOARD.rise), 0.7);
  }

  // ---------- Les objets partagés ----------

  function onShare(o, state, at, person, t) {
    if (o === "vote") voteShared(state, person, t);
  }

  // En arrivant : le dernier vote gardé par le lieu, s'il est du même jour que mes chiffres (sinon la
  // lecture du site en arrivant suffit).
  function shared(props) {
    const state = props.vote?.s;
    if (!state || !votes.data || state.d !== votes.data.day) return;
    const counts = { keur: voteCount(state.keur), ouin: voteCount(state.ouin) };
    if (counts.keur !== null && counts.ouin !== null) voteTake({ ...votes.data, counts });
  }

  // Une petite couronne dorée (le camp en tête).
  function crown(c, x, y, tilt) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(1.5, 1.5);
    paint(c, [[-13, 6], [-14, -6], [-7, 0], [0, -10], [7, 0], [14, -6], [13, 6]], { fill: "#ffd23e", dark: "rgba(160, 100, 0, .45)", light: "rgba(255, 250, 210, .8)", line: 2, heavy: false });
    for (const [jx, jy, color] of [[-14, -7, "#ff4fa3"], [0, -11, "#ff4fa3"], [14, -7, "#ff4fa3"], [0, 2, "#62d9ff"]]) {
      c.beginPath();
      c.arc(jx, jy, 2.2, 0, TAU);
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.restore();
  }

  // Le petit nuage de pluie (le camp derrière).
  function rainCloud(c, x, y, t) {
    c.save();
    c.lineCap = "round";
    for (let i = 0; i < 5; i += 1) {
      const k = (t * 1.6 + i * 0.37) % 1;
      const dx = -12 + i * 6;
      c.strokeStyle = `rgba(110, 180, 255, ${(0.9 * (1 - k)).toFixed(3)})`;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(x + dx, y + 8 + k * 22);
      c.lineTo(x + dx - 1, y + 13 + k * 22);
      c.stroke();
    }
    paint(c, circlesPath([[x - 11, y + 2, 8], [x, y - 4, 10.5], [x + 11, y + 2, 8], [x, y + 4, 9]]), { fill: "#c3bfd2", dark: "rgba(70, 60, 100, .35)", light: "rgba(255, 255, 255, .6)", line: 2, heavy: false });
    c.restore();
  }

  // Les deux panneaux (qui sautent quand leur camp prend une voix), la couronne et le nuage, mon panneau
  // « armé » qui attend le second saut.
  function voteDecor(c, t, night) {
    const counts = votes.data?.counts;
    const lead = counts && counts.keur !== counts.ouin ? (counts.keur > counts.ouin ? "keur" : "ouin") : null;
    for (const sign of SIGNS) {
      const age = t - votes.bump[sign.key];
      const pop = age >= 0 && age < 1.2 ? 1 + 0.18 * Math.exp(-age * 4) * Math.abs(Math.cos(age * 9)) : 1;
      const armed = votes.armed?.key === sign.key && t - votes.armed.at < 6;
      const spot = spotOf(sign);
      if (!night && spot.post) stroke(c, [[spot.x, spot.y + 20], [spot.x, spot.post]], { width: 7, color: INK, inner: "#8a5530", innerWidth: 4 });
      if (armed && !night) {
        c.save();
        c.translate(spot.x, spot.y);
        c.rotate(spot.tilt);
        c.scale(spot.k, spot.k);
        c.globalAlpha *= 0.55 + 0.45 * Math.sin(t * 9);
        Art.roundRect(c, -BOARD.w / 2 - 5, -BOARD.h / 2 - 5, BOARD.w + 10, BOARD.h + 10, 9);
        c.lineWidth = 4;
        c.strokeStyle = sign.color;
        c.stroke();
        c.restore();
      }
      voteBoard(c, sign, night, pop);
      if (!lead) continue;
      const [ux, uy] = [Math.sin(spot.tilt), -Math.cos(spot.tilt)];
      const top = (BOARD.h / 2) * pop * spot.k;
      const [x, y] = [spot.x + ux * (top + 14), spot.y + uy * (top + 14)];
      if (sign.key === lead) crown(c, x, y + Math.sin(t * 2.4) * 1.5, spot.tilt);
      else if (!night) rainCloud(c, x + ux * 14, y + uy * 14, t);
    }
  }

  // Le titre de la plaque (repeint la nuit avec la jauge).
  const plaqueTitle = (c) => Ink.signText(c, "VOTE DU JOUR", PLAQUE.x, PLAQUE.top + 11, { size: 13, color: "#ffe9a8", seed: 114, line: 3.6 });

  // La jauge de la plaque : rose à gauche (keur keur), jaune à droite (ouin ouin), la frontière tirée vers
  // le camp en tête, les comptes au bout ; les chiffres défilent quand ils changent.
  function voteGauge(c) {
    const [x1, x2, y, h] = [PLAQUE.x - 66, PLAQUE.x + 66, PLAQUE.top + 35, 16];
    const keur = votes.shown.keur;
    const ouin = votes.shown.ouin;
    const total = keur + ouin;
    const split = votes.data && total > 0.5 ? clamp(keur / total, 0.14, 0.86) : 0.5;
    const mid = lerp(x1, x2, split);
    c.save();
    Art.roundRect(c, x1, y - h / 2, x2 - x1, h, h / 2);
    c.clip();
    c.fillStyle = votes.data ? "#ff4fa3" : "#8a6a7c";
    c.fillRect(x1, y - h / 2, mid - x1, h);
    c.fillStyle = votes.data ? "#ffd23e" : "#a89a7a";
    c.fillRect(mid, y - h / 2, x2 - mid, h);
    c.restore();
    Art.roundRect(c, x1, y - h / 2, x2 - x1, h, h / 2);
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    if (votes.data) {
      heart(c, mid, y + 0.5, 5.2);
      c.fillStyle = "#fff6fb";
      c.fill();
      c.lineWidth = 1.4;
      c.stroke();
    }
    c.font = `800 13px ${SIGN}`;
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.fillStyle = "#ffffff";
    c.fillText(votes.data ? String(Math.round(keur)) : "…", x1 + 6, y + 0.5);
    c.textAlign = "right";
    c.fillStyle = "#3a2410";
    c.fillText(votes.data ? String(Math.round(ouin)) : "…", x2 - 6, y + 0.5);
  }

  // La Kafboîte : le bandeau devient une enseigne au néon (tubes éteints le jour, allumés la nuit, voir
  // clubLights et light) et l'affiche de la fête est collée à droite de la porte.
  function clubFront(c) {
    const { x1, x2, y1, y2 } = MARQUEE;
    paint(c, hand([[x1, y1], [x2, y1 - 1], [x2, y2], [x1, y2 + 1]], { seed: 84, amp: 0.5, round: 2 }), { fill: "#24112e", dark: "rgba(0,0,0,.4)", light: "rgba(255, 120, 210, .22)", shadow: [3, 3], line: 2.6 });
    clubName(c, false);
    paint(c, hand(POSTER, { seed: 90, amp: 0.5 }), { fill: "#ff5fb4", dark: "rgba(120, 0, 70, .45)", light: "rgba(255, 220, 240, .4)", shadow: [2, 2], line: 2.2 });
    const [px, py] = POSTER[0];
    if (IMG.fete) Maps.imageContain(c, IMG.fete, px + 2, py + 2, 28, 31);
    centered(c, `800 7px ${SIGN}`, "#fff3fa");
    c.fillText("CE SOIR", px + 16, py + 40);
  }

  // « KAFBOÎTE » en tubes de néon : rose pâle et éteint le jour, blanc rosé et brillant la nuit.
  function clubName(c, lit) {
    const { x1, x2, y1, y2 } = MARQUEE;
    const write = (g) => {
      centered(g, `800 15px ${SIGN}`, lit ? "#ffe2f3" : "#ff8fcf");
      g.fillText("KAFBOÎTE", (x1 + x2) / 2, (y1 + y2) / 2 + 1);
    };
    if (!lit) return write(c);
    const glowing = (g) => {
      g.shadowColor = "#ff2fa8";
      g.shadowBlur = 7;
      write(g);
      g.shadowBlur = 0;
    };
    // Pas de calque tant que la police des enseignes n'est pas chargée (il garderait la police de secours).
    if (!fontReady()) return glowing(c);
    baked(c, "club-name", [x1, y1, x2 - x1, y2 - y1], glowing);
  }

  // Le panneau du live : juste Kafkalino, bras ouverts, en grand sur fond violet Twitch.
  function billboard(c) {
    c.save();
    c.clip(Ink.pathOf(BILLBOARD));
    const [[ox, oy], [rx, ry]] = BILLBOARD;
    c.translate(ox, oy);
    // L'image de Noël a son grand panneau à elle : l'affiche suit son écran.
    c.rotate(noel ? Math.atan2(ry - oy, rx - ox) : -0.077);
    const k = noel ? Math.hypot(rx - ox, ry - oy) / 196 : BIG.k;
    c.scale(k, k);
    const glow = c.createRadialGradient(98, 50, 8, 98, 50, 150);
    glow.addColorStop(0, "#c08bff");
    glow.addColorStop(0.55, "#9146ff");
    glow.addColorStop(1, "#5a20b8");
    c.fillStyle = glow;
    c.fillRect(-12, -12, 222, 140);
    c.fillStyle = "rgba(255, 255, 255, .08)";
    for (let i = 0; i < 12; i += 1) {
      c.save();
      c.translate(98, 50);
      c.rotate((i / 12) * TAU);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(220, -14);
      c.lineTo(220, 14);
      c.fill();
      c.restore();
    }
    if (IMG.kafka) Maps.imageContain(c, IMG.kafka, 0, 2, 198, 112);
    c.restore();
  }

  // ---------- L'écran volant, quand Kafkalino est en direct ----------
  // RETIRÉ le 14 novembre 2026, à la demande de Luigi : l'écran ne descend plus (airUpdate le garde en l'air, airMix à 0).
  // En direct, le live passe dans le panneau en haut à droite, comme avant ; les panneaux du vote et la pièce ne bougent plus.
  // Ce qui suit décrit l'écran tel qu'il était, et son code reste là, éteint :
  // En direct, les panneaux keur keur / ouin ouin descendent au bord de la mare (on y vote en sautant
  // dessous, depuis le sol) et un écran géant, porté par deux montgolfières Kafky, descend au-dessus de
  // l'îlot : le live y passe en grand, net (le lecteur est à sa vraie taille). La pièce et son socle
  // s'effacent derrière lui, leurs surfaces aussi. Fin du direct : l'écran remonte, tout revient.
  // Même chose chez tout le monde : c'est le serveur du jeu qui dit si Kafkalino est en direct (WorldLive).
  const SKY_SCREEN = { x1: 456, x2: 1300, y1: 10, y2: 484, bezel: 12 };
  const BANK = { keur: { x: 1226, tilt: -0.08, k: 0.75 }, ouin: { x: 1302, tilt: 0.08, k: 0.75 } };
  const SCREEN_COLORS = [["#ffe0f2", "#9a4a78", [255, 110, 210]], ["#fff1b8", "#8a6a2a", [255, 200, 90]]];
  const onAir = () => (LIVE.channel === "kafkalino" ? window.WorldLive?.on === true : Boolean(live?.online));
  const HIDDEN = [SOCLE, COIN_TOP].map((surface) => ({ surface, x1: surface.x1, x2: surface.x2 }));
  let airMix = 0;
  const airEase = () => smooth(0, 1, airMix);
  const aired = () => airMix > 0.5;

  // L'écran descend (ou remonte) en trois secondes ; à mi-course la pièce et son socle disparaissent.
  function airUpdate(dt) {
    // L'écran géant est retiré : il ne descend plus, même en direct.
    const target = 0;
    airMix = target > airMix ? Math.min(target, airMix + dt / 3) : Math.max(target, airMix - dt / 3);
    // À Noël, plus de socle ni de pièce : le grand sapin est à leur place.
    for (const hidden of HIDDEN) {
      hidden.surface.x1 = aired() || noel ? -9999 : hidden.x1;
      hidden.surface.x2 = aired() || noel ? -9998 : hidden.x2;
    }
  }

  // Où est un panneau du vote : sur l'îlot, au bord de la mare, ou entre les deux (un saut en arc).
  // post : le bas de son poteau au bord de la mare.
  function spotOf(sign) {
    const e = airEase();
    const home = { x: sign.x, y: sign.y - BOARD.rise, tilt: sign.tilt, k: sign.k || 1, post: 0 };
    if (e <= 0) return home;
    const bank = BANK[sign.key];
    const ground = gy(P(bank.x)) / K;
    return {
      x: lerp(home.x, bank.x, e),
      y: lerp(home.y, ground - 58, e) - Math.sin(e * Math.PI) * 120,
      tilt: lerp(home.tilt, bank.tilt, e),
      k: lerp(home.k, bank.k, e),
      post: e > 0.97 ? ground + 3 : 0,
    };
  }

  // Les coins de l'écran (le cadre compris), là où il en est : il descend du ciel puis reste immobile
  // (le lecteur Twitch le suit : le bouger à chaque image ferait ramer tout l'ordinateur).
  function screenQuad(t) {
    const e = airEase();
    const dy = -(1 - e) * 470;
    const { x1, x2, y1, y2 } = SKY_SCREEN;
    return [[x1, y1 + dy], [x2, y1 + dy], [x2, y2 + dy], [x1, y2 + dy]];
  }
  const inset = (quad, m) => [[quad[0][0] + m, quad[0][1] + m], [quad[1][0] - m, quad[1][1] + m], [quad[2][0] - m, quad[2][1] - m], [quad[3][0] + m, quad[3][1] - m]];

  // Une montgolfière Kafky : tête de cochon rose, oreilles, groin, et sa petite nacelle.
  function screenBalloon(c, x, y) {
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    for (const side of [-1, 1]) paint(c, [[side * 9, -18], [side * 21, -27], [side * 19, -10]], { fill: "#f59ac0", line: 2.2, heavy: false });
    c.beginPath();
    c.arc(0, 0, 23, 0, TAU);
    c.fillStyle = "#ffb3d1";
    c.fill();
    c.lineWidth = 2.6;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.ellipse(0, 6, 9, 6.5, 0, 0, TAU);
    c.fillStyle = "#f58ab4";
    c.fill();
    c.lineWidth = 1.8;
    c.stroke();
    c.fillStyle = INK;
    for (const dx of [-3.2, 3.2]) {
      c.beginPath();
      c.ellipse(dx, 6, 1.6, 2.4, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(dx * 2.6, -5, 2.2, 0, TAU);
      c.fill();
    }
    paint(c, [[-8, 30], [8, 30], [6, 40], [-6, 40]], { fill: "#9b6238", line: 1.8, heavy: false });
    for (const side of [-1, 1]) stroke(c, [[side * 13, 19], [side * 7, 30]], { width: 1.4, color: "#5a3a22" });
    c.restore();
  }

  // L'écran : cordes et montgolfières, cadre violet sombre à liseré rose, ampoules qui courent, l'écran
  // noir (le live passe par-dessus). La nuit, seules les ampoules sont repeintes, allumées.
  function skyScreen(c, t, night) {
    if (airMix <= 0) return;
    const quad = screenQuad(t);
    const bulbs = around(inset(quad, 6), 44);
    if (night) return chaser(c, bulbs, t, { night: true, colors: SCREEN_COLORS, step: 1, size: 3.6 });
    const [[x1, y1], , [x2, y2]] = quad;
    for (const [ax, bx] of [[x1 + 10, x1 - 34], [x2 - 10, x2 + 34]]) {
      const by = y1 + 26 + Math.sin(t * 1.1 + bx) * 4;
      stroke(c, [[ax, y1 + 3], [bx - 7, by + 30]], { width: 1.8, color: "#5a3a22" });
      stroke(c, [[ax, y1 + 3], [bx + 7, by + 30]], { width: 1.8, color: "#5a3a22" });
      screenBalloon(c, bx, by);
    }
    // Un simple rectangle arrondi : le cadre fait la moitié de la carte et se repeint à chaque image,
    // les ombres découpées de paint() coûtaient à elles seules 15 ms par image.
    c.save();
    Art.roundRect(c, x1 + 3, y1 + 5, x2 - x1, y2 - y1, 10);
    c.fillStyle = "rgba(0, 0, 0, .28)";
    c.fill();
    Art.roundRect(c, x1, y1, x2 - x1, y2 - y1, 10);
    c.fillStyle = "#2a1638";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
    const screen = inset(quad, SKY_SCREEN.bezel);
    c.beginPath();
    screen.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    // Le live passe sous la toile : on y laisse un trou, et les persos se dessinent ensuite par-dessus.
    c.save();
    if (holed()) c.globalCompositeOperation = "destination-out";
    c.fillStyle = "#0e0e10";
    c.fill();
    c.restore();
    c.lineWidth = 2.4;
    c.strokeStyle = "#ff5fb4";
    c.stroke();
    chaser(c, bulbs, t, { night: false, colors: SCREEN_COLORS, step: 1, size: 3.2 });
  }

  // Le trou de l'écran volant, demandé par le moteur à chaque image pour ne pas y peindre le ciel (qui se
  // peint à la fin, sous ce qui est déjà dessiné). Tant que le moteur ne le demande pas, pas de trou :
  // le live reste posé par-dessus la toile, comme avant.
  let holeAsked = -1e9;
  const holeQuad = () => inset(screenQuad(lastT), SKY_SCREEN.bezel).map(([x, y]) => [P(x), P(y)]);
  function skyHole() {
    holeAsked = performance.now();
    return live && !live.big && airMix > 0.01 ? holeQuad() : null;
  }
  const holed = () => Boolean(live && !live.big && airMix > 0.01 && performance.now() - holeAsked < 1000);

  // ---------- Le live Twitch de Kafkalino, dans le panneau ----------
  // Quand Kafkalino est en direct sur Twitch, son live passe dans le panneau, sans le son (un bouton
  // l'active, au volume du curseur « Musique »). Le lecteur Twitch (rien sur nos quotas) n'est chargé
  // que sur cette carte et dit lui-même si la chaîne est en ligne ; hors ligne, on le recharge de temps
  // en temps (Twitch ne prévient pas toujours quand le live commence). Twitch veut un lecteur d'au
  // moins 400 × 300 : on le fait à cette taille, réduit au panneau et posé par-dessus la toile.
  // Pour essayer avec une autre chaîne en direct : ?live=nom_de_la_chaine dans l'adresse.
  const LIVE = { channel: new URLSearchParams(location.search).get("live") || "kafkalino", quad: BILLBOARD, size: [534, 300] };
  const LIVE_RETRY = 5 * 60 * 1000;
  const LIVE_ASK = 2 * 60 * 1000;
  const LIVE_RELOAD = 60 * 1000;
  let twitchApi = null;
  let live = null;
  let liveSeen = 0;

  function loadTwitch() {
    if (window.Twitch?.Player) return Promise.resolve(window.Twitch);
    if (!twitchApi) {
      twitchApi = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://player.twitch.tv/js/embed/v1.js";
        script.async = true;
        script.onload = () => (window.Twitch?.Player ? resolve(window.Twitch) : reject(new Error("Twitch")));
        script.onerror = () => {
          twitchApi = null;
          reject(new Error("Twitch"));
        };
        document.head.appendChild(script);
      });
    }
    return twitchApi;
  }

  // Le panneau suit la toile à l'écran : coordonnées de l'image → monde → pixels de la page. L'écran de
  // l'image n'est pas tout à fait un rectangle : le lecteur prend le parallélogramme le plus proche de
  // ses quatre coins (penché et un peu biaisé comme lui).
  function livePlace(mine) {
    const box = mine.canvas.getBoundingClientRect();
    const host = mine.stage.getBoundingClientRect();
    if (mine.big) mine.catcher.hidden = true;
    // Tant que le live ne tourne pas (Twitch attend souvent un clic), un grand « ▶ » lisible cache son message minuscule.
    mine.cover.hidden = mine.playing;
    mine.holder.style.pointerEvents = mine.online ? "auto" : "none";
    // Grand écran : le même lecteur (sans le recharger), à plat au milieu de la scène, à sa vraie taille
    // pour rester net, avec ses propres commandes Twitch.
    if (mine.big) {
      const width = Math.min(box.width * 0.86, box.height * 0.8 * 16 / 9);
      const height = width * 9 / 16;
      Object.assign(mine.holder.style, {
        left: `${box.left - host.left + (box.width - width) / 2}px`,
        top: `${box.top - host.top + (box.height - height) / 2}px`,
        width: `${width}px`,
        height: `${height}px`,
        transform: "none",
        zIndex: "6",
        borderRadius: "12px",
        boxShadow: "0 0 0 2px rgba(255, 95, 180, .7), 0 24px 70px rgba(0, 0, 0, .7)",
      });
      Object.assign(mine.frame.style, { width: `${width}px`, height: `${height}px`, transform: "none" });
      mine.frame.querySelector("iframe")?.setAttribute("style", "width:100%;height:100%;border:0");
      mine.placed = "";
      return;
    }
    // Sous la toile (trouée) quand le moteur le permet, pour que les persos passent devant ; sinon par-dessus.
    const under = holed();
    mine.stage.classList.toggle("has-screen", under);
    Object.assign(mine.holder.style, { zIndex: under ? "" : "1", borderRadius: "2px", boxShadow: "none" });
    if (!under) mine.canvas.style.pointerEvents = "";
    mine.frame.querySelector("iframe")?.setAttribute("style", "width:100%;height:100%;border:0");
    const kx = box.width / W;
    const ky = box.height / H;
    const quad = airMix > 0.01 ? inset(screenQuad(lastT), SKY_SCREEN.bezel) : LIVE.quad;
    const [tl, tr, br, bl] = quad.map(([x, y]) => [box.left - host.left + P(x) * kx, box.top - host.top + P(y) * ky]);
    const u = [(tr[0] - tl[0] + br[0] - bl[0]) / 2, (tr[1] - tl[1] + br[1] - bl[1]) / 2];
    const v = [(bl[0] - tl[0] + br[0] - tr[0]) / 2, (bl[1] - tl[1] + br[1] - tr[1]) / 2];
    const center = [(tl[0] + tr[0] + br[0] + bl[0]) / 4, (tl[1] + tr[1] + br[1] + bl[1]) / 4];
    const width = Math.hypot(...u);
    const height = Math.hypot(...v);
    // Rien n'a bougé : on ne touche pas au lecteur (chaque retouche refait la mise en page de la page).
    const key = [tl, tr, br, bl].flat().map(Math.round).join() + mine.playing + under;
    if (key === mine.placed) return;
    mine.placed = key;
    Object.assign(mine.holder.style, {
      left: `${center[0] - (u[0] + v[0]) / 2}px`,
      top: `${center[1] - (u[1] + v[1]) / 2}px`,
      width: `${width}px`,
      height: `${height}px`,
      transform: `matrix(${u[0] / width}, ${u[1] / width}, ${v[0] / height}, ${v[1] / height}, 0, 0)`,
    });
    // Assez grand (l'écran volant) : le lecteur à sa vraie taille, donc net ; sinon Twitch veut au moins
    // 400 × 300 : on le fait à cette taille et on le réduit.
    const sharp = width >= 400 && height >= 225;
    // L'écran volant est assez grand pour qu'on clique directement sur le lecteur Twitch (son « Commencer à
    // regarder », sa lecture) : pas de grand écran au premier clic. Le petit panneau, lui, s'ouvre en grand.
    mine.catcher.hidden = sharp;
    const [pw, ph] = sharp ? [width, height] : LIVE.size;
    Object.assign(mine.frame.style, { width: `${pw}px`, height: `${ph}px` });
    const zoom = sharp ? 1 : Math.max(width / pw, height / ph);
    mine.frame.style.transform = `translate(${(width - pw * zoom) / 2}px, ${(height - ph * zoom) / 2}px) scale(${zoom})`;
    mine.cover.style.font = `800 ${Math.max(12, height * 0.13)}px/1.2 ${SIGN}`;
  }

  // Son : coupé tant qu'on n'a pas cliqué « Écouter », puis au volume de son curseur (gardé sur l'appareil).
  const LIVE_LEVEL = "monde-live-volume";
  function liveVolume(mine) {
    if (!mine.player || !mine.online) return;
    const volume = mine.level;
    const heard = mine.listening && volume > 0.01;
    if (heard === mine.heard && Math.abs(volume - mine.volume) < 0.01) return;
    mine.heard = heard;
    mine.volume = volume;
    mine.player.setVolume(volume);
    mine.player.setMuted(!heard);
  }

  function liveButton(mine) {
    mine.bar.hidden = !mine.online;
    mine.button.textContent = mine.listening ? "🔇 Couper" : "🔊 Écouter";
    mine.bigButton.textContent = mine.big ? "✕ Petit écran" : "📺 Grand écran";
    mine.slider.value = String(Math.round(mine.level * 100));
  }

  // Grand écran ou retour dans le panneau. En grand, on entend le live et on peut cliquer dans le lecteur
  // (Twitch y demande parfois un clic « Commencer à regarder » avant de diffuser).
  function liveBig(mine, big) {
    if (live !== mine || mine.big === big) return;
    mine.big = big;
    mine.shade.hidden = !big;
    if (big && mine.player) {
      mine.listening = true;
      mine.player.play();
    }
    mine.heard = null;
    liveButton(mine);
    livePlace(mine);
    liveVolume(mine);
  }

  function liveOnline(mine, online) {
    if (live !== mine || mine.online === online) return;
    mine.online = online;
    mine.holder.style.opacity = online ? "1" : "0";
    if (online) mine.player.play();
    else {
      mine.listening = false;
      mine.big = false;
      mine.playing = false;
      mine.shade.hidden = true;
      // Le lecteur coûte des centaines de Mo : hors ligne, on le range (liveTick redemandera).
      mine.player?.destroy();
      mine.player = null;
    }
    mine.heard = null;
    liveButton(mine);
    liveVolume(mine);
  }

  // En direct ou pas : le Kafmonde le sait (le serveur du jeu le demande pour tout le monde, WorldLive,
  // voir app.js) et le lecteur Twitch suit. Sans lui (hors ligne, autre chaîne pour essayer) : /api/live
  // de temps en temps. En direct d'après le serveur mais rien à l'écran : on relance au plus une fois par minute.
  function liveCheck(mine) {
    if (mine.online || document.hidden) return;
    const known = LIVE.channel === "kafkalino" ? window.WorldLive?.on : null;
    if (typeof known === "boolean") {
      if (known && !mine.player && Date.now() - mine.checked > LIVE_RELOAD) {
        mine.checked = Date.now();
        liveStart(mine);
      } else if (!known && mine.player) {
        mine.player.destroy();
        mine.player = null;
      }
      return;
    }
    if (Date.now() - mine.checked > (mine.player || mine.blind ? LIVE_RETRY : LIVE_ASK)) {
      mine.player?.destroy();
      mine.player = null;
      liveLoad(mine);
    }
  }

  // D'abord /api/live (une petite réponse, gardée 2 min par Cloudflare) : le lecteur Twitch ne se charge
  // que si la chaîne est en direct, ou si on ne sait pas. Hors ligne, rien n'est chargé.
  function liveLoad(mine) {
    mine.checked = Date.now();
    fetch(`/api/live?channel=${encodeURIComponent(LIVE.channel)}`)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((status) => {
        // Sans réponse claire, on charge le lecteur comme avant (et on redemande moins souvent).
        mine.blind = typeof status?.live !== "boolean";
        if (live !== mine || mine.player || status?.live === false) return;
        return liveStart(mine);
      });
  }

  // Une image nette sans faire ramer l'ordinateur : la meilleure qualité jusqu'à 720p (la « source » en
  // 1080p60 se décode lourdement pour un écran qui fait la moitié de la carte).
  function liveBest(player) {
    const list = (player.getQualities?.() || []).filter((q) => q.group && q.group !== "auto");
    const lines = (q) => parseInt(q.name, 10) || 0;
    const best = list.filter((q) => lines(q) && lines(q) <= 720).sort((a, b) => lines(b) - lines(a) || b.name.localeCompare(a.name))[0] || list.at(-1);
    if (best && player.getQuality?.() !== best.group) player.setQuality(best.group);
  }

  function liveStart(mine) {
    return loadTwitch()
      .then((Twitch) => {
        if (live !== mine) return;
        const [width, height] = LIVE.size;
        const player = new Twitch.Player(mine.frame, { channel: LIVE.channel, width, height, autoplay: true, muted: true, parent: [location.hostname] });
        mine.player = player;
        mine.playing = false;
        mine.bestLater?.forEach(clearTimeout);
        mine.bestLater = null;
        player.addEventListener(Twitch.Player.ONLINE, () => liveOnline(mine, true));
        player.addEventListener(Twitch.Player.PLAYING, () => {
          mine.playing = true;
          // Pas de changement de qualité au début : Twitch y passe souvent une pub, qu'un changement de
          // qualité fige. On attend qu'elle soit passée (jusqu'à une minute et demie).
          if (!mine.bestLater) mine.bestLater = [40, 100].map((s) => setTimeout(() => live === mine && mine.player === player && liveBest(player), s * 1000));
          liveOnline(mine, true);
        });
        player.addEventListener(Twitch.Player.OFFLINE, () => liveOnline(mine, false));
        player.addEventListener(Twitch.Player.ENDED, () => liveOnline(mine, false));
      })
      .catch(() => {});
  }

  function liveLeave() {
    if (!live) return;
    clearInterval(live.timer);
    live.bestLater?.forEach(clearTimeout);
    window.removeEventListener("resize", live.onResize);
    window.removeEventListener("monde-pan", live.onResize);
    live.player?.destroy();
    window.removeEventListener("keydown", live.onKey);
    window.removeEventListener("pointerdown", live.onFirst, true);
    window.removeEventListener("keydown", live.onFirst, true);
    window.removeEventListener("blur", live.onBlur);
    window.removeEventListener("focus", live.onFocus);
    live.stage.removeEventListener("pointermove", live.onHover);
    live.stage.classList.remove("has-screen");
    live.canvas.style.pointerEvents = "";
    live.holder.remove();
    live.bar.remove();
    live.shade.remove();
    live = null;
  }

  // Chaque seconde : on a quitté la carte (plus d'image depuis un moment, onglet visible) ? On range tout.
  function liveTick() {
    const mine = live;
    if (!mine) return;
    // Une autre fenêtre devant : le navigateur ne dessine plus le jeu, ce n'est pas un départ de la carte
    // (sinon le live serait détruit, donc en pause au retour).
    if (!document.hidden && document.hasFocus() && performance.now() - liveSeen > 2500) return liveLeave();
    livePlace(mine);
    liveVolume(mine);
    liveCheck(mine);
  }

  function liveEnter() {
    const stage = document.getElementById("mondeStage");
    const canvas = document.getElementById("mondeCanvas");
    if (!stage || !canvas) return;
    const holder = document.createElement("div");
    Object.assign(holder.style, { position: "absolute", overflow: "hidden", pointerEvents: "none", background: "#0e0e10", borderRadius: "2px", transformOrigin: "0 0", opacity: "0", transition: "opacity .8s" });
    const frame = document.createElement("div");
    Object.assign(frame.style, { position: "absolute", left: "0", top: "0", width: `${LIVE.size[0]}px`, height: `${LIVE.size[1]}px`, transformOrigin: "0 0" });
    // Dans le panneau, un clic sur le live l'ouvre en grand (le lecteur, trop petit, ne reçoit pas les clics).
    const catcher = document.createElement("div");
    catcher.title = "Regarder en grand";
    Object.assign(catcher.style, { position: "absolute", inset: "0", cursor: "zoom-in" });
    const cover = document.createElement("div");
    cover.textContent = "▶ Clique pour lancer le live";
    Object.assign(cover.style, { position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 6%", textAlign: "center", background: "rgba(14, 10, 22, .92)", color: "#ffe9f4", textShadow: "0 0 12px rgba(255, 80, 190, .8)" });
    catcher.append(cover);
    holder.append(frame, catcher);
    // Avant la toile : sans z-index, la toile passe devant (écran sous le trou) ; avec, il passe devant elle.
    canvas.before(holder);
    // Le voile derrière le grand écran : un clic dessus le referme.
    const shade = document.createElement("div");
    shade.hidden = true;
    Object.assign(shade.style, { position: "absolute", inset: "0", zIndex: "5", background: "rgba(8, 4, 16, .72)", cursor: "zoom-out" });
    holder.before(shade);
    // Les commandes : écouter / couper, le volume du live, grand écran. En haut à gauche : en bas, elles
    // cachaient le tchat ; au milieu, l'état de la connexion.
    const bar = document.createElement("div");
    bar.hidden = true;
    Object.assign(bar.style, { position: "absolute", top: "12px", left: "12px", zIndex: "7", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", maxWidth: "calc(100% - 24px)" });
    const tool = (tag) => {
      const node = document.createElement(tag);
      node.className = "monde-screen-sound";
      Object.assign(node.style, { position: "static", transform: "none" });
      return node;
    };
    const button = tool("button");
    button.type = "button";
    const slider = tool("input");
    Object.assign(slider, { type: "range", min: "0", max: "100", step: "1", title: "Volume du live" });
    Object.assign(slider.style, { width: "120px", padding: "8px 10px", accentColor: "#ff5fb4" });
    const bigButton = tool("button");
    bigButton.type = "button";
    bar.append(button, slider, bigButton);
    stage.appendChild(bar);
    let level = 0.8;
    try { level = Math.min(1, Math.max(0, Number(localStorage.getItem(LIVE_LEVEL) ?? 0.8))); } catch {}
    const mine = { stage, canvas, holder, frame, catcher, cover, shade, bar, button, slider, bigButton, player: null, online: false, playing: false, listening: false, big: false, level, heard: null, volume: -1, checked: 0 };
    live = mine;
    button.addEventListener("click", () => {
      if (live !== mine || !mine.player) return;
      mine.listening = !mine.listening;
      mine.muted = !mine.listening;
      mine.player.play();
      liveButton(mine);
      liveVolume(mine);
    });
    // Le navigateur ne laisse pas une page jouer du son avant un geste : le premier clic ou la première
    // touche dans le jeu allume le son du live (sauf si on l'a coupé soi-même).
    mine.onFirst = () => {
      if (live !== mine || mine.listening || mine.muted || !mine.player || !mine.online) return;
      mine.listening = true;
      mine.player.play();
      liveButton(mine);
      liveVolume(mine);
    };
    window.addEventListener("pointerdown", mine.onFirst, true);
    window.addEventListener("keydown", mine.onFirst, true);
    // Un clic dans le lecteur Twitch ne passe pas par la page, mais lui retire le focus : c'est aussi un
    // premier geste. Puis on rend le clavier au jeu (sinon les flèches iraient au lecteur).
    mine.onBlur = () => setTimeout(() => {
      const frame = document.activeElement;
      if (live !== mine || !(frame instanceof HTMLIFrameElement) || !mine.holder.contains(frame)) return;
      mine.onFirst();
      setTimeout(() => frame.blur(), 300);
    }, 0);
    window.addEventListener("blur", mine.onBlur);
    // Retour d'une autre fenêtre : le jeu se redessine, ce n'était pas un départ de la carte.
    mine.onFocus = () => (liveSeen = performance.now());
    window.addEventListener("focus", mine.onFocus);
    // Écran sous la toile : la souris au-dessus de l'écran laisse passer les clics jusqu'au lecteur Twitch.
    mine.onHover = (event) => {
      if (live !== mine) return;
      const box = holder.getBoundingClientRect();
      const over = holed() && mine.online && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      canvas.style.pointerEvents = over ? "none" : "";
    };
    stage.addEventListener("pointermove", mine.onHover);
    slider.addEventListener("input", () => {
      if (live !== mine) return;
      mine.level = Number(slider.value) / 100;
      try { localStorage.setItem(LIVE_LEVEL, String(mine.level)); } catch {}
      if (mine.level > 0.01 && !mine.listening && mine.player) {
        mine.listening = true;
        mine.player.play();
      }
      liveButton(mine);
      liveVolume(mine);
    });
    bigButton.addEventListener("click", () => liveBig(mine, !mine.big));
    catcher.addEventListener("click", () => liveBig(mine, true));
    shade.addEventListener("click", () => liveBig(mine, false));
    mine.onKey = (event) => {
      if (event.key === "Escape" && mine.big) liveBig(mine, false);
    };
    window.addEventListener("keydown", mine.onKey);
    mine.onResize = () => livePlace(mine);
    window.addEventListener("resize", mine.onResize);
    // Téléphone debout : la toile glisse avec mon perso (app.js, panCamera), le live la suit.
    window.addEventListener("monde-pan", mine.onResize);
    mine.timer = setInterval(liveTick, 1000);
    livePlace(mine);
    liveCheck(mine);
  }

  // Appelé à chaque image tant qu'on est à Kafville.
  function liveFrame() {
    liveSeen = performance.now();
    if (!live) liveEnter();
    else if (airMix > 0 && airMix < 1) livePlace(live);
  }

  // ---------- Trésors enterrés, vus en coupe dans la terre ----------

  const HOLLOW = "rgba(70, 35, 12, .3)";
  // Galerie du ver de terre (il s'y promène, voir worm).
  const WORM_PATH = spline([[1445, 905], [1480, 896], [1515, 900], [1550, 886], [1585, 878]], 6);
  const WORM = WORM_PATH.map(([x, y]) => [P(x), P(y)]);
  const WORM_LEN = [0];
  for (let i = 1; i < WORM.length; i += 1) WORM_LEN.push(WORM_LEN[i - 1] + Math.hypot(WORM[i][0] - WORM[i - 1][0], WORM[i][1] - WORM[i - 1][1]));

  function buried(c) {
    // L'étiquette Immigré Production sur le vinyle, et une vraie pièce Kafpoints.
    c.save();
    c.beginPath();
    const [vx, vy] = VINYL;
    c.arc(vx, vy, 15.5, 0, TAU);
    c.fillStyle = "#120c10";
    c.fill();
    if (IMG.ip) {
      c.save();
      c.clip();
      Maps.imageCover(c, IMG.ip, vx - 15.5, vy - 15.5, 31, 31, 0.45);
      c.restore();
    }
    c.lineWidth = 2;
    c.strokeStyle = "#ffd23e";
    c.stroke();
    c.restore();
    Art.kafCoin(c, KAFCOIN[0], KAFCOIN[1], KAFCOIN[2]);
    stroke(c, WORM_PATH, { width: 18, color: HOLLOW });
  }
  // Le vinyle (le centre de son étiquette) et la pièce enterrés.
  const VINYL = [160, 817];
  const KAFCOIN = [1571, 827, 24.5];

  // ---------- Ce qui bouge ----------

  const BUTTERFLIES = [{ x: P(520), y: P(600), color: "#ff5c8a" }, { x: P(1185), y: P(630), color: "#ff9ccf" }, { x: P(300), y: P(545), color: "#c77dff" }].map((b) => ({ ...b, home: [b.x, b.y], vx: 0, vy: 0, flee: 0 }));
  // L'oiseau sur la boule du haut de la couronne.
  const BIRD = Props.perchedBird([P(242), P(138)], { flee: [180, -120], back: [-30, 80] });

  // La grenouille, casquette vissée, entre la mare et l'arbre.
  const FROGS = [window.WorldFrogs.create({ spots: [1150, 1185, 1220].map((x) => [P(x), gy(P(x))]), ground: gy, range: [P(1138), P(1236)], hat: "cap", lines: ["bienvenue à Kafville", "t'as tapé !présent ?", "le Bon Roi te regarde", "la Kafboîte, c'est à droite"] })];

  // Le décibelmètre mesure le bruit qu'on fait autour de lui (il n'a rien à voir avec la roue du
  // kaf'rageux, en dessous) : un fond calme qui respire, puis chacun ajoute son bruit, d'autant plus
  // qu'il est près. Passer, courir, sauter, retomber, danser, plonger, parler (ÉCRIRE EN MAJUSCULES
  // crie bien plus fort, les « ! » en rajoutent), un smiley, un son de la soundboard. Bulles, sons et
  // gestes sont partagés : tout le monde voit à peu près le même chiffre.
  const METER_X = P((METER.x1 + METER.x2) / 2);
  const HEARING = 460;
  let decibels = 40;
  let fanfareAt = -Infinity;
  let peak = { value: 40, at: 0 };

  // Au moins 4 lettres, presque toutes en capitales.
  function shouting(text) {
    const letters = [...text.replace(/[^\p{L}]/gu, "")];
    if (letters.length < 4) return false;
    return letters.filter((ch) => ch !== ch.toLowerCase()).length / letters.length > 0.7;
  }

  // Les dates des bulles, smileys et sons sont en millisecondes (performance.now()), celles du corps en
  // secondes (son horloge à lui).
  function noiseOf(person, now) {
    const body = person.body;
    const near = clamp(1 - Math.hypot(body.x - METER_X, (body.y - gy(METER_X)) * 0.8) / HEARING, 0, 1);
    if (!near) return 0;
    const since = (time) => (time ? body.time - time : 99);
    let level = 3;
    if (body.ground && Math.abs(body.vx) > 60) level += 5;
    if (body.vy < -250) level += 10;
    if (since(body.landed) < 0.25) level += 9;
    if (body.dance) level += 10;
    if (since(body.splashed) < 0.6) level += 14;
    for (const bubble of person.bubbles || []) {
      const age = (now - bubble.at) / 1000;
      if (age > 4) continue;
      const bangs = Math.min(3, (bubble.text.match(/!/g) || []).length) * 3;
      level += ((shouting(bubble.text) ? 36 : 14) + bangs) * Math.exp(-age / 1.4);
    }
    if (person.emote) level += 6 * Math.exp(-(now - person.emote.at) / 1200);
    if (person.sound) level += 30 * Math.exp(-(now - person.sound.at) / 1400);
    return level * near;
  }

  // Comme un vrai : il monte d'un coup et redescend doucement ; le trait du maximum reste 2 s.
  function decibelUpdate(t, dt, crowd) {
    const now = performance.now();
    let target = 40 + Math.sin(t * 0.7) * 2.5 + Math.sin(t * 2.3) * 1.2;
    for (const person of crowd) target += noiseOf(person, now);
    target = Math.min(target, 130);
    decibels += (target - decibels) * Math.min(1, dt * (target > decibels ? 7 : 1.6));
    // Une seconde de note tenue, sans écraser un cri plus fort de la foule.
    if (t >= fanfareAt && t < fanfareAt + 1) decibels = Math.max(decibels, 108);
    if (decibels >= peak.value || t - peak.at > 2) peak = { value: decibels, at: t };
  }

  const SEGMENTS = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
  const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  function sevenSeg(c, digit, x, y, w, h, on, off) {
    const lit = digit === null ? "" : DIGITS[digit];
    c.lineCap = "round";
    c.lineWidth = 5;
    for (const [name, [ax, ay, bx, by]] of Object.entries(SEGMENTS)) {
      const flat = ay === by;
      c.strokeStyle = lit.includes(name) ? on : off;
      c.beginPath();
      c.moveTo(x + ax * w + (flat ? 3.5 : 0), y + (ay * h) / 2 + (flat ? 0 : 3.5));
      c.lineTo(x + bx * w - (flat ? 3.5 : 0), y + (by * h) / 2 - (flat ? 0 : 3.5));
      c.stroke();
    }
    c.lineCap = "butt";
  }

  // Dessiné pour un écran de 135 de large, ramené à celui de l'image.
  function decibelDisplay(c, t) {
    c.save();
    c.translate(SCREEN.x1, SCREEN.y1);
    c.scale((SCREEN.x2 - SCREEN.x1) / 135, (SCREEN.x2 - SCREEN.x1) / 135);
    decibelFace(c, t);
    c.restore();
  }
  function decibelFace(c, t) {
    const value = Math.round(decibels);
    const loud = value >= 100;
    const [x1, x2, y1] = [0, 135, 0];
    centered(c, `800 10px ${SIGN}`, loud && Math.floor(t * 6) % 2 === 0 ? "#ff3b3b" : "#ff9ccf");
    c.fillText(loud ? "TROP FORT !!!" : "DÉCIBELMÈTRE", (x1 + x2) / 2, y1 + 8);
    const digits = String(value).padStart(3, " ").split("").map((ch) => (ch === " " ? null : Number(ch)));
    digits.forEach((digit, i) => sevenSeg(c, digit, x1 + 10 + i * 28, y1 + 17, 20, 34, "#ff2a2a", "rgba(255, 42, 42, .1)"));
    centered(c, `800 15px ${SIGN}`, "#ff2a2a");
    c.fillText("dB", x2 - 17, y1 + 44);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = `rgba(255, 30, 30, ${0.06 + (value / 130) * 0.08})`;
    c.fillRect(x1 + 6, y1 + 14, 92, 40);
    c.restore();
    // Barre de niveau, du vert au rouge, et le trait du maximum.
    const segment = (db) => Math.round(((clamp(db, 35, 125) - 35) / 90) * 14);
    const lit = segment(value);
    const top = segment(peak.value) - 1;
    for (let i = 0; i < 14; i += 1) {
      c.fillStyle = i < lit || (i === top && top >= lit) ? `hsl(${120 - i * 9}, 95%, 55%)` : "rgba(255, 255, 255, .08)";
      c.fillRect(x1 + 8 + i * 8.6, y1 + 55, 6.2, 5);
    }
  }

  // La roue du kaf'rageux : elle tourne doucement, toutes les 30 s elle se lance toute seule (même tirage
  // pour tous), et ↓ devant la lance aussitôt (voir wheelUse). Chaque lancer part de là où elle est et
  // s'arrête sur l'angle tiré : chez tout le monde, la même case.
  const WHEEL_SLOTS = [["OUIN", "#ffd23e"], ["KEUR", "#ff4fa3"], ["PRISON", "#8e69ff"], ["LOVE", "#ff9ccf"], ["KAFWAR", "#62d9ff"], ["CHOUINE", "#ff6a3d"]];
  const SPIN_EVERY = 30;
  const SPIN_TIME = 6;
  const DRIFT = 0.04;
  const stopAngle = (n) => seeded(n * 7919 + 13)() * TAU;
  let spin = null;
  let spinRound = null;
  function wheelAngle(t) {
    if (!spin) return stopAngle(Math.floor(t / SPIN_EVERY) - 1) + (t % SPIN_EVERY) * DRIFT;
    const phase = t - spin.at;
    if (phase >= SPIN_TIME) return spin.to + (phase - SPIN_TIME) * DRIFT;
    const k = Math.max(0, phase) / SPIN_TIME;
    return spin.from + (spin.to - spin.from) * (1 - (1 - k) ** 3);
  }
  const wheelSpinning = (t) => Boolean(spin && t - spin.at < SPIN_TIME);
  function spinTo(t, target, by) {
    const from = wheelAngle(t);
    spin = { from, to: from + 4 * TAU + ((((target - from) % TAU) + TAU) % TAU), at: t, by, told: false };
  }
  // La case sous le curseur (en haut) quand la roue est à l'angle a.
  function slotAt(a) {
    const local = ((((-Math.PI / 2 - a) % TAU) + TAU) % TAU);
    return WHEEL_SLOTS[Math.floor(local / (TAU / WHEEL_SLOTS.length)) % WHEEL_SLOTS.length];
  }
  // Le lancer des 30 s, sauf si quelqu'un vient de la lancer ; à la fin d'un lancer à la main, la case
  // gagnée s'affiche sur la roue.
  const WHEEL_SOUND = { OUIN: "honk", KEUR: "jackpot", PRISON: "buzzer", LOVE: "jackpot", KAFWAR: "clong", CHOUINE: "honk" };
  function wheelUpdate(t) {
    const n = Math.floor(t / SPIN_EVERY);
    if (spinRound !== null && n !== spinRound && (!spin || t - spin.at > SPIN_EVERY - SPIN_TIME)) spinTo(t, stopAngle(n), null);
    spinRound = n;
    if (spin?.by && !spin.told && t - spin.at >= SPIN_TIME) {
      spin.told = true;
      const [label, color] = slotAt(spin.to);
      note("wheel", P(WHEEL.x), P(WHEEL.y) + 14, `${label} !`, t, { big: true, color, dur: 3.2 });
      sfx(WHEEL_SOUND[label], WHEEL.x, WHEEL.y);
      if (label === "PRISON") jailShake(t, "encore un pour le cachot !");
    }
  }

  // Le disque est redessiné par-dessus celui de l'image (même rayon), le cerceau rose reste celui de l'image.
  function wheel(c, t) {
    const { x, y, r } = WHEEL;
    const angle = wheelAngle(t);
    const slice = TAU / WHEEL_SLOTS.length;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    WHEEL_SLOTS.forEach(([label, color], i) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, i * slice, (i + 1) * slice);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
      c.save();
      c.rotate((i + 0.5) * slice);
      c.font = `800 ${label.length > 5 ? 7.5 : 9}px ${SIGN}`;
      c.textAlign = "right";
      c.textBaseline = "middle";
      c.fillStyle = INK;
      c.fillText(label, r - 4, 0);
      c.restore();
    });
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
    paint(c, circlesPath([[x, y, 7.5]]), { fill: "#ffd23e", dark: "rgba(150, 90, 0, .5)", light: "rgba(255, 250, 200, .85)", shine: [2, 2], line: 2.2, heavy: false });
    // Le curseur rose en haut (il tressaute quand les cases défilent), posé sur celui de l'image.
    const tick = wheelSpinning(t) ? Math.abs(Math.sin((angle * WHEEL_SLOTS.length) / 2)) * 0.16 : 0;
    c.save();
    c.translate(x, WHEEL.tip);
    c.rotate(tick);
    paint(c, [[-12.5, 0], [12.5, 0], [0, 25]], { fill: "#ff3d93", dark: "rgba(140, 10, 70, .45)", light: "rgba(255, 220, 240, .6)", line: 2.4, heavy: false });
    c.restore();
  }

  // Les ampoules du Love : culot en laiton, filament en cœur ; elles se balancent un peu au bout du crochet.
  // ↓ au pied d'un lampadaire : son ampoule s'allume (un moment, le jour), se balance et lâche des cœurs.
  const lampAt = [-99, -99];
  const lampLit = (i, t) => t - lampAt[i] < 15;
  const bulbAngle = (t, i) => {
    const since = t - lampAt[i];
    const kick = since >= 0 && since < 4 ? 0.4 * Math.exp(-since * 1.2) * Math.sin(since * 7) : 0;
    return Math.sin(t * 1.3 + i * 2) * 0.08 + kick;
  };
  function bulbCenter([x, y], t, i) {
    const a = bulbAngle(t, i);
    return [x - Math.sin(a) * 26, y + Math.cos(a) * 26];
  }
  function loveBulb(c, [x, y], t, i, lit) {
    c.save();
    c.translate(x, y);
    c.rotate(bulbAngle(t, i));
    stroke(c, [[0, -2], [0, 9]], { width: 3, color: INK, inner: "#3a2140", innerWidth: 1.4 });
    paint(c, hand([[-5, 8], [5, 8], [5.5, 15], [-5.5, 15]], { seed: 7 + i, amp: 0.2 }), { fill: "#c9a24a", light: "rgba(255, 240, 180, .6)", shine: [1, 1], line: 1.8, heavy: false });
    c.beginPath();
    c.arc(0, 27, 12.5, 0, TAU);
    c.fillStyle = lit ? "rgba(255, 150, 215, .9)" : "rgba(255, 225, 245, .45)";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    // Le filament en cœur.
    c.beginPath();
    c.moveTo(-2.5, 15);
    c.lineTo(-2, 22);
    c.moveTo(2.5, 15);
    c.lineTo(2, 22);
    c.strokeStyle = "rgba(90, 40, 70, .6)";
    c.lineWidth = 1;
    c.stroke();
    if (lit) {
      baked(c, "bulb-heart", [-9, 21, 18, 13], (g) => {
        heart(g, 0, 28, 6);
        g.strokeStyle = "#fff6fc";
        g.lineWidth = 2.2;
        g.shadowColor = "#ffffff";
        g.shadowBlur = 5;
        g.stroke();
      });
    } else {
      heart(c, 0, 28, 6);
      c.strokeStyle = "#ff4fb4";
      c.lineWidth = 1.8;
      c.stroke();
    }
    c.beginPath();
    c.ellipse(-5, 21, 2.6, 4.4, 0.5, 0, TAU);
    c.fillStyle = lit ? "rgba(255, 255, 255, .55)" : "rgba(255, 255, 255, .7)";
    c.fill();
    c.restore();
  }

  // Deux lanternes de fer de part et d'autre de l'arche de l'Appartakaf : éteintes le jour, une vraie
  // flamme la nuit. ↓ dessous : le jour on l'allume un moment, la nuit la flamme s'emballe.
  const LANTERNS = [[176, 432], [320, 432]];
  const lanternAt = [-99, -99];
  const lanternLit = (i, t) => t - lanternAt[i] < 30;
  const lanternBoost = (i, t) => clamp(1 - (t - lanternAt[i]) / 3, 0, 1) * 0.7;
  function lantern(c, [x, y], t, i, lit) {
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    const iron = "#3a2742";
    // La patte fixée au mur et le crochet.
    c.fillStyle = iron;
    c.fillRect(-3.5, -24, 7, 6);
    stroke(c, [[0, -18], [0, -13]], { width: 2, color: INK });
    // Le toit pointu et sa boule.
    paint(c, [[-9, -6], [9, -6], [0, -15]], { fill: iron, line: 1.8, heavy: false });
    c.beginPath();
    c.arc(0, -15.5, 1.8, 0, TAU);
    c.fillStyle = iron;
    c.fill();
    // La cage vitrée.
    c.beginPath();
    c.rect(-6.5, -6, 13, 15);
    if (lit) {
      const inside = c.createRadialGradient(0, 4, 1, 0, 3, 11);
      inside.addColorStop(0, "#fff4c8");
      inside.addColorStop(1, "#ffb347");
      c.fillStyle = inside;
    } else c.fillStyle = "rgba(255, 238, 196, .8)";
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = INK;
    c.stroke();
    // La bougie, et sa flamme la nuit.
    c.fillStyle = "#fff6ea";
    c.fillRect(-1.6, 3, 3.2, 5.5);
    if (lit) {
      const f = flame(t, i) * (1 + lanternBoost(i, t));
      c.save();
      c.translate(0, 3);
      c.scale(f, 1.1 * f + 0.1 * Math.sin(t * 17 + i));
      baked(c, "flame", [-3, -7, 6, 7], (g) => {
        g.beginPath();
        g.moveTo(0, -6.5);
        g.quadraticCurveTo(3, -2, 0, 0);
        g.quadraticCurveTo(-3, -2, 0, -6.5);
        g.fillStyle = "#fff8d0";
        g.shadowColor = "#ffa630";
        g.shadowBlur = 6;
        g.fill();
      });
      c.restore();
    }
    // Les montants, devant la flamme, et le pied.
    stroke(c, [[0, -6], [0, 2]], { width: 1.2, color: INK });
    paint(c, [[-7.5, 9], [7.5, 9], [4, 13], [-4, 13]], { fill: iron, line: 1.6, heavy: false });
    c.restore();
  }

  // La trappe du chemin de ronde, entre la tour du Bon Roi et la tourelle de droite : elle descend à la
  // Kafkuisine (on en ressort par son Velux). Le haut d'une échelle, le couvercle relevé, un peu de
  // vapeur de la cuisine ; la nuit, la lumière de la cuisine monte du trou. Le couvercle claque quand
  // quelqu'un y descend.
  const HATCH = { x: 330, y: 362, w: 30 };
  let hatchAt = -99;
  function hatch(c, t) {
    const wood = "#9b6238";
    const dark = "#6e4226";
    c.save();
    c.translate(HATCH.x, HATCH.y);
    c.lineJoin = "round";
    c.lineCap = "round";
    // La vapeur de la cuisine, derrière tout le reste.
    for (let i = 0; i < 3; i += 1) {
      const k = (t * 0.32 + i / 3) % 1;
      c.beginPath();
      c.arc(Math.sin(k * 5 + i * 2) * 4, -4 - k * 34, 2.5 + k * 4.5, 0, TAU);
      c.fillStyle = `rgba(255, 255, 255, ${(0.42 * Math.sin(k * Math.PI)).toFixed(3)})`;
      c.fill();
    }
    // La bouche de la trappe, vue d'un peu au-dessus, avec son cadre de bois.
    c.beginPath();
    c.ellipse(0, 0, 13.5, 4.2, 0, 0, TAU);
    c.fillStyle = "#2a1626";
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = dark;
    c.stroke();
    // Le haut de l'échelle qui sort du trou.
    for (const x of [-5.5, 5.5]) paint(c, [[x - 1.3, 2], [x + 1.3, 2], [x + 1.3, -15], [x - 1.3, -15]], { fill: wood, line: 1.3, heavy: false });
    for (const y of [-2.5, -10]) paint(c, [[-5, y - 1], [5, y - 1], [5, y + 1], [-5, y + 1]], { fill: "#c08a55", line: 1.1, heavy: false });
    // Le couvercle relevé, charnière à droite ; il bat un moment quand on passe.
    const since = t - hatchAt;
    const kick = since < 1.6 ? 0.45 * Math.exp(-since * 2.6) * Math.sin(since * 16) : 0;
    c.save();
    c.translate(12.5, -0.5);
    c.rotate(1.85 + kick);
    paint(c, [[-26, -2.6], [0, -2.6], [0, 2.6], [-26, 2.6]], { fill: wood, line: 1.6, heavy: false });
    stroke(c, [[-17.5, -2.4], [-17.5, 2.4]], { width: 0.9, color: dark });
    stroke(c, [[-9, -2.4], [-9, 2.4]], { width: 0.9, color: dark });
    c.fillStyle = "#3a2742";
    c.fillRect(-5.5, -3, 3.2, 6);
    c.beginPath();
    c.arc(-21, -4.6, 2, 0, TAU);
    c.lineWidth = 1.2;
    c.strokeStyle = "#3a2742";
    c.stroke();
    c.restore();
    c.restore();
  }

  // La grille au sol devant le cachot : elle descend aux Oubliettes du Bon Roi (on en remonte par leur
  // échelle). Elle claque quand quelqu'un y passe, et le prisonnier secoue ses barreaux ; la nuit, la
  // lueur des torches monte entre les barres.
  const GRATE = { x: 132, y: 591, w: 40 };
  let grateAt = -99;
  function grate(c, t) {
    const iron = "#56506a";
    const since = t - grateAt;
    const jolt = since < 1.2 ? Math.abs(Math.sin(since * 14)) * 2.6 * Math.exp(-since * 3) : 0;
    c.save();
    c.translate(GRATE.x, GRATE.y + 1);
    c.lineCap = "round";
    // Le rebord de pierre et le trou, vus d'un peu au-dessus.
    c.beginPath();
    c.ellipse(0, 0, 21, 7, 0, 0, TAU);
    c.fillStyle = "#c79ab8";
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = "#3a2742";
    c.stroke();
    c.beginPath();
    c.ellipse(0, 0.5, 16.5, 5, 0, 0, TAU);
    c.fillStyle = "#1d1222";
    c.fill();
    // La grille, qui saute un peu quand on passe.
    c.translate(0, -jolt);
    for (const x of [-11, -5.5, 0, 5.5, 11]) {
      const h = 5 * Math.sqrt(1 - (x / 16.5) ** 2);
      stroke(c, [[x, -h + 0.5], [x, h + 0.5]], { width: 1.8, color: iron });
    }
    stroke(c, [[-15.6, 0.5], [15.6, 0.5]], { width: 1.6, color: iron });
    c.beginPath();
    c.ellipse(0, 0.5, 16.5, 5, 0, 0, TAU);
    c.lineWidth = 2;
    c.strokeStyle = iron;
    c.stroke();
    c.restore();
  }

  // Une guirlande d'ampoules en festons sous les créneaux du château : pastel le jour, la nuit elles
  // s'allument (or et rose) et scintillent chacune à son rythme.
  const GARLAND_HOOKS = [8, 72, 136, 200, 264, 328, 392, 440].map((x) => [x, x < 300 ? 382 : 384]);
  const GARLAND = [];
  for (let i = 1; i < GARLAND_HOOKS.length; i += 1) {
    const [a, b] = [GARLAND_HOOKS[i - 1], GARLAND_HOOKS[i]];
    const sag = 7 + (b[0] - a[0]) * 0.03;
    const at = (k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + sag * 4 * k * (1 - k)];
    GARLAND.push({ a, b, sag, bulbs: (b[0] - a[0] > 40 ? [0.25, 0.5, 0.75] : [0.5]).map(at) });
  }
  function garland(c, t, lit) {
    if (!lit) {
      c.beginPath();
      for (const { a, b, sag } of GARLAND) {
        c.moveTo(a[0], a[1]);
        c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2, b[0], b[1]);
      }
      c.lineWidth = 1.3;
      c.strokeStyle = "rgba(40, 20, 40, .85)";
      c.stroke();
    }
    let n = 0;
    for (const { bulbs } of GARLAND) {
      for (const [x, y] of bulbs) {
        const warm = n % 2 === 0;
        const twinkle = 0.7 + 0.3 * Math.sin(t * (1.3 + (n % 5) * 0.37) + n * 1.7);
        if (lit) {
          c.save();
          c.globalAlpha *= twinkle;
          glow(c, x, y + 2, 9, 0.6, warm ? WARM_LIGHT : PINK_LIGHT);
          c.restore();
        }
        c.beginPath();
        c.ellipse(x, y + 2.4, 2.4, 3, 0, 0, TAU);
        c.fillStyle = lit ? (warm ? "#fff2c2" : "#ffd6ef") : warm ? "#ffe7a6" : "#ffc2e2";
        c.fill();
        if (!lit) {
          c.lineWidth = 0.9;
          c.strokeStyle = INK;
          c.stroke();
        }
        n += 1;
      }
    }
  }

  // Les yeux du prisonnier, qui clignent au fond du cachot. ↓ devant : il agrippe les barreaux, les
  // secoue et réclame (voir jailUse). La nuit, il dort (le même qu'aux Oubliettes) : yeux fermés.
  let jail = null;
  const jailAsleep = (t) => Boolean(window.WorldSky?.asleep("prisonnier", t));
  function prisoner(c, t) {
    const since = jail ? t - jail.at : 99;
    const shaking = since >= 0 && since < 1.4;
    const shake = shaking ? Math.sin(since * 38) * 1.6 * (1 - since / 1.4) : 0;
    const blink = !shaking && (t % 4.3 < 0.15 || (jailAsleep(t) && since > 4));
    const look = shaking ? 0 : Math.sin(t * 0.6) * 4;
    c.fillStyle = "#ffe36b";
    for (const dx of [-7, 7]) {
      c.beginPath();
      c.ellipse(132 + dx + look + shake, 476, 3.4, blink ? 0.7 : shaking ? 4 : 3.4, 0, 0, TAU);
      c.fill();
    }
    if (!shaking) return;
    // Ses deux mains sur les barreaux.
    for (const hx of [121, 143]) {
      c.beginPath();
      c.ellipse(hx + shake, 490, 3.6, 4.4, 0, 0, TAU);
      c.fillStyle = "#f2d6b8";
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = INK;
      c.stroke();
    }
  }

  // Ampoules en chenillard (marquise de la Kafboîte, cadre du panneau du live). Le jour, des perles
  // allumées ou éteintes ; la nuit (par-dessus le voile), seulement les allumées : un point vif, un
  // petit halo serré. colors : [allumée, éteinte, teinte du halo] par ampoule, en boucle.
  function chaser(c, bulbs, t, { night, colors, step, size }) {
    bulbs.forEach(([x, y], i) => {
      const on = Math.floor(t * 6 + i * step + 300) % 3 === 0;
      if (night && !on) return;
      const [lit, dim, halo] = colors[i % colors.length];
      if (night) glow(c, x, y, size * 3, 0.6, halo);
      c.beginPath();
      c.arc(x, y, on ? size : size * 0.8, 0, TAU);
      c.fillStyle = on ? lit : dim;
      c.fill();
    });
  }
  const MARQUEE_COLORS = [["#ffe9f6", "#8e3f6c", [255, 90, 200]], ["#fff1b8", "#8a6a2a", [255, 200, 90]]];
  const BILLBOARD_COLORS = [["#ffe0f2", "#9a4a78", [255, 110, 210]]];
  const marqueeBulbs = (c, t, night) => chaser(c, MARQUEE_BULBS, t, { night, colors: MARQUEE_COLORS, step: -0.5, size: 2.8 });
  const billboardBulbs = (c, t, night) => chaser(c, BILLBOARD_BULBS, t, { night, colors: BILLBOARD_COLORS, step: 1, size: 3.4 });

  // Le néon « ♥ !love » planté sur le toit, allumé jour et nuit : un cadre en tube rose, le mot,
  // et le cœur qui bat (boum-boum). Plus vif la nuit.
  function loveSign(c, t, night) {
    const [ox, oy] = LOVE_SIGN;
    // Ses deux pieds, plantés dans l'herbe du toit.
    if (!night) for (const dx of [-22, 22]) stroke(c, [[ox + dx, oy + 10], [ox + dx, 491]], { width: 3.6, color: INK, inner: "#5a4a63", innerWidth: 1.8 });
    if (!night) paint(c, hand([[ox - 34, oy - 12], [ox + 34, oy - 13], [ox + 34, oy + 12], [ox - 34, oy + 13]], { seed: 91, amp: 0.3, round: 4 }), { fill: "#1d0d26", dark: "rgba(0,0,0,.4)", shadow: [2, 2], line: 2.4, heavy: false });
    const phase = t % 1.1;
    const beat = phase < 0.12 || (phase > 0.22 && phase < 0.34);
    // Le néon (cadre, cœur, « !love ») : quatre états seulement (jour ou nuit, cœur qui bat ou pas).
    const neon = (g) => {
      g.save();
      g.shadowColor = "#ff2fa8";
      g.shadowBlur = night ? 9 : 5;
      Art.roundRect(g, ox - 30, oy - 9, 60, 18, 6);
      g.lineWidth = 1.6;
      g.strokeStyle = night ? "#ffc6e8" : "#ff6fc4";
      g.stroke();
      heart(g, ox - 18, oy + 0.5, beat ? 5.6 : 4.6);
      g.fillStyle = night ? (beat ? "#ffffff" : "#ffc6e8") : beat ? "#ffb8e0" : "#ff4fb0";
      g.fill();
      centered(g, `800 14px ${SIGN}`, night ? "#fff0fa" : "#ffd0ec");
      g.fillText("!love", ox + 7, oy + 1.5);
      g.restore();
    };
    if (!fontReady()) return neon(c);
    baked(c, `love-${night}-${beat}`, [ox - 31, oy - 10, 62, 20], neon);
  }

  // Le son de la boîte à travers la porte : un coup de grosse caisse à 124 BPM (1 au coup, puis retombe).
  const clubKick = (t) => Math.exp(-((t * 124) / 60 % 1) * 5);

  // Les hublots de la porte : roses quand quelqu'un s'approche (la boîte est allumée derrière),
  // toujours roses la nuit, et ils battent avec la musique.
  function portholes(c, t, crowd, night) {
    if (!glass) return;
    const door = P(CLUB_DOOR.x);
    if (!night && !crowd.some((p) => Math.abs(p.body.x - door) < 40 && Math.abs(p.body.y - gy(door)) < 20)) return;
    c.save();
    c.globalAlpha *= 0.8 + 0.2 * clubKick(t);
    glass.portholes.forEach((piece) => drawPicked(c, piece));
    c.restore();
  }

  function clubLights(c, t, crowd) {
    marqueeBulbs(c, t, false);
    loveSign(c, t, false);
    portholes(c, t, crowd, false);
  }

  // La mare vivante : chaque flotteur à sa place du moment, ses ronds dans l'eau, et ce qu'on lui fait.
  const floatSeen = new WeakMap();
  function pondLife(c, t, dt, crowd) {
    const images = Maps.kafville?.img || {};
    for (const person of crowd) {
      const body = person.body;
      const x = body.x / K;
      const y = body.y / K;
      const was = floatSeen.get(person) || { landed: body.landed, bounced: body.bounced };
      const hit = body.landed !== was.landed || body.bounced !== was.bounced;
      floatSeen.set(person, { landed: body.landed, bounced: body.bounced });
      for (const f of FLOATERS) {
        const off = x - (f.cx + f.dx);
        // Dessus : il s'enfonce d'un coup. Dans l'eau contre lui : il s'écarte.
        if (hit && Math.abs(off) < (f.box[2] - f.box[0]) / 2 + 6 && Math.abs(y - f.line) < 46) {
          f.vdip += 70;
          f.vx += off * -0.6;
          f.rings.push(t);
          if (f.i === 0 && body.bounced !== was.bounced) window.KafRecits?.cue("kafville", "bouee", person);
        } else if (body.swim && Math.abs(off) < f.reach && y > f.line - 30) {
          const push = (1 - Math.abs(off) / f.reach) * 260 * dt;
          f.vx += (off > 0 ? -1 : 1) * push + (body.vx / K) * 0.5 * dt;
          if (!f.rings.length || t - f.rings[f.rings.length - 1] > 0.9) f.rings.push(t);
        }
      }
    }
    for (const f of FLOATERS) {
      // Deux ressorts amortis : la dérive de côté, l'enfoncement.
      f.vx += (-22 * f.dx - 3.2 * f.vx) * dt;
      f.dx = clamp(f.dx + f.vx * dt, -16, 16);
      f.vdip += (-60 * f.dip - 6 * f.vdip) * dt;
      f.dip = clamp(f.dip + f.vdip * dt, -5, 9);
      while (f.rings.length && t - f.rings[0] > 1.6) f.rings.shift();
      const [ix, iy, tilt] = idle(f, t);
      const w = f.box[2] - f.box[0];
      const h = f.box[3] - f.box[1];
      const x = f.cx + ix + f.dx;
      // Les ronds : un qui respire en permanence autour de lui, et ceux des chocs.
      c.save();
      c.lineWidth = 2;
      for (const born of [...f.rings, t - ((t * 0.32 + f.i * 0.37) % 1) * 1.6]) {
        const k = (t - born) / 1.6;
        if (k < 0 || k > 1) continue;
        c.beginPath();
        c.ellipse(x, f.line + 1, w * 0.46 + k * w * 0.42, h * 0.13 + k * h * 0.2, 0, 0, TAU);
        c.strokeStyle = `rgba(255, 255, 255, ${(f.rings.includes(born) ? 0.75 : 0.4) * (1 - k)})`;
        c.stroke();
      }
      c.restore();
      floater(c, f, t);
    }
  }
  // Un flotteur, là où il en est (coordonnées de l'illustration).
  function floater(c, f, t) {
    const image = Maps.kafville?.img?.[f.art];
    if (!image) return;
    const [ix, iy, tilt] = idle(f, t);
    const w = f.box[2] - f.box[0];
    const h = f.box[3] - f.box[1];
    c.save();
    c.translate(f.cx + ix + f.dx, f.cy + iy + f.dip);
    c.rotate(tilt + f.vx * 0.004 + f.vdip * 0.0016);
    c.drawImage(image, -w / 2, -h / 2, w, h);
    c.restore();
  }

  // Bouée Kafky : quand quelqu'un rebondit dessus, des ronds dans l'eau autour du cochon.
  function pigRipples(c, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const since = body.time - body.bounced;
      if (!body.bounced || since > 0.9 || Math.abs(body.x - P(PIG.cx)) > P(70)) continue;
      for (const delay of [0, 0.25]) {
        const k = (since - delay) / 0.65;
        if (k < 0 || k > 1) continue;
        c.beginPath();
        c.ellipse(PIG.cx, PIG.y + 4, 52 + k * 60, 7 + k * 6, 0, 0, TAU);
        c.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - k)})`;
        c.lineWidth = 2.4;
        c.stroke();
      }
    }
  }

  // Ver de terre qui fait des allers-retours dans sa galerie.
  function worm(ctx, t) {
    const total = WORM_LEN[WORM_LEN.length - 1];
    const at = (d) => {
      const dist = Math.max(0, Math.min(total, d));
      let i = 1;
      while (i < WORM_LEN.length - 1 && WORM_LEN[i] < dist) i += 1;
      const k = (dist - WORM_LEN[i - 1]) / (WORM_LEN[i] - WORM_LEN[i - 1] || 1);
      return [lerp(WORM[i - 1][0], WORM[i][0], k), lerp(WORM[i - 1][1], WORM[i][1], k)];
    };
    // Avance par à-coups (le ver se contracte), demi-tour au bout.
    const cycle = (t * 0.07) % 2;
    const ease = (v) => v - Math.sin(v * Math.PI * 6) / (Math.PI * 6);
    const u = cycle < 1 ? ease(cycle) : 1 - ease(cycle - 1);
    const dir = cycle < 1 ? 1 : -1;
    const head = 14 + u * (total - 28);
    // Les anneaux en volume (le collier plus rose), du bout de la queue à la tête.
    const ring = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
      g.addColorStop(0, "#ffd0da");
      g.addColorStop(0.55, color);
      g.addColorStop(1, "#e0607e");
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    };
    for (let i = 6; i >= 0; i -= 1) {
      const [x, y] = at(head - dir * i * 3.6);
      ring(x, y + Math.sin(t * 5 + i) * 0.6, i === 0 ? 4.8 : 4.4 - i * 0.28, i === 2 ? "#ff7f9a" : "#ff9fb1");
    }
    // La tête : un œil qui cligne, une joue rose, un petit sourire.
    const [hx, hy] = at(head);
    const [nx] = at(head + dir * 2);
    const f = Math.sign(nx - hx || dir);
    const F = window.Faune;
    F.eye(ctx, hx + f * 1.5, hy - 1.2, 1.7, { look: [f * 0.6, 0], blink: (t * 0.33) % 1 < 0.05 ? 1 : 0 });
    F.blush(ctx, hx + f * 2.8, hy + 1.8, 1.6, 1, 0.6);
    ctx.beginPath();
    ctx.arc(hx + f * 2.2, hy + 1, 1.3, 0.3, Math.PI * 0.75);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // La balançoire sous la branche basse : deux cordes tressées, nouées autour de la branche et enroulées de lierre
  // fleuri, une planche sculptée d'un cœur, une guirlande de fleurs qui pend dessous et traîne un peu derrière le
  // mouvement, et des pétales qui s'envolent en haut de chaque élan. Tout suit l'horloge commune (pareil chez tous).
  const ROPE = { dark: "#8a6234", mid: "#d9b27a", light: "#f3dcae" };
  function swingSeat(ctx, t) {
    const a = swingAngle(t);
    const speed = (swingAngle(t + 0.05) - swingAngle(t - 0.05)) / 0.1;   // vitesse angulaire, pour les cordes et la guirlande
    const [ox, oy] = swingOffset(t);
    const tx = SWING.x + ox;
    const ty = SWING.y + SWING.rope + oy + 4;
    // La planche penche avec les cordes (à moitié : on s'y tient debout).
    const tilt = a * 0.5;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const along = (d) => [tx + cos * d, ty + sin * d];

    // Les pétales d'abord (derrière) : chacun s'est détaché de la planche il y a « age » secondes.
    for (let k = 0; k < 7; k += 1) {
      const life = 3.2;
      const age = (t + k * (life / 7)) % life;
      const born = t - age;
      const swingThen = Math.abs(swingAngle(born));
      if (swingThen < 0.16) continue;   // seulement lâchés en haut d'un élan
      const [bx, by] = swingOffset(born);
      const side = k % 2 ? 1 : -1;
      const px = SWING.x + bx + side * (10 + k * 3) + Math.sin(age * 2.6 + k) * 9 + age * 7 * side;
      const py = SWING.y + SWING.rope + by - 2 + age * 22 - Math.sin(Math.min(age, 0.5) * Math.PI) * 10;
      ctx.save();
      ctx.globalAlpha = Math.min(1, age * 4) * Math.max(0, 1 - age / life) * 0.95;
      ctx.translate(px, py);
      ctx.rotate(age * 3 + k);
      ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(age * 4 + k)));
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 2.2, 0, 0, TAU);
      ctx.fillStyle = k % 3 ? "#ffc2d9" : "#fff1f6";
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "rgba(120, 40, 70, .55)";
      ctx.stroke();
      ctx.restore();
    }

    for (const side of [-1, 1]) {
      const top = [SWING.x + side * (SWING_HALF - 6), SWING.y - 4];
      const end = along(side * (SWING_HALF - 5));
      // Les cordes ploient un peu à l'opposé du mouvement, comme si elles traînaient dans l'air.
      const bow = -speed * 5;
      const mid = [(top[0] + end[0]) / 2 + bow + side * 1.2, (top[1] + end[1]) / 2];
      const rope = spline([top, mid, end], 6);
      stroke(ctx, rope, { width: 6, color: INK, inner: ROPE.mid, innerWidth: 3.6 });
      // Le tressage : de petits traits en biais, un sur deux plus clair.
      for (let i = 1; i < rope.length - 1; i += 1) {
        const [x0, y0] = rope[i - 1];
        const [x1, y1] = rope[i + 1];
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        const [x, y] = rope[i];
        ctx.beginPath();
        ctx.moveTo(x - nx * 1.6, y - ny * 1.6 - 1.4);
        ctx.lineTo(x + nx * 1.6, y + ny * 1.6 + 1.4);
        ctx.lineWidth = 1;
        ctx.strokeStyle = i % 2 ? ROPE.dark : ROPE.light;
        ctx.stroke();
      }
      // Le lierre qui s'enroule (une vrille verte qui passe devant puis derrière la corde), des feuilles, des fleurs.
      ctx.beginPath();
      rope.forEach(([x, y], i) => {
        const [qx, qy] = rope[Math.min(rope.length - 1, i + 1)];
        const [px0, py0] = rope[Math.max(0, i - 1)];
        const len = Math.hypot(qx - px0, qy - py0) || 1;
        const w = Math.sin(i * 1.15 + side) * 3;
        const vx = x - (qy - py0) / len * w, vy = y + (qx - px0) / len * w;
        if (i) ctx.lineTo(vx, vy); else ctx.moveTo(vx, vy);
      });
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = LEAF.dark;
      ctx.stroke();
      for (const [f, flip] of [[0.18, 1], [0.42, -1], [0.66, 1], [0.86, -1]]) {
        const i = Math.round(f * (rope.length - 1));
        const [x, y] = rope[i];
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(flip * side * 0.9 + Math.sin(t * 2.2 + f * 9) * 0.15 + (flip > 0 ? 0 : Math.PI));
        leaf(ctx, 9, 3.6);
        ctx.restore();
      }
      for (const f of [0.3, 0.74]) {
        const [x, y] = rope[Math.round(f * (rope.length - 1))];
        blossom(ctx, x + side * 2, y, 4.6 + Math.sin(t * 3 + f * 7 + side) * 0.35);
      }
      // Le nœud autour de la branche : trois tours de corde.
      for (let r = 0; r < 3; r += 1) {
        ctx.beginPath();
        ctx.ellipse(top[0], top[1] - 2 + r * 3.4, 6.5, 2.6, 0, 0, TAU);
        ctx.fillStyle = r % 2 ? ROPE.mid : ROPE.light;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    blossom(ctx, SWING.x - SWING_HALF + 1, SWING.y - 8, 5.6);
    blossom(ctx, SWING.x + SWING_HALF - 4, SWING.y - 9, 4.6);

    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(tilt);
    // La guirlande sous la planche : un feston de fleurs qui traîne derrière le mouvement.
    const lag = Math.max(-0.5, Math.min(0.5, -speed * 0.6));
    ctx.beginPath();
    const garland = [];
    for (let i = 0; i <= 8; i += 1) {
      const u = i / 8;
      const gx = (u - 0.5) * (SWING_HALF * 2 - 8);
      const sag = Math.sin(u * Math.PI) * 11;
      garland.push([gx + Math.sin(u * Math.PI) * lag * 10, 6 + sag]);
    }
    garland.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = LEAF.dark;
    ctx.stroke();
    for (const i of [1, 3, 5, 7]) {
      const [x, y] = garland[i];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i < 4 ? 2.4 : 0.7);
      leaf(ctx, 7, 2.8);
      ctx.restore();
    }
    for (const i of [2, 4, 6]) blossom(ctx, garland[i][0], garland[i][1] + 1, i === 4 ? 5 : 4);
    // Un petit cœur suspendu au milieu, qui se balance au bout de son fil.
    const charm = lag * 0.9 + Math.sin(t * 3.1) * 0.12;
    ctx.save();
    ctx.translate(garland[4][0], garland[4][1] + 4);
    ctx.rotate(charm);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 7);
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    heart(ctx, 0, 11, 4.2);
    ctx.fillStyle = "#ff5f9e";
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    // La planche : épaisse, bouts arrondis, le dessus plus clair, des veines, un cœur sculpté et deux anneaux de laiton.
    const half = SWING_HALF + 3;
    ctx.beginPath();
    ctx.roundRect(-half, -5, half * 2, 11, 4);
    ctx.fillStyle = "#a8662f";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-half + 1, -5, half * 2 - 2, 5, [4, 4, 1, 1]);
    ctx.fillStyle = "#d89a58";
    ctx.fill();
    ctx.beginPath();
    for (const [x0, x1, y] of [[-half + 6, -6, -2.6], [5, half - 8, -2.2], [-half + 10, half - 14, 2.6]]) {
      ctx.moveTo(x0, y);
      ctx.quadraticCurveTo((x0 + x1) / 2, y + 1.2, x1, y);
    }
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(90, 40, 10, .45)";
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-half, -5, half * 2, 11, 4);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    heart(ctx, 0, 0.6, 3.4);
    ctx.fillStyle = "#ff7fb0";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#5a2a12";
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * (SWING_HALF - 5), -4, 3, 0, TAU);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#f2c94c";
      ctx.stroke();
    }
    ctx.restore();
  }

  // Le pommier : planté le 25 octobre 2026 sur la butte de terre retournée, il pousse pour de vrai, le même
  // pour tout le monde, mais seulement si on l'arrose (32 arrosages, 3 par jour au plus pour tout le Kafmonde :
  // arrosoir.js et le serveur du jeu). Tous les trois arrosages il passe un cap : pousse, feuilles, tige, tronc,
  // branches, couronne, fleurs, petites pommes vertes, puis adulte, couvert de pommes rouges. ↓ dessus avec
  // l'arrosoir plein : on l'arrose ; sans : il dit où il en est ; adulte, une pomme tombe (elle cale un peu
  // la faim et la soif, une toutes les 20 minutes).
  // Dessiné comme le cerisier de l'illustration : un tronc noueux qui se divise en branches, et de gros bouquets de
  // feuilles séparés (ceux du fond plus sombres), chacun en touffes à trois tons cernées d'encre, entre lesquels on
  // voit les branches ; les pommes pendent au bord des bouquets.
  const POMMIER = { x: 478, y: 648 };
  const GROWN = 10.5;                         // jours pour être adulte
  const APPLE_EVERY = 20 * 60_000;
  const APPLE_STORE = "monde-pommier";
  // Il ne pousse que si on l'arrose (arrosoir.js, serveur tree.js) : trois arrosages valent un jour.
  const treeAge = () => window.WorldArrosoir?.age() || 0;
  const LEAF = { dark: "#2a7d3a", mid: "#45b34a", light: "#82dc58", shine: "#cdf78e" };
  const LEAF_BACK = { dark: "#1f6632", mid: "#31933f", light: "#58bb4b", shine: "#8fdc6a" };
  const BARK = { base: "#8b5a2f", dark: "#5e3a1c", light: "#b5804a" };
  let shaken = -99;
  let falling = null;   // { at, x, y } : la pomme qui tombe

  // Les étapes, une par jour : h hauteur du tronc, w son épaisseur, crown rayon du feuillage, n le nombre de bouquets,
  // leaves paires de feuilles sur la tige (avant le tronc), flowers fleurs, green / red pommes.
  const STAGES = [
    { h: 10, w: 2.4, leaves: 1 },
    { h: 18, w: 2.8, leaves: 2 },
    { h: 28, w: 3.2, leaves: 3 },
    { h: 40, w: 4.5, leaves: 4 },
    { h: 56, w: 7, crown: 26, n: 3 },
    { h: 70, w: 9, crown: 38, n: 5 },
    { h: 84, w: 11, crown: 50, n: 6 },
    { h: 96, w: 12.5, crown: 60, n: 7, flowers: 8 },
    { h: 104, w: 14, crown: 68, n: 8, flowers: 16 },
    { h: 110, w: 15, crown: 73, n: 8, flowers: 6, green: 8 },
    { h: 114, w: 15.5, crown: 76, n: 8, green: 5, red: 7 },
    { h: 118, w: 16, crown: 78, n: 8, red: 13 },
  ];
  const stageOf = (age) => (age >= GROWN ? STAGES.length - 1 : Math.min(STAGES.length - 2, Math.floor(age)));
  // Le milieu du feuillage, au-dessus du pied.
  const crownY = (stage) => -stage.h - stage.crown * 0.2;

  // Les bouquets (x, y, rayon, en fractions du rayon de la couronne ; back : ceux du fond), dans l'ordre où ils
  // viennent en grandissant. Et les places des fleurs et des pommes, au bord des bouquets, toujours les mêmes.
  const BOUQUETS = [
    [0, -0.1, 0.5], [0.02, -0.6, 0.42, true], [-0.6, 0.04, 0.4], [0.6, 0.02, 0.4],
    [-0.5, -0.44, 0.4, true], [0.5, -0.47, 0.4, true], [-0.3, 0.32, 0.36], [0.32, 0.3, 0.36],
  ];
  const SPOTS = [[-0.62, 0.3], [0.62, 0.28], [-0.3, 0.58], [0.32, 0.56], [0, 0.22], [-0.86, 0], [0.86, -0.02], [-0.42, -0.2], [0.4, -0.24],
    [0.02, -0.46], [-0.2, 0.04], [0.22, 0.06], [-0.56, -0.56], [0.56, -0.6], [0, -0.88], [0.72, -0.3]];

  // Une feuille pointue avec sa nervure.
  function leaf(c, len, wide) {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.45, -wide, len, 0);
    c.quadraticCurveTo(len * 0.45, wide, 0, 0);
    c.fillStyle = LEAF.light;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.moveTo(len * 0.12, 0);
    c.quadraticCurveTo(len * 0.5, -wide * 0.15, len * 0.85, 0);
    c.lineWidth = 0.9;
    c.strokeStyle = LEAF.dark;
    c.stroke();
  }
  function blossom(c, x, y, r) {
    c.lineWidth = 1;
    c.strokeStyle = INK;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.arc(x + Math.cos(i * TAU / 5 - 0.3) * r * 0.62, y + Math.sin(i * TAU / 5 - 0.3) * r * 0.62, r * 0.5, 0, TAU);
      c.fillStyle = i % 2 ? "#ffe3ee" : "#fff8fb";
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, r * 0.32, 0, TAU);
    c.fillStyle = "#ffcf3a";
    c.fill();
  }
  function fruit(c, x, y, r, ripe) {
    c.beginPath();
    c.moveTo(x, y - r * 0.7);
    c.bezierCurveTo(x + r * 0.5, y - r * 1.15, x + r * 1.25, y - r * 0.7, x + r * 1.05, y + r * 0.2);
    c.bezierCurveTo(x + r * 0.9, y + r * 1.05, x + r * 0.2, y + r * 1.05, x, y + r * 0.85);
    c.bezierCurveTo(x - r * 0.2, y + r * 1.05, x - r * 0.9, y + r * 1.05, x - r * 1.05, y + r * 0.2);
    c.bezierCurveTo(x - r * 1.25, y - r * 0.7, x - r * 0.5, y - r * 1.15, x, y - r * 0.7);
    c.fillStyle = ripe ? "#e8263a" : "#a6dc4c";
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    // Ombre à droite, reflet à gauche.
    c.save();
    c.clip();
    c.beginPath();
    c.arc(x + r * 0.75, y + r * 0.45, r * 0.9, 0, TAU);
    c.fillStyle = ripe ? "#b5162a" : "#7fb83a";
    c.fill();
    c.restore();
    c.beginPath();
    c.ellipse(x - r * 0.45, y - r * 0.2, r * 0.22, r * 0.36, -0.4, 0, TAU);
    c.fillStyle = "rgba(255, 255, 255, .8)";
    c.fill();
    stroke(c, [[x, y - r * 0.6], [x + r * 0.15, y - r * 1.25]], { width: 1.8, color: "#4a2e14" });
    c.save();
    c.translate(x + r * 0.15, y - r * 1.1);
    c.rotate(-0.5);
    c.scale(0.8, 0.8);
    leaf(c, r * 1.3, r * 0.5);
    c.restore();
  }

  // Le tronc : évasé au pied, qui s'affine en montant, ombré à droite, quelques traits d'écorce.
  function trunk(c, h, w, top) {
    const bot = w * 0.95;
    const up = w * 0.45;
    const path = new Path2D();
    path.moveTo(-bot - w * 0.5, 0);
    path.quadraticCurveTo(-bot * 0.6, -h * 0.08, -bot * 0.55, -h * 0.25);
    path.bezierCurveTo(-up * 1.3, -h * 0.55, -up * 0.6, -h * 0.75, -up, top);
    path.lineTo(up, top);
    path.bezierCurveTo(up * 1.4, -h * 0.75, up * 0.7, -h * 0.5, bot * 0.55, -h * 0.25);
    path.quadraticCurveTo(bot * 0.6, -h * 0.08, bot + w * 0.5, 0);
    path.closePath();
    c.fillStyle = BARK.base;
    c.fill(path);
    c.save();
    c.clip(path);
    c.fillStyle = BARK.dark;
    c.fillRect(w * 0.15, top, w * 2, -top + 2);
    c.fillStyle = BARK.light;
    c.fillRect(-w * 0.55, top, w * 0.22, -top);
    c.lineWidth = 1.2;
    c.strokeStyle = BARK.dark;
    for (let n = 0; n < 4; n++) {
      const y = -h * (0.18 + n * 0.17);
      c.beginPath();
      c.moveTo(-w * 0.35 + (n % 2) * w * 0.3, y);
      c.quadraticCurveTo(-w * 0.1, y - 5, -w * 0.2 + (n % 2) * w * 0.3, y - 10);
      c.stroke();
    }
    c.restore();
    c.lineWidth = 2.6;
    c.lineJoin = "round";
    c.strokeStyle = INK;
    c.stroke(path);
  }

  // Un bouquet de feuilles : sept touffes rondes (une au milieu, six autour), cernées d'encre d'un seul trait, puis
  // trois tons qui montent vers la lumière (en haut à gauche), deux reflets, et de petites feuilles dans l'ombre du bas.
  function bouquet(c, x, y, r, seed, tones) {
    const lumps = [[0, 0, 0.68]];
    for (let i = 0; i < 6; i += 1) {
      const a = seed * 1.7 + i * TAU / 6;
      lumps.push([Math.cos(a) * 0.5, Math.sin(a) * 0.42, 0.44 + 0.07 * Math.sin(seed * 5 + i * 2.3)]);
    }
    const blob = (grow, dx, dy, k, keep) => {
      c.beginPath();
      for (const [lx, ly, lr] of lumps) {
        if (keep && !keep(lx, ly)) continue;
        const px = x + (lx + dx) * r;
        const py = y + (ly + dy) * r;
        c.moveTo(px + lr * r * k + grow, py);
        c.arc(px, py, lr * r * k + grow, 0, TAU);
      }
    };
    blob(2.4, 0, 0, 1);
    c.fillStyle = INK;
    c.fill();
    blob(0, 0, 0, 1);
    c.fillStyle = tones.dark;
    c.fill();
    blob(0, -0.07, -0.13, 0.84);
    c.fillStyle = tones.mid;
    c.fill();
    blob(0, -0.13, -0.26, 0.52, (lx, ly) => ly < 0.2);
    c.fillStyle = tones.light;
    c.fill();
    // Deux reflets en virgule, en haut à gauche.
    c.lineCap = "round";
    c.lineWidth = Math.max(1.4, r * 0.07);
    c.strokeStyle = tones.shine;
    for (const [ax, ay, ar] of [[-0.3, -0.38, 0.26], [0.12, -0.5, 0.18]]) {
      c.beginPath();
      c.arc(x + ax * r, y + ay * r, ar * r, Math.PI * 1.1, Math.PI * 1.55);
      c.stroke();
    }
    // Les petites feuilles de l'ombre : des arcs sombres, en bas.
    c.lineWidth = Math.max(1.2, r * 0.05);
    c.strokeStyle = "rgba(16, 60, 28, .5)";
    for (const [ax, ay] of [[-0.42, 0.34], [0.08, 0.46], [0.5, 0.26]]) {
      c.beginPath();
      c.arc(x + ax * r, y + ay * r - r * 0.12, r * 0.2, 0.35, Math.PI - 0.35);
      c.stroke();
    }
  }

  // Une branche : du tronc vers un bouquet, en courbe, cernée d'encre.
  function branch(c, from, to, width) {
    const mid = [lerp(from[0], to[0], 0.55), lerp(from[1], to[1], 0.3)];
    stroke(c, [from, mid, to], { width: width + 3, color: INK, inner: BARK.base, innerWidth: width });
    stroke(c, [[from[0] - width * 0.18, from[1]], [mid[0] - width * 0.18, mid[1]], [to[0] - width * 0.1, to[1]]], { width: Math.max(1, width * 0.22), color: BARK.light });
  }

  function tree(c, t) {
    const stage = STAGES[stageOf(treeAge())];
    const { h, w } = stage;
    const Can = window.WorldArrosoir;
    // La terre mouillée par le dernier arrosage, qui sèche en deux heures, et l'eau qui tombe pendant qu'on verse.
    const since = Can ? Can.sinceWater() : Infinity;
    const wet = since < 7200 ? 1 - since / 7200 : 0;
    const sway = Math.sin(t * 1.3) * 0.015 + Math.max(0, 1 - (t - shaken) / 1.2) * Math.sin((t - shaken) * 30) * 0.045;
    c.save();
    c.translate(POMMIER.x, POMMIER.y);
    // L'ombre du feuillage au sol, puis un petit monticule de terre fraîche au pied.
    if (stage.crown) {
      c.beginPath();
      c.ellipse(4, 2, stage.crown * 0.95, 7, 0, 0, TAU);
      c.fillStyle = "rgba(30, 20, 10, .22)";
      c.fill();
    }
    c.beginPath();
    c.moveTo(-12 - w * 1.6, 2);
    c.quadraticCurveTo(0, -7 - w * 0.3, 12 + w * 1.6, 2);
    c.closePath();
    c.fillStyle = wet ? `rgb(${110 - 38 * wet}, ${69 - 24 * wet}, ${39 - 14 * wet})` : "#6e4527";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = wet ? `rgba(120, 190, 240, ${0.45 * wet})` : "#94603a";
    for (const [dx, dy] of [[-6, -2], [3, -3.5], [8, -1]]) {
      c.beginPath();
      c.arc(dx * (1 + w * 0.08), dy, 1.4, 0, TAU);
      c.fill();
    }
    if (since < 2.4) {
      for (let n = 0; n < 12; n++) {
        const u = (t * 1.6 + n / 12) % 1;
        c.beginPath();
        c.arc(((n * 7) % 5 - 2) * 9, -stage.h - 30 + u * (stage.h + 28), 2 - u * 0.5, 0, TAU);
        c.fillStyle = `rgba(110, 195, 255, ${(1 - smooth(1.6, 2.4, since)) * 0.85})`;
        c.fill();
      }
    }
    c.rotate(sway);
    if (!stage.crown) {
      // Encore une tige verte, avec ses paires de feuilles pointues.
      stroke(c, [[0, 0], [1.5, -h * 0.5], [0, -h]], { width: w + 2.4, color: INK, inner: "#5fae45", innerWidth: w });
      for (let n = 0; n < stage.leaves; n++) {
        const last = n === stage.leaves - 1;
        const y = last ? -h : -h * (0.3 + 0.55 * n / Math.max(1, stage.leaves - 1));
        const size = 6 + stage.leaves * 1.6 - n * 0.8;
        for (const side of [-1, 1]) {
          c.save();
          c.translate(0, y);
          c.rotate(side > 0 ? -0.55 - (last ? 0.35 : 0) + Math.sin(t * 2 + n) * 0.06 : Math.PI + 0.55 + (last ? 0.35 : 0) + Math.sin(t * 2 + n) * 0.06);
          leaf(c, size * 1.7, size * 0.6);
          c.restore();
        }
      }
      c.restore();
      return;
    }
    // Les bouquets du fond, le tronc et ses branches, puis les bouquets de devant ; chaque bouquet respire à son rythme.
    const R = stage.crown;
    const cy = crownY(stage);
    const shown = BOUQUETS.slice(0, stage.n);
    const at = (i, bx, by) => [bx * R + Math.sin(t * 1.05 + i * 1.7) * R * 0.012, cy + by * R + Math.sin(t * 0.8 + i * 2.6) * R * 0.01];
    shown.forEach(([bx, by, br, back], i) => { if (back) bouquet(c, ...at(i, bx, by), br * R, i + 1, LEAF_BACK); });
    trunk(c, h, w, cy + R * 0.15);
    // Les racines, et le nœud du tronc.
    for (const side of [-1, 1]) stroke(c, [[side * w * 0.7, -2], [side * w * 1.5, -1], [side * w * 2.1, 2]], { width: w * 0.3 + 2.6, color: INK, inner: BARK.base, innerWidth: w * 0.3 });
    if (w > 9) {
      c.beginPath();
      c.ellipse(-w * 0.12, -h * 0.4, w * 0.2, w * 0.3, 0.2, 0, TAU);
      c.fillStyle = BARK.dark;
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = INK;
      c.stroke();
    }
    const fork = [0, -h * 0.66];
    shown.forEach(([bx, by, , back], i) => { if (i && (back || Math.abs(bx) > 0.5)) branch(c, [fork[0] + Math.sign(bx) * w * 0.2, fork[1] - (back ? h * 0.14 : 0)], [bx * R * 0.86, cy + by * R + R * 0.12], Math.max(2.4, w * (back ? 0.3 : 0.38))); });
    shown.forEach(([bx, by, br, back], i) => { if (!back) bouquet(c, ...at(i, bx, by), br * R, i + 1, LEAF); });
    let spot = 0;
    const place = () => SPOTS[spot % SPOTS.length];
    for (let n = 0; n < (stage.flowers || 0); n++, spot++) blossom(c, place()[0] * R, cy + place()[1] * R, 4.6);
    for (let n = 0; n < (stage.green || 0); n++, spot++) fruit(c, place()[0] * R, cy + place()[1] * R + 4, 4.4, false);
    for (let n = 0; n < (stage.red || 0); n++, spot++) fruit(c, place()[0] * R, cy + place()[1] * R + 4 + Math.sin(t * 1.6 + n * 1.3) * 0.5, 6.2, true);
    c.restore();
    // La pomme cueillie tombe au pied de l'arbre, rebondit, et s'efface.
    if (falling) {
      const age = t - falling.at;
      if (age > 1.6) { falling = null; return; }
      const fall = Math.min(1, age / 0.55);
      const y = falling.y + (POMMIER.y - 6 - falling.y) * fall * fall - (age > 0.55 ? Math.sin(Math.min(1, (age - 0.55) / 0.3) * Math.PI) * 6 : 0);
      c.save();
      c.globalAlpha = 1 - smooth(1.2, 1.6, age);
      fruit(c, falling.x, y, 6.2, true);
      c.restore();
    }
  }

  // ↓ sur la butte : l'arbre frissonne et dit où il en est ; adulte, il lâche une pomme (pas plus d'une
  // toutes les 20 minutes par joueur, gardé sur l'appareil).
  function pommier(p, t) {
    shaken = t;
    // L'arrosoir plein à la main : c'est arrosoir.js qui arrose (ou dit pourquoi pas encore), pas de message ici.
    if (window.WorldArrosoir?.holds(p) && window.WorldArrosoir.state()?.can?.full) return;
    const age = treeAge();
    const stage = STAGES[stageOf(age)];
    let text;
    if (age >= GROWN) {
      let last = 0;
      try { last = Number(localStorage.getItem(APPLE_STORE)) || 0; } catch {}
      if (p.isMe && Date.now() - last < APPLE_EVERY) text = "PLUS DE POMME À PORTÉE, REVIENS PLUS TARD";
      else {
        text = "UNE POMME !";
        const spot = SPOTS[Math.floor(t * 7) % stage.red] || SPOTS[0];
        falling = { at: t, x: POMMIER.x + spot[0] * stage.crown, y: POMMIER.y + crownY(stage) + spot[1] * stage.crown + 4 };
        if (p.isMe) {
          try { localStorage.setItem(APPLE_STORE, String(Date.now())); } catch {}
          Maps.nourish?.({ f: 14, t: 10 });
          // Elle arrive en main (vue de tout le monde), si l'on ne tient rien.
          Maps.hold?.("pomme");
        }
      }
    } else {
      text = window.WorldArrosoir?.status() || "LE POMMIER A BESOIN D'ÊTRE ARROSÉ";
    }
    note("dig", P(POMMIER.x), gy(P(POMMIER.x)) - 110 - P(stage.h + (stage.crown || 0)), text, t, { big: true, color: "#8fe36a", dur: 3.2 });
  }

  // Pepe, planté entre la butte du pommier et le décibelmètre : pull bleu au canard, pantalon rouge,
  // paupières lourdes. Il se tourne vers qui passe et lâche une phrase (chacun voit la sienne, rien ne
  // passe par le réseau). La nuit (WorldSky.asleep), il dort debout : yeux fermés, des Z, plus un mot.
  const PEPE = { x: P(548), face: -1, said: -99, line: "", near: false };
  const PEPE_LINES = window.WorldMaps.noel(["feels good man", "t'as tapé !présent ?", "la roue a dit PRISON", "le Bon Roi dort pas", "ça chouine ici"], ["feels good man. feels cold man.", "t'as ouvert ton cadeau ?", "la roue a dit CHARBON", "le Bon Roi attend le Père Noël", "ça grelotte ici"]);
  const PEPE_NIGHT = ["zzz…", "mmh… feels good man…", "…cinq minutes…", "zzz… PRISON… zzz"];
  const pepeAsleep = (t) => Boolean(window.WorldSky?.asleep("pepe", t));
  const PEPE_SCALE = 0.4;

  function pepeUpdate(t, crowd) {
    if (pepeAsleep(t)) {
      PEPE.near = false;
      return;
    }
    const ground = gy(PEPE.x);
    let closest = null;
    for (const person of crowd) {
      const d = Math.hypot(person.body.x - PEPE.x, (person.body.y - ground) * 1.5);
      if (d < 220 && (!closest || d < closest.d)) closest = { d, x: person.body.x };
    }
    if (closest && Math.abs(closest.x - PEPE.x) > 6) PEPE.face = Math.sign(closest.x - PEPE.x);
    const close = Boolean(closest && closest.d < 80);
    if (close && !PEPE.near && t - PEPE.said > 8) {
      PEPE.said = t;
      PEPE.line = PEPE_LINES[Math.floor(Math.random() * PEPE_LINES.length)];
    }
    PEPE.near = close;
  }

  // Des Z qui montent en grossissant et s'effacent (comme le dodo des joueurs, art.js).
  function snore(ctx, x, y, t) {
    ctx.save();
    ctx.font = `800 15px ${Art.FONT}`;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (t / 2.4 + i / 3) % 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 4) * (1 - p);
      ctx.translate(x + p * 20 + Math.sin(p * 6 + i) * 4, y - p * 32);
      ctx.scale(0.7 + p * 0.7, 0.7 + p * 0.7);
      ctx.rotate(-0.2);
      ctx.strokeStyle = INK;
      ctx.strokeText("Z", 0, 0);
      ctx.fillStyle = "#f2f6ff";
      ctx.fillText("Z", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function pepe(ctx, t) {
    const ground = gy(PEPE.x) + 2;
    const breath = Math.sin(t * 2.2) * 0.012;
    const asleep = pepeAsleep(t);
    const blink = asleep || t % 5.1 < 0.14;
    ctx.save();
    ctx.translate(PEPE.x, ground);
    ctx.scale(PEPE_SCALE * -PEPE.face, PEPE_SCALE * (1 + breath));
    ctx.lineJoin = "round";
    const line = (width = 3.4) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = INK;
      ctx.stroke();
    };
    // Chaussures blanches.
    for (const sx of [-13, 13]) {
      ctx.beginPath();
      ctx.ellipse(sx + (sx < 0 ? -3 : 3), -6, 13, 7, 0, 0, TAU);
      ctx.fillStyle = "#f4f4f6";
      ctx.fill();
      line();
    }
    // Chaussettes vertes.
    for (const sx of [-12, 12]) {
      ctx.beginPath();
      ctx.rect(sx - 6, -22, 12, 12);
      ctx.fillStyle = "#5fb04a";
      ctx.fill();
      line(3);
    }
    // Pantalon rouge, deux jambes.
    ctx.beginPath();
    ctx.moveTo(-24, -50);
    ctx.lineTo(24, -50);
    ctx.lineTo(25, -20);
    ctx.lineTo(3, -20);
    ctx.lineTo(1, -32);
    ctx.lineTo(-1, -32);
    ctx.lineTo(-3, -20);
    ctx.lineTo(-25, -20);
    ctx.closePath();
    ctx.fillStyle = "#d8323a";
    ctx.fill();
    line();
    // Pull bleu (manches comprises).
    ctx.beginPath();
    ctx.moveTo(-22, -96);
    ctx.quadraticCurveTo(-34, -92, -32, -70);
    ctx.lineTo(-30, -50);
    ctx.lineTo(30, -50);
    ctx.lineTo(32, -70);
    ctx.quadraticCurveTo(34, -92, 22, -96);
    ctx.closePath();
    ctx.fillStyle = "#2f63d6";
    ctx.fill();
    line();
    ctx.beginPath();
    ctx.moveTo(-24, -84);
    ctx.lineTo(-23, -56);
    ctx.moveTo(24, -84);
    ctx.lineTo(23, -56);
    line(2.4);
    // Main verte qui dépasse de la manche.
    ctx.beginPath();
    ctx.ellipse(27, -50, 5.5, 6.5, 0, 0, TAU);
    ctx.fillStyle = "#5fb04a";
    ctx.fill();
    line(2.6);
    // Le canard jaune sur le pull.
    ctx.beginPath();
    ctx.ellipse(1, -66, 10, 6.5, 0, 0, TAU);
    ctx.moveTo(-1, -75);
    ctx.arc(-5, -75, 5, 0, TAU);
    ctx.fillStyle = "#ffc93a";
    ctx.fill();
    line(2.2);
    ctx.beginPath();
    ctx.moveTo(-10, -75);
    ctx.lineTo(-15, -74);
    ctx.lineTo(-10, -72);
    ctx.fillStyle = "#ff8a2a";
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-6, -76, 1.1, 0, TAU);
    ctx.fill();
    // La tête : grosse, verte, deux bosses pour les yeux.
    ctx.beginPath();
    ctx.ellipse(-2, -112, 36, 22, 0, 0, TAU);
    ctx.fillStyle = "#5fb04a";
    ctx.fill();
    line();
    for (const ex of [-18, 8]) {
      ctx.beginPath();
      ctx.ellipse(ex, -128, 15, 12, 0, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fillStyle = "#5fb04a";
      ctx.fill();
      line();
    }
    ctx.beginPath();
    ctx.ellipse(-2, -112, 34.5, 20.5, 0, 0, TAU);
    ctx.fillStyle = "#5fb04a";
    ctx.fill();
    // Les yeux, mi-clos, qui regardent devant.
    for (const ex of [-18, 8]) {
      ctx.beginPath();
      ctx.ellipse(ex, -124, 11, 6.5, 0, 0, TAU);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      line(2.4);
      ctx.beginPath();
      ctx.arc(ex - 5, -122.5, 3.4, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ex, -124, 11.6, blink ? 7.2 : 7, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(ex + 11.6, blink ? -119 : -124);
      ctx.lineTo(ex - 11.6, blink ? -119 : -124);
      ctx.fillStyle = "#4f9a3c";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ex - 12, blink ? -119 : -124);
      ctx.lineTo(ex + 12, blink ? -119 : -124);
      line(3);
    }
    // La grande bouche brune.
    ctx.beginPath();
    ctx.moveTo(-38, -110);
    ctx.quadraticCurveTo(-14, -116, 14, -107);
    ctx.quadraticCurveTo(0, -97, -36, -103);
    ctx.closePath();
    ctx.fillStyle = "#a8463a";
    ctx.fill();
    line(2.8);
    ctx.beginPath();
    ctx.moveTo(-36, -106);
    ctx.quadraticCurveTo(-12, -110, 12, -106);
    line(2);
    ctx.restore();
    if (asleep) snore(ctx, PEPE.x + 10, ground - 140 * PEPE_SCALE, t);
    // Le soir, sa bulle attend les lumières (light) : l'écran du décibelmètre, repeint vif dans le noir, passerait dessus.
    if (nightOn < 0.01) pepeBubble(ctx, t);
  }
  // Sa phrase, dans une bulle comme celles des joueurs.
  function pepeBubble(ctx, t) {
    const ground = gy(PEPE.x) + 2;
    const age = t - PEPE.said;
    if (age < 3.4 && PEPE.line) {
      const alpha = Math.min(1, age * 6, (3.4 - age) * 3);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `500 12px ${Art.FONT}`;
      const w = ctx.measureText(PEPE.line).width + 18;
      const bx = clamp(PEPE.x - 16, 4, W - w - 4);
      const by = ground - 140 * PEPE_SCALE - 30;
      Art.roundRect(ctx, bx, by, w, 22, 9);
      ctx.fillStyle = "rgba(240, 222, 238, .95)";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#5b4a60";
      ctx.stroke();
      ctx.fillStyle = "#2a2230";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(PEPE.line, bx + 9, by + 11.5);
      ctx.restore();
    }
  }

  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ devant un objet se voit donc chez tout
  // le monde, sans message de plus. Sur le sol de Kafville, ↓ ne sert à rien d'autre (pas de siège, pas
  // de plateforme à traverser) et aucun objet n'est devant une porte. Sur l'îlot, les branches ou la
  // pièce, ↓ ferait descendre : là, on saute ou on atterrit. Les tirages (roue, phrases) viennent de qui
  // a appuyé et d'où (sa position part avec la touche) : les mêmes partout.
  const KEY = window.WorldPhysics.KEY;
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  // Un bruitage placé dans le décor (coordonnées de l'image).
  const sfx = (name, x, y, vol = 1) => window.WorldSound?.play(name, { x: P(x), y: P(y), vol });

  // Petites bulles de texte posées dans le décor (coordonnées du monde), une par objet.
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

  // Ce qui s'envole, tombe ou gicle (coordonnées de l'image) : cœurs, larmes, pétales, mottes, étincelles.
  const bits = [];
  const BITS = {
    heart: { life: 1.6, gravity: -60, drag: 1.5 },
    tear: { life: 1.2, gravity: 420, drag: 0.5 },
    petal: { life: 3.2, gravity: 26, drag: 2.2 },
    clod: { life: 1.1, gravity: 900, drag: 0.3 },
    spark: { life: 0.9, gravity: 0, drag: 3 },
  };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 6, size: 0.7 + Math.random() * 0.6, seed: Math.random() * TAU,
      });
    }
  }
  function drawBits(c, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const kind = BITS[b.kind];
      const age = t - b.at;
      if (age > kind.life || age < 0) {
        if (age > kind.life) bits.splice(i, 1);
        continue;
      }
      b.vx *= Math.exp(-kind.drag * dt);
      b.vy = b.vy * Math.exp(-kind.drag * dt) + kind.gravity * dt;
      b.x += (b.vx + (b.kind === "petal" ? Math.sin(t * 3 + b.seed) * 22 : 0)) * dt;
      b.y += b.vy * dt;
      c.save();
      c.globalAlpha = Math.min(1, (kind.life - age) * 2.5);
      c.translate(b.x, b.y);
      c.rotate(b.spin * age);
      c.scale(b.size, b.size);
      if (b.kind === "heart") {
        heart(c, 0, 0, 5);
        c.fillStyle = "#ff4fa3";
        c.fill();
        c.lineWidth = 1.3;
        c.strokeStyle = INK;
        c.stroke();
      } else if (b.kind === "tear") {
        c.beginPath();
        c.moveTo(0, -5);
        c.quadraticCurveTo(4, 1, 0, 4);
        c.quadraticCurveTo(-4, 1, 0, -5);
        c.fillStyle = "#7fd0ff";
        c.fill();
        c.lineWidth = 1.1;
        c.strokeStyle = INK;
        c.stroke();
      } else if (b.kind === "petal") {
        c.beginPath();
        c.ellipse(0, 0, 4.2, 2.4, 0, 0, TAU);
        c.fillStyle = "#ffc3e1";
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = "#b8467e";
        c.stroke();
      } else if (b.kind === "clod") {
        c.beginPath();
        c.arc(0, 0, 3.2, 0, TAU);
        c.fillStyle = "#7a4a22";
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = INK;
        c.stroke();
      } else sparkle(c, 0, 0, 6);
      c.restore();
    }
  }

  // --- Les objets ---

  const JAIL_LINES = window.WorldMaps.noel(["libérez-moi !", "j'ai rien fait…", "c'est la roue qui a dit PRISON", "une bière et je parle", "le Bon Roi m'a oublié", "y a du wifi ici ?"], ["libérez-moi, c'est Noël !", "j'ai été sage… presque", "la roue a dit PRISON. le Père Noël a dit CHARBON.", "un vin chaud et je parle", "le Bon Roi m'a oublié pour le réveillon", "y a un sapin, ici ?"]);
  const JAIL_NIGHT = ["mmh… quoi ?", "laisse-moi dormir…", "il est quelle heure ?", "zzz… libérez… zzz"];
  function jailShake(t, line) {
    jail = { at: t };
    note("jail", P(132), P(442), line, t, { dur: 2.8 });
    sfx("clong", 132, 482, 0.8);
  }

  // ↓ devant : x et la demi-largeur de la zone, en coordonnées de l'image. (Devant le cachot, ↓ descend
  // par la grille : voir uses.)
  const USES = [
    ...LANTERNS.map(([x, y], i) => ({
      x, half: 14,
      use: (p, t) => {
        lanternAt[i] = t;
        sfx("whoosh", x, y, 0.45);
        burst("spark", x, y + 3, 5, t, { spread: 50, up: 40 });
      },
    })),
    {
      x: 378, half: 30,
      use: (p, t) => {
        board = { name: p.name || "quelqu'un", at: t };
        sfx("send", 378, 545, 0.7);
      },
    },
    {
      x: 548, half: 14,
      use: (p, t) => {
        PEPE.said = t;
        PEPE.line = pick(pepeAsleep(t) ? PEPE_NIGHT : PEPE_LINES, p, t, 2);
        if (Math.abs(p.body.x - PEPE.x) > 2) PEPE.face = Math.sign(p.body.x - PEPE.x);
        sfx("blip", 548, 620);
      },
    },
    {
      x: POMMIER.x, half: 40,
      use: (p, t) => {
        pommier(p, t);
        burst("clod", p.body.x / K, gy(p.body.x) / K, 5, t, { spread: 120, up: 160 });
        sfx("thunk", p.body.x / K, POMMIER.y);
      },
    },
    {
      x: WHEEL.x, half: 26,
      use: (p, t) => {
        if (wheelSpinning(t)) return;
        spinTo(t, luck(p, t, 4) * TAU, p.id);
        sfx("whoosh", WHEEL.x, WHEEL.y, 0.7);
      },
    },
    ...HOOKS.map(([x, y], i) => ({
      x: LAMP_FEET[i], half: 12,
      use: (p, t) => {
        lampAt[i] = t;
        burst("heart", x, y + 27, 6, t, { spread: 70, up: 50 });
        sfx("clink", x, y + 27, 0.8);
      },
    })),
  ];

  const frog = FROGS[0].state;
  const FROG_LINES = window.WorldMaps.noel(["croâ.", "touche pas ma casquette", "t'as pas une mouche ?", "je surveille la mare", "Kafville, c'est chez moi"], ["croâ. brr.", "touche pas mon bonnet", "t'as pas une mouche en chocolat ?", "la mare a gelé. je surveille quand même", "Kafville sous la neige. chez moi."]);

  // L'objet devant lequel on se tient (au sol, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || !land.surfaces.includes(body.ground) || body.sit || body.climb || body.swim || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    const spot = USES.find((u) => Math.abs(x - u.x) <= u.half);
    if (spot) return spot;
    if (Math.abs(body.x - frog.x) < 30) {
      return {
        x: frog.x / K,
        // Pas de son quand elle parle (comme dans frogs.js) : on croirait qu'un joueur vient d'écrire.
        use: (p, t) => {
          frog.say = pick(FROG_LINES, p, t, 5);
          if(p.isMe&&Maps.desktop){
            const visits=window.WorldCarnet?.souvenir("grenouille");
            if(visits===3)frog.say="Encore toi ? Je vais te garder une place sur le nénuphar.";
            else if(visits>3&&window.WorldFete?.season()==="noel")frog.say="Le bonnet, je le garde. Même pour plonger.";
          }
          frog.sayUntil = t + 2.4;
        },
      };
    }
    return null;
  }

  // Sauter sous un panneau du vote : un cœur pour keur keur, des larmes pour ouin ouin (et le vote du
  // site, voir voteTap).
  function vote(person, sign, t) {
    const keur = sign.key === "keur";
    burst(keur ? "heart" : "tear", spotOf(sign).x, (spotOf(sign).y + BOARD.rise) - 4, 7, t, { spread: 90, up: keur ? 60 : 120, area: 30 });
    sfx(keur ? "mwah" : "honk", spotOf(sign).x, (spotOf(sign).y + BOARD.rise), 0.6);
    voteTap(person, sign, t);
  }

  // Atterrir sur la pièce la fait tourner à toute vitesse (elle garde l'angle où elle en est).
  let coinSpin = { from: 0, to: 0, at: -99 };
  const coinOffset = (t) => coinSpin.from + (coinSpin.to - coinSpin.from) * (1 - Math.exp(-Math.max(0, t - coinSpin.at) * 1.4));
  // Pièce Kafpoints qui tourne sur son socle : de face presque tout le temps (on lit le K), un tour en
  // une seconde toutes les 4 s.
  function coin(c, t) {
    c.save();
    c.translate(COIN.x, COIN.y);
    c.scale(Math.max(0.1, Math.abs(Math.cos(coinTurn(t)))), 1);
    Art.kafCoin(c, 0, 0, COIN.r);
    c.restore();
  }
  function coinTurn(t) {
    const u = t / 4;
    const k = clamp(((u % 1) - 0.75) / 0.25, 0, 1);
    return TAU * (Math.floor(u) + k * k * (3 - 2 * k)) + coinOffset(t);
  }

  const seen = new WeakMap();
  const pigBounces = new Map();
  let pigPairAt = -99;
  let coinLander = null;
  let coinPairAt = -99;
  function uses(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const was = seen.get(person) || { down: true, jumped: body.jumped, landed: body.landed, bounced: body.bounced };
      const down = Boolean(body.k & KEY.down);
      const bounced = body.bounced !== was.bounced;
      if (window.WorldMaps.desktop && bounced && Math.abs(body.x - P(PIG.cx)) < P(62) && body.y > P(PIG.y - 55) && body.y < P(PIG.y + 35)) {
        const prior = [...pigBounces.values()].find((hit) => hit.id !== person.id && t - hit.at < 1.4);
        pigBounces.set(person.id, { id: person.id, at: t });
        for (const [id, hit] of pigBounces) if (t - hit.at > 2) pigBounces.delete(id);
        if (prior && t - pigPairAt > 4) {
          pigPairAt = t;
          burst("heart", P(PIG.cx), P(PIG.cy), 8, t, { spread: 100, up: 70, area: 35 });
          note("pig-duo", P(PIG.cx), P(PIG.cy - 28), "Kafky fait des bulles !", t, { dur: 2.4, color: "#ff5aa0" });
        }
      }
      if (down && !was.down) {
        if (body.ground === RAMPART && Math.abs(body.x / K - HATCH.x) < HATCH.w / 2) {
          hatchAt = t;
          sfx("thunk", HATCH.x, HATCH.y, 0.6);
        } else if (land.surfaces.includes(body.ground) && Math.abs(body.x / K - GRATE.x) < GRATE.w / 2) {
          grateAt = t;
          jailShake(t, pick(jailAsleep(t) ? JAIL_NIGHT : JAIL_LINES, person, t, 1));
        } else useAt(person)?.use(person, t);
      }
      // Un saut qui part de l'îlot, sous un panneau.
      const from = aired() ? gy(body.x) : ISLAND.y1;
      if (body.jumped !== was.jumped && Math.abs(body.y - from) < 24) {
        const sign = SIGNS.find((s) => Math.abs(body.x / K - spotOf(s).x) < 34);
        if (sign) vote(person, sign, t);
      }
      if (body.landed !== was.landed && body.ground) {
        if (onIsland(body.ground) && person.isMe) voteLanding(t);
        if (body.ground === COIN_TOP) {
          const from = coinOffset(t);
          coinSpin = { from, to: Math.ceil(from / TAU + 2.5) * TAU, at: t };
          burst("spark", COIN.x, COIN.y, 6, t, { spread: 90, up: 70, area: 30 });
          sfx("coin", COIN.x, COIN.y);
          if (window.WorldMaps.desktop && coinLander && coinLander.id !== person.id && t - coinLander.at < 3 && t - coinPairAt > 5) {
            coinPairAt = t;
            burst("spark", COIN.x, COIN.y, 10, t, { spread: 150, up: 105, area: 46 });
            note("coin-duo", COIN.x, COIN.y - P(44), "Pile… ou double ?", t, { dur: 2.5, color: "#9b6811" });
          }
          coinLander = { id: person.id, at: t };
        } else if (BRANCHES.includes(body.ground)) {
          burst("petal", body.x / K, body.ground.y1 / K - 90, 12, t, { spread: 60, up: 0, area: 140 });
          sfx("flap", body.x / K, body.ground.y1 / K, 0.5);
        }
      }
      seen.set(person, { down, jumped: body.jumped, landed: body.landed, bounced: body.bounced });
    }
  }

  // La petite flèche ↓ au-dessus de ma tête, devant un objet (comme devant une porte).
  // Sur l'îlot, sous un panneau, tant que je n'ai pas voté aujourd'hui : une flèche ↑ (saute !) à ses couleurs.
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me) return;
    const spot = useAt(me);
    const body = me.body;
    const footing = aired() ? land.surfaces.includes(body.ground) : onIsland(body.ground);
    const sign = !spot && footing && votes.data && !votes.data.userChoice && SIGNS.find((s) => Math.abs(body.x / K - spotOf(s).x) < 34);
    if (!spot && !sign) return;
    const x = spot ? P(spot.x) : body.x;
    const y = body.y - 92 + Math.sin(t * 6) * 4;
    const up = sign ? -1 : 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = sign ? sign.color : "rgba(255, 211, 46, .95)";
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

  // L'arrosoir : ↓ sur la butte quand il est plein (arrosoir.js).
  function arrosoir(ctx, t, crowd) {
    window.WorldArrosoir?.frame(ctx, t, crowd, { map: "kafville", tree: { x: P(POMMIER.x), half: P(44) } });
  }

  let lastT = 0;
  let lastCrowd = [];
  // Les ouvertures suivent CASTLE_WINDOWS qui est recalé avec l'illustration de Noël.
  function castleLife(c,t){
    const calm=window.kafMotionReduced;
    for(const [j,box] of CASTLE_WINDOWS.entries()){
      const [x,y,w,h]=box;
      const u=calm ? .43:((t+j*6.2)%21)/21;
      if(u>.84)continue;
      c.save();c.translate(x+w/2,y+h*.54);
      c.rotate(j===0?-.11:.14);
      const width=w*.34,height=h*.36;
      c.beginPath();c.roundRect(-width,-height,width*2,height*2,[width,width,1,1]);c.clip();
      const open=Math.min(1,u*7,(.84-u)*7);
      c.fillStyle=noel?"#9a4a39":"#ffc264";c.fillRect(-18,-24,36,48);
      const look=calm?0:Math.sin(t*1.6+j);
      c.save();c.translate(look*2,4+(1-open)*22);
      c.strokeStyle="#481f32";c.lineWidth=1.6;
      for(const d of [-1,1]){
        c.fillStyle=["#68c49d","#ffaac4","#d4a0f4"][j];
        c.beginPath();c.arc(d*6,-7,4,0,Math.PI*2);c.fill();c.stroke();
      }
      c.beginPath();c.ellipse(0,0,9,10,0,0,Math.PI*2);c.fill();c.stroke();
      for(const d of [-1,1]){
        c.fillStyle="#fffbe4";c.beginPath();c.ellipse(d*3.4,-2,3,3.8,0,0,Math.PI*2);c.fill();
        c.fillStyle="#421d37";c.beginPath();c.arc(d*3.4+look,-1,1.65,0,Math.PI*2);c.fill();
      }
      c.beginPath();c.arc(0,3,3,.18,Math.PI-.18);c.stroke();
      if(noel){
        c.strokeStyle="#fff3c9";c.lineWidth=3;
        c.beginPath();c.moveTo(-9,6);c.lineTo(9,8);c.stroke();
        c.strokeStyle="#bf2349";c.beginPath();c.moveTo(-9,9);c.lineTo(10,11);c.stroke();
      }
      c.restore();
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        c.fillStyle=noel?"#268568":"#b33966";c.strokeStyle="#60243e";c.lineWidth=1.6;
        c.beginPath();c.moveTo(-1+open*4,-height);
        c.quadraticCurveTo(open*10,height*.12,width*open,height*.22);
        c.lineTo(open*5,height+1);c.lineTo(17,height+1);c.lineTo(17,-height);c.closePath();c.fill();c.stroke();
        c.restore();
      }
      c.restore();
    }
  }
  function pondGlints(ctx,t){
    if(window.kafMotionReduced)return;
    const sun=window.WorldSky.state();
    const cx=688+55*Math.cos(t*.32);
    ctx.save();ctx.clip(Ink.pathOf(POND));ctx.lineCap="round";
    for(let i=0;i<34;i++){
      const phase=(t*.41+i*.613)%1;
      const x=cx+Math.sin(7.7*i+t*.61)*(18+i*2.7),y=WATER.y+4+(i*17%78);
      ctx.strokeStyle=sun.light<.5?(noel?"#ffed86":"#c3efff"):sun.warm>.3?"#ffd595":"#fffde6";
      ctx.globalAlpha=Math.sin(Math.PI*phase)*.58;
      ctx.lineWidth=i%4===0?2.3:1.2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2+phase*13,y);ctx.stroke();
    }
    ctx.restore();
  }
  function animate(ctx, t, crowd) {
    seasonSync();
    if (noel) onImage(ctx, (c) => fairyAnim(c, t));
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    liveFrame();
    uses(t, crowd);
    wheelUpdate(t);
    voteUpdate(t, dt);
    airUpdate(dt);

    onImage(ctx, (c) => {
      prisoner(c, t);
      if(Maps.desktop)castleLife(c,t);
      chalkboard(c, t);
      tree(c, t);
      skyScreen(c, t, false);
      voteDecor(c, t, false);
      voteGauge(c);
      // La guirlande du château passerait sur la plaque de l'Appartakaf : à Noël, il a sa couronne.
      if (!noel) garland(c, t, false);
      LANTERNS.forEach((spot, i) => lantern(c, spot, t, i, lanternLit(i, t)));
      hatch(c, t);
      grate(c, t);
      decibelUpdate(t, dt, crowd);
      decibelDisplay(c, t);
      wheel(c, t);
      HOOKS.forEach((hook, i) => loveBulb(c, hook, t, i, lampLit(i, t)));

      // Quelqu'un sur le trône du Bon Roi : ça scintille.
      if (crowd.some((p) => p.body.sit && p.body.ground === throneSeat)) {
        const k = (t * 1.5) % 1;
        c.save();
        c.globalAlpha = Math.sin(k * Math.PI);
        sparkle(c, THRONE.back[0] - 28 + Math.sin(t * 3) * 6, THRONE.y - 52 - k * 12, 9);
        sparkle(c, THRONE.back[0] + 30, THRONE.y - 28 - k * 16, 6, "#ffd1ea");
        c.restore();
      }

      if (!aired() && !noel) coin(c, t);
      const shine = (t * 0.6) % 3;
      if (shine < 0.4 && !aired() && !noel) {
        c.save();
        c.globalAlpha = Math.sin((shine / 0.4) * Math.PI);
        sparkle(c, COIN.x + 14, COIN.y - 17, 10);
        c.restore();
      }

      pigRipples(c, crowd);
      clubLights(c, t, crowd);
      billboardBulbs(c, t, false);
    });

    worm(ctx, t);
    if(Maps.desktop)pondGlints(ctx,t);
    onImage(ctx, (c) => pondLife(c, t, dt, crowd));
    swingSeat(ctx, t);

    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    pepeUpdate(t, crowd);
    pepe(ctx, t);

    // Pas de papillons dans la neige.
    for (const b of noel ? [] : BUTTERFLIES) {
      const threat = near(crowd, b.x, b.y, 80);
      if (threat) {
        const dx = b.x - threat.body.x || 1;
        const rush = window.WorldMaps.desktop && (Math.abs(threat.body.vx) > 180 || threat.body.vy < -180);
        b.vx += Math.sign(dx) * (rush ? 700 : 500) * dt;
        b.vy -= (rush ? 520 : 380) * dt;
        b.flee = rush ? 3.2 : 2.5;
      } else {
        b.flee = Math.max(0, b.flee - dt);
        b.vx += (b.home[0] + Math.sin(t * 0.9 + b.home[0]) * 40 - b.x) * 1.4 * dt;
        b.vy += (b.home[1] + Math.cos(t * 1.3 + b.home[0]) * 22 - b.y) * 1.4 * dt;
      }
      b.vx *= Math.exp(-1.6 * dt);
      b.vy *= Math.exp(-1.6 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.y = Math.min(b.y, gy(b.x) - 12);
      butterfly(ctx, b.x, b.y, b.color, t, b.vx);
    }

    // Oiseau sur la couronne : s'envole si quelqu'un monte, revient plus tard.
    BIRD.update(dt, t, crowd);
    BIRD.draw(ctx, t);
  }

  // Devant les personnages : la mare de l'image est vue un peu de haut (cochon et nénuphars en
  // perspective), donc pas de nappe d'eau dessinée en travers. Qui nage passe sous l'eau : on recopie
  // l'eau de l'image par-dessus ses jambes, un peu transparente. Props.water ne fait que les ronds et
  // les éclaboussures.
  const pondOf = () => [[WATER.x1, WATER.y], ...land.samples.filter(([x]) => x > WATER.x1 && x < WATER.x2).map(([x, y]) => [x, Math.max(WATER.y, y)]), [WATER.x2, WATER.y]];
  const POND = pondOf();
  const CLEAR = "rgba(0, 0, 0, 0)";
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const image = place();
    if (image) {
      const pond = Ink.pathOf(POND);
      const h = WATER.bottom - WATER.y;
      for (const person of crowd) {
        const { x, y } = person.body;
        if (x < WATER.x1 || x > WATER.x2 || y <= WATER.y + 2) continue;
        const left = x - 36;
        ctx.save();
        ctx.clip(pond);
        // Seulement autour du nageur, jusque sous ses pieds, en arrondi : pas une colonne d'eau jusqu'au fond de la mare,
        // qui se voyait comme un rectangle (elle lavait les ronds dans l'eau et tout ce qui flotte).
        ctx.beginPath();
        ctx.ellipse(x, WATER.y, 34, Math.max(10, y - WATER.y + 12), 0, 0, Math.PI);
        ctx.clip();
        ctx.globalAlpha = 0.8;
        const s = pixels(image) / K;
        ctx.drawImage(image, left * s, WATER.y * s, 72 * s, h * s, left, WATER.y, 72, h);
        // L'eau recopiée n'a plus ni cochon ni nénuphars (ils sont détachés de l'image) : on les repose par-dessus,
        // dans la même découpe, sinon un rectangle d'eau les efface autour du nageur.
        ctx.beginPath();
        ctx.rect(left, WATER.y, 72, h);
        ctx.clip();
        ctx.globalAlpha = 1;
        ctx.scale(K, K);
        for (const f of FLOATERS) floater(ctx, f, t);
        ctx.restore();
      }
    }
    Props.water(ctx, t, dt, crowd, WATER, land.samples, { colors: [CLEAR, CLEAR], line: CLEAR, glints: 0 });
    // Ce qu'on fait avec le décor : cœurs, pétales, mottes… puis les bulles et la flèche ↓ (la nuit,
    // c'est light qui les dessine, par-dessus le voile).
    onImage(ctx, (c) => drawBits(c, t, dt));
    if (nightOn < 0.01) {
      drawNotes(ctx, t);
      useHint(ctx, t, crowd);
      arrosoir(ctx, t, crowd);
    }
  }

  // ---------- La nuit : Kafville éclairée ----------

  // Petit grésillement, comme le néon de l'ampoule : léger frémissement et, de temps en temps, un raté.
  function flicker(t, i) {
    const miss = (t * 0.37 + i * 0.29) % 1 < 0.025 ? 0.45 : 1;
    return (0.9 + 0.1 * Math.sin(t * 19 + i * 2.1)) * miss;
  }
  // Une flamme : ça danse plus vite et plus doucement qu'un néon.
  const flame = (t, i) => 0.85 + 0.1 * Math.sin(t * 11 + i * 3) + 0.05 * Math.sin(t * 23 + i);

  // Un halo : le même dégradé pour chaque couleur, peint une fois sur un petit calque puis recopié à la
  // taille et à la force voulues (une soixantaine de dégradés recréés à chaque image, la nuit).
  const halos = new Map();
  function glow(c, x, y, r, alpha, color) {
    let halo = halos.get(color);
    if (!halo) {
      const [red, green, blue] = color;
      halo = document.createElement("canvas");
      halo.width = halo.height = 128;
      const g = halo.getContext("2d");
      const fade = g.createRadialGradient(64, 64, 1, 64, 64, 64);
      fade.addColorStop(0, `rgb(${red}, ${green}, ${blue})`);
      fade.addColorStop(0.35, `rgba(${red}, ${green}, ${blue}, .4)`);
      fade.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
      g.fillStyle = fade;
      g.fillRect(0, 0, 128, 128);
      halos.set(color, halo);
    }
    const before = c.globalAlpha;
    c.globalAlpha = before * Math.min(1, alpha);
    c.drawImage(halo, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = before;
  }
  const PINK_LIGHT = [255, 100, 205];
  const BULB_LIGHT = [255, 150, 225];
  const WARM_LIGHT = [255, 200, 110];
  const GOLD_LIGHT = [255, 210, 120];
  const RED_LIGHT = [255, 70, 70];
  const PURPLE_LIGHT = [170, 120, 255];

  // Ce que les lumières éclairent vraiment. Le voile de la nuit assombrit tout ; ce champ de lumière,
  // posé par-dessus en « color-dodge », multiplie les couleurs du décor (la lune un peu partout, beaucoup
  // plus près des lampes) : le décor retrouve ses couleurs là où c'est éclairé, sans voile de brouillard,
  // et les personnages qui passent dans la lumière s'éclairent aussi. Valeurs gardées sous ~0,6 (au-delà,
  // ça brûle). [x, y, rayon, couleur, force, étirement vertical], en coordonnées de l'image.
  const MOON = [50, 56, 84];
  const NIGHT_LIGHTS = [
    // Le château mis en lumière : projecteurs chauds au pied des murs, la couronne dorée, les fenêtres.
    [60, 610, 250, WARM_LIGHT, 0.3, 1.6],
    [242, 600, 230, WARM_LIGHT, 0.34, 1.5],
    [410, 610, 250, WARM_LIGHT, 0.3, 1.6],
    [245, 185, 115, GOLD_LIGHT, 0.32, 1],
    [92, 290, 70, WARM_LIGHT, 0.22, 1],
    [400, 315, 70, WARM_LIGHT, 0.22, 1],
    [391, 468, 70, WARM_LIGHT, 0.2, 1],
    // Les ampoules du Love, le décibelmètre, les lettres KAFKALINO, l'îlot et sa pièce.
    [780, 660, 190, PINK_LIGHT, 0.36, 1],
    [1097, 665, 190, PINK_LIGHT, 0.36, 1],
    [658, 538, 120, RED_LIGHT, 0.22, 1],
    [990, 575, 170, PINK_LIGHT, 0.24, 0.8],
    [875, 372, 90, GOLD_LIGHT, 0.2, 1],
    // La Kafboîte et le panneau du live.
    [1490, 625, 210, PINK_LIGHT, 0.36, 1],
    [1500, 527, 130, GOLD_LIGHT, 0.2, 1],
    [1501, 200, 260, PURPLE_LIGHT, 0.3, 1.1],
  ];
  let lightField = null;
  function buildLightField(image) {
    const field = document.createElement("canvas");
    field.width = W;
    field.height = H;
    const g = field.getContext("2d");
    g.fillStyle = `rgb(${MOON.join(", ")})`;
    g.fillRect(0, 0, W, H);
    g.scale(K, K);
    g.globalCompositeOperation = "lighter";
    for (const [x, y, r, [red, green, blue], force, stretch] of [...(noel ? NOEL_LIGHTS : NIGHT_LIGHTS), ...LANTERNS.map(([x, y]) => [x, y + 10, 120, WARM_LIGHT, 0.32, 1])]) {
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
    g.drawImage(image, 0, 0, W, H);
    return field;
  }

  // Peint après le voile de la nuit. D'abord le champ de lumière, puis de petits halos en « screen » autour
  // des sources, puis les sources elles-mêmes, nettes : les vraies vitres de l'image, l'arche, les
  // lanternes et la guirlande du château, les néons, les ampoules, les écrans. Tout s'allume au crépuscule.
  // La nuit du dernier passage de light : animateFront lui laisse alors les bulles.
  let nightOn = 0;
  // Les lumières de la nuit (le calque « color-dodge » repeindrait le décor) ne touchent pas au trou de l'écran.
  function lightAround(ctx, t, sky) {
    if (!holed()) return light(ctx, t, sky);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-10, -10, W + 20, H + 20);
    holeQuad().forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip("evenodd");
    light(ctx, t, sky);
    ctx.restore();
  }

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
      ctx.drawImage(lightField, 0, 0, W, H);
      ctx.restore();
    }
    onImage(ctx, (c) => {
      c.globalCompositeOperation = "screen";
      CASTLE_WINDOWS.forEach(([x, y, w, h]) => glow(c, x + w / 2, y + h / 2, h * 0.8, 0.3 * on, WARM_LIGHT));
      glow(c, GATE.x, 515, 60, 0.22 * on, WARM_LIGHT);
      glow(c, HATCH.x, HATCH.y - 6, 24, 0.5 * on, WARM_LIGHT);
      glow(c, GRATE.x, GRATE.y - 3, 22, 0.4 * on, WARM_LIGHT);
      LANTERNS.forEach(([x, y], i) => {
        const boost = 1 + lanternBoost(i, t);
        glow(c, x, y + 4, 30 * boost, Math.min(0.9, 0.5 * on * flame(t, i) * boost), WARM_LIGHT);
      });
      HOOKS.forEach((hook, i) => {
        const [cx, cy] = bulbCenter(hook, t, i);
        const flash = 1 + 1.2 * Math.exp(-Math.max(0, t - lampAt[i]) * 2);
        glow(c, cx, cy, 36 * Math.min(1.5, flash), Math.min(0.9, 0.42 * flicker(t, i) * on * flash), BULB_LIGHT);
      });
      const kick = clubKick(t);
      PORTHOLES.forEach(([x, y]) => glow(c, x, y, 17, (0.25 + 0.25 * kick) * on, PINK_LIGHT));
      glow(c, LOVE_SIGN[0], LOVE_SIGN[1], 44, 0.4 * on, PINK_LIGHT);
      glow(c, 1501, 200, 140, 0.14 * on, PURPLE_LIGHT);

      c.globalCompositeOperation = "source-over";
      c.globalAlpha = on;
      if (glass) {
        glass.windows.forEach((piece) => drawPicked(c, piece));
        if(Maps.desktop)castleLife(c,t);
        c.globalAlpha = on * 0.9;
        drawPicked(c, glass.arch);
        c.globalAlpha = on;
      }
      // À Noël : les ampoules dessinées (sous les panneaux, repeints ensuite).
      if (noel) treeLights(c, t, on);
      gateSign(c, true);
      // La bannière, le Bon Roi et les emotes du vote restent lisibles dans le noir.
      c.globalAlpha = on * 0.9;
      banner(c);
      bonRoi(c);
      arrows(c);
      skyScreen(c, t, true);
      voteDecor(c, t, true);
      plaqueTitle(c);
      voteGauge(c);
      if (!aired() && !noel) coin(c, t);
      c.globalAlpha = on;
      if (!noel) garland(c, t, true);
      LANTERNS.forEach((spot, i) => lantern(c, spot, t, i, true));
      // Les lettres KAFKALINO s'allument en néon (à Noël, c'est le sapin qui s'allume).
      if (!noel && hillLetters) {
        c.globalAlpha = on * (0.88 + 0.12 * flicker(t, 9));
        baked(c, "hill-neon", [HILL.x, HILL.y, HILL.w, HILL.h], (g) => {
          g.shadowColor = "#ff3fae";
          g.shadowBlur = 6;
          g.drawImage(hillLetters.neon, HILL.x, HILL.y, HILL.w, HILL.h);
        });
      }
      HOOKS.forEach((hook, i) => {
        c.globalAlpha = on * (0.75 + 0.25 * flicker(t, i));
        loveBulb(c, hook, t, i, true);
      });
      c.globalAlpha = on;
      // Les écrans : le décibelmètre et le panneau du live restent vifs dans le noir.
      decibelDisplay(c, t);
      c.globalAlpha = on * 0.9;
      billboard(c);
      c.globalAlpha = on;
      billboardBulbs(c, t, true);
      // La Kafboîte : enseigne, « ♥ !love », chenillard et hublots.
      clubName(c, true);
      loveSign(c, t, true);
      marqueeBulbs(c, t, true);
      portholes(c, t, lastCrowd, true);
    });
    // Les bulles et l'indice ↓ passent au-dessus du voile de la nuit.
    pepeBubble(ctx, t);
    drawNotes(ctx, t);
    useHint(ctx, t, lastCrowd);
    arrosoir(ctx, t, lastCrowd);
  }


  // ---------- Noël : Kafville sous la neige ----------
  // À Noël (Fete.season), la place a son propre dessin (place-noel.webp, le ciel découpé) : le grand sapin au milieu,
  // l'îlot du vote coupé en deux îles, la roue et le décibelmètre un peu à gauche, des sucres d'orge à la place des
  // lampadaires, la Kafboîte et l'arbre en fleurs un peu à droite, plus de colline aux lettres ni de pièce sur
  // son socle. Tout ce qui se pose sur l'image suit (sols, objets, panneaux) ; la carte change d'image même en
  // cours de route si la saison change (l'image tient lieu de vérité : la géométrie suit celle qu'on voit).
  const PLACE_SRC = "/assets/monde/kafville/place.webp?v=5";
  const NOEL_SRC = "/assets/monde/kafville/place-noel.webp?v=6";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /place-noel/.test(image?.src || "");
  let noel = false;

  // [objet, clé, valeur de l'année, valeur de Noël] : relevés une fois, au premier passage.
  let swaps = null;
  function seasonSwaps() {
    const list = [];
    const set = (target, values) => {
      if (!target) return;
      for (const [key, value] of Object.entries(values)) list.push([target, key, target[key], value]);
    };
    const at = (x1, x2, y) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y) });
    // Les sols : les deux îles, le décibelmètre, le chemin de ronde, le ponton, les branches, la Kafboîte.
    set(ISLAND, at(648, 795, 432));
    set(ISLAND_R, at(948, 1085, 432));
    set(METER_TOP, at(555, 697, 503));
    set(RAMPART, { y1: P(366), y2: P(366) });
    // Le ponton, devant le grand sapin : ↓ y ouvre un cadeau (noel.js), il ne fait donc plus passer à travers.
    set(PONTOON, { ...at(826, 996, 710), keep: true });
    set(BRANCHES[0], at(1088, 1290, 494));
    set(BRANCHES[1], at(1325, 1462, 422));
    set(AWNING, at(1414, 1606, 555));
    set(ROOF, at(1430, 1680, 487));
    set(WALKWAY, at(1376, 1720, 325));
    set(SWING, { x: P(1215), y: P(528) });
    set(SWING_SEAT, { x1: P(1215) - SWING_HALF, x2: P(1215) + SWING_HALF, y1: P(528) + SWING.rope, y2: P(528) + SWING.rope });
    set(WATER, { y: P(748) });
    set(climbs[1], { x1: P(1290), x2: P(1345), y1: P(492), y2: P(690) });
    set(climbs[2], { x1: P(1610), x2: P(1650) });
    // Le château : la porte et le cachot sont un peu plus bas ; la plaque de l'Appartakaf passe au-dessus de la
    // couronne de Noël, sous les créneaux.
    set(PRISON, { y: 440 });
    set(GATE_SIGN, { y1: 372, y2: 395, size: 14 });
    set(HATCH, { y: 366 });
    set(CASTLE_WINDOWS, { 2: [377, 452, 32, 56] });
    set(ARCH, { 1: 466, 3: 122 });
    set(LANTERNS, { 0: [176, 446], 1: [320, 446] });
    set(CHALK, { x: 383, y: 549, tilt: 0.15 });
    set(ARROWS, { foret: [52, 566], plage: [1630, 663] });
    // Le milieu : le décibelmètre et la roue, les sucres d'orge (on y pend les ampoules du Love), Pépé.
    set(METER, { x1: 555, x2: 697, top: 503 });
    set(SCREEN, { x1: 571, x2: 678, y1: 523, y2: 571 });
    set(WHEEL, { x: 620, y: 641, r: 42, tip: 581 });
    set(HOOKS, { 0: [730, 628], 1: [1143, 632] });
    set(LAMP_FEET, { 0: 703, 1: 1170 });
    set(PEPE, { x: P(516) });
    for (const use of USES) {
      if (use.x === 548) set(use, { x: 516 });
      else if (use.x === WHEEL.x) set(use, { x: 620 });
      else if (use.x === LAMP_FEET[0]) set(use, { x: 703 });
      else if (use.x === LAMP_FEET[1]) set(use, { x: 1170 });
    }
    // Le vote : un panneau sur chaque île, la plaque pendue sous l'île de droite.
    set(SIGNS[0], { x: 692, y: 382, tilt: -0.14, k: 0.92, frame: "#a8324a", panel: "#ffc4d4" });
    set(SIGNS[1], { x: 1057, y: 388, tilt: 0.19, k: 0.92, frame: "#a8693a", panel: "#fed28d" });
    set(PLAQUE, { x: 1016, top: 542, hang: [[968, 506], [1062, 506]] });
    // La Kafboîte, son panneau du live, ce qui est enterré.
    set(MARQUEE, { x1: 1469, x2: 1572, y1: 519, y2: 545 });
    set(LOVE_SIGN, { 0: 1522, 1: 470 });
    set(PORTHOLES, { 0: [1494, 622], 1: [1533, 622] });
    set(POSTER, { 0: [1561, 611], 1: [1594, 611], 2: [1594, 656], 3: [1561, 656] });
    set(CLUB_DOOR, { x: 1516 });
    set(Maps.kafville?.exits?.find((exit) => exit.to === "boite")?.door, { x: P(1516) });
    set(BILLBOARD, { 0: [1428, 158], 1: [1620, 146], 2: [1622, 256], 3: [1430, 268] });
    set(BILLBOARD_FRAME, { 0: [1413, 147], 1: [1630, 134], 2: [1632, 268], 3: [1416, 281] });
    set(VINYL, { 0: 153, 1: 839 });
    set(KAFCOIN, { 0: 1596, 1: 848, 2: 27 });
    return list;
  }

  // Passe la géométrie à Noël (ou la rend), et ce qui en découle : chenillards, mare, vitres et lumières à relire.
  function setSeason(on) {
    if (on === noel) return;
    noel = on;
    swaps ||= seasonSwaps();
    for (const [target, key, base, winter] of swaps) target[key] = on ? winter : base;
    BILLBOARD_BULBS.splice(0, Infinity, ...around(BILLBOARD_FRAME, 30));
    MARQUEE_BULBS.splice(0, Infinity, ...around(marqueeFrame(), 30));
    POND.splice(0, Infinity, ...pondOf());
    glass = null;
    lightField = null;
    bulbs = null;
  }

  // L'image montrée décide ; tant qu'elle n'est pas là, la saison voulue. Si la saison change pendant qu'on
  // est là, on charge l'autre image et on demande à repeindre le décor quand elle arrive.
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = place();
    setSeason(image ? isNoelImage(image) : want);
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const next = new Image();
    next.onload = () => {
      swapping = false;
      const map = Maps.kafville;
      if (!map.img || wantNoel() !== want) return;
      map.img.place = next;
      window.dispatchEvent(new Event("monde:repaint"));
    };
    next.onerror = () => {
      swapping = false;
      swapFailed = performance.now();
    };
    next.src = want ? NOEL_SRC : PLACE_SRC;
  }

  // Le soir, les ampoules dessinées s'allument : celles du grand sapin, du petit sapin, de la guirlande tendue
  // au-dessus de la place et de l'arbre en fleurs. On garde les pixels vifs et saturés de ces zones (les
  // ampoules, les reflets des boules), repeints par-dessus le voile, et un petit halo qui scintille sur chacune.
  // [x, y, w, h, sans le rose] : l'arbre en fleurs a ses fleurs roses vives, qui ne sont pas des ampoules.
  const BULB_ZONES = [[740, 148, 325, 462], [525, 380, 115, 230], [440, 150, 760, 175, true], [1225, 380, 185, 320, true]];
  const LIT = (r, g, b) => {
    const top = Math.max(r, g, b);
    return top > 222 && top - Math.min(r, g, b) > 95;
  };
  const LIT_NOT_PINK = (r, g, b) => LIT(r, g, b) && !(r > 200 && b > 90 && g < 175);
  // Les deux étoiles (le grand sapin, le petit) : allumées sur leur forme exacte (etoiles-noel.webp), et un halo
  // qui suit leurs branches (etoiles-halo-noel.webp, en « lighter ») ; les ampoules ne les prennent plus.
  const STAR_SRC = ["/assets/monde/kafville/etoiles-noel.webp?v=1", "/assets/monde/kafville/etoiles-halo-noel.webp?v=1"];
  let starImages = null;
  function stars(c, t, on) {
    if (on < 0.02) return;
    starImages ||= STAR_SRC.map((src) => {
      const image = new Image();
      image.src = src;
      return image;
    });
    if (!starImages.every((image) => image.complete && image.naturalWidth)) return;
    const [lit, halo] = starImages;
    c.save();
    c.globalAlpha = on;
    c.drawImage(lit, 0, 0, 1672, 941);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = on * (0.8 + 0.2 * Math.sin(t * 1.3));
    c.drawImage(halo, 0, 0, 1672, 941);
    c.restore();
  }
  // La couleur d'une ampoule ramenée à quelques teintes (un halo peint par teinte, voir glow).
  const BLUE_LIGHT = [120, 175, 255];
  const GREEN_LIGHT = [130, 255, 150];
  function tint(r, g, b) {
    if (b > r && b > g) return r > 150 ? PURPLE_LIGHT : BLUE_LIGHT;
    if (g > r && g > b) return GREEN_LIGHT;
    if (r > 200 && g > 170) return WARM_LIGHT;
    if (b > 140) return PINK_LIGHT;
    return RED_LIGHT;
  }
  let bulbs = null;
  function buildBulbs(image) {
    const pieces = BULB_ZONES.map(([x, y, w, h, pink]) => pickPixels(image, [x, y, w, h], pink ? LIT_NOT_PINK : LIT)).filter(Boolean);
    const spots = [];
    for (const piece of pieces) {
      const { canvas } = piece;
      const k = canvas.width / piece.w;
      let px;
      try {
        px = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      } catch {
        continue;
      }
      const cell = Math.max(2, Math.round(9 * k));
      for (let y = 0; y < canvas.height; y += cell) {
        for (let x = 0; x < canvas.width; x += cell) {
          let n = 0;
          const sum = [0, 0, 0];
          for (let j = y; j < Math.min(canvas.height, y + cell); j += 1) {
            for (let i = x; i < Math.min(canvas.width, x + cell); i += 1) {
              const o = (j * canvas.width + i) * 4;
              if (px[o + 3] < 128) continue;
              n += 1;
              sum[0] += px[o];
              sum[1] += px[o + 1];
              sum[2] += px[o + 2];
            }
          }
          if (n < cell * cell * 0.3) continue;
          spots.push({ x: piece.x + (x + cell / 2) / k, y: piece.y + (y + cell / 2) / k, color: tint(sum[0] / n, sum[1] / n, sum[2] / n), i: spots.length });
        }
      }
    }
    return { pieces, spots };
  }
  function treeLights(c, t, on) {
    const image = place();
    if (!image) return;
    if (!bulbs) bulbs = buildBulbs(image);
    bulbs.anim ||= window.NoelDeco?.fairyBulbs(bulbs.spots, 9, 1672);
    window.NoelDeco?.fairyFront(c, bulbs.anim, bulbs.pieces, on, on);
    stars(c, t, on);
  }
  // Derrière les joueurs, les ampoules du sapin et des guirlandes vivent de jour comme de nuit (NoelDeco.fairy : le
  // programme du boîtier, les ampoules qui s'éteignent et qui brillent) ; le soir, treeLights les rallume par-dessus.
  function fairyAnim(c, t) {
    const image = place();
    if (!image || !window.NoelDeco) return;
    if (!bulbs) bulbs = buildBulbs(image);
    bulbs.anim ||= window.NoelDeco.fairyBulbs(bulbs.spots, 9, 1672);
    window.NoelDeco.fairy(c, bulbs.anim, t, 0, 0);
  }
  // Les lumières de la nuit à Noël : le château pareil, le grand sapin et ses cadeaux, le petit sapin, la
  // guirlande, l'arbre en fleurs, les sucres d'orge, la Kafboîte et le panneau décalés comme sur le dessin.
  const NOEL_LIGHTS = [
    [60, 610, 250, WARM_LIGHT, 0.3, 1.6],
    [242, 610, 230, WARM_LIGHT, 0.34, 1.5],
    [410, 620, 250, WARM_LIGHT, 0.3, 1.6],
    [245, 185, 115, GOLD_LIGHT, 0.32, 1],
    [92, 290, 70, WARM_LIGHT, 0.22, 1],
    [400, 315, 70, WARM_LIGHT, 0.22, 1],
    [393, 480, 70, WARM_LIGHT, 0.2, 1],
    [880, 360, 300, GOLD_LIGHT, 0.34, 1.3],
    [890, 650, 230, WARM_LIGHT, 0.3, 0.6],
    [660, 480, 120, GOLD_LIGHT, 0.24, 1.4],
    [620, 240, 130, WARM_LIGHT, 0.14, 0.6],
    [1150, 240, 130, WARM_LIGHT, 0.14, 0.6],
    [1310, 560, 150, WARM_LIGHT, 0.22, 1.2],
    [730, 670, 170, PINK_LIGHT, 0.32, 1],
    [1143, 675, 170, PINK_LIGHT, 0.32, 1],
    [626, 548, 110, RED_LIGHT, 0.2, 1],
    [1514, 630, 210, PINK_LIGHT, 0.36, 1],
    [1522, 532, 130, GOLD_LIGHT, 0.2, 1],
    [1525, 207, 240, PURPLE_LIGHT, 0.3, 1.1],
  ];

  Maps.define({
    id: "kafville",
    sceneFinale(at) { fanfareAt = at; },
    sceneWave(t) {
      return [0,3,1,2].map(i => {
        const f = FLOATERS[i], [dx,dy] = idle(f,t);
        return [P(f.cx + f.dx + dx), P(f.line + f.dip + dy)];
      });
    },
    name: "Accueil",
    // Le carnet (H) : ce qu'on peut faire ici.
    tips: [
      "↓ devant la grande porte du château : l'Appartakaf, chez Kafkalino. ↓ devant la porte de droite : la Kafboîte.",
      "↓ sur la grille au sol, devant le cachot : les Oubliettes du Bon Roi.",
      "La mare : nage, rebondis sur le cochon-bouée ; il bouge, comme les nénuphars, quand on le touche.",
      "Le pommier donne une pomme de temps en temps : elle cale la faim et la soif.",
      "Le décibelmètre mesure le bruit que vous faites autour de lui.",
      "Grimpe : l'échelle mène aux remparts et au trône, le tronc aux branches et à la passerelle du panneau.",
    ],
    spawn: { x: P(300), y: gy(P(300)) },
    surfaces,
    climbs,
    waters: [WATER],
    sky: SKY,
    exits: [
      { side: "left", to: "foret", spawn: { x: 1236, y: 524, d: -1 } },
      { side: "right", to: "plage", spawn: { x: 44, y: 507, d: 1 } },
      // On arrive dans la Kafboîte en haut de son escalier, devant la porte, et on descend.
      { to: "boite", door: { x: P(CLUB_DOOR.x), w: P(CLUB_DOOR.w), y: P(CLUB_DOOR.y) }, spawn: { x: 132, y: 278, d: -1 } },
      // L'Appartakaf (cartes à part) : la porte ne s'ouvre qu'une fois la carte chargée. On arrive
      // au bord gauche du Kafkanap (valeur provisoire, en attendant ses surfaces).
      { to: "kafkanap", door: { x: P(GATE.x), w: P(GATE.w), y: P(GATE.y) }, spawn: { x: 90, y: 600, d: 1 } },
      // La trappe du chemin de ronde descend à la Kafkuisine : on arrive sous le Velux.
      { to: "kafkuisine", door: { x: P(HATCH.x), w: P(HATCH.w), y: P(HATCH.y) }, spawn: { x: 380, y: 170, d: 1 } },
      // La grille devant le cachot descend aux Oubliettes du Bon Roi : on arrive au pied de leur échelle.
      { to: "oubliettes", door: { x: P(GRATE.x), w: P(GRATE.w), y: P(GRATE.y) }, spawn: { x: 86, y: 568, d: 1 } },
    ],
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    animateLight: lightAround,
    skyHole,
    leave: liveLeave,
    onShare,
    shared,
  });
  // Les images, relues à chaque chargement : la place de l'année ou celle de Noël, selon la saison du moment.
  const ART = { cochon: "/assets/monde/kafville/mare-cochon.webp?v=1", nenupharA: "/assets/monde/kafville/mare-nenuphar-a.webp?v=1", nenupharB: "/assets/monde/kafville/mare-nenuphar-b.webp?v=1", nenupharC: "/assets/monde/kafville/mare-nenuphar-c.webp?v=1" };
  Object.defineProperty(Maps.kafville, "art", { enumerable: true, configurable: true, get: () => ({ place: wantNoel() ? NOEL_SRC : PLACE_SRC, ...ART }) });
})();
