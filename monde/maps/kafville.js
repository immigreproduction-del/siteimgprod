/* Kafville — la carte d'accueil, au pays de Kafkalino. Au loin, les grosses lettres roses KAFKALINO
   sur le Mont Kafka ; devant, le château du Bon Roi des Bobots (sa grande porte mène à la boîte de nuit,
   ↓ pour entrer), le décibelmètre du rageux et la roue du kaf'rageux, la mare (bouée Kafky, bouteille à
   la mer) sous l'îlot du vote du jour, l'arbre en fleurs et sa balançoire, le studio TV de QVGDK
   (↓ pour entrer sur le plateau) et le panneau du live. La nuit, les ampoules du Love éclairent en rose.
   Chemins pour grimper : échelle → remparts → trône / haut du donjon → décibelmètre → îlot → pièce ;
   mare → bouée Kafky → îlot ; tronc → branches → balançoire ; auvent du studio → toit → échelle → panneau. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { WOOD, post, board, ladder, near, sparkle, butterfly } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, tube, spline, terrain, ledge, stroke, vertical, circlesPath, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const land = terrain([[-40, 598], [40, 596], [130, 590], [220, 584], [300, 572], [370, 556], [430, 558], [480, 574], [520, 600], [566, 650], [620, 698], [700, 712], [780, 696], [830, 644], [880, 612], [950, 598], [1040, 604], [1130, 598], [1210, 584], [1320, 580]]);
  const gy = land.heightAt;

  const WATER = { x1: 534, x2: 842, y: 640, bottom: 760 };

  // Château : remparts sur toute la largeur, donjon derrière (on marche sur son sommet), deux tours.
  const WALL = { x1: 34, x2: 356, top: 330 };
  const KEEP = { x1: 118, x2: 272, top: 200 };
  const TOWERS = [{ x: 58, top: 232 }, { x: 330, top: 232 }];
  const THRONE = { x: 196, seat: 312 };
  const GATE = { x: 194, w: 64 };
  const CROWN = { x: 195, base: 200 };
  const METER = { x1: 372, x2: 518, top: 382, bottom: 470 };
  const WHEEL = { x: 445, y: 512, r: 34 };
  const ISLAND_TOP = [[586, 352], [640, 343], [700, 341], [748, 346], [778, 354]];
  const COIN = { x: 688, y: 280, r: 22 };
  const PIG = { x: 692, y: 633 };
  const BRANCH_LEFT = [[798, 426], [850, 414], [900, 422], [936, 438]];
  const BRANCH_RIGHT = [[922, 380], [970, 362], [1030, 346], [1094, 352]];
  const SWING = { x: 1062, y: 352, rope: 150 };
  const KIOSK = { x1: 1108, x2: 1266, roof: 398, awning: 472 };
  const BILLBOARD = { x1: 1052, x2: 1270, y1: 82, y2: 236, walk: 256 };
  // Lampadaires « ampoule du Love » : pied, puis l'ampoule vissée au sommet (s = échelle de l'image).
  const LAMPS = [{ x: 528, h: 118, s: 0.3 }, { x: 856, h: 118, s: 0.3 }];
  const LANTERNS = [{ x: 146, y: 500, s: 0.16 }, { x: 242, y: 496, s: 0.16 }];

  const swingAngle = (t) => 0.42 * Math.sin(t * 1.9);
  // Décalage de la planche par rapport au repos : un pendule remonte en bout de course.
  const swingOffset = (t) => {
    const a = swingAngle(t);
    return [Math.sin(a) * SWING.rope, -SWING.rope * (1 - Math.cos(a))];
  };

  const throneSeat = { x1: THRONE.x - 16, x2: THRONE.x + 16, y1: THRONE.seat, y2: THRONE.seat, seat: true };
  const surfaces = [
    ...land.surfaces,
    { x1: WALL.x1, x2: WALL.x2, y1: WALL.top, y2: WALL.top },                              // chemin de ronde
    { x1: KEEP.x1 - 4, x2: KEEP.x2 + 4, y1: KEEP.top, y2: KEEP.top },                     // haut du donjon
    throneSeat,                                                                            // le trône du Bon Roi
    { x1: METER.x1 - 4, x2: METER.x2 + 4, y1: METER.top, y2: METER.top },                 // sur le décibelmètre
    { x1: 862, x2: 934, y1: gy(870) - 30, y2: gy(926) - 30, seat: true },                 // banc au bord de l'eau
    { x1: 588, x2: 628, y1: 636, y2: 636 },                                               // nénuphars
    { x1: 790, x2: 828, y1: 636, y2: 636 },
    { x1: PIG.x - 26, x2: PIG.x + 26, y1: 630, y2: 630, bounce: 1320 },                   // bouée Kafky trampoline
    ...ledge(ISLAND_TOP),
    { x1: COIN.x - 16, x2: COIN.x + 16, y1: COIN.y - COIN.r, y2: COIN.y - COIN.r },       // sur la pièce
    { x1: COIN.x - 26, x2: COIN.x + 26, y1: 318, y2: 318 },                               // socle de la pièce
    ...ledge(BRANCH_LEFT),
    ...ledge(BRANCH_RIGHT),
    { x1: SWING.x - 24, x2: SWING.x + 24, y1: SWING.y + SWING.rope, y2: SWING.y + SWING.rope, seat: true, move: swingOffset },
    { x1: KIOSK.x1 - 8, x2: KIOSK.x2 + 6, y1: KIOSK.awning + 2, y2: KIOSK.awning - 2, bounce: 980 },
    { x1: KIOSK.x1 + 2, x2: KIOSK.x2 - 2, y1: KIOSK.roof + 4, y2: KIOSK.roof - 4 },
    { x1: BILLBOARD.x1 - 8, x2: W - 6, y1: BILLBOARD.walk, y2: BILLBOARD.walk },
  ];

  const climbs = [
    { x1: 26, x2: 56, y1: WALL.top - 2, y2: gy(40) },             // échelle des remparts
    { x1: 928, x2: 962, y1: 380, y2: gy(945) },                   // tronc de l'arbre en fleurs
    { x1: 1236, x2: 1260, y1: BILLBOARD.walk, y2: KIOSK.roof - 4 }, // échelle du kiosque au panneau
  ];

  // ---------- Petits outils de cette carte ----------

  const PINK = { fill: "#f7b2cf", dark: "rgba(160, 40, 100, .42)", light: "rgba(255, 238, 246, .6)" };
  const MAGENTA = { fill: "#d63384", dark: "rgba(110, 10, 60, .5)", light: "rgba(255, 190, 225, .55)" };
  const GOLD = { fill: "#ffd23e", dark: "rgba(150, 90, 0, .5)", light: "rgba(255, 250, 200, .85)" };

  // Briques du château.
  function bricks(c, x0, x1, y0, y1, color = "rgba(150, 40, 100, .28)") {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    for (let y = y0, row = 0; y < y1; y += 18, row += 1) {
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1, y);
      for (let x = x0 + (row % 2) * 17; x < x1; x += 34) {
        c.moveTo(x, y);
        c.lineTo(x, y + 18);
      }
      c.stroke();
    }
    c.restore();
  }

  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }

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
  const PX = 5;
  const MOUNT = spline([[180, 520], [270, 352], [340, 268], [420, 246], [520, 240], [620, 246], [690, 284], [770, 380], [860, 520]], 10);
  const mountAt = (x) => {
    for (let i = 1; i < MOUNT.length; i += 1) if (MOUNT[i][0] >= x) return lerp(MOUNT[i - 1][1], MOUNT[i][1], (x - MOUNT[i - 1][0]) / (MOUNT[i][0] - MOUNT[i - 1][0] || 1));
    return H;
  };
  // Les lettres KAFKALINO plantées sur le Mont Kafka, chacune un peu de travers.
  const LETTERS = [..."KAFKALINO"].map((char, i) => {
    const x = 378 + i * 31;
    return { char, x, base: mountAt(x + 12) + 6 + [0, 2, -1, 1, 0, 2, -1, 1, 0][i], tilt: [-0.04, 0.03, -0.02, 0.05, -0.03, 0.02, 0.04, -0.03, 0.02][i] };
  });

  function pixelLetters(c, { fill, edge, shine, glow }) {
    for (const letter of LETTERS) {
      const rows = GLYPHS[letter.char];
      c.save();
      c.translate(letter.x + 12, letter.base);
      c.rotate(letter.tilt);
      c.translate(-12, -rows.length * PX);
      if (glow) {
        c.shadowColor = glow;
        c.shadowBlur = 14;
      }
      if (edge) {
        c.fillStyle = edge;
        rows.forEach((row, r) => [...row].forEach((on, k) => on === "1" && c.fillRect(k * PX - 1.4, r * PX - 1.4, PX + 2.8, PX + 2.8)));
      }
      c.fillStyle = fill;
      rows.forEach((row, r) => [...row].forEach((on, k) => on === "1" && c.fillRect(k * PX, r * PX, PX, PX)));
      if (shine) {
        c.shadowBlur = 0;
        c.fillStyle = shine;
        rows.forEach((row, r) => [...row].forEach((on, k) => on === "1" && c.fillRect(k * PX, r * PX, PX * 0.45, PX * 0.45)));
      }
      c.restore();
    }
  }

  // L'ampoule du Love, vissée par son culot en (x, y), légèrement penchée comme sur l'image.
  const LOVE_TILT = -0.3;
  function loveBulb(ctx, x, y, s) {
    if (!IMG.love) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(LOVE_TILT);
    ctx.drawImage(IMG.love, -34 * s, -224 * s, 164 * s, 230 * s);
    ctx.restore();
  }
  // Centre lumineux de l'ampoule (le mot Love), pour la lueur de nuit.
  function loveCenter(x, y, s) {
    const dx = 62 * s;
    const dy = -128 * s;
    return [x + dx * Math.cos(LOVE_TILT) - dy * Math.sin(LOVE_TILT), y + dx * Math.sin(LOVE_TILT) + dy * Math.cos(LOVE_TILT)];
  }

  // ---------- Ciel ----------

  const SKY = { colors: ["#7a9dff", "#b6b8ff", "#ffc4e2", "#ffe0ee"], bottom: 540 };

  // Montagnes lilas au loin, puis le Mont Kafka et ses lettres roses.
  function paintSky(ctx) {
    const far = spline([[-40, 470], [80, 410], [190, 440], [300, 380], [420, 420], [560, 390], [700, 430], [820, 360], [960, 410], [1100, 380], [1320, 430]], 12);
    ctx.beginPath();
    far.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(W + 40, H);
    ctx.lineTo(-40, H);
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, 360, 520, [[0, "#c3a8f0"], [1, "#e6cdf6"]]);
    ctx.fill();
    // Mont Kafka.
    ctx.beginPath();
    MOUNT.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(860, H);
    ctx.lineTo(180, H);
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, 240, 500, [[0, "#b48be6"], [1, "#d9b8f2"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 50, 140, .3)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Échafaudages derrière les lettres, puis les lettres.
    ctx.strokeStyle = "rgba(70, 40, 100, .45)";
    ctx.lineWidth = 1.4;
    for (const letter of LETTERS) {
      ctx.beginPath();
      ctx.moveTo(letter.x + 5, letter.base - 4);
      ctx.lineTo(letter.x + 3, letter.base + 8);
      ctx.moveTo(letter.x + 20, letter.base - 4);
      ctx.lineTo(letter.x + 22, letter.base + 8);
      ctx.stroke();
    }
    pixelLetters(ctx, { fill: "#ff5fb4", edge: "#9c2a6c", shine: "rgba(255, 225, 242, .9)" });
  }

  const CLOUDS = [
    { x: 120, y: 90, s: 0.9, speed: 6, seed: 3 },
    { x: 520, y: 60, s: 1.15, speed: 4, seed: 8 },
    { x: 860, y: 150, s: 0.7, speed: 9, seed: 13 },
    { x: 300, y: 130, s: 0.55, speed: 11, seed: 21 },
  ];

  function animateSky(ctx, t) {
    for (const cloud of CLOUDS) {
      const x = ((cloud.x + t * cloud.speed) % (W + 320)) - 160;
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, fill: "#fff5fa", dark: "rgba(240, 160, 210, .5)", ink: "rgba(170, 80, 140, .5)" });
    }
    // Montgolfière Kafky (le cochon rose) qui traverse lentement.
    const bx = ((t * 9) % (W + 300)) - 150;
    const by = 150 + Math.sin(t * 0.5) * 14;
    pigBalloon(ctx, bx, by, t);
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

  // ---------- Décor fixe ----------

  function paintBack(ctx) {
    // Collines du milieu, avec leurs arbres verts et roses.
    Ink.hills(ctx, [[-40, 500], [120, 470], [260, 492], [420, 466], [600, 500], [760, 470], [940, 488], [1120, 452], [1320, 480]], { fill: "#86d66a", dark: "rgba(40, 120, 40, .35)" });
    const random = seeded(4);
    for (let x = 20; x < W; x += 34 + random() * 40) {
      const y = 488 + Math.sin(x / 90) * 14 - 4;
      const pink = random() < 0.45;
      Ink.tinyTree(ctx, x, y, 0.8 + random() * 0.5, pink ? "round" : random() < 0.5 ? "pine" : "round", pink ? { leaf: "#ff9ccf", dark: "#d6448f", trunk: "#6b4425" } : undefined);
    }
    Ink.hills(ctx, [[-40, 548], [180, 520], [380, 540], [560, 515], [760, 545], [980, 520], [1180, 540], [1320, 528]], { fill: "#62c24c", dark: "rgba(30, 100, 30, .35)" });

    tree(ctx);
    castle(ctx);
    meter(ctx);
    kiosk(ctx);
    billboard(ctx);
    Ink.ground(ctx, land, { seed: 5, vines: 0.35 });
    buried(ctx);
    pondBed(ctx);
    bench(ctx, 862, 934);
    voteIsland(ctx);
    chalkboard(ctx, 300);
    for (const lamp of LAMPS) lampPost(ctx, lamp);
    flowerStems(ctx);
  }

  // Le château du Bon Roi des Bobots : pierre rose, toits magenta, couronne d'or sur le donjon.
  function castle(ctx) {
    // Les deux tours (derrière les remparts), avec leur toit pointu.
    for (const [i, tower] of TOWERS.entries()) {
      const { x, top } = tower;
      paint(ctx, hand([[x - 34, top], [x + 34, top - 2], [x + 36, WALL.top + 10], [x - 36, WALL.top + 10]], { seed: 21 + i, amp: 1 }), { ...PINK, shadow: [8, 0], shine: [5, 0], line: 3, texture: (c) => bricks(c, x - 40, x + 40, top, WALL.top + 10) });
      paint(ctx, hand([[x - 44, top + 4], [x, top - 104], [x + 44, top + 2]], { seed: 23 + i, amp: 1.2, round: 1 }), {
        ...MAGENTA, shadow: [8, 6], shine: [5, 4], line: 3.2,
        texture: (c) => Ink.tiles(c, x - 50, x + 50, top - 110, top + 10, { size: 15, color: "rgba(100, 10, 60, .4)", light: "rgba(255, 200, 230, .45)" }),
      });
      Ink.windowPane(ctx, [[x - 10, top + 30], [x + 10, top + 29], [x + 11, top + 66], [x - 9, top + 67]], { lit: true, frame: "#d63384", seed: 25 + i });
      stroke(ctx, [[x, top - 102], [x, top - 136]], { width: 4, color: INK, inner: "#c9cfe0", innerWidth: 2 });
    }
    // Donjon et sa bannière au visage du Bon Roi.
    paint(ctx, hand([[KEEP.x1, KEEP.top + 2], [KEEP.x2, KEEP.top], [KEEP.x2 + 2, WALL.top + 10], [KEEP.x1 - 2, WALL.top + 10]], { seed: 31, amp: 1.2 }), { ...PINK, fill: "#f3a0c4", shadow: [9, 0], shine: [6, 0], line: 3.2, texture: (c) => bricks(c, KEEP.x1, KEEP.x2, KEEP.top, WALL.top + 10) });
    merlons(ctx, KEEP.x1 - 4, KEEP.x2 + 4, KEEP.top, 33);
    crown(ctx, CROWN.x, CROWN.base);
    banner(ctx, CROWN.x, KEEP.top + 14);
    // Remparts (la façade), avec la grande porte et le cachot.
    paint(ctx, hand([[WALL.x1, WALL.top + 2], [WALL.x2, WALL.top], [WALL.x2 + 2, gy(WALL.x2) + 26], [WALL.x1 - 2, gy(WALL.x1) + 26]], { seed: 41, amp: 1.6 }), { ...PINK, shadow: [10, 0], shine: [6, 0], line: 3.4, texture: (c) => bricks(c, WALL.x1, WALL.x2, WALL.top, 640) });
    throne(ctx);
    merlons(ctx, WALL.x1 - 2, WALL.x2 + 2, WALL.top, 43);
    board(ctx, 88, 404, 300, 402, 26, 44, { fill: "#d63384", dark: "rgba(110, 10, 60, .5)", light: "rgba(255, 190, 225, .5)" });
    Ink.signText(ctx, "CHÂTEAU DU BON ROI", 194, 416, { size: 16, color: "#ffe9f4", tilt: -0.01, seed: 45 });
    gate(ctx);
    cell(ctx, 74, 476);
    Ink.windowPane(ctx, [[262, 440], [300, 438], [302, 478], [264, 480]], { lit: true, frame: "#d63384", seed: 47 });
    for (const lantern of LANTERNS) {
      stroke(ctx, [[lantern.x + (lantern.x < GATE.x ? -8 : 8), lantern.y + 6], [lantern.x, lantern.y + 2]], { width: 4, color: INK, inner: "#3a2140", innerWidth: 2 });
      loveBulb(ctx, lantern.x, lantern.y + 2, lantern.s);
    }
    ladder(ctx, 30, WALL.top - 4, 52, gy(40) + 4, 46);
  }

  function merlons(ctx, x1, x2, y, seed) {
    for (let x = x1, i = 0; x < x2 - 8; x += 30, i += 1) {
      paint(ctx, hand([[x, y - 18], [x + 18, y - 19], [x + 18, y + 1], [x, y + 1]], { seed: seed + i, amp: 0.5 }), { ...PINK, fill: "#f8bcd6", shadow: [3, 0], line: 2.6 });
    }
    board(ctx, x1, y, x2, y, 10, seed, { fill: "#e48db4", dark: "rgba(140, 30, 90, .45)", light: "rgba(255, 230, 242, .5)" });
  }

  // La couronne du Bon Roi, posée sur le donjon.
  function crown(ctx, x, base) {
    const points = [[x - 52, base - 2], [x - 56, base - 52], [x - 30, base - 26], [x - 14, base - 66], [x, base - 34], [x + 14, base - 66], [x + 30, base - 26], [x + 56, base - 52], [x + 52, base - 2]];
    paint(ctx, hand(points, { seed: 51, amp: 0.8 }), { ...GOLD, shadow: [6, 4], shine: [4, 3], line: 3.2 });
    for (const [px, py] of [[x - 56, base - 56], [x - 14, base - 70], [x + 14, base - 70], [x + 56, base - 56]]) {
      paint(ctx, circlesPath([[px, py, 5]]), { fill: "#ff4fa3", light: "rgba(255,255,255,.7)", shine: [1, 1], line: 2, heavy: false });
    }
    heart(ctx, x, base - 18, 9);
    ctx.fillStyle = "#ff2e7e";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  function banner(ctx, x, top) {
    const cloth = [[x - 26, top], [x + 26, top - 1], [x + 25, top + 62], [x, top + 76], [x - 25, top + 62]];
    paint(ctx, hand(cloth, { seed: 52, amp: 0.6 }), { ...MAGENTA, shadow: [4, 3], shine: [3, 2], line: 2.8 });
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, top + 30, 20, 0, TAU);
    ctx.fillStyle = "#ffe9f4";
    ctx.fill();
    ctx.clip();
    if (IMG.bonroi) Maps.imageCover(ctx, IMG.bonroi, x - 20, top + 10, 40, 40);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, top + 30, 20, 0, TAU);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#ffd23e";
    ctx.stroke();
    stroke(ctx, [[x - 30, top - 2], [x + 30, top - 3]], { width: 5, color: INK, inner: "#ffd23e", innerWidth: 3 });
  }

  // Le trône sur le chemin de ronde (↓ pour s'y asseoir).
  function throne(ctx) {
    const { x, seat } = THRONE;
    paint(ctx, hand([[x - 18, seat - 44], [x + 18, seat - 45], [x + 20, WALL.top], [x - 20, WALL.top]], { seed: 53, amp: 0.6, round: 3 }), { ...GOLD, shadow: [4, 0], shine: [3, 0], line: 2.8 });
    paint(ctx, hand([[x - 12, seat - 38], [x + 12, seat - 39], [x + 13, seat - 4], [x - 13, seat - 4]], { seed: 54, amp: 0.4, round: 3 }), { fill: "#c4164f", dark: "rgba(80, 0, 20, .45)", light: "rgba(255, 150, 190, .5)", shadow: [3, 2], shine: [2, 2], line: 2.4 });
    paint(ctx, hand([[x - 21, seat - 2], [x + 21, seat - 3], [x + 21, seat + 6], [x - 21, seat + 7]], { seed: 55, amp: 0.3 }), { fill: "#c4164f", dark: "rgba(80, 0, 20, .45)", line: 2.4 });
    heart(ctx, x, seat - 50, 7);
    ctx.fillStyle = "#ff4fa3";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // La grande porte : arche, battants ouverts sur la boîte de nuit (on devine les lumières).
  function gate(ctx) {
    const x = GATE.x;
    const ground = gy(x) + 4;
    const arch = [[x - 40, ground], [x - 40, 492], [x - 30, 468], [x, 456], [x + 30, 468], [x + 40, 492], [x + 40, ground]];
    paint(ctx, hand(arch, { seed: 61, amp: 0.6, round: 1 }), { fill: "#c06a96", dark: "rgba(80, 10, 50, .45)", shadow: [4, 0], line: 3.2 });
    const inner = hand([[x - 31, ground], [x - 31, 494], [x - 22, 474], [x, 466], [x + 22, 474], [x + 31, 494], [x + 31, ground]], { seed: 62, amp: 0.4, round: 1 });
    paint(ctx, inner, { fill: "#1b0f2a", line: 2.6, heavy: false });
    ctx.save();
    ctx.clip(Ink.pathOf(inner));
    const glow = ctx.createRadialGradient(x, ground - 10, 4, x, ground - 10, 80);
    glow.addColorStop(0, "rgba(255, 80, 190, .55)");
    glow.addColorStop(1, "rgba(255, 80, 190, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 40, 456, 80, ground - 456);
    // Marches qui descendent vers la boîte.
    ctx.fillStyle = "rgba(255, 170, 220, .35)";
    for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 24 + i * 4, ground - 8 - i * 9, 48 - i * 8, 3);
    ctx.restore();
    // Panneau néon au-dessus de l'arche.
    paint(ctx, hand([[x - 42, 430], [x + 42, 428], [x + 42, 450], [x - 42, 452]], { seed: 63, amp: 0.4, round: 3 }), { fill: "#1b0f2a", dark: "rgba(0,0,0,.4)", shadow: [3, 3], line: 2.6 });
    ctx.font = `800 13px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ff6fc4";
    ctx.fillText("LA KAFBOÎTE", x, 440);
  }

  // Le cachot (!prison) : barreaux, plaque, et deux yeux qui clignent dans le noir (voir animate).
  function cell(ctx, x, y) {
    paint(ctx, hand([[x - 4, y - 4], [x + 52, y - 6], [x + 53, y + 46], [x - 3, y + 48]], { seed: 64, amp: 0.5 }), { fill: "#a8577f", dark: "rgba(60, 0, 30, .4)", shadow: [3, 3], line: 2.8 });
    ctx.fillStyle = "#120a18";
    ctx.fillRect(x + 2, y, 44, 42);
    for (let bx = x + 8; bx < x + 46; bx += 9) stroke(ctx, [[bx, y - 1], [bx, y + 43]], { width: 4.4, color: INK, inner: "#9aa0b4", innerWidth: 2.2 });
    paint(ctx, hand([[x + 2, y + 52], [x + 46, y + 51], [x + 46, y + 66], [x + 2, y + 67]], { seed: 65, amp: 0.3 }), { fill: "#e9e4f0", dark: "rgba(0,0,0,.2)", line: 2, heavy: false, texture: (c) => {
      c.fillStyle = "#2a2230";
      for (let k = 0; k < 6; k += 1) c.fillRect(x + 2 + k * 8, y + 51, 4, 16);
    } });
    ctx.font = `800 10px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff";
    ctx.strokeText("!PRISON", x + 24, y + 59.5);
    ctx.fillStyle = "#d8263a";
    ctx.fillText("!PRISON", x + 24, y + 59.5);
  }

  // Le tableau de l'école : « si tu es là, tape !présent ».
  function chalkboard(ctx, x) {
    const ground = gy(x);
    for (const [a, b] of [[-22, -12], [22, 12]]) stroke(ctx, [[x + b, ground - 74], [x + a, ground + 2]], { width: 5, color: INK, inner: "#a8692f", innerWidth: 3 });
    paint(ctx, hand([[x - 30, ground - 76], [x + 30, ground - 78], [x + 31, ground - 34], [x - 29, ground - 32]], { seed: 66, amp: 0.6 }), { fill: "#2f5a45", dark: "rgba(0, 30, 10, .45)", light: "rgba(160, 230, 190, .25)", shadow: [3, 3], line: 2.8 });
    ctx.font = `700 9px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 255, 255, .88)";
    ctx.fillText("si tu es là", x, ground - 66);
    ctx.fillText("tape →", x, ground - 55);
    ctx.fillStyle = "#ffd1ea";
    ctx.font = `800 11px ${SIGN}`;
    ctx.fillText("!présent", x, ground - 43);
  }

  // Lampadaire : pied en fer violet foncé, cœur au milieu, douille en laiton, l'ampoule du Love au sommet.
  function lampPost(ctx, { x, h, s }) {
    const ground = gy(x) + 4;
    const top = ground - h;
    paint(ctx, hand([[x - 12, ground], [x - 7, ground - 12], [x + 7, ground - 12], [x + 12, ground]], { seed: x, amp: 0.3 }), { fill: "#3a2140", dark: "rgba(0,0,0,.4)", line: 2.4 });
    stroke(ctx, [[x, ground - 10], [x, top + 6]], { width: 8, color: INK, inner: "#4b2b55", innerWidth: 5 });
    heart(ctx, x, ground - h * 0.55, 7);
    ctx.fillStyle = "#ff4fa3";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    paint(ctx, hand([[x - 9, top + 8], [x + 9, top + 8], [x + 7, top - 2], [x - 7, top - 2]], { seed: x + 1, amp: 0.2 }), { fill: "#c9a24a", light: "rgba(255, 240, 180, .6)", shine: [1, 1], line: 2.2 });
    loveBulb(ctx, x - 2, top + 2, s);
  }

  // Le décibelmètre du rageux (le chiffre bouge, voir decibels) et, dessous, la roue du kaf'rageux.
  function meter(ctx) {
    const { x1, x2, top, bottom } = METER;
    post(ctx, x1 + 16, bottom - 6, gy(x1 + 16) + 8, 12, 71, "#3a2140");
    post(ctx, x2 - 16, bottom - 6, gy(x2 - 16) + 8, 12, 72, "#3a2140");
    paint(ctx, hand([[x1, top + 2], [x2, top], [x2 + 1, bottom], [x1 - 1, bottom + 2]], { seed: 73, amp: 0.8, round: 3 }), { fill: "#1a1420", dark: "rgba(0,0,0,.45)", light: "rgba(255, 255, 255, .12)", shadow: [6, 6], shine: [3, 3], line: 3.2 });
    board(ctx, x1 - 6, top, x2 + 6, top, 9, 74, { fill: "#d63384", dark: "rgba(110, 10, 60, .5)", light: "rgba(255, 190, 225, .5)" });
    // Pied de la roue.
    const { x, y, r } = WHEEL;
    paint(ctx, hand([[x - 4, y], [x + 4, y], [x + 16, gy(x) + 6], [x - 16, gy(x) + 6]], { seed: 75, amp: 0.4 }), { fill: "#3a2140", dark: "rgba(0,0,0,.4)", line: 2.4 });
    paint(ctx, hand([[x - 44, gy(x) - 16], [x + 44, gy(x) - 18], [x + 44, gy(x) - 4], [x - 44, gy(x) - 2]], { seed: 76, amp: 0.3 }), { ...WOOD, fill: "#ffd23e", line: 2.2 });
    ctx.font = `800 8.5px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText("ROUE DU KAF'RAGEUX", x, gy(x) - 10);
    void r;
  }

  // Le studio TV de « Qui veut gagner des Kafpoints » : façade violette, marquise lumineuse,
  // auvent rose et or qui fait rebondir, double porte (↓ pour entrer sur le plateau), toit plat.
  const STUDIO_DOOR = { x: 1187, w: 56 };
  function kiosk(ctx) {
    const { x1, x2, roof, awning } = KIOSK;
    const body = hand([[x1 + 4, roof + 10], [x2 - 6, roof + 6], [x2, gy(x2) + 24], [x1, gy(x1) + 24]], { seed: 81, amp: 1.4 });
    paint(ctx, body, {
      fill: "#5b2d8f", dark: "rgba(20, 8, 60, .5)", light: "rgba(220, 180, 255, .45)", shadow: [9, 0], shine: [5, 0], line: 3.2,
      texture: (c) => {
        // Panneaux acoustiques en losange.
        c.strokeStyle = "rgba(20, 8, 60, .28)";
        c.lineWidth = 2;
        for (let d = -200; d < 400; d += 26) {
          c.beginPath();
          c.moveTo(x1 + d, roof);
          c.lineTo(x1 + d + 200, roof + 200);
          c.moveTo(x1 + d + 200, roof);
          c.lineTo(x1 + d, roof + 200);
          c.stroke();
        }
      },
    });
    // Marquise : le cadre des ampoules (elles s'allument en chenillard, voir studioLights).
    const marquee = hand([[x1 + 14, roof + 16], [x2 - 16, roof + 13], [x2 - 14, awning - 10], [x1 + 14, awning - 8]], { seed: 84, amp: 0.8, round: 2 });
    paint(ctx, marquee, { fill: "#1d1238", dark: "rgba(0,0,0,.4)", light: "rgba(160, 130, 255, .3)", shadow: [4, 4], line: 3 });
    Ink.signText(ctx, "STUDIO QVGDK", (x1 + x2) / 2, roof + 41, { size: 19, color: "#ffd23e", seed: 85 });
    // La porte : double battant à hublots, tapis rouge et cordons de velours.
    const ground = gy(STUDIO_DOOR.x);
    const dx = STUDIO_DOOR.x;
    const frame = hand([[dx - 32, ground + 2], [dx - 32, awning + 22], [dx + 32, awning + 20], [dx + 32, ground + 2]], { seed: 86, amp: 0.6 });
    paint(ctx, frame, { fill: "#c9a24a", dark: "rgba(90, 50, 0, .5)", light: "rgba(255, 240, 180, .6)", shadow: [3, 0], line: 3 });
    for (const side of [-1, 1]) {
      const leaf = hand([[dx + side * 2, ground], [dx + side * 2, awning + 28], [dx + side * 27, awning + 27], [dx + side * 27, ground]], { seed: 87 + side, amp: 0.4 });
      paint(ctx, leaf, { fill: "#2a1a52", dark: "rgba(0,0,0,.45)", light: "rgba(150, 120, 255, .3)", shadow: [3, 0], line: 2.6 });
      const px = dx + side * 14.5;
      paint(ctx, circlesPath([[px, awning + 50, 8]]), { fill: "#8fd0ff", light: "rgba(255,255,255,.8)", shine: [2, 2], line: 2.4, heavy: false });
      paint(ctx, hand([[px - 5, awning + 76], [px + 5, awning + 76], [px + 5, awning + 79], [px - 5, awning + 79]], { seed: 88, amp: 0.2 }), { fill: "#ffd23e", line: 1.6, heavy: false });
    }
    paint(ctx, hand([[dx - 46, ground + 1], [dx + 46, ground + 1], [dx + 60, ground + 9], [dx - 60, ground + 9]], { seed: 89, amp: 0.4 }), { fill: "#d8263a", dark: "rgba(90, 0, 10, .4)", line: 2.4, heavy: false });
    for (const sx of [dx - 62, dx + 62]) {
      stroke(ctx, [[sx, ground - 2], [sx, ground - 34]], { width: 6, color: INK, inner: "#ffd23e", innerWidth: 3 });
      paint(ctx, circlesPath([[sx, ground - 36, 5]]), { fill: "#ffd23e", line: 2, heavy: false });
    }
    stroke(ctx, [[dx - 62, ground - 30], [dx - 52, ground - 22], [dx - 40, ground - 26]], { width: 5, color: INK, inner: "#b0182c", innerWidth: 3 });
    stroke(ctx, [[dx + 62, ground - 30], [dx + 52, ground - 22], [dx + 40, ground - 26]], { width: 5, color: INK, inner: "#b0182c", innerWidth: 3 });
    // Petite affiche de Mr SkyJames à gauche de la porte.
    paint(ctx, hand([[x1 + 10, awning + 34], [x1 + 44, awning + 32], [x1 + 45, awning + 80], [x1 + 11, awning + 82]], { seed: 90, amp: 0.6 }), { fill: "#11a0d8", dark: "rgba(0, 30, 80, .45)", shadow: [3, 3], line: 2.4 });
    if (IMG.sky) Maps.imageContain(ctx, IMG.sky, x1 + 12, awning + 36, 32, 40);
    // Toit plat en tôle.
    board(ctx, x1 - 6, roof + 4, x2 + 4, roof - 4, 14, 85, { fill: "#9aa6c4", dark: "rgba(40, 50, 90, .45)", light: "rgba(240, 245, 255, .6)" });
    // Enseigne sur le toit : le logo du jeu (décalée à gauche : l'échelle du panneau passe à droite).
    post(ctx, 1136, 352, roof, 8, 86);
    post(ctx, 1206, 350, roof - 2, 8, 87);
    const sign = hand([[1112, 314], [1226, 308], [1228, 360], [1114, 366]], { seed: 88, amp: 1.2, round: 2 });
    paint(ctx, sign, { fill: "#141038", dark: "rgba(0, 0, 0, .5)", light: "rgba(150, 140, 255, .4)", shadow: [5, 5], shine: [3, 3], line: 3 });
    if (IMG.qvgdk) {
      ctx.save();
      ctx.clip(Ink.pathOf(hand([[1118, 319], [1221, 314], [1222, 355], [1120, 360]], { seed: 88, amp: 0.4 })));
      Maps.imageCover(ctx, IMG.qvgdk, 1121, 312, 98, 50, 0.5);
      ctx.restore();
    } else Ink.signText(ctx, "QVGDK", 1170, 337, { size: 26, color: "#ffd23e", seed: 89 });
    ladder(ctx, 1238, BILLBOARD.walk - 2, 1258, roof - 2, 90);
  }

  // Ampoules de la marquise en chenillard, voyant ON AIR qui clignote, hublots éclairés si on approche.
  function studioLights(ctx, t, crowd) {
    const { x1, x2, roof, awning } = KIOSK;
    const left = x1 + 18;
    const right = x2 - 20;
    const top = roof + 19;
    const bottom = awning - 13;
    const bulbs = [];
    for (let x = left; x <= right; x += 13) bulbs.push([x, top], [x, bottom]);
    for (let y = top + 13; y < bottom - 4; y += 13) bulbs.push([left, y], [right, y]);
    bulbs.forEach(([x, y], i) => {
      const on = Math.floor(t * 6 - i * 0.5) % 3 === 0;
      ctx.beginPath();
      ctx.arc(x, y, on ? 3 : 2.4, 0, TAU);
      ctx.fillStyle = on ? "#fff3b0" : "#8a6a2a";
      ctx.fill();
      if (on) {
        ctx.fillStyle = "rgba(255, 220, 120, .35)";
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, TAU);
        ctx.fill();
      }
    });
    // ON AIR au-dessus de la porte.
    const lit = Math.cos((t * TAU) / 1.3) > -0.2;
    const ox = STUDIO_DOOR.x;
    const oy = awning + 10;
    paint(ctx, hand([[ox - 22, oy - 7], [ox + 22, oy - 8], [ox + 22, oy + 7], [ox - 22, oy + 8]], { seed: 91, amp: 0.3 }), { fill: lit ? "#ee2a35" : "#5a2730", line: 2, heavy: false });
    ctx.font = `800 9px ${Art.FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = lit ? "#fff6d8" : "#a8737a";
    ctx.fillText("ON AIR", ox, oy + 0.5);
    if (lit) {
      const glow = ctx.createRadialGradient(ox, oy, 4, ox, oy, 40);
      glow.addColorStop(0, "rgba(255, 60, 60, .35)");
      glow.addColorStop(1, "rgba(255, 60, 60, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(ox - 40, oy - 40, 80, 80);
    }
    const close = crowd.some((p) => Math.abs(p.body.x - ox) < 40 && Math.abs(p.body.y - gy(ox)) < 20);
    if (close) {
      ctx.fillStyle = "rgba(255, 240, 160, .55)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(ox + side * 14.5, awning + 50, 6, 0, TAU);
        ctx.fill();
      }
    }
  }

  // Le panneau du live : Kafkalino en grand, sur fond violet Twitch, avec sa passerelle.
  function billboard(ctx) {
    const { x1, x2, y1, y2, walk } = BILLBOARD;
    for (const x of [x1 + 30, x2 - 30]) post(ctx, x, y2 - 4, walk + 2, 12, x);
    for (const x of [x1 + 40, x2 - 40]) post(ctx, x, walk, KIOSK.roof - 2, 10, x + 1);
    const frame = hand([[x1, y1 + 4], [x2, y1], [x2 + 2, y2], [x1 - 2, y2 + 4]], { seed: 91, amp: 1.4 });
    paint(ctx, frame, { fill: "#3b1f6e", dark: "rgba(10, 0, 30, .45)", shadow: [8, 8], line: 3.4 });
    const inner = hand([[x1 + 10, y1 + 12], [x2 - 10, y1 + 9], [x2 - 8, y2 - 9], [x1 + 8, y2 - 6]], { seed: 92, amp: 0.8 });
    ctx.save();
    ctx.clip(Ink.pathOf(inner));
    const glow = ctx.createRadialGradient(x2 - 64, y1 + 90, 10, x2 - 64, y1 + 90, 190);
    glow.addColorStop(0, "#c08bff");
    glow.addColorStop(0.55, "#9146ff");
    glow.addColorStop(1, "#5a20b8");
    ctx.fillStyle = glow;
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    ctx.fillStyle = "rgba(255, 255, 255, .08)";
    for (let i = 0; i < 12; i += 1) {
      ctx.save();
      ctx.translate(x2 - 64, y1 + 90);
      ctx.rotate((i / 12) * TAU);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(240, -16);
      ctx.lineTo(240, 16);
      ctx.fill();
      ctx.restore();
    }
    if (IMG.kafka) Maps.imageContain(ctx, IMG.kafka, x2 - 122, y1 + 10, 112, y2 - y1 - 16);
    ctx.restore();
    paint(ctx, inner, { line: 2.6, heavy: false });
    Ink.signText(ctx, "KAFKALINO", x1 + 58, y1 + 36, { size: 21, color: "#ff8fd0", seed: 93 });
    // Pastille LIVE rouge.
    paint(ctx, hand([[x1 + 22, y1 + 56], [x1 + 64, y1 + 55], [x1 + 64, y1 + 73], [x1 + 22, y1 + 74]], { seed: 94, amp: 0.3, round: 3 }), { fill: "#eb0400", line: 2, heavy: false });
    ctx.font = `800 11px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText("● LIVE", x1 + 43, y1 + 65);
    Ink.signText(ctx, "sur twitch", x1 + 98, y1 + 65, { size: 12, color: "#ffffff", seed: 95 });
    Ink.signText(ctx, "le rageux le plus", x1 + 62, y1 + 98, { size: 11, color: "#ffe9f4", seed: 96 });
    Ink.signText(ctx, "doux de twitch ♥", x1 + 62, y1 + 116, { size: 11, color: "#ffe9f4", seed: 97 });
    // Petite plaque « une production Immigré ».
    paint(ctx, hand([[x1 + 26, y1 + 126], [x1 + 98, y1 + 125], [x1 + 98, y1 + 150], [x1 + 26, y1 + 151]], { seed: 98, amp: 0.3 }), { fill: "#d6b77c", line: 2, heavy: false });
    Maps.imageContain(ctx, IMG.plaque, x1 + 28, y1 + 127, 68, 23);
    board(ctx, x1 - 10, walk, W + 4, walk, 12, 97, { fill: "#8f8fb8", dark: "rgba(30, 30, 70, .45)", light: "rgba(240, 240, 255, .5)" });
  }

  // L'arbre en fleurs : tronc tordu qu'on grimpe, deux branches, feuillage rose, cœurs, guirlande.
  function tree(ctx) {
    const trunkLine = spline([[952, gy(952) + 30], [946, 520], [934, 450], [944, 380], [962, 300], [958, 240]], 10);
    const BARK = { fill: "#7a4a30", dark: "rgba(50, 20, 5, .5)", light: "rgba(230, 170, 110, .45)", shadow: [9, 0], shine: [6, 0], line: 3.2 };
    paint(ctx, tube(spline([[940, 452], [890, 436], [840, 428], [796, 434]], 10), 22, 10), { ...BARK, shadow: [0, 6], shine: [0, 4] });
    paint(ctx, tube(spline([[948, 392], [1000, 366], [1050, 358], [1100, 364]], 10), 24, 10), { ...BARK, shadow: [0, 6], shine: [0, 4] });
    paint(ctx, tube(trunkLine, 64, 30), { ...BARK, texture: (c) => {
      c.strokeStyle = "rgba(50, 20, 5, .35)";
      c.lineWidth = 2;
      for (let i = 0; i < 9; i += 1) {
        const y = 300 + i * 34;
        c.beginPath();
        c.moveTo(925 + (i % 3) * 8, y);
        c.quadraticCurveTo(948, y + 14, 935 + (i % 2) * 16, y + 30);
        c.stroke();
      }
    } });
    for (const [dx, dy, len] of [[-34, 0, 36], [30, 2, 32], [-16, 6, 22]]) {
      paint(ctx, tube([[952 + dx * 0.3, gy(952) - 6], [952 + dx, gy(952 + dx) + dy - 2], [952 + dx + Math.sign(dx) * len * 0.4, gy(952 + dx) + dy + 6]], 14, 4), { ...BARK, shadow: [0, 3], line: 2.6 });
    }
    // Cœur gravé dans l'écorce.
    heart(ctx, 942, 488, 8);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "rgba(40, 10, 0, .6)";
    ctx.stroke();
    const crown = [[880, 250, 62], [950, 200, 76], [1030, 240, 64], [990, 300, 56], [900, 315, 48], [840, 300, 40], [1060, 300, 40], [930, 150, 50], [1000, 160, 48]];
    paint(ctx, circlesPath(crown), {
      fill: "#ffa6d2", dark: "rgba(200, 50, 130, .45)", light: "rgba(255, 238, 248, .85)", shadow: [12, 14], shine: [8, 8], line: 3.2, union: true,
      texture: (c) => {
        const random = seeded(71);
        for (let i = 0; i < 46; i += 1) {
          const x = 830 + random() * 260;
          const y = 120 + random() * 230;
          c.fillStyle = random() < 0.5 ? "rgba(255, 255, 255, .7)" : "rgba(214, 51, 132, .35)";
          c.beginPath();
          c.ellipse(x, y, 3.2, 2, random() * 3, 0, TAU);
          c.fill();
        }
      },
    });
    for (const [x, y] of [[900, 230], [1000, 270], [960, 180], [1040, 220], [870, 290]]) {
      heart(ctx, x, y, 6.5);
      ctx.fillStyle = "#ff2e7e";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    paint(ctx, tube(spline([[1030, 352], [1066, 350], [1100, 364]], 8), 14, 8), { ...BARK, shadow: [0, 4], line: 2.8 });
    // Fil de la guirlande sous le feuillage (les ampoules sont dessinées dans animate).
    stroke(ctx, GARLAND, { width: 1.6, color: "rgba(40, 20, 40, .8)" });
  }

  // Guirlande lumineuse (comme dans la chambre du live) : une chaînette qui pend sous le feuillage.
  const GARLAND = spline([[836, 318], [880, 340], [924, 336], [960, 316], [1000, 336], [1040, 342], [1078, 318]], 8);
  const GARLAND_BULBS = GARLAND.filter((_, i) => i % 3 === 1);
  // Fond de la mare : vase sombre sous l'eau (l'eau elle-même est dessinée devant les personnages).
  function pondBed(ctx) {
    const bed = land.samples.filter(([x]) => x >= WATER.x1 - 4 && x <= WATER.x2 + 4);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(WATER.x1, WATER.y);
    bed.forEach(([x, y]) => ctx.lineTo(x, Math.max(WATER.y, y)));
    ctx.lineTo(WATER.x2, WATER.y);
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, WATER.y, WATER.bottom, [[0, "#2b7f8f"], [1, "#1c4f63"]]);
    ctx.fill();
    ctx.restore();
    // Cailloux au fond.
    const random = seeded(101);
    for (let i = 0; i < 7; i += 1) {
      const x = WATER.x1 + 40 + random() * (WATER.x2 - WATER.x1 - 80);
      Ink.pebble(ctx, x, gy(x) - 3, 4 + random() * 4, 200 + i);
    }
  }

  function bench(ctx, x1, x2) {
    const y1 = gy(x1) - 30;
    const y2 = gy(x2) - 30;
    for (const x of [x1 + 8, x2 - 8]) post(ctx, x, lerp(y1, y2, (x - x1) / (x2 - x1)) + 4, gy(x) + 4, 7, x);
    post(ctx, x1 + 6, y1 - 26, y1, 6, 3);
    post(ctx, x2 - 6, y2 - 26, y2, 6, 4);
    board(ctx, x1 + 2, y1 - 28, x2 - 2, y2 - 28, 9, 102, { fill: "#2f9e5a", dark: "rgba(0, 60, 20, .45)", light: "rgba(190, 255, 200, .5)" });
    board(ctx, x1 - 4, y1, x2 + 4, y2, 9, 103, { fill: "#2f9e5a", dark: "rgba(0, 60, 20, .45)", light: "rgba(190, 255, 200, .5)" });
  }

  // L'îlot du vote du jour, au-dessus de la mare.
  // ---------- Trésors enterrés, vus en coupe dans la terre ----------

  const HOLLOW = "rgba(70, 35, 12, .3)";
  // Galerie du ver de terre (il s'y promène, voir animate).
  const WORM = spline([[1040, 708], [1070, 694], [1102, 702], [1130, 686], [1152, 664]], 6);
  const WORM_LEN = [0];
  for (let i = 1; i < WORM.length; i += 1) WORM_LEN.push(WORM_LEN[i - 1] + Math.hypot(WORM[i][0] - WORM[i - 1][0], WORM[i][1] - WORM[i - 1][1]));

  function buried(ctx) {
    vinyl(ctx, 126, 676, 25, -0.3);
    microphone(ctx, 404, 676, -0.42);
    cassette(ctx, 984, 676, 0.14);
    ctx.save();
    ctx.translate(1206, 668);
    ctx.rotate(0.5);
    ctx.scale(1, 0.82);
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fillStyle = HOLLOW;
    ctx.fill();
    Art.kafCoin(ctx, 0, 0, 15);
    ctx.restore();
    stroke(ctx, WORM, { width: 15, color: HOLLOW });
  }

  function vinyl(ctx, x, y, r, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(1, 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = HOLLOW;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#1c1722";
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Sillons et reflet.
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, .1)";
    for (let k = r - 4; k > r * 0.45; k -= 3.2) {
      ctx.beginPath();
      ctx.arc(0, 0, k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, -2.5, -1.6);
    ctx.strokeStyle = "rgba(255, 255, 255, .4)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Étiquette Immigré Production.
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = "#120c10";
    ctx.fill();
    if (IMG.ip) {
      ctx.save();
      ctx.clip();
      Maps.imageCover(ctx, IMG.ip, -r * 0.38, -r * 0.38, r * 0.76, r * 0.76, 0.45);
      ctx.restore();
    }
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#ffd23e";
    ctx.stroke();
    ctx.restore();
  }

  function cassette(ctx, x, y, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    Art.roundRect(ctx, -35, -23, 70, 46, 10);
    ctx.fillStyle = HOLLOW;
    ctx.fill();
    paint(ctx, hand([[-29, -17], [29, -18], [30, 17], [-29, 18]], { seed: 131, amp: 0.5, round: 2 }), { fill: "#3b3348", dark: "rgba(0, 0, 0, .35)", light: "rgba(255, 255, 255, .18)", shadow: [3, 3], shine: [2, 2], line: 2.6 });
    Art.roundRect(ctx, -23, -14, 46, 13, 3);
    ctx.fillStyle = "#ffd23e";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `700 8px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("KAFKARAOKÉ", 0, -7.2);
    Art.roundRect(ctx, -17, 1, 34, 11, 5);
    ctx.fillStyle = "#17121f";
    ctx.fill();
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 9, 6.5, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#f1e6d2";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side * 9, 6.5, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    // Bout de bande qui s'échappe.
    ctx.beginPath();
    ctx.moveTo(20, 18);
    ctx.bezierCurveTo(30, 27, 16, 31, 31, 37);
    ctx.strokeStyle = "#5a3a22";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function microphone(ctx, x, y, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(8, 0, 36, 17, 0, 0, Math.PI * 2);
    ctx.fillStyle = HOLLOW;
    ctx.fill();
    paint(ctx, hand([[-2, -5], [34, -4], [36, 4], [-2, 5]], { seed: 141, amp: 0.4 }), { fill: "#2c2733", dark: "rgba(0, 0, 0, .4)", light: "rgba(255, 255, 255, .22)", shadow: [0, 3], shine: [0, 2], line: 2.4 });
    ctx.fillStyle = "#ffd23e";
    ctx.fillRect(1, -4.5, 5, 9);
    paint(ctx, circlesPath([[-12, 0, 13]]), { fill: "#b9bcc8", dark: "rgba(40, 40, 60, .45)", light: "rgba(255, 255, 255, .8)", shadow: [4, 4], shine: [3, 3], line: 2.6 });
    ctx.save();
    ctx.beginPath();
    ctx.arc(-12, 0, 10.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(40, 40, 60, .35)";
    ctx.lineWidth = 1;
    for (let k = -26; k <= 2; k += 4) {
      ctx.beginPath();
      ctx.moveTo(k, -12);
      ctx.lineTo(k + 12, 12);
      ctx.moveTo(k + 12, -12);
      ctx.lineTo(k, 12);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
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
    const segments = 7;
    for (let i = segments - 1; i >= 0; i -= 1) {
      const [x, y] = at(head - dir * i * 3.6);
      const r = i === 0 ? 4.6 : 4.4 - i * 0.28;
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(t * 5 + i) * 0.6, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? "#ff8fa3" : "#ff9fb1";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    const [hx, hy] = at(head);
    const [nx] = at(head + dir * 2);
    ctx.beginPath();
    ctx.arc(hx + Math.sign(nx - hx || dir) * 1.6, hy - 1.4, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  function voteIsland(ctx) {
    Ink.island(ctx, ISLAND_TOP, 92, { seed: 111, vines: 0.9 });
    // Panneaux keur keur / ouin ouin plantés de travers.
    signPost(ctx, 612, 348, "keur", -0.12, "#ff5c8a");
    signPost(ctx, 760, 352, "ouin", 0.1, "#ffd23e");
    // Socle de la pièce.
    paint(ctx, hand([[COIN.x - 28, 320], [COIN.x + 28, 318], [COIN.x + 22, 344], [COIN.x - 22, 346]], { seed: 112, amp: 1 }), { fill: "#c9b49a", dark: "rgba(80, 60, 40, .45)", light: "rgba(255, 245, 225, .6)", shadow: [5, 4], line: 3 });
    paint(ctx, hand([[COIN.x - 6, 302], [COIN.x + 6, 302], [COIN.x + 7, 320], [COIN.x - 7, 320]], { seed: 113, amp: 0.4 }), { fill: "#c9b49a", dark: "rgba(80, 60, 40, .45)", shadow: [3, 0], line: 2.4 });
    const plaque = hand([[COIN.x - 52, 382], [COIN.x + 52, 379], [COIN.x + 50, 404], [COIN.x - 50, 406]], { seed: 115, amp: 0.8 });
    paint(ctx, plaque, { ...WOOD, fill: "#7a4423", shadow: [0, 4], shine: [0, 3], line: 2.6 });
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(COIN.x + side * 44, 392, 2, 0, Math.PI * 2);
      ctx.fillStyle = "#d9c6a0";
      ctx.fill();
    }
    Ink.signText(ctx, "VOTE DU JOUR", COIN.x, 393, { size: 13, color: "#ffe9a8", seed: 114 });
  }

  function signPost(ctx, x, ground, key, tilt, color) {
    ctx.save();
    ctx.translate(x, ground);
    ctx.rotate(tilt);
    post(ctx, 0, -64, 4, 8, x);
    paint(ctx, hand([[-26, -112], [26, -114], [27, -60], [-25, -58]], { seed: x, amp: 1 }), { fill: color, dark: "rgba(0,0,0,.25)", light: "rgba(255,255,255,.5)", shadow: [4, 4], shine: [3, 3], line: 3 });
    ctx.save();
    ctx.beginPath();
    ctx.rect(-21, -108, 42, 44);
    ctx.clip();
    if (IMG[key]) Maps.imageCover(ctx, IMG[key], -21, -108, 42, 44);
    ctx.restore();
    ctx.restore();
  }

  // Tiges des fleurs (la corolle s'ouvre quand quelqu'un passe, voir animate).
  const FLOWERS = [[110, "#ff5c8a"], [244, "#ff9ccf"], [500, "#c77dff"], [884, "#ff4fa3"], [1010, "#ffd23e"], [1090, "#ff9ccf"], [12, "#c77dff"], [1180, "#ff5c8a"]].map(([x, color], i) => ({ x, y: gy(x) - 2, color, h: 22 + (i % 3) * 6, open: 0 }));

  function flowerStems(ctx) {
    for (const flower of FLOWERS) {
      stroke(ctx, [[flower.x, flower.y], [flower.x + 2, flower.y - flower.h * 0.5], [flower.x - 1, flower.y - flower.h]], { width: 4.5, color: INK, inner: "#3f9a3a", innerWidth: 2.2 });
      paint(ctx, [[flower.x, flower.y - 6], [flower.x + 9, flower.y - 14], [flower.x + 2, flower.y - 9]], { fill: "#5fc23a", line: 1.6, heavy: false });
    }
  }


  function paintFront(ctx) {
    // Roseaux au bord de la mare, devant les personnages.
    const random = seeded(121);
    for (const [x0, x1] of [[536, 566], [818, 850]]) {
      for (let x = x0; x < x1; x += 7) {
        const base = Math.min(gy(x), WATER.y + 8) + 6;
        const h = 34 + random() * 30;
        const lean = (random() - 0.5) * 10;
        stroke(ctx, [[x, base], [x + lean * 0.4, base - h * 0.6], [x + lean, base - h]], { width: 4.4, color: INK, inner: "#4fa83a", innerWidth: 2.2 });
        if (random() < 0.35) {
          paint(ctx, hand([[x + lean - 3, base - h - 2], [x + lean + 3, base - h - 2], [x + lean + 3, base - h + 14], [x + lean - 3, base - h + 14]], { amp: 0.3, seed: x, round: 2 }), { fill: "#7a3f1c", dark: "rgba(0,0,0,.3)", shadow: [2, 0], line: 2 });
        }
      }
    }
  }

  // ---------- Ce qui bouge ----------

  const BUTTERFLIES = [{ x: 470, y: 500, color: "#ff5c8a" }, { x: 1000, y: 520, color: "#ff9ccf" }, { x: 180, y: 540, color: "#c77dff" }].map((b) => ({ ...b, home: [b.x, b.y], vx: 0, vy: 0, flee: 0 }));
  const BIRD = Props.perchedBird([CROWN.x, CROWN.base - 70], { flee: [180, -120], back: [-30, 80] });
  let lastT = 0;

  // La grenouille du banc, casquette vissée.
  const FROGS = [WorldFrogs.create({ spots: [[930, gy(930)], [1000, gy(1000)], [1070, gy(1070)]], ground: gy, range: [915, 1110], hat: "cap", lines: ["bienvenue à Kafville", "t'as tapé !présent ?", "le Bon Roi te regarde", "la boîte est au château"] })];

  // Décibelmètre : un fond qui respire, plus fort quand ça saute ou danse autour, et une crise de rage
  // de temps en temps (même moment pour tout le monde : l'horloge est commune).
  const RAGE_EVERY = 47;
  let decibels = 58;
  function decibelTarget(t, crowd) {
    let level = 56 + Math.sin(t * 0.7) * 5 + Math.sin(t * 2.3) * 2;
    for (const person of crowd) {
      const body = person.body;
      if (Math.abs(body.x - (METER.x1 + METER.x2) / 2) > 320) continue;
      level += 4;
      if (body.vy < -250) level += 14;
      if (body.dance) level += 8;
    }
    if (t % RAGE_EVERY < 3.2) level = Math.max(level, 112 + Math.sin(t * 9) * 6);
    return Math.min(level, 130);
  }

  const SEGMENTS = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
  const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  function sevenSeg(ctx, digit, x, y, w, h, on, off) {
    const lit = digit === null ? "" : DIGITS[digit];
    ctx.lineCap = "round";
    ctx.lineWidth = 4.2;
    for (const [name, [ax, ay, bx, by]] of Object.entries(SEGMENTS)) {
      const flat = ay === by;
      ctx.strokeStyle = lit.includes(name) ? on : off;
      ctx.beginPath();
      ctx.moveTo(x + ax * w + (flat ? 3 : 0), y + (ay * h) / 2 + (flat ? 0 : 3));
      ctx.lineTo(x + bx * w - (flat ? 3 : 0), y + (by * h) / 2 - (flat ? 0 : 3));
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  }

  function decibelDisplay(ctx, t, dt, crowd) {
    decibels += (decibelTarget(t, crowd) - decibels) * Math.min(1, dt * 4);
    const value = Math.round(decibels);
    const rage = t % RAGE_EVERY < 3.2;
    const { x1, x2, top } = METER;
    ctx.font = `800 9px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = rage && Math.floor(t * 6) % 2 === 0 ? "#ff3b3b" : "#ff9ccf";
    ctx.fillText(rage ? "RAGE !!!" : "DÉCIBELMÈTRE", (x1 + x2) / 2, top + 14);
    const digits = String(value).padStart(3, " ").split("").map((c) => (c === " " ? null : Number(c)));
    digits.forEach((digit, i) => sevenSeg(ctx, digit, x1 + 16 + i * 30, top + 26, 20, 36, "#ff2a2a", "rgba(255, 42, 42, .1)"));
    ctx.font = `800 13px ${SIGN}`;
    ctx.fillStyle = "#ff2a2a";
    ctx.fillText("dB", x2 - 20, top + 52);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(255, 30, 30, ${0.06 + (value / 130) * 0.08})`;
    ctx.fillRect(x1 + 10, top + 22, 100, 44);
    ctx.restore();
    // Barre de niveau, du vert au rouge.
    const lit = Math.round(((clamp(value, 40, 125) - 40) / 85) * 14);
    for (let i = 0; i < 14; i += 1) {
      ctx.fillStyle = i < lit ? `hsl(${120 - i * 9}, 95%, 55%)` : "rgba(255, 255, 255, .08)";
      ctx.fillRect(x1 + 12 + i * 8.9, top + 74, 6.5, 6);
    }
  }

  // La roue du kaf'rageux : elle tourne doucement, puis toutes les 30 s on la lance (même tirage pour tous).
  const WHEEL_SLOTS = [["OUIN", "#ffd23e"], ["KEUR", "#ff4fa3"], ["PRISON", "#8e69ff"], ["LOVE", "#ff9ccf"], ["KAFWAR", "#62d9ff"], ["CHOUINE", "#ff6a3d"]];
  const SPIN_EVERY = 30;
  const SPIN_TIME = 6;
  const stopAngle = (n) => seeded(n * 7919 + 13)() * TAU;
  function wheelAngle(t) {
    const n = Math.floor(t / SPIN_EVERY);
    const phase = t - n * SPIN_EVERY;
    const from = stopAngle(n - 1);
    const to = stopAngle(n) + 5 * TAU;
    if (phase >= SPIN_TIME) return to + (phase - SPIN_TIME) * 0.04;
    const k = phase / SPIN_TIME;
    return from + (to - from) * (1 - (1 - k) ** 3);
  }

  function wheel(ctx, t) {
    const { x, y, r } = WHEEL;
    const angle = wheelAngle(t);
    const slice = TAU / WHEEL_SLOTS.length;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    WHEEL_SLOTS.forEach(([label, color], i) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, i * slice, (i + 1) * slice);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.save();
      ctx.rotate((i + 0.5) * slice);
      ctx.font = `800 7px ${SIGN}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = INK;
      ctx.fillText(label, r - 4, 0);
      ctx.restore();
    });
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    paint(ctx, circlesPath([[x, y, 6]]), { ...GOLD, line: 2, heavy: false });
    // Le curseur en haut (il tressaute quand les cases défilent).
    const spinning = t % SPIN_EVERY < SPIN_TIME;
    const tick = spinning ? Math.abs(Math.sin((angle * WHEEL_SLOTS.length) / 2)) * 0.35 : 0;
    ctx.save();
    ctx.translate(x, y - r - 4);
    ctx.rotate(tick);
    paint(ctx, [[-7, -8], [7, -8], [0, 8]], { fill: "#ff2e7e", line: 2.2, heavy: false });
    ctx.restore();
  }

  // Bouée Kafky : un cochon rose gonflable qui flotte, s'écrase quand quelqu'un rebondit.
  function pigFloat(ctx, x, y, squash) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + squash * 0.18, 1 - squash * 0.35);
    for (const side of [-1, 1]) paint(ctx, [[side * 20, -6], [side * 32, -24], [side * 33, -2]], { fill: "#ff8ab8", dark: "rgba(170, 40, 100, .4)", line: 2.2, heavy: false });
    ctx.beginPath();
    ctx.ellipse(0, 0, 36, 13, 0, 0, TAU);
    ctx.ellipse(0, -1, 15, 5, 0, 0, TAU, true);
    ctx.fillStyle = "#ffa6c9";
    ctx.fill("evenodd");
    ctx.save();
    ctx.clip("evenodd");
    ctx.fillStyle = "rgba(255,255,255,.45)";
    ctx.beginPath();
    ctx.ellipse(-12, -6, 12, 3, -0.1, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Groin et yeux sur l'avant.
    ctx.beginPath();
    ctx.ellipse(0, 6, 9, 5.5, 0, 0, TAU);
    ctx.fillStyle = "#ff7fb0";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = INK;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 3.2, 6, 1.3, 2.2, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(side * 14, 1, 2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Bouteille à la mer (!bouteille) : elle dérive doucement d'un bord à l'autre, un message dedans.
  function bottle(ctx, t) {
    const x = 770 + Math.sin(t * 0.13) * 40;
    const y = Props.surface(WATER, x, t, 1) + 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5 + Math.sin(t * 1.3) * 0.15);
    paint(ctx, hand([[-14, -5], [6, -6], [12, -3], [20, -3], [20, 3], [12, 3], [6, 6], [-14, 5]], { seed: 151, amp: 0.2, round: 2 }), { fill: "rgba(90, 190, 140, .75)", light: "rgba(255,255,255,.6)", shine: [1, 1], line: 2.2 });
    ctx.fillStyle = "#c98a4a";
    ctx.fillRect(19, -2.5, 5, 5);
    ctx.fillStyle = "#fff6dc";
    ctx.fillRect(-9, -2.5, 13, 5);
    ctx.restore();
  }

  // Les yeux du prisonnier, qui clignent au fond du cachot.
  function prisoner(ctx, t) {
    const blink = t % 4.3 < 0.15;
    const look = Math.sin(t * 0.6) * 4;
    ctx.fillStyle = "#ffe36b";
    for (const dx of [-6, 6]) {
      ctx.beginPath();
      ctx.ellipse(98 + dx + look, 494, 3, blink ? 0.6 : 3, 0, 0, TAU);
      ctx.fill();
    }
  }

  // Fanions des tours (rose à cœur à gauche, Kafky à droite).
  function flags(ctx, t) {
    TOWERS.forEach((tower, i) => {
      const x = tower.x;
      const y = tower.top - 136;
      const wave = (k) => Math.sin(t * 4 + k * 0.9 + i) * k * 0.6;
      const pts = [];
      for (let k = 0; k <= 6; k += 1) pts.push([x + k * 7, y + 2 + wave(k)]);
      for (let k = 6; k >= 0; k -= 1) pts.push([x + k * 7, y + 26 - k * 1.6 + wave(k)]);
      paint(ctx, pts, { fill: i ? "#ffe9f4" : "#ff4fa3", dark: "rgba(120, 10, 60, .35)", line: 2.2, heavy: false });
      if (i && IMG.kafky) ctx.drawImage(IMG.kafky, x + 10, y + 3 + wave(2), 20, 20);
      else {
        heart(ctx, x + 20, y + 13 + wave(3), 5);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
    });
  }

  // Ampoules de la guirlande (de jour, des perles colorées ; la nuit elles brillent, voir light).
  function garland(ctx, t) {
    GARLAND_BULBS.forEach(([x, y], i) => {
      const on = Math.sin(t * 2 + i * 1.7) > -0.6;
      ctx.beginPath();
      ctx.arc(x, y + 4, 3.4, 0, TAU);
      ctx.fillStyle = i % 2 ? (on ? "#ffd1ea" : "#c08aa8") : on ? "#ff6fc4" : "#a8457c";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    });
  }

  // Pepe, planté à côté du tableau : pull bleu au canard, pantalon rouge, paupières lourdes. Il se tourne
  // vers qui passe et lâche une phrase (chacun voit la sienne, rien ne passe par le réseau).
  const PEPE = { x: 350, face: -1, blink: 0, said: -99, line: "", near: false };
  const PEPE_LINES = ["feels good man", "t'as tapé !présent ?", "la roue a dit PRISON", "le Bon Roi dort pas", "ça chouine ici"];
  const PEPE_SCALE = 0.4;

  function pepeUpdate(t, crowd) {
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

  function pepe(ctx, t) {
    const ground = gy(PEPE.x) + 2;
    const breath = Math.sin(t * 2.2) * 0.012;
    const blink = t % 5.1 < 0.14;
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

    // Sa phrase, dans une bulle comme celles des joueurs.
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

  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    pepeUpdate(t, crowd);
    pepe(ctx, t);

    worm(ctx, t);
    flags(ctx, t);
    prisoner(ctx, t);
    decibelDisplay(ctx, t, dt, crowd);
    wheel(ctx, t);
    garland(ctx, t);

    // Quelqu'un sur le trône du Bon Roi : ça scintille.
    if (crowd.some((p) => p.body.sit && p.body.ground === throneSeat)) {
      const k = (t * 1.5) % 1;
      ctx.save();
      ctx.globalAlpha = Math.sin(k * Math.PI);
      sparkle(ctx, THRONE.x - 22 + Math.sin(t * 3) * 6, THRONE.seat - 50 - k * 10, 7);
      sparkle(ctx, THRONE.x + 24, THRONE.seat - 30 - k * 14, 5, "#ffd1ea");
      ctx.restore();
    }

    // Pièce Kafpoints qui tourne sur son socle.
    const turn = Math.cos(t * 1.4);
    ctx.save();
    ctx.translate(COIN.x, COIN.y);
    ctx.scale(Math.max(0.1, Math.abs(turn)), 1);
    Art.kafCoin(ctx, 0, 0, COIN.r);
    ctx.restore();
    const shine = (t * 0.6) % 3;
    if (shine < 0.4) {
      ctx.save();
      ctx.globalAlpha = Math.sin((shine / 0.4) * Math.PI);
      sparkle(ctx, COIN.x + 12, COIN.y - 14, 8);
      ctx.restore();
    }

    // Bouée Kafky : flotte, s'écrase quand quelqu'un rebondit.
    let squash = 0;
    for (const person of crowd) {
      const since = person.body.time - person.body.bounced;
      if (person.body.bounced && since < 0.3 && Math.abs(person.body.x - PIG.x) < 40 && person.body.y < 640) squash = Math.max(squash, Math.sin((since / 0.3) * Math.PI));
    }
    pigFloat(ctx, PIG.x, PIG.y + Math.sin(t * 2) * 1.5, squash);
    bottle(ctx, t);

    // Studio : ampoules et ON AIR, puis l'auvent (il s'enfonce quand on rebondit dessus).
    studioLights(ctx, t, crowd);
    let sag = 0;
    for (const person of crowd) {
      const since = person.body.time - person.body.bounced;
      if (person.body.bounced && since < 0.35 && person.body.x > KIOSK.x1 - 12 && person.body.x < KIOSK.x2 + 10 && person.body.y < KIOSK.awning + 10) {
        sag = Math.max(sag, Math.sin((since / 0.35) * Math.PI) * Math.exp(-since * 3));
      }
    }
    awningStrip(ctx, t, sag);

    // Nénuphars qui ondulent, avec leur fleur rose.
    for (const [x, w] of [[608, 22], [809, 20]]) {
      const y = 638 + Math.sin(t * 1.7 + x) * 1;
      lily(ctx, x, y, w);
      bloom(ctx, x + 4, y - 3, "#ff9ccf", 0.6, t);
    }

    swingSeat(ctx, t);

    for (const flower of FLOWERS) {
      const target = near(crowd, flower.x, flower.y - 10, 70) ? 1 : 0;
      flower.open += (target - flower.open) * Math.min(1, dt * 5);
      bloom(ctx, flower.x - 1, flower.y - flower.h, flower.color, flower.open, t);
    }

    for (const b of BUTTERFLIES) {
      const threat = near(crowd, b.x, b.y, 80);
      if (threat) {
        const dx = b.x - threat.body.x || 1;
        b.vx += Math.sign(dx) * 500 * dt;
        b.vy -= 380 * dt;
        b.flee = 2.5;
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

    // Ampoules roses du panneau du live.
    const { x1, x2, y1, y2 } = BILLBOARD;
    const count = 26;
    for (let i = 0; i < count; i += 1) {
      const per = 2 * (x2 - x1) + 2 * (y2 - y1);
      let d = (i / count) * per;
      let x;
      let y;
      if (d < x2 - x1) { x = x1 + d; y = y1 + 1; }
      else if ((d -= x2 - x1) < y2 - y1) { x = x2 + 1; y = y1 + d; }
      else if ((d -= y2 - y1) < x2 - x1) { x = x2 - d; y = y2 + 1; }
      else { d -= x2 - x1; x = x1 - 1; y = y2 - d; }
      const on = Math.floor(t * 6 + i) % 3 === 0;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, TAU);
      ctx.fillStyle = on ? "#ffd1ea" : "#9a4a78";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  const SWING_HALF = 34;
  function swingSeat(ctx, t) {
    const [ox, oy] = swingOffset(t);
    const tx = SWING.x + ox;
    const ty = SWING.y + SWING.rope + oy;
    for (const side of [-1, 1]) {
      const top = [SWING.x + side * (SWING_HALF - 9), SWING.y - 2];
      const end = [tx + side * (SWING_HALF - 4), ty + 1];
      // Corde légèrement détendue, nouée sous la branche.
      const mid = [(top[0] + end[0]) / 2 + side * 1.5, (top[1] + end[1]) / 2];
      stroke(ctx, spline([top, mid, end], 10), { width: 4.4, color: INK, inner: "#e2c28f", innerWidth: 2.2 });
      ctx.beginPath();
      ctx.arc(top[0], top[1] + 2, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = "#c9a46b";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    // Planche, un peu de travers dans le sens du balancement.
    ctx.save();
    ctx.translate(tx, ty + 4);
    ctx.rotate(-swingAngle(t) * 0.12);
    paint(ctx, hand([[-SWING_HALF, -4], [SWING_HALF, -5], [SWING_HALF + 1, 4], [-SWING_HALF - 1, 5]], { seed: 77, amp: 0.5, step: 12 }), { ...WOOD, shadow: [0, 3], shine: [0, 2], line: 2.6 });
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * (SWING_HALF - 4), 0, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.restore();
  }

  // Auvent rayé rouge et or du studio : la surface sur laquelle on rebondit, avec ses festons.
  function awningStrip(ctx, t, sag) {
    const x1 = KIOSK.x1 - 8;
    const x2 = KIOSK.x2 + 6;
    const topAt = (x) => {
      const u = (x - x1) / (x2 - x1);
      return lerp(KIOSK.awning + 2, KIOSK.awning - 2, u) + Math.sin(u * Math.PI) * sag * 10 + Math.sin(t * 1.6 + u * 3) * 0.6;
    };
    const stripe = 20;
    const thick = 22;
    const n = Math.ceil((x2 - x1) / stripe);
    const outline = [];
    for (let i = 0; i <= n; i += 1) {
      const x = Math.min(x2, x1 + i * stripe);
      outline.push([x, topAt(x)]);
    }
    const bottom = [];
    for (let i = n; i > 0; i -= 1) {
      const xa = Math.min(x2, x1 + i * stripe);
      const xb = x1 + (i - 1) * stripe;
      const mid = (xa + xb) / 2;
      const base = topAt(mid) + thick;
      for (let a = 0; a <= Math.PI; a += Math.PI / 6) bottom.push([mid + Math.cos(a) * (xa - xb) / 2, base + Math.sin(a) * 8]);
    }
    const shape = [...outline, ...bottom];
    paint(ctx, shape, {
      fill: "#ffd1ea", dark: "rgba(160, 40, 100, .35)", light: "rgba(255,255,255,.7)", shadow: [0, 6], shine: [0, 3], line: 3,
      texture: (c) => {
        c.fillStyle = "#d63384";
        for (let i = 0; i < n; i += 2) {
          const xa = x1 + i * stripe;
          c.beginPath();
          c.moveTo(xa, topAt(xa) - 4);
          c.lineTo(xa + stripe, topAt(xa + stripe) - 4);
          c.lineTo(xa + stripe, KIOSK.awning + 60);
          c.lineTo(xa, KIOSK.awning + 60);
          c.closePath();
          c.fill();
        }
      },
    });
  }


  function lily(ctx, x, y, w) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.32, 0, 0.25, Math.PI * 2 - 0.25);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = "#4fb34a";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x - w * 0.2, y - 2, w * 0.5, w * 0.1, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = "rgba(200, 255, 170, .6)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function bloom(ctx, x, y, color, open, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.5 + x) * 0.08);
    const petals = 5;
    const spread = 0.35 + open * 0.65;
    for (let i = 0; i < petals; i += 1) {
      const a = -Math.PI / 2 + (i - (petals - 1) / 2) * 0.62 * spread;
      ctx.save();
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -7 - open * 3, 4 + open * 1.5, 8 + open * 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 3.5 + open * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe36b";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }


  // Devant les personnages : l'eau de la mare (on voit ceux qui nagent à travers), vaguelettes.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    Props.water(ctx, t, dt, crowd, WATER, land.samples, { colors: ["rgba(120, 190, 240, .62)", "rgba(70, 90, 190, .82)"] });
  }

  // ---------- La nuit : les ampoules du Love éclairent Kafville en rose ----------

  // Petit grésillement, comme le néon de l'ampoule : léger frémissement et, de temps en temps, un raté.
  function flicker(t, i) {
    const miss = (t * 0.37 + i * 0.29) % 1 < 0.025 ? 0.45 : 1;
    return (0.9 + 0.1 * Math.sin(t * 19 + i * 2.1)) * miss;
  }

  function pinkGlow(ctx, x, y, r, alpha) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r);
    glow.addColorStop(0, `rgba(255, 110, 210, ${alpha})`);
    glow.addColorStop(0.35, `rgba(255, 70, 180, ${alpha * 0.4})`);
    glow.addColorStop(1, "rgba(255, 60, 170, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function groundPool(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.22);
    pinkGlow(ctx, 0, 0, r, alpha);
    ctx.restore();
  }

  // Peint après le voile de la nuit (donc pas assombri) : lueurs roses en « screen », puis les ampoules
  // elles-mêmes, bien vives. Rien de jour ; tout s'allume au crépuscule.
  function light(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
    if (on < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    LAMPS.forEach((lamp, i) => {
      const top = gy(lamp.x) + 4 - lamp.h;
      const [cx, cy] = loveCenter(lamp.x - 2, top + 2, lamp.s);
      const f = flicker(t, i) * on;
      pinkGlow(ctx, cx, cy, 210, 0.62 * f);
      groundPool(ctx, lamp.x, gy(lamp.x) + 2, 150, 0.7 * f);
    });
    LANTERNS.forEach((lantern, i) => {
      const [cx, cy] = loveCenter(lantern.x, lantern.y + 2, lantern.s);
      pinkGlow(ctx, cx, cy, 90, 0.55 * flicker(t, i + 5) * on);
    });
    groundPool(ctx, GATE.x, gy(GATE.x) + 2, 120, 0.5 * on);
    GARLAND_BULBS.forEach(([x, y], i) => {
      if (Math.sin(t * 2 + i * 1.7) > -0.6) pinkGlow(ctx, x, y + 4, 16, 0.7 * on);
    });
    // Les lettres KAFKALINO s'allument en néon.
    ctx.globalAlpha = on * (0.85 + 0.15 * flicker(t, 9));
    const neon = Ink.sprite(ctx, "kaf-neon", 320, 120, (g) => {
      g.translate(-360, -170);
      pixelLetters(g, { fill: "#ffb8e2", glow: "#ff3fae" });
    });
    ctx.drawImage(neon, 360, 170, 320, 120);
    // Les ampoules elles-mêmes, pas assombries par la nuit.
    ctx.globalCompositeOperation = "source-over";
    LAMPS.forEach((lamp, i) => {
      ctx.globalAlpha = on * flicker(t, i);
      loveBulb(ctx, lamp.x - 2, gy(lamp.x) + 4 - lamp.h + 2, lamp.s);
    });
    LANTERNS.forEach((lantern, i) => {
      ctx.globalAlpha = on * flicker(t, i + 5);
      loveBulb(ctx, lantern.x, lantern.y + 2, lantern.s);
    });
    // L'écran du décibelmètre reste vif dans le noir.
    ctx.globalAlpha = on;
    decibelDisplay(ctx, t, 0, lastCrowd);
    ctx.restore();
  }

  Maps.define({
    id: "kafville",
    name: "Kafville",
    spawn: { x: 260, y: gy(260) },
    surfaces,
    climbs,
    waters: [WATER],
    sky: SKY,
    exits: [
      { side: "left", to: "foret", spawn: { x: 1236, y: 594, d: -1 } },
      { side: "right", to: "plage", spawn: { x: 44, y: 548, d: 1 } },
      { to: "plateau", door: { x: STUDIO_DOOR.x, w: STUDIO_DOOR.w }, spawn: { x: 1176, y: 630, d: -1 } },
      // On arrive dans la Kafboîte en haut de son escalier, devant la porte, et on descend.
      { to: "boite", door: { x: GATE.x, w: GATE.w }, spawn: { x: 132, y: 278, d: -1 } },
    ],
    paintSky,
    animateSky,
    paintBack,
    paintFront,
    animate,
    animateFront,
    animateLight: light,
  });
})();
