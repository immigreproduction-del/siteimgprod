/* Le Koffre — la salle des Kafpoints du Bon Roi, derrière la porte ronde du coffre-fort des Oubliettes : ↓ devant
   le coffre-fort, là-bas, et l'on arrive ici devant la porte entrouverte (↓ devant elle pour ressortir).
   Le décor est une illustration (assets/monde/coffre/salle.webp) dont les vitres de la petite fenêtre à barreaux
   sont découpées : le vrai ciel passe derrière. Tout ce qui bouge est posé par-dessus, réglé sur l'heure commune
   (la même chez tout le monde) :
   - le torrent sous les arcades : le courant qui file de gauche à droite (trois couches de stries, l'écume, la
     surface qui ondule), les remous contre les piles (l'eau qui s'y écrase et gicle, les tourbillons derrière),
     les bulles, les reflets qui dansent sous les voûtes, les pièces qui roulent au fond, un poisson d'or qui saute,
     et ce que le courant emporte (un canard, une claquette, la bouée Kafky) ;
   - la goulotte : la cascade de pièces coule pour de vrai, des pièces rebondissent sur la pièce K géante et
     dévalent la montagne ; toutes les 3 minutes, le JACKPOT : la goulotte crache trois fois plus ;
   - des pièces qui glissent sur les pentes, des reflets dorés qui balaient l'or, des étincelles, les gemmes ;
   - les flammes des six coupes et des bougies du lustre, la lumière de la fenêtre (le jour) et ses poussières, la
     lueur des torches des Oubliettes par la porte entrouverte, les bannières qui ondulent.
   Ce qui sert (↓, la flèche jaune le dit) :
   - la pièce K géante, debout sur le piédestal : elle tourne (et montre le Bon Roi au dos) ;
   - au sol : fouiller les pièces (à gauche), jeter une pièce au torrent (au milieu), le vase qui fait écho, la pile
     qui s'écroule, les sacs K, la balance (elle dit combien tu vaux, toujours le même prix pour le même joueur) ;
   - en haut : les sacs du balcon, les lingots, le vase de la marche, l'amphore, la coupe près du trône ;
   - s'asseoir (↓) : sur le coussin (on essaie la couronne), sur le trône de rechange, dans les plateaux de la balance.
   Atterrir dans l'or fait gicler des pièces, marcher dessus en fait rouler, les sacs font rebondir, sauter près du
   lustre l'agite. Les touches partent avec les gestes : tout se voit chez tout le monde.
   Le son (sound.js, ambiance « coffre ») : le torrent, la goulotte, des pièces qui tintent.
   Chemins : sol → (saut) colline de pièces → montagne → piédestal → pente de droite → marches → estrade du trône →
   dossier du trône ; sol → vase, pile, sacs (rebond) → corniche de l'amphore → marches ; échelle → balcon →
   étagère des couronnes (coussin, lingots). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Art = window.WorldArt;
  const A = window.Appartakaf;
  const { sparkle } = window.Props;
  const { W, SIGN, IMG } = Maps;
  const { seeded } = window.Ink;
  const KEY = window.WorldPhysics.KEY;
  const { TAU, clamp } = A;
  const ease = (v) => {
    const k = clamp(v, 0, 1);
    return k * k * (3 - 2 * k);
  };

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const salle = () => Maps.coffre?.img?.salle || null;
  // Le fichier est agrandi (×2) : ses pixels sont plus petits que les coordonnées relevées.
  const pixels = (image) => (image.naturalWidth || image.width) / 1672;
  function onImage(ctx, draw) {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  }
  // Recopie un morceau de l'illustration par-dessus ce qu'on vient de dessiner.
  function cover(c, image, x1, y1, x2, y2) {
    const s = pixels(image);
    c.drawImage(image, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, x1, y1, x2 - x1, y2 - y1);
  }
  // Un bruitage placé dans le décor (coordonnées de l'image).
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);
  // Un tirage fixe (0 à 1) pour un numéro : le même chez tout le monde.
  const rnd = (n) => seeded(Math.floor(n) * 9973 + 17)();

  // ---------- Géométrie (partagée par la physique et le dessin) ----------

  const FLOOR = 716;
  const floor = { x1: -40, x2: W + 40, y1: P(FLOOR), y2: P(FLOOR), solid: true };
  const DOOR = { x: 182, gap: [150, 215] };
  const LADDER = { x1: 323, x2: 385, top: 264 };

  // Le balcon du haut, vu un peu en biais : il descend vers la droite. Au-dessus de l'échelle il est plat (on y
  // arrive en grimpant) ; devant les sacs, ↓ sert aux sacs au lieu de faire descendre.
  const balconyBags = path([[40, 222], [185, 244]], { keep: true });
  const balcony = [...balconyBags, ...path([[185, 244], [323, 265]]), span(323, 385, 266), ...path([[385, 266], [537, 297]])];

  // L'étagère des couronnes : le coussin (on s'y assoit) et la pyramide de lingots.
  const shelf = span(388, 728, 412);
  const cushion = span(503, 596, 380, { seat: true });
  const ingots = span(600, 680, 357, { keep: true });
  const CROWN = { x1: 526, y1: 318, x2: 590, y2: 367 };

  // La pièce K géante sur son piédestal, et la montagne de pièces qui monte jusqu'à lui.
  const COIN = { x: 908.5, y: 369, r: 88 };
  const pedestal = span(813, 1017, 428, { keep: true });
  const HILL = [[258, 510], [322, 516], [400, 549], [452, 576], [505, 594], [555, 582], [600, 566], [650, 528], [700, 494], [750, 456], [790, 433], [813, 428]];
  const SLOPE = [[1017, 428], [1040, 446], [1065, 472], [1100, 478], [1135, 506], [1165, 540], [1192, 556]];
  const hill = path(HILL);
  const slope = path(SLOPE);
  const PILE = [...HILL, ...SLOPE];
  const gold = [...hill, pedestal, ...slope];

  // À droite : ce qui est posé au sol, puis les marches de pierre jusqu'à l'estrade du trône.
  const vaseFloor = span(1160, 1232, 604, { keep: true });
  const stack = span(1254, 1308, 612);
  const bags = [span(1324, 1414, 620, { bounce: 820 }), span(1422, 1496, 638, { bounce: 760 })];
  const PANS = [{ x: 1528, y: 662 }, { x: 1631, y: 662 }];
  const pans = [span(1500, 1556, 662, { seat: true }), span(1605, 1658, 662, { seat: true })];
  const SCALE = { x: 1580, y: 590 };
  const ledge = span(1235, 1474, 565);
  const amphora = span(1350, 1414, 482, { keep: true });
  const stepOne = span(1134, 1240, 467);
  const stepTwo = span(1202, 1314, 430);
  const vaseTop = span(1222, 1280, 336);
  const dais = span(1300, 1700, 386);
  const throne = span(1497, 1568, 352, { seat: true });
  const throneTop = span(1545, 1625, 258);
  const stacksTop = [span(1333, 1366, 305), span(1402, 1436, 331)];

  const surfaces = [
    floor,
    ...balcony,
    shelf, cushion, ingots,
    ...gold,
    vaseFloor, stack, ...bags, ...pans,
    ledge, amphora, stepOne, stepTwo, vaseTop, dais, throne, throneTop, ...stacksTop,
  ];
  const climbs = [{ x1: P(LADDER.x1), x2: P(LADDER.x2), y1: P(LADDER.top), y2: P(FLOOR) + 2 }];
  const SPAWN = { x: P(DOOR.x + 6), y: P(FLOOR), d: 1 };

  // La hauteur de l'or à l'abscisse x (image) : le dessus de la pièce K, la montagne, sinon le sol.
  function pileY(x) {
    if (x < PILE[0][0] || x > PILE[PILE.length - 1][0]) return FLOOR - 3;
    for (let i = 1; i < PILE.length; i += 1) {
      const [x2, y2] = PILE[i];
      if (x <= x2) {
        const [x1, y1] = PILE[i - 1];
        return x2 === x1 ? y2 : y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
      }
    }
    return FLOOR - 3;
  }
  const onCoin = (x) => Math.abs(x - COIN.x) < COIN.r - 4;
  const topAt = (x) => (onCoin(x) ? Math.min(pileY(x), COIN.y - Math.sqrt(COIN.r ** 2 - (x - COIN.x) ** 2)) : pileY(x));
  const slopeAt = (x) => (topAt(x + 2) - topAt(x - 2)) / 4;

  // ---------- Décor fixe : l'illustration, et le ciel derrière la fenêtre ----------

  const WINDOW = { x1: 676, x2: 750, top: 152, y2: 223 };

  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#3a1440";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, Maps.H);
  }

  function animateSky(ctx, t) {
    if (!salle() || !window.WorldSky) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(P(WINDOW.x1), P(WINDOW.top), P(WINDOW.x2 - WINDOW.x1), P(WINDOW.y2 - WINDOW.top));
    ctx.clip();
    window.WorldSky.backdrop(ctx, t);
    ctx.restore();
  }

  // ---------- Petites pièces d'or (cascade, pentes, éclats) ----------

  // Une pièce vue de face (squash 1) ou qui tourne sur elle-même (squash vers 0), éventuellement penchée.
  function goldCoin(c, x, y, r, squash = 1, tilt = 0, alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(1, Math.max(0.14, Math.abs(squash)));
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fillStyle = "#d8930f";
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = "#6e3f08";
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r * 0.74, 0, TAU);
    c.fillStyle = "#ffd03c";
    c.fill();
    if (Math.abs(squash) > 0.45) {
      c.font = `900 ${r * 1.05}px ${SIGN}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#c27c0c";
      c.fillText("K", 0, r * 0.06);
    }
    c.beginPath();
    c.ellipse(-r * 0.3, -r * 0.34, r * 0.3, r * 0.16, -0.6, 0, TAU);
    c.fillStyle = "rgba(255, 252, 220, .85)";
    c.fill();
    c.restore();
  }

  // Le trajet d'une pièce lâchée en (x, y) avec un élan : elle tombe, rebondit (sur la pièce K, elle part sur le
  // côté), puis roule dans le sens de la pente jusqu'à s'arrêter. Calculé une fois, image par image (1/60 s).
  function simulate(x, y, vx, vy, seed) {
    const r = seeded(seed);
    const out = [];
    const dt = 1 / 60;
    let rolling = false;
    let bounces = 0;
    let still = 0;
    for (let i = 0; i < 220; i += 1) {
      if (rolling) {
        const s = slopeAt(x);
        vx += ((1100 * s) / (1 + s * s)) * dt;
        vx *= 1 - 1.4 * dt;
        x = clamp(x + vx * dt, 24, 1650);
        const top = topAt(x);
        if (top > y + 5) {
          rolling = false;
          vy = 0;
        } else y = top;
        still = Math.abs(vx) < 10 && Math.abs(s) < 0.35 ? still + 1 : 0;
      } else {
        vy += 1100 * dt;
        x = clamp(x + vx * dt, 24, 1650);
        y += vy * dt;
        const top = topAt(x);
        if (y >= top) {
          y = top;
          if (vy > 170 && bounces < 2) {
            vy = -vy * (0.3 + r() * 0.2);
            vx = vx * 0.7 + (onCoin(x) ? Math.sign(x - COIN.x || 1) * (60 + r() * 120) : (r() - 0.5) * 70);
            bounces += 1;
          } else {
            rolling = true;
            vy = 0;
          }
        }
      }
      out.push(x, y, rolling ? vx : 99);
      if (still > 24) break;
    }
    return out;
  }
  const tracks = new Map();
  function track(key, make) {
    let found = tracks.get(key);
    if (!found) {
      found = make();
      tracks.set(key, found);
      if (tracks.size > 260) tracks.delete(tracks.keys().next().value);
    }
    return found;
  }
  // Dessine une pièce suivie à l'âge age (en s) ; renvoie false une fois finie.
  function drawTracked(c, pts, age, r, spin, life) {
    const n = pts.length / 3;
    const i = Math.min(n - 1, Math.floor(age * 60));
    const x = pts[i * 3];
    const y = pts[i * 3 + 1];
    const v = pts[i * 3 + 2];
    const fade = clamp((life - age) / 0.6, 0, 1);
    if (fade <= 0) return false;
    if (v === 99) goldCoin(c, x, y - r * 0.4, r, Math.cos(age * spin), age * 3, fade);
    else goldCoin(c, x, y - r * 0.9, r, 1, x / r, fade);
    return true;
  }

  // ---------- Le torrent sous les arcades ----------

  // Les ouvertures des arcades (x de l'image) et la hauteur de leur voûte ; l'eau coule de gauche à droite.
  const ARCHES = [[-10, 70, 812], [178, 390, 808], [642, 873, 808], [1003, 1300, 808], [1357, 1617, 815], [1640, 1690, 812]];
  const SPRING = 852;
  const SURFACE = 882;
  const BOTTOM = 941;
  const LOOP = 1900;
  const archPath = (c, [x1, x2, top]) => {
    const cx = (x1 + x2) / 2;
    c.moveTo(x1, BOTTOM);
    c.lineTo(x1, SPRING);
    c.ellipse(cx, SPRING, (x2 - x1) / 2, SPRING - top, 0, Math.PI, 0);
    c.lineTo(x2, BOTTOM);
    c.closePath();
  };
  // La surface : trois ondulations qui filent vers la droite.
  const waveY = (x, t) => SURFACE + 2.6 * Math.sin(x * 0.045 - t * 7.5) + 1.5 * Math.sin(x * 0.11 - t * 12.3) + 0.9 * Math.sin(x * 0.23 - t * 17);
  // Ce qui passe en x à l'instant t, parti de x0 à la vitesse v (en boucle derrière les piles).
  const flow = (x0, v, t) => ((((x0 + t * v) % LOOP) + LOOP) % LOOP) - 110;

  const splashes = [];

  function torrent(c, image, t) {
    const s = pixels(image);
    c.save();
    c.beginPath();
    for (const arch of ARCHES) archPath(c, arch);
    c.clip();

    // Le fond de l'eau tremble : l'illustration redessinée en fines tranches décalées.
    for (const [x1, x2] of ARCHES) {
      const a = Math.max(0, x1);
      const b = Math.min(1672, x2);
      for (let y = SURFACE - 2; y < BOTTOM; y += 3) {
        const dx = 2.4 * Math.sin(y * 0.21 - t * 5.2) + 1.7 * Math.sin(y * 0.07 + t * 3.3);
        const h = Math.min(3, BOTTOM - y);
        c.drawImage(image, a * s, y * s, (b - a) * s, h * s, a + dx, y, b - a, h + 0.4);
      }
    }

    // La voûte au-dessus de l'eau, assombrie, et les reflets du courant qui y dansent.
    const vault = c.createLinearGradient(0, 806, 0, SURFACE);
    vault.addColorStop(0, "rgba(14, 6, 30, .1)");
    vault.addColorStop(1, "rgba(14, 6, 30, .38)");
    c.fillStyle = vault;
    c.fillRect(0, 800, 1672, SURFACE - 800);
    // Les reflets du courant sous la voûte : des taches de lumière qui glissent et scintillent, plus fortes
    // près de l'eau.
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 90; i += 1) {
      const x = flow(rnd(i + 1100) * LOOP, 70 + rnd(i + 1101) * 60, t);
      const h = rnd(i + 1102);
      const y = SURFACE - 6 - h * 52 + 2 * Math.sin(t * 2.4 + i);
      const shine = Math.max(0, Math.sin(t * (2.2 + rnd(i + 1103) * 2.5) + i * 1.7));
      if (shine < 0.15) continue;
      c.beginPath();
      c.ellipse(x, y, 7 + rnd(i + 1104) * 16, 1.4 + (1 - h) * 1.6, Math.sin(t + i) * 0.15, 0, TAU);
      c.fillStyle = `rgba(110, 230, 255, ${shine * (0.32 - h * 0.24)})`;
      c.fill();
    }
    c.restore();

    // La masse d'eau : turquoise en haut, plus sombre au fond.
    const deep = c.createLinearGradient(0, SURFACE, 0, BOTTOM);
    deep.addColorStop(0, "rgba(40, 200, 220, .2)");
    deep.addColorStop(0.55, "rgba(10, 100, 150, .14)");
    deep.addColorStop(1, "rgba(4, 30, 70, .34)");
    c.fillStyle = deep;
    c.fillRect(0, SURFACE - 6, 1672, BOTTOM - SURFACE + 6);

    // Les pièces qui roulent au fond, poussées par le courant.
    for (let i = 0; i < 16; i += 1) {
      const v = 70 + rnd(i * 3 + 1) * 110;
      const x = flow(rnd(i * 3 + 2) * LOOP, v, t);
      const hop = Math.abs(Math.sin(t * (3 + rnd(i) * 3) + i)) * 4;
      const y = 922 + rnd(i * 3 + 3) * 13 - hop;
      goldCoin(c, x, y, 6 + rnd(i + 40) * 3, Math.cos(t * (4 + rnd(i + 9) * 5) + i), Math.sin(t * 2 + i) * 0.4, 0.8);
    }
    c.fillStyle = "rgba(10, 70, 110, .22)";
    c.fillRect(0, 905, 1672, BOTTOM - 905);

    // Les bulles qui remontent en filant.
    for (let i = 0; i < 26; i += 1) {
      const life = (t * (0.5 + rnd(i + 70) * 0.5) + rnd(i + 71)) % 1;
      const x = flow(rnd(i + 72) * LOOP, 160, t) + life * 30;
      const y = BOTTOM - 4 - life * (BOTTOM - SURFACE - 4);
      c.beginPath();
      c.arc(x, y, 1.3 + rnd(i + 73) * 2.2, 0, TAU);
      c.strokeStyle = `rgba(200, 250, 255, ${0.55 * (1 - life * 0.6)})`;
      c.lineWidth = 1;
      c.stroke();
    }

    // Le courant : trois couches de stries qui filent, plus vite près de la surface.
    c.lineCap = "round";
    for (let layer = 0; layer < 3; layer += 1) {
      const v = [460, 340, 240][layer];
      for (let i = 0; i < 46; i += 1) {
        const n = layer * 100 + i;
        const x = flow(rnd(n) * LOOP, v * (0.85 + rnd(n + 5) * 0.3), t);
        const y = SURFACE + 5 + layer * 15 + rnd(n + 1) * 10 + 1.4 * Math.sin(t * 4 + n);
        const len = 16 + rnd(n + 2) * 42 - layer * 6;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + len / 2, y - 2.5, x + len, y);
        c.lineWidth = 2.4 - layer * 0.6;
        c.strokeStyle = `rgba(200, 252, 255, ${0.62 - layer * 0.17})`;
        c.stroke();
      }
    }

    for (const [x1, x2] of ARCHES) {
      const a = Math.max(-10, x1);
      const b = Math.min(1690, x2);
      // La surface qui ondule : un liseré clair, une ombre dessous.
      c.beginPath();
      c.moveTo(a, SURFACE - 14);
      for (let x = a; x <= b; x += 5) c.lineTo(x, waveY(x, t));
      c.lineTo(b, SURFACE - 14);
      c.closePath();
      c.fillStyle = "rgba(16, 8, 34, .42)";
      c.fill();
      c.beginPath();
      for (let x = a; x <= b; x += 5) {
        const y = waveY(x, t);
        if (x === a) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.lineWidth = 3.2;
      c.strokeStyle = "rgba(170, 245, 255, .78)";
      c.stroke();
      c.lineWidth = 1.2;
      c.strokeStyle = "rgba(255, 255, 255, .9)";
      c.stroke();

      // Des moutons d'écume sur les crêtes, emportés plus vite que tout le reste.
      for (let i = 0; i < 4; i += 1) {
        const x = a + ((rnd(i + x1) * (b - a) + t * (430 + i * 40)) % (b - a + 60)) - 30;
        const y = waveY(x, t);
        c.beginPath();
        c.moveTo(x - 12, y + 1);
        c.quadraticCurveTo(x - 2, y - 6, x + 9, y - 1);
        c.quadraticCurveTo(x + 3, y + 2, x - 12, y + 1);
        c.fillStyle = "rgba(255, 255, 255, .85)";
        c.fill();
      }
      // Contre la pile de droite, l'eau s'écrase : elle monte en bourrelet, bouillonne d'écume et gicle.
      if (x2 < 1672) {
        const surge = 6 + 2.5 * Math.sin(t * 5.1 + x2) + 1.5 * Math.sin(t * 13 + x2);
        c.beginPath();
        c.moveTo(x2 - 54, waveY(x2 - 54, t));
        c.quadraticCurveTo(x2 - 18, waveY(x2 - 18, t) - surge * 0.4, x2, SURFACE - surge);
        c.lineTo(x2, SURFACE + 14);
        c.lineTo(x2 - 54, SURFACE + 14);
        c.closePath();
        const swell = c.createLinearGradient(0, SURFACE - surge, 0, SURFACE + 14);
        swell.addColorStop(0, "rgba(220, 252, 255, .85)");
        swell.addColorStop(1, "rgba(60, 200, 230, 0)");
        c.fillStyle = swell;
        c.fill();
        for (let k = 0; k < 10; k += 1) {
          const j = (t * (2.6 + (k % 4) * 0.4) + k * 0.31) % 1;
          const fx = x2 - 3 - (k * 4.5) % 38 - j * 6;
          const fy = SURFACE - surge * (1 - (k * 4.5 % 38) / 40) + 2 - Math.sin(j * Math.PI) * 3;
          c.beginPath();
          c.ellipse(fx, fy, 2.2 + 2.6 * Math.sin(j * Math.PI), 1.5 + 1.2 * Math.sin(j * Math.PI), 0, 0, TAU);
          c.fillStyle = `rgba(255, 255, 255, ${0.55 + 0.4 * Math.sin(j * Math.PI)})`;
          c.fill();
        }
        for (let k = 0; k < 10; k += 1) {
          const life = (t * 1.9 + k / 10 + x2 * 0.013) % 1;
          const dir = 0.4 + rnd(k + x2) * 0.9;
          const dx = x2 - 4 - life * 46 * dir;
          const dy = SURFACE - surge - (70 * dir * life - 120 * life * life);
          c.beginPath();
          c.arc(dx, dy, 1.7 * (1 - life) + 0.7, 0, TAU);
          c.fillStyle = `rgba(225, 250, 255, ${0.9 * (1 - life)})`;
          c.fill();
        }
      }
      // Derrière la pile de gauche, le remous : des tourbillons qui tournent et lâchent de l'écume.
      if (x1 > 0) {
        for (let k = 0; k < 3; k += 1) {
          const cx = x1 + 24 + k * 28;
          const cy = SURFACE + 8 + k * 7;
          const spin = t * (4.2 - k * 0.8) + k * 2;
          for (let arm = 0; arm < 2; arm += 1) {
            c.beginPath();
            c.ellipse(cx, cy, 11 - k * 2, 3.6 - k * 0.6, 0, spin + arm * Math.PI, spin + arm * Math.PI + 1.9);
            c.lineWidth = 1.5;
            c.strokeStyle = `rgba(210, 250, 255, ${0.42 - k * 0.1})`;
            c.stroke();
          }
        }
        c.fillStyle = "rgba(255, 255, 255, .7)";
        for (let k = 0; k < 5; k += 1) {
          const life = (t * 1.1 + k / 5) % 1;
          c.beginPath();
          c.arc(x1 + 8 + life * 120, SURFACE + 2 + Math.sin(life * 9 + k) * 2, 3 * (1 - life) + 1, 0, TAU);
          c.fill();
        }
      }
    }

    // L'écume que le courant emporte, et des éclats de lumière sur l'eau.
    for (let i = 0; i < 30; i += 1) {
      const v = 360 + rnd(i + 200) * 120;
      const x = flow(rnd(i + 201) * LOOP, v, t);
      const y = waveY(x, t) + 1 + rnd(i + 202) * 4;
      c.fillStyle = "rgba(255, 255, 255, .78)";
      for (let k = 0; k < 4; k += 1) {
        c.beginPath();
        c.ellipse(x + k * 5 - rnd(i + k) * 3, y + (k % 2) * 2, 2.8 + rnd(i + k + 9) * 2.4, 1.6, 0, 0, TAU);
        c.fill();
      }
    }
    for (let i = 0; i < 18; i += 1) {
      const x = flow(rnd(i + 300) * LOOP, 300, t);
      const twinkle = Math.max(0, Math.sin(t * 6 + i * 1.9)) ** 3;
      if (twinkle > 0.05) sparkle(c, x, waveY(x, t) + 2, 6 * twinkle, "#e9fdff");
    }

    floaters(c, t);
    fish(c, t);

    // Les ronds dans l'eau (une pièce jetée, le poisson).
    for (let i = splashes.length - 1; i >= 0; i -= 1) {
      const sp = splashes[i];
      const age = t - sp.at;
      if (age > 1.2 || age < -0.1) {
        if (age > 1.2) splashes.splice(i, 1);
        continue;
      }
      for (let k = 0; k < 2; k += 1) {
        const a = age - k * 0.2;
        if (a < 0) continue;
        c.beginPath();
        c.ellipse(sp.x + a * 60, SURFACE + 2, 6 + a * 46, 2 + a * 7, 0, 0, TAU);
        c.lineWidth = 2;
        c.strokeStyle = `rgba(230, 252, 255, ${0.8 * (1 - a / 1.2)})`;
        c.stroke();
      }
    }

    // Une brume fraîche au ras de l'eau.
    const mist = c.createLinearGradient(0, SURFACE - 26, 0, SURFACE + 4);
    mist.addColorStop(0, "rgba(200, 240, 255, 0)");
    mist.addColorStop(1, `rgba(200, 240, 255, ${0.13 + 0.04 * Math.sin(t * 1.3)})`);
    c.fillStyle = mist;
    c.fillRect(0, SURFACE - 26, 1672, 30);
    c.restore();
  }

  // Ce que le courant emporte, un toutes les 23 s : un canard, une claquette, la bouée Kafky.
  const FLOAT_EVERY = 23;
  function floaters(c, t) {
    const n = Math.floor(t / FLOAT_EVERY);
    const x = -90 + (t - n * FLOAT_EVERY) * 330;
    if (x > 1760) return;
    const kind = n % 3;
    const y = waveY(x, t);
    c.save();
    c.translate(x, y);
    c.rotate(0.14 * Math.sin(t * 5.3) + 0.05 * Math.sin(t * 11));
    c.lineWidth = 2;
    c.strokeStyle = "#3a1a10";
    if (kind === 0) {
      // Le canard en plastique.
      c.beginPath();
      c.ellipse(0, -6, 17, 10, 0, 0, TAU);
      c.fillStyle = "#ffd23e";
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(9, -19, 8, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(16, -20);
      c.quadraticCurveTo(25, -18, 17, -15);
      c.fillStyle = "#ff8a1e";
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(11, -21, 1.8, 0, TAU);
      c.fillStyle = "#1a1030";
      c.fill();
    } else if (kind === 1) {
      // La claquette (elle a perdu son pied).
      c.beginPath();
      c.ellipse(0, -3, 22, 6, 0, 0, TAU);
      c.fillStyle = "#2b6cff";
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-6, -6);
      c.quadraticCurveTo(2, -20, 10, -6);
      c.lineWidth = 6;
      c.strokeStyle = "#ffffff";
      c.stroke();
    } else {
      // La bouée Kafky.
      c.beginPath();
      c.ellipse(0, -4, 22, 8, 0, 0, TAU);
      c.lineWidth = 7;
      c.strokeStyle = "#ff5aa0";
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = "#ffffff";
      c.setLineDash([6, 8]);
      c.stroke();
      c.setLineDash([]);
      if (IMG.kafky) c.drawImage(IMG.kafky, -15, -36, 30, 30);
    }
    c.restore();
  }

  // Le poisson d'or : toutes les 37 s, il saute hors de l'eau dans l'une des arcades.
  const FISH_EVERY = 37;
  const FISH_AIR = 1.25;
  function fishAt(t) {
    const n = Math.floor(t / FISH_EVERY);
    const s = t - n * FISH_EVERY;
    const [x1, x2] = ARCHES[1 + (n % 4)];
    const x0 = x1 + 40 + rnd(n + 900) * (x2 - x1 - 170);
    return { n, s, x0, x1: x0 + 95 };
  }
  function fish(c, t) {
    const f = fishAt(t);
    if (f.s > FISH_AIR) return;
    const k = f.s / FISH_AIR;
    const x = f.x0 + (f.x1 - f.x0) * k;
    const y = SURFACE - Math.sin(k * Math.PI) * 62;
    // Un poisson doré (faune.js), qui se cambre en sautant.
    window.Faune.fish(c, x, y, { color: "#ffb21e", fin: "#ff8a1e", size: 1.55, tilt: -Math.cos(k * Math.PI) * 0.9, t, wag: Math.sin(t * 30) * 0.4 });
  }

  // ---------- La goulotte et sa cascade de pièces ----------

  const CHUTE = { x1: 866, x2: 928, y1: 72, y2: 276, mouth: [897, 70] };
  const JACKPOT_EVERY = 180;
  const JACKPOT_LONG = 8;
  let releasedAt=-Infinity;
  function chuteLoad(t){
    if(!Maps.desktop||window.kafMotionReduced)return 0;
    return clamp((t-releasedAt-3)/4,0,1)*(.78+.22*Math.sin(t*1.35));
  }
  const jackpotAge = (t) => t - Math.floor(t / JACKPOT_EVERY) * JACKPOT_EVERY;
  const inJackpot = (t) => jackpotAge(t) < JACKPOT_LONG;

  // La cascade peinte, rendue raccord (le bas fondu dans le haut) pour défiler en boucle.
  let fall = null;
  function fallTexture(image) {
    if (fall) return fall;
    const s = pixels(image);
    const L = 40;
    const w = CHUTE.x2 - CHUTE.x1;
    const h = CHUTE.y2 - CHUTE.y1 - L;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * s);
    canvas.height = Math.round(h * s);
    const c = canvas.getContext("2d");
    c.drawImage(image, CHUTE.x1 * s, CHUTE.y1 * s, w * s, h * s, 0, 0, canvas.width, canvas.height);
    const tail = document.createElement("canvas");
    tail.width = canvas.width;
    tail.height = Math.round(L * s);
    const tc = tail.getContext("2d");
    tc.drawImage(image, CHUTE.x1 * s, (CHUTE.y1 + h) * s, w * s, L * s, 0, 0, tail.width, tail.height);
    tc.globalCompositeOperation = "destination-in";
    const down = tc.createLinearGradient(0, 0, 0, tail.height);
    down.addColorStop(0, "#000");
    down.addColorStop(1, "rgba(0, 0, 0, 0)");
    tc.fillStyle = down;
    tc.fillRect(0, 0, tail.width, tail.height);
    c.drawImage(tail, 0, 0);
    // Les bords fondus, pour ne pas voir où commence la cascade qui défile.
    c.globalCompositeOperation = "destination-in";
    const side = c.createLinearGradient(0, 0, canvas.width, 0);
    side.addColorStop(0, "rgba(0, 0, 0, 0)");
    side.addColorStop(0.16, "#000");
    side.addColorStop(0.84, "#000");
    side.addColorStop(1, "rgba(0, 0, 0, 0)");
    c.fillStyle = side;
    c.fillRect(0, 0, canvas.width, canvas.height);
    fall = { canvas, w, h };
    return fall;
  }

  function cascade(c, image, t) {
    const tex = fallTexture(image);
    const jackpot = inJackpot(t);
    const speed = jackpot ? 560 : 340;
    const offset = (t * speed) % tex.h;
    c.save();
    c.beginPath();
    c.rect(CHUTE.x1, CHUTE.y1 + 4, tex.w, 300 - CHUTE.y1);
    c.clip();
    for (let y = CHUTE.y1 - tex.h + offset; y < 300; y += tex.h) c.drawImage(tex.canvas, CHUTE.x1, y, tex.w, tex.h);
    // Des traits de lumière qui descendent avec la cascade.
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    for (let i = 0; i < 9; i += 1) {
      const x = CHUTE.x1 + 8 + rnd(i + 500) * (tex.w - 16);
      const y = CHUTE.y1 + ((rnd(i + 501) * 240 + t * (speed + 200)) % 240);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + 18 + rnd(i + 502) * 22);
      c.lineWidth = 2;
      c.strokeStyle = "rgba(255, 245, 190, .38)";
      c.stroke();
    }
    c.restore();
    // Le haut de la pièce K repasse devant le pied de la cascade.
    c.save();
    c.beginPath();
    c.arc(COIN.x, COIN.y, COIN.r, 0, TAU);
    c.clip();
    cover(c, image, CHUTE.x1 - 4, COIN.y - COIN.r - 2, CHUTE.x2 + 4, 300);
    c.restore();

    // Là où elle frappe la pièce K : un jaillissement d'étincelles.
    c.save();
    c.globalCompositeOperation = "lighter";
    const splash = c.createRadialGradient(897, 286, 2, 897, 286, jackpot ? 70 : 44);
    splash.addColorStop(0, `rgba(255, 236, 140, ${jackpot ? 0.55 : 0.3})`);
    splash.addColorStop(1, "rgba(255, 190, 60, 0)");
    c.fillStyle = splash;
    c.fillRect(820, 210, 160, 160);
    c.restore();
    for (let i = 0; i < 7; i += 1) {
      const life = (t * 2.2 + i / 7) % 1;
      const dir = rnd(i + 600) < 0.5 ? -1 : 1;
      sparkle(c, 897 + dir * life * (24 + i * 5), 284 - Math.sin(life * Math.PI) * (16 + i * 3), 5 * (1 - life) + 1, "#fff6c8");
    }

    // Les pièces qui s'échappent : elles tombent en tournant, rebondissent sur la pièce K et dévalent la montagne.
    const streams = [{ rate: 6, salt: 0, spread: 1 }];
    if (jackpot || jackpotAge(t) < JACKPOT_LONG + 3.5) streams.push({ rate: 22, salt: 50000, spread: 2.2, only: true });
    for (const st of streams) {
      const first = Math.floor((t - 3.6) * st.rate);
      const last = Math.floor(t * st.rate);
      for (let n = first; n <= last; n += 1) {
        const born = n / st.rate;
        if (st.only && !inJackpot(born)) continue;
        const age = t - born;
        if (age < 0) continue;
        const key = `c${st.salt + n}`;
        const pts = track(key, () => {
          const side = rnd(n + st.salt) < 0.5 ? -1 : 1;
          return simulate(882 + rnd(n + st.salt + 1) * 30, CHUTE.mouth[1] + 4, side * (15 + rnd(n + st.salt + 2) * 70 * st.spread), 40 + rnd(n + st.salt + 3) * 90, n + st.salt);
        });
        drawTracked(c, pts, age, 8 + rnd(n + st.salt + 4) * 3, 7 + rnd(n) * 6, 3.6);
      }
    }
  }

  // Des pièces qui se détachent du haut des pentes et dévalent, une toutes les 1,7 s.
  const STARTS = [[806, 430, -40], [1024, 432, 40], [300, 512, 30], [760, 452, -20], [1080, 476, 30]];
  function slides(c, t) {
    const first = Math.floor((t - 4) / 1.7);
    const last = Math.floor(t / 1.7);
    for (let n = first; n <= last; n += 1) {
      const age = t - n * 1.7;
      if (age < 0) continue;
      const [x, y, vx] = STARTS[((n % STARTS.length) + STARTS.length) % STARTS.length];
      const pts = track(`s${n}`, () => simulate(x + (rnd(n + 700) - 0.5) * 16, y - 6, vx * (0.6 + rnd(n + 701)), -40, n + 700));
      drawTracked(c, pts, age, 8, 6, 4);
    }
  }

  // ---------- La pièce K géante ----------

  const SPIN = 2.8;
  const fx = { spin: -99, chandelier: -99, scale: null };
  let plate = null;
  let face = null;
  // Ce qu'il y a derrière la pièce, deviné à partir de son pourtour (pour qu'elle puisse tourner).
  function coinPlate(image) {
    if (plate) return plate;
    const s = pixels(image);
    const R = COIN.r + 3;
    const x0 = COIN.x - R - 4;
    const y0 = COIN.y - R - 4;
    const size = Math.round((2 * R + 8) * s);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const c = canvas.getContext("2d");
    c.drawImage(image, x0 * s, y0 * s, (2 * R + 8) * s, (2 * R + 8) * s, 0, 0, size, size);
    try {
      const data = c.getImageData(0, 0, size, size);
      const d = data.data;
      const src = new Uint8ClampedArray(d);
      const cx = (COIN.x - x0) * s;
      const cy = (COIN.y - y0) * s;
      const rp = R * s;
      const at = (x, y) => (clamp(Math.round(y), 0, size - 1) * size + clamp(Math.round(x), 0, size - 1)) * 4;
      for (let j = 0; j < size; j += 1) {
        for (let i = 0; i < size; i += 1) {
          if (Math.hypot(i - cx, j - cy) >= rp) continue;
          const hx = Math.sqrt(Math.max(0, rp * rp - (j - cy) ** 2)) + 2;
          const hy = Math.sqrt(Math.max(0, rp * rp - (i - cx) ** 2)) + 2;
          const l = at(cx - hx, j);
          const r = at(cx + hx, j);
          const u = at(i, cy - hy);
          const b = at(i, cy + hy);
          const kx = (i - (cx - hx)) / (2 * hx);
          const ky = (j - (cy - hy)) / (2 * hy);
          const wx = 1 / hx;
          const wy = 1 / hy;
          const o = (j * size + i) * 4;
          for (let ch = 0; ch < 3; ch += 1) {
            const h = src[l + ch] * (1 - kx) + src[r + ch] * kx;
            const v = src[u + ch] * (1 - ky) + src[b + ch] * ky;
            d[o + ch] = (h * wx + v * wy) / (wx + wy);
          }
        }
      }
      c.putImageData(data, 0, 0);
    } catch {}
    plate = { canvas, x: x0, y: y0, size: 2 * R + 8 };
    return plate;
  }
  function coinFace(image) {
    if (face) return face;
    const s = pixels(image);
    const r = COIN.r + 2;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.round(2 * r * s);
    const c = canvas.getContext("2d");
    c.beginPath();
    c.arc(r * s, r * s, (COIN.r + 1) * s, 0, TAU);
    c.clip();
    c.drawImage(image, (COIN.x - r) * s, (COIN.y - r) * s, 2 * r * s, 2 * r * s, 0, 0, canvas.width, canvas.height);
    face = { canvas, r };
    return face;
  }

  // Le pied de la pièce, caché par l'or du piédestal : ce qui tourne s'arrête là.
  const COIN_FRONT = 424;
  function bigCoin(c, image, t) {
    const s = t - fx.spin;
    if (s >= 0 && s < SPIN) {
      const k = s / SPIN;
      const turn = (1 - (1 - k) ** 3) * 4 * TAU;
      const sx = Math.cos(turn);
      const lift = Math.sin(k * Math.PI) * 16;
      const pl = coinPlate(image);
      const fc = coinFace(image);
      c.save();
      c.beginPath();
      c.rect(pl.x, pl.y, pl.size, COIN_FRONT - pl.y);
      c.clip();
      c.drawImage(pl.canvas, pl.x, pl.y, pl.size, pl.size);
      c.save();
      c.globalCompositeOperation = "lighter";
      const glow = c.createRadialGradient(COIN.x, COIN.y - lift, 10, COIN.x, COIN.y - lift, COIN.r * 1.5);
      glow.addColorStop(0, `rgba(255, 220, 120, ${0.5 * Math.sin(k * Math.PI)})`);
      glow.addColorStop(1, "rgba(255, 170, 40, 0)");
      c.fillStyle = glow;
      c.fillRect(COIN.x - 140, COIN.y - 150, 280, 300);
      c.restore();
      c.translate(COIN.x, COIN.y - lift);
      // L'épaisseur de la pièce, vue quand elle est de profil.
      const edge = Math.sign(Math.sin(turn)) * 7 * (1 - Math.abs(sx));
      c.save();
      c.scale(Math.max(0.04, Math.abs(sx)), 1);
      c.beginPath();
      c.arc(edge / Math.max(0.04, Math.abs(sx)), 0, COIN.r, 0, TAU);
      c.fillStyle = "#9a5a08";
      c.fill();
      if (sx >= 0) c.drawImage(fc.canvas, -fc.r, -fc.r, 2 * fc.r, 2 * fc.r);
      else coinBack(c);
      c.restore();
      c.restore();
      return;
    }
    // Au repos : un reflet qui traverse la pièce toutes les 5 s, et son halo qui respire.
    c.save();
    c.globalCompositeOperation = "lighter";
    const halo = c.createRadialGradient(COIN.x, COIN.y, COIN.r * 0.8, COIN.x, COIN.y, COIN.r * 1.35);
    halo.addColorStop(0, "rgba(255, 210, 90, 0)");
    halo.addColorStop(0.4, `rgba(255, 210, 90, ${0.1 + 0.06 * Math.sin(t * 1.7)})`);
    halo.addColorStop(1, "rgba(255, 180, 60, 0)");
    c.fillStyle = halo;
    c.fillRect(COIN.x - 130, COIN.y - 130, 260, 260);
    const g = (t % 5) / 1.1;
    if (g < 1) {
      c.beginPath();
      c.arc(COIN.x, COIN.y, COIN.r - 2, 0, TAU);
      c.clip();
      const bx = COIN.x - COIN.r * 1.6 + g * COIN.r * 3.2;
      const band = c.createLinearGradient(bx - 30, 0, bx + 30, 0);
      band.addColorStop(0, "rgba(255, 255, 230, 0)");
      band.addColorStop(0.5, "rgba(255, 255, 230, .45)");
      band.addColorStop(1, "rgba(255, 255, 230, 0)");
      c.translate(COIN.x, COIN.y);
      c.rotate(0.45);
      c.translate(-COIN.x, -COIN.y);
      c.fillStyle = band;
      c.fillRect(bx - 30, COIN.y - 140, 60, 280);
    }
    c.restore();
  }
  // Le dos de la pièce : le Bon Roi en médaille.
  function coinBack(c) {
    const r = COIN.r;
    const plateGrad = c.createRadialGradient(-r * 0.3, -r * 0.35, 6, 0, 0, r);
    plateGrad.addColorStop(0, "#ffe68a");
    plateGrad.addColorStop(1, "#d4900f");
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fillStyle = plateGrad;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#6e3f08";
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r * 0.8, 0, TAU);
    c.lineWidth = 3;
    c.strokeStyle = "rgba(150, 90, 10, .7)";
    c.stroke();
    if (IMG.bonroi) {
      c.save();
      c.beginPath();
      c.arc(0, 0, r * 0.62, 0, TAU);
      c.clip();
      c.drawImage(IMG.bonroi, -r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
      c.restore();
    } else {
      c.font = `900 ${r}px ${SIGN}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#b8740c";
      c.fillText("BR", 0, 4);
    }
  }

  // ---------- Reflets dorés et étincelles ----------

  // Un masque de ce qui est doré dans l'illustration (demi-résolution) : les reflets ne passent que sur l'or.
  let goldMask = null;
  let shineCanvas = null;
  let glints = [];
  function goldenParts(image) {
    if (goldMask) return goldMask;
    const w = 836;
    const h = 471;
    goldMask = document.createElement("canvas");
    goldMask.width = w;
    goldMask.height = h;
    const c = goldMask.getContext("2d");
    c.drawImage(image, 0, 0, w, h);
    try {
      const data = c.getImageData(0, 0, w, h);
      const d = data.data;
      const found = [];
      for (let i = 0; i < w * h; i += 1) {
        const o = i * 4;
        const y = Math.floor(i / w) * 2;
        const k = y > 712 ? 0 : clamp((d[o] - d[o + 2] - 95) / 70, 0, 1) * clamp((d[o + 1] - 120) / 60, 0, 1);
        d[o] = d[o + 1] = d[o + 2] = 255;
        d[o + 3] = Math.round(k * 255);
        if (k > 0.9 && (i * 2654435761) % 997 < 5) found.push([(i % w) * 2, y]);
      }
      c.putImageData(data, 0, 0);
      const pick = seeded(4242);
      glints = Array.from({ length: Math.min(120, found.length) }, () => found[Math.floor(pick() * found.length)])
        .map(([x, y], i) => ({ x, y, period: 2.2 + pick() * 3.4, phase: pick() * 10, size: 5 + pick() * 6 + (i % 9 === 0 ? 5 : 0) }));
    } catch {
      goldMask = null;
    }
    shineCanvas = document.createElement("canvas");
    shineCanvas.width = w;
    shineCanvas.height = h;
    return goldMask;
  }

  // Une grande bande de lumière qui balaie tout l'or de la salle, toutes les 11 s.
  function goldSweep(c, image, t) {
    const mask = goldenParts(image);
    if (!mask) return;
    const k = (t % 11) / 7;
    if (k > 1) return;
    const sc = shineCanvas.getContext("2d");
    const bx = -200 + k * 1100;
    sc.globalCompositeOperation = "source-over";
    sc.clearRect(0, 0, shineCanvas.width, shineCanvas.height);
    sc.save();
    sc.translate(bx, 0);
    sc.transform(1, 0, -0.45, 1, 0, 0);
    const band = sc.createLinearGradient(-70, 0, 70, 0);
    band.addColorStop(0, "rgba(255, 250, 220, 0)");
    band.addColorStop(0.5, "rgba(255, 250, 220, 1)");
    band.addColorStop(1, "rgba(255, 250, 220, 0)");
    sc.fillStyle = band;
    sc.fillRect(-70, 0, 140, shineCanvas.height);
    sc.restore();
    sc.globalCompositeOperation = "destination-in";
    sc.drawImage(mask, 0, 0);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.32;
    c.drawImage(shineCanvas, 0, 0, 1672, 942);
    c.restore();
  }

  const GEMS = [[418, 562, "#ff5a6e"], [510, 606, "#5affc8"], [465, 633, "#ff5a6e"], [648, 660, "#ff5a6e"], [945, 612, "#7affea"],
    [1065, 485, "#ff5a6e"], [1113, 636, "#ff5a6e"], [1245, 672, "#6ab4ff"], [725, 497, "#6ab4ff"], [490, 403, "#6ab4ff"], [680, 405, "#6ab4ff"], [700, 396, "#ff5a6e"]];
  function twinkles(c, t) {
    for (const g of glints) {
      const v = Math.sin(((t + g.phase) / g.period) * TAU);
      if (v < 0.75) continue;
      const k = (v - 0.75) / 0.25;
      sparkle(c, g.x, g.y, g.size * k, "#fffbe0");
    }
    GEMS.forEach(([x, y, color], i) => {
      const v = Math.sin(t * 1.3 + i * 2.1);
      if (v < 0.6) return;
      const k = (v - 0.6) / 0.4;
      c.save();
      c.globalCompositeOperation = "lighter";
      const glow = c.createRadialGradient(x, y, 1, x, y, 18);
      glow.addColorStop(0, `${color}aa`);
      glow.addColorStop(1, `${color}00`);
      c.globalAlpha = k;
      c.fillStyle = glow;
      c.fillRect(x - 18, y - 18, 36, 36);
      c.restore();
      sparkle(c, x + 4, y - 5, 8 * k, "#ffffff");
    });
  }

  // ---------- Les flammes, le lustre, la fenêtre, les bannières, la porte ----------

  const SCONCES = [[280, 405], [543, 502], [716, 307], [1118, 295], [1491, 502], [1538, 193]];
  const CANDLES = [[1060, 115], [1089, 99], [1153, 90], [1217, 96], [1247, 114]];
  const flick = (t, i) => 0.82 + 0.1 * Math.sin(t * 9.3 + i * 1.7) + 0.08 * Math.sin(t * 14.1 + i * 2.9);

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
      c.lineWidth = 1.4;
      c.strokeStyle = "rgba(110, 40, 10, .5)";
      c.stroke();
    }
  }

  // Déplacement d'air à la hauteur du corps, dans le repère de la salle.
  function draft(crowd,x,y) {
    if (!Maps.desktop || window.kafMotionReduced) return 0;
    let force=0;
    for (const {body:b} of crowd) {
      if (!b || !b.vx) continue;
      const dx=(b.x/K-x)/126, dy=(b.y/K-y-32)/92;
      force+=b.vx*Math.max(0,1-dx*dx-dy*dy)/180;
    }
    return clamp(force,-1,1);
  }

  function flames(c, image, t, crowd) {
    c.save();
    c.globalCompositeOperation = "lighter";
    SCONCES.forEach(([x, y], i) => {
      const glow = c.createRadialGradient(x, y - 14, 4, x, y - 14, 120);
      glow.addColorStop(0, `rgba(255, 170, 70, ${0.3 * flick(t, i)})`);
      glow.addColorStop(1, "rgba(255, 120, 40, 0)");
      c.fillStyle = glow;
      c.fillRect(x - 120, y - 134, 240, 240);
    });
    c.restore();
    SCONCES.forEach(([x, y], i) => {
      const sway = 11 * draft(crowd,x,y) + 2.2 * Math.sin(t * 7.7 + i * 2) + 1 * Math.sin(t * 19 + i);
      const h = 32 * (0.92 + 0.12 * Math.sin(t * 10.3 + i * 1.3) + 0.05 * Math.sin(t * 23 + i));
      tongue(c, x, y + 2, 11, h, sway, "#ff7a1a", true);
      tongue(c, x, y + 2, 7.5, h * 0.72, sway * 0.8, "#ffc43a");
      tongue(c, x, y + 2, 3.8, h * 0.42, sway * 0.5, "#fff4c8");
      for (let k = 0; k < 3; k += 1) {
        const life = (t * 0.7 + k / 3 + i * 0.37) % 1;
        c.globalAlpha = (1 - life) * 0.9;
        c.fillStyle = k % 2 ? "#ffd27a" : "#ff9a3a";
        c.fillRect(x + Math.sin(life * 7 + k * 2 + i) * 7 + sway * life - 1.2, y - 12 - life * 50 - 1.2, 2.4, 2.4);
      }
      c.globalAlpha = 1;
      // Le bord de la coupe repasse devant le pied de la flamme.
      cover(c, image, x - 27, y, x + 27, y + 9);
    });
  }

  // Le lustre : ses bougies, sa lueur, un éclat qui fait le tour de la couronne ; secoué, tout s'emballe.
  function chandelier(c, t, crowd) {
    const gust = draft(crowd,1153,140);
    const shake = Math.max(0, 1 - (t - fx.chandelier) / 2.2);
    c.save();
    c.globalCompositeOperation = "lighter";
    const glow = c.createRadialGradient(1153, 110, 10, 1153, 110, 190);
    glow.addColorStop(0, `rgba(255, 190, 90, ${0.2 + 0.05 * Math.sin(t * 3.1) + 0.25 * shake})`);
    glow.addColorStop(1, "rgba(255, 150, 60, 0)");
    c.fillStyle = glow;
    c.fillRect(960, -80, 390, 380);
    c.restore();
    CANDLES.forEach(([x, y], i) => {
      const sway = 6 * gust + 1.2 * Math.sin(t * 8.1 + i * 1.9) + shake * 4 * Math.sin(t * 22 + i);
      const h = 13 * (0.9 + 0.15 * Math.sin(t * 11 + i * 2.3)) * (1 + shake * 0.9);
      tongue(c, x, y, 4, h, sway, "#ff9a2a");
      tongue(c, x, y, 2.4, h * 0.65, sway * 0.7, "#fff1b0");
    });
    const a = t * 0.9;
    const gx = 1155 + Math.cos(a) * 104;
    const gy = 162 + Math.sin(a) * 22;
    if (Math.sin(a) > 0) sparkle(c, gx, gy, 7 + 2 * Math.sin(t * 9), "#fffbe0");
    // Une goutte de cire, de temps en temps.
    const n = Math.floor(t / 9);
    const s = t - n * 9;
    if (s < 0.8) {
      const [x, y] = CANDLES[n % CANDLES.length];
      c.beginPath();
      c.ellipse(x + 5, y + 14 + s * s * 40, 1.8, 2.6, 0, 0, TAU);
      c.fillStyle = `rgba(255, 248, 230, ${1 - s / 0.8})`;
      c.fill();
    }
  }

  // Le jour par la fenêtre : un rai de lumière en biais et ses poussières d'or (la nuit, un filet de lune).
  function windowLight(c, t) {
    const light = window.WorldSky ? window.WorldSky.state().light : 1;
    const day = clamp(light, 0, 1);
    const alpha = 0.04 + 0.13 * day;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.beginPath();
    c.moveTo(682, 205);
    c.lineTo(748, 205);
    c.lineTo(1010, 700);
    c.lineTo(830, 700);
    c.closePath();
    const beam = c.createLinearGradient(715, 205, 900, 700);
    const tint = day > 0.3 ? "255, 236, 190" : "150, 190, 255";
    beam.addColorStop(0, `rgba(${tint}, ${alpha})`);
    beam.addColorStop(1, `rgba(${tint}, 0)`);
    c.fillStyle = beam;
    c.fill();
    c.clip();
    for (let i = 0; i < 24; i += 1) {
      const life = (t * (0.03 + rnd(i + 800) * 0.04) + rnd(i + 801)) % 1;
      const x = 700 + rnd(i + 802) * 220 + life * 130 + Math.sin(t * 0.6 + i) * 12;
      const y = 210 + life * 480;
      c.globalAlpha = (0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + i))) * (0.3 + 0.7 * day);
      c.fillStyle = `rgb(${tint})`;
      c.fillRect(x, y, 2.2, 2.2);
    }
    c.restore();
  }

  // Les bannières : la toile ondule (des plis de lumière et d'ombre qui glissent).
  const BANNERS = [
    [[441, 56], [541, 56], [541, 290], [490, 256], [441, 290]],
    [[1337, 73], [1434, 73], [1434, 296], [1386, 261], [1337, 296]],
  ];
  function banners(c, t) {
    BANNERS.forEach((pts, b) => {
      const x1 = pts[0][0];
      const x2 = pts[1][0];
      c.save();
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.clip();
      for (let k = 0; k < 4; k += 1) {
        const x = x1 + (((t * 16 + k * 31 + b * 13) % (x2 - x1 + 40)) - 20);
        const fold = c.createLinearGradient(x - 14, 0, x + 14, 0);
        fold.addColorStop(0, "rgba(60, 0, 20, 0)");
        fold.addColorStop(0.45, `rgba(60, 0, 20, ${0.16 + 0.05 * Math.sin(t + k)})`);
        fold.addColorStop(0.6, `rgba(255, 210, 180, ${0.1 + 0.04 * Math.sin(t * 1.3 + k)})`);
        fold.addColorStop(1, "rgba(255, 210, 180, 0)");
        c.fillStyle = fold;
        c.fillRect(x - 14, 50, 28, 260);
      }
      c.restore();
    });
  }

  // La porte entrouverte : la lueur des torches des Oubliettes qui passe par la fente.
  function doorGlow(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const k = flick(t, 7) * (0.9 + 0.1 * Math.sin(t * 1.7));
    const glow = c.createRadialGradient(190, 560, 10, 190, 600, 170);
    glow.addColorStop(0, `rgba(255, 190, 90, ${0.22 * k})`);
    glow.addColorStop(1, "rgba(255, 150, 60, 0)");
    c.fillStyle = glow;
    c.fillRect(40, 400, 330, 330);
    c.restore();
  }

  // ---------- Éclats, bulles ----------

  const talk = A.bubbles();
  const say = (key, x, y, text, t, opts) => talk.say(key, P(x), P(y), text, t, opts);
  const bits = [];
  const BITS = { spark: { life: 0.9, gravity: 0, drag: 3 }, coin: { life: 1.6, gravity: 1000, drag: 0.3 }, drop: { life: 0.9, gravity: 900, drag: 0.4 }, puff: { life: 0.7, gravity: -30, drag: 3 } };
  function burst(kind, x, y, count, t, { spread = 60, up = 90, area = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      bits.push({
        kind, at: t, bounced: false,
        x: x + (Math.random() - 0.5) * area, y: y + (Math.random() - 0.5) * area * 0.4,
        vx: (Math.random() - 0.5) * spread, vy: -up * (0.5 + Math.random() * 0.7),
        spin: (Math.random() - 0.5) * 14, size: 0.7 + Math.random() * 0.6,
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
      // Les pièces retombent sur l'or (ou le sol) et y rebondissent une fois.
      if (b.kind === "coin" && b.vy > 0 && b.y > topAt(b.x) - 4 && b.y < topAt(b.x) + 30) {
        b.y = topAt(b.x) - 4;
        b.vy = b.bounced ? 0 : -b.vy * 0.35;
        b.vx *= 0.5;
        b.bounced = true;
      }
      const fade = Math.min(1, (kind.life - age) * 2.5);
      if (b.kind === "coin") goldCoin(c, b.x, b.y, 7 * b.size, Math.cos(age * b.spin), age * b.spin * 0.2, fade);
      else if (b.kind === "drop") {
        c.globalAlpha = fade;
        c.beginPath();
        c.arc(b.x, b.y, 2.4 * b.size, 0, TAU);
        c.fillStyle = "#c8f6ff";
        c.fill();
        c.globalAlpha = 1;
      } else if (b.kind === "puff") {
        c.globalAlpha = fade * 0.5;
        c.beginPath();
        c.arc(b.x, b.y, (6 + age * 26) * b.size, 0, TAU);
        c.fillStyle = "#f0dcb4";
        c.fill();
        c.globalAlpha = 1;
      } else {
        c.save();
        c.globalAlpha = fade;
        sparkle(c, b.x, b.y, 6 * b.size, "#fff6c8");
        c.restore();
      }
    }
  }

  // Les pièces jetées au torrent : elles volent par-dessus le bord, puis plouf.
  const tosses = [];
  function drawTosses(c, t) {
    for (let i = tosses.length - 1; i >= 0; i -= 1) {
      const toss = tosses[i];
      const k = (t - toss.at) / 0.85;
      if (k < 0) continue;
      if (k >= 1) {
        if (!toss.done) {
          toss.done = true;
          splashes.push({ x: toss.x1, at: t });
          burst("drop", toss.x1, SURFACE, 10, t, { spread: 120, up: 260, area: 10 });
          sfx("plop", toss.x1, SURFACE, 0.9);
          sfx("splash", toss.x1, SURFACE, 0.35);
        }
        tosses.splice(i, 1);
        continue;
      }
      const x = toss.x0 + (toss.x1 - toss.x0) * k;
      const y = toss.y0 + (SURFACE - toss.y0) * k * k - Math.sin(k * Math.PI) * 120;
      goldCoin(c, x, y, 8, Math.cos(k * 30), k * 6);
    }
  }

  // Ceux qui essaient la couronne du coussin : elle saute sur leur tête, puis retourne à sa place.
  const crowned = new Map();
  function crowns(ctx, t, crowd, image) {
    const s = pixels(image);
    for (const person of crowd) {
      const at = crowned.get(person.id);
      if (at === undefined) continue;
      const age = t - at;
      if (age > 5.2 || age < 0) {
        if (age > 5.2) crowned.delete(person.id);
        continue;
      }
      const head = person.body.y - Art.topOf(person);
      const hx = person.body.x;
      const hy = head + 2;
      const from = [P((CROWN.x1 + CROWN.x2) / 2), P((CROWN.y1 + CROWN.y2) / 2)];
      const go = ease(age / 0.45);
      const back = ease((age - 4.7) / 0.5);
      const k = go * (1 - back);
      const x = from[0] + (hx - from[0]) * k;
      const y = from[1] + (hy - from[1]) * k - Math.sin(Math.min(1, age / 0.45) * Math.PI) * 30 * (1 - back);
      const w = P(CROWN.x2 - CROWN.x1) * (1 - 0.08 * k);
      const h = P(CROWN.y2 - CROWN.y1) * (1 - 0.08 * k);
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 3) * k);
      ctx.rotate(0.12 * k * Math.sin(t * 2.2));
      ctx.drawImage(image, CROWN.x1 * s, CROWN.y1 * s, (CROWN.x2 - CROWN.x1) * s, (CROWN.y2 - CROWN.y1) * s, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  // ---------- Ce qu'on peut faire avec le décor ----------

  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const luck = (person, t, salt = 0) => seeded(hash(person.id) + Math.round(person.body.x * 10) * 31 + Math.floor(t / 20) * 977 + salt)();
  const pick = (list, person, t, salt) => list[Math.floor(luck(person, t, salt) * list.length)];

  const LINES = {
    dig: ["Une pièce de 1 KP. Collée au sol.", "Un ticket de caisse du supermarché.", "Une dent en or. Ne pose pas de questions.",
      "Une fève de galette.", "Rien. Le Bon Roi a déjà tout compté.", "Un bouton de la cape du Bon Roi.", "Une pièce en chocolat. Fondue."],
    wish: ["Plouf. Vœu emporté par le courant.", "Le torrent l'a avalée.", "Elle file vers la mer.", "Vœu enregistré. Ou pas.", "Le poisson d'or l'a vue passer."],
    vase: ["Kaaaf… kaf… kaf…", "Allôôô… lô… lô…", "KEUR KEUR… keur… keur…", "Y a quelqu'uuun… un… un…"],
    stack: ["Tu as fait tomber la pile.", "Le Bon Roi va recompter.", "Oups. 37 KP par terre."],
    bag: ["Un sac de Kafpoints. Noué par le Bon Roi.", "Compté. Recompté. Recompté encore.", "Défense d'ouvrir. Signé : le Bon Roi.", "Ça sent la monnaie."],
    ingot: ["Un lingot. Ça pèse un âne mort.", "Lingot de Kafpoints, fondu maison.", "Défense de lécher les lingots."],
    vaseStep: ["Rien que des Kafpoints. Pas de riz.", "Le riz est en bas, dans le cachot.", "Une pièce a sauté dehors."],
    amphora: ["Une amphore pleine. Le Bon Roi n'aime pas le vide.", "Ça tinte au fond.", "Elle est plus vieille que le Kafmonde."],
    chalice: ["Santé, Majesté.", "Coupe vide. La soif du pouvoir.", "Tchin tout seul."],
    spin: ["KAF !", "Elle tourne, elle tourne…", "Pile : le Bon Roi. Face : K."],
    throne: ["Le trône de rechange.", "Siège tiède. Le Bon Roi sort d'ici.", "Ne dis rien au Bon Roi.", "Ça compte double, assis là ?"],
    crown: ["Elle te va… presque.", "Trop grande pour toi.", "Le Bon Roi a la tête plus grosse.", "Majesté d'un jour."],
    top: ["Personne n'est jamais monté là.", "Vue sur tout le trésor.", "Le Bon Roi n'aime pas qu'on lui marche sur la tête."],
  };

  // ↓ debout quelque part : la surface où l'on se tient, x de l'image (de x1 à x2), et ce qui se passe.
  const USES = [
    { on: balconyBags, x1: 40, x2: 185, use: (p, t, x) => {
      sfx("thunk", x, 180, 0.5);
      burst("coin", x, 170, 4, t, { spread: 140, up: 260 });
      say(`bag-${p.id}`, x, 100, pick(LINES.bag, p, t), t);
    } },
    { on: [ingots], x1: 600, x2: 680, use: (p, t, x) => {
      sfx("clong", x, 350, 0.4);
      burst("spark", x, 330, 5, t, { spread: 80, up: 40, area: 40 });
      say(`ingot-${p.id}`, x, 250, pick(LINES.ingot, p, t), t);
    } },
    { on: [pedestal], x1: 813, x2: 1017, use: (p, t) => {
      if (t - fx.spin < SPIN) return;
      fx.spin = t;
      window.KafRecits?.cue("coffre", "piece", p);
      royalAudit("piece", p, t);
      sfx("whoosh", COIN.x, COIN.y, 0.6);
      sfx("coin", COIN.x, COIN.y, 0.7);
      burst("spark", COIN.x, COIN.y, 10, t, { spread: 260, up: 120, area: 120 });
      say("spin", COIN.x, COIN.y - COIN.r - 34, pick(LINES.spin, p, t), t, { big: true, dur: 2.4 });
    } },
    { on: [floor], x1: 236, x2: 560, use: (p, t, x) => {
      sfx("clink", x, FLOOR, 0.4);
      burst("coin", x + 18 * p.body.d, FLOOR - 20, 3, t, { spread: 90, up: 300 });
      say(`dig-${p.id}`, x, FLOOR - 150, pick(LINES.dig, p, t), t, { dur: 2.8 });
    } },
    { on: [floor], x1: 600, x2: 1112, use: (p, t, x) => {
      const arch = ARCHES.slice(1, 5).reduce((best, a) => (Math.abs((a[0] + a[1]) / 2 - x) < Math.abs((best[0] + best[1]) / 2 - x) ? a : best));
      const x1 = clamp(x + 60 * p.body.d, arch[0] + 30, arch[1] - 30);
      tosses.push({ at: t, x0: x, y0: FLOOR - 60, x1 });
      sfx("coin", x, FLOOR - 40, 0.5);
      say(`wish-${p.id}`, x, FLOOR - 150, pick(LINES.wish, p, t), t, { dur: 2.6 });
    } },
    { on: [floor], x1: 1150, x2: 1240, use: (p, t) => {
      sfx("echo", 1196, 640, 0.9);
      say(`vase-${p.id}`, 1196, 560, pick(LINES.vase, p, t), t, { dur: 2.8 });
    } },
    { on: [floor], x1: 1246, x2: 1312, use: (p, t) => {
      sfx("clink", 1280, 640, 0.6);
      sfx("coin", 1280, 640, 0.3);
      burst("coin", 1280, 620, 6, t, { spread: 220, up: 220, area: 20 });
      say(`stack-${p.id}`, 1280, 520, pick(LINES.stack, p, t), t);
    } },
    { on: [floor], x1: 1318, x2: 1498, use: (p, t, x) => {
      sfx("thunk", x, 660, 0.4);
      burst("puff", x, 640, 4, t, { spread: 60, up: 30, area: 30 });
      burst("coin", x, 610, 3, t, { spread: 120, up: 260 });
      say(`sack-${p.id}`, x, 540, pick(LINES.bag, p, t), t);
    } },
    { on: [floor], x1: 1500, x2: 1662, use: (p, t) => weigh(p, t) },
    { on: [stepTwo], x1: 1206, x2: 1298, use: (p, t) => {
      sfx("clong", 1250, 340, 0.35);
      burst("coin", 1250, 330, 2, t, { spread: 160, up: 320 });
      say(`vstep-${p.id}`, 1250, 250, pick(LINES.vaseStep, p, t), t);
    } },
    { on: [ledge], x1: 1338, x2: 1426, use: (p, t) => {
      sfx("clink", 1382, 490, 0.5);
      burst("coin", 1382, 480, 2, t, { spread: 120, up: 280 });
      say(`amph-${p.id}`, 1382, 400, pick(LINES.amphora, p, t), t, { dur: 2.6 });
    } },
    { on: [dais], x1: 1426, x2: 1484, use: (p, t) => {
      sfx("clink", 1457, 300, 0.7);
      say(`chal-${p.id}`, 1457, 230, pick(LINES.chalice, p, t), t);
    } },
  ];

  // Comptabilité royale. La pièce et la balance se répondent entre deux joueurs.
  // Aucun gain ni score, seulement les gestes déjà visibles dans la pièce.
  let signedAt = -Infinity, inspection = null, lastStamp = null;
  function royalAudit(station, person, t) {
    if (!Maps.desktop || !person.player || t - signedAt < 12) return;
    if (lastStamp && lastStamp.station !== station && lastStamp.id !== person.id && t - lastStamp.t < 6) {
      signedAt = t;
      inspection = { reverse: station === "piece", arrived: false };
      lastStamp = null;
      sfx("clink", COIN.x, COIN.y, .35);
    } else lastStamp = { station, id: person.id, t };
  }

  function royalTransfer(c, t) {
    if (!inspection) return;
    const age = t - signedAt;
    if (age < 0 || age > 2.4) { inspection = null; return; }
    for (let i = 0; i < 7; i++) {
      const u = (age - i * .105) / 1.15;
      if (u < 0 || u >= 1) continue;
      const k = inspection.reverse ? 1 - u : u;
      const arc = 4 * k * (1 - k);
      const x = COIN.x + (SCALE.x - COIN.x) * k;
      const y = COIN.y + (SCALE.y - COIN.y) * k - arc * (215 + i * 7);
      goldCoin(c, x, y, 10 + arc * 4, .18 + .82 * Math.abs(Math.cos(u * 13 + i)), u * 5);
    }
    if (age >= 1.78 && !inspection.arrived) {
      inspection.arrived = true;
      const end = inspection.reverse ? COIN : SCALE;
      fx.chandelier = t;
      burst("spark", end.x, end.y, 13, t, { spread: 150, up: 110, area: 48 });
      sfx("clong", end.x, end.y, .38);
      say("fisc", 1245, 194, inspection.reverse ? "Remboursement refusé. Motif : le Roi." :
        "7 pièces reçues. Frais de dossier : 7 pièces.", t, { big: true, dur: 3, color: "#ffd98a" });
    }
  }

  // La balance : ce que tu vaux, toujours le même prix pour le même joueur.
  function weigh(person, t) {
    royalAudit("balance", person, t);
    const worth = 3 + (hash(`kp-${person.id}`) % 97);
    fx.scale = { at: t, pan: person.body.x / K < SCALE.x ? 0 : 1 };
    sfx("clink", SCALE.x, SCALE.y, 0.6);
    sfx("coin", SCALE.x, SCALE.y, 0.4);
    const pan = PANS[fx.scale.pan];
    burst("coin", pan.x, pan.y - 120, 3, t, { spread: 30, up: -40, area: 30 });
    say("scale", SCALE.x, SCALE.y - 70, `TU VAUX ${worth} KP`, t, { big: true, dur: 2.6 });
    const comment = worth > 85 ? "Presque un roi." : worth < 15 ? "Ça pèse pas lourd." : worth === 42 ? "Le compte est bon." : "";
    if (comment) say(`scale-${person.id}`, SCALE.x, SCALE.y - 26, comment, t + 0.6, { dur: 2.2 });
  }

  // L'objet devant lequel on se tient (debout, à l'arrêt), ou null.
  function useAt(person) {
    const body = person.body;
    if (!body.ground || body.sit || body.climb || Math.abs(body.vx) > 60) return null;
    const x = body.x / K;
    return USES.find((u) => (u.on === body.ground || u.on.includes(body.ground)) && x >= u.x1 && x <= u.x2) || null;
  }
  const SEATS = [cushion, throne, ...pans];
  const spot = (me) => useAt(me) || (SEATS.includes(me.body.ground) && !me.body.sit);

  // Atterrir quelque part, rebondir, s'asseoir, marcher dans l'or.
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    const y = person.body.y / K;
    if (gold.includes(ground)) {
      const hard = (person.body.landSpeed || 0) > 700;
      sfx("clink", x, y, hard ? 0.5 : 0.3);
      burst("coin", x, y - 4, hard ? 6 : 3, t, { spread: 200, up: hard ? 300 : 200 });
      if (hard && luck(person, t, 5) < 0.3) say(`slip-${person.id}`, x, y - 140, "Ça glisse, les Kafpoints.", t, { dur: 1.8 });
    } else if (ground === cushion && Maps.desktop) {
      say(`crown-land-${person.id}`, x, y - 132, "La couronne n'est pas à emporter.", t, { dur: 2.2, color: "#ffd98a" });
    } else if (ground === stack || stacksTop.includes(ground)) {
      sfx("clink", x, y, 0.5);
      burst("coin", x, y - 4, 3, t, { spread: 160, up: 160 });
    } else if (ground === throneTop) {
      say(`top-${person.id}`, x, y - 140, pick(LINES.top, person, t), t);
    } else if (ground === dais || ground === stepTwo) {
      if (Math.abs(x - 1200) < 200) {
        fx.chandelier = t;
        sfx("clink", 1153, 160, 0.35);
      }
    } else if (ground === ingots) sfx("clong", x, y, 0.3);
  }
  function bounced(person, t) {
    const x = person.body.x / K;
    const y = person.body.y / K;
    sfx("bounce", x, y, 0.5);
    burst("puff", x, y, 4, t, { spread: 90, up: 40, area: 30 });
    burst("coin", x, y - 10, 2, t, { spread: 160, up: 240 });
  }
  const panPairs = new Map();
  function satOn(person, ground, t, crowd) {
    const x = person.body.x / K;
    if (ground === cushion) {
      crowned.set(person.id, t);
      sfx("chime", CROWN.x1, CROWN.y1, 0.6);
      say(`crown-${person.id}`, x, 250, pick(LINES.crown, person, t), t + 0.5, { dur: 2.6 });
    } else if (ground === throne) {
      fx.chandelier = t;
      sfx("jackpot", 1532, 330, 0.5);
      for (let i = 0; i < 6; i += 1) burst("coin", 1470 + i * 24, 200, 1, t, { spread: 40, up: -60 });
      burst("spark", 1532, 300, 8, t, { spread: 160, up: 80, area: 80 });
      say(`throne-${person.id}`, 1532, 210, pick(LINES.throne, person, t), t, { dur: 2.6 });
    } else if (pans.includes(ground)) {
      weigh(person, t);
      if (Maps.desktop) {
        const side = pans.indexOf(ground);
        const other = crowd.find((p) => p.id !== person.id && p.body.sit && pans.indexOf(p.body.ground) === 1 - side
          && Math.abs(p.body.x - person.body.x) < P(220));
        if (other) {
          const pair = [person.id, other.id].sort().join(":");
          if (t - (panPairs.get(pair) ?? -99) > 10) {
            for (const [id, at] of panPairs) if (t - at > 10) panPairs.delete(id);
            panPairs.set(pair, t);
            const lines = ["Deux poids, deux mesures.", "Le Bon Roi refuse la tare humaine.", "La balance demande une troisième assiette."];
            say("balance-duo", SCALE.x, SCALE.y - 100, lines[hash(`${pair}:${Math.floor(t / 10)}`) % lines.length], t, { big: true, dur: 2.6, color: "#ffd98a" });
          }
        }
      }
    }
  }

  const seen = new WeakMap();
  const steps = new WeakMap();
  function watch(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const now = { down: Boolean(body.k & KEY.down), landed: body.landed, bounced: body.bounced, sit: body.sit };
      const was = seen.get(person);
      seen.set(person, now);
      if (!was) continue;
      if (now.down && !was.down) useAt(person)?.use(person, t, body.x / K);
      if (now.bounced !== was.bounced) bounced(person, t);
      else if (now.landed !== was.landed && body.ground) landedOn(person, body.ground, t);
      if (now.sit && !was.sit) satOn(person, body.ground, t, crowd);
      // Marcher dans l'or : une pièce roule de temps en temps sous les pieds.
      if (gold.includes(body.ground) && Math.abs(body.vx) > 100 && t - (steps.get(person) || 0) > 0.42) {
        steps.set(person, t);
        const x = body.x / K;
        sfx("clink", x, body.y / K, 0.12);
        bits.push({ kind: "coin", at: t, bounced: false, x, y: body.y / K - 6, vx: -Math.sign(body.vx) * 60 + slopeAt(x) * 120, vy: -120, spin: 9, size: 0.8 });
        // Une petite étincelle accompagne certains pas, sans transformer le tapis d'or en feu d'artifice.
        if (window.WorldMaps.desktop && Math.floor(t * 2) % 3 === 0) burst("spark", x, body.y / K - 3, 1, t, { spread: 28, up: 35, area: 8 });
      }
    }
  }

  // Les sons qui suivent l'heure commune : le jackpot de la goulotte, le poisson d'or.
  let lastJackpot = null;
  let lastFish = null;
  function timedSounds(t) {
    const n = Math.floor(t / JACKPOT_EVERY);
    if (lastJackpot !== null && n !== lastJackpot && inJackpot(t)) {
      sfx("jackpot", 897, 120, 1);
      sfx("coin", 897, 120, 0.8);
      talk.say("jackpot", P(897), P(Maps.desktop ? 160 : 40), "JACKPOT DU BON ROI !", t, { big: true, dur: 3.5 });
    }
    lastJackpot = n;
    const f = fishAt(t);
    const phase = f.s < 0.2 ? 1 : f.s > FISH_AIR && f.s < FISH_AIR + 0.2 ? 2 : 0;
    const key = `${f.n}-${phase}`;
    if (phase && lastFish !== null && key !== lastFish) {
      const x = phase === 1 ? f.x0 : f.x1;
      splashes.push({ x, at: t });
      sfx("plop", x, SURFACE, 0.7);
    }
    if (phase) lastFish = key;
    else if (lastFish === null) lastFish = "";
  }

  // ---------- Ce qui bouge ----------

  // La pièce K est au milieu de l'anneau d'un ancien monnayeur. Les anneaux passent derrière la
  // cascade et la gravure. La frise émaillée suit la face verticale de la passerelle.
  const mintBands = [
    { rx: 166, ry: 83, angle: -0.5, pace: 0.26 },
    { rx: 153, ry: 74, angle: 0.52, pace: -0.19 },
  ];
  function royalMint(c, t) {
    const reduced = window.kafMotionReduced ?? window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const time = reduced ? 0 : t;
    const winter = window.WorldFete?.season?.() === "noel";
    const night = 1 - (window.WorldSky?.state?.().light ?? 1);
    const accent = winter ? "#6ee9b1" : "#75ecff";
    const pale = winter ? "#eaffdf" : "#e0f9ff";
    const bronze = winter ? "#ffe09c" : "#f9c781";
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    c.save();
    c.beginPath();
    c.rect(710, 155, 401, 276);
    c.moveTo(COIN.x + 94, COIN.y);
    c.arc(COIN.x, COIN.y, 94, 0, TAU);
    c.clip("evenodd");
    const orbitY = COIN.y - 46;
    for (const [i, band] of mintBands.entries()) {
      const { rx, ry, angle, pace } = band;
      c.beginPath();
      c.ellipse(COIN.x + 3, orbitY + 4, rx, ry, angle, 0, TAU);
      c.lineWidth = 12;
      c.strokeStyle = "#682d55";
      c.stroke();
      c.beginPath();
      c.ellipse(COIN.x, orbitY, rx, ry, angle, 0, TAU);
      c.lineWidth = 8;
      c.strokeStyle = bronze;
      c.stroke();
      c.lineWidth = 3.5;
      c.strokeStyle = "#3e375e";
      c.stroke();
      for (let j = 0; j < 20; j += 1) {
        const phase = j * TAU / 20 + time * pace + i * 0.2;
        const x = Math.cos(phase) * rx;
        const y = Math.sin(phase) * ry;
        const dx = x * Math.cos(angle) - y * Math.sin(angle);
        const dy = x * Math.sin(angle) + y * Math.cos(angle);
        const lit = j % 4 === 0;
        c.beginPath();
        c.arc(COIN.x + dx, orbitY + dy, lit ? 5 : 1.8, 0, TAU);
        c.fillStyle = lit ? pale : accent;
        c.fill();
      }
    }
    c.restore();

    mintSeal(c, 605, 221, 52, -0.12, accent, bronze, winter);
    mintSeal(c, 1256, 223, 53, 0.12, accent, bronze, winter);
    c.beginPath();
    c.moveTo(0, 743);
    c.quadraticCurveTo(404, 751, 838, 746);
    c.quadraticCurveTo(1293, 742, 1672, 745);
    c.lineTo(1672, 774);
    c.quadraticCurveTo(1320, 770, 838, 775);
    c.quadraticCurveTo(404, 778, 0, 772);
    c.closePath();
    const enamel = c.createLinearGradient(0, 742, 0, 777);
    enamel.addColorStop(0, "#271737");
    enamel.addColorStop(0.39, winter ? "#2a655d" : "#3e5177");
    enamel.addColorStop(1, "#291a3c");
    c.fillStyle = enamel;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = bronze;
    c.stroke();
    for (let i = 0; i < 53; i += 1) {
      const x = i * 32;
      const y = 759 + 2.5 * Math.sin(i * 0.14);
      const major = i % 4 === 0;
      const r = major ? 9 : 4;
      c.beginPath();
      c.moveTo(x - r - 2, y);
      c.lineTo(x, y - r);
      c.lineTo(x + r + 2, y);
      c.lineTo(x, y + r);
      c.closePath();
      c.fillStyle = major ? (winter && i % 8 ? "#f1697b" : accent) : "#77566f";
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = major ? bronze : "#b48283";
      c.stroke();
      if (major) {
        const glow = (0.25 + 0.18 * night) * (1 + Math.cos(i * 0.48 - time * 1.25));
        c.globalAlpha = glow;
        sparkle(c, x, y, 13, pale);
        c.globalAlpha = 1;
      }
    }
    c.restore();
  }

  function mintSeal(c, x, y, r, angle, accent, bronze, winter) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, -r - 9);
    c.bezierCurveTo(11, -r + 3, r - 8, -r + 8, r - 5, -r + 20);
    c.lineTo(r - 8, 13);
    c.quadraticCurveTo(r - 12, 41, 0, r);
    c.quadraticCurveTo(-r + 12, 41, -r + 8, 13);
    c.lineTo(-r + 5, -r + 20);
    c.bezierCurveTo(-r + 8, -r + 8, -11, -r + 3, 0, -r - 9);
    c.closePath();
    const plate = c.createLinearGradient(-r, -r, r, r);
    plate.addColorStop(0, winter ? "#55a590" : "#5592b2");
    plate.addColorStop(0.52, winter ? "#275c54" : "#354772");
    plate.addColorStop(1, "#271a43");
    c.shadowColor = "rgba(57, 15, 51, .6)";
    c.shadowOffsetY = 5;
    c.shadowOffsetX = 3;
    c.shadowBlur = 3;
    c.fillStyle = plate;
    c.fill();
    c.shadowColor = "transparent";
    c.lineWidth = 7;
    c.strokeStyle = "#652a55";
    c.stroke();
    c.lineWidth = 3.5;
    c.strokeStyle = bronze;
    c.stroke();
    for (const [bx, by] of [[-32, -26], [32, -26], [0, 37]]) {
      c.beginPath();
      c.arc(bx, by, 3.5, 0, TAU);
      c.fillStyle = bronze;
      c.fill();
    }
    c.strokeStyle = accent;
    if (winter) {
      for (let i = 0; i < 6; i += 1) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -23);
        c.moveTo(-6, -20);
        c.lineTo(0, -14);
        c.lineTo(6, -20);
        c.lineWidth = 2.8;
        c.stroke();
        c.rotate(TAU / 6);
      }
    } else {
      c.beginPath();
      c.moveTo(-25, -13);
      c.lineTo(-13, -4);
      c.lineTo(0, -25);
      c.lineTo(13, -4);
      c.lineTo(25, -13);
      c.lineTo(19, 13);
      c.lineTo(-19, 13);
      c.closePath();
      c.fillStyle = bronze;
      c.fill();
      c.beginPath();
      c.moveTo(0, -12);
      c.lineTo(7, -2);
      c.lineTo(0, 6);
      c.lineTo(-7, -2);
      c.closePath();
      c.fillStyle = accent;
      c.fill();
      c.beginPath();
      c.moveTo(-14, 21);
      c.lineTo(14, 21);
      c.lineWidth = 2.5;
      c.stroke();
    }
    c.restore();
  }

  // Le portique masque la balance peinte. Les deux plateaux suspendus
  // suivent la charge des vraies surfaces sans modifier la simulation.
  let inclination=0,panTime=0;
  function balance(c,t,crowd){
    let load=0,occupied=false;
    for(const p of crowd){
      if(!p.body||p.vanish)continue;
      const i=pans.indexOf(p.body.ground);
      if(i!==-1){occupied=true;load+=i===0?-1:1}
    }
    const dt=Math.max(0,Math.min(.1,t-panTime));panTime=t;
    // À vide, le poids de la file d'écus tire sur le bras gauche.
    const goal=occupied?clamp(load,-1,1):-.52*chuteLoad(t);
    inclination=window.kafMotionReduced?goal:inclination+(goal-inclination)*(1-Math.exp(-dt*9));
    const dy=inclination*12;
    c.save();
    c.translate(1577,590);c.lineJoin="round";c.lineCap="round";
    function stroke(shape,w,col){
      c.strokeStyle=col;c.lineWidth=w;c.stroke(shape);
    }
    function fill(shape,col,w=2,outline="#4c1c24"){
      c.fillStyle=col;c.fill(shape);stroke(shape,w,outline);
    }
    const disk=(x,y,r,col)=>{
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();c.strokeStyle="#521c25";c.lineWidth=2;c.stroke();
    };
    const night=window.WorldFete?.season()==="noel";
    const bronze=c.createLinearGradient(-90,0,90,8);
    bronze.addColorStop(0,"#a84422");bronze.addColorStop(.24,"#ffca4b");
    bronze.addColorStop(.46,"#fff19c");bronze.addColorStop(.77,"#f59026");bronze.addColorStop(1,"#a84515");
    const velvet=c.createRadialGradient(0,20,3,0,24,106);
    velvet.addColorStop(0,night?"#23a28c":"#a23c50");
    velvet.addColorStop(.8,night?"#114340":"#591930");
    velvet.addColorStop(1,"#311227");
    c.save();c.translate(2,5);fill(frameShape,"#381423",7);c.restore();
    fill(frameShape,velvet,8);
    stroke(frameShape,4,bronze);
    c.save();c.translate(0,2);c.scale(.93,.92);stroke(frameShape,1,"#ffdd807a");c.restore();
    for (const x of [-74,74]) for (const y of [-7,82]) {
      disk(x,y,4,"#e6912a");c.fillStyle="#fff6ad";c.fillRect(x-2,y-2,3,2);
    }
    stroke(stand,17,"#421a24");stroke(stand,12,bronze);
    fill(basePlate,bronze);
    c.save();c.rotate(Math.atan2(dy,53));
    stroke(beam,13,"#511523");stroke(beam,9,bronze);stroke(beam,2,"#fff59d");
    c.restore();
    for(const d of [-1,1]){
      const x=d*53,y=d*dy;
      c.save();c.translate(x,y);
      stroke(strings,4,"#401a28");stroke(strings,1.8,"#ffcf65");
      const gold=c.createLinearGradient(-24,71,22,82);
      ["#a13a14","#ffbc35","#fff99c","#ffac20","#a44117"].forEach((col,i)=>gold.addColorStop(i/4,col));
      fill(cup,gold);stroke(rim,5,"#5b2224");stroke(rim,2.4,"#ffe579");
      c.beginPath();c.ellipse(0,69,24,3,0,0,Math.PI*2);c.fillStyle="#75271d";c.fill();
      c.strokeStyle="#ffe778";c.lineWidth=1.6;c.stroke();
      disk(0,3,6,"#ffb738");c.restore();
    }
    disk(0,-1,12,"#ffbb3c");disk(0,-1,6,night?"#86f8cf":"#da3b50");
    c.restore();
  }
  const frameShape=Maps.desktop&&new Path2D("M-85 91V0Q-85-27-54-27H-23Q0-54 23-27H54Q85-27 85 0V91Q43 101 0 94Q-43 101-85 91Z");
  const stand=Maps.desktop&&new Path2D("M0-23V94");
  const basePlate=Maps.desktop&&new Path2D("M-35 104Q-34 97-20 94L-10 87H10L20 94Q34 97 35 104Z");
  const beam=Maps.desktop&&new Path2D("M-53 3Q-34-4-26-4L0-1L26-4Q34-4 53 3");
  const strings=Maps.desktop&&new Path2D("M-25 70L0 5 25 70M0 5V70");
  const cup=Maps.desktop&&new Path2D("M-26 70H26Q22 86 0 86Q-22 86-26 70Z");
  const rim=Maps.desktop&&new Path2D("M-26 70H26");

  function animate(ctx, t, crowd) {
    watch(t, crowd);
    timedSounds(t);
    const image = salle();
    if (!image) return;
    onImage(ctx, (c) => {
      torrent(c, image, t);
      doorGlow(c, t);
      windowLight(c, t);
      banners(c, t);
      flames(c, image, t, crowd);
      chandelier(c, t, crowd);
      if (Maps.desktop) royalMint(c, t);
      cascade(c, image, t);
      bigCoin(c, image, t);
      goldSweep(c, image, t);
      twinkles(c, t);
      slides(c, t);
      if(Maps.desktop)balance(c,t,crowd);
    });
  }

  // Devant les personnages : les couronnes essayées, les éclats, les pièces jetées, les bulles et la flèche ↓.
  let frontT = 0;
  function animateFront(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - frontT));
    frontT = t;
    const image = salle();
    if (image) crowns(ctx, t, crowd, image);
    onImage(ctx, (c) => {
      drawBits(c, t, dt);
      drawTosses(c, t);
      if (Maps.desktop) royalTransfer(c, t);
    });
    talk.draw(ctx, t);
    A.hints(ctx, t, crowd, climbs, spot);
  }

  Maps.define({
    id: "coffre",
    name: "Le Koffre",
    indoor: true,
    art: { salle: "/assets/monde/coffre/salle.webp?v=2" },
    spawn: SPAWN,
    surfaces,
    climbs,
    exits: [
      // ↓ devant la porte ronde entrouverte : on ressort devant le coffre-fort des Oubliettes.
      { to: "oubliettes", door: { x: P(DOOR.x), w: P(130), y: P(FLOOR) }, spawn: { x: 1187, y: 568, d: -1 } },
    ],
    // Le carnet utilise les mêmes surfaces que les flèches et les actions.
    stationAt(person) {
      const station = useAt(person);
      return station ? "coffre-" + station.x1 : null;
    },
    scenePan: ground => pans.includes(ground),
    sceneRelease(t) { releasedAt=t; },
    sceneSlope: x => P(pileY(x/K)),
    sceneWater: (x,t) => P(waveY(x/K,t)),
    sceneArches(c) {
      c.save();
      c.scale(K,K);
      c.beginPath();
      for (const arch of ARCHES) archPath(c, arch);
      c.restore();
      c.clip();
    },
    royalCycle(t) {
      const age = jackpotAge(t);
      return { open: inJackpot(t), load: chuteLoad(t), tension: Math.max(0,1-age/JACKPOT_LONG,1-(JACKPOT_EVERY-age)/3) };
    },
    displayLift(person){
      const i=pans.indexOf(person.body.ground);
      return i<0?0:P((i?1:-1)*inclination*12);
    },
    leave() { inspection = lastStamp = null;inclination=0;panTime=0;releasedAt=-Infinity; },
    paintSky,
    animateSky,
    animate,
    animateFront,
  });
})();
