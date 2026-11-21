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
   joueur. ?fete=noel l'affiche hors saison. */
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
  const TREES = {
    // La grenouille de l'entrée se promène jusqu'à x 946 (↓ lui parle) : ↓ pour le sapin commence après.
    kafville: [{ x: 1005, y: 512, h: 150, reach: 28 }, { x: 702, y: 328, h: 58, decor: true }, { x: 84, y: 277, h: 52, decor: true }],
    // Sur la falaise, entre le belvédère et la fenêtre du phare (où ↓ toque).
    plage: [{ x: 1124, y: 392, h: 70, reach: 16 }, { x: 590, y: 277, h: 46, decor: true }],
    // Sous l'arche : la berge devant le palmier sert déjà (le panneau VŒUX, l'ampoule).
    oasis: [{ x: 1168, y: 510, h: 100, kind: "pile" }],
    foret: [{ x: 108, y: 512, h: 120 }, { x: 335, y: 255, h: 46, decor: true }],
    // Dans la rue, entre la vieille porte et les hublots de la laverie ; en haut, sur la corniche à droite
    // de la loge du Plateau et au bout du toit du Kafé.
    toits: [{ x: 314, y: 631, h: 118, reach: 28 }, { x: 338, y: 220, h: 44, decor: true, fixed: true }, { x: 1074, y: 358, h: 46, decor: true }],
    plateau: [{ x: 960, y: 577, h: 130 }, { x: 1100, y: 304, h: 48, decor: true }],
    vieilleboite: [{ x: 820, y: 640, h: 118 }],
    boite: [{ x: 880, y: 605, h: 125, reach: 44 }],   // le bar commence à x 930
    kafkanap: [{ x: 640, y: 622, h: 138 }],
    kafkuisine: [{ x: 520, y: 655, h: 100 }],
    kafsetup: [{ x: 1110, y: 585, h: 100 }],
    oubliettes: [{ x: 915, y: 568, h: 78, kind: "sad" }],
    // Salle du trône : au pied de l'estrade, à droite (la trappe sert jusqu'à x 763, la première armure à
    // partir de 886) ; un petit sur la galerie.
    trone: [{ x: 806, y: 568, h: 130, reach: 22 }, { x: 1033, y: 302, h: 48, decor: true }],
    // Studio : au pied de la cabine, à droite de l'échelle (le micro sert à partir de x 800).
    studio: [{ x: 773, y: 637, h: 118, reach: 20 }],
    // Le Koffre : tout le sol sert déjà (les sacs, la montagne de pièces, la balance…), sauf ce petit
    // passage entre le seau de pièces et le pied de la montagne.
    coffre: [{ x: 444, y: 548, h: 112, reach: 14 }],
    // Les Égouts : les passerelles ne sont pas pleines (↓ y fait descendre) : deux petits sapins de décor.
    egouts: [{ x: 70, y: 300, h: 56, decor: true }, { x: 1100, y: 300, h: 50, decor: true }],
    // Le Kafé : devant la scène, après le comptoir (↓ y sert jusqu'à x 922) et avant l'escalier.
    kafe: [{ x: 1010, y: 617, h: 124, reach: 28 }],
    // Le saloon : contre le fond, entre le comptoir et l'avis de recherche (en 2,5D, comme à Armadillo).
    saloon: [{ x: 901, y: 508, h: 112, reach: 22, open: true, fixed: true }],
    // Le bureau du shérif : entre la cellule et le banc, contre le mur (en 2,5D).
    sherif: [{ x: 979, y: 505, h: 118, reach: 20, open: true, fixed: true }],
    // Le Grand Erg : un cactus, entre la clé enterrée et la jarre.
    erg: [{ x: 392, y: 535, h: 104, reach: 24, kind: "cactus", open: true }],
    // En 2,5D, contre le fond : Armadillo (devant le porche, à droite des marches), la Gare (devant la
    // grille, entre le kiosque à journaux et les bagages), le Supermarché (au pied du rayon des chips).
    armadillo: [{ x: 720, y: 573, h: 118, reach: 26, kind: "cactus", open: true, fixed: true }],
    gare: [{ x: 885, y: 511, h: 104, reach: 26, open: true, fixed: true }],
    supermarche: [{ x: 300, y: 527, h: 104, reach: 26, open: true, fixed: true }],
    // Le Sahara : un cactus au creux des dunes, loin du panneau ensablé (↓ y sert de x 598 à 690), et un
    // petit sur la dune du fond.
    sahara: [{ x: 930, y: 483, h: 100, reach: 24, kind: "cactus" }, { x: 1004, y: 330, h: 44, decor: true, kind: "cactus" }],
    // Le centre d'Armadillo : un cactus au pied du porche, à droite des marches, où rien d'autre ne sert.
    armaville: [{ x: 842, y: 612, h: 112, reach: 26, kind: "cactus", open: true, fixed: true }],
    // La gare d'Armadillo : contre le soubassement du porche, à droite des tuyaux (↓ au bord du quai, c'est le train).
    armagare: [{ x: 378, y: 444, h: 92, reach: 24, kind: "cactus", open: true, fixed: true }],
    // La montagne : là où ↓ ne sert à rien d'autre. Le Pied des pistes : au pied de l'escalier du télésiège,
    // avant les planches ; la Station : entre les marches de la porte et la terrasse de droite ; les Pistes :
    // sur la route, entre le panneau du Lac gelé et les sapins ; le Lac gelé : sur la berge, entre les
    // rochers et le banc ; le Sommet : au bord du sentier, en contrebas de la pointe.
    pistes: [{ x: 430, y: 618, h: 104, reach: 20 }],
    station: [{ x: 396, y: 646, h: 96, reach: 12 }],
    piste: [{ x: 175, y: 652, h: 100, reach: 22 }],
    lac: [{ x: 1160, y: 618, h: 104, reach: 22 }],
    sommet: [{ x: 760, y: 470, h: 72, reach: 22, open: true, fixed: true }],
    // Le Chalet (en 2,5D) : dans le coin entre le bout du comptoir et la fenêtre du bas, contre le mur sous la
    // mezzanine (la lanterne du mur, au-dessus, se sert avec ↑).
    chalet: [{ x: 684, y: 509, h: 86, reach: 22, open: true, fixed: true }],
  };

  // Guirlandes lumineuses : des points d'accroche, la corde pend un peu entre deux. sad : la moitié
  // des ampoules ont grillé (les Oubliettes).
  const GARLANDS = {
    kafville: [{ at: [[18, 292], [120, 294], [232, 294], [338, 290]] }, { at: [[1064, 422], [1136, 426], [1208, 422]] }, { at: [[1046, 210], [1146, 214], [1246, 210]] }],
    plage: [{ at: [[1120, 198], [1190, 202], [1256, 198]] }],
    oasis: [{ at: [[1006, 378], [1100, 384], [1196, 378]] }],
    foret: [{ at: [[124, 178], [226, 176], [326, 176]] }, { at: [[258, 344], [332, 338], [404, 346]] }],
    toits: [{ at: [[343, 440], [450, 446], [556, 440]] }, { at: [[624, 392], [720, 396], [819, 392]] }, { at: [[842, 385], [965, 389], [1087, 385]] }],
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
    studio: [{ at: [[0, 30], [120, 40], [240, 32], [360, 42], [480, 34], [600, 42]] }, { at: [[645, 262], [760, 270], [878, 262]] }, { at: [[945, 262], [1060, 270], [1170, 262], [1280, 268]] }],
    // Le Koffre : le long de la balustrade du balcon aux sacs.
    coffre: [{ at: [[42, 138], [185, 164], [330, 186]] }],
    // Les Égouts : sur le gros tuyau vert, de collier en collier.
    egouts: [{ at: [[192, 332], [350, 336], [505, 330], [645, 334], [830, 330], [960, 334], [1040, 330]] }],
    // Le Kafé : sous le bord de la mezzanine.
    kafe: [{ at: [[836, 262], [990, 268], [1150, 262]] }],
    // Le saloon : le long de la balustrade, et sous le comptoir.
    saloon: [{ at: [[160, 240], [400, 248], [640, 240], [880, 248], [1120, 240]] }, { at: [[420, 438], [640, 444], [890, 438]] }],
    // Le bureau du shérif : sur le dessus de la cellule.
    sherif: [{ at: [[346, 186], [500, 194], [660, 186], [810, 194], [952, 186]] }],
    // Le Grand Erg : sur les deux branches de l'arbre mort, et sur la traverse du puits.
    erg: [{ at: [[968, 398], [1030, 404], [1088, 410]] }, { at: [[1120, 396], [1170, 392], [1214, 394]] }, { at: [[680, 416], [732, 420], [784, 416]] }],
    // Armadillo : sous l'auvent du porche, de poteau en poteau, et le long du fil télégraphique.
    armadillo: [{ at: [[188, 268], [408, 286], [578, 298], [742, 310]] }, { at: [[492, 150], [745, 118], [1000, 78]] }],
    // La Gare : la rambarde de la passerelle, et sous le store du kiosque.
    gare: [{ at: [[768, 268], [838, 272], [905, 268], [972, 272], [1038, 268]] }, { at: [[128, 414], [214, 418], [300, 414]] }],
    // Le Supermarché : sous le store du frigo des boissons.
    supermarche: [{ at: [[4, 150], [120, 172], [244, 196]] }],
    armaville: [{ at: [[212, 386], [420, 384], [620, 384], [812, 386]] }, { at: [[468, 178], [640, 186], [810, 198]] }],
    // La gare d'Armadillo : sous l'auvent du porche, et sur la passerelle du château d'eau.
    armagare: [{ at: [[190, 318], [320, 322], [450, 322], [575, 322], [700, 318]] }, { at: [[980, 236], [1100, 240], [1230, 236]] }],
    // Le Pied des pistes : le long du toit de la boutique, sous l'abri, et sur la rambarde du quai du télésiège.
    pistes: [{ at: [[548, 404], [650, 335], [750, 272], [850, 338], [958, 410]] }, { at: [[985, 480], [1080, 486], [1180, 480]] }, { at: [[90, 388], [300, 392], [540, 388]] }],
    // La Station : sous le bord du grand toit, et le long de la rambarde du balcon.
    station: [{ at: [[40, 335], [180, 262], [330, 190], [480, 262], [625, 340]] }, { at: [[30, 388], [170, 394], [310, 388], [450, 394], [590, 388]] }],
    // Les Pistes : le toit du poste de secours, et le balcon du chalet du haut.
    piste: [{ at: [[1032, 505], [1125, 468], [1215, 505]] }, { at: [[50, 195], [120, 200], [190, 195]] }],
    // Le Lac gelé : la barrière du ponton, et le bord du toit de la cabane.
    lac: [{ at: [[640, 532], [700, 536], [760, 532], [820, 536], [880, 532]] }, { at: [[852, 488], [965, 432], [1084, 490]] }],
    // Le Sommet : le dossier du banc.
    sommet: [{ at: [[392, 252], [430, 256], [468, 252]] }],
    // Le Télésiège : les bras des deux pylônes.
    telesiege: [{ at: [[178, 74], [255, 82], [330, 74]] }, { at: [[772, 370], [842, 378], [912, 370]] }],
    // Le Chalet : sous le bord de la mezzanine (pas sur la rambarde : elle repasse devant), et en haut du mur du
    // coin bouffe.
    chalet: [{ at: [[604, 343], [750, 346], [896, 346], [1040, 346], [1180, 343]] }, { at: [[180, 154], [345, 158], [512, 154]] }],
  };

  // Dehors : la neige qui tombe (melt : les flocons fondent entre ces deux hauteurs) et la neige tenue au
  // sol (cover ; bare : de x à x, pas de neige, comme sur un escalier tracé en pente). snowy : la montagne est
  // déjà sous la neige, les sapins aussi ; snow: false : le lieu fait déjà tomber sa propre neige.
  const OUTSIDE = {
    kafville: { cover: true },
    foret: { cover: true },
    toits: { cover: true, bare: [[1125, 1225]] },   // l'escalier qui monte au talus de la Forêt
    plage: {},
    oasis: { melt: [130, 290] },
    erg: { melt: [150, 330] },
    armadillo: { melt: [170, 380] },
    gare: {},
    sahara: { melt: [140, 300] },
    armaville: { melt: [170, 380] },
    armagare: { melt: [170, 380] },
    pistes: { snowy: true },
    sommet: { snowy: true },
    station: { snowy: true, snow: false },
    piste: { snowy: true, snow: false },
    lac: { snowy: true, snow: false },
    telesiege: { snow: false },
  };
  // Un lieu dehors qui n'est encore dans aucune liste (une carte toute neuve) : au moins la neige qui tombe.
  const known = (id) => [TREES, GARLANDS, OUTSIDE, WINDOWS].some((table) => id in table);
  const outsideOf = (id, map) => (map.indoor ? null : OUTSIDE[id] || (id && !known(id) ? {} : null));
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
    { text: "Un Kafpoint en chocolat !", weight: 4, ms: 1600, sound: "unwrap", tone: "gift" },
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

  // Les chocolats gagnés, gardés dans ce navigateur, pour la saison (de décembre à janvier).
  function chocolates(add = 0) {
    const date = new Date();
    const key = `kafmonde-chocolats-${date.getFullYear() - (date.getMonth() === 0 ? 1 : 0)}`;
    try {
      const count = (Number(localStorage.getItem(key)) || 0) + add;
      if (add) localStorage.setItem(key, String(count));
      return count;
    } catch {
      return add;
    }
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

  function cast(person, k, now, tree = null) {
    const gift = GIFTS[k - FIRST];
    if (!person || !gift) return;
    person.spell = { k, at: now, until: now + gift.ms };
    // Ouvrir un paquet, c'est être réveillé.
    if (person.anim) person.anim.still = 0;
    const item = tree || nearestTree(person.body);
    let text = gift.text;
    if (k === CHOCO && person.isMe) text = `Un Kafpoint en chocolat ! (${chocolates(1)})`;
    if (item) {
      person.spell.from = { x: item.x, y: item.y - Math.min(item.h * 0.12, 14) };
      item.react = { k, at: now };
      item.say = { text, at: now, tone: gift.tone };
    } else person.giftSay = { text, at: now, tone: gift.tone };
    const me = options.me?.();
    const vol = person.isMe || !me ? 1 : Math.max(0, 1 - Math.hypot(person.body.x - me.body.x, person.body.y - me.body.y) / HEAR) * 0.7;
    if (vol > 0 && on()) window.WorldSound?.play(gift.sound, { x: person.body.x, vol });
  }

  function open(me, tree, now) {
    if (now - lastOpen < GAP) {
      tree.say = { text: "Patience…", at: now, tone: "wait" };
      tree.react = { k: -1, at: now };
      return;
    }
    lastOpen = now;
    const k = draw();
    // ms : sa durée, pour que le lieu le montre à ceux qui arrivent (et au lieu suivant si l'on part).
    options.send?.({ t: "sort", k, ms: GIFTS[k - FIRST].ms });
    cast(me, k, now, tree);
  }

  // ---------- Petits dessins ----------

  // Couleurs des ampoules (rouge, or, bleu, rose, vert), en [r, g, b].
  const BULBS = [[255, 77, 94], [255, 211, 46], [79, 195, 255], [255, 122, 217], [125, 255, 122]];
  const rgb = ([r, g, b], a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;

  // Comment brillent les guirlandes : la même chose chez tout le monde (heure commune), un jeu de lumière
  // différent toutes les 8 s (scintillement, chenillard, tout allumé qui respire).
  function glowOf(i, t, sad = false) {
    if (sad) return i % 2 ? 0 : 0.35 + 0.65 * (Math.sin(t * 9 + i) > -0.6 ? 1 : 0.2);
    const mode = Math.floor(t / 8) % 3;
    if (mode === 0) return 0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.1);
    if (mode === 1) return (i + Math.floor(t * 5)) % 3 === 0 ? 1 : 0.18;
    return 0.75 + 0.25 * Math.sin(t * 1.6);
  }

  // Une ampoule, la douille en haut ; glow : de 0 (éteinte) à 1.
  function bulb(ctx, x, y, color, glow, size = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 2.5, 3.4, 0, 0, TAU);
    ctx.fillStyle = "#2a2340";
    ctx.fill();
    ctx.globalAlpha = 0.35 + 0.65 * glow;
    ctx.fillStyle = rgb(color);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (glow > 0.55) {
      ctx.beginPath();
      ctx.arc(-0.8, 2.2, 0.9, 0, TAU);
      ctx.fillStyle = "rgba(255, 255, 255, .85)";
      ctx.fill();
    }
    ctx.fillStyle = "#1f4a2a";
    ctx.fillRect(-1.4, -0.6, 2.8, 1.8);
    ctx.restore();
  }

  // La lueur d'une ampoule allumée (par-dessus le voile du soir, ou dedans).
  function halo(ctx, x, y, color, strength, radius = 11) {
    if (strength < 0.03) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, rgb(color, 0.55 * strength));
    g.addColorStop(0.35, rgb(color, 0.22 * strength));
    g.addColorStop(1, rgb(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Une guirlande : la corde, et ses ampoules (une tous les 17 px), calculées une fois.
  const strands = new WeakMap();
  function strand(garland) {
    if (strands.has(garland)) return strands.get(garland);
    const wire = [];
    const bulbs = [];
    const points = garland.at;
    for (let i = 1; i < points.length; i += 1) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const sag = Math.max(8, Math.hypot(x1 - x0, y1 - y0) * 0.1);
      const steps = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6));
      for (let s = i === 1 ? 0 : 1; s <= steps; s += 1) {
        const k = s / steps;
        wire.push([lerp(x0, x1, k), lerp(y0, y1, k) + Math.sin(k * Math.PI) * sag]);
      }
    }
    let run = 8;
    for (let i = 1; i < wire.length; i += 1) {
      run += Math.hypot(wire[i][0] - wire[i - 1][0], wire[i][1] - wire[i - 1][1]);
      if (run >= 17) {
        run = 0;
        bulbs.push({ x: wire[i][0], y: wire[i][1], color: BULBS[bulbs.length % BULBS.length], i: bulbs.length });
      }
    }
    const made = { wire, bulbs };
    strands.set(garland, made);
    return made;
  }

  function drawGarland(ctx, garland, t, lit) {
    const { wire, bulbs } = strand(garland);
    ctx.save();
    ctx.beginPath();
    wire.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#1d3a24";
    ctx.stroke();
    for (const b of bulbs) bulb(ctx, b.x, b.y, b.color, glowOf(b.i, t, garland.sad));
    if (lit > 0) {
      ctx.globalCompositeOperation = "lighter";
      for (const b of bulbs) halo(ctx, b.x, b.y + 3, b.color, glowOf(b.i, t, garland.sad) * lit);
    }
    ctx.restore();
  }

  // Les ampoules seules, rallumées par-dessus le voile du soir.
  function lightGarland(ctx, garland, t, night) {
    const { bulbs } = strand(garland);
    ctx.save();
    ctx.globalAlpha = night;
    for (const b of bulbs) {
      const glow = glowOf(b.i, t, garland.sad);
      if (glow > 0.2) bulb(ctx, b.x, b.y, b.color, glow);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    for (const b of bulbs) halo(ctx, b.x, b.y + 3, b.color, glowOf(b.i, t, garland.sad) * night, 13);
    ctx.restore();
  }

  // L'étoile du sapin : une étoile dorée, et au milieu la star, Kafkalino à lunettes (l'emote kafkalStar).
  function star(ctx, x, y, size, t, spin = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.4) * 0.08 + spin);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 ? size * 0.3 : size * 0.6;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(-size * 0.1, -size * 0.15, 1, 0, 0, size * 0.6);
    g.addColorStop(0, "#fff3a0");
    g.addColorStop(1, "#f2b318");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1.2, size * 0.07);
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (IMG.star) {
      const r = size * 0.27;
      ctx.beginPath();
      ctx.arc(0, size * 0.02, r, 0, TAU);
      ctx.save();
      ctx.clip();
      ctx.drawImage(IMG.star, -r * 1.25, size * 0.02 - r * 1.2, r * 2.5, r * 2.5);
      ctx.restore();
      ctx.lineWidth = Math.max(1, size * 0.05);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Une boule : un Kafpoint, ou une emote du vote du jour (Keur Keur, Ouin Ouin) dans un cercle.
  function bauble(ctx, x, y, r, kind, t, seed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.7 + seed) * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, -r - 3);
    ctx.lineTo(0, -r);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ffd32e";
    ctx.stroke();
    const image = kind === "keur" ? IMG.keur : kind === "ouin" ? IMG.ouin : null;
    if (kind === "coin") Art.kafCoin(ctx, 0, 0, r);
    else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fillStyle = kind === "keur" ? "#ff6fa8" : "#6fb7ff";
      ctx.fill();
      if (image) {
        ctx.save();
        ctx.clip();
        ctx.drawImage(image, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
        ctx.restore();
      }
      ctx.lineWidth = Math.max(1, r * 0.2);
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Un paquet, posé sur (x, y) ; lid : de combien son couvercle se soulève.
  function present(ctx, x, y, w, h, box, ribbon, lid = 0) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    Art.roundRect(ctx, x - w / 2, y - h, w, h, 1.5);
    ctx.fillStyle = box;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ribbon;
    ctx.fillRect(x - w * 0.09, y - h, w * 0.18, h);
    ctx.strokeRect(x - w * 0.09, y - h, w * 0.18, h);
    const top = y - h - lid;
    Art.roundRect(ctx, x - w / 2 - 1.5, top - h * 0.24, w + 3, h * 0.26, 1.5);
    ctx.fillStyle = box;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ribbon;
    ctx.fillRect(x - w * 0.09, top - h * 0.24, w * 0.18, h * 0.26);
    ctx.strokeRect(x - w * 0.09, top - h * 0.24, w * 0.18, h * 0.26);
    // Le nœud.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * w * 0.14, top - h * 0.32, w * 0.15, h * 0.12, side * 0.5, 0, TAU);
      ctx.fillStyle = ribbon;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Le Kafsapin ----------
  // Dessiné sur 100 unités de haut, le pied en (0, 0) : le tronc, trois étages de branches, la guirlande,
  // les boules, l'étoile Kafky en haut et les paquets au pied.
  const TIERS = [[-10, -50, 37], [-31, -71, 29], [-52, -90, 20]];   // [bas, pointe, demi-largeur]
  const SWAGS = [[-29, -28, 29, -15, 5], [-22, -50, 22, -37, 4], [-14, -70, 14, -60, 3]];   // la guirlande, étage par étage
  const TREE_BULBS = SWAGS.flatMap(([x0, y0, x1, y1, n], tier) => Array.from({ length: n }, (_, i) => {
    const k = (i + 0.5) / n;
    return { x: lerp(x0, x1, k), y: lerp(y0, y1, k) + Math.sin(k * Math.PI) * 5, tier };
  })).map((b, i) => ({ ...b, color: BULBS[i % BULBS.length], i }));
  const BAUBLES = [[-17, -19, "coin"], [15, -25, "keur"], [-5, -39, "ouin"], [17, -45, "coin"], [-12, -59, "keur"], [7, -77, "coin"]];
  const PRESENTS = [[-25, 18, 13, "#ff4fa8", "#ffd32e"], [21, 15, 16, "#7a55b8", "#f7f4ef"], [-2, 12, 9, "#ffd32e", "#ff4fa8"]];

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

  // Le repère du sapin : son pied, sa taille, et son tremblement.
  function frame(ctx, item, shake) {
    const u = item.h / 100;
    ctx.translate(item.x, item.y);
    ctx.rotate(shake.turn);
    ctx.scale(u, u);
    return u;
  }

  function tiers(ctx, snowy, line) {
    for (const [b, top, hw] of TIERS) {
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.quadraticCurveTo(hw * 0.35, top + (b - top) * 0.45, hw, b);
      const n = 4;
      for (let i = 1; i <= n; i += 1) {
        const x0 = hw - (2 * hw * (i - 1)) / n;
        const x1 = hw - (2 * hw * i) / n;
        ctx.quadraticCurveTo((x0 + x1) / 2, b + 6, x1, b);
      }
      ctx.quadraticCurveTo(-hw * 0.35, top + (b - top) * 0.45, 0, top);
      ctx.closePath();
      const g = ctx.createLinearGradient(-hw, 0, hw, 0);
      g.addColorStop(0, "#5cc95e");
      g.addColorStop(0.5, "#2f9a47");
      g.addColorStop(1, "#1d6b35");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = line;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Quelques aiguilles plus claires.
      ctx.beginPath();
      ctx.moveTo(-hw * 0.5, b - 4);
      ctx.lineTo(-hw * 0.3, b - 9);
      ctx.moveTo(-hw * 0.1, top + (b - top) * 0.5);
      ctx.lineTo(hw * 0.05, top + (b - top) * 0.4);
      ctx.lineWidth = line * 0.6;
      ctx.strokeStyle = "rgba(200, 255, 170, .35)";
      ctx.stroke();
      if (!snowy) continue;
      // La neige posée sur la pointe de l'étage et au bout des branches.
      const side = (s) => ({ x: 2 * (1 - s) * s * hw * 0.35 + s * s * hw, y: (1 - s) ** 2 * top + 2 * (1 - s) * s * (top + (b - top) * 0.45) + s * s * b });
      const r = side(0.42);
      ctx.beginPath();
      ctx.moveTo(-r.x, r.y);
      ctx.quadraticCurveTo(-r.x * 0.35, top - 2.5, 0, top - 2.5);
      ctx.quadraticCurveTo(r.x * 0.35, top - 2.5, r.x, r.y);
      ctx.quadraticCurveTo(r.x * 0.55, r.y + 4, r.x * 0.2, r.y + 1);
      ctx.quadraticCurveTo(-r.x * 0.05, r.y + 6, -r.x * 0.35, r.y + 1.5);
      ctx.quadraticCurveTo(-r.x * 0.7, r.y + 4, -r.x, r.y);
      ctx.closePath();
      ctx.fillStyle = "#f6f9ff";
      ctx.fill();
      ctx.lineWidth = line * 0.7;
      ctx.strokeStyle = INK;
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * (hw - 3), b - 1.5, 4.5, 2.4, s * 0.4, 0, TAU);
        ctx.fillStyle = "#f6f9ff";
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function sapin(ctx, item, t, now, snowy, indoor) {
    const shake = reaction(item, now);
    ctx.save();
    const u = frame(ctx, item, shake);
    // Le trait garde à peu près la même épaisseur à l'écran, petit ou grand sapin.
    const line = clamp(2.6 * Math.sqrt(u), 1.6, 3.2) / u;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // L'ombre, le tronc.
    ctx.beginPath();
    ctx.ellipse(0, 1, 34, 4.5, 0, 0, TAU);
    ctx.fillStyle = "rgba(10, 6, 24, .22)";
    ctx.fill();
    Art.roundRect(ctx, -6, -13, 12, 14, 2);
    ctx.fillStyle = "#7a4a26";
    ctx.fill();
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.stroke();
    tiers(ctx, snowy, line);
    // La guirlande : le fil, puis les ampoules.
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of SWAGS) {
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 10, x1, y1);
    }
    ctx.lineWidth = Math.max(0.8, line * 0.45);
    ctx.strokeStyle = "#1d3a24";
    ctx.stroke();
    for (const b of TREE_BULBS) bulb(ctx, b.x, b.y, b.color, glowOf(b.i, t), 1.15);
    BAUBLES.forEach(([x, y, kind], i) => bauble(ctx, x, y, 5.4, kind, t, item.seed + i));
    star(ctx, 0, -95, 24, t, shake.spin);
    PRESENTS.forEach(([x, w, h, box, ribbon], i) => present(ctx, x, 0, w, h, box, ribbon, i === 0 ? shake.lid : 0));
    // Dedans, les ampoules brillent toujours.
    if (indoor) {
      ctx.globalCompositeOperation = "lighter";
      for (const b of TREE_BULBS) halo(ctx, b.x, b.y + 3, b.color, glowOf(b.i, t) * 0.8, 12);
      starGlow(ctx, t, 0.6);
    }
    ctx.restore();
    if (snowy && shake.age < 0.9) fallingSnow(ctx, item, shake.age);
  }

  function starGlow(ctx, t, strength) {
    const g = ctx.createRadialGradient(0, -95, 2, 0, -95, 30);
    g.addColorStop(0, `rgba(255, 220, 90, ${0.55 * strength * (0.85 + Math.sin(t * 3) * 0.15)})`);
    g.addColorStop(1, "rgba(255, 200, 60, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(-30, -125, 60, 60);
  }

  // La neige qui tombe des branches quand le sapin tremble.
  function fallingSnow(ctx, item, age) {
    const u = item.h / 100;
    ctx.save();
    ctx.globalAlpha = clamp(1 - age / 0.9, 0, 1);
    ctx.fillStyle = "#f6f9ff";
    for (let i = 0; i < 9; i += 1) {
      const [b, , hw] = TIERS[i % 3];
      const x = item.x + (((i * 37) % 21) / 10 - 1) * hw * u;
      const y = item.y + b * u + 300 * age * age * u + i;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + (i % 3) * 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Le soir dehors, par-dessus le voile : les ampoules du sapin et son étoile.
  function lightSapin(ctx, item, t, now, night) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    ctx.globalAlpha = night;
    for (const b of TREE_BULBS) {
      const glow = glowOf(b.i, t);
      if (glow > 0.2) bulb(ctx, b.x, b.y, b.color, glow, 1.15);
    }
    star(ctx, 0, -95, 24, t, shake.spin);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    for (const b of TREE_BULBS) halo(ctx, b.x, b.y + 3, b.color, glowOf(b.i, t) * night, 13);
    starGlow(ctx, t, night);
    ctx.restore();
  }

  // Le sapin du désert : un grand cactus à deux bras, une guirlande qui fait des zigzags, des boules aux
  // bras, l'étoile Kafky en haut et les paquets au pied. Même repère que le sapin (100 de haut).
  const CACTUS_BULBS = [[-9, -14], [9, -24], [-9, -34], [9, -46], [-9, -58], [9, -70], [-7, -81], [-33, -54], [-33, -64], [29, -64], [29, -74]]
    .map(([x, y], i) => ({ x, y, color: BULBS[i % BULBS.length], i }));
  const CACTUS_BAUBLES = [[-26, -33, "keur"], [21, -47, "coin"], [0, -40, "ouin"]];
  function cactusShape(ctx) {
    ctx.beginPath();
    // Le tronc, arrondi en haut.
    ctx.moveTo(-12, 0);
    ctx.lineTo(-12, -40);
    // Le bras gauche : il part du tronc, coude, et monte.
    ctx.lineTo(-27, -40);
    ctx.quadraticCurveTo(-41, -40, -41, -54);
    ctx.lineTo(-41, -66);
    ctx.arc(-33, -66, 8, Math.PI, 0);
    ctx.lineTo(-25, -54);
    ctx.quadraticCurveTo(-25, -50, -21, -50);
    ctx.lineTo(-12, -50);
    ctx.lineTo(-12, -84);
    ctx.arc(0, -84, 12, Math.PI, 0);
    // Le bras droit, plus haut.
    ctx.lineTo(12, -62);
    ctx.lineTo(18, -62);
    ctx.quadraticCurveTo(21, -62, 21, -66);
    ctx.lineTo(21, -76);
    ctx.arc(29, -76, 8, Math.PI, 0);
    ctx.lineTo(37, -64);
    ctx.quadraticCurveTo(37, -52, 25, -52);
    ctx.lineTo(12, -52);
    ctx.lineTo(12, 0);
    ctx.closePath();
  }
  function cactus(ctx, item, t, now, indoor, again) {
    const shake = reaction(item, now);
    ctx.save();
    const u = frame(ctx, item, shake);
    const line = clamp(2.6 * Math.sqrt(u), 1.6, 3.2) / u;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // L'ombre et le petit tas de sable (déjà au sol quand le cactus repasse devant quelqu'un : again).
    if (!again) {
      ctx.beginPath();
      ctx.ellipse(0, 1, 34, 4.5, 0, 0, TAU);
      ctx.fillStyle = "rgba(10, 6, 24, .22)";
      ctx.fill();
    }
    cactusShape(ctx);
    const g = ctx.createLinearGradient(-41, 0, 37, 0);
    g.addColorStop(0, "#3f9e4c");
    g.addColorStop(0.5, "#5fc266");
    g.addColorStop(1, "#2f7f3d");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Les côtes et les épines.
    ctx.save();
    cactusShape(ctx);
    ctx.clip();
    ctx.beginPath();
    for (const x of [-5, 5]) {
      ctx.moveTo(x, -2);
      ctx.lineTo(x, -88);
    }
    ctx.moveTo(-33, -44);
    ctx.lineTo(-33, -70);
    ctx.moveTo(29, -56);
    ctx.lineTo(29, -80);
    ctx.lineWidth = Math.max(0.8, line * 0.5);
    ctx.strokeStyle = "rgba(20, 70, 30, .55)";
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const y = -8 - i * 9;
      ctx.moveTo(-12, y);
      ctx.lineTo(-15.5, y - 1.5);
      ctx.moveTo(12, y - 4);
      ctx.lineTo(15.5, y - 5.5);
    }
    ctx.lineWidth = Math.max(0.6, line * 0.35);
    ctx.strokeStyle = "#f4ead0";
    ctx.stroke();
    // La guirlande en zigzag sur le tronc, puis un bout sur chaque bras.
    ctx.beginPath();
    CACTUS_BULBS.slice(0, 7).forEach((b, i) => (i ? ctx.lineTo(b.x, b.y - 2) : ctx.moveTo(b.x, b.y - 2)));
    ctx.moveTo(-33, -50);
    ctx.lineTo(-33, -68);
    ctx.moveTo(29, -60);
    ctx.lineTo(29, -78);
    ctx.lineWidth = Math.max(0.8, line * 0.45);
    ctx.strokeStyle = "#1d3a24";
    ctx.stroke();
    for (const b of CACTUS_BULBS) bulb(ctx, b.x, b.y, b.color, glowOf(b.i, t), 1.1);
    CACTUS_BAUBLES.forEach(([x, y, kind], i) => bauble(ctx, x, y, 5.2, kind, t, item.seed + i));
    star(ctx, 0, -101, 22, t, shake.spin);
    PRESENTS.forEach(([x, w, h, box, ribbon], i) => present(ctx, x, 0, w, h, box, ribbon, i === 0 ? shake.lid : 0));
    if (indoor) {
      ctx.globalCompositeOperation = "lighter";
      for (const b of CACTUS_BULBS) halo(ctx, b.x, b.y + 3, b.color, glowOf(b.i, t) * 0.8, 12);
    }
    ctx.restore();
  }
  function lightCactus(ctx, item, t, now, night) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    ctx.globalAlpha = night;
    for (const b of CACTUS_BULBS) {
      const glow = glowOf(b.i, t);
      if (glow > 0.2) bulb(ctx, b.x, b.y, b.color, glow, 1.1);
    }
    star(ctx, 0, -101, 22, t, shake.spin);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    for (const b of CACTUS_BULBS) halo(ctx, b.x, b.y + 3, b.color, glowOf(b.i, t) * night, 13);
    ctx.translate(0, -6);
    starGlow(ctx, t, night);
    ctx.restore();
  }

  // Les paquets seuls (au pied du palmier de l'Oasis), un peu plus gros.
  function pile(ctx, item, now) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    ctx.beginPath();
    ctx.ellipse(0, 1, 36, 4.5, 0, 0, TAU);
    ctx.fillStyle = "rgba(10, 6, 24, .22)";
    ctx.fill();
    present(ctx, -14, 0, 24, 19, "#ff4fa8", "#ffd32e", shake.lid);
    present(ctx, 14, 0, 20, 24, "#7a55b8", "#f7f4ef");
    present(ctx, 0, -19, 15, 12, "#ffd32e", "#ff4fa8");
    present(ctx, 30, 0, 12, 10, "#4fc3ff", "#ff4fa8");
    ctx.restore();
  }

  // Le petit sapin triste des Oubliettes : un bâton, quelques branches qui tombent, une seule boule qui
  // le fait plier, et un paquet quand même.
  function sad(ctx, item, t, now) {
    const shake = reaction(item, now);
    ctx.save();
    frame(ctx, item, shake);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 3, 0, 0, TAU);
    ctx.fillStyle = "rgba(10, 6, 24, .25)";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-2, -45, 3, -82);
    ctx.quadraticCurveTo(9, -92, 16, -88);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = "#7a4a26";
    ctx.stroke();
    for (const [y, span] of [[-18, 26], [-36, 22], [-54, 17], [-70, 12]]) {
      for (const side of [-1, 1]) {
        const droop = 9 + Math.sin(t * 0.8 + y) * 0.6;
        ctx.beginPath();
        ctx.moveTo(side * 1.5, y);
        ctx.quadraticCurveTo(side * span * 0.6, y - 3, side * span, y + droop);
        ctx.lineWidth = 5.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = "#4fb85a";
        ctx.stroke();
        // Les aiguilles qui restent.
        ctx.beginPath();
        for (let k = 0.3; k < 1; k += 0.22) {
          const nx = side * span * k;
          const ny = y + droop * k * k - 2;
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx + side * 2, ny + 4);
        }
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#2f7a3a";
        ctx.stroke();
      }
    }
    // La boule, au bout de la pointe qui plie.
    ctx.beginPath();
    ctx.moveTo(16, -88);
    ctx.lineTo(16, -82);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ffd32e";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, -77, 5, 0, TAU);
    ctx.fillStyle = "#e0262f";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14.5, -78.5, 1.4, 0, TAU);
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fill();
    present(ctx, -14, 0, 12, 9, "#7a55b8", "#ffd32e", shake.lid * 0.6);
    ctx.restore();
  }

  // ---------- Les petits plus de chaque lieu ----------

  // Plage : un bonhomme de sable, lunettes noires comme le soleil, bonnet, bras en bois flotté.
  function sandman(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 1, 22, 4, 0, 0, TAU);
    ctx.fillStyle = "rgba(90, 60, 20, .25)";
    ctx.fill();
    // Les bras, derrière.
    ctx.beginPath();
    ctx.moveTo(-10, -36);
    ctx.lineTo(-27, -46);
    ctx.lineTo(-31, -52);
    ctx.moveTo(-27, -46);
    ctx.lineTo(-33, -45);
    ctx.moveTo(10, -36);
    ctx.lineTo(25, -44 + Math.sin(t * 2) * 2);
    ctx.lineTo(31, -42 + Math.sin(t * 2) * 2);
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#9b6b3c";
    ctx.stroke();
    for (const [cy, r] of [[-15, 16], [-38, 12], [-57, 9.5]]) {
      ctx.beginPath();
      ctx.arc(0, cy, r, 0, TAU);
      const g = ctx.createRadialGradient(-r * 0.35, cy - r * 0.4, r * 0.1, 0, cy, r);
      g.addColorStop(0, "#fbe2a8");
      g.addColorStop(1, "#d9ad62");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = "rgba(150, 105, 40, .45)";
      for (let i = 0; i < 5; i += 1) ctx.fillRect(Math.cos(i * 2.4 + cy) * r * 0.55 - 0.6, cy + Math.sin(i * 1.7 + r) * r * 0.55, 1.2, 1.2);
    }
    // Deux coquillages en boutons.
    for (const cy of [-42, -33]) {
      ctx.beginPath();
      ctx.arc(1, cy, 2.2, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = "#ff9ec4";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    // Les lunettes noires, le sourire.
    for (const side of [-1, 1]) {
      Art.roundRect(ctx, side * 4.2 - 3.6 + 1, -61, 7.2, 5, 2);
      ctx.fillStyle = "#1d1a2e";
      ctx.fill();
    }
    ctx.fillRect(-1, -60, 3, 1.4);
    ctx.beginPath();
    ctx.arc(1, -54, 3.6, 0.2, Math.PI - 0.2);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.translate(1, -64);
    ctx.scale(0.55, 0.55);
    Art.noelHat(ctx, t);
    ctx.restore();
  }

  // Une chaussette de Noël pendue par une pince à linge, qui se balance au vent.
  function stocking(ctx, x, y, t, seed, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.9 + seed) * 0.12);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-5, 4);
    ctx.lineTo(-5, 18);
    ctx.quadraticCurveTo(-5, 25, 2, 25);
    ctx.lineTo(9, 25);
    ctx.quadraticCurveTo(14, 25, 13, 20);
    ctx.quadraticCurveTo(12, 16, 6, 16);
    ctx.lineTo(5, 4);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    Art.roundRect(ctx, -6.5, -1, 13, 6, 2);
    ctx.fillStyle = "#f7f4ef";
    ctx.fill();
    ctx.stroke();
    // La pince à linge.
    ctx.fillStyle = "#c98a4a";
    ctx.fillRect(-1, -4, 2.4, 5);
    ctx.restore();
  }

  // Forêt : la couronne de houx autour de la porte ronde du QG Kommu.
  function wreath(ctx, x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = "#2f8f43";
    ctx.stroke();
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * TAU;
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
      ctx.rotate(a + 0.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.6, 2.2, 0, 0, TAU);
      ctx.fillStyle = i % 2 ? "#3fae4e" : "#24753a";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + 0.3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.9, 0, TAU);
      ctx.fillStyle = "#e0262f";
      ctx.fill();
    }
    // Le nœud en bas.
    ctx.translate(0, r);
    ctx.rotate(Math.sin(t * 1.3) * 0.05);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 5, -1, 5, 3, side * 0.4, 0, TAU);
      ctx.fillStyle = "#e0262f";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 1, 1);
      ctx.lineTo(side * 4, 10);
      ctx.lineTo(side * 7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Plateau : la banderole de l'émission spéciale, sur le devant de la scène.
  function banner(ctx, x, y, w, h, t) {
    ctx.save();
    ctx.translate(x, y);
    const wave = (k) => Math.sin(k * 6 + t * 1.8) * 2;
    ctx.beginPath();
    ctx.moveTo(0, wave(0));
    for (let k = 0.1; k <= 1.001; k += 0.1) ctx.lineTo(w * k, wave(k));
    ctx.lineTo(w, h + wave(1));
    for (let k = 0.9; k >= -0.001; k -= 0.1) ctx.lineTo(w * k, h + wave(k));
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#e0262f");
    g.addColorStop(1, "#9e1420");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffd32e";
    ctx.stroke();
    ctx.font = `700 ${Math.round(h * 0.62)}px ${Maps.SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText("★ SPÉCIAL NOËL ★", w / 2, h / 2 + wave(0.5));
    ctx.fillStyle = "#fff6e0";
    ctx.fillText("★ SPÉCIAL NOËL ★", w / 2, h / 2 + wave(0.5));
    ctx.restore();
  }

  // Kafkuisine : la bûche de Noël, posée sur le rebord de la fenêtre de toit.
  function buche(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(0, 1, 30, 3, 0, 0, TAU);
    ctx.fillStyle = "rgba(10, 6, 24, .2)";
    ctx.fill();
    Art.roundRect(ctx, -26, -17, 46, 17, 7);
    const g = ctx.createLinearGradient(0, -17, 0, 0);
    g.addColorStop(0, "#8a5228");
    g.addColorStop(1, "#5a3014");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of [[-20, -12, -6, -11], [-14, -6, 4, -7], [0, -13, 12, -12], [6, -4, 16, -5]]) {
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 2, x1, y1);
    }
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(40, 20, 8, .6)";
    ctx.stroke();
    // Le bout coupé, en spirale.
    ctx.beginPath();
    ctx.ellipse(20, -8.5, 6, 8.5, 0, 0, TAU);
    ctx.fillStyle = "#c98a4a";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    for (let a = 0; a < TAU * 2.2; a += 0.3) ctx.lineTo(20 + Math.cos(a) * a * 0.38, -8.5 + Math.sin(a) * a * 0.55);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#6b3a18";
    ctx.stroke();
    // Le sucre glace et le houx.
    ctx.beginPath();
    ctx.moveTo(-22, -16);
    ctx.quadraticCurveTo(-10, -21, 2, -17);
    ctx.quadraticCurveTo(10, -21, 16, -16);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#f7f4ef";
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(-6 + side * 4, -21, 4, 1.8, side * 0.5, 0, TAU);
      ctx.fillStyle = "#2f8f43";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(-6, -22, 1.8, 0, TAU);
    ctx.fillStyle = "#e0262f";
    ctx.fill();
    // Un petit Kafpoint planté dessus.
    Art.kafCoin(ctx, 8, -24 + Math.sin(t * 2) * 0.6, 4.2);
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

  // Oasis : le palmier de droite décoré, une guirlande enroulée autour du tronc, des Kafpoints au bout des
  // palmes et l'étoile Kafky tout en haut.
  const PALM = { trunk: [[918, 466], [915, 430], [908, 396], [897, 363], [885, 336]], top: [888, 262], fronds: [[822, 300], [858, 318], [940, 314], [976, 296]] };
  // La guirlande enroulée : elle passe d'un côté du tronc à l'autre (même forme qu'une guirlande du décor).
  const palmBulbs = PALM.trunk.slice(1).flatMap(([x, y], i) => {
    const [px, py] = PALM.trunk[i];
    return [0.25, 0.75].map((k, j) => ({ x: lerp(px, x, k) + ((i * 2 + j) % 2 ? 1 : -1) * (10 - i * 1.2), y: lerp(py, y, k), color: BULBS[(i * 2 + j) % BULBS.length], i: i * 2 + j }));
  });
  const PALM_GARLAND = { at: [] };
  strands.set(PALM_GARLAND, { wire: palmBulbs.map(({ x, y }) => [x, y]), bulbs: palmBulbs });
  function palm(ctx, t) {
    ctx.save();
    drawGarland(ctx, PALM_GARLAND, t, 0);
    PALM.fronds.forEach(([x, y], i) => bauble(ctx, x, y + 8, 5.5, i % 2 ? "keur" : "coin", t, i));
    star(ctx, PALM.top[0], PALM.top[1], 26, t);
    ctx.restore();
  }

  // Kafville : un peu de neige sur chacune des lettres KAFKALINO, sur leurs pixels du haut (la ligne du haut de
  // chaque lettre, le milieu de son sommet et sa pente, d'après la colline de kafville.js).
  const LETTER_TOPS = [["10001", 684, 421.7, -0.04], ["01110", 702.9, 420.4, 0.03], ["11111", 719.3, 418.3, -0.02], ["10001", 738.2, 419.9, 0.05], ["01110", 754, 419.9, -0.03], ["10000", 772.5, 422, 0.02], ["01110", 790.3, 423.2, 0.04], ["10001", 806.4, 428.7, -0.03], ["01110", 824.8, 432.9, 0.02]];
  function letterSnow(ctx) {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(90, 70, 140, .55)";
    ctx.lineWidth = 0.9;
    for (const [row, cx, top, tilt] of LETTER_TOPS) {
      ctx.save();
      ctx.translate(cx, top);
      ctx.rotate(tilt);
      [...row].forEach((pixel, k) => {
        if (pixel !== "1") return;
        ctx.beginPath();
        ctx.ellipse((k - 2) * 2.91, 0.4, 2.2, 1.9, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }
    ctx.restore();
  }

  // Ce que chaque lieu a en plus, derrière les joueurs.
  const EXTRAS = {
    kafville: (ctx) => letterSnow(ctx),
    plage: (ctx, t) => sandman(ctx, 528, 520, t),
    oasis: (ctx, t) => {
      palm(ctx, t);
      hatOn(ctx, 325, 374, 30, 0.05, t);
    },
    foret: (ctx, t) => wreath(ctx, 262, 212, 25, t),
    // Les chaussettes, sur la rambarde du palier de l'escalier de secours (la corde à linge a déjà son linge).
    toits: (ctx, t) => {
      [[240, "#e0262f"], [263, "#2f8f43"], [286, "#e0262f"]].forEach(([x, color], i) => stocking(ctx, x, 263, t, i * 1.3, color));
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
      hatOn(ctx, 905, 268, 44, -0.2, t);
      hatOn(ctx, 884, 393, 20, 0.15, t);
      hatOn(ctx, 205, 386, 26, 0.1, t);
      [[1064, "#e0262f"], [1092, "#2f8f43"], [1120, "#e0262f"]].forEach(([x, color], i) => stocking(ctx, x, 202, t, i * 1.3, color));
    },
    // Le Koffre : un bonnet sur la pièce K géante, et des chaussettes pendues à la balustrade.
    coffre: (ctx, t) => {
      hatOn(ctx, 697, 224, 92, -0.08, t);
      [[96, "#e0262f"], [150, "#2f8f43"], [204, "#e0262f"]].forEach(([x, color], i) => stocking(ctx, x, 150 + (x - 42) * 0.18, t, i * 1.3, color));
    },
    // Le Kafé : un bonnet sur Kafky, l'employé du mois, et une bûche sur le guéridon.
    kafe: (ctx, t) => {
      hatOn(ctx, 318, 334, 28, -0.15, t);
      buche(ctx, 306, 468, t);
    },
    // Le saloon : une couronne sur la porte du milieu, un bonnet sur l'élan.
    saloon: (ctx, t) => {
      wreath(ctx, 640, 208, 16, t);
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
    // La Gare : une couronne autour de l'horloge.
    gare: (ctx, t) => wreath(ctx, 432, 222, 47, t),
    // Le Supermarché : une bûche à côté de la tarte, sur la palette de la boulangerie.
    supermarche: (ctx, t) => buche(ctx, 474, 452, t),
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
    // Le Pied des pistes : une couronne sur la porte de la boutique, un bonnet sur la cabine du perchman.
    pistes: (ctx, t) => {
      wreath(ctx, 628, 500, 12, t);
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

  // Les flocons : chacun tombe en se balançant, du haut au bas de l'écran, poussé par un peu de vent.
  const FLAKES = Array.from({ length: 110 }, (_, i) => {
    const r = (n) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
    const depth = r(1);
    return { x: r(2) * (W + 120), off: r(3) * (H + 40), speed: 24 + depth * 46, size: 1.1 + depth * 2.5, sway: 0.5 + r(4) * 1.2, amp: 5 + r(5) * 16, phase: r(6) * TAU, alpha: 0.55 + depth * 0.45 };
  });
  // box : par une fenêtre (son contour), les flocons ramenés à sa taille.
  function snowfall(ctx, t, { melt = null, box = null, light = 1, count = FLAKES.length } = {}) {
    ctx.save();
    let area = { x: -60, y: -20, w: W + 120, h: H + 40 };
    if (box) {
      ctx.beginPath();
      box.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.clip();
      const xs = box.map(([x]) => x);
      const ys = box.map(([, y]) => y);
      area = { x: Math.min(...xs) - 10, y: Math.min(...ys) - 10, w: Math.max(...xs) - Math.min(...xs) + 20, h: Math.max(...ys) - Math.min(...ys) + 20 };
    }
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(120, 150, 210, .45)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < count; i += 1) {
      const f = FLAKES[i];
      const y = area.y + ((t * f.speed + f.off) % area.h);
      const x = area.x + (((f.x + t * 9 + Math.sin(t * f.sway + f.phase) * f.amp) % area.w) + area.w) % area.w;
      let alpha = f.alpha * (0.7 + 0.3 * light);
      let size = f.size;
      if (melt) {
        const k = clamp((y - melt[0]) / (melt[1] - melt[0]), 0, 1);
        if (k >= 1) continue;
        alpha *= 1 - k;
        size *= 1 - k * 0.6;
      }
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, TAU);
      ctx.fill();
      if (size > 2.6) ctx.stroke();
    }
    ctx.restore();
  }

  // La neige tenue : une bande blanche, bosselée, sur les sols et les plateformes du lieu (pas les
  // toboggans, les plateformes qui bougent, les pentes raides ni le fond de l'eau). Calculée une fois.
  let covered = { map: null };
  function cover(map, bare = []) {
    if (covered.map === map) return covered;
    const line = new Path2D();
    const bumps = [];
    const waters = map.waters || [];
    for (const s of map.surfaces || []) {
      const dx = s.x2 - s.x1;
      if (s.move || s.slide || dx < 3 || Math.abs(s.y2 - s.y1) / dx > 1.1) continue;
      const mx = (s.x1 + s.x2) / 2;
      const my = (s.y1 + s.y2) / 2;
      if (bare.some(([x1, x2]) => mx > x1 && mx < x2)) continue;
      // Ni au fond de l'eau, ni sur ce qui flotte (bouée, nénuphars).
      if (waters.some((w) => mx > w.x1 && mx < w.x2 && my > w.y - 20)) continue;
      line.moveTo(s.x1, s.y1 - 1.5);
      line.lineTo(s.x2, s.y2 - 1.5);
      for (let x = s.x1 + 4; x < s.x2 - 2; x += 9) {
        const y = s.y1 + (s.y2 - s.y1) * ((x - s.x1) / dx);
        bumps.push([x, y - 3.4, 2.2 + Math.abs(Math.sin(x * 0.37)) * 1.6]);
      }
    }
    covered = { map, line, bumps };
    return covered;
  }

  function drawCover(ctx, map, bare) {
    const { line, bumps } = cover(map, bare);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(40, 30, 70, .55)";
    ctx.fillStyle = "rgba(40, 30, 70, .55)";
    ctx.lineWidth = 8.4;
    ctx.stroke(line);
    ctx.beginPath();
    for (const [x, y, r] of bumps) {
      ctx.moveTo(x + r + 1.1, y);
      ctx.arc(x, y, r + 1.1, 0, TAU);
    }
    ctx.fill();
    ctx.strokeStyle = "#f4f8ff";
    ctx.fillStyle = "#f4f8ff";
    ctx.lineWidth = 6;
    ctx.stroke(line);
    ctx.beginPath();
    for (const [x, y, r] of bumps) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
    ctx.restore();
  }

  // ---------- Branchements (app.js) ----------

  // Derrière les joueurs : la neige au sol, les guirlandes, les petits plus, les sapins. Et ↓ devant un sapin.
  function back(ctx, t, now, id, map, crowd) {
    if (!on() || !map) return;
    const list = trees(map, id);
    const outside = outsideOf(id, map);
    if (outside?.cover) drawCover(ctx, map, outside.bare);
    const windows = WINDOWS[id];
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
      if (id === "oasis") lightGarland(ctx, PALM_GARLAND, t, night);
      for (const item of placed.list) {
        if (!item.kind) lightSapin(ctx, item, t, now, night);
        else if (item.kind === "cactus") lightCactus(ctx, item, t, now, night);
      }
    }
    const outside = id && outsideOf(id, map);
    if (outside && outside.snow !== false) snowfall(ctx, t, { melt: outside.melt, light: sky.light });
  }

  // Un lieu fermé qui fait sa propre nuit (le saloon) : ses guirlandes et son sapin s'allument par-dessus.
  function lightInside(ctx, t, now, map, night) {
    if (!on() || !map || placed.map !== map || night <= 0) return;
    for (const garland of GARLANDS[placed.id] || []) lightGarland(ctx, garland, t, night);
    for (const item of placed.list) if (!item.kind) lightSapin(ctx, item, t, now, night);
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
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, TAU);
          ctx.fillStyle = "#f6f9ff";
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.restore();
          return;
        }
        // La boule écrasée sur la figure, qui fond doucement.
        const melt = clamp((spell.until - now) / 1500, 0, 1);
        const pop = ease((age - 0.4) / 0.15);
        ctx.save();
        ctx.translate(face.x, face.y);
        ctx.scale(pop * (0.6 + 0.4 * melt), pop * (0.6 + 0.4 * melt));
        ctx.beginPath();
        for (let i = 0; i < 9; i += 1) {
          const a = (i / 9) * TAU;
          const r = i % 2 ? 9 : 13;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.85);
        }
        ctx.closePath();
        ctx.fillStyle = "#f6f9ff";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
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
  function top(ctx, now, me) {
    if (!on()) return;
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
    window.WorldChat?.system(["C'est Noël dans le Kafmonde. Devant un sapin, ↓ : ouvre ton cadeau."], { icon: "🎄" });
  }

  function build(given) {
    options = given || {};
  }

  window.WorldNoel = { GIFTS, build, on, back, light, lightInside, cactuses, repaintCactus, person, labelY, over, top, cast, welcome };
})();
