/* Le Supermarché — derrière la porte de la laverie, sur les Toits : on y arrive par le bord gauche (↓ devant la
   porte de la laverie pour entrer, le bord gauche de l'écran pour ressortir).
   Le décor est une illustration (assets/monde/supermarche/salle.webp) ; tout ce qui bouge est posé par-dessus.
   Faux relief : on marche dans l'allée du premier plan, devant des rayons qui filent vers le fond.
   Ce qui sert (↓ debout devant, la flèche jaune le dit) :
   - le frigo des boissons, le congélateur, l'épicerie, les fruits et légumes, le rayon frais : un rayon s'ouvre
     (inventaire.js), on y prend ce qu'on veut dans le sac, et le décor réagit (lumière froide, buée, un produit
     qui saute). Le sac se vide en mangeant ou en buvant (bouton du sac, en haut) : les jauges de faim et de soif
     se remplissent selon le produit ;
   - la palette (↓ pour s'y asseoir) : la boulangerie, baguettes et tarte aux courges ;
   - les caisses : bip, rayon rouge, ticket ; les chariots : ils tremblent. S'asseoir (↓) sur les couvercles du
     congélateur, les comptoirs, les chariots et le bord du bac de fruits.
   Tout se voit chez tout le monde (les touches partent avec les gestes) ; seul le sac est à soi.
   Chemins : sol → palette → tarte → panier de baguettes → étagères → bocal de bonbons ; palette → couvercles du
   congélateur → rayon de gauche (planches) → auvent du frigo → pot de plantes, cartons ; sol → cartons → comptoir
   → bac de fruits → étagères de primeurs → frigo du fond ; cartons → chariots, rayon de droite, panier suspendu.
   Une annonce passe au haut-parleur toutes les 50 s. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const { W } = Maps;
  const { TAU, clamp } = A;
  const Inv = () => window.WorldInventory;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), ...extra };
  });
  const salle = () => Maps.supermarche?.img?.salle || null;
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);

  // ---------- Géométrie ----------

  const FLOOR = 790;
  const floor = { x1: -40, x2: W + 40, y1: P(FLOOR), y2: P(FLOOR), solid: true };

  const lidLeft = path([[12, 578], [120, 566], [222, 600]], { seat: true });
  const lidRight = path([[232, 545], [330, 533], [408, 560]], { seat: true });
  const pallet = span(447, 655, 598, { seat: true });
  const crate = span(1066, 1238, 548, { seat: true });
  const counterOne = span(1215, 1500, 500, { seat: true });
  const counterTwo = span(1345, 1672, 550, { seat: true });
  const cartRail = span(1480, 1672, 592, { seat: true });
  const fridgeTop = span(1240, 1316, 262, { seat: true });
  const SEATS = [...lidLeft, ...lidRight, pallet, crate, counterOne, counterTwo, cartRail, fridgeTop];

  const surfaces = [
    floor,
    // Le côté gauche : caisse en bois, couvercles du congélateur, rayon de chips (planches), auvent du frigo, plantes et cartons.
    span(0, 24, 640),
    ...lidLeft, ...lidRight,
    span(338, 440, 490), span(338, 440, 436), span(338, 440, 382), span(338, 440, 335), span(340, 432, 266),
    ...path([[0, 104], [318, 238]]),
    span(102, 176, 90), span(0, 96, 40), span(300, 352, 160),
    // Le milieu : la palette (boulangerie), la tarte, le panier de baguettes, les planches de l'étagère, le bocal à bonbons.
    pallet, span(659, 700, 553), span(472, 596, 551), span(459, 555, 502),
    span(556, 668, 472), span(500, 668, 412), span(498, 668, 345), span(528, 584, 274),
    // Le côté droit : cartons, caisses, bac de fruits et ses étagères, frigo du fond, chariots, rayon et panier suspendu.
    span(1002, 1060, 572), crate, span(1068, 1238, 430), span(1068, 1238, 365), span(1068, 1238, 300), fridgeTop,
    counterOne, counterTwo,
    span(1311, 1391, 588), span(1291, 1336, 645), span(1338, 1428, 662),
    cartRail,
    span(1352, 1482, 408), span(1358, 1436, 290), span(1532, 1672, 415), span(1536, 1672, 292),
  ];

  // ---------- Ce qu'on peut faire devant le décor ----------
  // ↓ debout dans l'allée, devant : x (de l'illustration) de la zone et ce qui s'ouvre.
  const SPOTS = [
    { id: "frigo", x1: -40, x2: 215, shelf: "frigo", at: [120, 470], lines: ["Ça pétille.", "Froid. Très froid.", "Le frigo ronronne."] },
    { id: "congelo", x1: 215, x2: 410, shelf: "congelo", at: [320, 540], lines: ["Brrr.", "Ça fume, là-dedans.", "Le couvercle est givré."] },
    { id: "epicerie", x1: 410, x2: 700, shelf: "epicerie", at: [580, 420], lines: ["Un peu de tout.", "Tout est salé, ici.", "Regarde les étiquettes. Ou pas."] },
    { id: "frais", x1: 740, x2: 940, shelf: "frais", at: [840, 420], lines: ["Le frais, au fond.", "Ça sent la cave à fromage.", "Il fait frais."] },
    { id: "primeurs", x1: 960, x2: 1245, shelf: "primeurs", at: [1150, 430], lines: ["Bien mûr.", "Les fruits te regardent.", "Mange des légumes. Noté."] },
    { id: "caisse", x1: 1245, x2: 1500, lines: ["Bip.", "Tout est gratuit. Bip quand même.", "Article inconnu."] },
    { id: "chariots", x1: 1500, x2: 1720, lines: ["Un chariot, ça se secoue.", "Il en manque un.", "Clong."] },
  ];
  const spotAt = (body) => (body.ground === floor ? SPOTS.find((s) => body.x >= P(s.x1) && body.x < P(s.x2)) || null : null);

  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const pick = (list, person, t) => list[(hash(person.id) + Math.floor(t / 2)) % list.length];
  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  const fx = { frigo: -9, congelo: -9, epicerie: -9, frais: -9, primeurs: -9, caisse: -9, chariots: -9, lid: -9, pallet: -9 };
  const puffs = [];
  const hops = [];

  // Buée froide, étincelles, ticket : de petites particules (coordonnées de l'illustration).
  function burst(kind, x, y, n, t, { spread = 30, up = 40 } = {}) {
    for (let i = 0; i < n; i += 1) {
      puffs.push({
        kind, at: t, life: 1.6 + Math.random() * 1.2,
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 30, vy: kind === "mist" ? up * (0.2 + Math.random() * 0.5) : -up * (0.6 + Math.random()),
        r: kind === "mist" ? 14 + Math.random() * 16 : 3 + Math.random() * 3,
      });
    }
  }

  // Un produit du rayon saute de l'étagère (c'est le dessin du sac) et retombe.
  function hop(id, x, y, t) {
    hops.push({ id, at: t, x, y, dx: (Math.random() - 0.5) * 80 });
  }

  function useSpot(person, spot, t) {
    fx[spot.id] = t;
    const x = person.body.x / K;
    const where = spot.at;
    switch (spot.id) {
      case "frigo":
        sfx("thunk", x, FLOOR, 0.5);
        sfx("psst", x, FLOOR, 0.5);
        burst("mist", 60, 560, 4, t, { spread: 40, up: 70 });
        burst("mist", 170, 560, 4, t, { spread: 40, up: 70 });
        burst("mist", 265, 560, 3, t, { spread: 30, up: 70 });
        break;
      case "congelo":
        sfx("thunk", x, FLOOR, 0.4);
        sfx("psst", x, FLOOR, 0.6);
        burst("mist", 120, 575, 5, t, { spread: 160, up: 50 });
        burst("mist", 320, 545, 4, t, { spread: 140, up: 50 });
        break;
      case "frais":
        sfx("psst", x, FLOOR, 0.4);
        burst("mist", 840, 470, 6, t, { spread: 140, up: 40 });
        break;
      case "caisse":
        sfx("blip", x, FLOOR, 0.7);
        sfx("chime", x, FLOOR, 0.3);
        break;
      case "chariots":
        sfx("clng", x, FLOOR, 0.6);
        break;
      default:
        sfx("pop", x, FLOOR, 0.6);
    }
    say(`${spot.id}-${person.id}`, person.body.x / K, person.body.y / K - 118, pick(spot.lines, person, t), t, { dur: 2 });
    const items = Inv()?.shelves[spot.shelf]?.items;
    if (items) hop(items[Math.floor(t * 3 + hash(person.id)) % items.length], where[0], where[1], t);
    if (person.isMe && spot.shelf) Inv()?.openShelf(spot.shelf, (id) => hop(id, where[0], where[1], performance.now() / 1000));
  }

  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    if (lidLeft.includes(ground) || lidRight.includes(ground)) {
      fx.lid = t;
      burst("mist", x, ground.y1 / K, 4, t, { spread: 60, up: 40 });
      sfx("psst", x, ground.y1 / K, 0.4);
      say(`lid-${person.id}`, x, ground.y1 / K - 90, pick(["Le couvercle est froid.", "Brrr. Mais confortable.", "Les pizzas dorment dessous."], person, t), t, { dur: 2 });
    } else if (ground === pallet) {
      fx.pallet = t;
      sfx("thunk", x, 600, 0.4);
      say(`pallet-${person.id}`, x, 500, "Assis sur la palette. Pain frais, à ta gauche.", t, { dur: 2.4 });
      if (person.isMe) Inv()?.openShelf("boulangerie", (id) => hop(id, 520, 480, performance.now() / 1000));
    } else if (ground === counterOne || ground === counterTwo) {
      fx.caisse = t;
      sfx("blip", x, 500, 0.7);
      say(`till-${person.id}`, x, ground.y1 / K - 96, pick(["Bip. Article non identifié.", "Tu n'es pas dans la liste des courses.", "Bip. Passage en caisse."], person, t), t, { dur: 2.2 });
    } else if (ground === cartRail) {
      fx.chariots = t;
      sfx("clng", x, 592, 0.6);
      say(`cart-${person.id}`, x, 500, pick(["Vroum.", "Chariot en marche.", "Pousse-moi."], person, t), t, { dur: 2 });
    } else if (ground === crate) {
      sfx("pop", x, 548, 0.5);
      hop("pomme", 1150, 500, t);
      say(`crate-${person.id}`, x, 450, pick(["Une pomme roule.", "Je m'assois dans les fruits.", "Attention aux bananes."], person, t), t, { dur: 2 });
    } else if (ground === fridgeTop) {
      say(`fridge-${person.id}`, x, 170, pick(["Vue sur tout le magasin.", "Ils ne lèvent jamais les yeux.", "Noté : personne ne regarde en haut."], person, t), t, { dur: 2.4 });
    }
  }

  const watch = A.watcher();
  const ANNOUNCES = [
    "Ding dong. Les sodas sont en promotion, allée trois.",
    "Un client est prié de ne pas dormir dans le chariot.",
    "Ding dong. Les caisses ne rendent pas la monnaie des rêves.",
    "Le fromage du fond est en promotion. Pas touche.",
    "Ding dong. Kafkalino est demandé à la caisse deux.",
    "Il est interdit de manger les produits du rayon. Mais on ferme les yeux.",
  ];
  let lastAnnounce = -1;

  // ---------- Dessin ----------

  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    watch(crowd, {
      down: (person) => {
        const spot = spotAt(person.body);
        if (spot) useSpot(person, spot, t);
      },
      sit: (person, ground) => sitOn(person, ground, t),
    });

    // L'annonce du haut-parleur : toutes les 50 s, pour tout le monde (l'heure est commune).
    const slot = Math.floor(t / 50);
    if (slot !== lastAnnounce) {
      lastAnnounce = slot;
      if (lastAnnounce >= 0 && t > 0) window.WorldSound?.play("chime", { vol: 0.35 });
    }
    if (t % 50 < 5.5) say("announce", 836, 52, ANNOUNCES[slot % ANNOUNCES.length], t - (t % 50), { big: true, dur: 5.5, color: "#ffe27a" });

    onImage(ctx, (c) => {
      lights(c, t);
      frigoLight(c, t);
      checkout(c, t);
      carts(c, t);
      drawBits(c, t, dt);
    });
  }

  // Les néons qui grésillent et les étiquettes PROMO qui pulsent (la lumière s'ajoute, rien n'est repeint).
  const LAMPS = [[270, 130, 120], [475, 175, 110], [1170, 120, 120], [1470, 232, 120], [1610, 175, 130]];
  const TUBES = [[360, 22], [586, 36], [828, 30], [1080, 30], [1290, 30], [1462, 30]];
  const STARS = [[645, 325], [1070, 420], [1250, 170], [1587, 335], [700, 242], [1040, 492]];
  function lights(c, t) {
    c.save();
    c.globalCompositeOperation = "lighter";
    LAMPS.forEach(([x, y, r], i) => {
      const flick = 0.85 + 0.12 * Math.sin(t * 2.4 + i * 1.7) + (Math.sin(t * 17 + i * 9) > 0.96 ? -0.4 : 0);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255, 220, 140, ${0.34 * flick})`);
      g.addColorStop(1, "rgba(255, 200, 100, 0)");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    });
    TUBES.forEach(([x, y], i) => {
      const off = Math.sin(t * 9 + i * 4.1) > 0.985;
      const g = c.createRadialGradient(x, y, 0, x, y, 80);
      g.addColorStop(0, `rgba(235, 245, 255, ${off ? 0.02 : 0.2})`);
      g.addColorStop(1, "rgba(235, 245, 255, 0)");
      c.fillStyle = g;
      c.fillRect(x - 80, y - 80, 160, 160);
    });
    STARS.forEach(([x, y], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.3);
      const g = c.createRadialGradient(x, y, 0, x, y, 46 + pulse * 10);
      g.addColorStop(0, `rgba(255, 220, 60, ${0.12 + 0.25 * pulse})`);
      g.addColorStop(1, "rgba(255, 220, 60, 0)");
      c.fillStyle = g;
      c.fillRect(x - 60, y - 60, 120, 120);
    });
    c.restore();
  }

  // Le frigo ou le congélateur qu'on vient d'ouvrir : la lumière froide coule sur le carrelage.
  function frigoLight(c, t) {
    for (const [id, x, y, rx] of [["frigo", 120, 805, 210], ["congelo", 320, 790, 150], ["frais", 840, 520, 120]]) {
      const age = t - fx[id];
      if (age < 0 || age > 3) continue;
      const k = Math.min(1, age * 5) * Math.min(1, (3 - age) / 1.2);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(x, y);
      c.scale(1, id === "frais" ? 0.4 : 0.22);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(150, 215, 255, ${0.55 * k})`);
      g.addColorStop(1, "rgba(150, 215, 255, 0)");
      c.fillStyle = g;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    }
    // Les trois portes du frigo s'éclairent un instant.
    const age = t - fx.frigo;
    if (age >= 0 && age < 2.4) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.fillStyle = `rgba(190, 235, 255, ${0.22 * Math.min(1, age * 6) * Math.min(1, (2.4 - age) / 0.8)})`;
      c.fillRect(0, 178, 300, 390);
      c.restore();
    }
  }

  // La caisse : un rayon rouge balaye le scanner, un ticket sort.
  function checkout(c, t) {
    const age = t - fx.caisse;
    if (age < 0 || age > 2.4) return;
    const k = Math.min(1, age * 8) * Math.min(1, (2.4 - age) / 0.6);
    const sweep = 0.5 + 0.5 * Math.sin(age * 22);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = `rgba(255, 50, 50, ${0.9 * k})`;
    c.fillRect(1330, 462 + sweep * 28, 44, 3);
    c.restore();
    const out = Math.min(1, age * 2) * 44;
    c.save();
    c.fillStyle = "#fffaf0";
    c.strokeStyle = "#3a2a2a";
    c.lineWidth = 1.6;
    c.fillRect(1458, 520, 15, out);
    c.strokeRect(1458, 520, 15, out);
    c.fillStyle = "#6b5b5b";
    for (let y = 528; y < 520 + out - 3; y += 7) c.fillRect(1461, y, 9, 2);
    c.restore();
  }

  // Les chariots tremblent et claquent les uns contre les autres.
  function carts(c, t) {
    const age = t - fx.chariots;
    const image = salle();
    if (!image || age < 0 || age > 1.2) return;
    const shake = Math.sin(age * 70) * 4 * (1 - age / 1.2);
    const s = (image.naturalWidth || image.width) / 1672;
    c.drawImage(image, 1476 * s, 568 * s, 196 * s, 290 * s, 1476 + shake, 568 - Math.abs(shake) * 0.4, 196, 290);
  }

  // Les produits qui sautent, la buée.
  function drawBits(c, t, dt) {
    for (let i = hops.length - 1; i >= 0; i -= 1) {
      const h = hops[i];
      const age = t - h.at;
      if (age > 1.1) { hops.splice(i, 1); continue; }
      const image = Inv()?.icon?.(h.id, 96);
      if (!image || age < 0) continue;
      const x = h.x + h.dx * age;
      const y = h.y - Math.sin(Math.min(1, age / 1.1) * Math.PI) * 120 + age * 90;
      c.save();
      c.globalAlpha = Math.min(1, (1.1 - age) * 3);
      c.translate(x, y);
      c.rotate(Math.sin(age * 9) * 0.35);
      c.drawImage(image, -36, -36, 72, 72);
      c.restore();
    }
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = t - p.at;
      if (age > p.life) { puffs.splice(i, 1); continue; }
      if (age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt * (p.kind === "mist" ? 1 : 0.4);
      const k = 1 - age / p.life;
      if (p.kind === "mist") {
        const r = p.r * (1 + age * 0.9);
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(235, 248, 255, ${0.5 * k})`);
        g.addColorStop(1, "rgba(235, 248, 255, 0)");
        c.fillStyle = g;
        c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      } else {
        c.fillStyle = `rgba(255, 245, 180, ${k})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r * k, 0, TAU);
        c.fill();
      }
    }
    // Un souffle de froid permanent au-dessus du congélateur.
    if (Math.sin(t * 1.3) > 0.7 && puffs.length < 40) burst("mist", 120 + Math.random() * 280, 560, 1, t, { spread: 20, up: 20 });
  }

  // Devant les personnages : les bulles et les flèches au-dessus de ma tête.
  function animateFront(ctx, t, crowd) {
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => Boolean(spotAt(me.body)) || SEATS.includes(me.body.ground));
  }

  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#d9b8a8";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, Maps.H);
    // « SORTIE » peint sur le carrelage, tout à gauche : le bord gauche de l'écran ramène sur les Toits.
    onImage(ctx, (c) => {
      c.save();
      c.translate(120, 880);
      c.transform(1, 0, -0.35, 1, 0, 0);
      Ink.signText(c, "← SORTIE", 0, 0, { size: 34, color: "#fff2c4", seed: 21, line: 3 });
      c.restore();
    });
  }

  Maps.define({
    id: "supermarche",
    name: "Le Supermarché",
    indoor: true,
    art: { salle: "/assets/monde/supermarche/salle.webp?v=1" },
    spawn: { x: P(150), y: P(FLOOR), d: 1 },
    surfaces,
    climbs: [],
    exits: [
      // Le bord gauche : on ressort devant la porte de la laverie, sur les Toits.
      { side: "left", to: "toits", spawn: { x: 567, y: 631, d: 1 } },
    ],
    paintSky,
    animate,
    animateFront,
  });
})();
