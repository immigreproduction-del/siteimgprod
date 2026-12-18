/* Le Kafé Chez Kaf — derrière la porte du Kafé, sur les Toits (↓ devant elle pour entrer ; ici, marcher contre la
   porte vitrée, à gauche, ramène dans la rue). Le décor est une illustration (assets/monde/kafe/salle.webp) ; tout
   ce qui bouge est posé par-dessus, réglé sur l'heure commune (la même chez tout le monde).
   On marche sur le carrelage (un sol plat, les persos un peu plus grands que dehors : les meubles sont dessinés
   grands) et tout le reste se joue en plateformes : banquette, chaises, tables, tabourets, comptoir, scène,
   escalier, mezzanine, enseigne, étagères, lampes.
   Ce qui sert (la flèche jaune le dit) :
   - ↓ devant le comptoir : la carte du Kafé (map.bar, menu « kafe » : kafé serré, trois cappuccinos, chocolat chaud,
     macchiato caramel, deux thés, payés en Kafpoints) ; la barista lâche ce qu'elle fait et le prépare à la
     machine. Assis sur le tabouret libre, aussi ;
   - ↓ devant la vitrine : ses pâtisseries (menu « kafevitrine » : croissant, cookie, muffin, fraisier, fondant ; à Noël, bonhomme pain d'épice, part de bûche, étoile à la cannelle).
     Tout se prend sur place et se tient en main comme un verre, rien ne va dans le sac (kafe-carte.js les dessine) ;
   - ↓ devant les clients (le poète, l'habitué), à côté du développeur sur la mezzanine, ou assis près du lecteur
     sur le canapé : ils répondent ;
   - ↓ au micro, sur la scène : on est sur scène (larsen, projecteur, son nom sur l'enseigne, le haut-parleur bat
     à chaque bulle, la salle réagit) et l'on est applaudi en descendant ;
   - ↓ sur la mezzanine, devant la platine : un autre disque (jazz, bossa, lo-fi, puis le silence) ;
   - la fête de minuit (un secret) : ↓ devant la platine entre 00 h 00 et 00 h 05 lance le morceau de la fête pour tout
     le lieu (Maps.share « fete », gardé par le serveur : qui entre en cours de route le retrouve au bon endroit). Tant
     qu'il joue, la platine ne change plus de disque, les PNJ dansent, les projecteurs tournent, il pleut des confettis ;
     quinze invités entrent par la porte l'un après l'autre (on est en pleine nuit, le Kafé était presque vide), se
     placent partout (sur la piste, au comptoir, sur les tabourets, sur la scène, et trois montent sur la mezzanine) et dansent, tout sourire ; la musique
     finie, ils repartent par la porte. La salle s'allume pour l'occasion ;
   - ↓ sur le comptoir devant la machine (un jet de vapeur), sur les tasses du haut, devant les bocaux (le
     couvercle saute) ; s'asseoir (↓) sur la banquette, la chaise et le tabouret libres, les tables, le bord de la
     scène, le tabouret du poète, la rambarde, le canapé, l'enseigne ; une lampe se balance quand on y atterrit.
   Le coin banquette est le coin douillet : gros coussin orange, une bougie
   qui vacille sur la table, guirlande d'ampoules au-dessus de la fenêtre, et le chat roulé en boule qui dort
   au bout (il ronfle si on lui saute dessus).
   La vie du Kafé : la barista va de la machine au moulin, à la caisse et à la vitrine (et court à la machine ou à
   la vitrine quand quelqu'un commande) ; dans la vitrine, les croissants fument, une pâtisserie se gonfle à tour
   de rôle et des éclats brillent sur les gâteaux ; l'habitué sirote au comptoir, le lecteur tourne les pages de
   L'Immigré sur le canapé de la mezzanine, le développeur tape à côté (et trouve un bug), le poète monte au micro
   toutes les quatre minutes ; des passants et un chat passent derrière la vitrine, qui suit l'heure (la nuit, les
   fenêtres d'en face s'allument). Le ventilateur tourne, l'enseigne clignote et affiche la boisson du jour
   (ou le nom de qui tient le micro), l'ardoise
   donne la carte (la boisson et la pâtisserie du jour changent chaque jour), le petit cadre donne l'heure.
   Le son (sound.js, ambiance « kafe ») : la salle, les tasses, la machine, le disque de la platine.
   Chemins : sol → tabouret → comptoir → machine → étagères → enseigne → poutre ; sol → banquette → dossier →
   tables ; sol → scène → enceinte (rebond) → mezzanine ; sol → escalier → mezzanine → rambarde, canapé.
   Firefox : pas de shadowBlur ; lueurs, cônes et textes sont des calques faits une fois (sprite). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Art = window.WorldArt;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const Physics = window.WorldPhysics;
  const KEY = Physics.KEY;
  const { W, SIGN, IMG } = Maps;
  const { TAU, clamp } = A;
  const ease = (v) => {
    const k = clamp(v, 0, 1);
    return k * k * (3 - 2 * k);
  };
  const Inv = () => window.WorldInventory;
  const Bar = () => window.WorldBar;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const salle = () => Maps.kafe?.img?.salle || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }
  // Recopie un morceau de l'illustration (coordonnées de l'image) à sa place, ou ailleurs.
  function patch(c, image, x, y, w, h, dx = x, dy = y, dw = w, dh = h) {
    const s = pixels(image);
    c.drawImage(image, x * s, y * s, w * s, h * s, dx, dy, dw, dh);
  }
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);
  const hash = (text) => {
    let h = 7;
    for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  };
  const pick = (list, seed) => list[hash(seed) % list.length];

  // ---------- Calques faits une fois (lueurs, cônes, textes) ----------

  const sprites = new Map();
  function sprite(key, w, h, draw, res = 1) {
    let canvas = sprites.get(key);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(w * res));
      canvas.height = Math.max(1, Math.ceil(h * res));
      const g = canvas.getContext("2d");
      g.scale(res, res);
      draw(g, w, h);
      sprites.set(key, canvas);
    }
    return canvas;
  }
  // Les textes qui changent (l'heure, les noms) : on jette les vieux calques de temps en temps.
  const words = new Map();
  function wordSprite(key, w, h, draw, res = 2) {
    let canvas = words.get(key);
    if (!canvas) {
      if (words.size > 40) words.clear();
      canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w * res);
      canvas.height = Math.ceil(h * res);
      const g = canvas.getContext("2d");
      g.scale(res, res);
      draw(g, w, h);
      words.set(key, canvas);
    }
    return canvas;
  }
  // Une lueur ronde (couleur « r, g, b »), posée à toutes les tailles en mode lighter.
  const glow = (rgb) => sprite(`glow-${rgb}`, 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `rgba(${rgb}, 1)`);
    grad.addColorStop(0.35, `rgba(${rgb}, .45)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  function shine(c, rgb, x, y, r, alpha, sy = 1) {
    if (alpha <= 0.004) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glow(rgb), x - r, y - r * sy, r * 2, r * 2 * sy);
  }
  // Un cône de lumière (le haut étroit en 0, s'élargit vers le bas), bords adoucis.
  const cone = (rgb) => sprite(`cone-${rgb}`, 128, 256, (g) => {
    const down = g.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, `rgba(${rgb}, .9)`);
    down.addColorStop(0.6, `rgba(${rgb}, .35)`);
    down.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = down;
    g.beginPath();
    g.moveTo(54, 0);
    g.lineTo(74, 0);
    g.lineTo(128, 256);
    g.lineTo(0, 256);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = "destination-in";
    const side = g.createLinearGradient(0, 0, 128, 0);
    side.addColorStop(0, "rgba(0, 0, 0, 0)");
    side.addColorStop(0.32, "rgba(0, 0, 0, 1)");
    side.addColorStop(0.68, "rgba(0, 0, 0, 1)");
    side.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = side;
    g.fillRect(0, 0, 128, 256);
  });
  function beam(c, rgb, x, y, angle, len, width, alpha) {
    if (alpha <= 0.004) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(cone(rgb), -width / 2, 0, width, len);
    c.restore();
  }
  // Un reflet en biais qui balaie une vitre ou du cuivre.
  const streak = sprite("streak", 64, 64, (g) => {
    const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, "rgba(255, 255, 255, 0)");
    grad.addColorStop(0.45, "rgba(255, 252, 235, .8)");
    grad.addColorStop(0.55, "rgba(255, 252, 235, .8)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
  function sweep(c, clipPath, x1, x2, y1, y2, k, alpha) {
    if (k <= 0 || k >= 1) return;
    c.save();
    clipPath(c);
    c.clip();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = alpha * Math.sin(k * Math.PI);
    const x = x1 - 60 + (x2 - x1 + 120) * k;
    c.translate(x, y1);
    c.transform(1, 0, -0.45, 1, 0, 0);
    c.drawImage(streak, -14, 0, 28, y2 - y1);
    c.restore();
  }

  // ---------- Géométrie ----------

  // La porte vitrée, tout à gauche : y marcher ramène sur les Toits.
  const DOOR = { x: 98 };
  // Le carrelage : un sol plat, au milieu des carreaux.
  const FLOOR_Y = 806;
  const FLOOR = span(80, 1672, FLOOR_Y, { solid: true });
  // Tout le monde un peu plus grand qu'ailleurs : les meubles de l'illustration sont dessinés grands.
  const SCALE = 1.16;

  // La banquette, le coin douillet : le chat dort au bout gauche, le poète au bout droit (on s'y pose, on ne s'y
  // assoit pas) ; entre les deux, la place est libre.
  const BENCH_CAT = span(168, 214, 650);
  const BENCH = span(214, 470, 650, { seat: true });
  const BENCH_POET = span(470, 514, 650);
  // Le dossier suit la courbe du haut de la banquette (plus bas vers la fenêtre, à gauche).
  const BENCH_BACK = path([[168, 584], [200, 573], [250, 564], [300, 562], [512, 562]]);
  const CHAIRS = [span(370, 447, 676, { seat: true })];
  // Une seule table devant la banquette (celle de gauche a été retirée du décor : la banquette se voit en entier).
  const TABLES = [span(380, 484, 610, { seat: true })];
  const COUNTER = { x1: 505, x2: 1215, top: 616 };
  const COUNTER_MACHINE = span(724, 930, COUNTER.top, { keep: true });
  const COUNTER_JARS = span(1090, 1196, COUNTER.top, { keep: true });
  const COUNTER_END = span(1196, 1215, COUNTER.top);
  const COUNTER_TOP = [span(505, 724, COUNTER.top), COUNTER_MACHINE, span(930, 1090, COUNTER.top), COUNTER_JARS, COUNTER_END];
  const CASE_TOP = span(520, 712, 504);
  const MACHINE_TOP = span(730, 922, 466, { keep: true });
  const GRINDER_TOP = span(934, 984, 478);
  const REGISTER_TOP = span(1000, 1064, 508);
  const JARS_TOP = span(1096, 1190, 540);
  // Le premier tabouret est libre ; le second est à l'habitué.
  const STOOL = span(936, 1008, 657, { seat: true });
  const STOOL_REGULAR = span(1104, 1176, 657);
  const SHELVES = [span(524, 806, 428), span(524, 806, 337), span(515, 600, 238), span(908, 1068, 437), span(986, 1068, 329), span(972, 1072, 238)];
  const CHALK = { x: 826, y: 296, w: 146, h: 104 };
  const CHALK_TOP = span(820, 978, 290);
  // L'enseigne lumineuse et la poutre qui la tient.
  const MARQUEE = { text: [625, 174, 322, 66] };
  const MARQUEE_TOP = span(606, 964, 148, { seat: true });
  const BEAM = span(628, 914, 88);
  // La scène : le micro au milieu (↓ pour le prendre), assis sur ses deux bords.
  const STAGE = { y: 655, mic: 1327 };
  const MIC = span(1292, 1360, STAGE.y, { keep: true });
  const STAGE_FLOOR = [span(1222, 1292, STAGE.y, { seat: true }), MIC, span(1360, 1478, STAGE.y, { seat: true })];
  const STAGE_STOOL = span(1362, 1420, 560, { seat: true });
  const SPEAKER = span(1446, 1528, 508, { bounce: 1060 });
  // La mezzanine : le développeur tape à gauche (↓ à côté de lui), la platine au milieu (↓ pour changer de disque),
  // le lecteur lit sur le bout gauche du canapé.
  const MEZZ = { y: 323, x1: 1079, x2: 1515 };
  const DEV_SPOT = span(1258, 1322, MEZZ.y, { keep: true });
  const DECK = span(1322, 1442, MEZZ.y, { keep: true });
  const MEZZ_FLOOR = [span(MEZZ.x1, 1258, MEZZ.y), DEV_SPOT, DECK, span(1442, MEZZ.x2, MEZZ.y)];
  // Les barreaux de la rambarde (x, largeur) : ce qui est sur la mezzanine passe derrière.
  const RAIL_POSTS = [[1122, 16], [1166, 9], [1219, 9], [1278, 9], [1336, 9], [1486, 18]];
  const RAIL = span(1128, 1500, 238, { seat: true });
  const SOFA_READER = span(1400, 1458, 271);
  const SOFA = span(1458, 1505, 271, { seat: true });
  // L'escalier en deux volées qui se rejoignent au palier, à droite ; la première part du carrelage, au pied de la
  // première marche (STAIR_FOOT : pas avant, sinon on montait dans le vide devant elle).
  const LANDING = { x: 1650, y: 535 };
  const STAIR_FOOT = 1460;
  const FLIGHTS = [
    { x1: P(STAIR_FOOT), y1: P(FLOOR_Y), x2: P(LANDING.x), y2: P(LANDING.y + 1), stairs: true },
    { x1: P(1514), y1: P(324), x2: P(LANDING.x), y2: P(LANDING.y - 1), stairs: true },
  ];
  // Les suspensions : le haut du culot, où l'on se pose et d'où pend l'abat-jour (x, top), et l'abat-jour
  // (x, y, w, h) qui se balance. shape : sa silhouette relevée lampe par lampe sur l'illustration — le culot sombre
  // (du haut knob jusqu'à y0, demi-largeur kw, coins arrondis), le col rouge qui s'évase (de col à cap, de y0 à
  // neck), le dôme et le bord ovale. Elle sert à ne balancer que l'abat-jour et à le repeindre devant qui passe
  // derrière, sans les coins de mur d'un rectangle.
  const LAMPS = [
    { x: 336, top: 118, shade: [288, 116, 96, 70], shape: { cx: 336, knob: 118, kw: 7.5, y0: 124, col: 11.5, cap: 14, neck: 139, rx: 46.5, rim: 176.5, ry: 9 } },
    { x: 433.5, top: 143, shade: [376, 141, 108, 93], shape: { cx: 433.5, knob: 143, kw: 12, y0: 155, col: 12, cap: 17, neck: 168, rx: 56, rim: 218, ry: 13 } },
    { x: 1052.5, top: 144, shade: [1003, 142, 100, 72], shape: { cx: 1052.5, knob: 144, kw: 11, y0: 150, col: 15, cap: 16.5, neck: 166, rx: 47.5, rim: 204.5, ry: 11 } },
    { x: 1346.5, top: 85, shade: [1307, 83, 80, 61], shape: { cx: 1346.5, knob: 85, kw: 6, y0: 90, col: 9.6, cap: 12.5, neck: 103, rx: 38, rim: 131.5, ry: 8 } },
  ];
  function shadePath(c, { cx, knob, kw, y0, col, cap, neck, rx, rim, ry }) {
    const h = rim - neck;
    const r = Math.min(kw, y0 - knob) * 0.7;
    c.beginPath();
    c.moveTo(cx - kw, y0);
    c.lineTo(cx - kw, knob + r);
    c.arcTo(cx - kw, knob, cx, knob, r);
    c.arcTo(cx + kw, knob, cx + kw, knob + r, r);
    c.lineTo(cx + kw, y0);
    c.lineTo(cx + col, y0);
    c.lineTo(cx + cap, neck);
    c.bezierCurveTo(cx + rx * 0.6, neck, cx + rx + 1, rim - h * 0.5, cx + rx + 1, rim);
    c.ellipse(cx, rim, rx + 1, ry + 1.5, 0, 0, Math.PI);
    c.bezierCurveTo(cx - rx - 1, rim - h * 0.5, cx - rx * 0.6, neck, cx - cap, neck);
    c.lineTo(cx - col, y0);
    c.closePath();
  }
  const LAMP_TOPS = LAMPS.map((l) => span(l.x - 20, l.x + 20, l.top));

  const SEATS = [BENCH, ...CHAIRS, ...TABLES, STOOL, MARQUEE_TOP, STAGE_FLOOR[0], STAGE_FLOOR[2], STAGE_STOOL, RAIL, SOFA];
  const KEEPS = [COUNTER_MACHINE, COUNTER_JARS, MACHINE_TOP, MIC, DECK, DEV_SPOT];
  const surfaces = [
    FLOOR, BENCH_CAT, BENCH, BENCH_POET, ...BENCH_BACK, ...CHAIRS, ...TABLES,
    ...COUNTER_TOP, CASE_TOP, MACHINE_TOP, GRINDER_TOP, REGISTER_TOP, JARS_TOP, STOOL, STOOL_REGULAR,
    ...SHELVES, CHALK_TOP, MARQUEE_TOP, BEAM, ...LAMP_TOPS,
    ...STAGE_FLOOR, STAGE_STOOL, SPEAKER, ...MEZZ_FLOOR, RAIL, SOFA_READER, SOFA, ...FLIGHTS,
  ];

  // Le comptoir où l'on commande, au sol devant lui ou assis sur le tabouret libre : devant la vitrine, sa carte
  // à elle (les pâtisseries), devant la machine celle des boissons. Le kafé part du groupe du milieu de la machine.
  const CASE = { x1: 505, x2: 720 };
  let meX = 0;
  const atCase = () => meX < P(CASE.x2);
  const BAR = {
    x1: P(CASE.x1), x2: P(1100), top: P(COUNTER.top), slide: [P(560), P(1090)],
    get menu() { return atCase() ? "kafevitrine" : "kafe"; },
    // Une pâtisserie sort de la vitrine (sans filet qui coule), une boisson de la machine.
    get tap() { return atCase() ? P(612) : P(822); },
    get nozzle() { return atCase() ? 0 : P(556); },
  };

  // ---------- Les bulles, les petites particules ----------

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);
  const bits = [];   // vapeur, grains, confettis, notes (coordonnées de l'illustration)
  function puff(kind, x, y, t, { n = 1, spread = 10, vx = 0, vy = -30, life = 1.6, r = 8 } = {}) {
    if (bits.length > 160) return;
    for (let i = 0; i < n; i += 1) {
      bits.push({
        kind, at: t, life: life * (0.7 + Math.random() * 0.6),
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.4,
        vx: vx + (Math.random() - 0.5) * 24, vy: vy * (0.7 + Math.random() * 0.6), r: r * (0.7 + Math.random() * 0.6),
        hue: Math.floor(Math.random() * 4), spin: (Math.random() - 0.5) * 8,
      });
    }
  }
  const hops = [];   // un produit qui saute (pâtisserie, cookie)
  const hop = (id, x, y, t) => hops.push({ id, at: t, x, y, dx: (Math.random() - 0.5) * 70 });

  // ---------- Les gens du Kafé ----------

  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look) {
    const body = Physics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
      anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
    };
  }
  function pose(person, { moving = false, d = 1, speed = 0, sit = false, dt = 0 } = {}) {
    const { body, anim } = person;
    body.vx = moving ? d * speed : 0;
    body.d = d;
    body.sit = sit;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (d - anim.turn) * Math.min(1, dt * 8);
    anim.breath += dt;
  }
  const topOf = (person) => Art?.topOf?.(person) || 60;
  // Un personnage aux coordonnées de l'illustration (pieds en x, y), à la taille s.
  function drawPerson(ctx, person, x, y, s, now) {
    ctx.save();
    ctx.translate(P(x), P(y));
    ctx.scale(s, s);
    Art.drawCharacter(ctx, person, 0, 0, now);
    ctx.restore();
  }
  // Le haut de sa tête, en px de l'illustration.
  const headOf = (person, y, s) => y - topOf(person) * s / K;

  // Des yeux normaux : le blanc, un iris marron et la pupille (ceux de son perso, grands et tout noirs, lui
  // faisaient un regard bizarre).
  const BARISTA = npc("barista", "Kafette", { c: 8, e: 4, ec: 1, h: 8, p: persoOf(6) });
  const REGULAR = npc("habitue", "L'habitué", { c: 9, e: 2, h: 2, p: persoOf(1) });
  const READER = npc("lecteur", "Monsieur Gazette", { c: 3, e: 0, h: 4, p: persoOf(4) });
  const DEV = npc("dev", "Kafdev", { c: 10, e: 1, h: 1, p: persoOf(5) });
  const POET = npc("poete", "Le Poète", { c: 5, e: 2, h: 3, p: persoOf(3) });
  // L'habitué ne lâche jamais sa tasse.
  const regularCup = REGULAR.drink = { i: "cafe", at: performance.now(), until: performance.now() + 1e10, ready: 0 };

  const LINES = window.WorldMaps.noel({
    barista: ["Un kafé ?", "On ne s'assoit pas sur le comptoir.", "La machine siffle. C'est normal.", "Le fraisier est frais. Presque.", "Les pourboires, c'est en Kafpoints.", "Le fondant coule. C'est fait exprès.", "Qui a laissé une tasse sur la scène ?", "Le lait mousse mieux le soir.", "Moka a encore dormi sur la caisse.", "Trois cappuccinos, deux noisette. Logique.", "Le cookie du jour est celui d'hier.", "Je connais ta commande avant toi.", "Le sucre est sur la table. Il l'a toujours été.", "Je ferme les yeux, j'entends le moulin.", "Personne ne vole les cuillères. Elles partent seules."],
    order: ["Un kafé, ça marche.", "Ça arrive.", "La machine chauffe.", "Tout de suite."],
    plate: ["Tout chaud.", "Je te sers ça.", "Sur place, hein.", "Bonne dégustation."],
    cat: ["Il dort. Laisse-le.", "Le chat est là depuis l'ouverture.", "Ne réveille pas Moka."],
    regular: ["Comme d'habitude.", "Je viens ici depuis l'ouverture.", "Le kafé était meilleur avant.", "Ne touche pas à mon tabouret.", "Le poète va encore lire. Courage.", "Je ne rentre jamais chez moi.", "J'ai vu un pigeon prendre le train.", "Ma tasse a un nom. Je ne le dirai pas.", "Ce tabouret me connaît mieux que ma mère.", "Il fait toujours la même heure, ici.", "Un jour, je goûterai le thé.", "J'ai déjà tout vu. Deux fois.", "Le chat m'a regardé. On est d'accord.", "Je compte les tasses. On en est à mille.", "Mon parapluie a un trou. Il me ressemble."],
    reader: ["Rien de neuf dans le journal.", "Encore un article sur Kafkalino.", "Les nouvelles sont froides. Comme le kafé.", "Chut. Je lis.", "Il y a ton nom en page trois.", "Les mots croisés sont trop faciles.", "L'horoscope dit : reste assis.", "Un pigeon a volé une baguette. Une brève.", "Météo : il pleuvra sur les Toits.", "Je relis l'article sur la Gare.", "On parle du Kafé en page six.", "Les petites annonces sont les meilleures.", "Une grenouille a gagné un concours de silence.", "Je garde le supplément pour demain.", "Ce journal sent le kafé. Il a vécu."],
    dev: ["Ça compile.", "Ça marche chez moi.", "Qui a touché à la prod ?", "Je code le Kafmonde. J'essaie.", "Ne regarde pas mon écran.", "Encore un point-virgule.", "J'ai réparé un bug. Il en est né deux.", "Mon portable chauffe plus que la machine.", "Il est quelle heure ? Peu importe.", "Je pousse ou je ne pousse pas ?", "Un cookie, et je finis ce fichier.", "La platine, c'est moi. Ne le dis à personne.", "Ça ne plante pas. Ça réfléchit.", "J'ai mis une grenouille. Elle ne dira rien.", "Mode nuit activé. Comme dehors."],
    poet: ["Hmm. Une rime en -kaf…", "Ce soir, je lis.", "Ne me dérange pas, j'écris.", "Tu veux un poème ? Attends ton tour.", "La tasse est vide. Le carnet aussi.", "J'ai trouvé un vers. Je l'ai perdu.", "Le silence aussi est un poème.", "Agrafe. Ça rime, finalement.", "Le ventilateur me souffle des idées.", "Je compte les syllabes du menu.", "La banquette rouge m'inspire.", "Un haïku sur le fondant, peut-être.", "Ne lis pas par-dessus mon épaule.", "Le chat est mon seul lecteur fidèle.", "Les Toits, la nuit. Tout est là."],
    taken: ["C'est pris.", "Place occupée.", "Pousse-toi.", "Il y a quelqu'un, là."],
    react: ["Mmh.", "Profond.", "Encore !", "Je n'ai rien compris. J'aime bien.", "Chut, j'écoute.", "Pas mal."],
    bravo: ["Bravo.", "Pas mal.", "Encore !", "Je n'écoutais pas. Bravo."],
  }, {
    barista: ["Un chocolat de Noël ?", "On ne s'assoit pas sur le comptoir. Ni sur le sapin.", "La machine siffle Vive le vent. C'est normal.", "Le vin chaud, c'est seulement en décembre.", "Les pourboires, c'est en Kafpoints. Ou en clémentines.", "Le sucre d'orge, c'est dans le chocolat. Pas dans la poche.", "Qui a mis une guirlande sur la scène ?", "Le lait mousse mieux quand il neige.", "Moka a dormi dans le carton des boules de Noël.", "Trois chocolats de Noël, deux vins chauds. Logique.", "Le cookie du jour a un bonnet en sucre.", "Je connais ta liste au Père Noël avant toi.", "Le sapin perd ses aiguilles dans les tasses. C'est la déco.", "J'entends des grelots. C'est le moulin.", "Personne ne vole les cuillères. Le Père Noël, peut-être."],
    order: ["Ça marche. Et joyeux Noël.", "Ça arrive, bien chaud.", "La machine chauffe. Dehors, ça gèle.", "Tout de suite. Avec un flocon."],
    plate: ["Tout chaud.", "Je te sers ça. Joyeux Noël.", "Sur place, hein. Il fait froid dehors.", "Bonne dégustation, bonnes fêtes."],
    cat: ["Il dort sous le sapin. Laisse-le.", "Moka garde les cadeaux.", "Ne réveille pas Moka. Il rêve de dinde."],
    regular: ["Comme d'habitude. Avec de la cannelle.", "Je viens ici même à Noël. Surtout à Noël.", "Le vin chaud était meilleur l'an dernier.", "Ne touche pas à mon tabouret. Il a un bonnet.", "Le poète va lire un poème de Noël. Courage.", "Je réveillonne ici. Comme tous les ans.", "J'ai vu un pigeon avec une écharpe.", "Ma tasse a un nom. Ce mois-ci, c'est Noël.", "J'ai demandé un tabouret neuf au Père Noël.", "Il fait toujours la même heure, ici. Mais il neige.", "Un jour, je goûterai le chocolat de Noël. Aujourd'hui, tiens.", "J'ai déjà vu tous les Noëls. Celui-là est bien.", "Le chat m'a offert un regard. C'est son cadeau.", "Je compte les boules du sapin. On en est à quarante.", "Mon parapluie a un trou. La neige passe dedans."],
    reader: ["Le journal dit qu'il neigera à Noël.", "Encore un article sur le sapin de Kafville.", "Les nouvelles sont froides. Comme dehors.", "Chut. Je lis l'horoscope de Noël.", "Il y a ton nom dans la liste des sages. Ou des pas sages.", "Les mots croisés de Noël sont trop faciles. Renne, en cinq.", "L'horoscope dit : ouvre ton cadeau.", "Un pigeon a volé une bûche. Une brève.", "Météo : neige sur les Toits, toute la semaine.", "Je relis l'article sur le traîneau dans le ciel.", "On parle du chocolat de Noël en page six.", "Les petites annonces : « Cherche renne. Sérieux. »", "Une grenouille a gagné le concours de bonnets.", "Je garde le supplément jouets pour demain.", "Ce journal sent le pain d'épices. Il a vécu."],
    dev: ["Ça compile. C'est mon cadeau.", "Il neige dans le Kafmonde. C'est moi.", "Qui a touché au sapin ?", "Je code le traîneau. J'essaie.", "Ne regarde pas mon écran, il y a une surprise.", "Encore une guirlande à brancher.", "J'ai réparé un bug. Le Père Noël en a apporté deux.", "Mon portable chauffe. Je m'en sers de bouillotte.", "Il est quelle heure ? Le réveillon est passé ?", "Je pousse avant Noël ou après ?", "Un cookie, et je finis les cadeaux.", "La platine passe des chants de Noël. C'est moi.", "Ça ne plante pas. Ça se repose pour les fêtes.", "J'ai mis un bonnet à la grenouille. Elle ne dira rien.", "Mode neige activé. Comme dehors."],
    poet: ["Hmm. Une rime en -oël…", "Ce soir, je lis un conte de Noël.", "Ne me dérange pas, j'écris au Père Noël.", "Tu veux un poème ? C'est mon cadeau.", "La tasse est vide. La hotte aussi.", "J'ai trouvé un vers. Il a fondu.", "La neige aussi est un poème.", "Sapin. Ça rime avec rien. C'est beau.", "Le froid me souffle des idées.", "Je compte les flocons. Il y en a trop.", "Le sapin m'inspire.", "Un haïku sur le vin chaud, peut-être.", "Ne lis pas par-dessus mon épaule. C'est un cadeau.", "Le chat est mon seul lecteur fidèle. Même à Noël.", "Les Toits sous la neige. Tout est là."],
    taken: ["C'est pris. Même à Noël.", "Place occupée.", "Pousse-toi, c'est le réveillon.", "Il y a quelqu'un, là."],
    react: ["Mmh. Ça sent Noël.", "Profond. Et froid.", "Encore !", "Je n'ai rien compris. Joyeux Noël.", "Chut, j'écoute.", "Pas mal. Comme un cadeau."],
    bravo: ["Bravo.", "Joyeux Noël !", "Encore !", "Je n'écoutais pas. Bravo quand même, c'est Noël."],
  });
  const POEMS = [
    ["Le kafé refroidit.", "Personne ne le boit.", "Il attend, comme moi.", "Le ventilateur tourne.", "Merci. N'applaudissez pas."],
    ["Une tasse, une table.", "Une chaise vide en face.", "Elle était là hier.", "Elle sera là demain.", "C'est tout. Merci."],
    ["Kafkalino m'a dit…", "« Ne monte pas sur scène. »", "Je suis monté.", "Il n'a rien dit.", "Bonne soirée."],
    ["La nuit, sur les Toits,", "les chats savent tout.", "Les pigeons aussi.", "Moi, je sais le kafé.", "Fin."],
    ["Le moulin tourne.", "Les grains ne disent rien.", "Ils deviennent poudre.", "Puis kafé.", "Puis nous. Merci."],
    ["Moka dort.", "Moka rêve de croissants.", "Moka ne paie jamais.", "Moka a raison.", "Fin."],
    ["J'ai compté les marches.", "Dix-sept jusqu'à la mezzanine.", "Dix-huit en redescendant.", "Quelqu'un en a ajouté une.", "Je surveille."],
    ["Le dev est là-haut.", "Il parle à son écran.", "L'écran lui répond en rouge.", "C'est une histoire d'amour.", "Compliquée."],
    ["Un pigeon, une baguette,", "un train qui part.", "Personne n'a rien vu.", "Sauf l'habitué.", "On ne le croit jamais."],
    ["La pluie sur les Toits,", "c'est le public des chats.", "Ils applaudissent avec les gouttières.", "Ce soir, c'est vous.", "Faites mieux qu'eux."],
    ["Le fondant coule.", "Le temps aussi.", "Les deux tachent la nappe.", "Il n'y a pas de nappe.", "C'est ça, la poésie."],
    ["Trois cappuccinos.", "Pistache, vanille, noisette.", "Trois amis qui ne se parlent pas.", "Dans la même tasse, ils s'entendraient.", "Pensez-y."],
    ["Je suis monté ici", "pour vous dire une chose.", "Je l'ai oubliée en montant.", "Elle reviendra.", "Applaudissez quand même."],
    ["Kafkalino passe parfois.", "Il ne commande rien.", "Il regarde la scène.", "Il hoche la tête.", "C'est mon seul prix."],
    ["La grenouille du dev", "ouvre la bouche.", "Rien ne sort.", "C'est le poème le plus juste du soir.", "Je m'incline."],
    ["L'ardoise dit : kafé serré, cinq.", "Moi, je dis : vie serrée, zéro.", "La barista dit : tais-toi.", "Elle a raison.", "Merci."],
    ["Le ventilateur tourne,", "il tourne depuis l'ouverture.", "Il n'a jamais rien dit.", "Je l'admire.", "Je vais essayer."],
    ["La nuit tombe sur la Gare.", "Le dernier train siffle.", "Ici, c'est la machine qui siffle.", "Personne ne part.", "Tant mieux."],
  ];

  // La barista : de poste en poste derrière le comptoir, réglée sur l'heure commune. Devant la machine, elle se
  // tient à gauche des groupes pour qu'on voie couler le kafé.
  const STATIONS = [
    { x: 745, act: "pull", wait: 7 },
    { x: 1000, act: "grind", wait: 4 },
    { x: 745, act: "froth", wait: 5 },
    { x: 1062, act: "till", wait: 4 },
    { x: 600, act: "case", wait: 5 },
    { x: 905, act: "wipe", wait: 4 },
  ];
  const BARISTA_FEET = 622;
  const BARISTA_SCALE = 1.22;
  const ROUTINE = (() => {
    const legs = [];
    let total = 0;
    STATIONS.forEach((station, i) => {
      const next = STATIONS[(i + 1) % STATIONS.length];
      const walk = Math.abs(next.x - station.x) / 140;
      legs.push({ ...station, to: next.x, start: total, walkStart: total + station.wait, end: total + station.wait + walk, index: i });
      total += station.wait + walk;
    });
    return { legs, period: total };
  })();
  function routineAt(t) {
    const lap = Math.floor(t / ROUTINE.period);
    const local = t - lap * ROUTINE.period;
    const leg = ROUTINE.legs.find((l) => local < l.end) || ROUTINE.legs[ROUTINE.legs.length - 1];
    if (local < leg.walkStart) return { x: leg.x, act: leg.act, since: local - leg.start, key: `${lap}-${leg.index}` };
    const k = (local - leg.walkStart) / (leg.end - leg.walkStart || 1);
    return { x: leg.x + (leg.to - leg.x) * k, act: null, since: 0, key: "" };
  }
  const barista = { x: 745, d: 1, act: null, since: 0, key: "", orderAt: -9, orderFor: "", wokeAt: -99 };

  // ---------- La nuit (0 h–8 h) ----------
  // Le Kafé ne ferme pas, mais il se vide : le poète et le lecteur rentrent dormir, l'habitué s'endort sur son
  // tabouret, la barista somnole au comptoir. Le dev, lui, ne dort jamais. Tout se décide au début d'un créneau
  // de conversation (80 s, heure commune), quand chacun est à sa place : on part par la porte, on revient le matin.
  const SLOT = 80;
  const dort = (person, t) => Boolean(window.WorldSky?.asleep(person.id, t));
  // "here" (là tout le créneau), "out" (il s'en va), "in" (il arrive), "gone" (chez lui).
  function nightOf(person, t) {
    const start = Math.floor(t / SLOT) * SLOT;
    const now = dort(person, start);
    const was = dort(person, start - SLOT);
    return now ? (was ? "gone" : "out") : was ? "in" : "here";
  }
  const reverse = (path) => [...path].reverse().map(([x, y], i, list) => [x, y, ...(list[i + 1] ? path[list.length - 2 - i].slice(2) : [])]);
  // Le chemin de la porte : en partant (out) ou en arrivant (in, à l'envers) ; null une fois rentré chez soi.
  function doorway(out, night, local) {
    const trip = out.slice(0, -1).reduce((sum, point) => sum + point[2], 0);
    if (local < trip) return { state: "walk", ...along(night === "out" ? out : reverse(out), local) };
    return night === "out" ? { state: "gone", x: out[0][0], y: out[0][1], d: 1, moving: false, air: false } : null;
  }

  // Le poète : assis au bout de la banquette, il monte au micro toutes les quatre minutes (heure commune).
  const POET_PERIOD = 240;
  const POET_GO = 196;
  const POET_SEAT = [490, 650];
  // Il dit ses poèmes assis sur le tabouret de la scène, à côté du micro, tourné vers la salle.
  const POET_MIC = [1391, 560];
  // Le trajet aller : [x, y, durée jusqu'au point suivant, saut ?].
  const POET_PATH = [[POET_SEAT[0], POET_SEAT[1], 0.6, true], [520, FLOOR_Y, 6, false], [1236, FLOOR_Y, 0.7, true], [1262, STAGE.y, 0.9, false], [1376, STAGE.y, 0.5, true], [POET_MIC[0], POET_MIC[1]]];
  const POET_TRIP = POET_PATH.slice(0, -1).reduce((sum, point) => sum + point[2], 0);
  const POET_READY = 2.2;
  const POET_SHOW = POET_READY + 22;
  function along(points, time) {
    let left = time;
    for (let i = 0; i < points.length - 1; i += 1) {
      const [x1, y1, dur, jump] = points[i];
      const [x2, y2] = points[i + 1];
      if (left <= dur) {
        const k = left / dur;
        const lift = jump ? Math.sin(k * Math.PI) * (y2 < y1 ? 70 : 34) : 0;
        return { x: x1 + (x2 - x1) * k, y: y1 + (y2 - y1) * k - lift, d: Math.sign(x2 - x1) || 1, moving: !jump, air: jump };
      }
      left -= dur;
    }
    const [x, y] = points[points.length - 1];
    return { x, y, d: 1, moving: false, air: false };
  }
  const BACKWARD = [...POET_PATH].reverse().map(([x, y], i, list) => [x, y, ...(list[i + 1] ? POET_PATH[list.length - 2 - i].slice(2) : [])]);
  // Où est le poète : assis, en route, au micro, ou sur le retour.
  // La nuit, il rentre par la porte (son tour de 240 s fait trois créneaux : il est assis à chaque début).
  const POET_OUT = [[POET_SEAT[0], POET_SEAT[1], 0.6, true], [520, FLOOR_Y, 2.9, false], [DOOR.x + 12, FLOOR_Y]];
  function poetAt(t) {
    const lap = Math.floor(t / POET_PERIOD);
    const local = t - lap * POET_PERIOD;
    const poem = deal(POEMS, lap);
    const night = nightOf(POET, t);
    if (night === "gone") return { state: "gone", x: POET_SEAT[0], y: POET_SEAT[1], d: -1, lap, poem };
    if (night !== "here") return { ...(doorway(POET_OUT, night, t % SLOT) || { state: "seat", x: POET_SEAT[0], y: POET_SEAT[1], d: -1 }), lap, poem };
    if (local < POET_GO) return { state: "seat", x: POET_SEAT[0], y: POET_SEAT[1], d: -1, lap, poem };
    const go = local - POET_GO;
    if (go < POET_TRIP) return { state: "walk", ...along(POET_PATH, go), lap, poem };
    if (go < POET_TRIP + POET_SHOW) return { state: "show", x: POET_MIC[0], y: POET_MIC[1], d: -1, since: go - POET_TRIP, lap, poem };
    const back = go - POET_TRIP - POET_SHOW;
    if (back < POET_TRIP) return { state: "walk", ...along(BACKWARD, back), lap, poem };
    return { state: "seat", x: POET_SEAT[0], y: POET_SEAT[1], d: -1, lap, poem };
  }
  let poet = poetAt(0);

  // ---------- Les conversations (heure commune : tout le monde voit la même) ----------
  // Toutes les 80 s une scène : l'habitué descend de son tabouret et va s'asseoir à côté du poète sur la banquette,
  // ou le développeur rejoint le lecteur sur le canapé de la mezzanine, ou l'habitué discute avec la barista au
  // comptoir. Les répliques alternent (a, b, a, b…). Chaque liste est battue comme un jeu de cartes : on ne revoit
  // une conversation qu'une fois toutes les autres passées. Le poète part au micro à 196 s de son tour de 240 s :
  // la banquette n'a donc de scène qu'au premier créneau de chaque tour.
  const TALKS = window.WorldMaps.noel({
    // L'habitué (a) et le poète (b), sur la banquette.
    bench: [
      ["Je peux ?", "La banquette est à tout le monde.", "Pas le tabouret. Le tabouret, c'est à moi.", "Je sais. Tout le monde sait.", "Tu lis quoi, ce soir ?", "Un poème sur toi.", "Sur moi ? Il fait combien de vers ?", "Un seul. « Il est encore là. »", "Pas mal. C'est vrai."],
      ["Tu as vu le chat ?", "Moka dort depuis trois jours.", "Il se réveille pour les croissants.", "Comme toi.", "Moi, je me réveille pour le kafé.", "Et tu dors entre les deux ?", "Je dors pendant tes poèmes.", "Je sais. Je t'entends ronfler au deuxième vers."],
      ["Il pleut sur les Toits.", "Il pleut toujours sur les Toits.", "Non. Mardi, il faisait beau.", "Tu te souviens du mardi ?", "Je me souviens de tous les mardis.", "Tu devrais écrire, toi.", "Écrire quoi ? Le temps qu'il fait ?", "C'est ce que je fais. Et on m'applaudit."],
      ["Tu as déjà gagné au QVGDK ?", "Une fois. Une question sur les pigeons.", "Et tu as répondu quoi ?", "« Ils savent tout. »", "C'était la bonne réponse ?", "Non. Mais Kafkalino a ri.", "Ça vaut des points, ça ?", "Ça vaut plus que des points."],
      ["Ta rime en -kaf, tu l'as trouvée ?", "Toujours pas.", "Carafe.", "Ça ne rime pas.", "Girafe.", "Ça rime à moitié.", "Agrafe.", "…Je la garde. Merci.", "Tu me dois un kafé."],
      ["Ils ont changé la musique.", "C'est le disque de bossa.", "Avant, c'était mieux.", "Avant quoi ?", "Avant qu'ils changent la musique.", "Tu dis ça de tout.", "Parce que c'est vrai de tout.", "Même du fondant ?", "Non. Le fondant, c'est mieux maintenant."],
      ["Tu habites où, au fait ?", "Au-dessus de la laverie.", "Ça sent la lessive ?", "Ça sent la lessive et le kafé.", "Le paradis, quoi.", "Un paradis qui fait du bruit à six heures.", "Moi, j'habite ici.", "Je sais. On le sait tous."],
      ["J'ai vu un pigeon porter une baguette.", "Entière ?", "Entière. Il volait de travers.", "Il allait où ?", "Vers la Gare.", "Il prenait le train.", "Un pigeon ne prend pas le train.", "Ce pigeon-là, si."],
      ["Tu as goûté le macchiato ?", "Trop de caramel.", "Il n'y a jamais trop de caramel.", "Il y a toujours trop de caramel.", "On ne sera jamais d'accord.", "C'est pour ça qu'on s'assoit ensemble.", "…C'est beau, ce que tu dis.", "Je sais. Je le garde pour ce soir."],
      ["Il y a du monde, ce soir.", "Trois personnes et un chat.", "C'est du monde, pour ici.", "Tu comptes le chat ?", "Toujours, le chat.", "Et le dev, là-haut ?", "Le dev ne compte pas. Il ne descend jamais.", "Il descendra quand ça compilera."],
      ["Tu crois qu'on est filmés ?", "Par qui ?", "Par le stream. On ne sait jamais.", "Alors souris.", "Je souris.", "On ne voit pas la différence.", "C'est mon sourire de l'intérieur.", "Il est très bien caché."],
      ["Tu te souviens de l'ouverture ?", "Il n'y avait qu'une chaise.", "Et c'était la mienne.", "Tu l'as gardée ?", "Elle est devenue un tabouret.", "Les chaises grandissent ?", "Les miennes, oui.", "Je mettrai ça dans un poème.", "Mets-y le tabouret. Il le mérite."],
    ],
    // Le développeur (a) et le lecteur (b), sur le canapé de la mezzanine.
    mezz: [
      ["Je peux m'asseoir ? Ma batterie est morte.", "Il y a une prise derrière le canapé.", "Tu me sauves la vie.", "Je te sauve la soirée. C'est différent.", "Qu'est-ce que tu lis ?", "Un article sur toi.", "Sur moi ?", "« Le Kafmonde plante encore. »", "…Je vais remonter coder."],
      ["Tu sais ce qu'est un bug ?", "Une petite bête.", "Une petite bête dans mon code.", "Tu as essayé de la nourrir ?", "J'ai essayé de la tuer.", "Et alors ?", "Elle a fait des petits.", "Comme dans le journal. Rubrique jardin."],
      ["Ça fait combien de temps que tu lis ce journal ?", "Depuis ce matin.", "Il fait six pages.", "Je relis.", "Pourquoi ?", "Les nouvelles changent quand on les relit.", "Ce n'est pas comme ça que ça marche.", "Chez moi, si."],
      ["Tu as entendu le poète, hier ?", "Le poème sur la chaise vide ?", "Oui. J'ai failli pleurer.", "Moi aussi. De rire.", "C'était triste, pourtant.", "C'était triste et drôle.", "Comme un bug en prod.", "Je ne sais pas ce que c'est. Mais oui."],
      ["Tu crois que je devrais dormir ?", "Il est quelle heure pour toi ?", "Aucune idée. Mon écran dit 14 h.", "Il fait nuit dehors.", "Mon écran a tort, alors.", "Ou c'est la nuit qui se trompe.", "Je vais signaler le bug à la nuit."],
      ["Qu'est-ce qu'il y a page trois ?", "Un concours de grenouilles.", "Elles chantent ?", "Non. Elles ouvrent la bouche et rien ne sort.", "C'est un concours de quoi, alors ?", "De silence.", "Qui a gagné ?", "Toutes. Personne n'a rien entendu."],
      ["Tu as vu la platine ?", "Elle tourne toute seule.", "C'est moi qui l'ai codée.", "Elle est en panne une fois sur quatre.", "Elle n'est pas en panne. Le disque est fini.", "Ça revient au même.", "Pas du tout. C'est voulu.", "Écris ça dans le journal. Personne ne te croira."],
      ["On me demande un mode sombre.", "Ici ? Il fait déjà nuit.", "Pour le menu.", "Mets des bougies dans le menu.", "On ne met pas de bougies dans un menu.", "Pourquoi pas ?", "…Je note l'idée.", "Je veux être crédité. Page trois."],
      ["Tu lis toujours en papier ?", "Le papier ne plante jamais.", "Le papier brûle.", "Pas ici. Ici, il y a du kafé.", "Le kafé, ça brûle aussi.", "Seulement la langue.", "Tu as réponse à tout.", "C'est dans le journal. Rubrique réponses."],
      ["Le mot de passe du wifi, c'est quoi ?", "Il est écrit sur l'ardoise.", "C'est la carte, l'ardoise.", "Lis entre les lignes.", "« Kafé serré, 5 KP » ?", "Essaie.", "…Ça marche.", "Le monde est bien fait."],
      ["Tu viens d'où, toi ?", "De la Forêt. Il y a longtemps.", "Pourquoi tu es parti ?", "Pas de journaux dans les arbres.", "Il y a des feuilles.", "Les feuilles ne parlent pas de moi.", "Ici non plus.", "Pas encore. Je patiente."],
      ["J'ai mis une grenouille dans le Kafmonde.", "Elle fait quoi ?", "Elle parle.", "Et on l'entend ?", "Non. Elle est muette quand elle parle.", "C'est un bug ?", "C'est une décision.", "Les meilleures décisions ressemblent à des bugs."],
    ],
    // L'habitué (a) et la barista (b), au comptoir.
    bar: [
      ["Comme d'habitude.", "Tu n'as même pas fini ta tasse.", "C'est pour la suivante.", "La suivante attendra.", "L'habitude n'attend pas.", "L'habitude va payer, alors.", "…Je vais finir ma tasse."],
      ["Il est bon, ce kafé.", "Merci.", "Meilleur qu'hier.", "C'est le même.", "Alors c'est moi qui suis meilleur.", "Ça, je n'en suis pas sûre.", "Moi non plus. Mais le kafé, si."],
      ["Tu as changé le grain ?", "Non.", "La tasse, alors.", "Non plus.", "Il y a quelque chose de changé.", "Tu as coupé ta moustache.", "…Ah. C'est ça.", "Ça te va bien. Presque."],
      ["Le fondant, il coule vraiment ?", "Toujours.", "Même froid ?", "Il n'est jamais froid. Il n'a pas le temps.", "Mets-m'en un de côté.", "Il n'y a pas de côté, ici.", "Alors devant moi.", "Ça, je peux."],
      ["C'est calme, ce soir.", "C'est toi qui fais fuir les gens.", "Moi ? Je suis charmant.", "Tu racontes la même histoire depuis l'ouverture.", "Elle est bien, mon histoire.", "Celle du pigeon et de la baguette ?", "Il prenait le train, ce pigeon.", "Je sais. Je sais."],
      ["Tu as vu le dev descendre ?", "Jamais.", "Il mange quoi, là-haut ?", "Des cookies. Je les lui monte.", "Tu montes l'escalier pour lui ?", "Il paie en Kafpoints.", "Et moi, je paie en quoi ?", "En histoires. Trop d'histoires."],
      ["Je pourrais travailler ici.", "Tu travailles ici. Tu ne pars jamais.", "Je veux dire derrière le comptoir.", "Tu sais faire un cappuccino ?", "Je sais en boire un.", "C'est la moitié du métier.", "Et l'autre moitié ?", "Ne pas boire ceux des clients."],
      ["La machine siffle bizarre.", "Elle siffle comme d'habitude.", "Non. Elle siffle en fa.", "Tu as l'oreille, maintenant ?", "Le poète m'a appris.", "Il t'a appris quoi d'autre ?", "Rien. Il n'écoute que lui.", "Ça, c'est vrai."],
      ["Un thé, pour changer ?", "Toi ? Un thé ?", "Je suis capable de changer.", "Depuis quand ?", "Depuis maintenant.", "Menthe ou cannelle ?", "…Un kafé, en fait.", "Je le savais."],
      ["Tu fermes à quelle heure ?", "On ne ferme pas.", "Jamais ?", "Jamais. Le Kafmonde ne dort pas.", "Et toi, tu dors quand ?", "Quand tu rentres chez toi.", "Donc jamais.", "Voilà."],
      ["Les Kafpoints, ça se mange ?", "Non.", "Dommage. J'en ai plein.", "Échange-les contre un croissant.", "Un croissant pour combien ?", "Deux.", "J'en ai deux cents.", "Ça fait cent croissants. Assieds-toi."],
      ["Quelqu'un a laissé un parapluie.", "C'est le tien.", "Le mien est noir.", "Celui-là aussi.", "Le mien a un trou.", "Regarde.", "…Il a un trou.", "Bon retour à la maison, parapluie."],
    ],
  }, {
    bench: [
      ["Je peux ?", "La banquette est à tout le monde. Même à Noël.", "Pas le tabouret. Le tabouret, c'est à moi.", "Je sais. Il a un bonnet, maintenant.", "Tu lis quoi, ce soir ?", "Un conte de Noël. Sur toi.", "Sur moi ? Il finit comment ?", "« Il est encore là, sous le gui. »", "Pas mal. C'est vrai."],
      ["Tu as vu le chat ?", "Moka dort sous le sapin depuis trois jours.", "Il garde les cadeaux.", "Il garde surtout les rubans.", "Il les mange ?", "Il les mange et il les rend.", "Joyeux Noël, Moka.", "Il t'entend pas. Il ronfle en guirlande."],
      ["Il neige sur les Toits.", "Il pleut toujours sur les Toits.", "Non. Regarde. Il neige.", "C'est la première fois.", "C'est Noël. Tout arrive, à Noël.", "Tu devrais écrire, toi.", "Écrire quoi ? Qu'il neige ?", "C'est ce que je fais. Et on m'applaudit."],
      ["Tu as écrit ta lettre au Père Noël ?", "Une ligne. « Un tabouret neuf. »", "Tu en as déjà un.", "Il est vieux.", "Il est à toi depuis l'ouverture.", "Justement. Il mérite la retraite.", "Et toi ?", "J'ai demandé une rime en -kaf."],
      ["Ta rime en -oël, tu l'as trouvée ?", "Toujours pas.", "Ciel.", "Ça ne rime pas.", "Miel.", "Ça rime à moitié.", "Noël.", "…C'est le même mot.", "C'est le plus beau."],
      ["Ils ont changé la musique.", "C'est un disque de Noël.", "Avant, c'était mieux.", "Avant quoi ?", "Avant Noël.", "Tu dis ça chaque année.", "Parce que c'est vrai chaque année.", "Même du chocolat de Noël ?", "Non. Le chocolat de Noël, c'est mieux maintenant."],
      ["Tu fais quoi, pour le réveillon ?", "Je viens ici.", "Comme tous les soirs.", "Mais avec un bonnet.", "Ça change tout.", "Et un vin chaud.", "Là, ça change vraiment tout.", "Je sais. Je réserve le tabouret."],
      ["J'ai vu un pigeon porter une guirlande.", "Entière ?", "Entière. Il clignotait.", "Il allait où ?", "Vers la Gare.", "Il rentrait pour Noël.", "Un pigeon ne rentre pas pour Noël.", "Ce pigeon-là, si."],
      ["Tu as goûté le vin chaud ?", "Trop de cannelle.", "Il n'y a jamais trop de cannelle.", "Il y a toujours trop de cannelle.", "On ne sera jamais d'accord.", "C'est pour ça qu'on réveillonne ensemble.", "…C'est beau, ce que tu dis.", "Je sais. Je le garde pour ce soir."],
      ["Il y a du monde, ce soir.", "Trois personnes, un chat et un sapin.", "Tu comptes le sapin ?", "Toujours, le sapin. À Noël.", "Et le dev, là-haut ?", "Le dev ne compte pas. Il code la neige.", "Il descendra pour le réveillon ?", "Il descendra quand ça compilera."],
      ["Tu crois que le Père Noël passe par ici ?", "Il n'y a pas de cheminée.", "Il y a la machine à café.", "Elle siffle. Il aurait peur.", "Alors il passe par la porte.", "Comme tout le monde.", "Je lui garde un croissant.", "Il préfère les cookies. Tout le monde sait ça."],
      ["Tu te souviens du premier Noël ici ?", "Il n'y avait qu'une guirlande.", "Et c'était la mienne.", "Tu l'as gardée ?", "Elle est autour du tabouret.", "Elle clignote encore ?", "Une ampoule sur deux.", "Je mettrai ça dans un poème.", "Mets-y le tabouret. Il le mérite."],
    ],
    mezz: [
      ["Je peux m'asseoir ? J'ai codé la neige toute la nuit.", "Il y a une prise derrière le canapé.", "Tu me sauves le réveillon.", "Je te sauve la soirée. C'est différent.", "Qu'est-ce que tu lis ?", "Un article sur toi.", "Sur moi ?", "« Il neige dans le Kafmonde. Même à l'intérieur. »", "…Je vais remonter corriger."],
      ["Tu sais ce qu'est un bug de Noël ?", "Une petite bête en bonnet.", "Une petite bête dans le sapin.", "Tu as essayé de la décorer ?", "J'ai essayé de la tuer.", "Et alors ?", "Elle clignote, maintenant.", "Comme dans le journal. Rubrique jardin d'hiver."],
      ["Tu lis le même journal depuis ce matin ?", "C'est le numéro de Noël.", "Il fait combien de pages ?", "Douze. Avec les jouets.", "Tu lis les jouets ?", "Je les entoure.", "Pour qui ?", "Pour moi. Il ne faut pas attendre le Père Noël."],
      ["Tu as entendu le poète, hier ?", "Le poème sur le sapin tout seul ?", "Oui. J'ai failli pleurer.", "Moi aussi. De rire.", "C'était triste, pourtant.", "Un sapin tout seul, c'est triste et drôle.", "Comme un bug à Noël.", "Je ne sais pas ce que c'est. Mais oui."],
      ["Tu crois que je devrais dormir ?", "C'est le réveillon, ce soir.", "Mon écran dit 14 h.", "Il fait nuit et il neige.", "Mon écran a tort, alors.", "Ou c'est Noël qui se trompe.", "Je vais signaler le bug au Père Noël."],
      ["Qu'est-ce qu'il y a page trois ?", "Un concours de bonnets de grenouilles.", "Elles chantent des chants de Noël ?", "Non. Elles ouvrent la bouche et rien ne sort.", "C'est un concours de quoi, alors ?", "De bonnets.", "Qui a gagné ?", "Toutes. Elles ont toutes le même."],
      ["Tu as entendu la platine ?", "Elle passe Vive le vent en swing.", "C'est moi qui l'ai arrangé.", "Ça swingue trop.", "Il n'y a jamais trop de swing à Noël.", "Il y a trop de grelots.", "Les grelots, c'est le traîneau.", "Écris ça dans le journal. Personne ne te croira."],
      ["On me demande de la neige partout.", "Ici ? Il fait chaud.", "Dans le Kafmonde.", "Mets de la neige dans le Kafmonde.", "C'est fait.", "Et sur le menu ?", "…Je note l'idée.", "Je veux être crédité. Page trois."],
    ],
    bar: [
      ["Comme d'habitude.", "Avec de la cannelle ? C'est Noël.", "Avec de la cannelle.", "Et un sucre d'orge ?", "Ne pousse pas.", "C'est offert.", "…Alors je pousse."],
      ["Il est bon, ce chocolat de Noël.", "Merci.", "Meilleur que l'an dernier.", "C'est le premier.", "Alors c'est le meilleur de tous les temps.", "Ça, je n'en suis pas sûre.", "Moi si. Il a un sucre d'orge."],
      ["Tu as changé la déco ?", "Il y a un sapin.", "Ah.", "Et des guirlandes.", "Ah, oui.", "Et de la neige sur les vitres.", "…Il y a quelque chose de changé, quoi.", "Joyeux Noël, toi."],
      ["Le vin chaud, il réchauffe vraiment ?", "Toujours.", "Même les pieds ?", "Surtout les oreilles.", "Mets-m'en un de côté.", "Il n'y a pas de côté, ici.", "Alors devant moi.", "Ça, je peux."],
      ["Tu fermes pour Noël ?", "On ne ferme jamais.", "Même le 25 ?", "Surtout le 25. Les gens viennent après les cadeaux.", "Et toi, tu ouvres tes cadeaux quand ?", "Quand tu rentres chez toi.", "Donc jamais.", "Voilà."],
      ["Je t'ai apporté un cadeau.", "C'est un parapluie.", "Un parapluie neuf. Sans trou.", "Il est à toi, celui-là.", "Je te l'offre.", "Tu m'offres ton parapluie ?", "Je m'en rachète un. Avec un trou.", "Joyeux Noël. Je crois."],
      ["Les Kafpoints, ça s'offre ?", "Non. Ça se dépense.", "Dommage. J'en ai plein.", "Offre un chocolat de Noël.", "À qui ?", "À moi.", "Tu en veux combien ?", "Un seul. Et un vin chaud. C'est Noël."],
      ["Quelqu'un a laissé un bonnet.", "C'est le tien.", "Le mien est rouge.", "Celui-là aussi.", "Le mien a un pompon.", "Regarde.", "…Il a un pompon.", "Bon retour à la maison, bonnet."],
    ],
  });
  // Un ordre de passage fixé pour chaque tour du jeu de cartes (le même pour tous), sans répétition dans un tour.
  function deal(list, n) {
    const round = Math.floor(n / list.length);
    const order = list.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = hash(`${round}-${i}`) % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return list[order[n % list.length]];
  }
  // La scène du créneau : son genre, ses répliques, depuis quand elle dure.
  function sceneAt(t) {
    const slot = Math.floor(t / SLOT);
    const lap = Math.floor(slot / 3);
    const kind = slot % 3 === 0 ? "bench" : (slot % 3 === 1) === (lap % 2 === 0) ? "bar" : "mezz";
    // La nuit, pas de scène si l'un des deux dort, est parti ou va et vient par la porte.
    const start = slot * SLOT;
    const regular = !dort(REGULAR, start);
    const off = kind === "bench" ? !regular || nightOf(POET, start) !== "here"
      : kind === "bar" ? !regular || dort(BARISTA, start) : nightOf(READER, start) !== "here";
    return { kind, slot, off, lines: deal(TALKS[kind], lap), local: t - slot * SLOT };
  }
  // Une réplique toutes les 3,8 s, après l'arrivée ; puis chacun retourne à sa place.
  const TALK = { start: { bench: 8, mezz: 4.5, bar: 3 }, gap: 3.8, back: 52 };
  const speakers = { bench: ["regular", "poet"], mezz: ["dev", "reader"], bar: ["regular", "barista"] };
  // L'habitué : son tabouret → le carrelage → la banquette, à côté du poète (et retour).
  const REG_STOOL = [1140, 657];
  const REG_PATH = [[REG_STOOL[0], REG_STOOL[1], 0.6, true], [1150, FLOOR_Y, 5.2, false], [420, FLOOR_Y, 0.6, true], [410, 650]];
  const REG_BACK = [...REG_PATH].reverse().map(([x, y], i, list) => [x, y, ...(list[i + 1] ? REG_PATH[list.length - 2 - i].slice(2) : [])]);
  const REG_TRIP = REG_PATH.slice(0, -1).reduce((sum, point) => sum + point[2], 0);
  // Le développeur : son portable → le canapé, à côté du lecteur (et retour).
  const DEV_HOME = [1196, MEZZ.y];
  const DEV_PATH = [[DEV_HOME[0], DEV_HOME[1], 1.9, false], [1462, MEZZ.y, 0.5, true], [1480, 271]];
  const DEV_BACK = [...DEV_PATH].reverse().map(([x, y], i, list) => [x, y, ...(list[i + 1] ? DEV_PATH[list.length - 2 - i].slice(2) : [])]);
  const DEV_TRIP = DEV_PATH.slice(0, -1).reduce((sum, point) => sum + point[2], 0);
  function travel(path, back, trip, local, home) {
    if (local < trip) return { state: "walk", ...along(path, local) };
    if (local < TALK.back) { const [x, y] = path[path.length - 1]; return { state: "away", x, y, moving: false, air: false }; }
    if (local < TALK.back + trip) return { state: "walk", ...along(back, local - TALK.back) };
    return { state: "home", x: home[0], y: home[1], moving: false, air: false };
  }
  // Où sont l'habitué et le développeur à l'instant t.
  function regularAt(scene) {
    if (scene.kind !== "bench" || scene.off) return { state: "home", x: REG_STOOL[0], y: REG_STOOL[1], d: -1 };
    const at = travel(REG_PATH, REG_BACK, REG_TRIP, scene.local, REG_STOOL);
    return { ...at, d: at.state === "away" ? 1 : at.state === "home" ? -1 : at.d };
  }
  function devAt(scene) {
    if (scene.kind !== "mezz" || scene.off) return { state: "home", x: DEV_HOME[0], y: DEV_HOME[1], d: 1 };
    const at = travel(DEV_PATH, DEV_BACK, DEV_TRIP, scene.local, DEV_HOME);
    return { ...at, d: at.state === "away" ? -1 : at.state === "home" ? 1 : at.d };
  }
  // La réplique du moment (index), ou -1.
  function lineAt(scene) {
    if (scene.off) return -1;
    const k = Math.floor((scene.local - TALK.start[scene.kind]) / TALK.gap);
    return k >= 0 && k < scene.lines.length && TALK.start[scene.kind] + k * TALK.gap < TALK.back - 2 ? k : -1;
  }
  // Le lecteur se lève de temps en temps (hors conversation sur le canapé) : il longe la rambarde en lisant,
  // s'arrête au-dessus de la salle, puis retourne s'asseoir.
  const READ_PATH = [[1428, 271, 0.5, true], [1404, MEZZ.y, 3.4, false], [1300, MEZZ.y]];
  const READ_BACK = [...READ_PATH].reverse().map(([x, y], i, list) => [x, y, ...(list[i + 1] ? READ_PATH[list.length - 2 - i].slice(2) : [])]);
  const READ_TRIP = READ_PATH.slice(0, -1).reduce((sum, point) => sum + point[2], 0);
  // La nuit, il descend l'escalier et sort par la porte (le matin, l'inverse).
  const READ_OUT = [[1428, 271, 0.5, true], [1446, MEZZ.y, 0.5, false], [1514, MEZZ.y, 1.8, false], [LANDING.x, LANDING.y, 2.4, false], [STAIR_FOOT, FLOOR_Y, 9.4, false], [DOOR.x + 12, FLOOR_Y]];
  function readerAt(scene) {
    const night = nightOf(READER, scene.slot * SLOT);
    if (night === "gone") return { state: "gone", x: 1428, y: 271, d: 1 };
    if (night !== "here") return doorway(READ_OUT, night, scene.local) || { state: "home", x: 1428, y: 271, d: 1 };
    const local = scene.local - 12;
    if (scene.kind === "mezz" || local < 0) return { state: "home", x: 1428, y: 271, d: 1 };
    if (local < READ_TRIP) return { state: "walk", ...along(READ_PATH, local) };
    if (local < 40) return { state: "away", x: 1300, y: MEZZ.y, d: Math.floor(local / 9) % 2 ? 1 : -1 };
    if (local < 40 + READ_TRIP) return { state: "walk", ...along(READ_BACK, local - 40) };
    return { state: "home", x: 1428, y: 271, d: 1 };
  }
  let scene = sceneAt(0);
  let rd = readerAt(scene);
  let reg = regularAt(scene);
  let dev = devAt(scene);
  let lastLine = "";

  // Les passants, derrière la vitrine : un toutes les 13 s, parfois un chat. La nuit, la rue se vide (les chats
  // restent : ils ne dorment pas, eux).
  const PASSERS = [
    npc("passant-0", "", { c: 0, e: 0, h: 2, p: persoOf(0) }),
    npc("passant-1", "", { c: 1, e: 1, h: 9, p: persoOf(2) }),
    npc("passant-2", "", { c: 4, e: 2, h: 0, p: persoOf(4) }),
    npc("passant-3", "", { c: 7, e: 0, h: 12, p: persoOf(5) }),
    npc("passant-4", "", { c: 11, e: 1, h: 3, p: persoOf(6) }),
  ];
  const STREET = { y: 557, x1: 150, x2: 336, slot: 13, s: 0.36 };

  // ---------- Ce qui se passe (heure commune, ou gestes vus chez tout le monde) ----------

  const fx = { steam: -9, cups: -9, jar: -9, till: -9, marquee: -9, speaker: -9, bug: -9, pastry: -9 };
  const lampKick = LAMPS.map(() => ({ at: -9, amp: 0, dir: 1 }));
  // Sur scène : qui tient le micro (un joueur), depuis quand, et ses bulles déjà vues.
  let stage = null;
  let lastShow = "";
  // Le disque : ils s'enchaînent tout seuls, l'un après l'autre, ou l'on passe au suivant avec ↓ devant la platine.
  const RECORDS = [
    { name: "JAZZ DU KAFÉ", bpm: 96 },
    { name: "BOSSA KAFKALINO", bpm: 120 },
    { name: "LO-FI POUR RÊVER", bpm: 74 },
    { name: null, bpm: 0 },
    { name: "BOSSA DU MATIN", bpm: 112 },
    { name: "LO-FI SOUS LA PLUIE", bpm: 68 },
    { name: "RÊVERIE", bpm: 60 },
    { name: "NUIT BLEUE", bpm: 62 },
    // Les disques de Noël (sound.js) : ils ne passent qu'à Noël.
    { name: "JINGLE SWING", bpm: 150 },
    { name: "DOUCE NUIT LO-FI", bpm: 70 },
    { name: "FA LA LA BOSSA", bpm: 116 },
    { name: "VALSE DU RÉVEILLON", bpm: 132 },
    { name: "ADESTE SWING", bpm: 132 },
    { name: "JOY TO THE WORLD STRIDE", bpm: 120 },
    { name: "MON BEAU SAPIN LO-FI", bpm: 72 },
    { name: "GOD REST BOSSA", bpm: 118 },
    { name: "CLOCHETTES 8-BIT", bpm: 150 },
    { name: "LE PREMIER NOËL", bpm: 92 },
    { name: "LES ANGES EN SWING", bpm: 126 },
    { name: "WENCESLAS REGGAE", bpm: 96 },
    { name: "BERCEUSE DU CHALET LO-FI", bpm: 74 },
    { name: "POLKA DES MOUFLES STRIDE", bpm: 132 },
    { name: "CHOCOLAT CHAUD BOSSA", bpm: 100 },
    { name: "VALSE AU COIN DU FEU", bpm: 120 },
    { name: "VIVE LE VENT 8-BIT", bpm: 168 },
    { name: "CE N'EST QU'UN AU REVOIR", bpm: 68 },
    { name: "DOUCE NUIT BOÎTE À MUSIQUE", bpm: 84 },
    { name: "FA LA LA STRIDE", bpm: 124 },
    { name: "ROCKIN' AROUND (LO-FI)", bpm: 115 },
  ];
  // L'ordre de passage, rangé par thème : les disques de toujours (le jazz, la bossa, le lo-fi), puis, à Noël, ceux de
  // Noël, eux aussi par genre (jazz et swing, bossa, lo-fi, piano stride, boîte à musique, 8-bit, reggae).
  const BASE_DISCS = [0, 7, 1, 4, 2, 5, 6];
  const NOEL_DISCS = [8, 11, 12, 18, 23, 10, 15, 22, 9, 14, 20, 25, 28, 13, 21, 27, 17, 26, 16, 24, 19];
  const PLAYLIST = BASE_DISCS;
  const NOEL_PLAYLIST = [...BASE_DISCS, ...NOEL_DISCS];
  // Les disques s'enchaînent, l'un après l'autre, chacun le temps d'un morceau (sound.js, discLength : environ deux
  // minutes et demie, ou la durée du vrai morceau). La liste part du disque start.n, posé à l'heure start.at (secondes de
  // l'horloge commune) : ↓ devant la platine pose le disque suivant, pour tout le Kafé (« disque », gardé par le serveur
  // pour qui arrive). Sans rien de posé, la liste tourne depuis l'origine de l'horloge : tout le monde au même endroit.
  let start = { n: BASE_DISCS[0], at: 0 };
  let record = -1;
  let recordFrom = 0;
  const discLength = (n) => window.WorldSound?.discLength?.(n) || 150;
  // Le disque qui tourne à l'instant t, sa place dans la liste (i), et depuis quand (since). Tout est compté depuis
  // start, en ajoutant des durées fixes : le même résultat chez tout le monde, au millième près.
  function recordNow(t) {
    const list = window.WorldFete?.season?.() === "noel" ? NOEL_PLAYLIST : PLAYLIST;
    const first = Math.max(0, list.indexOf(start.n));
    const total = list.reduce((sum, n) => sum + discLength(n), 0);
    const cycle = Math.floor((t - start.at) / total);
    let since = start.at + cycle * total;
    for (let k = 0; k < list.length; k += 1) {
      const i = (first + k) % list.length;
      const length = discLength(list[i]);
      if (t < since + length || k === list.length - 1) return { n: list[i], i, since, list };
      since += length;
    }
    return { n: list[first], i: first, since, list };
  }
  // Le disque, tout de suite (en arrivant, à l'accueil du lieu) : la platine part sur le bon, sans annonce.
  function putRecordNow(t) {
    ({ n: record, since: recordFrom } = recordNow(t));
    window.WorldSound?.setRecord?.(record, recordFrom);
  }
  // La fête de minuit : { at } = son départ, en secondes sur l'horloge commune. PARTY.len : la durée du morceau
  // (la même que dans sound.js, KAFE_PARTY).
  // bpm, first : le tempo du morceau et son premier temps (mesurés sur le fichier : 90 à la noire, 0,354 s).
  const PARTY = { len: 172, bpm: 90, first: 0.354, until: 5 / 60 };
  // Le morceau, analysé sur le fichier (énergie par mesure, graves et aigus, empreinte harmonique ; une mesure = 4 temps =
  // 2,667 s) : intro jusqu'à 11 s, couplet, refrain 1 de 32,35 à 53,69 s, couplet 2, refrain 2 de 80,35 à 101,69 s, break
  // (la basse s'arrête net à 117,69 s), le refrain revient de 139,02 à 160,35 s, puis la fin : les bras se lèvent à
  // 165,69 s (avant-dernière mesure), dernier coup à 170,0 s, fin sèche à 170,4 s.
  // Aux refrains, la chenille ; au premier, la tournée de la maison ; des feux d'artifice derrière les vitres sur les
  // refrains (à chaque temps au dernier) et à la fin ; le final, une pluie de confettis géante et les applaudissements.
  const SONG = { choruses: [[32.35, 53.69], [80.35, 101.69], [139.02, 160.35]], round: 32.35, arms: 165.69, last: 170.0, end: 170.4 };
  const songBeat = (age) => ((age - PARTY.first) * PARTY.bpm) / 60;
  const chorusAt = (age) => SONG.choruses.find(([a, b]) => age >= a && age < b) || null;
  let party = null;
  // Les invités suivent leur propre fête (guests.at) : ils repartent après la musique, quand party est déjà fini.
  let guests = null;
  // La fête pour laquelle j'ai déjà demandé ma tournée, et celle dont le final est passé.
  let roundFor = null;
  let finalFor = null;
  const partying = (t) => Boolean(party) && t - party.at < PARTY.len;
  function startParty(at, t) {
    if (!Number.isFinite(at) || t - at >= PARTY.len || party?.at === at) return;
    const fresh = t - at < 3;
    party = { at };
    guests = { at };
    lineup(at);
    window.WorldSound?.setKafeParty?.(at * 1000);
    if (fresh) {
      say("disque", 1390, 140, "♪ C'EST LA FÊTE !", t, { big: true, dur: 3.4, color: "#ffd23e" });
      puff("confetti", 1390, 200, t, { n: 30, spread: 160, vy: -90, life: 2.6, r: 3 });
    }
  }
  const seenDrinks = new Map();
  const talked = new Map();
  const present = new Set();
  let firstFrame = true;
  let bell = { at: -9 };

  // ---------- L'heure et le dehors ----------

  const night = () => A.night();
  // L'éclairage de nuit (la carte de lumière) n'arrive qu'au cœur de la nuit, quand les gens vont dormir.
  const deep = () => window.WorldSky?.deepNight?.() ?? 0;
  const warmth = () => window.WorldSky?.state().warm || 0;
  // L'heure du ciel (elle suit ?heure= quand on la force), sinon celle de l'appareil.
  const hourNow = () => {
    const hour = window.WorldSky?.state().hour;
    if (Number.isFinite(hour)) return hour;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  };
  const clockText = () => {
    const minutes = Math.floor(hourNow() * 60) % 1440;
    return [String(Math.floor(minutes / 60)).padStart(2, "0"), String(minutes % 60).padStart(2, "0")];
  };
  // La boisson et la pâtisserie du jour : le nom de l'enseigne, celui de l'ardoise, le prix.
  const DRINK_OF_DAY = [["CAPPUCCINO PISTACHE", "Cappu pistache", 6], ["MACCHIATO CARAMEL", "Macchiato caramel", 6], ["CHOCOLAT CHAUD", "Chocolat chaud", 5],
    ["CAPPUCCINO NOISETTE", "Cappu noisette", 6], ["THÉ À LA CANNELLE", "Thé cannelle", 4], ["CAPPUCCINO VANILLE", "Cappu vanille", 6]];
  const CAKE_OF_DAY = [["FONDANT AU CHOCOLAT", "Fondant", 4], ["CROISSANT TOUT CHAUD", "Croissant", 2], ["PART DE FRAISIER", "Fraisier", 4],
    ["MUFFIN MYRTILLE", "Muffin", 3], ["COOKIE MOELLEUX", "Cookie", 2]];
  const dayIndex = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

  // ---------- Les invités de la fête de minuit ----------
  // Douze personnages qui entrent par la porte, l'un après l'autre, marchent jusqu'à leur place (un saut pour monter
  // sur le comptoir, un tabouret ou la scène), dansent tout le morceau avec des têtes joyeuses, puis repartent par la
  // porte. Tout se déduit du départ de la fête (horloge commune) : chacun voit les mêmes invités au même endroit.
  // [x, y, monté ?] : leur place, en coordonnées de l'illustration.
  // Les places possibles (plus que d'invités) : [x, y, monté ?] en coordonnées de l'illustration ; « haut » : la mezzanine.
  // À chaque fête, un tirage (sur son heure de départ, donc le même chez tous) choisit qui vient (GUEST_COUNT parmi
  // GUEST_POOL), dans quel ordre il entre et où il se met : jamais deux fêtes pareilles. Au moins MIN_FLOOR sur la piste,
  // pour la chenille.
  const GUEST_SPOTS = [
    [972, 657, true], [640, 616, true], [760, 616, true], [860, 616, true], [1430, 655, true], [1330, 655, true], [408, 676, true],
    [250, 806], [330, 806], [420, 806], [510, 806], [600, 806], [690, 806], [780, 806], [870, 806], [960, 806], [1060, 806], [1150, 806], [1250, 806],
    [1110, MEZZ.y, "haut"], [1380, MEZZ.y, "haut"], [1495, MEZZ.y, "haut"],
  ];
  const GUEST_COUNT = 15;
  const MIN_FLOOR = 6;
  const GUEST_NAMES = ["Kafbiz", "Lulu", "Momo", "Zaza", "Titi", "Nono", "Gégé", "Fifi", "Bibou", "Loulou", "Kiki", "Doudou", "Pupuce", "Chouchou",
    "Biscotte", "Riri", "Coco", "Jojo", "Mimi", "Pépette", "Dédé", "Lolo", "Fanfan", "Bichette", "Tutu", "Zouzou", "Mamour", "Papou"];
  // Un tirage de 0 à 1, le même chez tous pour une même fête (seed) et un même numéro.
  const draw = (seed, n) => {
    let h = hash(`${seed}|${n}`);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x45d9f3b) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const shuffled = (list, seed, key) => list.map((v, i) => [draw(seed, `${key}${i}`), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  // Les personnages (refaits à chaque fête : un autre nom, une autre tête).
  const GUEST_PEOPLE = Array.from({ length: GUEST_COUNT }, (_, i) => npc(`invite-${i}`, "", { c: 0, e: 0, h: 0, p: 0 }));
  let GUESTS = [];
  let CONGA = [];
  // L'invité numéro i à la place [x, y, up] : son chemin depuis la porte, et ses heures d'entrée et de sortie.
  function guestOf(i, [x, y, up], seed) {
    const who = GUEST_PEOPLE[i];
    const pick = (k, n) => Math.floor(draw(seed, `${k}${i}`) * n);
    who.name = shuffled(GUEST_NAMES, seed, "nom")[i];
    // Toutes les couleurs et tous les chapeaux encore portés (ni retirés ni de saison) ; le reste (cheveux, yeux fun,
    // forme des yeux, cou, danse…), art.js le tire pour chaque invité.
    const hats = (Art?.HATS || []).map((hat, n) => (hat.gone || hat.season ? -1 : n)).filter((n) => n >= 0);
    who.look = { c: pick("c", Art?.COLORS?.length || 12), e: pick("e", 3), h: hats.length ? hats[pick("h", hats.length)] : 0, p: persoOf(pick("p", 40)) };
    who.drink = null;
    const from = [DOOR.x + 12, FLOOR_Y];
    const enter = 1 + i * 0.85;
    const exit = 0.6 + i * 0.6;
    if (up === "haut") {
      // Par la salle jusqu'au pied de l'escalier, l'escalier jusqu'au palier, la fin des marches, puis la mezzanine.
      const walk = (STAIR_FOOT - from[0]) / 240;
      const top = Math.abs(1514 - x) / 200 + 0.3;
      const path = [[from[0], from[1], walk, false], [STAIR_FOOT, FLOOR_Y, 1.6, false], [LANDING.x, LANDING.y, 1.3, false], [1514, MEZZ.y, top, false], [x, y]];
      return { who, x, y, path, back: reverse(path), trip: walk + 1.6 + 1.3 + top, enter, exit };
    }
    // À pied jusqu'au pied de sa place, puis un saut pour y monter.
    const foot = up ? x - 60 : x;
    const walk = Math.max(0.4, Math.abs(foot - from[0]) / 240);
    const path = up ? [[from[0], from[1], walk, false], [foot, FLOOR_Y, 0.6, true], [x, y]] : [[from[0], from[1], walk, false], [x, y]];
    return { who, x, y, path, back: reverse(path), trip: walk + (up ? 0.6 : 0), enter, exit, floor: !up };
  }
  // Le tirage d'une fête : les places (au moins MIN_FLOOR sur la piste), puis chacun la sienne.
  function lineup(seed) {
    const floor = shuffled(GUEST_SPOTS.filter(([, , up]) => !up), seed, "piste");
    const rest = shuffled([...floor.slice(MIN_FLOOR), ...GUEST_SPOTS.filter(([, , up]) => up)], seed, "places");
    const spots = shuffled([...floor.slice(0, MIN_FLOOR), ...rest.slice(0, GUEST_COUNT - MIN_FLOOR)], seed, "ordre");
    GUESTS = spots.map((spot, i) => guestOf(i, spot, seed));
    // La chenille : ceux de la piste, à la queue leu leu, dans l'ordre de leur place (de gauche à droite).
    CONGA = GUESTS.filter((g) => g.floor).sort((a, b) => a.x - b.x);
    CONGA.forEach((g, rank) => { g.rank = rank; });
  }
  const CONGA_ROW = { x1: 230, x2: 1250, speed: 135, gap: 0.6, ready: 3, release: 1.6 };
  // La tête de file va et vient sur toute la piste ; chacun suit, un peu plus tard (gap secondes, ~80 px derrière). Le
  // rang -1 est devant la tête, CONGA.length derrière le dernier (un joueur qui s'y accroche).
  function congaAt(rank, tau) {
    const span = CONGA_ROW.x2 - CONGA_ROW.x1;
    const p = (((tau + (CONGA.length - 1 - rank) * CONGA_ROW.gap) * CONGA_ROW.speed) % (2 * span) + 2 * span) % (2 * span);
    return p < span ? { x: CONGA_ROW.x1 + p, d: 1 } : { x: CONGA_ROW.x1 + 2 * span - p, d: -1 };
  }
  // Le refrain dont c'est la chenille, préparation (ready secondes avant) et dispersion (release après) comprises.
  const congaChorus = (age) => SONG.choruses.find(([a, b]) => age >= a - CONGA_ROW.ready && age < b + CONGA_ROW.release) || null;
  // Où est le rang rank de la chenille à l'âge age de la fête : en place ready secondes avant le refrain (on s'y met en
  // marchant), elle part pile au début du refrain, s'arrête à sa fin ; w : de 0 (à sa place) à 1 (dans la file).
  function congaPlace(rank, age, ch, fromX) {
    const [a, b] = ch;
    const tau = age - a;
    const w = clamp(Math.min((tau + CONGA_ROW.ready) / (CONGA_ROW.ready - 0.4), (b - a + CONGA_ROW.release - tau) / CONGA_ROW.release), 0, 1);
    const c = congaAt(rank, clamp(tau, 0, b - a));
    const going = tau >= 0 && tau <= b - a;
    const inBar = ((songBeat(age) % 4) + 4) % 4;
    const hop = going && inBar >= 3 ? Math.sin((inBar - 3) * Math.PI) * 16 * w : 0;
    const x = fromX + (c.x - fromX) * w;
    const ready = !going && w >= 1;
    return { x, hop, w, going, d: ready || w > 0.5 ? c.d : c.x >= fromX ? 1 : -1, moving: going || (w > 0 && w < 1) };
  }
  const GUEST_LEAVE = 1 + GUEST_COUNT * 0.6 + 7;
  const HAPPY = [0, 1, 2, 4, 8];
  // La fin du morceau : les bras en l'air (le geste « check », main levée bien haut) sur l'avant-dernière mesure, puis
  // tout le monde applaudit (« bravo ») quelques secondes.
  // La tournée de la maison : à partir du premier refrain, tout le monde ici a une bière en main jusqu'à la fin de la fête.
  // (Le verre trinque une fois en arrivant.) Hors de ce moment, on la leur reprend.
  function roundBeer(who, age, now) {
    const on = age >= SONG.round && age < PARTY.len;
    if (on && !who.drink?.round) {
      who.drink = { i: "pression", at: now, until: now + (PARTY.len - age) * 1000, ready: now + 500, round: true };
      who.tchin = now + 600;
    } else if (!on && who.drink?.round) who.drink = who === REGULAR ? regularCup : null;
  }
  function finale(who, age, now) {
    const G = window.WorldGestes?.LIST;
    if (!G) return;
    const id = age >= SONG.arms && age < SONG.end ? "five" : age >= SONG.end && age < SONG.end + 4 ? "clap" : null;
    const g = id ? G.findIndex((x) => x?.id === id) : -1;
    if (g >= 0) who.gesture = { g, to: "", at: now - 200, until: now + 400 };
  }
  const guestState = new Map();
  // Où en est un invité : dehors, en route, ou à sa place.
  function guestAt(g, age) {
    if (age < g.enter) return null;
    if (age < g.enter + g.trip) return { state: "in", ...along(g.path, age - g.enter) };
    const out = age - PARTY.len - g.exit;
    if (out < 0) {
      const spot = { state: "dance", x: g.x, y: g.y, d: Math.floor(age / 2.6 + g.enter) % 2 ? 1 : -1, moving: false, air: false };
      const ch = g.floor && congaChorus(age);
      if (!ch) return spot;
      // Au refrain : la chenille. Trois secondes avant, chacun va se mettre en file ; elle part pile au début du refrain
      // et se défait à sa fin ; sur le 4e temps de chaque mesure, tout le monde fait un petit saut (le « kick »).
      const c = congaPlace(g.rank, age, ch, g.x);
      if (c.w <= 0) return spot;
      return { state: "conga", x: c.x, y: g.y - c.hop, d: c.d, moving: c.moving, air: c.hop > 2 };
    }
    if (out < g.trip) return { state: "out", ...along(g.back, out) };
    return null;
  }
  // Un joueur peut s'accrocher à la chenille : collé à la tête ou au dernier, sur la piste, pendant le refrain. La carte
  // marche alors à sa place (map.keys) : il suit la file, devant la tête ou derrière le dernier, et fait le petit saut
  // avec les autres. ↑ ou Espace le décroche ; la fin du refrain aussi.
  let myConga = null;
  const CONGA_GRAB = 46;
  function congaKeys(body, k) {
    const KEY = window.WorldPhysics.KEY;
    const t = lastT;
    if (!guests || !CONGA.length) { myConga = null; return k; }
    const age = t - guests.at;
    const ch = congaChorus(age);
    const going = ch && age >= ch[0] && age < ch[1];
    if (myConga && (!going || myConga.party !== guests.at || k & (KEY.up | KEY.jump))) {
      myConga = null;
      return k & ~KEY.jump;
    }
    if (!myConga) {
      if (!going || body.ground !== FLOOR) return k;
      const x = body.x / K;
      const head = congaAt(0, age - ch[0]).x;
      const tail = congaAt(CONGA.length - 1, age - ch[0]).x;
      const joined = Math.abs(x - head) < CONGA_GRAB ? -1 : Math.abs(x - tail) < CONGA_GRAB ? CONGA.length : null;
      if (joined === null) return k;
      myConga = { rank: joined, party: guests.at };
      say(`chenille-${joined}`, x, FLOOR_Y - 150, joined < 0 ? "En tête de la chenille !" : "Accroché à la chenille !", t, { dur: 2, color: "#ffd98a" });
    }
    const c = congaAt(myConga.rank, age - ch[0]);
    const dx = P(c.x) - body.x;
    // Fluide comme les invités : on avance sans s'arrêter, dans le sens de la file, à son allure (CONGA_ROW.speed) ;
    // l'écart se rattrape en douceur (un peu plus vite ou plus lent), au lieu de marcher, s'arrêter et repartir.
    let keys;
    if (Math.abs(dx) > P(40)) { keys = dx > 0 ? KEY.right : KEY.left; congaPace(body, 1.35); }
    else { keys = c.d > 0 ? KEY.right : KEY.left; congaPace(body, clamp(1 + (dx * c.d) / P(60), 0.55, 1.45)); }
    // Le kick : un petit saut sur le 4e temps, de la hauteur de celui des invités.
    const inBar = ((songBeat(age) % 4) + 4) % 4;
    if (inBar >= KICK_AT && inBar < KICK_AT + 0.12) keys |= KEY.jump;
    return keys;
  }
  // L'allure de la chenille (k : rattrapage) et la hauteur de son petit saut, pour un joueur accroché.
  const PHYS = window.WorldPhysics;
  const KICK_V = Math.sqrt(2 * 2700 * P(16));   // physics.js : GRAVITY 2700 ; le saut des invités, 16 px de l'illustration
  const KICK_AT = 3.35;                           // le haut du saut tombe vers le milieu du 4e temps, comme le leur
  function congaPace(body, k = 1) {
    body.pace = (P(CONGA_ROW.speed) / (PHYS?.WALK || 250)) * k;
    body.jumpPace = KICK_V / (PHYS?.JUMP || 930);
  }
  // Les autres joueurs accrochés (leur carte les conduit chez eux) : ici, la même allure et le même petit saut, sinon
  // on les verrait marcher à leur pas normal et sauter haut, puis revenir en place à chaque rappel de position.
  function congaOthers(crowd, t) {
    if (!guests || !CONGA.length) return;
    const age = t - guests.at;
    const ch = congaChorus(age);
    if (!ch || age < ch[0] || age >= ch[1]) return;
    const spots = [congaAt(-1, age - ch[0]).x, congaAt(CONGA.length, age - ch[0]).x];
    for (const person of crowd) {
      if (person.isMe || !person.body.k) continue;
      const x = person.body.x / K;
      if (person.body.y < P(FLOOR_Y) - P(60) || !spots.some((sx) => Math.abs(sx - x) < 34)) continue;
      congaPace(person.body);
    }
  }

  // La part de lumière de la fête (la salle s'allume), de 0 à 1.
  const guestGlow = (t) => (guests ? clamp(Math.min((t - guests.at) / 2, (PARTY.len + GUEST_LEAVE - (t - guests.at)) / 3), 0, 1) : 0);
  function drawGuests(ctx, t, dt, now) {
    if (!guests) return;
    const age = t - guests.at;
    if (age > PARTY.len + GUEST_LEAVE) { guests = null; guestState.clear(); return; }
    // Du fond vers l'avant : ceux qui sont plus haut (comptoir, tabourets, scène) d'abord.
    const list = GUESTS.map((g) => [g, guestAt(g, age)]).filter(([, at]) => at).sort((a, b) => a[1].y - b[1].y);
    for (const [g, at] of list) {
      const was = guestState.get(g);
      guestState.set(g, at.state);
      // La clochette de la porte, pour qui entre ou sort (pas pour tous : un sur trois).
      if (was !== at.state && (at.state === "in" || at.state === "out") && GUESTS.indexOf(g) % 3 === 0 && !firstFrame) ring(t);
      const who = g.who;
      const dancing = at.state === "dance";
      pose(who, { moving: at.moving, d: at.d, speed: 160, dt });
      who.body.ground = at.air ? null : {};
      who.body.dance = dancing;
      who.anim.asleep = 0;
      // Toujours une tête joyeuse : sourire, fou rire, cœurs, clin d'œil, lunettes de star, à tour de rôle.
      const i = GUESTS.indexOf(g);
      who.emote = { e: HAPPY[(i + Math.floor(age / 3.2)) % HAPPY.length], at: now - ((age % 3.2) * 1000), until: now + 500 };
      if (at.state === "dance") finale(who, age, now);
      roundBeer(who, age, now);
      drawPerson(ctx, who, at.x, at.y, SCALE, now);
    }
    for (const [g] of GUESTS.map((g) => [g, null])) if (!list.some(([h]) => h === g)) guestState.delete(g);
  }

  // ---------- Les feux d'artifice, derrière les vitres ----------
  // Sur les refrains, une gerbe tous les deux temps (à chaque temps au dernier refrain), et sur toute la fin du morceau,
  // à chaque demi-temps, avec la plus grosse sur le dernier coup. Chaque gerbe : une fusée qui monte, puis des étincelles
  // qui s'ouvrent en rond, retombent et s'éteignent. Dessinées dans les vitres (la vitrine, la porte, l'œil-de-bœuf),
  // en lumière qui s'ajoute, sur l'horloge commune.
  const FIREWORK_RGB = ["255, 90, 150", "255, 214, 90", "120, 220, 255", "170, 255, 120", "210, 140, 255", "255, 150, 80"];
  const FW_PANES = [[180, 300, 290, 430, 1], [64, 132, 262, 330, 0.55], [1192, 1244, 162, 220, 0.4]];
  function fireworkSteps(age) {
    if (age >= SONG.arms - 2.67 && age < SONG.end + 1) return 0.5;
    const ch = chorusAt(age);
    if (!ch) return 0;
    return ch === SONG.choruses[2] ? 1 : 2;
  }
  function fireworks(ctx, t) {
    if (!guests) return;
    const age = t - guests.at;
    if (age < SONG.choruses[0][0] || age > SONG.end + 4) return;
    onImage(ctx, (c) => {
      c.save();
      c.beginPath();
      glass(c);
      DOOR_GLASS(c);
      archPath(c);
      c.clip();
      c.globalCompositeOperation = "lighter";
      // Les gerbes des 2,5 dernières secondes : on regarde les temps passés, et celles qui étaient lancées.
      const now = songBeat(age);
      for (let n = Math.floor((now - 4) * 2) / 2; n <= now; n += 0.5) {
        const at = PARTY.first + (n * 60) / PARTY.bpm;
        const step = fireworkSteps(at + 0.01);
        if (!step || Math.abs(n / step - Math.round(n / step)) > 0.01) continue;
        const life = age - at;
        if (life < 0 || life > 2.4) continue;
        const big = Math.abs(at - SONG.last) < 0.35;
        const h = hash(`fw-${n}`);
        const pane = FW_PANES[big ? 0 : h % 5 < 3 ? 0 : h % 5 === 3 ? 1 : 2];
        const x = pane[0] + ((h >>> 3) % 100) / 100 * (pane[1] - pane[0]);
        const y = pane[2] + ((h >>> 10) % 100) / 100 * (pane[3] - pane[2]);
        const rgb = FIREWORK_RGB[(h >>> 4) % FIREWORK_RGB.length];
        const size = (big ? 2.2 : 1) * pane[4];
        // La fusée : un trait qui monte pendant 0,35 s.
        if (life < 0.35) {
          const u = life / 0.35;
          c.strokeStyle = `rgba(255, 240, 200, ${0.9 * (1 - u * 0.4)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x, y + 70 * size * (1 - u) + 14);
          c.lineTo(x, y + 70 * size * (1 - u));
          c.stroke();
          continue;
        }
        const u = (life - 0.35) / 2.05;
        const r = 70 * size * (1 - (1 - Math.min(1, u * 1.6)) ** 3);
        const fade = Math.min(1, 1.6 * (1 - u) ** 1.2);
        // Le flash de l'éclatement, puis les étincelles.
        if (u < 0.12) {
          const glow = c.createRadialGradient(x, y, 0, x, y, 60 * size);
          glow.addColorStop(0, `rgba(${rgb}, ${0.8 * (1 - u / 0.12)})`);
          glow.addColorStop(1, `rgba(${rgb}, 0)`);
          c.fillStyle = glow;
          c.fillRect(x - 60 * size, y - 60 * size, 120 * size, 120 * size);
        }
        const sparks = big ? 28 : 18;
        for (let k = 0; k < sparks; k += 1) {
          const a = (k / sparks) * TAU + h * 0.001;
          const sx = x + Math.cos(a) * r;
          const sy = y + Math.sin(a) * r + 26 * size * u * u;
          c.fillStyle = `rgba(${k % 3 ? rgb : "255, 250, 230"}, ${fade})`;
          c.beginPath();
          c.arc(sx, sy, (big ? 4 : 3.2) * (1 - u * 0.5), 0, TAU);
          c.fill();
          // La traînée de chaque étincelle.
          c.strokeStyle = `rgba(${rgb}, ${0.7 * fade})`;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7 + 20 * size * u * u);
          c.stroke();
        }
      }
      c.restore();
    });
  }

  // ---------- Le final : la pluie de confettis géante ----------
  // Sur le dernier coup (SONG.last), un éclair blanc, puis des centaines de confettis et d'étoiles qui tombent de tout le
  // plafond, plus gros et plus serrés que pendant la fête, pendant 7 s.
  function finaleShow(ctx, t) {
    if (!guests) return;
    const age = t - guests.at - SONG.last;
    if (age < 0 || age > 7) return;
    const H = Maps.H;
    ctx.save();
    if (age < 0.5) {
      ctx.fillStyle = `rgba(255, 250, 235, ${0.55 * (1 - age / 0.5)})`;
      ctx.fillRect(0, 0, W, H);
    }
    const k = Math.min(1, (7 - age) / 1.5);
    for (let i = 0; i < 260; i += 1) {
      const u = frac(i * 0.6180339 + 0.3);
      const v = frac(i * 0.7548777 + 0.1);
      const y = -30 + age * (110 + v * 150) - u * 120;
      if (y < -30 || y > H + 20) continue;
      const x = frac(u * 5.31 + i * 0.211) * W + Math.sin(age * (1.4 + v) + i) * 26;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = k;
      if (i % 5 === 0) {
        const r = 5 + v * 6;
        ctx.fillStyle = "#fff3a0";
        ctx.strokeStyle = "rgba(255, 190, 60, .9)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let j = 0; j < 10; j += 1) {
          const a = age * 3 + j * Math.PI / 5 - Math.PI / 2;
          const rr = j % 2 ? r * 0.45 : r;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.rotate(age * (3 + v * 5) + i);
        ctx.scale(1, Math.cos(age * (5 + u * 4) + i));
        ctx.fillStyle = `rgb(${PARTY_RGB[i % PARTY_RGB.length]})`;
        ctx.fillRect(-5, -3, 10, 6);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- Dessin : la vitrine et la rue ----------

  const WINDOW = [[168, 262], [258, 262], [318, 316], [318, 490], [300, 490], [300, 562], [168, 562]];
  const glass = (c) => {
    c.beginPath();
    WINDOW.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  // Les autres vitres qui donnent dehors : la porte (en arc), son imposte, la fenêtre de gauche, l'œil-de-bœuf
  // de la mezzanine.
  const DOOR_GLASS = (c) => {
    c.moveTo(72, 608);
    c.lineTo(72, 450);
    c.arc(95, 450, 23, Math.PI, 0);
    c.lineTo(118, 608);
    c.closePath();
    c.rect(74, 635, 43, 82);
    c.rect(59, 255, 77, 124);
    c.rect(0, 186, 26, 314);
  };
  const ARCH = { x1: 1186, x2: 1249, top: 150, bottom: 240 };
  const archPath = (c) => {
    const r = (ARCH.x2 - ARCH.x1) / 2;
    c.moveTo(ARCH.x1, ARCH.bottom);
    c.lineTo(ARCH.x1, ARCH.top + r);
    c.arc(ARCH.x1 + r, ARCH.top + r, r, Math.PI, 0);
    c.lineTo(ARCH.x2, ARCH.bottom);
    c.closePath();
  };

  // Les fenêtres des façades d'en face (relevées sur l'illustration) : la vitre, ses croisillons.
  const FACADE_WINDOWS = [
    { x1: 85, y1: 487, x2: 103, y2: 510, pane: (c) => c.rect(85, 487, 18, 23), bars: [[94, 487, 94, 510], [85, 495, 103, 495]] },
    {
      x1: 182, y1: 482, x2: 205, y2: 526,
      pane: (c) => { c.moveTo(182, 526); c.lineTo(182, 493); c.arc(193.5, 493, 11.5, Math.PI, 0); c.lineTo(205, 526); c.closePath(); },
      bars: [[193.5, 482, 193.5, 526], [182, 506, 205, 506]],
    },
    { x1: 278, y1: 494, x2: 288, y2: 512, pane: (c) => c.rect(278, 494, 10, 18), bars: [[283, 494, 283, 512]] },
  ];
  // Le chat s'arrête dans la vitre, face à Moka. Le trajet et les deux regards
  // suivent la même horloge, même si on arrive en cours de scène.
  function streetCat(c, age, origin, d, speed, t) {
    const stop = d > 0 ? 221 : 251;
    const since = age - Math.abs(stop - origin) / speed;
    const pause = 2.25;
    const focus = ease((since + .35) / .48) * ease((pause + .36 - since) / .55);
    const step = since < 0 ? since : Math.max(0, since - pause);
    const x = stop + d * speed * step;
    if (x < STREET.x1 - 30 || x > STREET.x2 + 30) return;
    if (focus > 0 && !partying(t)) {
      moka.window = focus;
      moka.meeting = since;
    }
    const slowBlink = ease((since - 1.14) / .18) * ease((1.62 - since) / .23);
    c.save();
    c.translate(x, STREET.y);
    // Le chat qui vient de gauche se retourne vers la banquette.
    if (d > 0) c.scale(Math.max(.43, Math.abs(1 - 2 * focus)), 1);
    window.Faune.cat(c, 0, 0, {
      t, walk: step === 0 ? null : step * 12, size: .75, face: focus > .5 ? -1 : d,
      blink: slowBlink, look: [.5 + focus * .32, focus * .9],
    });
    c.restore();
  }

  // La rue derrière la vitrine : les passants, la nuit qui tombe, les fenêtres d'en face, le réverbère.
  function street(ctx, t, dt, now, dark) {
    const image = salle();
    const slot = Math.floor(t / STREET.slot);
    moka.window = 0;
    ctx.save();
    ctx.scale(K, K);
    glass(ctx);
    ctx.clip();
    ctx.scale(1 / K, 1 / K);
    for (const k of [slot - 1, slot]) {
      const age = t - k * STREET.slot - 1;
      const h = hash(`rue-${k}`);
      const d = h % 2 ? 1 : -1;
      const speed = 24 + (h >>> 3) % 14;
      if (age < 0) continue;
      const origin = d > 0 ? STREET.x1 - 20 : STREET.x2 + 20;
      if (h % 7 === 3) {
        onImage(ctx, (c) => streetCat(c, age, origin, d, speed, t));
        continue;
      }
      const x = origin + d * age * speed;
      if (x < STREET.x1 - 30 || x > STREET.x2 + 30) continue;
      if (window.WorldSky?.asleep(`rue-${k}`, k * STREET.slot)) continue;
      const person = PASSERS[(h >>> 5) % PASSERS.length];
      pose(person, { moving: true, d, speed: speed * 4, dt });
      drawPerson(ctx, person, x, STREET.y, STREET.s, now);
    }
    ctx.restore();
    onImage(ctx, (c) => {
      // Le soir : la vitre bleuit (orangée au coucher du soleil), les fenêtres d'en face et le réverbère s'allument.
      const warm = warmth();
      c.save();
      c.beginPath();
      glass(c);
      DOOR_GLASS(c);
      archPath(c);
      if (dark > 0.02) {
        c.fillStyle = `rgba(14, 18, 62, ${0.52 * dark})`;
        c.fill();
      }
      if (warm > 0.02) {
        c.fillStyle = `rgba(255, 128, 70, ${0.16 * warm})`;
        c.fill();
      }
      c.restore();
      if (dark > 0.05) {
        c.save();
        c.beginPath();
        glass(c);
        DOOR_GLASS(c);
        archPath(c);
        c.clip();
        c.globalCompositeOperation = "lighter";
        const flick = 0.94 + 0.06 * Math.sin(t * 3.1);
        // Les fenêtres d'en face s'allument dans leur vrai cadre : une pièce chaude derrière la vitre, les croisillons
        // par-dessus, et une lueur qui déborde à peine sur la façade.
        c.globalCompositeOperation = "source-over";
        FACADE_WINDOWS.forEach((w, i) => {
          if (i === 2 && Math.sin(t * 0.05) < -0.3) return;
          const a = dark * (i === 1 ? 0.95 : 0.85) * (0.96 + 0.04 * Math.sin(t * 1.3 + i * 2));
          c.save();
          c.beginPath();
          w.pane(c);
          c.clip();
          if (!w.fill) {
            w.fill = c.createLinearGradient(0, w.y1, 0, w.y2);
            w.fill.addColorStop(0, "rgb(255, 222, 150)");
            w.fill.addColorStop(1, "rgb(232, 140, 64)");
          }
          c.fillStyle = w.fill;
          c.globalAlpha = a;
          c.fillRect(w.x1, w.y1, w.x2 - w.x1, w.y2 - w.y1);
          c.globalAlpha = 1;
          c.strokeStyle = `rgba(70, 44, 64, ${0.9 * dark})`;
          c.lineWidth = 1.6;
          c.beginPath();
          w.bars.forEach(([x1, y1, x2, y2]) => { c.moveTo(x1, y1); c.lineTo(x2, y2); });
          c.stroke();
          c.restore();
          c.save();
          c.globalCompositeOperation = "lighter";
          shine(c, "255, 190, 110", (w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2, (w.x2 - w.x1) * 1.1, 0.22 * dark);
          c.restore();
        });
        c.globalCompositeOperation = "lighter";
        // Le réverbère : une petite flamme et un halo discret.
        shine(c, "255, 214, 120", 289, 429, 26, 0.38 * dark * flick);
        shine(c, "255, 238, 190", 289, 429, 9, 0.7 * dark * flick);
        shine(c, "255, 200, 110", 289, 556, 28, 0.2 * dark * flick, 0.25);
        // Un croissant de lune dans le carreau du haut de l'œil-de-bœuf.
        shine(c, "190, 210, 255", 1233, 174, 22, 0.5 * dark);
        c.globalAlpha = dark;
        c.fillStyle = "rgb(246, 244, 220)";
        c.beginPath();
        c.arc(1233, 174, 7, 0.7, 0.7 + Math.PI * 1.25);
        c.arc(1229, 171, 6.4, 0.7 + Math.PI * 1.25, 0.7, true);
        c.closePath();
        c.fill();
        c.globalAlpha = 1;
        // Deux étoiles dans l'œil-de-bœuf.
        c.fillStyle = `rgba(255, 250, 220, ${0.8 * dark * (0.6 + 0.4 * Math.sin(t * 2.3))})`;
        c.fillRect(1203, 170, 2, 2);
        c.fillRect(1230, 196, 2, 2);
        c.restore();
      }
      // La suspension de la vitrine est dedans : on la remet par-dessus la vitre (seulement l'abat-jour).
      if (image && (dark > 0.02 || warm > 0.02)) {
        c.save();
        c.beginPath();
        c.moveTo(185, 437);
        c.quadraticCurveTo(189, 398, 219, 396);
        c.quadraticCurveTo(249, 398, 253, 437);
        c.closePath();
        c.rect(211, 377, 16, 21);
        c.clip();
        patch(c, image, 184, 376, 72, 64);
        c.restore();
      }
    });
  }

  // ---------- Dessin : le ventilateur ----------

  const FAN = { cx: 1088, cy: 74, rx: 138, ry: 36, tilt: -0.11, x: 900, y: 0, w: 360, h: 130 };
  // Le moteur (et sa tige) : on le garde tel quel, les pales passent dessous.
  const inHub = (x, y) => ((x - 1088) / 33) ** 2 + ((y - 70) / 33) ** 2 <= 1 || (x >= 1077 && x <= 1099 && y <= 45);
  const hubPath = (c) => {
    c.beginPath();
    c.ellipse(1088, 70, 33, 33, 0, 0, TAU);
    c.rect(1077, 0, 22, 45);
  };
  // Le plafond sans les pales peintes : chaque ligne refaite d'un bord à l'autre (les poutres sont horizontales),
  // calculé une fois, au premier dessin. Les vraies pales tournent ensuite par-dessus.
  function fanPlate(image) {
    const s = pixels(image);
    return sprite("fan-plate", FAN.w, FAN.h, (g) => {
      const cw = Math.round(FAN.w * s);
      const ch = Math.round(FAN.h * s);
      const work = document.createElement("canvas");
      work.width = cw;
      work.height = ch;
      const w = work.getContext("2d", { willReadFrequently: true });
      w.drawImage(image, FAN.x * s, FAN.y * s, cw, ch, 0, 0, cw, ch);
      const data = w.getImageData(0, 0, cw, ch);
      const px = data.data;
      const at = (x, y) => (clamp(y, 0, ch - 1) * cw + clamp(x, 0, cw - 1)) * 4;
      const sample = (x, y) => [0, 1, 2].map((k) => (px[at(x, y - 1) + k] + px[at(x, y) + k] * 2 + px[at(x, y + 1) + k]) / 4);
      for (let yy = 0; yy < ch; yy += 1) {
        const y = FAN.y + yy / s;
        if (y < 22 || y > 120) continue;
        // À gauche, la petite suspension pend sous la ligne 72 ; à droite, la poutre en biais descend sous la ligne 56.
        const xl = Math.round(((y < 72 ? 925 : 956) - FAN.x) * s);
        const xr = Math.round(((y < 56 ? 1246 : 1210) - FAN.x) * s);
        const cl = sample(xl, yy);
        const cr = sample(xr, yy);
        for (let xx = xl + 1; xx < xr; xx += 1) {
          if (inHub(FAN.x + xx / s, y)) continue;
          const k = (xx - xl) / (xr - xl);
          const i = at(xx, yy);
          px[i] = cl[0] + (cr[0] - cl[0]) * k;
          px[i + 1] = cl[1] + (cr[1] - cl[1]) * k;
          px[i + 2] = cl[2] + (cr[2] - cl[2]) * k;
          px[i + 3] = 255;
        }
      }
      w.putImageData(data, 0, 0);
      g.drawImage(work, 0, 0, FAN.w, FAN.h);
      // Le cordon de la suspension d'en dessous, effacé avec les pales.
      g.strokeStyle = "#1d1222";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(1051 - FAN.x, 100 - FAN.y);
      g.lineTo(1051 - FAN.x, 124 - FAN.y);
      g.stroke();
    }, s);
  }
  function fan(c, t) {
    const image = salle();
    // À Noël, une guirlande passe derrière les pales : on ne saurait pas refaire le plafond dessous, il reste arrêté.
    if (!image || noel) return;
    c.drawImage(fanPlate(image), FAN.x, FAN.y, FAN.w, FAN.h);
    const spin = t * 3.4;
    c.save();
    c.translate(FAN.cx, FAN.cy);
    c.rotate(FAN.tilt);
    // Une pale : sa ligne du moyeu au bout suit le plan incliné (l'ellipse), sa largeur reste celle du dessin
    // (un peu plus épaisse que la vraie perspective, comme les pales peintes).
    const blade = (a, r, side) => {
      const half = (r < 0.5 ? 0.06 : 0.085) * side;
      return [Math.cos(a) * FAN.rx * r - Math.sin(a) * FAN.rx * half, Math.sin(a) * FAN.ry * r + Math.cos(a) * FAN.rx * half * 0.55];
    };
    c.lineJoin = "round";
    for (const [lag, alpha] of [[0.3, 0.16], [0.15, 0.32], [0, 0.95]]) {
      c.globalAlpha = alpha;
      for (let i = 0; i < 4; i += 1) {
        const a = spin - lag + i * Math.PI / 2;
        c.beginPath();
        c.moveTo(...blade(a, 0.22, -1));
        c.lineTo(...blade(a, 0.97, -1));
        c.quadraticCurveTo(...blade(a, 1.06, 0), ...blade(a, 0.97, 1));
        c.lineTo(...blade(a, 0.22, 1));
        c.closePath();
        c.fillStyle = lag ? "#a85a26" : Math.sin(a) > 0 ? "#c66e30" : "#b2602a";
        c.fill();
        if (!lag) {
          c.lineWidth = 3;
          c.strokeStyle = "#2a1424";
          c.stroke();
          c.beginPath();
          c.moveTo(...blade(a, 0.32, -0.6));
          c.lineTo(...blade(a, 0.92, -0.6));
          c.lineWidth = 2;
          c.strokeStyle = "rgba(255, 190, 120, .55)";
          c.stroke();
        }
      }
    }
    c.restore();
    // Le moteur et sa lampe par-dessus les pales.
    c.save();
    hubPath(c);
    c.clip();
    patch(c, image, 1054, 0, 68, 104);
    c.restore();
  }

  // ---------- Dessin : les suspensions, les lueurs ----------

  function lampAngle(i, t) {
    const kick = lampKick[i];
    const age = t - kick.at;
    // La lampe sous le ventilateur prend plus d'air que les autres.
    const breeze = (i === 2 ? 0.045 : 0.018) * Math.sin(t * (1.1 + i * 0.13) + i * 1.7);
    return breeze + (age >= 0 && age < 6 ? kick.amp * kick.dir * Math.exp(-age * 0.9) * Math.sin(age * 4.4) : 0);
  }
  // Le mur derrière chaque abat-jour (fait une fois) : chaque ligne passe en dégradé du mur à gauche au mur à
  // droite. Posé sous l'abat-jour qui se balance, l'abat-jour de l'illustration ne se voit plus en double à côté.
  const walls = new Map();
  function wallBehind(lamp, image) {
    if (walls.has(lamp)) return walls.get(lamp);
    const { cx, rx, knob, rim, ry } = lamp.shape;
    const s = pixels(image);
    const x1 = Math.floor(cx - rx - 6), x2 = Math.ceil(cx + rx + 6);
    const y1 = Math.floor(knob - 2), y2 = Math.ceil(rim + ry + 4);
    const w = Math.round((x2 - x1) * s), h = Math.round((y2 - y1) * s);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    g.drawImage(image, x1 * s, y1 * s, w, h, 0, 0, w, h);
    try {
      const data = g.getImageData(0, 0, w, h);
      const d = data.data;
      // La moyenne de quelques pixels du mur de chaque côté, pour ne pas prendre un trait de contour.
      const side = (row, from, to) => {
        const sum = [0, 0, 0];
        for (let x = from; x < to; x += 1) for (let k = 0; k < 3; k += 1) sum[k] += d[(row * w + x) * 4 + k];
        return sum.map((v) => v / (to - from));
      };
      const edge = Math.max(2, Math.round(3 * s));
      for (let row = 0; row < h; row += 1) {
        const left = side(row, 0, edge);
        const right = side(row, w - edge, w);
        for (let x = 0; x < w; x += 1) {
          const k = x / (w - 1);
          for (let c = 0; c < 3; c += 1) d[(row * w + x) * 4 + c] = left[c] + (right[c] - left[c]) * k;
          d[(row * w + x) * 4 + 3] = 255;
        }
      }
      g.putImageData(data, 0, 0);
    } catch {
      // Image d'une autre origine (ne devrait pas arriver) : on garde l'illustration telle quelle.
    }
    const wall = { canvas, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    walls.set(lamp, wall);
    return wall;
  }
  // L'abat-jour détouré au pixel près (fait une fois) : dans sa silhouette, tout ce qui n'est pas le mur orange ni une
  // feuille de plante, sans les trous (les reflets orangés du dôme restent : seul compte comme fond ce qui touche le
  // bord). La silhouette seule emportait une bande de mur, et le bord d'une plante, qui se balançaient avec lui.
  const cuts = new Map();
  function lampCut(lamp, image) {
    if (cuts.has(lamp)) return cuts.get(lamp);
    let cut = null;
    try {
      const { cx, rx, knob, rim, ry } = lamp.shape;
      const s = pixels(image);
      const x = Math.floor(cx - rx - 4), y = Math.floor(knob - 2);
      const w = Math.ceil(cx + rx + 4) - x, h = Math.ceil(rim + ry + 4) - y;
      const cw = Math.round(w * s), ch = Math.round(h * s);
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * s, y * s, cw, ch, 0, 0, cw, ch);
      const shapeCanvas = document.createElement("canvas");
      shapeCanvas.width = cw;
      shapeCanvas.height = ch;
      const sg = shapeCanvas.getContext("2d", { willReadFrequently: true });
      sg.scale(s, s);
      sg.translate(-x, -y);
      shadePath(sg, lamp.shape);
      sg.fill();
      const inside = sg.getImageData(0, 0, cw, ch).data;
      const data = g.getImageData(0, 0, cw, ch);
      const d = data.data;
      const n = cw * ch;
      const open = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) {
        const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
        const wall = r > 170 && gg > 85 && gg < 190 && b < 110 && r - gg > 40;
        const leaf = gg > r + 5;
        open[i] = inside[i * 4 + 3] < 128 || wall || leaf ? 1 : 0;
      }
      // Le fond : ce qui est « ouvert » et relié au bord du calque.
      const back = new Uint8Array(n);
      const stack = [];
      const push = (i) => { if (open[i] && !back[i]) { back[i] = 1; stack.push(i); } };
      for (let px = 0; px < cw; px += 1) { push(px); push((ch - 1) * cw + px); }
      for (let py = 0; py < ch; py += 1) { push(py * cw); push(py * cw + cw - 1); }
      while (stack.length) {
        const i = stack.pop();
        const px = i % cw, py = (i - px) / cw;
        if (px > 0) push(i - 1);
        if (px < cw - 1) push(i + 1);
        if (py > 0) push(i - cw);
        if (py < ch - 1) push(i + cw);
      }
      // Un bord adouci : un pixel de l'abat-jour au contact du fond passe à mi-transparence.
      for (let i = 0; i < n; i += 1) {
        if (back[i]) { d[i * 4 + 3] = 0; continue; }
        const px = i % cw;
        const edge = (px > 0 && back[i - 1]) || (px < cw - 1 && back[i + 1]) || (i >= cw && back[i - cw]) || (i + cw < n && back[i + cw]);
        if (edge) d[i * 4 + 3] = 150;
      }
      g.putImageData(data, 0, 0);
      cut = { canvas, x, y, w, h };
    } catch {
      cut = null;
    }
    cuts.set(lamp, cut);
    return cut;
  }
  // Le mur qui prend la place de l'abat-jour peint quand il bouge : seulement là où était l'abat-jour.
  const wallCuts = new Map();
  function wallUnder(lamp, image) {
    if (wallCuts.has(lamp)) return wallCuts.get(lamp);
    const cut = lampCut(lamp, image);
    const wall = wallBehind(lamp, image);
    let out = null;
    if (cut) {
      const canvas = document.createElement("canvas");
      canvas.width = cut.canvas.width;
      canvas.height = cut.canvas.height;
      const g = canvas.getContext("2d");
      const k = canvas.width / cut.w;
      g.drawImage(wall.canvas, (wall.x - cut.x) * k, (wall.y - cut.y) * k, wall.w * k, wall.h * k);
      g.globalCompositeOperation = "destination-in";
      g.drawImage(cut.canvas, 0, 0);
      out = { canvas, x: cut.x, y: cut.y, w: cut.w, h: cut.h };
    }
    wallCuts.set(lamp, out);
    return out;
  }
  // L'abat-jour seul, à son angle (coordonnées de l'illustration).
  function drawShade(c, image, lamp, angle) {
    const cut = lampCut(lamp, image);
    c.save();
    c.translate(lamp.x, lamp.top);
    c.rotate(angle);
    c.scale(1.03, 1.03);
    c.translate(-lamp.x, -lamp.top);
    if (cut) c.drawImage(cut.canvas, cut.x, cut.y, cut.w, cut.h);
    else {
      const [x, y, w, h] = lamp.shade;
      shadePath(c, lamp.shape);
      c.clip();
      patch(c, image, x, y, w, h);
    }
    c.restore();
  }
  function bulbOf(lamp, angle) {
    const [, y, , h] = lamp.shade;
    const bulbY = y + h - 10 - lamp.top;
    return [lamp.x - Math.sin(angle) * bulbY, lamp.top + Math.cos(angle) * bulbY];
  }
  const lampFlick = (i, t) => 0.94 + 0.06 * Math.sin(t * 7.3 + i * 2) * Math.sin(t * 2.1 + i);
  function lamps(c, t, dark) {
    const image = salle();
    if (!image) return;
    LAMPS.forEach((lamp, i) => {
      const angle = lampAngle(i, t);
      // Dès qu'elle bouge, on efface d'abord l'abat-jour peint dans l'illustration (le mur reprend sa place).
      if (Math.abs(angle) > 0.004) {
        const under = wallUnder(lamp, image);
        if (under) c.drawImage(under.canvas, under.x, under.y, under.w, under.h);
        else {
          const wall = wallBehind(lamp, image);
          c.save();
          shadePath(c, lamp.shape);
          c.clip();
          c.drawImage(wall.canvas, wall.x, wall.y, wall.w, wall.h);
          c.restore();
        }
      }
      drawShade(c, image, lamp, angle);
      // La lumière suit l'abat-jour : un halo sous l'ampoule et un cône très doux vers le sol.
      const [bx, by] = bulbOf(lamp, angle);
      const flick = lampFlick(i, t);
      c.save();
      c.globalCompositeOperation = "lighter";
      shine(c, "255, 206, 120", bx, by, 54, (0.32 + 0.22 * dark) * flick);
      beam(c, "255, 214, 140", bx, by, angle, 330, 220, (0.07 + 0.08 * dark) * flick);
      c.restore();
    });
  }
  // Devant les personnages : chaque abat-jour se repeint sur qui passe derrière lui (sur l'étagère, en sautant
  // à travers pour s'y poser). Qui est posé dessus a les pieds sur son haut : l'abat-jour, qui commence là, ne le
  // touche pas, et le fil reste derrière lui (il est dans l'illustration).
  function lampsFront(ctx, crowd, t, dark) {
    const image = salle();
    if (!image) return;
    LAMPS.forEach((lamp, i) => {
      const [x, y, w, h] = lamp.shade;
      const behind = crowd.some((p) => {
        const b = p.body;
        if (b.ground === LAMP_TOPS[i]) return false;
        const half = 26 * SCALE;
        const head = b.y - topOf(p) * SCALE;
        return b.x + half > P(x - 6) && b.x - half < P(x + w + 6) && b.y > P(lamp.top) + 1 && head < P(y + h + 6);
      });
      if (!behind) return;
      const angle = lampAngle(i, t);
      onImage(ctx, (c) => {
        drawShade(c, image, lamp, angle);
        const [bx, by] = bulbOf(lamp, angle);
        c.save();
        c.globalCompositeOperation = "lighter";
        shine(c, "255, 206, 120", bx, by, 54, (0.32 + 0.22 * dark) * lampFlick(i, t));
        c.restore();
      });
    });
  }
  // Les autres lampes : la suspension de la vitrine, le lampadaire de la mezzanine, les appliques, le projecteur.
  const GLOWS = [[220, 432, 46], [1590, 112, 70], [1103, 461, 34], [1187, 489, 34], [1523, 483, 36], [1313, 410, 30]];
  function glows(c, t, dark) {
    c.save();
    c.globalCompositeOperation = "lighter";
    GLOWS.forEach(([x, y, r], i) => shine(c, "255, 206, 120", x, y, r, (0.28 + 0.25 * dark) * (0.93 + 0.07 * Math.sin(t * 5.2 + i * 1.9))));
    // Des poussières qui flottent dans la lumière des suspensions.
    c.fillStyle = "rgba(255, 236, 190, .55)";
    for (let i = 0; i < 18; i += 1) {
      const lamp = LAMPS[i % 3];
      const fall = (t * (6 + (i % 4)) + i * 41) % 230;
      const x = lamp.x + Math.sin(t * 0.4 + i * 2.3) * (18 + fall * 0.22);
      const y = lamp.shade[1] + lamp.shade[3] + fall;
      c.globalAlpha = 0.5 * Math.sin((fall / 230) * Math.PI);
      c.fillRect(x, y, 2, 2);
    }
    c.restore();
  }

  // ---------- Dessin : l'enseigne lumineuse ----------

  // Les ampoules dans l'ordre du tour : le haut de gauche à droite, le côté droit, le bas, le côté gauche.
  const BULB_X = [617, 672, 727, 782, 837, 894, 950];
  const BULBS = [...BULB_X.map((x) => [x, 159]), [958, 205], ...[...BULB_X].reverse().map((x) => [x, 249]), [611, 205]];
  function marqueeText(text) {
    const [, , w, h] = MARQUEE.text;
    return wordSprite(`marquee-${text}`, w, h, (g) => {
      let size = 40;
      g.font = `700 ${size}px ${SIGN}`;
      while (size > 16 && g.measureText(text).width > w - 26) {
        size -= 2;
        g.font = `700 ${size}px ${SIGN}`;
      }
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(122, 29, 18, .18)";
      g.fillText(text, w / 2 + 1.5, h / 2 + 3.5);
      g.fillStyle = "#7a1d12";
      g.fillText(text, w / 2, h / 2 + 2);
    });
  }
  // Ce que dit l'enseigne : un texte calme, presque fixe — la boisson du jour (tirée de la carte du Kafé, la même
  // pour tous, elle change une fois par jour). Quand quelqu'un tient le micro, son nom la remplace. Jamais l'heure
  // (le petit cadre la donne), pas de défilement : on passe d'un texte à l'autre en fondu, une seconde.
  const sign = { text: "", before: "", at: -9 };
  function marqueeMessage(performer) {
    if (performer) return `SUR SCÈNE : ${performer.toUpperCase()}`;
    return `BOISSON DU JOUR : ${DRINK_OF_DAY[dayIndex() % DRINK_OF_DAY.length][0]}`;
  }
  function marquee(c, t, performer) {
    const [x, y, w, h] = MARQUEE.text;
    const current = marqueeMessage(performer);
    if (current !== sign.text) {
      sign.before = sign.text;
      sign.text = current;
      sign.at = sign.before ? t : -9;
    }
    const k = ease((t - sign.at) / 1);
    if (k < 1 && sign.before) {
      c.globalAlpha = 1 - k;
      c.drawImage(marqueeText(sign.before), x, y, w, h);
      c.globalAlpha = k;
    }
    c.drawImage(marqueeText(current), x, y, w, h);
    c.globalAlpha = 1;
    // Les ampoules : une vague qui fait le tour ; tout clignote ensemble quand on monte dessus ou sur scène.
    const flash = t - fx.marquee < 2.4 || performer;
    c.save();
    c.globalCompositeOperation = "lighter";
    BULBS.forEach(([bx, by], i) => {
      const wave = flash ? (Math.sin(t * 16) > 0 ? 1 : 0.15) : 0.5 + 0.5 * Math.sin(t * 5 - i * 0.75);
      shine(c, "255, 214, 120", bx, by, 20, 0.12 + 0.42 * wave);
    });
    c.restore();
  }

  // ---------- Dessin : l'ardoise, l'horloge, l'employé du mois ----------

  function chalkboard(c) {
    const day = dayIndex();
    const board = sprite(`chalk-${day}`, CHALK.w, CHALK.h, (g, w) => {
      g.fillStyle = "rgba(246, 242, 232, .9)";
      g.strokeStyle = "rgba(246, 242, 232, .75)";
      g.textBaseline = "alphabetic";
      g.font = `700 15px ${SIGN}`;
      g.textAlign = "center";
      g.fillText("LA CARTE", w / 2, 17);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(w / 2 - 34, 21);
      g.quadraticCurveTo(w / 2, 24, w / 2 + 34, 20);
      g.stroke();
      // Le kafé, la boisson du jour (soulignée), le thé, la pâtisserie du jour (soulignée).
      const drink = DRINK_OF_DAY[day % DRINK_OF_DAY.length];
      const cake = CAKE_OF_DAY[day % CAKE_OF_DAY.length];
      const rows = [["Kafé serré", "5"], [drink[1], String(drink[2])], ["Thé menthe", "4"], [cake[1], String(cake[2])]];
      g.font = `500 10.5px ${Art.FONT}`;
      rows.forEach(([name, price], i) => {
        const ry = 38 + i * 15;
        g.textAlign = "left";
        g.fillText(name, 12, ry);
        g.textAlign = "right";
        g.fillText(`${price} KP`, w - 12, ry);
        g.setLineDash([1.5, 3]);
        g.beginPath();
        g.moveTo(16 + g.measureText(name).width, ry - 2);
        g.lineTo(w - 40, ry - 2);
        g.stroke();
        g.setLineDash([]);
        if (i % 2) {
          g.beginPath();
          g.moveTo(10, ry + 3);
          g.lineTo(12 + g.measureText(name).width * 0.95, ry + 2);
          g.stroke();
        }
      });
      g.textAlign = "center";
      g.font = `600 9.5px ${Art.FONT}`;
      g.fillText("★ open mic ce soir, 21 h ★", w / 2, 98);
      // Une petite tasse fumante dessinée à la craie, à côté du titre.
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(12, 11);
      g.lineTo(14, 19);
      g.lineTo(24, 19);
      g.lineTo(26, 11);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(28, 14.5, 2.6, -Math.PI / 2, Math.PI / 2);
      g.stroke();
      g.beginPath();
      g.moveTo(17, 8);
      g.quadraticCurveTo(14, 5, 18, 1);
      g.moveTo(22, 8);
      g.quadraticCurveTo(19, 5, 23, 1);
      g.stroke();
    }, 2.5);
    c.drawImage(board, CHALK.x, CHALK.y, CHALK.w, CHALK.h);
  }

  // Le petit cadre devient une horloge à volets, à l'heure de chez soi.
  const CLOCK = { x: 381, y: 327, w: 64, h: 49 };
  // À Noël, le petit cadre est devenu une couronne : une horloge ronde au milieu, à aiguilles.
  const WREATH_CLOCK = { x: 412, y: 352, r: 17 };
  function wreathClock(c) {
    const [hh, mm] = clockText().map(Number);
    const { x, y, r } = WREATH_CLOCK;
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = "#fff4dc";
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = "#7a1e1e";
    c.stroke();
    c.fillStyle = "#5a3a2a";
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      c.beginPath();
      c.arc(x + Math.sin(a) * (r - 4), y - Math.cos(a) * (r - 4), i % 3 ? 0.8 : 1.4, 0, TAU);
      c.fill();
    }
    c.lineCap = "round";
    c.strokeStyle = "#2a1424";
    for (const [a, len, width] of [[((hh % 12) + mm / 60) / 12 * TAU, r * 0.5, 2.4], [(mm / 60) * TAU, r * 0.78, 1.6]]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.sin(a) * len, y - Math.cos(a) * len);
      c.lineWidth = width;
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, 1.8, 0, TAU);
    c.fillStyle = "#c8321e";
    c.fill();
    c.restore();
  }
  function clock(c, t) {
    if (noel) return wreathClock(c);
    const [hh, mm] = clockText();
    const face = wordSprite(`clock-${hh}${mm}`, CLOCK.w, CLOCK.h, (g, w, h) => {
      Art.roundRect(g, 0, 0, w, h, 6);
      g.fillStyle = "#24182c";
      g.fill();
      for (const [x, text] of [[4, hh], [w / 2 + 3, mm]]) {
        Art.roundRect(g, x, 6, w / 2 - 7, h - 12, 4);
        g.fillStyle = "#3a2a44";
        g.fill();
        g.fillStyle = "#ffd98a";
        g.font = `700 24px ${SIGN}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, x + (w / 2 - 7) / 2, h / 2 + 2);
        g.fillStyle = "rgba(0, 0, 0, .45)";
        g.fillRect(x, h / 2, w / 2 - 7, 1.4);
      }
    });
    c.drawImage(face, CLOCK.x, CLOCK.y, CLOCK.w, CLOCK.h);
    if (Math.floor(t * 2) % 2) {
      c.fillStyle = "#ffd98a";
      c.fillRect(CLOCK.x + CLOCK.w / 2 - 1.5, CLOCK.y + 19, 3, 3);
      c.fillRect(CLOCK.x + CLOCK.w / 2 - 1.5, CLOCK.y + 28, 3, 3);
    }
  }

  // Le grand cadre : l'employé du mois (dessiné une fois, avec le décor).
  function employee(c) {
    const [x, y, w, h] = [369, 423, 106, 85];
    c.save();
    c.fillStyle = "#fff4dc";
    c.fillRect(x, y, w, h);
    c.fillStyle = "#b8321e";
    c.font = `700 11px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("EMPLOYÉ DU MOIS", x + w / 2, y + 9);
    Maps.imageContain(c, IMG.kafky, x + 24, y + 16, w - 48, h - 30);
    c.font = `600 9px ${Art.FONT}`;
    c.fillStyle = "#5a3a2a";
    c.fillText("Kafky, toujours là", x + w / 2, y + h - 7);
    // Une gommette dorée dans le coin.
    c.translate(x + w - 13, y + 26);
    c.fillStyle = "#ffcf3a";
    c.strokeStyle = "#7a4a10";
    c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 4.5 : 10;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  // ---------- Dessin : le comptoir (machine, moulin, caisse, vitrine, bocaux) ----------

  // La vapeur qui monte des tasses chaudes, sur la machine.
  function cupSteam(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    [[772, 442], [826, 436], [880, 442]].forEach(([x, y], i) => {
      for (let k = 0; k < 3; k += 1) {
        const rise = (t * 13 + k * 19 + i * 11) % 57;
        shine(c, "255, 248, 236", x + Math.sin(t * 1.4 + k + i) * 5 + rise * 0.12, y - rise, 9 + rise * 0.18, 0.13 * Math.sin((rise / 57) * Math.PI));
      }
    });
    c.restore();
  }
  // La barista à son poste : le kafé coule, la buse siffle, le moulin tremble, la caisse s'ouvre.
  function counterWork(c, t) {
    const image = salle();
    if (!image) return;
    const act = barista.act;
    const since = barista.since;
    // Les deux aiguilles des manomètres tremblent ; elles montent quand la buse siffle.
    const press = act === "froth" ? 0.9 : act === "pull" ? 0.6 : 0.35;
    c.save();
    c.strokeStyle = "#1a1020";
    c.lineWidth = 1.6;
    c.lineCap = "round";
    for (const [gx, gy] of [[747, 501], [878, 501]]) {
      const a = -2.4 + press * 2.2 + Math.sin(t * 9 + gx) * 0.06;
      c.beginPath();
      c.moveTo(gx, gy);
      c.lineTo(gx + Math.cos(a) * 6.5, gy + Math.sin(a) * 6.5);
      c.stroke();
    }
    c.restore();
    // Le kafé coule du groupe du milieu dans une tasse (quand elle tire un kafé, ou quand quelqu'un en commande).
    const pouring = act === "pull" && since > 0.8 && since < 5.8;
    if (pouring || act === "pull") {
      c.save();
      c.fillStyle = "#fff6ec";
      c.strokeStyle = "#2a1424";
      c.lineWidth = 1.5;
      Art.roundRect(c, 814, 578, 17, 12, 3);
      c.fill();
      c.stroke();
      c.fillStyle = "#ff6fa8";
      c.fillRect(815, 583, 15, 2);
      if (pouring) {
        c.strokeStyle = "#5a2a10";
        c.lineWidth = 1.6;
        for (const sx of [819, 826]) {
          c.beginPath();
          c.moveTo(sx, 556);
          c.lineTo(sx + Math.sin(t * 30 + sx) * 0.5, 578);
          c.stroke();
        }
      }
      c.restore();
    }
    // La buse à lait : un jet de vapeur.
    const frothing = (act === "froth" && since > 0.6 && since < 4.4) || t - fx.steam < 1.6;
    if (frothing && Math.random() < 0.7) puff("steam", 730, 574, t, { n: 1, spread: 6, vx: -26, vy: -46, life: 1.3, r: 9 });
    // Le moulin tremble et les grains tombent.
    if (act === "grind" && since > 0.5 && since < 3.2) {
      const jx = Math.sin(t * 70) * 1.3;
      patch(c, image, 926, 474, 56, 134, 926 + jx, 474 - Math.abs(jx) * 0.4, 56, 134);
      if (Math.random() < 0.5) puff("grain", 953, 566, t, { n: 1, spread: 6, vy: 40, life: 0.5, r: 1.6 });
    }
    // La caisse : l'écran affiche le prix (le tiroir sort après, devant la barista : till()).
    tillScreen(c, t, act, since);
    // La vitrine : la lumière chaude respire, un reflet passe sur la vitre.
    caseLight(c, t, act);
    sweep(c, (g) => { g.beginPath(); Art.roundRect(g, 712, 478, 208, 96, 16); }, 712, 920, 478, 574, (t % 9) / 1.8, 0.3);
    // Le bocal à cookies : son couvercle saute.
    const jar = t - fx.jar;
    if (jar >= 0 && jar < 0.9) {
      const lift = Math.sin((jar / 0.9) * Math.PI) * 16;
      c.fillStyle = "#f4ead8";
      c.fillRect(1096, 538, 46, 14);
      patch(c, image, 1096, 530, 46, 22, 1096 + Math.sin(jar * 30) * 2, 530 - lift, 46, 22);
    }
  }

  // L'écran de la caisse (le prix, puis MERCI).
  function tillScreen(c, t, act, since) {
    const till = act === "till" ? since : t - fx.till;
    if (till >= 0 && till < 2.6) {
      c.save();
      c.fillStyle = "rgba(10, 30, 18, .92)";
      c.fillRect(1022, 512, 50, 20);
      c.fillStyle = "#7dff9a";
      c.font = `700 13px ${SIGN}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(till < 1.3 ? "5 KP" : "MERCI", 1047, 523);
      c.restore();
  }
  }
  // La lumière de la vitrine et le reflet sur la vitre.
  function caseLight(c, t, act) {
    const caseLit = act === "case" ? 0.12 : 0;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = `rgba(255, 200, 120, ${0.04 + caseLit + 0.025 * Math.sin(t * 1.3)})`;
    c.fillRect(522, 512, 184, 92);
    c.restore();
    sweep(c, (g) => { g.beginPath(); g.rect(518, 508, 192, 98); }, 518, 710, 508, 606, ((t + 3) % 7) / 1.6, 0.35);
  }
  // Le tiroir-caisse qui sort, plein de pièces.
  function drawer(c, t) {
    const till = barista.act === "till" ? barista.since : t - fx.till;
    if (till < 0 || till > 2.6) return;
    const out = ease(till / 0.25) * ease((2.6 - till) / 0.4);
    c.save();
    c.fillStyle = "#3a3048";
    c.strokeStyle = "#1a1020";
    c.lineWidth = 1.5;
    c.fillRect(1006, 600 + out * 7, 80, 9);
    c.strokeRect(1006, 600 + out * 7, 80, 9);
    c.fillStyle = "#ffd23e";
    for (let i = 0; i < 5; i += 1) c.fillRect(1012 + i * 14, 602 + out * 7, 8, 3);
    c.restore();
  }

  // ---------- Dessin : la scène, la platine, le haut-parleur ----------

  const SPOT = { x: 1313, y: 410 };
  function spotlight(c, t, targets) {
    for (const target of targets) {
      const k = ease((t - target.at) / 0.6);
      if (k <= 0) continue;
      const dx = target.x - SPOT.x;
      const dy = target.y - SPOT.y;
      const angle = Math.atan2(dy, dx) - Math.PI / 2;
      const len = Math.hypot(dx, dy) + 30;
      const flick = 0.92 + 0.08 * Math.sin(t * 9);
      c.save();
      c.globalCompositeOperation = "lighter";
      beam(c, "255, 236, 190", SPOT.x, SPOT.y, angle, len, 150, 0.26 * k * flick);
      shine(c, "255, 236, 190", target.x, target.y, 70, 0.4 * k * flick, 0.22);
      c.restore();
    }
  }
  const recitalAge = () => poet.state === "show" && !partying(lastT) ? poet.since : Infinity;
  function micReach() {
    const age = recitalAge();
    return ease((age - .14) / .32) * ease((.98 - age) / .32);
  }
  // Le micro pivote dans sa pince. On le déplace avant d'éclairer la scène.
  function adjustMic(c) {
    const reach = micReach(), image = salle();
    if (!reach || !image) return;
    const x = noel ? 1332 : 1326, y = noel ? 517 : 515;
    c.save();
    c.translate(x, y);
    c.beginPath(); c.roundRect(-5, -41, 52, 45, 5); c.clip();
    c.rotate(.15 * reach);
    patch(c, image, x - 16, y - 51, 72, 60, -16, -51);
    c.restore();
  }
  // Les ondes qui partent du micro quand quelqu'un parle dedans.
  function micWaves(c, t) {
    const age = t - fx.speaker;
    if (age < 0 || age > 1.2) return;
    c.save();
    c.strokeStyle = `rgba(255, 236, 190, ${0.8 * (1 - age / 1.2)})`;
    c.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const r = 8 + ((age * 40 + i * 12) % 36);
      c.beginPath();
      c.arc(1347, 490, r, -0.9, 0.9);
      c.stroke();
    }
    c.restore();
  }
  // Le haut-parleur bat la mesure du disque (et sursaute à chaque bulle de qui est sur scène).
  function speaker(c, t) {
    const image = salle();
    if (!image) return;
    const disc = RECORDS[record] || RECORDS[3];
    const beat = disc.bpm ? Math.max(0, Math.cos((t - recordFrom) * TAU * disc.bpm / 60)) ** 8 : 0;
    const age = t - fx.speaker;
    const kick = age >= 0 && age < 0.5 ? (1 - age / 0.5) : 0;
    const s = 1 + 0.018 * beat + 0.05 * kick;
    if (s < 1.002) return;
    const [x, y, w, h] = [1446, 509, 62, 76];
    c.save();
    c.translate(x + w / 2, y + h / 2);
    c.scale(s, s);
    patch(c, image, x, y, w, h, -w / 2, -h / 2, w, h);
    c.restore();
  }
  // La platine : le disque tourne (un reflet en fait le tour), le bras est posé, des notes s'envolent.
  const VINYL = { x: 1383, y: 201, rx: 17, ry: 4 };
  function turntable(c, t) {
    const disc = RECORDS[record];
    c.save();
    c.lineCap = "round";
    if (disc?.name) {
      c.fillStyle = "#16121c";
      c.beginPath();
      c.ellipse(VINYL.x, VINYL.y, VINYL.rx, VINYL.ry, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(255, 255, 255, .12)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.ellipse(VINYL.x, VINYL.y, VINYL.rx * 0.7, VINYL.ry * 0.7, 0, 0, TAU);
      c.stroke();
      const a = t * 3.5;
      c.strokeStyle = "rgba(255, 255, 255, .55)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(VINYL.x, VINYL.y, VINYL.rx * 0.85, VINYL.ry * 0.85, 0, a, a + 0.7);
      c.stroke();
      c.fillStyle = ["#ff6fa8", "#ffd23e", "#7dd3ff"][record] || "#ff6fa8";
      c.beginPath();
      c.ellipse(VINYL.x, VINYL.y, 4.5, 1.3, 0, 0, TAU);
      c.fill();
    }
    // Le bras : posé sur le disque, ou levé quand rien ne tourne.
    c.strokeStyle = "#d8d4e0";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(1412, 195);
    if (disc?.name) c.lineTo(1393, 199 + Math.sin(t * 2) * 0.3);
    else c.lineTo(1404, 190);
    c.stroke();
    c.restore();
    if (disc?.name && Math.floor(t * 1.4) !== Math.floor((t - 1 / 60) * 1.4) && bits.length < 120) puff("note", VINYL.x, VINYL.y - 6, t, { n: 1, spread: 8, vx: -14, vy: -26, life: 2.8, r: 7 });
  }

  // ---------- Dessin : les clients ----------

  // Le journal du lecteur, tenu devant lui (il tourne une page toutes les 18 s).
  const paper = sprite("journal", 60, 42, (g, w, h) => {
    g.fillStyle = "#f3ecdc";
    g.strokeStyle = "#3a2a2a";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(2, 4);
    g.lineTo(w - 2, 2);
    g.lineTo(w - 3, h - 2);
    g.lineTo(3, h - 3);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#1d1626";
    g.font = `700 9px ${SIGN}`;
    g.textAlign = "center";
    g.fillText("L'IMMIGRÉ", w / 2, 13);
    g.fillStyle = "rgba(40, 30, 40, .55)";
    for (let i = 0; i < 5; i += 1) {
      g.fillRect(7, 18 + i * 4.4, w / 2 - 10, 1.6);
      g.fillRect(w / 2 + 3, 18 + i * 4.4, w / 2 - 10, 1.6);
    }
    g.beginPath();
    g.moveTo(w / 2, 16);
    g.lineTo(w / 2, h - 4);
    g.strokeStyle = "rgba(40, 30, 40, .4)";
    g.lineWidth = 1;
    g.stroke();
  }, 2);
  // Le lecteur, sur le bout gauche du canapé de la mezzanine.
  const READER_AT = [1428, 271];
  function drawReader(ctx, t, now) {
    if (rd.state === "gone") return;
    const { x, y } = rd;
    const s = SCALE;
    pose(READER, { moving: rd.moving, d: rd.d, speed: 140, sit: rd.state === "home" && !partying(lastT) });
    READER.body.ground = rd.air ? null : {};
    drawPerson(ctx, READER, x, y, s, now);
    const top = topOf(READER);
    const turn = (t % 18) / 0.6;
    const flip = turn < 1 ? Math.cos(turn * Math.PI) : 1;
    ctx.save();
    ctx.translate(P(x) + 13 * s, P(y) - top * 0.55 * s);
    ctx.rotate(-0.06);
    ctx.scale(Math.abs(flip) < 0.08 ? 0.08 : flip, 1);
    ctx.drawImage(paper, -22 * s, -16 * s, 44 * s, 31 * s);
    ctx.restore();
  }
  // Le développeur, assis par terre sur la mezzanine, son portable posé devant lui : l'écran éclaire son visage
  // (rouge quand ça plante).
  const DEV_AT = [1196, MEZZ.y];
  const bugAge = (t) => dev.state === "home" && !partying(t) ? Math.min(t >= fx.bug ? t - fx.bug : Infinity, t % 47) : Infinity;
  function drawDev(ctx, t, now) {
    const [x, y] = DEV_AT;
    pose(DEV, { moving: dev.moving, d: dev.d, speed: 140, sit: dev.state !== "walk" && !partying(lastT) });
    DEV.body.ground = dev.air ? null : {};
    const age = bugAge(t);
    const bug = age < 2.6;
    const slump = ease((age - .45) / .94) * ease((2.55 - age) / .55);
    const typing = dev.state === "home" && !partying(t) && t % 9 < .36;
    DEV.anim.mimic = bug ? { lid: ease((age - .22) / .18) * ease((2.52 - age) / .22), fold: slump }
      : typing ? { typing: Math.sin((t % 9) * Math.PI / .09) ** 2 } : null;
    DEV.anim.gazeY = dev.state === "home" ? .7 : 0;
    drawPerson(ctx, DEV, dev.x, dev.y, SCALE, now);
    onImage(ctx, (c) => {
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";
      c.strokeStyle = "#241a2c";
      c.lineWidth = 3.4;
      const hinge = x + 67;
      c.beginPath();
      c.moveTo(x + 22, y - 2);
      c.lineTo(hinge, y - 2);
      c.lineTo(hinge + 6, y - 30);
      c.stroke();
      c.strokeStyle = bug ? "#ff6a6a" : "#9fe0ff";
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(hinge - 1.5, y - 5);
      c.lineTo(hinge + 3.5, y - 28);
      c.stroke();
      c.fillStyle = "#ff6fa8";
      c.beginPath();
      c.arc(hinge + 6.5, y - 15, 2.2, 0, TAU);
      c.fill();
      c.globalCompositeOperation = "lighter";
      const flick = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 3.7);
      shine(c, bug ? "255, 90, 90" : "150, 210, 255", x + 36, y - 20, 40, (bug ? 0.5 : 0.3) * flick);
      c.restore();
    });
  }
  function drawRegular(ctx, now) {
    pose(REGULAR, { moving: reg.moving, d: reg.d, speed: 140, sit: reg.state !== "walk" && !partying(lastT) });
    REGULAR.body.ground = reg.air ? null : {};
    const age = toast ? lastT - toast.at : -1;
    const lean = ease(age / .5) * ease((1.72 - age) / .52);
    ctx.save();
    ctx.translate(P(reg.x), P(reg.y));
    ctx.rotate(-lean * .14);
    ctx.scale(SCALE, SCALE);
    Art.drawCharacter(ctx, REGULAR, 0, 0, now);
    ctx.restore();
    if (age > .84 && age < 1.44) Art.drawClink(ctx, P(reg.x - 49), P(reg.y - 56), (age - .84) / .6, "");
  }
  function drawPoet(ctx, now) {
    if (poet.state === "gone") return;
    pose(POET, { moving: poet.moving, d: poet.d, speed: 140, sit: (poet.state === "seat" || poet.state === "show") && !partying(lastT), dt: 0 });
    POET.body.ground = poet.air ? null : {};
    const age = recitalAge();
    const reach = micReach();
    const scan = ease((age - .75) / .34) * ease((1.62 - age) / .36);
    const inhale = ease((age - 1.28) / .55) * ease((POET_READY - age) / .37);
    POET.anim.gazeX = -1 + scan * 1.9;
    POET.anim.gazeY = scan * .82;
    POET.anim.focus = Math.max(scan, reach);
    POET.anim.mimic = reach ? { mic: reach } : null;
    ctx.save();
    ctx.translate(P(poet.x - 1.5 * reach), P(poet.y - 5 * reach));
    ctx.rotate(-.105 * reach);
    ctx.scale(SCALE * (1 + .045 * inhale), SCALE * (1 + .095 * inhale + .17 * reach));
    Art.drawCharacter(ctx, POET, 0, 0, now);
    ctx.restore();
  }
  // La barista, derrière le comptoir : on la dessine, puis le devant du comptoir (et les tabourets) la cache.
  function drawBarista(ctx, now) {
    const image = salle();
    drawPerson(ctx, BARISTA, barista.x, BARISTA_FEET, BARISTA_SCALE, now);
    if (image) onImage(ctx, (c) => {
      patch(c, image, 500, 608, 720, 150);
      // Elle passe aussi derrière la vitrine à gâteaux et la caisse : on les repeint, avec leur vie.
      if (barista.x < 760) {
        patch(c, image, 510, 500, 212, 110);
        caseLight(c, lastT, barista.act);
        vitrine(c, lastT);
      }
      if (barista.x > 950 && barista.x < 1150) {
        patch(c, image, 998, 500, 100, 110);
        tillScreen(c, lastT, barista.act, barista.since);
      }
      drawer(c, lastT);
    });
  }
  // Sur la banquette (assis ou debout), on passe derrière les tables et les chaises ; sauf si quelqu'un se tient
  // juste devant, sur le carrelage (on ne le recouvrirait pas).
  function benchFront(ctx, crowd) {
    const image = salle();
    if (!image) return;
    const seated = crowd.some((p) => [BENCH, BENCH_CAT, BENCH_POET].includes(p.body.ground));
    const front = crowd.some((p) => p.body.ground === FLOOR && p.body.x > P(200) && p.body.x < P(470));
    if (!seated || front) return;
    benchProps(ctx);
  }
  // La table et la chaise devant la banquette, redessinées par-dessus ceux qui y sont assis.
  function benchProps(ctx) {
    const image = salle();
    if (!image) return;
    onImage(ctx, (c) => {
      c.save();
      c.beginPath();
      c.ellipse(432, 619, 56, 13, 0, 0, TAU);
      c.rect(423, 619, 17, 99);
      c.rect(362, 624, 43, 50);
      c.rect(369, 672, 80, 23);
      c.clip();
      patch(c, image, 230, 590, 230, 130);
      c.restore();
      candles(c, lastT, night());
    });
  }
  // Sur la mezzanine (le développeur, le lecteur, ou qui y monte), on passe derrière la rambarde.
  function railFront(ctx) {
    const image = salle();
    if (!image) return;
    onImage(ctx, (c) => {
      patch(c, image, 1100, 233, 410, 14);
      for (const [x, w] of RAIL_POSTS) {
        // À Noël, la guirlande remplace les barreaux devant le portable.
        if (noel && (x === 1166 || x === 1219)) continue;
        patch(c, image, x, 220, w, 102);
      }
    });
  }

  // ---------- Les gestes : ↑ contre le décor, ↓ sur un objet, s'asseoir, atterrir ----------

  // Debout sur le carrelage, ce qui est devant soi (x de l'illustration) : ↓ y sert. Le comptoir et la vitrine
  // ouvrent leur carte d'eux-mêmes (app.js, map.bar) ; ici la barista répond, une pâtisserie saute.
  const FLOOR_SPOTS = [
    { id: "cat", x1: 140, x2: 226 },
    { id: "poet", x1: 452, x2: 505 },
    { id: "case", x1: 505, x2: 720 },
    { id: "bar", x1: 720, x2: 1100 },
    { id: "regular", x1: 1100, x2: 1205 },
  ];
  const spotAt = (body) => (body.ground === FLOOR && !body.sit ? FLOOR_SPOTS.find((s) => body.x >= P(s.x1) && body.x < P(s.x2)) || null : null);
  // Qui dort ou n'est pas là (la nuit) : il ne parle pas de lui-même.
  const resting = (who) => (who === "poet" && poet.state === "gone") || (who === "reader" && rd.state === "gone")
    || (who === "regular" && reg.sleep) || (who === "barista" && barista.act === "doze");
  // S'endormir ou se réveiller en douceur (anim.asleep de 0 à 1 : les yeux, les Z).
  const nap = (k, on, dt) => Math.max(0, Math.min(1, (k || 0) + (on ? dt * 0.5 : -dt * 2)));
  // Quelqu'un passe la porte (un PNJ qui rentre chez lui ou revient) : la clochette.
  function ring(t) {
    bell = { at: t };
    sfx("doorbell", DOOR.x, 420, 0.7);
  }
  function npcSay(who, text, t, dur = 2.6) {
    // Parti : rien. L'habitué endormi ronfle ; la barista se réveille pour répondre.
    if ((who === "poet" && poet.state === "gone") || (who === "reader" && rd.state === "gone")) return;
    if (who === "regular" && reg.sleep) text = "Zzz…";
    if (who === "barista" && barista.act === "doze") barista.wokeAt = t;
    const where = {
      barista: [barista.x, headOf(BARISTA, BARISTA_FEET, BARISTA_SCALE) - 28],
      regular: [reg.x, headOf(REGULAR, reg.y, SCALE) - 28],
      reader: [rd.x, headOf(READER, rd.y, SCALE) - 30],
      dev: [dev.x, headOf(DEV, dev.y, SCALE) - 30],
      poet: [poet.x, headOf(POET, poet.y, SCALE) - 30],
      cat: [CAT.x, CAT.y - 50],
    }[who];
    if (!where) return;
    say(`pnj-${who}`, where[0], where[1], text, t, { dur });
    sfx("chatter", where[0], where[1] + 60, 0.6);
  }
  function upAt(person, spot, t) {
    const seed = `${person.id}-${Math.floor(t / 3)}`;
    switch (spot.id) {
      case "bar":
        if (t - (talked.get("bar") ?? -9) > 5) {
          talked.set("bar", t);
          npcSay("barista", pick(["J'arrive.", "Qu'est-ce que je te sers ?", "Un cappuccino ?", "Oui ?"], seed), t);
        }
        return;
      case "case":
        sfx("pop", person.body.x / K, 600, 0.5);
        fx.pastry = t;
        hop(pick(PASTRIES, seed), 612, 540, t);
        if (t - (talked.get("case") ?? -9) > 5) {
          talked.set("case", t);
          npcSay("barista", pick(["Tout est fait maison.", "Le fondant coule encore.", "Les croissants sortent du four.", "Sur place uniquement."], seed), t);
        }
        return;
      case "cat":
        moka.poke = t;
        sfx("snore", CAT.x, CAT.y, 0.35);
        say("chat", CAT.x, CAT.y - 50, pick(["Mrrr…", "zzz", "…prrr."], seed), t, { dur: 1.8 });
        return;
      case "poet":
        if (poet.state !== "seat") return;
        npcSay("poet", pick(LINES.poet, seed), t);
        return;
      default:
        if (t - (talked.get(spot.id) ?? -9) < 4) return;
        talked.set(spot.id, t);
        npcSay(spot.id, pick(LINES[spot.id], seed), t);
        if (spot.id === "dev" && hash(seed) % 3 === 0) fx.bug = t;
    }
  }
  function downAt(person, ground, t) {
    const x = person.body.x / K;
    const seed = `${person.id}-${Math.floor(t / 3)}`;
    if (ground === MIC) {
      if (stage?.id === person.id) return;
      stage = { id: person.id, name: person.name || "Quelqu'un", at: t, seen: person.bubbles?.at(-1)?.at || 0, reacted: t };
      sfx("larsen", x, 600, 0.45);
      fx.marquee = t;
    } else if (ground === DECK) {
      // Pendant la fête, on ne touche plus au disque.
      if (partying(t)) {
        if (person.isMe && t - (talked.get("fete") ?? -9) > 3) {
          talked.set("fete", t);
          say("disque", 1390, 140, "Pas touche. C'est la fête.", t, { dur: 2.2, color: "#ffd98a" });
        }
        return;
      }
      // Entre 00 h 00 et 00 h 05 : la fête, pour tout le lieu (hors ligne : pour moi seul).
      if (hourNow() < PARTY.until) {
        if (person.isMe && !Maps.share?.("fete", { on: 1 }, true)) startParty(t, t);
        sfx("scratch", x, 300, 0.7);
        return;
      }
      // Le disque suivant, pour tout le Kafé (hors ligne : pour moi seul). Celui des autres arrive par le serveur.
      if (person.isMe) {
        const { i, list } = recordNow(t);
        const n = list[(i + 1) % list.length];
        if (!Maps.share?.("disque", { n }, true)) start = { n, at: t };
      }
      sfx("scratch", x, 300, 0.7);
    } else if (ground === DEV_SPOT) {
      if (t - (talked.get("dev") ?? -9) < 4) return;
      talked.set("dev", t);
      npcSay("dev", pick(LINES.dev, seed), t);
      if (hash(seed) % 3 === 0) fx.bug = t;
    } else if (ground === COUNTER_MACHINE) {
      fx.steam = t;
      sfx("steam", x, 600, 0.8);
      npcSay("barista", pick(["Attention, ça brûle.", "Pas sur le comptoir.", "La vapeur, c'est pour le lait."], seed), t);
    } else if (ground === COUNTER_JARS) {
      fx.jar = t;
      sfx("pop", x, 560, 0.7);
      hop("cookie", 1118, 545, t);
      npcSay("barista", pick(["Pas touche aux cookies.", "Ils sont comptés.", "Je t'ai vu."], seed), t);
    } else if (ground === MACHINE_TOP) {
      fx.cups = t;
      sfx("clink", x, 460, 0.6);
      say(`cups-${person.id}`, x, 380, pick(["Les tasses tremblent.", "Tout est chaud, là-haut.", "Ding."], seed), t, { dur: 1.8 });
    }
  }
  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    const y = ground.y1 / K;
    const seed = `${person.id}-${Math.floor(t / 3)}`;
    const line = (text, dur = 2.2) => say(`sit-${person.id}`, x, y - 120, text, t, { dur });
    if (ground === BENCH) {
      sfx("squeak", x, y, 0.35);
      if (x < 262) { moka.poke = t; npcSay("cat", "prrr…", t, 1.8); }
      else line(pick(["Les coussins sont chauds.", "Le coin le plus doux du Kafmonde.", "Vue sur la rue.", "On pourrait dormir ici."], seed));
    } else if (CHAIRS.includes(ground) || ground === STOOL) npcSay("barista", pick(["Un kafé ?", "Je te sers quelque chose ?", "Installe-toi."], seed), t);
    else if (TABLES.includes(ground)) npcSay("barista", "On ne s'assoit pas sur les tables.", t);
    else if (ground === MARQUEE_TOP) { fx.marquee = t; sfx("blip", x, y, 0.6); line("Tout le monde te regarde."); }
    else if (ground === STAGE_STOOL) line("Le tabouret du poète. Il le saura.");
    else if (STAGE_FLOOR.includes(ground)) line(pick(["Le public attend.", "Au bord de la scène."], seed));
    else if (ground === RAIL) line(pick(["Vue plongeante.", "D'ici, on voit tout."], seed));
    else if (ground === SOFA) {
      sfx("squeak", x, y, 0.3);
      if (t - (talked.get("reader") ?? -9) > 4) {
        talked.set("reader", t);
        npcSay("reader", pick(LINES.reader, seed), t);
      }
    }
  }
  // L'autre secret de la fête : sauter 15 fois sur la grosse lampe (la deuxième en partant de la gauche), puis 15 fois
  // sur celle à sa gauche, la lance à toute heure, pour tout le lieu, exactement comme la platine à minuit (Maps.share
  // « fete »). LAMP_PARTY.steps : les lampes dans l'ordre et combien de sauts sur chacune. Le compte est le mien ; il
  // repart de zéro si je reste LAMP_PARTY.gap secondes sans retomber sur la bonne lampe. Les lampes donnent des indices.
  const LAMP_PARTY = { steps: [[1, 15], [0, 15]], gap: 25 };
  const lampCount = { step: 0, n: 0, at: -99 };
  function lampParty(lamp, t) {
    if (partying(t)) return;
    if (t - lampCount.at > LAMP_PARTY.gap) Object.assign(lampCount, { step: 0, n: 0 });
    const [want, jumps] = LAMP_PARTY.steps[lampCount.step];
    if (lamp !== want) return;
    lampCount.at = t;
    lampCount.n += 1;
    const n = lampCount.n;
    const hint = (i, text) => say("lampe", LAMPS[i].x, LAMPS[i].top - 30, text, t, { dur: 2, color: "#ffd98a" });
    if (lampCount.step === 0 && n === 8) hint(lamp, "Ça grince…");
    if (lampCount.step === 1 && n === 8) hint(lamp, "Elle aussi, elle grince…");
    if (lampCount.step === 1 && n === 13) hint(lamp, "Encore un peu…");
    if (n < jumps) return;
    lampCount.step += 1;
    lampCount.n = 0;
    if (lampCount.step < LAMP_PARTY.steps.length) {
      hint(LAMP_PARTY.steps[lampCount.step][0], "Et moi ?");
      return;
    }
    Object.assign(lampCount, { step: 0, n: 0 });
    if (!Maps.share?.("fete", { on: 1 }, true)) startParty(t, t);
  }
  function landOn(person, ground, t) {
    const x = person.body.x / K;
    const lamp = LAMP_TOPS.indexOf(ground);
    if (lamp >= 0) {
      lampKick[lamp] = { at: t, amp: 0.14, dir: person.body.vx >= 0 ? 1 : -1 };
      sfx("clong", x, ground.y1 / K, 0.3);
      if (person.isMe) lampParty(lamp, t);
    } else if (ground === MARQUEE_TOP) fx.marquee = t;
    else if (ground === BENCH_CAT) {
      moka.poke = t;
      sfx("snore", CAT.x, CAT.y, 0.4);
      npcSay("cat", pick(["MRAOU.", "Mrrr !", "…"], `${person.id}-${Math.floor(t)}`), t, 1.8);
      if (t - (talked.get("cat-barista") ?? -9) > 8) {
        talked.set("cat-barista", t);
        npcSay("barista", pick(LINES.cat, `${person.id}-${Math.floor(t)}`), t + 0.8);
      }
    } else if ((ground === SOFA_READER && rd.state === "home") || (ground === STOOL_REGULAR && reg.state === "home") || (ground === BENCH_POET && poet.state === "seat")) {
      const who = ground === SOFA_READER ? "reader" : ground === STOOL_REGULAR ? "regular" : "poet";
      if (t - (talked.get(`taken-${who}`) ?? -9) > 4) {
        talked.set(`taken-${who}`, t);
        npcSay(who, pick(LINES.taken, `${person.id}-${Math.floor(t)}`), t, 2);
      }
    }
  }
  // Mes propres gestes vus chez tout le monde : ↓, atterrissage, rebond, s'asseoir.
  const seen = new WeakMap();
  function watch(crowd, t) {
    for (const person of crowd) {
      const body = person.body;
      const now = { down: Boolean(body.k & KEY.down), up: Boolean(body.k & KEY.up), landed: body.landed, bounced: body.bounced, sit: body.sit };
      const was = seen.get(person);
      seen.set(person, now);
      if (!was) continue;
      if (now.down && !was.down && !body.sit) {
        if (KEEPS.includes(body.ground)) downAt(person, body.ground, t);
        else {
          const spot = spotAt(body);
          if (spot) upAt(person, spot, t);
        }
      }
      if (now.bounced !== was.bounced) { fx.speaker = t; }
      else if (now.landed !== was.landed && body.ground) landOn(person, body.ground, t);
      if (now.sit && !was.sit) sitOn(person, body.ground, t);
    }
  }

  // La porte : sa clochette tinte quand quelqu'un entre ou sort.
  function door(crowd, t) {
    const ids = new Set(crowd.map((p) => p.id));
    // On entre par la porte (même moi, en arrivant) ou l'on s'en va.
    const came = crowd.some((p) => !present.has(p.id) && p.body.x < P(260));
    const left = !firstFrame && [...present].some((id) => !ids.has(id));
    if (came || left) {
      bell = { at: t };
      sfx("doorbell", DOOR.x, 420, 0.7);
    }
    present.clear();
    ids.forEach((id) => present.add(id));
  }
  function drawBell(c, t) {
    const age = t - bell.at;
    const swing = age >= 0 && age < 3 ? Math.sin(age * 14) * 0.6 * Math.exp(-age * 1.6) : 0;
    c.save();
    c.translate(124, 404);
    c.strokeStyle = "#2a1424";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(0, 0);
    c.stroke();
    c.rotate(swing);
    c.fillStyle = "#f2c14a";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-6, 12);
    c.quadraticCurveTo(-6, 0, 0, 0);
    c.quadraticCurveTo(6, 0, 6, 12);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 13.5, 2, 0, TAU);
    c.fillStyle = "#7a4a10";
    c.fill();
    c.restore();
  }

  // ---------- Le coin douillet : la banquette ----------

  // Moka, le chat roulé en boule au bout de la banquette : il respire, sa queue bat, des « z » montent ; il lève
  // la tête quand on le dérange (poke).
  const CAT = { x: 192, y: 650 };
  const moka = { poke: -9, window: 0, meeting: 0, interest: 0, gaze: 0, sniffAt: -9 };
  function temptMoka(crowd, t, dt, now) {
    let snack = null;
    for (const p of crowd) {
      if (!p.body.sit || p.body.ground !== BENCH || p.body.x > P(363)) continue;
      if (!served(p, now) || !pastryKinds.has(p.drink.i)) continue;
      if (!snack || p.body.x < snack.body.x) snack = p;
    }
    const hungry = snack && !partying(t) && !moka.window;
    const before = moka.interest;
    moka.interest = clamp(before + dt * (hungry ? 3.6 : -1.6), 0, 1);
    if (!hungry) return;
    if (!before) moka.sniffAt = t;
    // Le gâteau remonte quand le voisin en prend une bouchée.
    const sip = Math.sin(Math.PI * clamp(Art.sipPhase(snack.drink, now), 0, 1));
    const dy = (CAT.y - 27) - (snack.body.y / K - (topOf(snack) * SCALE / K) * (.36 + .29 * sip));
    moka.gaze += (clamp(dy / 24, -.8, 1) - moka.gaze) * Math.min(1, dt * 10);
  }
  // La bougie dans son pot, sur la table (pied du pot).
  const CANDLES = [[448, 609]];
  // La guirlande d'ampoules : au-dessus de la fenêtre, puis le long du mur (départ, arrivée, creux, ampoules).
  const GARLANDS = [[170, 272, 330, 266, 24, 7], [342, 262, 512, 272, 22, 7]];
  const BULB_COLORS = ["255, 214, 130", "255, 150, 170", "255, 236, 200"];
  const zGlyph = sprite("z", 14, 16, (g) => {
    g.font = `700 14px ${Art.FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 3;
    g.strokeStyle = "#2a1424";
    g.fillStyle = "#fff4dc";
    g.strokeText("z", 7, 8);
    g.fillText("z", 7, 8);
  }, 2);

  // Moka, roulé en boule au bout de la banquette : un tigré roux à l'encre, comme l'illustration.
  const MOKA = { ink: "#3d1921", stripe: "#a83c19", cream: "#fff1ca", pearl: "#fffbea" };
  // Les formes fixes sont partagées entre les poses. Le dos, les pattes, la queue
  // et la tête bougent séparément autour de leurs points d'appui sur le coussin.
  const mokaPaths = new Map();
  function furPath(c, shape, color, edge = 0, ink = MOKA.ink) {
    if (!mokaPaths.has(shape)) mokaPaths.set(shape, new Path2D(shape));
    const path = mokaPaths.get(shape);
    if (color) { c.fillStyle = color; c.fill(path); }
    if (edge) { c.lineWidth = edge; c.strokeStyle = ink; c.stroke(path); }
    return path;
  }
  function mokaOval(c, x, y, rx, ry, fill, angle = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, TAU);
    c.fillStyle = fill; c.fill();
  }
  function mokaShade(c, top, bottom, light, mid, dark) {
    const g = c.createLinearGradient(-3, top, 2, bottom);
    g.addColorStop(0, light); g.addColorStop(.52, mid); g.addColorStop(1, dark);
    return g;
  }
  function mokaCoat(c, t, lift, breath) {
    const { ink, cream } = MOKA;
    c.save();
    c.scale(1, 1 + .038 * breath + .06 * lift);
    const back = furPath(c, "M-19 -3 C-22 -13 -14 -26 2 -27 Q8 -29 15 -26 C25 -23 30 -14 27 -6 Q24 0 11 0 L-12 0 Z",
      mokaShade(c, -28, 0, "#ffcb64", "#e77723", "#90351b"), 1.8);
    c.save(); c.clip(back);
    furPath(c, "M2 -29 Q6 -23 1 -18 Q4 -25 -3 -28 M9 -29 Q13 -22 6 -16 Q10 -22 5 -29 M17 -26 Q18 -20 11 -16 Q16 -22 13 -27 M24 -21 Q23 -17 17 -16 Q21 -19 20 -24", "#ac431d");
    furPath(c, "M-5 -24 Q9 -31 20 -21 Q8 -27 -5 -24", "#ffe29e");
    mokaOval(c, 12, -6.5, 12.5, 10.1, "#9a351c");
    mokaOval(c, 13.5, -6.8, 12, 9.6, mokaShade(c, -18, -4, "#ffb23e", "#eb7621", "#b44519"));
    furPath(c, "M26 -16 Q22 -11 16 -12 Q20 -15 20 -18 M26 -10 Q22 -7 18 -8 L27 -13", "#af4119");
    c.restore(); c.restore();
    // Le plastron se déplie quand il s'appuie sur les deux pattes pour se relever.
    c.save(); c.translate(-9, -1); c.scale(1, .52 + .52 * lift);
    furPath(c, "M-11 0 Q-16 -12 -6 -24 L11 -18 Q14 -6 8 0Z", "#d66320", 1.6);
    furPath(c, "M-10 -18 Q2 -14 11 -20 Q13 -12 7 -6 L5 -8 L2 -2 L-2 -6 L-5 -4 Q-10 -10 -10 -18", mokaShade(c, -18, -3, "#be5826", "#ffcb88", cream));
    c.restore();
    // La queue passe en arc devant le ventre. Seul le bout se soulève.
    const tip = .55 * Math.sin(t * 1.52) + 2.2 * Math.max(0, Math.sin(t * 2.5)) ** 6 + lift * (1.3 + Math.sin(t * 6));
    c.save();
    c.translate(25, -8); c.rotate(.036 * tip); c.translate(-25, 8);
    furPath(c, "M25 -12 C32 -2 17 4 2 2 C-6 2 -11 -1 -9 -5 C-7 -10 -1 -8 6 -8 Q20 -7 22 -13", mokaShade(c, -12, 3, "#ffc65e", "#f6922b", "#b0491b"), 1.75);
    furPath(c, "M18 -9 Q22 -6 21 -2 Q19 0 17 0 Q18 -5 14 -8 M9 -8 Q13 -5 12 1 L8 1 Q10 -3 6 -8", "#b1431a");
    furPath(c, "M2 -7 Q-7 -9 -8 -5 Q-10 0 0 .8 L4 -1 L2 -3 L5 -5Z", cream);
    furPath(c, "M-7 -5 Q-5 -8 1 -6", null, .95, MOKA.pearl);
    c.restore();
    for (const [x, r] of [[-10.2, .08], [-18.4, -.16]]) {
      c.save(); c.translate(x - lift, -1); c.rotate(r);
      furPath(c, "M-5 0 C-5 -6 4 -6 5 -1 C6 3 -5 4 -5 0Z", mokaShade(c, -4, 3, "#fffbee", cream, "#de9860"), 1.25, ink);
      furPath(c, "M-2 2 L-2 .5 M.5 2 L.5 .5", null, .65, "#b46a41");
      c.restore();
    }
  }

  function mokaEye(c, side, open, gazeX, gazeY) {
    c.save();
    c.translate(side * 5.95, .18);
    c.rotate(side * -.09);
    if (open < .1) {
      furPath(c, "M-3.5 -.2 Q-.5 3.1 3.6 -.4", null, 1.42);
      mokaOval(c, -1, -1.65, 1.94, .46, "#ffe398b3", -.15);
    } else {
      c.scale(1, .16 + .84 * ease(open));
      const eye = furPath(c, "M-4 0 C-4 -6.7 3.8 -6.8 4 0 C4 6.4 -4 5.9 -4 0Z",
        mokaShade(c, -4, 4, "#0b393a", "#3aaa80", "#c5ff9b"), 1.3);
      c.clip(eye);
      mokaOval(c, gazeX, gazeY, 2.48, 3.87, "#20152b");
      mokaOval(c, gazeX - 1.1, gazeY - 1.28, 1.3, 1.27, "#ffffff");
      mokaOval(c, gazeX + 1.3, gazeY + 1.62, .59, .54, "#c8ffff");
      mokaOval(c, -1.3, 3.42, 1.3, .46, "#ecffbf", .18);
    }
    c.restore();
  }

  function mokaNoel(c, wobble) {
    c.save(); c.translate(.1, -10.6); c.rotate(.13);
    const white = mokaShade(c, -3, 4, "#fffef3", "#fff4d8", "#e4ae94");
    const red = mokaShade(c, -15, 2, "#ff6651", "#e01b31", "#810c2c");
    c.save(); c.translate(6, -8); c.rotate(wobble);
    furPath(c, "M-5 -4 Q10 -12 15 9 Q10 5 5 6 L-3 5Z", red, 1.5);
    furPath(c, "M1 -4 Q10 -6 12 4 Q9 -2 1 -4", "#ff8b67");
    c.translate(15, 9);
    furPath(c, "M-4 0 Q-4 -4 0 -4 Q4 -4 4 0 Q5 3 2 3 Q0 5 -2 3 Q-5 3 -4 0", white, 1.3);
    mokaOval(c, -1, -1.4, 1.7, 1.2, "#fff");
    c.restore();
    furPath(c, "M-12 0 Q-10 -15 8 -14 Q14 -13 14 -8 Q10 -12 10 .8Z", red, 1.45);
    furPath(c, "M-9 -4 Q-7 -11 4 -12 Q-4 -10 -9 -4", "#ff9f75");
    furPath(c, "M-13 0 Q-12 -4 -8 -3 Q-4 -5 0 -4 Q5 -5 8 -3.4 Q14 -4 13 1 Q13 4 9 3 Q5 4 0 3 Q-6 4 -8 3 Q-14 5 -13 0Z", white, 1.45);
    furPath(c, "M6 -2 L7 -.25 L9 0 L7.5 1 L7.9 2.6 L6 1.8 L4.2 2.6 L4.6 .8 L3 0 L5 -.3Z", "#ffc548", .55, "#914617");
    c.restore();
  }

  function drawCat(c, t) {
    const age = t - moka.poke;
    const dancing = partying(t);
    const beat = dancing ? (t - party.at - PARTY.first) * PARTY.bpm / 60 : 0;
    const watch = dancing ? 0 : moka.window;
    const snack = dancing ? 0 : ease(moka.interest) * (1 - watch);
    const poke = dancing ? 0 : ease(age / .29) * ease((3.1 - age) / .86);
    const awake = dancing ? 1 : Math.max(poke, snack, watch);
    // Les oreilles se tournent d'abord, le cou suit avec un peu de retard.
    const lift = ease((awake - .13) / .81);
    const gaze = watch + snack;
    const breathe = Math.sin(t * 1.94) * (1 - lift * .7);
    const sniffAge = (t - moka.sniffAt) % 4.3;
    const sniff = snack * (sniffAge > .28 && sniffAge < 1 ? Math.max(0, Math.sin((sniffAge - .28) * 17.45)) ** 2 : 0);
    // Moka répond au clignement du chat noir, un peu après lui.
    const blink = watch * ease((moka.meeting - 1.58) / .17) * ease((2.12 - moka.meeting) / .24);
    const noelHat = noel;
    const { ink, cream, stripe } = MOKA;
    c.save();
    c.translate(CAT.x + 11, CAT.y);
    c.scale(1.33, 1.33);
    c.lineJoin = "round"; c.lineCap = "round";
    mokaOval(c, 1, .9, 29, 3.8, "#48112254");
    mokaOval(c, 1, .6, 24, 2.45, "#47122080");
    if (dancing) {
      c.translate(0, -Math.abs(Math.sin(beat * Math.PI)) * 6);
      c.rotate(Math.sin(beat * Math.PI) * .095);
    }
    mokaCoat(c, t, lift, breathe);
    // Le menton repose sur les pattes, puis le museau se tourne vers la vitre ou le goûter.
    const stretch = watch * Math.max(0, 1 - Math.abs(moka.meeting - .22) / .36) ** 2;
    const neck = lift * (8.3 + 3.5 * watch) + .42 * breathe + 1.45 * stretch;
    const tilt = .145 - .21 * lift - .235 * watch - .18 * snack * moka.gaze;
    c.save();
    c.translate(-10.6 + 2.1 * lift + 1.6 * snack + sniff, -13.1 - neck - .75 * sniff);
    c.rotate(tilt);
    if (noelHat && lift > .01) {
      c.save(); c.globalAlpha *= lift;
      furPath(c, "M-9 9 Q0 15 9 9", null, 4, ink);
      furPath(c, "M-9 9 Q0 15 9 9", null, 2.5, "#23965c");
      mokaOval(c, 0, 13, 3.2, 3.2, ink);
      mokaOval(c, 0, 13, 2.35, 2.35, "#ffa625");
      mokaOval(c, -.6, 12.35, 1.25, 1.05, "#fff49e");
      c.restore();
    }
    for (const side of [-1, 1]) {
      if (side > 0 && noelHat) continue;
      const twitch = Math.max(0, Math.cos(t * 1.04 + side * 2)) ** 64;
      c.save(); c.scale(side, 1); c.translate(8, -7);
      c.rotate(.135 + .21 * twitch - .22 * ease(awake * 2.8));
      furPath(c, "M-6 -2 Q2 -13 6 -12 Q9 -11 6 4Z", "#fe9a3e", 1.6);
      furPath(c, "M-2 -2 Q2 -9 5 -9 L5 0Z", "#ad462b");
      furPath(c, "M-.5 -2 Q2 -7 4 -7 L5 1Z", "#ff9f91");
      furPath(c, "M0 0 L1 -4 L3 -2 L4 -3 L5 2Z", cream);
      c.restore();
    }
    const head = furPath(c, "M-14 -2 C-12 -16 10 -17 13 -4 L15 -1 L13.8 -.8 L16 2 L14.3 2 Q14 6 10 8 Q0 14 -11 8 L-15 5 L-13.6 4.6 L-16 2 L-14 1 L-15 -.6 Z",
      mokaShade(c, -13, 10, "#ffd071", "#ff9336", "#d65820"), 1.7);
    c.save(); c.clip(head);
    furPath(c, "M-8 -13 Q-5 -12 -3 -6 Q-8 -8 -9 -12 M-2 -14 Q-2 -7 1 -5 Q3 -10 2 -14 M6 -14 L4 -6 Q8 -7 10 -13", stripe);
    furPath(c, "M-14 -3 L-9 -.5 L-15 -.5 M-16 1 L-10 3 L-15 4 M14 -3 L10 0 L15 -.5 M15 1 L11 2 L15 4", "#bc491e");
    furPath(c, "M-13 6 Q-7 7 -3 3 Q1 -1 4 3 Q8 6 15 4 L12 12 L-10 13Z",
      mokaShade(c, 2, 11, "#fffbe9", cream, "#f5b572"));
    c.restore();
    c.save();
    c.translate(gaze * 1.45, -1.45 * watch - .8 * snack * moka.gaze);
    for (const side of [-1, 1]) {
      const open = side > 0 ? awake : Math.max(poke, watch, dancing ? 1 : 0);
      mokaEye(c, side, open * (1 - blink), .86 * gaze, -watch - snack * moka.gaze);
      mokaOval(c, side * 8.6, 4.1, 2.4, 1.2, "#f47169a1", -.12 * side);
      c.save(); c.scale(side, 1);
      furPath(c, "M9 4 Q14 2 17 2 M9.6 5.3 L16 6.1", null, .68, "#63222d");
      c.restore();
    }
    c.translate(.35 + .55 * sniff, .3 - .5 * sniff);
    furPath(c, "M-1.6 3 Q0 2 1.6 3 Q1.8 3.6 0 4.55 Q-1.8 3.6 -1.6 3Z", "#ed796c", .85);
    furPath(c, "M-2.85 5.35 Q-1.3 7 0 4.55 Q1.35 7 2.85 5.35", null, 1);
    c.restore();
    if (noelHat) mokaNoel(c, .12 * Math.sin(t * 3.9) * awake - tilt * .32);
    c.restore();
    c.restore();
    // Ses notes de musique, pendant la fête.
    if (dancing) {
      c.save();
      c.font = `700 16px ${Art.FONT}`;
      c.textAlign = "center";
      c.lineWidth = 3;
      c.strokeStyle = MOKA.ink;
      for (let k = 0; k < 2; k += 1) {
        const p = (t * 0.5 + k * 0.5) % 1;
        c.globalAlpha = Math.sin(p * Math.PI);
        const nx = CAT.x - 10 + k * 26 + Math.sin(t * 3 + k * 2) * 5;
        const ny = CAT.y - 46 - p * 38;
        c.strokeText(k ? "♫" : "♪", nx, ny);
        c.fillStyle = k ? "#ffd84d" : "#ff9fc0";
        c.fillText(k ? "♫" : "♪", nx, ny);
      }
      c.restore();
    }
    // Les « z » qui montent quand il dort.
    if (awake < 0.1) {
      for (let k = 0; k < 2; k += 1) {
        const p = (t * 0.28 + k * 0.5) % 1;
        c.globalAlpha = Math.sin(p * Math.PI) * 0.9;
        const s = 0.6 + p * 0.6;
        c.drawImage(zGlyph, CAT.x - 12 + p * 10 + Math.sin(t * 2 + k) * 3, CAT.y - 49 - p * 27, 14 * s, 16 * s);
      }
      c.globalAlpha = 1;
    }
  }
  // Une bougie dans son pot de verre : la flamme vacille, la lueur chaude s'étend le soir.
  function candles(c, t, dark) {
    CANDLES.forEach(([x, y], i) => {
      const flick = 0.85 + 0.15 * Math.sin(t * 13 + i * 2) * Math.sin(t * 5.3 + i);
      c.save();
      c.globalCompositeOperation = "lighter";
      shine(c, "255, 170, 90", x, y - 14, 60, (0.12 + 0.22 * dark) * flick, 0.7);
      shine(c, "255, 214, 140", x, y - 14, 18, 0.5 * flick);
      c.restore();
      c.save();
      c.lineWidth = 1.6;
      c.strokeStyle = "#2a1424";
      Art.roundRect(c, x - 5.5, y - 12, 11, 12, 3);
      c.fillStyle = "rgba(255, 196, 130, .55)";
      c.fill();
      c.stroke();
      c.fillStyle = "#fff4dc";
      c.fillRect(x - 4, y - 7, 8, 6);
      c.strokeStyle = "#3a2430";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, y - 7);
      c.lineTo(x, y - 9.5);
      c.stroke();
      c.translate(x + Math.sin(t * 7 + i) * 0.6, y - 9.5);
      c.scale(0.85 + 0.15 * flick, 0.8 + 0.3 * flick);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-3, -3, 0, -9);
      c.quadraticCurveTo(3, -3, 0, 0);
      c.fillStyle = "#ffb43c";
      c.fill();
      c.beginPath();
      c.moveTo(0, -0.5);
      c.quadraticCurveTo(-1.5, -2.5, 0, -5.5);
      c.quadraticCurveTo(1.5, -2.5, 0, -0.5);
      c.fillStyle = "#fff6c8";
      c.fill();
      c.restore();
    });
  }
  // La guirlande : le fil qui pend, les ampoules qui scintillent chacune à son rythme.
  function garland(c, t, dark) {
    GARLANDS.forEach(([x1, y1, x2, y2, sag, n], g) => {
      const at = (k) => {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 + sag * 2;
        const u = 1 - k;
        return [u * u * x1 + 2 * u * k * mx + k * k * x2, u * u * y1 + 2 * u * k * my + k * k * y2];
      };
      c.save();
      c.strokeStyle = "#3a2430";
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag * 2, x2, y2);
      c.stroke();
      for (let i = 0; i < n; i += 1) {
        const [bx, by] = at((i + 0.5) / n);
        const rgb = BULB_COLORS[(i + g) % 3];
        const twinkle = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7 + g * 3);
        c.fillStyle = "#3a2430";
        c.fillRect(bx - 1.5, by, 3, 2.5);
        c.beginPath();
        c.ellipse(bx, by + 5.5, 2.6, 3.4, 0, 0, TAU);
        c.fillStyle = `rgba(${rgb}, ${0.55 + 0.45 * twinkle})`;
        c.fill();
        c.globalCompositeOperation = "lighter";
        shine(c, rgb, bx, by + 5.5, 13, (0.18 + 0.3 * dark) * twinkle);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "source-over";
      }
      c.restore();
    });
  }
  function cosy(c, t, dark, crowd) {
    c.save();
    c.globalCompositeOperation = "lighter";
    shine(c, "255, 186, 110", 340, 610, 190, 0.08 + 0.16 * dark, 0.55);
    c.restore();
    drawCat(c, t);
    candles(c, t, dark);
    garland(c, t, dark);
  }

  // ---------- La vitrine : les pâtisseries vivent ----------

  // Les pâtisseries de l'illustration (x, y, largeur, hauteur) : les croissants et la brioche en haut, les gâteaux
  // en bas. À tour de rôle, l'une se gonfle un peu ; les croissants fument ; des éclats passent sur les glaçages.
  const CASE_ITEMS = [[537, 524, 46, 30], [590, 524, 48, 30], [642, 520, 54, 34], [530, 568, 56, 38], [582, 562, 54, 44], [634, 560, 56, 46]];
  const CASE_GLINTS = [[548, 580], [606, 574], [662, 566], [570, 532], [624, 534], [676, 530]];
  const PASTRIES = ["croissant", "cookie", "muffin", "fraisier", "fondant"];
  function vitrine(c, t) {
    const image = salle();
    if (!image) return;
    c.save();
    c.beginPath();
    c.rect(518, 508, 192, 98);
    c.clip();
    // À tour de rôle, une pâtisserie se gonfle (plus vite quand quelqu'un vient d'en demander une).
    const quick = t - fx.pastry < 3;
    const period = quick ? 0.7 : 2.8;
    const turn = Math.floor(t / period);
    const k = (t - turn * period) / 0.7;
    if (k < 1) {
      const [x, y, w, h] = CASE_ITEMS[turn % CASE_ITEMS.length];
      const s = 1 + 0.08 * Math.sin(k * Math.PI);
      patch(c, image, x, y, w, h, x - (w * (s - 1)) / 2, y - h * (s - 1), w * s, h * s);
    }
    // La chaleur qui monte des croissants.
    c.globalCompositeOperation = "lighter";
    [[560, 526], [614, 526]].forEach(([x, y], i) => {
      for (let n = 0; n < 2; n += 1) {
        const rise = (t * 9 + n * 14 + i * 7) % 28;
        shine(c, "255, 250, 240", x + Math.sin(t * 1.7 + n + i) * 4, y - rise, 7 + rise * 0.2, 0.16 * Math.sin((rise / 28) * Math.PI));
      }
    });
    c.restore();
    // Un éclat qui saute d'un gâteau à l'autre.
    const g = Math.floor(t / 0.9);
    const p = (t - g * 0.9) / 0.9;
    const [gx, gy] = CASE_GLINTS[(g * 5) % CASE_GLINTS.length];
    const size = 5 * Math.sin(p * Math.PI);
    c.save();
    c.strokeStyle = `rgba(255, 255, 255, ${0.9 * Math.sin(p * Math.PI)})`;
    c.lineWidth = 1.6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(gx - size, gy);
    c.lineTo(gx + size, gy);
    c.moveTo(gx, gy - size);
    c.lineTo(gx, gy + size);
    c.stroke();
    c.restore();
  }
  // Une pâtisserie de la carte, en petit (pour celles qui sautent de la vitrine).
  const pastryIcon = (id) => sprite(`pastry-${id}`, 60, 60, (g) => {
    g.scale(2.6, 2.6);
    Art.drawDrink(g, id, 11.5, 21, 1);
  }, 2);

  // La mousse et les miettes suivent la bouche, y compris quand on se retourne.
  const pastryKinds = new Map([
    ["croissant", ["#ffd16a", "#d78029", 2.2]], ["cookie", ["#d18a45", "#43202a", 1.15]],
    ["muffin", ["#f3bf85", "#864424", 1]], ["fraisier", ["#fff1c1", "#e74161", 1.3]],
    ["fondant", ["#73331f", "#3c1820", .85]], ["pain-epice", ["#ac5529", "#ffe4af", 1.5]],
    ["buche", ["#623226", "#f7d8ac", 1.2]], ["etoile-cannelle", ["#e79844", "#fff4d9", 1.8]],
  ]);
  const served = (p, now) => p.drink && !p.drink.carry && now >= (p.drink.ready || 0) && now < p.drink.until;
  const crumbs = [];
  const lastBite = new WeakMap();
  let worldFromCanvas;
  function afterSip(c, x, y, width, drink, now, color) {
    const elapsed = now - drink.at;
    if (drink.carry || !(elapsed >= 7650) || now >= drink.until) return;
    // La bouche touche la tasse à mi-gorgée (7,65 s sur un cycle de 9 s).
    const sinceFirst = (elapsed - 7650) / 1000;
    const age = sinceFirst % 9, bite = Math.floor(sinceFirst / 9);
    if (pastryKinds.has(drink.i)) {
      if (age > .22 || !worldFromCanvas) return;
      if (lastBite.get(drink) === bite || crumbs.length >= 96) return;
      lastBite.set(drink, bite);
      const m = worldFromCanvas.multiply(c.getTransform());
      const mx = (m.a * x + m.c * y + m.e) / K, my = (m.b * x + m.d * y + m.f) / K;
      const [light, dark, flake] = pastryKinds.get(drink.i);
      for (let i = 0; i < 4; i++) {
        const vx = (Math.random() - .5) * 76;
        const crosses = (left, right, y) => {
          if (y <= my) return false;
          const x = mx + vx * Math.sqrt((y - my) / 430);
          return x > left && x < right;
        };
        const floor = crosses(MEZZ.x1, MEZZ.x2, MEZZ.y) ? MEZZ.y
          : crosses(380, 484, 615) ? 615 : crosses(COUNTER.x1, COUNTER.x2, COUNTER.top) ? COUNTER.top : FLOOR_Y;
        crumbs.push({ x: mx, y: my, floor, vx, at: lastT + i * .035,
          color: i % 2 ? dark : light, size: 1.25 + Math.random() * .8, flake });
      }
      return;
    }
    // Une gorgée sur trois. La serviette emporte la mousse de gauche à droite.
    if (bite % 3 !== 0 || age > 3.1) return;
    const wipe = ease((age - 2.28) / .56);
    const lift = ease((age - 2.05) / .26) * ease((3.1 - age) / .3);
    const size = width / 36;
    c.save();
    c.translate(x, y - .5);
    c.scale(size, size);
    c.globalAlpha *= ease(age / .26);
    for (const [dx, dy, r] of [[-5, .2, 1.2], [-3, -.4, 1.9], [-.8, -.6, 1.7], [1.7, -.5, 2], [4, .1, 1.5], [6, -.8, .7]]) {
      const radius = r * ease((dx + 10 - wipe * 20) / 3);
      if (!radius) continue;
      c.beginPath(); c.arc(dx, dy, radius, 0, TAU);
      c.fillStyle = "#fff9e6"; c.fill();
      c.strokeStyle = "#a871504f"; c.lineWidth = .55; c.stroke();
    }
    if (lift > 0) {
      c.globalAlpha *= lift;
      c.translate(-7 + 14 * wipe, 2 + 8 * (1 - lift)); c.rotate(-.27 + .48 * wipe);
      c.fillStyle = "#fff2dd"; c.strokeStyle = "#674432"; c.lineWidth = .95;
      c.beginPath(); c.roundRect(-3.6, -4.5, 7.2, 9.5, 1.4); c.fill(); c.stroke();
      c.fillStyle = "#c4533a"; c.fillRect(-3.2, 2, 6.4, 1);
      c.fillStyle = color || "#ffcc88"; c.strokeStyle = "#30162b"; c.lineWidth = 1.3;
      c.beginPath(); c.ellipse(-1.9, 4.5, 3.5, 2.65, .25, 0, TAU);
      c.fill(); c.stroke();
    }
    c.restore();
  }
  function drawCrumbs(c, t) {
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const p = crumbs[i], age = t - p.at;
      if (age > 2.3 || age < -.2) { crumbs.splice(i, 1); continue; }
      if (age < 0) continue;
      const fall = Math.sqrt(Math.max(0, p.floor - p.y) / 430);
      const dt = Math.min(fall, age), bounce = clamp((age - fall) / .18, 0, 1);
      const y = p.y + 430 * dt * dt - Math.sin(Math.PI * bounce) * 3 / p.flake;
      const x = p.x + p.vx * (dt + .05 * bounce) + 2 * p.flake * Math.sin(14 * dt);
      c.save();
      c.globalAlpha *= ease((2.3 - age) / .55);
      c.translate(x, y); c.rotate(dt * p.vx * .35 + bounce * 1.4);
      c.beginPath(); c.ellipse(0, 0, p.size * p.flake, p.size * .82, 0, 0, TAU);
      c.fillStyle = p.color; c.fill(); c.lineWidth = .65; c.strokeStyle = "#452024aa"; c.stroke();
      c.restore();
    }
  }

  // Un salut par installation. À Noël, le sapin prend la place du tabouret libre.
  let toast = null;
  function refreshments(ctx, crowd, t, now) {
    REGULAR.anim.focus = REGULAR.anim.gazeY = 0;
    let neighbor = null;
    worldFromCanvas = null;
    for (const person of crowd) {
      if (!served(person, now)) continue;
      const { body, drink } = person;
      if (pastryKinds.has(drink.i) || drink.i.startsWith("cappu-")) {
        person.anim.afterSip = afterSip;
        if (pastryKinds.has(drink.i) && now - drink.at >= 7650 && (now - drink.at - 7650) % 9000 < 250) worldFromCanvas ??= ctx.getTransform().inverse();
      }
      const beside = body.sit && body.ground === STOOL;
      const atBar = noel && body.ground === FLOOR && Math.abs(body.x / K - reg.x) < 70 && Math.abs(body.vx) < 8;
      if ((beside || atBar) && !Art.isFood(drink.i) && !(person.anim.asleep > .5)) neighbor ??= person;
    }
    if (!neighbor || reg.state !== "home" || reg.sleep || partying(t)) {
      toast = null;
      return;
    }
    if (toast?.person !== neighbor || toast.drink !== neighbor.drink) {
      toast = { person: neighbor, drink: neighbor.drink, at: t, rang: false };
    }
    const age = t - toast.at;
    if (age < .4 || age > 1.65) return;
    if (!toast.raised) {
      toast.raised = true;
      REGULAR.tchin = now;
      if (!neighbor.tchin || now - neighbor.tchin > 900) neighbor.tchin = now + 110;
    }
    if (!toast.rang && age > .84) {
      toast.rang = true;
      sfx("clink", reg.x, reg.y - 60, .35);
    }
    const glance = ease((age - .4) / .28) * ease((1.65 - age) / .48);
    REGULAR.anim.gazeX = -1;
    REGULAR.anim.gazeY = noel ? glance : 0;
    REGULAR.anim.focus = glance;
  }

  // ---------- La vie à chaque image ----------

  let lastT = 0;
  function life(t, dt, crowd) {
    const now = performance.now();
    scene = sceneAt(t);
    const chatting = scene.kind === "bar" && !scene.off && scene.local > 1 && scene.local < TALK.back;
    // Une commande en cours (le verre se remplit) : la barista va à la machine et le dit.
    let order = null;
    for (const person of crowd) {
      const drink = person.drink;
      if (!drink || !drink.at) continue;
      if (seenDrinks.get(person.id) !== drink.at) {
        const fresh = seenDrinks.has(person.id) || now - drink.at < 4000;
        seenDrinks.set(person.id, drink.at);
        if (fresh && now < (drink.ready || 0) + 400) {
          barista.orderAt = t;
          barista.orderFor = person.name || "";
          // Une pâtisserie : elle file à la vitrine, la pâtisserie saute sur une assiette.
          barista.orderCase = pastryKinds.has(drink.i);
          const seed = `${person.id}-${drink.at}`;
          if (barista.orderCase) {
            fx.pastry = t;
            hop(drink.i, 612, 540, t);
            npcSay("barista", pick(LINES.plate, seed), t);
          } else npcSay("barista", drink.i.startsWith("the") ? `Un thé pour ${person.name || "toi"}.` : pick(LINES.order, seed), t);
        }
      }
      if (now < (drink.ready || 0)) order = person;
    }
    const busy = order || t - barista.orderAt < 3;
    // La nuit, sans commande, elle somnole accoudée au milieu du comptoir ; un client la réveille un moment.
    const doze = !busy && !chatting && dort(BARISTA, t) && t - barista.wokeAt > 12;
    // Une conversation au comptoir : la barista vient près du tabouret de l'habitué (et essuie, sans rien dire).
    const plan = !busy ? (chatting ? { x: 1075, act: "wipe", since: scene.local, key: `talk-${scene.slot}`, quiet: true } : doze ? { x: 905, act: "doze", since: 0, key: "doze" } : routineAt(t)) : barista.orderCase ? { x: 600, act: "case", since: t - barista.orderAt, key: `order-${barista.orderAt}` }
      : { x: 745, act: "pull", since: t - barista.orderAt, key: `order-${barista.orderAt}` };
    const dx = plan.x - barista.x;
    const step = 210 * dt;
    if (Math.abs(dx) > 1.5) {
      barista.x += Math.sign(dx) * Math.min(Math.abs(dx), step);
      barista.d = Math.sign(dx);
      barista.act = null;
    } else {
      barista.act = plan.act;
      barista.since = plan.since;
      if (plan.act && plan.key && plan.key !== barista.key) {
        barista.key = plan.key;
        const sounds = { pull: ["pour", 822, 0.35], froth: ["steam", 735, 0.45], grind: ["grind", 953, 0.5], till: ["kaching", 1047, 0.5] };
        const sound = sounds[plan.act];
        if (sound && !firstFrame) sfx(sound[0], sound[1], 560, sound[2]);
        if (plan.act === "wipe" && !plan.quiet && hash(plan.key) % 3 === 0) npcSay("barista", pick(LINES.barista, plan.key), t);
      }
      if (plan.act === "till") barista.d = 1;
      else if (plan.act === "case") barista.d = -1;
      else if (plan.act) barista.d = plan.x < 800 ? 1 : -1;
    }
    pose(BARISTA, { moving: Math.abs(dx) > 1.5, d: barista.d, speed: 180, dt });
    BARISTA.anim.asleep = nap(BARISTA.anim.asleep, barista.act === "doze", dt);
    // Le poète.
    const before = poet;
    poet = poetAt(t);
    POET.body.time += dt;
    POET.anim.walk += poet.moving ? 140 * dt * 0.052 : 0;
    POET.anim.turn += (poet.d - POET.anim.turn) * Math.min(1, dt * 8);
    POET.anim.breath += dt;
    if (poet.state === "show") {
      const line = Math.floor((poet.since - POET_READY) / 4.4);
      const key = `${poet.lap}-${line}`;
      if (line >= 0 && key !== lastShow && line < poet.poem.length) {
        lastShow = key;
        if (!firstFrame) {
          npcSay("poet", poet.poem[line], t, 4);
          fx.speaker = t;
          if (line === 0) sfx("larsen", 1327, 600, 0.3);
        }
      }
    }
    if (before.state === "show" && poet.state === "walk" && !firstFrame) applause(t);
    if ((before.state === "gone") !== (poet.state === "gone") && !firstFrame) ring(t);
    for (const person of [REGULAR, READER, DEV]) {
      person.body.time += dt;
      person.anim.breath += dt;
    }
    // L'habitué et le développeur vont rejoindre quelqu'un, puis reviennent.
    reg = regularAt(scene);
    dev = devAt(scene);
    const was = rd;
    rd = readerAt(scene);
    if ((was.state === "gone") !== (rd.state === "gone") && !firstFrame) ring(t);
    // La nuit, l'habitué ne rentre pas : il s'endort sur son tabouret.
    reg.sleep = dort(REGULAR, scene.slot * SLOT) && !partying(t);
    REGULAR.anim.asleep = nap(REGULAR.anim.asleep, reg.sleep, dt);
    for (const [person, at] of [[REGULAR, reg], [DEV, dev], [READER, rd]]) {
      person.anim.walk += at.moving ? 140 * dt * 0.052 : 0;
      person.anim.turn += (at.d - person.anim.turn) * Math.min(1, dt * 8);
    }
    // La conversation : une réplique à la fois, chacun son tour.
    const k = lineAt(scene);
    const lineKey = `${scene.slot}-${k}`;
    if (k >= 0 && lineKey !== lastLine) {
      lastLine = lineKey;
      if (!firstFrame) npcSay(speakers[scene.kind][k % 2], scene.lines[k], t, 3.5);
    }
    // Hors conversation, les clients parlent d'eux-mêmes de temps en temps (un à la fois, jamais deux fois
    // la même phrase avant d'avoir tout dit).
    const chat = Math.floor(t / 23);
    if (chat !== Math.floor((t - dt) / 23) && !firstFrame) {
      const who = ["regular", "reader", "dev", "regular", "poet", "barista"][chat % 6];
      const talking = !scene.off && scene.local < TALK.back + 7 && speakers[scene.kind].includes(who);
      if (!talking && !resting(who) && (who !== "poet" || poet.state === "seat")) npcSay(who, deal(LINES[who], who === "regular" ? Math.floor(chat / 6) * 2 + (chat % 6 === 3 ? 1 : 0) : Math.floor(chat / 6)), t);
    }
    // Le développeur tape par petites rafales.
    if (!firstFrame && dev.state === "home" && !partying(t)) {
      const age = bugAge(t);
      if (age >= 1.36 && age - dt < 1.36) sfx("key", DEV_AT[0] + 30, DEV_AT[1], .23);
      if (age >= 2.6 && t % 9 < .27 && Math.floor((t % 9) / .09) !== Math.floor(((t % 9) - dt) / .09)) sfx("key", DEV_AT[0] + 30, DEV_AT[1], .12);
    }
    // Qui tient le micro : ses nouvelles bulles font battre le haut-parleur et réagir la salle.
    if (stage) {
      const person = crowd.find((p) => p.id === stage.id);
      if (!person || !STAGE_FLOOR.includes(person.body.ground) && !(person.body.y < P(STAGE.y) && person.body.x > P(1222) && person.body.x < P(1478))) {
        if (t - stage.at > 4) applause(t);
        stage = null;
      } else {
        const last = person.bubbles?.at(-1);
        if (last && last.at > stage.seen) {
          stage.seen = last.at;
          fx.speaker = t;
          sfx("blip", 1470, 560, 0.3);
          if (t - stage.reacted > 6 && Math.random() < 0.6) {
            stage.reacted = t;
            const who = ["regular", "reader", "dev", "barista"][Math.floor(Math.random() * 4)];
            if (!resting(who)) setTimeout(() => npcSay(who, pick(LINES.react, `${who}-${t}`), lastT), 1200);
          }
        }
      }
    }
    // La fête : tout le monde danse (même ceux qui étaient assis, ou qui dormaient) ; finie, chacun reprend sa place.
    const feast = partying(t);
    if (party && !feast) {
      party = null;
      window.WorldSound?.setKafeParty?.(null);
      say("disque", 1390, 140, "La fête est finie.", t, { dur: 2.6, color: "#ffd98a" });
    }
    for (const who of [BARISTA, REGULAR, READER, DEV, POET]) {
      who.body.dance = feast;
      if (feast) {
        who.body.sit = false;
        who.anim.asleep = 0;
        const now = performance.now();
        who.emote = { e: HAPPY[Math.floor(t / 3.2 + who.id.length) % HAPPY.length], at: now - ((t % 3.2) * 1000), until: now + 500 };
        finale(who, t - party.at, now);
      }
      roundBeer(who, party ? t - party.at : -1, performance.now());
    }
    // La tournée de la maison, au premier refrain (ou en arrivant après) : la barista l'annonce, et le serveur me met une
    // boisson du Kafé en main (une par joueur et par fête ; pas si j'ai déjà quelque chose en main).
    if (feast && t - party.at >= SONG.round && t - party.at < PARTY.len - 10 && roundFor !== party.at) {
      roundFor = party.at;
      if (t - party.at - SONG.round < 4) {
        npcSay("barista", "Tournée générale ! Une bière pour tout le monde !", t, 3.6);
        sfx("clink", barista.x, 560, 0.6);
      }
      Maps.round?.("pression");
    }
    // Le final : le dernier coup du morceau, les applaudissements.
    if (guests && t - guests.at >= SONG.end && finalFor !== guests.at) {
      finalFor = guests.at;
      if (t - guests.at - SONG.end < 3) {
        sfx("boom", 240, 400, 0.5);
        sfx("applause", 700, 600, 0.8);
        say("disque", 1390, 140, "BRAVO !", t, { big: true, dur: 3, color: "#ffd98a" });
      }
    }
    // Le disque.
    const { n: next, since } = recordNow(t);
    if ((next !== record || since !== recordFrom) && !feast) {
      const changed = record >= 0 && next !== record;
      record = next;
      recordFrom = since;
      window.WorldSound?.setRecord?.(record, recordFrom);
      const name = RECORDS[record].name;
      if (changed) say("disque", 1390, 140, name ? `♪ ${name}` : "Le disque est fini.", t, { big: Boolean(name), dur: 2.6, color: "#ffd98a" });
    }
  }
  // Fin d'un passage sur scène : la salle applaudit.
  function applause(t) {
    sfx("applause", 1300, 600, 0.6);
    const clap = window.WorldGestes?.LIST?.findIndex((g) => g?.id === "clap") ?? -1;
    const now = performance.now();
    for (const person of [REGULAR, READER, DEV, BARISTA]) if (clap >= 0) person.gesture = { g: clap, at: now, until: now + 2000 };
    npcSay("regular", pick(LINES.bravo, `bravo-${Math.floor(t)}`), t);
    puff("confetti", 1330, 520, t, { n: 18, spread: 120, vy: -60, life: 2.2, r: 3 });
  }

  // Les particules : vapeur, grains, notes, confettis ; les pâtisseries qui sautent.
  const NOTE_COLORS = ["255, 217, 138", "255, 120, 180", "150, 220, 255", "255, 246, 220"];
  const noteGlyph = (i) => sprite(`note-${i}`, 20, 24, (g) => {
    g.fillStyle = `rgb(${NOTE_COLORS[i % 4]})`;
    g.strokeStyle = "#2a1424";
    g.lineWidth = 1.4;
    g.font = `700 20px ${Art.FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.strokeText(i % 2 ? "♫" : "♪", 10, 12);
    g.fillText(i % 2 ? "♫" : "♪", 10, 12);
  }, 2);
  function drawBits(c, t, dt) {
    for (let i = hops.length - 1; i >= 0; i -= 1) {
      const h = hops[i];
      const age = t - h.at;
      if (age > 1.1) { hops.splice(i, 1); continue; }
      if (age < 0) continue;
      const image = pastryIcon(h.id);
      c.save();
      c.globalAlpha = Math.min(1, (1.1 - age) * 3);
      c.translate(h.x + h.dx * age, h.y - Math.sin(Math.min(1, age / 1.1) * Math.PI) * 110 + age * 80);
      c.rotate(Math.sin(age * 9) * 0.35);
      c.drawImage(image, -30, -30, 60, 60);
      c.restore();
    }
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const p = bits[i];
      const age = t - p.at;
      if (age > p.life || age < -1) { bits.splice(i, 1); continue; }
      if (age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - age / p.life;
      if (p.kind === "steam") {
        c.save();
        c.globalCompositeOperation = "lighter";
        shine(c, "255, 250, 244", p.x, p.y, p.r * (1 + age * 1.6), 0.3 * k);
        c.restore();
      } else if (p.kind === "note") {
        c.save();
        c.globalAlpha = Math.min(1, k * 2, age * 4);
        c.drawImage(noteGlyph(p.hue), p.x + Math.sin(age * 3 + p.hue) * 6 - 6, p.y - 7, 12, 14);
        c.restore();
      } else if (p.kind === "confetti") {
        p.vy += 90 * dt;
        c.save();
        c.globalAlpha = Math.min(1, k * 2);
        c.translate(p.x, p.y);
        c.rotate(age * p.spin);
        c.fillStyle = ["#ff6fa8", "#ffd23e", "#7dd3ff", "#8dff9a"][p.hue];
        c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
        c.restore();
      } else {
        c.fillStyle = `rgba(70, 36, 16, ${k})`;
        c.fillRect(p.x, p.y, p.r, p.r);
      }
    }
  }

  // ---------- La nuit ----------
  // Une carte de lumière calculée une fois (coordonnées de l'image, demi-résolution) : un bleu profond partout, et
  // chaque vraie source du décor y creuse sa flaque chaude. Posée en « multiply » tout à la fin, sur le décor comme
  // sur les personnages : rien n'est repeint, l'illustration garde tous ses traits, et le jour n'y passe jamais.
  const NIGHT_AMBIENT = "rgb(60, 56, 110)";
  const WARM = "255, 190, 122";
  let nightMap = null;
  function buildNightMap() {
    const canvas = document.createElement("canvas");
    canvas.width = 836;
    canvas.height = 471;
    const c = canvas.getContext("2d");
    c.scale(0.5, 0.5);
    c.fillStyle = NIGHT_AMBIENT;
    c.fillRect(0, 0, 1672, 941);
    // La lune entre par la vitrine et par la porte : deux pans froids sur la banquette et le carrelage (peints tout
    // petits puis agrandis, leurs bords s'adoucissent tout seuls).
    const moon = document.createElement("canvas");
    moon.width = 209;
    moon.height = 118;
    const m = moon.getContext("2d");
    m.scale(0.125, 0.125);
    m.fillStyle = "rgb(58, 76, 138)";
    for (const shaft of [[[168, 300], [318, 320], [590, 830], [310, 830]], [[72, 450], [118, 450], [300, 830], [205, 830]]]) {
      m.beginPath();
      shaft.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y)));
      m.fill();
    }
    c.globalCompositeOperation = "lighter";
    c.drawImage(moon, 0, 0, 1672, 941);
    // Dehors : la rue reste lisible, dans un bleu plus clair que la salle.
    c.fillStyle = "rgb(84, 96, 112)";
    c.beginPath();
    glass(c);
    DOOR_GLASS(c);
    archPath(c);
    c.fill();
    // Les suspensions : le cône, la flaque sur ce qu'elles éclairent, le cœur autour de l'ampoule.
    LAMPS.forEach((lamp) => {
      const by = lamp.shade[1] + lamp.shade[3] - 10;
      beam(c, WARM, lamp.x, by, 0, 620, 500, 0.26);
      shine(c, WARM, lamp.x, by, 135, 0.75);
      shine(c, "255, 236, 200", lamp.x, by - 14, 60, 1);
    });
    for (const [x, y, w] of [[337, 760, 300], [435, 770, 300], [1052, 625, 250], [1347, 650, 240]]) shine(c, WARM, x, y, w, 0.42, 0.3);
    // La suspension de la vitrine, le lampadaire de la mezzanine, les appliques, l'ampoule du ventilateur.
    for (const [x, y, w, k] of [[220, 425, 90, 0.8], [1590, 125, 240, 0.8], [1590, 125, 95, 1], [1103, 461, 95, 0.85], [1187, 489, 95, 0.85], [1523, 483, 110, 0.85], [1085, 85, 70, 0.8]]) shine(c, WARM, x, y, w, k);
    shine(c, WARM, 1470, 270, 230, 0.3);
    // L'enseigne éclaire les étagères et le comptoir.
    shine(c, "255, 214, 150", 785, 340, 400, 0.36, 0.7);
    shine(c, "255, 236, 200", 785, 205, 290, 0.6, 0.5);
    c.globalAlpha = 1;
    c.fillStyle = "rgb(255, 238, 206)";
    c.fillRect(604, 152, 362, 110);
    // La vitrine à gâteaux, la machine, le dessus du comptoir.
    shine(c, "255, 214, 150", 615, 560, 190, 0.6, 0.7);
    c.globalAlpha = 1;
    c.fillRect(522, 512, 184, 92);
    shine(c, WARM, 825, 530, 160, 0.36);
    shine(c, WARM, 860, 622, 420, 0.42, 0.12);
    // La bougie et le coin banquette.
    shine(c, "255, 170, 96", 432, 595, 140, 0.7);
    shine(c, "255, 170, 96", 340, 620, 250, 0.32, 0.6);
    // Le projecteur sur le rideau et la scène.
    beam(c, "255, 170, 130", 1313, 415, 0, 310, 400, 0.5);
    shine(c, "255, 190, 150", 1340, 660, 240, 0.42, 0.3);
    // Les fenêtres allumées d'en face et le réverbère restent à pleine lumière.
    c.globalAlpha = 1;
    c.fillStyle = "rgb(255, 255, 255)";
    c.beginPath();
    FACADE_WINDOWS.forEach((w) => w.pane(c));
    c.fill();
    shine(c, "255, 226, 170", 289, 432, 44, 1);
    c.globalAlpha = 1;
    // Les bords de la pièce et le sol du premier plan tombent dans le noir.
    c.globalCompositeOperation = "multiply";
    const round = c.createRadialGradient(836, 430, 480, 836, 430, 1040);
    round.addColorStop(0, "rgb(255, 255, 255)");
    round.addColorStop(1, "rgb(176, 170, 200)");
    c.fillStyle = round;
    c.fillRect(0, 0, 1672, 941);
    const ground = c.createLinearGradient(0, 815, 0, 941);
    ground.addColorStop(0, "rgb(255, 255, 255)");
    ground.addColorStop(1, "rgb(120, 112, 150)");
    c.fillStyle = ground;
    c.fillRect(0, 815, 1672, 126);
    return canvas;
  }
  // Après la carte de lumière : ce qui rayonne vraiment, en douceur, par-dessus tout le monde.
  function nightBloom(c, t, dark) {
    const breathe = 0.95 + 0.05 * Math.sin(t * 1.7);
    c.save();
    c.globalCompositeOperation = "lighter";
    LAMPS.forEach((lamp, i) => {
      const flick = 0.95 + 0.05 * Math.sin(t * 7.3 + i * 2) * Math.sin(t * 2.1 + i);
      shine(c, "255, 214, 150", lamp.x, lamp.shade[1] + lamp.shade[3] - 6, 62, 0.34 * dark * flick);
    });
    shine(c, "255, 214, 150", 785, 205, 250, 0.1 * dark * breathe, 0.55);
    shine(c, "255, 214, 150", 615, 556, 120, 0.12 * dark * breathe, 0.6);
    for (const [x, y, w] of [[220, 432, 44], [1590, 112, 90], [1103, 461, 34], [1187, 489, 34], [1523, 483, 38]]) shine(c, "255, 214, 150", x, y, w, 0.26 * dark * breathe);
    shine(c, "255, 170, 96", 432, 590, 42, 0.3 * dark * (0.86 + 0.14 * Math.sin(t * 9) * Math.sin(t * 3.7)));
    shine(c, "255, 226, 170", 289, 432, 40, 0.3 * dark * breathe);
    c.restore();
  }
  // Le projecteur de la scène, sur qui tient le micro.
  function stageTargets(crowd, t) {
    const targets = [];
    if (poet.state === "show") targets.push({ x: poet.x, y: poet.y, at: t - poet.since });
    const holder = stage && crowd.find((p) => p.id === stage.id);
    if (holder) targets.push({ x: holder.body.x / K, y: holder.body.y / K, at: stage.at });
    return targets;
  }

  // La fête de minuit, par-dessus la salle : une pénombre violette, des projecteurs de couleur qui balaient en
  // mesure, des reflets de boule à facettes, et une pluie de confettis et d'étoiles. Tout suit l'horloge commune
  // (aucun hasard) : chacun voit la même fête.
  const PARTY_RGB = ["255, 90, 170", "255, 210, 62", "110, 210, 255", "140, 255, 150", "190, 130, 255"];
  const frac = (n) => n - Math.floor(n);
  function partyShow(ctx, t) {
    const age = t - party.at;
    const k = Math.min(1, age / 1.2, (PARTY.len - age) / 3);
    if (k <= 0) return;
    const H = Maps.H;
    // Le battement suit le morceau lui-même (et non l'heure) : un grand coup sur chaque temps, un petit sur le contretemps.
    const phase = (age - PARTY.first) * PARTY.bpm / 60;
    const beat = Math.max(0, Math.cos(phase * TAU)) ** 6 + 0.45 * Math.max(0, Math.cos((phase + 0.5) * TAU)) ** 6;
    ctx.save();
    ctx.fillStyle = `rgba(26, 8, 48, ${0.3 * k})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    PARTY_RGB.forEach((rgb, i) => {
      const x = W * (0.1 + 0.2 * i);
      const angle = Math.sin(t * (0.8 + i * 0.17) + i * 2.1) * 0.6;
      const len = H * 1.25;
      const cone = ctx.createLinearGradient(0, 0, 0, len);
      cone.addColorStop(0, `rgba(${rgb}, ${(0.22 + 0.3 * beat) * k})`);
      cone.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.save();
      ctx.translate(x, -12);
      ctx.rotate(angle);
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.lineTo(len * 0.17, len);
      ctx.lineTo(-len * 0.17, len);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    // La boule à facettes : des pastilles de lumière qui glissent sur les murs.
    for (let i = 0; i < 34; i += 1) {
      const x = frac(i * 0.618 + t * 0.045) * W;
      const y = frac(i * 0.381 + Math.sin(t * 0.3 + i) * 0.03) * H;
      const r = 5 + (i % 4) * 2;
      ctx.fillStyle = `rgba(${PARTY_RGB[i % 5]}, ${(0.16 + 0.14 * Math.sin(t * 3 + i * 1.7) ** 2) * k})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.6, r, 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // La pluie : trois confettis pour une étoile.
    ctx.save();
    for (let i = 0; i < 120; i += 1) {
      const u = frac(i * 0.6180339);
      const v = frac(i * 0.7548777);
      const speed = 60 + v * 95;
      const y = (age * speed + u * 977) % (H + 40) - 20;
      // Au début, la pluie descend du plafond ; elle ne surgit pas au milieu de la salle.
      if (age * speed < y) continue;
      const x = frac(u * 7.13 + i * 0.137) * W + Math.sin(age * (1 + v) + i) * 20;
      ctx.save();
      ctx.translate(x, y);
      if (i % 4 === 0) {
        const tw = 0.6 + 0.4 * Math.sin(t * 5 + i);
        const r = (4 + v * 5) * tw;
        ctx.globalAlpha = k;
        ctx.fillStyle = "#fff3a0";
        ctx.strokeStyle = "rgba(255, 190, 60, .9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let b = 0; b < 8; b += 1) {
          const arm = b % 2 ? r * 0.36 : r;
          ctx.lineTo(Math.cos(b * TAU / 8 + age) * arm, Math.sin(b * TAU / 8 + age) * arm);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.95 * k;
        ctx.rotate(age * (2 + v * 4) + i);
        ctx.scale(1, Math.cos(age * (3 + u * 4) + i));
        ctx.fillStyle = ["#ff6fa8", "#ffd23e", "#7dd3ff", "#8dff9a", "#c59bff"][i % 5];
        ctx.fillRect(-4, -2.5, 8, 5);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Passé ce seuil, le projecteur et les petits effets se peignent après la carte de lumière.
  const NIGHT_FRONT = 0.3;
  let frameDt = 0;
  function animate(ctx, t, crowd) {
    congaOthers(crowd, t);
    seasonSync();
    if (noel) onImage(ctx, (c) => fairyAnim(c, t));
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const now = performance.now();
    const dark = night();
    meX = crowd.find((p) => p.isMe)?.body.x ?? meX;
    life(t, dt, crowd);
    watch(crowd, t);
    door(crowd, t);
    street(ctx, t, dt, now, dark);
    temptMoka(crowd, t, dt, now);
    refreshments(ctx, crowd, t, now);
    fireworks(ctx, t);
    const performer = stage ? stage.name : poet.state === "show" ? POET.name : null;
    onImage(ctx, (c) => {
      adjustMic(c);
      fan(c, t);
      lamps(c, t, dark);
      glows(c, t, dark);
      marquee(c, t, performer);
      chalkboard(c);
      clock(c, t);
      drawBell(c, t);
      cupSteam(c, t);
      counterWork(c, t);
      vitrine(c, t);
      cosy(c, t, dark, crowd);
      turntable(c, t);
      speaker(c, t);
      micWaves(c, t);
      if (deep() <= NIGHT_FRONT) spotlight(c, t, stageTargets(crowd, t));
    });
    drawBarista(ctx, now);
    drawRegular(ctx, now);
    drawReader(ctx, t, now);
    drawDev(ctx, t, now);
    drawPoet(ctx, now);
    drawGuests(ctx, t, dt, now);
    // Les habitants de passage (habitants.js) font la fête aussi, tout sourire.
    for (const person of crowd) {
      if (!person.habitant) continue;
      person.body.dance = partying(t);
      roundBeer(person, party ? t - party.at : -1, now);
      if (person.body.dance) person.emote = { e: HAPPY[Math.floor(t / 3.2 + person.id.length) % HAPPY.length], at: now - ((t % 3.2) * 1000), until: now + 500 };
    }
    // Les PNJ assis sur la banquette passent derrière la table et la chaise (les joueurs sont dessinés après).
    if (reg.state === "away" || poet.state === "seat") benchProps(ctx);
    // La nuit, les vapeurs et les mots flottants passent après la carte de lumière (animateFront).
    if (deep() <= NIGHT_FRONT) onImage(ctx, (c) => drawBits(c, t, dt));
    frameDt = dt;
    firstFrame = false;
  }

  // Devant les personnages : ce qui doit les cacher, les bulles, les flèches au-dessus de ma tête.
  function animateFront(ctx, t, crowd) {
    for (const p of crowd) if (p.anim.afterSip === afterSip) p.anim.afterSip = null;
    benchFront(ctx, crowd);
    if (crumbs.length) onImage(ctx, (c) => drawCrumbs(c, t));
    railFront(ctx);
    lampsFront(ctx, crowd, t, night());
    // Pendant la fête de minuit, la salle s'allume : la nuit pèse bien moins.
    const dark = deep() * (1 - 0.7 * guestGlow(t));
    if (dark > 0.01) {
      nightMap ||= buildNightMap();
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = dark;
      ctx.drawImage(nightMap, 0, 0, W, Maps.H);
      ctx.restore();
      onImage(ctx, (c) => {
        nightBloom(c, t, dark);
        if (noel) fairyLights(c, t, dark);
        if (dark > NIGHT_FRONT) {
          spotlight(c, t, stageTargets(crowd, t));
          drawBits(c, t, frameDt);
        }
      });
    }
    // Noël : le sapin et ses guirlandes percent la nuit de la salle.
    if (dark > 0.01) window.WorldNoel?.lightInside?.(ctx, t, performance.now(), Maps.kafe, dark);
    if (partying(t)) partyShow(ctx, t);
    finaleShow(ctx, t);
    bubbles.draw(ctx, t);
    // ↓ sur un siège libre, un objet qui sert, ou devant un client (le comptoir et la vitrine ont la flèche du bar).
    A.hints(ctx, t, crowd, [], (me) => {
      const spot = spotAt(me.body);
      return SEATS.includes(me.body.ground) || KEEPS.includes(me.body.ground)
        || (spot && spot.id !== "bar" && spot.id !== "case" && (spot.id !== "poet" || poet.state === "seat"));
    });
  }

  function paintSky(ctx) {
    seasonSync();
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#7a3b22";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, Maps.H);
    onImage(ctx, (c) => {
      employee(c);
      // « ← LES TOITS » peint sur le carrelage, près de la porte : le bord gauche ramène dans la rue.
      c.save();
      c.translate(150, 818);
      c.transform(1, 0, -0.35, 1, 0, 0);
      Ink.signText(c, "← LES TOITS", 0, 0, { size: 26, color: "#fff2c4", seed: 31, line: 3 });
      c.restore();
    });
  }

  function leave() {
    bits.length = 0;
    hops.length = 0;
    crumbs.length = 0;
    toast = null;
    moka.interest = moka.gaze = 0;
    moka.poke = -9;
    stage = null;
    firstFrame = true;
    present.clear();
  }


  // ---------- Noël : le Kafé décoré, dessiné ----------
  // À Noël (Fete.season), la salle a son propre dessin (salle-noel.webp) : mêmes meubles, mêmes places, des guirlandes
  // partout, une couronne à la place du petit cadre de l'heure, des chaussettes, et un grand sapin devant le bout du
  // comptoir et le bord gauche de la scène. Ce qu'il cache s'en va (le second tabouret, les bocaux, le bord de la
  // scène) ; l'habitué prend le tabouret qui reste ; le micro suit le dessin. L'image montrée fait foi (la
  // géométrie suit), et la salle change d'image en cours de route si la saison change.
  const SALLE_SRC = "/assets/monde/kafe/salle.webp?v=3";
  const NOEL_SRC = "/assets/monde/kafe/salle-noel.webp?v=3";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /salle-noel/.test(image?.src || "");
  let noel = false;
  let swaps = null;
  function seasonSwaps() {
    const list = [];
    const set = (target, values) => {
      if (!target) return;
      for (const [key, value] of Object.entries(values)) list.push([target, key, target[key], value]);
    };
    const off = { x1: -9999, x2: -9998 };
    const moveX = (points, from, to) => points.forEach((point) => { if (point[0] === from) set(point, { 0: to }); });
    // Derrière le sapin : plus de bocaux, de bout de comptoir, de second tabouret ni de bord gauche de scène.
    for (const surface of [COUNTER_JARS, COUNTER_END, JARS_TOP, STAGE_FLOOR[0]]) set(surface, off);
    // L'habitué s'assoit sur le tabouret qui reste (il n'est plus libre).
    set(STOOL_REGULAR, { x1: STOOL.x1, x2: STOOL.x2 });
    set(STOOL, off);
    set(REG_STOOL, { 0: 972 });
    for (const points of [REG_PATH, REG_BACK]) {
      moveX(points, 1140, 972);
      moveX(points, 1150, 985);
    }
    set(FLOOR_SPOTS.find((spot) => spot.id === "bar"), { x2: 940 });
    set(FLOOR_SPOTS.find((spot) => spot.id === "regular"), { x1: 940, x2: 1012 });
    set(BAR, { x2: P(940) });
    // Le micro et la scène : un peu plus à droite ; le poète y monte au bord du sapin.
    set(MIC, { x1: P(1306), x2: P(1374) });
    set(STAGE_FLOOR[2], { x1: P(1374) });
    set(STAGE, { mic: 1340 });
    for (const points of [POET_PATH, BACKWARD]) {
      moveX(points, 1236, 1288);
      moveX(points, 1262, 1314);
    }
    // La machine à café est dessinée un rien plus bas : on marche sur ses tasses, pas au-dessus.
    set(MACHINE_TOP, { y1: P(470), y2: P(470) });
    // Les deux appliques du pilier sont derrière le sapin : leur lueur devient celle du sapin.
    set(GLOWS, { 2: [1165, 480, 70], 3: [1165, 640, 80] });
    return list;
  }
  function setSeason(on) {
    if (on === noel) return;
    noel = on;
    swaps ||= seasonSwaps();
    for (const [target, key, base, winter] of swaps) target[key] = on ? winter : base;
    // Ce qui est découpé dans l'image se refait sur la nouvelle.
    for (const cache of [sprites, walls, cuts, wallCuts]) cache.clear();
    nightMap = null;
    fairy = null;
  }
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = salle();
    setSeason(image ? isNoelImage(image) : want);
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const next = new Image();
    next.onload = () => {
      swapping = false;
      const map = Maps.kafe;
      if (!map.img || wantNoel() !== want) return;
      map.img.salle = next;
      window.dispatchEvent(new Event("monde:repaint"));
    };
    next.onerror = () => {
      swapping = false;
      swapFailed = performance.now();
    };
    next.src = want ? NOEL_SRC : SALLE_SRC;
  }

  // La nuit, les guirlandes dessinées (petites ampoules blanc chaud) et le sapin percent le noir : leurs pixels
  // clairs, repris de l'image, repeints par-dessus la nuit, et un petit halo qui scintille sur chacune.
  // [x, y, w, h] : le plafond, la guirlande de la vitrine, les couronnes, le comptoir, la mezzanine, l'escalier, le sapin.
  const FAIRY_ZONES = [[0, 0, 1672, 175], [0, 40, 380, 300], [40, 400, 130, 150], [365, 305, 95, 95], [490, 615, 545, 95], [1075, 225, 540, 130], [1500, 220, 172, 560], [1030, 315, 280, 405]];
  const FAIRY = (r, g, b) => r > 238 && g > 205 && b > 90 && b < 232;
  const TREE_ZONE = 7;
  // Pas de halo sur le ventilateur, la lampe sur pied, la fenêtre en arc, l'étoile du sapin, ni le reflet de la vitrine.
  const FAIRY_SKIP = [[1055, 55, 70, 45], [1545, 60, 100, 110], [1180, 150, 80, 75], [1138, 292, 50, 50], [105, 295, 90, 55]];
  let fairy = null;
  function buildFairy(image) {
    const s = pixels(image);
    const pieces = [];
    const spots = [];
    FAIRY_ZONES.forEach(([x, y, w, h], zone) => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * s);
        canvas.height = Math.round(h * s);
        const g = canvas.getContext("2d", { willReadFrequently: true });
        g.drawImage(image, x * s, y * s, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        const data = g.getImageData(0, 0, canvas.width, canvas.height);
        const px = data.data;
        // Dans le sapin, les boules colorées brillent aussi (vives et saturées).
        const keep = zone === TREE_ZONE ? (r, gr, b) => FAIRY(r, gr, b) || (Math.max(r, gr, b) > 215 && Math.max(r, gr, b) - Math.min(r, gr, b) > 110) : FAIRY;
        for (let i = 0; i < px.length; i += 4) if (!keep(px[i], px[i + 1], px[i + 2])) px[i + 3] = 0;
        g.putImageData(data, 0, 0);
        pieces.push({ canvas, x, y, w, h });
        const cell = Math.max(2, Math.round(8 * s));
        for (let cy = 0; cy < canvas.height; cy += cell) {
          for (let cx = 0; cx < canvas.width; cx += cell) {
            let n = 0;
            for (let j = cy; j < Math.min(canvas.height, cy + cell); j += 1) {
              for (let i = cx; i < Math.min(canvas.width, cx + cell); i += 1) if (px[(j * canvas.width + i) * 4 + 3]) n += 1;
            }
            const sx = x + (cx + cell / 2) / s;
            const sy = y + (cy + cell / 2) / s;
            if (FAIRY_SKIP.some(([kx, ky, kw, kh]) => sx >= kx && sx < kx + kw && sy >= ky && sy < ky + kh)) continue;
            if (n >= cell * cell * 0.25) spots.push({ x: sx, y: sy, i: spots.length });
          }
        }
      } catch {}
    });
    return { pieces, spots };
  }
  // À minuit, les ampoules du dessin reviennent par-dessus la nuit : un calque fait à l'avance (lumieres-noel.webp, la
  // salle de Noël où l'on n'a gardé que chaque ampoule des guirlandes, de l'enseigne et du sapin, dans un disque fondu,
  // sans le feuillage ni le mur autour), posé d'un bloc ; puis le halo de chaque ampoule, qui scintille.
  const LIGHTS_SRC = "/assets/monde/kafe/lumieres-noel.webp?v=1";
  const NO_PIECES = [];
  let lightsImage = null;
  function litLayer() {
    if (!lightsImage) {
      lightsImage = new Image();
      lightsImage.src = LIGHTS_SRC;
    }
    return lightsImage.complete && lightsImage.naturalWidth ? lightsImage : null;
  }
  function fairyLights(c, t, dark) {
    const image = salle();
    if (!image) return;
    fairy ||= buildFairy(image);
    const alpha = Math.min(1, dark * 1.3);
    const layer = litLayer();
    if (layer) {
      c.save();
      c.globalAlpha = alpha;
      c.drawImage(layer, 0, 0, 1672, (1672 * layer.naturalHeight) / layer.naturalWidth);
      c.restore();
    }
    c.save();
    c.globalCompositeOperation = "lighter";
    // L'étoile du sapin.
    shine(c, "255, 226, 140", 1162, 322, 60, 0.5 * dark);
    c.restore();
    fairy.anim ||= window.NoelDeco?.fairyBulbs(fairy.spots, 8, 1672);
    window.NoelDeco?.fairyFront(c, fairy.anim, NO_PIECES, alpha, dark);
  }
  // Derrière les joueurs, les guirlandes vivent toute la journée (NoelDeco.fairy : le programme du boîtier, les
  // ampoules qui s'éteignent et qui brillent) ; à minuit, fairyLights les rallume par-dessus la nuit de la salle.
  function fairyAnim(c, t) {
    const image = salle();
    if (!image || !window.NoelDeco) return;
    fairy ||= buildFairy(image);
    fairy.anim ||= window.NoelDeco.fairyBulbs(fairy.spots, 8, 1672);
    window.NoelDeco.fairy(c, fairy.anim, t, 0, 1);
  }

  Maps.define({
    id: "kafe",
    name: "Kafé Chez Kaf",
    // Le carnet (H) : ce qu'on peut faire ici.
    tips: [
      "↓ devant le comptoir : la carte du Kafé. ↓ devant la vitrine : les pâtisseries.",
      "↓ devant les clients (le poète, l'habitué, le lecteur, le développeur) : ils te répondent.",
      "↓ au micro, sur la scène : à toi la scène, la salle réagit.",
      "↓ devant la platine, sur la mezzanine : un autre disque.",
      "↓ pour t'asseoir : banquette, chaises, tabourets, canapé, bord de la scène…",
      "On dit qu'il se passe quelque chose ici, juste après minuit.",
    ],
    indoor: true,
    // La chenille : un joueur collé à la tête ou au dernier, au refrain, la suit tout seul.
    keys: congaKeys,
    spawn: { x: P(150), y: P(FLOOR_Y), d: 1 },
    walls: [P(DOOR.x), W - 14],
    surfaces,
    depth: () => SCALE,
    bar: BAR,
    exits: [
      // La porte vitrée, à gauche : on ressort devant le Kafé, dans la rue des Toits.
      { side: "left", to: "toits", spawn: { x: P(1352), y: P(824), d: 1 } },
    ],
    paintSky,
    animate,
    animateFront,
    // La fête de minuit, lancée par quelqu'un du lieu (at : l'heure du serveur), ou déjà en cours quand j'arrive.
    onShare(o, s, at, person, t) {
      if (o === "fete" && s.on) startParty(at, t);
      if (o === "disque" && RECORDS[s?.n]?.name && Number.isFinite(at)) start = { n: s.n, at };
    },
    // En arrivant : la fête en cours, et le dernier disque posé (et quand).
    shared(props, t) {
      const fete = props.fete;
      if (fete?.s?.on) startParty(fete.at / 1000, t);
      const disque = props.disque;
      start = RECORDS[disque?.s?.n]?.name && Number.isFinite(disque?.at) ? { n: disque.s.n, at: disque.at / 1000 } : { n: BASE_DISCS[0], at: 0 };
      putRecordNow(t);
    },
    leave,
    // Le disque qui tourne à l'instant t (secondes de l'horloge commune) : sound.js le lit directement, même onglet caché.
    record: (t) => recordNow(t),
  });
  // L'image, relue à chaque chargement : la salle de l'année ou celle de Noël, selon la saison du moment.
  Object.defineProperty(Maps.kafe, "art", { enumerable: true, configurable: true, get: () => ({ salle: wantNoel() ? NOEL_SRC : SALLE_SRC }) });
})();
