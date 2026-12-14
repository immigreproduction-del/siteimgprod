/* Les Oubliettes du Bon Roi — le cachot sous le château rose de Kafville. On y descend par la grille au
   sol, devant la fenêtre du cachot de Kafville : on arrive au pied de l'échelle, et l'on ressort en la
   remontant jusqu'à la grille du plafond.
   Le décor est une illustration (assets/monde/oubliettes/salle.webp) dont la petite fenêtre est découpée :
   le vrai ciel de jour et de nuit passe derrière ses barreaux. Tout ce qui bouge est posé par-dessus :
   - le prisonnier, une emote de Kafkalino qui change toutes les deux heures (la même chez tout le monde,
     tirée de l'horloge commune) : la Rizvolution et sa pancarte NO, le Killer, ennemi public n°1, et
     Tocar, le fou du roi enfermé pour une blague. Il fait les cent pas, parle, pleure (Pleur) de temps
     en temps ; ↓ devant les barreaux les secoue et il supplie (Pliz). Stopchouine en pancarte sur la porte ;
   - le levier, à droite de la cellule : la porte s'ouvre 10 s, le prisonnier sort faire un tour… et rentre ;
   - « !prison », tapé dans le tchat n'importe où : on arrive enfermé dans la cellule, avec le prisonnier, pour une
     minute (le levier est verrouillé). La liste des enfermés et la fin de leur peine se partagent (Maps.share
     « jail ») : chacun les voit derrière les barreaux. Au bout de la minute, la porte s'ouvre et l'on est dehors ;
   - les flammes des trois torches, les chaînes pendues aux anneaux du plafond (on s'y assoit, elles se
     balancent), la goutte qui tombe de la grille, le jour qui passe par la grille ;
   - l'oubliette : qui tombe dans le trou est oublié… et recraché par une cascade, dans les Égouts (une lueur
     verte monte du fond) ; des Égouts, la grille de fer forgé ramène au bord du trou ;
   - le coffre-fort du Bon Roi : ↓ devant, on entre dans la salle de ses Kafpoints.
   Tout se voit chez tout le monde : les touches partent avec les gestes, les tirages viennent de qui a
   appuyé et de l'heure commune.
   Chemins : sol → caisse → marche → rebord → caisse du haut ; échelle → grille (sortie vers Kafville) ;
   sol → pierres en saillie → corniche (sa porte en arche monte à la Salle du trône) ; pierres → haut du mur →
   dessus de la cellule → chaînes. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const A = window.Appartakaf;
  const { sparkle } = window.Props;
  const { W, SIGN, IMG } = Maps;
  const { INK, seeded, lerp } = Ink;
  const KEY = window.WorldPhysics.KEY;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const ease = (v) => {
    const k = clamp(v, 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  // Ce qui est posé sur l'image se dessine directement en coordonnées de l'image (onImage).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const salle = () => Maps.oubliettes?.img?.salle || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }
  // Recopie un morceau de l'illustration par-dessus ce qu'on vient de dessiner (qui passe derrière).
  function cover(c, image, x1, y1, x2, y2) {
    const s = pixels(image);
    c.drawImage(image, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, x1, y1, x2 - x1, y2 - y1);
  }

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const FLOOR = 742;
  // L'oubliette : le trou noir (ellipse) et la brèche du sol où l'on tombe, un peu plus étroite
  // que le trou pour qu'un saut pris au bord passe toujours.
  const PIT = { x: 450, y: 727, rx: 114, ry: 15, x1: 370, x2: 530 };
  // La grille ronde du plafond et l'échelle qui y monte ; en haut, on sort.
  const GRATE = { x: 140, y: 73, rx: 106, ry: 27 };
  const LADDER = { x1: 84, x2: 141, top: 178, x: 112 };
  // La petite fenêtre à barreaux (découpée dans l'image).
  const SKYLIGHT = { x1: 750, y1: 204, x2: 844, y2: 286 };
  // La cellule (ses barreaux), son sol, et la porte (charnière à gauche, le passage à droite).
  const CELL = { x1: 496, y1: 412, x2: 1182, y2: 736, floor: 718 };
  const CELL_FLOOR = CELL.floor;
  const DOOR = { x1: 728, y1: 470, x2: 916, y2: 736, hinge: 744, way: 852 };
  const LEVER = { x: 1106 };
  const VAULT = { x: 1550, y: 597, r: 57 };
  const ARCH = { x1: 1537, x2: 1610, top: 168, x: 1573 };
  const TORCHES = [[268, 320], [371, 352], [1188, 294]];
  // Les chaînes : pendues sous les trois anneaux, une planche au bout. Elles se balancent à l'heure
  // commune (comme la balançoire de Kafville), donc au même endroit chez tout le monde.
  const CHAIN = { top: 124, rope: 134, half: 24 };
  const SWINGS = [587, 848, 1114].map((x, i) => {
    const angle = (t) => 0.2 * Math.sin(t * (1.45 + i * 0.17) + i * 2.1);
    const offset = (t) => {
      const a = angle(t);
      return [Math.sin(a) * P(CHAIN.rope), -P(CHAIN.rope) * (1 - Math.cos(a))];
    };
    return { x, angle, seat: { ...span(x - CHAIN.half, x + CHAIN.half, CHAIN.top + CHAIN.rope), seat: true, move: offset } };
  });

  // Le sol, coupé par l'oubliette.
  const FLOORS = [
    { x1: -40, x2: P(PIT.x1), y1: P(FLOOR), y2: P(FLOOR), solid: true },
    { x1: P(PIT.x2), x2: W + 40, y1: P(FLOOR), y2: P(FLOOR), solid: true },
  ];
  const CORNICHE = span(1394, 1720, 289);
  // Le sol de la cellule, pour qui y est enfermé (« !prison ») : hors de portée tant que je ne le suis pas.
  // Assez loin des bords : à gauche, la margelle de l'oubliette passe devant la cellule ; à droite, le levier.
  const JAIL = { x1: 600, x2: 1050, spawn: 700, seconds: 60 };
  const cellS = span(JAIL.x1, JAIL.x2, CELL_FLOOR);
  const CELL_SPAN = [cellS.x1, cellS.x2];
  cellS.x1 = -9999;
  cellS.x2 = -9998;
  const SEATS = SWINGS.map((s) => s.seat);
  const surfaces = [
    cellS,
    ...FLOORS,
    // À gauche : tonneaux, caisses, le rebord de pierre et sa marche (l'échelle passe devant).
    span(16, 80, 532),                                     // tonneau du haut
    span(148, 216, 551),                                   // tonneau du milieu
    span(149, 256, 636),                                   // caisse
    span(244, 398, 591),                                   // marche sous le rebord
    span(148, 326, 501),                                   // rebord
    span(158, 252, 428),                                   // caisse sur le rebord
    span(253, 279, 456),                                   // petit tonneau
    span(488, 1178, 363),                                  // dessus de la cellule
    // À droite : les pierres en saillie jusqu'à la corniche, le haut du mur, le bloc devant le coffre.
    span(1140, 1238, 658), span(1165, 1277, 580), span(1217, 1352, 502), span(1280, 1392, 414), span(1333, 1443, 353),
    span(1175, 1288, 403),
    span(1361, 1444, 671),
    CORNICHE,
    span(1630, 1720, 256),                                 // la pierre au bout de la corniche
    ...SEATS,
  ];

  const climbs = [{ x1: P(LADDER.x1), x2: P(LADDER.x2), y1: P(LADDER.top), y2: P(FLOOR) + 2 }];

  // Qui tombe dans l'oubliette file aux Égouts (exits). Sans eux, il repasse par la grille du plafond (la
  // physique le remet au point de départ de la carte une fois loin sous l'écran, chez tout le monde).
  const RESPAWN = { x: P(LADDER.x), y: P(232), d: 1 };
  const inPit = (body) => body.x > P(PIT.x1) && body.x < P(PIT.x2) && body.y > P(FLOOR) + 6;

  // ---------- Décor fixe : l'illustration ----------

  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#2a1236";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, Maps.H);
  }

  // Le vrai ciel derrière la petite fenêtre : peint par-dessous l'illustration, il n'apparaît que là.
  function animateSky(ctx, t) {
    if (!salle() || !window.WorldSky) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(P(SKYLIGHT.x1), P(SKYLIGHT.y1), P(SKYLIGHT.x2 - SKYLIGHT.x1), P(SKYLIGHT.y2 - SKYLIGHT.y1));
    ctx.clip();
    window.WorldSky.backdrop(ctx, t);
    ctx.restore();
  }

  // ---------- Le prisonnier ----------

  // Ses têtes : les emotes de Kafkalino, chargées en arrivant ici. Killer et Pleur sont des photos
  // carrées : on leur arrondit les coins.
  const FACE_FILES = {
    rizvolution: "Rizvoulution.gif", killer: "Killer.png", tocar: "Tocar.png",
    pliz: "Pliz.png", pleur: "Pleur.png", stopchouine: "Stopchouine.png",
  };
  const SQUARE = new Set(["killer", "pleur"]);
  const FACES = {};
  let facesAsked = false;
  function faces() {
    if (!facesAsked) {
      facesAsked = true;
      for (const [key, file] of Object.entries(FACE_FILES)) {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => { FACES[key] = image; };
        image.src = `/assets/emotes/kafkalino/kafkal${file}`;
      }
    }
    return FACES;
  }

  const PRISONERS = [
    {
      face: "rizvolution",
      lines: ["À bas le Bon Roi !", "La rizvolution est en marche.", "Du riz pour tout le monde !", "NO. NO. NO.", "Libérez le riz !", "Un jour, ce cachot sera à nous."],
      out: "LA RIZVOLUTION !", back: "Bon… demain, la rizvolution.",
    },
    {
      face: "killer",
      lines: ["Ennemi public n°1. Enchanté.", "Ces barreaux ? Du carton.", "Je m'évade mardi.", "Regarde pas mes lunettes.", "Le Kafmonde tremble encore.", "Ils m'ont eu. Une fois."],
      out: "Trop facile.", back: "J'ai oublié mes lunettes de rechange.",
    },
    {
      face: "tocar",
      lines: ["C'était drôle pourtant.", "Toc toc ? … Personne ?", "Le Bon Roi n'a aucun humour.", "Ma blague était parfaite.", "Une blague, et paf : cachot.", "Tu la connais, celle du Kafky ?"],
      out: "Ta-daaa !", back: "Personne ne rit dehors non plus.",
    },
  ];
  const PLIZ_LINES = window.WorldMaps.noel(["Pliz…", "Sors-moi de là, pliz.", "Le levier… pliz…", "T'as pas un Kafpoint ?", "Je serai sage, promis."], ["Pliz… c'est Noël…", "Sors-moi de là pour le réveillon, pliz.", "Le levier… mon cadeau… pliz…", "T'as pas une clémentine ?", "Je serai sage. Le Père Noël l'a noté."]);
  const PLEUR_LINES = window.WorldMaps.noel(["Ouin ouin…", "Personne ne vient jamais…", "Le Bon Roi m'a oublié.", "Même pas un keur keur…"], ["Ouin ouin… même à Noël…", "Personne ne vient jamais… même pas le Père Noël…", "Le Bon Roi m'a oublié pour le réveillon.", "Même pas un sapin. Juste le petit triste."]);

  // Un prisonnier toutes les deux heures. ?prisonnier=killer (ou rizvolution, tocar) en force un.
  const SHIFT = 2 * 3600;
  const FORCED = PRISONERS.findIndex((p) => p.face === new URLSearchParams(location.search).get("prisonnier"));
  const prisonerAt = (t) => PRISONERS[FORCED >= 0 ? FORCED : Math.floor(t / SHIFT) % PRISONERS.length];

  // Les cent pas dans la cellule (devant le banc, derrière la porte, devant la paillasse) : un arrêt
  // toutes les 10 s, tiré de l'heure, puis une réplique. La nuit (WorldSky.asleep), il va à la paillasse
  // et y dort debout ; au réveil, il reprend ses cent pas.
  const PACE = [640, 712, 796, 940, 1012];
  const BED = 1012;
  const LEG = 10;
  const asleep = (t) => Boolean(window.WorldSky?.asleep("prisonnier", t));
  const stopAt = (n) => (asleep(n * LEG) ? BED : PACE[Math.floor(seeded(n * 31 + 7)() * PACE.length)]);
  function stroll(t) {
    const n = Math.floor(t / LEG);
    const from = stopAt(n);
    const to = stopAt(n + 1);
    const walk = Math.abs(to - from) / 70;
    const k = t - n * LEG;
    const p = walk ? clamp(k / walk, 0, 1) : 1;
    const sleep = from === BED && to === BED && asleep(n * LEG);
    return { x: lerp(from, to, ease(p)), walking: p > 0 && p < 1, dir: Math.sign(to - from) || 1, n, talk: sleep ? -1 : k - walk - 0.6, sleep };
  }
  const SLEEPY_LINES = window.WorldMaps.noel(["Hein ? … Quoi ?", "Laisse-moi dormir…", "Il est quelle heure ?", "Reviens demain. Zzz."], ["Hein ? … C'est déjà Noël ?", "Laisse-moi dormir… je rêve de bûche…", "Il est quelle heure ? Le Père Noël est passé ?", "Reviens demain. Pour les cadeaux. Zzz."]);

  const OPEN = 10;
  const door = { at: -99 };
  const shake = { at: -99, line: "" };
  const doorOpen = (t) => t - door.at >= 0 && t - door.at < OPEN;

  // La porte ouverte : il s'approche, sort, fait deux bonds de joie dans le couloir… et rentre.
  function escape(t, s, who) {
    const base = stroll(door.at).x;
    const st = { who, x: base, y: CELL_FLOOR, walking: false, dir: 1, face: who.face, hop: 0, outside: false, line: "", grip: false, cheer: false };
    const seg = (a, b) => clamp((s - a) / (b - a), 0, 1);
    if (s < 0.8) st.dir = Math.sign(DOOR.way - base) || 1;
    else if (s < 1.8) Object.assign(st, { x: lerp(base, DOOR.way, ease(seg(0.8, 1.8))), walking: true, dir: Math.sign(DOOR.way - base) || 1 });
    else if (s < 2.4) {
      const k = seg(1.8, 2.4);
      Object.assign(st, { x: lerp(DOOR.way, 866, k), y: lerp(CELL_FLOOR, FLOOR, ease(k)), walking: true, outside: k > 0.5 });
    } else if (s < 4.2) Object.assign(st, { x: lerp(866, 960, ease(seg(2.4, 4.2))), y: FLOOR, walking: true, outside: true });
    else if (s < 6.4) {
      const hopping = s < 5.4;
      Object.assign(st, { x: 960, y: FLOOR, outside: true, cheer: hopping, hop: hopping ? Math.abs(Math.sin(((s - 4.2) * Math.PI) / 0.6)) * 22 : 0 });
    } else if (s < 8.2) Object.assign(st, { x: lerp(960, 866, ease(seg(6.4, 8.2))), y: FLOOR, walking: true, outside: true, dir: -1 });
    else if (s < 8.8) {
      const k = seg(8.2, 8.8);
      Object.assign(st, { x: lerp(866, DOOR.way, k), y: lerp(FLOOR, CELL_FLOOR, ease(k)), walking: true, outside: k < 0.5, dir: -1 });
    } else Object.assign(st, { x: lerp(DOOR.way, 796, ease(seg(8.8, 9.5))), walking: s < 9.5, dir: -1 });
    if (s >= 2.4 && s < 5.6) st.line = who.out;
    else if (s >= 6.2 && s < 9.4) st.line = who.back;
    return st;
  }

  function prisonerState(t) {
    const who = prisonerAt(t);
    if (doorOpen(t)) return escape(t, t - door.at, who);
    const walk = stroll(t);
    const st = { who, x: walk.x, y: CELL_FLOOR, walking: walk.walking, dir: walk.dir, face: who.face, hop: 0, outside: false, line: "", grip: false, cheer: false, sleep: walk.sleep };
    // Les barreaux secoués : il s'y agrippe et supplie.
    const shaken = t - shake.at;
    if (shaken >= 0 && shaken < 2.8) return Object.assign(st, { face: "pliz", line: shake.line, grip: true, walking: false, sleep: false });
    if (walk.talk >= 0 && walk.talk < 3.6) {
      const sad = seeded(walk.n * 13 + 5)() < 0.22;
      const list = sad ? PLEUR_LINES : who.lines;
      st.line = list[Math.floor(seeded(walk.n * 17 + 3)() * list.length)];
      if (sad) Object.assign(st, { face: "pleur", sad: true });
    }
    return st;
  }

  const SKIN = "#f2d6b8";
  const HEAD = 86;

  // Un petit bonhomme en tenue rayée, la tête en emote. Les pieds en (x, y), en coordonnées de l'image.
  function drawPrisoner(c, st, t) {
    const look = faces();
    const head = look[st.face] || look[st.who.face];
    const step = st.walking ? Math.sin(t * 9) : 0;
    const bob = st.walking ? Math.abs(step) * 2 : st.sleep ? Math.sin(t * 1.2) * 1.4 : Math.sin(t * 2.1) * 0.8;
    c.save();
    // Son ombre reste au sol quand il saute.
    c.beginPath();
    c.ellipse(st.x, st.y, 24 - st.hop * 0.3, 5, 0, 0, TAU);
    c.fillStyle = "rgba(30, 6, 36, .3)";
    c.fill();
    c.translate(st.x, st.y - st.hop);
    c.lineJoin = "round";
    c.lineCap = "round";
    // Les jambes, rayées elles aussi.
    for (const side of [-1, 1]) {
      const swing = step * side * 4;
      c.save();
      c.translate(side * 8 + swing, -20);
      stripes(c, -5, 0, 10, 18, 4.5);
      c.beginPath();
      c.ellipse(1.5 * (st.dir || 1), 18, 6.5, 3.6, 0, 0, TAU);
      c.fillStyle = "#2b2233";
      c.fill();
      c.restore();
    }
    // Le corps.
    c.save();
    c.translate(0, -bob);
    stripes(c, -20, -60, 40, 44, 6);
    // Le numéro de matricule.
    c.fillStyle = "#fff6dc";
    Art.roundRect(c, 4, -50, 13, 8, 2);
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = INK;
    c.font = `700 6px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("K-01", 10.5, -45.6);
    // Les bras : ballants, agrippés aux barreaux, ou levés de joie.
    const sway = st.walking ? step * 5 : st.sleep ? 0 : Math.sin(t * 2.1) * 1.5;
    for (const side of [-1, 1]) {
      const hand = st.grip ? [side * 15, -70] : st.cheer ? [side * 28, -84] : [side * 25 - sway * side, -26];
      c.beginPath();
      c.moveTo(side * 17, -54);
      c.quadraticCurveTo(side * 27, (-54 + hand[1]) / 2, hand[0], hand[1]);
      c.lineWidth = 8;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 5;
      c.strokeStyle = "#f4f0ea";
      c.stroke();
      c.beginPath();
      c.arc(hand[0], hand[1], 4.4, 0, TAU);
      c.fillStyle = SKIN;
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
    }
    // La tête : elle hoche quand il parle, tremble quand il supplie.
    const nod = st.line ? Math.sin(t * 9) * 1.6 : 0;
    const tremble = st.grip ? Math.sin(t * 40) * 1.2 : 0;
    const top = -58 - HEAD + 8 + nod;
    if (head) {
      c.save();
      c.translate(tremble, 0);
      // Endormi : la tête tombe sur l'épaule.
      if (st.sleep) {
        c.translate(0, top + HEAD);
        c.rotate(-0.3 + Math.sin(t * 1.2) * 0.03);
        c.translate(0, -top - HEAD);
      }
      if (SQUARE.has(st.face)) {
        Art.roundRect(c, -HEAD / 2, top, HEAD, HEAD, HEAD * 0.3);
        c.save();
        c.clip();
        c.drawImage(head, -HEAD / 2, top, HEAD, HEAD);
        c.restore();
        c.lineWidth = 2.4;
        c.strokeStyle = INK;
        c.stroke();
      } else c.drawImage(head, -HEAD / 2, top, HEAD, HEAD);
      c.restore();
    }
    if (st.sleep) snore(c, 30, top + 10, t);
    // Il pleure : deux larmes qui coulent en boucle.
    if (st.sad) {
      for (const side of [-1, 1]) {
        const k = (t * 1.4 + (side > 0 ? 0.5 : 0)) % 1;
        tearDrop(c, side * 13, top + HEAD * 0.55 + k * 26, 1 - k);
      }
    }
    c.restore();
    c.restore();
  }

  // Des Z qui montent en grossissant et s'effacent (comme le dodo des joueurs, art.js).
  function snore(c, x, y, t) {
    c.save();
    c.font = `800 26px ${Art.FONT}`;
    c.lineWidth = 4.5;
    c.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (t / 2.4 + i / 3) % 1;
      c.save();
      c.globalAlpha = Math.min(1, p * 4) * (1 - p);
      c.translate(x + p * 30 + Math.sin(p * 6 + i) * 6, y - p * 50);
      c.scale(0.7 + p * 0.7, 0.7 + p * 0.7);
      c.rotate(-0.2);
      c.strokeStyle = INK;
      c.strokeText("Z", 0, 0);
      c.fillStyle = "#f2f6ff";
      c.fillText("Z", 0, 0);
      c.restore();
    }
    c.restore();
  }

  // Tissu rayé noir et blanc (le costume du bagnard), avec son contour.
  function stripes(c, x, y, w, h, band) {
    c.save();
    Art.roundRect(c, x, y, w, h, Math.min(8, w / 2));
    c.fillStyle = "#f4f0ea";
    c.fill();
    c.clip();
    c.fillStyle = "#2b2233";
    for (let k = y + band; k < y + h; k += band * 2) c.fillRect(x, k, w, band);
    c.restore();
    Art.roundRect(c, x, y, w, h, Math.min(8, w / 2));
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
  }

  function tearDrop(c, x, y, alpha) {
    c.save();
    c.globalAlpha *= alpha;
    c.beginPath();
    c.moveTo(x, y - 5);
    c.quadraticCurveTo(x + 4, y + 1, x, y + 4);
    c.quadraticCurveTo(x - 4, y + 1, x, y - 5);
    c.fillStyle = "#7fd0ff";
    c.fill();
    c.lineWidth = 1.1;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
  }

  // ---------- La cellule et sa porte ----------

  // Découpées dans l'illustration une fois l'image arrivée : les barreaux (repeints devant le prisonnier),
  // la grille de la porte seule (elle s'ouvre, elle tremble) et le fond de la cellule derrière la porte,
  // grille effacée (chaque trou bouché avec les couleurs voisines, dans le sens où il est le plus court).
  // Est « barreau » ce qui est sombre et terne et tient en long. La porte, elle, est prise pièce par
  // pièce : l'arche, les deux montants, le rail du bas, la traverse, la serrure et ses quatre barreaux.
  const GATE = { x: 822.5, y: 580, rx: 87, ry: 92, inX: 67.5, inY: 72, x1: 735, x2: 909, y2: 729 };
  const GATE_PIECES = [
    [736, 580, 755, 729], [889, 580, 908, 729], [736, 713, 908, 729], [755, 593, 854, 607], [854, 593, 901, 652],
    [766.5, 500, 780, 713], [801, 500, 814.5, 713], [834, 500, 848, 713], [866, 500, 879.5, 713],
  ];
  const EDGE = 2;
  const oval = (x, y, rx, ry) => ((x - GATE.x) / rx) ** 2 + ((y - GATE.y) / ry) ** 2;
  // Dans le contour de la porte (l'arche posée sur un rectangle).
  const inGate = (x, y) => (y >= GATE.y ? x >= GATE.x1 - EDGE && x <= GATE.x2 + EDGE && y <= GATE.y2 + EDGE : oval(x, y, GATE.rx + EDGE, GATE.ry + EDGE) <= 1);
  // Sur le métal de la porte (pas dans les jours entre les barreaux).
  const onGate = (x, y) => inGate(x, y)
    && ((y < GATE.y + EDGE && oval(x, y, GATE.inX - EDGE, GATE.inY - EDGE) >= 1)
      || GATE_PIECES.some(([x1, y1, x2, y2]) => x >= x1 - EDGE && x <= x2 + EDGE && y >= y1 - EDGE && y <= y2 + EDGE));
  let cut = null;
  function cellCut(image) {
    if (cut?.image === image) return cut;
    const s = pixels(image);
    const w = Math.round((CELL.x2 - CELL.x1) * s);
    const h = Math.round((CELL.y2 - CELL.y1) * s);
    const work = document.createElement("canvas");
    work.width = w;
    work.height = h;
    const g = work.getContext("2d", { willReadFrequently: true });
    g.drawImage(image, CELL.x1 * s, CELL.y1 * s, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const n = w * h;
    const sat = new Float32Array(n);
    const dull = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      const max = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      const min = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      sat[i] = max ? (max - min) / max : 0;
      dull[i] = max < 70 || (sat[i] < 0.5 && max < 150) ? 1 : 0;
    }
    const grid = new Uint8Array(n);
    const run = Math.round(24 * s);
    for (let x = 0; x < w; x += 1) {
      let y = 0;
      while (y < h) {
        if (!dull[y * w + x]) { y += 1; continue; }
        let end = y;
        while (end < h && dull[end * w + x]) end += 1;
        if (end - y >= run) for (let k = y; k < end; k += 1) grid[k * w + x] = 1;
        y = end;
      }
    }
    const rect = ([x1, y1, x2, y2]) => [Math.max(0, Math.round((x1 - CELL.x1) * s)), Math.max(0, Math.round((y1 - CELL.y1) * s)), Math.min(w, Math.round((x2 - CELL.x1) * s)), Math.min(h, Math.round((y2 - CELL.y1) * s))];
    // La porte : son contour (« inside ») et son métal (« metal »), qui part avec elle quand elle s'ouvre.
    const inside = new Uint8Array(n);
    const metal = new Uint8Array(n);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const ix = CELL.x1 + (x + 0.5) / s;
        const iy = CELL.y1 + (y + 0.5) / s;
        if (!inGate(ix, iy)) continue;
        inside[y * w + x] = 1;
        if (onGate(ix, iy)) metal[y * w + x] = 1;
      }
    }

    // Les barreaux seuls (hors de la porte), avec un liseré adouci.
    const grill = g.createImageData(w, h);
    const hole = new Uint8Array(n);
    const reach = Math.max(1, Math.round(s));
    for (let i = 0; i < n; i += 1) {
      if (!grid[i] || inside[i]) continue;
      for (let c = 0; c < 4; c += 1) grill.data[i * 4 + c] = c < 3 ? d[i * 4 + c] : 255;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -reach; dy <= reach; dy += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h) hole[yy * w + xx] = 1;
        }
      }
    }
    for (let i = 0; i < n; i += 1) {
      if (grid[i] || !hole[i] || inside[i] || sat[i] > 0.62) continue;
      for (let c = 0; c < 3; c += 1) grill.data[i * 4 + c] = d[i * 4 + c];
      grill.data[i * 4 + 3] = 140;
    }

    // Le fond derrière la porte : on bouche chaque trou laissé par son métal, en ligne et en colonne, et
    // l'on garde le plus court. On ne prend la couleur que sur le mur, jamais sur un barreau voisin.
    const [dx1, dy1, dx2, dy2] = rect([DOOR.x1, DOOR.y1, DOOR.x2, DOOR.y2]);
    const behind = g.createImageData(w, h);
    const out = behind.data;
    out.set(d);
    const cost = new Float32Array(n).fill(Infinity);
    const put = (i, a, b, k, price) => {
      if (price >= cost[i]) return;
      cost[i] = price;
      for (let c = 0; c < 3; c += 1) out[i * 4 + c] = a < 0 ? d[b * 4 + c] : b < 0 ? d[a * 4 + c] : d[a * 4 + c] + (d[b * 4 + c] - d[a * 4 + c]) * k;
    };
    const fill = (from, to, start, end, index) => {
      for (let line = from; line < to; line += 1) {
        let p = start;
        while (p < end) {
          if (!metal[index(line, p)]) { p += 1; continue; }
          let stop = p;
          while (stop < end && metal[index(line, stop)]) stop += 1;
          const a = p > start && !dull[index(line, p - 1)] ? index(line, p - 1) : -1;
          const b = stop < end && !dull[index(line, stop)] ? index(line, stop) : -1;
          const size = stop - p + 1;
          if (a >= 0 || b >= 0) for (let k = p; k < stop; k += 1) put(index(line, k), a, b, (k - p + 1) / size, a >= 0 && b >= 0 ? size : size * 3);
          p = stop;
        }
      }
    };
    fill(dy1, dy2, dx1, dx2, (y, x) => y * w + x);
    fill(dx1, dx2, dy1, dy2, (x, y) => y * w + x);
    // Puis on lisse les raccords : chaque pixel bouché prend, plusieurs fois de suite, la moyenne de ses
    // voisins (le mur ou ce qui est déjà bouché, jamais un barreau).
    const spots = [];
    for (let y = dy1; y < dy2; y += 1) for (let x = dx1; x < dx2; x += 1) if (metal[y * w + x]) spots.push(y * w + x);
    for (let pass = 0; pass < 60; pass += 1) {
      for (const i of spots) {
        let r = 0;
        let gr = 0;
        let b = 0;
        let k = 0;
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (j < 0 || j >= n || (!metal[j] && dull[j])) continue;
          r += out[j * 4];
          gr += out[j * 4 + 1];
          b += out[j * 4 + 2];
          k += 1;
        }
        if (!k) continue;
        out[i * 4] = r / k;
        out[i * 4 + 1] = gr / k;
        out[i * 4 + 2] = b / k;
      }
    }
    // La porte seule : son métal tel qu'il est peint.
    const gate = g.createImageData(w, h);
    for (let i = 0; i < n; i += 1) {
      if (!metal[i]) continue;
      for (let c = 0; c < 3; c += 1) gate.data[i * 4 + c] = d[i * 4 + c];
      gate.data[i * 4 + 3] = 255;
    }

    // Trois calques : les barreaux sans la porte, la porte seule, le fond derrière la porte.
    const layer = (data, x1, y1, x2, y2, keep) => {
      const canvas = document.createElement("canvas");
      canvas.width = x2 - x1;
      canvas.height = y2 - y1;
      const part = new ImageData(canvas.width, canvas.height);
      for (let y = y1; y < y2; y += 1) {
        for (let x = x1; x < x2; x += 1) {
          const i = y * w + x;
          if (!keep(x, y)) continue;
          const o = ((y - y1) * canvas.width + (x - x1)) * 4;
          for (let c = 0; c < 4; c += 1) part.data[o + c] = data[i * 4 + c];
        }
      }
      canvas.getContext("2d").putImageData(part, 0, 0);
      return canvas;
    };
    cut = {
      image,
      bars: layer(grill.data, 0, 0, w, h, () => true),
      leaf: layer(gate.data, dx1, dy1, dx2, dy2, () => true),
      behind: layer(out, dx1, dy1, dx2, dy2, () => true),
    };
    return cut;
  }

  // Ouverture de la porte (en radians) : elle pivote vers nous, sur sa charnière de gauche.
  function doorAngle(t) {
    const s = t - door.at;
    if (s < 0 || s > OPEN) return 0;
    return 1.2 * ease(s / 0.8) * (1 - ease((s - 9.3) / 0.7));
  }

  // La pancarte Stopchouine, pendue à la porte par une ficelle.
  function placard(c, t, swing) {
    const image = faces().stopchouine;
    const x = 822;
    const y = 520;
    c.save();
    c.translate(x, 500);
    c.rotate(0.04 + swing);
    c.strokeStyle = "rgba(60, 40, 30, .9)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-14, 22);
    c.lineTo(0, 0);
    c.lineTo(14, 22);
    c.stroke();
    c.translate(0, y - 500);
    Art.roundRect(c, -22, 0, 44, 42, 4);
    c.fillStyle = "#f3e2bd";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    if (image) c.drawImage(image, -18, 3, 36, 36);
    c.beginPath();
    c.arc(0, 3, 1.8, 0, TAU);
    c.fillStyle = "#6e6a7a";
    c.fill();
    c.restore();
  }

  // La cellule : le fond (porte ouverte), le prisonnier, les barreaux, la porte et sa pancarte, ou le
  // prisonnier devant quand il est sorti.
  let speech = null;
  function cell(c, image, t) {
    const parts = cellCut(image);
    const st = prisonerState(t);
    const angle = doorAngle(t);
    const shaken = t - shake.at;
    const rattle = shaken >= 0 && shaken < 1.2 ? Math.sin(shaken * 42) * 2.2 * (1 - shaken / 1.2) : 0;
    const box = [DOOR.x1, DOOR.y1, DOOR.x2 - DOOR.x1, DOOR.y2 - DOOR.y1];
    if (angle > 0.001 || rattle) c.drawImage(parts.behind, ...box);
    if (!st.outside) {
      drawPrisoner(c, st, t);
      c.drawImage(parts.bars, CELL.x1, CELL.y1, CELL.x2 - CELL.x1, CELL.y2 - CELL.y1);
    }
    c.save();
    if (angle > 0.001) {
      c.translate(DOOR.hinge, 0);
      c.scale(Math.cos(angle), 1);
      c.translate(-DOOR.hinge, 0);
    }
    c.translate(rattle, 0);
    c.drawImage(parts.leaf, ...box);
    placard(c, t, rattle * 0.06 + (angle > 0.001 ? Math.sin(t * 6) * 0.04 : 0));
    c.restore();
    if (st.outside) drawPrisoner(c, st, t);
    speech = st.line ? { x: P(st.x), y: P(st.y - st.hop - 140), text: st.line } : null;
  }

  // ---------- Le reste du décor ----------

  // Le levier, planté au sol à droite de la cellule : tiré, la porte s'ouvre 10 s.
  function lever(c, t) {
    const s = t - door.at;
    const pulled = s >= 0 && s < OPEN ? ease(s / 0.25) * (1 - ease((s - 9.5) / 0.5)) : 0;
    c.save();
    c.translate(LEVER.x, FLOOR - 4);
    c.lineJoin = "round";
    // Le socle et sa fente.
    Art.roundRect(c, -18, -18, 36, 18, 5);
    c.fillStyle = "#6f5d7c";
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#2a1f33";
    c.fillRect(-11, -18, 22, 4);
    // Le manche et sa boule rouge.
    c.save();
    c.translate(0, -16);
    c.rotate(lerp(-0.62, 0.62, pulled));
    c.beginPath();
    c.rect(-3, -50, 6, 50);
    c.fillStyle = "#9095ab";
    c.fill();
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.arc(0, -54, 7.5, 0, TAU);
    c.fillStyle = "#e8423f";
    c.fill();
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.arc(-2.4, -56.5, 2.2, 0, TAU);
    c.fillStyle = "rgba(255, 255, 255, .75)";
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(0, -16, 4, 0, TAU);
    c.fillStyle = "#3a3048";
    c.fill();
    c.restore();
  }

  // La roue du coffre-fort : touchée, elle force un peu et revient (c'est fermé).
  const vault = { at: -99 };
  function vaultWheel(c, image, t) {
    const s = t - vault.at;
    if (s < 0 || s > 2.4) return;
    const turn = 0.32 * Math.exp(-s * 2.2) * Math.sin(s * 14);
    c.save();
    c.beginPath();
    c.arc(VAULT.x, VAULT.y, VAULT.r, 0, TAU);
    c.clip();
    c.translate(VAULT.x, VAULT.y);
    c.rotate(turn);
    c.translate(-VAULT.x, -VAULT.y);
    cover(c, image, VAULT.x - VAULT.r - 6, VAULT.y - VAULT.r - 6, VAULT.x + VAULT.r + 6, VAULT.y + VAULT.r + 6);
    c.restore();
  }

  // Le médaillon du Bon Roi, vissé sur la porte du coffre.
  function crest(c) {
    const image = IMG.bonroi;
    if (!image) return;
    const [x, y, r] = [1558, 474, 21];
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    const plate = c.createRadialGradient(x - 5, y - 7, 2, x, y, r);
    plate.addColorStop(0, "#ffe9a3");
    plate.addColorStop(1, "#c98a1c");
    c.fillStyle = plate;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.arc(x, y, r - 3.5, 0, TAU);
    c.clip();
    c.drawImage(image, x - r + 2, y - r + 3, (r - 2) * 2, (r - 2) * 2);
    c.restore();
  }

  // La porte en arche de la corniche, qui monte à la Salle du trône : ses deux planches sont tombées (l'une
  // couchée sur la corniche, l'autre appuyée au mur), la lumière des bougies du roi descend l'escalier, et
  // l'ancien écriteau « bientôt », pendu à un seul clou, dit maintenant où l'on va.
  function boarded(c, t) {
    const glow = 0.85 + 0.08 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 12.1 + 1);
    const r = (ARCH.x2 - ARCH.x1) / 2;
    c.save();
    c.beginPath();
    c.moveTo(ARCH.x1, 289);
    c.lineTo(ARCH.x1, ARCH.top + r);
    c.arc(ARCH.x, ARCH.top + r, r, Math.PI, 0);
    c.lineTo(ARCH.x2, 289);
    c.closePath();
    c.clip();
    c.globalCompositeOperation = "screen";
    const light = c.createLinearGradient(0, ARCH.top, 0, 289);
    light.addColorStop(0, `rgba(255, 196, 90, ${0.55 * glow})`);
    light.addColorStop(1, `rgba(255, 120, 60, ${0.18 * glow})`);
    c.fillStyle = light;
    c.fillRect(ARCH.x1, ARCH.top, ARCH.x2 - ARCH.x1, 289 - ARCH.top);
    c.restore();
    c.save();
    c.globalCompositeOperation = "screen";
    const spill = c.createRadialGradient(ARCH.x, 280, 4, ARCH.x, 280, 90);
    spill.addColorStop(0, `rgba(255, 180, 80, ${0.22 * glow})`);
    spill.addColorStop(1, "rgba(255, 150, 60, 0)");
    c.fillStyle = spill;
    c.fillRect(ARCH.x - 90, 190, 180, 120);
    c.restore();
    const wood = "#9b6238";
    const plank = (x1, y1, x2, y2) => {
      const a = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.hypot(x2 - x1, y2 - y1);
      c.save();
      c.translate(x1, y1);
      c.rotate(a);
      Art.roundRect(c, 0, -6, len, 12, 2);
      c.fillStyle = wood;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
      c.strokeStyle = "rgba(60, 30, 10, .45)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(6, -1.5);
      c.lineTo(len - 10, -2);
      c.stroke();
      for (const k of [7, len - 7]) {
        c.beginPath();
        c.arc(k, 0, 1.8, 0, TAU);
        c.fillStyle = "#3a3048";
        c.fill();
      }
      c.restore();
    };
    plank(ARCH.x1 - 30, 287, ARCH.x1 - 9, 213);
    plank(ARCH.x2 + 4, 283, ARCH.x2 + 72, 285);
    // L'écriteau, pendu à un seul clou : il se balance un peu, une flèche vers l'escalier.
    c.save();
    c.translate(ARCH.x - 30, 180);
    c.rotate(0.26 + 0.04 * Math.sin(t * 1.7));
    Art.roundRect(c, 0, -3, 62, 20, 3);
    c.fillStyle = "#f3e2bd";
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#6b2a4a";
    c.font = `700 12px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("LE TRÔNE", 26, 8);
    c.beginPath();
    c.moveTo(54, 13);
    c.lineTo(54, 2);
    c.moveTo(50, 6);
    c.lineTo(54, 1.5);
    c.lineTo(58, 6);
    c.lineWidth = 2;
    c.strokeStyle = "#6b2a4a";
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
    c.beginPath();
    c.arc(3, 0, 2, 0, TAU);
    c.fillStyle = "#3a3048";
    c.fill();
    c.restore();
  }

  // ---------- Les torches ----------
  // Un vrai feu dans chaque coupe : un corps de flamme en dégradé, des langues qui montent, rapetissent et virent du blanc au
  // rouge, une base bleutée, des braises et un filet de fumée. La lueur vacille sur un bruit lisse (jamais en boucle) ;
  // la coupe porte son ombre sur le mur en dessous. Le mur est déjà peint éclairé : on ne fait que faire vivre la lumière.
  const fireHash = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const fireNoise = (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return fireHash(i) * (1 - u) + fireHash(i + 1) * u;
  };
  const flick = (t, i) => 0.74 + 0.16 * fireNoise(t * 6.3 + i * 17) + 0.1 * fireNoise(t * 15.7 + i * 41);
  const wind = (t, i) => (fireNoise(t * 1.1 + i * 7) - 0.5) * 2 + (fireNoise(t * 4.3 + i * 3) - 0.5) * 0.8;
  const FIRE_COLORS = { core: "255, 248, 225", yellow: "255, 206, 96", orange: "255, 132, 40", red: "196, 52, 24", blue: "90, 130, 255", ember: "255, 170, 70" };
  const fireSprites = {};
  const fireSprite = (key) => {
    if (fireSprites[key]) return fireSprites[key];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const g = canvas.getContext("2d");
    const dot = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    dot.addColorStop(0, `rgba(${FIRE_COLORS[key]}, 1)`);
    dot.addColorStop(0.4, `rgba(${FIRE_COLORS[key]}, .55)`);
    dot.addColorStop(1, `rgba(${FIRE_COLORS[key]}, 0)`);
    g.fillStyle = dot;
    g.fillRect(0, 0, 64, 64);
    return (fireSprites[key] = canvas);
  };
  const puff = (c, key, x, y, r, alpha) => {
    if (alpha < 0.01 || r < 0.5) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(fireSprite(key), x - r, y - r, r * 2, r * 2);
  };

  // La lumière sur le mur (de jour, par-dessus la lueur peinte) et l'ombre de la coupe en dessous.
  function torchLight(c, t) {
    TORCHES.forEach(([x, y], i) => {
      const fl = flick(t, i);
      const lean = wind(t, i) * 4;
      c.save();
      // L'ombre de la coupe : une tache douce sous la coupe, poussée à l'opposé de la flamme.
      c.save();
      c.translate(x - lean * 2, y + 92);
      c.scale(1, 1.6);
      const shade = c.createRadialGradient(0, 0, 0, 0, 0, 64);
      shade.addColorStop(0, `rgba(58, 14, 44, ${0.12 + 0.06 * fl})`);
      shade.addColorStop(1, "rgba(58, 14, 44, 0)");
      c.fillStyle = shade;
      c.fillRect(-64, -64, 128, 128);
      c.restore();
      // La lumière : large et douce au-dessus de la coupe, vive autour de la flamme, et qui suit son penchant.
      c.globalCompositeOperation = "lighter";
      c.translate(x + lean, y - 34);
      c.scale(1, 1.2);
      const wide = c.createRadialGradient(0, 0, 0, 0, 0, 150);
      wide.addColorStop(0, `rgba(255, 168, 82, ${0.05 + 0.1 * fl})`);
      wide.addColorStop(0.5, `rgba(255, 140, 60, ${0.03 + 0.05 * fl})`);
      wide.addColorStop(1, "rgba(255, 120, 50, 0)");
      c.fillStyle = wide;
      c.fillRect(-150, -150, 300, 300);
      const near = c.createRadialGradient(0, 14, 0, 0, 14, 52);
      near.addColorStop(0, `rgba(255, 196, 120, ${0.22 * fl})`);
      near.addColorStop(1, "rgba(255, 180, 100, 0)");
      c.fillStyle = near;
      c.fillRect(-52, -38, 104, 104);
      c.restore();
    });
  }

  // Le feu d'une torche (coordonnées de l'image) ; « strength » le pose plus ou moins fort (la nuit, par-dessus le noir).
  function fire(c, x, y, t, i, strength = 1) {
    const fl = flick(t, i);
    const lean = wind(t, i) * 7;
    const h = 52 * (0.8 + 0.35 * fireNoise(t * 5.1 + i * 9));
    const w = 14 * (0.9 + 0.2 * fl);
    const tip = x + lean;
    const a = strength;
    c.save();
    // Le halo, puis les langues qui se détachent du haut de la flamme et s'éteignent en rougissant.
    c.globalCompositeOperation = "lighter";
    puff(c, "orange", x + lean * 0.4, y - h * 0.4, 30, 0.2 * a * fl);
    for (let k = 0; k < 10; k += 1) {
      const p = t * 2.1 + k / 10 + i * 0.31;
      const cycle = Math.floor(p);
      const life = p - cycle;
      const r0 = fireHash(cycle * 13.7 + k * 3.1 + i * 7.3);
      const r1 = fireHash(cycle * 5.3 + k * 11.9 + i * 2.1);
      const px = x + (r0 - 0.5) * 12 + lean * (0.5 + life * 1.4) + Math.sin(life * 7 + r1 * 9 + t * 3) * 3 * life;
      const py = y - h * 0.3 - life * (h * 0.7 + r1 * 22);
      const rad = (6 + r0 * 4) * (1 - life * 0.7);
      const key = life < 0.45 ? "yellow" : life < 0.75 ? "orange" : "red";
      puff(c, key, px, py, rad, 0.42 * Math.min(1, life * 6) * (1 - life) * a);
    }
    // La flamme : trois couches peintes l'une dans l'autre, du rouge au bord au jaune pâle du cœur,
    // et une petite langue de côté qui rend la silhouette irrégulière.
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    const layer = (lx, ly, lw, lh, ltip, stops) => {
      const g = c.createLinearGradient(0, ly, 0, ly - lh);
      stops.forEach(([at, rgb, alpha]) => g.addColorStop(at, `rgba(${rgb}, ${alpha * a})`));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(lx - lw, ly);
      c.bezierCurveTo(lx - lw * 1.15, ly - lh * 0.38, ltip - lw * 0.45, ly - lh * 0.7, ltip, ly - lh);
      c.bezierCurveTo(ltip + lw * 0.45, ly - lh * 0.7, lx + lw * 1.15, ly - lh * 0.38, lx + lw, ly);
      c.quadraticCurveTo(lx, ly + lw * 0.35, lx - lw, ly);
      c.closePath();
      c.fill();
    };
    const OUTER = [[0, "255, 150, 34", 0.95], [0.55, "236, 80, 22", 0.85], [1, "190, 40, 20", 0]];
    const side = (fireNoise(t * 3.7 + i * 23) - 0.5) * 14;
    layer(x + side * 0.5, y + 2, w * 0.5, h * (0.45 + 0.2 * fireNoise(t * 6 + i)), x + side + lean * 1.3, OUTER);
    layer(x, y + 2, w, h, tip, OUTER);
    layer(x + lean * 0.1, y + 2, w * 0.68, h * 0.7, x + lean * 0.75, [[0, "255, 222, 96", 1], [0.6, "255, 168, 44", 0.85], [1, "255, 130, 30", 0]]);
    layer(x + lean * 0.05, y + 2, w * 0.36, h * 0.4, x + lean * 0.4, [[0, "255, 252, 222", 1], [0.7, "255, 236, 150", 0.8], [1, "255, 220, 120", 0]]);
    // La base bleutée, au ras du combustible.
    c.globalCompositeOperation = "lighter";
    puff(c, "blue", x, y + 1, 9, 0.16 * a);
    // Les braises : chacune sa trajectoire, tirée à chaque envol.
    for (let k = 0; k < 4; k += 1) {
      const p = t * 0.5 + k / 4 + i * 0.37;
      const cycle = Math.floor(p);
      const life = p - cycle;
      const r = fireHash(cycle * 9.1 + k * 4.7 + i * 3.3);
      if (r < 0.3) continue;
      const ex = x + (r - 0.5) * 18 + Math.sin(life * 5 + r * 6) * 9 * life + lean * life * 3;
      const ey = y - 12 - life * (60 + r * 50);
      const a = (1 - life) * strength;
      puff(c, "ember", ex, ey, 4.5, 0.5 * a);
      puff(c, "core", ex, ey, 1.6, 0.9 * a);
    }
    c.restore();
    if (strength < 1) return;
    // Un filet de fumée, à peine visible, qui s'élargit en montant.
    c.save();
    for (let k = 0; k < 4; k += 1) {
      const life = (t * 0.42 + k / 4 + i * 0.21) % 1;
      const sx = x + lean * (1 + life * 2) + Math.sin(life * 4 + k + t) * 6 * life;
      const sy = y - h * 0.8 - life * 80;
      const sr = 6 + life * 18;
      const smoke = c.createRadialGradient(sx, sy, 0, sx, sy, sr);
      smoke.addColorStop(0, `rgba(70, 52, 72, ${0.09 * Math.sin(Math.PI * life)})`);
      smoke.addColorStop(1, "rgba(70, 52, 72, 0)");
      c.fillStyle = smoke;
      c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    }
    c.restore();
  }

  function torches(c, image, t) {
    torchLight(c, t);
    TORCHES.forEach(([x, y], i) => {
      fire(c, x, y + 4, t, i);
      // Le bord de la coupe repasse devant le pied du feu, puis la flamme l'éclaire par en dessus.
      if (image) cover(c, image, x - 36, y + 3, x + 36, y + 14);
      c.save();
      c.globalCompositeOperation = "lighter";
      const rim = c.createRadialGradient(x, y + 4, 0, x, y + 4, 34);
      rim.addColorStop(0, `rgba(255, 196, 110, ${0.28 * flick(t, i)})`);
      rim.addColorStop(1, "rgba(255, 160, 80, 0)");
      c.fillStyle = rim;
      c.fillRect(x - 34, y - 2, 68, 14);
      c.restore();
    });
  }

  // Les chaînes et leur planche.
  function chains(c, t) {
    for (const swing of SWINGS) {
      const a = swing.angle(t);
      const top = [swing.x, CHAIN.top];
      const seat = [swing.x + Math.sin(a) * CHAIN.rope, CHAIN.top + Math.cos(a) * CHAIN.rope];
      const along = [Math.cos(a), -Math.sin(a)];
      const ends = [-1, 1].map((side) => [seat[0] + along[0] * (CHAIN.half - 4) * side, seat[1] + along[1] * (CHAIN.half - 4) * side - 4]);
      for (const end of ends) chain(c, top, end);
      c.save();
      c.translate(seat[0], seat[1]);
      c.rotate(-a * 0.5);
      Art.roundRect(c, -CHAIN.half - 2, -1, CHAIN.half * 2 + 4, 9, 3);
      c.fillStyle = "#8a5632";
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = "rgba(255, 220, 170, .35)";
      c.fillRect(-CHAIN.half + 1, 0.5, CHAIN.half * 2 - 2, 2);
      c.restore();
    }
  }

  // Une chaîne de maillons, de a à b.
  function chain(c, a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const count = Math.max(2, Math.round(len / 7.5));
    c.save();
    c.translate(a[0], a[1]);
    c.rotate(Math.atan2(dy, dx));
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5) / count) * len;
      c.beginPath();
      if (i % 2) c.ellipse(x, 0, 4.6, 1.6, 0, 0, TAU);
      else c.ellipse(x, 0, 4.6, 3.2, 0, 0, TAU);
      c.lineWidth = 3.6;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 1.8;
      c.strokeStyle = i % 2 ? "#7c7894" : "#a29fb8";
      c.stroke();
    }
    c.restore();
  }

  // Le jour qui tombe de la grille (bleuté et faible la nuit) ; la nuit, la grille s'assombrit.
  function grateLight(c) {
    const day = window.WorldSky?.state().light ?? 1;
    const [r, g, b] = day > 0.4 ? [255, 236, 170] : [150, 170, 255];
    c.save();
    c.globalCompositeOperation = "screen";
    for (let i = 0; i < 4; i += 1) {
      const spread = 1 - i * 0.2;
      const beam = c.createLinearGradient(0, GRATE.y, 0, FLOOR);
      beam.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.035 + 0.035 * day})`);
      beam.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(GRATE.x - 86 * spread, GRATE.y + 12);
      c.lineTo(GRATE.x + 86 * spread, GRATE.y + 12);
      c.lineTo(GRATE.x + 40 + 130 * spread, FLOOR);
      c.lineTo(GRATE.x + 40 - 150 * spread, FLOOR);
      c.closePath();
      c.fill();
    }
    c.restore();
    if (day < 0.98) {
      c.save();
      c.beginPath();
      c.ellipse(GRATE.x, GRATE.y, GRATE.rx, GRATE.ry, 0, 0, TAU);
      c.clip();
      c.fillStyle = `rgba(14, 18, 52, ${(0.66 * (1 - day)).toFixed(3)})`;
      c.fillRect(GRATE.x - GRATE.rx, GRATE.y - GRATE.ry, GRATE.rx * 2, GRATE.ry * 2);
      c.restore();
    }
  }

  // Une goutte qui tombe de la grille sur la caisse, toutes les 5,3 s (plic).
  const DRIP = { x: 230, from: 100, to: 636, every: 5.3 };
  let dripHeard = -1;
  function drip(c, t) {
    const n = Math.floor(t / DRIP.every);
    const k = t - n * DRIP.every;
    const fall = Math.sqrt((2 * (DRIP.to - DRIP.from)) / 3500);
    c.save();
    c.fillStyle = "#9fdcff";
    c.strokeStyle = INK;
    c.lineWidth = 1;
    if (k < 1.4) {
      // Elle grossit au bord de la grille.
      const r = 1 + ease(k / 1.4) * 2.2;
      c.beginPath();
      c.ellipse(DRIP.x, DRIP.from + r, r * 0.8, r, 0, 0, TAU);
      c.fill();
      c.stroke();
    } else if (k < 1.4 + fall) {
      const s = k - 1.4;
      const y = DRIP.from + 3 + 0.5 * 3500 * s * s;
      c.beginPath();
      c.moveTo(DRIP.x, y - 6);
      c.quadraticCurveTo(DRIP.x + 3, y + 1, DRIP.x, y + 3);
      c.quadraticCurveTo(DRIP.x - 3, y + 1, DRIP.x, y - 6);
      c.fill();
      c.stroke();
    } else if (k < 1.4 + fall + 0.35) {
      if (dripHeard !== n) {
        dripHeard = n;
        sfx("plop", DRIP.x, DRIP.to, 0.22);
      }
      const s = (k - 1.4 - fall) / 0.35;
      c.globalAlpha = 1 - s;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(DRIP.x + side * (3 + s * 9), DRIP.to - 2 - Math.sin(s * Math.PI) * 7, 1.6, 0, TAU);
        c.fill();
      }
    }
    c.restore();
  }

  // ---------- Bulles, éclats ----------

  // Un bruitage placé dans le décor (coordonnées de l'image).
  const sfx = (name, x, y, vol = 1) => window.WorldSound?.play(name, { x: P(x), y: P(y), vol });

  function bubble(ctx, x, y, text, alpha, { big = false, color = "#5b4a60", pop = 1, tail = false } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = big ? `800 17px ${SIGN}` : `500 12px ${Art.FONT}`;
    const w = ctx.measureText(text).width + (big ? 22 : 18);
    const h = big ? 28 : 22;
    ctx.translate(clamp(x, w / 2 + 4, W - w / 2 - 4), y - h / 2);
    ctx.scale(pop, pop);
    Art.roundRect(ctx, -w / 2, -h / 2, w, h, big ? 12 : 9);
    ctx.fillStyle = big ? "rgba(32, 16, 44, .92)" : "rgba(240, 222, 238, .95)";
    ctx.fill();
    ctx.lineWidth = big ? 2.4 : 1.4;
    ctx.strokeStyle = color;
    ctx.stroke();
    if (tail) {
      ctx.beginPath();
      ctx.moveTo(-6, h / 2 - 0.5);
      ctx.lineTo(0, h / 2 + 7);
      ctx.lineTo(6, h / 2 - 0.5);
      ctx.fillStyle = "rgba(240, 222, 238, .95)";
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-5, h / 2 - 2, 10, 2.4);
    }
    ctx.fillStyle = big ? color : "#2a2230";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 0, 1);
    ctx.restore();
  }

  // Petites bulles de texte posées dans le décor (coordonnées du monde), une par objet.
  const notes = new Map();
  function note(key, x, y, text, t, { big = false, color = "#5b4a60", dur = 3 } = {}) {
    notes.set(key, { x, y, text, at: t, big, color, dur });
  }
  function drawNotes(ctx, t) {
    for (const [key, n] of notes) {
      const age = t - n.at;
      if (age > n.dur) {
        notes.delete(key);
        continue;
      }
      if (age < 0) continue;
      const pop = n.big ? 1 + 0.25 * Math.max(0, 1 - age * 4) : 1;
      bubble(ctx, n.x, n.y, n.text, Math.min(1, age * 6, (n.dur - age) * 3), { big: n.big, color: n.color, pop });
    }
  }

  // Ce qui gicle (coordonnées de l'image) : étincelles, larmes.
  const bits = [];
  const BITS = { spark: { life: 0.9, gravity: 0, drag: 3 }, tear: { life: 1.2, gravity: 420, drag: 0.5 } };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 6, size: 0.7 + Math.random() * 0.6,
      });
    }
  }
  function drawBits(c, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const kind = BITS[b.kind];
      const age = t - b.at;
      if (age > kind.life || age < 0) {
        if (age > kind.life) bits.splice(i, 1);
        continue;
      }
      b.vx *= Math.exp(-kind.drag * dt);
      b.vy = b.vy * Math.exp(-kind.drag * dt) + kind.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      c.save();
      c.globalAlpha = Math.min(1, (kind.life - age) * 2.5);
      c.translate(b.x, b.y);
      c.rotate(b.spin * age);
      c.scale(b.size, b.size);
      if (b.kind === "tear") tearDrop(c, 0, 0, 1);
      else sparkle(c, 0, 0, 6);
      c.restore();
    }
  }

  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ devant un objet se voit donc chez tout
  // le monde. Au sol, ↓ ne sert à rien d'autre (pas de siège, pas de plateforme à traverser). Les tirages
  // viennent de qui a appuyé et d'où (sa position part avec la touche) : les mêmes partout.
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  const VAULT_LINES = ["Fermé. Le Bon Roi y garde ses Kafpoints.", "Fermé à double tour : les Kafpoints du Bon Roi.", "Fermé. Ici dorment les Kafpoints du Bon Roi."];

  // ↓ devant : x et la demi-largeur de la zone, en coordonnées de l'image (le levier d'abord).
  const USES = [
    {
      x: LEVER.x, half: 20,
      use: (p, t, crowd = []) => {
        sfx("thunk", LEVER.x, FLOOR - 40, 0.7);
        if (doorOpen(t)) return;
        // Quelqu'un purge sa minute : le levier ne bouge pas.
        if (jailBusy(t)) return note("lever", P(LEVER.x), P(FLOOR - 120), "VERROUILLÉ", t, { big: true, color: "#ff8a8a", dur: 1.4 });
        door.at = t;
        window.KafRecits?.cue("oubliettes","levier",p,crowd.find(q=>q!==p&&SWINGS.some(s=>s.seat===q.body.ground)));
        sfx("clong", DOOR.way, 600, 0.55);
        note("lever", P(LEVER.x), P(FLOOR - 120), "CLAC !", t, { big: true, color: "#ffd23e", dur: 1.4 });
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x / K - LEVER.x) < 170).length > 1) {
          burst("spark", LEVER.x, FLOOR - 45, 7, t, { spread: 42, up: 55 });
          note("lever-team", P(LEVER.x), P(FLOOR - 165), "À deux, ça fait plus de bruit.", t, { dur: 2.2 });
        }
      },
    },
    {
      x: 840, half: 236,
      use: (p, t, crowd = []) => {
        if (doorOpen(t) || jailedNow(p, t)) return;
        shake.at = t;
        shake.line = pick(asleep(t) ? SLEEPY_LINES : PLIZ_LINES, p, t, 1);
        sfx("clong", 822, 600, 0.7);
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x / K - 840) < 270).length > 1) {
          burst("tear", 822, 680, 5, t, { spread: 55, up: 90 });
          note("cell-chorus", P(822), P(545), "Le prisonnier demande les noms du groupe.", t + 0.15, { dur: 2.4, color: "#906c84" });
        }
      },
    },
  ];

  // L'objet devant lequel on se tient (au sol, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || !FLOORS.includes(body.ground) || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => Math.abs(x - u.x) <= u.half) || null;
  }

  const seen = new WeakMap();
  function uses(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const pit = inPit(body);
      const was = seen.get(person) || { down: true, landed: body.landed, pit };
      const down = Boolean(body.k & KEY.down);
      if (down && !was.down) useAt(person)?.use(person, t, crowd);
      if (body.landed !== was.landed && body.ground) {
        if (SEATS.includes(body.ground)) sfx("clink", body.x / K, body.y / K, 0.6);
        else if (body.ground === CORNICHE && Math.abs(body.x / K - ARCH.x) < 50) note("arch", P(ARCH.x), P(ARCH.top - 10), "Le roi reçoit, là-haut.", t, { dur: 2.2 });
      }
      // L'oubliette : on tombe (jusqu'aux Égouts, ou la physique nous rend par la grille du plafond).
      if (pit && !was.pit) {
        sfx("whoosh", PIT.x, FLOOR, 0.7);
        note("pit", P(PIT.x), P(FLOOR - 40), "Aaaah…", t, { dur: 1.4 });
        // L'impact fait frissonner la flaque verte jusque sous les barreaux.
        if (window.WorldMaps.desktop) burst("spark", PIT.x, PIT.y, 12, t, { spread: 70, up: 34, area: 44 });
      }
      const back = was.pit && !pit && body.y < P(FLOOR - 200);
      if (back) {
        sfx("pop", LADDER.x, 200, 0.8);
        note("forgot", P(LADDER.x + 120), P(250), "On t'a oublié.", t, { dur: 3 });
      }
      seen.set(person, { down, landed: body.landed, pit: pit || (was.pit && !back) });
    }
  }

  // La petite flèche ↓ au-dessus de ma tête, devant un objet (comme devant une porte).
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    const spot = me && useAt(me);
    if (!spot) return;
    const x = me.body.x;
    const y = me.body.y - 92 + Math.sin(t * 6) * 4;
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

  // ---------- Ce qui bouge ----------

  // ---------- « !prison » : une minute dans la cellule ----------
  // Ma peine (sentence, en secondes sur l'horloge commune) est à part : en arrivant, je m'appelle encore « me »
  // le temps que le lieu m'accueille, et un rôle rangé sous cet id-là se perdait (on arrivait libre, devant la cellule).
  // Elle est gardée sur l'appareil (JAIL_STORE) : recharger la page ne fait pas sortir.
  // roster : les autres enfermés, id → fin de leur peine, reçus du lieu (Maps.share « jail »).
  const JAIL_STORE = "monde-prison";
  const roster = new Map();
  let sentence = 0;
  let toldAs = "";
  let jailNote = -1;
  const keepSentence = (until, t) => { try { localStorage.setItem(JAIL_STORE, String(Math.round(Date.now() + (until - t) * 1000))); } catch {} };
  const storedSentence = (t) => { try { const end = Number(localStorage.getItem(JAIL_STORE)) || 0; return end > Date.now() ? t + (end - Date.now()) / 1000 : 0; } catch { return 0; } };
  // Quelqu'un purge sa peine (moi compris) : le levier est verrouillé, pour tout le monde.
  const jailBusy = (t) => t < sentence || [...roster.values()].some((until) => t < until);
  const endOf = (person) => (person.isMe ? sentence : roster.get(person.id) || 0);
  const jailedNow = (person, t) => t < endOf(person) + 0.9;
  const tellJail = (t, me) => {
    const list = [...roster].filter(([id, until]) => until > t && id !== me?.id);
    if (me && sentence > t && me.id !== "me") list.push([me.id, sentence]);
    Maps.share?.("jail", Object.fromEntries(list.slice(-8).map(([id, until]) => [id, Math.round(until * 1000)])));
  };
  function readJail(list) {
    if (!list || typeof list !== "object") return;
    for (const [id, until] of Object.entries(list)) if (Number.isFinite(until)) roster.set(id, until / 1000);
  }
  function lockUp(person, t) {
    Object.assign(person.body, { x: P(JAIL.spawn), y: P(CELL_FLOOR), prevX: P(JAIL.spawn), prevY: P(CELL_FLOOR), vx: 0, vy: 0, climb: false, sit: false, swim: false, ground: cellS });
  }
  function jail(t, crowd) {
    const me = crowd.find((p) => p.isMe);
    // J'arrive condamné (« !prison », ou une peine pas finie gardée sur l'appareil) : dans la cellule.
    const fresh = Math.max(Maps.jail || 0, sentence ? 0 : storedSentence(t));
    Maps.jail = 0;
    if (me && fresh > t && fresh > sentence) {
      const first = sentence <= t;
      sentence = fresh;
      keepSentence(sentence, t);
      cellS.x1 = CELL_SPAN[0];
      cellS.x2 = CELL_SPAN[1];
      lockUp(me, t);
      if (first) {
        note("jail", P(840), P(CELL.y1 - 30), "AU CACHOT ! UNE MINUTE.", t, { big: true, color: "#ff8a8a", dur: 3 });
        sfx("clong", DOOR.way, 600, 0.8);
      }
      toldAs = "";
    }
    // Tout le lieu le sait, dès que j'ai mon vrai nom (et de nouveau si je l'ai changé en route).
    if (me && sentence > t && me.id !== "me" && toldAs !== me.id) {
      toldAs = me.id;
      tellJail(t, me);
    }
    const mine = Boolean(me && jailedNow(me, t));
    cellS.x1 = mine ? CELL_SPAN[0] : -9999;
    cellS.x2 = mine ? CELL_SPAN[1] : -9998;
    for (const [id, until] of roster) if (t >= until + 0.9 || (me && id === me.id)) roster.delete(id);
    const inside = crowd.filter((person) => jailedNow(person, t));
    // La fin d'une peine : la porte s'ouvre (le prisonnier en profite).
    const ends = [sentence, ...roster.values()];
    if (ends.some((until) => t >= until && t < until + 0.9) && !doorOpen(t)) { door.at = t; sfx("clong", DOOR.way, 600, 0.55); }
    // Ma minute est finie : je me retrouve devant la porte.
    if (me && sentence && t >= sentence + 0.9) {
      sentence = 0;
      try { localStorage.removeItem(JAIL_STORE); } catch {}
      Object.assign(me.body, { x: P(866), y: P(FLOOR), prevX: P(866), prevY: P(FLOOR), vx: 0, vy: 0, ground: null });
      note("jail", P(840), P(CELL.y1 - 30), "LIBRE !", t, { big: true, color: "#8fe36a", dur: 2.4 });
    }
    for (const person of inside) {
      const body = person.body;
      // Derrière les barreaux : pas plus loin que les murs de la cellule, pas plus bas que son sol, pas d'échelle ni de chaîne.
      body.x = clamp(body.x, CELL_SPAN[0] + 10, CELL_SPAN[1] - 10);
      if (body.y < P(CELL.y1 + 60)) Object.assign(body, { y: P(CELL.y1 + 60), vy: Math.max(0, body.vy) });
      if (body.climb || body.sit) Object.assign(body, { climb: false, sit: false });
      if (body.y >= P(CELL_FLOOR) && body.vy >= 0) Object.assign(body, { y: P(CELL_FLOOR), vy: 0, ground: cellS });
    }
    if (me && t < sentence) {
      const left = Math.ceil(sentence - t);
      if (left !== jailNote && (left % 10 === 0 || left <= 5)) {
        jailNote = left;
        note("jail", P(840), P(CELL.y1 - 30), `ENCORE ${left} S`, t, { color: "#ffd98a", dur: 1.6 });
      }
    }
  }
  // Les enfermés sont derrière les barreaux et la porte : on les repeint par-dessus eux, autour de chacun seulement
  // (qui passe devant la cellule, libre, reste devant).
  function jailBars(c, image, t, crowd) {
    const inside = crowd.filter((p) => t < endOf(p));
    if (!inside.length || !image) return;
    const parts = cellCut(image);
    c.save();
    c.beginPath();
    for (const p of inside) c.rect(p.body.x / K - 46, p.body.y / K - 150, 92, 160);
    c.clip();
    c.drawImage(parts.bars, CELL.x1, CELL.y1, CELL.x2 - CELL.x1, CELL.y2 - CELL.y1);
    if (doorAngle(t) < 0.001) c.drawImage(parts.leaf, DOOR.x1, DOOR.y1, DOOR.x2 - DOOR.x1, DOOR.y2 - DOOR.y1);
    c.restore();
  }

  function animate(ctx, t, crowd) {
    jail(t, crowd);
    uses(t, crowd);
    const image = salle();
    if (!image) return;
    onImage(ctx, (c) => {
      grateLight(c);
      torches(c, image, t);
      crest(c);
      vaultWheel(c, image, t);
      boarded(c, t);
      cell(c, image, t);
      lever(c, t);
      chains(c, t);
      drip(c, t);
      sewer(c, t);
    });
  }

  // Au fond de l'oubliette, la lueur verte des Égouts, qui respire (le halo est peint une fois).
  let sewerGlow = null;
  function sewer(c, t) {
    if (!sewerGlow) {
      sewerGlow = document.createElement("canvas");
      sewerGlow.width = 96;
      sewerGlow.height = 96;
      const g = sewerGlow.getContext("2d");
      const light = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      light.addColorStop(0, "rgba(120, 255, 100, .6)");
      light.addColorStop(1, "rgba(120, 255, 100, 0)");
      g.fillStyle = light;
      g.fillRect(0, 0, 96, 96);
    }
    c.save();
    c.beginPath();
    c.ellipse(PIT.x, PIT.y, PIT.rx - 8, PIT.ry - 3, 0, 0, TAU);
    c.clip();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.3 + 0.12 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 4.1);
    c.drawImage(sewerGlow, PIT.x - 90, PIT.y - 12, 180, 36);
    c.restore();
  }

  // ---------- La nuit ----------
  // Une carte de lumière calculée une fois (coordonnées de l'image, demi-résolution) : un bleu profond partout, et chaque vraie
  // source y creuse sa flaque : les trois torches, la lune par la grille et par la petite fenêtre, le vert des Égouts, le trône au
  // fond de l'arche. Posée en « multiply » tout à la fin, sur le décor comme sur les personnages : le jour n'y passe jamais.
  // L'éclairage de nuit (la carte de lumière) n'arrive qu'au cœur de la nuit, quand les gens vont dormir.
  const night = () => window.WorldSky?.deepNight?.() ?? 0;
  const WARM = "255, 176, 96";
  const FLAME = "255, 214, 150";
  const MOON = "130, 160, 245";
  function glow(c, x, y, r, a, rgb, flat = 1) {
    c.save();
    c.translate(x, y);
    c.scale(1, flat);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${rgb}, ${a})`);
    g.addColorStop(0.5, `rgba(${rgb}, ${a * 0.42})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }
  let nightMap = null;
  function buildNightMap() {
    const canvas = document.createElement("canvas");
    canvas.width = 836;
    canvas.height = 471;
    const c = canvas.getContext("2d");
    c.scale(0.5, 0.5);
    c.fillStyle = "rgb(50, 48, 104)";
    c.fillRect(0, 0, 1672, 941);
    c.globalCompositeOperation = "lighter";
    // Les rais de lune : peints tout petits puis agrandis, leurs bords s'adoucissent tout seuls.
    const soft = document.createElement("canvas");
    soft.width = 209;
    soft.height = 118;
    const s = soft.getContext("2d");
    s.scale(0.125, 0.125);
    const pan = (points, y1, y2, a) => {
      const fill = s.createLinearGradient(0, y1, 0, y2);
      fill.addColorStop(0, `rgba(${MOON}, ${a})`);
      fill.addColorStop(1, `rgba(${MOON}, .03)`);
      s.fillStyle = fill;
      s.beginPath();
      points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.fill();
    };
    pan([[GRATE.x - 80, GRATE.y + 10], [GRATE.x + 80, GRATE.y + 10], [GRATE.x + 170, FLOOR], [GRATE.x - 110, FLOOR]], GRATE.y, FLOOR, 0.42);
    pan([[SKYLIGHT.x1, SKYLIGHT.y2 - 8], [SKYLIGHT.x2, SKYLIGHT.y2 - 8], [SKYLIGHT.x2 + 40, CELL.floor], [SKYLIGHT.x1 - 120, CELL.floor]], SKYLIGHT.y2, CELL.floor, 0.34);
    c.drawImage(soft, 0, 0, 1672, 941);
    // Les torches : le mur autour, le sol sous elles, leur cœur.
    TORCHES.forEach(([x, y], i) => {
      const k = i < 2 ? 0.68 : 1; // les deux de gauche s'additionnent
      glow(c, x, y - 10, 340, 0.56 * k, WARM);
      glow(c, x + 10, FLOOR - 40, 340, 0.6 * k, WARM, 0.5);
      glow(c, x, y - 18, 90, 0.8 * k, FLAME);
    });
    // La grille et la petite fenêtre gardent leur dehors.
    glow(c, GRATE.x, GRATE.y, 150, 0.5, MOON, 0.45);
    c.fillStyle = "rgb(205, 207, 190)";
    c.beginPath();
    c.arc((SKYLIGHT.x1 + SKYLIGHT.x2) / 2, SKYLIGHT.y1 + 47, 47, Math.PI, 0);
    c.lineTo(SKYLIGHT.x2, SKYLIGHT.y2);
    c.lineTo(SKYLIGHT.x1, SKYLIGHT.y2);
    c.fill();
    // La cellule : ce qu'il reste de la torche de droite, pour voir encore le prisonnier.
    glow(c, CELL.x1 + 340, CELL.floor - 90, 400, 0.36, WARM, 0.6);
    // Le vert des Égouts, le trône au fond de l'arche, un reflet sur l'or du coffre.
    glow(c, PIT.x, PIT.y - 6, 170, 0.5, "90, 230, 110", 0.42);
    glow(c, ARCH.x, ARCH.top + 75, 130, 0.55, WARM);
    glow(c, VAULT.x, VAULT.y, 210, 0.24, "255, 206, 110");
    // Les bords de la pièce et le soubassement tombent dans le noir.
    c.globalCompositeOperation = "multiply";
    const round = c.createRadialGradient(836, 470, 480, 836, 470, 1030);
    round.addColorStop(0, "rgb(255, 255, 255)");
    round.addColorStop(1, "rgb(150, 146, 186)");
    c.fillStyle = round;
    c.fillRect(0, 0, 1672, 941);
    const ground = c.createLinearGradient(0, FLOOR + 50, 0, 941);
    ground.addColorStop(0, "rgb(255, 255, 255)");
    ground.addColorStop(1, "rgb(116, 110, 150)");
    c.fillStyle = ground;
    c.fillRect(0, FLOOR + 50, 1672, 941 - FLOOR - 50);
    return canvas;
  }
  function paintNight(ctx, n) {
    if (n <= 0.01) return;
    nightMap ||= buildNightMap();
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = n;
    ctx.drawImage(nightMap, 0, 0, W, Maps.H);
    ctx.restore();
  }
  // Les flammes vivent par-dessus la carte de lumière : elles dansent, et le halo avec elles.
  function nightBloom(c, t, n) {
    if (n <= 0.01) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    TORCHES.forEach(([x, y], i) => glow(c, x + wind(t, i) * 4, y - 22, 130, 0.3 * n * flick(t, i), WARM));
    c.restore();
    // Une flamme ne s'assombrit pas : le feu repasse par-dessus le noir.
    TORCHES.forEach(([x, y], i) => fire(c, x, y + 4, t, i, 0.75 * n));
    c.save();
    c.globalCompositeOperation = "lighter";
    glow(c, PIT.x, PIT.y, 120, (0.12 + 0.05 * Math.sin(t * 1.3)) * n, "90, 230, 110", 0.2);
    c.restore();
  }

  // Devant les personnages : qui tombe dans l'oubliette passe derrière son bord ; la lueur des torches
  // les éclaire un peu ; puis la nuit, les éclats, les bulles et la flèche ↓.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const image = salle();
    onImage(ctx, (c) => {
      jailBars(c, image, t, crowd);
      if (image && crowd.some((p) => inPit(p.body))) {
        c.save();
        c.beginPath();
        c.ellipse(PIT.x, PIT.y, PIT.rx, PIT.ry, 0, Math.PI, 0, true);
        c.lineTo(PIT.x + PIT.rx, 941);
        c.lineTo(PIT.x - PIT.rx, 941);
        c.closePath();
        c.clip();
        cover(c, image, PIT.x - PIT.rx, PIT.y - 2, PIT.x + PIT.rx, 941);
        c.restore();
      }
      c.save();
      c.globalCompositeOperation = "screen";
      TORCHES.forEach(([x, y], i) => {
        const light = c.createRadialGradient(x, y + 40, 10, x, y + 40, 230);
        light.addColorStop(0, `rgba(255, 150, 60, ${0.15 * flick(t, i)})`);
        light.addColorStop(1, "rgba(255, 120, 40, 0)");
        c.fillStyle = light;
        c.fillRect(x - 230, y - 190, 460, 460);
      });
      c.restore();
    });
    const n = night();
    paintNight(ctx, n);
    window.WorldNoel?.lightInside?.(ctx, t, performance.now(), Maps.oubliettes, n);
    onImage(ctx, (c) => {
      nightBloom(c, t, n);
      drawBits(c, t, dt);
    });
    drawNotes(ctx, t);
    if (speech) bubble(ctx, speech.x, speech.y, speech.text, 1, { tail: true });
    useHint(ctx, t, crowd);
  }

  Maps.define({
    id: "oubliettes",
    name: "Les Oubliettes",
    // Le carnet (H) : ce qu'on peut faire ici.
    tips: [
      "Le levier, à droite de la cellule, ouvre la porte 10 secondes.",
      "↓ devant les barreaux : secoue-les, le prisonnier supplie.",
      "Gare au trou : qui tombe dedans finit dans les Égouts.",
      "↓ devant le coffre-fort : la salle des Kafpoints du Bon Roi. L'échelle remonte à l'Accueil.",
    ],
    indoor: true,
    art: { salle: "/assets/monde/oubliettes/salle.webp?v=1" },
    spawn: RESPAWN,
    surfaces,
    climbs,
    exits: [
      // ↓ devant le coffre-fort : on entre dans le Koffre, devant sa porte entrouverte.
      { to: "coffre", door: { x: P(VAULT.x), w: P(120), y: P(FLOOR) }, spawn: { x: 142, y: 548, d: 1 } },
      // En haut de l'échelle, par la grille du plafond : on ressort sur la grille de Kafville.
      { side: "top", x1: P(60), x2: P(165), y: P(LADDER.top) + 2, to: "kafville", spawn: { x: 101, y: 452, d: 1 } },
      // ↓ devant l'arche de la corniche : on monte à la Salle du trône, au pied de son escalier.
      { to: "trone", door: { x: P(ARCH.x), w: P(ARCH.x2 - ARCH.x1), y: CORNICHE.y1 }, spawn: { x: 77, y: 568, d: 1 } },
      // Au fond de l'oubliette : on est recraché dans les Égouts, par la cascade de droite.
      { side: "bottom", x1: P(PIT.x1), x2: P(PIT.x2), y: P(FLOOR + 80), to: "egouts", spawn: { x: 1132, y: 520, d: -1 } },
    ],
    // Où arrive qui a tapé « !prison » : dans la cellule.
    jailSpawn: { x: P(JAIL.spawn), y: P(CELL_FLOOR), d: 1 },
    onShare(o, s) { if (o === "jail") readJail(s); },
    shared(props) { readJail(props.jail?.s); },
    paintSky,
    animateSky,
    animate,
    animateFront,
  });
})();
