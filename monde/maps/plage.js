/* La Plage — à droite de Kafville. Coucher de soleil sur la mer, le Kaf'Bar et son palmier qui
   traverse le toit, le ponton et son plongeoir, le pédalo Keur Keur, le fauteuil de QVGDK englouti
   avec son buzzer, la falaise et le Micro-Phare « IMMIGRÉ FM ».
   Chemins : tabouret → comptoir → toit → tronc → palmier ; parasol (rebond) → palmier ;
   ponton → échelle → grand plongeoir ; tremplin (rebond) → pédalo → toboggan ;
   mer → échelle de corde → falaise → échelle du phare → galerie → sommet du micro. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const P = window.WorldPhysics;
  const { WOOD, post, board, railing, ladder, near, note, sparkle } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, tube, spline, terrain, ledge, stroke, vertical, circlesPath, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const land = terrain([[-40, 552], [20, 550], [80, 555], [150, 561], [240, 565], [320, 565], [372, 559], [420, 548], [452, 546], [490, 554], [530, 569], [560, 586], [590, 604], [630, 632], [680, 664], [740, 690], [800, 706], [870, 710], [930, 708], [980, 698], [1016, 680], [1040, 656], [1052, 620], [1060, 578], [1068, 536], [1080, 504], [1100, 486], [1140, 476], [1200, 470], [1320, 466]]);
  const gy = land.heightAt;

  const HORIZON = 440;
  const SEA_Y = 592;
  const SEA = { x1: 0, x2: 0, y: SEA_Y, bottom: 760 };
  { let x = 420; while (gy(x) <= SEA_Y) x += 1; SEA.x1 = x; }
  { let x = 1100; while (gy(x) <= SEA_Y) x -= 1; SEA.x2 = x; }

  const ROOF_L = [[60, 430], [198, 342]];
  const ROOF_R = [[198, 342], [336, 430]];
  const BAR = { x1: 84, x2: 316, beam: 448, counter: 520, cx1: 116, cx2: 284 };
  const roofY = (x) => (x < 198 ? lerp(430, 342, (x - 60) / 138) : lerp(342, 430, (x - 198) / 138));
  const CROWN = [[204, 270], [236, 262], [268, 270]];
  const STOOLS = [146, 200, 254];
  const PARASOL = { x: 400, top: 440, half: 50 };
  const TRANSAT = { x1: 346, x2: 388 };
  const SCULPT = { x: 458 };
  const PIER = { x1: 478, x2: 802, y: 548 };
  const BOLLARD = { x: 604, top: 516 };
  const TOWER = { x1: 704, x2: 728, board: 392, end: 816 };
  const SPRING = { x1: 758, x2: 806, y: 545 };
  const PEDALO = { x: 916, y: 584 };
  const HOTSEAT = { x: 860, y: gy(860) - 23 };
  const BUZZER = { x: 760, y: gy(760) - 20 };
  const LANDING = { x1: 1002, x2: 1100, y: 486 };
  const PHARE = { x: 1196, base: gy(1196), gallery: 300, head: 266 };

  // Le pédalo dérive et tangue (horloge commune : tout le monde le voit au même endroit).
  const pedaloMove = (t) => [Math.sin(t * 0.5) * 10, Math.sin(t * 1.3) * 3];
  const pedal = (x1, x2, y1, y2, extra = {}) => ({ x1: PEDALO.x + x1, x2: PEDALO.x + x2, y1: PEDALO.y + y1, y2: PEDALO.y + y2, move: pedaloMove, ...extra });
  const SLIDE = [[24, -34], [40, -29], [56, -18], [70, -7], [82, -1]];

  const parasolSurface = { x1: PARASOL.x - 48, x2: PARASOL.x + 48, y1: 446, y2: 446, bounce: 1120 };
  const springSurface = { x1: SPRING.x1, x2: SPRING.x2, y1: SPRING.y, y2: SPRING.y, bounce: 1180 };
  const crownSurfaces = ledge(CROWN);
  const hotSeat = { x1: HOTSEAT.x - 14, x2: HOTSEAT.x + 14, y1: HOTSEAT.y, y2: HOTSEAT.y, seat: true };
  const buzzer = { x1: BUZZER.x - 15, x2: BUZZER.x + 15, y1: BUZZER.y, y2: BUZZER.y };

  const surfaces = [
    ...land.surfaces,
    ...ledge(ROOF_L),
    ...ledge(ROOF_R),
    ...STOOLS.map((x) => ({ x1: x - 13, x2: x + 13, y1: gy(x) - 30, y2: gy(x) - 30, seat: true })),
    ...crownSurfaces,
    parasolSurface,
    { x1: TRANSAT.x1, x2: TRANSAT.x2, y1: gy(TRANSAT.x1) - 13, y2: gy(TRANSAT.x2) - 13, seat: true },
    { x1: PIER.x1, x2: PIER.x2, y1: PIER.y, y2: PIER.y },
    { x1: BOLLARD.x - 8, x2: BOLLARD.x + 8, y1: BOLLARD.top, y2: BOLLARD.top },
    { x1: TOWER.x1 - 4, x2: TOWER.end, y1: TOWER.board, y2: TOWER.board },                   // grand plongeoir
    springSurface,
    pedal(-50, 46, 0, 0),                                                                     // pont du pédalo
    pedal(-40, -14, -12, -12, { seat: true }),                                                // siège
    pedal(4, 24, -34, -34),                                                                   // haut du toboggan
    ...SLIDE.slice(1).map(([x, y], i) => pedal(SLIDE[i][0], x, SLIDE[i][1], y, { slide: true })),
    hotSeat,
    buzzer,
    { x1: LANDING.x1, x2: LANDING.x2, y1: LANDING.y, y2: LANDING.y },
    { x1: 1140, x2: 1262, y1: PHARE.gallery, y2: PHARE.gallery },
    { x1: PHARE.x - 12, x2: PHARE.x + 12, y1: PHARE.head - 26, y2: PHARE.head - 26 },        // sommet du micro
  ];

  const climbs = [
    { x1: 214, x2: 242, y1: 266, y2: 384 },                     // tronc du palmier au-dessus du toit
    { x1: TOWER.x1, x2: TOWER.x2, y1: TOWER.board, y2: PIER.y }, // échelle du plongeoir
    { x1: 1010, x2: 1038, y1: LANDING.y, y2: 660 },             // échelle de corde
    { x1: 1234, x2: 1258, y1: PHARE.gallery, y2: gy(1246) + 2 }, // échelle du phare
  ];

  // ---------- Ciel ----------

  // Le ciel et le soleil suivent l'heure réelle (sky.js, teintes de jour dans SKY) ; ici la côte, l'îlot et la mer.
  const SKY = { colors: ["#3b6fd6", "#7fb0ee", "#ffbf8e", "#ffdca8"], bottom: HORIZON };
  function paintSky(ctx) {
    // Côte lointaine à gauche, îlot à droite (sans contour : c'est loin).
    const coast = spline([[-40, 420], [40, 404], [130, 396], [220, 408], [320, 424], [420, 441]], 10);
    ctx.beginPath();
    coast.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(420, 444);
    ctx.lineTo(-40, 444);
    ctx.closePath();
    ctx.fillStyle = "#a08fd0";
    ctx.fill();
    // Petites maisons de Kafville au loin, et l'antenne du studio.
    const houses = [[150, 398, "#ffb38a"], [170, 395, "#ff8fae"], [190, 399, "#ffe08a"]];
    for (const [x, y, color] of houses) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 12, 9);
      ctx.fillStyle = "#c9665a";
      ctx.beginPath();
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x + 6, y - 6);
      ctx.lineTo(x + 14, y);
      ctx.fill();
    }
    ctx.strokeStyle = "#7a6aa8";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(176, 389);
    ctx.lineTo(178, 376);
    ctx.stroke();
    const isle = spline([[860, 441], [890, 428], [930, 418], [968, 424], [1004, 441]], 8);
    ctx.beginPath();
    isle.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = "#9a86c4";
    ctx.fill();
    stroke(ctx, [[938, 421], [941, 404], [946, 396]], { width: 2, color: "#8270b0" });
    ctx.fillStyle = "#8270b0";
    for (const a of [-2.6, -1.9, -1.2, -0.5]) {
      ctx.beginPath();
      ctx.ellipse(946 + Math.cos(a) * 7, 396 + Math.sin(a) * 4, 7, 2, a, 0, TAU);
      ctx.fill();
    }
    // Mer au loin.
    // Elle s'éclaircit vers le bas jusqu'à la couleur de l'eau où l'on nage : pas de coupure à la surface.
    ctx.fillStyle = vertical(ctx, HORIZON, SEA_Y, [[0, "#7c8fd0"], [0.45, "#4f9ad6"], [1, "#46b9e2"]]);
    ctx.fillRect(0, HORIZON, W, H - HORIZON);
    ctx.fillStyle = "rgba(255, 236, 200, .8)";
    ctx.fillRect(0, HORIZON - 0.5, W, 1.5);
  }

  const CLOUDS = [
    { x: 160, y: 120, s: 0.85, speed: 5, seed: 31 },
    { x: 560, y: 70, s: 1.05, speed: 3.5, seed: 37 },
    { x: 980, y: 150, s: 0.75, speed: 7, seed: 41 },
    { x: 780, y: 250, s: 0.5, speed: 9, seed: 43 },
  ];
  const CLOUD_STYLE = { fill: "#fff1ee", dark: "rgba(255, 150, 160, .5)", ink: "rgba(190, 100, 130, .5)" };

  function animateSky(ctx, t) {
    // Reflet qui scintille sur la mer, sous le soleil le jour, sous la lune la nuit.
    const sky = window.WorldSky?.state();
    const shine = !sky ? { x: 640, a: 1, color: "255, 226, 160" }
      : sky.light > 0.25 ? { x: sky.sun.x, a: sky.light * (0.5 + sky.warm), color: "255, 226, 160" }
      : sky.moon ? { x: sky.moon.x, a: 1.3 * (1 - sky.light), color: "225, 235, 255" } : null;
    if (shine && shine.x > -60 && shine.x < W + 60) {
      for (let i = 0; i < 12; i += 1) {
        const y = HORIZON + 5 + i * 12;
        const w = 26 + i * 8 + Math.sin(t * 2.2 + i * 1.7) * 6;
        const x = shine.x + Math.sin(t * 1.4 + i * 2.3) * 8;
        ctx.fillStyle = `rgba(${shine.color}, ${Math.max(0, (0.55 - i * 0.035 + Math.sin(t * 3 + i) * 0.08) * Math.min(1, shine.a))})`;
        ctx.fillRect(x - w / 2, y, w, 2.2);
      }
    }
    // Voilier doré qui traverse au loin.
    const bx = ((t * 6) % (W + 200)) - 100;
    sailboat(ctx, bx, HORIZON + 6 + Math.sin(t * 1.2) * 0.8, t);
    for (const cloud of CLOUDS) {
      const x = ((cloud.x + t * cloud.speed) % (W + 320)) - 160;
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, ...CLOUD_STYLE });
    }
    // Mouettes lointaines.
    for (let i = 0; i < 3; i += 1) {
      const x = ((t * (14 + i * 5) + i * 420) % (W + 100)) - 50;
      const y = 180 + i * 40 + Math.sin(t * 0.8 + i) * 14;
      const flap = Math.sin(t * 6 + i * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - flap);
      ctx.quadraticCurveTo(x - 4, y - 5, x, y);
      ctx.quadraticCurveTo(x + 4, y - 5, x + 9, y - flap);
      ctx.strokeStyle = "rgba(70, 60, 110, .7)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function sailboat(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.2) * 0.04);
    ctx.fillStyle = "#5a3e7a";
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(14, -4);
    ctx.lineTo(9, 1);
    ctx.lineTo(-10, 1);
    ctx.fill();
    ctx.fillStyle = "#ffd23e";
    ctx.beginPath();
    ctx.moveTo(-1, -6);
    ctx.lineTo(-1, -30);
    ctx.lineTo(12, -7);
    ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath();
    ctx.moveTo(-3, -7);
    ctx.lineTo(-3, -24);
    ctx.lineTo(-12, -7);
    ctx.fill();
    ctx.restore();
  }

  // ---------- Décor fixe ----------

  const SAND = { top: "#f6dc9c", bottom: "#d9a95f" };
  const ROCK = { fill: "#d9a46c", dark: "rgba(110, 55, 20, .5)", light: "rgba(255, 230, 180, .5)" };
  const BAMBOO = { fill: "#e0b763", dark: "rgba(120, 70, 10, .45)", light: "rgba(255, 245, 200, .55)" };

  function paintBack(ctx) {
    underwater(ctx);
    sand(ctx);
    cliff(ctx);
    palmTrunk(ctx);
    bar(ctx);
    parasolPole(ctx);
    transat(ctx);
    sculpture(ctx);
    pier(ctx);
    tower(ctx);
    landingDeck(ctx);
    phare(ctx);
    seabed(ctx);
    hotSeatChair(ctx);
    buzzerBase(ctx);
  }

  // Le bleu sous la surface (l'eau translucide est dessinée devant les personnages).
  function underwater(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(SEA.x1 - 4, SEA_Y);
    land.samples.filter(([x]) => x >= SEA.x1 - 4 && x <= SEA.x2 + 4).forEach(([x, y]) => ctx.lineTo(x, Math.max(SEA_Y, y)));
    ctx.lineTo(SEA.x2 + 4, SEA_Y);
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, SEA_Y, 720, [[0, "#40b8de"], [0.5, "#2386b8"], [1, "#16568a"]]);
    ctx.fill();
    ctx.clip();
    // Rayons de lumière qui descendent en biais.
    for (const [x, w] of [[640, 26], [760, 40], [900, 30], [990, 22]]) {
      ctx.beginPath();
      ctx.moveTo(x, SEA_Y);
      ctx.lineTo(x + w, SEA_Y);
      ctx.lineTo(x + w + 70, 720);
      ctx.lineTo(x + 40, 720);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, SEA_Y, 720, [[0, "rgba(255, 255, 220, .16)"], [1, "rgba(255, 255, 220, 0)"]]);
      ctx.fill();
    }
    // Rochers lointains, sans contour.
    ctx.fillStyle = "rgba(20, 70, 110, .45)";
    for (const [x, y, r] of [[700, 700, 30], [744, 696, 20], [960, 694, 34], [1000, 680, 22]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r, 0, Math.PI, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sable : dégradé, croissant d'ombre, grains, rides, sable mouillé près de l'eau.
  function sand(ctx) {
    const { samples } = land;
    const minY = Math.min(...samples.map((p) => p[1]));
    const body = [...samples, [samples[samples.length - 1][0] + 30, 760], [samples[0][0] - 30, 760]];
    const random = seeded(17);
    paint(ctx, body, {
      fill: (c) => vertical(c, minY, 760, [[0, SAND.top], [1, SAND.bottom]]),
      dark: "rgba(170, 110, 40, .35)",
      shadow: [0, -10],
      line: 3,
      texture: (c) => {
        const wet = c.createLinearGradient(SEA.x1 - 70, 0, SEA.x1 + 10, 0);
        wet.addColorStop(0, "rgba(120, 80, 40, 0)");
        wet.addColorStop(1, "rgba(120, 80, 40, .22)");
        c.fillStyle = wet;
        c.fillRect(SEA.x1 - 70, 0, 640, 760);
        c.fillStyle = "rgba(170, 120, 60, .35)";
        for (let i = 0; i < 260; i += 1) {
          const s = samples[Math.floor(random() * samples.length)];
          c.fillRect(s[0] + (random() - 0.5) * 20, s[1] + 6 + random() * 120, 2, 2);
        }
        c.strokeStyle = "rgba(190, 140, 70, .45)";
        c.lineWidth = 2;
        for (let x = 20; x < 1000; x += 46 + random() * 30) {
          const y = gy(x) + 14 + random() * 20;
          c.beginPath();
          c.moveTo(x - 12, y);
          c.quadraticCurveTo(x, y - 4, x + 12, y);
          c.stroke();
        }
      },
    });
    Ink.grassLip(ctx, samples.filter(([x]) => x <= SEA.x1 + 40), { seed: 23, colors: { base: "#ffeec4", dark: "#e7c27a", light: "#fff8e4" }, vines: 0, tufts: false, thick: 9 });
    for (const [x, kind, color] of [[60, 0, "#ffb3c1"], [292, 1, "#fff1d6"], [520, 0, "#ffd0a8"], [660, 1, "#ffc2d1"], [812, 0, "#fff1d6"], [940, 1, "#ffb3c1"]]) shell(ctx, x, gy(x) - 2, kind, color);
    for (const x of [30, 362, 440, 468]) dunegrass(ctx, x, gy(x) + 2, x);
  }

  function shell(ctx, x, y, kind, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (kind === 0) {
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(-8, -11, 0, -11);
      ctx.quadraticCurveTo(8, -11, 8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.2;
      for (const a of [-0.9, -0.3, 0.3, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.sin(a) * 9, -Math.cos(a) * 9);
        ctx.stroke();
      }
    } else {
      ctx.ellipse(0, -5, 8, 5, -0.3, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(1, -5, 3, 0, Math.PI * 1.5);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function dunegrass(ctx, x, y, seed) {
    const random = seeded(seed);
    for (let i = 0; i < 5; i += 1) {
      const lean = (random() - 0.5) * 22;
      const h = 16 + random() * 16;
      const bx = x + i * 3 - 6;
      stroke(ctx, [[bx, y], [bx + lean * 0.4, y - h * 0.6], [bx + lean, y - h]], { width: 4, color: INK, inner: "#8fbf4a", innerWidth: 1.8 });
    }
  }

  // Falaise de grès : strates, fissures, bernaches au ras de l'eau, herbe et lianes en haut.
  function cliff(ctx) {
    const top = land.samples.filter(([x]) => x >= 984);
    const shape = [...top, [1330, 760], [946, 760]];
    paint(ctx, shape, {
      ...ROCK,
      fill: (c) => vertical(c, 460, 720, [[0, "#e4b47a"], [1, "#a8693c"]]),
      shadow: [8, 0],
      shine: [-5, 4],
      line: 3.2,
      texture: (c) => {
        c.strokeStyle = "rgba(120, 60, 25, .4)";
        c.lineWidth = 2;
        for (const y of [520, 556, 600, 640, 680]) {
          c.beginPath();
          c.moveTo(1000, y + 6);
          c.quadraticCurveTo(1150, y - 8, 1300, y + 4);
          c.stroke();
        }
        c.strokeStyle = "rgba(70, 30, 10, .55)";
        c.lineWidth = 2.4;
        for (const crack of [[[1066, 520], [1078, 548], [1072, 576], [1084, 604]], [[1150, 500], [1144, 530], [1156, 556]], [[1230, 520], [1240, 560]]]) {
          c.beginPath();
          crack.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
        }
      },
    });
    // Bernaches puis algues sur la paroi, au ras de l'eau.
    for (let y = SEA_Y - 6; y < SEA_Y + 22; y += 7) {
      let x = SEA.x2 - 1;
      while (gy(x) > y && x < 1100) x += 1;
      ctx.beginPath();
      ctx.arc(x + 3, y, 3.4, 0, TAU);
      ctx.fillStyle = y < SEA_Y + 4 ? "#dcd6c8" : "#4f9a5a";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    Ink.grassLip(ctx, top.filter(([x]) => x >= 1080), { seed: 29, vines: 0.9, thick: 12 });
  }

  // Tronc du palmier : il pousse derrière le bar et traverse le toit.
  const TRUNK = spline([[214, 566], [216, 470], [222, 400], [230, 330], [238, 272]], 8);
  function palmTrunk(ctx) {
    paint(ctx, tube(TRUNK, 30, 18), {
      fill: "#b98a52", dark: "rgba(90, 50, 15, .5)", light: "rgba(255, 225, 170, .5)", shadow: [7, 0], shine: [4, 0], line: 3,
      texture: (c) => {
        c.strokeStyle = "rgba(90, 50, 15, .45)";
        c.lineWidth = 2;
        for (let i = 2; i < TRUNK.length - 1; i += 2) {
          const [x, y] = TRUNK[i];
          c.beginPath();
          c.moveTo(x - 14, y + 3);
          c.quadraticCurveTo(x, y - 5, x + 14, y + 3);
          c.stroke();
        }
      },
    });
  }

  // Le Kaf'Bar : paillote en bambou, toit de chaume qu'on arpente, comptoir, tabourets.
  function bar(ctx) {
    const { x1, x2, beam, counter } = BAR;
    const wall = hand([[x1 + 12, beam], [x2 - 12, beam], [x2 - 12, counter + 4], [x1 + 12, counter + 4]], { seed: 51, amp: 0.8 });
    paint(ctx, wall, { fill: "#c98a4a", dark: "rgba(90, 40, 10, .45)", shadow: [6, 0], line: 2.6, texture: (c) => Ink.planks(c, x1, x2, beam, counter, { gap: 12, vertical: false, seed: 52, color: "rgba(90, 40, 10, .35)" }) });
    // Affiche de Mr SkyJames.
    paint(ctx, hand([[104, 470], [148, 468], [149, 516], [105, 517]], { seed: 53, amp: 0.5 }), { fill: "#2c4fd6", dark: "rgba(0,0,40,.4)", shadow: [3, 3], line: 2.4 });
    ctx.save();
    ctx.beginPath();
    ctx.rect(108, 482, 38, 32);
    ctx.clip();
    Maps.imageContain(ctx, IMG.sky, 108, 482, 38, 32);
    ctx.restore();
    Ink.signText(ctx, "QVGDK", 126, 476, { size: 9, color: "#ffd23e", seed: 54, line: 2 });
    // Étagère et bouteilles.
    board(ctx, 156, 500, 206, 500, 6, 55);
    ["#5fc23a", "#ffb13b", "#8e69ff", "#62d9ff"].forEach((color, i) => {
      const bx = 162 + i * 12;
      paint(ctx, hand([[bx - 4, 500], [bx - 4, 486], [bx - 2, 480], [bx - 2, 474], [bx + 2, 474], [bx + 2, 480], [bx + 4, 486], [bx + 4, 500]], { seed: 56 + i, amp: 0.2, step: 6 }), { fill: color, light: "rgba(255,255,255,.6)", shine: [2, 0], line: 1.8, heavy: false });
    });
    // Ardoise du menu.
    paint(ctx, hand([[214, 466], [300, 464], [301, 516], [215, 518]], { seed: 60, amp: 0.6 }), { fill: "#2a2a30", dark: "rgba(0,0,0,.4)", shadow: [3, 3], line: 2.6 });
    ctx.save();
    ctx.font = `700 9px ${SIGN}`;
    ctx.textBaseline = "middle";
    [["COCO", "2 KP"], ["KEUR KEUR", "5 KP"], ["OUIN OUIN", "3 KP"]].forEach(([name, price], i) => {
      const y = 480 + i * 13;
      ctx.textAlign = "left";
      ctx.fillStyle = "#f4f0e6";
      ctx.fillText(name, 222, y);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffd23e";
      ctx.fillText(price, 294, y);
    });
    ctx.restore();
    for (const x of [92, 308]) bamboo(ctx, x, 440, gy(x) + 6, 12);
    // Comptoir.
    const front = hand([[BAR.cx1, counter + 6], [BAR.cx2, counter + 4], [BAR.cx2 + 2, gy(BAR.cx2) + 6], [BAR.cx1 - 2, gy(BAR.cx1) + 6]], { seed: 61, amp: 0.8 });
    paint(ctx, front, { ...BAMBOO, shadow: [6, 0], shine: [4, 0], line: 2.8, texture: (c) => {
      c.strokeStyle = "rgba(120, 70, 10, .45)";
      c.lineWidth = 2;
      for (let x = BAR.cx1 + 10; x < BAR.cx2; x += 13) {
        c.beginPath();
        c.moveTo(x, counter + 6);
        c.lineTo(x, 580);
        c.stroke();
      }
      c.fillStyle = "#ff5c8a";
      c.fillRect(BAR.cx1 - 4, counter + 14, BAR.cx2 - BAR.cx1 + 8, 8);
    } });
    board(ctx, BAR.cx1 - 8, counter, BAR.cx2 + 8, counter, 9, 62, { fill: "#8f5428", dark: "rgba(60, 25, 5, .45)", light: "rgba(255, 200, 140, .4)" });
    // Tabourets.
    for (const x of STOOLS) {
      const seat = gy(x) - 30;
      stroke(ctx, [[x - 8, seat + 4], [x - 11, gy(x) + 2]], { width: 5, color: INK, inner: "#c9cfe0", innerWidth: 2.4 });
      stroke(ctx, [[x + 8, seat + 4], [x + 11, gy(x) + 2]], { width: 5, color: INK, inner: "#c9cfe0", innerWidth: 2.4 });
      paint(ctx, hand([[x - 14, seat - 2], [x + 14, seat - 3], [x + 13, seat + 5], [x - 13, seat + 6]], { seed: x, amp: 0.4, round: 2 }), { fill: "#e5484d", dark: "rgba(120,10,20,.45)", light: "rgba(255,200,190,.5)", shadow: [0, 3], shine: [0, 2], line: 2.4 });
    }
    // Poutre avec l'enseigne.
    board(ctx, x1 - 4, beam - 8, x2 + 4, beam - 6, 20, 63, { fill: "#e5484d", dark: "rgba(120, 10, 20, .5)", light: "rgba(255, 190, 170, .5)" });
    Ink.signText(ctx, "KAF'BAR", 200, beam + 2, { size: 17, color: "#ffd23e", tilt: -0.02, seed: 64 });
    // Toit de chaume (le dessus est la ligne de marche).
    const thick = 18;
    const roof = hand([[ROOF_L[0][0] - 6, ROOF_L[0][1] + 2], [198, 340], [ROOF_R[1][0] + 6, ROOF_R[1][1] + 2], [ROOF_R[1][0] - 4, ROOF_R[1][1] + thick + 4], [198, 340 + thick + 6], [ROOF_L[0][0] + 4, ROOF_L[0][1] + thick + 4]], { seed: 65, amp: 1.6, round: 1 });
    paint(ctx, roof, {
      fill: "#e8c26a", dark: "rgba(140, 90, 20, .5)", light: "rgba(255, 245, 200, .6)", shadow: [0, 7], shine: [0, 4], line: 3.2,
      texture: (c) => {
        c.strokeStyle = "rgba(140, 90, 20, .5)";
        c.lineWidth = 1.6;
        const random = seeded(66);
        for (let i = 0; i < 70; i += 1) {
          const x = 60 + random() * 276;
          const y = roofY(x) + 2 + random() * 14;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + (x < 198 ? -4 : 4), y + 9);
          c.stroke();
        }
      },
    });
    // Franges du chaume qui pendent.
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let x = 62; x <= 334; x += 9) {
      const y = roofY(x) + thick + (x % 2 ? 5 : 2);
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + (x < 198 ? -2 : 2), y + 6);
      ctx.stroke();
    }
    ctx.restore();
    // Flèche vers Kafville clouée sur le poteau gauche.
    const arrow = hand([[86, 532], [10, 530], [0, 541], [10, 552], [86, 551]], { seed: 67, amp: 0.6 });
    paint(ctx, arrow, { fill: "#f3dcae", dark: "rgba(110, 60, 20, .35)", light: "rgba(255,255,255,.5)", shadow: [0, 3], shine: [0, 2], line: 2.4 });
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = `700 13px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("KAFVILLE", 47, 542);
    ctx.restore();
  }

  function bamboo(ctx, x, top, bottom, w) {
    paint(ctx, hand([[x - w / 2, top], [x + w / 2, top], [x + w / 2 + 1, bottom], [x - w / 2 - 1, bottom]], { seed: x, amp: 0.6 }), { ...BAMBOO, shadow: [4, 0], shine: [3, 0], line: 2.6 });
    for (let y = top + 22; y < bottom - 6; y += 26) stroke(ctx, [[x - w / 2, y], [x + w / 2, y + 1]], { width: 2.4, color: "rgba(120, 70, 10, .7)" });
  }

  function parasolPole(ctx) {
    ctx.beginPath();
    ctx.ellipse(PARASOL.x + 2, gy(PARASOL.x) + 2, 9, 3, 0, 0, TAU);
    ctx.fillStyle = "rgba(150, 100, 40, .45)";
    ctx.fill();
    stroke(ctx, [[PARASOL.x, PARASOL.top + 10], [PARASOL.x + 2, gy(PARASOL.x) + 6]], { width: 6, color: INK, inner: "#f4f0e6", innerWidth: 3 });
  }

  function transat(ctx) {
    const { x1, x2 } = TRANSAT;
    const y1 = gy(x1) - 13;
    const y2 = gy(x2) - 13;
    stroke(ctx, [[x1 + 4, y1 + 2], [x2 - 6, gy(x2 - 6) + 2]], { width: 5, color: INK, inner: "#b9773e", innerWidth: 2.6 });
    stroke(ctx, [[x2 - 4, y2 + 2], [x1 + 6, gy(x1 + 6) + 2]], { width: 5, color: INK, inner: "#b9773e", innerWidth: 2.6 });
    const cloth = hand([[x1 - 10, y1 - 30], [x1 - 4, y1 - 32], [x1 + 4, y1 - 2], [x2, y2 - 3], [x2 + 1, y2 + 4], [x1 + 1, y1 + 5], [x1 - 13, y1 - 28]], { seed: 71, amp: 0.4, round: 1 });
    paint(ctx, cloth, { fill: "#f7f2ea", dark: "rgba(60, 60, 120, .3)", shadow: [0, 3], line: 2.6, texture: (c) => {
      c.fillStyle = "#3f7fd6";
      for (let x = x1 - 14; x < x2 + 2; x += 10) c.fillRect(x, 400, 5, 200);
    } });
  }

  // Sculpture de sable : une pièce Kafpoints géante, un seau et une pelle.
  function sculpture(ctx) {
    const x = SCULPT.x;
    const ground = gy(x);
    paint(ctx, hand([[x - 26, ground + 2], [x - 18, ground - 8], [x + 18, ground - 9], [x + 27, ground + 2]], { seed: 73, amp: 0.8 }), { fill: "#f0cf8a", dark: "rgba(160, 100, 40, .4)", shadow: [3, -3], line: 2.4 });
    paint(ctx, circlesPath([[x, ground - 28, 20]]), { fill: "#f2d394", dark: "rgba(170, 110, 40, .5)", light: "rgba(255, 248, 220, .8)", shadow: [5, 5], shine: [4, 4], line: 2.8 });
    ctx.beginPath();
    ctx.arc(x, ground - 28, 14, 0, TAU);
    ctx.strokeStyle = "rgba(150, 95, 35, .7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    Ink.signText(ctx, "K", x + 0.5, ground - 27, { size: 18, color: "#e2b56a", ink: "rgba(140, 85, 25, .8)", seed: 74, line: 2.4 });
    const bx = x + 34;
    paint(ctx, hand([[bx - 9, ground - 18], [bx + 9, ground - 18], [bx + 6, ground], [bx - 6, ground]], { seed: 75, amp: 0.3 }), { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .4)", light: "rgba(255, 220, 230, .5)", shadow: [3, 0], shine: [2, 0], line: 2.2 });
    ctx.beginPath();
    ctx.arc(bx, ground - 18, 9, Math.PI, TAU);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    stroke(ctx, [[x - 34, ground - 30], [x - 28, ground - 2]], { width: 4.4, color: INK, inner: "#ffd23e", innerWidth: 2 });
    paint(ctx, hand([[x - 32, ground - 6], [x - 24, ground - 7], [x - 25, ground + 2], [x - 30, ground + 3]], { seed: 76, amp: 0.2 }), { fill: "#62d9ff", line: 2, heavy: false });
  }

  // Ponton : poteaux plantés jusqu'au fond, croisillons, planches, bitte d'amarrage.
  function pier(ctx) {
    const posts = [488, 548, 610, 672, 734, 796];
    for (let i = 0; i < posts.length - 1; i += 1) {
      const a = posts[i];
      const b = posts[i + 1];
      const bottom = Math.min(gy(a), gy(b)) - 8;
      if (bottom - PIER.y < 40) continue;
      stroke(ctx, [[a + 3, PIER.y + 14], [b - 3, Math.min(bottom, PIER.y + 70)]], { width: 6, color: INK, inner: "#8f5428", innerWidth: 3 });
    }
    posts.forEach((x, i) => {
      post(ctx, x, PIER.y + 4, gy(x) + 8, 12, 80 + i);
      if (gy(x) > SEA_Y) {
        ctx.fillStyle = "rgba(60, 140, 70, .8)";
        ctx.fillRect(x - 6, SEA_Y + 2, 12, 9);
      }
    });
    board(ctx, PIER.x1 - 4, PIER.y, PIER.x2 + 2, PIER.y, 12, 81);
    paint(ctx, hand([[BOLLARD.x - 8, BOLLARD.top], [BOLLARD.x + 8, BOLLARD.top], [BOLLARD.x + 9, PIER.y + 2], [BOLLARD.x - 9, PIER.y + 2]], { seed: 82, amp: 0.4, round: 2 }), { fill: "#6b4425", dark: "rgba(40, 15, 0, .5)", light: "rgba(230, 170, 120, .4)", shadow: [4, 0], shine: [3, 0], line: 2.6 });
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(BOLLARD.x, PIER.y - 8 - i * 6, 11, 3.6, 0, 0, TAU);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.4;
      ctx.stroke();
      ctx.strokeStyle = "#e2c28f";
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  // Grand plongeoir : échelle, planche haute qui dépasse au-dessus de l'eau, mât du drapeau.
  function tower(ctx) {
    const { x1, x2, board: top, end } = TOWER;
    stroke(ctx, [[x1 - 6, top + 10], [x1 - 22, PIER.y]], { width: 7, color: INK, inner: "#8f5428", innerWidth: 3.4 });
    stroke(ctx, [[x2 + 6, top + 10], [x2 + 22, PIER.y]], { width: 7, color: INK, inner: "#8f5428", innerWidth: 3.4 });
    ladder(ctx, x1 + 2, top - 2, x2 - 2, PIER.y + 2);
    stroke(ctx, [[x1 + 8, top], [x1 + 8, top - 82]], { width: 5, color: INK, inner: "#c9cfe0", innerWidth: 2.4 });
    board(ctx, x1 - 6, top, end, top + 2, 10, 85, { fill: "#3f7fd6", dark: "rgba(10, 30, 90, .45)", light: "rgba(200, 225, 255, .5)" });
    stroke(ctx, [[x2 + 4, top + 12], [x2 + 34, top + 4]], { width: 5, color: INK, inner: "#8f5428", innerWidth: 2.4 });
  }

  // Ponton accroché à la falaise, avec ses jambes de force.
  function landingDeck(ctx) {
    stroke(ctx, [[1016, LANDING.y + 10], [1062, 572]], { width: 7, color: INK, inner: "#8f5428", innerWidth: 3.4 });
    stroke(ctx, [[1048, LANDING.y + 10], [1069, 530]], { width: 7, color: INK, inner: "#8f5428", innerWidth: 3.4 });
    board(ctx, LANDING.x1 - 4, LANDING.y, LANDING.x2 + 4, LANDING.y, 12, 91);
    railing(ctx, LANDING.x1 + 40, LANDING.x1 + 76, LANDING.y, 22, 92);
  }

  // Le Micro-Phare : le phare est un micro géant. Manche noir et or, bague = galerie, grille = lanterne.
  function phare(ctx) {
    const { x, base, gallery } = PHARE;
    const body = hand([[x - 22, gallery + 6], [x + 22, gallery + 6], [x + 34, base + 8], [x - 34, base + 8]], { seed: 101, amp: 1 });
    paint(ctx, body, {
      fill: "#2c2733", dark: "rgba(0,0,0,.45)", light: "rgba(255,255,255,.18)", shadow: [9, 0], shine: [5, 0], line: 3.2,
      texture: (c) => {
        c.fillStyle = "#ffd23e";
        c.fillRect(x - 60, 334, 120, 12);
        c.fillRect(x - 60, 424, 120, 9);
      },
    });
    paint(ctx, circlesPath([[x, 382, 19]]), { fill: "#ffd23e", dark: "rgba(150, 90, 0, .5)", light: "rgba(255, 250, 200, .8)", shadow: [3, 3], shine: [3, 3], line: 2.6 });
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, 382, 13, 0, TAU);
    ctx.fillStyle = "#120c10";
    ctx.fill();
    ctx.clip();
    if (IMG.ip) Maps.imageCover(ctx, IMG.ip, x - 13, 369, 26, 26, 0.45);
    ctx.restore();
    Ink.windowPane(ctx, [[x - 9, 444], [x + 9, 443], [x + 10, 462], [x - 9, 463]], { lit: true, frame: "#ffd23e", seed: 102 });
    // Galerie (la bague du micro), rambarde, enseigne.
    board(ctx, 1136, gallery, 1266, gallery, 12, 103, { fill: "#ffd23e", dark: "rgba(150, 90, 0, .5)", light: "rgba(255, 250, 200, .7)" });
    railing(ctx, 1140, 1176, gallery, 20, 104);
    paint(ctx, hand([[1144, gallery + 16], [1248, gallery + 15], [1247, gallery + 38], [1145, gallery + 39]], { seed: 105, amp: 0.6 }), { fill: "#7a4fc0", dark: "rgba(40, 10, 80, .45)", light: "rgba(200,170,255,.4)", shadow: [3, 3], line: 2.6 });
    Ink.signText(ctx, "IMMIGRÉ FM", 1196, gallery + 27, { size: 15, color: "#ffd23e", seed: 106 });
    stroke(ctx, [[1148, gallery], [1150, gallery - 50]], { width: 4, color: INK, inner: "#c9cfe0", innerWidth: 2 });
    stroke(ctx, [[1141, gallery - 34], [1157, gallery - 36]], { width: 3, color: INK, inner: "#c9cfe0", innerWidth: 1.4 });
    ladder(ctx, 1238, gallery - 2, 1256, gy(1250) + 4);
    paint(ctx, hand([[x - 10, gallery], [x + 10, gallery], [x + 8, PHARE.head + 22], [x - 8, PHARE.head + 22]], { seed: 107, amp: 0.3 }), { fill: "#c9cfe0", dark: "rgba(40,40,60,.4)", shadow: [3, 0], line: 2.4 });
  }

  function seabed(ctx) {
    starfish(ctx, 690, gy(690) - 3, 0.3, "#ff8a5c");
    starfish(ctx, 1004, gy(1004) - 2, -0.5, "#ff5c8a");
    const random = seeded(111);
    for (let i = 0; i < 6; i += 1) {
      const x = 620 + random() * 380;
      Ink.pebble(ctx, x, gy(x) - 3, 3 + random() * 4, 300 + i);
    }
  }

  function starfish(ctx, x, y, rot, color) {
    const points = [];
    for (let i = 0; i < 10; i += 1) {
      const a = rot + (i / 10) * TAU - Math.PI / 2;
      const r = i % 2 ? 4.5 : 11;
      points.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7]);
    }
    paint(ctx, Ink.soften(points, 1), { fill: color, dark: "rgba(120, 20, 20, .35)", shadow: [2, 2], line: 2, heavy: false });
  }

  // Le fauteuil de QVGDK, englouti : pied chromé, assise violette, dossier penché, algue.
  function hotSeatChair(ctx) {
    const { x, y } = HOTSEAT;
    const ground = gy(x);
    paint(ctx, hand([[x - 4, y + 4], [x + 4, y + 4], [x + 5, ground - 2], [x - 5, ground - 2]], { seed: 121, amp: 0.2 }), { fill: "#c9cfe0", dark: "rgba(40,40,60,.45)", light: "rgba(255,255,255,.7)", shadow: [3, 0], shine: [2, 0], line: 2.4 });
    ctx.beginPath();
    ctx.ellipse(x, ground, 16, 4, 0, 0, TAU);
    ctx.fillStyle = "#9aa3bb";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.08);
    paint(ctx, hand([[-22, -54], [-12, -56], [-9, 2], [-20, 4]], { seed: 122, amp: 0.4, round: 2 }), { fill: "#5a2fa0", dark: "rgba(20, 0, 50, .5)", light: "rgba(200, 160, 255, .45)", shadow: [3, 0], shine: [2, 0], line: 2.6 });
    paint(ctx, hand([[-20, -4], [18, -4], [19, 7], [-20, 8]], { seed: 123, amp: 0.3, round: 2 }), { fill: "#6b3bc0", dark: "rgba(20, 0, 50, .5)", light: "rgba(210, 170, 255, .5)", shadow: [0, 3], shine: [0, 2], line: 2.6 });
    stroke(ctx, [[-20, 1], [19, 1]], { width: 2, color: "#ffd23e" });
    paint(ctx, circlesPath([[-16, -40, 5]]), { fill: "#ffd23e", line: 1.8, heavy: false });
    ctx.restore();
    stroke(ctx, [[x - 18, y + 8], [x - 14, y - 12], [x - 22, y - 30]], { width: 4, color: INK, inner: "#4fa83a", innerWidth: 2 });
  }

  function buzzerBase(ctx) {
    const { x, y } = BUZZER;
    const ground = gy(x);
    paint(ctx, hand([[x - 17, y + 6], [x + 17, y + 6], [x + 19, ground + 2], [x - 19, ground + 2]], { seed: 131, amp: 0.4 }), { fill: "#2c2733", dark: "rgba(0,0,0,.4)", light: "rgba(255,255,255,.2)", shadow: [4, 0], shine: [3, 0], line: 2.6 });
    ctx.fillStyle = "#ffd23e";
    ctx.fillRect(x - 17, y + 12, 34, 4);
  }

  function paintFront(ctx) {
    for (const x of [392, 452]) dunegrass(ctx, x, gy(x) + 4, x + 9);
  }

  // ---------- Ce qui bouge ----------

  let lastT = 0;
  const groundAt = (x, t) => {
    let best = Infinity;
    for (const s of surfaces) {
      const y = P.surfaceY(s, x, t);
      if (y !== null && y < best) best = y;
    }
    return best;
  };

  // La grenouille du ponton, lunettes de soleil sur le nez.
  const FROGS = [WorldFrogs.create({ spots: [[560, PIER.y], [650, PIER.y], [744, PIER.y]], range: [505, 780], music: true, hat: "shades", lines: ["la mer est bonne ?", "saute du plongeoir, t'oses pas"] })];

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    barLights(ctx, t);
    palmCrown(ctx, t, dt, crowd);
    coconuts(ctx, t, dt, crowd);
    kebabAndGull(ctx, t, dt, crowd);
    parasolCanopy(ctx, crowd);
    crab(ctx, t, dt, crowd);
    springboard(ctx, t, crowd);
    bathingFlag(ctx, t, dt, crowd);
    pedalo(ctx, t, crowd);
    Props.ropeLadder(ctx, 1012, LANDING.y + 2, 1036, 664, Math.sin(t * 1.3) * 2.5);
    seaweed(ctx, t);
    fish(ctx, t);
    buzzerTop(ctx, t, crowd);
    micro(ctx, t);
  }

  // Guirlande sous le toit du bar : ampoules qui scintillent.
  function barLights(ctx, t) {
    const points = [];
    for (let x = 66; x <= 330; x += 16) points.push([x, roofY(x) + 26 + Math.abs(Math.sin((x - 66) / 16 * Math.PI / 2)) * 5]);
    stroke(ctx, points, { width: 1.6, color: INK });
    points.forEach(([x, y], i) => {
      const on = 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7);
      ctx.beginPath();
      ctx.arc(x, y + 4, 3.4, 0, TAU);
      ctx.fillStyle = ["#ffd23e", "#ff5c8a", "#62d9ff", "#8fe36b"][i % 4];
      ctx.globalAlpha = 0.5 + on * 0.5;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    });
  }

  // Couronne du palmier (on peut s'y tenir) : se tasse quand quelqu'un atterrit dessus.
  const CROWN_AT = [238, 268];
  let crownSquash = 0;
  const onCrown = new WeakMap();
  function palmCrown(ctx, t, dt, crowd) {
    for (const person of crowd) {
      const b = person.body;
      const on = crownSurfaces.includes(b.ground);
      if (on && !onCrown.get(person) && b.time - b.landed < 0.1) {
        crownSquash = 1;
        dropCoconut(t);
      }
      onCrown.set(person, on);
    }
    crownSquash = Math.max(0, crownSquash - dt * 2.5);
    const image = Ink.sprite(ctx, "plage-crown", 240, 170, (g) => {
      g.translate(120, 75);
      // Palmes : partent vers le haut puis retombent sous leur poids, bord dentelé, nervure claire.
      const fronds = [[-1.75, 70, 0.6], [-1.35, 74, 0.6], [-2.45, 100, 1.5], [-0.7, 100, 1.5], [-3.0, 96, 1.7], [-0.15, 96, 1.7], [2.85, 74, 1.2], [0.3, 74, 1.2]];
      for (const [a0, len, turn] of fronds) {
        const side = Math.cos(a0) < 0 ? -1 : 1;
        const line = [[0, 0]];
        let dir = a0;
        for (let k = 1; k <= 12; k += 1) {
          dir = a0 + side * turn * (k / 12) * (k / 12);
          const [px, py] = line[k - 1];
          line.push([px + Math.cos(dir) * len / 12, py + Math.sin(dir) * len / 12]);
        }
        const left = [];
        const right = [];
        line.forEach(([x, y], i) => {
          const next = line[Math.min(line.length - 1, i + 1)];
          const prev = line[Math.max(0, i - 1)];
          const d = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
          const u = i / (line.length - 1);
          const w = 15 * Math.pow(Math.sin(Math.PI * Math.min(0.98, u * 0.9 + 0.05)), 0.8) * (i % 2 ? 1 : 0.62);
          left.push([x + Math.cos(d - Math.PI / 2) * w, y + Math.sin(d - Math.PI / 2) * w]);
          right.push([x + Math.cos(d + Math.PI / 2) * w, y + Math.sin(d + Math.PI / 2) * w]);
        });
        paint(g, [...left, line[line.length - 1], ...right.reverse()], { fill: "#4fb83f", dark: "rgba(20, 90, 30, .55)", light: "rgba(180, 245, 120, .6)", shadow: [0, 4], shine: [0, 3], line: 2.4 });
        stroke(g, line.slice(0, -1), { width: 2, color: "rgba(200, 250, 150, .8)" });
      }
    });
    ctx.save();
    ctx.translate(CROWN_AT[0], CROWN_AT[1]);
    const sway = Math.sin(t * 1.1) * 0.03;
    ctx.rotate(sway);
    ctx.scale(1 + crownSquash * 0.06, 1 - crownSquash * 0.1);
    ctx.drawImage(image, -120, -75, 240, 170);
    ctx.restore();
  }

  // Noix de coco : trois sur l'arbre, une tombe quand on atterrit sur la couronne.
  // Elle rebondit sur le toit, roule, se fait shooter, flotte puis revient sur l'arbre.
  const SPOTS = [[226, 284], [240, 290], [254, 283]];
  const nuts = SPOTS.map(([x, y]) => ({ home: [x, y], x, y, vx: 0, vy: 0, state: "tree", since: 0, grounded: false, spin: 0, kicked: 0 }));
  function dropCoconut(t) {
    const nut = nuts.find((n) => n.state === "tree");
    if (!nut) return;
    Object.assign(nut, { state: "free", since: t, vx: (Math.random() - 0.3) * 80, vy: 0, grounded: false });
  }

  function coconuts(ctx, t, dt, crowd) {
    const steps = Math.ceil(dt / P.STEP);
    for (const nut of nuts) {
      if (nut.state === "tree") {
        nut.x = nut.home[0] + Math.sin(t * 1.1) * 2;
        nut.y = nut.home[1];
      } else if (nut.state === "gone") {
        if (t - nut.since > 6) Object.assign(nut, { state: "tree", grow: t });
        continue;
      } else {
        for (let i = 0; i < steps; i += 1) nutStep(nut, Math.min(P.STEP, dt), t, crowd);
        const life = t - nut.since;
        if ((nut.state === "float" && life > 25) || life > 50) { nut.state = "gone"; nut.since = t; continue; }
      }
      const grow = nut.grow ? Math.min(1, (t - nut.grow) / 0.6) : 1;
      ctx.save();
      ctx.translate(nut.x, nut.y);
      ctx.rotate(nut.spin);
      ctx.scale(grow, grow);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 7, 0, 0, TAU);
      ctx.fillStyle = "#7a4a26";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = "#3a1f0c";
      for (const [a, b] of [[-2, -2], [2, -2], [0, 2]]) { ctx.beginPath(); ctx.arc(a, b, 1.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = "rgba(255, 220, 170, .45)";
      ctx.beginPath();
      ctx.ellipse(-3, -3, 3, 1.6, -0.6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function nutStep(nut, dt, t, crowd) {
    // Coup de pied de quelqu'un qui passe en marchant.
    for (const person of crowd) {
      const b = person.body;
      if (nut.state === "float" || t - nut.kicked < 0.35 || Math.abs(b.vx) < 40) continue;
      if (Math.abs(b.x - nut.x) < 20 && nut.y > b.y - 30 && nut.y < b.y + 8) {
        nut.vx = Math.sign(b.vx) * (220 + Math.abs(b.vx) * 0.6);
        nut.vy = -260;
        nut.grounded = false;
        nut.kicked = t;
        sfx("thunk", nut.x, nut.y);
      }
    }
    if (nut.state === "float") {
      const top = Props.surface(SEA, nut.x, t, 2.2);
      nut.vy += ((top + 3 - nut.y) * 30 - nut.vy * 4) * dt;
      nut.vx += (-12 - nut.vx) * dt * 0.8;
      nut.x += nut.vx * dt;
      nut.y += nut.vy * dt;
      nut.spin += nut.vx * dt / 8;
      for (const person of crowd) if (person.body.swim && Math.abs(person.body.x - nut.x) < 24) nut.vx += Math.sign(nut.x - person.body.x) * 300 * dt;
      // Revenue au bord : elle s'échoue sur le sable.
      if (nut.x < SEA.x1 + 6) Object.assign(nut, { state: "free", grounded: true, x: SEA.x1 + 2, y: gy(SEA.x1 + 2) - 6, vx: 0, vy: 0, beached: true });
      nut.x = Math.min(SEA.x2 - 10, nut.x);
      return;
    }
    if (nut.grounded) {
      const nx = nut.x + nut.vx * dt;
      const here = groundAt(nut.x, t);
      const next = groundAt(nx, t);
      if (here - next > Math.abs(nut.vx * dt) * 2.2 + 0.5) { nut.vx = -nut.vx * 0.3; return; }
      if (next > nut.y + 6 + 12) { nut.grounded = false; nut.x = nx; return; }
      const slope = (groundAt(nx + 2, t) - groundAt(nx - 2, t)) / 4;
      if (!nut.beached) nut.vx += slope * 900 * dt;
      nut.vx *= Math.exp(-1.3 * dt);
      if (Math.abs(nut.vx) < 4 && Math.abs(slope) < 0.08) nut.vx = 0;
      nut.x = Math.max(16, Math.min(W - 16, nx));
      nut.y = next - 6;
      nut.spin += nut.vx * dt / 7;
    } else {
      nut.vy = Math.min(1200, nut.vy + 1500 * dt);
      nut.x = Math.max(16, Math.min(W - 16, nut.x + nut.vx * dt));
      const before = nut.y;
      nut.y += nut.vy * dt;
      nut.spin += nut.vx * dt / 7;
      if (nut.x > SEA.x1 && nut.x < SEA.x2 && nut.y > SEA_Y) {
        nut.state = "float";
        splash(nut.x, SEA_Y, 8, Math.abs(nut.vy));
        sfx("plop", nut.x, SEA_Y);
        nut.vy *= 0.25;
        return;
      }
      if (nut.vy >= 0) {
        for (const s of surfaces) {
          const y = P.surfaceY(s, nut.x, t);
          if (y === null || before + 6 > y + 2 || nut.y + 6 < y) continue;
          nut.y = y - 6;
          if (s.bounce) { nut.vy = -s.bounce * 0.55; break; }
          if (nut.vy > 240) { sfx("thunk", nut.x, nut.y); nut.vy = -nut.vy * 0.38; nut.vx *= 0.8; } else { nut.vy = 0; nut.grounded = true; nut.beached = false; }
          break;
        }
      }
    }
  }

  // Assiette de kebab sur le comptoir, et la mouette qui vient la voler quand personne ne surveille.
  const PLATE = [252, BAR.counter];
  const PERCH = [BOLLARD.x, BOLLARD.top - 9];
  const gull = { x: PERCH[0], y: PERCH[1], mode: "perched", since: 0, vx: 0, vy: 0, carry: false, next: 18 };
  const kebab = { here: true, back: 0 };
  const GULL = { body: "#f6f6f2", wing: "#b9c2cf", beak: "#ffb13b" };

  function kebabAndGull(ctx, t, dt, crowd) {
    if (!kebab.here && t > kebab.back) { kebab.here = true; kebab.pop = t; }
    if (kebab.here) {
      ctx.beginPath();
      ctx.ellipse(PLATE[0], PLATE[1] - 1, 17, 4, 0, 0, TAU);
      ctx.fillStyle = "#fffaf0";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      if (IMG.kebab) Maps.imageContain(ctx, IMG.kebab, PLATE[0] - 15, PLATE[1] - 26, 30, 24);
      if (kebab.pop && t - kebab.pop < 0.6) sparkle(ctx, PLATE[0] + 10, PLATE[1] - 26, 9 * (1 - (t - kebab.pop) / 0.6));
    }
    const g = gull;
    const life = t - g.since;
    if (g.mode === "perched") {
      g.x = PERCH[0];
      g.y = PERCH[1];
      if (near(crowd, PERCH[0], PERCH[1], 90)) {
        Object.assign(g, { mode: "flee", since: t, vx: 170, vy: -150 });
        sfx("flap", g.x, g.y);
      } else if (t > g.next && kebab.here && !near(crowd, PLATE[0], PLATE[1], 140)) {
        Object.assign(g, { mode: "raid", since: t });
        sfx("gull", g.x, g.y);
      }
    } else if (g.mode === "raid") {
      const u = Math.min(1, life / 1.8);
      const e = u * u * (3 - 2 * u);
      g.x = (1 - e) * (1 - e) * PERCH[0] + 2 * (1 - e) * e * 430 + e * e * PLATE[0];
      g.y = (1 - e) * (1 - e) * PERCH[1] + 2 * (1 - e) * e * 360 + e * e * (PLATE[1] - 12);
      if (near(crowd, PLATE[0], PLATE[1], 70)) Object.assign(g, { mode: "flee", since: t, vx: 160, vy: -200 });
      else if (u >= 1) Object.assign(g, { mode: "grab", since: t });
    } else if (g.mode === "grab") {
      g.y = PLATE[1] - 12 + Math.abs(Math.sin(life * 18)) * 3;
      if (life > 0.5) {
        kebab.here = false;
        kebab.back = t + 7;
        Object.assign(g, { mode: "flee", since: t, vx: 190, vy: -170, carry: true });
        sfx("gull", g.x, g.y);
      }
    } else if (g.mode === "flee") {
      g.vy += 40 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt + Math.sin(t * 12) * 0.5;
      if (life > 8 && !near(crowd, PERCH[0], PERCH[1], 120)) Object.assign(g, { mode: "back", since: t, x: W + 40, y: 160, carry: false });
    } else if (g.mode === "back") {
      g.x += (PERCH[0] - g.x) * Math.min(1, dt * 1.1);
      g.y += (PERCH[1] - g.y) * Math.min(1, dt * 1.1);
      if (Math.hypot(g.x - PERCH[0], g.y - PERCH[1]) < 2) Object.assign(g, { mode: "perched", next: t + 20 + Math.random() * 15 });
    }
    if (g.x < -60 || g.x > W + 60 || g.y < -60) return;
    const flying = g.mode !== "perched" && g.mode !== "grab";
    const face = g.mode === "perched" || g.mode === "grab" ? -1 : g.mode === "raid" ? -1 : g.mode === "back" ? Math.sign(PERCH[0] - g.x) || -1 : Math.sign(g.vx) || 1;
    Props.bird(ctx, g.x, g.y, flying, t, { ...GULL, face });
    if (g.carry && IMG.kebab) Maps.imageContain(ctx, IMG.kebab, g.x + face * 13 - 9, g.y - 2, 18, 15);
  }

  // Parasol violet et or : il s'écrase quand on rebondit dessus.
  function parasolCanopy(ctx, crowd) {
    let squash = 0;
    for (const person of crowd) {
      const b = person.body;
      const since = b.time - b.bounced;
      if (b.bounced && since < 0.3 && Math.abs(b.x - PARASOL.x) < 56 && b.y < 470) squash = Math.max(squash, Math.sin((since / 0.3) * Math.PI));
    }
    const image = Ink.sprite(ctx, "plage-parasol", 124, 50, (g) => {
      g.translate(62, 34);
      const h = PARASOL.half;
      const outline = [];
      for (let a = Math.PI; a <= TAU + 0.001; a += Math.PI / 16) outline.push([Math.cos(a) * h, Math.sin(a) * 26]);
      for (let i = 6; i >= 0; i -= 1) {
        const xa = -h + (i + 1) * (2 * h / 7);
        const xb = -h + i * (2 * h / 7);
        outline.push([xa, 2], [(xa + xb) / 2, 8], [xb, 2]);
      }
      paint(g, outline, {
        fill: "#7a4fc0", dark: "rgba(40, 10, 80, .45)", light: "rgba(220, 200, 255, .5)", shadow: [0, 5], shine: [3, 3], line: 2.8,
        texture: (c) => {
          c.fillStyle = "#ffd23e";
          for (let i = 0; i < 7; i += 2) {
            const xa = -h + i * (2 * h / 7);
            c.beginPath();
            c.moveTo(0, -30);
            c.lineTo(xa, 10);
            c.lineTo(xa + 2 * h / 7, 10);
            c.closePath();
            c.fill();
          }
        },
      });
      paint(g, circlesPath([[0, -27, 4]]), { fill: "#ffd23e", line: 2, heavy: false });
    });
    ctx.save();
    ctx.translate(PARASOL.x, PARASOL.top + 8);
    ctx.scale(1 + squash * 0.12, 1 - squash * 0.3);
    ctx.drawImage(image, -62, -34, 124, 50);
    ctx.restore();
  }

  // Crabe : marche en crabe, fuit quand on approche, s'enterre s'il est coincé.
  const CRAB_MIN = 336;
  const CRAB_MAX = SEA.x1 - 4;
  const crabState = { x: 520, dir: 1, mode: "walk", target: 470, hide: 0, sunk: 0, until: 0 };
  function crab(ctx, t, dt, crowd) {
    const c = crabState;
    let threat = null;
    for (const person of crowd) {
      const b = person.body;
      if (Math.abs(b.x - c.x) < 90 && Math.abs(b.y - gy(c.x)) < 70) threat = b;
    }
    let speed = 0;
    if (threat && c.mode !== "hidden") {
      const away = Math.sign(c.x - threat.x) || 1;
      const nx = c.x + away * 140 * dt;
      if (nx < CRAB_MIN || nx > CRAB_MAX) { c.mode = "hidden"; c.until = t + 3; }
      else { c.x = nx; c.dir = away; speed = 1; c.mode = "walk"; }
    } else if (c.mode === "hidden") {
      if (threat) c.until = t + 3;
      else if (t > c.until) c.mode = "walk";
    } else {
      if (Math.abs(c.target - c.x) < 3) c.target = t % 9 < 3 ? c.x : CRAB_MIN + 20 + Math.random() * (CRAB_MAX - CRAB_MIN - 40);
      const step = Math.sign(c.target - c.x) * 38 * dt;
      if (Math.abs(c.target - c.x) > 3) { c.x += step; c.dir = Math.sign(step); speed = 0.5; }
    }
    c.sunk += ((c.mode === "hidden" ? 1 : 0) - c.sunk) * Math.min(1, dt * 6);
    const y = gy(c.x) - 6 + c.sunk * 9;
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x - 30, y - 40, 60, gy(c.x) - y + 40 + 1);
    ctx.clip();
    ctx.translate(c.x, y);
    const walk = speed ? Math.sin(t * 30) : 0;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(side * 6, 2);
      ctx.lineTo(side * (12 + i * 2), 4 + (i % 2 ? walk : -walk) * 2);
      ctx.lineTo(side * (14 + i * 2), 9);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 15, -6 - (c.mode === "hidden" ? 0 : Math.abs(Math.sin(t * 4)) * 2), 4.5, 0, TAU);
      ctx.fillStyle = "#ff5a3c";
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 7, 0, 0, TAU);
    ctx.fillStyle = "#ff6a3d";
    ctx.fill();
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 3, -5);
      ctx.lineTo(side * 4, -12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side * 4, -13, 2.6, 0, TAU);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side * 4 + c.dir, -13, 1.1, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.restore();
  }

  // Tremplin au bout du ponton : plie et vibre quand on rebondit dessus.
  function springboard(ctx, t, crowd) {
    let since = Infinity;
    for (const person of crowd) {
      const b = person.body;
      if (b.bounced && b.x > SPRING.x1 - 6 && b.x < SPRING.x2 + 6 && b.time - b.bounced < since && b.y < SPRING.y + 4) since = b.time - b.bounced;
    }
    const flex = since < 1.2 ? Math.sin(since * 26) * Math.exp(-since * 4) * 0.12 : 0;
    paint(ctx, hand([[SPRING.x1 - 4, SPRING.y + 2], [SPRING.x1 + 10, SPRING.y + 2], [SPRING.x1 + 8, PIER.y + 2], [SPRING.x1 - 2, PIER.y + 2]], { seed: 141, amp: 0.2 }), { fill: "#5a2a14", line: 2, heavy: false });
    ctx.save();
    ctx.translate(SPRING.x1, SPRING.y);
    ctx.rotate(flex);
    paint(ctx, hand([[0, -1], [SPRING.x2 - SPRING.x1 + 6, -1], [SPRING.x2 - SPRING.x1 + 6, 4], [0, 5]], { seed: 142, amp: 0.3 }), { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .45)", light: "rgba(255, 220, 230, .5)", shadow: [0, 2], shine: [0, 1], line: 2.4 });
    ctx.restore();
  }

  // Drapeau de baignade en haut du plongeoir : ouin ouin quand personne ne se baigne, keur keur sinon.
  let flagMix = 0;
  function bathingFlag(ctx, t, dt, crowd) {
    const swimming = crowd.some((p) => p.body.swim || (p.body.sit && p.body.ground === hotSeat));
    flagMix += ((swimming ? 1 : 0) - flagMix) * Math.min(1, dt * 3);
    const fw = 52;
    const fh = 34;
    const make = (key, color) => Ink.sprite(ctx, `plage-flag-${key}`, fw, fh, (g) => {
      g.fillStyle = color;
      g.fillRect(0, 0, fw, fh);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.fillRect(0, 0, fw, 4);
      if (IMG[key]) Maps.imageContain(g, IMG[key], fw / 2 - 14, 3, 28, 28);
    });
    const sprites = [[make("ouin", "#ffd23e"), 1 - flagMix], [make("keur", "#ff5c8a"), flagMix]];
    const x0 = TOWER.x1 + 10;
    const y0 = TOWER.board - 80;
    const n = 13;
    const wave = (u) => Math.sin(u * 5 - t * 7) * 3.2 * u;
    for (const [image, alpha] of sprites) {
      if (alpha < 0.02) continue;
      const ratio = image.width / fw;
      ctx.globalAlpha = alpha;
      for (let i = 0; i < n; i += 1) {
        const u = i / n;
        ctx.drawImage(image, u * fw * ratio, 0, (fw / n) * ratio + 1, fh * ratio, x0 + u * fw, y0 + wave(u), fw / n + 0.6, fh);
      }
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    for (let i = 0; i <= n; i += 1) ctx.lineTo(x0 + (i / n) * fw, y0 + wave(i / n));
    for (let i = n; i >= 0; i -= 1) ctx.lineTo(x0 + (i / n) * fw, y0 + fh + wave(i / n));
    ctx.closePath();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Le pédalo Keur Keur : coque rose, siège, toboggan. Roue à aubes qui tourne quand on y est assis.
  function pedalo(ctx, t, crowd) {
    const [dx, dy] = pedaloMove(t);
    const image = Ink.sprite(ctx, "plage-pedalo", 170, 96, (g) => {
      g.translate(64, 62);
      // Toboggan et sa tour.
      for (const x of [6, 22]) stroke(g, [[x, -34], [x, 0]], { width: 5, color: INK, inner: "#f7f2ea", innerWidth: 2.4 });
      for (let y = -28; y < 0; y += 8) stroke(g, [[6, y], [22, y]], { width: 3.4, color: INK, inner: "#f7f2ea", innerWidth: 1.4 });
      paint(g, hand([[2, -38], [26, -38], [26, -32], [2, -32]], { seed: 151, amp: 0.2 }), { fill: "#f7f2ea", dark: "rgba(0,0,0,.2)", shadow: [0, 2], line: 2.2 });
      const top = SLIDE.map(([x, y]) => [x, y]);
      const chute = [...top, [86, 3], ...top.slice().reverse().map(([x, y]) => [x - 2, y + 7])];
      paint(g, Ink.soften(chute, 1, true), { fill: "#62d9ff", dark: "rgba(10, 60, 120, .45)", light: "rgba(230, 250, 255, .7)", shadow: [0, 3], shine: [0, 2], line: 2.6 });
      stroke(g, [[50, -16], [50, 0]], { width: 4, color: INK, inner: "#f7f2ea", innerWidth: 1.8 });
      // Siège et dossier.
      paint(g, hand([[-46, -36], [-38, -38], [-34, -10], [-42, -8]], { seed: 152, amp: 0.3, round: 2 }), { fill: "#f7f2ea", dark: "rgba(0,0,0,.2)", shadow: [3, 0], line: 2.4 });
      paint(g, hand([[-42, -14], [-12, -14], [-12, -8], [-42, -8]], { seed: 153, amp: 0.2, round: 2 }), { fill: "#ff5c8a", dark: "rgba(120,10,40,.4)", light: "rgba(255,220,230,.5)", shadow: [0, 2], shine: [0, 1], line: 2.2 });
      stroke(g, [[-27, -8], [-27, 0]], { width: 4, color: INK, inner: "#f7f2ea", innerWidth: 1.8 });
      // Pont.
      paint(g, hand([[-52, -1], [48, -1], [48, 5], [-52, 5]], { seed: 154, amp: 0.3 }), { ...WOOD, shadow: [0, 2], line: 2.4 });
      // Flotteur rose (à moitié dans l'eau).
      const hull = hand([[-62, 4], [56, 4], [64, 10], [54, 24], [-56, 24], [-66, 12]], { seed: 155, amp: 0.6, round: 2 });
      paint(g, hull, { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .5)", light: "rgba(255, 220, 230, .6)", shadow: [0, 5], shine: [0, 3], line: 2.8 });
      if (IMG.keur) Maps.imageContain(g, IMG.keur, -8, 4, 18, 18);
      Ink.signText(g, "KEUR KEUR", 30, 14, { size: 10, color: "#fff3cf", seed: 156, line: 2.4 });
    });
    const x = PEDALO.x + dx;
    const y = PEDALO.y + dy;
    const seated = crowd.some((p) => p.body.sit && p.body.ground && p.body.ground.move === pedaloMove);
    // Roue à aubes à l'arrière.
    const spin = t * (seated ? 6 : 0.8);
    ctx.save();
    ctx.translate(x - 66, y + 10);
    for (let i = 0; i < 6; i += 1) {
      const a = spin + (i / 6) * TAU;
      stroke(ctx, [[0, 0], [Math.cos(a) * 15, Math.sin(a) * 15]], { width: 5, color: INK, inner: "#f7f2ea", innerWidth: 2.4 });
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fillStyle = "#ffd23e";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    ctx.drawImage(image, x - 64, y - 62, 170, 96);
  }

  // Algues qui ondulent au fond.
  const WEEDS = [[640, 40], [664, 56], [818, 74], [834, 52], [930, 82], [1010, 50], [1024, 66]];
  function seaweed(ctx, t) {
    for (const [x, h] of WEEDS) {
      const base = gy(x) + 2;
      const line = [];
      for (let k = 0; k <= 8; k += 1) {
        const u = k / 8;
        line.push([x + Math.sin(t * 1.6 + x + u * 3) * 7 * u, base - h * u]);
      }
      stroke(ctx, line, { width: 7, color: INK, inner: "#3fae5a", innerWidth: 4 });
    }
  }

  // Petit banc de poissons, et un qui saute hors de l'eau de temps en temps.
  function fish(ctx, t) {
    for (let i = 0; i < 4; i += 1) {
      const p = (t * 0.06 + i * 0.05) % 2;
      const goingRight = p < 1;
      const u = goingRight ? p : 2 - p;
      const x = 820 + u * 200 + i * 9;
      const y = 640 + Math.sin(t * 2 + i) * 6 + (i % 2) * 12;
      fishShape(ctx, x, y, goingRight ? 1 : -1, ["#ffd23e", "#ff8a5c", "#62d9ff", "#ffd23e"][i], 0);
    }
    const cycle = t % 7.5;
    if (cycle < 1) {
      const x0 = 820 + Math.floor(t / 7.5) * 97 % 160;
      const x = x0 + cycle * 70;
      const y = SEA_Y + 6 - Math.sin(cycle * Math.PI) * 70;
      fishShape(ctx, x, y, 1, "#ff8a5c", Math.cos(cycle * Math.PI) * -0.9);
      if (Math.abs(cycle - 0.02) < 0.02 || Math.abs(cycle - 0.98) < 0.02) splash(x, SEA_Y, 5, 400);
    }
  }

  function fishShape(ctx, x, y, dir, color, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5.5, 0, 0, TAU);
    ctx.moveTo(-7, 0);
    ctx.lineTo(-15, -6);
    ctx.lineTo(-15, 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4, -1.5, 1.4, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
  }

  // Buzzer : s'enfonce et s'allume quand on se pose dessus. Avec quelqu'un sur le fauteuil : jackpot.
  let buzzedAt = -10;
  let jackpotAt = -10;
  function buzzerTop(ctx, t, crowd) {
    const pressed = crowd.some((p) => p.body.ground === buzzer || (Math.abs(p.body.x - BUZZER.x) < 16 && Math.abs(p.body.y - BUZZER.y) < 3));
    if (pressed && t - buzzedAt > 0.8) {
      buzzedAt = t;
      sfx("buzzer", BUZZER.x, BUZZER.y);
      if (crowd.some((p) => p.body.sit && p.body.ground === hotSeat)) {
        jackpotAt = t;
        sfx("jackpot", HOTSEAT.x, HOTSEAT.y);
      }
      for (let i = 0; i < 6; i += 1) bubbles.push({ x: BUZZER.x + (Math.random() - 0.5) * 16, y: BUZZER.y - 6, r: 2 + Math.random() * 3, vy: -40 - Math.random() * 40, life: 2 });
    }
    const glow = Math.max(pressed ? 1 : 0, 1 - (t - buzzedAt) * 2);
    const { x, y } = BUZZER;
    if (glow > 0) {
      const halo = ctx.createRadialGradient(x, y, 2, x, y, 46);
      halo.addColorStop(0, `rgba(255, 90, 60, ${0.6 * glow})`);
      halo.addColorStop(1, "rgba(255, 90, 60, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(x - 46, y - 46, 92, 92);
    }
    const sink = pressed ? 4 : 0;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 15, 9 - sink, 0, Math.PI, TAU);
    ctx.fillStyle = glow > 0 ? "#ff6a4a" : "#d8323a";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x - 5, y + 1 + sink / 2, 4, 2, -0.3, 0, TAU);
    ctx.fillStyle = "rgba(255,255,255,.6)";
    ctx.fill();
  }

  // Le micro du phare : grille qui brille, faisceau qui balaie la mer, ondes radio et notes.
  function micro(ctx, t) {
    const x = PHARE.x;
    const y = PHARE.head;
    const turn = Math.cos(t * 0.7);
    for (const side of [-1, 1]) {
      const len = 520 * Math.max(0, side < 0 ? turn : -turn);
      if (len < 10) continue;
      const beam = ctx.createLinearGradient(x, y, x + side * len, y);
      beam.addColorStop(0, "rgba(255, 236, 160, .45)");
      beam.addColorStop(1, "rgba(255, 236, 160, 0)");
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + side * len, y - 6 - len * 0.12);
      ctx.lineTo(x + side * len, y + 16 + len * 0.14);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fillStyle = beam;
      ctx.fill();
    }
    for (let i = 0; i < 3; i += 1) {
      const p = (t * 0.4 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(x, y, 34 + p * 60, -2.4, -0.7);
      ctx.strokeStyle = `rgba(255, 210, 62, ${0.6 * (1 - p)})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    const head = Ink.sprite(ctx, "plage-mic-head", 64, 64, (g) => {
      g.translate(32, 32);
      paint(g, circlesPath([[0, 0, 26]]), { fill: "#d6dae6", dark: "rgba(40, 40, 70, .45)", light: "rgba(255, 255, 255, .85)", shadow: [5, 5], shine: [4, 4], line: 3 });
      g.save();
      g.beginPath();
      g.arc(0, 0, 23, 0, TAU);
      g.clip();
      g.strokeStyle = "rgba(40, 40, 70, .4)";
      g.lineWidth = 1.2;
      for (let k = -40; k <= 40; k += 6) {
        g.beginPath();
        g.moveTo(k, -26);
        g.lineTo(k + 26, 26);
        g.moveTo(k + 26, -26);
        g.lineTo(k, 26);
        g.stroke();
      }
      g.restore();
    });
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 60);
    glow.addColorStop(0, `rgba(255, 220, 120, ${0.35 + pulse * 0.25})`);
    glow.addColorStop(1, "rgba(255, 220, 120, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 60, y - 60, 120, 120);
    ctx.drawImage(head, x - 32, y - 32, 64, 64);
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, TAU);
    ctx.fillStyle = `rgba(255, 230, 140, ${0.35 + pulse * 0.3})`;
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const p = (t * 0.33 + i / 3) % 1;
      note(ctx, x - 30 - p * 40 + Math.sin(p * 6 + i) * 8, y - 20 - p * 90, 1 - p, i + 2);
    }
    // Lumière rouge de l'antenne.
    ctx.beginPath();
    ctx.arc(1150, PHARE.gallery - 52, 3.6, 0, TAU);
    ctx.fillStyle = Math.floor(t * 1.5) % 2 ? "#ff3b3b" : "#7a1b1b";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // ---------- Devant les personnages : la mer, l'écume, les bulles ----------

  const drops = [];
  const bubbles = [];
  function splash(x, y, count, speed) {
    const strength = Math.min(1.5, 0.5 + speed / 700);
    for (let i = 0; i < count; i += 1) drops.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 200, vy: (-120 - Math.random() * 180) * strength, life: 0.8 });
  }

  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    // Projecteurs sur le fauteuil quand quelqu'un s'y assoit.
    const seated = crowd.some((p) => p.body.sit && p.body.ground === hotSeat);
    if (seated) {
      for (const side of [-1, 1]) {
        const beam = ctx.createLinearGradient(0, SEA_Y, 0, HOTSEAT.y);
        beam.addColorStop(0, "rgba(255, 240, 180, 0)");
        beam.addColorStop(1, `rgba(255, 240, 180, ${0.28 + Math.sin(t * 5) * 0.05})`);
        ctx.beginPath();
        ctx.moveTo(HOTSEAT.x + side * 70, SEA_Y);
        ctx.lineTo(HOTSEAT.x + side * 50, SEA_Y);
        ctx.lineTo(HOTSEAT.x + side * 4, HOTSEAT.y + 8);
        ctx.lineTo(HOTSEAT.x + side * 30, HOTSEAT.y + 8);
        ctx.closePath();
        ctx.fillStyle = beam;
        ctx.fill();
      }
      if (Math.random() < dt * 4) bubbles.push({ x: HOTSEAT.x + (Math.random() - 0.5) * 30, y: HOTSEAT.y - 10, r: 2 + Math.random() * 2, vy: -50, life: 2.5 });
    }
    Props.water(ctx, t, dt, crowd, SEA, land.samples, { wave: 2.2, colors: ["rgba(80, 190, 235, .4)", "rgba(20, 90, 160, .62)"], glints: 10 });
    // Écume qui va et vient sur le sable et au pied de la falaise.
    const lap = Math.sin(t * 1.3);
    ctx.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const x = SEA.x1 - 26 - lap * 10 + i * 4;
      const y = gy(x) - 2 + Math.sin(i * 1.7 + t * 3) * 1.4;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = "rgba(255, 255, 255, .85)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();
    for (const x of [SEA.x2 - 6, 548, 610, 672, 734, 796]) {
      if (x > SEA.x2 || x < SEA.x1) continue;
      ctx.beginPath();
      ctx.ellipse(x, Props.surface(SEA, x, t, 2.2) + 1, 9 + Math.sin(t * 2 + x) * 2, 2.4, 0, 0, TAU);
      ctx.strokeStyle = "rgba(255, 255, 255, .7)";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    // Bulles de ceux qui plongent.
    for (const person of crowd) {
      const b = person.body;
      if (b.swim && b.y - SEA_Y > 50 && Math.random() < dt * 3) bubbles.push({ x: b.x + b.d * 8, y: b.y - 50, r: 1.6 + Math.random() * 2, vy: -60, life: 2 });
    }
    if (t - jackpotAt < 2.5 && Math.random() < dt * 14) bubbles.push({ x: HOTSEAT.x + (Math.random() - 0.5) * 40, y: HOTSEAT.y, r: 6, vy: -70, life: 2.4, coin: true });
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const b = bubbles[i];
      b.life -= dt;
      b.y += b.vy * dt;
      b.x += Math.sin(b.y / 9) * 0.4;
      if (b.life <= 0 || b.y < SEA_Y + 4) { bubbles.splice(i, 1); continue; }
      if (b.coin) Art.kafCoin(ctx, b.x, b.y, b.r);
      else {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, TAU);
        ctx.strokeStyle = "rgba(230, 250, 255, .85)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const s = drops[i];
      s.life -= dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0 || (s.vy > 0 && s.y > SEA_Y + 4)) { drops.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, TAU);
      ctx.fillStyle = `rgba(220, 245, 255, ${Math.min(1, s.life * 2)})`;
      ctx.fill();
    }
    // Texte « BZZZ » qui monte du buzzer.
    const since = t - buzzedAt;
    if (since < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - since;
      Ink.signText(ctx, t - jackpotAt < 1 ? "JACKPOT !" : "BZZZ !", BUZZER.x, BUZZER.y - 30 - since * 30, { size: 14, color: "#ffd23e", seed: 161 });
      ctx.restore();
    }
  }

  Maps.define({
    id: "plage",
    name: "La Plage",
    spawn: { x: 170, y: gy(170) - 2 },
    surfaces,
    climbs,
    waters: [SEA],
    // Le Micro-Phare émet Immigré FM : on l'entend de plus en plus fort en s'en approchant.
    // Le micro du phare : plein volume sur toute la galerie (et là, la mer se tait), puis ça s'éloigne.
    // Fort sur toute la falaise (dès le belvédère), à fond contre le micro ; faible au plongeoir.
    radios: [{ x: PHARE.x, y: PHARE.head - 26, y2: PHARE.gallery, full: 40, peak: 230, range: 520, zone: { x1: LANDING.x1 - 12, x2: 1300, y1: 120, y2: LANDING.y + 14, level: 0.9 } }],
    exits: [
      { side: "left", to: "kafville", spawn: { x: 1240, y: 578, d: -1 } },
      { side: "right", to: "oasis", spawn: { x: 44, y: 560, d: 1 } },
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
