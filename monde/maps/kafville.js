/* Kafville — la carte d'accueil, au pays de Kafkalino. Le décor est une illustration
   (assets/monde/kafville/place.webp) dont le ciel est découpé : le vrai ciel de jour et de nuit passe
   derrière, avec ses nuages et la montgolfière Kafky. Tout ce qui bouge ou s'écrit est posé par-dessus :
   les lettres KAFKALINO plantées sur la colline lilas, le décibelmètre (il mesure le bruit qu'on fait
   autour de lui) et, en dessous, la roue du kaf'rageux, qui n'a rien à voir avec lui, les panneaux
   keur keur / ouin ouin de l'îlot du vote du jour et sa pièce qui tourne, la
   bouteille à la mer, la balançoire sous l'arbre en fleurs, la façade de la Kafboîte (enseigne au néon,
   « ♥ !love », affiche de la fête), le panneau du live, les ampoules du Love pendues aux lampadaires,
   Pepe, la grenouille, l'oiseau sur la couronne et le ver de terre.
   La nuit, ce sont les vraies vitres de l'image qui s'allument (découpées par couleur), plus les néons,
   les ampoules et les écrans : des lumières nettes, pas de brouillard.
   Portes : la grande porte du château mène à l'Appartakaf (l'appartement de Kafkalino), celle du
   bâtiment de droite à la Kafboîte (↓ devant).
   Chemins : échelle → remparts → trône / haut du donjon ; sol → décibelmètre → îlot → socle → pièce ;
   mare → bouée Kafky → îlot ; tronc → branches → passerelle du panneau ; auvent de la Kafboîte → toit → échelle.
   Le pommier poussera sur la butte de terre retournée, entre le tableau et le décibelmètre. */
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

  // Le sol : le pied du château, la pente vers la mare, le fond de la mare, la remontée vers l'arbre et le studio.
  const GROUND = [[-50, 532], [0, 532], [60, 533], [110, 534], [150, 545], [180, 554], [220, 562], [260, 572], [300, 583], [350, 596], [400, 618], [450, 632], [500, 645], [550, 657], [600, 670], [630, 683], [660, 694], [675, 702], [690, 728], [705, 738], [740, 748], [760, 758], [775, 785], [790, 812], [810, 838], [840, 858], [900, 868], [960, 868], [1010, 860], [1045, 836], [1062, 802], [1078, 772], [1090, 758], [1120, 742], [1150, 728], [1200, 712], [1250, 702], [1300, 692], [1350, 678], [1400, 668], [1450, 667], [1520, 667], [1580, 668], [1620, 660], [1672, 652], [1720, 652]];
  const land = terrain(GROUND.map(([x, y]) => [P(x), P(y)]));
  const gy = land.heightAt;

  const WATER = { x1: P(778), x2: P(1068), y: P(775), bottom: P(880) };
  const THRONE = { x1: 205, x2: 250, y: 344, back: [222, 325] };
  const GATE = { x: 215, w: 80, y: 560 };
  const METER = { x1: 607, x2: 768, top: 504 };
  const SCREEN = { x1: 622, x2: 757, y1: 515, y2: 578 };
  const WHEEL = { x: 683, y: 643, r: 39.5 };
  const COIN = { x: 883, y: 376, r: 24 };
  const PIG = { x1: 925, x2: 1018, y: 773, cx: 970, cy: 790 };
  // La Kafboîte : sa porte, l'enseigne sur le bandeau crème, le néon « ♥ !love » sur la lucarne du
  // milieu, les deux hublots de la porte et le panneau à gauche où l'on colle l'affiche de la fête.
  const CLUB_DOOR = { x: 1527, w: 76, y: 665 };
  const MARQUEE = { x1: 1452, x2: 1615, y1: 538, y2: 558 };
  const LOVE_SIGN = [1522, 512];
  const PORTHOLES = [[1507, 609], [1542, 609]];
  const POSTER = [[1445, 612], [1477, 611], [1478, 652], [1446, 653]];
  // Écran du panneau du live (coins relevés sur l'image) et la ligne de ses ampoules, sur le cadre.
  const BILLBOARD = [[1421, 169], [1617, 157], [1617, 267], [1422, 281]];
  // Crochets sous les volutes des deux lampadaires de la mare : on y pend les ampoules du Love.
  const HOOKS = [[731, 654], [1072, 634]];

  const SWING = { x: P(1162), y: P(508), rope: P(165) };
  const swingAngle = (t) => 0.3 * Math.sin(t * 1.9);
  // Décalage de la planche par rapport au repos : un pendule remonte en bout de course.
  const swingOffset = (t) => {
    const a = swingAngle(t);
    return [Math.sin(a) * SWING.rope, -SWING.rope * (1 - Math.cos(a))];
  };
  const SWING_HALF = 28;

  const throneSeat = span(THRONE.x1, THRONE.x2, THRONE.y, { seat: true });
  const surfaces = [
    ...land.surfaces,
    span(-30, 428, 354),                                   // chemin de ronde
    span(140, 322, 240),                                   // haut du donjon
    throneSeat,                                            // le trône du Bon Roi
    span(METER.x1, METER.x2, METER.top),                   // sur le décibelmètre
    span(738, 1022, 436),                                  // l'îlot du vote du jour
    span(848, 918, 402),                                   // le socle de la pièce
    span(COIN.x - 15, COIN.x + 15, COIN.y - COIN.r),       // sur la pièce
    span(822, 856, 774),                                   // nénuphar
    // Bouée Kafky trampoline. Le ponton, juste derrière elle sur l'image, reste un décor : il
    // rattraperait ceux qui retombent avant la bouée.
    span(PIG.x1, PIG.x2, PIG.y, { bounce: 1320 }),
    span(1065, 1295, 490),                                 // branche basse
    span(1300, 1445, 405),                                 // branche haute
    { x1: SWING.x - SWING_HALF, x2: SWING.x + SWING_HALF, y1: SWING.y + SWING.rope, y2: SWING.y + SWING.rope, seat: true, move: swingOffset },
    span(1430, 1612, 559, { bounce: 980 }),                // auvent de la Kafboîte
    span(1445, 1652, 481),                                 // toit de la Kafboîte
    span(1360, 1720, 331),                                 // passerelle du panneau
  ];

  const climbs = [
    { x1: P(38), x2: P(82), y1: P(352), y2: P(535) },      // échelle du château
    { x1: P(1245), x2: P(1300), y1: P(488), y2: P(700) },  // tronc de l'arbre en fleurs
    { x1: P(1612), x2: P(1650), y1: P(329), y2: P(657) },  // échelle de la Kafboîte au panneau
  ];

  // ---------- Petits outils ----------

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
  const BILLBOARD_BULBS = around([[1411, 160], [1624, 145], [1626, 273], [1412, 285]], 28);
  const MARQUEE_BULBS = around([[MARQUEE.x1, MARQUEE.y1], [MARQUEE.x2, MARQUEE.y1], [MARQUEE.x2, MARQUEE.y2], [MARQUEE.x1, MARQUEE.y2]], 30);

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
  const PX = 4.2;
  // Crête de la colline lilas (relevée sur l'image) : les lettres suivent la pente, juste en dessous.
  const RIDGE = [[760, 605], [800, 585], [830, 574], [860, 565], [890, 561], [920, 559], [950, 561], [980, 567], [1010, 576], [1040, 587], [1070, 595]];
  const ridgeAt = (x) => {
    for (let i = 1; i < RIDGE.length; i += 1) if (RIDGE[i][0] >= x) return lerp(RIDGE[i - 1][1], RIDGE[i][1], (x - RIDGE[i - 1][0]) / (RIDGE[i][0] - RIDGE[i - 1][0]));
    return RIDGE[RIDGE.length - 1][1];
  };
  const LETTERS = [..."KAFKALINO"].map((char, i) => {
    const x = 796 + i * 27;
    return { char, x, base: ridgeAt(x + 10.5) + 40 + [0, 1, -1, 1, 0, 1, -1, 1, 0][i], tilt: [-0.04, 0.03, -0.02, 0.05, -0.03, 0.02, 0.04, -0.03, 0.02][i] };
  });
  // La zone de l'image où sont les lettres.
  const HILL = { x: 780, y: 550, w: 280, h: 100 };

  function pixelLetters(c, { fill, edge, shine, posts }) {
    for (const letter of LETTERS) {
      const rows = GLYPHS[letter.char];
      c.save();
      c.translate(letter.x + 10.5, letter.base);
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
      c.translate(-10.5, -rows.length * PX);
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
  const CASTLE_WINDOWS = [[58, 279, 18, 27], [376, 304, 18, 31], [342, 452, 21, 38]];
  const ARCH = [172, 450, 84, 110];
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

  // ---------- Décor fixe : l'illustration, puis ce qu'on écrit dessus ----------

  function paintBack(ctx) {
    const image = place();
    if (!image) {
      fallback(ctx);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    if (!hillLetters) hillLetters = buildLetters(image);
    if (!glass) glass = buildGlass(image);
    onImage(ctx, (c) => {
      c.drawImage(hillLetters.day, HILL.x, HILL.y, HILL.w, HILL.h);
      castleSigns(c);
      chalkboard(c);
      voteSigns(c);
      clubFront(c);
      billboard(c);
      buried(c);
    });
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

  // Le château du Bon Roi : la bannière du donjon, son portrait sur le trône, la plaque de l'Appartakaf
  // au-dessus de la grande porte, celle du cachot.
  function castleSigns(c) {
    Ink.signText(c, "CHÂTEAU DU BON ROI", 225, 288, { size: 14, color: "#ffe9f4", seed: 45 });
    const [tx, ty] = THRONE.back;
    c.save();
    c.beginPath();
    c.arc(tx, ty, 10, 0, TAU);
    c.fillStyle = "#ffe9f4";
    c.fill();
    c.clip();
    if (IMG.bonroi) Maps.imageCover(c, IMG.bonroi, tx - 10, ty - 10, 20, 20);
    c.restore();
    c.beginPath();
    c.arc(tx, ty, 10, 0, TAU);
    c.lineWidth = 2.4;
    c.strokeStyle = "#ffd23e";
    c.stroke();
    gateSign(c, false);
    paint(c, hand([[86, 508], [134, 507], [134, 522], [86, 523]], { seed: 65, amp: 0.3 }), { fill: "#e9e4f0", dark: "rgba(0,0,0,.2)", line: 2, heavy: false });
    centered(c, `800 11px ${SIGN}`, "#d8263a");
    c.lineWidth = 3;
    c.strokeStyle = "#fff";
    c.strokeText("!PRISON", 110, 515.5);
    c.fillText("!PRISON", 110, 515.5);
  }

  // Plaque dorée au-dessus de l'arche : l'appartement de Kafkalino. La nuit, la lueur de l'arche
  // l'éclaire par en dessous (voir light).
  function gateSign(c, night) {
    if (!night) paint(c, hand([[170, 392], [260, 390], [260, 413], [170, 415]], { seed: 63, amp: 0.4, round: 3 }), { fill: "#3a1838", dark: "rgba(0,0,0,.4)", light: "rgba(255, 210, 120, .25)", shadow: [3, 3], line: 2.6 });
    Ink.signText(c, "APPARTAKAF", GATE.x, 402.5, { size: 14, color: night ? "#ffe6a0" : "#ffd23e", seed: 63 });
  }

  // Le tableau de l'école : « si tu es là, tape !présent ».
  function chalkboard(c) {
    c.save();
    c.translate(333, 540);
    c.rotate(0.114);
    centered(c, `700 10px ${SIGN}`, "rgba(255, 255, 255, .88)");
    c.fillText("si tu es là", 0, -17);
    c.fillText("tape →", 0, -4);
    centered(c, `800 13px ${SIGN}`, "#ffd1ea");
    c.fillText("!présent", 0, 12);
    c.restore();
  }

  // L'îlot du vote du jour : keur keur et ouin ouin sur les deux panneaux, la plaque sur le flanc.
  const SIGNS = [
    { key: "keur", x: 794, y: 364, w: 76, h: 38, tilt: -0.158 },
    { key: "ouin", x: 996, y: 366, w: 66, h: 32, tilt: 0.21 },
  ];
  function voteSigns(c) {
    for (const sign of SIGNS) {
      if (!IMG[sign.key]) continue;
      c.save();
      c.translate(sign.x, sign.y);
      c.rotate(sign.tilt);
      Maps.imageContain(c, IMG[sign.key], -sign.w / 2, -sign.h / 2 + 1, sign.w, sign.h - 2);
      c.restore();
    }
    paint(c, hand([[826, 466], [934, 463], [933, 489], [827, 492]], { seed: 115, amp: 0.8 }), { ...WOOD, fill: "#7a4423", shadow: [0, 4], shine: [0, 3], line: 2.6 });
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(880 + side * 46, 477, 2, 0, TAU);
      c.fillStyle = "#d9c6a0";
      c.fill();
    }
    Ink.signText(c, "VOTE DU JOUR", 880, 477, { size: 14, color: "#ffe9a8", seed: 114 });
  }

  // La Kafboîte : le bandeau devient une enseigne au néon (tubes éteints le jour, allumés la nuit, voir
  // clubLights et light) et l'affiche de la fête est collée à gauche de la porte.
  function clubFront(c) {
    const { x1, x2, y1, y2 } = MARQUEE;
    paint(c, hand([[x1, y1], [x2, y1 - 1], [x2, y2], [x1, y2 + 1]], { seed: 84, amp: 0.5, round: 2 }), { fill: "#24112e", dark: "rgba(0,0,0,.4)", light: "rgba(255, 120, 210, .22)", shadow: [3, 3], line: 2.6 });
    clubName(c, false);
    paint(c, hand(POSTER, { seed: 90, amp: 0.5 }), { fill: "#ff5fb4", dark: "rgba(120, 0, 70, .45)", light: "rgba(255, 220, 240, .4)", shadow: [2, 2], line: 2.2 });
    if (IMG.fete) Maps.imageContain(c, IMG.fete, 1447, 613, 30, 31);
    centered(c, `800 6.5px ${SIGN}`, "#fff3fa");
    c.fillText("CE SOIR", 1461.5, 648);
  }

  // « KAFBOÎTE » en tubes de néon : rose pâle et éteint le jour, blanc rosé et brillant la nuit.
  function clubName(c, lit) {
    const { x1, x2, y1, y2 } = MARQUEE;
    centered(c, `800 15px ${SIGN}`, lit ? "#ffe2f3" : "#ff8fcf");
    if (lit) {
      c.shadowColor = "#ff2fa8";
      c.shadowBlur = 7;
    }
    c.fillText("KAFBOÎTE", (x1 + x2) / 2, (y1 + y2) / 2 + 1);
    c.shadowBlur = 0;
  }

  // Le panneau du live : juste Kafkalino, bras ouverts, en grand sur fond violet Twitch.
  function billboard(c) {
    c.save();
    c.clip(Ink.pathOf(BILLBOARD));
    const [ox, oy] = BILLBOARD[0];
    c.translate(ox, oy);
    c.rotate(-0.061);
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

  // ---------- Trésors enterrés, vus en coupe dans la terre ----------

  const HOLLOW = "rgba(70, 35, 12, .3)";
  // Galerie du ver de terre (il s'y promène, voir worm).
  const WORM_PATH = spline([[1340, 905], [1380, 893], [1420, 900], [1460, 885], [1490, 872]], 6);
  const WORM = WORM_PATH.map(([x, y]) => [P(x), P(y)]);
  const WORM_LEN = [0];
  for (let i = 1; i < WORM.length; i += 1) WORM_LEN.push(WORM_LEN[i - 1] + Math.hypot(WORM[i][0] - WORM[i - 1][0], WORM[i][1] - WORM[i - 1][1]));

  function buried(c) {
    // L'étiquette Immigré Production sur le vinyle, et une vraie pièce Kafpoints.
    c.save();
    c.beginPath();
    c.arc(211, 842, 12, 0, TAU);
    c.fillStyle = "#120c10";
    c.fill();
    if (IMG.ip) {
      c.save();
      c.clip();
      Maps.imageCover(c, IMG.ip, 199, 830, 24, 24, 0.45);
      c.restore();
    }
    c.lineWidth = 2;
    c.strokeStyle = "#ffd23e";
    c.stroke();
    c.restore();
    Art.kafCoin(c, 1574, 848, 22);
    stroke(c, WORM_PATH, { width: 18, color: HOLLOW });
  }

  // ---------- Ce qui bouge ----------

  const BUTTERFLIES = [{ x: P(470), y: P(560), color: "#ff5c8a" }, { x: P(1130), y: P(640), color: "#ff9ccf" }, { x: P(290), y: P(500), color: "#c77dff" }].map((b) => ({ ...b, home: [b.x, b.y], vx: 0, vy: 0, flee: 0 }));
  // L'oiseau sur la boule du haut de la couronne.
  const BIRD = Props.perchedBird([P(230), P(143)], { flee: [180, -120], back: [-30, 80] });

  // La grenouille, casquette vissée, entre la mare et l'arbre.
  const FROGS = [WorldFrogs.create({ spots: [1100, 1150, 1210].map((x) => [P(x), gy(P(x))]), ground: gy, range: [P(1085), P(1235)], hat: "cap", lines: ["bienvenue à Kafville", "t'as tapé !présent ?", "le Bon Roi te regarde", "la Kafboîte, c'est à droite"] })];

  // Le décibelmètre mesure le bruit qu'on fait autour de lui (il n'a rien à voir avec la roue du
  // kaf'rageux, en dessous) : un fond calme qui respire, puis chacun ajoute son bruit, d'autant plus
  // qu'il est près. Passer, courir, sauter, retomber, danser, plonger, parler (ÉCRIRE EN MAJUSCULES
  // crie bien plus fort, les « ! » en rajoutent), un smiley, un son de la soundboard. Bulles, sons et
  // gestes sont partagés : tout le monde voit à peu près le même chiffre.
  const METER_X = P((METER.x1 + METER.x2) / 2);
  const HEARING = 460;
  let decibels = 40;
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

  function decibelDisplay(c, t) {
    const value = Math.round(decibels);
    const loud = value >= 100;
    const { x1, x2, y1 } = SCREEN;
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
    const spinning = t % SPIN_EVERY < SPIN_TIME;
    const tick = spinning ? Math.abs(Math.sin((angle * WHEEL_SLOTS.length) / 2)) * 0.16 : 0;
    c.save();
    c.translate(x, 582);
    c.rotate(tick);
    paint(c, [[-13.5, 0], [13.5, 0], [0, 27]], { fill: "#ff3d93", dark: "rgba(140, 10, 70, .45)", light: "rgba(255, 220, 240, .6)", line: 2.4, heavy: false });
    c.restore();
  }

  // Les ampoules du Love : culot en laiton, filament en cœur ; elles se balancent un peu au bout du crochet.
  const bulbAngle = (t, i) => Math.sin(t * 1.3 + i * 2) * 0.08;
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
    heart(c, 0, 28, 6);
    c.strokeStyle = lit ? "#fff6fc" : "#ff4fb4";
    c.lineWidth = lit ? 2.2 : 1.8;
    if (lit) {
      c.shadowColor = "#ffffff";
      c.shadowBlur = 5;
    }
    c.stroke();
    c.shadowBlur = 0;
    c.beginPath();
    c.ellipse(-5, 21, 2.6, 4.4, 0.5, 0, TAU);
    c.fillStyle = lit ? "rgba(255, 255, 255, .55)" : "rgba(255, 255, 255, .7)";
    c.fill();
    c.restore();
  }

  // Deux lanternes de fer de part et d'autre de l'arche de l'Appartakaf : éteintes le jour, une vraie
  // flamme la nuit.
  const LANTERNS = [[154, 428], [278, 428]];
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
      const f = flame(t, i);
      c.save();
      c.translate(0, 3);
      c.scale(f, 1.1 * f + 0.1 * Math.sin(t * 17 + i));
      c.beginPath();
      c.moveTo(0, -6.5);
      c.quadraticCurveTo(3, -2, 0, 0);
      c.quadraticCurveTo(-3, -2, 0, -6.5);
      c.fillStyle = "#fff8d0";
      c.shadowColor = "#ffa630";
      c.shadowBlur = 6;
      c.fill();
      c.restore();
    }
    // Les montants, devant la flamme, et le pied.
    stroke(c, [[0, -6], [0, 2]], { width: 1.2, color: INK });
    paint(c, [[-7.5, 9], [7.5, 9], [4, 13], [-4, 13]], { fill: iron, line: 1.6, heavy: false });
    c.restore();
  }

  // Une guirlande d'ampoules en festons sous les créneaux du château : pastel le jour, la nuit elles
  // s'allument (or et rose) et scintillent chacune à son rythme.
  const GARLAND_HOOKS = [8, 72, 136, 200, 264, 328, 392, 420].map((x) => [x, x < 330 ? 364 : 366]);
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

  // Les yeux du prisonnier, qui clignent au fond du cachot.
  function prisoner(c, t) {
    const blink = t % 4.3 < 0.15;
    const look = Math.sin(t * 0.6) * 4;
    c.fillStyle = "#ffe36b";
    for (const dx of [-7, 7]) {
      c.beginPath();
      c.ellipse(108 + dx + look, 482, 3.4, blink ? 0.7 : 3.4, 0, 0, TAU);
      c.fill();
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

  // Le néon « ♥ !love » sur la lucarne du milieu, allumé jour et nuit : un cadre en tube rose, le mot,
  // et le cœur qui bat (boum-boum). Plus vif la nuit.
  function loveSign(c, t, night) {
    const [ox, oy] = LOVE_SIGN;
    if (!night) paint(c, hand([[ox - 34, oy - 12], [ox + 34, oy - 13], [ox + 34, oy + 12], [ox - 34, oy + 13]], { seed: 91, amp: 0.3, round: 4 }), { fill: "#1d0d26", dark: "rgba(0,0,0,.4)", shadow: [2, 2], line: 2.4, heavy: false });
    const phase = t % 1.1;
    const beat = phase < 0.12 || (phase > 0.22 && phase < 0.34);
    c.save();
    c.shadowColor = "#ff2fa8";
    c.shadowBlur = night ? 9 : 5;
    Art.roundRect(c, ox - 30, oy - 9, 60, 18, 6);
    c.lineWidth = 1.6;
    c.strokeStyle = night ? "#ffc6e8" : "#ff6fc4";
    c.stroke();
    heart(c, ox - 18, oy + 0.5, beat ? 5.6 : 4.6);
    c.fillStyle = night ? (beat ? "#ffffff" : "#ffc6e8") : beat ? "#ffb8e0" : "#ff4fb0";
    c.fill();
    centered(c, `800 14px ${SIGN}`, night ? "#fff0fa" : "#ffd0ec");
    c.fillText("!love", ox + 7, oy + 1.5);
    c.restore();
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

  // Bouteille à la mer (!bouteille) : elle dérive doucement à gauche de la bouée, un message dedans.
  function bottle(ctx, t) {
    const x = P(850) + Math.sin(t * 0.13) * 30;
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
    for (let i = 6; i >= 0; i -= 1) {
      const [x, y] = at(head - dir * i * 3.6);
      const r = i === 0 ? 4.6 : 4.4 - i * 0.28;
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(t * 5 + i) * 0.6, r, 0, TAU);
      ctx.fillStyle = i % 2 ? "#ff8fa3" : "#ff9fb1";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    const [hx, hy] = at(head);
    const [nx] = at(head + dir * 2);
    ctx.beginPath();
    ctx.arc(hx + Math.sign(nx - hx || dir) * 1.6, hy - 1.4, 1.2, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  // La balançoire sous la branche basse.
  function swingSeat(ctx, t) {
    const [ox, oy] = swingOffset(t);
    const tx = SWING.x + ox;
    const ty = SWING.y + SWING.rope + oy;
    for (const side of [-1, 1]) {
      const top = [SWING.x + side * (SWING_HALF - 8), SWING.y - 2];
      const end = [tx + side * (SWING_HALF - 4), ty + 1];
      // Corde légèrement détendue, nouée sous la branche.
      const mid = [(top[0] + end[0]) / 2 + side * 1.5, (top[1] + end[1]) / 2];
      stroke(ctx, spline([top, mid, end], 10), { width: 4.4, color: INK, inner: "#e2c28f", innerWidth: 2.2 });
      ctx.beginPath();
      ctx.arc(top[0], top[1] + 2, 3.4, 0, TAU);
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
      ctx.arc(side * (SWING_HALF - 4), 0, 2.2, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.restore();
  }

  // Pepe, planté entre le tableau et la butte du pommier : pull bleu au canard, pantalon rouge, paupières
  // lourdes. Il se tourne vers qui passe et lâche une phrase (chacun voit la sienne, rien ne passe par le réseau).
  const PEPE = { x: P(400), face: -1, said: -99, line: "", near: false };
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

  let lastT = 0;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;

    onImage(ctx, (c) => {
      prisoner(c, t);
      garland(c, t, false);
      LANTERNS.forEach((spot, i) => lantern(c, spot, t, i, false));
      decibelUpdate(t, dt, crowd);
      decibelDisplay(c, t);
      wheel(c, t);
      HOOKS.forEach((hook, i) => loveBulb(c, hook, t, i, false));

      // Quelqu'un sur le trône du Bon Roi : ça scintille.
      if (crowd.some((p) => p.body.sit && p.body.ground === throneSeat)) {
        const k = (t * 1.5) % 1;
        c.save();
        c.globalAlpha = Math.sin(k * Math.PI);
        sparkle(c, THRONE.back[0] - 28 + Math.sin(t * 3) * 6, THRONE.y - 52 - k * 12, 9);
        sparkle(c, THRONE.back[0] + 30, THRONE.y - 28 - k * 16, 6, "#ffd1ea");
        c.restore();
      }

      // Pièce Kafpoints qui tourne sur son socle.
      const turn = Math.cos(t * 1.4);
      c.save();
      c.translate(COIN.x, COIN.y);
      c.scale(Math.max(0.1, Math.abs(turn)), 1);
      Art.kafCoin(c, 0, 0, COIN.r);
      c.restore();
      const shine = (t * 0.6) % 3;
      if (shine < 0.4) {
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
    bottle(ctx, t);
    swingSeat(ctx, t);

    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    pepeUpdate(t, crowd);
    pepe(ctx, t);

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
  }

  // Devant les personnages : la mare de l'image est vue un peu de haut (cochon et nénuphars en
  // perspective), donc pas de nappe d'eau dessinée en travers. Qui nage passe sous l'eau : on recopie
  // l'eau de l'image par-dessus ses jambes, un peu transparente. Props.water ne fait que les ronds et
  // les éclaboussures.
  const POND = [[WATER.x1, WATER.y], ...land.samples.filter(([x]) => x > WATER.x1 && x < WATER.x2).map(([x, y]) => [x, Math.max(WATER.y, y)]), [WATER.x2, WATER.y]];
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
        ctx.globalAlpha = 0.8;
        const s = pixels(image) / K;
        ctx.drawImage(image, left * s, WATER.y * s, 72 * s, h * s, left, WATER.y, 72, h);
        ctx.restore();
      }
    }
    Props.water(ctx, t, dt, crowd, WATER, land.samples, { colors: [CLEAR, CLEAR], line: CLEAR, glints: 0 });
  }

  // ---------- La nuit : Kafville éclairée ----------

  // Petit grésillement, comme le néon de l'ampoule : léger frémissement et, de temps en temps, un raté.
  function flicker(t, i) {
    const miss = (t * 0.37 + i * 0.29) % 1 < 0.025 ? 0.45 : 1;
    return (0.9 + 0.1 * Math.sin(t * 19 + i * 2.1)) * miss;
  }
  // Une flamme : ça danse plus vite et plus doucement qu'un néon.
  const flame = (t, i) => 0.85 + 0.1 * Math.sin(t * 11 + i * 3) + 0.05 * Math.sin(t * 23 + i);

  function glow(c, x, y, r, alpha, [red, green, blue]) {
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${alpha})`);
    g.addColorStop(0.35, `rgba(${red}, ${green}, ${blue}, ${alpha * 0.4})`);
    g.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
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
    [55, 575, 250, WARM_LIGHT, 0.3, 1.6],
    [215, 590, 230, WARM_LIGHT, 0.34, 1.5],
    [385, 575, 250, WARM_LIGHT, 0.3, 1.6],
    [232, 195, 115, GOLD_LIGHT, 0.32, 1],
    [67, 292, 70, WARM_LIGHT, 0.22, 1],
    [385, 320, 70, WARM_LIGHT, 0.22, 1],
    [352, 471, 70, WARM_LIGHT, 0.2, 1],
    // Les ampoules du Love, le décibelmètre, les lettres KAFKALINO, l'îlot et sa pièce.
    [731, 690, 190, PINK_LIGHT, 0.36, 1],
    [1072, 670, 190, PINK_LIGHT, 0.36, 1],
    [690, 548, 120, RED_LIGHT, 0.22, 1],
    [905, 600, 170, PINK_LIGHT, 0.24, 0.8],
    [883, 380, 90, GOLD_LIGHT, 0.2, 1],
    // La Kafboîte et le panneau du live.
    [1527, 615, 210, PINK_LIGHT, 0.36, 1],
    [1533, 548, 130, GOLD_LIGHT, 0.2, 1],
    [1519, 230, 250, PURPLE_LIGHT, 0.3, 1.1],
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
    for (const [x, y, r, [red, green, blue], force, stretch] of [...NIGHT_LIGHTS, ...LANTERNS.map(([x, y]) => [x, y + 10, 120, WARM_LIGHT, 0.32, 1])]) {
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
  function light(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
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
      glow(c, GATE.x, 540, 60, 0.22 * on, WARM_LIGHT);
      LANTERNS.forEach(([x, y], i) => glow(c, x, y + 4, 30, 0.5 * on * flame(t, i), WARM_LIGHT));
      HOOKS.forEach((hook, i) => {
        const [cx, cy] = bulbCenter(hook, t, i);
        glow(c, cx, cy, 36, 0.42 * flicker(t, i) * on, BULB_LIGHT);
      });
      const kick = clubKick(t);
      PORTHOLES.forEach(([x, y]) => glow(c, x, y, 17, (0.25 + 0.25 * kick) * on, PINK_LIGHT));
      glow(c, LOVE_SIGN[0], LOVE_SIGN[1], 44, 0.4 * on, PINK_LIGHT);
      glow(c, 1519, 216, 125, 0.14 * on, PURPLE_LIGHT);

      c.globalCompositeOperation = "source-over";
      c.globalAlpha = on;
      if (glass) {
        glass.windows.forEach((piece) => drawPicked(c, piece));
        c.globalAlpha = on * 0.9;
        drawPicked(c, glass.arch);
        c.globalAlpha = on;
      }
      gateSign(c, true);
      garland(c, t, true);
      LANTERNS.forEach((spot, i) => lantern(c, spot, t, i, true));
      // Les lettres KAFKALINO s'allument en néon.
      if (hillLetters) {
        c.globalAlpha = on * (0.88 + 0.12 * flicker(t, 9));
        c.shadowColor = "#ff3fae";
        c.shadowBlur = 6;
        c.drawImage(hillLetters.neon, HILL.x, HILL.y, HILL.w, HILL.h);
        c.shadowBlur = 0;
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
  }

  Maps.define({
    id: "kafville",
    name: "Kafville",
    art: { place: "/assets/monde/kafville/place.webp?v=2" },
    spawn: { x: P(330), y: gy(P(330)) },
    surfaces,
    climbs,
    waters: [WATER],
    sky: SKY,
    exits: [
      { side: "left", to: "foret", spawn: { x: 1236, y: 594, d: -1 } },
      { side: "right", to: "plage", spawn: { x: 44, y: 507, d: 1 } },
      // On arrive dans la Kafboîte en haut de son escalier, devant la porte, et on descend.
      { to: "boite", door: { x: P(CLUB_DOOR.x), w: P(CLUB_DOOR.w), y: P(CLUB_DOOR.y) }, spawn: { x: 132, y: 278, d: -1 } },
      // L'Appartakaf (cartes à part) : la porte ne s'ouvre qu'une fois la carte chargée. On arrive
      // au bord gauche du Kafkanap (valeur provisoire, en attendant ses surfaces).
      { to: "kafkanap", door: { x: P(GATE.x), w: P(GATE.w), y: P(GATE.y) }, spawn: { x: 90, y: 600, d: 1 } },
    ],
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    animateLight: light,
  });
})();
