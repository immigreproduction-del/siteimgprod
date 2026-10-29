/* La gare d'Armadillo — à droite du dispensaire, au bout de la piste. On y arrive par le bord gauche (le bord droit
   d'Armadillo, où la flèche GARE a remplacé le panneau « bientôt »).
   Le décor est une illustration (assets/monde/armadillo-gare/gare.webp, ciel détouré : le vrai ciel passe derrière) ;
   la corde du château d'eau et la lanterne du poteau en sont découpées pour se balancer, l'horloge est repeinte.
   Vue de côté. On marche le long des rails, au premier plan ; le quai est une marche plus haut (un saut, ou l'escalier
   de droite) ; au bout du quai, la plateforme haute des bagages, puis les bottes de foin et le toit du wagon.
   Chemins :
   - rails → quai (saut ou escalier) → caisses, bancs, chariot à bagages → auvent → enseigne ARMADILLO → toit de la
     gare → cheminée ; du faîte, un saut vers la traverse du poteau télégraphique ;
   - quai → plateforme haute → bottes de foin → toit du wagon (ou l'échelle du wagon) ;
   - quai → tonneau, clôture → échelle du château d'eau → passerelle → poutre du pied, bec, toit de la cuve.
   Le train (horloge commune, tour de 180 s, le même pour tout le monde) : le chef de gare annonce, la cloche sonne,
   la locomotive à vapeur entre par la droite sur les rails du premier plan, freine, s'arrête le tender sous le bec du
   château d'eau (la corde se balance, l'eau coule dans le tender), souffle sa vapeur ; on ouvre les portes, des
   voyageurs descendent, d'autres montent ; le chef siffle, la loco crie et repart vers la gauche, vers la Gare du
   Kafmonde. ↓ sur le quai devant une porte ouverte : on monte, et l'on arrive à la Gare.
   Qui reste sur les rails quand le train arrive se fait crier dessus.
   Ce qui sert (↓, la flèche jaune le dit) : les lanternes, le guichet, la porte (le télégraphiste répond), la fenêtre
   du télégraphe, les sacs, les caisses, le tonneau, le chariot, la pompe (on boit), le foin, le wagon (quelqu'un
   meugle), la vanne de la passerelle (l'eau tombe du bec), le rail (on écoute s'il vient un train), l'horloge (depuis
   l'auvent), la cheminée, l'enseigne, la traverse du poteau (les fils tremblent, les corbeaux partent) ; et ↓ à côté
   du chef de gare ou d'un voyageur : il parle (chacun a ses phrases, jamais deux fois de suite les mêmes).
   La vie : la fumée du poêle, la poussière et les virevoltants poussés par le vent, les corbeaux sur les fils, un
   chien qui dort sous le quai ; le soir, les lanternes et les fenêtres s'allument, le train a son phare. */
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
  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);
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

  // ---------- Géométrie ----------
  const GROUND = 1010;    // le ballast, entre les rails
  const QUAI = 800;       // le plancher du quai
  const HAUTE = 738;      // la plateforme des bagages, à droite
  const groundS = span(0, 2000, GROUND, { solid: true });
  // Le quai et la plateforme haute gardent ↓ pour ce qui y sert (on en descend par les bords ou l'escalier).
  const quaiS = span(132, 1790, QUAI, { keep: true });
  const stairsS = path([[1810, GROUND], [1530, QUAI + 6]], { stairs: true });
  const hauteS = span(1412, 1866, HAUTE, { keep: true });
  const benchTower = span(296, 420, 756, { seat: true });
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
  const beamS = span(96, 336, 490);
  const walkwayS = span(16, 372, 262, { keep: true });
  const tankS = path([[44, 98], [212, 26], [366, 98]]);
  const spoutS = path([[340, 245], [420, 175], [490, 148]]);
  const SEATS = [benchTower, benchFront, cartS];
  const surfaces = [
    groundS, quaiS, ...stairsS, hauteS, span(1790, 1866, 776),
    benchTower, barrelS, fenceS, ...cratesLeft, sacksS, benchFront, crateS, cartS,
    awningS, signS, ...roofS, chimneyS, clockS,
    crossarmS, lampArmS, poleTopS,
    hayS, pumpS, wagonS,
    beamS, walkwayS, ...tankS, ...spoutS,
  ];
  const climbs = [
    // L'échelle du château d'eau (du quai à la passerelle) et celle du wagon.
    { x1: P(48), x2: P(136), y1: P(88), y2: P(QUAI) },
    { x1: P(1880), x2: P(1936), y1: P(440), y2: P(700) },
  ];
  const onQuai = (body) => body.ground === quaiS && !body.hop;
  const onRails = (body) => body.ground === groundS && body.x > P(-10) && body.x < W + 10;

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
  // Tous les PERIOD secondes (heure commune) : départ à chaque multiple de PERIOD. Il arrive par la droite et repart
  // vers la gauche. phase = secondes depuis le dernier départ.
  const PERIOD = 180;
  const T = { announce: 118, whistleFar: 124, bell: 127, arrive: 130, stop: 141, open: 142.5, water: 144, waterEnd: 161, call: 164, whistle: 170, close: 172, shut: 173, cry: 174.5, leave: 12 };
  const LOCO = 336;
  const TENDER = 176;
  const CAR = 330;
  const GAP = 10;
  const CARS = 2;
  const LENGTH = LOCO + GAP + TENDER + (GAP + CAR) * CARS;
  const STOP = 132;               // le nez de la loco à l'arrêt (le tender sous le bec)
  const START = 2120;             // hors de l'écran, à droite
  const RAIL = 996;               // le dessus des rails, sous les roues
  const PULL = 34;                // accélération au départ (px/s²)
  const carLeft = (head, i) => head + LOCO + GAP + TENDER + GAP + i * (CAR + GAP);
  // Deux portes par voiture, aux bouts.
  const DOORS = [];
  for (let i = 0; i < CARS; i += 1) DOORS.push(carLeft(STOP, i) + 46, carLeft(STOP, i) + CAR - 46);
  const DOOR_W = 52;
  function passenger(t) {
    const n = Math.floor(t / PERIOD);
    const phase = t - n * PERIOD;
    if (phase < T.leave) return { head: STOP - 0.5 * PULL * phase * phase, speed: PULL * phase, doors: 0, phase, state: "depart", departure: n * PERIOD };
    if (phase < T.arrive) return null;
    const departure = (n + 1) * PERIOD;
    if (phase < T.stop) {
      const k = (phase - T.arrive) / (T.stop - T.arrive);
      return { head: START + (STOP - START) * (1 - (1 - k) ** 2), speed: (2 * (START - STOP) / (T.stop - T.arrive)) * (1 - k), doors: 0, phase, state: "arrive", departure };
    }
    const doors = phase < T.close ? smooth(T.open - 0.6, T.open, phase) : 1 - smooth(T.close, T.shut, phase);
    return { head: STOP, speed: 0, doors, phase, state: "quai", departure };
  }
  const nextDeparture = (t) => (Math.floor(t / PERIOD) + 1) * PERIOD;

  // ---------- Les sprites (dessinés une fois, en px de l'image) ----------
  function sprite(w, h, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext("2d");
    c.lineJoin = "round";
    c.lineCap = "round";
    draw(c);
    return canvas;
  }
  const sprites = {};
  // La locomotive, tournée vers la gauche : chasse-pierres, cheminée en entonnoir, chaudière, dôme, cloche, cabine.
  function locoSprite() {
    return sprite(LOCO + 20, 330, (c) => {
      c.translate(10, 0);
      // Le châssis.
      rr(c, 30, 222, 300, 30, 6);
      inked(c, "#2e2a30");
      // Le chasse-pierres.
      c.beginPath();
      c.moveTo(34, 226);
      c.lineTo(-6, 290);
      c.lineTo(46, 290);
      c.lineTo(56, 240);
      c.closePath();
      inked(c, "#b8322a");
      c.strokeStyle = "#2a1712";
      c.lineWidth = 2.4;
      for (let i = 0; i < 4; i += 1) {
        c.beginPath();
        c.moveTo(40 + i * 4, 232 + i * 2);
        c.lineTo(4 + i * 12, 288);
        c.stroke();
      }
      // La chaudière.
      rr(c, 40, 132, 220, 96, 46);
      inked(c, "#2f3a4a");
      c.fillStyle = "rgba(255, 255, 255, .13)";
      rr(c, 60, 142, 180, 16, 8);
      c.fill();
      for (const x of [86, 150, 214]) {
        c.fillStyle = "#c9a046";
        c.fillRect(x, 134, 8, 92);
        c.strokeStyle = "#2a1712";
        c.lineWidth = 2;
        c.strokeRect(x, 134, 8, 92);
      }
      // La boîte à fumée, à l'avant.
      rr(c, 26, 128, 46, 104, 14);
      inked(c, "#1f2128");
      c.beginPath();
      c.arc(36, 180, 12, 0, TAU);
      inked(c, "#6a6f78", 2.4);
      // Le phare.
      rr(c, 30, 92, 34, 30, 6);
      inked(c, "#2f3a4a");
      c.beginPath();
      c.arc(38, 107, 11, 0, TAU);
      inked(c, "#ffe9a6", 2.4);
      // La cheminée en entonnoir.
      c.beginPath();
      c.moveTo(92, 134);
      c.lineTo(100, 72);
      c.lineTo(76, 34);
      c.lineTo(148, 34);
      c.lineTo(124, 72);
      c.lineTo(132, 134);
      c.closePath();
      inked(c, "#25262c");
      rr(c, 70, 26, 84, 14, 4);
      inked(c, "#c9a046", 2.6);
      // Le dôme et la cloche.
      c.beginPath();
      c.ellipse(180, 128, 22, 26, 0, Math.PI, 0);
      inked(c, "#c9a046");
      c.beginPath();
      c.moveTo(214, 132);
      c.quadraticCurveTo(214, 104, 228, 104);
      c.quadraticCurveTo(242, 104, 242, 132);
      c.closePath();
      inked(c, "#e0b44a", 2.6);
      // La cabine.
      rr(c, 252, 70, 82, 160, 6);
      inked(c, "#b8322a");
      rr(c, 244, 58, 98, 18, 6);
      inked(c, "#2e2a30");
      rr(c, 266, 92, 50, 44, 6);
      inked(c, "#ffd77a", 2.6);
      c.fillStyle = "rgba(255, 255, 255, .25)";
      c.fillRect(272, 96, 12, 36);
      // Le numéro.
      Ink.signText(c, "7", 292, 186, { size: 30, color: "#ffd23e", seed: 7, line: 4 });
    });
  }
  function tenderSprite() {
    return sprite(TENDER + 10, 330, (c) => {
      c.translate(5, 0);
      rr(c, 0, 222, TENDER, 30, 6);
      inked(c, "#2e2a30");
      rr(c, 6, 128, TENDER - 12, 100, 8);
      inked(c, "#7a2a24");
      rr(c, 14, 140, TENDER - 28, 72, 6);
      c.strokeStyle = "rgba(0, 0, 0, .3)";
      c.lineWidth = 3;
      c.stroke();
      // Les bûches et le charbon qui dépassent.
      for (let i = 0; i < 9; i += 1) {
        c.beginPath();
        c.ellipse(20 + i * 17, 126 - (i % 3) * 5, 12, 9, 0.2 * (i % 2), 0, TAU);
        inked(c, i % 2 ? "#3a3036" : "#7a5030", 2);
      }
      // La trappe d'eau.
      rr(c, 18, 116, 40, 14, 4);
      inked(c, "#4a4a52", 2.4);
      Ink.signText(c, "A.R.", TENDER / 2, 182, { size: 22, color: "#ffd23e", seed: 8, line: 3.4 });
    });
  }
  function carSprite(index) {
    return sprite(CAR + 10, 330, (c) => {
      c.translate(5, 0);
      rr(c, 6, 226, CAR - 12, 26, 6);
      inked(c, "#2e2a30");
      // La caisse en bois.
      rr(c, 0, 92, CAR, 140, 10);
      inked(c, index ? "#c9862e" : "#b8322a");
      c.strokeStyle = "rgba(42, 23, 18, .35)";
      c.lineWidth = 2;
      for (let x = 14; x < CAR; x += 16) {
        c.beginPath();
        c.moveTo(x, 150);
        c.lineTo(x, 230);
        c.stroke();
      }
      rr(c, 0, 150, CAR, 10, 2);
      inked(c, "#e8c070", 2);
      // Le toit bombé.
      c.beginPath();
      c.moveTo(-8, 96);
      c.quadraticCurveTo(CAR / 2, 52, CAR + 8, 96);
      c.lineTo(CAR + 8, 104);
      c.lineTo(-8, 104);
      c.closePath();
      inked(c, "#3a2e2c");
      // Les fenêtres (entre les portes).
      for (let i = 0; i < 4; i += 1) {
        rr(c, 86 + i * 42, 104, 30, 38, 8);
        inked(c, "#ffd99a", 2.6);
      }
      // Les portes (dessinées fermées ici ; ouvertes, on peint l'intérieur par-dessus).
      for (const x of [46, CAR - 46]) {
        rr(c, x - DOOR_W / 2, 100, DOOR_W, 128, 6);
        inked(c, "#7a4a2a", 2.6);
        rr(c, x - 14, 110, 28, 30, 5);
        inked(c, "#ffd99a", 2);
        c.beginPath();
        c.arc(x + 16, 176, 3.4, 0, TAU);
        c.fillStyle = "#e0b44a";
        c.fill();
      }
      // Le marchepied.
      for (const x of [46, CAR - 46]) {
        rr(c, x - 22, 246, 44, 9, 2);
        inked(c, "#4a4a52", 2);
      }
      Ink.signText(c, index ? "ARMADILLO — KAFMONDE" : "VOYAGEURS", CAR / 2, 194, { size: 15, color: "#fff2c4", seed: 9 + index, line: 3 });
    });
  }
  function wheel(c, x, y, r, angle, color = "#b8322a") {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    inked(c, color, 3);
    c.beginPath();
    c.arc(0, 0, r * 0.72, 0, TAU);
    c.strokeStyle = "rgba(42, 23, 18, .5)";
    c.lineWidth = 2;
    c.stroke();
    c.rotate(angle);
    c.strokeStyle = "#2a1712";
    c.lineWidth = 2.4;
    for (let i = 0; i < 4; i += 1) {
      c.rotate(TAU / 8);
      c.beginPath();
      c.moveTo(-r * 0.72, 0);
      c.lineTo(r * 0.72, 0);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, r * 0.2, 0, TAU);
    inked(c, "#e0b44a", 2);
    c.restore();
  }
  // Les visages derrière les vitres : des voyageurs qui regardent dehors.
  function riders(c, x, n, t) {
    for (let i = 0; i < 4; i += 1) {
      if (rand(n * 7 + i) < 0.35) continue;
      const cx = x + 101 + i * 42 + Math.sin(t * 0.7 + i) * 2;
      const hue = ["#f1c8a0", "#c88a5a", "#8a5a3a", "#f5d6b8"][Math.floor(rand(n + i * 3) * 4)];
      c.beginPath();
      c.arc(cx, 132, 9, 0, TAU);
      c.fillStyle = hue;
      c.fill();
      if (rand(n * 3 + i) > 0.5) {
        c.fillStyle = "#3a2a20";
        c.fillRect(cx - 12, 120, 24, 4);
        c.fillRect(cx - 7, 112, 14, 9);
      }
    }
  }

  function drawTrain(c, train, t, mask = false) {
    if (!sprites.loco) {
      sprites.loco = locoSprite();
      sprites.tender = tenderSprite();
      sprites.cars = [carSprite(0), carSprite(1)];
    }
    const top = RAIL - 296;
    const shake = train.speed > 1 ? Math.sin(t * 40) * 1.2 : Math.sin(t * 3) * 0.4;
    const angle = train.head / 34;
    const n = Math.floor(t / PERIOD);
    // La loco.
    const lx = train.head;
    c.drawImage(sprites.loco, lx - 10, top + shake);
    for (const x of [140, 214]) wheel(c, lx + x, RAIL - 34, 34, angle);
    wheel(c, lx + 64, RAIL - 20, 20, angle * 1.7, "#2e2a30");
    wheel(c, lx + 296, RAIL - 22, 22, angle * 1.5, "#2e2a30");
    // La bielle qui relie les grandes roues.
    const a = angle;
    c.save();
    c.lineWidth = 7;
    c.strokeStyle = "#c9c4bc";
    c.beginPath();
    c.moveTo(lx + 140 + Math.cos(a) * 18, RAIL - 34 + Math.sin(a) * 18);
    c.lineTo(lx + 214 + Math.cos(a) * 18, RAIL - 34 + Math.sin(a) * 18);
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#2a1712";
    c.stroke();
    c.restore();
    if (!mask) {
      // Le mécanicien à la fenêtre de la cabine.
      c.beginPath();
      c.arc(lx + 296, top + 116 + shake, 12, 0, TAU);
      c.fillStyle = "#c88a5a";
      c.fill();
      c.fillStyle = "#2a1712";
      c.fillRect(lx + 280, top + 100 + shake, 32, 6);
      c.fillRect(lx + 286, top + 90 + shake, 20, 12);
    }
    // Le tender et les voitures.
    const tx = lx + LOCO + GAP;
    c.drawImage(sprites.tender, tx - 5, top + shake);
    for (const x of [40, TENDER - 40]) wheel(c, tx + x, RAIL - 20, 20, angle * 1.7, "#2e2a30");
    for (let i = 0; i < CARS; i += 1) {
      const x = carLeft(lx, i);
      if (!mask) {
        c.save();
        c.translate(0, shake * 0.8);
        riders(c, x, n * 3 + i, t);
        c.restore();
      }
      c.drawImage(sprites.cars[i], x - 5, top + shake * 0.8);
      for (const wx of [56, 96, CAR - 96, CAR - 56]) wheel(c, x + wx, RAIL - 18, 18, angle * 1.9, "#2e2a30");
      // Les portes ouvertes : l'intérieur, sombre et chaud.
      if (train.doors > 0.01 && !mask) {
        for (const dx of [46, CAR - 46]) {
          const w = DOOR_W * train.doors;
          rr(c, x + dx - w / 2, top + 100 + shake * 0.8, w, 128, 4);
          c.fillStyle = "#3a1e1a";
          c.fill();
          c.fillStyle = "rgba(255, 200, 120, .25)";
          c.fillRect(x + dx - w / 2 + 4, top + 108, Math.max(0, w - 8), 30);
        }
      }
      // Les attelages.
      c.fillStyle = "#2e2a30";
      c.fillRect(x - GAP - 2, RAIL - 60, GAP + 4, 10);
    }
    c.fillStyle = "#2e2a30";
    c.fillRect(tx - GAP - 2, RAIL - 60, GAP + 4, 10);
  }

  // ---------- Fumée, vapeur, eau, poussière ----------
  const puffs = [];
  function puff(x, y, n, t, { size = 1, vx = 0, vy = -60, color = "255, 255, 255", life = 2.4 } = {}) {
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
  const WEEDS = [{ lap: 47, off: 0, r: 26, y: GROUND - 4 }, { lap: 71, off: 23, r: 18, y: GROUND + 60 }, { lap: 89, off: 51, r: 34, y: GROUND + 36 }];
  function drawWeeds(c, t) {
    for (const [i, w] of WEEDS.entries()) {
      const k = ((t + w.off) % w.lap) / 14;
      if (k > 1) continue;
      const x = 2080 - k * 2200;
      const hop = Math.abs(Math.sin(k * 26 + i)) * 46 * (1 - 0.3 * i);
      const y = w.y - w.r - hop;
      c.save();
      c.translate(x, y);
      c.rotate(-k * 40);
      c.strokeStyle = "#8a6232";
      c.lineWidth = 2.2;
      for (let j = 0; j < 9; j += 1) {
        c.beginPath();
        c.ellipse(0, 0, w.r, w.r * 0.55, (j * TAU) / 9, 0, TAU);
        c.stroke();
      }
      c.strokeStyle = "#c79a52";
      c.lineWidth = 1.4;
      for (let j = 0; j < 6; j += 1) {
        c.beginPath();
        c.ellipse(0, 0, w.r * 0.8, w.r * 0.35, (j * TAU) / 6 + 0.3, 0, TAU);
        c.stroke();
      }
      c.restore();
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
  const CLOCK = { x: 1222, y: 392, r: 52 };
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
      id, name, look, said: 0, ...extra,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  const CHIEF = npc("chef", "Le chef de gare", { c: 3, e: 2, h: 2, p: persoOf(5), a: 5 }, {
    talk: [
      "Le train de la Gare passe toutes les trois minutes. Pile.",
      "Ici, on attend. C'est le métier.",
      "Le télégraphe dit qu'il fait beau ailleurs. Ici aussi.",
      "Pas sur les rails. Je ne le répéterai pas. Si, je le répéterai.",
      "J'ai vu passer des bandits, des docteurs, et toi.",
      "La loco s'appelle la 7. Elle a mauvais caractère.",
      "Le château d'eau fuit. Ça lui donne du charme.",
      "Les virevoltants n'ont pas de billet. Je laisse faire.",
      "Il y a un chien sous le quai. Il a plus d'ancienneté que moi.",
      "Mon sifflet est en laiton. Le seul truc propre de la gare.",
      "Le docteur à côté ? Il soigne. Plus ou moins.",
      "Si tu montes, tu arrives à la Gare du Kafmonde. Tout au bout, à gauche.",
    ],
  });
  // Les voyageurs : un trajet de points [τ, x, y, réglages] autour du départ (τ = phase du tour, en secondes),
  // seulement certains tours (when). pop : descend du train ; board : monte (il disparaît) ; say : ce qu'il dit
  // en arrivant au point. Sur le quai, y = QUAI ; sur les rails, y = GROUND.
  const TRAVELERS = [
    npc("prospectrice", "La prospectrice", { c: 6, e: 1, h: 4, p: persoOf(3) }, {
      when: (n) => n % 2 === 0,
      keys: [[143.2, DOORS[1], QUAI, { pop: true }], [144, DOORS[1] + 20, QUAI], [150, 1300, QUAI, { say: "De l'or ? Non. Du sable. Encore." }], [156, 1560, QUAI], [160, 1610, HAUTE + 4], [168, 1660, HAUTE + 4, { say: "Je garde mon foin, merci." }], [178, 1660, HAUTE + 4]],
      talk: ["J'ai trouvé une pépite. C'était une dent.", "Le désert, ça creuse.", "Mon pic a plus de vécu que toi.", "On m'a promis un filon. On m'a menti.", "Tu sens ? Ça sent la fortune. Ou le crottin.", "Je repars demain. Comme hier."],
    }),
    npc("joueur", "Le joueur de cartes", { c: 10, e: 2, h: 11, p: persoOf(4) }, {
      when: (n) => n % 2 === 1,
      keys: [[143.6, DOORS[2], QUAI, { pop: true }], [144.4, DOORS[2] - 16, QUAI], [150, 840, QUAI, { say: "Quelqu'un pour une partie ? Non ?" }], [160, 840, QUAI], [166, 420, QUAI], [178, 420, QUAI]],
      talk: ["Un as dans la manche. Deux, en fait.", "Je ne triche pas. Je devine fort.", "Tu as une tête à perdre au poker.", "Le shérif ne joue plus avec moi. Bizarre.", "Mise ta montre. Je plaisante. Ou pas.", "La chance, ça se travaille."],
    }),
    npc("dame", "La dame au carpetbag", { c: 1, e: 1, h: 9, p: persoOf(2) }, {
      when: () => true,
      keys: [[120, 300, QUAI, { pop: true }], [124, 300, QUAI, { say: "Il est en retard, ce train ?" }], [136, 520, QUAI], [158, 520, QUAI], [163, DOORS[0], QUAI, { say: "Enfin. La civilisation." }], [164.5, DOORS[0], QUAI, { board: true }]],
      talk: ["Je vais voir ma sœur à la Gare. Elle déteste le sable.", "On m'a dit que le Kafé y était charmant.", "Mon sac pèse plus lourd que mes regrets.", "Ne me suivez pas.", "Le docteur m'a dit de partir. Loin.", "Vous avez de la poussière. Partout."],
    }),
    npc("cowboy", "Le cowboy fatigué", { c: 5, e: 3, h: 2, p: persoOf(1) }, {
      when: (n) => n % 3 !== 2,
      keys: [[30, -40, GROUND], [44, 560, GROUND, { say: "Pas de train. Bon." }], [52, 560, GROUND], [70, 1500, GROUND], [74, 1690, GROUND], [88, 2060, GROUND]],
      talk: ["Mon cheval est parti avec un autre cowboy.", "Je marche. C'est plus honnête.", "La ville est derrière. Elle me suit pas.", "Les rails, c'est la route des gens pressés.", "Howdy. Ça veut dire « laisse-moi »."],
    }),
  ];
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
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, moving, d: Math.sign(x1 - x0), speed: Math.abs(x1 - x0) / (t1 - t0 || 1) };
  }
  // Le chef de gare : devant la porte, puis au bord du quai pendant l'arrêt, puis il revient.
  const CHIEF_KEYS = [[0, 1110, QUAI], [12, 1110, QUAI], [20, 960, QUAI], [60, 960, QUAI], [70, 1110, QUAI], [116, 1110, QUAI], [122, 900, QUAI], [140, 900, QUAI], [146, 700, QUAI], [160, 700, QUAI], [166, 980, QUAI], [180, 980, QUAI]];

  const where = new Map();     // id → { x, y (px de carte), d }
  const topOf = (person) => Art()?.topOf?.(person) || 60;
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
    const n = Math.floor(t / PERIOD);
    const tau = t - n * PERIOD;
    const now = performance.now();
    for (const traveler of TRAVELERS) {
      const at = traveler.when(n) ? track(traveler.keys, tau) : null;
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
      pose(traveler, at.moving, at.moving ? at.d : traveler.person.body.d, at.speed * K, dt);
      where.set(traveler.id, { x: P(at.x), y: P(at.y), d: person.body.d });
      if (lastTau !== null && tau >= lastTau && tau - lastTau < 1) {
        for (const key of traveler.keys) {
          if (key[3]?.say && lastTau < key[0] && tau >= key[0] && t >= chatUntil) {
            chatUntil = t + 2.5;
            say(`pnj-${traveler.id}`, at.x, at.y - topOf(person) / K - 40, key[3].say, t, { dur: 2.8 });
            sfx("chatter", at.x, at.y, 0.6);
          }
        }
      }
    }
    // Le chef.
    const chief = track(CHIEF_KEYS, tau);
    pose(CHIEF, chief.moving, chief.moving ? chief.d : tau > 120 && tau < 172 ? 1 : -1, chief.speed * K, dt);
    where.set(CHIEF.id, { x: P(chief.x), y: P(chief.y), d: CHIEF.person.body.d, whistle: tau >= T.whistle && tau < T.whistle + 1.4 });
    // Pendant l'arrêt : l'échange du tour, réplique après réplique.
    if (lastTau !== null && tau >= lastTau && tau - lastTau < 1) {
      const lines = EXCHANGES[n % EXCHANGES.length];
      lines.forEach(([who, text], i) => {
        const at = 148 + i * 3;
        if (lastTau < at && tau >= at) {
          const w = where.get(who === "chef" ? CHIEF.id : "dame");
          if (w) say(`pnj-${who}`, w.x / K, w.y / K - 190, text, t, { dur: 2.8 });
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
    art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
    if (w.whistle) {
      // Le sifflet de laiton, à la bouche.
      ctx.save();
      ctx.translate(w.x + w.d * 12, w.y - topOf(n.person) * 0.62);
      ctx.fillStyle = "#e0b44a";
      ctx.strokeStyle = "#2a1712";
      ctx.lineWidth = 1.5;
      rr(ctx, w.d > 0 ? 0 : -14, -3, 14, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  const walkers = () => [CHIEF, ...TRAVELERS].filter((n) => where.has(n.id));
  // ↓ à côté d'un PNJ : sa phrase suivante (dans l'ordre de sa liste, donc jamais deux fois la même d'affilée).
  function npcNear(body) {
    if (!body.ground || body.hop) return null;
    for (const n of walkers()) {
      const w = where.get(n.id);
      if (Math.abs(w.x - body.x) < P(46) && Math.abs(w.y - body.y) < 8 && n.talk && !n.person.vanish) return n;
    }
    return null;
  }

  // ---------- Ce qui sert (↓ devant, la flèche jaune le dit) ----------
  const SPOTS = [
    { id: "lanterne1", on: quaiS, x1: 612, x2: 676 },
    { id: "sacs", on: quaiS, x1: 676, x2: 750 },
    { id: "guichet", on: quaiS, x1: 770, x2: 880 },
    { id: "lanterne2", on: quaiS, x1: 930, x2: 990 },
    { id: "porte", on: quaiS, x1: 1062, x2: 1150 },
    { id: "fenetre", on: quaiS, x1: 1190, x2: 1290 },
    { id: "caisses", on: quaiS, x1: 452, x2: 600 },
    { id: "tonneau", on: quaiS, x1: 300, x2: 386 },
    { id: "chariot", on: quaiS, x1: 1340, x2: 1400 },
    { id: "foin", on: hauteS, x1: 1530, x2: 1680 },
    { id: "pompe", on: hauteS, x1: 1680, x2: 1750 },
    { id: "wagon", on: hauteS, x1: 1750, x2: 1866 },
    { id: "rail", on: groundS, x1: 0, x2: 2000 },
    { id: "vanne", on: walkwayS, x1: 290, x2: 372 },
    { id: "horloge", on: awningS, x1: 1160, x2: 1290 },
    { id: "enseigne", on: signS, x1: 650, x2: 1136 },
    { id: "cheminee", on: chimneyS, x1: 1084, x2: 1190 },
    { id: "fils", on: crossarmS, x1: 1326, x2: 1522 },
    { id: "trappe", on: wagonS, x1: 1748, x2: 2000 },
    { id: "foinHaut", on: hayS, x1: 1540, x2: 1676 },
    { id: "caisseHaut", on: crateS, x1: 946, x2: 1004 },
    { id: "cuve", on: walkwayS, x1: 140, x2: 290 },
  ];
  function spotFor(body) {
    if (!body.ground || body.hop || body.sit || body.climb) return null;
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
  const lineAbove = (person) => person.body.y / K - topOf(person) / K - 60;
  // Chaque objet a ses phrases, dites dans l'ordre (chacun son fil) : pas de répétition tant qu'on n'a pas tout lu.
  const LINES = {
    lanterne: ["Clink. Elle se balance.", "Chaude. Très chaude.", "Un papillon de nuit attend son tour.", "Le verre est fêlé. La flamme s'en fiche."],
    sacs: ["Du grain. Ou de l'or. Plutôt du grain.", "Le sac éternue de la farine.", "« A. ROSS ». Il ne viendra pas les chercher.", "Ça bouge dedans. Non. Si."],
    guichet: ["Un billet pour la Gare ? C'est gratuit. Le Far West est généreux aujourd'hui.", "Le guichet est fermé. Les barreaux, c'est pour les bandits.", "« Revenez dans cinq minutes. » Depuis 1887.", "Un billet ? Montez, c'est tout."],
    porte: ["Toc toc. « C'EST FERMÉ. » — le télégraphiste", "Toc toc. « Si c'est encore le chien, non. »", "Toc toc. « Le télégraphe est occupé. Par moi. »", "Toc toc. Silence. Puis : « …non. »"],
    fenetre: ["Le télégraphiste tape. Ti-ti-taa.", "Il lit un message. Il rit tout seul.", "« Pas de nouvelles. Bonnes nouvelles. »", "Il te fait signe de partir. Gentiment."],
    caisses: ["« DYNAMITE ». Ah. On marche doucement.", "Des boîtes de haricots. Le menu du soir.", "Ça cliquette. Des fers à cheval.", "« FRAGILE ». Écrit à la hache."],
    tonneau: ["Bonk. Vide.", "Bonk. Plein. De quoi ?", "Ça sent le whisky. Ou le pétrole.", "Une araignée en sort. Elle n'est pas contente."],
    chariot: ["Les valises de quelqu'un. Elles attendent depuis des années.", "Une roue grince. Elle chante, presque.", "Une malle marquée « NE PAS OUVRIR ». Noté.", "Le chariot avance de trois centimètres. Bravo."],
    foin: ["Atchoum.", "Du foin. Une aiguille quelque part, sans doute.", "Ça pique.", "Un chat dort dedans. Il ne te salue pas."],
    wagon: ["« Meuuuh. »", "Le wagon meugle. Ce n'est pas normal.", "Quelqu'un tape de l'intérieur. Ou quelque chose.", "Ça sent l'étable. Et le mystère."],
    rail: ["L'oreille sur le rail. Rien. Le silence du désert.", "Le rail est brûlant. Mauvaise idée.", "Rien. Juste un lézard qui passe."],
    railSoon: ["Le rail vibre. Le train arrive.", "Ça gronde, au loin. Il vient.", "Tutut, dit le rail. Pousse-toi."],
    horloge: ["Il est {heure}. Comme partout.", "L'horloge fait tic. Puis tac. Fiable.", "Prochain train : {depart}."],
    enseigne: ["ARMADILLO. Gravé au couteau.", "Un O a failli tomber. Il tient.", "Assis sur le nom de la ville. Ça se fait pas."],
    cheminee: ["De la fumée te monte au nez. Le poêle est allumé.", "Il fait chaud là-dedans. Toujours.", "On voit tout d'ici. Personne ne regarde en haut."],
    fils: ["Les fils tremblent. Un message passe.", "Les corbeaux s'envolent. Ils râlent.", "Bzz. Le télégraphe a senti quelque chose."],
    trappe: ["La trappe du wagon. Fermée. Ça meugle dessous.", "Le toit est brûlant.", "Vue sur le désert. Il continue."],
    caisseHaut: ["Debout sur la dynamite. Courageux.", "La caisse craque. Ne bouge plus."],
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
  let pumpAt = null;
  function useSpot(person, spot, t, train) {
    if (!once(person, spot.id, t)) return;
    const x = person.body.x / K;
    const y = lineAbove(person);
    const key = `${spot.id}-${person.id}`;
    const tell = (k, extra) => say(key, x, y, nextLine(person, k), t, { dur: 2.6, ...extra });
    switch (spot.id) {
      case "lanterne1": case "lanterne2":
        kick(spot.id, t);
        sfx("clink", x, 600, 0.6);
        tell("lanterne");
        break;
      case "sacs": kick("sacs", t); puff(704, 720, 3, t, { size: 0.6, color: "250, 245, 230", vy: -40 }); sfx("thunk", x, 720, 0.4); tell("sacs"); break;
      case "guichet": sfx("ticket", x, 640, 0.7); tell("guichet"); break;
      case "porte": sfx("toctoc", x, 680, 0.8); say(key, x, y, nextLine(person, "porte"), t + 0.6, { dur: 3 }); break;
      case "fenetre": kick("morse", t); tell("fenetre"); break;
      case "caisses": kick("caisses", t); sfx("thunk", x, 700, 0.5); tell("caisses"); break;
      case "tonneau": kick("tonneau", t); sfx("thunk", x, 700, 0.6); tell("tonneau"); break;
      case "chariot": kick("chariot", t); sfx("squeak", x, 700, 0.6); tell("chariot"); break;
      case "foin": case "foinHaut": kick("foin", t); puff(1608, 640, 4, t, { size: 0.5, color: "240, 210, 110", vy: -30 }); sfx("gasp", x, 640, 0.4); tell("foin"); break;
      case "wagon": case "trappe": kick("wagon", t); sfx("toctoc", 1880, 600, 0.6); say(`meuh-${person.id}`, 1890, 520, "Meuuuh.", t + 0.7, { dur: 1.8 }); tell(spot.id === "wagon" ? "wagon" : "trappe"); break;
      case "pompe":
        kick("pompe", t);
        sfx("grince", 1710, 640, 0.6);
        sfx("pour", 1710, 700, 0.6);
        if (person.isMe && t - (pumpAt ?? -999) > 60) {
          pumpAt = t;
          Maps.nourish?.({ t: 16 });
          say(key, x, y, "Glou. L'eau a le goût du fer. Elle désaltère.", t + 0.8, { dur: 2.6 });
        } else say(key, x, y, "La pompe grince. Un filet d'eau.", t + 0.8, { dur: 2.2 });
        break;
      case "rail": {
        const phase = t - Math.floor(t / PERIOD) * PERIOD;
        tell(phase > T.announce - 20 && phase < T.stop ? "railSoon" : "rail");
        break;
      }
      case "vanne":
        if (train && train.state === "quai" && train.phase > T.water - 1 && train.phase < T.waterEnd) { say(key, x, y, "Le tender boit déjà.", t, { dur: 2 }); break; }
        kick("vanne", t);
        sfx("grince", 340, 260, 0.6);
        sfx("pour", 490, 400, 0.8);
        say(key, x, y, "La vanne grince. L'eau tombe du bec.", t, { dur: 2.4 });
        break;
      case "horloge":
        say(key, x, y, nextLine(person, "horloge").replace("{heure}", hhmm(t)).replace("{depart}", hhmm(nextDeparture(t))), t, { dur: 2.6 });
        sfx("clac", 1222, 400, 0.4);
        break;
      case "enseigne": sfx("thunk", x, 420, 0.4); tell("enseigne"); break;
      case "cheminee": puff(1137, 170, 4, t, { size: 0.8, color: "120, 110, 110" }); tell("cheminee"); break;
      case "fils": kick("fils", t); scareCrows(t); sfx("buzzer", x, 180, 0.3); tell("fils"); break;
      case "caisseHaut": sfx("creak", x, 690, 0.5); tell("caisseHaut"); break;
      case "cuve": sfx("thunk", x, 200, 0.6); tell("cuve"); break;
      default:
    }
  }
  function talkTo(person, n, t) {
    if (!once(person, `talk-${n.id}`, t, 2.4)) return;
    const w = where.get(n.id);
    const text = n.talk[(hash(person.id) + n.said) % n.talk.length];
    n.said += 1;
    n.person.body.d = person.body.x < w.x ? -1 : 1;
    say(`pnj-${n.id}`, w.x / K, w.y / K - topOf(n.person) / K - 40, text, t, { dur: 3 });
    sfx("chatter", w.x / K, w.y / K, 0.6);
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
    if (train && train.state === "quai") {
      const k = smooth(T.water - 2, T.water, train.phase) * (1 - smooth(T.waterEnd, T.waterEnd + 2, train.phase));
      a += k * (0.35 + Math.sin(t * 2) * 0.06);
    }
    if (train && train.state !== "quai") a += Math.sin(t * 5) * 0.08;
    return a;
  }
  function lanternAngle(t) {
    let a = Math.sin(t * 1.1 + 1) * 0.06 * windAt(t);
    if (since("fils", t) < 3) a += Math.sin(since("fils", t) * 8) * 0.18 * (1 - since("fils", t) / 3);
    return a;
  }
  function swing(c, img, { box: [x, y, w, h], pivot: [px, py] }, angle) {
    c.save();
    c.translate(px, py);
    c.rotate(angle);
    c.drawImage(img, x - px, y - py, w, h);
    c.restore();
  }
  let lastDrop = 0;
  function water(c, t, train, dt) {
    // Le bec goutte tout le temps ; la vanne ou l'arrêt du train le font couler.
    const filling = train && train.state === "quai" && train.phase > T.water && train.phase < T.waterEnd;
    const pouring = filling || since("vanne", t) < 3.5;
    const end = [490, 156];
    if (pouring) {
      const floor = filling ? RAIL - 296 + 120 : GROUND - 6;
      c.save();
      c.strokeStyle = "rgba(130, 200, 255, .85)";
      c.lineWidth = 12 + Math.sin(t * 20) * 2;
      c.beginPath();
      c.moveTo(end[0], end[1]);
      for (let y = end[1]; y < floor; y += 24) c.lineTo(end[0] + 6 + Math.sin(t * 14 + y * 0.05) * 3, y);
      c.lineTo(end[0] + 6, floor);
      c.stroke();
      c.strokeStyle = "rgba(255, 255, 255, .6)";
      c.lineWidth = 3;
      c.stroke();
      c.restore();
      if (Math.random() < dt * 30) splashes.push({ x: end[0] + 6, y: floor, vx: (Math.random() - 0.5) * 220, vy: -160 - Math.random() * 120, life: 0.5 });
      if (!filling && Math.random() < dt * 4) puff(end[0] + 6, GROUND - 4, 1, t, { size: 0.4, vy: -10, color: "220, 240, 255", life: 0.8 });
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) sfx("pour", 490, 600, filling ? 0.3 : 0.5);
    } else if (t - lastDrop > 2.6 + rand(Math.floor(t)) * 3) {
      lastDrop = t;
      drops.push({ x: end[0] + 4, y: end[1] + 4, vx: 0, vy: 0, floor: GROUND - 4 });
    }
  }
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
      c.translate(CLOCK.x + Math.sin(a) * 42, CLOCK.y - Math.cos(a) * 42);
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
    hand(((h % 12) + m / 60) * (TAU / 12), 24, 7, "#2a1712");
    hand((m + sec / 60) * (TAU / 60), 36, 5, "#2a1712");
    hand((sec + Math.min(1, (t % 1) * 6)) * (TAU / 60), 38, 1.8, "#c23a2a");
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, 5, 0, TAU);
    c.fillStyle = "#2a1712";
    c.fill();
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
  const aboard = new Map();    // id → { at, x }
  function doorFacing(body, train) {
    if (!train || train.state !== "quai" || train.doors < 0.9 || !onQuai(body)) return -1;
    const x = body.x / K;
    return DOORS.findIndex((d) => Math.abs(d - x) < DOOR_W / 2 + 6);
  }
  function board(person, t, door) {
    if (aboard.has(person.id)) return;
    aboard.set(person.id, { at: t, x: person.body.x });
    person.vanish = performance.now();
    sfx("portes", DOORS[door], 800, 0.4);
    if (person.isMe) {
      const w = where.get(CHIEF.id);
      say("pnj-chef", w ? w.x / K : 900, (w ? w.y / K : QUAI) - 190, Maps.gare ? "En voiture. Direction la Gare." : "En voiture.", t, { dur: 2.6 });
    }
  }
  function updateAboard(crowd, t, train) {
    for (const [id, ride] of aboard) {
      const person = crowd.find((p) => p.id === id);
      if (!person) { aboard.delete(id); continue; }
      const moved = Math.abs(person.body.x - ride.x) > 2;
      const open = train && train.state === "quai" && train.phase < T.close;
      if ((moved && open) || t - ride.at > 60 || (!train && t - ride.at > 30)) {
        aboard.delete(id);
        person.vanish = 0;
        person.appear = performance.now();
      }
    }
  }

  // ---------- Le trajet jusqu'à la Gare (une scène par-dessus la toile, rien que pour moi) ----------
  const trip = { departure: null, go: false, layer: null, raf: 0, started: 0 };
  const TRIP = { before: 1.5, length: 6.5 };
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
    if (age > TRIP.length) trip.go = true;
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
    Ink.signText(c, `DIRECTION : ${(Maps.gare?.name || "la Gare").toUpperCase()}`, W / 2, 62, { size: 40, color: "#ffd23e", seed: 5, line: 6 });
    if (age > TRIP.length - 0.4) {
      c.fillStyle = `rgba(6, 4, 18, ${clamp((age - TRIP.length + 0.4) / 0.6, 0, 1)})`;
      c.fillRect(0, 0, W, H);
    }
    if (Math.floor(age / 0.7) !== Math.floor((age - 0.017) / 0.7)) window.WorldSound?.play("clac", { x: W / 2, vol: 0.5 });
  }

  // ---------- Le déroulé du tour : annonces, cloche, sifflets, vapeur ----------
  let prevPhase = null;
  function timeline(t, crowd, train) {
    const phase = t - Math.floor(t / PERIOD) * PERIOD;
    const prev = prevPhase;
    prevPhase = phase;
    if (prev === null) return;
    const wrapped = phase < prev;
    if ((wrapped ? phase + PERIOD - prev : phase - prev) > 2) return;
    const passed = (at) => (wrapped ? prev < at || phase >= at : prev < at && phase >= at);
    const chief = where.get(CHIEF.id);
    const cx = chief ? chief.x / K : 1000;
    const cy = chief ? chief.y / K - 190 : 610;
    const dest = (Maps.gare?.name || "la Gare").replace(/^L/, "l");
    if (passed(T.announce)) {
      say("pnj-chef", cx, cy, `Train pour ${dest}, en approche !`, t, { dur: 3.4 });
      sfx("annonce", cx, 700, 0.5);
    }
    if (passed(T.whistleFar)) sfx("vapeur", 2000, 900, 0.35);
    if (passed(T.bell)) sfx("cloche", 1200, 600, 0.6);
    if (passed(T.arrive)) sfx("roulement", 1800, 980, 0.8);
    if (passed(T.arrive + 6)) sfx("freins", 900, 980, 0.8);
    if (passed(T.stop)) {
      sfx("steam", 300, 950, 0.8);
      puff(260, 960, 10, t, { size: 1.3, vx: -60, vy: -30, color: "245, 245, 250", life: 2.6 });
      puff(420, 960, 8, t, { size: 1.2, vx: 60, vy: -30, color: "245, 245, 250", life: 2.6 });
    }
    if (passed(T.open)) sfx("portes", DOORS[1], 800, 0.4);
    if (passed(T.call)) say("pnj-chef", cx, cy, `En voiture ! Départ pour ${dest} à ${hhmm(nextDeparture(t))}.`, t, { dur: 3.4 });
    if (passed(T.whistle)) sfx("sifflet", cx, 700, 0.8);
    if (passed(T.close)) sfx("portes", DOORS[2], 800, 0.4);
    if (passed(T.cry)) {
      sfx("vapeur", 220, 700, 0.9);
      puff(STOP + 112, RAIL - 296 + 40, 8, t, { size: 1.1, vy: -160, color: "250, 250, 255", life: 2 });
    }
    // Qui reste sur les rails pendant que le train arrive se fait crier dessus (une fois par tour).
    if (phase > T.whistleFar && phase < T.stop - 3) {
      for (const person of crowd) {
        if (!onRails(person.body)) continue;
        if (!once(person, "rails", t, PERIOD / 2)) continue;
        say(`rails-${person.id}`, person.body.x / K, lineAbove(person), ["POUSSE-TOI DES RAILS !", "LE TRAIN ! SAUTE SUR LE QUAI !", "Hé ! Les rails, c'est pour le train !"][Math.floor(t) % 3], t, { big: true, dur: 2.6, color: "#ff8a5a" });
      }
    }
    // La loco fume : un panache régulier, plus fort quand elle tire.
    if (train) {
      const strong = train.state === "depart" || (train.state === "arrive" && train.speed > 40);
      const every = strong ? 0.18 : 0.6;
      if (Math.floor(phase / every) !== Math.floor(prev / every)) {
        puff(train.head + 112, RAIL - 296 + 30, strong ? 2 : 1, t, { size: strong ? 1.1 : 0.8, vy: -110, vx: train.state === "depart" ? 80 : -20, color: "235, 235, 240" });
        if (strong && train.state === "depart") sfx("tchou", train.head + 112, 900, 0.5);
      }
      if (train.state === "quai" && Math.floor(phase / 3.2) !== Math.floor(prev / 3.2)) {
        puff(train.head + 60, RAIL - 30, 3, t, { size: 0.9, vx: -40, vy: -20, color: "250, 250, 255", life: 1.8 });
        sfx("steam", train.head + 60, 960, 0.3);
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
  const watch = A.watcher();
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    train = passenger(t);
    updateNpcs(t, dt);
    timeline(t, crowd, train);
    watch(crowd, {
      sit: (person, ground) => {
        const x = person.body.x / K;
        const lines = ground === cartS ? ["Assis sur les bagages des autres.", "Le chariot roule. Un peu."] : ground === benchTower ? ["Le banc du château d'eau. Il goutte dessus."] : ["Un banc. Pour attendre. C'est le principe.", "On voit les rails d'ici. Rien ne vient."];
        say(`sit-${person.id}`, x, lineAbove(person), lines[hash(person.id + Math.floor(t)) % lines.length], t, { dur: 2.2 });
        if (ground === cartS) { kick("chariot", t); sfx("squeak", x, 680, 0.5); }
      },
      land: (person, ground) => {
        const x = person.body.x / K;
        if (ground === crateS || cratesLeft.includes(ground)) { kick(ground === crateS ? "caisseHaut" : "caisses", t); sfx("thunk", x, 690, 0.4); } else if (ground === wagonS) sfx("thunk", x, 440, 0.6);
        else if (ground === crossarmS || ground === lampArmS) kick("fils", t);
        else if (ground === awningS && once(person, "awning", t, 3)) sfx("creak", x, 515, 0.4);
        else if (ground === hayS) puff(x, 620, 2, t, { size: 0.5, color: "240, 210, 110", vy: -30 });
      },
    });
    for (const person of crowd) {
      const body = person.body;
      const down = Boolean(body.k & KEY.down);
      const held = downHeld.get(person.id);
      downHeld.set(person.id, down);
      if (!down || held || body.sit || body.climb || body.hop || !body.ground) continue;
      const door = doorFacing(body, train);
      if (door >= 0) { board(person, t, door); continue; }
      const n = npcNear(body);
      if (n) { talkTo(person, n, t); continue; }
      const spot = spotFor(body);
      if (spot) useSpot(person, spot, t, train);
    }
    updateAboard(crowd, t, train);
    const me = crowd.find((p) => p.isMe);
    if (me && aboard.has(me.id) && train && !trip.departure && (train.state === "depart" || train.phase >= T.shut)) trip.departure = train.departure;
    tripTick(t, me);

    const now = performance.now();
    onImage(ctx, (c) => {
      clockHands(c, t);
      if (cut) {
        swing(c, cut.rope, ROPE, ropeAngle(t, train));
        swing(c, cut.lantern, LANTERN, lanternAngle(t));
      }
      // Les lanternes du quai (↓) : un éclat qui tremble.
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
      // Le télégraphe : des points et des traits qui s'allument dans la fenêtre bleue.
      const morse = since("morse", t) < 3 || Math.sin(t * 0.21) > 0.93;
      if (morse && Math.sin(t * 13) * Math.sin(t * 3.1) > 0.2) {
        c.fillStyle = "rgba(255, 230, 140, .55)";
        c.fillRect(1214, 600, 52, 30);
      }
      drawDog(c, t, train);
      drawCrows(c, t);
    });
    for (const n of walkers()) drawNpc(ctx, n, now);
  }

  // Devant les personnages : le train, la fumée, l'eau, les virevoltants, la poussière, les bulles, les flèches.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    onImage(ctx, (c) => {
      water(c, t, train, dt);
      drawDrops(c, dt);
      if (train) drawTrain(c, train, t);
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
    onImage(ctx, (c) => drawTrain(c, train, lastT, true));
  }
  // Les flèches de ma tête : ↓ devant une porte ouverte, à côté d'un PNJ, devant ce qui sert ; ↑/↓ aux échelles.
  function hints(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (me && aboard.has(me.id)) return;
    A.hints(ctx, t, crowd, climbs, (p) => doorFacing(p.body, train) >= 0 || npcNear(p.body) || spotFor(p.body));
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
      // Les lanternes (celle du poteau suit son balancement), les fenêtres, la porte.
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
      // Le phare de la loco et les fenêtres du train.
      if (train) {
        glow(c, train.head + 28, RAIL - 296 + 107, 90, 0.9 * on, "255, 240, 190");
        c.globalAlpha = 0.28 * on;
        c.fillStyle = "rgb(255, 230, 160)";
        c.beginPath();
        c.moveTo(train.head + 28, RAIL - 296 + 100);
        c.lineTo(train.head - 420, RAIL - 296 + 40);
        c.lineTo(train.head - 420, RAIL - 296 + 200);
        c.closePath();
        c.fill();
        for (let i = 0; i < CARS; i += 1) for (let j = 0; j < 4; j += 1) glow(c, carLeft(train.head, i) + 101 + j * 42, RAIL - 296 + 123, 40, 0.5 * on, "255, 200, 120");
      }
      c.restore();
    });
    overlays(ctx, t, lastCrowd || []);
  }

  // Partir de la gare : le trajet s'efface, ceux qu'on avait fait monter redeviennent visibles.
  function leave() {
    endTrip(true);
    for (const id of aboard.keys()) {
      const person = lastCrowd.find((p) => p.id === id);
      if (person) person.vanish = 0;
    }
    aboard.clear();
  }

  // ---------- La carte ----------
  // Monter dans le train : une sortie par le bas qui ne s'ouvre que pour moi, quand le trajet est fini. On descend
  // sur le quai de la Gare du Kafmonde.
  const TRAIN_EXIT = { side: "bottom", to: "gare", spawn: { x: 689, y: 536, d: -1 }, get y() { return trip.go ? -1e6 : 1e9; } };

  Maps.define({
    id: "armagare",
    name: "Gare d'Armadillo",
    art: { decor: "/assets/monde/armadillo-gare/gare.webp?v=1" },
    spawn: { x: P(80), y: P(GROUND) - 2, d: 1 },
    surfaces,
    climbs,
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
