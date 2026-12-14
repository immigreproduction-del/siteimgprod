/* Les Pistes — à gauche de la Station : une piste de ski qu'on remonte en tire-fesse et qu'on descend à skis ou en
   luge. Le décor est une illustration (assets/monde/piste/piste.webp) dont le ciel est découpé : le vrai ciel passe
   derrière. Ses perches et ses fanions peints en ont été effacés : le jeu les dessine et les fait bouger.
   Le tire-fesse, le même pour tout le monde (horloge commune) : les perches défilent sur le câble, montent le long
   de la piste et redescendent repliées. Chaque perche est une plateforme mobile (physics.js, move) un peu au-dessus
   de la neige (sink la repose aux pieds) : sur le quai du bas, ↓ et l'on s'accroche à la prochaine qui passe, on
   monte pour de vrai (les autres le voient), et la perche lâche tout le monde en haut. ↓ en route : on lâche.
   Les perches, les gens qui montent et les PNJ passent derrière les fanions et les panneaux : ce qui est devant
   (FRONT) est redessiné par-dessus ceux qui sont plus loin (plus haut à l'écran) que son pied.
   La glisse (physics.js, glide) : la neige de la piste, du plateau et de la route. Au râtelier, ↓ prend ou rend des
   skis ; devant la luge du poste de secours, une luge. Ça se voit sur le perso (skis aux pieds ou sur l'épaule, luge
   sous lui ou derrière lui) et chez les autres (body.gear voyage avec les drapeaux). En haut, on pousse et on file :
   la pente accélère, ← / → freinent (nuage de neige), les deux bosses font décoller, un atterrissage trop dur fait
   tomber (on roule dans la neige, les skis s'envolent). Les skis se pilotent, la luge file et freine mal.
   Ce qui vit : la neige qui tombe, la buée de chacun, les traces de pas, de skis et de luge qui s'effacent, les
   fanions qui flottent au vent, la grande roue et la poulie qui tournent avec le câble, deux skieurs qui montent en
   tire-fesse et redescendent en slalom (leur descente est jouée par la même physique), un moniteur et trois
   enfants en chasse-neige, le perchman dans sa cabane, la secouriste qui surveille les chutes. Le cours n'a lieu que
   le jour ; la nuit (sky.js), les skieurs vont se coucher, un couche-tard fait parfois un tour, le perchman somnole.
   La météo, la même pour tous (horloge commune) : grand beau qui scintille, neige, tempête (le vent pousse les
   marcheurs) ou brouillard. Les plaques de neige glissent des toits (et ensevelissent qui est dessous), les sapins
   s'ébrouent, le poêle du perchman fume dans le vent. Les bêtes (dessinées dans piste-faune.js) : la marmotte qui
   siffle, deux corbeaux sur les pylônes, le chamois sur le rocher, le renard la nuit, le chien du secours. Le soir,
   la dameuse monte et redescend en damant (on monte sur son toit), les projecteurs éclairent la piste, et parfois
   les moniteurs descendent aux flambeaux ; de jour, l'hélico passe au loin. En l'air, ↑ : un salto (à finir avant
   de toucher la neige). Le chrono part au portillon du plateau, le record reste sur la planche. Gaspard tombe du
   tire-fesse, Yanis descend en snowboard.
   Ce qui sert (↓, la flèche jaune le dit) : le quai du tire-fesse, le râtelier à skis, la luge, la porte du poste de
   secours, le réverbère, la cabane du perchman (un chocolat chaud), les fanions, les deux bosses, les sapins, le
   panneau du lac, le terrier de la marmotte, le chien, la dameuse (son toit), la neige de la route (l'ange).
   S'asseoir (↓) : le banc sous la fenêtre, le rocher, le haut des toits, le réverbère, la grande roue.
   Chemins : route → échelle → quai → tire-fesse → plateau ; plateau → toit de la cabane → grande roue ; route →
   barrière → toit du poste de secours → réverbère. Le bord droit ramène à la Station ; la route du bas, à gauche,
   mène au Lac gelé et le bord gauche du plateau, au Sommet (WorldMaps.lac, WorldMaps.sommet : les sorties
   s'ouvrent toutes seules, les panneaux « bientôt » perdent leur planche). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Physics = window.WorldPhysics;
  const A = window.Appartakaf;
  const Ink = window.Ink;
  const { W, H } = Maps;
  const { KEY, GEAR, CRASH_T } = Physics;
  const { TAU, clamp } = A;
  const INK = Ink.INK;
  const Art = () => window.WorldArt;
  const img = () => Maps.piste?.img || {};
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const frac = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const mod = (a, n) => ((a % n) + n) % n;
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, x, y, vol);
  // Le dodo du Kafmonde (sky.js) : qui dort à l'instant t, la part des gens debout, l'heure de Paris.
  const Sky = () => window.WorldSky;
  const asleep = (seed, t) => Boolean(Sky()?.asleep?.(seed, t));
  const bustle = (t) => Sky()?.bustle?.(t) ?? 1;
  const parisHour = (t) => Sky()?.parisHour?.(t) ?? 12;
  const span = (x1, x2, y, extra = {}) => ({ x1, x2, y1: y, y2: y, ...extra });
  const slope = (x1, y1, x2, y2, extra = {}) => ({ x1, y1, x2, y2, ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => slope(points[i][0], points[i][1], x2, y2, extra));
  // Le y d'une ligne brisée [[x, y]…] (x croissants ou décroissants) à l'abscisse x.
  function lineY(points, x) {
    const up = points[0][0] < points[points.length - 1][0];
    for (let i = 1; i < points.length; i += 1) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      if (up ? x <= x1 : x >= x1) return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  }

  // Les lieux voisins : la Station à droite, le Lac gelé à gauche (par la route du bas).
  const RIGHT_TO = "station";
  const LEFT_TO = "lac";
  const TOP_TO = "sommet";             // le sentier de crête, à gauche du plateau du haut

  // ---------- Le décor où l'on marche (relevé sur l'illustration, en px de carte) ----------

  const ROAD_Y = 652;
  const ROAD = span(0, W, ROAD_Y, { solid: true, glide: 16 });              // la route du bas : neige tassée, on y ralentit
  const PLATEAU = path([[14, 234], [100, 236], [150, 240]], { glide: true, keep: true });   // l'arrivée, devant la cabane
  // La piste : le mur du départ, la première bosse (on décolle de son bord), la table de la seconde (on décolle
  // encore), puis la longue pente. Elle s'arrête un peu au-dessus de la route (plus haut qu'une marche) : en bas, on
  // saute sur la route ; sur la route, on passe dessous vers le lac. Qui saute dessus depuis la route y retombe et
  // glisse en arrière (slip).
  const LANE_PTS = [
    [150, 240], [175, 252], [200, 270], [225, 293], [250, 317], [270, 334], [285, 341], [300, 342], [320, 343], [336, 346],
    [342, 352], [352, 364], [364, 380], [378, 397], [392, 413], [406, 427], [420, 437], [434, 441], [455, 441], [480, 442],
    [505, 445], [512, 450], [520, 457], [532, 468], [546, 481], [560, 493], [576, 503], [595, 511], [640, 528], [700, 555],
    [760, 582], [820, 610], [870, 632],
  ];
  const LANE = path(LANE_PTS, { glide: true, keep: true, slip: true });     // on ne la remonte pas : seulement en tire-fesse
  const laneY = (x) => lineY(LANE_PTS, x);
  const QUAI = span(842, 942, 541, { keep: true });                        // le quai du tire-fesse
  const LADDER = { x1: 926, x2: 942, y1: 541, y2: ROAD_Y };                // l'échelle du quai, depuis la route
  const ROCK = path([[38, 552], [62, 534], [100, 522], [140, 520], [180, 528], [216, 546]]);
  const ROCK_SEAT = span(108, 148, 520, { seat: true });
  const HUT_ROOF = path([[44, 141], [105, 103], [182, 145]]);
  const HUT_PEAK = span(97, 113, 103, { seat: true });
  const WHEEL_TOP = span(152, 244, 104, { seat: true });                   // le dessus de la grande roue
  const FENCE = span(902, 1028, 574);
  const FENCE_R = span(1222, W, 574);
  const BENCH = span(1080, 1128, 600, { seat: true });
  const AID_ROOF = path([[1026, 522], [1100, 465], [1220, 520]]);
  const AID_PEAK = span(1092, 1108, 465, { seat: true });
  const LAMP_TOP = span(1228, 1264, 450, { seat: true });
  const SNOWY = new Set([ROAD, ...PLATEAU, ...LANE, QUAI]);

  // ---------- Le tire-fesse ----------

  // Où sont les pieds de celui qui monte, du quai (en bas, à droite) jusqu'au plateau (en haut, à gauche), et le câble.
  const TRACK = [[865, 541], [820, 519], [730, 488], [622, 438], [490, 378], [389, 322], [257, 248], [150, 240]];
  const CABLE = [
    [865, 452], [820, 449], [730, 406], [700, 394], [621, 361], [575, 341], [535, 312], [490, 297], [450, 276], [388, 245],
    [335, 217], [300, 199], [257, 172], [213, 148], [197, 133], [150, 128],
  ];
  const cableY = (x) => lineY(CABLE, x);
  const SINK = 16;                     // la perche porte un peu au-dessus de la neige : sink y repose les pieds
  const SPEED = 78;                    // px/s le long de la montée
  const RELEASE = 30;                  // après l'arrivée, la perche continue un peu avant de se replier
  const LEGS = TRACK.slice(1).map(([x, y], i) => Math.hypot(x - TRACK[i][0], y - TRACK[i][1]));
  const UP = LEGS.reduce((a, b) => a + b, 0);
  const LOOP = UP * 2;
  const COUNT = Math.round(LOOP / 118);
  const GAP = LOOP / COUNT;
  const INTERVAL = GAP / SPEED;        // une perche au départ toutes les INTERVAL secondes
  // Les pieds sur la montée à l'abscisse curviligne s (au-delà de l'arrivée : dans le prolongement).
  function trackAt(s) {
    let left = clamp(s, 0, UP + RELEASE);
    for (let i = 0; i < LEGS.length; i += 1) {
      if (left <= LEGS[i] || i === LEGS.length - 1) {
        const [x0, y0] = TRACK[i];
        const [x1, y1] = TRACK[i + 1];
        const k = left / LEGS[i];
        return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k };
      }
      left -= LEGS[i];
    }
    return { x: TRACK[0][0], y: TRACK[0][1] };
  }
  const perchS = (i, t) => mod(t * SPEED + i * GAP, LOOP);
  // La perche i comme plateforme : là où sont les pieds de son passager (moins SINK) ; quand elle redescend, elle reste
  // au bout de la montée (hold : personne d'autre n'y monte) pour que celui qui l'a gardée après un saut d'horloge soit
  // lâché en haut.
  const PERCHES = Array.from({ length: COUNT }, (_, i) => ({
    x1: -14, x2: 14, y1: 0, y2: 0, keep: true, hold: true, sink: SINK, perch: i,
    move: (t) => {
      const s = perchS(i, t);
      const p = trackAt(s);
      return [p.x, p.y - SINK];
    },
  }));
  const onPerch = (b) => b.ground?.perch !== undefined;
  const TOW_ANGLE = Math.atan((TRACK[0][1] - TRACK[TRACK.length - 2][1]) / (TRACK[0][0] - TRACK[TRACK.length - 2][0]));

  const surfaces = [
    ...PERCHES, ROAD, ...PLATEAU, ...LANE, QUAI, ...ROCK, ROCK_SEAT, ...HUT_ROOF, HUT_PEAK, WHEEL_TOP, FENCE, FENCE_R,
    BENCH, ...AID_ROOF, AID_PEAK, LAMP_TOP,
  ];

  // ---------- Petits outils de dessin ----------

  const sprites = new Map();
  function glowSprite(rgb) {
    if (sprites.has(rgb)) return sprites.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.4, `rgba(${rgb}, .5)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    sprites.set(rgb, canvas);
    return canvas;
  }
  function glow(c, x, y, r, alpha, rgb, sy = 1) {
    if (alpha < 0.01) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glowSprite(rgb), x - r, y - r * sy, r * 2, r * 2 * sy);
    c.globalAlpha = 1;
  }
  const WARM = "255, 190, 100";
  const LAMP = "255, 222, 140";
  const BREATH = "245, 250, 255";
  const SMOKE = "214, 218, 234";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, x, y, text, t, extra);
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  const above = (person) => person.body.y - topOf(person) - 34;
  // Où l'on voit les pieds de quelqu'un (une perche le porte un peu au-dessus de la neige).
  const feetY = (person) => person.body.y + (person.offsetY || 0) + (onPerch(person.body) ? SINK : 0);
  const feetX = (person) => person.body.x + (person.offsetX || 0);

  // ---------- Particules (neige soulevée, buée) ----------

  const parts = [];
  function puff(x, y, opts = {}) {
    if (parts.length > 600) return;
    parts.push({
      x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -10, life: 0, max: opts.life ?? 2, r: opts.r ?? 4, grow: opts.grow ?? 3,
      kind: opts.kind || "snow", alpha: opts.alpha ?? 0.4, fall: opts.fall ?? 0, floor: opts.floor ?? Infinity,
    });
  }
  function spray(x, y, dir, power, count) {
    for (let i = 0; i < count; i += 1) {
      puff(x + (Math.random() - 0.5) * 10, y - 2, {
        kind: "snow", vx: dir * (40 + Math.random() * 120) * power + (Math.random() - 0.5) * 50, vy: -(60 + Math.random() * 160) * power,
        fall: 700, life: 0.5 + Math.random() * 0.5, r: 1 + Math.random() * 1.8, floor: y + 2,
      });
    }
    if (power > 0.6) puff(x + dir * 8, y - 8, { kind: "cloud", vx: dir * 40, vy: -16, life: 0.9, r: 8, grow: 2.4, alpha: 0.5 });
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      p.life += dt;
      if (p.life > p.max) {
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.fall * dt;
      p.x += p.vx * dt;
      p.y = Math.min(p.floor, p.y + p.vy * dt);
      if (p.kind !== "snow") p.vx *= 1 - 0.8 * dt;
    }
  }
  function drawParts(c, kinds) {
    for (const p of parts) {
      if (!kinds.includes(p.kind)) continue;
      const k = p.life / p.max;
      if (p.kind === "snow" || p.kind === "star") {
        c.globalAlpha = 0.95 * (1 - k * k);
        c.fillStyle = p.kind === "star" ? "#ffe066" : "#fbfdff";
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      if (p.kind === "spark") {
        c.globalAlpha = 1 - k;
        c.fillStyle = k < 0.4 ? "#ffe066" : "#ff8a2a";
        c.beginPath();
        c.arc(p.x, p.y, p.r * (1 - k * 0.6), 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + p.grow * k);
      glow(c, p.x, p.y, r, p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.25 + 0.05)), p.kind === "smoke" ? SMOKE : BREATH);
    }
    c.globalAlpha = 1;
  }

  // ---------- La buée ----------

  const breathAt = new Map();
  function breathe(id, x, y, d, t, cold) {
    const period = 2.5 + (hash(id) % 10) / 10;
    const next = breathAt.get(id) ?? t + (hash(id) % 17) / 10;
    if (t < next) {
      if (!breathAt.has(id)) breathAt.set(id, next);
      return;
    }
    breathAt.set(id, t + period);
    if (y < 0 || y > H) return;
    for (let i = 0; i < 3; i += 1) {
      puff(x + d * (8 + i * 2), y, { kind: "breath", vx: d * (26 + i * 8) + (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 6, life: 1.1 + i * 0.2, r: 2.2 + i * 0.6, grow: 2.4, alpha: (0.4 + 0.2 * cold) * (1 - i * 0.2) });
    }
  }

  // ---------- La neige qui tombe ----------

  // Les flocons : légers derrière, quelques gros devant. Combien il en tombe, et à quelle vitesse, dépend de la météo
  // (plus bas, la même pour tous). Le vent les pousse : leur dérive est cumulée ici, image après image (calculée comme
  // t × vent, elle faisait sauter tous les flocons dès que le vent changeait).
  const FLAKES = Array.from({ length: 150 }, (_, i) => ({
    x: frac(i * 3.1) * W, y: frac(i * 7.7) * (H + 40), v: 18 + frac(i * 1.3) * 26, sway: 6 + frac(i * 2.9) * 12,
    f: 0.4 + frac(i * 5.3) * 0.8, r: i % 7 ? 0.9 + frac(i * 4.1) * 0.9 : 1.8 + frac(i * 4.1) * 1.1, front: i % 7 === 0, keep: frac(i * 9.7 + 0.3),
  }));
  let snowDrift = 0;
  let snowFall = 0;
  function stepSnow(t, dt) {
    snowDrift += (-8 + Math.sin(t * 0.11) * 10 - 150 * weather.storm) * dt;
    snowFall += (1 + 0.8 * weather.storm) * dt;
  }
  function snowfall(c, t, front) {
    const amount = 0.04 * weather.clear + 0.6 * weather.snow + weather.storm + 0.15 * weather.fog;
    c.fillStyle = "#ffffff";
    for (const f of FLAKES) {
      if (f.front !== front || f.keep > amount) continue;
      const y = mod(f.y + snowFall * f.v * (front ? 1.5 : 1), H + 40) - 20;
      const x = mod(f.x + snowDrift * (front ? 1.3 : 1) + Math.sin(t * f.f + f.y) * f.sway, W + 20) - 10;
      c.globalAlpha = front ? 0.85 : 0.6;
      c.beginPath();
      if (weather.storm > 0.25) {
        const len = 3 + 9 * weather.storm * (front ? 1.6 : 1);
        c.ellipse(x, y, len, f.r, -0.2, 0, TAU);
      } else c.arc(x, y, f.r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---------- Les traces dans la neige ----------

  // Des pas, deux sillons de skis ou la large trace d'une luge : elles s'effacent doucement (la neige les recouvre).
  const marks = [];
  const lastMark = new Map();
  function leaveMark(id, x, y, kind, t) {
    const last = lastMark.get(id);
    if (kind === "pas") {
      if (last && last.kind === kind && Math.abs(x - last.x) < 15) return;
      const foot = !(last?.foot);
      lastMark.set(id, { x, y, kind, foot });
      marks.push({ kind, x: x + (foot ? 2 : -2), y: y + (foot ? 1.2 : -0.4), at: t });
    } else {
      if (last && last.kind === kind && Math.hypot(x - last.x, y - last.y) < 7) return;
      lastMark.set(id, { x, y, kind });
      if (last && last.kind === kind && Math.hypot(x - last.x, y - last.y) < 40) marks.push({ kind, x0: last.x, y0: last.y, x, y, at: t });
    }
    if (marks.length > 700) marks.shift();
  }
  function drawMarks(c, t) {
    c.lineCap = "round";
    for (let i = marks.length - 1; i >= 0; i -= 1) {
      const m = marks[i];
      const age = t - m.at;
      const life = m.kind === "dame" ? 150 : m.kind === "ange" ? 90 : 60;
      if (age > life || age < 0) {
        marks.splice(i, 1);
        continue;
      }
      const a = 1 - smooth(life / 4, life, age);
      if (m.kind === "patte") {
        c.globalAlpha = 0.45 * a;
        c.fillStyle = "#7d86c4";
        c.beginPath();
        c.ellipse(m.x, m.y, 2.3, 1, 0, 0, TAU);
        c.moveTo(m.x + 7.6, m.y - 1.5);
        c.ellipse(m.x + 5.4, m.y - 1.5, 2.2, 0.9, 0, 0, TAU);
        c.fill();
        continue;
      }
      if (m.kind === "ange") {
        c.globalAlpha = 0.32 * a;
        angelShape(c, m.x, m.y, m.d, m.h, 1);
        c.fillStyle = "#7d86c4";
        c.fill();
        c.globalAlpha = 0.45 * a;
        c.lineWidth = 1;
        c.strokeStyle = "#5a64aa";
        c.stroke();
        continue;
      }
      if (m.kind === "dame") {
        // Le velours de la neige damée : une large bande lisse, finement striée.
        c.globalAlpha = 0.5 * a;
        c.strokeStyle = "#ffffff";
        c.lineWidth = 13;
        c.beginPath();
        c.moveTo(m.x0, m.y0 + 4);
        c.lineTo(m.x, m.y + 4);
        c.stroke();
        c.globalAlpha = 0.28 * a;
        c.strokeStyle = "#8f98d8";
        c.lineWidth = 0.9;
        for (const o of [-1, 2, 5, 8]) {
          c.beginPath();
          c.moveTo(m.x0, m.y0 + o);
          c.lineTo(m.x, m.y + o);
          c.stroke();
        }
        continue;
      }
      if (m.kind === "pas") {
        c.globalAlpha = 0.5 * a;
        c.fillStyle = "#7d86c4";
        c.beginPath();
        c.ellipse(m.x, m.y, 4.4, 1.5, 0, 0, TAU);
        c.fill();
        continue;
      }
      if (m.kind === "luge") {
        c.globalAlpha = 0.28 * a;
        c.strokeStyle = "#8a93d6";
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(m.x0, m.y0 + 1);
        c.lineTo(m.x, m.y + 1);
        c.stroke();
        c.globalAlpha = 0.5 * a;
        c.strokeStyle = "#6c74b8";
        c.lineWidth = 1.2;
        for (const o of [-3.5, 4]) {
          c.beginPath();
          c.moveTo(m.x0, m.y0 + o);
          c.lineTo(m.x, m.y + o);
          c.stroke();
        }
        continue;
      }
      c.globalAlpha = 0.5 * a;
      c.strokeStyle = "#717bc0";
      c.lineWidth = 1.3;
      for (const o of [-1.5, 2.5]) {
        c.beginPath();
        c.moveTo(m.x0, m.y0 + o);
        c.lineTo(m.x, m.y + o);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  // ---------- Le câble, les roues, les perches ----------

  // Le câble redessiné sur celui de l'illustration, avec des repères qui défilent (il avance avec les perches).
  function drawCable(c, t) {
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    c.beginPath();
    CABLE.slice(0, -2).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = "#262640";
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = "rgba(190, 196, 236, .55)";
    c.lineWidth = 0.9;
    c.setLineDash([3, 11]);
    c.lineDashOffset = t * SPEED;
    c.stroke();
    c.restore();
    // La poulie du bas : ses rayons tournent.
    const a = (t * SPEED) / 11;
    c.save();
    c.translate(868, 451);
    c.strokeStyle = "rgba(30, 30, 60, .8)";
    c.lineWidth = 1.6;
    for (let k = 0; k < 3; k += 1) {
      const r = a + (k * TAU) / 3;
      c.beginPath();
      c.moveTo(Math.cos(r) * 2, Math.sin(r) * 2);
      c.lineTo(Math.cos(r) * 8, Math.sin(r) * 8);
      c.stroke();
    }
    c.restore();
    // La grande roue d'en haut : des rivets défilent sur son bandeau, le câble l'entraîne.
    c.save();
    c.fillStyle = "rgba(255, 226, 170, .9)";
    for (let k = 0; k < 10; k += 1) {
      const r = mod((t * SPEED) / 48 + (k * TAU) / 10, TAU);
      if (r > Math.PI) continue;
      c.globalAlpha = 0.35 + 0.55 * Math.sin(r);
      c.beginPath();
      c.arc(197 - Math.cos(r) * 47, 120 + Math.sin(r) * 10, 1.6, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  // Les perches : boule sur le câble, boîte à ressort, tige, disque rouge. Vide, elle reste repliée ; quelqu'un
  // dessus, elle se déroule jusqu'à ses hanches. Après l'arrivée, elle remonte d'un coup et repart repliée.
  const stretch = new Array(COUNT).fill(0);
  function drawPerches(c, t, dt, riders) {
    for (let i = 0; i < COUNT; i += 1) {
      const s = perchS(i, t);
      const busy = riders.has(i);
      stretch[i] += ((busy ? 1 : 0) - stretch[i]) * Math.min(1, dt * (busy ? 14 : 6));
      let x;
      let hip;
      let folded = 0;
      if (s <= UP + RELEASE) {
        const p = trackAt(s);
        x = p.x;
        hip = p.y - 24;
        if (s > UP) folded = (s - UP) / RELEASE;
      } else {
        // Le retour, replié, sur l'autre brin (un peu plus haut) : du haut vers le bas.
        const u = (s - UP - RELEASE) / (LOOP - UP - RELEASE);
        x = 150 + u * (865 - 150);
        folded = 1;
      }
      const ay = cableY(x) - (s > UP + RELEASE ? 4 : 0);
      const rest = ay + 34;
      const sway = Math.sin(t * 2.1 + i * 1.7) * (busy ? 0.02 : 0.08) + (folded > 0 && folded < 1 ? Math.sin(folded * 14) * 0.3 * (1 - folded) : 0);
      let len = Math.max(20, (rest + (hip - rest) * stretch[i]) - ay);
      if (folded) len = 20 + (len - 20) * (1 - folded);
      const back = s > UP + RELEASE;
      c.save();
      c.translate(x, ay);
      c.globalAlpha = back ? 0.85 : 1;
      // Le rouleau qui roule sur le câble et la boîte à ressort.
      c.fillStyle = "#3a3a52";
      c.strokeStyle = INK;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(0, 0, 3.6, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.roundRect(-3.5, 2, 7, 9, 2);
      c.fillStyle = "#4b5068";
      c.fill();
      c.stroke();
      c.rotate(sway);
      // La tige et le disque.
      c.beginPath();
      c.moveTo(0, 10);
      c.lineTo(0, len);
      c.strokeStyle = INK;
      c.lineWidth = 3.4;
      c.stroke();
      c.strokeStyle = back ? "#8f97b8" : "#c9d0ec";
      c.lineWidth = 1.4;
      c.stroke();
      c.beginPath();
      c.ellipse(0, len + 1, back ? 9 : 13, back ? 3.2 : 4.6, 0, 0, TAU);
      c.fillStyle = "#e5363a";
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, .45)";
      c.fillRect(-7, len - 1.6, 8, 1.4);
      c.restore();
    }
  }

  // ---------- Les fanions ----------

  // Des portes de slalom : une toile entre deux piquets, qui flotte au vent (et tremble quand on les touche).
  const FLAGS = [
    { x1: 157, x2: 181, top: 251, base: 300, color: "#e5363a" },
    { x1: 343, x2: 366, top: 319, base: 375, color: "#2f6fe0" },
    { x1: 520, x2: 541, top: 398, base: 450, color: "#e5363a" },
    { x1: 693, x2: 714, top: 459, base: 512, color: "#2f6fe0" },
    { x1: 788, x2: 810, top: 524, base: 576, color: "#e5363a" },
  ];
  FLAGS.forEach((f, i) => { f.hit = -99; f.i = i; });
  function drawFlag(c, f, t) {
    const hitAge = t - f.hit;
    const shake = hitAge >= 0 && hitAge < 1.5 ? Math.sin(hitAge * 22) * 0.09 * (1 - hitAge / 1.5) : 0;
    const gust = 0.5 + 0.5 * Math.sin(t * 0.7 + f.i);
    c.save();
    c.translate((f.x1 + f.x2) / 2, f.base);
    c.rotate(shake);
    c.translate(-(f.x1 + f.x2) / 2, -f.base);
    c.lineCap = "round";
    c.lineJoin = "round";
    // La toile : son bord du bas ondule, elle se gonfle avec les rafales.
    const y0 = f.top + 3;
    const h = 26;
    const w1 = Math.sin(t * 5.3 + f.i * 2) * (2 + 2.5 * gust);
    const w2 = Math.sin(t * 5.3 + f.i * 2 + 1.7) * (2 + 2.5 * gust);
    const belly = 3 + 3 * gust + Math.sin(t * 3.1 + f.i) * 1.5;
    c.beginPath();
    c.moveTo(f.x1 + 1, y0);
    c.quadraticCurveTo((f.x1 + f.x2) / 2 + belly * 0.4, y0 - 2 + Math.sin(t * 4 + f.i) * 1.2, f.x2 - 1, y0);
    c.lineTo(f.x2 - 1 + w2 * 0.2, y0 + h - 4 + w2);
    c.bezierCurveTo(f.x2 - 6, y0 + h + 3 + w2, f.x1 + 6, y0 + h - 5 + w1, f.x1 + 1 + w1 * 0.2, y0 + h + w1);
    c.closePath();
    c.fillStyle = f.color;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    // Les plis : une bande claire et une ombre qui bougent avec le vent.
    c.save();
    c.clip();
    c.fillStyle = "rgba(255, 255, 255, .28)";
    c.fillRect((f.x1 + f.x2) / 2 - 6 + Math.sin(t * 2.4 + f.i) * 4, y0, 4, h + 6);
    c.fillStyle = "rgba(20, 10, 40, .22)";
    c.fillRect(f.x2 - 7 + Math.sin(t * 2.4 + f.i + 1) * 2, y0, 5, h + 6);
    c.restore();
    // Les piquets.
    for (const px of [f.x1, f.x2]) {
      c.beginPath();
      c.moveTo(px, f.top - 2);
      c.lineTo(px, f.base);
      c.strokeStyle = INK;
      c.lineWidth = 4.6;
      c.stroke();
      c.strokeStyle = "#7a3b2a";
      c.lineWidth = 2.4;
      c.stroke();
      c.beginPath();
      c.arc(px, f.top - 3, 2.6, 0, TAU);
      c.fillStyle = "#2a2230";
      c.fill();
    }
    c.restore();
  }

  // ---------- Les panneaux ----------

  function plank(c, x, y, w, h, color = "#b8743a") {
    c.beginPath();
    c.roundRect(x, y, w, h, 3);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .18)";
    c.fillRect(x + 3, y + 2, w - 6, 2);
  }
  function post(c, x, y1, y2) {
    c.beginPath();
    c.roundRect(x - 3.5, y1, 7, y2 - y1, 2);
    c.fillStyle = "#8a4e2a";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
  }
  function snowCap(c, x, y, w) {
    c.beginPath();
    c.ellipse(x, y, w / 2, 4, 0, Math.PI, 0);
    c.fillStyle = "#fbfdff";
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = "rgba(60, 70, 130, .7)";
    c.stroke();
  }
  // Le texte d'un panneau : clair et cerné sur le bois peint, sombre et sans contour sur les petites planches claires.
  function text(c, value, x, y, size, color = "#fff6e0", weight = 700) {
    c.font = `${weight} ${size}px ${Maps.SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (color === "#fff6e0") {
      c.lineWidth = 3;
      c.strokeStyle = "rgba(26, 16, 34, .85)";
      c.strokeText(value, x, y);
    }
    c.fillStyle = color;
    c.fillText(value, x, y);
  }
  // Le panneau du lac, au bout de la route : une flèche, et la planche « bientôt » (elle partira le jour où le lac ouvre).
  const LAKE = { x: 72, base: ROAD_Y - 4, hit: -99 };
  function drawLakeSign(c, t) {
    const open = Boolean(Maps[LEFT_TO]);
    const age = t - LAKE.hit;
    const wob = age >= 0 && age < 1.2 ? Math.sin(age * 16) * 0.06 * (1 - age / 1.2) : 0;
    c.save();
    c.translate(LAKE.x, LAKE.base);
    c.rotate(wob);
    post(c, 0, -96, 0);
    // La flèche vers la gauche.
    c.beginPath();
    c.moveTo(-58, -78);
    c.lineTo(-40, -96);
    c.lineTo(46, -96);
    c.lineTo(46, -60);
    c.lineTo(-40, -60);
    c.closePath();
    c.fillStyle = "#3a7bd5";
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .2)";
    c.fillRect(-36, -93, 78, 3);
    text(c, "LAC GELÉ", 2, -77, 15);
    snowCap(c, 0, -96, 70);
    if (!open) {
      plank(c, -44, -54, 90, 22, "#f4ecd8");
      text(c, "BIENTÔT · ça gèle", 1, -42.5, 12, "#3a2416", 700);
    }
    c.restore();
  }
  // Le panneau du Sommet, au bord gauche du plateau : une flèche vers le sentier de crête (et « bientôt » tant qu'il
  // n'existe pas).
  const SUMMIT = { x: 30, base: 236, hit: -99 };
  function drawSummitSign(c, t) {
    const open = Boolean(Maps[TOP_TO]);
    const age = t - SUMMIT.hit;
    const wob = age >= 0 && age < 1.2 ? Math.sin(age * 16) * 0.06 * (1 - age / 1.2) : 0;
    c.save();
    c.translate(SUMMIT.x, SUMMIT.base);
    c.rotate(wob);
    post(c, 0, -62, 0);
    c.beginPath();
    c.moveTo(-26, -52);
    c.lineTo(-14, -64);
    c.lineTo(34, -64);
    c.lineTo(34, -40);
    c.lineTo(-14, -40);
    c.closePath();
    c.fillStyle = open ? "#3a7bd5" : "#7d8bb0";
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
    text(c, "SOMMET", 6, -51.5, 12);
    snowCap(c, 4, -64, 56);
    if (!open) {
      plank(c, -18, -36, 46, 15, "#f4ecd8");
      text(c, "BIENTÔT", 5, -28, 10, "#3a2416", 700);
    }
    c.restore();
  }
  // Le panneau du tire-fesse, au bout du quai.
  const DEPART_SIGN = { x: 846, base: 541 };
  function drawDepartSign(c, t) {
    const { x, base } = DEPART_SIGN;
    post(c, x, base - 84, base + 10);
    plank(c, x - 40, base - 86, 80, 24, "#e5363a");
    text(c, "TIRE-FESSE", x, base - 73.5, 13);
    snowCap(c, x, base - 86, 76);
    plank(c, x - 44, base - 59, 88, 19, "#f4ecd8");
    text(c, "1 perche = 1 fesse", x, base - 49, 11.5, "#3a2416", 700);
  }

  // ---------- Le quai, l'échelle, le râtelier ----------

  function drawQuai(c) {
    const { x1, x2, y1: y } = QUAI;
    // Les pieux, plantés dans la pente.
    for (const px of [850, 884, 936]) post(c, px, y + 6, y + 30 + (px > 900 ? 10 : 0));
    c.beginPath();
    c.roundRect(x1, y - 1, x2 - x1, 10, 3);
    c.fillStyle = "#9a5a32";
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
    c.strokeStyle = "rgba(40, 20, 10, .45)";
    c.lineWidth = 1;
    for (let px = x1 + 14; px < x2; px += 14) {
      c.beginPath();
      c.moveTo(px, y);
      c.lineTo(px, y + 8);
      c.stroke();
    }
    // La neige tassée sur les planches.
    c.beginPath();
    c.moveTo(x1 + 2, y);
    for (let px = x1 + 2; px <= x2 - 2; px += 6) c.lineTo(px, y - 2.5 - Math.sin(px * 0.31) * 1.2);
    c.lineTo(x2 - 2, y);
    c.closePath();
    c.fillStyle = "#fbfdff";
    c.fill();
  }
  function drawLadder(c) {
    const { x1, x2, y1, y2 } = LADDER;
    c.lineCap = "round";
    for (const px of [x1 + 2, x2 - 2]) {
      c.beginPath();
      c.moveTo(px, y1 - 4);
      c.lineTo(px, y2 + 2);
      c.strokeStyle = INK;
      c.lineWidth = 4.4;
      c.stroke();
      c.strokeStyle = "#a8683a";
      c.lineWidth = 2.4;
      c.stroke();
    }
    for (let y = y1 + 10; y < y2; y += 14) {
      c.beginPath();
      c.moveTo(x1 + 2, y);
      c.lineTo(x2 - 2, y);
      c.strokeStyle = INK;
      c.lineWidth = 3.6;
      c.stroke();
      c.strokeStyle = "#c48a52";
      c.lineWidth = 1.8;
      c.stroke();
    }
  }
  const SKI_COLORS = [["#ff7a1a", "#ffb01f"], ["#3c7bff", "#7ab0ff"], ["#e8384f", "#ff8aa0"], ["#20c08a", "#7ee0b8"], ["#9b5cff", "#c9a5ff"], ["#ffd23e", "#ff9f1c"]];
  const RACK = { x1: 946, x2: 1014, base: 640, hit: -99 };
  function drawRack(c, t, taken) {
    const { x1, x2, base } = RACK;
    const age = t - RACK.hit;
    const wob = age >= 0 && age < 1 ? Math.sin(age * 20) * 0.04 * (1 - age) : 0;
    // Les skis debout, appuyés sur la barre (ceux qui sont loués manquent).
    for (let i = 0; i < 5; i += 1) {
      if (i < taken) continue;
      const colors = SKI_COLORS[i];
      c.save();
      c.translate(x1 + 10 + i * 12.5, base);
      c.rotate(0.12 + wob * (i % 2 ? 1 : -1));
      for (let k = 0; k < 2; k += 1) {
        c.beginPath();
        c.moveTo(k * 4 - 2.4, 0);
        c.lineTo(k * 4 - 2.4, -58);
        c.quadraticCurveTo(k * 4 - 2.4, -66, k * 4 + 3, -68);
        c.lineTo(k * 4 + 2.4, -58);
        c.lineTo(k * 4 + 2.4, 0);
        c.closePath();
        c.fillStyle = colors[k];
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = INK;
        c.stroke();
      }
      c.restore();
    }
    // Le râtelier.
    post(c, x1, base - 44, base + 2);
    post(c, x2, base - 44, base + 2);
    plank(c, x1 - 4, base - 46, x2 - x1 + 8, 8, "#9a5a32");
    snowCap(c, (x1 + x2) / 2, base - 46, x2 - x1 + 4);
    plank(c, x1 + 4, base - 22, x2 - x1 - 8, 17, "#f4ecd8");
    text(c, "SKIS ↓", (x1 + x2) / 2, base - 13, 12, "#3a2416", 700);
  }

  // ---------- Skis et luges ----------

  // Une paire de skis aux pieds (x, y), le long de la pente (angle), pointes vers d. pizza : le chasse-neige.
  function drawSkisOn(c, x, y, angle, d, colors, pizza = 0, scale = 1, turn = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(d * scale * (1 - Math.abs(turn) * 0.25), scale);
    for (let k = 0; k < 2; k += 1) {
      c.save();
      c.translate(0, k ? 1.5 : -0.5);
      c.rotate((k ? -1 : 1) * pizza * 0.18);
      c.beginPath();
      c.moveTo(-22, -1.8);
      c.lineTo(20, -1.8);
      c.quadraticCurveTo(27, -2, 28, -7);
      c.lineTo(24, -1);
      c.quadraticCurveTo(22, 1.6, 20, 1.6);
      c.lineTo(-22, 1.6);
      c.closePath();
      c.fillStyle = colors[k];
      c.fill();
      c.lineWidth = 1.3;
      c.strokeStyle = INK;
      c.stroke();
      c.restore();
    }
    c.fillStyle = "#2a2a3a";
    c.fillRect(-4, -4.4, 9, 3);
    c.restore();
  }
  // Une paire de skis sur l'épaule (derrière le perso).
  function drawSkisCarried(c, x, y, d, colors) {
    c.save();
    c.translate(x - d * 4, y - 10);
    c.rotate(d * -0.32);
    for (let i = 0; i < 2; i += 1) {
      const ox = i * 5 - 2;
      c.beginPath();
      c.moveTo(ox - 2.6, 4);
      c.lineTo(ox - 2.6, -80);
      c.quadraticCurveTo(ox - 2.6, -92, ox + 4, -94);
      c.lineTo(ox + 2.6, -80);
      c.lineTo(ox + 2.6, 4);
      c.closePath();
      c.fillStyle = colors[i];
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.restore();
  }
  // Une luge : sous celui qui est assis (le long de la pente), ou tirée derrière lui au bout d'une corde.
  function drawLuge(c, x, y, angle, d, behind = false) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(d, 1);
    if (behind) {
      c.beginPath();
      c.moveTo(-4, -26);
      c.quadraticCurveTo(-16, -6, -26, -9);
      c.strokeStyle = "#e8d8a8";
      c.lineWidth = 1.4;
      c.stroke();
      c.translate(-48, 0);
    }
    // Les patins, recourbés devant.
    c.beginPath();
    c.moveTo(-22, 0);
    c.lineTo(18, 0);
    c.quadraticCurveTo(28, 0, 27, -10);
    c.quadraticCurveTo(26, -14, 22, -13);
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.stroke();
    c.strokeStyle = "#ffd23e";
    c.lineWidth = 2;
    c.stroke();
    // Les montants et le plateau en lattes.
    for (const px of [-14, 10]) {
      c.beginPath();
      c.moveTo(px, 0);
      c.lineTo(px, -7);
      c.strokeStyle = INK;
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.beginPath();
    c.roundRect(-24, -11, 42, 6, 2);
    c.fillStyle = "#d63a2e";
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .35)";
    c.fillRect(-20, -10, 34, 1.4);
    c.restore();
  }
  // Le support à luges, à côté du râtelier : trois luges debout contre une barre (celles qui sont prises manquent).
  const LUGES = { x1: 1024, x2: 1074, base: 640, hit: -99 };
  function drawLugeStand(c, t, taken) {
    const { x1, x2, base } = LUGES;
    const age = t - LUGES.hit;
    const wob = age >= 0 && age < 1 ? Math.sin(age * 20) * 0.05 * (1 - age) : 0;
    // La barre et son panneau, puis les luges debout devant, appuyées dessus.
    post(c, x1, base - 58, base + 2);
    post(c, x2, base - 58, base + 2);
    plank(c, x1 - 4, base - 60, x2 - x1 + 8, 7, "#9a5a32");
    snowCap(c, (x1 + x2) / 2, base - 60, x2 - x1 + 4);
    plank(c, x1 - 4, base - 80, x2 - x1 + 8, 18, "#f4ecd8");
    text(c, "LUGES ↓", (x1 + x2) / 2, base - 70.5, 12, "#3a2416", 700);
    for (let i = 0; i < 3; i += 1) {
      if (i < taken) continue;
      drawLuge(c, x1 + 2 + i * 17, base, -1.25 + wob * (i % 2 ? 1 : -1), 1);
    }
  }
  const angleUnder = (b) => (b.ground && b.ground.x2 > b.ground.x1 ? Math.atan((b.ground.y2 - b.ground.y1) / (b.ground.x2 - b.ground.x1)) : 0);

  // ---------- Les gens du lieu ----------

  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look, extra = {}) {
    const body = Physics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look, ...extra,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, windLean: 0,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  function pose(n, { vx = 0, d = 0, dt, ground = true, sliding = false, lean = 0, vy = 0 }) {
    const { body, anim } = n.person;
    body.vx = vx;
    body.vy = vy;
    body.ground = ground ? body.ground || {} : null;
    if (ground && !body.ground) body.ground = {};
    body.sliding = sliding;
    if (d) body.d = d;
    body.time += dt;
    n.person.windLean = lean;
    anim.walk += ground && !sliding ? Math.abs(vx) * dt * 0.052 : 0;
    anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(c, n, x, y, s, now) {
    const art = Art();
    if (!art) return;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    art.drawCharacter(c, n.person, 0, 0, now);
    c.restore();
  }

  // Deux skieurs : ils montent en tire-fesse, redescendent en slalom, vont jusqu'à l'échelle et remontent. Leur
  // descente est jouée une fois avec la vraie physique (mêmes bosses, mêmes sauts que les joueurs), puis rejouée sur
  // l'horloge commune. Le tour dure un nombre entier d'écarts entre perches : ils retrouvent toujours une perche.
  const SIM_MAP = { surfaces: [...PLATEAU, ...LANE, ROAD], walls: [14, W - 14], height: H, spawn: { x: 1100, y: ROAD_Y }, t: 0 };
  function simulate(style) {
    const b = Physics.create({ x: 152, y: 236, d: 1 });
    b.gear = "ski";
    const out = [];
    const STEP = Physics.STEP;
    let time = 0;
    let lastTurn = 0;
    let turning = 0;
    for (let n = 0; n < 120 * 40; n += 1) {
      // Pousser pour partir, puis des virages (un petit freinage) tant que ça va vite, et freiner sur la route.
      let k = 0;
      if (time < 0.5) k = KEY.right;
      else if (b.x > 930) k = Math.abs(b.vx) > 5 ? KEY.left : 0;
      else if (b.ground && Math.abs(b.vx) < 60) k = KEY.right;          // tombé ou arrêté : il repousse
      else if (b.ground && b.vx > style.turnAbove && time - lastTurn > style.every) {
        lastTurn = time;
        turning = style.hold;
      }
      if (turning > 0 && b.x < 930) {
        k = KEY.left;
        turning -= STEP;
      }
      if (style.hop && b.ground && Math.abs(b.x - style.hop) < 3) k |= KEY.jump;
      b.k = k;
      Physics.step(b, SIM_MAP);
      time += STEP;
      if (n % 4 === 0) out.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, air: !b.ground, brake: b.braking, s: b.ground ? Math.atan(((b.ground.y2 - b.ground.y1) / (b.ground.x2 - b.ground.x1)) || 0) : null, turn: turning > 0 });
      if (time > 3 && b.x > 930 && Math.abs(b.vx) < 2 && b.ground) break;
    }
    return { samples: out, dt: STEP * 4, duration: out.length * STEP * 4 };
  }
  const RIDE = UP / SPEED;
  const STOP_X = (plan) => plan.descent.samples[plan.descent.samples.length - 1].x;
  function skierPlan(style, offset) {
    const descent = simulate(style);
    const plan = { descent, style };
    const stopX = STOP_X(plan);
    const walk = Math.abs(stopX - (LADDER.x1 + LADDER.x2) / 2) / 70;
    const climb = (ROAD_Y - LADDER.y1) / 110;
    const toSpot = 1.0;
    plan.walk = walk;
    plan.climb = climb;
    plan.toSpot = toSpot;
    plan.spotX = 875 + offset * 0.1;
    const busy = RIDE + descent.duration + walk + climb + toSpot + 1.5;
    plan.period = Math.ceil(busy / INTERVAL) * INTERVAL;
    plan.start = Math.round(offset / INTERVAL) * INTERVAL;
    return plan;
  }
  const BOARD_OFFSET = 19;
  const SKIERS = [
    { ...npc("mathis", "Mathis", { c: 2, e: 1, h: 4, p: persoOf(1) }), skis: SKI_COLORS[1], plan: null, style: { turnAbove: 300, every: 0.75, hold: 0.13 }, offset: 0 },
    { ...npc("leane", "Léane", { c: 7, e: 2, h: 8, p: persoOf(4), a: 1 }), skis: SKI_COLORS[5], plan: null, style: { turnAbove: 360, every: 1.05, hold: 0.1, hop: 640, spin: true }, offset: 37 },
    { ...npc("yanis", "Yanis", { c: 10, e: 1, h: 3, p: persoOf(5) }), skis: SKI_COLORS[4], board: true, plan: null, style: { turnAbove: 330, every: 0.9, hold: 0.12, hop: 470 }, offset: BOARD_OFFSET },
  ];
  function planOf(s) {
    if (!s.plan) {
      s.plan = skierPlan(s.style, s.offset);
      s.plan.start = Math.round((s.offset * (s.plan.period / 60)) / INTERVAL) * INTERVAL;
    }
    return s.plan;
  }
  // Fait-il le tour n ? Pas s'il dort (décidé au moment de s'accrocher) ; la nuit, même un couche-tard n'en fait
  // qu'un de temps en temps.
  function runs(s, n) {
    s.runs ??= new Map();
    if (!s.runs.has(n)) {
      const t0 = planOf(s).start + n * planOf(s).period;
      if (s.runs.size > 8) s.runs.clear();
      s.runs.set(n, !asleep(s.person.id, t0) && frac(n * 0.73 + s.offset) < bustle(t0) * 1.2 + 0.25);
    }
    return s.runs.get(n);
  }
  const OFF_X = W + 50;                // hors de l'écran, par la route de la Station
  // Où est un skieur à l'instant t : sur sa perche, en descente, à pied, sur l'échelle, sur le quai ; null s'il n'est
  // pas là. Il arrive de la Station par la route avant son premier tour et y repart après son dernier.
  function skierAt(s, t) {
    const p = planOf(s);
    const tau = mod(t - p.start, p.period);
    const hookAt = t - tau;
    const n = Math.round((hookAt - p.start) / p.period);
    const stopX = STOP_X(p);
    const ladderX = (LADDER.x1 + LADDER.x2) / 2;
    if (!runs(s, n)) {
      if (!runs(s, n + 1)) return null;
      const walk = (OFF_X - ladderX) / 70;
      let k = tau - (p.period - walk - p.climb - p.toSpot - 4);
      if (k < 0) return null;
      if (k < walk) return { phase: "walk", x: OFF_X + (ladderX - OFF_X) * (k / walk), y: ROAD_Y, d: -1, moving: true };
      k -= walk;
      if (k < p.climb) return { phase: "climb", x: ladderX, y: ROAD_Y - (ROAD_Y - LADDER.y1) * (k / p.climb), d: -1 };
      k -= p.climb;
      if (k < p.toSpot) return { phase: "walk", x: ladderX + (p.spotX - ladderX) * (k / p.toSpot), y: LADDER.y1, d: -1, moving: true };
      return { phase: "wait", x: p.spotX, y: LADDER.y1, d: -1 };
    }
    if (tau < RIDE) {
      const perch = mod(-Math.round(hookAt / INTERVAL), COUNT);
      const at = trackAt(tau * SPEED);
      return { phase: "ride", x: at.x, y: at.y, d: -1, perch };
    }
    let k = tau - RIDE;
    const ds = p.descent;
    if (k < ds.duration) {
      const i = Math.min(ds.samples.length - 1, Math.floor(k / ds.dt));
      const a = ds.samples[i];
      const b = ds.samples[Math.min(ds.samples.length - 1, i + 1)];
      const f = clamp(k / ds.dt - i, 0, 1);
      return {
        phase: "ski", x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, vx: a.vx, vy: a.vy, air: a.air, brake: a.brake,
        angle: a.s ?? Math.atan2(a.vy, Math.abs(a.vx) + 1) * Math.sign(a.vx || 1) * 0.6, turn: a.turn, d: Math.sign(a.vx) || 1, k,
      };
    }
    k -= ds.duration;
    if (!runs(s, n + 1)) {
      // Son dernier tour : il rentre à la Station, skis sur l'épaule.
      const home = (OFF_X - stopX) / 70;
      return k < home ? { phase: "walk", x: stopX + (OFF_X - stopX) * (k / home), y: ROAD_Y, d: 1, moving: true } : null;
    }
    if (k < p.walk) return { phase: "walk", x: stopX + (ladderX - stopX) * (k / p.walk), y: ROAD_Y, d: -1, moving: true };
    k -= p.walk;
    if (k < p.climb) return { phase: "climb", x: ladderX, y: ROAD_Y - (ROAD_Y - LADDER.y1) * (k / p.climb), d: -1 };
    k -= p.climb;
    if (k < p.toSpot) return { phase: "walk", x: ladderX + (p.spotX - ladderX) * (k / p.toSpot), y: LADDER.y1, d: -1, moving: true };
    return { phase: "wait", x: p.spotX, y: LADDER.y1, d: -1 };
  }

  // Le moniteur et ses trois enfants, en chasse-neige sur le bas de la piste, puis ils remontent en canard.
  const COACH = npc("moniteur", "Le moniteur", { c: 4, e: 0, h: 2, p: persoOf(2) });
  const KIDS = [
    npc("kevin", "Kevin", { c: 9, e: 1, h: 8, p: persoOf(5) }),
    npc("lou", "Lou", { c: 6, e: 2, h: 4, p: persoOf(3) }),
    npc("nour", "Nour", { c: 11, e: 1, h: 2, p: persoOf(6) }),
  ];
  const LESSON = { from: 590, to: 790, down: 16, pauseDown: 4, up: 26, pauseUp: 6 };
  LESSON.period = LESSON.down + LESSON.pauseDown + LESSON.up + LESSON.pauseUp;
  const DEPTH = 22;          // le groupe est un peu plus près de nous que la ligne des joueurs
  // Le cours n'a lieu que le jour (de 9 h à 17 h 30, heure de Paris) : tout le groupe ensemble, un seul horaire.
  // Le premier tour, ils arrivent de la Station par la route ; après le dernier, ils y redescendent.
  const classes = new Map();
  function classOn(n) {
    if (!classes.has(n)) {
      const h = parisHour(n * LESSON.period);
      if (classes.size > 8) classes.clear();
      classes.set(n, h >= 9 && h < 17.5);
    }
    return classes.get(n);
  }
  function lessonAt(t, slot) {
    const n = Math.floor(t / LESSON.period);
    const k = mod(t, LESSON.period);
    const len = LESSON.to - LESSON.from;
    const lag = slot * 34;
    if (!classOn(n)) {
      if (!classOn(n + 1)) return null;
      // Ils arrivent en canard par la route, le moniteur devant, et remontent jusqu'au départ du cours.
      const u = clamp(k / (LESSON.period - LESSON.pauseUp), 0, 1);
      const x = OFF_X + 60 + (LESSON.from - OFF_X - 60) * u + lag;
      return { x, y: laneY(x) + DEPTH, moving: u < 1, d: u < 1 || slot ? -1 : 1, up: u < 1, n, k };
    }
    if (!classOn(n + 1) && k >= LESSON.down + LESSON.pauseDown) {
      // Fin du cours : ils glissent jusqu'à la route et rentrent à la Station.
      const u = (k - LESSON.down - LESSON.pauseDown) / (LESSON.up - 2);
      if (u >= 1) return null;
      const x = LESSON.to - lag + (OFF_X + 60 - LESSON.to) * u;
      return { x, y: laneY(x) + DEPTH, moving: true, d: 1, up: false, n, k };
    }
    // Le moniteur descend à reculons devant eux (il les regarde) ; à la remontée, il ouvre la marche.
    let x;
    let moving = false;
    let d;
    let up = false;
    if (k < LESSON.down) {
      x = LESSON.from + len * (k / LESSON.down) - lag;
      moving = true;
      d = slot ? 1 : -1;
    } else if (k < LESSON.down + LESSON.pauseDown) {
      x = LESSON.to - lag;
      d = slot ? 1 : -1;
    } else if (k < LESSON.down + LESSON.pauseDown + LESSON.up) {
      const u = (k - LESSON.down - LESSON.pauseDown) / LESSON.up;
      x = LESSON.to - len * u + lag;
      moving = true;
      up = true;
      d = -1;
    } else {
      x = LESSON.from + lag;
      d = slot ? -1 : 1;
    }
    x = clamp(x, LESSON.from - 110, LESSON.to + 10);
    return { x, y: laneY(x) + DEPTH, moving, d, up, n, k };
  }
  const LESSON_LINES = window.WorldMaps.noel(["Pizza ! Pizza !", "Les genoux, Kevin.", "On ne fait pas des frites.", "Regardez-moi, pas la cabane.", "Le premier en bas a gagné un chocolat.", "Lou, la pizza. Pas la raclette.", "On respire. On glisse. On ne pleure pas."], ["Pizza ! Pizza ! Joyeux Noël !", "Les genoux, Kevin. Même à Noël.", "On ne fait pas des frites. On fait des bûches.", "Regardez-moi, pas le sapin.", "Le premier en bas a gagné un chocolat de Noël.", "Lou, la pizza. Pas le traîneau.", "On respire. On glisse. On pense aux cadeaux."]);
  const KID_LINES = window.WorldMaps.noel(["J'ai froid aux oreilles.", "C'est quand le goûter ?", "Il m'a doublé !", "Pizza !", "Je vole !", "Mes skis veulent pas.", "On remonte encore ?"], ["J'ai froid aux oreilles. Où est mon bonnet de Noël ?", "C'est quand le goûter ? Il y a de la bûche ?", "Il m'a doublé ! Comme un renne !", "Pizza !", "Je vole ! Comme le traîneau !", "Mes skis veulent un cadeau.", "On remonte ? Le Père Noël est en haut ?"]);

  // Le perchman, dans la cabane d'en haut : une silhouette derrière la vitre. La secouriste, dans son poste.
  const HUT_WINDOW = { x1: 80, x2: 136, y1: 150, y2: 191 };
  // La nuit, il somnole sur sa chaise, la tête tombée, et ses z montent devant la vitre.
  function drawPerchman(c, t) {
    const k = mod(t, 23);
    const dozing = asleep("perchman", t);
    const x = dozing ? 104 : 96 + (k < 9 ? k * 3 : k < 14 ? 27 : 27 - (k - 14) * 3);
    const nod = dozing ? 5 + Math.sin(t * 0.9) * 0.8 : 0;
    c.save();
    c.beginPath();
    c.rect(HUT_WINDOW.x1, HUT_WINDOW.y1, HUT_WINDOW.x2 - HUT_WINDOW.x1, HUT_WINDOW.y2 - HUT_WINDOW.y1);
    c.clip();
    c.fillStyle = "rgba(70, 30, 20, .55)";
    c.beginPath();
    c.arc(x + nod * 0.5, 172 + nod + (dozing ? 0 : Math.sin(t * 1.3) * 0.8), 7.5, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(x, 194, 15, 11, 0, Math.PI, 0);
    c.fill();
    // Le bonnet et son pompon.
    c.beginPath();
    c.arc(x + nod * 0.5, 167 + nod, 7, Math.PI, 0);
    c.fill();
    c.beginPath();
    c.arc(x + nod * 0.9, 158.5 + nod, 2.6, 0, TAU);
    c.fill();
    c.restore();
    if (!dozing) return;
    c.save();
    c.font = `800 11px ${Art()?.FONT || "sans-serif"}`;
    c.lineWidth = 3;
    c.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = mod(t / 2.4 + i / 3, 1);
      c.globalAlpha = Math.min(1, p * 4) * (1 - p);
      const zx = 122 + p * 16 + Math.sin(p * 6 + i) * 3;
      const zy = 168 - p * 30;
      c.strokeStyle = INK;
      c.strokeText("z", zx, zy);
      c.fillStyle = "#f2f6ff";
      c.fillText("z", zx, zy);
    }
    c.restore();
  }

  // ---------- La météo (la même pour tous) ----------

  // Toutes les 5 minutes, sur l'horloge commune : grand beau, neige, tempête ou brouillard, avec 45 s de fondu.
  const WEATHER_SLOT = 300;
  function weatherKind(n) {
    const r = frac(n * 0.618 + 0.17);
    return r < 0.3 ? "clear" : r < 0.64 ? "snow" : r < 0.8 ? "storm" : "fog";
  }
  function weatherAt(t) {
    const n = Math.floor(t / WEATHER_SLOT);
    const k = smooth(0, 45, t - n * WEATHER_SLOT);
    const w = { clear: 0, snow: 0, storm: 0, fog: 0 };
    w[weatherKind(n - 1)] += 1 - k;
    w[weatherKind(n)] += k;
    return w;
  }
  let weather = { clear: 0, snow: 1, storm: 0, fog: 0 };
  const daylight = () => Sky()?.state?.().light ?? 1;
  const deepNight = () => Sky()?.deepNight?.() ?? 0;
  const F = () => window.PisteFaune;

  // La tempête : des traînées de neige à l'horizontale, au premier plan.
  const GUSTS = Array.from({ length: 150 }, (_, i) => ({ x: frac(i * 2.3 + 1) * W, y: frac(i * 5.9 + 2) * H, v: 0.6 + frac(i * 1.7) * 0.8, len: 9 + frac(i * 3.3) * 16, w: 1.2 + frac(i * 7.1) * 1.4, keep: frac(i * 4.4 + 0.2) }));
  function stormStreaks(c) {
    if (weather.storm < 0.05) return;
    c.save();
    c.strokeStyle = "#ffffff";
    c.lineCap = "round";
    for (const g of GUSTS) {
      if (g.keep > weather.storm) continue;
      const x = mod(g.x + snowDrift * 2.2 * g.v, W + 60) - 30;
      const y = mod(g.y + snowFall * 70 * g.v, H + 20) - 10;
      c.globalAlpha = 0.75 * weather.storm;
      c.lineWidth = g.w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + g.len, y - g.len * 0.22);
      c.stroke();
    }
    c.restore();
  }
  // Le voile de la tempête (et celui du brouillard) : le ciel se bouche, le soleil s'efface, le lointain blanchit.
  function weatherVeil(c) {
    const k = weather.storm;
    const f = weather.fog;
    if (k + f < 0.02) return;
    c.save();
    // Le ciel (le trou du décor, que sky.js peint ensuite par-dessous) : un plafond de nuages bas, presque opaque.
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = `rgba(${k > f ? "190, 198, 222" : "224, 228, 242"}, ${Math.min(0.92, 0.9 * k + 0.75 * f)})`;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "source-over";
    // Tout le reste blanchit un peu, le lointain (en haut) plus que le proche.
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(206, 212, 234, ${0.4 * k + 0.3 * f})`);
    g.addColorStop(0.5, `rgba(220, 226, 244, ${0.26 * k + 0.2 * f})`);
    g.addColorStop(1, `rgba(236, 240, 252, ${0.1 * k + 0.05 * f})`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.restore();
  }
  // Le brouillard qui monte de la vallée : un voile pâle sur le lointain et des bancs qui dérivent.
  const FOG = "236, 240, 255";
  function fogBands(c, t) {
    const f = weather.fog;
    if (f < 0.03) return;
    c.save();
    const g = c.createLinearGradient(0, 210, 0, 600);
    g.addColorStop(0, "rgba(232, 236, 252, 0)");
    g.addColorStop(0.4, `rgba(232, 236, 252, ${0.42 * f})`);
    g.addColorStop(1, `rgba(232, 236, 252, ${0.1 * f})`);
    c.fillStyle = g;
    c.fillRect(0, 210, W, 390);
    for (let i = 0; i < 9; i += 1) {
      const y = 300 + (i % 3) * 85 + Math.sin(t * 0.05 + i) * 10;
      const x = mod(i * 190 + t * (5 + (i % 3) * 3), W + 400) - 200;
      glow(c, x, y, 240, 0.5 * f, FOG, 0.22);
    }
    c.restore();
  }
  // Grand beau : la neige scintille au soleil.
  const GLINTS = Array.from({ length: 46 }, (_, i) => {
    const x = 170 + frac(i * 4.7) * 1080;
    const lane = x < 860 && frac(i * 2.2) < 0.6;
    return { x, y: lane ? laneY(x) + 8 + frac(i * 6.1) * 40 : 666 + frac(i * 6.1) * 44, p: frac(i * 8.3) * TAU, s: 0.6 + frac(i * 1.9) };
  });
  function sparkles(c, t) {
    const k = weather.clear * smooth(0.5, 0.9, daylight());
    if (k < 0.05) return;
    c.save();
    c.fillStyle = "#ffffff";
    for (const g of GLINTS) {
      const a = Math.max(0, Math.sin(t * g.s * 2.2 + g.p));
      const v = a ** 4;
      if (v < 0.05) continue;
      c.globalAlpha = v * k;
      const r = 1 + v * 2.6;
      c.beginPath();
      c.moveTo(g.x, g.y - r * 1.8);
      c.lineTo(g.x + r * 0.35, g.y - r * 0.35);
      c.lineTo(g.x + r * 1.8, g.y);
      c.lineTo(g.x + r * 0.35, g.y + r * 0.35);
      c.lineTo(g.x, g.y + r * 1.8);
      c.lineTo(g.x - r * 0.35, g.y + r * 0.35);
      c.lineTo(g.x - r * 1.8, g.y);
      c.lineTo(g.x - r * 0.35, g.y - r * 0.35);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  // Les cimes des sapins peints : la tempête en arrache de la poudreuse, un skieur qui frôle les fait s'ébrouer.
  const TREE_TOPS = [[18, 108], [26, 248], [76, 296], [136, 330], [232, 412], [312, 460], [372, 506], [32, 432], [482, 218], [444, 252], [686, 350], [746, 412], [816, 410], [932, 432], [1042, 436], [1104, 400], [1162, 436], [1246, 382]];
  function spindrift(dt) {
    if (weather.storm < 0.2) return;
    for (const [x, y] of TREE_TOPS) {
      if (Math.random() < dt * 1.2 * weather.storm) puff(x, y + 6, { kind: "cloud", vx: -110 - Math.random() * 60, vy: -6, life: 1.5, r: 5, grow: 3.2, alpha: 0.35 * weather.storm });
    }
  }
  const shook = new Map();
  function shakeTrees(crowd, t) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.gear || Math.abs(b.vx) < 260) continue;
      for (const [x, y] of TREE_TOPS) {
        if (Math.abs(b.x - x) > 34 || b.y - y > 150 || b.y < y) continue;
        const key = `${x}`;
        if (t - (shook.get(key) ?? -9) < 4) continue;
        shook.set(key, t);
        for (let i = 0; i < 12; i += 1) puff(x + (Math.random() - 0.5) * 24, y + 20 + Math.random() * 30, { kind: "snow", vx: (Math.random() - 0.5) * 80, vy: -20 - Math.random() * 40, fall: 260, life: 1.2, r: 1 + Math.random() * 1.4 });
      }
    }
  }

  // ---------- Les plaques de neige qui glissent des toits ----------

  // Quand quelqu'un piétine un toit (ou parfois tout seul, quand il neige), une plaque glisse jusqu'au bord et tombe :
  // qui est dessous se retrouve enseveli jusqu'au cou, et s'en extrait en bougeant.
  const ROOFS = [
    { pts: [[44, 141], [105, 103], [182, 145]], on: [...HUT_ROOF, HUT_PEAK], floor: (x, side) => (side < 0 ? 235 : laneY(x)), last: -99, stand: 0, fall: null, seed: 0.13 },
    { pts: [[1026, 522], [1100, 465], [1220, 520]], on: [...AID_ROOF, AID_PEAK], floor: () => ROAD_Y, last: -99, stand: 0, fall: null, seed: 0.57 },
  ];
  const buried = new Map();          // id → { at }
  function dropSlab(roof, side, t) {
    if (roof.fall || t - roof.last < 30) return;
    roof.last = t;
    roof.fall = { side, at: t, landed: null };
    sfx("crunch", roof.pts[1][0], roof.pts[1][1], 0.35);
  }
  function roofs(crowd, t, dt) {
    for (const roof of ROOFS) {
      // Piétiné une seconde : la plaque part du côté où l'on est.
      const on = crowd.find((p) => roof.on.includes(p.body.ground));
      roof.stand = on ? roof.stand + dt : 0;
      if (on && roof.stand > 1) dropSlab(roof, on.body.x < roof.pts[1][0] ? -1 : 1, t);
      // Toute seule quand il neige (le même moment pour tous).
      const n = Math.floor(t / 170);
      const at = n * 170 + 60 + roof.seed * 80;
      if (weather.snow + weather.storm > 0.5 && frac(n * 0.41 + roof.seed) < 0.5 && t >= at && t - dt < at) dropSlab(roof, frac(n * 0.9 + roof.seed) < 0.5 ? -1 : 1, t);
    }
  }
  function slabAt(roof, t) {
    const f = roof.fall;
    const age = t - f.at;
    const [p0, peak, p2] = roof.pts;
    const eave = f.side < 0 ? p0 : p2;
    if (age < 0.7) {
      const k = 0.35 + 0.65 * smooth(0, 0.7, age);
      return { x: peak[0] + (eave[0] - peak[0]) * k, y: peak[1] + (eave[1] - peak[1]) * k - 3, a: Math.atan2(eave[1] - peak[1], eave[0] - peak[0]) * (f.side < 0 ? 1 : 1) + (f.side < 0 ? Math.PI : 0), fly: false };
    }
    const u = age - 0.7;
    const x = eave[0] + f.side * 60 * u;
    const y = eave[1] - 3 + 450 * u * u;
    return { x, y, a: f.side * u * 4, fly: true };
  }
  function drawSlabs(c, t, crowd) {
    for (const roof of ROOFS) {
      const f = roof.fall;
      if (!f) continue;
      if (!f.landed) {
        const s = slabAt(roof, t);
        const floor = roof.floor(s.x, f.side);
        if (s.fly && s.y >= floor) {
          // L'impact : une gerbe, un tas, et ceux qui étaient dessous.
          f.landed = { x: s.x, y: floor, at: t };
          spray(s.x, floor, f.side, 1.3, 30);
          puff(s.x, floor - 10, { kind: "cloud", vx: 0, vy: -20, life: 1.2, r: 14, grow: 2.4, alpha: 0.6 });
          sfx("splat", s.x, floor, 0.6);
          for (const person of crowd) {
            if (Math.abs(feetX(person) - s.x) < 28 && Math.abs(person.body.y - floor) < 16 && person.body.ground) {
              buried.set(person.id, { at: t });
              say(`spot-${person.id}`, person.body.x, above(person), lineFor("buried", person), t + 0.8, { dur: 2.2 });
            }
          }
        } else {
          c.save();
          c.translate(s.x, s.y);
          c.rotate(s.a);
          slabShape(c, 1);
          c.restore();
          continue;
        }
      }
      // Le tas fond doucement.
      const age = t - f.landed.at;
      if (age > 8) {
        roof.fall = null;
        continue;
      }
      c.save();
      c.translate(f.landed.x, f.landed.y);
      c.scale(1, 1 - smooth(5, 8, age) * 0.85);
      c.beginPath();
      c.moveTo(-20, 0);
      c.bezierCurveTo(-18, -10, -6, -13, 2, -11);
      c.bezierCurveTo(10, -12, 20, -7, 21, 0);
      c.closePath();
      c.fillStyle = "#fbfdff";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "rgba(60, 70, 130, .7)";
      c.stroke();
      c.restore();
    }
  }
  function slabShape(c, k) {
    c.beginPath();
    c.moveTo(-15 * k, 3);
    c.bezierCurveTo(-16 * k, -5, -6 * k, -8, 2 * k, -7);
    c.bezierCurveTo(10 * k, -8, 16 * k, -4, 15 * k, 3);
    c.closePath();
    c.fillStyle = "#fbfdff";
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = "rgba(60, 70, 130, .8)";
    c.stroke();
    c.fillStyle = "rgba(150, 160, 220, .35)";
    c.fillRect(-13 * k, 0.5, 26 * k, 2.2);
  }
  // Enseveli : un tas de neige jusqu'au cou ; on en sort en bougeant (ou au bout d'un moment).
  function drawBuried(c, crowd, t) {
    for (const person of crowd) {
      const bu = buried.get(person.id);
      if (!bu) continue;
      const b = person.body;
      const age = t - bu.at;
      const moved = Math.abs(b.vx) > 20 || (b.k & (KEY.left | KEY.right | KEY.jump | KEY.up)) || !b.ground;
      if ((moved && age > 0.5) || age > 7) {
        buried.delete(person.id);
        spray(b.x, b.y, 1, 1.1, 18);
        spray(b.x, b.y, -1, 1.1, 18);
        sfx("crunch", b.x, b.y, person.isMe ? 0.5 : 0.2);
        continue;
      }
      const x = feetX(person);
      const y = feetY(person);
      const h = topOf(person) * 0.7;
      c.save();
      c.beginPath();
      c.moveTo(x - 30, y + 2);
      c.bezierCurveTo(x - 30, y - h * 0.7, x - 18, y - h, x - 4, y - h);
      c.bezierCurveTo(x + 10, y - h * 1.04, x + 28, y - h * 0.7, x + 30, y + 2);
      c.closePath();
      c.fillStyle = "#fbfdff";
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = "rgba(60, 70, 130, .75)";
      c.stroke();
      c.fillStyle = "rgba(150, 160, 220, .3)";
      c.beginPath();
      c.ellipse(x + 4, y - h * 0.3, 18, h * 0.35, 0, 0, TAU);
      c.fill();
      // Un petit chapeau de neige sur la tête.
      c.beginPath();
      c.ellipse(x, y - topOf(person) - 2, 12, 5, 0, Math.PI, 0);
      c.fillStyle = "#fbfdff";
      c.fill();
      c.stroke();
      c.restore();
    }
  }

  // ---------- Le poêle du perchman ----------

  // Un tuyau de poêle sur le toit de la cabane : la fumée suit le vent (plus maigre quand il dort).
  const STOVE = { x: 150, y: 127 };
  function drawStove(c, t, dt) {
    const { x, y } = STOVE;
    c.save();
    c.beginPath();
    c.rect(x - 4, y - 24, 8, 26);
    c.fillStyle = "#4b4c60";
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .22)";
    c.fillRect(x - 2.6, y - 23, 2, 22);
    c.beginPath();
    c.roundRect(x - 7, y - 29, 14, 5, 1.5);
    c.fillStyle = "#3a3a4e";
    c.fill();
    c.stroke();
    c.restore();
    snowCap(c, x, y - 29, 16);
    const rate = asleep("perchman", t) ? 0.7 : 2.2;
    if (Math.random() < dt * rate) {
      puff(x, y - 32, { kind: "smoke", vx: -10 - weather.storm * 90 + Math.sin(t * 0.3) * 6, vy: -16 - Math.random() * 6, life: 3.2, r: 4, grow: 3, alpha: 0.38 });
    }
  }

  // ---------- La marmotte ----------

  // Son terrier au bord de la route : elle sort sur l'horloge commune, guette, se dresse et siffle, puis rentre.
  // Quelqu'un qui passe vite la fait plonger ; ↓ devant le trou : elle siffle et file, ou jette un œil si elle boude.
  const MARMOT_AT = { x: 470, y: 641 };
  const mstate = { flee: -99, peek: -99, mouth: 0 };
  function marmotAt(t) {
    const day = daylight() > 0.35 && weather.storm < 0.5;
    const k = mod(t, 47);
    let up = 0;
    let stand = 0;
    let look = 0;
    let mouth = 0;
    if (day && k > 4 && k < 22) {
      up = smooth(4, 4.6, k) * (1 - smooth(21.4, 22, k));
      stand = smooth(8, 8.6, k) * (1 - smooth(14, 14.6, k));
      look = Math.sin(k * 0.9) * (k < 8 || k > 14 ? 1 : 0.4);
      mouth = (k > 10 && k < 10.4) || (k > 12.5 && k < 12.9) ? 1 : 0;
    }
    const fled = t - mstate.flee;
    if (fled >= 0 && fled < 9) {
      up = Math.min(up, 1 - smooth(0, 0.25, fled));
      stand = 0;
      mouth = fled < 0.2 ? 1 : 0;
    }
    const peek = t - mstate.peek;
    if (peek >= 0 && peek < 1.6 && up < 0.3) up = 0.32 * Math.sin((Math.PI * peek) / 1.6);
    return { up, stand, look, mouth, blink: mod(t, 3.7) < 0.12, breathe: Math.sin(t * 2.4) };
  }
  function drawMarmot(c, t) {
    const p = marmotAt(t);
    if (p.mouth && !mstate.mouth) sfx("marmotte", MARMOT_AT.x, MARMOT_AT.y, 0.5);
    mstate.mouth = p.mouth;
    c.save();
    c.translate(MARMOT_AT.x, MARMOT_AT.y);
    c.scale(1.35, 1.35);
    F().burrowBack(c);
    if (p.up > 0.01) {
      c.save();
      c.beginPath();
      c.rect(-30, -60, 60, 61);
      c.clip();
      c.translate(0, (1 - p.up) * 34);
      c.scale(-1, 1);
      F().marmot(c, p);
      c.restore();
    }
    F().burrowFront(c);
    c.restore();
  }
  function scareMarmot(crowd, t) {
    if (marmotAt(t).up < 0.5) return;
    for (const person of crowd) {
      const b = person.body;
      if (Math.abs(b.x - MARMOT_AT.x) < 75 && Math.abs(b.y - ROAD_Y) < 30 && Math.abs(b.vx) > 90) {
        mstate.flee = t;
        return;
      }
    }
  }

  // ---------- Les corbeaux ----------

  // Deux corbeaux qui se posent sur le haut des pylônes, la grande roue et le toit de la cabane ; ils changent de
  // perchoir sur l'horloge commune, croassent, et s'envolent quand quelqu'un passe tout près (sur la perche, surtout).
  const CROW_SITES = [{ x: 318, y: 191 }, { x: 563, y: 287 }, { x: 889, y: 425 }, { x: 226, y: 104 }, { x: 70, y: 121 }];
  const CROW_FLY = 2.6;
  const CROWS = [{ id: "a", sites: [0, 2, 3], off: 0 }, { id: "b", sites: [1, 4], off: 13 }];
  for (const cr of CROWS) Object.assign(cr, { site: cr.sites[0], flight: null, n: null, cawed: -1 });
  const siteOf = (cr, n) => cr.sites[hash(`${cr.id}·${n}`) % cr.sites.length];
  function crowFly(cr, to, t) {
    const from = cr.flight ? crowPos(cr, t) : CROW_SITES[cr.site];
    cr.flight = { from: { x: from.x, y: from.y }, to, at: t };
    cr.site = to;
    sfx("flap", from.x, from.y, 0.25);
  }
  function crowPos(cr, t) {
    if (cr.flight) {
      const u = (t - cr.flight.at) / CROW_FLY;
      if (u >= 1) cr.flight = null;
      else {
        const a = cr.flight.from;
        const b = CROW_SITES[cr.flight.to];
        const k = smooth(0, 1, u);
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(Math.PI * u) * 70, fly: true, d: Math.sign(b.x - a.x) || 1, u };
      }
    }
    return { ...CROW_SITES[cr.site], fly: false };
  }
  function crows(c, t, crowd) {
    for (const cr of CROWS) {
      const n = Math.floor((t + cr.off) / 26);
      if (cr.n !== n) {
        if (cr.n !== null && siteOf(cr, n) !== cr.site) crowFly(cr, siteOf(cr, n), t);
        else if (cr.n === null) cr.site = siteOf(cr, n);
        cr.n = n;
      }
      const p = crowPos(cr, t);
      if (!p.fly) {
        // Quelqu'un passe tout près : il part se poser ailleurs.
        const near = crowd.some((person) => Math.abs(person.body.x - p.x) < 46 && p.y - person.body.y < 30 && person.body.y - p.y < 110);
        if (near) {
          const others = cr.sites.filter((i) => i !== cr.site);
          crowFly(cr, others[hash(`${cr.id}${Math.floor(t)}`) % others.length], t);
          continue;
        }
      }
      // Posé : il tourne la tête, sautille de côté, croasse de temps en temps.
      const beat = mod(t + cr.off * 3.1, 11);
      const open = !p.fly && beat < 0.55 ? Math.sin((beat / 0.55) * Math.PI * 3) ** 2 : 0;
      const cawing = Math.floor((t + cr.off * 3.1) / 11);
      if (!p.fly && beat < 0.1 && cr.cawed !== cawing) {
        cr.cawed = cawing;
        if (frac(cawing * 0.31 + cr.off) < 0.6) sfx("corbeau", p.x, p.y, 0.22);
      }
      const d = p.fly ? p.d : frac(Math.floor((t + cr.off) / 7) * 0.37 + cr.off) < 0.5 ? 1 : -1;
      c.save();
      c.translate(p.x, p.y);
      c.scale(d * 1.15, 1.15);
      F().crow(c, p.fly ? { flap: t * 15 + cr.off, tilt: Math.cos(Math.PI * p.u) * -0.25 } : { open, bob: Math.sin(t * 3 + cr.off) > 0.92 ? 1 : 0 });
      c.restore();
    }
  }

  // ---------- Le chamois ----------

  // De jour, une fois de temps en temps, un chamois arrive par la gauche, bondit sur le gros rocher, regarde la piste,
  // puis repart d'un bond. Il ne vient pas si quelqu'un est sur le rocher, et file si on s'approche.
  const ROCK_PTS = [[ROCK[0].x1, ROCK[0].y1], ...ROCK.map((s) => [s.x2, s.y2])];
  const rockY = (x) => (x < ROCK_PTS[0][0] ? 560 : lineY(ROCK_PTS, x));
  const cham = { skip: new Map(), flee: null };
  const CHAMOIS_SLOT = 240;
  function arc(a, b, u, h) {
    const k = clamp(u, 0, 1);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k - Math.sin(Math.PI * k) * h };
  }
  function chamoisAt(t, crowd) {
    const n = Math.floor(t / CHAMOIS_SLOT);
    const k = t - n * CHAMOIS_SLOT;
    if (frac(n * 0.37 + 0.11) > 0.7 || daylight() < 0.45 || weather.storm > 0.5 || k > 32) return null;
    if (!cham.skip.has(n)) {
      if (cham.skip.size > 6) cham.skip.clear();
      cham.skip.set(n, crowd.some((p) => p.body.x < 230 && p.body.y > 480 && p.body.y < 600));
      cham.flee = null;
    }
    if (cham.skip.get(n)) return null;
    if (cham.flee) {
      const u = t - cham.flee.at;
      if (u < 0.7) return { ...arc([cham.flee.x, cham.flee.y], [cham.flee.x - 70, 560], u / 0.7, 26), d: -1, jump: 1 };
      const x = cham.flee.x - 70 - (u - 0.7) * 170;
      return x < -60 ? null : { x, y: 560, d: -1, moving: 1, walk: t * 14 };
    }
    let p;
    if (k < 4) p = { x: -40 + (k / 4) * 64, y: 560, d: 1, moving: 1, walk: t * 7 };
    else if (k < 4.7) p = { ...arc([24, 560], [95, rockY(95)], (k - 4) / 0.7, 30), d: 1, jump: 1 };
    else if (k < 12) p = { x: 95, y: rockY(95), d: 1, look: smooth(7, 7.6, k) * (1 - smooth(10, 10.6, k)) };
    else if (k < 14) p = { x: 95 + ((k - 12) / 2) * 33, y: rockY(95 + ((k - 12) / 2) * 33), d: 1, moving: 1, walk: t * 6 };
    else if (k < 20) p = { x: 128, y: rockY(128), d: 1, look: smooth(15, 15.6, k) * (1 - smooth(18, 18.6, k)) };
    else if (k < 26) p = { x: 128, y: rockY(128), d: -1, look: smooth(22, 22.6, k) * (1 - smooth(24.5, 25, k)) };
    else if (k < 26.8) p = { ...arc([128, rockY(128)], [30, 560], (k - 26) / 0.8, 34), d: -1, jump: 1 };
    else p = { x: 30 - ((k - 26.8) / 3.2) * 90, y: 560, d: -1, moving: 1, walk: t * 7 };
    // Quelqu'un s'approche : il file.
    if (k > 4.7 && k < 26 && crowd.some((q) => Math.abs(q.body.x - p.x) < 95 && Math.abs(q.body.y - p.y) < 90)) {
      cham.flee = { at: t, x: p.x, y: p.y };
      sfx("whoosh", p.x, p.y, 0.25);
    }
    return p;
  }
  function drawChamois(c, p) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.d * 1.3, 1.3);
    F().chamois(c, { walk: p.walk || 0, moving: p.moving || 0, look: p.look || 0, jump: p.jump || 0 });
    c.restore();
  }

  // ---------- Le renard ----------

  // Au cœur de la nuit, un renard traverse la route, s'arrête renifler la neige, nous regarde, et repart. Il laisse
  // ses petites empreintes ; quelqu'un s'approche, il détale.
  const foxRun = { n: -1, scared: null };
  function foxAt(t, crowd) {
    if (deepNight() < 0.5 || weather.storm > 0.6) return null;
    const n = Math.floor(t / 110);
    const k = t - n * 110;
    if (frac(n * 0.53 + 0.3) > 0.75 || k > 26) return null;
    if (foxRun.n !== n) Object.assign(foxRun, { n, scared: null });
    const y = ROAD_Y - 10;
    if (foxRun.scared) {
      const x = foxRun.scared.x + (t - foxRun.scared.at) * 240;
      return x > W + 60 ? null : { x, y, moving: 1, walk: t * 22 };
    }
    let p;
    if (k < 8) p = { x: -50 + (k / 8) * 470, y, moving: 1, walk: t * 13 };
    else if (k < 11) p = { x: 420, y, sniff: smooth(8, 8.3, k) * (1 - smooth(10.7, 11, k)) };
    else if (k < 12.4) p = { x: 420, y, look: smooth(11, 11.3, k) * (1 - smooth(12, 12.4, k)) };
    else p = { x: 420 + ((k - 12.4) / 12) * (W + 50 - 420), y, moving: 1, walk: t * 13 };
    if (crowd.some((q) => Math.abs(q.body.x - p.x) < 90 && Math.abs(q.body.y - ROAD_Y) < 40)) foxRun.scared = { at: t, x: p.x };
    return p;
  }
  const foxPrint = { x: -99 };
  function drawFox(c, p, t) {
    if (p.moving && Math.abs(p.x - foxPrint.x) > 11) {
      foxPrint.x = p.x;
      marks.push({ kind: "patte", x: p.x, y: p.y + 5 + (Math.round(p.x / 11) % 2) * 1.5, at: t });
    }
    c.save();
    c.translate(p.x, p.y);
    c.scale(1.15, 1.15);
    F().fox(c, { walk: p.walk || 0, moving: p.moving || 0, sniff: p.sniff || 0, look: p.look || 0 });
    c.restore();
  }

  // ---------- Le chien du secours ----------

  // Couché devant le poste de secours : il lève la tête quand on approche et remue la queue. ↓ : on le caresse.
  // Quand quelqu'un chute en bas de la piste, il court voir, s'assoit à côté, aboie deux fois, puis rentre.
  const DOG_HOME = 1104;
  const dogS = { x: DOG_HOME, d: -1, mode: "lie", target: null, sitUntil: 0, pet: -99, walk: 0, wag: 0, head: 0, barks: [], barkedAt: -99 };
  function dogGo(person, t) {
    if (dogS.target || person.body.x < 540) return;
    dogS.target = { id: person.id, x: clamp(person.body.x, 560, W - 40) };
    dogS.mode = "trot";
    sfx("wouf", dogS.x, ROAD_Y, 0.4);
  }
  function stepDog(t, dt, crowd) {
    const dozing = asleep("chien", t) && t - dogS.pet > 4;
    if (dogS.target) {
      const goal = dogS.target.x + (dogS.target.x > dogS.x ? -30 : 30);
      if (dogS.mode === "trot") {
        const dir = Math.sign(goal - dogS.x);
        dogS.d = dir || dogS.d;
        dogS.x += dir * Math.min(Math.abs(goal - dogS.x), 160 * dt);
        dogS.walk += dt * 18;
        if (Math.abs(goal - dogS.x) < 1) {
          dogS.mode = "sit";
          dogS.d = Math.sign(dogS.target.x - dogS.x) || 1;
          dogS.sitUntil = t + 3.4;
          dogS.barks = [t + 0.4, t + 1.1];
        }
      } else if (dogS.mode === "sit" && t > dogS.sitUntil) {
        dogS.target = null;
        dogS.mode = "back";
      }
    } else if (dogS.mode === "back" || Math.abs(dogS.x - DOG_HOME) > 1) {
      const dir = Math.sign(DOG_HOME - dogS.x);
      dogS.d = dir || -1;
      dogS.x += dir * Math.min(Math.abs(DOG_HOME - dogS.x), 120 * dt);
      dogS.walk += dt * 15;
      dogS.mode = Math.abs(DOG_HOME - dogS.x) < 1 ? "lie" : "back";
      if (dogS.mode === "lie") dogS.d = -1;
    }
    while (dogS.barks.length && t >= dogS.barks[0]) {
      dogS.barks.shift();
      sfx("wouf", dogS.x, ROAD_Y, 0.45);
    }
    const near = crowd.some((p) => Math.abs(p.body.x - dogS.x) < 140 && p.body.y > 560);
    const want = dogS.mode === "lie" ? (dozing ? 0 : near || t - dogS.pet < 3 ? 1 : 0.15) : 1;
    dogS.head += (want - dogS.head) * Math.min(1, dt * 4);
    dogS.wag += dt * (t - dogS.pet < 3 || dogS.mode !== "lie" ? 16 : near ? 9 : 1.5);
  }
  function drawDog(c, t) {
    const barking = dogS.barks.length === 0 && dogS.mode === "sit" ? Math.max(0, Math.sin(t * 9)) * (t < dogS.sitUntil - 1.8 ? 1 : 0) : 0;
    const petted = t - dogS.pet < 2.6;
    const mode = dogS.mode === "back" ? "trot" : petted && dogS.mode === "lie" ? "sit" : dogS.mode;
    c.save();
    c.translate(dogS.x, ROAD_Y - 6);
    c.scale(dogS.d * 1.25, 1.25);
    F().dog(c, { mode, wag: dogS.wag, walk: dogS.walk, headUp: dogS.head, bark: petted ? Math.max(0, Math.sin((t - dogS.pet) * 7)) * (t - dogS.pet < 0.8 ? 1 : 0) : barking, look: 0 });
    c.restore();
  }

  // ---------- La dameuse ----------

  // Le soir et la nuit, toutes les 8 minutes : elle arrive par la route de la Station, monte la piste au treuil, fait
  // demi-tour sur le plateau, redescend en damant (les traces s'effacent, elle laisse du velours), et repart. Son toit
  // est une plateforme qui bouge : on y saute, ou ↓ à côté d'elle sur la route pour s'y asseoir.
  const GROOM = { cycle: 480, road: 70, climb: 26, down: 34, off: W + 240, foot: 905, laneFoot: 862, top: 172, plateau: 118, S: 1.15 };
  const PLATEAU_PTS = [[14, 234], [100, 236], [150, 240]];
  const groundAt = (x) => (x <= 150 ? lineY(PLATEAU_PTS, x) : laneY(x));
  {
    const g = GROOM;
    const legs = [
      ["A", (g.off - g.foot) / g.road], ["B", 1.4], ["C", (g.laneFoot - g.top) / g.climb], ["D1", (g.top - g.plateau) / 20],
      ["D2", 2.4], ["D3", (g.top - g.plateau) / 20], ["E", (g.laneFoot - g.top) / g.down], ["F", 1.4], ["G", (g.off - g.foot) / g.road],
    ];
    g.legs = legs;
    g.total = legs.reduce((a, [, d]) => a + d, 0);
  }
  // Après le cours de ski (fini à 17 h 30) et jusqu'au petit matin.
  const groomOn = (t) => {
    const h = parisHour(t);
    return h >= 17.6 || h < 7.5;
  };
  let groomMemo = { t: NaN, v: null };
  function groomerAt(t) {
    if (groomMemo.t === t) return groomMemo.v;
    const g = GROOM;
    const n = Math.floor(t / g.cycle);
    let k = t - n * g.cycle;
    let v = { x: g.off, y: ROAD_Y, d: -1, angle: 0, flip: -1, active: false, phase: "park" };
    if (groomOn(n * g.cycle) && k < g.total) {
      for (const [phase, dur] of g.legs) {
        if (k > dur) {
          k -= dur;
          continue;
        }
        const u = k / dur;
        const lane = (x) => ({ y: (groundAt(x - 40) + groundAt(x + 40)) / 2, angle: Math.atan2(groundAt(x + 40) - groundAt(x - 40), 80) });
        if (phase === "A") v = { x: g.off + (g.foot - g.off) * u, y: ROAD_Y, d: -1, angle: 0, phase };
        else if (phase === "B") {
          const x = g.foot + (g.laneFoot - g.foot) * u;
          const l = lane(g.laneFoot);
          v = { x, y: ROAD_Y + (l.y - ROAD_Y) * smooth(0, 1, u), d: -1, angle: l.angle * smooth(0, 1, u), phase };
        } else if (phase === "C") v = { x: g.laneFoot + (g.top - g.laneFoot) * u, d: -1, phase };
        else if (phase === "D1") v = { x: g.top + (g.plateau - g.top) * u, d: -1, phase };
        else if (phase === "D2") v = { x: g.plateau, d: -1, phase, turn: u };
        else if (phase === "D3") v = { x: g.plateau + (g.top - g.plateau) * u, d: 1, phase };
        else if (phase === "E") v = { x: g.top + (g.laneFoot - g.top) * u, d: 1, phase };
        else if (phase === "F") {
          const x = g.laneFoot + (g.foot - g.laneFoot) * u;
          const l = lane(g.laneFoot);
          v = { x, y: l.y + (ROAD_Y - l.y) * smooth(0, 1, u), d: 1, angle: l.angle * (1 - smooth(0, 1, u)), phase };
        } else v = { x: g.foot + (g.off - g.foot) * u, y: ROAD_Y, d: 1, angle: 0, phase };
        if (v.y === undefined) Object.assign(v, lane(v.x));
        v.active = true;
        // Le demi-tour : elle pivote sur place (vue de côté, elle s'amincit puis se retourne).
        const f = -Math.cos(Math.PI * (v.turn ?? 0));
        v.flip = v.phase === "D2" ? (Math.sign(f) || 1) * Math.max(0.14, Math.abs(f)) : v.d;
        break;
      }
    }
    groomMemo = { t, v };
    return v;
  }
  // Le toit de la cabine : une plateforme qui suit la dameuse (sa pente suit la machine).
  const GROOMER_ROOF = {
    x1: -17, x2: 17, y1: 0, y2: 0, seat: true, groomer: true,
    move(t) {
      const v = groomerAt(t);
      const S = GROOM.S;
      const lx = 9 * v.flip * S;
      const ly = -81 * S;
      const cos = Math.cos(v.angle);
      const sin = Math.sin(v.angle);
      const tilt = Math.tan(v.angle) * 17;
      this.y1 = -tilt;
      this.y2 = tilt;
      return [v.x + lx * cos - ly * sin, v.y + lx * sin + ly * cos];
    },
  };
  surfaces.push(GROOMER_ROOF);
  let groomTread = 0;
  let groomLast = null;
  // Le bout de la route : ceux qui sont sur le toit descendent (et si l'onglet était en arrière-plan pendant qu'elle
  // repartait, on les retrouve au même endroit, sur la route).
  function dropRiders(crowd, v, t) {
    for (const person of crowd) {
      const b = person.body;
      if (b.ground !== GROOMER_ROOF) continue;
      if (v.active && v.x < W - 70) {
        // Après un saut d'horloge (onglet en arrière-plan, image lente), le toit est parti sans nous : on y est recollé.
        const [ox, oy] = GROOMER_ROOF.move(t);
        const lx = b.x - ox;
        const y = Physics.surfaceY(GROOMER_ROOF, clamp(b.x, ox + GROOMER_ROOF.x1, ox + GROOMER_ROOF.x2), t);
        if (lx < GROOMER_ROOF.x1 - 3 || lx > GROOMER_ROOF.x2 + 3 || Math.abs(b.y - y) > 8) {
          b.x = ox;
          b.y = oy + (GROOMER_ROOF.y1 + GROOMER_ROOF.y2) / 2;
        }
        continue;
      }
      const x = Math.min(W - 80, v.active ? b.x : W - 80);
      Object.assign(b, { x, y: v.active ? b.y : ROAD_Y - 40, ground: null, sit: false, vx: -40, vy: -160, air: 1 });
      sfx("whoosh", x, b.y, person.isMe ? 0.4 : 0.15);
      say(`spot-${person.id}`, x, above(person), lineFor("terminus", person), t, { dur: 2 });
    }
  }
  function stepGroomer(t, dt, crowd) {
    const v = groomerAt(t);
    dropRiders(crowd, v, t);
    if (!v.active) return v;
    groomTread += Math.abs(v.x - (groomLast ?? v.x)) * 1.6;
    groomLast = v.x;
    // En descendant, elle efface les traces et laisse le velours de la neige damée derrière elle.
    if (v.phase === "E") {
      for (let i = marks.length - 1; i >= 0; i -= 1) {
        const m = marks[i];
        const mx = m.x ?? m.x0;
        const my = m.y ?? m.y0;
        if (m.kind !== "dame" && mx > v.x - 100 && mx < v.x + 70 && Math.abs(my - laneY(mx)) < 40) marks.splice(i, 1);
      }
      leaveMark("dameuse", v.x - 100, laneY(v.x - 100), "dame", t);
      if (Math.random() < dt * 30) puff(v.x - 104, laneY(v.x - 104) - 4, { kind: "snow", vx: -30 + Math.random() * 20, vy: -30, fall: 200, life: 0.5, r: 1.2, floor: laneY(v.x - 104) });
    }
    if (Math.random() < dt * 4) {
      const S = GROOM.S;
      const lx = -16 * v.flip * S;
      puff(v.x + lx, v.y - 84 * S, { kind: "smoke", vx: -12 - weather.storm * 80, vy: -22, life: 1.6, r: 3, grow: 2.4, alpha: 0.32 });
    }
    return v;
  }
  function drawGroomer(c, v, t) {
    c.save();
    c.translate(v.x, v.y);
    c.rotate(v.angle);
    c.scale(v.flip * GROOM.S, GROOM.S);
    F().groomer(c, { tread: groomTread * Math.sign(v.flip || 1), light: smooth(0.3, 0.7, 1 - daylight()), beacon: Math.sin(t * 9) > 0 ? 1 : 0, blade: v.phase === "E" ? 0 : 4 });
    c.restore();
  }
  // Un repère du dessin de la dameuse (piste-faune.js) en coordonnées de carte.
  function groomPoint(v, lx, ly) {
    const S = GROOM.S;
    const x = lx * v.flip * S;
    const y = ly * S;
    return [v.x + x * Math.cos(v.angle) - y * Math.sin(v.angle), v.y + x * Math.sin(v.angle) + y * Math.cos(v.angle)];
  }
  // La nuit : le faisceau des phares sur la neige devant elle, et le gyrophare qui balaie.
  function lightGroomer(ctx, t) {
    const v = groomMemo.v;
    if (!v?.active) return;
    const on = smooth(0.3, 0.7, 1 - daylight());
    if (on < 0.02) return;
    const [hx, hy] = groomPoint(v, 57, -35);
    const [ax, ay] = groomPoint(v, 230, -4);
    const len = Math.hypot(ax - hx, ay - hy) || 1;
    const nx = -(ay - hy) / len;
    const ny = (ax - hx) / len;
    const g = ctx.createLinearGradient(hx, hy, ax, ay);
    g.addColorStop(0, `rgba(255, 246, 214, ${0.34 * on})`);
    g.addColorStop(1, "rgba(255, 246, 214, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(hx + nx * 3, hy + ny * 3);
    ctx.lineTo(ax + nx * 46, ay + ny * 46);
    ctx.lineTo(ax - nx * 30, ay - ny * 30);
    ctx.lineTo(hx - nx * 3, hy - ny * 3);
    ctx.closePath();
    ctx.fill();
    glow(ctx, hx, hy, 16, 0.9 * on, "255, 246, 214");
    glow(ctx, (hx + ax) / 2, (hy + ay) / 2 + 14, 90, 0.18 * on, "255, 240, 200", 0.3);
    const flash = Math.max(0, Math.sin(t * 9));
    const [bx, by] = groomPoint(v, 9, -85);
    glow(ctx, bx, by, 22, 0.9 * on * flash, "255, 170, 60");
    glow(ctx, bx, by + 40, 130, 0.12 * on * flash, "255, 170, 60", 0.45);
  }

  // ---------- Les projecteurs de la piste ----------

  // Sur chaque pylône, un projecteur tourné vers la pente : le soir, la piste est éclairée (on skie de nuit) ; à minuit,
  // tout s'éteint (sky.js, deepNight).
  const FLOODS = [{ x: 330, y: 212, aim: [258, 320] }, { x: 575, y: 306, aim: [505, 462] }, { x: 900, y: 444, aim: [790, 600] }];
  const floodOn = () => smooth(0.25, 0.7, 1 - daylight()) * (1 - deepNight());
  function drawFloods(c) {
    const on = floodOn();
    for (const f of FLOODS) {
      const a = Math.atan2(f.aim[1] - f.y, f.aim[0] - f.x);
      c.save();
      c.translate(f.x, f.y);
      line2(c, [[-8, -3], [0, 0]], 3.2, "#4b4c60");
      c.rotate(a);
      c.beginPath();
      c.roundRect(-6, -5, 12, 10, 2);
      c.fillStyle = "#4b5068";
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
      c.beginPath();
      c.roundRect(5, -4.5, 3.5, 9, 1.2);
      c.fillStyle = on > 0.3 ? "#fff6cf" : "#d9e4ff";
      c.fill();
      c.stroke();
      c.restore();
    }
  }
  function line2(c, points, width, color) {
    c.lineCap = "round";
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width + 2;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function lightFloods(ctx) {
    const on = floodOn();
    if (on < 0.02) return;
    for (const f of FLOODS) {
      const [ax, ay] = f.aim;
      const nx = -(ay - f.y);
      const ny = ax - f.x;
      const len = Math.hypot(nx, ny);
      const w = 95;
      const g = ctx.createLinearGradient(f.x, f.y, ax, ay);
      g.addColorStop(0, `rgba(255, 244, 210, ${0.26 * on})`);
      g.addColorStop(1, "rgba(255, 244, 210, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(f.x + (nx / len) * 4, f.y + (ny / len) * 4);
      ctx.lineTo(ax + (nx / len) * w, ay + (ny / len) * w);
      ctx.lineTo(ax - (nx / len) * w, ay - (ny / len) * w);
      ctx.lineTo(f.x - (nx / len) * 4, f.y - (ny / len) * 4);
      ctx.closePath();
      ctx.fill();
      glow(ctx, ax, ay, 110, 0.32 * on, "255, 240, 200", 0.32);
      glow(ctx, f.x, f.y, 22, 0.8 * on, "255, 246, 214");
    }
  }

  // ---------- La descente aux flambeaux ----------

  // Certains soirs (avant minuit), les moniteurs descendent la piste en file, une torche à la main : un serpent de
  // lumière qui ondule jusqu'en bas, puis repart par la route.
  const TORCH_SLOT = 900;
  let torchers = null;
  const torchSpots = [];
  function torchEvent(t) {
    const h = parisHour(t);
    if (h < 18 || h > 23.7 || daylight() > 0.5) return null;
    const n = Math.floor(t / TORCH_SLOT);
    if (frac(n * 0.71 + 0.2) > 0.6) return null;
    const k = t - n * TORCH_SLOT;
    return k < 95 ? k : null;
  }
  function torchDraw(t, dt, now, cold) {
    torchSpots.length = 0;
    const k = torchEvent(t);
    if (k === null) return [];
    torchers ??= Array.from({ length: 7 }, (_, i) => npc(`torche${i}`, "Moniteur", { c: (i * 3 + 1) % 12, e: i % 3, h: (i * 4 + 2) % 10, p: persoOf(i + 2) }));
    const list = [];
    const s = 0.62;
    torchers.forEach((n, i) => {
      const u = k - i * 2.6;
      let x;
      let y;
      let d = 1;
      let moving = true;
      let angle = 0;
      if (u < 0) {
        x = 64 + i * 11;
        y = lineY(PLATEAU_PTS, x);
        moving = false;
      } else if (150 + u * 11 < 860) {
        x = 150 + u * 11;
        const zig = Math.sin(u * 0.85 + i * 0.4);
        y = laneY(x) + 12 + zig * 9;
        angle = Math.atan((laneY(x + 4) - laneY(x - 4)) / 8);
        d = Math.cos(u * 0.85 + i * 0.4) > -0.2 ? 1 : 1;
      } else {
        const w = u - (860 - 150) / 11;
        x = 860 + w * 80;
        y = ROAD_Y;
        if (x > W + 40) return;
      }
      pose(n, { vx: moving ? 30 : 0, d, dt, sliding: moving, lean: angle * 0.5 });
      const hand = [x + 9 * s * d, y - 31 * s];
      torchSpots.push(hand);
      if (Math.random() < dt * 6) puff(hand[0], hand[1] - 16 * s, { kind: "spark", vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 20, life: 0.7, r: 1.1 });
      list.push({ x, y, s, draw: () => {
        drawSkisOn(ctxRef, x, y, angle, d, SKI_COLORS[i % SKI_COLORS.length], 0, s);
        drawPerson(ctxRef, n, x, y, s, now);
        ctxRef.save();
        ctxRef.translate(hand[0], hand[1] + 6 * s);
        ctxRef.scale(s * 1.1, s * 1.1);
        F().torch(ctxRef, t, i * 1.7);
        ctxRef.restore();
      } });
    });
    return list;
  }
  function lightTorches(ctx) {
    for (const [x, y] of torchSpots) glow(ctx, x, y - 12, 34, 0.75, "255, 150, 60");
    for (const [x, y] of torchSpots) glow(ctx, x, y + 26, 46, 0.22, "255, 170, 90", 0.3);
  }

  // ---------- L'hélico du secours ----------

  // De jour, parfois, l'hélico rouge passe au loin, derrière la montagne (il est peint avec le ciel).
  function heliAt(t) {
    if (daylight() < 0.45 || weather.fog > 0.5 || weather.storm > 0.5) return null;
    const n = Math.floor(t / 640);
    if (frac(n * 0.29 + 0.05) > 0.5) return null;
    const k = t - n * 640 - 40;
    if (k < 0 || k > 32) return null;
    return { x: W + 140 - (W + 280) * (k / 32), y: 128 + Math.sin(k * 0.35) * 8 };
  }
  function animateSky(ctx, t) {
    const h = heliAt(t);
    if (!h) return;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(-0.06);
    ctx.scale(-0.55, 0.55);
    F()?.heli(ctx, { rotor: t * 38 });
    ctx.restore();
  }

  // ---------- Les figures en l'air ----------

  // À skis ou en luge, ↑ (ou espace) en l'air : un salto arrière ; encore ↑ : un double. Il faut l'avoir fini en
  // touchant la neige, sinon c'est la chute. Les figures réussies s'annoncent au-dessus de la tête.
  const tricks = new Map();          // id → { spin, target, air }
  const FLIP_SPEED = 11;
  function trickInput(person, now, was, t) {
    const b = person.body;
    let tr = tricks.get(person.id);
    if (!tr) {
      tr = { spin: 0, target: 0 };
      tricks.set(person.id, tr);
    }
    const flying = !b.ground && b.gear && b.airGlide && t - (b.crash ?? -9) > CRASH_T;
    if (flying && now.up && was && !was.up && tr.target < TAU * 2 - 0.1) {
      tr.target += TAU;
      sfx("whoosh", b.x, b.y, person.isMe ? 0.4 : 0.15);
    }
    if (b.ground && tr.target > 0) {
      const missing = tr.target - tr.spin;
      if (missing > 0.9) {
        b.crash = b.time;
      } else {
        const flips = Math.round(tr.target / TAU);
        sfx(flips > 1 ? "applause" : "pop", b.x, b.y, person.isMe ? 0.35 : 0.15);
        say(`spot-${person.id}`, b.x, above(person), flips > 1 ? "Double salto !" : "Salto !", t, { dur: 1.6 });
        if (t - perchmanSpoke > 12) {
          perchmanSpoke = t;
          say("perchman", 108, 120, lineFor(flips > 1 ? "trickBig" : "trick", person), t + 0.8, { dur: 2.4 });
        }
      }
      tr.spin = 0;
      tr.target = 0;
    }
  }
  let perchmanSpoke = -99;
  function stepTricks(dt) {
    for (const tr of tricks.values()) {
      if (tr.spin < tr.target) tr.spin = Math.min(tr.target, tr.spin + FLIP_SPEED * dt);
    }
  }
  const trickAngle = (person) => {
    const tr = tricks.get(person.id);
    return tr && tr.target > 0 ? -(person.body.d || 1) * tr.spin : 0;
  };

  // ---------- Le chrono ----------

  // Pour moi seul : le départ au portillon du plateau, l'arrivée en bas ; une porte compte si on la passe sur la
  // neige (pas en volant par-dessus). Le record de chacun reste dans son navigateur, affiché sur la planche du départ.
  const START_X = 182;
  const FINISH_X = 862;
  const RECORD_KEY = "kafmonde.piste.record";
  let record = null;
  try { record = JSON.parse(localStorage.getItem(RECORD_KEY) || "null"); } catch { record = null; }
  let run = null;
  const gate = { swing: -99 };
  const fmt = (s) => s.toFixed(2).replace(".", ",");
  function chrono(me, t) {
    const b = me.body;
    const prev = run?.x ?? chronoX;
    chronoX = b.x;
    const gliding = b.gear && (b.ground ? b.ground.glide : b.airGlide);
    if (!run) {
      if (gliding && prev < START_X && b.x >= START_X && b.y < 300) {
        run = { t0: t, gates: 0, missed: 0, x: b.x, next: 0 };
        gate.swing = t;
        sfx("bell", b.x, b.y, 0.3);
      }
      return;
    }
    run.x = b.x;
    if (b.x < START_X - 30 && b.y < 260) {
      run = null;
      return;
    }
    while (run.next < FLAGS.length && b.x >= (FLAGS[run.next].x1 + FLAGS[run.next].x2) / 2) {
      if (b.ground) run.gates += 1;
      else run.missed += 1;
      run.next += 1;
    }
    if (b.x >= FINISH_X || b.ground === ROAD) {
      const time = t - run.t0;
      const best = !record || time < record.time;
      const gates = run.gates;
      if (best) {
        record = { time, gates };
        try { localStorage.setItem(RECORD_KEY, JSON.stringify(record)); } catch { /* le navigateur refuse : tant pis */ }
      }
      sfx(best ? "levelup" : "chime", b.x, b.y, 0.4);
      say(`spot-${me.id}`, b.x, above(me), `${fmt(time)} s · ${gates}/${FLAGS.length} portes${gates === FLAGS.length ? " · Parfait !" : ""}${best ? " · Record !" : ""}`, t, { dur: 3.6 });
      run = null;
    }
  }
  let chronoX = 0;
  // Le portillon de départ (sa barre bascule quand on passe) et la planche du record, accrochée à la barrière.
  function drawStartGate(c, t, crowd) {
    for (const p of crowd) {
      const b = p.body;
      if (b.gear && b.x > START_X - 6 && b.x < START_X + 6 && b.y < 300 && Math.abs(b.vx) > 20) gate.swing = Math.max(gate.swing, t - 0.05 > gate.swing + 1.4 ? t : gate.swing);
    }
    const age = t - gate.swing;
    const open = age >= 0 && age < 1.6 ? Math.sin(Math.min(1, age / 0.18) * Math.PI / 2) * (1 - smooth(1, 1.6, age)) : 0;
    const x = START_X - 10;
    const base = laneY(x) - 2;
    c.save();
    post(c, x, base - 30, base + 2);
    c.translate(x, base - 24);
    c.rotate(open * 1.2);
    c.beginPath();
    c.roundRect(0, -2.5, 30, 5, 2);
    c.fillStyle = "#ffffff";
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "#e5363a";
    for (let i = 0; i < 30; i += 10) c.fillRect(i, -3, 5, 6);
    c.restore();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
    // La planche du record.
    const bx = 262;
    const by = 230;
    c.save();
    plank(c, bx - 40, by - 13, 80, 30, "#2f4f8f");
    text(c, "CHRONO", bx, by - 4, 10.5);
    text(c, record ? `record ${fmt(record.time)} s` : "pas de record", bx, by + 8.5, 9.5);
    snowCap(c, bx, by - 13, 78);
    c.restore();
  }
  // Le chrono qui tourne, au-dessus de moi, sur la descente.
  function drawRun(ctx, me, t) {
    if (!run) return;
    const x = feetX(me);
    const y = feetY(me) - topOf(me) - 54;
    const label = fmt(t - run.t0);
    ctx.save();
    ctx.font = `800 12px ${Maps.SIGN}`;
    const w = ctx.measureText(label).width + 14;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 9, w, 18, 9);
    ctx.fillStyle = "rgba(31, 18, 38, .78)";
    ctx.fill();
    ctx.fillStyle = "#ffe066";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }

  // ---------- L'ange dans la neige ----------

  // À pied, ↓ sur la neige : on se couche sur le dos et on bat des bras ; en se relevant, l'ange reste dans la neige.
  const angels = new Map();          // id → { at, x, y, d, h }
  function stepAngels(crowd, t) {
    for (const person of crowd) {
      const a = angels.get(person.id);
      if (!a) continue;
      const b = person.body;
      const age = t - a.at;
      const moved = Math.abs(b.vx) > 5 || (b.k & (KEY.left | KEY.right | KEY.jump | KEY.up)) || !b.ground || b.gear;
      if (moved || age > 3.4) {
        if (age > 1.2) marks.push({ kind: "ange", x: a.x - a.d * a.h * 0.5, y: a.y, d: a.d, h: a.h, at: t });
        angels.delete(person.id);
      }
    }
  }
  const angelLean = (person, t) => {
    const a = angels.get(person.id);
    if (!a) return null;
    const age = t - a.at;
    return -a.d * (Math.PI / 2) * smooth(0, 0.3, age) * (1 - smooth(3.1, 3.4, age));
  };
  // L'empreinte : le corps, la tête, et les ailes que les bras balaient.
  // Vue de côté, la neige est couchée : tout est écrasé en hauteur (la perspective du sol). La tête vers -d, les pieds
  // vers +d ; deux éventails festonnés pour les ailes (les bras), une jupe pour les jambes écartées.
  function angelShape(c, x, y, d, h, spread) {
    c.save();
    c.translate(x, y);
    c.scale(d, 0.55);
    c.beginPath();
    // Le corps et la tête.
    c.ellipse(0, 0, h * 0.3, h * 0.13, 0, 0, TAU);
    c.moveTo(-h * 0.42 + h * 0.16, 0);
    c.arc(-h * 0.42, 0, h * 0.16, 0, TAU);
    // Les ailes : un éventail de chaque côté des épaules, au bord en plumes.
    const sx = -h * 0.17;
    const r = h * (0.36 + 0.14 * spread);
    for (const side of [-1, 1]) {
      const a0 = side < 0 ? -Math.PI * 0.92 : Math.PI * 0.08;
      const a1 = side < 0 ? -Math.PI * 0.08 : Math.PI * 0.92;
      c.moveTo(sx, 0);
      const bumps = 5;
      for (let i = 0; i <= bumps; i += 1) {
        const a = a0 + ((a1 - a0) * i) / bumps;
        const px = sx + Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) c.lineTo(px, py);
        else {
          const m = a - (a1 - a0) / bumps / 2;
          c.quadraticCurveTo(sx + Math.cos(m) * r * 1.12, Math.sin(m) * r * 1.12, px, py);
        }
      }
      c.closePath();
    }
    // Les jambes écartées : une jupe en trapèze.
    const legs = h * (0.18 + 0.1 * spread);
    c.moveTo(h * 0.02, -h * 0.1);
    c.lineTo(h * 0.5, -legs);
    c.quadraticCurveTo(h * 0.56, 0, h * 0.5, legs);
    c.lineTo(h * 0.02, h * 0.1);
    c.closePath();
    c.restore();
  }
  function drawAngels(c, crowd, t) {
    for (const person of crowd) {
      const a = angels.get(person.id);
      if (!a) continue;
      const age = t - a.at;
      if (age < 0.3) continue;
      const spread = 0.5 + 0.5 * Math.sin((age - 0.3) * 7);
      c.save();
      angelShape(c, a.x - a.d * a.h * 0.5, a.y, a.d, a.h, spread);
      c.fillStyle = "rgba(125, 134, 196, .28)";
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = "rgba(90, 100, 170, .35)";
      c.stroke();
      c.restore();
    }
  }
  // Devant celui qui est couché : un bourrelet de neige cache le bas de son corps (il est dans la neige).
  function drawAngelLips(c, crowd, t) {
    for (const person of crowd) {
      const a = angels.get(person.id);
      if (!a || t - a.at < 0.25) continue;
      // Le bourrelet monte en se couchant ; dessous, la neige cache la moitié du corps (il est dedans).
      const k = smooth(0.25, 0.5, t - a.at);
      const x1 = a.x - a.d * (a.h + 14);
      const x2 = a.x + a.d * 12;
      const [l, r] = [Math.min(x1, x2), Math.max(x1, x2)];
      const top = a.y + 2 - 8 * k;
      const lip = () => {
        c.moveTo(l, a.y + 3);
        c.bezierCurveTo(l + 6, top, r - 6, top, r, a.y + 3);
      };
      c.save();
      // Sous la lèvre : une neige épaisse qui s'estompe sur les bords (pas de bord net).
      c.beginPath();
      lip();
      c.lineTo(r + 24, a.y + a.h);
      c.lineTo(l - 24, a.y + a.h);
      c.closePath();
      c.clip();
      c.translate((l + r) / 2, a.y + 2);
      c.scale((r - l) / 2 + 10, a.h * 0.5);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "#fbfdff");
      g.addColorStop(0.62, "rgba(246, 248, 255, .97)");
      g.addColorStop(1, "rgba(236, 239, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, TAU);
      c.fill();
      c.restore();
      c.save();
      c.beginPath();
      c.moveTo(l, a.y + 3);
      c.bezierCurveTo(l + 6, top, r - 6, top, r, a.y + 3);
      c.lineWidth = 1.4;
      c.strokeStyle = "rgba(60, 70, 130, .55)";
      c.stroke();
      c.restore();
    }
  }

  // ---------- Le chocolat du perchman ----------

  // ↓ à la fenêtre de la cabane : le perchman tend un chocolat chaud de son thermos (il désaltère et cale un peu).
  // Un par personne toutes les deux minutes et demie ; la tasse fume dans la main, on en boit deux gorgées.
  const cups = new Map();            // id → heure du chocolat
  const CUP_EVERY = 150;
  function drawCups(c, crowd, t) {
    for (const person of crowd) {
      const at = cups.get(person.id);
      if (at === undefined) continue;
      const age = t - at;
      if (age > 6.5) continue;
      if (age < 0.3) continue;
      const d = person.body.d || 1;
      const x0 = feetX(person);
      const y0 = feetY(person);
      const h = topOf(person);
      const sip = (age > 1.6 && age < 2.5) || (age > 3.9 && age < 4.8);
      if (person.isMe || true) {
        const sipping = Math.floor(age * 10);
        if (sip && (sipping === 16 || sipping === 39) && !cupHeard.has(`${person.id}${sipping}${Math.floor(at)}`)) {
          cupHeard.add(`${person.id}${sipping}${Math.floor(at)}`);
          sfx("slurp", x0, y0, person.isMe ? 0.4 : 0.15);
        }
      }
      const x = x0 + d * (sip ? 9 : 15);
      const y = y0 - h * (sip ? 0.74 : 0.42);
      c.save();
      c.translate(x, y);
      // La tasse : crème, une bande rouge, l'anse.
      c.beginPath();
      c.arc(d * 6.5, -4.5, 3.2, -Math.PI / 2, Math.PI / 2, d < 0);
      c.lineWidth = 3.4;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 1.6;
      c.strokeStyle = "#f4ecd8";
      c.stroke();
      c.beginPath();
      c.roundRect(-5.5, -10, 11, 11, [1, 1, 3, 3]);
      c.fillStyle = "#f4ecd8";
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "#e5363a";
      c.fillRect(-6, -6, 12, 3);
      c.restore();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = "#6b3a22";
      c.beginPath();
      c.ellipse(0, -9.4, 4.4, 1.3, 0, 0, TAU);
      c.fill();
      // La vapeur.
      if (!sip) {
        c.lineCap = "round";
        c.lineWidth = 1.5;
        for (let i = 0; i < 2; i += 1) {
          const k = mod(t * 0.8 + i * 0.5, 1);
          c.globalAlpha = 0.7 * Math.sin(Math.PI * k);
          c.strokeStyle = "#ffffff";
          c.beginPath();
          for (let j = 0; j <= 6; j += 1) {
            const yy = -12 - j * 2.4 - k * 6;
            const xx = (i ? 2 : -2) + Math.sin(j * 0.9 + t * 3 + i) * 1.8;
            if (j) c.lineTo(xx, yy);
            else c.moveTo(xx, yy);
          }
          c.stroke();
        }
        c.globalAlpha = 1;
      }
      c.restore();
    }
  }
  const cupHeard = new Set();

  // ---------- Gaspard, le débutant du tire-fesse ----------

  // Il s'accroche, monte un bout, lâche (toujours), glisse sur les fesses jusqu'en bas, se relève, et recommence.
  // Sur l'horloge commune ; il laisse passer son tour si un skieur a déjà sa perche.
  const NEWBIE = { ...npc("gaspard", "Gaspard", { c: 5, e: 0, h: 6, p: persoOf(7) }), skis: SKI_COLORS[2] };
  const NB_PERIOD = Math.ceil(26 / INTERVAL) * INTERVAL;
  const NB_WAIT = 905;
  const NEWBIE_LINES = window.WorldMaps.noel(["Je l'avais !", "Elle m'a lâché !", "Encore raté.", "La perche me déteste.", "C'est la perche, pas moi.", "Ça glisse, en fait."], ["Je l'avais ! Joyeux Noël, la perche.", "Elle m'a lâché ! Le jour de Noël !", "Encore raté. Je demande une perche au Père Noël.", "La perche me déteste. Même en décembre.", "C'est la perche, pas moi. C'est le froid.", "Ça glisse, en fait. C'est Noël."]);
  function newbieAt(t) {
    if (asleep(NEWBIE.person.id, t)) return null;
    const n = Math.floor(t / NB_PERIOD);
    const hookAt = n * NB_PERIOD;
    const k = t - hookAt;
    const perch = mod(-Math.round(hookAt / INTERVAL), COUNT);
    const busy = SKIERS.some((s) => {
      const a = skierAt(s, hookAt + 0.05);
      return a && a.phase === "ride" && a.perch === perch;
    });
    const wait = { phase: "wait", x: NB_WAIT, y: QUAI.y1, d: -1, n };
    if (busy || frac(n * 0.43) < 0.2) return wait;
    const fallS = 110 + frac(n * 0.77) * 260;
    const ride = fallS / SPEED;
    if (k < ride) {
      const at = trackAt(k * SPEED);
      return { phase: "ride", x: at.x, y: at.y, d: -1, perch, n };
    }
    let j = k - ride;
    const at = trackAt(fallS);
    if (j < 0.7) return { phase: "fall", x: at.x, y: at.y, d: -1, u: j / 0.7, n };
    j -= 0.7;
    const slide = fallS / 120;
    if (j < slide) {
      const p = trackAt(fallS - j * 120);
      return { phase: "slide", x: p.x, y: p.y, d: -1, n };
    }
    j -= slide;
    if (j < 1.3) return { phase: "getup", x: TRACK[0][0], y: TRACK[0][1], d: -1, u: j / 1.3, n };
    j -= 1.3;
    if (j < 0.8) return { phase: "walk", x: TRACK[0][0] + (NB_WAIT - TRACK[0][0]) * (j / 0.8), y: QUAI.y1, d: 1, n };
    return wait;
  }
  let newbieWas = null;
  function newbieDraw(t, dt, now, cold) {
    const at = newbieAt(t);
    NEWBIE.at = at;
    if (!at) return null;
    const n = NEWBIE;
    const id = n.person.id;
    if (newbieWas && newbieWas !== at.phase) {
      if (at.phase === "fall") {
        say("gaspard", at.x, at.y - 96, NEWBIE_LINES[at.n % NEWBIE_LINES.length], t, { dur: 2.2 });
        sfx("gasp", at.x, at.y, 0.3);
      }
      if (at.phase === "getup" && frac(at.n * 0.61) < 0.4) say("gaspard", at.x, at.y - 96, "Encore une fois.", t + 0.4, { dur: 2 });
    }
    newbieWas = at.phase;
    n.person.body.sit = false;
    let lean = 0;
    let skiAngle = 0;
    if (at.phase === "ride") {
      pose(n, { vx: 0, d: -1, dt, lean: 0.16 });
      skiAngle = TOW_ANGLE;
    } else if (at.phase === "fall") {
      lean = smooth(0, 1, at.u) * 1.25;
      pose(n, { vx: 0, d: -1, dt, lean });
      skiAngle = TOW_ANGLE;
    } else if (at.phase === "slide") {
      pose(n, { vx: 0, d: -1, dt, lean: TOW_ANGLE * 0.6 });
      n.person.body.sit = true;
      skiAngle = TOW_ANGLE;
      if (Math.random() < dt * 20) spray(at.x - 10, at.y, 1, 0.5, 2);
    } else if (at.phase === "getup") {
      pose(n, { vx: 0, d: -1, dt, lean: 0 });
      n.person.body.sit = at.u < 0.5;
    } else pose(n, { vx: at.phase === "walk" ? 50 : 0, d: at.d, dt });
    const x = at.x;
    const y = at.y;
    return { x, y, s: 1, draw: () => {
      drawSkisOn(ctxRef, x + (at.phase === "slide" ? -6 : 0), y, skiAngle, -1, n.skis);
      drawPerson(ctxRef, n, x, y, 1, now);
      if (at.phase === "ride") drawDisc(ctxRef, x, y - 22);
      breathe(id, x - 2, y - 32, -1, t, cold);
    } };
  }

  // Les bêtes et la dameuse, triées avec le reste du décor par la hauteur de leurs pieds.
  function animals(c, t, crowd, groom) {
    const list = [
      { y: MARMOT_AT.y, draw: () => drawMarmot(c, t) },
      { y: ROAD_Y - 6, draw: () => drawDog(c, t) },
    ];
    const chamois = chamoisAt(t, crowd);
    if (chamois) list.push({ y: chamois.y, draw: () => drawChamois(c, chamois) });
    const fox = foxAt(t, crowd);
    if (fox) list.push({ y: fox.y, draw: () => drawFox(c, fox, t) });
    if (groom.active) list.push({ y: groom.y - 1, draw: () => drawGroomer(c, groom, t) });
    return list;
  }

  // ---------- Ce qu'on fait avec ↓ ----------

  const SPOTS = [
    { id: "lac", x1: 26, x2: 118, on: [ROAD] },
    { id: "sapin", x1: 0, x2: 40, on: [ROAD], y: 470 },
    { id: "sapin", x1: 228, x2: 292, on: [ROAD], y: 480 },
    { id: "sapin", x1: 298, x2: 346, on: [ROAD], y: 510 },
    { id: "depart", x1: 846, x2: 906, on: [QUAI] },
    { id: "skis", x1: 940, x2: 1018, on: [ROAD] },
    { id: "secours", x1: 1128, x2: 1182, on: [ROAD] },
    { id: "luge", x1: 1018, x2: 1080, on: [ROAD] },
    { id: "luge", x1: 1182, x2: 1228, on: [ROAD] },
    { id: "reverbere", x1: 1230, x2: 1266, on: [ROAD] },
    { id: "sommet", x1: 14, x2: 60, on: PLATEAU },
    { id: "perchman", x1: 66, x2: 146, on: PLATEAU },
    { id: "marmotte", x1: 440, x2: 500, on: [ROAD] },
    { id: "chien", x1: 1080, x2: 1128, on: [ROAD] },
    { id: "ange", x1: 118, x2: 228, on: [ROAD], foot: true },
    { id: "ange", x1: 346, x2: 440, on: [ROAD], foot: true },
    { id: "ange", x1: 500, x2: 840, on: [ROAD], foot: true },
    { id: "bosse", x1: 285, x2: 336, on: LANE },
    { id: "bosse", x1: 434, x2: 505, on: LANE },
    ...FLAGS.map((f) => ({ id: "fanion", x1: f.x1 - 8, x2: f.x2 + 8, on: LANE, flag: f })),
  ];
  // La dameuse, quand elle passe sur la route : ↓ à côté d'elle, on grimpe sur son toit.
  const DAMEUSE = { id: "dameuse" };
  function groomSpot(body) {
    const v = groomMemo.v;
    if (!v?.active || body.ground !== ROAD || (v.phase !== "A" && v.phase !== "G") || v.x > W - 90) return null;
    return Math.abs(body.x - v.x) < 70 ? DAMEUSE : null;
  }
  const spotFor = (body) => (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60 || body.time - (body.crash ?? -9) < CRASH_T ? null
    : groomSpot(body) || SPOTS.find((s) => s.on.includes(body.ground) && body.x >= s.x1 && body.x < s.x2 && !(s.foot && body.gear)) || null);

  const LINES = window.WorldMaps.noel({
    sommet: ["Le sentier de crête. Tout droit, à gauche.", "Plus haut, il n'y a que le vent.", "Ça grimpe encore ? Évidemment."],
    sommetSoon: ["Le sentier est sous la neige. Plus tard.", "Le Sommet se fait attendre.", "Pas encore. Même la neige hésite."],
    lacOpen: ["Le lac est gelé. Enfin.", "Par là. Ça glisse.", "Le pêcheur t'attend. Il ne le dira pas.", "Au bout du lac, un panneau. Ne discute pas avec lui."],
    lac: ["Le lac gèle. Reviens plus tard.", "On attend qu'il soit assez dur pour toi.", "Pas encore de glace. Juste de l'eau très froide.", "Le panneau ment rarement."],
    sapin: ["Brr ! La neige du sapin.", "Elle était perchée. Elle est dans ton cou.", "Le sapin s'est secoué. Pas toi."],
    skis: ["Des skis. Ils sont à toi. Pour l'instant.", "Fartés au beurre. Ça glisse.", "Pas de bâtons. Tu tiendras.", "Les pointes devant. Toujours."],
    skisBack: ["Rendus. Ils ont l'air soulagés.", "Retour au râtelier.", "Déjà ? La pente te fait peur ?"],
    luge: ["Une luge. Le frein, c'est tes pieds.", "La luge du secours. Rends-la entière.", "Assis, et que ça glisse."],
    lugeBack: ["Luge rendue. Personne n'a rien vu.", "Elle reprend sa place contre le mur."],
    secours: ["« Rien de cassé ? Alors file. »", "« Le chocolat, c'est pour les blessés. »", "« Tombe d'abord. On verra après. »", "« J'ai vu ta dernière chute. Joli. »"],
    reverbere: ["Il grésille.", "Lampe chaude, mains froides.", "Il éclaire la piste. Un peu."],
    perchman: ["« Une fesse par perche. »", "« Tu lâches en haut. Pas avant. »", "« J'ai vu des gens monter à l'envers. »", "« Le câble tourne. Moi aussi, un peu. »", "« Pas de luge sur la perche. Enfin… si. »"],
    perchmanNuit: ["« Mmh… une fesse… par perche… »", "« Zzz… Je ne dors pas. »", "« Le câble tourne tout seul, la nuit. »"],
    bosse: ["Ici, on décolle. Ou on tombe.", "La bosse. Elle a déjà vu des gens pleurer.", "Plus vite, plus haut. Plus mal."],
    fanion: ["Porte ratée.", "Tu as touché le fanion. Pénalité morale.", "Il flotte. Toi, tu traînes.", "Le slalom, c'est autour. Pas dedans."],
    hook: ["Accroché.", "La perche t'a choisi.", "Ne lâche pas.", "Ça tire !"],
    wait: ["Attends la perche.", "La prochaine est pour toi."],
    letgo: ["Lâché !", "Oups.", "Je descends ici."],
    top: ["Arrivé. Il ne reste qu'à descendre.", "Le plus dur commence.", "En haut. Les jambes, elles, sont en bas."],
    crash: ["Aïe.", "Je voulais m'allonger.", "La neige était plus dure que prévu.", "Personne n'a rien vu.", "Mes skis sont partis sans moi.", "Ça compte comme un saut ?"],
    crashLuge: ["La luge a gagné.", "Tête la première. Comme prévu.", "Aïe. Mais vite."],
    perchmanChoco: ["« Tiens. Chocolat chaud. Pas sur la perche. »", "« Du thermos. Il est encore chaud. »", "« Bois. Tu es tout bleu. »", "« Beaucoup de sucre. Ne dis rien. »"],
    perchmanVide: ["« Le thermos est vide. Reviens plus tard. »", "« Déjà bu. Patience. »", "« Il refroidit, le thermos. Moi aussi. »"],
    trick: ["« Pas mal. »", "« Il y a des gens qui montent juste pour ça. »", "« Je n'ai rien vu. Refais. »"],
    trickBig: ["« Double ! Moi, je reste dans ma cabane. »", "« Ça, ce n'est pas une fesse par perche. »", "« Joli. Inutile, mais joli. »"],
    buried: ["Je ne sens plus mes pieds.", "Le toit m'a visé.", "Ça tombait d'où ?", "Je suis un bonhomme de neige, maintenant."],
    marmotte: ["Elle siffle. Elle t'a dénoncé.", "Plouf, dans son trou.", "Elle était là la première."],
    marmotteTrou: ["Un œil. Puis plus rien.", "Le trou ne répond pas.", "Quelqu'un respire, là-dedans."],
    marmotteNuit: ["Elle dort. Tout l'hiver, presque.", "Chut. Elle hiberne."],
    chien: ["Il remue la queue. Il te pardonne tout.", "Il sent la neige et le chocolat.", "Un secouriste à quatre pattes.", "Il a vu ta dernière chute. Il ne dira rien."],
    chienDort: ["Il dort. Une oreille bouge quand même.", "Il ronfle un peu. Comme le perchman."],
    ange: ["Un ange. Avec de la neige dans le cou.", "Les bras, les jambes. Voilà.", "Ça, c'est de l'art.", "Le ciel est beau, d'en bas."],
    dameuse: ["En voiture.", "Personne n'a rien vu.", "Le toit est chaud. Le moteur, sûrement."],
    terminus: ["Terminus.", "Fin du trajet. Merci, la dameuse.", "Elle repart sans moi."],
  }, {
    secours: ["« Rien de cassé ? Alors file. Joyeux Noël. »", "« Le chocolat de Noël, c'est pour les blessés. »", "« Tombe d'abord. On verra le cadeau après. »", "« J'ai vu ta dernière chute. Joli. On aurait dit un renne. »"],
    perchman: ["« Une fesse par perche. Même le Père Noël. »", "« Tu lâches en haut. Pas avant. C'est Noël, pas Pâques. »", "« J'ai vu un renne monter à l'envers. »", "« Le câble tourne. Ma guirlande aussi. »", "« Pas de traîneau sur la perche. Enfin… si. »"],
    perchmanNuit: ["« Mmh… une fesse… par renne… »", "« Zzz… Je ne dors pas. J'attends le Père Noël. »", "« Le câble tourne tout seul, la nuit de Noël. »"],
    perchmanChoco: ["« Tiens. Chocolat de Noël. Pas sur la perche. »", "« Du thermos. Avec de la cannelle. C'est Noël. »", "« Bois. Tu es tout bleu. Comme une boule du sapin. »", "« Beaucoup de sucre. C'est mon cadeau. »"],
    perchmanVide: ["« Le thermos est vide. Le Père Noël a tout bu. »", "« Déjà bu. Patience. C'est Noël. »", "« Il refroidit, le thermos. Moi aussi. Joyeux Noël. »"],
    trick: ["« Pas mal. Un vrai lutin. »", "« Il y a des rennes qui montent juste pour ça. »", "« Je n'ai rien vu. Refais. C'est Noël. »"],
    trickBig: ["« Double ! Le traîneau ne fait pas mieux. »", "« Ça, ce n'est pas une fesse par perche. C'est un cadeau. »", "« Joli. Inutile, mais joli. Comme une guirlande. »"],
  });
  const used = new Map();
  function lineFor(kind, person) {
    const key = `${kind}|${person.id}`;
    const n = used.get(key) ?? hash(person.id);
    used.set(key, n + 1);
    const list = LINES[kind];
    return list[n % list.length];
  }
  const fx = { tree: [], lamp: -99, door: -99, luge: -99, bump: null };

  // Ce que porte chacun : mon choix est posé sur mon corps (body.gear), celui des autres arrive avec leurs drapeaux.
  function setGear(person, gear, t) {
    const b = person.body;
    const was = b.gear || null;
    b.gear = was === gear ? null : gear;
    const key = `spot-${person.id}`;
    if (gear === "ski") {
      RACK.hit = t;
      sfx("clac", b.x, b.y, 0.6);
      say(key, b.x, above(person), lineFor(b.gear ? "skis" : "skisBack", person), t, { dur: 2.4 });
    } else {
      fx.luge = t;
      LUGES.hit = t;
      sfx("thunk", b.x, b.y, 0.5);
      say(key, b.x, above(person), lineFor(b.gear ? "luge" : "lugeBack", person), t, { dur: 2.4 });
    }
  }

  function useSpot(person, spot, t) {
    const b = person.body;
    const key = `spot-${person.id}`;
    const y = above(person);
    switch (spot.id) {
      case "depart":
        pending.set(person, t);
        say(key, b.x, y, lineFor("wait", person), t, { dur: 1.4 });
        return;
      case "skis":
        if (person.isMe) setGear(person, "ski", t);
        return;
      case "luge":
        if (person.isMe) setGear(person, "luge", t);
        return;
      case "secours":
        fx.door = t;
        sfx("toctoc", 1155, 580, 0.6);
        say("secouriste", 1155, 500, lineFor("secours", person), t + 0.5, { dur: 2.8 });
        return;
      case "reverbere":
        fx.lamp = t;
        sfx("buzzer", 1245, 478, 0.08);
        say(key, b.x, y, lineFor("reverbere", person), t, { dur: 2 });
        return;
      case "perchman": {
        sfx("toctoc", 108, 190, 0.5);
        if (asleep("perchman", t)) {
          say("perchman", 108, 120, lineFor("perchmanNuit", person), t + 0.4, { dur: 2.8 });
          return;
        }
        // Un chocolat chaud par personne toutes les deux minutes et demie ; sinon, ses phrases de toujours.
        const last = cups.get(person.id);
        if (last === undefined || t - last > CUP_EVERY) {
          cups.set(person.id, t + 1);
          say("perchman", 108, 120, lineFor("perchmanChoco", person), t + 0.4, { dur: 2.8 });
          if (person.isMe) {
            Maps.nourish?.({ t: 18, f: 8 });
            // Son gobelet en main (vu de tout le monde), si l'on ne tient rien.
            Maps.hold?.("chocolat-chaud");
          }
          return;
        }
        say("perchman", 108, 120, lineFor(t - last < 20 ? "perchmanVide" : "perchman", person), t + 0.4, { dur: 2.8 });
        return;
      }
      case "marmotte": {
        const m = marmotAt(t);
        if (m.up > 0.4) {
          mstate.flee = t;
          say(key, b.x, y, lineFor("marmotte", person), t + 0.3, { dur: 2.2 });
        } else if (daylight() > 0.35) {
          mstate.peek = t;
          say(key, b.x, y, lineFor("marmotteTrou", person), t + 0.6, { dur: 2.2 });
        } else say(key, b.x, y, lineFor("marmotteNuit", person), t, { dur: 2.2 });
        return;
      }
      case "chien":
        if (dogS.mode !== "lie") return;
        if (asleep("chien", t) && t - dogS.pet > 4) {
          dogS.pet = t - 2.4;
          say(key, b.x, y, lineFor("chienDort", person), t, { dur: 2.4 });
          return;
        }
        dogS.pet = t;
        sfx("wouf", dogS.x, ROAD_Y, 0.4);
        say(key, b.x, y, lineFor("chien", person), t + 0.5, { dur: 2.4 });
        return;
      case "ange":
        angels.set(person.id, { at: t, x: b.x, y: b.y, d: b.d || 1, h: topOf(person) });
        sfx("crunch", b.x, b.y, person.isMe ? 0.5 : 0.2);
        say(key, b.x, y - 20, lineFor("ange", person), t + 1.4, { dur: 2.2 });
        return;
      case "dameuse": {
        const [rx, ry] = GROOMER_ROOF.move(t);
        person.offsetX = (person.offsetX || 0) + b.x - rx;
        person.offsetY = (person.offsetY || 0) + b.y - ry;
        Object.assign(b, { x: rx, y: ry + GROOMER_ROOF.y1, vx: 0, vy: 0, ground: GROOMER_ROOF, sit: true });
        sfx("clac", rx, ry, 0.5);
        say(key, rx, ry - topOf(person) - 34, lineFor("dameuse", person), t, { dur: 2 });
        return;
      }
      case "sommet":
        SUMMIT.hit = t;
        sfx("clac", SUMMIT.x, SUMMIT.base - 50, 0.3);
        say(key, b.x, y, lineFor(Maps[TOP_TO] ? "sommet" : "sommetSoon", person), t, { dur: 2.6 });
        return;
      case "lac":
        LAKE.hit = t;
        sfx("clac", LAKE.x, LAKE.base - 60, 0.3);
        say(key, b.x, y, lineFor(Maps[LEFT_TO] ? "lacOpen" : "lac", person), t, { dur: 2.6 });
        return;
      case "sapin":
        fx.tree.push({ x: b.x, y: spot.y, at: t, floor: b.y });
        sfx("brr", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("sapin", person), t + 0.4, { dur: 2.2 });
        return;
      case "bosse":
        if (Maps.desktop) fx.bump = { at: t, x: b.x };
        say(key, b.x, y, lineFor("bosse", person), t, { dur: 2.4 });
        return;
      case "fanion":
        spot.flag.hit = t;
        sfx("flap", b.x, b.y, 0.4);
        say(key, b.x, y, lineFor("fanion", person), t + 0.2, { dur: 2 });
        return;
      default:
    }
  }

  // ---------- Ce que font les persos ----------

  const seen = new WeakMap();
  const pending = new Map();          // person → heure de la demande de perche, sur le quai
  const hooked = new Map();           // person → heure où sa perche l'a pris
  const crashes = new Map();          // id → heure de la dernière chute vue
  let rescuerSpoke = -99;
  function uses(t, crowd) {
    for (const person of crowd) {
      const b = person.body;
      const now = { down: Boolean(b.k & KEY.down), up: Boolean(b.k & (KEY.up | KEY.jump)), landed: b.landed, lip: b.lip };
      const was = seen.get(person);
      seen.set(person, now);
      // Sur la perche : elle lâche tout le monde en haut ; ↓ en route, on lâche.
      if (onPerch(b)) {
        pending.delete(person);
        const s = perchS(b.ground.perch, t);
        const pressed = was && now.down && !was.down;
        // Plus long qu'une montée (onglet resté en arrière-plan) : la perche a fait un tour, on est arrivé quand même.
        const late = t - (hooked.get(person) ?? t) > UP / SPEED + 1;
        if (s >= UP || pressed || late) {
          const top = s >= UP || late;
          if (late) Object.assign(b, { x: TRACK[TRACK.length - 1][0], y: TRACK[TRACK.length - 1][1] });
          hooked.delete(person);
          Object.assign(b, { ground: null, vy: top ? -140 : -60, vx: top ? -70 : 0, air: 1, y: b.y - 1 });
          if (top) b.d = -1;
          sfx(top ? "pop" : "whoosh", b.x, b.y, 0.4);
          say(`spot-${person.id}`, b.x, above(person), lineFor(top ? "top" : "letgo", person), t, { dur: 2 });
        }
        continue;
      }
      // Sur le quai, en attente : on s'accroche à la perche qui arrive au départ.
      if (pending.has(person)) {
        if (b.ground !== QUAI || Math.abs(b.x - TRACK[0][0]) > 50 || t - pending.get(person) > INTERVAL + 1) pending.delete(person);
        else {
          const i = PERCHES.findIndex((_, j) => perchS(j, t) < 8);
          if (i >= 0) {
            const p = trackAt(perchS(i, t));
            person.offsetX = (person.offsetX || 0) + b.x - p.x;
            Object.assign(b, { x: p.x, y: p.y - SINK, vx: 0, vy: 0, ground: PERCHES[i], sit: false, d: -1 });
            pending.delete(person);
            hooked.set(person, t);
            sfx("clac", p.x, p.y, 0.6);
            sfx("perche", p.x, p.y, 0.8);
            say(`spot-${person.id}`, p.x, above(person), lineFor("hook", person), t, { dur: 1.6 });
          }
        }
      }
      // Une chute (physics.js) : la neige gicle, les étoiles tournent, et la secouriste a vu.
      if (b.crash !== undefined && crashes.get(person.id) !== b.crash) {
        crashes.set(person.id, b.crash);
        spray(b.x, b.y, Math.sign(b.vx) || 1, 1.4, 26);
        for (let i = 0; i < 5; i += 1) puff(b.x, b.y - topOf(person) - 6, { kind: "star", vx: 0, vy: 0, life: CRASH_T, r: 2.2, fall: 0 });
        sfx("splat", b.x, b.y, 0.5);
        say(`spot-${person.id}`, b.x, above(person), lineFor(b.gear === "luge" ? "crashLuge" : "crash", person), t + 0.3, { dur: 2.4 });
        if (t - rescuerSpoke > 20) {
          rescuerSpoke = t;
          say("secouriste", 1155, 500, "« Rien de cassé ? »", t + 1.4, { dur: 2.4 });
        }
        dogGo(person, t);
      }
      trickInput(person, now, was, t);
      // Une porte de slalom qu'on frôle en glissant : le fanion tremble et claque.
      if (b.ground && Math.abs(b.vx) > 120) {
        for (const f of FLAGS) {
          if (b.x >= f.x1 - 6 && b.x <= f.x2 + 6 && Math.abs(b.y - f.base) < 40 && t - f.hit > 1.2) {
            f.hit = t;
            sfx("flap", b.x, b.y, person.isMe ? 0.4 : 0.15);
          }
        }
      }
      if (!was) continue;
      // Décollage d'une bosse, atterrissage en glisse.
      if (now.lip !== was.lip) sfx("whoosh", b.x, b.y, 0.25);
      if (now.lip !== was.lip && b.gear) window.KafRecits?.cue("piste", "envol", person);
      if (now.landed !== was.landed && b.gear && b.ground?.glide && Math.abs(b.landSpeed || 0) > 300 && t - (b.crash ?? -9) > 0.2) {
        spray(b.x, b.y, Math.sign(b.vx) || 1, Math.min(1.2, Math.abs(b.landSpeed) / 900), 14);
        sfx("land", b.x, b.y, 0.6);
      }
      const pressed = now.down && !was.down;
      if (!pressed) continue;
      const spot = spotFor(b);
      if (spot) useSpot(person, spot, t);
    }
  }

  // Tant que le Sommet n'existe pas, le plateau s'arrête à son panneau : à gauche, on ne part que par la route du bas.
  function keepOnPlateau(crowd) {
    if (Maps[TOP_TO]) return;
    for (const person of crowd) {
      const b = person.body;
      if (b.y < 300 && b.x < 40) {
        b.x = 40;
        if (b.vx < 0) b.vx = 0;
      }
    }
  }

  // ---------- Ce qui bouge dans le décor (réactions aux ↓) ----------

  function reactions(c, t) {
    for (let i = fx.tree.length - 1; i >= 0; i -= 1) {
      const f = fx.tree[i];
      const age = t - f.at;
      if (age > 1.5) {
        fx.tree.splice(i, 1);
        continue;
      }
      if (!f.burst && age > 0.05) {
        f.burst = true;
        for (let k = 0; k < 18; k += 1) puff(f.x, f.floor - 50, { kind: "snow", vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 140, fall: 800, life: 0.9, r: 1.2 + Math.random() * 1.6, floor: f.floor });
      }
    }
    // La porte du poste de secours s'entrouvre.
    const door = t - fx.door;
    if (door >= 0 && door < 2.4) {
      const open = Math.sin(Math.min(1, door / 0.3, (2.4 - door) / 0.3) * Math.PI / 2);
      c.fillStyle = `rgba(30, 14, 20, ${0.75 * open})`;
      c.fillRect(1137, 530, 6 * open, 96);
    }
  }

  // ---------- Le décor ----------

  function paintSky() {}
  function paintBack(ctx) {
    const image = img().decor;
    if (!image) {
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(0, 240, W, H - 240);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
  }

  // Ce qui passe devant ceux qui sont plus loin : les fanions et les panneaux (leur pied plus bas que leurs pieds).
  const FRONT = [
    ...FLAGS.map((f) => ({ base: f.base, box: [f.x1 - 14, f.top - 8, f.x2 + 14, f.base + 2], draw: (c, t) => drawFlag(c, f, t) })),
    { base: DEPART_SIGN.base + 14, box: [DEPART_SIGN.x - 42, DEPART_SIGN.base - 92, DEPART_SIGN.x + 42, DEPART_SIGN.base + 12], draw: drawDepartSign },
    { base: LAKE.base + 6, box: [LAKE.x - 62, LAKE.base - 104, LAKE.x + 50, LAKE.base + 2], draw: drawLakeSign },
    { base: SUMMIT.base + 4, box: [SUMMIT.x - 30, SUMMIT.base - 70, SUMMIT.x + 38, SUMMIT.base + 2], draw: drawSummitSign },
  ];
  // Le rectangle d'un perso (pour repasser ce qui est devant lui), ses pieds, et qui il est.
  function figures(crowd, npcs) {
    const list = crowd.map((p) => {
      const x = feetX(p);
      const y = feetY(p);
      const top = topOf(p) + 30;
      return { feet: y, rect: [x - 42, y - top, 84, top + 14] };
    });
    for (const n of npcs) list.push({ feet: n.y, rect: [n.x - 40 * n.s, n.y - 92 * n.s, 80 * n.s, 104 * n.s] });
    return list;
  }
  function overFigures(ctx, t, list, only) {
    for (const item of FRONT) {
      if (only && !only(item)) continue;
      const [bx1, by1, bx2, by2] = item.box;
      const rects = list.filter((f) => f.feet < item.base - 1 && f.rect[0] < bx2 && f.rect[0] + f.rect[2] > bx1 && f.rect[1] < by2 && f.rect[1] + f.rect[3] > by1).map((f) => f.rect);
      if (!rects.length) continue;
      ctx.save();
      ctx.beginPath();
      for (const [x, y, w, h] of rects) ctx.rect(x, y, w, h);
      ctx.clip();
      item.draw(ctx, t);
      ctx.restore();
    }
  }

  let lastT = null;
  let lastCrowd = [];
  let npcFigures = [];
  function animate(ctx, t, crowd) {
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    lastCrowd = crowd;
    const now = performance.now();
    const cold = A.night();

    const fauna = Boolean(F());

    weather = weatherAt(t);
    stepSnow(t, dt);
    keepOnPlateau(crowd);
    uses(t, crowd);
    roofs(crowd, t, dt);
    shakeTrees(crowd, t);
    spindrift(dt);
    stepTricks(dt);
    stepAngels(crowd, t);
    stepDog(t, dt, crowd);
    scareMarmot(crowd, t);
    const me = crowd.find((p) => p.isMe);
    if (me) chrono(me, t);
    const groom = stepGroomer(t, dt, crowd);
    // Le chien aboie quand la dameuse passe devant son poste.
    if (groom.active && (groom.phase === "A" || groom.phase === "G") && Math.abs(groom.x - dogS.x) < 170 && t - dogS.barkedAt > 30 && dogS.mode === "lie") {
      dogS.barkedAt = t;
      dogS.barks = [t + 0.2, t + 0.7];
      dogS.pet = Math.max(dogS.pet, t - 1);
    }
    stepParts(dt);
    weatherVeil(ctx);
    sparkles(ctx, t);
    snowfall(ctx, t, false);
    trails(crowd, t, dt);
    drawMarks(ctx, t);
    drawAngels(ctx, crowd, t);
    reactions(ctx, t);
    drawPerchman(ctx, t);
    drawStove(ctx, t, dt);
    drawFloods(ctx);
    fogBands(ctx, t);
    drawParts(ctx, ["smoke"]);
    if (fauna) crows(ctx, t, crowd);
    drawSlabs(ctx, t, crowd);

    // Les skieurs du lieu (calculés avant les perches : celui qui monte en occupe une).
    const npcs = [];
    for (const s of SKIERS) {
      const at = skierAt(s, t);
      s.at = at;
      npcs.push(skierDraw(s, at, t, dt, now, cold));
    }
    for (const n of lessonDraw(t, dt, now, cold)) npcs.push(n);
    npcs.push(newbieDraw(t, dt, now, cold));
    for (const n of torchDraw(t, dt, now, cold)) npcs.push(n);
    npcFigures = npcs.filter(Boolean).map((n) => ({ x: n.x, y: n.y, s: n.s || 1 }));

    // Le câble et les perches (derrière tout ce qui est sur la piste).
    const riders = new Set();
    for (const person of crowd) if (onPerch(person.body)) riders.add(person.body.ground.perch);
    for (const s of SKIERS) if (s.at?.phase === "ride") riders.add(s.at.perch);
    if (NEWBIE.at?.phase === "ride") riders.add(NEWBIE.at.perch);
    drawCable(ctx, t);
    drawPerches(ctx, t, dt, riders);

    // Le quai, l'échelle, puis le décor du premier plan et les PNJ, du fond vers l'avant.
    drawQuai(ctx);
    drawLadder(ctx);
    const layers = [
      ...FRONT.map((f) => ({ y: f.base, draw: () => f.draw(ctx, t) })),
      ...npcs.filter(Boolean).map((n) => ({ y: n.y, draw: n.draw })),
      { y: RACK.base, draw: () => drawRack(ctx, t, Math.min(5, crowd.filter((p) => p.body.gear === "ski").length)) },
      { y: LUGES.base, draw: () => drawLugeStand(ctx, t, Math.min(3, crowd.filter((p) => p.body.gear === "luge").length)) },
      { y: laneY(START_X), draw: () => drawStartGate(ctx, t, crowd) },
      ...(fauna ? animals(ctx, t, crowd, groom) : []),
    ].sort((a, b) => a.y - b.y);
    for (const layer of layers) layer.draw();

    // Ce que portent les joueurs : skis aux pieds ou sur l'épaule, luge sous eux ou derrière eux.
    for (const person of crowd) {
      const b = person.body;
      tumble(person, t, dt);
      // Le penché : roulé-boulé, couché dans la neige (l'ange), ou la pente et les figures (autour du ventre).
      const angel = angelLean(person, t);
      const spin = trickAngle(person);
      if (rolls.get(person.id)?.on) person.windLean = rolls.get(person.id).angle;
      else if (angel !== null) {
        person.windLean = angel;
        person.windPivot = 0;
      } else {
        person.windLean = leanOf(person, t) + spin;
        if (spin) person.windPivot = topOf(person) * 0.45;
      }
      if (!b.gear) continue;
      // En plein salto, les skis (ou la luge) tournent avec le perso, autour de son ventre.
      if (spin) {
        const pv = topOf(person) * 0.45;
        ctx.save();
        ctx.translate(feetX(person), feetY(person) - pv);
        ctx.rotate(spin);
        ctx.translate(-feetX(person), -(feetY(person) - pv));
      }
      const x = feetX(person);
      const y = feetY(person);
      const d = b.d || 1;
      const fallen = t - (b.crash ?? -9) < CRASH_T && b.time - (b.crash ?? -9) < CRASH_T;
      const gliding = b.gear && (b.ground ? b.ground.glide : b.airGlide);
      const colors = SKI_COLORS[hash(person.id) % SKI_COLORS.length];
      if (onPerch(b)) {
        // Sur la perche : skis (ou luge) aux pieds, le long de la montée.
        if (b.gear === "ski") drawSkisOn(ctx, x, y, TOW_ANGLE, d, colors);
        else drawLuge(ctx, x, y, TOW_ANGLE, d, true);
      } else if (b.gear === "ski") {
        if (fallen) drawFlyingSkis(ctx, b, colors);
        else if (gliding) drawSkisOn(ctx, x, y, b.ground ? angleUnder(b) : clamp(Math.atan2(b.vy, Math.abs(b.vx) + 1) * d, -0.6, 0.6), d, colors, b.braking ? 1 : 0);
        else drawSkisCarried(ctx, x, y, d, colors);
      } else if (gliding && !fallen) drawLuge(ctx, x, y + 1, b.ground ? angleUnder(b) : 0, d);
      else if (fallen) drawLuge(ctx, x - (Math.sign(b.vx) || 1) * 30, y, 0.4, d);
      else drawLuge(ctx, x, y, 0, d, true);
      if (spin) ctx.restore();
    }
    for (const person of crowd) {
      const b = person.body;
      if (b.swim) continue;
      breathe(person.id, feetX(person) + (b.d || 1) * 2, feetY(person) - topOf(person) * 0.52, b.d || 1, t, cold);
    }
    drawParts(ctx, ["snow", "cloud"]);
  }

  // Le roulé-boulé (physics.js, body.rolling) : à pied sur la piste, on tombe et on roule jusqu'en bas. Le perso
  // tourne autour de son ventre, de la neige lui colle dessus et gicle, et en bas il reste un instant sonné.
  const rolls = new Map();
  const ROLL_LINES = ["Aaaah !", "Pas à pied !", "Je roule !", "Au secours !", "Ma tête !"];
  const DIZZY_LINES = ["Ouf.", "Où est le haut ?", "Je voulais descendre. C'est fait.", "Plus jamais à pied.", "Il neige dans mon cou."];
  function tumble(person, t, dt) {
    const b = person.body;
    let r = rolls.get(person.id);
    const on = Boolean(b.rolling && !b.gear);
    if (!r) {
      r = { on: false, angle: 0, since: 0, dizzy: -99, clumps: 0 };
      rolls.set(person.id, r);
    }
    const key = `spot-${person.id}`;
    if (on && !r.on) {
      r.since = t;
      r.angle = 0;
      r.clumps = 0;
      sfx("gasp", b.x, b.y, person.isMe ? 0.5 : 0.2);
      say(key, b.x, above(person), ROLL_LINES[hash(person.id + Math.floor(t)) % ROLL_LINES.length], t, { dur: 1.6 });
    }
    if (!on && r.on) {
      // L'arrivée : un gros paquet de neige, les étoiles, et on reste sonné un moment.
      r.dizzy = t;
      spray(b.x, b.y, Math.sign(b.vx) || 1, 1.2, 22);
      sfx("splat", b.x, b.y, person.isMe ? 0.6 : 0.25);
      for (let i = 0; i < 5; i += 1) puff(b.x, b.y - topOf(person) - 6, { kind: "star", vx: 0, vy: 0, life: 1.6, r: 2.2, fall: 0 });
      say(key, b.x, above(person), DIZZY_LINES[hash(person.id + Math.floor(t)) % DIZZY_LINES.length], t + 0.3, { dur: 2.2 });
      dogGo(person, t);
    }
    r.on = on;
    person.windPivot = on ? topOf(person) * 0.45 : 0;
    if (!on) return;
    // Un tour tous les ~ 2 × π × 22 px, dans le sens de la descente ; la neige colle (jusqu'à 6 paquets) et gicle.
    r.angle += (b.vx * dt) / 22;
    r.clumps = Math.min(6, (t - r.since) * 2.5);
    if (b.ground && Math.random() < dt * 25) spray(b.x - Math.sign(b.vx) * 8, b.y, -Math.sign(b.vx), clamp(Math.abs(b.vx) / 500, 0.3, 0.9), 2);
    if (b.ground && Math.random() < dt * 4) sfx("land", b.x, b.y, person.isMe ? 0.5 : 0.15);
  }
  // La neige qui colle à celui qui roule : des paquets blancs qui tournent avec lui.
  function drawClumps(ctx, crowd) {
    for (const person of crowd) {
      const r = rolls.get(person.id);
      if (!r?.on || r.clumps < 0.5) continue;
      const cx = feetX(person);
      const cy = feetY(person) - topOf(person) * 0.45;
      const size = topOf(person) * 0.42;
      for (let i = 0; i < Math.floor(r.clumps); i += 1) {
        const a = r.angle + i * 2.4 + (hash(person.id) % 7);
        const d = size * (0.75 + (i % 3) * 0.12);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5 + (i % 3) * 2.2, 0, TAU);
        ctx.fillStyle = "#fbfdff";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(60, 70, 130, .75)";
        ctx.stroke();
      }
    }
  }
  // Sonné : les étoiles tournent encore un peu au-dessus de la tête.
  function drawDizzy(ctx, crowd, t) {
    for (const person of crowd) {
      const r = rolls.get(person.id);
      const age = t - (r?.dizzy ?? -99);
      if (!r || r.on || age < 0 || age > 2.2) continue;
      const cx = feetX(person);
      const cy = feetY(person) - topOf(person) - 8;
      ctx.fillStyle = "#ffe066";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i += 1) {
        const a = t * 5 + (i * TAU) / 3;
        ctx.globalAlpha = 1 - Math.max(0, age - 1.6) / 0.6;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 16, cy + Math.sin(a) * 5, 3, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Les skis qui partent tout seuls pendant une chute.
  function drawFlyingSkis(c, b, colors) {
    const age = b.time - b.crash;
    for (let k = 0; k < 2; k += 1) {
      const dir = k ? 1 : -1;
      const x = b.x + dir * (20 + age * 60);
      const y = b.y - 30 * Math.sin(Math.min(1, age / 0.8) * Math.PI) - 2;
      drawSkisOn(c, x, y, age * 9 * dir, 1, [colors[k], colors[k]], 0, 0.8);
    }
  }
  // Le penché de chacun : avec la pente à skis, en arrière sur la perche, et la culbute d'une chute.
  function leanOf(person, t) {
    const b = person.body;
    if (onPerch(b)) return 0.16 + Math.sin(t * 3 + hash(person.id)) * 0.03;
    const since = b.time - (b.crash ?? -9);
    if (b.gear && since >= 0 && since < CRASH_T) {
      const dir = Math.sign(b.vx) || b.d || 1;
      if (since < 0.45) return dir * (since / 0.45) * TAU * 0.75;
      if (since < CRASH_T - 0.3) return dir * 1.45;
      return dir * 1.45 * ((CRASH_T - since) / 0.3);
    }
    if (!b.gear) return 0;
    const gliding = b.ground ? b.ground.glide : b.airGlide;
    if (!gliding) return 0;
    if (!b.ground) return clamp(Math.atan2(b.vy, Math.abs(b.vx) + 1) * Math.sign(b.vx || 1), -0.5, 0.5) * 0.6;
    const a = angleUnder(b);
    return b.gear === "luge" ? a * 0.8 : a * 0.55 - (b.braking ? Math.sign(b.vx) * 0.12 : 0);
  }

  // Les traces, la neige soulevée en freinant, le chuintement de la glisse.
  const glideState = { speed: 0, braking: false, air: false };
  const braked = new Map();
  const swished = new Map();
  function trails(crowd, t, dt) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.ground || !SNOWY.has(b.ground) || b.sit) continue;
      const x = b.x;
      const y = b.y;
      const gliding = b.gear && b.ground.glide;
      if (gliding && Math.abs(b.vx) > 8) leaveMark(person.id, x, y, b.gear === "luge" ? "luge" : "ski", t);
      else if (b.rolling) leaveMark(person.id, x, y, "luge", t);      // la trace large d'un roulé-boulé
      else if (!gliding && Math.abs(b.vx) > 30) {
        leaveMark(person.id, x, y, "pas", t);
      }
      // Le freinage qui racle (au début de chaque coup de frein), et la glisse des autres, qu'on entend passer.
      const braking = Boolean(gliding && b.braking);
      if (braking && !braked.get(person.id)) sfx("scrape", x, y, person.isMe ? 0.6 : 0.25);
      braked.set(person.id, braking);
      if (!person.isMe && gliding && Math.abs(b.vx) > 200 && t - (swished.get(person.id) ?? -9) > 0.7) {
        swished.set(person.id, t);
        sfx("carve", x, y, 0.2);
      }
      if (gliding && b.braking && Math.random() < dt * 40) spray(x + Math.sign(b.vx) * 14, y, Math.sign(b.vx), clamp(Math.abs(b.vx) / 500, 0.3, 1), 3);
      else if (gliding && Math.abs(b.vx) > 420 && Math.random() < dt * 12) spray(x - Math.sign(b.vx) * 10, y, -Math.sign(b.vx), 0.3, 1);
    }
    const me = crowd.find((p) => p.isMe)?.body;
    const gliding = me && me.gear && (me.ground ? me.ground.glide : me.airGlide);
    glideState.speed = gliding ? Math.abs(me.vx) : 0;
    glideState.braking = Boolean(gliding && me.braking);
    glideState.air = Boolean(gliding && !me.ground);
    glideState.gear = me?.gear || null;
  }

  // Un skieur du lieu, selon sa phase (ce qu'il faut dessiner, à quelle profondeur).
  function skierDraw(s, at, t, dt, now, cold) {
    if (!at) return null;
    const n = s;
    const id = s.person.id;
    n.person.windPivot = 0;
    if (at.phase === "ride") {
      pose(n, { vx: 0, d: -1, dt, lean: 0.16 });
      const y = at.y;
      return { x: at.x, y, s: 1, draw: () => {
        if (s.board) drawBoardOn(ctxRef, at.x, y, TOW_ANGLE, -1, s.skis);
        else drawSkisOn(ctxRef, at.x, y, TOW_ANGLE, -1, s.skis);
        drawPerson(ctxRef, n, at.x, y, 1, now);
        drawDisc(ctxRef, at.x, y - 22);
        breathe(id, at.x - 2, y - 32, -1, t, cold);
      } };
    }
    if (at.phase === "ski") {
      // Le slalom : il ondule en profondeur à chaque virage et ses skis pivotent.
      const wave = Math.sin(at.x * 0.045 + s.offset);
      const depth = wave * 9;
      const y = at.y + depth;
      let lean = at.air ? clamp(at.angle, -0.5, 0.5) * 0.5 : at.angle * 0.55 - (at.brake ? 0.12 : 0);
      if (s.style.spin && at.air && at.vy > -200 && at.x > 600) lean += mod(at.k * 9, TAU);
      // Yanis : un salto arrière à chaque grand saut (fini juste avant de toucher la neige), autour de son ventre.
      const flip = s.board ? flipOf(s, at.k) : 0;
      if (flip) {
        lean = flip;
        n.person.windPivot = 30;
      }
      pose(n, { vx: at.vx, d: at.d, dt, ground: !at.air, lean, vy: at.vy });
      if (!at.air && at.brake && Math.random() < dt * 30) spray(at.x + 12, at.y, 1, 0.6, 2);
      // Ce qu'on l'entend faire : chaque virage, le décollage et la réception.
      if (at.turn && !s.heard?.turn) sfx("carve", at.x, at.y, 0.35);
      if (at.air && !s.heard?.air) sfx("whoosh", at.x, at.y, 0.15);
      if (!at.air && s.heard?.air) sfx("land", at.x, at.y, 0.5);
      s.heard = { turn: at.turn, air: at.air };
      if (!at.air && Math.random() < dt * 20) leaveMark(id, at.x, at.y, "ski", t);
      return { x: at.x, y, s: 1, draw: () => {
        const angle = at.air ? clamp(at.angle, -0.6, 0.6) : at.angle;
        if (s.board) {
          ctxRef.save();
          if (flip) {
            ctxRef.translate(at.x, y - 30);
            ctxRef.rotate(flip);
            ctxRef.translate(-at.x, -(y - 30));
          }
          drawBoardOn(ctxRef, at.x, y, angle, 1, s.skis);
          ctxRef.restore();
        } else drawSkisOn(ctxRef, at.x, y, angle, 1, s.skis, at.brake ? 1 : 0, 1, wave);
        drawPerson(ctxRef, n, at.x, y, 1, now);
        breathe(id, at.x + 2, y - 32, 1, t, cold);
      } };
    }
    pose(n, { vx: at.moving ? 70 * at.d : 0, d: at.d, dt });
    if (at.phase === "walk" && at.y === ROAD_Y) leaveMark(id, at.x, at.y, "pas", t);
    return { x: at.x, y: at.y, s: 1, draw: () => {
      if (s.board) drawBoardCarried(ctxRef, at.x, at.y, at.d, s.skis);
      else drawSkisCarried(ctxRef, at.x, at.y, at.d, s.skis);
      drawPerson(ctxRef, n, at.x, at.y, 1, now);
      breathe(id, at.x - 2, at.y - 32, at.d, t, cold);
    } };
  }
  let ctxRef = null;
  // La planche de Yanis : aux pieds (de travers, le long de la pente), ou sous le bras, debout derrière lui.
  function drawBoardOn(c, x, y, angle, d, colors) {
    if (!F()) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(d, 1);
    F().board(c, colors);
    c.restore();
  }
  function drawBoardCarried(c, x, y, d, colors) {
    if (!F()) return;
    c.save();
    c.translate(x - d * 7, y - 34);
    c.rotate(Math.PI / 2 - d * 0.18);
    F().board(c, colors);
    c.restore();
  }
  // Ses sauts : les moments en l'air de sa descente (rejouée), pour finir le salto pile à la réception.
  function flipOf(s, k) {
    const p = planOf(s);
    if (!p.airs) {
      p.airs = [];
      let from = null;
      p.descent.samples.forEach((a, i) => {
        if (a.air && from === null) from = i * p.descent.dt;
        if (!a.air && from !== null) {
          p.airs.push([from, i * p.descent.dt]);
          from = null;
        }
      });
    }
    const air = p.airs.find(([k0, k1]) => k >= k0 && k <= k1 && k1 - k0 > 0.55);
    return air ? -TAU * smooth(air[0] + 0.05, air[1] - 0.1, k) : 0;
  }
  // Le moniteur et les enfants.
  function lessonDraw(t, dt, now, cold) {
    const list = [];
    const group = [COACH, ...KIDS];
    group.forEach((n, slot) => {
      const at = lessonAt(t, slot);
      if (!at) return;
      const s = slot ? 0.66 : 1;
      const climbing = at.up;
      const angle = Math.atan((laneY(at.x + 4) - laneY(at.x - 4)) / 8);
      // En descente, ils freinent en chasse-neige (lentement) ; à la remontée, ils marchent en canard.
      pose(n, { vx: at.moving ? (climbing ? -24 : 18) * (slot ? 1 : -1) * (climbing && slot === 0 ? -1 : 1) : 0, d: at.d, dt, lean: climbing ? -0.1 : angle * 0.4 + Math.sin(t * 2 + slot) * 0.03 });
      if (at.moving && !climbing && Math.random() < dt * 6) spray(at.x + 10 * s, at.y, 1, 0.25, 1);
      if (at.moving && Math.random() < dt * 8) leaveMark(n.person.id, at.x, at.y - DEPTH, climbing ? "pas" : "ski", t);
      list.push({ x: at.x, y: at.y, s, draw: () => {
        drawSkisOn(ctxRef, at.x, at.y, angle, at.d, slot ? SKI_COLORS[(slot + 1) % SKI_COLORS.length] : SKI_COLORS[0], climbing ? 0 : 1, s);
        drawPerson(ctxRef, n, at.x, at.y, s, now);
        breathe(n.person.id, at.x + at.d * 2 * s, at.y - 32 * s, at.d, t, cold);
      } });
    });
    // Ce qu'ils disent : une phrase par moment, la même chez tout le monde.
    const c0 = lessonAt(t, 0);
    if (!c0) return list;
    const beat = Math.floor(t / 7);
    if (beat !== lessonBeat) {
      lessonBeat = beat;
      if (frac(beat * 1.37) < 0.45 && classOn(c0.n)) {
        const slot = frac(beat * 2.11) < 0.55 ? 0 : 1 + (beat % 3);
        const at = lessonAt(t, slot);
        const s = slot ? 0.66 : 1;
        const line = slot ? KID_LINES[beat % KID_LINES.length] : LESSON_LINES[beat % LESSON_LINES.length];
        say(`cours-${slot}`, at.x, at.y - 96 * s, line, t, { dur: 2.6 });
        if (slot && frac(beat * 3.7) < 0.6) sfx("laugh", at.x, at.y, 0.25);
      }
    }
    // Le coup de sifflet du moniteur au départ de chaque descente.
    const lesson = Math.floor(t / LESSON.period);
    if (lesson !== lessonRun) {
      if (lessonRun !== -1 && classOn(lesson)) sfx("sifflet", c0.x, c0.y, 0.35);
      lessonRun = lesson;
    }
    return list;
  }
  let lessonBeat = -1;
  let lessonRun = -1;

  // Le bout de la perche de celui qui monte : la tige passe entre ses jambes, le disque sous ses fesses (devant lui).
  function riderDiscs(ctx, crowd) {
    for (const person of crowd) if (onPerch(person.body)) drawDisc(ctx, feetX(person), feetY(person) - 22);
  }
  function drawDisc(ctx, x, hip) {
    {
      ctx.save();
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 2, hip - 16);
      ctx.lineTo(x, hip);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.strokeStyle = "#c9d0ec";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, hip + 1, 11, 3.8, 0, 0, TAU);
      ctx.fillStyle = "#e5363a";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
  }

  function animateFront(ctx, t, crowd) {
    riderDiscs(ctx, crowd);
    drawClumps(ctx, crowd);
    drawDizzy(ctx, crowd, t);
    drawBuried(ctx, crowd, t);
    drawAngelLips(ctx, crowd, t);
    drawCups(ctx, crowd, t);
    // Les fanions et les panneaux repassent devant les joueurs qui sont derrière (sur la perche, plus haut sur la piste).
    overFigures(ctx, t, figures(crowd, []));
    drawParts(ctx, ["breath", "star", "spark"]);
    snowfall(ctx, t, true);
    stormStreaks(ctx);
    // Une traînée vive s'allume au ras de la neige quand un joueur prend de la vitesse.
    if (Maps.desktop) {
      ctx.save();
      for (const person of crowd) {
        const b = person.body;
        const speed = Math.abs(b.vx || 0);
        if (!b.gear || speed < 170 || b.crash && t - b.crash < CRASH_T) continue;
        const x = feetX(person), y = feetY(person) - 2;
        const k = clamp((speed - 150) / 650, 0, 1) * (.55 + .45 * Math.sin(t * 12 + hash(person.id)) ** 2);
        ctx.globalAlpha = k; ctx.strokeStyle = b.gear === "ski" ? "#dcf7ff" : "#ffe7b0"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - Math.sign(b.vx || 1) * 4, y); ctx.lineTo(x - Math.sign(b.vx || 1) * (12 + k * 12), y + 3); ctx.stroke();
      }
      ctx.restore();
    }
    if (Maps.desktop) {
      // La bosse fait un petit « boing » graphique au passage, sans toucher à l'impulsion de la piste.
      const age = t - (fx.bump?.at ?? -99);
      if (age >= 0 && age < .9) {
        const k = Math.sin(Math.PI * age / .9), x = fx.bump.x, y = laneY(x) - 14;
        ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = "#fff0bd"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 9, y + 5); ctx.quadraticCurveTo(x, y - 11 * k, x + 10, y + 5); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.fillRect(x - 1, y - 13 * k, 3, 3); ctx.restore();
      }
      // Deux amis qui attendent ensemble au départ voient le fanion du quai battre d'un même mouvement.
      const queue = crowd.filter((p) => p.body.ground === QUAI && Math.abs(p.body.x - TRACK[0][0]) < 105);
      if (queue.length >= 2) {
        const y = laneY(TRACK[0][0]) - 24;
        ctx.save(); ctx.globalAlpha = .55 + .3 * Math.sin(t * 4); ctx.strokeStyle = "#ffe18a"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(TRACK[0][0] - 12, y); ctx.quadraticCurveTo(TRACK[0][0], y - 9, TRACK[0][0] + 12, y); ctx.stroke(); ctx.restore();
      }
    }
  }
  // La nuit, les gens sont repeints par-dessus les lumières : ce qui passe devant eux est effacé de ce calque-là.
  function hideFront(ctx, t) {
    overFigures(ctx, t, figures(lastCrowd, []));
    // La neige qui ensevelit, celle où l'on est couché, et la tasse dans la main restent devant eux la nuit aussi.
    drawBuried(ctx, lastCrowd, t);
    drawAngelLips(ctx, lastCrowd, t);
    drawCups(ctx, lastCrowd, t);
  }

  // ---------- La nuit ----------

  const LAMPS = [
    { x: 108, y: 172, r: 60, rgb: WARM },        // la fenêtre du perchman
    { x: 1105, y: 552, r: 50, rgb: WARM },       // la fenêtre du poste de secours
    { x: 1245, y: 478, r: 80, rgb: LAMP },       // le réverbère
  ];
  function animateLight(ctx, t, sky) {
    const on = smooth(0.25, 0.7, 1 - sky.light);
    if (on > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      LAMPS.forEach((l, i) => {
        const buzz = t - fx.lamp < 0.8 && i === 2 ? (Math.sin(t * 60) > 0 ? 0.3 : 1) : 1;
        const flicker = 0.92 + 0.08 * Math.sin(t * (6 + i) + i * 3) * Math.sin(t * 2.3 + i);
        glow(ctx, l.x, l.y, l.r, 0.55 * on * flicker * buzz, l.rgb);
      });
      glow(ctx, 1245, ROAD_Y - 4, 110, 0.4 * on, LAMP, 0.18);
      glow(ctx, 1105, ROAD_Y - 10, 70, 0.25 * on, WARM, 0.2);
      glow(ctx, 108, 236, 80, 0.25 * on, WARM, 0.2);
      lightFloods(ctx);
      lightTorches(ctx);
      lightGroomer(ctx, t);
      ctx.restore();
    }
    overlay(ctx, t);
  }

  // Les bulles et la flèche jaune, au-dessus du voile de la nuit.
  function overlay(ctx, t) {
    bubbles.draw(ctx, t);
    const me = lastCrowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b) return;
    const y = feetY(me) - topOf(me) - 26 + Math.sin(t * 6) * 4;
    const ladder = b.x >= LADDER.x1 - 4 && b.x <= LADDER.x2 + 4 && b.y > LADDER.y1 + 10 && b.y <= LADDER.y2 + 1 && !b.climb && Math.abs(b.vx) < 60;
    drawRun(ctx, me, t);
    if (ladder) A.chip(ctx, b.x, y, -1);
    else if (spotFor(b) && !pending.has(me) && !angels.has(me.id) && !buried.has(me.id)) A.chip(ctx, b.x, y, 1);
  }

  function leave() {
    parts.length = 0;
    marks.length = 0;
    fx.tree.length = 0;
    breathAt.clear();
    lastMark.clear();
    pending.clear();
    for (const person of lastCrowd) {
      person.windLean = 0;
      person.windPivot = 0;
    }
    rolls.clear();
    tricks.clear();
    angels.clear();
    buried.clear();
    shook.clear();
    cupHeard.clear();
    torchSpots.length = 0;
    for (const roof of ROOFS) Object.assign(roof, { fall: null, stand: 0 });
    Object.assign(dogS, { x: DOG_HOME, d: -1, mode: "lie", target: null, barks: [] });
    run = null;
    groomLast = null;
    newbieWas = null;
    lastT = null;
  }

  // Suis-je en haut (le plateau, où part le sentier du Sommet) ? null tant que je ne suis pas là.
  const high = () => {
    const me = lastCrowd.find((p) => p.isMe);
    return me ? me.body.y < 300 : null;
  };

  // ctxRef : le contexte du dessin en cours (les PNJ se dessinent dans la liste triée par profondeur).
  const draw = (ctx, t, crowd) => {
    ctxRef = ctx;
    animate(ctx, t, crowd);
  };

  Maps.define({
    id: "piste",
    sceneFloor: groundAt,
    steps: (b) => (SNOWY.has(b.ground) && !b.rolling ? "snow" : null),
    name: "Les Pistes",
    art: { decor: "/assets/monde/piste/piste.webp?v=1" },
    spawn: { x: 1236, y: ROAD_Y - 2, d: -1 },
    surfaces,
    climbs: [LADDER],
    sky: { colors: ["#6d86c8", "#a3b6e4", "#e6c7e6", "#f2dcef"], bottom: 460 },
    exits: [
      // La Station, au bout de la route à droite. À gauche, deux chemins sur le même bord : du plateau du haut, le
      // sentier du Sommet ; de la route du bas, le Lac gelé. app.js ne regarde pas la hauteur pour un bord : chaque
      // sortie ne donne sa carte que si l'on est à sa hauteur (avant d'être là, les deux, pour précharger).
      { side: "right", to: RIGHT_TO, get spawn() { return Maps[RIGHT_TO]?.fromPiste; } },
      { side: "left", get to() { return high() === false ? null : TOP_TO; }, get spawn() { return Maps[TOP_TO]?.fromPiste; } },
      { side: "left", get to() { return high() === true ? null : LEFT_TO; }, get spawn() { return Maps[LEFT_TO]?.fromPiste; } },
    ],
    // Où arrive celui qui vient de la Station (par la droite), du Lac (par la route du bas, à gauche) ou du Sommet
    // (par le sentier, au bord gauche du plateau).
    fromStation: { x: 1236, y: ROAD_Y - 2, d: -1 },
    fromLac: { x: 44, y: ROAD_Y - 2, d: 1 },
    fromSommet: { x: 30, y: 234, d: 1 },
    // Le tire-fesse sur l'horloge commune (sound.js : le cliquetis des perches) et ma glisse (le chuintement).
    tow: { speed: SPEED, interval: INTERVAL },
    glide: () => glideState,
    // sound.js : la tempête, le moteur de la dameuse et l'hélico.
    weather: () => weather,
    machines: () => {
      const v = groomMemo.v;
      return { groomer: v?.active ? { x: v.x, climb: v.phase === "C" } : null, heli: lastT === null ? null : heliAt(lastT) };
    },
    // Le vent de la tempête pousse les marcheurs vers la gauche (physics.js, map.wind).
    wind: () => -42 * weather.storm,
    paintSky,
    animateSky,
    paintBack,
    animate: draw,
    animateFront,
    hideFront,
    animateLight,
    leave,
  });
})();
