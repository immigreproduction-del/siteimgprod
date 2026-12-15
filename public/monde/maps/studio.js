/* Le studio Immigré Production — l'intérieur du bâtiment en briques rouges des Toits (↓ devant sa porte, la
   porte capitonnée ramène devant). Le décor est une illustration (assets/monde/studio/salle.webp) où l'écran
   et les carreaux de la fenêtre sont troués : par l'écran passe la vidéo (screen.js), par la fenêtre le vrai
   ciel. Le code écrit ce que l'illustration laisse vide (le logo dans la médaille, les affiches (la maison, puis les pochettes
   d'OUGA SEXE et de K Kom Kanet, de vrais sons : affiche-*.webp), les vraies
   pochettes des singles dans les cadres de la mezzanine, ON AIR, le bandeau du titre) et fait vivre le reste : les VU-mètres et les LED de la
   console, les membranes des enceintes et du caisson, les platines, les pads, les lampes, le frigo.
   Le grand écran reste éteint tant que personne n'a rien lancé (pas de musique en continu, ce n'est pas la
   boîte) ; ↓ devant la console ouvre la régie (regie.js), où l'on colle un lien YouTube : il part une fois au lieu (Maps.share), qui le relaie avec son heure, et tout le studio
   voit et entend la même vidéo au même moment, ceux qui entrent ensuite compris.
   Tout réagit, et ce que chacun fait se voit chez tous (touches, sauts, atterrissages et sièges partent
   avec les gestes ; les tirages viennent de qui l'a fait et d'où) :
   - ↓ devant : le portemanteau, le rack de gauche (larsen), la console (la régie), le rack de droite
     (écho), le micro de la cabine (on chante : des notes sortent, ON AIR passe en direct, les VU-mètres
     s'affolent), la platine de gauche et celle de droite (scratch), les pads (un motif), le caisson (BOOM) ;
   - s'asseoir : le fauteuil (il pivote, et la régie s'ouvre), le tabouret sous le clavier (le piano
     s'ouvre, les notes sont relayées au studio), le canapé et ses accoudoirs, le rebord de la fenêtre, le poteau
     de la mezzanine, devant le frigo (une vraie canette, qu'on garde en main comme un verre du KafBar) ;
   - atterrir : l'étagère (la flight case s'ouvre, le carton saute, la plante, ON AIR grésille dessous), le
     portemanteau, les enceintes (la membrane cogne), l'ampli, la console (les LED s'affolent), le pot à
     crayons (ils volent), le fauteuil, l'écran (on te le fait remarquer), la cabine, la médaille (elle
     tourne), les platines, les pads, le clavier (un accord), l'étagère de droite (la lampe de bureau
     dessous s'éteint), le bac de vinyles, la rambarde, le canapé, le dossier (la pochette au-dessus
     brille), les plantes, le frigo ;
   - sans touche : le clavier joue sous les pieds, les pads sonnent sous les pas, le caisson est un
     trampoline qui fait tout trembler (BOOM), les enceintes battent sur la vidéo.
   Chemins : sol → bureau → enceintes → portemanteau → étagère ; sol → échelle → mezzanine → rambarde,
   canapé, dossier, poteau, haut de l'écran, rebord de la fenêtre, frigo → étagère de droite ; sol → clavier
   → platines, pads → cabine ; sol → caisson (rebond, saut tenu : jusqu'à la mezzanine). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Physics = window.WorldPhysics;
  const { sparkle } = window.Props;
  const { W, IMG, SIGN } = Maps;
  const { INK, seeded } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  // Ce qui est posé sur l'image se dessine directement en coordonnées de l'image (onImage).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const salle = () => Maps.studio?.img?.salle || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  // Le parquet : les pieds au milieu des tapis, devant les meubles.
  const FLOOR = 832;
  const ground = { x1: -60, y1: P(FLOOR), x2: W + 60, y2: P(FLOOR), solid: true };
  // La porte capitonnée, au bord gauche : ↓ devant ramène sur les Toits.
  const DOOR = { x: 142, w: 112 };

  // Le mur de gauche : l'étagère (la flight case, le carton, la plante), le caisson ON AIR au-dessus de la
  // porte, le portemanteau.
  const SHELF = span(47, 369, 324);
  const CASE_TOP = span(120, 270, 284);
  const BOX_TOP = span(274, 348, 297);
  const POT_TOP = span(52, 96, 283);
  const ON_AIR = { x: 146, y: 426, x1: 80, x2: 212, rect: [84, 411, 124, 30] };
  const COAT = { x: 268, top: span(256, 280, 503) };

  // La régie : les deux enceintes sur pied (leurs membranes), l'ampli, le bureau, la console, le pot à
  // crayons, le fauteuil (assise et dossier), l'écran et son dessus.
  const SPEAKERS = [
    { top: span(320, 394, 486), rect: [314, 481, 86, 98], woofer: [363, 541, 23], tweeter: [363, 504.5, 11] },
    { top: span(792, 866, 486), rect: [786, 481, 86, 98], woofer: [822, 541, 23], tweeter: [822, 504.5, 11] },
  ];
  const AMP_TOP = span(338, 380, 609);
  const DESK = [span(300, 386, 659), span(794, 866, 659)];
  const CONSOLE = { x1: 388, x2: 792, top: span(388, 792, 598) };
  const CUP = { x: 815, top: span(803, 828, 613) };
  // Le fauteuil, vu de dos (il fait face à la console) : on saute sur son assise (le coussin rouge, relevé sur
  // l'illustration) et on s'y assoit, devant le dossier : on reste bien visible.
  const CHAIR = { x: 530, seat: span(498, 618, 721, { seat: true }) };
  const SCREEN = { x: 420.5, y: 349, w: 345.5, h: 178.5, top: span(413, 774, 340) };
  // Les petites fenêtres des VU-mètres, en haut de la console, et ses deux rangées de LED.
  const METERS = [[417, 432], [439, 454], [469, 482], [491, 506], [526, 541], [635, 650], [655, 669]];
  const LEDS = [...Array.from({ length: 8 }, (_, i) => 552 + i * 10.4), ...Array.from({ length: 10 }, (_, i) => 682 + i * 10.6)];

  // L'échelle de la mezzanine, et la mezzanine : son plancher (devant le frigo, on s'y accroupit pour
  // prendre une canette), le poteau du coin, la rambarde (pas devant le canapé), le canapé, ses accoudoirs
  // et son dossier, le rebord de la fenêtre et sa plante, le frigo et la plante posée dessus.
  const LADDER = { x1: 893, x2: 962 };
  const MEZZ = 326;
  const FRIDGE = { x: 1595, x1: 1541, x2: 1650, top: 146, glass: [1551, 157, 89, 153] };
  const FRIDGE_SPOT = span(FRIDGE.x1 + 4, FRIDGE.x2 - 2, MEZZ, { seat: true });
  const MEZZ_FLOOR = [span(836, FRIDGE.x1 + 4, MEZZ), FRIDGE_SPOT, span(FRIDGE.x2 - 2, 1720, MEZZ)];
  const POST = span(788, 838, 223, { seat: true });
  const RAIL = [span(843, 1000, 261), span(1372, 1540, 261)];
  const SOFA = { seat: span(1004, 1368, 271, { seat: true }), back: span(1042, 1326, 204) };
  const ARMS = [span(998, 1040, 231, { seat: true }), span(1328, 1370, 231, { seat: true })];
  const SILL = span(1384, 1446, 236, { seat: true });
  const SILL_POT = span(1452, 1484, 231);
  const FRIDGE_TOP = [span(1543, 1576, 147), span(1628, 1650, 147)];
  const FRIDGE_POT = span(1580, 1624, 116);
  const WINDOW = [1408, 102, 73, 124];
  const DISCS = [[1033, 120], [1162, 120], [1295, 120]];
  const DISC_R = 38;
  const CRATE_L = { x1: 895, x2: 990 };

  // La cabine : le haut de son cadre, la médaille dorée posée dessus, la vitre, le micro, le casque pendu,
  // les deux spots du plafond.
  const BOOTH = { top: span(992, 1378, 432), glass: [1012, 452, 346, 206], mic: [1153, 545], phones: [1303, 553], spots: [[1085, 460], [1238, 460]] };
  // La médaille : le centre et le rayon mesurés sur l'illustration (r : le bord extérieur, face : le disque
  // doré à l'intérieur du liseré sombre, où se pose le logo).
  const MEDAL = { x: 1188, y: 392.75, r: 49, face: 39, top: span(1165, 1209, 345) };

  // Le coin beatmaking : les deux platines, les pads (5 × 3), le petit moniteur derrière, le clavier, le
  // tabouret, la lampe de bureau, l'étagère de droite et son bac de vinyles, le caisson de basse (un
  // trampoline) et les bacs posés au sol.
  const DECKS = [
    { x: 1307, y: 638, rx: 46, ry: 13, top: span(1262, 1360, 629) },
    { x: 1517, y: 638, rx: 46, ry: 13, top: span(1466, 1564, 629) },
  ];
  const PADS = { x: 1376, y: 633, cw: 13.4, ch: 7.8, cols: 5, rows: 3, top: span(1364, 1460, 628) };
  const PAD_COLORS = ["#ff5fb4", "#ffd23e", "#ff9a3c", "#7dff6a", "#4fe0ff"];
  const MONITOR_TOP = span(1400, 1500, 591);
  const BENCH = span(1218, 1258, 660);
  const KEYS = { x1: 1258, x2: 1464, y: 688, count: 31, top: span(1258, 1464, 688) };
  const STOOL_X = 1313;
  const STOOL = span(1276, 1350, 734, { seat: true });
  const LAMP = { bulb: [1540, 576], x1: 1500, x2: 1595 };
  const SHELF_R = span(1472, 1645, 496);
  const CRATE_R = span(1502, 1583, 441);
  const SUB = { x: 1578, cone: [1560, 763, 46], top: span(1504, 1652, 697, { bounce: 1180 }) };

  // Les suspensions du plafond (leur ampoule) et les affiches du mur de gauche.
  const LAMPS = [[156, 96], [442, 96], [705, 140]];
  const POSTERS = [[100, 110, 146, 162], [291, 152, 99, 136], [475, 140, 127, 168]];

  const surfaces = [
    ground,
    SHELF, CASE_TOP, BOX_TOP, POT_TOP, COAT.top,
    ...SPEAKERS.map((s) => s.top), AMP_TOP, ...DESK, CONSOLE.top, CUP.top, CHAIR.seat, SCREEN.top,
    ...MEZZ_FLOOR, POST, ...RAIL, SOFA.seat, SOFA.back, ...ARMS, SILL, SILL_POT, ...FRIDGE_TOP, FRIDGE_POT,
    BOOTH.top, MEDAL.top,
    ...DECKS.map((d) => d.top), PADS.top, MONITOR_TOP, BENCH, KEYS.top, STOOL, SHELF_R, CRATE_R, SUB.top,
  ];
  const climbs = [{ x1: P(LADDER.x1), x2: P(LADDER.x2), y1: P(MEZZ), y2: P(FLOOR) + 2 }];
  const SPAWN = { x: P(212), y: P(FLOOR) - 2, d: 1 };

  // ---------- Petits outils ----------

  // Un objet de l'image découpé tel quel (son rectangle, ou le disque qu'il contient), pour le faire
  // bouger par-dessus l'original. null si l'image ne se lit pas.
  function cutPiece(image, rect, round = false) {
    try {
      const [x, y, w, h] = rect;
      const s = pixels(image);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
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
  const drawPiece = (c, piece) => piece && c.drawImage(piece.canvas, piece.x, piece.y, piece.w, piece.h);

  // La rambarde de la mezzanine, détourée barreau par barreau : ses pixels bleu-gris (la main courante, les barreaux)
  // et leur contour noir, sans le canapé ni le frigo derrière. Elle repasse devant ceux qui marchent là-haut.
  const RAIL_BAND = [836, 259, 884, 67];
  function cutRail(image) {
    try {
      const [x, y, w, h] = RAIL_BAND;
      const s = pixels(image);
      const canvas = document.createElement("canvas");
      const cw = (canvas.width = Math.round(w * s));
      const ch = (canvas.height = Math.round(h * s));
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, cw, ch);
      const data = g.getImageData(0, 0, cw, ch);
      const d = data.data;
      const cool = new Uint8Array(cw * ch);
      for (let i = 0; i < cw * ch; i += 1) {
        const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
        const lum = 0.3 * r + 0.59 * gg + 0.11 * b;
        cool[i] = b >= r + 4 && b - r < 60 && Math.abs(gg - r) < 24 && lum < 105 ? 1 : 0;
      }
      const near = (px, py) => {
        for (let dy = -3; dy <= 3; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
          const qx = px + dx, qy = py + dy;
          if (qx >= 0 && qy >= 0 && qx < cw && qy < ch && cool[qy * cw + qx]) return true;
        }
        return false;
      };
      const keep = new Uint8Array(cw * ch);
      for (let py = 0; py < ch; py += 1) for (let px = 0; px < cw; px += 1) {
        const i = py * cw + px;
        const lum = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
        keep[i] = cool[i] || (lum < 34 && near(px, py)) ? 1 : 0;
      }
      // Seulement la main courante (en haut de la bande) et les barreaux : les colonnes sombres sur presque toute
      // la hauteur. Le reste (le cadre du frigo, les caisses, les objets sombres derrière) n'en fait pas partie.
      const top = Math.round(11 * s), y0 = Math.round(12 * s), y1 = Math.round(57 * s), pad = Math.round(1.5 * s);
      const post = new Uint8Array(cw);
      for (let px = 0; px < cw; px += 1) {
        let n = 0;
        for (let py = y0; py < y1; py += 1) n += keep[py * cw + px];
        if (n >= (y1 - y0) * 0.85) for (let q = Math.max(0, px - pad); q <= Math.min(cw - 1, px + pad); q += 1) post[q] = 1;
      }
      for (let py = 0; py < ch; py += 1) for (let px = 0; px < cw; px += 1) {
        const i = py * cw + px;
        if (!keep[i] || (py > top && !post[px])) d[i * 4 + 3] = 0;
      }
      g.putImageData(data, 0, 0);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }
  let rail;
  // Devant ceux qui sont sur le plancher de la mezzanine : la rambarde ; devant celui qui est sur le fauteuil : le
  // dossier (qui pivote avec lui). Seulement autour d'eux, pour ne rien cacher d'autre.
  function frontCovers(ctx, t, crowd) {
    const image = salle();
    if (!image) return;
    if (rail === undefined) rail = cutRail(image);
    for (const person of crowd || []) {
      const body = person.body;
      if (!body || person.vanish) continue;
      const x = body.x / K, y = body.y / K;
      const box = [x - 48, y - 140, 96, 150];
      if (rail && (MEZZ_FLOOR.includes(body.ground) || (Math.abs(y - MEZZ) < 3 && x > 836 && !body.climb))) {
        onImage(ctx, (c) => {
          c.beginPath();
          c.rect(...box);
          c.clip();
          drawPiece(c, rail);
        });
      }
    }
  }

  // « Boing » : l'objet s'étire en hauteur, puis s'élargit, de moins en moins. Il ne rapetisse jamais et
  // reste ancré en bas (ou en haut, s'il est pendu) : sa copie recouvre toujours l'original de l'image.
  const kicks = new Map();
  const kick = (key, t) => kicks.set(key, t);
  const since = (key, t) => t - (kicks.get(key) ?? -99);
  function boing(c, piece, key, t, amount = 0.2, top = false) {
    const age = since(key, t);
    if (!piece || age < 0 || age > 1.3) return;
    const e = Math.exp(-age * 3.6);
    const wave = Math.sin(age * 20);
    const ax = piece.x + piece.w / 2;
    const ay = top ? piece.y : piece.y + piece.h;
    c.save();
    c.translate(ax, ay);
    c.scale(1 + amount * 0.55 * Math.max(0, -wave) * e, 1 + amount * Math.max(0, wave) * e);
    c.translate(-ax, -ay);
    drawPiece(c, piece);
    c.restore();
  }
  // Une membrane qui cogne : le disque grossit depuis son centre, sans jamais rapetisser.
  function pump(c, piece, amount) {
    if (!piece || amount < 0.004) return;
    const cx = piece.x + piece.w / 2;
    const cy = piece.y + piece.h / 2;
    c.save();
    c.translate(cx, cy);
    c.scale(1 + amount, 1 + amount);
    c.translate(-cx, -cy);
    drawPiece(c, piece);
    c.restore();
  }

  // Ce que l'image donne une fois chargée : les objets découpés qui bougent.
  let picked = null;
  function readArt(image) {
    const cut = (rect, round) => cutPiece(image, rect, round);
    const disc = ([x, y, r]) => cut([x - r, y - r, r * 2, r * 2], true);
    return {
      flightCase: cut([116, 280, 160, 46]),
      box: cut([270, 292, 82, 34]),
      plantShelf: cut([0, 228, 112, 98]),
      onAir: cut([74, 402, 146, 50]),
      coat: cut([232, 494, 74, 298]),
      speakers: SPEAKERS.map((s) => cut(s.rect)),
      woofers: SPEAKERS.map((s) => disc(s.woofer)),
      tweeters: SPEAKERS.map((s) => disc(s.tweeter)),
      cup: cut([800, 600, 32, 60]),
      chair: cut([478, 618, 152, 196]),
      amp: cut([334, 604, 50, 56]),
      plantMezz: cut([815, 118, 150, 142]),
      plantHang: cut([1400, 405, 100, 170]),
      plantSill: cut([1440, 196, 56, 56]),
      plantFridge: cut([1540, 40, 132, 80]),
      plantFloor: cut([0, 630, 64, 170]),
      medal: cut([MEDAL.x - MEDAL.r, MEDAL.y - MEDAL.r, MEDAL.r * 2, MEDAL.r * 2], true),
      stool: cut([1268, 726, 90, 92]),
      lamp: cut([1505, 536, 84, 118]),
      crate: cut([1498, 404, 90, 92]),
      crates: cut([1578, 612, 94, 84]),
      sub: disc(SUB.cone),
      shades: LAMPS.map(([x, y]) => cut([x - 36, 0, 72, y + 8])),
      phones: cut([1282, 524, 44, 64]),
      mic: cut([1100, 505, 78, 152]),
    };
  }

  // ---------- Décor fixe : l'illustration et ce qu'on écrit dessus ----------

  // L'illustration est peinte avec le ciel (layers.sky) : son écran troué laisse voir la vidéo, glissée
  // sous la toile, et sa fenêtre trouée le vrai ciel (animateSky).
  function paintSky(ctx) {
    seasonSync();
    const image = salle();
    if (!image) {
      fallback(ctx);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
    if (!picked) picked = readArt(image);
    if (leaf === undefined) leaf = readLeaf(image);
    if (bulb === undefined) bulb = readBulb(image);
    onImage(ctx, (c) => {
      if (Maps.desktop) studioCarpets(c, image);
      posters(c);
      if (leaf) c.drawImage(leaf.canvas, leaf.x, leaf.y, leaf.w, leaf.h);
    });
    // Le trou où passe la vidéo (screen.js la glisse sous la toile).
    ctx.clearRect(P(SCREEN.x), P(SCREEN.y), P(SCREEN.w), P(SCREEN.h));
  }

  // Sans l'image (pas encore chargée, ou introuvable) : les murs, le sol et la mezzanine en aplats.
  function fallback(ctx) {
    ctx.fillStyle = "#7a2a22";
    ctx.fillRect(0, 0, W, Maps.H);
    ctx.fillStyle = "#5a3018";
    ctx.fillRect(0, P(FLOOR) - 10, W, Maps.H - P(FLOOR) + 10);
    ctx.fillRect(P(836), P(MEZZ) - 4, W - P(836), P(30));
    ctx.clearRect(P(SCREEN.x), P(SCREEN.y), P(SCREEN.w), P(SCREEN.h));
  }

  // Le vrai ciel derrière la fenêtre de la mezzanine : peint par-dessous l'illustration, il n'apparaît que là.
  function animateSky(ctx, t) {
    if (!salle() || !window.WorldSky) return;
    const [x, y, w, h] = WINDOW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(P(x), P(y), P(w), P(h));
    ctx.clip();
    window.WorldSky.backdrop(ctx, t);
    ctx.restore();
  }

  // Dans l'illustration, les feuilles de la plante de l'étagère passent devant le cadre de la première affiche ;
  // l'affiche peinte par-dessus les recouvrait. On garde donc les pixels verts de l'original, avec leur liseré
  // sombre, pour les repeindre par-dessus l'affiche (undefined : pas encore lu, null : illisible).
  const LEAF = [60, 200, 120, 90];
  let leaf;
  // L'ampoule de la lampe de bureau, éteinte : les pixels jaunes de l'illustration (sous l'abat-jour), passés
  // en verre gris sombre, pour les poser sur l'ampoule quand la lampe est coupée (undefined : pas encore lue).
  const BULB = [1508, 560, 56, 34];
  let bulb;
  function readBulb(image) {
    try {
      const [x, y, w, h] = BULB;
      const s = pixels(image);
      const cw = Math.round(w * s);
      const ch = Math.round(h * s);
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const g = canvas.getContext("2d");
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, cw, ch);
      const data = g.getImageData(0, 0, cw, ch);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i];
        const gr = px[i + 1];
        const b = px[i + 2];
        // Jaune et orangé chaud (l'ampoule et son bord), pas le métal noir de l'abat-jour ni le mur rouge.
        const warm = r > 150 && gr > 95 && gr > b * 1.35 && gr > r * 0.45;
        if (!warm) {
          px[i + 3] = 0;
          continue;
        }
        // On garde le modelé de l'ampoule (plus claire au centre), en gris bleuté éteint.
        const light = (r + gr) / 510;
        px[i] = 44 + 40 * light;
        px[i + 1] = 40 + 38 * light;
        px[i + 2] = 52 + 44 * light;
        px[i + 3] = 255;
      }
      g.putImageData(data, 0, 0);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }

  function readLeaf(image) {
    try {
      const [x, y, w, h] = LEAF;
      const s = pixels(image);
      const cw = Math.round(w * s);
      const ch = Math.round(h * s);
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const g = canvas.getContext("2d");
      g.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, cw, ch);
      const data = g.getImageData(0, 0, cw, ch);
      const px = data.data;
      const green = new Uint8Array(cw * ch);
      for (let i = 0; i < green.length; i += 1) {
        const r = px[i * 4];
        const gr = px[i * 4 + 1];
        const b = px[i * 4 + 2];
        if (gr > 60 && gr > r * 1.12 && gr > b * 1.15) green[i] = 1;
      }
      const keep = new Uint8Array(cw * ch);
      const reach = Math.ceil(1.5 * s);
      for (let j = 0; j < ch; j += 1) {
        for (let i = 0; i < cw; i += 1) {
          if (!green[j * cw + i]) continue;
          for (let dj = -reach; dj <= reach; dj += 1) {
            for (let di = -reach; di <= reach; di += 1) {
              const jj = j + dj;
              const ii = i + di;
              if (jj >= 0 && jj < ch && ii >= 0 && ii < cw && di * di + dj * dj <= reach * reach) keep[jj * cw + ii] = 1;
            }
          }
        }
      }
      for (let i = 0; i < keep.length; i += 1) px[i * 4 + 3] = keep[i] ? 255 : 0;
      g.putImageData(data, 0, 0);
      return { canvas, x, y, w, h };
    } catch {
      return null;
    }
  }

  // Les trois affiches du mur : la maison, puis deux vrais sons d'Immigré Production (OUGA SEXE, K Kom Kanet).
  function posters(c) {
    const [x1, y1, w1, h1] = POSTERS[0];
    c.save();
    c.beginPath();
    c.rect(x1, y1, w1, h1);
    c.clip();
    c.fillStyle = "#2a1712";
    c.fillRect(x1, y1, w1, h1);
    const glow = c.createRadialGradient(x1 + w1 / 2, y1 + 74, 4, x1 + w1 / 2, y1 + 74, 90);
    glow.addColorStop(0, "rgba(255, 200, 90, .55)");
    glow.addColorStop(1, "rgba(255, 200, 90, 0)");
    c.fillStyle = glow;
    c.fillRect(x1, y1, w1, h1);
    // Les montagnes du logo, en grand derrière.
    c.fillStyle = "#4a2a1c";
    c.beginPath();
    c.moveTo(x1, y1 + h1);
    c.lineTo(x1 + 34, y1 + 108);
    c.lineTo(x1 + 58, y1 + 128);
    c.lineTo(x1 + 92, y1 + 92);
    c.lineTo(x1 + w1, y1 + 130);
    c.lineTo(x1 + w1, y1 + h1);
    c.closePath();
    c.fill();
    c.restore();
    if (!Maps.imageContain(c, IMG.ip, x1 + w1 / 2 - 40, y1 + 34, 80, 80)) Ink.signText(c, "IMMIGRÉ", x1 + w1 / 2, y1 + 74, { size: 24, color: "#ffd23e", seed: 3 });
    Ink.signText(c, "STUDIO", x1 + w1 / 2, y1 + 18, { size: 17, color: "#ffe9b0", seed: 4, line: 3 });
    Ink.signText(c, "ON ENREGISTRE ICI", x1 + w1 / 2, y1 + 140, { size: 11, color: "#ffd23e", seed: 5, line: 2.4 });

    // Les deux affiches de droite : de vrais sons d'Immigré Production, avec leur vraie pochette (la
    // pochette en carré, le titre en dessous sur un bandeau sombre, lisible de loin).
    affiche(c, POSTERS[1], salle() && Maps.studio?.img?.ouga, ["OUGA SEXE"], "#c81e2a");
    affiche(c, POSTERS[2], salle() && Maps.studio?.img?.kkk, ["K KOM KANET", "SYNTHWAVE"], "#2b1d52");
  }

  // Une affiche de son : fond de la couleur du son, la pochette en carré en haut, le titre dessous.
  function affiche(c, [x, y, w, h], img, lines, color) {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
    c.fillStyle = "rgba(0, 0, 0, .28)";
    c.fillRect(x, y + w, w, h - w);
    if (img && img.complete && img.naturalWidth) c.drawImage(img, x, y, w, w);
    c.restore();
    const room = h - w;
    Ink.signText(c, lines[0], x + w / 2, y + w + room * (lines[1] ? 0.36 : 0.5), { size: lines[1] ? 15 : 18, color: "#fff6d8", seed: 6, line: 1.6 });
    if (lines[1]) Ink.signText(c, lines[1], x + w / 2, y + w + room * 0.74, { size: 10, color: "#ffd23e", seed: 8, line: 2.2 });
  }

  // La plaque sous un cadre : le titre du son, rapetissé pour tenir sur la plaque (et coupé s'il le faut).
  const DISC_TITLES = ["OUGA x REVIVE", "LPS 2", "AEEM"];
  // Un bandeau sombre à liseré doré posé sur le bas du cadre (il recouvre la petite plaque de l'illustration,
  // trop minuscule pour qu'on y lise quoi que ce soit) : le titre en lettres dorées, rapetissé pour tenir.
  const PLAQUE_W = 76;   // dans le fond sombre du cadre, sans mordre sur sa baguette dorée
  function plaque(c, x, title) {
    let text = String(title).toUpperCase();
    c.save();
    c.textAlign = "center";
    c.textBaseline = "middle";
    let size = 11.5;
    c.font = `800 ${size}px ${SIGN}`;
    while (size > 8.5 && c.measureText(text).width > PLAQUE_W - 8) {
      size -= 0.5;
      c.font = `800 ${size}px ${SIGN}`;
    }
    // Encore trop long : on laisse tomber la parenthèse (« (Synthwave) »), puis on coupe.
    if (c.measureText(text).width > PLAQUE_W - 8) text = text.replace(/s*[([].*$/, "") || text;
    while (text.length > 3 && c.measureText(text).width > PLAQUE_W - 8) text = `${text.slice(0, -2).trimEnd()}…`;
    Art.roundRect(c, x - PLAQUE_W / 2, 159, PLAQUE_W, 18, 3);
    c.fillStyle = "#21140a";
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = "#e0a93a";
    c.stroke();
    c.fillStyle = "#ffe29a";
    c.fillText(text, x, 168.5);
    c.restore();
  }

  // ---------- Les pochettes des singles ----------
  // Les trois cadres de la mezzanine montrent de vraies pochettes des sons d'Immigré Production (le catalogue
  // SoundCloud du site, /api/tracks, chaque pochette une seule fois) : trois autres chaque jour, changées à
  // minuit heure de Paris, le même tirage pour tout le monde. Tant qu'elles ne sont pas là (catalogue
  // injoignable, image pas encore chargée), le disque d'or de l'illustration reste, avec son titre d'origine.
  const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
  const parisDay = () => Math.round(Date.parse(`${PARIS_DAY.format(new Date())}T00:00:00Z`) / 86400000);
  const COVER = 72;   // le côté d'une pochette, dans le fond sombre du cadre (coordonnées de l'image)
  let singles = null; // [{ title, art }], trié par pochette pour que tout le monde tire dans le même ordre
  let wall = { day: -1, count: -1, covers: [], checked: -99 };
  function loadSingles() {
    if (singles) return;
    singles = [];
    fetch("/api/tracks")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const seen = new Set();
        for (const track of data?.tracks || []) {
          const art = String(track.artwork || "");
          if (!/^https:\/\/i\d\.sndcdn\.com\/artworks-/.test(art) || seen.has(art)) continue;
          seen.add(art);
          singles.push({ title: String(track.title || "").trim(), art: art.replace("-t500x500.", "-t300x300.") });
        }
        singles.sort((a, b) => (a.art < b.art ? -1 : 1));
      })
      .catch(() => {});
  }
  // Les pochettes du jour (on regarde l'heure de Paris toutes les 10 s, pour changer à minuit pile).
  function todaysCovers(t) {
    loadSingles();
    if (t - wall.checked < 10 && wall.count === singles.length) return wall.covers;
    wall.checked = t;
    const day = parisDay();
    if (day === wall.day && wall.count === singles.length) return wall.covers;
    const rand = seeded(day * 7919 + 13);
    const pool = singles.slice();
    const covers = [];
    while (covers.length < DISCS.length && pool.length) {
      const pick = pool.splice(Math.floor(rand() * pool.length), 1)[0];
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.src = pick.art;
      covers.push({ title: pick.title, img });
    }
    wall = { day, count: singles.length, covers, checked: t };
    return covers;
  }
  // Une pochette posée dans le cadre : un liseré sombre, une ombre portée dans le fond, un léger vernis.
  function drawCover(c, img, x, y) {
    const h = COVER / 2;
    c.save();
    c.fillStyle = "rgba(0, 0, 0, .45)";
    c.fillRect(x - h + 2, y - h + 3, COVER, COVER);
    c.drawImage(img, x - h, y - h, COVER, COVER);
    const gloss = c.createLinearGradient(x - h, y - h, x + h, y + h);
    gloss.addColorStop(0, "rgba(255, 255, 255, .14)");
    gloss.addColorStop(0.45, "rgba(255, 255, 255, 0)");
    gloss.addColorStop(1, "rgba(0, 0, 0, .12)");
    c.fillStyle = gloss;
    c.fillRect(x - h, y - h, COVER, COVER);
    c.lineWidth = 2;
    c.strokeStyle = "#141018";
    c.strokeRect(x - h, y - h, COVER, COVER);
    c.restore();
  }

  // ---------- Bulles et petites particules ----------

  // Ce que dit le décor (l'ingé son, la cabine, le frigo…), en coordonnées de la carte. Une nouvelle
  // bulle de la même clé remplace l'autre.
  const notes = new Map();
  function note(key, x, y, text, t, { big = false, color = "#5b4a60", dur = 2.6 } = {}) {
    notes.set(key, { x, y, text, at: t, big, color, dur });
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
      ctx.globalAlpha = Math.min(1, age * 6, (n.dur - age) * 3);
      ctx.font = n.big ? `800 18px ${SIGN}` : `500 12px ${Art.FONT}`;
      const w = ctx.measureText(n.text).width + (n.big ? 22 : 18);
      const h = n.big ? 30 : 22;
      const pop = n.big ? 1 + 0.25 * Math.max(0, 1 - age * 4) : 1;
      ctx.translate(clamp(n.x, w / 2 + 4, W - w / 2 - 4), Math.max(h, n.y - h / 2));
      ctx.scale(pop, pop);
      Art.roundRect(ctx, -w / 2, -h / 2, w, h, n.big ? 12 : 9);
      ctx.fillStyle = n.big ? "rgba(32, 16, 24, .92)" : "rgba(246, 234, 222, .95)";
      ctx.fill();
      ctx.lineWidth = n.big ? 2.4 : 1.4;
      ctx.strokeStyle = n.color;
      ctx.stroke();
      ctx.fillStyle = n.big ? n.color : "#2a2230";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.text, 0, 1);
      ctx.restore();
    }
  }

  // Notes de musique, poussière, étincelles, crayons, vinyles, buée du frigo, en coordonnées de l'image.
  const bits = [];
  const BITS = {
    note: { life: 2.2, gravity: -60, drag: 1.4 },
    dust: { life: 1.6, gravity: 70, drag: 2.5 },
    spark: { life: 0.8, gravity: 0, drag: 2 },
    pencil: { life: 1.2, gravity: 1100, drag: 0.4 },
    vinyl: { life: 1.3, gravity: 1200, drag: 0.3 },
    mist: { life: 1.4, gravity: 40, drag: 2 },
    can: { life: 0.7, gravity: 1300, drag: 0.2 },
  };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0, vx = 0, color = null } = {}) {
    if (bits.length > 360) return;
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t, color,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: vx + (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 8, size: 0.75 + Math.random() * 0.5, seed: Math.random() * TAU,
        double: Math.random() < 0.4,
      });
    }
  }
  // Une note de musique : une croche (ou deux, liées).
  function musicNote(c, color, double) {
    c.fillStyle = color;
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    const head = (hx, hy) => {
      c.beginPath();
      c.ellipse(hx, hy, 4.6, 3.4, -0.4, 0, TAU);
      c.fill();
      c.stroke();
    };
    head(-4, 6);
    c.fillRect(-0.4, -10, 2.2, 16);
    c.strokeRect(-0.4, -10, 2.2, 16);
    if (double) {
      head(8, 3);
      c.fillRect(11.6, -13, 2.2, 16);
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(13, -13);
      c.lineTo(13, -9);
      c.lineTo(0, -6);
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(1.8, -10);
      c.quadraticCurveTo(9, -6, 7, 1);
      c.stroke();
    }
  }
  function drawBits(c, t, dt) {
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
      if (b.kind === "note" || b.kind === "mist") b.x += Math.sin(age * 5 + b.seed) * 20 * dt;
      c.save();
      c.globalAlpha = Math.min(1, (kind.life - age) * 2.5);
      c.translate(b.x, b.y);
      if (b.kind === "note") {
        c.rotate(Math.sin(age * 4 + b.seed) * 0.3);
        c.scale(b.size * 1.2, b.size * 1.2);
        musicNote(c, b.color || "#ffd23e", b.double);
      } else if (b.kind === "dust" || b.kind === "mist") {
        c.globalAlpha *= b.kind === "dust" ? 0.45 : 0.4;
        c.beginPath();
        c.arc(0, 0, 2.5 + age * (b.kind === "dust" ? 6 : 14), 0, TAU);
        c.fillStyle = b.kind === "dust" ? "#e6cdb4" : "#e8f6ff";
        c.fill();
      } else if (b.kind === "pencil") {
        c.rotate(b.spin * age);
        c.fillStyle = b.color || "#ffd23e";
        c.fillRect(-1.6, -8, 3.2, 14);
        c.fillStyle = "#f2c9a0";
        c.beginPath();
        c.moveTo(-1.6, 6);
        c.lineTo(1.6, 6);
        c.lineTo(0, 10);
        c.closePath();
        c.fill();
      } else if (b.kind === "vinyl") {
        c.rotate(b.spin * age);
        c.scale(1, 0.85);
        c.beginPath();
        c.arc(0, 0, 11, 0, TAU);
        c.fillStyle = "#15121c";
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = INK;
        c.stroke();
        c.beginPath();
        c.arc(0, 0, 4, 0, TAU);
        c.fillStyle = b.color || "#ff5fb4";
        c.fill();
      } else if (b.kind === "can") {
        c.rotate(b.spin * age);
        Art.roundRect(c, -4, -7, 8, 14, 2);
        c.fillStyle = b.color || "#4fe0ff";
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = INK;
        c.stroke();
      } else sparkle(c, 0, 0, 7);
      c.restore();
    }
  }

  // ---------- Le rythme ----------

  // Une mesure à 120 BPM sur l'horloge commune : les enceintes, les VU-mètres, les pads et les platines
  // battent ensemble chez tout le monde. On ne lit pas le son de la vidéo : c'est le studio qui danse.
  const BEAT = 0.5;
  const beatOf = (t) => (t / BEAT) % 1;
  const punch = (t) => Math.exp(-beatOf(t) * 6);
  const wiggle = (t, i) => 0.5 + 0.5 * Math.sin(t * (5.3 + i * 1.7) + i * 2.1) * Math.sin(t * (2.1 + i * 0.6));
  const music = () => Boolean(window.WorldScreen?.playing());

  // Les moments forts, partagés par tout le studio (on les vit au même instant chez chacun).
  let singAt = -99;      // quelqu'un chante dans la cabine
  let larsenAt = -99;
  let boomAt = -99;
  let lampOffAt = -99;   // la lampe de bureau, éteinte une minute quand on lui atterrit dessus
  let fridgeAt = -99;
  const singing = (t) => t - singAt < 3.2;
  const live = (t) => t - singAt < 5;

  // ---------- Ce qui bouge sur l'image ----------

  // ON AIR, au-dessus de la porte : il clignote au même rythme que celui de la façade, sur les Toits (la
  // radio tourne) ; quand on chante dans la cabine, il reste allumé, en direct.
  function onAirBlink(t) {
    if (live(t)) return 0.85 + 0.15 * Math.sin(t * 9);
    return clamp((0.5 + 0.5 * Math.cos((t / 1.3) * TAU) - 0.3) * 3, 0, 1);
  }
  function onAir(c, t) {
    boing(c, picked?.onAir, "onair", t, 0.12);
    const [x, y, w, h] = ON_AIR.rect;
    let blink = onAirBlink(t);
    if (since("onair", t) < 0.8) blink *= 0.4 + 0.6 * (Math.sin(t * 60) > 0 ? 1 : 0);
    c.save();
    Art.roundRect(c, x, y, w, h, 4);
    const fill = c.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, blink > 0.5 ? "#ff5a5a" : "#6a2a30");
    fill.addColorStop(1, blink > 0.5 ? "#d81f2c" : "#4a1c22");
    c.fillStyle = fill;
    c.fill();
    c.restore();
    if (blink > 0.5) {
      c.save();
      c.globalCompositeOperation = "screen";
      glow(c, x + w / 2, y + h / 2, 90, 0.35 * blink, [255, 60, 70]);
      c.restore();
    }
    Ink.signText(c, live(t) ? "EN DIRECT" : "ON AIR", x + w / 2, y + h / 2 + 1, { size: live(t) ? 17 : 20, color: blink > 0.5 ? "#fff6d8" : "#a8737a", seed: 21, line: 2.6 });
  }

  function glow(c, x, y, r, alpha, [red, green, blue]) {
    if (alpha < 0.005) return;
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${alpha})`);
    g.addColorStop(0.35, `rgba(${red}, ${green}, ${blue}, ${alpha * 0.4})`);
    g.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Les suspensions : un cône de lumière chaude, qui frémit un peu, et les poussières qui y dansent.
  // Elles sautent quand le caisson cogne.
  const MOTES = Array.from({ length: 26 }, (_, i) => {
    const r = seeded(40 + i);
    return { lamp: i % 3, x: r() * 2 - 1, y: r(), speed: 0.03 + r() * 0.05, phase: r() * TAU };
  });
  function lamps(c, t) {
    LAMPS.forEach(([x, y], i) => {
      boing(c, picked?.shades[i], `lamp${i}`, t, 0.08, true);
      const flicker = 0.92 + 0.08 * Math.sin(t * 13 + i * 3) * Math.sin(t * 7.1 + i);
      c.save();
      c.globalCompositeOperation = "screen";
      const cone = c.createLinearGradient(0, y, 0, y + 330);
      cone.addColorStop(0, `rgba(255, 214, 140, ${0.2 * flicker})`);
      cone.addColorStop(1, "rgba(255, 214, 140, 0)");
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(x - 22, y);
      c.lineTo(x + 22, y);
      c.lineTo(x + 120, y + 330);
      c.lineTo(x - 120, y + 330);
      c.closePath();
      c.fill();
      glow(c, x, y + 2, 46, 0.5 * flicker, [255, 220, 150]);
      c.restore();
    });
    c.save();
    for (const m of MOTES) {
      const [lx, ly] = LAMPS[m.lamp];
      const k = (m.y + t * m.speed) % 1;
      const px = lx + m.x * (20 + k * 90) + Math.sin(t * 0.7 + m.phase) * 8;
      const py = ly + 20 + k * 280;
      c.globalAlpha = 0.5 * Math.sin(k * Math.PI);
      c.fillStyle = "#fff2cc";
      c.fillRect(px, py, 1.6, 1.6);
    }
    c.restore();
  }

  // L'écran : sa lumière sur le mur et la console quand la vidéo tourne, et le bandeau du titre en
  // dessous (« lancé par … » quand c'est un choix de la régie).
  function screenLight(c, t) {
    if (!music()) return;
    const { x, y, w, h } = SCREEN;
    c.save();
    c.globalCompositeOperation = "screen";
    const a = 0.12 + 0.05 * punch(t) + 0.03 * Math.sin(t * 3.1);
    const light = c.createRadialGradient(x + w / 2, y + h / 2, h * 0.4, x + w / 2, y + h / 2, w * 0.9);
    light.addColorStop(0, `rgba(170, 200, 255, ${a})`);
    light.addColorStop(1, "rgba(170, 200, 255, 0)");
    c.fillStyle = light;
    c.fillRect(x - w * 0.5, y - h * 0.6, w * 2, h * 2.6);
    c.restore();
  }
  let marqueeText = "";
  function marquee(c, t) {
    const title = window.WorldScreen?.nowPlaying(t) || "";
    const by = playingNow()?.name ? ` · lancé par ${playingNow().name}${head.paused != null ? " · en pause" : ""}` : "";
    const idle = { halloween: "IMMIGRÉ PRODUCTION · NUIT D'HALLOWEEN", noel: "IMMIGRÉ PRODUCTION · JOYEUX NOËL" }[season()] || "IMMIGRÉ PRODUCTION · STUDIO";
    marqueeText = title ? `♪ ${title}${by}` : idle;
    const [x, y, w, h] = [488, 546, 210, 22];
    c.save();
    Art.roundRect(c, x, y, w, h, 5);
    c.fillStyle = "#120a0e";
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.rect(x + 4, y + 2, w - 8, h - 4);
    c.clip();
    c.font = `700 13px ${SIGN}`;
    c.textBaseline = "middle";
    const width = c.measureText(marqueeText).width + 60;
    const shift = (t * 38) % width;
    c.fillStyle = "#ffb43c";
    c.shadowColor = "rgba(255, 160, 40, .9)";
    c.shadowBlur = 6;
    for (let k = -1; k < 3; k += 1) c.fillText(marqueeText, x + w - shift + k * width - w + 8, y + h / 2 + 1);
    c.restore();
  }

  // La console : les VU-mètres (la musique, la voix, le larsen), les LED qui courent, et ce qui s'affole
  // quand on lui marche dessus.
  // Enveloppe commune aux deux voies. Les graves sollicitent surtout le
  // caisson, les aigus les tweeters. Les pads reprennent la même attaque.
  let padAt = -Infinity;
  function instrumentLevel(t, high=false) {
    if (!Maps.desktop || window.kafMotionReduced) return 0;
    let peak = Math.max(0, 1 - (t-padAt)*3.5) * (high ? .6 : 1);
    for(let i=pianoGlow.length-1;i>=0;i--){
      const n=pianoGlow[i], age=t-n.at;
      if(age>.38)break;
      const treble=(n.midi-48)/36;
      peak=Math.max(peak,(1-age/.38)*(.35+.65*(high?treble:1-treble)));
    }
    return clamp(peak,0,1);
  }
  function consoleLights(c, t) {
    const vocal = singing(t) ? 0.5 + 0.45 * wiggle(t * 1.6, 9) : 0;
    const larsen = t - larsenAt < 1.4;
    const stomp = since("console", t) < 0.6;
    METERS.forEach(([x1, x2], i) => {
      let level = 0.06 + 0.06 * wiggle(t, i);
      if (music()) level = 0.3 + 0.45 * punch(t + i * 0.03) * (0.6 + 0.4 * wiggle(t, i));
      level = Math.max(level, vocal * (i % 2 ? 0.9 : 1), instrumentLevel(t, i%2));
      if (larsen || stomp) level = 0.95;
      c.fillStyle = "#14100c";
      c.fillRect(x1, 600, x2 - x1, 10);
      const bars = Math.round(level * 7);
      for (let b = 0; b < bars; b += 1) {
        c.fillStyle = b < 4 ? "#6dff6a" : b < 6 ? "#ffd23e" : "#ff4d4d";
        c.fillRect(x1 + 1 + b * ((x2 - x1 - 2) / 7), 601.5, (x2 - x1 - 2) / 7 - 0.8, 7);
      }
    });
    c.save();
    c.globalCompositeOperation = "screen";
    LEDS.forEach((x, i) => {
      const chase = music() ? (Math.floor(t / BEAT) + i) % 6 === 0 : (Math.floor(t * 1.3) + i) % 9 === 0;
      if (!chase && !stomp) return;
      glow(c, x, 604, 6, stomp ? 0.9 : 0.75, i % 3 ? [255, 160, 60] : [120, 255, 120]);
    });
    c.restore();
  }

  // Les enceintes : la membrane bat sur la vidéo, cogne quand on atterrit dessus ou que le caisson tape.
  function speakers(c, t) {
    SPEAKERS.forEach((_, i) => {
      boing(c, picked?.speakers[i], `speaker${i}`, t, 0.08);
      if (since(`speaker${i}`, t) < 1.3) return;
      const hit = Math.max(0, 1 - since(`cone${i}`, t) * 3);
      const beat = music() ? punch(t) * 0.07 : 0;
      const boom = Math.max(0, 1 - (t - boomAt) * 2.5) * 0.12;
      pump(c, picked?.woofers[i], Math.max(beat, hit * 0.14, boom, instrumentLevel(t)*.14));
      pump(c, picked?.tweeters[i], Math.max(beat * 0.6, hit * 0.1, instrumentLevel(t,true)*.12));
    });
  }

  // Le caisson : la membrane respire, et cogne fort à chaque rebond. Il fait trembler tout le studio.
  function sub(c, t) {
    const age = t - boomAt;
    const hit = age < 0.9 ? Math.exp(-age * 5) * Math.abs(Math.cos(age * 30)) * 0.2 : 0;
    const beat = music() ? punch(t) * 0.05 : 0.008 * Math.sin(t * 2);
    pump(c, picked?.sub, Math.max(hit, beat, instrumentLevel(t)*.16));
    if (age < 0.7) {
      c.save();
      c.globalAlpha = Math.min(1, (0.7 - age) * 3);
      Ink.signText(c, "BOOM !", SUB.x, 660 - age * 50, { size: 26, color: "#ffd23e", seed: 31 });
      c.restore();
      // L'onde qui part du caisson.
      c.save();
      c.globalAlpha = 0.5 * (1 - age / 0.7);
      c.lineWidth = 3;
      c.strokeStyle = "#ffd23e";
      c.beginPath();
      c.arc(SUB.cone[0], SUB.cone[1], 40 + age * 260, 0, TAU);
      c.stroke();
      c.restore();
    }
  }

  // Les platines : elles tournent quand la musique passe, s'arrêtent sinon ; on les scratche (↓ devant,
  // ou en leur marchant dessus).
  const spin = [0, 0];
  function decks(c, t, dt) {
    DECKS.forEach((d, i) => {
      const age = since(`deck${i}`, t);
      if (age < 0.7) spin[i] += Math.cos(age * 28) * 22 * dt;
      else spin[i] += (music() ? 3.5 : 0.4) * dt;
      c.save();
      c.translate(d.x, d.y);
      c.scale(1, d.ry / d.rx);
      c.lineWidth = 2;
      c.strokeStyle = "rgba(255, 255, 255, .5)";
      c.beginPath();
      c.arc(0, 0, d.rx * 0.78, spin[i], spin[i] + 0.9);
      c.stroke();
      c.strokeStyle = "rgba(255, 255, 255, .25)";
      c.beginPath();
      c.arc(0, 0, d.rx * 0.55, spin[i] + Math.PI, spin[i] + Math.PI + 0.7);
      c.stroke();
      c.fillStyle = "#fff6d8";
      c.beginPath();
      c.arc(Math.cos(spin[i]) * 7, Math.sin(spin[i]) * 7, 2.4, 0, TAU);
      c.fill();
      c.restore();
    });
  }

  // Les pads : chacun s'allume quand il sonne ; sinon, une petite démo sur le rythme.
  const padHit = new Map();
  function hitPad(index, t, person) {
    padHit.set(index, t);
    if (!Maps.desktop) return;
    padAt=t;
    window.KafRecits?.cue("studio","pad",person,index);
  }
  function pads(c, t) {
    c.save();
    c.globalCompositeOperation = "screen";
    for (let row = 0; row < PADS.rows; row += 1) {
      for (let col = 0; col < PADS.cols; col += 1) {
        const index = row * PADS.cols + col;
        const age = t - (padHit.get(index) ?? -99);
        let a = age < 0.4 ? 1 - age / 0.4 : 0;
        if (music() && (Math.floor(t / BEAT) % PADS.cols) === col && row === (Math.floor(t / (BEAT * 4)) % PADS.rows)) a = Math.max(a, 0.55 * punch(t));
        if (a < 0.01) continue;
        const x = PADS.x + col * PADS.cw + PADS.cw / 2;
        const y = PADS.y + row * PADS.ch + PADS.ch / 2;
        const color = PAD_COLORS[col];
        const rgb = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
        glow(c, x, y, 16, 0.9 * a, rgb);
      }
    }
    c.restore();
  }

  // Le clavier : la touche sous les pieds s'enfonce.
  const keyDown = new Map();
  function keyboard(c, t) {
    const w = (KEYS.x2 - KEYS.x1) / KEYS.count;
    for (const [index, at] of keyDown) {
      const age = t - at;
      if (age > 0.35) {
        keyDown.delete(index);
        continue;
      }
      c.fillStyle = `rgba(60, 40, 90, ${0.45 * (1 - age / 0.35)})`;
      c.fillRect(KEYS.x1 + index * w + 0.5, KEYS.y + 1, w - 1, 15);
    }
  }

  // La cabine : ses spots, et quand on chante, la lumière rouge, le point REC, le casque qui balance.
  function booth(c, t) {
    const [x, y, w, h] = BOOTH.glass;
    const on = singing(t) ? 1 : 0;
    c.save();
    c.globalCompositeOperation = "screen";
    BOOTH.spots.forEach(([sx, sy], i) => {
      const flick = since("booth", t) < 0.8 ? (Math.sin(t * 50 + i) > 0 ? 1 : 0.2) : 1;
      glow(c, sx, sy + 30, 90, (0.16 + 0.1 * on) * flick, on ? [255, 90, 100] : [255, 210, 140]);
    });
    if (on) {
      c.fillStyle = `rgba(255, 50, 70, ${0.12 + 0.05 * Math.sin(t * 6)})`;
      c.fillRect(x, y, w, h);
    }
    c.restore();
    if (on) {
      c.save();
      c.globalAlpha = (t % 1) < 0.6 ? 1 : 0.25;
      c.fillStyle = "#ff2a3a";
      c.beginPath();
      c.arc(x + w - 30, y + 18, 6, 0, TAU);
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
      c.font = `700 11px ${SIGN}`;
      c.fillStyle = "#ffd6d6";
      c.textBaseline = "middle";
      c.fillText("REC", x + w - 21, y + 19);
      c.restore();
      // Les ondes qui partent du micro.
      const [mx, my] = BOOTH.mic;
      c.save();
      c.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const k = (t * 1.4 + i / 3) % 1;
        c.globalAlpha = 0.6 * (1 - k);
        c.strokeStyle = "#ffd23e";
        c.beginPath();
        c.arc(mx, my, 14 + k * 40, -0.7, 0.7);
        c.stroke();
        c.beginPath();
        c.arc(mx, my, 14 + k * 40, Math.PI - 0.7, Math.PI + 0.7);
        c.stroke();
      }
      c.restore();
    }
    if (on || since("phones", t) < 1.3) {
      const piece = picked?.phones;
      if (piece) {
        c.save();
        c.translate(piece.x + piece.w / 2, piece.y + 4);
        c.rotate(Math.sin(t * 5) * 0.12);
        c.translate(-(piece.x + piece.w / 2), -(piece.y + 4));
        drawPiece(c, piece);
        c.restore();
      }
    }
    if (on) boing(c, picked?.mic, "mic", t, 0.04);
  }

  // La médaille dorée : le logo d'Immigré, un reflet qui passe ; elle tourne quand on lui saute dessus.
  function medal(c, t) {
    const { x, y, face } = MEDAL;
    const age = since("medal", t);
    const turn = age < 1.6 ? (1 - Math.exp(-age * 3)) * TAU * 2 : 0;
    c.save();
    c.beginPath();
    c.arc(x, y, face - 0.5, 0, TAU);
    c.clip();
    c.translate(x, y);
    c.rotate(turn);
    if (IMG.ip) c.drawImage(IMG.ip, -face, -face, face * 2, face * 2);
    c.restore();
    shine(c, x, y, face - 0.5, t, 11);
  }

  // Un reflet qui balaie un disque doré (ou une pochette carrée), de temps en temps (period s), ou tout de
  // suite (kicked).
  function shine(c, x, y, r, t, period, kicked = -99, square = false) {
    const p = kicked >= 0 && kicked < 1.1 ? kicked / 1.1 : ((t + x * 0.013) % period) / 1.1;
    if (p > 1) return;
    c.save();
    c.beginPath();
    if (square) c.rect(x - r, y - r, r * 2, r * 2);
    else c.arc(x, y, r, 0, TAU);
    c.clip();
    c.globalCompositeOperation = "screen";
    const sx = x - r * 1.6 + p * r * 3.2;
    const band = c.createLinearGradient(sx - 14, y - r, sx + 14, y + r);
    band.addColorStop(0, "rgba(255, 255, 230, 0)");
    band.addColorStop(0.5, "rgba(255, 255, 230, .75)");
    band.addColorStop(1, "rgba(255, 255, 230, 0)");
    c.fillStyle = band;
    c.translate(sx, y);
    c.rotate(0.5);
    c.fillRect(-14, -r * 1.6, 28, r * 3.2);
    c.restore();
  }

  // Les cadres : la pochette du jour (ou le disque d'or tant qu'elle n'est pas là) et son titre ; ils
  // brillent chacun leur tour, et tout de suite quand on se tient sous eux.
  function discs(c, t) {
    const covers = todaysCovers(t);
    DISCS.forEach(([x, y], i) => {
      const age = since(`disc${i}`, t);
      const cover = covers[i];
      const ready = Boolean(cover?.img.complete && cover.img.naturalWidth);
      if (ready) drawCover(c, cover.img, x, y);
      plaque(c, x, ready ? cover.title : DISC_TITLES[i]);
      if (ready) shine(c, x, y, COVER / 2, t, 8 + i * 1.3, age, true);
      else shine(c, x, y, DISC_R, t, 8 + i * 1.3, age);
      if (age < 0.9) {
        c.save();
        c.globalAlpha = 1 - age / 0.9;
        sparkle(c, x + 22, y - 20, 9);
        sparkle(c, x - 18, y + 14, 6);
        c.restore();
      }
    });
  }

  // Le frigo : sa lumière froide, qui s'avive quand on l'ouvre (devant lui, accroupi).
  function fridge(c, t) {
    const [x, y, w, h] = FRIDGE.glass;
    const open = t - fridgeAt < 1.6 ? 1 - (t - fridgeAt) / 1.6 : 0;
    c.save();
    c.globalCompositeOperation = "screen";
    c.fillStyle = `rgba(170, 230, 255, ${0.06 + 0.02 * Math.sin(t * 1.7) + 0.3 * open})`;
    c.fillRect(x, y, w, h);
    glow(c, FRIDGE.x, 166, 60, 0.3 + 0.4 * open, [170, 230, 255]);
    c.restore();
  }

  // La lampe de bureau du coin beatmaking : allumée, sauf la minute après qu'on lui a sauté dessus.
  const lampOn = (t) => t - lampOffAt > 60 || (t - lampOffAt < 0.5 && Math.sin(t * 70) > 0);
  function deskLamp(c, t) {
    boing(c, picked?.lamp, "desklamp", t, 0.12);
    if (!lampOn(t)) {
      // Éteinte : la lueur peinte sur le mur s'efface en douceur (un dégradé sans bord), et l'ampoule devient grise.
      const [bx, by] = LAMP.bulb;
      c.save();
      c.globalCompositeOperation = "multiply";
      c.translate(bx - 4, by + 26);
      c.scale(1.25, 1);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 96);
      g.addColorStop(0, "rgba(70, 52, 84, .62)");
      g.addColorStop(0.45, "rgba(70, 52, 84, .4)");
      g.addColorStop(0.8, "rgba(70, 52, 84, .12)");
      g.addColorStop(1, "rgba(70, 52, 84, 0)");
      c.fillStyle = g;
      c.fillRect(-96, -96, 192, 192);
      c.restore();
      if (bulb) c.drawImage(bulb.canvas, bulb.x, bulb.y, bulb.w, bulb.h);
      return;
    }
    c.save();
    c.globalCompositeOperation = "screen";
    glow(c, LAMP.bulb[0], LAMP.bulb[1], 70, 0.35, [255, 200, 110]);
    c.restore();
  }

  // Le fauteuil : il pivote un peu quand on s'y assoit (ou qu'on lui saute dessus).
  function chair(c, t) {
    const age = since("chair", t);
    const piece = picked?.chair;
    if (!piece || age > 1.2) return;
    const e = Math.exp(-age * 3.2);
    c.save();
    c.translate(piece.x + piece.w / 2, piece.y + piece.h);
    c.rotate(Math.sin(age * 16) * 0.06 * e);
    c.scale(1.03, 1 + 0.04 * Math.max(0, Math.sin(age * 20)) * e);
    c.translate(-(piece.x + piece.w / 2), -(piece.y + piece.h));
    drawPiece(c, piece);
    c.restore();
  }

  // ---------- Ce qu'on peut faire avec le décor ----------
  // Les touches de chacun partent avec ses gestes : un appui sur ↓ devant le micro se voit chez tout le
  // monde, sans message de plus, comme s'asseoir sur le tabouret ou atterrir sur le caisson.
  const KEY = Physics.KEY;
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pickOf = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  // Un bruitage placé dans le décor (coordonnées de l'image) ; k : la note, le pad…
  const sfx = (name, x, y, vol = 1, k = 1) => window.WorldSound?.play(name, { x: P(x), y: P(y), vol, k });
  // Une bulle au-dessus d'un point de l'image.
  const say = (key, x, y, text, t, opts) => note(key, P(x), P(y), text, t, opts);

  const pending = [];
  const later = (when, fn) => pending.push({ at: when, fn });
  function runLater(t) {
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      if (t >= pending[i].at) pending.splice(i, 1)[0].fn();
    }
  }

  const season = () => (window.WorldFete?.on() ? "halloween" : window.WorldNoel?.on() ? "noel" : "");
  const noteColor = (i) => (season() === "halloween" ? ["#ff9a3c", "#b48cff"][i % 2] : season() === "noel" ? ["#e0262f", "#2f8f43", "#ffd23e"][i % 3] : ["#ffd23e", "#ff5fb4", "#4fe0ff"][i % 3]);

  const RECORDING = ["chut, on enregistre", "on est en direct là", "pas maintenant, ça tourne"];
  const SING_LINES = ["la la laaa", "yeah yeah", "ouh ouh ouh", "OUGA OUGA", "Immigré !", "un, deux, un, deux", "baby baby"];
  const SING_SEASON = { halloween: ["ouhouhouuu", "bouh bouh", "la la… bouh"], noel: ["vive le vent…", "ho ho hooo", "jingle jingle"] };
  const LARSEN_LINES = ["AÏE mes oreilles", "le larsen !!", "baisse le gain"];
  const SCREEN_LINES = ["descends de l'écran !", "pas sur l'écran", "on voit plus rien là"];
  const FRIDGE_LINES = ["pschhht", "fraîche", "une canette, une"];
  const COAT_LINES = ["mon casque !", "touche pas à ma veste"];

  // La voix de la cabine : quatre notes tirées de qui chante et d'où (les mêmes partout).
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
  function sing(person, t) {
    singAt = t;
    const lines = [...SING_LINES, ...(SING_SEASON[season()] || [])];
    note(`sing-${person.id}`, person.body.x, person.body.y - 100, pickOf(lines, person, t, 1), t, { dur: 2.2, color: "#c8282e" });
    for (let i = 0; i < 4; i += 1) {
      const step = SCALE[Math.floor(luck(person, t, 10 + i) * SCALE.length)];
      later(t + i * 0.42, () => {
        sfx("note", BOOTH.mic[0], BOOTH.mic[1], 0.9, step / 19);
        burst("note", BOOTH.mic[0], BOOTH.mic[1] - 10, 1, t + i * 0.42, { spread: 80, up: 60, color: noteColor(i) });
        burst("note", person.body.x / K, person.body.y / K - 70, 1, t + i * 0.42, { spread: 70, up: 70, color: noteColor(i + 1) });
      });
    }
  }

  // Le bruit pendant qu'on enregistre : la cabine râle.
  function quiet(t) {
    if (singing(t) && since("hush", t) > 4) {
      kick("hush", t);
      say("booth", BOOTH.mic[0], 440, RECORDING[Math.floor(t) % RECORDING.length], t + 0.3, { dur: 2.4, color: "#c8282e" });
    }
  }

  // Le caisson tape : tout le studio tremble.
  function boom(t) {
    if (t - boomAt < 0.22) return;
    boomAt = t;
    sfx("boom", SUB.x, 760);
    for (const key of ["lamp0", "lamp1", "lamp2", "plantShelf", "plantMezz", "plantHang", "plantSill", "plantFridge", "plantFloor", "box", "crates", "cup"]) kick(key, t + Math.random() * 0.1);
    DISCS.forEach((_, i) => kick(`disc${i}`, t));
    if (t - (kicks.get("dustfall") ?? -99) > 1.2) {
      kick("dustfall", t);
      burst("dust", 1200, 352, 6, t, { spread: 300, up: -10, area: 700 });
      burst("dust", 400, 20, 4, t, { spread: 300, up: -10, area: 600 });
    }
    quiet(t);
  }

  // Le beatmaker : un motif de huit pas (kick, charley, caisse claire…) tiré de qui le lance.
  const PATTERNS = [
    [0, 2, 1, 2, 0, 0, 1, 2],
    [0, 2, 2, 1, 0, 2, 1, 3],
    [0, 4, 1, 2, 0, 4, 1, 5],
    [0, 2, 1, 6, 0, 0, 1, 7],
  ];
  function padPattern(person, t) {
    const pattern = PATTERNS[Math.floor(luck(person, t, 3) * PATTERNS.length)];
    pattern.forEach((pad, i) => later(t + i * BEAT / 2, () => {
      sfx("pad", 1410, 640, 0.8, (pad + 0.5) / 8);
      hitPad(pad % 5 + 5 * (i % 3), t + i * BEAT / 2, person);
    }));
  }

  // Le bord de la console sous mes pieds… et sous ceux des autres : ↓ devant elle ouvre la régie (chez moi).
  const atConsole = (body) => (body.ground === ground || body.ground === CHAIR.seat) && Math.abs(body.x / K - 600) <= 180;

  // ↓ devant (debout sur le parquet) : x et la demi-largeur de la zone, en coordonnées de l'image.
  const USES = [
    {
      x: COAT.x, half: 22, use: (p, t) => {
        kick("coat", t);
        sfx("flap", COAT.x, 600, 0.5);
        say("coat", COAT.x, 470, pickOf(COAT_LINES, p, t, 2), t + 0.2, { dur: 2 });
      },
    },
    {
      x: 352, half: 44, use: (p, t) => {
        larsenAt = t;
        sfx("larsen", 352, 700, 0.8);
        say("rack", 352, 560, pickOf(LARSEN_LINES, p, t, 4), t + 0.3, { dur: 2.2, color: "#c8282e" });
        quiet(t);
      },
    },
    // Le fauteuil (avant la console, qui le recouvre) : ↓ devant lui fait s'y asseoir, sans avoir à sauter
    // dessus (on peut aussi sauter sur l'assise puis ↓). Assis, on a la régie.
    {
      x: CHAIR.x + 2, half: 60, seat: true, use: (p) => {
        const sx = P(CHAIR.x);
        Object.assign(p.body, { sit: true, ground: CHAIR.seat, x: sx, y: CHAIR.seat.y1, prevX: sx, prevY: CHAIR.seat.y1, vx: 0, vy: 0, dance: false });
      },
    },
    {
      x: 600, half: 180, use: (p, t) => {
        kick("console", t);
        sfx("clink", 600, 640, 0.4);
        if (p.isMe) openRegie();
      },
    },
    {
      x: 828, half: 32, use: (p, t) => {
        sfx("echo", 828, 700, 0.8);
        ["écho…", "écho…", "écho…"].forEach((text, i) => later(t + i * 0.32, () => say(`echo${i}`, 828 + i * 40, 600 - i * 30, text, t + i * 0.32, { dur: 1.4 - i * 0.2 })));
      },
    },
    // Le micro (la cabine commence plus à gauche : son coin sert aux citrouilles et au sapin des fêtes).
    { x: 1130, half: 85, use: (p, t) => sing(p, t) },
    {
      x: STOOL_X, half: 34, seat: true, use: ({ body }) => {
        const x = P(STOOL_X);
        Object.assign(body, { sit: true, ground: STOOL, x, y: STOOL.y1, prevX: x, prevY: STOOL.y1, vx: 0, vy: 0, dance: false, d: 1 });
      },
    },
    {
      x: 1290, half: 50, use: (p, t) => {
        kick("deck0", t);
        sfx("scratch", DECKS[0].x, DECKS[0].y);
        quiet(t);
      },
    },
    { x: 1400, half: 58, use: (p, t) => padPattern(p, t) },
    {
      x: 1505, half: 40, use: (p, t) => {
        kick("deck1", t);
        sfx("scratch", DECKS[1].x, DECKS[1].y);
        quiet(t);
      },
    },
    { x: 1600, half: 52, use: (p, t) => boom(t) },
  ];

  // L'objet devant lequel on se tient (debout sur le parquet, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (body.ground !== ground || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => Math.abs(x - u.x) <= u.half) || null;
  }

  // Ce qui se passe quand on atterrit sur quelque chose (même instant chez tout le monde : body.landed).
  function landedOn(person, surface, t) {
    const body = person.body;
    const x = body.x / K;
    const y = body.y / K;
    const speed = body.landSpeed || 0;
    if (surface === CASE_TOP) {
      kick("flightCase", t);
      sfx("thunk", x, y, 0.5);
    } else if (surface === BOX_TOP) {
      kick("box", t);
      sfx("thunk", x, y, 0.35);
    } else if (surface === POT_TOP || surface === SHELF && x < 110) kick("plantShelf", t);
    else if (surface === SHELF && x >= ON_AIR.x1 && x <= ON_AIR.x2) {
      // L'étagère tremble : ON AIR, juste dessous, grésille.
      kick("onair", t);
      sfx("buzzer", ON_AIR.x, ON_AIR.y, 0.2);
    } else if (surface === COAT.top) {
      kick("coat", t);
      sfx("flap", x, y, 0.4);
    } else if (SPEAKERS.some((s) => s.top === surface)) {
      const i = SPEAKERS.findIndex((s) => s.top === surface);
      kick(`speaker${i}`, t);
      kick(`cone${i}`, t + 0.3);
      sfx("kick", x, y, 0.7);
    } else if (surface === AMP_TOP) {
      kick("amp", t);
      kick("console", t);
      sfx("clink", x, y, 0.3);
    } else if (surface === CONSOLE.top) {
      kick("console", t);
      sfx("pad", x, y, 0.5, (Math.floor(luck(person, t, 5) * 8) + 0.5) / 8);
    } else if (surface === CUP.top) {
      kick("cup", t);
      sfx("clink", x, y, 0.5);
      burst("pencil", CUP.x, 600, 3, t, { spread: 180, up: 260, color: ["#ffd23e", "#ff5fb4", "#4fe0ff"][Math.floor(Math.random() * 3)] });
    } else if (surface === CHAIR.seat) {
      kick("chair", t);
      sfx("squeak", x, y, 0.4);
    } else if (surface === SCREEN.top) {
      if (since("screenline", t) > 6) {
        kick("screenline", t);
        say("screen", 594, 300, pickOf(SCREEN_LINES, person, t, 6), t + 0.2, { dur: 2.4 });
      }
    } else if (surface === BOOTH.top) {
      kick("booth", t);
      sfx("thunk", x, y, 0.4);
    } else if (surface === MEDAL.top) {
      kick("medal", t);
      sfx("coin", MEDAL.x, MEDAL.y);
      burst("spark", MEDAL.x, MEDAL.y, 6, t, { spread: 140, up: 70, area: 40 });
    } else if (DECKS.some((d) => d.top === surface)) {
      const i = DECKS.findIndex((d) => d.top === surface);
      kick(`deck${i}`, t);
      sfx("scratch", x, y, 0.8);
      quiet(t);
    } else if (surface === KEYS.top) {
      const k = keyIndex(x);
      [0, 4, 7].forEach((d, i) => {
        const index = clamp(k + d, 0, KEYS.count - 1);
        keyDown.set(index, t);
        later(t + i * 0.02, () => sfx("key", x, y, 0.7, index / KEYS.count));
      });
    } else if (surface === STOOL) {
      kick("stool", t);
      sfx("squeak", x, y, 0.3);
    } else if (surface === SHELF_R && x >= LAMP.x1 && x <= LAMP.x2 && t - lampOffAt > 2) {
      // L'étagère juste au-dessus de la lampe de bureau : la secousse l'éteint (une minute).
      kick("desklamp", t);
      lampOffAt = t;
      sfx("clink", LAMP.bulb[0], LAMP.bulb[1], 0.4);
    } else if (surface === CRATE_R || surface === SHELF_R) {
      kick("crate", t);
      sfx("thunk", x, y, 0.35);
      if (luck(person, t, 7) < 0.6) burst("vinyl", x, y - 30, 1, t, { spread: 160, up: 220, color: PAD_COLORS[Math.floor(luck(person, t, 8) * 5)] });
    } else if (RAIL.includes(surface)) {
      sfx("clink", x, y, 0.35);
      if (x > CRATE_L.x1 && x < CRATE_L.x2) burst("vinyl", x, 240, 1, t, { spread: 120, up: 200, color: PAD_COLORS[Math.floor(luck(person, t, 8) * 5)] });
    } else if (surface === SOFA.seat || ARMS.includes(surface)) {
      kick("sofa", t);
      sfx("land", x, y, 0.8, 0.6);
      burst("dust", x, y - 6, 4, t, { spread: 90, up: 30, area: 40 });
    } else if (surface === SOFA.back) {
      DISCS.forEach(([dx], i) => { if (Math.abs(x - dx) < 60) kick(`disc${i}`, t); });
      sfx("coin", x, y - 80, 0.4);
    } else if (surface === SILL || surface === SILL_POT) kick("plantSill", t);
    else if (FRIDGE_TOP.includes(surface)) {
      kick("plantFridge", t);
      sfx("buzzer", FRIDGE.x, 200, 0.1);
    } else if (surface === FRIDGE_POT) kick("plantFridge", t);
    else if (surface === POST) kick("plantMezz", t);
    else if (MEZZ_FLOOR.includes(surface) && speed > 520) burst("dust", x, 356, 4, t, { spread: 90, up: -20, area: 30 });
    else if (surface === ground && speed > 600) burst("dust", x, y - 2, 4, t, { spread: 80, up: 14, area: 16 });
  }

  const keyIndex = (x) => clamp(Math.floor((x - KEYS.x1) / ((KEYS.x2 - KEYS.x1) / KEYS.count)), 0, KEYS.count - 1);
  const padIndex = (x) => clamp(Math.floor((x - PADS.x) / PADS.cw), 0, PADS.cols - 1);

  // On s'assoit : le fauteuil pivote, le canapé souffle, le frigo s'ouvre.
  function satOn(person, surface, t) {
    const x = person.body.x / K;
    if (surface === CHAIR.seat) {
      // Assis : bien calé au milieu, derrière le dossier.
      Object.assign(person.body, { x: P(CHAIR.x), prevX: P(CHAIR.x) });
      kick("chair", t);
      sfx("squeak", x, 700, 0.5);
      // Le fauteuil de l'ingé son : assis, on a la régie sous la main.
      if (person.isMe) openRegie();
    } else if (surface === SOFA.seat || ARMS.includes(surface)) {
      kick("sofa", t);
      sfx("land", x, 270, 0.7, 0.4);
    } else if (surface === FRIDGE_SPOT) {
      fridgeAt = t;
      sfx("pschitt", FRIDGE.x, 250);
      burst("mist", FRIDGE.x, 240, 6, t, { spread: 80, up: 10, area: 60 });
      // Une vraie canette (gratuite) : le serveur la met en main, tout le studio la voit, et elle nous suit
      // d'un lieu à l'autre comme un verre du KafBar. Pas deux verres : celui qu'on a d'abord.
      const full = Boolean(person.drink && performance.now() < person.drink.until);
      const color = Math.floor(luck(person, t, 9) * 5);
      if (!full) burst("can", FRIDGE.x, 280, 1, t, { vx: (x < FRIDGE.x ? -1 : 1) * 60, spread: 20, up: 200, color: PAD_COLORS[color] });
      const refused = person.isMe ? (full ? "ton verre d'abord" : Maps.soda?.(color)) : "";
      say("fridge", FRIDGE.x, 130, refused || pickOf(FRIDGE_LINES, person, t, 9), t + 0.3, { dur: 2 });
    } else if (surface === STOOL) {
      sfx("squeak", x, 730, 0.3);
      if (person.isMe) {
        window.WorldStudioPiano?.open(
          (midi) => playPiano(person, midi),
          () => { if (person.body.ground === STOOL) person.body.sit = false; },
          pianoOnline(),
        );
      }
    }
  }

  // Celui qui marche sur le clavier, les pads ou une platine : chaque touche, chaque pad sonne.
  const steps = new WeakMap();
  function walking(person, t) {
    const body = person.body;
    const x = body.x / K;
    let key = null;
    if (body.ground === KEYS.top) key = `k${keyIndex(x)}`;
    else if (body.ground === PADS.top) key = `p${padIndex(x)}`;
    else if (body.ground === DECKS[0].top || body.ground === DECKS[1].top) key = `d${Math.floor(x / 26)}`;
    const was = steps.get(person);
    steps.set(person, key);
    if (!key || key === was || !was?.[0] || was[0] !== key[0]) return;
    if (key[0] === "k") {
      const index = keyIndex(x);
      keyDown.set(index, t);
      window.WorldMotion?.cue?.(Maps.studio, "note", { x: P(x), y: P(KEYS.y) }, person);
      sfx("key", x, KEYS.y, 0.6, index / KEYS.count);
    } else if (key[0] === "p") {
      const col = padIndex(x);
      hitPad(col + 5, t, person);
      window.WorldMotion?.cue?.(Maps.studio, "note", { x: P(x), y: P(PADS.y) }, person);
      sfx("pad", x, PADS.y, 0.6, (col + 0.5) / 8);
    } else {
      kick(`deck${body.ground === DECKS[0].top ? 0 : 1}`, t);
      sfx("scratch", x, 630, 0.4);
    }
  }

  // 5 messages/s au plus (le lieu en accepte 60/10 s). Chaque lot garde le rythme et les accords.
  const PIANO_BATCH = 200;
  const PIANO_LIMIT = 24;
  const PIANO_X = (KEYS.x1 + KEYS.x2) / 2;
  const pianoPitch = (midi) => Number.isInteger(midi) && midi >= 48 && midi <= 84;
  const atStool = (body) => body?.sit && body.ground === STOOL;
  const pianoOnline = () => document.getElementById("mondeStatus")?.dataset.status === "online";
  const pianoTimers = new Set();
  // Le petit visualiseur suit les notes réellement entendues, y compris celles reçues du réseau.
  const pianoGlow = [];
  let pianoBatch = null;

  function soundPiano(midi, person) {
    window.KafRecits?.cue("studio", "piano", person, midi);
    window.WorldMotion?.cue?.(Maps.studio, "note", { x: P(PIANO_X), y: P(KEYS.y) }, person);
    const index = Math.round((midi - 48) * (KEYS.count - 1) / 36);
    keyDown.set(index, lastT);
    if (window.WorldMaps.desktop) pianoGlow.push({ midi, at: lastT, x: KEYS.x1 + (index + 0.5) * (KEYS.x2 - KEYS.x1) / KEYS.count });
    if (pianoGlow.length > 36) pianoGlow.shift();
    window.WorldSound?.studioPiano?.(midi, P(PIANO_X), P(KEYS.y));
  }

  function pianoVisualizer(c, t) {
    for (let i = pianoGlow.length - 1; i >= 0; i -= 1) {
      const n = pianoGlow[i];
      const age = t - n.at;
      if (age > 1.15) { pianoGlow.splice(i, 1); continue; }
      if (age < 0) continue;
      const hue = (n.midi - 48) * 10;
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = (1 - age / 1.15) * 0.82;
      c.fillStyle = `hsla(${hue}, 95%, 68%, .9)`;
      const h = 5 + 15 * (1 - age / 1.15);
      c.fillRect(n.x - 2, KEYS.y - h - 4, 4, h);
      c.beginPath(); c.arc(n.x, KEYS.y - h - 5, 3.2, 0, TAU); c.fill();
      c.restore();
    }
  }

  function playPiano(person, midi) {
    if (!atStool(person.body) || !pianoPitch(midi)) return;
    soundPiano(midi, person);
    if (!pianoOnline()) return;
    const now = performance.now();
    if (!pianoBatch) {
      const batch = { start: now, notes: [] };
      batch.timer = setTimeout(() => {
        pianoBatch = null;
        const elapsed = Math.round(performance.now() - batch.start);
        if (elapsed <= 400 && pianoOnline()) Maps.share("piano", { d: elapsed, n: batch.notes });
      }, PIANO_BATCH);
      pianoBatch = batch;
    }
    const elapsed = Math.round(now - pianoBatch.start);
    if (elapsed <= PIANO_BATCH && pianoBatch.notes.length < PIANO_LIMIT) pianoBatch.notes.push([midi, elapsed]);
  }

  function receivePiano(state, at, person, now) {
    if (!person || person.isMe || person.vanish || window.WorldChat?.isMuted?.(person.id)) return;
    const { d, n } = state;
    if (!Number.isInteger(d) || d < 0 || d > 400 || !Array.isArray(n) || !n.length || n.length > PIANO_LIMIT) return;
    if (now - at > 0.6 || at - now > 0.6) return;
    const lead = Math.max(0, (at - now) * 1000 + 300 - d);
    const ready = performance.now();
    for (const pair of n) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const [midi, offset] = pair;
      if (!pianoPitch(midi) || !Number.isInteger(offset) || offset < 0 || offset > PIANO_BATCH || offset > d) continue;
      const delay = lead + offset;
      const timer = setTimeout(() => {
        pianoTimers.delete(timer);
        if (performance.now() - ready - delay < 350 && !person.vanish && !window.WorldChat?.isMuted?.(person.id)) soundPiano(midi, person);
      }, delay);
      pianoTimers.add(timer);
    }
  }

  function leave() {
    window.WorldStudioPiano?.close();
    if (pianoBatch) clearTimeout(pianoBatch.timer);
    pianoBatch = null;
    for (const timer of pianoTimers) clearTimeout(timer);
    pianoTimers.clear();
    pianoGlow.length=0;padAt=-Infinity;
  }

  const seen = new WeakMap();
  function uses(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const was = seen.get(person) || { down: true, landed: body.landed, bounced: body.bounced, sit: body.sit };
      const down = Boolean(body.k & KEY.down);
      if (down && !was.down) useAt(person)?.use(person, t);
      if (body.landed !== was.landed && body.ground) landedOn(person, body.ground, t);
      if (body.bounced !== was.bounced && body.time - body.bounced < 0.2) boom(t);
      if (body.sit && !was.sit) satOn(person, body.ground, t);
      walking(person, t);
      seen.set(person, { down, landed: body.landed, bounced: body.bounced, sit: body.sit });
    }
  }

  // ---------- La régie : ce que passe le grand écran ----------

  // La file de la régie, telle que le lieu l'a relayée : les vidéos dans l'ordre (la première passe),
  // qui a mis chacune, et l'heure où la première est partie (horloge commune). Tout tient dans un seul
  // objet partagé « ecran » : { q: "id id …", n: "nom|nom|…", t: départ de la première (sinon l'heure du
  // lieu à la réception), w: ce qui vient de se passer (add, next, skip, stop…), b: qui l'a fait, a: 1 si la
  // lecture auto est en marche (la file vide, une vidéo qui va avec la dernière passe toute seule) }.
  // Quand la première finit (ou refuse de passer), le premier du studio dans l'ordre des identifiants
  // passe à la suivante pour tout le monde ; s'il n'est plus là, le suivant le fait un peu après.
  const ID = /^[\w-]{11}$/;
  const QUEUE_MAX = 12;
  const AUTO_NAME = "Lecture auto";
  const cleanName = (value) => String(value || "").replace(/[\u0000-\u001f|]/g, "").slice(0, 12);
  let queue = [];   // [{ id, name }]
  let head = { at: 0, dur: 0, done: false, paused: null };
  let waiting = null;   // ma vidéo envoyée, pas encore vue dans la file : { id, tries }
  let nextAt = 0;
  let auto = false;
  // Ce qui est déjà passé (pour que la lecture auto ne repasse pas les mêmes) : les dernières, dans l'ordre.
  const played = [];
  function setQueue(s, at) {
    auto = s?.a === 1;
    queue = [];
    if (typeof s?.v === "string" && ID.test(s.v)) queue = [{ id: s.v, name: cleanName(s.n) }];   // l'ancien format
    else if (typeof s?.q === "string") {
      const names = typeof s.n === "string" ? s.n.split("|") : [];
      queue = s.q.split(" ").filter((id) => ID.test(id)).slice(0, QUEUE_MAX).map((id, i) => ({ id, name: cleanName(names[i]) }));
    }
    const start = Number.isFinite(s?.t) ? s.t : at;
    if (!queue.length || !Number.isFinite(start)) queue = [];
    else {
      if (start !== head.at || queue[0].id !== head.id) head = { id: queue[0].id, at: start, dur: queue[0].id === head.id ? head.dur : 0, done: false };
      if (played[played.length - 1] !== head.id) { played.push(head.id); if (played.length > 40) played.shift(); }
      // La lecture auto prépare déjà la suivante (les vidéos qui vont avec celle-ci).
      if (auto) window.WorldRegie?.related?.(head.id);
      // En pause : s.p est l'endroit où elle est figée (en secondes) ; sans p, elle joue.
      head.paused = Number.isFinite(s?.p) && s.p >= 0 ? s.p : null;
    }
    nextAt = 0;
  }
  const playingNow = () => (queue.length && !head.done ? queue[0] : null);
  // La file encore à passer (sans la première si elle est finie) ; garder son heure seulement si elle passe.
  const rest = () => (head.done ? queue.slice(1) : queue);
  let lastT = 0;
  let shareAt = -99;
  let me = null;
  // Ce que j'envoie : la file entière (la première garde son heure de départ si elle ne change pas).
  function write(list, what, keepHead, start = head.at, paused = null) {
    const state = { q: list.map((v) => v.id).join(" "), n: list.map((v) => v.name).join("|"), w: what, b: cleanName(me?.name), ...(auto && { a: 1 }) };
    if (keepHead && list.length) state.t = Math.round(start * 10) / 10;
    if (keepHead && list.length && paused != null) state.p = Math.round(paused * 10) / 10;
    return Boolean(Maps.share?.("ecran", state, true));
  }
  // where : "end" (à la fin de la file), "next" (juste après celle qui passe) ou "now" (tout de suite, à la place).
  function add(id, where = "end") {
    if (!Maps.share) return "Hors ligne : personne ne la verrait.";
    if (performance.now() - shareAt < 3000) return "Doucement : une vidéo toutes les 3 secondes.";
    const live = rest();
    const mine = { id, name: cleanName(me?.name) };
    let list;
    if (where === "now") list = [mine, ...live.slice(live.length && !head.done ? 1 : 0)];
    else {
      if (live.length >= QUEUE_MAX) return `La file est pleine (${QUEUE_MAX} vidéos) : attends qu'une passe.`;
      list = where === "next" && live.length ? [live[0], mine, ...live.slice(1)] : [...live, mine];
    }
    const keep = where !== "now" && !head.done && live.length > 0;
    if (!write(list.slice(0, QUEUE_MAX + 1), where === "now" ? "now" : "add", keep, head.at, head.paused)) return "Hors ligne : personne ne la verrait.";
    shareAt = performance.now();
    waiting = { id, tries: 0 };
    return "";
  }
  // Retirer une vidéo de la file à suivre (i : sa place dans « à suivre », 0 = la prochaine), ou la remonter d'un cran.
  function drop(i) {
    if (!playingNow() || !queue[i + 1]) return "";
    return offline(write(queue.filter((_, k) => k !== i + 1), "drop", true, head.at, head.paused));
  }
  function up(i) {
    if (!playingNow() || i < 1 || !queue[i + 1]) return "";
    const list = [...queue];
    [list[i], list[i + 1]] = [list[i + 1], list[i]];
    return offline(write(list, "move", true, head.at, head.paused));
  }
  // La lecture auto, pour tout le studio.
  function setAuto(on) {
    if (!Maps.share) return "Hors ligne.";
    auto = Boolean(on);
    if (auto && playingNow()) window.WorldRegie?.related?.(playingNow().id);
    return offline(write(queue, "auto", Boolean(playingNow()), head.at, head.paused));
  }
  // La vidéo que la lecture auto mettrait ensuite : la première des suggestions de celle qui passe, pas déjà passée.
  function autoPick() {
    const base = head.id || played[played.length - 1];
    const list = base ? window.WorldRegie?.related?.(base) : null;
    if (!list) return undefined;   // pas encore là
    return list.find((video) => !played.includes(video.id) && !queue.some((q) => q.id === video.id) && !video.live) || null;
  }
  // La première est finie : qui passe à la suivante, et quand (le premier tout de suite, les autres en
  // renfort s'il n'est plus là).
  function advance(t, crowd) {
    if (!queue.length) return;
    if (!head.done && !(head.dur && t - head.at > head.dur + 3)) return;
    const ids = crowd.map((p) => String(p.id)).sort();
    const rank = Math.max(0, ids.indexOf(String(me?.id)));
    if (!nextAt) nextAt = t + 0.5 + rank * 2.5;
    if (t < nextAt) return;
    nextAt = t + 6;
    const left = queue.slice(1);
    if (!left.length && auto) {
      const pick = autoPick();
      // Les suggestions pas encore arrivées : on leur laisse quelques secondes.
      if (pick === undefined && (head.dur ? t - head.at - head.dur : 0) < 12) { nextAt = t + 2; return; }
      if (pick) return write([{ id: pick.id, name: AUTO_NAME }], "auto-next", false);
    }
    write(left, "next", false);
  }
  const offline = (sent) => (sent ? "" : "Hors ligne : personne ne la verrait.");
  // Où en est la vidéo qui passe, en secondes, et sa durée (0 tant qu'on ne la connaît pas) : la barre de la régie.
  function position() {
    if (!playingNow()) return null;
    return { at: head.paused ?? Math.max(0, lastT - head.at), dur: head.dur, paused: head.paused != null };
  }
  // Avancer ou reculer : même vidéo, un autre départ sur l'horloge commune ; tout le studio saute au même endroit.
  let seekAt = -99;
  function seek(to) {
    if (!playingNow()) return "";
    if (performance.now() - seekAt < 800) return "Doucement.";
    seekAt = performance.now();
    const pos = Math.max(0, head.dur ? Math.min(to, head.dur - 1) : to);
    // En pause, elle reste en pause, à son nouvel endroit.
    return offline(write(queue, "seek", true, head.paused != null ? head.at : lastT - pos, head.paused != null ? pos : null));
  }
  // Pause : tout le studio la fige au même endroit ; lecture : elle repart de là, au même moment pour tous.
  function toggle() {
    if (!playingNow()) return "";
    if (performance.now() - seekAt < 800) return "Doucement.";
    seekAt = performance.now();
    if (head.paused != null) return offline(write(queue, "play", true, lastT - head.paused));
    return offline(write(queue, "pause", true, head.at, Math.max(0, lastT - head.at)));
  }
  function openRegie() {
    window.WorldRegie?.open({
      title: () => window.WorldScreen?.nowPlaying(lastT) || "",
      by: () => (playingNow() ? playingNow().name || "quelqu'un" : ""),
      queue: () => (playingNow() ? queue.slice(1) : []),
      add,
      position,
      seek,
      toggle,
      skip: () => {
        if (!playingNow()) return "";
        // Passer la dernière, en lecture auto : la suivante vient des suggestions.
        const pick = queue.length === 1 && auto ? autoPick() : null;
        return offline(write(pick ? [{ id: pick.id, name: AUTO_NAME }] : queue.slice(1), "skip", false));
      },
      drop,
      up,
      auto: () => auto,
      setAuto,
      current: () => playingNow()?.id || "",
      upNext: () => (auto && playingNow() && queue.length === 1 ? autoPick() || null : null),
      stop: () => (queue.length ? offline(write([], "stop", false)) : ""),
    });
  }

  // Pour le banc de test : ouvrir la régie sans marcher jusqu'à la console.
  window.kafStudio = { regie: openRegie };

  const SCREEN_RECT = {
    x: P(SCREEN.x), y: P(SCREEN.y), w: P(SCREEN.w), h: P(SCREEN.h), fit: "cover",
    idle: "IMMIGRÉ", quiet: true, drift: 1.5,
    pick: (t) => {
      const now = playingNow();
      if (!now) return null;
      const at = t - head.at;
      if (head.paused == null && at > (head.dur ? head.dur + 2 : 4 * 3600)) return null;
      if (head.paused != null) return { video: { id: now.id, picked: true }, at: head.paused, paused: true };
      return { video: { id: now.id, picked: true }, at };
    },
    duration: (id, seconds) => { if (head.id === id) head.dur = seconds; },
    ended: (id) => { if (head.id === id) head.done = true; },
    failed: (id) => {
      if (head.id !== id || head.done) return;
      head.done = true;
      say("regie", 594, 300, "cette vidéo refuse de passer ici", lastT, { dur: 3, color: "#c8282e" });
    },
  };

  // ---------- Animation ----------

  let frameT = 0;
  const desktopStudioSeen = new WeakMap();
  const desktopStudioBursts = [];
  let sofaGathered = false;
  let sofaGatheredAt = -99;
  function animate(ctx, t, crowd) {
    seasonSync();
    if (noel) fairyAnim(ctx, t);
    const dt = Math.min(0.1, Math.max(0, t - frameT));
    frameT = t;
    lastT = t;
    me = crowd.find((p) => p.isMe) || me;
    advance(t, crowd);
    uses(t, crowd);
    runLater(t);
    desktopStudioMoments(ctx, t, crowd, dt);
    if (window.WorldStudioPiano?.isOpen()) {
      if (atStool(me?.body)) window.WorldStudioPiano.sharing(pianoOnline());
      else window.WorldStudioPiano.close();
    }
    // La régie se referme quand on s'éloigne de la console.
    if (window.WorldRegie?.isOpen() && me && !atConsole(me.body) && Math.abs(me.body.vx) > 1) window.WorldRegie.close();
    onImage(ctx, (c) => {
      lamps(c, t);
      screenLight(c, t);
      marquee(c, t);
      boing(c, picked?.plantShelf, "plantShelf", t, 0.14);
      boing(c, picked?.flightCase, "flightCase", t, 0.16);
      boing(c, picked?.box, "box", t, 0.22);
      onAir(c, t);
      boing(c, picked?.coat, "coat", t, 0.06);
      speakers(c, t);
      boing(c, picked?.amp, "amp", t, 0.15);
      consoleLights(c, t);
      boing(c, picked?.cup, "cup", t, 0.2);
      chair(c, t);
      boing(c, picked?.plantFloor, "plantFloor", t, 0.1);
      boing(c, picked?.plantMezz, "plantMezz", t, 0.1);
      boing(c, picked?.plantHang, "plantHang", t, 0.08, true);
      boing(c, picked?.plantSill, "plantSill", t, 0.16);
      boing(c, picked?.plantFridge, "plantFridge", t, 0.12);
      discs(c, t);
      fridge(c, t);
      booth(c, t);
      medal(c, t);
      decks(c, t, dt);
      pads(c, t);
      keyboard(c, t);
      boing(c, picked?.stool, "stool", t, 0.12);
      deskLamp(c, t);
      boing(c, picked?.crate, "crate", t, 0.14);
      boing(c, picked?.crates, "crates", t, 0.12);
      sub(c, t);
    });
    veil(ctx, t);
    if (Maps.desktop && salle()) onImage(ctx, (c) => studioLighting(c, t, crowd));
    if (noel) fairyLights(ctx);
  }

  // Les deux tapis sont tissés comme des vinyles vus de biais. Les motifs et les bords restent au
  // ras du parquet ; les roues du fauteuil et les pieds des meubles gardent leur silhouette.
  const VINYL_CARPETS = [
    { corners: [[303, 799], [826, 799], [857, 851], [255, 851]], x: 553, y: 825, r: 220, height: 25 },
    { corners: [[1091, 801], [1492, 805], [1428, 850], [1037, 847]], x: 1264, y: 825, r: 157, height: 22 },
  ];
  function studioCarpets(c, image) {
    c.save();
    c.lineJoin = "round";
    for (const [i, rug] of VINYL_CARPETS.entries()) {
      const { corners, x, y, r, height } = rug;
      const dye = noel ? (i ? "#285756" : "#6e2853") : (i ? "#285265" : "#422a60");
      const thread = noel ? "#e4bd7e" : (i ? "#83c6bd" : "#c3a0dc");
      c.beginPath();
      corners.forEach(([px, py], j) => j ? c.lineTo(px, py) : c.moveTo(px, py));
      c.closePath();
      const pile = c.createLinearGradient(0, y - 28, 0, y + 28);
      pile.addColorStop(0, "#231927");
      pile.addColorStop(0.43, dye);
      pile.addColorStop(1, "#39223c");
      c.fillStyle = pile;
      c.fill();
      c.lineWidth = 3.4;
      c.strokeStyle = "#2e1726";
      c.stroke();
      c.lineWidth = 1.4;
      c.strokeStyle = thread;
      c.stroke();
      c.save();
      c.clip();
      c.translate(x, y);
      c.scale(1, height / r);
      for (let ring = 0; ring < 10; ring += 1) {
        const radius = r * (0.25 + 0.079 * ring);
        c.beginPath();
        c.arc(0, 0, radius, 0, TAU);
        c.strokeStyle = ring % 3 ? "rgba(255, 225, 238, .17)" : thread;
        c.lineWidth = ring % 3 ? 2 : 3.7;
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, r * 0.24, 0, TAU);
      c.fillStyle = noel ? "#a34762" : (i ? "#3d9b96" : "#965699");
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = thread;
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r * 0.067, 0, TAU);
      c.fillStyle = "#24192c";
      c.fill();
      for (let j = 0; j < 20; j += 1) {
        const phi = j * TAU / 20;
        c.beginPath();
        c.arc(r * 0.86 * Math.cos(phi), r * 0.86 * Math.sin(phi), j % 4 === 0 ? 6 : 3.5, 0, TAU);
        c.fillStyle = thread;
        c.fill();
      }
      c.restore();
      for (const [px, py] of [corners[0], corners[1], corners[2], corners[3]]) {
        const dir = px < x ? 1 : -1;
        const h = py < y ? 1 : -1;
        for (let j = 0; j < 3; j += 1) {
          c.fillStyle = thread;
          c.fillRect(px + dir * (12 + j * 7) - 1.5, py + h * 5 - 1, 3, 2);
        }
      }
    }
    c.restore();
    carpetFeet(c, image);
  }

  // Sur les deux gravures les pieds sont bleu-noir sur fond bordeaux. On repose seulement leurs
  // pixels sombres sur le nouveau tissage, sans reprendre le rectangle de l'ancien tapis.
  const carpetFootwear = new WeakMap();
  function carpetFeet(c, image) {
    let pieces = carpetFootwear.get(image);
    if (!pieces) {
      pieces = [];
      for (const rect of [[485, 795, 154, 22], [1274, 795, 85, 24]]) {
        const piece = cutPiece(image, rect);
        if (!piece) continue;
        const g = piece.canvas.getContext("2d");
        try {
          const data = g.getImageData(0, 0, piece.canvas.width, piece.canvas.height);
          const px = data.data;
          for (let k = 0; k < px.length; k += 4) {
            const r = px[k], b = px[k + 2];
            px[k + 3] *= clamp((b + 28 - r) / 18, 0, 1) * clamp((118 - r) / 20, 0, 1);
          }
          g.putImageData(data, 0, 0);
          pieces.push(piece);
        } catch { /* Un dessin de secours conserve le tapis. */ }
      }
      carpetFootwear.set(image, pieces);
    }
    pieces.forEach((piece) => drawPiece(c, piece));
  }

  // Le métal noir et le cuivre restent lisibles même quand la vidéo est éteinte. Les barres de la
  // régie suivent la lecture, les bandes de la cabine éclairent seulement son encadrement.
  // Pochette animée de la régie. Une vraie vidéo, même en pause, garde son trou dans la toile.
  function radioSleeve(c, time, pulse) {
    const { x, y, w, h } = SCREEN;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    const sky = c.createLinearGradient(0, 0, 0, h);
    const colors = noel ? ["#111042", "#127497", "#83ffc4", "#302554"] : ["#1a0c52", "#832894", "#ff687e", "#381455"];
    colors.forEach((v, i) => sky.addColorStop([0, .39, .7, 1][i], v));
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 44; i++) {
      const sx = (i * 131) % w, sy = noel ? (i * 47 + time * (8 + i % 4)) % h : i * 41 % 88;
      c.fillStyle = "#fffce6";
      c.globalAlpha = .72 + .26 * Math.sin(i + time * 2);
      c.fillRect(sx, sy, 1 + i % 3, 1 + i % 3);
    }
    c.globalAlpha = 1;
    c.save();
    c.beginPath();
    c.arc(w / 2, 87, 67 + pulse * 3, 0, TAU);
    c.clip();
    const sun = c.createLinearGradient(0, 18, 0, 148);
    sun.addColorStop(0, "#fff6b8");
    sun.addColorStop(1, noel ? "#81f5ff" : "#fc3662");
    c.fillStyle = sun;
    c.fillRect(0, 0, w, 62);
    for (let j = 0; j < 11; j++) c.fillRect(0, 64 + j * 8, w, 7 - j * .5);
    c.restore();
    // Deux plans de sommets défilent derrière le lettrage.
    for (let j = 0; j < 2; j++) {
      for (let i = -1; i < 7; i++) {
        const px = i * 74 + (time * (3 + j * 3)) % 74;
        const py = 63 + j * 33 + 22 * Math.sin((px + j * 65) * .032);
        c.fillStyle = j ? "#211445" : noel ? "#23759d" : "#74377e";
        c.beginPath(); c.moveTo(px - 72, 152); c.lineTo(px, py); c.lineTo(px + 72, 152); c.fill();
        c.fillStyle = noel ? "#cffcff" : "#f86eac";
        c.beginPath(); c.moveTo(px - 20, py + (152 - py) * 20 / 72); c.lineTo(px, py);
        c.lineTo(px + 13, py + (152 - py) * 13 / 72); c.lineTo(px, py + 7); c.fill();
      }
    }
    c.fillStyle = "#181335"; c.fillRect(0, 143, w, 40);
    for (let i = 0; i < 42; i++) {
      const level = Math.abs(Math.sin(time * 2 + i * .38) * Math.cos(i * .21 - time * 1.4));
      const n = Math.round(1 + level * (4 + pulse * 5));
      for (let k = 0; k < n; k++) {
        c.fillStyle = k >= n - 1 ? "#fff6af" : noel ? "#62f8cf" : k > 2 ? "#fd72c1" : "#4addfc";
        c.fillRect(6 + i * 8, 170 - k * 5, 6, 3);
      }
    }
    c.translate(w / 2, 92);
    c.rotate(-.07);
    c.font = "italic 900 60px " + SIGN;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.strokeStyle = "#220c39"; c.lineWidth = 12;
    c.strokeText(SCREEN_RECT.idle, 0, 2, 285);
    c.fillStyle = noel ? "#168ca8" : "#c43677"; c.fillText(SCREEN_RECT.idle, 0, 5, 285);
    c.fillStyle = "#fff4b1"; c.fillText(SCREEN_RECT.idle, 0, 0, 285);
    c.restore();
  }

  // Un petit oiseau de studio bat la mesure. Il laisse le tabouret aux joueurs.
  function songbird(c, time, pulse) {
    c.save();
    c.translate(1216, 592);
    const ink = "#391935";
    function oval(x, y, rx, ry, fill, angle = 0, width = 3) {
      c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, TAU);
      c.fillStyle = fill; c.fill();
      if (width) { c.lineWidth = width; c.strokeStyle = ink; c.stroke(); }
    }
    oval(0, 0, 31, 5, "#3b1a2799", 0, 0);
    for (const x of [-18, 8]) oval(x, -6, 12, 6, "#fb8939", -.1);
    const beat = Math.sin(time * 4);
    c.translate(0, -40 - beat * 2 - pulse * 4);
    c.rotate(.06 * beat);
    oval(36, 16, 20, 8, "#e98237", -.5);
    oval(0, -1, 38, 38, "#ffb52e");
    oval(-7, -9, 30, 26, "#ffe672", 0, 0);
    oval(-8, 18, 22, 16, "#fff3bb", 0, 0);
    const accent = noel ? "#ec394b" : "#4863c5";
    oval(15, 23, 8, 20, accent, -.8);
    oval(0, 9, 36, 7, accent, .08);
    oval(26, 15, 11, 17, "#f29b26", -.64 - pulse * .65);
    c.beginPath(); c.arc(0, -8, 39, Math.PI, TAU);
    c.lineWidth = 10; c.strokeStyle = ink; c.stroke();
    c.lineWidth = 3; c.strokeStyle = "#8399ce"; c.stroke();
    oval(36, -7, 12, 19, "#343051");
    oval(40, -8, 7, 13, noel ? "#72ffd8" : "#e486fa", 0, 2);
    const blink = time % 4.3 > 4.15;
    for (const x of [-26, -5]) {
      oval(x, -13, 5, blink ? 1 : 8, ink, 0, 0);
      if (!blink) oval(x - 1, -16, 2, 2, "#fff", 0, 0);
    }
    oval(8, -3, 7, 4, "#f48a59", 0, 0);
    oval(-19, 0, 10, 4 + pulse * 5, "#a02342", 0, 2);
    oval(-20, -4, 12, 5, "#ff8232", -.05, 2);
    if (noel) {
      oval(5, -46, 22, 13, accent, .15); oval(26, -48, 9, 9, "#fff7e2");
      oval(2, -39, 26, 6, "#fff8ef", .1, 2);
    }
    c.restore();
  }

  function studioLighting(c, t, crowd) {
    const reduced = window.kafMotionReduced ?? window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const time = reduced ? 0 : t;
    const playing = music();
    const night = 1 - (window.WorldSky?.state?.().light ?? 1);
    const warm = noel ? "#fa8580" : "#f58ad2";
    const cool = noel ? "#84e8b3" : "#75dce9";
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    const noteAge = t - (pianoGlow.at(-1)?.at ?? -100);
    const pulse = reduced ? 0 : Math.max(instrumentLevel(t), 1 - noteAge * 3, playing || singing(t) ? .55 + .45 * Math.sin(time * 10) : 0);
    if (!playingNow()) radioSleeve(c, time, pulse);
    if (!crowd.some(p => p.body && Math.abs(p.body.x / K - 1216) < 70 && Math.abs(p.body.y / K - 590) < 98)) {
      songbird(c, time, pulse);
    }
    const railX = SCREEN.x - 6;
    const railY = SCREEN.y - 7;
    const railW = SCREEN.w + 12;
    const railH = SCREEN.h + 14;
    const glass = c.createLinearGradient(railX, railY + railH, railX + railW, railY);
    glass.addColorStop(0, warm);
    glass.addColorStop(0.5, "#deb890");
    glass.addColorStop(1, cool);
    c.beginPath();
    c.roundRect(railX, railY, railW, railH, 5);
    c.lineWidth = 8;
    c.strokeStyle = "#302331";
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = glass;
    c.stroke();

    c.beginPath();
    c.roundRect(434, 319, 320, 17, 5);
    c.fillStyle = "#221925";
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = "#966071";
    c.stroke();
    for (let i = 0; i < 38; i += 1) {
      const x = 444 + i * 8;
      const envelope = playing ? Math.abs(Math.sin(time * 2.8 + i * 0.65) * Math.cos(time * 1.1 + i * 0.24)) : 0.09;
      const height = 2 + (9 * envelope);
      c.fillStyle = i < 11 ? warm : i < 26 ? "#ffe39b" : cool;
      c.globalAlpha = 0.48 + 0.30 * night + 0.18 * envelope;
      c.fillRect(x, 331 - height, 5, height);
    }
    c.globalAlpha = 1;

    const [x, y, w, h] = BOOTH.glass;
    const l = x - 14, r = x + w + 14, top = y - 7, b = y + h + 8;
    // Les raccords et le ruban encastré s'arrêtent aux platines et aux pieds du cadre.
    for (const [side, color, dir] of [[l, warm, 1], [r, cool, -1]]) {
      c.beginPath();
      c.moveTo(side + dir * 62, top);
      c.lineTo(side + dir * 11, top);
      c.quadraticCurveTo(side, top, side, top + 11);
      c.lineTo(side, dir === 1 ? b - 11 : y + 140);
      if (dir === 1) {
        c.quadraticCurveTo(side, b, side + 11, b);
        c.lineTo(side + 80, b);
      }
      c.lineWidth = 9;
      c.strokeStyle = "#291e31";
      c.stroke();
      c.lineWidth = 4.5;
      c.strokeStyle = color;
      c.globalAlpha = 0.72 + night * 0.19 + (playing ? 0.06 * Math.sin(time * 2.4) : 0);
      c.stroke();
      c.lineWidth = 1.4;
      c.strokeStyle = "#ffe4c1";
      c.stroke();
      c.globalAlpha = 1;
      for (const [px, py] of [[side + dir * 62, top], [side, top + 77]]) {
        c.beginPath();
        c.arc(px, py, 5.2, 0, TAU);
        c.fillStyle = color;
        c.fill();
        c.lineWidth = 1.8;
        c.strokeStyle = "#392336";
        c.stroke();
      }
    }
    c.restore();
  }

  // Dans l'appli, le studio fait un clin d'œil aux bonds sur les enceintes, au frigo et aux visites en duo.
  function desktopStudioMoments(ctx, t, crowd, dt) {
    if (!Maps.desktop) return;
    for (const person of crowd) {
      const body = person.body;
      const was = desktopStudioSeen.get(person);
      if (was && body.landed !== was.landed && body.ground) {
        const x = body.x / K, y = body.y / K;
        const speaker = SPEAKERS.find((item) => item.top === body.ground);
        if (speaker) {
          const [sx, sy] = speaker.woofer;
          desktopStudioBursts.push({ x: sx, y: sy, at: t, kind: "bass", seed: seeded(Math.floor(x * 17 + t * 11))() });
        }
        if (body.ground === FRIDGE_TOP[0] || body.ground === FRIDGE_TOP[1] || body.ground === FRIDGE_POT) {
          desktopStudioBursts.push({ x: FRIDGE.x, y: FRIDGE.top + 178, at: t, kind: "snack", seed: seeded(Math.floor(t * 19 + x * 3))() });
        }
      }
      if (was && body.sit && !was.sit && body.ground === FRIDGE_SPOT) {
        const x = body.x / K;
        desktopStudioBursts.push({ x: FRIDGE.x, y: FRIDGE.top + 178, at: t, kind: "snack", seed: seeded(Math.floor(t * 19 + x * 3))() });
      }
      desktopStudioSeen.set(person, { landed: body.landed, sit: body.sit });
    }
    const companions = crowd.filter((p) => p.body.sit && (p.body.ground === SOFA.seat || ARMS.includes(p.body.ground))).length;
    if (companions >= 2 && !sofaGathered) sofaGatheredAt = t;
    sofaGathered = companions >= 2;
    onImage(ctx, (c) => {
      for (let i = desktopStudioBursts.length - 1; i >= 0; i -= 1) {
        const burst = desktopStudioBursts[i], age = t - burst.at;
        if (age > 1.05) { desktopStudioBursts.splice(i, 1); continue; }
        if (age < 0) continue;
        const k = age / 1.05;
        c.save();
        c.globalAlpha = (1 - k) * 0.75;
        if (burst.kind === "bass") {
          c.strokeStyle = "#62d9ff"; c.lineWidth = 2.5;
          c.beginPath(); c.arc(burst.x, burst.y, 14 + k * (34 + burst.seed * 15), 0, TAU); c.stroke();
        } else {
          c.textAlign = "center"; c.font = `700 14px ${SIGN}`;
          c.fillStyle = "#ffd23e"; c.strokeStyle = "rgba(30,20,40,.9)"; c.lineWidth = 3;
          c.strokeText("PSSHT !", burst.x, burst.y - age * 32);
          c.fillText("PSSHT !", burst.x, burst.y - age * 32);
        }
        c.restore();
      }
      const age = t - sofaGatheredAt;
      if (age >= 0 && age < 2.2) {
        c.save();
        c.globalAlpha = Math.min(1, age * 4, (2.2 - age) * 1.5) * Math.min(1, 0.45 + dt * 5);
        c.font = `700 22px ${SIGN}`; c.textAlign = "center";
        c.fillStyle = "#ff5fb4"; c.strokeStyle = "rgba(22,14,34,.9)"; c.lineWidth = 4;
        c.strokeText("SESSION CANAPÉ", 1185, 245 - age * 10);
        c.fillText("SESSION CANAPÉ", 1185, 245 - age * 10);
        c.restore();
      }
    });
  }

  // ---------- Devant : la canette, les particules, la nuit, les bulles ----------

  // Le soir, le studio se tamise (derrière les persos) : un voile bleu nuit, troué par les lampes,
  // l'écran, le frigo, la cabine, ON AIR.
  let veilCanvas = null;
  function veil(ctx, t) {
    // L'éclairage de nuit n'arrive qu'à minuit ; avant, la pièce garde sa lumière.
    const alpha = 0.58 * (window.WorldSky?.deepNight?.() ?? 0);
    if (alpha < 0.01) return;
    if (!veilCanvas) {
      veilCanvas = document.createElement("canvas");
      veilCanvas.width = W / 2;
      veilCanvas.height = Maps.H / 2;
    }
    const c = veilCanvas.getContext("2d");
    c.setTransform(0.5, 0, 0, 0.5, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, W, Maps.H);
    c.fillStyle = `rgba(14, 10, 40, ${alpha})`;
    c.fillRect(0, 0, W, Maps.H);
    c.globalCompositeOperation = "destination-out";
    const holes = [
      ...LAMPS.map(([x, y]) => [x, y + 130, 160, 0.65]),
      [SCREEN.x + SCREEN.w / 2, SCREEN.y + SCREEN.h / 2, 230, music() ? 0.7 : 0.35],
      [FRIDGE.x, 230, 110, 0.75], [BOOTH.glass[0] + BOOTH.glass[2] / 2, 540, 180, 0.5],
      [ON_AIR.x, ON_AIR.y, 100, 0.7 * onAirBlink(t)], [LAMP.bulb[0], LAMP.bulb[1] + 30, 140, lampOn(t) ? 0.75 : 0],
    ];
    for (const [x, y, r, k] of holes) {
      if (k < 0.01) continue;
      const g = c.createRadialGradient(P(x), P(y), 0, P(x), P(y), P(r));
      g.addColorStop(0, `rgba(0, 0, 0, ${k})`);
      g.addColorStop(0.5, `rgba(0, 0, 0, ${k * 0.6})`);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = g;
      c.fillRect(P(x - r), P(y - r), P(r * 2), P(r * 2));
    }
    // La vidéo n'est jamais voilée.
    c.clearRect(P(SCREEN.x), P(SCREEN.y), P(SCREEN.w), P(SCREEN.h));
    ctx.drawImage(veilCanvas, 0, 0, W, Maps.H);
  }

  // Ma petite flèche jaune (celle de l'Appartakaf) : ↓ devant un objet ou devant le frigo, ↑ au pied de
  // l'échelle, ↓ en haut.
  const chip = (ctx, x, y, dir) => window.Appartakaf?.chip(ctx, x, y, dir);
  function useHint(ctx, t, crowd) {
    const mine = crowd.find((p) => p.isMe);
    const body = mine?.body;
    if (!body || body.climb || body.sit || !body.ground || Math.abs(body.vx) > 60) return;
    const y = body.y - 92 + Math.sin(t * 6) * 4;
    const spot = useAt(mine);
    const zone = climbs[0];
    const onLadder = body.x >= zone.x1 && body.x <= zone.x2;
    if (spot || body.ground === FRIDGE_SPOT || body.ground === CHAIR.seat || body.ground === STOOL) chip(ctx, body.x, y, 1);
    else if (onLadder && body.ground === ground) chip(ctx, body.x, y, -1);
    else if (onLadder && MEZZ_FLOOR.includes(body.ground)) chip(ctx, body.x, y, 1);
  }

  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    frontCovers(ctx, t, crowd);
    onImage(ctx, (c) => drawBits(c, t, dt));
    if (pianoGlow.length) onImage(ctx, (c) => pianoVisualizer(c, t));
    drawNotes(ctx, t);
    useHint(ctx, t, crowd);
  }

  // ---------- Le lieu ----------

  // La file de la régie, relayée par le lieu (la mienne comprise) : ce qui vient de se passer s'affiche
  // au-dessus de l'écran. Ma vidéo perdue (deux ajouts au même moment : le dernier arrivé gagne) repart.
  function onShare(o, s, at, person, now) {
    if (o === "piano") {
      receivePiano(s, at, person, now);
      return;
    }
    if (o !== "ecran") return;
    setQueue(s, at);
    const who = cleanName(s?.b) || cleanName(s?.n) || "quelqu'un";
    const tell = (text, dur = 3) => note("regie", P(SCREEN.x + SCREEN.w / 2), P(SCREEN.y) - 14, text, lastT, { big: true, color: "#ffd23e", dur });
    if (s?.w === "add" || s?.v) tell(queue.length > 1 ? `♪ ${who} ajoute une vidéo à la file (${queue.length - 1}e à suivre)` : `♪ ${who} lance une vidéo`);
    else if (s?.w === "skip") tell(queue.length ? `${who} passe à la suivante` : `${who} coupe la musique`, 2.6);
    else if (s?.w === "next") { if (queue.length) tell(`♪ au tour de la vidéo de ${queue[0].name || "quelqu'un"}`, 2.6); }
    else if (s?.w === "now") tell(`♪ ${who} met une vidéo tout de suite`);
    else if (s?.w === "auto") tell(s?.a === 1 ? `${who} active la lecture auto` : `${who} coupe la lecture auto`, 2.4);
    else if (s?.w === "auto-next") tell("♪ lecture auto : une vidéo qui va avec", 2.6);
    else if (s?.w === "seek") tell(`${who} déplace la vidéo`, 2);
    else if (s?.w === "pause") tell(`${who} met en pause`, 2);
    else if (s?.w === "play") tell(`${who} relance la vidéo`, 2);
    else if (!queue.length && s?.b) tell(`${who} coupe la musique`, 2.6);
    if (waiting) {
      if (queue.some((v) => v.id === waiting.id)) waiting = null;
      else if (s?.w !== "stop" && waiting.tries < 2) {
        const mine = waiting;
        mine.tries += 1;
        setTimeout(() => {
          if (waiting !== mine || queue.some((v) => v.id === mine.id)) return;
          const live = rest();
          if (live.length < QUEUE_MAX) write([...live, { id: mine.id, name: cleanName(me?.name) }], "add", !head.done && live.length > 0);
        }, 400 + Math.random() * 900);
      } else waiting = null;
    }
    if (person && !["next", "seek", "pause", "play"].includes(s?.w)) kick("console", lastT);
  }
  // En arrivant : la file de la régie (si la première passe encore, l'écran la reprend où elle en est).
  function shared(props) {
    const entry = props.ecran;
    queue = [];
    head = { at: 0, dur: 0, done: false };
    waiting = null;
    if (entry?.s && Number.isFinite(entry.at)) setQueue(entry.s, entry.at / 1000);
  }

  // ---------- Noël : le studio décoré, dessiné ----------
  // À Noël (Fete.season), le studio a son propre dessin (salle-noel.webp), calé au pixel près sur celui de l'année :
  // guirlandes d'ampoules au plafond et le long des murs, guirlandes de sapin sous l'étagère, la mezzanine, le bureau
  // et le clavier, deux couronnes. L'écran et la fenêtre y sont troués comme dans l'autre ; toute la géométrie reste
  // valable, et le code repose dessus ce qu'il pose toute l'année (les affiches, le logo, les pochettes). L'image
  // change en cours de route si la saison change ; à minuit, sous le voile, les ampoules restent allumées.
  const SALLE_SRC = "/assets/monde/studio/salle.webp?v=1";
  const NOEL_SRC = "/assets/monde/studio/salle-noel.webp?v=3";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /salle-noel/.test(image?.src || "");
  let noel = false;
  const MEDAL_BASE = { x: MEDAL.x, y: MEDAL.y, r: MEDAL.r, face: MEDAL.face };
  const ON_AIR_BASE = ON_AIR.rect;
  const DISCS_BASE = DISCS.map(([x]) => x);
  const DISCS_NOEL = [1037.5, 1165.5, 1297.5];
  function setSeason(on) {
    if (on === noel) return;
    noel = on;
    // Le dessin de Noël a bougé de quelques pixels la médaille et le caisson ON AIR : le logo et le panneau
    // se recentrent dessus.
    Object.assign(MEDAL, on ? { x: 1190.3, y: 394, r: 47, face: 37.5 } : MEDAL_BASE);
    ON_AIR.rect = on ? [85, 418, 121, 23] : ON_AIR_BASE;
    // Les trois cadres de la mezzanine aussi : la pochette et son titre au milieu du fond sombre.
    DISCS.forEach((disc, i) => { disc[0] = on ? DISCS_NOEL[i] : DISCS_BASE[i]; });
    // Ce qui est découpé dans l'image se refait sur la nouvelle.
    picked = null;
    rail = undefined;
    leaf = undefined;
    bulb = undefined;
    fairy = null;
  }
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = salle();
    setSeason(image ? isNoelImage(image) : want);
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const next = new Image();
    next.onload = () => {
      swapping = false;
      const map = Maps.studio;
      if (!map.img || wantNoel() !== want) return;
      map.img.salle = next;
      window.dispatchEvent(new Event("monde:repaint"));
    };
    next.onerror = () => {
      swapping = false;
      swapFailed = performance.now();
    };
    next.src = want ? NOEL_SRC : SALLE_SRC;
  }

  // Les ampoules des guirlandes : un petit halo qui scintille sur chacune, et passé minuit, leurs pixels repris de
  // l'image et reposés par-dessus le voile. Pas les suspensions, les enceintes, la cabine, la lampe ni le caisson.
  const FAIRY_ZONE = [0, 0, 1672, 800];
  const FAIRY_SKIP = [...LAMPS.map(([x, y]) => [x - 40, y - 30, 80, 60]), ...SPEAKERS.map((s) => s.rect), [1004, 444, 362, 222], [1496, 530, 110, 70],
    [1496, 686, 166, 150], [MEDAL.x - MEDAL.r, MEDAL.y - MEDAL.r, MEDAL.r * 2, MEDAL.r * 2], [380, 590, 420, 70]];
  const FAIRY = (r, g, b) => r > 238 && g > 205 && b > 90 && b < 232 && r - b > 60;
  let fairy = null;
  function buildFairy(image) {
    // Sur téléphone, le calque des ampoules est lu à la moitié de la taille du dessin agrandi : quatre fois moins de
    // mémoire en arrivant (sur iPhone, ce pic d'une quarantaine de Mo faisait fermer l'appli).
    const src = pixels(image);
    const s = window.MondeMobile?.phone ? Math.min(src, 1) : src;
    const [x, y, w, h] = FAIRY_ZONE;
    const spots = [];
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const g = canvas.getContext("2d", { willReadFrequently: true });
      g.drawImage(image, x * src, y * src, w * src, h * src, 0, 0, canvas.width, canvas.height);
      const data = g.getImageData(0, 0, canvas.width, canvas.height);
      const px = data.data;
      // La couleur des ampoules, pixel par pixel ; puis les zones écartées, vidées d'un bloc (les tester à chaque
      // pixel figeait l'arrivée au Studio d'une seconde et demie).
      for (let k = 0; k < px.length; k += 4) if (px[k + 3] < 110 || !FAIRY(px[k], px[k + 1], px[k + 2])) px[k + 3] = 0;
      for (const [sx, sy, sw, sh] of FAIRY_SKIP) {
        const i0 = Math.max(0, Math.ceil((sx - x) * s)), i1 = Math.min(canvas.width, Math.ceil((sx + sw - x) * s));
        const j0 = Math.max(0, Math.ceil((sy - y) * s)), j1 = Math.min(canvas.height, Math.ceil((sy + sh - y) * s));
        for (let j = j0; j < j1; j += 1) for (let i = i0; i < i1; i += 1) px[(j * canvas.width + i) * 4 + 3] = 0;
      }
      g.putImageData(data, 0, 0);
      const cell = Math.max(2, Math.round(8 * s));
      for (let cy = 0; cy < canvas.height; cy += cell) {
        for (let cx = 0; cx < canvas.width; cx += cell) {
          let n = 0;
          for (let j = cy; j < Math.min(canvas.height, cy + cell); j += 1) {
            for (let i = cx; i < Math.min(canvas.width, cx + cell); i += 1) if (px[(j * canvas.width + i) * 4 + 3]) n += 1;
          }
          if (n >= cell * cell * 0.2) spots.push({ x: x + (cx + cell / 2) / s, y: y + (cy + cell / 2) / s, i: spots.length });
        }
      }
      return { piece: { canvas, x, y, w, h }, spots };
    } catch {
      return { piece: null, spots };
    }
  }
  // Les guirlandes vivent toute la journée (NoelDeco.fairy : le programme du boîtier, les ampoules qui s'éteignent et
  // qui brillent) ; passé minuit, sous le voile, leurs pixels et leurs halos reviennent à l'éclat de chaque ampoule.
  function fairyAnim(ctx, t) {
    const image = salle();
    if (!image || !window.NoelDeco) return;
    fairy ||= buildFairy(image);
    fairy.anim ||= window.NoelDeco.fairyBulbs(fairy.spots, 8, 1672);
    onImage(ctx, (c) => window.NoelDeco.fairy(c, fairy.anim, t, 0, 3));
  }
  function fairyLights(ctx) {
    const deep = window.WorldSky?.deepNight?.() ?? 0;
    if (!fairy?.anim || deep < 0.01) return;
    onImage(ctx, (c) => window.NoelDeco.fairyFront(c, fairy.anim, [fairy.piece], deep, deep));
  }

  Maps.define({
    id: "studio",
    scenePianist: atStool,
    scenePad(index) {
      return [P(PADS.x+(index%PADS.cols+.5)*PADS.cw),P(PADS.y+(Math.floor(index/PADS.cols)+.5)*PADS.ch)];
    },
    name: "Le studio Immigré",
    indoor: true,
    spawn: SPAWN,
    surfaces,
    climbs,
    // ↓ devant la console, les platines, les pads, le micro… (pas le fauteuil : on s'y assoit) : on garde sa danse.
    danceDown: (body) => {
      if (body.ground !== ground) return false;
      const x = body.x / K;
      const spot = USES.find((u) => Math.abs(x - u.x) <= u.half);
      return Boolean(spot) && !spot.seat;
    },
    screen: SCREEN_RECT,
    exits: [
      // La porte capitonnée ramène sur les Toits, devant la porte du studio.
      { to: "toits", door: { x: P(DOOR.x), y: P(FLOOR), w: P(DOOR.w) }, spawn: { x: 697, y: 629, d: 1 } },
    ],
    paintSky,
    animateSky,
    animate,
    animateFront,
    leave,
    onShare,
    shared,
  });
  // L'image, relue à chaque chargement : le studio de l'année ou celui de Noël, selon la saison du moment.
  Object.defineProperty(Maps.studio, "art", { enumerable: true, configurable: true, get: () => ({ salle: wantNoel() ? NOEL_SRC : SALLE_SRC, ouga: "/assets/monde/studio/affiche-ouga-sexe.webp?v=1", kkk: "/assets/monde/studio/affiche-k-kom-kanet.webp?v=1" }) });
})();
