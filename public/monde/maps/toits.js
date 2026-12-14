/* Les Toits — à gauche de la Forêt, là où la rue finit contre un mur de briques percé d'une arche (elle
   mène à la Gare). Le décor est une
   illustration (assets/monde/toits/toits.webp) dont le ciel est découpé : le vrai ciel de jour et de nuit
   passe derrière. Le code y écrit les enseignes (PLATEAU, SUPERMARCHÉ, la plaque Immigré, KAFÉ CHEZ KAF,
   LA FORÊT) et dessine ce qui bouge : la corde à linge et son linge, le panneau ON AIR et le
   voyant du mât, l'affiche du bisou sur le panneau, la vitrine du supermarché (l'ancienne laverie : ses rayons remplacent
   les machines), la vapeur de l'égout et de la clim, la télé du vieux monsieur, les pigeons, la grenouille
   du Kafé.
   Tout le décor réagit (ce que chacun fait se voit chez tous) :
   - ↓ devant : la benne (un chat sort la tête), la porte du vieil immeuble (le vieux monsieur râle, sa
     télé s'affole), la vitrine du supermarché (un produit saute du rayon, l'affiche PROMO bat), la
     plaque d'égout (on descend aux Égouts, un écho remonte), la porte du supermarché (on y entre), la porte du studio (on entre au studio
     Immigré, et ON AIR s'affole),
     la vitrine du Kafé (l'expresso coule, une tasse fume sur la table), la porte du Kafé (on entre au Kafé
     Chez Kaf, sa clochette tinte), le réverbère
     (il grésille), la flèche LA FORÊT ;
   - s'asseoir (↓) : les chaises du Kafé (une tasse arrive ; ou bien le verre ou le plat qu'on tient se pose
     sur la table, et revient en main le temps d'une gorgée, comme au saloon), les rebords de fenêtre, le pilier du coin, le
     bord du toit, l'étoile de la loge, les bords de la plateforme de l'antenne et du panneau, la flèche ;
   - atterrir : la benne (CLONG), les paliers de l'escalier de secours (ils sonnent ; de la benne au toit,
     le temps s'affiche), l'étoile, l'antenne râteau (la télé passe en neige), le toit de tôle, le château
     d'eau (il éclabousse), la corde (le linge danse, une chaussette tombe parfois), la table, les chaises,
     le réverbère, la flèche, les rebords de fenêtre (on te le fait remarquer) ;
   - sans touche : les jets de vapeur (égout, clim du supermarché) propulsent ; monter sur le panneau allume l'affiche
     (le titre brille, les palmiers dansent) et fait pleuvoir des Kafpoints ; monter à l'antenne passe ON AIR en direct (Immigré FM s'y entend) ;
     le store rebondit ; les pigeons s'envolent.
   Le soir, les fenêtres et les vitrines s'allument ; à minuit, quand le quartier dort, les fenêtres s'éteignent, le Kafé passe en veilleuse et le supermarché reste allumé. Toute la nuit, le réverbère, l'affiche sous ses projecteurs, ON AIR et l'étoile brillent, et le
   projecteur du Plateau balaie le ciel.
   Chemins : rue → benne → escalier de secours → toit → loge du Plateau, étoile, antenne râteau ;
   rue → corniche de la vitrine → enseigne SUPERMARCHÉ → toit du supermarché (ou l'échelle, ou la vapeur de
   l'égout) → château d'eau → corde à linge → toit du studio → pylône → plateforme → mât ; rue → rebords
   de fenêtre du studio → toit ; toit du studio → toit du Kafé → rambarde → panneau de l'affiche (ou son
   échelle) ; rue → table → store (rebond) → rebords → toit du Kafé ; réverbère ; marches → talus de la
   Forêt. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const Physics = window.WorldPhysics;
  const { sparkle } = Props;
  const { W, IMG, SIGN } = Maps;
  const { INK, seeded, lerp } = Ink;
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
  const slope = (x1, y1, x2, y2) => ({ x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2) });
  // Plateforme qui suit une ligne (pente de toit, corde) : on la traverse par en dessous.
  const ledge = (points, extra = {}) => Ink.ledge(at(points)).map((s) => Object.assign(s, extra));
  const place = () => Maps.toits?.img?.place || null;
  const bisou = () => Maps.toits?.img?.bisou || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Le sol : la rue (les pieds au milieu du trottoir), puis les marches qui montent au talus de la Forêt.
  // En segments droits : une courbe lissée écraserait les marches en un mur.
  const STREET = 824;
  const GROUND = at([[-50, STREET], [1470, STREET], [1492, 818], [1510, 800], [1530, 778], [1548, 752], [1562, 727], [1574, 705], [1600, 697], [1640, 694], [1720, 694]]);
  const land = { surfaces: GROUND.slice(1).map(([x2, y2], i) => ({ x1: GROUND[i][0], y1: GROUND[i][1], x2, y2, solid: true, sink: 5 })) };

  // La benne et l'escalier de secours du vieil immeuble : quatre volées en zigzag, de la benne au toit, et
  // trois paliers. On monte en marchant (au palier, on fait demi-tour) ; pour redescendre, ↓ fait passer à
  // travers, ou l'on saute.
  const BIN = { x: 133, y: 728, shape: [[46, 716], [60, 702], [100, 688], [160, 688], [175, 704], [214, 708], [222, 716], [220, 834], [46, 834]] };
  const BIN_LID = span(52, 214, BIN.y);
  const LANDINGS = [span(285, 398, 581), span(108, 205, 478), span(285, 398, 383)];
  const LANDING_ART = [[282, 573, 120, 22], [104, 470, 106, 22], [282, 375, 120, 22]];
  const FLIGHTS = [slope(140, 728, 285, 581), slope(205, 478, 285, 581), slope(205, 478, 285, 383), slope(200, 287, 285, 383)];

  // Le vieil immeuble : son toit-terrasse (le palier du haut en fait partie), le pilier de pierre contre le
  // mur, la loge du Plateau QVGDK (sa porte, son toit, l'étoile), la vieille antenne râteau, la porte d'en
  // bas et les fenêtres (la télé du vieux monsieur est derrière la deuxième).
  const ROOF = span(108, 432, 287);
  const ROOF_EDGE = span(432, 470, 287, { seat: true });
  const PILLAR = span(68, 108, 263, { seat: true });
  const LOGE = { door: 315, floor: 287 };
  const LOGE_ROOF = span(195, 405, 180);
  const STAR = { x: 298, y: 150, rect: [264, 118, 68, 64], top: span(279, 318, 147, { seat: true }) };
  const AERIAL = { shape: [[356, 98], [464, 98], [464, 142], [400, 142], [400, 178], [386, 178], [386, 142], [356, 142]], bar: ledge([[364, 108], [456, 128]]) };
  const OLD_DOOR = { x: 324 };
  const OLD_WINDOWS = [[146, 356, 44, 78], [325, 452, 46, 68], [143, 556, 47, 80]];
  const TV = OLD_WINDOWS[1];

  // Le supermarché (l'ancienne laverie de l'illustration, LAV_ dans le code) : la corniche au-dessus de la
  // vitrine, l'enseigne, le toit de tôle, la sortie de la clim (un jet), l'échelle, le château d'eau, la
  // vitrine et ses trois rayons (peints par-dessus les machines à laver), la porte et la plaque d'égout devant.
  const LAV_LEDGE = span(460, 692, 643);
  const LAV_SIGN = span(525, 697, 589);
  const LAV_ROOF = span(438, 808, 556);
  const VENT = { x1: 482, x2: 536, y: 535 };
  const VENT_TOP = span(VENT.x1, VENT.x2, VENT.y);
  const LADDER = { x1: 748, x2: 780, top: 484, bottom: 626 };
  const TANK = { x: 674, rect: [608, 384, 132, 132], drip: [700, 512], cap: ledge([[615, 422], [645, 405], [668, 394], [684, 394], [708, 406], [733, 421]]) };
  const VITRINE = { x: 472, y: 656, w: 211, h: 119 };
  const SHELVES = [{ x1: 478, x2: 546 }, { x1: 552, x2: 612 }, { x1: 618, x2: 677 }];
  const SHELF_ROWS = [700, 731, 764];
  const LAV_DOOR = { x: 740 };
  const MANHOLE = { x: 557, y: 821, rect: [502, 806, 110, 32] };

  // La corde à linge, du château d'eau au toit du studio : on marche dessus, elle ploie.
  const ROPE = [[733, 423], [760, 434], [788, 439], [816, 436], [846, 430]];
  const ROPE_SURFACES = ledge(ROPE);

  // Le studio Immigré : les pentes et le faîte du toit d'ardoise, les rebords de fenêtre, le pylône (ON AIR
  // y est accroché), sa plateforme et le mât d'Immigré FM.
  const STUDIO = { door: 910 };
  const STUDIO_RIDGE = span(887, 1010, 366);
  const STUDIO_ROOF = [...ledge([[806, 494], [887, 366]]), STUDIO_RIDGE, ...ledge([[1010, 366], [1078, 492]])];
  const STUDIO_SILLS = [span(884, 940, 603, { seat: true }), span(983, 1037, 603, { seat: true }), span(983, 1037, 741, { seat: true })];
  const TOWER = { x1: 918, x2: 990, top: 250, bottom: 366 };
  const DECK = [span(897, 918, 249, { seat: true }), span(918, 990, 249), span(990, 1008, 249, { seat: true })];
  const MAST = { x: 936, top: 165, lamp: 160 };
  const ON_AIR = { x: 954, y: 300, w: 86, h: 28 };
  const STUDIO_WINDOWS = [[887, 535, 52, 70], [987, 535, 52, 70], [987, 668, 52, 74], [955, 420, 36, 52]];

  // Le Kafé Chez Kaf : son toit, la rambarde, le panneau de l'affiche (son échelle à gauche), les rebords de
  // fenêtre, le store (il fait rebondir), la table et les deux chaises de la terrasse.
  const CAFE = { roof: 467, door: 1352, shop: 1212 };
  const CAFE_ROOF = span(1098, 1425, CAFE.roof);
  const RAIL = span(1100, 1420, 424);
  const BOARD = { top: 300, panel: [1150, 312, 265, 93], lamps: [1180, 1286, 1392] };
  const BOARD_TOP = [span(1112, 1395, BOARD.top), span(1395, 1428, BOARD.top, { seat: true })];
  const BOARD_LADDER = { x1: 1110, x2: 1137 };
  const CAFE_SILLS = [span(1167, 1233, 582, { seat: true }), span(1300, 1366, 582, { seat: true })];
  const AWNING = { rect: [1120, 600, 306, 78] };
  const AWNING_TOP = span(1127, 1418, 610, { bounce: 980 });
  const TABLE = { x: 1214, y: 754, shape: [[1170, 748], [1258, 748], [1258, 766], [1224, 766], [1224, 808], [1240, 820], [1188, 820], [1204, 808], [1204, 766], [1170, 766]] };
  const TABLE_TOP = span(1172, 1256, TABLE.y);
  const CHAIRS = [
    { x: 1153, cup: 1190, shape: [[1120, 746], [1160, 746], [1162, 777], [1186, 777], [1186, 828], [1120, 828]] },
    { x: 1273, cup: 1240, shape: [[1270, 742], [1310, 742], [1310, 830], [1238, 830], [1238, 775], [1268, 775]] },
  ];
  const CHAIR_SEATS = [span(1124, 1182, 785, { seat: true }), span(1244, 1302, 782, { seat: true })];
  const CAFE_WINDOWS = [[1175, 515, 55, 68], [1309, 515, 55, 68]];
  const CAFE_SHOPS = [[1336, 703, 32, 36]];   // la petite vitre de la porte (la vitrine a sa salle, ROOM)

  // Le réverbère au pied des marches, et la flèche de la Forêt plantée dans le talus.
  const LAMP = { x: 1470, y: 585, shape: [[1462, 544], [1478, 544], [1502, 568], [1494, 578], [1490, 608], [1450, 608], [1446, 578], [1438, 568]], top: span(1450, 1490, 556) };
  const ARROW = { x: 1604, shape: [[1550, 606], [1622, 600], [1624, 592], [1658, 628], [1624, 664], [1622, 654], [1596, 654], [1596, 696], [1578, 696], [1578, 658], [1550, 658]], top: span(1556, 1628, 612, { seat: true }) };

  const surfaces = [
    ...land.surfaces,
    BIN_LID, ...FLIGHTS, ...LANDINGS,
    ROOF, ROOF_EDGE, PILLAR, LOGE_ROOF, STAR.top, ...AERIAL.bar,
    LAV_LEDGE, LAV_SIGN, LAV_ROOF, VENT_TOP, ...TANK.cap, ...ROPE_SURFACES,
    ...STUDIO_ROOF, ...STUDIO_SILLS, ...DECK,
    CAFE_ROOF, RAIL, ...BOARD_TOP, ...CAFE_SILLS, AWNING_TOP, TABLE_TOP, ...CHAIR_SEATS,
    LAMP.top, ARROW.top,
  ];

  // Échelle du supermarché (du mur jusqu'au-dessus du toit, vers le château d'eau), pylône de l'antenne
  // (jusqu'à sa plateforme), mât (au-dessus), échelle du panneau de l'affiche.
  const climbs = [
    { x1: P(LADDER.x1), x2: P(LADDER.x2), y1: P(LADDER.top), y2: P(LADDER.bottom) },
    { x1: P(TOWER.x1), x2: P(TOWER.x2), y1: P(TOWER.top), y2: P(TOWER.bottom) },
    { x1: P(MAST.x - 9), x2: P(MAST.x + 9), y1: P(MAST.top), y2: P(TOWER.top) },
    { x1: P(BOARD_LADDER.x1), x2: P(BOARD_LADDER.x2), y1: P(BOARD.top), y2: P(CAFE.roof) },
  ];

  // Les jets de vapeur, sur l'horloge commune : tout le monde les voit souffler en même temps. L'égout
  // envoie sur le toit du supermarché ; la sortie de la clim, jusqu'au toit du vieil immeuble.
  const puff = (period, on, offset) => (t) => ((t + offset) % period) < on;
  const manholeOn = puff(4.4, 1.1, 0);
  const ventOn = puff(3.6, 0.9, 1.7);
  const launchers = [
    { x1: P(MANHOLE.x - 34), x2: P(MANHOLE.x + 34), y1: P(760), y2: P(STREET + 3), power: 1100, active: manholeOn },
    { x1: P(VENT.x1 + 4), x2: P(VENT.x2 - 4), y1: P(505), y2: P(VENT.y + 3), power: 1060, active: ventOn },
  ];

  // ---------- Petits outils ----------

  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }

  // Pixels d'une zone de l'image gardés selon leur couleur (le reste devient transparent), recolorés au
  // besoin : la vitre à sa forme exacte, à la finesse du fichier. null si l'image ne se lit pas.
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

  // Un objet de l'image découpé tel quel : son rectangle, l'ovale qu'il contient (round) ou un contour
  // (shape, en coordonnées de l'image, le rectangle en est déduit). null si l'image ne se lit pas.
  function cutPiece(image, { rect = null, round = false, shape = null }) {
    try {
      const xs = shape ? shape.map(([px]) => px) : [];
      const ys = shape ? shape.map(([, py]) => py) : [];
      const [x, y, w, h] = rect || [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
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
  // draw (facultatif) dessine ce qui est posé dessus (texte) et suit le même mouvement.
  const kicks = new Map();
  const kick = (key, t) => kicks.set(key, t);
  const kicked = (key, t, within) => t - (kicks.get(key) ?? -99) < within;
  function boing(c, piece, key, t, amount = 0.2, { top = false, draw = null } = {}) {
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
      c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);
    }
    draw?.(c);
    c.restore();
  }

  // Ce que l'image donne une fois chargée : ses vitres (à rallumer la nuit), la vitre de la télé, et les
  // objets découpés qui font « boing ».
  const GLASS = (r, g, b) => r > 232 && g > 212 && b < 180;
  const SHOP = (r, g, b) => r > 222 && g > 120 && b < 150 && r - b > 100;
  const UNLIT = (r, g, b) => r > 190 && g > 165 && b < 215 && r - b > 20;
  const warmer = (r, g, b) => [255, Math.min(255, g + 20), Math.min(210, b + 60)];
  let picked = null;
  function readArt(image) {
    const glass = (rect, keep = GLASS) => pickPixels(image, rect, keep, warmer);
    const cut = (item) => cutPiece(image, item);
    return {
      // Le soir, tout est allumé. À minuit, seul le supermarché le reste : les fenêtres passent au noir, la vitrine du Kafé en veilleuse.
      storeDoor: glass([733, 693, 22, 36]),
      windowsLit: [...OLD_WINDOWS, ...STUDIO_WINDOWS, ...CAFE_WINDOWS].map((rect) => glass(rect)).filter(Boolean),
      shopsLit: CAFE_SHOPS.map((rect) => glass(rect, SHOP)).filter(Boolean),
      windows: [...OLD_WINDOWS, ...STUDIO_WINDOWS, ...CAFE_WINDOWS].map((rect) => pickPixels(image, rect, UNLIT, (r, g, b) => [r * 0.13, g * 0.15, b * 0.3 + 26])).filter(Boolean),
      shops: CAFE_SHOPS.map((rect) => pickPixels(image, rect, SHOP, (r, g, b) => [r * 0.3, g * 0.2, b * 0.16])).filter(Boolean),
      // La vitrine du Kafé passé minuit : celle du soir, adoucie.
      shopsCosy: CAFE_SHOPS.map((rect) => pickPixels(image, rect, SHOP, cosyTone)).filter(Boolean),
      tv: pickPixels(image, TV, GLASS, (r, g) => [90 + (g - 212) * 0.8, 170 + (g - 212) * 0.6, 255]),
      lampGlass: pickPixels(image, [1448, 562, 46, 44], GLASS),
      lampOff: pickPixels(image, [1448, 562, 46, 44], GLASS, (r, g, b) => [r * 0.42, g * 0.4, b * 0.5]),
      bin: cut({ shape: BIN.shape }),
      landings: LANDING_ART.map((rect) => cut({ rect })),
      star: cut({ rect: STAR.rect }),
      aerial: cut({ shape: AERIAL.shape }),
      tank: cut({ rect: TANK.rect }),
      awning: cut({ rect: AWNING.rect }),
      table: cut({ shape: TABLE.shape }),
      chairs: CHAIRS.map((chair) => cut({ shape: chair.shape })),
      lamp: cut({ shape: LAMP.shape }),
      arrow: cut({ shape: ARROW.shape }),
      manhole: cut({ rect: MANHOLE.rect, round: true }),
    };
  }

  // ---------- Ciel ----------

  const SKY = { colors: ["#5f86e6", "#9bb7f2", "#ffc8b4", "#ffe2d2"], bottom: P(760) };
  function paintSky() {}

  // Un avion qui passe (les étoiles et la lune sont dans sky.js).
  function animateSky(ctx, t) {
    const lap = (t % 46) / 46;
    if (lap >= 0.6) return;
    const x = -40 + (lap / 0.6) * (W + 80);
    const y = 50 + lap * 40;
    ctx.fillStyle = "rgba(255, 255, 255, .7)";
    ctx.fillRect(x, y, 3, 2);
    if ((t * 2) % 1 < 0.2) {
      ctx.fillStyle = "#ff5a5a";
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, 2.4, 0, TAU);
      ctx.fill();
    }
  }

  // ---------- Décor fixe : l'illustration et ce qu'on écrit dessus ----------

  function paintBack(ctx) {
    seasonSync();
    const image = place();
    if (!image) {
      fallback(ctx);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
    if (!picked) picked = readArt(image);
    onImage(ctx, (c) => {
      drawStore(c);
      drawCafe(c);
      signs(c);
      passage(c);
    });
  }

  // L'arche percée dans le mur de briques, à gauche : on y voit le quai de la Gare (le bord gauche y mène).
  // Le ciel passe par le haut de l'ouverture ; la benne verte reste devant.
  function passage(c) {
    const opening = () => {
      c.beginPath();
      c.moveTo(4, 826);
      c.lineTo(4, 700);
      c.arc(25, 700, 21, Math.PI, 0);
      c.lineTo(46, 826);
      c.closePath();
    };
    c.save();
    c.beginPath();
    c.rect(-10, 600, 72, 114);
    c.rect(-10, 714, 58, 26);
    c.rect(-10, 740, 66, 86);
    c.clip();
    c.lineJoin = "round";
    c.save();
    opening();
    c.clip();
    c.globalCompositeOperation = "destination-out";
    c.fillRect(0, 670, 50, 160);
    c.globalCompositeOperation = "source-over";
    // Au fond : le mur rose de la gare, l'escalier de la passerelle, un lampadaire, le quai et sa bande jaune.
    c.fillStyle = "#df97b6";
    c.fillRect(0, 728, 50, 76);
    c.strokeStyle = "rgba(120, 40, 80, .35)";
    c.lineWidth = 1.5;
    for (const y of [746, 764, 782]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(50, y);
      c.stroke();
    }
    c.fillStyle = "#2b3150";
    c.beginPath();
    c.moveTo(0, 804);
    c.lineTo(0, 744);
    c.lineTo(24, 804);
    c.closePath();
    c.fill();
    c.strokeStyle = "#4a5378";
    for (let i = 1; i < 6; i += 1) {
      c.beginPath();
      c.moveTo(0, 744 + i * 10);
      c.lineTo(i * 4, 744 + i * 10);
      c.stroke();
    }
    c.fillStyle = "#2f6a5a";
    c.fillRect(35, 744, 3, 60);
    c.beginPath();
    c.arc(36.5, 741, 4.5, 0, TAU);
    c.fillStyle = "#ffe9a8";
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#b7a3d4";
    c.fillRect(0, 802, 50, 26);
    c.fillStyle = "#f2c230";
    c.fillRect(0, 811, 50, 5);
    c.fillStyle = "rgba(40, 20, 50, .25)";
    c.fillRect(0, 802, 50, 3);
    // L'ombre du tunnel sur le pourtour.
    opening();
    c.lineWidth = 10;
    c.strokeStyle = "rgba(70, 25, 60, .45)";
    c.stroke();
    c.restore();
    // Les claveaux de l'arche et les pierres des piédroits, comme le pilier rose d'à côté.
    const stone = (draw, fill) => {
      draw();
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = INK;
      c.stroke();
    };
    const STONES = 7;
    for (let i = 0; i < STONES; i += 1) {
      const a1 = Math.PI + (i / STONES) * Math.PI;
      const a2 = Math.PI + ((i + 1) / STONES) * Math.PI;
      const out = i === 3 ? 36 : 33;
      stone(() => {
        c.beginPath();
        c.arc(25, 700, 21, a1, a2);
        c.arc(25, 700, out, a2, a1, true);
        c.closePath();
      }, i % 2 ? "#eab3c2" : "#f3c3cf");
    }
    for (let y = 700, i = 0; y < 824; y += 25, i += 1) {
      const h = Math.min(25, 826 - y);
      stone(() => { c.beginPath(); c.roundRect(46, y, i % 2 ? 9 : 12, h, 3); }, i % 2 ? "#f3c3cf" : "#eab3c2");
      stone(() => { c.beginPath(); c.roundRect(-8, y, i % 2 ? 12 : 9, h, 3); }, i % 2 ? "#eab3c2" : "#f3c3cf");
    }
    c.restore();
    // La plaque verte, au-dessus de l'arche.
    plaque(c, 31, 652, 54, 17, "← GARE", { fill: "#2f6656", color: "#ffd23e", size: 10 });
  }

  // Sans l'image (pas encore chargée, ou introuvable) : la rue et les toits en aplats.
  function fallback(ctx) {
    ctx.fillStyle = "#3a2f4a";
    for (const [x1, y1, x2] of [[70, 287, 470], [438, 556, 808], [806, 366, 1078], [1085, 467, 1425]]) ctx.fillRect(P(x1), P(y1), P(x2 - x1), P(STREET - y1));
    ctx.fillStyle = "#a497b6";
    ctx.fillRect(0, P(STREET), W, Maps.H - P(STREET));
  }

  // Une petite plaque peinte (fond, liseré, texte).
  function plaque(c, x, y, w, h, text, { fill, color, size = 14 }) {
    c.save();
    Art.roundRect(c, x - w / 2, y - h / 2, w, h, 4);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = INK;
    c.stroke();
    c.font = `700 ${size}px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(text, x, y + 1);
    c.restore();
  }

  function signs(c) {
    // La loge du Plateau : sa plaque à gauche de la porte, un papier punaisé à droite.
    plaque(c, 243, 240, 78, 24, "PLATEAU", { fill: "#2b1d52", color: "#ffd23e" });
    c.save();
    c.translate(371, 254);
    c.rotate(0.07);
    plaque(c, 0, 0, 38, 22, "ENTREZ ↓", { fill: "#fff6d8", color: INK, size: 8 });
    c.restore();
    Ink.signText(c, "SUPERMARCHÉ", 611, 611, { size: 25, color: "#4cc764", seed: 48, line: 3 });
    // La plaque Immigré Production, entre la fenêtre et l'arche de la porte du studio.
    if (!Maps.imageContain(c, IMG.plaque, 874, 618, 72, 28)) Ink.signText(c, "IMMIGRÉ", STUDIO.door, 632, { size: 15, color: "#ffd23e", seed: 69 });
    // À Noël, un peu plus haut : sur la neige du rebord, au-dessus de la guirlande.
    Ink.signText(c, "KAFÉ CHEZ KAF", 1262, noel ? 476 : 482, { size: 19, color: "#ff5a4f", seed: 92, line: 3 });
  }

  // ---------- Bulles et petites particules ----------

  // Ce que dit le décor (le vieux monsieur, le chat, le studio…), en coordonnées de la carte. Une nouvelle
  // bulle de la même clé remplace l'autre.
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
      ctx.translate(clamp(n.x, w / 2 + 4, W - w / 2 - 4), Math.max(h, n.y - h / 2));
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

  // Bulles de savon, vapeur, poussière, étincelles, grains de café, en coordonnées de l'image.
  const bits = [];
  const BITS = {
    bubble: { life: 2.6, gravity: -40, drag: 1.2 },
    steam: { life: 1.4, gravity: -46, drag: 2 },
    dust: { life: 0.9, gravity: 60, drag: 3 },
    spark: { life: 0.8, gravity: 0, drag: 2 },
    drop: { life: 0.9, gravity: 900, drag: 0.5 },
    bean: { life: 1.6, gravity: -30, drag: 1.5 },
  };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0, vx = 0 } = {}) {
    if (bits.length > 400) return;
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t,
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
      if (age > kind.life || age < 0) {
        if (age >= 0) bits.splice(i, 1);
        continue;
      }
      b.vx *= Math.exp(-kind.drag * dt);
      b.vy = b.vy * Math.exp(-kind.drag * dt) + kind.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === "bubble" || b.kind === "bean") b.x += Math.sin(age * 5 + b.seed) * 14 * dt;
      c.save();
      c.globalAlpha = Math.min(1, (kind.life - age) * 2.5);
      c.translate(b.x, b.y);
      c.rotate(b.spin * age);
      c.scale(b.size, b.size);
      if (b.kind === "bubble") {
        c.beginPath();
        c.arc(0, 0, 4.5, 0, TAU);
        c.fillStyle = "rgba(220, 245, 255, .3)";
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = "rgba(255, 255, 255, .9)";
        c.stroke();
        c.fillStyle = "rgba(255, 255, 255, .9)";
        c.fillRect(-2, -2.4, 1.6, 1.6);
      } else if (b.kind === "steam" || b.kind === "dust") {
        c.globalAlpha *= b.kind === "dust" ? 0.5 : 0.45;
        c.beginPath();
        c.arc(0, 0, 3 + age * (b.kind === "dust" ? 12 : 10), 0, TAU);
        c.fillStyle = b.kind === "dust" ? "#d9c8d6" : "#ffffff";
        c.fill();
      } else if (b.kind === "drop") {
        c.beginPath();
        c.ellipse(0, 0, 2.6, 3.6, 0, 0, TAU);
        c.fillStyle = "#8fd8ff";
        c.fill();
      } else if (b.kind === "bean") {
        c.beginPath();
        c.ellipse(0, 0, 4.5, 6, 0, 0, TAU);
        c.fillStyle = "#6b3e1f";
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = INK;
        c.stroke();
        c.beginPath();
        c.moveTo(0, -4.5);
        c.quadraticCurveTo(-2, 0, 0, 4.5);
        c.stroke();
      } else sparkle(c, 0, 0, 7);
      c.restore();
    }
  }

  // ---------- Ce qui bouge sur l'image ----------

  // La télé du vieux monsieur : QVGDK en boucle, lumière bleue qui saute. Elle s'affole quand on toque
  // chez lui, passe en neige quand on atterrit sur son antenne. La nuit, il dort (WorldSky.asleep) : télé
  // éteinte, sauf une minute quand on le réveille.
  const oldAsleep = (t) => Boolean(window.WorldSky?.asleep?.("vieux monsieur", t));
  let tvAt = -99;
  let snowAt = -99;
  let snowCanvas = null;
  function tv(c, t, alpha = 1) {
    const piece = picked?.tv;
    if (!piece || (oldAsleep(t) && t - tvAt > 60 && t - snowAt > 2.4)) return;
    const busy = t - tvAt < 4 ? 0.25 * Math.sin(t * 37) : 0;
    c.save();
    c.globalAlpha = alpha * clamp(0.55 + 0.3 * Math.sin(t * 13) * Math.sin(t * 5.3) + busy, 0.15, 1);
    drawPicked(c, piece);
    c.restore();
    if (t - snowAt > 2.4) return;
    // La neige : du bruit gris, découpé à la forme de la vitre.
    const { width, height } = piece.canvas;
    if (!snowCanvas) {
      snowCanvas = document.createElement("canvas");
      snowCanvas.width = width;
      snowCanvas.height = height;
    }
    const g = snowCanvas.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, width, height);
    for (let y = 0; y < height; y += 3) {
      for (let x = 0; x < width; x += 3) {
        const v = 90 + Math.random() * 165;
        g.fillStyle = `rgb(${v}, ${v}, ${v})`;
        g.fillRect(x, y, 3, 3);
      }
    }
    g.globalCompositeOperation = "destination-in";
    g.drawImage(piece.canvas, 0, 0);
    c.save();
    c.globalAlpha = alpha * 0.9;
    c.drawImage(snowCanvas, piece.x, piece.y, piece.w, piece.h);
    c.restore();
  }

  // La vitrine du supermarché, peinte une fois par-dessus les machines à laver de l'illustration : le mur du
  // fond, trois rayons garnis, l'étoile -50 % collée sur la vitre, le reflet ; l'affiche PROMO par-dessus.
  const PRODUCTS = ["#ff5a4f", "#ffd23e", "#4cc764", "#5cc8ff", "#8a5cf0", "#ff8a3d", "#f4f1fa", "#ff7ab8"];
  function product(c, kind, x, base, color) {
    c.save();
    c.lineWidth = 1.3;
    c.strokeStyle = INK;
    c.fillStyle = color;
    if (kind === 0) {
      // Une conserve et sa bande claire.
      c.fillRect(x - 3.5, base - 10, 7, 10);
      c.strokeRect(x - 3.5, base - 10, 7, 10);
      c.fillStyle = "rgba(255, 255, 255, .7)";
      c.fillRect(x - 3.5, base - 7, 7, 3);
    } else if (kind === 1) {
      // Une boîte de céréales.
      c.fillRect(x - 5, base - 15, 10, 15);
      c.strokeRect(x - 5, base - 15, 10, 15);
      c.fillStyle = "rgba(255, 255, 255, .75)";
      c.beginPath();
      c.arc(x, base - 9, 2.6, 0, TAU);
      c.fill();
    } else if (kind === 2) {
      // Une bouteille.
      c.beginPath();
      [[-3, 0], [-3, -10], [-1.4, -13], [-1.4, -17], [1.4, -17], [1.4, -13], [3, -10], [3, 0]].forEach(([dx, dy], i) => (i ? c.lineTo : c.moveTo).call(c, x + dx, base + dy));
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      // Des fruits en tas.
      for (const [dx, dy] of [[-3, -3.5], [3, -3.5], [0, -8.5]]) {
        c.beginPath();
        c.arc(x + dx, base + dy, 3.4, 0, TAU);
        c.fill();
        c.stroke();
      }
    }
    c.restore();
  }
  // Ce qu'il y a sur chaque étagère : tiré une fois pour toutes, le même chez tout le monde.
  const STOCK = SHELVES.map((shelf, i) => SHELF_ROWS.map((base, row) => {
    const random = seeded(31 + i * 7 + row * 3);
    const items = [];
    for (let x = shelf.x1 + 7; x < shelf.x2 - 5; x += 10 + Math.floor(random() * 3)) {
      items.push({ x, kind: Math.floor(random() * 4), color: PRODUCTS[Math.floor(random() * PRODUCTS.length)] });
    }
    return { base, items };
  }));
  const AISLES = [["FRAIS", "#4cc764"], ["BOISSONS", "#3aa0e0"], ["ÉPICERIE", "#ff8a3d"]];
  let storeCanvas = null;
  function storeFront() {
    if (storeCanvas) return storeCanvas;
    const { x, y, w, h } = VITRINE;
    const s = 2;
    storeCanvas = document.createElement("canvas");
    storeCanvas.width = w * s;
    storeCanvas.height = h * s;
    const c = storeCanvas.getContext("2d");
    c.scale(s, s);
    c.translate(-x, -y);
    // Le mur du fond, sous les néons du plafond : une lumière blanche un peu froide, forte en haut, qui baisse en
    // descendant vers le sol.
    const wall = c.createLinearGradient(0, y, 0, y + h);
    wall.addColorStop(0, "#fbfcf4");
    wall.addColorStop(0.4, "#eef0e2");
    wall.addColorStop(1, "#c9c6b8");
    c.fillStyle = wall;
    c.fillRect(x, y, w, h);
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    SHELVES.forEach((shelf, i) => {
      // Le rayon et son panneau.
      const back = c.createLinearGradient(0, y + 28, 0, y + h);
      back.addColorStop(0, "#f2eff7");
      back.addColorStop(1, "#cbc6d6");
      c.fillStyle = back;
      c.fillRect(shelf.x1, y + 28, shelf.x2 - shelf.x1, h - 28);
      c.strokeRect(shelf.x1, y + 28, shelf.x2 - shelf.x1, h - 28);
      const [label, color] = AISLES[i];
      c.fillStyle = color;
      c.fillRect(shelf.x1 + 6, y + 13, shelf.x2 - shelf.x1 - 12, 11);
      c.strokeRect(shelf.x1 + 6, y + 13, shelf.x2 - shelf.x1 - 12, 11);
      c.font = `700 8px ${SIGN}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#fff6d8";
      c.fillText(label, (shelf.x1 + shelf.x2) / 2, y + 19);
      STOCK[i].forEach(({ base, items }) => {
        // L'ombre de l'étagère du dessus sur les produits (la lumière vient d'en haut).
        const shade = c.createLinearGradient(0, base - 22, 0, base - 12);
        shade.addColorStop(0, "rgba(60, 50, 80, .22)");
        shade.addColorStop(1, "rgba(60, 50, 80, 0)");
        c.fillStyle = shade;
        c.fillRect(shelf.x1 + 1, base - 22, shelf.x2 - shelf.x1 - 2, 10);
        items.forEach((item) => product(c, item.kind, item.x, base, item.color));
        c.fillStyle = "#c98a4a";
        c.fillRect(shelf.x1, base, shelf.x2 - shelf.x1, 3.4);
        c.strokeRect(shelf.x1, base, shelf.x2 - shelf.x1, 3.4);
        // Une étiquette de prix (en Kafpoints, évidemment).
        c.fillStyle = "#ffd23e";
        c.fillRect(shelf.x1 + 5 + ((base * 7) % 30), base + 0.7, 9, 3);
      });
    });
    // L'étoile -50 %, collée sur la vitre (l'affiche PROMO est dessinée à part : elle bat).
    c.save();
    c.translate(663, 745);
    c.beginPath();
    for (let k = 0; k < 24; k += 1) {
      const r = k % 2 ? 9 : 13;
      const a = (k / 24) * TAU;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = "#ffd23e";
    c.fill();
    c.stroke();
    c.font = `700 8px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#e53c3c";
    c.fillText("-50%", 0, 0.5);
    c.restore();
    // La lumière des néons : elle tombe d'en haut (le bas du magasin est plus sombre), les coins s'assombrissent.
    c.globalCompositeOperation = "multiply";
    const fall = c.createLinearGradient(0, y, 0, y + h);
    fall.addColorStop(0, "rgb(255, 255, 255)");
    fall.addColorStop(0.5, "rgb(238, 236, 244)");
    fall.addColorStop(1, "rgb(150, 140, 178)");
    c.fillStyle = fall;
    c.fillRect(x, y, w, h);
    const vignette = c.createRadialGradient(x + w / 2, y + h * 0.35, h * 0.3, x + w / 2, y + h * 0.35, w * 0.62);
    vignette.addColorStop(0, "rgb(255, 255, 255)");
    vignette.addColorStop(1, "rgb(170, 160, 196)");
    c.fillStyle = vignette;
    c.fillRect(x, y, w, h);
    // L'ombre du linteau, en haut de la vitrine.
    const lintel = c.createLinearGradient(0, y, 0, y + 9);
    lintel.addColorStop(0, "rgb(150, 140, 170)");
    lintel.addColorStop(1, "rgb(255, 255, 255)");
    c.fillStyle = lintel;
    c.fillRect(x, y, w, 9);
    c.globalCompositeOperation = "source-over";
    // Les tubes au plafond, et leur halo.
    for (const lx of [512, 588, 645]) {
      c.save();
      c.globalCompositeOperation = "screen";
      const halo = c.createRadialGradient(lx, y + 5, 0, lx, y + 5, 42);
      halo.addColorStop(0, "rgba(235, 248, 255, .55)");
      halo.addColorStop(0.35, "rgba(235, 248, 255, .2)");
      halo.addColorStop(1, "rgba(235, 248, 255, 0)");
      c.fillStyle = halo;
      c.fillRect(lx - 42, y, 84, 48);
      c.restore();
      c.fillStyle = "#ffffff";
      c.fillRect(lx - 17, y + 3, 34, 2.6);
      c.fillStyle = "rgba(120, 130, 150, .6)";
      c.fillRect(lx - 17, y + 5.6, 34, 0.8);
    }
    // La vitre : un léger voile bleuté sur les bords, deux reflets en biais.
    c.save();
    c.globalCompositeOperation = "screen";
    const tint = c.createLinearGradient(x, 0, x + w, 0);
    tint.addColorStop(0, "rgba(120, 170, 200, .08)");
    tint.addColorStop(0.2, "rgba(120, 170, 200, 0)");
    tint.addColorStop(0.8, "rgba(120, 170, 200, 0)");
    tint.addColorStop(1, "rgba(120, 170, 200, .07)");
    c.fillStyle = tint;
    c.fillRect(x, y, w, h);
    for (const [x0, wide, alpha] of [[40, 22, 0.1], [72, 7, 0.08], [150, 14, 0.05]]) {
      const streak = c.createLinearGradient(x + x0, y, x + x0 - 30, y + h);
      streak.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      streak.addColorStop(1, `rgba(255, 255, 255, ${alpha * 0.3})`);
      c.fillStyle = streak;
      c.beginPath();
      c.moveTo(x + x0, y);
      c.lineTo(x + x0 + wide, y);
      c.lineTo(x + x0 + wide - 48, y + h);
      c.lineTo(x + x0 - 48, y + h);
      c.closePath();
      c.fill();
    }
    c.restore();
    return storeCanvas;
  }
  // ---------- La vitrine du Kafé (v2) ----------
  // La salle vue à travers la vitre, peinte une fois (jour) et une fois éclairée (soir et nuit), par-dessus la salle
  // jaune de l'illustration : le papier peint rayé et le lambris, l'ardoise du menu, l'horloge, l'étagère aux bocaux,
  // le comptoir et sa machine à expresso, la cloche à gâteaux, la pile de tasses, une plante, les deux suspensions.
  // Le store, les poteaux, la table et les chaises de la terrasse restent devant (masque tiré de l'illustration).
  const ROOM = { x: 1147, y: 671, w: 143, h: 90, lamps: [1177.5, 1243.5], counter: 731 };
  const ROOM_S = 3;
  const cafeCanvases = {};
  // Ce qui passe devant la vitre : tout ce qui n'a pas la couleur chaude de la salle peinte, sous le store, contre
  // les poteaux, et dans le contour de la table et des chaises.
  let cafeFront = null;
  function cafeMask() {
    if (cafeFront !== null) return cafeFront;
    cafeFront = false;
    const image = place();
    if (!image) return (cafeFront = null);
    try {
      const s = pixels(image);
      const { x, y, w, h } = ROOM;
      const cw = Math.round(w * s), ch = Math.round(h * s);
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const g = canvas.getContext("2d", { willReadFrequently: true });
      // Les contours de la table et des chaises (agrandis d'un rien).
      g.save();
      g.scale(s, s);
      g.translate(-x, -y);
      g.fillStyle = "#000";
      for (const shape of [TABLE.shape, ...CHAIRS.map((chair) => chair.shape)]) {
        g.beginPath();
        shape.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.closePath();
        g.fill();
      }
      g.restore();
      const zone = g.getImageData(0, 0, cw, ch).data;
      g.clearRect(0, 0, cw, ch);
      g.drawImage(image, x * s, y * s, cw, ch, 0, 0, cw, ch);
      const data = g.getImageData(0, 0, cw, ch);
      const d = data.data;
      for (let i = 0; i < cw * ch; i += 1) {
        const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
        const px = (i % cw) / s + x, py = Math.floor(i / cw) / s + y;
        // La salle peinte : du jaune, de l'orangé, du crème (le store est rouge, rose pâle ou blanc ; l'encre sombre).
        const room = (r > 195 && gg > 105 && b < 215 && r - b > 30) || (r > 150 && gg > 70 && r - b > 60 && r - gg < 110);
        // À Noël, les chaussettes pendues dans la vitrine restent devant la salle.
        const stockings = noel && px > 1156 && px < 1292 && py > 682 && py < 750;
        const near = zone[i * 4 + 3] > 0 || stockings || py < 681 || px < 1151 || px > 1285 || py > 757;
        d[i * 4 + 3] = near && !room ? 255 : 0;
      }
      g.putImageData(data, 0, 0);
      cafeFront = canvas;
    } catch {
      cafeFront = null;
    }
    return cafeFront;
  }
  function cafeRoom(c, night) {
    const { x, y, w, h, lamps, counter } = ROOM;
    const line = (width = 1.2) => {
      c.lineWidth = width;
      c.strokeStyle = INK;
      c.stroke();
    };
    const box = (bx, by, bw, bh, fill, width = 1.2) => {
      c.beginPath();
      c.rect(bx, by, bw, bh);
      c.fillStyle = fill;
      c.fill();
      line(width);
    };
    // Le papier peint : crème, à fines rayures, et le lambris de bois en bas.
    const paper = c.createLinearGradient(0, y, 0, counter);
    paper.addColorStop(0, "#f3d6a4");
    paper.addColorStop(1, "#f7e2b8");
    c.fillStyle = paper;
    c.fillRect(x, y, w, h);
    c.fillStyle = "rgba(214, 150, 96, .28)";
    for (let sx = x + 2; sx < x + w; sx += 6) c.fillRect(sx, y, 2.2, counter - y);
    c.fillStyle = "#c97a52";
    c.fillRect(x, 714, w, 2.4);
    c.fillStyle = "rgba(255, 240, 215, .6)";
    c.fillRect(x, 714, w, 0.8);
    // L'ardoise du menu, entre les deux lampes.
    box(1197, 679, 28, 21, "#2f3b36", 1.4);
    c.strokeStyle = "#a8724a";
    c.lineWidth = 1.6;
    c.strokeRect(1197.8, 679.8, 26.4, 19.4);
    c.fillStyle = "rgba(245, 245, 235, .92)";
    c.font = `700 4.6px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("MENU", 1211, 684.2);
    c.font = `600 3.1px ${SIGN}`;
    c.textAlign = "left";
    c.fillText("KAFÉ", 1200, 689.4);
    c.fillText("CROISSANT", 1200, 693.6);
    c.fillText("CHOCO", 1200, 697.6);
    c.textAlign = "right";
    c.fillText("2", 1222, 689.4);
    c.fillText("3", 1222, 693.6);
    c.fillText("2", 1222, 697.6);
    // L'horloge ronde, à droite.
    c.beginPath();
    c.arc(1275, 685, 6, 0, TAU);
    c.fillStyle = "#fff8ea";
    c.fill();
    line(1.4);
    c.beginPath();
    c.arc(1275, 685, 6, 0, TAU);
    c.strokeStyle = "#c8873e";
    c.lineWidth = 0.8;
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(1275, 685);
    c.lineTo(1275, 681);
    c.moveTo(1275, 685);
    c.lineTo(1278, 686.5);
    c.stroke();
    // L'étagère aux bocaux de café, au-dessus de la machine.
    for (const [bx, bh, lid] of [[1263, 8, "#c0392b"], [1270, 10, "#2f6f6a"], [1277.5, 7, "#d8a23a"]]) {
      const jar = c.createLinearGradient(bx, 0, bx + 6, 0);
      jar.addColorStop(0, "#6a3d22");
      jar.addColorStop(0.5, "#8a5634");
      jar.addColorStop(1, "#4f2c18");
      c.beginPath();
      c.roundRect(bx, 705 - bh, 6, bh, 1.4);
      c.fillStyle = jar;
      c.fill();
      line(1);
      c.fillStyle = "rgba(255, 255, 255, .35)";
      c.fillRect(bx + 1, 706 - bh, 1, bh - 2);
      box(bx - 0.3, 704 - bh - 1.6, 6.6, 1.8, lid, 0.9);
    }
    box(1259, 705, 29, 2.4, "#9a5a34", 1.1);
    // Le lambris.
    const wood = c.createLinearGradient(0, 716, 0, y + h);
    wood.addColorStop(0, "#a8653e");
    wood.addColorStop(1, "#7a4428");
    c.fillStyle = wood;
    c.fillRect(x, 716.4, w, y + h - 716.4);
    // Le comptoir : le plateau clair, la façade en bois à panneaux.
    const top = c.createLinearGradient(0, counter - 2, 0, counter + 3);
    top.addColorStop(0, "#f4e6d0");
    top.addColorStop(1, "#cdb497");
    box(x - 2, counter - 2, w + 4, 4.2, top, 1.3);
    const front = c.createLinearGradient(0, counter + 2, 0, y + h);
    front.addColorStop(0, "#8f4f2e");
    front.addColorStop(1, "#5e301c");
    c.fillStyle = front;
    c.fillRect(x, counter + 2.2, w, y + h - counter - 2.2);
    c.strokeStyle = "rgba(40, 18, 12, .55)";
    c.lineWidth = 1;
    for (let px = x + 6; px < x + w - 10; px += 24) {
      c.strokeRect(px, counter + 6, 19, 14);
      c.fillStyle = "rgba(255, 210, 170, .12)";
      c.fillRect(px + 1, counter + 7, 17, 2);
    }
    // La plante, à gauche, dans son pot.
    for (const [lx, ly, a, len] of [[1156, 716, -0.6, 13], [1157, 716, -0.1, 16], [1158.5, 716, 0.45, 12], [1155, 718, -1.1, 10], [1159.5, 718, 0.9, 10]]) {
      c.save();
      c.translate(lx, ly);
      c.rotate(a);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-len * 0.28, -len * 0.55, 0, -len);
      c.quadraticCurveTo(len * 0.28, -len * 0.55, 0, 0);
      const leaf = c.createLinearGradient(-3, 0, 3, 0);
      leaf.addColorStop(0, "#3f9a52");
      leaf.addColorStop(1, "#7ccf6a");
      c.fillStyle = leaf;
      c.fill();
      line(1);
      c.restore();
    }
    c.beginPath();
    c.moveTo(1151.5, 720);
    c.lineTo(1163.5, 720);
    c.lineTo(1162, counter - 2);
    c.lineTo(1153, counter - 2);
    c.closePath();
    c.fillStyle = "#e07a4a";
    c.fill();
    line(1.2);
    // La cloche à gâteaux, entre les lampes.
    box(1199, counter - 3, 18, 1.6, "#f4f1fa", 1);
    c.beginPath();
    c.moveTo(1203, counter - 3);
    c.lineTo(1203, counter - 7);
    c.quadraticCurveTo(1208, counter - 10, 1213, counter - 7);
    c.lineTo(1213, counter - 3);
    c.closePath();
    c.fillStyle = "#f0a0b8";
    c.fill();
    line(1);
    c.fillStyle = "#ff5a6e";
    c.beginPath();
    c.arc(1208, counter - 10, 1.4, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(1200.5, counter - 3);
    c.bezierCurveTo(1200.5, counter - 19, 1215.5, counter - 19, 1215.5, counter - 3);
    c.fillStyle = "rgba(220, 240, 255, .28)";
    c.fill();
    c.strokeStyle = "rgba(60, 50, 80, .7)";
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .7)";
    c.beginPath();
    c.ellipse(1204, counter - 13, 1, 3, 0.4, 0, TAU);
    c.fill();
    // La pile de tasses.
    for (let k = 0; k < 3; k += 1) {
      c.beginPath();
      c.moveTo(1226, counter - 2 - k * 3.4);
      c.lineTo(1233, counter - 2 - k * 3.4);
      c.lineTo(1232, counter - 5.2 - k * 3.4);
      c.lineTo(1227, counter - 5.2 - k * 3.4);
      c.closePath();
      c.fillStyle = k === 1 ? "#ff8fb4" : "#fdf8ee";
      c.fill();
      line(0.9);
    }
    // La machine à expresso : la caisse rouge, le dessus chromé, deux têtes, une tasse dessous.
    const red = c.createLinearGradient(1261, 0, 1285, 0);
    red.addColorStop(0, "#d23a3a");
    red.addColorStop(0.45, "#f05a4a");
    red.addColorStop(1, "#a8282e");
    c.beginPath();
    c.roundRect(1261, 714, 24, counter - 2 - 714, 2);
    c.fillStyle = red;
    c.fill();
    line(1.3);
    const chrome = c.createLinearGradient(0, 710, 0, 715);
    chrome.addColorStop(0, "#ffffff");
    chrome.addColorStop(1, "#9aa4b4");
    box(1260, 710.5, 26, 4, chrome, 1.2);
    c.fillStyle = "rgba(255, 255, 255, .45)";
    c.fillRect(1263, 716, 2, counter - 20);
    for (const hx of [1267.5, 1278.5]) {
      box(hx - 2.6, 720, 5.2, 2.4, "#c9d0da", 0.9);
      box(hx - 0.8, 722.4, 1.6, 2, "#3a3f4a", 0.6);
      c.beginPath();
      c.moveTo(hx - 2.2, counter - 6);
      c.lineTo(hx + 2.2, counter - 6);
      c.lineTo(hx + 1.6, counter - 2.2);
      c.lineTo(hx - 1.6, counter - 2.2);
      c.closePath();
      c.fillStyle = "#fdf8ee";
      c.fill();
      line(0.8);
    }
    c.fillStyle = "#ffd23e";
    c.beginPath();
    c.arc(1273, 717, 1.3, 0, TAU);
    c.fill();
    // La lumière : un peu plus sombre en bas et dans les coins.
    c.globalCompositeOperation = "multiply";
    const fall = c.createLinearGradient(0, y, 0, y + h);
    fall.addColorStop(0, night ? "rgb(190, 130, 100)" : "rgb(244, 232, 222)");
    fall.addColorStop(0.45, night ? "rgb(214, 150, 110)" : "rgb(255, 250, 244)");
    fall.addColorStop(1, night ? "rgb(110, 62, 52)" : "rgb(196, 170, 170)");
    c.fillStyle = fall;
    c.fillRect(x, y, w, h);
    const vignette = c.createRadialGradient(x + w / 2, y + h * 0.42, h * 0.3, x + w / 2, y + h * 0.42, w * 0.6);
    vignette.addColorStop(0, "rgb(255, 255, 255)");
    vignette.addColorStop(1, night ? "rgb(140, 96, 90)" : "rgb(206, 190, 200)");
    c.fillStyle = vignette;
    c.fillRect(x, y, w, h);
    // L'ombre du store en haut de la vitre.
    const lintel = c.createLinearGradient(0, y, 0, y + 12);
    lintel.addColorStop(0, "rgb(150, 120, 140)");
    lintel.addColorStop(1, "rgb(255, 255, 255)");
    c.fillStyle = lintel;
    c.fillRect(x, y, w, 12);
    c.globalCompositeOperation = "source-over";
    // Les suspensions : le fil, le dôme vert laiton, l'ampoule ; la nuit, leur flaque de lumière chaude.
    for (const lx of lamps) {
      if (night) {
        c.save();
        c.globalCompositeOperation = "screen";
        const pool = c.createRadialGradient(lx, 712, 0, lx, 718, 40);
        pool.addColorStop(0, "rgba(255, 200, 120, .75)");
        pool.addColorStop(0.4, "rgba(255, 170, 90, .3)");
        pool.addColorStop(1, "rgba(255, 150, 80, 0)");
        c.fillStyle = pool;
        c.fillRect(lx - 40, 700, 80, 60);
        c.restore();
      }
      c.strokeStyle = INK;
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(lx, y);
      c.lineTo(lx, 697);
      c.stroke();
      box(lx - 2, 695.5, 4, 2.4, "#c9a24a", 0.9);
      c.beginPath();
      c.arc(lx, 709, 2.6, 0, TAU);
      c.fillStyle = night ? "#fff4cc" : "#fbe7b0";
      c.fill();
      const dome = c.createLinearGradient(lx - 12, 0, lx + 12, 0);
      dome.addColorStop(0, "#1f4f4b");
      dome.addColorStop(0.4, "#3f8a7f");
      dome.addColorStop(1, "#173c39");
      c.beginPath();
      c.moveTo(lx - 12.5, 708.5);
      c.bezierCurveTo(lx - 12, 700, lx - 6, 697.5, lx, 697.5);
      c.bezierCurveTo(lx + 6, 697.5, lx + 12, 700, lx + 12.5, 708.5);
      c.closePath();
      c.fillStyle = dome;
      c.fill();
      line(1.3);
      c.fillStyle = "rgba(255, 255, 255, .45)";
      c.beginPath();
      c.ellipse(lx - 5, 701.5, 3, 1, -0.4, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(lx, 708.6, 12.3, 1.6, 0, 0, TAU);
      c.fillStyle = night ? "#ffe9a8" : "#e8c98a";
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = INK;
      c.stroke();
      if (night) {
        c.save();
        c.globalCompositeOperation = "screen";
        const bulb = c.createRadialGradient(lx, 710, 0, lx, 710, 14);
        bulb.addColorStop(0, "rgba(255, 240, 190, .9)");
        bulb.addColorStop(1, "rgba(255, 200, 120, 0)");
        c.fillStyle = bulb;
        c.fillRect(lx - 14, 696, 28, 28);
        c.restore();
      }
    }
    // La vitre : deux reflets en biais, et le nom du Kafé à la feuille d'or.
    c.save();
    c.globalCompositeOperation = "screen";
    for (const [x0, wide, alpha] of [[30, 18, night ? 0.04 : 0.11], [54, 5, night ? 0.03 : 0.07]]) {
      c.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      c.beginPath();
      c.moveTo(x + x0, y);
      c.lineTo(x + x0 + wide, y);
      c.lineTo(x + x0 + wide - 40, y + h);
      c.lineTo(x + x0 - 40, y + h);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  function cafeWindow(night) {
    const key = night ? "night" : "day";
    if (cafeCanvases[key]) return cafeCanvases[key];
    const mask = cafeMask();
    if (mask === false) return null;
    const { x, y, w, h } = ROOM;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * ROOM_S);
    canvas.height = Math.round(h * ROOM_S);
    const c = canvas.getContext("2d");
    c.scale(ROOM_S, ROOM_S);
    c.translate(-x, -y);
    cafeRoom(c, night);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (mask) {
      c.globalCompositeOperation = "destination-out";
      c.drawImage(mask, 0, 0, canvas.width, canvas.height);
    }
    if (mask) cafeCanvases[key] = canvas;
    return canvas;
  }
  function drawCafe(c, night = false) {
    const canvas = cafeWindow(night);
    if (canvas) c.drawImage(canvas, ROOM.x, ROOM.y, ROOM.w, ROOM.h);
  }

  // La lumière de la vitrine, la nuit : un rectangle de lumière froide couché sur le trottoir devant elle.
  function storeSpill(c, on) {
    const { x, y, w, h } = VITRINE;
    c.save();
    c.globalCompositeOperation = "screen";
    c.translate(x + w / 2, y + h + 22);
    c.scale(1, 0.24);
    glow(c, 0, 0, w * 0.75, 0.34 * on, [225, 236, 255]);
    c.restore();
  }
  // L'affiche PROMO, pendue par le haut (elle bat quand on toque à la vitre).
  function promo(c, swing) {
    c.save();
    c.translate(500, 704);
    c.rotate(-0.08 + swing);
    plaque(c, 0, 9, 38, 17, "PROMO", { fill: "#e53c3c", color: "#fff6d8", size: 10 });
    c.restore();
  }
  function drawStore(c) {
    const { x, y, w, h } = VITRINE;
    c.drawImage(storeFront(), x, y, w, h);
    promo(c, 0);
  }

  // ↓ devant un rayon : un produit de l'étagère du haut saute et retombe à sa place ; l'affiche bat.
  const hopAt = SHELVES.map(() => -99);
  const hopItem = SHELVES.map(() => 0);
  let promoAt = -99;
  function store(c, t) {
    SHELVES.forEach((shelf, i) => {
      const age = t - hopAt[i];
      if (age < 0 || age > 0.7) return;
      const row = STOCK[i][0];
      const item = row.items[hopItem[i] % row.items.length];
      const k = age / 0.7;
      c.save();
      c.beginPath();
      c.rect(VITRINE.x, VITRINE.y, VITRINE.w, VITRINE.h);
      c.clip();
      // Sa place vide pendant le saut, puis le produit en l'air.
      c.fillStyle = "#ffe594";
      c.fillRect(item.x - 6, row.base - 18, 12, 18);
      c.translate(item.x, row.base - Math.sin(k * Math.PI) * 24);
      c.rotate(Math.sin(k * Math.PI) * 0.5 * (i % 2 ? -1 : 1));
      product(c, item.kind, 0, 0, item.color);
      c.restore();
    });
    const age = t - promoAt;
    if (age >= 0 && age < 1.2) {
      // Sa place sur la vitre, puis l'affiche qui bat.
      c.save();
      c.beginPath();
      c.rect(476, 700, 50, 32);
      c.clip();
      c.drawImage(storeFront(), VITRINE.x, VITRINE.y, VITRINE.w, VITRINE.h);
      c.restore();
      promo(c, Math.sin(age * 18) * 0.3 * Math.exp(-age * 3));
    }
  }

  // La plaque d'égout : le couvercle saute quand la vapeur monte, ou quand quelqu'un y crie.
  let echoAt = -99;
  function manhole(c, t) {
    const echo = t - echoAt < 0.8 ? Math.abs(Math.sin((t - echoAt) * 16)) * 7 * (1 - (t - echoAt) / 0.8) : 0;
    const lift = manholeOn(t) ? 6 + Math.abs(Math.sin(t * 40)) * 5 : echo;
    if (lift < 0.5 || !picked?.manhole) return;
    c.beginPath();
    c.ellipse(MANHOLE.x, MANHOLE.y, 50, 12, 0, 0, TAU);
    c.fillStyle = "#1c1630";
    c.fill();
    c.save();
    c.translate(MANHOLE.x, MANHOLE.y - lift);
    c.rotate(manholeOn(t) ? Math.sin(t * 23) * 0.04 : 0);
    c.translate(-MANHOLE.x, -MANHOLE.y);
    drawPicked(c, picked.manhole);
    c.restore();
  }

  // Le château d'eau goutte ; il éclabousse quand on lui atterrit dessus.
  let splashAt = -99;
  function tank(c, t) {
    boing(c, picked?.tank, "tank", t, 0.12);
    const p = (t % 1.8) / 1.8;
    const [x, y] = TANK.drip;
    if (p < 0.7) {
      c.beginPath();
      c.ellipse(x, y + (p / 0.7) ** 2 * (LAV_ROOF.y1 / K - y - 4), 3, 4.2, 0, 0, TAU);
      c.fillStyle = "#8fd8ff";
      c.fill();
    } else {
      const k = (p - 0.7) / 0.3;
      c.strokeStyle = `rgba(150, 220, 255, ${1 - k})`;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(x, LAV_ROOF.y1 / K - 1, 5 + k * 12, 2 + k * 2.5, 0, Math.PI, TAU);
      c.stroke();
    }
  }

  // La corde à linge : elle ploie sous les pieds, le linge danse au vent et quand on passe ; une chaussette
  // tombe parfois quand on atterrit dessus, et revient sur la corde un peu plus tard.
  const CLOTHES = [
    { x: 752, kind: "shirt", color: "#8a5cf0", w: 30, h: 28 },
    { x: 775, kind: "sock", color: "#ffd23e", w: 10, h: 22 },
    { x: 789, kind: "sock", color: "#ff5c8a", w: 10, h: 22 },
    { x: 809, kind: "towel", color: "#5fd0c8", w: 24, h: 34 },
    { x: 831, kind: "shirt", color: "#ff8a3d", w: 26, h: 26 },
  ].map((c) => ({ ...c, swing: 0, v: 0, fell: -99, floor: 0 }));
  const ropeAt = (x) => {
    for (let i = 1; i < ROPE.length; i += 1) if (x <= ROPE[i][0]) return lerp(ROPE[i - 1][1], ROPE[i][1], (x - ROPE[i - 1][0]) / (ROPE[i][0] - ROPE[i - 1][0]));
    return ROPE[ROPE.length - 1][1];
  };
  let sag = 0;
  let sagX = 790;
  let sagV = 0;
  let windAt = -99;
  const onRope = (body) => ROPE_SURFACES.includes(body.ground);
  function clothesline(c, t, dt, crowd) {
    const walker = crowd.find((p) => onRope(p.body));
    sagV += (((walker ? 5 : 0) - sag) * 60 - sagV * 6) * dt;
    sag += sagV * dt;
    if (walker) sagX = walker.body.x / K;
    const dip = (x) => {
      const k = Math.max(0, 1 - Math.abs(x - sagX) / 80);
      return sag * k * k * (3 - 2 * k);
    };
    const points = [];
    for (let x = ROPE[0][0]; x <= ROPE[ROPE.length - 1][0]; x += 6) points.push([x, ropeAt(x) + dip(x)]);
    points.push([ROPE[ROPE.length - 1][0], ropeAt(ROPE[ROPE.length - 1][0])]);
    for (const cloth of CLOTHES) {
      const near = walker && Math.abs(walker.body.x / K - cloth.x) < 26 ? walker.body.vx * 0.003 : 0;
      const gust = t - windAt < 1.2 ? Math.sin((t - windAt) * 9) * Math.exp(-(t - windAt) * 2) * 2 : 0;
      cloth.v += (-cloth.swing * 30 - cloth.v * 2.5 + near * 60 + gust) * dt;
      cloth.swing += cloth.v * dt;
      const age = t - cloth.fell;
      if (age >= 0 && age < 12) {
        fallen(c, cloth, age);
        continue;
      }
      const wind = Math.sin(t * 1.3 + cloth.x * 0.05) * 0.08 + Math.sin(t * 3.1 + cloth.x) * 0.03;
      c.save();
      c.translate(cloth.x, ropeAt(cloth.x) + dip(cloth.x) + 1);
      c.rotate(cloth.swing + wind);
      garment(c, cloth);
      c.restore();
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = 4.6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#f2ead8";
    c.stroke();
    for (const cloth of CLOTHES) {
      if (t - cloth.fell >= 0 && t - cloth.fell < 12) continue;
      const y = ropeAt(cloth.x) + dip(cloth.x);
      for (const dx of cloth.kind === "sock" ? [0] : [-cloth.w / 2 + 4, cloth.w / 2 - 4]) {
        c.fillStyle = "#c98a4a";
        c.strokeStyle = INK;
        c.lineWidth = 1.4;
        c.fillRect(cloth.x + dx - 2, y - 4, 4, 9);
        c.strokeRect(cloth.x + dx - 2, y - 4, 4, 9);
      }
    }
  }
  // La chaussette tombée : elle descend en virevoltant jusqu'au toit d'en dessous, y reste, puis s'efface.
  function fallen(c, cloth, age) {
    const top = ropeAt(cloth.x);
    const fall = Math.min(1, age / 0.9);
    const y = lerp(top, cloth.floor - 6, fall * fall);
    c.save();
    c.globalAlpha = clamp((12 - age) * 0.8, 0, 1);
    c.translate(cloth.x + Math.sin(age * 7) * 8 * (1 - fall), y);
    c.rotate(fall < 1 ? age * 6 : 1.4);
    garment(c, cloth);
    c.restore();
  }
  function garment(c, cloth) {
    const { w, h, color } = cloth;
    let shape;
    if (cloth.kind === "shirt") shape = [[-w / 2, 0], [w / 2, 0], [w / 2 + 7, 8], [w / 2 - 1, 12], [w / 2 - 2, h], [-w / 2 + 2, h], [-w / 2 + 1, 12], [-w / 2 - 7, 8]];
    else if (cloth.kind === "sock") shape = [[-w / 2, 0], [w / 2, 0], [w / 2, h - 6], [w / 2 + 7, h - 2], [w / 2 + 6, h + 3], [-w / 2, h + 1]];
    else shape = [[-w / 2, 0], [w / 2, 0], [w / 2 - 1, h], [-w / 2 + 1, h]];
    Ink.paint(c, Ink.soften(shape, 1), {
      fill: color, dark: "rgba(0, 0, 40, .3)", light: "rgba(255, 255, 255, .4)", shadow: [3, 3], shine: [2, 2], line: 2.2,
      texture: cloth.kind === "towel" ? (g) => { g.fillStyle = "rgba(255,255,255,.55)"; for (let y = 7; y < h; y += 9) g.fillRect(-w / 2, y, w, 3); }
        : cloth.kind === "shirt" ? (g) => { heart(g, 0, h * 0.5, 6); g.fillStyle = "rgba(255,255,255,.8)"; g.fill(); } : undefined,
    });
  }

  // ON AIR, accroché au pylône : il clignote en permanence (la radio tourne), plus vite quand quelqu'un
  // monte à l'antenne ou entre au studio. Le voyant du mât clignote ; en direct, des ondes en partent.
  let airOn = 0;
  let airAt = -99;
  const upTheMast = (crowd) => crowd.some((p) => {
    const x = p.body.x / K;
    const y = p.body.y / K;
    return x > 890 && x < 1012 && y < TOWER.top + 4 && (p.body.climb || DECK.includes(p.body.ground));
  });
  const airBlink = (t) => {
    const period = 1.3 - Math.max(airOn, t - airAt < 4 ? 1 : 0) * 0.85;
    return clamp((0.5 + 0.5 * Math.cos((t / period) * TAU) - 0.3) * 3, 0, 1);
  };
  function onAir(c, t, lit = 1) {
    const { x, y, w, h } = ON_AIR;
    // Deux chaînettes jusqu'à la plateforme.
    if (lit === 1) {
      c.strokeStyle = INK;
      c.lineWidth = 2;
      for (const dx of [-w / 2 + 10, w / 2 - 10]) {
        c.beginPath();
        c.moveTo(x + dx, TOWER.top + 4);
        c.lineTo(x + dx, y - h / 2);
        c.stroke();
      }
    }
    const blink = airBlink(t);
    c.save();
    Art.roundRect(c, x - w / 2, y - h / 2, w, h, 5);
    c.fillStyle = blink > 0.5 ? "#ee2a35" : "#5a2730";
    c.globalAlpha = lit;
    c.fill();
    c.lineWidth = 2.6;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
    c.save();
    c.globalAlpha = lit;
    Ink.signText(c, "ON AIR", x, y + 1, { size: 17, color: blink > 0.5 ? "#fff6d8" : "#a8737a", seed: 73, line: 2.6 });
    c.restore();
    // Le voyant rouge au bout du mât.
    const on = (t % 1.4) < 0.5 || airOn > 0.5;
    c.beginPath();
    c.arc(MAST.x, MAST.lamp, 6, 0, TAU);
    c.fillStyle = on ? "#ff4d4d" : "#6a2a2a";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    if (airOn > 0.3) {
      for (let i = 0; i < 3; i += 1) {
        const p = (t * 0.8 + i / 3) % 1;
        c.beginPath();
        c.arc(MAST.x, MAST.lamp, 14 + p * 90, -Math.PI * 0.85, -Math.PI * 0.15);
        c.strokeStyle = `rgba(255, 120, 140, ${(1 - p) * 0.7 * airOn})`;
        c.lineWidth = 3.4;
        c.stroke();
      }
    }
  }

  // L'affiche collée sur le panneau (à la place du néon KAFPOINTS) : coucher de soleil rose et orange sur la mer,
  // palmiers en silhouette, et au milieu la vraie photo du bisou (assets/monde/toits/bisou.webp, détourée). Les
  // palmiers se balancent ; tout s'allume (un contre-jour rose derrière eux, les palmiers dansent, il pleut des
  // Kafpoints) quand quelqu'un monte sur le panneau ou sur la rambarde.
  const HORIZON = 382;
  let neonFull = 0;
  let neonLit = false;
  const onBoard = (crowd) => crowd.some((p) => BOARD_TOP.includes(p.body.ground) || p.body.ground === RAIL);
  // Le fond de l'affiche (ciel, soleil, mer) ne bouge pas : peint une fois, à deux fois la finesse de l'image.
  let posterBack = null;
  function paintPosterBack() {
    const [px, py, pw, ph] = BOARD.panel;
    const s = 4;
    const canvas = document.createElement("canvas");
    canvas.width = pw * s;
    canvas.height = ph * s;
    const g = canvas.getContext("2d");
    g.scale(s, s);
    g.translate(-px, -py);
    const sky = g.createLinearGradient(0, py, 0, HORIZON);
    sky.addColorStop(0, "#3a1f78");
    sky.addColorStop(0.38, "#b23a9c");
    sky.addColorStop(0.72, "#ff6f6a");
    sky.addColorStop(1, "#ffb648");
    g.fillStyle = sky;
    g.fillRect(px, py, pw, HORIZON - py);
    // Le soleil couchant, rayé comme sur les vieilles affiches, à moitié dans la mer.
    const sx = px + pw * 0.62;
    const sun = g.createLinearGradient(0, HORIZON - 34, 0, HORIZON);
    sun.addColorStop(0, "#fff27a");
    sun.addColorStop(1, "#ff8a3d");
    g.save();
    g.beginPath();
    g.arc(sx, HORIZON, 32, Math.PI, 0);
    g.closePath();
    g.clip();
    g.fillStyle = sun;
    g.fillRect(sx - 34, HORIZON - 34, 68, 34);
    g.fillStyle = "#ff6f6a";
    for (const [y, h] of [[HORIZON - 12, 2], [HORIZON - 7, 2.6], [HORIZON - 3, 3]]) g.fillRect(sx - 34, y, 68, h);
    g.restore();
    // Deux petits nuages roses.
    g.fillStyle = "rgba(255, 170, 210, .55)";
    for (const [x, y, w] of [[px + 30, py + 18, 34], [px + pw - 60, py + 26, 42]]) {
      g.beginPath();
      g.ellipse(x, y, w / 2, 3.2, 0, 0, TAU);
      g.ellipse(x + w * 0.2, y - 3, w / 4, 3, 0, 0, TAU);
      g.fill();
    }
    // La mer, et le reflet du soleil.
    const sea = g.createLinearGradient(0, HORIZON, 0, py + ph);
    sea.addColorStop(0, "#5a2f8e");
    sea.addColorStop(1, "#1f1650");
    g.fillStyle = sea;
    g.fillRect(px, HORIZON, pw, py + ph - HORIZON);
    g.fillStyle = "rgba(255, 190, 120, .75)";
    [[38, 1.6], [28, 1.6], [18, 1.4], [10, 1.2]].forEach(([w, h], i) => g.fillRect(sx - w / 2, HORIZON + 3 + i * 5, w, h));
    // Le sable, en bas à gauche, sous les palmiers.
    g.fillStyle = "#2a1640";
    g.beginPath();
    g.moveTo(px, py + ph);
    g.lineTo(px, HORIZON + 6);
    g.quadraticCurveTo(px + 50, HORIZON + 4, px + 92, py + ph);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(px + pw, py + ph);
    g.lineTo(px + pw, HORIZON + 8);
    g.quadraticCurveTo(px + pw - 30, HORIZON + 8, px + pw - 58, py + ph);
    g.closePath();
    g.fill();
    return canvas;
  }
  // La photo, une fois : les bords gauche et droit largement fondus, le bas un peu, et une teinte de couchant (orangée en haut, rose en
  // bas) pour qu'elle appartienne à l'affiche.
  let photoCanvas = null;
  function photoCut() {
    if (photoCanvas) return photoCanvas;
    const image = bisou();
    if (!image?.complete || !image.naturalWidth) return null;
    const canvas = document.createElement("canvas");
    const w = (canvas.width = image.naturalWidth);
    const h = (canvas.height = image.naturalHeight);
    const g = canvas.getContext("2d");
    g.drawImage(image, 0, 0);
    g.globalCompositeOperation = "source-atop";
    const warm = g.createLinearGradient(0, 0, 0, h);
    warm.addColorStop(0, "rgba(255, 150, 80, .16)");
    warm.addColorStop(1, "rgba(200, 60, 160, .22)");
    g.fillStyle = warm;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in";
    const sides = g.createLinearGradient(0, 0, w, 0);
    for (const [at, k] of [[0, 0], [0.06, 0.12], [0.13, 0.45], [0.2, 0.85], [0.26, 1]]) {
      sides.addColorStop(at, `rgba(0, 0, 0, ${k})`);
      sides.addColorStop(1 - at, `rgba(0, 0, 0, ${k})`);
    }
    g.fillStyle = sides;
    g.fillRect(0, 0, w, h);
    // Le bas aussi, un peu : quand elle se soulève (quelqu'un sur le panneau), aucune coupe nette n'apparaît.
    const foot = g.createLinearGradient(0, h * 0.9, 0, h);
    foot.addColorStop(0, "rgba(0, 0, 0, 1)");
    foot.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = foot;
    g.fillRect(0, 0, w, h);
    photoCanvas = canvas;
    return canvas;
  }
  // Un palmier en silhouette : le tronc courbé, cinq palmes qui retombent ; sway le fait se balancer.
  function palm(c, x, y, h, lean, sway) {
    const tx = x + lean + sway * 2;
    const ty = y - h;
    c.fillStyle = "#1e1030";
    c.strokeStyle = "#1e1030";
    c.lineCap = "round";
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + lean * 0.15, y - h * 0.55, tx, ty);
    c.stroke();
    for (const [a, len] of [[-2.8, 24], [-2.25, 21], [-1.6, 14], [-0.95, 21], [-0.35, 24]]) {
      const ang = a + sway * 0.12;
      const ex = tx + Math.cos(ang) * len;
      const ey = ty + Math.sin(ang) * len * 0.55 + 7;
      const mx = tx + Math.cos(ang) * len * 0.5;
      const my = ty + Math.sin(ang) * len * 0.5 - 3;
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(mx, my - 5, ex, ey);
      c.quadraticCurveTo(mx, my + 3.5, tx, ty + 2.5);
      c.fill();
    }
    c.beginPath();
    c.arc(tx, ty + 1, 2.4, 0, TAU);
    c.fill();
  }
  function neon(c, t, night = 0) {
    const [px, py, pw, ph] = BOARD.panel;
    const alpha = c.globalAlpha;
    c.save();
    // L'affiche, aux coins arrondis, dans le cadre du panneau.
    c.beginPath();
    c.roundRect(px + 1, py + 1, pw - 2, ph - 2, 3);
    c.clip();
    if (!posterBack) posterBack = paintPosterBack();
    c.drawImage(posterBack, px, py, pw, ph);
    // Les palmiers : sur l'horloge commune, plus fort quand quelqu'un est sur le panneau.
    const wind = 1 + neonFull * 1.6;
    palm(c, px + 16, py + ph + 2, 66, 10, Math.sin(t * 1.3) * wind);
    palm(c, px + 40, py + ph + 2, 46, 14, Math.sin(t * 1.1 + 1) * wind);
    palm(c, px + pw - 20, py + ph + 2, 60, -12, Math.sin(t * 1.2 + 2) * wind);
    // La photo, posée sur le bas de l'affiche, bords fondus (elle est coupée à gauche et à droite). Derrière
    // elle, un contre-jour rose : plus fort la nuit, et quand quelqu'un est sur le panneau.
    const photo = photoCut();
    if (photo) {
      const h = ph * 1.02;
      const w = h * photo.width / photo.height;
      const cx = px + pw / 2 + 2;
      const lift = neonFull * 1.5 * Math.abs(Math.sin(t * 4));
      const back = c.createRadialGradient(cx, py + ph * 0.55, 4, cx, py + ph * 0.55, w * 0.62);
      const a = 0.28 + 0.3 * night + 0.35 * neonFull;
      back.addColorStop(0, `rgba(255, 120, 200, ${a})`);
      back.addColorStop(0.5, `rgba(255, 120, 200, ${a * 0.35})`);
      back.addColorStop(1, "rgba(255, 120, 200, 0)");
      c.fillStyle = back;
      c.fillRect(px, py, pw, ph);
      c.drawImage(photo, cx - w / 2, py + ph - h - lift, w, h);
    }
    // La nuit, seuls les projecteurs éclairent : le bas de l'affiche reste plus sombre, photo comprise (une seule
    // ombre sur toute l'affiche, pour qu'aucun bord de la photo ne se voie).
    if (night > 0) {
      const shade = c.createLinearGradient(0, py, 0, py + ph);
      shade.addColorStop(0, "rgba(20, 10, 40, 0)");
      shade.addColorStop(1, `rgba(20, 10, 40, ${0.4 * night})`);
      c.fillStyle = shade;
      c.fillRect(px, py, pw, ph);
    }
    c.restore();
    // Les quatre boulons du panneau tiennent l'affiche.
    c.fillStyle = "#c86a4a";
    c.strokeStyle = INK;
    c.lineWidth = 1;
    for (const [bx, by] of [[1155, 318], [1409, 318], [1155, 401], [1409, 401]]) {
      c.beginPath();
      c.arc(bx, by, 2.2, 0, TAU);
      c.fill();
      c.stroke();
    }
  }
  function coinRain(c, t) {
    if (neonFull < 0.3) return;
    const [px, py, pw] = BOARD.panel;
    for (let i = 0; i < 7; i += 1) {
      const p = (t * 0.7 + i / 7) % 1;
      const x = px + 20 + ((i * 71) % (pw - 40));
      Art.kafCoin(c, x + Math.sin(t * 3 + i) * 8, py - 22 - p * 90, 9 * neonFull);
      if (p < 0.2) sparkle(c, x, py - 14, 7 * neonFull);
    }
  }

  // Le chat de la benne : il sort la tête quand on toque (↓ devant), regarde qui l'a dérangé, et replonge.
  let catAt = -99;
  let catLook = 1;
  function cat(c, t) {
    const age = t - catAt;
    if (age < 0 || age > 3.2) return;
    const rise = smooth(0, 0.3, age) * (1 - smooth(2.7, 3.2, age));
    const x = 190;
    const y = 727 - rise * 28;
    c.save();
    c.beginPath();
    c.rect(150, 600, 80, 122);
    c.clip();
    // Sa tête (faune.js) : les yeux jaunes, qui clignent une fois.
    const blink = age > 1.4 && age < 1.55 ? 1 : 0;
    window.Faune.catFace(c, x, y, { color: "#241d30", blink, look: [catLook, 0] });
    c.restore();
  }

  // La table de la terrasse : une tasse fume devant chaque chaise occupée, et au milieu quand l'expresso
  // vient de couler (↓ devant la vitrine).
  let espressoAt = -99;
  const seated = [false, false];
  function cupOn(c, x, y, t, i) {
    c.save();
    c.translate(x, y);
    Ink.paint(c, [[-11, 0], [11, 0], [9, 3], [-9, 3]], { fill: "#f4f1fa", line: 1.6, heavy: false });
    c.beginPath();
    c.ellipse(8, -6, 4, 4.4, 0, 0, TAU);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 1.4;
    c.strokeStyle = "#f4f1fa";
    c.stroke();
    Ink.paint(c, [[-7, -12], [7, -12], [5, 0], [-5, 0]], { fill: "#f4f1fa", dark: "rgba(80, 60, 120, .25)", line: 1.6, heavy: false });
    c.fillStyle = "#5a3216";
    c.beginPath();
    c.ellipse(0, -11, 6, 1.6, 0, 0, TAU);
    c.fill();
    for (let k = 0; k < 2; k += 1) {
      const p = (t * 0.6 + k / 2 + i * 0.3) % 1;
      c.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.8})`;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-2 + k * 4, -15 - p * 24);
      c.quadraticCurveTo(2 + k * 4 + Math.sin(t * 3 + k) * 4, -21 - p * 24, -2 + k * 4, -27 - p * 24);
      c.stroke();
    }
    c.restore();
  }
  // Ce qui est posé sur la table. Le soir, la vitrine rallumée repasse dessus : on le redessine alors
  // par-dessus elle (light), éclairé par la vitrine.
  function onTable(g, t) {
    const now = performance.now();
    // Qui s'assoit avec son verre ou son plat le pose à sa place : la tasse du Kafé n'arrive pas.
    CHAIRS.forEach((chair, i) => { if (seated[i] && !servedOn(i, now)) cupOn(g, chair.cup, TABLE.y - 2, t, i); });
    if (t - espressoAt < 12) cupOn(g, TABLE.x, TABLE.y - 2, t, 2);
    g.save();
    g.scale(1 / K, 1 / K);
    drinksOnTable(g, now);
    g.restore();
  }
  function terrace(c, t) {
    boing(c, picked?.table, "table", t, 0.16, { draw: (g) => onTable(g, t) });
    CHAIRS.forEach((_, i) => boing(c, picked?.chairs[i], `chair${i}`, t, 0.12));
  }

  // Assis sur une chaise de la terrasse, comme au saloon : le verre ou le plat attend sur la table devant
  // soi, et revient en main le temps d'une gorgée ou d'une bouchée (art.js, drinking, lit person.tabled).
  // Les gorgées suivent l'horloge du verre (drink.at) : le même geste chez tout le monde.
  const tabledAt = new Map();
  const REACH_MOVE = 0.15; // en phase de gorgée (1 = 1,7 s) : le trajet de la table à la main
  const chairOf = (body) => (body.sit ? CHAIR_SEATS.indexOf(body.ground) : -1);
  const holding = (person, now) => {
    const drink = person.drink;
    return Boolean(drink && now >= (drink.ready || 0) && now < drink.until);
  };
  const servedOn = (i, now) => lastCrowd.some((p) => chairOf(p.body) === i && holding(p, now));
  function tableUp(crowd, now) {
    for (const person of crowd) {
      const sitting = chairOf(person.body) >= 0;
      person.tabled = sitting;
      if (!sitting) tabledAt.delete(person.id);
      else if (!tabledAt.has(person.id)) tabledAt.set(person.id, now);
    }
  }
  function drinksOnTable(c, now) {
    const Art = window.WorldArt;
    if (!Art?.sipPhase) return;
    for (const person of lastCrowd) {
      const i = chairOf(person.body);
      if (i < 0 || !holding(person, now)) continue;
      if (person.tchin && now - person.tchin < 900) continue;
      const drink = person.drink;
      const p = Art.sipPhase(drink, now);
      if (p > -Art.SIP_REACH && p < 1 + Art.SIP_REACH) continue;
      // k : 1 sur la table, 0 dans la main.
      const toHand = (-Art.SIP_REACH - p) / REACH_MOVE;
      const fromHand = (p - 1 - Art.SIP_REACH) / REACH_MOVE;
      const k = clamp(Math.min((now - (tabledAt.get(person.id) ?? now)) / 280, p < 0 ? toHand : fromHand), 0, 1);
      const body = person.body;
      const size = 0.95;
      const x = lerp(body.x + body.d * 16 * size, P(CHAIRS[i].cup), k);
      const y = lerp(body.y - 34 * size, P(TABLE.y), k);
      const level = 1 - 0.9 * clamp((now - drink.at) / (drink.until - drink.at), 0, 1);
      c.save();
      c.translate(x, y);
      c.scale(size, size);
      Art.drawDrink(c, drink.i, 0, 0, level, 0, CHAIRS[i].cup > CHAIRS[i].x ? 1 : -1);
      c.restore();
    }
  }

  // Le réverbère : il grésille (↓ devant, ou quand on lui saute dessus) et s'éteint un instant.
  let lampAt = -99;
  const lampOn = (t) => {
    const age = t - lampAt;
    if (age < 0 || age > 1.8) return 1;
    return Math.sin(age * 47) > 0.3 && age < 0.9 ? 1 : age > 1.5 ? 1 : 0.1;
  };
  function lamp(c, t) {
    boing(c, picked?.lamp, "lamp", t, 0.14);
    if (lampOn(t) < 0.5) drawPicked(c, picked?.lampOff);
  }

  // La flèche de la Forêt : son texte suit son « boing ». Il est centré sur toute la planche, pointe
  // comprise (du bord gauche, 1555, au bout de la pointe, 1652 ; du haut, 622, au bas, 657).
  function arrow(c, t) {
    boing(c, picked?.arrow, "arrow", t, 0.18, {
      draw: (g) => Ink.signText(g, "LA FORÊT", 1604, 640, { size: 15, color: "#fff3cf", seed: 51, line: 2.6 }),
    });
  }

  // ---------- Ce qui bouge sur la carte : pigeons, grenouille ----------

  const PIGEON = { body: "#9aa0b8", wing: "#6f7590", beak: "#ffb13b" };
  const PIGEONS = [
    Props.perchedBird([P(965), STUDIO_RIDGE.y1 + 1], { flee: [-170, -130], back: [P(1100), 50], face: 1, colors: PIGEON }),
    Props.perchedBird([P(1262), P(BOARD.top) + 1], { flee: [160, -140], back: [P(1500), 40], colors: PIGEON }),
    Props.perchedBird([P(228), LOGE_ROOF.y1 + 1], { flee: [-150, -150], back: [P(80), 30], face: 1, colors: PIGEON }),
  ];

  // La grenouille du toit du Kafé, casque sur les oreilles.
  const FROGS = [window.WorldFrogs.create({
    spots: [[P(1150), P(CAFE.roof)], [P(1250), P(CAFE.roof)], [P(1360), P(CAFE.roof)]],
    range: [P(1110), P(1405)], music: true, hat: "headphones",
    lines: ["le Kafé d'en bas il est trop bon", "monte sur le panneau", "Immigré FM ça tape", "t'as vu le linge ?"],
  })];

  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ devant la benne se voit chez tout le
  // monde, sans message de plus, comme s'asseoir sur une chaise ou atterrir sur un palier. Les tirages (les
  // phrases, la chaussette qui tombe) viennent de qui l'a fait et d'où : les mêmes partout.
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
  // Une bulle au-dessus d'un point de l'image.
  const say = (key, x, y, text, t, opts) => note(key, P(x), P(y), text, t, opts);

  const pending = [];
  const later = (when, fn) => pending.push({ at: when, fn });
  function runLater(t) {
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      if (t >= pending[i].at) pending.splice(i, 1)[0].fn();
    }
  }
  const knock = (x, y, t) => {
    sfx("thunk", x, y, 0.5);
    later(t + 0.2, () => sfx("thunk", x, y, 0.45));
  };

  const OLD_LINES = window.WorldMaps.noel(["baisse le son, c'est QVGDK", "qui c'est ?", "j'ai déjà donné", "c'est pas l'heure", "laissez-moi regarder ma télé"], ["baisse le son, c'est le spécial Noël de QVGDK", "qui c'est ? le Père Noël ?", "j'ai déjà donné pour les étrennes", "c'est pas l'heure du réveillon", "laissez-moi regarder mon film de Noël"]);
  const OLD_NIGHT = ["il est quelle heure, là ?!", "on dort, ici !", "rentre chez toi", "qui sonne à cette heure-ci ?"];
  const AERIAL_LINES = ["L'ANTENNE !", "qui touche à mon antenne ?!", "ça capte plus là"];
  const CAT_LINES = window.WorldMaps.noel(["mrrr.", "mrraou ?", "…", "pfff."], ["mrrr.", "mrraou ? (il a un ruban)", "… (il dort sur la guirlande)", "pfff. joyeux Noël."]);
  const STORE_LINES = window.WorldMaps.noel(["on touche avec les yeux", "-50 % sur les kebabs surgelés", "le rayon frais, c'est au fond", "ici on paie en Kafpoints", "pas de chariot sur le trottoir"], ["on touche avec les yeux, même les chocolats", "-50 % sur les bûches surgelées", "le rayon des fêtes, c'est au fond", "ici on paie en Kafpoints, même le Père Noël", "pas de traîneau sur le trottoir"]);
  const SILL_STUDIO = ["descends de la fenêtre, on enregistre", "y'a quelqu'un sur la fenêtre ?"];
  const CAFE_LINES = window.WorldMaps.noel(["c'est ouvert, entre", "un kafé ? entre donc", "on fait que des kafés ici"], ["c'est ouvert, entre, il fait froid", "un chocolat de Noël ? entre donc", "on fait du vin chaud, en ce moment"]);
  const SILL_CAFE = ["ma fenêtre c'est pas une terrasse", "descends de là toi"];
  const ESPRESSO_LINES = window.WorldMaps.noel(["un kafé serré, un", "et un kafé, un !", "attention c'est chaud"], ["un chocolat de Noël, un", "et un vin chaud, un !", "attention c'est chaud, et joyeux Noël"]);
  const FOREST_LINES = ["la Forêt, c'est tout droit", "par là, la Forêt", "suis la flèche"];

  // ↓ devant (debout dans la rue) : x et la demi-largeur de la zone, en coordonnées de l'image.
  const USES = [
    {
      x: BIN.x, half: 52, use: (p, t) => {
        catAt = t;
        catLook = Math.sign(p.body.x / K - 190) || 1;
        kick("bin", t);
        sfx("squeak", 190, 700, 0.5);
        say("cat", 190, 650, pick(CAT_LINES, p, t, 1), t + 0.4, { dur: 2.4 });
      },
    },
    {
      x: OLD_DOOR.x, half: 26, use: (p, t) => {
        knock(OLD_DOOR.x, 760, t);
        const woken = oldAsleep(t) && t - tvAt > 60;
        tvAt = t + 0.4;
        say("old", TV[0] + TV[2] / 2, TV[1] - 18, pick(woken ? OLD_NIGHT : OLD_LINES, p, t, 2), t + 0.5, { dur: 2.8 });
      },
    },
    { x: 494, half: 28, use: (p, t, crowd) => shop(0, p, t, crowd) },
    // La plaque d'égout mène aux Égouts (exits) : le couvercle saute, la plaque sonne, un écho remonte.
    {
      x: MANHOLE.x, half: 32, door: true, use: (p, t) => {
        echoAt = t;
        sfx("psst", MANHOLE.x, MANHOLE.y, 0.6);
        sfx("clong", MANHOLE.x, MANHOLE.y, 0.3);
        say("echo", MANHOLE.x, 760, "ouin ouin…", t + 0.5, { dur: 2.4, color: "#7fd4ff" });
      },
    },
    { x: 641, half: 50, use: (p, t, crowd) => shop(2, p, t, crowd) },
    // La porte du supermarché mène dedans (exits) : son carillon sonne chez tout le monde.
    { x: LAV_DOOR.x, half: 30, door: true, use: () => sfx("bleep", LAV_DOOR.x, 740, 0.4) },
    // La porte du studio mène dedans (exits) : quand quelqu'un y entre, ON AIR s'affole chez tout le monde.
    { x: STUDIO.door, half: 32, door: true, use: (p, t) => { airAt = t; } },
    {
      x: CAFE.shop, half: 76, use: (p, t, crowd) => {
        espressoAt = t;
        sfx("pour", CAFE.shop, 700, 0.6);
        burst("steam", CAFE.shop - 30, 690, 6, t, { spread: 40, up: 50, area: 50 });
        burst("bean", CAFE.shop, 670, 2, t, { spread: 50, up: 60 });
        say("cafe", CAFE.shop, 640, pick(ESPRESSO_LINES, p, t, 5), t + 0.3, { dur: 2.4 });
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x / K - CAFE.shop) < 120).length > 1) {
          burst("bean", CAFE.shop + 22, 666, 3, t, { spread: 35, up: 85 });
          say("cafe-duo", CAFE.shop, 604, "Deux kafés, trois soucoupes.", t + 0.2, { dur: 2.2 });
        }
      },
    },
    // La porte du Kafé mène dedans (exits) : sa clochette tinte et la barista salue, chez tout le monde.
    {
      x: CAFE.door, half: 30, door: true, use: (p, t) => {
        sfx("doorbell", CAFE.door, 740, 0.5);
        say("cafe", CAFE.door, 660, pick(CAFE_LINES, p, t, 6), t + 0.2, { dur: 2.6 });
      },
    },
    {
      x: LAMP.x, half: 18, use: (p, t) => {
        lampAt = t;
        sfx("buzzer", LAMP.x, LAMP.y, 0.25);
        burst("spark", LAMP.x, LAMP.y + 10, 4, t, { spread: 80, up: 40 });
      },
    },
    {
      x: ARROW.x, half: 42, use: (p, t) => {
        kick("arrow", t);
        sfx("thunk", ARROW.x, 640, 0.35);
        say("arrow", ARROW.x, 560, pick(FOREST_LINES, p, t, 7), t, { dur: 2.4 });
      },
    },
  ];

  // On toque à la vitrine du supermarché : un produit saute du rayon, l'affiche bat, quelqu'un répond.
  function shop(i, person, t, crowd = []) {
    hopAt[i] = t;
    hopItem[i] = Math.floor(luck(person, t, 13) * 8);
    promoAt = t;
    sfx("blip", (SHELVES[i].x1 + SHELVES[i].x2) / 2, 700, 0.4);
    say("store", 578, 640, pick(STORE_LINES, person, t, 3), t + 0.3, { dur: 2.6 });
    if (window.WorldMaps.desktop && crowd.filter((p) => Math.abs(p.body.x / K - (SHELVES[i].x1 + SHELVES[i].x2) / 2) < 150).length > 1) {
      const partner = i === 0 ? 1 : i - 1;
      hopAt[partner] = t + 0.12;
      hopItem[partner] = Math.floor(luck(person, t, 37) * 8);
      say("store-duo", (SHELVES[partner].x1 + SHELVES[partner].x2) / 2, 600, "Le rayon voisin veut participer.", t + 0.2, { dur: 2.3 });
    }
  }

  // L'objet devant lequel on se tient (debout dans la rue, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || !land.surfaces.includes(body.ground) || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => Math.abs(x - u.x) <= u.half) || null;
  }

  // L'escalier de secours : chaque palier sonne sous les pieds ; de la benne au toit d'une traite, le
  // temps s'affiche. Chaque étage compte dès qu'on est sur son palier ou sur la volée qui en repart (on
  // peut tourner avant le bout du palier) ; l'arrivée compte dès les dernières marches de la volée du
  // haut (STAIRS_TOP), sans avoir à faire un pas de plus sur le toit.
  const STAIRS_TOP = 242;
  const climbsOf = new WeakMap();
  function stairsDone(person, t) {
    const run = climbsOf.get(person);
    if (run?.step !== 3) return;
    const time = t - run.at;
    climbsOf.delete(person);
    if (time < 30) {
      sfx(time < 6 ? "jackpot" : "coin", person.body.x / K, LOGE.floor);
      note(`stairs-${person.id}`, person.body.x, person.body.y - 96, `escalier : ${time.toFixed(1).replace(".", ",")} s`, t, { big: true, color: "#ffd23e", dur: 3 });
    }
  }
  function stairs(person, ground, t, before) {
    const i = LANDINGS.indexOf(ground);
    if (i >= 0) {
      kick(`landing${i}`, t);
      sfx("clink", (ground.x1 + ground.x2) / 2 / K, ground.y1 / K, 0.3);
    }
    // L'étage atteint : le palier i, ou la volée i + 1 qui en repart.
    const level = i >= 0 ? i : FLIGHTS.indexOf(ground) - 1;
    const run = climbsOf.get(person);
    if (level === 0 && (i === 0 ? !run || run.step > 1 : before === FLIGHTS[0])) climbsOf.set(person, { step: 1, at: run && run.step === 1 ? run.at : t });
    else if (level > 0 && run && run.step === level) run.step = level + 1;
    if (level >= 0) return;
    if (ground === ROOF) stairsDone(person, t);
    else if (land.surfaces.includes(ground)) climbsOf.delete(person);
  }

  // Ce qui se passe quand on atterrit sur quelque chose (même instant chez tout le monde : body.landed).
  let sillAt = -99;
  let clongAt = -99;
  function landedOn(person, ground, t) {
    const body = person.body;
    const x = body.x / K;
    const y = body.y / K;
    if (ground === BIN_LID) {
      kick("bin", t);
      if (t - clongAt > 0.3) {
        clongAt = t;
        sfx("clong", BIN.x, BIN.y);
      }
    } else if (ground === STAR.top || ground === LOGE_ROOF) {
      kick("star", t);
      if (ground === STAR.top) {
        sfx("coin", STAR.x, STAR.y, 0.6);
        burst("spark", STAR.x, STAR.y, 6, t, { spread: 120, up: 60, area: 30 });
      }
    } else if (AERIAL.bar.includes(ground)) {
      kick("aerial", t);
      snowAt = t;
      sfx("buzzer", TV[0], TV[1], 0.2);
      if (!oldAsleep(t) || t - tvAt < 60) say("old", TV[0] + TV[2] / 2, TV[1] - 18, pick(AERIAL_LINES, person, t, 8), t + 0.3, { dur: 2.4, color: "#e53c3c" });
    } else if (ground === LAV_ROOF && (body.landSpeed || 0) > 380) {
      window.KafRecits?.cue("toits","tole",person);
      sfx("thunk", x, y, 0.6);
      burst("dust", x, y - 2, 4, t, { spread: 90, up: 14, area: 18 });
    } else if (TANK.cap.includes(ground)) {
      kick("tank", t);
      splashAt = t;
      sfx("plop", x, y);
      burst("drop", TANK.x, 420, 9, t, { spread: 260, up: 220, area: 80 });
    } else if (ROPE_SURFACES.includes(ground)) {
      windAt = t;
      sfx("flap", x, y, 0.4);
      // Une chaussette tombe parfois sur le toit d'en dessous.
      const sock = CLOTHES[1 + Math.floor(luck(person, t, 9) * 2)];
      if (luck(person, t, 10) < 0.4 && t - sock.fell > 12) {
        sock.fell = t;
        sock.floor = floorBelow(sock.x, ropeAt(sock.x), t);
      }
    } else if (ground === TABLE_TOP) {
      kick("table", t);
      sfx("clink", x, y, 0.5);
    } else if (CHAIR_SEATS.includes(ground)) {
      kick(`chair${CHAIR_SEATS.indexOf(ground)}`, t);
      sfx("squeak", x, y, 0.3);
    } else if (ground === LAMP.top) {
      kick("lamp", t);
      lampAt = t;
      sfx("clink", x, y, 0.4);
    } else if (ground === ARROW.top) {
      kick("arrow", t);
      sfx("thunk", x, y, 0.35);
    } else if (STUDIO_SILLS.includes(ground) && t - sillAt > 6) {
      sillAt = t;
      say("studio", STUDIO.door, 600, pick(SILL_STUDIO, person, t, 11), t + 0.3, { dur: 2.6 });
    } else if (CAFE_SILLS.includes(ground) && t - sillAt > 6) {
      sillAt = t;
      say("cafe", CAFE.shop + 60, 520, pick(SILL_CAFE, person, t, 12), t + 0.3, { dur: 2.6 });
    } else if (BOARD_TOP.includes(ground)) sfx("clink", x, y, 0.3);
    else if (STUDIO_ROOF.includes(ground) && (body.landSpeed || 0) > 300) burst("dust", x, y - 2, 3, t, { spread: 70, up: 12, area: 14 });
    if (land.surfaces.includes(ground) && (body.landSpeed || 0) > 520) burst("dust", x, y - 2, 4, t, { spread: 80, up: 12, area: 16 });
  }

  // Ce qu'il y a sous un point de l'image (pour la chaussette qui tombe).
  function floorBelow(x, y, t) {
    let best = Infinity;
    for (const surface of surfaces) {
      const sy = Physics.surfaceY(surface, P(x), t);
      if (sy !== null && sy > P(y) + 2 && sy < best) best = sy;
    }
    return best / K;
  }

  const seen = new WeakMap();
  function uses(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const was = seen.get(person) || { down: true, landed: body.landed, bounced: body.bounced, ground: body.ground, sit: body.sit };
      const down = Boolean(body.k & KEY.down);
      if (down && !was.down) useAt(person)?.use(person, t, crowd);
      if (body.landed !== was.landed && body.ground) landedOn(person, body.ground, t);
      if (body.ground !== was.ground && body.ground) stairs(person, body.ground, t, was.ground);
      if (body.ground === FLIGHTS[3] && body.x / K <= STAIRS_TOP) stairsDone(person, t);
      // Le store (le trampoline d'ici) s'enfonce et remonte à chaque rebond.
      if (body.bounced !== was.bounced) kick("awning", t);
      seen.set(person, { down, landed: body.landed, bounced: body.bounced, ground: body.ground, sit: body.sit });
    }
    tableUp(crowd, performance.now());
    // Une tasse devant chaque chaise occupée.
    CHAIR_SEATS.forEach((seat, i) => {
      const now = crowd.some((p) => p.body.sit && p.body.ground === seat);
      if (now && !seated[i]) sfx("clink", CHAIRS[i].cup, TABLE.y, 0.4);
      seated[i] = now;
    });
    // L'affiche s'allume quand quelqu'un est sur le panneau ; ON AIR passe en direct à l'antenne.
    const up = onBoard(crowd);
    if (up && !neonLit) sfx("coin", 1282, BOARD.top);
    neonLit = up;
    neonFull += ((up ? 1 : 0) - neonFull) * 0.08;
    airOn += ((upTheMast(crowd) ? 1 : 0) - airOn) * 0.1;
  }

  // La petite flèche au-dessus de ma tête : ↓ devant un objet, ↑ au pied d'une échelle ou du pylône.
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me) return;
    const body = me.body;
    // Devant la porte du studio, c'est la flèche de la porte qui s'affiche.
    const spot = useAt(me)?.door ? null : useAt(me);
    const climb = !spot && !body.climb && body.ground && !body.sit && climbs.some((z) => body.x >= z.x1 && body.x <= z.x2 && body.y > z.y1 + 30 && body.y <= z.y2 + 4);
    if (!spot && !climb) return;
    const x = spot ? clamp(body.x, P(spot.x - spot.half), P(spot.x + spot.half)) : body.x;
    const y = body.y - 92 + Math.sin(t * 6) * 4;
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

  // ---------- Animation ----------

  let lastT = 0;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    seasonSync();
    if (noel) onImage(ctx, (c) => fairyAnim(c, t));
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    uses(t, crowd);
    runLater(t);
    onImage(ctx, (c) => {
      tv(c, t);
      store(c, t);
      manhole(c, t);
      LANDING_ART.forEach((_, i) => boing(c, picked?.landings[i], `landing${i}`, t, 0.14));
      boing(c, picked?.star, "star", t, 0.3);
      boing(c, picked?.aerial, "aerial", t, 0.2);
      tank(c, t);
      clothesline(c, t, dt, crowd);
      onAir(c, t);
      neon(c, t);
      coinRain(c, t);
      boing(c, picked?.bin, "bin", t, 0.08);
      cat(c, t);
      boing(c, picked?.awning, "awning", t, 0.2, { top: true });
      terrace(c, t);
      lamp(c, t);
      arrow(c, t);
      if (t - clongAt < 0.7) {
        c.save();
        c.globalAlpha = Math.min(1, (0.7 - (t - clongAt)) * 3);
        Ink.signText(c, "CLONG !", BIN.x, BIN.y - 50 - (t - clongAt) * 40, { size: 20, color: "#c8f0a0", seed: 94 });
        c.restore();
      }
    });
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    for (const bird of PIGEONS) {
      bird.update(dt, t, crowd);
      bird.draw(ctx, t);
    }
  }

  // ---------- Devant : la vapeur, les particules ----------

  function steam(ctx, t, x, base, height, active, seed) {
    const n = active ? 9 : 3;
    for (let i = 0; i < n; i += 1) {
      const p = (t * (active ? 1.6 : 0.4) + i / n + seed) % 1;
      const r = (active ? 10 : 5) + p * (active ? 26 : 12);
      const y = base - p * (active ? height : height * 0.25);
      const wob = Math.sin(t * 2 + i * 1.7 + seed * 10) * (4 + p * 12);
      ctx.beginPath();
      ctx.arc(x + wob, y, r, 0, TAU);
      ctx.fillStyle = `rgba(240, 240, 250, ${(1 - p) * (active ? 0.55 : 0.25)})`;
      ctx.fill();
    }
  }

  // La vapeur siffle quand un jet se met à souffler.
  const jetsOn = launchers.map(() => false);
  function hissing(t) {
    launchers.forEach((jet, i) => {
      const on = jet.active(t);
      if (on && !jetsOn[i]) window.WorldSound?.play("steam", { x: (jet.x1 + jet.x2) / 2, y: jet.y2 });
      jetsOn[i] = on;
    });
  }

  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    hissing(t);
    steam(ctx, t, P(MANHOLE.x), P(MANHOLE.y - 4), 300, manholeOn(t), 0.1);
    steam(ctx, t, P((VENT.x1 + VENT.x2) / 2), P(VENT.y - 2), 240, ventOn(t), 0.6);
    onImage(ctx, (c) => drawBits(c, t, dt));
    // Le pigeon ébouriffe ses plumes quand quelqu'un approche de la poubelle.
    if (window.WorldMaps.desktop && crowd.some((p) => Math.abs(p.body.x / K - BIN.x) < 190 && Math.abs(p.body.y / K - BIN.y) < 180)) {
      const flutter = Math.sin(t * 15) * 5;
      ctx.save(); ctx.translate(P(BIN.x + 82), P(BIN.y - 36)); ctx.rotate(flutter * 0.012); ctx.globalAlpha = 0.72;
      ctx.strokeStyle = "#d8dcf2"; ctx.lineWidth = P(2.5); ctx.beginPath();
      ctx.moveTo(-P(8), 0); ctx.quadraticCurveTo(-P(20), -P(12 + flutter), -P(25), -P(24));
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(P(2), -P(15 - flutter), P(10), -P(22)); ctx.stroke(); ctx.restore();
    }
    if (nightOn < 0.01) {
      drawNotes(ctx, t);
      useHint(ctx, t, crowd);
    }
  }

  // ---------- La nuit ----------

  // Un halo à la retombée douce (en cloche) : pas d'anneau visible là où la lumière faiblit.
  const FALLOFF = [[0, 1], [0.12, 0.82], [0.25, 0.55], [0.4, 0.3], [0.58, 0.13], [0.78, 0.04], [1, 0]];
  function softStops(g, alpha, [red, green, blue]) {
    for (const [at, k] of FALLOFF) g.addColorStop(at, `rgba(${red}, ${green}, ${blue}, ${alpha * k})`);
  }
  function glow(c, x, y, r, alpha, color) {
    if (alpha <= 0.002) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    softStops(g, alpha, color);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Le réverbère : un cône de lumière jusqu'au trottoir, et la flaque de lumière qu'il y pose.
  const LAMP_FOOT = 806;
  function lampCone(c, k) {
    if (k <= 0.01) return;
    const [red, green, blue] = WARM_LIGHT;
    const top = LAMP.y + 18;
    const cone = c.createLinearGradient(0, top, 0, LAMP_FOOT);
    cone.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${0.2 * k})`);
    cone.addColorStop(0.6, `rgba(${red}, ${green}, ${blue}, ${0.08 * k})`);
    cone.addColorStop(1, `rgba(${red}, ${green}, ${blue}, ${0.03 * k})`);
    c.save();
    c.beginPath();
    c.moveTo(LAMP.x - 22, top);
    c.lineTo(LAMP.x + 22, top);
    c.lineTo(LAMP.x + 120, LAMP_FOOT);
    c.lineTo(LAMP.x - 120, LAMP_FOOT);
    c.closePath();
    c.fillStyle = cone;
    c.fill();
    c.translate(LAMP.x, LAMP_FOOT);
    c.scale(1, 0.2);
    glow(c, 0, 0, 150, 0.32 * k, WARM_LIGHT);
    c.restore();
  }
  const WARM_LIGHT = [255, 200, 110];
  const GOLD_LIGHT = [255, 210, 120];
  const RED_LIGHT = [255, 60, 70];
  const PINK_LIGHT = [255, 100, 205];
  const BLUE_LIGHT = [120, 180, 255];

  const MOON = [50, 56, 84];
  // [x, y, rayon, couleur, force, étirement vertical], en coordonnées de l'image.
  // Le soir, quand le quartier est debout.
  const EVENING_LIGHTS = [
    [LAMP.x, 650, 220, WARM_LIGHT, 0.34, 1.1],
    [CAFE.shop, 720, 190, WARM_LIGHT, 0.32, 0.7],
    [580, 690, 180, WARM_LIGHT, 0.26, 0.6],
    [1282, 370, 210, PINK_LIGHT, 0.22, 0.6],
    [ON_AIR.x, ON_AIR.y, 100, RED_LIGHT, 0.22, 1],
    [STAR.x, STAR.y, 110, GOLD_LIGHT, 0.24, 1],
    [TV[0] + 23, TV[1] + 34, 90, BLUE_LIGHT, 0.24, 1],
    [30, 760, 80, WARM_LIGHT, 0.2, 1],
    ...[...OLD_WINDOWS, ...STUDIO_WINDOWS, ...CAFE_WINDOWS].map(([x, y, w, h]) => [x + w / 2, y + h / 2, 70, WARM_LIGHT, 0.16, 1]),
  ];
  // À partir de minuit, quand il dort.
  const DEEP_LIGHTS = [
    [LAMP.x, 650, 220, WARM_LIGHT, 0.34, 1.1],
    [CAFE.shop, 725, 120, WARM_LIGHT, 0.07, 0.7],
    [580, 700, 200, WARM_LIGHT, 0.34, 0.6],
    [1282, 370, 210, PINK_LIGHT, 0.22, 0.6],
    [ON_AIR.x, ON_AIR.y, 100, RED_LIGHT, 0.22, 1],
    [STAR.x, STAR.y, 110, GOLD_LIGHT, 0.24, 1],
    [30, 760, 80, WARM_LIGHT, 0.2, 1],
  ];
  let eveningField = null;
  let deepField = null;
  function buildLightField(image, lights) {
    const field = document.createElement("canvas");
    field.width = W;
    field.height = Maps.H;
    const g = field.getContext("2d");
    g.fillStyle = `rgb(${MOON.join(", ")})`;
    g.fillRect(0, 0, W, Maps.H);
    g.scale(K, K);
    g.globalCompositeOperation = "lighter";
    for (const [x, y, r, [red, green, blue], force, stretch] of lights) {
      g.save();
      g.translate(x, y);
      g.scale(1, stretch);
      const pool = g.createRadialGradient(0, 0, 0, 0, 0, r);
      softStops(pool, force, [red, green, blue]);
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

  // Le projecteur du Plateau : depuis le toit de la loge, il balaie le ciel.
  function searchlight(ctx, t, on) {
    const x = P(STAR.x);
    const y = P(LOGE_ROOF.y1 / K);
    const a = -Math.PI / 2 + Math.sin(t * 0.32) * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(x, y);
    ctx.rotate(a);
    const beam = ctx.createLinearGradient(0, 0, 900, 0);
    beam.addColorStop(0, `rgba(255, 236, 170, ${0.22 * on})`);
    beam.addColorStop(1, "rgba(255, 236, 170, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(900, -70);
    ctx.lineTo(900, 70);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Peint après le voile de la nuit : le champ de lumière, le projecteur, puis les sources, nettes.
  let nightOn = 0;
  // La vitrine du Kafé le soir et la nuit : sa salle éclairée (les suspensions allumées), un peu adoucie passé minuit,
  // un halo qui respire sous chaque lampe, et la lumière chaude couchée sur la terrasse.
  // La petite vitre de la porte passé minuit : celle du soir, adoucie et plus chaude.
  function cosyTone(r, g, b) {
    const [wr, wg, wb] = warmer(r, g, b);
    return [wr * 0.94, wg * 0.8, wb * 0.6];
  }
  function cafeCosy(c, t, on, deep) {
    c.save();
    c.globalAlpha = on;
    drawCafe(c, true);
    if (deep > 0.01) {
      c.globalCompositeOperation = "multiply";
      c.globalAlpha = on * deep * 0.25;
      drawCafe(c, true);
    }
    c.globalAlpha = on;
    c.globalCompositeOperation = "screen";
    ROOM.lamps.forEach((x, i) => glow(c, x, 712, 30, 0.12 * (0.9 + 0.1 * Math.sin(t * 0.8 + i * 2)), [255, 190, 110]));
    c.save();
    c.translate(1218, 792);
    c.scale(1, 0.28);
    glow(c, 0, 0, 100, 0.26, [255, 170, 90]);
    c.restore();
    c.restore();
  }
  function light(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
    nightOn = on;
    if (on < 0.01) return;
    const image = place();
    if (image && !eveningField) {
      eveningField = buildLightField(image, EVENING_LIGHTS);
      deepField = buildLightField(image, DEEP_LIGHTS);
    }
    // Du soir au cœur de la nuit : le quartier s'éteint à minuit, quand il va dormir.
    const deep = window.WorldSky?.deepNight?.() ?? 0;
    if (eveningField) {
      ctx.save();
      ctx.globalCompositeOperation = "color-dodge";
      ctx.globalAlpha = on * (1 - deep);
      if (deep < 0.99) ctx.drawImage(eveningField, 0, 0, W, Maps.H);
      ctx.globalAlpha = on * deep;
      if (deep > 0.01) ctx.drawImage(deepField, 0, 0, W, Maps.H);
      ctx.restore();
    }
    searchlight(ctx, t, on);
    const lit = lampOn(t);
    onImage(ctx, (c) => {
      c.globalCompositeOperation = "screen";
      lampCone(c, on * lit);
      glow(c, LAMP.x, LAMP.y, 90, 0.55 * on * lit, WARM_LIGHT);
      glow(c, LAMP.x, LAMP.y, 26, 0.5 * on * lit, [255, 236, 190]);
      BOARD.lamps.forEach((x) => glow(c, x, BOARD.top + 2, 40, 0.5 * on, WARM_LIGHT));
      glow(c, ON_AIR.x, ON_AIR.y, 60, 0.4 * on * airBlink(t), RED_LIGHT);
      glow(c, MAST.x, MAST.lamp, 26, (t % 1.4) < 0.5 || airOn > 0.5 ? 0.7 * on : 0, RED_LIGHT);
      glow(c, STAR.x, STAR.y, 48, 0.5 * on, GOLD_LIGHT);
      glow(c, 1282, 360, 150, 0.22 * on * (0.7 + 0.3 * neonFull), PINK_LIGHT);

      c.globalCompositeOperation = "source-over";
      c.globalAlpha = on;
      if (picked) {
        c.globalAlpha = on * (1 - deep);
        picked.windowsLit.forEach((piece) => drawPicked(c, piece));
        picked.shopsLit.forEach((piece) => drawPicked(c, piece));
        c.globalAlpha = on * deep;
        picked.windows.forEach((piece) => drawPicked(c, piece));
        picked.shops.forEach((piece) => drawPicked(c, piece));
        c.globalAlpha = on;
        drawStore(c);
        drawPicked(c, picked.storeDoor);
        storeSpill(c, on);
        cafeCosy(c, t, on, deep);
        if (lit > 0.5) drawPicked(c, picked.lampGlass);
        // La vitrine du Kafé vient de repasser sur ce qui est posé sur la table : on le remet devant.
        onTable(c, t);
      }
      // Le soir, le vieux monsieur regarde sa télé. Une fois couché, elle ne se rallume que si on le réveille.
      if ((deep < 0.5 && !oldAsleep(t)) || t - tvAt < 60 || t - snowAt < 2.4) {
        c.save();
        c.globalCompositeOperation = "screen";
        glow(c, TV[0] + 23, TV[1] + 34, 80, 0.4 * on, BLUE_LIGHT);
        c.restore();
        tv(c, t, on);
      }
      if (noel) fairyLights(c, t, on);
      // Les enseignes restent lisibles dans le noir.
      c.globalAlpha = on * 0.75;
      signs(c);
      c.globalAlpha = on;
      onAir(c, t, on);
      neon(c, t, on);
      coinRain(c, t);
    });
    drawNotes(ctx, t);
    useHint(ctx, t, lastCrowd);
  }

  // ---------- Noël : les Toits décorés, dessinés ----------
  // À Noël (Fete.season), les Toits ont leur propre dessin (toits-noel.webp), calé au pixel près sur celui de
  // l'année : guirlandes et nœuds sur les façades, couronnes aux portes, chaussettes dans la vitrine du Kafé,
  // le réverbère enrubanné d'ampoules, la neige sur les toits et le trottoir. Toute la géométrie reste valable ;
  // le code repose dessus ce qu'il pose toute l'année (le supermarché, les enseignes, l'affiche, la salle du
  // Kafé). L'image change en cours de route si la saison change ; la nuit, ses ampoules s'allument.
  const PLACE_SRC = "/assets/monde/toits/toits.webp?v=1";
  const NOEL_SRC = "/assets/monde/toits/toits-noel.webp?v=3";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /toits-noel/.test(image?.src || "");
  let noel = false;
  // La table et les chaises de la terrasse sont redessinées à Noël (un peu plus à droite, l'assise un peu plus bas) :
  // on s'assoit sur celles qu'on voit, et elles repassent devant selon leur nouveau contour.
  // [objet, clé, valeur de l'année, valeur de Noël], relevés au premier passage.
  let swaps = null;
  function seasonSwaps() {
    const list = [];
    const set = (target, values) => {
      for (const [key, value] of Object.entries(values)) list.push([target, key, target[key], value]);
    };
    set(CHAIR_SEATS[0], { x1: P(1130), x2: P(1188), y1: P(790), y2: P(790) });
    set(CHAIR_SEATS[1], { x1: P(1249), x2: P(1308), y1: P(786), y2: P(786) });
    set(TABLE_TOP, { x1: P(1178), x2: P(1262), y1: P(757), y2: P(757) });
    set(TABLE, { x: 1220, y: 757, shape: [[1174, 754], [1266, 754], [1266, 772], [1230, 772], [1230, 814], [1244, 828], [1196, 828], [1210, 814], [1210, 772], [1174, 772]] });
    set(CHAIRS[0], { x: 1156, cup: 1196, shape: [[1122, 750], [1166, 750], [1168, 786], [1194, 786], [1194, 834], [1122, 834]] });
    set(CHAIRS[1], { x: 1282, cup: 1246, shape: [[1276, 748], [1316, 748], [1316, 834], [1246, 834], [1246, 780], [1276, 780]] });
    return list;
  }
  function setSeason(on) {
    if (on === noel) return;
    noel = on;
    swaps ||= seasonSwaps();
    for (const [target, key, base, winter] of swaps) target[key] = on ? winter : base;
    // Ce qui est découpé dans l'image se refait sur la nouvelle.
    picked = null;
    snowCanvas = null;
    cafeFront = null;
    for (const key of Object.keys(cafeCanvases)) delete cafeCanvases[key];
    eveningField = null;
    deepField = null;
    fairy = null;
  }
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
      const map = Maps.toits;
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

  // La nuit, les ampoules blanc chaud des guirlandes : leurs pixels, repris de l'image, repeints par-dessus le noir,
  // et un petit halo qui scintille sur chacune. Pas dans les fenêtres ni les vitrines (elles s'éteignent à minuit,
  // elles), ni sur l'affiche, l'enseigne du supermarché, le réverbère ou l'étoile, qui ont leur propre lumière.
  const FAIRY_ZONE = [60, 230, 1440, 600];
  const FAIRY_SKIP = [...OLD_WINDOWS, ...STUDIO_WINDOWS, ...CAFE_WINDOWS, ...CAFE_SHOPS, [733, 693, 22, 36], [ROOM.x, ROOM.y, ROOM.w, ROOM.h],
    [VITRINE.x, VITRINE.y, VITRINE.w, VITRINE.h], [1438, 540, 70, 72], STAR.rect, [1130, 270, 310, 150], [515, 585, 180, 40]].map(([x, y, w, h]) => [x - 4, y - 4, w + 8, h + 8]);
  const FAIRY = (r, g, b) => r > 238 && g > 205 && b > 90 && b < 232 && r - b > 60;
  let fairy = null;
  function buildFairy(image) {
    // Sur téléphone, le calque des ampoules est lu à la moitié de la taille du dessin agrandi : quatre fois moins de
    // mémoire en arrivant (sur iPhone, ce pic faisait fermer l'appli).
    const src = pixels(image);
    const s = window.MondeMobile?.phone ? Math.min(src, 1) : src;
    const [x, y, w, h] = FAIRY_ZONE;
    const spots = [];
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * src, y * src, w * src, h * src, 0, 0, canvas.width, canvas.height);
      const data = g.getImageData(0, 0, canvas.width, canvas.height);
      const px = data.data;
      // La couleur des ampoules, pixel par pixel ; puis les zones écartées, vidées d'un bloc (les tester à chaque
      // pixel figeait l'arrivée sur les Toits d'une seconde et demie).
      for (let k = 0; k < px.length; k += 4) if (!px[k + 3] || !FAIRY(px[k], px[k + 1], px[k + 2])) px[k + 3] = 0;
      for (const [sx, sy, sw, sh] of FAIRY_SKIP) {
        const i0 = Math.max(0, Math.ceil((sx - x) * s)), i1 = Math.min(canvas.width, Math.ceil((sx + sw - x) * s));
        const j0 = Math.max(0, Math.ceil((sy - y) * s)), j1 = Math.min(canvas.height, Math.ceil((sy + sh - y) * s));
        for (let j = j0; j < j1; j += 1) for (let i = i0; i < i1; i += 1) px[(j * canvas.width + i) * 4 + 3] = 0;
      }
      g.putImageData(data, 0, 0);
      const cell = Math.max(2, Math.round(8 * s));
      for (let cy = 0; cy < canvas.height; cy += cell) {
        for (let cx = 0; cx < canvas.width; cx += cell) {
          let n = 0;
          for (let j = cy; j < Math.min(canvas.height, cy + cell); j += 1) {
            for (let i = cx; i < Math.min(canvas.width, cx + cell); i += 1) if (px[(j * canvas.width + i) * 4 + 3]) n += 1;
          }
          if (n >= cell * cell * 0.2) spots.push({ x: x + (cx + cell / 2) / s, y: y + (cy + cell / 2) / s, i: spots.length });
        }
      }
      return { piece: { canvas, x, y, w, h }, spots };
    } catch {
      return { piece: null, spots };
    }
  }
  // En coordonnées de l'image (dans onImage).
  // Les ampoules allumées viennent d'un calque préparé à part (lumieres-noel.webp : chaque ampoule du dessin, réverbère
  // compris, détourée en disque doux) ; par-dessus, le petit halo qui scintille sur chacune.
  const LIGHTS_SRC = "/assets/monde/toits/lumieres-noel.webp?v=2";
  let lightsImage = null;
  const NO_PIECES = [];
  function litLayer() {
    if (!lightsImage) {
      lightsImage = new Image();
      lightsImage.src = LIGHTS_SRC;
    }
    return lightsImage.complete && lightsImage.naturalWidth ? lightsImage : null;
  }
  function fairyLights(c, t, on) {
    const image = place();
    if (!image || on < 0.02) return;
    fairy ||= buildFairy(image);
    fairy.anim ||= window.NoelDeco?.fairyBulbs(fairy.spots, 8, 1672);
    const alpha = Math.min(1, on * 1.3);
    const layer = litLayer();
    if (layer) {
      c.save();
      c.globalAlpha = alpha;
      c.drawImage(layer, 0, 0, 1672, (1672 * layer.naturalHeight) / layer.naturalWidth);
      c.restore();
    }
    if (fairy.anim) window.NoelDeco?.fairyFront(c, fairy.anim, NO_PIECES, alpha, on);
  }
  // Derrière les joueurs, les guirlandes vivent de jour comme de nuit (NoelDeco.fairy : le programme du boîtier,
  // les ampoules qui s'éteignent et qui brillent) ; le soir, fairyLights les rallume par-dessus la pénombre.
  function fairyAnim(c, t) {
    const image = place();
    if (!image || !window.NoelDeco) return;
    fairy ||= buildFairy(image);
    fairy.anim ||= window.NoelDeco.fairyBulbs(fairy.spots, 8, 1672);
    window.NoelDeco.fairy(c, fairy.anim, t, 0, 4);
  }

  Maps.define({
    id: "toits",
    name: "Les Toits",
    spawn: { x: P(1000), y: P(STREET) - 2 },
    surfaces,
    climbs,
    launchers,
    // L'antenne du studio Immigré émet Immigré FM, seulement pour qui s'y colle (le mât, de la plateforme à la pointe).
    radios: [{ x: P(MAST.x), y: P(MAST.top), y2: P(TOWER.top), full: 40, range: 170 }],
    sky: SKY,
    exits: [
      { side: "right", to: "foret", spawn: { x: 44, y: 498, d: 1 } },
      // L'arche du mur de briques : on arrive sur le quai de la Gare, sous son arche rose.
      { side: "left", to: "gare", spawn: { x: W - 34, y: P(705), d: -1 } },
      // La loge, sur le toit du vieil immeuble, mène au Plateau QVGDK.
      { to: "plateau", door: { x: P(LOGE.door), y: P(LOGE.floor), w: P(46) }, spawn: { x: 80, y: 630, d: 1 } },
      // La porte capitonnée du studio Immigré : on entre au studio, juste devant elle.
      { to: "studio", door: { x: P(STUDIO.door), y: P(STREET), w: P(64) }, spawn: { x: 162, y: 635, d: 1 } },
      // La porte du supermarché : on le découvre à gauche de l'allée.
      { to: "supermarche", door: { x: P(LAV_DOOR.x), y: P(STREET), w: P(60) }, spawn: { x: 120, y: 605, d: 1 } },
      // La plaque d'égout : on descend aux Égouts, au pied de l'échelle.
      { to: "egouts", door: { x: P(MANHOLE.x), y: P(STREET), w: P(64) }, spawn: { x: 256, y: 302, d: 1 } },
      // La porte du Kafé Chez Kaf : on entre juste devant la porte vitrée.
      { to: "kafe", door: { x: P(CAFE.door), y: P(STREET), w: P(60) }, spawn: { x: 130, y: 613, d: 1 } },
    ],
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    animateLight: light,
  });
  // L'image, relue à chaque chargement : les Toits de l'année ou ceux de Noël, selon la saison du moment.
  Object.defineProperty(Maps.toits, "art", { enumerable: true, configurable: true, get: () => ({ place: wantNoel() ? NOEL_SRC : PLACE_SRC, bisou: "/assets/monde/toits/bisou.webp?v=1" }) });
})();
