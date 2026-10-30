/* Le Télésiège — la traversée entre le Pied des pistes et la Station. Pas un lieu : un trajet. On ne bouge pas,
   on est assis sur un siège qui monte le long de la pente enneigée, au-dessus des sapins, et l'on regarde.
   Dessiné sur une illustration (assets/monde/telesiege/telesiege.webp) : la pente, trois pylônes et le chalet,
   le ciel découpé (le vrai ciel passe derrière) et les câbles peints effacés : ils sont redessinés ici, avec leur
   affaissement entre deux pylônes.

   La scène est en 2,5D : la ligne file du bas à droite (au loin) vers le haut à gauche (tout près).
   - Deux câbles : la montée sur celui du dessus, devant les pylônes, de droite à gauche ; la descente sur l'autre,
     derrière eux, de gauche à droite. Le premier pylône est le plus proche, le troisième est loin : sièges et
     passagers rapetissent vers le fond, et ralentissent à l'écran (même vitesse vraie tout du long).
   - 14 sièges tournent en boucle sur l'horloge commune (tout le monde voit les mêmes) : 36 s de montée à l'écran,
     6 s pour faire le tour de la poulie là-haut (hors de l'écran), 36 s de descente, 6 s de tour en bas.
   - Un passager par siège, dans l'ordre où l'on est monté : son corps (body.x, body.y, body.d) ne sert qu'à dire
     aux autres quel départ il prend et quand il s'est assis (voir « Les passagers »). La carte le dessine elle-même
     (drawsPeople) et fait suivre son pseudo et ses bulles (offsetX / offsetY). Pas de déplacements (still) ;
     le tchat, les smileys et les sons restent là.
   - Au passage de chaque poulie, le siège tressaute et l'on entend un « clac ». Le vent le balance un peu.
   - Neige qui tombe, buée du souffle, écharpe au vent, skieurs qui descendent la pente en dessous.
   - Ce qui s'entend : sound.js, ambiance « telesiege » (vent, grincement du câble, ronron de la poulie).

   En bas : on monte depuis le Pied des pistes (sortie vers « telesiege », spawn boardUp), on y revient à la fin de
   la descente (Maps.pistes.liftLanding, sinon son spawn). En haut : la montée mène à la Station (carte « station »,
   Maps.station.liftLanding : on y arrive assis sur un de ses sièges), et l'on en redescend avec boardDown. Si la
   Station manquait, le siège ferait le tour de la poulie et redescendrait, et le haut-parleur du chalet s'excuserait. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const { W, H, SIGN } = Maps;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const mod = (a, n) => ((a % n) + n) % n;
  const frac = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const hash = (text) => {
    let h = 7;
    for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  };
  const decor = () => Maps.telesiege?.img?.decor || null;
  const sfx = (name, x, vol = 1) => window.WorldSound?.play(name, { x, vol });

  // L'illustration fait 3344 px de large : relevés en px de l'illustration, × K pour la carte.
  const K = W / 3344;

  // ---------- Les câbles (relevés sur l'illustration) ----------

  // Le tracé peint de chaque câble, d'un bord à l'autre : il plie un peu sur chaque poulie.
  const UP_LINE = [[337, 0], [580, 125.5], [880, 272], [1240, 449], [1600, 631.5], [1960, 812.5], [2140, 903.5], [2260, 955], [2320, 987], [2390, 1023.5], [2500, 1089], [2600, 1148.5], [2700, 1209], [2800, 1269.5], [2900, 1330.5], [3000, 1392.5], [3100, 1452.5], [3130, 1469], [3240, 1515], [3260, 1515], [3320, 1543], [3344, 1555]];
  const LOW_LINE = [[78, 0], [100, 11.5], [220, 68.7], [340, 124.9], [400, 152.5], [460, 183.6], [820, 357.7], [1000, 444], [1300, 590], [1600, 735.5], [1900, 883.5], [1960, 913], [2020, 949], [2330, 1093], [2400, 1134.5], [2500, 1190], [2600, 1246], [2700, 1302], [2800, 1359.5], [2900, 1416], [3000, 1473], [3050, 1497], [3240, 1571], [3260, 1580], [3300, 1600], [3344, 1621]];
  // Les poulies : là où chaque câble repose sur un pylône (le câble y est tendu, il s'affaisse entre deux).
  const UP_PULLEYS = [873, 2386, 3252];
  const LOW_PULLEYS = [463, 2020, 3050];
  // Les pylônes (crosse, fût) : redessinés par-dessus les sièges de la descente, qui passent derrière.
  const PYLONS = [
    [[425, 180], [520, 150], [600, 112], [690, 112], [700, 170], [860, 230], [905, 250], [912, 335], [860, 350], [770, 325], [700, 305], [700, 380], [697, 670], [598, 670], [598, 380], [560, 330], [500, 285], [425, 262]],
    [[1985, 958], [2050, 925], [2160, 890], [2295, 880], [2305, 955], [2420, 1000], [2462, 1030], [2462, 1110], [2410, 1122], [2300, 1092], [2290, 1118], [2244, 1130], [2244, 1425], [2152, 1425], [2152, 1125], [2110, 1080], [2060, 1052], [1990, 1030]],
    [[3025, 1500], [3080, 1475], [3150, 1455], [3205, 1462], [3245, 1495], [3292, 1505], [3298, 1562], [3250, 1570], [3190, 1562], [3174, 1582], [3174, 1882], [3126, 1882], [3126, 1582], [3100, 1572], [3025, 1578]],
  ];
  // La profondeur : la taille des choses le long de la ligne (1 au premier pylône), d'après les pylônes peints.
  const DEPTH = [[-600, 1.1], [668, 1], [2225, 0.92], [3160, 0.55], [3344, 0.48], [4000, 0.4]];
  function depthAt(x) {
    for (let i = 1; i < DEPTH.length; i += 1) {
      if (x <= DEPTH[i][0]) {
        const [x0, s0] = DEPTH[i - 1];
        const [x1, s1] = DEPTH[i];
        return s0 + ((s1 - s0) * (x - x0)) / (x1 - x0);
      }
    }
    return DEPTH[DEPTH.length - 1][1];
  }

  // Le câble tel qu'on le dessine : le tracé peint, prolongé hors de l'écran (les gares sont hors champ), plus
  // une chaînette entre deux poulies. Échantillonné, avec la distance « vraie » parcourue (divisée par la taille) :
  // un siège qui avance à vitesse constante ralentit à l'écran en s'éloignant.
  const SAG = 0.012;
  function cable(line, pulleys, back) {
    const [a, b] = line;
    const [c, d] = line.slice(-2);
    // Juste assez pour qu'un siège y soit tout entier hors champ.
    const first = [a[0] - ((b[0] - a[0]) / (b[1] - a[1])) * (a[1] + 300), -300];
    const last = [d[0] + 140, d[1] + ((d[1] - c[1]) / (d[0] - c[0])) * 140];
    const points = [first, ...line, last];
    const baseY = (x) => {
      for (let i = 1; i < points.length; i += 1) {
        if (x <= points[i][0]) {
          const [x0, y0] = points[i - 1];
          const [x1, y1] = points[i];
          return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
        }
      }
      return points[points.length - 1][1];
    };
    // Les travées : de la gare d'en haut (loin hors champ) à la première poulie, de poulie en poulie, puis
    // jusqu'à la gare d'en bas.
    const spans = [first[0] - 700, ...pulleys, last[0] + 700];
    const sagAt = (x) => {
      for (let i = 1; i < spans.length; i += 1) {
        if (x <= spans[i]) {
          const x0 = spans[i - 1];
          const x1 = spans[i];
          const u = (x - x0) / (x1 - x0);
          return 4 * SAG * (x1 - x0) * depthAt((x0 + x1) / 2) * u * (1 - u);
        }
      }
      return 0;
    };
    const X = [];
    const Y = [];
    const S = [];
    const D = [];
    let dist = 0;
    for (let x = first[0]; x <= last[0]; x += 8) {
      const px = x * K;
      const py = (baseY(x) + sagAt(x)) * K;
      const s = depthAt(x) * (back ? 0.92 : 1);
      if (X.length) dist += Math.hypot(px - X[X.length - 1], py - Y[Y.length - 1]) / s;
      X.push(px);
      Y.push(py);
      S.push(s);
      D.push(dist);
    }
    const at = (x) => {
      let i = 0;
      while (i < X.length - 1 && X[i + 1] < x * K) i += 1;
      return D[i];
    };
    return { X, Y, S, D, L: dist, back, pulleys: pulleys.map(at) };
  }
  const UP = cable(UP_LINE, UP_PULLEYS, false);
  const DOWN = cable(LOW_LINE, LOW_PULLEYS, true);

  // Un point du câble à la distance d (depuis le bout d'en haut), et sa pente.
  function pointAt(line, d) {
    const { X, Y, S, D } = line;
    let lo = 0;
    let hi = D.length - 1;
    d = clamp(d, 0, line.L);
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (D[mid] <= d) lo = mid;
      else hi = mid;
    }
    const u = D[hi] > D[lo] ? (d - D[lo]) / (D[hi] - D[lo]) : 0;
    return { x: X[lo] + (X[hi] - X[lo]) * u, y: Y[lo] + (Y[hi] - Y[lo]) * u, s: S[lo] + (S[hi] - S[lo]) * u, slope: Math.atan2(Y[hi] - Y[lo], X[hi] - X[lo]) };
  }

  // ---------- La boucle des sièges (horloge commune) ----------

  const RIDE = 36;
  const TURN = 6;
  const LOOP = 2 * (RIDE + TURN);
  const SEATS = 14;
  const GAP = LOOP / SEATS;
  const phaseOf = (k, t) => mod(t + k * GAP, LOOP);

  // Où est le siège k : sur la montée (de droite à gauche), dans un tour de poulie (hors champ), sur la descente.
  function seatAt(k, t) {
    const ph = phaseOf(k, t);
    if (ph < RIDE) return { line: UP, d: UP.L * (1 - ph / RIDE), dir: -1, speed: UP.L / RIDE, ph };
    if (ph < RIDE + TURN) return { turn: "top", ph };
    if (ph < 2 * RIDE + TURN) return { line: DOWN, d: DOWN.L * ((ph - RIDE - TURN) / RIDE), dir: 1, speed: DOWN.L / RIDE, ph };
    return { turn: "bottom", ph };
  }

  // Le balancement : une secousse amortie après chaque poulie, et le vent, doucement.
  function swingOf(seat, k, t) {
    const { line, d, dir, speed } = seat;
    let since = 99;
    for (const p of line.pulleys) {
      const ago = dir < 0 ? (p - d) / speed : (d - p) / speed;
      if (ago >= 0 && ago < since) since = ago;
    }
    const jolt = since < 7 ? 0.16 * Math.exp(-since / 1.5) * Math.sin(since * 4.4) : 0;
    const bump = since < 0.3 ? Math.sin((since / 0.3) * Math.PI) : 0;
    const wind = 0.035 * Math.sin(t * 0.83 + k * 1.7) + 0.02 * Math.sin(t * 2.1 + k);
    return { angle: jolt * dir + wind, bump, since };
  }

  // Le siège, vu de côté, accroché au câble en (0, 0), tourné vers dir. Le dossier derrière, le banc, puis le
  // garde-corps et le repose-pieds devant le passager (front).
  const STEEL = "#2f3a48";
  const STEEL_LIGHT = "#5d6f86";
  const SEAT = "#c8423a";
  const SEAT_LIGHT = "#e87a55";
  const INK = "#1b1424";
  const BENCH = 74;
  function drawChair(ctx, dir, front, empty) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (!front) {
      // La pince sur le câble.
      ctx.fillStyle = STEEL;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-7, -4, 14, 9, 3);
      ctx.fill();
      ctx.stroke();
      // La suspente : elle descend derrière le dossier.
      const bx = -dir * 20;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(0, 14);
      ctx.quadraticCurveTo(0, 22, bx, 28);
      ctx.lineTo(bx, BENCH + 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = STEEL_LIGHT;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Le dossier.
      ctx.beginPath();
      ctx.roundRect(bx - 4.5, BENCH - 30, 9, 30, 3);
      ctx.fillStyle = SEAT;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Le banc, et son coussin.
      ctx.beginPath();
      ctx.roundRect(-24, BENCH, 48, 8, 3);
      ctx.fillStyle = SEAT;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = SEAT_LIGHT;
      ctx.fillRect(-21, BENCH + 1.5, 42, 2);
      // La neige posée sur un siège vide.
      if (empty) {
        ctx.fillStyle = "#f4f7ff";
        ctx.beginPath();
        ctx.ellipse(dir * 2, BENCH - 1, 13, 3.5, 0, Math.PI, 0);
        ctx.fill();
      }
      return;
    }
    // Le garde-corps : il part du haut de la suspente, passe au-dessus des genoux et descend au repose-pieds.
    const bx = -dir * 20;
    ctx.beginPath();
    ctx.moveTo(bx * 0.6, 26);
    ctx.quadraticCurveTo(dir * 30, 28, dir * 30, BENCH - 6);
    ctx.lineTo(dir * 30, BENCH + 26);
    ctx.lineTo(dir * 14, BENCH + 26);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = STEEL_LIGHT;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Les jambes qui pendent sous le banc et se balancent (chacun à son rythme).
  function dangle(ctx, person, dir, t, slot) {
    const Art = window.WorldArt;
    const color = Art?.COLORS?.[person.look?.c]?.body || "#7a7a9a";
    const boot = Art?.shade ? Art.shade(color, -0.42) : "#333";
    const seed = hash(person.id) % 97;
    ctx.save();
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      const swing = Math.sin(t * 2.4 + seed + (side > 0 ? 0 : 1.9)) * 0.35;
      const hx = dir * (6 + side * 4);
      const hy = -1;
      const fx = hx + Math.sin(swing) * 14 + dir * 3;
      const fy = hy + Math.cos(swing) * 14;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(fx, fy);
      ctx.strokeStyle = Art?.INK || INK;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fx + dir * 2, fy + 1, 6, 3.6, 0, 0, TAU);
      ctx.fillStyle = boot;
      ctx.fill();
      ctx.strokeStyle = Art?.INK || INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // L'écharpe : un tour de cou, et un pan qui flotte derrière (le siège avance, le vent souffle).
  const SCARVES = [["#e94b3c", "#f5f0e6"], ["#2f6fd6", "#f2d14b"], ["#3c9a5a", "#f5f0e6"], ["#8b4fc9", "#f39ac0"], ["#f08a24", "#3a2a50"]];
  function drawScarf(ctx, person, dir, t) {
    const [a, b] = SCARVES[hash(person.id) % SCARVES.length];
    const y = -16;
    ctx.save();
    ctx.lineCap = "round";
    // Le pan, ondulé.
    const n = 6;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const u = i / n;
      pts.push([-dir * (10 + u * 26), y + 2 + u * 5 + Math.sin(t * 9 - u * 5 + hash(person.id)) * 3.5 * u]);
    }
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = a;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = b;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.setLineDash([]);
    // Le tour de cou.
    ctx.beginPath();
    ctx.ellipse(0, y, 17, 4.5, 0, 0, Math.PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = a;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  // La buée du souffle, devant la bouche, toutes les trois secondes environ.
  function drawBreath(ctx, person, dir, t) {
    const period = 2.6 + (hash(person.id) % 7) * 0.1;
    const age = mod(t + (hash(person.id) % 100) / 37, period);
    if (age > 1.3) return;
    const u = age / 1.3;
    ctx.save();
    ctx.globalAlpha = 0.55 * (1 - u) * Math.min(1, u * 6);
    ctx.fillStyle = "#f4f8ff";
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(dir * (20 + u * 22 + i * 5), -30 - u * 10 - i * 2, 3 + u * 6 + i * 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Les passagers ----------

  // Un passager par siège, dans l'ordre où l'on est monté. Les départs se suivent toutes les GAP secondes : le
  // départ j part à T = j × GAP (de la gare d'en bas pour la montée, du tour de poulie d'en haut pour la descente)
  // sur le siège mod(-j, 14) ou mod(7 - j, 14). Chaque passager publie dans son corps (relayé par le serveur) :
  //   x = 105 + 10 × (j mod 400)        le départ qu'il prend ;
  //   y = -1100 + (dixièmes de s mod 18000) / 10   l'heure commune où il s'est assis (sous H + 80 : plus bas, le jeu
  //                                       croirait qu'on est tombé de la carte), au Pied des pistes, à la
  //                                       Station, ou en arrivant ici) ;
  //   d = -1 à la montée, +1 à la descente.
  // Tous les clients rangent les passagers de la même façon (par heure d'embarquement, puis par id) et donnent à
  // chacun le premier départ libre après celui du précédent : le premier monté est devant, le deuxième juste
  // derrière, etc. Un siège déjà à l'écran ne change plus de passager.
  const START = { up: 0, down: RIDE + TURN };
  const departAt = (j) => j * GAP;
  const seatOfDepart = (j, up) => mod((up ? START.up : START.down) / GAP - j, SEATS);
  // Le nombre entier ≡ v (mod n) le plus proche de near.
  const unwrap = (v, n, near) => v + n * Math.round((near - v) / n);
  const codeOf = (j, tb) => ({ x: 105 + mod(j, 400) * 10, y: -1100 + mod(Math.round(tb * 10), 18000) / 10 });
  function readCode(body, t) {
    const n = (body.x - 105) / 10;
    if (Math.abs(n - Math.round(n)) > 0.02 || n < -0.01 || n > 399.01 || Math.abs(body.d) !== 1) return null;
    const v = Math.round((body.y + 1100) * 10);
    if (v < 0 || v >= 18000) return null;
    return { j: unwrap(Math.round(n), 400, t / GAP), tb: unwrap(v, 18000, t * 10) / 10, up: body.d < 0 };
  }

  // Le départ de chacun (par id), gardé d'une image à l'autre : un siège parti ne change plus de passager.
  const assigned = new Map();
  function assign(crowd, t) {
    const lists = { up: [], down: [] };
    for (const person of crowd) {
      const code = readCode(person.body, t);
      if (code) (code.up ? lists.up : lists.down).push({ person, ...code });
    }
    const out = new Map();
    for (const [key, list] of Object.entries(lists)) {
      list.sort((a, b) => a.tb - b.tb || String(a.person.id).localeCompare(String(b.person.id)));
      const taken = new Set();
      const kept = list.filter((r) => {
        const held = assigned.get(r.person.id);
        // Parti (ou sur le point d'apparaître) : il garde son siège, les autres font avec.
        return held && held.up === (key === "up") && t > departAt(held.j) - 2;
      });
      for (const r of kept) taken.add(assigned.get(r.person.id).j);
      let last = -Infinity;
      for (const r of list) {
        let j;
        if (kept.includes(r)) j = assigned.get(r.person.id).j;
        else {
          j = Math.max(r.j, last + 1);
          while (taken.has(j)) j += 1;
          taken.add(j);
        }
        last = Math.max(last, j);
        out.set(r.person.id, { j, up: key === "up" });
      }
    }
    assigned.clear();
    for (const [id, a] of out) assigned.set(id, a);
    return out;
  }

  // Mon trajet : mon départ, quand il finit, et où l'on descend.
  const ride = { person: null, j: 0, k: 0, up: true, tb: 0, end: 0, to: null, go: null, lastD: null, said: 0, line: 0 };
  const summit = () => Boolean(Maps.station?.name);
  const bottomMap = () => (Maps.pistes?.name ? "pistes" : "gare");
  // Les cartes d'où l'on embarque (Pied des pistes, Station) disent quand on s'est assis : c'est l'ordre de passage.
  let seatedAt = -1e9;
  function boarded(t) { seatedAt = t; }

  function board(me, t) {
    const up = me.body.y < 350;
    // Le premier départ qui n'est pas déjà passé (on a 1,5 s pour s'installer).
    const j = Math.ceil((t - 1.5) / GAP);
    const tb = t - seatedAt < 90 ? seatedAt : t;
    seatedAt = -1e9;
    Object.assign(ride, { person: me, j, up, tb, to: up && summit() ? "station" : "bottom", go: null, lastD: null, said: 0, line: hash(`${t | 0}`) });
    publish(me, j);
  }
  function publish(me, j) {
    const code = codeOf(j, ride.tb);
    Object.assign(me.body, { x: code.x, y: code.y, prevX: code.x, prevY: code.y, vx: 0, vy: 0, d: ride.up ? -1 : 1 });
  }
  // Mon départ, tel que tout le monde le calcule : si quelqu'un est monté avant moi sur le même, je prends le suivant.
  function settle(me, mine) {
    if (mine && mine.j !== ride.j) {
      ride.j = mine.j;
      publish(me, mine.j);
    }
    ride.k = seatOfDepart(ride.j, ride.up);
    // Montée sans Station : tour de poulie et redescente (un tour presque complet).
    const span = ride.to === "station" ? RIDE + 1 : ride.up ? 2 * RIDE + TURN + 1 : RIDE + 1;
    ride.end = departAt(ride.j) + span;
  }

  // Le haut-parleur du chalet, quand on arrive en haut et que la Station n'est pas ouverte.
  const ANNOUNCES = [
    "Le sommet ouvre bientôt. Demi-tour !",
    "La raclette chauffe encore. On redescend.",
    "Buvette fermée. Profitez de la vue.",
    "Pas de fondue aujourd'hui. Gardez les bras dedans.",
  ];

  // ---------- Les skieurs (sur l'horloge commune) ----------

  // Des couloirs de neige sous la ligne, du haut à gauche vers le bas à droite (relevés sur l'illustration, en px
  // de la carte), avec la taille du skieur au départ et à l'arrivée.
  const LANES = [
    { pts: [[537, 468], [652, 522], [767, 568], [883, 614], [998, 660]], size: [0.5, 0.68], wide: 14 },
    { pts: [[583, 537], [700, 580], [820, 625], [960, 680], [1060, 712]], size: [0.58, 0.75], wide: 16 },
  ];
  const JACKETS = ["#e2483d", "#2f7fe0", "#f2b630", "#33a36b", "#a659d8", "#f07aa8"];
  const SKIERS = [
    { lane: 0, period: 23, off: 0, run: 9 },
    { lane: 1, period: 31, off: 11, run: 10 },
    { lane: 1, period: 19, off: 5, run: 8 },
    { lane: 0, period: 37, off: 22, run: 11 },
  ];
  function along(pts, u) {
    const lens = [];
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      lens.push(l);
      total += l;
    }
    let d = u * total;
    for (let i = 0; i < lens.length; i += 1) {
      if (d <= lens[i] || i === lens.length - 1) {
        const v = lens[i] ? d / lens[i] : 0;
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        return { x: x0 + (x1 - x0) * v, y: y0 + (y1 - y0) * v, a: Math.atan2(y1 - y0, x1 - x0) };
      }
      d -= lens[i];
    }
    return { x: pts[0][0], y: pts[0][1], a: 0 };
  }
  function drawSkiers(ctx, t) {
    // La nuit, les pistes sont fermées.
    if ((window.WorldSky?.state?.().light ?? 1) < 0.35) return;
    SKIERS.forEach((skier, i) => {
      const round = Math.floor((t + skier.off) / skier.period);
      const age = mod(t + skier.off, skier.period);
      if (age > skier.run) return;
      // De 1 h à 8 h (heure de Paris), presque tout le monde dort (sky.js) : une descente sur dix, à peu près.
      if (window.WorldSky?.asleep?.(`telesiege-skieur${i}-${round}`, t)) return;
      const lane = LANES[skier.lane];
      const u = age / skier.run;
      const p = along(lane.pts, u);
      // Le slalom : de part et d'autre du couloir.
      const wave = Math.sin(u * TAU * 3 + round);
      const nx = -Math.sin(p.a);
      const ny = Math.cos(p.a);
      const x = p.x + nx * wave * lane.wide;
      const y = p.y + ny * wave * lane.wide * 0.5;
      const s = lane.size[0] + (lane.size[1] - lane.size[0]) * u;
      const fade = Math.min(1, age / 0.6, (skier.run - age) / 0.6);
      const carve = Math.cos(u * TAU * 3 + round);
      const jacket = JACKETS[(i + round) % JACKETS.length];
      ctx.save();
      ctx.globalAlpha = fade;
      // La gerbe de neige dans les virages.
      if (Math.abs(carve) > 0.6) {
        ctx.fillStyle = "rgba(250, 252, 255, .8)";
        for (let j = 0; j < 4; j += 1) {
          ctx.beginPath();
          ctx.arc(x - Math.cos(p.a) * (8 + j * 5) * s + carve * j * 2, y - 2 - j * 2 * s, (3 + j) * s, 0, TAU);
          ctx.fill();
        }
      }
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.rotate(p.a * 0.35 + carve * 0.18);
      ctx.lineCap = "round";
      // Les skis.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(-12, 3);
      ctx.lineTo(18, 3);
      ctx.stroke();
      // Les bâtons.
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2, -18);
      ctx.lineTo(-14, -2);
      ctx.moveTo(6, -18);
      ctx.lineTo(-6, 0);
      ctx.stroke();
      // Le corps, accroupi, et la tête au bonnet.
      ctx.fillStyle = jacket;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(1, -12, 7, 10, 0.35, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2b3a";
      ctx.beginPath();
      ctx.roundRect(-4, -5, 11, 6, 2);
      ctx.fill();
      ctx.fillStyle = "#ffd7b8";
      ctx.beginPath();
      ctx.arc(6, -25, 5.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = JACKETS[(i + round + 2) % JACKETS.length];
      ctx.beginPath();
      ctx.arc(6, -26, 5.8, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f5f0e6";
      ctx.beginPath();
      ctx.arc(6, -32, 2.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    });
  }

  // ---------- La neige qui tombe ----------

  // Une neige fine derrière les sièges, des flocons plus gros devant : la même pour tout le monde.
  function drawSnow(ctx, t, near) {
    const count = near ? 46 : 110;
    ctx.fillStyle = near ? "rgba(255, 255, 255, .92)" : "rgba(255, 255, 255, .7)";
    for (let i = 0; i < count; i += 1) {
      const seed = i + (near ? 500 : 0);
      const speed = near ? 70 + frac(seed) * 50 : 30 + frac(seed) * 30;
      const r = near ? 2 + frac(seed * 3) * 2.2 : 0.8 + frac(seed * 3) * 1.3;
      const y = mod(frac(seed * 7) * (H + 40) + t * speed, H + 40) - 20;
      const x = mod(frac(seed * 13) * (W + 80) + t * speed * 0.45 + Math.sin(t * 0.7 + seed) * 14, W + 80) - 40;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }

  // ---------- Le décor ----------

  // Les pylônes découpés de l'illustration (à la résolution de la carte × 2), prêts à repasser devant.
  let occluders = null;
  function makeOccluders(image) {
    const sx = image.width / 3344;
    return PYLONS.map((poly) => {
      const xs = poly.map(([x]) => x);
      const ys = poly.map(([, y]) => y);
      const x0 = Math.min(...xs) * K - 2;
      const y0 = Math.min(...ys) * K - 2;
      const w = Math.max(...xs) * K + 2 - x0;
      const h = Math.min(H, Math.max(...ys) * K + 2) - y0;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w * 2);
      canvas.height = Math.ceil(h * 2);
      const c = canvas.getContext("2d");
      c.scale(2, 2);
      c.translate(-x0, -y0);
      c.beginPath();
      poly.forEach(([x, y], i) => (i ? c.lineTo(x * K, y * K) : c.moveTo(x * K, y * K)));
      c.closePath();
      c.clip();
      c.drawImage(image, 0, 0, image.width, image.height, 0, 0, W, (image.height / sx) * K);
      return { canvas, x: x0, y: y0, w, h };
    });
  }

  function paintSky() {}
  function paintBack(ctx) {
    const image = decor();
    if (!image) {
      // Sans l'image : une pente de neige toute simple.
      ctx.fillStyle = "#eef3fb";
      ctx.beginPath();
      ctx.moveTo(0, 140);
      ctx.lineTo(W, 600);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      return;
    }
    const sx = image.width / 3344;
    ctx.drawImage(image, 0, 0, W, (image.height / sx) * K);
  }

  // Un câble : un trait sombre, un reflet clair.
  function drawCable(ctx, line) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < line.X.length; i += 2) {
      if (line.X[i] < -60 || line.X[i] > W + 60) continue;
      ctx.lineTo(line.X[i], line.Y[i]);
    }
    ctx.strokeStyle = "#1e0f3a";
    ctx.lineWidth = line.back ? 3 : 3.6;
    ctx.stroke();
    ctx.strokeStyle = "rgba(160, 140, 220, .55)";
    ctx.lineWidth = 1;
    ctx.translate(0, -0.8);
    ctx.stroke();
    ctx.restore();
  }

  // Un siège et ses passagers. Les pseudos et les bulles suivent (offsetX / offsetY).
  function drawSeat(ctx, k, seat, riders, t, now) {
    const p = pointAt(seat.line, seat.d);
    const s = p.s;
    if (p.x < -80 || p.x > W + 80 || p.y > H + 120 || p.y < -150) return;
    const { angle, bump } = swingOf(seat, k, t);
    const dir = seat.dir;
    const gy = p.y - bump * 3 * s;
    ctx.save();
    ctx.translate(p.x, gy);
    ctx.scale(s, s);
    ctx.rotate(angle);
    drawChair(ctx, dir, false, !riders.length);
    // Les passagers, côte à côte sur le banc (trois places), du fond vers l'avant.
    riders.forEach((person, slot) => {
      const shift = [0, 15, -15][slot % 3] * -dir;
      const fx = shift;
      const fy = BENCH + 8;
      ctx.save();
      ctx.translate(fx, fy);
      dangle(ctx, person, dir, t, slot);
      const ghost = {
        ...person,
        body: { ...person.body, vx: 0, vy: 0, sit: false, ground: null, climb: false, swim: false, sliding: false, dance: false, aisle: false, d: dir, time: 0, landed: -9, jumped: -9 },
        anim: { ...person.anim, turn: dir },
        windLean: 0,
        vanish: 0,
        appear: 0,
      };
      const Art = window.WorldArt;
      const Fete = window.WorldFete;
      if (Fete) Fete.person(ctx, ghost, 0, 0, now);
      else Art?.drawCharacter(ctx, ghost, 0, 0, now);
      drawScarf(ctx, person, dir, t);
      drawBreath(ctx, person, dir, t);
      ctx.restore();
      // Où le jeu met le pseudo et les bulles : aux pieds, rapetissés comme le passager.
      const c = Math.cos(angle);
      const sn = Math.sin(angle);
      const lx = fx * c - fy * sn;
      const ly = fx * sn + fy * c;
      const body = person.body;
      body.prevX = body.x;
      body.prevY = body.y;
      person.offsetX = p.x + lx * s - body.x;
      person.offsetY = gy + ly * s - body.y;
      person.sink = 0;
      person.depthScale = s;
      person.onSeat = true;
      // Le froid tient éveillé : on ne pique pas du nez sur un télésiège.
      if (person.anim) person.anim.still = 0;
    });
    drawChair(ctx, dir, true);
    ctx.restore();
  }

  function animate(ctx, t, crowd) {
    const now = performance.now();
    const me = crowd.find((person) => person.isMe);
    if (me && ride.person !== me) board(me, t);
    // Qui est sur quel siège : un par siège, et seulement pendant son trajet (le siège d'avant ou d'après est vide).
    const seats = assign(crowd, t);
    if (me) settle(me, seats.get(me.id));
    const bySeat = new Map();
    for (const person of crowd) {
      person.onSeat = false;
      const a = seats.get(person.id);
      if (!a) continue;
      const since = t - departAt(a.j);
      const span = a.up ? 2 * RIDE + TURN + 1 : RIDE + 1;
      if (since < -1 || since > span) continue;
      bySeat.set(seatOfDepart(a.j, a.up), [person]);
    }

    drawSnow(ctx, t, false);
    drawSkiers(ctx, t);

    const down = [];
    const up = [];
    for (let k = 0; k < SEATS; k += 1) {
      const seat = seatAt(k, t);
      if (seat.line) (seat.line === UP ? up : down).push([k, seat]);
    }
    // La descente, derrière les pylônes.
    drawCable(ctx, DOWN);
    for (const [k, seat] of down) drawSeat(ctx, k, seat, bySeat.get(k) || [], t, now);
    if (!occluders && decor()) occluders = makeOccluders(decor());
    for (const o of occluders || []) ctx.drawImage(o.canvas, o.x, o.y, o.w, o.h);
    // La montée, devant.
    drawCable(ctx, UP);
    for (const [k, seat] of up.sort((a, b) => a[1].d - b[1].d)) drawSeat(ctx, k, seat, bySeat.get(k) || [], t, now);

    // Un passager dont le siège est hors champ (dans un tour de poulie) : son pseudo part avec lui.
    for (const person of crowd) {
      if (person.onSeat) continue;
      person.offsetX = -2000 - person.body.x;
      person.offsetY = 0;
      person.sink = 0;
      person.body.prevX = person.body.x;
      person.body.prevY = person.body.y;
    }

    if (me) myRide(ctx, me, t);
  }

  // Mon trajet : les poulies qui claquent, l'annonce en haut, et la fin (on descend sur la carte suivante).
  function myRide(ctx, me, t) {
    const seat = seatAt(ride.k, t);
    if (seat.line) {
      const p = pointAt(seat.line, seat.d);
      // Au retour d'arrière-plan, le siège a sauté plus loin : on ne rejoue pas les poulies passées sans nous.
      if (ride.lastD !== null && ride.lastLine === seat.line && Math.abs(seat.d - ride.lastD) < seat.speed * 0.5) {
        for (const pulley of seat.line.pulleys) {
          if ((ride.lastD - pulley) * (seat.d - pulley) <= 0 && ride.lastD !== seat.d) {
            sfx("clac", p.x, 0.5 + 0.5 * p.s);
            if (Math.random() < 0.5) setTimeout(() => sfx("creak", p.x, 0.5), 180);
          }
        }
      }
      ride.lastD = seat.d;
      ride.lastLine = seat.line;
    }
    // En haut, Station fermée : le haut-parleur du chalet.
    if (ride.up && ride.to === "bottom") {
      const ph = phaseOf(ride.k, t);
      if (ph > RIDE - 5 && ph < RIDE + TURN + 4) {
        if (!ride.said) {
          ride.said = t;
          sfx("pa", 60, 0.7);
        }
        speaker(ctx, ANNOUNCES[ride.line % ANNOUNCES.length], clamp((t - ride.said) / 0.3, 0, 1) * clamp((RIDE + TURN + 4 - ph) / 0.6, 0, 1));
      }
    }
    // Mon siège n'est pas encore à l'écran (il arrive de la gare, hors champ) : on me le dit.
    const wait = Math.ceil(departAt(ride.j) + (ride.up ? 1.7 : 0.5) - t);
    if (!me.onSeat && wait > 0) caption(ctx, wait > 1 ? `Ton siège arrive dans ${wait} s` : "Ton siège arrive…");
    if (!ride.go && t >= ride.end) ride.go = ride.to === "station" ? "station" : "bottom";
  }

  function caption(ctx, text) {
    ctx.save();
    ctx.font = `700 22px ${SIGN}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(27, 20, 36, .85)";
    ctx.strokeText(text, W - 26, H - 22);
    ctx.fillStyle = "#fffdf6";
    ctx.fillText(text, W - 26, H - 22);
    ctx.restore();
  }

  // Le haut-parleur sur le toit du chalet, et sa bulle.
  function speaker(ctx, text, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    // Le pavillon.
    ctx.translate(96, 46);
    ctx.fillStyle = "#c9ced8";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(10, -11);
    ctx.lineTo(10, 11);
    ctx.lineTo(-6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, 12);
    ctx.lineTo(-8, 0);
    ctx.stroke();
    // Les ondes.
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(10, 0, 8 + i * 6, -0.7, 0.7);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 - i * 0.3})`;
      ctx.stroke();
    }
    // La bulle.
    ctx.font = `700 15px ${SIGN}`;
    const w = ctx.measureText(text).width + 24;
    const bx = 30;
    const by = -16;
    ctx.fillStyle = "#fffdf6";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 32, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + 1, by + 12);
    ctx.lineTo(bx - 10, by + 18);
    ctx.lineTo(bx + 1, by + 20);
    ctx.fillStyle = "#fffdf6";
    ctx.fill();
    ctx.fillStyle = "#2a1f3a";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + 12, by + 16.5);
    ctx.restore();
  }

  function animateFront(ctx, t) {
    drawSnow(ctx, t, true);
  }

  // Le soir : les fenêtres du chalet s'allument.
  function animateLight(ctx, t, sky) {
    const night = clamp((0.8 - sky.light) / 0.5, 0, 1);
    if (night <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y, r] of [[18, 84, 22], [46, 92, 20]]) {
      const glow = ctx.createRadialGradient(x, y, 1, x, y, r);
      glow.addColorStop(0, `rgba(255, 196, 110, ${0.55 * night})`);
      glow.addColorStop(1, "rgba(255, 160, 80, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  function leave() {
    ride.person = null;
    ride.go = null;
  }

  // ---------- La carte ----------

  // Les fins de trajet : des sorties par le bas qui ne s'ouvrent que pour moi, quand mon siège arrive.
  // Le Pied des pistes est en construction : sans lui, on retombe à la Gare Kafville (juste à côté).
  const BOTTOM_EXIT = {
    side: "bottom",
    get to() { return bottomMap(); },
    get spawn() {
      const map = Maps[bottomMap()];
      return map?.liftLanding || map?.spawn;
    },
    get y() { return ride.go === "bottom" ? -1e6 : 1e9; },
  };
  const TOP_EXIT = {
    side: "bottom",
    to: "station",
    get spawn() { return Maps.station?.liftLanding || Maps.station?.spawn; },
    get y() { return ride.go === "station" ? -1e6 : 1e9; },
  };

  Maps.define({
    id: "telesiege",
    name: "Le Télésiège",
    // Un trajet, pas un lieu : le plan ne le liste pas (plan.js).
    trip: true,
    // On ne bouge pas, et la carte dessine elle-même les passagers sur leurs sièges (app.js).
    still: true,
    drawsPeople: true,
    // Où les cartes voisines nous envoient : monter depuis le Pied des pistes, descendre depuis la Station.
    // (x = 640 n'est le code d'aucun départ : on n'a pas de siège avant d'en avoir pris un.)
    boardUp: { x: 640, y: 300, d: -1 },
    boardDown: { x: 640, y: 400, d: 1 },
    // Elles appellent boarded(t) quand on s'assoit chez elles : l'ordre de passage ici.
    boarded,
    art: { decor: "/assets/monde/telesiege/telesiege.webp?v=1" },
    spawn: { x: 640, y: 300, d: -1 },
    surfaces: [],
    walls: [0, W],
    sky: { colors: ["#6f9be8", "#a9c4f2", "#dfe9f8", "#eef3fb"], bottom: 470 },
    exits: [BOTTOM_EXIT, TOP_EXIT],
    paintSky,
    paintBack,
    animate,
    animateFront,
    animateLight,
    leave,
  });
})();
