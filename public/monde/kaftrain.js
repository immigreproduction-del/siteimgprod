/* Le kaftrain : le train de la ligne Kafville – Armadillo (ligne.js), le même dans les deux gares (maps/gare.js,
   maps/armagare.js). Une loco à vapeur verte, la KAF EXPRESS (K-01), et trois voitures KAFRAIL à lanterneau.
   Tout est décrit dans le repère de l'illustration de la Gare (1672 px de large, le rail de devant en RAIL_Y), le
   train allant vers la droite (head : le nez de la loco) ; chaque gare le pose chez elle (échelle, miroir au retour).
   Ce qui ne bouge pas (caisses, vitres, lettrages) est dessiné une fois en sprites ; ce qui bouge est tracé à chaque
   image : les roues qui tournent, les bielles, la crosse sur ses glissières et la coulisse, les portes qui
   coulissent sur l'intérieur éclairé, les voyageurs aux vitres (de vrais persos du Kafmonde), le mécanicien.
   On y trouve aussi les bouffées de vapeur (dessinées en nuages de BD, une fois par couleur), le coup de piston qui
   les rythme, et le compartiment de la scène du trajet (la fenêtre où défile le pays, la banquette où l'on est assis).
   La géométrie (longueurs, portes, fenêtres) n'a pas bougé : les horaires, les portes où l'on monte et les gens du
   quai tombent au même endroit qu'avant. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const sign = () => window.WorldMaps?.SIGN || '"Monde Oswald", Impact, sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const rand = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- La géométrie (px de la Gare) ----------
  const RAIL_Y = 858;
  const LOCO = 360;
  const CAR = 430;
  const GAP = 10;
  const CARS = 3;
  const LENGTH = LOCO + CARS * (CAR + GAP);
  const DOOR_AT = [110, 320];   // les deux portes de chaque voiture, depuis son bout gauche
  const DOOR_W = 64;
  const DOOR_Y = [600, 730];
  const WINDOWS = [[18, 64], [158, 204], [226, 272], [366, 412]];
  const WIN_Y = [604, 668];
  const carLeft = (head, i) => head - LOCO - (i + 1) * (CAR + GAP);
  const onLoco = (head, x) => head - LOCO + x;
  // Un px du train en px du monde : les persos (dessinés en px du monde) y sont ramenés à leur taille.
  const WORLD = 1280 / 1672;
  // La loco, depuis son arrière : la vitre de la cabine, les roues, la cheminée, le phare.
  const CAB = { x: 22, y: 600, w: 70, h: 56 };
  const DRIVERS = [136, 200, 264];
  const DRIVER_R = 31;
  const AXLE = RAIL_Y - DRIVER_R;
  const CRANK = 14;             // le rayon de la manivelle (où s'attache la bielle)
  const ROD = 70;               // la bielle motrice, de la crosse au bouton de manivelle du milieu
  const SLIDE_Y = 804;          // l'axe du cylindre et des glissières
  const LEAD = { x: 340, r: 16 };
  const TRAIL = { x: 50, r: 22 };
  const BOGIES = [70, CAR - 70];
  const WHEEL_R = 20;
  // Points de la loco (dans le repère du train, selon son nez) : où naissent la fumée, la vapeur, la lumière.
  const chimney = (head) => [onLoco(head, 328), 544];
  const cylinder = (head) => [onLoco(head, 300), 822];
  const lamp = (head) => [head + 4, 605];
  const valve = (head) => [onLoco(head, 140), 610];
  const whistle = (head) => [onLoco(head, 124), 588];
  // Un coup de piston tous les quarts de tour des roues motrices : la cheminée souffle à ce rythme.
  const CHUFF = (TAU * DRIVER_R) / 4;
  const chuffs = (head) => Math.floor(head / CHUFF);

  // ---------- Couleurs ----------
  const GREEN = "#2f6f5c";
  const GREEN_DARK = "#1f4e42";
  const GREEN_LIGHT = "#4f957c";
  const CREAM = "#f6e8c8";
  const GOLD = "#e9b949";
  const GOLD_DARK = "#a8761f";
  const BRASS = "#dcaa45";
  const RED = "#c4473a";
  const WINE = "#9c3530";
  const STEEL = "#3b3540";
  const FRAME = "#26212d";
  const SLATE = "#4a5363";
  const ROD_STEEL = "#cfc9d6";

  // ---------- Le dessin ----------
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  }
  function ink(c, fill, line = 3, color = INK) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = color;
      c.stroke();
    }
  }
  // Une bande de lumière ou d'ombre dans la dernière forme tracée (clip), en aplat : le modelé façon dessin animé.
  function bands(c, list) {
    c.save();
    c.clip();
    for (const [y, h, color] of list) {
      c.fillStyle = color;
      c.fillRect(-200, y, 1800, h);
    }
    c.restore();
  }
  // Une moulure en creux : un filet sombre en haut et à gauche, clair en bas et à droite.
  function molding(c, x, y, w, h, r, dark = "rgba(0, 0, 0, .3)", light = "rgba(255, 255, 255, .22)") {
    rr(c, x + 1.2, y + 1.2, w, h, r);
    c.lineWidth = 2;
    c.strokeStyle = light;
    c.stroke();
    rr(c, x, y, w, h, r);
    c.strokeStyle = dark;
    c.stroke();
  }
  function rivets(c, x1, x2, y, step, color = "rgba(0, 0, 0, .35)", r = 1.6) {
    c.fillStyle = color;
    for (let x = x1; x <= x2; x += step) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
  }

  const RES = 1.6;
  const TOP = 536;
  const BOTTOM = 860;
  const SPRITE_H = BOTTOM - TOP;
  const M = 10;                 // la marge des voitures (soufflets, tampons)
  const LM = 16;                // la marge de la loco derrière (toit de la cabine), devant : le chasse-pierres
  const LOCO_W = LOCO + LM + 52;
  function sprite(w, h, draw, backward = false) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * RES);
    canvas.height = Math.ceil(h * RES);
    const c = canvas.getContext("2d");
    c.scale(RES, RES);
    c.lineJoin = "round";
    c.lineCap = "round";
    // Le train du retour est dessiné retourné : ses inscriptions sont écrites à l'envers, pour se lire à l'endroit.
    if (backward) {
      for (const name of ["fillText", "strokeText"]) {
        const write = c[name].bind(c);
        c[name] = (text, x, y) => { c.save(); c.translate(x, y); c.scale(-1, 1); write(text, 0, 0); c.restore(); };
      }
    }
    draw(c);
    return canvas;
  }
  function lettering(c, text, x, y, size, fill, edge, shadow = "rgba(0, 0, 0, .35)") {
    c.font = `700 ${size}px ${sign()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.fillStyle = shadow;
    c.fillText(text, x + 1.5, y + 2);
    c.lineWidth = Math.max(3, size * 0.2);
    c.strokeStyle = edge;
    c.strokeText(text, x, y);
    c.fillStyle = fill;
    c.fillText(text, x, y);
  }
  // Un médaillon aux couleurs des Kafpoints : anneau doré, fond violet, le numéro de la voiture en or.
  function medallion(c, x, y, r, text) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    ink(c, GOLD, 2.5);
    c.beginPath();
    c.arc(x, y, r * 0.74, 0, TAU);
    ink(c, "#5b2bb5", 1.5);
    c.beginPath();
    c.arc(x - r * 0.18, y - r * 0.2, r * 0.36, Math.PI * 1.05, Math.PI * 1.6);
    c.lineWidth = 1.6;
    c.strokeStyle = "rgba(255, 255, 255, .45)";
    c.stroke();
    c.font = `700 ${r * 1.15}px ${sign()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#ffe14d";
    c.fillText(text, x, y + r * 0.06);
  }

  // ---------- Les voitures ----------
  // Une vitre : le haut arrondi, trouée (on voit à travers la voiture), puis le verre, les rideaux noués, le cadre.
  function windowGlass(c, x1, x2, y1, y2) {
    const w = x2 - x1;
    const h = y2 - y1;
    const shape = () => rr(c, x1, y1, w, h, [13, 13, 5, 5]);
    shape();
    const glass = c.createLinearGradient(0, y1, 0, y2);
    glass.addColorStop(0, "rgba(200, 232, 250, .2)");
    glass.addColorStop(1, "rgba(150, 200, 235, .06)");
    c.fillStyle = glass;
    c.fill();
    c.save();
    shape();
    c.clip();
    // Deux reflets en biais.
    c.fillStyle = "rgba(255, 255, 255, .26)";
    c.beginPath();
    c.moveTo(x1 + w * 0.18, y2);
    c.lineTo(x1 + w * 0.42, y2);
    c.lineTo(x2, y1 + h * 0.3);
    c.lineTo(x2, y1 + h * 0.02);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, .18)";
    c.beginPath();
    c.moveTo(x1 + w * 0.52, y2);
    c.lineTo(x1 + w * 0.6, y2);
    c.lineTo(x2, y1 + h * 0.58);
    c.lineTo(x2, y1 + h * 0.44);
    c.closePath();
    c.fill();
    // Les rideaux, de part et d'autre, noués à mi-hauteur, et leur cantonnière festonnée.
    for (const side of [-1, 1]) {
      const edge = side < 0 ? x1 : x2;
      c.beginPath();
      c.moveTo(edge, y1);
      c.lineTo(edge - side * 12, y1);
      c.quadraticCurveTo(edge - side * 9, y1 + h * 0.45, edge - side * 4, y1 + h * 0.58);
      c.quadraticCurveTo(edge - side * 10, y1 + h * 0.8, edge - side * 8, y2);
      c.lineTo(edge, y2);
      c.closePath();
      ink(c, "#b8433a", 1.6);
      c.strokeStyle = "rgba(60, 10, 10, .4)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(edge - side * 6, y1 + 4);
      c.quadraticCurveTo(edge - side * 5, y1 + h * 0.35, edge - side * 3, y1 + h * 0.56);
      c.stroke();
      c.beginPath();
      c.arc(edge - side * 4.5, y1 + h * 0.58, 2.2, 0, TAU);
      ink(c, GOLD, 1);
    }
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y1);
    c.lineTo(x2, y1 + 6);
    for (let i = 3; i >= 0; i -= 1) c.quadraticCurveTo(x1 + w * (i + 0.5) / 4, y1 + 11, x1 + w * i / 4, y1 + 6);
    c.closePath();
    ink(c, "#a83a32", 1.4);
    c.restore();
    // Le cadre : l'encre, puis une baguette de laiton tout autour.
    shape();
    c.lineWidth = 3.6;
    c.strokeStyle = INK;
    c.stroke();
    rr(c, x1 - 4, y1 - 4, w + 8, h + 8, [16, 16, 7, 7]);
    c.lineWidth = 2.4;
    c.strokeStyle = "#c39a55";
    c.stroke();
    rr(c, x1 - 5.5, y1 - 5.5, w + 11, h + 11, [17, 17, 8, 8]);
    c.lineWidth = 1;
    c.strokeStyle = "rgba(60, 30, 10, .45)";
    c.stroke();
  }

  function carSprite(index, backward) {
    return sprite(CAR + M * 2, SPRITE_H, (c) => {
      c.translate(M, -TOP);
      // Le châssis : longeron, tendeurs en V et leurs poinçons, coffres, cylindre de frein.
      rr(c, 6, 752, CAR - 12, 20, 3);
      ink(c, FRAME, 2.4);
      c.strokeStyle = "#5c5566";
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(118, 770);
      c.lineTo(170, 796);
      c.lineTo(262, 796);
      c.lineTo(314, 770);
      c.stroke();
      c.strokeStyle = INK;
      c.lineWidth = 1;
      c.stroke();
      for (const x of [170, 262]) {
        c.fillStyle = "#4a4352";
        c.fillRect(x - 2, 770, 4, 26);
      }
      for (const [x, w, h] of [[184, 58, 20], [250, 30, 16]]) {
        rr(c, x, 772, w, h, 3);
        ink(c, "#3a3442", 2);
        c.fillStyle = "rgba(255, 255, 255, .12)";
        c.fillRect(x + 3, 774, w - 6, 3);
      }
      c.beginPath();
      c.arc(150, 782, 9, 0, TAU);
      ink(c, "#3a3442", 2);
      // Les bogies : longerons, ressorts à lames, boîtes d'essieu (les roues tournent derrière, à part).
      for (const bx of BOGIES) {
        rr(c, bx - 18, 772, 36, 18, 3);
        ink(c, "#2f2a36", 2);
        // Le ressort : des lames empilées, la plus longue en bas.
        for (let k = 0; k < 4; k += 1) {
          const half = 14 + k * 5;
          c.beginPath();
          c.moveTo(bx - half, 796 + k * 3);
          c.quadraticCurveTo(bx, 803 + k * 3, bx + half, 796 + k * 3);
          c.lineWidth = 2.6;
          c.strokeStyle = k % 2 ? "#5d5666" : "#4a4352";
          c.stroke();
        }
        c.beginPath();
        c.moveTo(bx - 56, 816);
        c.lineTo(bx - 46, 806);
        c.lineTo(bx + 46, 806);
        c.lineTo(bx + 56, 816);
        c.lineTo(bx + 50, 822);
        c.lineTo(bx - 50, 822);
        c.closePath();
        ink(c, STEEL, 2.5);
        c.fillStyle = "rgba(255, 255, 255, .14)";
        c.fillRect(bx - 44, 808, 88, 3);
        for (const wx of [-30, 30]) {
          rr(c, bx + wx - 7, 816, 14, 18, 3);
          ink(c, "#b78a35", 2);
          c.fillStyle = "rgba(255, 255, 255, .3)";
          c.fillRect(bx + wx - 4, 819, 3, 11);
        }
      }
      // Les soufflets d'intercirculation et les tampons, aux deux bouts.
      for (const [x, side] of [[0, -1], [CAR, 1]]) {
        rr(c, side < 0 ? x - 7 : x, 604, 7, 128, 2);
        ink(c, "#2b2630", 1.6);
        c.strokeStyle = "rgba(255, 255, 255, .16)";
        c.lineWidth = 1;
        for (let k = 1; k < 3; k += 1) {
          c.beginPath();
          c.moveTo(x + side * k * 2.4, 608);
          c.lineTo(x + side * k * 2.4, 728);
          c.stroke();
        }
        for (const by of [758]) {
          rr(c, side < 0 ? x - 6 : x, by - 3, 6, 6, 1);
          ink(c, "#4a4352", 1.2);
          rr(c, side < 0 ? x - 9 : x + 5, by - 7, 4, 14, 2);
          ink(c, "#8d8698", 1.2);
        }
      }
      // Le toit bombé et son lanterneau à petites vitres ; deux cheminées de lampe.
      c.beginPath();
      c.moveTo(-2, 598);
      c.quadraticCurveTo(0, 578, 26, 574);
      c.lineTo(CAR - 26, 574);
      c.quadraticCurveTo(CAR, 578, CAR + 2, 598);
      c.closePath();
      ink(c, SLATE, 3);
      c.beginPath();
      c.moveTo(-2, 598);
      c.quadraticCurveTo(0, 578, 26, 574);
      c.lineTo(CAR - 26, 574);
      c.quadraticCurveTo(CAR, 578, CAR + 2, 598);
      c.closePath();
      bands(c, [[575, 6, "rgba(255, 255, 255, .2)"], [591, 8, "rgba(0, 0, 0, .25)"]]);
      c.beginPath();
      c.moveTo(34, 576);
      c.lineTo(42, 556);
      c.lineTo(CAR - 42, 556);
      c.lineTo(CAR - 34, 576);
      c.closePath();
      ink(c, "#5b6576", 2.6);
      for (let x = 56; x < CAR - 60; x += 28) {
        rr(c, x, 561, 16, 9, 2);
        ink(c, "#24334a", 1.4);
        c.fillStyle = "rgba(190, 225, 250, .5)";
        c.fillRect(x + 2, 562.5, 4, 3);
      }
      rr(c, 36, 549, CAR - 72, 9, 4);
      ink(c, "#3c4452", 2.4);
      c.fillStyle = "rgba(255, 255, 255, .22)";
      c.fillRect(42, 550.5, CAR - 84, 2);
      for (const x of [120, 310]) {
        rr(c, x - 6, 539, 12, 12, 2);
        ink(c, "#2c2833", 1.8);
        rr(c, x - 9, 536, 18, 5, 2);
        ink(c, "#3c4452", 1.6);
      }
      // La caisse : crème autour des vitres, filet d'or, vert en bas ; le modelé en aplats.
      const body = () => rr(c, 0, 592, CAR, 164, [10, 10, 5, 5]);
      body();
      c.fillStyle = GREEN;
      c.fill();
      c.save();
      body();
      c.clip();
      c.fillStyle = CREAM;
      c.fillRect(0, 592, CAR, 92);
      c.fillStyle = "rgba(120, 70, 30, .2)";
      c.fillRect(0, 592, CAR, 12);
      c.fillStyle = "rgba(255, 255, 255, .45)";
      c.fillRect(0, 605, CAR, 3);
      c.fillStyle = "rgba(150, 100, 50, .14)";
      c.fillRect(0, 672, CAR, 12);
      c.fillStyle = GOLD;
      c.fillRect(0, 682, CAR, 6);
      c.fillStyle = GOLD_DARK;
      c.fillRect(0, 687, CAR, 1.5);
      c.fillStyle = "rgba(255, 255, 255, .16)";
      c.fillRect(0, 689, CAR, 5);
      c.fillStyle = "rgba(0, 0, 0, .22)";
      c.fillRect(0, 740, CAR, 16);
      c.fillStyle = GOLD;
      c.fillRect(0, 598, CAR, 2);
      c.restore();
      // Les panneaux en creux du bas de caisse.
      for (const [x, w] of [[8, 64], [152, 126], [358, 64]]) molding(c, x, 696, w, 40, 5, "rgba(0, 0, 0, .35)", "rgba(160, 230, 200, .25)");
      rivets(c, 6, CAR - 6, 749, 14, "rgba(0, 0, 0, .3)", 1.5);
      body();
      c.lineWidth = 3.6;
      c.strokeStyle = INK;
      c.stroke();
      // Les vitres et les portes : trouées.
      // Trouées pour de bon : l'effacement prend l'opacité du remplissage.
      c.fillStyle = "#000";
      c.globalCompositeOperation = "destination-out";
      for (const [x1, x2] of WINDOWS) {
        rr(c, x1, WIN_Y[0], x2 - x1, WIN_Y[1] - WIN_Y[0], [13, 13, 5, 5]);
        c.fill();
      }
      for (const dx of DOOR_AT) c.fillRect(dx - DOOR_W / 2, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
      c.globalCompositeOperation = "source-over";
      for (const [x1, x2] of WINDOWS) windowGlass(c, x1, x2, WIN_Y[0], WIN_Y[1]);
      // L'encadrement des portes, leur lampe, les mains courantes, les marchepieds.
      for (const dx of DOOR_AT) {
        const x0 = dx - DOOR_W / 2;
        c.lineWidth = 4;
        c.strokeStyle = INK;
        c.strokeRect(x0, DOOR_Y[0], DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
        c.lineWidth = 1.6;
        c.strokeStyle = "rgba(255, 255, 255, .35)";
        c.strokeRect(x0 - 3, DOOR_Y[0] - 3, DOOR_W + 6, DOOR_Y[1] - DOOR_Y[0] + 3);
        for (const side of [-1, 1]) {
          const hx = dx + side * (DOOR_W / 2 + 7);
          c.lineWidth = 4.4;
          c.strokeStyle = INK;
          c.beginPath();
          c.moveTo(hx, 636);
          c.lineTo(hx, 716);
          c.stroke();
          c.lineWidth = 2.6;
          c.strokeStyle = BRASS;
          c.stroke();
          for (const hy of [636, 716]) {
            c.beginPath();
            c.arc(hx, hy, 2.6, 0, TAU);
            ink(c, BRASS, 1.2);
          }
        }
        rr(c, x0 - 5, 729, DOOR_W + 10, 10, 3);
        ink(c, "#4a4452", 2.4);
        c.fillStyle = "rgba(255, 255, 255, .2)";
        c.fillRect(x0 - 2, 731, DOOR_W + 4, 2);
        // Le second marchepied, sous la caisse, sur ses deux pattes.
        c.strokeStyle = INK;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(x0 + 8, 756);
        c.lineTo(x0 + 8, 770);
        c.moveTo(x0 + DOOR_W - 8, 756);
        c.lineTo(x0 + DOOR_W - 8, 770);
        c.stroke();
        rr(c, x0 + 2, 768, DOOR_W - 4, 6, 2);
        ink(c, "#4a4452", 2);
      }
      // KAFRAIL et le numéro de la voiture, dans ses médaillons.
      lettering(c, "KAFRAIL", 215, 716, 24, GOLD, GREEN_DARK);
      for (const nx of [40, CAR - 40]) medallion(c, nx, 716, 14, String(index + 1));
    }, backward);
  }

  // Ce qu'on voit par une porte ouverte : le vestibule, un couloir court à travers la voiture, éclairé d'en haut,
  // jusqu'à la porte d'en face, côté quai (FAR, plus petite : plus loin). Elle s'ouvre avec celle-ci ; le vestibule y
  // est percé, si bien qu'on y voit le vrai quai que la gare a peint derrière le train (ses planches, le bas de la
  // gare, les gens qui attendent), à la lumière de son heure.
  const FAR = { x: 14, y: 12, w: DOOR_W - 28, h: DOOR_Y[1] - DOOR_Y[0] - 30 };
  function doorwaySprite() {
    const w = DOOR_W;
    const h = DOOR_Y[1] - DOOR_Y[0];
    const fx = FAR.x;
    const fy = FAR.y;
    const fx2 = FAR.x + FAR.w;
    const fy2 = FAR.y + FAR.h;
    return sprite(w, h, (c) => {
      const face = (points, fill) => {
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      };
      // Le plafond (sous la lampe), les deux murs (celui de droite dans l'ombre), le plancher.
      face([[0, 0], [w, 0], [fx2, fy], [fx, fy]], "#a06c40");
      face([[0, 0], [fx, fy], [fx, fy2], [0, h]], "#74482a");
      face([[w, 0], [fx2, fy], [fx2, fy2], [w, h]], "#5a3820");
      face([[0, h], [fx, fy2], [fx2, fy2], [w, h]], "#3c2416");
      // Les lambris : une cimaise qui file vers la porte d'en face, les lames du plancher.
      c.lineWidth = 1.2;
      c.strokeStyle = "rgba(30, 14, 8, .45)";
      c.beginPath();
      for (const k of [0.42, 0.62]) {
        c.moveTo(0, h * k);
        c.lineTo(fx, fy + (fy2 - fy) * k);
        c.moveTo(w, h * k);
        c.lineTo(fx2, fy + (fy2 - fy) * k);
      }
      for (const k of [0.25, 0.5, 0.75]) {
        c.moveTo(w * k, h);
        c.lineTo(fx + FAR.w * k, fy2);
      }
      c.stroke();
      // La lumière du quai qui entre par la porte d'en face et s'étale sur le plancher.
      const spill = c.createLinearGradient(0, fy2, 0, h);
      spill.addColorStop(0, "rgba(255, 238, 205, .3)");
      spill.addColorStop(1, "rgba(255, 238, 205, 0)");
      face([[fx, fy2], [fx2, fy2], [w - 6, h], [6, h]], spill);
      // Le chambranle de la porte d'en face, et son seuil de laiton.
      c.strokeStyle = "#4a2a1a";
      c.lineWidth = 5;
      c.strokeRect(fx - 1.5, fy - 1.5, FAR.w + 3, FAR.h + 3);
      c.fillStyle = BRASS;
      c.fillRect(fx - 3, fy2, FAR.w + 6, 2.5);
      // La barre d'appui de laiton, contre le mur de gauche.
      c.lineWidth = 5;
      c.strokeStyle = INK;
      c.beginPath();
      c.moveTo(6, 8);
      c.lineTo(6, h - 10);
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = BRASS;
      c.stroke();
      // La lampe du plafond, et sa lumière chaude.
      const lampGlow = c.createRadialGradient(w / 2, 2, 2, w / 2, 2, 60);
      lampGlow.addColorStop(0, "rgba(255, 236, 170, .95)");
      lampGlow.addColorStop(0.3, "rgba(255, 200, 120, .4)");
      lampGlow.addColorStop(1, "rgba(255, 180, 100, 0)");
      c.fillStyle = lampGlow;
      c.fillRect(0, 0, w, 62);
      // Percée : là, on voit ce qu'il y a derrière le train (aplat opaque, pour que la découpe soit franche).
      c.globalCompositeOperation = "destination-out";
      c.fillStyle = "#000";
      c.fillRect(fx, fy, FAR.w, FAR.h);
      c.globalCompositeOperation = "source-over";
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.strokeRect(fx, fy, FAR.w, FAR.h);
      rr(c, w / 2 - 7, 0, 14, 6, [0, 0, 6, 6]);
      ink(c, "#fff3c0", 1.2);
      // L'épaisseur de la caisse, dans l'ombre, de part et d'autre.
      c.fillStyle = "rgba(0, 0, 0, .35)";
      c.fillRect(0, 0, 4, h);
      c.fillRect(w - 4, 0, 4, h);
    });
  }
  // Un battant de la porte d'en face, vu de l'intérieur (dans l'ombre du vestibule) : sa vitre laisse voir le quai.
  function farLeafSprite() {
    const w = FAR.w / 2;
    const h = FAR.h;
    return sprite(w, h, (c) => {
      rr(c, 0.8, 0.8, w - 1.6, h - 1.6, 2);
      ink(c, "#7a2b26", 1.6);
      rr(c, 0.8, 0.8, w - 1.6, h - 1.6, 2);
      bands(c, [[h - 10, 10, "rgba(0, 0, 0, .25)"]]);
      c.fillStyle = "rgba(255, 255, 255, .12)";
      c.fillRect(2.5, 3, 2, h - 8);
      // La vitre : percée, puis un verre à peine bleuté et un reflet.
      rr(c, 4, 8, w - 8, 34, [6, 6, 2, 2]);
      c.globalCompositeOperation = "destination-out";
      c.fillStyle = "#000";
      c.fill();
      c.globalCompositeOperation = "source-over";
      c.fillStyle = "rgba(190, 225, 250, .28)";
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = "rgba(20, 8, 6, .8)";
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, .4)";
      c.fillRect(6, 11, 2, 24);
      molding(c, 4, 52, w - 8, 36, 2, "rgba(0, 0, 0, .35)", "rgba(255, 190, 170, .18)");
      rr(c, w - 5, 46, 3, 14, 1.5);
      ink(c, BRASS, 1);
    });
  }
  // Une porte ouverte (open : 0 fermée, 1 ouverte) : le vestibule, et la porte d'en face qui s'ouvre avec elle.
  function doorway(c, sp, x, y, open) {
    c.drawImage(sp.doorway, x - DOOR_W / 2, y, DOOR_W, DOOR_Y[1] - DOOR_Y[0]);
    if (open >= 1) return;
    const half = FAR.w / 2;
    const slide = open * (half - 1);
    const fx = x - DOOR_W / 2 + FAR.x;
    c.save();
    c.beginPath();
    c.rect(fx, y + FAR.y, FAR.w, FAR.h);
    c.clip();
    c.drawImage(sp.farLeaf, fx - slide, y + FAR.y, half, FAR.h);
    c.translate(fx + FAR.w + slide, y + FAR.y);
    c.scale(-1, 1);
    c.drawImage(sp.farLeaf, 0, 0, half, FAR.h);
    c.restore();
  }
  // Un battant de porte (celui de gauche ; celui de droite est le même, retourné) : bordeaux, sa vitre, sa poignée.
  function leafSprite() {
    const w = DOOR_W / 2;
    const h = DOOR_Y[1] - DOOR_Y[0];
    return sprite(w, h, (c) => {
      rr(c, 1, 1.5, w - 2, h - 3, 3);
      ink(c, WINE, 2.4);
      rr(c, 1, 1.5, w - 2, h - 3, 3);
      bands(c, [[0, 5, "rgba(255, 255, 255, .22)"], [h - 14, 14, "rgba(0, 0, 0, .22)"]]);
      c.fillStyle = "rgba(255, 255, 255, .14)";
      c.fillRect(3, 4, 3, h - 10);
      rr(c, 6, 12, w - 12, 44, [9, 9, 3, 3]);
      ink(c, "rgba(185, 225, 250, .62)", 2);
      c.save();
      rr(c, 6, 12, w - 12, 44, [9, 9, 3, 3]);
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, .45)";
      c.beginPath();
      c.moveTo(8, 56);
      c.lineTo(14, 56);
      c.lineTo(w - 6, 26);
      c.lineTo(w - 6, 16);
      c.closePath();
      c.fill();
      c.restore();
      molding(c, 6, 68, w - 12, 48, 3, "rgba(0, 0, 0, .35)", "rgba(255, 200, 180, .25)");
      rr(c, w - 7, 60, 4, 22, 2);
      ink(c, BRASS, 1.4);
    });
  }

  // ---------- La loco ----------
  function locoSprite(backward) {
    return sprite(LOCO_W, SPRITE_H, (c) => {
      c.translate(LM, -TOP);
      // Les longerons, derrière les roues, ajourés ; les sabots de frein contre les roues motrices.
      rr(c, 16, 742, 334, 56, 4);
      ink(c, "#3a3442", 2.4);
      c.fillStyle = "rgba(255, 255, 255, .12)";
      c.fillRect(20, 745, 326, 3);
      for (const [x, w] of [[84, 34], [164, 16], [228, 12]]) {
        rr(c, x, 758, w, 26, 7);
        ink(c, "#1d1924", 1.6);
        c.fillStyle = "rgba(255, 255, 255, .14)";
        c.fillRect(x + 4, 781, w - 8, 2);
      }
      rivets(c, 22, 344, 752, 12, "rgba(255, 255, 255, .22)", 1.3);
      rivets(c, 22, 344, 792, 12, "rgba(0, 0, 0, .35)", 1.3);
      for (const x of DRIVERS) {
        rr(c, x - DRIVER_R - 9, AXLE - 12, 7, 24, 3);
        ink(c, "#4a4352", 1.6);
        c.strokeStyle = INK;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(x - DRIVER_R - 5, AXLE - 12);
        c.lineTo(x - DRIVER_R - 2, 796);
        c.stroke();
      }
      // Le chasse-pierres et la traverse, ses tampons et son crochet.
      c.beginPath();
      c.moveTo(350, 762);
      c.lineTo(406, 846);
      c.lineTo(350, 846);
      c.closePath();
      ink(c, RED, 3);
      c.save();
      c.beginPath();
      c.moveTo(350, 762);
      c.lineTo(406, 846);
      c.lineTo(350, 846);
      c.closePath();
      c.clip();
      c.strokeStyle = "#7e2a22";
      c.lineWidth = 3;
      for (let i = 1; i < 6; i += 1) {
        c.beginPath();
        c.moveTo(350 + i * 9.5, 760);
        c.lineTo(350 + i * 9.5, 850);
        c.stroke();
      }
      c.fillStyle = "rgba(255, 255, 255, .2)";
      c.fillRect(350, 762, 5, 90);
      c.restore();
      rr(c, 350, 724, 24, 40, 3);
      ink(c, RED, 2.8);
      c.fillStyle = "rgba(255, 255, 255, .25)";
      c.fillRect(353, 727, 18, 4);
      for (const by of [734, 754]) {
        rr(c, 374, by - 4, 9, 8, 2);
        ink(c, "#4a4352", 1.6);
        rr(c, 382, by - 8, 5, 16, 2);
        ink(c, "#9a93a5", 1.6);
      }
      // Le marchepied et sa main courante, la passerelle, la jupe verte filetée d'or.
      rr(c, 108, 724, 246, 9, 2);
      ink(c, "#3a3442", 2.4);
      rr(c, 108, 733, 244, 24, [2, 2, 6, 6]);
      ink(c, GREEN_DARK, 2.4);
      c.fillStyle = GOLD;
      c.fillRect(110, 736, 240, 2);
      c.fillStyle = "rgba(0, 0, 0, .25)";
      c.fillRect(110, 750, 240, 6);
      rivets(c, 118, 344, 745, 16, "rgba(255, 255, 255, .25)", 1.3);
      // Le cylindre, sa boîte à tiroir, ses couvercles boulonnés, ses purgeurs.
      rr(c, 294, 768, 54, 20, 4);
      ink(c, GREEN_DARK, 2.6);
      c.fillStyle = "rgba(255, 255, 255, .18)";
      c.fillRect(298, 770, 46, 3);
      rr(c, 290, 786, 62, 36, 9);
      ink(c, GREEN, 3);
      rr(c, 290, 786, 62, 36, 9);
      bands(c, [[788, 6, "rgba(255, 255, 255, .25)"], [812, 10, "rgba(0, 0, 0, .25)"]]);
      for (const cx of [292, 349]) {
        rr(c, cx - 4, 784, 8, 40, 3);
        ink(c, BRASS, 2);
        rivets(c, cx, cx, 790, 1, "rgba(80, 40, 0, .6)", 1.2);
        rivets(c, cx, cx, 818, 1, "rgba(80, 40, 0, .6)", 1.2);
      }
      c.strokeStyle = INK;
      c.lineWidth = 2;
      for (const px of [304, 336]) {
        c.beginPath();
        c.moveTo(px, 822);
        c.lineTo(px - 3, 830);
        c.stroke();
      }
      // Les glissières de la crosse, et le support où elles s'arrêtent.
      for (const gy of [SLIDE_Y - 7, SLIDE_Y + 7]) {
        rr(c, 244, gy - 2, 48, 4, 2);
        ink(c, "#b9b3c4", 1.2);
      }
      rr(c, 238, 772, 8, 46, 2);
      ink(c, "#3a3442", 1.8);
      // La cabine : son toit, la vitre du mécanicien (trouée) et son pare-soleil, sa plaque K-01, ses mains courantes.
      const cab = () => rr(c, 2, 588, 116, 168, [6, 6, 3, 3]);
      cab();
      c.fillStyle = GREEN;
      c.fill();
      cab();
      bands(c, [[588, 7, "rgba(255, 255, 255, .2)"], [596, 10, "rgba(0, 0, 0, .14)"], [738, 18, "rgba(0, 0, 0, .22)"]]);
      c.fillStyle = "rgba(255, 255, 255, .1)";
      c.fillRect(6, 600, 5, 150);
      cab();
      c.lineWidth = 3.4;
      c.strokeStyle = INK;
      c.stroke();
      molding(c, 12, 670, 96, 72, 5, "rgba(0, 0, 0, .35)", "rgba(160, 230, 200, .25)");
      c.strokeStyle = GOLD;
      c.lineWidth = 1.6;
      rr(c, 16, 674, 88, 64, 4);
      c.stroke();
      // Trouées pour de bon : l'effacement prend l'opacité du remplissage.
      c.fillStyle = "#000";
      c.globalCompositeOperation = "destination-out";
      rr(c, CAB.x, CAB.y, CAB.w, CAB.h, [16, 16, 5, 5]);
      c.fill();
      c.globalCompositeOperation = "source-over";
      rr(c, CAB.x, CAB.y, CAB.w, CAB.h, [16, 16, 5, 5]);
      c.fillStyle = "rgba(185, 225, 250, .07)";
      c.fill();
      c.save();
      rr(c, CAB.x, CAB.y, CAB.w, CAB.h, [16, 16, 5, 5]);
      c.clip();
      // Un reflet dans le coin, pas en travers du mécanicien.
      c.fillStyle = "rgba(255, 255, 255, .3)";
      c.beginPath();
      c.moveTo(CAB.x + CAB.w - 30, CAB.y);
      c.lineTo(CAB.x + CAB.w - 18, CAB.y);
      c.lineTo(CAB.x + CAB.w, CAB.y + 18);
      c.lineTo(CAB.x + CAB.w, CAB.y + 30);
      c.closePath();
      c.fill();
      c.restore();
      c.lineWidth = 3.6;
      c.strokeStyle = INK;
      c.stroke();
      rr(c, CAB.x - 4, CAB.y - 4, CAB.w + 8, CAB.h + 8, [19, 19, 8, 8]);
      c.lineWidth = 2.4;
      c.strokeStyle = "#c39a55";
      c.stroke();
      rr(c, 14, 592, 86, 6, 2);
      ink(c, "#3a3442", 1.6);
      rr(c, 30, 700, 58, 26, 5);
      ink(c, BRASS, 2.5);
      c.fillStyle = "rgba(255, 255, 255, .35)";
      c.fillRect(34, 703, 50, 3);
      lettering(c, "K-01", 59, 714, 17, "#3a2210", "rgba(255, 240, 200, .6)", "rgba(0, 0, 0, 0)");
      for (const hx of [4, 116]) {
        c.lineWidth = 4;
        c.strokeStyle = INK;
        c.beginPath();
        c.moveTo(hx, 612);
        c.lineTo(hx, 742);
        c.stroke();
        c.lineWidth = 2.2;
        c.strokeStyle = BRASS;
        c.stroke();
      }
      c.beginPath();
      c.moveTo(-10, 594);
      c.lineTo(-10, 586);
      c.quadraticCurveTo(-6, 572, 14, 570);
      c.lineTo(108, 570);
      c.quadraticCurveTo(128, 572, 132, 586);
      c.lineTo(132, 594);
      c.closePath();
      ink(c, "#3e3644", 3);
      c.fillStyle = "rgba(255, 255, 255, .18)";
      c.fillRect(0, 573, 110, 4);
      // Les marches de la cabine.
      for (const sy of [760, 774]) {
        rr(c, 8, sy, 22, 5, 1.5);
        ink(c, "#4a4352", 1.6);
      }
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(10, 756);
      c.lineTo(10, 779);
      c.moveTo(28, 756);
      c.lineTo(28, 779);
      c.stroke();
      // La chaudière : un cylindre vert, son reflet, son ombre, ses cerclages de laiton, sa main courante.
      const boiler = () => rr(c, 112, 628, 194, 98, [24, 0, 0, 24]);
      boiler();
      ink(c, GREEN, 3.4);
      boiler();
      bands(c, [[630, 16, "rgba(140, 220, 190, .28)"], [637, 3, "rgba(255, 255, 255, .45)"], [700, 26, "rgba(0, 0, 0, .24)"]]);
      for (const bx of [154, 198, 242, 284]) {
        rr(c, bx - 3, 629, 7, 96, 2);
        ink(c, BRASS, 1.4, "rgba(80, 40, 0, .7)");
        c.fillStyle = "rgba(255, 255, 255, .55)";
        c.fillRect(bx - 1.5, 634, 2, 10);
      }
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(120, 662);
      c.lineTo(302, 662);
      c.stroke();
      c.strokeStyle = BRASS;
      c.lineWidth = 2;
      c.stroke();
      for (let x = 128; x < 300; x += 44) {
        c.beginPath();
        c.arc(x, 662, 2.6, 0, TAU);
        ink(c, BRASS, 1.2);
      }
      // Le tuyau de l'injecteur, sous la chaudière.
      c.strokeStyle = INK;
      c.lineWidth = 4.4;
      c.beginPath();
      c.moveTo(118, 716);
      c.lineTo(290, 716);
      c.quadraticCurveTo(298, 716, 298, 724);
      c.stroke();
      c.strokeStyle = "#c98a3a";
      c.lineWidth = 2.4;
      c.stroke();
      // La plaque KAF EXPRESS, sur la passerelle.
      rr(c, 158, 688, 112, 24, 6);
      ink(c, BRASS, 2.5);
      c.fillStyle = "rgba(255, 255, 255, .35)";
      c.fillRect(162, 691, 104, 3);
      lettering(c, "KAF EXPRESS", 214, 701, 14, "#5a2a1e", "rgba(255, 240, 200, .5)", "rgba(0, 0, 0, 0)");
      // La boîte à fumée : noire, sa couronne de rivets, sa porte, sa charnière, le jeton K du Kafmonde.
      const box = () => rr(c, 298, 620, 56, 114, [10, 14, 14, 10]);
      box();
      ink(c, "#2c2833", 3.4);
      box();
      bands(c, [[622, 12, "rgba(255, 255, 255, .14)"], [626, 3, "rgba(255, 255, 255, .3)"], [708, 26, "rgba(0, 0, 0, .3)"]]);
      c.fillStyle = "#3b3644";
      c.fillRect(346, 624, 6, 106);
      rivets(c, 302, 302, 632, 1, "rgba(255, 255, 255, .3)", 1.4);
      for (let y = 632; y < 726; y += 12) rivets(c, 303, 303, y, 1, "rgba(255, 255, 255, .28)", 1.4);
      rr(c, 352, 630, 8, 94, 4);
      ink(c, "#34303d", 2);
      rr(c, 350, 672, 16, 6, 2);
      ink(c, "#9a93a5", 1.4);
      c.beginPath();
      c.arc(328, 690, 11, 0, TAU);
      ink(c, "#ffd32e", 2);
      c.beginPath();
      c.arc(328, 690, 8, 0, TAU);
      c.fillStyle = "#5b2bb5";
      c.fill();
      c.font = `900 11px ${sign()}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#ffe14d";
      c.fillText("K", 328, 690.5);
      // La cheminée : une haute trompe évasée, son collet de cuivre, sa bouche noire.
      const stack = () => {
        c.beginPath();
        c.moveTo(308, 624);
        c.quadraticCurveTo(318, 620, 318, 606);
        c.lineTo(318, 580);
        c.quadraticCurveTo(316, 562, 302, 552);
        c.lineTo(354, 552);
        c.quadraticCurveTo(340, 562, 338, 580);
        c.lineTo(338, 606);
        c.quadraticCurveTo(338, 620, 348, 624);
        c.closePath();
      };
      stack();
      ink(c, "#2c2833", 3.2);
      stack();
      c.save();
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, .2)";
      c.fillRect(321, 552, 4, 72);
      c.fillStyle = "rgba(0, 0, 0, .3)";
      c.fillRect(332, 552, 8, 72);
      c.restore();
      rr(c, 314, 598, 28, 6, 2);
      ink(c, "#c8803a", 1.8);
      rr(c, 298, 543, 60, 11, 5);
      ink(c, "#c8803a", 2.8);
      c.fillStyle = "rgba(255, 230, 190, .55)";
      c.fillRect(303, 545, 46, 2.4);
      c.beginPath();
      c.ellipse(328, 544, 25, 3.6, 0, 0, TAU);
      c.fillStyle = "#15111a";
      c.fill();
      // Le dôme de vapeur et le dôme à sable, en laiton et en vert ; la cloche ; les soupapes ; le sifflet.
      c.beginPath();
      c.moveTo(190, 632);
      c.quadraticCurveTo(196, 626, 197, 610);
      c.quadraticCurveTo(198, 596, 214, 595);
      c.quadraticCurveTo(230, 596, 231, 610);
      c.quadraticCurveTo(232, 626, 238, 632);
      c.closePath();
      ink(c, BRASS, 3);
      c.fillStyle = "rgba(255, 245, 210, .55)";
      c.beginPath();
      c.ellipse(205, 607, 3, 8, 0.15, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(120, 70, 0, .3)";
      c.fillRect(224, 606, 6, 22);
      rr(c, 208, 589, 12, 7, 2);
      ink(c, "#b98a35", 1.6);
      c.beginPath();
      c.moveTo(154, 632);
      c.quadraticCurveTo(159, 627, 159, 616);
      c.quadraticCurveTo(160, 608, 168, 607);
      c.quadraticCurveTo(176, 608, 177, 616);
      c.quadraticCurveTo(177, 627, 182, 632);
      c.closePath();
      ink(c, GREEN, 2.6);
      rr(c, 160, 604, 16, 6, 2);
      ink(c, BRASS, 1.6);
      for (const sx of [262, 272]) {
        c.fillStyle = INK;
        c.fillRect(sx - 1.5, 612, 3, 18);
      }
      c.beginPath();
      c.moveTo(258, 614);
      c.lineTo(276, 614);
      c.stroke();
      c.beginPath();
      c.moveTo(267, 600);
      c.quadraticCurveTo(259, 601, 258, 612);
      c.lineTo(255, 618);
      c.lineTo(279, 618);
      c.lineTo(276, 612);
      c.quadraticCurveTo(275, 601, 267, 600);
      c.closePath();
      ink(c, BRASS, 2);
      c.fillStyle = "rgba(255, 245, 210, .6)";
      c.fillRect(262, 604, 2, 10);
      for (const vx of [136, 144]) {
        rr(c, vx - 3, 614, 6, 16, 2);
        ink(c, BRASS, 1.4);
      }
      c.lineWidth = 3;
      c.strokeStyle = INK;
      c.beginPath();
      c.moveTo(124, 630);
      c.lineTo(124, 606);
      c.stroke();
      c.lineWidth = 1.6;
      c.strokeStyle = BRASS;
      c.stroke();
      rr(c, 119, 590, 10, 18, [5, 5, 2, 2]);
      ink(c, BRASS, 1.8);
      // Le phare : une lanterne carrée, son toit et sa cheminée, la grosse lentille devant.
      rr(c, 334, 592, 26, 28, 3);
      ink(c, "#2c2833", 2.6);
      c.fillStyle = "rgba(255, 255, 255, .18)";
      c.fillRect(337, 595, 4, 22);
      rr(c, 331, 586, 32, 8, [5, 5, 1, 1]);
      ink(c, "#3b3644", 2.2);
      rr(c, 343, 578, 8, 9, 2);
      ink(c, "#2c2833", 1.8);
      rr(c, 356, 593, 10, 26, 5);
      ink(c, BRASS, 2);
      c.beginPath();
      c.ellipse(364, 606, 4, 11, 0, 0, TAU);
      ink(c, "#fff3c0", 1.6);
      c.fillStyle = "rgba(255, 255, 255, .8)";
      c.fillRect(363, 598, 2, 6);
      rr(c, 336, 620, 22, 6, 2);
      ink(c, "#3b3644", 1.6);
    }, backward);
  }

  // Les roues : le corps qui tourne (rayons, contrepoids des motrices, moyeu) et, par-dessus, le bandage et son reflet,
  // qui ne tournent pas (la lumière vient toujours d'en haut à gauche). À grande vitesse, les rayons se brouillent.
  function wheelSprites(r, color, spokes, weight) {
    const s = r * 2 + 8;
    const o = s / 2;
    const turning = (blur) => sprite(s, s, (c) => {
      c.translate(o, o);
      c.beginPath();
      c.arc(0, 0, r - 3, 0, TAU);
      c.fillStyle = color;
      c.fill();
      if (blur) {
        for (const [k, a] of [[0.82, 0.28], [0.55, 0.22]]) {
          c.beginPath();
          c.arc(0, 0, r * k, 0, TAU);
          c.lineWidth = r * 0.16;
          c.strokeStyle = `rgba(0, 0, 0, ${a})`;
          c.stroke();
        }
      } else {
        c.strokeStyle = "rgba(0, 0, 0, .4)";
        c.lineWidth = Math.max(2.2, r * 0.13);
        c.beginPath();
        for (let i = 0; i < spokes; i += 1) {
          const a = (i * TAU) / spokes;
          c.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
          c.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        }
        c.stroke();
        c.strokeStyle = "rgba(255, 255, 255, .22)";
        c.lineWidth = 1;
        c.stroke();
      }
      if (weight) {
        c.beginPath();
        c.arc(0, 0, r - 4, Math.PI - 0.95, Math.PI + 0.95);
        c.arc(0, 0, r * 0.42, Math.PI + 0.95, Math.PI - 0.95, true);
        c.closePath();
        ink(c, "rgba(70, 14, 10, .85)", 1.2);
      }
      c.beginPath();
      c.arc(0, 0, r * 0.24, 0, TAU);
      ink(c, BRASS, 1.6);
      c.beginPath();
      c.arc(0, 0, r * 0.1, 0, TAU);
      c.fillStyle = "rgba(80, 40, 0, .5)";
      c.fill();
    });
    const rim = sprite(s, s, (c) => {
      c.translate(o, o);
      c.beginPath();
      c.arc(0, 0, r - 1.5, 0, TAU);
      c.lineWidth = 4.2;
      c.strokeStyle = "#45404d";
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.lineWidth = 2.4;
      c.strokeStyle = INK;
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r - 4.4, 0, TAU);
      c.lineWidth = 1.4;
      c.strokeStyle = "rgba(0, 0, 0, .45)";
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r - 1.6, Math.PI * 1.08, Math.PI * 1.55);
      c.lineWidth = 1.8;
      c.strokeStyle = "rgba(255, 255, 255, .55)";
      c.stroke();
    });
    return { r, s, still: turning(false), blur: turning(true), rim };
  }
  function wheel(c, w, x, y, angle, spin) {
    const body = spin > 14 ? w.blur : w.still;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.drawImage(body, -w.s / 2, -w.s / 2, w.s, w.s);
    c.restore();
    c.drawImage(w.rim, x - w.s / 2, y - w.s / 2, w.s, w.s);
  }

  // ---------- Les nuages de vapeur et de fumée (un sprite par couleur) ----------
  const puffCache = new Map();
  function puffSprite(rgb, variant) {
    const key = `${rgb}|${variant}`;
    let canvas = puffCache.get(key);
    if (!canvas) {
      const [r, g, b] = rgb.split(",").map(Number);
      const dark = `rgba(${Math.round(r * 0.72)}, ${Math.round(g * 0.72)}, ${Math.round(b * 0.8)}, .9)`;
      const lobes = [[[0, 6, 26], [-20, 12, 17], [20, 10, 19], [-8, -10, 18], [12, -8, 16]], [[0, 4, 24], [-18, 14, 18], [18, 14, 17], [2, -12, 19]], [[0, 8, 25], [-22, 6, 15], [16, -4, 20], [-6, -12, 15], [22, 14, 14]]][variant];
      canvas = sprite(96, 96, (c) => {
        c.translate(48, 48);
        const shape = () => {
          c.beginPath();
          for (const [x, y, s] of lobes) {
            c.moveTo(x + s, y);
            c.arc(x, y, s, 0, TAU);
          }
        };
        // Un contour doux, pas noir (comme les nuages du ciel) ; l'ombre en bas à droite, la couleur, puis un reflet.
        shape();
        c.lineWidth = 5;
        c.strokeStyle = "rgba(60, 50, 80, .32)";
        c.stroke();
        shape();
        c.fillStyle = dark;
        c.fill();
        c.save();
        shape();
        c.clip();
        c.translate(-6, -7);
        shape();
        c.fillStyle = `rgb(${rgb})`;
        c.fill();
        c.restore();
        c.fillStyle = "rgba(255, 255, 255, .55)";
        for (const [x, y, s] of lobes.slice(-2)) {
          c.beginPath();
          c.ellipse(x - s * 0.35, y - s * 0.4, s * 0.32, s * 0.2, -0.5, 0, TAU);
          c.fill();
        }
      });
      puffCache.set(key, canvas);
    }
    return canvas;
  }
  // Une bouffée : centre, rayon, opacité, couleur « r, g, b », graine (sa forme et son tour).
  function puff(c, x, y, r, alpha, rgb = "245, 245, 250", seed = 0) {
    if (alpha < 0.01 || r < 1) return;
    const image = puffSprite(rgb, Math.abs(Math.floor(seed)) % 3);
    const s = r * 2.6;
    c.globalAlpha = alpha;
    if (seed % 2) {
      c.save();
      c.translate(x, y);
      c.scale(-1, 1);
      c.drawImage(image, -s / 2, -s / 2, s, s);
      c.restore();
    } else c.drawImage(image, x - s / 2, y - s / 2, s, s);
    c.globalAlpha = 1;
  }

  // ---------- Les voyageurs ----------
  // Aux vitres, de vrais persos du Kafmonde, assis : [vitre, apparence, tourné vers]. Les mêmes dans les deux gares.
  const RIDERS = [
    [[2, { c: 0, e: 1, h: 4, k: 1 }, -1]],
    [[1, { c: 3, e: 2, h: 0, k: 0 }, 1], [3, { c: 2, e: 0, h: 11, k: 4 }, -1]],
    [[0, { c: 1, e: 4, h: 9, k: 2 }, 1], [2, { c: 4, e: 3, h: 3, k: 5 }, -1]],
  ];
  let riders = null;
  function figure(id, look, d) {
    const body = window.WorldPhysics?.create?.({ x: 0, y: 0, d }) || { x: 0, y: 0 };
    Object.assign(body, { vx: 0, vy: 0, d, sit: true, ground: {}, aisle: false, climb: false, hop: false, time: 0 });
    return { id, name: "", look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, vanish: 0, appear: 0, anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: d, breath: rand(id.length) * 6, still: 0 } };
  }
  function riderList() {
    if (riders) return riders;
    const list = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
    riders = RIDERS.map((car, i) => car.map(([w, { k, ...look }, d]) => ({ w, d, person: figure(`kaftrain-${i}-${w}`, { ...look, p: list[k % list.length] || 0 }, d) })));
    return riders;
  }
  // Ce que montre le téléphone debout, dans le repère du train (maps.js).
  const sight = (c, margin = 0) => window.WorldMaps?.sight?.(c, margin) || [-Infinity, Infinity];
  // Un perso assis contre une vitre : la tête et les épaules, quelle que soit sa taille. x : le milieu de la vitre.
  function atWindow(c, person, x, y1, y2, x1, x2, now, size = 0.9) {
    const art = window.WorldArt;
    if (!art) return;
    const [seen1, seen2] = sight(c);
    if (x2 < seen1 || x1 > seen2) return;
    c.save();
    rr(c, x1, y1, x2 - x1, y2 - y1, [13, 13, 5, 5]);
    c.clip();
    c.translate(x, y1 + 14 + (art.topOf(person) * size) / WORLD);
    c.scale(size / WORLD, size / WORLD);
    art.drawCharacter(c, person, 0, 0, now);
    c.restore();
  }

  // ---------- Noël ----------
  // À Noël (fete.js : du 1er décembre au 6 janvier, ou choisi par Luigi ; ?fete=noel hors saison), la KAF EXPRESS se
  // décore : de la neige sur les toits, une guirlande de sapin et ses ampoules sous l'avant-toit de chaque voiture, des
  // nœuds rouges à ses crochets, une couronne sur chaque porte fermée, une autre autour du jeton K de la loco ; dans le
  // compartiment, la guirlande au-dessus de la fenêtre et une couronne au mur. Les ampoules suivent les mêmes jeux de
  // lumière que les guirlandes de noel.js (une heure commune, un jeu différent toutes les 8 s).
  const noel = () => window.WorldFete?.season?.() === "noel";
  const XMAS = [[255, 77, 94], [255, 211, 46], [79, 195, 255], [255, 122, 217], [125, 255, 122]];
  const tint = ([r, g, b], a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;
  function blink(i, t) {
    const mode = Math.floor(t / 8) % 3;
    if (mode === 0) return 0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.1);
    if (mode === 1) return (i + Math.floor(t * 5)) % 3 === 0 ? 1 : 0.18;
    return 0.75 + 0.25 * Math.sin(t * 1.6);
  }
  function xmasBulb(c, x, y, color, glow, k = 1) {
    c.beginPath();
    c.ellipse(x, y + 3 * k, 2.6 * k, 3.6 * k, 0, 0, TAU);
    c.fillStyle = "#2a2340";
    c.fill();
    c.globalAlpha = 0.35 + 0.65 * glow;
    c.fillStyle = tint(color);
    c.fill();
    c.globalAlpha = 1;
    c.lineWidth = 1 * k;
    c.strokeStyle = INK;
    c.stroke();
    if (glow > 0.55) {
      c.beginPath();
      c.arc(x - 0.8 * k, y + 2.2 * k, 0.9 * k, 0, TAU);
      c.fillStyle = "rgba(255, 255, 255, .85)";
      c.fill();
    }
    c.fillStyle = "#1f4a2a";
    c.fillRect(x - 1.4 * k, y - 0.8 * k, 2.8 * k, 1.8 * k);
  }
  const halos = new Map();
  function xmasHalo(c, x, y, color, a, r) {
    if (a < 0.03) return;
    // Une lueur par couleur, peinte une fois.
    let halo = halos.get(color);
    if (!halo) {
      halo = document.createElement("canvas");
      halo.width = halo.height = 64;
      const h = halo.getContext("2d");
      const g = h.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, tint(color, 0.55));
      g.addColorStop(0.35, tint(color, 0.22));
      g.addColorStop(1, tint(color, 0));
      h.fillStyle = g;
      h.fillRect(0, 0, 64, 64);
      halos.set(color, halo);
    }
    const before = c.globalAlpha;
    c.globalAlpha = before * Math.min(1, a);
    c.drawImage(halo, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = before;
  }
  // Un nœud rouge, ses deux boucles et ses deux pans.
  function bow(c, x, y, k = 1) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.fillStyle = "#d8283a";
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * 0.5, 1);
      c.lineTo(side * 4, 9.5);
      c.lineTo(side * 1.4, 8.6);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(side * 7.5, -6.5, side * 8.5, 0);
      c.quadraticCurveTo(side * 7, 5, 0, 0);
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 2.3, 0, TAU);
    c.fill();
    c.stroke();
    c.restore();
  }
  // Une guirlande de sapin pendue entre des crochets (elle pend de sag entre deux), ses aiguilles, ses ampoules, un nœud
  // à chaque crochet. Rend ses ampoules ([x, y, couleur, n°]).
  function ropePoints(hooks, sag, k) {
    const pts = [];
    for (let i = 1; i < hooks.length; i += 1) {
      const [x0, y0] = hooks[i - 1];
      const [x1, y1] = hooks[i];
      const n = Math.max(6, Math.round(Math.hypot(x1 - x0, y1 - y0) / (6 * k)));
      for (let j = i === 1 ? 0 : 1; j <= n; j += 1) {
        const u = j / n;
        pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag]);
      }
    }
    return pts;
  }
  function ropeBulbs(pts, k, seed) {
    const bulbs = [];
    pts.forEach(([x, y], i) => { if (i % 3 === 1) bulbs.push([x, y + 2.5 * k, XMAS[bulbs.length % XMAS.length], bulbs.length + seed]); });
    return bulbs;
  }
  // La corde et ses aiguilles ne bougent pas : peintes une fois, puis recopiées ; les ampoules, elles, clignotent.
  const ropes = new Map();
  function rope(hooks, sag, k, seed) {
    const key = `${seed}|${k}|${sag}|${hooks.join()}`;
    let it = ropes.get(key);
    if (it) return it;
    const pts = ropePoints(hooks, sag, k);
    const xs = pts.map(([x]) => x), ys = pts.map(([, y]) => y);
    const m = 7 * k;
    const x = Math.min(...xs) - m, y = Math.min(...ys) - m;
    const w = Math.max(...xs) + m - x, h = Math.max(...ys) + m - y;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * 2);
    canvas.height = Math.ceil(h * 2);
    const c = canvas.getContext("2d");
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    c.translate(-x, -y);
    paintRope(c, pts, k, seed);
    it = { canvas, x, y, w, h, bulbs: ropeBulbs(pts, k, seed) };
    ropes.set(key, it);
    return it;
  }
  function paintRope(c, pts, k, seed) {
    const trace = () => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    };
    trace();
    c.lineWidth = 9 * k;
    c.strokeStyle = INK;
    c.stroke();
    trace();
    c.lineWidth = 6.4 * k;
    c.strokeStyle = "#2f7d3e";
    c.stroke();
    c.beginPath();
    pts.forEach(([x, y], i) => {
      const a = rand(seed + i * 1.3) * TAU;
      c.moveTo(x + Math.cos(a) * 1.5 * k, y + Math.sin(a) * 1.5 * k);
      c.lineTo(x + Math.cos(a) * 4.6 * k, y + Math.sin(a) * 4.6 * k);
    });
    c.lineWidth = 1.5 * k;
    c.strokeStyle = "#62bd6b";
    c.stroke();
  }
  function firRope(c, hooks, sag, t, k = 1, seed = 0) {
    const it = rope(hooks, sag, k, seed);
    const [seen1, seen2] = sight(c, 12 * k);
    if (it.x < seen2 && it.x + it.w > seen1) c.drawImage(it.canvas, it.x, it.y, it.w, it.h);
    for (const [x, y, color, n] of it.bulbs) if (x > seen1 && x < seen2) xmasBulb(c, x, y, color, blink(n, t), k);
    for (const [x, y] of hooks) if (x > seen1 && x < seen2) bow(c, x, y, k);
    return it.bulbs;
  }
  // Une couronne de sapin : l'anneau, ses aiguilles, ses baies de houx, le nœud en bas.
  function wreath(c, x, y, r, seed = 0) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.lineWidth = r * 0.62 + 2.6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = r * 0.62;
    c.strokeStyle = "#2f7d3e";
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 30; i += 1) {
      const a = (i / 30) * TAU;
      const d = r + (rand(seed + i) - 0.5) * r * 0.45;
      const px = Math.cos(a) * d;
      const py = Math.sin(a) * d;
      c.moveTo(px, py);
      c.lineTo(px + Math.cos(a + 1.3) * r * 0.3, py + Math.sin(a + 1.3) * r * 0.3);
    }
    c.lineWidth = Math.max(1, r * 0.09);
    c.strokeStyle = "#62bd6b";
    c.stroke();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU + 0.5;
      c.beginPath();
      c.arc(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, Math.max(1.6, r * 0.13), 0, TAU);
      c.fillStyle = "#e0262f";
      c.fill();
      c.lineWidth = 0.9;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.restore();
    bow(c, x, y + r * 0.95, Math.max(0.8, r / 12));
  }
  // De la neige posée sur un bord, de x1 à x2 (son dessus bosselé, quelques coulures dessous).
  function snowOn(c, x1, x2, y, thick, seed = 0) {
    c.beginPath();
    c.moveTo(x1, y + 1);
    for (let x = x1; x < x2; x += 14) {
      const nx = Math.min(x2, x + 14);
      c.quadraticCurveTo((x + nx) / 2, y - thick * (0.6 + rand(seed + x) * 0.6), nx, y);
    }
    for (let x = x2; x > x1; x -= 16) {
      const nx = Math.max(x1, x - 16);
      const drip = rand(seed + x * 0.7) > 0.62 ? thick * 1.5 : thick * 0.35;
      c.quadraticCurveTo((x + nx) / 2, y + drip, nx, y + 1);
    }
    c.closePath();
    c.fillStyle = "#f6f9ff";
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "rgba(150, 180, 230, .35)";
    c.fillRect(x1 + 4, y + 0.5, x2 - x1 - 8, 1.6);
  }
  // Une voiture (left : son bout gauche) : la neige sur le toit et le lanterneau, la guirlande sous l'avant-toit, les
  // couronnes sur les portes fermées.
  function carNoel(c, left, dy, t, doors, i) {
    c.save();
    c.translate(left, dy);
    snowOn(c, 16, CAR - 16, 575, 7, i * 31);
    snowOn(c, 38, CAR - 38, 549, 5, i * 31 + 7);
    firRope(c, CAR_HOOKS, 10, t, 1, i * 9);
    if (doors < 0.05) for (const dx of DOOR_AT) wreath(c, dx, 640, 12, i * 13 + dx);
    c.restore();
  }
  // La loco (back : son arrière) : la neige sur la cabine et la chaudière, la guirlande au bord du toit de la cabine,
  // la couronne autour du jeton K.
  function locoNoel(c, back, dy, t) {
    c.save();
    c.translate(back, dy);
    snowOn(c, 0, 120, 587, 7, 101);
    snowOn(c, 126, 296, 628, 5, 113);
    firRope(c, LOCO_HOOKS, 7, t, 1, 50);
    wreath(c, 328, 690, 16, 77);
    c.restore();
  }
  // Le compartiment : la guirlande au-dessus de la fenêtre, une couronne au mur. Rend ses ampoules (pour leur lueur, le soir).
  // Les crochets des guirlandes : sous l'avant-toit de chaque voiture, au bord du toit de la cabine.
  const CAR_HOOKS = [[2, 597], [DOOR_AT[0], 597], [215, 597], [DOOR_AT[1], 597], [CAR - 2, 597]];
  const LOCO_HOOKS = [[6, 598], [60, 598], [114, 598]];
  // Le soir, dans la passe des lumières de la gare (repère du train, en mode écran) : la lueur des ampoules, par-dessus
  // le voile de la nuit qui les éteindrait.
  function noelLights(c, head, t, on) {
    if (!noel() || on < 0.02) return;
    const strands = [[head - LOCO, rope(LOCO_HOOKS, 7, 1, 50).bulbs]];
    for (let i = 0; i < CARS; i += 1) strands.push([carLeft(head, i), rope(CAR_HOOKS, 10, 1, i * 9).bulbs]);
    const [seen1, seen2] = sight(c, 16);
    for (const [x0, bulbs] of strands) {
      for (const [x, y, color, n] of bulbs) {
        if (x0 + x < seen1 || x0 + x > seen2) continue;
        const g = blink(n, t);
        xmasHalo(c, x0 + x, y + 3, color, g * on, 15);
        if (g > 0.3) {
          c.globalAlpha = on * g;
          xmasBulb(c, x0 + x, y, color, 1);
          c.globalAlpha = 1;
        }
      }
    }
  }
  function compartmentNoel(c, t) {
    const [x0, y0, w] = WIN;
    const hooks = [];
    for (let k = 0; k <= 4; k += 1) hooks.push([x0 - 50 + ((w + 100) * k) / 4, y0 - 30]);
    const bulbs = firRope(c, hooks, 34, t, 2.2, 200);
    wreath(c, 84, 300, 40, 300);
    return bulbs;
  }

  // ---------- Le train à l'écran ----------
  const sprites = {};
  let wheels = null;
  let fontsReady = false;
  function trainSprites(heading) {
    // La police des inscriptions arrive après le premier dessin, parfois : on redessine une fois qu'elle est là.
    if (!fontsReady && document.fonts?.check?.(`700 20px ${sign()}`)) {
      fontsReady = true;
      for (const key of Object.keys(sprites)) delete sprites[key];
    }
    if (!sprites[heading]) {
      const backward = heading < 0;
      sprites[heading] = {
        loco: locoSprite(backward),
        cars: Array.from({ length: CARS }, (_, i) => carSprite(i, backward)),
        doorway: doorwaySprite(),
        leaf: leafSprite(),
        farLeaf: farLeafSprite(),
      };
    }
    wheels ||= {
      driver: wheelSprites(DRIVER_R, "#b0392d", 14, true),
      trail: wheelSprites(TRAIL.r, "#4a4452", 10, false),
      lead: wheelSprites(LEAD.r, "#4a4452", 8, false),
      car: wheelSprites(WHEEL_R, "#4a4452", 8, false),
    };
    return sprites[heading];
  }

  // Les deux battants d'une porte (open : 0 fermée, 1 ouverte), qui rentrent dans la caisse.
  function doorLeaves(c, sp, x, open, dy) {
    if (open >= 1) return;
    const half = DOOR_W / 2;
    const h = DOOR_Y[1] - DOOR_Y[0];
    c.save();
    c.beginPath();
    c.rect(x - half, DOOR_Y[0] + dy, DOOR_W, h);
    c.clip();
    const slide = open * (half - 4);
    c.drawImage(sp.leaf, x - half - slide, DOOR_Y[0] + dy, half, h);
    c.translate(x + half + slide, DOOR_Y[0] + dy);
    c.scale(-1, 1);
    c.drawImage(sp.leaf, 0, 0, half, h);
    c.restore();
  }

  // La transmission, côté visible : bielle d'accouplement, bielle motrice, crosse et tige de piston, coulisse.
  function motion(c, back, a, dy) {
    const pin = (x) => [back + x + Math.cos(a) * CRANK, AXLE + Math.sin(a) * CRANK + dy];
    const [p1x, p1y] = pin(DRIVERS[0]);
    const [p2x, p2y] = pin(DRIVERS[1]);
    const [p3x, p3y] = pin(DRIVERS[2]);
    const slide = SLIDE_Y + dy;
    const crossX = p2x + Math.sqrt(ROD * ROD - (slide - p2y) ** 2);
    const bar = (points, w, color) => {
      c.beginPath();
      c.moveTo(...points[0]);
      for (const p of points.slice(1)) c.lineTo(...p);
      c.lineWidth = w + 3;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke();
    };
    // La coulisse (Walschaerts, simplifiée) : la contre-manivelle, la barre d'excentrique, la coulisse qui oscille,
    // la tige de relevage jusqu'au tiroir, le levier d'avance qui descend à la crosse.
    const e = [back + DRIVERS[1] + Math.cos(a + Math.PI / 2) * 9, AXLE + Math.sin(a + Math.PI / 2) * 9 + dy];
    const pivot = [back + 242, 790 + dy];
    const tilt = Math.sin(a + Math.PI / 2) * 0.32;
    const low = [pivot[0] - Math.sin(tilt) * 12, pivot[1] + Math.cos(tilt) * 12];
    const high = [pivot[0] + Math.sin(tilt) * 10, pivot[1] - Math.cos(tilt) * 10];
    const spindle = [back + 290 + Math.sin(a + Math.PI / 2) * 3 + (crossX - back - 270) * 0.12, 777 + dy];
    bar([e, low], 2.4, "#b9b3c4");
    bar([low, high], 4, "#8a8494");
    bar([high, spindle], 2.4, "#b9b3c4");
    bar([spindle, [spindle[0] - 2, slide + 12]], 2.2, "#b9b3c4");
    // La tige de piston et la crosse sur ses glissières.
    bar([[crossX, slide], [back + 292, slide]], 3.4, "#e2dde8");
    rr(c, crossX - 9, slide - 8, 18, 16, 3);
    ink(c, "#9a93a5", 2);
    // L'accouplement des trois roues, puis la bielle motrice, plus épaisse, de la crosse au bouton du milieu.
    bar([[p1x, p1y], [p3x, p3y]], 6, ROD_STEEL);
    for (const [x, y] of [[p1x, p1y], [p3x, p3y]]) {
      c.beginPath();
      c.arc(x, y, 5.5, 0, TAU);
      ink(c, ROD_STEEL, 2);
    }
    c.beginPath();
    c.moveTo(crossX, slide);
    c.lineTo(p2x, p2y);
    c.lineWidth = 11;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 7.4;
    c.strokeStyle = ROD_STEEL;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "rgba(255, 255, 255, .55)";
    c.beginPath();
    c.moveTo(crossX - 2, slide - 2);
    c.lineTo(p2x, p2y - 2.5);
    c.stroke();
    c.beginPath();
    c.arc(p2x, p2y, 7.5, 0, TAU);
    ink(c, ROD_STEEL, 2.2);
    c.beginPath();
    c.arc(p2x, p2y, 2.6, 0, TAU);
    c.fillStyle = BRASS;
    c.fill();
    c.beginPath();
    c.arc(crossX, slide, 3, 0, TAU);
    c.fillStyle = BRASS;
    c.fill();
  }

  // Le mécanicien, à la vitre de la cabine, devant le rougeoiement du foyer : il salue au départ.
  function cabin(c, back, train, t, person, dy) {
    const x = back + CAB.x;
    const y = CAB.y + dy;
    c.save();
    rr(c, x, y, CAB.w, CAB.h, [16, 16, 5, 5]);
    c.clip();
    c.fillStyle = "#2a1f26";
    c.fillRect(x, y, CAB.w, CAB.h);
    const fire = 0.55 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    const g = c.createRadialGradient(x + CAB.w * 0.8, y + CAB.h, 2, x + CAB.w * 0.8, y + CAB.h, CAB.w);
    g.addColorStop(0, `rgba(255, 170, 70, ${fire})`);
    g.addColorStop(1, "rgba(255, 120, 40, 0)");
    c.fillStyle = g;
    c.fillRect(x, y, CAB.w, CAB.h);
    const art = window.WorldArt;
    if (person && art) {
      person.body.d = 1;
      person.anim.turn = 1;
      person.anim.breath += 0.016;
      if (train.state === "depart" && train.phase < 3 && !(person.gesture && performance.now() < person.gesture.until)) person.gesture = { g: 0, until: performance.now() + 1800 };
      c.translate(x + CAB.w * 0.5 + 2, 700 + dy);
      c.scale(1.05 / WORLD, 1.05 / WORLD);
      art.drawCharacter(c, person, 0, 0, performance.now());
    }
    c.restore();
  }

  /* Le train, dans le repère de la Gare (la gare appelante a posé l'échelle et, au retour, le miroir).
     o : heading (1 à l'aller, -1 au retour : les inscriptions), mask (le soir, pour effacer les persos qu'il cache :
     la silhouette seule), riding(i) (la voiture i a ses voyageurs ; la nuit, ils dorment), aboard ([{ person, car, side }] :
     les joueurs montés, à la vitre voisine de leur porte), driver (le perso du mécanicien). Le train fantôme
     (train.fantome) roule sans voyageurs ni mécanicien. */
  function draw(c, train, t, o = {}) {
    const sp = trainSprites(o.heading || 1);
    const head = train.head;
    const now = performance.now();
    const moving = train.speed > 20;
    const people = !o.mask && !train.fantome;
    const shakeOf = (k) => (moving ? Math.sin(t * 40 + k * 1.7) * 0.8 : 0);
    const spin = Math.abs(train.speed) / WHEEL_R;
    const xmas = noel() && !o.mask;
    // Les voitures, de la queue à la tête.
    for (let i = CARS - 1; i >= 0; i -= 1) {
      const left = carLeft(head, i);
      if (left > 1720 || left + CAR < -60) continue;
      const dy = shakeOf(i);
      // Les portes ouvertes : le vestibule et, par la porte d'en face, le quai. Aussi dans la silhouette du soir (mask) :
      // on ne voit alors, de ceux qui attendent derrière le train, que ce que montre cette porte-là.
      if (train.doors > 0) for (const dx of DOOR_AT) doorway(c, sp, left + dx, DOOR_Y[0] + dy, train.doors);
      // Derrière les vitres : les voyageurs du train, et les joueurs montés.
      const taken = new Set();
      for (const ride of o.aboard || []) {
        if (ride.car !== i || o.mask) continue;
        const w = ride.side === 0 ? 0 : 3;
        taken.add(w);
        const [x1, x2] = WINDOWS[w];
        const ghost = { ...ride.person, body: { ...ride.person.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d: 1 }, vanish: 0, appear: 0 };
        atWindow(c, ghost, left + (x1 + x2) / 2, WIN_Y[0] + dy, WIN_Y[1] + dy, left + x1, left + x2, now);
      }
      if (people && (!o.riding || o.riding(i))) {
        for (const r of riderList()[i]) {
          if (taken.has(r.w)) continue;
          const [x1, x2] = WINDOWS[r.w];
          const p = r.person;
          // Ils regardent dehors, puis devant, chacun à son rythme.
          const look = Math.sin(t * 0.21 + r.w * 2.3 + i) > 0.2 ? r.d : -r.d;
          p.anim.turn += (look - p.anim.turn) * 0.06;
          p.body.d = look;
          p.anim.breath += 0.016;
          atWindow(c, p, left + (x1 + x2) / 2, WIN_Y[0] + dy, WIN_Y[1] + dy, left + x1, left + x2, now);
        }
      }
      // Les roues tournent derrière les longerons des bogies.
      for (const bx of BOGIES) for (const wx of [-30, 30]) wheel(c, wheels.car, left + bx + wx, RAIL_Y - WHEEL_R, head / WHEEL_R + i, spin);
      c.drawImage(sp.cars[i], left - M, TOP + dy, CAR + M * 2, SPRITE_H);
      for (const dx of DOOR_AT) doorLeaves(c, sp, left + dx, train.doors, dy);
      if (xmas) carNoel(c, left, dy, t, train.doors, i);
      // L'attelage avec ce qui la précède (à droite).
      rr(c, left + CAR + 2, 765 + dy, GAP - 4, 5, 2);
      ink(c, "#5d5666", 1.2);
    }
    // La loco : la cabine et le mécanicien, la caisse, les roues, la transmission.
    const back = head - LOCO;
    const dy = shakeOf(5);
    cabin(c, back, train, t, people ? o.driver : null, dy);
    c.drawImage(sp.loco, back - LM, TOP + dy, LOCO_W, SPRITE_H);
    const a = head / DRIVER_R;
    wheel(c, wheels.trail, back + TRAIL.x, RAIL_Y - TRAIL.r, head / TRAIL.r, Math.abs(train.speed) / TRAIL.r);
    wheel(c, wheels.lead, back + LEAD.x, RAIL_Y - LEAD.r, head / LEAD.r, Math.abs(train.speed) / LEAD.r);
    for (const x of DRIVERS) wheel(c, wheels.driver, back + x, AXLE, a, Math.abs(train.speed) / DRIVER_R);
    motion(c, back, a, dy);
    if (xmas) locoNoel(c, back, dy, t);
    // Au bout du freinage, les sabots crissent : des étincelles jaillissent sous les roues, vers l'arrière.
    if (train.state === "arrive" && train.speed > 12 && train.speed < 140 && !o.mask) {
      const k = smooth(140, 60, train.speed);
      const xs = DRIVERS.map((x) => back + x);
      for (let i = 0; i < CARS; i += 1) for (const bx of BOGIES) xs.push(carLeft(head, i) + bx - 30);
      c.save();
      for (const x of xs) {
        for (let j = 0; j < 3; j += 1) {
          if (Math.random() > 0.75 * k + 0.1) continue;
          const len = 6 + Math.random() * 18 * k;
          c.strokeStyle = j ? "rgba(255, 190, 70, .9)" : "rgba(255, 248, 210, .95)";
          c.lineWidth = j ? 1.8 : 2.4;
          c.beginPath();
          c.moveTo(x - 2, RAIL_Y - 3);
          c.lineTo(x - 2 - len, RAIL_Y - 3 - len * (0.15 + Math.random() * 0.45));
          c.stroke();
        }
      }
      c.restore();
    }
  }

  // ---------- Le compartiment (la scène du trajet) ----------
  // La fenêtre est là où la gare l'attend (la même vitre [x, y, l, h] que les effets qui se posent dessus).
  const WIN = [170, 120, 860, 400];
  /* L'échelle du compartiment, prise sur le quai d'Armadillo. Les portes des voitures y font 100 px du monde, l'appui de leurs
     vitres est à 47 px du plancher ; au bord du quai, là où l'on monte, le perso est dessiné à 1,25 (la profondeur du quai) :
     67 px debout, 56 assis, deux tiers d'une porte. Ici, un px du monde fait DECOR px : le plancher est sous le bas de la scène
     (732), l'appui de la vitre tombe à 520 comme il se doit ; les voyageurs sont à la taille qu'ils ont au bord du quai (PERSO),
     la tête au-dessus de l'appui et contre le haut du dossier. */
  const DECOR = 4.4;
  const PERSO = DECOR * 1.25;
  const ASSISE = 640;           // le dessus du coussin, où l'on s'assoit
  const ASSIS_X = 1006;         // où je suis assis (le voyageur d'en face, en miroir)
  const ACAJOU = "#6e3a22";
  const LACE = "#f4ead6";
  /* Le compartiment autour de la fenêtre : boiseries, rideaux, porte-bagages, applique, tablette et café, les deux
     banquettes face à face, un voyageur en face (companion) et moi. Rien ne bouge que par les cahots (bump) : quand la
     voiture est calme, l'image l'est aussi. o : age, bump, day (1 le jour), me, devant (voir plus bas), view(c, win) (le pays
     derrière la vitre), companion ({ person, sleep }), wood, seat (couleurs), ticket (le texte du billet). */
  function compartment(c, o) {
    const [x0, y0, w, h] = WIN;
    const night = 1 - clamp(o.day ?? 1, 0, 1);
    const wood = o.wood || "#5a3422";
    const sway = (o.bump || 0) * 0.02;
    // Les boiseries : des lames, une cimaise de laiton, le soubassement à panneaux.
    c.fillStyle = wood;
    c.fillRect(-10, -10, 1300, 760);
    for (let x = 0; x < 1290; x += 58) {
      c.fillStyle = (x / 58) % 2 ? "rgba(255, 220, 170, .05)" : "rgba(0, 0, 0, .06)";
      c.fillRect(x, 0, 58, 560);
      c.fillStyle = "rgba(0, 0, 0, .28)";
      c.fillRect(x, 0, 3, 560);
      c.fillStyle = "rgba(255, 220, 170, .1)";
      c.fillRect(x + 3, 0, 2, 560);
    }
    c.fillStyle = "rgba(0, 0, 0, .3)";
    c.fillRect(-10, -10, 1300, 26);
    c.fillStyle = GOLD;
    c.fillRect(-10, 14, 1300, 3);
    c.fillStyle = "rgba(0, 0, 0, .22)";
    c.fillRect(-10, 556, 1300, 200);
    for (let x = 30; x < 1280; x += 210) molding(c, x, 580, 170, 110, 8, "rgba(0, 0, 0, .35)", "rgba(255, 220, 170, .14)");
    c.lineWidth = 7;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(-10, 556);
    c.lineTo(1290, 556);
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = BRASS;
    c.stroke();
    // Le pays, derrière la vitre (le reflet de la voiture par-dessus, plus fort la nuit).
    c.save();
    rr(c, x0, y0, w, h, 30);
    c.clip();
    o.view?.(c, WIN);
    c.fillStyle = `rgba(255, 255, 255, ${0.07 + 0.05 * night})`;
    c.beginPath();
    c.moveTo(x0 + 60, y0 + h);
    c.lineTo(x0 + 200, y0);
    c.lineTo(x0 + 290, y0);
    c.lineTo(x0 + 150, y0 + h);
    c.fill();
    c.beginPath();
    c.moveTo(x0 + 330, y0 + h);
    c.lineTo(x0 + 470, y0);
    c.lineTo(x0 + 500, y0);
    c.lineTo(x0 + 360, y0 + h);
    c.fill();
    c.restore();
    /* Tout ce qui suit est devant la vitre : le cadre, les rideaux, la tablette et ce qui est posé dessus, les banquettes, les
       voyageurs. o.devant(c), s'il est là, rend un calque vide de la taille de la scène où le peindre à part (il est posé sur la
       scène avant la pénombre du soir) : la gare peut ainsi évider à sa forme ce qu'elle met plus tard par la vitre (la brume du
       fantôme), qui ne cache plus rien de ce qui est devant. */
    const scene = c;
    if (o.devant) {
      c = o.devant(scene);
      c.setTransform(scene.getTransform());
    }
    rr(c, x0, y0, w, h, 30);
    c.lineWidth = 26;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 22;
    c.strokeStyle = "#7a4a2a";
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = "rgba(255, 220, 170, .25)";
    rr(c, x0 - 7, y0 - 7, w + 14, h + 14, 36);
    c.stroke();
    rr(c, x0, y0, w, h, 30);
    c.lineWidth = 5;
    c.strokeStyle = GOLD;
    c.stroke();
    // Les rideaux de velours, noués de part et d'autre, et la cantonnière au-dessus.
    for (const side of [-1, 1]) {
      const edge = side < 0 ? x0 - 12 : x0 + w + 12;
      const drape = () => {
        c.beginPath();
        c.moveTo(edge, y0 - 22);
        c.lineTo(edge + side * 62, y0 - 22);
        c.quadraticCurveTo(edge + side * 44, y0 + 150, edge + side * 18, y0 + 230);
        c.quadraticCurveTo(edge + side * 40, y0 + 330, edge + side * 52, y0 + h + 14);
        c.lineTo(edge, y0 + h + 14);
        c.closePath();
      };
      drape();
      ink(c, "#a8343a", 4);
      drape();
      c.save();
      c.clip();
      c.strokeStyle = "rgba(60, 0, 10, .35)";
      c.lineWidth = 6;
      for (const k of [0.3, 0.62]) {
        c.beginPath();
        c.moveTo(edge + side * 62 * k, y0 - 20);
        c.quadraticCurveTo(edge + side * 40 * k, y0 + 150, edge + side * 14, y0 + 226);
        c.stroke();
      }
      c.strokeStyle = "rgba(255, 190, 190, .3)";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(edge + side * 50, y0 - 20);
      c.quadraticCurveTo(edge + side * 38, y0 + 120, edge + side * 22, y0 + 220);
      c.stroke();
      c.restore();
      c.beginPath();
      c.ellipse(edge + side * 18, y0 + 232, 10, 15, 0, 0, TAU);
      ink(c, GOLD, 3);
      c.lineWidth = 3;
      c.strokeStyle = GOLD_DARK;
      c.beginPath();
      c.moveTo(edge + side * 18, y0 + 246);
      c.quadraticCurveTo(edge + side * 24, y0 + 270, edge + side * 14, y0 + 290);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(x0 - 80, y0 - 34);
    c.lineTo(x0 + w + 80, y0 - 34);
    c.lineTo(x0 + w + 80, y0 - 6);
    for (let i = 10; i >= 0; i -= 1) {
      const sx = x0 - 80 + ((w + 160) * i) / 10;
      c.quadraticCurveTo(sx + (w + 160) / 20, y0 + 14, sx, y0 - 6);
    }
    c.closePath();
    ink(c, "#a8343a", 4);
    c.fillStyle = GOLD;
    c.fillRect(x0 - 80, y0 - 34, w + 160, 5);
    // L'applique de laiton et son globe, qui se balance aux cahots ; le soir, elle éclaire tout.
    c.save();
    c.translate(1150, 170);
    c.rotate(sway * 2);
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(0, -40);
    c.lineTo(0, 0);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = BRASS;
    c.stroke();
    c.beginPath();
    c.ellipse(0, 26, 20, 26, 0, 0, TAU);
    ink(c, `rgba(255, ${240 - night * 20}, ${200 - night * 60}, ${0.85 + 0.15 * night})`, 3);
    c.fillStyle = "rgba(255, 255, 255, .6)";
    c.beginPath();
    c.ellipse(-7, 18, 4, 9, 0.2, 0, TAU);
    c.fill();
    rr(c, -12, -2, 24, 8, 3);
    ink(c, BRASS, 2.4);
    c.restore();
    rr(c, 1128, 120, 44, 16, 6);
    ink(c, BRASS, 2.6);
    // Le porte-bagages, au-dessus de ma banquette : une valise sanglée, un carton à chapeau, un parapluie pendu à la tringle.
    rr(c, 1052, 276, 120, 40, 6);
    ink(c, "#b5713a", 3);
    c.fillStyle = "rgba(255, 255, 255, .25)";
    c.fillRect(1058, 280, 108, 4);
    for (const sx of [1076, 1142]) {
      c.fillStyle = "#6b3a1c";
      c.fillRect(sx, 276, 9, 40);
      rr(c, sx - 2, 290, 13, 10, 2);
      ink(c, null, 2.2, BRASS);
    }
    for (const [cx, cy] of [[1056, 280], [1168, 280], [1056, 312], [1168, 312]]) {
      c.beginPath();
      c.arc(cx, cy, 4, 0, TAU);
      ink(c, BRASS, 1.6);
    }
    rr(c, 1092, 268, 34, 10, 4);
    ink(c, "#6b3a1c", 2.4);
    c.save();
    c.translate(1100, 326);
    c.rotate(0.06 + sway * 3);
    c.lineCap = "round";
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.beginPath();
    c.arc(-8, 6, 8, Math.PI, 0);
    c.lineTo(0, 92);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = "#3b2b22";
    c.stroke();
    c.beginPath();
    c.moveTo(0, 30);
    c.quadraticCurveTo(-13, 70, -4, 100);
    c.lineTo(4, 100);
    c.quadraticCurveTo(13, 70, 0, 30);
    c.closePath();
    ink(c, "#24303a", 3);
    c.beginPath();
    c.arc(0, 104, 3, 0, TAU);
    ink(c, BRASS, 1.6);
    c.restore();
    c.beginPath();
    c.ellipse(1212, 300, 34, 16, 0, Math.PI, 0);
    c.lineTo(1246, 316);
    c.ellipse(1212, 316, 34, 10, 0, 0, Math.PI);
    c.closePath();
    ink(c, "#e8913a", 3);
    c.fillStyle = "#ff8ac0";
    c.fillRect(1180, 302, 64, 5);
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(1040, 322);
    c.lineTo(1290, 322);
    c.moveTo(1048, 322);
    c.lineTo(1048, 236);
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = BRASS;
    c.stroke();
    c.lineWidth = 1.4;
    c.strokeStyle = "rgba(220, 170, 69, .7)";
    for (let x = 1060; x < 1290; x += 14) {
      c.beginPath();
      c.moveTo(x, 322);
      c.lineTo(x + 6, 334);
      c.lineTo(x + 12, 322);
      c.stroke();
    }
    // La plaque de la destination, au-dessus de la fenêtre (le texte, la gare l'écrit par-dessus).
    c.save();
    c.translate(0, -(o.bump || 0));
    rr(c, 360, 36, 560, 54, 10);
    ink(c, "#24303a", 4);
    rr(c, 366, 42, 548, 42, 7);
    c.lineWidth = 2;
    c.strokeStyle = "rgba(233, 185, 73, .7)";
    c.stroke();
    for (const sx of [376, 904]) {
      c.beginPath();
      c.arc(sx, 63, 4, 0, TAU);
      ink(c, BRASS, 1.6);
    }
    c.restore();
    // La tablette sous la fenêtre, une tasse de Kafkafé qui frémit, le billet.
    rr(c, 450, 516, 330, 18, 5);
    ink(c, "#8a5530", 3.4);
    c.fillStyle = "rgba(255, 220, 170, .3)";
    c.fillRect(456, 519, 318, 3);
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(520, 534);
    c.lineTo(560, 580);
    c.moveTo(710, 534);
    c.lineTo(670, 580);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = BRASS;
    c.stroke();
    const art = window.WorldArt;
    if (art?.drawDrink) {
      c.save();
      c.translate(560, 517);
      c.scale(DECOR, DECOR);
      art.drawDrink(c, "cafe", 0, 0, 0.8, sway * 0.6);
      c.restore();
    }
    c.save();
    c.translate(680, 510);
    c.rotate(-0.08);
    rr(c, -54, -14, 108, 26, 4);
    ink(c, "#fff4d6", 2.4);
    c.fillStyle = RED;
    c.fillRect(-54, -14, 14, 26);
    c.font = `700 11px ${sign()}`;
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillStyle = "#2a1418";
    c.fillText(o.ticket || "KAFRAIL", -34, -1);
    c.restore();
    /* Les deux banquettes face à face, vues de profil de part et d'autre de la vitre : la mienne à droite (je regarde vers la
       gauche), celle d'en face en miroir. Un bâti d'acajou, un haut dossier capitonné qui finit en boudin d'appui-tête sous
       sa têtière de dentelle, le coussin bordé d'une frange, le soubassement à panneaux, et l'accoudoir devant nous. */
    const velours = o.seat || "#2f6f5c";
    const miroir = (draw) => {
      c.save();
      c.translate(1280, 0);
      c.scale(-1, 1);
      draw(c);
      c.restore();
    };
    const banquette = (g) => {
      const S = ASSISE;
      // Le bâti du dossier, contre la cloison : un montant d'acajou qui monte en crosse.
      g.beginPath();
      g.moveTo(1188, 760);
      g.lineTo(1190, S - 40);
      g.lineTo(1204, 404);
      g.quadraticCurveTo(1208, 362, 1244, 358);
      g.lineTo(1266, 358);
      g.quadraticCurveTo(1286, 362, 1280, 388);
      g.lineTo(1268, 760);
      g.closePath();
      ink(g, ACAJOU, 5);
      g.save();
      g.clip();
      g.fillStyle = "rgba(255, 220, 170, .14)";
      g.fillRect(1200, 340, 12, 420);
      g.fillStyle = "rgba(0, 0, 0, .22)";
      g.fillRect(1250, 340, 40, 420);
      g.restore();
      g.lineWidth = 2.4;
      g.strokeStyle = "rgba(0, 0, 0, .32)";
      g.beginPath();
      g.moveTo(1222, 750);
      g.lineTo(1222, 420);
      g.quadraticCurveTo(1226, 384, 1250, 380);
      g.stroke();
      g.beginPath();
      g.arc(1262, 374, 7, 0, TAU);
      ink(g, BRASS, 2.4);
      // Le dossier capitonné : il monte en s'inclinant, jusqu'au boudin de l'appui-tête.
      const dos = new Path2D();
      dos.moveTo(1136, S + 6);
      dos.quadraticCurveTo(1132, S - 90, 1150, 462);
      dos.lineTo(1158, 440);
      dos.arc(1188, 428, 32, Math.PI * 0.9, Math.PI * 1.95);
      dos.lineTo(1212, 452);
      dos.lineTo(1196, S + 6);
      dos.closePath();
      g.fillStyle = velours;
      g.fill(dos);
      g.save();
      g.clip(dos);
      g.fillStyle = "rgba(255, 255, 255, .14)";
      g.fillRect(1120, 380, 26, 300);
      g.fillStyle = "rgba(0, 0, 0, .2)";
      g.fillRect(1186, 440, 40, 260);
      // Les plis du capiton, en losanges, et ses boutons.
      g.strokeStyle = "rgba(0, 0, 0, .3)";
      g.lineWidth = 2.6;
      const boutons = [[1160, 490], [1168, 548], [1176, 606], [1148, 519], [1156, 577]];
      g.beginPath();
      for (const [bx, by] of boutons.slice(0, 3)) {
        g.moveTo(bx - 30, by - 29);
        g.lineTo(bx, by);
        g.lineTo(bx - 30, by + 29);
        g.moveTo(bx + 40, by - 29);
        g.lineTo(bx, by);
        g.lineTo(bx + 40, by + 29);
      }
      g.stroke();
      for (const [bx, by] of boutons) {
        g.beginPath();
        g.arc(bx, by, 4.2, 0, TAU);
        g.fillStyle = "rgba(0, 0, 0, .4)";
        g.fill();
        g.beginPath();
        g.arc(bx - 1, by - 1.2, 1.6, 0, TAU);
        g.fillStyle = "rgba(255, 255, 255, .35)";
        g.fill();
      }
      g.restore();
      g.lineWidth = 5;
      g.strokeStyle = INK;
      g.lineJoin = "round";
      g.stroke(dos);
      // La têtière de dentelle, sur le boudin.
      g.beginPath();
      g.moveTo(1152, 420);
      g.quadraticCurveTo(1180, 396, 1214, 408);
      g.lineTo(1210, 470);
      for (let i = 0; i < 4; i += 1) {
        const ax = 1210 - i * 14.5;
        g.quadraticCurveTo(ax - 7, 484 - i * 1.5, ax - 14.5, 470 - i * 1.5);
      }
      g.closePath();
      ink(g, LACE, 3);
      g.fillStyle = "rgba(160, 130, 100, .45)";
      for (let i = 0; i < 4; i += 1) {
        for (let j = 0; j < 3; j += 1) {
          g.beginPath();
          g.arc(1164 + i * 13 + (j % 2) * 6, 428 + j * 13, 2.2, 0, TAU);
          g.fill();
        }
      }
      // Le soubassement : un caisson d'acajou à panneaux sous le coussin.
      rr(g, 892, S + 22, 300, 140, 8);
      ink(g, ACAJOU, 5);
      rr(g, 892, S + 22, 300, 140, 8);
      bands(g, [[S + 22, 8, "rgba(0, 0, 0, .3)"]]);
      for (const px of [910, 1046]) molding(g, px, S + 42, 122, 80, 6, "rgba(0, 0, 0, .4)", "rgba(255, 220, 170, .2)");
      // Le coussin, bombé devant, gansé, sa frange d'or dessous.
      g.lineWidth = 2.4;
      g.strokeStyle = GOLD_DARK;
      g.beginPath();
      for (let x = 900; x < 1186; x += 7) {
        g.moveTo(x, S + 22);
        g.lineTo(x + 1, S + 36);
      }
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = GOLD;
      g.beginPath();
      g.moveTo(896, S + 23);
      g.lineTo(1188, S + 23);
      g.stroke();
      rr(g, 878, S - 30, 324, 54, 26);
      ink(g, velours, 5);
      rr(g, 878, S - 30, 324, 54, 26);
      bands(g, [[S - 30, 9, "rgba(255, 255, 255, .2)"], [S + 8, 20, "rgba(0, 0, 0, .22)"]]);
      g.lineWidth = 2;
      g.strokeStyle = "rgba(255, 255, 255, .28)";
      rr(g, 888, S - 20, 304, 34, 18);
      g.stroke();
      for (const bx of [940, 1020, 1100]) {
        g.beginPath();
        g.arc(bx, S - 4, 3.6, 0, TAU);
        g.fillStyle = "rgba(0, 0, 0, .38)";
        g.fill();
      }
    };
    // L'accoudoir, du côté du couloir : devant le voyageur. Une volute au bout, une manchette de velours dessus.
    const accoudoir = (g) => {
      const y = ASSISE - 30;
      g.beginPath();
      g.moveTo(956, y + 20);
      g.quadraticCurveTo(948, ASSISE + 4, 958, ASSISE + 26);
      g.lineTo(982, ASSISE + 26);
      g.quadraticCurveTo(976, ASSISE + 4, 978, y + 20);
      g.closePath();
      ink(g, ACAJOU, 4);
      g.beginPath();
      g.ellipse(968, ASSISE + 8, 15, 6, 0, 0, TAU);
      ink(g, ACAJOU, 3);
      rr(g, 950, y, 252, 24, 12);
      ink(g, ACAJOU, 4.4);
      rr(g, 950, y, 252, 24, 12);
      bands(g, [[y, 5, "rgba(255, 220, 170, .25)"], [y + 16, 8, "rgba(0, 0, 0, .25)"]]);
      rr(g, 990, y - 7, 190, 10, 5);
      ink(g, velours, 3.4);
      g.beginPath();
      g.arc(962, y + 12, 15, 0, TAU);
      ink(g, ACAJOU, 4);
      g.lineWidth = 2.6;
      g.strokeStyle = GOLD_DARK;
      g.beginPath();
      for (let a = 0; a < 9; a += 0.25) {
        const r = 11 - a * 1.1;
        const px = 962 + Math.cos(a + 1) * r;
        const py = y + 12 + Math.sin(a + 1) * r;
        if (a === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke();
    };
    const drawSeated = (person, x, d, emote, g = c) => {
      if (!art || !person) return;
      const ghost = { ...person, body: { ...person.body, vx: 0, vy: 0, sit: true, ground: {}, aisle: false, climb: false, hop: false, d }, anim: { ...person.anim, turn: d }, vanish: 0, appear: 0, gesture: null, emote: emote ? { e: emote, at: performance.now() - 400, until: performance.now() + 9999 } : person.emote };
      g.save();
      g.translate(x, ASSISE);
      g.scale(PERSO, PERSO);
      art.drawCharacter(g, ghost, 0, 0, performance.now());
      g.restore();
    };
    // La courroie de cuir de la glace (on la tire pour la baisser), pendue sous l'appui, ses trous et son bout de laiton.
    c.save();
    c.translate(846, 524);
    c.rotate(sway);
    rr(c, -9, 0, 18, 92, 4);
    ink(c, "#7a4524", 3);
    c.fillStyle = "rgba(0, 0, 0, .45)";
    for (let y = 30; y < 84; y += 13) {
      c.beginPath();
      c.arc(0, y, 2.4, 0, TAU);
      c.fill();
    }
    rr(c, -11, -4, 22, 12, 3);
    ink(c, BRASS, 2.4);
    c.restore();
    miroir(banquette);
    banquette(c);
    // En face, le voyageur tourné vers moi ; moi, qui regarde dehors.
    if (o.companion?.person) drawSeated(o.companion.person, 1280 - ASSIS_X, 1, o.companion.sleep ? 9 : 0);
    drawSeated(o.me, ASSIS_X, -1, 0);
    miroir(accoudoir);
    accoudoir(c);
    const lights = noel() ? compartmentNoel(c, performance.now() / 1000) : null;
    if (c !== scene) {
      scene.save();
      scene.setTransform(1, 0, 0, 1, 0, 0);
      scene.drawImage(c.canvas, 0, 0);
      scene.restore();
      c = scene;
    }
    // Le soir : la voiture dans la pénombre, l'applique allumée.
    if (night > 0.02) {
      c.save();
      c.fillStyle = `rgba(16, 10, 34, ${0.38 * night})`;
      c.beginPath();
      c.rect(-10, -10, 1300, 760);
      c.roundRect(x0, y0, w, h, 30);
      c.fill("evenodd");
      c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(1150, 196, 10, 1150, 196, 520);
      g.addColorStop(0, `rgba(255, 200, 120, ${0.32 * night})`);
      g.addColorStop(1, "rgba(255, 160, 80, 0)");
      c.fillStyle = g;
      c.fillRect(600, -10, 700, 760);
      c.restore();
    }
    // Les ampoules de Noël brillent dans la pénombre.
    if (lights) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const t = performance.now() / 1000;
      for (const [x, y, color, n] of lights) xmasHalo(c, x, y + 6, color, blink(n, t) * (0.25 + 0.6 * night), 30);
      c.restore();
    }
  }

  // ---------- Le pays derrière la vitre ----------
  // Un cactus saguaro, ses bras, ses côtes et ses épines ; une fleur rose, parfois.
  function cactus(c, x, y, s, seed, fill, dark) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const arm = (side, at, len) => {
      c.beginPath();
      c.moveTo(side * 8, -at);
      c.lineTo(side * 24, -at);
      c.quadraticCurveTo(side * 30, -at, side * 30, -at - 8);
      c.lineTo(side * 30, -at - len);
      c.arc(side * 24, -at - len, 6, 0, Math.PI, true);
      c.lineTo(side * 18, -at - 8);
      c.lineTo(side * 8, -at - 8);
      c.closePath();
      ink(c, fill, 3);
    };
    arm(-1, 34 + (seed % 3) * 6, 26);
    if (seed % 4) arm(1, 52 - (seed % 2) * 8, 22);
    rr(c, -10, -96, 20, 98, [10, 10, 2, 2]);
    ink(c, fill, 3);
    c.fillStyle = dark;
    c.fillRect(2, -88, 4, 86);
    c.strokeStyle = "rgba(0, 0, 0, .25)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-3, -90);
    c.lineTo(-3, 0);
    c.stroke();
    if (seed % 3 === 0) {
      c.beginPath();
      c.arc(0, -98, 5, 0, TAU);
      ink(c, "#ff7ab0", 1.6);
    }
    c.restore();
  }
  // Une mesa : un plateau de roche rouge à strates, sa face d'ombre, son sommet éclairé.
  function mesa(c, x, base, w, hh, fill, dark, light) {
    const top = base - hh;
    const shape = () => {
      c.beginPath();
      c.moveTo(x, base);
      c.lineTo(x + w * 0.12, top + 10);
      c.lineTo(x + w * 0.16, top);
      c.lineTo(x + w * 0.84, top);
      c.lineTo(x + w * 0.88, top + 10);
      c.lineTo(x + w, base);
      c.closePath();
    };
    shape();
    ink(c, fill, 2.5, "rgba(60, 20, 20, .55)");
    shape();
    c.save();
    c.clip();
    c.fillStyle = light;
    c.fillRect(x, top, w, 8);
    c.strokeStyle = "rgba(90, 30, 20, .25)";
    c.lineWidth = 2;
    for (let k = 1; k < 4; k += 1) {
      c.beginPath();
      c.moveTo(x, top + (hh * k) / 4);
      c.lineTo(x + w, top + (hh * k) / 4 + 3);
      c.stroke();
    }
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(x + w * 0.7, top);
    c.lineTo(x + w * 0.84, top);
    c.lineTo(x + w, base);
    c.lineTo(x + w * 0.78, base);
    c.closePath();
    c.fill();
    c.restore();
  }
  // Les poteaux du télégraphe, qui filent, et leurs fils qui pendent de l'un à l'autre.
  function poles(c, [x0, y0, w, h], age, speed, color = "#3a2418") {
    const gap = (w + 300) / 2;
    const xs = [];
    for (let i = 0; i < 3; i += 1) xs.push(x0 - 150 + (((i * gap - age * speed) % (gap * 3)) + gap * 3) % (gap * 3));
    xs.sort((a, b) => a - b);
    c.strokeStyle = "rgba(40, 25, 30, .6)";
    c.lineWidth = 2;
    for (let i = 0; i < xs.length - 1; i += 1) {
      for (const dy of [56, 72]) {
        c.beginPath();
        c.moveTo(xs[i], y0 + dy);
        c.quadraticCurveTo((xs[i] + xs[i + 1]) / 2, y0 + dy + 34, xs[i + 1], y0 + dy);
        c.stroke();
      }
    }
    for (const x of xs) {
      rr(c, x - 7, y0 + 30, 14, h, 3);
      ink(c, color, 3);
      rr(c, x - 38, y0 + 50, 76, 9, 3);
      ink(c, color, 2.6);
      c.fillStyle = "#9fd8e8";
      for (const dx of [-30, -14, 14, 30]) {
        c.beginPath();
        c.arc(x + dx, y0 + 50, 3, 0, TAU);
        c.fill();
      }
    }
  }
  function skyOf(c, [x0, y0, w, h], day, warm) {
    const g = c.createLinearGradient(0, y0, 0, y0 + h);
    if (day > 0.5) {
      g.addColorStop(0, "#3d8fe8");
      g.addColorStop(0.55, "#9fcdf2");
      g.addColorStop(1, warm || "#ffd6a6");
    } else {
      g.addColorStop(0, "#0d1236");
      g.addColorStop(0.6, "#2a2560");
      g.addColorStop(1, "#5a3a6e");
    }
    c.fillStyle = g;
    c.fillRect(x0, y0, w, h);
    if (day <= 0.5) {
      c.fillStyle = "rgba(255, 250, 220, .85)";
      for (let i = 0; i < 40; i += 1) {
        c.beginPath();
        c.arc(x0 + rand(i) * w, y0 + rand(i + 50) * h * 0.6, 0.8 + rand(i + 9) * 1.4, 0, TAU);
        c.fill();
      }
    }
    // Le soleil (ou la lune), loin, qui ne bouge presque pas.
    const sx = x0 + w * 0.78;
    const sy = y0 + 86;
    const halo = c.createRadialGradient(sx, sy, 10, sx, sy, 110);
    halo.addColorStop(0, day > 0.5 ? "rgba(255, 245, 200, .55)" : "rgba(220, 230, 255, .3)");
    halo.addColorStop(1, "rgba(255, 245, 200, 0)");
    c.fillStyle = halo;
    c.fillRect(sx - 110, sy - 110, 220, 220);
    c.beginPath();
    c.arc(sx, sy, 32, 0, TAU);
    ink(c, day > 0.5 ? "#fff2b8" : "#eef0ff", 3, day > 0.5 ? "rgba(230, 150, 40, .6)" : "rgba(120, 130, 190, .6)");
  }
  function clouds(c, [x0, y0, w], age, day) {
    const Ink = window.Ink;
    if (!Ink?.cloud) return;
    for (let i = 0; i < 3; i += 1) {
      const x = x0 + ((((i * 380 + 120 - age * 14) % 1140) + 1140) % 1140) - 140;
      Ink.cloud(c, x, y0 + 60 + i * 34, 0.55 + 0.15 * (i % 2), { seed: 3 + i, fill: day > 0.5 ? "#ffffff" : "#5a5a8e", dark: day > 0.5 ? "rgba(150, 175, 230, .55)" : "rgba(30, 30, 70, .55)", ink: day > 0.5 ? "rgba(70, 100, 170, .5)" : "rgba(20, 20, 50, .5)" });
    }
  }
  // La fumée de la loco qui passe devant la vitre, de temps en temps.
  function smokeBy(c, [x0, y0, w], age, day) {
    for (let i = 0; i < 6; i += 1) {
      const k = ((age * 0.42 + i * 0.17) % 1.6);
      if (k > 1) continue;
      const x = x0 + w + 120 - k * (w + 300);
      const y = y0 + 28 + Math.sin(age * 1.7 + i) * 14 + k * 40;
      puff(c, x, y, 34 + i * 4 + k * 20, 0.6 * (1 - k * 0.7), day > 0.5 ? "238, 236, 240" : "120, 116, 140", i);
    }
  }

  /* D'Armadillo à Kafville : le désert (mesas, dunes, saguaros, rochers, un crâne de vache, un virevoltant), puis, à la
     fin (p), la ville rose au loin, le château et ses tours, le cerisier. o : age, p, day, smoke (false : pas de fumée). */
  function desert(c, win, o) {
    const [x0, y0, w, h] = win;
    const { age, day } = o;
    const p = o.p ?? 0;
    const lit = day > 0.5;
    skyOf(c, win, day, p > 0.7 ? "#ffc0d8" : "#ffd6a6");
    clouds(c, win, age, day);
    // Les mesas lointaines (lentes).
    for (let i = 0; i < 7; i += 1) {
      const x = x0 + ((((i * 250 - age * 26) % 1750) + 1750) % 1750) - 260;
      mesa(c, x, y0 + 292, 170 + rand(i) * 130, 70 + rand(i + 3) * 80, lit ? "#d9784e" : "#4a2e3a", lit ? "rgba(140, 50, 40, .35)" : "rgba(0, 0, 0, .3)", lit ? "rgba(255, 200, 150, .5)" : "rgba(160, 120, 160, .25)");
    }
    // La ville rose, à la fin : le château de Kafville, ses tours pointues, le cerisier.
    const city = smooth(0.62, 1, p);
    if (city > 0) {
      c.save();
      c.globalAlpha = city;
      const cx = x0 + w + 160 - city * 620;
      const pink = lit ? "#f29ac0" : "#6a3a6e";
      const roof = lit ? "#d6437a" : "#4a2050";
      for (const [dx, tw, th] of [[0, 46, 150], [70, 70, 110], [150, 40, 170], [210, 90, 90], [320, 50, 130]]) {
        rr(c, cx + dx, y0 + 296 - th, tw, th, 4);
        ink(c, pink, 3, "rgba(80, 20, 50, .6)");
        c.beginPath();
        c.moveTo(cx + dx - 6, y0 + 296 - th);
        c.lineTo(cx + dx + tw / 2, y0 + 296 - th - tw * 0.9);
        c.lineTo(cx + dx + tw + 6, y0 + 296 - th);
        c.closePath();
        ink(c, roof, 3, "rgba(80, 20, 50, .6)");
        c.fillStyle = lit ? "#ffe9a0" : "#ffd27a";
        c.fillRect(cx + dx + tw / 2 - 5, y0 + 296 - th + 22, 10, 14);
      }
      c.beginPath();
      c.arc(cx + 460, y0 + 236, 46, 0, TAU);
      c.arc(cx + 500, y0 + 256, 36, 0, TAU);
      c.arc(cx + 424, y0 + 260, 32, 0, TAU);
      ink(c, lit ? "#ffb3d1" : "#7a4a7e", 3, "rgba(80, 20, 50, .5)");
      c.restore();
    }
    // Les dunes du milieu, puis le sol.
    c.fillStyle = lit ? "#efb46a" : "#5a4034";
    c.beginPath();
    c.moveTo(x0, y0 + h);
    for (let x = 0; x <= w; x += 20) c.lineTo(x0 + x, y0 + 286 - Math.sin((x + age * 90) / 110) * 14 - Math.sin((x + age * 90) / 47) * 5);
    c.lineTo(x0 + w, y0 + h);
    c.closePath();
    c.fill();
    c.fillStyle = lit ? "#eaa556" : "#4a3428";
    c.fillRect(x0, y0 + 300, w, h - 300);
    c.fillStyle = lit ? "rgba(180, 100, 40, .3)" : "rgba(0, 0, 0, .25)";
    for (let i = 0; i < 12; i += 1) {
      const x = x0 + ((((i * 97 - age * 420) % 1164) + 1164) % 1164) - 100;
      c.beginPath();
      c.ellipse(x, y0 + 316 + (i % 4) * 22, 26 + (i % 3) * 10, 3, 0, 0, TAU);
      c.fill();
    }
    // Ce qui passe tout près : saguaros, rochers, un crâne, un virevoltant qui roule (plus vite).
    const near = 420 * (1 - city * 0.5);
    for (let i = 0; i < 16; i += 1) {
      const x = x0 + w + 80 + i * 150 - age * near;
      if (x < x0 - 120 || x > x0 + w + 120) continue;
      const y = y0 + 340 + rand(i) * 36;
      const kind = rand(i + 1);
      if (kind > 0.45 && city < 0.6) cactus(c, x, y, 0.8 + rand(i + 2) * 0.4, i, lit ? "#4aa04a" : "#1e3a26", lit ? "rgba(255, 255, 255, .25)" : "rgba(255, 255, 255, .08)");
      else if (kind > 0.3) {
        c.beginPath();
        c.ellipse(x, y, 30, 18, 0, Math.PI, 0);
        c.closePath();
        ink(c, lit ? "#c46a4a" : "#3a2428", 3);
        c.fillStyle = "rgba(255, 220, 190, .3)";
        c.fillRect(x - 18, y - 14, 14, 4);
      } else if (kind > 0.2) {
        // Le crâne de vache, blanchi, posé dans le sable.
        c.save();
        c.translate(x, y);
        c.beginPath();
        c.moveTo(-26, -12);
        c.quadraticCurveTo(-14, -2, -8, -8);
        c.moveTo(26, -12);
        c.quadraticCurveTo(14, -2, 8, -8);
        c.lineWidth = 6;
        c.strokeStyle = INK;
        c.stroke();
        c.lineWidth = 3;
        c.strokeStyle = "#f2ead6";
        c.stroke();
        rr(c, -10, -12, 20, 16, [6, 6, 8, 8]);
        ink(c, "#f2ead6", 2.4);
        c.fillStyle = INK;
        c.fillRect(-6, -7, 4, 4);
        c.fillRect(2, -7, 4, 4);
        c.restore();
      } else {
        const weed = window.Virevoltant;
        if (weed?.draw) weed.draw(c, x, y - 22 - Math.abs(Math.sin(age * 5 + i)) * 18, 22, -age * 12, i);
      }
    }
    poles(c, win, age, 1300);
    if (o.smoke !== false) smokeBy(c, win, age, day);
  }

  /* De Kafville à Armadillo : les lieux du Kafmonde (STAGES, trois choses chacun), des Toits aux dunes de l'Erg, et les
     mesas d'Armadillo tout au bout. o : age, length (la durée du trajet), day. */
  const STAGES = ["toits", "foret", "kafville", "plage", "oasis", "erg"];
  function kafmonde(c, win, o) {
    const [x0, y0, w, h] = win;
    const { age, day } = o;
    const lit = day > 0.5;
    const p = clamp(age / (o.length || 6.5), 0, 1);
    skyOf(c, win, day, p > 0.75 ? "#ffd6a6" : "#ffe3c6");
    clouds(c, win, age, day);
    // Les collines au loin, vertes, puis dorées en approchant du désert.
    const hill = lit ? (p > 0.7 ? "#e2b072" : "#8fc39a") : "#3a4a5e";
    c.fillStyle = hill;
    c.strokeStyle = lit ? "rgba(30, 60, 30, .35)" : "rgba(0, 0, 0, .3)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x0, y0 + h);
    for (let x = 0; x <= w; x += 20) c.lineTo(x0 + x, y0 + 250 - Math.sin((x + age * 40) / 90) * 26 - Math.sin((x + age * 40) / 37) * 6);
    c.lineTo(x0 + w, y0 + h);
    c.closePath();
    c.fill();
    c.stroke();
    // Tout au bout, les mesas rouges d'Armadillo.
    const arma = smooth(0.8, 1, p);
    if (arma > 0) {
      c.save();
      c.globalAlpha = arma;
      for (let i = 0; i < 3; i += 1) mesa(c, x0 + w + 80 - arma * 520 + i * 230, y0 + 290, 190, 90 + i * 20, lit ? "#d9784e" : "#4a2e3a", "rgba(140, 50, 40, .35)", "rgba(255, 200, 150, .5)");
      c.restore();
    }
    // Trois choses par lieu traversé : la dernière passe au milieu de la vitre à la fin.
    const items = STAGES.length * 3;
    const scroll = age * ((60 + (items - 1) * 180 + w / 2) / ((o.length || 6.5) - 0.5));
    for (let i = 0; i < items; i += 1) {
      const x = x0 + w + 60 + i * 180 - scroll;
      if (x < x0 - 200 || x > x0 + w + 200) continue;
      place(c, STAGES[Math.floor(i / 3)], x, y0 + 330, i, lit);
    }
    c.fillStyle = lit ? (p > 0.7 ? "#e6c07a" : "#b9a27a") : "#4a3f3a";
    c.fillRect(x0, y0 + 340, w, 60);
    c.fillStyle = "rgba(0, 0, 0, .15)";
    for (let i = 0; i < 10; i += 1) {
      const x = x0 + ((((i * 117 - age * 900) % 1170) + 1170) % 1170) - 100;
      c.fillRect(x, y0 + 352 + (i % 3) * 14, 40, 3);
    }
    poles(c, win, age, 1400, "#3a2c34");
    // Tout à la fin, le sable de l'Erg envahit la vitre.
    const sand = 0.85 * smooth(0.9, 1, p);
    if (sand > 0) {
      c.fillStyle = `rgba(240, 201, 138, ${sand})`;
      c.fillRect(x0, y0, w, h);
    }
    smokeBy(c, win, age, day);
  }
  // Ce qui passe derrière la vitre, selon le lieu traversé (dessiné comme le Kafmonde : contour d'encre, aplats).
  function place(c, stage, x, y, i, lit) {
    c.save();
    const dim = lit ? 1 : 0.55;
    const fill = (color, line = 3.4) => {
      c.globalAlpha = dim;
      ink(c, color, 0);
      c.globalAlpha = 1;
      c.lineWidth = line;
      c.strokeStyle = INK;
      c.stroke();
    };
    if (stage === "toits" || stage === "kafville") {
      const colors = stage === "toits" ? ["#e8913a", "#e5484d", "#58a6ff", "#ffd32e"] : ["#f29ac0", "#ff8ac0", "#ffd0e4", "#c98aff"];
      const hh = 90 + (i % 3) * 40;
      rr(c, x - 50, y - hh, 100, hh, 4);
      fill(colors[i % colors.length]);
      c.save();
      rr(c, x - 50, y - hh, 100, hh, 4);
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, .22)";
      c.fillRect(x - 50, y - hh, 8, hh);
      c.fillStyle = "rgba(0, 0, 0, .14)";
      c.fillRect(x + 36, y - hh, 14, hh);
      c.restore();
      c.beginPath();
      c.moveTo(x - 60, y - hh);
      c.lineTo(x, y - hh - 44);
      c.lineTo(x + 60, y - hh);
      c.closePath();
      fill(stage === "toits" ? "#5a4aa8" : "#d6437a");
      for (const wx of [-26, 12]) {
        rr(c, x + wx, y - hh + 18, 14, 20, [7, 7, 1, 1]);
        fill(lit ? "#ffe08a" : "#ffd27a", 2);
      }
      rr(c, x - 9, y - 30, 18, 30, [9, 9, 0, 0]);
      fill("#6b4425", 2.4);
    } else if (stage === "foret") {
      rr(c, x - 9, y - 64, 18, 64, 4);
      fill("#6b4425");
      c.beginPath();
      c.arc(x, y - 112, 50, 0, TAU);
      c.arc(x - 36, y - 84, 32, 0, TAU);
      c.arc(x + 36, y - 86, 34, 0, TAU);
      fill(i % 2 ? "#3f9a3a" : "#2f8a3a");
      c.fillStyle = "rgba(255, 255, 255, .18)";
      c.beginPath();
      c.ellipse(x - 14, y - 136, 18, 9, -0.4, 0, TAU);
      c.fill();
    } else if (stage === "plage") {
      rr(c, x - 90, y - 34, 180, 34, 6);
      fill("#4fb8e8", 2.4);
      c.fillStyle = "rgba(255, 255, 255, .6)";
      c.fillRect(x - 70, y - 26, 40, 3);
      c.lineWidth = 4;
      c.strokeStyle = INK;
      c.beginPath();
      c.moveTo(x, y - 34);
      c.lineTo(x, y - 108);
      c.stroke();
      c.beginPath();
      c.arc(x, y - 108, 42, Math.PI, TAU);
      c.closePath();
      fill(i % 2 ? "#e5484d" : "#ffd32e");
      c.save();
      c.beginPath();
      c.arc(x, y - 108, 42, Math.PI, TAU);
      c.closePath();
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, .7)";
      for (const a of [-0.6, 0.2]) {
        c.beginPath();
        c.moveTo(x, y - 108);
        c.lineTo(x + Math.cos(Math.PI * 1.5 + a) * 50, y - 108 + Math.sin(Math.PI * 1.5 + a) * 50);
        c.lineTo(x + Math.cos(Math.PI * 1.5 + a + 0.3) * 50, y - 108 + Math.sin(Math.PI * 1.5 + a + 0.3) * 50);
        c.closePath();
        c.fill();
      }
      c.restore();
    } else if (stage === "oasis") {
      c.beginPath();
      c.moveTo(x - 6, y);
      c.quadraticCurveTo(x + 16, y - 80, x - 4, y - 150);
      c.lineWidth = 15;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 10;
      c.strokeStyle = "#9a6438";
      c.stroke();
      for (let a = 0; a < 6; a += 1) {
        const ang = -Math.PI / 2 + (a - 2.5) * 0.62;
        c.beginPath();
        c.moveTo(x - 4, y - 150);
        c.quadraticCurveTo(x - 4 + Math.cos(ang) * 40, y - 172 + Math.sin(ang) * 20, x - 4 + Math.cos(ang) * 72, y - 140 + Math.sin(ang) * 30 + 26);
        c.quadraticCurveTo(x - 4 + Math.cos(ang) * 36, y - 150 + Math.sin(ang) * 10, x - 4, y - 146);
        fill("#3f9a3a", 3);
      }
      for (const dx of [-8, 2]) {
        c.beginPath();
        c.arc(x + dx, y - 140, 6, 0, TAU);
        fill("#e8913a", 2);
      }
    } else {
      c.beginPath();
      c.moveTo(x - 170, y + 2);
      c.quadraticCurveTo(x - 40, y - 120 - (i % 3) * 30, x + 170, y + 2);
      c.closePath();
      fill(i % 2 ? "#f0c98a" : "#e6b672", 3);
      c.save();
      c.clip();
      c.fillStyle = "rgba(160, 90, 30, .22)";
      c.beginPath();
      c.moveTo(x - 40, y - 120);
      c.quadraticCurveTo(x + 60, y - 60, x + 170, y + 2);
      c.lineTo(x - 40, y + 2);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // Le faisceau du phare, la nuit : un cône qui part de la lanterne, pâlit en s'éloignant et se perd tout à fait au
  // bout, les bords fondus (pas de triangle découpé). Peint une fois, à petite résolution (c'est une lumière douce) ;
  // les gares le posent en « screen » devant le nez, dans le sens de la marche (dir), long de length px.
  const BEAM = { length: 520, top: -84, bottom: 104, pad: 40, res: 0.5 };
  let beamSprite = null;
  function beamLayer() {
    const { length: L, top, bottom, pad, res } = BEAM;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((L + pad * 2) * res);
    canvas.height = Math.ceil((bottom - top + pad * 2) * res);
    const c = canvas.getContext("2d");
    c.scale(res, res);
    c.translate(pad, pad - top);
    // Plus clair près de la lanterne, puis de moins en moins, jusqu'à rien.
    const along = c.createLinearGradient(0, 0, L, 0);
    along.addColorStop(0, "rgba(255, 244, 205, 1)");
    along.addColorStop(0.2, "rgba(255, 242, 200, .86)");
    along.addColorStop(0.5, "rgba(255, 240, 195, .56)");
    along.addColorStop(0.8, "rgba(255, 238, 190, .2)");
    along.addColorStop(1, "rgba(255, 236, 190, 0)");
    c.fillStyle = along;
    // Des cônes de plus en plus ouverts, posés les uns sur les autres : le cœur est plein, les bords s'estompent.
    if ("filter" in c) c.filter = "blur(6px)";
    const N = 12;
    c.globalAlpha = 0.2;
    for (let i = 0; i < N; i += 1) {
      const k = 0.25 + (0.8 * i) / (N - 1);
      c.beginPath();
      c.moveTo(-6, -5);
      c.lineTo(L, top * k);
      c.lineTo(L, bottom * k);
      c.lineTo(-6, 5);
      c.closePath();
      c.fill();
    }
    return canvas;
  }
  function beam(c, x, y, alpha, dir = 1, length = BEAM.length) {
    if (alpha < 0.01) return;
    beamSprite ||= beamLayer();
    const { length: L, top, bottom, pad } = BEAM;
    const s = length / L;
    c.save();
    c.translate(x, y);
    c.scale(dir * s, s);
    c.globalAlpha = alpha;
    c.drawImage(beamSprite, -pad, top - pad, L + pad * 2, bottom - top + pad * 2);
    c.restore();
  }

  window.KafTrain = {
    RAIL_Y, LOCO, CAR, GAP, CARS, LENGTH, DOOR_AT, DOOR_W, DOOR_Y, WINDOWS, WIN_Y, WIN, WORLD, CAB, TOP,
    carLeft, onLoco, chimney, cylinder, lamp, valve, whistle, chuffs,
    draw, puff, beam, compartment, noelLights, views: { desert, kafmonde },
  };
})();
