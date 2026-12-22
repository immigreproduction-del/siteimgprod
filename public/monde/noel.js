/* Kafmonde — Noël (en automatique du 1er décembre au 6 janvier, ou choisi par Luigi dans le centre de
   contrôle de l'app : la saison vient de fete.js). Dehors il neige (à l'Oasis, les flocons fondent avant
   d'arriver), et la neige tient sur les sols et les toits, pas sur le sable. Chaque lieu a son Kafsapin :
   l'étoile Kafky en haut, des Kafpoints, des Keur Keur et des Ouin Ouin en boules, une guirlande
   d'ampoules et des paquets au pied. Des guirlandes lumineuses courent dans le décor (elles brillent le
   soir dehors, tout le temps dedans), et chaque lieu a son petit plus : le bonhomme de sable à lunettes
   de la Plage, le palmier décoré et la broche en bonnet de l'Oasis, la couronne du QG Kommu, les
   chaussettes sur l'escalier de secours des Toits, la banderole du Plateau, la bûche de la Kafkuisine, les
   bonnets de Kafki et de la statue du Kafsetup, le petit sapin triste des Oubliettes. Les grenouilles et
   les joueurs ont leur bonnet de Noël (art.js, frogs.js).
   Devant un sapin, ↓ : on ouvre un paquet. Le tirage part au serveur comme les sorts d'Halloween (k de 8
   à 15 ; fete.js les fait suivre d'un lieu à l'autre) : tout le lieu le voit, un toutes les 10 s par
   joueur. ?fete=noel l'affiche hors saison. Les dessins (v3) sont dans noel-deco.js. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  const Maps = window.WorldMaps;
  const Fete = window.WorldFete;
  const Physics = window.WorldPhysics;
  const KEY = Physics.KEY;
  const { W, H, IMG } = Maps;
  const INK = Art.INK;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3;
  const lerp = (a, b, k) => a + (b - a) * k;

  const on = () => Fete.season() === "noel";

  // ---------- Le décor, carte par carte ----------

  // Kafsapins : x, sol à peu près (y), hauteur (h). Ils se posent sur la surface la plus proche (sauf
  // fixed : sur un comptoir, un rebord…) ; ceux posés sur un sol plein se servent avec ↓, pas ceux
  // « decor ». kind : pile (seulement les paquets, au pied du palmier de l'Oasis), sad (le petit
  // sapin triste des Oubliettes) ou cactus (le sapin du désert). Loin des portes et des objets qui servent
  // déjà avec ↓ ; reach : la demi-largeur où ↓ sert, plus étroite quand un autre ↓ est juste à côté. open :
  // il sert même posé sur un sol qui n'est pas plein (le sable du Grand Erg, les sols en 2,5D : là, il
  // se pose contre le fond, à la profondeur y, et ↓ sert quand on est collé à lui).
  // Peu de sapins, et seulement là où on en mettrait un pour de vrai : le grand de la place de Kafville,
  // celui de l'appart (Kafkanap), celui du Kafé et celui du Chalet. Plus un cactus à Armadillo, pour rire.
  const TREES = {
    // Kafville a sa version de Noël dessinée (kafville.js) : le grand sapin est dans l'image. ↓ devant lui,
    // debout sur le ponton : painted, rien à dessiner (kafville.js allume ses ampoules le soir).
    kafville: [{ x: 698, y: 544, h: 240, reach: 62, open: true, fixed: true, kind: "painted" }],
    // Les cadeaux ne se servent qu'à l'Accueil de Kafville, au Kafé, au Chalet et au Saloon d'Armadillo (la carte de
    // bienvenue le dit) : ailleurs, les sapins sont du décor.
    kafkanap: [{ x: 640, y: 622, h: 138, decor: true }],
    // Le Kafé a sa version de Noël dessinée (kafe.js) : le grand sapin est dans l'image, devant le bout du comptoir
    // (↓ au comptoir et devant l'habitué s'arrêtent avant lui).
    kafe: [{ x: 889, y: 617, h: 300, reach: 46, kind: "painted" }],
    // Le centre d'Armadillo : un cactus au pied du porche, à droite des marches, où rien d'autre ne sert.
    armaville: [{ x: 842, y: 612, h: 112, reach: 26, kind: "cactus", open: true, fixed: true, decor: true }],
    // Le Chalet (en 2,5D) a sa version de Noël dessinée (chalet.js) : le sapin est dans l'image, dans le coin entre
    // le bout du comptoir et la fenêtre du bas, contre le mur sous la mezzanine (la lanterne du mur, au-dessus, se
    // sert avec ↑).
    // On s'arrête devant ses cadeaux (BACK_NOEL de chalet.js : 866 sur l'illustration, 554 sur la carte), de 1030 à 1205.
    chalet: [{ x: 715, y: 552, h: 162, reach: 56, open: true, fixed: true, kind: "painted" }],
    // Le Saloon (en 2,5D) a sa version de Noël dessinée (saloon.js) : le sapin est dans l'image, près du piano, à la
    // place du canapé (300 à 526 sur l'illustration de 2000, le fond de l'allée vers 778 à 815) : ↓ contre le fond devant lui.
    saloon: [{ x: 264, y: 506, h: 190, reach: 72, open: true, fixed: true, kind: "painted" }],
  };

  // Guirlandes lumineuses : des points d'accroche, la corde pend un peu entre deux. sad : la moitié
  // des ampoules ont grillé (les Oubliettes).
  const GARLANDS = {
    // La Plage a sa version de Noël dessinée (plage.js) : guirlandes et couronnes sont dans l'image.
    oasis: [{ at: [[1006, 378], [1100, 384], [1196, 378]] }],
    plateau: [{ at: [[362, 512], [500, 520], [650, 524], [800, 520], [940, 512]] }],
    vieilleboite: [{ at: [[0, 34], [214, 42], [428, 34], [640, 42], [852, 34], [1066, 42], [1280, 34]] }, { at: [[1004, 556], [1132, 562], [1262, 556]] }],
    boite: [{ at: [[270, 30], [482, 36], [700, 30], [916, 36], [1130, 30]] }, { at: [[914, 470], [1092, 476], [1270, 470]] }],
    kafkanap: [{ at: [[0, 334], [240, 308], [480, 292], [720, 282], [946, 270]] }],
    kafkuisine: [{ at: [[262, 176], [376, 184], [490, 174]] }, { at: [[898, 182], [1090, 248], [1280, 300]] }],
    kafsetup: [{ at: [[652, 18], [776, 30], [900, 18]] }],
    oubliettes: [{ at: [[382, 300], [640, 312], [898, 300]], sad: true }],
    // Salle du trône : au-dessus des fenêtres, de pilier en pilier, et le long de la rambarde de la galerie.
    trone: [{ at: [[122, 160], [240, 150], [360, 162], [480, 150], [553, 160]] }, { at: [[850, 266], [985, 276], [1120, 266], [1262, 274]] }],
    // Studio : le long du plafond au-dessus des affiches, et sous la mezzanine, de part et d'autre de la
    // médaille dorée.
    // Le Koffre : le long de la balustrade du balcon aux sacs.
    coffre: [{ at: [[42, 138], [185, 164], [330, 186]] }],
    // Les Égouts : sur le gros tuyau vert, de collier en collier.
    egouts: [{ at: [[192, 332], [350, 336], [505, 330], [645, 334], [830, 330], [960, 334], [1040, 330]] }],
    // Le saloon a sa version de Noël dessinée (saloon.js) : guirlandes, couronnes et sapin sont dans l'image.
    // Le bureau du shérif : sur le dessus de la cellule.
    sherif: [{ at: [[346, 186], [500, 194], [660, 186], [810, 194], [952, 186]] }],
    // Le Grand Erg : sur les deux branches de l'arbre mort, et sur la traverse du puits.
    erg: [{ at: [[968, 398], [1030, 404], [1088, 410]] }, { at: [[1120, 396], [1170, 392], [1214, 394]] }, { at: [[680, 416], [732, 420], [784, 416]] }],
    // Armadillo : sous l'auvent du porche, de poteau en poteau, et le long du fil télégraphique.
    armadillo: [{ at: [[188, 268], [408, 286], [578, 298], [742, 310]] }, { at: [[492, 150], [745, 118], [1000, 78]] }],
    // La Gare : la rambarde de la passerelle, et sous le store du kiosque.
    // Le Supermarché : sous le store du frigo des boissons.
    armaville: [{ at: [[212, 386], [420, 384], [620, 384], [812, 386]] }, { at: [[468, 178], [640, 186], [810, 198]] }],
    // La gare d'Armadillo : sous l'auvent du porche, et sur la passerelle du château d'eau.
    armagare: [{ at: [[190, 318], [320, 322], [450, 322], [575, 322], [700, 318]] }, { at: [[980, 236], [1100, 240], [1230, 236]] }],
    // Le Pied des pistes a sa version de Noël dessinée (pistes.js) : ses guirlandes sont dans l'image.
    // La Station : sous le bord du grand toit, et le long de la rambarde du balcon.
    station: [{ at: [[40, 335], [180, 262], [330, 190], [480, 262], [625, 340]] }, { at: [[30, 388], [170, 394], [310, 388], [450, 394], [590, 388]] }],
    // Les Pistes : le bord du toit du poste de secours, et celui du chalet du haut (sous la neige, de l'avant-toit au
    // faîte et redescendu), à fil presque tendu pour coller au toit.
    piste: [
      { sag: 2, at: [[1032, 525], [1055, 523], [1075, 514], [1100, 499], [1124, 484], [1133, 484], [1150, 491], [1175, 504], [1200, 517], [1215, 523]] },
      { sag: 1.5, at: [[46, 144], [62, 137], [78, 128], [95, 120], [107, 115], [113, 115], [125, 121], [142, 129], [158, 137], [178, 144]] },
    ],
    // Le Lac gelé : la barrière du ponton (accrochée en haut des poteaux, posée sur la lisse entre deux), et le bord du
    // toit de la cabane, sous la neige, du faîte jusqu'aux glaçons de droite.
    lac: [
      { sag: 11, at: [[653, 534], [705, 534], [759, 534], [809, 534], [864, 535]] },
      { sag: 2, at: [[853, 487], [875, 476], [896, 465], [916, 453], [936, 442], [953, 452], [970, 462], [987, 473], [1004, 484], [1030, 486], [1056, 487], [1081, 488]] },
    ],
    // Le Sommet : le dossier du banc.
    sommet: [{ at: [[391, 251], [430, 253], [469, 251]] }],
    // Le Télésiège : les bras des deux pylônes.
    telesiege: [{ at: [[182, 80], [256, 90], [326, 102]] }, { at: [[774, 376], [842, 386], [910, 398]] }],
  };

  // Dehors : la neige qui tombe (melt : les flocons fondent entre ces deux hauteurs) et la neige tenue au
  // sol (cover ; bare : de x à x, pas de neige, comme sur un escalier tracé en pente). snowy : la montagne est
  // déjà sous la neige, les sapins aussi ; snow: false : le lieu fait déjà tomber sa propre neige.
  const OUTSIDE = {
    kafville: {},   // la neige est déjà dans son image de Noël : seulement celle qui tombe
    foret: {},   // la neige est déjà dans son image de Noël : seulement celle qui tombe
    // bare : l'escalier qui monte au talus de la Forêt ; frost: false : ici le vert, ce sont des enseignes ;
    // sheet : un tapis de neige sur le trottoir (sur l'herbe, c'est la couche du dessus qui s'en charge).
    toits: {},   // la neige est déjà dans son image de Noël : seulement celle qui tombe
    plage: {},
    oasis: { melt: [130, 290] },
    erg: { melt: [150, 330] },
    armadillo: { melt: [170, 380] },
    gare: {},   // la neige est déjà dans son image de Noël : seulement celle qui tombe
    sahara: { melt: [140, 300] },
    armaville: { melt: [170, 380] },
    armagare: { melt: [170, 380] },
    pistes: {},   // la neige est déjà dans son image de Noël : seulement celle qui tombe
    sommet: { snowy: true },
    station: { snowy: true, snow: false },
    piste: { snowy: true, snow: false },
    lac: { snowy: true, snow: false },
    telesiege: { snow: false },
  };
  // Un lieu dehors qui n'est encore dans aucune liste (une carte toute neuve) : au moins la neige qui tombe.
  const known = (id) => [TREES, GARLANDS, OUTSIDE, WINDOWS].some((table) => id in table);
  const outsideOf = (id, map) => (map.indoor ? null : OUTSIDE[id] || (id && !known(id) ? {} : null));
  // La neige fond en l'air dans le désert et derrière les vitres elle reste dehors.
  function snowOnHats(id, map) {
    if (!on() || !map) return false;
    const weather = outsideOf(id, map);
    return Boolean(weather && !weather.melt);
  }
  // Dedans, la neige qu'on voit tomber par une fenêtre : son contour (ou plusieurs).
  const WINDOWS = {
    // Les Égouts : par les deux grilles rondes du plafond, dans leurs rais de lumière.
    egouts: [[[244, 34], [378, 34], [418, 292], [236, 292]], [[792, 44], [932, 44], [958, 328], [782, 328]]],
    // Le Kafé : la grande vitrine sur la rue, sous le store.
    kafe: [[130, 252], [240, 300], [240, 424], [130, 424]],
    saloon: [[418, 174], [484, 174], [484, 236], [418, 236]],
    sherif: [[56, 182], [124, 182], [124, 378], [56, 378]],
    kafkuisine: [[252, 30], [498, 30], [488, 160], [262, 164]],
    oubliettes: [[582, 160], [598, 150], [622, 148], [640, 156], [642, 214], [582, 214]],
    studio: [[1078, 78], [1134, 78], [1134, 173], [1078, 173]],   // la fenêtre de la mezzanine
  };

  // ---------- Les sapins posés ----------

  let placed = { map: null, id: null, list: [] };
  function trees(map, id) {
    if (placed.map === map) return placed.list;
    const list = (TREES[id] || []).map((spot, index) => {
      let best = null;
      for (const surface of spot.fixed ? [] : map.surfaces || []) {
        if (surface.move) continue;
        const sy = Physics.surfaceY(surface, spot.x, 0);
        if (sy === null) continue;
        const d = Math.abs(sy - spot.y);
        if (!best || d < best.d || (d === best.d && surface.solid)) best = { d, y: sy, surface };
      }
      const close = best && best.d < 40;
      const reach = spot.reach || Math.min(spot.h * 0.3, 40) + 14;
      const solid = !spot.decor && (spot.open || (close && (best.surface.solid || best.surface.stairs)));
      return { ...spot, y: close ? best.y : spot.y, reach, solid: Boolean(solid), seed: index * 1.7 + spot.x * 0.013, react: null, say: null };
    });
    // Un sol en 2,5D (on y va aussi en profondeur) : ↓ y fait avancer, et sert devant un sapin.
    const walk = Boolean(map.climbs?.some((zone) => zone.walk && zone.auto));
    placed = { map, id, list, walk };
    return list;
  }

  // ---------- Les cadeaux ----------

  // k du serveur (à la suite des 8 sorts d'Halloween) ; ms : combien de temps ça dure sur le joueur.
  const FIRST = 8;
  const GIFTS = [
    { text: "Un cadeau !", weight: 5, ms: 1600, sound: "unwrap", tone: "gift" },
    { text: "Du charbon… t'as été ouin ouin.", weight: 1.2, ms: 1800, sound: "unwrap", tone: "spell" },
    { text: "Un kebab… froid.", weight: 1, ms: 1800, sound: "unwrap", tone: "cold" },
    { text: "Bonnet géant !", weight: 1, ms: 20000, sound: "jingle", tone: "gift" },
    { text: "Gelé !", weight: 1, ms: 15000, sound: "brr", tone: "cold" },
    { text: "Ton petit nuage !", weight: 1, ms: 20000, sound: "jingle", tone: "cold" },
    { text: "Guirlande !", weight: 1, ms: 20000, sound: "jingle", tone: "gift" },
    { text: "Boule de neige !", weight: 1, ms: 8000, sound: "splat", tone: "cold" },
  ];
  const CHOCO = 8, COAL = 9, KEBAB = 10, BIG = 11, FROZEN = 12, CLOUD = 13, LIGHTS = 14, SNOWBALL = 15;
  const GAP = 10500;   // le serveur en accepte un toutes les 10 s (sorts et cadeaux ensemble)
  const HEAR = 760;

  let options = {};
  let lastOpen = -Infinity;
  let downHeld = false;
  let greeted = false;

  function draw() {
    let roll = Math.random() * GIFTS.reduce((sum, gift) => sum + gift.weight, 0);
    for (let i = 0; i < GIFTS.length; i += 1) {
      roll -= GIFTS[i].weight;
      if (roll < 0) return FIRST + i;
    }
    return CHOCO;
  }

  const nearestTree = (body, reach = 90) => {
    let best = null;
    for (const item of placed.list) {
      const d = Math.abs(item.x - body.x) + Math.abs(item.y - body.y) * 0.5;
      if (d < reach && (!best || d < best.d)) best = { d, item };
    }
    return best?.item || null;
  };

  // Devant un sapin qui se sert : ↓ pour ouvrir un paquet.
  function facing(person) {
    const body = person.body;
    if (!(body.ground || (placed.walk && body.climb)) || body.sit || body.swim || body.hop || Math.abs(body.vx) > 60) return null;
    // En 2,5D, on est toujours « en train de grimper » l'allée : ailleurs, il faut un sol plein (ou un sapin
    // posé sur le sable, open).
    if (!placed.walk && (body.climb || !body.ground.solid)) {
      const tree = placed.list.find((item) => item.open && item.solid && Math.abs(item.x - body.x) < item.reach && Math.abs(item.y - body.y) < 24);
      return body.climb ? null : tree || null;
    }
    return placed.list.find((item) => item.solid && Math.abs(item.x - body.x) < item.reach && Math.abs(item.y - body.y) < 24) || null;
  }

  // Ce qu'un paquet met dans le sac (inventaire.js) : une gourmandise de Noël, qui cale la faim ou la soif. Le
  // Kafpoint en chocolat est le plus fréquent ; le kebab froid reste un kebab, il nourrit.
  const TREATS = [["choco-kp", 3], ["pain-epices", 2], ["clementine", 2], ["chocolat-chaud", 2], ["buche", 1], ["sucre-orge", 2]];
  function treat() {
    let roll = Math.random() * TREATS.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [id, weight] of TREATS) if ((roll -= weight) < 0) return id;
    return TREATS[0][0];
  }
  // Le paquet ouvert donne-t-il quelque chose à garder ? Renvoie le texte à afficher, ou null.
  function reward(k) {
    // Une fois sur trois, le cadeau surprise est un habit d'hiver qu'on n'a pas encore (habits.js) : il rejoint
    // Apparence → Hiver. Au plus un par jour, étalés sur tout Noël (WorldHabits.ready).
    const Habits = window.WorldHabits;
    const left = k === CHOCO && Habits?.ready?.() ? Habits.missing() : [];
    if (left.length && Math.random() < 0.3) {
      const [key, value] = left[Math.floor(Math.random() * left.length)];
      const name = Habits.unlock(key, value);
      if (name) {
        window.WorldChat?.system([`Sous le sapin : ${name}. À mettre dans Apparence → Hiver.`], { icon: "🎁" });
        options.flash?.("🎁 " + name, 11000, {
          label: "Enfiler",
          run() {
            if (!on() || !Habits.owns(key, value)) return;
            window.WorldLook.set({ [key]: value });
            options.flash("✓ " + name + " · Tenue mise à jour");
          },
        });
        return `${name} !`;
      }
    }
    const bag = window.WorldInventory;
    const id = k === CHOCO ? treat() : k === KEBAB ? "kebab" : null;
    if (!id || !bag?.products?.[id]) return null;
    const name = bag.products[id].name;
    const refused = bag.give(id);
    if (refused) return `${name}… ${refused.replace(/\.$/, "")} !`;
    return k === KEBAB ? "Un kebab… froid. Dans ton sac." : `${name} ! Dans ton sac.`;
  }

  function cast(person, k, now, tree = null, said = null) {
    const gift = GIFTS[k - FIRST];
    if (!person || !gift) return;
    person.spell = { k, at: now, until: now + gift.ms };
    // Ouvrir un paquet, c'est être réveillé.
    if (person.anim) person.anim.still = 0;
    const item = tree || nearestTree(person.body);
    const text = said || (k === CHOCO ? "Un cadeau !" : gift.text);
    if (item) {
      person.spell.from = { x: item.x, y: item.y - Math.min(item.h * 0.12, 14) };
      item.react = { k, at: now };
      item.say = { text, at: now, tone: gift.tone };
    } else person.giftSay = { text, at: now, tone: gift.tone };
    const me = options.me?.();
    const vol = person.isMe || !me ? 1 : Math.max(0, 1 - Math.hypot(person.body.x - me.body.x, person.body.y - me.body.y) / HEAR) * 0.7;
    if (vol > 0 && on()) window.WorldSound?.play(gift.sound, { x: person.body.x, vol });
  }

  // Un cadeau par jour sous chaque sapin (le jour d'ici : il revient à minuit). Gardé dans ce navigateur.
  const DAILY = "kafmonde-noel-cadeaux";
  const today = () => {
    const date = new Date();
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  };
  function opened() {
    try {
      const kept = JSON.parse(localStorage.getItem(DAILY) || "null");
      if (kept?.day === today() && Array.isArray(kept.maps)) return kept.maps;
    } catch {}
    return [];
  }
  function keep(id) {
    try { localStorage.setItem(DAILY, JSON.stringify({ day: today(), maps: [...new Set([...opened(), id])] })); } catch {}
  }

  function open(me, tree, now) {
    if (placed.id && opened().includes(placed.id)) {
      tree.say = { text: "Déjà ouvert aujourd'hui. Reviens demain !", at: now, tone: "wait" };
      tree.react = { k: -1, at: now };
      return;
    }
    if (now - lastOpen < GAP) {
      tree.say = { text: "Patience…", at: now, tone: "wait" };
      tree.react = { k: -1, at: now };
      return;
    }
    lastOpen = now;
    const k = draw();
    // ms : sa durée, pour que le lieu le montre à ceux qui arrivent (et au lieu suivant si l'on part).
    // Le serveur du lieu tient le compte (un paquet par jour et par compte, sur tous les appareils) : on
    // attend son « cadeau » avant d'ouvrir. Sans connexion, ce navigateur seul décide, comme avant.
    if (!options.send?.({ t: "sort", k, ms: GIFTS[k - FIRST].ms })) return give(me, tree, k, now, false);
    tree.react = { k: -1, at: now };
    asked = { me, tree, k, id: placed.id, at: now };
    setTimeout(() => {
      if (asked?.at !== now) return;
      asked = null;
      lastOpen = -Infinity;
      tree.say = { text: "Le sapin ne répond pas. Réessaie.", at: performance.now(), tone: "wait" };
    }, 6000);
  }
  let asked = null;
  function give(me, tree, k, now, counted = true, id = placed.id) {
    if (id) keep(id);
    if (counted) window.WorldMissions?.present?.();
    cast(me, k, now, tree, reward(k));
  }
  // La réponse du serveur au paquet demandé (app.js).
  function answer(message) {
    const wait = asked;
    if (!wait) return;
    asked = null;
    const now = performance.now();
    if (message.ok) return give(wait.me, wait.tree, Number(message.k) || wait.k, now, true, wait.id);
    if (message.why === "day" && wait.id) keep(wait.id);
    lastOpen = -Infinity;
    wait.tree.say = { text: message.why === "day" ? "Déjà ouvert aujourd'hui. Reviens demain !" : "Patience…", at: now, tone: "wait" };
    wait.tree.react = { k: -1, at: now };
  }

  // ---------- Les dessins (noel-deco.js) ----------

  const Deco = window.NoelDeco;
  const { BULBS, glowOf, bulb, halo, bauble, star, sandman, stocking, wreath, banner, buche } = Deco;
  const drawGarland = (ctx, garland, t, lit) => Deco.garland(ctx, garland, t, lit);
  const lightGarland = (ctx, garland, t, night) => Deco.garlandLights(ctx, garland, t, night);

  // Le sapin qu'on vient de servir tremble, l'étoile fait un tour, le premier paquet s'ouvre.
  function reaction(item, now) {
    const react = item.react;
    if (!react) return { turn: 0, spin: 0, lid: 0, age: 9 };
    const age = (now - react.at) / 1000;
    if (age > 1.2) {
      item.react = null;
      return { turn: 0, spin: 0, lid: 0, age: 9 };
    }
    if (react.k < 0) return { turn: Math.sin(age * 30) * 0.02 * (1 - age / 1.2), spin: 0, lid: 0, age };
    return {
      turn: Math.sin(age * 26) * 0.05 * Math.max(0, 1 - age / 0.9),
      spin: ease(age / 0.8) * TAU,
      lid: Math.max(0, Math.sin(Math.min(1, age / 0.45) * Math.PI)) * 9,
      age,
    };
  }

  // Le repère du sapin : son pied, sa taille (dessiné sur 100 de haut), et son tremblement.
  function frame(ctx, item, shake) {
    const u = item.h / 100;
    ctx.translate(item.x, item.y);
    ctx.rotate(shake.turn);
    ctx.scale(u, u);
    return u;
  }

  function sapin(ctx, item, t, now, snowy, indoor) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    Deco.tree(ctx, t, { snowy, indoor, shake, seed: item.seed });
    ctx.restore();
    if (snowy && shake.age < 0.9) fallingSnow(ctx, item, shake.age);
  }

  // La neige qui tombe des branches quand le sapin tremble.
  function fallingSnow(ctx, item, age) {
    const u = item.h / 100, big = u > 1.5;   // un grand sapin : de toutes ses branches, et la neige met du temps à tomber
    ctx.save();
    ctx.globalAlpha = clamp((0.9 - age) * (big ? 4 : 1 / 0.9), 0, 1);
    for (let i = 0; i < (big ? 30 : 12); i += 1) {
      const [b, , hw] = Deco.TIERS[i % (big ? 6 : 4)];
      const x = item.x + (((i * 37) % 21) / 10 - 1) * hw * u;
      const y = item.y + b * u + 300 * age * age * (big ? 0.55 + (i % 5) * 0.12 : u) + i;
      if (big && y > item.y) continue;
      Deco.snowball(ctx, x, y, (1.3 + (i % 3) * 0.6) * Math.max(0.7, u));
    }
    ctx.restore();
  }

  // Le soir dehors, par-dessus le voile : les ampoules du sapin, son étoile et leur lumière.
  function lightSapin(ctx, item, t, now, night) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    Deco.treeLights(ctx, t, night, shake.spin);
    ctx.restore();
  }

  // Les sapins en image (déjà détourés) : le sapin en pot du Kafé, le grand sapin du Chalet et ses cadeaux.
  // Par-dessus, une vraie guirlande d'ampoules en festons autour du cône, qui s'allume le soir ; l'étoile
  // rayonne, les boules renvoient la lumière, et une flaque chaude tombe au sol. Tout est en pixels de l'image.
  // swags : du bord gauche au bord droit du cône, qui pendent un peu (début, creux, fin, ampoules).
  // shine : les boules et les cloches (x, y, rayon) ; star : l'étoile (x, y, taille) ; foot : le bas de l'image
  // qui touche le sol ; glow : le centre de la lueur ; bulb : la taille des ampoules.
  const TREE_ART = {
    pot: {
      src: "/assets/monde/noel/sapin.webp?v=1", w: 200, h: 334, bulb: 1.05,
      swags: [[[82, 60], [98, 74], [115, 52], 4], [[66, 102], [98, 124], [131, 92], 6], [[50, 152], [100, 176], [151, 138], 8], [[24, 214], [100, 246], [174, 204], 10], [[9, 254], [100, 274], [191, 249], 11]],
      shine: [[117, 71, 11], [68, 133, 13], [59, 160, 9], [78, 237, 15], [44, 257, 13], [139, 135, 9], [68, 205, 9], [120, 128, 4], [63, 176, 4], [112, 245, 4]],
      star: [98, 17, 30], glow: [100, 160, 150],
    },
    grand: {
      src: "/assets/monde/noel/sapin-chalet.webp?v=1", w: 511, h: 560, bulb: 1.9,
      swags: [[[205, 85], [252, 100], [300, 72], 5], [[165, 135], [255, 160], [345, 118], 8], [[120, 190], [260, 222], [400, 170], 11], [[85, 250], [262, 290], [440, 230], 14], [[45, 305], [258, 350], [470, 295], 16], [[25, 365], [258, 398], [490, 360], 17]],
      shine: [[243, 108, 16], [285, 155, 17], [198, 225, 18], [288, 236, 18], [342, 228, 17], [90, 340, 19], [147, 342, 19], [220, 318, 18], [305, 333, 18], [365, 353, 18], [420, 342, 18]],
      star: [255, 32, 58], glow: [255, 260, 300],
    },
  };
  for (const art of Object.values(TREE_ART)) {
    art.img = new Image();
    art.img.src = art.src;
    art.bulbs = [];
    for (const [[x0, y0], [cx, cy], [x1, y1], n] of art.swags) {
      for (let k = 0; k < n; k += 1) {
        const u = (k + 0.5) / n, v = 1 - u;
        art.bulbs.push({
          x: v * v * x0 + 2 * u * v * cx + u * u * x1,
          y: v * v * y0 + 2 * u * v * cy + u * u * y1,
          color: Deco.BULBS[art.bulbs.length % Deco.BULBS.length],
          i: art.bulbs.length,
          tilt: (((art.bulbs.length * 7) % 5) - 2) * 0.12,
        });
      }
    }
  }
  const artOf = (item) => TREE_ART[item.art || "pot"];

  // Le soir dehors (l'heure réelle) : de 0 en plein jour à 1 la nuit.
  const evening = () => clamp((0.85 - (window.WorldSky?.state?.().light ?? 1)) / 0.5, 0, 1);

  // Le repère de l'image : son pied au pied du sapin, en pixels de l'image, avec le tremblement.
  function potFrame(ctx, item, art, shake) {
    const u = item.h / art.h;
    ctx.translate(item.x, item.y);
    ctx.rotate(shake.turn * (art.h > 400 ? 0.4 : 1));
    ctx.scale(u, u);
    ctx.translate(-art.w / 2, -art.h);
  }

  // Les ampoules elles-mêmes, sur leur fil.
  function potBulbs(ctx, art, t, lit) {
    ctx.strokeStyle = "rgba(14, 30, 18, 0.7)";
    ctx.lineWidth = art.bulb * 0.9;
    for (const [[x0, y0], [cx, cy], [x1, y1]] of art.swags) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    }
    for (const b of art.bulbs) Deco.bulb(ctx, b.x, b.y - art.bulb, b.color, Deco.glowOf(b.i, t) * lit, art.bulb, b.tilt);
  }

  // Leur lumière (en « lighter ») : halos, étoile, reflets sur les boules, lueur du sapin, flaque au sol.
  function potGlow(ctx, art, t, strength) {
    if (strength <= 0.02) return;
    strength = Math.min(strength, 1.2);
    const [gx, gy, gr] = art.glow;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const warm = ctx.createRadialGradient(gx, gy, 10, gx, gy, gr);
    warm.addColorStop(0, `rgba(255, 190, 110, ${0.16 * strength})`);
    warm.addColorStop(1, "rgba(255, 190, 110, 0)");
    ctx.fillStyle = warm;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    ctx.save();
    ctx.translate(art.w / 2, art.h - 2);
    ctx.scale(1, 0.16);
    const pr = art.w * 0.85;
    const pool = ctx.createRadialGradient(0, 0, 6, 0, 0, pr);
    pool.addColorStop(0, `rgba(255, 186, 110, ${0.3 * strength})`);
    pool.addColorStop(1, "rgba(255, 186, 110, 0)");
    ctx.fillStyle = pool;
    ctx.fillRect(-pr, -pr, pr * 2, pr * 2);
    ctx.restore();
    const hr = 17 * (art.bulb / 1.05);
    for (const b of art.bulbs) Deco.halo(ctx, b.x, b.y + 3.5 * art.bulb, b.color, Deco.glowOf(b.i, t) * strength, hr);
    // Les boules : un reflet coloré de la guirlande et un point blanc qui scintille.
    art.shine.forEach(([x, y, r], i) => {
      const near = art.bulbs[(i * 5) % art.bulbs.length];
      Deco.halo(ctx, x, y, near.color, (0.35 + 0.4 * Deco.glowOf(near.i, t)) * strength, r * 1.7);
      const tw = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.9);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * tw * strength})`;
      ctx.beginPath();
      ctx.arc(x - r * 0.35, y - r * 0.4, Math.max(1.1, r * 0.16), 0, TAU);
      ctx.fill();
    });
    Deco.starGlow(ctx, art.star[0], art.star[1], art.star[2], t, strength);
    ctx.restore();
  }

  function potTree(ctx, item, t, now) {
    const art = artOf(item);
    if (!art.img.complete || !art.img.naturalWidth) return;
    const shake = reaction(item, now);
    const night = evening();
    const w = item.h * art.w / art.h;
    ctx.save();
    ctx.translate(item.x, item.y);
    // Son ombre au sol.
    ctx.fillStyle = "rgba(20, 10, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, -1, w * 0.36, item.h * 0.035, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.save();
    potFrame(ctx, item, art, shake);
    ctx.drawImage(art.img, 0, 0, art.w, art.h);
    // Le jour, la guirlande brille doucement ; le soir, à fond.
    potBulbs(ctx, art, t, 0.55 + 0.45 * night);
    potGlow(ctx, art, t, 0.3 + 0.9 * night);
    ctx.restore();
  }

  // Quand la salle fait sa nuit par-dessus (minuit) : la guirlande la perce.
  function lightPot(ctx, item, t, now, night) {
    const art = artOf(item);
    if (!art.img.complete || !art.img.naturalWidth) return;
    const shake = reaction(item, now);
    ctx.save();
    potFrame(ctx, item, art, shake);
    ctx.globalAlpha = night;
    potBulbs(ctx, art, t, 1);
    ctx.globalAlpha = 1;
    potGlow(ctx, art, t, night);
    ctx.restore();
  }

  // Le sapin du désert : un grand cactus décoré (again : il repasse devant quelqu'un, sans son ombre).
  function cactus(ctx, item, t, now, indoor, again) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    Deco.cactus(ctx, t, { shake, seed: item.seed, indoor, again });
    ctx.restore();
  }
  function lightCactus(ctx, item, t, now, night) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    Deco.cactusLights(ctx, t, night, shake.spin);
    ctx.restore();
  }

  // Les paquets seuls (au pied du palmier de l'Oasis).
  function pile(ctx, item, now) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    Deco.pile(ctx, shake.lid);
    ctx.restore();
  }

  // Le petit sapin triste des Oubliettes.
  function sad(ctx, item, t, now) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    Deco.sadTree(ctx, t, shake.lid * 0.6);
    ctx.restore();
  }

  // Un bonnet posé sur quelque chose du décor (Kafki, la statue, la broche) : w de large, penché de tilt.
  function hatOn(ctx, x, y, w, tilt, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(w / 40, w / 40);
    Art.noelHat(ctx, t);
    ctx.restore();
  }

  // Oasis : le palmier de droite décoré, une guirlande enroulée autour du tronc, des boules au bout des
  // palmes et l'étoile Kafky tout en haut.
  const PALM = { trunk: [[918, 466], [915, 430], [908, 396], [897, 363], [885, 336]], top: [888, 262], fronds: [[822, 300], [858, 318], [940, 314], [976, 296]] };
  // La guirlande enroulée : elle passe d'un côté du tronc à l'autre (même forme qu'une guirlande du décor).
  const palmBulbs = PALM.trunk.slice(1).flatMap(([x, y], i) => {
    const [px, py] = PALM.trunk[i];
    return [0.25, 0.75].map((k, j) => ({ x: lerp(px, x, k) + ((i * 2 + j) % 2 ? 1 : -1) * (10 - i * 1.2), y: lerp(py, y, k), color: BULBS[(i * 2 + j) % BULBS.length], i: i * 2 + j }));
  });
  const PALM_GARLAND = { at: [] };
  Deco.setStrand(PALM_GARLAND, { wire: palmBulbs.map(({ x, y }) => [x, y]), bulbs: palmBulbs });
  const FROND_BAUBLES = ["keur", "red", "coin", "gold"];
  function palm(ctx, t) {
    ctx.save();
    drawGarland(ctx, PALM_GARLAND, t, 0);
    PALM.fronds.forEach(([x, y], i) => bauble(ctx, x, y + 8, 5.5, FROND_BAUBLES[i], t, i));
    star(ctx, PALM.top[0], PALM.top[1], 26, t);
    ctx.restore();
  }

  // Ce que chaque lieu a en plus, derrière les joueurs.
  const EXTRAS = {
    plage: (ctx, t) => sandman(ctx, 528, 520, t),
    oasis: (ctx, t) => {
      palm(ctx, t);
      hatOn(ctx, 325, 374, 30, 0.05, t);
    },
    plateau: (ctx, t) => banner(ctx, 440, 598, 400, 30, t),
    kafkuisine: (ctx, t) => buche(ctx, 440, 347, t),
    kafsetup: (ctx, t) => {
      hatOn(ctx, 56, 420, 66, -0.25, t);
      hatOn(ctx, 352, 30, 92, 0.12, t);
    },
    // Un bonnet sur la médaille dorée de la cabine, un sur le micro, un sur le portemanteau ; les
    // chaussettes pendues à la rambarde de la mezzanine, sous la fenêtre.
    studio: (ctx, t) => {
      hatOn(ctx, 911.5, 270, 44, -0.06, t);
      hatOn(ctx, 884, 393, 20, 0.15, t);
      hatOn(ctx, 205, 386, 26, 0.1, t);
      [[1064, "#e0262f"], [1092, "#2f8f43"], [1120, "#e0262f"]].forEach(([x, color], i) => stocking(ctx, x, 202, t, i * 1.3, color));
    },
    // Le Koffre : un bonnet sur la pièce K géante, et des chaussettes pendues à la balustrade.
    coffre: (ctx, t) => {
      hatOn(ctx, 697, 224, 92, -0.08, t);
      [[96, "#e0262f"], [150, "#2f8f43"], [204, "#e0262f"]].forEach(([x, color], i) => stocking(ctx, x, 150 + (x - 42) * 0.18, t, i * 1.3, color));
    },
    // Le Kafé (le reste est dans son dessin de Noël) : un bonnet sur Kafky, l'employé du mois.
    kafe: (ctx, t) => {
      hatOn(ctx, 318, 334, 28, -0.15, t);
    },
    // Le saloon (le reste est dans son dessin de Noël) : un bonnet sur l'élan.
    saloon: (ctx, t) => {
      hatOn(ctx, 74, 152, 24, -0.1, t);
    },
    // Le bureau du shérif : un bonnet sur le cerf, une chaussette aux barreaux de la cellule, une bûche sur le bureau.
    sherif: (ctx, t) => {
      hatOn(ctx, 218, 178, 26, -0.1, t);
      stocking(ctx, 512, 232, t, 0.6, "#e0262f");
      buche(ctx, 372, 436, t);
    },
    // Armadillo : une couronne sur la porte du docteur, un bonnet sur la cloche du poteau.
    armadillo: (ctx, t) => {
      wreath(ctx, 452, 362, 15, t);
      hatOn(ctx, 1077, 88, 22, 0.1, t);
    },
    // Le Sahara : un bonnet perdu, que la tempête fait rouler d'un bout à l'autre des dunes.
    sahara: (ctx, t) => {
      const k = (t % 26) / 13;
      if (k >= 1) return;
      const x = W + 60 - k * (W + 120);
      hatOn(ctx, x, 474 + Math.sin(x * 0.012) * 18 - Math.abs(Math.sin(t * 4.2)) * 34, 30, -t * 5, t);
    },
    // Le centre d'Armadillo : une couronne sur la porte du balcon, un bonnet sur le réverbère.
    armaville: (ctx, t) => {
      wreath(ctx, 648, 300, 20, t);
      hatOn(ctx, 942, 262, 26, 0.1, t);
    },
    // La gare d'Armadillo : une couronne autour de l'horloge, un bonnet sur le toit du château d'eau.
    armagare: (ctx, t) => {
      wreath(ctx, 622, 360, 24, t);
      hatOn(ctx, 1097, 88, 46, -0.1, t);
    },
    // Le Pied des pistes (le reste est dans son dessin de Noël) : un bonnet sur la cabine du perchman.
    pistes: (ctx, t) => {
      hatOn(ctx, 492, 282, 40, 0.08, t);
    },
    // La Station : une couronne sur la porte du chalet, un bonnet sur le réverbère.
    station: (ctx, t) => {
      wreath(ctx, 318, 512, 13, t);
      hatOn(ctx, 662, 397, 26, 0.1, t);
    },
    // Les Pistes : un bonnet sur le réverbère du poste de secours.
    piste: (ctx, t) => hatOn(ctx, 1243, 440, 24, 0.1, t),
    // Le Lac gelé : une couronne sur la porte de la cabane.
    lac: (ctx, t) => wreath(ctx, 915, 515, 12, t),
    // Le Sommet : un bonnet sur le cairn.
    sommet: (ctx, t) => hatOn(ctx, 363, 252, 22, -0.12, t),
  };

  // ---------- La neige ----------

  const snowfall = (ctx, t, options) => Deco.snowfall(ctx, t, options);
  const drawCover = (ctx, map, bare, t) => Deco.drawCover(ctx, map, bare, t);

  // ---------- Branchements (app.js) ----------

  // Derrière les joueurs : la neige au sol, les guirlandes, les petits plus, les sapins. Et ↓ devant un sapin.
  function back(ctx, t, now, id, map, crowd) {
    if (!on() || !map) return;
    const list = trees(map, id);
    const outside = outsideOf(id, map);
    // La neige posée sur le décor lui-même (herbe, trottoirs, toits, rebords, branches…), trouvée dans le
    // dessin de la carte ; et les glaçons au bout des corniches.
    if (outside?.cover || outside?.caps) Deco.drawCaps(ctx, map, outside.skip, t, outside.bare, outside.frost !== false, Boolean(outside.sheet));
    if (outside?.cover) Deco.drawCover(ctx, map, outside.bare, t, true);
    // Dans les applis, ce qui tombe derrière les vitres suit la météo (meteo.js).
    const windows = window.WorldMeteo?.active ? null : WINDOWS[id];
    if (windows) {
      const count = id === "oubliettes" ? 8 : id === "egouts" ? 14 : 26;
      for (const box of Array.isArray(windows[0][0]) ? windows : [windows]) snowfall(ctx, t, { box, count });
    }
    const indoor = Boolean(map.indoor);
    for (const garland of GARLANDS[id] || []) drawGarland(ctx, garland, t, indoor ? 0.6 : 0);
    EXTRAS[id]?.(ctx, t, now);
    for (const item of list) {
      if (item.kind === "pile") pile(ctx, item, now);
      else if (item.kind === "sad") sad(ctx, item, t, now);
      else if (item.kind === "cactus") cactus(ctx, item, t, now, indoor);
      else if (item.kind === "pot") potTree(ctx, item, t, now);
      else if (item.kind === "painted") {
        // Le grand sapin de la place, dehors : ses branches lâchent leur neige quand on ouvre un paquet.
        const { age } = reaction(item, now);
        if (outside && !outside.melt && age < 0.9) fallingSnow(ctx, item, age);
      }
      else sapin(ctx, item, t, now, Boolean(outside?.cover || outside?.snowy), indoor);
    }
    const me = crowd.find((person) => person.isMe);
    if (!me) return;
    const down = Boolean(me.body.k & KEY.down);
    const pressed = down && !downHeld;
    downHeld = down;
    const tree = facing(me);
    if (tree && pressed) open(me, tree, now);
  }

  // Une carte en 2,5D fait repasser ses cactus devant qui se tient derrière eux (back() les a posés plus tôt dans l'image).
  const cactuses = () => (on() ? placed.list.filter((item) => item.kind === "cactus") : []);
  const repaintCactus = (ctx, item, t, now) => cactus(ctx, item, t, now, false, true);

  // Dehors, après le voile du soir : la neige qui tombe, et le soir les guirlandes et les sapins s'allument.
  function light(ctx, t, now, map, sky) {
    if (!on() || !map || map.indoor) return;
    // Le lieu que back() vient de poser.
    const id = placed.map === map ? placed.id : null;
    const night = clamp((0.85 - sky.light) / 0.5, 0, 1);
    if (night > 0 && id) {
      for (const garland of GARLANDS[id] || []) lightGarland(ctx, garland, t, night);
      if (id === "oasis") {
        lightGarland(ctx, PALM_GARLAND, t, night);
        ctx.save();
        ctx.globalAlpha = night;
        star(ctx, PALM.top[0], PALM.top[1], 26, t);
        ctx.globalCompositeOperation = "lighter";
        Deco.starGlow(ctx, PALM.top[0], PALM.top[1], 26, t, night);
        ctx.restore();
      }
      for (const item of placed.list) {
        if (!item.kind) lightSapin(ctx, item, t, now, night);
        else if (item.kind === "cactus") lightCactus(ctx, item, t, now, night);
      }
    }
    const outside = id && outsideOf(id, map);
    if (outside && outside.snow !== false && !window.WorldMeteo?.active) snowfall(ctx, t, { melt: outside.melt, light: sky.light });
  }

  // Un lieu fermé qui fait sa propre nuit (le saloon) : ses guirlandes et son sapin s'allument par-dessus.
  function lightInside(ctx, t, now, map, night) {
    if (!on() || !map || placed.map !== map || night <= 0) return;
    for (const garland of GARLANDS[placed.id] || []) lightGarland(ctx, garland, t, night);
    for (const item of placed.list) {
      if (!item.kind) lightSapin(ctx, item, t, now, night);
      else if (item.kind === "pot") lightPot(ctx, item, t, now, night);
    }
  }

  // ---------- Les cadeaux sur les joueurs ----------

  // Un bonnet géant, le temps du cadeau : il pousse, puis rapetisse à la fin.
  const grow = (spell, now) => ease((now - spell.at) / 300) * Math.min(1, ease((spell.until - now) / 300));

  function person(ctx, who, x, y, now, spell) {
    const tools = Fete.tools;
    switch (spell.k) {
      case FROZEN: {
        // Gelé : bleu glacé, et il grelotte.
        const shiver = Math.sin(now / 22) * 1.1;
        const work = tools.layer(ctx, x + shiver, y);
        Art.drawCharacter(work.layer, who, x + shiver, y, now);
        tools.tint(work, "rgba(150, 215, 255, .55)");
        tools.stamp(ctx, work);
        return;
      }
      case BIG: {
        Art.drawCharacter(ctx, who, x, y, now);
        const bare = Object.create(who);
        bare.look = { ...(who.look || {}), h: 0 };
        bare.anim = {};
        const top = Art.topOf(bare);
        const size = 66 * grow(spell, now);
        if (size > 1) hatOn(ctx, x + (who.anim.turn || 0) * 2, y - top + 4, size, Math.sin(now / 600) * 0.05, now / 1000);
        return;
      }
      default:
        Art.drawCharacter(ctx, who, x, y, now);
    }
  }

  // Le pseudo monte au-dessus du bonnet géant.
  function labelY(who, y, now, spell) {
    return spell.k === BIG ? y - 30 * grow(spell, now) : y;
  }

  // Par-dessus le joueur : le chocolat qui saute dans la bouche, le charbon, le kebab, le petit nuage, la
  // guirlande, la boule de neige, les cristaux de glace.
  function over(ctx, who, x, y, now, spell) {
    if (!on()) return;
    const tools = Fete.tools;
    const top = labelY(who, y, now, spell || { k: -1 }) - Art.topOf(who);
    if (who.giftSay && !tools.words(ctx, who.giftSay.text, x, top - 56, (now - who.giftSay.at) / 1000, who.giftSay.tone)) who.giftSay = null;
    if (!spell || spell.k < FIRST) return;
    const t = now / 1000;
    const age = (now - spell.at) / 1000;
    const head = y - Art.topOf(who);
    const fly = (from, to, k, lift = 46) => ({ x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * lift });
    const from = spell.from || { x, y: head - 40 };
    switch (spell.k) {
      case CHOCO: {
        const k = clamp(age / 0.7, 0, 1);
        if (k >= 1) return;
        const p = fly(from, { x, y: y - Art.topOf(who) * 0.45 }, k);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(t * 9);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(t * 9)));
        Art.kafCoin(ctx, 0, 0, 8 * (1 - k * 0.4));
        ctx.restore();
        return;
      }
      case COAL: {
        const k = clamp(age / 0.6, 0, 1);
        const p = fly(from, { x, y: head - 8 }, k, 60);
        ctx.save();
        ctx.globalAlpha = clamp((1.8 - age) * 3, 0, 1);
        if (k >= 1) {
          // Le petit nuage de suie quand il retombe.
          const puff = age - 0.6;
          ctx.fillStyle = "rgba(40, 36, 48, .6)";
          for (let i = 0; i < 5; i += 1) {
            ctx.beginPath();
            ctx.arc(x + Math.cos(i * 1.3) * (6 + puff * 30), head - 8 + Math.sin(i * 1.9) * 4 - puff * 20, 4 + puff * 8, 0, TAU);
            ctx.fill();
          }
        }
        ctx.beginPath();
        const cx = k >= 1 ? x : p.x;
        const cy = k >= 1 ? head - 8 + Math.min(1, (age - 0.6) * 3) * 6 : p.y;
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * TAU;
          const r = 9 + ((i * 5) % 3);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8);
        }
        ctx.closePath();
        ctx.fillStyle = "#26222e";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
        return;
      }
      case KEBAB: {
        const k = clamp(age / 0.7, 0, 1);
        const p = fly(from, { x: x + 16, y: head + 18 }, k);
        ctx.save();
        ctx.globalAlpha = clamp((1.8 - age) * 3, 0, 1);
        ctx.translate(p.x, p.y);
        ctx.rotate(k < 1 ? t * 6 : Math.sin(t * 30) * 0.05);
        if (IMG.kebab) ctx.drawImage(IMG.kebab, -13, -13, 26, 26);
        // Le givre dessus.
        ctx.fillStyle = "rgba(190, 230, 255, .8)";
        for (let i = 0; i < 4; i += 1) ctx.fillRect(Math.cos(i * 2.1) * 8 - 1, Math.sin(i * 1.4) * 8 - 1, 2, 2);
        ctx.restore();
        return;
      }
      case FROZEN: {
        // Des cristaux qui scintillent autour.
        ctx.save();
        ctx.strokeStyle = "rgba(220, 245, 255, .95)";
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 5; i += 1) {
          const a = t * 0.9 + (i * TAU) / 5;
          const sx = x + Math.cos(a) * 24;
          const sy = y - Art.topOf(who) * (0.25 + 0.15 * i);
          const s = 2.5 + Math.max(0, Math.sin(t * 4 + i * 1.7)) * 2.5;
          ctx.beginPath();
          ctx.moveTo(sx - s, sy);
          ctx.lineTo(sx + s, sy);
          ctx.moveTo(sx, sy - s);
          ctx.lineTo(sx, sy + s);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
      case CLOUD: {
        const fade = clamp(Math.min(age * 3, (spell.until - now) / 400), 0, 1);
        const cy = head - 34 + Math.sin(t * 1.3) * 3;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < 6; i += 1) {
          const f = (t * 0.8 + i / 6) % 1;
          ctx.beginPath();
          ctx.arc(x - 14 + ((i * 11) % 28), cy + 8 + f * 30, 1.6, 0, TAU);
          ctx.globalAlpha = fade * (1 - f);
          ctx.fill();
        }
        ctx.globalAlpha = fade;
        ctx.beginPath();
        for (const [dx, dy, r] of [[-12, 2, 8], [-3, -4, 10], [9, -1, 8.5], [16, 3, 6], [2, 4, 8]]) {
          ctx.moveTo(x + dx + r, cy + dy);
          ctx.arc(x + dx, cy + dy, r, 0, TAU);
        }
        ctx.fillStyle = "#e6eefc";
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fill();
        ctx.restore();
        return;
      }
      case LIGHTS: {
        // Une guirlande enroulée autour du joueur, qui clignote.
        const fade = clamp(Math.min(age * 3, (spell.until - now) / 400), 0, 1);
        const body = Art.topOf(who);
        ctx.save();
        ctx.globalAlpha = fade;
        const points = [];
        for (let i = 0; i <= 18; i += 1) {
          const k = i / 18;
          points.push([x + Math.sin(k * TAU * 1.5 + 0.6) * 15, y - body * (0.12 + k * 0.62)]);
        }
        ctx.beginPath();
        points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#1d3a24";
        ctx.stroke();
        points.forEach(([px, py], i) => {
          if (i % 2) return;
          const glow = glowOf(i, t);
          bulb(ctx, px, py, BULBS[(i / 2) % BULBS.length], glow);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          halo(ctx, px, py + 3, BULBS[(i / 2) % BULBS.length], glow * 0.7 * fade, 9);
          ctx.restore();
        });
        ctx.restore();
        return;
      }
      case SNOWBALL: {
        const face = { x: x + (who.anim?.turn || 0) * 4, y: y - Art.topOf(who) * 0.62 };
        if (age < 0.4) {
          const p = fly(from, face, age / 0.4, 30);
          Deco.snowball(ctx, p.x, p.y, 6);
          return;
        }
        // La boule écrasée sur la figure, qui fond doucement.
        const melt = clamp((spell.until - now) / 1500, 0, 1);
        const pop = ease((age - 0.4) / 0.15);
        ctx.save();
        ctx.translate(face.x, face.y);
        ctx.scale(pop * (0.6 + 0.4 * melt), pop * (0.6 + 0.4 * melt));
        window.WorldVivant?.squashed(ctx, 0, 0, 14);
        // Une goutte qui coule.
        const drip = ((age * 0.7) % 1) * 12;
        ctx.beginPath();
        ctx.ellipse(4, 10 + drip, 1.6, 2.4, 0, 0, TAU);
        ctx.fillStyle = "rgba(190, 230, 255, .9)";
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Tout en haut : les petits mots des sapins, et la flèche ↓ quand j'en ai un devant moi.
  let helloAsked = false;
  function top(ctx, now, me) {
    if (!on()) return;
    // La carte de bienvenue aussi sans passer par l'accueil du serveur (hors ligne, connexion lente, Noël vu après
    // l'accueil) : dès que le jeu dessine Noël, une fois par page ; show() ne l'ouvre qu'une fois par édition.
    if (!helloAsked) { helloAsked = true; setTimeout(() => window.WorldNoelHello?.show(), 1500); }
    const tools = Fete.tools;
    for (const item of placed.list) {
      if (item.say && !tools.words(ctx, item.say.text, item.x, item.y - item.h * 1.05 - 30, (now - item.say.at) / 1000, item.say.tone)) item.say = null;
    }
    if (me && facing(me) && !me.spell) tools.chip(ctx, me.body.x, me.body.y - 92 + Math.sin(now / 160) * 4);
  }

  // Un mot dans le tchat en arrivant, une fois par page.
  function welcome() {
    if (!on() || greeted) return;
    greeted = true;
    window.WorldChat?.system(["C'est Noël dans le Kafmonde. Devant un sapin, ↓ : ouvre ton cadeau (un par jour et par sapin). Les gourmandises filent dans ton sac, les habits d'hiver dans Apparence → Hiver."], { icon: "🎄" });
    // La première connexion de l'hiver : la carte de bienvenue (noel-bienvenue.js), une fois l'écran de chargement parti.
    setTimeout(() => window.WorldNoelHello?.show(), 1200);
  }

  function build(given) {
    options = given || {};
  }

  // Les fenêtres d'un lieu fermé : une liste de contours.
  const windowsOf = (id) => (WINDOWS[id] ? (Array.isArray(WINDOWS[id][0][0]) ? WINDOWS[id] : [WINDOWS[id]]) : null);
  window.WorldNoel = { windows: windowsOf, GIFTS, build, on, snowOnHats, back, light, lightInside, cactuses, repaintCactus, person, labelY, over, top, cast, welcome, answer };
})();
