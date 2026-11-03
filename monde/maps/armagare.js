/* La gare d'Armadillo — à droite du dispensaire, au bout de la piste. On y arrive par le bord gauche, dans la terre au
   pied du château d'eau (le bord droit d'Armadillo, où la flèche GARE a remplacé le panneau « bientôt »).
   Le décor est une illustration (assets/monde/armadillo-gare/gare.webp, ciel détouré : le vrai ciel passe derrière) ;
   la corde du château d'eau (une affiche WANTED pendue à son anneau) et la lanterne du poteau en sont découpées pour
   se balancer, l'horloge est repeinte.
   Le quai est en 2,5D, comme à la Gare (physics.js, zone walk auto), de la terre de gauche à celle de droite :
   ← / → le longent, ↑ / ↓ vont vers la façade ou vers le bord, on rapetisse un peu au fond, on passe devant et
   derrière les autres. Les rails sont au train : on ne descend pas du quai. Sauter fait un petit bond, sauf au fond
   (Espace, ou ↑ là où rien ne sert) : un vrai saut, pour grimper.
   Chemins (depuis le fond du quai) :
   - caisses, bancs, chariot à bagages → auvent → enseigne ARMADILLO → toit de la gare → cheminée ; du faîte, un saut
     vers la traverse du poteau télégraphique ;
   - plateforme haute des bagages → bottes de foin → toit du wagon (ou l'échelle du wagon) ;
   - tonneau, clôture, ou l'échelle du château d'eau → passerelle → poutre du pied, bec, toit de la cuve.
   Le train, le même qu'à la Gare (la loco verte KAF EXPRESS et ses trois voitures KAFRAIL), sur l'horaire de la
   ligne (ligne.js, l'heure commune, le même pour tout le monde) : il passe deux fois par tour. À l'aller, il vient
   de Kafville par la gauche : terminus, on descend, il repart vers la droite, vers nulle part. Au retour, il arrive
   de nulle part par la droite et repart vers la gauche, vers la Gare Kafville : c'est celui qu'on prend. À chaque
   passage, le chef de gare annonce, la cloche sonne, il entre, freine, s'arrête la loco au bout du quai, on ouvre
   les portes, des voyageurs descendent, d'autres montent ; le chef siffle, il repart. ↓ au bord du quai devant une porte ouverte : on monte (on se voit à la vitre), et l'on arrive à la
   Gare. Le tableau des départs, cloué au pied du château d'eau, donne l'heure du prochain train.
   Ce qui sert (↑ contre le décor au fond du quai ; ↓ sur les plateformes ; la flèche jaune le dit) : le tableau, les
   lanternes, le guichet, la porte (le télégraphiste répond), la fenêtre du télégraphe, les sacs, les caisses, le
   tonneau, le chariot, le wagon (quelqu'un meugle) ; là-haut la pompe (on boit), le foin, la vanne de la passerelle
   (l'eau tombe du bec), l'horloge (depuis l'auvent), la cheminée, l'enseigne, la traverse du poteau (les fils
   tremblent, les corbeaux partent) ; ↓ au bord du quai sans train : on écoute le rail. Rentrer dans le chef de gare
   ou un voyageur : il parle (chacun a ses phrases, jamais deux fois de suite les mêmes).
   La vie : la fumée du poêle, la poussière et les virevoltants poussés par le vent, les corbeaux sur les fils, un
   chien qui dort sous le quai ; le soir, les lanternes et les fenêtres s'allument, le train a son phare.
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
  // Le fond du quai suit le pied du décor (x, y de l'illustration) : la terre au pied du château d'eau (on y arrive),
  // le banc, la clôture et les caisses, les sacs, le banc du guichet, la porte où l'on s'enfonce un peu, le chariot à
  // bagages, la plateforme haute, puis la terre devant le wagon. Devant : le bord du quai, au-dessus des rails.
  // Les angles sont en biais (moins d'un pour un) : en longeant le fond, on contourne au lieu d'y rester coincé.
  const FRONT = 844;
  const DEEP = 760;
  const BACK_LINE = [
    [0, 826], [118, 826], [150, 812], [282, 812], [306, 792], [428, 792], [450, 772], [1012, 772],
    [1036, 762], [1146, 762], [1160, 768], [1380, 768], [1404, 790], [1862, 790], [1880, 804], [2000, 804],
  ];
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const backAt = (x) => lerpLine(BACK_LINE, x);
  // Un peu plus petit au fond (contre la façade), normal au bord du quai.
  const scaleAt = (y) => 0.88 + 0.14 * clamp((y - DEEP) / (FRONT - DEEP), 0, 1.05);
  const floors = path(BACK_LINE, { solid: true });
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(DEEP), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x) => P(backAt(x / K)),
    scale: (y) => scaleAt(y / K),
    // ↑ au fond sert l'objet devant soi (là où la flèche jaune le montre) : il n'y fait pas sauter. Ailleurs, si.
    upLeap: (x) => !backSpotFor(x / K),
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  const atBack = (body) => body.aisle && laneOf(body) <= P(backAt(body.x / K)) + 1.5;
  const atFront = (body) => body.aisle && laneOf(body) >= P(FRONT) - 1.5;

  // ---------- Le décor où l'on grimpe ----------
  const HAUTE = 738;      // la plateforme des bagages, à droite
  const GROUND = 1010;    // le ballast, entre les rails (au train, aux virevoltants et au cowboy)
  const hauteS = span(1412, 1866, HAUTE, { keep: true });
  const benchTower = span(306, 420, 756, { seat: true });
  const barrelS = span(312, 378, 684);
  const fenceS = span(386, 452, 650);
  const cratesLeft = [span(452, 560, 686, { keep: true }), span(586, 668, 686, { keep: true })];
  const sacksS = span(664, 744, 708, { keep: true });
  const benchFront = span(760, 928, 730, { seat: true });
  const crateS = span(946, 1004, 690, { keep: true });
  const cartS = span(1170, 1332, 680, { seat: true });
  const awningS = span(528, 1412, 515, { keep: true });
  const signS = span(650, 1136, 420, { keep: true });
  const roofS = path([[640, 470], [790, 398], [1240, 228], [1395, 420]]);
  const chimneyS = span(1084, 1190, 178, { keep: true });
  const clockS = span(1166, 1290, 342);
  const crossarmS = span(1326, 1522, 174, { keep: true });
  const lampArmS = span(1384, 1508, 255);
  const poleTopS = span(1398, 1436, 124);
  const hayS = span(1540, 1676, 626, { keep: true });
  const pumpS = span(1686, 1730, 600);
  const wagonS = span(1748, 2000, 440, { keep: true });
  const boardS = span(166, 376, 538, { seat: true });   // le petit toit du tableau des départs
  const beamS = span(96, 336, 490);
  const walkwayS = span(16, 372, 262, { keep: true });
  const tankS = path([[44, 98], [212, 26], [366, 98]]);
  const spoutS = path([[340, 245], [420, 175], [490, 148]]);
  spoutS[1].keep = true;   // le bout du bec : ↓ y touche l'affiche WANTED pendue dessous
  const SEATS = [benchTower, benchFront, cartS, boardS];
  const surfaces = [
    ...floors, hauteS,
    benchTower, barrelS, fenceS, ...cratesLeft, sacksS, benchFront, crateS, cartS,
    awningS, signS, ...roofS, chimneyS, clockS,
    crossarmS, lampArmS, poleTopS,
    hayS, pumpS, wagonS, boardS,
    beamS, walkwayS, ...tankS, ...spoutS,
  ];
  // L'échelle du château d'eau (de la terre à la passerelle) et celle du wagon : on y saute depuis le fond (↑).
  const LADDERS = [
    { x1: P(30), x2: P(96), y1: P(88), y2: P(826) - 1 },
    { x1: P(1880), x2: P(1936), y1: P(440), y2: P(804) - 1 },
  ];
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
  const RAIL = 996;              // le rail de devant, ici (où roulent les roues)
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
        c.drawImage(riding(i, train.departure) ? sp.cars[i] : sp.empty[i], left - 4, TOP + shake, CAR + 8, 300);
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
      driver(c, head, train);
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

  // ---------- Les morceaux qui bougent (découpés dans l'image au premier dessin) ----------
  // [x, y, w, h] en px de l'illustration ; pivot : là où ça pend.
  const ROPE = { box: [462, 174, 44, 148], pivot: [484, 172] };
  const LANTERN = { box: [1456, 266, 66, 98], pivot: [1488, 262] };
  let cut = null;
  function cutPieces(image) {
    const s = (image.naturalWidth || image.width) / 2000;
    const piece = ({ box: [x, y, w, h] }) => sprite(w, h, (c) => c.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, w, h));
    return { rope: piece(ROPE), lantern: piece(LANTERN) };
  }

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
      "L'horaire est au tableau. Sous le château d'eau. Lis.",
    ],
  });
  // Les profondeurs du quai où se tiennent les gens (y de l'illustration) : au bord, à mi-quai.
  const EDGE = 840;
  const MID = 816;
  // Les voyageurs : un trajet de points [τ, x, y, réglages] autour du départ (τ = phase du tour, en secondes),
  // seulement certains tours (when). pop : descend du train ; board : monte (il disparaît) ; say : ce qu'il dit
  // en arrivant au point. Sur le quai, y est une profondeur (EDGE, MID…) ; sur la plateforme haute, son plancher.
  const TRAVELERS = [
    npc("prospectrice", "La prospectrice", { c: 6, e: 1, h: 4, p: persoOf(3) }, {
      when: (n) => n % 2 === 0,
      keys: [[162.2, DOORS[1], EDGE, { pop: true }], [163, DOORS[1] + 20, EDGE - 4], [169, 1300, MID, { say: "De l'or ? Non. Du sable. Encore." }], [175, 1560, 796], [179.5, 1610, HAUTE + 2]],
      talk: ["J'ai trouvé une pépite. C'était une dent.", "Le désert, ça creuse.", "Mon pic a plus de vécu que toi.", "On m'a promis un filon. On m'a menti.", "Tu sens ? Ça sent la fortune. Ou le crottin.", "Je repars demain. Comme hier."],
    }),
    npc("joueur", "Le joueur de cartes", { c: 10, e: 2, h: 11, p: persoOf(4) }, {
      when: (n) => n % 2 === 1,
      keys: [[162.6, DOORS[2], EDGE, { pop: true }], [163.4, DOORS[2] - 16, EDGE - 4], [168, 840, MID - 6, { say: "Quelqu'un pour une partie ? Non ?" }], [179.5, 840, MID - 6]],
      talk: ["Un as dans la manche. Deux, en fait.", "Je ne triche pas. Je devine fort.", "Tu as une tête à perdre au poker.", "Le shérif ne joue plus avec moi. Bizarre.", "Mise ta montre. Je plaisante. Ou pas.", "La chance, ça se travaille."],
    }),
    npc("dame", "La dame au carpetbag", { c: 1, e: 1, h: 9, p: persoOf(2) }, {
      when: () => true,
      keys: [[84, -40, 832], [92, 230, 824, { say: "Il est en retard, ce train ?" }], [96, 230, 824], [106, 560, 806], [158, 560, 806], [163, DOORS[0], EDGE, { say: "Enfin. La civilisation." }], [164.5, DOORS[0], EDGE, { board: true }]],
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
  const CHIEF_KEYS = [[0, 1110, 790], [12, 1110, 790], [20, 960, 800], [60, 960, 800], [70, 1110, 790], [130, 1110, 790], [136, 900, 806], [148, 900, 806], [154, 720, 834], [172, 720, 834], [177, 980, 806], [180, 980, 806]];

  // id → { x, y (px de carte), d, s (la taille, selon la profondeur) }
  const where = new Map();
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  // La taille d'un personnage à une profondeur (y de l'illustration) : celle du quai, ou 1 hors du quai.
  const sizeAt = (y) => (y >= DEEP && y <= FRONT + 4 ? scaleAt(y) : y > FRONT ? 1.04 : 0.9);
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
  // Au fond du quai, ↑ contre le décor (là où il y a quelque chose : sinon ↑ y fait sauter).
  const BACK_SPOTS = [
    { id: "tableau", x1: 150, x2: 306 },
    { id: "tonneau", x1: 300, x2: 386 },
    { id: "caisses", x1: 452, x2: 600 },
    { id: "lanterne1", x1: 600, x2: 676 },
    { id: "sacs", x1: 676, x2: 756 },
    { id: "guichet", x1: 756, x2: 900 },
    { id: "lanterne2", x1: 920, x2: 1000 },
    { id: "porte", x1: 1040, x2: 1152 },
    { id: "fenetre", x1: 1180, x2: 1290 },
    { id: "chariot", x1: 1290, x2: 1380 },
    { id: "wagon", x1: 1890, x2: 2000 },
  ];
  const backSpotFor = (x) => BACK_SPOTS.find((s) => x >= s.x1 && x < s.x2) || null;
  const backSpotAt = (body) => (atBack(body) && !body.hop ? backSpotFor(body.x / K) : null);
  // Sur les plateformes et les toits, ↓ (debout dessus).
  const SPOTS = [
    { id: "foin", on: hauteS, x1: 1530, x2: 1680 },
    { id: "pompe", on: hauteS, x1: 1680, x2: 1750 },
    { id: "wagon", on: hauteS, x1: 1750, x2: 1866 },
    { id: "vanne", on: walkwayS, x1: 290, x2: 372 },
    { id: "horloge", on: awningS, x1: 1160, x2: 1290 },
    { id: "enseigne", on: signS, x1: 650, x2: 1136 },
    { id: "cheminee", on: chimneyS, x1: 1084, x2: 1190 },
    { id: "fils", on: crossarmS, x1: 1326, x2: 1522 },
    { id: "trappe", on: wagonS, x1: 1748, x2: 2000 },
    { id: "foinHaut", on: hayS, x1: 1540, x2: 1676 },
    { id: "caisseHaut", on: crateS, x1: 946, x2: 1004 },
    { id: "cuve", on: walkwayS, x1: 140, x2: 290 },
    { id: "wanted", on: spoutS[1], x1: 420, x2: 490 },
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
    lanterne: ["Clink. Elle se balance.", "Chaude. Très chaude.", "Un papillon de nuit attend son tour.", "Le verre est fêlé. La flamme s'en fiche."],
    sacs: ["Du grain. Ou de l'or. Plutôt du grain.", "Le sac éternue de la farine.", "« A. ROSS ». Il ne viendra pas les chercher.", "Ça bouge dedans. Non. Si."],
    guichet: ["Un billet pour Kafville ? C'est gratuit. Le Far West est généreux aujourd'hui.", "Le guichet est fermé. Les barreaux, c'est pour les bandits.", "« Revenez dans cinq minutes. » Depuis 1887.", "Un billet ? Montez, c'est tout."],
    porte: ["Toc toc. « C'EST FERMÉ. » — le télégraphiste", "Toc toc. « Si c'est encore le chien, non. »", "Toc toc. « Le télégraphe est occupé. Par moi. »", "Toc toc. Silence. Puis : « …non. »"],
    porteNuit: ["Toc toc. Rien. Un ronflement derrière la porte.", "Toc toc. « Mmh… demain. »", "Toc toc. Le télégraphiste dort. Le chien aussi."],
    fenetreNuit: ["Le télégraphiste dort, la joue sur sa machine.", "La lampe est basse. Il ronfle en morse.", "Personne au télégraphe. Les messages attendront."],
    fenetre: ["Le télégraphiste tape. Ti-ti-taa.", "Il lit un message. Il rit tout seul.", "« Pas de nouvelles. Bonnes nouvelles. »", "Il te fait signe de partir. Gentiment."],
    caisses: ["« DYNAMITE ». Ah. On marche doucement.", "Des boîtes de haricots. Le menu du soir.", "Ça cliquette. Des fers à cheval.", "« FRAGILE ». Écrit à la hache."],
    tonneau: ["Bonk. Vide.", "Bonk. Plein. De quoi ?", "Ça sent le whisky. Ou le pétrole.", "Une araignée en sort. Elle n'est pas contente."],
    chariot: ["Les valises de quelqu'un. Elles attendent depuis des années.", "Une roue grince. Elle chante, presque.", "Une malle marquée « NE PAS OUVRIR ». Noté.", "Le chariot avance de trois centimètres. Bravo."],
    foin: ["Atchoum.", "Du foin. Une aiguille quelque part, sans doute.", "Ça pique.", "Un chat dort dedans. Il ne te salue pas."],
    wagon: ["« Meuuuh. »", "Le wagon meugle. Ce n'est pas normal.", "Quelqu'un tape de l'intérieur. Ou quelque chose.", "Ça sent l'étable. Et le mystère."],
    bord: ["Le vide, en bas. Et des rails.", "Les rails, c'est pour le train.", "On attend derrière le bord. Comme tout le monde."],
    rail: ["Tu tends l'oreille vers le rail. Rien. Le silence du désert.", "Rien sur la voie. Juste un lézard qui passe.", "Le rail brille. Personne ne vient."],
    railSoon: ["Le rail vibre. Le train arrive.", "Ça gronde, au loin. Il vient.", "Tutut, dit le rail. Recule."],
    horloge: ["Il est {heure}. Comme partout.", "L'horloge fait tic. Puis tac. Fiable.", "Prochain train : {depart}."],
    enseigne: ["ARMADILLO. Gravé au couteau.", "Un O a failli tomber. Il tient.", "Assis sur le nom de la ville. Ça se fait pas."],
    cheminee: ["De la fumée te monte au nez. Le poêle est allumé.", "Il fait chaud là-dedans. Toujours.", "On voit tout d'ici. Personne ne regarde en haut."],
    fils: ["Les fils tremblent. Un message passe.", "Les corbeaux s'envolent. Ils râlent.", "Bzz. Le télégraphe a senti quelque chose."],
    trappe: ["La trappe du wagon. Fermée. Ça meugle dessous.", "Le toit est brûlant.", "Vue sur le désert. Il continue."],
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
  // La pompe : ↓ fait couler l'eau (tout le monde la voit) ; on y boit 20 % de soif, une fois toutes les 30 min.
  const PUMP = { x: 1687, top: 658, floor: 728, flow: 3 };
  const PUMP_STORE = "monde-armagare-pompe";
  const PUMP_EVERY = 30 * 60 * 1000;
  function pumpDrink() {
    const needs = window.WorldNeeds?.state;
    if (!needs?.ready) return "La pompe grince. Un filet d'eau.";
    if (needs.thirst >= 99) return "De l'eau fraîche. Tu n'as pas soif.";
    let last = 0;
    try { last = Number(localStorage.getItem(PUMP_STORE)) || 0; } catch {}
    const left = PUMP_EVERY - (Date.now() - last);
    if (left > 0) return `Tu as déjà bu. Reviens dans ${Math.ceil(left / 60000)} min.`;
    try { localStorage.setItem(PUMP_STORE, String(Date.now())); } catch {}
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
        sfx("clac", 270, 600, 0.4);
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
      case "sacs": kick("sacs", t); puff(704, 720, 3, t, { size: 0.6, color: "250, 245, 230", vy: -40 }); sfx("thunk", x, 720, 0.4); tell("sacs"); break;
      case "guichet": sfx("ticket", x, 640, 0.7); tell("guichet"); break;
      // La nuit, le télégraphiste dort : il ne répond plus, il ne tape plus.
      case "porte": sfx("toctoc", x, 680, 0.8); say(key, x, y, nextLine(person, asleep("telegraphiste", t) ? "porteNuit" : "porte"), t + 0.6, { dur: 3 }); break;
      case "fenetre":
        if (asleep("telegraphiste", t)) { tell("fenetreNuit"); break; }
        kick("morse", t);
        tell("fenetre");
        break;
      case "caisses": kick("caisses", t); sfx("thunk", x, 700, 0.5); tell("caisses"); break;
      case "tonneau": kick("tonneau", t); sfx("thunk", x, 700, 0.6); tell("tonneau"); break;
      case "chariot": kick("chariot", t); sfx("squeak", x, 700, 0.6); tell("chariot"); break;
      case "foin": case "foinHaut": kick("foin", t); puff(1608, 640, 4, t, { size: 0.5, color: "240, 210, 110", vy: -30 }); sfx("gasp", x, 640, 0.4); tell("foin"); break;
      case "wagon": case "trappe": kick("wagon", t); sfx("toctoc", 1880, 600, 0.6); say(`meuh-${person.id}`, 1890, 520, "Meuuuh.", t + 0.7, { dur: 1.8 }); tell(spot.id === "wagon" ? "wagon" : "trappe"); break;
      case "pompe":
        kick("pompe", t);
        sfx("grince", 1710, 640, 0.6);
        sfx("pour", PUMP.x, PUMP.floor, 0.6);
        say(key, x, y, person.isMe ? pumpDrink() : "La pompe grince. De l'eau coule.", t + 0.8, { dur: 2.6 });
        break;
      case "vanne":
        kick("vanne", t);
        sfx("grince", 340, 260, 0.6);
        sfx("pour", 490, 400, 0.8);
        say(key, x, y, "La vanne grince. L'eau tombe du bec.", t, { dur: 2.4 });
        break;
      case "horloge":
        say(key, x, y, nextLine(person, "horloge").replace("{heure}", hhmm(t)).replace("{depart}", hhmm(nextDeparture(t, -1))), t, { dur: 2.6 });
        sfx("clac", 1222, 400, 0.4);
        break;
      case "enseigne": sfx("thunk", x, 420, 0.4); tell("enseigne"); break;
      case "cheminee": puff(1137, 170, 4, t, { size: 0.8, color: "120, 110, 110" }); tell("cheminee"); break;
      case "fils": kick("fils", t); scareCrows(t); sfx("buzzer", x, 180, 0.3); tell("fils"); break;
      case "caisseHaut": sfx("creak", x, 690, 0.5); tell("caisseHaut"); break;
      case "cuve": sfx("thunk", x, 200, 0.6); tell("cuve"); break;
      case "wanted": kick("wanted", t); sfx("creak", 481, 320, 0.5); tell("wanted"); break;
      default:
    }
  }

  // ---------- Les corbeaux et le chien ----------
  // Sur les fils, à droite du poteau : posés, ou en vol quand on les dérange (ils reviennent).
  const CROWS = [{ x: 1640, y: 222 }, { x: 1730, y: 232 }, { x: 1820, y: 246 }];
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
    const x = 1020;
    const y = 952;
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
  function lanternAngle(t) {
    let a = Math.sin(t * 1.1 + 1) * 0.06 * windAt(t);
    if (since("fils", t) < 3) a += Math.sin(since("fils", t) * 8) * 0.18 * (1 - since("fils", t) / 3);
    return a;
  }
  // hung : ce qui pend au bout (dessiné en px de l'illustration, dans le même balancement).
  function swing(c, img, { box: [x, y, w, h], pivot: [px, py] }, angle, hung) {
    c.save();
    c.translate(px, py);
    c.rotate(angle);
    c.drawImage(img, x - px, y - py, w, h);
    if (hung) {
      c.translate(-px, -py);
      hung(c);
    }
    c.restore();
  }

  // L'affiche WANTED, pendue par deux cordelettes à l'anneau de la corde : elle se balance avec elle.
  // L'affiche est celle du poteau d'Armadillo (armadillo.js).
  const WANTED = { x: 421, y: 338, w: 120, h: 160, ring: [481, 315] };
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
  // L'eau de la pompe : du bec, à gauche, jusqu'aux planches de la plateforme.
  function pumpWater(c, t, dt) {
    const age = since("pompe", t);
    if (age >= PUMP.flow) return;
    const { x, top, floor } = PUMP;
    const k = smooth(0, 0.25, age) * (1 - smooth(PUMP.flow - 0.5, PUMP.flow, age));
    const wave = (y) => x + Math.sin(t * 14 + y * 0.08) * 1.5;
    c.save();
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, top);
    for (let y = top; y < floor; y += 12) c.lineTo(wave(y), y);
    c.lineTo(x, floor);
    c.globalAlpha = k;
    c.strokeStyle = "rgba(130, 200, 255, .9)";
    c.lineWidth = 8 * k + Math.sin(t * 20);
    c.stroke();
    c.strokeStyle = "rgba(255, 255, 255, .65)";
    c.lineWidth = 2.5;
    c.stroke();
    c.restore();
    if (Math.random() < dt * 24 * k) splashes.push({ x, y: floor, vx: (Math.random() - 0.5) * 170, vy: -90 - Math.random() * 90, life: 0.4 });
  }
  let lastDrop = 0;
  // L'eau tombe sur la planche de l'affiche, sous le bec, et en ruisselle jusqu'aux caisses.
  const CRATE_TOP = 684;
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
    const end = [490, 156];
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
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) sfx("pour", 490, 600, 0.5);
    } else if (t - lastDrop > 2.6 + rand(Math.floor(t)) * 3) {
      lastDrop = t;
      drops.push({ x: end[0] + 4, y: end[1] + 4, vx: 0, vy: 0, floor: boardAt(end[0] + 4, ropeAngle(t, train))?.[0] ?? CRATE_TOP });
    }
  }

  // ---------- L'horloge ----------
  // Le cadran repeint une fois (les aiguilles de l'image en sont effacées), les aiguilles à chaque image.
  const CLOCK = { x: 1224, y: 410, r: 54 };
  function clockFace(c) {
    c.save();
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, CLOCK.r, 0, TAU);
    c.fillStyle = "#f3e7cc";
    c.fill();
    c.fillStyle = "#2a1712";
    for (let i = 0; i < 12; i += 1) {
      const a = (i * TAU) / 12;
      const big = i % 3 === 0;
      c.save();
      c.translate(CLOCK.x + Math.sin(a) * 43, CLOCK.y - Math.cos(a) * 43);
      c.rotate(a);
      rr(c, big ? -3 : -1.8, big ? -7 : -4, big ? 6 : 3.6, big ? 13 : 8, 1.5);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  function clockHands(c, t) {
    const { h, m, sec } = paris(t);
    const hand = (angle, length, width, color) => {
      c.save();
      c.translate(CLOCK.x, CLOCK.y);
      c.rotate(angle);
      rr(c, -width / 2, -length, width, length + 7, width / 2);
      c.fillStyle = color;
      c.fill();
      c.restore();
    };
    hand(((h % 12) + m / 60) * (TAU / 12), 25, 7, "#2a1712");
    hand((m + sec / 60) * (TAU / 60), 37, 5, "#2a1712");
    hand((sec + Math.min(1, (t % 1) * 6)) * (TAU / 60), 40, 1.8, "#c23a2a");
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, 5, 0, TAU);
    c.fillStyle = "#2a1712";
    c.fill();
  }

  // ---------- Le tableau des départs ----------
  // Une ardoise sous un petit toit de bardeaux, clouée au pied du château d'eau : la destination et l'heure du
  // prochain train, où il en est, et dans combien de temps. Quand une ligne change, le chef l'efface et la réécrit à
  // la craie, lettre après lettre.
  const BOARD = { x: 174, y: 540, w: 194, h: 142 };
  const SLATE = { x: 186, y: 578, w: 170, h: 92 };
  const board = { canvas: null, rows: [], key: "" };
  function boardRows(t, train) {
    const next = nextDeparture(t, -1);
    let time = hhmm(next);
    let status = "À L'HEURE";
    // Le train de l'aller vient de Kafville : terminus, il ne prend personne.
    if (train && train.to !== "gare") {
      status = train.state === "arrive" ? "ARRIVÉE DE KAFVILLE" : train.state === "quai" ? "TERMINUS" : "PARTI";
    } else if (train?.state === "quai") {
      time = hhmm(train.departure);
      status = train.phase < T.close ? "À QUAI · EN VOITURE" : "DÉPART";
    } else if (train?.state === "arrive") {
      time = hhmm(train.departure);
      status = "ENTRE EN GARE";
    } else if (train?.state === "depart") status = "PARTI";
    else if (next - t < PERIOD - T.announce) status = "EN APPROCHE";
    const left = (train?.to === "gare" && (train.state === "quai" || train.state === "arrive") ? train.departure : next) - t;
    const soon = train?.state === "depart" && train.to === "gare" ? "PROCHAIN : " + hhmm(next) : left < 60 ? `DANS ${Math.max(1, Math.ceil(left))} S` : `DANS ${Math.floor(left / 60)} MIN ${String(Math.floor(left % 60)).padStart(2, "0")}`;
    return [{ left: (Maps.gare?.name || "Gare Kafville").toUpperCase(), right: time }, { mid: status }, { mid: soon, still: true }];
  }
  const CHALK = { "ARRIVÉE DE KAFVILLE": "#ffe27a", "TERMINUS": "#ff9a8a", "À QUAI · EN VOITURE": "#9dffb8", "ENTRE EN GARE": "#ffe27a", "EN APPROCHE": "#ffe27a", "DÉPART": "#ff9a8a", "PARTI": "#ffb4c8" };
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
        const y = [19, 50, 75][i];
        // Effacée, puis réécrite : une traînée d'éponge qui sèche, et les lettres qui arrivent une à une.
        if (age < 1.6) {
          g.fillStyle = `rgba(200, 210, 200, ${0.22 * (1 - age / 1.6)})`;
          rr(g, 4, y - 11, SLATE.w - 8, 22, 9);
          g.fill();
        }
        const shown = (text) => (age >= 1.6 ? text : text.slice(0, Math.max(0, Math.floor((age - 0.35) * 22))));
        g.shadowColor = "rgba(255, 255, 255, .35)";
        g.shadowBlur = 1.5;
        if (row.mid !== undefined) {
          g.font = `700 ${i === 1 ? 13 : 11.5}px ${Maps.SIGN}`;
          g.textAlign = "center";
          g.fillStyle = i === 1 ? CHALK[row.mid] || "#f2f0e6" : "rgba(242, 240, 230, .75)";
          g.fillText(shown(row.mid), SLATE.w / 2, y);
        } else {
          g.font = `700 16px ${Maps.SIGN}`;
          g.textAlign = "left";
          g.fillStyle = "#f2f0e6";
          g.fillText(shown(row.left), 9, y);
          g.textAlign = "right";
          g.fillStyle = "#ffe27a";
          g.fillText(shown(row.right), SLATE.w - 9, y);
        }
        g.shadowBlur = 0;
      });
      // Le trait de craie sous la première ligne.
      g.strokeStyle = "rgba(242, 240, 230, .35)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(9, 34);
      g.lineTo(SLATE.w - 9, 34.6);
      g.stroke();
    }
    const knock = since("tableau", t) < 0.5 ? Math.sin(since("tableau", t) * 40) * 1.5 * (1 - since("tableau", t) / 0.5) : 0;
    c.save();
    c.translate(BOARD.x + BOARD.w / 2, BOARD.y);
    c.rotate(knock * 0.01 + Math.sin(t * 0.9) * 0.004 * windAt(t));
    c.translate(-(BOARD.x + BOARD.w / 2), -BOARD.y);
    // Les deux pattes de fer qui le tiennent au pied du château d'eau.
    for (const x of [246, 296]) {
      rr(c, x - 5, BOARD.y + 18, 10, BOARD.h - 30, 3);
      inked(c, "#4a4a52", 2);
    }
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
    inked(c, "#27342e", 2.6);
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
  function paintBack(ctx) {
    const image = art().decor;
    if (!image) {
      // Sans l'image : de la terre et le quai, pour qu'on puisse quand même marcher.
      ctx.fillStyle = "#e9a24e";
      ctx.fillRect(0, P(760), W, H - P(760));
      return;
    }
    if (!cut) cut = cutPieces(image);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    onImage(ctx, (c) => {
      // La corde et la lanterne du poteau partent du décor (le ciel passe derrière) : elles se balancent à part.
      for (const { box: [x, y, w, h] } of [ROPE, LANTERN]) c.clearRect(x, y, w, h);
      clockFace(c);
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
    if (!train || train.state !== "quai" || train.doors < 0.9 || !atFront(body)) return -1;
    const x = body.x / K;
    return DOORS.findIndex((d) => Math.abs(d - x) < (DOOR_W / 2) * G - 4);
  }
  function edge(person, t, train, fresh) {
    const door = doorFacing(person.body, train);
    if (door >= 0) {
      if (train.to !== "gare") {
        if (fresh && once(person, "terminus", t, 4)) say(`edge-${person.id}`, person.body.x / K, lineAbove(person), `Terminus. Pour Kafville : ${hhmm(nextDeparture(t, -1))}.`, t, { dur: 2.6 });
        return;
      }
      if (aboard.has(person.id)) return;
      aboard.set(person.id, { car: Math.floor(door / 2), side: door % 2, at: t, x: person.body.x, lane: laneOf(person.body), departure: train.departure });
      person.vanish = performance.now();
      sfx("portes", DOORS[door], 800, 0.4);
      if (person.isMe) {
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
  const trip = { departure: null, go: false, layer: null, raf: 0, started: 0 };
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
    Object.assign(trip, { layer: null, departure: null, go: false, started: 0 });
    if (!layer) return;
    if (!fade) { layer.remove(); return; }
    layer.style.opacity = "0";
    setTimeout(() => layer.remove(), 700);
  }
  function tripTick(t, me) {
    if (!trip.departure) return;
    const age = t - trip.departure - TRIP.before;
    if (age < 0) return;
    if (!trip.started) {
      trip.started = performance.now();
      const layer = tripLayer();
      if (!layer) return;
      placeLayer(layer);
      requestAnimationFrame(() => { layer.style.opacity = "1"; });
      window.WorldSound?.play("vapeur", { x: W / 2, vol: 0.5 });
      const loop = () => {
        if (!trip.layer) return;
        drawTrip(trip.layer, (performance.now() - trip.started) / 1000, me);
        trip.raf = requestAnimationFrame(loop);
      };
      loop();
    }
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
    const bump = Math.sin(age * 9) * 1.5 + (age % 0.7 < 0.06 ? 2 : 0);
    const day = clamp(window.WorldSky?.state?.().light ?? 1, 0, 1);
    const p = clamp(age / TRIP.length, 0, 1);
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
    // La fumée de la loco qui passe devant la vitre.
    c.fillStyle = "rgba(255, 255, 255, .35)";
    for (let i = 0; i < 5; i += 1) {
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
    if (drawArt && me) {
      const ghost = { ...me, body: { ...me.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d: -1 }, anim: { ...me.anim, turn: -1 }, vanish: 0, appear: 0 };
      c.save();
      c.translate(930, 594);
      c.scale(2.6, 2.6);
      drawArt.drawCharacter(c, ghost, 0, 0, performance.now());
      c.restore();
    }
    c.restore();
    Ink.signText(c, `DIRECTION : ${(Maps.gare?.name || "Gare Kafville").toUpperCase()}`, W / 2, 62, { size: 40, color: "#ffd23e", seed: 5, line: 6 });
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
    // La loco fume : un panache régulier, plus fort quand elle tire.
    if (train) {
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
    if (Math.floor(phase / 1.4) !== Math.floor(prev / 1.4)) puff(1137, 168, 1, t, { size: 1.1, vy: -40, color: "200, 194, 194", life: 4 });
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
    train = passenger(t);
    updateNpcs(t, dt);
    timeline(t, crowd, train);
    watch(crowd, {
      sit: (person, ground) => {
        const x = person.body.x / K;
        const lines = ground === cartS ? ["Assis sur les bagages des autres.", "Le chariot roule. Un peu."] : ground === benchTower ? ["Le banc du château d'eau. Il goutte dessus."] : ground === boardS ? ["Assis sur l'horaire. Il est toujours juste."] : ["Un banc. Pour attendre. C'est le principe.", "On voit les rails d'ici. Rien ne vient."];
        say(`sit-${person.id}`, x, lineAbove(person), lines[hash(person.id + Math.floor(t)) % lines.length], t, { dur: 2.2 });
        if (ground === cartS) { kick("chariot", t); sfx("squeak", x, 680, 0.5); }
      },
      land: (person, ground) => {
        const x = person.body.x / K;
        if (ground === crateS || cratesLeft.includes(ground)) { kick(ground === crateS ? "caisseHaut" : "caisses", t); sfx("thunk", x, 690, 0.4); } else if (ground === wagonS) sfx("thunk", x, 440, 0.6);
        else if (ground === crossarmS || ground === lampArmS) kick("fils", t);
        else if (ground === awningS && once(person, "awning", t, 3)) sfx("creak", x, 515, 0.4);
        else if (ground === hayS) puff(x, 620, 2, t, { size: 0.5, color: "240, 210, 110", vy: -30 });
        else if (ground === boardS) { kick("tableau", t); sfx("thunk", x, 550, 0.4); }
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
      const down = Boolean(body.k & KEY.down);
      const held = downHeld.get(person.id);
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
    updateArrivals(crowd, t, train);
    if (me && aboard.has(me.id) && train && !trip.departure && (train.state === "depart" || train.phase >= T.shut)) trip.departure = train.departure;
    const boarded = me && aboard.get(me.id);
    if (boarded?.departure && !trip.departure && t >= boarded.departure) trip.departure = boarded.departure;
    tripTick(t, me);

    const now = performance.now();
    onImage(ctx, (c) => {
      clockHands(c, t);
      drawBoard(c, t, train);
      if (cut) {
        swing(c, cut.rope, ROPE, ropeAngle(t, train), drawWanted);
        swing(c, cut.lantern, LANTERN, lanternAngle(t));
      }
      // Les lanternes du quai (↑) : un éclat qui tremble.
      for (const [key, x, y] of [["lanterne1", 642, 600], ["lanterne2", 955, 600]]) {
        const s = since(key, t);
        if (s > 2) continue;
        c.save();
        c.globalCompositeOperation = "screen";
        c.globalAlpha = 0.5 * (1 - s / 2) * (0.7 + 0.3 * Math.sin(s * 30));
        c.fillStyle = "#ffd77a";
        c.beginPath();
        c.arc(x, y, 34, 0, TAU);
        c.fill();
        c.restore();
      }
      // Le télégraphe : des points et des traits qui s'allument dans la fenêtre bleue (pas la nuit : il dort).
      const morse = since("morse", t) < 3 || (Math.sin(t * 0.21) > 0.93 && !asleep("telegraphiste", t));
      if (morse && Math.sin(t * 13) * Math.sin(t * 3.1) > 0.2) {
        c.fillStyle = "rgba(255, 230, 140, .55)";
        c.fillRect(1214, 600, 52, 30);
      }
      drawDog(c, t, train);
      drawCrows(c, t);
    });
    for (const n of walkers()) if (!inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
  }

  // Devant les personnages : les PNJ plus près du bord, l'eau, le train, la fumée, les virevoltants, la poussière,
  // les bulles, les flèches.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const now = performance.now();
    for (const n of walkers()) if (inFront(where.get(n.id), crowd)) drawNpc(ctx, n, now);
    onImage(ctx, (c) => {
      water(c, t, train, dt);
      pumpWater(c, t, dt);
      drawDrops(c, dt);
      if (train) drawTrain(c, train, t, crowd);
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
    if (!train) return;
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
    if (doorFacing(b, train) >= 0) A.chip(ctx, b.x, y, 1);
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
      // Les lanternes (celle du poteau suit son balancement), les fenêtres, la porte, le tableau.
      const la = lanternAngle(t);
      const lx = LANTERN.pivot[0] - Math.sin(la) * 60;
      const ly = LANTERN.pivot[1] + Math.cos(la) * 60;
      glow(c, lx, ly, 120, 0.75 * on * flick(0));
      glow(c, 642, 600, 120, 0.75 * on * flick(1));
      glow(c, 955, 600, 120, 0.75 * on * flick(2));
      glow(c, 820, 630, 80, 0.45 * on, "255, 170, 80");
      glow(c, 1240, 615, 80, 0.5 * on, "255, 200, 120");
      glow(c, 1108, 660, 70, 0.3 * on, "255, 170, 80");
      glow(c, CLOCK.x, CLOCK.y, 70, 0.3 * on, "255, 230, 170");
      glow(c, SLATE.x + SLATE.w / 2, SLATE.y + SLATE.h / 2, 110, 0.18 * on, "255, 220, 160");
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

  // Partir de la gare : le trajet s'efface, ceux qu'on avait fait monter redeviennent visibles.
  function leave() {
    here = false;
    endTrip(true);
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
    art: { decor: "/assets/monde/armadillo-gare/gare.webp?v=1" },
    // On arrive à gauche, dans la terre au pied du château d'eau.
    spawn: { x: P(60), y: P(836), d: 1 },
    surfaces,
    climbs,
    depth: (y, body) => scaleAt(y === null ? backAt(body.x / K) : y / K),
    sky: { colors: ["#3d8fe8", "#86c2f6", "#ffd6a6", "#ffeacc"], bottom: P(560) },
    exits: [
      // Le bord gauche : retour à Armadillo, sur la terre devant la plateforme de droite.
      { side: "left", to: "armadillo", spawn: { x: 1240, y: 635, d: -1 } },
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
