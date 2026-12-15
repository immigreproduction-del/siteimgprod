/* La Salle du trône — l'étage noble du château rose de Kafville, chez le roi Kafkalino Ier, roi des bobots. On
   y monte des Oubliettes par la porte en arche de leur corniche : on arrive au pied de l'escalier en colimaçon
   (bord gauche), et ↓ devant l'arche y redescend.
   Le décor est une illustration (assets/monde/trone/salle.webp) dont les vitres des deux fenêtres sont
   découpées : le vrai ciel de jour et de nuit passe derrière. Tout ce qui bouge est posé par-dessus :
   - le trône : ↓ pour s'y asseoir. Une couronne flotte au-dessus du pseudo (« Sa Majesté »), fanfare et pluie
     de Kafpoints d'or. Un seul roi à la fois : qui s'assoit sur un trône pris est refoulé. Assis, le roi fait ↓
     et la trappe devant l'estrade s'ouvre : qui est dessus tombe aux Oubliettes ;
   - la trappe : ↓ dessus, on toque, et le prisonnier des Oubliettes répond d'en bas ;
   - le lustre (dessiné ici, en couronne d'or) : il se balance, on s'y assoit, ses bougies s'allument le soir ;
   - le portrait du roi (son emote, en peinture à l'huile) : il parle tout seul, boude l'usurpateur, rit des
     disgraciés, envoie un bisou à qui monte sur son cadre. Les ancêtres de la galerie réagissent aussi ;
   - les armures : elles tournent la tête vers qui passe ; ↓ devant fait claquer la visière ;
   - le banquet : ↓ devant, une cuisse de poulet en main ; s'attabler (↓ sur la table) fait goûter ce qui est
     devant soi ; les plats sautent quand on atterrit dessus ; les bougies s'allument le soir ;
   - le gramophone : assis dans son pavillon, il joue un air royal et les disques d'or tournent ;
   - les tapisseries ondulent quand on court devant, et l'on y grimpe (↑). Les Kafpoints d'or du sol sautent
     quand on passe, l'or brille, le micro siffle, la lanterne crépite.
   Tout se voit chez tout le monde : les touches partent avec les gestes, les tirages viennent de qui a appuyé
   et de l'heure commune.
   Chemins : sol → table → dossiers → lanterne / rebords des fenêtres → lustre ; sol → marches → accoudoirs →
   boules du dossier → couronne du trône ; estrade → tapisseries (↑) → cadre du portrait ; sol → socles →
   casques → galerie (ou l'escalier de droite) → rambarde → pavillon du gramophone, cadres des disques et des
   ancêtres. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const { sparkle } = window.Props;
  const { W, H, SIGN } = Maps;
  const { INK, seeded, lerp } = Ink;
  const KEY = window.WorldPhysics.KEY;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const ease = (v) => {
    const k = clamp(v, 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  // Ce qui est posé sur l'image se dessine directement en coordonnées de l'image (onImage).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const salle = () => Maps.trone?.img?.salle || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }
  // Recopie un morceau de l'illustration (en coordonnées de l'image), à sa place ou ailleurs.
  function cover(c, image, x1, y1, x2, y2, dx = x1, dy = y1, dw = x2 - x1, dh = y2 - y1) {
    const s = pixels(image);
    c.drawImage(image, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, dx, dy, dw, dh);
  }
  // 0 en plein jour, 1 au cœur de la nuit : l'heure réelle, comme dehors.
  const night = () => clamp(1 - (window.WorldSky?.state().light ?? 1), 0, 1);
  const season = () => window.WorldFete?.season?.() || "normal";
  const sfx = (name, x, y, vol = 1, k) => window.WorldSound?.play(name, { x: P(x), y: P(y), vol, k });

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const FLOOR = 742;
  // La trappe ronde devant l'estrade (l'anneau de fer, le bois dedans) ; le sol s'y coupe quand elle s'ouvre.
  const TRAP = { x: 926, y: 752, rx: 96, ry: 20, inRx: 76, inRy: 12.5, x1: 852, x2: 1000 };
  const TRAP_FLOOR = { x1: P(TRAP.x1), x2: P(TRAP.x2), y1: P(FLOOR), y2: P(FLOOR), solid: true };
  const FLOORS = [
    { x1: -40, x2: P(TRAP.x1), y1: P(FLOOR), y2: P(FLOOR), solid: true },
    TRAP_FLOOR,
    { x1: P(TRAP.x2), x2: W + 40, y1: P(FLOOR), y2: P(FLOOR), solid: true },
  ];
  // L'arche de l'escalier qui redescend aux Oubliettes, et la lanterne à côté.
  const ARCH = { x: 50, w: 84 };
  const LANTERN = { x: 150, y: 512, top: span(137, 164, 479) };

  // Le banquet : la table (on s'y attable avec ↓), ses deux chaises (assise, haut du dossier), ses plats.
  const TABLE_TOP = span(218, 672, 637, { seat: true });
  const CHAIRS = [
    { x: 197, seat: span(181, 214, 652, { seat: true }), top: span(188, 240, 553) },
    { x: 700, seat: span(676, 724, 652, { seat: true }), top: span(670, 722, 553) },
  ];
  const DISHES = {
    poulet: { box: [340, 574, 452, 642], at: -99 },
    raisin: { box: [449, 594, 508, 642], at: -99 },
    pain: { box: [493, 598, 560, 642], at: -99 },
    verreG: { box: [268, 600, 301, 642], at: -99 },
    verreD: { box: [603, 600, 639, 642], at: -99 },
    chandG: { box: [292, 514, 366, 642], at: -99 },
    chandD: { box: [549, 514, 623, 642], at: -99 },
  };
  // Les six bougies du banquet : la pointe de leur mèche, et leur chandelier (pour sauter avec lui).
  const TABLE_CANDLES = [[308.7, 541, "chandG"], [328, 530, "chandG"], [347.5, 541, "chandG"], [565.7, 541, "chandD"], [585, 530, "chandD"], [604.5, 541, "chandD"]];
  const SILLS = [span(224, 392, 459, { seat: true }), span(554, 716, 459, { seat: true })];
  const WINDOWS = [[266, 250, 351, 454], [594, 250, 680, 454]];

  // L'estrade (trois marches), le trône (assise, accoudoirs, boules du dossier, couronne), le micro.
  const DAIS = [span(712, 1138, 690), span(734, 1113, 653), span(756, 1096, 618)];
  const THRONE = {
    x: 925,
    seat: span(866, 984, 549, { seat: true }),
    arms: [span(820, 866, 515), span(982, 1026, 515)],
    orbs: [span(849, 868, 375, { seat: true }), span(980, 999, 375, { seat: true })],
    crown: span(897, 953, 353),
    jewel: [923, 366],
  };
  const MIC = { x: 1041, y: 468, top: span(1029, 1055, 444) };

  // Les portraits : celui du roi au-dessus du trône, les deux ancêtres de la galerie (l'intérieur de leur
  // cadre, le dessus du cadre où l'on peut monter).
  const PORTRAITS = [
    { key: "roi", x1: 849, y1: 158, x2: 1005, y2: 311, top: span(832, 1024, 141), face: "bonroi", head: 112, bg: ["#7d1730", "#2c0716"], mantle: "#b3132b", name: "ROI DES BOBOTS" },
    { key: "dore", x1: 1250, y1: 160, x2: 1339, y2: 299, top: span(1239, 1349, 151), face: "dore", photo: "ancetre1", neck: 0.5, head: 70, bg: ["#3d2a6e", "#140b2c"], mantle: "#5a2bb0", name: "LE MASQUÉ" },
    { key: "beau", x1: 1474, y1: 160, x2: 1565, y2: 299, top: span(1466, 1575, 151), face: "beau", photo: "ancetre2", neck: 0.66, head: 70, bg: ["#1d4a5e", "#0a1824"], mantle: "#1f6e4a", name: "LE BEAU" },
  ];

  // Les trois armures, dans leurs niches sous la galerie : le centre du casque, l'endroit où ↓ sert devant,
  // le socle, le dessus du casque, et la zone du casque et du panache (découpée pour tourner la tête).
  // axis : la verticale autour de laquelle la tête tourne (le milieu du torse, pour qu'elle reste au-dessus).
  const HELMET = [[1199, 478], [1212, 473], [1221, 477], [1231, 485], [1238, 496], [1241, 508], [1250, 512], [1248, 525], [1234, 530], [1228, 530], [1228, 541], [1224, 552], [1210, 558], [1201, 562], [1180, 565], [1173, 560], [1165, 547], [1162, 532], [1170, 517], [1181, 508], [1193, 503], [1191, 492], [1193, 483]];
  const HEAD = 1195;
  const NECK = { x: 1192, y: 556, rx: 17, ry: 9, top: 548 };
  const ARMORS = [0, 1, 2].map((i) => {
    const dx = i * 146.5;
    return {
      i, dx, x: 1192 + dx, use: 1201 + dx, axis: 1200 + dx, head: HEAD + dx,
      pedestal: span(1156 + dx, 1247 + dx, 677),
      helmet: span(1173 + dx, 1213 + dx, 508),
      box: [1140 + dx, 468, 1254 + dx, 570],
    };
  });

  // La galerie : son plancher, la rambarde, la boule du pilier, l'escalier de droite (une volée qu'on suit),
  // le pavillon du gramophone (on s'y assoit), les deux disques d'or dans leurs cadres.
  const GALLERY = span(1100, 1600, 395);
  const RAIL = span(1108, 1650, 340);
  const NEWEL = span(1518, 1542, 316, { seat: true });
  const STAIRS = { x1: P(1600), y1: P(395), x2: P(1648), y2: P(FLOOR), stairs: true };
  const HORN = { x: 1229, mouth: [1218, 262], seat: span(1210, 1250, 250, { seat: true }), table: [1233, 1307], front: [1248, 236, 1300, 300] };
  // La rambarde vue de face : ceux qui marchent sur la galerie passent derrière.
  const RAIL_FRONT = [1100, 330, 1600, 400];
  const onGallery = (body) => body.x >= P(RAIL_FRONT[0]) && body.x <= P(RAIL_FRONT[2]) && body.y >= P(365) && body.y <= P(402);
  const RECORDS = [
    { x: 1406, y: 189, r: 25, top: span(1373, 1440, 153), angle: 0, speed: 0 },
    { x: 1406, y: 278, r: 25, top: span(1373, 1440, 243), angle: 0, speed: 0 },
  ];

  // Le lustre, pendu à l'anneau de la rosace : il se balance à l'heure commune (comme les chaînes des
  // Oubliettes), donc au même endroit chez tout le monde. On s'assoit sur son grand anneau.
  const CHANDELIER = { x: 588, y: 131, rope: 169, half: 78 };
  const swingAngle = (t) => 0.13 * Math.sin(t * 1.15) + 0.03 * Math.sin(t * 2.7 + 1);
  const swingOffset = (t) => {
    const a = swingAngle(t);
    return [Math.sin(a) * P(CHANDELIER.rope), -P(CHANDELIER.rope) * (1 - Math.cos(a))];
  };
  CHANDELIER.seat = span(CHANDELIER.x - CHANDELIER.half, CHANDELIER.x + CHANDELIER.half, CHANDELIER.y + CHANDELIER.rope, { seat: true, move: swingOffset });

  // Les tapisseries : où l'on grimpe (x1, x2, haut, bas), la zone découpée pour onduler et son milieu.
  const BANNERS = [
    { climb: [24, 92, 78, 452], box: [0, 18, 124, 470], cx: 56 },
    { climb: [410, 532, 228, 448], box: [380, 214, 562, 470], cx: 471 },
    { climb: [752, 808, 200, 618], box: [734, 184, 828, 490], cx: 779 },
    { climb: [1064, 1099, 196, 618], box: [1028, 180, 1106, 490], cx: 1070 },
    { climb: [1156, 1214, 150, 395], box: [1144, 134, 1232, 345], cx: 1185 },
    { climb: [1596, 1655, 150, 395], box: [1582, 134, 1672, 345], cx: 1626 },
  ].map((b) => ({ ...b, gust: { at: -99, dir: 1, power: 0 } }));
  const climbs = BANNERS.map(({ climb: [x1, x2, y1, y2] }) => ({ x1: P(x1), x2: P(x2), y1: P(y1), y2: P(y2) }));

  const surfaces = [
    ...FLOORS,
    TABLE_TOP, ...CHAIRS.flatMap((chair) => [chair.seat, chair.top]), ...SILLS, LANTERN.top,
    ...DAIS, THRONE.seat, ...THRONE.arms, ...THRONE.orbs, THRONE.crown, MIC.top,
    ...PORTRAITS.map((p) => p.top),
    ...ARMORS.flatMap((a) => [a.pedestal, a.helmet]),
    GALLERY, RAIL, NEWEL, STAIRS, HORN.seat, ...RECORDS.map((r) => r.top),
    CHANDELIER.seat,
  ];

  // La trappe ouverte : son bout de sol disparaît de la liste (la physique la relit à chaque pas).
  function trapFloor(open) {
    const i = surfaces.indexOf(TRAP_FLOOR);
    if (open && i >= 0) surfaces.splice(i, 1);
    else if (!open && i < 0) surfaces.splice(1, 0, TRAP_FLOOR);
  }

  // On arrive des Oubliettes au pied de l'arche ; la trappe y fait tomber sur le toit de la cellule.
  const SPAWN = { x: P(100), y: P(FLOOR), d: 1 };
  const falling = (body) => body.x > P(TRAP.x1) && body.x < P(TRAP.x2) && body.y > P(FLOOR + 6);

  // ---------- Décor fixe : l'illustration ----------

  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#3a1236";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, H);
  }

  // Le vrai ciel derrière les vitres : peint par-dessous l'illustration, il n'apparaît que là. À Noël, la
  // neige tombe derrière (donc derrière les croisillons et le lustre).
  const FLAKES = Array.from({ length: 34 }, (_, i) => {
    const r = seeded(i * 17 + 5);
    return { x: r() * 400, off: r() * 300, speed: 26 + r() * 30, size: 1.4 + r() * 2, sway: 0.6 + r(), amp: 4 + r() * 8, phase: r() * TAU };
  });
  function animateSky(ctx, t) {
    if (!salle() || !window.WorldSky) return;
    ctx.save();
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of WINDOWS) ctx.rect(P(x1), P(y1), P(x2 - x1), P(y2 - y1));
    ctx.clip();
    window.WorldSky.backdrop(ctx, t);
    if (season() === "noel") {
      ctx.fillStyle = "#ffffff";
      WINDOWS.forEach(([x1, y1, x2, y2], w) => {
        const width = P(x2 - x1) + 20;
        const height = P(y2 - y1) + 20;
        FLAKES.forEach((f, i) => {
          if (i % 2 !== w) return;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(P(x1) - 10 + ((((f.x + t * 7 + Math.sin(t * f.sway + f.phase) * f.amp) % width) + width) % width), P(y1) - 10 + ((t * f.speed + f.off) % height), f.size, 0, TAU);
          ctx.fill();
        });
      });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ---------- Les emotes (portraits, prisonnier) ----------

  const FACE_FILES = {
    bonroi: "Bonroi.png", nah: "Nah.png", smarre: "Smarre.png", mwah: "Amour.gif",
    dore: "Goldenkappa.png", argent: "Silverkappa.png", beau: "Beau.png", seksi: "Seksi.png",
    rizvolution: "Rizvoulution.gif", killer: "Killer.png", tocar: "Tocar.png",
  };
  const FACES = {};
  let facesAsked = false;
  function faces() {
    if (!facesAsked) {
      facesAsked = true;
      for (const [key, file] of Object.entries(FACE_FILES)) {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => { FACES[key] = image; };
        image.src = `/assets/emotes/kafkalino/kafkal${file}`;
      }
    }
    return FACES;
  }

  // Les photos des ancêtres de la galerie (têtes et épaules, recadrées).
  const PHOTOS = {};
  let photosAsked = false;
  function photos() {
    if (!photosAsked) {
      photosAsked = true;
      for (const key of ["ancetre1", "ancetre2"]) {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => { PHOTOS[key] = image; };
        image.src = `/assets/monde/trone/${key}.webp?v=2`;
      }
    }
    return PHOTOS;
  }

  // ---------- Découpes (faites une fois, l'image arrivée) ----------

  const canvasOf = (w, h) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    return canvas;
  };
  let cuts = null;
  function cutsFor(image) {
    if (cuts?.image === image) return cuts;
    const s = pixels(image);
    cuts = {
      image,
      banners: BANNERS.map((b) => clothCut(image, s, b)),
      helmets: ARMORS.map((a) => helmetCut(image, s, a)),
      // Le pavillon du phonographe, qui déborde devant le cadre du Masqué (tout sauf le fond du tableau).
      horn: keepCut(image, s, HORN.front, (r, g, b) => !(r > 70 && r < 170 && g < 60 && b < 95 && b > g)),
      // La rambarde de la galerie : les balustres, la main courante et le phonographe derrière (tout ce qui est
      // or, bois ou trait d'encre ; pas le mur rose ni violet qui se voit entre les balustres).
      // Devant la boîte du phonographe, seulement le balustre qui la coupe : on passe devant la boîte, derrière lui.
      rail: keepCut(image, s, RAIL_FRONT, (r, g, b, x, y) => (x > 1221 && x < 1303 && y > 352 && y < 388 && (x < 1247 || x > 1270) ? false : g >= b || Math.max(r, g, b) < 75)),
    };
    return cuts;
  }

  // Une partie de l'illustration, ses seuls pixels retenus par keep (r, g, b) : à reposer par-dessus.
  function keepCut(image, s, box, keep) {
    const { w, h, data: d } = grab(image, s, box);
    const piece = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i += 1) {
      if (!keep(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], box[0] + (i % w) / s, box[1] + Math.floor(i / w) / s)) continue;
      for (let c = 0; c < 4; c += 1) piece[i * 4 + c] = d[i * 4 + c];
    }
    return { box, canvas: layer(w, h, piece) };
  }
  // dark : le voile de nuit tel qu'il est peint derrière les joueurs (veil.layer()). Posée après lui, la pièce
  // serait plus claire que le reste : on lui remet EXACTEMENT la tranche de voile qui couvre l'illustration à
  // cet endroit (trouée par les lumières comme elle), refaite seulement quand le voile change. Sans voile (il
  // n'y en a qu'au cœur de la nuit), la pièce est posée telle quelle, aux couleurs de l'image.
  const putCut = (c, part, dark = null) => {
    const [x1, y1, x2, y2] = part.box;
    let canvas = part.canvas;
    if (dark) {
      if (part.shadeRev !== dark.rev) {
        part.shadeRev = dark.rev;
        part.shaded ||= canvasOf(canvas.width, canvas.height);
        const g = part.shaded.getContext("2d");
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.drawImage(canvas, 0, 0);
        g.globalCompositeOperation = "source-atop";
        // Le voile est à demi-résolution de la carte : la tranche sous la pièce, ramenée à ses pixels.
        g.drawImage(dark.canvas, x1 * K / 2, y1 * K / 2, (x2 - x1) * K / 2, (y2 - y1) * K / 2, 0, 0, canvas.width, canvas.height);
        g.globalCompositeOperation = "source-over";
      }
      canvas = part.shaded;
    }
    c.drawImage(canvas, x1, y1, x2 - x1, y2 - y1);
  };

  function grab(image, s, [x1, y1, x2, y2]) {
    const w = Math.round((x2 - x1) * s);
    const h = Math.round((y2 - y1) * s);
    const work = canvasOf(w, h);
    const g = work.getContext("2d", { willReadFrequently: true });
    g.drawImage(image, x1 * s, y1 * s, w, h, 0, 0, w, h);
    return { w, h, data: g.getImageData(0, 0, w, h).data };
  }

  function layer(w, h, data) {
    const canvas = canvasOf(w, h);
    const part = new ImageData(w, h);
    part.data.set(data);
    canvas.getContext("2d").putImageData(part, 0, 0);
    return canvas;
  }

  // Une tapisserie : ligne par ligne, son étoffe (rouge, or, et le trait d'encre entre les deux), prise depuis
  // son milieu jusqu'au mur rose ; le mur derrière, bouché ligne par ligne avec les couleurs du mur voisin.
  function clothCut(image, s, banner) {
    const { w, h, data: d } = grab(image, s, banner.box);
    const cloth = (i) => {
      const r = d[i * 4];
      const g = d[i * 4 + 1];
      const b = d[i * 4 + 2];
      if (Math.max(r, g, b) < 70) return true;
      if (r > 120 && g < 70 && b < 85) return true;
      return g > 115 && b < 100 && r > 170;
    };
    const cx = Math.round((banner.cx - banner.box[0]) * s);
    const gap = Math.round(3 * s);
    const piece = new Uint8ClampedArray(w * h * 4);
    const behind = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y += 1) {
      const row = y * w;
      let start = -1;
      for (let dx = 0; dx <= gap * 2 && start < 0; dx += 1) {
        if (cx - dx >= 0 && cloth(row + cx - dx)) start = cx - dx;
        else if (cx + dx < w && cloth(row + cx + dx)) start = cx + dx;
      }
      if (start < 0) continue;
      let left = start;
      for (let x = start - 1, miss = 0; x >= 0; x -= 1) {
        if (cloth(row + x)) { left = x; miss = 0; } else if ((miss += 1) > gap) break;
      }
      let right = start;
      for (let x = start + 1, miss = 0; x < w; x += 1) {
        if (cloth(row + x)) { right = x; miss = 0; } else if ((miss += 1) > gap) break;
      }
      left = Math.max(0, left - 1);
      right = Math.min(w - 1, right + 1);
      const a = left - 2 >= 0 ? row + left - 2 : -1;
      const b = right + 2 < w ? row + right + 2 : -1;
      for (let x = left; x <= right; x += 1) {
        const i = row + x;
        for (let c = 0; c < 4; c += 1) piece[i * 4 + c] = d[i * 4 + c];
        const k = (x - left + 1) / (right - left + 2);
        for (let c = 0; c < 3; c += 1) {
          const from = a >= 0 ? d[a * 4 + c] : d[b * 4 + c];
          const to = b >= 0 ? d[b * 4 + c] : d[a * 4 + c];
          behind[i * 4 + c] = a < 0 && b < 0 ? d[i * 4 + c] : from + (to - from) * k;
        }
      }
    }
    return { w, h, cloth: layer(w, h, piece), behind: layer(w, h, behind) };
  }

  // Un casque et son panache : le contour relevé sur l'image (HELMET), sans le fond violet de la niche ni
  // l'épaulette ; le fond derrière, bouché ligne par ligne avec les couleurs de part et d'autre, et un cou sombre
  // pour ce que le casque laisse voir en tournant.
  function helmetCut(image, s, armor) {
    const [bx, by] = armor.box;
    const { w, h, data: d } = grab(image, s, armor.box);
    const outline = canvasOf(w, h);
    const pen = outline.getContext("2d", { willReadFrequently: true });
    pen.scale(s, s);
    pen.translate(-bx, -by);
    pen.beginPath();
    HELMET.forEach(([x, y], i) => (i ? pen.lineTo(x + armor.dx, y) : pen.moveTo(x + armor.dx, y)));
    pen.closePath();
    pen.fill();
    const core = pen.getImageData(0, 0, w, h).data;
    // Un peu plus large au-dessus des épaules, pour emporter tout le trait d'encre du panache.
    pen.lineWidth = 8;
    pen.lineJoin = "round";
    pen.stroke();
    const wide = pen.getImageData(0, 0, w, h).data;
    const shoulder = Math.round((NECK.top - by) * s);
    const inside = (i) => (i < shoulder * w ? wide : core)[i * 4 + 3] > 127;
    const back = (i) => d[i * 4 + 1] < 85 && d[i * 4 + 2] > 90 && d[i * 4] < 225;
    const piece = new Uint8ClampedArray(w * h * 4);
    const behind = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y += 1) {
      const row = y * w;
      let x = 0;
      while (x < w) {
        if (!inside(row + x)) { x += 1; continue; }
        let end = x;
        while (end < w && inside(row + end)) end += 1;
        const a = x > 0 ? row + x - 1 : -1;
        // Au niveau des épaules, le bord droit touche l'épaulette : seule la couleur de gauche sert.
        const b = end < w && y < shoulder ? row + end : -1;
        for (let k = x; k < end; k += 1) {
          const i = row + k;
          if (!back(i)) for (let c = 0; c < 4; c += 1) piece[i * 4 + c] = d[i * 4 + c];
          const f = (k - x + 1) / (end - x + 1);
          for (let c = 0; c < 3; c += 1) {
            const from = a >= 0 ? d[a * 4 + c] : d[b * 4 + c];
            const to = b >= 0 ? d[b * 4 + c] : from;
            behind[i * 4 + c] = from + (to - from) * f;
          }
        }
        x = end;
      }
    }
    const under = layer(w, h, behind);
    const g = under.getContext("2d");
    g.scale(s, s);
    g.translate(-bx, -by);
    g.beginPath();
    g.ellipse(NECK.x + armor.dx, NECK.y, NECK.rx, NECK.ry, 0, 0, TAU);
    g.fillStyle = "#2b2233";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    return { w, h, helmet: layer(w, h, piece), behind: under };
  }

  // ---------- Petits dessins ----------

  // Un Kafpoint en or : pièce d'or, un K frappé dedans. sx : la pièce qui tourne (de 1 à -1).
  function goldCoin(c, x, y, r, sx = 1) {
    c.save();
    c.translate(x, y);
    c.scale(Math.max(0.1, Math.abs(sx)), 1);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    const g = c.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, "#fff1a8");
    g.addColorStop(0.5, "#ffd03a");
    g.addColorStop(1, "#d99212");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = Math.max(1, r * 0.16);
    c.strokeStyle = INK;
    c.stroke();
    // Le cœur violet du Kafpoint et son K doré, comme la vraie pièce.
    c.beginPath();
    c.arc(0, 0, r * 0.7, 0, TAU);
    c.fillStyle = "#5b2bb5";
    c.fill();
    c.lineWidth = Math.max(0.8, r * 0.08);
    c.strokeStyle = "rgba(120, 70, 8, .8)";
    c.stroke();
    if (Math.abs(sx) > 0.3) {
      c.fillStyle = "#ffe14d";
      c.font = `900 ${r * 1.1}px ${Art.FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("K", 0, r * 0.06);
    }
    c.fillStyle = "rgba(255, 255, 230, .85)";
    c.beginPath();
    c.ellipse(-r * 0.5, -r * 0.55, r * 0.2, r * 0.1, -0.7, 0, TAU);
    c.fill();
    c.restore();
  }

  // Un Kafpoint d'or couché par terre (vu presque à plat).
  function flatCoin(c, x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(1, 0.45);
    goldCoin(c, 0, 0, r, 1);
    c.restore();
  }

  // Une pile de Kafpoints d'or vue de côté : des tranches dorées empilées, un peu de travers, la pièce du
  // dessus à plat. top : la pièce du dessus qui saute (de 0 à 1).
  function coinPile(c, x, y, n, r, seed, hop = 0) {
    const rand = seeded(seed);
    const edge = r * 0.36;
    for (let i = 0; i < n; i += 1) {
      const dx = (rand() - 0.5) * r * 0.35;
      const cy = y - i * edge;
      c.beginPath();
      c.ellipse(x + dx, cy, r, r * 0.42, 0, 0, Math.PI);
      c.lineTo(x + dx - r, cy - edge);
      c.ellipse(x + dx, cy - edge, r, r * 0.42, 0, Math.PI, 0, true);
      c.closePath();
      const side = c.createLinearGradient(x + dx - r, 0, x + dx + r, 0);
      side.addColorStop(0, "#c9850f");
      side.addColorStop(0.35, "#ffe27a");
      side.addColorStop(1, "#b8700c");
      c.fillStyle = side;
      c.fill();
      c.lineWidth = 1.3;
      c.strokeStyle = INK;
      c.stroke();
    }
    const lift = Math.sin(hop * Math.PI) * 30;
    if (hop > 0) {
      c.save();
      c.translate(x, y - n * edge - lift);
      goldCoin(c, 0, -r * 0.5, r, Math.cos(hop * 14));
      c.restore();
    } else flatCoin(c, x, y - n * edge, r);
  }

  // Une petite couronne d'or (en coordonnées de la carte), son pied en (x, y).
  function crown(ctx, x, y, w, t) {
    const h = w * 0.62;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(-w / 2, -h * 0.55);
    ctx.lineTo(-w * 0.27, -h * 0.25);
    ctx.lineTo(0, -h);
    ctx.lineTo(w * 0.27, -h * 0.25);
    ctx.lineTo(w / 2, -h * 0.55);
    ctx.lineTo(w / 2, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, "#fff0a0");
    g.addColorStop(1, "#e3a015");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (const [px, py] of [[-w / 2, -h * 0.55], [0, -h], [w / 2, -h * 0.55]]) {
      ctx.beginPath();
      ctx.arc(px, py, w * 0.07, 0, TAU);
      ctx.fillStyle = "#fff6c8";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    Art.heart(ctx, 0, -h * 0.3, w * 0.3);
    ctx.fillStyle = "#e3263a";
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.stroke();
    sparkle(ctx, w * 0.32 + Math.sin(t * 3) * 2, -h * 0.75, 3.5 + Math.sin(t * 5) * 1.2);
    ctx.restore();
  }

  // Une cuisse de poulet (en coordonnées de la carte), l'os vers le bas ; bites : de 0 (entière) à 3 (l'os).
  function drumstick(ctx, x, y, angle, bites) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // L'os et ses deux nœuds.
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 9);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fbf3e4";
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 2.4, 10.5, 2.6, 0, TAU);
      ctx.fillStyle = "#fbf3e4";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    // La viande, qui rapetisse à chaque bouchée.
    const left = 1 - bites / 3;
    if (left > 0.05) {
      const len = 14 * left + 3;
      ctx.beginPath();
      ctx.moveTo(-2.6, 0);
      ctx.bezierCurveTo(-7, -len * 0.4, -6, -len, 0, -len);
      ctx.bezierCurveTo(6, -len, 7, -len * 0.4, 2.6, 0);
      ctx.closePath();
      const g = ctx.createLinearGradient(-6, -len, 6, 0);
      g.addColorStop(0, "#e0883a");
      g.addColorStop(1, "#9a4a18");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 230, 180, .55)";
      ctx.beginPath();
      ctx.ellipse(-2, -len * 0.62, 1.4, len * 0.18, 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Une flamme (trois couches qui dansent).
  function tongue(c, x, y, w, h, sway, color, outline = false) {
    c.beginPath();
    c.moveTo(x - w, y);
    c.bezierCurveTo(x - w, y - h * 0.45, x + sway - w * 0.35, y - h * 0.72, x + sway, y - h);
    c.bezierCurveTo(x + sway + w * 0.35, y - h * 0.72, x + w, y - h * 0.45, x + w, y);
    c.quadraticCurveTo(x, y + w * 0.5, x - w, y);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    if (outline) {
      c.lineWidth = 1.2;
      c.strokeStyle = "rgba(90, 30, 10, .5)";
      c.stroke();
    }
  }
  const flick = (t, i) => 0.84 + 0.09 * Math.sin(t * 9.3 + i * 1.7) + 0.07 * Math.sin(t * 14.1 + i * 2.9);
  // Halloween : des flammes vertes.
  const flameColors = () => (season() === "halloween" ? ["#3fc43a", "#9cff62", "#efffd8"] : ["#ff7a1a", "#ffc43a", "#fff4c8"]);
  function flame(c, x, y, size, t, i) {
    if (size < 0.03) return;
    const [outer, middle, inner] = flameColors();
    const sway = (1.6 * Math.sin(t * 7.7 + i * 2) + 0.8 * Math.sin(t * 19 + i)) * size;
    const h = 15 * size * (0.92 + 0.12 * Math.sin(t * 10.3 + i * 1.3));
    tongue(c, x, y, 4.2 * size, h, sway, outer, true);
    tongue(c, x, y, 2.8 * size, h * 0.72, sway * 0.8, middle);
    tongue(c, x, y, 1.4 * size, h * 0.42, sway * 0.5, inner);
  }
  function halo(c, x, y, r, alpha, color = [255, 170, 70]) {
    if (alpha < 0.01) return;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`);
    g.addColorStop(1, `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ---------- Les bougies, le lustre, la lanterne ----------

  // Allumés le soir, pendant la fête d'un sacre, et toute la saison d'Halloween ou de Noël.
  const lights = { level: 0, feast: -99, lantern: -99 };
  const lightTarget = (t) => (night() > 0.3 || t - lights.feast < 30 || season() !== "normal" ? 1 : 0);
  const haloColor = () => (season() === "halloween" ? [120, 255, 110] : [255, 170, 70]);

  // Un plat qui saute : il s'étire vers le haut, posé sur la nappe, puis revient.
  const boing = (dish, t) => {
    const s = t - dish.at;
    return s >= 0 && s < 0.5 ? Math.sin((s / 0.5) * Math.PI) * (1 - s / 0.5) : 0;
  };
  // La pointe d'une bougie du banquet, chandelier qui saute compris.
  function candleTip([x, y, key], t) {
    const dish = DISHES[key];
    const bottom = dish.box[3];
    return [x, bottom - (bottom - y) * (1 + 0.22 * boing(dish, t))];
  }
  function dishes(c, image, t) {
    for (const dish of Object.values(DISHES)) {
      const k = boing(dish, t);
      if (k < 0.01) continue;
      const [x1, y1, x2, y2] = dish.box;
      const h = (y2 - y1) * (1 + 0.22 * k);
      cover(c, image, x1, y1, x2, y2, x1, y2 - h, x2 - x1, h);
    }
  }

  // Le lustre (v2) : une chaîne, une couronne, un fût d'or tourné (bulbes, urne, la boule du moyeu frappée
  // du K, la coupe et la pointe), deux étages de bras en S (4 en haut, 6 en bas, sur une ellipse : ceux du
  // fond passent derrière le fût), une bougie et sa bobèche au bout de chaque bras, des guirlandes de
  // cristaux entre les bras du bas et une larme sous chaque bobèche, un cœur au bout. Dessiné autour de son
  // crochet, penché de l'angle du moment ; les bras tournent un peu avec le balancement.
  const CH_UPPER = { y: 112, rx: 48, ry: 8, from: 124, count: 4, turn: Math.PI / 4 };
  const CH_LOWER = { y: CHANDELIER.rope, rx: 94, ry: 15, from: CHANDELIER.rope - 6, count: 6, turn: Math.PI / 6 };
  const CANDLE = 17;
  // Les bouts des bras (où sont les bougies), en coordonnées du lustre, du fond vers le devant.
  function chTips(t) {
    const spin = swingAngle(t) * 1.6;
    const tips = [];
    for (const tier of [CH_UPPER, CH_LOWER]) {
      for (let k = 0; k < tier.count; k += 1) {
        const angle = tier.turn + (k * TAU) / tier.count + spin;
        const depth = Math.sin(angle);
        tips.push({ tier, k, x: Math.cos(angle) * tier.rx, y: tier.y + depth * tier.ry, depth });
      }
    }
    return tips.sort((p, q) => p.depth - q.depth);
  }
  const goldSide = (c, x1, x2) => {
    const g = c.createLinearGradient(x1, 0, x2, 0);
    g.addColorStop(0, "#fff3b0");
    g.addColorStop(0.35, "#f6c73e");
    g.addColorStop(1, "#b8740c");
    return g;
  };
  // Le fût tourné : [hauteur, demi-largeur] de haut en bas.
  const STEM = [[84, 4], [90, 8], [97, 5], [104, 11], [113, 13], [121, 9], [126, 5], [134, 7], [142, 4], [150, 5], [157, 12], [163, 17], [172, 17], [178, 12], [184, 6], [190, 11], [198, 13], [205, 7], [214, 2.5], [222, 0]];
  function chStem(c) {
    c.beginPath();
    c.moveTo(-STEM[0][1], STEM[0][0]);
    for (let i = 1; i < STEM.length; i += 1) {
      const [y0, r0] = STEM[i - 1];
      const [y, r] = STEM[i];
      c.quadraticCurveTo(-Math.max(r0, r) - 1.5, (y0 + y) / 2, -r, y);
    }
    for (let i = STEM.length - 2; i >= 0; i -= 1) {
      const [y0, r0] = STEM[i + 1];
      const [y, r] = STEM[i];
      c.quadraticCurveTo(Math.max(r0, r) + 1.5, (y0 + y) / 2, r, y);
    }
    c.closePath();
    c.fillStyle = goldSide(c, -17, 17);
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
    // Les bagues entre les bulbes.
    for (const y of [97, 126, 142, 178, 205]) {
      c.beginPath();
      c.ellipse(0, y, 6.5, 2, 0, 0, TAU);
      c.fillStyle = "#b8740c";
      c.fill();
      c.lineWidth = 1.4;
      c.stroke();
    }
    goldCoin(c, 0, 167, 11);
  }
  // Un bras en S, du fût jusqu'à la bobèche.
  function chArm(c, tip) {
    const { tier, x, y } = tip;
    const side = Math.sign(x) || 1;
    const sag = tier === CH_LOWER ? 22 : 14;
    c.beginPath();
    c.moveTo(side * 4, tier.from);
    c.bezierCurveTo(x * 0.35, tier.from + sag, x * 0.85, y + sag * 1.1, x * 0.98, y + 8);
    c.quadraticCurveTo(x, y + 4, x, y + 2);
    c.lineWidth = 6.4;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 3.6;
    c.strokeStyle = tip.depth < 0 ? "#d79a1c" : "#f6c73e";
    c.stroke();
    // La volute sous le bras.
    c.beginPath();
    c.arc(x * 0.55, tier.from + sag * 0.9, 4.5, 0, Math.PI * 1.6);
    c.lineWidth = 2.6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 1.2;
    c.strokeStyle = "#f6c73e";
    c.stroke();
  }
  // Une larme de cristal pendue en (x, y), qui balance un peu.
  function drop(c, x, y, len, t, seed) {
    const swing = Math.sin(t * 2.2 + seed) * 0.15;
    c.save();
    c.translate(x, y);
    c.rotate(swing);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, len);
    c.lineWidth = 0.9;
    c.strokeStyle = "rgba(70, 40, 60, .7)";
    c.stroke();
    c.beginPath();
    c.moveTo(0, len - 1);
    c.quadraticCurveTo(4.2, len + 5, 0, len + 10);
    c.quadraticCurveTo(-4.2, len + 5, 0, len - 1);
    const glass = c.createLinearGradient(-4, len, 4, len + 10);
    glass.addColorStop(0, "#ffffff");
    glass.addColorStop(0.5, seed % 2 ? "#ffd3ee" : "#d8f0ff");
    glass.addColorStop(1, "#b9a8e8");
    c.fillStyle = glass;
    c.fill();
    c.lineWidth = 1.1;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
  }
  // Une guirlande de perles de cristal entre deux bras, une larme au milieu.
  function swag(c, p, q, t, seed) {
    const mx = (p.x + q.x) / 2;
    const my = Math.max(p.y, q.y) + 20;
    const back = (p.depth + q.depth) / 2 < 0;
    c.save();
    if (back) c.globalAlpha = 0.6;
    for (let i = 1; i < 10; i += 1) {
      const k = i / 10;
      const x = (1 - k) * (1 - k) * p.x + 2 * k * (1 - k) * mx + k * k * q.x;
      const y = (1 - k) * (1 - k) * (p.y + 6) + 2 * k * (1 - k) * my + k * k * (q.y + 6);
      c.beginPath();
      c.arc(x, y, 1.9, 0, TAU);
      c.fillStyle = i % 2 ? "#f4fbff" : "#ffd9f0";
      c.fill();
      c.lineWidth = 0.7;
      c.strokeStyle = "rgba(60, 30, 50, .8)";
      c.stroke();
    }
    c.restore();
    if (!back) drop(c, mx, my - 6, 7, t, seed);
  }
  // La bougie et sa bobèche au bout d'un bras.
  function chCandle(c, tip, level) {
    const { x, y } = tip;
    Art.roundRect(c, x - 3.6, y - CANDLE, 7.2, CANDLE, 2);
    c.fillStyle = tip.depth < 0 ? "#efe4d2" : "#fff8ec";
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = INK;
    c.stroke();
    // Une coulure de cire.
    c.beginPath();
    c.moveTo(x - 3.6, y - CANDLE + 3);
    c.quadraticCurveTo(x - 1.5, y - CANDLE + 9, x - 0.5, y - CANDLE + 3);
    c.fillStyle = "#fffdf6";
    c.fill();
    c.beginPath();
    c.ellipse(x, y, 8, 3, 0, 0, TAU);
    c.fillStyle = goldSide(c, x - 8, x + 8);
    c.fill();
    c.lineWidth = 1.5;
    c.stroke();
    if (level < 0.5) {
      c.beginPath();
      c.moveTo(x, y - CANDLE);
      c.lineTo(x + 0.6, y - CANDLE - 4);
      c.lineWidth = 1.4;
      c.strokeStyle = "#2a1a20";
      c.stroke();
    }
  }
  function chandelier(c, t, level, lightsOnly = false) {
    const a = swingAngle(t);
    const tips = chTips(t);
    c.save();
    c.translate(CHANDELIER.x, CHANDELIER.y);
    c.rotate(-a);
    c.lineJoin = "round";
    c.lineCap = "round";
    if (lightsOnly) {
      c.save();
      c.globalCompositeOperation = "lighter";
      halo(c, 0, CHANDELIER.rope - 30, 160, 0.22 * level, haloColor());
      c.restore();
      tips.forEach((tip, i) => {
        c.save();
        c.translate(tip.x, tip.y - CANDLE);
        c.rotate(a);
        flame(c, 0, 0, level * flick(t, i + 10) * (tip.depth < 0 ? 0.85 : 1), t, i + 10);
        c.restore();
      });
      // Les cristaux scintillent (l'heure commune choisit lesquels).
      const n = Math.floor(t / 0.4);
      const age = t - n * 0.4;
      for (let k = 0; k < 2; k += 1) {
        const tip = tips[Math.floor(seeded(n * 5 + k)() * tips.length)];
        sparkle(c, tip.x + 3, tip.y + 12, (6 + 4 * level) * Math.sin((age / 0.4) * Math.PI), "#fffbe0");
      }
      c.restore();
      return;
    }
    // La chaîne, puis la couronne où tout est pendu.
    for (let y = 6, i = 0; y < 62; y += 7, i += 1) {
      c.beginPath();
      c.ellipse(0, y, i % 2 ? 1.6 : 3, 4.2, 0, 0, TAU);
      c.lineWidth = 3.4;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 1.7;
      c.strokeStyle = "#e9b23a";
      c.stroke();
    }
    crown(c, 0, 88, 40, t);
    const ring = tips.filter((tip) => tip.tier === CH_LOWER).sort((p, q) => p.k - q.k);
    const swags = ring.map((p, i) => [p, ring[(i + 1) % ring.length], i]);
    const drawTip = (tip) => {
      chArm(c, tip);
      chCandle(c, tip, level);
      drop(c, tip.x, tip.y + 3, tip.tier === CH_LOWER ? 8 : 5, t, tip.k + (tip.tier === CH_LOWER ? 10 : 0));
    };
    // Le fond (guirlandes et bras de derrière), le fût, puis le devant.
    for (const [p, q, i] of swags) if ((p.depth + q.depth) / 2 < 0) swag(c, p, q, t, i);
    tips.filter((tip) => tip.depth < 0).forEach(drawTip);
    chStem(c);
    tips.filter((tip) => tip.depth >= 0).forEach(drawTip);
    for (const [p, q, i] of swags) if ((p.depth + q.depth) / 2 >= 0) swag(c, p, q, t, i);
    // Le cœur au bout de la pointe.
    c.beginPath();
    c.moveTo(0, 220);
    c.lineTo(0, 228);
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    Art.heart(c, 0, 238, 18);
    c.fillStyle = "#e3263a";
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = "#f6c73e";
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
  }

  function tableCandles(c, t, level) {
    if (level < 0.02) return;
    const tint = haloColor();
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const tip of TABLE_CANDLES) {
      const [x, y] = candleTip(tip, t);
      halo(c, x, y - 6, 46, 0.16 * level, tint);
    }
    c.restore();
    TABLE_CANDLES.forEach((tip, i) => {
      const [x, y] = candleTip(tip, t);
      flame(c, x, y, level * flick(t, i), t, i);
    });
  }

  // La lanterne de l'escalier : déjà allumée sur l'image, elle vacille ; elle crépite quand on y atterrit.
  function lantern(c, t) {
    const flare = t - lights.lantern < 1.6 ? 1 - (t - lights.lantern) / 1.6 : 0;
    c.save();
    c.globalCompositeOperation = "lighter";
    halo(c, LANTERN.x, LANTERN.y, 90 + flare * 50, (0.1 + 0.25 * night()) * flick(t, 3) + 0.3 * flare, haloColor());
    c.restore();
  }

  // Le jour qui entre par les fenêtres (doré), ou la lune la nuit (bleuté).
  function windowLight(c) {
    const day = window.WorldSky?.state().light ?? 1;
    const [r, g, b] = day > 0.4 ? [255, 230, 175] : [150, 175, 255];
    const alpha = day > 0.4 ? 0.09 * day : 0.07 * (1 - day);
    c.save();
    c.globalCompositeOperation = "screen";
    for (const [x1, , x2] of WINDOWS) {
      const beam = c.createLinearGradient(0, 455, 0, FLOOR);
      beam.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
      beam.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(x1, 455);
      c.lineTo(x2, 455);
      c.lineTo(x2 + 95, FLOOR);
      c.lineTo(x1 + 40, FLOOR);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  // Le soir : la salle s'assombrit, sauf autour des lumières. Calque à demi-résolution, refait seulement quand
  // quelque chose a changé.
  const veil = (() => {
    let canvas = null;
    let g = null;
    let last = "";
    let rev = 0;
    const draw = (ctx, alpha, holes) => {
      if (alpha < 0.01) {
        last = "";
        return;
      }
      if (!canvas) {
        canvas = canvasOf(W / 2, H / 2);
        g = canvas.getContext("2d");
      }
      const key = `${alpha.toFixed(2)}|${holes.map((l) => l.k.toFixed(2)).join(",")}`;
      if (key !== last) {
        last = key;
        rev += 1;
        g.setTransform(0.5, 0, 0, 0.5, 0, 0);
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, W, H);
        g.globalAlpha = alpha;
        g.fillStyle = "#170c28";
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "destination-out";
        for (const l of holes) {
          if (l.k < 0.01) continue;
          const grad = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
          grad.addColorStop(0, `rgba(0, 0, 0, ${l.k})`);
          grad.addColorStop(0.45, `rgba(0, 0, 0, ${l.k * 0.6})`);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          g.fillStyle = grad;
          g.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
        }
      }
      ctx.drawImage(canvas, 0, 0, W, H);
    };
    // Le voile peint à cette image (calque et numéro de version), ou null quand il n'y en a pas.
    draw.layer = () => (last ? { canvas, rev } : null);
    return draw;
  })();

  // ---------- Les tapisseries ----------

  // Une rafale quand on court devant : elle ondule, plus fort en bas, puis se calme. On y grimpe : elle bouge.
  function bannerSway(banner, t, crowd) {
    const g = banner.gust;
    const s = t - g.at;
    let amp = s >= 0 && s < 3.2 ? g.power * g.dir * Math.exp(-1.5 * s) * Math.sin(s * 7.5) : 0;
    const [x1, , x2] = banner.climb;
    if (crowd.some((p) => p.body.climb && p.body.x >= P(x1) && p.body.x <= P(x2) && p.body.y >= P(banner.climb[2]) - 4 && p.body.y <= P(banner.climb[3]) + 4)) amp += 2.2 * Math.sin(t * 4.2);
    return amp;
  }
  function banners(c, image, t, crowd) {
    const parts = cutsFor(image).banners;
    BANNERS.forEach((banner, i) => {
      const amp = bannerSway(banner, t, crowd);
      if (Math.abs(amp) < 0.2) return;
      const part = parts[i];
      const [x1, y1, x2, y2] = banner.box;
      const bw = x2 - x1;
      const bh = y2 - y1;
      c.drawImage(part.behind, x1, y1, bw, bh);
      const strips = 60;
      for (let k = 0; k < strips; k += 1) {
        const depth = (k + 0.5) / strips;
        const dx = amp * depth ** 1.5 + Math.sin(depth * 5 - t * 6) * amp * 0.18 * depth;
        const sy = (k / strips) * part.h;
        c.drawImage(part.cloth, 0, sy, part.w, part.h / strips + 0.5, x1 + dx, y1 + (k / strips) * bh, bw, bh / strips + 0.6);
      }
    });
  }

  // ---------- Les armures ----------

  const armors = ARMORS.map(() => ({ face: 1, target: 1, jolt: -99, bonk: -99, bow: -99 }));
  // Chaque casque regarde le plus proche qui passe (à moins de 300 px) ; personne : il regarde devant lui.
  function armorLook(t, crowd) {
    ARMORS.forEach((a, i) => {
      const st = armors[i];
      let best = null;
      for (const p of crowd) {
        const d = Math.abs(p.body.x / K - a.x);
        if (d < 300 && (!best || d < best.d)) best = { d, x: p.body.x / K };
      }
      if (best) st.target = best.x > a.x + 14 ? -1 : 1;
      else st.target = 1;
    });
  }
  function helmets(c, image, t, dt) {
    const parts = cutsFor(image).helmets;
    const halloween = season() === "halloween";
    const noel = season() === "noel";
    ARMORS.forEach((a, i) => {
      const st = armors[i];
      st.face += clamp(st.target - st.face, -dt * 7, dt * 7);
      const js = t - st.jolt;
      const jolt = js >= 0 && js < 0.6 ? Math.sin(js * 42) * 2.2 * (1 - js / 0.6) : 0;
      const bs = t - st.bonk;
      const bonk = bs >= 0 && bs < 0.35 ? Math.sin((bs / 0.35) * Math.PI) * 4 : 0;
      const [x1, y1, x2, y2] = a.box;
      const face = Math.abs(st.face) < 0.06 ? 0.06 * Math.sign(st.face || 1) : st.face;
      // Incliner le casque et le bonnet autour du même col. Le dernier garde se rattrape.
      const z = t - st.bow;
      const bend = z > 0 && z < 1.24 ? Math.sin(Math.PI * z / 1.24) ** 2 : 0;
      const wobble = i === 2 && z > .77 && z < 1.85 ? Math.sin((z - .77) * 13) * (1.85 - z) : 0;
      const angle = -(i === 2 ? .54 : .31) * bend + .25 * wobble;
      const bow = () => {
        if (!angle) return;
        c.translate(a.axis, NECK.y + 8 * bend);
        c.rotate(angle);
        c.translate(-a.axis, -NECK.y);
      };
      if (face < 0.995 || jolt || bonk || angle) {
        const part = parts[i];
        c.drawImage(part.behind, x1, y1, x2 - x1, y2 - y1);
        c.save();
        bow();
        c.translate(a.axis + jolt, 0);
        c.scale(face, 1);
        c.translate(-a.axis, bonk);
        c.drawImage(part.helmet, x1, y1, x2 - x1, y2 - y1);
        c.restore();
      }
      // Halloween : une tête de citrouille ; Noël : un bonnet. Ils tournent avec le casque.
      if (halloween || noel) {
        c.save();
        bow();
        c.translate(a.axis + jolt, (halloween ? 528 : 506) + bonk);
        c.scale(face, 1);
        c.translate(a.head - a.axis, 0);
        if (halloween) Art.pumpkin(c, 0, 0, 22, 1, night());
        else {
          c.rotate(-0.12);
          c.scale(1.05, 1.05);
          Art.noelHat(c, t + i);
        }
        c.restore();
      }
    });
  }

  // ---------- Les portraits ----------

  const portraits = PORTRAITS.map(() => ({ face: null, until: -99, kiss: -99 }));
  const music = { at: -99, played: -1 };
  const MUSIC = 24;
  const playing = (t) => t - music.at >= 0 && t - music.at < MUSIC;

  // Une peinture à l'huile : fond de velours, un manteau royal à col d'hermine, la tête (l'emote), le nom
  // peint en bas, puis le vernis (chaud au centre, sombre aux bords) et un reflet qui passe.
  function painting(c, p, i, t) {
    const look = faces();
    const st = portraits[i];
    const face = look[t < st.until && st.face ? st.face : p.face];
    const { x1, y1, x2, y2 } = p;
    const w = x2 - x1;
    const h = y2 - y1;
    const cx = (x1 + x2) / 2;
    c.save();
    c.beginPath();
    c.rect(x1, y1, w, h);
    c.clip();
    const bg = c.createRadialGradient(cx, y1 + h * 0.36, 6, cx, y1 + h * 0.42, h * 0.85);
    bg.addColorStop(0, p.bg[0]);
    bg.addColorStop(1, p.bg[1]);
    c.fillStyle = bg;
    c.fillRect(x1, y1, w, h);
    // Les plis d'un rideau, sur les côtés.
    c.strokeStyle = "rgba(0, 0, 0, .18)";
    c.lineWidth = w * 0.03;
    for (const k of [0.08, 0.17, 0.83, 0.92]) {
      c.beginPath();
      c.moveTo(x1 + w * k, y1);
      c.quadraticCurveTo(x1 + w * (k + 0.02), y1 + h * 0.5, x1 + w * k, y2);
      c.stroke();
    }
    // Le manteau, et son col d'hermine (blanc, petites queues noires).
    const sway = playing(t) ? Math.sin((t - music.at) * 4.4 + i) * 0.06 : 0;
    const photo = photos()[p.photo];
    const neck = y1 + h * (photo ? p.neck : 0.79);
    c.beginPath();
    c.moveTo(x1 - 4, y2 + 4);
    c.quadraticCurveTo(x1 + w * 0.08, neck, cx, neck - h * 0.02);
    c.quadraticCurveTo(x2 - w * 0.08, neck, x2 + 4, y2 + 4);
    c.closePath();
    c.fillStyle = p.mantle;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.ellipse(cx, neck + h * 0.03, w * 0.3, h * 0.06, 0, 0, TAU);
    c.fillStyle = "#fbf6ee";
    c.fill();
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = "#1c1420";
    for (let k = -2; k <= 2; k += 1) c.fillRect(cx + k * w * 0.11 - 1, neck + h * 0.02, 2, 3.4);
    // Une photo : en entier, sur son fond noir, au lieu du manteau et de l'emote.
    if (photo) {
      c.fillStyle = "#050205";
      c.fillRect(x1, y1, w, h);
      const ph = Math.min(h - 14, w * (photo.naturalHeight / photo.naturalWidth));
      c.drawImage(photo, cx - (ph * photo.naturalWidth) / photo.naturalHeight / 2, y1 + (h - 14 - ph) / 2 + 2, (ph * photo.naturalWidth) / photo.naturalHeight, ph);
    }
    // La tête : l'emote, qui se balance quand le gramophone joue.
    if (face && !photo) {
      const size = p.head;
      c.save();
      c.translate(cx, y1 + h * 0.41);
      c.rotate(sway);
      c.drawImage(face, -size / 2, -size / 2, size, size);
      // Halloween : un chapeau de sorcière sur le roi ; Noël : un bonnet sur tout le monde.
      const hat = season();
      if ((hat === "halloween" && p.key === "roi") || hat === "noel") {
        c.translate(0, -size * 0.4);
        c.rotate(0.14);
        c.scale(size / 80, size / 80);
        if (hat === "noel") Art.noelHat(c, t + i);
        else Art.halloweenHat(c, 12, t);
      }
      c.restore();
    }
    // Le nom, peint en lettres d'or en bas du tableau.
    c.font = `700 ${p.key === "roi" ? 11 : 9}px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 2.6;
    c.strokeStyle = "rgba(40, 10, 20, .85)";
    c.strokeText(p.name, cx, y2 - 8);
    c.fillStyle = "#ffd75a";
    c.fillText(p.name, cx, y2 - 8);
    // Le vernis : chaud au milieu, les bords qui s'assombrissent.
    const varnish = c.createRadialGradient(cx, y1 + h * 0.45, h * 0.15, cx, y1 + h * 0.5, h * 0.78);
    varnish.addColorStop(0, "rgba(255, 210, 140, .12)");
    varnish.addColorStop(1, "rgba(30, 10, 0, .38)");
    c.fillStyle = varnish;
    c.fillRect(x1, y1, w, h);
    // Un reflet qui passe en biais, toutes les 9 s.
    const sweep = ((t / 9 + i * 0.31) % 1) * 2.2 - 0.6;
    const sx = x1 + sweep * w;
    const shine = c.createLinearGradient(sx - 30, y1, sx + 30, y2);
    shine.addColorStop(0, "rgba(255, 255, 255, 0)");
    shine.addColorStop(0.5, "rgba(255, 250, 230, .16)");
    shine.addColorStop(1, "rgba(255, 255, 255, 0)");
    c.fillStyle = shine;
    c.fillRect(x1, y1, w, h);
    c.restore();
  }

  // La plaque dorée vissée sur le bas du grand cadre.
  function plaque(c) {
    const x = 927;
    const y = 318;
    Art.roundRect(c, x - 54, y - 8, 108, 16, 3);
    const g = c.createLinearGradient(0, y - 8, 0, y + 8);
    g.addColorStop(0, "#fff0a8");
    g.addColorStop(1, "#d6960f");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#5a2a08";
    c.font = `700 11px ${SIGN}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("KAFKALINO IER", x, y + 0.5);
  }

  // ---------- Le gramophone, les disques d'or ----------

  // L'air royal : une petite marche en do, une note toutes les 0,3 s (en demi-tons au-dessus du do).
  const TUNE = [12, 7, 12, 16, 19, 16, 12, 7, 9, 12, 14, 12, 11, 7, 11, 14, 12, 7, 12, 16, 19, 21, 19, 16, 17, 16, 14, 11, 12, -1, 12, -1];
  const BEAT = 0.3;
  function playTune(t) {
    if (!playing(t)) return;
    const n = Math.floor((t - music.at) / BEAT);
    if (n === music.played) return;
    music.played = n;
    const semis = TUNE[n % TUNE.length];
    if (semis >= 0) {
      sfx("key", HORN.mouth[0], HORN.mouth[1], 0.55, semis / 36);
      tunes.push({ at: t, x: HORN.mouth[0], y: HORN.mouth[1], char: n % 2 ? "♪" : "♫", drift: seeded(n * 13 + 1)() });
    }
  }
  const tunes = [];
  function drawTunes(c, t) {
    for (let i = tunes.length - 1; i >= 0; i -= 1) {
      const n = tunes[i];
      const age = t - n.at;
      if (age > 2.2 || age < 0) {
        if (age > 2.2) tunes.splice(i, 1);
        continue;
      }
      c.save();
      c.globalAlpha = Math.min(1, (2.2 - age) * 1.5);
      c.font = `800 ${16 + n.drift * 6}px ${Art.FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineWidth = 3;
      c.strokeStyle = INK;
      const x = n.x - age * (30 + n.drift * 30) + Math.sin(age * 5 + n.drift * 6) * 6;
      const y = n.y - age * 46;
      c.strokeText(n.char, x, y);
      c.fillStyle = "#ffd23e";
      c.fillText(n.char, x, y);
      c.restore();
    }
  }

  function records(c, image, t, dt) {
    for (const rec of RECORDS) {
      const target = playing(t) ? 4 : 0;
      rec.speed += (target - rec.speed) * (1 - Math.exp(-dt * (target > rec.speed ? 4 : 0.9)));
      rec.angle += rec.speed * dt;
      if (Math.abs(rec.speed) < 0.02) continue;
      c.save();
      c.beginPath();
      c.arc(rec.x, rec.y, rec.r, 0, TAU);
      c.clip();
      c.translate(rec.x, rec.y);
      c.rotate(rec.angle);
      c.translate(-rec.x, -rec.y);
      cover(c, image, rec.x - rec.r - 2, rec.y - rec.r - 2, rec.x + rec.r + 2, rec.y + rec.r + 2);
      c.restore();
    }
  }

  // ---------- La trappe ----------

  const trap = { at: -99, open: false };
  const OPEN = 2.6;
  const trapOpen = (t) => t - trap.at >= 0 && t - trap.at < OPEN;
  function trapDoor(c, image, t) {
    const s = t - trap.at;
    if (s < 0 || s > OPEN + 0.4) return;
    const k = ease(s / 0.18) * (1 - ease((s - OPEN) / 0.35));
    c.save();
    c.beginPath();
    c.ellipse(TRAP.x, TRAP.y, TRAP.inRx, TRAP.inRy, 0, 0, TAU);
    c.clip();
    // Le trou : noir, avec la lueur des torches des Oubliettes tout en bas.
    const hole = c.createLinearGradient(0, TRAP.y - TRAP.inRy, 0, TRAP.y + TRAP.inRy);
    hole.addColorStop(0, "#07020c");
    hole.addColorStop(1, "#3a120c");
    c.fillStyle = hole;
    c.fillRect(TRAP.x - TRAP.inRx, TRAP.y - TRAP.inRy, TRAP.inRx * 2, TRAP.inRy * 2);
    c.globalCompositeOperation = "lighter";
    halo(c, TRAP.x, TRAP.y + 14, 70, 0.22 * k, [255, 120, 40]);
    c.globalCompositeOperation = "source-over";
    // Le couvercle bascule vers le bas, sur sa charnière du fond.
    const open = 1 - Math.cos((k * Math.PI) / 2);
    const lid = TRAP.inRy * 2 * (1 - open);
    if (lid > 0.5) {
      cover(c, image, TRAP.x - TRAP.inRx, TRAP.y - TRAP.inRy, TRAP.x + TRAP.inRx, TRAP.y + TRAP.inRy, TRAP.x - TRAP.inRx, TRAP.y - TRAP.inRy, TRAP.inRx * 2, lid);
      c.fillStyle = `rgba(20, 6, 14, ${0.5 * open})`;
      c.fillRect(TRAP.x - TRAP.inRx, TRAP.y - TRAP.inRy, TRAP.inRx * 2, lid);
    }
    c.restore();
  }

  // ---------- Bulles, éclats ----------

  function bubble(ctx, x, y, text, alpha, { big = false, color = "#5b4a60", pop = 1, tail = false, face = null, muffled = false } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = big ? `800 17px ${SIGN}` : `${muffled ? "italic " : ""}500 12px ${Art.FONT}`;
    const icon = face ? 20 : 0;
    const w = ctx.measureText(text).width + (big ? 22 : 18) + icon;
    const h = big ? 28 : 22;
    ctx.translate(clamp(x, w / 2 + 4, W - w / 2 - 4), Math.max(h / 2 + 4, y - h / 2));
    ctx.scale(pop, pop);
    Art.roundRect(ctx, -w / 2, -h / 2, w, h, big ? 12 : 9);
    ctx.fillStyle = big ? "rgba(32, 16, 44, .92)" : muffled ? "rgba(214, 200, 220, .9)" : "rgba(244, 232, 238, .95)";
    ctx.fill();
    ctx.lineWidth = big ? 2.4 : 1.4;
    ctx.strokeStyle = color;
    ctx.stroke();
    if (tail) {
      ctx.beginPath();
      ctx.moveTo(-6, h / 2 - 0.5);
      ctx.lineTo(0, h / 2 + 7);
      ctx.lineTo(6, h / 2 - 0.5);
      ctx.fillStyle = "rgba(244, 232, 238, .95)";
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-5, h / 2 - 2, 10, 2.4);
    }
    if (face) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(-w / 2 + 13, 0, 8, 0, TAU);
      ctx.clip();
      ctx.drawImage(face, -w / 2 + 5, -8, 16, 16);
      ctx.restore();
    }
    ctx.fillStyle = big ? color : muffled ? "#4a3a52" : "#2a2230";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, icon / 2, 1);
    ctx.restore();
  }

  // Petites bulles posées dans le décor (coordonnées du monde), une par objet ; at peut être dans le futur.
  const notes = new Map();
  function note(key, x, y, text, t, { big = false, color = "#5b4a60", dur = 3, at = t, face = null, muffled = false, tail = false } = {}) {
    notes.set(key, { x, y, text, at, big, color, dur, face, muffled, tail });
  }
  function drawNotes(ctx, t) {
    for (const [key, n] of notes) {
      const age = t - n.at;
      if (age > n.dur) {
        notes.delete(key);
        continue;
      }
      if (age < 0) continue;
      const pop = n.big ? 1 + 0.25 * Math.max(0, 1 - age * 4) : 1;
      bubble(ctx, n.x, n.y, n.text, Math.min(1, age * 6, (n.dur - age) * 3), { big: n.big, color: n.color, pop, face: n.face && faces()[n.face], muffled: n.muffled, tail: n.tail });
    }
  }

  // Ce qui gicle (coordonnées de l'image) : étincelles, miettes, cire, grains de raisin, cœurs.
  const bits = [];
  const BITS = {
    spark: { life: 0.9, gravity: 0, drag: 3 },
    crumb: { life: 0.9, gravity: 900, drag: 1 },
    wax: { life: 1.4, gravity: 1100, drag: 0.4 },
    grape: { life: 0.8, gravity: 900, drag: 0.5 },
    heart: { life: 1.8, gravity: -40, drag: 1.2 },
  };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 6, size: 0.7 + Math.random() * 0.6,
      });
    }
  }
  function drawBits(c, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      const kind = BITS[b.kind];
      const age = t - b.at;
      if (age > kind.life || age < 0) {
        if (age > kind.life) bits.splice(i, 1);
        continue;
      }
      b.vx *= Math.exp(-kind.drag * dt);
      b.vy = b.vy * Math.exp(-kind.drag * dt) + kind.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      c.save();
      c.globalAlpha = Math.min(1, (kind.life - age) * 2.5);
      c.translate(b.x, b.y);
      c.rotate(b.spin * age);
      c.scale(b.size, b.size);
      if (b.kind === "spark") sparkle(c, 0, 0, 7);
      else if (b.kind === "heart") {
        Art.heart(c, 0, 0, 14);
        c.fillStyle = "#ff5b8a";
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = INK;
        c.stroke();
      } else {
        c.beginPath();
        if (b.kind === "wax") c.ellipse(0, 0, 1.6, 2.4, 0, 0, TAU);
        else c.arc(0, 0, b.kind === "grape" ? 3.4 : 1.8, 0, TAU);
        c.fillStyle = b.kind === "crumb" ? "#d79a4e" : b.kind === "wax" ? "#fff6e4" : "#7a2a9a";
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = INK;
        c.stroke();
      }
      c.restore();
    }
  }

  // ---------- Les Kafpoints d'or ----------

  // Couchés par terre, ou en piles (au pied de l'estrade, sur ses marches, sur la table, sur la galerie) :
  // la pièce saute en tournant quand on passe dessus. Une pluie tombe du plafond au sacre.
  const FLOOR_COINS = [[118, 734], [236, 744], [520, 745], [640, 744], [812, 747], [1046, 745], [1200, 748], [1290, 746], [1420, 740], [1572, 738]].map(([x, y]) => ({ x, y, at: -99 }));
  const PILES = [
    { x: 738, y: 744, n: 8, r: 17 }, { x: 772, y: 750, n: 3, r: 13 }, { x: 706, y: 750, n: 2, r: 12 },
    { x: 1116, y: 745, n: 9, r: 17 }, { x: 1082, y: 751, n: 4, r: 13 }, { x: 1148, y: 750, n: 2, r: 12 },
    { x: 786, y: 617, n: 5, r: 13 }, { x: 1068, y: 617, n: 4, r: 13 },
    { x: 650, y: 635, n: 4, r: 11 },
    { x: 1350, y: 394, n: 5, r: 13 },
  ].map((pile, i) => ({ ...pile, seed: i * 31 + 7, at: -99 }));
  const hopOf = (at, t) => {
    const s = t - at;
    return s >= 0 && s < 0.9 ? s / 0.9 : 0;
  };
  function floorCoins(c, t) {
    for (const coin of FLOOR_COINS) {
      const hop = hopOf(coin.at, t);
      if (hop) goldCoin(c, coin.x, coin.y - 11 - Math.sin(hop * Math.PI) * 34, 12, Math.cos(hop * 14));
      else flatCoin(c, coin.x, coin.y, 12);
    }
    for (const pile of PILES) coinPile(c, pile.x, pile.y, pile.n, pile.r, pile.seed, hopOf(pile.at, t));
  }
  const rain = [];
  function coinRain(t) {
    for (let i = 0; i < 26; i += 1) {
      rain.push({ at: t + Math.random() * 1.2, x: 690 + Math.random() * 470, y: -20 - Math.random() * 60, vx: (Math.random() - 0.5) * 70, vy: 60 + Math.random() * 120, floor: FLOOR - 6 + Math.random() * 12, spin: 6 + Math.random() * 10, r: 6 + Math.random() * 3, landed: false });
    }
  }
  function drawRain(c, t, dt) {
    for (let i = rain.length - 1; i >= 0; i -= 1) {
      const coin = rain[i];
      const age = t - coin.at;
      if (age < 0) continue;
      if (age > 4.5) {
        rain.splice(i, 1);
        continue;
      }
      if (!coin.landed) {
        coin.vy += 1500 * dt;
        coin.x += coin.vx * dt;
        coin.y += coin.vy * dt;
        if (coin.y >= coin.floor) {
          coin.y = coin.floor;
          if (coin.vy > 260) {
            coin.vy *= -0.35;
            coin.vx *= 0.5;
          } else coin.landed = true;
        }
      }
      c.save();
      c.globalAlpha = Math.min(1, (4.5 - age) * 1.5);
      if (coin.landed) flatCoin(c, coin.x, coin.y, coin.r);
      else goldCoin(c, coin.x, coin.y, coin.r, Math.cos(age * coin.spin));
      c.restore();
    }
  }

  // L'or qui brille : une étincelle de temps en temps sur un cadre, le trône, la rambarde… (heure commune).
  const GOLD = [[834, 146], [1020, 146], [834, 318], [1020, 318], [927, 112], [858, 380], [990, 380], [925, 333], [870, 600], [980, 600], [1530, 316], [1602, 616], [1660, 316], [1294, 132], [1520, 132], [1395, 175], [1395, 265], [1214, 256], [328, 590], [585, 590], [284, 610], [621, 610], [1041, 450], [150, 466], [388, 220], [554, 220], [620, 158], [1242, 360], [1460, 360]];
  function glints(c, t) {
    const every = 0.33;
    const n = Math.floor(t / every);
    for (let k = 0; k < 3; k += 1) {
      const m = n - k;
      const age = t - m * every;
      if (age > 0.9) continue;
      const [x, y] = GOLD[Math.floor(seeded(m * 7 + 3)() * GOLD.length)];
      sparkle(c, x, y, 9 * Math.sin((age / 0.9) * Math.PI), "#fffbe0");
    }
  }

  // ---------- Le roi ----------

  const throne = { sitters: new Map(), king: null, kingName: "", since: -99 };
  const USURPER = ["Descends de mon trône.", "Qui t'a permis ?", "C'est MON trône.", "Un usurpateur. Charmant."];
  const DISGRACE = ["Bon débarras.", "Au cachot !", "Hahaha. Adieu.", "Un de moins."];
  const IDLE = ["Mon peuple m'adore.", "Je suis dehors. Mais je vois tout.", "Un Kafpoint de plus, un.", "Les bobots sont sages, aujourd'hui.", "Qui a touché à mon trône ?", "Vive moi."];

  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  function portraitSays(i, face, line, t, dur = 3.4) {
    portraits[i].face = face;
    portraits[i].until = t + dur;
    const p = PORTRAITS[i];
    if (line) note(`portrait-${i}`, P((p.x1 + p.x2) / 2), P(p.top.y1 / K - 6), line, t, { dur, tail: true });
  }

  // Qui est assis sur le trône, depuis quand : le premier est le roi, les autres sont refoulés (chaque écran
  // fait de même avec tout le monde, donc chacun voit la même chose).
  function royals(t, crowd) {
    const seated = crowd.filter((p) => p.body.sit && p.body.ground === THRONE.seat);
    for (const p of seated) if (!throne.sitters.has(p.id)) throne.sitters.set(p.id, t);
    for (const id of [...throne.sitters.keys()]) if (!seated.some((p) => p.id === id)) throne.sitters.delete(id);
    let king = null;
    for (const p of seated) {
      const at = throne.sitters.get(p.id);
      if (!king || at < king.at || (at === king.at && String(p.id) < String(king.p.id))) king = { p, at };
    }
    for (const p of seated) if (king && p !== king.p) eject(p, t);
    const id = king ? king.p.id : null;
    if (id === throne.king) return;
    if (id) crowned(king.p, t);
    else if (throne.king) note("throne", P(THRONE.x), P(330), "Le trône est libre.", t, { dur: 2.2 });
    throne.king = id;
    throne.kingName = king ? king.p.name : "";
    throne.since = t;
  }

  function eject(person, t) {
    const body = person.body;
    const side = body.x < P(THRONE.x) ? -1 : 1;
    Object.assign(body, { sit: false, ground: null, vy: -620, vx: side * 380 });
    body.y -= 2;
    throne.sitters.delete(person.id);
    sfx("whoosh", THRONE.x, 520, 0.6);
    note(`eject-${person.id}`, body.x, body.y - 100, "Le trône est pris.", t, { dur: 2 });
  }

  function crowned(person, t) {
    lights.feast = t;
    coinRain(t);
    sfx("jackpot", THRONE.x, 500, 0.8);
    sfx("applause", THRONE.x, 500, 0.5);
    const name = person.name.length > 16 ? `${person.name.slice(0, 15)}…` : person.name;
    note("crowned", P(THRONE.x), P(300), `Vive Sa Majesté ${name} !`, t, { big: true, color: "#ffd23e", dur: 3 });
    portraitSays(0, "nah", pick(USURPER, person, t, 5), t + 1.4, 3.6);
    for (const st of armors) st.jolt = t + 0.3;
  }

  // Le roi assis fait ↓ : la trappe s'ouvre (pas plus d'une fois toutes les 5 s).
  function openTrap(person, t) {
    if (t - trap.at < OPEN + 2.4) return;
    trap.at = t;
    sfx("thunk", TRAP.x, TRAP.y, 0.9);
    sfx("whoosh", TRAP.x, TRAP.y, 0.6);
    note(`decree-${person.id}`, person.body.x, person.body.y - 112, "Disgrâce !", t, { big: true, color: "#ffd23e", dur: 1.6 });
  }

  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ devant un objet se voit donc chez tout
  // le monde. Les tirages viennent de qui a appuyé et d'où (sa position part avec la touche) : les mêmes partout.

  // Le prisonnier du moment, le même qu'aux Oubliettes (un toutes les deux heures, ?prisonnier= en force un).
  const PRISONERS = [
    { face: "rizvolution", knock: ["À bas le Bon Roi !", "Libérez le riz !", "La rizvolution vous entend."], far: ["…à bas le Bon Roi…", "…libérez le riz…"] },
    { face: "killer", knock: ["Je t'entends, là-haut.", "Ouvre. Juste un peu.", "Ennemi public n°1. Bonjour."], far: ["…je m'évade mardi…", "…j'entends tout…"] },
    { face: "tocar", knock: ["Qui est là ? … Toc qui ?", "Elle était drôle, ma blague !", "Toc toc ! … Ah, c'est toi."], far: ["…c'était drôle pourtant…", "…toc toc… ?"] },
  ];
  const FORCED = PRISONERS.findIndex((p) => p.face === new URLSearchParams(location.search).get("prisonnier"));
  const prisonerAt = (t) => PRISONERS[FORCED >= 0 ? FORCED : Math.floor(t / 7200) % PRISONERS.length];
  // La nuit, il dort (WorldSky.asleep, comme aux Oubliettes) : on le réveille en toquant, il ne crie plus.
  const prisonerAsleep = (t) => Boolean(window.WorldSky?.asleep("prisonnier", t));
  const SLEEPY_KNOCK = ["…zzz… hein ? Quoi ?", "Il est quelle heure, là ?", "Laissez-moi dormir…"];

  const ARMOR_LINES = window.WorldMaps.noel(["Halte !", "Rien à signaler.", "Vive le roi Kafkalino !", "Je ne bouge pas. Jamais.", "Garde à vous.", "C'est vide, là-dedans. Ou pas."], ["Halte ! Même le Père Noël.", "Rien à signaler. Sauf un sapin.", "Vive le roi Kafkalino ! Et joyeux Noël !", "Je ne bouge pas. Même pour les cadeaux.", "Garde à vous. Il gèle, dans cette armure.", "C'est vide, là-dedans. Ou plein de papillotes."]);
  const MIC_LINES = window.WorldMaps.noel(["Un, deux… Oyez, oyez !", "Oyez ! Le roi est dehors.", "Un, deux… ça marche ?"], ["Un, deux… Oyez, oyez, joyeux Noël !", "Oyez ! Le roi distribue les cadeaux.", "Un, deux… Vive le vent ?"]);
  // Une cuisse de poulet en main, 40 s (on la mange en trois bouchées). Le serveur la met dans la main (Maps.hold) :
  // tout le lieu la voit, ceux qui arrivent aussi, et elle nous suit d'un lieu à l'autre. Elle rassasie un peu (faim,
  // besoins.js), une fois par cuisse ; pas de cuisse tant qu'on tient déjà quelque chose.
  function serve(person, t, crowd = []) {
    // Les mains prises : pas de cuisse en main, mais on mange quand même un morceau au plat.
    const held = person.isMe ? Maps.hold?.("poulet") : true;
    if (person.isMe) feast("poulet", held ? { f: 30 } : { f: 15 }, t);
    DISHES.poulet.at = t;
    sfx("pop", 396, 600, 0.6);
    note(`serve-${person.id}`, person.body.x, person.body.y - 100, held ? "Une cuisse de poulet !" : "Un morceau de poulet.", t, { dur: 1.8 });
    if (window.WorldMaps.desktop && crowd.filter((p) => Math.abs(p.body.x / K - 445) < 190 && Math.abs(p.body.y / K - 600) < 110).length > 1) {
      burst("heart", 445, 560, 5, t, { spread: 90, up: 70, area: 35 });
      note("banquet-together", P(445), P(520), "Le banquet devient un repas de famille.", t, { dur: 2.5, color: "#ffd75a" });
    }
  }
  // Ce que le banquet rend (faim, soif ; besoins.js), une fois par plat toutes les 6 s : on ne se remplit pas en
  // tapant ↓ à la chaîne.
  const FED = new Map();
  function feast(dish, gain, t) {
    if (t - (FED.get(dish) ?? -99) < 6) return;
    FED.set(dish, t);
    Maps.nourish?.(gain);
  }

  // ↓ devant : x et la demi-largeur de la zone, en coordonnées de l'image.
  const USES = [
    { x: 445, half: 215, use: (p, t, crowd) => serve(p, t, crowd) },
    {
      x: TRAP.x, half: 70,
      use: (p, t) => {
        if (trapOpen(t)) return;
        const who = prisonerAt(t);
        sfx("thunk", TRAP.x, TRAP.y, 0.5);
        note("knock", P(TRAP.x), P(TRAP.y - 110), "Toc toc.", t, { dur: 1.2 });
        note("below", P(TRAP.x), P(TRAP.y - 110), pick(prisonerAsleep(t) ? SLEEPY_KNOCK : who.knock, p, t, 7), t, { at: t + 1.1, dur: 3, face: who.face, muffled: true });
      },
    },
    ...ARMORS.map((a, i) => ({
      x: a.use, half: 44,
      use: (p, t, crowd = []) => {
        armors[i].jolt = t;
        sfx("clong", a.x, 530, 0.6);
        note(`armor-${i}`, P(a.x), P(470), pick(ARMOR_LINES, p, t, 11 + i), t, { dur: 2.6, tail: true });
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x / K - a.x) < 110).length > 1) {
          burst("spark", a.x, 500, 5, t, { spread: 40, up: 50 });
          note(`armor-salute-${i}`, P(a.x), P(438), "La garde salue toute la file.", t, { dur: 2.2, tail: true });
        }
      },
    })),
  ];

  // L'objet devant lequel on se tient (au sol, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || !FLOORS.includes(body.ground) || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => Math.abs(x - u.x) <= u.half) || null;
  }

  // Atterrir quelque part.
  function landed(person, ground, t) {
    const x = person.body.x / K;
    if (ground === TABLE_TOP) {
      for (const [key, dish] of Object.entries(DISHES)) {
        const mid = (dish.box[0] + dish.box[2]) / 2;
        if (Math.abs(mid - x) < 80) dish.at = t + Math.abs(mid - x) / 600;
        if (key.startsWith("verre") && Math.abs(mid - x) < 60) sfx("clink", mid, 610, 0.6);
      }
      sfx("thunk", x, 637, 0.35);
      burst("crumb", x, 632, 5, t, { spread: 120, up: 160, area: 30 });
    } else if (CHAIRS.some((chair) => chair.seat === ground || chair.top === ground)) sfx("squeak", x, 600, 0.4);
    else if (ground === LANTERN.top) {
      lights.lantern = t;
      sfx("pop", LANTERN.x, LANTERN.y, 0.5);
      burst("spark", LANTERN.x, LANTERN.y, 7, t, { spread: 90, up: 60, area: 20 });
      note("lantern", P(LANTERN.x), P(440), "Crrr…", t, { dur: 1.2 });
    } else if (ground === CHANDELIER.seat) {
      sfx("clink", CHANDELIER.x, 300, 0.7);
      sfx("jingle", CHANDELIER.x, 300, 0.25);
      if (lights.level > 0.5) burst("wax", CHANDELIER.x, 280, 4, t, { spread: 140, up: 20, area: 100 });
    } else if (ground === THRONE.crown) {
      sfx("coin", THRONE.jewel[0], THRONE.jewel[1], 0.5);
      burst("spark", THRONE.jewel[0], THRONE.jewel[1], 6, t, { spread: 80, up: 40, area: 30 });
    } else if (THRONE.orbs.includes(ground) || ground === NEWEL) sfx("clink", x, 370, 0.3);
    else if (ground === MIC.top) {
      sfx("larsen", MIC.x, MIC.y, 0.7);
      note("mic", P(MIC.x), P(400), pick(MIC_LINES, person, t, 13), t, { dur: 2.4 });
    } else if (ground === PORTRAITS[0].top) {
      portraits[0].kiss = t;
      portraitSays(0, "mwah", "Mwah.", t, 2.4);
      sfx("mwah", 927, 230, 0.7);
      burst("heart", 927, 260, 3, t, { spread: 50, up: 50, area: 30 });
    } else if (ground === PORTRAITS[1].top) {
      portraitSays(1, "argent", "Plaqué argent ?!", t, 3);
      sfx("coin", 1294, 230, 0.5);
    } else if (ground === PORTRAITS[2].top) {
      portraitSays(2, "seksi", "Je sais.", t, 3);
      sfx("mwah", 1520, 230, 0.4);
    } else if (ARMORS.some((a) => a.helmet === ground)) {
      const i = ARMORS.findIndex((a) => a.helmet === ground);
      armors[i].bonk = t;
      sfx("clong", ARMORS[i].x, 510, 0.55);
      note(`armor-${i}`, P(ARMORS[i].x), P(440), "Clong !", t, { dur: 1.2 });
    } else if (ARMORS.some((a) => a.pedestal === ground)) sfx("thunk", x, 677, 0.35);
    else if (ground === RAIL && x > HORN.table[0] && x < HORN.table[1]) sfx("scratch", x, 340, 0.6);
    else {
      const rec = RECORDS.find((r) => r.top === ground);
      if (rec) {
        rec.speed = 14;
        sfx("coin", rec.x, rec.y, 0.5);
        burst("spark", rec.x, rec.y, 5, t, { spread: 70, up: 40, area: 40 });
      }
    }
  }

  // S'asseoir quelque part (le trône a sa propre logique).
  function sat(person, ground, t) {
    const x = person.body.x / K;
    if (ground === TABLE_TOP) {
      const say = (text) => note(`table-${person.id}`, person.body.x, person.body.y - 96, text, t, { dur: 2 });
      if (x > 335 && x < 455) {
        serve(person, t);
      } else if (x >= 455 && x < 500) {
        DISHES.raisin.at = t;
        if (person.isMe) feast("raisin", { f: 8, t: 4 }, t);
        burst("grape", 478, 600, 3, t, { spread: 60, up: 120 });
        say("Un grain de raisin.");
      } else if (x >= 500 && x < 565) {
        DISHES.pain.at = t;
        if (person.isMe) feast("pain", { f: 15 }, t);
        burst("crumb", 525, 605, 8, t, { spread: 90, up: 120, area: 20 });
        sfx("crunch", 525, 610, 0.5);
        say("Croûte royale.");
      } else if (Math.abs(x - 285) < 40 || Math.abs(x - 621) < 40) {
        DISHES[x < 450 ? "verreG" : "verreD"].at = t;
        if (person.isMe) feast("verre", { t: 20 }, t);
        sfx("clink", x, 610, 0.7);
        say("Santé !");
      } else say("On ne s'assoit pas sur la table du roi.");
    } else if (CHAIRS.some((chair) => chair.seat === ground)) sfx("squeak", x, 640, 0.4);
    else if (ground === HORN.seat && !playing(t)) {
      music.at = t;
      music.played = -1;
      note("horn", P(HORN.x), P(210), "♪ Un air royal ♪", t, { dur: 2.2 });
    }
  }

  // Un Kafpoint du sol passe sous les pieds de quelqu'un qui marche : il saute.
  // (Les piles aussi : sur la marche de l'estrade, la table ou la galerie, pour qui y marche.)
  function kickCoins(person, from, to, t) {
    if (Math.abs(person.body.vx) < 40) return;
    const y = person.body.y / K;
    const floor = FLOORS.includes(person.body.ground);
    for (const coin of [...FLOOR_COINS, ...PILES]) {
      if ((coin.n ? Math.abs(coin.y - y) > 16 : !floor) || (from - coin.x) * (to - coin.x) > 0 || t - coin.at < 1.2) continue;
      coin.at = t;
      sfx("coin", coin.x, coin.y, coin.n ? 0.3 : 0.18);
    }
  }

  // Quelqu'un court devant une tapisserie : elle ondule.
  function gusts(person, t) {
    const body = person.body;
    if (Math.abs(body.vx) < 140) return;
    const x = body.x / K;
    const y = body.y / K;
    for (const banner of BANNERS) {
      const [x1, y1, x2, y2] = banner.box;
      if (x < x1 - 10 || x > x2 + 10 || y < y1 || y > y2 + 300) continue;
      if (t - banner.gust.at < 0.7) continue;
      banner.gust = { at: t, dir: Math.sign(body.vx), power: clamp(Math.abs(body.vx) / 250, 0.6, 1.5) * 4.5 };
    }
  }

  const seen = new WeakMap();
  function uses(t, crowd) {
    royals(t, crowd);
    armorLook(t, crowd);
    // La trappe : son bout de sol part quand elle s'ouvre, revient quand elle se referme.
    const open = trapOpen(t);
    if (open !== trap.open) {
      trap.open = open;
      trapFloor(open);
    }
    for (const person of crowd) {
      const body = person.body;
      const x = body.x / K;
      const fall = falling(body);
      const was = seen.get(person) || { down: true, landed: body.landed, sit: body.sit, x, fall, ground: body.ground };
      const down = Boolean(body.k & KEY.down);
      if (down && !was.down) {
        // Le roi, déjà assis, ouvre la trappe ; sinon, l'objet devant soi.
        if (body.sit && was.sit && body.ground === THRONE.seat && person.id === throne.king) openTrap(person, t);
        else useAt(person)?.use(person, t, crowd);
      }
      if (body.landed !== was.landed && body.ground) landed(person, body.ground, t);
      if (body.sit && !was.sit) sat(person, body.ground, t);
      if (body.ground && was.ground) kickCoins(person, was.x, x, t);
      gusts(person, t);
      if (fall && !was.fall) {
        sfx("whoosh", TRAP.x, FLOOR, 0.7);
        note(`fall-${person.id}`, P(TRAP.x), P(FLOOR - 120), "Disgracié !", t, { big: true, color: "#ff7a8a", dur: 1.6 });
        portraitSays(0, "smarre", pick(DISGRACE, person, t, 17), t + 0.6, 3);
      }
      seen.set(person, { down, landed: body.landed, sit: body.sit, x, fall, ground: body.ground });
    }
  }

  // Les flèches au-dessus de ma tête : ↓ devant un objet, ↑ au pied d'une tapisserie où l'on grimpe, et le
  // rappel de la trappe quand je viens d'être couronné.
  function chip(ctx, x, y, dir = 1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1a1030";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 6 * dir);
    ctx.lineTo(x, y + 5 * dir);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y + 6 * dir);
    ctx.lineTo(x + 5, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }
  function hints(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    const body = me?.body;
    if (!body || body.climb) return;
    const y = body.y - 92 + Math.sin(t * 6) * 4;
    if (body.sit && body.ground === THRONE.seat && me.id === throne.king && t - throne.since < 9 && !trapOpen(t)) {
      const head = body.y - Art.topOf(me);
      chip(ctx, body.x + 34, head - 22, 1);
      ctx.save();
      ctx.font = `700 11px ${Art.FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(20, 10, 30, .85)";
      ctx.strokeText("la trappe", body.x + 50, head - 22);
      ctx.fillStyle = "#ffe08a";
      ctx.fillText("la trappe", body.x + 50, head - 22);
      ctx.restore();
      return;
    }
    if (body.sit || !body.ground || Math.abs(body.vx) > 60) return;
    const zone = climbs.find((z) => body.x >= z.x1 && body.x <= z.x2 && Math.abs(body.y - z.y2) < 3);
    if (zone) chip(ctx, body.x, y, -1);
    else if (useAt(me)) chip(ctx, body.x, y, 1);
  }

  // ---------- Par-dessus les joueurs ----------

  // Le roi : une couronne flotte au-dessus de son pseudo, « SA MAJESTÉ » au-dessus.
  function royalty(ctx, t, crowd) {
    const king = crowd.find((p) => p.id === throne.king);
    if (!king) return;
    const head = king.body.y - Art.topOf(king);
    const x = king.body.x;
    const y = head - 24 + Math.sin(t * 2.4) * 1.6;
    const pop = ease((t - throne.since) / 0.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    crown(ctx, 0, 0, 24, t);
    ctx.font = `700 11px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(30, 12, 20, .9)";
    ctx.strokeText("SA MAJESTÉ", 0, -25);
    ctx.fillStyle = "#ffd75a";
    ctx.fillText("SA MAJESTÉ", 0, -25);
    ctx.restore();
  }

  // La cuisse de poulet tenue en main (WorldArt, comme un verre : « sac-poulet ») : une bouchée par tiers, puis l'os.
  Art?.defineDrinks?.({ "sac-poulet": { glass: "pilon", food: true } }, {
    pilon(c, style, level) {
      const bites = level > 0.67 ? 0 : level > 0.34 ? 1 : level > 0.04 ? 2 : 3;
      drumstick(c, 0, -13, 0, bites);
    },
  });

  // Le cri étouffé du prisonnier qui monte de l'escalier, de temps en temps (heure commune).
  function farVoice(t) {
    const every = 83;
    const n = Math.floor(t / every);
    const s = t - n * every;
    if (s < 30 || s > 30.1 || seeded(n * 5 + 1)() > 0.55 || prisonerAsleep(t)) return;
    const who = prisonerAt(t);
    note("far", P(70), P(470), who.far[Math.floor(seeded(n * 5 + 2)() * who.far.length)], t, { dur: 3.4, face: who.face, muffled: true });
  }
  // Le roi du portrait parle tout seul, de temps en temps.
  function portraitIdle(t) {
    const every = 61;
    const n = Math.floor(t / every);
    const s = t - n * every;
    if (s < 40 || s > 40.1 || t < portraits[0].until || seeded(n * 3 + 2)() > 0.6) return;
    portraitSays(0, null, IDLE[Math.floor(seeded(n * 3 + 4)() * IDLE.length)], t, 3.4);
  }

  // ---------- Ce qui bouge ----------

  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    uses(t, crowd);
    farVoice(t);
    portraitIdle(t);
    playTune(t);
    lights.level += (lightTarget(t) - lights.level) * (1 - Math.exp(-dt * 2.5));
    const image = salle();
    if (!image) return;
    const level = lights.level;
    // L'éclairage de nuit n'arrive qu'à minuit ; avant, la pièce garde sa lumière.
    const dark = window.WorldSky?.deepNight?.() ?? 0;
    onImage(ctx, (c) => {
      windowLight(c);
      banners(c, image, t, crowd);
      PORTRAITS.forEach((p, i) => painting(c, p, i, t));
      putCut(c, cutsFor(image).horn);
      plaque(c);
      records(c, image, t, dt);
      helmets(c, image, t, dt);
      dishes(c, image, t);
      trapDoor(c, image, t);
      floorCoins(c, t);
      chandelier(c, t, level);
    });
    // La nuit : le voile, troué par les lumières.
    veil(ctx, 0.52 * dark, [
      { x: P(LANTERN.x), y: P(LANTERN.y), r: P(300), k: 0.85 },
      { x: P(328), y: P(545), r: P(260), k: 0.9 * level },
      { x: P(585), y: P(545), r: P(260), k: 0.9 * level },
      { x: P(CHANDELIER.x), y: P(290), r: P(420), k: 0.85 * level },
      { x: P(308), y: P(350), r: P(170), k: 0.45 },
      { x: P(637), y: P(350), r: P(170), k: 0.45 },
      { x: P(THRONE.x), y: P(470), r: P(280), k: throne.king ? 0.5 : 0 },
    ]);
    onImage(ctx, (c) => {
      lantern(c, t);
      tableCandles(c, t, level);
      chandelier(c, t, level, true);
      glints(c, t);
      drawRain(c, t, dt);
      drawTunes(c, t);
    });
  }

  // Devant les personnages : qui tombe par la trappe passe derrière son bord ; puis les éclats, la couronne du
  // roi, les cuisses de poulet, les bulles et les flèches.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const image = salle();
    onImage(ctx, (c) => {
      if (image && crowd.some((p) => falling(p.body))) {
        c.save();
        c.beginPath();
        c.rect(TRAP.x - TRAP.rx - 6, TRAP.y, (TRAP.rx + 6) * 2, 941 - TRAP.y);
        c.ellipse(TRAP.x, TRAP.y, TRAP.inRx, TRAP.inRy, 0, 0, Math.PI);
        c.clip("evenodd");
        cover(c, image, TRAP.x - TRAP.rx - 6, TRAP.y, TRAP.x + TRAP.rx + 6, 941);
        c.restore();
      }
      if (image && crowd.some((p) => onGallery(p.body))) putCut(c, cutsFor(image).rail, veil.layer());
      drawBits(c, t, dt);
    });
    royalty(ctx, t, crowd);
    if (document.documentElement.classList.contains("kafapp") && crowd.some((p) => Math.abs(p.body.x / K - THRONE.x) < 250 && Math.abs(p.body.y / K - THRONE.y) < 230)) {
      const pulse = (Math.sin(t * 4.5) + 1) / 2;
      ctx.save(); ctx.globalAlpha = 0.16 + pulse * 0.28; ctx.strokeStyle = "#ffd75a"; ctx.lineWidth = 1.5 + pulse * 1.5;
      ctx.beginPath(); ctx.ellipse(P(THRONE.jewel[0]), P(THRONE.jewel[1]), P(25 + pulse * 18), P(8 + pulse * 6), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    drawNotes(ctx, t);
    hints(ctx, t, crowd);
  }

  Maps.define({
    id: "trone",
    sceneBow(t) {
      armors.forEach((state, index) => { state.bow = t + index * .36; });
    },
    name: "La Salle du trône",
    indoor: true,
    art: { salle: "/assets/monde/trone/salle.webp?v=1" },
    spawn: SPAWN,
    surfaces,
    climbs,
    exits: [
      // L'arche de l'escalier en colimaçon : on redescend sur la corniche des Oubliettes, devant leur porte.
      { to: "oubliettes", door: { x: P(ARCH.x), w: P(ARCH.w), y: P(FLOOR) }, spawn: { x: 1204, y: 221, d: -1 } },
      // Par la trappe ouverte : on tombe aux Oubliettes, sur le toit de la cellule.
      { side: "bottom", x1: P(TRAP.x1 - 20), x2: P(TRAP.x2 + 20), y: P(FLOOR + 60), to: "oubliettes", spawn: { x: 490, y: 92, d: 1 } },
    ],
    paintSky,
    animateSky,
    animate,
    animateFront,
  });
})();
