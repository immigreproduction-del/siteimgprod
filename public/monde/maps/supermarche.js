/* Le Supermarché — derrière la porte de la laverie, sur les Toits : on y arrive par le bord gauche (↓ devant la
   porte de la laverie pour entrer, le bord gauche de l'écran pour ressortir).
   Le décor est une illustration (assets/monde/supermarche/salle.webp) ; tout ce qui bouge est posé par-dessus.
   Tout le magasin est en 2,5D (physics.js, zone walk auto) : sur le carrelage, ← / → vont de côté et ↑ / ↓
   vers le fond ou vers l'écran, et l'on rapetisse en s'éloignant (map.depth) ; la grande allée du milieu
   s'enfonce jusqu'au fond, où ↑ encore ouvre le rayon frais. Sauter fait un petit bond, sauf contre les rayons
   du fond : un vrai saut, pour grimper sur le décor comme avant (Espace ; ↑ y ouvre le rayon).
   Ce qui sert (↑ contre le rayon, la flèche jaune le dit) :
   - le frigo des boissons, le congélateur, l'épicerie, les fruits et légumes : un rayon s'ouvre (inventaire.js)
     et le meuble aussi (la porte vitrée du frigo pivote, la vitre du congélateur coulisse, l'étagère tremble) ;
     il reste ouvert tant que la liste est affichée. Chaque produit se paie en Kafpoints : il sort du meuble,
     vole jusqu'au-dessus de la tête de l'acheteur, le prix s'affiche, puis il file dans le sac (tout le lieu
     le voit : Maps.share « achat »). Manger ou boire depuis le sac (bouton en haut) remplit les jauges ;
   - la palette (↓ pour s'y asseoir, après un saut) : la boulangerie, baguettes et tarte aux courges ;
   - les caisses : bip, rayon rouge, ticket ; les chariots : ils tremblent. S'asseoir (↓) sur les couvercles du
     congélateur, les comptoirs, les chariots et le bord du bac de fruits ;
   - les clients : leur rentrer dedans les fait parler.
   La vie du magasin, la même chez tout le monde (réglée sur l'heure commune) : des clients poussent leur chariot,
   se servent à leurs arrêts (le meuble s'ouvre, le produit tombe dans le chariot), puis passent en caisse où
   leurs articles défilent sur le tapis jusqu'au scanner ; un gamin court aux pommes et aux bonbons, le
   magasinier range son carton dans le rayon, la caissière bipe ; un chariot fou traverse le magasin (après
   l'annonce), une pomme roule de l'étal, une mouche tourne autour des fruits, un reflet passe sur les vitres
   du frigo ; le sol mouillé fait glisser ; une annonce passe au haut-parleur toutes les 50 s.
   Tout le monde y est un peu plus grand qu'ailleurs (GROW). Le son (sound.js, ambiance « supermarche ») : musique d'ascenseur, frigos, rumeur, bips.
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
  // Ici, tout le monde (joueurs et clients) est dessiné un peu plus grand qu'ailleurs.
  const GROW = 1.25;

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
    upLeap: (x) => !SPOTS.some((spot) => spot.shelf && x >= P(spot.x1) && x < P(spot.x2)),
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
  function hop(id, x, y, t, dx = Math.sin(Math.floor(t * 3) + x) * 40) {
    hops.push({ id, at: t, x, y, dx });
  }

  function useSpot(person, spot, t, crowd = []) {
    fx[spot.id] = t;
    const x = person.body.x / K;
    const part = partOf(spot.id, x);
    openPart(part, t, 2.4);
    if (person.isMe && spot.shelf) myPart = { part, spot: spot.id, x };
    switch (spot.id) {
      case "frigo":
        sfx("thunk", x, FLOOR, 0.5);
        sfx("psst", x, FLOOR, 0.5);
        burst("mist", FROM(spot.id, x)[0], 520, 6, t, { spread: 60, up: 70 });
        break;
      case "congelo":
        sfx("thunk", x, FLOOR, 0.4);
        sfx("psst", x, FLOOR, 0.6);
        burst("mist", FROM(spot.id, x)[0], 560, 7, t, { spread: 120, up: 60 });
        break;
      case "frais":
        sfx("psst", x, FLOOR, 0.4);
        burst("mist", 840, 470, 6, t, { spread: 140, up: 40 });
        break;
      case "primeurs":
        window.KafRecits?.cue("supermarche","primeurs",person);
        if (window.WorldMaps.desktop) {
          // La balance du bac de fruits cède : une pomme et une orange roulent vers le client.
          hop("pomme", 1110, 500, t, -28);
          if(person.isMe)window.WorldCarnet?.souvenir("primeurs");
          hop("orange", 1160, 505, t + 0.16, 20);
          say(`fruit-gag-${person.id}`, 1150, 360, "Un fruit par personne. La pomme n'a pas lu l'affiche.", t, { dur: 2.4, color: "#b9f58b" });
        }
        break;
      case "caisse":
        sfx("blip", x, FLOOR, 0.7);
        sfx("chime", x, FLOOR, 0.3);
        talk(person, CASHIER, t);
        if (window.WorldMaps.desktop) {
          const waiting = crowd.filter((p) => p.id !== person.id && p.body.aisle && Math.abs(p.body.x / K - x) < 150
            && Math.abs(laneOf(p.body) / K - laneOf(person.body) / K) < 50);
          if (waiting.length) say("checkout-collective", 1370, 420, `File prioritaire : ${waiting.length + 1} clients, zéro caddie vide.`, t, { dur: 2.8, color: "#ffe27a" });
        }
        return;
      case "chariots":
        window.KafRecits?.cue("supermarche","caddies",person);
        sfx("cart", x, FLOOR, 0.6);
        break;
      default:
        sfx("pop", x, FLOOR, 0.6);
        shook[spot.id] = t;
    }
    // (Pas de phrase pour moi : la liste du rayon s'ouvre, et le produit acheté flottera là.)
    if (!person.isMe || !spot.shelf) say(`${spot.id}-${person.id}`, person.body.x / K, person.body.y / K - 118 * GROW * scaleAt(laneOf(person.body) / K), pick(spot.lines, person, t), t, { dur: 2 });
    if (person.isMe && spot.shelf) Inv()?.openShelf(spot.shelf, (id) => bought(spot.id, x, id));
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
      if (person.isMe) {
        myPart = { part: "boulangerie", spot: "boulangerie", x };
        Inv()?.openShelf("boulangerie", (id) => bought("boulangerie", x, id));
      }
    } else if (ground === counterOne || ground === counterTwo) {
      fx.caisse = t;
      sfx("blip", x, 500, 0.7);
      say(`till-${person.id}`, x, ground.y1 / K - 96, pick(["Bip. Article non identifié.", "Tu n'es pas dans la liste des courses.", "Bip. Passage en caisse."], person, t), t, { dur: 2.2 });
    } else if (ground === cartRail) {
      window.KafRecits?.cue("supermarche", "caddies", person);
      fx.chariots = t;
      sfx("cart", x, 592, 0.6);
      // Le choc libère deux fruits du panier : ils rebondissent sur l'allée avant de s'arrêter.
      if (window.WorldMaps.desktop) {
        hop("pomme", 1530, 535, t, -22);
        hop("orange", 1570, 535, t + 0.12, 18);
      }
      say(`cart-${person.id}`, x, 500, pick(["Vroum.", "Chariot en marche.", "Pousse-moi."], person, t), t, { dur: 2 });
    } else if (ground === crate) {
      window.KafRecits?.cue("supermarche", "primeurs", person);
      sfx("pop", x, 548, 0.5);
      hop("pomme", 1150, 500, t);
      say(`crate-${person.id}`, x, 450, pick(["Une pomme roule.", "Je m'assois dans les fruits.", "Attention aux bananes."], person, t), t, { dur: 2 });
    } else if (ground === fridgeTop) {
      say(`fridge-${person.id}`, x, 170, pick(["Vue sur tout le magasin.", "Ils ne lèvent jamais les yeux.", "Noté : personne ne regarde en haut."], person, t), t, { dur: 2.4 });
    }
  }

  const watch = A.watcher();
  const ANNOUNCES = window.WorldMaps.noel([
    "Ding dong. Les sodas sont en promotion, allée trois.",
    "Un client est prié de ne pas dormir dans le chariot.",
    "Ding dong. Les caisses ne rendent pas la monnaie des rêves.",
    "Le fromage du fond est en promotion. Pas touche.",
    "Ding dong. Kafkalino est demandé à la caisse deux.",
    "Il est interdit de manger dans les rayons. Mais on ferme les yeux.",
    "Ding dong. Un chariot s'est échappé, allée centrale.",
    "Le magasin ferme… jamais. Bonnes courses.",
  ], [
    "Ding dong. Les bûches sont en promotion, allée trois.",
    "Un client est prié de ne pas dormir dans le chariot. Même à Noël.",
    "Ding dong. Les caisses ne rendent pas la monnaie des cadeaux.",
    "Les papillotes du fond sont en promotion. Pas touche.",
    "Ding dong. Le Père Noël est demandé à la caisse deux.",
    "Il est interdit de manger les chocolats de Noël dans les rayons. Mais on ferme les yeux.",
    "Ding dong. Un traîneau s'est échappé, allée centrale.",
    "Le magasin ferme… jamais. Même à Noël. Joyeuses fêtes.",
  ]);
  let lastAnnounce = null;

  // ---------- La vie du magasin : les clients, le gamin, le magasinier, la caissière ----------
  // Chacun suit un trajet en boucle (points de l'illustration : x, y, pause en s, phrase), réglé sur l'heure
  // commune : tout le monde les voit au même endroit. Dans l'allée du milieu ils rapetissent comme les joueurs,
  // et au fond ils disparaissent derrière les rayons.
  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  const NPCS = [
    {
      id: "mamie", name: "Mamie Kafette", look: { c: 5, e: 1, h: 0, p: persoOf(3) }, speed: 70, cart: true, offset: 0,
      path: [[-80, 880, 0], [150, 808, 3, "Encore des pizzas…", "congelo:pizza"], [560, 700, 2.5, "Une baguette, pas trop cuite.", "boulangerie:baguette"], [850, 840, 0], [850, 640, 0], [830, 528, 6, "Le lait a encore augmenté.", "frais:lait"], [880, 660, 0], [1120, 672, 2.5, "Deux pommes.", "primeurs:pomme"], [1290, 806, 5, "Bonjour madame la caissière.", "pay"], [-90, 905, 30]],
      talk: window.WorldMaps.noel(["Laisse-moi passer, jeune.", "De mon temps, le kebab coûtait 1 Kafpoint.", "Tu as vu le prix du lait ?"], ["Laisse-moi passer, jeune. Ma bûche fond.", "De mon temps, la dinde coûtait 1 Kafpoint.", "Tu as vu le prix des papillotes ?"]),
    },
    {
      id: "gamin", name: "Petit Kafou", look: { c: 2, e: 0, h: 1, p: persoOf(1) }, speed: 170, kid: true, offset: 21,
      path: [[700, 524, 0], [830, 528, 0], [900, 700, 0], [1120, 672, 2, "Une pomme !", "primeurs:pomme"], [560, 690, 2.5, "DES BONBONS !", "epicerie:bonbons"], [700, 900, 0], [800, 790, 0], [830, 528, 0], [690, 524, 40]],
      talk: window.WorldMaps.noel(["Tu me donnes des Kafpoints ?", "Ma mère est au fond.", "J'ai pas volé de bonbons."], ["Tu me donnes des Kafpoints ? C'est pour un cadeau.", "Ma mère cherche la bûche.", "J'ai été sage. Presque. Pas trop."]),
    },
    {
      id: "cadet", name: "Monsieur Kafé", look: { c: 7, e: 2, h: 3, p: persoOf(5) }, speed: 85, cart: true, offset: 47,
      path: [[990, 524, 0], [880, 528, 0], [870, 760, 0], [170, 800, 2.5, "Un Kaf Cola, bien frais.", "frigo:cola"], [330, 790, 2.5, "Et une glace.", "congelo:glace"], [600, 690, 2.5, "Des chips au paprika.", "epicerie:chips"], [1100, 905, 3, "Pas de kebab en rayon ?"], [1320, 815, 5, "Je paie en Kafpoints.", "pay"], [-90, 860, 26]],
      talk: window.WorldMaps.noel(["Tu connais le code wifi ?", "Je cherche les chips au paprika.", "Ce magasin est trop grand."], ["Tu sais où est le papier cadeau ?", "Je cherche les chocolats de Noël.", "Ce magasin est trop grand. Surtout en décembre."]),
    },
  ];
  // Le magasinier : il range le rayon de gauche, au milieu de l'allée.
  const CLERK = { id: "magasinier", name: "Le magasinier", look: { c: 4, e: 0, h: 2, p: persoOf(2) }, talk: window.WorldMaps.noel(["Rupture de stock.", "Ne touche pas aux étiquettes.", "C'est rangé par couleur. Ou pas."], ["Rupture de bûches.", "Ne touche pas aux guirlandes.", "Les chocolats de Noël, c'est rangé par couleur. Ou pas."]) };
  // La caissière : on ne voit que le haut, derrière le comptoir de la première caisse.
  const CASHIER = { id: "caissiere", name: "La caissière", look: { c: 1, e: 1, h: 0, p: persoOf(4) }, talk: window.WorldMaps.noel(["Bonjour. Carte de fidélité ?", "Bip. Suivant.", "On ne s'assoit pas sur le tapis."], ["Bonjour. Joyeux Noël. Carte de fidélité ?", "Bip. Une bûche. Suivant.", "On ne s'assoit pas sur le tapis. Même pour le Père Noël."]) };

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
    n.path.forEach(([x, y, wait = 0, line, act], i) => {
      const [nx, ny] = n.path[(i + 1) % n.path.length];
      const len = Math.hypot(nx - x, (ny - y) * 1.6);
      const walk = i === n.path.length - 1 ? 0.01 : len / (n.speed * (scaleAt(y) + scaleAt(ny)) / 2);
      // act : « rayon:produit » (il se sert à cet arrêt) ou « pay » (il passe en caisse).
      const take = act && act !== "pay" ? act.split(":") : null;
      n.legs.push({ from: [x, y], to: [nx, ny], wait, line, take, pay: act === "pay", start: total, walkStart: total + wait, end: total + wait + walk });
      total += wait + walk;
    });
    n.period = total;
  }

  // La nuit (0 h–8 h), le magasin reste ouvert mais se vide : chaque tour d'un client est un passage, qui n'a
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
    const idx = n.legs.indexOf(leg);
    const since = local - leg.start;   // depuis l'arrivée à cet arrêt
    if (local < leg.walkStart) return { x: leg.from[0], y: leg.from[1], moving: false, d, leg, lap, idx, since };
    const k = clamp((local - leg.walkStart) / (leg.end - leg.walkStart || 1), 0, 1);
    return { x: leg.from[0] + (leg.to[0] - leg.from[0]) * k, y: leg.from[1] + (leg.to[1] - leg.from[1]) * k, moving: true, d, leg, lap, idx, since };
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
      const s = scaleAt(at.y) * GROW;
      pose(n, at.moving, at.d, at.moving ? n.speed * (n.kid ? 1.8 : 1.4) : 0, dt);
      where.set(n.id, { x: P(at.x), y: P(at.y), s, d: at.d });
      // À un arrêt où il se sert : le meuble s'ouvre et le produit vole jusqu'à lui (puis dans son chariot).
      const tookKey = `${at.lap}-${at.idx}`;
      if (!at.moving && at.leg.take && n.took !== tookKey) {
        if (at.since < 1) startTake({ npc: n }, at.leg.take[0], at.leg.take[1], t - at.since + 0.4, 0, at.x);
        n.took = tookKey;
      }
      // En caisse : ses articles passent un à un du chariot au tapis ; ensuite il repart avec un sac en papier.
      n.items = cartOf(n, at);
      const payIdx = n.legs.findIndex((l) => l.pay);
      n.paid = payIdx >= 0 && (at.idx > payIdx || (at.idx === payIdx && at.moving));
      if (at.idx === payIdx && !at.moving) {
        belts.set(n.id, { items: n.items, start: t - at.since, x: at.x + at.d * 30, y: at.y - 40 });
        n.items = n.items.filter((_, j) => at.since < BELT0 + j * BELT_STEP);
        if (!n.items.length && at.since > BELT0) n.paid = true;
      } else belts.delete(n.id);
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
    const cs = scaleAt(cy) * GROW;
    pose(CLERK, clerk.dozing ? Math.abs(gap) > 0.5 : Math.abs(swing) > 0.35, -1, 30, dt);
    CLERK.person.anim.asleep = nap(CLERK.person.anim.asleep, clerk.dozing && Math.abs(gap) < 0.5, dt);
    const cx = edgesAt(cy)[0] + 14;
    where.set(CLERK.id, { x: P(cx), y: P(cy), s: cs, aisle: true, d: -1 });
    if (Math.floor(t / 23) !== Math.floor((t - dt) / 23) && !clerk.dozing) {
      say("pnj-magasinier", cx, cy - topOf(CLERK.person) * cs / K - 30, CLERK.talk[Math.floor(t / 23) % CLERK.talk.length], t, { dur: 2.4 });
      sfx("thunk", cx, cy, 0.25);
    }
    // Toutes les 9 s, il sort un produit de son carton et le pose dans le rayon de gauche.
    if (Math.floor(t / 9) !== Math.floor((t - dt) / 9) && !clerk.dozing) {
      const items = Inv()?.shelves.epicerie?.items || [];
      if (items.length) hop(items[Math.floor(t / 9) % items.length], cx - 34, cy - 70 * cs, t);
    }
    // La caissière se tourne vers le tapis puis vers le client.
    pose(CASHIER, false, Math.sin(t * 0.7) > 0 ? 1 : -1, 0, dt);
    CASHIER.person.anim.sleepy = 1 - (Sky()?.bustle(t) ?? 1);
    where.set(CASHIER.id, { x: P(1282), y: P(522), s: 1.5, d: CASHIER.person.body.d });
  }

  // Un chariot en fil de fer devant son client, rempli de produits du magasin.
  function drawCart(ctx, x, y, d, s, items, bag = false) {
    ctx.save();
    ctx.translate(x + d * 30 * s, y);
    ctx.scale(s * d, s);
    ctx.lineJoin = "round";
    items.forEach((id, i) => {
      const image = Inv()?.icon?.(id, 48);
      if (image) ctx.drawImage(image, -18 + i * 8, -52 - (i % 2) * 5, 20, 20);
    });
    // Payé : un sac en papier kraft, plein.
    if (bag) {
      ctx.fillStyle = "#c99a5e";
      ctx.strokeStyle = "#2a1d33";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -34);
      ctx.lineTo(8, -34);
      ctx.lineTo(10, -58);
      ctx.lineTo(-16, -58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#a87d47";
      ctx.fillRect(-16, -58, 26, 4);
      const image = Inv()?.icon?.("baguette", 48);
      if (image) ctx.drawImage(image, -6, -74, 16, 16);
    }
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
    if (n.cart) drawCart(ctx, w.x, w.y, w.d, w.s, n.paid ? [] : n.items || [], n.paid);
    ctx.translate(w.x, w.y);
    ctx.scale(w.s, w.s);
    art.drawCharacter(ctx, n.person, 0, 0, now);
    // Le magasinier porte son carton de produits contre lui.
    if (n === CLERK && !clerk.dozing) crate3d(ctx, -18, -topOf(n.person) * 0.42);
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

  // ---------- Les meubles qui s'ouvrent ----------
  // Les trois portes vitrées du frigo (charnière à gauche ou à droite), les deux vitres du congélateur, et les
  // rayons qui tremblent quand on y prend quelque chose (coordonnées de l'illustration).
  const DOORS = [
    { x1: 0, x2: 112, y1: 196, y2: 562, hinge: 0 },
    { x1: 116, x2: 220, y1: 210, y2: 548, hinge: 1 },
    { x1: 222, x2: 305, y1: 238, y2: 536, hinge: 1 },
  ];
  // Les vitres bombées des deux congélateurs, relevées sur l'illustration : le haut (back) et le bas (front) du
  // verre, de gauche à droite, et seam, où la vitre de gauche rejoint celle de droite (fraction de la longueur).
  const LIDS = {
    lidL: { back: [[2, 586], [60, 574], [110, 566], [150, 562], [195, 566], [214, 578]], front: [[40, 628], [62, 640], [140, 624], [225, 606]], seam: 0.68 },
    lidR: { back: [[178, 556], [230, 545], [277, 538], [310, 534], [350, 540], [392, 560]], front: [[232, 606], [300, 590], [360, 576], [408, 566]], seam: 0.45 },
  };
  const SHAKES = { epicerie: [478, 250, 214, 272], boulangerie: [462, 370, 156, 166], primeurs: [998, 410, 248, 240] };
  const open = {};    // part → 0 (fermé) … 1 (grand ouvert)
  const until = {};   // part → jusqu'à quand il reste ouvert
  const shook = {};   // rayon → quand il a tremblé
  let myPart = null;  // le meuble de la liste que j'ai ouverte
  let lastCrowd = [];

  const doorOf = (x) => (x < 114 ? 0 : x < 221 ? 1 : 2);
  const partOf = (spotId, x) => (spotId === "frigo" ? `door${doorOf(x)}` : spotId === "congelo" ? (x < 226 ? "lidL" : "lidR") : spotId);
  // D'où sort le produit, selon le meuble (et la porte ou la vitre la plus proche).
  function FROM(spotId, x) {
    if (spotId === "frigo") { const d = DOORS[doorOf(x)]; return [(d.x1 + d.x2) / 2, (d.y1 + d.y2) / 2 + 40]; }
    if (spotId === "congelo") return x < 226 ? [116, 580] : [318, 556];
    return { epicerie: [585, 400], boulangerie: [530, 470], primeurs: [1120, 520], frais: [840, 470] }[spotId] || [836, 500];
  }
  function openPart(part, t, dur) {
    if (part) until[part] = Math.max(until[part] ?? -9, t + dur);
  }
  function stepParts(t, dt) {
    for (const part of Object.keys(until)) {
      const goal = t < until[part] ? 1 : 0;
      open[part] = (open[part] || 0) + (goal - (open[part] || 0)) * Math.min(1, dt * 8);
    }
  }
  // Quelqu'un se sert à ce meuble : il s'ouvre (ou tremble), un peu de buée, le bruit qui va avec.
  function serve(spotId, x, t, dur = 1.8) {
    fx[spotId] = t;
    openPart(partOf(spotId, x), t, dur);
    const [fx0, fy0] = FROM(spotId, x);
    if (spotId === "frigo" || spotId === "congelo" || spotId === "frais") {
      sfx("psst", fx0, FLOOR, 0.35);
      burst("mist", fx0, fy0, 4, t, { spread: 50, up: 60 });
    } else {
      shook[spotId] = t;
      sfx("pop", fx0, FLOOR, 0.4);
    }
  }

  const lerpPts = (points, f) => {
    const x = points[0][0] + (points[points.length - 1][0] - points[0][0]) * f;
    return [x, lerpLine(points, x)];
  };
  // La vitre du congélateur entre les fractions f1 et f2 de sa longueur.
  function lidQuad(c, lid, f1, f2) {
    const a = lerpPts(lid.back, f1);
    const b = lerpPts(lid.back, f2);
    const d = lerpPts(lid.front, f2);
    const e = lerpPts(lid.front, f1);
    c.beginPath();
    c.moveTo(...a);
    for (let f = f1; f < f2; f += 0.1) c.lineTo(...lerpPts(lid.back, f));
    c.lineTo(...b);
    c.lineTo(...d);
    for (let f = f2; f > f1; f -= 0.1) c.lineTo(...lerpPts(lid.front, f));
    c.lineTo(...e);
    c.closePath();
  }

  // Une porte ouverte : l'intérieur s'éclaire, la vitre pivote vers nous (elle s'amincit et grandit côté libre).
  function doors(c, t) {
    DOORS.forEach((d, i) => {
      const k = open[`door${i}`] || 0;
      if (k < 0.01) return;
      const angle = k * 1.35;
      const w = d.x2 - d.x1;
      const hx = d.hinge ? d.x2 : d.x1;
      const fx1 = hx + (d.hinge ? -1 : 1) * w * Math.cos(angle);
      const grow = Math.sin(angle) * 40;
      c.save();
      c.globalCompositeOperation = "lighter";
      c.fillStyle = `rgba(170, 225, 255, ${0.42 * k})`;
      c.fillRect(d.x1 + 4, d.y1 + 4, w - 8, d.y2 - d.y1 - 8);
      c.restore();
      c.save();
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(hx, d.y1);
      c.lineTo(fx1, d.y1 - grow * 0.6);
      c.lineTo(fx1, d.y2 + grow * 0.6);
      c.lineTo(hx, d.y2);
      c.closePath();
      c.fillStyle = "rgba(205, 238, 255, .3)";
      c.fill();
      c.strokeStyle = "#c8d3dd";
      c.lineWidth = 7;
      c.stroke();
      c.strokeStyle = "#2a1d33";
      c.lineWidth = 2.4;
      c.stroke();
      // Un reflet en biais et la poignée, côté libre.
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, .35)";
      const mid = (hx + fx1) / 2;
      c.beginPath();
      c.moveTo(mid - 10, d.y1);
      c.lineTo(mid + 6, d.y1);
      c.lineTo(mid - 30, d.y2);
      c.lineTo(mid - 46, d.y2);
      c.closePath();
      c.fill();
      c.restore();
      c.save();
      c.fillStyle = "#e9eef3";
      c.strokeStyle = "#2a1d33";
      c.lineWidth = 2;
      const hxh = fx1 + (d.hinge ? 8 : -8) * Math.cos(angle);
      c.fillRect(hxh - 3, (d.y1 + d.y2) / 2 - 40, 6, 80);
      c.strokeRect(hxh - 3, (d.y1 + d.y2) / 2 - 40, 6, 80);
      c.restore();
    });
  }

  // Une vitre de congélateur qui coulisse : la vitre de gauche glisse par-dessus sa voisine ; là où elle était, le froid se montre et la buée monte.
  function lids(c, t) {
    for (const [part, lid] of Object.entries(LIDS)) {
      const k = open[part] || 0;
      if (k < 0.01) continue;
      const move = Math.min(lid.seam, 1 - lid.seam) * ease(Math.min(1, k));
      // Le déplacement : la moyenne de celui du haut et du bas du verre (il suit la pente du meuble).
      const shift = (points) => {
        const [x0, y0] = lerpPts(points, 0);
        const [x1, y1] = lerpPts(points, move);
        return [x1 - x0, y1 - y0];
      };
      const [bx, by] = shift(lid.back);
      const [fx2, fy2] = shift(lid.front);
      const dx = (bx + fx2) / 2;
      const dy = (by + fy2) / 2;
      // L'ouverture : le froid, sans le reflet du verre.
      c.save();
      lidQuad(c, lid, 0, move);
      c.clip();
      c.globalCompositeOperation = "lighter";
      c.fillStyle = `rgba(150, 215, 255, ${0.16 * k})`;
      c.fillRect(0, 500, 420, 160);
      c.restore();
      // La vitre qui glisse, avec son cadre gris.
      c.save();
      c.translate(dx, dy);
      lidQuad(c, lid, 0, lid.seam);
      c.save();
      c.clip();
      // Du verre seulement : on voit toujours les produits au travers, avec deux reflets en biais.
      c.fillStyle = "rgba(225, 244, 255, .14)";
      c.fill();
      c.fillStyle = "rgba(255, 255, 255, .5)";
      for (const f of [0.18, 0.3]) {
        const [gx, gy] = lerpPts(lid.back, f * lid.seam / 0.5);
        c.beginPath();
        c.moveTo(gx, gy + 4);
        c.lineTo(gx + 8, gy + 4);
        c.lineTo(gx + 20, gy + 50);
        c.lineTo(gx + 12, gy + 50);
        c.closePath();
        c.fill();
      }
      c.restore();
      lidQuad(c, lid, 0, lid.seam);
      c.lineJoin = "round";
      c.strokeStyle = "rgba(42, 29, 51, .6)";
      c.lineWidth = 1.6;
      c.stroke();
      // Les deux montants de la vitre (gris, cernés), bien visibles : celui de gauche montre où s'ouvre le meuble.
      c.lineCap = "round";
      for (const f of [0, lid.seam]) {
        const [ax, ay] = lerpPts(lid.back, f);
        const [ex, ey] = lerpPts(lid.front, f);
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(ex, ey);
        c.strokeStyle = "#2a1d33";
        c.lineWidth = 7;
        c.stroke();
        c.strokeStyle = "#9eabb9";
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = "rgba(255, 255, 255, .7)";
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.restore();
      if (Math.random() < k * 0.1) {
        const [mx, my] = lerpPts(lid.back, Math.random() * move);
        burst("mist", mx, my + 14, 1, t, { spread: 10, up: 50 });
      }
    }
  }

  // Le rayon où l'on vient de prendre quelque chose tremble un instant (on repeint ce bout de l'illustration).
  function shakes(c, t) {
    const image = salle();
    if (!image) return;
    const s = (image.naturalWidth || image.width) / 1672;
    for (const [id, [x, y, w, h]] of Object.entries(SHAKES)) {
      const age = t - (shook[id] ?? -9);
      if (age < 0 || age > 0.6) continue;
      const jx = Math.sin(age * 60) * 3 * (1 - age / 0.6);
      c.drawImage(image, x * s, y * s, w * s, h * s, x + jx, y - Math.abs(jx) * 0.3, w, h);
    }
  }

  // Un reflet qui balaie les vitres du frigo, toutes les 7 s.
  function glint(c, t) {
    const k = (t % 7) / 1.4;
    if (k > 1) return;
    c.save();
    c.beginPath();
    for (const d of DOORS) c.rect(d.x1 + 6, d.y1 + 6, d.x2 - d.x1 - 12, d.y2 - d.y1 - 12);
    c.clip();
    c.globalCompositeOperation = "lighter";
    const x = -120 + k * 520;
    c.fillStyle = "rgba(255, 255, 255, .18)";
    c.beginPath();
    c.moveTo(x, 190);
    c.lineTo(x + 40, 190);
    c.lineTo(x - 80, 570);
    c.lineTo(x - 120, 570);
    c.closePath();
    c.fill();
    c.restore();
  }

  // ---------- Les achats qui volent ----------
  // Le produit sort du meuble, monte au-dessus de la tête de l'acheteur, s'y arrête (le prix s'affiche pour moi)
  // et file dans le sac ; pour un client, il tombe dans son chariot.
  const takes = [];
  const SPOT_IDS = ["frigo", "congelo", "epicerie", "boulangerie", "primeurs", "frais"];
  function startTake(who, spotId, id, t, price = 0, x = 0) {
    if (!Inv()?.products?.[id]) return;
    serve(spotId, x, t);
    takes.push({ who, id, at: t, price, from: FROM(spotId, x).map(P) });
    if (takes.length > 12) takes.shift();
  }
  function bought(spotId, x, id) {
    const t = lastT;
    const me = lastCrowd.find((p) => p.isMe);
    const price = Number(window.WorldHud?.state.shop?.[id]) || 0;
    startTake({ person: me?.id }, spotId, id, t, price, me ? me.body.x / K : x);
    Maps.share?.("achat", { i: id, s: spotId });
  }
  // Un autre joueur du lieu a acheté : on voit son produit voler jusqu'à lui (l'écho de mon propre achat est ignoré).
  function onShare(o, state, at, person, t) {
    if (o !== "achat" || !person || person.isMe || !state || typeof state.i !== "string" || !SPOT_IDS.includes(state.s)) return;
    const when = Math.min(t, at);
    if (t - when > 2) return;
    startTake({ person: person.id }, state.s, state.i, when, 0, person.body.x / K);
  }
  // Ce qu'un client a dans son chariot à ce moment du tour : ce qu'il a déjà pris.
  const cartOf = (n, at) => n.legs.filter((l, i) => l.take && (i < at.idx || (i === at.idx && at.since > 1.3))).map((l) => l.take[1]);

  const ease = (k) => k * k * (3 - 2 * k);
  function drawTakes(ctx, t) {
    for (let i = takes.length - 1; i >= 0; i -= 1) {
      const tk = takes[i];
      const age = t - tk.at;
      const npc = tk.who.npc;
      const life = npc ? 1.25 : 1.75;
      if (age > life) { takes.splice(i, 1); continue; }
      if (age < 0) continue;
      // Là où il va : au-dessus de la tête (joueur), ou dans le chariot (client).
      let head;
      if (npc) {
        const w = where.get(npc.id);
        if (!w) { takes.splice(i, 1); continue; }
        head = npc.cart ? [w.x + w.d * 30 * w.s, w.y - 46 * w.s] : [w.x, w.y - topOf(npc.person) * w.s - 10];
      } else {
        const p = lastCrowd.find((q) => q.id === tk.who.person);
        if (!p) { takes.splice(i, 1); continue; }
        head = [p.body.x, p.body.y - topOf(p) * (p.depthScale || 1) - 64];   // au-dessus de son nom
      }
      const [sx, sy] = tk.from;
      let x;
      let y;
      let size = 52;
      let alpha = 1;
      if (age < 0.25) {
        const k = age / 0.25;
        x = sx;
        y = sy - 14 * k;
        size = 52 * (0.3 + 0.7 * ease(k));
      } else if (age < 0.85) {
        const k = ease((age - 0.25) / 0.6);
        x = sx + (head[0] - sx) * k;
        y = sy - 14 + (head[1] - sy + 14) * k - Math.sin(k * Math.PI) * 70;
      } else if (npc) {
        const k = Math.min(1, (age - 0.85) / 0.4);
        x = head[0];
        y = head[1] + 10 * k;
        size = 52 * (1 - 0.5 * k);
        alpha = 1 - k;
      } else if (age < 1.45) {
        x = head[0];
        y = head[1] + Math.sin((age - 0.85) * 9) * 3;
        size = 56;
      } else {
        const k = (age - 1.45) / 0.3;
        x = head[0];
        y = head[1] + 30 * ease(k);
        size = 56 * (1 - ease(k));
        alpha = 1 - k * 0.5;
        if (!tk.bagged && tk.price) {
          tk.bagged = true;
          document.getElementById("mondeBagOpen")?.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
        }
      }
      const image = Inv()?.icon?.(tk.id, 96);
      if (!image) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      // Un petit éclat derrière lui pendant qu'il flotte au-dessus de la tête.
      if (!npc && age > 0.8 && age < 1.5) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, size);
        g.addColorStop(0, "rgba(255, 240, 160, .55)");
        g.addColorStop(1, "rgba(255, 240, 160, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - size, y - size, size * 2, size * 2);
        ctx.fillStyle = "#fff6c8";
        for (let j = 0; j < 4; j += 1) {
          const a = t * 3 + j * TAU / 4;
          const r = size * 0.75;
          ctx.fillRect(x + Math.cos(a) * r - 1.5, y + Math.sin(a) * r * 0.6 - 1.5, 3, 3);
        }
      }
      ctx.translate(x, y);
      ctx.rotate(age < 0.85 ? Math.sin(age * 10) * 0.25 : 0);
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
      ctx.restore();
      // Le prix qui monte, pour moi seul.
      if (tk.price && age > 0.85 && age < 1.75) {
        const k = (age - 0.85) / 0.9;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
        ctx.font = "bold 15px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#2a1d33";
        ctx.fillStyle = "#ffd23e";
        ctx.strokeText(`−${tk.price} KP`, head[0], head[1] - 30 - k * 16);
        ctx.fillText(`−${tk.price} KP`, head[0], head[1] - 30 - k * 16);
        ctx.restore();
      }
    }
  }

  // ---------- La caisse des clients : les articles défilent sur le tapis ----------
  const belts = new Map();   // client → { items, start }
  const BELT0 = 0.6;
  const BELT_STEP = 1;
  let beltT = 0;
  function belt(c, t) {
    for (const [, b] of belts) {
      b.items.forEach((id, j) => {
        const start = b.start + BELT0 + j * BELT_STEP;
        const age = t - start;
        if (age >= 1.1 && beltT - start < 1.1 && beltT > 0) {
          fx.caisse = t;
          sfx("beep", 1340, 470, 0.55);
        }
        if (age < 0 || age > 1.3) return;
        const image = Inv()?.icon?.(id, 64);
        if (!image) return;
        let x;
        let y;
        if (age < 0.4) {
          const k = ease(age / 0.4);
          x = b.x + (1440 - b.x) * k;
          y = b.y + (482 - b.y) * k - Math.sin(k * Math.PI) * 60;
        } else {
          const k = Math.min(1, (age - 0.4) / 0.7);
          x = 1440 + (1352 - 1440) * k;
          y = 482;
        }
        c.save();
        c.globalAlpha = age > 1.1 ? 1 - (age - 1.1) / 0.2 : 1;
        c.drawImage(image, x - 18, y - 30, 36, 36);
        c.restore();
      });
    }
    beltT = t;
  }

  // Le magasinier porte son carton.
  function crate3d(ctx, x, y) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.fillStyle = "#c08a4e";
    ctx.strokeStyle = "#2a1d33";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(x - 15, y - 11, 30, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d9a86a";
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 11);
    ctx.lineTo(x - 10, y - 17);
    ctx.lineTo(x + 20, y - 17);
    ctx.lineTo(x + 15, y - 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e8d7a8";
    ctx.fillRect(x - 3, y - 11, 6, 22);
    ctx.restore();
  }

  // ---------- Petits riens du magasin ----------
  // Un chariot fou traverse le carrelage de droite à gauche, juste après l'annonce qui le signale.
  const RUN_Y = 885;
  const runawayAt = (t) => {
    const slot = Math.floor(t / 50);
    const k = (t % 50 - 3) / 7;
    return ANNOUNCES[slot % ANNOUNCES.length].includes("chariot s'est échappé") && k >= 0 && k <= 1 ? 1720 - k * 1800 : null;
  };
  let runRattle = 0;
  function runaway(ctx, t, crowd, front) {
    const x = runawayAt(t);
    if (x === null) return;
    const s = scaleAt(RUN_Y) * GROW;
    const w = { x: P(x), y: P(RUN_Y) + Math.sin(t * 30) * 1.2, s };
    if (inFront(w, crowd) !== front) return;
    if (!front) {
      if (t - runRattle > 0.35) { runRattle = t; sfx("cart", x, RUN_Y, 0.45); }
      for (const p of crowd) {
        const lane = laneOf(p.body);
        if (!p.body.aisle || Math.abs(p.body.x - w.x) > 34 || Math.abs(lane - w.y) > 26) continue;
        if (t - (talked.get(`run-${p.id}`) ?? -9) < 3) continue;
        talked.set(`run-${p.id}`, t);
        sfx("thunk", x, RUN_Y, 0.6);
        say(`run-${p.id}`, p.body.x / K, p.body.y / K - 118 * GROW * scaleAt(lane / K), ["Aïe !", "Il ne s'arrête pas.", "Chariot fou. Noté."][hash(p.id + Math.floor(t)) % 3], t, { dur: 1.6 });
      }
    }
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(Math.sin(t * 17) * 0.03);
    ctx.translate(-w.x, -w.y);
    drawCart(ctx, w.x, w.y, -1, s, ["pizza", "chips"]);
    ctx.restore();
  }

  // Une pomme roule de l'étal toutes les 37 s.
  function apple(c, t) {
    const age = t % 37;
    if (age > 2.6) return;
    if (age < 0.05 && Math.floor(t / 37) !== Math.floor((t - 0.1) / 37)) sfx("pop", 1150, 600, 0.35);
    const image = Inv()?.icon?.("pomme", 48);
    if (!image) return;
    const fall = Math.min(1, age / 0.55);
    const x = 1150 - age * 70;
    const y = age < 0.55 ? 600 + fall * fall * 200 : 800 - Math.abs(Math.sin((age - 0.55) * 6)) * 26 * Math.max(0, 1 - (age - 0.55) / 1.2);
    c.save();
    c.globalAlpha = age > 2.2 ? 1 - (age - 2.2) / 0.4 : 1;
    c.translate(x, y - 14);
    c.rotate(-age * 5);
    c.drawImage(image, -15, -15, 30, 30);
    c.restore();
  }

  // Une mouche qui tourne autour des fruits.
  function fly(c, t) {
    const x = 1110 + 60 * Math.sin(t * 1.7) + 20 * Math.sin(t * 5.3);
    const y = 470 + 30 * Math.sin(t * 2.3) + 10 * Math.cos(t * 7);
    window.Faune.fly(c, x, y, { t, size: 1.3, dir: Math.cos(t * 1.7) >= 0 ? 1 : -1 });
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
      say(`slip-${p.id}`, b.x / K, b.y / K - 118 * GROW * scaleAt(b.y / K), ["Oups.", "Ça glisse.", "Sol mouillé. Noté."][hash(p.id + Math.floor(t)) % 3], t, { dur: 1.6 });
    }
  }

  // ---------- Dessin ----------

  let lastT = 0;
  const upHeld = new Map();
  // Suis-je encore devant le meuble dont la liste est ouverte (un peu de marge, pour ne pas la fermer au moindre pas) ?
  function nearPart(me, mine) {
    const b = me?.body;
    if (!b) return false;
    if (mine.spot === "boulangerie") return b.ground === pallet || (Math.abs(b.x / K - mine.x) < 60 && b.y < P(640));
    const lane = laneOf(b);
    if (mine.spot === "frais") return Boolean(b.aisle) && lane <= P(BACK) + 30;
    const spot = SPOTS.find((s) => s.id === mine.spot);
    return Boolean(spot) && b.x >= P(spot.x1 - 20) && b.x <= P(spot.x2 + 20) && Math.abs(b.x / K - mine.x) < 140
      && (b.hop || !b.aisle || lane <= P(backAt(b.x / K)) + 30);
  }
  function closeMine() {
    if (document.getElementById("mondeShelf")?.hidden === false) Inv()?.closeShelf();
    myPart = null;
  }

  function animate(ctx, t, crowd) {
    seasonSync();
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    // Ma liste de rayon encore affichée : son meuble reste ouvert.
    const shelfShown = document.getElementById("mondeShelf")?.hidden === false;
    if (myPart && !shelfShown) myPart = null;
    // M'éloigner du meuble referme sa liste : on n'achète que devant le rayon.
    if (myPart && !nearPart(crowd.find((p) => p.isMe), myPart)) closeMine();
    if (myPart) openPart(myPart.part, t, 0.3);
    stepParts(t, dt);
    watch(crowd, {
      sit: (person, ground) => sitOn(person, ground, t),
    });
    // ↑ contre un rayon (au fond du carrelage, ou tout au fond de l'allée) : il s'ouvre.
    for (const person of crowd) {
      const up = Boolean(person.body.k & window.WorldPhysics.KEY.up);
      if (up && !upHeld.get(person.id) && !person.body.hop) {
        const spot = atBack(person.body) ? FRAIS : shelfAt(person.body);
        if (spot) useSpot(person, spot, t, crowd);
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
      shakes(c, t);
      lights(c, t);
      glint(c, t);
      doors(c, t);
      lids(c, t);
      frigoLight(c, t);
      checkout(c, t);
      carts(c, t);
      wetFloor(c, t);
      apple(c, t);
      fly(c, t);
    });
    drawCashier(ctx, now);
    onImage(ctx, (c) => belt(c, t));
    runaway(ctx, t, crowd, false);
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
    // À Noël, plus d'étoiles PROMO au mur (le dessin de Noël n'en a pas) : ce sont les guirlandes qui scintillent.
    if (noel) twinkle(c, t);
    else STARS.forEach(([x, y], i) => {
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
    runaway(ctx, t, crowd, true);
    drawTakes(ctx, t);
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground));
    // Contre un rayon (ou tout au fond de l'allée), immobile : ↑ l'ouvre.
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (b && !b.hop && document.getElementById("mondeShelf")?.hidden !== false && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30 && (atBack(b) || shelfAt(b))) {
      A.chip(ctx, b.x, b.y - 92 * GROW * scaleAt(b.y / K) + Math.sin(t * 6) * 4, -1);
    }
  }

  function paintSky(ctx) {
    seasonSync();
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

  // ---------- Noël : le magasin décoré, dessiné ----------
  // À Noël (Fete.season), le Supermarché a son propre dessin (salle-noel.webp), recalé sur celui de l'année : mêmes
  // rayons, mêmes caisses, avec des guirlandes d'ampoules et de sapin au plafond, des couronnes, des nœuds. Toute la
  // géométrie reste valable ; seule l'image change, en cours de route si la saison change. Ce qu'on repeint de
  // l'image (le rayon qui tremble, les chariots, le comptoir devant la caissière) se lit dans l'image du moment.
  const SALLE_SRC = "/assets/monde/supermarche/salle.webp?v=1";
  const NOEL_SRC = "/assets/monde/supermarche/salle-noel.webp?v=2";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /salle-noel/.test(image?.src || "");
  let noel = false;
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = salle();
    const now = image ? isNoelImage(image) : want;
    if (now !== noel) {
      noel = now;
      bulbs = null;
    }
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const next = new Image();
    next.onload = () => {
      swapping = false;
      const map = Maps.supermarche;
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

  // Les ampoules des guirlandes du plafond, relevées dans l'image : un petit halo qui scintille sur chacune (le magasin
  // est toujours éclairé, rien n'est repeint). Pas sur les suspensions, les néons ni le frigo.
  const BULB_ZONES = [[0, 0, 330, 120], [330, 0, 1342, 300]];
  const BULB_SKIP = [...LAMPS.map(([x, y]) => [x - 70, y - 50, 140, 100]), ...TUBES.map(([x, y]) => [x - 70, y - 22, 140, 44]), [1340, 160, 100, 90], [770, 170, 240, 100]];
  const BULB = (r, g, b) => r > 240 && g > 215 && b > 120 && b < 235 && r - b > 50;
  let bulbs = null;
  function findBulbs(image) {
    const spots = [];
    const s = (image.naturalWidth || image.width) / 1672;
    for (const [x, y, w, h] of BULB_ZONES) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * s);
        canvas.height = Math.round(h * s);
        const g = canvas.getContext("2d", { willReadFrequently: true });
        g.drawImage(image, x * s, y * s, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        const px = g.getImageData(0, 0, canvas.width, canvas.height).data;
        const cell = Math.max(2, Math.round(8 * s));
        for (let cy = 0; cy < canvas.height; cy += cell) {
          for (let cx = 0; cx < canvas.width; cx += cell) {
            const ix = x + (cx + cell / 2) / s;
            const iy = y + (cy + cell / 2) / s;
            if (BULB_SKIP.some(([sx, sy, sw, sh]) => ix >= sx && ix < sx + sw && iy >= sy && iy < sy + sh)) continue;
            let n = 0;
            for (let j = cy; j < Math.min(canvas.height, cy + cell); j += 1) {
              for (let i = cx; i < Math.min(canvas.width, cx + cell); i += 1) {
                const k = (j * canvas.width + i) * 4;
                if (BULB(px[k], px[k + 1], px[k + 2])) n += 1;
              }
            }
            if (n >= cell * cell * 0.2) spots.push({ x: ix, y: iy, i: spots.length });
          }
        }
      } catch {}
    }
    return spots;
  }
  // Les guirlandes vivent comme de vraies guirlandes (NoelDeco.fairy : le programme du boîtier, les ampoules qui
  // s'éteignent et qui brillent) ; le magasin est toujours éclairé, rien de plus la nuit.
  function twinkle(c, t) {
    const image = salle();
    if (!image || !window.NoelDeco) return;
    bulbs ||= window.NoelDeco.fairyBulbs(findBulbs(image), 8, 1672);
    window.NoelDeco.fairy(c, bulbs, t, 0, 7);
  }

  Maps.define({
    id: "supermarche",
    sceneShelf: (ground) => ground === crate ? "primeurs" : ground === cartRail ? "caddies" : null,
    sceneCart: (ctx, x, y, d) => drawCart(ctx, x - 30 * d, y, d, 1, []),
    sceneMarket() {
      const w = where.get("mamie");
      const cart = w && w.x > 40 && w.x < 1230 && w.y > P(640)
        ? { x: w.x + w.d * 30 * w.s, y: w.y - 36 * w.s, s: w.s } : null;
      const worker = where.get(CLERK.id);
      return { cart, clerk: !clerk.dozing && worker ? { x: worker.x, y: worker.y } : null };
    },
    name: "Le Supermarché",
    // Le carnet (H) : ce qu'on peut faire ici.
    tips: [
      "Ici on marche en profondeur : ↑ / ↓ vers le fond ou vers l'écran.",
      "↑ contre un rayon (frigo, congélateur, épicerie, fruits et légumes) : il s'ouvre ; ce que tu achètes va dans le sac.",
      "Mange ou bois depuis le sac (bouton en haut) pour remplir tes jauges.",
      "Rentre dans les clients : ils râlent.",
    ],
    indoor: true,
    spawn: { x: P(150), y: P(FLOOR), d: 1 },
    surfaces,
    climbs: [ZONE],
    depth: (y, body) => GROW * scaleAt(y === null ? backAt(body.x / K) : y / K),
    exits: [
      // Le bord gauche : on ressort devant la porte de la laverie, sur les Toits.
      { side: "left", to: "toits", spawn: { x: 567, y: 631, d: 1 } },
    ],
    paintSky,
    animate,
    animateFront,
    onShare,
    // En quittant le magasin, la liste d'un rayon ouverte se ferme.
    leave: closeMine,
  });
  // L'image, relue à chaque chargement : le magasin de l'année ou celui de Noël, selon la saison du moment.
  Object.defineProperty(Maps.supermarche, "art", { enumerable: true, configurable: true, get: () => ({ salle: wantNoel() ? NOEL_SRC : SALLE_SRC }) });
})();
