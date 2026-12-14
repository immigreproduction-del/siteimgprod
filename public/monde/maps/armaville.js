/* Armadillo, le centre-ville (id armaville) : le saloon et la grande rue, carrefour de la région western.
   Le décor est une illustration (assets/monde/armaville/decor.webp, ciel détouré : le vrai ciel passe derrière) ;
   devant.webp est une planche : chaque objet qui repasse devant les joueurs (poteaux, balustrades, rampes, tonneaux, caisses,
   buissons, rochers) y a son détourage, et ne se repeint que sur qui est derrière le pied de cet objet (COVERS).
   Les liaisons :
   - le bord gauche mène à la gare d'Armadillo, par son allée ; on en revient à gauche, au pied de la grange ;
   - le bord droit mène au bord droit du Dispensaire, et on en revient à droite, sur les ornières de la rue.
   Toute la carte est en 2,5D (physics.js, zone walk auto à deux niveaux) : sur la terre, ← / → vont de côté et ↑ / ↓ en
   profondeur ; les marches montent au porche, et la grande rue s'enfonce jusqu'au bureau du shérif, tout au fond (on y
   rapetisse beaucoup, et l'on y avance lentement : c'est loin). Un saut contre le fond retombe sur le porche, l'escalier extérieur (↑ à son pied, puis il se marche),
   les tonneaux, les caisses, les enseignes, les corniches, les toits, le réverbère…
   Les portes (↑ contre le fond, la flèche jaune le dit ; sur le balcon, ↑ devant la porte) :
   - les battants du saloon en bas, sa porte du balcon en haut, le bureau du shérif au fond. Leurs cartes viendront :
     DOORS dit où chacune mène, et la porte s'ouvre toute seule dès que la carte existe.
   La vie du lieu, la même chez tout le monde (réglée sur l'heure commune) : un ivrogne est jeté dehors à travers les
   battants, le tenancier balaie le porche, le shérif fait sa ronde depuis son bureau, une diligence passe tout au fond,
   les virevoltants roulent, les corbeaux gardent les corniches, le réverbère se balance ; le soir, les fenêtres et les
   lanternes s'allument ; à minuit, quand la ville dort, les fenêtres s'éteignent.
   Le son : sound.js, ambiance « armaville » (vent, cigales, le piano du saloon, des rires et des verres). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const KEY = window.WorldPhysics.KEY;
  const { W } = Maps;
  const { TAU, clamp } = A;

  // Les positions sont relevées sur l'illustration (2000 × 1125) puis ramenées à la carte (1280 × 720).
  const K = W / 2000;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const art = () => Maps.armaville?.img || {};
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const pick = (list, person, t) => list[(hash(person.id) + Math.floor(t / 2)) % list.length];
  const rand = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`armaville-${seed}`, t));
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };

  // ---------- Géométrie ----------
  // Deux niveaux : la terre, le plancher du porche (reliés par les marches). La terre longe le porche, le coin du saloon,
  // le tonneau, puis s'enfonce jusqu'au pied du bureau du shérif, et revient par le trottoir de droite.
  const PORCH = { x1: 138, x2: 1400, back: 898, front: 918, stepFront: 926 };
  const DOORWAY = { x1: 925, x2: 1115, back: 887 };
  const STAIRS = { x1: 962, x2: 1150 };
  const FRONT = 1120;
  const FAR = 815;
  // La terre contourne le pied de ce qui y est posé (tonneaux, caisses, rampes) : on ne peut pas se glisser dans un objet.
  const DIRT = [[0, 905], [92, 908], [100, 950], [402, 950], [406, 984], [730, 984], [734, 950], [926, 950], [930, 987], [962, 987], [962, 950],
    [1150, 950], [1150, 985], [1218, 985], [1222, 950], [1300, 950], [1400, 938], [1432, 936], [1470, 908], [1500, 886], [1516, 866], [1568, 866], [1571, FAR],
    [1830, FAR], [1836, 856], [1884, 858], [1948, 902], [2000, 904]];
  const dirtBack = (x) => lerpLine(DIRT, x);
  const inStairs = (x) => x >= STAIRS.x1 && x <= STAIRS.x2;
  const inPorch = (x) => x >= PORCH.x1 && x <= PORCH.x2;
  // Le renfoncement de la porte : le fond y recule en douceur, on le longe sans buter.
  // À droite du dernier poteau, le plancher remonte avec la perspective.
  const porchRise = (x) => Math.max(0, x - 1290) * 0.17;
  // La caisse haute occupe tout le plancher : on passe devant elle, pas entre elle et le mur.
  const inCrate = (x) => x >= 648 && x <= 778;
  const porchBack = (x) => (inCrate(x) ? 914 : PORCH.back + (DOORWAY.back - PORCH.back) * smooth(DOORWAY.x1 - 30, DOORWAY.x1, x) * (1 - smooth(DOORWAY.x2, DOORWAY.x2 + 30, x)) - porchRise(x));
  // Le plancher s'arrête à sa balustrade ; devant la porte, il va jusqu'aux marches.
  const porchFront = (x) => (x >= 940 && x <= 1170 ? PORCH.stepFront : x > 1290 ? 905 - (x - 1290) * 0.13 : PORCH.front - Math.max(0, x - 1240) * 0.26);
  function backAt(x, lane) {
    if (inStairs(x)) return porchBack(x);
    if (inPorch(x) && lane <= porchFront(x) + 1) return porchBack(x);
    return dirtBack(x);
  }
  // Du plancher, on ne descend pas à travers ce qui est posé juste devant.
  const BARRED = [[402, 734], [926, 962], [1150, 1222]];
  const barred = (x) => BARRED.some(([a, b]) => x >= a && x <= b);
  const levelOf = (x, lane) => {
    if (inPorch(x) && lane <= porchFront(x) + 1) return "porch";
    if (inStairs(x) && lane < dirtBack(x) + 36) return "stairs";
    return "dirt";
  };
  // La taille selon la profondeur : la vraie perspective de l'illustration, relevée sur ses tonneaux et ses portes.
  const CURVE = [[FAR, 0.36], [860, 0.56], [900, 0.78], [950, 1], [985, 1.1], [FRONT, 1.3]];
  const curve = (y) => lerpLine(CURVE, y);
  const PORCH_SCALE = 1.02;
  function scaleAt(x, lane) {
    const level = levelOf(x, lane);
    if (level === "porch") return PORCH_SCALE;
    if (level === "stairs") return PORCH_SCALE + (curve(985) - PORCH_SCALE) * smooth(PORCH.stepFront, 985, lane);
    return curve(lane);
  }
  // Là-haut (balcon, escalier, toits) : un peu plus loin que le porche ; dans la rue, la taille du pied du fond.
  const airScale = (x, y) => (x > 1505 ? curve(dirtBack(x)) : 0.98 + (PORCH_SCALE - 0.98) * smooth(640, 900, y));

  // Le tronçon de la grande rue qui s'enfonce vers le shérif (entre le réverbère et la maison d'en face, derrière le pied
  // du porche) : l'avancée en profondeur y est freinée, en douceur, pour ne pas changer d'allure d'un coup.
  const STREET_PACE = 0.45;
  const streetPace = (x, lane) => 1 - (1 - STREET_PACE) * smooth(945, 900, lane) * smooth(1470, 1530, x) * (1 - smooth(1870, 1930, x));
  const floors = path(DIRT, { solid: true });
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(FAR), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x, y) => P(backAt(x / K, y === undefined ? 9999 : y / K)),
    // Un vrai saut seulement là où on a la taille pour : pas au fond de la rue, où il ferait dix fois sa hauteur.
    leap: (x) => x / K < 1572 || x / K > 1834,
    upLeap: (x, y) => !spotFor(x / K, y / K),
    // La marche ralentit au loin, mais pas au point de s'y endormir.
    scale: (y, x) => Math.max(0.52, scaleAt((x ?? 0) / K, y / K)),
    // Vers le fond de la rue, on monte comme la perspective le veut (la taille au carré) : devant, rien ne change.
    // Sur la grande rue, vers le bureau du shérif, on avance en plus deux fois moins vite (STREET_PACE) : le trajet dure,
    // on rapetisse peu à peu, on a le temps de sentir qu'on va loin.
    depthScale: (y, x) => {
      const s = scaleAt((x ?? 0) / K, y / K);
      return s * Math.min(1, s) * streetPace((x ?? 0) / K, y / K);
    },
    // Le petit bond rapetisse avec le reste.
    hopScale: (y) => Math.sqrt(Math.min(1, curve(y / K))),
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);

  // depth : la profondeur de qui se tient sur cette surface (voir COVERS). L'escalier extérieur suit ses marches : ↑ à son
  // pied, sur le porche ou dans la terre devant, y pose ; → monte, ← redescend. Il arrive devant les enseignes, puis le balcon
  // passe derrière sa balustrade. La ligne suit le milieu des marches (relevé sur l'illustration) ; la rampe (main courante,
  // barreaux, limon) repasse devant qui y monte (COVERS, rampe-escalier).
  const STEP_DEPTH = 945;
  const STAIR_LINE = [[186, 896], [372, 597]];
  const stairway = path(STAIR_LINE, { depth: STEP_DEPTH });
  const balcony = [...path([[372, 597], [507, 596]], { depth: STEP_DEPTH }), ...path([[507, 596], [1268, 596], [1410, 622], [1492, 650]], { depth: 870 })];
  const BALCONY_DOOR = { x1: P(932), x2: P(1098), y1: P(596) - 2, y2: P(596) + 2 };
  const barrelTops = [span(416, 486, 852, { depth: 990 }), span(490, 576, 852, { depth: 990 })];
  const crateLow = span(622, 722, 884, { seat: true, depth: 990 });
  const crateHigh = span(664, 764, 814, { seat: true, depth: 915 });
  const streetBarrels = [span(1520, 1566, 798, { depth: 861 }), span(1840, 1880, 796, { depth: 853 }), span(1952, 2000, 822, { depth: 905 })];
  const lampArm = path([[1438, 428], [1546, 420]], { depth: 915 });
  const lampTop = span(1462, 1484, 406, { depth: 915 });
  const signs = [span(338, 478, 548, { depth: STEP_DEPTH }), span(338, 478, 490, { depth: STEP_DEPTH }), span(338, 476, 430, { depth: STEP_DEPTH }), path([[345, 380], [470, 364]], { depth: STEP_DEPTH })[0]];
  const saloonSign = path([[888, 294], [1135, 308]]);
  const roofs = [
    ...path([[190, 402], [340, 372]]), ...path([[305, 340], [440, 190], [630, 300]]), ...path([[565, 334], [735, 304]]),
    ...path([[716, 272], [1270, 312]]), ...path([[770, 240], [860, 216]]), ...path([[822, 158], [1186, 190]]), ...path([[1150, 238], [1216, 258]]),
    ...path([[1215, 282], [1356, 232], [1428, 410]]),
  ];
  const sills = [span(446, 532, 816, { depth: 905 }), span(582, 662, 816, { depth: 905 }), span(800, 860, 816, { depth: 905 }), span(1282, 1322, 816, { depth: 905 }), span(1346, 1388, 816, { depth: 905 }),
    span(624, 708, 378), span(786, 876, 376), span(922, 1102, 402), span(1140, 1224, 384)];
  const barnRoof = path([[0, 446], [200, 540]]);
  const fence = span(0, 98, 830);
  const awning = path([[1836, 700], [2000, 616]]);
  const rightRoof = path([[1940, 472], [1998, 398]]);
  const SEATS = [crateLow, crateHigh];
  const surfaces = [
    ...floors,
    span(PORCH.x1, PORCH.x2, PORCH.back + 1, { depth: 905 }),
    ...stairway, ...balcony, ...barrelTops, crateLow, crateHigh, ...streetBarrels, ...lampArm, lampTop,
    ...signs, ...saloonSign, ...roofs, ...sills, ...barnRoof, fence, ...awning, ...rightRoof,
  ];

  // ---------- Petits outils de dessin ----------
  const sprites = new Map();
  function glowSprite(rgb) {
    if (sprites.has(rgb)) return sprites.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.35, `rgba(${rgb}, .55)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    sprites.set(rgb, canvas);
    return canvas;
  }
  function glow(c, x, y, r, alpha, rgb, sy = 1) {
    if (alpha < 0.01) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glowSprite(rgb), x - r, y - r * sy, r * 2, r * 2 * sy);
    c.globalAlpha = 1;
  }
  const WARM = "255, 186, 92";
  const FLAME = "255, 214, 130";
  const DUST = "226, 178, 112";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  // ---------- Les personnages du lieu ----------
  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look) {
    const body = window.WorldPhysics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  const DRUNK = npc("ivrogne", "L'ivrogne", { c: 5, e: 1, h: 3, p: persoOf(5) });
  const BARMAN = npc("tenancier", "Le tenancier", { c: 2, e: 2, h: 7, p: persoOf(1) });
  const SHERIFF = npc("sherif", "Le shérif", { c: 6, e: 0, h: 1, p: persoOf(6) });
  const topOf = (person) => window.WorldArt?.topOf?.(person) || 60;
  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    body.d = d;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(ctx, n, x, y, s, now, angle = 0) {
    const Art = window.WorldArt;
    if (!Art) return;
    ctx.save();
    ctx.translate(P(x), P(y));
    if (angle) ctx.rotate(angle);
    ctx.scale(s, s);
    Art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
  }
  function hat(ctx, x, y, s, d, felt = "#8a5a32", band = "#4a2e1c") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * d, s);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 2;
    ctx.fillStyle = felt;
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 5.5, -0.06, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.bezierCurveTo(-14, -17, -6, -19, 0, -14);
    ctx.bezierCurveTo(6, -19, 14, -17, 13, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = band;
    ctx.fillRect(-12.5, -4.5, 25, 3.5);
    ctx.restore();
  }
  // L'étoile du shérif, sur le torse.
  function star(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 2.6 : 6;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffd23e";
    ctx.fill();
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  function broom(ctx, x, y, s, d, sweep) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * d, s);
    ctx.rotate(0.42 + sweep * 0.26);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.strokeStyle = "#a9743f";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = "#d9b566";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, 1);
    ctx.lineTo(5, 1);
    ctx.lineTo(10, 18);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const where = new Map();

  // Un trajet à étapes [x, y, pause, phrase], à la vitesse de la perspective : on avance moins vite au loin.
  function legs(points, speed) {
    let at = 0;
    return points.map(([x, y, wait = 0, line], i) => {
      const next = points[i + 1];
      const start = at;
      const arrive = start + wait;
      const dur = next ? Math.hypot(next[0] - x, next[1] - y) / (speed * (curve(y) + curve(next[1])) / 2) : 0;
      at = arrive + dur;
      return { x, y, wait, line, start, arrive, leave: at, next, id: i };
    });
  }
  function along(route, local) {
    for (const leg of route) {
      if (local >= leg.leave) continue;
      if (local < leg.arrive) return { x: leg.x, y: leg.y, moving: false, d: 0, leg };
      if (!leg.next) return null;
      const k = (local - leg.arrive) / (leg.leave - leg.arrive);
      const dx = leg.next[0] - leg.x;
      return { x: leg.x + dx * k, y: leg.y + (leg.next[1] - leg.y) * k, moving: true, d: dx >= 0 ? 1 : -1 };
    }
    return null;
  }

  // Le shérif : toutes les 120 s, il sort de son bureau, descend la rue, surveille le saloon, et remonte.
  const SH_PERIOD = 120;
  const SH_ROUTE = legs([[1642, FAR + 1, 1.2], [1630, 900], [1500, 990, 7, "watch"], [1250, 1040, 7, "talk"], [1500, 990], [1630, 900], [1642, FAR + 1, 0.6]], 150);
  const SH_LINES = window.WorldMaps.noel(["Je vous ai à l'œil.", "On ne court pas, dans ma ville.", "Mes cellules sont fraîches. Tentant ?", "Encore lui…", "Circulez.", "Jolie tête. On dirait une affiche."], ["Je vous ai à l'œil. Même déguisé en lutin.", "On ne court pas, même pour les cadeaux.", "Mes cellules ont une guirlande. Tentant ?", "Encore lui… avec un bonnet, maintenant.", "Circulez. C'est Noël, pas la fête.", "Un barbu en rouge entre chez les gens ? Je l'attends."]);
  function sheriffAt(t) {
    const lap = Math.floor((t + 40) / SH_PERIOD);
    const start = lap * SH_PERIOD - 40;
    if (asleep("sherif", start)) return null;
    const at = along(SH_ROUTE, t - start);
    return at ? { ...at, lap } : null;
  }

  // Le tenancier : toutes les 83 s, il sort par les battants balayer le porche, puis rentre.
  const BAR_PERIOD = 83;
  const BAR_OUT = 6;
  const BAR_ROUTE = legs([[1012, 890, 0.6], [1010, 908], [880, 908, 3, "sweep"], [800, 908, 5, "sweep"], [880, 908, 3, "sweep"], [1010, 908], [1012, 890, 0.3]], 118);
  const BAR_TOTAL = BAR_ROUTE[BAR_ROUTE.length - 1].leave;
  const BAR_LINES = window.WorldMaps.noel(["Pas de bagarre sur mon parquet.", "Et ma poussière, elle se balaie toute seule ?", "On ne crache pas. Même toi.", "Tu consommes, ou tu décores ?", "Le piano est accordé. C'est le pianiste qui ne l'est pas."], ["Pas de bagarre sous le gui.", "Les aiguilles du sapin, elles se balaient toutes seules ?", "On ne crache pas dans le vin chaud.", "Tu consommes, ou tu fais le sapin ?", "Le pianiste joue « Douce nuit ». Mal."]);
  function barmanAt(t) {
    const lap = Math.floor(t / BAR_PERIOD);
    const start = lap * BAR_PERIOD + BAR_OUT;
    if (asleep("tenancier", start)) return null;
    const at = along(BAR_ROUTE, t - start);
    return at ? { ...at, lap } : null;
  }

  // L'ivrogne : toutes les 73 s, il traverse les battants en volant, atterrit dans la terre, se relève et s'en va.
  const DR_PERIOD = 73;
  const DR_SHIFT = 31;
  const DR_FLY = 0.85;
  const DR_DOWN = 4;
  const DR_FROM = [1012, 892];
  const DR_LAND = [1076, 1020];
  const DR_LINES = window.WorldMaps.noel(["Hic.", "J'ai glissé.", "Ch'suis pas saoul. C'est le désert qui penche.", "Je reviendrai. Avec un cheval.", "Ma… mon chapeau ?"], ["Hic. Joyeux Noël.", "J'ai glissé. Sur une guirlande.", "Ch'suis pas saoul. C'est le vin chaud qui penche.", "Je reviendrai. Avec un renne.", "Ma… mon bonnet ?"]);
  function drunkAt(t) {
    const lap = Math.floor((t - DR_SHIFT) / DR_PERIOD);
    const start = lap * DR_PERIOD + DR_SHIFT;
    if (asleep("ivrogne", start)) return null;
    const local = t - start;
    if (local < DR_FLY) {
      const k = local / DR_FLY;
      return { x: DR_FROM[0] + (DR_LAND[0] - DR_FROM[0]) * k, lane: DR_FROM[1] + (DR_LAND[1] - DR_FROM[1]) * k, lift: Math.sin(k * Math.PI) * 54, angle: k * 4.6, state: "fly", d: 1, lap };
    }
    if (local < DR_FLY + DR_DOWN) return { x: DR_LAND[0], lane: DR_LAND[1], lift: 0, angle: Math.PI / 2 * (1 - smooth(DR_FLY + DR_DOWN - 0.9, DR_FLY + DR_DOWN, local)), state: "down", d: 1, lap };
    const walked = local - DR_FLY - DR_DOWN;
    const x = DR_LAND[0] - walked * 62;
    if (x < -80) return null;
    const y = DR_LAND[1] + 14 + Math.sin(walked * 0.9) * 16;
    return { x, lane: y, lift: 0, angle: Math.sin(walked * 2.4) * 0.16, state: "walk", d: -1, lap, walked };
  }

  // Les battants : l'angle (0 fermé), selon ce qui les a poussés dernièrement.
  const swings = { push: -99, pushBy: 1, near: -99, nearPower: 0.5 };
  function doorKick(age, power) {
    return age >= 0 && age < 5 ? Math.cos(age * 6.2) * power * Math.exp(-age * 1.15) : 0;
  }
  function doorAngle(t) {
    let a = doorKick(t - swings.push, 1.15) + doorKick(t - swings.near, swings.nearPower);
    const dr = Math.floor((t - DR_SHIFT) / DR_PERIOD) * DR_PERIOD + DR_SHIFT;
    if (!asleep("ivrogne", dr)) a += doorKick(t - dr, 1.32);
    const bar = Math.floor(t / BAR_PERIOD) * BAR_PERIOD + BAR_OUT;
    if (!asleep("tenancier", bar)) a += doorKick(t - bar - 0.2, 0.8) + doorKick(t - bar - BAR_TOTAL + 0.5, 0.7);
    return clamp(a, -1.32, 1.32);
  }

  // Le coche : une diligence traverse tout au fond, entre les maisons, toutes les 140 s.
  const COACH_PERIOD = 140;
  function coachAt(t) {
    const local = (t + 70) % COACH_PERIOD;
    const lap = Math.floor((t + 70) / COACH_PERIOD);
    if (local > 11 || asleep("diligence", t - local)) return null;
    const dir = lap % 2 ? -1 : 1;
    const k = local / 11;
    return { x: dir > 0 ? 1450 + 480 * k : 1930 - 480 * k, y: 838, d: dir, lap, local };
  }

  // Les virevoltants, poussés par le vent de droite à gauche.
  const WEEDS = [{ period: 29, speed: 215, r: 40, seed: 5 }, { period: 43, speed: 170, r: 52, seed: 11 }];
  const weedHops = new Map();
  function weedAt(w, i, t) {
    const lap = Math.floor((t + i * 13) / w.period);
    const local = t + i * 13 - lap * w.period;
    const x = 2120 - local * w.speed;
    if (x < -120) return null;
    const lane = 1000 + rand(lap * 7 + w.seed) * 110;
    const travelled = local * w.speed;
    const bounce = Math.abs(Math.sin(travelled / 70 + w.seed)) * (14 + rand(lap + w.seed) * 16);
    return { x, lane, bounce, spin: -travelled / w.r, lap };
  }

  // ---------- Les portes des autres cartes ----------
  // to : l'id de la carte à venir ; spawn : où elle pose qui entre par là (fromBas, fromHaut, fromCentre). Elle ramène ici à
  // RETURNS (bas : sur le porche devant les battants ; haut : sur le balcon ; sherif : au pied de son bureau).
  const DOORS = {
    battants: { to: "saloon", spawn: () => Maps.saloon?.fromBas },
    balcon: { to: "saloon", spawn: () => Maps.saloon?.fromHaut },
    sherif: { to: "sherif", spawn: () => Maps.sherif?.fromCentre },
  };
  const RETURNS = { bas: { x: P(1012), y: P(895), d: 1 }, haut: { x: P(1012), y: P(596) - 2, d: 1 }, sherif: { x: P(1642), y: P(FAR + 4), d: 1 } };
  let going = null;

  // ---------- Ce qu'on peut faire contre le fond (↑) ----------
  const SPOTS = [
    { id: "escalier", level: "porch", x1: 150, x2: 205 },
    { id: "cote", level: "porch", x1: 342, x2: 424, lines: ["La porte de service. Verrouillée.", "Ça sent la cave.", "Quelqu'un ronfle, derrière.", "Livraisons le mardi. Quel mardi ?"] },
    { id: "fenetre", level: "porch", x1: 446, x2: 536, lines: ["Une partie de cartes. Personne ne sourit.", "Un type te regarde. Il range un as.", "De la fumée. Beaucoup de fumée."] },
    { id: "fenetre", level: "porch", x1: 582, x2: 664, lines: ["Un billard. Il manque une boule.", "Quelqu'un dort sur le feutre.", "On te fait signe de partir."] },
    { id: "fenetre", level: "porch", x1: 800, x2: 862, lines: ["Le pianiste a trois doigts. Ça s'entend.", "Kafkalino, au bar. Il fait semblant de ne pas te voir.", "Une bouteille vole. Rien d'anormal."] },
    { id: "affiche", level: "porch", x1: 862, x2: 925, lines: ["AVIS : les armes au vestiaire. Le vestiaire est armé.", "Ce soir : piano. Demain : réparations.", "Whisky : 3 KP. Dégâts : 30 KP."] },
    { id: "battants", level: "porch", x1: 925, x2: 1115 },
    { id: "affiche", level: "porch", x1: 1115, x2: 1190, lines: ["RECHERCHÉ : Mr SkyJames. Exercice illégal de la médecine.", "Prime : 50 000 KP. Ou un bon whisky.", "On a dessiné une moustache sur l'avis. Bien vu."] },
    { id: "fenetre", level: "porch", x1: 1280, x2: 1324, lines: ["Le tenancier compte la caisse. Deux fois.", "On joue au poker. Avec de vrais tatous, en jetons."] },
    { id: "fenetre", level: "porch", x1: 1344, x2: 1392, lines: ["Un escalier, au fond. Ça monte aux chambres.", "Personne. Enfin, plus personne."] },
    // Dans la terre, au pied de l'escalier : ↑ y monte aussi (le porche, à gauche, ne se rejoint pas à pied).
    { id: "escalier", level: "dirt", x1: 134, x2: 232 },
    { id: "forge", level: "dirt", x1: 0, x2: 96, lines: ["SHILLING & SONS. Fermé pour cause de Sons.", "Ça sent le fer et le cheval.", "Quelqu'un tape, de l'autre côté. Clang."] },
    { id: "tonneau", level: "dirt", x1: 410, x2: 582, lines: ["Bonk. Vide.", "Bonk. Plein. De quoi ?", "Ça sent le whisky. Ou le dissolvant."] },
    { id: "caisse", level: "dirt", x1: 618, x2: 734, lines: ["BOUTEILLES. FRAGILE. Ça cliquette moins qu'hier.", "Expédié de Kafville. Enfin, de ce qu'il en reste.", "Ça sent la corde et l'ennui."] },
    { id: "reverbere", level: "dirt", x1: 1440, x2: 1506 },
    { id: "tonneau", level: "dirt", x1: 1516, x2: 1570, lines: ["Bonk. Quelqu'un a gravé « KAF ».", "Plein de clous. Pourquoi ?"] },
    { id: "fenetreSherif", level: "dirt", x1: 1565, x2: 1612, lines: ["Une cellule. Un type joue de l'harmonica dedans.", "Des affiches. Il y a ta tête sur l'une d'elles."] },
    { id: "sherif", level: "dirt", x1: 1612, x2: 1672 },
    { id: "fenetreSherif", level: "dirt", x1: 1680, x2: 1735, lines: ["Une tasse de café, encore chaude.", "Le râtelier est vide. Mauvais signe."] },
    { id: "maison", level: "dirt", x1: 1770, x2: 1820, lines: ["Fermé. Une plaque : « Banque ». La plaque est en carton.", "Quelqu'un te regarde, derrière les rideaux."] },
    { id: "tonneau", level: "dirt", x1: 1836, x2: 1886, lines: ["Bonk.", "Il y a un chat, derrière. Il ne t'aime pas."] },
    { id: "tonneau", level: "dirt", x1: 1948, x2: 2000, lines: ["Bonk. Plein d'eau de pluie. Vieille, la pluie."] },
  ];
  function spotFor(x, lane) {
    if (lane > backAt(x, lane) + 1.5) return null;
    const level = levelOf(x, lane);
    return SPOTS.find((s) => s.level === level && x >= s.x1 && x < s.x2) || null;
  }
  const spotAt = (body) => (body.aisle && !body.hop ? spotFor(body.x / K, laneOf(body) / K) : null);
  const atBalconyDoor = (body) => !body.aisle && balcony.includes(body.ground) && body.x >= BALCONY_DOOR.x1 && body.x <= BALCONY_DOOR.x2;

  // ---------- Ce qui s'est passé, à l'heure commune ----------
  const fx = { lamp: -99, crows: -99, door: -99, upper: -99, barrel: -99 };
  const puffs = [];
  function puff(kind, x, y, t, { n = 1, spread = 10, up = 20, r = 8, life = 1.2, vx = 0 } = {}) {
    if (puffs.length > 140) return;
    for (let i = 0; i < n; i += 1) {
      puffs.push({
        kind, at: t, life: life * (0.7 + Math.random() * 0.6), x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * 4,
        vx: vx + (Math.random() - 0.5) * 24, vy: -up * (0.4 + Math.random() * 0.8), r: r * (0.7 + Math.random() * 0.6),
      });
    }
  }
  // Entrer par une porte dont la carte existe : la sortie ci-dessous se déclenche (voir exits).
  function enter(person, id) {
    const door = DOORS[id];
    if (!person.isMe || !Maps[door.to] || !door.spawn()) return false;
    going = id;
    return true;
  }
  function useSpot(person, spot, t) {
    const x = person.body.x / K;
    const y = laneOf(person.body) / K;
    const s = person.body.aisle ? scaleAt(x, y) : airScale(x, y);
    const head = person.body.y / K - topOf(person) * s / K - 30;
    const key = `${spot.id}-${person.id}`;
    switch (spot.id) {
      case "escalier": {
        if (!person.isMe) return;
        const b = person.body;
        const x0 = clamp(x, STAIR_LINE[0][0], 205);
        b.x = b.prevX = P(x0);
        b.y = b.prevY = P(lerpLine(STAIR_LINE, x0));
        Object.assign(b, { ground: stairway[0], climb: false, aisle: false, hop: false, vx: 0, vy: 0, fromLane: undefined });
        return;
      }
      case "battants":
        swings.push = t;
        sfx("grincement", 1012, 800, 0.8);
        if (enter(person, "battants")) return;
        if (window.WorldMaps.desktop && lastCrowd.filter((p) => Math.abs(p.body.x / K - 1012) < 120 && Math.abs(p.body.y / K - 800) < 120).length > 1) {
          swings.nearPower = 0.84;
          say("battants-file", 1012, 610, "La file est impressionnante. Le piano, lui, reste fermé.", t, { dur: 2.8 });
          return;
        }
        say("battants", 1012, 690, pick(["Le piano s'arrête. Tout le monde te regarde.", "« On est complet. » Il n'y a personne.", "« Essuie tes pieds, l'étranger. »", "Ça sent le tabac. Tu n'entreras pas. Pas encore.", "« Fermé pour travaux. Reviens avec un menuisier. »"], person, t), t, { dur: 2.8 });
        return;
      case "balcon":
        fx.upper = t;
        sfx("toctoc", 1012, 500, 0.8);
        if (enter(person, "balcon")) return;
        say("balcon", 1012, 400, pick(["« Occupé. »", "« Pas maintenant, chéri. »", "Une chaise bloque la porte, de l'autre côté.", "Quelqu'un chante faux, derrière."], person, t), t + 0.5, { dur: 2.6 });
        return;
      case "sherif":
        sfx("toctoc", 1642, 770, 0.6);
        if (enter(person, "sherif")) return;
        say("sherif", 1642, 690, pick(["« Le shérif est en ronde. Laissez un mot. »", "« Tu viens te rendre ? Repasse. »", "« Fermé. La loi fait la sieste. »"], person, t), t + 0.5, { dur: 2.6 });
        return;
      case "reverbere":
        kickPole(t);
        say(key, x, head, pick(["Ding.", "La lampe tient. Toi, moins.", "Les corbeaux n'ont pas aimé.", "Du pétrole, et trois mites."], person, t), t, { dur: 2.2 });
        return;
      case "tonneau":
        sfx("thunk", x, y - 40, 0.6);
        fx.barrel = t;
        if (window.WorldMaps.desktop && lastCrowd.filter((p) => Math.abs(p.body.x / K - x) < 100 && Math.abs(p.body.y / K - y) < 90).length > 1) {
          say(key, x, head, "Le tonneau a été inspecté par le comité. Il reste vide.", t, { dur: 2.4 });
          return;
        }
        break;
      case "caisse":
        sfx("thunk", x, y - 40, 0.5);
        sfx("tintement", x, y - 40, 0.25);
        break;
      case "forge":
        sfx("clink", 48, 850, 0.6);
        puff("spark", 90, 860, t, { n: 7, spread: 16, up: 90, r: 2.4, life: 0.5 });
        break;
      case "cote":
        sfx("toctoc", x, y - 70, 0.6);
        break;
      default:
        sfx("pop", x, y, 0.4);
    }
    if (spot.lines) say(key, x, head, pick(spot.lines, person, t), t, { dur: 2.6 });
  }
  function kickPole(t) {
    fx.lamp = t;
    sfx("thunk", 1472, 880, 0.6);
    sfx("tintement", 1533, 470, 0.8);
    scareBirds(t);
  }
  function scareBirds(t) {
    if (t - fx.crows < 22) return;
    fx.crows = t;
    sfx("corbeau", 1000, 200, 0.8);
    sfx("flap", 1000, 200, 0.6);
  }

  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    sfx("thunk", x, ground.y1 / K, 0.3);
    if (person.isMe) say(`assis-${person.id}`, x, ground.y1 / K - 110, pick(["Vue sur la poussière.", "On attend. Quoi ? On attend.", "Ça cliquette, là-dessous."], person, t), t, { dur: 2.2 });
  }
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    if (lampArm.includes(ground) || ground === lampTop) {
      fx.lamp = t;
      sfx("tintement", 1533, 470, 0.7);
      scareBirds(t);
      if (person.isMe) say(`lampe-${person.id}`, x, 340, pick(["Tout le monde me voit, d'ici.", "La lampe gigote.", "Je vois le shérif. Il me voit."], person, t), t, { dur: 2 });
    } else if (roofs.includes(ground) || saloonSign.includes(ground)) {
      sfx("thunk", x, ground.y1 / K, 0.3);
      puff("dust", x, ground.y1 / K, t, { n: 4, spread: 30, up: 30, r: 7 });
      scareBirds(t);
      if (ground === saloonSign[0] && person.isMe) say(`saloon-${person.id}`, x, 200, pick(["Le saloon, c'est moi.", "Le S bouge un peu."], person, t), t, { dur: 2 });
    } else if (signs.includes(ground)) {
      sfx("thunk", x, ground.y1 / K, 0.3);
    } else if (barrelTops.includes(ground) || streetBarrels.includes(ground)) {
      sfx("thunk", x, ground.y1 / K, 0.45);
    }
  }

  // Assis sur les marches : on s'y pose tout seul en y restant un moment sans bouger.
  const stillSince = new Map();
  function stairsSit(person, t) {
    const body = person.body;
    const x = body.x / K;
    const lane = laneOf(body) / K;
    const onStairs = body.aisle && !body.hop && inStairs(x) && lane > PORCH.stepFront + 4 && lane < 982;
    const idle = !(body.k & (KEY.left | KEY.right | KEY.up | KEY.jump | KEY.down)) && Math.abs(body.vx) < 5 && Math.abs(body.vy) < 5;
    if (!onStairs || !idle) {
      stillSince.delete(person.id);
      if (body.sit && body.aisle && body.k & KEY.down) body.sit = false;
      return;
    }
    if (!stillSince.has(person.id)) stillSince.set(person.id, t);
    if (!body.sit && t - stillSince.get(person.id) > 1.4) {
      body.sit = true;
      if (person.isMe) say(`marche-${person.id}`, x, lane - 150, pick(["On voit toute la rue, d'ici.", "Le piano n'est pas si mal, de loin.", "Le bois est chaud."], person, t), t, { dur: 2 });
    }
  }

  const watch = A.watcher();
  const upHeld = new Map();
  const stepAt = new Map();
  const nearDoor = new Map();
  let myLane = null;
  // Sur le plancher, ↓ bute contre ce qui est posé devant (tonneaux, caisses, rampes) au lieu de passer à travers.
  function holdOnPorch(me) {
    const b = me?.body;
    if (!b?.aisle || b.hop) { myLane = null; return; }
    const x = b.x / K;
    const edge = porchFront(x) + 1;
    if (myLane !== null && myLane <= edge && b.y / K > edge && barred(x)) {
      b.y = b.prevY = b.lane = P(edge - 1);
      b.vy = 0;
    }
    // Là où le plancher remonte, on remonte avec lui en le longeant.
    if (x > 1216 && inPorch(x) && b.y / K <= edge) {
      const most = P(porchFront(x + 24));
      if (b.y > most) b.y = b.lane = most;
    }
    myLane = b.y / K;
  }
  function people(crowd, t) {
    holdOnPorch(crowd.find((p) => p.isMe));
    watch(crowd, {
      sit: (person, ground) => sitOn(person, ground, t),
      land: (person, ground) => {
        landedOn(person, ground, t);
        const b = person.body;
        if ((b.landSpeed || 0) > 500 && b.y / K > 900) puff("dust", b.x / K, b.y / K, t, { n: 6, spread: 36, up: 26, r: 9 });
      },
    });
    for (const person of crowd) {
      const body = person.body;
      const up = Boolean(body.k & KEY.up);
      if (up && !upHeld.get(person.id) && !body.hop) {
        if (atBalconyDoor(body)) useSpot(person, { id: "balcon" }, t);
        else {
          const spot = spotAt(body);
          if (spot) useSpot(person, spot, t);
        }
      } else if (up && !body.hop && spotAt(body)?.id === "escalier") useSpot(person, spotAt(body), t);
      upHeld.set(person.id, up);
      stairsSit(person, t);
      const x = body.x / K;
      const lane = laneOf(body) / K;
      // Se frotter aux battants les fait bouger, une fois par passage.
      const near = body.aisle && x > 945 && x < 1080 && lane < DOORWAY.back + 8;
      if (near && !nearDoor.get(person.id)) {
        window.KafRecits?.cue("armaville", "porte", person);
        swings.near = t;
        // Les battants répondent plus franchement à une arrivée lancée qu'à un pas tranquille.
        if (window.WorldMaps.desktop) swings.nearPower = 0.42 + Math.min(0.42, Math.hypot(body.vx, body.vy) / 420);
        sfx("grincement", 1012, 800, 0.35);
      }
      nearDoor.set(person.id, near);
      // La poussière des pas, sur la terre.
      const speed = Math.hypot(body.vx, body.vy * 1.4);
      if (body.aisle && !body.hop && speed > 40 && levelOf(x, lane) === "dirt" && t - (stepAt.get(person.id) ?? -9) > 0.18) {
        stepAt.set(person.id, t);
        const s = scaleAt(x, lane);
        puff("dust", x - Math.sign(body.vx || 0) * 8, lane, t, { n: 1, spread: 8, up: 14, r: 7 * s, vx: -body.vx * 0.1 });
      }
    }
  }

  // ---------- Ce qui bouge ----------
  let lampAngle = 0;
  const wind = (t) => 0.55 + 0.45 * Math.sin(t * 0.21) * Math.sin(t * 0.083 + 1);
  const LAMP = { x: 1504, y: 436, w: 60, h: 80, px: 1533, py: 438 };
  function lamp(c, t) {
    const image = art().lampe;
    if (!image) return;
    const age = t - fx.lamp;
    const hit = age >= 0 && age < 7 ? Math.sin(age * 5.4) * 0.42 * Math.exp(-age * 0.7) : 0;
    lampAngle = Math.sin(t * 1.5) * 0.05 * wind(t) + Math.sin(t * 0.41) * 0.018 + hit;
    c.save();
    c.translate(LAMP.px, LAMP.py);
    c.rotate(lampAngle);
    c.drawImage(image, LAMP.x - LAMP.px, LAMP.y - LAMP.py, LAMP.w, LAMP.h);
    c.restore();
  }
  // Le bout du bras du réverbère : la lumière tient compte du balancement.
  const lampSpot = () => ({ x: LAMP.px - Math.sin(lampAngle) * 62, y: LAMP.py + Math.cos(lampAngle) * 62 });

  // Les battants : quand ils bougent, on voit la salle derrière (sombre, chaude, le comptoir et ses bouteilles).
  const SWING = { x: 936, y: 720, w: 154, h: 126, left: 940, right: 1086, mid: 1013 };
  let room = null;
  function saloonRoom() {
    if (room) return room;
    room = document.createElement("canvas");
    room.width = SWING.w * 2;
    room.height = SWING.h * 2;
    const c = room.getContext("2d");
    c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, SWING.h);
    g.addColorStop(0, "#3a1d10");
    g.addColorStop(0.6, "#5c2f18");
    g.addColorStop(1, "#28130a");
    c.fillStyle = g;
    c.fillRect(0, 0, SWING.w, SWING.h);
    // Le comptoir, tout au fond, et les bouteilles.
    c.fillStyle = "#7c4522";
    c.fillRect(0, 74, SWING.w, 24);
    c.strokeStyle = "#1c0f0a";
    c.lineWidth = 2;
    c.strokeRect(-2, 74, SWING.w + 4, 24);
    c.fillStyle = "#23120a";
    c.fillRect(0, 22, SWING.w, 4);
    const colors = ["#7a3d1c", "#3f6a42", "#b98a3a", "#5c2f68", "#7a3d1c", "#b98a3a"];
    for (let i = 0; i < 12; i += 1) {
      const x = 8 + i * 12;
      const h = 12 + (i * 37 % 7);
      c.fillStyle = colors[i % colors.length];
      c.beginPath();
      c.roundRect(x, 22 - h, 7, h, 2);
      c.fill();
      c.stroke();
    }
    // La lampe de la salle.
    glow(c, SWING.w / 2, 14, 74, 0.55, FLAME);
    return room;
  }
  function batwings(c, t) {
    const image = art().battants;
    if (!image) return;
    const a = doorAngle(t);
    if (Math.abs(a) < 0.015) return;
    c.drawImage(saloonRoom(), SWING.x, SWING.y, SWING.w, SWING.h);
    const sw = image.naturalWidth || image.width;
    const sh = image.naturalHeight || image.height;
    const midS = ((SWING.mid - SWING.x) / SWING.w) * sw;
    const open = Math.cos(a);
    const ink = (x, width) => {
      c.fillStyle = "rgba(20, 10, 6, .4)";
      c.fillRect(x, SWING.y + 2, width, SWING.h - 4);
    };
    // Vu de face, chaque battant se plie vers sa charnière ; le plus ouvert s'assombrit.
    const lw = (SWING.mid - SWING.x) * Math.abs(open);
    const rw = (SWING.x + SWING.w - SWING.mid) * Math.abs(open);
    c.drawImage(image, 0, 0, midS, sh, SWING.x, SWING.y, lw, SWING.h);
    ink(SWING.x, lw * (1 - Math.abs(open)));
    c.drawImage(image, midS, 0, sw - midS, sh, SWING.x + SWING.w - rw, SWING.y, rw, SWING.h);
    ink(SWING.x + SWING.w - rw * (1 - Math.abs(open)), rw * (1 - Math.abs(open)));
  }

  // Le coche : petit, tout au fond, caché derrière les maisons et les tonneaux quand il y passe.
  function coach(c, co, t) {
    const s = curve(co.y) * 1.1;
    c.save();
    // Il ne dépasse pas le coin du saloon ni le trottoir d'en face.
    c.beginPath();
    c.rect(1520, 640, 330, 240);
    c.clip();
    c.translate(co.x, co.y);
    c.scale(s * co.d, s);
    c.lineJoin = "round";
    c.lineCap = "round";
    c.strokeStyle = "#20120c";
    c.lineWidth = 3.5;
    // L'ombre.
    c.fillStyle = "rgba(70, 40, 18, .28)";
    c.beginPath();
    c.ellipse(-30, 2, 118, 8, 0, 0, TAU);
    c.fill();
    // Les chevaux, à l'avant.
    const gallop = t * 12;
    for (const [hx, phase, color] of [[104, 0, "#6d4023"], [62, 1.4, "#4f2d18"]]) {
      c.fillStyle = color;
      for (const [lx, lp] of [[-22, 0], [-14, 2.4], [14, 1.2], [22, 3.6]]) {
        const swing = Math.sin(gallop + phase + lp) * 11;
        c.beginPath();
        c.moveTo(hx + lx, -30);
        c.lineTo(hx + lx + swing, -2 - Math.max(0, Math.cos(gallop + phase + lp)) * 6);
        c.lineWidth = 6.5;
        c.strokeStyle = "#20120c";
        c.stroke();
        c.lineWidth = 3.5;
        c.strokeStyle = color;
        c.stroke();
      }
      c.strokeStyle = "#20120c";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(hx, -38 + Math.sin(gallop + phase) * 1.5, 30, 14, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(hx + 24, -44);
      c.lineTo(hx + 40, -66);
      c.lineTo(hx + 54, -60);
      c.lineTo(hx + 44, -44);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // La caisse rouge et ses vitres, sur ses ressorts.
    const bump = Math.sin(t * 9) * 1.6;
    c.lineWidth = 3.5;
    c.fillStyle = "#9c3b23";
    c.beginPath();
    c.moveTo(-82, -30 + bump);
    c.lineTo(-92, -82 + bump);
    c.lineTo(-20, -90 + bump);
    c.lineTo(4, -82 + bump);
    c.lineTo(-4, -30 + bump);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#ffdf9c";
    c.fillRect(-72, -76 + bump, 22, 24);
    c.strokeRect(-72, -76 + bump, 22, 24);
    c.fillRect(-42, -76 + bump, 26, 24);
    c.strokeRect(-42, -76 + bump, 26, 24);
    c.fillStyle = "#e0b74a";
    c.fillRect(-82, -46 + bump, 80, 5);
    // Le cocher et son chapeau.
    c.fillStyle = "#2f3f58";
    c.beginPath();
    c.roundRect(4, -74 + bump, 16, 24, 4);
    c.fill();
    c.stroke();
    c.fillStyle = "#e9b98a";
    c.beginPath();
    c.arc(12, -82 + bump, 7, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = "#5a3a22";
    c.fillRect(1, -90 + bump, 22, 3);
    c.fillRect(6, -98 + bump, 12, 9);
    // Les roues qui tournent.
    for (const [wx, r] of [[-70, 24], [-8, 18]]) {
      c.save();
      c.translate(wx, -r);
      c.rotate(t * 12);
      c.fillStyle = "#c98b3a";
      c.lineWidth = 3.4;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
      c.lineWidth = 2.2;
      for (let i = 0; i < 6; i += 1) {
        c.rotate(TAU / 6);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, r);
        c.stroke();
      }
      c.restore();
    }
    c.restore();
  }

  function drawWeed(c, wd, w, t) {
    const s = curve(wd.lane);
    const hopAge = t - (weedHops.get(w.seed) ?? -9);
    const extra = hopAge >= 0 && hopAge < 0.8 ? Math.sin(hopAge / 0.8 * Math.PI) * 60 : 0;
    const y = wd.lane - (wd.bounce + extra) * s;
    c.fillStyle = "rgba(90, 50, 20, .22)";
    c.beginPath();
    c.ellipse(wd.x, wd.lane, w.r * s * 0.9, 4 * s, 0, 0, TAU);
    c.fill();
    window.Virevoltant?.draw(c, wd.x, y - w.r * s, w.r * s, wd.spin, w.seed);
  }

  // Les corbeaux, sur les corniches : ils picorent, et s'envolent quand on les dérange ; ils reviennent après.
  const CROWS = [[905, 160, 1, 0.9], [1062, 170, -1, 0.9], [1170, 186, -1, 0.75], [440, 190, 1, 0.8], [1516, 418, -1, 0.72], [1000, 292, 1, 0.75]];
  // Un corbeau (faune.js) : x, y, ses pattes.
  const CROW_LOOK = { body: "#2b2634", belly: "#4a4256", wing: "#221d2a", tail: "#1d1924", beak: "#5a5060", legs: "#3b3540", glossy: true, cheek: false };
  function crow(c, x, y, s, flap, t) {
    window.Faune.bird(c, x, y - 11.5 * s, { ...CROW_LOOK, t, size: s * 1.1, flying: flap, blink: (t * 0.37) % 1 < 0.04 ? 1 : 0 });
  }
  function crows(c, t) {
    const age = t - fx.crows;
    CROWS.forEach(([x, y, d, s], i) => {
      let dx = 0;
      let dy = 0;
      let flap = false;
      if (age >= 0 && age < 22) {
        flap = true;
        const side = i % 2 ? 1 : -1;
        const k = age < 10 ? (age - 0.1 * i) : Math.max(0, 22 - age) * 0.83;
        dx = side * Math.max(0, k) * 190;
        dy = -Math.max(0, k) * 120;
        if (age > 10 && age < 12) return;
      }
      const peck = !flap && Math.sin(t * 0.9 + i * 2.3) > 0.92 ? 3 : 0;
      c.save();
      c.translate(x + dx, y + dy + peck);
      c.scale(flap ? 1 : d, 1);
      crow(c, 0, 0, s, flap, t + i * 0.3);
      c.restore();
    });
  }

  // La chaleur qui fait onduler les mesas.
  const HAZE = [[0, 360, 186, 440], [1560, 550, 1880, 625]];
  function haze(c, t, day) {
    const image = art().decor;
    if (!image || day < 0.4) return;
    const s = (image.naturalWidth || image.width) / 2000;
    const amp = 1.6 * smooth(0.4, 0.9, day);
    for (const [x1, y1, x2, y2] of HAZE) {
      for (let y = y1; y < y2; y += 5) {
        const dx = Math.sin(t * 2.6 + y * 0.21) * amp * ((y - y1) / (y2 - y1) * 0.6 + 0.4);
        c.drawImage(image, x1 * s, y * s, (x2 - x1) * s, 5 * s, x1 + dx, y, x2 - x1, 5);
      }
    }
  }

  // Les notes qui sortent du saloon.
  function notes(c, t) {
    c.save();
    c.font = `700 20px ${Maps.SIGN}`;
    c.textAlign = "center";
    const phase = t % 9;
    for (let i = 0; i < 4; i += 1) {
      const a = phase - i * 0.9;
      if (a < 0 || a > 2.6) continue;
      c.globalAlpha = Math.min(1, a * 3, (2.6 - a) * 1.2) * 0.8;
      c.fillStyle = "#ffe6a0";
      c.fillText(i % 2 ? "♫" : "♪", 1012 + (i - 1.5) * 26 + Math.sin(a * 3 + i) * 10, 700 - a * 42);
    }
    c.restore();
  }

  let lastT = 0;
  let lastCrowd = [];
  let stage = null;
  let stageDt = 0;
  let lastShLine = null;
  let lastBarLine = null;
  let lastDrLap = null;
  let lastDrLand = null;
  let lastDrWalk = null;
  let lastPuffWind = 0;
  let lastSpur = 0;
  let lastHowl = null;
  let lastClang = null;
  const talked = new Map();
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    maskCtx().clearRect(0, 0, W, Maps.H || 720);
    const now = performance.now();
    const n = A.night();
    const day = 1 - n;
    people(crowd, t);

    // Le shérif.
    const sh = sheriffAt(t);
    if (sh) {
      const s = curve(sh.y);
      const d = sh.moving ? sh.d : -1;
      pose(SHERIFF, sh.moving, d, sh.moving ? 90 * s : 0, dt);
      where.set("sherif", { x: sh.x, y: sh.y, s, d });
      if (sh.moving && t - lastSpur > 0.62 && s > 0.5) {
        lastSpur = t;
        sfx("eperons", sh.x, sh.y, 0.35 * s);
        puff("dust", sh.x, sh.y, t, { n: 1, spread: 8, up: 12, r: 7 * s });
      }
      const key = sh.leg?.line ? `${sh.lap}-${sh.leg.id}` : null;
      if (key && key !== lastShLine) {
        lastShLine = key;
        say("sherif-pnj", sh.x, sh.y - 170 * s, SH_LINES[(sh.lap * 2 + sh.leg.id) % SH_LINES.length], t, { dur: 3 });
        sfx("chatter", sh.x, sh.y, 0.5);
      }
    } else where.delete("sherif");

    // Le tenancier.
    const bar = barmanAt(t);
    if (bar) {
      pose(BARMAN, bar.moving, bar.moving ? bar.d : -1, bar.moving ? 70 : 0, dt);
      where.set("tenancier", { x: bar.x, y: bar.y, s: PORCH_SCALE, d: bar.moving ? bar.d : -1, sweeping: !bar.moving && bar.leg?.line === "sweep" });
      if (!bar.moving && bar.leg?.line === "sweep") {
        if (Math.floor(t / 0.6) !== Math.floor((t - dt) / 0.6)) {
          puff("dust", bar.x - 40, bar.y + 4, t, { n: 2, spread: 22, up: 18, r: 6, vx: -30 });
          sfx("scrape", bar.x, bar.y, 0.12);
        }
        const key = `${bar.lap}-${bar.leg.id}`;
        if (key !== lastBarLine) {
          lastBarLine = key;
          say("tenancier", bar.x, bar.y - 150, BAR_LINES[(bar.lap + bar.leg.id) % BAR_LINES.length], t, { dur: 3 });
          sfx("chatter", bar.x, bar.y, 0.5);
        }
      }
    } else where.delete("tenancier");

    // L'ivrogne.
    const dr = drunkAt(t);
    if (dr) {
      const s = dr.state === "fly" ? curve(Math.max(950, dr.lane)) : curve(dr.lane);
      pose(DRUNK, dr.state === "walk", dr.d, dr.state === "walk" ? 50 : 0, dt);
      where.set("ivrogne", { x: dr.x, y: dr.lane - dr.lift, lane: dr.lane, s, d: dr.d, angle: dr.angle, state: dr.state });
      if (dr.lap !== lastDrLap) {
        lastDrLap = dr.lap;
        sfx("grincement", 1012, 800, 0.9);
        sfx("laugh", 1012, 800, 0.5);
        say("sortie", 1012, 690, ["ET NE REVIENS PAS !", "ON NE PAIE PAS EN KP D'OCCASION !", "DEHORS !"][dr.lap % 3], t, { dur: 2.4, big: true, color: "#ffd23e" });
      }
      if (dr.state === "down" && lastDrLand !== dr.lap) {
        lastDrLand = dr.lap;
        sfx("thunk", dr.x, dr.lane, 0.9);
        puff("dust", dr.x, dr.lane, t, { n: 10, spread: 70, up: 40, r: 12, life: 1.5 });
      }
      if (dr.state === "walk") {
        const slot = Math.floor(dr.walked / 6);
        if (`${dr.lap}-${slot}` !== lastDrWalk) {
          lastDrWalk = `${dr.lap}-${slot}`;
          say("ivrogne", dr.x, dr.lane - 165 * s, DR_LINES[(dr.lap + slot) % DR_LINES.length], t, { dur: 2.2 });
        }
      }
    } else where.delete("ivrogne");

    // Le vent soulève la poussière de la rue, de temps en temps.
    if (t - lastPuffWind > 1.3 && wind(t) > 0.72) {
      lastPuffWind = t;
      puff("dust", 1500 + rand(Math.floor(t)) * 480, 900 + rand(Math.floor(t) + 3) * 200, t, { n: 4, spread: 90, up: 12, r: 13, life: 2.2, vx: -130 });
    }
    // Les virevoltants sautent par-dessus qui ils croisent.
    WEEDS.forEach((w, i) => {
      const wd = weedAt(w, i, t);
      if (!wd) return;
      const hit = crowd.find((p) => p.body.aisle && Math.abs(p.body.x / K - wd.x) < 30 && Math.abs(laneOf(p.body) / K - wd.lane) < 24);
      if (hit && t - (weedHops.get(w.seed) ?? -9) > 1.2) {
        weedHops.set(w.seed, t);
        sfx("crunch", wd.x, wd.lane, 0.35);
      }
    });
    // Le forgeron tape, de l'autre côté de la grange, le jour.
    const clang = Math.floor(t / 7);
    if (clang !== lastClang) {
      if (lastClang !== null && day > 0.5 && !asleep("forgeron", t) && clang % 3 !== 0) {
        sfx("clink", 20, 780, 0.25);
        puff("spark", 8, 860, t, { n: 4, spread: 12, up: 70, r: 2.2, life: 0.4 });
      }
      lastClang = clang;
    }
    // Un coyote, la nuit.
    const howl = Math.floor(t / 26);
    if (howl !== lastHowl) {
      if (lastHowl !== null && n > 0.5) sfx("hurlement", 1700, 560, 0.5);
      lastHowl = howl;
    }

    bumps(crowd, t);
    onImage(ctx, (c) => {
      haze(c, t, day);
      crows(c, t);
      lamp(c, t);
      batwings(c, t);
      const co = coachAt(t);
      if (co) {
        coach(c, co, t);
        if (Math.floor(t * 8) !== Math.floor((t - dt) * 8) && co.x > 1530 && co.x < 1840) puff("dust", co.x - co.d * 40, co.y, t, { n: 2, spread: 16, up: 10, r: 8, vx: -co.d * 30 });
      }
    });
    stage = ctx;
    stageDt = dt;
  }

  function locals(t) {
    const list = [];
    for (const id of ["sherif", "tenancier", "ivrogne"]) {
      const w = where.get(id);
      if (w) list.push({ id, lane: w.lane ?? w.y, ...w });
    }
    WEEDS.forEach((w, i) => {
      const wd = weedAt(w, i, t);
      if (wd) list.push({ id: `weed${i}`, lane: wd.lane, x: wd.x, y: wd.lane, s: curve(wd.lane), weed: w, wd });
    });
    return list.sort((a, b) => a.lane - b.lane);
  }
  const inFront = (w, crowd) => crowd.some((p) => {
    const lane = laneOf(p.body) / K;
    return p.body.aisle && lane < w.lane - 2 && Math.abs(p.body.x / K - w.x) < 60;
  });
  function drawLocals(ctx, t, now, filter) {
    for (const w of locals(t)) {
      if (!filter(w)) continue;
      if (w.weed) { onImage(ctx, (c) => drawWeed(c, w.wd, w.weed, t)); continue; }
      const n = w.id === "sherif" ? SHERIFF : w.id === "tenancier" ? BARMAN : DRUNK;
      drawPerson(ctx, n, w.x, w.y, w.s, now, w.angle || 0);
      if (w.id !== "ivrogne") drawPerson(maskCtx(), n, w.x, w.y, w.s * 1.04, now);
      if (w.angle && Math.abs(w.angle) > 0.2) continue;
      const head = P(w.y) - topOf(n.person) * w.s;
      if (w.id === "sherif") {
        // Le chat est de profil : la tête est devant, le chapeau s'y pose ; l'étoile au collier. Assis, il est de face.
        const sit = n.person.body.sit;
        hat(ctx, P(w.x) + w.d * (sit ? 2 : 13) * w.s, head + (sit ? 11 : 17) * w.s, w.s, w.d, "#3a2a22", "#c79a3a");
        star(ctx, P(w.x) + w.d * (sit ? 2 : 4) * w.s, P(w.y) - 16 * w.s, w.s);
      }
      if (w.id === "tenancier" && w.sweeping) broom(ctx, P(w.x) + w.d * 20 * w.s, P(w.y) - 18 * w.s, w.s, w.d, Math.sin(t * 5));
    }
  }

  function bumps(crowd, t) {
    for (const person of crowd) {
      if (!person.body.aisle) continue;
      const lane = laneOf(person.body) / K;
      for (const id of ["sherif", "tenancier", "ivrogne"]) {
        const w = where.get(id);
        if (!w || Math.abs(w.x - person.body.x / K) > 30 || Math.abs((w.lane ?? w.y) - lane) > 16) continue;
        if (t - (talked.get(id) ?? -9) < 6) continue;
        talked.set(id, t);
        const lines = id === "sherif" ? ["Attention où tu marches.", "Tes papiers. Non, je plaisante. Je ne sais pas lire.", "Tu veux une cellule ?"]
          : id === "tenancier" ? ["Pousse-toi, je balaie.", "Tu as de la poussière sur toi. Bouge."]
          : ["T'es mon frère, toi. T'es mon frère.", "Hic. Pardon, madame.", "Y a deux toi."];
        say(id, w.x, (w.lane ?? w.y) - 170 * w.s, pick(lines, person, t), t, { dur: 2.4 });
        sfx("chatter", w.x, w.y, 0.7);
      }
    }
  }

  function drawPuffs(c, t, dt) {
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = t - p.at;
      if (age > p.life || age < -1) { puffs.splice(i, 1); continue; }
      if (age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - age / p.life;
      if (p.kind === "spark") {
        p.vy += 500 * dt;
        c.fillStyle = `rgba(255, 196, 90, ${k})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + age * 0.9);
      glow(c, p.x, p.y, r * 1.6, 0.45 * k, DUST);
    }
  }

  // ---------- Devant les personnages ----------
  // Chaque objet qui repasse devant qui est derrière lui a son propre détourage sur la planche devant.webp :
  // x, y, w, h sa place sur l'illustration ; sx, sy, sw, sh sa place sur la planche ; base, la profondeur de son pied.
  // La rampe de l'escalier extérieur n'est pas sur la planche : elle se découpe dans le décor lui-même, pièce par pièce (polys,
  // relevés sur l'illustration) : la main courante, le limon, et chaque barreau à part (entre eux, on voit qui monte).
  const railUnder = (x) => 795 - (x - 131) * 1.333;
  const stringerTop = (x) => 867 - (x - 123.5) * 1.27;
  const STAIR_RAIL = [
    [[126, 774], [306, 534], [306, 564], [126, 804]],
    [[121, 868], [306, 633], [306, 681], [124, 909]],
    ...[[140, 153], [158, 172], [182, 197], [208, 220], [233, 247], [259, 272], [283, 297]]
      .map(([a, b]) => [[a, railUnder(a) - 2], [b, railUnder(b) - 2], [b, stringerTop(b) + 3], [a, stringerTop(a) + 3]]),
  ];
  // La flèche de la gare, clouée sur le premier poteau de l'escalier : elle repasse devant avec lui.
  const GARE_SIGN = { x: 74, y: 834 };
  const COVERS = [
    { id: "rampe-escalier", base: 950, x: 118, y: 530, w: 192, h: 382, polys: STAIR_RAIL },
    // Sous la volée haute (les marches et le caisson en croisillons) : qui longe le porche par là passe derrière l'escalier,
    // pas à travers ; qui est sur les marches reste devant.
    { id: "dessous-escalier", base: 930, x: 213, y: 676, w: 95, h: 232, polys: [[[215, 795], [306, 681], [306, 906], [215, 906]]] },
    { id: "fleche-gare", base: 954, x: GARE_SIGN.x - 74, y: GARE_SIGN.y - 22, w: 132, h: 44, sign: true },
    { id: "poteau-escalier", base: 954, x: 97.66, y: 765.63, w: 35.94, h: 186.72, sx: 843, sy: 0, sw: 46, sh: 239 },
    { id: "poteau-1", base: 960, x: 298.44, y: 519.53, w: 82.03, h: 439.84, sx: 485, sy: 0, sw: 105, sh: 563 },
    { id: "poteau-2", base: 930, x: 445.31, y: 503.91, w: 127.34, h: 342.19, sx: 677, sy: 0, sw: 163, sh: 438 },
    { id: "poteau-3", base: 958, x: 715.63, y: 485.94, w: 142.97, h: 472.66, sx: 144, sy: 0, sw: 183, sh: 605 },
    { id: "poteau-balcon", base: 940, x: 1000.78, y: 495.31, w: 40.63, h: 96.88, sx: 1693, sy: 0, sw: 52, sh: 124 },
    { id: "poteau-4", base: 962, x: 1203.91, y: 504.69, w: 118.75, h: 457.03, sx: 330, sy: 0, sw: 152, sh: 585 },
    { id: "poteau-coin", base: 934, x: 1378.91, y: 540.63, w: 63.28, h: 392.97, sx: 593, sy: 0, sw: 81, sh: 503 },
    { id: "reverbere", base: 910, x: 1435.94, y: 403.91, w: 110.16, h: 505.47, sx: 0, sy: 0, sw: 141, sh: 647 },
    { id: "poutre", base: 940, x: 298.44, y: 585.94, w: 1174.22, h: 70.31, sx: 0, sy: 773, sw: 1503, sh: 90 },
    { id: "balcon-1", base: 940, x: 521.88, y: 503.91, w: 246.09, h: 92.97, sx: 161, sy: 650, sw: 315, sh: 119 },
    { id: "balcon-2", base: 940, x: 805.47, y: 503.91, w: 196.88, h: 86.72, sx: 1011, sy: 650, sw: 252, sh: 111 },
    { id: "balcon-3", base: 940, x: 1040.63, y: 513.28, w: 209.38, h: 88.28, sx: 740, sy: 650, sw: 268, sh: 113 },
    { id: "balcon-4", base: 940, x: 1286.72, y: 523.44, w: 118.75, h: 96.88, sx: 1748, sy: 0, sw: 152, sh: 124 },
    { id: "balcon-5", base: 940, x: 1427.34, y: 545.31, w: 36.72, h: 90.63, sx: 479, sy: 650, sw: 47, sh: 116 },
    { id: "porche-gauche", base: 930, x: 805.47, y: 814.84, w: 107.03, h: 98.44, sx: 1553, sy: 0, sw: 137, sh: 126 },
    { id: "porche-droite", base: 930, x: 1180.47, y: 816.41, w: 78.13, h: 89.06, sx: 637, sy: 650, sw: 100, sh: 114 },
    { id: "porche-angle", base: 930, x: 1286.72, y: 807.81, w: 123.44, h: 93.75, sx: 0, sy: 650, sw: 158, sh: 120 },
    { id: "rampe-gauche", base: 986, x: 908.59, y: 800, w: 54.69, h: 184.38, sx: 892, sy: 0, sw: 70, sh: 236 },
    { id: "rampe-droite", base: 982, x: 1152.34, y: 800, w: 67.97, h: 180.47, sx: 965, sy: 0, sw: 87, sh: 231 },
    { id: "tonneaux", base: 982, x: 408.59, y: 844.53, w: 171.88, h: 136.72, sx: 1055, sy: 0, sw: 220, sh: 175 },
    { id: "caisse-haute", base: 913, x: 661.72, y: 808.59, w: 104.69, h: 104.69, sx: 1416, sy: 0, sw: 134, sh: 134 },
    { id: "caisse-basse", base: 982, x: 619.53, y: 873.44, w: 105.47, h: 107.81, sx: 1278, sy: 0, sw: 135, sh: 138 },
    { id: "tonneau-rue-1", base: 860, x: 1514.84, y: 796.88, w: 50.78, h: 62.5, sx: 1786, sy: 773, sw: 65, sh: 80 },
    { id: "tonneau-rue-2", base: 852, x: 1835.16, y: 792.97, w: 43.75, h: 58.59, sx: 1854, sy: 773, sw: 56, sh: 75 },
    { id: "tonneau-rue-3", base: 904, x: 1944.53, y: 817.97, w: 55.47, h: 85.16, sx: 1266, sy: 650, sw: 71, sh: 109 },
    { id: "buisson-porche", base: 986, x: 744.53, y: 918.75, w: 97.66, h: 66.41, sx: 1506, sy: 773, sw: 125, sh: 85 },
    { id: "buisson-terre", base: 1060, x: 0, y: 972.66, w: 82.03, h: 89.84, sx: 529, sy: 650, sw: 105, sh: 115 },
    { id: "rochers-porche", base: 992, x: 807.03, y: 968.75, w: 57.03, h: 21.88, sx: 94, sy: 866, sw: 73, sh: 28 },
    { id: "rocher-1", base: 1076, x: 100, y: 1012.5, w: 116.41, h: 64.06, sx: 1634, sy: 773, sw: 149, sh: 82 },
    { id: "rocher-2", base: 1088, x: 71.88, y: 1058.59, w: 71.09, h: 30.47, sx: 0, sy: 866, sw: 91, sh: 39 },
    { id: "rocher-3", base: 1076, x: 206.25, y: 1040.63, w: 77.34, h: 35.94, sx: 1913, sy: 773, sw: 99, sh: 46 },
    { id: "rocher-4", base: 1055, x: 575.78, y: 1036.72, w: 25.78, h: 19.53, sx: 170, sy: 866, sw: 33, sh: 25 },
    { id: "rocher-5", base: 1102, x: 418.75, y: 1090.63, w: 36.72, h: 13.28, sx: 240, sy: 866, sw: 47, sh: 17 },
    { id: "cailloux", base: 964, x: 1337.5, y: 948.44, w: 24.22, h: 14.84, sx: 206, sy: 866, sw: 31, sh: 19 },
  ];
  // La profondeur de chacun : celle de ses pieds au sol, celle de la surface où il se tient ; en l'air, celle d'où il est parti.
  const depths = new Map();
  function depthOf(person) {
    const b = person.body;
    let depth = depths.get(person.id);
    if (b.aisle) depth = laneOf(b) / K;
    else if (b.ground) depth = b.ground.depth ?? 880;
    else if (depth === undefined) depth = (b.lane ?? P(950)) / K;
    depths.set(person.id, depth);
    return depth;
  }
  function figureOf(p) {
    const b = p.body;
    const x = b.x / K;
    const y = b.y / K;
    const s = b.aisle ? scaleAt(x, laneOf(b) / K) : airScale(x, y);
    return { x, lane: depthOf(p), top: y - topOf(p) * s * 1.15 / K, bottom: y + 8, half: 34 * s / K };
  }
  function localFigure(w) {
    const tall = w.weed ? w.weed.r * 2 : 190;
    return { x: w.x, lane: w.lane, top: (w.y ?? w.lane) - tall * w.s, bottom: (w.y ?? w.lane) + 8, half: (w.weed ? w.weed.r : 54) * w.s };
  }
  const crosses = (a, b) => a.x + a.half > b.x - b.half && a.x - a.half < b.x + b.half && a.bottom > b.top && a.top < b.bottom;
  const touches = (cv, f) => f.x + f.half > cv.x && f.x - f.half < cv.x + cv.w && f.bottom > cv.y && f.top < cv.y + cv.h;
  function clipTo(ctx, boxes) {
    ctx.beginPath();
    for (const f of boxes) ctx.rect(P(f.x - f.half), P(f.top), P(f.half * 2), P(f.bottom - f.top));
    ctx.clip();
  }
  // Ce qui repasse devant qui est derrière : les objets du décor, et le cactus de Noël, dont le pied décide de la même façon.
  // Sa boîte va de l'étoile aux paquets.
  function coverList() {
    const list = art().devant ? [...COVERS] : [];
    for (const tree of window.WorldNoel?.cactuses() || []) {
      const u = tree.h / 100;
      list.push({ tree, x: (tree.x - 62 * u) / K, y: (tree.y - 116 * u) / K, w: 124 * u / K, h: 122 * u / K, base: tree.y / K });
    }
    return list;
  }
  function paintCover(ctx, cv, t) {
    if (cv.tree) window.WorldNoel.repaintCactus(ctx, cv.tree, t, performance.now());
    else if (cv.sign) onImage(ctx, gareSign);
    else if (cv.polys) {
      const image = art().decor;
      if (!image) return;
      const s = (image.naturalWidth || image.width) / 2000;
      ctx.save();
      ctx.beginPath();
      for (const poly of cv.polys) {
        poly.forEach(([x, y], i) => (i ? ctx.lineTo(P(x), P(y)) : ctx.moveTo(P(x), P(y))));
        ctx.closePath();
      }
      ctx.clip();
      ctx.drawImage(image, cv.x * s, cv.y * s, cv.w * s, cv.h * s, P(cv.x), P(cv.y), P(cv.w), P(cv.h));
      ctx.restore();
    } else ctx.drawImage(art().devant, cv.sx, cv.sy, cv.sw, cv.sh, P(cv.x), P(cv.y), P(cv.w), P(cv.h));
  }
  // Les habitants : un objet ne se repeint que sur ceux qui sont derrière lui, jamais sur qui se tient devant.
  function coverLocals(ctx, group, others, t) {
    if (!group.length) return;
    const all = [...group, ...others];
    for (const cv of coverList()) {
      const near = all.filter((f) => touches(cv, f));
      const front = near.filter((f) => f.lane >= cv.base);
      const hidden = near.filter((f) => group.includes(f) && f.lane < cv.base && !front.some((g) => crosses(f, g)));
      if (!hidden.length) continue;
      ctx.save();
      clipTo(ctx, hidden);
      paintCover(ctx, cv, t);
      ctx.restore();
    }
  }
  // Le chapeau du récit partage les découpes du décor avec les personnages.
  function sceneHatCover(ctx, x, y, lane, t) {
    const figure = { x: x / K, lane: lane / K, top: (y - 29) / K, bottom: (y + 29) / K, half: 29 / K };
    coverLocals(ctx, [figure], [], t);
  }

  // Les joueurs, du fond vers l'avant : après chacun, les objets entre lui et le suivant repassent devant ceux déjà dessinés
  // (peopleOrder, afterPerson). Le soir, les joueurs ont leur calque : on les y efface, et le décor en dessous réapparaît.
  let drawn = [];
  function peopleOrder(crowd) {
    const t = lastT;
    const now = performance.now();
    const back = locals(t).filter((w) => !inFront(w, crowd));
    drawLocals(stage, t, now, (w) => !inFront(w, crowd));
    const co = coachAt(t);
    coverLocals(stage, [...back.map(localFigure), ...(co ? [{ x: co.x, lane: co.y, top: co.y - 60, bottom: co.y, half: 60 }] : [])], [], t);
    onImage(stage, (c) => {
      notes(c, t);
      drawPuffs(c, t, stageDt);
    });
    const sorted = crowd.map((person) => ({ person, figure: figureOf(person) }))
      .sort((a, b) => a.figure.lane - b.figure.lane || a.person.body.y - b.person.body.y || (a.person.isMe ? 1 : 0) - (b.person.isMe ? 1 : 0));
    drawn = sorted.map((entry) => entry.figure);
    crowd.splice(0, crowd.length, ...sorted.map((entry) => entry.person));
    return crowd;
  }
  function afterPerson(ctx, order) {
    const lane = drawn[order]?.lane;
    if (lane === undefined) return;
    const next = drawn[order + 1]?.lane ?? Infinity;
    if (next <= lane) return;
    const done = drawn.slice(0, order + 1);
    const items = coverList().filter((cv) => cv.base > lane && cv.base <= next && done.some((f) => touches(cv, f)));
    if (!items.length) return;
    ctx.save();
    if (ctx !== stage) ctx.globalCompositeOperation = "destination-out";
    clipTo(ctx, done);
    for (const cv of items) paintCover(ctx, cv, lastT);
    ctx.restore();
  }
  // Les habitants qui passent devant un joueur, et ce qui les cache à leur tour.
  function frontLocals(ctx, t, crowd) {
    drawLocals(ctx, t, performance.now(), (w) => inFront(w, crowd));
    coverLocals(ctx, locals(t).filter((w) => inFront(w, crowd)).map(localFigure), drawn, t);
  }

  // Les bulles et les flèches, au-dessus du voile de la nuit.
  function overlay(ctx, t) {
    const crowd = lastCrowd;
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground));
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b || b.hop || Math.abs(b.vx) > 30 || Math.abs(b.vy) > 30 || b.sit) return;
    if (b.aisle && spotAt(b)) A.chip(ctx, b.x, b.y - 96 * scaleAt(b.x / K, laneOf(b) / K) + Math.sin(t * 6) * 4, -1);
    else if (atBalconyDoor(b)) A.chip(ctx, b.x, b.y - 80 + Math.sin(t * 6) * 4, -1);
  }

  // ---------- La nuit ----------
  // Le soir, les fenêtres et les lanternes s'allument.
  // À minuit, quand la ville va dormir, les fenêtres s'éteignent ; les lanternes et le réverbère restent.
  const WALL_LANTERNS = [[885, 696, 1], [1148, 696, 1], [897, 442, 0.7], [1122, 446, 0.7], [1533, 636, 0.5]];
  const BIG_WINDOWS = [[490, 400, 70, 120], [625, 385, 85, 140], [790, 385, 85, 140], [1145, 395, 80, 130], [455, 690, 80, 132], [590, 690, 72, 132], [795, 690, 67, 132]];
  let mask = null;
  let lit = null;
  function maskCtx() {
    if (!mask) {
      mask = document.createElement("canvas");
      mask.width = W;
      mask.height = Maps.H || 720;
    }
    return mask.getContext("2d");
  }
  function light(ctx, t, sky) {
    const on = smooth(0.25, 0.65, 1 - sky.light);
    if (on < 0.01) {
      overlay(ctx, t);
      return;
    }
    const glass = art().vitres;
    const flick = 0.9 + 0.1 * Math.sin(t * 2.3) * Math.sin(t * 0.9);
    const awake = on * (1 - (window.WorldSky?.deepNight?.() ?? 0));
    if (glass && awake > 0.01) {
      // Sur un calque : le verre, puis le trou des personnages du lieu.
      if (!lit) {
        lit = document.createElement("canvas");
        lit.width = W;
        lit.height = Maps.H;
      }
      const l = lit.getContext("2d");
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.globalCompositeOperation = "source-over";
      l.clearRect(0, 0, lit.width, lit.height);
      l.drawImage(glass, 0, 0, W, Maps.H);
      l.globalCompositeOperation = "destination-out";
      l.drawImage(maskCtx().canvas, 0, 0);
      ctx.save();
      ctx.globalAlpha = awake * flick;
      ctx.drawImage(lit, 0, 0, W, Maps.H);
      ctx.restore();
    }
    onImage(ctx, (c) => {
      c.save();
      c.globalCompositeOperation = "lighter";
      for (const [x, y, w, h] of BIG_WINDOWS) glow(c, x + w / 2, y + h / 2, Math.max(w, h) * 0.9, 0.15 * awake * flick, WARM);
      for (const [x, y, k] of WALL_LANTERNS) {
        const f = 0.85 + 0.15 * Math.sin(t * 7 + x);
        glow(c, x, y, 110 * k, 0.5 * on * f * k, FLAME);
      }
      glow(c, 885, 900, 150, 0.32 * on, WARM, 0.28);
      glow(c, 1148, 900, 150, 0.32 * on, WARM, 0.28);
      // Le réverbère : sa flamme, et sa flaque sur la terre, qui suit le balancement.
      const spot = lampSpot();
      glow(c, spot.x, spot.y, 120, 0.6 * on, FLAME);
      glow(c, spot.x - (spot.x - 1533) * 8, 960, 220, 0.3 * on, FLAME, 0.26);
      // La lueur qui passe sous les battants.
      glow(c, 1012, 900, 130, 0.42 * on * flick, WARM, 0.4);
      c.restore();
    });
    overlay(ctx, t);
  }

  // ---------- Le ciel ----------
  const CLOUDS = [
    { x: 150, y: 150, s: 1, speed: 3, seed: 61 },
    { x: 760, y: 70, s: 0.6, speed: 2.1, seed: 67 },
    { x: 1120, y: 180, s: 0.85, speed: 3.5, seed: 71 },
  ];
  const VULTURES = [{ x: 1680, y: 250, r: 110, speed: 0.2, s: 0.9 }, { x: 1740, y: 190, r: 70, speed: -0.26, s: 0.7 }, { x: 180, y: 180, r: 80, speed: 0.17, s: 0.6 }];
  function animateSky(ctx, t) {
    const day = window.WorldSky?.state?.().light ?? 1;
    for (const cloud of CLOUDS) {
      const x = W + 200 - ((cloud.x + t * cloud.speed) % (W + 400));
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, fill: "#fff6ea", dark: "rgba(250, 196, 150, .45)", ink: "rgba(170, 110, 80, .45)" });
    }
    if (day < 0.3) return;
    onImage(ctx, (c) => {
      c.save();
      c.globalAlpha = smooth(0.3, 0.6, day);
      c.fillStyle = "#2a1e22";
      VULTURES.forEach((v, i) => {
        const a = t * v.speed + i * 2;
        const x = v.x + Math.cos(a) * v.r;
        const y = v.y + Math.sin(a) * v.r * 0.35;
        const tilt = Math.sin(a) * 0.25;
        const wing = 1 + Math.sin(t * 1.3 + i) * 0.12;
        c.save();
        c.translate(x, y);
        c.rotate(tilt);
        c.scale(v.s, v.s * wing);
        c.beginPath();
        c.moveTo(-30, -2);
        c.quadraticCurveTo(-16, -10, -4, -2);
        c.lineTo(0, 2);
        c.lineTo(4, -2);
        c.quadraticCurveTo(16, -10, 30, -2);
        c.quadraticCurveTo(14, -4, 2, 4);
        c.lineTo(-2, 4);
        c.quadraticCurveTo(-14, -4, -30, -2);
        c.fill();
        c.restore();
      });
      c.restore();
    });
  }

  // Une flèche de bois sur son piquet (ou clouée, sans piquet), vers une autre carte.
  function arrow(c, x, y, dir, text, size, seed, stake = 0) {
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    c.fillStyle = "#6a4426";
    c.strokeStyle = "#2a1a12";
    c.lineWidth = 3.5;
    if (stake) {
      c.fillRect(-5, 0, 10, stake);
      c.strokeRect(-5, 0, 10, stake);
    }
    c.rotate(dir * -0.03);
    c.scale(dir, 1);
    const half = 26 + text.length * size * 0.32;
    c.beginPath();
    c.moveTo(-half, -17);
    c.lineTo(half - 2, -17);
    c.lineTo(half + 18, 0);
    c.lineTo(half - 2, 17);
    c.lineTo(-half, 17);
    c.closePath();
    c.fillStyle = "#9a6438";
    c.fill();
    c.stroke();
    c.scale(dir, 1);
    Ink.signText(c, text, dir * -6, 0, { size, color: "#fff2c4", seed });
    c.restore();
  }

  // La gare : la flèche clouée sur le premier poteau de l'escalier, pointe à gauche ; deux clous dans la queue, sur le poteau.
  function gareSign(c) {
    arrow(c, GARE_SIGN.x, GARE_SIGN.y, -1, "GARE", 20, 91);
    c.fillStyle = "#2a1a12";
    for (const dy of [-8, 8]) {
      c.beginPath();
      c.arc(GARE_SIGN.x + 44, GARE_SIGN.y + dy, 2.4, 0, TAU);
      c.fill();
    }
  }
  // Le Dispensaire : le piquet a disparu, il ne reste que la planche, tombée dans la poussière. Elle est à plat (la terre
  // l'écrase en perspective), de travers, le bout arraché hérissé d'échardes ; la pointe montre toujours la droite.
  function fallenSign(c, x, y, text, size, seed) {
    const half = 26 + text.length * size * 0.32;
    const plank = () => {
      c.beginPath();
      c.moveTo(-half, -17);
      c.lineTo(half - 2, -17);
      c.lineTo(half + 18, 0);
      c.lineTo(half - 2, 17);
      c.lineTo(-half + 3, 17);
      // La cassure : des échardes, là où la planche tenait au piquet.
      c.lineTo(-half - 9, 12);
      c.lineTo(-half + 1, 7);
      c.lineTo(-half - 13, 1);
      c.lineTo(-half - 2, -4);
      c.lineTo(-half - 8, -11);
      c.closePath();
    };
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    c.lineCap = "round";
    // Son ombre dans la terre.
    c.fillStyle = "rgba(90, 50, 20, .26)";
    c.beginPath();
    c.ellipse(4, 9, half + 24, 15, -0.07, 0, TAU);
    c.fill();
    c.rotate(-0.07);
    c.scale(1, 0.64);
    c.strokeStyle = "#2a1a12";
    c.lineWidth = 3.5;
    // L'épaisseur de la planche, vue par la tranche.
    c.save();
    c.translate(0, 9);
    c.fillStyle = "#5a3820";
    plank();
    c.fill();
    c.stroke();
    c.restore();
    c.fillStyle = "#9a6438";
    plank();
    c.fill();
    c.stroke();
    // Une fente dans le bois, depuis la cassure.
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-half + 2, -9);
    c.lineTo(-half + 26, -11);
    c.stroke();
    Ink.signText(c, text, -4, 0, { size, color: "#fff2c4", seed });
    c.restore();
    // Un bout du piquet cassé, tombé à côté.
    c.save();
    c.translate(x - half - 34, y + 14);
    c.rotate(0.22);
    c.scale(1, 0.64);
    c.fillStyle = "#6a4426";
    c.strokeStyle = "#2a1a12";
    c.lineWidth = 3;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-26, -6);
    c.lineTo(20, -6);
    c.lineTo(25, -1);
    c.lineTo(19, 1);
    c.lineTo(26, 6);
    c.lineTo(-26, 6);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  function paintBack(ctx) {
    const image = art().decor;
    if (!image) {
      ctx.fillStyle = "#e9b46a";
      ctx.fillRect(0, P(800), W, Maps.H - P(800));
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
    onImage(ctx, (c) => {
      // Les flèches des deux bords : la gare, clouée sur le premier poteau de l'escalier ; le Dispensaire, tombé par terre.
      gareSign(c);
      fallenSign(c, 1836, 1050, "DISPENSAIRE", 19, 93);
    });
  }

  Maps.define({
    id: "armaville",
    name: "Armadillo",
    art: {
      decor: "/assets/monde/armaville/decor.webp?v=1",
      devant: "/assets/monde/armaville/devant.webp?v=2",
      lampe: "/assets/monde/armaville/lampe.webp?v=1",
      battants: "/assets/monde/armaville/battants.webp?v=1",
      vitres: "/assets/monde/armaville/vitres.webp?v=1",
    },
    spawn: { x: 40, y: 630, d: 1 },
    surfaces,
    climbs: [ZONE, BALCONY_DOOR],
    depth: (y, body) => (y === null ? airScale(body.x / K, body.y / K) : scaleAt(body.x / K, y / K)),
    sky: { colors: ["#3d8fe8", "#86c2f6", "#ffd6a6", "#ffeacc"], bottom: P(620) },
    returns: RETURNS,
    exits: [
      // Le bord gauche : l'allée de la gare d'Armadillo.
      { side: "left", to: "armagare", spawn: { x: 173, y: 416, d: -1 } },
      // Le bord droit : le bord droit du Dispensaire, en bas à droite de sa terre.
      { side: "right", to: "armadillo", spawn: { x: 1240, y: 612, d: -1 } },
      // Les portes (DOORS) : ces sorties ne jouent que pour qui vient de pousser la porte, si sa carte existe.
      ...Object.entries(DOORS).map(([id, door]) => ({
        side: "bottom", to: door.to, maskUp: id === "balcon",
        get spawn() { return door.spawn(); },
        get y() { return going === id ? -1e6 : 1e9; },
      })),
    ],
    paintSky() {},
    animateSky,
    paintBack,
    animate,
    peopleOrder,
    sceneHatCover,
    afterPerson,
    animateFront: frontLocals,
    // Le soir, le moteur repeint les persos par-dessus les lumières : un habitant qui passe devant eux les efface de ce calque-là,
    // sinon on les verrait à travers (les objets s'en sont occupés dans afterPerson).
    hideFront: (ctx, t) => frontLocals(ctx, t, lastCrowd),
    animateLight: light,
    leave() { going = null; },
  });
})();
