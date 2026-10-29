/* Le Kafé Chez Kaf — derrière la porte du Kafé, sur les Toits (↓ devant elle pour entrer ; ici, marcher contre la
   porte vitrée, à gauche, ramène dans la rue). Le décor est une illustration (assets/monde/kafe/salle.webp) ; tout
   ce qui bouge est posé par-dessus, réglé sur l'heure commune (la même chez tout le monde).
   Le carrelage est en 2,5D légère (physics.js, zone walk auto, comme le Supermarché) : ← / → vont de côté, ↑ / ↓
   vers le comptoir ou vers l'écran, on grandit un peu devant, et l'on bute contre le pied des meubles. Sauter
   contre un meuble fait un vrai saut : on monte sur le décor (banquette, chaises, tables, tabourets, comptoir,
   scène, escalier). Le haut se joue en plateformes : la mezzanine, l'escalier, l'enseigne, les étagères, les lampes.
   Ce qui sert (la flèche jaune le dit) :
   - ↑ contre le comptoir : la carte du Kafé (map.bar, menu « kafe » : kafé serré, thé à la menthe, payés en
     Kafpoints) ; la barista lâche ce qu'elle fait et le prépare à la machine. Assis sur le tabouret libre, aussi ;
   - ↑ contre la vitrine à pâtisseries : le rayon du Kafé (inventaire.js), croissant, fraisier, muffin… ;
   - ↑ contre les clients (le lecteur, le développeur, le poète, l'habitué) : ils répondent ;
   - ↓ au micro, sur la scène : on est sur scène (larsen, projecteur, son nom sur l'enseigne, le haut-parleur bat
     à chaque bulle, la salle réagit) et l'on est applaudi en descendant ;
   - ↓ sur la mezzanine, devant la platine : un autre disque (jazz, bossa, lo-fi, puis le silence) ;
   - ↓ sur le comptoir devant la machine (un jet de vapeur), sur les tasses du haut, devant les bocaux (le
     couvercle saute) ; s'asseoir (↓) sur la banquette, la chaise et le tabouret libres, les tables, le bord de la
     scène, le tabouret du poète, la rambarde, le canapé, l'enseigne ; une lampe se balance quand on y atterrit.
   La vie du Kafé : la barista va de la machine au moulin, à la caisse et à la vitrine (et court à la machine quand
   quelqu'un commande) ; l'habitué sirote au comptoir, le lecteur tourne les pages de L'Immigré, le développeur
   tape (et trouve un bug), le poète monte au micro toutes les quatre minutes ; des passants et un chat passent
   derrière la vitrine, qui suit l'heure (la nuit, les fenêtres d'en face s'allument). Le ventilateur tourne,
   l'enseigne clignote et dit ce qui se passe, l'ardoise donne la carte, le petit cadre donne l'heure.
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
  // Le bord de devant du carrelage (au-delà, le muret de pierre).
  const FRONT = 832;
  // Le fond du carrelage suit le pied des meubles : la banquette et ses tables, le comptoir (les deux tabourets
  // avancent), la scène, puis le pied de l'escalier.
  const BACK = [[96, 790], [104, 770], [150, 768], [470, 762], [490, 755], [930, 755], [936, 780], [1010, 780], [1016, 755],
    [1098, 755], [1104, 780], [1178, 780], [1184, 755], [1212, 755], [1222, 724], [1472, 724], [1480, 768], [1672, 768]];
  // Le sol où l'on retombe d'un saut : ce même contour.
  const floors = path(BACK, { solid: true });
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const backAt = (x) => lerpLine(BACK, x);
  // La taille selon la profondeur : un peu plus grand devant (les meubles sont dessinés grands).
  const scaleAt = (y) => 1.1 + 0.18 * clamp((y - 724) / (FRONT - 724), 0, 1);
  const ZONE = {
    x1: P(DOOR.x), x2: W - 14, y1: P(722), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x) => P(backAt(x / K)),
    scale: (y) => scaleAt(y / K),
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  // Contre le fond (le pied des meubles), à l'arrêt d'un petit bond.
  const atBack = (body) => body.aisle && !body.hop && laneOf(body) <= P(backAt(body.x / K)) + 1.5;

  // La banquette : le lecteur occupe le bout gauche, le poète le bout droit (on s'y pose, on ne s'y assoit pas).
  const BENCH_READER = span(168, 214, 650);
  const BENCH = span(214, 470, 650, { seat: true });
  const BENCH_POET = span(470, 514, 650);
  const BENCH_BACK = span(170, 512, 563);
  // La première chaise est au développeur ; la seconde est libre.
  const CHAIR_DEV = span(216, 292, 676);
  const CHAIR = span(370, 447, 676, { seat: true });
  const TABLES = [span(244, 352, 616, { seat: true }), span(380, 484, 610, { seat: true })];
  const COUNTER = { x1: 505, x2: 1215, top: 616 };
  const COUNTER_MACHINE = span(724, 930, COUNTER.top, { keep: true });
  const COUNTER_JARS = span(1090, 1196, COUNTER.top, { keep: true });
  const COUNTER_TOP = [span(505, 724, COUNTER.top), COUNTER_MACHINE, span(930, 1090, COUNTER.top), COUNTER_JARS, span(1196, 1215, COUNTER.top)];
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
  // La mezzanine : la platine au milieu (↓ pour changer de disque).
  const MEZZ = { y: 323, x1: 1079, x2: 1515 };
  const DECK = span(1322, 1442, MEZZ.y, { keep: true });
  const MEZZ_FLOOR = [span(MEZZ.x1, 1322, MEZZ.y), DECK, span(1442, MEZZ.x2, MEZZ.y)];
  const RAIL = span(1128, 1500, 238, { seat: true });
  const SOFA = span(1420, 1505, 292, { seat: true });
  // L'escalier en deux volées qui se rejoignent au palier, à droite.
  const LANDING = { x: 1650, y: 535 };
  const FLIGHTS = [
    { x1: P(1478), y1: P(748), x2: P(LANDING.x), y2: P(LANDING.y + 1), stairs: true },
    { x1: P(1514), y1: P(324), x2: P(LANDING.x), y2: P(LANDING.y - 1), stairs: true },
  ];
  // Les suspensions : le point d'accroche du cordon (x, top) et l'abat-jour (x, y, w, h) qui se balance.
  const LAMPS = [
    { x: 337, top: 124, shade: [290, 122, 94, 64] },
    { x: 431, top: 146, shade: [378, 144, 104, 90] },
    { x: 1052, top: 152, shade: [1004, 150, 96, 64] },
    { x: 1347, top: 92, shade: [1310, 90, 74, 54] },
  ];
  const LAMP_TOPS = LAMPS.map((l) => span(l.x - 20, l.x + 20, l.top));

  const SEATS = [BENCH, CHAIR, ...TABLES, STOOL, MARQUEE_TOP, STAGE_FLOOR[0], STAGE_FLOOR[2], STAGE_STOOL, RAIL, SOFA];
  const KEEPS = [COUNTER_MACHINE, COUNTER_JARS, MACHINE_TOP, MIC, DECK];
  const surfaces = [
    ...floors, BENCH_READER, BENCH, BENCH_POET, BENCH_BACK, CHAIR_DEV, CHAIR, ...TABLES,
    ...COUNTER_TOP, CASE_TOP, MACHINE_TOP, GRINDER_TOP, REGISTER_TOP, JARS_TOP, STOOL, STOOL_REGULAR,
    ...SHELVES, CHALK_TOP, MARQUEE_TOP, BEAM, ...LAMP_TOPS,
    ...STAGE_FLOOR, STAGE_STOOL, SPEAKER, ...MEZZ_FLOOR, RAIL, SOFA, ...FLIGHTS,
  ];

  // Le comptoir où l'on commande : contre lui au fond du carrelage (un peu de marge pour ne pas fermer la carte
  // au moindre pas), ou assis sur le tabouret libre. Le kafé part du groupe du milieu de la machine.
  const BAR = {
    x1: P(720), x2: P(1100), top: P(COUNTER.top), tap: P(822), nozzle: P(556), slide: [P(740), P(1090)], menu: "kafe",
    reach: (body) => (body.aisle ? laneOf(body) <= P(backAt(body.x / K)) + 30 : body.ground === STOOL),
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

  const BARISTA = npc("barista", "Kafette", { c: 8, e: 1, h: 8, p: persoOf(6) });
  const REGULAR = npc("habitue", "L'habitué", { c: 9, e: 2, h: 2, p: persoOf(1) });
  const READER = npc("lecteur", "Monsieur Gazette", { c: 3, e: 0, h: 4, p: persoOf(4) });
  const DEV = npc("dev", "Kafdev", { c: 10, e: 1, h: 1, p: persoOf(5) });
  const POET = npc("poete", "Le Poète", { c: 5, e: 2, h: 3, p: persoOf(3) });
  // L'habitué ne lâche jamais sa tasse.
  REGULAR.drink = { i: "cafe", at: performance.now(), until: performance.now() + 1e10, ready: 0 };

  const LINES = {
    barista: ["Un kafé ?", "On ne s'assoit pas sur le comptoir.", "La machine siffle. C'est normal.", "Le fraisier est frais. Presque.", "Les pourboires, c'est en Kafpoints."],
    order: ["Un kafé, ça marche.", "Ça arrive.", "La machine chauffe.", "Tout de suite."],
    regular: ["Comme d'habitude.", "Je viens ici depuis l'ouverture.", "Le kafé était meilleur avant.", "Ne touche pas à mon tabouret.", "Le poète va encore lire. Courage.", "Je ne rentre jamais chez moi."],
    reader: ["Rien de neuf dans le journal.", "Encore un article sur Kafkalino.", "Les nouvelles sont froides. Comme le kafé.", "Chut. Je lis.", "Il y a ton nom en page trois."],
    dev: ["Ça compile.", "Ça marche chez moi.", "Qui a touché à la prod ?", "Je code le Kafmonde. J'essaie.", "Ne regarde pas mon écran."],
    poet: ["Hmm. Une rime en -kaf…", "Ce soir, je lis.", "Ne me dérange pas, j'écris.", "Tu veux un poème ? Attends ton tour."],
    taken: ["C'est pris.", "Place occupée.", "Pousse-toi.", "Il y a quelqu'un, là."],
    react: ["Mmh.", "Profond.", "Encore !", "Je n'ai rien compris. J'aime bien.", "Chut, j'écoute.", "Pas mal."],
    bravo: ["Bravo.", "Pas mal.", "Encore !", "Je n'écoutais pas. Bravo."],
  };
  const POEMS = [
    ["Le kafé refroidit.", "Personne ne le boit.", "Il attend, comme moi.", "Le ventilateur tourne.", "Merci. N'applaudissez pas."],
    ["Une tasse, une table.", "Une chaise vide en face.", "Elle était là hier.", "Elle sera là demain.", "C'est tout. Merci."],
    ["Kafkalino m'a dit…", "« Ne monte pas sur scène. »", "Je suis monté.", "Il n'a rien dit.", "Bonne soirée."],
    ["La nuit, sur les Toits,", "les chats savent tout.", "Les pigeons aussi.", "Moi, je sais le kafé.", "Fin."],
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
  const barista = { x: 745, d: 1, act: null, since: 0, key: "", orderAt: -9, orderFor: "" };

  // Le poète : assis au bout de la banquette, il monte au micro toutes les quatre minutes (heure commune).
  const POET_PERIOD = 240;
  const POET_GO = 196;
  const POET_SEAT = [490, 650];
  const POET_MIC = [1314, STAGE.y];
  // Le trajet aller : [x, y, durée jusqu'au point suivant, saut ?].
  const POET_PATH = [[POET_SEAT[0], POET_SEAT[1], 0.6, true], [520, 792, 6, false], [1236, 792, 0.7, true], [1262, STAGE.y, 0.6, false], [POET_MIC[0], POET_MIC[1]]];
  const POET_TRIP = POET_PATH.slice(0, -1).reduce((sum, point) => sum + point[2], 0);
  const POET_SHOW = 22;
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
  function poetAt(t) {
    const lap = Math.floor(t / POET_PERIOD);
    const local = t - lap * POET_PERIOD;
    const poem = POEMS[lap % POEMS.length];
    if (local < POET_GO) return { state: "seat", x: POET_SEAT[0], y: POET_SEAT[1], d: -1, lap, poem };
    const go = local - POET_GO;
    if (go < POET_TRIP) return { state: "walk", ...along(POET_PATH, go), lap, poem };
    if (go < POET_TRIP + POET_SHOW) return { state: "show", x: POET_MIC[0], y: POET_MIC[1], d: 1, since: go - POET_TRIP, lap, poem };
    const back = go - POET_TRIP - POET_SHOW;
    if (back < POET_TRIP) return { state: "walk", ...along(BACKWARD, back), lap, poem };
    return { state: "seat", x: POET_SEAT[0], y: POET_SEAT[1], d: -1, lap, poem };
  }
  const poetScale = (p) => (p.state === "seat" || p.state === "show" || p.y < 700 ? scaleAt(backAt(p.x)) : scaleAt(p.y));
  let poet = poetAt(0);

  // Les passants, derrière la vitrine : un toutes les 13 s, parfois un chat.
  const PASSERS = [
    npc("passant-0", "", { c: 0, e: 0, h: 2, p: persoOf(0) }),
    npc("passant-1", "", { c: 1, e: 1, h: 9, p: persoOf(2) }),
    npc("passant-2", "", { c: 4, e: 2, h: 0, p: persoOf(4) }),
    npc("passant-3", "", { c: 7, e: 0, h: 12, p: persoOf(5) }),
    npc("passant-4", "", { c: 11, e: 1, h: 3, p: persoOf(6) }),
  ];
  const STREET = { y: 557, x1: 150, x2: 336, slot: 13, s: 0.36 };

  // ---------- Ce qui se passe (heure commune, ou gestes vus chez tout le monde) ----------

  const fx = { steam: -9, cups: -9, jar: -9, till: -9, marquee: -9, speaker: -9, bug: -9 };
  const lampKick = LAMPS.map(() => ({ at: -9, amp: 0, dir: 1 }));
  // Sur scène : qui tient le micro (un joueur), depuis quand, et ses bulles déjà vues.
  let stage = null;
  let lastShow = "";
  // Le disque : il change tout seul toutes les quinze minutes, ou quand on appuie sur ↓ devant la platine.
  const RECORDS = [
    { name: "JAZZ DU KAFÉ", bpm: 96 },
    { name: "BOSSA KAFKALINO", bpm: 120 },
    { name: "LO-FI POUR RÊVER", bpm: 74 },
    { name: null, bpm: 0 },
  ];
  let changes = 0;
  let record = -1;
  const recordAt = (t) => (Math.floor(t / 900) + changes) % RECORDS.length;
  const seenDrinks = new Map();
  const talked = new Map();
  const present = new Set();
  let firstFrame = true;
  let bell = { at: -9 };

  // ---------- L'heure et le dehors ----------

  const night = () => A.night();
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
  const DRINK_OF_DAY = ["KAFÉ SERRÉ", "THÉ À LA MENTHE"];
  const CAKE_OF_DAY = ["CROISSANT", "FRAISIER"];
  const dayIndex = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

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

  // Un petit chat noir qui trottine sur le trottoir d'en face.
  function cat(c, x, y, d, t) {
    c.save();
    c.translate(x, y);
    c.scale(d, 1);
    const step = Math.sin(t * 12);
    c.fillStyle = "#1d1626";
    c.strokeStyle = "#1d1626";
    c.lineCap = "round";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, -7, 9, 4.5, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(9, -11, 4, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(7, -14);
    c.lineTo(7.5, -18);
    c.lineTo(10, -14.5);
    c.moveTo(10, -14.5);
    c.lineTo(12, -17.5);
    c.lineTo(12.5, -13);
    c.fill();
    c.beginPath();
    c.moveTo(-8, -8);
    c.quadraticCurveTo(-15, -12 + step, -12, -19);
    c.stroke();
    c.beginPath();
    c.moveTo(-5, -4);
    c.lineTo(-5 + step * 2, 0);
    c.moveTo(5, -4);
    c.lineTo(5 - step * 2, 0);
    c.stroke();
    c.fillStyle = "#ffe066";
    c.fillRect(10, -12, 1.6, 1.6);
    c.restore();
  }

  // La rue derrière la vitrine : les passants, la nuit qui tombe, les fenêtres d'en face, le réverbère.
  function street(ctx, t, dt, now, dark) {
    const image = salle();
    const slot = Math.floor(t / STREET.slot);
    ctx.save();
    ctx.scale(K, K);
    glass(ctx);
    ctx.clip();
    ctx.scale(1 / K, 1 / K);
    for (const k of [slot - 1, slot]) {
      const age = t - k * STREET.slot - 1;
      const h = hash(`rue-${k}`);
      const d = h % 2 ? 1 : -1;
      const speed = 24 + (h >> 3) % 14;
      const x = d > 0 ? STREET.x1 - 20 + age * speed : STREET.x2 + 20 - age * speed;
      if (age < 0 || x < STREET.x1 - 30 || x > STREET.x2 + 30) continue;
      if (h % 7 === 3) {
        onImage(ctx, (c) => cat(c, x, STREET.y, d, t));
        continue;
      }
      const person = PASSERS[(h >> 5) % PASSERS.length];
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
        c.fillStyle = `rgba(14, 18, 62, ${0.62 * dark})`;
        c.fill();
      }
      if (warm > 0.02) {
        c.fillStyle = `rgba(255, 128, 70, ${0.16 * warm})`;
        c.fill();
      }
      c.restore();
      if (dark > 0.05) {
        c.save();
        c.globalCompositeOperation = "lighter";
        const flick = 0.92 + 0.08 * Math.sin(t * 3.1);
        c.fillStyle = `rgba(255, 196, 92, ${0.55 * dark})`;
        c.fillRect(181, 484, 24, 34);
        c.fillRect(81, 481, 24, 31);
        if (Math.sin(t * 0.05) > -0.3) c.fillRect(240, 498, 20, 46);
        shine(c, "255, 214, 120", 289, 429, 46, 0.75 * dark * flick);
        shine(c, "255, 214, 120", 289, 556, 34, 0.35 * dark * flick, 0.3);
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
    if (!image) return;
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
  function lamps(c, t, dark) {
    const image = salle();
    if (!image) return;
    LAMPS.forEach((lamp, i) => {
      const [x, y, w, h] = lamp.shade;
      const angle = lampAngle(i, t);
      c.save();
      c.translate(lamp.x, lamp.top);
      c.rotate(angle);
      c.scale(1.03, 1.03);
      patch(c, image, x, y, w, h, x - lamp.x, y - lamp.top, w, h);
      c.restore();
      // La lumière suit l'abat-jour : un halo sous l'ampoule et un cône très doux vers le sol.
      const bulbY = y + h - 10 - lamp.top;
      const bx = lamp.x - Math.sin(angle) * bulbY;
      const by = lamp.top + Math.cos(angle) * bulbY;
      const flick = 0.94 + 0.06 * Math.sin(t * 7.3 + i * 2) * Math.sin(t * 2.1 + i);
      c.save();
      c.globalCompositeOperation = "lighter";
      shine(c, "255, 206, 120", bx, by, 54, (0.32 + 0.22 * dark) * flick);
      beam(c, "255, 214, 140", bx, by, angle, 330, 220, (0.07 + 0.08 * dark) * flick);
      c.restore();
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
  // Ce que dit l'enseigne : qui est sur scène, sinon un message toutes les 6 s.
  function marqueeMessages() {
    const hour = Math.floor(hourNow());
    const [hh, mm] = clockText();
    const day = dayIndex();
    return [
      "KAFÉ CHEZ KAF",
      `BOISSON DU JOUR : ${DRINK_OF_DAY[day % 2]}`,
      hour >= 21 || hour < 2 ? "OPEN MIC EN COURS" : "OPEN MIC CE SOIR · 21 H",
      `IL EST ${hh}:${mm}`,
      `PÂTISSERIE DU JOUR : ${CAKE_OF_DAY[(day + 1) % 2]}`,
      "PAS DE WIFI. PARLEZ-VOUS.",
      "LA SCÈNE EST OUVERTE · ↓ AU MICRO",
    ];
  }
  function marquee(c, t, performer) {
    const [x, y, w, h] = MARQUEE.text;
    const messages = marqueeMessages();
    const slot = Math.floor(t / 6);
    const k = ease((t - slot * 6) / 0.45);
    const current = performer ? `SUR SCÈNE : ${performer.toUpperCase()}` : messages[slot % messages.length];
    const before = performer ? current : messages[(slot + messages.length - 1) % messages.length];
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    if (k < 1 && before !== current) {
      c.drawImage(marqueeText(before), x, y - k * h, w, h);
      c.drawImage(marqueeText(current), x, y + (1 - k) * h, w, h);
    } else c.drawImage(marqueeText(current), x, y, w, h);
    c.restore();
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
      const rows = [["Kafé serré", "5"], ["Thé menthe", "4"], ["Croissant", "2"], ["Fraisier", "4"]];
      const special = DRINK_OF_DAY[day % 2] === "KAFÉ SERRÉ" ? 0 : 1;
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
        if (i === special) {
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
  function clock(c, t) {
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
    // La vitrine : la lumière chaude respire, un reflet passe sur la vitre.
    const caseLit = act === "case" ? 0.12 : 0;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = `rgba(255, 200, 120, ${0.04 + caseLit + 0.025 * Math.sin(t * 1.3)})`;
    c.fillRect(522, 512, 184, 92);
    c.restore();
    sweep(c, (g) => { g.beginPath(); g.rect(518, 508, 192, 98); }, 518, 710, 508, 606, ((t + 3) % 7) / 1.6, 0.35);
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
    const beat = disc.bpm ? Math.max(0, Math.cos(t * TAU * disc.bpm / 60)) ** 8 : 0;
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
  function drawReader(ctx, t, now) {
    const [x, y] = [192, 650];
    const s = scaleAt(backAt(x));
    pose(READER, { d: 1, sit: true });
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
  // Le développeur : son portable sur la première table, l'écran éclaire son visage (rouge quand ça plante).
  function drawDev(ctx, t, now) {
    const [x, y] = [252, 676];
    const s = scaleAt(backAt(x));
    pose(DEV, { d: 1, sit: true });
    drawPerson(ctx, DEV, x, y, s, now);
    const bug = t - fx.bug < 1.8 || (t % 47) < 1.5;
    onImage(ctx, (c) => {
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";
      c.strokeStyle = "#241a2c";
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(302, 615);
      c.lineTo(338, 615);
      c.lineTo(345, 584);
      c.stroke();
      c.strokeStyle = bug ? "#ff6a6a" : "#9fe0ff";
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(336.5, 612);
      c.lineTo(342.5, 586);
      c.stroke();
      c.fillStyle = "#ff6fa8";
      c.beginPath();
      c.arc(345.5, 600, 2.2, 0, TAU);
      c.fill();
      c.globalCompositeOperation = "lighter";
      const flick = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 3.7);
      shine(c, bug ? "255, 90, 90" : "150, 210, 255", 318, 598, 40, (bug ? 0.5 : 0.3) * flick);
      c.restore();
    });
  }
  function drawRegular(ctx, now) {
    const [x, y] = [1140, 657];
    pose(REGULAR, { d: -1, sit: true });
    drawPerson(ctx, REGULAR, x, y, scaleAt(backAt(x)), now);
  }
  function drawPoet(ctx, now) {
    pose(POET, { moving: poet.moving, d: poet.d, speed: 140, sit: poet.state === "seat", dt: 0 });
    POET.body.ground = poet.air ? null : {};
    drawPerson(ctx, POET, poet.x, poet.y, poetScale(poet), now);
  }
  // La barista, derrière le comptoir : on la dessine, puis le devant du comptoir (et les tabourets) la cache.
  function drawBarista(ctx, now) {
    const image = salle();
    drawPerson(ctx, BARISTA, barista.x, BARISTA_FEET, BARISTA_SCALE, now);
    if (image) onImage(ctx, (c) => {
      patch(c, image, 500, 608, 720, 150);
      drawer(c, lastT);
    });
  }
  // Le poète passe devant un joueur plus au fond que lui (sur le carrelage, tout près).
  const poetInFront = (crowd) => poet.state === "walk" && poet.y > 700
    && crowd.some((p) => p.body.aisle && p.body.y < P(poet.y) - 2 && Math.abs(p.body.x - P(poet.x)) < 50);

  // Assis sur la banquette, on passe derrière les tables et la chaise libre (et le développeur reste devant).
  function benchFront(ctx, t, crowd, now) {
    const image = salle();
    if (!image) return;
    const seated = crowd.some((p) => !p.body.aisle && p.body.x > P(168) && p.body.x < P(514) && p.body.y > P(600) && p.body.y < P(660));
    const front = crowd.some((p) => p.body.aisle && p.body.x > P(200) && p.body.x < P(470));
    if (!seated || front) return;
    onImage(ctx, (c) => {
      c.save();
      c.beginPath();
      c.ellipse(298, 625, 58, 13, 0, 0, TAU);
      c.rect(287, 597, 23, 26);
      c.ellipse(432, 619, 56, 13, 0, 0, TAU);
      c.rect(423, 619, 17, 99);
      c.rect(362, 624, 43, 50);
      c.rect(369, 672, 80, 23);
      c.clip();
      patch(c, image, 230, 590, 230, 130);
      c.restore();
    });
    drawDev(ctx, t, now);
  }
  // Sur la mezzanine, on passe derrière la rambarde.
  function railFront(ctx, crowd) {
    const image = salle();
    if (!image || !crowd.some((p) => MEZZ_FLOOR.includes(p.body.ground) || p.body.ground === SOFA)) return;
    onImage(ctx, (c) => {
      patch(c, image, 1122, 234, 394, 12);
      patch(c, image, 1123, 218, 16, 100);
      patch(c, image, 1490, 218, 18, 100);
    });
  }

  // ---------- Les gestes : ↑ contre le décor, ↓ sur un objet, s'asseoir, atterrir ----------

  // Contre le fond du carrelage : ce qui est devant soi (x de l'illustration).
  const BACK_SPOTS = [
    { id: "reader", x1: 150, x2: 226 },
    { id: "dev", x1: 226, x2: 330 },
    { id: "poet", x1: 452, x2: 505 },
    { id: "case", x1: 505, x2: 720 },
    { id: "bar", x1: 720, x2: 1100 },
    { id: "regular", x1: 1100, x2: 1205 },
  ];
  const spotAt = (body) => (atBack(body) ? BACK_SPOTS.find((s) => body.x >= P(s.x1) && body.x < P(s.x2)) || null : null);
  function npcSay(who, text, t, dur = 2.6) {
    const where = {
      barista: [barista.x, headOf(BARISTA, BARISTA_FEET, BARISTA_SCALE) - 28],
      regular: [1140, headOf(REGULAR, 657, 1.1) - 28],
      reader: [200, headOf(READER, 650, 1.1) - 30],
      dev: [252, headOf(DEV, 676, 1.1) - 30],
      poet: [poet.x, headOf(POET, poet.y, poetScale(poet)) - 30],
    }[who];
    if (!where) return;
    say(`pnj-${who}`, where[0], where[1], text, t, { dur });
    sfx("chatter", where[0], where[1] + 60, 0.6);
  }
  function upAt(person, spot, t) {
    const seed = `${person.id}-${Math.floor(t / 3)}`;
    switch (spot.id) {
      case "bar":
        if (person.isMe && !Bar()?.isOpen()) Bar()?.open({ menu: "kafe" });
        if (t - (talked.get("bar") ?? -9) > 5) {
          talked.set("bar", t);
          npcSay("barista", pick(["J'arrive.", "Qu'est-ce que je te sers ?", "Un kafé ?", "Oui ?"], seed), t);
        }
        return;
      case "case":
        sfx("pop", person.body.x / K, 600, 0.5);
        hop(pick(["croissant", "fraisier", "muffin", "tarte", "biscuits"], seed), 612, 540, t);
        if (person.isMe) Inv()?.openShelf("patisserie", (id) => hop(id, 612, 540, performance.now() / 1000));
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
      changes += 1;
      sfx("scratch", x, 300, 0.7);
    } else if (ground === COUNTER_MACHINE) {
      fx.steam = t;
      sfx("steam", x, 600, 0.8);
      npcSay("barista", pick(["Attention, ça brûle.", "Pas sur le comptoir.", "La vapeur, c'est pour le lait."], seed), t);
    } else if (ground === COUNTER_JARS) {
      fx.jar = t;
      sfx("pop", x, 560, 0.7);
      hop("biscuits", 1118, 545, t);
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
    if (ground === BENCH) { sfx("squeak", x, y, 0.35); line(pick(["La banquette grince.", "Confortable. Trop.", "Vue sur la rue."], seed)); }
    else if (ground === CHAIR || ground === STOOL) npcSay("barista", pick(["Un kafé ?", "Je te sers quelque chose ?", "Installe-toi."], seed), t);
    else if (TABLES.includes(ground)) npcSay("barista", "On ne s'assoit pas sur les tables.", t);
    else if (ground === MARQUEE_TOP) { fx.marquee = t; sfx("blip", x, y, 0.6); line("Tout le monde te regarde."); }
    else if (ground === STAGE_STOOL) line("Le tabouret du poète. Il le saura.");
    else if (STAGE_FLOOR.includes(ground)) line(pick(["Le public attend.", "Au bord de la scène."], seed));
    else if (ground === RAIL) line(pick(["Vue plongeante.", "D'ici, on voit tout."], seed));
    else if (ground === SOFA) { sfx("squeak", x, y, 0.3); line(pick(["Le canapé t'avale.", "On ne se relève jamais d'ici."], seed)); }
  }
  function landOn(person, ground, t) {
    const x = person.body.x / K;
    const lamp = LAMP_TOPS.indexOf(ground);
    if (lamp >= 0) {
      lampKick[lamp] = { at: t, amp: 0.24, dir: person.body.vx >= 0 ? 1 : -1 };
      sfx("clong", x, ground.y1 / K, 0.3);
    } else if (ground === MARQUEE_TOP) fx.marquee = t;
    else if (ground === BENCH_READER || ground === CHAIR_DEV || ground === STOOL_REGULAR || (ground === BENCH_POET && poet.state === "seat")) {
      const who = ground === BENCH_READER ? "reader" : ground === CHAIR_DEV ? "dev" : ground === STOOL_REGULAR ? "regular" : "poet";
      if (t - (talked.get(`taken-${who}`) ?? -9) > 4) {
        talked.set(`taken-${who}`, t);
        npcSay(who, pick(LINES.taken, `${person.id}-${Math.floor(t)}`), t, 2);
      }
    }
  }
  // Mes propres gestes vus chez tout le monde : ↓, atterrissage, rebond, s'asseoir.
  const seen = new WeakMap();
  const upHeld = new Map();
  function watch(crowd, t) {
    for (const person of crowd) {
      const body = person.body;
      const now = { down: Boolean(body.k & KEY.down), up: Boolean(body.k & KEY.up), landed: body.landed, bounced: body.bounced, sit: body.sit };
      const was = seen.get(person);
      seen.set(person, now);
      if (!was) continue;
      if (now.down && !was.down && !body.aisle && !body.sit && KEEPS.includes(body.ground)) downAt(person, body.ground, t);
      if (now.up && !upHeld.get(person.id) && !body.hop) {
        const spot = spotAt(body);
        if (spot) upAt(person, spot, t);
      }
      upHeld.set(person.id, now.up);
      if (now.bounced !== was.bounced) { fx.speaker = t; }
      else if (now.landed !== was.landed && body.ground && !body.aisle) landOn(person, body.ground, t);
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

  // ---------- La vie à chaque image ----------

  let lastT = 0;
  function life(t, dt, crowd) {
    const now = performance.now();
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
          npcSay("barista", drink.i === "the" ? `Un thé pour ${person.name || "toi"}.` : pick(LINES.order, `${person.id}-${drink.at}`), t);
        }
      }
      if (now < (drink.ready || 0)) order = person;
    }
    const plan = order || t - barista.orderAt < 3 ? { x: 745, act: "pull", since: t - barista.orderAt, key: `order-${barista.orderAt}` } : routineAt(t);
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
        if (plan.act === "wipe" && hash(plan.key) % 3 === 0) npcSay("barista", pick(LINES.barista, plan.key), t);
      }
      if (plan.act === "till") barista.d = 1;
      else if (plan.act === "case") barista.d = -1;
      else if (plan.act) barista.d = plan.x < 800 ? 1 : -1;
    }
    pose(BARISTA, { moving: Math.abs(dx) > 1.5, d: barista.d, speed: 180, dt });
    // Le poète.
    const before = poet;
    poet = poetAt(t);
    POET.body.time += dt;
    POET.anim.walk += poet.moving ? 140 * dt * 0.052 : 0;
    POET.anim.turn += (poet.d - POET.anim.turn) * Math.min(1, dt * 8);
    POET.anim.breath += dt;
    if (poet.state === "show") {
      const line = Math.floor(poet.since / 4.4);
      const key = `${poet.lap}-${line}`;
      if (key !== lastShow && line < poet.poem.length) {
        lastShow = key;
        if (!firstFrame) {
          npcSay("poet", poet.poem[line], t, 4);
          fx.speaker = t;
          if (line === 0) sfx("larsen", 1327, 600, 0.3);
        }
      }
    }
    if (before.state === "show" && poet.state === "walk" && !firstFrame) applause(t);
    for (const person of [REGULAR, READER, DEV]) {
      person.body.time += dt;
      person.anim.breath += dt;
    }
    // Les clients parlent d'eux-mêmes de temps en temps (un à la fois).
    const chat = Math.floor(t / 23);
    if (chat !== Math.floor((t - dt) / 23) && !firstFrame) {
      const who = ["regular", "reader", "dev", "regular", "poet", "barista"][chat % 6];
      if (who !== "poet" || poet.state === "seat") npcSay(who, pick(LINES[who], `${who}-${chat}`), t);
    }
    // Le développeur tape par petites rafales.
    if (Math.floor(t / 9) !== Math.floor((t - dt) / 9) && !firstFrame) for (let i = 0; i < 3; i += 1) setTimeout(() => sfx("key", 320, 640, 0.12), i * 90);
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
            setTimeout(() => npcSay(who, pick(LINES.react, `${who}-${t}`), lastT), 1200);
          }
        }
      }
    }
    // Le disque.
    const next = recordAt(t);
    if (next !== record) {
      const changed = record >= 0;
      record = next;
      window.WorldSound?.setRecord?.(record);
      const name = RECORDS[record].name;
      if (changed) say("disque", 1390, 140, name ? `♪ ${name}` : "Le disque est fini.", t, { big: Boolean(name), dur: 2.6, color: "#ffd98a" });
    }
  }
  // Fin d'un passage sur scène : la salle applaudit.
  function applause(t) {
    sfx("applause", 1300, 600, 0.6);
    const clap = window.WorldGestes?.LIST?.findIndex((g) => g.id === "clap") ?? -1;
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
      const image = Inv()?.icon?.(h.id, 96);
      if (!image || age < 0) continue;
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

  // Le soir, la salle s'assombrit un peu, sauf sous les lampes.
  const veil = A.veil();
  const VEIL_LIGHTS = [
    ...LAMPS.map((l) => ({ x: P(l.x), y: P(l.shade[1] + l.shade[3]), r: P(300), k: 0.85 })),
    { x: P(220), y: P(432), r: P(200), k: 0.7 },
    { x: P(1590), y: P(112), r: P(260), k: 0.8 },
    { x: P(786), y: P(205), r: P(260), k: 0.75 },
    { x: P(1327), y: P(560), r: P(220), k: 0.6 },
    { x: P(620), y: P(560), r: P(160), k: 0.6 },
  ];

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const now = performance.now();
    const dark = night();
    life(t, dt, crowd);
    watch(crowd, t);
    door(crowd, t);
    street(ctx, t, dt, now, dark);
    const performer = stage ? stage.name : poet.state === "show" ? POET.name : null;
    onImage(ctx, (c) => {
      fan(c, t);
      lamps(c, t, dark);
      glows(c, t, dark);
      marquee(c, t, performer);
      chalkboard(c);
      clock(c, t);
      drawBell(c, t);
      cupSteam(c, t);
      counterWork(c, t);
      turntable(c, t);
      speaker(c, t);
      micWaves(c, t);
      const targets = [];
      if (poet.state === "show") targets.push({ x: poet.x, y: poet.y, at: t - poet.since });
      const holder = stage && crowd.find((p) => p.id === stage.id);
      if (holder) targets.push({ x: holder.body.x / K, y: holder.body.y / K, at: stage.at });
      spotlight(c, t, targets);
    });
    veil(ctx, "#140c1e", 0.3 * dark, VEIL_LIGHTS);
    drawBarista(ctx, now);
    drawRegular(ctx, now);
    drawReader(ctx, t, now);
    drawDev(ctx, t, now);
    if (!poetInFront(crowd)) drawPoet(ctx, now);
    onImage(ctx, (c) => drawBits(c, t, dt));
    firstFrame = false;
  }

  // Devant les personnages : ce qui doit les cacher, les bulles, les flèches au-dessus de ma tête.
  function animateFront(ctx, t, crowd) {
    const now = performance.now();
    benchFront(ctx, t, crowd, now);
    railFront(ctx, crowd);
    if (poetInFront(crowd)) drawPoet(ctx, now);
    bubbles.draw(ctx, t);
    // ↓ sur un siège libre ou un objet qui sert.
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground) || KEEPS.includes(me.body.ground));
    // Contre le comptoir, la vitrine ou un client, immobile : ↑ (la carte du comptoir a déjà son bouton).
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (b && !b.hop && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30) {
      const spot = spotAt(b);
      if (spot && (spot.id !== "poet" || poet.state === "seat") && !(spot.id === "bar" && Bar()?.isOpen())) {
        A.chip(ctx, b.x, b.y - 96 * scaleAt(b.y / K) + Math.sin(t * 6) * 4, -1);
      }
    }
  }

  function paintSky(ctx) {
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
    stage = null;
    firstFrame = true;
    present.clear();
  }

  Maps.define({
    id: "kafe",
    name: "Kafé Chez Kaf",
    indoor: true,
    art: { salle: "/assets/monde/kafe/salle.webp?v=1" },
    spawn: { x: P(150), y: P(800), d: 1 },
    walls: [P(DOOR.x), W - 14],
    surfaces,
    climbs: [ZONE],
    depth: (y, body) => scaleAt(y === null ? backAt(body.x / K) : y / K),
    bar: BAR,
    exits: [
      // La porte vitrée, à gauche : on ressort devant le Kafé, dans la rue des Toits.
      { side: "left", to: "toits", spawn: { x: P(1352), y: P(824), d: 1 } },
    ],
    paintSky,
    animate,
    animateFront,
    leave,
  });
})();
