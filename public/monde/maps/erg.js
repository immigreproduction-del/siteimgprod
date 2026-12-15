/* Le Grand Erg — la suite de la grande rue, à droite de l'Oasis. Une traversée de sable, vaste et calme,
   dessinée sur une illustration (assets/monde/erg/erg.webp) dont le ciel est découpé : le vrai ciel de jour
   et de nuit passe derrière. Tout ce qui vit est posé par-dessus, sur l'horloge commune (le même désert pour
   tout le monde) :
   - le temps qu'il fait : des rafales qui soufflent le sable des crêtes, effacent les traces de pas et
     balancent le seau ; de temps en temps une tempête de sable, la même pour tous (annoncée par une bulle,
     ?tempete dans l'adresse la déclenche), qui fait tourner la flèche ;
   - au loin : la chaleur qui ondule sur l'horizon, une fausse oasis qui s'évapore quand on s'en approche
     (chacun son mirage), une caravane de chameaux sur la crête, deux vautours qui tournent très haut, et
     un reflet qui brille tout au bout, à droite ;
   - la nuit : des étoiles immenses et la Voie lactée, le froid (de la buée devant la bouche, sauf près du
     feu), le feu de camp abandonné qui flambe, la lanterne de la charrette, les fleurs des cactus qui
     s'ouvrent, le reflet de la lune au fond du puits, un fennec derrière le rocher, une chouette dans le
     tronc, une lueur rose dans la jarre enterrée ;
   - les bêtes : un vautour perché en haut de l'arbre mort (il s'envole quand on monte dans l'arbre et fait
     sa ronde de temps en temps), des lézards sur les pierres, un scarabée qui pousse sa boule.
   ↓ devant un objet (flèche jaune) :
   - le puits : le seau descend, plouf, écho, et remonte de l'eau (elle désaltère, une fois toutes les
     8 minutes), un objet ou rien ; ↓ debout sur la margelle : on crie dans le puits, il répond ;
   - la charrette : on fouille les tapis ; les jarres : on les secoue (attention au serpent) ;
   - la colonne : on la pousse, elle grince ; les cactus : on les serre dans ses bras (aïe) ;
   - le feu de camp (ou assis sur la bûche à côté) : on prend un bâton, on pique un chamallow au bout et on
     le fait griller au-dessus des flammes (doré, brun, puis il prend feu : ↓ pour souffler) ; ↓ encore : on
     le mange, en trois bouchées ; la vieille clé plantée dans le sable juste à droite : on tire dessus (elle
     ne vient pas) ;
   - l'arbre mort : on toque au tronc ; au-dessus de la jarre enterrée (en coupe sous le sol) : on tape ;
   - les reflets dans le sable (trois par jour, ailleurs chaque jour) : on creuse, trois coups, et on
     déterre quelque chose ;
   - la flèche SAHARA, qui fait un tour sur son poteau.
   Passer : on laisse des traces de pas que le vent efface. Atterrir : la colonne grince, la charrette
   craque, les tapis roulés font trampoline, l'arbre perd ses brindilles. La grande dune et la petite sont
   des toboggans.
   Chemins : sol → petite dune → bloc de gauche ; petite dune (toboggan) → bloc du bas → bloc du haut →
   grande dune → toboggan → treuil du puits ; dalle herbue → chapiteau de la colonne ; margelle → treuil ;
   charrette → tapis (rebond) → branches ; socle → branches de l'arbre → sa pointe.
   Le bord gauche mène à l'Oasis, le bord droit au Sahara (puis Armadillo).
   Entre la colonne et le puits, rien ne réagit : la place est gardée pour l'arrivée du train (stop). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const Physics = window.WorldPhysics;
  const { sparkle } = Props;
  const { W, H, SIGN } = Maps;
  const { INK, seeded, lerp } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const ease = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  // Ce qui est posé sur l'image se dessine directement en coordonnées de l'image (onImage).
  const K = W / 1672;
  const P = (v) => v * K;
  const at = (points) => points.map(([x, y]) => [P(x), P(y)]);
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const ledge = (points, extra = {}) => Ink.ledge(at(points)).map((s) => Object.assign(s, extra));
  const decor = () => Maps.erg?.img?.decor || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }
  const canvasOf = (w, h) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    return canvas;
  };

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Le sol : le haut du sable de devant, d'un bord à l'autre (il rejoint celui de l'Oasis à gauche).
  const GROUND = [[-50, 672], [0, 672], [40, 680], [100, 691], [150, 701], [200, 712], [250, 721], [300, 725], [350, 721], [400, 712], [450, 703], [500, 699], [560, 700], [600, 705], [650, 708], [700, 712], [760, 715], [820, 714], [870, 709], [920, 709], [960, 713], [1000, 718], [1040, 716], [1080, 711], [1120, 705], [1160, 700], [1200, 696], [1250, 693], [1300, 700], [1350, 707], [1400, 709], [1450, 704], [1500, 698], [1550, 696], [1600, 697], [1672, 698], [1720, 698]];
  const land = Ink.terrain(at(GROUND));
  const gy = land.heightAt;
  const floorY = (x) => gy(P(x)) / K;

  // À gauche : les trois blocs de pierre rose (on ne passe pas au travers avec ↓), la petite dune (on la
  // monte par la gauche, son flanc droit est un toboggan qui dépose sur le bloc du bas) et la grande dune du
  // fond, qu'on rejoint par le bloc du haut : on monte jusqu'au sommet, puis tout son flanc droit glisse et
  // lance jusqu'au treuil du puits.
  const BLOCK_L = span(0, 70, 454, { keep: true });
  const BLOCK_M = span(242, 372, 452, { keep: true });
  const BLOCK_R = span(324, 452, 547, { keep: true });
  const NEAR_UP = ledge([[80, 541], [120, 530], [160, 516], [200, 504], [238, 497]]);
  const NEAR_SLIDE = ledge([[238, 497], [266, 505], [296, 526], [324, 546]], { slide: 1 });
  const BIG_UP = ledge([[372, 456], [400, 449], [450, 423], [500, 398], [528, 390]]);
  const BIG_SLIDE = ledge([[528, 390], [560, 394], [600, 409], [650, 429], [700, 448], [740, 461], [780, 476], [820, 488], [860, 500], [884, 509]], { slide: 1 });
  const sceneRidgeSegments = [...BIG_UP, ...BIG_SLIDE];
  const sceneRidge = {
    left: BIG_UP[0].x1,
    crest: BIG_SLIDE[0].x1,
    heightAt(x) {
      for (const { x1, x2, y1, y2 } of sceneRidgeSegments) {
        if (x >= x1 && x <= x2) return y1 + (y2 - y1) * (x - x1) / (x2 - x1);
      }
      return BIG_UP[0].y1;
    },
  };
  // Au milieu : la dalle herbue tombée, la petite pierre rose devant la colonne, le chapiteau de la colonne.
  const SLAB = span(549, 604, 615, { keep: true });
  const STONE = span(614, 662, 674, { keep: true });
  const CAPITAL = ledge([[686, 501], [740, 508], [784, 516]]);
  // Le puits : la margelle (↓ dessus, on crie dedans) et la poutre du treuil.
  const RIM = span(902, 1002, 625, { keep: true });
  const BEAM = span(886, 1024, 541);
  // La charrette : le bord de la caisse, les tapis roulés (ils font trampoline), les deux jarres.
  const CART_TOP = ledge([[1052, 620], [1112, 610]]);
  const CARPETS = span(1116, 1194, 581, { bounce: 1000 });
  const JAR_A = span(1215, 1243, 641, { keep: true });
  const JAR_B = span(1252, 1278, 651, { keep: true });
  // L'arbre mort : son socle de pierre, la longue branche de gauche, celle du dessus, la petite d'en haut
  // (à côté de la pointe du vautour), la branche de droite.
  const PEDESTAL = span(1334, 1512, 614, { keep: true });
  const BRANCH_L = ledge([[1262, 521], [1300, 518], [1350, 517], [1400, 519], [1436, 526]]);
  const BRANCH_M = ledge([[1320, 465], [1360, 461], [1400, 460], [1428, 463]]);
  const BRANCH_TOP = span(1300, 1348, 427);
  const BRANCH_R = ledge([[1506, 538], [1536, 523], [1566, 514], [1592, 512]]);
  // La flèche du bord droit (on peut monter dessus).
  const SIGN_TOP = span(1583, 1638, 638);
  // Le feu de camp abandonné, devant le bloc du bas, et sa bûche (on s'y assoit avec ↓).
  const FIRE = { x: 330, y: floorY(330) };
  const LOG = span(262, 298, floorY(280) - 10, { seat: true });

  const surfaces = [
    ...land.surfaces,
    BLOCK_L, BLOCK_M, BLOCK_R,
    ...NEAR_UP, ...NEAR_SLIDE, ...BIG_UP, ...BIG_SLIDE,
    SLAB, STONE, ...CAPITAL,
    RIM, BEAM,
    ...CART_TOP, CARPETS, JAR_A, JAR_B,
    PEDESTAL, ...BRANCH_L, ...BRANCH_M, BRANCH_TOP, ...BRANCH_R,
    SIGN_TOP, LOG,
  ];
  const SANDY = new Set([...land.surfaces, ...NEAR_UP, ...NEAR_SLIDE, ...BIG_UP, ...BIG_SLIDE]);
  const TREE = new Set([...BRANCH_L, ...BRANCH_M, BRANCH_TOP, ...BRANCH_R]);

  // La place du train (la Gare choisit où il s'arrête) : entre la colonne et le puits, sur le sable plat.
  const TRAIN_STOP = { x1: P(745), x2: P(845), y: gy(P(795)) };

  // ---------- Petits outils ----------

  const KEY = Physics.KEY;
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  // Un tirage fixe pour un nombre (les mêmes tempêtes et rafales chez tout le monde).
  const frac = (n) => seeded(n)();
  // Les tirages d'un geste viennent de qui l'a fait et d'où : les mêmes partout.
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  // Un bruitage placé dans le décor (coordonnées de l'image).
  const sfx = (name, x, y, vol = 1) => window.WorldSound?.play(name, { x: P(x), y: P(y), vol });

  // Ce qui se passe un peu plus tard (le plouf au fond du puits, ce que le seau remonte).
  const pending = [];
  const later = (when, fn) => pending.push({ at: when, fn });
  function runLater(t) {
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      if (t >= pending[i].at) pending.splice(i, 1)[0].fn();
    }
  }

  // Halos de lumière : un dégradé par couleur, dessiné une fois sur un petit calque (Firefox n'aime pas qu'on
  // recrée des dégradés à chaque image), puis posé à la taille voulue.
  const halos = new Map();
  function halo([r, g, b]) {
    const key = `${r},${g},${b}`;
    let sprite = halos.get(key);
    if (!sprite) {
      sprite = canvasOf(64, 64);
      const c = sprite.getContext("2d");
      const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      gradient.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, .4)`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      c.fillStyle = gradient;
      c.fillRect(0, 0, 64, 64);
      halos.set(key, sprite);
    }
    return sprite;
  }
  function glow(c, x, y, r, alpha, color) {
    if (alpha <= 0.005) return;
    const before = c.globalAlpha;
    c.globalAlpha = before * Math.min(1, alpha);
    c.drawImage(halo(color), x - r, y - r, r * 2, r * 2);
    c.globalAlpha = before;
  }
  const FIRE_LIGHT = [255, 130, 50];
  const WARM_LIGHT = [255, 200, 110];
  const PINK_LIGHT = [255, 120, 200];
  const MOON_LIGHT = [210, 225, 255];
  const EYE_LIGHT = [255, 230, 120];

  // ---------- Le temps qu'il fait (horloge commune : le même vent pour tout le monde) ----------

  // Une tempête de sable de temps en temps : chaque tranche de 10 minutes en a une, un peu plus d'une fois sur
  // deux, à une heure tirée de la tranche elle-même. Elle monte en 12 s, souffle une minute et retombe.
  const FORCED_STORM = new URLSearchParams(location.search).has("tempete");
  const STORM = { every: 600, length: 84, rise: 12, fall: 20 };
  function storm(t) {
    if (FORCED_STORM) return 1;
    const n = Math.floor(t / STORM.every);
    if (frac(n * 7919 + 101) < 0.45) return 0;
    const start = n * STORM.every + 40 + frac(n * 104729 + 7) * (STORM.every - STORM.length - 80);
    const u = t - start;
    if (u < 0 || u > STORM.length) return 0;
    return smooth(0, STORM.rise, u) * (1 - smooth(STORM.length - STORM.fall, STORM.length, u));
  }
  // Les rafales : une toutes les 11 s à peu près (deux fois sur trois), qui monte vite et s'éteint.
  const GUST = 11;
  function gust(t) {
    const n = Math.floor(t / GUST);
    let g = 0;
    for (const k of [n - 1, n]) {
      if (frac(k * 31 + 5) < 0.33) continue;
      const u = t - (k * GUST + frac(k * 57 + 3) * (GUST - 4));
      if (u < 0 || u > 6) continue;
      g = Math.max(g, smooth(0, 0.7, u) * Math.exp(-Math.max(0, u - 0.7) * 1.1) * (0.55 + 0.45 * frac(k * 13 + 1)));
    }
    return g;
  }
  // Le vent vient de la droite (de là où l'on ne peut pas encore aller) : tout ce qu'il emporte file vers la
  // gauche. sound.js le lit aussi, pour faire enfler le souffle de l'ambiance.
  function weather(t) {
    const s = storm(t);
    const g = gust(t);
    return { storm: s, gust: g, wind: Math.min(1, 0.12 + 0.6 * g + s) };
  }
  let air = { storm: 0, gust: 0, wind: 0.12 };

  // ---------- Bulles de texte (coordonnées du monde), une par clé ----------

  const notes = new Map();
  function note(key, x, y, text, t, { big = false, color = "#7a5236", dur = 3, fade = 1 } = {}) {
    notes.set(key, { x, y, text, at: t, big, color, dur, fade });
  }
  function drawNotes(ctx, t) {
    for (const [key, n] of notes) {
      const age = t - n.at;
      if (age > n.dur) {
        notes.delete(key);
        continue;
      }
      if (age < 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, age * 6, (n.dur - age) * 3) * n.fade;
      ctx.font = n.big ? `800 17px ${SIGN}` : `500 12px ${Art.FONT}`;
      const w = ctx.measureText(n.text).width + (n.big ? 22 : 18);
      const h = n.big ? 28 : 22;
      const pop = n.big ? 1 + 0.25 * Math.max(0, 1 - age * 4) : 1;
      ctx.translate(clamp(n.x, w / 2 + 4, W - w / 2 - 4), Math.max(h / 2 + 4, n.y - h / 2));
      ctx.scale(pop, pop);
      Art.roundRect(ctx, -w / 2, -h / 2, w, h, n.big ? 12 : 9);
      ctx.fillStyle = n.big ? "rgba(44, 22, 18, .92)" : "rgba(255, 240, 218, .95)";
      ctx.fill();
      ctx.lineWidth = n.big ? 2.4 : 1.4;
      ctx.strokeStyle = n.color;
      ctx.stroke();
      ctx.fillStyle = n.big ? n.color : "#2e2018";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.text, 0, 1);
      ctx.restore();
    }
  }

  // ---------- Ce qui vole, tombe ou s'envole (coordonnées de l'image) ----------

  const bits = [];
  const BITS = {
    grain: { life: 1.5, gravity: 30, drag: 0.3 },     // le sable que le vent arrache aux crêtes
    sand: { life: 0.6, gravity: 640, drag: 1.4 },     // celui des pas, des glissades, de la pelle
    dust: { life: 0.9, gravity: -14, drag: 3 },
    smoke: { life: 2.8, gravity: -24, drag: 0.8 },
    spark: { life: 1.3, gravity: -70, drag: 1.1 },
    twig: { life: 1.7, gravity: 520, drag: 0.8 },
    pebble: { life: 1.3, gravity: 900, drag: 0.2 },
    spine: { life: 0.6, gravity: 260, drag: 2.2 },
    drop: { life: 0.8, gravity: 900, drag: 0.2 },
    crumb: { life: 0.8, gravity: 520, drag: 0.6 },   // les miettes de chamallow
  };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0, vx = 0 } = {}) {
    if (bits.length > 520) return;
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: vx + (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 8, size: 0.7 + Math.random() * 0.6,
      });
    }
  }
  function drawBits(c, t, dt) {
    const before = c.globalAlpha;
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const kind = BITS[b.kind];
      const age = t - b.at;
      if (age > kind.life || age < 0) {
        if (age >= 0) bits.splice(i, 1);
        continue;
      }
      b.vx *= Math.exp(-kind.drag * dt);
      b.vy = b.vy * Math.exp(-kind.drag * dt) + kind.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // La fumée et les grains suivent le vent.
      if (b.kind === "smoke") b.x -= air.wind * 26 * dt;
      c.globalAlpha = before * Math.min(1, (kind.life - age) * 2.5);
      switch (b.kind) {
        case "grain":
          c.fillStyle = b.size > 1 ? "#ffe2a8" : "#f2c47e";
          c.fillRect(b.x - 0.9, b.y - 0.9, 1.8, 1.8);
          break;
        case "sand":
          c.fillStyle = b.size > 1 ? "#f6d08f" : "#e9ad62";
          c.fillRect(b.x - 1.3, b.y - 1.3, 2.6, 2.6);
          break;
        case "dust":
          c.globalAlpha *= 0.5;
          c.fillStyle = "#f4d6a2";
          c.beginPath();
          c.arc(b.x, b.y, 2.4 + age * 10, 0, TAU);
          c.fill();
          break;
        case "smoke":
          c.globalAlpha *= 0.22 * Math.min(1, age * 3);
          c.fillStyle = "#d8cdd0";
          c.beginPath();
          c.arc(b.x, b.y, 2 + age * 4, 0, TAU);
          c.fill();
          break;
        case "spark":
          c.fillStyle = age < 0.45 ? "#fff3a6" : "#ff9a3a";
          c.fillRect(b.x - 1.1, b.y - 1.1, 2.2, 2.2);
          break;
        case "crumb":
          c.fillStyle = b.tint || "#fbe7c0";
          c.fillRect(b.x - 1, b.y - 1, 2, 2);
          break;
        case "drop":
          c.fillStyle = "#8fdcff";
          c.beginPath();
          c.arc(b.x, b.y, 1.7, 0, TAU);
          c.fill();
          break;
        case "pebble":
          c.fillStyle = "#c98a70";
          c.beginPath();
          c.arc(b.x, b.y, 2 * b.size, 0, TAU);
          c.fill();
          c.lineWidth = 0.8;
          c.strokeStyle = INK;
          c.stroke();
          break;
        case "spine":
          c.strokeStyle = "#fff6dc";
          c.lineWidth = 0.9;
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
          c.stroke();
          break;
        default: {
          // Une brindille qui tournoie en tombant.
          const a = b.spin * age;
          const dx = Math.cos(a) * 3.4 * b.size;
          const dy = Math.sin(a) * 3.4 * b.size;
          c.strokeStyle = "#6b3f22";
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(b.x - dx, b.y - dy);
          c.lineTo(b.x + dx, b.y + dy);
          c.stroke();
        }
      }
    }
    c.globalAlpha = before;
  }

  // ---------- Morceaux de l'image qui bougent ----------

  // Un objet découpé tel quel : son rectangle, ou l'ovale qu'il contient (round). null si l'image ne se lit pas.
  function cutPiece(image, { rect: [x, y, w, h], round = false }) {
    try {
      const s = pixels(image);
      const canvas = canvasOf(w * s, h * s);
      const g = canvas.getContext("2d");
      if (round) {
        g.beginPath();
        g.ellipse(canvas.width / 2, canvas.height / 2, canvas.width / 2, canvas.height / 2, 0, 0, TAU);
        g.clip();
      }
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, canvas.width, canvas.height);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }

  // Un objet qui doit vraiment bouger (le seau qui descend, la colonne qui penche, la flèche qui tourne) :
  // on garde ses pixels (sprite) et on fabrique ce qu'il y a derrière lui (patch), en reliant ligne par ligne
  // les couleurs prises juste à sa gauche et juste à sa droite (derrière, c'est du sable lisse). Sans contour
  // (shape), l'objet est ce qui s'écarte de ce fond. null si l'image ne se lit pas.
  function lift(image, [x, y, w, h], { shape = null, threshold = 48, grow = 2 } = {}) {
    try {
      const s = pixels(image);
      const pad = 3;
      const cw = Math.round((w + pad * 2) * s);
      const ch = Math.round(h * s);
      const work = canvasOf(cw, ch).getContext("2d", { willReadFrequently: true });
      work.drawImage(image, Math.round((x - pad) * s), Math.round(y * s), cw, ch, 0, 0, cw, ch);
      const px = work.getImageData(0, 0, cw, ch).data;
      const edge = Math.round(pad * s);
      const mean = (row, from, to) => {
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let col = from; col <= to; col += 1) {
          const i = (row * cw + col) * 4;
          if (px[i + 3] < 200) continue;
          r += px[i];
          g += px[i + 1];
          b += px[i + 2];
          n += 1;
        }
        return n ? [r / n, g / n, b / n] : null;
      };
      const bg = new Float32Array(cw * ch * 3);
      for (let row = 0; row < ch; row += 1) {
        const left = mean(row, 0, edge - 1);
        const right = mean(row, cw - edge, cw - 1);
        const from = left || right || [236, 176, 96];
        const to = right || from;
        for (let col = 0; col < cw; col += 1) {
          const k = col / (cw - 1);
          const j = (row * cw + col) * 3;
          bg[j] = lerp(from[0], to[0], k);
          bg[j + 1] = lerp(from[1], to[1], k);
          bg[j + 2] = lerp(from[2], to[2], k);
        }
      }
      let mask = new Uint8Array(cw * ch);
      if (shape) {
        const m = canvasOf(cw, ch).getContext("2d", { willReadFrequently: true });
        m.beginPath();
        shape.forEach(([sx, sy], i) => (i ? m.lineTo : m.moveTo).call(m, (sx - x + pad) * s, (sy - y) * s));
        m.closePath();
        m.fill();
        const inside = m.getImageData(0, 0, cw, ch).data;
        for (let i = 0; i < mask.length; i += 1) mask[i] = inside[i * 4 + 3] > 0 ? 1 : 0;
      } else {
        for (let i = 0; i < mask.length; i += 1) {
          const col = i % cw;
          if (col < edge || col >= cw - edge || px[i * 4 + 3] < 40) continue;
          const j = i * 3;
          const d = Math.abs(px[i * 4] - bg[j]) + Math.abs(px[i * 4 + 1] - bg[j + 1]) + Math.abs(px[i * 4 + 2] - bg[j + 2]);
          if (d > threshold) mask[i] = 1;
        }
      }
      // Un peu plus large que l'objet : son trait d'encre et ses bords adoucis partent avec lui.
      for (let pass = 0; pass < grow; pass += 1) {
        const next = mask.slice();
        for (let row = 0; row < ch; row += 1) {
          for (let col = 0; col < cw; col += 1) {
            const i = row * cw + col;
            if (mask[i]) continue;
            if ((col > 0 && mask[i - 1]) || (col < cw - 1 && mask[i + 1]) || (row > 0 && mask[i - cw]) || (row < ch - 1 && mask[i + cw])) next[i] = 1;
          }
        }
        mask = next;
      }
      const sprite = work.createImageData(cw, ch);
      const patch = work.createImageData(cw, ch);
      for (let i = 0; i < mask.length; i += 1) {
        if (!mask[i]) continue;
        const k = i * 4;
        sprite.data[k] = px[k];
        sprite.data[k + 1] = px[k + 1];
        sprite.data[k + 2] = px[k + 2];
        sprite.data[k + 3] = px[k + 3];
        patch.data[k] = bg[i * 3];
        patch.data[k + 1] = bg[i * 3 + 1];
        patch.data[k + 2] = bg[i * 3 + 2];
        patch.data[k + 3] = 255;
      }
      const toCanvas = (data) => {
        const canvas = canvasOf(cw, ch);
        canvas.getContext("2d").putImageData(data, 0, 0);
        return canvas;
      };
      return { sprite: toCanvas(sprite), patch: toCanvas(patch), x: x - pad, y, w: cw / s, h: ch / s };
    } catch {
      return null;
    }
  }
  // L'objet déplacé : le fond derrière lui bouche sa place dans l'image, puis on le pose où il est.
  function drawLifted(c, piece, move) {
    c.drawImage(piece.patch, piece.x, piece.y, piece.w, piece.h);
    c.save();
    move(c);
    c.drawImage(piece.sprite, piece.x, piece.y, piece.w, piece.h);
    c.restore();
  }

  // « Boing » : l'objet s'étire en hauteur, puis s'élargit, de moins en moins. Il ne rapetisse jamais et
  // reste ancré en bas : sa copie recouvre toujours l'original de l'image.
  const kicks = new Map();
  const kick = (key, t) => kicks.set(key, t);
  function boing(c, piece, key, t, amount = 0.2) {
    const age = t - (kicks.get(key) ?? -99);
    if (!piece || age < 0 || age >= 1.3) return;
    const e = Math.exp(-age * 3.6);
    const wave = Math.sin(age * 20);
    const ax = piece.x + piece.w / 2;
    const ay = piece.y + piece.h;
    c.save();
    c.translate(ax, ay);
    c.scale(1 + amount * 0.55 * Math.max(0, -wave) * e, 1 + amount * Math.max(0, wave) * e);
    c.translate(-ax, -ay);
    c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);
    c.restore();
  }

  // ---------- Ciel ----------

  const SKY = { colors: ["#3f86e6", "#8fc0f4", "#ffd2a0", "#ffe9c6"], bottom: P(545) };
  function paintSky() {}

  // Peu de nuages au-dessus du désert : deux, fins, qui filent vers la gauche avec le vent.
  const CLOUDS = [
    { x: 260, y: 92, s: 0.5, speed: 4, seed: 71 },
    { x: 900, y: 60, s: 0.66, speed: 2.6, seed: 77 },
  ];
  function animateSky(ctx, t) {
    const day = window.WorldSky?.state?.().light ?? 1;
    for (const cloud of CLOUDS) {
      const x = W + 160 - ((cloud.x + t * cloud.speed) % (W + 320));
      Ink.cloud(ctx, x, cloud.y, cloud.s, { seed: cloud.seed, fill: "#fff6ea", dark: "rgba(250, 186, 140, .45)", ink: "rgba(200, 120, 90, .4)" });
    }
    onImage(ctx, (c) => {
      farVultures(c, t, day);
      caravan(c, t);
      beyond(c, t);
    });
  }

  // Deux vautours très haut, qui tournent en rond sur l'air chaud (le jour).
  const FAR_BIRDS = [
    { x: 560, y: 150, r: 70, speed: 0.22, s: 0.6 },
    { x: 1130, y: 118, r: 50, speed: -0.17, s: 0.45 },
  ];
  function farVultures(c, t, day) {
    const alpha = smooth(0.3, 0.7, day) * (1 - air.storm);
    if (alpha < 0.02) return;
    c.save();
    c.globalAlpha = alpha * 0.7;
    c.strokeStyle = "#4a3048";
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const bird of FAR_BIRDS) {
      const a = t * bird.speed;
      const x = bird.x + Math.cos(a) * bird.r * 1.6;
      const y = bird.y + Math.sin(a) * bird.r * 0.4;
      const tilt = Math.sin(t * 1.1 + bird.x) * 1.6;
      const s = bird.s * 15;
      c.lineWidth = 2.4 * bird.s + 0.8;
      c.beginPath();
      c.moveTo(x - s, y - 2 - tilt);
      c.quadraticCurveTo(x - s * 0.45, y - s * 0.35, x, y);
      c.quadraticCurveTo(x + s * 0.45, y - s * 0.35, x + s, y - 2 + tilt);
      c.stroke();
    }
    c.restore();
  }

  // La caravane, tout au loin : elle arrive de la droite et marche sur la ligne des dunes lointaines
  // (derrière le décor : l'arbre et la mesa la cachent par endroits), puis disparaît derrière la grande
  // dune. Un passage toutes les 5 minutes, au même endroit pour tout le monde. Ses clochettes s'entendent à
  // peine. La nuit, le caravanier dort (WorldSky.asleep, tiré au départ de chaque passage) : pas de caravane.
  const CREST = [[1730, 487], [1650, 484], [1600, 489], [1550, 492], [1500, 494], [1460, 501], [1400, 506], [1340, 510], [1270, 516], [1200, 521], [1140, 527], [1100, 522], [1060, 508], [1020, 492], [980, 480], [940, 477], [900, 464], [860, 449], [820, 443], [780, 451], [740, 461], [690, 470], [620, 478]];
  const CREST_AT = [0];
  for (let i = 1; i < CREST.length; i += 1) CREST_AT.push(CREST_AT[i - 1] + Math.hypot(CREST[i][0] - CREST[i - 1][0], CREST[i][1] - CREST[i - 1][1]));
  const CREST_LENGTH = CREST_AT[CREST_AT.length - 1];
  function onCrest(s) {
    let i = 1;
    while (i < CREST_AT.length - 1 && CREST_AT[i] < s) i += 1;
    const k = clamp((s - CREST_AT[i - 1]) / (CREST_AT[i] - CREST_AT[i - 1]), 0, 1);
    return [lerp(CREST[i - 1][0], CREST[i][0], k), lerp(CREST[i - 1][1], CREST[i][1], k)];
  }
  const CARAVAN = { lap: 300, speed: 6.2 };
  const CARAVAN_TRAIN = [
    { kind: "man", gap: 0 },
    { kind: "camel", gap: 26, pack: "#c0607a" },
    { kind: "camel", gap: 60, pack: "#5f7fc4" },
    { kind: "camel", gap: 94, pack: "#d89a3c" },
    { kind: "camel", gap: 124, small: true },
  ];
  const CARAVAN_INK = "#7d557e";
  let bellAt = 0;
  function caravan(c, t) {
    const fade = 1 - air.storm;
    if (fade < 0.02) return;
    const lap = Math.floor(t / CARAVAN.lap);
    if (window.WorldSky?.asleep(`caravane${lap}`, lap * CARAVAN.lap)) return;
    const lead = (t % CARAVAN.lap) * CARAVAN.speed;
    let shown = null;
    c.save();
    c.globalAlpha = 0.62 * fade;
    c.fillStyle = CARAVAN_INK;
    c.strokeStyle = CARAVAN_INK;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const member of CARAVAN_TRAIN) {
      const s = lead - member.gap;
      if (s < 0 || s > CREST_LENGTH) continue;
      const [x, y] = onCrest(s);
      shown = x;
      const step = t * 3.1 + member.gap * 0.3;
      if (member.kind === "man") walker(c, x, y + 1, step);
      else camel(c, x, y + 1.5, step, member);
    }
    c.restore();
    if (shown !== null && t > bellAt) {
      bellAt = t + 6 + Math.random() * 5;
      window.WorldSound?.play("bell", { x: P(shown), vol: 0.05 * fade });
    }
  }
  // Un dromadaire en ombre chinoise, qui regarde à gauche : les pattes se croisent, la tête hoche.
  function camel(c, x, y, step, { small = false, pack }) {
    const s = small ? 0.78 : 1;
    c.save();
    c.translate(x, y - Math.abs(Math.sin(step)) * 0.8);
    c.scale(s, s);
    const swing = Math.sin(step) * 3.4;
    c.lineWidth = 2.1;
    c.beginPath();
    for (const [hx, side] of [[-8, 1], [7, -1]]) {
      c.moveTo(hx, -13);
      c.lineTo(hx + swing * side, 0);
      c.moveTo(hx + 2.5, -13);
      c.lineTo(hx + 2.5 - swing * side, 0);
    }
    c.stroke();
    c.beginPath();
    c.ellipse(0, -16, 12.5, 5.4, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(-7, -19);
    c.quadraticCurveTo(0, -31, 8, -19);
    c.closePath();
    c.fill();
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(12, -17);
    c.quadraticCurveTo(15, -14, 14, -9);
    c.stroke();
    const nod = Math.sin(step * 2) * 0.8;
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(-10, -17);
    c.quadraticCurveTo(-17, -17, -18.5, -26 + nod);
    c.stroke();
    c.beginPath();
    c.ellipse(-21, -27 + nod, 4, 2.4, -0.25, 0, TAU);
    c.fill();
    // La couverture de couleur sur la bosse (même délavée, on la devine).
    if (pack) {
      c.fillStyle = pack;
      c.globalAlpha *= 0.7;
      c.beginPath();
      c.moveTo(-6, -18);
      c.quadraticCurveTo(0, -26, 7, -18);
      c.lineTo(6, -13);
      c.lineTo(-5, -13);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  // Le chamelier, devant, avec son bâton.
  function walker(c, x, y, step) {
    const swing = Math.sin(step) * 2.6;
    c.save();
    c.translate(x, y);
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(-swing, 0);
    c.moveTo(0, -10);
    c.lineTo(swing, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(-3.6, -8);
    c.lineTo(3.6, -8);
    c.lineTo(2.4, -21);
    c.lineTo(-2.4, -21);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(0, -24, 3.3, 0, TAU);
    c.fill();
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-5, -21);
    c.lineTo(-7 + swing * 0.3, 1);
    c.stroke();
    c.restore();
  }

  // Tout au bout, à droite de la mesa : quelque chose brille de temps en temps, très loin (la cloche d'Armadillo).
  function beyond(c, t) {
    const k = (t % 7.3) / 7.3;
    const blink = k < 0.06 ? Math.sin((k / 0.06) * Math.PI) : 0;
    const pulse = blink * 0.8 * (1 - air.storm);
    if (pulse < 0.03) return;
    c.save();
    c.globalAlpha = pulse;
    sparkle(c, 1652, 476, 4 + 9 * pulse, "#fff6e0");
    c.restore();
  }

  // ---------- Au loin, par-dessus le décor : la chaleur et le mirage ----------

  // La chaleur ondule au-dessus de l'horizon : la bande des dunes lointaines (entre la colonne et l'arbre, là
  // où rien de proche ne passe) est redessinée par tranches qui glissent un peu de côté. En plein jour
  // seulement, plus fort quand le soleil est haut, pas dans la tempête.
  const HAZE = { x: 796, y: 436, w: 458, h: 100 };
  function hazeBand(image) {
    try {
      const s = pixels(image);
      const canvas = canvasOf(HAZE.w * s, HAZE.h * s);
      canvas.getContext("2d").drawImage(image, HAZE.x * s, HAZE.y * s, HAZE.w * s, HAZE.h * s, 0, 0, canvas.width, canvas.height);
      return canvas;
    } catch {
      return null;
    }
  }
  function heatHaze(c, t, strength) {
    const band = picked?.haze;
    if (!band || strength < 0.03) return;
    const { x, y, w, h } = HAZE;
    const ROW = 3;
    const scale = band.height / h;
    for (let r = 0; r < h; r += ROW) {
      const yy = y + r;
      const dx = (Math.sin(yy * 0.42 + t * 3.3) * 1.3 + Math.sin(yy * 0.13 - t * 1.9) * 0.9) * strength;
      c.drawImage(band, 0, r * scale, band.width, ROW * scale, x + dx, yy, w, ROW + 0.4);
    }
  }

  // Le mirage : sur l'horizon, une oasis qui n'existe pas (trois palmiers et une nappe d'eau, bleuis par la
  // chaleur) qui tremble. Quand on s'en approche, elle s'évapore en montant ; elle revient quand on s'éloigne.
  // Chacun le sien (il suit ma position à moi). Sur PC, une trace plus froide persiste de nuit.
  const MIRAGE = { x: 1166, y: 527 };
  const mirageReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let mirageArt = null;
  let mirageSeen = 1;
  function buildMirage() {
    const w = 190;
    const h = 80;
    const canvas = canvasOf(w * 2, h * 2);
    const g = canvas.getContext("2d");
    g.scale(2, 2);
    const base = h - 10;
    g.beginPath();
    g.ellipse(w / 2, base, 80, 7, 0, 0, TAU);
    g.fillStyle = "#9fd8ff";
    g.fill();
    g.beginPath();
    g.ellipse(w / 2, base - 1.5, 62, 3.2, 0, 0, TAU);
    g.fillStyle = "#e8f8ff";
    g.fill();
    for (const [x, lean, tall] of [[62, -0.2, 44], [97, 0.08, 57], [134, 0.26, 40]]) palm(g, x, base - 2, lean, tall);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(170, 210, 255, .42)";
    g.fillRect(0, 0, w, h);
    return { canvas, w, h, base };
  }
  function palm(g, x, y, lean, tall) {
    const tx = x + Math.sin(lean) * tall;
    const ty = y - Math.cos(lean) * tall;
    g.lineCap = "round";
    g.strokeStyle = "#3b6f6a";
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.sin(lean) * tall * 0.2, y - tall * 0.6, tx, ty);
    g.stroke();
    g.fillStyle = "#2f8f6a";
    for (let i = 0; i < 6; i += 1) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.55;
      const len = 22 + (i % 2) * 5;
      const ex = tx + Math.cos(a) * len;
      const ey = ty + Math.sin(a) * len * 0.6 + 6;
      g.beginPath();
      g.moveTo(tx, ty);
      g.quadraticCurveTo((tx + ex) / 2 + Math.cos(a - 1.2) * 7, (ty + ey) / 2 - 9, ex, ey);
      g.quadraticCurveTo((tx + ex) / 2, (ty + ey) / 2 - 1, tx, ty);
      g.fill();
    }
  }
  function mirage(c, t, day) {
    const still = Maps.desktop && (window.kafMotionReduced ?? mirageReduced?.matches);
    const phase = still ? 0 : t;
    const me = lastCrowd.find((p) => p.isMe);
    const far = me ? smooth(240, 620, Math.abs(me.body.x / K - MIRAGE.x)) : 1;
    mirageSeen = still ? far : mirageSeen + (far - mirageSeen) * 0.035;
    const night = Maps.desktop ? (1 - smooth(0.12, 0.61, day)) * .46 : 0;
    const alpha = (smooth(0.5, 0.85, day) + night) * mirageSeen * (1 - air.storm);
    if (alpha < 0.02) return;
    if (!mirageArt) mirageArt = buildMirage();
    const { canvas, w, h, base } = mirageArt;
    const left = MIRAGE.x - w / 2;
    const top = MIRAGE.y - base;
    const gone = 1 - mirageSeen;
    const shake = 1.4 + gone * 6;
    const ROW = 3;
    c.save();
    c.globalAlpha = alpha * (Maps.desktop ? .68 : .55);
    if (Maps.desktop) {
      c.translate(MIRAGE.x, MIRAGE.y);
      c.scale(1.33, 1.19);
      c.translate(-MIRAGE.x, -MIRAGE.y);
    }
    for (let y = 0; y < h; y += ROW) {
      const dx = Math.sin(y * 0.36 + phase * 4) * shake + Math.sin(y * 0.08 - phase * 1.4) * shake * 0.5;
      // En s'évaporant, le haut monte plus vite que le bas.
      const rise = gone * (h - y) * 0.35;
      c.drawImage(canvas, 0, (y / h) * canvas.height, canvas.width, (ROW / h) * canvas.height, left + dx, top + y - rise, w, ROW + 0.3);
    }
    // Les palmiers se reflètent dans la fausse nappe, à l'envers.
    c.globalAlpha = alpha * 0.18;
    for (let i = 0; i < 6; i += 1) {
      const y = i * 3;
      const dx = Math.sin(y * 0.5 + phase * 5) * shake * 1.6;
      c.save();
      c.translate(0, MIRAGE.y + 3 + y);
      c.scale(1, -1);
      c.drawImage(canvas, 0, ((base - y - 3) / h) * canvas.height, canvas.width, (3 / h) * canvas.height, left + dx, -3, w, 3.2);
      c.restore();
    }
    c.globalAlpha = alpha * 0.7;
    c.lineCap = "round";
    c.lineWidth = 1.5;
    for (let i = 0; i < 8; i += 1) {
      const y = MIRAGE.y - 2 + (i % 3) * 3;
      const x = MIRAGE.x - 66 + ((i * 41 + phase * (8 + (i % 4) * 3)) % 132);
      const len = 9 + ((i * 13) % 12);
      c.strokeStyle = i % 2 ? "rgba(255, 255, 255, .85)" : "rgba(170, 225, 255, .9)";
      c.beginPath();
      c.moveTo(x - len / 2, y);
      c.lineTo(x + len / 2, y);
      c.stroke();
    }
    c.restore();
  }

  // ---------- Décor fixe ----------

  let picked = null;
  function paintBack(ctx) {
    const image = decor();
    if (!image) {
      fallback(ctx);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    if (!picked) picked = readArt(image);
  }

  // Sans l'image (réseau coupé) : un sol tout simple, pour qu'on puisse quand même marcher.
  function fallback(ctx) {
    ctx.beginPath();
    land.samples.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(W + 40, H + 40);
    ctx.lineTo(-40, H + 40);
    ctx.closePath();
    ctx.fillStyle = "#f0b766";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#c97f3e";
    ctx.stroke();
  }

  // Ce que l'image donne une fois chargée : les objets qui bougent pour de vrai (seau, colonne, planche de la
  // flèche), ceux qui font boing (tapis, jarres, jarre enterrée), la roue, la bande de l'horizon.
  const BUCKET_RECT = [950, 556, 43, 61];
  const COLUMN_RECT = [646, 490, 150, 184];
  const COLUMN_SHAPE = [[680, 495], [701, 492], [789, 509], [794, 529], [779, 551], [768, 562], [743, 641], [730, 668], [700, 672], [650, 654], [646, 637], [672, 563], [670, 540], [672, 511]];
  const BOARD_RECT = [1579, 634, 86, 52];
  const CARPET_ART = { rect: [1074, 572, 132, 56] };
  const JAR_ART = [{ rect: [1209, 634, 40, 48] }, { rect: [1246, 644, 36, 52] }];
  const WHEEL = { rect: [1083, 635, 72, 72], round: true };
  const BURIED = { rect: [556, 836, 104, 82], round: true };
  const OLD_KEY = { rect: [380, 682, 50, 26] };
  function readArt(image) {
    const cut = (item) => cutPiece(image, item);
    return {
      bucket: lift(image, BUCKET_RECT),
      column: lift(image, COLUMN_RECT, { shape: COLUMN_SHAPE }),
      board: lift(image, BOARD_RECT),
      carpets: cut(CARPET_ART),
      jars: JAR_ART.map(cut),
      wheel: cut(WHEEL),
      buried: cut(BURIED),
      key: cut(OLD_KEY),
      haze: hazeBand(image),
    };
  }

  // ---------- Les objets du décor ----------

  // Le petit kit des trouvailles (seau, charrette, fouilles) : chacune tient dans une case d'environ 18 × 18,
  // centrée sur (x, y).
  function shape(c, fill, build, line = 1.3) {
    c.beginPath();
    build();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  }
  function drawItem(c, id, x, y, s = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.lineJoin = "round";
    c.lineCap = "round";
    switch (id) {
      case "rug":
        shape(c, "#c8465f", () => Art.roundRect(c, -10, -4.5, 20, 9, 4.5));
        c.strokeStyle = "#ffd36b";
        c.lineWidth = 1.2;
        c.beginPath();
        for (const sx of [-5, 0, 5]) {
          c.moveTo(sx, -4);
          c.lineTo(sx, 4);
        }
        c.stroke();
        shape(c, "#8f2f48", () => c.ellipse(-10, 0, 2.6, 4.5, 0, 0, TAU));
        break;
      case "slipper":
        shape(c, "#f0c23a", () => {
          c.moveTo(-9, 3);
          c.lineTo(-9, -1);
          c.quadraticCurveTo(-3, -5, 4, -3);
          c.quadraticCurveTo(9, -2, 10, -6);
          c.quadraticCurveTo(11, 0, 7, 3);
          c.closePath();
        });
        shape(c, "#c0607a", () => c.ellipse(-4, -1.5, 3.5, 1.4, -0.2, 0, TAU), 0.9);
        break;
      case "dates":
        for (const [dx, dy, a] of [[-4, 1, -0.4], [1, -1, 0.2], [5, 2, 0.7]]) shape(c, "#9b4f22", () => c.ellipse(dx, dy, 2.6, 4, a, 0, TAU), 1.1);
        c.fillStyle = "rgba(255, 210, 160, .7)";
        c.fillRect(-0.4, -3, 1.2, 2.2);
        break;
      case "hourglass":
        shape(c, "#bfe8ff", () => {
          c.moveTo(-5, -7);
          c.lineTo(5, -7);
          c.lineTo(0.8, 0);
          c.lineTo(5, 7);
          c.lineTo(-5, 7);
          c.lineTo(-0.8, 0);
          c.closePath();
        }, 1.1);
        // Le sable coule… vers le haut.
        c.fillStyle = "#f2b45a";
        c.beginPath();
        c.moveTo(-3.6, -6);
        c.lineTo(3.6, -6);
        c.lineTo(0, -2);
        c.closePath();
        c.fill();
        shape(c, "#8a5228", () => {
          c.rect(-7, -9, 14, 2.4);
          c.rect(-7, 6.6, 14, 2.4);
        }, 1);
        break;
      case "lamp":
        shape(c, "#e6b23a", () => {
          c.moveTo(-8, 1);
          c.quadraticCurveTo(-6, -5, 1, -4);
          c.lineTo(10, -6);
          c.lineTo(5, 0);
          c.quadraticCurveTo(2, 4, -6, 3);
          c.closePath();
        });
        shape(c, "#e6b23a", () => c.ellipse(-2, -5, 2.4, 1.3, 0, 0, TAU), 1);
        break;
      case "papers":
        shape(c, "#fff3d6", () => c.rect(-7, -8, 14, 16), 1.1);
        c.strokeStyle = "rgba(90, 60, 40, .6)";
        c.lineWidth = 0.9;
        c.beginPath();
        for (let i = 0; i < 4; i += 1) {
          c.moveTo(-4.5, -4.5 + i * 3.4);
          c.lineTo(4.5 - (i % 2) * 2, -4.5 + i * 3.4);
        }
        c.stroke();
        break;
      case "fossil":
        shape(c, "#d9c4ad", () => c.ellipse(0, 0, 10, 6.5, 0, 0, TAU));
        c.strokeStyle = "#6b5546";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-6, 0);
        c.lineTo(5, 0);
        for (const sx of [-3, -0.5, 2]) {
          c.moveTo(sx, -3);
          c.lineTo(sx + 1, 3);
        }
        c.moveTo(-6, 0);
        c.lineTo(-8.5, -2.5);
        c.moveTo(-6, 0);
        c.lineTo(-8.5, 2.5);
        c.stroke();
        c.beginPath();
        c.arc(5.6, -0.6, 1.4, 0, TAU);
        c.stroke();
        break;
      case "skull":
        for (const side of [-1, 1]) {
          c.strokeStyle = INK;
          c.lineWidth = 3.4;
          c.beginPath();
          c.arc(side * 6, -3, 3.6, side > 0 ? Math.PI : 0, side > 0 ? Math.PI * 2.6 : -Math.PI * 1.6, side < 0);
          c.stroke();
          c.strokeStyle = "#e9dcc0";
          c.lineWidth = 2;
          c.stroke();
        }
        shape(c, "#f3ead6", () => {
          c.moveTo(-4.5, -5);
          c.quadraticCurveTo(0, -8, 4.5, -5);
          c.lineTo(2.6, 6);
          c.quadraticCurveTo(0, 8, -2.6, 6);
          c.closePath();
        });
        c.fillStyle = INK;
        c.beginPath();
        c.arc(-1.8, -2, 1, 0, TAU);
        c.arc(1.8, -2, 1, 0, TAU);
        c.fill();
        break;
      case "key":
        c.strokeStyle = INK;
        c.lineWidth = 3.4;
        c.beginPath();
        c.arc(-6, 0, 3.4, 0, TAU);
        c.moveTo(-2.6, 0);
        c.lineTo(8, 0);
        c.moveTo(5, 0);
        c.lineTo(5, 3);
        c.moveTo(8, 0);
        c.lineTo(8, 3.4);
        c.stroke();
        c.strokeStyle = "#d8a33a";
        c.lineWidth = 1.8;
        c.stroke();
        break;
      case "bottle":
        shape(c, "rgba(110, 200, 140, .85)", () => {
          c.moveTo(-3.4, 8);
          c.lineTo(-3.4, -2);
          c.quadraticCurveTo(-3.4, -4, -1.4, -5);
          c.lineTo(-1.4, -9);
          c.lineTo(1.4, -9);
          c.lineTo(1.4, -5);
          c.quadraticCurveTo(3.4, -4, 3.4, -2);
          c.lineTo(3.4, 8);
          c.closePath();
        }, 1.1);
        c.fillStyle = "#fff3d6";
        c.fillRect(-2, 0, 4, 5);
        c.fillStyle = "#8a5228";
        c.fillRect(-1.6, -10.5, 3.2, 2);
        break;
      case "coin":
        shape(c, "#9a8a52", () => c.arc(0, 0, 6.5, 0, TAU));
        c.fillStyle = "#3b3220";
        c.fillRect(-1.6, -1.6, 3.2, 3.2);
        c.strokeStyle = "rgba(255, 240, 190, .55)";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(0, 0, 4.4, -2.6, -1.2);
        c.stroke();
        break;
      case "boot":
        shape(c, "#7a4a2a", () => {
          c.moveTo(-4, -9);
          c.lineTo(3, -9);
          c.lineTo(3, 2);
          c.lineTo(9, 3);
          c.quadraticCurveTo(10, 7, 6, 7);
          c.lineTo(-4, 7);
          c.closePath();
        });
        c.strokeStyle = "rgba(255, 220, 170, .45)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-3, -5);
        c.lineTo(2, -5);
        c.stroke();
        break;
      case "duck":
        shape(c, "#ffd23a", () => c.ellipse(0, 3, 8, 4.6, 0, 0, TAU));
        shape(c, "#ffd23a", () => c.arc(3.5, -3, 4, 0, TAU));
        shape(c, "#ff8a2a", () => {
          c.moveTo(7, -3.4);
          c.lineTo(11, -2.4);
          c.lineTo(7, -1.4);
          c.closePath();
        }, 1);
        c.fillStyle = INK;
        c.beginPath();
        c.arc(4.6, -4, 0.9, 0, TAU);
        c.fill();
        break;
      case "scorpion":
        c.strokeStyle = INK;
        c.lineWidth = 1.3;
        c.beginPath();
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3; i += 1) {
            c.moveTo(-3 + i * 3, 1);
            c.lineTo(-4 + i * 3, 4 + side);
          }
        }
        c.stroke();
        shape(c, "#5a3a2e", () => c.ellipse(0, 0, 5.5, 3, 0, 0, TAU), 1);
        // La queue recourbée et son dard.
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-4.5, -1);
        c.quadraticCurveTo(-11, -4, -8, -10);
        c.quadraticCurveTo(-5, -12, -3, -9);
        c.stroke();
        c.strokeStyle = "#7a5040";
        c.lineWidth = 1.6;
        c.stroke();
        for (const side of [-1, 1]) shape(c, "#5a3a2e", () => c.ellipse(7, side * 2.6, 2.4, 1.4, side * 0.4, 0, TAU), 0.9);
        break;
      case "frog":
        shape(c, "#6fb24a", () => c.ellipse(0, 2, 8, 5.5, 0, 0, TAU));
        for (const ex of [-3.6, 3.6]) {
          shape(c, "#6fb24a", () => c.arc(ex, -3, 3, 0, TAU), 1.1);
          c.fillStyle = "#fffaf0";
          c.beginPath();
          c.arc(ex, -3, 1.9, 0, TAU);
          c.fill();
          c.fillStyle = INK;
          c.beginPath();
          c.arc(ex + 0.5, -3, 0.9, 0, TAU);
          c.fill();
        }
        c.strokeStyle = "#b9583e";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(-4.5, 3);
        c.quadraticCurveTo(0, 5, 4.5, 3);
        c.stroke();
        break;
      default:
        break;
    }
    c.restore();
  }

  // ---------- Le puits ----------
  // ↓ devant : le treuil grince, le seau descend dans le puits (on le voit passer la margelle), plouf tout au
  // fond, l'écho, puis il remonte avec ce qu'il a trouvé. Le tirage vient de qui a tiré, donc tout le monde voit
  // la même chose. L'eau désaltère celui qui a tiré (une fois toutes les 8 minutes, gardé sur l'appareil).
  // Le seau se balance au vent, plus fort dans les rafales et la tempête.
  const WELL = { x: 952, rope: [971, 556], handle: 573, mouth: [951, 633, 39, 7.5], deep: 96 };
  const HAUL = [
    { id: "eau", w: 9, text: "DE L'EAU FRAÎCHE !", sound: "pour" },
    { id: "rien", w: 3, text: "RIEN. JUSTE L'ÉCHO.", sound: "echo" },
    { id: "sable", w: 2, text: "DU SABLE. ÉVIDEMMENT.", sound: "crunch" },
    { id: "boot", w: 2, text: "UNE VIEILLE BOTTE", sound: "thunk" },
    { id: "duck", w: 2, text: "UN CANARD EN PLASTIQUE ?!", sound: "squeak" },
    { id: "bottle", w: 1, text: "UNE BOUTEILLE. VIDE.", sound: "clink" },
    { id: "frog", w: 2 },
    { id: "scorpion", w: 1, text: "UN SCORPION ! IL REPART.", sound: "gasp" },
  ];
  const HAUL_TOTAL = HAUL.reduce((sum, item) => sum + item.w, 0);
  // La grenouille du puits parle, et comme toutes les grenouilles qui parlent, sans un bruit.
  const FROG_LINES = window.WorldMaps.noel(["c'est MON puits", "on frappe avant d'entrer", "l'eau est à moi", "remonte-moi pas, merci"], ["c'est MON puits, même à Noël", "on frappe avant d'entrer. comme le Père Noël.", "l'eau est à moi, les cadeaux aussi", "remonte-moi pas, il fait froid la nuit"]);
  const DRINK_STORE = "monde-erg-puits";
  const DRINK_EVERY = 8 * 60 * 1000;
  const WELL_TIME = { down: 0.5, splash: 2, up: 2.7, top: 4.7, keep: 11 };
  let well = null;
  let beamAt = -99;
  function haul(person, t) {
    if (well && t - well.at < WELL_TIME.top + 0.8) return;
    let roll = luck(person, t, 41) * HAUL_TOTAL;
    const item = HAUL.find((h) => (roll -= h.w) < 0) || HAUL[0];
    const silent = item.id === "frog";
    well = { at: t, item, me: person.isMe, line: pick(FROG_LINES, person, t, 42) };
    // Quand c'est la grenouille qui remonte, le treuil, le plouf et l'écho se taisent : elle va parler.
    if (!silent) {
      sfx("grince", WELL.x, 548, 0.55);
      // Le plouf tout au fond, et son écho qui remonte.
      later(t + WELL_TIME.splash, () => sfx("plop", WELL.x, 640, 0.55));
      later(t + WELL_TIME.splash + 0.32, () => sfx("plop", WELL.x, 640, 0.3));
      later(t + WELL_TIME.splash + 0.64, () => sfx("plop", WELL.x, 640, 0.15));
      later(t + WELL_TIME.up, () => sfx("grince", WELL.x, 548, 0.4));
    }
    later(t + WELL_TIME.top, () => hauled(t + WELL_TIME.top));
  }
  function hauled(t) {
    const { item } = well;
    const spot = [P(WELL.x), P(486)];
    if (item.id === "eau") {
      burst("drop", WELL.x + 20, 600, 6, t, { spread: 30, up: 30, area: 20 });
      if (well.me) drink(t);
      else note("well", ...spot, item.text, t, { big: true, color: "#8fdcff", dur: 3 });
    } else if (item.id === "frog") {
      note("well", ...spot, `« ${well.line} »`, t, { big: true, color: "#9be36a", dur: 3.6 });
      return;
    } else note("well", ...spot, item.text, t, { big: true, color: "#ffd36b", dur: 3 });
    sfx(item.sound, WELL.x, 590, 0.5);
  }
  function drink(t) {
    let last = 0;
    try { last = Number(localStorage.getItem(DRINK_STORE)) || 0; } catch {}
    if (Date.now() - last < DRINK_EVERY) {
      note("well", P(WELL.x), P(486), "TU AS DÉJÀ BU. LAISSES-EN AUX AUTRES.", t, { big: true, color: "#8fdcff", dur: 3.2 });
      return;
    }
    try { localStorage.setItem(DRINK_STORE, String(Date.now())); } catch {}
    Maps.nourish?.({ t: 22 });
    note("well", P(WELL.x), P(486), "DE L'EAU FRAÎCHE ! GLOU GLOU", t, { big: true, color: "#8fdcff", dur: 3.2 });
    later(t + 0.5, () => sfx("slurp", WELL.x, 600, 0.5));
  }
  // Le seau : à quelle profondeur il est (0 au repos), et de quel angle il penche.
  function bucketDepth(t) {
    if (!well) return 0;
    const u = t - well.at;
    const { down, splash, up, top } = WELL_TIME;
    if (u < down || u >= top) return 0;
    if (u < splash) return WELL.deep * smooth(0, 1, (u - down) / (splash - down)) ** 1.4;
    if (u < up) return WELL.deep + Math.sin((u - splash) * 9) * 1.5;
    return WELL.deep * (1 - smooth(0, 1, (u - up) / (top - up)));
  }
  function bucketAngle(t) {
    const sway = Math.sin(t * 1.7) * 0.03 * air.wind + Math.sin(t * 2.9) * 0.05 * air.gust + Math.sin(t * 3.6) * 0.16 * air.storm;
    const since = well ? t - well.at : 99;
    const jiggle = since < WELL_TIME.top ? Math.sin(since * 12) * 0.03 : 0;
    const settle = since >= WELL_TIME.top && since < WELL_TIME.top + 3 ? Math.sin((since - WELL_TIME.top) * 6) * Math.exp(-(since - WELL_TIME.top) * 1.6) * 0.18 : 0;
    const beam = t - beamAt < 2.5 && t >= beamAt ? Math.sin((t - beamAt) * 7) * Math.exp(-(t - beamAt) * 1.8) * 0.2 : 0;
    return sway + jiggle + settle + beam;
  }
  function bucket(c, t) {
    const piece = picked?.bucket;
    if (!piece) return;
    const depth = bucketDepth(t);
    const angle = bucketAngle(t);
    const [rx, ry] = WELL.rope;
    // Le seau d'origine est bouché par le fond, puis redessiné là où il est. Dans le puits, la margelle de
    // devant le cache : on ne dessine qu'au-dessus d'elle, et dans l'ouverture.
    c.drawImage(piece.patch, piece.x, piece.y, piece.w, piece.h);
    c.save();
    c.beginPath();
    c.rect(860, 380, 200, 251);
    c.ellipse(...WELL.mouth, 0, 0, TAU);
    c.clip();
    c.translate(rx, ry);
    c.rotate(angle);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, WELL.handle - ry + depth + 1);
    c.strokeStyle = INK;
    c.lineWidth = 2.8;
    c.stroke();
    c.strokeStyle = "#c79a5a";
    c.lineWidth = 1.4;
    c.stroke();
    c.drawImage(piece.sprite, piece.x - rx, piece.y - ry + depth, piece.w, piece.h);
    haulContent(c, t, 30 + depth);
    c.restore();
  }
  // Ce qui dépasse du seau quand il remonte (repère : le milieu du bord du seau, dans son propre repère).
  function haulContent(c, t, y) {
    if (!well) return;
    const since = t - well.at;
    const { item } = well;
    const shown = item.id === "eau" ? 9 : WELL_TIME.keep;
    if (since < WELL_TIME.up + 0.6 || since > shown || item.id === "rien") return;
    if (item.id === "eau") {
      const slosh = Math.sin(t * 7) * 1.2 * Math.exp(-Math.max(0, since - WELL_TIME.top) * 0.8);
      c.beginPath();
      c.ellipse(0, y + 1, 15, 3.4, slosh * 0.04, 0, TAU);
      c.fillStyle = "#64c8ff";
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = "rgba(255, 255, 255, .8)";
      c.fillRect(-7 + slosh, y, 6, 1.2);
      return;
    }
    if (item.id === "sable") {
      c.beginPath();
      c.ellipse(0, y + 1, 15, 5, 0, Math.PI, 0);
      c.fillStyle = "#f2c47e";
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = INK;
      c.stroke();
      return;
    }
    // L'objet sort à moitié du seau ; la grenouille repart d'un bond au bout de 4 s, le scorpion aussi.
    let lift = 0;
    let hide = 1;
    if (item.id === "frog" || item.id === "scorpion") {
      const away = since - WELL_TIME.top - 4;
      if (away > 0) {
        lift = -Math.sin(Math.min(1, away / 0.5) * Math.PI) * 14;
        hide = 1 - smooth(0.3, 0.5, away);
      }
    }
    if (hide <= 0.01) return;
    c.save();
    c.globalAlpha *= hide;
    drawItem(c, item.id, 0, y - 5 + lift, 1.1);
    c.restore();
  }
  // ↓ debout sur la margelle : on crie dans le puits, et il répond, de plus en plus bas.
  const shoutAt = new Map();
  function shout(person, t) {
    if (t - (shoutAt.get(person.id) ?? -99) < 3) return;
    shoutAt.set(person.id, t);
    const body = person.body;
    note(`shout-${person.id}`, body.x, body.y - 118, "OHÉ !", t, { dur: 1.5 });
    // L'écho remonte de part et d'autre du puits (celui qui crie est debout sur la margelle, au milieu).
    [[-92, 612], [96, 596], [-80, 578]].forEach(([dx, y], i) => note(`echo${i}`, P(WELL.x + dx), P(y), ["ohé…", "ohé…", "é…"][i], t + 0.6 + i * 0.45, { dur: 1.3, fade: 0.85 - i * 0.22 }));
    sfx("echo", WELL.x, 632, 0.7);
  }

  // ---------- La colonne ----------
  // Elle penche depuis des siècles. ↓ devant, on la pousse : elle oscille sur sa base en grinçant et lâche des
  // cailloux. Atterrir sur son chapiteau la fait grincer aussi ; les fortes rafales la font bouger un peu.
  const PIVOT = [690, 662];
  let columnAt = -99;
  let columnForce = 1;
  function columnTilt(t) {
    const age = t - columnAt;
    const knock = age >= 0 && age < 3 ? Math.sin(age * 7.5) * Math.exp(-age * 2) * 0.035 * columnForce : 0;
    return knock + Math.sin(t * 2.3) * 0.006 * air.gust + Math.sin(t * 1.7) * 0.012 * air.storm;
  }
  function column(c, t) {
    const angle = columnTilt(t);
    if (Math.abs(angle) < 0.0012 || !picked?.column) return;
    drawLifted(c, picked.column, (g) => {
      g.translate(PIVOT[0], PIVOT[1]);
      g.rotate(angle);
      g.translate(-PIVOT[0], -PIVOT[1]);
    });
  }
  const COLUMN_LINES = ["elle tient… pour l'instant", "trois mille ans, et toi tu pousses", "crrrr…", "et si elle tombait ?", "laisse-la dormir"];
  function shakeColumn(t, force) {
    columnAt = t;
    columnForce = force;
    sfx("grince", 720, 560, 0.4 + force * 0.4);
    burst("pebble", 740, 512, 1 + Math.round(force * 2), t, { spread: 40, up: 20, area: 40 });
    burst("dust", 735, 515, 3, t, { spread: 40, up: 10, area: 40 });
  }
  function pushColumn(person, t) {
    shakeColumn(t, 1);
    note("column", P(712), P(470), pick(COLUMN_LINES, person, t, 43), t, { dur: 2.6 });
  }

  // ---------- La charrette, ses tapis, ses jarres, sa lanterne ----------

  // ↓ devant : on fouille les tapis roulés (ils font boing, la poussière s'envole) et on en sort quelque chose,
  // qui saute en l'air et retombe dans la caisse. Les dattes calment un peu la faim (une poignée toutes les
  // 10 minutes, gardé sur l'appareil).
  const RUMMAGE = [
    { text: "UN TAPIS… QUI SENT LE CHAMEAU", item: "rug" },
    { text: "UNE BABOUCHE. LA GAUCHE.", item: "slipper" },
    { text: "UNE POIGNÉE DE DATTES", item: "dates", food: true },
    { text: "UN SABLIER QUI COULE À L'ENVERS", item: "hourglass" },
    { text: "UNE LAMPE À HUILE. VIDE.", item: "lamp" },
    { text: "« ITINÉRAIRE : TOUT DROIT »", item: "papers" },
    { text: "RIEN, À PART DU SABLE" },
  ];
  const FOOD_STORE = "monde-erg-dattes";
  const FOOD_EVERY = 10 * 60 * 1000;
  // Ce qui saute en l'air (trouvailles de la charrette et des fouilles), en coordonnées de l'image.
  const tossed = [];
  function toss(item, x, y, t, { vx = 0, floor = y, stay = 1.2 } = {}) {
    tossed.push({ item, x, y, vx, vy: -260, at: t, floor, stay, spin: 0, landed: 0 });
    if (tossed.length > 8) tossed.shift();
  }
  function drawTossed(c, t, dt) {
    for (let i = tossed.length - 1; i >= 0; i -= 1) {
      const o = tossed[i];
      if (t < o.at) continue;
      if (!o.landed) {
        o.vy += 760 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.spin += dt * 6;
        if (o.vy > 0 && o.y >= o.floor) {
          o.y = o.floor;
          o.landed = t;
          sfx("thunk", o.x, o.y, 0.25);
        }
      }
      const left = o.landed ? o.stay - (t - o.landed) : 1;
      if (left <= 0) {
        tossed.splice(i, 1);
        continue;
      }
      c.save();
      c.globalAlpha *= Math.min(1, left * 2);
      drawItem(c, o.item, o.x, o.y - 6, 1);
      c.restore();
    }
  }
  let lanternAt = -99;
  let wheelAt = -99;
  function rummage(person, t) {
    kick("carpets", t);
    lanternAt = t;
    burst("dust", 1155, 585, 7, t, { spread: 90, up: 30, area: 70 });
    sfx("flap", 1155, 590, 0.4);
    const found = pick(RUMMAGE, person, t, 44);
    later(t + 0.5, () => {
      note("cart", P(1130), P(530), found.text, t + 0.5, { big: true, color: "#ffb35a", dur: 3 });
      if (found.item) toss(found.item, 1150, 585, t + 0.5, { vx: -20, floor: 600 });
      if (found.food && person.isMe) {
        let last = 0;
        try { last = Number(localStorage.getItem(FOOD_STORE)) || 0; } catch {}
        if (Date.now() - last >= FOOD_EVERY) {
          try { localStorage.setItem(FOOD_STORE, String(Date.now())); } catch {}
          Maps.nourish?.({ f: 8 });
        }
      }
    });
  }
  // La roue craque et bascule un peu quand on saute sur la charrette.
  function wheel(c, t) {
    const piece = picked?.wheel;
    const age = t - wheelAt;
    if (!piece || age < 0 || age > 2) return;
    const angle = Math.sin(age * 8) * Math.exp(-age * 2.4) * 0.16;
    const cx = piece.x + piece.w / 2;
    const cy = piece.y + piece.h / 2;
    c.save();
    c.translate(cx, cy);
    c.rotate(angle);
    c.drawImage(piece.canvas, -piece.w / 2, -piece.h / 2, piece.w, piece.h);
    c.restore();
  }
  // La lanterne pendue au montant de la charrette (le jour éteinte, le soir allumée).
  const LANTERN = { x: 1041, y: 623 };
  function lanternSwing(t) {
    const age = t - lanternAt;
    const knock = age >= 0 && age < 3 ? Math.sin(age * 7) * Math.exp(-age * 1.5) * 0.4 : 0;
    return Math.sin(t * 1.9) * 0.08 * air.wind + Math.sin(t * 4.1) * 0.25 * air.storm + knock;
  }
  function lantern(c, t, lit) {
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    // Le bras de fer, planté dans le montant.
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(1054, LANTERN.y);
    c.lineTo(LANTERN.x, LANTERN.y);
    c.stroke();
    c.translate(LANTERN.x, LANTERN.y);
    c.rotate(lanternSwing(t));
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 5);
    c.stroke();
    shape(c, "#5b4a3a", () => {
      c.moveTo(-5, 9);
      c.lineTo(0, 4.5);
      c.lineTo(5, 9);
      c.closePath();
    }, 1.1);
    shape(c, lit ? "#ffe9a6" : "rgba(214, 226, 236, .8)", () => Art.roundRect(c, -4.6, 9, 9.2, 12, 2), 1.1);
    if (lit) {
      c.fillStyle = "#ff9a2a";
      c.beginPath();
      c.ellipse(0, 16, 1.6, 2.8 + Math.sin(t * 13) * 0.4, 0, 0, TAU);
      c.fill();
    }
    c.strokeStyle = "rgba(60, 40, 30, .8)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(0, 9);
    c.lineTo(0, 21);
    c.stroke();
    shape(c, "#5b4a3a", () => c.rect(-5.4, 20.5, 10.8, 2.6), 1);
    c.restore();
  }
  function lanternGlow(t) {
    const a = lanternSwing(t);
    return [LANTERN.x - Math.sin(a) * 15, LANTERN.y + Math.cos(a) * 15];
  }

  // Les jarres : ↓ devant, on les secoue. Parfois un serpent dormait dans la première : il sort la tête, se
  // balance, tire la langue et redescend.
  let snakeAt = -99;
  const SNAKE = { x: 1229, y: 641 };
  function rattleJars(person, t) {
    kick("jar0", t);
    kick("jar1", t + 0.08);
    sfx("clink", 1240, 650, 0.45);
    later(t + 0.12, () => sfx("thunk", 1240, 660, 0.3));
    if (luck(person, t, 45) < 0.45 && t - snakeAt > 4) {
      snakeAt = t + 0.5;
      later(t + 0.5, () => sfx("sss", SNAKE.x, SNAKE.y, 0.6));
      note("jars", P(1240), P(548), "UN SERPENT ! IL DORMAIT.", t + 0.5, { big: true, color: "#9be36a", dur: 2.6 });
    } else note("jars", P(1240), P(548), pick(["rien dans les jarres", "elles sont vides", "ça sonne creux"], person, t, 46), t, { dur: 2.2 });
  }
  function snake(c, t) {
    const age = t - snakeAt;
    if (age < 0 || age > 3.4) return;
    const rise = smooth(0, 0.4, age) * (1 - smooth(2.8, 3.4, age));
    if (rise < 0.01) return;
    const height = 26 * rise;
    c.save();
    c.beginPath();
    c.rect(SNAKE.x - 30, SNAKE.y - 60, 60, 60);
    c.clip();
    const points = [];
    for (let i = 0; i <= 8; i += 1) {
      const k = i / 8;
      points.push([SNAKE.x + Math.sin(k * 3 + t * 3) * 4 * k, SNAKE.y + 4 - k * (height + 4)]);
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    // Le corps (v2) : en volume (le reflet sur le côté), ses taches en losange, le ventre crème.
    const trace = (dx) => {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y) : c.moveTo(x + dx, y)));
    };
    for (const [width, color, dx] of [[7.4, INK, 0], [5, "#6fae38", 0], [1.6, "#f2e2a4", 1.3], [1.3, "rgba(220, 255, 170, .7)", -1.2]]) {
      trace(dx);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    c.fillStyle = "#3f7a22";
    for (let i = 1; i < points.length - 1; i += 2) {
      const [x, y] = points[i];
      c.save();
      c.translate(x - 0.6, y);
      c.rotate(Math.PI / 4);
      c.fillRect(-1.1, -1.1, 2.2, 2.2);
      c.restore();
    }
    // La tête : ronde, l'œil qui brille et cligne, la joue rose.
    const [hx, hy] = points[points.length - 1];
    const look = Math.sin(t * 2.4) > 0 ? 1 : -1;
    const F = window.Faune;
    c.save();
    c.translate(hx + look * 2, hy - 1);
    c.scale(look, 1);
    const head = new Path2D();
    head.moveTo(-4.5, 2.2);
    head.bezierCurveTo(-6, -2.5, -1, -4.6, 2.5, -3.6);
    head.bezierCurveTo(5.5, -2.8, 6.4, 0, 5.4, 1.6);
    head.bezierCurveTo(4, 3.4, -3, 3.8, -4.5, 2.2);
    head.closePath();
    F.body(c, head, "#7bb640", { top: -4.6, bottom: 3.6, line: 1.2, belly: 0.3, shine: [-1.2, -3, 1.4] });
    F.eye(c, 1.1, -1.4, 1.7, { look: [0.6, -0.1], blink: (t * 0.5) % 1 < 0.06 ? 1 : 0 });
    F.blush(c, 2.6, 1.6, 1.6, 0.9, 0.55);
    c.restore();
    // La langue fourchue, qui sort par petits coups.
    if (Math.sin(t * 9) > 0.3) {
      c.strokeStyle = "#e0405a";
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(hx + look * 6.5, hy - 0.5);
      c.lineTo(hx + look * 10, hy - 0.5);
      c.lineTo(hx + look * 11.5, hy - 2);
      c.moveTo(hx + look * 10, hy - 0.5);
      c.lineTo(hx + look * 11.5, hy + 1);
      c.stroke();
    }
    c.restore();
  }

  // Les cactus : ↓ devant, on les serre dans ses bras. Aïe.
  const HUG_LINES = ["AÏE !", "OUILLE !", "PAS LE CACTUS !"];
  const huggedAt = new Map();
  function hug(person, t, i) {
    if (t - (huggedAt.get(person.id) ?? -99) < 1.2) return;
    huggedAt.set(person.id, t);
    const [x, y] = i ? [1268, 600] : [858, 600];
    const body = person.body;
    note(`hug-${person.id}`, body.x, body.y - 122, pick(HUG_LINES, person, t, 47), t, { big: true, color: "#9be36a", dur: 1.6 });
    burst("spine", x, y, 10, t, { spread: 220, up: 140, area: 26 });
    sfx("gasp", x, y, 0.6);
  }
  // À la nuit, les fleurs des cactus s'ouvrent (et luisent un peu) ; le jour, ce sont des boutons.
  const FLOWERS = [[853, 575, 1], [884, 586, 0.75], [1266, 571, 1.1]];
  function cactusFlowers(c, open) {
    for (const [x, y, s] of FLOWERS) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      if (open < 0.06) shape(c, "#ff8ac8", () => c.ellipse(0, -2, 2.4, 3.4, 0, 0, TAU), 1);
      else {
        for (let i = 0; i < 6; i += 1) {
          c.save();
          c.rotate((i / 6) * TAU - Math.PI / 2);
          shape(c, i % 2 ? "#fff0f8" : "#ff9ad5", () => c.ellipse(0, -2.4 - open * 2.2, 1.8, 2.4 + open * 2.2, 0, 0, TAU), 0.8);
          c.restore();
        }
        c.fillStyle = "#ffd84a";
        c.beginPath();
        c.arc(0, 0, 1.6 + open * 0.6, 0, TAU);
        c.fill();
      }
      c.restore();
    }
  }

  // ---------- L'arbre mort et son vautour ----------

  // Le vautour se tient au bout de la pointe de l'arbre et regarde qui passe. Il fait sa ronde de temps en
  // temps (horloge commune), et s'envole dès que quelqu'un monte dans l'arbre ou toque au tronc. La nuit, il
  // dort ; dans la tempête, il est parti s'abriter.
  const PERCH = [1331, 364];
  const RING = { x: 1010, y: 215, rx: 330, ry: 62 };
  const FLIGHT = { every: 150, length: 46 };
  let scaredAt = -99;
  function flightOf(t, night) {
    if (t - scaredAt >= 0 && t - scaredAt < FLIGHT.length) return scaredAt;
    if (night > 0.5) return null;
    const n = Math.floor(t / FLIGHT.every);
    if (frac(n * 911 + 3) < 0.4) return null;
    const start = n * FLIGHT.every + 15 + frac(n * 37 + 1) * (FLIGHT.every - FLIGHT.length - 20);
    return t >= start && t < start + FLIGHT.length ? start : null;
  }
  // Décollage tout droit, deux tours au-dessus du désert, puis retour sur la pointe.
  function flightAt(t, start) {
    const u = (t - start) / FLIGHT.length;
    const top = [RING.x + RING.rx, RING.y];
    if (u < 0.1) {
      const k = smooth(0, 0.1, u);
      return { x: lerp(PERCH[0], top[0], k), y: lerp(PERCH[1], top[1], k), flap: true };
    }
    if (u > 0.9) {
      const k = smooth(0.9, 1, u);
      return { x: lerp(top[0], PERCH[0], k), y: lerp(top[1], PERCH[1] - 4, k), flap: true };
    }
    const a = ((u - 0.1) / 0.8) * TAU * 2;
    return { x: RING.x + Math.cos(a) * RING.rx, y: RING.y + Math.sin(a) * RING.ry, flap: false };
  }
  function scare(t) {
    if (t - scaredAt < FLIGHT.length) return;
    scaredAt = t;
    sfx("flap", PERCH[0], PERCH[1], 0.5);
    sfx("caw", PERCH[0], PERCH[1], 0.5);
  }
  function vulture(c, t, crowd, night) {
    if (air.storm > 0.35) return;
    const start = flightOf(t, night);
    c.save();
    c.globalAlpha *= 1 - smooth(0.15, 0.35, air.storm);
    if (start !== null) {
      const now = flightAt(t, start);
      const before = flightAt(t - 0.05, start);
      vultureFlying(c, now.x, now.y, now.x >= before.x ? 1 : -1, now.flap, t);
    } else {
      // Il regarde celui qui est le plus près (et se retourne pour ça).
      let face = -1;
      let best = 600;
      for (const person of crowd) {
        const dx = person.body.x / K - PERCH[0];
        if (Math.abs(dx) < best) {
          best = Math.abs(dx);
          face = dx >= 0 ? 1 : -1;
        }
      }
      vulturePerched(c, PERCH[0], PERCH[1], face, t, night > 0.5);
    }
    c.restore();
  }
  function vulturePerched(c, x, y, face, t, asleep) {
    c.save();
    c.translate(x, y);
    c.scale(face, 1);
    c.lineJoin = "round";
    c.lineCap = "round";
    // Les serres sur la pointe.
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-3, -4);
    c.lineTo(-3, 0);
    c.moveTo(2, -4);
    c.lineTo(2, 0);
    c.stroke();
    // La queue, le corps voûté, l'aile repliée.
    shape(c, "#2e2230", () => {
      c.moveTo(-8, -6);
      c.lineTo(-15, 3);
      c.lineTo(-10, 2);
      c.closePath();
    }, 1.2);
    window.Faune.body(c, (q) => {
      q.moveTo(-10, -5);
      q.quadraticCurveTo(-14, -21, -2, -28);
      q.quadraticCurveTo(10, -27, 10, -13);
      q.quadraticCurveTo(8, -3, -10, -5);
      q.closePath();
    }, "#3b2a3f", { top: -28, bottom: -4, line: 1.4, belly: 0.2, back: -0.1, shine: [-4, -21, 3] });
    c.strokeStyle = "rgba(170, 140, 170, .55)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-8, -9);
    c.quadraticCurveTo(-2, -20, 5, -22);
    c.stroke();
    // La collerette blanche, le cou et la tête roses, le bec crochu.
    const bob = asleep ? 0 : Math.sin(t * 1.3) * 0.8;
    const head = asleep ? [4, -29] : [7, -39 + bob];
    if (!asleep) {
      c.strokeStyle = INK;
      c.lineWidth = 4.6;
      c.beginPath();
      c.moveTo(3, -28);
      c.quadraticCurveTo(4, -34, head[0], head[1]);
      c.stroke();
      c.strokeStyle = "#e88f8f";
      c.lineWidth = 2.8;
      c.stroke();
    }
    shape(c, "#f3ead8", () => c.ellipse(2.5, -27.5, 7.5, 4, -0.15, 0, TAU), 1.2);
    window.Faune.body(c, (q) => q.arc(head[0], head[1], 4.2, 0, TAU), "#f2a1a0", { top: head[1] - 4.2, bottom: head[1] + 4.2, line: 1.2, belly: 0.25, shine: [head[0] - 1.6, head[1] - 2.4, 1.3] });
    shape(c, "#e9d07a", () => {
      c.moveTo(head[0] + 3, head[1] - 1.8);
      c.quadraticCurveTo(head[0] + 9, head[1] - 1.4, head[0] + 7.5, head[1] + 3.4);
      c.lineTo(head[0] + 5.6, head[1] + 1.2);
      c.lineTo(head[0] + 3.2, head[1] + 1.4);
      c.closePath();
    }, 1);
    c.strokeStyle = INK;
    c.fillStyle = INK;
    if (asleep) {
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(head[0] - 0.6, head[1] - 0.8);
      c.lineTo(head[0] + 1.8, head[1] - 0.4);
      c.stroke();
    } else {
      // L'œil, sous un sourcil froncé : il juge.
      window.Faune.eye(c, head[0] + 1, head[1] - 0.8, 1.5, { look: [0.5, 0], blink: (t * 0.3) % 1 < 0.04 ? 1 : 0 });
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(head[0] - 0.8, head[1] - 3.4);
      c.lineTo(head[0] + 2.8, head[1] - 2.2);
      c.stroke();
    }
    c.restore();
    // La nuit, des « z » qui montent.
    if (asleep) {
      c.save();
      c.font = `700 9px ${SIGN}`;
      c.fillStyle = "rgba(255, 246, 225, .85)";
      for (let i = 0; i < 2; i += 1) {
        const k = ((t * 0.45 + i * 0.5) % 1);
        c.globalAlpha *= 1 - k;
        c.fillText("z", x + 10 + k * 10, y - 34 - k * 22);
      }
      c.restore();
    }
  }
  // En vol, vu d'en dessous : les grandes ailes aux plumes écartées (comme des doigts), qui battent au
  // décollage et à l'atterrissage, et planent le reste du temps.
  function vultureFlying(c, x, y, face, flap, t) {
    const beat = flap ? Math.sin(t * 16) : Math.sin(t * 1.6) * 0.15;
    c.save();
    c.translate(x, y);
    c.scale(face, 1);
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const side of [-1, 1]) {
      const tipY = -6 - beat * 14;
      shape(c, "#3b2a3f", () => {
        c.moveTo(-6, -1);
        c.quadraticCurveTo(side * 12 - 3, -6 - beat * 6, side * 34, tipY);
        c.lineTo(side * 37, tipY + 3);
        c.lineTo(side * 34, tipY + 4.5);
        c.lineTo(side * 36, tipY + 7.5);
        c.lineTo(side * 31, tipY + 7);
        c.quadraticCurveTo(side * 14, 4, 4, 3);
        c.closePath();
      }, 1.3);
      c.strokeStyle = "rgba(200, 175, 195, .6)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(side * 6, 1.5);
      c.quadraticCurveTo(side * 16, 1 - beat * 4, side * 28, tipY + 5.5);
      c.stroke();
    }
    shape(c, "#2e2230", () => {
      c.moveTo(-10, 0);
      c.lineTo(-17, -2.5);
      c.lineTo(-17, 3.5);
      c.closePath();
    }, 1.1);
    shape(c, "#3b2a3f", () => c.ellipse(0, 0.5, 11, 4.6, 0, 0, TAU), 1.3);
    shape(c, "#f3ead8", () => c.ellipse(8, 0, 3.6, 3.2, 0, 0, TAU), 1);
    shape(c, "#f2a1a0", () => c.arc(12.5, -0.5, 3.3, 0, TAU), 1.1);
    shape(c, "#e9d07a", () => {
      c.moveTo(15, -1.6);
      c.quadraticCurveTo(19.5, -1, 18, 2.4);
      c.lineTo(15, 1);
      c.closePath();
    }, 0.9);
    c.restore();
  }
  // Un trou dans le tronc (la nuit, la chouette y ouvre les yeux) ; toquer réveille la chouette.
  const KNOT = [1461, 590];
  let knockAt = -99;
  function knotHole(c) {
    shape(c, "#2a160f", () => c.ellipse(KNOT[0], KNOT[1], 4.6, 6.6, 0.1, 0, TAU), 1.2);
  }
  const TREE_LINES = ["toc toc", "l'arbre est mort, pas le vautour", "il tient debout tout seul", "creux, ce tronc"];
  function knockTree(person, t) {
    knockAt = t;
    sfx("thunk", KNOT[0], KNOT[1], 0.5);
    later(t + 0.22, () => sfx("thunk", KNOT[0], KNOT[1], 0.45));
    twigs(1380, 520, t, 4);
    const night = nightOn > 0.5;
    if (night) {
      later(t + 0.6, () => sfx("hoot", KNOT[0], KNOT[1], 0.6));
      note("tree", P(1440), P(500), "hou hou ? qui toque ?", t + 0.6, { dur: 2.6 });
    } else {
      note("tree", P(1420), P(560), pick(TREE_LINES, person, t, 48), t, { dur: 2.4 });
      if (flightOf(t, 0) === null) later(t + 0.3, () => scare(t + 0.3));
    }
  }
  function twigs(x, y, t, count = 3) {
    burst("twig", x, y, count, t, { spread: 100, up: 40, area: 80 });
  }

  // ---------- Les bêtes du sable ----------

  // Les lézards : sur leurs pierres, ils font des pompes, filent un peu plus loin, s'arrêtent. Quand quelqu'un
  // approche, ils détalent au bout de la pierre et disparaissent un moment. Chacun voit les siens (la nuit,
  // ils dorment ailleurs).
  const LIZARDS = [
    { x1: 336, x2: 444, y: 547, x: 410, d: -1, skin: "#f0a03a" },
    { x1: 1352, x2: 1500, y: 614, x: 1480, d: -1, skin: "#46b3a4" },
    { x1: 552, x2: 600, y: 615, x: 570, d: 1, skin: "#e8783a" },
  ].map((lizard) => ({ ...lizard, mode: "idle", until: 0, target: lizard.x, speed: 0, gone: 0 }));
  function lizards(c, t, dt, crowd, day) {
    const shown = smooth(0.25, 0.5, day) * (1 - smooth(0.1, 0.3, air.storm));
    for (const l of LIZARDS) {
      const near = crowd.find((p) => Math.abs(p.body.x / K - l.x) < 85 && Math.abs(p.body.y / K - l.y) < 110);
      if (near && l.mode !== "flee" && l.mode !== "hide") {
        l.mode = "flee";
        l.target = near.body.x / K > l.x ? l.x1 : l.x2;
        l.speed = 300;
      }
      if (l.mode === "idle" && t > l.until) {
        l.mode = "run";
        l.target = lerp(l.x1 + 6, l.x2 - 6, Math.random());
        l.speed = 80 + Math.random() * 90;
      }
      if (l.mode === "run" || l.mode === "flee") {
        const dx = l.target - l.x;
        l.d = dx >= 0 ? 1 : -1;
        const move = Math.min(Math.abs(dx), l.speed * dt);
        l.x += l.d * move;
        if (Math.abs(dx) <= move + 0.01) {
          if (l.mode === "flee") {
            l.mode = "hide";
            l.until = t + 5 + Math.random() * 5;
          } else {
            l.mode = "idle";
            l.until = t + 1.5 + Math.random() * 4;
          }
        }
      }
      if (l.mode === "hide") {
        l.gone = Math.min(1, l.gone + dt * 6);
        if (t > l.until && !near) {
          l.mode = "idle";
          l.until = t + 2;
        }
      } else l.gone = Math.max(0, l.gone - dt * 1.5);
      const alpha = shown * (1 - l.gone);
      if (alpha < 0.02) continue;
      c.save();
      c.globalAlpha *= alpha;
      lizard(c, l, t);
      c.restore();
    }
  }
  function lizard(c, l, t) {
    const moving = l.mode === "run" || l.mode === "flee";
    const lift = !moving ? Math.max(0, Math.sin(t * 9 + l.x1)) * 1.5 * (Math.sin(t * 0.7 + l.x1) > 0.2 ? 1 : 0) : 0;
    const wig = moving ? Math.sin(t * 34) : Math.sin(t * 2) * 0.2;
    c.save();
    c.translate(l.x, l.y);
    c.scale(l.d, 1);
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const [width, color] of [[3.4, INK], [1.9, l.skin]]) {
      c.beginPath();
      c.moveTo(-4, -2);
      c.quadraticCurveTo(-11, -1 + wig * 2, -17, -3 - wig * 2.4);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.beginPath();
    for (const [lx, side] of [[-3, 1], [4, -1]]) {
      c.moveTo(lx, -2 - lift);
      c.lineTo(lx + 2 * side * (moving ? wig : 0.4) + 1.5, 0);
    }
    c.stroke();
    // Le corps et la tête en volume (v2), les taches du dos, un œil brillant qui cligne.
    const F = window.Faune;
    const torso = new Path2D();
    torso.ellipse(0, -2.8 - lift, 7, 2.6, 0, 0, TAU);
    F.body(c, torso, l.skin, { top: -5.4 - lift, bottom: -0.2 - lift, line: 1.1, belly: 0.35, back: -0.15, shine: [-1.5, -4.4 - lift, 2] });
    const head = new Path2D();
    head.ellipse(7.6, -3.6 - lift * 1.3, 3.4, 2.1, 0.15, 0, TAU);
    F.body(c, head, l.skin, { top: -5.7 - lift * 1.3, bottom: -1.5 - lift * 1.3, line: 1.1, belly: 0.35, back: -0.15 });
    c.fillStyle = "rgba(60, 30, 20, .4)";
    for (const sx of [-3, 0, 3]) {
      c.beginPath();
      c.arc(sx, -4 - lift, 0.8, 0, TAU);
      c.fill();
    }
    F.eye(c, 8.4, -4.3 - lift * 1.3, 1.15, { look: [0.6, 0], blink: (t * 0.45 + l.x1 * 0.01) % 1 < 0.05 ? 1 : 0 });
    c.restore();
  }

  // Le scarabée pousse sa boule sur le sable, d'un bout à l'autre, en marche arrière. Si on lui marche dessus,
  // il se retrouve sur le dos, pattes en l'air, et sa boule roule un peu plus loin.
  const SCARAB = { x1: 470, x2: 560, speed: 7 };
  let scarabFlip = -99;
  function scarab(c, t, crowd) {
    const width = SCARAB.x2 - SCARAB.x1;
    const k = (t * SCARAB.speed) / width;
    const out = Math.floor(k) % 2 === 0;
    const x = SCARAB.x1 + (out ? k % 1 : 1 - (k % 1)) * width;
    const dir = out ? 1 : -1;
    const y = floorY(x);
    if (t - scarabFlip > 3 && crowd.some((p) => p.body.ground && Math.abs(p.body.x / K - x) < 12 && Math.abs(p.body.y / K - y) < 12 && Math.abs(p.body.vx) > 40)) {
      scarabFlip = t;
      sfx("squeak", x, y, 0.3);
    }
    const flipped = t - scarabFlip < 2.6;
    const roll = flipped ? Math.min(1, (t - scarabFlip) * 2) * 9 : 0;
    const ballX = x + dir * (8 + roll);
    shape(c, "#8a5a34", () => c.arc(ballX, y - 4.6, 4.6, 0, TAU), 1.1);
    c.strokeStyle = "rgba(255, 220, 170, .4)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(ballX, y - 4.6, 2.6, (ballX / 4.6) % TAU, (ballX / 4.6) % TAU + 1.6);
    c.stroke();
    c.save();
    c.translate(x, y);
    c.scale(-dir, 1);
    const wig = Math.sin(t * (flipped ? 30 : 16));
    if (flipped) {
      c.strokeStyle = INK;
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 3; i += 1) {
        c.moveTo(-2 + i * 2.4, -3.6);
        c.lineTo(-3 + i * 2.4 + wig * 1.2, -7.4);
      }
      c.stroke();
      shape(c, "#2f5a6a", () => c.ellipse(0, -2.6, 4.6, 2.8, 0, 0, TAU), 1);
    } else {
      c.strokeStyle = INK;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-3, -2);
      c.lineTo(-6.5, -4.5 + wig);
      c.moveTo(-1, -1);
      c.lineTo(-1.6 + wig, 0);
      c.moveTo(2, -1);
      c.lineTo(2.6 - wig, 0);
      c.stroke();
      // La carapace irisée (v2), la ligne des élytres, la tête et son petit œil.
      const F = window.Faune;
      const shell = new Path2D();
      shell.ellipse(0, -3.4, 4.8, 3, 0.35, 0, TAU);
      F.body(c, shell, "#2f6a7a", { top: -6.4, bottom: -0.4, line: 1, belly: -0.2, back: 0.2, rim: false, shine: [-1.4, -5, 1.6] });
      c.strokeStyle = "rgba(20, 40, 50, .7)";
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(-3.6, -5.2);
      c.lineTo(2.6, -2.2);
      c.stroke();
      const head = new Path2D();
      head.arc(4.2, -1.6, 1.8, 0, TAU);
      F.body(c, head, "#244652", { top: -3.4, bottom: 0.2, line: 0.9, rim: false });
      F.eye(c, 4.8, -2, 0.7, { white: false });
    }
    c.restore();
  }

  // Le fennec : la nuit, ses grandes oreilles dépassent du rocher de gauche, puis ses yeux. Il se cache dès
  // qu'on approche.
  const FENNEC = { x: 150, rock: [154, 690, 31, 20] };
  let fennecPeek = 0;
  function fennec(c, t, dt, crowd, night) {
    const distance = crowd.reduce((best, p) => Math.min(best, Math.abs(p.body.x / K - FENNEC.x)), Infinity);
    // Il ose montrer les oreilles aux voyageurs proches, puis se cache s'ils arrivent au rocher.
    const want = night > 0.5 && air.storm < 0.3 ? (distance < 55 ? 0 : distance < 160 ? (window.WorldMaps.desktop ? 0.24 : 0) : 1) : 0;
    fennecPeek += (want - fennecPeek) * Math.min(1, dt * (want ? 0.7 : 7));
    if (fennecPeek < 0.02) return;
    const [rx, ry, rw, rh] = FENNEC.rock;
    const y = ry - rh + 9 - fennecPeek * 13;
    const twitch = Math.sin(t * 0.9) > 0.92 ? Math.sin(t * 40) * 0.12 : 0;
    c.save();
    c.beginPath();
    c.rect(rx - 60, ry - 80, 120, 80);
    c.ellipse(rx, ry, rw, rh, 0, 0, TAU);
    c.clip("evenodd");
    for (const side of [-1, 1]) {
      c.save();
      c.translate(FENNEC.x + side * 4, y - 4);
      c.rotate(side * (0.38 + (side > 0 ? twitch : 0)));
      window.Faune.body(c, (q) => {
        q.moveTo(-4, 1);
        q.quadraticCurveTo(-3, -13, 0, -16);
        q.quadraticCurveTo(3, -13, 4, 1);
        q.closePath();
      }, "#f1c38a", { top: -16, bottom: 1, line: 1.2, belly: 0.2, back: -0.12 });
      shape(c, "#ffb9b0", () => {
        c.moveTo(-2, 0);
        c.quadraticCurveTo(-1.4, -9, 0, -12);
        c.quadraticCurveTo(1.4, -9, 2, 0);
        c.closePath();
      }, 0.6);
      c.restore();
    }
    // La tête en volume (v2), le museau clair, les joues roses.
    window.Faune.body(c, (q) => q.ellipse(FENNEC.x, y, 7.5, 6, 0, 0, TAU), "#f1c38a", { top: y - 6, bottom: y + 6, line: 1.2, belly: 0.3, shine: [FENNEC.x - 2.6, y - 3.6, 1.8] });
    shape(c, "#fff1dc", () => c.ellipse(FENNEC.x, y + 3, 4.4, 3, 0, 0, TAU), 0.8);
    window.Faune.blush(c, FENNEC.x - 5, y + 2, 1.8, 1.1, 0.5);
    window.Faune.blush(c, FENNEC.x + 5, y + 2, 1.8, 1.1, 0.5);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(FENNEC.x, y + 1.6, 1.2, 0, TAU);
    c.fill();
    c.restore();
  }
  const fennecEyes = () => [FENNEC.x, FENNEC.rock[1] - FENNEC.rock[3] + 9 - fennecPeek * 13 - 1.8];

  // ---------- Le feu de camp ----------
  // Un cercle de pierres, deux bûches croisées qui se consument, un lit de braises et un vrai feu qui danse :
  // plus petit le jour, il flambe la nuit, le vent couche les flammes, des étincelles montent. À droite, un sac
  // de chamallows et des bâtons de rechange. La nuit, près du feu, on a chaud (plus de buée devant la bouche).
  let fireAt = -99;
  let groupFireAt = -99;
  let smokeAt = 0;
  let sparkAt = 0;
  let fireSize = 1;
  const warmUntil = new Map();
  const warm = (person, t) => Math.abs(person.body.x / K - FIRE.x) < 120 || (warmUntil.get(person.id) ?? -99) > t;
  const HEARTH = { rx: 29, ry: 7.5 };
  // Les pierres du cercle : un tour d'ellipse, un peu irrégulier ; celles du fond plus petites (plus loin).
  const STONE_TONES = [["#a79d94", "#7c7169", "#ddd6cc"], ["#b39a86", "#87705f", "#e6d1bd"], ["#9c968f", "#736d68", "#d3cfc8"]];
  const STONES = Array.from({ length: 12 }, (_, i) => {
    const random = seeded(7300 + i);
    const a = (i / 12) * TAU + (random() - 0.5) * 0.25;
    const front = Math.sin(a) > 0;
    return {
      x: Math.cos(a) * HEARTH.rx, y: Math.sin(a) * HEARTH.ry - 1,
      r: (front ? 7.2 : 5.6) + random() * 1.6, tone: STONE_TONES[i % 3], tilt: (random() - 0.5) * 0.5, front,
    };
  }).sort((a, b) => a.y - b.y);
  // Les deux bûches croisées : du bout coupé (devant, en bas) vers le fond.
  const LOGS = [[-27, 0, 20, -13], [27, 0, -20, -13]];
  const COALS = [[-11, -4, 2.6], [-4, -7, 2.2], [3, -3, 2.8], [10, -6, 2.3], [-1, -1, 2], [15, -2, 1.9], [-15, -1, 1.8]];
  function stone(c, { x, y, r, tone, tilt }) {
    c.save();
    c.translate(FIRE.x + x, FIRE.y + y);
    c.rotate(tilt);
    shape(c, tone[0], () => c.ellipse(0, 0, r, r * 0.72, 0, 0, TAU), 1.4);
    c.fillStyle = tone[1];
    c.beginPath();
    c.ellipse(r * 0.12, r * 0.22, r * 0.78, r * 0.4, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = tone[2];
    c.beginPath();
    c.ellipse(-r * 0.34, -r * 0.3, r * 0.36, r * 0.17, -0.35, 0, TAU);
    c.fill();
    c.restore();
  }
  function log(c, [x0, y0, x1, y1], ember) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    c.save();
    c.translate(FIRE.x + x0, FIRE.y + y0);
    c.rotate(Math.atan2(y1 - y0, x1 - x0));
    shape(c, "#8b5a34", () => Art.roundRect(c, 0, -4.6, len, 9.2, 4.6), 1.5);
    // L'écorce.
    c.strokeStyle = "#5c381f";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(5, -1.8);
    c.lineTo(len * 0.3, -2.4);
    c.moveTo(7, 2);
    c.lineTo(len * 0.26, 1.4);
    c.moveTo(len * 0.76, 1.8);
    c.lineTo(len - 4, 1.2);
    c.stroke();
    // Le milieu charbonné, fendillé de rouge qui respire.
    c.fillStyle = "#35221d";
    c.fillRect(len * 0.4, -3.9, len * 0.36, 7.8);
    c.strokeStyle = `rgba(255, ${Math.round(120 + 90 * ember)}, 50, ${0.55 + 0.45 * ember})`;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(len * 0.43, -1.5);
    c.lineTo(len * 0.5, 0.6);
    c.lineTo(len * 0.57, -1.2);
    c.lineTo(len * 0.64, 1);
    c.moveTo(len * 0.52, 2.6);
    c.lineTo(len * 0.6, 2.2);
    c.lineTo(len * 0.7, 2.8);
    c.stroke();
    // Le bout coupé, avec ses cernes.
    shape(c, "#e3b57d", () => c.ellipse(0, 0, 2.7, 4.6, 0, 0, TAU), 1.3);
    c.strokeStyle = "#b07a46";
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(0, 0, 1.3, 2.4, 0, 0, TAU);
    c.stroke();
    c.restore();
  }
  // Les braises, qui palpitent chacune à son rythme.
  function coals(c, t, list) {
    for (const [dx, dy, r] of list) {
      const p = 0.5 + 0.5 * Math.sin(t * 2.6 + dx * 0.9);
      c.fillStyle = INK;
      c.beginPath();
      c.arc(FIRE.x + dx, FIRE.y + dy, r + 0.8, 0, TAU);
      c.fill();
      c.fillStyle = `rgb(255, ${Math.round(80 + 70 * p)}, 30)`;
      c.beginPath();
      c.arc(FIRE.x + dx, FIRE.y + dy, r, 0, TAU);
      c.fill();
      c.fillStyle = `rgba(255, 230, 140, ${0.35 + 0.5 * p})`;
      c.beginPath();
      c.arc(FIRE.x + dx - r * 0.25, FIRE.y + dy - r * 0.25, r * 0.45, 0, TAU);
      c.fill();
    }
  }

  // Les flammes : des langues en goutte, chacune avec son contour noir (dessiné d'un seul aplat dessous, ce qui
  // ne garde que la silhouette de l'ensemble), puis rouge, orange, jaune et le cœur presque blanc. Elles
  // vacillent chacune à leur rythme, le vent les couche, et des flammèches s'en détachent en montant.
  const TONGUES = [[-10, 0.6, 6.4, 0], [10, 0.66, 6.4, 1.7], [-4, 0.82, 6, 4.4], [5, 0.88, 6, 5.2], [0, 1, 8.5, 3.1]];
  const FLAME_LAYERS = [["#e2401b", 1, 1], ["#ff8a1f", 0.8, 0.72], ["#ffcd38", 0.58, 0.48], ["#fff3c4", 0.32, 0.26]];
  function tongue(c, x, base, w, h, lean) {
    c.moveTo(x - w, base);
    c.bezierCurveTo(x - w * 1.15, base - h * 0.5, x + lean * 0.4 - w * 0.3, base - h * 0.78, x + lean, base - h);
    c.bezierCurveTo(x + lean * 0.4 + w * 0.3, base - h * 0.78, x + w * 1.15, base - h * 0.5, x + w, base);
    c.quadraticCurveTo(x, base + w * 0.75, x - w, base);
  }
  // Une petite flamme posée en (x, y) (sa base), de hauteur h : pour un chamallow qui brûle.
  function lick(c, x, y, h, t, seed = 0) {
    const w = h * 0.36;
    const lean = -air.wind * h * 0.25 + Math.sin(t * 13 + seed) * h * 0.08;
    const hh = h * (0.85 + 0.15 * Math.sin(t * 17 + seed * 3));
    c.beginPath();
    tongue(c, x, y, w + 1, hh + 1.2, lean);
    c.fillStyle = INK;
    c.fill();
    for (const [color, hk, wk] of FLAME_LAYERS.slice(0, 3)) {
      c.beginPath();
      tongue(c, x, y, w * wk, hh * hk, lean * hk);
      c.fillStyle = color;
      c.fill();
    }
  }
  function flames(c, t, size, alpha) {
    if (alpha < 0.01) return;
    const age = t - fireAt;
    const boost = 1 + (age >= 0 ? 0.5 * Math.exp(-age * 0.6) : 0);
    const H = 42 * size * boost;
    const lean = -air.wind * 10 * size;
    const base = FIRE.y - 8;
    const list = TONGUES.map(([dx, k, w, ph]) => {
      const flick = 0.86 + 0.09 * Math.sin(t * 9.7 + ph * 2.3) + 0.06 * Math.sin(t * 23.1 + ph * 5);
      return { x: FIRE.x + dx * size, w: w * size, h: H * k * flick, lean: lean * (0.6 + k * 0.4) + Math.sin(t * 6.3 + ph) * 2.2 * size };
    });
    c.save();
    c.globalAlpha *= alpha;
    c.beginPath();
    for (const g of list) tongue(c, g.x, base, g.w + 1.4, g.h + 1.8, g.lean);
    c.fillStyle = INK;
    c.fill();
    for (const [color, hk, wk] of FLAME_LAYERS) {
      c.beginPath();
      for (const g of list) tongue(c, FIRE.x + (g.x - FIRE.x) * (0.4 + wk * 0.6), base, g.w * wk, g.h * hk, g.lean * hk);
      c.fillStyle = color;
      c.fill();
    }
    // Les flammèches qui se détachent et s'éteignent en montant.
    for (let i = 0; i < 4; i += 1) {
      const u = (t * 1.25 + i * 0.27 + i * i * 0.13) % 1;
      const r = (3.4 - u * 2.8) * size;
      if (r < 0.5) continue;
      const wx = FIRE.x + Math.sin(i * 2.7 + t * 0.9) * 6 * size + lean * (0.7 + u);
      const wy = base - H * (0.72 + u * 0.55);
      c.globalAlpha = alpha * (1 - u * 0.7);
      c.beginPath();
      tongue(c, wx, wy, r, r * 2.6, lean * 0.2);
      c.fillStyle = u < 0.4 ? "#ffcd38" : "#ff8a1f";
      c.fill();
    }
    c.restore();
  }

  // Le foyer : le lit de cendres, les pierres du fond, les braises et les bûches, les flammes, les pierres de
  // devant. La nuit, light le repeint par-dessus le voile, avec des pierres éclairées par le feu (sinon la
  // lumière du décor les teinte en rose).
  const NIGHT_STONE = ["#977566", "#5c4640", "#ffc796"];
  function hearth(c, t, lit = false) {
    const { x, y } = FIRE;
    const ember = 0.5 + 0.5 * Math.sin(t * 2.1);
    const paint = (s) => stone(c, lit ? { ...s, tone: NIGHT_STONE } : s);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    shape(c, lit ? "#3a2a28" : "#4d3d3a", () => c.ellipse(x, y - 2, HEARTH.rx - 2, HEARTH.ry - 1, 0, 0, TAU), 1.2);
    for (const s of STONES) if (!s.front) paint(s);
    coals(c, t, COALS.slice(0, 4));
    for (const l of LOGS) log(c, l, ember);
    coals(c, t, COALS.slice(4));
    flames(c, t, fireSize, 1);
    for (const s of STONES) if (s.front) paint(s);
    c.restore();
  }
  function fireplace(c, t, day) {
    const { x, y } = FIRE;
    fireSize = 0.7 + 0.3 * smooth(0.3, 0.8, 1 - day);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    // Le sable noirci autour.
    c.fillStyle = "rgba(70, 40, 34, .25)";
    c.beginPath();
    c.ellipse(x, y + 1, HEARTH.rx + 13, HEARTH.ry + 4.5, 0, 0, TAU);
    c.fill();
    hearth(c, t);
    mallowBag(c);
    // La bûche-siège, à gauche.
    const lx = (LOG.x1 + LOG.x2) / 2 / K;
    const ly = LOG.y1 / K + 5;
    shape(c, "#8a5530", () => Art.roundRect(c, lx - 19, ly - 6, 38, 11, 5.5), 1.4);
    shape(c, "#d8a36a", () => c.ellipse(lx + 18, ly - 0.5, 3.2, 5.4, 0, 0, TAU), 1.2);
    c.strokeStyle = "rgba(90, 50, 25, .7)";
    c.lineWidth = 0.9;
    c.beginPath();
    c.ellipse(lx + 18, ly - 0.5, 1.4, 2.6, 0, 0, TAU);
    c.moveTo(lx - 12, ly - 2);
    c.lineTo(lx + 6, ly - 2);
    c.moveTo(lx - 6, ly + 2);
    c.lineTo(lx + 10, ly + 2);
    c.stroke();
    c.restore();
    // Un filet de fumée le jour, et des étincelles qui montent de temps en temps.
    if (day > 0.4 && t > smokeAt) {
      smokeAt = t + 0.3;
      burst("smoke", x + (Math.random() - 0.5) * 8, y - 8 - 30 * fireSize, 1, t, { spread: 6, up: 26 });
    }
    if (t > sparkAt) {
      sparkAt = t + 0.3 + Math.random() * 0.6;
      burst("spark", x + (Math.random() - 0.5) * 14, y - 16, 1, t, { spread: 24, up: 60 });
    }
  }

  // ---------- Les chamallows ----------
  // ↓ devant le feu ou le sac (ou assis sur la bûche) : on prend un bâton et on pique un chamallow au bout.
  // Tourné vers le feu, on le tend au-dessus des flammes (on tient le bâton plus ou moins loin selon la
  // distance) et il grille : blanc, doré, brun… puis il prend feu (↓ : on souffle dessus), et s'il brûle trop
  // longtemps il tombe dans le feu. ↓ quand il y a un chamallow au bout : on le mange, en trois bouchées (on
  // peut l'emporter et le manger plus loin). Un bâton vide : ↓ près du sac pour en remettre un. Chacun voit
  // les chamallows des autres (leurs gestes partent avec eux) ; manger nourrit un peu, une fois de temps en temps.
  const MALLOW_STORE = "monde.erg.chamallow";
  const MALLOW_EVERY = 4 * 60 * 1000;
  const BAG = { x: 375, y: floorY(375) };
  const EAT = { reach: 0.32, bite: 0.28, bites: 3 };
  const EAT_END = EAT.reach + EAT.bite * EAT.bites + 0.12;
  const sticks = new Map();
  // Du cru au charbon : la couleur suit la cuisson.
  const ROAST = [[0, [255, 250, 242]], [0.45, [251, 231, 192]], [0.95, [234, 168, 78]], [1.3, [168, 100, 44]], [1.75, [58, 36, 24]], [3, [34, 21, 16]]];
  function roastColor(r) {
    let i = 0;
    while (i < ROAST.length - 2 && r > ROAST[i + 1][0]) i += 1;
    const [r0, a] = ROAST[i];
    const [r1, b] = ROAST[i + 1];
    const k = clamp((r - r0) / (r1 - r0), 0, 1);
    return `rgb(${a.map((v, j) => Math.round(lerp(v, b[j], k))).join(", ")})`;
  }
  const QUALITY = [
    { upTo: 0.3, text: "ENCORE CRU… MAIS ÇA PASSE", color: "#fff6e8", sound: "pop", food: 6 },
    { upTo: 0.75, text: "TIÈDE ET TOUT MOU", color: "#fbe7c0", sound: "slurp", food: 8 },
    { upTo: 1.2, text: "PARFAIT, DORÉ ET FONDANT !", color: "#ffd36b", sound: "slurp", food: 12 },
    { upTo: 1.55, text: "BIEN GRILLÉ, CROUSTILLANT", color: "#e9a35a", sound: "crunch", food: 9 },
    { upTo: 99, text: "BEURK. DU CHARBON.", color: "#b8b0aa", sound: "crunch", food: 3 },
  ];
  const quality = (r) => QUALITY.find((q) => r <= q.upTo);
  const sayAbove = (person, text, t, opts) => note(`mallow-${person.id}`, person.body.x, person.body.y - 112, text, t, opts);
  // La main (le bras qui pend, sur le côté où l'on regarde) et la bouche, en coordonnées de l'image : chez
  // l'œuf elle est bas sur le ventre, chez les persos dessinés sous la tête.
  const handOf = (person) => {
    const body = person.body;
    const top = (Art.topOf?.(person) || 50) / K;
    return [body.x / K + ((body.d || 1) * 21) / K, body.y / K - top * 0.28];
  };
  const mouthOf = (person) => {
    const body = person.body;
    const top = (Art.topOf?.(person) || 50) / K;
    const drawn = window.WorldPersos?.height?.(person);
    return [body.x / K + ((body.d || 1) * (drawn ? 4 : 8)) / K, body.y / K - top * (drawn ? 0.66 : 0.3)];
  };

  // ↓ devant le feu ou le sac, ou assis sur la bûche.
  function mallowUse(person, t) {
    const s = sticks.get(person.id);
    if (s && s.eat !== null) return;
    if (s?.fire) return blowOut(person, s, t);
    if (s?.mallow) return startEating(person, s, t);
    if (window.WorldMaps.desktop && t - groupFireAt > 5) {
      const company = lastCrowd.filter((p) => Math.abs(p.body.x / K - FIRE.x) < 150 && Math.abs(p.body.y / K - FIRE.y) < 150).length;
      if (company > 1) {
        groupFireAt = t;
        burst("spark", FIRE.x, FIRE.y - 14, 8, t, { spread: 42, up: 72, area: 26 });
        sayAbove(person, "Chamallows en équipe. Le dernier qui pique le bâton fait la vaisselle.", t, { dur: 2.8 });
      }
    }
    const [hx, hy] = handOf(person);
    sticks.set(person.id, {
      mallow: true, roast: 0, fire: false, eat: null, bites: 0, wasFire: false,
      ang: s ? s.ang : -Math.PI / 2 + (person.body.d || 1) * 0.6, reach: s ? s.reach : 30,
      hand: [hx, hy], tip: [hx, hy - 30], mouth: mouthOf(person), sizzle: 0, blowAt: -9, biteAt: -9, seed: hash(person.id) % 7,
    });
    sfx("papier", BAG.x, BAG.y, 0.45);
    later(t + 0.22, () => sfx("pop", BAG.x, BAG.y - 10, 0.5));
    if (nightOn > 0.4) warmUntil.set(person.id, t + 90);
    if (person.isMe) sayAbove(person, s ? "UN AUTRE !" : "TENDS-LE AU-DESSUS DU FEU", t, { dur: 2.2 });
  }
  function startEating(person, s, t) {
    s.eat = t;
    s.bites = 0;
  }
  function blowOut(person, s, t) {
    s.fire = false;
    s.roast = Math.max(s.roast, 1.8);
    s.blowAt = t;
    burst("smoke", s.tip[0], s.tip[1] - 4, 6, t, { spread: 30, up: 30, area: 6 });
    sfx("psst", s.tip[0], s.tip[1], 0.5);
    sayAbove(person, "PFFFT !", t, { dur: 1.4 });
  }
  function finishEating(person, s, t) {
    const q = quality(s.wasFire ? 99 : s.roast);
    s.mallow = false;
    s.eat = null;
    s.roast = 0;
    sayAbove(person, q.text, t, { big: true, color: q.color, dur: 2.6 });
    if (q.food >= 10) burst("spark", s.mouth[0], s.mouth[1] - 6, 8, t, { spread: 70, up: 50, area: 8 });
    if (q.food <= 2) burst("smoke", s.mouth[0], s.mouth[1], 4, t, { spread: 20, up: 20, area: 4 });
    if (!person.isMe) return;
    // Un petit apport (3 à 12 points de faim sur 100), une fois toutes les 4 minutes : le reste du temps,
    // c'est juste bon. Le délai ne part pas si la faim est déjà pleine (rien de gagné, rien de perdu).
    let last = 0;
    try { last = Number(localStorage.getItem(MALLOW_STORE)) || 0; } catch {}
    const needs = window.WorldNeeds?.state;
    if (needs?.ready && needs.food >= 99) return;
    if (Date.now() - last < MALLOW_EVERY) return;
    try { localStorage.setItem(MALLOW_STORE, String(Date.now())); } catch {}
    Maps.nourish?.({ f: q.food });
    note(`mallow-faim-${person.id}`, person.body.x, person.body.y - 132, `+${q.food} FAIM`, t, { color: "#ffd36b", dur: 1.8 });
  }

  // La chaleur au point (x, y) : forte au cœur des flammes, nulle à une vingtaine d'unités.
  function heatAt(x, y) {
    const d = Math.hypot((x - FIRE.x) / (15 * fireSize + 3), (y - (FIRE.y - 8 - 17 * fireSize)) / (20 * fireSize + 3));
    return clamp(1.25 - d, 0, 1);
  }
  function easeAngle(from, to, k) {
    let d = to - from;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return from + d * k;
  }
  // Chaque image : où est le bâton (la main suit le perso, le bout vise le feu, la bouche ou le ciel), la
  // cuisson, le chamallow qui prend feu ou tombe, et les bouchées.
  function roastAll(t, dt, crowd) {
    const here = new Set();
    for (const person of crowd) {
      const s = sticks.get(person.id);
      if (!s) continue;
      const body = person.body;
      if (body.climb || body.swim) {
        sticks.delete(person.id);
        continue;
      }
      here.add(person.id);
      const d = body.d || 1;
      const [hx, hy] = handOf(person);
      s.hand = [hx, hy];
      s.mouth = mouthOf(person);
      const eating = s.eat !== null ? t - s.eat : -1;
      const toFire = FIRE.x - hx;
      const aim = eating < 0 && s.mallow && Math.sign(toFire) === d && Math.abs(toFire) < 72 && Math.abs(body.y / K - FIRE.y) < 40;
      let tx;
      let ty;
      if (eating >= 0) {
        // Le chamallow juste devant la bouche (le bout du bâton dépasse un peu de l'autre côté).
        tx = s.mouth[0] + d * 2;
        ty = s.mouth[1];
      }
      else if (aim) {
        tx = FIRE.x - d * 2 + Math.sin(t * 1.7 + s.seed) * 3;
        ty = FIRE.y - 8 - 17 * fireSize + Math.sin(t * 1.1) * 3;
      } else {
        tx = hx + d * 20;
        ty = hy - 28;
      }
      const k = 1 - Math.exp(-dt * (eating >= 0 ? 14 : 7));
      s.ang = easeAngle(s.ang, Math.atan2(ty - hy, tx - hx), k);
      s.reach = lerp(s.reach, clamp(Math.hypot(tx - hx, ty - hy) + (eating >= 0 ? 4 : 0), 16, 62), k);
      s.tip = [hx + Math.cos(s.ang) * s.reach, hy + Math.sin(s.ang) * s.reach];
      if (!s.mallow) continue;
      if (eating < 0) {
        const heat = heatAt(s.tip[0] - Math.cos(s.ang) * 3, s.tip[1] - Math.sin(s.ang) * 3);
        s.roast += (heat * dt) / 6 + (s.fire ? dt * 0.12 : 0);
        if (heat > 0.3 && t > s.sizzle) {
          s.sizzle = t + 0.7 + Math.random() * 0.6;
          sfx("crackle", s.tip[0], s.tip[1], 0.25);
        }
        if (!s.fire && s.roast > 1.5 && !s.wasFire) {
          s.fire = true;
          s.wasFire = true;
          sfx("whoosh", s.tip[0], s.tip[1], 0.35);
          if (person.isMe) sayAbove(person, "IL BRÛLE ! ↓ POUR SOUFFLER", t, { big: true, color: "#ff8a1f", dur: 2.4 });
        }
        if (s.fire && s.roast > 2.5) {
          s.fire = false;
          s.mallow = false;
          s.roast = 0;
          burst("spark", s.tip[0], s.tip[1], 10, t, { spread: 60, up: 40, area: 6 });
          sfx("sss", s.tip[0], s.tip[1], 0.4);
          sayAbove(person, "PLOC… IL EST TOMBÉ", t, { dur: 2.2 });
        }
        continue;
      }
      // Manger : le bâton vient à la bouche, trois bouchées, puis il repart vide.
      const bites = clamp(Math.floor((eating - EAT.reach) / EAT.bite) + 1, 0, EAT.bites);
      if (bites > s.bites) {
        s.bites = bites;
        s.biteAt = t;
        const q = quality(s.wasFire ? 99 : s.roast);
        sfx(q.sound, s.mouth[0], s.mouth[1], 0.4);
        const from = bits.length;
        burst("crumb", s.tip[0], s.tip[1], 4, t, { spread: 40, up: 30, area: 4 });
        for (let i = from; i < bits.length; i += 1) bits[i].tint = roastColor(s.roast);
      }
      if (eating > EAT_END) finishEating(person, s, t);
    }
    for (const id of sticks.keys()) if (!here.has(id)) sticks.delete(id);
  }

  // Le chamallow, piqué sur le bâton (repère du bâton : x le long, vers le bout) : un petit cylindre moelleux
  // qui gonfle en dorant puis se ratatine en brûlant, avec sa croûte, son reflet et les bouchées en moins.
  function mallow(c, s, t) {
    const r = s.roast;
    const puff = 1 + 0.12 * smooth(0.3, 1, r) - 0.16 * smooth(1.3, 2.2, r);
    const L = 11 * puff;
    const H = 9.5 * puff;
    const left = L * (1 - s.bites / EAT.bites);
    if (left <= 0.3) return;
    const x0 = -L / 2 - 2;
    const x1 = x0 + left;
    const body = () => {
      c.beginPath();
      c.moveTo(x1, -H / 2);
      if (s.bites > 0) {
        c.quadraticCurveTo(x1 - H * 0.42, -H * 0.25, x1, 0);
        c.quadraticCurveTo(x1 - H * 0.42, H * 0.25, x1, H / 2);
      } else {
        c.quadraticCurveTo(x1 + 2.6, -H / 2, x1 + 2.6, 0);
        c.quadraticCurveTo(x1 + 2.6, H / 2, x1, H / 2);
      }
      c.lineTo(x0, H / 2);
      c.quadraticCurveTo(x0 - 2.6, H / 2, x0 - 2.6, 0);
      c.quadraticCurveTo(x0 - 2.6, -H / 2, x0, -H / 2);
      c.closePath();
    };
    body();
    c.fillStyle = roastColor(r);
    c.fill();
    c.save();
    c.clip();
    // La croûte qui dore par en dessous (le côté du feu), puis les cloques.
    const crust = smooth(0.35, 1.1, r) * (1 - smooth(1.4, 1.9, r));
    if (crust > 0.02) {
      c.globalAlpha = crust * 0.7;
      c.fillStyle = "#b8661f";
      c.fillRect(x0 - 3, H * 0.18, left + 6, H);
      c.globalAlpha = crust;
      c.fillStyle = "#c97a2c";
      for (const [bx, by, br] of [[0.2, -0.15, 1.1], [0.55, 0.1, 1.4], [0.8, -0.25, 0.9], [0.35, 0.3, 1]]) {
        if (x0 + left * bx > x1 - 1) continue;
        c.beginPath();
        c.arc(x0 + left * bx, H * by, br, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    // Brûlé : des craquelures sombres.
    if (r > 1.35) {
      c.strokeStyle = "rgba(20, 10, 8, .8)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x0, -1);
      c.lineTo(x0 + left * 0.3, 1.5);
      c.lineTo(x0 + left * 0.55, -1.5);
      c.lineTo(x0 + left * 0.8, 1);
      c.stroke();
    }
    c.restore();
    body();
    c.lineWidth = 1.2;
    c.strokeStyle = INK;
    c.stroke();
    // Le reflet, qui disparaît quand il brunit.
    const shine = 1 - smooth(0.8, 1.35, r);
    if (shine > 0.02) {
      c.save();
      c.globalAlpha *= shine;
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.ellipse(x0 + Math.min(3, left * 0.4), -H * 0.22, Math.min(2.6, left * 0.3), 1.1, 0, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  function drawStick(c, s, t) {
    const [hx, hy] = s.hand;
    const ca = Math.cos(s.ang);
    const sa = Math.sin(s.ang);
    const [tx, ty] = s.tip;
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    // Le bâton dépasse un peu derrière la main ; sa pointe sort de l'autre côté du chamallow.
    const bx = hx - ca * 12;
    const by = hy - sa * 12;
    const px = tx + ca * 6.5;
    const py = ty + sa * 6.5;
    c.strokeStyle = INK;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(px, py);
    c.stroke();
    c.strokeStyle = "#a8743f";
    c.lineWidth = 1.8;
    c.stroke();
    // La pointe noircie à force de passer dans le feu.
    c.strokeStyle = "#3a261c";
    c.beginPath();
    c.moveTo(tx - ca * 4, ty - sa * 4);
    c.lineTo(px, py);
    c.stroke();
    if (s.mallow) {
      c.save();
      c.translate(tx, ty);
      c.rotate(s.ang);
      if (ca < 0) c.scale(1, -1);
      mallow(c, s, t);
      c.restore();
      // Le fil de chamallow fondu qui s'étire entre la bouche et le bâton, juste après une bouchée.
      const pull = t - s.biteAt;
      if (s.eat !== null && pull < 0.22 && s.roast > 0.4 && s.roast < 1.4) {
        const [mx, my] = s.mouth;
        c.strokeStyle = "#fff1d6";
        c.lineWidth = 1.3 * (1 - pull / 0.22);
        c.beginPath();
        c.moveTo(mx, my);
        c.quadraticCurveTo((mx + tx) / 2, (my + ty) / 2 + 4, tx, ty);
        c.stroke();
      }
      if (s.fire) lick(c, tx, ty - 3, 13, t, s.seed);
    }
    // On souffle : trois traits d'air de la bouche vers le bout.
    const blowing = t - s.blowAt;
    if (blowing >= 0 && blowing < 0.4) {
      const [mx, my] = s.mouth;
      c.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - blowing / 0.4)})`;
      c.lineWidth = 1.2;
      for (const off of [-3, 0, 3]) {
        c.beginPath();
        c.moveTo(lerp(mx, tx, 0.2 + blowing), lerp(my, ty, 0.2 + blowing) + off);
        c.lineTo(lerp(mx, tx, 0.45 + blowing), lerp(my, ty, 0.45 + blowing) + off);
        c.stroke();
      }
    }
    c.restore();
  }
  // Devant les gens. La nuit, light les repeint par-dessus le voile quand ils sont dans la lumière du feu.
  function drawSticks(c, t, lit = 0) {
    for (const s of sticks.values()) {
      if (!lit) {
        drawStick(c, s, t);
        continue;
      }
      const near = Math.max(s.fire ? 1 : 0, 1 - smooth(30, 90, Math.hypot(s.tip[0] - FIRE.x, s.tip[1] - FIRE.y + 20)));
      if (near < 0.02) continue;
      c.save();
      c.globalAlpha = lit * near * 0.9;
      drawStick(c, s, t);
      c.restore();
    }
  }
  // Le sac de chamallows ouvert (deux qui dépassent, un tombé dans le sable) et deux bâtons de rechange.
  function mallowBag(c) {
    const { x, y } = BAG;
    for (const [x0, y0, x1, y1] of [[-4, 4, 20, 6.5], [-1, 6.5, 22, 3.5]]) {
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + x0, y + y0);
      c.lineTo(x + x1, y + y1);
      c.stroke();
      c.strokeStyle = "#a8743f";
      c.lineWidth = 1.6;
      c.stroke();
    }
    const puffy = (px, py, w, h) => shape(c, "#fffaf2", () => Art.roundRect(c, px - w / 2, py - h / 2, w, h, 2.2), 1.1);
    puffy(x - 3, y - 18, 6, 5.4);
    puffy(x + 2.6, y - 19, 6, 5.4);
    c.beginPath();
    c.moveTo(x - 7.5, y + 1);
    c.lineTo(x - 8.5, y - 14);
    c.lineTo(x - 5.5, y - 17);
    c.lineTo(x - 2.5, y - 15);
    c.lineTo(x + 0.8, y - 17.5);
    c.lineTo(x + 4, y - 15);
    c.lineTo(x + 7.5, y - 17);
    c.lineTo(x + 8.5, y + 1);
    c.closePath();
    c.fillStyle = "#fff4f6";
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "#ff9ec4";
    for (let i = 0; i < 5; i += 1) c.fillRect(x - 8 + i * 4, y - 18, 2, 20);
    c.restore();
    c.lineWidth = 1.3;
    c.strokeStyle = INK;
    c.stroke();
    shape(c, "#ff6fa8", () => Art.roundRect(c, x - 5, y - 10, 10, 5.5, 2), 0.9);
    shape(c, "#fffaf2", () => Art.roundRect(c, x - 2, y - 8.8, 4, 3.2, 1.2), 0.6);
    puffy(x + 10, y + 1, 6, 5.4);
  }

  // ---------- Les fouilles ----------
  // Chaque jour (à minuit, heure de Paris à peu près), trois endroits du sable brillent : il y a quelque chose
  // dessous. ↓ dessus creuse ; au troisième coup de pelle, la trouvaille saute du trou (la même chez tout le
  // monde : le jour la choisit). Le trou se rebouche tout seul avec le vent.
  const DIG_SPOTS = [60, 190, 452, 530, 1030, 1320, 1490, 1530];
  const FINDS = [
    { text: "UN POISSON FOSSILE ! LE DÉSERT ÉTAIT UNE MER", item: "fossil" },
    { text: "UNE BABOUCHE. LA DROITE !", item: "slipper" },
    { text: "UN CRÂNE DE BÉLIER", item: "skull" },
    { text: "UNE VIEILLE CLÉ. ELLE OUVRE QUOI ?", item: "key" },
    { text: "UN SABLIER QUI COULE À L'ENVERS", item: "hourglass" },
    { text: "DES DATTES SÉCHÉES. MIAM", item: "dates", food: true },
    { text: "« LE KEBAB, C'EST À GAUCHE »", item: "bottle" },
    { text: "UNE PIÈCE TROP VIEILLE POUR LE KAFBAR", item: "coin" },
  ];
  const DIG_STORE = "monde-erg-fouilles";
  const dug = new Map();
  let today = { day: -1, spots: [] };
  function digSpots(t) {
    const day = Math.floor((t + 3600) / 86400);
    if (today.day !== day) {
      const random = seeded(day * 7 + 3);
      const order = DIG_SPOTS.map((x, i) => ({ x, i, r: random() })).sort((a, b) => a.r - b.r).slice(0, 3);
      today = { day, spots: order.map(({ x, i }, n) => ({ x, key: `${day}:${i}`, find: FINDS[Math.floor(seeded(day * 13 + i)() * FINDS.length)], n })) };
    }
    return today.spots;
  }
  function spotAt(person) {
    const body = person.body;
    if (!body.ground || !land.surfaces.includes(body.ground) || body.sit || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    const spot = digSpots(lastT).find((s) => Math.abs(x - s.x) <= 16 && !dug.get(s.key)?.done);
    return spot ? { x: spot.x, half: 16, use: (p, t) => dig(spot, p, t) } : null;
  }
  function dig(spot, person, t) {
    const state = dug.get(spot.key) || { digs: 0, at: t, done: 0, last: -99 };
    if (t - state.last < 0.3) return;
    state.last = t;
    state.digs += 1;
    state.at = t;
    dug.set(spot.key, state);
    const y = floorY(spot.x);
    burst("sand", spot.x, y - 3, 10, t, { spread: 120, up: 170, area: 10 });
    burst("dust", spot.x, y - 2, 3, t, { spread: 60, up: 10, area: 10 });
    sfx("dig", spot.x, y, 0.7);
    if (state.digs < 3) {
      note("dig", P(spot.x), P(y - 150), ["ÇA CREUSE…", "ENCORE UN COUP…"][state.digs - 1], t, { big: true, color: "#ffd36b", dur: 1.4 });
      return;
    }
    state.done = t;
    const { find } = spot;
    toss(find.item, spot.x, y - 6, t, { vx: 24, floor: y, stay: 40 });
    sfx("jackpot", spot.x, y, 0.35);
    note("dig", P(spot.x), P(y - 158), find.text, t, { big: true, color: "#ffd36b", dur: 3.6 });
    if (find.food && person.isMe) {
      let last = 0;
      try { last = Number(localStorage.getItem(DIG_STORE)) || 0; } catch {}
      if (Date.now() - last >= FOOD_EVERY) {
        try { localStorage.setItem(DIG_STORE, String(Date.now())); } catch {}
        Maps.nourish?.({ f: 10 });
      }
    }
  }
  // Les trous (un creux qui s'agrandit à chaque coup, le tas de sable à côté), puis le sable qui revient.
  function holes(c, t) {
    for (const spot of digSpots(t)) {
      const state = dug.get(spot.key);
      if (!state) continue;
      const age = t - state.at;
      const fill = smooth(60, 120, age);
      if (fill >= 1) continue;
      const size = Math.min(3, state.digs) * (1 - fill);
      const y = floorY(spot.x);
      shape(c, "rgba(150, 78, 30, .5)", () => c.ellipse(spot.x, y + 1, 6 + size * 4, 1.8 + size * 0.9, 0, 0, TAU), 0);
      shape(c, "#f2c47e", () => c.ellipse(spot.x - 14 - size * 2, y - 0.5, 3 + size * 2.4, 1.6 + size * 1.1, 0, Math.PI, 0), 0.9);
    }
  }
  // Ce qui brille encore dans le sable (une petite étincelle de temps en temps).
  function digGlints(c, t, alpha = 1) {
    for (const spot of digSpots(t)) {
      if (dug.get(spot.key)?.done) continue;
      const k = (t * 0.36 + spot.n * 0.31) % 1;
      if (k > 0.12) continue;
      c.save();
      c.globalAlpha *= alpha * Math.sin((k / 0.12) * Math.PI);
      sparkle(c, spot.x + 2, floorY(spot.x) - 3, 6, "#fffbe0");
      c.restore();
    }
  }

  // La jarre enterrée, en coupe sous le sol : ↓ juste au-dessus, on tape du pied. Elle tressaute tout en bas.
  // La nuit, deux yeux luisent dans son col.
  const BURIED_MOUTH = [639, 858];
  let buriedAt = -99;
  const JAR_LINES = ["quelque chose dort, tout en bas", "trop profond pour creuser", "la jarre a bougé ?!", "toc… toc… rien"];
  function tapJar(person, t) {
    buriedAt = t;
    kick("buried", t + 0.25);
    const x = person.body.x / K;
    burst("sand", x, floorY(x) - 2, 6, t, { spread: 80, up: 90, area: 10 });
    sfx("thunk", 610, 860, 0.3);
    note("buried", P(610), P(555), pick(JAR_LINES, person, t, 50), t, { dur: 2.6 });
  }

  // La vieille clé plantée dans le sable, à côté du feu (elle est dans l'image) : ↓ devant, on tire dessus.
  // Elle ne vient pas. Quelque chose de très gros est accroché au bout, et parfois, ça tire de l'autre côté.
  const KEY_LINES = ["COINCÉE.", "ELLE NE BOUGE PAS D'UN POIL", "IL Y A QUOI, AU BOUT ?", "ÇA TIRE DE L'AUTRE CÔTÉ !"];
  let tugAt = -99;
  function tugKey(person, t) {
    if (t - tugAt < 0.5) return;
    tugAt = t;
    kick("key", t);
    burst("sand", 408, 700, 7, t, { spread: 70, up: 110, area: 20 });
    sfx("dig", 408, 700, 0.5);
    const line = pick(KEY_LINES, person, t, 53);
    if (line === KEY_LINES[3]) {
      later(t + 0.4, () => {
        kick("key", t + 0.4);
        burst("dust", 408, 702, 6, t + 0.4, { spread: 80, up: 10, area: 30 });
        sfx("thunk", 408, 760, 0.7);
      });
    }
    note("key", P(405), P(560), line, t, { big: true, color: "#ffd36b", dur: 2.4 });
  }

  // ---------- Les traces de pas ----------
  // Qui marche sur le sable laisse des traces, un pied puis l'autre. Le vent les efface petit à petit (plus vite
  // dans les rafales, d'un coup dans la tempête). Chacun voit celles qu'il a vu faire.
  const prints = [];
  const stepOf = new WeakMap();
  function footsteps(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      if (!body.ground || body.sit || body.climb || Math.abs(body.vx) < 30 || !SANDY.has(body.ground) || body.sliding) continue;
      const step = stepOf.get(person) || { x: body.x, foot: 0 };
      stepOf.set(person, step);
      if (Math.abs(body.x - step.x) < 11) continue;
      step.x = body.x;
      step.foot ^= 1;
      prints.push({ x: body.x / K - body.d * 3, y: body.y / K, foot: step.foot, wear: 0 });
      if (prints.length > 180) prints.shift();
      if (Math.abs(body.vx) > 200 && Math.random() < 0.5) burst("sand", body.x / K - body.d * 6, body.y / K - 2, 2, t, { spread: 30, up: 50, vx: -body.d * 40 });
    }
  }
  function drawPrints(c, dt) {
    const wear = dt * (0.035 + air.gust * 0.25 + air.storm * 2.5);
    const before = c.globalAlpha;
    for (let i = prints.length - 1; i >= 0; i -= 1) {
      const p = prints[i];
      p.wear += wear;
      if (p.wear >= 1) {
        prints.splice(i, 1);
        continue;
      }
      const x = p.x + (p.foot ? 2 : -2);
      const y = p.y + (p.foot ? 1.4 : -0.4);
      c.globalAlpha = before * (1 - p.wear);
      c.fillStyle = "rgba(255, 236, 190, .55)";
      c.beginPath();
      c.ellipse(x, y - 1, 3.6, 1.2, 0, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(160, 82, 30, .45)";
      c.beginPath();
      c.ellipse(x, y, 3.2, 1.2, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = before;
  }

  // ---------- La flèche SAHARA (c'était « BIENTÔT », puis « ARMADILLO ») ----------
  // ↓ devant : elle fait un tour sur son poteau. Le vent la fait trembler, la tempête la secoue dans tous les
  // sens.
  const POST = { x: 1615, w: 14, top: 634, bottom: 686 };
  let spinAt = -99;
  let spinTurns = 1;
  let signNudge = -99;
  function signAngle(t) {
    const age = t - spinAt;
    let angle = age >= 0 && age < 2.2 ? spinTurns * TAU * ease(age / 2.2) : 0;
    const nudge = t - signNudge;
    if (nudge >= 0 && nudge < 2) angle += Math.sin(nudge * 9) * Math.exp(-nudge * 2.2) * 0.5;
    return angle + Math.sin(t * 2.1) * 0.1 * air.gust + Math.sin(t * 6.3) * 1.3 * air.storm;
  }
  function signText(c) {
    Ink.signText(c, "SAHARA", 1612, 660, { size: 13, color: "#fff4e0", seed: 91, line: 3.2 });
  }
  function sign(c, t) {
    const angle = signAngle(t);
    const k = Math.cos(angle);
    const piece = picked?.board;
    if (Math.abs(1 - k) < 0.002 || !piece) {
      signText(c);
      return;
    }
    c.drawImage(piece.patch, piece.x, piece.y, piece.w, piece.h);
    // Le poteau, repeint là où la planche le cachait.
    shape(c, "#c06a2a", () => c.rect(POST.x - POST.w / 2, POST.top, POST.w, POST.bottom - POST.top), 1.4);
    c.save();
    c.translate(POST.x, 0);
    c.scale(Math.abs(k) < 0.04 ? 0.04 * Math.sign(k || 1) : k, 1);
    c.translate(-POST.x, 0);
    c.drawImage(piece.sprite, piece.x, piece.y, piece.w, piece.h);
    if (k > 0.25) signText(c);
    c.restore();
  }
  const SOON_LINES = ["par là : le Sahara", "attention, ça souffle", "le Sahara, puis Armadillo", "tiens ton chapeau, là-bas"];
  function soonSign(person, t) {
    spinAt = t;
    spinTurns = 1;
    sfx("whoosh", 1615, 650, 0.3);
    note("edge", P(1600), P(552), pick(SOON_LINES, person, t, 52), t, { dur: 2.8 });
  }
  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ devant le puits se voit chez tout le monde,
  // comme atterrir sur la colonne ou glisser sur la dune. ↓ devant : x et la demi-largeur de la zone, en
  // coordonnées de l'image (debout sur le sable). hint : où mettre la flèche, si au-dessus de la tête elle
  // cacherait l'objet.
  const USES = [
    { x: 338, half: 48, use: mallowUse },
    { x: 405, half: 18, use: tugKey },
    { x: 610, half: 22, use: tapJar },
    { x: 700, half: 34, use: pushColumn },
    { x: 864, half: 16, use: (p, t) => hug(p, t, 0) },
    { x: WELL.x, half: 48, hint: [WELL.x, 514], use: haul },
    { x: 1118, half: 62, use: rummage },
    { x: 1228, half: 16, use: rattleJars },
    { x: 1272, half: 16, use: (p, t) => hug(p, t, 1) },
    { x: 1420, half: 40, use: knockTree },
    { x: 1612, half: 30, use: soonSign },
  ];
  function useAt(person) {
    const body = person.body;
    if (!body.ground || !land.surfaces.includes(body.ground) || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => Math.abs(x - u.x) <= u.half) || null;
  }

  // Ce qui se passe quand on atterrit quelque part (même instant chez tout le monde : body.landed).
  function landedOn(person, ground, t) {
    const body = person.body;
    const x = body.x / K;
    const y = body.y / K;
    if (CAPITAL.includes(ground)) shakeColumn(t, 0.6);
    else if (TREE.has(ground)) {
      twigs(x, y + 4, t, 3);
      sfx("crunch", x, y, 0.25);
      if (nightOn < 0.5) scare(t);
    } else if (ground === JAR_A || ground === JAR_B) {
      kick(ground === JAR_A ? "jar0" : "jar1", t);
      sfx("clink", x, y, 0.4);
    } else if (CART_TOP.includes(ground)) {
      wheelAt = t;
      lanternAt = t;
      sfx("grince", x, y, 0.35);
    } else if (ground === BEAM) {
      beamAt = t;
      sfx("grince", x, y, 0.4);
    } else if (ground === SIGN_TOP) {
      signNudge = t;
      sfx("thunk", x, y, 0.3);
    } else if (ground === LOG) sfx("thunk", x, y, 0.2);
    // Un atterrissage un peu fort sur le sable soulève un nuage.
    if (SANDY.has(ground) && (body.landSpeed || 0) > 260) burst("dust", x, y - 2, 5, t, { spread: 90, up: 12, area: 18 });
  }

  const seen = new WeakMap();
  let wellChorusAt = -99;
  function uses(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const was = seen.get(person) || { down: true, landed: body.landed, bounced: body.bounced, sliding: body.sliding };
      const down = Boolean(body.k & KEY.down);
      if (down && !was.down) {
        const stick = sticks.get(person.id);
        if (stick?.fire) blowOut(person, stick, t);
        else if (body.ground === RIM && !body.sit) {
          shout(person, t);
          const callers = window.WorldMaps.desktop ? crowd.filter((p) => Math.abs(p.body.x / K - WELL.x) < 150 && Math.abs(p.body.y / K - 625) < 120).length : 0;
          if (callers > 1 && t - wellChorusAt > 6) {
            wellChorusAt = t;
            sayAbove(person, "À plusieurs dans le puits : toujours personne au fond.", t, { dur: 2.6 });
            burst("grain", WELL.x, WELL.mouth[1], 3, t, { spread: 34, up: 22, area: 20 });
          }
        }
        else if (body.ground === LOG) mallowUse(person, t);
        else {
          const spot = spotAt(person) || useAt(person);
          if (spot) spot.use(person, t);
          else if (stick?.mallow && stick.eat === null) startEating(person, stick, t);
        }
      }
      if (body.landed !== was.landed && body.ground) landedOn(person, body.ground, t);
      // Les tapis roulés : on rebondit dessus, ils s'écrasent et crachent leur poussière.
      if (body.bounced !== was.bounced) {
        kick("carpets", t);
        lanternAt = t;
        burst("dust", body.x / K, 584, 6, t, { spread: 80, up: 20, area: 50 });
      }
      // Les dunes : whoosh au départ, puis une gerbe de sable derrière soi.
      if (body.sliding && !was.sliding) sfx("whoosh", body.x / K, body.y / K, 0.55);
      if (body.sliding && Math.random() < 0.7) burst("sand", body.x / K - 6, body.y / K - 2, 1, t, { spread: 50, up: 120, vx: -Math.sign(body.vx || 1) * 60 });
      seen.set(person, { down, landed: body.landed, bounced: body.bounced, sliding: body.sliding });
    }
  }

  // La petite flèche au-dessus de ma tête : ↓ devant un objet, sur un reflet du sable ou sur la margelle.
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me) return;
    const body = me.body;
    const rim = body.ground === RIM && !body.sit && Math.abs(body.vx) < 60;
    const spot = rim ? null : spotAt(me) || useAt(me);
    if (!spot && !rim) return;
    const x = spot?.hint ? P(spot.hint[0]) : spot ? clamp(body.x, P(spot.x - spot.half), P(spot.x + spot.half)) : body.x;
    const y = (spot?.hint ? P(spot.hint[1]) : body.y - 92) + Math.sin(t * 6) * 4;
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

  // ---------- Le vent, la tempête et les petits bruits ----------

  // Les crêtes d'où le vent arrache le sable (la petite dune, le sommet et le flanc de la grande, les blocs).
  const CRESTS = [[236, 497], [210, 502], [530, 390], [512, 394], [600, 409], [660, 432], [300, 452], [40, 455]];
  let windWas = 0;
  let stormWas = 0;
  let stormNext = 0;
  let creakNext = 0;
  let cawNext = 0;
  let crackleNext = 0;
  let stillSince = 0;
  let brrAt = -99;
  function weatherLife(t, dt, crowd, day) {
    // Le sable qui part des crêtes, plus fort dans les rafales.
    const blow = air.gust * 0.55 + air.storm;
    if (blow > 0.08) {
      for (const [x, y] of CRESTS) {
        if (Math.random() < blow * 0.6) burst("grain", x, y + 2, 1 + Math.round(Math.random() * blow), t, { spread: 50, up: 26, vx: -170 - 160 * blow, area: 14 });
      }
    }
    // Chaque rafale siffle (et fait grincer la colonne une fois sur trois).
    if (air.gust > 0.45 && windWas <= 0.45) {
      window.WorldSound?.play("whoosh", { vol: 0.08 + 0.1 * air.gust });
      if (t > creakNext && Math.random() < 0.35) {
        creakNext = t + 20;
        sfx("grince", 720, 560, 0.2);
      }
    }
    windWas = air.gust;
    // La tempête : annoncée quand elle se lève, et quand elle retombe ; des bourrasques tout du long.
    if (air.storm > 0.05 && stormWas <= 0.05) note("storm", W / 2, 150, "TEMPÊTE DE SABLE !", t, { big: true, color: "#ffb35a", dur: 3.2 });
    if (air.storm < 0.04 && stormWas >= 0.04 && !FORCED_STORM) note("storm", W / 2, 150, "LE VENT TOMBE.", t, { big: true, color: "#ffe2a8", dur: 2.6 });
    stormWas = air.storm;
    if (air.storm > 0.2 && t > stormNext) {
      stormNext = t + 1.2 + Math.random() * 2;
      window.WorldSound?.play("whoosh", { x: Math.random() * W, vol: 0.12 + 0.2 * air.storm });
    }
    // Le vautour qui crie de temps en temps, le jour, quand il est perché.
    if (day > 0.5 && t > cawNext) {
      cawNext = t + 25 + Math.random() * 30;
      if (flightOf(t, 0) === null && air.storm < 0.2) sfx("caw", PERCH[0], PERCH[1], 0.3);
    }
    // La nuit, le feu crépite (on l'entend en s'approchant).
    if (nightOn > 0.3 && t > crackleNext) {
      crackleNext = t + 0.7 + Math.random() * 1.6;
      sfx("crackle", FIRE.x, FIRE.y, 0.35 * nightOn);
    }
    // La nuit, loin du feu, planté là un moment : le froid du désert.
    const me = crowd.find((p) => p.isMe);
    if (me) {
      if (Math.abs(me.body.vx) > 5 || !me.body.ground) stillSince = t;
      if (nightOn > 0.6 && !warm(me, t) && t - stillSince > 25 && t - brrAt > 45) {
        brrAt = t;
        window.WorldSound?.play("brr", { x: me.body.x, vol: 0.5 });
        note(`brr-${me.id}`, me.body.x, me.body.y - 120, "brrr… il caille, la nuit", t, { dur: 2.4 });
      }
    }
  }

  // La tempête par-dessus tout : un voile de sable (dégradé posé une fois sur un calque), de grosses volutes
  // qui filent vers la gauche, et des traînées de sable (un seul tracé pour toutes, c'est peu cher).
  let stormVeil = null;
  let billow = null;
  function sandstorm(ctx, t, s) {
    if (s < 0.01) return;
    if (!stormVeil) {
      stormVeil = canvasOf(1, 128);
      const g = stormVeil.getContext("2d");
      const gradient = g.createLinearGradient(0, 0, 0, 128);
      gradient.addColorStop(0, "rgba(236, 178, 108, .55)");
      gradient.addColorStop(0.6, "rgba(222, 150, 80, .72)");
      gradient.addColorStop(1, "rgba(190, 112, 56, .82)");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 1, 128);
      billow = canvasOf(128, 128);
      const b = billow.getContext("2d");
      const round = b.createRadialGradient(64, 64, 0, 64, 64, 64);
      round.addColorStop(0, "rgba(246, 206, 150, .9)");
      round.addColorStop(0.5, "rgba(236, 180, 116, .45)");
      round.addColorStop(1, "rgba(236, 180, 116, 0)");
      b.fillStyle = round;
      b.fillRect(0, 0, 128, 128);
    }
    ctx.save();
    ctx.globalAlpha = s * 0.72;
    ctx.drawImage(stormVeil, 0, 0, W, H);
    ctx.globalAlpha = s * 0.55;
    for (let i = 0; i < 7; i += 1) {
      const x = W + 300 - ((t * (260 + i * 40) + i * 397) % (W + 600));
      const y = 100 + ((i * 173) % 540) + Math.sin(t * 0.7 + i) * 30;
      const r = 150 + (i % 3) * 60;
      ctx.drawImage(billow, x - r, y - r * 0.6, r * 2, r * 1.2);
    }
    ctx.globalAlpha = s * 0.5;
    ctx.strokeStyle = "rgba(255, 232, 190, .95)";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const speed = 700 + ((i * 53) % 500);
      const x = W + 100 - ((t * speed + i * 211) % (W + 200));
      const y = ((i * 97.3) % H) + Math.sin(t * 2 + i) * 6;
      const len = 30 + (i % 5) * 14;
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - len * 0.08);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Dessin, image par image ----------

  let lastT = 0;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    air = weather(t);
    const sky = window.WorldSky?.state?.();
    const day = sky?.light ?? 1;
    const night = 1 - day;
    uses(t, crowd);
    runLater(t);
    roastAll(t, dt, crowd);
    footsteps(t, crowd);
    weatherLife(t, dt, crowd, day);
    const heat = smooth(0.55, 0.95, day) * (1 - air.storm) * (0.5 + 0.5 * clamp(sky?.altitude ?? 1, 0, 1));
    onImage(ctx, (c) => {
      heatHaze(c, t, heat);
      mirage(c, t, day);
      boing(c, picked?.buried, "buried", t, 0.12);
      boing(c, picked?.key, "key", t, 0.35);
      drawPrints(c, dt);
      holes(c, t);
      column(c, t);
      fireplace(c, t, day);
      bucket(c, t);
      boing(c, picked?.carpets, "carpets", t, 0.22);
      wheel(c, t);
      lantern(c, t, false);
      JAR_ART.forEach((_, i) => boing(c, picked?.jars[i], `jar${i}`, t, 0.2));
      snake(c, t);
      cactusFlowers(c, smooth(0.35, 0.75, night));
      knotHole(c);
      vulture(c, t, crowd, night);
      lizards(c, t, dt, crowd, day);
      scarab(c, t, crowd);
      fennec(c, t, dt, crowd, night);
      sign(c, t);
      drawTossed(c, t, dt);
      if (night < 0.5) digGlints(c, t);
    });
  }

  let frontT = 0;
  function animateFront(ctx, t) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    onImage(ctx, (c) => {
      drawSticks(c, t);
      drawBits(c, t, dt);
    });
    sandstorm(ctx, t, air.storm);
    // La nuit, c'est light qui dessine les bulles et la flèche, par-dessus le voile.
    if (nightOn < 0.01) {
      drawNotes(ctx, t);
      useHint(ctx, t, lastCrowd);
    }
  }

  // ---------- La nuit ----------

  // Les étoiles du désert, immenses (une croix de lumière posée une fois sur un calque), et la Voie lactée en
  // travers du ciel. Peintes « derrière » ce qui est déjà là : on ne les voit que dans le ciel.
  const BIG_STARS = Array.from({ length: 22 }, (_, i) => {
    const random = seeded(4400 + i);
    return { x: random() * W, y: 18 + random() * 320, s: 0.55 + random() ** 2 * 1.7, phase: random() * TAU, rate: 0.8 + random() * 1.4 };
  });
  let starSprite = null;
  let milkyWay = null;
  const MILKY_H = 420;
  function buildStars() {
    starSprite = canvasOf(64, 64);
    const g = starSprite.getContext("2d");
    const core = g.createRadialGradient(32, 32, 0, 32, 32, 16);
    core.addColorStop(0, "rgba(255, 252, 240, 1)");
    core.addColorStop(0.3, "rgba(255, 244, 220, .55)");
    core.addColorStop(1, "rgba(255, 240, 210, 0)");
    g.fillStyle = core;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(255, 250, 235, .85)";
    g.beginPath();
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      g.moveTo(32, 32);
      g.lineTo(32 + dx * 31 + dy * 1.6, 32 + dy * 31 + dx * 1.6);
      g.lineTo(32 + dx * 31 - dy * 1.6, 32 + dy * 31 - dx * 1.6);
      g.closePath();
    }
    g.fill();
    // La Voie lactée (sky.js) : nette, de bas à gauche en haut à droite, sur un calque pleine taille.
    milkyWay = window.WorldSky?.milkyWay?.({ w: W, h: MILKY_H, from: [-40, MILKY_H * 0.98], to: [W + 40, MILKY_H * 0.05], bend: 70, width: 95, seed: 5150 }) || canvasOf(1, 1);
  }
  function stars(ctx, t, on, sky) {
    if (on < 0.02) return;
    if (!starSprite) buildStars();
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    const moon = sky.moon;
    for (const star of BIG_STARS) {
      if (moon && Math.hypot(star.x - moon.x, star.y - moon.y) < 70) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(t * star.rate + star.phase);
      ctx.globalAlpha = on;
      const r = 8 * star.s * (0.75 + 0.35 * twinkle);
      // Le dessin des étoiles du ciel (sky.js) : une étincelle à quatre branches, en plus grand ici.
      if (window.WorldSky?.star) window.WorldSky.star(ctx, star.x, star.y, r * 1.25, 0.5 + 0.5 * twinkle, { sparkle: true, tint: star.phase < 1 ? "gold" : star.phase < 1.6 ? "blue" : "white", rot: Math.sin(star.phase) * 0.12 });
      else { ctx.globalAlpha = on * (0.5 + 0.5 * twinkle); ctx.drawImage(starSprite, star.x - r, star.y - r, r * 2, r * 2); }
    }
    ctx.globalAlpha = on * 0.75;
    ctx.drawImage(milkyWay, 0, 0, W, MILKY_H);
    ctx.restore();
  }

  // Le champ de lumière (voir kafville.js) : posé en « color-dodge » après le voile, il rend ses couleurs au
  // décor là où c'est éclairé. [x, y, rayon, couleur, force, étirement vertical], en coordonnées de l'image.
  const MOON = [48, 54, 86];
  const NIGHT_LIGHTS = [
    [FIRE.x, FIRE.y - 16, 240, FIRE_LIGHT, 0.4, 0.62],
    [FIRE.x, FIRE.y - 8, 90, WARM_LIGHT, 0.34, 0.8],
    [LANTERN.x, LANTERN.y + 16, 120, WARM_LIGHT, 0.3, 1],
    [1266, 574, 40, PINK_LIGHT, 0.16, 1],
    [858, 578, 40, PINK_LIGHT, 0.14, 1],
    [951, 634, 46, MOON_LIGHT, 0.12, 0.45],
  ];
  let lightField = null;
  function buildLightField(image) {
    const field = canvasOf(W, H);
    const g = field.getContext("2d");
    g.fillStyle = `rgb(${MOON.join(", ")})`;
    g.fillRect(0, 0, W, H);
    g.scale(K, K);
    g.globalCompositeOperation = "lighter";
    for (const [x, y, r, [red, green, blue], force, stretch] of NIGHT_LIGHTS) {
      g.save();
      g.translate(x, y);
      g.scale(1, stretch);
      const pool = g.createRadialGradient(0, 0, 0, 0, 0, r);
      pool.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${force})`);
      pool.addColorStop(0.45, `rgba(${red}, ${green}, ${blue}, ${force * 0.55})`);
      pool.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
      g.fillStyle = pool;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
    // Seulement sur le décor : le ciel garde sa nuit.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(image, 0, 0, W, H);
    return field;
  }

  // La buée devant la bouche, la nuit, loin du feu : trois petits nuages qui sortent et montent avec le vent.
  function breath(c, t, crowd, cold) {
    for (const person of crowd) {
      if (warm(person, t) || person.body.climb) continue;
      const body = person.body;
      const phase = (t + (hash(person.id) % 100) / 37) % 2.8;
      if (phase > 1.3) continue;
      const k = phase / 1.3;
      const top = (Art.topOf?.(person) || 90) / K;
      const x = body.x / K + body.d * (12 + k * 12) - air.wind * k * 16;
      const y = body.y / K - top * 0.74 - k * 9;
      c.globalAlpha = cold * 0.42 * (1 - k) * Math.min(1, phase * 8);
      c.fillStyle = "#eef4ff";
      for (let i = 0; i < 3; i += 1) {
        c.beginPath();
        c.arc(x + i * body.d * 3.5, y - i * 1.6, 2.4 + k * 6 - i * 0.8, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  // Peint après le voile de la nuit : les étoiles, le champ de lumière, puis les sources elles-mêmes, nettes
  // (les flammes, la lanterne, les fleurs des cactus, la lune au fond du puits, les yeux dans le noir).
  let nightOn = 0;
  function light(ctx, t, sky) {
    const on = smooth(0.22, 0.6, 1 - sky.light);
    nightOn = on;
    if (on < 0.01) return;
    stars(ctx, t, on * (1 - air.storm), sky);
    const image = decor();
    if (image && !lightField) lightField = buildLightField(image);
    if (lightField) {
      ctx.save();
      ctx.globalCompositeOperation = "color-dodge";
      ctx.globalAlpha = on;
      ctx.drawImage(lightField, 0, 0, W, H);
      ctx.restore();
    }
    onImage(ctx, (c) => {
      c.save();
      c.globalCompositeOperation = "screen";
      const flicker = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 5.3);
      const age = t - fireAt;
      const boost = 1 + (age >= 0 ? 0.6 * Math.exp(-age * 0.5) : 0);
      glow(c, FIRE.x, FIRE.y - 16, 70 * boost, 0.5 * on * flicker, FIRE_LIGHT);
      for (const s of sticks.values()) if (s.fire) glow(c, s.tip[0], s.tip[1] - 6, 26, 0.45 * on * flicker, FIRE_LIGHT);
      const [lx, ly] = lanternGlow(t);
      glow(c, lx, ly, 34, 0.55 * on * (0.9 + 0.1 * Math.sin(t * 11)), WARM_LIGHT);
      for (const [x, y, s] of FLOWERS) glow(c, x, y, 12 * s, 0.35 * on, PINK_LIGHT);
      // Les étincelles du feu brillent dans le noir.
      for (const b of bits) if (b.kind === "spark") glow(c, b.x, b.y, 6, 0.6 * on, FIRE_LIGHT);
      c.restore();
      c.save();
      c.globalAlpha = on;
      hearth(c, t, true);
      c.restore();
      drawSticks(c, t, on);
      c.globalAlpha = on;
      lantern(c, t, true);
      cactusFlowers(c, smooth(0.35, 0.75, 1 - sky.light));
      moonInWell(c, t, sky, on);
      eyes(c, t, on);
      digGlints(c, t, on);
      breath(c, t, lastCrowd, on);
    });
    // Les bulles et la flèche passent au-dessus du voile de la nuit.
    drawNotes(ctx, t);
    useHint(ctx, t, lastCrowd);
  }

  // La lune se reflète au fond du puits (quand elle est levée), et tremble quand le seau vient de plonger.
  function moonInWell(c, t, sky, on) {
    if (!sky.moon) return;
    const [x, y, rx, ry] = WELL.mouth;
    const since = well ? t - well.at - WELL_TIME.splash : 99;
    const ripple = since >= 0 && since < 4 ? Math.exp(-since * 1.2) : 0;
    c.save();
    c.beginPath();
    c.ellipse(x, y + 1, rx - 6, ry - 2, 0, 0, TAU);
    c.clip();
    c.globalAlpha = on * 0.85;
    c.fillStyle = "#f2f4ff";
    c.beginPath();
    c.ellipse(x + 6 + Math.sin(t * 9) * ripple * 3, y + 1, 4.4 * (1 + ripple * 0.3), 2.2, 0, 0, TAU);
    c.fill();
    c.restore();
    glow(c, x + 6, y + 1, 14, 0.25 * on, MOON_LIGHT);
  }

  // Les yeux dans le noir : la chouette dans le tronc (grands ouverts si on vient de toquer), le fennec derrière
  // son rocher, et la lueur rose au fond de la jarre enterrée (elle s'avive quand on tape du pied au-dessus ; plus d'yeux).
  function eyes(c, t, on) {
    const blink = (seed) => ((t + seed) % 4.2 < 0.14 ? 0.15 : 1);
    const pair = (x, y, gap, r, open, color) => {
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(x + side * gap, y, r, r * open, 0, 0, TAU);
        c.fillStyle = color;
        c.fill();
        if (open > 0.5) {
          c.beginPath();
          c.arc(x + side * gap, y, r * 0.45, 0, TAU);
          c.fillStyle = INK;
          c.fill();
        }
      }
    };
    c.save();
    c.globalAlpha = on;
    const knocked = t - knockAt < 3 && t >= knockAt;
    pair(KNOT[0], KNOT[1] - 0.5, 2.1, knocked ? 1.9 : 1.5, blink(0), "#ffd84a");
    glow(c, KNOT[0], KNOT[1], 9, 0.25 * on, EYE_LIGHT);
    if (fennecPeek > 0.5) {
      const [fx, fy] = fennecEyes();
      pair(fx, fy, 3.2, 1.4, blink(1.3) * smooth(0.5, 0.8, fennecPeek), "#c8f0ff");
    }
    const tapped = t - buriedAt < 4 && t >= buriedAt;
    glow(c, BURIED_MOUTH[0], BURIED_MOUTH[1], tapped ? 16 : 11, (tapped ? 0.45 : 0.25) * on, PINK_LIGHT);
    c.restore();
  }

  Maps.define({
    id: "erg",
    sceneFloor: gy,
    sceneRidge,
    name: "Le Grand Erg",
    art: { decor: "/assets/monde/erg/erg.webp?v=1" },
    spawn: { x: P(150), y: gy(P(150)) - 2 },
    surfaces,
    sky: SKY,
    exits: [
      // Retour à l'Oasis, sur le sable du bord droit.
      { side: "left", to: "oasis", spawn: { x: 1240, y: 514, d: -1 } },
      // Le Sahara, sur le sable du bord gauche.
      { side: "right", to: "sahara", spawn: { x: 40, y: 485, d: 1 } },
    ],
    // L'arrêt du train (la Gare choisit l'endroit exact) : x1, x2 et le sol, en coordonnées de la carte.
    stop: TRAIN_STOP,
    // Le temps qu'il fait à l'instant t (en secondes, l'horloge commune) : { storm, gust, wind }.
    weather,
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    animateLight: light,
  });
})();
