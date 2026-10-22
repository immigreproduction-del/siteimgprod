/* La Forêt — à gauche de Kafville. Lumière du matin entre les arbres, brume, lucioles.
   Le QG de la kommu perché dans un arbre géant, les champignons Keur Keur qui font rebondir,
   le ruisseau et son tronc couché, l'arbre tordu du hibou avec sa liane, le totem de la kommu.
   Chemins : tronc → QG → toit du QG ; champignon (rebond) → branche → QG ;
   tronc couché au-dessus du ruisseau ; totem étage par étage → branche → liane. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { WOOD, post, board, railing, ladder, near, sparkle } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, tube, spline, terrain, ledge, stroke, vertical, circlesPath, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });

  // ---------- Géométrie ----------

  const land = terrain([[-40, 530], [40, 526], [120, 532], [220, 546], [300, 552], [380, 560], [450, 572], [500, 590], [530, 616], [560, 640], [610, 652], [660, 648], [700, 630], [730, 604], [770, 590], [840, 586], [920, 592], [1000, 600], [1080, 604], [1160, 600], [1240, 597], [1320, 596]]);
  const gy = land.heightAt;

  const STREAM = { x1: 0, x2: 0, y: 606, bottom: 700 };
  { let x = 450; while (gy(x) <= STREAM.y) x += 1; STREAM.x1 = x; }
  { let x = 800; while (gy(x) <= STREAM.y) x -= 1; STREAM.x2 = x; }

  const HQ = { x1: 92, x2: 272, floor: 286, wall1: 110, wall2: 236, top: 196 };
  const HQ_ROOF_L = [[98, 200], [173, 146]];
  const HQ_ROOF_R = [[173, 146], [248, 200]];
  const BRANCH_A = [[196, 392], [252, 378], [316, 384]];
  const MUSHROOMS = [{ x: 362, r: 46, h: 70, bounce: 1150 }, { x: 436, r: 30, h: 40, bounce: 960 }];
  const LOG = [[466, 578], [540, 568], [615, 564], [690, 568], [762, 582]];
  const TREE_B = { x: 900 };
  const BRANCH_B1 = [[756, 424], [820, 406], [880, 412], [898, 416]];
  const BRANCH_B2 = [[890, 338], [918, 334], [982, 314], [1052, 320]];
  const TOTEM = { x: 1124, tiers: [[-24, 24, 50], [-16, 32, 100], [-28, 20, 150], [-20, 28, 200]] };
  const OWL = { x: 902, y: 372 };

  const mushroomTop = (m) => gy(m.x) - m.h;
  const mushroomSurfaces = MUSHROOMS.map((m) => ({ x1: m.x - m.r + 6, x2: m.x + m.r - 6, y1: mushroomTop(m), y2: mushroomTop(m), bounce: m.bounce }));
  const totemSurfaces = TOTEM.tiers.map(([a, b, h]) => ({ x1: TOTEM.x + a, x2: TOTEM.x + b, y1: gy(TOTEM.x) - h, y2: gy(TOTEM.x) - h }));
  const branchB2 = ledge(BRANCH_B2);

  const surfaces = [
    ...land.surfaces,
    { x1: HQ.x1, x2: HQ.x2, y1: HQ.floor, y2: HQ.floor },
    ...ledge(HQ_ROOF_L),
    ...ledge(HQ_ROOF_R),
    ...ledge(BRANCH_A),
    ...mushroomSurfaces,
    ...ledge(LOG),
    ...ledge(BRANCH_B1),
    ...branchB2,
    ...totemSurfaces,
  ];

  const climbs = [
    { x1: 154, x2: 188, y1: HQ.floor, y2: gy(170) + 2 },        // tronc du QG
    { x1: 884, x2: 918, y1: 336, y2: gy(900) + 2 },              // tronc du hibou
    { x1: 1030, x2: 1054, y1: 318, y2: 566 },                    // liane
  ];

  // ---------- Fond : lumière du matin, rangées d'arbres de plus en plus sombres ----------

  // Ciel à l'heure réelle (sky.js) : le jour, une lumière verte de sous-bois.
  const SKY = { colors: ["#a9dcd0", "#d9f0c8", "#e6f3c4", "#b9dc9e"], bottom: 520 };
  function paintSky(ctx) {
    // Trois rangées de troncs et de feuillages, sans contour, de la plus pâle à la plus foncée.
    const rows = [
      { y: 470, color: "#9cc79a", trunk: "#8fb48c", seed: 3, step: 70, scale: 0.6 },
      { y: 500, color: "#79b07c", trunk: "#6f9a6d", seed: 7, step: 95, scale: 0.8 },
      { y: 530, color: "#5a9663", trunk: "#517f55", seed: 11, step: 130, scale: 1 },
    ];
    for (const row of rows) {
      const random = seeded(row.seed);
      for (let x = -40; x < W + 60; x += row.step * (0.7 + random() * 0.6)) {
        const s = row.scale * (0.8 + random() * 0.4);
        ctx.fillStyle = row.trunk;
        ctx.fillRect(x - 8 * s, row.y - 260 * s, 16 * s, 300 * s);
        ctx.fillStyle = row.color;
        ctx.beginPath();
        for (const [dx, dy, r] of [[0, -300, 70], [-50, -250, 55], [50, -250, 55], [0, -220, 60]]) {
          ctx.moveTo(x + dx * s + r * s, row.y + dy * s);
          ctx.arc(x + dx * s, row.y + dy * s, r * s, 0, TAU);
        }
        ctx.fill();
      }
      ctx.fillStyle = row.color;
      ctx.fillRect(0, row.y, W, H - row.y);
    }
  }

  // Rayons de soleil qui passent entre les feuilles (ils respirent doucement).
  function animateSky(ctx, t) {
    // Plus pâles quand le soleil baisse, presque rien la nuit (des rayons de lune).
    const light = window.WorldSky?.state().light ?? 1;
    ctx.save();
    for (const [x, w, phase] of [[700, 60, 0], [880, 90, 1.3], [1060, 70, 2.1], [380, 50, 3.4]]) {
      const alpha = (0.12 + Math.sin(t * 0.5 + phase) * 0.05) * (0.2 + 0.8 * light);
      ctx.beginPath();
      ctx.moveTo(x + 260, 0);
      ctx.lineTo(x + 260 + w, 0);
      ctx.lineTo(x + w * 0.6, H);
      ctx.lineTo(x - w * 0.6, H);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, 0, H, [[0, `rgba(255, 252, 215, ${alpha * 2})`], [1, "rgba(255, 252, 215, 0)"]]);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Décor fixe ----------

  const BARK = { fill: "#8a5530", dark: "rgba(50, 20, 5, .5)", light: "rgba(230, 170, 110, .45)", shadow: [9, 0], shine: [6, 0], line: 3.2 };
  const LEAVES = { fill: "#3f9e3c", dark: "rgba(15, 70, 25, .55)", light: "rgba(160, 230, 110, .6)", shadow: [12, 14], shine: [8, 8], line: 3.2, union: true };

  function paintBack(ctx) {
    streamBed(ctx);
    hqTree(ctx);
    owlTree(ctx);
    Ink.ground(ctx, land, { seed: 41, vines: 0.3, grass: { base: "#4fae3a", dark: "#2a7a2a", light: "#95dd5a" } });
    roots(ctx);
    mushroomStems(ctx);
    fallenLog(ctx);
    totem(ctx);
    Props.signpost(ctx, 1150, gy(1150), [{ text: "KAFVILLE", dir: 1 }], { seed: 51 });
    Props.signpost(ctx, 92, gy(92), [{ text: "LES TOITS", dir: -1, color: "#e9d2ff" }], { seed: 52 });
    ferns(ctx);
  }

  function streamBed(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(STREAM.x1 - 4, STREAM.y);
    land.samples.filter(([x]) => x >= STREAM.x1 - 4 && x <= STREAM.x2 + 4).forEach(([x, y]) => ctx.lineTo(x, Math.max(STREAM.y, y)));
    ctx.lineTo(STREAM.x2 + 4, STREAM.y);
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, STREAM.y, 660, [[0, "#3e9fa0"], [1, "#1f5f66"]]);
    ctx.fill();
    ctx.restore();
  }

  // L'arbre du QG : tronc énorme qu'on grimpe, cabane de la kommu au sommet, branche à droite.
  function hqTree(ctx) {
    const trunk = spline([[176, gy(176) + 30], [168, 470], [160, 400], [172, 330], [170, 270]], 10);
    paint(ctx, tube(spline([[186, 404], [240, 384], [300, 380], [324, 388]], 10), 24, 10), { ...BARK, shadow: [0, 6], shine: [0, 4] });
    paint(ctx, tube(trunk, 72, 44), { ...BARK, texture: (c) => {
      c.strokeStyle = "rgba(50, 20, 5, .35)";
      c.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const y = 300 + i * 32;
        c.beginPath();
        c.moveTo(146 + (i % 3) * 8, y);
        c.quadraticCurveTo(170, y + 14, 156 + (i % 2) * 16, y + 28);
        c.stroke();
      }
    } });
    // Feuillage derrière la cabane.
    paint(ctx, circlesPath([[60, 150, 70], [170, 90, 90], [290, 140, 74], [110, 230, 60], [250, 236, 56], [20, 230, 50], [330, 230, 46]]), { ...LEAVES, texture: leafMarks(0, 360, 20, 300, 61) });
    // Cabane : plancher, murs en planches tordus, fenêtre allumée, enseigne.
    const { x1, x2, floor, wall1, wall2, top } = HQ;
    const walls = hand([[wall1, top + 4], [wall2, top], [wall2 + 4, floor], [wall1 - 2, floor + 2]], { seed: 62, amp: 1.4 });
    paint(ctx, walls, { fill: "#a8692f", dark: "rgba(60, 25, 5, .45)", light: "rgba(255, 210, 150, .35)", shadow: [7, 0], shine: [4, 0], line: 3, texture: (c) => Ink.planks(c, wall1 - 4, wall2 + 6, top, floor, { gap: 18, seed: 63, color: "rgba(60, 25, 5, .4)" }) });
    Ink.windowPane(ctx, [[132, 222], [168, 220], [170, 254], [134, 256]], { lit: true, frame: "#ffd23e", seed: 64 });
    // Porte ronde avec le logo.
    paint(ctx, circlesPath([[208, 250, 20]]), { fill: "#4a2a18", dark: "rgba(0,0,0,.4)", shadow: [4, 3], line: 2.8 });
    ctx.save();
    ctx.beginPath();
    ctx.arc(208, 250, 13, 0, TAU);
    ctx.clip();
    if (IMG.kommu) Maps.imageCover(ctx, IMG.kommu, 195, 237, 26, 26);
    ctx.restore();
    board(ctx, x1 - 4, floor, x2 + 4, floor + 2, 12, 65);
    railing(ctx, 236, x2, floor, 22, 66);
    // Toit de feuilles et de planches (on y marche).
    const roof = hand([[HQ_ROOF_L[0][0] - 8, 204], [173, 140], [HQ_ROOF_R[1][0] + 8, 204], [HQ_ROOF_R[1][0] - 2, 214], [173, 160], [HQ_ROOF_L[0][0] + 2, 214]], { seed: 67, amp: 1.4 });
    paint(ctx, roof, { fill: "#5fb83f", dark: "rgba(20, 80, 20, .5)", light: "rgba(190, 245, 130, .6)", shadow: [0, 6], shine: [0, 4], line: 3 });
    board(ctx, 112, 168, 232, 168, 18, 68, { fill: "#7a4fc0", dark: "rgba(40, 10, 80, .5)", light: "rgba(200, 170, 255, .45)" });
    Ink.signText(ctx, "QG KOMMU", 173, 178, { size: 15, color: "#ffd23e", seed: 69 });
    // Planches clouées sur le tronc (prises pour grimper).
    for (const y of [480, 430, 380, 330]) board(ctx, 150, y, 192, y - 3, 7, y);
  }

  // L'arbre tordu du hibou : penché, deux branches, une liane qui pend.
  function owlTree(ctx) {
    const trunk = spline([[904, gy(904) + 30], [896, 500], [912, 430], [896, 360], [910, 280]], 10);
    paint(ctx, tube(spline([[900, 432], [850, 414], [800, 412], [752, 428]], 10), 22, 10), { ...BARK, shadow: [0, 6], shine: [0, 4] });
    paint(ctx, tube(spline([[910, 346], [960, 324], [1010, 318], [1058, 326]], 10), 24, 10), { ...BARK, shadow: [0, 6], shine: [0, 4] });
    paint(ctx, tube(trunk, 64, 34), BARK);
    // Creux du hibou.
    paint(ctx, hand([[886, 360], [918, 358], [920, 392], [884, 394]], { seed: 71, amp: 0.8, round: 2 }), { fill: "#2a140a", line: 2.6, heavy: false });
    paint(ctx, circlesPath([[780, 230, 70], [880, 170, 86], [990, 210, 76], [1070, 250, 52], [840, 280, 54], [950, 290, 50], [720, 280, 44]]), { ...LEAVES, fill: "#45a83e", texture: leafMarks(660, 1130, 90, 330, 72) });
    // Liane.
    const vine = [];
    for (let y = 320; y <= 566; y += 12) vine.push([1042 + Math.sin(y / 30) * 4, y]);
    stroke(ctx, vine, { width: 7, color: INK, inner: "#4fa83a", innerWidth: 4 });
    for (let i = 2; i < vine.length - 1; i += 3) {
      const [x, y] = vine[i];
      paint(ctx, [[x, y], [x + (i % 2 ? 14 : -14), y - 6], [x + (i % 2 ? 6 : -6), y + 4]], { fill: "#5fc23a", line: 1.8, heavy: false });
    }
  }

  const leafMarks = (x0, x1, y0, y1, seed) => (c) => {
    const random = seeded(seed);
    for (let i = 0; i < 46; i += 1) {
      const x = x0 + random() * (x1 - x0);
      const y = y0 + random() * (y1 - y0);
      c.beginPath();
      c.arc(x, y, 6 + random() * 6, Math.PI * 1.1, Math.PI * 1.9);
      c.strokeStyle = "rgba(15, 70, 25, .45)";
      c.lineWidth = 2;
      c.stroke();
    }
  };

  function roots(ctx) {
    for (const [x0, dirs] of [[176, [-1, 1]], [904, [-1, 1]]]) {
      for (const side of dirs) {
        paint(ctx, tube([[x0 + side * 12, gy(x0) - 8], [x0 + side * 40, gy(x0 + side * 40) - 2], [x0 + side * 64, gy(x0 + side * 64) + 6]], 16, 4), { ...BARK, shadow: [0, 3], line: 2.6 });
      }
    }
  }

  function mushroomStems(ctx) {
    for (const m of MUSHROOMS) {
      const top = mushroomTop(m);
      const stem = hand([[m.x - m.r * 0.32, top + 8], [m.x + m.r * 0.32, top + 8], [m.x + m.r * 0.42, gy(m.x) + 4], [m.x - m.r * 0.42, gy(m.x) + 4]], { seed: m.x, amp: 0.8 });
      paint(ctx, stem, { fill: "#fff3dc", dark: "rgba(140, 100, 60, .4)", light: "rgba(255,255,255,.7)", shadow: [6, 0], shine: [3, 0], line: 2.8 });
    }
  }

  function fallenLog(ctx) {
    const line = spline(LOG, 10);
    const body = tube(line.map(([x, y]) => [x, y + 13]), 26, 22);
    paint(ctx, body, { ...BARK, fill: "#7a4a26", shadow: [0, 7], shine: [0, 4], texture: (c) => {
      c.strokeStyle = "rgba(50, 20, 5, .4)";
      c.lineWidth = 2;
      for (let i = 2; i < line.length - 2; i += 3) {
        const [x, y] = line[i];
        c.beginPath();
        c.moveTo(x - 8, y + 6);
        c.lineTo(x + 10, y + 8);
        c.stroke();
      }
    } });
    // Bout coupé avec ses cernes, mousse sur le dessus.
    paint(ctx, circlesPath([[LOG[LOG.length - 1][0] + 2, LOG[LOG.length - 1][1] + 13, 12]]), { fill: "#e2b77a", dark: "rgba(120, 70, 20, .45)", shadow: [3, 3], line: 2.6 });
    ctx.beginPath();
    ctx.arc(LOG[LOG.length - 1][0] + 2, LOG[LOG.length - 1][1] + 13, 6, 0, TAU);
    ctx.strokeStyle = "rgba(120, 70, 20, .6)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (let i = 3; i < line.length - 3; i += 4) {
      const [x, y] = line[i];
      paint(ctx, circlesPath([[x, y + 2, 6], [x + 7, y + 3, 5]]), { fill: "#6fc24a", line: 1.6, union: true });
    }
  }

  // Le totem de la kommu : quatre blocs sculptés empilés de travers, une tête par bloc.
  function totem(ctx) {
    const base = gy(TOTEM.x);
    const faces = ["kafka", "omega", "fafanou", "frc"];
    const colors = ["#c9783a", "#b9673a", "#d0884a", "#a85c30"];
    TOTEM.tiers.forEach(([a, b, h], i) => {
      const top = base - h;
      const bottom = base - (i ? TOTEM.tiers[i - 1][2] : 0) + 4;
      const block = hand([[TOTEM.x + a, top], [TOTEM.x + b, top - 1], [TOTEM.x + b + 1, bottom], [TOTEM.x + a - 1, bottom]], { seed: 80 + i, amp: 0.8 });
      paint(ctx, block, { fill: colors[i], dark: "rgba(60, 25, 5, .5)", light: "rgba(255, 210, 150, .4)", shadow: [6, 0], shine: [3, 0], line: 3 });
      const cx = TOTEM.x + (a + b) / 2;
      const cy = (top + bottom) / 2 + 1;
      paint(ctx, circlesPath([[cx, cy, 17]]), { fill: "#5a2a14", line: 2.4, heavy: false });
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, TAU);
      ctx.clip();
      if (IMG[faces[i]]) Maps.imageCover(ctx, IMG[faces[i]], cx - 14, cy - 14, 28, 28, faces[i] === "kafka" ? 0.1 : 0.22);
      ctx.restore();
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#ffd23e";
        ctx.beginPath();
        ctx.arc(cx + side * 21, cy, 2.6, 0, TAU);
        ctx.fill();
      }
    });
    // Ailes en haut du totem.
    const top = base - TOTEM.tiers[3][2];
    for (const side of [-1, 1]) {
      const x0 = TOTEM.x + (side < 0 ? TOTEM.tiers[3][0] : TOTEM.tiers[3][1]);
      paint(ctx, hand([[x0, top + 6], [x0 + side * 34, top - 14], [x0 + side * 30, top + 4], [x0 + side * 22, top + 18], [x0, top + 22]], { seed: 90 + side, amp: 0.5 }), { fill: "#7a4fc0", dark: "rgba(40, 10, 80, .45)", light: "rgba(200,170,255,.4)", shadow: [3, 3], line: 2.6 });
    }
  }

  function ferns(ctx) {
    const random = seeded(95);
    for (const x of [270, 330, 600, 790, 980, 1210, 1260]) {
      const base = gy(x) + 2;
      for (let i = 0; i < 4; i += 1) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.5 + (random() - 0.5) * 0.2;
        const len = 26 + random() * 12;
        const line = [[x, base]];
        for (let k = 1; k <= 6; k += 1) line.push([x + Math.cos(a) * len * k / 6 + Math.cos(a) * k * k * 0.3, base + Math.sin(a) * len * k / 6 + k * k * 0.6]);
        stroke(ctx, line, { width: 5, color: INK, inner: "#4fae3a", innerWidth: 2.6 });
      }
    }
  }

  function paintFront(ctx) {
    // Herbes hautes devant les personnages, en bas de l'écran.
    const random = seeded(99);
    for (const x of [20, 300, 790, 1100, 1270]) {
      for (let i = 0; i < 6; i += 1) {
        const bx = x + i * 4;
        const h = 22 + random() * 18;
        const lean = (random() - 0.5) * 14;
        stroke(ctx, [[bx, gy(bx) + 6], [bx + lean * 0.4, gy(bx) - h * 0.5], [bx + lean, gy(bx) - h]], { width: 4.4, color: INK, inner: "#5fc23a", innerWidth: 2 });
      }
    }
  }

  // ---------- Ce qui bouge ----------

  let lastT = 0;
  const flies = Array.from({ length: 16 }, (_, i) => {
    const random = seeded(200 + i);
    const x = 60 + random() * 1160;
    const y = 300 + random() * 240;
    return { x, y, home: [x, y], vx: 0, vy: 0, phase: random() * TAU };
  });
  const leaves = Array.from({ length: 9 }, (_, i) => ({ x: (i * 157) % W, y: -20 - i * 70, phase: i * 1.3, color: ["#e9b23a", "#ff8a3d", "#7fc24a"][i % 3] }));

  // Les grenouilles du ruisseau : une sur le tronc couché, une qui va et vient vers le petit champignon.
  const FROGS = [
    WorldFrogs.create({ spots: LOG.slice(1, 4), hat: "leaf", lines: ["l'eau est froide", "le hibou me regarde bizarre"] }),
    WorldFrogs.create({ spots: [[292, gy(292)], [436, mushroomTop(MUSHROOMS[1])], [250, gy(250)]], ground: gy, range: [220, 350], shirt: "#8a5cf0", face: 1, lines: ["boing", "le QG est en haut"] }),
  ];

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    mushroomCaps(ctx, t, crowd);
    owl(ctx, t, crowd);
    fireflies(ctx, t, dt, crowd);
    fallingLeaves(ctx, t, dt);
  }

  // Champignons Keur Keur : chapeau rose à cœurs, qui s'écrase quand on rebondit dessus.
  function mushroomCaps(ctx, t, crowd) {
    MUSHROOMS.forEach((m, i) => {
      let squash = 0;
      for (const person of crowd) {
        const b = person.body;
        const since = b.time - b.bounced;
        if (b.bounced && since < 0.3 && Math.abs(b.x - m.x) < m.r + 8 && b.y < mushroomTop(m) + 20) squash = Math.max(squash, Math.sin((since / 0.3) * Math.PI));
      }
      const w = m.r * 2 + 16;
      const h = m.r + 20;
      const image = Ink.sprite(ctx, `foret-cap-${i}`, w, h, (g) => {
        g.translate(w / 2, h - 10);
        const cap = [];
        for (let a = Math.PI; a <= TAU + 0.001; a += Math.PI / 18) cap.push([Math.cos(a) * m.r, Math.sin(a) * m.r * 0.78]);
        cap.push([m.r * 0.9, 6], [-m.r * 0.9, 6]);
        paint(g, Ink.soften(cap, 1), {
          fill: "#ff5c8a", dark: "rgba(130, 10, 50, .5)", light: "rgba(255, 220, 230, .6)", shadow: [m.r * 0.15, m.r * 0.12], shine: [4, 4], line: 3,
          texture: (c) => {
            for (const [px, py, s] of [[-0.45, -0.45, 0.22], [0.2, -0.62, 0.18], [0.5, -0.25, 0.2], [-0.1, -0.2, 0.14]]) { Art.heart(c, px * m.r, py * m.r, s * m.r * 1.6); c.fillStyle = "#fff3f6"; c.fill(); }
          },
        });
      });
      ctx.save();
      ctx.translate(m.x, mushroomTop(m) + 8);
      ctx.scale(1 + squash * 0.16, 1 - squash * 0.32);
      ctx.drawImage(image, -w / 2, -(h - 10), w, h);
      ctx.restore();
    });
  }

  // Hibou dans le creux de l'arbre : tourne la tête vers le plus proche, cligne, hulule si on s'approche.
  let owlTurn = 0;
  let hootAt = -10;
  function owl(ctx, t, crowd) {
    let target = null;
    let best = 320;
    for (const person of crowd) {
      const d = Math.hypot(person.body.x - OWL.x, person.body.y - 30 - OWL.y);
      if (d < best) { best = d; target = person; }
    }
    const want = target ? Math.max(-1, Math.min(1, (target.body.x - OWL.x) / 120)) : Math.sin(t * 0.3) * 0.6;
    owlTurn += (want - owlTurn) * 0.08;
    if (target && best < 110 && t - hootAt > 6) {
      hootAt = t;
      sfx("hoot", OWL.x, OWL.y);
    }
    const blink = (t % 4.3) < 0.14;
    const { x, y } = OWL;
    ctx.save();
    ctx.translate(x, y + 14);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 17, 0, 0, TAU);
    ctx.fillStyle = "#9a6a42";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 5, 8, 10, 0, 0, TAU);
    ctx.fillStyle = "#e8cfa4";
    ctx.fill();
    ctx.translate(owlTurn * 4, -16);
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 12, 0, 0, TAU);
    ctx.moveTo(-12, -6);
    ctx.lineTo(-15, -16);
    ctx.lineTo(-6, -10);
    ctx.moveTo(12, -6);
    ctx.lineTo(15, -16);
    ctx.lineTo(6, -10);
    ctx.fillStyle = "#9a6a42";
    ctx.fill();
    ctx.stroke();
    for (const side of [-1, 1]) {
      const ex = side * 6 + owlTurn * 3;
      ctx.beginPath();
      ctx.arc(ex, 0, 5.4, 0, TAU);
      ctx.fillStyle = "#ffe36b";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (blink) {
        ctx.fillStyle = "#9a6a42";
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ex + owlTurn * 2, 0.5, 2.4, 0, TAU);
        ctx.fillStyle = INK;
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.moveTo(owlTurn * 3 - 2, 4);
    ctx.lineTo(owlTurn * 3 + 2, 4);
    ctx.lineTo(owlTurn * 3, 8);
    ctx.closePath();
    ctx.fillStyle = "#ffb13b";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    const since = t - hootAt;
    if (since < 1.6) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1.6 - since) * 2);
      Ink.signText(ctx, "Hou ?", x + 30, y - 18 - since * 10, { size: 14, color: "#fff3cf", seed: 7 });
      ctx.restore();
    }
  }

  // Lucioles : flottent près de chez elles, viennent tourner autour de qui passe.
  function fireflies(ctx, t, dt, crowd) {
    for (const f of flies) {
      const person = near(crowd, f.x, f.y, 150);
      const [tx, ty] = person
        ? [person.body.x + Math.cos(t * 2 + f.phase) * 36, person.body.y - 40 + Math.sin(t * 2.6 + f.phase) * 26]
        : [f.home[0] + Math.sin(t * 0.7 + f.phase) * 40, f.home[1] + Math.cos(t * 0.9 + f.phase) * 24];
      f.vx += ((tx - f.x) * 2.2 - f.vx * 1.6) * dt;
      f.vy += ((ty - f.y) * 2.2 - f.vy * 1.6) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const glow = 0.5 + 0.5 * Math.sin(t * 3 + f.phase * 3);
      const halo = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12);
      halo.addColorStop(0, `rgba(255, 245, 150, ${0.55 * glow})`);
      halo.addColorStop(1, "rgba(255, 245, 150, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(f.x - 12, f.y - 12, 24, 24);
      ctx.beginPath();
      ctx.arc(f.x, f.y, 1.8 + glow, 0, TAU);
      ctx.fillStyle = "#fffbd0";
      ctx.fill();
    }
  }

  function fallingLeaves(ctx, t, dt) {
    for (const leaf of leaves) {
      leaf.y += 32 * dt;
      leaf.x += Math.sin(t * 1.4 + leaf.phase) * 30 * dt + 8 * dt;
      if (leaf.y > gy(((leaf.x % W) + W) % W) - 4) { leaf.y = -20; leaf.x = Math.random() * W; }
      ctx.save();
      ctx.translate(((leaf.x % W) + W) % W, leaf.y);
      ctx.rotate(Math.sin(t * 2 + leaf.phase) * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 3, 0, 0, TAU);
      ctx.fillStyle = leaf.color;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Devant : le ruisseau translucide, puis une brume légère qui glisse au ras du sol.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    Props.water(ctx, t, dt, crowd, STREAM, land.samples, { colors: ["rgba(110, 210, 200, .5)", "rgba(30, 110, 120, .78)"], glints: 4 });
    for (let i = 0; i < 3; i += 1) {
      const x = ((t * (10 + i * 4) + i * 480) % (W + 600)) - 300;
      const y = 560 + i * 22;
      const mist = ctx.createRadialGradient(x, y, 10, x, y, 260);
      mist.addColorStop(0, "rgba(255, 255, 245, .22)");
      mist.addColorStop(1, "rgba(255, 255, 245, 0)");
      ctx.fillStyle = mist;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.25);
      ctx.translate(-x, -y);
      ctx.fillRect(x - 260, y - 260, 520, 520);
      ctx.restore();
    }
  }

  Maps.define({
    id: "foret",
    name: "La Forêt",
    spawn: { x: 1000, y: gy(1000) - 2 },
    surfaces,
    climbs,
    waters: [STREAM],
    exits: [
      { side: "left", to: "toits", spawn: { x: 1236, y: 624, d: -1 } },
      { side: "right", to: "kafville", spawn: { x: 44, y: 404, d: 1 } },
    ],
    sky: SKY,
    paintSky,
    animateSky,
    paintBack,
    paintFront,
    animate,
    animateFront,
  });
})();
