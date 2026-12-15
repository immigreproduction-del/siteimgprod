/* Le Lac gelé — au fond de la vallée, à gauche des Pistes : un lac pris par la glace, une cascade gelée, une cabane de
   pêcheur et, au bout, le panneau « DON'T TRESPASS ». Le décor est une illustration (assets/monde/lac/lac.webp) dont le
   ciel est découpé : le vrai ciel passe derrière, et la nuit une aurore boréale s'y allume.
   La glace (physics.js, surface ice) : on y glisse à pied. On pousse lentement, on garde son élan, on dérape en faisant
   demi-tour, on a du mal à s'arrêter, et un demi-tour lancé trop vite fait tomber sur les fesses. Sur la neige des rives,
   le ponton et la terrasse de la cabane, on marche normalement.
   Le bout du monde : personne ne va au-delà du panneau. Le bord gauche de la carte (walls[0]) est posé juste devant lui :
   physics.js l'impose à chaque pas, à toute hauteur (même au-dessus de l'écran), saut, glisse, rebond et chute compris ;
   ce lieu remet en plus devant le panneau quiconque arriverait derrière (état reçu d'un autre joueur, position gardée).
   Y buter fait « bonk », et lancé trop vite, on tombe à la renverse.
   Ce qui vit : la glace qui brille, la cascade où la lumière coule (et dans son reflet), la neige qui tombe, la buée,
   les traces de pas et de glisse qui s'effacent, la fumée de la cheminée, la fenêtre et les lanternes le soir, et la
   nuit l'aurore. Firmin, le pêcheur, est assis à côté du trou ; de temps en temps il va se faire un café dans la cabane
   (sur l'horloge commune, le même pour tous), et la nuit il y dort. Il parle quand on vient le voir, et ne dit jamais
   deux fois la même chose avant d'avoir tout dit.
   La glace est un calque à part, découpé sur l'illustration (masque de couleur, calculé une fois) : reflets, fissures,
   lumières et ce qu'on voit dessous n'en débordent jamais sur la neige, les bosses, les pieux ou le tabouret.
   - Les reflets : chacun (et Firmin) se reflète sous ses pieds, renversé, pâli, bleui ; la lumière des lanternes, de la
     fenêtre, de la lune et du soleil y fait une traînée qui scintille ; le soir la glace rosit, la nuit l'aurore s'y mire.
   - Les ombres : le soleil, la lune et les lanternes portent l'ombre de chacun sur la glace et la neige, longue quand la
     lumière est basse ou proche, floue sous la lune.
   - L'éclairage : le soir, le voile du jeu et les flaques chaudes des lanternes, qui éclairent aussi ceux qui passent ;
     au cœur de la nuit (WorldSky.deepNight), une carte de lumière bleu de lune posée en « multiply » (ownNight), les
     seules lumières étant les vraies, et l'aurore qui verdit la neige.
   - Les fissures : une étoile qui s'ouvre et court, avec ses cercles en toile d'araignée quand le coup est fort. Un
     nouveau coup tout près la fait grandir au lieu d'en faire une autre ; elles regèlent en quelques minutes (givre).
   - Sous la glace : des poissons dont on voit l'ombre partout et la forme là où la glace est claire, des bulles prises
     dans la glace, et Gérard, le poisson doré, qui passe tous les quelques minutes (horloge commune) et traîne sous la
     glace fine.
   - La glace fine, près du trou de Firmin : plus on y saute, tombe, dérape ou tape, plus elle gémit, se fend et noircit ;
     au bout du compte, elle cède sous celui qui insiste. Le trou est partagé (Maps.share « trou », à l'heure du lieu) :
     la surface de glace s'ouvre pour de vrai, une zone d'eau apparaît (physics.js, on y nage), les bords retiennent le
     nageur, un saut le ressort. Ressorti, il grelotte, dégouline et bleuit un moment. Le trou regèle depuis le bord, puis
     se referme (ceux qui y sont encore sont recrachés sur la glace) en laissant une cicatrice de givre.
   Ce qui sert (↓, la flèche jaune le dit) : le panneau, la cascade, l'écho, la glace fine, le trou de pêche (↓ pour
   lancer la ligne, ↓ quand ça mord), Firmin, la glace sous le ponton, le ponton, la lanterne, la porte, la fenêtre, les
   bûches, le réverbère, les rochers et le sapin de la rive. S'asseoir (↓) : les pieux du ponton, les bûches, le banc,
   la poutre du réverbère, la cheminée. Le bord droit ramène aux Pistes. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Physics = window.WorldPhysics;
  const A = window.Appartakaf;
  const Ink = window.Ink;
  const { W, H } = Maps;
  const { KEY, CRASH_T } = Physics;
  const { TAU, clamp } = A;
  const INK = Ink.INK;
  const Art = () => window.WorldArt;
  const img = () => Maps.lac?.img || {};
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
  const span = (x1, x2, y, extra = {}) => ({ x1, x2, y1: y, y2: y, ...extra });
  const slope = (x1, y1, x2, y2, extra = {}) => ({ x1, y1, x2, y2, ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => slope(points[i][0], points[i][1], x2, y2, extra));

  // Le lieu voisin : les Pistes, par le bord droit.
  const RIGHT_TO = "piste";

  // ---------- Le décor où l'on marche (relevé sur l'illustration, en px de carte) ----------

  // Le bout du monde : le panneau « DON'T TRESPASS » (x 10 → 80). Personne ne va plus à gauche que WALL_X.
  const WALL_X = 94;
  const SIGN = { x1: 10, x2: 80, top: 560, base: 637 };
  const ICE_Y = 618;
  const ICE = span(0, 995, ICE_Y, { solid: true, ice: true });             // la glace : on y glisse
  const SHORE = span(995, W, ICE_Y, { solid: true });                        // la neige de la rive droite
  const DOCK = span(636, 866, 548, { keep: true });                          // le ponton
  const PILES = [652, 703, 757, 804].map((x) => span(x - 10, x + 10, 529, { seat: true }));   // ses pieux
  // La terrasse de la cabane : ↓ n'en fait pas descendre devant ce qui sert (porte, fenêtre, bûches, réverbère).
  const TERRACE = [
    slope(866, 548, 892, 566, { keep: true }),
    span(892, 1012, 566, { keep: true }),
    span(1012, 1040, 566),
    span(1040, 1190, 566, { keep: true }),
    span(1190, W, 566),
  ];
  const LOGS = span(1050, 1122, 528, { seat: true });
  const BENCH = span(1196, 1268, 548, { seat: true });
  const POST_TOP = span(1146, 1206, 442, { seat: true });
  const ROOF = path([[852, 484], [965, 432], [1084, 488]]);
  const CHIMNEY = span(1006, 1040, 424, { seat: true });
  const SNOWY = new Set([SHORE, DOCK, ...TERRACE]);
  // Quand la glace fine a cédé, ICE s'arrête au bord gauche du trou et ICE_B reprend au bord droit (voir openHole).
  const ICE_B = span(995, 995, ICE_Y, { solid: true, ice: true });
  const surfaces = [ICE, SHORE, DOCK, ...PILES, ...TERRACE, LOGS, BENCH, POST_TOP, ...ROOF, CHIMNEY];
  const WATERS = [];

  // La glace visible (pour la faire briller et y poser les reflets).
  const ICE_POLY = [[60, 551], [1000, 551], [1012, 600], [884, 636], [60, 636]];
  const HOLE = { x: 482, y: 604 };
  const STOOL = { x: 560, y: 589 };
  const DOOR = { x1: 895, x2: 936, y1: 500, y2: 565 };
  const WINDOW = { x1: 951, x2: 1000, y1: 492, y2: 538 };
  const CHIMNEY_TOP = { x: 1022, y: 420 };
  const LANTERN_DOOR = { x: 861, y: 516 };
  const LANTERN_POST = { x: 1193, y: 474 };
  // La bande de l'écran où est la glace (le calque de la glace ne couvre que ça).
  const BAND = { y: 542, h: 100 };
  // La glace fine : entre les bosses de neige et le trou de Firmin, là où rien ne la cache devant.
  const THIN = { x1: 352, x2: 448, y: 604 };
  const GAP = 36;                      // demi-largeur du trou, pour la physique
  const HOLE_RX = 47;                  // le trou vu de biais
  const HOLE_RY = 9.5;
  const HOLE_LIFE = 80;                // s : ouvert, puis refermé
  const FREEZE_FROM = 46;              // s : le givre gagne depuis le bord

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
  const WARM = "255, 186, 96";
  const LAMP = "255, 214, 130";
  const BREATH = "245, 250, 255";
  const ICY = "200, 236, 255";
  function polyPath(c, points) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }
  const lerp = (a, b, k) => a + (b - a) * k;
  const ratioOf = (ctx) => Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;

  // Des toiles de travail réutilisées d'une image à l'autre (vidées à chaque prise).
  const pads = new Map();
  function pad(name, w, h) {
    let c = pads.get(name);
    if (!c) {
      c = document.createElement("canvas").getContext("2d");
      pads.set(name, c);
    }
    if (c.canvas.width < w || c.canvas.height < h) {
      c.canvas.width = Math.max(c.canvas.width, w);
      c.canvas.height = Math.max(c.canvas.height, h);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.filter = "none";
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    return c;
  }

  // ---------- Le calque de la glace ----------

  // Le masque : là où l'illustration est de la glace (bleu-vert franc), pas de la neige (blanche ou lavande), ni du bois,
  // ni les bosses de neige de devant. Lu une fois sur l'image, à deux fois la taille de la carte, adouci d'un demi-pixel,
  // et rogné au contour du lac.
  let iceMask = null;
  function buildIceMask(image) {
    const K = 2;
    const canvas = document.createElement("canvas");
    canvas.width = W * K;
    canvas.height = BAND.h * K;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    c.drawImage(image, 0, BAND.y * (image.height / H), image.width, BAND.h * (image.height / H), 0, 0, canvas.width, canvas.height);
    const data = c.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const ice = smooth(8, 30, px[i + 1] - px[i]) * smooth(150, 190, px[i + 2]);
      px[i] = px[i + 1] = px[i + 2] = 255;
      px[i + 3] = 255 * ice;
    }
    c.putImageData(data, 0, 0);
    // Un demi-pixel de flou : pas de bord en escalier.
    const soft = document.createElement("canvas");
    soft.width = canvas.width;
    soft.height = canvas.height;
    const s = soft.getContext("2d");
    s.filter = "blur(0.7px)";
    s.drawImage(canvas, 0, 0);
    s.filter = "none";
    s.globalCompositeOperation = "destination-in";
    s.setTransform(K, 0, 0, K, 0, -BAND.y * K);
    polyPath(s, ICE_POLY);
    s.fill();
    return soft;
  }

  // Jusqu'où la glace descend sous la ligne où l'on marche, colonne par colonne (lu une fois sur le masque) : le reflet
  // d'un perso tient dans cette bande, vue de biais.
  let floors = null;
  function iceFloor(x) {
    if (!iceMask) return ICE_Y + 14;
    if (!floors) {
      const K = iceMask.width / W;
      const data = iceMask.getContext("2d").getImageData(0, 0, iceMask.width, iceMask.height).data;
      floors = new Float32Array(W);
      for (let mx = 0; mx < W; mx += 1) {
        const px = Math.min(iceMask.width - 1, Math.round(mx * K));
        let y = ICE_Y;
        while (y < BAND.y + BAND.h - 1 && data[(Math.round((y - BAND.y) * K) * iceMask.width + px) * 4 + 3] > 90) y += 1;
        floors[mx] = y;
      }
    }
    return floors[clamp(Math.round(x), 0, W - 1)];
  }

  // Deux calques par image : ce qui se pose (reflets, fissures, le trou…) et ce qui s'ajoute en lumière (éclats, traînées).
  // Peints en coordonnées de carte, à la finesse de l'écran, puis découpés au masque et posés d'un coup.
  const layers = {};
  function iceLayer(ctx, name) {
    const r = ratioOf(ctx);
    const w = Math.ceil(W * r);
    const h = Math.ceil(BAND.h * r);
    let c = layers[name];
    if (!c) c = layers[name] = document.createElement("canvas").getContext("2d");
    if (c.canvas.width !== w || c.canvas.height !== h) {
      c.canvas.width = w;
      c.canvas.height = h;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.filter = "none";
    c.clearRect(0, 0, w, h);
    c.setTransform(r, 0, 0, r, 0, -BAND.y * r);
    c.ratio = r;
    return c;
  }
  function flushIce(ctx, c, mode = "source-over", alpha = 1) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.filter = "none";
    if (iceMask) {
      c.globalCompositeOperation = "destination-in";
      c.drawImage(iceMask, 0, 0, c.canvas.width, c.canvas.height);
    } else {
      c.globalCompositeOperation = "destination-in";
      c.setTransform(c.ratio, 0, 0, c.ratio, 0, -BAND.y * c.ratio);
      polyPath(c, ICE_POLY);
      c.fill();
    }
    c.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = alpha;
    ctx.drawImage(c.canvas, 0, BAND.y, W, BAND.h);
    ctx.restore();
  }

  // Un perso dessiné à part (pour son reflet, son ombre ou sa lumière) : la toile, et le cadre en coordonnées de carte.
  function sprite(name, person, x, y, now, r, draw) {
    const top = topOf(person) + 34;
    const box = { x: x - 70, y: y - top, w: 140, h: top + 14 };
    const c = pad(name, Math.ceil(box.w * r), Math.ceil(box.h * r));
    c.setTransform(r, 0, 0, r, -box.x * r, -box.y * r);
    if (draw) draw(c);
    else Art()?.drawCharacter(c, person, x, y, now);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return { c, box, w: Math.ceil(box.w * r), h: Math.ceil(box.h * r) };
  }
  // Pose une toile de perso (sp) sur ctx, à son cadre, sous la transformation en cours.
  function blit(ctx, sp, dx = 0, dy = 0) {
    ctx.drawImage(sp.c.canvas, 0, 0, sp.w, sp.h, sp.box.x + dx, sp.box.y + dy, sp.box.w, sp.box.h);
  }

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, x, y, text, t, extra);
  const topOf = (person) => Art()?.topOf?.(person) || 60;
  const above = (person) => person.body.y - topOf(person) - 34;
  const feetY = (person) => person.body.y + (person.offsetY || 0);
  const feetX = (person) => person.body.x + (person.offsetX || 0);
  const onIce = (b) => b.ground === ICE || b.ground === ICE_B;
  const fallenNow = (b) => b.time - (b.crash ?? -9) < CRASH_T;

  // ---------- Particules (neige soulevée, copeaux de glace, buée, fumée, étoiles) ----------

  const parts = [];
  function puff(x, y, opts = {}) {
    if (parts.length > 600) return;
    parts.push({
      x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -10, life: 0, max: opts.life ?? 2, r: opts.r ?? 4, grow: opts.grow ?? 3,
      kind: opts.kind || "snow", alpha: opts.alpha ?? 0.4, fall: opts.fall ?? 0, floor: opts.floor ?? Infinity,
    });
  }
  function spray(x, y, dir, power, count, kind = "snow") {
    for (let i = 0; i < count; i += 1) {
      puff(x + (Math.random() - 0.5) * 10, y - 2, {
        kind, vx: dir * (40 + Math.random() * 120) * power + (Math.random() - 0.5) * 50, vy: -(50 + Math.random() * 140) * power,
        fall: 700, life: 0.5 + Math.random() * 0.5, r: 1 + Math.random() * 1.6, floor: y + 2,
      });
    }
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
      if (p.kind === "smoke") p.vx -= 6 * dt;
      else if (p.kind !== "snow" && p.kind !== "shard" && p.kind !== "drop") p.vx *= 1 - 0.8 * dt;
    }
  }
  function drawParts(c, kinds) {
    for (const p of parts) {
      if (!kinds.includes(p.kind)) continue;
      const k = p.life / p.max;
      if (p.kind === "snow" || p.kind === "shard" || p.kind === "star") {
        c.globalAlpha = 0.95 * (1 - k * k);
        c.fillStyle = p.kind === "star" ? "#ffe066" : p.kind === "shard" ? "#d8f2ff" : "#fbfdff";
        c.beginPath();
        if (p.kind === "shard") c.rect(p.x - p.r, p.y - p.r * 0.5, p.r * 2, p.r);
        else c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        continue;
      }
      // Les gouttes d'eau du lac : bleu pâle, un point de lumière.
      if (p.kind === "drop") {
        c.globalAlpha = 0.9 * (1 - k * k);
        c.fillStyle = "#9fd6f4";
        c.beginPath();
        c.ellipse(p.x, p.y, p.r * 0.8, p.r * 1.15, 0, 0, TAU);
        c.fill();
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(p.x - p.r * 0.25, p.y - p.r * 0.35, p.r * 0.32, 0, TAU);
        c.fill();
        continue;
      }
      // Les bulles qui s'échappent des fentes de la glace fine.
      if (p.kind === "fizz") {
        c.globalAlpha = 0.8 * Math.sin(Math.PI * k);
        c.strokeStyle = "#e8f8ff";
        c.lineWidth = 0.7;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.stroke();
        continue;
      }
      if (p.kind === "smoke") {
        c.globalAlpha = 0.32 * Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.05));
        c.fillStyle = "#e8ecf6";
        c.beginPath();
        c.arc(p.x, p.y, p.r * (1 + p.grow * k), 0, TAU);
        c.fill();
        continue;
      }
      const r = p.r * (1 + p.grow * k);
      glow(c, p.x, p.y, r, p.alpha * Math.sin(Math.PI * Math.min(1, k * 1.25 + 0.05)), BREATH);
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
    // Revenu d'une absence (onglet en arrière-plan) : une seule bouffée, pas une rafale.
    breathAt.set(id, Math.max(next, t - period) + period);
    if (y < 0 || y > H) return;
    for (let i = 0; i < 3; i += 1) {
      puff(x + d * (8 + i * 2), y, { kind: "breath", vx: d * (26 + i * 8) + (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 6, life: 1.1 + i * 0.2, r: 2.2 + i * 0.6, grow: 2.4, alpha: (0.45 + 0.2 * cold) * (1 - i * 0.2) });
    }
  }

  // ---------- La neige qui tombe ----------

  // Les flocons tombent sur l'horloge commune (positions calculées, pas simulées) : légers derrière, quelques gros devant.
  const FLAKES = Array.from({ length: 96 }, (_, i) => ({
    x: frac(i * 3.1) * W, y: frac(i * 7.7) * (H + 40), v: 16 + frac(i * 1.3) * 24, sway: 6 + frac(i * 2.9) * 12,
    f: 0.4 + frac(i * 5.3) * 0.8, r: i < 80 ? 0.9 + frac(i * 4.1) * 0.9 : 1.8 + frac(i * 4.1) * 1.1, front: i >= 80,
  }));
  function snowfall(c, t, front) {
    const wind = -6 + Math.sin(t * 0.11) * 9;
    c.fillStyle = "#ffffff";
    for (const f of FLAKES) {
      if (f.front !== front) continue;
      const y = mod(f.y + t * f.v * (front ? 1.5 : 1), H + 40) - 20;
      const x = mod(f.x + t * wind + Math.sin(t * f.f + f.y) * f.sway, W + 20) - 10;
      c.globalAlpha = front ? 0.85 : 0.6;
      c.beginPath();
      c.arc(x, y, f.r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---------- Les traces : pas dans la neige, rayures de glisse sur la glace ----------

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
      if (last && last.kind === kind && Math.hypot(x - last.x, y - last.y) < 40) marks.push({ kind, x0: last.x, y0: last.y, x, y, at: t, w: kind === "derapage" ? 2.6 : 1 });
    }
    if (marks.length > 700) marks.shift();
  }
  // La neige (snow) : les empreintes, sur le décor. La glace : les rayures de glisse, dans le calque de la glace (sous
  // les reflets) — une rainure fine et claire avec son ombre, râpée et pailletée de givre au dérapage.
  function drawMarks(c, t, snow) {
    c.save();
    c.lineCap = "round";
    for (let i = marks.length - 1; i >= 0; i -= 1) {
      const m = marks[i];
      const age = t - m.at;
      if (age > 60 || age < 0) {
        if (snow) marks.splice(i, 1);
        continue;
      }
      const a = 1 - smooth(15, 60, age);
      if (m.kind === "pas") {
        if (!snow) continue;
        c.globalAlpha = 0.42 * a;
        c.fillStyle = "#6f78b8";
        c.beginPath();
        c.ellipse(m.x, m.y + 0.4, 4.6, 1.6, 0, 0, TAU);
        c.fill();
        c.globalAlpha = 0.5 * a;
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.ellipse(m.x, m.y - 1.3, 4.2, 0.7, 0, 0, TAU);
        c.fill();
        continue;
      }
      if (snow) continue;
      const skid = m.kind === "derapage";
      const lines = skid ? [0] : [-1.2, 1.6];
      for (const o of lines) {
        c.globalAlpha = (skid ? 0.3 : 0.22) * a;
        c.strokeStyle = "#3a5aa8";
        c.lineWidth = m.w * 0.8;
        c.beginPath();
        c.moveTo(m.x0, m.y0 + o + 0.6);
        c.lineTo(m.x, m.y + o + 0.6);
        c.stroke();
        c.globalAlpha = (skid ? 0.6 : 0.5) * a;
        c.strokeStyle = "#f4fcff";
        c.lineWidth = m.w * (skid ? 0.9 : 0.6);
        c.beginPath();
        c.moveTo(m.x0, m.y0 + o);
        c.lineTo(m.x, m.y + o);
        c.stroke();
      }
      if (skid) {
        const rand = Ink.seeded(Math.round(m.x * 13 + m.y0 * 7));
        c.fillStyle = "#ffffff";
        for (let k = 0; k < 3; k += 1) {
          const u = rand();
          c.globalAlpha = 0.55 * a * (1 - smooth(1, 6, age));
          c.fillRect(lerp(m.x0, m.x, u) + (rand() - 0.5) * 3, lerp(m.y0, m.y, u) - 1 - rand() * 1.5, 1, 1);
        }
      }
    }
    c.restore();
  }

  // ---------- Les fissures ----------

  // Une étoile de fissures aplatie (la glace est vue de biais) : des branches qui courent depuis le point d'impact (on
  // les voit filer, un éclat blanc au bout) et se divisent ; un coup fort y ajoute des cercles en toile d'araignée et des
  // éclats de glace blanchie entre les branches. Un nouveau coup tout près la fait grandir (les branches repartent de
  // leur bout, un cercle de plus) au lieu d'en faire une autre. Puis elle regèle : le bleu sombre des fentes pâlit, il ne
  // reste qu'un givre blanc qui s'efface. Sur la glace fine, c'est l'eau noire qui remonte dans les fentes.
  const cracks = [];
  const RUN = 640;                     // px/s : la vitesse à laquelle une fissure court
  const SQUASH = 0.27;                 // la glace vue de biais
  const inThin = (x) => x >= THIN.x1 - 6 && x <= THIN.x2 + 6;
  const lifeOf = (power) => 45 + power * 120;
  // Une branche (et ses rameaux) : des points [x, y, distance depuis le centre]. o : la distance où elle commence à
  // courir (0 : elle part du centre avec la fissure ; le bout d'une branche quand la fissure grandit).
  function branch(rand, x0, y0, a, len, t0, d0, o, depth, out) {
    const pts = [[x0, y0, d0]];
    let x = x0;
    let y = y0;
    let d = d0;
    while (d - d0 < len) {
      const step = 4 + rand() * 6;
      a += (rand() - 0.5) * 0.7;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step * SQUASH;
      d += step;
      pts.push([x, y, d]);
      if (depth < 2 && rand() < 0.13) {
        const side = rand() < 0.5 ? -1 : 1;
        branch(rand, x, y, a + side * (0.5 + rand() * 0.6), (len - (d - d0)) * (0.35 + rand() * 0.35), t0, d, o, depth + 1, out);
      }
    }
    const b = { pts, t0, o, w: depth ? 0.62 : 1 };
    out.push(b);
    return b;
  }
  // Le point d'une branche à une distance donnée du centre.
  function pointAt(b, dist) {
    const { pts } = b;
    for (let i = 1; i < pts.length; i += 1) {
      if (pts[i][2] >= dist) {
        const [x0, y0, d0] = pts[i - 1];
        const [x1, y1, d1] = pts[i];
        const u = (dist - d0) / Math.max(0.001, d1 - d0);
        return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
      }
    }
    const last = pts[pts.length - 1];
    return [last[0], last[1]];
  }
  // Un cercle de toile d'araignée à f de la longueur des branches principales : d'une branche à la suivante, un trait
  // qui se creuse un peu vers le centre. Et, sur un coup fort, les éclats blanchis entre les branches.
  function ring(k, rand, f, t0, facets) {
    const mains = k.mains;
    const n = mains.length;
    if (n < 3) return;
    const at = mains.map((m) => pointAt(m, (m.pts[m.pts.length - 1][2]) * f));
    for (let i = 0; i < n; i += 1) {
      const p = at[i];
      const q = at[(i + 1) % n];
      // Un arc brisé, qui se creuse un peu vers le centre, en quatre petits segments tremblés.
      const pull = 0.84 + rand() * 0.1;
      const pts = [p];
      for (const u of [0.3, 0.55, 0.78]) {
        const bend = 1 - (1 - pull) * Math.sin(u * Math.PI);
        pts.push([lerp(p[0], q[0], u) * bend + (rand() - 0.5) * 2.4, lerp(p[1], q[1], u) * bend + (rand() - 0.5) * 0.8]);
      }
      pts.push(q);
      if (rand() < 0.7) k.rings.push({ pts: rand() < 0.3 ? pts.slice(0, 3) : pts, t0: t0 + rand() * 0.08 });
      if (facets && rand() < 0.5) k.facets.push({ pts: [[0, 0], ...pts], t0, light: i % 2 === 0, a: 0.08 + rand() * 0.1 });
    }
  }
  function spread(k, rand, t) {
    const n = 3 + Math.floor(rand() * 2) + Math.round(k.power * 3);
    const len = 13 + k.power * 46;
    const base = rand() * TAU;
    k.mains = [];
    for (let i = 0; i < n; i += 1) {
      const a = base + (i / n) * TAU + (rand() - 0.5) * 0.5;
      k.mains.push(branch(rand, 0, 0, a, len * (0.7 + rand() * 0.6), t, 0, 0, 0, k.branches));
    }
    if (k.power > 0.5) ring(k, rand, 0.4 + rand() * 0.1, t + (len * 0.45) / RUN, k.power > 0.7);
    if (k.power > 0.85) ring(k, rand, 0.72 + rand() * 0.1, t + (len * 0.78) / RUN, false);
    k.life = lifeOf(k.power);
  }
  function crack(x, power, t, seed) {
    // Tout près d'une fissure encore fraîche : elle grandit.
    const near = cracks.find((k) => Math.abs(k.x - x) < 18 + k.power * 22 && t - k.last < k.life * 0.45 && t >= k.at);
    if (near) {
      grow(near, power, t, seed);
      return near;
    }
    const rand = Ink.seeded(Math.floor(Math.abs(seed) * 977) + 1);
    const k = { x, y: ICE_Y + 2 + rand() * 7, at: t, last: t, flash: t, power, branches: [], rings: [], facets: [], mains: [], seep: inThin(x), life: 0 };
    spread(k, rand, t);
    cracks.push(k);
    if (cracks.length > 44) cracks.shift();
    return k;
  }
  function grow(k, power, t, seed) {
    const rand = Ink.seeded(Math.floor(Math.abs(seed) * 977) + 13);
    k.power = Math.min(1, k.power + power * 0.4 + 0.05);
    k.last = t;
    k.flash = t;
    // Les branches principales repartent de leur bout ; parfois une nouvelle part du centre.
    for (const m of k.mains.slice()) {
      if (rand() > 0.55 + power * 0.3) continue;
      const [x, y, d] = m.pts[m.pts.length - 1];
      const [px, py] = m.pts[m.pts.length - 2] || [0, 0];
      const a = Math.atan2((y - py) / SQUASH, x - px);
      const ext = branch(rand, x, y, a + (rand() - 0.5) * 0.4, 8 + power * 26 + rand() * 10, t, d, d, 0, k.branches);
      // La branche principale, c'est maintenant la plus longue (pour placer les cercles suivants plus loin).
      m.pts.push(...ext.pts.slice(1));
      k.branches.splice(k.branches.indexOf(ext), 1);
      m.grown = { from: d, t0: t };
    }
    if (rand() < 0.5) k.mains.push(branch(rand, 0, 0, rand() * TAU, 12 + k.power * 30, t, 0, 0, 0, k.branches));
    if (k.power > 0.55 && k.rings.length < k.mains.length * 2) ring(k, rand, 0.5 + rand() * 0.35, t + 0.06, false);
    k.life = Math.max(k.life, lifeOf(k.power));
  }
  // Trace une branche jusqu'où elle a couru ; rend le bout s'il court encore.
  function trace(c, b, t, dy) {
    const reach = (t - b.t0) * RUN + b.o;
    const grown = b.grown && t - b.grown.t0 < 3 ? b.grown : null;
    const { pts } = b;
    if (pts.length < 2 || reach <= pts[0][2]) return null;
    c.moveTo(pts[0][0], pts[0][1] + dy);
    for (let i = 1; i < pts.length; i += 1) {
      const [x, y, d] = pts[i];
      const limit = grown && d > grown.from ? grown.from + (t - grown.t0) * RUN : reach;
      if (d <= limit) {
        c.lineTo(x, y + dy);
        continue;
      }
      const [x0, y0, d0] = pts[i - 1];
      const u = clamp((limit - d0) / Math.max(0.001, d - d0), 0, 1);
      const tip = [x0 + (x - x0) * u, y0 + (y - y0) * u];
      c.lineTo(tip[0], tip[1] + dy);
      return tip;
    }
    return null;
  }
  function drawCracks(c, t) {
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let i = cracks.length - 1; i >= 0; i -= 1) {
      const k = cracks[i];
      const age = t - k.last;
      if (age > k.life || t < k.at) {
        cracks.splice(i, 1);
        continue;
      }
      // Le regel : d'abord la fente sombre qui pâlit en givre blanc, puis le givre qui s'efface.
      const frost = smooth(k.life * 0.2, k.life * 0.55, age);
      const fade = 1 - smooth(k.life * 0.55, k.life, age);
      const wide = 0.75 + Math.min(1, k.power) * 0.45;
      c.save();
      c.translate(k.x, k.y);
      // Le bleu meurtri au point d'impact, la glace blanchie autour.
      if (k.power > 0.3) glow(c, 0, 0, 10 + k.power * 18, (0.28 + 0.2 * k.power) * fade, k.seep ? "120, 170, 200" : "240, 250, 255", SQUASH * 1.3);
      // Les éclats entre les branches : clairs et foncés en alternance, comme des plaques qui ont bougé.
      for (const f of k.facets) {
        if (t < f.t0) continue;
        c.globalAlpha = smooth(0, 0.2, t - f.t0) * fade * (1 - frost * 0.7) * f.a * 0.7;
        c.fillStyle = f.light ? "#f6fcff" : k.seep ? "#123c5c" : "#6a92d4";
        polyPath(c, f.pts);
        c.fill();
      }
      // Une fissure dans la glace, c'est un plan qui renvoie la lumière : un voile blanc laiteux autour, un fil sombre
      // très fin juste dessous (la fente vue de biais), un fil blanc net par-dessus. Sur la glace fine, le fil sombre est
      // l'eau noire qui remonte, plus large.
      const passes = k.seep
        ? [[0, "rgba(160, 210, 240, .16)", 3.2], [0, "rgba(8, 34, 62, .78)", 0.8], [-0.5, "rgba(235, 248, 255, .8)", 0.32]]
        : [[0, "rgba(240, 250, 255, .2)", 3.2], [0.3, "rgba(40, 96, 190, .32)", 1.25], [-0.1, "rgba(255, 255, 255, .95)", 0.55]];
      const tips = [];
      for (const [dy, color, w] of passes) {
        const light = dy < 0;
        c.globalAlpha = fade * (light ? 0.7 + 0.3 * (1 - frost) : w > 2 ? 1 : 1 - frost * 0.9);
        c.strokeStyle = color;
        for (const weight of [1, 0.62]) {
          c.lineWidth = w * wide * weight;
          c.beginPath();
          for (const b of k.branches) {
            if (b.w !== weight) continue;
            const tip = trace(c, b, t, dy);
            if (tip && light) tips.push(tip);
          }
          if (weight === 1) {
            for (const r of k.rings) {
              if (t < r.t0) continue;
              // L'arc se dessine d'un bout à l'autre, vite.
              const u = smooth(0, 0.12, t - r.t0) * (r.pts.length - 1);
              c.moveTo(r.pts[0][0], r.pts[0][1] + dy);
              for (let j = 1; j < r.pts.length && j - 1 < u; j += 1) {
                const f = Math.min(1, u - (j - 1));
                const [ax, ay] = r.pts[j - 1];
                const [bx, by] = r.pts[j];
                c.lineTo(lerp(ax, bx, f), lerp(ay, by, f) + dy);
              }
            }
          }
          c.stroke();
        }
      }
      // Le bout qui court : une petite étincelle blanche.
      c.globalAlpha = 1;
      for (const [x, y] of tips) {
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.moveTo(x - 2.2, y);
        c.lineTo(x, y - 0.6);
        c.lineTo(x + 2.2, y);
        c.lineTo(x, y + 0.6);
        c.closePath();
        c.fill();
      }
      // L'éclair blanc au moment du coup.
      const flash = t - k.flash;
      if (flash >= 0 && flash < 0.45) glow(c, 0, 0, 18 + k.power * 34, 0.55 * (1 - flash / 0.45), "235, 248, 255", SQUASH * 1.4);
      c.restore();
    }
    c.restore();
    c.globalAlpha = 1;
  }

  // ---------- La glace qui brille, les reflets, la cascade ----------

  // Peint dans le calque de lumière de la glace (posé en « lighter ») : rien n'en sort sur la neige.
  const SPARKS = Array.from({ length: 46 }, (_, i) => ({ x: 70 + frac(i * 2.3) * 920, y: 556 + frac(i * 5.9) * 74, ph: frac(i * 8.1) * TAU, f: 0.6 + frac(i * 1.9) * 1.6 }));
  function star(c, x, y, r, a) {
    if (a < 0.02) return;
    c.globalAlpha = Math.min(1, a);
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x, y - r * 0.35);
    c.lineTo(x + r, y);
    c.lineTo(x, y + r * 0.35);
    c.closePath();
    c.moveTo(x, y - r);
    c.lineTo(x + r * 0.25, y);
    c.lineTo(x, y + r);
    c.lineTo(x - r * 0.25, y);
    c.closePath();
    c.fill();
  }
  function iceShine(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    // Deux grandes lueurs qui balaient la glace, de biais.
    for (const [period, width, alpha, off] of [[11, 120, 0.16, 0], [17, 60, 0.12, 0.45]]) {
      const k = mod(t / period + off, 1);
      const x = -200 + k * (W + 400);
      const g = c.createLinearGradient(x - width, 0, x + width, 0);
      g.addColorStop(0, "rgba(200, 236, 255, 0)");
      g.addColorStop(0.5, `rgba(220, 244, 255, ${alpha})`);
      g.addColorStop(1, "rgba(200, 236, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - width - 40, 551);
      c.lineTo(x + width - 40, 551);
      c.lineTo(x + width + 40, 636);
      c.lineTo(x - width + 40, 636);
      c.closePath();
      c.fill();
    }
    // Les reflets qui ondulent : de fines lignes claires qui glissent lentement.
    c.strokeStyle = "rgba(230, 246, 255, .22)";
    c.lineWidth = 1.2;
    for (let i = 0; i < 9; i += 1) {
      const y = 560 + i * 8.5;
      const x = mod(frac(i * 4.7) * W + t * (6 + i * 1.5), W + 200) - 100;
      const len = 40 + frac(i * 3.3) * 80;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.7 + i);
      c.beginPath();
      c.moveTo(x, y + Math.sin(t * 1.3 + i) * 0.8);
      c.lineTo(x + len, y + Math.sin(t * 1.3 + i + 1) * 0.8);
      c.stroke();
    }
    // Les paillettes qui scintillent.
    c.fillStyle = "#ffffff";
    for (const s of SPARKS) {
      const v = Math.sin(t * s.f + s.ph);
      if (v < 0.75) continue;
      const a = (v - 0.75) / 0.25;
      star(c, s.x, s.y, 1.5 + a * 2.6, a);
    }
    c.restore();
    c.globalAlpha = 1;
  }

  // La lumière qui coule dans la cascade gelée, et dans son reflet peint sur la glace (renversé : elle y remonte vers
  // la rive, plus courte).
  const FALLS = [[64, 70, 40, 480], [112, 140, 34, 400], [150, 240, 44, 300], [196, 380, 30, 170]];
  function waterfall(c, t) {
    c.save();
    c.beginPath();
    for (const [x, y, w, h] of FALLS) c.rect(x, y, w, h);
    c.clip();
    c.globalCompositeOperation = "lighter";
    FALLS.forEach(([x, y, w, h], i) => {
      for (let k = 0; k < 2; k += 1) {
        const yy = y + mod(t * (34 + i * 7) + k * h * 0.5 + i * 90, h + 80) - 40;
        const g = c.createLinearGradient(0, yy - 40, 0, yy + 40);
        g.addColorStop(0, "rgba(180, 230, 255, 0)");
        g.addColorStop(0.5, "rgba(210, 244, 255, .2)");
        g.addColorStop(1, "rgba(180, 230, 255, 0)");
        c.fillStyle = g;
        c.fillRect(x + w * 0.15, yy - 40, w * 0.7, 80);
      }
    });
    c.restore();
  }
  const FALL_FOOT = 552;
  function waterfallMirror(c, t) {
    FALLS.forEach(([x, y, w, h], i) => {
      const deep = Math.min(48, h * 0.16);
      for (let k = 0; k < 2; k += 1) {
        // La même lueur que dans la cascade, vue dans la glace : renversée et tassée.
        const fall = mod(t * (34 + i * 7) + k * h * 0.5 + i * 90, h + 80) - 40;
        const yy = FALL_FOOT + (1 - fall / h) * deep * 1.6;
        if (yy < FALL_FOOT - 6 || yy > FALL_FOOT + deep + 16) continue;
        const g = c.createLinearGradient(0, yy - 12, 0, yy + 12);
        g.addColorStop(0, "rgba(180, 230, 255, 0)");
        g.addColorStop(0.5, "rgba(210, 244, 255, .16)");
        g.addColorStop(1, "rgba(180, 230, 255, 0)");
        c.fillStyle = g;
        c.fillRect(x + w * 0.2, yy - 12, w * 0.6, 24);
      }
    });
  }

  // Le reflet de quelqu'un : renversé à l'endroit où il touche la glace (ou au-dessus, en sautant), tassé (la glace est
  // vue de biais), bleui, de plus en plus pâle vers la tête, un peu flou ; il s'éloigne quand on saute.
  function mirror(c, sp, x, footY, lineY, now, alpha, squash = 0.55) {
    const s = sp.c;
    const feet = (footY - sp.box.y) * (sp.w / sp.box.w);
    s.globalCompositeOperation = "source-atop";
    s.fillStyle = "rgba(140, 196, 255, .2)";
    s.fillRect(0, 0, sp.w, sp.h);
    s.globalCompositeOperation = "destination-out";
    const g = s.createLinearGradient(0, 0, 0, feet);
    g.addColorStop(0, "rgba(0, 0, 0, .96)");
    g.addColorStop(0.55, "rgba(0, 0, 0, .5)");
    g.addColorStop(1, "rgba(0, 0, 0, .08)");
    s.fillStyle = g;
    s.fillRect(0, 0, sp.w, feet + 2);
    s.globalCompositeOperation = "source-over";
    c.save();
    c.globalAlpha = alpha;
    c.filter = "blur(0.6px)";
    c.translate(0, lineY);
    c.scale(1, -squash);
    c.translate(0, -lineY);
    blit(c, sp);
    c.restore();
  }
  function reflections(c, crowd, now, t) {
    const r = c.ratio;
    for (const person of crowd) {
      const b = person.body;
      if (b.swim) continue;
      const x = feetX(person);
      const y = feetY(person);
      if (x < 60 || x > 1010 || y < ICE_Y - 150 || y > ICE_Y + 2) continue;
      if (!onIce(b) && b.ground) continue;
      const lift = Math.max(0, ICE_Y - y);
      const sp = sprite("refl", person, x, y, now, r);
      // Le reflet tient dans la glace qui reste sous les pieds (plus haut qu'elle, il serait coupé par la neige).
      const room = iceFloor(x) - ICE_Y;
      const squash = clamp((room - 1) / (topOf(person) * 0.92), 0.2, 0.55);
      mirror(c, sp, x, y, ICE_Y + Math.sin(t * 2.2 + x * 0.05) * 0.4, now, 0.82 * (1 - lift / 150), squash);
    }
    // Firmin aussi, sur son tabouret ou en marchant sur la glace.
    const f = firminAt(t);
    if (f.phase !== "dedans" && f.phase !== "dort" && f.x < 900 && f.y >= STOOL.y) {
      const sp = sprite("refl", FIRMIN.person, f.x, f.y, now, r, (s) => drawPerson(s, FIRMIN, f.x, f.y, now));
      mirror(c, sp, f.x, f.y, f.y, now, 0.5);
    }
    c.globalAlpha = 1;
  }

  // ---------- Sous la glace ----------

  // Partout, l'ombre des poissons qui passent ; là où la glace est claire (la glace fine, une fenêtre au fond, le pied
  // de la cascade), leur forme, l'eau sombre, la lumière qui danse et les bulles prises dans la glace. Gérard, le
  // poisson doré, traverse le lac de loin en loin (horloge commune) et traîne sous la glace fine.
  const CLEAR = [
    { x: 400, y: 603, rx: 58, ry: 23, k: 1 },
    { x: 604, y: 566, rx: 76, ry: 12, k: 0.85 },
    { x: 186, y: 584, rx: 42, ry: 11, k: 0.7 },
  ];
  const DIM = 0.2;                     // ce qu'on devine sous la glace ordinaire
  let clarity = null;
  function buildClarity() {
    const K = 2;
    const canvas = document.createElement("canvas");
    canvas.width = W * K;
    canvas.height = BAND.h * K;
    const c = canvas.getContext("2d");
    c.fillStyle = `rgba(0, 0, 0, ${DIM})`;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(K, 0, 0, K, 0, -BAND.y * K);
    c.filter = "blur(6px)";
    CLEAR.forEach((p, i) => {
      // Un contour irrégulier, comme une plaque de glace plus pure.
      const rand = Ink.seeded(70 + i);
      c.fillStyle = `rgba(0, 0, 0, ${p.k})`;
      c.beginPath();
      for (let a = 0; a < 28; a += 1) {
        const ang = (a / 28) * TAU;
        const rr = 0.82 + rand() * 0.22;
        const px = p.x + Math.cos(ang) * p.rx * rr;
        const py = p.y + Math.sin(ang) * p.ry * rr;
        if (a) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.closePath();
      c.fill();
    });
    return canvas;
  }

  const FISH = Array.from({ length: 8 }, (_, i) => ({
    y: 560 + frac(i * 3.7) * 66, x0: 140 + frac(i * 5.1) * 780, span: 80 + frac(i * 2.3) * 260,
    f: 0.045 + frac(i * 1.9) * 0.06, ph: frac(i * 7.3) * TAU, len: 7 + frac(i * 4.4) * 6, wig: 7 + frac(i * 6.1) * 5,
  }));
  const scare = { x: -999, at: -99 };
  function fishAt(f, t) {
    const u = Math.sin(t * f.f + f.ph);
    const v = Math.cos(t * f.f + f.ph);
    let x = f.x0 + u * f.span;
    // ↓ sur la glace : les poissons d'à côté filent.
    const age = t - scare.at;
    if (age >= 0 && age < 4) {
      const near = 1 - smooth(50, 200, Math.abs(x - scare.x));
      x += Math.sign(x - scare.x || 1) * 90 * near * (1 - Math.exp(-age * 5)) * Math.exp(-age * 0.6);
    }
    return { x, y: f.y + Math.sin(t * 0.31 + f.ph) * 3, d: v >= 0 ? 1 : -1, speed: Math.abs(v) };
  }
  // Un poisson vu d'en haut, à travers la glace : une forme sombre sans contour, la queue qui bat.
  function shadowFish(c, x, y, len, d, t, wig, alpha) {
    c.save();
    c.translate(x, y);
    c.scale(d, 1);
    c.globalAlpha = alpha;
    c.fillStyle = "rgb(8, 30, 58)";
    c.beginPath();
    c.ellipse(0, 0, len, len * 0.3, 0, 0, TAU);
    c.fill();
    const tail = Math.sin(t * wig) * 0.45;
    c.save();
    c.translate(-len * 0.9, 0);
    c.rotate(tail);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-len * 0.6, -len * 0.32);
    c.lineTo(-len * 0.45, 0);
    c.lineTo(-len * 0.6, len * 0.32);
    c.closePath();
    c.fill();
    c.restore();
    // Un reflet sur le dos.
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = "rgb(110, 170, 200)";
    c.beginPath();
    c.ellipse(len * 0.1, -len * 0.08, len * 0.55, len * 0.07, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  const GERARD_EVERY = 170;
  function gerardAt(t) {
    const n = Math.floor(t / GERARD_EVERY);
    const k = t - n * GERARD_EVERY;
    if (k > 22) return null;
    const dir = n % 2 ? -1 : 1;
    const from = dir > 0 ? 30 : 1040;
    const to = dir > 0 ? 1040 : 30;
    const mid = THIN.x1 + (THIN.x2 - THIN.x1) / 2;
    let x;
    let d = dir;
    if (k < 8) x = lerp(from, mid, 1 - (1 - k / 8) ** 2);
    else if (k < 14) {
      // Il traîne sous la glace fine : il tourne un peu en rond, regarde en haut.
      x = mid + Math.sin((k - 8) * 1.05) * 16 * dir;
      d = Math.cos((k - 8) * 1.05) >= 0 ? dir : -dir;
    } else x = lerp(mid, to, ((k - 14) / 8) ** 2);
    return { x, y: 607 + Math.sin(k * 0.9) * 2.5, d, n, k, linger: k >= 8 && k < 14 };
  }
  function underIce(ctx, t) {
    if (!clarity) clarity = buildClarity();
    const c = iceLayer(ctx, "under");
    // L'eau sombre sous la glace claire.
    for (const p of CLEAR) {
      c.save();
      c.translate(p.x, p.y);
      c.scale(p.rx, p.ry);
      const g = c.createRadialGradient(0, -0.2, 0, 0, 0, 1);
      g.addColorStop(0, "rgba(6, 34, 66, .72)");
      g.addColorStop(0.7, "rgba(10, 52, 92, .5)");
      g.addColorStop(1, "rgba(20, 80, 130, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, TAU);
      c.fill();
      c.restore();
    }
    // La lumière qui danse au fond (des taches qui dérivent, rien de rayé).
    c.globalCompositeOperation = "lighter";
    CLEAR.forEach((p, i) => {
      for (let k = 0; k < 3; k += 1) {
        const x = p.x + Math.sin(t * (0.21 + k * 0.07) + i * 2 + k * 2.1) * p.rx * 0.6;
        const y = p.y + Math.cos(t * (0.17 + k * 0.05) + k) * p.ry * 0.4;
        glow(c, x, y, p.rx * 0.45, 0.11 + 0.05 * Math.sin(t * 1.3 + k * 2 + i), "120, 220, 230", 0.45);
      }
    });
    c.globalCompositeOperation = "source-over";
    for (const f of FISH) {
      const at = fishAt(f, t);
      const far = (f.y - 560) / 66;
      shadowFish(c, at.x, at.y, f.len * (0.7 + far * 0.4), at.d, t, f.wig * (0.6 + at.speed), 0.55 + far * 0.25);
    }
    const g = gerardAt(t);
    if (g) {
      c.save();
      c.globalCompositeOperation = "lighter";
      glow(c, g.x, g.y, 40, 0.28 + (g.linger ? 0.12 : 0), "255, 200, 80", 0.5);
      c.restore();
      c.save();
      c.globalAlpha = 0.9;
      c.translate(g.x, g.y);
      c.scale(g.d, 0.7);
      drawItem(c, "gerard", 0, 0, Math.sin(t * 6) * 0.08, 1.15);
      c.restore();
    }
    // Ce qu'on voit de tout ça dépend de la clarté de la glace.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "destination-in";
    c.drawImage(clarity, 0, 0, c.canvas.width, c.canvas.height);
    c.globalCompositeOperation = "source-over";
    return c;
  }
  // Les bulles prises dans la glace claire, et le liseré blanc qui borde une plaque claire.
  const BUBBLES = Array.from({ length: 36 }, (_, i) => {
    const p = CLEAR[i % 4 === 3 ? 1 : i % 7 === 6 ? 2 : 0];
    const a = frac(i * 3.3) * TAU;
    const rr = Math.sqrt(frac(i * 5.7)) * 0.85;
    return { x: p.x + Math.cos(a) * p.rx * rr, y: p.y + Math.sin(a) * p.ry * rr, r: 0.8 + frac(i * 2.1) * 2.1 };
  });
  function iceBubbles(c, t) {
    for (const b of BUBBLES) {
      if (hole.open && Math.abs(b.x - hole.x) < HOLE_RX && Math.abs(b.y - ICE_Y) < HOLE_RY + 4) continue;
      c.globalAlpha = 0.6;
      c.fillStyle = "rgba(225, 246, 255, .7)";
      c.beginPath();
      c.ellipse(b.x, b.y, b.r, b.r * 0.62, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 0.95;
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(b.x - b.r * 0.35, b.y - b.r * 0.22, Math.max(0.4, b.r * 0.28), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    // Le bord d'une plaque claire prend la lumière.
    c.strokeStyle = "rgba(240, 252, 255, .32)";
    c.lineWidth = 1;
    for (const p of CLEAR) {
      c.beginPath();
      c.ellipse(p.x, p.y, p.rx * 0.9, p.ry * 0.86, 0, Math.PI * 1.08, Math.PI * 1.92);
      c.stroke();
    }
  }

  // ---------- Les ombres ----------

  // Le soleil, la lune et les lanternes portent l'ombre de chacun : sa silhouette couchée par terre, à l'opposé de la
  // lumière, longue quand elle est basse ou proche, floue sous la lune, plus claire vers la tête.
  const SHADOW_LAMPS = [
    { x: LANTERN_DOOR.x, y: LANTERN_DOOR.y, reach: 230, k: 1 },
    { x: LANTERN_POST.x, y: LANTERN_POST.y, reach: 300, k: 1.1 },
  ];
  // Le sol sous quelqu'un (pour l'ombre de celui qui saute), ou null.
  function groundUnder(x, y) {
    let best = null;
    for (const s of surfaces) {
      if (s.seat || s.y1 !== s.y2) continue;
      if (x < s.x1 || x > s.x2 || s.y1 < y - 1) continue;
      if (best === null || s.y1 < best) best = s.y1;
    }
    return best;
  }
  function shadowsOf(x, y, sky, on) {
    const list = [];
    const light = sky.light;
    if (light > 0.15 && sky.sun) {
      const dx = x - sky.sun.x;
      const low = 1 - clamp(sky.altitude, 0, 1);
      list.push({ sx: Math.sign(dx || 1) * clamp(Math.abs(dx) / 520, 0.18, 1) * lerp(0.35, 1.6, low), sy: 0.16, a: 0.24 * smooth(0.15, 0.6, light), blur: 1.1, rgb: "36, 46, 120" });
    }
    if (light < 0.85 && sky.moon) {
      const dx = x - sky.moon.x;
      list.push({ sx: Math.sign(dx || 1) * clamp(Math.abs(dx) / 520, 0.2, 1) * 0.9, sy: 0.16, a: 0.13 * (1 - light), blur: 2.4, rgb: "10, 16, 50" });
    }
    if (on > 0.02) {
      for (const l of SHADOW_LAMPS) {
        const dx = x - l.x;
        const dist = Math.hypot(dx, (y - l.y) * 1.3);
        const near = 1 - smooth(l.reach * 0.25, l.reach, dist);
        if (near <= 0) continue;
        const height = Math.max(36, y - l.y);
        list.push({ sx: clamp(dx / height, -2.6, 2.6) * 0.8, sy: 0.08, a: 0.42 * on * near * l.k, blur: 1.4, rgb: "24, 12, 30" });
      }
    }
    return list.sort((p, q) => q.a - p.a).slice(0, 2).filter((s) => s.a > 0.02);
  }
  function castShadow(ctx, sp, x, gy, height, s) {
    ctx.save();
    ctx.globalAlpha = s.a * (1 - clamp(height / 220, 0, 0.85));
    ctx.filter = `blur(${s.blur}px)`;
    ctx.transform(1, 0, -s.sx, -s.sy, x + height * s.sx, gy + height * s.sy);
    ctx.drawImage(sp.c.canvas, 0, 0, sp.w, sp.h, sp.box.x - x, sp.box.y - (gy - height), sp.box.w, sp.box.h);
    ctx.restore();
  }
  function silhouette(sp, rgb) {
    const s = sp.c;
    s.globalCompositeOperation = "source-in";
    s.fillStyle = `rgb(${rgb})`;
    s.fillRect(0, 0, sp.w, sp.h);
    // Plus clair vers la tête : l'ombre se dissout en s'éloignant des pieds.
    s.globalCompositeOperation = "destination-out";
    const g = s.createLinearGradient(0, 0, 0, sp.h);
    g.addColorStop(0, "rgba(0, 0, 0, .7)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    s.fillStyle = g;
    s.fillRect(0, 0, sp.w, sp.h);
    s.globalCompositeOperation = "source-over";
  }
  function shadows(ctx, crowd, now, t) {
    const sky = window.WorldSky?.state?.();
    if (!sky) return;
    const on = smooth(0.15, 0.6, 1 - sky.light);
    const r = ratioOf(ctx);
    const one = (who, x, y, ground, draw) => {
      const gy = ground ? y : groundUnder(x, y);
      if (gy === null) return;
      const list = shadowsOf(x, gy, sky, on);
      if (!list.length) return;
      const height = Math.max(0, gy - y);
      for (const s of list) {
        const sp = sprite("shadow", who, x, y, now, r, draw);
        silhouette(sp, s.rgb);
        castShadow(ctx, sp, x, gy, height, s);
      }
    };
    for (const person of crowd) {
      const b = person.body;
      if (b.swim || person.vanish) continue;
      const x = feetX(person);
      const y = feetY(person);
      one(person, x, y, Boolean(b.ground), (s) => Art()?.drawCharacter(s, person, x, y, now));
    }
    const f = firminAt(t);
    if (f.phase !== "dedans" && f.phase !== "dort") one(FIRMIN.person, f.x, f.y, true, (s) => drawPerson(s, FIRMIN, f.x, f.y, now));
  }

  // ---------- Firmin, le pêcheur ----------

  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look) {
    const body = Physics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    return {
      id, name, look,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, windLean: 0,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  function pose(n, { vx = 0, d = 0, dt, sit = false, lean = 0 }) {
    const { body, anim } = n.person;
    body.vx = vx;
    body.vy = 0;
    body.ground = body.ground || {};
    body.sit = sit;
    if (d) body.d = d;
    body.time += dt;
    n.person.windLean = lean;
    anim.walk += Math.abs(vx) * dt * 0.052;
    anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(c, n, x, y, now) {
    const art = Art();
    if (!art) return;
    art.drawCharacter(c, n.person, x, y, now);
  }
  const FIRMIN = npc("firmin", "Firmin", { c: 5, e: 0, h: 3, p: persoOf(3) });

  // Sa journée, sur l'horloge commune : assis à pêcher, puis il va se faire un café dans la cabane et revient.
  const CYCLE = 240;
  const BEHIND = 604;                // la profondeur où il marche (derrière ceux qui passent sur la glace)
  const PORCH = { x: 905, y: 566 };
  // La nuit, il dort dans la cabane. On décide par tour entier (au début de chaque tour, sur l'horloge commune) : le
  // tour d'avant la nuit, il rentre faire son café et ne ressort pas ; le tour du réveil, il reste couché, se fait un
  // café et ne sort qu'à la fin. Il ne disparaît donc jamais sous nos yeux.
  const sleeps = (n) => Boolean(window.WorldSky?.asleep?.("firmin", n * CYCLE));
  const ZZZ = { x: 985, y: 486 };
  function firminAt(t) {
    const k = mod(t, CYCLE);
    const n = Math.floor(t / CYCLE);
    const bed = { x: 975, y: 540, d: 1, phase: "dort", k };
    if (sleeps(n)) return bed;
    if (sleeps(n - 1) && k < 171) return bed;
    if (sleeps(n + 1) && k >= 205) return bed;
    return dayAt(k);
  }
  function dayAt(k) {
    const walk = (u, from, to) => ({ x: from + (to - from) * u, y: BEHIND, moving: true, d: Math.sign(to - from) });
    if (k < 150) return { x: STOOL.x, y: STOOL.y, sit: true, d: -1, phase: "peche", k };
    if (k < 153) return { x: STOOL.x + 6, y: BEHIND, d: 1, phase: "debout", k };
    if (k < 167) return { ...walk((k - 153) / 14, STOOL.x + 6, 880), phase: "aller", k };
    if (k < 169) {
      const u = (k - 167) / 2;
      return { x: 880 + (PORCH.x - 880) * u, y: BEHIND + (PORCH.y - BEHIND) * u - Math.sin(u * Math.PI) * 18, moving: true, d: 1, phase: "aller", k };
    }
    if (k < 171) return { x: PORCH.x + 10, y: PORCH.y, d: 1, phase: "entre", k };
    if (k < 205) return { x: 975, y: 540, d: 1, phase: "dedans", k };
    if (k < 207) return { x: PORCH.x + 10, y: PORCH.y, d: -1, phase: "sort", k };
    if (k < 209) {
      const u = (k - 207) / 2;
      return { x: PORCH.x + (880 - PORCH.x) * u, y: PORCH.y + (BEHIND - PORCH.y) * u - Math.sin(u * Math.PI) * 14, moving: true, d: -1, phase: "retour", k };
    }
    if (k < 224) return { ...walk((k - 209) / 15, 880, STOOL.x + 6), phase: "retour", k };
    return { x: STOOL.x + 6, y: BEHIND, d: -1, phase: "assoit", k };
  }
  // Ses prises à lui, à des moments fixes de sa pêche (les mêmes pour tous).
  const FIRMIN_CATCH = [38, 96, 131];
  const FIRMIN_CATCH_KIND = ["truite", "botte", "perche"];

  // Ce qu'il raconte : une conversation qui avance à chaque ↓, sans jamais se répéter avant la fin. Après, de petites
  // phrases, elles aussi dans l'ordre.
  const STORY = [
    "« Chut. Tu fais peur aux poissons. »",
    "« Bon. Ils avaient déjà peur. Firmin. »",
    "« Je pêche ici depuis que le lac est gelé. »",
    "« Il est gelé depuis toujours. Fais le calcul. »",
    "« Le trou, je l'ai creusé à la cuillère. Trois hivers. »",
    "« Tu veux pêcher ? ↓ devant le trou. Et ↓ quand ça mord. »",
    "« Ça mord rarement. Ça boude souvent. »",
    "« Il y a un poisson, là-dessous. Gérard. »",
    "« Je ne l'ai jamais attrapé. Lui ne m'a jamais lâché. »",
    "« Une fois, il a mordu. J'ai tiré. Il a tiré plus fort. »",
    "« J'ai gardé l'hameçon. Pas la fierté. »",
    "« Le panneau, au bout ? Ce n'est pas moi qui l'ai mis. »",
    "« Personne ne sait qui l'a planté. Il était là avant le lac. »",
    "« Tout le monde essaie de passer. Personne ne passe. »",
    "« Derrière, il n'y a rien. J'ai regardé. Enfin… j'ai essayé. »",
    "« La nuit, la glace chante. Elle fait « piou ». Ne réponds pas. »",
    "« Si ça craque sous tes pieds, c'est normal. »",
    "« Si ça craque sous les miens, cours. »",
    "« La cabane, c'est chez moi. Le poêle tire bien. Le café, moins. »",
    "« Je descends à Kafville une fois par an. Trop de bruit. »",
    "« Les skieurs d'en haut passent parfois. Ils glissent mal. Ils tombent bien. »",
    "« Le lac est grand. Moi, je ne vois que le trou. Ça me suffit. »",
    "« L'aurore, la nuit, c'est gratuit. Profites-en, rien d'autre ne l'est. »",
    "« Ma femme pêchait mieux que moi. »",
    "« Elle disait que je parlais trop aux poissons. »",
    "« Elle avait raison. Je leur dis bonjour. Ils ne répondent pas. »",
    "« Un conseil : sur la glace, ne fais pas demi-tour trop vite. »",
    "« Le lac pardonne. Le derrière, moins. »",
    "« Si un jour tu attrapes Gérard, tu le remets. On a un accord. »",
    "« Quel accord ? Il reste. Je reste. C'est tout. »",
    "« Tu reviendras ? Les gens reviennent rarement. Le froid, sûrement. »",
    "« Ou moi. Sûrement aussi. »",
    "« Bon. J'ai assez parlé pour l'hiver. »",
    "« … »",
    "« Tu es toujours là ? Alors pêche. Ça réchauffe. »",
    "« Ici, le silence, c'est la conversation. »",
  ];
  const AFTER = window.WorldMaps.noel([
    "« Ça ne mord pas. Ça mordra. »",
    "« Écoute. … Tu entends ? Moi non plus. »",
    "« Le café est froid. Comme prévu. »",
    "« Encore toi. Bien. »",
    "« La glace tient. Toi aussi. »",
    "« J'ai vu une étoile filante. J'ai souhaité un poisson. »",
    "« Les jours se ressemblent. C'est pour ça qu'on les aime. »",
    "« Pas de poisson, pas de problème. »",
    "« La sortie, c'est à droite. Jamais à gauche. »",
    "« Il neige. On ne se plaint pas, on regarde. »",
    "« Tu poses beaucoup de questions pour quelqu'un qui ne dit rien. »",
    "« Gérard a bougé. Je le sens dans le fil. »",
  ], [
    "« Ça ne mord pas. Même à Noël. »",
    "« Écoute. … Tu entends ? Des grelots. Moi non plus. »",
    "« Le vin chaud est froid. Comme prévu. »",
    "« Encore toi. Joyeux Noël. Bien. »",
    "« La glace tient. Le sapin aussi. »",
    "« J'ai vu un traîneau, cette nuit. J'ai souhaité un poisson. »",
    "« Les Noëls se ressemblent. C'est pour ça qu'on les aime. »",
    "« Pas de poisson pour le réveillon. Pas de problème. »",
    "« Mon cadeau ? Un nouveau trou. Je le creuse à la cuillère. »",
    "« Il neige. C'est Noël. On ne se plaint pas, on regarde. »",
    "« J'ai mis une boule au bout de ma ligne. Gérard n'a pas mordu. »",
    "« Gérard a bougé. Il vient me souhaiter joyeux Noël. »",
  ]);
  const CONTEXT = window.WorldMaps.noel({
    mur: ["« Tu as essayé le panneau, hein. Tout le monde essaie. »", "« J'ai entendu le bonk d'ici. »", "« Le panneau gagne toujours. Il n'a rien d'autre à faire. »", "« Ce panneau a déjà arrêté un ours. Et un skieur. Le même jour. »"],
    chute: ["« Joli. Tu veux un coussin ? »", "« La glace t'a eu. Elle a le temps, elle. »", "« Les fesses d'abord. C'est la technique. »"],
    nuit: ["« Il fait nuit. Regarde en haut, pas moi. »", "« La nuit, Gérard remonte. Je le sais. »"],
    gerard: ["« Tu… tu as eu Gérard ? Remets-le. Doucement. »", "« Gérard ! Tu vas bien, mon vieux ? »"],
    plouf: ["« Le lac t'a goûté. Il t'a recraché. »", "« Je t'avais dit : si ça craque, cours. »", "« La glace fine, c'est pour les poissons. »", "« Tu as fait peur à Gérard. Bravo. »"],
    dort: ["« Zzz… Gérard… »", "« … Mmh ? Il fait nuit. Va dormir. »", "« Zzz… la sortie… à droite… »", "« On frappe pas chez les gens à cette heure-là. »", "« … Ronf. »"],
    dedans: ["« Entrez pas, c'est le bazar ! »", "« Je fais chauffer le café. Deux minutes. »", "« Qui c'est ? … Ah. Toi. »", "« La porte est gelée. Moi aussi. J'arrive. »", "« C'est fermé. C'est toujours fermé. »"],
    marche: ["« Pas maintenant, je vais au chaud. »", "« Je reviens. Garde le trou. »", "« Le café n'attend pas. »"],
  }, {
    nuit: ["« Il fait nuit. Regarde en haut. Le Père Noël passe, parfois. »", "« La nuit de Noël, Gérard remonte. Je le sais. »"],
    dort: ["« Zzz… Gérard… joyeux Noël… »", "« … Mmh ? Il fait nuit. Le Père Noël n'est pas passé. Va dormir. »", "« Zzz… la sortie… à droite… »", "« On frappe pas chez les gens la nuit de Noël. »", "« … Ronf. »"],
    dedans: ["« Entrez pas, j'emballe ! »", "« Je fais chauffer le vin chaud. Deux minutes. »", "« Qui c'est ? Le Père Noël ? … Ah. Toi. »", "« La porte est gelée. Moi aussi. J'arrive. »", "« C'est fermé. Même à Noël. »"],
    marche: ["« Pas maintenant, je vais au chaud. »", "« Je reviens. Garde le trou. Et le sapin. »", "« Le vin chaud n'attend pas. »"],
  });
  // Ce qu'il marmonne tout seul, une phrase par moment, la même chez tout le monde.
  const MUTTER = window.WorldMaps.noel(["« Mmh. »", "« Allez, Gérard. »", "« Ça ne mord pas. »", "« J'ai les pieds gelés. Normal. »", "« Petit poisson… »", "« Pas aujourd'hui, donc. »", "« Hop ! … Non. Fausse alerte. »", "« Le vent se lève. »", "« Quelqu'un a marché fort, là. »", "« On a le temps. »"], ["« Mmh. »", "« Allez, Gérard. C'est Noël. »", "« Ça ne mord pas. »", "« J'ai les pieds gelés. Normal. »", "« Petit poisson de Noël… »", "« Pas aujourd'hui, donc. »", "« Hop ! … Non. Fausse alerte. »", "« Le vent se lève. Ça sent la neige. »", "« Quelqu'un a marché fort, là. »", "« On a le temps. C'est Noël. »"]);

  // Où j'en suis de sa conversation (gardé d'une visite à l'autre) ; les autres repartent de zéro sur mon écran.
  const TALK_KEY = "kafmonde-lac-firmin";
  const talks = new Map();
  function talkCount(person) {
    if (talks.has(person.id)) return talks.get(person.id);
    let n = 0;
    if (person.isMe) try { n = Number(localStorage.getItem(TALK_KEY)) || 0; } catch {}
    talks.set(person.id, n);
    return n;
  }
  function nextTalk(person) {
    const n = talkCount(person);
    talks.set(person.id, n + 1);
    if (person.isMe) try { localStorage.setItem(TALK_KEY, String(n + 1)); } catch {}
    return n < STORY.length ? STORY[n] : AFTER[(n - STORY.length) % AFTER.length];
  }
  const ctxUsed = new Map();
  function contextLine(kind, person) {
    const key = `${kind}|${person.id}`;
    const n = ctxUsed.get(key) ?? 0;
    ctxUsed.set(key, n + 1);
    return CONTEXT[kind][n % CONTEXT[kind].length];
  }

  // ---------- La pêche ----------

  // ↓ devant le trou : la ligne descend ; un peu plus tard ça mord (le bouchon plonge, « ! ») ; ↓ à ce moment remonte la
  // prise. Trop tard : raté. On s'éloigne : la ligne remonte. Le moment de la touche et la prise dépendent de qui pêche
  // et de combien de fois il a pêché : les mêmes sur tous les écrans.
  const CATCHES = [
    { kind: "truite", line: "Une truite. Elle a froid aussi.", w: 5 },
    { kind: "botte", line: "Une botte. Pointure 44. Gauche.", w: 3 },
    { kind: "perche", line: "Une perche. Elle te regarde mal.", w: 4 },
    { kind: "glacon", line: "Un glaçon en forme de poisson. Presque.", w: 3 },
    { kind: "piece", line: "Une Kafpièce gelée. Le lac paie mal.", w: 2 },
    { kind: "chaussette", line: "Une chaussette. Sans la paire. Évidemment.", w: 3 },
    { kind: "brochet", line: "Un brochet vexé. Il voulait dormir.", w: 3 },
    { kind: "lettre", line: "Une lettre : « Arrête de pêcher. Signé : le lac. »", w: 2 },
    { kind: "rien", line: "Rien. Mais un beau rien.", w: 3 },
    { kind: "gerard", line: "GÉRARD. Le légendaire. Il a l'air déçu.", w: 1 },
  ];
  const CATCH_TOTAL = CATCHES.reduce((s, c) => s + c.w, 0);
  function catchFor(id, n) {
    let r = frac(hash(id) * 0.013 + n * 7.31) * CATCH_TOTAL;
    for (const c of CATCHES) {
      r -= c.w;
      if (r < 0) return c;
    }
    return CATCHES[0];
  }
  const fishing = new Map();         // id → { start, bite, n }
  const casts = new Map();           // id → combien de lancers
  const flying = [];                 // les prises qui sortent du trou : { kind, at, x0, y0, x1, y1 }
  const BITE_WINDOW = 1.4;
  const FISH_LINES = {
    cast: ["La ligne descend.", "Plouf. Discret.", "On attend. C'est ça, la pêche.", "Allez, petit."],
    miss: ["Raté. Le poisson a ri.", "Trop tard. Il a mangé l'appât.", "Il est parti. Avec ta dignité.", "Ça a mordu. Toi, non."],
    away: ["Ligne remontée.", "Bon. Une autre fois."],
    gone: ["Le poisson est reparti pendant que tu regardais ailleurs.", "Ta ligne a gelé. Tu étais où ?"],
  };
  const usedLines = new Map();
  function lineFor(kind, person, table = FISH_LINES) {
    const key = `${kind}|${person.id}`;
    const n = usedLines.get(key) ?? hash(person.id);
    usedLines.set(key, n + 1);
    const list = table[kind];
    return list[n % list.length];
  }
  function startFishing(person, t) {
    const n = casts.get(person.id) ?? 0;
    casts.set(person.id, n + 1);
    const bite = t + 3 + frac(hash(person.id) * 0.007 + n * 3.9) * 5;
    fishing.set(person.id, { start: t, bite, n });
    person.body.d = person.body.x < HOLE.x ? 1 : -1;
    sfx("plop", HOLE.x, HOLE.y, 0.5);
    say(`spot-${person.id}`, person.body.x, above(person), lineFor("cast", person), t, { dur: 1.8 });
  }
  function reel(person, t) {
    const f = fishing.get(person.id);
    fishing.delete(person.id);
    const b = person.body;
    if (t < f.bite) {
      say(`spot-${person.id}`, b.x, above(person), lineFor("away", person), t, { dur: 1.6 });
      return;
    }
    if (t > f.bite + BITE_WINDOW) {
      say(`spot-${person.id}`, b.x, above(person), lineFor("miss", person), t, { dur: 2.2 });
      return;
    }
    const got = catchFor(person.id, f.n);
    flying.push({ kind: got.kind, at: t, x0: HOLE.x, y0: HOLE.y, x1: b.x + (b.d || 1) * 26, y1: b.y - topOf(person) * 0.7 });
    for (let i = 0; i < 10; i += 1) puff(HOLE.x, HOLE.y, { kind: "shard", vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 120, fall: 600, life: 0.7, r: 1.4, floor: HOLE.y + 4 });
    sfx("splash", HOLE.x, HOLE.y, 0.5);
    if (got.kind === "gerard") sfx("jackpot", HOLE.x, HOLE.y, 0.6);
    else if (got.kind === "piece") sfx("coin", HOLE.x, HOLE.y, 0.6);
    say(`spot-${person.id}`, b.x, above(person), got.line, t + 0.5, { dur: 3, big: got.kind === "gerard" });
    if (got.kind === "gerard") {
      firminNotes.set(person.id, { kind: "gerard", at: t });
      say("firmin", FIRMIN.x ?? STOOL.x, (FIRMIN.y ?? STOOL.y) - 90, contextLine("gerard", person), t + 2.2, { dur: 3 });
    }
  }
  function fishingStep(crowd, t, gap) {
    for (const person of crowd) {
      const f = fishing.get(person.id);
      if (!f) continue;
      const b = person.body;
      if (Math.abs(b.x - HOLE.x) > 42 || !onIce(b) || Math.abs(b.vx) > 80) {
        fishing.delete(person.id);
        say(`spot-${person.id}`, b.x, above(person), lineFor("away", person), t, { dur: 1.4 });
        continue;
      }
      // Revenu d'une absence pendant que ça mordait : le poisson n'a pas attendu.
      if (gap > 1 && t > f.bite + BITE_WINDOW) {
        fishing.delete(person.id);
        say(`spot-${person.id}`, b.x, above(person), lineFor("gone", person), t, { dur: 2.6 });
        continue;
      }
      if (!f.bit && t >= f.bite && t < f.bite + BITE_WINDOW) {
        f.bit = true;
        sfx("plop", HOLE.x, HOLE.y, 0.8);
        if (person.isMe) say(`bite-${person.id}`, HOLE.x, HOLE.y - 40, "!", t, { dur: BITE_WINDOW, big: true });
      }
      if (t > f.bite + BITE_WINDOW + 0.2 && !f.missed) {
        f.missed = true;
        sfx("plop", HOLE.x, HOLE.y, 0.3);
        say(`spot-${person.id}`, b.x, above(person), lineFor("miss", person), t, { dur: 2.2 });
        fishing.delete(person.id);
      }
    }
  }
  // La canne de celui qui pêche, le fil et le bouchon dans le trou.
  function drawLines(c, crowd, t) {
    for (const person of crowd) {
      const f = fishing.get(person.id);
      if (!f) continue;
      const x = feetX(person);
      const y = feetY(person);
      const d = HOLE.x >= x ? 1 : -1;
      const handX = x + d * 9;
      const handY = y - 30;
      const tipX = HOLE.x - d * 4;
      const tipY = HOLE.y - 46;
      const biting = t >= f.bite && t < f.bite + BITE_WINDOW;
      const bob = biting ? 3 + Math.sin(t * 30) * 2 : Math.sin(t * 2.4) * 0.8;
      c.save();
      c.lineCap = "round";
      c.strokeStyle = INK;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(handX, handY);
      c.quadraticCurveTo((handX + tipX) / 2, tipY - (biting ? 2 : 8), tipX, tipY + (biting ? 6 : 0));
      c.stroke();
      c.strokeStyle = "#8a5a32";
      c.lineWidth = 1.2;
      c.stroke();
      c.strokeStyle = "rgba(240, 248, 255, .9)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(tipX, tipY + (biting ? 6 : 0));
      c.lineTo(HOLE.x, HOLE.y - 2 + bob);
      c.stroke();
      c.fillStyle = "#e5363a";
      c.beginPath();
      c.arc(HOLE.x, HOLE.y - 3 + bob, 2.6, Math.PI, 0);
      c.fill();
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(HOLE.x, HOLE.y - 3 + bob, 2.6, 0, Math.PI);
      c.fill();
      c.restore();
      if (biting) glow(c, HOLE.x, HOLE.y, 16, 0.4, ICY, 0.5);
    }
  }

  // Les prises dessinées : une truite, une perche, un brochet, Gérard, une botte, un glaçon, une pièce, une chaussette,
  // une lettre, ou rien (une petite bulle).
  function drawItem(c, kind, x, y, rot = 0, s = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(s, s);
    c.lineWidth = 1.8;
    c.strokeStyle = INK;
    // Les poissons pêchés (faune.js) : len, la demi-longueur d'avant (11 pour une truite).
    const fish = (body, belly, len, fin) => {
      window.Faune.fish(c, 0, 0, { color: body, fin, size: len / 10, t: performance.now() / 1000, spots: body === "#7cb3a0" || body === "#6f8a4a" });
    };
    switch (kind) {
      case "truite": fish("#7cb3a0", "#f2c3b8", 11, "#5f8f80"); break;
      case "perche": fish("#c4b04a", "#f4ecd0", 10, "#e0703a"); break;
      case "brochet": fish("#6f8a4a", "#dfe6c0", 14, "#4f6a34"); break;
      case "gerard":
        fish("#ffcf3a", "#fff2c4", 15, "#ff9f1c");
        c.fillStyle = INK;
        c.save();
        c.translate(9.3, -7.6);
        c.rotate(0.25);
        c.fillRect(-4.5, -1, 9, 2.2);       // un sourcil : Gérard juge
        c.restore();
        break;
      case "botte":
        c.beginPath();
        c.moveTo(-5, -12);
        c.lineTo(4, -12);
        c.lineTo(4, 4);
        c.lineTo(12, 6);
        c.lineTo(12, 11);
        c.lineTo(-5, 11);
        c.closePath();
        c.fillStyle = "#4a3a30";
        c.fill();
        c.stroke();
        break;
      case "glacon":
        c.beginPath();
        c.ellipse(0, 0, 10, 5, 0, 0, TAU);
        c.fillStyle = "rgba(210, 240, 255, .9)";
        c.fill();
        c.stroke();
        break;
      case "piece":
        c.beginPath();
        c.arc(0, 0, 8, 0, TAU);
        c.fillStyle = "#ffd23e";
        c.fill();
        c.stroke();
        c.fillStyle = INK;
        c.font = `800 10px ${Maps.SIGN}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("K", 0, 0.5);
        break;
      case "chaussette":
        c.beginPath();
        c.moveTo(-4, -12);
        c.lineTo(4, -12);
        c.lineTo(4, 3);
        c.quadraticCurveTo(12, 3, 12, 8);
        c.quadraticCurveTo(12, 12, 4, 12);
        c.lineTo(-4, 10);
        c.closePath();
        c.fillStyle = "#e5363a";
        c.fill();
        c.stroke();
        c.fillStyle = "#ffffff";
        c.fillRect(-4, -8, 8, 3);
        break;
      case "lettre":
        c.fillStyle = "#f4ecd8";
        c.fillRect(-10, -7, 20, 14);
        c.strokeRect(-10, -7, 20, 14);
        c.beginPath();
        c.moveTo(-10, -7);
        c.lineTo(0, 1);
        c.lineTo(10, -7);
        c.stroke();
        break;
      default:
        c.beginPath();
        c.arc(0, 0, 5, 0, TAU);
        c.strokeStyle = "rgba(240, 250, 255, .9)";
        c.stroke();
    }
    c.restore();
  }
  function drawFlying(c, t) {
    for (let i = flying.length - 1; i >= 0; i -= 1) {
      const f = flying[i];
      const age = t - f.at;
      if (age > 3.2 || age < 0) {
        flying.splice(i, 1);
        continue;
      }
      const u = Math.min(1, age / 0.6);
      const x = f.x0 + (f.x1 - f.x0) * u;
      const y = f.y0 + (f.y1 - f.y0) * u - Math.sin(u * Math.PI) * 50;
      const wiggle = age > 0.6 ? Math.sin(age * 18) * 0.35 * Math.max(0, 1 - (age - 0.6) / 2) : age * 12;
      c.globalAlpha = Math.min(1, (3.2 - age) * 2);
      drawItem(c, f.kind, x, y, wiggle, f.kind === "gerard" ? 1.7 : 1.3);
      c.globalAlpha = 1;
    }
  }

  // ---------- La glace fine, le trou, le bain ----------

  // Près du trou de Firmin, la glace est fine. Tout ce qui s'y passe l'use : les pas, les atterrissages, les chutes, les
  // dérapages, les ↓ (thin.d, de 0 à 1, qui se repose lentement). Elle gémit, se fend, l'eau noire monte dans les fentes
  // et des bulles s'en échappent ; à bout, elle cède sous celui qui insiste (c'est son écran qui décide, et le dit au
  // lieu : Maps.share « trou »). Pour tout le monde, à la même heure : la glace s'ouvre (ICE s'arrête au bord gauche,
  // ICE_B reprend au bord droit), une zone d'eau apparaît (physics.js y fait nager), les bords de glace retiennent le
  // nageur (un sol plein fait mur), et un saut le ressort. Ressorti, il grelotte, dégouline et bleuit. Le trou regèle
  // depuis le bord, puis se referme en recrachant ceux qui y sont encore, et laisse une cicatrice de givre.
  const thin = { d: 0, creak: -99 };
  const hole = { open: false, x: 0, at: -999, closed: -999, chunks: [], ripples: [], scar: null, back: null };
  const wet = new Map();               // id → { in, out } : l'heure du plouf, l'heure de la sortie (null : dans l'eau)
  const WET_T = 16;                    // s : on grelotte encore tout ce temps-là
  const onThin = (b) => onIce(b) && b.x >= THIN.x1 && b.x <= THIN.x2;
  const THIN_LINES = {
    calme: ["La glace est fine ici. On voit l'eau noire dessous.", "Toc. Ça sonne creux.", "Il y a des bulles dedans. Elles te regardent."],
    fendue: ["Ça a fait un drôle de bruit.", "Elle a gémi. Toi aussi.", "Tu insistes ?", "Elle craque. Elle te prévient."],
    limite: ["Elle ne va pas tenir.", "Arrête. Elle va lâcher.", "Dernier avertissement de la glace."],
    ouvert: ["L'eau est noire. Et froide. Et noire.", "Un trou. Tu l'as fait. Bravo.", "Ça fume un peu. C'est le lac qui souffle."],
    gerard: ["Gérard te regarde à travers la glace. Il n'est pas impressionné.", "Un poisson doré. Il a un sourcil. Il te juge."],
    dedans: ["PLOUF.", "C'est… c'est froid !", "Le lac m'a avalé.", "Je nage ! Je crois.", "AH. AAAH. Froid."],
    dehors: ["B-b-brrr.", "J-je sens plus m-mes pieds.", "Je suis un glaçon avec des yeux.", "Ça va. Ça va pas.", "Plus jamais. Enfin… peut-être."],
    recrache: ["La glace t'a recraché.", "Expulsé par le lac.", "Le lac ne voulait plus de toi."],
  };
  const FIRMIN_SHOUT = window.WorldMaps.noel(["« Ah. Encore un. »", "« Mon lac ! »", "« Ne bouge pas, j'arrive. … Non, en fait. »", "« Je l'avais dit. Personne n'écoute Firmin. »"], ["« Ah. Encore un. Joyeux Noël. »", "« Mon lac ! Le jour de Noël ! »", "« Ne bouge pas, j'arrive. … Non, en fait. C'est Noël. »", "« Je l'avais dit. Personne n'écoute Firmin. Même à Noël. »"]);

  // La glace fine s'use. Seul l'écran de celui qui la fait céder ouvre le trou.
  function weaken(person, amount, t) {
    const b = person.body;
    if (hole.open || t - hole.closed < 25 || !onThin(b)) return;
    thin.d = Math.min(1.3, thin.d + amount);
    if (thin.d >= 1 && person.isMe) {
      openHole(b.x, t, t);
      window.WorldMaps.share?.("trou", { x: Math.round(hole.x) });
    }
  }

  // Un morceau de glace qui flotte : un polygone irrégulier.
  function chunkShape(rand) {
    const n = 5 + Math.floor(rand() * 3);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU + rand() * 0.5;
      const r = 0.7 + rand() * 0.4;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  }
  // Le bord du trou, déchiqueté (le même à chaque image).
  const RIM = Array.from({ length: 34 }, (_, i) => 0.9 + frac(i * 4.17 + 0.3) * 0.18);
  function holePath(c, x, y, k = 1, fresh = true) {
    if (fresh) c.beginPath();
    RIM.forEach((r, i) => {
      const a = (i / RIM.length) * TAU;
      const px = x + Math.cos(a) * HOLE_RX * r * k;
      const py = y + Math.sin(a) * HOLE_RY * r * k;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    });
    c.closePath();
  }

  function openHole(x, at, t) {
    x = clamp(x, THIN.x1 + GAP, THIN.x2 - GAP);
    Object.assign(hole, { open: true, x, at, chunks: [], ripples: [], scar: null });
    ICE.x2 = x - GAP;
    Object.assign(ICE_B, { x1: x + GAP, x2: 995 });
    if (!surfaces.includes(ICE_B)) surfaces.push(ICE_B);
    WATERS.length = 0;
    WATERS.push({ x1: x - GAP, x2: x + GAP, y: ICE_Y, bottom: ICE_Y + 90 });
    thin.d = 0;
    const rand = Ink.seeded(Math.floor(Math.abs(at) * 10) % 100000 + 3);
    for (let i = 0; i < 6; i += 1) {
      hole.chunks.push({ x: x + (rand() - 0.5) * HOLE_RX * 1.3, y: ICE_Y + (rand() - 0.5) * HOLE_RY * 0.8, vx: 0, r: 4 + rand() * 6, rot: rand() * TAU, ph: rand() * TAU, pts: chunkShape(rand) });
    }
    // Le grand moment, pour ceux qui y assistent (pas pour qui arrive après coup).
    if (t - at < 1.5) {
      hole.burst = { at, plates: Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU + rand() * 0.4, r: 5 + rand() * 7, v: 50 + rand() * 70, spin: (rand() - 0.5) * 8, pts: chunkShape(rand) })) };
      sfx("debacle", x, ICE_Y, 0.9);
      for (let i = 0; i < 26; i += 1) puff(x + (Math.random() - 0.5) * HOLE_RX * 1.6, ICE_Y - 2, { kind: "shard", vx: (Math.random() - 0.5) * 300, vy: -90 - Math.random() * 260, fall: 900, life: 0.9, r: 1.2 + Math.random() * 2, floor: ICE_Y + 4 });
      for (let i = 0; i < 24; i += 1) puff(x + (Math.random() - 0.5) * HOLE_RX, ICE_Y - 2, { kind: "drop", vx: (Math.random() - 0.5) * 220, vy: -160 - Math.random() * 320, fall: 1000, life: 1.1, r: 1.3 + Math.random() * 1.8, floor: ICE_Y + 2 });
      crack(x - HOLE_RX + 4, 0.45, t, at * 3.1);
      crack(x + HOLE_RX - 4, 0.45, t, at * 5.7);
      const f = firminAt(t);
      if (f.phase === "peche") say("firmin", STOOL.x, STOOL.y - 108, FIRMIN_SHOUT[Math.floor(at) % FIRMIN_SHOUT.length], t + 0.6, { dur: 2.6 });
    } else hole.burst = null;
  }
  function closeHole(t, crowd) {
    for (const person of crowd) {
      const b = person.body;
      if (Math.abs(b.x - hole.x) > GAP + 3 || b.y <= ICE_Y + 1) continue;
      // Recraché par la glace qui se referme : il retombe sur la glace neuve.
      Object.assign(b, { y: ICE_Y - 3, vy: -560, swim: false, ground: null });
      b.prevY = b.y;
      person.offsetY = 0;
      if (person.isMe) say(`spot-${person.id}`, b.x, above(person) - 20, lineFor("recrache", person, THIN_LINES), t + 0.2, { dur: 2.4 });
    }
    sfx("craque", hole.x, ICE_Y, 0.6);
    hole.open = false;
    hole.closed = t;
    hole.scar = { x: hole.x, at: t };
    ICE.x2 = 995;
    const i = surfaces.indexOf(ICE_B);
    if (i >= 0) surfaces.splice(i, 1);
    WATERS.length = 0;
  }
  // En arrivant (ou en reprenant la carte) : un trou ouvert par d'autres il y a peu est encore là.
  function sharedHole(props, t) {
    const entry = props?.trou;
    if (hole.open) closeHole(t, []);
    if (!entry?.s || !Number.isFinite(entry.at) || !Number.isFinite(entry.s.x)) return;
    const at = Math.min(t, entry.at / 1000);
    if (t - at < HOLE_LIFE - 1) openHole(entry.s.x, at, t);
  }
  function holeShared(state, at, person, t) {
    if (!Number.isFinite(state?.x)) return;
    at = Math.min(t, at);
    if (t - at > HOLE_LIFE - 1) return;
    // Mon propre trou qui revient du lieu : déjà ouvert ici.
    if (hole.open && Math.abs(hole.x - clamp(state.x, THIN.x1 + GAP, THIN.x2 - GAP)) < 3) return;
    if (hole.open) return;
    openHole(state.x, at, t);
  }

  const wetness = (person, t) => {
    const w = wet.get(person.id);
    if (!w) return 0;
    return w.out === null ? 1 : 1 - smooth(0, WET_T, t - w.out);
  };
  function holeStep(crowd, t, dt) {
    thin.d = Math.max(0, thin.d - dt * 0.012);
    if (hole.open && (t - hole.at > HOLE_LIFE || t < hole.at - 5)) closeHole(t, crowd);
    for (const person of crowd) {
      const b = person.body;
      const w = wet.get(person.id);
      const swimming = hole.open && b.swim && Math.abs(b.x - hole.x) < GAP + 8;
      if (swimming && (!w || w.out !== null)) {
        // Plouf.
        wet.set(person.id, { in: t, out: null });
        sfx("splash", b.x, ICE_Y, 0.8);
        sfx("brr", b.x, ICE_Y, 0.5);
        for (let i = 0; i < 18; i += 1) puff(b.x + (Math.random() - 0.5) * 30, ICE_Y - 2, { kind: "drop", vx: (Math.random() - 0.5) * 200, vy: -120 - Math.random() * 260, fall: 1000, life: 1, r: 1.2 + Math.random() * 1.6, floor: ICE_Y + 2 });
        hole.ripples.push({ x: b.x, at: t, big: true });
        say(`spot-${person.id}`, b.x, above(person), lineFor("dedans", person, THIN_LINES), t + 0.15, { dur: 2.2, big: true });
        firminNotes.set(person.id, { kind: "plouf", at: t });
      } else if (w && w.out === null && !b.swim) {
        w.out = t;
        for (let i = 0; i < 10; i += 1) puff(b.x + (Math.random() - 0.5) * 20, ICE_Y - 4, { kind: "drop", vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 120, fall: 900, life: 0.8, r: 1.2 + Math.random(), floor: ICE_Y + 2 });
        say(`spot-${person.id}`, b.x, above(person), lineFor("dehors", person, THIN_LINES), t + 0.4, { dur: 2.6 });
      }
      if (swimming && Math.random() < dt * (1.2 + Math.abs(b.vx) / 50)) hole.ripples.push({ x: b.x + (Math.random() - 0.5) * 10, at: t });
      if (w && w.out !== null && t - w.out > WET_T) wet.delete(person.id);
      // On dégouline, en grelottant.
      const k = wetness(person, t);
      if (k > 0.02 && !b.swim && Math.random() < dt * 9 * k) {
        const h = topOf(person) * (0.2 + Math.random() * 0.6);
        puff(feetX(person) + (Math.random() - 0.5) * 18, feetY(person) - h, { kind: "drop", vx: (Math.random() - 0.5) * 10, vy: 20, fall: 900, life: 0.9, r: 1 + Math.random() * 0.8, floor: feetY(person) + 1 });
      }
    }
    if (hole.ripples.length > 30) hole.ripples.splice(0, hole.ripples.length - 30);
    // Les morceaux de glace flottent, et s'écartent du nageur.
    if (hole.open) {
      for (const ch of hole.chunks) {
        for (const person of crowd) {
          const b = person.body;
          if (!b.swim || Math.abs(b.x - ch.x) > 22) continue;
          ch.vx += Math.sign(ch.x - b.x || 1) * 60 * dt;
        }
        ch.vx *= 1 - 1.5 * dt;
        ch.x = clamp(ch.x + ch.vx * dt, hole.x - HOLE_RX * 0.78, hole.x + HOLE_RX * 0.78);
      }
    }
    // La glace fine prévient : elle gémit, l'eau monte en bulles.
    if (!hole.open && thin.d > 0.5 && t - thin.creak > 3.4 - thin.d * 2.2) {
      thin.creak = t;
      sfx("grogne", (THIN.x1 + THIN.x2) / 2, ICE_Y, 0.25 + thin.d * 0.45);
    }
    if (!hole.open && thin.d > 0.3 && Math.random() < dt * thin.d * 7) {
      puff(THIN.x1 + 10 + Math.random() * (THIN.x2 - THIN.x1 - 20), ICE_Y - 2 + Math.random() * 8, { kind: "fizz", vx: (Math.random() - 0.5) * 6, vy: -6 - Math.random() * 6, life: 0.8 + Math.random() * 0.6, r: 0.8 + Math.random() * 1.2, fall: 0 });
    }
  }

  // Le trou, sous les persos (dans le calque de la glace) : l'eau sombre, l'épaisseur de la glace sur le bord du fond,
  // les ronds dans l'eau, les morceaux qui flottent, le givre qui regagne depuis le bord, puis la cicatrice.
  function chunk(c, ch, t, front) {
    const bob = Math.sin(t * 1.7 + ch.ph) * 0.7;
    c.save();
    c.translate(ch.x, ch.y + bob);
    c.rotate(Math.sin(t * 0.5 + ch.ph) * 0.06);
    c.scale(ch.r, ch.r * 0.36);
    const pts = ch.pts;
    // Le flanc, plus sombre, puis le dessus, blanc bleuté.
    c.fillStyle = "#7fb6dc";
    polyPath(c, pts.map(([x, y]) => [x, y + 1.4]));
    c.fill();
    c.fillStyle = front ? "#f2fbff" : "#e2f4ff";
    polyPath(c, pts);
    c.fill();
    c.restore();
    c.save();
    c.translate(ch.x, ch.y + bob);
    c.strokeStyle = "rgba(30, 56, 120, .55)";
    c.lineWidth = 0.8;
    polyPath(c, ch.pts.map(([x, y]) => [x * ch.r, y * ch.r * 0.36]));
    c.stroke();
    c.restore();
  }
  function waterIn(c, t, alpha) {
    const { x } = hole;
    const g = c.createLinearGradient(0, ICE_Y - HOLE_RY, 0, ICE_Y + HOLE_RY);
    g.addColorStop(0, `rgba(2, 12, 26, ${alpha})`);
    g.addColorStop(0.55, `rgba(6, 32, 58, ${alpha})`);
    g.addColorStop(1, `rgba(14, 62, 94, ${alpha})`);
    c.fillStyle = g;
    c.fillRect(x - HOLE_RX * 1.2, ICE_Y - HOLE_RY * 1.3, HOLE_RX * 2.4, HOLE_RY * 2.6);
    // Les ronds dans l'eau.
    c.lineWidth = 0.9;
    for (const r of hole.ripples) {
      const u = (t - r.at) / (r.big ? 2.2 : 1.4);
      if (u < 0 || u > 1) continue;
      const rr = 3 + u * (r.big ? 44 : 22);
      c.strokeStyle = `rgba(200, 240, 255, ${(1 - u) * 0.55})`;
      c.beginPath();
      c.ellipse(r.x, ICE_Y + 1, rr, rr * 0.22, 0, 0, TAU);
      c.stroke();
    }
    // Un reflet qui bouge sur l'eau noire.
    c.strokeStyle = "rgba(190, 236, 255, .4)";
    c.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      const px = x + Math.sin(t * 0.7 + i * 2.1) * HOLE_RX * 0.5;
      const py = ICE_Y - 2 + i * 3;
      c.beginPath();
      c.moveTo(px - 6, py);
      c.quadraticCurveTo(px, py + Math.sin(t * 3 + i) * 0.8, px + 6, py);
      c.stroke();
    }
  }
  function drawHole(c, t) {
    if (!hole.open) {
      drawScar(c, t);
      return;
    }
    const age = t - hole.at;
    const { x } = hole;
    const freeze = smooth(FREEZE_FROM, HOLE_LIFE, age);
    c.save();
    holePath(c, x, ICE_Y);
    c.clip();
    waterIn(c, t, 1);
    // L'épaisseur de la glace, sur le bord du fond (on la voit de face) : une bande claire sous le bord.
    c.fillStyle = "rgba(176, 226, 250, .9)";
    c.beginPath();
    const half = RIM.length / 2;
    RIM.forEach((_, i) => {
      if (i > half) return;
      const a = Math.PI + (i / half) * Math.PI;
      const r = RIM[(i + half) % RIM.length];
      const px = x + Math.cos(a) * HOLE_RX * r;
      const py = ICE_Y + Math.sin(a) * HOLE_RY * r;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    });
    for (let i = half; i >= 0; i -= 1) {
      const a = Math.PI + (i / half) * Math.PI;
      c.lineTo(x + Math.cos(a) * HOLE_RX * 0.94, ICE_Y + Math.sin(a) * HOLE_RY * 0.94 + 3.6);
    }
    c.closePath();
    c.fill();
    for (const ch of hole.chunks) if (ch.y <= ICE_Y) chunk(c, ch, t, false);
    // Le givre qui regagne : un anneau qui se resserre, et des aiguilles de glace qui poussent vers le centre.
    if (freeze > 0) frost(c, x, freeze, t);
    c.restore();
    // Le bord : un liseré blanc, un trait d'encre fin.
    c.strokeStyle = "rgba(255, 255, 255, .92)";
    c.lineWidth = 1.6;
    holePath(c, x, ICE_Y);
    c.stroke();
    c.strokeStyle = "rgba(26, 46, 110, .55)";
    c.lineWidth = 0.8;
    holePath(c, x, ICE_Y, 1.03);
    c.stroke();
    // Les plaques qui sautent et coulent, au moment où ça cède.
    const burst = hole.burst;
    const ba = burst ? t - burst.at : 99;
    if (ba >= 0 && ba < 1) {
      for (const p of burst.plates) {
        const d = p.v * ba;
        const px = x + Math.cos(p.a) * (HOLE_RX * 0.4 + d);
        const py = ICE_Y + Math.sin(p.a) * (HOLE_RY * 0.4 + d * 0.22) - Math.sin(Math.min(1, ba * 2) * Math.PI) * 14 + ba * ba * 20;
        c.save();
        c.globalAlpha = 1 - smooth(0.5, 1, ba);
        c.translate(px, py);
        c.rotate(p.spin * ba);
        c.scale(p.r, p.r * 0.5);
        c.fillStyle = "#eaf8ff";
        polyPath(c, p.pts);
        c.fill();
        c.restore();
      }
      glow(c, x, ICE_Y, HOLE_RX * 1.8, 0.7 * (1 - ba), "235, 248, 255", 0.4);
    }
  }
  const NEEDLES = Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * TAU + frac(i * 2.7) * 0.2, len: 0.55 + frac(i * 5.3) * 0.45, twig: frac(i * 7.9) }));
  function frost(c, x, k, t) {
    // L'anneau de givre.
    c.save();
    c.beginPath();
    c.ellipse(x, ICE_Y, HOLE_RX * 1.2, HOLE_RY * 1.4, 0, 0, TAU);
    c.ellipse(x, ICE_Y, HOLE_RX * (1 - k), HOLE_RY * (1 - k), 0, 0, TAU);
    c.fillStyle = `rgba(226, 244, 255, ${0.5 + 0.45 * k})`;
    c.fill("evenodd");
    c.restore();
    // Les aiguilles, du bord vers le centre.
    c.strokeStyle = "rgba(255, 255, 255, .9)";
    c.lineWidth = 0.8;
    c.beginPath();
    for (const n of NEEDLES) {
      const reach = Math.min(1, k * 1.25) * n.len;
      if (reach <= 0.02) continue;
      const ax = x + Math.cos(n.a) * HOLE_RX;
      const ay = ICE_Y + Math.sin(n.a) * HOLE_RY;
      const bx = lerp(ax, x, reach);
      const by = lerp(ay, ICE_Y, reach);
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      // Deux brindilles sur le côté.
      for (const side of [-1, 1]) {
        const u = 0.35 + n.twig * 0.4;
        const mx = lerp(ax, bx, u);
        const my = lerp(ay, by, u);
        c.moveTo(mx, my);
        c.lineTo(mx + Math.cos(n.a + side * 2.4) * 5 * reach, my + Math.sin(n.a + side * 2.4) * 5 * reach * 0.3);
      }
    }
    c.stroke();
  }
  // La cicatrice : une tache de givre et un cercle de fissures blanches, qui s'effacent en deux minutes.
  function drawScar(c, t) {
    const s = hole.scar;
    if (!s) return;
    const age = t - s.at;
    if (age > 120 || age < 0) {
      hole.scar = null;
      return;
    }
    const a = 1 - smooth(30, 120, age);
    c.save();
    c.globalAlpha = 0.55 * a;
    c.fillStyle = "#f2faff";
    holePath(c, s.x, ICE_Y, 0.96);
    c.fill();
    c.globalAlpha = 0.7 * a;
    c.strokeStyle = "rgba(255, 255, 255, .9)";
    c.lineWidth = 1;
    holePath(c, s.x, ICE_Y);
    c.stroke();
    c.globalAlpha = 0.35 * a;
    c.strokeStyle = "rgba(60, 100, 170, .8)";
    c.lineWidth = 0.7;
    c.beginPath();
    for (const n of NEEDLES) {
      c.moveTo(s.x + Math.cos(n.a) * HOLE_RX * 0.95, ICE_Y + Math.sin(n.a) * HOLE_RY * 0.95);
      c.lineTo(s.x + Math.cos(n.a) * HOLE_RX * (0.95 - n.len * 0.5), ICE_Y + Math.sin(n.a) * HOLE_RY * (0.95 - n.len * 0.5));
    }
    c.stroke();
    c.restore();
  }
  // Avant les persos : ce qu'il y a autour du trou, gardé tel quel, pour le reposer devant le nageur (son bas du corps
  // est sous l'eau, derrière la glace de devant).
  function keepHoleBack(ctx) {
    if (!hole.open) return;
    const m = ctx.getTransform();
    const r = ratioOf(ctx);
    const box = { x: hole.x - HOLE_RX - 8, y: ICE_Y - HOLE_RY - 2, w: HOLE_RX * 2 + 16, h: 50 };
    const w = Math.ceil(box.w * r);
    const h = Math.ceil(box.h * r);
    const c = pad("holeBack", w, h);
    c.drawImage(ctx.canvas, Math.round(box.x * m.a + m.e), Math.round(box.y * m.d + m.f), w, h, 0, 0, w, h);
    hole.back = { c, box, w, h };
  }
  // Devant les persos : l'eau sur le bas du nageur, la glace de devant reposée par-dessus, les morceaux de devant.
  function holeFront(ctx, t, crowd) {
    if (!hole.open || !hole.back) return;
    const swimmers = crowd.filter((p) => p.body.swim && Math.abs(p.body.x - hole.x) < GAP + 8);
    if (!swimmers.length) {
      for (const ch of hole.chunks) if (ch.y > ICE_Y) chunk(ctx, ch, t, true);
      return;
    }
    const { c, box, w, h } = hole.back;
    // L'eau, sur la moitié de devant du trou (ce qui en reste d'ouvert quand il regèle), puis le givre de devant.
    const freeze = smooth(FREEZE_FROM, HOLE_LIFE, t - hole.at);
    ctx.save();
    holePath(ctx, hole.x, ICE_Y);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(box.x, ICE_Y + 0.5, box.w, HOLE_RY + 4);
    ctx.clip();
    ctx.save();
    if (freeze > 0) {
      ctx.beginPath();
      ctx.ellipse(hole.x, ICE_Y, HOLE_RX * (1 - freeze), HOLE_RY * (1 - freeze), 0, 0, TAU);
      ctx.clip();
    }
    waterIn(ctx, t, 0.86);
    ctx.restore();
    if (freeze > 0) frost(ctx, hole.x, freeze, t);
    ctx.restore();
    // La glace de devant (et la neige), telles qu'avant les persos, hors du trou.
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, ICE_Y + 2, box.w, box.y + box.h - ICE_Y - 2);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(box.x - 2, box.y - 2, box.w + 4, box.h + 4);
    holePath(ctx, hole.x, ICE_Y, 1, false);
    ctx.clip("evenodd");
    ctx.drawImage(c.canvas, 0, 0, w, h, box.x, box.y, box.w, box.h);
    ctx.restore();
    for (const ch of hole.chunks) if (ch.y > ICE_Y) chunk(ctx, ch, t, true);
    // Le bord de devant, qui repasse sur le nageur.
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, ICE_Y, box.w, HOLE_RY + 4);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 255, 255, .92)";
    ctx.lineWidth = 1.6;
    holePath(ctx, hole.x, ICE_Y);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Ce qu'on fait avec ↓ ----------

  const ICE_SURF = [ICE, ICE_B];
  const SPOTS = [
    { id: "panneau", x1: WALL_X - 1, x2: WALL_X + 30, on: ICE_SURF },
    { id: "cascade", x1: 128, x2: 232, on: ICE_SURF },
    { id: "echo", x1: 236, x2: 352, on: ICE_SURF },
    { id: "fine", x1: 352, x2: 452, on: ICE_SURF },
    { id: "trou", x1: 452, x2: 514, on: ICE_SURF },
    { id: "pecheur", x1: 516, x2: 612, on: ICE_SURF, firmin: true },
    { id: "glace", x1: 690, x2: 840, on: ICE_SURF },
    { id: "rochers", x1: 1000, x2: 1112, on: [SHORE] },
    { id: "sapin", x1: 1218, x2: W, on: [SHORE] },
    { id: "ponton", x1: 640, x2: 846, on: [DOCK] },
    { id: "lanterne", x1: 846, x2: 884, on: [DOCK, TERRACE[0]] },
    { id: "porte", x1: 892, x2: 944, on: [TERRACE[1]] },
    { id: "fenetre", x1: 944, x2: 1010, on: [TERRACE[1]] },
    { id: "buches", x1: 1042, x2: 1134, on: [TERRACE[3]] },
    { id: "reverbere", x1: 1134, x2: 1190, on: [TERRACE[3]] },
  ];
  // Firmin assis : on lui parle depuis la glace à côté de son tabouret ; en route : là où il passe.
  function spotFor(body, t) {
    if (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60 || fallenNow(body)) return null;
    const f = firminAt(t);
    if (onIce(body) && (f.phase === "aller" || f.phase === "retour" || f.phase === "debout" || f.phase === "assoit") && f.y === BEHIND && Math.abs(body.x - f.x) < 40) return { id: "pecheur" };
    return SPOTS.find((s) => s.on.includes(body.ground) && body.x >= s.x1 && body.x < s.x2 && (!s.firmin || f.phase === "peche")) || null;
  }

  const LINES = {
    panneau: ["DON'T TRESPASS. Peint à la main. En colère.", "Derrière, c'est la fin de la carte. Pour de vrai.", "Quelqu'un a gravé « j'ai essayé » dans le bois.", "Il est en anglais pour que tu ne discutes pas.", "Le panneau te regarde. Il a gagné."],
    cascade: ["Clinggg. Un glaçon de moins.", "La cascade dort. Ne la réveille pas.", "De l'eau qui a oublié de tomber.", "Elle coule. Très, très lentement."],
    echo: ["OHÉ !", "IL Y A QUELQU'UN ?", "GÉRARD !", "COUCOU !", "J'AI FROID !"],
    glace: ["Toc toc. Elle tient. Pour l'instant.", "Il y a des bulles dedans. Et un regard.", "Épaisse comme ça. Environ.", "Ça a fait crac. C'était toi."],
    rochers: ["Un rocher. Sous la neige, un autre rocher.", "Il est froid. Les rochers, ça ne s'arrange pas.", "Quelqu'un y a écrit « F + G ». Firmin et Gérard ?"],
    sapin: ["Brr ! La neige du sapin.", "Elle était perchée. Elle est dans ton cou.", "Le sapin s'est secoué. Pas toi."],
    ponton: ["Le ponton craque. Il a son âge.", "Ici, en été, on plonge. Il n'y a jamais d'été.", "Une planche bouge. Elle bouge toujours.", "Firmin y a gravé sa taille. Il a rétréci."],
    lanterne: ["Elle se balance. Toi aussi, un peu.", "Une flamme qui a froid.", "Elle éclaire la porte. La porte la remercie."],
    fenetre: ["Ça sent le café brûlé.", "Un poêle, un fauteuil, une photo de poisson.", "La vitre est chaude. Tu restes collé un peu.", "Sur le mur, une carte : « le lac ». Juste le lac."],
    buches: ["Tu prends une bûche. Tu la reposes. Bravo.", "Rangées au cordeau. Firmin a le temps.", "Une araignée dort dedans. Elle aussi a froid."],
    reverbere: ["Il grésille.", "Lampe chaude, mains froides.", "Il éclaire la terrasse. Un peu."],
    porte: ["Toc toc.", "Toc toc toc.", "Toc. … Toc ?"],
  };
  const WALL_LINES = [
    "Le panneau a dit non.", "DON'T. Même en français, c'est non.", "Fin du monde. Merci de faire demi-tour.", "Au-delà, il n'y a rien. Même pas de rien.",
    "Tu as lu le panneau ? Lui, il t'a lu.", "Le bout du monde est très solide.", "Même le vent fait demi-tour ici.", "Interdit d'entrer. Interdit de rêver.",
    "Tu peux pousser. Le panneau a l'habitude.", "Ici s'arrête la carte. Et ta dignité.",
  ];
  const BONK_LINES = ["BONK.", "AÏE. Le monde est dur.", "Le panneau n'a pas bougé. Toi, si.", "J'ai vu des étoiles. Et le panneau."];
  const fx = { tree: [], lamp: -99, post: -99, door: -99, icicles: [], sign: -99, logs: -99, dock: -99 };

  function useSpot(person, spot, t) {
    const b = person.body;
    const key = `spot-${person.id}`;
    const y = above(person);
    switch (spot.id) {
      case "panneau":
        fx.sign = t;
        sfx("thunk", SIGN.x2, SIGN.top + 30, 0.3);
        say(key, b.x, y, lineFor("panneau", person, LINES), t, { dur: 2.6 });
        return;
      case "cascade": {
        const seed = hash(`${person.id}|${Math.floor(t * 2)}`);
        const x = clamp(b.x + ((seed % 400) / 10 - 20), 120, 225);
        fx.icicles.push({ x, at: t, from: 360 + ((seed >>> 9) % 120) });
        if (Maps.desktop) fx.cascadeTap = { x, at: t, seed };
        say(key, b.x, y, lineFor("cascade", person, LINES), t + 0.5, { dur: 2.2 });
        return;
      }
      case "echo": {
        const word = lineFor("echo", person, LINES);
        if (Maps.desktop) fx.echo = { x: b.x, y: b.y - 110, at: t };
        sfx("echo", b.x, b.y, 0.7);
        say(key, b.x, y, word, t, { dur: 1.6 });
        const soft = word.replace(/ !|\?/g, "").toLowerCase();
        say("echo-1", 820, 380, `${soft}…`, t + 1.1, { dur: 1.5 });
        say("echo-2", 660, 340, `…${soft.slice(-4)}…`, t + 2.1, { dur: 1.4 });
        say("echo-3", 1000, 360, `…${soft.slice(-2)}`, t + 2.9, { dur: 1.2 });
        return;
      }
      case "trou":
        if (fishing.has(person.id)) reel(person, t);
        else startFishing(person, t);
        return;
      case "pecheur":
        talkToFirmin(person, t);
        return;
      case "glace":
        crack(b.x + b.d * 18, 0.45, t, t * 13.7 + hash(person.id));
        sfx("craque", b.x, b.y, 0.5);
        Object.assign(scare, { x: b.x, at: t });
        say(key, b.x, y, lineFor("glace", person, LINES), t + 0.3, { dur: 2.2 });
        return;
      case "fine": {
        if (hole.open) {
          say(key, b.x, y, lineFor("ouvert", person, THIN_LINES), t, { dur: 2.4 });
          return;
        }
        Object.assign(scare, { x: b.x, at: t });
        const g = gerardAt(t);
        crack(b.x + (b.d || 1) * 14, 0.35, t, t * 11.3 + hash(person.id));
        sfx("craque", b.x, b.y, 0.45 + thin.d * 0.3);
        const level = thin.d > 0.62 ? "limite" : thin.d > 0.28 ? "fendue" : "calme";
        say(key, b.x, y, lineFor(g?.linger ? "gerard" : level, person, THIN_LINES), t + 0.3, { dur: 2.6 });
        weaken(person, 0.17, t);
        return;
      }
      case "rochers":
        say(key, b.x, y, lineFor("rochers", person, LINES), t, { dur: 2.4 });
        return;
      case "sapin":
        fx.tree.push({ x: 1246, y: 590, at: t, floor: ICE_Y + 2 });
        sfx("brr", b.x, b.y, 0.5);
        say(key, b.x, y, lineFor("sapin", person, LINES), t + 0.4, { dur: 2.2 });
        return;
      case "ponton":
        fx.dock = t;
        sfx("creak", b.x, b.y, 0.6);
        say(key, b.x, y, lineFor("ponton", person, LINES), t + 0.3, { dur: 2.4 });
        return;
      case "lanterne":
        fx.lamp = t;
        sfx("tintement", LANTERN_DOOR.x, LANTERN_DOOR.y, 0.25);
        say(key, b.x, y, lineFor("lanterne", person, LINES), t, { dur: 2.2 });
        return;
      case "porte": {
        fx.door = t;
        sfx("toctoc", 915, 530, 0.7);
        say(key, b.x, y, lineFor("porte", person, LINES), t, { dur: 1.4 });
        const f = firminAt(t);
        const inside = f.phase === "dedans" || f.phase === "dort" || f.phase === "entre" || f.phase === "sort";
        say("firmin", inside ? 975 : f.x, inside ? 470 : f.y - 90, inside ? contextLine(f.phase === "dort" ? "dort" : "dedans", person) : "« C'est vide. Je suis là, moi. »", t + 0.9, { dur: 2.6 });
        return;
      }
      case "fenetre":
        say(key, b.x, y, lineFor("fenetre", person, LINES), t, { dur: 2.6 });
        return;
      case "buches":
        fx.logs = t;
        sfx("thunk", b.x, b.y, 0.5);
        for (let k = 0; k < 10; k += 1) puff(1086 + (Math.random() - 0.5) * 60, 524, { kind: "snow", vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, fall: 700, life: 0.8, r: 1.2 + Math.random(), floor: 566 });
        say(key, b.x, y, lineFor("buches", person, LINES), t + 0.2, { dur: 2.4 });
        return;
      case "reverbere":
        fx.post = t;
        sfx("buzzer", LANTERN_POST.x, LANTERN_POST.y, 0.08);
        say(key, b.x, y, lineFor("reverbere", person, LINES), t, { dur: 2 });
        return;
      default:
    }
  }

  // Ce que dit Firmin à qui vient le voir : d'abord ce qui vient de se passer (une chute, le panneau, la nuit), sinon la
  // suite de la conversation.
  const firminNotes = new Map();       // id → { kind, at } : ce que Firmin a vu de lui
  const nightSaid = new Set();
  function talkToFirmin(person, t) {
    const f = firminAt(t);
    const x = f.x;
    const y = (f.sit ? f.y - 16 : f.y) - 92;
    sfx("hey", x, y, 0.15);
    if (f.phase !== "peche") {
      say("firmin", x, y, contextLine("marche", person), t + 0.3, { dur: 2.4 });
      return;
    }
    const note = firminNotes.get(person.id);
    let line;
    if (note && t - note.at < 30 && note.kind !== "gerard") {
      firminNotes.delete(person.id);
      line = contextLine(note.kind, person);
    } else if (A.night() > 0.6 && !nightSaid.has(person.id)) {
      nightSaid.add(person.id);
      line = contextLine("nuit", person);
    } else line = nextTalk(person);
    say("firmin", x, y, line, t + 0.3, { dur: Math.max(2.4, line.length * 0.07) });
  }

  // ---------- Ce que font les persos ----------

  const seen = new WeakMap();
  const crashes = new Map();
  const walked = new Map();            // id → px parcourus sur la glace depuis la dernière fissure
  const bumps = new Map();             // id → { at, n } : le dernier coup contre le panneau
  const frozenWalk = new WeakMap();
  function uses(t, crowd, dt) {
    for (const person of crowd) {
      const b = person.body;
      const now = { down: Boolean(b.k & KEY.down), landed: b.landed, vx: b.vx, x: b.x };
      const was = seen.get(person);
      seen.set(person, now);

      // Une chute sur la glace : les copeaux giclent, la glace craque, les étoiles tournent, Firmin a vu.
      if (b.crash !== undefined && crashes.get(person.id) !== b.crash) {
        crashes.set(person.id, b.crash);
        {
          spray(b.x, b.y, Math.sign(b.vx) || 1, 1.2, 18, "shard");
          crack(b.x, 0.9, t, b.crash * 31 + hash(person.id));
          for (let i = 0; i < 5; i += 1) puff(b.x, b.y - topOf(person) * 0.4 - 6, { kind: "star", vx: 0, vy: 0, life: CRASH_T, r: 2.2, fall: 0 });
          sfx("splat", b.x, b.y, 0.4);
          sfx("craque", b.x, b.y, 0.7);
          weaken(person, 0.45, t);
          if (!bumps.get(person.id) || t - bumps.get(person.id).at > 1) say(`spot-${person.id}`, b.x, above(person), lineFor("chute", person, FALL), t + 0.3, { dur: 2.4 });
          firminNotes.set(person.id, { kind: "chute", at: t });
        }
      }
      if (!was) continue;

      // Le bout du monde : on bute contre le panneau.
      const atWall = b.x <= WALL_X + 0.5;
      const bump = bumps.get(person.id);
      if (atWall) {
        const hit = Math.min(was.vx, 0);
        const pushing = b.k & KEY.left;
        if ((hit < -40 || pushing) && (!bump || (t - bump.at > 3.5) || (hit < -330 && t - bump.at > 1))) bumpWall(person, t, -hit);
      }

      // Les pas sur la glace : de temps en temps, une petite fissure qui craque.
      if (onIce(b) && !b.sit) {
        const step = Math.abs(b.x - was.x);
        const pushing = Boolean(b.k & (KEY.left | KEY.right));
        if (step < 30) weaken(person, step * (pushing ? 0.0011 : 0.0005), t);
        if (pushing && step < 30) {
          const total = (walked.get(person.id) || 0) + step;
          const every = 120 + (hash(person.id) % 80);
          if (total > every) {
            walked.set(person.id, 0);
            crack(b.x - (b.d || 1) * 6, 0.15 + Math.random() * 0.2, t, t * 7.3 + b.x);
            if (person.isMe || Math.random() < 0.5) sfx("craque", b.x, b.y, 0.12);
          } else walked.set(person.id, total);
        }
      }
      // Atterrir sur la glace : ça craque d'autant plus qu'on tombe de haut.
      if (now.landed !== was.landed && onIce(b) && Math.abs(b.landSpeed || 0) > 420 && !fallenNow(b)) {
        const power = clamp((Math.abs(b.landSpeed) - 420) / 600, 0.2, 1);
        crack(b.x, power, t, b.landed * 17 + b.x);
        spray(b.x, b.y, 1, power * 0.6, 6, "shard");
        spray(b.x, b.y, -1, power * 0.6, 6, "shard");
        sfx("craque", b.x, b.y, 0.25 + power * 0.5);
        weaken(person, 0.08 + power * 0.22, t);
      }
      const pressed = now.down && !was.down;
      if (!pressed) continue;
      const spot = spotFor(b, t);
      if (spot) useSpot(person, spot, t);
    }
  }
  const FALL = { chute: ["Aïe.", "Je voulais m'asseoir.", "La glace était plus dure que prévu.", "Personne n'a rien vu.", "Mes fesses ont froid.", "Ça compte comme une figure ?", "Le lac 1, moi 0."] };

  function bumpWall(person, t, speed) {
    const b = person.body;
    const n = bumps.get(person.id)?.n ?? hash(person.id);
    bumps.set(person.id, { at: t, n: n + 1 });
    fx.sign = t;
    const big = speed > 330;
    sfx("thunk", WALL_X, b.y - 30, big ? 0.9 : 0.45);
    if (big) {
      sfx("bounce", WALL_X, b.y - 30, 0.5);
      // Lancé trop vite : à la renverse, et un peu de recul (le perso repart en glissant sur les fesses).
      b.crash = b.time;
      crashes.set(person.id, b.crash);
      b.vx = 90 + Math.min(160, speed * 0.2);
      for (let i = 0; i < 6; i += 1) puff(b.x, b.y - topOf(person) - 4, { kind: "star", vx: 0, vy: 0, life: CRASH_T, r: 2.4, fall: 0 });
      spray(WALL_X - 4, b.y - 40, 1, 0.8, 14, "snow");
      say(`spot-${person.id}`, b.x + 40, above(person), BONK_LINES[n % BONK_LINES.length], t, { dur: 2.4, big: n % BONK_LINES.length === 0 });
    } else {
      spray(WALL_X - 6, SIGN.top + 4, 1, 0.4, 6, "snow");
      say(`spot-${person.id}`, b.x + 40, above(person), WALL_LINES[n % WALL_LINES.length], t, { dur: 2.6 });
    }
    firminNotes.set(person.id, { kind: "mur", at: t });
  }

  // Personne derrière le panneau, quoi qu'il arrive (état reçu d'un autre écran, position gardée…) : la physique
  // l'interdit déjà à chaque pas, ceci couvre ce qui arrive entre deux pas, jusqu'à l'image affichée.
  function keepOutOfTheEnd(crowd) {
    for (const person of crowd) {
      const b = person.body;
      if (b.x < WALL_X) {
        b.x = WALL_X;
        if (b.vx < 0) b.vx = 0;
      }
      if (b.prevX !== undefined && b.prevX < WALL_X) b.prevX = WALL_X;
      if (b.x + (person.offsetX || 0) < WALL_X) person.offsetX = WALL_X - b.x;
    }
  }

  // ---------- La glisse : traces, copeaux, penché, jambes ----------

  const glideState = { speed: 0, braking: false, air: false, gear: null };
  function trails(crowd, t, dt) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.ground || b.sit) continue;
      const x = b.x;
      const y = b.y;
      if (onIce(b)) {
        const pushing = Boolean(b.k & (KEY.left | KEY.right)) && !b.braking;
        if (b.braking && Math.abs(b.vx) > 30) {
          leaveMark(person.id, x, y + 1, "derapage", t);
          weaken(person, dt * 0.16, t);
          if (Math.random() < dt * 30) spray(x + Math.sign(b.vx) * 12, y, Math.sign(b.vx), clamp(Math.abs(b.vx) / 400, 0.3, 1), 2, "shard");
        } else if (!pushing && Math.abs(b.vx) > 50) leaveMark(person.id, x, y + 1, "glisse", t);
        else if (Math.abs(b.vx) > 30) lastMark.delete(person.id);
      } else if (SNOWY.has(b.ground) && Math.abs(b.vx) > 30) leaveMark(person.id, x, y, "pas", t);
    }
    const me = crowd.find((p) => p.isMe)?.body;
    const gliding = me && onIce(me) && !me.sit;
    glideState.speed = gliding ? Math.abs(me.vx) : 0;
    glideState.braking = Boolean(gliding && me.braking);
    glideState.air = Boolean(me && !me.ground);
  }
  // Le penché : on dérape le buste en arrière, on mouline un peu à pleine vitesse, on tombe à la renverse.
  function leanOf(person, t) {
    const b = person.body;
    const since = b.time - (b.crash ?? -9);
    if (since >= 0 && since < CRASH_T && !b.gear) {
      const dir = b.d || 1;
      if (since < 0.3) return -dir * (since / 0.3) * 1.45;
      if (since < CRASH_T - 0.3) return -dir * 1.45;
      return -dir * 1.45 * ((CRASH_T - since) / 0.3);
    }
    if (!onIce(b) || b.sit) return 0;
    if (b.braking) return -Math.sign(b.vx) * 0.2 + Math.sin(t * 22) * 0.04;
    const fast = clamp((Math.abs(b.vx) - 250) / 200, 0, 1);
    return Math.sign(b.vx) * 0.06 * fast + Math.sin(t * 9 + hash(person.id)) * 0.07 * fast;
  }
  // Sur la glace, sans pousser : les jambes s'arrêtent (on glisse, on ne marche pas).
  function freezeLegs(person) {
    const b = person.body;
    const anim = person.anim;
    if (!anim) return;
    const pushing = Boolean(b.k & (KEY.left | KEY.right)) && !b.braking;
    if (onIce(b) && !b.sit && !pushing && Math.abs(b.vx) > 5 && frozenWalk.has(person)) anim.walk = frozenWalk.get(person);
    else frozenWalk.set(person, anim.walk);
  }

  // ---------- Ce qui bouge dans le décor (réactions aux ↓) ----------

  function reactions(c, t) {
    for (let i = fx.tree.length - 1; i >= 0; i -= 1) {
      const f = fx.tree[i];
      if (t - f.at > 1.5) {
        fx.tree.splice(i, 1);
        continue;
      }
      if (!f.burst && t - f.at > 0.05) {
        f.burst = true;
        for (let k = 0; k < 18; k += 1) puff(f.x, f.y, { kind: "snow", vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 100, fall: 800, life: 0.9, r: 1.2 + Math.random() * 1.6, floor: f.floor });
      }
    }
    // Les glaçons de la cascade qui tombent et éclatent sur la glace.
    for (let i = fx.icicles.length - 1; i >= 0; i -= 1) {
      const f = fx.icicles[i];
      const age = t - f.at;
      const fallT = Math.sqrt((2 * (ICE_Y - 6 - f.from)) / 1400);
      if (age > fallT + 0.05) {
        if (!f.done) {
          f.done = true;
          sfx("tintement", f.x, ICE_Y, 0.4);
          for (let k = 0; k < 12; k += 1) puff(f.x, ICE_Y - 4, { kind: "shard", vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 140, fall: 900, life: 0.7, r: 1 + Math.random() * 1.4, floor: ICE_Y + 2 });
          crack(f.x, 0.3, t, f.at * 9);
        }
        fx.icicles.splice(i, 1);
        continue;
      }
      if (age < 0) continue;
      const y = f.from + 0.5 * 1400 * age * age;
      c.save();
      c.translate(f.x, y);
      c.beginPath();
      c.moveTo(-4, -14);
      c.lineTo(4, -14);
      c.lineTo(0, 10);
      c.closePath();
      c.fillStyle = "rgba(220, 245, 255, .95)";
      c.fill();
      c.strokeStyle = "rgba(60, 110, 180, .8)";
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    }
    // La porte s'entrouvre quand on frappe ou quand Firmin passe.
    const f = firminAt(t);
    const doorAge = t - fx.door;
    let open = doorAge >= 0 && doorAge < 2.2 ? Math.sin(Math.min(1, doorAge / 0.3, (2.2 - doorAge) / 0.3) * Math.PI / 2) * 0.5 : 0;
    if (f.phase === "entre" || f.phase === "sort") open = Math.max(open, 0.9);
    if (open > 0.01) {
      c.fillStyle = `rgba(36, 16, 14, ${0.85 * open})`;
      c.fillRect(DOOR.x1 + 2, DOOR.y1 + 6, (DOOR.x2 - DOOR.x1 - 4) * open, DOOR.y2 - DOOR.y1 - 6);
      glow(c, DOOR.x1 + 6 + 14 * open, DOOR.y2 - 26, 30 * open, 0.35 * open, WARM, 1.4);
    }
    // Le ponton tremble un peu.
    const dock = t - fx.dock;
    if (dock >= 0 && dock < 0.8) {
      for (let k = 0; k < 3; k += 1) puff(650 + Math.random() * 210, 548, { kind: "snow", vx: (Math.random() - 0.5) * 30, vy: 10, fall: 500, life: 0.6, r: 1, floor: 610 });
      fx.dock = -99;
    }
  }

  // La fenêtre : le feu du poêle qui danse derrière, la silhouette de Firmin quand il est dedans.
  function cabinWindow(c, t) {
    const f = firminAt(t);
    const flame = 0.5 + 0.25 * Math.sin(t * 7.1) * Math.sin(t * 3.3) + 0.15 * Math.sin(t * 13.7);
    c.save();
    c.beginPath();
    c.rect(WINDOW.x1, WINDOW.y1, WINDOW.x2 - WINDOW.x1, WINDOW.y2 - WINDOW.y1);
    c.clip();
    c.globalCompositeOperation = "lighter";
    glow(c, WINDOW.x1 + 14, WINDOW.y2 - 4, 26, (f.phase === "dort" ? 0.07 : 0.18) * flame, WARM);
    c.globalCompositeOperation = "source-over";
    if (f.phase === "dedans") {
      const k = f.k - 171;
      const x = WINDOW.x1 + 12 + (k < 8 ? k * 3 : k < 22 ? 24 + Math.sin(k) * 2 : 24 - (k - 22) * 1.5);
      c.fillStyle = "rgba(60, 24, 16, .6)";
      c.beginPath();
      c.arc(x, 516 + Math.sin(t * 1.4) * 0.8, 7, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(x, 540, 14, 11, 0, Math.PI, 0);
      c.fill();
      c.beginPath();
      c.arc(x, 511, 6.6, Math.PI, 0);       // son bonnet
      c.fill();
      // La tasse qui fume.
      if (k > 10 && k < 30) {
        c.fillStyle = "rgba(255, 240, 220, .55)";
        c.fillRect(x + 8, 524, 5, 6);
      }
    }
    c.restore();
  }

  // La fumée de la cheminée (plus épaisse quand Firmin fait chauffer le café).
  let smokeAcc = 0;
  function chimney(dt, t) {
    const f = firminAt(t);
    smokeAcc += dt * (f.phase === "dedans" ? 3.2 : f.phase === "dort" ? 0.6 : 1.4);
    while (smokeAcc > 1) {
      smokeAcc -= 1;
      puff(CHIMNEY_TOP.x + (Math.random() - 0.5) * 6, CHIMNEY_TOP.y, { kind: "smoke", vx: -8 - Math.random() * 6, vy: -22 - Math.random() * 10, life: 4 + Math.random() * 2, r: 4, grow: 2.2 });
    }
  }

  // Firmin : assis sur le tabouret avec sa canne, ou en route vers la cabane.
  let ctxRef = null;
  let mutterBeat = -1;
  let catchSeen = -1;
  function firminStep(c, t, dt, now, cold, gap) {
    const f = firminAt(t);
    FIRMIN.x = f.x;
    FIRMIN.y = f.y;
    if (f.phase === "dedans") return null;
    if (f.phase === "dort") {
      // Il ronfle : des « z » sortent de la fenêtre.
      return { x: ZZZ.x, y: WINDOW.y2, draw: () => {
        const c = ctxRef;
        c.save();
        for (let i = 0; i < 3; i += 1) {
          const age = mod(t * 0.45 + i / 3, 1);
          c.globalAlpha = Math.sin(age * Math.PI) * 0.85;
          Ink.signText(c, "z", ZZZ.x + age * 18 + Math.sin(age * 6 + i) * 3, ZZZ.y - age * 34, { size: 12 + age * 9, color: "#fff2c4", seed: 5 + i });
        }
        c.restore();
      } };
    }
    const lean = f.sit ? Math.sin(t * 0.6) * 0.03 : f.phase === "debout" ? -0.06 : 0;
    pose(FIRMIN, { vx: f.moving ? 60 * (f.d || 1) : 0, d: f.d, dt, sit: Boolean(f.sit), lean });
    // Ses prises : le poisson jaillit du trou (seulement en direct, pas en rattrapant une absence).
    if (f.phase === "peche") {
      const n = FIRMIN_CATCH.findIndex((at) => f.k >= at && f.k < at + 3);
      const id = n >= 0 ? Math.floor(t / CYCLE) * 10 + n : -1;
      if (n >= 0 && id !== catchSeen) {
        catchSeen = id;
        if (gap < 0.5 && f.k - FIRMIN_CATCH[n] < 0.5) {
          flying.push({ kind: FIRMIN_CATCH_KIND[n], at: t, x0: HOLE.x, y0: HOLE.y, x1: STOOL.x - 6, y1: STOOL.y - 70 });
          sfx("splash", HOLE.x, HOLE.y, 0.35);
          say("firmin", STOOL.x, STOOL.y - 108, n === 1 ? "« Encore cette botte. »" : n === 0 ? "« Petite. Je la remets. »" : "« Pas Gérard. »", t + 0.8, { dur: 2.4 });
        }
      }
      // Il marmonne, une phrase par moment, la même chez tout le monde.
      const beat = Math.floor(t / 17);
      if (beat !== mutterBeat) {
        mutterBeat = beat;
        if (gap < 0.5 && frac(beat * 1.37) < 0.4) say("firmin", STOOL.x, STOOL.y - 108, MUTTER[beat % MUTTER.length], t, { dur: 2.4 });
      }
    }
    const x = f.x;
    const y = f.y;
    return { x, y, draw: () => {
      if (f.phase === "peche") drawFirminRod(ctxRef, t);
      drawPerson(ctxRef, FIRMIN, x, y, now);
      breathe(FIRMIN.person.id, x + (f.d || -1) * 2, y - (f.sit ? 44 : 52), f.d || -1, t, cold);
    } };
  }
  function drawFirminRod(c, t) {
    const handX = STOOL.x - 12;
    const handY = STOOL.y - 22;
    const tipX = HOLE.x + 14;
    const tipY = HOLE.y - 50 + Math.sin(t * 1.7) * 1.5;
    c.save();
    c.lineCap = "round";
    c.strokeStyle = INK;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(handX, handY);
    c.quadraticCurveTo((handX + tipX) / 2, tipY - 6, tipX, tipY);
    c.stroke();
    c.strokeStyle = "#a06a3a";
    c.lineWidth = 1.2;
    c.stroke();
    c.strokeStyle = "rgba(240, 248, 255, .85)";
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(tipX, tipY);
    c.lineTo(HOLE.x + 8, HOLE.y - 1);
    c.stroke();
    c.restore();
  }

  // ---------- Le décor ----------

  function paintSky() {}
  function paintBack(ctx) {
    const image = img().decor;
    if (!image) {
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(0, 400, W, H - 400);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
  }

  // Gérard sous la glace fine : Firmin le voit (s'il pêche), et celui sous les pieds de qui il passe aussi.
  let gerardSeen = -1;
  let gerardMine = -1;
  const GERARD_FIRMIN = ["« … Gérard ? GÉRARD ! »", "« Il est là. Il me nargue. »", "« Bonjour, Gérard. »", "« Pas aujourd'hui, mon vieux. Pas aujourd'hui. »"];
  function gerardStep(t, gap, crowd) {
    const g = gerardAt(t);
    if (!g) return;
    if (g.linger && g.n !== gerardSeen) {
      gerardSeen = g.n;
      if (gap < 0.5 && g.k - 8 < 0.5) {
        if (firminAt(t).phase === "peche") say("firmin", STOOL.x, STOOL.y - 108, GERARD_FIRMIN[g.n % GERARD_FIRMIN.length], t + 0.4, { dur: 2.6 });
        sfx("gurgle", g.x, ICE_Y, 0.3);
      }
    }
    if (g.linger && Math.random() < 0.06) puff(g.x + g.d * 14, ICE_Y - 6 + Math.random() * 4, { kind: "fizz", vx: (Math.random() - 0.5) * 4, vy: -5, life: 1, r: 0.8 + Math.random(), fall: 0 });
    const me = crowd.find((p) => p.isMe);
    if (me && g.n !== gerardMine && gap < 0.5 && onIce(me.body) && Math.abs(me.body.x - g.x) < 24) {
      gerardMine = g.n;
      say(`spot-${me.id}`, me.body.x, above(me), "… Gérard ?", t, { dur: 1.8 });
    }
  }

  let lastT = null;
  let lastCrowd = [];
  function animate(ctx, t, crowd) {
    const gap = lastT === null ? 0 : Math.abs(t - lastT);
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    lastCrowd = crowd;
    ctxRef = ctx;
    const now = performance.now();
    const cold = A.night();
    // Revenu d'une longue absence : les particules d'avant ne repartent pas en rafale.
    if (gap > 2) parts.length = 0;
    const image = img().decor;
    if (image && !iceMask) iceMask = buildIceMask(image);

    keepOutOfTheEnd(crowd);
    holeStep(crowd, t, dt);
    uses(t, crowd, dt);
    fishingStep(crowd, t, gap);
    stepParts(dt);
    chimney(dt, t);
    trails(crowd, t, dt);
    waterfall(ctx, t);
    drawMarks(ctx, t, true);
    // Firmin prend sa pose avant d'être reflété et d'avoir une ombre.
    const firmin = firminStep(ctx, t, dt, now, cold, gap);
    gerardStep(t, gap, crowd);
    for (const person of crowd) {
      person.windLean = leanOf(person, t);
      // Sorti de l'eau : on grelotte.
      const w = wetness(person, t);
      if (w > 0.01 && !person.body.swim) person.windLean += Math.sin(t * 41 + hash(person.id)) * 0.045 * w;
      freezeLegs(person);
    }

    // La glace : ce qu'on voit dessous, puis ce qui s'y pose, puis ce qui y brille.
    const under = underIce(ctx, t);
    const over = iceLayer(ctx, "over");
    over.setTransform(1, 0, 0, 1, 0, 0);
    over.drawImage(under.canvas, 0, 0);
    over.setTransform(over.ratio, 0, 0, over.ratio, 0, -BAND.y * over.ratio);
    iceBubbles(over, t);
    drawHole(over, t);
    drawMarks(over, t, false);
    drawCracks(over, t);
    reflections(over, crowd, now, t);
    flushIce(ctx, over);
    const add = iceLayer(ctx, "add");
    iceShine(add, t);
    waterfallMirror(add, t);
    flushIce(ctx, add, "lighter");

    shadows(ctx, crowd, now, t);
    cabinWindow(ctx, t);
    drawParts(ctx, ["smoke"]);
    snowfall(ctx, t, false);
    reactions(ctx, t);
    if (firmin) firmin.draw();
    drawLines(ctx, crowd, t);
    for (const person of crowd) {
      const b = person.body;
      breathe(person.id, feetX(person) + (b.d || 1) * 2, feetY(person) - topOf(person) * 0.52, b.d || 1, t, cold + wetness(person, t) * 0.5);
    }
    drawParts(ctx, ["snow", "shard", "fizz"]);
    keepHoleBack(ctx);
    // La glace accroche la lumière au passage des patineurs, avec des éclats brefs sous leurs lames.
    if (Maps.desktop) {
      ctx.save();
      for (const person of crowd) {
        const b = person.body;
        if (!onIce(b) || Math.abs(b.vx || 0) < 70) continue;
        const speed = clamp(Math.abs(b.vx) / 420, 0, 1);
        const pulse = (Math.sin(t * 9 + hash(person.id)) + 1) * .5;
        if (pulse < .42) continue;
        const x = feetX(person), y = feetY(person) - 3;
        ctx.globalAlpha = speed * (.35 + pulse * .55);
        ctx.strokeStyle = "#d8fbff"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y - 2); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + 5, y - 3, 1.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (Maps.desktop) {
      // Une tape sous la cascade fait scintiller les glaçons à son aplomb, comme un carillon de glace.
      const cascadeAge = t - (fx.cascadeTap?.at ?? -99);
      if (cascadeAge >= 0 && cascadeAge < 1.5) {
        const k = cascadeAge / 1.5, x = fx.cascadeTap.x;
        ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * k) * .8; ctx.strokeStyle = "#d8fbff"; ctx.lineWidth = 1.3;
        for (let i = 0; i < 4; i += 1) {
          const phase = fx.cascadeTap.seed % 17 + i * 2.4;
          const y = 344 + i * 13 + Math.sin(t * 5 + phase) * 2;
          ctx.beginPath(); ctx.moveTo(x - 5 + i * 3, y); ctx.lineTo(x - 2 + i * 3, y + 7); ctx.stroke();
        }
        ctx.restore();
      }
      // L'appel renvoie trois anneaux qui s'éloignent du joueur vers la paroi.
      const echoAge = t - (fx.echo?.at ?? -99);
      if (echoAge >= 0 && echoAge < 2.4) {
        ctx.save(); ctx.strokeStyle = "rgba(193, 231, 255, .72)"; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i += 1) {
          const k = (echoAge - i * .32) / 1.9;
          if (k < 0 || k > 1) continue;
          ctx.globalAlpha = (1 - k) * .75; ctx.beginPath();
          ctx.ellipse(fx.echo.x, fx.echo.y, 10 + k * 68, 5 + k * 22, -.08, Math.PI, TAU); ctx.stroke();
        }
        ctx.restore();
      }
      // Deux lignes tendues au trou attirent le même poisson sous la glace, puis il disparaît.
      const anglers = crowd.filter((p) => fishing.has(p.id));
      if (anglers.length >= 2) {
        const blink = Math.max(0, Math.sin(t * 2.1));
        const x = HOLE.x + Math.sin(t * .7) * 9, y = HOLE.y - 12 + Math.cos(t * 1.1) * 2;
        ctx.save(); ctx.globalAlpha = .65 * blink; ctx.fillStyle = "#a9edf3";
        ctx.beginPath(); ctx.ellipse(x, y, 7, 3.2, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x - 10, y - 3); ctx.lineTo(x - 10, y + 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#182238"; ctx.beginPath(); ctx.arc(x + 3, y - 1, 1, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
  }

  function animateFront(ctx, t) {
    holeFront(ctx, t, lastCrowd);
    drawFlying(ctx, t);
    drawParts(ctx, ["breath", "star", "drop"]);
    snowfall(ctx, t, true);
  }

  // ---------- Le soir et la nuit ----------

  // Le soir (le voile du jeu) : les lanternes s'allument, leurs flaques chaudes sur la neige, leur traînée sur la glace.
  // Au cœur de la nuit, quand le monde dort (WorldSky.deepNight) : le lac prend la main sur sa nuit (ownNight), une
  // carte de lumière bleu de lune posée en « multiply » sur le décor et Firmin, comme au Télésiège ; les seules lumières
  // sont les vraies (les lanternes, la fenêtre où couve le poêle), et l'aurore verdit la neige. Ceux qui passent sont
  // éclairés de même (lightPerson).
  const deepNow = () => window.WorldSky?.deepNight?.() ?? 0;
  const firminSleeps = (t) => firminAt(t).phase === "dort";
  const LIGHTS = [
    { x: LANTERN_DOOR.x, y: LANTERN_DOOR.y, r: 46, rgb: WARM, key: "lamp", reach: 170 },
    { x: LANTERN_POST.x, y: LANTERN_POST.y, r: 64, rgb: LAMP, key: "post", reach: 230 },
    { x: 975, y: 515, r: 50, rgb: WARM, key: "window", reach: 120 },
  ];
  // L'aurore : trois voiles qui ondulent, derrière les montagnes (peintes « par-dessous » le décor, avant le ciel).
  const RIBBONS = [
    { y: 120, h: 170, hue: [80, 255, 170], speed: 0.13, amp: 46, f: 0.006, alpha: 0.5 },
    { y: 70, h: 140, hue: [120, 220, 255], speed: 0.09, amp: 38, f: 0.0085, alpha: 0.35 },
    { y: 165, h: 120, hue: [190, 120, 255], speed: 0.17, amp: 30, f: 0.011, alpha: 0.3 },
  ];
  // Peinte en petit (1 px de calque = 4 px de carte, colonnes jointives) puis agrandie en lissant : pas de couture.
  const AURORA_K = 4;
  const AURORA_H = 360;
  let auroraCanvas = null;
  const strips = new Map();
  function strip([cr, cg, cb]) {
    const key = `${cr},${cg},${cb}`;
    if (strips.has(key)) return strips.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 64;
    const c = canvas.getContext("2d");
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    g.addColorStop(0.25, `rgba(${cr}, ${cg}, ${cb}, 1)`);
    g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 64);
    strips.set(key, canvas);
    return canvas;
  }
  function renderAurora(t, on) {
    if (!auroraCanvas) {
      auroraCanvas = document.createElement("canvas");
      auroraCanvas.width = W / AURORA_K;
      auroraCanvas.height = AURORA_H / AURORA_K;
    }
    const c = auroraCanvas.getContext("2d");
    c.clearRect(0, 0, auroraCanvas.width, auroraCanvas.height);
    for (const r of RIBBONS) {
      const sprite = strip(r.hue);
      for (let i = 0; i < auroraCanvas.width; i += 1) {
        const x = i * AURORA_K;
        const wave = Math.sin(x * r.f + t * r.speed) * r.amp + Math.sin(x * r.f * 2.3 - t * r.speed * 1.7) * r.amp * 0.4;
        const pulse = 0.55 + 0.45 * Math.sin(x * 0.02 + t * 0.6 + r.y) * Math.sin(x * 0.007 - t * 0.25);
        const a = on * r.alpha * Math.max(0, pulse);
        if (a < 0.01) continue;
        c.globalAlpha = a;
        c.drawImage(sprite, i, (r.y + wave) / AURORA_K, 1, r.h / AURORA_K);
      }
    }
    c.globalAlpha = 1;
  }
  function drawAurora(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(auroraCanvas, 0, 0, W, AURORA_H);
    ctx.restore();
  }
  // La lumière de l'aurore sur la neige et les sommets : l'aurore étirée et très floue, posée en lumière sur le décor
  // seulement (le ciel est encore vide à ce moment-là). Floutée en tout petit (1 px = 8 px de carte), puis agrandie en
  // lissant : le flou ne coûte presque rien.
  const WASH_K = 8;
  let wash = null;
  let washSmall = null;
  function auroraWash(ctx, k) {
    if (k < 0.02 || !auroraCanvas) return;
    const { width, height } = ctx.canvas;
    if (!washSmall) {
      washSmall = document.createElement("canvas").getContext("2d");
      washSmall.canvas.width = W / WASH_K;
      washSmall.canvas.height = H / WASH_K;
    }
    washSmall.clearRect(0, 0, W / WASH_K, H / WASH_K);
    washSmall.filter = "blur(2px)";
    washSmall.drawImage(auroraCanvas, 0, 150 / WASH_K, W / WASH_K, 500 / WASH_K);
    washSmall.filter = "none";
    wash ||= document.createElement("canvas").getContext("2d");
    if (wash.canvas.width !== width || wash.canvas.height !== height) {
      wash.canvas.width = width;
      wash.canvas.height = height;
    }
    const m = ctx.getTransform();
    wash.setTransform(1, 0, 0, 1, 0, 0);
    wash.globalCompositeOperation = "copy";
    wash.setTransform(m);
    wash.imageSmoothingEnabled = true;
    wash.imageSmoothingQuality = "high";
    wash.drawImage(washSmall.canvas, 0, 0, W, H);
    wash.setTransform(1, 0, 0, 1, 0, 0);
    wash.globalCompositeOperation = "destination-in";
    wash.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.2 * k;
    ctx.drawImage(wash.canvas, 0, 0);
    ctx.restore();
  }

  // La carte de lumière du cœur de la nuit. Un bleu de lune partout, plus clair sur les sommets et sur la glace (qui
  // renvoie le ciel), plus sombre dans la forêt et sur la neige de devant ; la cascade garde un peu de lune ; autour des
  // lanternes et de la fenêtre, le bleu laisse place au chaud (au lieu de s'y ajouter, qui virerait au blanc).
  const WARM_N = "255, 198, 140";
  function glowOn(c, rgb, x, y, rx, ry, alpha) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.42})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 1, 0, TAU);
    c.fill();
    c.restore();
  }
  let nightMap = null;
  let nightFor = null;
  function buildNightMap(sleeping) {
    const canvas = document.createElement("canvas");
    canvas.width = W / 2;
    canvas.height = H / 2;
    const c = canvas.getContext("2d");
    c.scale(0.5, 0.5);
    const air = c.createLinearGradient(0, 0, 0, H);
    air.addColorStop(0, "rgb(132, 146, 210)");
    air.addColorStop(0.42, "rgb(100, 114, 186)");
    air.addColorStop(0.66, "rgb(76, 90, 164)");
    air.addColorStop(0.79, "rgb(108, 128, 200)");
    air.addColorStop(0.88, "rgb(86, 100, 172)");
    air.addColorStop(1, "rgb(56, 66, 134)");
    c.fillStyle = air;
    c.fillRect(0, 0, W, H);
    glowOn(c, "196, 226, 255", 150, 380, 150, 270, 0.42);
    glowOn(c, WARM_N, LANTERN_DOOR.x, LANTERN_DOOR.y, 82, 82, 0.9);
    glowOn(c, WARM_N, 878, 552, 126, 36, 0.78);
    glowOn(c, WARM_N, LANTERN_POST.x, LANTERN_POST.y, 96, 96, 0.92);
    glowOn(c, WARM_N, 1172, 560, 178, 42, 0.82);
    glowOn(c, WARM_N, 975, 515, 46, 40, sleeping ? 0.42 : 0.86);
    glowOn(c, WARM_N, 975, 568, 84, 16, sleeping ? 0.28 : 0.6);
    // Le premier plan tombe dans l'ombre, pour que le regard aille au lac.
    c.globalCompositeOperation = "multiply";
    const corner = c.createRadialGradient(560, 430, 420, 560, 430, 980);
    corner.addColorStop(0, "rgb(255, 255, 255)");
    corner.addColorStop(1, "rgb(150, 150, 186)");
    c.fillStyle = corner;
    c.fillRect(0, 0, W, H);
    return canvas;
  }
  function nightMapFor(t) {
    const sleeping = firminSleeps(t);
    if (!nightMap || nightFor !== sleeping) {
      nightMap = buildNightMap(sleeping);
      nightFor = sleeping;
    }
    return nightMap;
  }
  // Posée sur ce qui est déjà dessiné (le ciel est vide à ce moment-là, il est peint derrière à la fin).
  let nightLayer = null;
  function applyNight(ctx, t, dark) {
    if (dark <= 0.01) return;
    const map = nightMapFor(t);
    const { width, height } = ctx.canvas;
    nightLayer ||= document.createElement("canvas");
    if (nightLayer.width !== width || nightLayer.height !== height) {
      nightLayer.width = width;
      nightLayer.height = height;
    }
    const n = nightLayer.getContext("2d");
    n.globalCompositeOperation = "copy";
    n.drawImage(map, 0, 0, width, height);
    n.globalCompositeOperation = "destination-in";
    n.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = dark;
    ctx.drawImage(nightLayer, 0, 0);
    ctx.restore();
  }

  // Les lanternes et la fenêtre : la flamme, son halo, la grande lueur dans l'air froid, les flaques sur la neige.
  function lamps(ctx, t, on) {
    if (on <= 0.01) return;
    const sleeping = firminSleeps(t);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    LIGHTS.forEach((l, i) => {
      let buzz = 1;
      if (l.key === "post" && t - fx.post < 0.8) buzz = Math.sin(t * 60) > 0 ? 0.3 : 1;
      if (l.key === "lamp" && t - fx.lamp < 1.5) buzz = 0.7 + 0.3 * Math.sin(t * 25);
      if (l.key === "window" && sleeping) buzz = 0.4 + 0.1 * Math.sin(t * 0.7);
      const flicker = 0.9 + 0.1 * Math.sin(t * (6 + i) + i * 3) * Math.sin(t * 2.3 + i);
      const k = on * flicker * buzz;
      if (l.key !== "window") glow(ctx, l.x, l.y, l.r * 0.26, 0.85 * k, "255, 244, 214");
      glow(ctx, l.x, l.y, l.r, 0.55 * k, l.rgb);
      glow(ctx, l.x, l.y, l.r * 2.6, 0.14 * k, l.rgb);
    });
    // Les flaques de lumière : sur la terrasse et les bûches, au bout du ponton, devant la fenêtre.
    glow(ctx, LANTERN_POST.x - 14, 566, 130, 0.26 * on, LAMP, 0.15);
    glow(ctx, 880, 553, 104, 0.24 * on, WARM, 0.17);
    glow(ctx, 975, 568, 72, (sleeping ? 0.1 : 0.24) * on, WARM, 0.2);
    ctx.restore();
  }

  // Une traînée de lumière sur la glace, sous une lampe, la lune ou le soleil : douce, plus forte près de la rive du
  // fond, pailletée d'éclats qui s'allument et s'éteignent (rien de rayé).
  function streak(c, x, rgb, a, w, t, n) {
    if (a < 0.01) return;
    glow(c, x, 586, w, a, rgb, 50 / w);
    glow(c, x, 572, w * 0.42, a * 0.8, rgb, 26 / (w * 0.42));
    c.fillStyle = `rgb(${rgb})`;
    for (let i = 0; i < n; i += 1) {
      const u = t * 1.6 + i * 0.37;
      const cell = Math.floor(u);
      const rand = Ink.seeded(cell * 131 + i * 7 + Math.round(x));
      const px = x + (rand() - 0.5) * w * 1.3;
      const py = 556 + rand() * 72;
      const tw = Math.sin((u - cell) * Math.PI);
      c.fillStyle = "#ffffff";
      star(c, px, py, 1.2 + 2.4 * tw, a * tw * 1.6);
    }
    c.globalAlpha = 1;
  }
  // La lumière qui tombe sur la glace : la traînée du soleil (dorée au couchant) ou de la lune, celles des lanternes et
  // de la fenêtre, le rose du soir, et l'aurore qui s'y mire.
  function iceLight(ctx, t, sky, on, night) {
    const c = iceLayer(ctx, "light");
    c.globalCompositeOperation = "lighter";
    if (sky.warm > 0.02) {
      const sx = clamp(sky.sun.x, 0, W);
      const g = c.createRadialGradient(sx, 560, 20, sx, 560, 700);
      g.addColorStop(0, `rgba(255, 160, 120, ${0.3 * sky.warm})`);
      g.addColorStop(1, "rgba(255, 140, 160, 0)");
      c.fillStyle = g;
      c.fillRect(0, BAND.y, W, BAND.h);
    }
    if (sky.light > 0.1 && sky.sun.x > 30 && sky.sun.x < 1030) {
      const gold = sky.warm;
      streak(c, sky.sun.x, gold > 0.2 ? "255, 196, 140" : "255, 250, 236", (0.16 + 0.3 * gold) * smooth(0.1, 0.5, sky.light), 44, t, 9);
    }
    if (sky.moon && night > 0.02 && sky.moon.x > 30 && sky.moon.x < 1030) streak(c, sky.moon.x, "214, 226, 255", 0.34 * night, 30, t, 7);
    if (on > 0.02) {
      streak(c, LANTERN_DOOR.x, WARM, 0.5 * on, 22, t, 6);
      streak(c, 978, WARM, (firminSleeps(t) ? 0.16 : 0.38) * on, 18, t, 4);
    }
    if (night > 0.02 && auroraCanvas) {
      const k = 0.24;
      c.save();
      c.globalAlpha = 0.55 * night;
      c.filter = "blur(3px)";
      c.translate(0, 551 + AURORA_H * k);
      c.scale(1, -k);
      c.drawImage(auroraCanvas, 0, 0, W, AURORA_H);
      c.restore();
    }
    flushIce(ctx, c, "lighter");
  }

  function animateLight(ctx, t, sky) {
    const dark = 1 - sky.light;
    const on = smooth(0.15, 0.6, dark);
    const night = smooth(0.45, 0.85, dark);
    const deep = deepNow();
    applyNight(ctx, t, deep);
    if (night > 0.01) {
      renderAurora(t, night);
      auroraWash(ctx, night * (0.35 + 0.65 * deep));
    }
    lamps(ctx, t, on);
    iceLight(ctx, t, sky, on, night);
    if (night > 0.01) drawAurora(ctx);
    overlay(ctx, t);
  }

  // Ceux qui passent sont éclairés comme le décor : au cœur de la nuit, la même carte de lumière (le bleu de lune, le
  // chaud près des lanternes) ; le soir, la lueur de la lanterne d'à côté, plus forte du côté de la lanterne ; et celui
  // qui sort de l'eau bleuit un moment.
  function lampNear(x, y) {
    let best = null;
    for (const l of LIGHTS) {
      const k = 1 - smooth(l.reach * 0.3, l.reach, Math.hypot(x - l.x, (y - 30 - l.y) * 1.2));
      if (k > 0 && (!best || k > best.k)) best = { k: l.key === "window" ? k * 0.6 : k, x: l.x, rgb: l.rgb };
    }
    return best;
  }
  function lightPerson(ctx, person, x, y, redraw) {
    const t = lastT ?? 0;
    const wetK = wetness(person, t);
    const deep = deepNow();
    const sky = window.WorldSky?.state?.();
    const on = sky ? smooth(0.15, 0.6, 1 - sky.light) : 0;
    const lamp = on > 0.02 ? lampNear(x, y) : null;
    const warm = lamp ? lamp.k * on * (1 - deep * 0.6) : 0;
    if (wetK < 0.02 && deep < 0.01 && warm < 0.02) return;
    const r = ratioOf(ctx);
    const sp = sprite("lit", person, x, y, performance.now(), r, redraw);
    const work = pad("litWork", sp.w, sp.h);
    const pass = (paint, mode, alpha) => {
      work.setTransform(1, 0, 0, 1, 0, 0);
      work.globalCompositeOperation = "copy";
      work.drawImage(sp.c.canvas, 0, 0, sp.w, sp.h, 0, 0, sp.w, sp.h);
      paint(work);
      work.globalCompositeOperation = "destination-in";
      work.drawImage(sp.c.canvas, 0, 0, sp.w, sp.h, 0, 0, sp.w, sp.h);
      work.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.globalCompositeOperation = mode;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(work.canvas, 0, 0, sp.w, sp.h, sp.box.x, sp.box.y, sp.box.w, sp.box.h);
      ctx.restore();
    };
    if (deep > 0.01) {
      const map = nightMapFor(t);
      pass((w) => {
        w.globalCompositeOperation = "multiply";
        w.drawImage(map, sp.box.x / 2, sp.box.y / 2, sp.box.w / 2, sp.box.h / 2, 0, 0, sp.w, sp.h);
      }, "source-atop", deep);
    }
    if (warm > 0.02) {
      pass((w) => {
        w.globalCompositeOperation = "source-in";
        const side = (lamp.x - sp.box.x) / sp.box.w;
        const g = w.createLinearGradient(0, 0, sp.w, 0);
        g.addColorStop(0, `rgba(${lamp.rgb}, ${side < 0.5 ? 1 : 0.3})`);
        g.addColorStop(1, `rgba(${lamp.rgb}, ${side < 0.5 ? 0.3 : 1})`);
        w.fillStyle = g;
        w.fillRect(0, 0, sp.w, sp.h);
      }, "lighter", warm * 0.42);
    }
    if (wetK > 0.02) {
      pass((w) => {
        w.globalCompositeOperation = "multiply";
        w.fillStyle = "rgb(140, 190, 255)";
        w.fillRect(0, 0, sp.w, sp.h);
      }, "source-atop", wetK * 0.75);
    }
  }

  // Les bulles et la flèche jaune, au-dessus du voile de la nuit.
  function overlay(ctx, t) {
    bubbles.draw(ctx, t);
    const me = lastCrowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b) return;
    const y = feetY(me) - topOf(me) - 26 + Math.sin(t * 6) * 4;
    if (spotFor(b, t)) A.chip(ctx, b.x, y, 1);
  }

  function leave() {
    if (hole.open) closeHole(lastT ?? 0, []);
    hole.scar = null;
    hole.back = null;
    thin.d = 0;
    wet.clear();
    parts.length = 0;
    marks.length = 0;
    cracks.length = 0;
    flying.length = 0;
    fx.tree.length = 0;
    fx.icicles.length = 0;
    fishing.clear();
    breathAt.clear();
    lastMark.clear();
    for (const person of lastCrowd) person.windLean = 0;
    lastT = null;
  }

  Maps.define({
    id: "lac",
    sceneFishing: id => fishing.has(id),
    sceneFirmin: firminAt,
    name: "Le Lac gelé",
    art: { decor: "/assets/monde/lac/lac.webp?v=1" },
    // Le bout du monde à gauche : le panneau. Rien ne passe (physics.js impose walls à chaque pas, à toute hauteur).
    walls: [WALL_X, W - 14],
    spawn: { x: 1236, y: 564, d: -1 },
    surfaces,
    // L'eau du trou dans la glace fine, quand il est ouvert (vide sinon).
    waters: WATERS,
    // La neige crisse sous les pas (app.js) ; sur la glace, ce sont les fissures qui craquent.
    steps: (b) => (SNOWY.has(b.ground) ? "snow" : null),
    sky: { colors: ["#4c64b0", "#8aa2dc", "#d6c4ec", "#eedcf2"], bottom: 470 },
    exits: [
      // Les Pistes, par le bord droit (la route du bas).
      { side: "right", to: RIGHT_TO, get spawn() { return Maps[RIGHT_TO]?.fromLac; } },
    ],
    // Où arrive celui qui vient des Pistes : sur la terrasse de la cabane, à droite.
    fromPiste: { x: 1236, y: 564, d: -1 },
    // Ma glisse sur la glace (sound.js : le chuintement, le crissement du dérapage).
    glide: () => glideState,
    // Au cœur de la nuit, le lac peint sa nuit lui-même (la carte de lumière) : le jeu garde la teinte du soir.
    ownNight: deepNow,
    lightPerson,
    // Le trou dans la glace fine, partagé : ouvert par l'un, le même pour tous, retrouvé en arrivant.
    shared: (props, t) => sharedHole(props, t),
    onShare: (o, s, at, person, t) => {
      if (o === "trou") holeShared(s, at, person, t);
    },
    paintSky,
    paintBack,
    animate,
    animateFront,
    animateLight,
    leave,
  });
})();
