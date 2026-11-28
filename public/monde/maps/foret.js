/* La Forêt illustrée — à gauche de Kafville. Le décor est une illustration (assets/monde/foret/foret.webp) ;
   son ciel est découpé : le vrai ciel jour/nuit passe dans la trouée entre les arbres. Le code pose dessus
   les écritures (QG KOMMU, LES TOITS, KAFVILLE), le logo sur la porte de la cabane et les têtes du totem,
   puis tout ce qui bouge : la chouette dans le creux de l'arbre tordu, les champignons Keur Keur qui
   rebondissent, les grenouilles, les poissons du ruisseau, les rayons de soleil, les feuilles qui tombent,
   la brume, les lucioles qui brillent la nuit et la fenêtre de la cabane qui reste allumée.
   Chemins : échelle du tronc → plancher du QG → rambarde, toit ; petit champignon → grand champignon
   (rebond) → branche → plancher ; tronc couché au-dessus du ruisseau ; tronc de l'arbre tordu → branche
   basse, branche haute ; totem bloc par bloc → branche haute → liane.
   Ce qu'on peut y faire : s'asseoir (↓) au bord de la cabane, devant sa porte (on toque, quelqu'un répond),
   au bout des branches, sur le tronc couché (les poissons viennent voir), sur le rocher, en haut du totem
   et sur les deux flèches ; faire sauter les têtes du totem en montant dessus (les quatre d'affilée : la
   kommu te salue) ; enchaîner les rebonds sur les champignons ; crier en sautant de la liane ; déranger le
   la chouette ; faire fuir les poissons à la nage ; faire voler les pétales des marguerites ; danser avec les
   lucioles. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { near } = Props;
  const { W, H, IMG } = Maps;
  const { INK, terrain, ledge, vertical, seeded, pathOf, lerp } = Ink;
  const TAU = Math.PI * 2;
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const at = (points) => points.map(([x, y]) => [P(x), P(y)]);
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  // Les bouts d'un rebord compris entre x1 et x2 (coordonnées de l'image) deviennent un siège (↓ pour s'asseoir).
  const seats = (segments, x1, x2) => segments.map((s) => (s.x1 >= P(x1) - 1 && s.x2 <= P(x2) + 1 ? { ...s, seat: true } : s));

  // Le sol : la butte du QG, la berge, le fond du ruisseau, puis la remontée vers le totem.
  const land = terrain(at([
    [-50, 653], [0, 653], [50, 653], [100, 655], [150, 660], [200, 664], [250, 668], [300, 672], [350, 675], [400, 677],
    [450, 679], [500, 680], [550, 681], [600, 683], [640, 688], [668, 700], [684, 718], [692, 736], [700, 760], [710, 790],
    [725, 815], [745, 836], [775, 855], [820, 864], [870, 863], [905, 852], [935, 824], [960, 808], [975, 785], [985, 760],
    [990, 740], [997, 733], [1050, 729], [1100, 724], [1150, 724], [1200, 725], [1250, 724], [1300, 721], [1350, 717],
    [1400, 715], [1450, 711], [1500, 704], [1550, 692], [1600, 688], [1672, 687], [1720, 687],
  ]));
  const gy = land.heightAt;

  // Le ruisseau : de berge à berge, là où le sol passe sous la surface.
  const STREAM = { x1: 0, x2: 0, y: P(734), bottom: P(870) };
  { let x = P(600); while (gy(x) <= STREAM.y) x += 1; STREAM.x1 = x; }
  { let x = P(1100); while (gy(x) <= STREAM.y) x -= 1; STREAM.x2 = x; }
  const BROOK = [[STREAM.x1, STREAM.y], ...land.samples.filter(([x]) => x > STREAM.x1 && x < STREAM.x2).map(([x, y]) => [x, Math.max(STREAM.y, y)]), [STREAM.x2, STREAM.y]];

  // La cabane : plancher (bord gauche et devant la porte pour s'asseoir, haut de l'échelle au milieu),
  // rambarde du balcon, toit. La porte ronde est entre DOOR.x1 et DOOR.x2.
  const FLOOR_Y = 328;
  const DOOR = { x1: P(312), x2: P(374), x: P(343), y: P(279) };
  const DOORSTEP = span(330, 474, FLOOR_Y, { seat: true });
  const RAIL = span(402, 476, 290);
  const ROOF_L = at([[134, 226], [165, 202], [205, 172], [250, 140], [296, 126]]);
  const ROOF_R = at([[296, 126], [340, 136], [385, 160], [415, 196], [442, 228]]);
  const BRANCH = at([[346, 452], [372, 439], [410, 431], [450, 434], [490, 441], [536, 451]]);
  // Champignons Keur Keur : le chapeau (centre, bas du chapeau, demi-largeur, hauteur) sert au rebond dessiné.
  const MUSHROOMS = [
    { surface: span(466, 556, 546, { bounce: 1150 }), cap: { x: 510, y: 608, rx: 65, ry: 70 } },
    { surface: span(584, 638, 614, { bounce: 960 }), cap: { x: 610, y: 651, rx: 40, ry: 42 } },
  ];
  const LOG = at([[628, 690], [655, 682], [700, 679], [800, 681], [900, 686], [1000, 691], [1062, 697]]);
  const LOG_SEATS = seats(ledge(LOG), 690, 1010);
  const LOW = at([[1010, 534], [1050, 524], [1095, 519], [1130, 522], [1158, 530]]);
  const HIGH = at([[1190, 410], [1230, 398], [1280, 390], [1330, 389], [1366, 396]]);
  // Les blocs du totem, du bas vers le haut (gauche, droite, dessus) ; on s'assoit tout en haut.
  const TOTEM = [[1424, 1509, 653], [1407, 1488, 596], [1418, 1498, 538], [1407, 1475, 481]].map(([x1, x2, y], i) => span(x1, x2, y, i === 3 ? { seat: true } : {}));
  // La tête de chaque bloc (clé, centre, rayon), dans le même ordre.
  // Le rond de chaque bloc (x, y, r relevés sur l'anneau) et le cadrage du portrait : centre du visage et côté, en part de l'image.
  const FACES = [
    ["kafka", 1473.3, 681.9, 24, [0.44, 0.14, 0.3]],
    ["omega", 1445.2, 623.1, 22.3, [0.5, 0.39, 0.5]],
    ["fafanou", 1464.3, 565.3, 22.2, [0.57, 0.47, 0.85]],
    ["frc", 1445.3, 508.1, 21.8, [0.49, 0.47, 0.86]],
  ];
  const WINGS = [[1392, 482], [1495, 482]];
  // La chouette : ses pattes au fond du creux de l'arbre, et l'ouverture du creux (elle reste dedans).
  const OWL = { x: P(1133), y: P(484), hole: { x: P(1133), y: P(458.5), rx: P(20.5), ry: P(32) } };
  const WINDOW = [222, 244, 60, 56];
  // Les marguerites de l'image : on fait voler leurs pétales en passant dedans.
  const DAISIES = at([[166, 650], [348, 678], [1195, 717], [1316, 709], [1542, 682], [1636, 680]]);

  const surfaces = [
    ...land.surfaces,
    span(166, 212, FLOOR_Y, { seat: true }),       // bord du plancher, jambes dans le vide
    span(212, 245, FLOOR_Y, { keep: true }),       // la place de l'arrosoir du pommier (arrosoir.js) : ↓ le prend, sans faire tomber
    span(245, 330, FLOOR_Y),                       // haut de l'échelle
    DOORSTEP,
    RAIL,
    ...ledge(ROOF_L),
    ...ledge(ROOF_R),
    ...seats(ledge(BRANCH), 440, 540),
    ...MUSHROOMS.map((m) => m.surface),
    ...LOG_SEATS,
    ...seats(ledge(LOW), 1000, 1100),
    ...seats(ledge(HIGH), 1225, 1370),
    ...TOTEM,
    span(1248, 1282, 696, { seat: true }),         // rocher au pied de l'arbre tordu
    span(28, 106, 581, { seat: true }),            // flèche LES TOITS
    span(1566, 1628, 613, { seat: true }),         // flèche KAFVILLE
  ];

  const VINE = { x1: P(1316), x2: P(1338), y1: P(392), y2: gy(P(1327)) + 2 };
  const climbs = [
    { x1: P(245), x2: P(330), y1: P(FLOOR_Y), y2: gy(P(290)) + 2 },  // planches clouées sur le tronc du QG
    { x1: P(1160), x2: P(1215), y1: P(405), y2: gy(P(1190)) + 2 },   // tronc de l'arbre tordu
    VINE,
  ];

  // Le ciel se voit dans la trouée : un matin clair.
  const SKY = { colors: ["#4f9be0", "#8cc8f0", "#cdeedd", "#e6f6cf"], bottom: P(420) };

  // ---------- Décor fixe : l'illustration et ce qu'on écrit dessus ----------

  const decor = () => Maps.foret?.img?.decor || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;

  function paintBack(ctx) {
    seasonSync();
    const image = decor();
    if (!image) return;
    ctx.drawImage(image, 0, 0, W, H);
    Ink.signText(ctx, "QG KOMMU", P(297), P(185), { size: 15, color: "#ffd23e", seed: 69 });
    Ink.signText(ctx, "LES TOITS", P(64), P(603), { size: 11, color: "#f1e0ff", seed: 52, line: 2.6 });
    Ink.signText(ctx, "KAFVILLE", P(1601), P(627), { size: 12, color: "#fff3cf", seed: 51, line: 2.6 });
    medallion(ctx, IMG.kommu, DOOR.x, DOOR.y, P(19), 0.5);
  }

  // Une image ronde cerclée d'or (logo sur la porte, têtes du totem).
  function medallion(ctx, image, x, y, r, focus, crop) {
    if (!image) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    if (crop) {
      const side = crop[2] * image.height;
      ctx.drawImage(image, crop[0] * image.width - side / 2, crop[1] * image.height - side / 2, side, side, x - r, y - r, r * 2, r * 2);
    } else Maps.imageCover(ctx, image, x - r, y - r, r * 2, r * 2, focus);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r - 1.6, 0, TAU);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#ffd23e";
    ctx.stroke();
  }

  // ---------- Bulles et petites particules ----------

  // Ce que dit le décor (la porte, la chouette, le totem…), ou un joueur qui crie (follow : son corps).
  const talks = [];
  function say(t, text, x, y, { delay = 0, life = 2.6, follow = null } = {}) {
    talks.push({ text, x, y, at: t + delay, until: t + delay + life, follow });
  }

  function drawTalks(ctx, t) {
    for (let i = talks.length - 1; i >= 0; i -= 1) {
      const talk = talks[i];
      if (t > talk.until) { talks.splice(i, 1); continue; }
      if (t < talk.at) continue;
      const x = talk.follow ? talk.follow.x : talk.x;
      const y = talk.follow ? talk.follow.y - 104 : talk.y;
      bubble(ctx, talk.text, x, y, clamp((talk.until - t) * 3, 0, 1) * clamp((t - talk.at) * 8, 0, 1));
    }
  }

  function bubble(ctx, text, x, y, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 12px ${Art.FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const w = ctx.measureText(text).width + 14;
    const bx = clamp(x, w / 2 + 4, W - 4 - w / 2);
    Art.roundRect(ctx, bx - w / 2, y - 10, w, 20, 9);
    ctx.fillStyle = "rgba(255, 252, 246, .96)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(40, 30, 10, .6)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 9);
    ctx.lineTo(x, y + 15);
    ctx.lineTo(x + 5, y + 9);
    ctx.fillStyle = "rgba(255, 252, 246, .96)";
    ctx.fill();
    ctx.fillStyle = "#2a1d0e";
    ctx.fillText(text, bx, y + 0.5);
    ctx.restore();
  }

  // Cœurs des champignons, pétales des marguerites, feuilles de la liane, étincelles du totem, gouttes.
  const bits = [];
  function burst(kind, x, y, n, { up = 1, wide = 1 } = {}) {
    for (let i = 0; i < n; i += 1) {
      bits.push({
        kind, x: x + (Math.random() - 0.5) * 10 * wide, y,
        vx: (Math.random() - 0.5) * 90 * wide, vy: -(30 + Math.random() * 70) * up,
        life: 1, size: kind === "heart" ? 7 + Math.random() * 4 : 3 + Math.random() * 2, spin: Math.random() * TAU,
      });
    }
  }

  const FALL = { heart: 40, petal: 70, leaf: 50, spark: 30, drop: 700 };
  const FADE = { heart: 1.1, petal: 0.8, leaf: 0.6, spark: 1.4, drop: 1.6 };
  function drawBits(ctx, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const p = bits[i];
      p.life -= dt * FADE[p.kind];
      if (p.life <= 0) { bits.splice(i, 1); continue; }
      p.vy += FALL[p.kind] * dt;
      if (p.kind === "petal" || p.kind === "leaf") {
        p.vx *= 1 - dt * 1.5;
        p.vy = Math.min(p.vy, 40);
        p.x += Math.sin(t * 3 + p.spin) * 20 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.translate(p.x, p.y);
      if (p.kind === "heart") {
        Art.heart(ctx, 0, 0, p.size);
        ctx.fillStyle = "#ff5c8a";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#fff3f6";
        ctx.stroke();
      } else if (p.kind === "spark") {
        const r = p.size * (0.7 + 0.3 * Math.sin(t * 12 + p.spin));
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * TAU;
          const d = k % 2 ? r * 0.35 : r * 1.4;
          ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        ctx.fillStyle = "#ffe36b";
        ctx.fill();
      } else if (p.kind === "drop") {
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, TAU);
        ctx.fillStyle = "rgba(220, 245, 255, .9)";
        ctx.fill();
      } else {
        ctx.rotate(p.spin + t * 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * (p.kind === "leaf" ? 1.6 : 1), p.size * 0.55, 0, 0, TAU);
        ctx.fillStyle = p.kind === "leaf" ? "#7fc24a" : "#fffaf0";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = p.kind === "leaf" ? INK : "rgba(150, 120, 60, .6)";
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- Ce que font les joueurs ----------

  // Pour chaque corps : ce qu'il faisait à l'image d'avant (sol, rebond, grimpe), où il en est du totem…
  const memo = new WeakMap();
  const pops = [-9, -9, -9, -9];
  const daisyAt = DAISIES.map(() => -9);
  let doorAt = -9;
  const DOOR_LINES = ["Qui est là ?", "Mot de passe ?", "Réunion de la kommu, repasse plus tard.", "Y a personne.", "C'est pour quoi ?", "Chut, on est en live."];
  // La nuit (WorldSky.asleep), la kommu dort : on répond à moitié, ou pas du tout.
  const DOOR_NIGHT = ["Zzz…", "Mmh… quoi ?", "Chut, tout le monde dort.", "Repasse demain."];

  function watch(t, crowd) {
    for (const person of crowd) {
      const b = person.body;
      let seen = memo.get(b);
      if (!seen) {
        memo.set(b, { ground: b.ground, bounced: b.bounced, jumped: b.jumped, vine: false, leafAt: 0, combo: 0, lastBounce: -9, totem: 0, totemAt: -9, knocked: false });
        continue;
      }
      // Les blocs du totem : la tête saute ; les quatre dans l'ordre, sans traîner, et la kommu te salue.
      if (b.ground !== seen.ground && b.ground) {
        const i = TOTEM.indexOf(b.ground);
        if (i >= 0) {
          pops[i] = t;
          sfx(i === 3 ? "clong" : "pop", b.x, b.y);
          if (i === 0) seen.totem = 1;
          else if (i === seen.totem && t - seen.totemAt < 6) seen.totem += 1;
          else if (i !== seen.totem - 1) seen.totem = 0;
          seen.totemAt = t;
          if (seen.totem === 4) {
            seen.totem = 0;
            sfx("levelup", b.x, b.y);
            for (const [x, y] of WINGS) burst("spark", P(x), P(y), 8, { up: 1.4, wide: 1.6 });
            say(t, "La kommu te salue.", P(1441), P(440), { life: 3 });
          }
        }
      }
      seen.ground = b.ground;
      // Rebond sur un champignon : des cœurs ; cinq d'affilée, « Keur keur ! ».
      if (b.bounced !== seen.bounced) {
        seen.bounced = b.bounced;
        const mushroom = MUSHROOMS.find(({ surface }) => b.x > surface.x1 - 12 && b.x < surface.x2 + 12 && Math.abs(b.y - surface.y1) < 30);
        if (mushroom) {
          seen.combo = t - seen.lastBounce < 1.6 ? seen.combo + 1 : 1;
          seen.lastBounce = t;
          burst("heart", b.x, mushroom.surface.y1 - 6, 3, { wide: 0.8 });
          if (seen.combo === 5) {
            say(t, "Keur keur !", b.x, mushroom.surface.y1 - 30);
            burst("heart", b.x, mushroom.surface.y1 - 10, 10, { up: 1.6, wide: 2 });
          }
        }
      }
      // Assis devant la porte de la cabane : on toque, quelqu'un répond de l'intérieur.
      const atDoor = b.sit && b.ground === DOORSTEP && b.x > DOOR.x1 - 10 && b.x < DOOR.x2 + 10;
      if (atDoor && !seen.knocked) {
        sfx("thunk", DOOR.x, DOOR.y);
        if (t - doorAt > 4) say(t, pick(window.WorldSky?.asleep("kommu du QG", t) ? DOOR_NIGHT : DOOR_LINES), DOOR.x, DOOR.y - 38, { delay: 0.9 });
        doorAt = t;
      }
      seen.knocked = atDoor;
      // La liane : des feuilles tombent quand on y grimpe ; en sauter d'en haut, c'est crier.
      const onVine = b.climb && b.x >= VINE.x1 - 2 && b.x <= VINE.x2 + 2;
      if (onVine && b.vy && t - seen.leafAt > 0.35) {
        seen.leafAt = t;
        burst("leaf", b.x + (Math.random() - 0.5) * 16, b.y - 50, 1, { up: 0.2 });
      }
      if (seen.vine && !b.climb && b.jumped !== seen.jumped && b.vx && b.y < P(600)) {
        say(t, "Aaa-a-aaah !", b.x, b.y, { life: 1.6, follow: b });
        sfx("whoosh", b.x, b.y);
        burst("leaf", b.x, b.y - 40, 3);
      }
      seen.vine = onVine;
      seen.jumped = b.jumped;
      // Les marguerites : on passe dedans, les pétales volent.
      if (b.ground && Math.abs(b.vx) > 60) {
        DAISIES.forEach(([x, y], i) => {
          if (t - daisyAt[i] > 1.5 && Math.abs(b.x - x) < 12 && Math.abs(b.y - y) < 22) {
            daisyAt[i] = t;
            burst("petal", x, y - 6, 6);
          }
        });
      }
    }
  }

  // ---------- Ce qui bouge ----------

  let lastT = 0;
  let people = [];
  const flies = Array.from({ length: 16 }, (_, i) => {
    const random = seeded(200 + i);
    const x = 60 + random() * 1160;
    const y = 290 + random() * 210;
    return { x, y, home: [x, y], vx: 0, vy: 0, phase: random() * TAU };
  });
  const leaves = Array.from({ length: 9 }, (_, i) => ({ x: (i * 157) % W, y: -20 - i * 70, phase: i * 1.3, color: ["#e9b23a", "#ff8a3d", "#7fc24a"][i % 3] }));

  // Les grenouilles du ruisseau : une sur le tronc couché, une qui va et vient vers le petit champignon.
  const FROGS = [
    WorldFrogs.create({ spots: LOG.slice(2, 5), hat: "leaf", lines: ["l'eau est froide", "la chouette me regarde bizarre"] }),
    WorldFrogs.create({ spots: [[P(590), gy(P(590))], [P(611), P(614)], [P(440), gy(P(440))]], ground: gy, range: [P(420), P(640)], shirt: "#8a5cf0", face: 1, lines: ["boing", "le QG est en haut"] }),
  ];

  function animate(ctx, t, crowd) {
    seasonSync();
    if (noel) fairyAnim(ctx, t);
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    people = crowd;
    watch(t, crowd);
    rays(ctx, t);
    fishes(ctx, t, dt, crowd);
    mushroomCaps(ctx, t, crowd);
    totemFaces(ctx, t);
    owl(ctx, t, crowd);
    for (const frog of FROGS) {
      frog.update(dt, t, crowd);
      frog.draw(ctx, t);
    }
    fallingLeaves(ctx, t, dt);
    drawBits(ctx, t, dt);
  }

  // Rayons de soleil qui tombent de la trouée (ils respirent doucement, presque rien la nuit).
  function rays(ctx, t) {
    const light = window.WorldSky?.state().light ?? 1;
    if (light < 0.05) return;
    ctx.save();
    for (const [x, w, phase] of [[420, 50, 3.4], [560, 60, 0], [700, 90, 1.3], [840, 70, 2.1]]) {
      const alpha = (0.1 + Math.sin(t * 0.5 + phase) * 0.04) * light;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, 0);
      ctx.lineTo(x - 200 + w * 0.6, P(700));
      ctx.lineTo(x - 200 - w * 0.6, P(700));
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, 0, P(700), [[0, `rgba(255, 252, 215, ${alpha * 2})`], [1, "rgba(255, 252, 215, 0)"]]);
      ctx.fill();
    }
    ctx.restore();
  }

  // Les poissons du ruisseau : ils flânent, filent quand on nage près d'eux, viennent sous les pieds de
  // qui s'assoit sur le tronc couché, et sautent hors de l'eau de temps en temps.
  const FISH = ["#ff9f43", "#ff6b9a", "#ffd23e"].map((color, i) => ({ x: STREAM.x1 + 50 + i * 60, y: STREAM.y + 30, vx: 0, vy: 0, d: 1, phase: i * 2.1, color, jump: null, nextJump: 0 }));
  function fishes(ctx, t, dt, crowd) {
    const left = STREAM.x1 + 16;
    const right = STREAM.x2 - 16;
    const floor = (x) => Math.max(STREAM.y + 10, gy(x) - 10);
    FISH.forEach((f, i) => {
      if (!f.nextJump) f.nextJump = t + 6 + i * 5;
      if (f.jump) {
        const k = (t - f.jump.at) / 0.8;
        if (k < 1) {
          f.x = f.jump.x + f.jump.dx * k;
          f.y = STREAM.y + 4 - Math.sin(k * Math.PI) * 46;
          drawFish(ctx, f, t, 1, (k - 0.5) * 1.8 * f.d);
          return;
        }
        f.jump = null;
        f.y = STREAM.y + 14;
        burst("drop", f.x, STREAM.y, 5, { up: 2.6 });
        sfx("plop", f.x, STREAM.y);
      }
      let tx = lerp(left, right, 0.5 + 0.45 * Math.sin(t * 0.23 + f.phase));
      let ty = STREAM.y + 20 + 22 * (0.5 + 0.5 * Math.sin(t * 0.37 + f.phase * 2));
      let speed = 1;
      let scared = false;
      for (const person of crowd) {
        const b = person.body;
        if (b.sit && LOG_SEATS.includes(b.ground)) { tx = b.x + (i - 1) * 14; ty = STREAM.y + 12; }
        if (b.x > STREAM.x1 - 20 && b.x < STREAM.x2 + 20 && b.y > STREAM.y - 10 && Math.hypot(b.x - f.x, b.y - 20 - f.y) < 90) {
          tx = f.x + (Math.sign(f.x - b.x) || 1) * 140;
          ty = f.y + 24;
          speed = 3;
          scared = true;
        }
      }
      tx = clamp(tx, left, right);
      ty = clamp(ty, STREAM.y + 10, floor(tx));
      f.vx += ((tx - f.x) * 1.4 * speed - f.vx * 1.6) * dt;
      f.vy += ((ty - f.y) * 1.4 * speed - f.vy * 1.6) * dt;
      f.x = clamp(f.x + f.vx * dt, left, right);
      f.y = clamp(f.y + f.vy * dt, STREAM.y + 8, floor(f.x));
      if (Math.abs(f.vx) > 4) f.d = Math.sign(f.vx);
      if (t > f.nextJump && !scared && f.y < STREAM.y + 30) {
        f.nextJump = t + 9 + Math.random() * 12;
        const dx = f.d * 50;
        f.jump = { at: t, x: f.x, dx: f.x + dx > left && f.x + dx < right ? dx : -dx };
        f.d = Math.sign(f.jump.dx);
        burst("drop", f.x, STREAM.y, 5, { up: 2.6 });
        sfx("plop", f.x, STREAM.y);
      }
      drawFish(ctx, f, t, 0.78, f.vy * 0.004 * f.d);
    });
  }

  // Un poisson du ruisseau (faune.js) : sa queue bat plus fort quand il saute.
  function drawFish(ctx, f, t, alpha, tilt) {
    window.Faune.fish(ctx, f.x, f.y, { color: f.color, dir: f.d, tilt, size: 0.8, t, phase: f.phase, wag: Math.sin(t * 10 + f.phase) * (f.jump ? 0.6 : 0.3), alpha });
  }

  // Champignons Keur Keur : quand on rebondit dessus, le chapeau de l'image gonfle (les cœurs partent de
  // watch). Il ne fait que grandir depuis sa base : l'original reste caché dessous.
  let caps = null;
  function buildCaps(image) {
    const s = pixels(image);
    return MUSHROOMS.map(({ cap }) => {
      const w = cap.rx * 2 + 8;
      const h = cap.ry + 6;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d");
      g.scale(s, s);
      g.beginPath();
      g.ellipse(w / 2, h - 2, cap.rx, cap.ry, 0, Math.PI, TAU);
      g.closePath();
      g.clip();
      g.drawImage(image, (cap.x - w / 2) * s, (cap.y - h + 2) * s, w * s, h * s, 0, 0, w, h);
      return { canvas, w, h };
    });
  }

  function mushroomCaps(ctx, t, crowd) {
    const image = decor();
    if (image && !caps) caps = buildCaps(image);
    if (!caps) return;
    MUSHROOMS.forEach(({ surface, cap }, i) => {
      let pulse = 0;
      for (const person of crowd) {
        const b = person.body;
        const since = b.time - b.bounced;
        if (!b.bounced || since > 0.45 || b.x < surface.x1 - 12 || b.x > surface.x2 + 12 || b.y > surface.y1 + 30) continue;
        pulse = Math.max(pulse, Math.sin((since / 0.45) * Math.PI));
      }
      if (pulse <= 0) return;
      const { canvas, w, h } = caps[i];
      ctx.save();
      ctx.translate(P(cap.x), P(cap.y + 2));
      ctx.scale(1 + pulse * 0.14, 1 + pulse * 0.05);
      ctx.drawImage(canvas, -P(w) / 2, -P(h), P(w), P(h));
      ctx.restore();
    });
  }

  // Les têtes du totem, qui sautent quand on atterrit sur leur bloc.
  function totemFaces(ctx, t) {
    FACES.forEach(([key, x, y, r, crop], i) => {
      const u = (t - pops[i]) / 0.45;
      const s = u >= 0 && u < 1 ? 1 + 0.22 * Math.sin(u * Math.PI) : 1;
      ctx.save();
      ctx.translate(P(x), P(y) - (s - 1) * 10);
      ctx.scale(s, s);
      medallion(ctx, IMG[key], 0, 0, P(r), 0.5, crop);
      ctx.restore();
    });
  }

  // Chouette dans le creux de l'arbre. Le jour elle dort (yeux fermés, petits z) et se réveille à moitié,
  // l'œil mauvais, quand on approche ; la nuit elle veille, les yeux grands ouverts qui luisent. Elle suit
  // du regard le plus proche, penche la tête par curiosité, cligne, hulule en gonflant les plumes, et râle
  // en sortant les ailes du trou si on vient lui coller au nez. Ses yeux (pour la nuit) sont gardés dans owlEyes.
  const OWL_LINES = ["Hou ! C'est chez moi.", "Hou… tu m'as réveillée.", "Pas si près."];
  const OWL_BODY = "#a8703f";
  const OWL_SHADE = "#7d4d2a";
  const OWL_LIGHT = "#cf9559";
  const OWL_FACE = "#f1d6a6";
  const OWL_BELLY = "#e7c590";
  const OWL_BEAK = "#f2a33a";
  let owlTurn = 0;
  let owlTilt = 0;
  let owlLid = 1;
  let owlShut = 1;
  let owlDark = 0;
  let hootAt = -10;
  let grumpAt = -20;
  let tiltAt = 0;
  let tiltSide = 1;
  let owlEyes = [];
  function owl(ctx, t, crowd) {
    const { x, y, hole } = OWL;
    let target = null;
    let best = 320;
    for (const person of crowd) {
      const d = Math.hypot(person.body.x - x, person.body.y - 30 - (y - 31));
      if (d < best) { best = d; target = person; }
    }
    const night = owlDark > 0.5;
    const near = target && best < 140;
    const want = target ? clamp((target.body.x - x) / 120, -1, 1) : night ? Math.sin(t * 0.3) * 0.6 : 0;
    owlTurn += (want - owlTurn) * 0.08;
    if (target && best < 60 && t - grumpAt > 9) {
      grumpAt = t;
      hootAt = t;
      sfx("flap", x, y - 30);
      say(t, pick(OWL_LINES), x, y - 66);
    } else if (target && best < 110 && t - hootAt > 6) {
      hootAt = t;
      sfx("hoot", x, y - 30);
    }
    const grumpy = t - grumpAt < 2.4;
    // Paupières : 1 = fermées. Elles s'ouvrent vite et retombent lentement.
    const wantLid = grumpy ? 0.3 : night ? 0 : near ? (best < 80 ? 0.2 : 0.45) : 1;
    owlLid += (wantLid - owlLid) * (wantLid < owlLid ? 0.22 : 0.03);
    owlShut = owlLid < 0.8 && (t % 4.3) < 0.14 ? 1 : owlLid;
    if (owlLid < 0.5 && t - tiltAt > 7) { tiltAt = t; tiltSide = Math.random() < 0.5 ? -1 : 1; }
    const tiltWant = t - tiltAt < 1.3 && !grumpy ? tiltSide * 0.26 : 0;
    owlTilt += (tiltWant - owlTilt) * 0.12;
    const since = t - hootAt;
    const puff = since < 0.6 ? Math.sin((since / 0.6) * Math.PI) : 0;
    const breath = Math.sin(t * (owlLid > 0.9 ? 1.4 : 2.2));
    const flap = t - grumpAt < 1 ? Math.abs(Math.sin(t * 26)) : -1;
    const look = owlTurn * 2.5;
    const angle = owlTilt + owlTurn * 0.08;
    const headX = x + owlTurn * 2;
    const headY = y - 31 - puff * 1.5;
    owlEyes = [-1, 1].map((side) => {
      const ex = side * 5.4 + look;
      return [headX + ex * Math.cos(angle) - 0.5 * Math.sin(angle), headY + ex * Math.sin(angle) + 0.5 * Math.cos(angle)];
    });

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(hole.x, hole.y, hole.rx, hole.ry, 0, 0, TAU);
    ctx.clip();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + puff * 0.06, 1 + breath * 0.012 + puff * 0.04);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    owlBody(ctx, flap < 0);
    ctx.translate(owlTurn * 2, -31 - puff * 1.5);
    ctx.rotate(angle);
    owlHead(ctx, look, grumpy, puff);
    ctx.restore();
    // Le bord du trou fait de l'ombre sur le haut de la chouette.
    const shade = ctx.createLinearGradient(0, hole.y - hole.ry, 0, hole.y - hole.ry + 18);
    shade.addColorStop(0, "rgba(28, 12, 6, 0.6)");
    shade.addColorStop(1, "rgba(28, 12, 6, 0)");
    ctx.fillStyle = shade;
    ctx.fillRect(hole.x - hole.rx, hole.y - hole.ry, hole.rx * 2, 18);
    ctx.restore();

    // Ailes qui sortent du trou quand elle râle.
    if (flap >= 0) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(x + side * 10, y - 23);
        ctx.scale(side, 1);
        ctx.rotate(-(0.5 + flap * 0.8));
        owlWing(ctx, 1.25);
        ctx.restore();
      }
    }
    if (owlShut > 0.9 && !night) {
      // Elle dort : trois z qui montent.
      for (let i = 0; i < 3; i += 1) {
        const u = (t * 0.45 + i / 3) % 1;
        ctx.save();
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
        Ink.signText(ctx, "z", x + 12 + u * 14, y - 48 - u * 22, { size: 8 + u * 6, color: "#fff3cf", seed: 11 + i });
        ctx.restore();
      }
    }
    if (since < 1.6 && hootAt !== grumpAt) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1.6 - since) * 2);
      Ink.signText(ctx, "Hou ?", x + 28, y - 56 - since * 10, { size: 14, color: "#fff3cf", seed: 7 });
      ctx.restore();
    }
  }

  // Une aile, épaule en 0, plumes en festons en bas.
  function owlWing(ctx, size) {
    ctx.save();
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-5, 3, -6, 13, -2.5, 21);
    ctx.quadraticCurveTo(-1, 19, 0.5, 21.5);
    ctx.quadraticCurveTo(1.6, 19, 3, 20.5);
    ctx.bezierCurveTo(4, 12, 3.5, 4, 0, 0);
    ctx.closePath();
    ctx.fillStyle = OWL_SHADE;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2.5, 9);
    ctx.quadraticCurveTo(-0.5, 11, 1.8, 9);
    ctx.moveTo(-2.4, 14);
    ctx.quadraticCurveTo(-0.4, 16, 2.2, 14);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(20, 10, 5, 0.45)";
    ctx.stroke();
    ctx.restore();
  }

  function owlBody(ctx, folded) {
    const outline = () => {
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.bezierCurveTo(-14, -5, -14.5, -19, -10, -27);
      ctx.lineTo(10, -27);
      ctx.bezierCurveTo(14.5, -19, 14, -5, 8, 0);
      ctx.closePath();
    };
    outline();
    ctx.fillStyle = OWL_BODY;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = OWL_SHADE;
    ctx.beginPath();
    ctx.ellipse(12, -12, 7, 18, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = OWL_LIGHT;
    ctx.beginPath();
    ctx.ellipse(-10, -17, 2.4, 7, 0.15, 0, TAU);
    ctx.fill();
    // Ventre clair et ses plumes en chevrons.
    ctx.fillStyle = OWL_BELLY;
    ctx.beginPath();
    ctx.ellipse(0, -10.5, 7.4, 10.5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 50, 25, 0.5)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (const [cx, cy] of [[-3.5, -16], [0, -17.5], [3.5, -16], [-4.5, -11], [-1, -12], [2.5, -12], [5, -10.5], [-3, -6], [0.5, -6.5], [3.8, -5.5]]) {
      ctx.moveTo(cx - 1.3, cy - 0.8);
      ctx.lineTo(cx, cy + 0.4);
      ctx.lineTo(cx + 1.3, cy - 0.8);
    }
    ctx.stroke();
    ctx.restore();
    outline();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (folded) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 10.5, -23);
        ctx.scale(side, 1);
        ctx.rotate(-0.12);
        owlWing(ctx, 1);
        ctx.restore();
      }
    }
    // Pattes : trois griffes de chaque côté, accrochées au bord du trou.
    ctx.fillStyle = OWL_BEAK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    for (const side of [-1, 1]) {
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.ellipse(side * 4.2 + k * 1.7, 0.4, 1, 1.8, k * 0.25, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function owlHead(ctx, look, grumpy, puff) {
    // Aigrettes.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 9.5, -5);
      ctx.quadraticCurveTo(side * 14, -11, side * 12.5, -16);
      ctx.quadraticCurveTo(side * 11, -12.5, side * 9, -13);
      ctx.quadraticCurveTo(side * 7, -10, side * 4, -9);
      ctx.closePath();
      ctx.fillStyle = side > 0 ? OWL_SHADE : OWL_BODY;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 11, 0, 0, TAU);
    ctx.fillStyle = OWL_BODY;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = OWL_SHADE;
    ctx.beginPath();
    ctx.ellipse(13, 3, 6, 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = OWL_LIGHT;
    ctx.beginPath();
    ctx.ellipse(-9, -6, 3.5, 2, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 11, 0, 0, TAU);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Disque facial en cœur.
    ctx.beginPath();
    ctx.arc(look - 5.4, 0.8, 6.6, 0, TAU);
    ctx.arc(look + 5.4, 0.8, 6.6, 0, TAU);
    ctx.fillStyle = OWL_FACE;
    ctx.fill();
    for (const side of [-1, 1]) {
      const ex = side * 5.4 + look;
      const ey = 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ex, ey, 4.5, 0, TAU);
      const iris = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, 4.5);
      iris.addColorStop(0, "#ffe98a");
      iris.addColorStop(1, "#ffb22c");
      ctx.fillStyle = iris;
      ctx.fill();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(ex + owlTurn * 1.3, ey + 0.3, 2.3 + (1 - owlLid) * 0.4, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex - 1.4, ey - 1.5, 1, 0, TAU);
      ctx.fillStyle = "#fff";
      ctx.fill();
      // Paupière : tombe du haut, en biais vers le bec quand elle est fâchée.
      if (owlShut > 0.02) {
        const drop = -5 + 10 * owlShut;
        ctx.translate(ex, ey);
        ctx.rotate(grumpy ? side * -0.4 : 0);
        ctx.fillStyle = OWL_BODY;
        ctx.fillRect(-6, -6, 12, drop + 6);
        ctx.beginPath();
        ctx.moveTo(-5, drop);
        ctx.quadraticCurveTo(0, drop + (owlShut > 0.95 ? 1.6 : 0.8), 5, drop);
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(ex, ey, 4.5, 0, TAU);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    if (grumpy) {
      ctx.beginPath();
      for (const side of [-1, 1]) {
        ctx.moveTo(look + side * 10, -6.5);
        ctx.lineTo(look + side * 2.2, -3.2);
      }
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    // Bec crochu, qui s'ouvre quand elle hulule.
    const open = puff * 2.2;
    if (open > 0.1) {
      ctx.beginPath();
      ctx.moveTo(look - 1.4, 4.2);
      ctx.lineTo(look + 1.4, 4.2);
      ctx.lineTo(look, 5.6 + open);
      ctx.closePath();
      ctx.fillStyle = "#c47820";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(look - 2.2, 2.4);
    ctx.quadraticCurveTo(look, 1.4, look + 2.2, 2.4);
    ctx.quadraticCurveTo(look + 1.2, 5.2, look, 6.4);
    ctx.quadraticCurveTo(look - 1.2, 5.2, look - 2.2, 2.4);
    ctx.fillStyle = OWL_BEAK;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  function fallingLeaves(ctx, t, dt) {
    for (const leaf of leaves) {
      leaf.y += 32 * dt;
      leaf.x += Math.sin(t * 1.4 + leaf.phase) * 30 * dt + 8 * dt;
      if (leaf.y > gy(((leaf.x % W) + W) % W) - 4) { leaf.y = -20; leaf.x = Math.random() * W; }
      ctx.save();
      ctx.translate(((leaf.x % W) + W) % W, leaf.y);
      ctx.rotate(Math.sin(t * 2 + leaf.phase) * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 3, 0, 0, TAU);
      ctx.fillStyle = leaf.color;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Devant les personnages : qui nage passe sous l'eau du dessin (on la recopie par-dessus ses jambes,
  // un peu transparente), les ronds et les éclaboussures, une brume légère au ras du sol, puis les bulles.
  const CLEAR = "rgba(0, 0, 0, 0)";
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    // L'arrosoir du pommier de Kafville : posé au bord du plancher de la cabane (pas sur le siège, pour que ↓
    // le prenne sans s'asseoir), à remplir dans la mare juste en dessous.
    window.WorldArrosoir?.frame(ctx, t, crowd, { map: "foret", rest: { x: P(229), y: P(FLOOR_Y), half: 16 }, pond: { x1: STREAM.x1, x2: STREAM.x2, y: STREAM.y } });
    const image = decor();
    if (image) {
      const brook = pathOf(BROOK);
      const s = pixels(image) / K;
      const h = STREAM.bottom - STREAM.y;
      for (const person of crowd) {
        const { x, y } = person.body;
        if (x < STREAM.x1 || x > STREAM.x2 || y <= STREAM.y + 2) continue;
        ctx.save();
        ctx.clip(brook);
        ctx.globalAlpha = 0.8;
        ctx.drawImage(image, (x - 36) * s, STREAM.y * s, 72 * s, h * s, x - 36, STREAM.y, 72, h);
        ctx.restore();
      }
    }
    Props.water(ctx, t, dt, crowd, STREAM, land.samples, { colors: [CLEAR, CLEAR], line: CLEAR, glints: 3 });
    for (let i = 0; i < 3; i += 1) {
      const x = ((t * (10 + i * 4) + i * 480) % (W + 600)) - 300;
      const y = P(680) + i * 16;
      const mist = ctx.createRadialGradient(x, y, 10, x, y, 260);
      mist.addColorStop(0, "rgba(255, 255, 245, .2)");
      mist.addColorStop(1, "rgba(255, 255, 245, 0)");
      ctx.fillStyle = mist;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.25);
      ctx.translate(-x, -y);
      ctx.fillRect(x - 260, y - 260, 520, 520);
      ctx.restore();
    }
    drawTalks(ctx, t);
  }

  // ---------- La nuit : la cabane allumée, les yeux de la chouette, les lucioles ----------

  // Les vitres jaunes de la fenêtre, découpées dans l'image : on les remet par-dessus le voile du soir.
  let glass = null;
  function buildGlass(image) {
    try {
      const s = pixels(image);
      const [x, y, w, h] = WINDOW;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * s, y * s, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const data = g.getImageData(0, 0, canvas.width, canvas.height);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) if (!(px[i] > 235 && px[i + 1] > 185)) px[i + 3] = 0;
      g.putImageData(data, 0, 0);
      return canvas;
    } catch {
      return false;
    }
  }

  function glow(ctx, x, y, r, alpha, [red, green, blue]) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${alpha})`);
    g.addColorStop(0.35, `rgba(${red}, ${green}, ${blue}, ${alpha * 0.4})`);
    g.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  let lightT = 0;
  function light(ctx, t, sky) {
    const dt = Math.min(0.1, Math.max(0, t - lightT));
    lightT = t;
    const dark = 1 - sky.light;
    owlDark = dark;
    const on = smooth(0.2, 0.6, dark);
    if (on > 0.01) {
      const image = decor();
      if (image && glass === null) glass = buildGlass(image);
      const [x, y, w, h] = WINDOW;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      glow(ctx, P(x + w / 2), P(y + h / 2), 46, 0.35 * on, [255, 200, 110]);
      // Quelqu'un vient de toquer : la porte s'entrouvre sur la lumière.
      const door = clamp(1 - (t - doorAt - 1) / 3, 0, 1);
      if (door > 0) glow(ctx, DOOR.x, DOOR.y, 40, 0.4 * on * door, [255, 190, 100]);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = on;
      if (glass) ctx.drawImage(glass, P(x), P(y), P(w), P(h));
      if (noel) fairyLights(ctx, t, on);
      // Les yeux de la chouette luisent dans le noir.
      const awake = 1 - owlShut;
      if (awake > 0.1) {
        for (const [ex, ey] of owlEyes) {
          glow(ctx, ex, ey, 8, 0.8 * on * awake, [255, 230, 110]);
          ctx.beginPath();
          ctx.arc(ex, ey, 2.2 * awake, 0, TAU);
          ctx.fillStyle = "#fff6b0";
          ctx.fill();
        }
      }
      ctx.restore();
    }
    fireflies(ctx, t, dt, 0.35 + 0.65 * smooth(0.1, 0.7, dark));
  }

  // Lucioles : flottent près de chez elles, viennent tourner autour de qui passe, et dansent en rond
  // autour de qui danse. Pâles le jour, elles brillent par-dessus le voile la nuit.
  function fireflies(ctx, t, dt, bright) {
    for (const f of flies) {
      const dancer = people.find((p) => p.body.dance && Math.hypot(p.body.x - f.x, p.body.y - 40 - f.y) < 300);
      const person = dancer || near(people, f.x, f.y, 150);
      const spin = dancer ? 3.6 : 2;
      const radius = dancer ? 48 : 36;
      const [tx, ty] = person
        ? [person.body.x + Math.cos(t * spin + f.phase) * radius, person.body.y - 44 + Math.sin(t * spin * 1.3 + f.phase) * radius * 0.7]
        : [f.home[0] + Math.sin(t * 0.7 + f.phase) * 40, f.home[1] + Math.cos(t * 0.9 + f.phase) * 24];
      f.vx += ((tx - f.x) * 2.2 - f.vx * 1.6) * dt;
      f.vy += ((ty - f.y) * 2.2 - f.vy * 1.6) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      // La luciole (faune.js) : son ventre luit plus fort la nuit, ses ailes vibrent.
      window.Faune.firefly(ctx, f.x, f.y, { t, size: 0.9, glow: 0.25 + 0.75 * bright, seed: f.phase });
    }
  }

  // ---------- Noël : la Forêt décorée, dessinée ----------
  // À Noël (Fete.season), la Forêt a son propre dessin (foret-noel.webp), calé au pixel près sur celui de l'année :
  // mêmes arbres, même cabane, même totem, avec des guirlandes lumineuses, des nœuds, des chaussettes pendues à la
  // branche et de la neige au sol. Toute la géométrie reste valable ; seule l'image change, en cours de route si
  // la saison change, et la nuit ses ampoules s'allument.
  const DECOR_SRC = "/assets/monde/foret/foret.webp?v=1";
  const NOEL_SRC = "/assets/monde/foret/foret-noel.webp?v=1";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /foret-noel/.test(image?.src || "");
  let noel = false;
  function setSeason(on) {
    if (on === noel) return;
    noel = on;
    // Ce qui est découpé dans l'image se refait sur la nouvelle.
    caps = null;
    glass = null;
    fairy = null;
  }
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = decor();
    setSeason(image ? isNoelImage(image) : want);
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const next = new Image();
    next.onload = () => {
      swapping = false;
      const map = Maps.foret;
      if (!map.img || wantNoel() !== want) return;
      map.img.decor = next;
      window.dispatchEvent(new Event("monde:repaint"));
    };
    next.onerror = () => {
      swapping = false;
      swapFailed = performance.now();
    };
    next.src = want ? NOEL_SRC : DECOR_SRC;
  }

  // La nuit, les ampoules blanc chaud des guirlandes percent le voile : leurs pixels, repris de l'image, repeints
  // par-dessus, et un petit halo qui scintille sur chacune. Pas sur le totem, les pieds des champignons ni les
  // marguerites (clairs aussi, mais pas des ampoules).
  const FAIRY_ZONES = [[0, 0, 1380, 720], [1380, 0, 292, 440], [1520, 440, 152, 280]];
  const FAIRY_SKIP = [[470, 560, 180, 140], [140, 640, 230, 80]];
  const FAIRY = (r, g, b) => r > 238 && g > 205 && b > 90 && b < 232 && r - b > 60;
  let fairy = null;
  function buildFairy(image) {
    const s = pixels(image);
    const pieces = [];
    const spots = [];
    for (const [x, y, w, h] of FAIRY_ZONES) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * s);
        canvas.height = Math.round(h * s);
        const g = canvas.getContext("2d", { willReadFrequently: true });
        g.drawImage(image, x * s, y * s, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        const data = g.getImageData(0, 0, canvas.width, canvas.height);
        const px = data.data;
        for (let j = 0; j < canvas.height; j += 1) {
          for (let i = 0; i < canvas.width; i += 1) {
            const k = (j * canvas.width + i) * 4;
            const ix = x + i / s;
            const iy = y + j / s;
            const skip = FAIRY_SKIP.some(([sx, sy, sw, sh]) => ix >= sx && ix < sx + sw && iy >= sy && iy < sy + sh);
            if (skip || !px[k + 3] || !FAIRY(px[k], px[k + 1], px[k + 2])) px[k + 3] = 0;
          }
        }
        g.putImageData(data, 0, 0);
        pieces.push({ canvas, x, y, w, h });
        const cell = Math.max(2, Math.round(8 * s));
        for (let cy = 0; cy < canvas.height; cy += cell) {
          for (let cx = 0; cx < canvas.width; cx += cell) {
            let n = 0;
            for (let j = cy; j < Math.min(canvas.height, cy + cell); j += 1) {
              for (let i = cx; i < Math.min(canvas.width, cx + cell); i += 1) if (px[(j * canvas.width + i) * 4 + 3]) n += 1;
            }
            if (n >= cell * cell * 0.2) spots.push({ x: P(x + (cx + cell / 2) / s), y: P(y + (cy + cell / 2) / s), i: spots.length });
          }
        }
      } catch {}
    }
    return { pieces, spots };
  }
  function fairyLights(ctx, t, on) {
    const image = decor();
    if (!image) return;
    fairy ||= buildFairy(image);
    fairy.front ||= fairy.pieces.map((piece) => ({ canvas: piece.canvas, x: P(piece.x), y: P(piece.y), w: P(piece.w), h: P(piece.h) }));
    fairy.anim ||= window.NoelDeco?.fairyBulbs(fairy.spots, P(8), W);
    window.NoelDeco?.fairyFront(ctx, fairy.anim, fairy.front, on, on);
  }
  // Derrière les joueurs, les guirlandes vivent de jour comme de nuit (NoelDeco.fairy : le programme du boîtier,
  // les ampoules qui s'éteignent et qui brillent) ; le soir, fairyLights les rallume par-dessus la pénombre.
  function fairyAnim(ctx, t) {
    const image = decor();
    if (!image || !window.NoelDeco) return;
    fairy ||= buildFairy(image);
    fairy.anim ||= window.NoelDeco.fairyBulbs(fairy.spots, P(8), W);
    window.NoelDeco.fairy(ctx, fairy.anim, t, 0, 2);
  }

  Maps.define({
    id: "foret",
    name: "La Forêt",
    spawn: { x: 960, y: gy(960) - 2 },
    surfaces,
    climbs,
    waters: [STREAM],
    exits: [
      { side: "left", to: "toits", spawn: { x: 1236, y: 531, d: -1 } },
      { side: "right", to: "kafville", spawn: { x: 44, y: 454, d: 1 } },
    ],
    sky: SKY,
    paintBack,
    animate,
    animateFront,
    animateLight: light,
  });
  // L'image, relue à chaque chargement : la forêt de l'année ou celle de Noël, selon la saison du moment.
  Object.defineProperty(Maps.foret, "art", { enumerable: true, configurable: true, get: () => ({ decor: wantNoel() ? NOEL_SRC : DECOR_SRC }) });
})();
