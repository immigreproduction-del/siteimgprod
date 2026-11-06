/* La gare d'Armadillo (ARMADILLO STATION) — derrière le dispensaire : on y arrive du dispensaire par le coin du fond, à
   droite (là où était la bâche, à Armadillo), entre les tonneaux et les caisses. Au bout de l'allée de gauche, le long de
   la clôture : le saloon (la sortie est prête : elle s'ouvre le jour où la carte du centre d'Armadillo existe).
   Le décor est une illustration (assets/monde/armadillo-gare/gare.webp, ciel détouré : le vrai ciel passe derrière) ;
   devant.webp garde ce qui repasse devant qui est derrière (le chariot, les tonneaux, les sacs, le drap, les poteaux du
   porche). L'affiche WANTED pend au bec du château d'eau, les lanternes sous l'auvent.
   Toute la carte est en 2,5D (physics.js, zone walk auto à plusieurs niveaux) : ← / → le long du quai, ↑ / ↓ en
   profondeur, on rapetisse franchement au fond et l'on passe devant et derrière ce qui est posé sur les planches. Les
   marches montent au porche, où l'on longe la façade. Les rails sont au train : on ne descend pas du quai. Sauter fait un
   petit bond, sauf contre un fond ou un objet (Espace, ou ↑ là où rien ne sert) : un vrai saut, pour grimper.
   Chemins :
   - le banc, la malle → l'auvent → l'enseigne ARMADILLO STATION → les toits → le pignon vert → la cheminée ;
   - les tonneaux et les caisses du quai, le fauteuil, le chariot ;
   - la grande caisse → l'échelle du château d'eau → la passerelle → le toit de la cuve, le bec.
   Le train, le même qu'à la Gare (la loco verte KAF EXPRESS et ses trois voitures KAFRAIL), sur l'horaire de la
   ligne (ligne.js, l'heure commune, le même pour tout le monde) : il passe deux fois par tour. À l'aller, il vient
   de Kafville par la gauche : terminus, on descend, il repart vers la droite, vers nulle part. Au retour, il arrive
   de nulle part par la droite et repart vers la gauche, vers la Gare Kafville : c'est celui qu'on prend. À chaque
   passage, le chef de gare annonce, la cloche sonne, il entre, freine, s'arrête, on ouvre les portes, des voyageurs
   descendent, d'autres montent ; le chef siffle, il repart. ↓ au bord du quai devant une porte ouverte : on monte (on
   se voit à la vitre), et l'on arrive à la Gare. Le tableau des départs, sous l'auvent, donne l'heure du prochain train.
   Ce qui sert (↑ contre le décor ; ↓ sur ce qui sert là-haut ; la flèche jaune le dit) : le tableau, les lanternes, la
   porte (le télégraphiste répond), la fenêtre du télégraphe, la malle, les tuyaux, les caisses, les tonneaux, le
   chariot, les sacs, le drap ; le tonneau sous le bec (↓ à côté : l'eau tombe, on boit) ; là-haut la vanne de la passerelle (l'eau tombe aussi), la cuve,
   la cheminée, l'enseigne. ↓ au bord du quai sans train : on écoute le rail. Rentrer dans le chef de gare ou un voyageur :
   il parle (chacun a ses phrases, jamais deux fois de suite les mêmes).
   La vie : la fumée du poêle, la poussière et les virevoltants poussés par le vent, les corbeaux, un chien qui dort sous
   le quai ; le soir, les lanternes et les fenêtres s'allument, le train a son phare.
   Le son : l'air western de la zone d'Armadillo (sound.js), le même au même moment dans les deux cartes. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const Physics = window.WorldPhysics;
  const KEY = Physics.KEY;
  const { W, H } = Maps;
  const { TAU, clamp } = A;
  const Art = () => window.WorldArt;

  // Les positions sont relevées sur l'illustration (2000 × 1126) puis ramenées à la carte (1280 × 720).
  const K = W / 2000;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const art = () => Maps.armagare?.img || {};
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), y === undefined ? undefined : P(y), vol);
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const rand = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // La nuit, les gens du décor dorment (sky.js) ; seed propre à cette gare (son chef n'est pas celui de Kafville).
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`armagare-${seed}`, t));
  // Les voyageurs aux vitres du train : les mêmes qu'à la Gare (c'est le même train).
  const riding = (car, D) => !window.WorldSky?.asleep?.(`train-voiture${car}`, D);
  const bubbles = A.bubbles();
  let away = false;
  const say = (key, x, y, text, t, extra) => { if (!away) bubbles.say(key, P(x), P(y), text, t, extra); };
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  }
  function inked(c, fill, line = 3) {
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = "#2a1712";
    c.stroke();
  }

  // ---------- Le quai, en profondeur ----------
  // Deux niveaux : les grandes planches, le plancher du porche (reliés par les marches). Le fond des planches suit le pied
  // du décor : la clôture de l'allée, le soubassement du porche, la rangée de tonneaux, le coin du fond (vers le
  // dispensaire), les caisses, la grande caisse du château d'eau, le dessous de la cuve. Sur les planches, des
  // îlots (le chariot, les tonneaux, les sacs, le drap) : on passe devant ou derrière, pas au travers.
  const FRONT = 858;
  const PORCH = { x1: 303, x2: 1090, back: 632, front: 652 };
  const STAIRS = { x1: 880, x2: 1072 };
  const DECK_BACK = [
    [0, 692], [47, 684], [296, 623], [298, 692], [1362, 692], [1368, 640], [1390, 622], [1424, 622], [1426, 652],
    [1500, 652], [1502, 672], [1547, 672], [1548, 786], [1701, 786], [1702, 722], [1932, 722], [1933, 752], [2000, 752],
  ];
  const ISLANDS = [
    [297, 312, 600, 692],      // le coin du porche : le bout de l'allée
    [0, 272, 735, 840],        // le chariot
    [272, 430, 768, 808],      // les deux tonneaux et le seau
    [430, 495, 738, 792],      // la caisse
    [655, 858, 775, 828],      // les sacs et les tonneaux couchés
    [853, 1104, 785, 846],     // les trois tonneaux
    [1702, 1855, 772, 822],    // le drap
    [1855, 1932, 778, 824],    // le tonneau du château d'eau
  ];
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const inStairs = (x) => x >= STAIRS.x1 && x <= STAIRS.x2;
  const inPorch = (x) => x >= PORCH.x1 && x <= PORCH.x2;
  // Le fond à cette abscisse, pour qui est à cette profondeur : un îlot arrête à son pied, le porche et les marches
  // sont plus au fond que les planches.
  function backAt(x, lane) {
    for (const [x1, x2, y1, y2] of ISLANDS) if (x >= x1 && x < x2 && lane >= y1 && lane <= y2 + 1) return y2;
    if (inStairs(x)) return PORCH.back;
    if (inPorch(x) && lane <= PORCH.front + 1) return PORCH.back;
    return lerpLine(DECK_BACK, x);
  }
  // Nettement plus petit au fond : la perspective du dessin (un tonneau du fond fait les deux tiers de ceux du bord).
  const scaleAt = (y) => 0.7 + 0.55 * clamp((y - 620) / (FRONT - 620), 0, 1.1);
  // Le sol de la zone : personne n'y atterrit (fallBack : on retombe à la profondeur d'où l'on a sauté).
  const floors = [span(0, 2000, FRONT, { solid: true })];
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(600), y2: P(FRONT), walk: true, auto: true, stay: true, fallBack: true, floors,
    back: (x, y) => P(backAt(x / K, y === undefined ? 9999 : y / K)),
    scale: (y) => scaleAt(y / K),
    // ↑ contre le fond sert l'objet devant soi (là où la flèche jaune le montre) : il n'y fait pas sauter. Ailleurs, si.
    upLeap: (x, y) => !backSpotFor(x / K, y / K) && !surBouton(x / K, y / K),
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  const atBack = (body) => body.aisle && laneOf(body) <= P(backAt(body.x / K, laneOf(body) / K)) + 1.5;
  const atFront = (body) => body.aisle && laneOf(body) >= P(FRONT) - 1.5;

  // ---------- Le décor où l'on grimpe ----------
  const GROUND = 965;     // le ballast, entre les rails (au train, aux virevoltants et au cowboy)
  // Les sièges.
  const cartS = span(24, 250, 705, { seat: true });
  const benchS = span(770, 846, 605, { seat: true });
  const sofaS = span(1208, 1265, 655, { seat: true });
  // Ce qui est posé sur les planches.
  const barrelsLeft = span(287, 422, 712, { keep: true });
  const crateLeft = span(430, 492, 722, { keep: true });
  const sacksS = span(665, 725, 748);
  const pileS = span(735, 832, 682, { keep: true });
  const barrelsFront = [span(858, 935, 725), span(946, 1016, 736), span(1025, 1096, 747)];
  const barrelsBack = [span(1100, 1200, 628), span(1268, 1360, 632)];
  const chestS = span(682, 755, 586, { keep: true });
  const cratesBack = [span(1424, 1500, 603), span(1502, 1560, 622)];
  const crateBig = span(1550, 1700, 678, { keep: true });
  const crateBox = span(1590, 1660, 648, { keep: true });
  const tableS = span(1706, 1850, 726, { keep: true });
  const barrelTower = span(1862, 1926, 733);
  const fenceS = path([[0, 625], [300, 580]]);
  // Le porche et les toits.
  const awningS = span(290, 1094, 478, { keep: true });
  const signS = span(822, 1072, 375, { keep: true });
  const roofLeft = path([[306, 460], [355, 402], [644, 402]]);
  const roofMain = path([[640, 458], [665, 352], [1165, 352], [1225, 458]]);
  const roofBack = span(570, 880, 318);
  const gableLeft = path([[360, 345], [460, 290], [565, 345]]);
  const gableS = path([[895, 345], [1000, 258], [1115, 342]]);
  const chimneyS = span(1108, 1136, 332, { keep: true });
  // Le château d'eau.
  const walkwayS = span(1522, 1925, 372, { keep: true });
  const tankS = path([[1570, 232], [1714, 140], [1860, 232]]);
  const spoutS = path([[1820, 245], [1870, 232], [1905, 226]]);
  spoutS[1].keep = true;   // le bout du bec : ↓ y touche l'affiche WANTED pendue dessous
  const SEATS = [cartS, benchS, sofaS];
  const surfaces = [
    cartS, benchS, sofaS,
    barrelsLeft, crateLeft, sacksS, pileS, ...barrelsFront, ...barrelsBack, chestS, ...cratesBack, crateBig, crateBox, tableS, barrelTower,
    ...fenceS, awningS, signS, ...roofLeft, ...roofMain, roofBack, ...gableLeft, ...gableS, chimneyS,
    walkwayS, ...tankS, ...spoutS,
  ];
  // L'échelle du château d'eau : depuis la grande caisse, jusqu'à la passerelle.
  const LADDERS = [{ x1: P(1556), x2: P(1592), y1: P(372), y2: P(680) }];
  const climbs = [ZONE, ...LADDERS];

  // ---------- L'heure ----------
  const PARIS = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  let parisAt = { s: -1, h: 0, m: 0, sec: 0 };
  function paris(t) {
    const s = Math.floor(t);
    if (s !== parisAt.s) {
      const parts = {};
      for (const part of PARIS.formatToParts(new Date(s * 1000))) parts[part.type] = part.value;
      parisAt = { s, h: Number(parts.hour) % 24, m: Number(parts.minute), sec: Number(parts.second) };
    }
    return parisAt;
  }
  const hhmm = (t) => {
    const { h, m } = paris(t);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  // ---------- Le train ----------
  // Le même train qu'à la Gare : ses dessins sont repris tels quels (en px de l'illustration de la Gare, 1672 de large :
  // G les ramène à celle-ci). Il est décrit comme à l'aller (il entre par la gauche et repart à droite ; head = le nez
  // de la loco, à droite ; les voitures suivent à sa gauche), et retourné au retour (heading -1, MIR). L'horaire est
  // celui de la ligne (ligne.js) : chaque passage se décrit sur PERIOD s qui finissent au départ (phase).
  const LINE = window.KafLine;
  const PERIOD = LINE.PERIOD;
  const T = { announce: 137, whistleFar: 143, bell: 146, arrive: 149, stop: 160, open: 161.5, call: 166, whistle: 173, close: 176.4, shut: 177.4, cry: 178.6, leave: 12 };
  const G = 2000 / 1672;
  const RAIL = 983;              // le rail de devant, ici (où roulent les roues)
  const RAIL_Y = 858;            // le même, à la Gare
  const TOP = 548;               // le haut des dessins du train (Gare)
  const LOCO = 360;
  const CAR = 430;
  const GAP = 10;
  const CARS = 3;
  const LENGTH = LOCO + CARS * (CAR + GAP);
  const STOP = 1660;             // le nez à l'arrêt (Gare) : la loco au bout du quai, les voitures tout le long
  const START = -40;             // hors de l'écran, à gauche
  const PULL = (2 * (1672 + 60 + LENGTH - STOP)) / (T.leave * T.leave);
  const DOOR_AT = [110, 320];    // les deux portes de chaque voiture, depuis son bout gauche
  const DOOR_W = 64;
  const carLeft = (head, i) => head - LOCO - (i + 1) * (CAR + GAP);
  // Le sens du passage du moment (ou du prochain) : 1 à l'aller (vers la droite), -1 au retour (tout est retourné
  // autour du milieu de l'écran : MIR en px de la Gare, mx en px d'ici).
  let heading = 1;
  const MIR = (x) => (heading < 0 ? 1672 - x : x);
  const mx = (x) => (heading < 0 ? 2000 - x : x);
  // Du repère du train (Gare) à celui de cette carte : x × G, et le rail de la Gare posé sur celui d'ici.
  const trainX = (x) => MIR(x) * G;
  const trainY = (y) => RAIL - (RAIL_Y - y) * G;
  // Les portes à l'arrêt, ici (en px de cette illustration), à l'aller ; au retour, retournées.
  const EAST_DOORS = [];
  for (let i = 0; i < CARS; i += 1) for (const o of DOOR_AT) EAST_DOORS.push((carLeft(STOP, i) + o) * G);
  const doorsFor = (dir) => (dir < 0 ? EAST_DOORS.map((x) => 2000 - x) : EAST_DOORS);
  let DOORS = doorsFor(heading);
  function setHeading(dir) {
    if (dir === heading) return;
    heading = dir;
    DOORS = doorsFor(dir);
    placeDoorKeys();
  }
  function passenger(t) {
    const v = LINE.visit("armagare", t);
    setHeading(v.dir);
    const phase = v.phase;
    if (phase < T.leave) return { head: STOP + 0.5 * PULL * phase * phase, speed: PULL * phase, doors: 0, phase, state: "depart", departure: v.departure, dir: v.dir, to: v.to };
    if (phase < T.arrive) return null;
    const departure = v.departure;
    if (phase < T.stop) {
      const k = (phase - T.arrive) / (T.stop - T.arrive);
      return { head: START + (STOP - START) * (1 - (1 - k) ** 2), speed: (2 * (STOP - START) / (T.stop - T.arrive)) * (1 - k), doors: 0, phase, state: "arrive", departure, dir: v.dir, to: v.to };
    }
    const doors = phase < T.open - 0.8 ? 0 : phase < T.open ? (phase - (T.open - 0.8)) / 0.8
      : phase < T.close ? 1 : phase < T.shut ? 1 - (phase - T.close) / (T.shut - T.close) : 0;
    return { head: STOP, speed: 0, doors, phase, state: "quai", departure, dir: v.dir, to: v.to };
  }
  // Le prochain départ (vers Kafville : dir -1).
  const nextDeparture = (t, dir) => LINE.next("armagare", t, dir).at;
  function onTrain(c, draw) {
    c.save();
    c.translate(0, RAIL);
    c.scale(G, G);
    c.translate(0, -RAIL_Y);
    if (heading < 0) {
      c.translate(1672, 0);
      c.scale(-1, 1);
    }
    draw(c);
    c.restore();
  }

  // ---------- Les dessins du train (une fois, en px de la Gare × RES) ----------
  const RES = 1.6;
  const INK = Ink.INK;
  let backwardText = false;
  function sprite(w, h, draw, res = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * res);
    canvas.height = Math.ceil(h * res);
    const c = canvas.getContext("2d");
    c.scale(res, res);
    c.lineJoin = "round";
    c.lineCap = "round";
    // Les sprites du train du retour : leurs inscriptions sont écrites à l'envers, pour se lire à l'endroit une fois
    // le train retourné.
    if (backwardText) {
      for (const name of ["fillText", "strokeText"]) {
        const write = c[name].bind(c);
        c[name] = (text, x, y) => { c.save(); c.translate(x, y); c.scale(-1, 1); write(text, 0, 0); c.restore(); };
      }
    }
    draw(c);
    return canvas;
  }
  const inkT = (c, fill, line = 3) => {
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  };
  const CREAM = "#f4e6c6";
  const GREEN = "#2f6656";
  const GREEN_DARK = "#224c41";
  const GOLDEN = "#e9b949";
  const RED = "#c8503f";
  const STEEL = "#3b3540";
  const FRAME = "#2a2532";
  const WINDOWS = [[18, 64], [158, 204], [226, 272], [366, 412]];
  const WIN_Y = [606, 666];
  const DOOR_Y = [600, 730];

  // Une tête de voyageur derrière une vitre (dans le dessin : elle voyage avec le train).
  function rider(c, x, color, eyes, turn) {
    c.save();
    rr(c, x - 17, 652, 34, 20, 9);
    inkT(c, color, 2);
    c.beginPath();
    c.arc(x, 638, 14, 0, TAU);
    inkT(c, color, 2);
    c.fillStyle = "#fff";
    for (const dx of [-5, 5]) {
      c.beginPath();
      c.ellipse(x + dx + turn * 3, 636, 3.2, 4, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = INK;
    for (const dx of [-5, 5]) {
      c.beginPath();
      c.arc(x + dx + turn * 4, 637 - eyes, 1.8, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function carSprite(index, empty = false) {
    return sprite(CAR + 8, 300, (c) => {
      c.translate(4, -TOP);
      // Le châssis, les coffres et les cadres des bogies (les roues tournent à part).
      c.fillStyle = FRAME;
      c.fillRect(10, 750, CAR - 20, 34);
      for (const [x, w] of [[146, 54], [214, 40], [262, 34]]) {
        rr(c, x, 758, w, 24, 4);
        inkT(c, "#3e3746", 2);
      }
      for (const bx of [70, CAR - 70]) {
        rr(c, bx - 54, 790, 108, 24, 7);
        inkT(c, STEEL, 2.5);
        c.strokeStyle = "#5b5363";
        c.lineWidth = 2;
        for (const sx of [-8, 0, 8]) {
          c.beginPath();
          c.moveTo(bx + sx, 794);
          c.lineTo(bx + sx, 810);
          c.stroke();
        }
      }
      // La caisse : crème autour des vitres, vert en bas, filets dorés.
      c.save();
      rr(c, 0, 586, CAR, 168, 12);
      c.clip();
      c.fillStyle = GREEN;
      c.fillRect(0, 586, CAR, 168);
      c.fillStyle = CREAM;
      c.fillRect(0, 586, CAR, 94);
      c.fillStyle = "rgba(255, 255, 255, .35)";
      c.fillRect(0, 588, CAR, 5);
      c.fillStyle = "rgba(0, 0, 0, .16)";
      c.fillRect(0, 734, CAR, 20);
      c.fillStyle = "rgba(255, 255, 255, .12)";
      c.fillRect(0, 686, CAR, 8);
      c.fillStyle = GOLDEN;
      c.fillRect(0, 678, CAR, 6);
      c.fillRect(0, 597, CAR, 2.5);
      c.restore();
      rr(c, 0, 586, CAR, 168, 12);
      c.lineWidth = 3.5;
      c.strokeStyle = INK;
      c.stroke();
      // Le toit arrondi, ses aérateurs.
      c.beginPath();
      c.moveTo(4, 592);
      c.quadraticCurveTo(8, 571, 32, 568);
      c.lineTo(CAR - 32, 568);
      c.quadraticCurveTo(CAR - 8, 571, CAR - 4, 592);
      c.closePath();
      inkT(c, "#4c5864", 3);
      c.strokeStyle = "#71808e";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(30, 575);
      c.lineTo(CAR - 30, 575);
      c.stroke();
      for (const vx of [96, 215, 334]) {
        rr(c, vx - 16, 560, 32, 10, 4);
        inkT(c, "#5d6a77", 2);
      }
      // Les vitres : trouées (on voit le quai derrière), un voile de verre et un reflet. Quelques voyageurs.
      const riders = empty ? [] : [[[2, "#ff9b3d", 1, -1]], [[1, "#58a6ff", 2, 1], [3, "#ffd32e", 0, -1]], [[0, "#ff5c8a", 1, 1], [2, "#50d2a0", 2, -1]]][index] || [];
      c.globalCompositeOperation = "destination-out";
      for (const [x1, x2] of WINDOWS) {
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
        c.fill();
      }
      for (const dx of DOOR_AT) c.fillRect(dx - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
      c.globalCompositeOperation = "source-over";
      for (const [w, color, eyes, turn] of riders) rider(c, (WINDOWS[w][0] + WINDOWS[w][1]) / 2, color, eyes, turn);
      for (const [x1, x2] of WINDOWS) {
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
        c.fillStyle = "rgba(180, 222, 245, .26)";
        c.fill();
        c.save();
        c.clip();
        c.fillStyle = "rgba(255, 255, 255, .38)";
        c.beginPath();
        c.moveTo(x1 + 8, WIN_Y[1]);
        c.lineTo(x1 + 22, WIN_Y[1]);
        c.lineTo(x2 - 4, WIN_Y[0] + 10);
        c.lineTo(x2 - 4, WIN_Y[0]);
        c.lineTo(x2 - 12, WIN_Y[0]);
        c.closePath();
        c.fill();
        c.restore();
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
        c.lineWidth = 4;
        c.strokeStyle = INK;
        c.stroke();
        rr(c, x1 - 4, WIN_Y[0] - 4, x2 - x1 + 8, WIN_Y[1] - WIN_Y[0] + 8, 12);
        c.lineWidth = 2;
        c.strokeStyle = "#b99a62";
        c.stroke();
      }
      // L'encadrement des portes, les mains courantes dorées, la marche.
      for (const dx of DOOR_AT) {
        c.strokeStyle = INK;
        c.lineWidth = 4;
        c.strokeRect(dx - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
        c.strokeStyle = GOLDEN;
        c.lineWidth = 3;
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(dx + side * (DOOR_W / 2 + 7), 640);
          c.lineTo(dx + side * (DOOR_W / 2 + 7), 712);
          c.stroke();
        }
        rr(c, dx - DOOR_W / 2 - 4, 730, DOOR_W + 8, 12, 3);
        inkT(c, "#4a4452", 2.5);
      }
      // KAFRAIL et le numéro de la voiture.
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `700 22px ${Maps.SIGN}`;
      c.lineWidth = 4;
      c.strokeStyle = GREEN_DARK;
      c.strokeText("KAFRAIL", 215, 712);
      c.fillStyle = GOLDEN;
      c.fillText("KAFRAIL", 215, 712);
      for (const nx of [40, CAR - 40]) {
        c.beginPath();
        c.arc(nx, 710, 13, 0, TAU);
        inkT(c, GOLDEN, 2.5);
        c.font = `700 16px ${Maps.SIGN}`;
        c.fillStyle = GREEN_DARK;
        c.fillText(String(index + 1), nx, 711);
      }
    }, RES);
  }

  // La loco de la Gare (le nez à droite, à LOCO de l'arrière). Dans le dessin, l'arrière est à BACK px du bord
  // gauche ; un point x de la loco de la Gare est à onLoco(head, x) quand son nez est en head.
  const BACK = 8;
  const onLoco = (head, x) => head - LOCO + x;
  function locoSprite() {
    return sprite(LOCO + 60, 300, (c) => {
      c.translate(BACK, -TOP);
      const plate = (text, x, y, size, color) => {
        c.save();
        c.translate(x, y);
        c.font = `700 ${size}px ${Maps.SIGN}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = color;
        c.fillText(text, 0, 0);
        c.restore();
      };
      // Le châssis, la traverse rouge et le chasse-pierres.
      c.fillStyle = FRAME;
      c.fillRect(0, 738, 352, 36);
      rr(c, 340, 724, 26, 34, 4);
      inkT(c, RED, 2.5);
      for (const by of [732, 750]) {
        rr(c, 364, by - 4, 12, 8, 3);
        inkT(c, "#8a8494", 2);
      }
      c.beginPath();
      c.moveTo(340, 758);
      c.lineTo(402, 812);
      c.lineTo(340, 812);
      c.closePath();
      inkT(c, RED, 3);
      c.strokeStyle = "#8e3229";
      c.lineWidth = 2.5;
      for (let i = 1; i < 5; i += 1) {
        c.beginPath();
        c.moveTo(340 + i * 10, 758 + i * 8.7);
        c.lineTo(340 + i * 10, 812);
        c.stroke();
      }
      // La cabine : toit, grande fenêtre (trouée : le mécanicien y passe la tête), plaque K-01.
      rr(c, 0, 574, 114, 180, 8);
      inkT(c, GREEN, 3.5);
      c.fillStyle = "rgba(255, 255, 255, .14)";
      c.fillRect(4, 578, 106, 6);
      c.fillStyle = GOLDEN;
      c.fillRect(2, 690, 110, 5);
      rr(c, -8, 560, 130, 18, 6);
      inkT(c, "#3a2f3a", 3);
      c.globalCompositeOperation = "destination-out";
      rr(c, 20, 594, 70, 58, 10);
      c.fill();
      c.globalCompositeOperation = "source-over";
      rr(c, 20, 594, 70, 58, 10);
      c.fillStyle = "rgba(180, 222, 245, .2)";
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = INK;
      c.stroke();
      rr(c, 28, 704, 58, 26, 5);
      inkT(c, GOLDEN, 2.5);
      plate("K-01", 57, 718, 17, GREEN_DARK);
      // La chaudière, ses cerclages, ses dômes, la cheminée, la boîte à fumée et le phare.
      rr(c, 108, 628, 214, 96, 30);
      inkT(c, GREEN, 3.5);
      c.fillStyle = "rgba(255, 255, 255, .2)";
      c.fillRect(126, 636, 180, 9);
      c.fillStyle = "rgba(0, 0, 0, .18)";
      c.fillRect(120, 704, 196, 14);
      for (const bx of [158, 212, 266]) {
        c.fillStyle = GOLDEN;
        c.fillRect(bx - 3, 630, 6, 92);
      }
      rr(c, 290, 622, 58, 106, 12);
      inkT(c, "#2a2633", 3.5);
      c.fillStyle = "#8a8494";
      for (let ry = 640; ry < 716; ry += 14) {
        c.beginPath();
        c.arc(300, ry, 2, 0, TAU);
        c.fill();
      }
      rr(c, 300, 566, 30, 62, 4);
      inkT(c, "#2a2633", 3);
      rr(c, 292, 554, 46, 16, 5);
      inkT(c, "#2a2633", 3);
      c.fillStyle = GOLDEN;
      c.fillRect(294, 566, 42, 3);
      c.beginPath();
      c.ellipse(216, 628, 22, 18, 0, Math.PI, TAU);
      inkT(c, "#d9a441", 3);
      c.beginPath();
      c.ellipse(156, 630, 14, 11, 0, Math.PI, TAU);
      inkT(c, "#d9a441", 2.5);
      rr(c, 118, 600, 8, 28, 3);
      inkT(c, "#d9a441", 2);
      rr(c, 318, 596, 30, 26, 5);
      inkT(c, "#d9a441", 2.5);
      c.beginPath();
      c.arc(350, 609, 9, 0, TAU);
      inkT(c, "#fff1b0", 2.5);
      // La plaque KAF EXPRESS et la passerelle de la chaudière.
      rr(c, 160, 686, 108, 24, 6);
      inkT(c, "#d9a441", 2.5);
      plate("KAF EXPRESS", 214, 699, 14, "#5a2a1e");
      c.fillStyle = "#3a3442";
      c.fillRect(108, 724, 240, 9);
      c.strokeStyle = INK;
      c.lineWidth = 2.5;
      c.strokeRect(108, 724, 240, 9);
      // Le cylindre, au-dessus de la roue avant.
      rr(c, 282, 766, 62, 30, 8);
      inkT(c, "#3e3746", 2.5);
    }, RES);
  }
  // Un jeu de sprites par sens.
  const sprites = {};
  const trainSprites = () => {
    if (!sprites[heading]) {
      backwardText = heading < 0;
      sprites[heading] = {
        loco: locoSprite(),
        cars: Array.from({ length: CARS }, (_, i) => carSprite(i)),
        empty: Array.from({ length: CARS }, (_, i) => carSprite(i, true)),
      };
      backwardText = false;
    }
    return sprites[heading];
  };

  // Une roue : jante, rayons qui tournent (angle), moyeu.
  function wheel(c, x, y, r, angle, color = "#3d3842") {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    inkT(c, color, 2.5);
    c.strokeStyle = "rgba(255, 255, 255, .28)";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = angle + (i * TAU) / 6;
      c.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25);
      c.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    }
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.22, 0, TAU);
    inkT(c, GOLDEN, 1.8);
  }

  // Les deux battants d'une porte coulissante (open : 0 fermée, 1 ouverte), coupés au cadre.
  function doorPanels(c, x, open, shake) {
    if (open >= 1) return;
    const half = DOOR_W / 2;
    c.save();
    c.beginPath();
    c.rect(x - half, DOOR_Y[0] + shake, DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
    c.clip();
    for (const side of [-1, 1]) {
      const px = x + side * open * half + (side < 0 ? -half : 0);
      rr(c, px + 1, DOOR_Y[0] + 2 + shake, half - 2, DOOR_Y[1] - DOOR_Y[0] - 4, 3);
      inkT(c, RED, 2.5);
      rr(c, px + 6, DOOR_Y[0] + 14 + shake, half - 12, 40, 5);
      c.fillStyle = "rgba(180, 222, 245, .55)";
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.restore();
  }

  // Le train à l'écran (en px de cette illustration ; dedans, onTrain passe au repère de la Gare). mask : le soir,
  // pour effacer les persos qu'il cache.
  function drawTrain(c, train, t, crowd, mask = false) {
    const sp = trainSprites();
    const head = train.head;
    const angle = (-head / 32) % TAU;
    const shake = train.speed > 20 ? Math.sin(t * 40) * 0.8 : 0;
    onTrain(c, (c) => {
      // Les voitures, de la queue à la tête.
      for (let i = CARS - 1; i >= 0; i -= 1) {
        const left = carLeft(head, i);
        if (left > 1700 || left + CAR < -40) continue;
        // Ce qu'on voit par les portes ouvertes : l'intérieur, sombre, et sa lampe.
        if (train.doors > 0) {
          for (const dx of DOOR_AT) {
            const x = left + dx;
            c.fillStyle = `rgba(30, 18, 40, ${0.38 * train.doors})`;
            c.fillRect(x - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
            c.fillStyle = `rgba(255, 220, 150, ${0.55 * train.doors})`;
            c.fillRect(x - DOOR_W / 2, DOOR_Y[0], DOOR_W, 5);
          }
        }
        // La nuit, les voyageurs des vitres sont couchés : la voiture roule vide (sauf un couche-tard).
        c.drawImage(!train.fantome && riding(i, train.departure) ? sp.cars[i] : sp.empty[i], left - 4, TOP + shake, CAR + 8, 300);
        for (const dx of DOOR_AT) doorPanels(c, left + dx, train.doors, shake);
        for (const bx of [70, CAR - 70]) for (const wx of [-30, 30]) wheel(c, left + bx + wx, RAIL_Y - 20, 20, angle * 1.6);
        // L'attelage avec ce qui la précède (à droite).
        c.fillStyle = STEEL;
        c.fillRect(left + CAR - 2, 764, GAP + 4, 8);
      }
      // La loco : la caisse, puis les roues motrices et la bielle.
      const drivers = [150, 222, 294].map((x) => onLoco(head, x));
      c.drawImage(sp.loco, head - LOCO - BACK, TOP + shake, LOCO + 60, 300);
      wheel(c, onLoco(head, 54), RAIL_Y - 22, 22, angle * 1.45);
      wheel(c, onLoco(head, 336), RAIL_Y - 17, 17, angle * 1.9);
      for (const x of drivers) wheel(c, x, RAIL_Y - 32, 32, angle, "#a83a30");
      const pin = (x) => [x - Math.cos(angle) * 15, RAIL_Y - 32 + Math.sin(angle) * 15];
      const [ax, ay] = pin(drivers[0]);
      const [bx, by] = pin(drivers[2]);
      rr(c, bx - 5, by - 5, ax - bx + 10, 10, 5);
      inkT(c, "#c9c3cf", 2.5);
      c.strokeStyle = "#c9c3cf";
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(onLoco(head, 314), 781);
      c.lineTo(bx, by);
      c.stroke();
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      c.stroke();
      if (mask) return;
      if (!train.fantome) driver(c, head, train);
      // Ceux qui sont montés : à une vitre, près de leur porte.
      for (const person of crowd) {
        const ride = aboard.get(person.id);
        if (ride) seated(c, person, carLeft(head, ride.car), ride.side, shake, train);
      }
    });
  }
  // Le mécanicien, à la fenêtre de la cabine : il salue au départ.
  function driver(c, head, train) {
    const person = DRIVER.person;
    const art = Art();
    if (!art) return;
    person.body.d = 1;
    person.anim.turn = 1;
    person.anim.breath += 0.016;
    if (train.state === "depart" && train.phase < 3 && !(person.gesture && performance.now() < person.gesture.until)) person.gesture = { g: 0, until: performance.now() + 1800 };
    const x = onLoco(head, 20);
    c.save();
    rr(c, x, 594, 70, 58, 10);
    c.clip();
    c.translate(x + 38, 700);
    c.scale(1.05 / K / G, 1.05 / K / G);
    art.drawCharacter(c, person, 0, 0, performance.now());
    c.restore();
  }
  // Un joueur monté : sa tête et ses épaules à la vitre voisine de sa porte (le reste de lui ne se voit pas).
  function seated(c, person, carX, side, shake, train) {
    const art = Art();
    if (!art) return;
    const [x1, x2] = WINDOWS[side === 0 ? 0 : 3];
    const ghost = { ...person, body: { ...person.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d: train.speed > 0 ? 1 : -1 }, vanish: 0, appear: 0 };
    c.save();
    rr(c, carX + x1, WIN_Y[0] + shake, x2 - x1, WIN_Y[1] - WIN_Y[0], 9);
    c.clip();
    c.translate(carX + (x1 + x2) / 2, WIN_Y[0] + 16 + (topOf(ghost) * 0.9) / K / G + shake);
    c.scale(0.9 / K / G, 0.9 / K / G);
    art.drawCharacter(c, ghost, 0, 0, performance.now());
    c.restore();
  }

  // ---------- Fumée, vapeur, eau, poussière ----------
  const puffs = [];
  function puff(x, y, n, t, { size = 1, vx = 0, vy = -60, color = "255, 255, 255", life = 2.4 } = {}) {
    if (away) return;
    for (let i = 0; i < n; i += 1) {
      if (puffs.length > 160) puffs.shift();
      puffs.push({ x: x + (Math.random() - 0.5) * 20, y, vx: vx + (Math.random() - 0.5) * 30, vy: vy * (0.7 + Math.random() * 0.6), r: (16 + Math.random() * 14) * size, at: t, life, color });
    }
  }
  function drawPuffs(c, t, dt) {
    const wind = windAt(t);
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = (t - p.at) / p.life;
      if (age > 1 || age < 0) { puffs.splice(i, 1); continue; }
      p.x += (p.vx + wind * 40) * dt;
      p.y += p.vy * dt;
      p.vy *= 1 - dt * 0.6;
      c.globalAlpha = 0.55 * (1 - age);
      c.fillStyle = `rgb(${p.color})`;
      c.beginPath();
      c.arc(p.x, p.y, p.r * (1 + age * 1.8), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  const drops = [];
  function drawDrops(c, dt) {
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const d = drops[i];
      d.vy += 1700 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > d.floor) {
        if (d.splash !== false) for (let k = 0; k < 2; k += 1) splashes.push({ x: d.x, y: d.floor, vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 120, life: 0.4 });
        drops.splice(i, 1);
        continue;
      }
      c.fillStyle = "rgba(150, 210, 255, .9)";
      c.beginPath();
      c.ellipse(d.x, d.y, 3, 6, 0, 0, TAU);
      c.fill();
    }
    for (let i = splashes.length - 1; i >= 0; i -= 1) {
      const s = splashes[i];
      s.life -= dt;
      if (s.life <= 0) { splashes.splice(i, 1); continue; }
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      c.fillStyle = `rgba(170, 220, 255, ${s.life * 2})`;
      c.beginPath();
      c.arc(s.x, s.y, 2.4, 0, TAU);
      c.fill();
    }
  }
  const splashes = [];
  // Le vent : le même pour tout le monde (horloge commune), entre 0,2 et 1,4, avec des rafales.
  const windAt = (t) => 0.8 + 0.4 * Math.sin(t * 0.13) + 0.25 * Math.sin(t * 0.71 + 1) + (Math.sin(t * 0.05) > 0.85 ? 0.5 : 0);

  // Les virevoltants : trois, chacun sa traversée sur l'horloge commune (de droite à gauche, poussés par le vent).
  const WEEDS = [{ lap: 47, off: 0, r: 50, y: GROUND - 4 }, { lap: 71, off: 23, r: 40, y: GROUND + 60 }, { lap: 89, off: 51, r: 62, y: GROUND + 36 }];
  function drawWeeds(c, t) {
    for (const [i, w] of WEEDS.entries()) {
      const k = ((t + w.off) % w.lap) / 14;
      if (k > 1) continue;
      const x = 2080 - k * 2200;
      const hop = Math.abs(Math.sin(k * 26 + i)) * 46 * (1 - 0.3 * i);
      const y = w.y - w.r - hop;
      window.Virevoltant.draw(c, x, y, w.r, -k * 40, i);
      if (hop < 3 && Math.floor(t * 4) !== Math.floor((t - 0.02) * 4)) puff(x, w.y, 1, t, { size: 0.5, vy: -20, color: "230, 170, 100", life: 1 });
    }
  }
  // La poussière portée par le vent, au ras du sol.
  function drawDust(c, t) {
    const wind = windAt(t);
    c.fillStyle = "rgba(240, 190, 120, .55)";
    for (let i = 0; i < 26; i += 1) {
      const speed = 160 + rand(i) * 220;
      const x = 2050 - ((t * speed * wind + rand(i + 9) * 2200) % 2200);
      const y = 700 + rand(i + 3) * 420 + Math.sin(t * 2 + i) * 12;
      c.globalAlpha = 0.25 + 0.35 * rand(i + 5);
      c.beginPath();
      c.ellipse(x, y, 3 + rand(i + 7) * 5, 1.6, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---------- Ce qui se balance ----------
  // Une corde au bec du château d'eau (l'affiche WANTED au bout) ; deux lanternes sous l'auvent. pivot : là où ça pend.
  const ROPE = { pivot: [1899, 240] };
  const LANTERNS = [{ key: "lanterne1", x: 392, y: 496 }, { key: "lanterne2", x: 760, y: 496 }];
  const LANTERN = { w: 54, h: 80 };

  // ---------- Les personnages de la gare ----------
  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look, extra = {}) {
    const body = Physics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look, ...extra,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  // Le mécanicien, le même qu'à la Gare (on le voit à la fenêtre de la cabine).
  const DRIVER = npc("mecanicien", "Le mécanicien", { c: 10, e: 0, h: 2, p: persoOf(2) });
  const CHIEF = npc("chef", "Le chef de gare", { c: 3, e: 2, h: 2, p: persoOf(5), a: 5 }, {
    talk: [
      "Le train passe dans un sens, puis dans l'autre. Pile à l'heure.",
      "Ici, on attend. C'est le métier.",
      "Le télégraphe dit qu'il fait beau ailleurs. Ici aussi.",
      "Les rails, c'est pour le train. Le quai, c'est pour toi.",
      "J'ai vu passer des bandits, des docteurs, et toi.",
      "Le KAF EXPRESS vient de la ville. Il trouve qu'on sent le sable.",
      "Le château d'eau fuit. Ça lui donne du charme.",
      "Les virevoltants n'ont pas de billet. Je laisse faire.",
      "Il y a un chien sous le quai. Il a plus d'ancienneté que moi.",
      "Mon sifflet est en laiton. Le seul truc propre de la gare.",
      "Le docteur à côté ? Il soigne. Plus ou moins.",
      "L'horaire est au tableau. Sous l'auvent. Lis.",
    ],
  });
  // Les profondeurs du quai où se tiennent les gens (y de l'illustration) : au bord, à mi-quai.
  const EDGE = 852;
  const MID = 780;
  // Les voyageurs : un trajet de points [τ, x, y, réglages] autour du départ (τ = phase du tour, en secondes),
  // seulement certains tours (when). pop : descend du train ; board : monte (il disparaît) ; say : ce qu'il dit
  // en arrivant au point. Sur le quai, y est une profondeur (EDGE, MID…), hors des îlots.
  const TRAVELERS = [
    npc("prospectrice", "La prospectrice", { c: 6, e: 1, h: 4, p: persoOf(3) }, {
      when: (n) => n % 2 === 0,
      keys: [[162.2, DOORS[1], EDGE, { pop: true }], [163, DOORS[1] + 20, EDGE - 4], [167, 1230, EDGE - 6], [170, 1300, MID, { say: "De l'or ? Non. Du sable. Encore." }], [175, 1440, 700], [179.5, 1380, 640]],
      talk: ["J'ai trouvé une pépite. C'était une dent.", "Le désert, ça creuse.", "Mon pic a plus de vécu que toi.", "On m'a promis un filon. On m'a menti.", "Tu sens ? Ça sent la fortune. Ou le crottin.", "Je repars demain. Comme hier."],
    }),
    npc("joueur", "Le joueur de cartes", { c: 10, e: 2, h: 11, p: persoOf(4) }, {
      when: (n) => n % 2 === 1,
      keys: [[162.6, DOORS[2], EDGE, { pop: true }], [163.4, DOORS[2] - 16, EDGE - 4], [167, 1110, EDGE - 6], [169, 1240, 770, { say: "Quelqu'un pour une partie ? Non ?" }], [179.5, 1240, 770]],
      talk: ["Un as dans la manche. Deux, en fait.", "Je ne triche pas. Je devine fort.", "Tu as une tête à perdre au poker.", "Le shérif ne joue plus avec moi. Bizarre.", "Mise ta montre. Je plaisante. Ou pas.", "La chance, ça se travaille."],
    }),
    npc("dame", "La dame au carpetbag", { c: 1, e: 1, h: 9, p: persoOf(2) }, {
      when: () => true,
      keys: [[84, 280, 636], [92, 500, 715, { say: "Il est en retard, ce train ?" }], [96, 500, 715], [106, 575, 770], [158, 575, 770], [160, 600, 852], [163, DOORS[0], EDGE, { say: "Enfin. La civilisation." }], [164.5, DOORS[0], EDGE, { board: true }]],
      talk: ["Je vais voir ma sœur à Kafville. Elle déteste le sable.", "On m'a dit que le Kafé y était charmant.", "Mon sac pèse plus lourd que mes regrets.", "Ne me suivez pas.", "Le docteur m'a dit de partir. Loin.", "Vous avez de la poussière. Partout."],
    }),
    // Le cowboy longe la voie, sur le ballast, quand aucun train ne vient (lui, il a l'habitude).
    npc("cowboy", "Le cowboy fatigué", { c: 5, e: 3, h: 2, p: persoOf(1) }, {
      when: (n) => n % 3 !== 2,
      keys: [[30, -40, GROUND], [44, 560, GROUND, { say: "Pas de train. Bon." }], [52, 560, GROUND], [70, 1500, GROUND], [74, 1690, GROUND], [88, 2060, GROUND]],
      talk: ["Mon cheval est parti avec un autre cowboy.", "Je marche. C'est plus honnête.", "La ville est derrière. Elle me suit pas.", "Les rails, c'est la route des gens pressés.", "Howdy. Ça veut dire « laisse-moi »."],
    }),
  ];
  // Vient-il ce tour-ci (D, le début du tour) ? Décidé pour tout son trajet : couché, il ne disparaît pas en chemin,
  // il ne revient pas au tour suivant (et revient au matin, peu à peu, chacun à son heure).
  const comes = (n, D) => !asleep(n.id, D);
  // Leurs points près d'une porte sont relevés pour le train de l'aller : au retour, ils suivent la porte retournée.
  function placeDoorKeys() {
    for (const traveler of TRAVELERS) {
      for (const key of traveler.keys) {
        key.east ??= key[1];
        const i = EAST_DOORS.findIndex((d) => Math.abs(d - key.east) <= 24);
        if (i >= 0) key[1] = DOORS[i] + (key.east - EAST_DOORS[i]) * heading;
      }
    }
  }
  // Les échanges du chef avec les voyageurs, un par tour (dans l'ordre : jamais le même deux tours de suite).
  const EXCHANGES = [
    [["chef", "Billet ?"], ["dame", "Dans mon sac. Quelque part."], ["chef", "Je vous crois. Montez."]],
    [["chef", "Le train attend pas."], ["dame", "Moi non plus, figurez-vous."]],
    [["dame", "Il y a un wagon-restaurant ?"], ["chef", "Il y a un tonneau."], ["dame", "Ça ira."]],
    [["chef", "Destination ?"], ["dame", "Loin d'ici."], ["chef", "Ça tombe bien. C'est la seule."]],
    [["dame", "Ça sent le brûlé."], ["chef", "C'est la loco. Elle est contente."]],
    [["chef", "Attention à la marche."], ["dame", "Quelle marche ?"], ["chef", "Celle-là."]],
  ];

  function track(keys, tau) {
    if (tau < keys[0][0] || tau > keys[keys.length - 1][0]) return null;
    let i = 1;
    while (i < keys.length - 1 && keys[i][0] < tau) i += 1;
    const [t0, x0, y0] = keys[i - 1];
    const [t1, x1, y1] = keys[i];
    const k = t1 > t0 ? clamp((tau - t0) / (t1 - t0), 0, 1) : 1;
    const moving = (x1 !== x0 || y1 !== y0) && k > 0 && k < 1;
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, moving, d: Math.sign(x1 - x0), speed: Math.hypot(x1 - x0, y1 - y0) / (t1 - t0 || 1) };
  }
  // Le chef de gare : devant la porte, puis au bord du quai pendant l'arrêt (en tête du train), puis il revient.
  const CHIEF_KEYS = [[0, 1190, 740], [12, 1190, 740], [20, 1330, 760], [60, 1330, 760], [70, 1190, 740], [130, 1190, 740], [136, 1240, 790], [148, 1240, 790], [154, 1190, 850], [172, 1190, 850], [177, 1240, 790], [180, 1240, 790]];

  // id → { x, y (px de carte), d, s (la taille, selon la profondeur) }
  const where = new Map();
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  // La taille d'un personnage à une profondeur (y de l'illustration) : celle du quai, ou 1 hors du quai.
  const sizeAt = (y) => scaleAt(y);
  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    if (d) body.d = d;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  let lastTau = null;
  let chatUntil = 0;
  function updateNpcs(t, dt) {
    const v = LINE.visit("armagare", t);
    const n = v.n;
    const tau = v.phase;
    const now = performance.now();
    // Entre deux passages rapprochés, la phase saute d'un coup à skipped : qui commence avant ne vient pas.
    const skipped = PERIOD - (v.gap - T.leave);
    for (const traveler of TRAVELERS) {
      const at = traveler.when(n) && traveler.keys[0][0] >= skipped && comes(traveler, v.departure) ? track(traveler.keys, tau) : null;
      const person = traveler.person;
      if (!at) {
        where.delete(traveler.id);
        traveler.shown = false;
        continue;
      }
      const first = traveler.keys[0];
      const last = traveler.keys[traveler.keys.length - 1];
      if (!traveler.shown) {
        traveler.shown = true;
        person.vanish = 0;
        person.appear = first[3]?.pop ? now : 0;
      }
      if (last[3]?.board && tau > last[0] - 0.4 && !person.vanish) person.vanish = now;
      pose(traveler, at.moving, at.moving && at.d ? at.d : traveler.person.body.d, at.speed * K, dt);
      where.set(traveler.id, { x: P(at.x), y: P(at.y), d: person.body.d, s: sizeAt(at.y) });
      if (lastTau !== null && tau >= lastTau && tau - lastTau < 1) {
        for (const key of traveler.keys) {
          if (key[3]?.say && lastTau < key[0] && tau >= key[0] && t >= chatUntil) {
            chatUntil = t + 2.5;
            say(`pnj-${traveler.id}`, at.x, at.y - topOf(person) * sizeAt(at.y) / K - 40, key[3].say, t, { dur: 2.8 });
            sfx("chatter", at.x, at.y, 0.6);
          }
        }
      }
    }
    // Le chef.
    const chief = track(CHIEF_KEYS, tau);
    pose(CHIEF, chief.moving, chief.moving && chief.d ? chief.d : tau > 120 && tau < 172 ? -1 : 1, chief.speed * K, dt);
    where.set(CHIEF.id, { x: P(chief.x), y: P(chief.y), d: CHIEF.person.body.d, s: sizeAt(chief.y), whistle: tau >= T.whistle && tau < T.whistle + 1.4 });
    // Pendant l'arrêt : l'échange du tour, réplique après réplique (pas de dame, couchée : le chef se tait).
    if (lastTau !== null && tau >= lastTau && tau - lastTau < 1 && where.has("dame")) {
      const lines = EXCHANGES[n % EXCHANGES.length];
      lines.forEach(([who, text], i) => {
        const at = 148 + i * 3;
        if (lastTau < at && tau >= at) {
          const w = where.get(who === "chef" ? CHIEF.id : "dame");
          if (w) say(`pnj-${who}`, w.x / K, w.y / K - 170, text, t, { dur: 2.8 });
        }
      });
    }
    lastTau = tau;
  }
  function drawNpc(ctx, n, now) {
    const w = where.get(n.id);
    const art = Art();
    if (!w || !art) return;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.scale(w.s, w.s);
    art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
    if (w.whistle) {
      // Le sifflet de laiton, à la bouche.
      ctx.save();
      ctx.translate(w.x + w.d * 12 * w.s, w.y - topOf(n.person) * 0.62 * w.s);
      ctx.fillStyle = "#e0b44a";
      ctx.strokeStyle = "#2a1712";
      ctx.lineWidth = 1.5;
      rr(ctx, w.d > 0 ? 0 : -14, -3, 14, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  // Du fond vers l'avant : les plus loin d'abord.
  const walkers = () => [CHIEF, ...TRAVELERS].filter((n) => where.has(n.id)).sort((l, r) => where.get(l.id).y - where.get(r.id).y);
  // Un PNJ plus près du bord qu'un joueur à côté de lui passe devant lui (dessiné après les persos).
  const footOf = (body) => (body.aisle ? laneOf(body) : body.y);
  const inFront = (w, crowd) => crowd.some((p) => footOf(p.body) < w.y - 2 && Math.abs(p.body.x - w.x) < 50 * w.s);
  // Rentrer dans quelqu'un (à la même profondeur, ou sur la même plateforme) : il répond, pas plus d'une fois toutes
  // les 6 s ; ses phrases à tour de rôle, aucune ne revient avant qu'il les ait toutes dites.
  const talked = new Map();
  function bumps(crowd, t) {
    for (const person of crowd) {
      const body = person.body;
      if (!body.aisle && !body.ground) continue;
      if (aboard.has(person.id)) continue;
      const foot = footOf(body);
      for (const n of [CHIEF, ...TRAVELERS]) {
        const w = where.get(n.id);
        if (!w || !n.talk || n.person.vanish || Math.abs(w.x - body.x) > 24 * w.s || Math.abs(w.y - foot) > 10 * w.s) continue;
        if (t - (talked.get(n.id) ?? -9) < 6) continue;
        talked.set(n.id, t);
        n.told = (n.told ?? hash(n.id)) + 1;
        n.person.body.d = body.x < w.x ? -1 : 1;
        say(`pnj-${n.id}`, w.x / K, w.y / K - topOf(n.person) * w.s / K - 40, n.talk[n.told % n.talk.length], t, { dur: 3 });
        sfx("chatter", w.x / K, w.y / K, 0.6);
      }
    }
  }

  // ---------- Ce qui sert ----------
  // ↑ contre le décor ou un objet (là où il y a quelque chose : sinon ↑ y fait sauter). y1, y2 : à quelles profondeurs.
  const onPorch = { y1: 620, y2: PORCH.front + 1 };
  const onDeck = { y1: PORCH.front + 1, y2: 720 };
  const BACK_SPOTS = [
    { id: "tonneau", x1: 340, x2: 385, ...onPorch },
    { id: "lanterne1", x1: 385, x2: 418, ...onPorch },
    { id: "fenetre", x1: 418, x2: 472, ...onPorch },
    { id: "tableau", x1: 482, x2: 648, ...onPorch },
    { id: "malle", x1: 676, x2: 745, ...onPorch },
    { id: "lanterne2", x1: 745, x2: 772, ...onPorch },
    { id: "porte", x1: 925, x2: 1012, ...onPorch },
    { id: "tuyaux", x1: 445, x2: 560, ...onDeck },
    { id: "caisses", x1: 680, x2: 745, ...onDeck },
    { id: "tonneau", x1: 1098, x2: 1205, ...onDeck },
    { id: "tonneau", x1: 1268, x2: 1362, ...onDeck },
    { id: "caisses", x1: 1426, x2: 1547, y1: 640, y2: 690 },
    { id: "saloon", x1: 240, x2: 296, y1: 620, y2: 660 },
    { id: "chariot", x1: 40, x2: 272, y1: 835, y2: 845 },
    { id: "tonneau", x1: 272, x2: 430, y1: 800, y2: 812 },
    { id: "caisses", x1: 430, x2: 495, y1: 786, y2: 796 },
    { id: "sacs", x1: 655, x2: 730, y1: 822, y2: 832 },
    { id: "drap", x1: 1702, x2: 1855, y1: 816, y2: 826 },
  ];
  const backSpotFor = (x, lane) => (lane <= backAt(x, lane) + 1.5 ? BACK_SPOTS.find((s) => x >= s.x1 && x < s.x2 && lane >= s.y1 && lane < s.y2) || null : null);
  const backSpotAt = (body) => (atBack(body) && !body.hop ? backSpotFor(body.x / K, laneOf(body) / K) : null);
  // Le tonneau sous le bec du château d'eau : ↓ à côté.
  const nearSpout = (body) => body.aisle && !body.hop && body.x / K >= 1925 && laneOf(body) / K <= 800;
  // Sur les plateformes et les toits, ↓ (debout dessus).
  const SPOTS = [
    { id: "vanne", on: walkwayS, x1: 1800, x2: 1925 },
    { id: "enseigne", on: signS, x1: 822, x2: 1072 },
    { id: "cheminee", on: chimneyS, x1: 1108, x2: 1136 },
    { id: "caisseHaut", on: crateBig, x1: 1550, x2: 1700 },
    { id: "cuve", on: walkwayS, x1: 1600, x2: 1800 },
    { id: "wanted", on: spoutS[1], x1: 1870, x2: 1905 },
  ];
  function spotFor(body) {
    if (!body.ground || body.hop || body.sit || body.climb || body.aisle) return null;
    const x = body.x / K;
    return SPOTS.find((s) => s.on === body.ground && x >= s.x1 && x < s.x2) || null;
  }

  const used = new Map();
  const once = (person, id, t, gap = 1.2) => {
    const key = `${person.id}-${id}`;
    if (t - (used.get(key) ?? -99) < gap) return false;
    used.set(key, t);
    return true;
  };
  const lineAbove = (person) => person.body.y / K - topOf(person) * (person.body.aisle ? scaleAt(laneOf(person.body) / K) : 1) / K - 60;
  // Chaque objet a ses phrases, dites dans l'ordre (chacun son fil) : pas de répétition tant qu'on n'a pas tout lu.
  const LINES = {
    saloon: ["La clôture. Derrière, le saloon. On entend un piano, presque.", "SALOON. Pas encore ouvert. Pas encore fini.", "Le saloon arrive. Le patron aussi, paraît-il."],
    malle: ["Une malle marquée « NE PAS OUVRIR ». Noté.", "Les valises de quelqu'un. Elles attendent depuis des années.", "Fermée à clé. La clé est dedans.", "Ça cliquette, dedans."],
    tuyaux: ["Des tuyaux. Personne ne sait pour quoi faire.", "Bong. Ça résonne jusqu'au guichet.", "Il y a un nid dedans. Il y avait.", "« NE PAS BOUCHER ». Il est bouché."],
    drap: ["Un drap sur une table. Ne soulève pas.", "Dessous, des assiettes. Ou pire.", "Ça sent la lessive. C'est louche, ici.", "Le vent le soulève. Toi, non."],
    lanterne: ["Clink. Elle se balance.", "Chaude. Très chaude.", "Un papillon de nuit attend son tour.", "Le verre est fêlé. La flamme s'en fiche."],
    sacs: ["Du grain. Ou de l'or. Plutôt du grain.", "Le sac éternue de la farine.", "« A. ROSS ». Il ne viendra pas les chercher.", "Ça bouge dedans. Non. Si."],
    porte: ["Toc toc. « C'EST FERMÉ. » — le télégraphiste", "Toc toc. « Si c'est encore le chien, non. »", "Toc toc. « Le télégraphe est occupé. Par moi. »", "Toc toc. Silence. Puis : « …non. »"],
    porteNuit: ["Toc toc. Rien. Un ronflement derrière la porte.", "Toc toc. « Mmh… demain. »", "Toc toc. Le télégraphiste dort. Le chien aussi."],
    fenetreNuit: ["Le télégraphiste dort, la joue sur sa machine.", "La lampe est basse. Il ronfle en morse.", "Personne au télégraphe. Les messages attendront."],
    fenetre: ["Le télégraphiste tape. Ti-ti-taa.", "Il lit un message. Il rit tout seul.", "« Pas de nouvelles. Bonnes nouvelles. »", "Il te fait signe de partir. Gentiment."],
    caisses: ["« DYNAMITE ». Ah. On marche doucement.", "Des boîtes de haricots. Le menu du soir.", "Ça cliquette. Des fers à cheval.", "« FRAGILE ». Écrit à la hache."],
    tonneau: ["Bonk. Vide.", "Bonk. Plein. De quoi ?", "Ça sent le whisky. Ou le pétrole.", "Une araignée en sort. Elle n'est pas contente."],
    chariot: ["Une roue grince. Elle chante, presque.", "Le chariot avance d'un rien. Il revient.", "Il a transporté des rails. Et un piano.", "Du foin coincé dans les rayons."],
    bord: ["Le vide, en bas. Et des rails.", "Les rails, c'est pour le train.", "On attend derrière le bord. Comme tout le monde."],
    rail: ["Tu tends l'oreille vers le rail. Rien. Le silence du désert.", "Rien sur la voie. Juste un lézard qui passe.", "Le rail brille. Personne ne vient."],
    railSoon: ["Le rail vibre. Le train arrive.", "Ça gronde, au loin. Il vient.", "Tutut, dit le rail. Recule."],
    enseigne: ["ARMADILLO STATION. Gravé au couteau.", "Un O a failli tomber. Il tient.", "Debout sur le nom de la gare. Ça se fait pas."],
    cheminee: ["De la fumée te monte au nez. Le poêle est allumé.", "Il fait chaud là-dedans. Toujours.", "On voit tout d'ici. Personne ne regarde en haut."],
    caisseHaut: ["Debout sur la dynamite. Courageux.", "La caisse craque. Ne bouge plus."],
    wanted: ["« WANTED. 50 000 KP. » Il a une bonne tête, pourtant.", "Escroquerie, contrebande… Un CV chargé.", "Vivant ou mort. Vivant, c'est plus pratique.", "Tu tapes l'affiche. Elle se balance. Il sourit toujours.", "50 000 KP. Ça se tente."],
    cuve: ["La cuve résonne. Bong.", "De l'eau, beaucoup. Et un poisson ? Non.", "On entend clapoter."],
  };
  const lineIndex = new Map();
  function nextLine(person, key) {
    const list = LINES[key];
    const id = `${person.id}-${key}`;
    const i = lineIndex.get(id) ?? hash(person.id) % list.length;
    lineIndex.set(id, i + 1);
    return list[i % list.length];
  }
  const fx = {};
  const since = (key, t) => t - (fx[key] ?? -99);
  const kick = (key, t) => { fx[key] = t; };
  // Le bec : ↓ à côté du tonneau fait couler l'eau (tout le monde la voit) ; on y boit 20 % de soif, une fois toutes les 30 min.
  const DRINK_STORE = "monde-armagare-pompe";
  const DRINK_EVERY = 30 * 60 * 1000;
  function spoutDrink() {
    const needs = window.WorldNeeds?.state;
    if (!needs?.ready) return "Le bec crache. De l'eau, au fond du tonneau.";
    if (needs.thirst >= 99) return "De l'eau fraîche. Tu n'as pas soif.";
    let last = 0;
    try { last = Number(localStorage.getItem(DRINK_STORE)) || 0; } catch {}
    const left = DRINK_EVERY - (Date.now() - last);
    if (left > 0) return `Tu as déjà bu. Reviens dans ${Math.ceil(left / 60000)} min.`;
    try { localStorage.setItem(DRINK_STORE, String(Date.now())); } catch {}
    Maps.nourish?.({ t: 20 });
    return "Glou. L'eau a le goût du fer. Elle désaltère.";
  }
  // Dans combien de temps part le prochain train, en mots.
  const inWords = (s) => (s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.floor(s / 60)} min${s % 60 >= 10 ? ` ${String(Math.floor(s % 60)).padStart(2, "0")}` : ""}`);
  function useSpot(person, spot, t, train) {
    if (!once(person, spot.id, t)) return;
    const x = person.body.x / K;
    const y = lineAbove(person);
    const key = `${spot.id}-${person.id}`;
    const tell = (k, extra) => say(key, x, y, nextLine(person, k), t, { dur: 2.6, ...extra });
    switch (spot.id) {
      case "tableau": {
        kick("tableau", t);
        sfx("clac", 565, 560, 0.4);
        const left = nextDeparture(t, -1) - t;
        const text = train?.to === "gare" && train.state === "quai" && train.phase < T.close ? "Le train est à quai. Il part à " + hhmm(train.departure) + ". Monte !"
          : `Prochain train pour la Gare Kafville : ${hhmm(nextDeparture(t, -1))}. Dans ${inWords(left)}.`;
        say(key, x, y, text, t, { dur: 3 });
        break;
      }
      case "lanterne1": case "lanterne2":
        kick(spot.id, t);
        sfx("clink", x, 600, 0.6);
        tell("lanterne");
        break;
      case "sacs": kick("sacs", t); puff(690, 770, 3, t, { size: 0.6, color: "250, 245, 230", vy: -40 }); sfx("thunk", x, 770, 0.4); tell("sacs"); break;
      // La nuit, le télégraphiste dort : il ne répond plus, il ne tape plus.
      case "porte": sfx("toctoc", x, 600, 0.8); say(key, x, y, nextLine(person, asleep("telegraphiste", t) ? "porteNuit" : "porte"), t + 0.6, { dur: 3 }); break;
      case "fenetre":
        if (asleep("telegraphiste", t)) { tell("fenetreNuit"); break; }
        kick("morse", t);
        tell("fenetre");
        break;
      case "caisses": kick("caisses", t); sfx("thunk", x, 700, 0.5); tell("caisses"); break;
      case "malle": kick("malle", t); sfx("thunk", x, 610, 0.5); tell("malle"); break;
      case "tuyaux": sfx("clink", x, 660, 0.7); tell("tuyaux"); break;
      case "drap": kick("drap", t); sfx("flap", x, 770, 0.6); tell("drap"); break;
      case "saloon": if (!Maps.armaville) tell("saloon"); break;
      case "tonneau": kick("tonneau", t); sfx("thunk", x, 700, 0.6); tell("tonneau"); break;
      case "chariot": kick("chariot", t); sfx("squeak", x, 700, 0.6); tell("chariot"); break;
      case "boire":
        kick("vanne", t);
        sfx("pour", 1899, 500, 0.8);
        say(key, x, y, person.isMe ? spoutDrink() : "L'eau tombe du bec.", t + 0.8, { dur: 2.6 });
        break;
      case "vanne":
        kick("vanne", t);
        sfx("grince", 1860, 360, 0.6);
        sfx("pour", 1899, 500, 0.8);
        say(key, x, y, "La vanne grince. L'eau tombe du bec.", t, { dur: 2.4 });
        break;
      case "enseigne": sfx("thunk", x, 420, 0.4); tell("enseigne"); break;
      case "cheminee": puff(1122, 328, 4, t, { size: 0.8, color: "120, 110, 110" }); tell("cheminee"); break;
      case "caisseHaut": sfx("creak", x, 678, 0.5); tell("caisseHaut"); break;
      case "cuve": sfx("thunk", x, 300, 0.6); scareCrows(t); tell("cuve"); break;
      case "wanted": kick("wanted", t); sfx("creak", 1899, 300, 0.5); tell("wanted"); break;
      default:
    }
  }

  // ---------- Les corbeaux et le chien ----------
  // Sur la passerelle du château d'eau et le faîte du pignon : posés, ou en vol quand on les dérange (ils reviennent).
  const CROWS = [{ x: 1600, y: 372 }, { x: 1672, y: 372 }, { x: 1000, y: 258 }];
  let crowsUp = -99;
  function scareCrows(t) {
    if (t - crowsUp < 6) return;
    crowsUp = t;
    sfx("corbeau", 1700, 230, 0.6);
    sfx("flap", 1700, 230, 0.5);
  }
  function drawCrows(c, t) {
    const up = t - crowsUp;
    for (const [i, crow] of CROWS.entries()) {
      let x = crow.x;
      let y = crow.y + Math.sin(t * 0.4 + i) * 1.5;
      let flap = 0;
      if (up < 10) {
        const k = up < 5 ? up / 5 : (10 - up) / 5;
        x += Math.sin(i * 2 + up) * 200 * k + i * 60 * k;
        y -= 300 * Math.sin(Math.min(1, k) * Math.PI / 2);
        flap = Math.sin(t * 18 + i);
      }
      c.save();
      c.translate(x, y);
      c.scale(i % 2 ? -1 : 1, 1);
      c.fillStyle = "#1c1820";
      c.beginPath();
      c.ellipse(0, -10, 13, 9, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(-11, -18, 6, 0, TAU);
      c.fill();
      c.fillStyle = "#e0b44a";
      c.beginPath();
      c.moveTo(-16, -19);
      c.lineTo(-24, -17);
      c.lineTo(-16, -15);
      c.fill();
      c.fillStyle = "#1c1820";
      if (flap) {
        c.beginPath();
        c.moveTo(-2, -12);
        c.lineTo(10, -12 - 20 * flap);
        c.lineTo(14, -10);
        c.fill();
      } else {
        c.beginPath();
        c.moveTo(10, -12);
        c.lineTo(22, -6);
        c.lineTo(8, -4);
        c.fill();
      }
      c.restore();
    }
  }
  // Le chien qui dort sous le quai, entre deux poteaux (il ouvre un œil quand le train arrive).
  function drawDog(c, t, train) {
    const x = 1010;
    const y = 916;
    const awake = train && train.state !== "depart" && train.phase < T.stop + 4;
    c.save();
    c.translate(x, y);
    c.fillStyle = "#a8743c";
    c.strokeStyle = "#2a1712";
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(0, 0, 34, 14 + Math.sin(t * 1.6) * 1.4, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(-34, 2, 15, 11, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = "#6a4426";
    c.beginPath();
    c.ellipse(-30, -6, 6, 10, 0.6, 0, TAU);
    c.fill();
    c.strokeStyle = "#2a1712";
    c.beginPath();
    if (awake) {
      c.fillStyle = "#fff";
      c.arc(-40, 0, 3, 0, TAU);
      c.fill();
    } else {
      c.moveTo(-44, 0);
      c.lineTo(-37, 0);
      c.stroke();
    }
    // La queue, qui bat quand quelqu'un est tout près.
    c.beginPath();
    c.moveTo(32, -4);
    c.quadraticCurveTo(46, -16 + Math.sin(t * (awake ? 12 : 1)) * 6, 52, -8);
    c.stroke();
    c.restore();
    if (!awake && Math.floor(t / 4) !== Math.floor((t - 0.02) / 4)) {
      zzz.push({ at: t });
      if (zzz.length > 3) zzz.shift();
    }
    for (const z of zzz) {
      const age = t - z.at;
      if (age > 3) continue;
      c.globalAlpha = 1 - age / 3;
      Ink.signText(c, "z", x - 46 - age * 8, y - 20 - age * 16, { size: 12 + age * 3, color: "#fff2c4", seed: 3 });
      c.globalAlpha = 1;
    }
  }
  const zzz = [];

  // ---------- Le décor qui bouge ----------
  function ropeAngle(t, train) {
    let a = Math.sin(t * 1.3) * 0.05 * windAt(t);
    if (since("vanne", t) < 4) a += Math.sin(since("vanne", t) * 6) * 0.2 * (1 - since("vanne", t) / 4);
    if (since("wanted", t) < 4) a += Math.sin(since("wanted", t) * 5) * 0.14 * (1 - since("wanted", t) / 4);
    if (train && train.state !== "quai") a += Math.sin(t * 5) * 0.08;
    return a;
  }
  function lanternAngle(t, key) {
    let a = Math.sin(t * 1.1 + key.length) * 0.05 * windAt(t);
    if (since(key, t) < 3) a += Math.sin(since(key, t) * 8) * 0.2 * (1 - since(key, t) / 3);
    return a;
  }
  // La corde au bec et, au bout, l'affiche.
  function hangWanted(c, angle) {
    const [px, py] = ROPE.pivot;
    const [rx, ry] = WANTED.ring;
    c.save();
    c.translate(px, py);
    c.rotate(angle);
    c.translate(-px, -py);
    c.lineCap = "round";
    c.strokeStyle = "#2a1712";
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(rx, ry);
    c.stroke();
    c.strokeStyle = "#b98a52";
    c.lineWidth = 3.5;
    c.stroke();
    drawWanted(c);
    c.beginPath();
    c.arc(rx, ry, 7, 0, TAU);
    c.strokeStyle = "#2a1712";
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = "#8d8f96";
    c.lineWidth = 2.5;
    c.stroke();
    c.restore();
  }
  // Une lanterne, pendue sous l'auvent.
  function drawLantern(c, { key, x, y }, t) {
    const image = art().lanterne;
    if (!image) return;
    c.save();
    c.translate(x, y);
    c.rotate(lanternAngle(t, key));
    c.strokeStyle = "#2a1712";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(0, 6);
    c.stroke();
    c.drawImage(image, -LANTERN.w / 2, 2, LANTERN.w, LANTERN.h);
    c.restore();
  }
  // L'affiche WANTED, pendue par deux cordelettes à l'anneau de la corde : elle se balance avec elle.
  // L'affiche est celle du poteau d'Armadillo (armadillo.js).
  const WANTED = { x: 1839, y: 306, w: 120, h: 160, ring: [1899, 290] };
  const wantedArt = new Image();
  wantedArt.src = "/assets/monde/armadillo/wanted.webp?v=1";
  function drawWanted(c) {
    if (!wantedArt.complete || !wantedArt.naturalWidth) return;
    const { x, y, w, h, ring: [rx, ry] } = WANTED;
    const hooks = [[x + 14, y + 6], [x + w - 14, y + 6]];
    c.lineCap = "round";
    c.strokeStyle = "#2a1712";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(...hooks[0]);
    c.lineTo(rx, ry);
    c.lineTo(...hooks[1]);
    c.stroke();
    c.strokeStyle = "#b98a52";
    c.lineWidth = 2.5;
    c.stroke();
    // La planche où elle est clouée, puis l'affiche, puis les clous.
    c.beginPath();
    c.roundRect(x - 6, y - 6, w + 12, h + 12, 5);
    inked(c, "#6b4425", 3);
    c.drawImage(wantedArt, x, y, w, h);
    for (const [hx, hy] of hooks) {
      c.beginPath();
      c.arc(hx, hy, 3.5, 0, TAU);
      inked(c, "#8d8f96", 1.5);
    }
  }
  let lastDrop = 0;
  // L'eau tombe sur la planche de l'affiche, sous le bec, et en ruisselle jusqu'au tonneau.
  const CRATE_TOP = 733;
  const BOARD_TOP = WANTED.y - 6;
  const BOARD_BOTTOM = WANTED.y + WANTED.h + 6;
  // Où la verticale x croise la planche balancée de angle : [haut, bas], ou null si elle passe à côté.
  function boardAt(x, angle) {
    const [px, py] = ROPE.pivot;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const cross = (ly) => py + (ly - py + sin * (x - px)) / cos;
    const top = cross(BOARD_TOP);
    const lx = cos * (x - px) + sin * (top - py) + px;
    return lx >= WANTED.x - 6 && lx <= WANTED.x + WANTED.w + 6 ? [top, cross(BOARD_BOTTOM)] : null;
  }
  function water(c, t, train, dt) {
    // Le bec goutte tout le temps ; la vanne le fait couler.
    const pouring = since("vanne", t) < 3.5;
    const end = [1899, 246];
    if (pouring) {
      const stream = (from, to, width) => {
        c.strokeStyle = "rgba(130, 200, 255, .85)";
        c.lineWidth = width + Math.sin(t * 20) * 2;
        c.beginPath();
        c.moveTo(end[0], from);
        for (let y = from; y < to; y += 24) c.lineTo(end[0] + 6 + Math.sin(t * 14 + y * 0.05) * 3, y);
        c.lineTo(end[0] + 6, to);
        c.stroke();
        c.strokeStyle = "rgba(255, 255, 255, .6)";
        c.lineWidth = 3;
        c.stroke();
      };
      const board = boardAt(end[0] + 6, ropeAngle(t, train));
      c.save();
      if (board) {
        stream(end[1], board[0], 12);
        stream(board[1], CRATE_TOP, 8);
      } else stream(end[1], CRATE_TOP, 12);
      c.restore();
      for (const [floor, power] of board ? [[board[0], 1], [CRATE_TOP, 0.7]] : [[CRATE_TOP, 1]]) {
        if (Math.random() < dt * 30 * power) splashes.push({ x: end[0] + 6, y: floor, vx: (Math.random() - 0.5) * 220, vy: (-160 - Math.random() * 120) * power, life: 0.5 });
      }
      if (Math.random() < dt * 4) puff(end[0] + 6, CRATE_TOP - 4, 1, t, { size: 0.4, vy: -10, color: "220, 240, 255", life: 0.8 });
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) sfx("pour", 1899, 600, 0.5);
    } else if (t - lastDrop > 2.6 + rand(Math.floor(t)) * 3) {
      lastDrop = t;
      drops.push({ x: end[0] + 4, y: end[1] + 4, vx: 0, vy: 0, floor: boardAt(end[0] + 4, ropeAngle(t, train))?.[0] ?? CRATE_TOP });
    }
  }

  // ---------- Le tableau des départs ----------
  // Une ardoise sous un petit toit de bardeaux, clouée à la façade, sous l'auvent : la destination et l'heure du
  // prochain train, où il en est, et dans combien de temps. Quand une ligne change, le chef l'efface et la réécrit à
  // la craie, lettre après lettre.
  const BOARD = { x: 174, y: 540, w: 194, h: 142 };
  const SLATE = { x: 178, y: 574, w: 186, h: 102 };
  // Dessiné dans son repère, puis posé ici, à l'échelle de la façade.
  const BOARD_AT = { x: 481, y: 502, k: 0.85 };
  const board = { canvas: null, rows: [], key: "" };
  function boardRows(t, train) {
    const next = nextDeparture(t, -1);
    let time = hhmm(next);
    let status = "À L'HEURE";
    // Le train de l'aller vient de Kafville : terminus, il ne prend personne.
    if (train && train.to !== "gare") {
      status = train.state === "arrive" ? "ARRIVÉE" : train.state === "quai" ? "TERMINUS" : "PARTI";
    } else if (train?.state === "quai") {
      time = hhmm(train.departure);
      status = train.phase < T.close ? "EN VOITURE" : "DÉPART";
    } else if (train?.state === "arrive") {
      time = hhmm(train.departure);
      status = "ENTRE EN GARE";
    } else if (train?.state === "depart") status = "PARTI";
    else if (next - t < PERIOD - T.announce) status = "EN APPROCHE";
    const left = (train?.to === "gare" && (train.state === "quai" || train.state === "arrive") ? train.departure : next) - t;
    const soon = train?.state === "depart" && train.to === "gare" ? "PROCHAIN : " + hhmm(next) : left < 60 ? `DANS ${Math.max(1, Math.ceil(left))} S` : `DANS ${Math.floor(left / 60)} MIN ${String(Math.floor(left % 60)).padStart(2, "0")}`;
    return [{ left: (Maps.gare?.name || "Gare Kafville").replace(/^Gare /, "").toUpperCase(), right: time }, { mid: status }, { mid: soon, still: true }];
  }
  const CHALK = { "ARRIVÉE": "#ffe27a", "TERMINUS": "#ff9a8a", "EN VOITURE": "#9dffb8", "ENTRE EN GARE": "#ffe27a", "EN APPROCHE": "#ffe27a", "DÉPART": "#ff9a8a", "PARTI": "#ffb4c8" };
  function drawBoard(c, t, train) {
    const now = performance.now();
    const rows = boardRows(t, train);
    if (!board.canvas) {
      board.canvas = document.createElement("canvas");
      board.canvas.width = SLATE.w * 2;
      board.canvas.height = SLATE.h * 2;
    }
    let writing = false;
    rows.forEach((row, i) => {
      const text = `${row.left || ""}|${row.mid || ""}|${row.right || ""}`;
      const old = board.rows[i];
      if (!old || old.text !== text) board.rows[i] = { text, row, changed: old && !row.still ? now : 0 };
      if ((now - board.rows[i].changed) / 1000 < 1.6) writing = true;
    });
    const key = board.rows.map((r) => r.text).join("/");
    if (writing || key !== board.key) {
      board.key = writing ? "" : key;
      const g = board.canvas.getContext("2d");
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, SLATE.w, SLATE.h);
      g.textBaseline = "middle";
      board.rows.forEach((entry, i) => {
        const age = (now - entry.changed) / 1000;
        const { row } = entry;
        const y = [20, 55, 84][i];
        // Effacée, puis réécrite : une traînée d'éponge qui sèche, et les lettres qui arrivent une à une.
        if (age < 1.6) {
          g.fillStyle = `rgba(200, 210, 200, ${0.22 * (1 - age / 1.6)})`;
          rr(g, 4, y - 11, SLATE.w - 8, 22, 9);
          g.fill();
        }
        const shown = (text) => (age >= 1.6 ? text : text.slice(0, Math.max(0, Math.floor((age - 0.35) * 22))));
        // La plus grosse taille qui rentre.
        const fit = (text, size, room) => {
          g.font = `700 ${size}px ${Maps.SIGN}`;
          const wide = g.measureText(text).width;
          if (wide > room) g.font = `700 ${size * room / wide}px ${Maps.SIGN}`;
        };
        if (row.mid !== undefined) {
          fit(row.mid, i === 1 ? 22 : 19, SLATE.w - 12);
          g.textAlign = "center";
          g.fillStyle = i === 1 ? CHALK[row.mid] || "#f2f0e6" : "#f2f0e6";
          g.fillText(shown(row.mid), SLATE.w / 2, y);
        } else {
          fit(`${row.left} ${row.right}`, 25, SLATE.w - 16);
          g.textAlign = "left";
          g.fillStyle = "#f2f0e6";
          g.fillText(shown(row.left), 7, y);
          g.textAlign = "right";
          g.fillStyle = "#ffe27a";
          g.fillText(shown(row.right), SLATE.w - 7, y);
        }
      });
      // Le trait de craie sous la première ligne.
      g.strokeStyle = "rgba(242, 240, 230, .35)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(7, 37);
      g.lineTo(SLATE.w - 7, 37.6);
      g.stroke();
    }
    const knock = since("tableau", t) < 0.5 ? Math.sin(since("tableau", t) * 40) * 1.5 * (1 - since("tableau", t) / 0.5) : 0;
    c.save();
    c.translate(BOARD.x + BOARD.w / 2, BOARD.y);
    c.rotate(knock * 0.01 + Math.sin(t * 0.9) * 0.004 * windAt(t));
    c.translate(-(BOARD.x + BOARD.w / 2), -BOARD.y);
    // Le cadre en planches, l'enseigne DÉPARTS, l'ardoise.
    rr(c, BOARD.x + 4, BOARD.y + 14, BOARD.w - 8, BOARD.h - 18, 6);
    inked(c, "#8a5530", 3.4);
    c.strokeStyle = "rgba(42, 23, 18, .3)";
    c.lineWidth = 2;
    for (const y of [BOARD.y + 40, BOARD.y + 72]) {
      c.beginPath();
      c.moveTo(BOARD.x + 6, y);
      c.lineTo(SLATE.x, y);
      c.moveTo(SLATE.x + SLATE.w, y + 2);
      c.lineTo(BOARD.x + BOARD.w - 6, y + 2);
      c.stroke();
    }
    rr(c, SLATE.x, SLATE.y, SLATE.w, SLATE.h, 4);
    inked(c, "#141d19", 2.6);
    c.fillStyle = "rgba(255, 255, 255, .05)";
    rr(c, SLATE.x + 4, SLATE.y + 4, SLATE.w - 8, 10, 4);
    c.fill();
    c.drawImage(board.canvas, SLATE.x, SLATE.y, SLATE.w, SLATE.h);
    rr(c, BOARD.x + 38, BOARD.y + 15, BOARD.w - 76, 22, 4);
    inked(c, "#e8c070", 2.4);
    c.font = `700 16px ${Maps.SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#4a1e14";
    c.fillText("DÉPARTS", BOARD.x + BOARD.w / 2, BOARD.y + 27);
    // Le petit toit de bardeaux.
    c.beginPath();
    c.moveTo(BOARD.x - 8, BOARD.y + 16);
    c.lineTo(BOARD.x + 16, BOARD.y - 2);
    c.lineTo(BOARD.x + BOARD.w - 16, BOARD.y - 2);
    c.lineTo(BOARD.x + BOARD.w + 8, BOARD.y + 16);
    c.closePath();
    inked(c, "#7a3a2a", 3);
    c.strokeStyle = "rgba(42, 23, 18, .45)";
    c.lineWidth = 1.6;
    for (let x = BOARD.x + 6; x < BOARD.x + BOARD.w; x += 14) {
      c.beginPath();
      c.moveTo(x, BOARD.y + 2);
      c.lineTo(x - 4, BOARD.y + 14);
      c.stroke();
    }
    // Les clous et la craie posée sur le rebord.
    c.fillStyle = "#c9c4bc";
    for (const [x, y] of [[BOARD.x + 12, BOARD.y + 24], [BOARD.x + BOARD.w - 12, BOARD.y + 24], [BOARD.x + 12, BOARD.y + BOARD.h - 12], [BOARD.x + BOARD.w - 12, BOARD.y + BOARD.h - 12]]) {
      c.beginPath();
      c.arc(x, y, 2.4, 0, TAU);
      c.fill();
    }
    rr(c, SLATE.x + 10, SLATE.y + SLATE.h + 1, 70, 5, 2);
    inked(c, "#6a4426", 1.6);
    rr(c, SLATE.x + 18, SLATE.y + SLATE.h - 3, 14, 4, 2);
    c.fillStyle = "#f4f2ea";
    c.fill();
    c.restore();
  }

  // ---------- Le décor fixe ----------
  // Un panneau-flèche, comme à Armadillo : un poteau et une planche pointue. dir : 1 vers la droite, -1 vers la gauche.
  function arrowSign(c, x, y, dir, text, sub, size = 1) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.fillStyle = "#6a4426";
    c.strokeStyle = "#2a1a12";
    c.lineWidth = 3;
    c.fillRect(-4, -78, 8, 78);
    c.strokeRect(-4, -78, 8, 78);
    c.rotate(0.04 * dir);
    c.scale(dir, 1);
    c.beginPath();
    c.moveTo(-52, -86);
    c.lineTo(34, -86);
    c.lineTo(50, -70);
    c.lineTo(34, -54);
    c.lineTo(-52, -54);
    c.closePath();
    c.fillStyle = "#9a6438";
    c.fill();
    c.stroke();
    c.scale(dir, 1);
    Ink.signText(c, text, -4 * dir, sub ? -76 : -70, { size: 15, color: "#fff2c4", seed: 37 });
    if (sub) Ink.signText(c, sub, -4 * dir, -62, { size: 10, color: "#ffd98a", seed: 38 });
    c.restore();
  }
  function paintBack(ctx) {
    const image = art().decor;
    if (!image) {
      // Sans l'image : de la terre et le quai, pour qu'on puisse quand même marcher.
      ctx.fillStyle = "#c98a4a";
      ctx.fillRect(0, P(640), W, H - P(640));
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    onImage(ctx, (c) => {
      // Au bout de l'allée, le saloon ; dans le coin du fond, le chemin du dispensaire.
      arrowSign(c, 268, 628, 1, "SALOON", Maps.armaville ? "" : "bientôt", 1.1);
      arrowSign(c, 1408, 622, -1, "ARMADILLO", null, 0.9);
    });
  }

  // Le ciel derrière l'image : de temps en temps deux vautours qui tournent très haut.
  function paintSky() {}
  function animateSky(ctx, t) {
    ctx.save();
    ctx.strokeStyle = "rgba(40, 24, 30, .6)";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 2; i += 1) {
      const a = t * 0.12 + i * Math.PI;
      const x = P(880) + Math.cos(a) * 140;
      const y = P(150) + Math.sin(a) * 34 + i * 16;
      const f = Math.sin(t * 2 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - f);
      ctx.quadraticCurveTo(x - 6, y - 6, x, y);
      ctx.quadraticCurveTo(x + 6, y - 6, x + 14, y - f);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Monter dans le train ----------
  // ↓ au bord du quai : on monte (devant une porte ouverte), sinon on regarde la voie.
  const aboard = new Map();    // id → { car, side, at, x, lane }
  function doorFacing(body, train) {
    // Le fantôme qui nous ramène ne reprend personne.
    if (!train || train.state !== "quai" || train.doors < 0.9 || !atFront(body) || (train.fantome && train.to !== "3d")) return -1;
    const x = body.x / K;
    return DOORS.findIndex((d) => Math.abs(d - x) < (DOOR_W / 2) * G - 4);
  }
  function edge(person, t, train, fresh) {
    const door = doorFacing(person.body, train);
    if (door >= 0) {
      // Le train fantôme ne prend que celui qui l'a appelé ; chez lui, les autres ne le voient même pas.
      if (train.fantome && !person.isMe) return;
      if (train.to !== "gare" && !train.fantome) {
        if (fresh && once(person, "terminus", t, 4)) say(`edge-${person.id}`, person.body.x / K, lineAbove(person), `Terminus. Pour Kafville : ${hhmm(nextDeparture(t, -1))}.`, t, { dur: 2.6 });
        return;
      }
      if (aboard.has(person.id)) return;
      aboard.set(person.id, { car: Math.floor(door / 2), side: door % 2, at: t, x: person.body.x, lane: laneOf(person.body), departure: train.departure, fantome: Boolean(train.fantome) });
      person.vanish = performance.now();
      sfx("portes", DOORS[door], 800, 0.4);
      if (person.isMe && train.fantome) say(`edge-${person.id}`, person.body.x / K, lineAbove(person), "Personne au contrôle. Les portes se ferment toutes seules.", t, { dur: 2.8 });
      else if (person.isMe) {
        const w = where.get(CHIEF.id);
        say("pnj-chef", w ? w.x / K : 900, (w ? w.y / K : MID) - 170, Maps.gare ? "En voiture. Direction Gare Kafville." : "En voiture.", t, { dur: 2.6 });
      }
      return;
    }
    if (!fresh || !once(person, "edge", t, 3)) return;
    // Pas de porte : on regarde la voie, et l'on entend s'il vient un train.
    const phase = LINE.visit("armagare", t).phase;
    const key = train ? "bord" : phase > T.announce - 20 ? "railSoon" : "rail";
    say(`edge-${person.id}`, person.body.x / K, lineAbove(person), nextLine(person, key), t, { dur: 2.4 });
  }
  // Monté puis redescendu (on a bougé, porte encore ouverte), ou parti du lieu : on le retire du train.
  function updateAboard(crowd, t, train) {
    for (const [id, ride] of aboard) {
      const person = crowd.find((p) => p.id === id);
      if (!person) { aboard.delete(id); continue; }
      if (ride.arriving) continue;
      // Onglet en arrière-plan pendant le départ : le jeu s'arrête, et au retour le train est déjà parti. On reste dedans,
      // et moi aussi longtemps que je suis parti (le trajet démarre à mon retour).
      if (ride.departure && t >= ride.departure - 2 && (person.isMe || t < ride.departure + TRIP.before + TRIP.length + 30)) continue;
      const moved = Math.abs(person.body.x - ride.x) > 2 || Math.abs(laneOf(person.body) - ride.lane) > 2;
      const open = train && train.state === "quai" && train.phase < T.close;
      if ((moved && open) || t - ride.at > 70 || (!train && !trip.departure && t - ride.at > 30)) {
        aboard.delete(id);
        person.vanish = 0;
        person.appear = performance.now();
      }
    }
  }

  // ---------- Le trajet jusqu'à la Gare (une scène par-dessus la toile, rien que pour moi) ----------
  const trip = { departure: null, go: false, layer: null, raf: 0, started: 0, fantome: false, horloge: 0, vu: 0, retour: false, suite: null, brumeVue: 0 };
  // Le trajet commence quand la queue du train a quitté l'écran (T.leave après le départ) : on le voit partir en entier.
  // Il dure le temps que le train met à entrer à la Gare Kafville (TRAVEL, ligne.js), moins le chargement : on y arrive
  // avec lui.
  const TRIP = { before: T.leave, length: LINE.TRAVEL - 1.5 };
  function tripLayer() {
    if (trip.layer) return trip.layer;
    const stage = document.getElementById("mondeStage");
    const canvas = document.getElementById("mondeCanvas");
    if (!stage || !canvas) return null;
    const layer = document.createElement("canvas");
    layer.setAttribute("aria-hidden", "true");
    Object.assign(layer.style, { position: "absolute", zIndex: "4", pointerEvents: "none", opacity: "0", transition: "opacity .6s", borderRadius: getComputedStyle(canvas).borderRadius });
    stage.append(layer);
    trip.layer = layer;
    return layer;
  }
  function placeLayer(layer) {
    const canvas = document.getElementById("mondeCanvas");
    const stage = document.getElementById("mondeStage");
    if (!canvas || !stage) return;
    const a = canvas.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(layer.style, { left: `${a.left - b.left}px`, top: `${a.top - b.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    const w = Math.round(a.width * dpr);
    const h = Math.round(a.height * dpr);
    if (layer.width !== w || layer.height !== h) {
      layer.width = w;
      layer.height = h;
    }
  }
  function endTrip(fade = true) {
    cancelAnimationFrame(trip.raf);
    const layer = trip.layer;
    Object.assign(trip, { layer: null, departure: null, go: false, started: 0, fantome: false, horloge: 0, vu: 0, retour: false, suite: null, brumeVue: 0 });
    if (!layer) return;
    if (!fade) { layer.remove(); return; }
    layer.style.opacity = "0";
    setTimeout(() => layer.remove(), 700);
  }
  // La boucle de la scène. Le trajet fantôme a sa propre horloge : elle n'avance que d'un pas par image, si bien qu'un moment où
  // la 3D fabrique (l'image reste figée) ne la fait pas sauter ; le trajet reprend où il était.
  function boucleTrajet(me) {
    const loop = (now) => {
      if (!trip.layer) return;
      if (trip.fantome) {
        trip.horloge += trip.vu ? Math.min(0.05, Math.max(0, now - trip.vu) / 1000) : 0;
        trip.vu = now;
        conduireLa3D(drawTrip(trip.layer, trip.horloge, me));
      } else drawTrip(trip.layer, (performance.now() - trip.started) / 1000, me);
      trip.raf = requestAnimationFrame(loop);
    };
    loop(performance.now());
  }
  function tripTick(t, me) {
    if (!trip.departure) return;
    const age = t - trip.departure - (trip.fantome ? FANTOME_AVANT : TRIP.before);
    if (age < 0) return;
    if (!trip.started) {
      trip.started = performance.now();
      const layer = tripLayer();
      if (!layer) return;
      placeLayer(layer);
      requestAnimationFrame(() => { layer.style.opacity = "1"; });
      window.WorldSound?.play("vapeur", { x: W / 2, vol: 0.5 });
      // Le fantôme : Armadillo commence à se faire dès le départ, par morceaux, dans les moments sombres du trajet.
      if (trip.fantome) versLa3D(me);
      boucleTrajet(me);
    }
    if (trip.fantome) return;
    if (age > TRIP.length && !trip.go) {
      trip.go = true;
      const ride = me && aboard.get(me.id);
      window.KafmondeTrain = { to: "gare", door: ride ? ride.car * 2 + ride.side : 2, at: performance.now() };
    }
  }
  // La scène : par la fenêtre du wagon, le désert qui défile (mesas, cactus, poteaux), puis la ville au loin.
  function drawTrip(layer, age, me) {
    placeLayer(layer);
    const c = layer.getContext("2d");
    const k = layer.width / W;
    c.setTransform(k, 0, 0, k, 0, 0);
    const fant = trip.fantome ? etatFantome(age) : null;
    const bump = fant?.calme ? 0 : Math.sin(age * 9) * 1.5 + (age % 0.7 < 0.06 ? 2 : 0);
    const day = clamp(window.WorldSky?.state?.().light ?? 1, 0, 1);
    const p = fant ? 0 : clamp(age / TRIP.length, 0, 1);
    c.fillStyle = "#3a2218";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255, 220, 160, .05)";
    for (let x = 0; x < W; x += 48) c.fillRect(x, 0, 4, H);
    c.save();
    c.translate(0, bump);
    const win = [170, 120, 860, 400];
    c.save();
    rr(c, ...win, 30);
    c.clip();
    // Le ciel du désert, qui vire au rose en approchant de la ville.
    const sky = c.createLinearGradient(0, win[1], 0, win[1] + win[3]);
    sky.addColorStop(0, day > 0.5 ? "#4a9ae8" : "#141c44");
    sky.addColorStop(1, day > 0.5 ? (p > 0.7 ? "#ffc0d8" : "#ffd6a6") : "#5a3a6e");
    c.fillStyle = sky;
    c.fillRect(win[0], win[1], win[2], win[3]);
    // Les mesas au loin (lentes).
    c.fillStyle = day > 0.5 ? "#d98a4a" : "#4a2e3a";
    for (let i = 0; i < 6; i += 1) {
      const x = win[0] + (((i * 260 - age * 30) % 1560) + 1560) % 1560 - 200;
      const w = 160 + rand(i) * 120;
      const h = 70 + rand(i + 3) * 70;
      c.beginPath();
      c.moveTo(x, win[1] + 290);
      c.lineTo(x + 20, win[1] + 290 - h);
      c.lineTo(x + w - 20, win[1] + 290 - h);
      c.lineTo(x + w, win[1] + 290);
      c.fill();
    }
    // La ville rose, à la fin.
    const city = smooth(0.62, 1, p);
    if (city > 0) {
      c.fillStyle = `rgba(${day > 0.5 ? "214, 120, 170" : "90, 50, 90"}, ${city})`;
      for (let i = 0; i < 9; i += 1) {
        const x = win[0] + win[2] - city * 700 + i * 80;
        const h = 90 + rand(i + 20) * 120;
        c.fillRect(x, win[1] + 300 - h, 60, h);
      }
    }
    c.fillStyle = day > 0.5 ? "#eaa556" : "#4a3428";
    c.fillRect(win[0], win[1] + 290, win[2], 110);
    // Les cactus et les rochers (plus vite).
    for (let i = 0; i < 14; i += 1) {
      const x = win[0] + win[2] + 80 + i * 150 - age * 420 * (1 - city * 0.5);
      if (x < win[0] - 80 || x > win[0] + win[2] + 80) continue;
      const y = win[1] + 330 + rand(i) * 40;
      if (rand(i + 1) > 0.4 && city < 0.5) {
        c.fillStyle = day > 0.5 ? "#4a9a46" : "#1e3a26";
        rr(c, x - 9, y - 70, 18, 74, 9);
        c.fill();
        rr(c, x - 30, y - 50, 14, 28, 7);
        c.fill();
        rr(c, x + 14, y - 58, 14, 30, 7);
        c.fill();
      } else {
        c.fillStyle = day > 0.5 ? "#c46a4a" : "#3a2428";
        c.beginPath();
        c.ellipse(x, y, 26, 14, 0, Math.PI, 0);
        c.fill();
      }
    }
    // Les poteaux du télégraphe, qui filent.
    const gap = (win[2] + 300) / 2;
    for (let i = 0; i < 2; i += 1) {
      const x = win[0] - 150 + (((i * gap - age * 1300) % (gap * 2)) + gap * 2) % (gap * 2);
      c.fillStyle = "#3a2418";
      c.fillRect(x - 5, win[1] + 30, 10, win[3]);
      c.fillRect(x - 32, win[1] + 44, 64, 7);
    }
    // La fumée de la loco qui passe devant la vitre (le fantôme ne fume pas : sa brume basse traîne au ras du pays, effetsFantome).
    c.fillStyle = "rgba(255, 255, 255, .35)";
    for (let i = 0; i < (fant ? 0 : 5); i += 1) {
      const x = win[0] + win[2] - ((age * 300 + i * 190) % (win[2] + 200));
      c.beginPath();
      c.arc(x, win[1] + 40 + Math.sin(age * 2 + i) * 14, 40 + i * 6, 0, TAU);
      c.fill();
    }
    c.restore();
    rr(c, ...win, 30);
    c.lineWidth = 22;
    c.strokeStyle = "#6a3a1e";
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = "#c9a046";
    c.stroke();
    // La banquette en bois et toi, assis.
    rr(c, 1080, 440, 150, 300, 24);
    inked(c, "#8a5a30", 5);
    rr(c, 680, 590, 520, 150, 22);
    inked(c, "#9c6a3a", 5);
    const drawArt = Art();
    toi.pret = false;
    if (drawArt && me) {
      const ghost = { ...me, body: { ...me.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d: -1 }, anim: { ...me.anim, turn: -1 }, vanish: 0, appear: 0 };
      const assis = (g) => {
        g.translate(930, 594);
        g.scale(2.6, 2.6);
        drawArt.drawCharacter(g, ghost, 0, 0, performance.now());
      };
      // Dans le fantôme, on te peint à part : ce qu'on voit par la vitre s'arrêtera à ta silhouette (effetsFantome).
      if (fant) toiAPart(c, k, bump, assis);
      else {
        c.save();
        assis(c);
        c.restore();
      }
    }
    c.restore();
    Ink.signText(c, trip.fantome ? "DIRECTION : ARMADILLO" : `DIRECTION : ${(Maps.gare?.name || "Gare Kafville").toUpperCase()}`, W / 2, 62, { size: 40, color: trip.fantome ? "#d6e8ff" : "#ffd23e", seed: 5, line: 6 });
    if (fant) return effetsFantome(c, age, fant, bump);
    if (age > TRIP.length - 0.4) {
      c.fillStyle = `rgba(6, 4, 18, ${clamp((age - TRIP.length + 0.4) / 0.6, 0, 1)})`;
      c.fillRect(0, 0, W, H);
    }
    if (Math.floor(age / 0.7) !== Math.floor((age - 0.017) / 0.7)) window.WorldSound?.play("clac", { x: W / 2, vol: 0.5 });
  }

  // ---------- Arriver en train ----------
  // Le voyageur arrive assis à la fenêtre du train qui entre en gare, puis descend tout seul à sa porte quand
  // elles s'ouvrent. Chez les autres, on le reconnaît ainsi : assis au bord du quai, pile devant une porte,
  // pendant que le train approche ou attend (il ne peut pas s'y asseoir autrement).
  let myRide;                  // mon arrivée en cours : { door } ; undefined tant qu'on n'a pas regardé
  function arrivingDoor(person, train) {
    const body = person.body;
    if (!body.sit || body.y < P(FRONT) - 2 || (train && train.state === "depart")) return -1;
    return DOORS.findIndex((d) => Math.abs(P(d) - body.x) < 3);
  }
  function updateArrivals(crowd, t, train) {
    const now = performance.now();
    for (const person of crowd) {
      const door = arrivingDoor(person, train);
      const ride = aboard.get(person.id);
      if (door >= 0 && !ride) {
        aboard.set(person.id, { car: Math.floor(door / 2), side: door % 2, at: t, x: person.body.x, lane: laneOf(person.body), arriving: true });
        person.vanish = now;
      } else if (door < 0 && ride?.arriving) {
        aboard.delete(person.id);
        person.vanish = 0;
        person.appear = now;
      }
    }
  }
  // Moi : assis dans le train jusqu'à l'ouverture des portes (un peu après les autres selon la porte), puis debout.
  function myArrival(me, t, train) {
    if (!me) return;
    if (myRide === undefined) {
      const ride = window.KafmondeTrain;
      window.KafmondeTrain = null;
      myRide = ride && ride.to === "armagare" && performance.now() - ride.at < 30000 ? { door: ride.door % DOORS.length } : null;
    }
    if (!myRide) return;
    const phase = LINE.visit("armagare", t).phase;
    const coming = train ? train.state !== "depart" : phase > T.arrive - 25 && phase < T.arrive;
    const open = train && train.state === "quai" && (train.doors > 0.5 || train.phase > T.open + 0.3 + (myRide.door % 3) * 0.35);
    const body = me.body;
    // Une touche de déplacement descend tout de suite : on ne reste jamais coincé assis (30 s au plus).
    const wants = body.k & (KEY.left | KEY.right | KEY.up | KEY.down | KEY.jump);
    if (!coming || open || wants || t - (myRide.since ??= t) > 30) {
      Object.assign(body, { sit: false, vx: 0, vy: 0 });
      if (!wants) body.x += 6;
      myRide = null;
      const ride = aboard.get(me.id);
      if (ride?.arriving) {
        aboard.delete(me.id);
        me.vanish = 0;
        me.appear = performance.now();
      }
      return;
    }
    Object.assign(body, { x: P(DOORS[myRide.door]), y: P(FRONT), vx: 0, vy: 0, sit: true });
  }
  // Ma porte d'arrivée, pour la gare d'où je pars : sur le quai, juste devant elle, assis (encore dans le train).
  const trainDoor = (i) => ({ x: P(doorsFor(LINE.arriving("armagare"))[i % DOORS.length]), y: P(FRONT), d: -1, sit: true });

  // ---------- Le déroulé du tour : annonces, cloche, sifflets, vapeur ----------
  // Des points de la loco, ici (x selon son nez) : le haut de la cheminée, les cylindres, le phare.
  const chimneyAt = (head) => [trainX(head - 45), trainY(552)];
  const cylinderAt = (head) => [trainX(onLoco(head, 314)), trainY(800)];
  const lampAt = (head) => [trainX(head - 6), trainY(609)];
  let prevPhase = null;
  function timeline(t, crowd, train) {
    const v = LINE.visit("armagare", t);
    const phase = v.phase;
    const prev = prevPhase;
    prevPhase = phase;
    if (prev === null) return;
    const wrapped = phase < prev;
    if ((wrapped ? phase + PERIOD - prev : phase - prev) > (away ? 5 : 2)) return;
    const passed = (at) => (wrapped ? prev < at || phase >= at : prev < at && phase >= at);
    const chief = where.get(CHIEF.id);
    const cx = chief ? chief.x / K : 1000;
    const cy = chief ? chief.y / K - 170 : 630;
    const dest = `la ${Maps.gare?.name || "Gare Kafville"}`;
    const retour = v.to === "gare";
    if (passed(T.announce)) {
      say("pnj-chef", cx, cy, retour ? `Train pour ${dest}, en approche !` : "Train de Kafville, en approche ! Terminus.", t, { dur: 3.4 });
      sfx("annonce", cx, 700, 0.5);
    }
    if (passed(T.whistleFar)) sfx("vapeur", mx(0), 900, 0.35);
    if (passed(T.bell)) sfx("cloche", 1200, 600, 0.6);
    if (passed(T.arrive)) sfx("roulement", mx(200), 980, 0.8);
    if (passed(T.arrive + 6)) sfx("freins", mx(1100), 980, 0.8);
    if (passed(T.stop)) {
      const [x, y] = cylinderAt(STOP);
      sfx("steam", x, 950, 0.8);
      puff(x - 40, y, 10, t, { size: 1.3, vx: -60, vy: -30, color: "245, 245, 250", life: 2.6 });
      puff(x + 120, y, 8, t, { size: 1.2, vx: 60, vy: -30, color: "245, 245, 250", life: 2.6 });
    }
    if (passed(T.open)) sfx("portes", DOORS[1], 800, 0.4);
    if (passed(T.call)) say("pnj-chef", cx, cy, retour ? `En voiture ! Départ pour ${dest} à ${hhmm(v.departure)}.` : "Terminus ! Il repart à vide.", t, { dur: 3.4 });
    if (passed(T.whistle)) sfx("sifflet", cx, 700, 0.8);
    // Le départ : un vrai enregistrement (pistons qui démarrent, sifflet), à la hauteur de la loco, lancé
    // 3 s avant que les roues tournent : il commence par la mise en pression.
    if (passed(PERIOD - 3)) sfx("depart", trainX(STOP), 800, 1);
    if (passed(T.close)) sfx("portes", DOORS[2], 800, 0.4);
    if (passed(T.cry)) {
      const [x, y] = chimneyAt(STOP);
      sfx("vapeur", x, 700, 0.9);
      puff(x, y, 8, t, { size: 1.1, vy: -160, color: "250, 250, 255", life: 2 });
    }
    // La loco fume : un panache régulier, plus fort quand elle tire (pas le fantôme : il n'a que sa brume, brumeSurLaVoie).
    if (train && !train.fantome) {
      const strong = train.state === "depart" || (train.state === "arrive" && train.speed > 40);
      const every = strong ? 0.18 : 0.6;
      const [x, y] = chimneyAt(train.head);
      if (Math.floor(phase / every) !== Math.floor(prev / every)) {
        puff(x, y, strong ? 2 : 1, t, { size: strong ? 1.1 : 0.8, vy: -110, vx: (train.state === "depart" ? -80 : -20) * heading, color: "235, 235, 240" });
      }
      if (train.state === "quai" && Math.floor(phase / 3.2) !== Math.floor(prev / 3.2)) {
        const [sx, sy] = cylinderAt(train.head);
        puff(sx, sy, 3, t, { size: 0.9, vx: -40, vy: -20, color: "250, 250, 255", life: 1.8 });
        sfx("steam", sx, 960, 0.3);
      }
    }
    // Le poêle de la gare fume tranquillement.
    if (Math.floor(phase / 0.8) !== Math.floor(prev / 0.8)) puff(1122, 328, 1, t, { size: 1.2, vx: 14, vy: -46, color: "150, 132, 126", life: 4.6 });
  }

  // ---------- L'image par image ----------
  let lastT = 0;
  let lastCrowd = [];
  let train = null;
  const downHeld = new Map();
  const upHeld = new Map();
  const watch = A.watcher();
  // Onglet en arrière-plan ou fenêtre réduite : le navigateur n'anime plus la carte, mais le son continue.
  // Un minuteur reprend alors la frise du train (sans bulles ni fumée), pour qu'on entende l'annonce, la cloche, le
  // départ. Les navigateurs le ralentissent à une fois par seconde : assez pour des sons à heure fixe.
  let lastFrame = 0;
  let skew = 0;
  let here = false;
  let awayTimer = 0;
  function awayTick() {
    if (!here || performance.now() - lastFrame < 600) return;
    const t = Date.now() / 1000 + skew;
    train = passenger(t);
    away = true;
    try { timeline(t, lastCrowd, train); } finally { away = false; }
  }
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastFrame = performance.now();
    skew = t - Date.now() / 1000;
    here = true;
    awayTimer ||= setInterval(awayTick, 500);
    lastCrowd = crowd;
    train = trainFantome(t) || passenger(t);
    updateNpcs(t, dt);
    timeline(t, crowd, train);
    watch(crowd, {
      sit: (person, ground) => {
        const x = person.body.x / K;
        const lines = ground === cartS ? ["Assis dans le chariot.", "Le chariot roule. Un peu."] : ground === sofaS ? ["Un fauteuil sur un quai. Le grand luxe.", "Il sent le cheval. Mais il est doux."] : ["Un banc. Pour attendre. C'est le principe.", "On voit les rails d'ici. Rien ne vient."];
        say(`sit-${person.id}`, x, lineAbove(person), lines[hash(person.id + Math.floor(t)) % lines.length], t, { dur: 2.2 });
        if (ground === cartS) { kick("chariot", t); sfx("squeak", x, 700, 0.5); }
      },
      land: (person, ground) => {
        const x = person.body.x / K;
        if (ground === crateBig || ground === crateBox || ground === crateLeft || cratesBack.includes(ground)) { kick("caisses", t); sfx("thunk", x, 690, 0.4); }
        else if (barrelsFront.includes(ground) || barrelsBack.includes(ground) || ground === barrelsLeft || ground === barrelTower) sfx("thunk", x, 700, 0.5);
        else if (ground === awningS && once(person, "awning", t, 3)) sfx("creak", x, 480, 0.4);
        else if (ground === sacksS) puff(x, 745, 2, t, { size: 0.5, color: "250, 245, 230", vy: -30 });
        else if (ground === tableS) { kick("drap", t); sfx("flap", x, 726, 0.4); }
      },
    });
    for (const person of crowd) {
      const body = person.body;
      if (aboard.has(person.id)) continue;
      // Sur le quai : ↑ contre le décor (au fond) s'en sert ; ↓ au bord : on monte, ou l'on regarde la voie.
      const up = Boolean(body.k & KEY.up);
      if (up && !upHeld.get(person.id) && body.aisle && !body.hop) {
        const spot = backSpotAt(body);
        if (spot) useSpot(person, spot, t, train);
      }
      upHeld.set(person.id, up);
      if (person.isMe) appuiBouton(person, up, t);
      const down = Boolean(body.k & KEY.down);
      const held = downHeld.get(person.id);
      if (down && !held && nearSpout(body)) useSpot(person, { id: "boire" }, t, train);
      if (down && atFront(body) && !body.hop) {
        const fresh = !held;
        const from = fresh ? t : held;
        downHeld.set(person.id, from);
        if (fresh || t - from > 0.45) edge(person, t, train, fresh);
        continue;
      }
      downHeld.set(person.id, down ? held || t : 0);
      // Ailleurs (plateformes, toits) : ↓ debout sur ce qui sert.
      if (down && !held && !body.sit && !body.climb && !body.hop && body.ground) {
        const spot = spotFor(body);
        if (spot) useSpot(person, spot, t, train);
      }
    }
    bumps(crowd, t);
    updateAboard(crowd, t, train);
    const me = crowd.find((p) => p.isMe);
    myArrival(me, t, train);
    retourFantome(me, t);
    descenteFantome(me, t, train);
    brumeFantome(t, dt);
    updateArrivals(crowd, t, train);
    // (Parti dans la 3D, ou en revenant : le trajet est fini, il ne recommence pas derrière le cadre.)
    const ailleurs = Boolean(fantome.dedans || fantome.demande);
    // Le fantôme est reparti sans moi : son cadre, ouvert à la sonnette, n'a plus lieu d'être.
    if (fantome.cadre && !fantome.dedans && !trip.departure && fantome.departure === null && !(me && aboard.get(me.id)?.fantome)) {
      fantome.cadre.remove();
      Object.assign(fantome, { cadre: null, charge: false, pret3d: false, texteA: null });
    }
    if (me && aboard.has(me.id) && train && !trip.departure && !ailleurs && (train.state === "depart" || train.phase >= T.shut)) trip.departure = train.departure;
    const boarded = me && aboard.get(me.id);
    if (boarded?.departure && !trip.departure && !ailleurs && t >= boarded.departure) trip.departure = boarded.departure;
    if (trip.departure && boarded?.fantome && !boarded.arriving) trip.fantome = true;
    tripTick(t, me);

    const now = performance.now();
    onImage(ctx, (c) => {
      c.save();
      c.translate(BOARD_AT.x, BOARD_AT.y);
      c.scale(BOARD_AT.k, BOARD_AT.k);
      c.translate(-BOARD.x, -BOARD.y);
      drawBoard(c, t, train?.fantome ? null : train);
      c.restore();
      hangWanted(c, ropeAngle(t, train));
      for (const lantern of LANTERNS) drawLantern(c, lantern, t);
      dessinerBouton(c);
      // Les lanternes (↑) : un éclat qui tremble.
      for (const { key, x, y } of LANTERNS) {
        const s = since(key, t);
        if (s > 2) continue;
        c.save();
        c.globalCompositeOperation = "screen";
        c.globalAlpha = 0.5 * (1 - s / 2) * (0.7 + 0.3 * Math.sin(s * 30));
        c.fillStyle = "#ffd77a";
        c.beginPath();
        c.arc(x, y + 50, 30, 0, TAU);
        c.fill();
        c.restore();
      }
      // Le télégraphe : des points et des traits qui s'allument dans la fenêtre (pas la nuit : il dort).
      const morse = since("morse", t) < 3 || (Math.sin(t * 0.21) > 0.93 && !asleep("telegraphiste", t));
      if (morse && Math.sin(t * 13) * Math.sin(t * 3.1) > 0.2) {
        c.fillStyle = "rgba(255, 230, 140, .55)";
        c.fillRect(414, 524, 42, 40);
      }
      drawDog(c, t, train);
      drawCrows(c, t);
    });
    for (const n of walkers()) if (!inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
  }

  // Ce qui repasse devant qui est derrière (calque devant.webp), sauf si quelqu'un d'autre est devant au même endroit.
  // [x1, y1, x2, y2] : la boîte ; base : la profondeur de son pied.
  const COVERS = [
    // Chaque objet jusqu'à son pied (le devant de son îlot) : qui se tient à côté, plus au fond que ce pied, reste derrière.
    { x1: 0, y1: 648, x2: 284, y2: 860, base: 840 },
    { x1: 244, y1: 686, x2: 428, y2: 814, base: 808 },
    { x1: 428, y1: 686, x2: 500, y2: 814, base: 792 },
    { x1: 646, y1: 668, x2: 856, y2: 850, base: 828 },
    { x1: 856, y1: 700, x2: 1108, y2: 850, base: 846 },
    { x1: 1676, y1: 714, x2: 1852, y2: 830, base: 822 },
    { x1: 1852, y1: 720, x2: 1938, y2: 826, base: 824 },
    { x1: 300, y1: 500, x2: 325, y2: 652, base: PORCH.front },
    { x1: 459, y1: 500, x2: 478, y2: 652, base: PORCH.front },
    { x1: 648, y1: 500, x2: 668, y2: 652, base: PORCH.front },
    { x1: 859, y1: 500, x2: 876, y2: 652, base: PORCH.front },
    { x1: 1068, y1: 500, x2: 1086, y2: 652, base: PORCH.front },
  ];
  // Qui est où : les joueurs en profondeur et les personnages de la gare. { x, lane, top, bottom } en px de l'illustration.
  function figures(crowd) {
    const list = [];
    for (const p of crowd) {
      const b = p.body;
      if (aboard.has(p.id)) continue;
      // Debout sur un objet ou en plein saut : devant tout ce qui repasse devant.
      const lane = b.aisle ? laneOf(b) / K : Infinity;
      const s = b.aisle ? scaleAt(lane) : 1;
      list.push({ x: b.x / K, lane, top: b.y / K - topOf(p) * s / K, bottom: b.y / K, half: 26 * s });
    }
    for (const n of walkers()) {
      const w = where.get(n.id);
      list.push({ x: w.x / K, lane: w.y / K, top: w.y / K - topOf(n.person) * w.s / K, bottom: w.y / K, half: 26 * w.s });
    }
    return list;
  }
  function covers(ctx, crowd) {
    const image = art().devant;
    if (!image) return;
    const s = (image.naturalWidth || image.width) / 2000;
    const all = figures(crowd);
    for (const cv of COVERS) {
      const over = (f) => f.x + f.half > cv.x1 && f.x - f.half < cv.x2 && f.bottom > cv.y1 && f.top < cv.y2;
      if (!all.some((f) => f.lane < cv.base && over(f)) || all.some((f) => f.lane >= cv.base && over(f))) continue;
      ctx.drawImage(image, cv.x1 * s, cv.y1 * s, (cv.x2 - cv.x1) * s, (cv.y2 - cv.y1) * s, P(cv.x1), P(cv.y1), P(cv.x2 - cv.x1), P(cv.y2 - cv.y1));
    }
  }
  // Au bout de l'allée, tant que le saloon n'existe pas : on le dit, plutôt que de buter en silence.
  function saloonEnd(crowd, t) {
    if (Maps.armaville) return;
    const me = crowd.find((p) => p.isMe);
    if (!me?.body.aisle || me.body.hop || !(me.body.k & (KEY.up | KEY.right))) return;
    if (me.body.x / K < 262 || laneOf(me.body) / K > 642) return;
    if (once(me, "saloonFin", t, 6)) say("saloonFin", me.body.x / K, lineAbove(me), nextLine(me, "saloon"), t, { dur: 2.8 });
  }

  // Devant les personnages : ce qui les cache, les PNJ plus près du bord, l'eau, le train, la fumée, les virevoltants, la
  // poussière, les bulles, les flèches.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const now = performance.now();
    covers(ctx, crowd, t);
    for (const n of walkers()) if (inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
    saloonEnd(crowd, t);
    onImage(ctx, (c) => {
      water(c, t, train, dt);
      drawDrops(c, dt);
      brumeSurLaVoie(c, t, false);
      if (train) dessinerTrain(c, train, t, crowd);
      brumeSurLaVoie(c, t, true);
      drawPuffs(c, t, dt);
      drawWeeds(c, t);
      drawDust(c, t);
    });
    if (!lightsOn) overlays(ctx, t, crowd);
  }
  let lightsOn = false;
  function overlays(ctx, t, crowd) {
    bubbles.draw(ctx, t);
    hints(ctx, t, crowd);
  }
  // Le soir, le moteur repeint les persos par-dessus les lumières : le train les efface de ce calque-là.
  function hideFront(ctx) {
    covers(ctx, lastCrowd);
    if (!train) return;
    if (train.fantome) return;
    onImage(ctx, (c) => drawTrain(c, train, lastT, [], true));
  }
  // Les flèches de ma tête : ↓ au bord devant une porte ouverte, ↑ au fond devant ce qui sert, ↓ sur ce qui sert
  // ailleurs (et sur les sièges) ; ↑/↓ aux échelles.
  function hints(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me || aboard.has(me.id)) return;
    A.hints(ctx, t, crowd, LADDERS, (p) => SEATS.includes(p.body.ground) || Boolean(spotFor(p.body)));
    const b = me.body;
    if (!b.aisle || b.hop || Math.abs(b.vx) > 30) return;
    const y = b.y - 92 * scaleAt(laneOf(b) / K) + Math.sin(t * 6) * 4;
    if (doorFacing(b, train) >= 0 || nearSpout(b)) A.chip(ctx, b.x, y, 1);
    else if (Math.abs(b.vy) < 30 && backSpotAt(b)) A.chip(ctx, b.x, y, -1);
  }

  // ---------- La nuit ----------
  const glows = new Map();
  function glowSprite(rgb) {
    if (glows.has(rgb)) return glows.get(rgb);
    const canvas = sprite(128, 128, (g) => {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, `rgba(${rgb}, 1)`);
      grad.addColorStop(0.35, `rgba(${rgb}, .5)`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    });
    glows.set(rgb, canvas);
    return canvas;
  }
  function glow(c, x, y, r, alpha, rgb = "255, 190, 90") {
    if (alpha < 0.01) return;
    c.globalAlpha = alpha;
    c.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2);
  }
  function animateLight(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
    lightsOn = on >= 0.01;
    if (!lightsOn) return;
    const flick = (i) => 0.85 + 0.15 * Math.sin(t * 9 + i * 2) * Math.sin(t * 2.3 + i);
    onImage(ctx, (c) => {
      c.save();
      c.globalCompositeOperation = "screen";
      // Les lanternes (elles suivent leur balancement), les fenêtres, la porte, le tableau, les granges du fond.
      LANTERNS.forEach(({ key, x, y }, i) => {
        const a = lanternAngle(t, key);
        glow(c, x - Math.sin(a) * 46, y + Math.cos(a) * 46, 130, 0.75 * on * flick(i));
      });
      glow(c, 436, 545, 80, 0.5 * on, "255, 170, 80");
      glow(c, 1138, 535, 90, 0.55 * on, "255, 200, 120");
      glow(c, 968, 590, 70, 0.3 * on, "255, 170, 80");
      glow(c, 94, 434, 40, 0.4 * on, "255, 190, 110");
      glow(c, 1320, 505, 50, 0.3 * on, "255, 170, 80");
      glow(c, BOARD_AT.x + BOARD.w * BOARD_AT.k / 2, BOARD_AT.y + BOARD.h * BOARD_AT.k / 2, 90, 0.18 * on, "255, 220, 160");
      // Le phare de la loco (son faisceau devant elle) et les vitres du train.
      if (train) {
        const [hx, hy] = lampAt(train.head);
        glow(c, hx, hy, 90, 0.9 * on, "255, 240, 190");
        c.globalAlpha = 0.25 * on;
        c.fillStyle = "rgb(255, 240, 190)";
        c.beginPath();
        c.moveTo(hx - 4 * heading, hy - 8);
        c.lineTo(hx + 500 * heading, hy - 80);
        c.lineTo(hx + 500 * heading, hy + 100);
        c.lineTo(hx - 4 * heading, hy + 8);
        c.closePath();
        c.fill();
        for (let i = 0; i < CARS; i += 1) {
          const left = carLeft(train.head, i);
          for (const [x1, x2] of WINDOWS) glow(c, trainX(left + (x1 + x2) / 2), trainY(636), 50, 0.45 * on, "255, 200, 120");
        }
      }
      c.restore();
    });
    overlays(ctx, t, lastCrowd || []);
  }

  // ---------- Le train fantôme : l'Armadillo d'à côté, en 3D ----------
  /* Il n'est sur aucun horaire, et personne ne le voit que celui qui l'appelle. À droite de la porte du télégraphiste, contre le
     chambranle, une sonnette de laiton pas plus grosse qu'un clou : on la tient enfoncée (↑, plus d'une seconde) et, si la voie
     est libre, un train pâle entre en gare, sans cloche ni mécanicien. On y monte comme dans l'autre (↓ devant une porte) ; le
     trajet commence pareil, puis le train entre dans un tunnel. Dans ce noir, Armadillo en 3D se charge sans qu'on le voie (un
     cadre par-dessus la page, /monde/3d/) ; il dit quand il est prêt, on le montre, il repart : on sort au jour dans le tunnel de
     l'éperon, au nord-est, assis à la fenêtre. Pour revenir : rester à bord quand le train quitte Armadillo, ou y remonter à la
     gare. Le noir revient, le cadre s'en va, et le train fantôme nous ramène ici, de la droite, assis à sa vitre. */
  const BOUTON = { x1: 1012, x2: 1038, x: 1018, y: 584 };
  const APPUI = 1.3;           // le temps de la tenir enfoncée : on ne l'appelle pas en passant
  const ATTENTE = 8;           // entre la sonnette et le train : la brume monte sur la voie, un sifflet au loin
  const FANTOME_AVANT = 4;     // après son départ, le temps de le voir se dissoudre dans la brume ; puis la vitre
  const surBouton = (x, lane) => x >= BOUTON.x1 && x < BOUTON.x2 && lane >= onPorch.y1 && lane < onPorch.y2;
  const fantome = { departure: null, dir: 1, retour: false, appui: 0, cadre: null, dedans: false, depuis: 0, minuteur: 0, demande: false, noir: null, descend: false, porte: 2, vu: -1, attente: -1, charge: false, pret3d: false, texteA: null, ombre: 0 };
  // Le même horaire qu'un vrai passage (T), mais à lui : il entre en gare dès qu'on l'appelle.
  function trainFantome(t) {
    if (fantome.departure === null) return null;
    const apres = t - fantome.departure;
    if (apres >= T.leave) { fantome.departure = null; return null; }
    setHeading(fantome.dir);
    const base = { fantome: true, departure: fantome.departure, dir: fantome.dir, to: fantome.retour ? null : "3d" };
    if (apres >= 0) return { ...base, head: STOP + 0.5 * PULL * apres * apres, speed: PULL * apres, doors: 0, phase: apres, state: "depart" };
    const phase = PERIOD + apres;
    if (phase < T.arrive) return null;
    if (phase < T.stop) {
      const k = (phase - T.arrive) / (T.stop - T.arrive);
      return { ...base, head: START + (STOP - START) * (1 - (1 - k) ** 2), speed: (2 * (STOP - START) / (T.stop - T.arrive)) * (1 - k), doors: 0, phase, state: "arrive" };
    }
    const doors = phase < T.open - 0.8 ? 0 : phase < T.open ? (phase - (T.open - 0.8)) / 0.8
      : phase < T.close ? 1 : phase < T.shut ? 1 - (phase - T.close) / (T.shut - T.close) : 0;
    return { ...base, head: STOP, speed: 0, doors, phase, state: "quai" };
  }
  // La voie est à lui si le vrai train est reparti depuis un moment et ne sera pas annoncé avant qu'il ait fini (≈ 55 s).
  function voieLibre(t) {
    const phase = LINE.visit("armagare", t).phase;
    return phase > T.leave + 4 && phase < T.announce - (PERIOD - T.arrive) - T.leave - ATTENTE - 6;
  }
  function appuiBouton(me, up, t) {
    const body = me.body;
    const dessus = up && body.aisle && !body.hop && atBack(body) && surBouton(body.x / K, laneOf(body) / K);
    if (!dessus) { fantome.appui = 0; return; }
    if (fantome.appui === 0) { fantome.appui = t; sfx("clink", BOUTON.x, BOUTON.y, 0.25); return; }
    if (fantome.appui > 0 && t - fantome.appui > APPUI) { fantome.appui = -1; appelerFantome(me, t); }
  }
  function appelerFantome(me, t) {
    const x = me.body.x / K, y = lineAbove(me);
    if (fantome.departure !== null || fantome.cadre || trip.departure || aboard.has(me.id)) return;
    if (train || !voieLibre(t)) {
      say("bouton", x, y, sonnetteDit("muette"), t, { dur: 2.2 });
      return;
    }
    // Il ne vient pas tout de suite : d'abord la brume qui monte sur la voie, un sifflet au loin (attenteFantome).
    Object.assign(fantome, { departure: t + PERIOD - T.arrive + ATTENTE, dir: 1, retour: false, vu: -1, attente: 0 });
    sfx("clac", x, 600, 0.5);
    say("bouton", x, y, sonnetteDit("appel"), t, { dur: 2.6 });
    ouvrirLa3D();
  }
  /* Ce qu'elle dit : presque rien. Elle ne s'explique pas (un vrai train en route, la voie prise) ; quand elle sonne, ce n'est pas
     ici. Chaque fois la phrase d'après, pour qu'on ne la lise pas deux fois de suite. */
  const SONNETTE = {
    muette: ["Elle ne sonne pas.", "Pas maintenant.", "Rien. Le laiton est froid."],
    appel: ["Ça sonne. Ailleurs.", "Quelque chose a entendu.", "Au loin, on a répondu."],
  };
  const sonnetteDits = { muette: 0, appel: 0 };
  const sonnetteDit = (quoi) => SONNETTE[quoi][sonnetteDits[quoi]++ % SONNETTE[quoi].length];
  // La sonnette : une rosace de bois sombre, un bouton de laiton qui s'enfonce quand on le tient.
  function dessinerBouton(c) {
    const enfonce = fantome.appui !== 0;
    c.save();
    c.beginPath();
    c.arc(BOUTON.x, BOUTON.y, 5.2, 0, TAU);
    c.fillStyle = "#4a2e1c";
    c.fill();
    c.beginPath();
    c.arc(BOUTON.x, BOUTON.y + (enfonce ? 0.7 : 0), 3, 0, TAU);
    c.fillStyle = enfonce ? "#8f6f2e" : "#c9a54e";
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = INK;
    c.stroke();
    if (!enfonce) {
      c.fillStyle = "rgba(255, 246, 214, .75)";
      c.fillRect(BOUTON.x - 1.6, BOUTON.y - 1.7, 1.3, 1.1);
    }
    c.restore();
  }
  // Pâle, transparent, qui tremble un peu ; il apparaît en entrant en gare et s'efface en partant.
  function dessinerTrain(c, tr, t, crowd) {
    if (!tr.fantome) { drawTrain(c, tr, t, crowd); return; }
    const entre = tr.state === "arrive" ? smooth(T.arrive, T.arrive + 4, tr.phase) : 1;
    // En partant, il se dissout dans sa brume avant d'avoir quitté le quai.
    const sort = tr.state === "depart" ? 1 - smooth(1, FANTOME_AVANT + 0.2, tr.phase) : 1;
    c.save();
    c.globalAlpha = (0.56 + Math.sin(t * 9.1) * 0.03 + Math.sin(t * 2.3) * 0.05) * entre * sort;
    c.filter = "grayscale(0.8) sepia(0.2) hue-rotate(170deg) saturate(1.6) brightness(1.3)";
    drawTrain(c, tr, t, crowd);
    c.restore();
  }
  // Ses bruits : la vapeur à l'arrivée, les portes (sa brume, au ras des roues, est dessinée par brumeSurLaVoie).
  function brumeFantome(t, dt) {
    const tr = train;
    attenteFantome(t, dt, tr);
    if (!tr?.fantome) { fantome.vu = -1; return; }
    const avant = fantome.vu;
    fantome.vu = tr.phase + (tr.state === "depart" ? 1000 : 0);
    if (avant < 0) return;
    const passe = (p) => avant < p && fantome.vu >= p;
    if (passe(T.arrive + 0.5)) sfx("vapeur", 1000, 900, 0.3);
    if (passe(T.stop - 1.5)) sfx("freins", 1000, 960, 0.2);
    if (passe(T.open - 0.6) || passe(T.close)) sfx("portes", 1000, 800, 0.3);
    if (passe(1000.2)) sfx("vapeur", 1000, 900, 0.25);
  }
  // Entre la sonnette et le train : un sifflet au loin, puis la vapeur (la brume qui monte sur la voie : brumeSurLaVoie).
  function attenteFantome(t, dt, tr) {
    if (fantome.departure === null || tr?.fantome || fantome.retour) { fantome.attente = -1; return; }
    const reste = fantome.departure - (PERIOD - T.arrive) - t;
    if (reste <= 0) return;
    const k = clamp(1 - reste / ATTENTE, 0, 1);
    const avant = fantome.attente;
    fantome.attente = k;
    if (avant < 0) return;
    if (avant < 0.3 && k >= 0.3) sfx("sifflet", 40, 700, 0.18);
    if (avant < 0.8 && k >= 0.8) sfx("vapeur", 60, 900, 0.22);
  }
  /* Sa brume, sur son horloge : de la sonnette à son entrée en gare, elle rampe sur les rails depuis le côté d'où il vient et
     s'épaissit (au retour, il arrive avec elle, en deux secondes) ; elle tient tant qu'il est à quai ; quand il repart, elle s'en va
     avec lui. k : de 0 à 1 jusqu'à son entrée ; part : de 0 à 1 après son départ ; u : depuis qu'elle a commencé. null : pas de brume. */
  function voileFantome(t) {
    if (fantome.departure === null) return null;
    const apres = t - fantome.departure;
    const debut = T.arrive - PERIOD - (fantome.retour ? 1 : ATTENTE);
    const k = clamp((apres - debut) / (fantome.retour ? 2.5 : ATTENTE), 0, 1);
    const part = smooth(0.6, FANTOME_AVANT + 1.8, apres);
    if (k <= 0 || part >= 1) return null;
    return { k, part, dir: fantome.dir, u: apres - debut };
  }
  /* La nappe : trois bancs de brume dessinés, du fond au devant (sous le bord du quai, derrière le train : on la voit à travers lui ;
     sur les rails ; sur le sable devant), plus hauts et plus vite devant. Chacun a un dessus en boules fondues, de toutes tailles,
     cerné d'un trait coloré comme les nuages d'ink.js (pas noir) et souligné d'un liseré clair ; il s'éclaircit vers le bas jusqu'à
     se perdre dans le sol. Quelques filets minces traînent devant, plus vite. */
  const NAPPE = [
    { y: 948, bas: 1012, haut: 34, r: 42, pas: 38, bout: 340, v: 12, d: 0, seed: 3, alpha: 0.7, fill: "212, 224, 241", clair: "#f2f6fd" },
    { y: 1000, bas: 1084, haut: 44, r: 54, pas: 48, bout: 400, v: 20, d: 0.12, seed: 11, alpha: 0.64, fill: "222, 231, 245", clair: "#f8fbff" },
    { y: 1066, bas: 1160, haut: 52, r: 64, pas: 58, bout: 460, v: 30, d: 0.24, seed: 23, alpha: 0.58, fill: "230, 237, 248", clair: "#fcfdff" },
  ];
  const FILETS = [0, 1, 2].map((n) => ({ y: 910 + n * 16, long: 300 + rand(n + 40) * 220, ep: 13 + rand(n + 41) * 5, v: 40 + rand(n + 42) * 18, x: rand(n + 43) * 3000 }));
  const ENCRE_BRUME = "rgba(84, 112, 170, .6)";
  // Derrière le train (devant : false), puis devant lui et ses roues (true).
  function brumeSurLaVoie(c, t, devant) {
    const v = voileFantome(t);
    if (!v) return;
    c.save();
    // Au retour, il vient de la droite : sa brume aussi.
    if (v.dir < 0) {
      c.translate(2000, 0);
      c.scale(-1, 1);
    }
    // Elle rampe depuis le côté d'où il vient (le fond d'abord), en montant ; au départ, elle se retire derrière lui en s'affaissant.
    const etendue = (d) => [-500 + 3000 * smooth(d * 0.5, d * 0.5 + 0.75, v.part), -500 + 3000 * clamp((v.k - d) / 0.8, 0, 1)];
    for (const b of devant ? NAPPE.slice(1) : NAPPE.slice(0, 1)) {
      const [queue, tete] = etendue(b.d);
      bancDeBrume(c, b, queue, tete, (0.25 + 0.75 * smooth(b.d + 0.1, b.d + 0.85, v.k)) * (1 - 0.6 * v.part), v.u * b.v, v.u);
    }
    if (devant) filetsDeBrume(c, ...etendue(0.12), smooth(0.45, 1, v.k) * (1 - v.part), v.u);
    c.restore();
  }
  /* Un banc de brume, de x1 à x2 : il s'amincit jusqu'à rien sur ses bouts (bout) et monte avec k (0 : rien, à plat sur le sol) ;
     dx fait glisser ses boules (elles sont attachées à la brume), u les fait respirer. */
  function bancDeBrume(c, b, x1, x2, k, dx, u, encre = ENCRE_BRUME) {
    if (k < 0.01 || x2 - x1 < 40) return;
    const { y, bas, haut, r, pas, bout, seed } = b;
    const monte = (x) => k * smooth(0, bout, x - x1) * smooth(0, bout, x2 - x);
    // Ses boules : de toutes tailles, à des hauteurs diverses (une grosse de temps en temps).
    const j0 = Math.floor((x1 - dx) / pas) - 4;
    const boules = [];
    for (let j = j0; j * pas + dx < x2 + 4 * pas; j += 1) {
      const x = j * pas + dx + (rand(seed + j * 7.3) - 0.5) * pas * 0.3;
      const a = monte(x);
      const grosse = rand(seed + j * 3.1 + 77) > 0.75 ? 1.35 : 1;
      const base = bas - (bas - y) * a;
      boules.push([x, base - haut * (0.05 + 0.3 * rand(seed + j * 1.7 + 33)) * a, r * (0.65 + 0.45 * rand(seed + j)) * grosse * (1 + 0.07 * Math.sin(u * 0.9 + j * 1.9)) * a]);
    }
    const dessus = [];
    let haute = bas;
    const n = Math.ceil((x2 - x1) / 6);
    for (let i = 0; i <= n; i += 1) {
      const x = x1 + ((x2 - x1) * i) / n;
      let yh = bas - (bas - y + haut * 0.1) * monte(x);
      const jb = Math.floor((x - dx) / pas) - j0;
      for (let j = Math.max(0, jb - 3); j <= Math.min(boules.length - 1, jb + 3); j += 1) {
        const [cx, cy, R] = boules[j];
        const d = x - cx;
        if (d > -R && d < R) yh = Math.min(yh, cy - Math.sqrt(R * R - d * d));
      }
      dessus.push([x, yh]);
      haute = Math.min(haute, yh);
    }
    const trait = (dy) => {
      const p = new Path2D();
      dessus.forEach(([px, py], i) => (i ? p.lineTo(px, py + dy) : p.moveTo(px, py + dy)));
      return p;
    };
    const forme = trait(0);
    forme.lineTo(x2, bas);
    forme.lineTo(x1, bas);
    forme.closePath();
    // Pleine en haut, elle se perd vers le bas.
    const g = c.createLinearGradient(0, haute, 0, bas);
    g.addColorStop(0, `rgba(${b.fill}, ${b.alpha * 0.9})`);
    g.addColorStop(0.4, `rgba(${b.fill}, ${b.alpha})`);
    g.addColorStop(1, `rgba(${b.fill}, 0)`);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    c.fillStyle = g;
    c.fill(forme);
    c.save();
    c.clip(forme);
    c.globalAlpha *= 0.65 * smooth(0, 0.3, k);
    c.lineWidth = 6;
    c.strokeStyle = b.clair;
    c.stroke(trait(4));
    c.restore();
    c.globalAlpha *= smooth(0, 0.25, k);
    c.lineWidth = 2.8;
    c.strokeStyle = encre;
    c.stroke(trait(0));
    c.restore();
  }
  // Des filets de brume qui traînent devant elle, plus vite qu'elle : des fuseaux minces, entre x1 et x2.
  function filetsDeBrume(c, x1, x2, k, u) {
    if (k < 0.02) return;
    c.save();
    c.lineJoin = "round";
    c.fillStyle = "#eef3fb";
    c.strokeStyle = ENCRE_BRUME;
    c.lineWidth = 2.4;
    for (const f of FILETS) {
      const x = ((f.x + u * f.v) % 3000) - 500;
      const a = k * smooth(x1, x1 + 300, x) * smooth(x2, x2 - 300, x);
      if (a < 0.02) continue;
      const ep = f.ep * (0.5 + 0.5 * a);
      c.globalAlpha = 0.85 * a;
      c.beginPath();
      c.moveTo(x - f.long / 2, f.y);
      c.quadraticCurveTo(x - f.long * 0.15, f.y - ep * 1.5, x + f.long / 2, f.y - ep * 0.3);
      c.quadraticCurveTo(x + f.long * 0.1, f.y + ep * 0.8, x - f.long / 2, f.y);
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  /* Le trajet du fantôme, morceau par morceau, sur son horloge : le pays pâle derrière la vitre, puis un banc de brume qui tient tant
     qu'Armadillo se fait (BRUME.tient au plus, à la montre), encore le pays, une autre brume s'il le faut… Quand elle est prête, la brume
     se lève, un peu de pays, et le seul tunnel du trajet : ses lanternes passent sans à-coup (la 3D n'a plus rien à faire), puis on
     bascule dans le noir entre deux d'entre elles, sur le vrai tunnel de la 3D. La brume épaisse est le seul moment où l'on permet
     à la 3D de fabriquer : la vitre est toute blanche, rien ne bouge, l'image peut s'y figer sans qu'on le voie. */
  const BRUME = { monte: 0.9, min: 1800, tient: 6500, descend: 0.9 };
  /* Combien elle peut tenir : le temps de travail de la 3D la dernière fois (etapes.js, finirTravail), plus de quoi ne pas déborder d'un
     cheveu (sinon, pour quelques millisecondes, il faudrait toute une seconde brume). La première fois, on ne sait pas : BRUME.tient. */
  function tenueDeLaBrume() {
    let t = 0;
    try { t = Number(localStorage.getItem("armadillo3d-travail")) || 0; } catch {}
    return t > 0 ? clamp(t + 1800, 5000, 9500) : BRUME.tient;
  }
  const PAYS = { premier: 4, entre: 3.4, dernier: 2.6 };
  const LANTERNE = { periode: 1.15, debut: 0.6, vitesse: 1900 };
  function morceauFantome(a) {
    if (trip.retour) return { nom: "dernier", u: a + 0.4, d: Infinity };
    const s = (trip.suite ||= { nom: "pays", t0: 0, d: PAYS.premier, epais: 0, leve: null });
    for (let k = 0; k < 4; k += 1) {
      const u = a - s.t0;
      if (s.nom === "pays" && u >= s.d) {
        if (fantome.pret3d) Object.assign(s, { nom: "dernier", t0: s.t0 + s.d, d: Infinity });
        else Object.assign(s, { nom: "brume", t0: s.t0 + s.d, d: Infinity, epais: 0, leve: null });
        continue;
      }
      if (s.nom === "brume") {
        // Épaisse : on compte à la montre (les moments figés comptent aussi pour qui regarde).
        if (u >= BRUME.monte && !s.epais) { s.epais = performance.now(); s.tient = tenueDeLaBrume(); }
        const tenue = s.epais ? performance.now() - s.epais : 0;
        if (s.leve === null && s.epais && tenue >= BRUME.min && (fantome.pret3d || tenue >= s.tient)) s.leve = a;
        if (s.leve !== null && a >= s.leve + BRUME.descend) {
          Object.assign(s, { nom: "pays", t0: s.leve + BRUME.descend, d: fantome.pret3d ? PAYS.dernier : PAYS.entre });
          continue;
        }
      }
      break;
    }
    return { nom: s.nom, u: a - s.t0, d: s.d, leve: s.leve === null ? null : s.leve - s.t0, epais: s.epais, tient: s.tient || BRUME.tient };
  }
  const VITRE = [170, 120, 860, 400];
  function etatFantome(a) {
    const m = morceauFantome(a);
    const e = { m, brume: 0, noir: 0, lanternes: [], lueur: 0, sombre: false, calme: false, budget: 0, bascule: false, texte: 0 };
    if (m.nom === "brume") {
      e.brume = smooth(0, BRUME.monte, m.u) * (m.leve === null ? 1 : 1 - smooth(m.leve, m.leve + BRUME.descend, m.u));
      e.sombre = e.calme = e.brume > 0.995;
      // Plus de permission un peu avant qu'elle ne se lève : un morceau long ne la figerait pas à moitié levée.
      e.budget = m.tient - 900;
    } else if (m.nom === "dernier") {
      e.noir = smooth(0, 0.35, m.u);
      const [x0, , w] = VITRE;
      let pres = false;
      for (let n = 0; ; n += 1) {
        const tn = LANTERNE.debut + n * LANTERNE.periode;
        if (tn > m.u + 1) break;
        const x = x0 + w + 160 - (m.u - tn) * LANTERNE.vitesse;
        if (x < x0 - 220 || x > x0 + w + 220) continue;
        pres = true;
        e.lanternes.push(x);
        e.lueur = Math.max(e.lueur, 1 - Math.abs(x - (x0 + w / 2)) / 700);
      }
      e.sombre = e.noir > 0.98 && !pres;
      e.calme = e.noir > 0.98 && !pres;
      e.budget = 2200;
      // Deux lanternes passent, puis la bascule dans le noir d'après.
      if (fantome.pret3d && !trip.retour) {
        fantome.texteA ??= a;
        e.texte = smooth(fantome.texteA, fantome.texteA + 0.6, a);
        e.bascule = e.sombre && a > fantome.texteA + 2.5 && a > 8;
      }
    }
    return e;
  }
  /* Par-dessus la scène : l'allure du fantôme (tout pâlit et bleuit), la brume, le noir du tunnel et ses lanternes. Rend l'état du moment.
     Ce qu'on voit par la vitre (la brume, la paroi du tunnel, ses lanternes) passe derrière toi (parLaVitre) : tu restes assis devant,
     la tête entière ; seules la couleur du fantôme, l'ombre du tunnel et la lueur des lanternes te touchent, comme toute la voiture. */
  function effetsFantome(c, a, e, bump = 0) {
    const [x0, y0, w, h] = VITRE;
    c.save();
    // Le camaïeu du train pâle : la couleur s'en va, il reste un bleu froid, plus clair.
    c.globalCompositeOperation = "color";
    c.globalAlpha = 0.82;
    c.fillStyle = "#9fbfe4";
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "screen";
    c.globalAlpha = 1;
    c.fillStyle = "rgba(196, 216, 250, .14)";
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "source-over";
    parLaVitre(c, bump, (g) => {
      // Une brume basse qui traîne au ras du pays, et file avec lui.
      if (e.noir < 1) {
        g.save();
        g.globalAlpha = 1 - e.noir;
        for (const b of BRUME_PAYS) bancDeBrume(g, b, x0 - 600, x0 + w + 600, 1, -a * b.v, a);
        g.restore();
      }
      // Le banc de brume : il entre par la droite (on file vers lui), avale la vitre, la tient blanche un moment, puis s'en va par la
      // gauche. Épais, il la couvre toute, d'un blanc où rien ne bouge.
      if (e.brume > 0) banc(g, e);
      // Le tunnel : plus de pays, la paroi, de la roche et des cadres de bois qui défilent.
      if (e.noir > 0) {
        g.fillStyle = `rgba(20, 14, 12, ${e.noir})`;
        g.fillRect(x0, y0, w, h);
        g.fillStyle = `rgba(48, 32, 22, ${e.noir})`;
        for (let i = 0; i < 6; i += 1) {
          const x = x0 + ((((i * 190 - e.m.u * LANTERNE.vitesse) % 1140) + 1140) % 1140) - 100;
          g.fillRect(x, y0, 26, h);
        }
      }
    });
    // Le tunnel : le noir sur la banquette (et sur toi) ; chaque lanterne passe, dore la vitre et réchauffe un instant la voiture.
    if (e.noir > 0) {
      c.fillStyle = `rgba(4, 3, 9, ${0.92 * e.noir * (1 - 0.45 * e.lueur)})`;
      c.fillRect(0, 0, W, H);
      if (e.lanternes.length) {
        // La lanterne dans la vitre (derrière toi)…
        parLaVitre(c, bump, (g) => {
          g.globalCompositeOperation = "lighter";
          for (const x of e.lanternes) {
            const lueur = g.createRadialGradient(x, y0 + 150, 4, x, y0 + 150, 230);
            lueur.addColorStop(0, `rgba(255, 220, 150, ${0.95 * e.noir})`);
            lueur.addColorStop(0.18, `rgba(255, 170, 90, ${0.5 * e.noir})`);
            lueur.addColorStop(1, "rgba(255, 140, 60, 0)");
            g.fillStyle = lueur;
            g.fillRect(x - 230, y0, 460, h);
            g.fillStyle = `rgba(255, 240, 200, ${e.noir})`;
            g.fillRect(x - 8, y0 + 136, 16, 26);
          }
        }, "lighter");
        // … et sa lumière qui entre dans la voiture.
        c.save();
        c.globalCompositeOperation = "lighter";
        for (const x of e.lanternes) {
          const lum = c.createRadialGradient(x, y0 + 200, 40, x, y0 + 300, 760);
          lum.addColorStop(0, `rgba(255, 170, 90, ${0.16 * e.noir})`);
          lum.addColorStop(1, "rgba(255, 140, 60, 0)");
          c.fillStyle = lum;
          c.fillRect(0, 0, W, H);
        }
        c.restore();
      }
      if (e.texte > 0) {
        c.save();
        c.globalAlpha = e.texte;
        Ink.signText(c, "Prochain arrêt : Armadillo", W / 2, H - 96, { size: 32, color: "#e8dcc2", seed: 9, line: 4 });
        c.restore();
      }
    }
    c.restore();
    if (!e.calme && Math.floor(a / 0.7) !== Math.floor((a - 0.017) / 0.7)) window.WorldSound?.play("clac", { x: W / 2, vol: e.noir > 0.5 ? 0.35 : 0.5 });
    const etait = trip.brumeVue ?? 0;
    trip.brumeVue = e.brume;
    if (etait < 0.6 && e.brume >= 0.6) window.WorldSound?.play("sifflet", { x: W * 0.8, vol: 0.16 });
    if (etait > 0.6 && e.brume <= 0.6 && e.m.leve !== null) window.WorldSound?.play("vapeur", { x: W / 2, vol: 0.22 });
    return e;
  }
  // La brume basse du pays, derrière la vitre (en px de la scène) : deux bancs, le loin plus lent.
  const BRUME_PAYS = [
    { y: 438, bas: 500, haut: 18, r: 26, pas: 24, bout: 200, v: 70, seed: 31, alpha: 0.34, fill: "226, 236, 250", clair: "#f6f9ff" },
    { y: 486, bas: 560, haut: 26, r: 36, pas: 32, bout: 200, v: 150, seed: 37, alpha: 0.4, fill: "232, 240, 251", clair: "#fbfdff" },
  ];
  /* Le banc de brume dans la vitre : un mur blanc au bord en boules (cerné comme la brume de la voie), qui entre par la droite quand
     elle monte (e.brume de 0 à 1, m.leve null) et repart par la gauche quand elle se lève. Plein, il couvre la vitre d'un aplat immobile. */
  function banc(g, e) {
    const [x0, y0, w, h] = VITRE;
    const fond = g.createLinearGradient(0, y0, 0, y0 + h);
    fond.addColorStop(0, "#dfe8f4");
    fond.addColorStop(1, "#c3d2e4");
    g.fillStyle = fond;
    if (e.brume >= 0.97) {
      g.fillRect(x0, y0, w, h);
      return;
    }
    // Où en est son bord (entrant, il vient de la droite ; partant, sa queue file vers la gauche), et de quel côté il bombe.
    const leve = e.m.leve !== null;
    const k = clamp(e.brume / 0.97, 0, 1);
    const bord = leve ? x0 - 160 + (w + 320) * k : x0 + w + 160 - (w + 320) * k;
    const sens = leve ? 1 : -1;
    const boules = [];
    for (let j = -1; j * 46 < h + 60; j += 1) boules.push([y0 + j * 46 + (rand(j + 300) - 0.5) * 20, 34 + rand(j + 310) * 30]);
    const contour = new Path2D();
    const trait = new Path2D();
    const loin = leve ? x0 - 40 : x0 + w + 40;
    contour.moveTo(loin, y0 - 30);
    for (let y = y0 - 30; y <= y0 + h + 30; y += 5) {
      let x = bord;
      for (const [cy, R] of boules) {
        const d = y - cy;
        if (d > -R && d < R) x = sens > 0 ? Math.max(x, bord + Math.sqrt(R * R - d * d)) : Math.min(x, bord - Math.sqrt(R * R - d * d));
      }
      contour.lineTo(x, y);
      if (y === y0 - 30) trait.moveTo(x, y);
      else trait.lineTo(x, y);
    }
    contour.lineTo(loin, y0 + h + 30);
    contour.closePath();
    g.save();
    g.globalAlpha = 0.55 + 0.45 * k;
    g.fill(contour);
    g.lineJoin = "round";
    g.save();
    g.clip(contour);
    g.translate(-sens * 5, 0);
    g.lineWidth = 7;
    g.strokeStyle = "rgba(246, 249, 255, .8)";
    g.stroke(trait);
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = ENCRE_BRUME;
    g.stroke(trait);
    g.restore();
  }
  // Toi, assis dans le fantôme, peint à part à la résolution du calque : ta silhouette découpe ce qu'on voit par la vitre.
  const toi = { canvas: null, x: 0, y: 0, pret: false };
  const TOI = [740, 270, 380, 420];   // la boîte où tu tiens, assis (en px de la scène), chapeau compris
  function toiAPart(c, k, bump, assis) {
    const cv = (toi.canvas ||= document.createElement("canvas"));
    const w = Math.ceil(TOI[2] * k);
    const h = Math.ceil(TOI[3] * k);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    toi.x = Math.round(TOI[0] * k);
    toi.y = Math.round(TOI[1] * k);
    const g = cv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(k, 0, 0, k, -toi.x, -toi.y);
    g.translate(0, bump);
    g.save();
    assis(g);
    g.restore();
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cv, toi.x, toi.y);
    c.restore();
    toi.pret = true;
  }
  /* Ce qu'on voit par la vitre, peint à part : dans le cadre (il reste entier), avec la secousse de la voiture, puis évidé de ta
     silhouette avant d'être posé sur la scène (mode : comment ; "lighter" pour les lanternes). */
  let vitreCanvas = null;
  function parLaVitre(c, bump, draw, mode = "source-over") {
    const k = c.getTransform().a;
    const [x0, y0, w, h] = VITRE;
    const vx = Math.floor(x0 * k);
    const vy = Math.floor((y0 + bump) * k);
    const cv = (vitreCanvas ||= document.createElement("canvas"));
    const vw = Math.ceil(w * k) + 2;
    const vh = Math.ceil(h * k) + 2;
    if (cv.width !== vw || cv.height !== vh) {
      cv.width = vw;
      cv.height = vh;
    }
    const g = cv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, vw, vh);
    g.setTransform(k, 0, 0, k, -vx, -vy);
    g.translate(0, bump);
    g.save();
    rr(g, x0 + 10, y0 + 10, w - 20, h - 20, 20);
    g.clip();
    draw(g);
    g.restore();
    if (toi.pret) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "destination-out";
      g.drawImage(toi.canvas, toi.x - vx, toi.y - vy);
    }
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = mode;
    c.drawImage(cv, vx, vy);
    c.restore();
  }
  // La conduite de la 3D : une permission par moment sombre, tant que ce noir n'a pas trop duré ; prête, la bascule dans le noir.
  function conduireLa3D(e) {
    const cadre = fantome.cadre;
    if (!e || !cadre || fantome.dedans || trip.retour) return;
    const now = performance.now();
    if (!e.sombre) { fantome.ombre = 0; return; }
    if (!fantome.ombre) fantome.ombre = now;
    if (fantome.pret3d && e.bascule) { basculer(); return; }
    if (fantome.charge && now - fantome.ombre < e.budget) {
      fantome.charge = false;
      cadre.contentWindow?.postMessage({ type: "armadillo3d:feu", ms: 280 }, location.origin);
    }
  }
  /* Le cadre de la 3D, invisible : ouvert dès la sonnette, il se télécharge pendant que la brume monte et qu'on monte à bord, mais ne
     fabrique qu'une fois le trajet commencé, quand on le lui permet. En route, si elle se tait trop longtemps, on renonce. */
  function versLa3D(me) {
    ouvrirLa3D();
    attendreLa3D(me, 40000);
  }
  function ouvrirLa3D() {
    if (fantome.cadre) return;
    const cadre = document.createElement("iframe");
    const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    cadre.src = `${local ? "/monde/3d/index.html" : "/monde/3d/"}?depart=train-fantome&depuis=kafmonde`;
    cadre.title = "Armadillo";
    cadre.setAttribute("allow", "fullscreen; autoplay");
    Object.assign(cadre.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", border: "0", zIndex: "2147483000", background: "#040309", opacity: "0", pointerEvents: "none" });
    document.body.append(cadre);
    Object.assign(fantome, { cadre, dedans: false, depuis: performance.now(), charge: false, pret3d: false, texteA: null, ombre: 0 });
  }
  function attendreLa3D(me, ms) {
    clearTimeout(fantome.minuteur);
    fantome.minuteur = setTimeout(() => renoncerFantome(me), ms);
  }
  // La bascule : dans le noir entre deux lanternes, le noir de la 3D (son voile) prend la place du nôtre, d'un coup ; puis elle se lève là-bas.
  function basculer() {
    const cadre = fantome.cadre;
    if (!cadre || fantome.dedans) return;
    fantome.dedans = true;
    clearTimeout(fantome.minuteur);
    cadre.style.opacity = "1";
    cadre.style.pointerEvents = "auto";
    cadre.contentWindow?.postMessage({ type: "armadillo3d:partir" }, location.origin);
    cadre.focus();
    cadre.contentWindow?.focus();
    endTrip(false);
    document.getElementById("mondeStage")?.style.setProperty("visibility", "hidden");
  }
  // De la 3D au quai : un noir à soi, le cadre s'en va, et le prochain tour d'animate fait entrer le fantôme en gare.
  function revenirDeLa3D() {
    if (!fantome.cadre || fantome.demande) return;
    const noir = document.createElement("div");
    Object.assign(noir.style, { position: "fixed", inset: "0", background: "#040309", zIndex: "2147482999", opacity: "1", transition: "opacity .5s", pointerEvents: "none" });
    document.body.append(noir);
    document.getElementById("mondeStage")?.style.removeProperty("visibility");
    fantome.cadre.remove();
    clearTimeout(fantome.minuteur);
    Object.assign(fantome, { cadre: null, dedans: false, noir, demande: true });
    endTrip(false);
    window.focus();
    // Notre tunnel, quelques lanternes, puis il s'ouvre sur le quai.
    const me = lastCrowd.find((q) => q.isMe);
    const layer = tripLayer();
    if (!layer) return;
    placeLayer(layer);
    layer.style.transition = "none";
    layer.style.opacity = "1";
    Object.assign(trip, { started: performance.now(), fantome: true, retour: true, horloge: 0, vu: 0 });
    boucleTrajet(me);
    requestAnimationFrame(() => { layer.style.transition = "opacity .6s"; });
    setTimeout(() => { if (trip.retour) endTrip(true); }, 2900);
  }
  function renoncerFantome(me) {
    if (!fantome.cadre || fantome.dedans) return;
    fantome.cadre.remove();
    Object.assign(fantome, { cadre: null, dedans: false });
    endTrip(true);
    if (me) {
      aboard.delete(me.id);
      me.vanish = 0;
      me.appear = performance.now();
      say("fantome", me.body.x / K, lineAbove(me), "Le tunnel ne menait nulle part, ce soir. Le train fantôme t'a redéposé.", lastT, { dur: 3.4 });
    }
  }
  addEventListener("message", (e) => {
    if (!fantome.cadre || e.source !== fantome.cadre.contentWindow || e.origin !== location.origin) return;
    const type = e.data?.type;
    if (type === "armadillo3d:charge") {
      // Elle attend la permission de fabriquer le morceau suivant : elle vit, on l'attend encore.
      fantome.charge = true;
      if (!fantome.dedans && trip.fantome) attendreLa3D(lastCrowd.find((q) => q.isMe), 30000);
    } else if (type === "armadillo3d:pret") {
      // La brume se lève (ou le pays finit), puis le dernier tunnel (morceauFantome).
      fantome.pret3d = true;
      clearTimeout(fantome.minuteur);
    } else if (type === "armadillo3d:retour") revenirDeLa3D();
  });
  // Le retour : si la voie est libre, le fantôme entre en gare par la droite avec moi à sa vitre ; sinon, il m'a posé sans se montrer.
  function retourFantome(me, t) {
    if (!fantome.demande || !me) return;
    fantome.demande = false;
    const porte = 2;
    if (!train && voieLibre(t)) {
      Object.assign(fantome, { departure: t + PERIOD - T.arrive - 1, dir: -1, retour: true, porte, descend: true, vu: -1 });
      setHeading(-1);
      aboard.set(me.id, { car: Math.floor(porte / 2), side: porte % 2, at: t, x: me.body.x, lane: laneOf(me.body), arriving: true, fantome: true });
      me.vanish = performance.now();
      Object.assign(me.body, { x: P(DOORS[porte]), y: P(FRONT), vx: 0, vy: 0, sit: true });
    } else {
      aboard.delete(me.id);
      me.vanish = 0;
      me.appear = performance.now();
      Object.assign(me.body, { x: P(DOORS[porte]), y: P(FRONT) - 6, vx: 0, vy: 0, sit: false });
    }
    const noir = fantome.noir;
    fantome.noir = null;
    setTimeout(() => { if (noir) noir.style.opacity = "0"; }, 120);
    setTimeout(() => noir?.remove(), 900);
  }
  // Assis à la vitre jusqu'à l'ouverture des portes (ou une touche), puis sur le quai, devant sa porte.
  function descenteFantome(me, t, tr) {
    if (!fantome.descend || !me) return;
    const body = me.body;
    const veut = body.k & (KEY.left | KEY.right | KEY.up | KEY.down | KEY.jump);
    const ouvert = tr?.fantome && tr.state === "quai" && tr.doors > 0.6;
    // (Le fantôme parti sans nous ouvrir, on descend quand même : jamais coincé à sa vitre.)
    if (!aboard.has(me.id) || fantome.departure === null || ouvert || (veut && tr?.fantome && tr.state === "quai")) {
      fantome.descend = false;
      aboard.delete(me.id);
      me.vanish = 0;
      me.appear = performance.now();
      Object.assign(body, { sit: false, vx: 0, vy: 0, x: P(DOORS[fantome.porte]), y: P(FRONT) });
      say("fantome", DOORS[fantome.porte], lineAbove(me), "Le train fantôme repart sans un bruit.", t + 1.5, { dur: 2.8 });
      return;
    }
    Object.assign(body, { x: P(DOORS[fantome.porte]), y: P(FRONT), vx: 0, vy: 0, sit: true });
  }
  // On quitte la gare autrement (une autre carte) : plus de fantôme, plus de cadre.
  function oublierFantome() {
    clearTimeout(fantome.minuteur);
    fantome.cadre?.remove();
    fantome.noir?.remove();
    document.getElementById("mondeStage")?.style.removeProperty("visibility");
    Object.assign(fantome, { departure: null, cadre: null, dedans: false, noir: null, demande: false, descend: false, appui: 0, vu: -1, attente: -1, charge: false, pret3d: false, texteA: null, ombre: 0 });
  }

  // Partir de la gare : le trajet s'efface, ceux qu'on avait fait monter redeviennent visibles.
  function leave() {
    here = false;
    endTrip(true);
    oublierFantome();
    for (const id of aboard.keys()) {
      const person = lastCrowd.find((p) => p.id === id);
      if (person) person.vanish = 0;
    }
    aboard.clear();
    myRide = undefined;
  }

  // ---------- La carte ----------
  // Monter dans le train : une sortie par le bas qui ne s'ouvre que pour moi, quand le trajet est fini. On descend
  // sur le quai de la Gare du Kafmonde.
  const TRAIN_EXIT = { side: "bottom", to: "gare", get spawn() { return Maps.gare?.trainDoor?.(window.KafmondeTrain?.door ?? 2) || { x: 689, y: 536, d: -1 }; }, get y() { return trip.go ? -1e6 : 1e9; } };

  Maps.define({
    id: "armagare",
    trainDoor,
    name: "Gare d'Armadillo",
    art: {
      decor: "/assets/monde/armadillo-gare/gare.webp?v=3",
      devant: "/assets/monde/armadillo-gare/devant.webp?v=1",
      lanterne: "/assets/monde/armadillo-gare/lanterne.webp?v=1",
    },
    // On arrive dans le coin du fond, à droite, en venant du dispensaire.
    spawn: { x: P(1405), y: P(668), d: -1 },
    surfaces,
    climbs,
    // En l'air ou sur le décor : la taille de la profondeur d'où l'on a sauté.
    depth: (y, body) => scaleAt(y === null ? (body.fromLane ?? P(backAt(body.x / K, 9999))) / K : y / K),
    sky: { colors: ["#3d8fe8", "#86c2f6", "#ffd6a6", "#ffeacc"], bottom: P(470) },
    exits: [
      // Le coin du fond : retour à Armadillo, là où était la bâche, sur sa plateforme.
      { side: "top", aisle: true, to: "armadillo", x1: P(1375), x2: P(1440), y: P(632), spawn: { x: 968, y: 511, d: 1 } },
      // Le bout de l'allée, le long de la clôture : le saloon (dès que la carte existe).
      { side: "top", aisle: true, to: "armaville", x1: P(262), x2: P(297), y: P(636), spawn: { x: 40, y: 630, d: 1 } },
      TRAIN_EXIT,
    ],
    paintSky,
    paintBack,
    animateSky,
    animate,
    animateFront,
    hideFront,
    animateLight,
    leave,
  });
})();
