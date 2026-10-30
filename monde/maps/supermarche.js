/* Le Supermarché — derrière la porte de la laverie, sur les Toits : on y arrive par le bord gauche (↓ devant la
   porte de la laverie pour entrer, le bord gauche de l'écran pour ressortir).
   Le décor est une illustration (assets/monde/supermarche/salle.webp) ; tout ce qui bouge est posé par-dessus.
   Tout le magasin est en 2,5D (physics.js, zone walk auto) : sur le carrelage, ← / → vont de côté et ↑ / ↓
   vers le fond ou vers l'écran, et l'on rapetisse en s'éloignant (map.depth) ; la grande allée du milieu
   s'enfonce jusqu'au fond, où ↑ encore ouvre le rayon frais. Sauter fait un petit bond, sauf contre les rayons
   du fond : un vrai saut, pour grimper sur le décor comme avant.
   Ce qui sert (↑ contre le rayon, la flèche jaune le dit) :
   - le frigo des boissons, le congélateur, l'épicerie, les fruits et légumes : un rayon s'ouvre (inventaire.js),
     chaque produit se paie en Kafpoints et file dans le sac, et le décor réagit (lumière froide, buée, un
     produit qui saute). Manger ou boire depuis le sac (bouton en haut) remplit les jauges de faim et de soif ;
   - la palette (↓ pour s'y asseoir, après un saut) : la boulangerie, baguettes et tarte aux courges ;
   - les caisses : bip, rayon rouge, ticket ; les chariots : ils tremblent. S'asseoir (↓) sur les couvercles du
     congélateur, les comptoirs, les chariots et le bord du bac de fruits ;
   - les clients : leur rentrer dedans les fait parler.
   La vie du magasin, la même chez tout le monde (réglée sur l'heure commune) : des clients poussent leur chariot
   jusqu'au fond de l'allée puis passent en caisse, un gamin court aux bonbons, le magasinier remplit les rayons,
   la caissière bipe derrière son comptoir, le sol mouillé fait glisser ; une annonce passe au haut-parleur
   toutes les 50 s. Le son (sound.js, ambiance « supermarche ») : musique d'ascenseur, frigos, rumeur, bips.
   Chemins : sol → palette → tarte → panier de baguettes → étagères → bocal de bonbons ; palette → couvercles du
   congélateur → rayon de gauche (planches) → auvent du frigo → pot de plantes, cartons ; sol → cartons → comptoir
   → bac de fruits → étagères de primeurs → frigo du fond ; cartons → chariots, rayon de droite, panier suspendu. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const { W } = Maps;
  const { TAU, clamp } = A;
  const Inv = () => window.WorldInventory;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const salle = () => Maps.supermarche?.img?.salle || null;
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);

  // ---------- Géométrie ----------

  const FLOOR = 790;
  // Le fond du carrelage suit le pied des meubles (x, y de l'illustration) : congélateurs en biais, palette de
  // la boulangerie et étal de fruits plus en retrait, comptoir, cartons et chariots qui avancent. L'allée du
  // milieu (706 → 998) s'enfonce, elle, jusqu'au fond (backAt plus bas).
  const BACK_LEFT = [[0, 800], [40, 795], [230, 762], [236, 705], [410, 682], [440, 668], [650, 668], [700, 648], [706, 640]];
  const BACK_RIGHT = [[998, 640], [1004, 648], [1240, 652], [1250, 665], [1296, 665], [1300, 790], [1440, 800], [1480, 826], [1672, 850]];
  // Le sol où l'on retombe d'un saut : ce même contour (et l'entrée de l'allée).
  const floors = path([...BACK_LEFT, ...BACK_RIGHT], { solid: true });
  const floor = floors[0];

  const lidLeft = path([[12, 578], [120, 566], [222, 600]], { seat: true });
  const lidRight = path([[232, 545], [330, 533], [408, 560]], { seat: true });
  const pallet = span(447, 655, 598, { seat: true });
  const crate = span(1066, 1238, 548, { seat: true });
  const counterOne = span(1215, 1500, 500, { seat: true });
  const counterTwo = span(1345, 1672, 550, { seat: true });
  const cartRail = span(1480, 1672, 592, { seat: true });
  const fridgeTop = span(1240, 1316, 262, { seat: true });
  // La grande allée du milieu, en profondeur : ses bords se resserrent vers le fond (là où l'image fuit) et l'on
  // y rapetisse (horizon un peu au-dessus du fond de l'allée).
  const BACK = 518;
  const edgesAt = (y) => {
    if (y >= 640) return [706, 998];
    const k = (640 - y) / (640 - BACK);
    return [706 + (786 - 706) * k, 998 + (896 - 998) * k];
  };
  // Le carrelage de devant va du pied des rayons (FLOOR) jusqu'au bas de l'image : on y grandit un peu.
  const FRONT = 920;
  // La taille selon la profondeur : à peine plus petit au pied des meubles, beaucoup plus au fond de l'allée.
  const scaleAt = (y) => (y >= FLOOR ? 1 + 0.12 * Math.min(1, (y - FLOOR) / (FRONT - FLOOR))
    : y >= 640 ? 0.85 + 0.15 * (y - 640) / (FLOOR - 640)
      : 0.33 + 0.52 * clamp((y - BACK) / (640 - BACK), 0, 1));
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  // Le fond à cette abscisse (illustration) : le contour des meubles, ou la profondeur de l'allée entre ses bords.
  const backAt = (x) => {
    if (x < 706) return lerpLine(BACK_LEFT, x);
    if (x > 998) return lerpLine(BACK_RIGHT, x);
    if (x < 786) return 640 - (640 - BACK) * (x - 706) / 80;
    if (x > 896) return 640 - (640 - BACK) * (998 - x) / 102;
    return BACK;
  };
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(BACK), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x) => P(backAt(x / K)),
    // Un vrai saut (vers les plateformes) depuis le pied des meubles, pas du fond de l'allée.
    leap: (x) => !inAisle(x),
    scale: (y) => scaleAt(y / K),
  };
  const inAisle = (x) => x >= P(700) && x <= P(1002);
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  const SEATS = [...lidLeft, ...lidRight, pallet, crate, counterOne, counterTwo, cartRail, fridgeTop];

  const surfaces = [
    ...floors,
    // Le côté gauche : caisse en bois, couvercles du congélateur, rayon de chips (planches), auvent du frigo, plantes et cartons.
    span(0, 24, 640),
    ...lidLeft, ...lidRight,
    span(338, 440, 490), span(338, 440, 436), span(338, 440, 382), span(338, 440, 335), span(340, 432, 266),
    ...path([[0, 104], [318, 238]]),
    span(102, 176, 90), span(0, 96, 40), span(300, 352, 160),
    // Le milieu : la palette (boulangerie), la tarte, le panier de baguettes, les planches de l'étagère, le bocal à bonbons.
    pallet, span(659, 700, 553), span(472, 596, 551), span(459, 555, 502),
    span(556, 668, 472), span(500, 668, 412), span(498, 668, 345), span(528, 584, 274),
    // Le côté droit : cartons, caisses, bac de fruits et ses étagères, frigo du fond, chariots, rayon et panier suspendu.
    span(1002, 1060, 572), crate, span(1068, 1238, 430), span(1068, 1238, 365), span(1068, 1238, 300), fridgeTop,
    counterOne, counterTwo,
    span(1311, 1391, 588), span(1291, 1336, 645), span(1338, 1428, 662),
    cartRail,
    span(1352, 1482, 408), span(1358, 1436, 290), span(1532, 1672, 415), span(1536, 1672, 292),
  ];

  // ---------- Ce qu'on peut faire devant le décor ----------
  // ↓ debout dans l'allée, devant : x (de l'illustration) de la zone et ce qui s'ouvre.
  const SPOTS = [
    { id: "frigo", x1: -40, x2: 215, shelf: "frigo", at: [120, 470], lines: ["Ça pétille.", "Froid. Très froid.", "Le frigo ronronne."] },
    { id: "congelo", x1: 215, x2: 410, shelf: "congelo", at: [320, 540], lines: ["Brrr.", "Ça fume, là-dedans.", "Le couvercle est givré."] },
    { id: "epicerie", x1: 410, x2: 700, shelf: "epicerie", at: [580, 420], lines: ["Un peu de tout.", "Tout est salé, ici.", "Regarde les étiquettes. Ou pas."] },
    { id: "primeurs", x1: 1002, x2: 1245, shelf: "primeurs", at: [1150, 430], lines: ["Bien mûr.", "Les fruits te regardent.", "Mange des légumes. Noté."] },
    { id: "caisse", x1: 1245, x2: 1500, lines: ["Bip.", "Carte de fidélité ? Non ? Bip.", "Article inconnu."] },
    { id: "chariots", x1: 1500, x2: 1720, lines: ["Un chariot, ça se secoue.", "Il en manque un.", "Clong."] },
  ];

  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const pick = (list, person, t) => list[(hash(person.id) + Math.floor(t / 2)) % list.length];
  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  // Le rayon frais, au fond de l'allée (↑ encore une fois arrivé tout au fond).
  const FRAIS = { id: "frais", shelf: "frais", at: [840, 430], lines: ["Le frais, au fond.", "Ça sent la cave à fromage.", "Il fait frais, ici."] };
  const atBack = (body) => body.aisle && laneOf(body) <= P(BACK) + 1.5;
  // Contre les rayons du fond (hors de l'allée) : le rayon devant soi.
  const shelfAt = (body) => (body.aisle && laneOf(body) <= P(backAt(body.x / K)) + 1.5 && !inAisle(body.x)
    ? SPOTS.find((spot) => body.x >= P(spot.x1) && body.x < P(spot.x2)) || null : null);

  const fx = { frigo: -9, congelo: -9, epicerie: -9, frais: -9, primeurs: -9, caisse: -9, chariots: -9, lid: -9, pallet: -9 };
  const puffs = [];
  const hops = [];

  // Buée froide, étincelles, ticket : de petites particules (coordonnées de l'illustration).
  function burst(kind, x, y, n, t, { spread = 30, up = 40 } = {}) {
    for (let i = 0; i < n; i += 1) {
      puffs.push({
        kind, at: t, life: 1.6 + Math.random() * 1.2,
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 30, vy: kind === "mist" ? up * (0.2 + Math.random() * 0.5) : -up * (0.6 + Math.random()),
        r: kind === "mist" ? 14 + Math.random() * 16 : 3 + Math.random() * 3,
      });
    }
  }

  // Un produit du rayon saute de l'étagère (c'est le dessin du sac) et retombe.
  function hop(id, x, y, t) {
    hops.push({ id, at: t, x, y, dx: (Math.random() - 0.5) * 80 });
  }

  function useSpot(person, spot, t) {
    fx[spot.id] = t;
    const x = person.body.x / K;
    const where = spot.at;
    switch (spot.id) {
      case "frigo":
        sfx("thunk", x, FLOOR, 0.5);
        sfx("psst", x, FLOOR, 0.5);
        burst("mist", 60, 560, 4, t, { spread: 40, up: 70 });
        burst("mist", 170, 560, 4, t, { spread: 40, up: 70 });
        burst("mist", 265, 560, 3, t, { spread: 30, up: 70 });
        break;
      case "congelo":
        sfx("thunk", x, FLOOR, 0.4);
        sfx("psst", x, FLOOR, 0.6);
        burst("mist", 120, 575, 5, t, { spread: 160, up: 50 });
        burst("mist", 320, 545, 4, t, { spread: 140, up: 50 });
        break;
      case "frais":
        sfx("psst", x, FLOOR, 0.4);
        burst("mist", 840, 470, 6, t, { spread: 140, up: 40 });
        break;
      case "caisse":
        sfx("blip", x, FLOOR, 0.7);
        sfx("chime", x, FLOOR, 0.3);
        talk(person, CASHIER, t);
        return;
      case "chariots":
        sfx("cart", x, FLOOR, 0.6);
        break;
      default:
        sfx("pop", x, FLOOR, 0.6);
    }
    say(`${spot.id}-${person.id}`, person.body.x / K, person.body.y / K - 118, pick(spot.lines, person, t), t, { dur: 2 });
    const items = Inv()?.shelves[spot.shelf]?.items;
    if (items) hop(items[Math.floor(t * 3 + hash(person.id)) % items.length], where[0], where[1], t);
    if (person.isMe && spot.shelf) Inv()?.openShelf(spot.shelf, (id) => hop(id, where[0], where[1], performance.now() / 1000));
  }

  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    if (lidLeft.includes(ground) || lidRight.includes(ground)) {
      fx.lid = t;
      burst("mist", x, ground.y1 / K, 4, t, { spread: 60, up: 40 });
      sfx("psst", x, ground.y1 / K, 0.4);
      say(`lid-${person.id}`, x, ground.y1 / K - 90, pick(["Le couvercle est froid.", "Brrr. Mais confortable.", "Les pizzas dorment dessous."], person, t), t, { dur: 2 });
    } else if (ground === pallet) {
      fx.pallet = t;
      sfx("thunk", x, 600, 0.4);
      say(`pallet-${person.id}`, x, 500, "Assis sur la palette. Pain frais, à ta gauche.", t, { dur: 2.4 });
      if (person.isMe) Inv()?.openShelf("boulangerie", (id) => hop(id, 520, 480, performance.now() / 1000));
    } else if (ground === counterOne || ground === counterTwo) {
      fx.caisse = t;
      sfx("blip", x, 500, 0.7);
      say(`till-${person.id}`, x, ground.y1 / K - 96, pick(["Bip. Article non identifié.", "Tu n'es pas dans la liste des courses.", "Bip. Passage en caisse."], person, t), t, { dur: 2.2 });
    } else if (ground === cartRail) {
      fx.chariots = t;
      sfx("cart", x, 592, 0.6);
      say(`cart-${person.id}`, x, 500, pick(["Vroum.", "Chariot en marche.", "Pousse-moi."], person, t), t, { dur: 2 });
    } else if (ground === crate) {
      sfx("pop", x, 548, 0.5);
      hop("pomme", 1150, 500, t);
      say(`crate-${person.id}`, x, 450, pick(["Une pomme roule.", "Je m'assois dans les fruits.", "Attention aux bananes."], person, t), t, { dur: 2 });
    } else if (ground === fridgeTop) {
      say(`fridge-${person.id}`, x, 170, pick(["Vue sur tout le magasin.", "Ils ne lèvent jamais les yeux.", "Noté : personne ne regarde en haut."], person, t), t, { dur: 2.4 });
    }
  }

  const watch = A.watcher();
  const ANNOUNCES = [
    "Ding dong. Les sodas sont en promotion, allée trois.",
    "Un client est prié de ne pas dormir dans le chariot.",
    "Ding dong. Les caisses ne rendent pas la monnaie des rêves.",
    "Le fromage du fond est en promotion. Pas touche.",
    "Ding dong. Kafkalino est demandé à la caisse deux.",
    "Il est interdit de manger dans les rayons. Mais on ferme les yeux.",
    "Ding dong. Un chariot s'est échappé, allée centrale.",
    "Le magasin ferme… jamais. Bonnes courses.",
  ];
  let lastAnnounce = null;

  // ---------- La vie du magasin : les clients, le gamin, le magasinier, la caissière ----------
  // Chacun suit un trajet en boucle (points de l'illustration : x, y, pause en s, phrase), réglé sur l'heure
  // commune : tout le monde les voit au même endroit. Dans l'allée du milieu ils rapetissent comme les joueurs,
  // et au fond ils disparaissent derrière les rayons.
  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  const NPCS = [
    {
      id: "mamie", name: "Mamie Kafette", look: { c: 5, e: 1, h: 0, p: persoOf(3) }, speed: 70, cart: ["lait", "baguette", "pomme"], offset: 0,
      path: [[-80, 880, 0], [150, 808, 2.5, "Encore des pizzas…"], [850, 840, 0], [850, 640, 0], [830, 528, 6, "Le lait a encore augmenté."], [880, 660, 0], [1100, 870, 0], [1290, 806, 4.5, "Bonjour madame la caissière."], [-90, 905, 30]],
      talk: ["Laisse-moi passer, jeune.", "De mon temps, le kebab coûtait 1 Kafpoint.", "Tu as vu le prix du lait ?"],
    },
    {
      id: "gamin", name: "Petit Kafou", look: { c: 2, e: 0, h: 1, p: persoOf(1) }, speed: 170, kid: true, offset: 21,
      path: [[700, 524, 0], [830, 528, 0], [900, 700, 0], [1120, 672, 2, "Une pomme !"], [560, 690, 2.5, "DES BONBONS !"], [700, 900, 0], [800, 790, 0], [830, 528, 0], [690, 524, 40]],
      talk: ["Tu me donnes des Kafpoints ?", "Ma mère est au fond.", "J'ai pas volé de bonbons."],
    },
    {
      id: "cadet", name: "Monsieur Kafé", look: { c: 7, e: 2, h: 3, p: persoOf(5) }, speed: 85, cart: ["pizza", "cola", "chips", "chips"], offset: 47,
      path: [[990, 524, 0], [880, 528, 0], [870, 760, 0], [1100, 905, 3, "Pas de kebab en rayon ?"], [1320, 815, 4, "Je paie en Kafpoints."], [-90, 860, 26]],
      talk: ["Tu connais le code wifi ?", "Je cherche les chips au paprika.", "Ce magasin est trop grand."],
    },
  ];
  // Le magasinier : il range le rayon de gauche, au milieu de l'allée.
  const CLERK = { id: "magasinier", name: "Le magasinier", look: { c: 4, e: 0, h: 2, p: persoOf(2) }, talk: ["Rupture de stock.", "Ne touche pas aux étiquettes.", "C'est rangé par couleur. Ou pas."] };
  // La caissière : on ne voit que le haut, derrière le comptoir de la première caisse.
  const CASHIER = { id: "caissiere", name: "La caissière", look: { c: 1, e: 1, h: 0, p: persoOf(4) }, talk: ["Bonjour. Carte de fidélité ?", "Bip. Suivant.", "On ne s'assoit pas sur le tapis."] };

  for (const n of [...NPCS, CLERK, CASHIER]) {
    const body = window.WorldPhysics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    n.person = {
      id: `pnj-${n.id}`, name: n.name, look: n.look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
      anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
    };
  }
  // Les durées de chaque bout de trajet (plus lent au loin, comme les joueurs).
  for (const n of NPCS) {
    n.legs = [];
    let total = 0;
    n.path.forEach(([x, y, wait = 0, line], i) => {
      const [nx, ny] = n.path[(i + 1) % n.path.length];
      const len = Math.hypot(nx - x, (ny - y) * 1.6);
      const walk = i === n.path.length - 1 ? 0.01 : len / (n.speed * (scaleAt(y) + scaleAt(ny)) / 2);
      n.legs.push({ from: [x, y], to: [nx, ny], wait, line, walkStart: total + wait, end: total + wait + walk });
      total += wait + walk;
    });
    n.period = total;
  }

  // La nuit (1 h–8 h), le magasin reste ouvert mais se vide : chaque tour d'un client est un passage, qui n'a
  // lieu que si ce client-là est debout au début du tour (dehors ou au fond, on ne le voit ni partir ni arriver).
  // Le magasinier s'endort debout devant son rayon ; la caissière, seule à tenir, a les paupières lourdes.
  const Sky = () => window.WorldSky;
  const visit = (n, lap) => !Sky()?.asleep(`${n.person.id}-${lap}`, lap * n.period - n.offset);
  const clerk = { y: 0, at: -9, dozing: false };
  const nap = (k, on, dt) => clamp((k || 0) + (on ? dt * 0.5 : -dt * 2), 0, 1);

  // Où est ce client à l'heure t : position, sens, s'il marche, et le bout de trajet en cours.
  function npcAt(n, t) {
    const lap = Math.floor((t + n.offset) / n.period);
    const local = t + n.offset - lap * n.period;
    const leg = n.legs.find((l) => local < l.end) || n.legs[n.legs.length - 1];
    const d = Math.sign(leg.to[0] - leg.from[0]) || 1;
    if (local < leg.walkStart) return { x: leg.from[0], y: leg.from[1], moving: false, d, leg, lap };
    const k = clamp((local - leg.walkStart) / (leg.end - leg.walkStart || 1), 0, 1);
    return { x: leg.from[0] + (leg.to[0] - leg.from[0]) * k, y: leg.from[1] + (leg.to[1] - leg.from[1]) * k, moving: true, d, leg, lap };
  }

  const topOf = (person) => window.WorldArt?.topOf?.(person) || 60;
  const where = new Map();   // id → { x, y, s, … } en px de carte : pour dessiner, les bulles et les ↓

  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    body.d = d;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }

  function updateNpcs(t, dt) {
    for (const n of NPCS) {
      const at = npcAt(n, t);
      if (!visit(n, at.lap)) { where.delete(n.id); continue; }
      const s = scaleAt(at.y);
      pose(n, at.moving, at.d, at.moving ? n.speed * (n.kid ? 1.8 : 1.4) : 0, dt);
      where.set(n.id, { x: P(at.x), y: P(at.y), s, d: at.d });
      // Arrivé à une pause qui a sa phrase : il la dit (une fois par tour), avec sa petite voix.
      const key = `${at.lap}-${n.legs.indexOf(at.leg)}`;
      if (!at.moving && at.leg.line && n.said !== key) {
        if (n.said !== undefined) {
          say(`pnj-${n.id}`, at.x, at.y - topOf(n.person) * s / K - 30, at.leg.line, t, { dur: 2.6 });
          sfx("chatter", at.x, at.y, 0.7);
          if (/caissière|Kafpoints/.test(at.leg.line)) { fx.caisse = t; sfx("beep", 1340, 470, 0.6); }
        }
        n.said = key;
      }
      // Un chariot qui roule grince de temps en temps.
      if (n.cart && at.moving && Math.floor(t / 2.7) !== Math.floor((t - dt) / 2.7)) sfx("cart", at.x, at.y, 0.25 * s);
    }
    // Le magasinier va et vient devant le rayon de gauche, au milieu de l'allée ; la nuit, il s'arrête à mi-chemin
    // et s'endort debout (il rejoint son va-et-vient au réveil).
    const swing = Math.cos(t * 0.21);
    clerk.dozing = Boolean(Sky()?.asleep(CLERK.person.id, t));
    const goal = clerk.dozing ? 590 : 560 + 60 * (Math.sin(t * 0.21) + 1) / 2;
    if (t - clerk.at > 1) clerk.y = goal;
    clerk.at = t;
    const gap = goal - clerk.y;
    clerk.y += Math.sign(gap) * Math.min(Math.abs(gap), 12 * dt);
    const cy = clerk.y;
    const cs = scaleAt(cy);
    pose(CLERK, clerk.dozing ? Math.abs(gap) > 0.5 : Math.abs(swing) > 0.35, -1, 30, dt);
    CLERK.person.anim.asleep = nap(CLERK.person.anim.asleep, clerk.dozing && Math.abs(gap) < 0.5, dt);
    const cx = edgesAt(cy)[0] + 14;
    where.set(CLERK.id, { x: P(cx), y: P(cy), s: cs, aisle: true, d: -1 });
    if (Math.floor(t / 23) !== Math.floor((t - dt) / 23) && !clerk.dozing) {
      say("pnj-magasinier", cx, cy - topOf(CLERK.person) * cs / K - 30, CLERK.talk[Math.floor(t / 23) % CLERK.talk.length], t, { dur: 2.4 });
      sfx("thunk", cx, cy, 0.25);
    }
    // La caissière se tourne vers le tapis puis vers le client.
    pose(CASHIER, false, Math.sin(t * 0.7) > 0 ? 1 : -1, 0, dt);
    CASHIER.person.anim.sleepy = 1 - (Sky()?.bustle(t) ?? 1);
    where.set(CASHIER.id, { x: P(1282), y: P(522), s: 1.5, d: CASHIER.person.body.d });
  }

  // Un chariot en fil de fer devant son client, rempli de produits du magasin.
  function drawCart(ctx, x, y, d, s, items) {
    ctx.save();
    ctx.translate(x + d * 30 * s, y);
    ctx.scale(s * d, s);
    ctx.lineJoin = "round";
    items.forEach((id, i) => {
      const image = Inv()?.icon?.(id, 48);
      if (image) ctx.drawImage(image, -18 + i * 8, -52 - (i % 2) * 5, 20, 20);
    });
    ctx.fillStyle = "rgba(210, 220, 232, .35)";
    ctx.strokeStyle = "#2a1d33";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -36);
    ctx.lineTo(18, -36);
    ctx.lineTo(13, -14);
    ctx.lineTo(-16, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(42, 29, 51, .55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -15; gx < 16; gx += 6) { ctx.moveTo(gx, -36); ctx.lineTo(gx * 0.85, -14); }
    ctx.moveTo(-20, -27);
    ctx.lineTo(16, -27);
    ctx.stroke();
    ctx.strokeStyle = "#2a1d33";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -14); ctx.lineTo(-14, -5);
    ctx.moveTo(13, -14); ctx.lineTo(11, -5);
    ctx.stroke();
    // La poignée rouge, côté client.
    ctx.strokeStyle = "#d6362c";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-22, -36);
    ctx.lineTo(-30, -42);
    ctx.stroke();
    ctx.fillStyle = "#2a1d33";
    for (const wx of [-14, 11]) { ctx.beginPath(); ctx.arc(wx, -3, 3, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  // Un client (ou le magasinier) : rapetissé selon la profondeur ; au fond, caché par les rayons hors de l'allée.
  function drawNpc(ctx, n, now) {
    const w = where.get(n.id);
    const art = window.WorldArt;
    if (!w || !art) return;
    ctx.save();
    if (w.y < P(640)) {
      const [lo, hi] = edgesAt(w.y / K);
      ctx.beginPath();
      ctx.rect(P(lo) - 6, 0, P(hi - lo) + 12, w.y + 4);
      ctx.clip();
    }
    if (n.cart) drawCart(ctx, w.x, w.y, w.d, w.s, n.cart);
    ctx.translate(w.x, w.y);
    ctx.scale(w.s, w.s);
    art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
  }

  // La caissière : dessinée puis recouverte par le devant du comptoir (on ne voit que le haut).
  function drawCashier(ctx, now) {
    const w = where.get(CASHIER.id);
    const art = window.WorldArt;
    const image = salle();
    if (!w || !art || !image) return;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.scale(w.s, w.s);
    art.drawCharacter(ctx, CASHIER.person, 0, 0, now);
    ctx.restore();
    onImage(ctx, (c) => {
      const s = (image.naturalWidth || image.width) / 1672;
      c.drawImage(image, 1208 * s, 497 * s, 140 * s, 210 * s, 1208, 497, 140, 210);
    });
  }

  // Un client est dessiné avec le décor (sous les joueurs), sauf si un joueur tout proche est plus au fond que
  // lui : il passe alors devant ce joueur.
  const inFront = (w, crowd) => crowd.some((p) => p.body.y < w.y - 2 && Math.abs(p.body.x - w.x) < 50 * w.s);
  const walkers = () => [CLERK, ...NPCS].filter((n) => where.get(n.id)).sort((l, r) => where.get(l.id).y - where.get(r.id).y);

  // Rentrer dans un client (à la même profondeur) : il répond, pas plus d'une fois toutes les 6 s.
  const talked = new Map();
  function bumps(crowd, t) {
    for (const person of crowd) {
      if (!person.body.aisle) continue;
      const lane = laneOf(person.body);
      for (const n of [CLERK, ...NPCS]) {
        const w = where.get(n.id);
        if (!w || Math.abs(w.x - person.body.x) > 26 * w.s || Math.abs(w.y - lane) > 12 * w.s) continue;
        if (t - (talked.get(n.id) ?? -9) < 6) continue;
        talked.set(n.id, t);
        talk(person, n, t);
      }
    }
  }
  function talk(person, n, t) {
    const w = where.get(n.id);
    const lines = n === CLERK && clerk.dozing ? ["Zzz…", "Mmh… rupture de stock…", "Je ne dors pas. Je range."] : n.talk;
    say(`pnj-${n.id}`, w.x / K, w.y / K - topOf(n.person) * w.s / K - 30, pick(lines, person, t), t, { dur: 2.6 });
    sfx("chatter", w.x / K, w.y / K, 0.8);
  }

  // ---------- Le sol mouillé ----------
  // Une flaque qui brille et le petit panneau jaune ; la traverser en courant fait glisser.
  const WET = { x: 600, y: 870, rx: 78, ry: 16, cone: [690, 858] };
  const slipped = new Map();
  function wetFloor(c, t) {
    c.save();
    c.globalAlpha = 0.45;
    c.fillStyle = "#cfe8ff";
    c.beginPath();
    c.ellipse(WET.x, WET.y, WET.rx, WET.ry, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 0.85;
    c.fillStyle = "#fff";
    const glint = (t * 0.6) % 1;
    c.beginPath();
    c.ellipse(WET.x - WET.rx + 22 + glint * (WET.rx * 2 - 44), WET.y - 3, 10, 2.4, 0, 0, TAU);
    c.fill();
    c.restore();
    c.save();
    c.translate(...WET.cone);
    c.lineJoin = "round";
    c.fillStyle = "#ffd23e";
    c.strokeStyle = "#2a1d33";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-17, 0);
    c.lineTo(-7, -56);
    c.lineTo(7, -56);
    c.lineTo(17, 0);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#2a1d33";
    c.beginPath();
    c.arc(0, -36, 6, 0, TAU);
    c.fill();
    c.fillRect(-9, -22, 18, 3);
    c.fillRect(-7, -14, 14, 3);
    c.restore();
  }
  function slips(crowd, t) {
    for (const p of crowd) {
      const b = p.body;
      const dx = (b.x / K - WET.x) / WET.rx;
      const dy = (b.y / K - WET.y) / (WET.ry * 2.2);   // un peu plus large que la flaque dessinée : on la sent passer
      if (!b.aisle || b.hop || Math.hypot(b.vx, b.vy * 1.4) < 150 || dx * dx + dy * dy > 1) continue;
      if (t - (slipped.get(p.id) ?? -9) < 5) continue;
      slipped.set(p.id, t);
      sfx("squeak", b.x / K, b.y / K, 0.8);
      burst("drop", b.x / K, b.y / K - 4, 6, t, { spread: 30, up: 120 });
      say(`slip-${p.id}`, b.x / K, b.y / K - 118 * scaleAt(b.y / K), ["Oups.", "Ça glisse.", "Sol mouillé. Noté."][hash(p.id + Math.floor(t)) % 3], t, { dur: 1.6 });
    }
  }

  // ---------- Dessin ----------

  let lastT = 0;
  const upHeld = new Map();
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    watch(crowd, {
      sit: (person, ground) => sitOn(person, ground, t),
    });
    // ↑ contre un rayon (au fond du carrelage, ou tout au fond de l'allée) : il s'ouvre.
    for (const person of crowd) {
      const up = Boolean(person.body.k & window.WorldPhysics.KEY.up);
      if (up && !upHeld.get(person.id) && !person.body.hop) {
        const spot = atBack(person.body) ? FRAIS : shelfAt(person.body);
        if (spot) useSpot(person, spot, t);
      }
      upHeld.set(person.id, up);
    }

    // L'annonce du haut-parleur : toutes les 50 s, pour tout le monde (l'heure est commune).
    const slot = Math.floor(t / 50);
    if (lastAnnounce === null) lastAnnounce = slot;
    if (slot !== lastAnnounce) {
      lastAnnounce = slot;
      window.WorldSound?.play("pa", { x: W / 2, vol: 0.85 });
    }
    if (t % 50 < 5.5) say("announce", 836, 52, ANNOUNCES[slot % ANNOUNCES.length], t - (t % 50), { big: true, dur: 5.5, color: "#ffe27a" });

    updateNpcs(t, dt);
    slips(crowd, t);
    bumps(crowd, t);
    const now = performance.now();
    onImage(ctx, (c) => {
      lights(c, t);
      frigoLight(c, t);
      checkout(c, t);
      carts(c, t);
      wetFloor(c, t);
    });
    drawCashier(ctx, now);
    for (const n of walkers()) if (!inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
    onImage(ctx, (c) => drawBits(c, t, dt));
  }

  // Les néons qui grésillent et les étiquettes PROMO qui pulsent (la lumière s'ajoute, rien n'est repeint).
  const LAMPS = [[270, 130, 120], [475, 175, 110], [1170, 120, 120], [1470, 232, 120], [1610, 175, 130]];
  const TUBES = [[360, 22], [586, 36], [828, 30], [1080, 30], [1290, 30], [1462, 30]];
  const STARS = [[645, 325], [1070, 420], [1250, 170], [1587, 335], [700, 242], [1040, 492]];
  function lights(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    LAMPS.forEach(([x, y, r], i) => {
      const flick = 0.85 + 0.12 * Math.sin(t * 2.4 + i * 1.7) + (Math.sin(t * 17 + i * 9) > 0.96 ? -0.4 : 0);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255, 220, 140, ${0.34 * flick})`);
      g.addColorStop(1, "rgba(255, 200, 100, 0)");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    });
    TUBES.forEach(([x, y], i) => {
      const off = Math.sin(t * 9 + i * 4.1) > 0.985;
      const g = c.createRadialGradient(x, y, 0, x, y, 80);
      g.addColorStop(0, `rgba(235, 245, 255, ${off ? 0.02 : 0.2})`);
      g.addColorStop(1, "rgba(235, 245, 255, 0)");
      c.fillStyle = g;
      c.fillRect(x - 80, y - 80, 160, 160);
    });
    STARS.forEach(([x, y], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.3);
      const g = c.createRadialGradient(x, y, 0, x, y, 46 + pulse * 10);
      g.addColorStop(0, `rgba(255, 220, 60, ${0.12 + 0.25 * pulse})`);
      g.addColorStop(1, "rgba(255, 220, 60, 0)");
      c.fillStyle = g;
      c.fillRect(x - 60, y - 60, 120, 120);
    });
    c.restore();
  }

  // Le frigo ou le congélateur qu'on vient d'ouvrir : la lumière froide coule sur le carrelage.
  function frigoLight(c, t) {
    for (const [id, x, y, rx] of [["frigo", 120, 805, 210], ["congelo", 320, 790, 150], ["frais", 840, 520, 120]]) {
      const age = t - fx[id];
      if (age < 0 || age > 3) continue;
      const k = Math.min(1, age * 5) * Math.min(1, (3 - age) / 1.2);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(x, y);
      c.scale(1, id === "frais" ? 0.4 : 0.22);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(150, 215, 255, ${0.55 * k})`);
      g.addColorStop(1, "rgba(150, 215, 255, 0)");
      c.fillStyle = g;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    }
    // Les trois portes du frigo s'éclairent un instant.
    const age = t - fx.frigo;
    if (age >= 0 && age < 2.4) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.fillStyle = `rgba(190, 235, 255, ${0.22 * Math.min(1, age * 6) * Math.min(1, (2.4 - age) / 0.8)})`;
      c.fillRect(0, 178, 300, 390);
      c.restore();
    }
  }

  // La caisse : un rayon rouge balaye le scanner, un ticket sort.
  function checkout(c, t) {
    const age = t - fx.caisse;
    if (age < 0 || age > 2.4) return;
    const k = Math.min(1, age * 8) * Math.min(1, (2.4 - age) / 0.6);
    const sweep = 0.5 + 0.5 * Math.sin(age * 22);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = `rgba(255, 50, 50, ${0.9 * k})`;
    c.fillRect(1330, 462 + sweep * 28, 44, 3);
    c.restore();
    const out = Math.min(1, age * 2) * 44;
    c.save();
    c.fillStyle = "#fffaf0";
    c.strokeStyle = "#3a2a2a";
    c.lineWidth = 1.6;
    c.fillRect(1458, 520, 15, out);
    c.strokeRect(1458, 520, 15, out);
    c.fillStyle = "#6b5b5b";
    for (let y = 528; y < 520 + out - 3; y += 7) c.fillRect(1461, y, 9, 2);
    c.restore();
  }

  // Les chariots tremblent et claquent les uns contre les autres.
  function carts(c, t) {
    const age = t - fx.chariots;
    const image = salle();
    if (!image || age < 0 || age > 1.2) return;
    const shake = Math.sin(age * 70) * 4 * (1 - age / 1.2);
    const s = (image.naturalWidth || image.width) / 1672;
    c.drawImage(image, 1476 * s, 568 * s, 196 * s, 290 * s, 1476 + shake, 568 - Math.abs(shake) * 0.4, 196, 290);
  }

  // Les produits qui sautent, la buée.
  function drawBits(c, t, dt) {
    for (let i = hops.length - 1; i >= 0; i -= 1) {
      const h = hops[i];
      const age = t - h.at;
      if (age > 1.1) { hops.splice(i, 1); continue; }
      const image = Inv()?.icon?.(h.id, 96);
      if (!image || age < 0) continue;
      const x = h.x + h.dx * age;
      const y = h.y - Math.sin(Math.min(1, age / 1.1) * Math.PI) * 120 + age * 90;
      c.save();
      c.globalAlpha = Math.min(1, (1.1 - age) * 3);
      c.translate(x, y);
      c.rotate(Math.sin(age * 9) * 0.35);
      c.drawImage(image, -36, -36, 72, 72);
      c.restore();
    }
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = t - p.at;
      if (age > p.life) { puffs.splice(i, 1); continue; }
      if (age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt * (p.kind === "mist" ? 1 : 0.4);
      const k = 1 - age / p.life;
      if (p.kind === "mist") {
        const r = p.r * (1 + age * 0.9);
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(235, 248, 255, ${0.5 * k})`);
        g.addColorStop(1, "rgba(235, 248, 255, 0)");
        c.fillStyle = g;
        c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      } else {
        c.fillStyle = p.kind === "drop" ? `rgba(160, 210, 255, ${k})` : `rgba(255, 245, 180, ${k})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r * k, 0, TAU);
        c.fill();
      }
    }
    // Un souffle de froid permanent au-dessus du congélateur.
    if (Math.sin(t * 1.3) > 0.7 && puffs.length < 40) burst("mist", 120 + Math.random() * 280, 560, 1, t, { spread: 20, up: 20 });
  }

  // Devant les personnages : les bulles et les flèches au-dessus de ma tête.
  function animateFront(ctx, t, crowd) {
    // Les clients qui passent devant un joueur plus au fond qu'eux.
    const now = performance.now();
    for (const n of walkers()) if (inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground));
    // Contre un rayon (ou tout au fond de l'allée), immobile : ↑ l'ouvre.
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (b && !b.hop && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30 && (atBack(b) || shelfAt(b))) {
      A.chip(ctx, b.x, b.y - 92 * scaleAt(b.y / K) + Math.sin(t * 6) * 4, -1);
    }
  }

  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#d9b8a8";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, Maps.H);
    // « SORTIE » peint sur le carrelage, tout à gauche : le bord gauche de l'écran ramène sur les Toits.
    onImage(ctx, (c) => {
      c.save();
      c.translate(120, 880);
      c.transform(1, 0, -0.35, 1, 0, 0);
      Ink.signText(c, "← SORTIE", 0, 0, { size: 34, color: "#fff2c4", seed: 21, line: 3 });
      c.restore();
    });
  }

  Maps.define({
    id: "supermarche",
    name: "Le Supermarché",
    indoor: true,
    art: { salle: "/assets/monde/supermarche/salle.webp?v=1" },
    spawn: { x: P(150), y: P(FLOOR), d: 1 },
    surfaces,
    climbs: [ZONE],
    depth: (y, body) => scaleAt(y === null ? backAt(body.x / K) : y / K),
    exits: [
      // Le bord gauche : on ressort devant la porte de la laverie, sur les Toits.
      { side: "left", to: "toits", spawn: { x: 567, y: 631, d: 1 } },
    ],
    paintSky,
    animate,
    animateFront,
  });
})();
