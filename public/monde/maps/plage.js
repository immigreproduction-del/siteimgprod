/* La Plage illustrée — à droite de Kafville. Le décor est une illustration (assets/monde/plage/plage.webp) ;
   la mer au loin est à part (mer.webp), pour que le voilier et le reflet du soleil passent derrière la
   plage. Le comptoir du Kaf'Bar est un vrai bar (bar.js) : on y commande ses verres, servis par le
   barman, un Minou qui accueille, secoue son shaker, essuie et fredonne.
   Le décor s'utilise (flèche ↓ au-dessus de la tête quand c'est possible) : ↓ au seau pour bâtir un
   château de sable (sauter dessus le rase), ↓ à la fenêtre du phare pour toquer, ↓ à côté d'une noix de
   coco tombée pour la boire, ↓ sur le crabe enterré pour le déloger ; s'asseoir au transat ou dans le
   pédalo (qui part en balade) ; atterrir sur la pièce en sable (elle passe à l'or), sur le micro (larsen)
   ou sur le toit du bar (la guirlande se balance) ; rebondir sur le parasol (la toile gondole) ; le
   toboggan fait whoosh et gicle.
   Tout ce qui bouge est posé par-dessus : la guirlande du Kaf'Bar, les noix de coco, la mouette
   et le kebab, le crabe, la grenouille du ponton, le grand toboggan et son eau qui coule, le tremplin,
   le drapeau keur keur / ouin ouin, le pédalo, la vie sous l'eau (banc de poissons, tortue, méduses,
   pieuvre cachée derrière son rocher), les ondes et le faisceau du Micro-Phare. Les enseignes sont
   écrites ici (l'illustration les laisse vides).
   Chemins : tabouret → comptoir → toit → tronc → couronne du palmier ; parasol (rebond) → palmier ;
   sable → ponton → échelle de la tour → plateforme → toit rayé ; plateforme → toboggan → plouf ;
   tremplin (rebond) → toboggan ; mer → pédalo ;
   mer → échelle de corde → belvédère → falaise → échelle du phare → galerie → haut du micro. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Props = window.Props;
  const Art = window.WorldArt;
  const Physics = window.WorldPhysics;
  const { WOOD, post, board, railing, ladder, near, note, sparkle } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, stroke, spline, tube, pathOf, terrain, ledge, vertical, lerp } = Ink;
  const TAU = Math.PI * 2;
  const sfx = (name, x, y, vol) => window.WorldSound?.play(name, { x, y, vol });
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const at = (points) => points.map(([x, y]) => [P(x), P(y)]);
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  // Hauteur d'une ligne brisée (points déjà ramenés à la carte) à l'abscisse x.
  const lineAt = (points, x) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i += 1) {
      if (x <= points[i][0]) return lerp(points[i - 1][1], points[i][1], (x - points[i - 1][0]) / (points[i][0] - points[i - 1][0]));
    }
    return points[points.length - 1][1];
  };

  // Le sable, le fond de la mer, la paroi de la falaise puis son sommet jusqu'au bord droit.
  const land = terrain(at([[-50, 667], [0, 667], [100, 666], [120, 676], [138, 691], [160, 695], [300, 697], [420, 696], [462, 693], [500, 684], [560, 681], [700, 683], [725, 699], [745, 717], [768, 750], [792, 805], [818, 852], [860, 875], [920, 890], [1000, 909], [1100, 919], [1220, 918], [1330, 917], [1350, 905], [1372, 850], [1392, 790], [1406, 722], [1414, 640], [1422, 560], [1438, 524], [1460, 514], [1560, 512], [1720, 513]]));
  const gy = land.heightAt;

  const HORIZON = P(566);
  const SEA_Y = P(718);
  // L'eau va du bord de la coupe, sous la plage, jusqu'à la falaise. On n'y entre que par le rivage
  // (SHORE) : à sa gauche, le sable est au-dessus de l'eau.
  const SEA = { x1: P(520), x2: 0, y: SEA_Y, bottom: 760 };
  { let x = P(1500); while (gy(x) <= SEA_Y) x -= 1; SEA.x2 = x; }
  const SHORE = (() => { let x = P(600); while (gy(x) <= SEA_Y) x += 1; return x; })();
  // Le fond vu à travers l'eau : le sable en coupe sous la plage, puis le vrai fond.
  const BED = [...at([[520, 736], [580, 770], [650, 800], [700, 830], [760, 852]]), ...land.samples.filter(([x]) => x > P(800))];

  const ROOF_L = at([[104, 519], [140, 492], [180, 465], [222, 437], [285, 402]]);
  const ROOF_R = at([[285, 402], [350, 440], [380, 458], [420, 487], [458, 516]]);
  const ROOF = [...ROOF_L, ...ROOF_R.slice(1)];
  // Le comptoir n'est praticable qu'entre les tabourets : au-dessus d'un tabouret, on retombe dessus.
  const COUNTER = [[150, 195], [237, 267], [309, 337], [379, 412]].map(([x1, x2]) => span(x1, x2, 624));
  const STOOLS = [216, 288, 358].map(P);
  const STOOL_Y = P(641);
  const CROWN = span(248, 414, 266);
  // Le comptoir du Kaf'Bar, où l'on commande (carte des verres de bar.js, payée en Kafpoints). Le
  // barman sert là où il se trouve : tap suit sa position (voir bartender).
  const BAR = { x1: P(140), x2: P(425), top: P(623), tap: P(282), slide: [P(165), P(400)] };
  const BARMAN_Y = P(655);
  const BARMAN_RANGE = [P(180), P(392)];
  const PARASOL = span(505, 595, 478, { bounce: 1120 });
  const ROOFS = [...ledge(ROOF_L), ...ledge(ROOF_R)];
  const TRANSAT = span(530, 572, 652, { seat: true });
  const SAND_COIN = span(604, 646, 598);
  // La pièce en sable (son disque dans l'illustration), le seau et la pelle juste à droite, et la place
  // du château de sable qu'on bâtit avec, entre le transat et le seau.
  const COIN = { x: P(624), y: P(633), rx: P(43), ry: P(39) };
  const BUCKET = { x: P(632), half: P(16) };
  const CASTLE = { x: P(590), y: gy(P(590)), half: P(34), scale: 1.2 };
  // La fenêtre du Micro-Phare, au pied de la tour (arrondie en haut, croisillon au milieu). On toque en se
  // tenant juste à sa gauche, pour qu'elle reste visible.
  const DOOR = { x: P(1510), half: P(18), win: [P(1537), P(458), P(30), P(35)] };
  const PIER = span(672, 1071, 657);
  const BOLLARD = span(802, 834, 614);
  const SPRING = span(1022, 1068, 653, { bounce: 1180 });
  const POSTS = [742, 817, 902, 982, 1052].map(P);
  // Le feu de camp, entre le panneau KAFVILLE et le bar : une bûche à gauche, le rocher du décor à droite
  // (log : on y fait griller une guimauve). On arrive de Kafville juste à gauche de la bûche.
  const FIRE = { x: P(100), y: gy(P(100)) };
  const LOG = { x1: P(56), x2: P(86), y1: gy(P(71)) - 9, y2: gy(P(71)) - 9, seat: true, log: true };
  const ROCK_SEAT = { x1: P(122), x2: P(139), y1: P(672), y2: P(672), seat: true, log: true };
  // La tortue de mer traverse la baie, aller et retour (horloge commune). Sa carapace est un siège au
  // fond de l'eau : on plonge dessus en tenant ↓ et elle nous emmène.
  const TURTLE = { x1: P(830), x2: P(1290), y: P(796), period: 56 };
  const turtleAt = (t) => {
    const u = (t % TURTLE.period) / TURTLE.period;
    const going = u < 0.5;
    return { x: lerp(TURTLE.x1, TURTLE.x2, smooth(0, 1, going ? u * 2 : (1 - u) * 2)), y: TURTLE.y + Math.sin(t * 0.7) * 8, dir: going ? 1 : -1 };
  };
  const turtleMove = (t) => {
    const at = turtleAt(t);
    return [at.x - TURTLE.x1, at.y - TURTLE.y];
  };
  const SHELL = { x1: TURTLE.x1 - 20, x2: TURTLE.x1 + 20, y1: TURTLE.y - 17, y2: TURTLE.y - 17, seat: true, move: turtleMove };
  const PEDALO = { x: P(1262), y: SEA_Y - 8 };
  // Le grand toboggan : une tour au début du ponton (échelle, plateforme, toit rayé et son mât), puis la
  // glissière qui passe au-dessus du ponton et finit dans la mer.
  const TOWER = { x1: P(676), x2: P(800), legs: [P(688), P(792)], ladder: [P(726), P(756)] };
  const DECK = span(676, 800, 362);
  const AWNING = at([[664, 304], [740, 270], [816, 304]]);
  const MAST = { x: P(740), top: P(222) };
  const CHUTE = at([[800, 362], [825, 371], [850, 388], [874, 412], [897, 442], [920, 474], [945, 505], [972, 533], [1002, 557], [1032, 577], [1060, 595], [1082, 615], [1100, 642], [1114, 676], [1126, 712], [1136, 742]]);
  const CHUTE_SPEED = 230;                // px/s le long de la glissière : on a le temps de profiter
  const CHUTE_POSTS = [[P(905), PIER.y1 + 3], [P(1012), PIER.y1 + 3], [P(1094), P(790)]];
  // Là où la glissière entre dans l'eau (pour l'écume).
  const CHUTE_DIVE = (() => { let x = CHUTE[0][0]; while (lineAt(CHUTE, x) < SEA_Y) x += 1; return x; })();
  const LANDING = span(1310, 1452, 514);
  const GALLERY = span(1458, 1646, 268);
  const MIC = { x: P(1553), y: P(187), top: span(1526, 1580, 142) };

  // Le pédalo dérive et tangue (horloge commune : tout le monde le voit au même endroit). Quand quelqu'un
  // y est assis, il pédale : power monte doucement et le pédalo part en balade d'un bout à l'autre de la
  // baie, toujours sur l'horloge commune (chacun voit le même assis, power redescend à 0 après).
  const ride = { power: 0, spin: 0 };
  const pedaloMove = (t) => [Math.sin(t * 0.5) * 6 + Math.sin(t * 1.1) * 30 * ride.power, Math.sin(t * 1.3) * 3];
  const pedal = (x1, x2, y1, y2, extra = {}) => ({ x1: PEDALO.x + x1, x2: PEDALO.x + x2, y1: PEDALO.y + y1, y2: PEDALO.y + y2, move: pedaloMove, ...extra });

  const surfaces = [
    ...land.surfaces,
    ...ROOFS,
    ...COUNTER,
    ...STOOLS.map((x) => ({ x1: x - P(19), x2: x + P(19), y1: STOOL_Y, y2: STOOL_Y, seat: true })),
    CROWN,
    PARASOL,
    TRANSAT,
    SAND_COIN,
    LOG,
    ROCK_SEAT,
    { x1: P(646), x2: P(676), y1: P(679), y2: P(657) },                                   // marche du sable au ponton
    PIER,
    BOLLARD,
    DECK,                                                                                 // plateforme du toboggan
    ...ledge(AWNING),                                                                     // son toit rayé
    ...CHUTE.slice(1).map(([x, y], i) => ({ x1: CHUTE[i][0], y1: CHUTE[i][1], x2: x, y2: y, slide: true, slideSpeed: CHUTE_SPEED })),
    SPRING,
    pedal(-50, 28, 0, 0),                                                                 // pont du pédalo
    pedal(-40, -14, -12, -12, { seat: true }),                                            // siège
    SHELL,                                                                                // carapace de la tortue
    LANDING,                                                                              // belvédère
    span(1363, 1420, 484),                                                                // sa rambarde
    GALLERY,
    MIC.top,                                                                              // haut du micro
  ];

  const climbs = [
    { x1: P(300), x2: P(345), y1: CROWN.y1, y2: P(440) },             // tronc du palmier, du toit à la couronne
    { x1: P(722), x2: P(760), y1: DECK.y1, y2: PIER.y1 },             // échelle de la tour du toboggan
    { x1: P(1316), x2: P(1360), y1: LANDING.y1, y2: P(840) },         // échelle de corde
    { x1: P(1608), x2: P(1640), y1: GALLERY.y1, y2: gy(P(1624)) + 2 }, // échelle du phare
  ];

  // ---------- Ciel et mer au loin ----------

  // Le ciel et le soleil suivent l'heure réelle (sky.js, teintes de jour dans SKY).
  const SKY = { colors: ["#3b6fd6", "#7fb0ee", "#ffbf8e", "#ffdca8"], bottom: HORIZON };
  const art = () => Maps.plage?.img || {};

  // La mer au loin (mer.webp) : sous le voilier et le reflet du soleil, derrière tout le reste.
  function paintSky(ctx) {
    const { mer } = art();
    if (mer) ctx.drawImage(mer, 0, P(556), W, P(168));
    else {
      ctx.fillStyle = vertical(ctx, HORIZON, SEA_Y, [[0, "#5aa8f0"], [1, "#2a8ee8"]]);
      ctx.fillRect(0, HORIZON, W, SEA_Y - HORIZON + 4);
    }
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
      for (let i = 0; HORIZON + 5 + i * 12 < SEA_Y - 6; i += 1) {
        const y = HORIZON + 5 + i * 12;
        const w = 26 + i * 8 + Math.sin(t * 2.2 + i * 1.7) * 6;
        const x = shine.x + Math.sin(t * 1.4 + i * 2.3) * 8;
        ctx.fillStyle = `rgba(${shine.color}, ${Math.max(0, (0.55 - i * 0.035 + Math.sin(t * 3 + i) * 0.08) * Math.min(1, shine.a))})`;
        ctx.fillRect(x - w / 2, y, w, 2.2);
      }
    }
    // Voilier doré qui traverse au loin (il passe derrière les îles).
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

  // ---------- Décor fixe : l'illustration et ses enseignes ----------

  function paintBack(ctx) {
    const { decor } = art();
    if (!decor) return;
    ctx.drawImage(decor, 0, 0, W, H);
    signs(ctx);
    slideTower(ctx);
    campfireBack(ctx);
    oasisSign(ctx);
  }

  // Le grand toboggan, posé sur le ponton : supports, tour en bois, échelle, plateforme, toit rayé
  // rose et blanc avec son mât, puis la glissière bleue qui plonge dans la mer.
  function slideTower(ctx) {
    const [l, r] = TOWER.legs;
    const [a, b] = TOWER.ladder;
    const deck = DECK.y1;
    const foot = PIER.y1 + 3;
    // Supports de la glissière, derrière elle (celui de la mer descend sous l'eau).
    CHUTE_POSTS.forEach(([x, bottom], i) => post(ctx, x, lineAt(CHUTE, x) + 10, bottom, 10, 171 + i));
    // Pieds de derrière (plus sombres), croisillons, pieds de devant, échelle.
    for (const x of [l + 9, r + 9]) post(ctx, x, deck + 6, foot - 3, 9, 174 + x, "#6b3a1a");
    const brace = { width: 7, color: INK, inner: "#a8692f", innerWidth: 3.6 };
    for (const [y1, y2] of [[deck + 24, deck + 112], [deck + 112, foot - 14]]) {
      stroke(ctx, [[l, y1], [r, y2]], brace);
      stroke(ctx, [[r, y1], [l, y2]], brace);
    }
    post(ctx, l, deck, foot, 12, 176);
    post(ctx, r, deck, foot, 12, 177);
    ladder(ctx, a, deck - 2, b, foot);
    // Plateforme et petite rambarde côté plage.
    board(ctx, TOWER.x1, deck, TOWER.x2, deck, 12, 178);
    railing(ctx, TOWER.x1 + 2, TOWER.x1 + 34, deck, 24, 179);
    // Poteaux du toit, toit rayé (bord festonné), mât.
    const [eaveL, ridge, eaveR] = AWNING;
    for (const x of [l + 4, r - 4]) post(ctx, x, eaveL[1] + 4, deck, 7, 181 + x, "#f3ead8");
    const scallops = [];
    for (let i = 0; i <= 8; i += 1) {
      const x = lerp(eaveR[0], eaveL[0], i / 8);
      scallops.push([x, eaveR[1] + 8], ...(i < 8 ? [[x - (eaveR[0] - eaveL[0]) / 16, eaveR[1] + 15]] : []));
    }
    const roof = Ink.soften([eaveL, ridge, eaveR, ...scallops], 1, true);
    paint(ctx, roof, { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .4)", light: "rgba(255, 220, 230, .5)", shadow: [0, 4], shine: [0, 2], line: 0 });
    ctx.save();
    ctx.clip(pathOf(roof));
    ctx.fillStyle = "rgba(255, 250, 240, .92)";
    const stripe = (eaveR[0] - eaveL[0]) / 8;
    for (let i = 0; i < 8; i += 2) {
      const x = eaveL[0] + i * stripe;
      ctx.beginPath();
      ctx.moveTo(ridge[0], ridge[1] - 4);
      ctx.lineTo(x, eaveL[1] + 20);
      ctx.lineTo(x + stripe, eaveL[1] + 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    paint(ctx, roof, { line: 2.6 });
    stroke(ctx, [[MAST.x, ridge[1] + 2], [MAST.x, MAST.top]], { width: 5, color: INK, inner: "#f3ead8", innerWidth: 2.4 });
    ctx.beginPath();
    ctx.arc(MAST.x, MAST.top - 3, 4.5, 0, TAU);
    ctx.fillStyle = "#ffd23e";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // La glissière : un tube dont le bord du haut suit la ligne où l'on glisse.
    const line = spline(CHUTE, 6);
    const width = 26;
    // Ligne parallèle à la glissière, décalée vers le dessous.
    const below = (offset) => line.map(([x, y], i) => {
      const p = line[Math.max(0, i - 1)];
      const n = line[Math.min(line.length - 1, i + 1)];
      const dx = n[0] - p[0];
      const dy = n[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      return [x - (dy / len) * offset, y + (dx / len) * offset];
    });
    const center = below(width / 2 - 4);
    const chute = tube(center, width);
    paint(ctx, chute, { fill: "#5fd0ff", dark: "rgba(10, 70, 140, .45)", light: "rgba(230, 250, 255, .7)", shadow: [0, 4], shine: [0, 2], line: 0 });
    stroke(ctx, below(width - 9), { width: 4, color: "#ff5c8a" });
    paint(ctx, chute, { line: 2.8 });
    // Jointures des tronçons et reflet du rebord.
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(10, 60, 120, .35)";
    ctx.lineWidth = 2;
    for (let i = 6; i < center.length - 3; i += 7) {
      const [x, y] = center[i];
      const [nx, ny] = center[i + 1];
      const len = Math.hypot(nx - x, ny - y) || 1;
      const ux = -(ny - y) / len;
      const uy = (nx - x) / len;
      ctx.beginPath();
      ctx.moveTo(x - ux * (width / 2 - 2), y - uy * (width / 2 - 2));
      ctx.lineTo(x + ux * (width / 2 - 2), y + uy * (width / 2 - 2));
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255, 255, 255, .8)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 2) : ctx.moveTo(x, y + 2)));
    ctx.stroke();
    ctx.restore();
  }

  function signs(ctx) {
    // Enseigne du Kaf'Bar, sur la planche rouge.
    Ink.signText(ctx, "KAF'BAR", P(282), P(523), { size: 19, color: "#ffd23e", tilt: -0.01, seed: 64 });
    // Ardoise du menu, à la craie.
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.font = `700 7px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd23e";
    ctx.fillText("MENU KP", P(189), P(566));
    ctx.font = `700 7px ${SIGN}`;
    [["BIÈRE", "10"], ["NÉON", "15"], ["DIABOLO", "5"]].forEach(([name, price], i) => {
      const y = P(582 + i * 14);
      ctx.textAlign = "left";
      ctx.fillStyle = "#f4f0e6";
      ctx.fillText(name, P(166), y);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffd23e";
      ctx.fillText(price, P(209), y);
    });
    ctx.restore();
    // Affiche de QVGDK : Mr SkyJames.
    ctx.save();
    ctx.beginPath();
    ctx.rect(P(353), P(568), P(39), P(42));
    ctx.clip();
    Maps.imageContain(ctx, IMG.sky, P(353), P(568), P(39), P(42));
    ctx.restore();
    Ink.signText(ctx, "QVGDK", P(372), P(564), { size: 7, color: "#e5484d", ink: "#fff6e0", seed: 54, line: 1.6 });
    // Flèche vers Kafville.
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = `700 10px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("KAFVILLE", P(58), P(630));
    ctx.restore();
    // Micro-Phare : panneau de la galerie et logo dans le hublot doré.
    Ink.signText(ctx, "IMMIGRÉ FM", P(1541), P(288), { size: 14, color: "#ffd23e", seed: 106 });
    if (IMG.ip) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(P(1551), P(377), P(19), 0, TAU);
      ctx.fillStyle = "#120c10";
      ctx.fill();
      ctx.clip();
      Maps.imageCover(ctx, IMG.ip, P(1532), P(358), P(38), P(38), 0.45);
      ctx.restore();
    }
  }

  // ---------- Ce qui bouge ----------

  let lastT = 0;
  const groundAt = (x, t) => {
    let best = Infinity;
    for (const s of surfaces) {
      const y = Physics.surfaceY(s, x, t);
      if (y !== null && y < best) best = y;
    }
    return best;
  };

  // La grenouille du ponton, lunettes de soleil sur le nez.
  const FROGS = [WorldFrogs.create({ spots: [[P(700), PIER.y1], [P(860), PIER.y1], [P(1000), PIER.y1]], range: [P(690), P(1010)], music: true, hat: "shades", lines: ["la mer est bonne ?", "le grand toboggan, t'oses pas"] })];

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    uses(t, dt, crowd);
    parasolPop(ctx, t);
    goldCoin(ctx, t);
    sandCastle(ctx, t);
    lighthouseWindow(ctx, t);
    campfire(ctx, t, dt);
    beachBall(ctx, t, dt, crowd);
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    bartender(ctx, t, dt, crowd);
    barLights(ctx, t);
    watchCrown(t, crowd);
    coconuts(ctx, t, dt, crowd);
    kebabAndGull(ctx, t, dt, crowd);
    crab(ctx, t, dt, crowd);
    chuteWater(ctx, t);
    springboard(ctx, t, crowd);
    bathingFlag(ctx, t, dt, crowd);
    octopus(ctx, t, dt, crowd);
    turtle(ctx, t, dt, crowd);
    school(ctx, t, dt, crowd);
    jellies(ctx, t, dt, crowd);
    jumpingFish(ctx, t);
    pedalo(ctx, t, dt, crowd);
    micro(ctx, t);
  }

  // Guirlande sous le chaume du bar : ampoules qui scintillent (et brillent la nuit, voir light).
  const BULB_COLORS = ["#ffd23e", "#ff5c8a", "#62d9ff", "#8fe36b"];
  const BULBS = [];
  for (let x = P(140); x <= P(424); x += 14) BULBS.push([x, lineAt(ROOF, x) + P(36) + Math.abs(Math.sin(BULBS.length * Math.PI / 2)) * 4]);
  const bulbOn = (t, i) => 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7);
  let roofAt = -99;
  function barLights(ctx, t) {
    // Quelqu'un atterrit sur le toit : la guirlande se balance.
    const swing = Math.exp(-Math.max(0, t - roofAt) * 2.5);
    const bulbs = swing < 0.02 ? BULBS : BULBS.map(([x, y], i) => [x + Math.sin(t * 9 + i * 0.8) * 2 * swing, y + Math.abs(Math.sin(t * 12 + i)) * 5 * swing]);
    stroke(ctx, bulbs, { width: 1.6, color: INK });
    bulbs.forEach(([x, y], i) => {
      ctx.beginPath();
      ctx.arc(x, y + 4, 3.4, 0, TAU);
      ctx.fillStyle = BULB_COLORS[i % 4];
      ctx.globalAlpha = 0.5 + bulbOn(t, i) * 0.5;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    });
  }

  // Quelqu'un atterrit sur la couronne du palmier : une noix de coco tombe.
  const onCrown = new WeakMap();
  function watchCrown(t, crowd) {
    for (const person of crowd) {
      const b = person.body;
      const on = b.ground === CROWN;
      if (on && !onCrown.get(person) && b.time - b.landed < 0.1 && person.isMe) dropCoconut(t);
      onCrown.set(person, on);
    }
  }

  // Noix de coco : trois sous les palmes, une tombe quand on atterrit sur la couronne.
  // Elle rebondit sur le toit, roule, se fait shooter, flotte puis revient sur l'arbre.
  const SPOTS = at([[318, 300], [334, 306], [350, 299]]);
  const nuts = SPOTS.map(([x, y]) => ({ home: [x, y], x, y, vx: 0, vy: 0, state: "tree", since: 0, grounded: false, spin: 0, kicked: 0 }));
  function dropCoconut(t) {
    const nut = nuts.find((n) => n.state === "tree");
    if (!nut) return;
    Object.assign(nut, { state: "free", since: t, vx: (Math.random() - 0.3) * 80, vy: 0, grounded: false, beached: false });
    shareNut(nut, t, "drop");
  }

  // Une noix partagée : son état, son âge et ce qui vient de lui arriver (e : drop, kick, push, crack).
  const NUT_STATES = ["tree", "free", "float", "gone"];
  const shareNut = (nut, t, e) => (nut.mine = true) && share(`nut${nuts.indexOf(nut)}`, { e, st: nut.state, x: round1(nut.x), y: round1(nut.y), vx: Math.round(nut.vx), vy: Math.round(nut.vy), g: nut.grounded ? 1 : 0, b: nut.beached ? 1 : 0, age: round1(t - nut.since), ...(nut.line !== undefined && { l: nut.line }) });
  function setNut(nut, state, at) {
    if (!NUT_STATES.includes(state.st)) return false;
    Object.assign(nut, {
      state: state.st, x: num(state.x, 0, W, nut.home[0]), y: num(state.y, -300, H + 100, nut.home[1]), vx: num(state.vx, -2000, 2000, 0), vy: num(state.vy, -3000, 3000, 0),
      grounded: Boolean(state.g), beached: Boolean(state.b), since: at - num(state.age, 0, 600, 0), kicked: at,
    });
    return true;
  }
  // Une noix bougée par un autre : elle repart de là (rattrapée de la latence), avec son effet.
  function nutShared(nut, state, at, person, t) {
    const was = nut.state;
    if (!setNut(nut, state, at)) return;
    nut.mine = false;
    catchUp((u, dt) => nutTick(nut, u, dt, []), at, Math.min(t, at + 1));
    if (state.e === "kick") sfx("thunk", nut.x, nut.y);
    if (state.e === "crack" && was !== "gone") nutCracked(nut, person, num(state.l, 0, LINES.coco.length - 1, 0), t);
  }

  // Une noix pas sur l'arbre : elle avance, puis disparaît (bue, perdue) et repousse au bout de 6 s.
  function nutTick(nut, t, dt, crowd) {
    if (nut.state === "tree") return;
    if (nut.state === "gone") {
      if (t - nut.since > 6) Object.assign(nut, { state: "tree", grow: t });
      return;
    }
    const steps = Math.max(1, Math.round(dt / Physics.STEP));
    for (let i = 0; i < steps; i += 1) nutStep(nut, dt / steps, t, crowd);
    const life = t - nut.since;
    if ((nut.state === "float" && life > 25) || life > 50) Object.assign(nut, { state: "gone", since: t });
  }

  function coconuts(ctx, t, dt, crowd) {
    for (const nut of nuts) {
      nutTick(nut, t, dt, crowd);
      if (nut.state === "gone") continue;
      if (nut.state === "tree") {
        nut.x = nut.home[0] + Math.sin(t * 1.1) * 2;
        nut.y = nut.home[1];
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
    // Mon coup de pied en passant (ceux des autres arrivent par leur message).
    for (const person of crowd) {
      const b = person.body;
      if (!person.isMe || nut.state === "float" || t - nut.kicked < 0.35 || Math.abs(b.vx) < 40) continue;
      if (Math.abs(b.x - nut.x) < 20 && nut.y > b.y - 30 && nut.y < b.y + 8) {
        nut.vx = Math.sign(b.vx) * (220 + Math.abs(b.vx) * 0.6);
        nut.vy = -260;
        nut.grounded = false;
        nut.beached = false;
        nut.kicked = t;
        sfx("thunk", nut.x, nut.y);
        shareNut(nut, t, "kick");
      }
    }
    if (nut.state === "float") {
      const top = Props.surface(SEA, nut.x, t, 2.2);
      nut.vy += ((top + 3 - nut.y) * 30 - nut.vy * 4) * dt;
      nut.vx += (-12 - nut.vx) * dt * 0.8;
      nut.x += nut.vx * dt;
      nut.y += nut.vy * dt;
      nut.spin += nut.vx * dt / 8;
      // Je la pousse en nageant dedans.
      for (const person of crowd) {
        if (!person.isMe || !person.body.swim || Math.abs(person.body.x - nut.x) > 24 || t - nut.kicked < 0.4) continue;
        nut.vx = (Math.sign(nut.x - person.body.x) || 1) * 150;
        nut.kicked = t;
        shareNut(nut, t, "push");
      }
      // Revenue au bord : elle s'échoue sur le sable.
      if (nut.x < SHORE + 4) Object.assign(nut, { state: "free", grounded: true, x: SHORE - 4, y: gy(SHORE - 4) - 6, vx: 0, vy: 0, beached: true });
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
      if (nut.x > SHORE && nut.x < SEA.x2 && nut.y > SEA_Y) {
        nut.state = "float";
        splash(nut.x, SEA_Y, 8, Math.abs(nut.vy));
        sfx("plop", nut.x, SEA_Y);
        nut.vy *= 0.25;
        return;
      }
      if (nut.vy >= 0) {
        for (const s of surfaces) {
          const y = Physics.surfaceY(s, nut.x, t);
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
  const PLATE = [P(322), P(624)];
  const PERCH = [(BOLLARD.x1 + BOLLARD.x2) / 2, BOLLARD.y1 - 9];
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
      g.x = (1 - e) * (1 - e) * PERCH[0] + 2 * (1 - e) * e * 460 + e * e * PLATE[0];
      g.y = (1 - e) * (1 - e) * PERCH[1] + 2 * (1 - e) * e * 380 + e * e * (PLATE[1] - 12);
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

  // Crabe : marche en crabe, fuit quand on approche, s'enterre s'il est coincé.
  const CRAB_MIN = P(440);
  const CRAB_MAX = SHORE - 6;
  const crabState = { x: P(640), dir: 1, mode: "walk", target: P(600), hide: 0, sunk: 0, until: 0, leap: null };
  function crab(ctx, t, dt, crowd) {
    const c = crabState;
    let threat = null;
    for (const person of crowd) {
      const b = person.body;
      if (Math.abs(b.x - c.x) < 90 && Math.abs(b.y - gy(c.x)) < 70) threat = b;
    }
    let speed = 0;
    let hop = 0;
    // Déterré (voir digCrab) : il saute par-dessus celui qui l'a dérangé, pinces en l'air.
    if (c.leap && t - c.leap.at < 0.6) {
      const u = (t - c.leap.at) / 0.6;
      c.x = lerp(c.leap.from, c.leap.to, u);
      c.dir = Math.sign(c.leap.to - c.leap.from) || 1;
      hop = Math.sin(u * Math.PI) * 46;
      speed = 1;
    } else if (threat && c.mode !== "hidden") {
      const away = Math.sign(c.x - threat.x) || 1;
      const nx = c.x + away * 140 * dt;
      if (nx < CRAB_MIN || nx > CRAB_MAX) { c.mode = "hidden"; c.until = t + 3; }
      else { c.x = nx; c.dir = away; speed = 1; c.mode = "walk"; }
    } else if (c.mode === "hidden") {
      if (threat) c.until = t + 3;
      else if (t > c.until) c.mode = "walk";
    } else {
      // Un nouveau but toutes les 6 s, tiré de l'horloge commune : le même chez tout le monde.
      const slot = Math.floor(t / 6);
      if (slot !== c.slot) {
        c.slot = slot;
        const roll = Ink.seeded(slot * 7919 + 13)();
        if (roll > 0.3) c.target = CRAB_MIN + 20 + ((roll - 0.3) / 0.7) * (CRAB_MAX - CRAB_MIN - 40);
      }
      const step = Math.sign(c.target - c.x) * 38 * dt;
      if (Math.abs(c.target - c.x) > 3) { c.x += step; c.dir = Math.sign(step); speed = 0.5; }
    }
    c.sunk += ((c.mode === "hidden" ? 1 : 0) - c.sunk) * Math.min(1, dt * 6);
    const y = gy(c.x) - 6 + c.sunk * 9 - hop;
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

  // ---------- Le barman du Kaf'Bar ----------

  // Un Minou caramel avec une fleur, derrière le comptoir. Il accueille ceux qui s'approchent, vient
  // devant ceux qui s'assoient, secoue son shaker quand quelqu'un commande (le verre part de devant lui
  // et glisse jusqu'au client), essuie le comptoir et fredonne quand il n'y a personne. La nuit (WorldSky.asleep),
  // il s'endort accoudé au comptoir dès qu'il n'a plus de client ; un client le réveille.
  const BARMAN = {
    id: "", name: "", look: { c: 11, e: 0, h: 9, p: 4 },
    body: { x: BAR.tap, y: BARMAN_Y, vx: 0, vy: 0, ground: { solid: true }, time: 9, d: 1, landed: -9, jumped: -9 },
    anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: 0, gazeX: 0, asleep: 0 },
    bubbles: [], emote: null, offsetX: 0, offsetY: 0,
  };
  const barman = { target: BAR.tap, say: "", sayAt: 0, sayUntil: 0, shake: -9, hum: -9, idleAt: 8, wipeDir: 1, wipeAt: 0, busy: -99, seen: new WeakMap(), served: new WeakMap(), sat: new WeakSet() };
  const BARMAN_LINES = {
    hello: ["Bienvenue au Kaf'Bar !", "Salut ! Tu bois quoi ?", "Installe-toi !", "Ça dit quoi ?", "Il fait soif, hein ?"],
    seated: ["Bien installé ?", "Le meilleur tabouret.", "Je m'occupe de toi."],
    idle: ["keur keur", "Qui veut un verre ?", "Il est où mon kebab ?", "Ça glisse, le toboggan ?", "Belle journée."],
    woken: ["Hein ? … Ah, un client.", "Je dormais pas. Tu bois quoi ?", "Mmh… c'est ouvert, c'est ouvert.", "Quelle heure il est ?"],
    served: { pression: "Une pression, une !", brune: "La brune du château.", neon: "Avec son ombrelle !", diabolo: "Diabolo bien frais.", tournee: "Tournée générale !" },
  };
  const pickLine = (list) => list[Math.floor(Math.random() * list.length)];
  const barmanSays = (t, text, force = false) => {
    if (!force && t < barman.sayUntil) return;
    barman.say = text;
    barman.sayAt = t;
    barman.sayUntil = t + 2.6;
  };
  const atCounter = (person) => {
    const b = person.body;
    return b.x >= BAR.x1 && b.x <= BAR.x2 && b.y > BAR.top + 8 && !b.swim && !b.climb;
  };

  function bartender(ctx, t, dt, crowd) {
    const now = performance.now();
    const clients = crowd.filter(atCounter);
    // Une commande servie ici (app.js pose drink.serve) : il secoue le shaker et annonce le verre.
    let serving = null;
    for (const person of crowd) {
      const serve = person.drink?.serve;
      if (!serve || now - serve > 1800) continue;
      serving = person;
      if (barman.served.get(person) !== serve) {
        barman.served.set(person, serve);
        barman.shake = t;
        barmanSays(t, BARMAN_LINES.served[person.drink.i] || "Et voilà !", true);
      }
    }
    // La nuit, sans client depuis 10 s, il pique du nez ; un client ou une commande le réveille.
    const woken = Boolean(clients.length || serving);
    if (woken) barman.busy = t;
    const dozing = Boolean(window.WorldSky?.asleep("barman", t)) && t - barman.busy > 10;
    const groggy = woken && BARMAN.anim.asleep > 0.5;
    BARMAN.anim.asleep = woken ? 0 : clamp(BARMAN.anim.asleep + (dozing ? dt / 2 : -dt), 0, 1);
    // Les nouveaux venus au comptoir, et ceux qui s'assoient sur un tabouret.
    for (const person of clients) {
      const last = barman.seen.get(person);
      if (groggy) barmanSays(t, pickLine(BARMAN_LINES.woken), true);
      else if (last === undefined || t - last > 90) barmanSays(t, person.isMe ? "Salut ! ↓ pour la carte." : pickLine(BARMAN_LINES.hello));
      barman.seen.set(person, t);
      if (person.body.sit && !barman.sat.has(person)) {
        barman.sat.add(person);
        barmanSays(t, pickLine(BARMAN_LINES.seated));
      } else if (!person.body.sit) barman.sat.delete(person);
    }
    // Où aller : il ne bouge pas en secouant ; sinon devant un client (assis d'abord), sinon il essuie
    // le comptoir d'un bout à l'autre et fredonne de temps en temps.
    const shaking = t - barman.shake < 0.9;
    const body = BARMAN.body;
    if (!shaking) {
      const seated = clients.filter((p) => p.body.sit);
      const pool = seated.length ? seated : clients;
      if (pool.length) {
        const client = pool.reduce((best, p) => (Math.abs(p.body.x - body.x) < Math.abs(best.body.x - body.x) ? p : best));
        // À côté du client (du côté du milieu du comptoir), pour qu'on les voie tous les deux.
        const mid = (BARMAN_RANGE[0] + BARMAN_RANGE[1]) / 2;
        barman.target = clamp(client.body.x + (client.body.x > mid ? -34 : 34), BARMAN_RANGE[0], BARMAN_RANGE[1]);
      } else if (dozing) barman.target = body.x;
      else if (t > barman.wipeAt) {
        barman.wipeDir = -barman.wipeDir;
        barman.target = barman.wipeDir > 0 ? BARMAN_RANGE[1] - 10 : BARMAN_RANGE[0] + 10;
        barman.wipeAt = t + 7 + Math.random() * 4;
      }
      if (!clients.length && !dozing && t > barman.idleAt) {
        barman.idleAt = t + 12 + Math.random() * 10;
        if (Math.random() < 0.35) barmanSays(t, pickLine(BARMAN_LINES.idle));
        else barman.hum = t;
      }
    }
    const gap = barman.target - body.x;
    const speed = clients.length ? 90 : 34;
    body.vx = Math.abs(gap) < 2 || shaking ? 0 : Math.sign(gap) * Math.min(speed, Math.abs(gap) * 4);
    body.x = clamp(body.x + body.vx * dt, BARMAN_RANGE[0], BARMAN_RANGE[1]);
    BARMAN.anim.walk += Math.abs(body.vx) * dt * 0.052;
    BARMAN.anim.breath += dt;
    // Tourné vers où il marche, sinon vers le client le plus proche (un perso dessiné est toujours de
    // trois quarts : turn ±1, il se retourne en passant par 0).
    const near = crowd.reduce((best, p) => (!best || Math.abs(p.body.x - body.x) < Math.abs(best.body.x - body.x) ? p : best), null);
    const close = near && Math.abs(near.body.x - body.x) < 260;
    if (Math.abs(body.vx) > 4) body.d = body.vx > 0 ? 1 : -1;
    else if (close && Math.abs(near.body.x - body.x) > 8) body.d = near.body.x > body.x ? 1 : -1;
    BARMAN.anim.turn += (body.d - BARMAN.anim.turn) * Math.min(1, dt * 8);
    const gaze = close ? clamp((near.body.x - body.x) / 120, -1, 1) : 0;
    BARMAN.anim.gazeX += (gaze - BARMAN.anim.gazeX) * Math.min(1, dt * 4);
    if (now > BARMAN.anim.blinkAt) {
      BARMAN.anim.blinkUntil = now + 130;
      BARMAN.anim.blinkAt = now + 1800 + Math.random() * 3800;
    }
    // Le verre commandé part de devant lui.
    BAR.tap = body.x + (serving ? Math.sign(serving.body.x - body.x || 1) * 10 : 0);
    Art.drawCharacter(ctx, BARMAN, body.x, BARMAN_Y, now);
    // Le comptoir repasse devant lui (ses jambes sont derrière).
    const { decor } = art();
    if (decor) {
      const k = decor.width / 1672;
      ctx.drawImage(decor, 140 * k, 621 * k, 290 * k, 86 * k, P(140), P(621), P(290), P(86));
    }
    // Shaker secoué au-dessus du comptoir, ou chiffon qui frotte quand il n'y a personne.
    if (shaking) shaker(ctx, body.x + body.d * 14, BAR.top - 22, t - barman.shake);
    else if (!clients.length && Math.abs(body.vx) > 4) {
      ctx.save();
      ctx.translate(body.x + body.d * 12, BAR.top - 1);
      ctx.rotate(Math.sin(t * 9) * 0.25);
      paint(ctx, hand([[-7, -3], [7, -4], [8, 2], [-6, 3]], { seed: 191, amp: 0.4 }), { fill: "#e9f6ff", dark: "rgba(40, 90, 140, .3)", shadow: [0, 2], line: 1.8, heavy: false });
      ctx.restore();
    }
    // Il fredonne : deux notes qui montent.
    const hum = t - barman.hum;
    if (hum < 3) for (let i = 0; i < 2; i += 1) {
      const u = hum - i * 0.8;
      if (u > 0 && u < 2) note(ctx, body.x + 14 + u * 10, BARMAN_Y - 70 - u * 22, 1 - u / 2, i);
    }
    barmanBubble(ctx, t, body.x);
  }

  // Le shaker : il saute et penche pendant qu'on le secoue, puis se pose.
  function shaker(ctx, x, y, age) {
    const k = Math.min(1, age / 0.6);
    const shake = (1 - k) * Math.sin(age * 40);
    ctx.save();
    ctx.translate(x, y - Math.abs(shake) * 8);
    ctx.rotate(shake * 0.5);
    paint(ctx, hand([[-5, -14], [5, -14], [6, 10], [-6, 10]], { seed: 192, amp: 0.3, round: 2 }), { fill: "#d9e1ea", dark: "rgba(40, 50, 70, .45)", light: "rgba(255, 255, 255, .8)", shadow: [3, 0], shine: [2, 0], line: 2 });
    paint(ctx, hand([[-4, -19], [4, -19], [5, -14], [-5, -14]], { seed: 193, amp: 0.2 }), { fill: "#ff5c8a", line: 1.8, heavy: false });
    ctx.restore();
  }

  function barmanBubble(ctx, t, x) {
    if (!barman.say || t > barman.sayUntil) return;
    const age = t - barman.sayAt;
    const y = BARMAN_Y - (BARMAN.anim.persoTop || 62) - 22 - Math.min(1, age * 6) * 4;
    bubble(ctx, x, y, barman.say, clamp((barman.sayUntil - t) * 3, 0, 1));
  }

  // Bulle de texte claire centrée en y, la pointe vers (x, y + 15).
  function bubble(ctx, x, y, text, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 12px ${Art.FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const w = ctx.measureText(text).width + 14;
    const bx = clamp(x, w / 2 + 4, W - w / 2 - 4);
    Art.roundRect(ctx, bx - w / 2, y - 10, w, 20, 9);
    ctx.fillStyle = "rgba(255, 252, 246, .96)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(120, 60, 20, .6)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 9);
    ctx.lineTo(x, y + 15);
    ctx.lineTo(x + 5, y + 9);
    ctx.fillStyle = "rgba(255, 252, 246, .96)";
    ctx.fill();
    ctx.fillStyle = "#4a2410";
    ctx.fillText(text, bx, y + 0.5);
    ctx.restore();
  }

  // ---------- Ce qu'on fait avec le décor ----------
  // Comme à Kafville : les touches de chacun partent avec ses gestes, donc un appui sur ↓ devant un objet
  // se voit chez tout le monde sans message de plus, et les tirages viennent de qui a appuyé et d'où (les
  // mêmes partout). ↓ ne sert à ça que sur le sable et en haut de la falaise : sur le ponton, les toits et
  // les plateformes il fait descendre, sur un siège il fait s'asseoir, au comptoir il ouvre la carte.
  // Le reste réagit quand on y atterrit, qu'on s'y assoit, qu'on y rebondit ou qu'on y glisse.
  // Ce qui garde un état (ballon, noix de coco, château, feu, crabe) ne bouge que chez celui qui le
  // touche, qui le partage (Maps.share) : le lieu le relaie aux autres (onShare) et le redonne à ceux
  // qui arrivent (shared). Tout le monde voit la même chose, et le ballon reste où on l'a laissé.
  const KEY = Physics.KEY;
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => Ink.seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];
  const pickAt = (list, person, t, salt) => Math.floor(luck(person, t, salt) * list.length);

  const share = (o, state, keep = false) => window.WorldMaps.share?.(o, state, keep);
  // Un nombre reçu d'un autre joueur, borné (sinon fallback).
  const num = (value, min, max, fallback = null) => (Number.isFinite(value) ? clamp(value, min, max) : fallback);
  const round1 = (value) => Math.round(value * 10) / 10;
  // Rattrape le temps écoulé depuis un état reçu (tick(t, dt) par pas de 0,1 s) ; stop : déjà au repos.
  function catchUp(tick, from, to, stop = () => false) {
    for (let u = from; u < to && !stop(); u += 0.1) tick(u + Math.min(0.1, to - u), Math.min(0.1, to - u));
  }

  const LINES = {
    coco: ["lait de coco !", "slurp.", "bien fraîche, la coco", "ça vaut une pression"],
    crab: ["clac clac !", "touche pas à mon trou", "pince !", "mais laisse-moi"],
    transat: ["aaah, les vacances", "réveillez-moi pour l'apéro", "personne me dérange", "crème solaire ?"],
    pedalo: ["pouet pouet", "en avant !", "cap sur le phare", "ça pédale fort"],
    turtle: ["en route, la tortue !", "tortue express", "on va où, là ?", "plus vite !"],
    oasis: ["l'Oasis, c'est pour bientôt", "pas encore ouvert par là", "bientôt, l'Oasis"],
    zap: ["bzzzt !", "ça pique !", "aïe aïe aïe", "méduse 1, moi 0", "je brille, là ?"],
    radio: ["On est en direct !", "Immigré FM, j'écoute ?", "Pas de dédicace sans bière.", "Chut, ça enregistre.", "Qui c'est ?", "Repasse après l'émission."],
  };

  // Haut de la tête (le pseudo est juste au-dessus) : les bulles et la flèche passent plus haut.
  const headY = (person) => person.body.y - (window.WorldPersos?.height(person) || 62);

  // Petites bulles posées dans le décor, une par objet (at peut être dans le futur : une réponse).
  const talks = new Map();
  const talk = (key, x, y, text, t, dur = 2.6) => talks.set(key, { x, y, text, at: t, dur });
  function drawTalks(ctx, t) {
    for (const [key, n] of talks) {
      const age = t - n.at;
      if (age > n.dur) talks.delete(key);
      else if (age >= 0) bubble(ctx, n.x, n.y - Math.min(1, age * 6) * 4, n.text, clamp(Math.min(age * 6, (n.dur - age) * 3), 0, 1));
    }
  }

  // Ce qui gicle ou s'envole : sable, étincelles, coques de coco, lait, brins de paille.
  const bits = [];
  const BITS = {
    sand: { colors: ["#f3cf86", "#e2b467", "#fbe3a6"], gravity: 900, life: 0.9, size: 2.6 },
    spark: { colors: ["#ffd23e", "#fff6a0", "#ff5c8a"], gravity: -40, life: 1, size: 5 },
    coco: { colors: ["#7a4a26"], gravity: 1100, life: 1.1, size: 6 },
    milk: { colors: ["#fffaf0", "#efe8da"], gravity: 900, life: 0.7, size: 2.2 },
    spray: { colors: ["#ffffff", "#bff0ff"], gravity: 900, life: 0.5, size: 2.6 },
    ember: { colors: ["#ffd23e", "#ffb13b", "#ff6a3d"], gravity: -50, life: 1.4, size: 1.8 },
    straw: { colors: ["#e8c36a", "#c99a45"], gravity: 160, life: 1.6, size: 5 },
  };
  function burst(kind, x, y, count, { spread = 80, up = 120 } = {}) {
    const spec = BITS[kind];
    for (let i = 0; i < count; i += 1) {
      bits.push({ kind, x: x + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * spread * 2, vy: -up * (0.5 + Math.random() * 0.7), life: spec.life * (0.7 + Math.random() * 0.5), color: spec.colors[i % spec.colors.length], spin: Math.random() * TAU });
    }
  }
  function drawBits(ctx, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const spec = BITS[b.kind];
      b.life -= dt;
      if (b.life <= 0) { bits.splice(i, 1); continue; }
      b.vy += spec.gravity * dt;
      b.vx *= Math.exp(-(b.kind === "straw" ? 2 : 0.4) * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (b.vx * dt) / 12;
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.life * 3);
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      if (b.kind === "spark") sparkle(ctx, 0, 0, spec.size, b.color);
      else if (b.kind === "straw") stroke(ctx, [[-spec.size, 0], [spec.size, 0]], { width: 2, color: b.color });
      else {
        ctx.beginPath();
        if (b.kind === "coco") ctx.arc(0, 0, spec.size, 0, Math.PI);
        else ctx.arc(0, 0, spec.size, 0, TAU);
        ctx.closePath();
        ctx.fillStyle = b.color;
        ctx.fill();
        if (b.kind === "spray" || b.kind === "milk") {
          ctx.lineWidth = 1;
          ctx.strokeStyle = b.kind === "spray" ? "rgba(30, 120, 200, .6)" : "rgba(120, 90, 50, .5)";
          ctx.stroke();
        } else if (b.kind === "coco") {
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.fillStyle = "#fffaf0";
          ctx.fillRect(-spec.size + 2, 0, spec.size * 2 - 4, 1.6);
        }
      }
      ctx.restore();
    }
  }

  // Ce que fait ↓ là où l'on se tient (au sol, à l'arrêt), ou null.
  function useAt(person) {
    const b = person.body;
    if (!b.ground || !land.surfaces.includes(b.ground) || b.sit || b.climb || b.swim || Math.abs(b.vx) > 60 || atCounter(person)) return null;
    const nut = nuts.find((n) => n.state === "free" && n.grounded && Math.abs(n.x - b.x) < 26 && Math.abs(n.y - b.y) < 24);
    if (nut) return { x: nut.x, use: (p, t) => crackNut(nut, p, t), shared: true };
    if (crabState.mode === "hidden" && Math.abs(crabState.x - b.x) < 36) return { x: crabState.x, use: digCrab, shared: true };
    if (ball.state === "ground" && Math.abs(ball.x - b.x) < 28 && Math.abs(ball.y + BALL.r - b.y) < 20) return { x: ball.x, use: lobBall, shared: true };
    if (Math.abs(b.x - FIRE.x) <= P(12)) return { x: FIRE.x, use: stokeFire, shared: true };
    if (Math.abs(b.x - BUCKET.x) <= BUCKET.half) return { x: BUCKET.x, use: buildCastle, shared: true };
    if (Math.abs(b.x - DOOR.x) <= DOOR.half) return { x: DOOR.x, use: knock };
    return null;
  }

  const seen = new WeakMap();
  let oasisAt = -99;
  function uses(t, dt, crowd) {
    for (const person of crowd) {
      const b = person.body;
      const was = seen.get(person) || { down: true, landed: b.landed, bounced: b.bounced, sit: b.sit, slide: true };
      const down = Boolean(b.k & KEY.down);
      const slide = Boolean(b.ground?.slide);
      // Les objets partagés : seulement mes appuis, ceux des autres arrivent par leur message.
      const spot = down && !was.down ? useAt(person) : null;
      if (spot && (person.isMe || !spot.shared)) spot.use(person, t);
      if (b.landed !== was.landed && b.ground) landedOn(person, b.ground, t);
      if (b.bounced !== was.bounced && b.x > PARASOL.x1 - 8 && b.x < PARASOL.x2 + 8 && Math.abs(b.y - PARASOL.y1) < 30) parasolAt = t;
      if (b.sit && !was.sit) satOn(person, t);
      // Le grand toboggan : un whoosh au départ, et l'eau gicle derrière tout le long.
      if (slide && !was.slide) sfx("whoosh", b.x, b.y);
      if (slide && Math.random() < dt * 30) burst("spray", b.x - b.d * 10, b.y - 4, 1, { spread: 40, up: 160 });
      // Au bord droit, vers l'Oasis qui n'existe pas encore.
      if (b.k & KEY.right && b.ground && b.x >= W - 15 && t - oasisAt > 8) {
        oasisAt = t;
        talk("oasis", b.x, headY(person) - 48, pick(LINES.oasis, person, t, 11), t);
      }
      seen.set(person, { down, landed: b.landed, bounced: b.bounced, sit: b.sit, slide });
    }
  }

  function landedOn(person, ground, t) {
    const b = person.body;
    if (ground === SAND_COIN) {
      coinAt = t;
      burst("spark", COIN.x, COIN.y - COIN.ry, 6, { spread: 90, up: 60 });
      sfx("coin", COIN.x, COIN.y);
    } else if (ground === MIC.top) {
      if (t - micAt < 1.5) return;
      micAt = t;
      talk("micro", MIC.x - 66, MIC.y - 6, "ALLÔ ?", t, 1.6);
      sfx("bleep", MIC.x, MIC.y);
    } else if (ROOFS.includes(ground)) {
      roofAt = t;
      burst("straw", b.x, b.y + 4, 5, { spread: 60, up: 40 });
    } else if (person.isMe && castle.stage && land.surfaces.includes(ground) && Math.abs(b.x - CASTLE.x) < CASTLE.half) wreckCastle(t);
  }

  function satOn(person, t) {
    const b = person.body;
    if (b.ground === TRANSAT) talk("transat", b.x, headY(person) - 48, pick(LINES.transat, person, t, 8), t);
    else if (b.ground === SHELL) talk("tortue", b.x, headY(person) - 48, pick(LINES.turtle, person, t, 10), t);
    else if (b.ground?.move === pedaloMove) {
      talk("pedalo", b.x, headY(person) - 48, pick(LINES.pedalo, person, t, 9), t);
      sfx("honk", b.x, b.y);
    }
  }

  // Le seau et la pelle : un étage de château par appui, jusqu'au drapeau keur keur. Sauter dessus le
  // rase ; laissé seul, il s'effrite un étage à la fois au bout de 3 minutes.
  const castle = { stage: 0, at: -99 };
  function buildCastle(person, t) {
    setCastle(Math.min(4, castle.stage + 1), t);
    share("castle", { n: castle.stage }, true);
  }
  function wreckCastle(t) {
    setCastle(0, t);
    share("castle", { n: 0 }, true);
  }
  // Le château passe à n étages (0 : rasé), par moi ou par un autre, avec son effet.
  function setCastle(n, t) {
    const before = castle.stage;
    castle.stage = n;
    castle.at = t;
    if (!n) {
      if (before) burst("sand", CASTLE.x, CASTLE.y - 14, 22, { spread: 150, up: 280 });
      if (before) sfx("thunk", CASTLE.x, CASTLE.y);
      return;
    }
    burst("sand", CASTLE.x, CASTLE.y - 12, 8, { spread: 70, up: 170 });
    // Fini : des étincelles autour du drapeau et une petite fanfare.
    if (n === 4) burst("spark", CASTLE.x, CASTLE.y - 70, before === 4 ? 3 : 8, { spread: 80, up: 60 });
    sfx(n === 4 && before < 4 ? "levelup" : "thunk", CASTLE.x, CASTLE.y);
  }
  // L'effritement : 3 minutes après le dernier coup de pelle, un étage, puis un toutes les 10 s.
  function erodeCastle(t, quiet = false) {
    while (castle.stage && t - castle.at > 180) {
      castle.stage -= 1;
      castle.at += 10;
      if (!quiet) burst("sand", CASTLE.x, CASTLE.y - 16, 6, { spread: 50, up: 60 });
    }
  }

  const SAND = { fill: "#f3cf86", dark: "rgba(170, 110, 40, .45)", light: "rgba(255, 246, 214, .7)", shadow: [3, 2], shine: [2, 2], line: 2.2 };
  // Une tour moulée au seau : tronc de cône, rainure du seau, trois créneaux.
  function sandTower(g, x, base, w1, w2, h, seed) {
    paint(g, hand([[x - w1 / 2, base], [x + w1 / 2, base], [x + w2 / 2, base - h], [x - w2 / 2, base - h]], { seed, amp: 0.4, round: 1.5 }), SAND);
    for (const dx of [-w2 / 2 + 2.5, 0, w2 / 2 - 2.5]) {
      paint(g, hand([[x + dx - 2.4, base - h + 1], [x + dx + 2.4, base - h + 1], [x + dx + 2.2, base - h - 4], [x + dx - 2.2, base - h - 4]], { seed: seed + 7, amp: 0.2 }), { ...SAND, shadow: [1, 1], shine: [1, 1], line: 1.8, heavy: false });
    }
    const y = base - h * 0.4;
    const half = lerp(w1, w2, 0.4) / 2 - 1.5;
    stroke(g, [[x - half, y], [x + half, y]], { width: 1.2, color: "rgba(150, 95, 35, .5)" });
  }
  const castleSprite = (ctx, stage) => Ink.sprite(ctx, `plage-castle-${stage}`, 76, 64, (g) => {
    g.translate(38, 60);
    paint(g, hand([[-32, 2], [32, 2], [24, -4], [-24, -4]], { seed: 200, amp: 0.5, round: 2 }), { ...SAND, heavy: false });
    if (stage >= 2) {
      paint(g, hand([[-22, -2], [22, -2], [22, -11], [-22, -11]], { seed: 201, amp: 0.3 }), SAND);
      sandTower(g, -22, 0, 16, 12, 17, 202);
      sandTower(g, 22, 0, 16, 12, 17, 203);
    }
    sandTower(g, 0, 0, 24, 18, 21, 204);
    if (stage >= 3) sandTower(g, 0, -22, 14, 10, 12, 205);
    // Porte, et à la fin un coquillage rose.
    g.beginPath();
    g.moveTo(-4, 0);
    g.lineTo(-4, -6);
    g.arc(0, -6, 4, Math.PI, 0);
    g.lineTo(4, 0);
    g.closePath();
    g.fillStyle = "#9a6630";
    g.fill();
    if (stage >= 4) {
      paint(g, hand([[-4, -15], [4, -15], [3, -10], [-3, -10]], { seed: 206, amp: 0.3, round: 2 }), { fill: "#ffb3c8", line: 1.6, heavy: false });
    }
  });
  function sandCastle(ctx, t) {
    erodeCastle(t);
    if (!castle.stage) return;
    const image = castleSprite(ctx, castle.stage);
    const age = t - castle.at;
    const pop = age < 0.35 ? 1 + 0.14 * Math.sin((age / 0.35) * Math.PI) : 1;
    ctx.save();
    ctx.translate(CASTLE.x, CASTLE.y + 2);
    ctx.scale(pop * CASTLE.scale, CASTLE.scale / pop);
    ctx.drawImage(image, -38, -60, 76, 64);
    // Le drapeau keur keur en haut du donjon.
    if (castle.stage >= 4) {
      const top = -60;
      stroke(ctx, [[0, top + 22], [0, top]], { width: 3, color: INK, inner: "#f3ead8", innerWidth: 1.2 });
      ctx.beginPath();
      for (let i = 0; i <= 6; i += 1) ctx.lineTo((i / 6) * 14, top + 1 + Math.sin(i - t * 8) * 1.4 * (i / 6));
      for (let i = 6; i >= 0; i -= 1) ctx.lineTo((i / 6) * 14, top + 9 + Math.sin(i - t * 8) * 1.4 * (i / 6));
      ctx.closePath();
      ctx.fillStyle = "#ff5c8a";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.restore();
  }

  // La pièce en sable : atterrir dessus la change en or un instant (teinte dorée, reflet qui passe).
  let coinAt = -99;
  function goldCoin(ctx, t) {
    const age = t - coinAt;
    if (age > 2.2) return;
    const a = Math.min(1, age * 8) * clamp((2.2 - age) / 0.8, 0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(COIN.x, COIN.y, COIN.rx, COIN.ry, 0, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = "color";
    ctx.fillStyle = "#ffc21a";
    ctx.fillRect(COIN.x - COIN.rx, COIN.y - COIN.ry, COIN.rx * 2, COIN.ry * 2);
    ctx.globalCompositeOperation = "source-over";
    const sweep = lerp(-COIN.rx * 1.8, COIN.rx * 1.8, clamp(age / 0.9, 0, 1));
    ctx.fillStyle = "rgba(255, 255, 230, .6)";
    ctx.beginPath();
    ctx.moveTo(COIN.x + sweep - 6, COIN.y - COIN.ry);
    ctx.lineTo(COIN.x + sweep + 8, COIN.y - COIN.ry);
    ctx.lineTo(COIN.x + sweep - 8, COIN.y + COIN.ry);
    ctx.lineTo(COIN.x + sweep - 22, COIN.y + COIN.ry);
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 4; i += 1) {
      const angle = t * 2 + (i * TAU) / 4;
      sparkle(ctx, COIN.x + Math.cos(angle) * (COIN.rx + 6), COIN.y + Math.sin(angle) * (COIN.ry + 6), 5 * a, "#fff6a0");
    }
  }

  // Le parasol : rebondir dessus fait gondoler la toile. On redessine ce bout de l'illustration, jamais
  // plus petit, pour que l'original reste caché dessous (coordonnées de l'image, ax : axe du mât).
  const CANOPY = { x: 463, y: 458, w: 177, h: 72, ax: 551 };
  let parasolAt = -99;
  function parasolPop(ctx, t) {
    const age = t - parasolAt;
    const { decor } = art();
    if (age > 1 || !decor) return;
    const s = Math.sin(age * 22) * Math.exp(-age * 5);
    const k = decor.width / 1672;
    ctx.save();
    ctx.translate(P(CANOPY.ax), P(CANOPY.y + CANOPY.h));
    ctx.scale(1 + Math.max(0, s) * 0.12, 1 + Math.max(0, -s) * 0.14);
    ctx.drawImage(decor, CANOPY.x * k, CANOPY.y * k, CANOPY.w * k, CANOPY.h * k, P(CANOPY.x - CANOPY.ax), -P(CANOPY.h), P(CANOPY.w), P(CANOPY.h));
    ctx.restore();
  }

  // Une noix de coco tombée : ↓ à côté, on l'ouvre et on la boit.
  function crackNut(nut, person, t) {
    Object.assign(nut, { state: "gone", since: t, line: pickAt(LINES.coco, person, t, 3) });
    shareNut(nut, t, "crack");
    nutCracked(nut, person, nut.line, t);
    delete nut.line;
  }
  function nutCracked(nut, person, line, t) {
    burst("coco", nut.x, nut.y, 2, { spread: 60, up: 220 });
    burst("milk", nut.x, nut.y - 4, 8, { spread: 50, up: 180 });
    if (person) talk("coco", person.body.x, headY(person) - 48, LINES.coco[line], t);
    sfx("slurp", nut.x, nut.y);
  }

  // Le crabe enterré : ↓ à côté, il jaillit du sable et saute par-dessus celui qui l'a dérangé.
  function digCrab(person, t) {
    const c = crabState;
    const side = Math.sign(c.x - person.body.x) || 1;
    const to = clamp(person.body.x - side * 70, CRAB_MIN, CRAB_MAX);
    const line = pickAt(LINES.crab, person, t, 4);
    share("crab", { from: round1(c.x), to: round1(to), l: line });
    crabLeap(c.x, to, line, t);
  }
  function crabLeap(from, to, line, t) {
    const c = crabState;
    c.x = from;
    c.leap = { at: t, from, to };
    c.mode = "walk";
    c.target = to;
    burst("sand", from, gy(from) - 2, 10, { spread: 90, up: 200 });
    talk("crabe", to, gy(to) - 40, LINES.crab[line], t + 0.5, 1.8);
    sfx("pop", from, gy(from));
  }

  // La fenêtre du Micro-Phare : ↓ devant, on toque ; l'animateur passe la tête, casque sur les
  // oreilles, et répond.
  let knockAt = -99;
  function knock(person, t) {
    if (t - knockAt < 3.6) return;
    knockAt = t;
    talk("phare", P(1552), P(330), pick(LINES.radio, person, t, 7), t + 0.7, 2.6);
    sfx("thunk", P(1552), P(474));
  }
  function lighthouseWindow(ctx, t) {
    const age = t - knockAt;
    if (age > 3.6) return;
    const up = smooth(0.35, 0.75, age) * (1 - smooth(3, 3.5, age));
    const [x, y, w, h] = DOOR.win;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = `rgba(255, 236, 160, ${0.5 * (1 - smooth(0, 0.4, age) * 0.4)})`;
    ctx.fillRect(x, y, w, h);
    // Tête et casque, qui montent du bas de la fenêtre.
    const hx = x + w / 2;
    const hy = y + h + 6 - up * 20;
    ctx.fillStyle = "#3a2448";
    ctx.beginPath();
    ctx.ellipse(hx, hy + 14, 13, 8, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 10, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#ff5c8a";
    ctx.stroke();
    ctx.fillStyle = "#ff5c8a";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(hx + side * 9, hy + 1, 2.6, 4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#fff6e0";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + side * 3, hy - 1, 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // Le croisillon de la fenêtre repasse devant.
    stroke(ctx, [[x + w / 2, y + 1], [x + w / 2, y + h]], { width: 2.4, color: "#5a3a1a" });
    stroke(ctx, [[x + 1, y + h * 0.55], [x + w - 1, y + h * 0.55]], { width: 2.4, color: "#5a3a1a" });
  }

  // ---------- Le feu de camp ----------
  // Il s'allume tout seul le soir. Le jour, ↓ devant l'allume un moment ; quand il brûle, ↓ y jette une
  // bûche (les flammes montent, gerbe d'étincelles). Assis sur la bûche ou le rocher quand il brûle, on
  // fait griller une guimauve : dorée (elle brille), puis brune, puis elle prend feu et on en pique une
  // autre.
  const fire = { litUntil: -99, boost: -99, crackle: 0 };
  const fireLevel = (t) => {
    const sky = window.WorldSky?.state();
    const night = sky ? smooth(0.35, 0.65, 1 - sky.light) : 0;
    return Math.max(night, clamp((fire.litUntil - t) / 5, 0, 1));
  };
  function stokeFire(person, t) {
    fireStoked(fireLevel(t) < 0.3 ? t + 90 : fire.litUntil, t);
    share("fire", { until: round1(fire.litUntil), boost: round1(t) });
  }
  function fireStoked(until, t) {
    fire.litUntil = until;
    fire.boost = t;
    burst("ember", FIRE.x, FIRE.y - 16, 12, { spread: 60, up: 140 });
    sfx("whoosh", FIRE.x, FIRE.y, 0.6);
  }

  // La bûche et le foyer (galets, bois noirci), dans le décor fixe.
  function campfireBack(ctx) {
    const y = LOG.y1 + 6;
    paint(ctx, hand([[LOG.x1, y - 6], [LOG.x2, y - 6], [LOG.x2 + 1, y + 6], [LOG.x1 - 1, y + 6]], { seed: 231, amp: 0.5, round: 5 }), { ...WOOD, shadow: [0, 3], shine: [0, 2], line: 2.4 });
    stroke(ctx, [[LOG.x1 + 6, y - 1], [LOG.x2 - 8, y - 2]], { width: 1.4, color: "rgba(90, 40, 10, .45)" });
    // Le bout coupé et ses cernes.
    ctx.beginPath();
    ctx.ellipse(LOG.x1, y, 4.5, 6.5, 0, 0, TAU);
    ctx.fillStyle = "#e8c38a";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(LOG.x1, y, 2.2, 3.4, 0, 0, TAU);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(140, 80, 30, .7)";
    ctx.stroke();
    const { x, y: ground } = FIRE;
    for (const [a, b] of [[[-13, -2], [10, -9]], [[-10, -9], [13, -2]]]) stroke(ctx, [[x + a[0], ground + a[1]], [x + b[0], ground + b[1]]], { width: 7, color: INK, inner: "#5a3018", innerWidth: 4.2 });
    [[-19, 0], [-11, 2], [-3, 3], [5, 3], [13, 2], [20, 0]].forEach(([dx, dy], i) => {
      paint(ctx, hand([[x + dx - 4.5, ground + dy + 2], [x + dx + 4.5, ground + dy + 2], [x + dx + 3.5, ground + dy - 3.5], [x + dx - 3.5, ground + dy - 3.5]], { seed: 220 + i, amp: 0.5, round: 2 }), { fill: "#aba5ba", dark: "rgba(40, 30, 60, .4)", light: "rgba(255, 255, 255, .5)", shadow: [1, 2], shine: [1, 1], line: 1.8, heavy: false });
    });
  }

  // Les flammes (trois couches qui dansent), les étincelles et le crépitement ; éteint, les braises fument.
  function campfire(ctx, t, dt) {
    const level = fireLevel(t);
    const { x, y } = FIRE;
    if (level < 0.02) {
      for (let i = 0; i < 3; i += 1) {
        const u = (t * 0.25 + i / 3) % 1;
        ctx.beginPath();
        ctx.arc(x + Math.sin(u * 5 + i) * 5, y - 10 - u * 46, 3 + u * 6, 0, TAU);
        ctx.fillStyle = `rgba(200, 195, 210, ${0.35 * (1 - u)})`;
        ctx.fill();
      }
      return;
    }
    flames(ctx, t, level, true);
    if (Math.random() < dt * 5 * level) burst("ember", x + (Math.random() - 0.5) * 12, y - 12, 1, { spread: 20, up: 70 });
    fire.crackle -= dt;
    if (fire.crackle < 0) {
      fire.crackle = 0.8 + Math.random() * 2.2;
      sfx("pop", x, y, 0.25 * level);
    }
  }

  // Les trois flammes (rouge, orange, jaune) ; redessinées la nuit dans la lumière pour rester vives.
  function flames(ctx, t, level, outline) {
    const { x, y } = FIRE;
    const boost = Math.exp(-Math.max(0, t - fire.boost) * 1.6);
    const h = (26 + Math.sin(t * 9) * 3 + Math.sin(t * 14.3 + 1) * 2) * level * (1 + boost * 0.8);
    [[1, "#ff6a3d"], [0.7, "#ffb13b"], [0.42, "#fff1a8"]].forEach(([k, color], i) => {
      const w = 14 * k * (0.6 + level * 0.4);
      const tip = h * k;
      const sway = Math.sin(t * 6 + i) * 3 * k;
      const base = y - 6;
      ctx.beginPath();
      ctx.moveTo(x - w, base);
      ctx.bezierCurveTo(x - w, base - tip * 0.5, x - w * 0.3 + sway, base - tip * 0.7, x + sway * 1.4, base - tip);
      ctx.bezierCurveTo(x + w * 0.3 + sway, base - tip * 0.7, x + w, base - tip * 0.5, x + w, base);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (!i && outline) {
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "rgba(110, 30, 10, .85)";
        ctx.stroke();
      }
    });
  }

  // Les guimauves de ceux qui sont assis au coin du feu (le bâton part de leur main vers les flammes).
  const toasts = new WeakMap();
  const MALLOW = ["#fffaf0", "#f2c46b", "#9a5a2a", "#2a1a12"];
  const mix = (a, b, k) => {
    const ca = parseInt(a.slice(1), 16);
    const cb = parseInt(b.slice(1), 16);
    const channel = (shift) => Math.round(((ca >> shift) & 255) * (1 - k) + ((cb >> shift) & 255) * k);
    return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
  };
  function marshmallows(ctx, t, crowd) {
    const level = fireLevel(t);
    for (const person of crowd) {
      const b = person.body;
      if (!b.sit || !b.ground?.log || level < 0.2) {
        toasts.delete(person);
        continue;
      }
      if (!toasts.has(person)) toasts.set(person, t);
      const u = (t - toasts.get(person)) / 14;
      const side = Math.sign(FIRE.x - b.x) || 1;
      const tip = [FIRE.x - side * 3, FIRE.y - 40];
      // Trop grillée : elle flambe un instant, puis on en pique une autre.
      if (u > 1.1) {
        toasts.set(person, t);
        burst("ember", tip[0], tip[1], 6, { spread: 40, up: 60 });
        sfx("pop", tip[0], tip[1], 0.5);
        continue;
      }
      const grip = [b.x + side * 9, b.y - 18];
      stroke(ctx, [grip, tip], { width: 3.4, color: INK, inner: "#c99a5a", innerWidth: 1.6 });
      const k = clamp(u, 0, 0.999) * 3;
      const i = Math.floor(k);
      ctx.save();
      ctx.translate(tip[0], tip[1]);
      ctx.rotate(Math.atan2(tip[1] - grip[1], tip[0] - grip[0]));
      Art.roundRect(ctx, -4, -5, 12, 10, 3.5);
      ctx.fillStyle = mix(MALLOW[i], MALLOW[i + 1], k - i);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
      // Pile dorée : elle brille. Brûlée : une petite flamme dessus.
      if (u > 0.42 && u < 0.58) sparkle(ctx, tip[0] + 7, tip[1] - 8, 5 * Math.sin(((u - 0.42) / 0.16) * Math.PI), "#fff6a0");
      if (u > 1) {
        ctx.beginPath();
        ctx.moveTo(tip[0] - 4, tip[1] - 3);
        ctx.quadraticCurveTo(tip[0] + Math.sin(t * 20) * 2, tip[1] - 16, tip[0] + 4, tip[1] - 3);
        ctx.fillStyle = "#ffb13b";
        ctx.fill();
      }
    }
  }

  // ---------- Le ballon de plage ----------
  // On le pousse en marchant dedans, on le reprend de la tête quand il retombe, on le chasse en lui
  // tombant dessus, et ↓ à côté le lance en l'air. Il rebondit, roule, flotte et revient au rivage.
  // Seuls mes coups le bougent chez moi : chaque coup part au lieu (partagé, gardé), les autres le
  // reprennent de là ; arrêté, je redis où il est. Il reste où on l'a laissé, même en revenant plus tard.
  const BALL = { home: P(452), r: 10 };
  const BALL_STATES = ["ground", "air", "float"];
  const ball = { x: BALL.home, y: gy(BALL.home) - BALL.r, vx: 0, vy: 0, spin: 0, state: "ground", hit: -9, back: -9, mine: false, told: true, ox: 0, oy: 0 };
  const ballState = () => ({ st: ball.state, x: round1(ball.x), y: round1(ball.y), vx: Math.round(ball.vx), vy: Math.round(ball.vy) });
  const ballResting = () => ball.state === "ground" && ball.vx === 0;
  function setBall(state) {
    if (!BALL_STATES.includes(state.st)) return false;
    Object.assign(ball, { state: state.st, x: num(state.x, 0, W, BALL.home), y: num(state.y, -300, H + 100, gy(BALL.home) - BALL.r), vx: num(state.vx, -2000, 2000, 0), vy: num(state.vy, -3000, 3000, 0) });
    return true;
  }
  // Un coup d'un autre : le ballon repart de son état (rattrapé de la latence), sans saut à l'écran.
  function ballShared(state, at, t) {
    const [x, y] = [ball.x + ball.ox, ball.y + ball.oy];
    if (!setBall(state)) return;
    Object.assign(ball, { mine: false, told: true, hit: at });
    catchUp((u, dt) => ballSteps(dt, u, []), at, Math.min(t, at + 1));
    Object.assign(ball, { ox: x - ball.x, oy: y - ball.y });
    if (state.st === "air") sfx("bounce", ball.x, ball.y, 0.5);
  }
  // Le sol sous le ballon (au plus une marche au-dessus de lui) : les plateformes se traversent par en dessous.
  const floorAt = (x, bottom, t) => {
    let best = Infinity;
    for (const s of surfaces) {
      if (s === SHELL) continue;
      const y = Physics.surfaceY(s, x, t);
      if (y !== null && y >= bottom - 14 && y < best) best = y;
    }
    return best;
  };
  function hitBall(vx, vy, t, state = "air") {
    Object.assign(ball, { vx, vy, state, hit: t, mine: true, told: false });
    if (state === "air") sfx("bounce", ball.x, ball.y, 0.5);
    share("ball", ballState(), true);
  }
  function lobBall(person, t) {
    hitBall((ball.x - person.body.x) * 1.5, -640, t);
  }

  function ballStep(dt, t, crowd) {
    const r = BALL.r;
    if (t - ball.hit > 0.2) {
      for (const person of crowd) {
        if (!person.isMe) continue;
        const b = person.body;
        const dx = ball.x - b.x;
        const head = headY(person);
        if (Math.abs(dx) > r + 14 || ball.y < head - r - 6 || ball.y > b.y + 2) continue;
        if (ball.y < head + 12) {
          if (ball.vy <= 0 && b.vy > -100) continue;
          hitBall(b.vx * 0.5 + dx * 6, -560, t);
        } else if (Math.sign(dx) === Math.sign(b.vx) && Math.abs(b.vx) > 40) {
          hitBall(Math.sign(b.vx) * (80 + Math.abs(b.vx) * 0.32), -150 - Math.abs(b.vx) * 0.32, t);
        } else if (!b.ground && b.vy > 120) hitBall(Math.sign(dx || 1) * 200, -200, t);
        else continue;
        break;
      }
    }
    if (ball.state === "float") {
      const top = Props.surface(SEA, ball.x, t, 2.2);
      ball.vy += ((top - r * 0.4 - ball.y) * 30 - ball.vy * 4) * dt;
      ball.vx += (-14 - ball.vx) * dt * 0.6;
      // Je le pousse en nageant dedans.
      for (const person of crowd) {
        if (person.isMe && person.body.swim && Math.abs(person.body.x - ball.x) < 26 && t - ball.hit > 0.4) hitBall((Math.sign(ball.x - person.body.x) || 1) * 170, ball.vy, t, "float");
      }
      ball.x += ball.vx * dt;
      if (ball.x > SEA.x2 - r) Object.assign(ball, { x: SEA.x2 - r, vx: Math.min(0, ball.vx) });
      ball.y += ball.vy * dt;
      // Revenu au bord : il roule sur le sable.
      if (ball.x < SHORE + 4) Object.assign(ball, { state: "ground", x: SHORE - 6, y: gy(SHORE - 6) - r, vx: -30, vy: 0 });
    } else if (ball.state === "ground") {
      const nx = ball.x + ball.vx * dt;
      const next = floorAt(nx, ball.y + r, t);
      if (nx > SHORE && nx < SEA.x2 && next - r > SEA_Y) {
        // Il a roulé jusqu'à l'eau : il flotte.
        Object.assign(ball, { state: "float", x: nx, vy: 0 });
      } else if (next > ball.y + r + 12) {
        ball.state = "air";
        ball.x = nx;
      } else {
        const slope = (floorAt(nx + 2, next, t) - floorAt(nx - 2, next, t)) / 4;
        ball.vx += (Number.isFinite(slope) ? slope : 0) * 700 * dt;
        ball.vx *= Math.exp(-2 * dt);
        if (Math.abs(ball.vx) < 4) ball.vx = 0;
        ball.x = nx;
        ball.y = next - r;
      }
    } else {
      ball.vy = Math.min(1100, ball.vy + 900 * dt);
      ball.x += ball.vx * dt;
      const before = ball.y;
      ball.y += ball.vy * dt;
      if (ball.x > SHORE && ball.x < SEA.x2 && ball.y > SEA_Y) {
        ball.state = "float";
        ball.vy *= 0.3;
        splash(ball.x, SEA_Y, 6, 400);
        sfx("plop", ball.x, SEA_Y);
      } else if (ball.vy >= 0) {
        for (const s of surfaces) {
          if (s === SHELL) continue;
          const y = Physics.surfaceY(s, ball.x, t);
          if (y === null || before + r > y + 2 || ball.y + r < y) continue;
          ball.y = y - r;
          if (s.bounce) ball.vy = -s.bounce * 0.6;
          else if (ball.vy > 140) {
            sfx("bounce", ball.x, ball.y, Math.min(0.5, ball.vy / 1400));
            ball.vy = -ball.vy * 0.6;
            ball.vx *= 0.8;
          } else Object.assign(ball, { vy: 0, state: "ground" });
          break;
        }
      }
    }
    const left = 14 + r;
    const right = W - 14 - r;
    if (ball.x < left || ball.x > right) {
      ball.x = clamp(ball.x, left, right);
      ball.vx = -ball.vx * 0.6;
    }
    ball.spin += (ball.vx * dt) / r;
    // Perdu (passé sous la carte) : il retombe chez lui.
    if (ball.y > H + 60) Object.assign(ball, { x: BALL.home, y: gy(BALL.home) - r - 60, vx: 0, vy: 0, state: "air", back: t });
  }
  function ballSteps(dt, t, crowd) {
    const steps = Math.max(1, Math.round(dt / Physics.STEP));
    for (let i = 0; i < steps; i += 1) ballStep(dt / steps, t, crowd);
  }

  const BALL_COLORS = ["#ff5c8a", "#fff6e8", "#ffd23e", "#fff6e8", "#62d9ff", "#fff6e8"];
  function beachBall(ctx, t, dt, crowd) {
    ballSteps(dt, t, crowd);
    // Arrêté après mon coup : je redis où il est, pour ceux qui arriveront.
    if (ball.mine && !ball.told && ballResting()) {
      ball.told = true;
      share("ball", ballState(), true);
    }
    // Repris d'un autre : l'écart avec ce que j'affichais fond en un instant.
    const fade = Math.exp(-dt * 10);
    ball.ox *= fade;
    ball.oy *= fade;
    const x = ball.x + ball.ox;
    const y = ball.y + ball.oy;
    const r = BALL.r;
    // Son ombre sur le sable (plus petite quand il est haut).
    if (ball.state !== "float") {
      const floor = floorAt(x, y + r, t);
      const high = floor - y - r;
      if (Number.isFinite(floor) && high < 140) {
        ctx.beginPath();
        ctx.ellipse(x, floor - 1, r * (1 - high / 200), 2.6, 0, 0, TAU);
        ctx.fillStyle = `rgba(90, 50, 20, ${0.25 * (1 - high / 140)})`;
        ctx.fill();
      }
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ball.spin);
    BALL_COLORS.forEach((color, i) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, (i * TAU) / 6, ((i + 1) * TAU) / 6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, TAU);
    ctx.fillStyle = "#fff6e8";
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x - 3.5, y - 4, 3.2, 1.8, -0.6, 0, TAU);
    ctx.fillStyle = "rgba(255, 255, 255, .75)";
    ctx.fill();
    if (t - ball.back < 0.5) sparkle(ctx, x + 10, y - 10, 8 * (1 - (t - ball.back) / 0.5));
  }

  // ---------- Les objets partagés ----------

  // En arrivant : l'état gardé par le lieu, rattrapé jusqu'à maintenant (sans bruit). Ce qui n'y est
  // pas n'a pas bougé : la noix est sur l'arbre, le château pas construit, le feu éteint.
  function shared(props, t) {
    const entry = (o) => (props[o]?.s && Number.isFinite(props[o].at) ? { state: props[o].s, at: Math.min(t, props[o].at / 1000) } : null);
    const ballEntry = entry("ball");
    Object.assign(ball, { x: BALL.home, y: gy(BALL.home) - BALL.r, vx: 0, vy: 0, state: "ground", mine: false, told: true, ox: 0, oy: 0 });
    if (ballEntry && setBall(ballEntry.state)) catchUp((u, dt) => ballSteps(dt, u, []), ballEntry.at, Math.min(t, ballEntry.at + 120), ballResting);
    nuts.forEach((nut, i) => {
      const nutEntry = entry(`nut${i}`);
      Object.assign(nut, { state: "tree", x: nut.home[0], y: nut.home[1], vx: 0, vy: 0, grounded: false, beached: false });
      if (nutEntry && t - nutEntry.at < 70 && setNut(nut, nutEntry.state, nutEntry.at)) catchUp((u, dt) => nutTick(nut, u, dt, []), nutEntry.at, t);
    });
    const castleEntry = entry("castle");
    Object.assign(castle, { stage: castleEntry ? num(castleEntry.state.n, 0, 4, 0) : 0, at: castleEntry ? castleEntry.at - 1 : -99 });
    erodeCastle(t, true);
    const fireEntry = entry("fire");
    fire.litUntil = fireEntry ? num(fireEntry.state.until, t - 200, t + 200, -99) : -99;
  }

  // Un objet bougé (at : quand, à l'heure commune). Le lieu me renvoie aussi mes propres coups : le
  // ballon et les noix finissent ainsi partout sur le dernier coup reçu par le lieu, même quand deux
  // joueurs tapent en même temps. Mon coup revenu tel quel (rien reçu d'autre entre-temps) est ignoré.
  function onShare(o, state, at, person, t) {
    at = Math.min(t, at);
    const echo = Boolean(person?.isMe);
    const nut = /^nut[0-2]$/.test(o) ? nuts[Number(o[3])] : null;
    if (o === "ball") {
      if (!echo || !ball.mine) ballShared(state, at, t);
    } else if (nut) {
      if (!echo || !nut.mine) nutShared(nut, state, at, person, t);
    } else if (echo) return;
    else if (o === "castle") {
      const n = num(state.n, 0, 4, null);
      if (n !== null) setCastle(n, at);
    } else if (o === "fire") {
      const until = num(state.until, t - 200, t + 200, null);
      if (until !== null) fireStoked(until, at);
    } else if (o === "crab") {
      const from = num(state.from, CRAB_MIN - 40, CRAB_MAX + 40, null);
      const to = num(state.to, CRAB_MIN, CRAB_MAX, null);
      if (from !== null && to !== null) crabLeap(from, to, num(state.l, 0, LINES.crab.length - 1, 0), at);
    }
  }

  // ---------- Le bord droit ----------
  // L'Oasis n'est pas encore là : un panneau fléché sur la falaise, avec son étiquette « bientôt ».
  function oasisSign(ctx) {
    const x = P(1652);
    const ground = gy(x);
    post(ctx, x, ground - 46, ground + 3, 8, 241);
    const y = ground - 38;
    const x0 = P(1600);
    paint(ctx, hand([[x0, y - 10], [x + 6, y - 10], [x + 16, y], [x + 6, y + 10], [x0, y + 10]], { seed: 242, amp: 0.6, step: 14 }), { fill: "#f3dcae", dark: "rgba(110, 60, 20, .35)", light: "rgba(255, 255, 255, .5)", shadow: [0, 3], shine: [0, 2], line: 2.4 });
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = `700 12px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("OASIS", (x0 + x + 6) / 2, y + 1);
    ctx.restore();
    // L'étiquette, pendue à deux ficelles.
    const tx = (x0 + x + 6) / 2;
    const ty = y + 22;
    for (const side of [-1, 1]) stroke(ctx, [[tx + side * 14, y + 9], [tx + side * 14, ty - 6]], { width: 1.4, color: INK });
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(-0.06);
    paint(ctx, hand([[-24, -7], [24, -7], [24, 7], [-24, 7]], { seed: 243, amp: 0.4, round: 2 }), { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .4)", light: "rgba(255, 220, 230, .5)", shadow: [0, 2], shine: [0, 1], line: 2 });
    ctx.fillStyle = "#fff6e0";
    ctx.font = `700 10px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("bientôt", 0, 1);
    ctx.restore();
  }

  // La petite flèche ↓ au-dessus de ma tête, devant ce qui s'utilise (comme à Kafville), et sur un siège
  // où l'on peut s'asseoir (au comptoir, le bouton KafBar suffit).
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me) return;
    const b = me.body;
    const spot = useAt(me);
    const seat = b.ground?.seat && !b.sit && !atCounter(me) && Math.abs(b.vx) < 60;
    const shell = turtleAt(t);
    const dive = b.swim && Math.abs(b.x - shell.x) < 30 && b.y < shell.y - 17;
    if (!spot && !seat && !dive) return;
    const x = spot ? spot.x : dive ? shell.x : b.x;
    const y = headY(me) - 34 + Math.sin(t * 6) * 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1a1030";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 5);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x + 5, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // Tremplin au bout du ponton : plie et vibre quand on rebondit dessus.
  function springboard(ctx, t, crowd) {
    const { x1, x2, y1: y } = SPRING;
    let since = Infinity;
    for (const person of crowd) {
      const b = person.body;
      if (b.bounced && b.x > x1 - 6 && b.x < x2 + 6 && b.time - b.bounced < since && b.y < y + 4) since = b.time - b.bounced;
    }
    const flex = since < 1.2 ? Math.sin(since * 26) * Math.exp(-since * 4) * 0.12 : 0;
    paint(ctx, hand([[x1 - 4, y + 2], [x1 + 10, y + 2], [x1 + 8, PIER.y1 + 2], [x1 - 2, PIER.y1 + 2]], { seed: 141, amp: 0.2 }), { fill: "#5a2a14", line: 2, heavy: false });
    ctx.save();
    ctx.translate(x1, y);
    ctx.rotate(flex);
    paint(ctx, hand([[0, -1], [x2 - x1 + 6, -1], [x2 - x1 + 6, 4], [0, 5]], { seed: 142, amp: 0.3 }), { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .45)", light: "rgba(255, 220, 230, .5)", shadow: [0, 2], shine: [0, 1], line: 2.4 });
    ctx.restore();
  }

  // L'eau qui dévale la glissière : des traits clairs qui descendent jusqu'à la mer.
  const CHUTE_LINE = spline(CHUTE, 6);
  const CHUTE_AT = [0];
  for (let i = 1; i < CHUTE_LINE.length; i += 1) CHUTE_AT.push(CHUTE_AT[i - 1] + Math.hypot(CHUTE_LINE[i][0] - CHUTE_LINE[i - 1][0], CHUTE_LINE[i][1] - CHUTE_LINE[i - 1][1]));
  const chutePoint = (s) => {
    let i = 1;
    while (i < CHUTE_AT.length - 1 && CHUTE_AT[i] < s) i += 1;
    const u = clamp((s - CHUTE_AT[i - 1]) / (CHUTE_AT[i] - CHUTE_AT[i - 1] || 1), 0, 1);
    return [lerp(CHUTE_LINE[i - 1][0], CHUTE_LINE[i][0], u), lerp(CHUTE_LINE[i - 1][1], CHUTE_LINE[i][1], u)];
  };
  function chuteWater(ctx, t) {
    const total = CHUTE_AT[CHUTE_AT.length - 1];
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, .8)";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 10; i += 1) {
      const s = (t * CHUTE_SPEED + (i * total) / 10 + (i % 3) * 9) % total;
      const [x1, y1] = chutePoint(s);
      const [x2, y2] = chutePoint(Math.min(total, s + 11));
      if (y2 > SEA_Y) continue;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + 5);
      ctx.lineTo(x2, y2 + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Drapeau de baignade en haut du mât du toboggan : ouin ouin quand personne ne se baigne, keur keur sinon.
  let flagMix = 0;
  function bathingFlag(ctx, t, dt, crowd) {
    const swimming = crowd.some((p) => p.body.swim);
    flagMix += ((swimming ? 1 : 0) - flagMix) * Math.min(1, dt * 3);
    const fw = 46;
    const fh = 30;
    const make = (key, color) => Ink.sprite(ctx, `plage-flag-${key}`, fw, fh, (g) => {
      g.fillStyle = color;
      g.fillRect(0, 0, fw, fh);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.fillRect(0, 0, fw, 4);
      if (IMG[key]) Maps.imageContain(g, IMG[key], fw / 2 - 13, 3, 26, 26);
    });
    const sprites = [[make("ouin", "#ffd23e"), 1 - flagMix], [make("keur", "#ff5c8a"), flagMix]];
    const x0 = MAST.x + 2;
    const y0 = MAST.top + 3;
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

  // Le pédalo Keur Keur : coque rose et siège. Assis dedans, on pédale : la roue à aubes s'emballe, fait
  // gicler l'eau et laisse des ronds derrière, et le pédalo part en balade (voir pedaloMove).
  function pedalo(ctx, t, dt, crowd) {
    const [dx, dy] = pedaloMove(t);
    const image = Ink.sprite(ctx, "plage-pedalo-2", 122, 72, (g) => {
      g.translate(72, 42);
      // Siège et dossier.
      paint(g, hand([[-46, -36], [-38, -38], [-34, -10], [-42, -8]], { seed: 152, amp: 0.3, round: 2 }), { fill: "#f7f2ea", dark: "rgba(0,0,0,.2)", shadow: [3, 0], line: 2.4 });
      paint(g, hand([[-42, -14], [-12, -14], [-12, -8], [-42, -8]], { seed: 153, amp: 0.2, round: 2 }), { fill: "#ff5c8a", dark: "rgba(120,10,40,.4)", light: "rgba(255,220,230,.5)", shadow: [0, 2], shine: [0, 1], line: 2.2 });
      stroke(g, [[-27, -8], [-27, 0]], { width: 4, color: INK, inner: "#f7f2ea", innerWidth: 1.8 });
      // Pont.
      paint(g, hand([[-52, -1], [30, -1], [30, 5], [-52, 5]], { seed: 154, amp: 0.3 }), { ...WOOD, shadow: [0, 2], line: 2.4 });
      // Flotteur rose (à moitié dans l'eau).
      const hull = hand([[-62, 4], [34, 4], [42, 10], [32, 24], [-56, 24], [-66, 12]], { seed: 155, amp: 0.6, round: 2 });
      paint(g, hull, { fill: "#ff5c8a", dark: "rgba(120, 10, 40, .5)", light: "rgba(255, 220, 230, .6)", shadow: [0, 5], shine: [0, 3], line: 2.8 });
      if (IMG.keur) Maps.imageContain(g, IMG.keur, -48, 4, 18, 18);
      Ink.signText(g, "KEUR KEUR", 4, 14, { size: 10, color: "#fff3cf", seed: 156, line: 2.4 });
    });
    const x = PEDALO.x + dx;
    const y = PEDALO.y + dy;
    const seated = crowd.some((p) => p.body.sit && p.body.ground && p.body.ground.move === pedaloMove);
    ride.power += ((seated ? 1 : 0) - ride.power) * Math.min(1, dt * 0.9);
    ride.spin += dt * (0.8 + 6 * ride.power);
    if (ride.power > 0.05) {
      for (let i = 0; i < 3; i += 1) {
        const u = (t * 0.8 + i / 3) % 1;
        const rx = x - 70 - u * 26;
        ctx.beginPath();
        ctx.ellipse(rx, Props.surface(SEA, rx, t, 2.2) + 1, 8 + u * 14, 2.2, 0, 0, TAU);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - u) * ride.power})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      if (Math.random() < dt * 14 * ride.power) burst("spray", x - 66, y + 2, 1, { spread: 50, up: 180 });
    }
    // Roue à aubes à l'arrière.
    const spin = ride.spin;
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
    ctx.drawImage(image, x - 72, y - 42, 122, 72);
  }

  // ---------- La vie sous l'eau ----------

  // Nageur le plus proche d'un point (pieds à b.y, on vise le milieu du corps), ou Infinity.
  const swimmerDistance = (crowd, x, y) => {
    let best = Infinity;
    for (const person of crowd) {
      const b = person.body;
      if (!b.swim && !(b.y > SEA_Y + 20 && b.x > SEA.x1 && b.x < SEA.x2)) continue;
      best = Math.min(best, Math.hypot(b.x - x, b.y - 30 - y));
    }
    return best;
  };

  // Pieuvre cachée derrière son rocher : elle sort la tête quand personne n'approche, pose un
  // tentacule sur le rocher, et replonge derrière (avec un nuage d'encre si on lui fonce dessus).
  const ROCK = { x: P(793), y: P(872), rx: P(51), ry: P(53) };
  const OCTO = { x: P(806), hide: P(884), peek: P(826) };
  const octo = { show: 0, want: 1, until: 0, inked: -9 };
  const inks = [];
  function octopus(ctx, t, dt, crowd) {
    const threat = swimmerDistance(crowd, OCTO.x, OCTO.peek);
    if (threat < 130) {
      if (threat < 80 && octo.show > 0.5 && t - octo.inked > 4) {
        octo.inked = t;
        for (let i = 0; i < 7; i += 1) inks.push({ x: OCTO.x + (Math.random() - 0.5) * 20, y: OCTO.peek + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 50, vy: -10 - Math.random() * 30, r: 5 + Math.random() * 5, life: 1.6 });
        sfx("plop", OCTO.x, OCTO.peek);
      }
      octo.want = 0;
      octo.until = t + 3;
    } else if (t > octo.until) {
      octo.want = 1 - octo.want;
      octo.until = t + (octo.want ? 7 + Math.random() * 6 : 2 + Math.random() * 3);
    }
    octo.show += (octo.want - octo.show) * Math.min(1, dt * (octo.want ? 2 : 8));
    const x = OCTO.x + Math.sin(t * 0.9) * 2;
    const y = lerp(OCTO.hide, OCTO.peek, octo.show) + Math.sin(t * 1.6) * 1.5;
    if (octo.show > 0.03) {
      // Tout ce qui est derrière le rocher est caché : on découpe sa forme.
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 70, y - 50, 140, 160);
      ctx.ellipse(ROCK.x, ROCK.y, ROCK.rx, ROCK.ry, 0, 0, TAU);
      ctx.clip("evenodd");
      for (const side of [-1, 1]) {
        const line = [];
        for (let k = 0; k <= 6; k += 1) {
          const u = k / 6;
          line.push([x + side * (6 + u * 12) + Math.sin(t * 2.4 + u * 4 + side) * 4 * u, y + 8 + u * 30]);
        }
        stroke(ctx, line, { width: 8, color: INK, inner: "#c77dff", innerWidth: 5 });
      }
      ctx.drawImage(octoHead(ctx), x - 20, y - 20, 40, 34);
      // Les yeux suivent le nageur le plus proche.
      const eye = octoEye(crowd, x, y);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + side * 7, y - 4, 4.6, 5.4, 0, 0, TAU);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + side * 7 + eye[0] * 1.8, y - 4 + eye[1] * 2, 2.1, 0, TAU);
        ctx.fillStyle = INK;
        ctx.fill();
      }
      ctx.restore();
      // Un tentacule posé sur le rocher, qui tapote.
      if (octo.show > 0.6) {
        const a = (octo.show - 0.6) / 0.4;
        const tap = Math.sin(t * 3) * 3;
        const base = [x - 14, y + 10];
        const tip = [ROCK.x - 22, ROCK.y - ROCK.ry + 8 + tap];
        stroke(ctx, [base, [lerp(base[0], tip[0], 0.5), Math.min(base[1], tip[1]) - 6 * a], tip], { width: 8, color: INK, inner: "#c77dff", innerWidth: 5 });
      }
    }
    for (let i = inks.length - 1; i >= 0; i -= 1) {
      const s = inks[i];
      s.life -= dt;
      if (s.life <= 0) { inks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += 14 * dt;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fillStyle = `rgba(45, 25, 70, ${0.55 * Math.min(1, s.life)})`;
      ctx.fill();
    }
  }

  const octoEye = (crowd, x, y) => {
    let best = null;
    for (const person of crowd) {
      const b = person.body;
      if (!best || Math.hypot(b.x - x, b.y - y) < Math.hypot(best.x - x, best.y - y)) best = b;
    }
    if (!best) return [0, 0];
    const d = Math.hypot(best.x - x, best.y - 30 - y) || 1;
    return [(best.x - x) / d, (best.y - 30 - y) / d];
  };

  const octoHead = (ctx) => Ink.sprite(ctx, "plage-octopus", 40, 34, (g) => {
    g.translate(20, 20);
    const mantle = [];
    for (let i = 0; i <= 24; i += 1) {
      const a = Math.PI + (i / 24) * Math.PI;
      mantle.push([Math.cos(a) * 17, Math.sin(a) * 19]);
    }
    mantle.push([16, 6], [10, 12], [-10, 12], [-16, 6]);
    paint(g, Ink.soften(mantle, 1, true), { fill: "#c77dff", dark: "rgba(70, 20, 110, .5)", light: "rgba(240, 210, 255, .6)", shadow: [3, 3], shine: [3, 3], line: 2.6 });
    g.fillStyle = "rgba(255, 120, 170, .45)";
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * 11, 5, 3.4, 2, 0, 0, TAU); g.fill(); }
    g.fillStyle = "rgba(120, 50, 170, .45)";
    for (const [sx, sy, r] of [[-6, -13, 2.2], [4, -15, 1.6], [9, -10, 1.4]]) { g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill(); }
  });

  // Tortue de mer : traverse lentement (voir turtleAt) et rentre la tête quand un nageur s'approche,
  // sauf si quelqu'un est assis sur sa carapace : là, elle se balade fièrement.
  let turtleShy = 0;
  function turtle(ctx, t, dt, crowd) {
    const { x, y, dir } = turtleAt(t);
    const riding = crowd.some((p) => p.body.sit && p.body.ground === SHELL);
    turtleShy += ((!riding && swimmerDistance(crowd, x, y) < 80 ? 1 : 0) - turtleShy) * Math.min(1, dt * 5);
    const paddle = Math.sin(t * 2.2);
    // Le sprite se prépare avant de retourner la toile (il est fait à l'échelle de la toile).
    const shell = turtleShell(ctx);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.rotate(Math.sin(t * 0.7 + 1) * 0.05);
    const flipper = (fx, fy, angle, len) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(len / 2, 0, len / 2, 4.6, 0, 0, TAU);
      ctx.fillStyle = "#8fd17a";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    };
    flipper(-18, 4, Math.PI * 0.8 + paddle * 0.3, 14);
    flipper(10, 5, 0.5 + paddle * 0.5, 20);
    // Tête : elle rentre sous la carapace quand on est trop près.
    const hx = 26 - turtleShy * 12;
    ctx.beginPath();
    ctx.ellipse(hx, -2, 9, 7.6, 0, 0, TAU);
    ctx.fillStyle = "#8fd17a";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx + 3, -4, 2, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx + 3, 1, 3, 0.2, Math.PI * 0.7);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.drawImage(shell, -34, -22, 68, 32);
    ctx.restore();
  }

  const turtleShell = (ctx) => Ink.sprite(ctx, "plage-turtle", 68, 32, (g) => {
    g.translate(34, 24);
    const dome = [];
    for (let i = 0; i <= 24; i += 1) {
      const a = Math.PI + (i / 24) * Math.PI;
      dome.push([Math.cos(a) * 29, Math.sin(a) * 19]);
    }
    paint(g, Ink.soften(dome, 1, true), {
      fill: "#5fb85a", dark: "rgba(20, 80, 30, .5)", light: "rgba(200, 255, 170, .5)", shadow: [0, 4], shine: [0, 3], line: 2.6,
      texture: (c) => {
        c.strokeStyle = "rgba(30, 90, 40, .6)";
        c.lineWidth = 1.6;
        for (const [cx, cy, r] of [[0, -10, 7], [-15, -6, 6], [15, -6, 6]]) {
          c.beginPath();
          for (let k = 0; k <= 6; k += 1) c.lineTo(cx + Math.cos(k * TAU / 6) * r, cy + Math.sin(k * TAU / 6) * r * 0.8);
          c.stroke();
        }
      },
    });
    paint(g, hand([[-30, -1], [30, -1], [27, 5], [-27, 5]], { seed: 171, amp: 0.3, round: 2 }), { fill: "#f3d68a", dark: "rgba(140, 100, 30, .4)", line: 2.2, heavy: false });
  });

  // Banc de poissons : il se promène entre le ponton et la falaise et s'écarte des nageurs.
  const SCHOOL_BOX = { x1: P(800), x2: P(1330), y1: P(770), y2: P(880) };
  const SCHOOL = { x: P(1100), y: P(830), vx: 0, vy: 0, tx: P(1100), ty: P(830), next: 0, dir: 1 };
  const FISH = [[0, 0], [-16, -9], [-14, 10], [-30, 1], [-31, -15], [-45, 9], [-27, 19]].map(([x, y], i) => ({ x, y, color: ["#ffd23e", "#ff8a5c", "#62d9ff"][i % 3], phase: i * 1.7 }));
  function school(ctx, t, dt, crowd) {
    const s = SCHOOL;
    if (t > s.next) {
      s.tx = lerp(SCHOOL_BOX.x1, SCHOOL_BOX.x2, Math.random());
      s.ty = lerp(SCHOOL_BOX.y1, SCHOOL_BOX.y2, Math.random());
      s.next = t + 4 + Math.random() * 4;
    }
    let ax = (s.tx - s.x) * 0.8 - s.vx * 1.1;
    let ay = (s.ty - s.y) * 0.8 - s.vy * 1.1;
    for (const person of crowd) {
      const b = person.body;
      if (!b.swim) continue;
      const dx = s.x - b.x;
      const dy = s.y - (b.y - 30);
      const d = Math.hypot(dx, dy) || 1;
      if (d < 120) {
        ax += (dx / d) * 1400 * (1 - d / 120);
        ay += (dy / d) * 1400 * (1 - d / 120);
        s.next = Math.min(s.next, t + 1.2);
      }
    }
    s.vx = clamp(s.vx + ax * dt, -240, 240);
    s.vy = clamp(s.vy + ay * dt, -160, 160);
    s.x = clamp(s.x + s.vx * dt, SCHOOL_BOX.x1 - 40, SCHOOL_BOX.x2 + 20);
    s.y = clamp(s.y + s.vy * dt, SEA_Y + 26, gy(s.x) - 18);
    if (Math.abs(s.vx) > 6) s.dir = Math.sign(s.vx);
    const wiggle = Math.min(0.25, Math.abs(s.vx) / 900);
    for (const f of FISH) fishShape(ctx, s.x + f.x * s.dir, s.y + f.y + Math.sin(t * 2 + f.phase) * 3, s.dir, f.color, Math.sin(t * 12 + f.phase) * wiggle);
  }

  // Méduses : elles flottent en pulsant, s'écartent avec une petite étincelle si on les touche,
  // et luisent la nuit.
  const JELLIES = [[1150, 790, 0, "#ff9ad5", "255, 154, 213"], [1262, 836, 2.1, "#c9a2ff", "201, 162, 255"]].map(([x, y, phase, color, rgb]) => ({ x: P(x), y: P(y), phase, color, rgb, ox: 0, oy: 0, vx: 0, vy: 0, zap: -9, at: [P(x), P(y)] }));
  function jellies(ctx, t, dt, crowd) {
    for (const j of JELLIES) {
      const x = j.x + j.ox + Math.sin(t * 0.4 + j.phase) * 14;
      const pulse = Math.sin(t * 3 + j.phase);
      const y = j.y + j.oy + Math.sin(t * 0.9 + j.phase) * 18 - Math.max(0, pulse) * 4;
      for (const person of crowd) {
        const b = person.body;
        if (!b.swim) continue;
        const dx = x - b.x;
        const dy = y - (b.y - 28);
        const d = Math.hypot(dx, dy) || 1;
        if (d < 34) {
          j.vx += (dx / d) * 900 * dt;
          j.vy += (dy / d) * 900 * dt;
          if (t - (zaps.get(person)?.at ?? -9) > 2) zap(person, j, x, y, t);
        }
      }
      j.vx += (-j.ox * 5 - j.vx * 2) * dt;
      j.vy += (-j.oy * 5 - j.vy * 2) * dt;
      j.ox += j.vx * dt;
      j.oy += j.vy * dt;
      j.at = [x, y];
      const bell = jellyBell(ctx, j.color);
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 4; i += 1) {
        const bx = -9 + i * 6;
        const line = [];
        for (let k = 0; k <= 6; k += 1) {
          const u = k / 6;
          line.push([bx + Math.sin(t * 3 + i + u * 5) * 3 * u, 3 + u * (22 + i % 2 * 5)]);
        }
        stroke(ctx, line, { width: 3.6, color: INK, inner: j.color, innerWidth: 1.8 });
      }
      ctx.scale(1 + pulse * 0.08, 1 - pulse * 0.1);
      ctx.drawImage(bell, -17, -18, 34, 24);
      ctx.restore();
      if (t - j.zap < 0.4) sparkle(ctx, x + 12, y - 12, 8 * (1 - (t - j.zap) / 0.4), "#fff6a0");
    }
  }

  // Toucher une méduse en nageant : décharge ! On clignote en squelette au milieu des éclairs, on est
  // repoussé, puis on ressort tout fumant. Chacun voit les méduses et les nageurs au même endroit :
  // la décharge part chez tout le monde en même temps, sans message.
  const zaps = new WeakMap();
  const ZAP = 0.9;
  function zap(person, j, x, y, t) {
    const b = person.body;
    const dx = b.x - x;
    const dy = b.y - 28 - y;
    const d = Math.hypot(dx, dy) || 1;
    zaps.set(person, { at: t, jelly: j });
    j.zap = t;
    b.vx = (dx / d) * 380;
    b.vy = (dy / d) * 380 - 140;
    talk(`zap-${person.id}`, b.x + (dx / d) * 70, headY(person) - 48, pick(LINES.zap, person, t, 12), t + ZAP, 2);
    sfx("buzzer", x, y, 0.9);
    sfx("pop", x, y, 0.5);
  }

  // Un éclair en zigzag de (x1, y1) à (x2, y2), jaune cerné d'encre.
  function bolt(ctx, x1, y1, x2, y2, seed, width = 2.2) {
    const rnd = Ink.seeded(seed);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const points = [[x1, y1]];
    for (let i = 1; i < 5; i += 1) {
      const off = (rnd() - 0.5) * len * 0.4;
      points.push([lerp(x1, x2, i / 5) - ((y2 - y1) / len) * off, lerp(y1, y2, i / 5) + ((x2 - x1) / len) * off]);
    }
    points.push([x2, y2]);
    stroke(ctx, points, { width: width + 2.8, color: INK, inner: "#ffe14a", innerWidth: width });
  }

  // Le nageur électrocuté : une image sur deux en radio (silhouette sombre, os blancs, bras en l'air),
  // l'autre dans les éclairs ; ensuite, de la fumée qui monte de la tête.
  function shocks(ctx, t, crowd) {
    for (const person of crowd) {
      const z = zaps.get(person);
      if (!z) continue;
      const age = t - z.at;
      if (age > ZAP + 1.6) {
        zaps.delete(person);
        continue;
      }
      const b = person.body;
      const top = headY(person);
      const h = b.y - top;
      const frame = Math.floor(age / 0.07);
      if (age < ZAP) {
        const shake = Math.sin(t * 90) * 2;
        if (frame % 2 === 0) xray(ctx, b.x + shake, top, h, t);
        else {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          glow(ctx, b.x, top + h * 0.5, h * 0.9, 0.7, "255, 236, 90");
          ctx.restore();
          for (let i = 0; i < 4; i += 1) {
            const a = (i / 4) * TAU + frame;
            bolt(ctx, b.x + Math.cos(a) * h * 0.25, top + h * 0.5 + Math.sin(a) * h * 0.35, b.x + Math.cos(a) * h * 0.75, top + h * 0.5 + Math.sin(a) * h * 0.7, frame * 31 + i);
          }
        }
        const [jx, jy] = z.jelly.at;
        if (frame % 3 !== 2) bolt(ctx, jx, jy, b.x, top + h * 0.55, frame * 17 + 5, 1.8);
        continue;
      }
      // Tout fumant : trois petits nuages gris qui montent de la tête.
      const u = (age - ZAP) / 1.6;
      for (let i = 0; i < 3; i += 1) {
        const k = clamp(u * 1.4 - i * 0.2, 0, 1);
        if (!k) continue;
        ctx.beginPath();
        ctx.arc(b.x + (i - 1) * 8 + Math.sin(k * 6 + i) * 3, top + 6 - k * 40, 5 + k * 8, 0, TAU);
        ctx.fillStyle = `rgba(80, 80, 92, ${0.8 * (1 - k)})`;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = `rgba(40, 40, 50, ${0.5 * (1 - k)})`;
        ctx.stroke();
      }
    }
  }

  // La radio : silhouette bleu nuit et squelette blanc qui tremble, bras levés.
  function xray(ctx, x, top, h, t) {
    const jit = (i) => Math.sin(t * 70 + i * 2.1) * 1.4;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, top + h * 0.52, h * 0.3, h * 0.54, 0, 0, TAU);
    ctx.fillStyle = "#1d2a6b";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const bone = (points) => stroke(ctx, points, { width: 3.4, color: "#0d1440", inner: "#f4f7ff", innerWidth: 2 });
    // Les bras en l'air, la colonne, les côtes, le bassin, les jambes.
    for (const side of [-1, 1]) {
      bone([[x + side * h * 0.12, top + h * 0.44], [x + side * h * 0.24 + jit(side), top + h * 0.3], [x + side * h * 0.3 + jit(side + 3), top + h * 0.12]]);
      bone([[x + side * h * 0.06, top + h * 0.76], [x + side * h * 0.1 + jit(side + 5), top + h * 0.88], [x + side * h * 0.12, top + h - 3]]);
    }
    bone([[x, top + h * 0.36], [x + jit(1), top + h * 0.74]]);
    for (let i = 0; i < 3; i += 1) {
      const y = top + h * (0.45 + i * 0.08);
      bone([[x - h * 0.13, y + 2], [x - h * 0.06, y - 1], [x + h * 0.06, y - 1], [x + h * 0.13, y + 2]]);
    }
    bone([[x - h * 0.1, top + h * 0.74], [x, top + h * 0.78], [x + h * 0.1, top + h * 0.74]]);
    // Le crâne : deux orbites et des dents.
    const skull = top + h * 0.2;
    ctx.beginPath();
    ctx.arc(x + jit(7), skull, h * 0.15, 0, TAU);
    ctx.fillStyle = "#f4f7ff";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#0d1440";
    ctx.stroke();
    ctx.fillStyle = "#0d1440";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + jit(7) + side * h * 0.055, skull - h * 0.01, h * 0.04, 0, TAU);
      ctx.fill();
    }
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(x + jit(7) + i * h * 0.03 - 0.6, skull + h * 0.07, 1.2, h * 0.04);
    ctx.restore();
  }

  const jellyBell = (ctx, color) => Ink.sprite(ctx, `plage-jelly-${color}`, 34, 24, (g) => {
    g.translate(17, 20);
    const bell = [];
    for (let i = 0; i <= 20; i += 1) {
      const a = Math.PI + (i / 20) * Math.PI;
      bell.push([Math.cos(a) * 15, Math.sin(a) * 16]);
    }
    bell.push([12, 2], [6, 0], [0, 2], [-6, 0], [-12, 2]);
    paint(g, Ink.soften(bell, 1, true), { fill: color, dark: "rgba(110, 30, 110, .4)", light: "rgba(255, 255, 255, .6)", shadow: [2, 3], shine: [3, 3], line: 2.2 });
    g.fillStyle = INK;
    for (const side of [-1, 1]) { g.beginPath(); g.arc(side * 5, -6, 1.6, 0, TAU); g.fill(); }
    g.beginPath();
    g.arc(0, -4, 2.2, 0.2, Math.PI - 0.2);
    g.lineWidth = 1.2;
    g.strokeStyle = INK;
    g.stroke();
  });

  // Un poisson qui saute hors de l'eau de temps en temps, entre les poteaux du ponton.
  function jumpingFish(ctx, t) {
    const cycle = t % 7.5;
    if (cycle >= 1) return;
    const x0 = P(760) + (Math.floor(t / 7.5) * 97) % 170;
    const x = x0 + cycle * 60;
    const y = SEA_Y + 6 - Math.sin(cycle * Math.PI) * 38;
    fishShape(ctx, x, y, 1, "#ff8a5c", Math.cos(cycle * Math.PI) * -0.9);
    if (Math.abs(cycle - 0.02) < 0.02 || Math.abs(cycle - 0.98) < 0.02) splash(x, SEA_Y, 5, 400);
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

  // ---------- Le Micro-Phare ----------

  // Ondes radio et notes qui sortent du micro, lumière rouge de l'antenne. Atterrir sur le micro fait
  // un larsen : de grands cercles dorés et roses partent tout autour (voir landedOn).
  let micAt = -99;
  function micro(ctx, t) {
    const { x, y } = MIC;
    const boom = t - micAt;
    if (boom < 1.4) {
      for (let i = 0; i < 3; i += 1) {
        const p = boom / 1.4 - i * 0.15;
        if (p <= 0 || p >= 1) continue;
        ctx.beginPath();
        ctx.arc(x, y, 30 + p * 220, 0, TAU);
        ctx.strokeStyle = i % 2 ? `rgba(255, 92, 138, ${0.7 * (1 - p)})` : `rgba(255, 210, 62, ${0.8 * (1 - p)})`;
        ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.stroke();
      }
    }
    for (let i = 0; i < 3; i += 1) {
      const p = (t * 0.4 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(x, y, 46 + p * 60, -2.4, -0.7);
      ctx.strokeStyle = `rgba(255, 210, 62, ${0.6 * (1 - p)})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    for (let i = 0; i < 3; i += 1) {
      const p = (t * 0.33 + i / 3) % 1;
      note(ctx, x - 40 - p * 40 + Math.sin(p * 6 + i) * 8, y - 20 - p * 90, 1 - p, i + 2);
    }
    ctx.beginPath();
    ctx.arc(P(1477), P(214), 3.6, 0, TAU);
    ctx.fillStyle = Math.floor(t * 1.5) % 2 ? "#ff3b3b" : "#7a1b1b";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Après le voile du soir : le faisceau du phare (plus fort la nuit), la grille du micro qui
  // pulse, et la nuit la guirlande, l'intérieur du bar et la fenêtre du phare qui s'allument.
  const glow = (ctx, x, y, r, alpha, rgb) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  function light(ctx, t, sky) {
    const night = smooth(0.22, 0.6, 1 - sky.light);
    const { x, y } = MIC;
    const turn = Math.cos(t * 0.7);
    for (const side of [-1, 1]) {
      const len = 520 * Math.max(0, side < 0 ? turn : -turn);
      if (len < 10) continue;
      const beam = ctx.createLinearGradient(x, y, x + side * len, y);
      beam.addColorStop(0, `rgba(255, 236, 160, ${0.4 + night * 0.25})`);
      beam.addColorStop(1, "rgba(255, 236, 160, 0)");
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + side * len, y - 8 - len * 0.12);
      ctx.lineTo(x + side * len, y + 18 + len * 0.14);
      ctx.lineTo(x, y + 10);
      ctx.closePath();
      ctx.fillStyle = beam;
      ctx.fill();
    }
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    glow(ctx, x, y, 64, 0.25 + pulse * 0.2 + night * 0.25, "255, 220, 120");
    if (night > 0.01) {
      glow(ctx, P(1551), P(474), 46, 0.6 * night, "255, 200, 110");
      glow(ctx, P(282), P(600), 130, 0.3 * night, "255, 170, 90");
      const flame = fireLevel(t);
      if (flame > 0.02) {
        glow(ctx, FIRE.x, FIRE.y - 18, 150, 0.5 * flame * night * (0.85 + 0.15 * Math.sin(t * 11)), "255, 140, 50");
        ctx.globalAlpha = night;
        flames(ctx, t, flame, false);
        ctx.globalAlpha = 1;
      }
      for (const j of JELLIES) glow(ctx, j.at[0], j.at[1], 34, (0.35 + 0.15 * Math.sin(t * 3 + j.phase)) * night, j.rgb);
      BULBS.forEach(([bx, by], i) => glow(ctx, bx, by + 4, 16, 0.55 * night * bulbOn(t, i), ["255, 210, 62", "255, 92, 138", "98, 217, 255", "143, 227, 107"][i % 4]));
    }
    ctx.restore();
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
    // L'eau de l'illustration est déjà bleue : un voile léger suffit pour voir ceux qui nagent dedans.
    Props.water(ctx, t, dt, crowd, SEA, BED, { wave: 2.2, colors: ["rgba(90, 200, 240, .24)", "rgba(20, 90, 160, .4)"], glints: 10 });
    // Écume qui va et vient sur le sable, au pied de la falaise et autour des poteaux du ponton.
    const lap = Math.sin(t * 1.3);
    ctx.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const x = SHORE - 30 - lap * 10 + i * 4;
      const y = Math.min(gy(x), SEA_Y) - 2 + Math.sin(i * 1.7 + t * 3) * 1.4;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = "rgba(255, 255, 255, .85)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();
    for (const x of [SEA.x2 - 6, ...POSTS, CHUTE_DIVE, CHUTE_POSTS[2][0]]) {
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
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const b = bubbles[i];
      b.life -= dt;
      b.y += b.vy * dt;
      b.x += Math.sin(b.y / 9) * 0.4;
      if (b.life <= 0 || b.y < SEA_Y + 4) { bubbles.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.strokeStyle = "rgba(230, 250, 255, .85)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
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
    // Ce qu'on fait avec le décor : sable, coco, étincelles, puis les bulles et la flèche ↓.
    shocks(ctx, t, crowd);
    marshmallows(ctx, t, crowd);
    drawBits(ctx, dt);
    drawTalks(ctx, t);
    useHint(ctx, t, crowd);
  }

  Maps.define({
    id: "plage",
    name: "La Plage",
    art: { decor: "/assets/monde/plage/plage.webp?v=2", mer: "/assets/monde/plage/mer.webp?v=2" },
    spawn: { x: P(440), y: gy(P(440)) - 2 },
    surfaces,
    climbs,
    waters: [SEA],
    bar: BAR,
    // Le micro du phare émet Immigré FM : fort sur toute la falaise (dès le belvédère), à fond contre
    // le micro, faible le long du toboggan.
    radios: [{ x: MIC.x, y: MIC.top.y1, y2: GALLERY.y1, full: 40, peak: 230, range: 520, zone: { x1: LANDING.x1 - 12, x2: 1300, y1: 60, y2: LANDING.y1 + 14, level: 0.9 } }],
    exits: [
      { side: "left", to: "kafville", spawn: { x: 1240, y: 502, d: -1 } },
      { side: "right", to: "oasis", spawn: { x: 44, y: 560, d: 1 } },
    ],
    sky: SKY,
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    animateLight: light,
    shared,
    onShare,
  });
})();
