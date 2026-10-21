/* Kafville — la carte d'accueil. Une colline au soleil : le studio Immigré Production tout tordu,
   le panneau de la kommu, la mare aux Kafpoints (on y nage, la bouée fait rebondir jusqu'à l'îlot
   du vote du jour), le grand arbre et sa balançoire, le studio TV de QVGDK (↓ pour entrer sur le plateau) et le panneau de Mr SkyJames.
   Chemins pour grimper : sol → balcon → panneau de la kommu → toit du studio ;
   mare → bouée → îlot → pièce ; tronc → branches → balançoire ; auvent du studio → toit → échelle → panneau géant. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { WOOD, post, board, railing, ladder, near, sparkle, butterfly } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, tube, spline, terrain, ledge, stroke, vertical, circlesPath, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const land = terrain([[-40, 598], [40, 596], [130, 588], [220, 568], [310, 552], [390, 552], [460, 568], [520, 600], [566, 650], [620, 698], [700, 712], [780, 696], [830, 644], [880, 612], [950, 598], [1040, 604], [1130, 598], [1210, 584], [1320, 580]]);
  const gy = land.heightAt;

  const WATER = { x1: 534, x2: 842, y: 640, bottom: 760 };

  // Studio : toit en deux pentes (on y marche), balcon à droite.
  const ROOF_LEFT = [[44, 302], [120, 232], [206, 160]];
  const ROOF_RIGHT = [[222, 158], [280, 222], [336, 292]];
  const BALCONY = { x1: 296, x2: 378, y: 446 };
  const HORN = { x: 322, y: 420 };
  const BOARD = { x1: 352, x2: 530, top: 382 };
  const ISLAND_TOP = [[586, 352], [640, 343], [700, 341], [748, 346], [778, 354]];
  const COIN = { x: 688, y: 280, r: 22 };
  const BRANCH_LEFT = [[798, 426], [850, 414], [900, 422], [936, 438]];
  const BRANCH_RIGHT = [[922, 380], [970, 362], [1030, 346], [1094, 352]];
  const SWING = { x: 1062, y: 352, rope: 150 };
  const KIOSK = { x1: 1108, x2: 1266, roof: 398, awning: 472 };
  const BILLBOARD = { x1: 1052, x2: 1270, y1: 82, y2: 236, walk: 256 };

  const swingAngle = (t) => 0.42 * Math.sin(t * 1.9);
  // Décalage de la planche par rapport au repos : un pendule remonte en bout de course.
  const swingOffset = (t) => {
    const a = swingAngle(t);
    return [Math.sin(a) * SWING.rope, -SWING.rope * (1 - Math.cos(a))];
  };

  const surfaces = [
    ...land.surfaces,
    ...ledge(ROOF_LEFT),
    ...ledge(ROOF_RIGHT),
    { x1: 206, x2: 222, y1: 160, y2: 158 },
    { x1: BALCONY.x1, x2: BALCONY.x2, y1: BALCONY.y, y2: BALCONY.y },
    { x1: BOARD.x1, x2: BOARD.x2, y1: BOARD.top, y2: BOARD.top + 6 },
    { x1: 862, x2: 934, y1: gy(870) - 30, y2: gy(926) - 30, seat: true },                 // banc au bord de l'eau
    { x1: 588, x2: 628, y1: 636, y2: 636 },                                               // nénuphars
    { x1: 790, x2: 828, y1: 636, y2: 636 },
    { x1: 666, x2: 718, y1: 630, y2: 630, bounce: 1320 },                                 // bouée trampoline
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
    { x1: 30, x2: 58, y1: 300, y2: gy(44) },                    // échelle du studio
    { x1: 928, x2: 962, y1: 380, y2: gy(945) },                 // tronc du grand arbre
    { x1: 1236, x2: 1260, y1: BILLBOARD.walk, y2: KIOSK.roof - 4 }, // échelle du kiosque au panneau
  ];

  // ---------- Petits outils de cette carte ----------




  // ---------- Ciel ----------

  // Le dégradé, le soleil et la lune suivent l'heure réelle (sky.js) ; ici, juste les montagnes au loin.
  function paintSky(ctx) {
    // Montagnes lointaines, sans contour (profondeur).
    const far = spline([[-40, 470], [80, 400], [190, 430], [300, 360], [420, 410], [560, 380], [700, 420], [820, 350], [960, 400], [1100, 370], [1320, 420]], 12);
    ctx.beginPath();
    far.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(W + 40, H);
    ctx.lineTo(-40, H);
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, 350, 520, [[0, "#9fb6f2"], [1, "#c9d8ff"]]);
    ctx.fill();
    // Neige sur les sommets.
    ctx.fillStyle = "rgba(255,255,255,.75)";
    for (const [px, py] of [[300, 360], [820, 350], [1100, 370]]) {
      ctx.beginPath();
      ctx.moveTo(px - 30, py + 22);
      ctx.quadraticCurveTo(px, py - 6, px + 30, py + 20);
      ctx.lineTo(px + 14, py + 14);
      ctx.lineTo(px, py + 24);
      ctx.lineTo(px - 14, py + 14);
      ctx.closePath();
      ctx.fill();
    }
  }

  const CLOUDS = [
    { x: 120, y: 90, s: 0.9, speed: 6, seed: 3 },
    { x: 520, y: 60, s: 1.15, speed: 4, seed: 8 },
    { x: 860, y: 150, s: 0.7, speed: 9, seed: 13 },
    { x: 300, y: 200, s: 0.55, speed: 11, seed: 21 },
  ];

  function animateSky(ctx, t) {
    for (const cloud of CLOUDS) {
      const x = ((cloud.x + t * cloud.speed) % (W + 320)) - 160;
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed });
    }
    // Montgolfière Immigré Production qui traverse lentement.
    const bx = ((t * 9) % (W + 300)) - 150;
    const by = 150 + Math.sin(t * 0.5) * 14;
    balloon(ctx, bx, by, t);
  }

  function balloon(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 0.7) * 0.04);
    stroke(ctx, [[-14, 30], [-9, 58]], { width: 1.6 });
    stroke(ctx, [[14, 30], [9, 58]], { width: 1.6 });
    paint(ctx, hand([[-11, 56], [11, 56], [9, 72], [-9, 72]], { amp: 0.6, seed: 2 }), { fill: "#a8692f", dark: "rgba(80,30,0,.4)", shadow: [3, 2], line: 2 });
    const envelope = [];
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.25) {
      const r = a > Math.PI ? 32 : 32 + Math.sin(a) * 6;
      envelope.push([Math.cos(a) * 30, Math.sin(a) * r * (a < Math.PI ? 1.05 : 1) - 6]);
    }
    paint(ctx, envelope, {
      fill: "#ff6a3d", dark: "rgba(140, 30, 20, .45)", light: "rgba(255, 220, 160, .55)", shadow: [6, 5], shine: [4, 3], line: 2.4,
      texture: (c) => {
        c.fillStyle = "#ffd23e";
        for (const sx of [-18, 0, 18]) {
          c.beginPath();
          c.ellipse(sx, -6, 4.5, 40, 0, 0, Math.PI * 2);
          c.fill();
        }
      },
    });
    ctx.beginPath();
    ctx.arc(0, -8, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#170f10";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (IMG.ip) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(IMG.ip, -12, -20, 24, 24);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- Décor fixe ----------

  function paintBack(ctx) {
    // Collines du milieu avec leurs arbres et le village au loin.
    Ink.hills(ctx, [[-40, 500], [120, 470], [260, 492], [420, 456], [600, 500], [760, 470], [940, 488], [1120, 452], [1320, 480]], { fill: "#7fd35a", dark: "rgba(40, 120, 40, .35)" });
    const random = seeded(4);
    for (let x = 20; x < W; x += 34 + random() * 40) {
      const y = 486 + Math.sin(x / 90) * 16 - 4;
      Ink.tinyTree(ctx, x, y, 0.8 + random() * 0.5, random() < 0.5 ? "pine" : "round");
    }
    village(ctx);
    Ink.hills(ctx, [[-40, 548], [180, 520], [380, 540], [560, 515], [760, 545], [980, 520], [1180, 540], [1320, 528]], { fill: "#5cbf45", dark: "rgba(30, 100, 30, .35)" });

    tree(ctx);
    studio(ctx);
    kommuBoard(ctx);
    kiosk(ctx);
    billboard(ctx);
    Ink.ground(ctx, land, { seed: 5, vines: 0.35 });
    buried(ctx);
    pondBed(ctx);
    bench(ctx, 862, 934);
    voteIsland(ctx);
    flowerStems(ctx);
  }

  // Petites maisons tordues sur la colline du fond.
  function village(ctx) {
    const houses = [[612, 472, 30, "#ff9f6b"], [648, 466, 24, "#ff6a8e"], [676, 470, 32, "#ffd23e"], [1150, 446, 28, "#8e69ff"], [1184, 452, 22, "#62d9ff"]];
    houses.forEach(([x, y, w, color], i) => {
      const h = w * 0.9;
      paint(ctx, hand([[x, y], [x + w, y - 2], [x + w + 1, y + h], [x - 1, y + h]], { amp: 0.5, seed: i }), { fill: color, dark: "rgba(0,0,0,.18)", shadow: [4, 0], line: 1.8, ink: "rgba(30,20,40,.7)", heavy: false });
      paint(ctx, hand([[x - 5, y + 1], [x + w * 0.45, y - h * 0.75], [x + w + 5, y - 1]], { amp: 0.5, seed: i + 9 }), { fill: "#b8442a", dark: "rgba(0,0,0,.2)", shadow: [3, 0], line: 1.8, ink: "rgba(30,20,40,.7)", heavy: false });
      ctx.fillStyle = "#ffe8a0";
      ctx.fillRect(x + w * 0.35, y + h * 0.35, w * 0.25, h * 0.28);
    });
  }

  // Le studio Immigré Production : bois violet, tuiles orange, médaillon doré.
  function studio(ctx) {
    const WALL = { fill: "#7a4fc0", dark: "rgba(40, 10, 80, .45)", light: "rgba(200, 170, 255, .35)", shadow: [9, 0], shine: [6, 0], line: 3.2 };
    // Rez-de-chaussée (sa base descend sous l'herbe).
    const ground = hand([[76, 446], [292, 440], [298, gy(298) + 26], [70, gy(70) + 26]], { seed: 31, amp: 1.6 });
    paint(ctx, ground, { ...WALL, texture: (c) => Ink.planks(c, 60, 310, 440, 640, { gap: 22, seed: 4, color: "rgba(30, 5, 60, .35)" }) });
    // Étage, plus large et penché.
    const upper = hand([[58, 302], [314, 290], [320, 452], [62, 458]], { seed: 32, amp: 1.8 });
    paint(ctx, upper, { ...WALL, fill: "#8a5ad6", texture: (c) => Ink.planks(c, 40, 330, 290, 460, { gap: 22, seed: 9, color: "rgba(30, 5, 60, .35)" }) });
    // Poutre entre les étages avec l'enseigne peinte.
    board(ctx, 50, 446, 330, 438, 24, 33, { fill: "#ff8a3d", dark: "rgba(140, 50, 0, .45)", light: "rgba(255, 220, 160, .5)" });
    Ink.signText(ctx, "IMMIGRÉ PRODUCTION", 190, 454, { size: 17, color: "#fff3cf", tilt: -0.03, seed: 6 });
    // Toit en écailles, avec un bec tordu au sommet.
    const roof = hand([[30, 312], [206, 150], [222, 146], [348, 300], [330, 306], [50, 318]], { seed: 34, amp: 2, round: 1 });
    paint(ctx, roof, {
      fill: "#ff6a3d", dark: "rgba(150, 40, 20, .5)", light: "rgba(255, 210, 160, .55)", shadow: [8, 8], shine: [5, 5], line: 3.4,
      texture: (c) => Ink.tiles(c, 20, 360, 150, 320, { size: 18, color: "rgba(120, 30, 10, .4)", light: "rgba(255, 220, 180, .45)" }),
    });
    paint(ctx, hand([[204, 150], [212, 112], [236, 96], [226, 120], [222, 150]], { seed: 35, amp: 0.8 }), { fill: "#ff6a3d", dark: "rgba(150, 40, 20, .5)", shadow: [4, 3], line: 3 });
    // Antenne de radio au bout du bec.
    stroke(ctx, [[232, 100], [244, 70]], { width: 4, color: INK, inner: "#c9cfe0", innerWidth: 2 });
    // Cheminée penchée.
    paint(ctx, hand([[272, 214], [298, 210], [304, 252], [276, 250]], { seed: 36, amp: 0.8 }), { fill: "#c0583a", dark: "rgba(80, 20, 10, .45)", shadow: [5, 0], line: 2.8, texture: (c) => Ink.planks(c, 268, 308, 206, 254, { gap: 9, vertical: false, color: "rgba(60, 10, 0, .35)" }) });
    paint(ctx, hand([[266, 204], [306, 199], [308, 212], [267, 216]], { seed: 37, amp: 0.6 }), { fill: "#e07a52", dark: "rgba(80, 20, 10, .4)", shadow: [3, 3], line: 2.8 });
    // Fenêtres.
    Ink.windowPane(ctx, [[92, 330], [148, 327], [150, 386], [94, 389]], { lit: true, frame: "#ff8a3d", seed: 41 });
    Ink.windowPane(ctx, [[236, 322], [292, 318], [294, 378], [238, 381]], { lit: false, frame: "#ff8a3d", seed: 42 });
    Ink.windowPane(ctx, [[206, 482], [262, 478], [264, 534], [208, 537]], { lit: true, frame: "#ff8a3d", seed: 43 });
    // Médaillon doré avec le logo.
    medallion(ctx, 192, 362, 36);
    // Porte ronde du studio.
    const door = hand([[104, gy(104) + 4], [104, 520], [118, 494], [142, 486], [166, 494], [180, 520], [180, gy(180) + 4]], { seed: 44, amp: 0.8, round: 1 });
    paint(ctx, door, { fill: "#4a2a18", dark: "rgba(0,0,0,.4)", light: "rgba(255,200,140,.25)", shadow: [6, 0], shine: [4, 2], line: 3, texture: (c) => Ink.planks(c, 100, 184, 480, 600, { gap: 14, seed: 12, color: "rgba(0,0,0,.35)" }) });
    ctx.beginPath();
    ctx.arc(168, 548, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd23e";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    paint(ctx, hand([[118, 470], [166, 470], [166, 484], [118, 484]], { seed: 45, amp: 0.5 }), { fill: "#ffd23e", dark: "rgba(140,90,0,.4)", shadow: [2, 2], line: 2 });
    ctx.font = `700 9px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText("STUDIO", 142, 477.5);
    // Échelle contre le mur gauche, jusqu'au toit.
    ladder(ctx, 34, 298, 56, gy(44) + 4, 46);
    // Balcon à droite, avec sa rambarde et ses consoles.
    for (const x of [306, 360]) {
      paint(ctx, hand([[x, BALCONY.y + 10], [x + 10, BALCONY.y + 10], [x - 6, BALCONY.y + 46]], { seed: 47 + x, amp: 0.5 }), { ...WOOD, fill: "#8f5428", line: 2.4 });
    }
    board(ctx, BALCONY.x1 - 4, BALCONY.y, BALCONY.x2 + 4, BALCONY.y, 12, 48);
    railing(ctx, BALCONY.x2 - 40, BALCONY.x2 + 2, BALCONY.y, 24, 49);
    // Caisse de l'enceinte du studio sur le balcon (le pavillon en cuivre bat la mesure, voir animate).
    paint(ctx, hand([[HORN.x - 15, HORN.y + 1], [HORN.x + 15, HORN.y], [HORN.x + 16, BALCONY.y], [HORN.x - 16, BALCONY.y]], { seed: 50, amp: 0.6 }), { fill: "#3a2a4f", dark: "rgba(0,0,0,.4)", light: "rgba(255,255,255,.18)", shadow: [4, 0], shine: [3, 0], line: 2.6 });
    ctx.fillStyle = "rgba(255, 210, 62, .8)";
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.arc(HORN.x - 6 + (i % 3) * 6, HORN.y + 8 + Math.floor(i / 3) * 6, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function medallion(ctx, x, y, r) {
    paint(ctx, circlesPath([[x, y, r]]), { fill: "#ffd23e", dark: "rgba(150, 90, 0, .5)", light: "rgba(255, 250, 200, .8)", shadow: [5, 5], shine: [4, 4], line: 3.2 });
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r - 7, 0, Math.PI * 2);
    ctx.fillStyle = "#120c10";
    ctx.fill();
    ctx.clip();
    if (IMG.ip) Maps.imageCover(ctx, IMG.ip, x - r + 7, y - r + 7, (r - 7) * 2, (r - 7) * 2, 0.45);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r - 7, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }


  // Panneau en bois de la kommu, avec les photos punaisées.
  function kommuBoard(ctx) {
    post(ctx, 372, BOARD.top + 20, gy(372) + 10, 14, 61);
    post(ctx, 510, BOARD.top + 24, gy(510) + 10, 14, 62);
    const panel = hand([[BOARD.x1, BOARD.top + 2], [BOARD.x2, BOARD.top + 8], [BOARD.x2 - 4, BOARD.top + 136], [BOARD.x1 + 4, BOARD.top + 130]], { seed: 63, amp: 1.4 });
    paint(ctx, panel, { ...WOOD, fill: "#c98a4a", shadow: [7, 7], shine: [4, 4], line: 3.2, texture: (c) => Ink.planks(c, BOARD.x1, BOARD.x2, BOARD.top, BOARD.top + 140, { gap: 20, vertical: false, seed: 64, color: "rgba(90, 40, 10, .35)" }) });
    board(ctx, BOARD.x1 - 8, BOARD.top, BOARD.x2 + 8, BOARD.top + 6, 10, 65, { fill: "#8f5428", dark: "rgba(60, 25, 5, .45)", light: "rgba(255, 200, 140, .4)" });
    Ink.signText(ctx, "LA KOMMU", 441, BOARD.top + 28, { size: 20, color: "#ffd23e", tilt: 0.03, seed: 66 });
    const photos = [["kafka", 368, 428, -0.06], ["omega", 446, 424, 0.05], ["fafanou", 372, 470, 0.04], ["frc", 450, 468, -0.05]];
    for (const [key, x, y, rot] of photos) photo(ctx, IMG[key], x + 33, y + 18, 66, 40, rot, key);
  }

  function photo(ctx, image, cx, cy, w, h, rot, seed) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    paint(ctx, [[-w / 2 - 4, -h / 2 - 4], [w / 2 + 4, -h / 2 - 4], [w / 2 + 4, h / 2 + 4], [-w / 2 - 4, h / 2 + 4]], { fill: "#fffaf0", dark: "rgba(0,0,0,.15)", shadow: [2, 2], line: 2, heavy: false });
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.clip();
    ctx.fillStyle = "#3b2470";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    if (image) Maps.imageCover(ctx, image, -w / 2, -h / 2, w, h, seed === "kafka" ? 0.1 : 0.22);
    ctx.restore();
    // Punaise.
    ctx.beginPath();
    ctx.arc(0, -h / 2 - 1, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ff5c8a";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  // Le grand arbre : tronc tordu qu'on grimpe, deux branches, feuillage en boules.
  function tree(ctx) {
    const trunkLine = spline([[952, gy(952) + 30], [946, 520], [934, 450], [944, 380], [962, 300], [958, 240]], 10);
    const BARK = { fill: "#8a5530", dark: "rgba(50, 20, 5, .5)", light: "rgba(230, 170, 110, .45)", shadow: [9, 0], shine: [6, 0], line: 3.2 };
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
    // Racines qui débordent sur l'herbe.
    for (const [dx, dy, len] of [[-34, 0, 36], [30, 2, 32], [-16, 6, 22]]) {
      paint(ctx, tube([[952 + dx * 0.3, gy(952) - 6], [952 + dx, gy(952 + dx) + dy - 2], [952 + dx + Math.sign(dx) * len * 0.4, gy(952 + dx) + dy + 6]], 14, 4), { ...BARK, shadow: [0, 3], line: 2.6 });
    }
    // Trou dans le tronc (un écureuil y habite peut-être).
    paint(ctx, circlesPath([[940, 470, 9]]), { fill: "#2a140a", line: 2.6, heavy: false });
    // Feuillage : boules fusionnées, ombre et reflet.
    const crown = [[880, 250, 62], [950, 200, 76], [1030, 240, 64], [990, 300, 56], [900, 315, 48], [840, 300, 40], [1060, 300, 40], [930, 150, 50], [1000, 160, 48]];
    paint(ctx, circlesPath(crown), {
      fill: "#45b33a", dark: "rgba(20, 90, 30, .55)", light: "rgba(170, 240, 110, .7)", shadow: [12, 14], shine: [8, 8], line: 3.2, union: true,
      texture: (c) => {
        const random = seeded(71);
        for (let i = 0; i < 40; i += 1) {
          const x = 830 + random() * 260;
          const y = 120 + random() * 230;
          c.beginPath();
          c.arc(x, y, 6 + random() * 6, Math.PI * 1.1, Math.PI * 1.9);
          c.strokeStyle = "rgba(20, 90, 30, .45)";
          c.lineWidth = 2;
          c.stroke();
        }
      },
    });
    // Quelques pommes Kafpoints.
    for (const [x, y] of [[900, 230], [1000, 270], [960, 180], [1040, 220]]) {
      paint(ctx, circlesPath([[x, y, 7]]), { fill: "#ffd23e", dark: "rgba(160, 90, 0, .5)", shadow: [3, 3], line: 2.2, heavy: false });
    }
    // Branche de la balançoire (au-dessus du feuillage pour qu'on voie où s'accroche la corde).
    paint(ctx, tube(spline([[1030, 352], [1066, 350], [1100, 364]], 8), 14, 8), { ...BARK, shadow: [0, 4], line: 2.8 });
  }

  // Le studio TV de « Qui veut gagner des Kafpoints » : façade violette, marquise lumineuse,
  // auvent rouge et or qui fait rebondir, double porte (↓ pour entrer sur le plateau), toit plat.
  const STUDIO_DOOR = { x: 1187, w: 56 };
  function kiosk(ctx) {
    const { x1, x2, roof, awning } = KIOSK;
    const body = hand([[x1 + 4, roof + 10], [x2 - 6, roof + 6], [x2, gy(x2) + 24], [x1, gy(x1) + 24]], { seed: 81, amp: 1.4 });
    paint(ctx, body, {
      fill: "#4b3596", dark: "rgba(20, 8, 60, .5)", light: "rgba(200, 180, 255, .45)", shadow: [9, 0], shine: [5, 0], line: 3.2,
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
    // Enseigne sur le toit : le logo du jeu.
    // (Décalée à gauche : l'échelle du panneau géant passe à droite.)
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
    // Échelle du toit au panneau géant.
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

  // Panneau géant de Mr SkyJames, sur pilotis, avec sa passerelle.
  function billboard(ctx) {
    const { x1, x2, y1, y2, walk } = BILLBOARD;
    for (const x of [x1 + 30, x2 - 30]) post(ctx, x, y2 - 4, walk + 2, 12, x);
    for (const x of [x1 + 40, x2 - 40]) post(ctx, x, walk, KIOSK.roof - 2, 10, x + 1);
    const frame = hand([[x1, y1 + 4], [x2, y1], [x2 + 2, y2], [x1 - 2, y2 + 4]], { seed: 91, amp: 1.4 });
    paint(ctx, frame, { fill: "#2a2a6e", dark: "rgba(0,0,30,.45)", shadow: [8, 8], line: 3.4 });
    const inner = hand([[x1 + 10, y1 + 12], [x2 - 10, y1 + 9], [x2 - 8, y2 - 9], [x1 + 8, y2 - 6]], { seed: 92, amp: 0.8 });
    ctx.save();
    ctx.clip(Ink.pathOf(inner));
    const glow = ctx.createRadialGradient(x2 - 70, y1 + 90, 10, x2 - 70, y1 + 90, 190);
    glow.addColorStop(0, "#5aa0ff");
    glow.addColorStop(0.6, "#2c4fd6");
    glow.addColorStop(1, "#1a2a8a");
    ctx.fillStyle = glow;
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    ctx.fillStyle = "rgba(255,255,255,.07)";
    for (let i = 0; i < 12; i += 1) {
      ctx.save();
      ctx.translate(x2 - 70, y1 + 90);
      ctx.rotate((i / 12) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(240, -16);
      ctx.lineTo(240, 16);
      ctx.fill();
      ctx.restore();
    }
    Maps.imageContain(ctx, IMG.sky, x2 - 128, y1 + 8, 122, y2 - y1 - 16);
    ctx.restore();
    paint(ctx, inner, { line: 2.6, heavy: false });
    Ink.signText(ctx, "QUI VEUT GAGNER", x1 + 62, y1 + 36, { size: 15, color: "#ffd23e", seed: 93 });
    Ink.signText(ctx, "DES KAFPOINTS ?", x1 + 62, y1 + 58, { size: 15, color: "#ffd23e", seed: 94 });
    Ink.signText(ctx, "avec MR SKYJAMES", x1 + 62, y1 + 92, { size: 12, color: "#ffffff", seed: 95 });
    Ink.signText(ctx, "EN LIGNE !", x1 + 62, y1 + 124, { size: 17, color: "#62d9ff", tilt: -0.06, seed: 96 });
    board(ctx, x1 - 10, walk, W + 4, walk, 12, 97, { fill: "#8f8fb8", dark: "rgba(30, 30, 70, .45)", light: "rgba(240, 240, 255, .5)" });
  }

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
    ctx.fillText("KAF MIX VOL.2", 0, -7.2);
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
  const FLOWERS = [[250, "#ff5c8a"], [420, "#ffd23e"], [476, "#8e69ff"], [880, "#ff6a3d"], [1010, "#62d9ff"], [1090, "#ff5c8a"], [24, "#ffd23e"], [1180, "#8e69ff"]].map(([x, color], i) => ({ x, y: gy(x) - 2, color, h: 22 + (i % 3) * 6, open: 0 }));

  function flowerStems(ctx) {
    for (const flower of FLOWERS) {
      stroke(ctx, [[flower.x, flower.y], [flower.x + 2, flower.y - flower.h * 0.5], [flower.x - 1, flower.y - flower.h]], { width: 4.5, color: INK, inner: "#3f9a3a", innerWidth: 2.2 });
      paint(ctx, [[flower.x, flower.y - 6], [flower.x + 9, flower.y - 14], [flower.x + 2, flower.y - 9]], { fill: "#5fc23a", line: 1.6, heavy: false });
    }
  }

  function paintFront(ctx) {
    // Roseaux au bord de la mare, devant les personnages.
    const random = seeded(121);
    for (const [x0, x1] of [[528, 566], [818, 856]]) {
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

  const BUTTERFLIES = [{ x: 470, y: 500, color: "#ff5c8a" }, { x: 1000, y: 520, color: "#ffd23e" }, { x: 180, y: 520, color: "#62d9ff" }].map((b) => ({ ...b, home: [b.x, b.y], vx: 0, vy: 0, flee: 0 }));
  const BIRD = Props.perchedBird([214, 150], { flee: [180, -120], back: [-30, 80] });
  let lastT = 0;


  // La grenouille du banc, casquette vissée.
  const FROGS = [WorldFrogs.create({ spots: [[930, gy(930)], [1000, gy(1000)], [1070, gy(1070)]], ground: gy, range: [915, 1110], hat: "cap", lines: ["bienvenue à Kafville", "va voir la plage"] })];

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }

    worm(ctx, t);

    // L'enceinte du studio, au repos.
    const horn = Ink.sprite(ctx, "kaf-horn", 64, 72, hornSprite);
    ctx.drawImage(horn, HORN.x - 16, HORN.y - 66, 64, 72);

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

    // Bouée trampoline : flotte, s'écrase quand quelqu'un rebondit.
    let squash = 0;
    for (const person of crowd) {
      const since = person.body.time - person.body.bounced;
      if (person.body.bounced && since < 0.3 && Math.abs(person.body.x - 692) < 40 && person.body.y < 640) squash = Math.max(squash, Math.sin((since / 0.3) * Math.PI));
    }
    buoy(ctx, 692, 633 + Math.sin(t * 2) * 1.5, squash);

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

    // Nénuphars qui ondulent.
    for (const [x, w] of [[608, 22], [809, 20]]) lily(ctx, x, 638 + Math.sin(t * 1.7 + x) * 1, w);

    // Balançoire : deux cordes parallèles et une planche (on s'assoit dessus avec ↓).
    swingSeat(ctx, t);

    // Fleurs : s'ouvrent quand quelqu'un s'approche.
    for (const flower of FLOWERS) {
      const target = near(crowd, flower.x, flower.y - 10, 70) ? 1 : 0;
      flower.open += (target - flower.open) * Math.min(1, dt * 5);
      bloom(ctx, flower.x - 1, flower.y - flower.h, flower.color, flower.open, t);
    }

    // Papillons : voltigent, fuient quand on arrive, reviennent ensuite.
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

    // Oiseau sur le bec du toit : s'envole si quelqu'un monte, revient plus tard.
    BIRD.update(dt, t, crowd);
    BIRD.draw(ctx, t);

    // Ampoules du panneau géant.
    const { x1, x2, y1, y2 } = BILLBOARD;
    const count = 26;
    for (let i = 0; i < count; i += 1) {
      const p = i / count;
      const per = 2 * (x2 - x1) + 2 * (y2 - y1);
      let d = p * per;
      let x;
      let y;
      if (d < x2 - x1) { x = x1 + d; y = y1 + 1; }
      else if ((d -= x2 - x1) < y2 - y1) { x = x2 + 1; y = y1 + d; }
      else if ((d -= y2 - y1) < x2 - x1) { x = x2 - d; y = y2 + 1; }
      else { d -= x2 - x1; x = x1 - 1; y = y2 - d; }
      const on = Math.floor(t * 6 + i) % 3 === 0;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = on ? "#fff6b0" : "#a07a30";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // Pavillon de gramophone en cuivre, base en (16, 66) du sprite, ouverture vers le ciel.
  function hornSprite(g) {
    g.translate(16, 66);
    const line = spline([[0, 0], [1, -14], [5, -27], [12, -38]], 6);
    paint(g, tube(line, 6, 15), { fill: "#e9b64a", dark: "rgba(130, 70, 0, .5)", light: "rgba(255, 245, 190, .8)", shadow: [3, 2], shine: [2, 1], line: 2.4 });
    g.save();
    g.translate(13.1, -39.7);
    g.rotate(-1.0);
    g.beginPath();
    g.ellipse(0, 0, 6, 16, 0, 0, Math.PI * 2);
    const rim = g.createLinearGradient(0, -16, 0, 16);
    rim.addColorStop(0, "#fff0b0");
    rim.addColorStop(1, "#c98a22");
    g.fillStyle = rim;
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.ellipse(1.5, 0.5, 3.4, 11, 0, 0, Math.PI * 2);
    g.fillStyle = "#3a2414";
    g.fill();
    g.restore();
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
      fill: "#ffd23e", dark: "rgba(140, 70, 0, .35)", light: "rgba(255,255,220,.7)", shadow: [0, 6], shine: [0, 3], line: 3,
      texture: (c) => {
        c.fillStyle = "#c8203a";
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

  function buoy(ctx, x, y, squash) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + squash * 0.18, 1 - squash * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(0, -1, 15, 5, 0, 0, Math.PI * 2, true);
    ctx.fillStyle = "#ff5c8a";
    ctx.fill("evenodd");
    ctx.save();
    ctx.clip("evenodd");
    ctx.fillStyle = "#fff";
    for (const a of [0.5, 2.1, 3.7, 5.3]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 40, a, a + 0.5);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,.45)";
    ctx.beginPath();
    ctx.ellipse(-10, -6, 12, 3, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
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
    Props.water(ctx, t, dt, crowd, WATER, land.samples);
  }

  Maps.define({
    id: "kafville",
    name: "Kafville",
    spawn: { x: 230, y: gy(230) },
    surfaces,
    climbs,
    waters: [WATER],
    exits: [
      { side: "left", to: "foret", spawn: { x: 1236, y: 594, d: -1 } },
      { side: "right", to: "plage", spawn: { x: 44, y: 548, d: 1 } },
      { to: "plateau", door: { x: STUDIO_DOOR.x, w: STUDIO_DOOR.w }, spawn: { x: 1176, y: 630, d: -1 } },
    ],
    paintSky,
    animateSky,
    paintBack,
    paintFront,
    animate,
    animateFront,
  });
})();
