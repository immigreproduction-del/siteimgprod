/* Armadillo — le dispensaire du Dr Sky James, à la sortie du Sahara : on y arrive par le bord gauche (le bord
   droit du Sahara). Premier lieu de la région western.
   Le décor est une illustration (assets/monde/armadillo/armadillo.webp, ciel détouré : le vrai ciel passe derrière) ;
   la cloche, l'enseigne au caducée, les fils et tout ce qui vit sont posés par-dessus. devant.webp garde les poteaux du
   porche, le poteau télégraphique, les buissons et les rochers : ils repassent devant qui est derrière eux.
   Toute la carte est en 2,5D (physics.js, zone walk auto à plusieurs niveaux) : sur la terre, ← / → vont de côté et
   ↑ / ↓ en profondeur ; les marches montent au porche, où l'on longe la façade (le bord du plancher retient) ; la petite
   marche de droite monte à la plateforme. Sauter fait un petit bond, sauf contre le fond : un vrai saut, vers les bancs,
   l'auvent, l'enseigne DOCTOR, le haut de la façade, l'annexe, la citerne, la traverse du poteau…
   Ce qui sert (↑ contre le fond, la flèche jaune le dit) :
   - la porte (fermée pour l'instant : on frappe, le docteur répond), les fenêtres, la lanterne, l'enseigne au caducée ;
   - le patient du banc ; sous le porche, quelque chose vit (un tatou) ;
   - sur la plateforme : le robinet de la citerne (on boit), les caisses, le chariot (sa roue tourne), les tonneaux ;
   - le poteau : un coup de pied, la cloche sonne, les fils tremblent, les corbeaux s'envolent, l'avis de recherche
     cloué dessus (WANTED, 50 000 KP) tremble. Il se grimpe : caisses, latte de l'affiche, échelons, traverse, sommet.
   On s'assoit (↓) sur les bancs et le chariot, et l'on s'assoit tout seul sur les marches en y restant un moment.
   La vie du lieu, la même chez tout le monde (réglée sur l'heure commune) : le docteur sort fumer sa pipe sur le porche,
   le patient attend en gémissant (et joue de l'harmonica la nuit), un cowboy passe en faisant sonner ses éperons, le tatou
   sort de sous le porche, les boules d'herbe sèche roulent avec le vent, les vautours tournent, les corbeaux gardent la
   citerne, la chaleur fait onduler les mesas ; la nuit, les fenêtres s'allument et un coyote hurle sur la mesa.
   Le bord droit mène au bord droit du centre-ville (armaville, la flèche CENTRE, au bout de la plateforme). La zone se
   parcourt en ligne (Sahara ↔ Dispensaire ↔ centre ↔ gare) : d'ici, plus de passage direct vers la gare, on y va par le centre.
   Le son : sound.js, ambiance « armadillo » (vent, cigales ou grillons, harmonica au loin, coyote). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const KEY = window.WorldPhysics.KEY;
  const { W } = Maps;
  const { TAU, clamp } = A;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const art = () => Maps.armadillo?.img || {};
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const pick = (list, person, t) => list[(hash(person.id) + Math.floor(t / 2)) % list.length];
  const rand = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // La nuit, les gens du lieu dorment (sky.js) ; seed propre au lieu (le cowboy de la gare est un autre).
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`armadillo-${seed}`, t));

  // ---------- Géométrie ----------
  // Trois niveaux : la terre devant, le plancher du porche (reliés par les marches), la plateforme de droite (reliée
  // par sa petite marche). back(x, profondeur) donne le fond selon le niveau où l'on est.
  const PORCH = { x1: 112, x2: 1150, back: 614, front: 630 };
  const STAIRS = { x1: 562, x2: 806 };
  const DECK = { x1: 1158, x2: 1672, back: 664, front: 698 };
  const STEP = { x1: 1388, x2: 1454 };
  const FRONT = 936;
  // Le pied du soubassement, de la clôture, du poteau et de la plateforme : le fond de la terre.
  const DIRT = [[0, 694], [50, 700], [150, 748], [1110, 748], [1170, 724], [1320, 724], [1346, 738], [1394, 738], [1420, 724], [1672, 724]];
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const dirtBack = (x) => lerpLine(DIRT, x);
  const inStairs = (x) => x >= STAIRS.x1 && x <= STAIRS.x2;
  const inStep = (x) => x >= STEP.x1 && x <= STEP.x2;
  const inPorch = (x) => x >= PORCH.x1 && x <= PORCH.x2;
  const inDeck = (x) => x >= DECK.x1;
  function backAt(x, lane) {
    if (inStairs(x)) return PORCH.back;
    if (inStep(x)) return DECK.back;
    if (inPorch(x) && lane <= PORCH.front + 1) return PORCH.back;
    if (inDeck(x) && lane <= DECK.front + 1) return DECK.back;
    return dirtBack(x);
  }
  // Le niveau d'une profondeur à cette abscisse.
  const levelOf = (x, lane) => {
    if (inPorch(x) && lane <= PORCH.front + 1) return "porch";
    if (inDeck(x) && lane <= DECK.front + 1) return "deck";
    if (inStairs(x) && lane < dirtBack(x) - 2) return "stairs";
    if (inStep(x) && lane < dirtBack(x) - 2) return "step";
    return "dirt";
  };
  // La taille selon la profondeur : un peu plus petit sur le porche, un peu plus grand tout devant.
  const scaleAt = (y) => 0.88 + 0.24 * clamp((y - PORCH.back) / (FRONT - PORCH.back), 0, 1);

  const floors = path(DIRT, { solid: true });
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(PORCH.back), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x, y) => P(backAt(x / K, y === undefined ? 9999 : y / K)),
    leap: () => true,
    // ↑ contre le fond saute, sauf devant ce qui sert (la porte, une fenêtre, la citerne…) : là, ↑ s'en sert.
    upLeap: (x, y) => !spotFor(x / K, y / K),
    scale: (y) => scaleAt(y / K),
  };
  // L'échelle de la citerne : un saut depuis la plateforme, puis ↑.
  const LADDER = { x1: P(1190), x2: P(1214), y1: P(410), y2: P(660) };
  const laneOf = (body) => (body.hop ? body.lane : body.y);

  // Où l'on retombe d'un vrai saut : le plancher du porche et celui de la plateforme (juste devant leur fond : on y
  // reprend pied en profondeur), les bancs, l'auvent, les enseignes, la façade, l'annexe, la citerne, le poteau…
  const benchLeft = span(286, 482, 577, { seat: true });
  const benchRight = span(690, 870, 578, { seat: true });
  const wagonBed = span(1426, 1532, 590, { seat: true });
  // Le poteau se grimpe : depuis les caisses, la latte de l'affiche, puis ses échelons de fer, à gauche et à droite,
  // jusqu'à la traverse (penchée, comme sur l'illustration) et au sommet.
  const crossarm = { x1: P(1302), y1: P(102), x2: P(1418), y2: P(72) };
  const poleTop = span(1352, 1378, 33);
  const posterSlat = span(1308, 1428, 489);
  const RUNGS = [[1, 400], [-1, 320], [1, 240], [-1, 165]];
  const rungs = RUNGS.map(([side, y]) => (side > 0 ? span(1378, 1408, y) : span(1324, 1354, y)));
  const annexTop = { x1: P(904), y1: P(348), x2: P(1162), y2: P(373) };
  const cone = path([[1050, 300], [1136, 258], [1222, 300]]);
  const balcony = span(1150, 1282, 408);
  // L'auvent : ses planches, à mi-pente. Le petit toit de côté, à sa gauche.
  const roof = path([[225, 323], [985, 383]]);
  const sideRoof = path([[145, 347], [212, 286]]);
  const doctorSign = { x1: P(497), y1: P(247), x2: P(734), y2: P(275) };
  // De quoi monter du porche à l'auvent : les appuis des fenêtres, l'enseigne du Dr Sky James.
  const windowSill = span(341, 462, 537);
  const windowSillRight = span(724, 826, 548);
  const paulsonSign = { x1: P(324), y1: P(399), x2: P(483), y2: P(415) };
  const facade = path([[214, 140], [900, 230]]);
  const SEATS = [benchLeft, benchRight, wagonBed];
  const surfaces = [
    ...floors,
    span(PORCH.x1, PORCH.x2, PORCH.back + 1), span(DECK.x1, 1672, DECK.back + 1),
    benchLeft, benchRight, windowSill, windowSillRight, paulsonSign, ...roof, ...sideRoof, doctorSign, ...facade, annexTop, ...cone, balcony, crossarm, poleTop, posterSlat, ...rungs,
    // La plateforme : les caisses, le chariot, l'auvent et le toit de la grange, les tonneaux. À gauche, la clôture.
    span(1294, 1356, 612), span(1344, 1430, 563),
    wagonBed, span(1432, 1486, 556), span(1500, 1590, 540), ...path([[1510, 488], [1672, 466]]), ...path([[1437, 477], [1607, 370], [1672, 382]]), span(1622, 1672, 600),
    span(0, 112, 609),
  ];

  // ---------- Petits outils de dessin ----------
  // Lueurs et poussière : un dégradé dessiné une fois sur un calque, puis posé (rien n'est recréé à chaque image).
  const sprites = new Map();
  function glowSprite(rgb) {
    if (sprites.has(rgb)) return sprites.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.35, `rgba(${rgb}, .55)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    sprites.set(rgb, canvas);
    return canvas;
  }
  function glow(c, x, y, r, alpha, rgb, sy = 1) {
    if (alpha < 0.01) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glowSprite(rgb), x - r, y - r * sy, r * 2, r * 2 * sy);
    c.globalAlpha = 1;
  }
  const WARM = "255, 186, 92";
  const FLAME = "255, 214, 130";
  const DUST = "226, 178, 112";
  const EYES = "255, 236, 120";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  // ---------- Les personnages du lieu ----------
  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look) {
    const body = window.WorldPhysics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  const DOCTOR = npc("docteur", "Sky James", { c: 7, e: 2, h: 11, p: persoOf(1) });
  const PATIENT = npc("patient", "Le patient", { c: 3, e: 1, h: 0, p: persoOf(4) });
  const COWBOY = npc("cowboy", "Un cowboy", { c: 1, e: 0, h: 0, p: persoOf(3) });
  PATIENT.person.body.sit = true;
  const topOf = (person) => window.WorldArt?.topOf?.(person) || 60;
  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    body.d = d;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(ctx, n, x, y, s, now) {
    const Art = window.WorldArt;
    if (!Art) return;
    ctx.save();
    ctx.translate(P(x), P(y));
    ctx.scale(s, s);
    Art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
  }
  // Où sont les personnages du lieu (illustration) : pour dessiner, les bulles, les cachettes et les ↑.
  const where = new Map();

  // Le docteur : toutes les 80 s, il sort fumer sa pipe sur le porche (la porte s'ouvre, il va jusqu'au patient), puis
  // rentre. La porte : 0 fermée, 1 grande ouverte.
  // Une réplique d'une liste, la n-ième : toute la liste passe avant qu'une phrase revienne, dans un ordre qui change
  // à chaque tour (pas qui divise la longueur).
  function nth(list, n) {
    const len = list.length;
    const lap = Math.floor(n / len);
    let step = 1 + ((lap * 5) % (len - 1));
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    while (gcd(step, len) !== 1) step += 1;
    return list[((n % len) * step + lap * 3) % len];
  }
  const DOC_PERIOD = 80;
  const DOOR = { x: 550, y: 441, w: 82, h: 177 };
  const DOC_SPOT = 500;
  const DOC_LINES = window.WorldMaps.noel(["Suivant. Dans une heure.", "Respirez. Pas trop.", "La chaleur, ça tue. Moi, je soigne.", "Patience. C'est dans le nom.",
    "Ne mourez pas sur mon porche.", "Une saignée, peut-être.", "Tirez la langue. Rangez-la.", "Ça, c'est le whisky. Ça, c'est le remède. Même bouteille.",
    "J'ai fait mes études. Par correspondance.", "Toussez. Plus fort. Voilà, vous êtes guéri.", "Le prochain qui saigne sur mes planches les cire.",
    "Une pipe, et je reviens. Ne mourez pas d'ici là.", "Votre cas m'intéresse. Un peu.", "Vous, je vous garde pour la fin.",
    "La scie ? Pour le bois. En général.", "Mon diplôme est encadré. Quelque part.", "Le désert soigne tout. Ou il vous enterre.",
    "Trois gouttes, pas quatre. Quatre, c'est la fin.", "On ne se plaint pas, on attend."], ["Suivant. Le Père Noël attendra aussi.", "Respirez. De l'air chaud, c'est tout ce qu'on a.", "Un rhume ? Ici ? Par quarante degrés ?", "Patience. Même à Noël.",
    "Ne mourez pas sur mon porche. Pas pendant les fêtes.", "Une dinde ? Non. Une saignée.", "Tirez la langue. Il y a de la bûche dessus.", "Ça, c'est le vin chaud. Ça, c'est le remède. Même bouteille.",
    "Une indigestion de chocolat. Le mal du siècle.", "Toussez. Plus fort. Joyeux Noël, vous êtes guéri.", "Le cactus a des boules. Ne lui en parlez pas.",
    "Une pipe, et je reviens. Gardez le sapin.", "Mon cadeau ? Une scie neuve. J'étais sage.", "Vous, je vous garde pour le réveillon.",
    "Le bonnet ? Il tient chaud. Ici, c'est un problème.", "La neige ? Jamais vue. On m'a raconté.", "Le désert ne fête rien. Moi, si. Un peu.",
    "Trois gouttes de vin chaud, pas quatre.", "On ne se plaint pas, on déballe."]);
  function doctorAt(t) {
    const local = ((t % DOC_PERIOD) + DOC_PERIOD) % DOC_PERIOD;
    // Couché : il ne sort plus fumer (décidé au début de chaque sortie : il ne disparaît pas sur le porche).
    if (asleep("docteur", t - local)) return { door: 0, out: false, local, asleep: true };
    const door = local < 1.2 ? local / 1.2 : local < 3.6 ? 1 : local < 4.6 ? 1 - (local - 3.6) : local < 20 ? 0
      : local < 21.2 ? (local - 20) / 1.2 : local < 23.6 ? 1 : local < 24.6 ? 1 - (local - 23.6) : 0;
    if (local < 1.2 || local >= 24) return { door: clamp(door, 0, 1), out: false, local };
    let x = DOC_SPOT;
    let moving = false;
    let d = -1;
    if (local < 3.6) { x = 600 - (600 - DOC_SPOT) * smooth(1.2, 3.6, local); moving = true; }
    else if (local >= 21.2) { x = DOC_SPOT + (600 - DOC_SPOT) * smooth(21.2, 23.6, local); moving = true; d = 1; }
    else if (local > 12 && local < 15) d = 1;   // il jette un œil à la route
    return { door: clamp(door, 0, 1), out: true, x, y: 619, moving, d, local, smoking: !moving };
  }

  // Le patient : sur le banc de gauche, il attend (et gémit) ; la nuit, il joue de l'harmonica.
  const PATIENT_AT = { x: 412, y: 577 };
  let patientResponse = { at: -Infinity, rise: 0 };
  const MOANS = ["Aïe.", "Ma jambe…", "Docteur ?", "Trois jours que j'attends.", "C'est grave, vous croyez ?", "Ça lance.", "J'ai mal partout. Surtout là.",
    "Il est où, le docteur ?", "J'ai compté les planches. Quarante-deux.", "Un vautour me regarde.", "Je crois que c'est la jambe. Ou l'autre.",
    "On m'a dit dix minutes. Mardi.", "Ça va mieux. Non, ça revient.", "Quelqu'un a de l'eau ?", "Je ne sens plus mon pied. C'est bon signe ?",
    "J'étais premier. Je suis toujours premier.", "Si je meurs, dites au doc que j'ai attendu.", "Le banc est dur. Comme la vie.",
    "Ce n'est rien. C'est juste horrible.", "J'ai une écharde. Grosse comme un poteau."];
  // Quand le docteur est sur le porche : ce que le patient lui dit, puis ce qu'il répond (2,4 s plus tard).
  const PLEAS = [["Docteur ! C'est mon tour ?", "Bientôt. Peut-être."], ["Docteur, ça saigne.", "C'est bon signe. Ça circule."],
    ["Docteur ! Ma jambe !", "Je la vois. Elle va bien."], ["Vous fumez, là ?", "Je réfléchis. Ça fume."],
    ["Docteur, j'ai de la fièvre.", "Moi aussi. C'est le désert."], ["Je peux entrer ?", "Après ma pipe."],
    ["Docteur… vous m'avez oublié ?", "Jamais. Rappelez-moi votre nom ?"], ["Ça fait trois jours !", "Et vous êtes encore là. Remarquable."],
    ["Docteur, c'est grave ?", "Tout est grave. Rien n'est urgent."], ["Docteur, regardez !", "Je regarde la route."]];

  // Le cowboy : il traverse la terre toutes les 55 s, s'arrête au milieu pour saluer, éperons qui tintent.
  const COW_PERIOD = 55;
  const COW_PATH = [[-80, 880, 0], [820, 846, 4, "Howdy."], [1760, 866, 0]];
  const COW_SPEED = 95;
  const COW_LINES = window.WorldMaps.noel(["Howdy.", "Belle journée pour mourir de soif.", "Le doc est là ?", "J'ai vu un tatou. Gros comme un chien.", "On m'a parlé d'un erg.",
    "Rien à voir ici. Circulez.", "Mon cheval est parti. Il avait raison.", "Le train ? Il passe. Parfois.", "Tu as vu l'affiche ? Pas moi.",
    "Le shérif dort. Moi je marche.", "Mes éperons, c'est pour la musique.", "Il fait chaud. Comme hier. Comme demain.", "J'ai perdu mon chapeau. Non, il est là."], ["Howdy. Et joyeux Noël.", "Belle journée pour un Noël sans neige.", "Le doc vend du vin chaud ?", "J'ai vu un tatou avec un bonnet rouge.", "Il paraît qu'il neige, au nord. Menteurs.",
    "Rien à voir ici. Sauf le cactus décoré.", "Mon cheval veut un traîneau. Je lui ai dit non.", "Le train de Noël ? Il passe. Parfois.", "Le Père Noël, il est recherché ? Il entre chez les gens.",
    "Le shérif a mis une guirlande à sa cellule.", "Mes éperons font grelot, ce mois-ci.", "Il fait chaud. Même à Noël. Surtout à Noël.", "J'ai mis mon chapeau sur le sapin. Il n'y a pas de sapin."]);
  function cowboyAt(t) {
    const local = ((t + 13) % COW_PERIOD + COW_PERIOD) % COW_PERIOD;
    const lap = Math.floor((t + 13) / COW_PERIOD);
    // Couché, il ne passe plus (décidé au début du tour : il finit toujours sa traversée).
    if (asleep("cowboy", lap * COW_PERIOD - 13)) return null;
    const [a, b, c] = COW_PATH;
    const t1 = Math.hypot(b[0] - a[0], b[1] - a[1]) / COW_SPEED;
    const t2 = t1 + b[2];
    const t3 = t2 + Math.hypot(c[0] - b[0], c[1] - b[1]) / COW_SPEED;
    if (local < t1) { const k = local / t1; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, moving: true, d: 1, lap }; }
    if (local < t2) return { x: b[0], y: b[1], moving: false, d: local < t1 + 1.6 ? -1 : 1, lap, pause: true };
    if (local < t3) { const k = (local - t2) / (t3 - t2); return { x: b[0] + (c[0] - b[0]) * k, y: b[1] + (c[1] - b[1]) * k, moving: true, d: 1, lap }; }
    return null;
  }

  // Le tatou : toutes les 45 s il sort de sous le porche, renifle la terre, et rentre. Si quelqu'un approche, il se
  // roule en boule (chez chacun, selon ce qu'il voit).
  const ARMA_PERIOD = 45;
  const ARMA_PATH = [[300, 750, 0], [470, 800, 2.5], [700, 830, 3], [920, 790, 2], [1000, 752, 0]];
  const ARMA_SPEED = 42;
  let armaPeek = -99;          // quelqu'un a regardé sous le porche : il sort tout de suite
  let armaCurl = { at: -99, x: 0, y: 0 };
  let armaPause = 0;           // le temps passé en boule : pendant ce temps, il ne bouge pas
  function armadilloAt(t) {
    const base = Math.floor(t / ARMA_PERIOD) * ARMA_PERIOD;
    const start = t - armaPeek < 30 && armaPeek > base ? armaPeek : base + 4;
    const local = t - start - armaPause;
    let acc = 0;
    for (let i = 0; i < ARMA_PATH.length - 1; i += 1) {
      const [x1, y1, wait] = ARMA_PATH[i];
      const [x2, y2] = ARMA_PATH[i + 1];
      if (local < acc + wait) return { x: x1, y: y1, moving: false, d: x2 > x1 ? 1 : -1, sniff: true };
      acc += wait;
      const leg = Math.hypot(x2 - x1, y2 - y1) / ARMA_SPEED;
      if (local < acc + leg) {
        const k = (local - acc) / leg;
        return { x: x1 + (x2 - x1) * k, y: y1 + (y2 - y1) * k, moving: true, d: x2 > x1 ? 1 : -1 };
      }
      acc += leg;
    }
    return null;
  }

  // Les boules d'herbe sèche : deux, poussées par le vent de droite à gauche, à une profondeur qui change à chaque tour.
  const WEEDS = [{ period: 23, speed: 210, r: 40, seed: 3 }, { period: 37, speed: 165, r: 52, seed: 8 }];
  const weedHops = new Map();
  function weedAt(w, i, t) {
    const lap = Math.floor((t + i * 11) / w.period);
    const local = t + i * 11 - lap * w.period;
    const x = 1760 - local * w.speed;
    if (x < -120) return null;
    const lane = 770 + rand(lap * 7 + w.seed) * 150;
    const travelled = local * w.speed;
    const bounce = Math.abs(Math.sin(travelled / 70 + w.seed)) * (14 + rand(lap + w.seed) * 16);
    return { x, lane, bounce, spin: -travelled / w.r, lap };
  }

  // ---------- Ce qu'on peut faire contre le fond (↑) ----------
  const SPOTS = [
    { id: "fenetre", level: "porch", x1: 300, x2: 386, lines: ["Des flacons. Beaucoup de flacons.", "Une scie, sur la table. Pourquoi une scie ?", "Ça sent l'éther.", "Le rideau a bougé."] },
    { id: "patient", level: "porch", x1: 386, x2: 482 },
    { id: "porte", level: "porch", x1: 546, x2: 640 },
    { id: "lanterne", level: "porch", x1: 660, x2: 708, lines: ["Clink.", "Elle vacille. Comme tout le monde ici.", "Chaude."] },
    { id: "fenetre2", level: "porch", x1: 724, x2: 830, lines: ["Un squelette. Pour les cours, j'espère.", "Des bocaux. Avec des choses dedans.", "Quelqu'un dort sur le lit de camp.", "Il y a un œil qui te regarde. En bocal."] },
    { id: "enseigne", level: "porch", x1: 980, x2: 1052 },
    { id: "rideau", level: "porch", x1: 1052, x2: 1110, lines: ["Rideaux tirés. Le cabinet.", "On entend une scie. Ou un ronflement.", "Fermé pour cause de chaleur."] },
    { id: "citerne", level: "deck", x1: 1158, x2: 1182 },
    { id: "caisses", level: "deck", x1: 1290, x2: 1430, lines: ["MÉDICAMENTS. FRAGILE.", "Ça cliquette. Des fioles.", "Expédié de Saint-Denis."] },
    { id: "chariot", level: "deck", x1: 1430, x2: 1605 },
    { id: "tonneaux", level: "deck", x1: 1605, x2: 1680, lines: ["Bonk. Vide.", "Bonk. Plein. De quoi ?", "Ça sent la poudre."] },
    { id: "dessous", level: "dirt", x1: 112, x2: 1150 },
    { id: "poteau", level: "dirt", x1: 1338, x2: 1402 },
    { id: "panneau", level: "dirt", x1: 0, x2: 112, lines: ["ARMADILLO. Population : variable.", "Bienvenue. Ou pas.", "Quelqu'un a gravé « RIP » dessous."] },
    { id: "bientot", level: "dirt", x1: 1590, x2: 1680, lines: ["Le centre. Juste derrière.", "Par là, le saloon. Ça s'entend.", "CENTRE. Quelqu'un a ajouté « enfin »."] },
  ];
  function spotFor(x, lane) {
    if (lane > backAt(x, lane) + 1.5) return null;
    const level = levelOf(x, lane);
    return SPOTS.find((s) => s.level === level && x >= s.x1 && x < s.x2) || null;
  }
  const spotAt = (body) => (body.aisle && !body.hop ? spotFor(body.x / K, laneOf(body) / K) : null);

  // Ce qui s'est passé, à l'heure commune (tout le monde voit la même chose).
  const fx = { bell: -99, wires: -99, crows: -99, sign: -99, lantern: -99, wagon: -99, drip: -99, door: -99, peek: -99, poster: -99, wheel: 0 };
  const puffs = [];
  function puff(kind, x, y, t, { n = 1, spread = 10, up = 20, r = 8, life = 1.2, vx = 0 } = {}) {
    if (puffs.length > 140) return;
    for (let i = 0; i < n; i += 1) {
      puffs.push({
        kind, at: t, life: life * (0.7 + Math.random() * 0.6), x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * 4,
        vx: vx + (Math.random() - 0.5) * 24, vy: -up * (0.4 + Math.random() * 0.8), r: r * (0.7 + Math.random() * 0.6),
      });
    }
  }
  const drank = new Map();

  function useSpot(person, spot, t) {
    const x = person.body.x / K;
    const y = laneOf(person.body) / K;
    const head = y - topOf(person) * scaleAt(y) / K - 30;
    const key = `${spot.id}-${person.id}`;
    switch (spot.id) {
      case "porte": {
        fx.door = t;
        sfx("toctoc", 594, 560, 0.8);
        const doc = doctorAt(t);
        const line = doc.out ? "Je suis juste là. Derrière toi."
          : doc.asleep ? pick(["Zzz…", "Mmh… Revenez au matin.", "Rrr… pchhh…", "…Qui meurt ? Personne ? Bonne nuit."], person, t)
          : pick(["Fermé.", "Le docteur ne reçoit pas.", "Repassez quand vous serez mourant.", "Qui est là ? …Non.", "Revenez demain. Ou jamais.", "Je suis en pleine opération."], person, t);
        say("porte", 594, 420, line, t + 0.6, { dur: 2.6 });
        return;
      }
      case "patient":
        if (PATIENT.dozing) {
          PATIENT.wokeAt = t;
          say("patient", PATIENT_AT.x, PATIENT_AT.y - 110, pick(window.WorldMaps.noel(["Hein ?… Laisse-moi dormir.", "Zzz… Docteur ?…", "Je dormais. Enfin, j'essayais."], ["Hein ?… C'est Noël ? Laisse-moi dormir.", "Zzz… Père Noël ?…", "Je dormais. Je rêvais de neige."]), person, t), t, { dur: 2.6 });
          return;
        }
        sfx("gemissement", PATIENT_AT.x, PATIENT_AT.y, 0.8);
        say("patient", PATIENT_AT.x, PATIENT_AT.y - 110, pick(window.WorldMaps.noel(["Fais la queue.", "Tu es là pour quoi, toi ?", "J'étais là avant.", "Ne me touche pas. Tout fait mal.", "Il paraît qu'il a fait médecine. Par correspondance."], ["Fais la queue. Même à Noël.", "Tu es là pour quoi, toi ? Indigestion de bûche ?", "J'étais là avant. Depuis le réveillon.", "Ne me touche pas. Tout fait mal. Même le bonnet.", "Il paraît qu'il soigne au vin chaud."]), person, t), t, { dur: 2.6 });
        return;
      case "lanterne":
        fx.lantern = t;
        sfx("tintement", 684, 470, 0.35);
        break;
      case "enseigne":
        fx.sign = t;
        sfx("grincement", 1017, 450, 0.9);
        say(key, x, head, pick(["Ça grince.", "Le serpent te regarde.", "Médecine. En théorie."], person, t), t, { dur: 2 });
        return;
      case "citerne": {
        window.KafRecits?.cue("armadillo", "eau", person);
        fx.drip = t;
        sfx("splash", 1170, 640, 0.5);
        puff("drop", 1170, 600, t, { n: 8, spread: 16, up: -40, r: 3, life: 0.8 });
        const companions = window.WorldMaps.desktop ? lastCrowd.filter((p) => Math.abs(p.body.x / K - 1170) < 150 && Math.abs(p.body.y / K - 640) < 130).length : 0;
        if (companions > 1) {
          puff("drop", 1190, 616, t, { n: 5, spread: 24, up: -28, r: 3.5, life: 1 });
          say(`citerne-duo-${person.id}`, 1170, 475, "La citerne sert tout le monde. Le gobelet, lui, est imaginaire.", t, { dur: 2.4 });
        }
        const fresh = t - (drank.get(person.id) ?? -99) > 30;
        say(key, x, head, fresh ? pick(["Glou. Tiède, mais ça passe.", "De l'eau. Presque propre.", "Rafraîchissant. Enfin, mouillé."], person, t) : "La citerne goutte. Patience.", t, { dur: 2.2 });
        if (fresh) {
          drank.set(person.id, t);
          if (person.isMe) Maps.nourish?.({ t: 16 });
        }
        return;
      }
      case "caisses":
        sfx("thunk", 1340, 620, 0.5);
        sfx("tintement", 1340, 620, 0.2);
        break;
      case "chariot":
        fx.wagon = t;
        sfx("grincement", 1500, 620, 0.6);
        if (window.WorldMaps.desktop && lastCrowd.filter((p) => Math.abs(p.body.x / K - 1500) < 150 && Math.abs(p.body.y / K - 620) < 130).length > 1) {
          say(`chariot-double-${person.id}`, 1500, 480, "Le chariot prend deux passagers. La roue demande une pause.", t, { dur: 2.4 });
          return;
        }
        say(key, x, head, pick(["Le chariot du docteur.", "Ça roule. Un peu.", "Une roue grince. Comme toujours."], person, t), t, { dur: 2 });
        return;
      case "tonneaux":
        sfx("thunk", 1640, 620, 0.6);
        break;
      case "dessous":
        fx.peek = t;
        armaPeek = t;
        sfx("gemissement", x, 720, 0.2);
        say(key, x, head, pick(["Il y a des yeux, sous le porche.", "Quelque chose gratte.", "Ça renifle. Ça te renifle.", "Un tatou. Évidemment."], person, t), t, { dur: 2.4 });
        return;
      case "poteau":
        kickPole(t);
        say(key, x, head, pick(["Ding.", "Les corbeaux n'ont pas aimé.", "Le télégraphe est en panne. Depuis 1899.", "WANTED. 50 000 KP. Il a une bonne tête, pourtant.", "Mort ou vif. Il avait l'air plutôt vif.", "50 000 KP. Tu fais le calcul. Tu regardes autour."], person, t), t, { dur: 2 });
        return;
      default:
        sfx("pop", x, y, 0.4);
    }
    if (spot.lines) say(key, x, head, pick(spot.lines, person, t), t, { dur: 2.4 });
  }
  function kickPole(t) {
    fx.bell = t;
    fx.wires = t;
    scareBirds(t);
    sfx("thunk", 1369, 700, 0.6);
    sfx("tintement", 1408, 130, 1);
    sfx("corbeau", 1136, 270, 0.8);
    sfx("flap", 1136, 270, 0.6);
  }

  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    if (ground === benchLeft) {
      sfx("thunk", x, 578, 0.3);
      if (PATIENT.dozing) PATIENT.wokeAt = t + 0.4;
      const lines = PATIENT.dozing ? window.WorldMaps.noel(["Mmh… doucement, le banc.", "Je dormais.", "Chut. Il dort, lui aussi."], ["Mmh… doucement, le banc.", "Je dormais. Le Père Noël est passé ?", "Chut. Il dort, lui aussi. Avec son bonnet."]) : window.WorldMaps.noel(["Il y a de la place. À peine.", "Tu attends le doc, toi aussi ?", "Pousse-toi un peu."], ["Il y a de la place. À peine. C'est Noël.", "Tu attends le doc, toi aussi ? Moi, c'est le chocolat.", "Pousse-toi un peu. J'ai mes cadeaux."]);
      say("patient", PATIENT_AT.x, PATIENT_AT.y - 110, pick(lines, person, t), t + 0.4, { dur: 2.4 });
    } else if (ground === benchRight) {
      sfx("thunk", x, 578, 0.3);
      say(`banc-${person.id}`, x, 480, pick(["Le banc est chaud.", "On attend. On attend.", "Vue sur rien. J'adore."], person, t), t, { dur: 2.2 });
    } else if (ground === wagonBed) {
      fx.wagon = t;
      sfx("grincement", x, 590, 0.5);
      say(`chariot-${person.id}`, x, 490, pick(["Hue !", "Il manque le cheval.", "Prochain arrêt : nulle part."], person, t), t, { dur: 2.2 });
    }
  }
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    if (ground === crossarm || ground === poleTop) {
      fx.bell = t;
      fx.wires = t;
      scareBirds(t);
      sfx("tintement", 1408, 130, 0.9);
      if (person.isMe) say(`pole-${person.id}`, x, 30, pick(["Vue imprenable.", "Le télégraphe, c'est moi.", "Je capte l'Erg."], person, t), t, { dur: 2 });
    } else if (ground === posterSlat) {
      fx.poster = t;
      sfx("thunk", x, 490, 0.35);
      if (person.isMe) say(`slat-${person.id}`, x, 400, pick(["50 000 KP sous tes pieds.", "Ça tient. Pour l'instant.", "Encore des échelons, au-dessus."], person, t), t, { dur: 2 });
    } else if (rungs.includes(ground)) {
      sfx("clink", x, ground.y1 / K, 0.35);
    } else if (cone.includes(ground) || ground === annexTop || ground === balcony) {
      if (t - fx.crows > 16) { scareBirds(t); sfx("corbeau", 1136, 270, 0.8); sfx("flap", 1136, 270, 0.6); }
    } else if (ground === doctorSign) {
      sfx("thunk", x, 250, 0.4);
      say(`doctor-${person.id}`, x, 180, "Le DOCTOR tient bon.", t, { dur: 1.8 });
    } else if (roof.includes(ground)) {
      sfx("thunk", x, 400, 0.3);
      puff("dust", x, 398, t, { n: 4, spread: 30, up: 30, r: 7 });
    }
  }

  // Assis sur les marches : on s'y pose tout seul en y restant un moment sans bouger (chacun le voit pareil).
  const stillSince = new Map();
  function stairsSit(person, t) {
    const body = person.body;
    const x = body.x / K;
    const lane = laneOf(body) / K;
    const onStairs = body.aisle && !body.hop && inStairs(x) && lane > PORCH.front + 4 && lane < dirtBack(x) - 4;
    const idle = !(body.k & (KEY.left | KEY.right | KEY.up | KEY.jump | KEY.down)) && Math.abs(body.vx) < 5 && Math.abs(body.vy) < 5;
    if (!onStairs || !idle) {
      stillSince.delete(person.id);
      // ↓ debout sur les marches, assis : on se relève (les autres touches le font déjà).
      if (body.sit && body.aisle && body.k & KEY.down) body.sit = false;
      return;
    }
    if (!stillSince.has(person.id)) stillSince.set(person.id, t);
    if (!body.sit && t - stillSince.get(person.id) > 1.4) {
      body.sit = true;
      if (person.isMe) say(`marche-${person.id}`, x, lane - 110, pick(["On est bien, sur les marches.", "Assis. J'observe.", "Le bois est chaud."], person, t), t, { dur: 2 });
    }
  }

  // Ce que chacun fait (atterrir, s'asseoir) et les ↑ contre le fond.
  const watch = A.watcher();
  const upHeld = new Map();
  const stepAt = new Map();
  function people(crowd, t, dt) {
    watch(crowd, {
      sit: (person, ground) => sitOn(person, ground, t),
      land: (person, ground) => {
        landedOn(person, ground, t);
        const b = person.body;
        if ((b.landSpeed || 0) > 500 && b.y / K > 700) puff("dust", b.x / K, b.y / K, t, { n: 6, spread: 36, up: 26, r: 9 });
      },
    });
    for (const person of crowd) {
      const body = person.body;
      const up = Boolean(body.k & KEY.up);
      if (up && !upHeld.get(person.id) && !body.hop) {
        const spot = spotAt(body);
        if (spot) useSpot(person, spot, t);
      }
      upHeld.set(person.id, up);
      stairsSit(person, t);
      // La poussière des pas, sur la terre (pas sur le bois).
      const x = body.x / K;
      const lane = laneOf(body) / K;
      const speed = Math.hypot(body.vx, body.vy * 1.4);
      if (body.aisle && !body.hop && speed > 60 && levelOf(x, lane) === "dirt" && t - (stepAt.get(person.id) ?? -9) > 0.16) {
        stepAt.set(person.id, t);
        puff("dust", x - Math.sign(body.vx || 0) * 8, lane, t, { n: 1, spread: 8, up: 14, r: 6 * scaleAt(lane), vx: -body.vx * 0.1 });
      }
    }
  }

  // ---------- Le dessin ----------

  // Les fils du télégraphe : courbes qui pendent entre la façade et le poteau, et au-delà vers la droite ; elles
  // ondulent avec le vent et tremblent quand on secoue le poteau. Deux oiseaux s'y posent.
  const WIRES = [
    { a: [0, 201], b: [216, 215], sag: 4 },
    { a: [640, 190], b: [1296, 92], sag: 36 },
    { a: [640, 199], b: [1300, 104], sag: 38 },
    { a: [1418, 68], b: [1700, 54], sag: 10 },
    { a: [1420, 98], b: [1700, 88], sag: 10 },
  ];
  const wind = (t) => 0.6 + 0.4 * Math.sin(t * 0.21) * Math.sin(t * 0.077 + 1);
  function wireCurve(w, i, t) {
    const age = t - fx.wires;
    const shake = age >= 0 && age < 4 ? Math.sin(age * 11 + i) * 9 * Math.exp(-age * 1.1) : 0;
    const sway = Math.sin(t * 1.1 + i * 1.7) * 2.6 * wind(t) + shake;
    const cx = (w.a[0] + w.b[0]) / 2;
    const cy = (w.a[1] + w.b[1]) / 2 + w.sag + sway;
    return [w.a, [cx, cy], w.b];
  }
  const onCurve = ([a, c, b], u) => [
    (1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0],
    (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1],
  ];
  function wires(c, t) {
    c.save();
    c.lineCap = "round";
    c.strokeStyle = "#2a1c18";
    c.lineWidth = 2.3;
    WIRES.forEach((w, i) => {
      const [a, m, b] = wireCurve(w, i, t);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.quadraticCurveTo(m[0], m[1], b[0], b[1]);
      c.stroke();
    });
    c.restore();
  }

  // Les petits oiseaux du fil, et les corbeaux de la citerne : ils s'envolent quand on secoue le poteau (ou qu'on
  // monte chez eux) et reviennent un peu plus tard.
  const PERCH = [{ wire: 1, u: 0.38 }, { wire: 1, u: 0.47 }, { wire: 2, u: 0.66 }];
  const CROWS = [[1098, 276, -1], [1137, 259, 1], [1182, 280, 1]];
  // Ils partent pour de bon, hors de l'écran (d'où qu'ils décollent), battent des ailes tout du long, et reviennent.
  function flight(age, i, fromY) {
    if (age < 0 || age > 16) return null;
    const away = age < 3 ? smooth(0, 3, age) : age < 12 ? 1 : 1 - smooth(12, 16, age);
    const dx = (-260 - i * 70) * away + Math.sin(age * 2 + i) * 30 * away;
    const dy = -(fromY + 120 + i * 40) * away;
    return { dx, dy, away };
  }
  // Effrayer ceux qui volent déjà ne les ramène pas au fil : au loin ils y restent, au retour ils repartent d'où ils sont.
  function scareBirds(t) {
    const age = t - fx.crows;
    if (age < 0 || age >= 16) fx.crows = t;
    else if (age >= 12) fx.crows = t - (3 * (16 - age)) / 4;
    else if (age >= 3) fx.crows = t - 3;
  }
  // Un oiseau (faune.js) : x, y, ses pattes ; crow, un corbeau plutôt qu'un moineau.
  const CROW_LOOK = { body: "#2b2634", belly: "#4a4256", wing: "#221d2a", tail: "#1d1924", beak: "#5a5060", legs: "#3b3540", glossy: true, cheek: false };
  const SPARROW_LOOK = { body: "#7a5a44", belly: "#e8cfa8", wing: "#5e4433", beak: "#e0a040", legs: "#c9803a" };
  function bird(c, x, y, s, flap, t, crow = false) {
    window.Faune.bird(c, x, y - 10.4 * s, { ...(crow ? CROW_LOOK : SPARROW_LOOK), t, size: s * 1.05, flying: flap, blink: (t * 0.37) % 1 < 0.04 ? 1 : 0 });
  }
  function perched(c, t) {
    const age = t - fx.crows;
    PERCH.forEach((p, i) => {
      const curve = wireCurve(WIRES[p.wire], p.wire, t);
      const [x, y] = onCurve(curve, p.u);
      const f = flight(age, i, y);
      bird(c, x + (f?.dx || 0), y + (f?.dy || 0) + 1, 0.85, Boolean(f), t + i);
    });
    CROWS.forEach(([x, y, d], i) => {
      const f = flight(age - 0.15 * i, i + 1, y);
      const peck = !f && Math.sin(t * 0.9 + i * 2.3) > 0.93 ? 3 : 0;
      c.save();
      c.translate(x + (f?.dx || 0), y + (f?.dy || 0) + peck);
      c.scale(f ? 1 : d, 1);
      bird(c, 0, 0, 1.25, Boolean(f), t + i * 0.3, true);
      c.restore();
    });
  }

  // La cloche (pivot sous la traverse) et l'enseigne au caducée (pivot sous la potence) : elles se balancent au vent,
  // et beaucoup plus quand on les secoue.
  const BELL = { x: 1391, y: 103, w: 40, h: 52, px: 1404, py: 105 };
  const SIGN = { x: 986, y: 436, w: 64, h: 92, px: 1017, py: 439 };
  function swingOf(at, t, power, rate) {
    const age = t - at;
    return age >= 0 && age < 6 ? Math.sin(age * rate) * power * Math.exp(-age * 0.9) : 0;
  }
  function hanging(c, image, rect, angle) {
    if (!image) return;
    c.save();
    c.translate(rect.px, rect.py);
    c.rotate(angle);
    c.drawImage(image, rect.x - rect.px, rect.y - rect.py, rect.w, rect.h);
    c.restore();
  }
  let lastCreak = 0;
  function swingers(c, t) {
    const gust = wind(t);
    const signAngle = Math.sin(t * 1.3) * 0.05 * gust + Math.sin(t * 0.37) * 0.02 + swingOf(fx.sign, t, 0.32, 5.2);
    hanging(c, art().enseigne, SIGN, signAngle);
    const bellAngle = Math.sin(t * 1.7 + 1) * 0.04 * gust + swingOf(fx.bell, t, 0.45, 7);
    hanging(c, art().cloche, BELL, bellAngle);
    // Le grincement de l'enseigne, de temps en temps, quand le vent forcit.
    if (gust > 0.92 && t - lastCreak > 7) {
      lastCreak = t;
      sfx("grincement", 1017, 450, 0.35);
    }
  }

  // La porte qui s'ouvre vers l'intérieur (gonds à droite) : derrière, le cabinet du docteur, peint une fois sur un
  // calque (le mur de planches, le plancher, l'armoire à fioles, la planche d'anatomie, la lampe et sa lueur).
  let cabinet = null;
  function interior() {
    if (cabinet) return cabinet;
    const S = 3;
    const w = DOOR.w;
    const h = DOOR.h;
    const canvas = document.createElement("canvas");
    canvas.width = w * S;
    canvas.height = h * S;
    const c = canvas.getContext("2d");
    c.scale(S, S);
    c.lineJoin = c.lineCap = "round";
    const ink = "#1c0f0a";
    // Le mur du fond : des planches chaudes, plus sombres vers le haut.
    const wall = c.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, "#3a2015");
    wall.addColorStop(0.55, "#7a4a2a");
    wall.addColorStop(1, "#5a331d");
    c.fillStyle = wall;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(28, 15, 10, .45)";
    c.lineWidth = 1;
    for (let x = 9; x < w; x += 13) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 0.5, h * 0.76); c.stroke(); }
    // Le plancher, en perspective vers le fond.
    const floorY = h * 0.76;
    c.fillStyle = "#4a2a18";
    c.fillRect(0, floorY, w, h - floorY);
    c.strokeStyle = "rgba(20, 10, 6, .5)";
    for (let i = -4; i <= 8; i += 1) { c.beginPath(); c.moveTo(w / 2 + i * 6, floorY); c.lineTo(w / 2 + i * 22, h); c.stroke(); }
    c.fillStyle = "rgba(0, 0, 0, .35)";
    c.fillRect(0, floorY - 1.5, w, 3);
    // La planche d'anatomie, punaisée au mur : un squelette tout simple.
    c.fillStyle = "#e9d8b0";
    c.strokeStyle = ink;
    c.lineWidth = 1.6;
    c.beginPath();
    c.rect(w - 34, 26, 24, 40);
    c.fill();
    c.stroke();
    c.strokeStyle = "#5a4636";
    c.lineWidth = 1.3;
    const sx = w - 22;
    c.beginPath();
    c.arc(sx, 34, 3.2, 0, TAU);
    c.moveTo(sx, 37.5); c.lineTo(sx, 54);
    for (let r = 0; r < 3; r += 1) { c.moveTo(sx - 5, 41 + r * 3); c.lineTo(sx + 5, 41 + r * 3); }
    c.moveTo(sx - 7, 44); c.lineTo(sx - 5, 40); c.moveTo(sx + 7, 44); c.lineTo(sx + 5, 40);
    c.moveTo(sx, 54); c.lineTo(sx - 4, 63); c.moveTo(sx, 54); c.lineTo(sx + 4, 63);
    c.stroke();
    // L'armoire à fioles, à gauche : deux étagères et des flacons de couleur.
    c.fillStyle = "#3b2114";
    c.strokeStyle = ink;
    c.lineWidth = 1.8;
    c.beginPath();
    c.rect(4, 40, 32, floorY - 40);
    c.fill();
    c.stroke();
    c.fillStyle = "#6b4026";
    for (const y of [62, 88, 114]) c.fillRect(6, y, 28, 3);
    const bottles = [["#5fae6a", 9, 62, 6, 10], ["#c7743a", 17, 62, 5, 13], ["#6f8fd6", 25, 62, 6, 8], ["#e2c25a", 10, 88, 5, 9], ["#b0473f", 18, 88, 7, 12], ["#7ac0b5", 27, 88, 4, 7], ["#d8d0c0", 12, 114, 9, 6]];
    for (const [color, x, base, bw, bh] of bottles) {
      c.fillStyle = color;
      c.beginPath();
      c.rect(x, base - bh, bw, bh);
      c.rect(x + bw / 2 - 1, base - bh - 3, 2, 3);
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, .45)";
      c.fillRect(x + 1, base - bh + 1, 1.2, bh - 2);
    }
    // La table d'examen, au fond à droite, et son drap.
    c.fillStyle = "#2a160d";
    c.fillRect(w - 40, floorY - 18, 3, 18);
    c.fillRect(w - 8, floorY - 18, 3, 18);
    c.fillStyle = "#d9cdb6";
    c.strokeStyle = ink;
    c.lineWidth = 1.6;
    c.beginPath();
    c.rect(w - 44, floorY - 24, 42, 7);
    c.fill();
    c.stroke();
    // La lampe à pétrole posée sur l'armoire, et sa lueur sur le mur.
    const glowG = c.createRadialGradient(22, 34, 0, 22, 34, 70);
    glowG.addColorStop(0, "rgba(255, 210, 130, .75)");
    glowG.addColorStop(0.4, "rgba(255, 170, 80, .25)");
    glowG.addColorStop(1, "rgba(255, 150, 60, 0)");
    c.fillStyle = glowG;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#3a2a1a";
    c.fillRect(17, 36, 10, 4);
    c.fillStyle = "#ffd98a";
    c.strokeStyle = ink;
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(22, 30, 4, 6, 0, 0, TAU);
    c.fill();
    c.stroke();
    // L'embrasure : l'ombre du chambranle sur les côtés et en haut (la pièce est en retrait).
    const side = c.createLinearGradient(0, 0, w, 0);
    side.addColorStop(0, "rgba(12, 6, 4, .55)");
    side.addColorStop(0.12, "rgba(12, 6, 4, 0)");
    side.addColorStop(0.88, "rgba(12, 6, 4, 0)");
    side.addColorStop(1, "rgba(12, 6, 4, .6)");
    c.fillStyle = side;
    c.fillRect(0, 0, w, h);
    const top = c.createLinearGradient(0, 0, 0, 30);
    top.addColorStop(0, "rgba(12, 6, 4, .7)");
    top.addColorStop(1, "rgba(12, 6, 4, 0)");
    c.fillStyle = top;
    c.fillRect(0, 0, w, 30);
    cabinet = canvas;
    return canvas;
  }
  function door(c, t, open) {
    const knock = t - fx.door;
    const rattle = knock >= 0 && knock < 0.8 ? Math.sin(knock * 40) * 1.2 * (1 - knock / 0.8) : 0;
    const image = art().decor;
    if (!image) return;
    const s = (image.naturalWidth || image.width) / 1672;
    if (open < 0.02) {
      if (rattle) {
        c.drawImage(interior(), DOOR.x, DOOR.y, DOOR.w, DOOR.h);
        c.drawImage(image, DOOR.x * s, DOOR.y * s, DOOR.w * s, DOOR.h * s, DOOR.x + rattle, DOOR.y, DOOR.w, DOOR.h);
      }
      return;
    }
    c.drawImage(interior(), DOOR.x, DOOR.y, DOOR.w, DOOR.h);
    // Le battant tourne vers l'intérieur autour de ses gonds (à droite) : il se resserre, son bord libre recule (un
    // peu plus court, la perspective) et passe dans l'ombre. On le dessine en tranches verticales.
    const angle = open * 1.25;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const hinge = DOOR.x + DOOR.w;
    const width = DOOR.w * cos;
    const SLICES = 12;
    for (let i = 0; i < SLICES; i += 1) {
      const u0 = i / SLICES;
      const u1 = (i + 1) / SLICES;
      // u : 0 au bord libre (à gauche), 1 au gond.
      const shrink = 0.1 * sin * (1 - (u0 + u1) / 2);
      const h = DOOR.h * (1 - shrink);
      const y = DOOR.y + (DOOR.h - h) / 2;
      const x0 = hinge - width * (1 - u0);
      const x1 = hinge - width * (1 - u1);
      c.drawImage(image, (DOOR.x + DOOR.w * u0) * s, DOOR.y * s, (DOOR.w / SLICES) * s, DOOR.h * s, x0, y, x1 - x0 + 0.6, h);
    }
    // Le battant passe dans l'ombre en tournant.
    c.fillStyle = `rgba(24, 12, 7, ${0.45 * sin})`;
    c.beginPath();
    c.moveTo(hinge - width, DOOR.y + DOOR.h * 0.05 * sin);
    c.lineTo(hinge, DOOR.y);
    c.lineTo(hinge, DOOR.y + DOOR.h);
    c.lineTo(hinge - width, DOOR.y + DOOR.h * (1 - 0.05 * sin));
    c.closePath();
    c.fill();
    // L'épaisseur du battant, sur son bord libre (le bois clair de la tranche).
    const edge = 4 * sin;
    if (edge > 0.5) {
      c.fillStyle = "#b07a4a";
      c.strokeStyle = "#1c0f0a";
      c.lineWidth = 1.2;
      c.beginPath();
      c.rect(hinge - width - edge, DOOR.y + DOOR.h * 0.05 * sin, edge, DOOR.h * (1 - 0.1 * sin));
      c.fill();
      c.stroke();
    }
  }

  // La lanterne vacille (et s'emballe quand on la tape).
  function lantern(c, t, n) {
    const age = t - fx.lantern;
    const boost = age >= 0 && age < 2 ? 1 + 0.8 * Math.exp(-age * 2) : 1;
    const flick = (0.82 + 0.12 * Math.sin(t * 13) * Math.sin(t * 4.7) + (Math.sin(t * 31) > 0.97 ? -0.3 : 0)) * boost;
    c.save();
    c.globalCompositeOperation = "lighter";
    glow(c, 684, 472, 16, 0.55 * flick, FLAME);
    glow(c, 684, 474, 48 + 30 * n, (0.12 + 0.3 * n) * flick, WARM);
    c.restore();
  }

  // La chaleur fait onduler les mesas, en plein jour : des bandes de l'image redessinées un peu décalées.
  const HAZE = [[0, 372, 146, 482], [1224, 338, 1348, 478], [1392, 300, 1438, 470]];
  function haze(c, t, day) {
    const image = art().decor;
    if (!image || day < 0.4) return;
    const s = (image.naturalWidth || image.width) / 1672;
    const amp = 1.6 * smooth(0.4, 0.9, day);
    for (const [x1, y1, x2, y2] of HAZE) {
      for (let y = y1; y < y2; y += 4) {
        const dx = Math.sin(t * 2.6 + y * 0.21) * amp * ((y - y1) / (y2 - y1) * 0.6 + 0.4);
        c.drawImage(image, x1 * s, y * s, (x2 - x1) * s, 4 * s, x1 + dx, y, x2 - x1, 4);
      }
    }
  }

  // Le chariot qu'on pousse : il tremble, sa grande roue tourne d'un quart de tour.
  const WHEEL = { x: 1546, y: 625, r: 40 };
  function wagon(c, t) {
    const image = art().decor;
    if (!image) return;
    const s = (image.naturalWidth || image.width) / 1672;
    const age = t - fx.wagon;
    if (age < 0 || age > 2.2) return;
    const shake = Math.sin(age * 30) * 2.4 * (1 - age / 2.2);
    c.drawImage(image, 1418 * s, 528 * s, 200 * s, 150 * s, 1418 + shake, 528 - Math.abs(shake) * 0.5, 200, 150);
    // La roue : un disque de l'image, tourné.
    const turn = smooth(0, 1.4, age) * 0.9;
    c.save();
    c.beginPath();
    c.arc(WHEEL.x + shake, WHEEL.y, WHEEL.r, 0, TAU);
    c.clip();
    c.translate(WHEEL.x + shake, WHEEL.y);
    c.rotate(turn);
    c.drawImage(image, (WHEEL.x - WHEEL.r) * s, (WHEEL.y - WHEEL.r) * s, WHEEL.r * 2 * s, WHEEL.r * 2 * s, -WHEEL.r, -WHEEL.r, WHEEL.r * 2, WHEEL.r * 2);
    c.restore();
  }

  // Les gouttes de la citerne, une toutes les 3 s, qui font une petite flaque sur la plateforme.
  function drips(c, t, crowd) {
    const period = 3.1;
    const local = t % period;
    const y = 412 + Math.min(1, local / 0.7) ** 2 * 250;
    c.fillStyle = "rgba(170, 215, 255, .9)";
    if (local < 0.7) {
      c.beginPath();
      c.ellipse(1188, y, 2.2, 3.4, 0, 0, TAU);
      c.fill();
    } else if (local < 1.1) {
      const k = (local - 0.7) / 0.4;
      c.strokeStyle = `rgba(170, 215, 255, ${1 - k})`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(1188, 664, 4 + k * 10, 1.5 + k * 2.5, 0, 0, TAU);
      c.stroke();
    }
    c.fillStyle = "rgba(90, 60, 40, .35)";
    c.beginPath();
    c.ellipse(1190, 666, 16, 3.5, 0, 0, TAU);
    c.fill();
    // Au pied de la citerne, les gouttes prennent la lumière quand quelqu'un vient boire.
    const visitor = window.WorldMaps.desktop && crowd.some((p) => Math.abs(p.body.x / K - 1190) < 105 && Math.abs(p.body.y / K - 660) < 90);
    if (visitor) {
      const phase = (t * 0.8) % 1;
      c.strokeStyle = `rgba(185, 225, 255, ${0.38 * (1 - phase)})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(1190, 664, 5 + phase * 19, 1.5 + phase * 4, 0, 0, TAU);
      c.stroke();
    }
  }

  function drawWeed(c, wd, w, t) {
    const s = scaleAt(wd.lane);
    const hopAge = t - (weedHops.get(w.seed) ?? -9);
    const extra = hopAge >= 0 && hopAge < 0.8 ? Math.sin(hopAge / 0.8 * Math.PI) * 60 : 0;
    const y = wd.lane - (wd.bounce + extra) * s;
    // L'ombre sur la terre.
    c.fillStyle = "rgba(90, 50, 20, .22)";
    c.beginPath();
    c.ellipse(wd.x, wd.lane, w.r * s * 0.9, 4 * s, 0, 0, TAU);
    c.fill();
    window.Virevoltant.draw(c, wd.x, y - w.r * s, w.r * s, wd.spin, w.seed);
  }

  // Le tatou : carapace à bandes, long museau, grandes oreilles ; roulé en boule quand on l'approche.
  // Les tatous (v2) : la carapace bombée en bandes, chaque bande en volume avec son liseré clair et ses écailles, la
  // tête en museau pointu qui renifle, une grande oreille, un œil brillant qui cligne, les joues roses, des pattes
  // griffues qui trottinent, la queue annelée. En boule : la carapace refermée qui respire, l'oreille et le bout du
  // museau qui dépassent, l'œil fermé.
  const DILLO = { shell: "#c9ab98", band: "#b2907e", skin: "#b49384", dark: "#8c6e64", line: "#2a1c22" };
  function drawArmadillo(c, x, y, s, d, curl, t, moving, sniff) {
    const F = window.Faune;
    const K = DILLO;
    c.save();
    c.translate(x, y);
    c.scale(s * d, s);
    c.lineJoin = "round";
    c.lineCap = "round";
    // L'ombre au sol.
    const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 26);
    shadow.addColorStop(0, "rgba(80, 45, 20, .3)");
    shadow.addColorStop(1, "rgba(80, 45, 20, 0)");
    c.fillStyle = shadow;
    c.save();
    c.scale(1, 0.2);
    c.beginPath();
    c.arc(0, 0, 26, 0, TAU);
    c.fill();
    c.restore();
    const ink = { ink: K.line };
    if (curl > 0.5) {
      const breath = 1 + Math.sin(t * 3) * 0.015;
      c.translate(0, -16);
      c.scale(breath, 1 / breath);
      // La queue, enroulée dessous.
      const tail = new Path2D();
      tail.moveTo(-9, 13);
      tail.quadraticCurveTo(0, 19, 8, 13.5);
      tail.quadraticCurveTo(0, 14, -7, 10);
      tail.closePath();
      F.body(c, tail, K.dark, { top: 10, bottom: 19, line: 1.8, ...ink });
      const ball = new Path2D();
      ball.ellipse(0, 0, 19, 16.5, 0, 0, TAU);
      F.body(c, ball, K.shell, { top: -16.5, bottom: 16.5, line: 2.2, belly: -0.15, back: 0.12, shine: [-6, -10, 6], ...ink });
      // Les bandes, chacune avec son liseré clair et sa rangée d'écailles.
      c.save();
      c.clip(ball);
      for (const bx of [-13, -7, -1, 5, 11]) {
        c.strokeStyle = "rgba(255, 240, 220, .45)";
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(bx + 1.4, 0, 7, 18, 0, -Math.PI / 2, Math.PI / 2);
        c.stroke();
        c.strokeStyle = "rgba(70, 40, 40, .75)";
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(bx, 0, 7, 18, 0, -Math.PI / 2, Math.PI / 2);
        c.stroke();
        c.fillStyle = "rgba(90, 55, 50, .25)";
        for (const sy of [-9, -3, 3, 9]) {
          c.beginPath();
          c.ellipse(bx + 3.6 + Math.abs(sy) * 0.04, sy, 1.1, 1.8, 0, 0, TAU);
          c.fill();
        }
      }
      c.restore();
      // L'oreille et le museau qui dépassent, l'œil fermé (il dort, ou il boude).
      c.save();
      c.translate(10, -7);
      c.rotate(-0.5);
      const ear = new Path2D();
      ear.ellipse(0, -2.5, 2.8, 5, 0, 0, TAU);
      F.body(c, ear, K.skin, { top: -7.5, bottom: 2.5, line: 1.8, ...ink });
      c.fillStyle = "rgba(255, 150, 160, .6)";
      c.beginPath();
      c.ellipse(0.3, -2.5, 1.3, 3.2, 0, 0, TAU);
      c.fill();
      c.restore();
      const snout = new Path2D();
      snout.moveTo(12, 0);
      snout.quadraticCurveTo(21, 1, 20, 8);
      snout.quadraticCurveTo(15, 11, 11, 7);
      snout.closePath();
      F.body(c, snout, K.skin, { top: 0, bottom: 11, line: 1.8, ...ink });
      c.fillStyle = "#ff9fae";
      c.beginPath();
      c.arc(19.4, 7.4, 1.5, 0, TAU);
      c.fill();
      F.eye(c, 13.5, 1.5, 1.8, { blink: 1, ink: K.line });
      F.blush(c, 14.5, 5.5, 2.4, 1.4, 0.5);
      c.restore();
      return;
    }
    const step = moving ? t * 14 : 0;
    // Une patte : une jambe courte qui trotte, le pied et ses griffes.
    const leg = (lx, ph, color) => {
      const k = moving ? Math.sin(step + ph) : 0;
      const lift = moving ? Math.max(0, -Math.cos(step + ph)) * 2.2 : 0;
      c.save();
      c.translate(lx + k * 2.4, -lift);
      const limb = new Path2D();
      limb.moveTo(-3.6, -9);
      limb.quadraticCurveTo(-4.2, -2, -3.4, 0);
      limb.lineTo(4, 0);
      limb.quadraticCurveTo(4.4, -3, 3.4, -9);
      limb.closePath();
      F.body(c, limb, color, { top: -9, bottom: 0, line: 1.8, belly: 0.15, ...ink });
      c.strokeStyle = K.line;
      c.lineWidth = 1;
      for (const cx of [1.4, 3, 4.6]) {
        c.beginPath();
        c.moveTo(cx, -0.4);
        c.lineTo(cx + 1.3, 0.5);
        c.stroke();
      }
      c.restore();
    };
    leg(-8, Math.PI, K.dark);
    leg(14, 0, K.dark);
    // La queue annelée, qui se balance un peu en marchant.
    const sway = moving ? Math.sin(step * 0.5) * 1.5 : Math.sin(t * 1.3) * 0.8;
    const tail = new Path2D();
    tail.moveTo(-21, -13);
    tail.quadraticCurveTo(-33, -11, -41, -3 + sway);
    tail.quadraticCurveTo(-32, -5, -21, -7);
    tail.closePath();
    F.body(c, tail, K.band, { top: -13, bottom: -3, line: 1.8, belly: 0.2, ...ink });
    c.save();
    c.clip(tail);
    c.strokeStyle = "rgba(70, 40, 40, .55)";
    c.lineWidth = 1.1;
    for (const rx of [-26, -30, -34, -37.5]) {
      c.beginPath();
      c.moveTo(rx, -14);
      c.lineTo(rx - 1, -2);
      c.stroke();
    }
    c.restore();
    // La carapace : le dôme en volume, ses bandes (chacune son liseré clair et ses écailles), le bord festonné.
    const shell = new Path2D();
    shell.moveTo(-24, -6);
    shell.bezierCurveTo(-25, -31, 19, -33, 21, -8);
    shell.quadraticCurveTo(15, -5, 10, -6.5);
    shell.quadraticCurveTo(5, -4, 0, -5.5);
    shell.quadraticCurveTo(-5, -4, -10, -5.5);
    shell.quadraticCurveTo(-17, -4, -24, -6);
    shell.closePath();
    F.body(c, shell, K.shell, { top: -30, bottom: -4, line: 2.2, belly: -0.18, back: 0.14, shine: [-6, -24, 8], ...ink });
    c.save();
    c.clip(shell);
    c.fillStyle = "rgba(90, 60, 55, .18)";
    c.fillRect(-26, -32, 11, 30);
    c.fillRect(12, -32, 11, 30);
    for (let i = -10; i <= 6; i += 4) {
      const top = -26 + Math.abs(i) * 0.12;
      c.strokeStyle = "rgba(255, 240, 220, .45)";
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(i + 1.3, top);
      c.quadraticCurveTo(i + 3.3, -15, i + 1.3, -5);
      c.stroke();
      c.strokeStyle = "rgba(70, 45, 45, .7)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(i, top);
      c.quadraticCurveTo(i + 2, -15, i, -5);
      c.stroke();
      c.fillStyle = "rgba(90, 55, 50, .22)";
      for (const sy of [-21, -15, -9]) {
        c.beginPath();
        c.ellipse(i + 2.4, sy, 0.9, 1.6, 0, 0, TAU);
        c.fill();
      }
    }
    c.restore();
    leg(-13, 0, K.skin);
    leg(9, Math.PI, K.skin);
    // La tête : le museau pointu qui renifle, la grande oreille, l'œil qui cligne, la joue rose, le bout du nez.
    const nose = sniff ? Math.sin(t * 18) * 1.5 : 0;
    const bob = moving ? Math.sin(step * 2) * 0.5 : 0;
    c.save();
    c.translate(0, bob);
    const ear = new Path2D();
    ear.ellipse(19.5, -21, 3.8, 6.5, -0.3, 0, TAU);
    F.body(c, ear, K.skin, { top: -27.5, bottom: -14.5, line: 1.8, ...ink });
    c.fillStyle = "rgba(255, 150, 160, .6)";
    c.beginPath();
    c.ellipse(20, -21, 1.9, 4.5, -0.3, 0, TAU);
    c.fill();
    const head = new Path2D();
    head.moveTo(15, -17);
    head.bezierCurveTo(22, -21, 29, -16, 36 + nose, -9.5);
    head.quadraticCurveTo(37.5 + nose, -7, 35 + nose, -6.5);
    head.bezierCurveTo(28, -4, 20, -3.5, 15, -7);
    head.closePath();
    F.body(c, head, K.skin, { top: -19, bottom: -4, line: 2, belly: 0.25, shine: [21, -16, 3], ...ink });
    c.fillStyle = "#ff9fae";
    c.beginPath();
    c.arc(36 + nose, -8.2, 1.6, 0, TAU);
    c.fill();
    const blink = (t * 0.3) % 1 < 0.04 ? 1 : 0;
    F.eye(c, 24, -12.5, 2.3, { look: [0.6, 0], blink, ink: K.line });
    F.blush(c, 25, -8, 2.8, 1.6, 0.5);
    c.restore();
    c.restore();
  }

  // Le chapeau du cowboy, le bandage du patient, la pipe du docteur (posés sur le personnage dessiné).
  function cowboyHat(ctx, x, y, s, d) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * d, s);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#8a5a32";
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 5.5, -0.06, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.bezierCurveTo(-14, -17, -6, -19, 0, -14);
    ctx.bezierCurveTo(6, -19, 14, -17, 13, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#4a2e1c";
    ctx.fillRect(-12.5, -4.5, 25, 3.5);
    ctx.restore();
  }
  function bandage(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = "#f6f0e4";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 10, 15, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.strokeStyle = "#c2302a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, -4);
    ctx.lineTo(3, -4);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, -1);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Animation ----------
  let lastT = 0;
  let lastCrowd = [];
  let lastMoan = null;
  let lastPlea = null;
  let pleaVisit = null;
  let lastHowl = null;
  let lastSpur = 0;
  let lastCowLine = null;
  let lastDocLine = null;
  let lastHarmonica = null;
  const talked = new Map();

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    maskCtx().clearRect(0, 0, W, Maps.H || 720);
    const now = performance.now();
    const n = A.night();
    const day = 1 - n;
    people(crowd, t, dt);
    onImage(ctx, (c) => {
      drawRungs(c);
      drawWanted(c, t);
    });

    // Le docteur.
    const doc = doctorAt(t);
    if (doc.out) {
      pose(DOCTOR, doc.moving, doc.d, doc.moving ? 70 : 0, dt);
      where.set("docteur", { x: doc.x, y: doc.y, s: scaleAt(doc.y), d: doc.d });
      const slot = Math.floor((doc.local - 5) / 7);
      // Deux répliques par sortie (le créneau du milieu laisse la place au patient).
      if (!doc.moving && doc.local > 5 && slot !== lastDocLine && slot !== 1) {
        lastDocLine = slot;
        const line = nth(DOC_LINES, Math.floor(t / DOC_PERIOD) * 3 + slot);
        say("docteur", doc.x, doc.y - 120, line, t, { dur: 2.8 });
        sfx("chatter", doc.x, doc.y, 0.5);
      }
      // La pipe : une bouffée toutes les 2 s.
      if (doc.smoking && Math.floor(t / 2.1) !== Math.floor((t - dt) / 2.1)) puff("smoke", doc.x + doc.d * 16, doc.y - 70, t, { n: 2, spread: 4, up: 26, r: 6, life: 2.2, vx: -8 });
    } else where.delete("docteur");

    // Le patient : un gémissement toutes les 11 s ; le soir, l'harmonica ; au cœur de la nuit, il dort sur son banc
    // (réveillé un instant si on le dérange).
    const rise = t >= patientResponse.at && t - patientResponse.at < 0.22 ? patientResponse.rise : 0;
    PATIENT.dozing = rise < 0.05 && asleep("patient", t);
    pose(PATIENT, false, rise > 0.05 || PATIENT.dozing || Math.sin(t * 0.13) > 0.6 ? 1 : -1, 0, dt);
    PATIENT.person.body.sit = rise < 0.35;
    PATIENT.person.anim.asleep = PATIENT.dozing && t - (PATIENT.wokeAt ?? -99) > 3.2 ? 1 : 0;
    where.set("patient", { x: PATIENT_AT.x + 14 * rise, y: PATIENT_AT.y + (PORCH.back - PATIENT_AT.y) * rise, s: scaleAt(PORCH.back), d: PATIENT.person.body.d, bench: true });
    const moan = Math.floor(t / 11);
    if (moan !== lastMoan) {
      if (lastMoan !== null && PATIENT.person.anim.asleep) sfx("snore", PATIENT_AT.x, PATIENT_AT.y, 0.3);
      else if (lastMoan !== null && !PATIENT.dozing) {
        if (n > 0.55 && moan % 2) {
          sfx("harmonica", PATIENT_AT.x, PATIENT_AT.y, 0.6);
          lastHarmonica = t;
        } else {
          const docOut = doctorAt(t).out;
          // Il ne parle qu'un tour sur deux (le silence compte aussi) ; au docteur, une fois par sortie.
          const doc = doctorAt(t);
          if (doc.out && moan !== lastPlea && Math.floor(t / DOC_PERIOD) !== pleaVisit) {
            pleaVisit = Math.floor(t / DOC_PERIOD);
            lastPlea = moan;
            const [ask, answer] = nth(PLEAS, pleaVisit);
            say("patient", PATIENT_AT.x, PATIENT_AT.y - 110, ask, t, { dur: 2.4 });
            say("docteur", doc.x, doc.y - 120, answer, t + 2.4, { dur: 2.6 });
            sfx("gemissement", PATIENT_AT.x, PATIENT_AT.y, 0.5);
          } else if (!doc.out && moan % 2 === 0) {
            say("patient", PATIENT_AT.x, PATIENT_AT.y - 110, nth(MOANS, moan / 2), t, { dur: 2.4 });
            sfx("gemissement", PATIENT_AT.x, PATIENT_AT.y, 0.6);
          }
        }
      }
      lastMoan = moan;
    }

    // Le cowboy.
    const cow = cowboyAt(t);
    if (cow) {
      pose(COWBOY, cow.moving, cow.d, cow.moving ? 80 : 0, dt);
      where.set("cowboy", { x: cow.x, y: cow.y, s: scaleAt(cow.y), d: cow.d });
      if (cow.moving && t - lastSpur > 0.62) {
        lastSpur = t;
        sfx("eperons", cow.x, cow.y, 0.35);
        puff("dust", cow.x, cow.y, t, { n: 1, spread: 8, up: 12, r: 7 * scaleAt(cow.y) });
      }
      if (cow.pause && lastCowLine !== cow.lap) {
        lastCowLine = cow.lap;
        say("cowboy", cow.x, cow.y - 130, nth(COW_LINES, cow.lap), t, { dur: 2.8 });
        sfx("chatter", cow.x, cow.y, 0.6);
      }
    } else where.delete("cowboy");

    // Le tatou (il se roule en boule si quelqu'un approche).
    const arma = armadilloAt(t);
    if (arma) {
      if (t - armaCurl.at < 3.2) armaPause += dt;
      const near = crowd.find((p) => p.body.aisle && Math.abs(p.body.x / K - arma.x) < 60 && Math.abs(laneOf(p.body) / K - arma.y) < 34);
      if (near && t - armaCurl.at > 4 && armaPause < 9) {
        armaCurl = { at: t };
        sfx("pop", arma.x, arma.y, 0.5);
        say("tatou", arma.x, arma.y - 60, pick(["Le tatou se roule en boule.", "Boule. Pas touche.", "Le tatou boude."], near, t), t, { dur: 2 });
      }
      where.set("tatou", { ...arma, s: scaleAt(arma.y), curl: t - armaCurl.at < 3.2 ? 1 : 0 });
    } else {
      armaPause = 0;
      where.delete("tatou");
    }

    // Les boules d'herbe : elles sautent par-dessus qui elles croisent.
    WEEDS.forEach((w, i) => {
      const wd = weedAt(w, i, t);
      if (!wd) return;
      const hit = crowd.find((p) => p.body.aisle && Math.abs(p.body.x / K - wd.x) < 30 && Math.abs(laneOf(p.body) / K - wd.lane) < 22);
      if (hit && t - (weedHops.get(w.seed) ?? -9) > 1.2) {
        weedHops.set(w.seed, t);
        sfx("crunch", wd.x, wd.lane, 0.35);
      }
    });

    // Un coyote hurle sur la mesa, la nuit, toutes les 26 s.
    const howl = Math.floor(t / 26);
    if (howl !== lastHowl) {
      if (lastHowl !== null && n > 0.5) sfx("hurlement", COYOTE.x, COYOTE.y, 0.7);
      lastHowl = howl;
    }

    bumps(crowd, t);
    onImage(ctx, (c) => {
      haze(c, t, day);
      coyote(c, t, n);
      wires(c, t);
      perched(c, t);
      swingers(c, t);
      door(c, t, doc.door);
      lantern(c, t, n);
      wagon(c, t);
      drips(c, t, crowd);
    });
    // Les personnages du lieu et ce qui roule, du fond vers l'avant, sous les joueurs.
    drawLocals(ctx, t, now, (w) => !inFront(w, crowd));
    onImage(ctx, (c) => drawPuffs(c, t, dt));
  }

  // Ce qui vit au sol, rangé par profondeur. filter : ceux qu'on dessine maintenant (sous ou sur les joueurs).
  function locals(t) {
    const list = [];
    const doc = where.get("docteur");
    if (doc) list.push({ id: "docteur", lane: doc.y, ...doc });
    const pat = where.get("patient");
    if (pat) list.push({ id: "patient", lane: PORCH.back, ...pat });
    const cow = where.get("cowboy");
    if (cow) list.push({ id: "cowboy", lane: cow.y, ...cow });
    const arma = where.get("tatou");
    if (arma) list.push({ id: "tatou", lane: arma.y, ...arma });
    WEEDS.forEach((w, i) => {
      const wd = weedAt(w, i, t);
      if (wd) list.push({ id: `weed${i}`, lane: wd.lane, x: wd.x, y: wd.lane, s: scaleAt(wd.lane), weed: w, wd });
    });
    return list.sort((a, b) => a.lane - b.lane);
  }
  // Un personnage du lieu passe devant un joueur plus au fond que lui (et tout proche).
  const inFront = (w, crowd) => crowd.some((p) => {
    const lane = laneOf(p.body) / K;
    return p.body.aisle && lane < w.lane - 2 && Math.abs(p.body.x / K - w.x) < 60;
  });
  function drawLocals(ctx, t, now, filter) {
    for (const w of locals(t)) {
      if (!filter(w)) continue;
      if (w.weed) { onImage(ctx, (c) => drawWeed(c, w.wd, w.weed, t)); continue; }
      if (w.id === "tatou") {
        onImage(ctx, (c) => drawArmadillo(c, w.x, w.y, w.s, w.d, w.curl, t, w.moving && !w.curl, w.sniff));
        continue;
      }
      const n = w.id === "docteur" ? DOCTOR : w.id === "patient" ? PATIENT : COWBOY;
      drawPerson(ctx, n, w.x, w.y, w.s, now);
      // Leur silhouette, pour que les vitres allumées (peintes après la nuit) passent derrière eux.
      if (w.id !== "cowboy") drawPerson(maskCtx(), n, w.x, w.y, w.s * 1.04, now);
      const head = P(w.y) - topOf(n.person) * w.s;
      if (w.id === "cowboy") cowboyHat(ctx, P(w.x) + w.d * 1.5 * w.s, head + 8 * w.s, w.s, w.d);
      if (w.id === "patient") bandage(ctx, P(w.x) + 2 * w.s, head + 12 * w.s, w.s);
      if (w.id === "patient" && n.person.anim.asleep) snores(ctx, P(w.x), head, w.s, now);
      if (w.id === "docteur") {
        // La pipe.
        ctx.save();
        ctx.translate(P(w.x) + w.d * 13 * w.s, head + 30 * w.s);
        ctx.scale(w.d * w.s, w.s);
        ctx.strokeStyle = "#2a1a12";
        ctx.lineWidth = 2;
        ctx.fillStyle = "#6a4024";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(9, 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(8, -2, 6, 7, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Les Z qui montent en grossissant au-dessus d'un dormeur (comme au-dessus d'un joueur endormi).
  function snores(ctx, x, head, s, now) {
    ctx.save();
    ctx.font = `800 15px ${window.WorldArt?.FONT || "sans-serif"}`;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (now / 2400 + i / 3) % 1;
      const size = (0.7 + p * 0.7) * s;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 4) * (1 - p);
      ctx.translate(x + (14 + p * 20 + Math.sin(p * 6 + i) * 4) * s, head - (8 + p * 32) * s);
      ctx.scale(size, size);
      ctx.rotate(-0.2);
      ctx.strokeStyle = Ink.INK;
      ctx.strokeText("Z", 0, 0);
      ctx.fillStyle = "#f2f6ff";
      ctx.fillText("Z", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  // Rentrer dans le cowboy ou le docteur : il répond, pas plus d'une fois toutes les 6 s.
  function bumps(crowd, t) {
    for (const person of crowd) {
      if (!person.body.aisle) continue;
      const lane = laneOf(person.body) / K;
      for (const id of ["cowboy", "docteur"]) {
        const w = where.get(id);
        if (!w || Math.abs(w.x - person.body.x / K) > 30 || Math.abs(w.y - lane) > 16) continue;
        if (t - (talked.get(id) ?? -9) < 6) continue;
        talked.set(id, t);
        const lines = id === "cowboy" ? ["Hé. Doucement.", "Tu cherches les ennuis ?", "Belle tête. Pour un étranger."] : ["Pas de contact. C'est contagieux.", "Prenez rendez-vous.", "Tirez la langue. Non, rentrez-la."];
        say(id, w.x, w.y - 125, pick(lines, person, t), t, { dur: 2.4 });
        sfx("chatter", w.x, w.y, 0.7);
      }
    }
  }

  // Le coyote, assis sur la crête de la mesa de droite : la nuit seulement. Ses pattes et sa queue sont posées sur la
  // crête relevée sur l'illustration (y ≈ 328 sous lui) ; il respire, remue la queue, tourne la tête, bouge une oreille,
  // et toutes les 26 s lève le museau et ouvre la gueule pour hurler. Cerné d'encre comme le décor.
  const COYOTE = { x: 1562, y: 329, s: 1.15 };
  const coyoteEye = { x: 0, y: 0 };
  function coyote(c, t, n) {
    coyoteEye.x = 0;
    if (n < 0.35) return;
    const local = t % 26;
    const raise = local < 3.4 ? Math.sin(local / 3.4 * Math.PI) : 0;
    const open = local > 0.5 && local < 2.9 ? Math.sin((local - 0.5) / 2.4 * Math.PI) : 0;
    // Hors du hurlement : il regarde la plaine, puis la lune, et une oreille tressaille de temps en temps.
    const look = raise > 0 ? 0 : Math.sin(t * 0.35) * 0.12 + (Math.sin(t * 0.11) > 0.5 ? 0.1 : 0);
    const flick = Math.max(0, Math.sin(t * 2.3)) ** 24;
    const breath = Math.sin(t * 2.1) * 0.6;
    const wag = Math.sin(t * 1.4) * 0.12 + Math.sin(t * 3.1) * 0.04;
    const INK = "#1c1424";
    const FUR = "#8a7260";
    const DARK = "#6a5446";
    const PALE = "#d8c3a2";
    c.save();
    c.globalAlpha = smooth(0.35, 0.6, n);
    c.translate(COYOTE.x, COYOTE.y);
    c.scale(COYOTE.s, COYOTE.s);
    c.lineJoin = "round";
    c.lineCap = "round";
    c.strokeStyle = INK;
    c.lineWidth = 2;
    // L'ombre sous lui, sur la roche.
    c.fillStyle = "rgba(40, 20, 30, .35)";
    c.beginPath();
    c.ellipse(-6, 0.5, 22, 2.6, 0, 0, TAU);
    c.fill();
    // La queue touffue, posée sur la roche derrière lui, le bout qui pend au bord de la falaise : elle remue.
    c.save();
    c.translate(-15, -3);
    c.rotate(-0.18 + wag);
    c.fillStyle = FUR;
    c.beginPath();
    c.moveTo(2, -3);
    c.quadraticCurveTo(-10, -7, -21, 0);
    c.quadraticCurveTo(-24, 3.5, -19, 3.5);
    c.quadraticCurveTo(-8, 4, 2, 3);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(-17, -1.5);
    c.quadraticCurveTo(-23, 0, -21, 3.2);
    c.quadraticCurveTo(-19, 3.5, -16, 3);
    c.closePath();
    c.fill();
    c.restore();
    // La patte avant de l'autre côté, un peu en retrait.
    c.fillStyle = DARK;
    c.beginPath();
    c.roundRect(3, -12, 3.6, 12, 1.5);
    c.fill();
    c.stroke();
    // Le corps assis : l'arrière-train rond, le dos qui monte, le poitrail, la patte avant droite.
    c.fillStyle = FUR;
    c.beginPath();
    c.moveTo(-18, -1);
    c.quadraticCurveTo(-22, -14, -11, -21 - breath * 0.3);
    c.quadraticCurveTo(-4, -26 - breath * 0.5, 0, -33);
    c.lineTo(8, -31);
    c.quadraticCurveTo(12 + breath * 0.4, -22, 11, -13);
    c.lineTo(11.5, -1);
    c.quadraticCurveTo(12.5, 0.5, 14, 0.5);
    c.lineTo(7, 0.5);
    c.lineTo(7.2, -11);
    c.quadraticCurveTo(4, -7, 1, -3);
    c.lineTo(4, 0.5);
    c.lineTo(-14, 0.5);
    c.closePath();
    c.fill();
    c.stroke();
    // La cuisse repliée, et le poitrail clair.
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(-8, -7.5, 8, Math.PI * 0.95, Math.PI * 2.05);
    c.stroke();
    c.fillStyle = PALE;
    c.beginPath();
    c.moveTo(4, -30);
    c.quadraticCurveTo(10.5 + breath * 0.4, -22, 9.5, -13);
    c.quadraticCurveTo(6, -17, 4, -30);
    c.closePath();
    c.fill();
    // La tête : grandes oreilles pointues, long museau. Elle se lève pour hurler, la gueule s'ouvre.
    c.save();
    c.translate(4, -31);
    c.rotate(-0.08 + look - raise * 0.95);
    c.lineWidth = 2;
    // La mâchoire du bas, sous la tête : elle s'ouvre (le dedans de la gueule entre les deux).
    c.save();
    c.translate(6, 1);
    c.rotate(open * 0.45);
    c.fillStyle = "#5a2a30";
    c.beginPath();
    c.moveTo(0, -2.5);
    c.lineTo(12, -3.2);
    c.lineTo(12, -1);
    c.lineTo(0, 1);
    c.closePath();
    c.fill();
    c.fillStyle = FUR;
    c.beginPath();
    c.moveTo(-2, -1);
    c.lineTo(11.5, -1.6);
    c.quadraticCurveTo(12, 0.5, 10, 0.8);
    c.quadraticCurveTo(4, 2.5, -3, 3);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    // L'oreille de derrière, puis la tête.
    c.fillStyle = DARK;
    c.beginPath();
    c.moveTo(-4, -6);
    c.lineTo(-7.5, -16 - flick * 2);
    c.lineTo(-1, -9);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = FUR;
    c.beginPath();
    c.moveTo(-4, 4);
    c.quadraticCurveTo(-7, -2, -4, -7);
    c.lineTo(-1, -17);
    c.lineTo(3.5, -8.5);
    c.quadraticCurveTo(9, -8, 15, -4.5);
    c.quadraticCurveTo(18.5, -3.6, 18.5, -2.2);
    c.quadraticCurveTo(14, -0.6, 7, 0);
    c.quadraticCurveTo(2, 4, -4, 4);
    c.closePath();
    c.fill();
    c.stroke();
    // Le dedans de l'oreille, la joue claire, la truffe, l'œil.
    c.fillStyle = "#b08470";
    c.beginPath();
    c.moveTo(-1.2, -14);
    c.lineTo(1.6, -9);
    c.lineTo(-2.2, -8.5);
    c.closePath();
    c.fill();
    c.fillStyle = PALE;
    c.beginPath();
    c.moveTo(3, 1.5);
    c.quadraticCurveTo(8, -2.5, 14, -1);
    c.quadraticCurveTo(8, 0.5, 3, 1.5);
    c.closePath();
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(18, -2.8, 1.6, 1.3, 0, 0, TAU);
    c.fill();
    c.beginPath();
    if (raise > 0.3) {
      // Les yeux plissés pendant le hurlement.
      c.lineWidth = 1.1;
      c.moveTo(4.4, -5.6);
      c.quadraticCurveTo(6, -6.8, 7.6, -5.8);
      c.stroke();
    } else {
      c.ellipse(6, -5.4, 1.2, 1.5, 0, 0, TAU);
      c.fill();
    }
    // Où est l'œil sur la carte (illustration) : la lueur de la nuit s'y pose (light).
    const turn = -0.08 + look - raise * 0.95;
    coyoteEye.x = COYOTE.x + COYOTE.s * (4 + 6 * Math.cos(turn) + 5.4 * Math.sin(turn));
    coyoteEye.y = COYOTE.y + COYOTE.s * (-31 + 6 * Math.sin(turn) - 5.4 * Math.cos(turn));
    coyoteEye.closed = raise > 0.3;
    c.restore();
    c.restore();
  }

  // Poussière, fumée de pipe, gouttes et notes d'harmonica.
  function drawPuffs(c, t, dt) {
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = t - p.at;
      if (age > p.life || age < -1) { puffs.splice(i, 1); continue; }
      if (age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - age / p.life;
      if (p.kind === "drop") {
        p.vy += 900 * dt;
        c.fillStyle = `rgba(170, 215, 255, ${k})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + age * (p.kind === "smoke" ? 1.4 : 0.9));
      glow(c, p.x, p.y, r * 1.6, (p.kind === "smoke" ? 0.35 : 0.45) * k, p.kind === "smoke" ? "236, 232, 226" : DUST);
    }
    // Les notes de l'harmonica, la nuit.
    const age = lastHarmonica === null ? 99 : t - lastHarmonica;
    if (age < 3) {
      c.save();
      c.font = `700 20px ${Maps.SIGN}`;
      c.textAlign = "center";
      for (let i = 0; i < 3; i += 1) {
        const a = age - i * 0.5;
        if (a < 0 || a > 2) continue;
        c.globalAlpha = Math.min(1, (2 - a) * 1.5);
        c.fillStyle = "#ffe6a0";
        c.fillText(i % 2 ? "♫" : "♪", PATIENT_AT.x + 20 + i * 10 + Math.sin(a * 4) * 6, PATIENT_AT.y - 95 - a * 40);
      }
      c.restore();
    }
  }

  // ---------- Devant les personnages ----------
  // Les poteaux du porche, le poteau télégraphique, les buissons et les rochers : redessinés (calque devant.webp) quand
  // quelqu'un est derrière eux, sauf si quelqu'un d'autre est devant au même endroit.
  const ELL = [[52, 745, 46, 25], [95, 700, 58, 50], [178, 735, 64, 44], [402, 735, 38, 28], [362, 790, 48, 27], [670, 792, 46, 27],
    [556, 893, 61, 31], [628, 905, 16, 12], [905, 727, 46, 25], [1015, 702, 33, 35], [1062, 725, 49, 27], [1290, 815, 43, 25],
    [1592, 875, 104, 94], [1210, 715, 41, 22], [1630, 722, 46, 28]];
  const COVERS = [
    ...[[232, 352, 263, 634], [519, 378, 549, 634], [741, 388, 769, 634], [954, 398, 983, 634]].map(([x1, y1, x2, y2]) => ({ x1, y1, x2, y2, base: 633 })),
    { x1: 1352, y1: 28, x2: 1386, y2: 738, base: 736, pole: true },
    ...ELL.map(([cx, cy, rx, ry]) => ({ x1: cx - rx, y1: cy - ry, x2: cx + rx, y2: cy + ry, base: cy + ry * 0.55 })),
  ];
  // Qui est où, pour savoir qui est caché : joueurs (en profondeur, ou posés sur le porche et la plateforme) et
  // personnages du lieu. { x, lane, top, bottom } en coordonnées de l'illustration.
  function figures(crowd, t) {
    const list = [];
    for (const p of crowd) {
      const b = p.body;
      const x = b.x / K;
      const y = b.y / K;
      let lane = null;
      if (b.aisle) lane = laneOf(b) / K;
      else if (y > 560) lane = backAt(x, 0) <= DECK.back ? backAt(x, 0) : y;
      if (lane === null) continue;
      const s = scaleAt(lane);
      list.push({ x, lane, top: y - topOf(p) * s / K, bottom: y, half: 26 * s });
    }
    for (const w of locals(t)) {
      const tall = w.weed ? w.weed.r * 2 : w.id === "tatou" ? 36 : 120;
      list.push({ x: w.x, lane: w.lane, top: w.y - tall * w.s, bottom: w.y, half: (w.weed ? w.weed.r : 30) * w.s });
    }
    return list;
  }
  function covers(ctx, crowd, t) {
    const image = art().devant;
    if (!image) return;
    const s = (image.naturalWidth || image.width) / 1672;
    const all = figures(crowd, t);
    let poster = false;
    for (const cv of COVERS) {
      const over = (f) => f.x + f.half > cv.x1 && f.x - f.half < cv.x2 && f.bottom > cv.y1 && f.top < cv.y2;
      const behind = all.some((f) => f.lane < cv.base && over(f));
      if (!behind || all.some((f) => f.lane >= cv.base && over(f))) continue;
      ctx.drawImage(image, cv.x1 * s, cv.y1 * s, (cv.x2 - cv.x1) * s, (cv.y2 - cv.y1) * s, P(cv.x1), P(cv.y1), P(cv.x2 - cv.x1), P(cv.y2 - cv.y1));
      if (cv.pole) poster = true;
    }
    // L'affiche du poteau, plus large que lui : elle repasse devant qui est derrière (et par-dessus le poteau redessiné).
    const { x, y, w, h, m } = WANTED;
    const onPoster = (f) => f.x + f.half > x - w / 2 - m && f.x - f.half < x + w / 2 + m && f.bottom > y - m && f.top < y + h + m;
    if (poster || (all.some((f) => f.lane < 736 && onPoster(f)) && !all.some((f) => f.lane >= 736 && onPoster(f)))) {
      onImage(ctx, (c) => {
        drawRungs(c);
        drawWanted(c, t);
      });
    }
  }

  function animateFront(ctx, t, crowd) {
    const now = performance.now();
    drawLocals(ctx, t, now, (w) => inFront(w, crowd));
    covers(ctx, crowd, t);
  }

  // Les bulles et les flèches, au-dessus du voile de la nuit (animateLight passe après lui).
  function overlay(ctx, t) {
    const crowd = lastCrowd;
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [LADDER], (me) => SEATS.includes(me.body.ground));
    // Contre le fond, devant quelque chose qui sert, immobile : ↑.
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (b && !b.hop && b.aisle && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30 && !b.sit && spotAt(b)) {
      A.chip(ctx, b.x, b.y - 96 * scaleAt(b.y / K) + Math.sin(t * 6) * 4, -1);
    }
  }

  // ---------- La nuit ----------
  // Les fenêtres et la porte s'allument, la lanterne éclaire le porche, des yeux brillent sous le plancher.
  // vitres.webp : le verre des fenêtres et des carreaux de la porte, découpé pixel par pixel et déjà allumé.
  const VITRES = { x: 356, y: 448, w: 724, h: 112 };
  const WINDOWS = [[362, 460, 82, 80], [756, 448, 62, 102], [1004, 466, 72, 90]];
  // L'ombre de Mr SkyJames passe derrière la fenêtre de gauche : ses photos du jeu, en silhouette (peintes une fois).
  const SKY_POSES = ["13_tasse", "04_reflexion", "05_machiavelique", "14_surprise", "11_chut", "16_lunettes", "08_argent", "15_idee_tempe"];
  const shadows = [];
  SKY_POSES.forEach((file, index) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      // Réduite à 160 px de haut, un peu floue (une ombre portée sur un rideau), une fois pour toutes.
      const h = 160;
      const w = Math.round((image.width / image.height) * h);
      const pad = 6;
      const canvas = document.createElement("canvas");
      canvas.width = w + pad * 2;
      canvas.height = h + pad * 2;
      const c = canvas.getContext("2d");
      c.filter = "blur(1.6px)";
      c.drawImage(image, pad, pad, w, h);
      c.filter = "none";
      c.globalCompositeOperation = "source-in";
      c.fillStyle = "#341608";
      c.fillRect(0, 0, canvas.width, canvas.height);
      shadows[index] = canvas;
    };
    image.src = `/assets/games/kafmillion-media/presenter/${file}.png`;
  });
  // Un passage toutes les 23 s : il arrive de la gauche, s'arrête au milieu de la fenêtre (une pose par passage),
  // repart vers la droite. Le même pour tout le monde (l'horloge commune).
  const SKY_PERIOD = 23;
  function skyJamesAt(t) {
    const round = Math.floor(t / SKY_PERIOD);
    const local = t - round * SKY_PERIOD;
    if (local > 15 || asleep("skyjames", round * SKY_PERIOD)) return null;
    const walk = (a, b, k) => a + (b - a) * smooth(0, 1, k);
    const x = local < 4 ? walk(318, 400, local / 4) : local < 11 ? 400 : walk(400, 486, (local - 11) / 4);
    const moving = local < 4 || local >= 11;
    return { x, bob: moving ? Math.abs(Math.sin(local * 5)) * 3 : Math.sin(local * 1.5) * 0.8, pose: shadows[round % SKY_POSES.length] || shadows.find(Boolean), flip: local >= 11 };
  }
  // Les personnages du lieu, en silhouette (carte entière, 1 px par unité) : de quoi trouer les vitres devant eux.
  let mask = null;
  function maskCtx() {
    if (!mask) {
      mask = document.createElement("canvas");
      mask.width = W;
      mask.height = Maps.H || 720;
    }
    return mask.getContext("2d");
  }
  let lit = null;
  let pane = null;
  function windowWithShadow(c, glass, alpha, t) {
    const sj = skyJamesAt(t);
    if (!sj?.pose) return;
    const [wx, wy, ww, wh] = WINDOWS[0];
    const S = 2;
    if (!pane) {
      pane = document.createElement("canvas");
      pane.width = ww * S;
      pane.height = wh * S;
    }
    const p = pane.getContext("2d");
    p.globalCompositeOperation = "source-over";
    p.clearRect(0, 0, pane.width, pane.height);
    const gs = (glass.naturalWidth || glass.width) / VITRES.w;
    p.drawImage(glass, (wx - VITRES.x) * gs, (wy - VITRES.y) * gs, ww * gs, wh * gs, 0, 0, pane.width, pane.height);
    // L'ombre ne se pose que sur le verre allumé (les montants restent devant lui).
    p.globalCompositeOperation = "source-atop";
    p.globalAlpha = 0.82;
    // Toute la photo tient dans la fenêtre : la tête, les épaules et le geste se lisent.
    const h = 74;
    const w = (sj.pose.width / sj.pose.height) * h;
    p.save();
    p.scale(S, S);
    p.translate(sj.x - wx, 18 + sj.bob);
    if (sj.flip) p.scale(-1, 1);
    p.drawImage(sj.pose, -w / 2, 0, w, h);
    p.restore();
    p.globalAlpha = 1;
    c.globalAlpha = alpha;
    c.drawImage(pane, wx, wy, ww, wh);
    c.globalAlpha = 1;
  }
  function light(ctx, t, sky) {
    const on = smooth(0.25, 0.65, 1 - sky.light);
    if (on < 0.01) {
      overlay(ctx, t);
      return;
    }
    onImage(ctx, (c) => {
      c.save();
      c.globalCompositeOperation = "lighter";
      const doc = doctorAt(t);
      // La porte ouverte jette sa lumière sur le porche.
      if (doc.door > 0.05) glow(c, DOOR.x + DOOR.w / 2, 625, 110, 0.5 * on * doc.door, WARM, 0.25);
      lantern(c, t, 1);
      glow(c, 684, 626, 90, 0.4 * on, WARM, 0.22);
      // Des yeux sous le porche (ils clignent, et regardent mieux quand on vient de jeter un œil).
      const peek = t - fx.peek < 6 ? 1 : 0.6;
      for (const [ex, ey, ph] of [[300, 706, 0], [880, 712, 2.1]]) {
        if (Math.sin(t * 0.8 + ph) > 0.92) continue;
        glow(c, ex, ey, 7, 0.9 * on * peek, EYES);
        glow(c, ex + 12, ey, 7, 0.9 * on * peek, EYES);
      }
      // L'œil du coyote (il suit sa tête ; fermé pendant qu'il hurle).
      if (coyoteEye.x && !coyoteEye.closed) glow(c, coyoteEye.x, coyoteEye.y, 3.5, 0.8 * on, EYES);
      c.restore();
      // Le verre allumé (la porte ouverte n'a plus ses carreaux), puis la lueur qui déborde autour.
      const glass = art().vitres;
      if (glass) {
        const flick = 0.9 + 0.1 * Math.sin(t * 2.3) * Math.sin(t * 0.9);
        // Sur un calque à part, à 2 px par unité : le verre, l'ombre de SkyJames, puis les trous des personnages.
        const R = 2;
        if (!lit) {
          lit = document.createElement("canvas");
          lit.width = VITRES.w * R;
          lit.height = VITRES.h * R;
        }
        const l = lit.getContext("2d");
        l.setTransform(1, 0, 0, 1, 0, 0);
        l.globalCompositeOperation = "source-over";
        l.clearRect(0, 0, lit.width, lit.height);
        l.setTransform(R, 0, 0, R, -VITRES.x * R, -VITRES.y * R);
        l.drawImage(glass, VITRES.x, VITRES.y, VITRES.w, VITRES.h);
        windowWithShadow(l, glass, 1, t);
        l.globalCompositeOperation = "destination-out";
        // La porte ouverte n'a plus ses carreaux.
        if (doc.door > 0.02) l.fillRect(DOOR.x, VITRES.y, DOOR.w, VITRES.h);
        l.drawImage(mask || maskCtx().canvas, P(VITRES.x), P(VITRES.y), P(VITRES.w), P(VITRES.h), VITRES.x, VITRES.y, VITRES.w, VITRES.h);
        c.globalAlpha = on * flick;
        c.drawImage(lit, VITRES.x, VITRES.y, VITRES.w, VITRES.h);
        c.globalAlpha = 1;
        c.save();
        c.globalCompositeOperation = "lighter";
        for (const [x, y, w, h] of WINDOWS) glow(c, x + w / 2, y + h / 2, Math.max(w, h) * 0.9, 0.16 * on * flick, WARM);
        if (doc.door < 0.02) glow(c, 589, 492, 46, 0.14 * on * flick, WARM);
        c.restore();
      }
    });
    overlay(ctx, t);
  }

  // ---------- Le ciel ----------
  // Peu de nuages au-dessus du désert, et les vautours qui tournent sur l'air chaud.
  const CLOUDS = [
    { x: 120, y: 120, s: 0.75, speed: 3, seed: 41 },
    { x: 700, y: 70, s: 0.55, speed: 2.2, seed: 47 },
    { x: 1080, y: 150, s: 0.9, speed: 3.6, seed: 53 },
  ];
  const VULTURES = [{ x: 1500, y: 190, r: 90, speed: 0.2, s: 0.9 }, { x: 1560, y: 150, r: 60, speed: -0.26, s: 0.7 }, { x: 260, y: 160, r: 70, speed: 0.17, s: 0.6 }];
  function animateSky(ctx, t) {
    const day = window.WorldSky?.state?.().light ?? 1;
    for (const cloud of CLOUDS) {
      const x = W + 200 - ((cloud.x + t * cloud.speed) % (W + 400));
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, fill: "#fff6ea", dark: "rgba(250, 196, 150, .45)", ink: "rgba(170, 110, 80, .45)" });
    }
    if (day < 0.3) return;
    onImage(ctx, (c) => {
      c.save();
      c.globalAlpha = smooth(0.3, 0.6, day);
      c.fillStyle = "#2a1e22";
      VULTURES.forEach((v, i) => {
        const a = t * v.speed + i * 2;
        const x = v.x + Math.cos(a) * v.r;
        const y = v.y + Math.sin(a) * v.r * 0.35;
        const tilt = Math.sin(a) * 0.25;
        const wing = 1 + Math.sin(t * 1.3 + i) * 0.12;
        c.save();
        c.translate(x, y);
        c.rotate(tilt);
        c.scale(v.s, v.s * wing);
        c.beginPath();
        c.moveTo(-30, -2);
        c.quadraticCurveTo(-16, -10, -4, -2);
        c.lineTo(0, 2);
        c.lineTo(4, -2);
        c.quadraticCurveTo(16, -10, 30, -2);
        c.quadraticCurveTo(14, -4, 2, 4);
        c.lineTo(-2, 4);
        c.quadraticCurveTo(-14, -4, -30, -2);
        c.fill();
        c.restore();
      });
      c.restore();
    });
  }

  // ---------- L'avis de recherche du poteau ----------
  // L'affiche WANTED, collée sur un panneau de trois planches cloué au poteau, deux lattes clouées en travers au-dessus
  // et au-dessous d'elle. Peinte une fois sur un calque (WANTED_R px par unité de l'illustration), posée à chaque image :
  // elle tremble quand on secoue le poteau.
  const WANTED = { x: 1368, y: 490, w: 104, h: 138, m: 12 };
  const WANTED_R = 4;
  let wantedCanvas = null;
  function wanted() {
    if (wantedCanvas) return wantedCanvas;
    const poster = art().wanted;
    if (!poster || !(poster.naturalWidth || poster.width)) return null;
    const { w, h, m } = WANTED;
    const canvas = document.createElement("canvas");
    canvas.width = (w + m * 2) * WANTED_R;
    canvas.height = (h + m * 2) * WANTED_R;
    const c = canvas.getContext("2d");
    c.scale(WANTED_R, WANTED_R);
    c.translate(m, m);
    c.lineJoin = "round";
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const INK = "#2a1a12";
    // L'ombre du panneau sur le poteau, juste sous lui.
    const poleX = 1352 - (WANTED.x - w / 2);
    c.fillStyle = "rgba(30, 14, 6, 0.45)";
    c.fillRect(poleX, h - 4, 32, 9);
    // Les trois planches, coupées de travers, chacune sa teinte.
    const planks = [[0, 36, 5, 133, "#7b5134"], [36, 70, 0, 138, "#8a5c3b"], [70, 104, 7, 130, "#734a2f"]];
    for (const [x1, x2, top, bottom, color] of planks) {
      const lean = (rnd() - 0.5) * 4;
      const pts = [[x1, top + lean], [x2, top - lean], [x2, bottom + (rnd() - 0.5) * 3], [x1 + (x2 - x1) * 0.55, bottom + 2], [x1, bottom - (rnd() - 0.2) * 3]];
      const plank = () => {
        c.beginPath();
        pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
        c.closePath();
      };
      plank();
      c.fillStyle = color;
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "rgba(255, 220, 170, 0.16)";
      c.fillRect(x1, 0, 3, h);
      c.fillStyle = "rgba(25, 10, 4, 0.28)";
      c.fillRect(x2 - 5, 0, 5, h);
      // Le fil du bois, et un nœud.
      c.strokeStyle = "rgba(40, 20, 10, 0.4)";
      c.lineWidth = 0.8;
      for (let i = 0; i < 4; i += 1) {
        const gx = x1 + 6 + i * (x2 - x1 - 10) / 3 + (rnd() - 0.5) * 3;
        c.beginPath();
        c.moveTo(gx, top);
        c.bezierCurveTo(gx + (rnd() - 0.5) * 5, top + 40, gx + (rnd() - 0.5) * 5, bottom - 40, gx + (rnd() - 0.5) * 3, bottom);
        c.stroke();
      }
      const ky = top + 20 + rnd() * (bottom - top - 40);
      const kx = (x1 + x2) / 2 + (rnd() - 0.5) * 10;
      c.fillStyle = "rgba(45, 22, 10, 0.55)";
      c.beginPath();
      c.ellipse(kx, ky, 2.6, 4.2, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(kx, ky, 4.4, 7.5, 0, 0, TAU);
      c.stroke();
      c.restore();
      plank();
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke();
    }
    // L'affiche : teintée et vieillie pour se fondre dans le décor (bords plus sombres), le coin bas droit décollé et
    // replié, puis gondolée comme un papier collé sur des planches (ondulée en largeur et en hauteur, ombrée dans les
    // creux). Son ombre portée et un fin trait d'encre autour, comme le reste de l'illustration.
    const pw = 84;
    const ph = 112;
    const R = WANTED_R;
    const layer = (width, height) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return [canvas, canvas.getContext("2d")];
    };
    const [flat, s] = layer(pw * R, ph * R);
    const FW = flat.width;
    const FH = flat.height;
    s.drawImage(poster, 0, 0, FW, FH);
    s.globalCompositeOperation = "multiply";
    s.fillStyle = "rgb(238, 210, 172)";
    s.fillRect(0, 0, FW, FH);
    s.globalCompositeOperation = "source-over";
    const age = s.createRadialGradient(FW / 2, FH / 2, FW * 0.3, FW / 2, FH / 2, FW * 0.78);
    age.addColorStop(0, "rgba(60, 30, 10, 0)");
    age.addColorStop(1, "rgba(60, 30, 10, 0.42)");
    s.fillStyle = age;
    s.fillRect(0, 0, FW, FH);
    s.globalCompositeOperation = "destination-in";
    s.drawImage(poster, 0, 0, FW, FH);
    // Le coin décollé : on le découpe, et son revers replié vient par-dessus.
    const F = 7 * R;
    s.globalCompositeOperation = "destination-out";
    s.beginPath();
    s.moveTo(FW - F, FH);
    s.lineTo(FW, FH - F);
    s.lineTo(FW, FH);
    s.closePath();
    s.fill();
    s.globalCompositeOperation = "source-over";
    s.beginPath();
    s.moveTo(FW - F, FH);
    s.lineTo(FW, FH - F);
    s.lineTo(FW - F, FH - F);
    s.closePath();
    const back = s.createLinearGradient(FW - F, FH - F, FW - F / 2, FH - F / 2);
    back.addColorStop(0, "#b8935e");
    back.addColorStop(1, "#e2c590");
    s.fillStyle = back;
    s.fill();
    s.strokeStyle = "rgba(42, 26, 18, 0.8)";
    s.lineWidth = 0.8 * R;
    s.stroke();
    // Gondolée : d'abord les lignes glissent de côté, puis les colonnes montent ou descendent.
    const pad = 4 * R;
    const [mid, md] = layer(FW + pad * 2, FH + pad * 2);
    for (let y = 0; y < FH; y += R) {
      const dx = 0.8 * R * Math.sin((y / FH) * Math.PI * 1.6 + 0.7);
      md.drawImage(flat, 0, y, FW, R, pad + dx, pad + y, FW, R + 1);
    }
    const [sheet, sd] = layer(mid.width, mid.height);
    const wave = (u) => u * Math.PI * 2.2 + 0.4;
    for (let x = 0; x < mid.width; x += 3) {
      const u = (x - pad) / FW;
      const dy = 1.1 * R * Math.sin(wave(u));
      const k = 1 + 0.012 * Math.cos(wave(u));
      const hh = mid.height * k;
      sd.drawImage(mid, x, 0, 3, mid.height, x, dy - (hh - mid.height) / 2, 4, hh);
    }
    // Le relief : plus clair là où le papier se tourne vers la lumière, plus sombre dans les creux.
    sd.globalCompositeOperation = "source-atop";
    for (let x = 0; x < sheet.width; x += 3) {
      const slope = Math.cos(wave((x - pad) / FW));
      sd.fillStyle = slope > 0 ? `rgba(255, 240, 210, ${0.1 * slope})` : `rgba(40, 18, 6, ${-0.16 * slope})`;
      sd.fillRect(x, 0, 3, sheet.height);
    }
    const tinted = (color) => {
      const [canvas, cx] = layer(sheet.width, sheet.height);
      cx.drawImage(sheet, 0, 0);
      cx.globalCompositeOperation = "source-in";
      cx.fillStyle = color;
      cx.fillRect(0, 0, canvas.width, canvas.height);
      return canvas;
    };
    const shade = tinted("rgba(20, 8, 2, 0.5)");
    const ink = tinted("rgba(42, 26, 18, 0.7)");
    const sw = sheet.width / R;
    const shh = sheet.height / R;
    c.save();
    c.translate(w / 2, 68);
    c.rotate(-0.025);
    c.drawImage(shade, -sw / 2 + 2.5, -shh / 2 + 3.5, sw, shh);
    for (const [ox, oy] of [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]]) c.drawImage(ink, -sw / 2 + ox, -shh / 2 + oy, sw, shh);
    c.drawImage(sheet, -sw / 2, -shh / 2, sw, shh);
    c.restore();
    // Les deux lattes en travers, bouts éclatés, chacune clouée aux deux bouts (et un peu de rouille sous les clous).
    const nail = (x, y) => {
      c.strokeStyle = "rgba(120, 50, 20, 0.35)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, y + 2);
      c.lineTo(x + 0.4, y + 7 + rnd() * 4);
      c.stroke();
      c.fillStyle = "rgba(130, 60, 25, 0.4)";
      c.beginPath();
      c.arc(x, y, 3.2, 0, TAU);
      c.fill();
      c.fillStyle = "#3a3430";
      c.beginPath();
      c.arc(x, y, 2.2, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255, 245, 225, 0.55)";
      c.beginPath();
      c.arc(x - 0.7, y - 0.7, 0.8, 0, TAU);
      c.fill();
    };
    for (const [cy, len, thick, angle, color] of [[5, 124, 12, 0.03, "#8d5f3c"], [132, 118, 11, -0.04, "#83573a"]]) {
      c.save();
      c.translate(w / 2, cy);
      c.rotate(angle);
      const half = len / 2;
      const outline = () => {
        c.beginPath();
        c.moveTo(-half, -thick / 2);
        c.lineTo(half - 2, -thick / 2);
        c.lineTo(half + 2, -thick / 4);
        c.lineTo(half - 1, 0);
        c.lineTo(half + 1, thick / 3);
        c.lineTo(half - 3, thick / 2);
        c.lineTo(-half + 3, thick / 2);
        c.lineTo(-half - 2, thick / 5);
        c.lineTo(-half + 1, -thick / 6);
        c.closePath();
      };
      c.save();
      c.translate(2, 3);
      outline();
      c.fillStyle = "rgba(20, 8, 2, 0.4)";
      c.fill();
      c.restore();
      outline();
      c.fillStyle = color;
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "rgba(255, 225, 180, 0.22)";
      c.fillRect(-half - 4, -thick / 2, len + 8, 2.2);
      c.fillStyle = "rgba(25, 10, 4, 0.3)";
      c.fillRect(-half - 4, thick / 2 - 3, len + 8, 3);
      c.strokeStyle = "rgba(40, 20, 10, 0.38)";
      c.lineWidth = 0.8;
      for (let i = 0; i < 2; i += 1) {
        const gy = -thick / 4 + i * thick / 2.4;
        c.beginPath();
        c.moveTo(-half, gy);
        c.bezierCurveTo(-half / 3, gy + (rnd() - 0.5) * 3, half / 3, gy + (rnd() - 0.5) * 3, half, gy);
        c.stroke();
      }
      c.restore();
      outline();
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke();
      nail(-half + 9, 0);
      nail(half - 9, 0);
      c.restore();
    }
    wantedCanvas = canvas;
    return canvas;
  }
  function drawWanted(c, t) {
    const canvas = wanted();
    if (!canvas) return;
    const since = t - Math.max(fx.bell, fx.poster);
    const shake = since >= 0 && since < 1.2 ? Math.sin(since * 38) * 1.6 * Math.exp(-since * 4) : 0;
    const { w, h, m } = WANTED;
    c.save();
    c.translate(WANTED.x + shake, WANTED.y);
    c.rotate(shake * 0.006);
    c.drawImage(canvas, -w / 2 - m, -m, w + m * 2, h + m * 2);
    c.restore();
  }

  // Les échelons de fer du poteau : une tige, sa platine boulonnée, le bout relevé.
  function drawRungs(c) {
    c.save();
    c.lineCap = "round";
    for (const [side, y] of RUNGS) {
      const base = side > 0 ? 1374 : 1358;
      const tip = side > 0 ? 1406 : 1326;
      c.fillStyle = "#2a2522";
      c.strokeStyle = "#17110d";
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(base - 5, y - 2, 10, 13, 2);
      c.fill();
      c.stroke();
      c.strokeStyle = "#17110d";
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(base, y + 4);
      c.lineTo(tip, y + 4);
      c.lineTo(tip, y - 2);
      c.stroke();
      c.strokeStyle = "#5b534c";
      c.lineWidth = 3.5;
      c.stroke();
      c.strokeStyle = "rgba(235, 225, 205, 0.5)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(base, y + 3);
      c.lineTo(tip - side * 2, y + 3);
      c.stroke();
      c.fillStyle = "#8a8078";
      c.beginPath();
      c.arc(base, y + 8, 1.3, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  // « AH » : des cailloux et quelques brins d'herbe sèche, posés comme par hasard. Couché dans la perspective du sol
  // (écrasé en hauteur, penché comme un italique), de la couleur du sable : il faut le chercher.
  function pebbledAH(c) {
    let seed = 41;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Les traits de chaque lettre (largeur 40, hauteur 30, dessinées à plat), empattements compris.
    const strokes = [[0, 30, 16, 0], [16, 0, 32, 30], [7, 18, 25, 18], [-5, 30, 6, 30], [26, 30, 38, 30],
      [52, 0, 52, 30], [80, 0, 80, 30], [52, 15, 80, 15], [46, 0, 58, 0], [74, 0, 86, 0], [46, 30, 58, 30], [74, 30, 86, 30]];
    // Du dessin à plat au sol vu de biais : plus étroit, écrasé de moitié, le haut des lettres poussé vers la droite.
    const flat = (x, y) => [x * 0.8 + (30 - y) * 0.3, y * 0.52 + x * 0.025];
    c.save();
    c.translate(244, 866);
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const [x1, y1, x2, y2] of strokes) {
      const n = Math.max(2, Math.round(Math.hypot(x2 - x1, (y2 - y1) * 1.6) / 5.2));
      for (let i = 0; i <= n; i += 1) {
        const bar = y1 === y2 && x2 - x1 > 15;
        if (!bar && rnd() < 0.05) continue;
        const k = i / n;
        const [x, y] = flat(x1 + (x2 - x1) * k + (rnd() - 0.5) * 2.4, y1 + (y2 - y1) * k + (rnd() - 0.5) * 1.6);
        if (!bar && rnd() < 0.12) {
          c.strokeStyle = "rgba(141, 106, 48, .7)";
          c.lineWidth = 0.8;
          for (let b = -1; b <= 1; b += 1) {
            c.beginPath();
            c.moveTo(x, y + 1);
            c.quadraticCurveTo(x + b * 1.2, y - 2.5, x + b * 2.6, y - 4 - rnd() * 1.5);
            c.stroke();
          }
          continue;
        }
        // Des cailloux plats, à peine plus sombres que le sable.
        const r = 1.3 + rnd() * 1.1;
        c.fillStyle = "rgba(90, 50, 20, .14)";
        c.beginPath();
        c.ellipse(x + 0.6, y + 0.7, r * 1.15, r * 0.35, 0, 0, TAU);
        c.fill();
        c.fillStyle = rnd() < 0.5 ? "#a8805f" : "#b48c69";
        c.strokeStyle = "rgba(42, 28, 34, .28)";
        c.lineWidth = 0.6;
        c.beginPath();
        c.ellipse(x, y, r, r * 0.5, (rnd() - 0.5) * 0.4, 0, TAU);
        c.fill();
        c.stroke();
      }
    }
    c.restore();
  }

  // ---------- Le décor fixe ----------
  function paintBack(ctx) {
    const image = art().decor;
    if (!image) {
      // Sans l'image : du sable, pour qu'on puisse quand même marcher.
      ctx.fillStyle = "#e9b46a";
      ctx.fillRect(0, P(700), W, Maps.H - P(700));
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
    onImage(ctx, (c) => {
      // Le panneau du village, cloué sur la clôture de gauche, avec la flèche vers le Grand Erg.
      c.save();
      c.translate(56, 566);
      c.rotate(-0.04);
      c.fillStyle = "#8a5a34";
      c.strokeStyle = "#2a1a12";
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-50, -24, 100, 30, 4);
      c.fill();
      c.stroke();
      Ink.signText(c, "ARMADILLO", 0, -9, { size: 19, color: "#f6e2b8", seed: 31 });
      c.beginPath();
      c.moveTo(-44, 10);
      c.lineTo(36, 10);
      c.lineTo(36, 34);
      c.lineTo(-44, 34);
      c.lineTo(-56, 22);
      c.closePath();
      c.fillStyle = "#a06a3c";
      c.fill();
      c.stroke();
      Ink.signText(c, "GRAND ERG", -6, 22, { size: 14, color: "#fff2c4", seed: 33 });
      c.restore();
      // La flèche du bout de la plateforme, à droite : le centre (la seule suite de la zone d'ici ; la gare est après lui).
      for (const [x, y, word] of [[1640, 728, "CENTRE"]]) {
        c.save();
        c.translate(x, y);
        c.fillStyle = "#6a4426";
        c.strokeStyle = "#2a1a12";
        c.lineWidth = 3;
        c.fillRect(-4, -78, 8, 78);
        c.strokeRect(-4, -78, 8, 78);
        c.rotate(0.05);
        c.beginPath();
        c.moveTo(-40, -86);
        c.lineTo(24, -86);
        c.lineTo(38, -72);
        c.lineTo(24, -58);
        c.lineTo(-40, -58);
        c.closePath();
        c.fillStyle = "#9a6438";
        c.fill();
        c.stroke();
        Ink.signText(c, word, -6, -72, { size: 15, color: "#fff2c4", seed: 37 });
        c.restore();
      }
      // « FRAGILE » au pochoir sur la face de la caisse de droite (x 1318–1352, vue de face : pas de biais), tenu
      // dans sa largeur, à hauteur du panneau : il ne déborde ni sur la caisse de gauche ni sur le poteau.
      c.save();
      c.translate(1335, 641);
      c.font = '700 12px "Monde Oswald", Impact, sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.scale(Math.min(1, 28 / c.measureText("FRAGILE").width), 1);
      c.globalAlpha = 0.85;
      c.lineJoin = "round";
      c.lineWidth = 2;
      c.strokeStyle = "rgba(42, 20, 16, .6)";
      c.strokeText("FRAGILE", 0, 0.5);
      c.fillStyle = "#c23a2a";
      c.fillText("FRAGILE", 0, 0.5);
      c.restore();
      // L'enseigne du porche porte son nom : l'ancien est repeint.
      c.save();
      c.translate(402, 419);
      c.rotate(0.04);
      c.fillStyle = "#7e5c54";
      c.beginPath();
      c.roundRect(-68, -11.5, 136, 22, 3);
      c.fill();
      c.font = 'bold 18px Georgia, "Times New Roman", serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#241a1e";
      c.fillText("SKY JAMES", 0, 0.5);
      c.restore();
      pebbledAH(c);
    });
  }

  Maps.define({
    id: "armadillo",
    sceneBench: (body) => body.sit && (body.ground === benchLeft || body.ground === benchRight),
    scenePatientStand(at, rise) {
      patientResponse.at = at;
      patientResponse.rise = rise;
    },
    name: "Le Dispensaire",
    art: {
      decor: "/assets/monde/armadillo/armadillo.webp?v=3",
      devant: "/assets/monde/armadillo/devant.webp?v=2",
      cloche: "/assets/monde/armadillo/cloche.webp?v=1",
      enseigne: "/assets/monde/armadillo/enseigne.webp?v=1",
      vitres: "/assets/monde/armadillo/vitres.webp?v=1",
      wanted: "/assets/monde/armadillo/wanted.webp?v=1",
    },
    spawn: { x: P(60), y: P(890), d: 1 },
    surfaces,
    climbs: [LADDER, ZONE],
    depth: (y, body) => scaleAt(y === null ? Math.min(backAt(body.x / K, 0), body.y / K) : y / K),
    sky: { colors: ["#3d8fe8", "#86c2f6", "#ffd6a6", "#ffeacc"], bottom: P(480) },
    exits: [
      // Le bord gauche : retour au Sahara, sur le sable de son bord droit.
      { side: "left", to: "sahara", spawn: { x: 1240, y: 518, d: -1 } },
      // Le bord droit : le centre d'Armadillo, sur les ornières de sa rue, à droite.
      { side: "right", to: "armaville", spawn: { x: 1240, y: 665, d: -1 } },
    ],
    paintSky() {},
    animateSky,
    paintBack,
    animate,
    animateFront,
    // Le soir, les joueurs repassent par-dessus les lumières : ce qui les cache est aussi effacé de ce calque.
    hideFront: (ctx, t) => covers(ctx, lastCrowd, t),
    animateLight: light,
  });
})();
