/* Les Toits — à gauche de la Forêt. Le vieux quartier au crépuscule, vu d'en haut.
   Le vieil immeuble de travers et sa loge du Plateau QVGDK, la laverie et son château d'eau,
   la corde à linge jusqu'au Studio Immigré et son antenne, le Kafé Chez Kaf et le néon KAFPOINTS.
   Chemins : rue → bouche d'égout (vapeur) → laverie → échelle → château d'eau → corde à linge → studio
   → antenne ; rue → benne / store → toit du Kafé → passerelle du néon ; gouttière → terrasse → loge ;
   cheminée (vapeur) → très haut. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { near, sparkle } = Props;
  const { W, H, IMG } = Maps;
  const { INK, paint, hand, tube, spline, terrain, ledge, stroke, vertical, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });

  // ---------- Géométrie ----------

  const STREET = 680;
  const land = terrain([[-40, STREET], [400, STREET], [800, STREET], [1110, STREET], [1160, 672], [1200, 650], [1240, 626], [1280, 612], [1320, 608]]);
  const gy = land.heightAt;

  const OLD = { x1: 30, x2: 370, eave: 404, peakX: 180, terrace: 280 };
  const BOOTH = { x1: 214, x2: 292, roof: 196, door: 253 };
  const CHIMNEY = { x1: 76, x2: 108, top: 300 };
  const LOW = { x1: 420, x2: 650, roof: 430 };
  const TANK = { x1: 456, x2: 556, top: 296, bottom: 362 };
  const LINE = [[552, 300], [590, 318], [625, 330], [660, 334], [690, 337]];
  const STUDIO = { x1: 690, x2: 900, eave: 344, ridgeX: 795, ridge: 250 };
  const NEST = { x1: 770, x2: 820, y: 142 };
  const KAFE = { x1: 930, x2: 1170, roof: 460 };
  const BOARD = { x1: 1000, x2: 1160, top: 326, bottom: 388, walk: 398 };
  const AWNING = { x1: 958, x2: 1094, y: 562 };
  const VENT = { x1: 944, x2: 986, top: 440 };
  const BIN = { x1: 742, x2: 806, top: 622 };
  const MANHOLE = { x: 600 };

  const surfaces = [
    ...land.surfaces,
    ...ledge([[24, 404], [OLD.peakX, OLD.terrace]]),
    { x1: OLD.peakX, x2: 382, y1: OLD.terrace, y2: OLD.terrace },
    { x1: BOOTH.x1 - 6, x2: BOOTH.x2 + 6, y1: BOOTH.roof, y2: BOOTH.roof },
    { x1: CHIMNEY.x1 - 2, x2: CHIMNEY.x2 + 2, y1: CHIMNEY.top, y2: CHIMNEY.top },
    { x1: LOW.x1 - 4, x2: LOW.x2 + 4, y1: LOW.roof, y2: LOW.roof },
    { x1: TANK.x1 - 2, x2: TANK.x2 - 4, y1: TANK.top, y2: TANK.top },
    ...ledge(LINE),
    ...ledge([[680, 348], [STUDIO.ridgeX, STUDIO.ridge]]),
    ...ledge([[STUDIO.ridgeX, STUDIO.ridge], [910, 348]]),
    { x1: NEST.x1, x2: NEST.x2, y1: NEST.y, y2: NEST.y },
    { x1: KAFE.x1 - 6, x2: KAFE.x2 + 6, y1: KAFE.roof, y2: KAFE.roof },
    { x1: BOARD.x1 - 6, x2: BOARD.x2 + 6, y1: BOARD.walk, y2: BOARD.walk },
    { x1: BOARD.x1 + 4, x2: BOARD.x2 - 4, y1: BOARD.top, y2: BOARD.top },
    { x1: AWNING.x1, x2: AWNING.x2, y1: AWNING.y, y2: AWNING.y },
    { x1: BIN.x1, x2: BIN.x2, y1: BIN.top, y2: BIN.top },
  ];

  const climbs = [
    { x1: 368, x2: 388, y1: OLD.terrace + 2, y2: STREET + 2 },      // gouttière du vieil immeuble
    { x1: 496, x2: 520, y1: TANK.top + 2, y2: LOW.roof + 2 },       // échelle du château d'eau
    { x1: 786, x2: 804, y1: NEST.y + 2, y2: 266 },                  // mât de l'antenne
  ];

  // Jets de vapeur, sur l'horloge commune : tout le monde les voit souffler en même temps.
  const puff = (period, on, offset) => (t) => ((t + offset) % period) < on;
  const manholeOn = puff(4.2, 1.1, 0);
  const ventOn = puff(3.4, 0.9, 1.3);
  const chimneyOn = puff(5, 1.2, 2.6);
  const launchers = [
    { x1: MANHOLE.x - 20, x2: MANHOLE.x + 20, y1: 600, y2: STREET + 2, power: 1115, active: manholeOn },
    { x1: VENT.x1 + 2, x2: VENT.x2 - 2, y1: 430, y2: KAFE.roof + 2, power: 960, active: ventOn },
    { x1: CHIMNEY.x1, x2: CHIMNEY.x2, y1: 280, y2: CHIMNEY.top + 2, power: 930, active: chimneyOn },
  ];

  // ---------- Ciel : crépuscule, ville lointaine, lune ----------

  const ring = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

  function skyline(ctx, base, minH, maxH, color, lights, seed) {
    const random = seeded(seed);
    ctx.fillStyle = color;
    for (let x = -20; x < W + 20;) {
      const w = 46 + random() * 70;
      const h = minH + random() * (maxH - minH);
      const top = base - h;
      ctx.beginPath();
      ctx.rect(x, top, w, h + 200);
      const kind = random();
      if (kind < 0.18) {
        ctx.moveTo(x - 4, top);
        ctx.lineTo(x + w / 2, top - 26);
        ctx.lineTo(x + w + 4, top);
      } else if (kind < 0.3) {
        ctx.rect(x + w * 0.3, top - 22, w * 0.36, 22);
        ctx.rect(x + w * 0.46, top - 50, 3, 28);
      } else if (kind < 0.38) {
        ctx.rect(x + w * 0.2, top - 30, 6, 30);
        ctx.rect(x + w * 0.6, top - 18, 6, 18);
      }
      ctx.fill();
      ctx.save();
      ctx.fillStyle = lights;
      for (let wy = top + 10; wy < base - 8; wy += 16) {
        for (let wx = x + 7; wx < x + w - 9; wx += 13) if (random() < 0.22) ctx.fillRect(wx, wy, 5, 7);
      }
      ctx.restore();
      x += w + random() * 10;
    }
  }

  // Ciel, étoiles et lune à l'heure réelle (sky.js) ; ici la ville au loin et sa brume.
  function paintSky(ctx) {
    skyline(ctx, 600, 120, 280, "#6a4c8c", "rgba(255, 214, 150, .45)", 11);
    skyline(ctx, 650, 80, 210, "#4a3670", "rgba(255, 210, 130, .75)", 12);
    // Brume chaude au ras des toits lointains.
    ctx.fillStyle = vertical(ctx, 470, 660, [[0, "rgba(255, 170, 120, 0)"], [1, "rgba(255, 150, 110, .35)"]]);
    ctx.fillRect(0, 470, W, 190);
  }

  // Un avion qui passe (les étoiles et la lune sont dans sky.js).
  function animateSky(ctx, t) {
    const lap = (t % 46) / 46;
    if (lap < 0.6) {
      const x = -40 + lap / 0.6 * (W + 80);
      const y = 70 + lap * 40;
      ctx.fillStyle = "rgba(255, 255, 255, .7)";
      ctx.fillRect(x, y, 3, 2);
      if ((t * 2) % 1 < 0.2) {
        ctx.fillStyle = "#ff5a5a";
        ctx.beginPath();
        ctx.arc(x + 1, y + 1, 2.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  // ---------- Décor fixe ----------

  const PLASTER = { fill: "#eab07c", dark: "rgba(120, 50, 30, .42)", light: "rgba(255, 230, 190, .5)" };
  const SLATE = { fill: "#4a4f86", dark: "rgba(20, 20, 60, .5)", light: "rgba(170, 180, 255, .45)" };
  const STONE = { fill: "#b8aab8", dark: "rgba(60, 40, 70, .4)", light: "rgba(255, 245, 255, .5)" };
  const METAL = { fill: "#7a8099", dark: "rgba(20, 20, 50, .45)", light: "rgba(230, 235, 255, .55)" };

  function bricks(c, x0, x1, y0, y1, { w = 26, h = 12, color = "rgba(90, 20, 20, .32)" } = {}) {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    for (let y = y0, row = 0; y < y1; y += h, row += 1) {
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1, y);
      for (let x = x0 + (row % 2) * w / 2; x < x1; x += w) {
        c.moveTo(x, y);
        c.lineTo(x, y + h);
      }
      c.stroke();
    }
    c.restore();
  }

  const win = (ctx, x, y, w, h, lit, seed, frame = "#6a3f8f") =>
    Ink.windowPane(ctx, [[x, y + 1], [x + w, y], [x + w + 1, y + h], [x + 1, y + h + 1]], { lit, frame, seed });

  function paintBack(ctx) {
    street(ctx);
    oldBuilding(ctx);
    laundry(ctx);
    studio(ctx);
    kafe(ctx);
    embankment(ctx);
  }

  function street(ctx) {
    ctx.fillStyle = vertical(ctx, STREET, H, [[0, "#3e3555"], [1, "#2a2340"]]);
    ctx.fillRect(-10, STREET, 1150, H - STREET + 10);
    // Trottoir, bordure, joints.
    paint(ctx, [[-10, STREET], [1150, STREET], [1150, STREET + 12], [-10, STREET + 12]], { ...STONE, fill: "#a497b6", shadow: [0, 4], shine: [0, 2], line: 2.4 });
    ctx.strokeStyle = "rgba(40, 30, 60, .45)";
    ctx.lineWidth = 1.6;
    for (let x = 30; x < 1140; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, STREET + 2);
      ctx.lineTo(x - 2, STREET + 11);
      ctx.stroke();
    }
    // Lignes de la chaussée.
    ctx.fillStyle = "rgba(255, 230, 170, .55)";
    for (let x = 20; x < 1120; x += 90) ctx.fillRect(x, STREET + 26, 44, 4);
    // Plaque d'égout (le couvercle est animé).
    ctx.beginPath();
    ctx.ellipse(MANHOLE.x, STREET + 6, 26, 6, 0, 0, TAU);
    ctx.fillStyle = "#1c1630";
    ctx.fill();
  }

  // Vieil immeuble de guingois : façade crépie qui s'écaille, toit pentu, terrasse, loge du Plateau.
  function oldBuilding(ctx) {
    const body = hand([[34, STREET + 6], [28, 408], [OLD.peakX, 290], [374, 290], [370, STREET + 6]], { seed: 21, amp: 1.6, round: 1, step: 18 });
    paint(ctx, body, {
      ...PLASTER, shadow: [9, 0], shine: [5, 0], line: 3,
      texture: (c) => {
        // Plaques de crépi tombées, briques dessous.
        for (const [x, y, w, h] of [[52, 470, 54, 30], [250, 600, 70, 36], [300, 330, 40, 26], [90, 590, 40, 22]]) {
          const patch = paint(c, hand([[x, y], [x + w, y - 3], [x + w + 4, y + h], [x - 2, y + h + 2]], { seed: x, amp: 2, round: 2 }), { fill: "#c66a52", line: 1.6, heavy: false });
          c.save();
          c.clip(patch);
          bricks(c, x - 4, x + w + 6, y - 4, y + h + 4, { w: 18, h: 9 });
          c.restore();
        }
        c.strokeStyle = "rgba(110, 50, 30, .45)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(120, 410);
        c.lineTo(132, 436);
        c.lineTo(126, 452);
        c.moveTo(336, 520);
        c.lineTo(322, 548);
        c.stroke();
      },
    });
    // Toit d'ardoises sur la pente.
    paint(ctx, tube(spline([[16, 410], [OLD.peakX + 6, 280]], 10), 18, 18), { ...SLATE, shadow: [0, 6], shine: [0, 3], line: 2.8, texture: (c) => Ink.tiles(c, 0, 200, 270, 420, { size: 14, color: "rgba(20, 20, 60, .45)", light: "rgba(190, 200, 255, .4)" }) });
    // Parapet de la terrasse.
    Props.board(ctx, OLD.peakX - 4, OLD.terrace, 386, OLD.terrace, 12, 22, STONE);
    // Fenêtres (celle du milieu a la télé allumée, animée plus loin).
    win(ctx, 200, 304, 40, 44, true, 23);
    win(ctx, 304, 302, 40, 44, false, 24);
    win(ctx, 60, 420, 40, 48, false, 25);
    win(ctx, 150, 418, 42, 50, false, 26);
    win(ctx, 250, 416, 40, 48, true, 27);
    win(ctx, 60, 512, 40, 48, true, 28);
    win(ctx, 300, 508, 40, 48, false, 29);
    // Porte d'entrée en bois, perron.
    paint(ctx, hand([[164, STREET + 2], [164, 612], [178, 596], [208, 594], [222, 610], [222, STREET + 2]], { seed: 30, amp: 0.8 }), {
      fill: "#5a3420", dark: "rgba(0,0,0,.4)", light: "rgba(255,200,140,.25)", shadow: [5, 0], shine: [3, 2], line: 2.8,
      texture: (c) => Ink.planks(c, 160, 226, 590, STREET, { gap: 14, seed: 31, color: "rgba(0,0,0,.35)" }),
    });
    // Tag sur le mur.
    Ink.signText(ctx, "OUIN OUIN", 96, 640, { size: 17, color: "#7fd4ff", tilt: -0.08, seed: 32, line: 3 });
    ctx.save();
    ctx.translate(290, 650);
    Art.heart(ctx, 0, 0, 22);
    ctx.fillStyle = "#ff5c8a";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    Ink.signText(ctx, "KEUR", 290, 676 - 30, { size: 10, color: "#fff", seed: 33, line: 2 });
    // Gouttière (on y grimpe).
    stroke(ctx, [[378, OLD.terrace + 4], [376, 420], [379, 560], [377, STREET]], { width: 9, color: INK, inner: "#9aa0b8", innerWidth: 5 });
    for (let y = 320; y < STREET; y += 70) stroke(ctx, [[370, y], [386, y]], { width: 5, color: INK, inner: "#6f7590", innerWidth: 2.4 });
    // Cheminée de briques.
    paint(ctx, hand([[CHIMNEY.x1 + 2, CHIMNEY.top + 6], [CHIMNEY.x2 - 2, CHIMNEY.top + 6], [CHIMNEY.x2, 362], [CHIMNEY.x1, 362]], { seed: 34, amp: 0.8 }), {
      fill: "#c25a44", dark: "rgba(80, 20, 10, .45)", shadow: [5, 0], line: 2.6, texture: (c) => bricks(c, CHIMNEY.x1, CHIMNEY.x2, CHIMNEY.top + 6, 362, { w: 16, h: 9 }),
    });
    Props.board(ctx, CHIMNEY.x1 - 4, CHIMNEY.top, CHIMNEY.x2 + 4, CHIMNEY.top, 8, 35, STONE);
    // Loge du Plateau QVGDK, posée sur la terrasse.
    paint(ctx, hand([[BOOTH.x1, OLD.terrace + 2], [BOOTH.x1 + 2, BOOTH.roof + 4], [BOOTH.x2, BOOTH.roof + 2], [BOOTH.x2 - 1, OLD.terrace + 2]], { seed: 36, amp: 0.8 }), {
      fill: "#5d3f95", dark: "rgba(20, 0, 50, .45)", light: "rgba(220, 190, 255, .4)", shadow: [6, 0], shine: [3, 0], line: 2.8,
    });
    Props.board(ctx, BOOTH.x1 - 8, BOOTH.roof, BOOTH.x2 + 8, BOOTH.roof, 9, 37, { fill: "#3a2766", dark: "rgba(0,0,0,.4)", light: "rgba(200,170,255,.4)" });
    paint(ctx, hand([[BOOTH.door - 16, OLD.terrace], [BOOTH.door - 16, 232], [BOOTH.door + 16, 231], [BOOTH.door + 16, OLD.terrace]], { seed: 38, amp: 0.5 }), {
      fill: "#2b1d52", dark: "rgba(0,0,0,.4)", light: "rgba(255,255,255,.15)", shadow: [3, 0], line: 2.4,
    });
    star(ctx, BOOTH.door, 250, 8, "#ffd23e");
    Ink.signText(ctx, "PLATEAU", BOOTH.door, 216, { size: 13, color: "#ffd23e", seed: 39 });
    // Petit papier punaisé : la loge mène au plateau.
    ctx.save();
    ctx.translate(BOOTH.door + 2, 266);
    ctx.rotate(0.08);
    paint(ctx, [[-17, -7], [17, -8], [18, 8], [-16, 9]], { fill: "#fff6d8", line: 1.6, heavy: false });
    ctx.font = '700 8px "Monde Oswald", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText("ENTREZ ↓", 0, 1);
    ctx.restore();
  }

  function star(ctx, x, y, r, color) {
    const points = [];
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      points.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    paint(ctx, points, { fill: color, line: 1.8, heavy: false });
  }

  // Laverie et château d'eau.
  function laundry(ctx) {
    paint(ctx, hand([[LOW.x1, LOW.roof + 2], [LOW.x2, LOW.roof], [LOW.x2 + 2, STREET + 6], [LOW.x1 - 2, STREET + 6]], { seed: 41, amp: 1, step: 18 }), {
      fill: "#86b2cf", dark: "rgba(20, 40, 90, .42)", light: "rgba(230, 245, 255, .5)", shadow: [8, 0], shine: [5, 0], line: 3,
      texture: (c) => {
        c.strokeStyle = "rgba(30, 60, 110, .3)";
        c.lineWidth = 1.6;
        for (let y = LOW.roof + 14; y < 560; y += 11) {
          c.beginPath();
          c.moveTo(LOW.x1, y);
          c.lineTo(LOW.x2, y + 1);
          c.stroke();
        }
      },
    });
    Props.board(ctx, LOW.x1 - 6, LOW.roof, LOW.x2 + 6, LOW.roof, 11, 42, STONE);
    win(ctx, 450, 466, 44, 46, true, 43, "#2f6d9a");
    win(ctx, 522, 464, 44, 46, false, 44, "#2f6d9a");
    win(ctx, 594, 466, 44, 46, true, 45, "#2f6d9a");
    // Devanture de la laverie (les hublots tournent, plus loin).
    paint(ctx, hand([[438, 584], [632, 582], [632, STREET + 2], [438, STREET + 2]], { seed: 46, amp: 0.6 }), {
      fill: "#cfeeff", dark: "rgba(40, 90, 150, .35)", light: "rgba(255,255,255,.7)", shadow: [5, 5], shine: [4, 4], line: 2.8,
    });
    Props.board(ctx, 446, 556, 624, 555, 22, 47, { fill: "#2f6d9a", dark: "rgba(0,0,30,.4)", light: "rgba(160,210,255,.45)" });
    Ink.signText(ctx, "LAVERIE", 535, 567, { size: 16, color: "#fff6d8", seed: 48 });
    // Château d'eau : pieds, croisillons, cuve en douelles, cerclages, échelle.
    for (const x of [466, 490, 522, 546]) Props.post(ctx, x, TANK.bottom - 2, LOW.roof + 2, 9, x, "#7a4a2a");
    stroke(ctx, [[466, 372], [546, 424]], { width: 5, color: INK, inner: "#9a6a3a", innerWidth: 2.4 });
    stroke(ctx, [[546, 372], [466, 424]], { width: 5, color: INK, inner: "#9a6a3a", innerWidth: 2.4 });
    paint(ctx, hand([[TANK.x1, TANK.top + 4], [TANK.x2, TANK.top + 2], [TANK.x2 - 4, TANK.bottom], [TANK.x1 + 4, TANK.bottom + 1]], { seed: 49, amp: 0.8 }), {
      fill: "#b3743c", dark: "rgba(80, 30, 5, .45)", light: "rgba(255, 210, 150, .4)", shadow: [8, 0], shine: [4, 0], line: 3,
      texture: (c) => Ink.planks(c, TANK.x1, TANK.x2, TANK.top, TANK.bottom, { gap: 12, seed: 50, color: "rgba(70, 30, 5, .4)" }),
    });
    for (const y of [314, 344]) stroke(ctx, [[TANK.x1 + 1, y], [TANK.x2 - 1, y - 1]], { width: 5, color: INK, inner: "#8d93ad", innerWidth: 2.6 });
    Props.board(ctx, TANK.x1 - 4, TANK.top, TANK.x2 + 2, TANK.top, 7, 51, { fill: "#6b3f22", dark: "rgba(0,0,0,.4)", light: "rgba(255,200,150,.3)" });
    Props.ladder(ctx, 500, TANK.top + 2, 518, LOW.roof + 2, { rung: "#c9ccd8", rail: "#8d93ad" });
    // Poteau qui tient la corde à linge.
    Props.post(ctx, 552, 286, TANK.top + 2, 6, 52, "#6b3f22");
  }

  // Studio Immigré : briques, toit pointu, œil-de-bœuf, antenne et son nid.
  function studio(ctx) {
    paint(ctx, hand([[STUDIO.x1, STUDIO.eave], [STUDIO.ridgeX, STUDIO.ridge + 8], [STUDIO.x2, STUDIO.eave], [STUDIO.x2 + 1, STREET + 6], [STUDIO.x1 - 1, STREET + 6]], { seed: 61, amp: 1, step: 18 }), {
      fill: "#c95b4c", dark: "rgba(80, 15, 15, .45)", light: "rgba(255, 200, 170, .45)", shadow: [8, 0], shine: [5, 0], line: 3,
      texture: (c) => bricks(c, STUDIO.x1, STUDIO.x2, STUDIO.ridge, STREET),
    });
    for (const line of [[[676, 352], [STUDIO.ridgeX + 4, STUDIO.ridge - 4]], [[STUDIO.ridgeX - 4, STUDIO.ridge - 4], [914, 352]]]) {
      paint(ctx, tube(spline(line, 10), 17, 17), { ...SLATE, shadow: [0, 6], shine: [0, 3], line: 2.8, texture: (c) => Ink.tiles(c, 660, 930, 230, 370, { size: 14, color: "rgba(20, 20, 60, .45)", light: "rgba(190, 200, 255, .4)" }) });
    }
    // Œil-de-bœuf : un micro en ombre chinoise.
    paint(ctx, ring(795, 300, 20), { fill: "#ffcf7a", dark: "rgba(200, 90, 20, .5)", shadow: [3, 3], line: 2.6 });
    ctx.fillStyle = "rgba(60, 20, 30, .85)";
    ctx.beginPath();
    ctx.ellipse(795, 294, 5, 8, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(793.5, 300, 3, 12);
    win(ctx, 716, 372, 44, 46, true, 63, "#3a2a5a");
    win(ctx, 830, 372, 44, 46, false, 64, "#3a2a5a");
    win(ctx, 716, 500, 44, 46, false, 65, "#3a2a5a");
    win(ctx, 830, 500, 44, 46, true, 66, "#3a2a5a");
    // Porte du studio et plaque Immigré Production au-dessus.
    paint(ctx, hand([[768, STREET + 2], [768, 600], [822, 598], [822, STREET + 2]], { seed: 67, amp: 0.6 }), {
      fill: "#2c2340", dark: "rgba(0,0,0,.4)", light: "rgba(255,255,255,.15)", shadow: [4, 0], line: 2.8,
    });
    stroke(ctx, [[812, 640], [812, 646]], { width: 5, color: INK, inner: "#ffd23e", innerWidth: 2.6 });
    paint(ctx, hand([[760, 556], [830, 555], [831, 590], [759, 591]], { seed: 68, amp: 0.5 }), { fill: "#d6b77c", line: 2.4 });
    if (!Maps.imageContain(ctx, IMG.plaque, 762, 558, 67, 31)) Ink.signText(ctx, "IMMIGRÉ", 795, 573, { size: 12, color: "#ffd23e", seed: 69 });
    Ink.signText(ctx, "STUDIO", 795, 618, { size: 13, color: "#fff6d8", seed: 70 });
    // Antenne : mât, parabole, nid.
    stroke(ctx, [[STUDIO.ridgeX, STUDIO.ridge + 2], [STUDIO.ridgeX, 92]], { width: 8, color: INK, inner: "#a6abc4", innerWidth: 4.4 });
    for (let y = 230; y > 100; y -= 22) stroke(ctx, [[STUDIO.ridgeX - 7, y], [STUDIO.ridgeX + 7, y]], { width: 4, color: INK, inner: "#a6abc4", innerWidth: 1.8 });
    stroke(ctx, [[STUDIO.ridgeX, 110], [STUDIO.ridgeX - 26, 98]], { width: 4, color: INK, inner: "#a6abc4", innerWidth: 1.8 });
    stroke(ctx, [[STUDIO.ridgeX, 110], [STUDIO.ridgeX + 26, 98]], { width: 4, color: INK, inner: "#a6abc4", innerWidth: 1.8 });
    ctx.save();
    ctx.translate(816, 206);
    ctx.rotate(-0.5);
    paint(ctx, hand([[-4, -18], [8, -14], [10, 14], [-4, 18]], { seed: 71, amp: 0.3, round: 3, step: 6 }), { ...METAL, fill: "#d9dcea", shadow: [3, 0], line: 2.4 });
    ctx.restore();
    Props.board(ctx, NEST.x1 - 4, NEST.y, NEST.x2 + 4, NEST.y, 8, 72, METAL);
  }

  // Kafé Chez Kaf : façade jaune, vitrine, machine à expresso, extracteur, panneau du néon KAFPOINTS.
  function kafe(ctx) {
    paint(ctx, hand([[KAFE.x1, KAFE.roof + 2], [KAFE.x2, KAFE.roof], [KAFE.x2 + 2, STREET + 6], [KAFE.x1 - 2, STREET + 6]], { seed: 81, amp: 1, step: 18 }), {
      fill: "#f2bf50", dark: "rgba(140, 70, 0, .42)", light: "rgba(255, 245, 200, .55)", shadow: [8, 0], shine: [5, 0], line: 3,
    });
    Props.board(ctx, KAFE.x1 - 8, KAFE.roof, KAFE.x2 + 8, KAFE.roof, 11, 82, STONE);
    win(ctx, 952, 486, 42, 44, true, 83, "#c0392b");
    win(ctx, 1032, 484, 42, 44, false, 84, "#c0392b");
    win(ctx, 1112, 486, 42, 44, true, 85, "#c0392b");
    // Vitrine chaude, la machine à expresso derrière (dessinée plus loin).
    paint(ctx, hand([[964, 586], [1088, 584], [1088, STREET + 2], [964, STREET + 2]], { seed: 86, amp: 0.6 }), {
      fill: "#ffd98a", dark: "rgba(200, 90, 10, .45)", light: "rgba(255,255,255,.6)", shadow: [5, 5], shine: [4, 4], line: 2.8,
    });
    paint(ctx, hand([[1104, STREET + 2], [1104, 596], [1150, 594], [1150, STREET + 2]], { seed: 87, amp: 0.6 }), {
      fill: "#7a2a1c", dark: "rgba(0,0,0,.4)", light: "rgba(255,200,150,.25)", shadow: [4, 0], line: 2.8,
    });
    // Enseigne en drapeau : une tasse fumante.
    stroke(ctx, [[1150, 596], [1166, 596]], { width: 5, color: INK, inner: "#8d93ad", innerWidth: 2.4 });
    paint(ctx, hand([[1144, 600], [1186, 600], [1186, 642], [1144, 642]], { seed: 88, amp: 0.4, round: 3, step: 8 }), { fill: "#fff3d6", dark: "rgba(160, 90, 20, .35)", shadow: [3, 3], line: 2.4 });
    cup(ctx, 1165, 626, 1.25);
    // Extracteur (l'hélice tourne plus loin).
    paint(ctx, hand([[VENT.x1, KAFE.roof], [VENT.x1 + 2, VENT.top], [VENT.x2 - 2, VENT.top - 1], [VENT.x2, KAFE.roof]], { seed: 89, amp: 0.4 }), { ...METAL, shadow: [5, 0], shine: [3, 0], line: 2.6 });
    // Panneau du néon : pieds, passerelle, cadre (les lettres s'allument plus loin).
    for (const x of [1020, 1140]) {
      stroke(ctx, [[x, BOARD.bottom], [x, KAFE.roof + 2]], { width: 8, color: INK, inner: "#5a5f78", innerWidth: 4 });
      stroke(ctx, [[x - 12, KAFE.roof], [x + 12, BOARD.walk + 10]], { width: 4, color: INK, inner: "#5a5f78", innerWidth: 1.8 });
    }
    Props.board(ctx, BOARD.x1 - 8, BOARD.walk, BOARD.x2 + 8, BOARD.walk, 8, 90, { fill: "#5a5f78", dark: "rgba(0,0,20,.45)", light: "rgba(200,205,240,.45)" });
    paint(ctx, hand([[BOARD.x1, BOARD.top], [BOARD.x2, BOARD.top - 1], [BOARD.x2 + 1, BOARD.bottom], [BOARD.x1 - 1, BOARD.bottom + 1]], { seed: 91, amp: 0.5 }), {
      fill: "#2b2245", dark: "rgba(0,0,0,.4)", light: "rgba(150, 120, 220, .35)", shadow: [5, 5], shine: [3, 3], line: 3,
    });
  }

  // Le talus vers la Forêt, avec son muret.
  function embankment(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(1118, 0, 200, H);
    ctx.clip();
    Ink.ground(ctx, land, { seed: 101, gems: false, vines: 0.2 });
    ctx.restore();
    const random = seeded(102);
    for (let y = STREET - 6; y < H; y += 14) {
      for (let x = 1108 + (y % 28 ? 7 : 0); x < 1136; x += 15) {
        paint(ctx, hand([[x, y], [x + 13, y - 1], [x + 14, y + 12], [x, y + 13]], { seed: x + y, amp: 0.8, round: 2 }), { ...STONE, fill: random() < 0.5 ? "#a99cb4" : "#b9adc2", shadow: [2, 2], shine: [1.5, 1.5], line: 1.8, heavy: false });
      }
    }
    Props.signpost(ctx, 1196, gy(1196), [{ text: "LA FORÊT", dir: 1, color: "#c8f0a0" }], { seed: 103 });
  }

  // Devant : réverbères (la lumière est animée).
  const LAMPS = [312, 884];
  function paintFront(ctx) {
    for (const x of LAMPS) {
      stroke(ctx, [[x, STREET + 8], [x, 540], [x + 4, 510], [x + 18, 498], [x + 30, 500]], { width: 9, color: INK, inner: "#3d4260", innerWidth: 5 });
      paint(ctx, hand([[x + 20, 498], [x + 42, 498], [x + 38, 510], [x + 24, 510]], { seed: x, amp: 0.3 }), { fill: "#2b2f48", line: 2.4 });
    }
  }

  // ---------- Ce qui bouge ----------

  const PIGEON = { body: "#9aa0b8", wing: "#6f7590", beak: "#ffb13b" };
  const PIGEONS = [
    Props.perchedBird([STUDIO.ridgeX + 14, STUDIO.ridge + 2], { flee: [-170, -130], back: [1000, 60], face: 1, colors: PIGEON }),
    Props.perchedBird([BOOTH.x2 - 10, BOOTH.roof - 9], { flee: [150, -140], back: [520, 40], colors: PIGEON }),
  ];

  // Qui se tient où : sur une surface donnée (à 4 px près), ou vient d'y atterrir.
  const standing = (crowd, x1, x2, y) => crowd.filter((p) => p.body.ground && p.body.x >= x1 && p.body.x <= x2 && Math.abs(p.body.y - y) < 4);
  const justLanded = (crowd, x1, x2, y, within = 0.35) => crowd.some((p) => p.body.x >= x1 && p.body.x <= x2 && Math.abs(p.body.y - y) < 4 && p.body.time - p.body.landed < within);

  // La grenouille du toit du Kafé, casque sur les oreilles.
  const FROGS = [WorldFrogs.create({ spots: [[1046, KAFE.roof], [1096, KAFE.roof], [1156, KAFE.roof]], range: [960, 1160], music: true, hat: "headphones", lines: ["le Kafé d'en bas il est trop bon", "monte sur le néon", "Immigré FM ça tape"] })];

  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    television(ctx, t);
    washers(ctx, t);
    espresso(ctx, t);
    fan(ctx, t);
    neon(ctx, t, crowd);
    onAir(ctx, t, crowd);
    waterDrip(ctx, t, crowd);
    clothesline(ctx, t, dt, crowd);
    awning(ctx, t, dt, crowd);
    bin(ctx, t, dt, crowd);
    manhole(ctx, t);
    scooter(ctx, t, crowd);
    for (const bird of PIGEONS) {
      bird.update(dt, t, crowd);
      bird.draw(ctx, t);
    }
  }

  // La télé du vieux monsieur : QVGDK en boucle, lumière bleue qui saute.
  function television(ctx, t) {
    const flicker = 0.75 + 0.25 * Math.sin(t * 13) * Math.sin(t * 5.3);
    ctx.save();
    ctx.fillStyle = "#1d2350";
    ctx.fillRect(159, 427, 25, 33);
    ctx.globalAlpha = flicker;
    if (!Maps.imageCover(ctx, IMG.qvgdk, 162, 436, 19, 15)) {
      ctx.fillStyle = "#6fa8ff";
      ctx.fillRect(162, 436, 19, 15);
    }
    const glow = ctx.createRadialGradient(171, 444, 2, 171, 444, 34);
    glow.addColorStop(0, `rgba(140, 190, 255, ${0.45 * flicker})`);
    glow.addColorStop(1, "rgba(140, 190, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(137, 410, 68, 68);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(161.5, 435.5, 20, 16);
  }

  // Hublots de la laverie : le linge tourne.
  function washers(ctx, t) {
    [470, 535, 600].forEach((x, i) => {
      const y = 634;
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, TAU);
      ctx.fillStyle = "#f2f4fa";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, TAU);
      ctx.fillStyle = "#5fa8e6";
      ctx.fill();
      ctx.clip();
      const spin = t * (3 + i) + i;
      ["#ff5c8a", "#ffd23e", "#8a5cf0"].forEach((color, k) => {
        const a = spin + (k * TAU) / 3;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 6, y + 4 + Math.sin(a) * 5, 6, 3.5, a, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      });
      ctx.fillStyle = "rgba(255, 255, 255, .45)";
      ctx.beginPath();
      ctx.ellipse(x - 5, y - 6, 5, 2.5, -0.6, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, TAU);
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  // Tasse de café : soucoupe, anse, café dedans.
  function cup(ctx, x, y, k = 1) {
    paint(ctx, [[x - 15 * k, y + 6 * k], [x + 15 * k, y + 6 * k], [x + 12 * k, y + 10 * k], [x - 12 * k, y + 10 * k]], { fill: "#f4f1fa", line: 2, heavy: false });
    ctx.beginPath();
    ctx.ellipse(x + 10 * k, y - 4 * k, 5 * k, 5.5 * k, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3.4 * k;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.6 * k;
    ctx.strokeStyle = "#f4f1fa";
    ctx.stroke();
    paint(ctx, [[x - 10 * k, y - 12 * k], [x + 10 * k, y - 12 * k], [x + 7 * k, y + 6 * k], [x - 7 * k, y + 6 * k]], { fill: "#f4f1fa", dark: "rgba(80, 60, 120, .25)", line: 2, heavy: false });
    ctx.fillStyle = "#5a3216";
    ctx.beginPath();
    ctx.ellipse(x, y - 11 * k, 8.4 * k, 2 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Machine à expresso dans la vitrine : chrome, deux becs, tasses, la vapeur monte quand elle coule.
  function espresso(ctx, t) {
    const x = 1026;
    ctx.save();
    const glow = ctx.createRadialGradient(x, 628, 4, x, 628, 64);
    glow.addColorStop(0, "rgba(255, 190, 90, .45)");
    glow.addColorStop(1, "rgba(255, 190, 90, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 64, 570, 128, 110);
    ctx.restore();
    // Le comptoir.
    paint(ctx, [[970, 652], [1084, 652], [1084, 664], [970, 664]], { fill: "#7a4520", dark: "rgba(40, 15, 0, .45)", line: 2.2, heavy: false });
    // Le corps chromé et son plateau à tasses.
    paint(ctx, [[x - 34, 604], [x + 34, 604], [x + 34, 652], [x - 34, 652]], { fill: "#c9ccd8", dark: "rgba(40, 45, 70, .4)", light: "rgba(255,255,255,.75)", shadow: [5, 0], shine: [3, 0], line: 2.4, heavy: false });
    paint(ctx, [[x - 30, 598], [x + 30, 598], [x + 30, 604], [x - 30, 604]], { fill: "#9aa0b8", line: 2, heavy: false });
    cup(ctx, x - 16, 594, 0.42);
    cup(ctx, x + 2, 594, 0.42);
    cup(ctx, x + 19, 594, 0.42);
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(x - 30, 612, 60, 7);
    ctx.font = '700 7px "Monde Oswald", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff6d8";
    ctx.fillText("KAFÉ", x, 616);
    // Manomètre.
    ctx.beginPath();
    ctx.arc(x, 630, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#fff6d8";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const needle = -2.2 + Math.sin(t * 0.9) * 0.4 + 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 630);
    ctx.lineTo(x + Math.cos(needle) * 5, 630 + Math.sin(needle) * 5);
    ctx.stroke();
    // Deux becs, deux tasses ; le café coule par moments.
    const pouring = (t % 7) < 3;
    for (const bx of [x - 20, x + 20]) {
      paint(ctx, [[bx - 6, 640], [bx + 6, 640], [bx + 4, 646], [bx - 4, 646]], { fill: "#3d4260", line: 1.6, heavy: false });
      if (pouring) {
        ctx.strokeStyle = "#5a3216";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, 646);
        ctx.lineTo(bx + Math.sin(t * 9) * 0.4, 651);
        ctx.stroke();
      }
      cup(ctx, bx, 657, 0.4);
    }
    // Vapeur au-dessus de la machine.
    if (pouring) {
      for (let i = 0; i < 3; i += 1) {
        const p = (t * 0.7 + i / 3) % 1;
        ctx.fillStyle = `rgba(255, 250, 240, ${(1 - p) * 0.45})`;
        ctx.beginPath();
        ctx.arc(x + 24 + Math.sin(t * 3 + i) * 4, 596 - p * 34, 3 + p * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hélice de l'extracteur : tourne vite quand il souffle.
  function fan(ctx, t) {
    const speed = ventOn(t) ? 30 : 6;
    const x = (VENT.x1 + VENT.x2) / 2;
    const y = (VENT.top + KAFE.roof) / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, TAU);
    ctx.fillStyle = "#2b2f48";
    ctx.fill();
    ctx.rotate(t * speed);
    ctx.strokeStyle = "#c9ccd8";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(TAU / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(7, 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Néon KAFPOINTS : une lettre grésille ; tout s'allume (et ça pleut des pièces) quand on monte dessus.
  const NEON = "KAFPOINTS";
  let neonFull = 0;
  let neonLit = false;
  function neon(ctx, t, crowd) {
    const up = standing(crowd, BOARD.x1 - 6, BOARD.x2 + 6, BOARD.walk).length + standing(crowd, BOARD.x1, BOARD.x2, BOARD.top).length;
    if (up && !neonLit) sfx("coin", (BOARD.x1 + BOARD.x2) / 2, BOARD.top);
    neonLit = Boolean(up);
    neonFull += ((up ? 1 : 0) - neonFull) * 0.08;
    ctx.save();
    ctx.font = '700 38px "Monde Oswald", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const widths = [...NEON].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + (NEON.length - 1) * 2;
    let cursor = (BOARD.x1 + BOARD.x2) / 2 - total / 2;
    const y = (BOARD.top + BOARD.bottom) / 2 + 2;
    [...NEON].forEach((ch, i) => {
      const cx = cursor + widths[i] / 2;
      cursor += widths[i] + 2;
      // Le « I » est fatigué : il grésille, sauf quand quelqu'un est là.
      const broken = i === 5 && neonFull < 0.5;
      const buzz = broken ? (Math.sin(t * 31) * Math.sin(t * 7.7) > 0.2 ? 1 : 0.12) : 1;
      const on = buzz * (0.75 + 0.25 * neonFull);
      ctx.shadowColor = i < 3 ? "#ff5cc8" : "#5ce8ff";
      ctx.shadowBlur = 14 * on + 10 * neonFull;
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(20, 10, 40, ${0.6 + 0.4 * (1 - on)})`;
      ctx.strokeText(ch, cx, y);
      ctx.fillStyle = i < 3 ? `rgba(255, ${140 + 80 * on}, 230, ${0.25 + 0.75 * on})` : `rgba(${150 + 80 * on}, 250, 255, ${0.25 + 0.75 * on})`;
      ctx.fillText(ch, cx, y);
    });
    ctx.restore();
    if (neonFull > 0.3) {
      for (let i = 0; i < 6; i += 1) {
        const p = (t * 0.7 + i / 6) % 1;
        const x = BOARD.x1 + 14 + ((i * 53) % (BOARD.x2 - BOARD.x1 - 28));
        Art.kafCoin(ctx, x + Math.sin(t * 3 + i) * 6, BOARD.top - 10 - p * 60, 6 * neonFull);
        if (p < 0.2) sparkle(ctx, x, BOARD.top - 8, 5 * neonFull);
      }
    }
  }

  // ON AIR : le panneau clignote en rouge en permanence (la radio tourne) ; plus vite quand quelqu'un monte à l'antenne.
  let airOn = 0;
  function onAir(ctx, t, crowd) {
    const up = crowd.some((p) => p.body.x >= NEST.x1 - 10 && p.body.x <= NEST.x2 + 10 && p.body.y < 268 && (p.body.climb || Math.abs(p.body.y - NEST.y) < 4));
    airOn += ((up ? 1 : 0) - airOn) * 0.1;
    const x = STUDIO.ridgeX;
    const y = 466;
    const period = 1.3 - airOn * 0.7;
    const lit = clamp((0.5 + 0.5 * Math.cos((t / period) * TAU) - 0.3) * 3, 0, 1);
    const sign = [[x - 42, y - 14], [x + 42, y - 15], [x + 43, y + 14], [x - 41, y + 15]];
    paint(ctx, sign, { fill: "#5a2730", dark: "rgba(0,0,0,.35)", light: "rgba(255,200,200,.35)", shadow: [3, 3], shine: [2, 2], line: 2.6 });
    if (lit > 0.01) {
      ctx.save();
      ctx.globalAlpha = lit;
      paint(ctx, sign, { fill: "#ee2a35", dark: "rgba(0,0,0,.25)", light: "rgba(255,220,220,.5)", shadow: [0, 0], shine: [2, 2], line: 2.6 });
      const glow = ctx.createRadialGradient(x, y, 6, x, y, 90 + airOn * 30);
      glow.addColorStop(0, `rgba(255, 50, 60, ${0.32 + 0.2 * airOn})`);
      glow.addColorStop(1, "rgba(255, 50, 60, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 120, y - 120, 240, 240);
      ctx.restore();
    }
    Ink.signText(ctx, "ON AIR", x, y + 1, { size: 17, color: lit > 0.5 ? "#fff6d8" : "#a8737a", seed: 73 });
    // Lampe du mât : clignote toujours, ondes radio quand c'est en direct.
    const blink = (t % 1.4) < 0.5 || airOn > 0.5;
    ctx.beginPath();
    ctx.arc(x, 88, 5, 0, TAU);
    ctx.fillStyle = blink ? "#ff4d4d" : "#6a2a2a";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (blink) {
      const halo = ctx.createRadialGradient(x, 88, 2, x, 88, 22);
      halo.addColorStop(0, "rgba(255, 80, 80, .6)");
      halo.addColorStop(1, "rgba(255, 80, 80, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(x - 22, 66, 44, 44);
    }
    if (airOn > 0.3) {
      for (let i = 0; i < 3; i += 1) {
        const p = (t * 0.8 + i / 3) % 1;
        ctx.beginPath();
        ctx.arc(x, 88, 12 + p * 70, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.strokeStyle = `rgba(255, 120, 140, ${(1 - p) * 0.7 * airOn})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  // Le château d'eau goutte ; s'il reçoit quelqu'un sur le toit, il éclabousse.
  let splashAt = -10;
  function waterDrip(ctx, t, crowd) {
    const p = (t % 1.8) / 1.8;
    const x = 540;
    if (p < 0.7) {
      const y = TANK.bottom + 2 + (p / 0.7) ** 2 * (LOW.roof - TANK.bottom - 4);
      ctx.beginPath();
      ctx.ellipse(x, y, 2.4, 3.4, 0, 0, TAU);
      ctx.fillStyle = "#8fd8ff";
      ctx.fill();
    } else {
      const k = (p - 0.7) / 0.3;
      ctx.strokeStyle = `rgba(150, 220, 255, ${1 - k})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, LOW.roof - 1, 4 + k * 10, 1.5 + k * 2, 0, Math.PI, TAU);
      ctx.stroke();
    }
    if (justLanded(crowd, TANK.x1, TANK.x2, TANK.top, 0.05) && t - splashAt > 0.3) {
      splashAt = t;
      sfx("plop", 506, TANK.top);
    }
    const since = t - splashAt;
    if (since < 0.6) {
      for (let i = 0; i < 7; i += 1) {
        const a = -Math.PI * (0.15 + (i / 6) * 0.7);
        const r = since * 160;
        ctx.beginPath();
        ctx.arc(506 + Math.cos(a) * r * 0.9, TANK.top - 2 + Math.sin(a) * r + since * since * 500, 2.4, 0, TAU);
        ctx.fillStyle = `rgba(150, 220, 255, ${1 - since / 0.6})`;
        ctx.fill();
      }
    }
  }

  // Corde à linge : elle ploie sous les pieds, le linge danse au vent et quand on passe.
  const CLOTHES = [
    { x: 576, kind: "shirt", color: "#8a5cf0", w: 26, h: 24 },
    { x: 604, kind: "sock", color: "#ffd23e", w: 9, h: 18 },
    { x: 616, kind: "sock", color: "#ff5c8a", w: 9, h: 18 },
    { x: 642, kind: "towel", color: "#5fd0c8", w: 22, h: 30 },
    { x: 672, kind: "shirt", color: "#ff8a3d", w: 24, h: 22 },
  ].map((c) => ({ ...c, swing: 0, v: 0 }));
  const lineAt = (x) => {
    for (let i = 1; i < LINE.length; i += 1) if (x <= LINE[i][0]) return lerp(LINE[i - 1][1], LINE[i][1], (x - LINE[i - 1][0]) / (LINE[i][0] - LINE[i - 1][0]));
    return LINE[LINE.length - 1][1];
  };
  let sag = 0;
  let sagX = 620;
  let sagV = 0;
  function clothesline(ctx, t, dt, crowd) {
    // La corde descend un peu sous celui qui marche dessus (2 px : on reste les pieds dessus).
    const walker = crowd.find((p) => p.body.ground && p.body.x > LINE[0][0] + 4 && p.body.x < LINE[LINE.length - 1][0] - 2 && Math.abs(p.body.y - lineAt(p.body.x)) < 4);
    const target = walker ? 3 : 0;
    sagV += ((target - sag) * 60 - sagV * 6) * dt;
    sag += sagV * dt;
    if (walker) sagX = walker.body.x;
    const points = [];
    for (let x = LINE[0][0]; x <= LINE[LINE.length - 1][0]; x += 6) {
      const k = Math.max(0, 1 - Math.abs(x - sagX) / 70);
      points.push([x, lineAt(x) + sag * k * k * (3 - 2 * k)]);
    }
    for (const c of CLOTHES) {
      const push = walker && Math.abs(walker.body.x - c.x) < 22 ? walker.body.vx * 0.002 : 0;
      c.v += (-c.swing * 30 - c.v * 2.5 + push * 60) * dt;
      c.swing += c.v * dt;
      const wind = Math.sin(t * 1.3 + c.x * 0.05) * 0.08 + Math.sin(t * 3.1 + c.x) * 0.03;
      const k = Math.max(0, 1 - Math.abs(c.x - sagX) / 70);
      const y = lineAt(c.x) + sag * k * k * (3 - 2 * k);
      ctx.save();
      ctx.translate(c.x, y + 1);
      ctx.rotate(c.swing + wind);
      cloth(ctx, c);
      ctx.restore();
    }
    stroke(ctx, points, { width: 3.4, color: INK, inner: "#f2ead8", innerWidth: 1.4 });
    for (const c of CLOTHES) {
      const y = lineAt(c.x);
      for (const dx of c.kind === "sock" ? [0] : [-c.w / 2 + 3, c.w / 2 - 3]) {
        ctx.fillStyle = "#c98a4a";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.fillRect(c.x + dx - 1.5, y - 3, 3, 7);
        ctx.strokeRect(c.x + dx - 1.5, y - 3, 3, 7);
      }
    }
  }

  function cloth(ctx, c) {
    const { w, h, color } = c;
    let shape;
    if (c.kind === "shirt") {
      shape = [[-w / 2, 0], [w / 2, 0], [w / 2 + 6, 7], [w / 2 - 1, 10], [w / 2 - 2, h], [-w / 2 + 2, h], [-w / 2 + 1, 10], [-w / 2 - 6, 7]];
    } else if (c.kind === "sock") {
      shape = [[-w / 2, 0], [w / 2, 0], [w / 2, h - 5], [w / 2 + 6, h - 2], [w / 2 + 5, h + 2], [-w / 2, h + 1]];
    } else {
      shape = [[-w / 2, 0], [w / 2, 0], [w / 2 - 1, h], [-w / 2 + 1, h]];
    }
    paint(ctx, Ink.soften(shape, 1), {
      fill: color, dark: "rgba(0, 0, 40, .3)", light: "rgba(255, 255, 255, .4)", shadow: [3, 3], shine: [2, 2], line: 2,
      texture: c.kind === "towel" ? (g) => { g.fillStyle = "rgba(255,255,255,.55)"; for (let y = 6; y < h; y += 8) g.fillRect(-w / 2, y, w, 3); }
        : c.kind === "shirt" ? (g) => { Art.heart(g, 0, h * 0.5, 9); g.fillStyle = "rgba(255,255,255,.75)"; g.fill(); } : undefined,
    });
  }

  // Store du Kafé : on y saute, il s'enfonce et rebondit doucement.
  let awnDip = 0;
  let awnV = 0;
  function awning(ctx, t, dt, crowd) {
    if (justLanded(crowd, AWNING.x1, AWNING.x2, AWNING.y, 0.04)) awnV += 60;
    awnV += (-awnDip * 260 - awnV * 9) * dt;
    awnDip += awnV * dt;
    const d = Math.max(-2, Math.min(6, awnDip));
    const { x1, x2, y } = AWNING;
    const top = [[x1 - 4, y - 4], [x2 + 4, y - 4]];
    const front = y + 16 + d;
    const shape = [...top, [x2 + 10, front], [x1 - 10, front]];
    paint(ctx, shape, {
      fill: "#fff3e6", dark: "rgba(120, 20, 20, .3)", shadow: [0, 4], line: 2.6,
      texture: (c) => {
        c.fillStyle = "#e53c3c";
        for (let x = x1 - 12; x < x2 + 12; x += 20) {
          c.beginPath();
          c.moveTo(x, y - 4);
          c.lineTo(x + 10, y - 4);
          c.lineTo(x + 10 + (x - (x1 + x2) / 2) * 0.05, front);
          c.lineTo(x + (x - (x1 + x2) / 2) * 0.05, front);
          c.fill();
        }
      },
    });
    // Lambrequin festonné avec le nom.
    const valance = [[x1 - 10, front], [x2 + 10, front]];
    for (let x = x2 + 10; x >= x1 - 10; x -= 17) valance.push([x, front + 13], [x - 8.5, front + 16], [x - 17, front + 13]);
    paint(ctx, valance, { fill: "#e53c3c", dark: "rgba(80, 0, 0, .35)", shadow: [0, 3], line: 2.4 });
    Ink.signText(ctx, "KAFÉ CHEZ KAF", (x1 + x2) / 2, front + 8, { size: 12, color: "#fff6d8", seed: 92, line: 2.6 });
  }

  // Benne : le couvercle claque quand on atterrit dessus.
  let clangAt = -10;
  function bin(ctx, t, dt, crowd) {
    if (justLanded(crowd, BIN.x1, BIN.x2, BIN.top, 0.04) && t - clangAt > 0.3) {
      clangAt = t;
      sfx("clong", (BIN.x1 + BIN.x2) / 2, BIN.top);
    }
    const since = t - clangAt;
    const lift = since < 0.5 ? Math.sin(since * 30) * (0.5 - since) * 6 : 0;
    paint(ctx, hand([[BIN.x1 + 2, BIN.top + 6], [BIN.x2 - 2, BIN.top + 5], [BIN.x2, STREET + 2], [BIN.x1, STREET + 3]], { seed: 93, amp: 0.6 }), {
      fill: "#3f8f5a", dark: "rgba(0, 40, 10, .45)", light: "rgba(180, 255, 200, .35)", shadow: [6, 0], shine: [3, 0], line: 2.8,
      texture: (c) => { c.strokeStyle = "rgba(0, 40, 10, .35)"; c.lineWidth = 2; for (let x = BIN.x1 + 12; x < BIN.x2; x += 12) { c.beginPath(); c.moveTo(x, BIN.top + 10); c.lineTo(x, STREET - 4); c.stroke(); } },
    });
    for (const x of [BIN.x1 + 8, BIN.x2 - 8]) {
      ctx.beginPath();
      ctx.arc(x, STREET + 2, 4, 0, TAU);
      ctx.fillStyle = "#2b2f48";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(BIN.x1, BIN.top + 4);
    ctx.rotate(-Math.abs(lift) * 0.02);
    paint(ctx, [[-3, -4 - Math.abs(lift)], [BIN.x2 - BIN.x1 + 3, -4], [BIN.x2 - BIN.x1 + 4, 3], [-4, 3]], { fill: "#2f6e45", dark: "rgba(0,0,0,.35)", shadow: [0, 3], line: 2.4 });
    ctx.restore();
    if (since < 0.7) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (0.7 - since) * 3);
      Ink.signText(ctx, "CLONG !", (BIN.x1 + BIN.x2) / 2, BIN.top - 30 - since * 30, { size: 14, color: "#c8f0a0", seed: 94 });
      ctx.restore();
    }
  }

  // Couvercle de la bouche d'égout : il saute quand la vapeur monte.
  function manhole(ctx, t) {
    const active = manholeOn(t);
    const lift = active ? 5 + Math.abs(Math.sin(t * 40)) * 4 : 0;
    ctx.beginPath();
    ctx.ellipse(MANHOLE.x, STREET + 4 - lift, 24, 5.5, active ? Math.sin(t * 23) * 0.05 : 0, 0, TAU);
    ctx.fillStyle = "#5a5f78";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = "rgba(20, 20, 40, .5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(MANHOLE.x, STREET + 4 - lift, 14, 3, 0, 0, TAU);
    ctx.stroke();
  }

  // Le livreur de Kaf'Livraison passe de temps en temps ; il klaxonne si on est sur son chemin.
  let honkAt = -10;
  function scooter(ctx, t, crowd) {
    const lap = (t % 30) / 30;
    if (lap > 0.22) return;
    const x = -80 + (lap / 0.22) * (W + 160);
    const y = STREET + 2;
    const bump = Math.abs(Math.sin(t * 18)) * 1.2;
    ctx.save();
    ctx.translate(x, y - bump);
    // Phare devant.
    const beam = ctx.createLinearGradient(30, 0, 150, 0);
    beam.addColorStop(0, "rgba(255, 240, 180, .45)");
    beam.addColorStop(1, "rgba(255, 240, 180, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(30, -22);
    ctx.lineTo(150, -40);
    ctx.lineTo(150, 0);
    ctx.closePath();
    ctx.fill();
    for (const wx of [-22, 22]) {
      ctx.beginPath();
      ctx.arc(wx, -8, 8, 0, TAU);
      ctx.fillStyle = "#2b2f48";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    paint(ctx, [[-30, -14], [-10, -20], [14, -20], [26, -34], [32, -34], [30, -14], [20, -8], [-26, -8]], { fill: "#5ce8ff", dark: "rgba(0, 60, 90, .4)", light: "rgba(255,255,255,.5)", shadow: [0, 3], shine: [0, 2], line: 2.4 });
    // Le livreur : une petite boule casquée.
    paint(ctx, Ink.soften([[-14, -20], [6, -20], [8, -40], [-4, -50], [-16, -40]], 2), { fill: "#ffb36b", dark: "rgba(140, 60, 0, .35)", shadow: [3, 3], line: 2.2 });
    paint(ctx, Ink.soften([[-16, -42], [-4, -54], [10, -44], [-4, -42]], 2), { fill: "#e53c3c", line: 2.2 });
    ctx.fillStyle = INK;
    ctx.fillRect(1, -38, 2.4, 3.4);
    // Caisse de livraison.
    paint(ctx, [[-40, -46], [-16, -46], [-16, -18], [-40, -18]], { fill: "#ffd23e", dark: "rgba(140, 80, 0, .35)", shadow: [3, 3], line: 2.4 });
    ctx.font = '700 9px "Monde Oswald", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = INK;
    ctx.fillText("KAF", -28, -29);
    ctx.restore();
    const ahead = crowd.some((p) => p.body.y > STREET - 6 && p.body.x - x > 30 && p.body.x - x < 140);
    if (ahead && t - honkAt > 3) {
      honkAt = t;
      sfx("honk", x, y);
    }
    if (ahead) Ink.signText(ctx, "POUET POUET", x + 10, y - 76, { size: 14, color: "#fff6d8", seed: 95, tilt: -0.05 });
  }

  // ---------- Devant : vapeur, lumière des réverbères ----------

  function steam(ctx, t, x, base, height, active, tint, seed) {
    const n = active ? 9 : 3;
    for (let i = 0; i < n; i += 1) {
      const p = (t * (active ? 1.6 : 0.4) + i / n + seed) % 1;
      const r = (active ? 10 : 5) + p * (active ? 26 : 12);
      const y = base - p * (active ? height : height * 0.25);
      const wob = Math.sin(t * 2 + i * 1.7 + seed * 10) * (4 + p * 12);
      ctx.beginPath();
      ctx.arc(x + wob, y, r, 0, TAU);
      ctx.fillStyle = `rgba(${tint}, ${(1 - p) * (active ? 0.55 : 0.25)})`;
      ctx.fill();
    }
  }

  // La vapeur siffle quand un jet se met à souffler.
  const jetsOn = launchers.map(() => false);
  function hissing(t) {
    launchers.forEach((jet, i) => {
      const on = jet.active(t);
      if (on && !jetsOn[i]) sfx("steam", (jet.x1 + jet.x2) / 2, jet.y2);
      jetsOn[i] = on;
    });
  }

  function animateFront(ctx, t, crowd) {
    hissing(t);
    steam(ctx, t, MANHOLE.x, STREET, 300, manholeOn(t), "235, 235, 250", 0.1);
    steam(ctx, t, (VENT.x1 + VENT.x2) / 2, VENT.top, 220, ventOn(t), "240, 225, 205", 0.4);
    steam(ctx, t, (CHIMNEY.x1 + CHIMNEY.x2) / 2, CHIMNEY.top - 4, 240, chimneyOn(t), "225, 225, 240", 0.7);
    // L'odeur du café qui s'échappe de l'extracteur : des grains qui montent.
    if (ventOn(t)) {
      for (let i = 0; i < 2; i += 1) {
        const p = (t * 1.1 + i / 2) % 1;
        const bx = (VENT.x1 + VENT.x2) / 2 + Math.sin(t * 4 + i * 2) * 8;
        const by = VENT.top - 26 - p * 150;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.translate(bx, by);
        ctx.rotate(t * 2 + i);
        ctx.fillStyle = "#6b3e1f";
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(-2.5, 0, 0, 6);
        ctx.stroke();
        ctx.restore();
      }
    }
    LAMPS.forEach((x, i) => {
      const flicker = i === 1 && Math.sin(t * 17) * Math.sin(t * 2.3) > 0.85 ? 0.4 : 1;
      const cx = x + 31;
      const glow = ctx.createRadialGradient(cx, 512, 4, cx, 512, 130);
      glow.addColorStop(0, `rgba(255, 220, 140, ${0.5 * flicker})`);
      glow.addColorStop(1, "rgba(255, 220, 140, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 130, 382, 260, 260);
      ctx.beginPath();
      ctx.moveTo(cx - 10, 510);
      ctx.lineTo(cx + 10, 510);
      ctx.lineTo(cx + 60, STREET + 6);
      ctx.lineTo(cx - 60, STREET + 6);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 220, 140, ${0.12 * flicker})`;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 511, 9, 3.4, 0, 0, TAU);
      ctx.fillStyle = `rgba(255, 245, 200, ${flicker})`;
      ctx.fill();
    });
  }

  Maps.define({
    id: "toits",
    name: "Les Toits",
    spawn: { x: 1236, y: gy(1236) - 2 },
    surfaces,
    climbs,
    launchers,
    // L'antenne du Studio Immigré émet Immigré FM, seulement pour qui s'y colle (le mât, du faîte à la pointe).
    radios: [{ x: STUDIO.ridgeX, y: 100, y2: STUDIO.ridge, full: 40, range: 170 }],
    exits: [
      { side: "right", to: "foret", spawn: { x: 44, y: 524, d: 1 } },
      { to: "plateau", door: { x: BOOTH.door, y: OLD.terrace, w: 36 }, spawn: { x: 80, y: 630, d: 1 } },
    ],
    sky: { bottom: 640 },
    paintSky,
    animateSky,
    paintBack,
    paintFront,
    animate,
    animateFront,
  });
})();
