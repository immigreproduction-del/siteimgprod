/* Les Égouts — sous la rue des Toits. On y descend par la plaque d'égout de la rue (↓ dessus) : on arrive au pied
   de l'échelle, sous la grille ronde de gauche, et l'échelle ramène dans la rue. À droite, au bout de la passerelle
   haute, la grille de fer forgé devant les pierres roses mène aux Oubliettes (↓ devant elle : on remonte par
   l'oubliette) ; qui tombe dans l'oubliette, là-haut, est recraché ici par la cascade de droite.
   Le décor est une illustration (assets/monde/egouts/salle.webp) ; le canal est repeint par-dessus et tout ce qui
   bouge y est posé, réglé sur l'heure commune (le même chez tout le monde) :
   - le canal : le courant qui file de gauche à droite (trois nappes de reflets à leur vitesse, des stries, des
     bulles qui crèvent), l'écume et la bruine au pied des trois cascades, les reflets verts qui dansent sur les
     murs, les gouttes qui tombent des tuyaux ;
   - ce qui flotte : la baignoire, qui descend le courant jusque sous la cascade de droite puis remonte par les
     remous (on y monte, on s'y assoit), les planches et la bûche qui dérivent et repassent (on saute dessus), le
     canard et ses canetons qui tournent dans leur remous (on le pousse : il couine, il fait des ronds), des objets
     perdus qu'on repêche à la nage (ils filent dans le sac), et, de loin en loin, une rumeur d'alligator ;
   - les cascades changent de débit ; toutes les deux minutes et demie, quelqu'un tire la chasse, là-haut ;
   - la lumière : les rayons des deux grilles (les pas de la rue y passent en ombre, une voiture parfois), la vapeur
     de la plaque qui monte au rythme de celle de la rue, les lanternes qui grésillent, la lueur rose des Oubliettes ;
   - les habitants : des rats qui trottent sur la passerelle, sur le gros tuyau et le long de l'eau (l'un traverse à
     la nage), des yeux dans le noir des arches, des araignées qui descendent de leur toile, des mouches au caddie.
   Ce qui sert (↓, la flèche jaune le dit) :
   - la vanne rouge du gros tuyau : la cascade du milieu double de débit ; la vanne du tuyau de cuivre : la bouche
     d'aération d'en bas crache un geyser de vapeur, qui propulse jusqu'au tuyau du haut (toute seule, de temps en
     temps, elle souffle moins fort : jusqu'au gros tuyau) ;
   - l'affiche « PERDU », le panneau « BAIGNADE INTERDITE », la bouche d'aération (quelqu'un vit dedans) ;
   - s'asseoir (↓) : sur les rambardes, au bord de la passerelle, dans la baignoire, sur le gros tuyau au-dessus de la
     cascade, sur le caddie, sur la bride du tuyau gris, sur la marche de droite.
   Atterrir sur le gros tuyau le fait sonner ; nager sous une cascade, c'est la douche ; parler fait de l'écho.
   Le son (sound.js, ambiance « egouts ») : le canal, les cascades, les gouttes, les tuyaux qui gémissent, la rue.
   Chemins : passerelle de gauche → (au bout) gros tuyau → tuyau de cuivre vertical (on y grimpe) → tuyau de cuivre du
   milieu → tuyau du haut → haut du tuyau gris → passerelle de droite ; gros tuyau → coude → marche → passerelle de
   droite ; canal → rebords de briques → bas des tuyaux en U → gros tuyau (ou le jet de vapeur). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const A = window.Appartakaf;
  const { W, SIGN } = Maps;
  const { INK, seeded } = Ink;
  const KEY = window.WorldPhysics.KEY;
  const { TAU, clamp } = A;
  const Inv = () => window.WorldInventory;
  const ease = (v) => {
    const k = clamp(v, 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const salle = () => Maps.egouts?.img?.salle || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }
  // Recopie un morceau de l'illustration (x1, y1 → x2, y2), à sa place ou ailleurs (dx, dy).
  function cover(c, image, x1, y1, x2, y2, dx = x1, dy = y1) {
    const s = pixels(image);
    c.drawImage(image, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, dx, dy, x2 - x1, y2 - y1);
  }
  // Un bruitage placé dans le décor (coordonnées de l'image).
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);
  // Un tirage fixe (0 à 1) pour un numéro : le même chez tout le monde.
  const DRAWS = Array.from({ length: 4096 }, (_, i) => seeded(i * 9973 + 17)());
  const rnd = (n) => DRAWS[((Math.floor(n) % 4096) + 4096) % 4096];
  const hash = (text) => {
    let h = 7;
    for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  };
  const pick = (list, person, t, salt = 0) => list[(hash(person.id) + Math.floor(t / 2) + salt) % list.length];
  const talk = A.bubbles();
  const say = (key, x, y, text, t, extra) => talk.say(key, P(x), P(y), text, t, extra);

  // ---------- Calques peints une fois (halos, dégradés, textures d'eau) ----------
  // Tout ce qui est flou ou en dégradé est peint ici une seule fois, puis seulement recopié à chaque image
  // (Firefox n'aime ni les dégradés refaits à chaque image, ni shadowBlur).

  const made = new Map();
  function layer(key, w, h, draw, scale = 1) {
    let canvas = made.get(key);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      const c = canvas.getContext("2d");
      c.scale(scale, scale);
      draw(c, w, h);
      made.set(key, canvas);
    }
    return canvas;
  }
  // Un halo rond, du plein au transparent, de la couleur « r, g, b ».
  const halo = (rgb) => layer(`halo-${rgb}`, 96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.4, `rgba(${rgb}, .45)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  function glow(c, rgb, x, y, rx, ry, alpha) {
    if (alpha < 0.01) return;
    const was = c.globalAlpha;
    c.globalAlpha = was * Math.min(1, alpha);
    c.drawImage(halo(rgb), x - rx, y - ry, rx * 2, ry * 2);
    c.globalAlpha = was;
  }
  const WARM = "255, 178, 84";
  const GOLD = "255, 238, 150";
  const SLIME = "130, 255, 100";
  const MIST = "232, 255, 222";
  const PINK = "255, 140, 170";
  const DAY = "255, 240, 196";
  const NIGHT = "160, 190, 255";

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const WATER = 796;     // la surface du canal, là où l'on nage
  const BED = 884;       // le fond (au ras de la bordure de pierre de devant)
  const BACK = 743;      // là où l'eau touche le mur du fond
  const PIPE = 432;      // le dessus du gros tuyau vert
  const WALK_R = 395;    // la passerelle de droite
  const LADDER = { x1: 309, x2: 359, x: 334, top: 44 };
  const GRATES = [{ x: 390, y: 36, rx: 88, ry: 17 }, { x: 1118, y: 38, rx: 86, ry: 19 }];
  const GATE = { x: 1575, x1: 1528, x2: 1622, y1: 138, y2: 386 };
  const VENT = { x: 1171, y: 596 };
  const VALVES = [{ x: 765, y: 394, r: 31 }, { x: 990, y: 290, r: 28 }];
  const LANTERNS = [[178, 183], [590, 246], [62, 579], [1462, 211], [1595, 521]];

  // La passerelle de gauche (on n'en descend pas avec ↓ : la rambarde est devant), son bord, ses rambardes.
  const posterSpot = span(455, 526, 397, { keep: true });
  const walkLeft = [span(0, 248, 366, { keep: true }), ...path([[248, 366], [292, 397]], { keep: true }), span(292, 455, 397, { keep: true }), posterSpot];
  const walkEdge = span(526, 556, 397, { seat: true });
  const railLeft = span(14, 246, 304, { seat: true });
  const railMid = span(304, 522, 338, { seat: true });
  // Le gros tuyau vert : la vanne (↓ la tourne), un bout où l'on s'assoit au-dessus de la cascade, le coude.
  const pipeValve = span(728, 802, PIPE, { keep: true });
  const pipeSeat = span(802, 960, PIPE, { seat: true });
  const pipe = [span(556, 728, PIPE), pipeValve, pipeSeat, span(960, 1285, PIPE), ...path([[1285, PIPE], [1310, 436], [1332, 446], [1350, 462]])];
  // Les tuyaux de cuivre : celui de la vanne du bas, celui du milieu (sa vanne, ↓ dessus), celui du haut.
  const valveSpot = span(962, 1018, 311, { keep: true });
  const copper = [span(560, 726, 387), span(880, 962, 311), valveSpot, span(1018, 1143, 311), span(695, 1285, 181)];
  // À droite : le tuyau gris (sa bride, son sommet), la marche, la passerelle, les rambardes.
  const greyFlange = span(1342, 1415, 251, { seat: true });
  const step = span(1383, 1442, 411, { seat: true });
  const walkRight = span(1440, 1672, WALK_R, { keep: true });
  const railRight = path([[1393, 343], [1474, 316]], { seat: true });
  const railFar = span(1638, 1672, 288, { seat: true });
  // En bas : les rebords de briques au ras de l'eau (le panneau, la bouche d'aération), les blocs de pierre, le
  // bec du tuyau de la cascade de gauche, le bas des deux tuyaux en U, le caddie.
  const signSpot = span(655, 745, 694, { keep: true });
  const ventSpot = span(1138, 1206, 700, { keep: true });
  const cartTop = span(1284, 1394, 728, { seat: true });
  const low = [
    span(300, 655, 694), signSpot, span(745, 757, 694),
    span(975, 1138, 700), ventSpot, span(1206, 1260, 700),
    span(0, 125, 645), span(116, 172, 657), span(452, 586, 618), span(1012, 1125, 622),
    span(1573, 1672, 689), span(1609, 1672, 643), cartTop,
  ];
  // Le fond du canal.
  const bed = { x1: -40, x2: W + 40, y1: P(BED), y2: P(BED), solid: true };

  const climbs = [
    // L'échelle, jusqu'à la grille de la rue (en haut, on sort).
    { x1: P(LADDER.x1), x2: P(LADDER.x2), y1: P(LADDER.top), y2: P(397) + 2 },
    // Le tuyau de cuivre vertical, du gros tuyau jusqu'au tuyau du haut.
    { x1: P(856), x2: P(894), y1: P(181), y2: P(PIPE) + 2 },
  ];
  const SPAWN = { x: P(LADDER.x), y: P(397), d: 1 };
  const atGate = (body) => Math.abs(body.x / K - GATE.x) < 50 && Math.abs(body.y / K - WALK_R) < 30;

  // ---------- Ce qui flotte (la physique suit le courant, à l'heure commune) ----------

  // Ce que le courant emporte, de gauche à droite : parti de x0 à la vitesse v (px de l'image par seconde), il
  // ressort à droite et revient par la gauche, hors de l'écran.
  const MARGIN = 340;
  const LOOP = 1672 + MARGIN * 2;
  const drift = (x0, v, t) => ((((x0 + t * v) % LOOP) + LOOP) % LOOP) - MARGIN;
  const lapOf = (x0, v, t) => Math.floor((x0 + t * v) / LOOP);

  // La baignoire descend le courant jusque sous la cascade de droite, y tourne un moment, puis les remous du fond la
  // ramènent tout doucement : un aller-retour sans fin, toujours à l'écran (on peut y rester assis).
  const TUB = { from: 36, to: 1268, down: 58, wait: 7, up: 76 };
  const TUB_LAP = TUB.down + TUB.wait * 2 + TUB.up;
  const soft = (u) => u - Math.sin(TAU * u) / TAU;
  function tubAt(t) {
    const k = ((t % TUB_LAP) + TUB_LAP) % TUB_LAP;
    let u = 0;
    let dir = 0;
    if (k < TUB.down) { u = soft(k / TUB.down); dir = 1; } else if (k < TUB.down + TUB.wait) u = 1;
    else if (k < TUB.down + TUB.wait + TUB.up) { u = 1 - soft((k - TUB.down - TUB.wait) / TUB.up); dir = -1; }
    const x = TUB.from + (TUB.to - TUB.from) * u;
    const wild = flushing(t) ? 2.5 : 1;
    return { x, y: 2.2 * Math.sin(t * 1.6) * wild, tilt: 0.022 * Math.sin(t * 1.25) * wild + (dir ? 0 : 0.03 * Math.sin(t * 2.7)), dir };
  }
  // Son fond, en pente comme elle (la baignoire de l'image est à x 500).
  const tubDeck = { x1: P(536), y1: P(787), x2: P(748), y2: P(766), seat: true, move: (t) => { const at = tubAt(t); return [P(at.x - 500), P(at.y)]; } };

  // Les planches et la bûche : elles dérivent et repassent. deck : le dessus de la planche dans l'image ; at : sa
  // hauteur sur l'eau (juste au-dessus de la surface, pour qu'on tienne debout dessus).
  const RAFTS = [
    { piece: "plank1", x0: 120, v: 30, deck: 829, at: 790, bob: 2.4, phase: 0.3 },
    { piece: "plank2", x0: 1350, v: 37, deck: 806, at: 789, bob: 1.8, phase: 1.9 },
    { piece: "plank3", x0: 700, v: 26, deck: 815, at: 791, bob: 2.2, phase: 3.1 },
    { piece: "log", x0: 1900, v: 44, deck: 781, at: 792, bob: 1.5, phase: 4.4 },
  ];
  const raftDy = (raft, t) => raft.at - raft.deck + raft.bob * Math.sin(t * 1.9 + raft.phase) * (flushing(t) ? 2 : 1);

  // ---------- Les débits ----------
  // Chaque cascade respire toute seule ; ouvrir sa vanne la fait doubler ; toutes les deux minutes et demie,
  // quelqu'un tire la chasse là-haut et tout déborde un moment. La nuit, là-haut, on dort : moins de chasses
  // (une sur deux, une sur dix… selon WorldSky.bustle à l'heure de chacune).
  const FLUSH = 150;
  let flushMemo = { n: null, on: true };
  const flushOn = (n) => {
    if (flushMemo.n !== n) flushMemo = { n, on: seeded(n * 31 + 9)() < (window.WorldSky?.bustle(n * FLUSH) ?? 1) };
    return flushMemo.on;
  };
  const flushing = (t) => ((t % FLUSH) + FLUSH) % FLUSH < 9 && flushOn(Math.floor(t / FLUSH));
  const VALVE_TIME = 12;
  const surge = [-99, -99, -99];
  function flowOf(i, t) {
    let f = 1 + 0.16 * Math.sin(t * (0.31 + i * 0.07) + i * 2.1) + 0.07 * Math.sin(t * 1.7 + i);
    const k = ((t % FLUSH) + FLUSH) % FLUSH;
    if (k < 9 && flushOn(Math.floor(t / FLUSH))) f += 0.9 * Math.min(1, k / 1.2) * Math.min(1, (9 - k) / 2.5);
    const age = t - (surge[i] - VALVE_TIME);
    if (age > 0 && t < surge[i]) f += 0.85 * Math.min(1, age / 0.8) * Math.min(1, (surge[i] - t) / 2);
    return f;
  }

  // La bouche d'aération souffle toute seule de temps en temps (jusqu'au gros tuyau), et longtemps, bien plus
  // fort, quand on tourne la vanne du cuivre (jusqu'au tuyau du haut).
  let ventBoost = -99;
  let clock = 0;
  const ventOn = (t) => ((t + 3.1) % 9) < 1.2 || t < ventBoost;
  const launchers = [{
    x1: P(VENT.x - 30), x2: P(VENT.x + 30), y1: P(560), y2: P(703), active: ventOn,
    get power() { return clock < ventBoost ? 1350 : 820; },
  }];

  const surfaces = [
    ...walkLeft, walkEdge, railLeft, railMid,
    ...pipe, ...copper,
    greyFlange, span(1352, 1405, 176), step, walkRight, ...railRight, railFar,
    ...low, bed,
    tubDeck,
  ];
  for (const raft of RAFTS) {
    raft.surface = null;   // posée plus bas, une fois les morceaux d'image connus
  }

  // ---------- Les morceaux de l'illustration qui bougent ----------
  // La baignoire, le canard, les planches, la bûche et le caddie sont dans l'image ; le canal est repeint par-dessus
  // et eux sont redessinés là où le courant les a menés. Découpés une fois à la finesse du fichier, le long de leur
  // contour ; l'eau qu'on voit autour ou à travers (le caddie) devient transparente.
  const PIECES = {
    tub: { box: [500, 714, 792, 820], outline: [[502, 769], [510, 757], [545, 748], [575, 742], [620, 736], [650, 732], [690, 727], [725, 721], [762, 718], [782, 724], [784, 743], [772, 753], [765, 782], [761, 806], [754, 820], [528, 820], [520, 791], [512, 780], [503, 777]] },
    duck: { box: [940, 775, 1012, 823], outline: [[942, 797], [949, 788], [957, 780], [967, 776], [979, 777], [988, 786], [990, 797], [987, 804], [996, 800], [1006, 796], [1011, 807], [1010, 818], [1004, 823], [949, 823], [946, 812], [949, 806], [942, 804]] },
    plank1: { box: [57, 812, 173, 858], outline: [[58, 836], [148, 814], [159, 816], [172, 840], [163, 854], [86, 858], [59, 854]] },
    plank2: { box: [311, 792, 433, 824], outline: [[312, 814], [385, 800], [400, 793], [421, 796], [432, 811], [429, 824], [313, 824]] },
    plank3: { box: [1509, 803, 1605, 842], outline: [[1510, 822], [1517, 808], [1593, 804], [1604, 821], [1602, 841], [1512, 842]] },
    log: { box: [1089, 767, 1177, 802], outline: [[1090, 791], [1097, 773], [1112, 768], [1127, 774], [1173, 787], [1176, 798], [1091, 802]] },
    cart: { box: [1192, 704, 1414, 820], outline: [[1196, 812], [1196, 769], [1271, 753], [1278, 732], [1295, 715], [1319, 715], [1323, 727], [1369, 719], [1380, 711], [1393, 714], [1409, 719], [1413, 734], [1399, 749], [1385, 800], [1377, 819], [1196, 819]] },
  };
  // La baignoire vue de devant (sous le rebord) : redessinée par-dessus qui est assis dedans.
  const TUB_LIP = [[498, 771], [575, 762], [650, 754], [725, 744], [794, 736], [794, 824], [498, 824]];
  let cut = null;
  function pieces(image) {
    if (cut?.image === image) return cut;
    const next = { image };
    const s = pixels(image);
    const piece = (box, clipTo, draw) => {
      const [x1, y1, x2, y2] = box;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil((x2 - x1) * s);
      canvas.height = Math.ceil((y2 - y1) * s);
      const c = canvas.getContext("2d");
      c.scale(s, s);
      c.translate(-x1, -y1);
      if (clipTo) {
        c.beginPath();
        clipTo.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.clip();
      }
      draw(c);
      return { canvas, c, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    };
    for (const [id, def] of Object.entries(PIECES)) {
      const p = piece(def.box, def.outline, (c) => cover(c, image, ...def.box));
      try { unwater(p.c, p.canvas.width, p.canvas.height); } catch {}
      delete p.c;
      next[id] = p;
    }
    const front = piece(PIECES.tub.box, TUB_LIP, (c) => c.drawImage(next.tub.canvas, next.tub.x, next.tub.y, next.tub.w, next.tub.h));
    delete front.c;
    next.tubFront = front;
    cut = next;
    return cut;
  }
  // L'eau verte devient transparente (bien plus verte que rouge, et que bleue) ; la mousse, la rouille et le
  // plastique restent.
  function unwater(c, w, h) {
    const data = c.getImageData(0, 0, w, h);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = d[i + 1];
      const green = g - d[i];
      if (green > 55 && g - d[i + 2] > 12) d[i + 3] = Math.round(d[i + 3] * clamp(1 - (green - 55) / 25, 0, 1));
    }
    c.putImageData(data, 0, 0);
  }
  // Un morceau redessiné décalé de (dx, dy), penché de tilt autour du milieu de sa ligne de flottaison.
  function drawPiece(c, p, dx, dy, tilt = 0, flip = false, scale = 1) {
    c.save();
    c.translate(p.x + p.w / 2 + dx, p.y + p.h + dy);
    if (tilt) c.rotate(tilt);
    if (flip || scale !== 1) c.scale(flip ? -scale : scale, scale);
    c.drawImage(p.canvas, -p.w / 2, -p.h, p.w, p.h);
    c.restore();
  }

  // Les radeaux deviennent des sols mobiles (un peu plus étroits que le dessin, pour ne pas tenir sur le vide).
  for (const raft of RAFTS) {
    const [x1, , x2] = PIECES[raft.piece].box;
    raft.x1 = x1;
    raft.w = x2 - x1;
    raft.surface = { x1: P(x1 + 8), x2: P(x2 - 8), y1: P(raft.deck), y2: P(raft.deck), move: (t) => [P(drift(raft.x0, raft.v, t) - x1), P(raftDy(raft, t))] };
    surfaces.push(raft.surface);
  }
  const SEATS = [walkEdge, railLeft, railMid, pipeSeat, greyFlange, step, ...railRight, railFar, cartTop, tubDeck];

  // ---------- Le canal ----------

  const TOP = BACK - 6;    // le haut des calques d'eau
  const FOOT = 892;        // leur bas (la bordure de pierre est redessinée par-dessus)
  const edgeY = (x, t) => BACK + 1.5 * Math.sin(x * 0.031 - t * 2.1) + 1 * Math.sin(x * 0.087 + t * 3.4);

  // Les trois cascades : leur nappe (contour), le haut de la chute et le pied, où l'écume bout.
  const CASCADES = [
    { x1: 160, x2: 270, top: 646, base: 745, shape: [[160, 645], [245, 644], [259, 652], [268, 672], [271, 746], [183, 746], [177, 704], [167, 667]] },
    { x1: 812, x2: 916, top: 630, base: 741, shape: [[811, 640], [815, 630], [913, 630], [917, 640], [917, 742], [811, 742]] },
    { x1: 1422, x2: 1553, top: 648, base: 749, shape: [[1553, 650], [1540, 645], [1470, 651], [1445, 661], [1431, 682], [1423, 750], [1515, 750], [1517, 703], [1531, 669]] },
  ];
  const outline = (c, points) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };

  // Le fond de l'eau : vert lumineux contre le mur, plus profond au milieu, jaune-vert devant ; une flaque de
  // lumière au pied de chaque cascade, les reflets orange des lanternes.
  const waterBase = () => layer("water", 1672, FOOT - TOP, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    [[0, "#52c646"], [0.1, "#2aa63e"], [0.3, "#168e48"], [0.58, "#147e3c"], [0.8, "#2f8c31"], [1, "#4f9a2a"]].forEach(([k, color]) => g.addColorStop(k, color));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (const cas of CASCADES) {
      const r = (cas.x2 - cas.x1) * 1.4;
      c.save();
      c.translate((cas.x1 + cas.x2) / 2, cas.base - TOP + 8);
      c.scale(1, 0.3);
      const pool = c.createRadialGradient(0, 0, 0, 0, 0, r);
      pool.addColorStop(0, "rgba(206, 255, 120, .8)");
      pool.addColorStop(0.5, "rgba(120, 230, 70, .32)");
      pool.addColorStop(1, "rgba(80, 200, 60, 0)");
      c.fillStyle = pool;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
    }
    for (const [x] of LANTERNS) {
      c.save();
      c.translate(x, 46);
      c.scale(0.45, 1);
      const r = 70;
      const warm = c.createRadialGradient(0, 0, 0, 0, 0, r);
      warm.addColorStop(0, "rgba(255, 190, 80, .34)");
      warm.addColorStop(1, "rgba(255, 190, 80, 0)");
      c.fillStyle = warm;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
    }
  }, 0.5);

  // Les nappes de reflets : trois bandes (au fond, au milieu, devant), chacune une texture qui se répète sur toute la
  // largeur et file à sa vitesse — plus lente au fond, plus rapide devant.
  const STRIPS = [
    { y1: BACK - 2, y2: 780, v: 16, n: 90, h: [1.4, 3], w: [10, 44], seed: 11 },
    { y1: 772, y2: 832, v: 27, n: 80, h: [2.4, 5], w: [16, 66], seed: 23 },
    { y1: 824, y2: FOOT, v: 40, n: 62, h: [3.6, 7.5], w: [24, 92], seed: 37 },
  ];
  const strip = (i) => layer(`strip-${i}`, 1672, STRIPS[i].y2 - STRIPS[i].y1, (c, w, h) => {
    const S = STRIPS[i];
    const r = seeded(S.seed);
    for (let k = 0; k < S.n; k += 1) {
      const x = r() * w;
      const y = 2 + r() * (h - 4);
      const bw = S.w[0] + r() * (S.w[1] - S.w[0]);
      const bh = S.h[0] + r() * (S.h[1] - S.h[0]);
      const kind = r();
      for (const dx of [-w, 0, w]) {
        const cx = x + dx;
        if (cx + bw < 0 || cx - bw > w) continue;
        c.beginPath();
        if (kind < 0.78) {
          c.ellipse(cx, y, bw / 2, bh / 2, 0, 0, TAU);
          c.fillStyle = kind < 0.42 ? "rgba(98, 214, 70, .7)" : kind < 0.66 ? "rgba(170, 236, 70, .72)" : "rgba(232, 255, 168, .85)";
          if (kind >= 0.66) c.ellipse(cx, y, bw / 4, bh / 4, 0, 0, TAU);
          c.fill();
        } else {
          // Une ride sombre : un croissant.
          c.moveTo(cx - bw / 2, y);
          c.quadraticCurveTo(cx, y + bh * 0.9, cx + bw / 2, y);
          c.quadraticCurveTo(cx, y + bh * 0.35, cx - bw / 2, y);
          c.fillStyle = "rgba(8, 84, 40, .55)";
          c.fill();
        }
      }
    }
  }, 1.5);
  // Une nappe à l'heure t : la texture décalée (et répétée), en tranches qui ondulent un peu.
  function drawStrip(c, i, t, wavy = true) {
    const S = STRIPS[i];
    const tex = strip(i);
    const h = S.y2 - S.y1;
    const sw = tex.width / 1672;
    const off = (((t * S.v) % 1672) + 1672) % 1672;
    const cut = wavy ? 9 : h;
    for (let y = 0; y < h; y += cut) {
      const hh = Math.min(cut, h - y);
      const dx = wavy ? 2.2 * Math.sin((S.y1 + y) * 0.19 - t * 2.6 + i) : 0;
      c.drawImage(tex, 0, y * sw, tex.width, hh * sw, off + dx, S.y1 + y, 1672, hh);
      c.drawImage(tex, 0, y * sw, tex.width, hh * sw, off + dx - 1672, S.y1 + y, 1672, hh);
    }
  }
  // La lueur du canal qui monte sur le mur du fond.
  const wallGlow = () => layer("wall-glow", 1672, 150, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, "rgba(120, 255, 100, .32)");
    g.addColorStop(0.5, "rgba(120, 255, 100, .1)");
    g.addColorStop(1, "rgba(120, 255, 100, 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, 0.25);

  // Les ronds dans l'eau (gouttes, canard, plongeons) : x, y, quand, taille.
  const rings = [];
  const ring = (x, y, t, size = 1) => {
    rings.push({ x, y, at: t, size });
    if (rings.length > 60) rings.shift();
  };

  // Le canal entier : le fond, les nappes qui filent, les stries du courant, les bulles, le bord contre le mur.
  function canal(c, t) {
    c.save();
    c.beginPath();
    c.moveTo(-10, FOOT);
    for (let x = -10; x <= 1690; x += 14) c.lineTo(x, edgeY(x, t));
    c.lineTo(1690, FOOT);
    c.closePath();
    c.clip();
    c.drawImage(waterBase(), 0, TOP, 1672, FOOT - TOP);
    for (let i = 0; i < STRIPS.length; i += 1) drawStrip(c, i, t);

    // Le courant : des stries claires, plus vives et plus rapides devant.
    c.lineCap = "round";
    for (let lane = 0; lane < 3; lane += 1) {
      const v = [62, 98, 145][lane];
      c.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const n = lane * 50 + i;
        const x = drift(rnd(n) * LOOP, v * (0.8 + rnd(n + 5) * 0.4), t);
        const y = [752, 790, 846][lane] + rnd(n + 1) * [22, 36, 34][lane] + 1.2 * Math.sin(t * 3 + n);
        const len = (14 + rnd(n + 2) * 34) * (0.7 + lane * 0.3);
        c.moveTo(x, y);
        c.quadraticCurveTo(x + len / 2, y - 2, x + len, y);
      }
      c.lineWidth = 1.1 + lane * 0.7;
      c.strokeStyle = `rgba(222, 255, 176, ${0.3 + lane * 0.1})`;
      c.stroke();
    }

    // Les bulles qui remontent et crèvent (à un endroit différent à chaque fois).
    for (let i = 0; i < 12; i += 1) {
      const period = 3 + rnd(i + 300) * 5;
      const run = t + rnd(i + 301) * period;
      const lap = Math.floor(run / period);
      const k = (run - lap * period) / period;
      const x = rnd(i * 7 + lap * 13) * 1672 + k * 20;
      const y = 762 + rnd(i * 5 + lap * 3) * 108;
      c.beginPath();
      if (k < 0.82) {
        c.arc(x, y, 1.5 + k * 4.5, 0, TAU);
        c.fillStyle = "rgba(190, 255, 140, .55)";
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = "rgba(16, 70, 30, .5)";
        c.stroke();
      } else {
        const p = (k - 0.82) / 0.18;
        c.ellipse(x, y, 5 + p * 14, 1.5 + p * 3.5, 0, 0, TAU);
        c.lineWidth = 1.3;
        c.strokeStyle = `rgba(220, 255, 180, ${0.6 * (1 - p)})`;
        c.stroke();
      }
    }

    // Les ronds.
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      const age = t - r.at;
      if (age > 1.6 || age < -1) { rings.splice(i, 1); continue; }
      if (age < 0) continue;
      const k = age / 1.6;
      c.beginPath();
      c.ellipse(r.x, r.y, (6 + k * 34) * r.size, (2 + k * 7) * r.size, 0, 0, TAU);
      c.lineWidth = 1.6;
      c.strokeStyle = `rgba(226, 255, 190, ${0.75 * (1 - k)})`;
      c.stroke();
    }
    c.restore();

    // Le bord, contre le mur : un liseré clair qui clapote, une ombre juste dessous.
    c.beginPath();
    for (let x = -10; x <= 1690; x += 14) (x === -10 ? c.moveTo(x, edgeY(x, t)) : c.lineTo(x, edgeY(x, t)));
    c.lineWidth = 2.2;
    c.strokeStyle = "rgba(184, 255, 130, .75)";
    c.stroke();
    c.beginPath();
    for (let x = -10; x <= 1690; x += 14) (x === -10 ? c.moveTo(x, edgeY(x, t) + 3.5) : c.lineTo(x, edgeY(x, t) + 3.5));
    c.lineWidth = 1.6;
    c.strokeStyle = "rgba(10, 70, 34, .35)";
    c.stroke();
  }

  // ---------- Les cascades ----------

  function cascades(c, t) {
    CASCADES.forEach((cas, i) => {
      const f = flowOf(i, t);
      const cx = (cas.x1 + cas.x2) / 2;
      const w = cas.x2 - cas.x1;
      const h = cas.base - cas.top;
      // La lueur verte sur le mur et dans l'arche.
      c.save();
      c.globalCompositeOperation = "lighter";
      glow(c, SLIME, cx, cas.base - 50, w * 1.5, 110, 0.14 * f);
      c.restore();
      // Quand ça déborde : une nappe plus large par-dessus, et le trop-plein qui gicle en gerbes de chaque côté.
      if (f > 1.05) {
        const over = Math.min(1, f - 1);
        c.save();
        c.translate(cx, cas.top);
        c.scale(1 + over * 0.45, 1);
        c.translate(-cx, -cas.top);
        outline(c, cas.shape);
        c.fillStyle = `rgba(120, 245, 90, ${0.5 * over})`;
        c.fill();
        c.restore();
        c.save();
        c.lineCap = "round";
        c.globalAlpha = over;
        for (const [color, width] of [["rgba(120, 245, 90, .75)", 6], ["rgba(236, 255, 196, .9)", 2.2]]) {
          c.beginPath();
          for (let k = 0; k < 6; k += 1) {
            const side = k % 2 ? 1 : -1;
            const reach = (18 + (k >> 1) * 16 + 6 * Math.sin(t * 9 + k)) * over;
            const x = side < 0 ? cas.x1 + 6 : cas.x2 - 6;
            c.moveTo(x, cas.top + 4);
            c.quadraticCurveTo(x + side * reach * 1.2, cas.top - 10 * over, x + side * reach * 1.8, cas.base);
          }
          c.lineWidth = width * (0.5 + over * 0.5);
          c.strokeStyle = color;
          c.stroke();
        }
        c.restore();
      }
      // L'eau qui tombe : des filets clairs qui descendent vite dans la nappe.
      c.save();
      outline(c, cas.shape);
      c.clip();
      c.lineCap = "round";
      const speed = 260 + 90 * f;
      for (const [color, width, count, seed] of [["rgba(200, 255, 140, .5)", 3.2, 9, 0], ["rgba(246, 255, 222, .75)", 1.4, 8, 40]]) {
        c.beginPath();
        for (let k = 0; k < count; k += 1) {
          const n = i * 100 + seed + k;
          const x = cas.x1 + ((k + 0.5) / count) * w + 3 * Math.sin(t * 2 + n);
          const len = 18 + rnd(n) * 30;
          const y = cas.top - len + ((t * speed + rnd(n + 1) * (h + len)) % (h + len));
          c.moveTo(x, y);
          c.lineTo(x + 1, y + len);
        }
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke();
      }
      // Le haut de la chute, qui brille et frémit.
      c.beginPath();
      c.moveTo(cas.x1, cas.top + 4 + Math.sin(t * 5 + i));
      c.quadraticCurveTo(cx, cas.top - 1 + Math.sin(t * 7 + i) * 1.5, cas.x2, cas.top + 6 + Math.sin(t * 6 + i));
      c.lineWidth = 3;
      c.strokeStyle = "rgba(236, 255, 196, .7)";
      c.stroke();
      c.restore();
      foam(c, cas, f, t, i);
    });
  }

  // L'écume au pied : des bouillons crème qui gonflent et retombent, des gouttes projetées, de la bruine.
  function foam(c, cas, f, t, i) {
    const w = cas.x2 - cas.x1 + 50 + 90 * (f - 1);
    const x0 = (cas.x1 + cas.x2) / 2 - w / 2;
    for (const [color, scale] of [["rgba(242, 248, 206, .94)", 1], ["rgba(255, 255, 255, .85)", 0.55]]) {
      c.beginPath();
      for (let k = 0; k < 15; k += 1) {
        const u = (k + 0.5) / 15;
        const puff = 0.5 + 0.5 * Math.sin(t * (5 + rnd(i * 40 + k) * 4) + k * 2.1);
        const r = (4 + 7 * Math.sin(u * Math.PI)) * (0.7 + 0.5 * puff) * (0.75 + 0.35 * f) * scale;
        const x = x0 + u * w + 3 * Math.sin(t * 2.3 + k * 1.7);
        const y = cas.base + 1 - r * 0.45 + 2.5 * Math.sin(t * 3.1 + k) - (scale < 1 ? r * 0.5 : 0);
        c.moveTo(x + r * 1.35, y);
        c.ellipse(x, y, r * 1.35, r, 0, 0, TAU);
      }
      c.fillStyle = color;
      c.fill();
    }
    // Les gouttes projetées.
    c.fillStyle = "rgba(230, 255, 200, .85)";
    c.beginPath();
    const drops = 10 + Math.round(clamp(f - 1, 0, 1) * 14);
    for (let k = 0; k < drops; k += 1) {
      const n = i * 60 + k;
      const age = (t * (1.1 + rnd(n) * 0.6) + rnd(n + 1)) % 1;
      const vx = (rnd(n + 2) - 0.5) * 120 * f;
      const vy = 90 + rnd(n + 3) * 70 * f;
      const x = (cas.x1 + cas.x2) / 2 + (rnd(n + 4) - 0.5) * (cas.x2 - cas.x1) + vx * age;
      const y = cas.base - vy * age + 260 * age * age;
      const r = 1.6 + rnd(n + 5) * 1.6;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU);
    }
    c.fill();
    // La bruine qui monte.
    for (let k = 0; k < 3; k += 1) {
      const age = (t * 0.22 + k / 3 + i * 0.13) % 1;
      const r = 30 + age * 40;
      glow(c, MIST, (cas.x1 + cas.x2) / 2 + Math.sin(t * 0.6 + k * 2) * 20, cas.base - 8 - age * 60, r * 1.4, r, 0.22 * Math.sin(age * Math.PI) * f);
    }
  }

  // ---------- Ce qui flotte ----------

  // Les ronds et l'ombre d'un objet posé sur l'eau, à sa ligne de flottaison (pas quand on redessine seulement
  // les objets par-dessus l'eau d'un nageur : bare).
  let bare = false;
  function wake(c, x, y, w, t, moving) {
    if (bare) return;
    c.beginPath();
    c.ellipse(x, y, w * 0.56, 4.5, 0, 0, TAU);
    c.fillStyle = "rgba(6, 52, 24, .28)";
    c.fill();
    const k = (t * 0.8 + x * 0.003) % 1;
    c.beginPath();
    c.ellipse(x, y + 1, w * (0.52 + k * 0.25), 4 + k * 4, 0, 0, TAU);
    c.lineWidth = 1.5;
    c.strokeStyle = `rgba(226, 255, 190, ${0.55 * (1 - k)})`;
    c.stroke();
    if (moving) {
      // Le sillage, derrière (le courant va à droite).
      c.beginPath();
      c.moveTo(x - w * 0.45, y);
      c.quadraticCurveTo(x - w * 0.75, y - 3, x - w * 1.05, y - 6);
      c.moveTo(x - w * 0.45, y + 2);
      c.quadraticCurveTo(x - w * 0.75, y + 6, x - w * 1.05, y + 10);
      c.lineWidth = 1.4;
      c.strokeStyle = "rgba(226, 255, 190, .45)";
      c.stroke();
    }
  }

  function floating(c, t, crowd, bits) {
    // Les planches et la bûche.
    for (const raft of RAFTS) {
      const p = bits[raft.piece];
      const x = drift(raft.x0, raft.v, t);
      if (x > 1700 || x + raft.w < -30) continue;
      const dy = raftDy(raft, t);
      const tilt = 0.03 * Math.sin(t * 1.3 + raft.phase);
      wake(c, x + raft.w / 2, p.y + p.h + dy - 2, raft.w, t, true);
      drawPiece(c, p, x - raft.x1, dy, tilt);
    }
    duckling(c, t, bits);
    lostThings(c, t, crowd);
    // La baignoire.
    const tub = tubAt(t);
    const p = bits.tub;
    wake(c, tub.x + 145, 814 + tub.y, 250, t, tub.dir > 0);
    drawPiece(c, p, tub.x - 500, tub.y, tub.tilt);
  }

  // ---------- Le canard et ses canetons ----------
  // Ils tournent dans leur remous, au milieu du canal. Pousser le canard (à la nage, ou en marchant dans l'eau
  // dessus) l'envoie glisser : il couine, fait des ronds, et revient à sa place en barbotant.
  const DUCK = { x: 975, spot: 806 };
  const duck = { push: 0, speed: 0, lastT: 0, squeaked: -9 };
  const duckBase = (t) => {
    const a = t * 0.19;
    return { x: DUCK.x + 70 * Math.sin(a), y: 3 * Math.cos(a * 2), vx: 70 * 0.19 * Math.cos(a) };
  };
  function duckAt(t) {
    const b = duckBase(t);
    const x = clamp(b.x + duck.push, 330, 1520);
    return { x, y: b.y, d: b.vx + duck.speed >= 0 ? 1 : -1 };
  }
  function pushDuck(t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - duck.lastT));
    duck.lastT = t;
    const here = duckAt(t);
    for (const person of crowd) {
      const b = person.body;
      if (b.y / K < WATER - 30 || b.climb) continue;
      const dx = here.x - b.x / K;
      if (Math.abs(dx) > 34) continue;
      duck.speed += Math.sign(dx || 1) * 260 * dt * 6;
      if (t - duck.squeaked > 0.7) {
        duck.squeaked = t;
        sfx("pouet", here.x, DUCK.spot, 0.8);
        ring(here.x, DUCK.spot + 12, t, 1.2);
        ring(here.x, DUCK.spot + 12, t + 0.25, 0.8);
        if (person.isMe || Math.random() < 0.5) say("duck", here.x, DUCK.spot - 60, ["Pouet.", "POUET !", "Coin coin. Pouet.", "Il n'aime pas qu'on le pousse."][Math.floor(t * 7) % 4], t, { dur: 1.6 });
      }
    }
    // La rumeur approche : il file à l'autre bout, en couinant.
    const g = gatorAt(t);
    if (g && g.up > 0.5 && Math.abs(g.x - here.x) < 170) {
      duck.speed += Math.sign(here.x - g.x || 1) * 520 * dt;
      if (t - duck.squeaked > 1.2) {
        duck.squeaked = t;
        sfx("pouet", here.x, DUCK.spot, 0.6);
      }
    }
    // Il glisse, freine, et le remous le ramène.
    duck.speed = clamp(duck.speed, -300, 300);
    duck.speed += (-duck.push * 0.35 - duck.speed * 1.4) * dt;
    duck.push += duck.speed * dt;
    // Il fait des ronds en barbotant.
    if (Math.floor(t / 2.3) !== Math.floor((t - dt) / 2.3)) ring(here.x, DUCK.spot + 12, t, 0.7);
  }
  function duckling(c, t, bits) {
    const p = bits.duck;
    // Les canetons suivent, un peu en retard.
    for (const [lag, scale, back] of [[1.6, 0.46, 52], [3, 0.42, 92]]) {
      const b = duckAt(t - lag);
      const x = b.x - b.d * back * 0.4;
      const y = DUCK.spot + 9 + b.y + Math.sin(t * 5 + lag) * 1.2;
      wake(c, x, y + 4, 30, t, false);
      c.save();
      c.translate(x, y + 4);
      c.rotate(Math.sin(t * 4 + lag) * 0.06);
      c.scale(b.d > 0 ? -scale : scale, scale);
      c.drawImage(p.canvas, -p.w / 2, -p.h, p.w, p.h);
      c.restore();
    }
    const here = duckAt(t);
    const y = here.y + Math.sin(t * 3.3) * 1.4;
    wake(c, here.x, DUCK.spot + 14 + y, 66, t, Math.abs(duck.speed) > 30);
    // Le dessin regarde à gauche : on le retourne quand il nage vers la droite.
    drawPiece(c, p, here.x - (p.x + p.w / 2), y, Math.sin(t * 2.4) * 0.05 + clamp(duck.speed / 900, -0.2, 0.2), here.d > 0);
  }

  // ---------- Les objets perdus ----------
  // De loin en loin, quelque chose dérive : une canette encore fermée, une petite bouteille, une boîte de conserve…
  // On le repêche en nageant dessus : il file dans le sac (une fois toutes les 10 min : sinon, c'était vide).
  const LOST = [{ x0: 0, v: 33, lane: 812 }, { x0: 820, v: 41, lane: 830 }, { x0: 1500, v: 29, lane: 800 }];
  const FOUND = ["cola", "the-glace", "eau-s", "conserve", "bonbons", "jus-orange"];
  const PECHE = "monde-egouts-peche";
  const PECHE_EVERY = 10 * 60 * 1000;
  const fished = new Map();
  const icons = new Map();
  const iconOf = (id) => {
    if (!icons.has(id)) icons.set(id, Inv()?.icon?.(id, 64) || null);
    return icons.get(id);
  };
  function lostAt(slot, t) {
    const lost = LOST[slot];
    const lap = lapOf(lost.x0, lost.v, t);
    if ((lap + slot) % 2) return null;
    if (fished.has(`${slot}-${lap}`)) return null;
    return { x: drift(lost.x0, lost.v, t), y: lost.lane, item: FOUND[(lap * 7 + slot * 3) % FOUND.length], key: `${slot}-${lap}` };
  }
  function lostThings(c, t, crowd) {
    for (let slot = 0; slot < LOST.length; slot += 1) {
      const thing = lostAt(slot, t);
      if (!thing || thing.x < -40 || thing.x > 1712) continue;
      const image = iconOf(thing.item);
      wake(c, thing.x, thing.y + 2, 34, t, false);
      if (!image) continue;
      c.save();
      c.translate(thing.x, thing.y + Math.sin(t * 2.2 + slot) * 2);
      c.rotate(-0.9 + Math.sin(t * 1.3 + slot * 2) * 0.25);
      c.drawImage(image, -15, -22, 30, 30);
      c.restore();
      // Un petit éclat de temps en temps, pour qu'on le remarque.
      if ((t * 0.7 + slot) % 2 < 0.25) window.Props?.sparkle(c, thing.x + 10, thing.y - 18, 5 + Math.sin(t * 20) * 2);
      for (const person of crowd) {
        const b = person.body;
        if (b.y / K < WATER - 8 || Math.abs(b.x / K - thing.x) > 28) continue;
        fish(person, thing, t);
        break;
      }
    }
  }
  function fish(person, thing, t) {
    fished.set(thing.key, t);
    if (fished.size > 30) fished.delete(fished.keys().next().value);
    const x = person.body.x / K;
    sfx("plop", x, WATER, 0.7);
    ring(x, WATER + 14, t, 1.3);
    burst("drop", x, WATER, 6, t, { spread: 30, up: 160 });
    const name = Inv()?.products?.[thing.item]?.name?.toLowerCase() || "un truc";
    if (!person.isMe) {
      say(`fish-${person.id}`, x, person.body.y / K - 150, `Repêché : ${name}.`, t, { dur: 2.2 });
      return;
    }
    let last = 0;
    try { last = Number(localStorage.getItem(PECHE)) || 0; } catch {}
    if (Date.now() - last < PECHE_EVERY || !Inv()?.give) {
      say(`fish-${person.id}`, x, person.body.y / K - 150, "Vide. Dommage.", t, { dur: 2 });
      return;
    }
    const refused = Inv().give(thing.item);
    if (refused) {
      say(`fish-${person.id}`, x, person.body.y / K - 150, refused, t, { dur: 2.4 });
      return;
    }
    try { localStorage.setItem(PECHE, String(Date.now())); } catch {}
    sfx("chime", x, WATER, 0.5);
    say(`fish-${person.id}`, x, person.body.y / K - 150, `Repêché : ${name}. Dans le sac.`, t, { dur: 2.6 });
  }

  // ---------- La rumeur ----------
  // Toutes les 3 min 30, quelque chose remonte le courant : deux yeux, des bosses, un sillage en V… puis plonge.
  // Qui nage trop près entend « CLAC ».
  const GATOR = 210;
  const gator = { lap: -1, chomp: -99, near: null };
  function gatorAt(t) {
    const lap = Math.floor(t / GATOR);
    const k = t - lap * GATOR;
    if (k > 15) return null;
    const dir = lap % 2 ? 1 : -1;
    const from = dir < 0 ? 1350 + rnd(lap) * 200 : 250 + rnd(lap) * 200;
    const x = from + dir * clamp((k - 1.5) / 10.5, 0, 1) * (700 + rnd(lap + 1) * 250);
    const up = ease((k - 1.4) / 0.9) * (1 - ease((k - 12) / 1.4));
    const early = gator.lap === lap && t - gator.chomp > 1.2 ? 0 : 1;
    return { lap, k, dir, x, up: up * early, y: 820 + rnd(lap + 2) * 18 };
  }
  function rumour(c, t, crowd) {
    const g = gatorAt(t);
    if (!g) return;
    // Les bulles avant qu'il remonte, et quand il replonge.
    if (g.k < 1.6 || (g.k > 12 && g.k < 14)) {
      c.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (t * 2.2 + i / 6) % 1;
        c.moveTo(g.x + (rnd(g.lap * 9 + i) - 0.5) * 40 + 3, g.y - a * 10);
        c.arc(g.x + (rnd(g.lap * 9 + i) - 0.5) * 40, g.y - a * 10, 1.5 + a * 3, 0, TAU);
      }
      c.strokeStyle = "rgba(220, 255, 180, .7)";
      c.lineWidth = 1.2;
      c.stroke();
    }
    if (g.up < 0.02) return;
    const sink = (1 - g.up) * 14;
    const swim = g.k > 1.5 && g.k < 12;
    // Le sillage en V.
    if (swim) {
      c.beginPath();
      c.moveTo(g.x + g.dir * 18, g.y + 2);
      c.lineTo(g.x - g.dir * 90, g.y - 8);
      c.moveTo(g.x + g.dir * 18, g.y + 4);
      c.lineTo(g.x - g.dir * 90, g.y + 16);
      c.lineWidth = 1.8;
      c.strokeStyle = "rgba(226, 255, 190, .55)";
      c.stroke();
    }
    c.save();
    c.beginPath();
    c.rect(g.x - 170, 700, 340, g.y + 3 - 700);
    c.clip();
    c.translate(g.x, g.y + sink);
    c.scale(g.dir * 1.35, 1.35);
    c.lineWidth = 2;
    c.strokeStyle = INK;
    // Les bosses du dos.
    for (let i = 0; i < 4; i += 1) {
      const bx = -48 - i * 20;
      const by = Math.sin(t * 3 + i) * 1.5;
      c.beginPath();
      c.moveTo(bx - 8, by + 3);
      c.lineTo(bx - 2, by - 6);
      c.lineTo(bx + 5, by + 3);
      c.closePath();
      c.fillStyle = "#2c5527";
      c.fill();
      c.stroke();
    }
    // La tête : le museau, les narines, les deux yeux.
    c.beginPath();
    c.ellipse(4, 1, 30, 7, 0, Math.PI, TAU);
    c.fillStyle = "#3a6b2e";
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(26, -3, 1.6, 0, TAU);
    c.arc(21, -3.5, 1.6, 0, TAU);
    c.fill();
    const blink = (t % 3.3) < 0.14 ? 0.15 : 1;
    for (const ex of [-14, -2]) {
      c.beginPath();
      c.ellipse(ex, -6, 6.5, 6, 0, 0, TAU);
      c.fillStyle = "#3a6b2e";
      c.fill();
      c.stroke();
      c.beginPath();
      c.ellipse(ex + 1, -7, 4, 3.6 * blink, 0, 0, TAU);
      c.fillStyle = "#ffd23e";
      c.fill();
      c.fillStyle = INK;
      c.fillRect(ex + 0.4, -10 * blink - 0.5, 1.4, 6 * blink);
    }
    c.restore();
    // Trop près : CLAC (une fois par apparition), puis il file au fond.
    if (swim && gator.lap !== g.lap) {
      const near = crowd.find((p) => p.body.y / K > WATER - 10 && Math.abs(p.body.x / K - (g.x + g.dir * 20)) < 60);
      if (near) {
        gator.lap = g.lap;
        gator.chomp = t;
        gator.near = { x: g.x, y: g.y, dir: g.dir };
        sfx("thunk", g.x, g.y, 0.9);
        sfx("splash", g.x, g.y, 0.6);
        burst("drop", g.x, g.y - 6, 14, t, { spread: 60, up: 260 });
        say(`gator-${near.id}`, near.body.x / K, near.body.y / K - 160, near.isMe ? "!!!" : "CLAC !", t, { dur: 1.8, big: true, color: "#9cff7a" });
      }
    }
  }
  // Les mâchoires qui claquent, devant le nageur.
  function chomp(c, t) {
    const age = t - gator.chomp;
    if (age < 0 || age > 0.7 || !gator.near) return;
    const { x, y, dir } = gator.near;
    const open = Math.sin(clamp(age / 0.55, 0, 1) * Math.PI) * 0.75;
    c.save();
    c.translate(x + dir * 10, y - 4 - Math.sin(age / 0.7 * Math.PI) * 18);
    c.scale(dir, 1);
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    for (const [angle, side] of [[-open, -1], [open * 0.5, 1]]) {
      c.save();
      c.rotate(angle);
      c.beginPath();
      c.moveTo(-10, 0);
      c.lineTo(46, side * 3);
      c.quadraticCurveTo(52, side * 8, 40, side * 12);
      c.lineTo(-10, side * 14);
      c.closePath();
      c.fillStyle = "#3a6b2e";
      c.fill();
      c.stroke();
      c.fillStyle = "#fffbe8";
      c.beginPath();
      for (let i = 0; i < 5; i += 1) {
        c.moveTo(i * 9, side * 2);
        c.lineTo(i * 9 + 4, side * -4);
        c.lineTo(i * 9 + 8, side * 2);
      }
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // ---------- Les gouttes ----------
  // Elles se forment sous les tuyaux, tombent et font un rond dans l'eau (ou claquent sur le tuyau du dessous).
  // x, y du départ, y d'arrivée, période (s), vert (bave) ou clair (eau).
  const DRIPS = [
    [522, 543, BACK + 12, 3.7, true], [662, 544, BACK + 14, 5.3, true], [866, 548, BACK + 10, 4.1, true],
    [1044, 543, BACK + 12, 6.1, true], [1246, 547, BACK + 14, 3.3, false], [1308, 556, BACK + 16, 4.8, true],
    [952, 346, PIPE, 2.9, false], [1112, 344, PIPE, 4.7, false], [1036, 220, 311, 5.6, true],
    [742, 218, PIPE, 6.7, false], [216, 438, 645, 7.3, false], [1500, 462, BACK + 18, 5.9, false],
  ];
  const dripSeen = new Map();
  function drips(c, t) {
    DRIPS.forEach(([x, y, land, period, slime], i) => {
      const run = t + i * 1.37;
      const lap = Math.floor(run / period);
      const k = run - lap * period;
      const grow = period * 0.62;
      const fall = Math.sqrt((2 * (land - y)) / 1700);
      const color = slime ? "rgba(150, 240, 70, .95)" : "rgba(200, 245, 255, .9)";
      if (k < grow) {
        const r = 1 + 2.4 * (k / grow);
        c.beginPath();
        c.ellipse(x, y + r * 0.8, r * 0.8, r * 1.15, 0, 0, TAU);
        c.fillStyle = color;
        c.fill();
      } else if (k < grow + fall) {
        const f = k - grow;
        const dy = 850 * f * f;
        c.beginPath();
        c.ellipse(x, y + 3 + dy, 2, 3.4, 0, 0, TAU);
        c.fillStyle = color;
        c.fill();
      } else if (dripSeen.get(i) !== lap) {
        dripSeen.set(i, lap);
        if (land > BACK) {
          ring(x, land, t, 0.6);
          if (i % 3 === 0) sfx("plop", x, land, 0.18);
        } else burst(slime ? "slime" : "drop", x, land - 2, 3, t, { spread: 10, up: 70 });
      }
    });
  }

  // ---------- Les petites particules (éclaboussures, étincelles, poussière) ----------

  const bits = [];
  function burst(kind, x, y, n, t, { spread = 30, up = 100 } = {}) {
    for (let i = 0; i < n; i += 1) {
      bits.push({
        kind, at: t, life: kind === "dust" ? 1.8 : 0.9,
        x: x + (Math.random() - 0.5) * spread * 0.4, y,
        vx: (Math.random() - 0.5) * spread * 3, vy: kind === "dust" ? 20 + Math.random() * 30 : -up * (0.5 + Math.random() * 0.7),
        r: kind === "spark" ? 1.6 : 1.4 + Math.random() * 2,
      });
    }
    if (bits.length > 160) bits.splice(0, bits.length - 160);
  }
  function drawBits(c, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const age = t - b.at;
      if (age > b.life || age < -1) { bits.splice(i, 1); continue; }
      if (age < 0) continue;
      b.vy += (b.kind === "dust" ? 30 : 900) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const k = 1 - age / b.life;
      c.fillStyle = b.kind === "spark" ? `rgba(255, 226, 120, ${k})` : b.kind === "slime" ? `rgba(150, 240, 70, ${k})` : b.kind === "dust" ? `rgba(230, 214, 190, ${0.7 * k})` : `rgba(210, 255, 190, ${k})`;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.fill();
    }
  }

  // ---------- La lumière ----------

  // Une lanterne grésille de temps en temps (chacune à son rythme) : elle baisse, clignote, crache une étincelle.
  const lanternBuzz = LANTERNS.map(() => -1);
  function lanternLevel(i, t) {
    const period = 27 + i * 6;
    const k = (t + i * 13.7) % period;
    if (k < 1.1) return 0.2 + 0.6 * (Math.sin(t * 47 + i) > 0.25 ? 1 : 0) * (k / 1.1);
    return 0.9 + 0.06 * Math.sin(t * 3.1 + i * 2) + 0.04 * Math.sin(t * 13.7 + i);
  }
  function lanterns(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    LANTERNS.forEach(([x, y], i) => {
      const level = lanternLevel(i, t);
      glow(c, WARM, x, y, 140, 140, 0.2 * level);
      glow(c, GOLD, x, y + 2, 20, 26, 0.5 * level);
      const lap = Math.floor((t + i * 13.7) / (27 + i * 6));
      if (level < 0.5 && lanternBuzz[i] !== lap) {
        lanternBuzz[i] = lap;
        sfx("buzzer", x, y, 0.12);
        burst("spark", x, y + 18, 5, t, { spread: 20, up: 60 });
      }
    });
    c.restore();
    LANTERNS.forEach(([x, y], i) => {
      const level = lanternLevel(i, t);
      if (level > 0.7) return;
      c.fillStyle = `rgba(46, 24, 16, ${(0.7 - level) * 0.85})`;
      c.beginPath();
      c.ellipse(x, y + 2, 12, 17, 0, 0, TAU);
      c.fill();
    });
  }

  // Les rayons des grilles : le jour de la rue (bleuté la nuit). Les passants marchent dessus : l'ombre de leurs
  // pieds traverse la grille et le rayon ; sur celle de droite, une voiture passe parfois.
  const BEAMS = [
    { top: [314, 468], bottom: [300, 500], y1: 46, y2: 400 },
    { top: [1042, 1194], bottom: [985, 1255], y1: 52, y2: 720 },
  ];
  const beamSprite = (i, rgb) => {
    const b = BEAMS[i];
    const x0 = Math.min(b.top[0], b.bottom[0]) - 10;
    const w = Math.max(b.top[1], b.bottom[1]) + 10 - x0;
    const h = b.y2 - b.y1;
    return { x0, w, h, canvas: layer(`beam-${i}-${rgb}`, w, h, (c) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(${rgb}, .5)`);
      g.addColorStop(0.3, `rgba(${rgb}, .22)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      c.fillStyle = g;
      // Des bords doux : le même trapèze, de plus en plus étroit.
      for (let k = 0; k < 5; k += 1) {
        c.globalAlpha = 0.3;
        c.beginPath();
        c.moveTo(b.top[0] - x0 + k * 6, 0);
        c.lineTo(b.top[1] - x0 - k * 6, 0);
        c.lineTo(b.bottom[1] - x0 - k * 11, h);
        c.lineTo(b.bottom[0] - x0 + k * 11, h);
        c.closePath();
        c.fill();
      }
    }, 0.5) };
  };
  // L'ombre portée d'un pied dans un rayon : une colonne sombre qui s'efface vers le bas.
  const shadowColumn = () => layer("shadow-column", 40, 300, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(20, 10, 30, .55)");
    g.addColorStop(1, "rgba(20, 10, 30, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(28, 0);
    c.lineTo(40, h);
    c.lineTo(0, h);
    c.closePath();
    c.fill();
  }, 0.5);
  // Qui passe sur la grille g en ce moment : pas de passant, des pieds, ou une voiture (u : 0 → 1 de la traversée).
  function passerby(g, t) {
    const period = g ? 13 : 9.5;
    const run = t + g * 4.1;
    const lap = Math.floor(run / period);
    const k = run - lap * period;
    const car = g === 1 && lap % 4 === 2;
    const length = car ? 0.9 : 2.8;
    if (k > length || (A.night() > 0.6 && lap % 2)) return null;
    return { car, u: k / length, dir: rnd(lap * 3 + g) < 0.5 ? 1 : -1, lap };
  }
  const carSeen = [-1, -1];
  function beams(c, t) {
    const night = A.night();
    c.save();
    c.globalCompositeOperation = "lighter";
    BEAMS.forEach((b, i) => {
      const who = passerby(i, t);
      const dim = who ? (who.car ? 0.7 : 0.25) * Math.sin(who.u * Math.PI) : 0;
      const breathe = 0.85 + 0.15 * Math.sin(t * 0.7 + i * 2);
      for (const [rgb, k] of [[DAY, 1 - night], [NIGHT, night * 0.55]]) {
        if (k < 0.02) continue;
        const s = beamSprite(i, rgb);
        c.globalAlpha = 0.5 * k * breathe * (1 - dim);
        c.drawImage(s.canvas, s.x0, b.y1, s.w, s.h);
      }
    });
    c.restore();
    // Les ombres des pas (et de la voiture) sur la grille et dans le rayon.
    BEAMS.forEach((b, i) => {
      const who = passerby(i, t);
      if (!who) return;
      const grate = GRATES[i];
      c.save();
      c.beginPath();
      c.ellipse(grate.x, grate.y, grate.rx, grate.ry, 0, 0, TAU);
      c.clip();
      if (who.car) {
        const x = grate.x - who.dir * (grate.rx + 120) + who.dir * who.u * (grate.rx * 2 + 240);
        c.fillStyle = "rgba(14, 8, 22, .85)";
        c.fillRect(x - 120, grate.y - 30, 240, 60);
        if (carSeen[i] !== who.lap) {
          carSeen[i] = who.lap;
          sfx("thunk", grate.x, grate.y, 0.35);
          burst("dust", grate.x, grate.y + 14, 10, t, { spread: 120 });
        }
      } else {
        const stride = Math.floor(who.u * 6);
        for (let s = Math.max(0, stride - 1); s <= stride; s += 1) {
          const x = grate.x - who.dir * grate.rx * 1.2 + who.dir * (s / 5) * grate.rx * 2.4;
          const y = grate.y + (s % 2 ? 6 : -6);
          c.beginPath();
          c.ellipse(x, y, 17, 8, 0, 0, TAU);
          c.fillStyle = "rgba(14, 8, 22, .8)";
          c.fill();
        }
      }
      c.restore();
      if (!who.car) {
        const x = grate.x - who.dir * grate.rx * 1.2 + who.dir * who.u * grate.rx * 2.4;
        c.globalAlpha = Math.sin(who.u * Math.PI) * 0.8;
        c.drawImage(shadowColumn(), x - 20 - (x - grate.x) * 0.05, b.y1, 40 + Math.abs(x - grate.x) * 0.1, Math.min(300, b.y2 - b.y1));
        c.globalAlpha = 1;
      }
    });
  }
  // La poussière qui danse dans les rayons.
  function motes(c, t) {
    const night = A.night();
    c.fillStyle = night > 0.5 ? "rgba(200, 215, 255, .7)" : "rgba(255, 246, 210, .75)";
    BEAMS.forEach((b, i) => {
      c.beginPath();
      for (let k = 0; k < 18; k += 1) {
        const n = i * 40 + k;
        const v = (t * (0.02 + rnd(n) * 0.03) + rnd(n + 1)) % 1;
        const y = b.y1 + 20 + v * (b.y2 - b.y1 - 60);
        const across = rnd(n + 2) + 0.06 * Math.sin(t * 0.8 + n);
        const x1 = b.top[0] + (b.bottom[0] - b.top[0]) * v;
        const x2 = b.top[1] + (b.bottom[1] - b.top[1]) * v;
        const x = x1 + (x2 - x1) * across;
        if (Math.sin(t * (1.5 + rnd(n + 3)) + n) < -0.3) continue;
        c.rect(x, y, 1.8, 1.8);
      }
      c.fill();
    });
  }

  // La vapeur : des bouffées qui montent en s'élargissant (halo blanc peint une fois).
  function puffs(c, x, y, t, { n = 6, rise = 120, spread = 30, size = 18, alpha = 0.3, rate = 0.8, seed = 0, dx = 0, on = 1 }) {
    if (on < 0.02) return;
    for (let i = 0; i < n; i += 1) {
      const k = (t * rate + i / n + rnd(seed + i) * 0.3) % 1;
      const px = x + (rnd(seed + i + 50) - 0.5) * spread + dx * k + Math.sin(t * 1.3 + i) * 6 * k;
      const r = size * (0.5 + k * 1.4);
      glow(c, MIST, px, y - rise * k, r, r, alpha * Math.sin(k * Math.PI) * on);
    }
  }
  // La colonne d'un jet de vapeur : pleine en bas, effilochée en haut, aux bords doux.
  const jetColumn = () => layer("jet", 68, 400, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, "rgba(240, 255, 236, .75)");
    g.addColorStop(0.35, "rgba(240, 255, 236, .4)");
    g.addColorStop(1, "rgba(240, 255, 236, 0)");
    c.fillStyle = g;
    for (let k = 0; k < 5; k += 1) {
      c.globalAlpha = 0.32;
      c.beginPath();
      c.moveTo(w / 2 - 8 + k, h);
      c.quadraticCurveTo(w / 2 - 14 + k * 2, h * 0.5, k * 5, 0);
      c.lineTo(w - k * 5, 0);
      c.quadraticCurveTo(w / 2 + 14 - k * 2, h * 0.5, w / 2 + 8 - k, h);
      c.closePath();
      c.fill();
    }
  }, 0.5);
  // Quand un jet souffle-t-il (pour un fondu doux à l'allumage et à l'extinction) : 0 → 1.
  const fade = (active, t, step = 0.08) => {
    let k = 0;
    for (let i = 0; i <= 4; i += 1) if (active(t - i * step)) k += 1;
    return k / 5;
  };
  const manholeOn = (t) => (((t % 4.4) + 4.4) % 4.4) < 1.1;   // le même rythme que la plaque de la rue (toits.js)
  const flangeOn = (t) => (((t + 5) % 11) + 11) % 11 < 1.6;
  const valveHiss = [0, 1].map((i) => (t) => t - turned[i] > 0 && t - turned[i] < 2.2);
  const turned = [-99, -99];
  function steam(c, t) {
    const vent = fade(ventOn, t);
    const geyser = t < ventBoost;
    if (vent > 0.02) {
      // La colonne : un fuseau de vapeur qui ondule, plus haut quand c'est le geyser.
      const h = (geyser ? 470 : 260) * (0.75 + 0.25 * vent);
      const sway = Math.sin(t * 9) * 3;
      c.save();
      c.globalAlpha = vent * (geyser ? 0.95 : 0.75);
      c.drawImage(jetColumn(), VENT.x - 34 + sway, VENT.y - h, 68, h);
      c.restore();
    }
    puffs(c, VENT.x, VENT.y - 10, t, { n: 14, rise: geyser ? 440 : 240, spread: 22, size: geyser ? 38 : 28, alpha: 0.85, rate: geyser ? 2.2 : 1.6, seed: 10, on: vent });
    puffs(c, VENT.x, VENT.y - 4, t, { n: 6, rise: 50, spread: 30, size: 18, alpha: 0.9, rate: 3, seed: 20, on: vent });
    puffs(c, VENT.x, VENT.y - 6, t, { n: 4, rise: 60, spread: 20, size: 12, alpha: 0.12, rate: 0.4, seed: 30, on: 1 - vent });
    puffs(c, GRATES[0].x - 6, 190, t, { n: 7, rise: 150, spread: 50, size: 22, alpha: 0.2, rate: 0.9, seed: 50, on: fade(manholeOn, t, 0.15) });
    const flange = fade(flangeOn, t);
    puffs(c, 1342, 262, t, { n: 5, rise: 40, spread: 10, size: 14, alpha: 0.3, rate: 1.4, seed: 70, dx: -80, on: flange });
    puffs(c, 1414, 262, t, { n: 5, rise: 40, spread: 10, size: 14, alpha: 0.3, rate: 1.4, seed: 90, dx: 80, on: flange });
    puffs(c, 804, 396, t, { n: 6, rise: 70, spread: 12, size: 14, alpha: 0.32, rate: 1.6, seed: 110, dx: 50, on: fade(valveHiss[0], t) });
    puffs(c, 1143, 326, t, { n: 6, rise: 60, spread: 10, size: 13, alpha: 0.3, rate: 1.6, seed: 130, dx: 40, on: fade(valveHiss[1], t) });
  }
  const jetSeen = { vent: false, flange: false };
  function steamSounds(t) {
    const vent = ventOn(t);
    if (vent && !jetSeen.vent) sfx("steam", VENT.x, VENT.y, 0.7);
    jetSeen.vent = vent;
    const flange = flangeOn(t);
    if (flange && !jetSeen.flange) sfx("psst", 1380, 262, 0.25);
    jetSeen.flange = flange;
  }

  // Les reflets du canal qui dansent sur le bas des murs, et sa lueur qui monte.
  function caustics(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.8 + 0.2 * Math.sin(t * 0.9);
    c.drawImage(wallGlow(), 0, BACK - 148, 1672, 150);
    c.globalAlpha = 1;
    for (let i = 0; i < 34; i += 1) {
      const x = drift(rnd(i + 900) * LOOP, 14 + rnd(i + 901) * 22, t);
      if (x < -60 || x > 1730) continue;
      const h = rnd(i + 902);
      const y = BACK - 8 - h * 170 + 4 * Math.sin(t * 1.7 + i);
      const shine = Math.max(0, Math.sin(t * (1.4 + rnd(i + 903) * 1.8) + i * 2.3));
      if (shine < 0.2) continue;
      c.beginPath();
      c.ellipse(x, y, 10 + rnd(i + 904) * 22, 2 + (1 - h) * 2.5, Math.sin(t * 0.7 + i) * 0.2, 0, TAU);
      c.fillStyle = `rgba(130, 255, 140, ${shine * (0.17 - h * 0.11)})`;
      c.fill();
    }
    c.restore();
  }

  // La lueur rose des torches des Oubliettes, derrière la grille ; la grille tremble quand quelqu'un passe.
  let gateAt = -99;
  function gate(c, image, t) {
    const age = t - gateAt;
    const flare = age >= 0 && age < 1.5 ? (1 - age / 1.5) * 0.25 : 0;
    c.save();
    c.globalCompositeOperation = "lighter";
    glow(c, PINK, 1590, 270, 100, 150, 0.13 + 0.04 * Math.sin(t * 7.3) + 0.03 * Math.sin(t * 17.1) + flare);
    c.restore();
    if (age >= 0 && age < 0.9) {
      const shake = Math.sin(age * 55) * 2.2 * (1 - age / 0.9);
      cover(c, image, GATE.x1, GATE.y1, GATE.x2, GATE.y2, GATE.x1 + shake, GATE.y1);
    }
  }

  // Les vannes qu'on tourne (un tour complet : elles retombent pile sur leur dessin).
  function valves(c, image, t) {
    VALVES.forEach((v, i) => {
      const age = t - turned[i];
      if (age < 0 || age > 1.6) return;
      const a = ease(age / 1.6) * TAU * (i ? -1 : 1);
      c.save();
      c.beginPath();
      c.arc(v.x, v.y, v.r + 1, 0, TAU);
      c.clip();
      c.translate(v.x, v.y);
      c.rotate(a);
      c.translate(-v.x, -v.y);
      cover(c, image, v.x - v.r - 2, v.y - v.r - 2, v.x + v.r + 2, v.y + v.r + 2);
      c.restore();
    });
  }

  // ---------- Les habitants ----------

  // Un trajet en boucle (x, y, pause en s, à la nage), parcouru à vitesse fixe sur l'heure commune.
  function route(points, speed) {
    const legs = [];
    let total = 0;
    points.forEach(([x, y, wait = 0, swim = false], i) => {
      const [nx, ny, , nswim = false] = points[(i + 1) % points.length];
      const water = swim && nswim;
      const walk = Math.hypot(nx - x, ny - y) / (speed * (water ? 0.55 : 1));
      legs.push({ x, y, nx, ny, start: total + wait, end: total + wait + walk, swim: water, dive: !water && Math.abs(ny - y) > 30 });
      total += wait + walk;
    });
    return { legs, period: total };
  }
  function along(r, t, offset) {
    const local = (((t + offset) % r.period) + r.period) % r.period;
    const leg = r.legs.find((l) => local < l.end) || r.legs[r.legs.length - 1];
    const d = Math.sign(leg.nx - leg.x) || 1;
    if (local < leg.start) return { x: leg.x, y: leg.y, moving: false, d, swim: leg.swim, sniff: Math.sin(local * 3) > 0 };
    const k = (local - leg.start) / (leg.end - leg.start || 1);
    const hop = leg.dive ? Math.sin(k * Math.PI) * 18 : 0;
    return { x: leg.x + (leg.nx - leg.x) * k, y: leg.y + (leg.ny - leg.y) * k - hop, moving: true, d, swim: leg.swim };
  }
  const RATS = [
    { r: route([[30, 366, 2.5], [240, 366], [292, 397], [512, 397, 3], [292, 397], [240, 366]], 115), offset: 0, s: 1 },
    { r: route([[580, PIPE, 1.5], [760, PIPE, 2.5], [1268, PIPE, 3.5], [760, PIPE]], 135), offset: 17, s: 0.95 },
    { r: route([[312, 694, 2], [745, 694, 1], [762, 762, 0, true], [968, 762, 0, true], [985, 700, 2], [1252, 700, 3.5], [985, 700], [968, 762, 0, true], [762, 762, 0, true], [745, 694]], 92), offset: 41, s: 0.9 },
    { r: route([[1450, WALK_R, 4], [1660, WALK_R, 2.5]], 100), offset: 63, s: 0.85 },
  ];
  const ratScare = new Map();
  // Un rat (v2) : le corps en poire en volume, la longue queue rose annelée, les pattes roses qui trottinent, la tête
  // pointue avec sa grande oreille ronde, l'œil brillant, la truffe rose qui frémit et les moustaches. À la nage :
  // seulement le dos, la tête et la queue qui dépassent de l'eau, et les rides derrière.
  function rat(c, x, y, d, t, { moving, swim, sniff, s = 1, hop = 0 }) {
    const F = window.Faune;
    const FUR = "#76668e";
    const PINK = "#f2a4bc";
    const run = moving ? t * 24 : 0;
    const rise = sniff && !moving ? -3 : 0;
    const base = swim ? 0 : -7;
    c.save();
    c.translate(x, y - hop);
    c.scale(d * s, s);
    c.lineJoin = "round";
    c.lineCap = "round";
    const stroke2 = (path, width, color) => {
      c.strokeStyle = INK;
      c.lineWidth = width + 2;
      c.stroke(path);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(path);
    };
    if (swim) {
      const wake = new Path2D();
      wake.moveTo(-16, 1);
      wake.quadraticCurveTo(-26, -1, -36, 2);
      wake.moveTo(-14, 3);
      wake.quadraticCurveTo(-24, 6, -34, 8);
      c.lineWidth = 1.4;
      c.strokeStyle = "rgba(226, 255, 190, .6)";
      c.stroke(wake);
    }
    // La queue rose, en S, avec ses anneaux.
    const wave = moving ? Math.sin(run * 0.5) : Math.sin(t * 2);
    const tail = new Path2D();
    tail.moveTo(-10, base + 1);
    tail.bezierCurveTo(-20, base + 4 + wave * 2, -26, base - 4 - wave * 3, -34, base - 6 - wave * 2);
    stroke2(tail, 2, PINK);
    // Les pattes d'en face (posé).
    const paw = (px, ph, color) => {
      const k = moving ? Math.sin(run + ph) : 0;
      const fx = px + k * 3, lift = moving ? Math.max(0, -Math.cos(run + ph)) * 1.5 : 0;
      const leg = new Path2D();
      leg.moveTo(px, -4);
      leg.lineTo(fx, -0.8 - lift);
      leg.lineTo(fx + 2.4, -0.8 - lift);
      stroke2(leg, 2, color);
    };
    if (!swim) {
      paw(-4, Math.PI, "#d98aa4");
      paw(8, 0, "#d98aa4");
    }
    // Le corps en poire.
    const torso = new Path2D();
    torso.moveTo(-13, base + 2);
    torso.bezierCurveTo(-15, base - 8, -4, base - 10.5 + rise * 0.4, 6, base - 8 + rise);
    torso.bezierCurveTo(12, base - 6 + rise, 14, base - 1, 12, base + 3);
    torso.bezierCurveTo(8, base + 7, -10, base + 7.5, -13, base + 2);
    torso.closePath();
    if (swim) {
      c.save();
      c.beginPath();
      c.rect(-40, -30, 80, 31.5);
      c.clip();
    }
    F.body(c, torso, FUR, { top: base - 10, bottom: base + 7, line: 1.8, belly: 0.3, back: -0.12, shine: [-3, base - 7.5, 4] });
    if (swim) c.restore();
    if (!swim) {
      paw(-7, 0, PINK);
      paw(5, Math.PI, PINK);
    }
    // La tête : le museau pointu, l'oreille, l'œil, la truffe qui frémit, les moustaches.
    c.save();
    c.translate(11, base - 3 + rise);
    c.rotate(rise * 0.03);
    const ear = new Path2D();
    ear.ellipse(-3, -6, 4, 4.6, -0.2, 0, TAU);
    F.body(c, ear, "#8a78a6", { top: -10.6, bottom: -1.4, line: 1.6, rim: false });
    c.fillStyle = PINK;
    c.beginPath();
    c.ellipse(-2.6, -5.6, 2.2, 2.7, -0.2, 0, TAU);
    c.fill();
    const head = new Path2D();
    head.moveTo(-6, -3);
    head.bezierCurveTo(-4, -7, 3, -6.5, 9.5, -1.6);
    head.quadraticCurveTo(10.5, 0.6, 8.5, 1.4);
    head.bezierCurveTo(3, 3.5, -4, 4.5, -6, 2);
    head.closePath();
    F.body(c, head, FUR, { top: -6.5, bottom: 4, line: 1.7, belly: 0.3, shine: [-1, -4.4, 2] });
    const twitch = sniff ? Math.sin(t * 30) * 0.6 : 0;
    c.fillStyle = "#ff8fae";
    c.beginPath();
    c.arc(9.4, -0.3 + twitch, 1.7, 0, TAU);
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = INK;
    c.stroke();
    F.eye(c, 2, -2.4, 1.8, { look: [0.6, 0], blink: (t * 0.4 + x * 0.01) % 1 < 0.04 ? 1 : 0, white: false });
    F.blush(c, 2.5, 1.2, 2, 1.1, 0.45);
    c.beginPath();
    c.moveTo(8, 0);
    c.lineTo(14, -2.5 + twitch);
    c.moveTo(8, 0.8);
    c.lineTo(14, 2 + twitch);
    c.lineWidth = 0.7;
    c.strokeStyle = "rgba(31, 18, 38, .7)";
    c.stroke();
    c.restore();
    c.restore();
  }
  function rats(c, t, crowd) {
    RATS.forEach((one, i) => {
      const at = along(one.r, t, one.offset);
      // Quelqu'un tout près : il sursaute et couine (une fois de temps en temps).
      const near = crowd.some((p) => Math.abs(p.body.x / K - at.x) < 60 && Math.abs(p.body.y / K - at.y) < 50);
      if (near && t - (ratScare.get(i) ?? -9) > 4) {
        ratScare.set(i, t);
        sfx("squeak", at.x, at.y, 0.5);
      }
      const age = t - (ratScare.get(i) ?? -9);
      const hop = age < 0.35 ? Math.sin((age / 0.35) * Math.PI) * 12 : 0;
      if (at.swim) ring(at.x, at.y + 4, t, 0.25);
      rat(c, at.x, at.y, at.d, t, { moving: at.moving, swim: at.swim, sniff: at.sniff, s: one.s, hop });
    });
  }

  // Des yeux dans le noir des arches (et dans la bouche d'aération) : ils s'allument, clignent, regardent, et
  // s'éteignent si l'on s'approche.
  const EYES = [
    { x: 196, y: 618, gap: 9, every: 23, show: 7, color: "255, 233, 92" },
    { x: 866, y: 598, gap: 8, every: 31, show: 6, color: "198, 255, 92" },
    { x: 1494, y: 612, gap: 10, every: 27, show: 8, color: "255, 156, 92" },
    { x: VENT.x, y: VENT.y + 2, gap: 7, every: 19, show: 5, color: "255, 233, 92" },
  ];
  let peekAt = -99;
  function eyes(c, t, crowd) {
    EYES.forEach((e, i) => {
      const k = (t + i * 7.7) % e.every;
      const vent = e.x === VENT.x;
      const forced = vent && t - peekAt < 3;
      if (k > e.show && !forced) return;
      if (!forced && crowd.some((p) => Math.abs(p.body.x / K - e.x) < 130 && Math.abs(p.body.y / K - e.y) < 160)) return;
      const life = forced ? Math.min(1, (t - peekAt) * 4) : Math.min(1, k * 2, (e.show - k) * 2);
      const blink = (t * 1.3 + i) % 2.4 < 0.12 ? 0.15 : 1;
      const look = 3 * Math.sin(t * 0.8 + i * 3);
      c.save();
      c.globalCompositeOperation = "lighter";
      glow(c, e.color, e.x + look, e.y, 22, 12, 0.35 * life);
      c.restore();
      c.fillStyle = `rgba(${e.color}, ${life})`;
      c.beginPath();
      for (const side of [-1, 1]) c.ellipse(e.x + look + side * e.gap / 2, e.y, 2.8, 2.2 * blink, 0, 0, TAU);
      c.fill();
    });
  }

  // Les araignées : elles descendent de leur toile au bout d'un fil, remuent les pattes, remontent.
  const SPIDERS = [{ x: 226, y: 118, drop: 92, period: 17 }, { x: 352, y: 566, drop: 64, period: 23 }, { x: 160, y: 492, drop: 56, period: 19 }, { x: 46, y: 520, drop: 44, period: 29 }];
  function spiders(c, t) {
    SPIDERS.forEach((sp, i) => {
      const k = ((t + i * 5.3) % sp.period) / sp.period;
      const down = k < 0.3 ? ease(k / 0.3) : k < 0.6 ? 1 : k < 0.85 ? 1 - ease((k - 0.6) / 0.25) : 0;
      const y = sp.y + down * sp.drop + Math.sin(t * 2 + i) * 2 * down;
      const x = sp.x + Math.sin(t * 1.1 + i) * 2 * down;
      c.beginPath();
      c.moveTo(sp.x, sp.y);
      c.lineTo(x, y);
      c.lineWidth = 0.8;
      c.strokeStyle = "rgba(240, 240, 255, .55)";
      c.stroke();
      // L'araignée (faune.js), qui gigote au bout de son fil.
      window.Faune.spider(c, x, y + 1, { t: t + i, size: 0.7, color: "#3a2650" });
    });
  }

  // Les mouches du caddie (elles s'égaillent quand on le secoue).
  let cartAt = -99;
  function flies(c, t) {
    const scatter = clamp(1 - (t - cartAt) / 2.5, 0, 1);
    for (let i = 0; i < 5; i += 1) {
      const a = t * (2.2 + i * 0.5) + i * 1.3;
      const r = 18 + 8 * Math.sin(t * 1.7 + i) + scatter * 60;
      const x = 1300 + Math.cos(a) * r + Math.sin(t * 7 + i) * 3;
      const y = 712 + Math.sin(a * 1.3) * r * 0.45 - scatter * 20;
      // Une mouche (faune.js), tournée là où elle va.
      window.Faune.fly(c, x, y, { t: t + i * 0.1, size: 0.75, dir: Math.sin(a) <= 0 ? 1 : -1 });
    }
  }

  // ---------- Les écriteaux ----------

  // Le panneau planté sur le rebord : « BAIGNADE INTERDITE », avec l'alligator. Il tangue quand on le touche.
  const SIGN_AT = { x: 700, y: 694 };
  let signAt = -99;
  const signBoard = () => layer("sign", 132, 92, (c) => {
    c.lineJoin = "round";
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.fillStyle = "#8a5a36";
    c.fillRect(62, 40, 8, 52);
    c.strokeRect(62, 40, 8, 52);
    c.beginPath();
    c.moveTo(6, 8);
    c.lineTo(126, 4);
    c.lineTo(124, 50);
    c.lineTo(8, 54);
    c.closePath();
    c.fillStyle = "#f2e2b0";
    c.fill();
    c.stroke();
    c.lineWidth = 1.2;
    c.strokeStyle = "rgba(120, 80, 40, .4)";
    c.beginPath();
    c.moveTo(12, 30);
    c.lineTo(120, 27);
    c.stroke();
    c.font = `700 15px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#c2302a";
    c.save();
    c.translate(66, 18);
    c.rotate(-0.03);
    c.fillText("BAIGNADE", 0, 0);
    c.fillText("INTERDITE", 0, 18);
    c.restore();
    // L'alligator, en trois coups de feutre, dans un coin.
    c.strokeStyle = "#2f6b2a";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(96, 46);
    c.lineTo(118, 42);
    c.moveTo(96, 46);
    c.lineTo(118, 47);
    c.stroke();
    c.fillStyle = "#2f6b2a";
    c.beginPath();
    c.arc(99, 42, 2, 0, TAU);
    c.fill();
  }, 2);
  function sign(c, t) {
    const age = t - signAt;
    const sway = age >= 0 && age < 2 ? Math.sin(age * 12) * 0.12 * (1 - age / 2) : Math.sin(t * 0.6) * 0.01;
    c.save();
    c.translate(SIGN_AT.x, SIGN_AT.y);
    c.rotate(sway);
    c.drawImage(signBoard(), -66, -92, 132, 92);
    c.restore();
  }

  // Les affiches, écrites au feutre sur le papier vide de l'image : le canard perdu, et la rumeur.
  function posters(c, bits) {
    c.save();
    c.translate(499, 255);
    c.rotate(-0.025);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#b8302a";
    c.font = `700 17px ${SIGN}`;
    c.fillText("PERDU", 2, -29);
    if (bits?.duck) c.drawImage(bits.duck.canvas, -18, -20, 36, 24);
    c.fillStyle = "#3a2830";
    c.font = `700 9px ${SIGN}`;
    c.fillText("CANARD JAUNE", 0, 13);
    c.fillStyle = "#b8302a";
    c.font = `700 10px ${SIGN}`;
    c.fillText("RÉCOMPENSE", 0, 29);
    c.restore();
    c.save();
    c.translate(1162, 290);
    c.rotate(0.05);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#2f6b2a";
    c.font = `700 12px ${SIGN}`;
    c.fillText("ALLIGATOR ?", 0, -21);
    c.lineWidth = 1.8;
    c.strokeStyle = "#2f6b2a";
    c.beginPath();
    c.moveTo(-18, 0);
    c.lineTo(16, -5);
    c.moveTo(-18, 0);
    c.lineTo(16, 5);
    c.moveTo(-21, -2);
    c.lineTo(-25, -7);
    c.stroke();
    c.beginPath();
    c.arc(-11, -5, 2.5, 0, TAU);
    c.stroke();
    c.fillStyle = "#3a2830";
    c.font = `700 8px ${SIGN}`;
    c.fillText("VU PAR PERSONNE.", 0, 17);
    c.fillText("PRESQUE.", 0, 27);
    c.restore();
  }

  // ---------- L'écho ----------
  // Ce qu'on dit ici revient en écho : le dernier mot, deux ou trois fois, de plus en plus loin.
  const echoes = [];
  const heard = new WeakMap();
  let echoSound = 0;
  function listen(crowd, now) {
    for (const person of crowd) {
      const last = person.bubbles?.[person.bubbles.length - 1];
      if (!last || heard.get(person) === last.at) continue;
      const fresh = heard.has(person) || now - last.at < 1200;
      heard.set(person, last.at);
      if (!fresh) continue;
      const words = String(last.text).replace(/[^\p{L}\p{N}' -]/gu, " ").trim().split(/\s+/).filter(Boolean);
      const word = words[words.length - 1];
      if (!word || word.length > 16) continue;
      echoes.push({ person, word: word.toLowerCase(), at: now, side: hash(person.id + last.at) % 2 ? 1 : -1 });
      if (echoes.length > 12) echoes.shift();
      if (now - echoSound > 1800) {
        echoSound = now;
        window.WorldSound?.play("echo", { x: person.body.x, y: person.body.y, vol: 0.55 });
      }
    }
  }
  function drawEchoes(ctx, now) {
    for (let i = echoes.length - 1; i >= 0; i -= 1) {
      const e = echoes[i];
      const age = (now - e.at) / 1000;
      if (age > 3.4) { echoes.splice(i, 1); continue; }
      for (let k = 0; k < 3; k += 1) {
        const a = age - 0.55 - k * 0.6;
        if (a < 0 || a > 1.4) continue;
        const fade = Math.min(1, a * 5) * (1 - a / 1.4) * (0.8 - k * 0.22);
        const side = e.side * (k % 2 ? -1 : 1);
        const x = e.person.body.x + side * (70 + k * 30 + a * 30);
        const y = e.person.body.y - 128 - k * 12 - a * 10;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.font = `italic 600 ${15 - k * 2}px ${Art.FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(16, 30, 20, .75)";
        const text = `${k ? "…" : ""}${e.word}…`;
        ctx.strokeText(text, x, y);
        ctx.fillStyle = "#c8ffbe";
        ctx.fillText(text, x, y);
        ctx.restore();
      }
    }
  }

  // ---------- Ce qu'on fait ----------

  const LINES = {
    valveLow: ["La cascade s'emballe.", "Ça coule plus fort. Bravo.", "Tu as ouvert les vannes. Littéralement."],
    valveMid: ["Ça siffle, en bas.", "Pschhh.", "La bouche d'aération se réveille."],
    poster: ["Un canard perdu. Il est juste là.", "Récompense : rien. C'est écrit petit.", "Il répond à « pouet ». Vérifié."],
    sign: ["C'est une rumeur.", "Personne ne l'a vu. Presque.", "Interdit. Donc tout le monde le fait."],
    vent: ["Il y a quelqu'un, là-dedans.", "Deux yeux. Il te regarde.", "Ne mets pas la main."],
    tub: ["Capitaine.", "Cap sur la cascade.", "Ça flotte. Pour l'instant.", "Une baignoire, mais sans le bain."],
    rail: ["Vue imprenable sur la vase.", "La rambarde tient. Pour l'instant.", "D'ici, on voit tout."],
    edge: ["Les pieds dans le vide.", "Ne regarde pas en bas.", "On attend quoi ?"],
    pipe: ["Ça vibre, ce tuyau.", "La cascade, sous les pieds.", "Ça gargouille là-dedans."],
    cart: ["Chariot de course.", "Il en manque un, au supermarché.", "Plus de roues, plus de problèmes."],
    flange: ["C'est chaud, ce tuyau.", "Ça siffle sous les fesses.", "Vapeur gratuite."],
    shower: ["Douche gratuite.", "Brrr.", "Ça sent le bain moussant. Non."],
    splash: ["Beurk.", "C'est tiède. Pourquoi c'est tiède ?", "Ne bois pas la tasse."],
    forgot: ["On t'a oublié. Ici.", "Recraché par la cascade.", "Bienvenue en bas."],
  };
  function turnValve(i, person, t, crowd = []) {
    window.KafRecits?.cue("egouts","vanne",person,crowd.find(p=>p!==person&&p.body.ground===tubDeck));
    turned[i] = t;
    const v = VALVES[i];
    sfx("creak", v.x, v.y, 0.8);
    if (i === 0) {
      surge[1] = t + VALVE_TIME;
      sfx("whoosh", 863, 680, 0.5);
      say(`valve-${person.id}`, v.x, v.y - 90, pick(LINES.valveLow, person, t), t + 0.3, { dur: 2.2 });
    } else {
      ventBoost = t + 6;
      say(`valve-${person.id}`, v.x, v.y - 80, pick(LINES.valveMid, person, t), t + 0.3, { dur: 2.2 });
    }
    // À plusieurs autour d'une vanne, la surpression arrose le voisin le plus proche.
    if (window.WorldMaps.desktop) {
      let buddy, best = 180;
      for (const q of crowd) {
        if (q === person || q.vanish) continue;
        const distance = Math.abs(q.body.x / K - v.x);
        if (distance < best) { buddy = q; best = distance; }
      }
      if (buddy && Math.abs(buddy.body.x / K - v.x) < 180) {
        const x = buddy.body.x / K;
        burst("drop", x, buddy.body.y / K - 8, 5, t, { spread: 24, up: 95 });
        say(`valve-splash-${buddy.id}`, x, buddy.body.y / K - 96, pick(LINES.splash, buddy, t, i + 41), t + 0.15, { dur: 2 });
      }
    }
  }
  const USES = [
    { on: pipeValve, x1: 726, x2: 804, use: (p, t, crowd) => turnValve(0, p, t, crowd) },
    { on: valveSpot, x1: 960, x2: 1020, use: (p, t, crowd) => turnValve(1, p, t, crowd) },
    {
      on: posterSpot, x1: 455, x2: 526, use: (p, t, crowd) => {
        sfx("flap", 498, 252, 0.4);
        say(`poster-${p.id}`, 498, 190, pick(LINES.poster, p, t), t, { dur: 2.4 });
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x / K - 498) < 110).length > 1) {
          burst("dust", 498, 252, 6, t, { spread: 34, up: 45 });
          say("poster-audience", 498, 156, "Le canard réclame un public.", t + 0.1, { dur: 2.3 });
        }
      },
    },
    {
      on: signSpot, x1: 655, x2: 745, use: (p, t) => {
        signAt = t;
        sfx("thunk", SIGN_AT.x, SIGN_AT.y - 60, 0.4);
        say(`sign-${p.id}`, SIGN_AT.x, 590, pick(LINES.sign, p, t), t, { dur: 2.4 });
      },
    },
    {
      on: ventSpot, x1: 1138, x2: 1206, use: (p, t) => {
        peekAt = t;
        sfx("squeak", VENT.x, VENT.y, 0.6);
        say(`vent-${p.id}`, VENT.x, 540, pick(LINES.vent, p, t), t + 0.4, { dur: 2.4 });
      },
    },
  ];
  // Ce qui sert devant soi (debout, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => u.on === body.ground && x >= u.x1 && x <= u.x2) || null;
  }
  const spot = (me) => useAt(me) || (SEATS.includes(me.body.ground) && !me.body.sit);

  function satOn(person, ground, t, crowd = []) {
    const x = person.body.x / K;
    const y = person.body.y / K;
    const line = (key, extra = {}) => say(`sit-${person.id}`, x, y - 150, pick(LINES[key], person, t), t + 0.2, { dur: 2.4, ...extra });
    if (ground === tubDeck) {
      sfx("thunk", x, y, 0.35);
      ring(x, 816, t, 1.4);
      line("tub");
      if (window.WorldMaps.desktop && crowd.filter((p) => p.body.ground === tubDeck && p.body.sit).length > 1) {
        ring(x - 24, 816, t + 0.08, 1.1);
        say("tub-crew", x, y - 190, "Croisière de luxe. Cap sur la cascade.", t + 0.15, { dur: 2.5 });
      }
    } else if (ground === railLeft || ground === railMid || ground === railFar || railRight.includes(ground)) line("rail");
    else if (ground === walkEdge || ground === step) line("edge");
    else if (ground === pipeSeat) {
      sfx("clong", x, PIPE, 0.15);
      line("pipe");
    } else if (ground === cartTop) {
      cartAt = t;
      sfx("cart", x, 730, 0.6);
      line("cart");
    } else if (ground === greyFlange) {
      sfx("psst", x, 262, 0.4);
      line("flange");
    }
  }

  // Atterrir : le gros tuyau sonne (plus ou moins fort), le cuivre tinte, les planches clapotent.
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    const y = person.body.y / K;
    const hard = clamp((person.body.landSpeed || 0) / 1100, 0, 1);
    if (pipe.includes(ground)) {
      sfx("clong", x, y, 0.08 + hard * 0.3);
      pipeHit = { x, at: t, k: 0.4 + hard };
      burst("dust", x, y + 2, 3, t, { spread: 40 });
    } else if (copper.includes(ground) || ground === greyFlange) sfx("clink", x, y, 0.25 + hard * 0.3);
    else if (ground === tubDeck || RAFTS.some((raft) => raft.surface === ground)) {
      sfx("plop", x, y, 0.4);
      ring(x, y + 18, t, 1.2);
    }
  }
  // Le gros tuyau qui vibre là où l'on vient d'atterrir.
  let pipeHit = { x: 0, at: -99, k: 0 };
  function pipeRing(c, t) {
    const age = t - pipeHit.at;
    if (age < 0 || age > 0.8) return;
    const k = age / 0.8;
    c.lineWidth = 2;
    for (let i = 0; i < 2; i += 1) {
      const r = 16 + (k + i * 0.3) * 60;
      c.beginPath();
      c.arc(pipeHit.x, PIPE + 50, r, Math.PI * 1.15, Math.PI * 1.85);
      c.strokeStyle = `rgba(230, 255, 210, ${(1 - k) * 0.5 * pipeHit.k})`;
      c.stroke();
    }
  }

  // Les douches (nager sous une cascade), les plongeons, l'arrivée.
  const showered = new Map();
  const splashedLine = new Map();
  const arrival = new Map();
  function inWater(person, t) {
    const b = person.body;
    const x = b.x / K;
    CASCADES.forEach((cas) => {
      if (x < cas.x1 - 6 || x > cas.x2 + 6) return;
      if (Math.random() < 0.5) burst("drop", x + (Math.random() - 0.5) * 30, b.y / K - 110, 1, t, { spread: 20, up: 40 });
      if (t - (showered.get(person.id) ?? -9) < 8) return;
      showered.set(person.id, t);
      sfx("splash", x, cas.base, 0.4);
      say(`shower-${person.id}`, x, b.y / K - 160, pick(LINES.shower, person, t), t, { dur: 2 });
    });
  }
  function splashed(person, t) {
    const x = person.body.x / K;
    ring(x, WATER + 12, t, 1.8);
    ring(x, WATER + 12, t + 0.2, 1.2);
    burst("drop", x, WATER, 10, t, { spread: 40, up: 260 });
    const came = arrival.get(person.id);
    if (came !== undefined && t - came < 4 && x > 1380) {
      say(`forgot-${person.id}`, x, WATER - 170, pick(LINES.forgot, person, t), t + 0.3, { dur: 2.8 });
      return;
    }
    if (t - (splashedLine.get(person.id) ?? -99) < 25 || hash(person.id + Math.floor(t)) % 3) return;
    splashedLine.set(person.id, t);
    say(`splash-${person.id}`, x, WATER - 170, pick(LINES.splash, person, t), t + 0.2, { dur: 2 });
  }
  // Arriver par l'échelle (la plaque claque en haut) ; arriver par la cascade (plouf, voir splashed).
  function arrived(person, t) {
    arrival.set(person.id, t);
    const b = person.body;
    if (Math.abs(b.x - SPAWN.x) < 12 && Math.abs(b.y - SPAWN.y) < 14) {
      sfx("clong", GRATES[0].x, GRATES[0].y, 0.4);
      burst("dust", GRATES[0].x, GRATES[0].y + 12, 8, t, { spread: 90 });
    }
  }

  const seen = new WeakMap();
  function watch(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const now = { down: Boolean(body.k & KEY.down), landed: body.landed, sit: body.sit, splashed: body.splashed };
      const was = seen.get(person);
      seen.set(person, now);
      if (!was) {
        arrived(person, t);
        continue;
      }
      if (now.down && !was.down) {
        useAt(person)?.use(person, t, crowd);
        if (atGate(body) && body.ground === walkRight) {
          gateAt = t;
          sfx("creak", GATE.x, 300, 0.6);
          sfx("clong", GATE.x, 300, 0.2);
        }
      }
      if (now.landed !== was.landed && body.ground) landedOn(person, body.ground, t);
      if (now.sit && !was.sit) satOn(person, body.ground, t, crowd);
      if (now.splashed !== was.splashed && body.splashed) splashed(person, t);
      if (body.swim) inWater(person, t);
    }
  }

  // La chasse d'eau : l'annonce et le grondement, chez tout le monde (l'heure est commune).
  let lastFlush = null;
  function flushSounds(t) {
    const n = Math.floor(t / FLUSH);
    if (lastFlush !== null && n !== lastFlush && flushOn(n)) {
      sfx("whoosh", 836, 300, 0.8);
      sfx("gurgle", 836, 600, 0.7);
      say("flush", 836, 70, "Quelqu'un a tiré la chasse, là-haut.", t, { big: true, dur: 4, color: "#9cff7a" });
    }
    lastFlush = n;
  }

  // ---------- Dessin ----------

  // L'illustration ; le haut de la baignoire, qui dépassait sur le mur, est recouvert par des briques voisines (la
  // baignoire de l'image est redessinée là où le courant l'a menée) ; les affiches ; le canal à l'arrêt.
  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#2a1a3a";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, Maps.H);
    onImage(ctx, (c) => {
      cover(c, image, 300, 712, 505, 752, 505, 712);
      cover(c, image, 985, 712, 1059, 752, 710, 712);
      posters(c, pieces(image));
      canal(c, 0);
      cover(c, image, 0, 880, 1672, 941);
    });
  }

  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    clock = t;
    watch(t, crowd);
    flushSounds(t);
    steamSounds(t);
    pushDuck(t, crowd);
    listen(crowd, performance.now());
    const image = salle();
    if (!image) return;
    const bitsOf = pieces(image);
    onImage(ctx, (c) => {
      caustics(c, t);
      lanterns(c, t);
      gate(c, image, t);
      valves(c, image, t);
      eyes(c, t, crowd);
      spiders(c, t);
      canal(c, t);
      cascades(c, t);
      cart(c, t, bitsOf);
      floating(c, t, crowd, bitsOf);
      rumour(c, t, crowd);
      cover(c, image, 0, 880, 1672, 941);
      flies(c, t);
      sign(c, t);
      pipeRing(c, t);
      drips(c, t);
      rats(c, t, crowd);
      steam(c, t);
      drawBits(c, t, dt);
    });
  }

  // Le caddie échoué (il tremble quand on s'assoit dessus).
  const cart = (c, t, bitsOf) => drawPiece(c, bitsOf.cart, cartAt > t - 0.8 ? Math.sin((t - cartAt) * 60) * 2 : 0, Math.sin(t * 0.9) * 0.6);

  // Devant les personnages : l'eau sur ceux qui nagent (et, par-dessus, ce qui flotte à côté d'eux), le devant de la
  // baignoire sur qui est dedans, les rayons des grilles et leur poussière, les mâchoires, l'écho, les bulles et la
  // flèche ↓.
  function animateFront(ctx, t, crowd) {
    const image = salle();
    if (image) {
      const bitsOf = pieces(image);
      onImage(ctx, (c) => {
        const wet = [];
        for (const person of crowd) {
          const b = person.body;
          const feet = b.y / K;
          if (feet <= WATER - 2 || b.climb) continue;
          const x = b.x / K;
          const deep = feet - WATER > 40;
          const top = deep ? Math.min(WATER - 4, feet - 120) : WATER - 4;
          c.save();
          c.beginPath();
          c.rect(x - 48, top, 96, FOOT - top);
          c.clip();
          c.globalAlpha = deep ? 0.9 : 0.84;
          c.drawImage(waterBase(), 0, TOP, 1672, FOOT - TOP);
          drawStrip(c, 1, t, false);
          drawStrip(c, 2, t, false);
          c.restore();
          if (!deep) {
            c.beginPath();
            c.ellipse(x, WATER - 2, 30 + ((t * 26) % 14), 4.5, 0, 0, TAU);
            c.lineWidth = 1.8;
            c.strokeStyle = "rgba(226, 255, 190, .7)";
            c.stroke();
          }
          cover(c, image, x - 50, 880, x + 50, 941);
          wet.push([x, top]);
        }
        if (wet.length) {
          c.save();
          c.beginPath();
          for (const [x, top] of wet) c.rect(x - 48, top, 96, FOOT - top);
          c.clip();
          bare = true;
          cart(c, t, bitsOf);
          floating(c, t, [], bitsOf);
          bare = false;
          c.restore();
        }
        if (crowd.some((p) => p.body.ground === tubDeck)) {
          const tub = tubAt(t);
    window.KafRecits?.cue("egouts","bain",null,P(tub.x));
          drawPiece(c, bitsOf.tubFront, tub.x - 500, tub.y, tub.tilt);
        }
        beams(c, t);
        motes(c, t);
        chomp(c, t);
      });
    }
    // Dans l'appli, l'eau répond aux nageurs par des anneaux phosphorescents.
    if (window.WorldMaps.desktop) onImage(ctx, (c) => {
      for (const person of crowd) {
        const b = person.body;
        if (!b.swim || b.climb) continue;
        const x = b.x / K, y = b.y / K;
        const phase = (t * 1.8 + String(person.id).length * 0.7) % 1;
        c.save(); c.globalAlpha = (1 - phase) * 0.38; c.strokeStyle = "#8affc2"; c.lineWidth = 2;
        c.beginPath(); c.ellipse(x, Math.min(WATER - 5, y - 28), 8 + phase * 25, 3 + phase * 7, 0, 0, TAU); c.stroke(); c.restore();
      }
    });
    drawEchoes(ctx, performance.now());
    talk.draw(ctx, t);
    A.hints(ctx, t, crowd, climbs, spot);
  }

  Maps.define({
    id: "egouts",
    name: "Les Égouts",
    indoor: true,
    art: { salle: "/assets/monde/egouts/salle.webp?v=1" },
    spawn: SPAWN,
    surfaces,
    climbs,
    waters: [{ x1: -40, x2: W + 40, y: P(WATER), bottom: P(BED) }],
    launchers,
    exits: [
      // En haut de l'échelle, par la grille : on ressort sur la plaque d'égout de la rue des Toits.
      // (juste à côté de la plaque, hors de son jet de vapeur, qui nous renverrait sur un toit).
      { side: "top", x1: P(290), x2: P(380), y: P(LADDER.top) + 2, to: "toits", spawn: { x: 462, y: 629, d: 1 } },
      // ↓ devant la grille de fer forgé : on remonte par l'oubliette, au bord du trou.
      { to: "oubliettes", door: { x: P(GATE.x), w: P(96), y: P(WALK_R) }, spawn: { x: 452, y: 566, d: 1 } },
    ],
    paintSky,
    animate,
    animateFront,
  });
})();
