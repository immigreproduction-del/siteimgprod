/* La Kafboîte illustrée : une cave voûtée devenue boîte de nuit, sous le bâtiment de droite de
   Kafville (↓ devant sa porte). Le décor est une illustration (assets/monde/kafboite/salle.webp) ; tout ce
   qui bouge est posé par-dessus : faisceaux qui balaient la salle, boule à facettes, dalles de la piste,
   membranes des enceintes, bougies et lanternes, néons, DJ Kafka, barman et fêtards. Les enseignes, le
   bandeau et le médaillon sont écrits ici (l'illustration les laisse vides) : les logos restent nets.
   C'est la boîte de Kafkalino : DJ Kafka aux platines, le panneau découpé de Kafkalino et sa bande, les
   blasons du Bon Roi et du Kafky sur les bannières, « ♥ !love ♥ » sous l'enseigne, les ampoules Love.
   L'ancienne boîte dessinée (maps/boite.js) est au bout à droite, le temps de choisir laquelle on garde.
   Chemins : sol → tabourets (↓ pour s'asseoir) → comptoir → enceintes ; sol → cabine du DJ → enceintes ;
   sol → tonneaux et guéridon. L'escalier se monte à pied, en deux volées (← vers le mur, puis → jusqu'à
   la porte) ; en haut, ↓ devant la porte pour sortir. On arrive de Kafville par là.
   Lumières (v2) : chaque image, les dalles allumées et les faisceaux décident de tout le reste. Leur lueur
   déborde sur le parquet, monte sur la cabine et les enceintes, se reflète devant la piste, sur les
   membranes, le médaillon et la boule ; les persos (map.lightPerson), le DJ et le panneau de Kafkalino
   en prennent la couleur par en dessous, sous la pénombre de la cave ; ceux qui dansent projettent leur
   ombre agrandie sur la cabine, les enceintes la leur sur les pierres, et chaque projecteur une ombre
   allongée au sol, à l'opposé. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Art = window.WorldArt;
  const { W, H, SIGN, IMG } = Maps;
  const TAU = Math.PI * 2;

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y) });

  const PINK = [255, 79, 176];
  const CYAN = [70, 215, 255];
  const GOLD = [255, 196, 70];
  const VIOLET = [150, 95, 255];
  const BLUE = [80, 125, 255];
  const PALETTE = [PINK, CYAN, VIOLET, GOLD];
  const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (value) => value * value * (3 - 2 * value);

  // ---------- Géométrie ----------

  const FLOOR = P(790);
  const SCREEN = { x: P(675), y: P(246), w: P(388), h: P(178), fit: "cover" };
  // Les lueurs et les ombres passent à côté de la vidéo (sinon elles la teinteraient).
  function outsideScreen(ctx) {
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(SCREEN.x - 4, SCREEN.y - 4, SCREEN.w + 8, SCREEN.h + 8);
    ctx.clip("evenodd");
  }
  const STOOLS = [1315, 1451, 1589];
  // L'escalier vers la porte de la rue, en deux volées qui suivent les marches dessinées : du pied
  // de la rampe jusqu'au mur à gauche, puis demi-tour jusqu'à la porte. Au palier, la seconde volée
  // part 2 px plus haut (pour savoir laquelle on suit). Bouts arrondis au dixième, comme les positions
  // envoyées aux autres : arrêté au bout d'une volée, on y reste aussi sur leur écran.
  const tenth = (v) => Math.round(P(v) * 10) / 10;
  const LANDING = { x: tenth(40), y: tenth(566) };
  const DOOR = { x: tenth(175), y: tenth(364) };
  const FLIGHTS = [
    { x1: LANDING.x, y1: LANDING.y + 1, x2: tenth(300), y2: FLOOR, stairs: true },
    { x1: LANDING.x, y1: LANDING.y - 1, x2: DOOR.x, y2: DOOR.y, stairs: true },
  ];

  const surfaces = [
    { x1: -40, x2: W + 40, y1: FLOOR, y2: FLOOR, solid: true },
    ...FLIGHTS,
    // Cabine du DJ (debout sur les platines).
    span(700, 1023, 600),
    // Enceintes : le caisson du bas (et le petit à côté), puis celui du haut.
    span(533, 696, 539), span(539, 641, 464),
    span(1025, 1180, 539), span(1079, 1179, 464),
    // Comptoir du bar et tabourets.
    span(1195, 1720, 606),
    ...STOOLS.map((x) => ({ ...span(x - 30, x + 30, 646), seat: true })),
    // Tonneaux et guéridon, côté escalier.
    span(2, 66, 636), span(278, 360, 618), span(370, 435, 654), span(464, 531, 615),
  ];

  // ---------- Tempo ----------

  // 120 BPM, la cadence de la danse des personnages (art.js) : les lumières tapent quand ils retombent.
  const beatAt = (now) => now / 500;
  const kickOf = (beat) => Math.exp(-(beat - Math.floor(beat)) * 5);

  // ---------- Sprites (dessinés une fois, recopiés à chaque image) ----------

  function sprite(w, h, paint, scale = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const c = canvas.getContext("2d");
    c.scale(scale, scale);
    paint(c, w, h);
    return canvas;
  }

  // Cône de lumière, pointe en haut au milieu : plusieurs couches pour des bords doux.
  function beamSprite(color) {
    return sprite(160, 400, (c, w, h) => {
      for (let i = 0; i < 6; i += 1) {
        const spread = (w / 2) * (1 - i * 0.15);
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, rgba(color, 0.24));
        g.addColorStop(0.35, rgba(color, 0.15));
        g.addColorStop(0.75, rgba(color, 0.07));
        g.addColorStop(1, rgba(color, 0));
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(w / 2 - 3, 0);
        c.lineTo(w / 2 + 3, 0);
        c.lineTo(w / 2 + spread, h);
        c.lineTo(w / 2 - spread, h);
        c.closePath();
        c.fill();
      }
    });
  }

  function glowSprite(color, core = 0.6) {
    return sprite(128, 128, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, rgba(color, core));
      g.addColorStop(0.35, rgba(color, core * 0.35));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
  }

  // Tache nette renvoyée par la boule à facettes.
  function spotSprite(color) {
    return sprite(32, 32, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, rgba(color, 0.95));
      g.addColorStop(0.5, rgba(color, 0.7));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
  }

  // Halo qui monte d'une dalle allumée.
  function hazeSprite(color) {
    return sprite(16, 64, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, rgba(color, 0.55));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
  }

  // Lavis qui monte d'une dalle sur le fond : fort au pied du mur, s'éteint en montant, bords doux.
  function washSprite(color) {
    return sprite(64, 128, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h, 0, w / 2, h, h);
      g.addColorStop(0, rgba(color, 0.9));
      g.addColorStop(0.3, rgba(color, 0.45));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
  }

  // Reflet d'une dalle sur le parquet ciré : coule vers le bas en s'effaçant, plus fin sur les côtés.
  function reflectSprite(color) {
    return sprite(32, 64, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, rgba(color, 0.7));
      g.addColorStop(0.4, rgba(color, 0.25));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "destination-in";
      const sides = c.createLinearGradient(0, 0, w, 0);
      sides.addColorStop(0, "rgba(0, 0, 0, 0)");
      sides.addColorStop(0.25, "rgba(0, 0, 0, 1)");
      sides.addColorStop(0.75, "rgba(0, 0, 0, 1)");
      sides.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = sides;
      c.fillRect(0, 0, w, h);
    });
  }

  // Ombre douce d'un caisson (rectangle aux bords flous).
  function softBoxSprite() {
    return sprite(96, 128, (c, w, h) => {
      // Le rectangle est dessiné hors du calque : seule son ombre floue y tombe (partout, même sans filter).
      c.shadowColor = "rgb(6, 2, 16)";
      c.shadowBlur = 10;
      c.shadowOffsetX = 1000;
      c.fillStyle = "#000";
      c.fillRect(12 - 1000, 12, w - 24, h - 24);
    });
  }

  // Éclat en étoile sur la boule à facettes.
  function starSprite() {
    return sprite(32, 32, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, "rgba(255, 255, 255, 1)");
      g.addColorStop(0.25, "rgba(255, 240, 255, .5)");
      g.addColorStop(1, "rgba(255, 240, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(w / 2, w / 2, w / 2, 2.2, 0, 0, TAU);
      c.ellipse(w / 2, w / 2, 2.2, w / 2, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(w / 2, w / 2, 4, 0, TAU);
      c.fill();
    }, 2);
  }

  // Reflet qui traverse la boule (elle a l'air de tourner).
  function bandSprite() {
    return sprite(64, 8, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgba(255, 255, 255, 0)");
      g.addColorStop(0.5, "rgba(255, 255, 255, .55)");
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
  }

  // Trame de LED du bandeau défilant.
  function ledSprite(w, h) {
    return sprite(w, h, (c) => {
      c.fillStyle = "rgba(4, 2, 8, .55)";
      for (let x = 0; x < w; x += 2) c.fillRect(x + 1.3, 0, 0.7, h);
      for (let y = 0; y < h; y += 2) c.fillRect(0, y + 1.3, w, 0.7);
    }, 3);
  }

  let fx = null;
  function sprites() {
    if (fx) return fx;
    const by = (make) => new Map([PINK, CYAN, VIOLET, GOLD, BLUE].map((color) => [color, make(color)]));
    fx = {
      beam: by(beamSprite),
      glow: by((color) => glowSprite(color)),
      pool: by((color) => glowSprite(color, 0.7)),
      haze: by(hazeSprite),
      spot: by(spotSprite),
      puff: glowSprite([236, 226, 255], 0.8),
      warm: glowSprite([255, 160, 60], 0.75),
      flame: glowSprite([255, 236, 170], 1),
      fog: glowSprite([200, 160, 255], 0.5),
      wash: by(washSprite),
      reflect: by(reflectSprite),
      box: softBoxSprite(),
      blob: glowSprite([6, 2, 16], 1),
      star: starSprite(),
      band: bandSprite(),
      led: ledSprite(TICKER.w, TICKER.h),
    };
    return fx;
  }

  // ---------- Décor fixe : l'illustration, les enseignes, le médaillon ----------

  const salle = () => Maps.boite?.img?.salle || null;

  function paintSky(ctx) {
    const image = salle();
    if (!image) {
      ctx.fillStyle = "#140a1e";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, H);
    medallion(ctx);
    crests(ctx);
    signs(ctx);
    // Le trou où passe la vidéo (screen.js la glisse sous la toile).
    ctx.clearRect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);
  }

  // Néon : halo large, halo serré, puis le tube presque blanc. Le flou se compte en pixels de l'écran.
  function neonText(ctx, text, x, y, { size, width, color, core, spacing = 0, weight = 700 }) {
    ctx.save();
    const zoom = ctx.getTransform().a;
    let fit = size;
    ctx.font = `${weight} ${fit}px ${SIGN}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
    while (fit > 6 && ctx.measureText(text).width > width) {
      fit -= 1;
      ctx.font = `${weight} ${fit}px ${SIGN}`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = rgba(color, 0.95);
    ctx.shadowColor = rgba(color, 1);
    ctx.shadowBlur = fit * 0.7 * zoom;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = fit * 0.25 * zoom;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = fit * 0.1 * zoom;
    ctx.fillStyle = core;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  const PINK_SIGN = { x1: 272, y1: 410, x2: 508, y2: 512 };
  const CYAN_SIGN = { x1: 1322, y1: 345, x2: 1578, y2: 415 };
  const centerOf = (box) => [P((box.x1 + box.x2) / 2), P((box.y1 + box.y2) / 2)];

  function signs(ctx) {
    const [px, py] = centerOf(PINK_SIGN);
    const pw = P(PINK_SIGN.x2 - PINK_SIGN.x1);
    neonText(ctx, "KAFBOÎTE", px, py - 8, { size: 44, width: pw - 22, color: PINK, core: "#ffe6f4" });
    neonText(ctx, "♥ !love ♥", px, py + 23, { size: 17, width: pw - 60, color: PINK, core: "#fff3fa", spacing: 1.5 });
    const [cx, cy] = centerOf(CYAN_SIGN);
    neonText(ctx, "KAFBAR", cx, cy + 1, { size: 38, width: P(CYAN_SIGN.x2 - CYAN_SIGN.x1) - 30, color: CYAN, core: "#e9fbff", spacing: 3 });
    // Panneau de sortie au-dessus de la porte de la rue.
    neonText(ctx, "SORTIE", P(187.5), P(110), { size: 15, width: P(64), color: [190, 255, 200], core: "#ffffff", spacing: 1.2 });
    // Le passage vers l'ancienne boîte, au bout à droite (le temps de choisir).
    neonText(ctx, "ANCIENNE KAFBOÎTE ›", P(1545), P(886), { size: 15, width: P(240), color: GOLD, core: "#fff6dc", spacing: 1.5 });
  }

  // Les blasons du château du Bon Roi : le roi couronné et le Kafky, à la place des fleurs de lys.
  const CRESTS = [["bonroi", 375, 203, 35], ["kafky", 619, 372, 27], ["kafky", 1111, 372, 27]];
  function crests(ctx) {
    for (const [key, x, y, r] of CRESTS) {
      const image = IMG[key];
      if (!image) continue;
      const [cx, cy, cr] = [P(x), P(y), P(r)];
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, TAU);
      const cloth = ctx.createRadialGradient(cx, cy - cr * 0.3, 1, cx, cy, cr);
      cloth.addColorStop(0, "#8a1d3c");
      cloth.addColorStop(1, "#5c0f28");
      ctx.fillStyle = cloth;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = "#e3a84e";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, cr - 2.4, 0, TAU);
      ctx.clip();
      ctx.drawImage(image, cx - cr * 0.95, cy - cr * 0.95, cr * 1.9, cr * 1.9);
      ctx.restore();
    }
  }

  // Le médaillon doré de la cabine : le logo Immigré Production, avec un reflet.
  const MEDAL = { x: P(859), y: P(663), r: P(42) };
  function medallion(ctx) {
    const { x, y, r } = MEDAL;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    if (!Maps.imageCover(ctx, IMG.ip, x - r, y - r, r * 2, r * 2)) {
      ctx.fillStyle = "#c9a35a";
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const shine = ctx.createLinearGradient(x - r, y - r, x + r * 0.4, y + r);
    shine.addColorStop(0, "rgba(255, 250, 225, .4)");
    shine.addColorStop(0.45, "rgba(255, 250, 225, 0)");
    shine.addColorStop(1, "rgba(60, 30, 0, .18)");
    ctx.fillStyle = shine;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  // ---------- Ce qui bouge ----------

  let lastNow = 0;
  const partySeen = new WeakMap();
  const speakerImpact = { at: -99, x: 0, y: 0 };
  let toastAt = -99;
  let barSeatsBefore = 0;

  // Face A · le vinyle prend les platines en attendant le premier plan vidéo.
  // Une image à 24 Hz, immobile en mouvement réduit. Aucun minuteur hors de la salle.
  let recordFrame;
  const calmShow = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function recordShow(ctx, t, crowd) {
    if (!Maps.desktop || window.WorldScreen?.hasPicture?.()) return;
    const winter = !!window.WorldNoel?.on();
    const calm = window.kafMotionReduced ?? calmShow?.matches;
    const frame = calm ? 0 : Math.floor(t * 24);
    if (!recordFrame) {
      const canvas = document.createElement("canvas");
      canvas.width = 388; canvas.height = 178;
      recordFrame = { canvas };
    }
    const show = recordFrame;
    if (frame !== show.frame || winter !== show.winter) {
      show.frame = frame;
      show.winter = winter;
      const dancing = !calm && crowd.some(p => p.body?.dance);
      spinRecord(show.canvas.getContext("2d"), frame / 24, winter, dancing);
    }
    ctx.drawImage(show.canvas, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);
  }

  function spinRecord(c, t, winter, dancing) {
    const ink = "#150937", ice = winter ? "#7dfff2" : "#62ebff";
    const pink = winter ? "#ff5864" : "#ff53bc", gold = "#ffd45c";
    const beat = t * TAU * 2, pulse = .5 + .5 * Math.cos(beat);
    function disc(x, y, r, color) {
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = color; c.fill();
    }
    function arc(r, a, b, color, width) {
      c.beginPath(); c.arc(0, 0, r, a, b);
      c.lineWidth = width; c.strokeStyle = color; c.stroke();
    }
    function slab(x, y, w, h, r, color) {
      c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
    }
    c.save(); c.translate(194, 89); c.lineCap = "round";
    const sky = c.createRadialGradient(0, 0, 35, 0, 0, 205);
    sky.addColorStop(0, winter ? "#109eae" : "#e335ad");
    sky.addColorStop(.6, winter ? "#155479" : "#5c21ab");
    sky.addColorStop(1, "#130e3c");
    c.fillStyle = sky; c.fillRect(-194, -89, 388, 178);
    c.save(); c.rotate(.09 * Math.sin(t * .7));
    c.fillStyle = "#ffffff12";
    for (let i = 0; i < 22; i++) {
      c.rotate(TAU / 22); c.beginPath(); c.moveTo(0, 0);
      c.lineTo(220, -20); c.lineTo(220, 4); c.fill();
    }
    c.restore();
    // Les barres gagnent de l'amplitude lorsqu'un danseur rejoint la piste.
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      for (let n = 0; n < 12; n++) {
        const height = 1 + Math.round((dancing ? 8 : 5) * (.5 + .5 * Math.sin(n * .86 - beat * .5)));
        for (let k = 0; k < height; k++) {
          c.fillStyle = k < 2 ? ice : k < 4 ? gold : pink;
          c.fillRect(83 + 9 * n, 80 - k * 7, 6, 5);
        }
      }
      c.translate(131, -11 + Math.sin(t * 3 + side) * (dancing ? 7 : 3));
      c.rotate(-.16 + .1 * Math.sin(t * 2));
      if (winter) {
        c.strokeStyle = "#fffce7"; c.lineWidth = 3.5;
        for (let i = 0; i < 6; i++) {
          c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -26);
          c.moveTo(-7, -19); c.lineTo(0, -12); c.lineTo(7, -19); c.stroke();
        }
        disc(0, 0, 5, gold);
      } else {
        const color = side < 0 ? ice : gold;
        slab(-11, -22, 30, 8, 2, color);
        for (const x of [-11, 13]) {
          slab(x, -19, 6, 37, 2, color);
          c.beginPath(); c.ellipse(x - 4, 17, 10, 7, -.35, 0, TAU); c.fill();
        }
      }
      c.restore();
    }
    for (let i = 0; i < 22; i++) {
      const x = (i % 2 ? 1 : -1) * (82 + i * 31 % 107);
      const y = (i * 43 + t * (winter ? 20 : 6)) % 180 - 90;
      const r = 1.4 + Math.sin(t * 3 + i);
      disc(x, y, r, "#fffceb");
      if (i % 3 === 0) {
        c.fillRect(x - .7, y - 3*r, 1.4, 6*r); c.fillRect(x - 3*r, y - .7, 6*r, 1.4);
      }
    }

    c.translate(0, (winter ? 9 : 3) + pulse * (dancing ? 6 : 2));
    c.rotate((dancing ? .17 : .07) * Math.sin(beat / 2));
    disc(0, 0, 66, ice); disc(0, 0, 63, ink);
    for (let r = 40; r < 61; r += 5) arc(r, 0, TAU, "#503981", 1.5);
    c.save(); c.rotate(.88 * t);
    for (let i = 0; i < 2; i++) {
      c.rotate(Math.PI);
      arc(56, .5, 1.04, "#a89bff", 3);
      arc(52, .47, 1.1, "#888bfe", 1.5);
      arc(60, 1.21, 1.3, "#ffb9fb", 2);
    }
    c.restore();
    arc(71, -3.2, .06, ink, 15); arc(71, -3.2, .06, gold, 8);
    arc(73, -2.63, -1.35, "#fff7c0", 3);
    for (const x of [-69, 69]) {
      slab(x-13, -17, 26, 47, 11, ink);
      slab(x-9, -13, 18, 38, 7, pink);
      slab(x-5, -10, 7, 25, 4, "#ffe4da");
    }
    disc(0, 0, 36, pink); disc(0, -3, 33, gold);
    disc(0, -7, 27, "#ffdf74");
    slab(-32, -11, 64, 5, 2, ink);
    for (const x of [-16, 16]) {
      slab(x - 14, -15, 28, 21, [4,4,10,10], ink);
      slab(x - 10, -12, 19, 5, 3, ice);
      slab(x - 10, -4, 11, 3, 2, "#c487ff");
    }
    c.beginPath(); c.ellipse(0, 11, 12, 8 + pulse * 3, 0, 0, Math.PI);
    c.fillStyle = ink; c.fill();
    c.beginPath(); c.ellipse(0, 15, 7, 3, 0, Math.PI, TAU); c.fillStyle = pink; c.fill();
    if (winter) {
      c.rotate(-.22); c.translate(2,-40);
      c.beginPath(); c.moveTo(-39,0); c.quadraticCurveTo(-7,-65,54,-8);
      c.lineTo(28,-15); c.lineTo(35,0); c.closePath();
      c.fillStyle = "#ed2153"; c.fill(); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
      slab(-43, -6, 83, 16, 8, "#fff8de"); disc(52, -7, 11, "#fff8de");
    }
    c.restore();
  }

  function animate(ctx, t, crowd) {
    const image = salle();
    if (!image) return;
    const now = performance.now();
    const dt = clamp((now - (lastNow || now)) / 1000, 0, 0.1);
    lastNow = now;
    const beat = beatAt(now);
    const kick = kickOf(beat);
    const look = sprites();
    partyMoments(t, crowd);

    // La lumière de cette image d'abord (dalles, faisceaux) : tout le reste s'éclaire et s'ombre d'après elle.
    floorState(beat, kick, crowd);
    crowdBass(ctx, t, crowd);
    aimBeams(t, beat, kick);
    danceFloor(ctx, look);
    spill(ctx, look);
    // Les ombres après la lumière : elles la retirent là où quelqu'un ou quelque chose lui barre la route.
    speakerShadows(ctx, look);
    wallShadows(ctx, crowd, now);
    beamShadows(ctx, look, crowd);
    fog(ctx, look, t);
    revellers(ctx, t, now, dt, crowd);
    bartender(ctx, image, t, now, dt, crowd);
    propGags(ctx, t);
    cones(ctx, image, kick);
    candles(ctx, look, t);
    standee(ctx, beat, kick);
    loveBulbs(ctx, t);
    neonPulse(ctx, look, kick, t);
    smoke(ctx, look, beat);
    lights(ctx, look, kick);
    discoBall(ctx, look, t);
    glints(ctx, look);
    // Rien ne déborde sur la vidéo (sinon elle serait teintée).
    ctx.clearRect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);
    recordShow(ctx, t, crowd);
    ticker(ctx, look, t);
    // DJ Kafka, devant le mur et le bandeau : sa tête dépasse au-dessus des platines.
    dj(ctx, image, now, beat, kick);
    // La piste, juste devant la cabine, l'éclaire par en dessous.
    const below = floorLight(P(866), BACK_EDGE, 150);
    if (below.level > 0.04) {
      const left = floorLight(P(800), BACK_EDGE, 110);
      const right = floorLight(P(930), BACK_EDGE, 110);
      // Seulement lui : les platines (recopiées de l'illustration) restent hors de la passe.
      const alone = (c) => {
        dj(c, image, now, beat, kick);
        c.clearRect(P(695), P(574), P(333), P(29));
      };
      relight(ctx, { x: P(866) - 70, y: DECK_TOP - 110, w: 140, h: 104 }, alone, {
        shade: 0,
        under: { level: below.level * 0.7, left: left.level > 0.01 ? left.color : below.color, right: right.level > 0.01 ? right.color : below.color },
      });
    }
    deckLeds(ctx, look, beat);
  }

  // Piste : 7 dalles × 2 rangées en perspective. Elles s'allument par motifs sur le tempo, et toujours
  // sous les pieds de ceux qui dansent dessus.
  const EDGES = [[745, 465, 1235], [784, 433, 1270], [822, 400, 1305]];
  const TILE_COLORS = [[CYAN, PINK, GOLD, VIOLET, PINK, GOLD, PINK], [BLUE, GOLD, CYAN, PINK, PINK, CYAN, VIOLET]];
  const TILES = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const corner = (r, c) => {
        const [y, x1, x2] = EDGES[r];
        return [P(x1 + ((x2 - x1) * c) / 7), P(y)];
      };
      const quad = [corner(row, col), corner(row, col + 1), corner(row + 1, col + 1), corner(row + 1, col)];
      const mx = quad.reduce((sum, [x]) => sum + x, 0) / 4;
      const my = quad.reduce((sum, [, y]) => sum + y, 0) / 4;
      const path = new Path2D();
      quad.map(([x, y]) => [mx + (x - mx) * 0.9, my + (y - my) * 0.82]).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      TILES.push({ row, col, path, color: TILE_COLORS[row][col], x1: quad[0][0], x2: quad[1][0], top: quad[0], topRight: quad[1], cx: mx, cy: my, bottom: quad[3], bottomRight: quad[2] });
    }
  }

  // Sauter sur un caisson le fait répondre ; deux tabourets occupés déclenchent un toast silencieux.
  function partyMoments(t, crowd) {
    if (!Maps.desktop) return;
    for (const person of crowd) {
      const body = person.body;
      const was = partySeen.get(person);
      if (was && body.landed !== was.landed) {
        const x = body.x / K, y = body.y / K;
        const cabinet = [[533, 539], [539, 464], [1025, 539], [1079, 464]]
          .find(([cx, cy]) => Math.abs(x - cx) < 82 && Math.abs(y - cy) < 34);
        if (cabinet) Object.assign(speakerImpact, { at: t, x: P(cabinet[0]), y: P(cabinet[1]) });
      }
      partySeen.set(person, { landed: body.landed });
    }
    const seated = crowd.filter((p) => p.body.sit && STOOLS.some((x) => Math.abs(p.body.x / K - x) < 36)).length;
    if (seated >= 2 && barSeatsBefore < 2) toastAt = t;
    barSeatsBefore = seated;
  }

  function propGags(ctx, t) {
    if (!Maps.desktop) return;
    const age = t - speakerImpact.at;
    if (age >= 0 && age < 0.8) {
      const k = age / 0.8;
      ctx.save();
      outsideScreen(ctx);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = "#62d9ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(speakerImpact.x, speakerImpact.y, 22 + k * 70, 8 + k * 24, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const toast = t - toastAt;
    if (toast >= 0 && toast < 2.2) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, toast * 5, (2.2 - toast) * 2);
      ctx.font = `700 ${P(20)}px ${SIGN}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "rgba(26,16,34,.9)";
      ctx.lineWidth = P(5);
      ctx.strokeText("À LA VÔTRE !", P(1450), P(548) - toast * P(12));
      ctx.fillText("À LA VÔTRE !", P(1450), P(548) - toast * P(12));
      ctx.restore();
    }
  }
  // Ce que chaque dalle donne de lumière à cette image (0 éteinte, jusqu'à 0,85 sous les pieds) : tout
  // ce qui est autour s'éclaire d'après ça (parquet, mur, enceintes, persos).
  const TILE_LIGHT = new Float32Array(TILES.length);
  const BACK_EDGE = P(EDGES[0][0]);
  const FRONT_EDGE = P(EDGES[2][0]);

  const PATTERNS = [
    (row, col, b) => (row + col + b) % 2 === 0,
    (row, col, b) => col === b % 7 || col === (b + 3) % 7 || col === (b + 5) % 7,
    (row, col, b) => Math.abs(col - 3) === b % 4 || (row === b % 2 && col % 3 === 0),
    (row, col, b) => ((col * 7 + row * 3 + b * 5) % 5) < 2,
  ];

  function floorState(beat, kick, crowd) {
    const b = Math.floor(beat);
    const pattern = PATTERNS[Math.floor(b / 16) % PATTERNS.length];
    TILES.forEach((tile, i) => {
      const under = tile.row === 1 && crowd.some((p) => p.body.ground && Math.abs(p.body.y - FLOOR) < 3 && p.body.x >= tile.x1 && p.body.x < tile.x2);
      tile.under = under;
      TILE_LIGHT[i] = under ? 0.85 : pattern(tile.row, tile.col, b) ? 0.3 + kick * 0.5 : 0;
    });
  }

  // La lumière de la piste en un point : la couleur mêlée des dalles proches, et sa force.
  function floorLight(x, y, reach = 105) {
    let r = 0;
    let g = 0;
    let bl = 0;
    let sum = 0;
    TILES.forEach((tile, i) => {
      const level = TILE_LIGHT[i];
      if (level <= 0.01) return;
      const dx = (x - tile.cx) / reach;
      const dy = (y - tile.cy) / (reach * 0.7);
      const w = level * Math.exp(-(dx * dx + dy * dy));
      r += tile.color[0] * w;
      g += tile.color[1] * w;
      bl += tile.color[2] * w;
      sum += w;
    });
    return sum > 0.001 ? { color: [r / sum, g / sum, bl / sum], level: sum } : { color: VIOLET, level: 0 };
  }

  function danceFloor(ctx, look) {
    ctx.save();
    TILES.forEach((tile, i) => {
      const level = TILE_LIGHT[i];
      if (!level) {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgba(10, 4, 22, .5)";
        ctx.fill(tile.path);
        return;
      }
      const under = tile.under;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rgba(tile.color, level * 0.45);
      ctx.fill(tile.path);
      // Halo qui monte de la dalle (seulement depuis le bord du fond, pour ne pas voiler les persos).
      if (tile.row === 0 || under) {
        const [x1, y1] = tile.top;
        const [x2] = tile.topRight;
        ctx.globalAlpha = level * 0.55;
        ctx.drawImage(look.haze.get(tile.color), x1, y1 - 46, x2 - x1, 50);
        ctx.globalAlpha = 1;
      }
    });
    ctx.restore();
  }

  // ---------- Lumière de la piste sur ce qui l'entoure (v2) ----------

  // Les dalles allumées débordent : flaque colorée sur le parquet autour, lavis qui monte sur la cabine,
  // les enceintes et le mur, et leur reflet qui coule sur le parquet ciré devant la piste.
  function spill(ctx, look) {
    ctx.save();
    outsideScreen(ctx);
    ctx.globalCompositeOperation = "lighter";
    TILES.forEach((tile, i) => {
      const level = TILE_LIGHT[i];
      if (level < 0.02) return;
      const width = tile.x2 - tile.x1;
      // Flaque sur le parquet, de chaque côté et devant.
      ctx.globalAlpha = level * 0.2;
      ctx.drawImage(look.pool.get(tile.color), tile.cx - width * 1.6, tile.cy - 40, width * 3.2, 80);
      if (tile.row === 0) {
        // Lavis sur le fond : cabine, enceintes, pierres, de plus en plus faible en montant.
        ctx.globalAlpha = level * 0.11;
        ctx.drawImage(look.wash.get(tile.color), tile.cx - width * 1.25, BACK_EDGE - 250, width * 2.5, 262);
      } else {
        // Reflet sur le parquet ciré, juste sous le bord de devant.
        const [bx1] = tile.bottom;
        const [bx2] = tile.bottomRight;
        ctx.globalAlpha = level * 0.42;
        ctx.drawImage(look.reflect.get(tile.color), bx1 + 3, FRONT_EDGE + 1, bx2 - bx1 - 6, 44);
      }
    });
    ctx.restore();
  }

  // ---------- Ombres (v2) ----------

  // Silhouette sombre et floue d'un perso (dessiné tout petit puis agrandi : le flou ne coûte rien).
  const BLUR = 0.5;
  let blot = null;
  function silhouetteOf(person, now) {
    if (!blot) {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 72;
      blot = canvas.getContext("2d");
    }
    blot.setTransform(1, 0, 0, 1, 0, 0);
    blot.globalCompositeOperation = "source-over";
    blot.clearRect(0, 0, 64, 72);
    blot.setTransform(BLUR, 0, 0, BLUR, 32, 66);
    Art.drawCharacter(blot, person, 0, 0, now);
    blot.setTransform(1, 0, 0, 1, 0, 0);
    blot.globalCompositeOperation = "source-in";
    blot.fillStyle = "rgb(8, 3, 20)";
    blot.fillRect(0, 0, 64, 72);
    return blot.canvas;
  }

  const onFloorZone = (body) => body.x > P(380) && body.x < P(1360) && body.y > BACK_EDGE - 40 && body.y < FRONT_EDGE + 30;

  // Éclairés par en dessous, ceux qui dansent projettent sur la cabine et les enceintes une grande
  // ombre qui grandit avec la lumière de la piste, poussée du côté le moins éclairé.
  function wallShadows(ctx, crowd, now) {
    ctx.save();
    outsideScreen(ctx);
    // Sur le fond seulement : la piste, elle, éclaire.
    ctx.beginPath();
    ctx.rect(0, 0, W, BACK_EDGE + 2);
    ctx.clip();
    for (const person of crowd) {
      const body = person.body;
      if (!onFloorZone(body)) continue;
      const here = floorLight(body.x, body.y);
      if (here.level < 0.08) continue;
      const left = floorLight(body.x - 45, body.y).level;
      const right = floorLight(body.x + 45, body.y).level;
      const shift = clamp((left - right) * 26, -34, 34);
      const grow = 1.25 + clamp(here.level, 0, 1.4) * 0.25;
      const shape = silhouetteOf(person, now);
      const w = (64 / BLUR) * grow;
      const h = (72 / BLUR) * grow;
      ctx.globalAlpha = clamp(here.level * 0.7, 0, 0.66);
      ctx.drawImage(shape, body.x + shift - w / 2, BACK_EDGE + 4 - (66 / BLUR) * grow, w, h);
    }
    ctx.restore();
  }

  // Les enceintes, contre le mur : la piste les éclaire de face, leur ombre déborde autour d'elles sur
  // les pierres, du côté opposé à la piste (jamais sur les caissons eux-mêmes).
  const STACKS = [{ box: [527, 462, 697, 731], side: -1 }, { box: [1022, 462, 1196, 731], side: 1 }];
  function speakerShadows(ctx, look) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, BACK_EDGE);
    for (const { box } of STACKS) {
      const [x1, y1, x2, y2] = box.map(P);
      ctx.rect(x1, y1, x2 - x1, y2 - y1);
    }
    ctx.clip("evenodd");
    for (const { box, side } of STACKS) {
      const [x1, y1, x2, y2] = box.map(P);
      const light = floorLight((x1 + x2) / 2, BACK_EDGE + 10, 150).level;
      if (light < 0.05) continue;
      const k = clamp(light, 0, 1.3);
      ctx.globalAlpha = clamp(light * 0.55, 0, 0.6);
      const dx = side * (8 + k * 10);
      const dy = -(6 + k * 10);
      ctx.drawImage(look.box, x1 + dx - 16, y1 + dy - 16, x2 - x1 + 32, y2 - y1 + 22);
    }
    ctx.restore();
  }

  // Sous les projecteurs, chacun pose sur le parquet une ombre allongée, à l'opposé du projecteur :
  // elle tourne quand le faisceau balaie.
  function beamShadows(ctx, look, crowd) {
    ctx.save();
    for (const person of crowd) {
      const body = person.body;
      if (!body.ground || body.y < BACK_EDGE - 60) continue;
      for (const beam of BEAMS) {
        const hit = beam.strength * Math.exp(-(((body.x - beam.tx) / 55) ** 2));
        if (hit < 0.06) continue;
        const slope = (body.x - beam.ox) / Math.max(40, body.y - beam.oy);
        const length = 26 + Math.abs(slope) * 70;
        const dir = Math.sign(slope) || 1;
        const cx = body.x + dir * length * 0.5;
        ctx.globalAlpha = clamp(hit * 0.55, 0, 0.5);
        ctx.drawImage(look.blob, cx - length / 2 - 14, body.y - 5, length + 28, 11);
      }
    }
    ctx.restore();
  }

  // ---------- Reflets (v2) ----------

  // Les membranes, le médaillon doré et le bas de la boule à facettes renvoient la couleur de la piste.
  function glints(ctx, look) {
    ctx.save();
    outsideScreen(ctx);
    ctx.globalCompositeOperation = "lighter";
    for (const [cx, cy, r] of CONES) {
      if (r < 30) continue;
      const here = floorLight(P(cx), BACK_EDGE, 140);
      if (here.level < 0.05) continue;
      const x = P(cx);
      const y = P(cy);
      const radius = P(r);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.clip();
      const rim = ctx.createRadialGradient(x, y - radius * 0.35, radius * 0.6, x, y - radius * 0.2, radius * 1.25);
      rim.addColorStop(0, rgba(here.color, 0));
      rim.addColorStop(1, rgba(here.color, clamp(here.level * 0.3, 0, 0.35)));
      ctx.fillStyle = rim;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      ctx.restore();
    }
    // Le médaillon : un croissant de couleur sur son bas.
    const medal = floorLight(MEDAL.x, BACK_EDGE, 120);
    if (medal.level > 0.05) {
      const { x, y, r } = MEDAL;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip();
      const shine = ctx.createLinearGradient(0, y + r, 0, y - r * 0.2);
      shine.addColorStop(0, rgba(medal.color, clamp(medal.level * 0.22, 0, 0.28)));
      shine.addColorStop(1, rgba(medal.color, 0));
      ctx.fillStyle = shine;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
    // La boule : son bas prend la couleur moyenne de la piste.
    const all = floorLight(P(BALL.x), BACK_EDGE, 400);
    if (all.level > 0.05) {
      const x = P(BALL.x);
      const y = P(BALL.y);
      const r = P(BALL.r);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip();
      const under = ctx.createLinearGradient(0, y + r, 0, y);
      under.addColorStop(0, rgba(all.color, clamp(all.level * 0.12, 0, 0.45)));
      under.addColorStop(1, rgba(all.color, 0));
      ctx.fillStyle = under;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- Les persos sous les lumières (v2) ----------

  // Deux calques de travail : le perso redessiné tel quel, puis chaque passe de lumière.
  const pads = {};
  function pad(name, w, h) {
    let c = pads[name];
    if (!c) {
      c = pads[name] = document.createElement("canvas").getContext("2d");
    }
    if (c.canvas.width < w || c.canvas.height < h) {
      c.canvas.width = Math.max(c.canvas.width, w);
      c.canvas.height = Math.max(c.canvas.height, h);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    return c;
  }

  // Redessine ce que peint « paint » dans la boîte, puis le repasse : assombri par la pénombre de la cave,
  // éclairé par en dessous par la piste (couleur de gauche → couleur de droite), et par au-dessus par
  // les projecteurs et les lampes du bar. light = { shade, under: { left, right, level }, over: { color, level } }.
  function relight(ctx, box, paint, light) {
    const m = ctx.getTransform();
    const s = Math.hypot(m.a, m.b) || 1;
    const w = Math.ceil(box.w * s);
    const h = Math.ceil(box.h * s);
    if (w < 2 || h < 2) return;
    const base = pad("base", w, h);
    base.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
    paint(base);
    base.setTransform(1, 0, 0, 1, 0, 0);
    const blit = (c, mode, alpha) => {
      ctx.save();
      ctx.globalCompositeOperation = mode;
      ctx.globalAlpha = alpha;
      ctx.drawImage(c.canvas, 0, 0, w, h, box.x, box.y, box.w, box.h);
      ctx.restore();
    };
    // mode « source-in » : la couleur seule (pour la pénombre) ; « multiply » : le perso tel qu'éclairé par
    // cette couleur (le rose sur un perso vert donne peu, le noir des contours reste noir).
    const work = (fill, fade, mode = "source-in") => {
      const c = pad("work", w, h);
      c.drawImage(base.canvas, 0, 0, w, h, 0, 0, w, h);
      c.globalCompositeOperation = mode;
      c.fillStyle = fill(c);
      c.fillRect(0, 0, w, h);
      if (mode !== "source-in") {
        c.globalCompositeOperation = "destination-in";
        c.drawImage(base.canvas, 0, 0, w, h, 0, 0, w, h);
      }
      if (fade) {
        c.globalCompositeOperation = "destination-out";
        c.fillStyle = fade(c);
        c.fillRect(0, 0, w, h);
      }
      return c;
    };
    // Dégradé vertical d'effacement : stops = [[position, part retirée], …].
    const fadeOf = (stops) => (g) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      for (const [at, cut] of stops) grad.addColorStop(at, `rgba(0, 0, 0, ${cut})`);
      return grad;
    };
    // La pénombre de la cave, un peu plus forte en haut : on part de là, la lumière remonte ensuite.
    if (light.shade > 0.01) {
      const c = work(() => "rgb(18, 7, 38)", fadeOf([[0, 0], [1, 0.3]]));
      blit(c, "source-over", light.shade);
    }
    // La piste, par en dessous : de la couleur de gauche à celle de droite, forte aux pieds.
    const under = light.under;
    if (under && under.level > 0.02) {
      const fill = (g) => {
        const grad = g.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, rgba(under.left, 1));
        grad.addColorStop(1, rgba(under.right, 1));
        return grad;
      };
      const fade = fadeOf([[0, 1], [0.35, 0.8], [0.62, 0.4], [0.92, 0]]);
      // La teinte (mode « color » : la couleur de la dalle, la clarté du perso, les contours restent noirs)…
      blit(work(fill, fade), "color", clamp(under.level * 0.55, 0, 0.6));
      // … et la lumière qu'il reçoit vraiment, qui l'éclaircit de cette couleur.
      blit(work(fill, fade, "multiply"), "lighter", clamp(under.level * 0.7, 0, 0.8));
    }
    // Les projecteurs et les lampes, par au-dessus.
    const over = light.over;
    if (over && over.level > 0.02) {
      const fade = fadeOf([[0, 0], [0.5, 0.35], [1, 0.95]]);
      blit(work(() => rgba(over.color, 1), fade), "color", clamp(over.level * 0.3, 0, 0.35));
      blit(work(() => rgba(over.color, 1), fade, "multiply"), "lighter", clamp(over.level * 0.55, 0, 0.6));
    }
  }

  // Ce qui éclaire quelqu'un debout en (x, y) : la piste dessous, les projecteurs, les lampes chaudes
  // du bar et les bougies de l'escalier, et la pénombre partout ailleurs.
  const WARM = [255, 168, 78];
  function lightAt(x, y) {
    const mid = floorLight(x, y);
    const left = floorLight(x - 32, y);
    const right = floorLight(x + 32, y);
    const under = { level: mid.level, left: left.level > 0.01 ? left.color : mid.color, right: right.level > 0.01 ? right.color : mid.color };
    let r = 0;
    let g = 0;
    let b = 0;
    let sum = 0;
    const add = (color, w) => {
      if (w <= 0.005) return;
      r += color[0] * w;
      g += color[1] * w;
      b += color[2] * w;
      sum += w;
    };
    if (y > BACK_EDGE - 60) {
      for (const beam of BEAMS) add(beam.color, beam.strength * 0.8 * Math.exp(-(((x - beam.tx) / 55) ** 2)));
    }
    // Le bar (étagères éclairées, lanternes) et les bougies de l'escalier.
    add(WARM, 0.55 * smooth(clamp((x - P(1190)) / P(140), 0, 1)));
    add(WARM, 0.4 * smooth(clamp((P(330) - x) / P(160), 0, 1)));
    const over = sum > 0 ? { color: [r / sum, g / sum, b / sum], level: sum } : null;
    // Partout la même pénombre : c'est la lumière ajoutée ensuite qui fait la différence.
    const shade = 0.4;
    return { shade, under, over };
  }

  function lightPerson(ctx, person, x, y, redraw) {
    const top = Art.topOf(person);
    const box = { x: x - 80, y: y - top - 44, w: 160, h: top + 58 };
    relight(ctx, box, redraw, lightAt(x, y));
  }

  // Brume qui traîne au ras du sol.
  const FOG = [{ x: 300, w: 520, speed: 9, y: 735 }, { x: 900, w: 640, speed: -7, y: 760 }, { x: 1400, w: 480, speed: 11, y: 720 }];
  function fog(ctx, look, t) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.16;
    for (const cloud of FOG) {
      const loop = W + cloud.w;
      const x = ((((P(cloud.x) + t * cloud.speed) % loop) + loop) % loop) - cloud.w / 2;
      ctx.drawImage(look.fog, x - cloud.w / 2, P(cloud.y) - 60, cloud.w, 120);
    }
    ctx.restore();
  }

  // ---------- Personnages du lieu ----------

  function npc(look, d = 1) {
    return {
      id: "", name: "", look,
      body: { x: 0, y: 0, vx: 0, vy: 0, ground: { solid: true }, time: 9, d, landed: -9, jumped: -9, dance: false },
      anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 0, breath: Math.random() * 6, gazeX: 0 },
      bubbles: [], emote: null, offsetX: 0, offsetY: 0,
    };
  }

  function blink(person, now) {
    if (now <= person.anim.blinkAt) return;
    person.anim.blinkUntil = now + 130;
    person.anim.blinkAt = now + 1800 + Math.random() * 3800;
  }

  // Recopie un morceau de l'illustration par-dessus ce qu'on vient de dessiner (le perso passe derrière).
  function cover(ctx, image, x1, y1, x2, y2) {
    ctx.drawImage(image, x1, y1, x2 - x1, y2 - y1, P(x1), P(y1), P(x2 - x1), P(y2 - y1));
  }

  // DJ Kafka : la tête du live (lunettes bleues, casque), chemise à carreaux, derrière ses platines.
  // Il se balance, hoche la tête sur le temps et scratche.
  const DECK_TOP = P(592);
  function dj(ctx, image, now, beat, kick) {
    const x = P(866) + Math.sin(beat * Math.PI) * 2.4;
    const top = DECK_TOP - 46;
    // Le buste, derrière les platines.
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x - 26, top, 52, 52, [17, 17, 4, 4]);
    const shirt = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
    shirt.addColorStop(0, "#7d2a28");
    shirt.addColorStop(0.45, "#c4473a");
    shirt.addColorStop(1, "#6e2220");
    ctx.fillStyle = shirt;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#1a0f22";
    ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 226, 190, .33)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = -27; k <= 27; k += 9) { ctx.moveTo(x + k, top); ctx.lineTo(x + k, top + 52); }
    for (let k = 6; k <= 52; k += 9) { ctx.moveTo(x - 26, top + k); ctx.lineTo(x + 26, top + k); }
    ctx.stroke();
    ctx.restore();
    // Les platines repassent devant le buste.
    cover(ctx, image, 695, 574, 1028, 603);
    // Les bras jusqu'aux platines ; la main gauche scratche.
    const scratch = Math.sin(now / 110) * 4;
    djArm(ctx, x - 20, top + 12, P(802) + scratch, DECK_TOP - 4);
    djArm(ctx, x + 20, top + 12, P(930), DECK_TOP - 4);
    // La tête : elle tombe sur chaque temps.
    const face = IMG.star;
    if (face) {
      const size = 54;
      ctx.drawImage(face, x - size / 2, top + 8 - size + kick * 3, size, size);
    }
  }

  function djArm(ctx, x1, y1, x2, y2) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 6, x2, y2);
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#1a0f22";
    ctx.stroke();
    ctx.lineWidth = 5.6;
    ctx.strokeStyle = "#e9b48c";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x2, y2, 4.2, 0, TAU);
    ctx.fillStyle = "#e9b48c";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#1a0f22";
    ctx.stroke();
    ctx.restore();
  }

  // Le grand panneau découpé de Kafkalino et sa bande, devant les tonneaux : il se dandine en rythme.
  // Teinté une fois pour la pénombre de la cave.
  const STANDEE = { x: P(402), h: 150 };
  let cutout = null;
  let cutoutShadow = null;
  function standee(ctx, beat, kick) {
    const image = IMG.fete;
    if (!image) return;
    const h = STANDEE.h;
    const w = (image.width / image.height) * h;
    if (!cutout) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * 2);
      canvas.height = Math.round(h * 2);
      const g = canvas.getContext("2d");
      g.drawImage(image, 0, 0, canvas.width, canvas.height);
      g.globalCompositeOperation = "source-atop";
      const light = g.createLinearGradient(0, 0, 0, canvas.height);
      light.addColorStop(0, "rgba(255, 120, 200, .10)");
      light.addColorStop(0.6, "rgba(40, 14, 60, .18)");
      light.addColorStop(1, "rgba(25, 8, 40, .45)");
      g.fillStyle = light;
      g.fillRect(0, 0, canvas.width, canvas.height);
      cutout = canvas;
      // Sa silhouette, pour l'ombre que la piste projette derrière lui.
      const dark = document.createElement("canvas");
      dark.width = Math.round(w * 0.5);
      dark.height = Math.round(h * 0.5);
      const d = dark.getContext("2d");
      d.drawImage(image, 0, 0, dark.width, dark.height);
      d.globalCompositeOperation = "source-in";
      d.fillStyle = "rgb(8, 3, 20)";
      d.fillRect(0, 0, dark.width, dark.height);
      cutoutShadow = dark;
    }
    // La piste est à sa droite : elle l'éclaire de ce côté et pousse son ombre sur les tonneaux, à gauche.
    const lit = floorLight(STANDEE.x + 50, FLOOR, 120);
    const sway = Math.sin(beat * Math.PI) * 0.03;
    if (lit.level > 0.04) {
      const k = clamp(lit.level, 0, 1.2);
      ctx.save();
      ctx.globalAlpha = clamp(lit.level * 0.4, 0, 0.42);
      ctx.translate(STANDEE.x - 10 - k * 16, FLOOR - 4);
      ctx.rotate(sway - 0.05);
      ctx.drawImage(cutoutShadow, -w * 0.55, -h * 1.08, w * 1.1, h * 1.08);
      ctx.restore();
    }
    // Ombre au sol (étirée vers la gauche, à l'opposé de la piste) et pied en carton.
    ctx.save();
    ctx.translate(STANDEE.x - lit.level * 10, FLOOR);
    ctx.scale(1 + clamp(lit.level, 0, 1) * 0.35, 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.42, 0, TAU);
    ctx.fillStyle = "rgba(0, 0, 0, .4)";
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#7a5636";
    ctx.beginPath();
    ctx.moveTo(STANDEE.x + 4, FLOOR);
    ctx.lineTo(STANDEE.x + 22, FLOOR - 46);
    ctx.lineTo(STANDEE.x + 14, FLOOR - 48);
    ctx.lineTo(STANDEE.x - 6, FLOOR);
    ctx.fill();
    const paint = (c) => {
      c.save();
      c.translate(STANDEE.x, FLOOR - 2);
      c.rotate(sway);
      c.scale(1 + kick * 0.012, 1 - kick * 0.018);
      c.drawImage(cutout, -w / 2, -h, w, h);
      c.restore();
    };
    paint(ctx);
    if (lit.level > 0.04) {
      const color = lit.color;
      relight(ctx, { x: STANDEE.x - w / 2 - 12, y: FLOOR - h - 14, w: w + 24, h: h + 18 }, paint, {
        shade: 0,
        under: { level: lit.level * 0.8, left: [40, 20, 60], right: color },
      });
    }
  }

  // Les ampoules « Love » sur les piliers, de chaque côté de l'écran : lueur rose qui vacille.
  const BULBS = [[546, 300], [1182, 300]];
  function loveBulbs(ctx, t) {
    const image = IMG.love;
    if (!image) return;
    BULBS.forEach(([bx, by], i) => {
      const x = P(bx);
      const y = P(by);
      const flick = 0.82 + 0.18 * Math.sin(t * 11 + i * 2.3) * Math.sin(t * 3.1 + i);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const glow = ctx.createRadialGradient(x, y - 30, 2, x, y - 30, 90);
      glow.addColorStop(0, `rgba(255, 120, 215, ${0.7 * flick})`);
      glow.addColorStop(1, "rgba(255, 60, 170, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 90, y - 120, 180, 180);
      ctx.restore();
      // La patère, puis l'ampoule debout dessus, allumée (un second passage en « lighter »).
      ctx.fillStyle = "#2a1a2e";
      ctx.fillRect(x - 10, y - 2, 20, 5);
      ctx.drawImage(image, x - 19, y - 55, 38, 54);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.45 * flick;
      ctx.drawImage(image, x - 19, y - 55, 38, 54);
      ctx.restore();
    });
  }

  // ---------- La nuit ----------
  // Une boîte se couche tard : chacun a ici les heures du reste du Kafmonde, décalées d'une heure et demie
  // (couché entre 1 h 15 et 1 h 30, levé vers 9 h). Après 1 h 30, la piste est presque vide.
  const LATE = 5400;
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep(seed, t - LATE));
  const nap = (k, on, dt) => clamp((k || 0) + (on ? dt * 0.5 : -dt * 2), 0, 1);

  // Le barman : il tire une pinte, la fait glisser sur le comptoir, va essuyer un coin, revient.
  // Tout suit l'horloge commune : chacun voit le même service au même moment. Quand il dort, il somnole debout
  // derrière la tireuse ; un client qui s'approche du comptoir le réveille.
  const BARMAN = npc({ c: 8, e: 0, h: 2 }, -1);
  const TAP = 1427;
  const ROUND = [[0, TAP], [6, TAP], [7.6, 1570], [13, 1570], [16, 1305], [22, 1305], [23.6, TAP], [26, TAP]];
  const CYCLE = ROUND[ROUND.length - 1][0];
  const TAPS = [[1384, 1408], [1416, 1440], [1450, 1474]];
  function barmanAt(t) {
    const u = ((t % CYCLE) + CYCLE) % CYCLE;
    for (let i = 1; i < ROUND.length; i += 1) {
      const [t0, x0] = ROUND[i - 1];
      const [t1, x1] = ROUND[i];
      if (u <= t1) {
        const k = t1 > t0 ? (u - t0) / (t1 - t0) : 1;
        return { x: x0 + (x1 - x0) * smooth(k), vx: x0 === x1 ? 0 : (x1 - x0) / (t1 - t0) };
      }
    }
    return { x: TAP, vx: 0 };
  }

  const barman = { x: TAP, at: -9 };
  function bartender(ctx, image, t, now, dt, crowd) {
    const service = barmanAt(t);
    const close = crowd.some((p) => p.body.x > P(1240) && p.body.y > P(520));
    const dozing = asleep("pnj-barman", t) && !close;
    const goal = dozing ? TAP : service.x;
    if (t - barman.at > 1) barman.x = goal;
    barman.at = t;
    const gap = goal - barman.x;
    const step = Math.min(Math.abs(gap), 220 * dt);
    barman.x += Math.sign(gap) * step;
    const x = barman.x;
    const vx = Math.abs(gap) > 0.5 ? Math.sign(gap) * step / (dt || 1) : 0;
    BARMAN.anim.asleep = nap(BARMAN.anim.asleep, dozing && Math.abs(gap) < 0.5, dt);
    const body = BARMAN.body;
    body.vx = P(vx) * 1.2;
    if (Math.abs(vx) > 1) body.d = vx > 0 ? 1 : -1;
    BARMAN.anim.walk += Math.abs(body.vx) * dt * 0.052;
    // De face quand il sert, de profil quand il marche.
    const turn = Math.abs(vx) > 1 ? body.d : 0;
    BARMAN.anim.turn += (turn - BARMAN.anim.turn) * Math.min(1, dt * 8);
    BARMAN.anim.breath += dt;
    // Il regarde le client le plus proche.
    const near = crowd.reduce((best, p) => (!best || Math.abs(p.body.x - P(x)) < Math.abs(best.body.x - P(x)) ? p : best), null);
    const gaze = near ? clamp((near.body.x - P(x)) / 120, -1, 1) : 0;
    BARMAN.anim.gazeX = (BARMAN.anim.gazeX || 0) + (gaze - (BARMAN.anim.gazeX || 0)) * Math.min(1, dt * 4);
    blink(BARMAN, now);
    Art.drawCharacter(ctx, BARMAN, P(x), P(618), now);
    cover(ctx, image, 1268, 601, 1640, 627);
    for (const [x1, x2] of TAPS) cover(ctx, image, x1, 528, x2, 601);
    if (!dozing) pint(ctx, t);
  }

  // La pinte du moment : elle se remplit sous la tireuse, puis glisse vers le bout du comptoir.
  function pint(ctx, t) {
    const u = (((t - 23.6) % CYCLE) + CYCLE) % CYCLE;
    if (u > 8.4) return;
    const fill = clamp((u - 0.6) / 3.4, 0, 1);
    const slide = smooth(clamp((u - 5) / 1.6, 0, 1));
    const alpha = u < 0.6 ? u / 0.6 : 1 - clamp((u - 6.4) / 0.5, 0, 1);
    if (alpha <= 0) return;
    const x = P(TAP + (1290 - TAP) * slide);
    const y = P(605);
    ctx.save();
    ctx.globalAlpha = alpha;
    Art.drawDrink(ctx, "pression", x, y, fill);
    ctx.restore();
    // Le filet de bière qui coule de la tireuse.
    if (u > 0.6 && u < 4) {
      ctx.fillStyle = "rgba(255, 190, 60, .85)";
      ctx.fillRect(P(TAP) - 0.9, P(588), 1.8, y - P(588) - 14 * fill);
    }
  }

  // Fêtards en ombre chinoise au fond de la piste : ils remplissent la salle quand on est peu nombreux. Ceux qui
  // rentrent se coucher s'effacent doucement.
  const DANCERS = [
    { x: 520, look: { c: 3, e: 1, h: 3 }, d: 1, lag: 40 },
    { x: 1215, look: { c: 1, e: 2, h: 0 }, d: -1, lag: -30 },
    { x: 700, look: { c: 5, e: 0, h: 4 }, d: 1, lag: 70 },
  ].map((dancer) => ({ ...dancer, person: npc(dancer.look, dancer.d), alpha: 0 }));
  for (const dancer of DANCERS) {
    dancer.person.body.dance = true;
    dancer.person.anim.turn = dancer.d * 0.5;
  }
  let shadow = null;

  function revellers(ctx, t, now, dt, crowd) {
    const wanted = clamp(4 - crowd.length, 0, DANCERS.length);
    const up = DANCERS.filter((dancer, i) => !asleep(`pnj-danseur-${i}`, t));
    DANCERS.forEach((dancer) => {
      const on = up.indexOf(dancer);
      dancer.alpha = clamp(dancer.alpha + (on >= 0 && on < wanted ? 1.2 : on < 0 ? -0.4 : -1.2) * dt, 0, 1);
      if (dancer.alpha <= 0) return;
      blink(dancer.person, now);
      // Éclairés par les dalles qui sont allumées autour d'eux, à cette image.
      const here = floorLight(P(dancer.x), P(768));
      silhouette(ctx, dancer.person, P(dancer.x), P(768), now + dancer.lag, here.color, dancer.alpha, here.level);
    });
  }

  function silhouette(ctx, person, x, y, now, color, alpha, level = 0.6) {
    if (!shadow) {
      const canvas = document.createElement("canvas");
      canvas.width = 180;
      canvas.height = 200;
      shadow = { canvas, ctx: canvas.getContext("2d") };
    }
    const g = shadow.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, 180, 200);
    g.setTransform(2, 0, 0, 2, 0, 0);
    Art.drawCharacter(g, person, 45, 92, now);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Dans la pénombre, éclairés par en dessous par la dalle sur laquelle ils dansent.
    g.globalCompositeOperation = "source-atop";
    const light = g.createLinearGradient(0, 200, 0, 0);
    light.addColorStop(0, rgba(color, clamp(0.3 + level * 0.5, 0.3, 0.8)));
    light.addColorStop(0.35, "rgba(30, 12, 52, .55)");
    light.addColorStop(1, "rgba(22, 10, 40, .62)");
    g.fillStyle = light;
    g.fillRect(0, 0, 180, 200);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(shadow.canvas, x - 45, y - 92, 90, 100);
    ctx.restore();
  }

  // Dans l'appli, les basses font courir un halo discret sous les danseurs présents.
  function crowdBass(ctx, t, crowd) {
    if (!Maps.desktop) return;
    const dancers = crowd.filter((p) => Math.abs(p.body.y - FLOOR) < P(42) && p.body.x > P(590) && p.body.x < P(1180));
    if (!dancers.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const [i, p] of dancers.entries()) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + i * 1.7);
      const r = P(58 + pulse * 18);
      const glow = ctx.createRadialGradient(p.body.x, p.body.y - P(4), 1, p.body.x, p.body.y - P(4), r);
      glow.addColorStop(0, `rgba(255, 91, 190, ${0.1 + pulse * 0.08})`);
      glow.addColorStop(1, "rgba(255, 91, 190, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(p.body.x - r, p.body.y - P(4) - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // ---------- Sono et lumières ----------

  // Membranes des enceintes : on regonfle le cercle de l'illustration sur chaque temps.
  const CONES = [[589, 499, 26], [582, 581, 46], [581, 674, 47], [1129, 500, 26], [1138, 581, 46], [1139, 675, 47]];
  function cones(ctx, image, kick) {
    for (const [cx, cy, r] of CONES) {
      const s = 1 + kick * (r > 30 ? 0.075 : 0.05);
      ctx.save();
      ctx.beginPath();
      ctx.arc(P(cx), P(cy), P(r * s), 0, TAU);
      ctx.clip();
      ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2, P(cx - r * s), P(cy - r * s), P(r * 2 * s), P(r * 2 * s));
      ctx.restore();
    }
  }

  // Petites diodes de la table de mixage.
  const LEDS = [818, 836, 854, 872, 890, 908];
  function deckLeds(ctx, look, beat) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    LEDS.forEach((x, i) => {
      const on = (Math.floor(beat * 2) + i * 3) % 4 < 2;
      ctx.globalAlpha = on ? 0.9 : 0.25;
      ctx.drawImage(look.glow.get(i % 2 ? CYAN : PINK), P(x) - 5, P(583) - 5, 10, 10);
    });
    ctx.restore();
  }

  // Bougies et lanternes : halo chaud qui vacille, flamme qui danse.
  const CANDLES = [[43, 189], [71, 210], [111, 306], [289, 278], [33, 442], [214, 514], [236, 553], [21, 593], [402, 625], [500, 585]];
  const LANTERNS = [[1271, 371], [1614, 314], [1650, 414], [1225, 571], [1643, 575]];
  const FLAMES = [...CANDLES.map(([x, y]) => [x, y, 1]), ...LANTERNS.map(([x, y]) => [x, y, 1.8])];
  function candles(ctx, look, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    FLAMES.forEach(([x, y, size], i) => {
      const flick = 0.72 + 0.28 * (Math.sin(t * 7.3 + i * 1.7) * 0.5 + Math.sin(t * 13.1 + i * 2.9) * 0.3 + Math.sin(t * 23 + i) * 0.2);
      const r = 30 * size * (0.92 + flick * 0.08);
      ctx.globalAlpha = 0.28 * flick;
      ctx.drawImage(look.warm, P(x) - r, P(y) - r, r * 2, r * 2);
      ctx.globalAlpha = 0.55 * flick;
      const fw = 3.2 * size;
      ctx.drawImage(look.flame, P(x) - fw, P(y) - fw * 1.9 + (1 - flick) * 1.5, fw * 2, fw * 3.4);
    });
    ctx.restore();
  }

  // Les cadres néon respirent avec la musique.
  const FRAMES = [[PINK_SIGN, PINK], [CYAN_SIGN, CYAN], [{ x1: 665, y1: 236, x2: 1071, y2: 432 }, PINK]];
  function neonPulse(ctx, look, kick, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    FRAMES.forEach(([box, color], i) => {
      // De temps en temps, l'enseigne grésille.
      const buzz = i < 2 && Math.sin(t * 0.37 + i * 2) > 0.985 ? 0.4 * Math.random() : 0;
      ctx.globalAlpha = clamp(0.12 + kick * 0.2 - buzz, 0, 1);
      const pad = 42;
      ctx.drawImage(look.glow.get(color), P(box.x1) - pad, P(box.y1) - pad, P(box.x2 - box.x1) + pad * 2, P(box.y2 - box.y1) + pad * 2);
    });
    ctx.restore();
  }

  // Le « drop » : toutes les 16 mesures, deux jets de fumée de chaque côté de la cabine.
  const JETS = [692, 1030];
  function smoke(ctx, look, beat) {
    const age0 = (beat % 32) / 2;
    if (age0 > 3.4) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    JETS.forEach((jx, j) => {
      for (let i = 0; i < 24; i += 1) {
        const age = age0 - i * 0.05;
        if (age < 0 || age > 2.2) continue;
        const rise = 260 * age - 55 * age * age;
        const r = 10 + age * 34;
        const x = P(jx + Math.sin(i * 2.3 + j) * age * 26);
        const y = P(735 - rise);
        ctx.globalAlpha = 0.42 * (1 - age / 2.2);
        ctx.drawImage(look.puff, x - r, y - r, r * 2, r * 2);
      }
    });
    ctx.restore();
  }

  // Les projecteurs de la poutre : faisceaux qui balaient la piste, flaque de lumière au sol.
  const HEADS = [
    { x: 389, y: 96, base: 560, amp: 240, speed: 0.31, phase: 0 },
    { x: 521, y: 112, base: 760, amp: 300, speed: 0.42, phase: 1.3 },
    { x: 625, y: 112, base: 900, amp: 280, speed: 0.37, phase: 2.6 },
    { x: 844, y: 112, base: 820, amp: 360, speed: 0.29, phase: 4.1 },
    { x: 1305, y: 104, base: 1040, amp: 320, speed: 0.4, phase: 0.7 },
    { x: 1405, y: 103, base: 1180, amp: 260, speed: 0.34, phase: 3.3 },
  ];
  // Où visent les projecteurs à cette image, de quelle couleur et avec quelle force : les faisceaux, les
  // flaques au sol, la lumière sur les persos et leurs ombres allongées en viennent tous.
  const BEAMS = HEADS.map(() => ({ ox: 0, oy: 0, tx: 0, ty: 0, color: PINK, strength: 0 }));
  function aimBeams(t, beat, kick) {
    const phrase = Math.floor(beat / 32);
    HEADS.forEach((head, i) => {
      const beam = BEAMS[i];
      beam.color = PALETTE[(i + phrase) % PALETTE.length];
      beam.ox = P(head.x);
      beam.oy = P(head.y);
      beam.tx = P(head.base + Math.sin(t * head.speed + head.phase) * head.amp);
      beam.ty = P(800);
      // Un projecteur sur deux appuie les temps forts.
      beam.strength = (i % 2 ? 0.45 + kick * 0.55 : 0.6 + kick * 0.25) * (beat % 8 < 4 || i % 3 ? 1 : 0.55);
    });
  }

  function lights(ctx, look, kick) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    BEAMS.forEach(({ ox, oy, tx, ty, color, strength }) => {
      const dx = tx - ox;
      const dy = ty - oy;
      const length = Math.hypot(dx, dy);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(Math.atan2(-dx, dy));
      ctx.globalAlpha = Math.min(1, strength * 0.95);
      ctx.drawImage(look.beam.get(color), -length * 0.2, 0, length * 0.4, length);
      ctx.restore();
      ctx.globalAlpha = Math.min(1, strength);
      ctx.drawImage(look.pool.get(color), tx - 80, ty - 15, 160, 30);
      ctx.globalAlpha = 0.5 + kick * 0.5;
      ctx.drawImage(look.glow.get(color), ox - 22, oy - 22, 44, 44);
    });
    ctx.restore();
  }

  // La boule à facettes : un reflet qui la traverse, des éclats, et ses taches qui tournent sur les murs.
  const BALL = { x: 1103, y: 141, r: 56 };
  const DOTS = Array.from({ length: 30 }, (_, i) => {
    const random = window.Ink.seeded(700 + i);
    return { a: random() * TAU, d: 0.2 + random() * 0.8, color: PALETTE[i % PALETTE.length], size: 0.7 + random() * 0.7 };
  });
  const GLINTS = [[-20, -18], [14, -28], [26, 6], [-30, 14], [4, 24], [-6, -2]];
  function discoBall(ctx, look, t) {
    const x = P(BALL.x);
    const y = P(BALL.y);
    const r = P(BALL.r);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const dot of DOTS) {
      const a = dot.a + t * 0.22;
      const dx = BALL.x + Math.cos(a) * dot.d * 900;
      const dy = BALL.y + 300 + Math.sin(a * 1.3) * dot.d * 330;
      if (dx < -20 || dx > 1700 || dy < 0 || dy > 850) continue;
      const s = 6 * dot.size;
      ctx.globalAlpha = 0.75;
      ctx.drawImage(look.spot.get(dot.color), P(dx) - s, P(dy) - s * 0.65, s * 2, s * 1.3);
    }
    // Reflet qui passe (la boule tourne).
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    const sweep = ((t * 0.45) % 1) * (r * 3) - r * 1.5;
    ctx.globalAlpha = 0.35;
    ctx.drawImage(look.band, x + sweep - r * 0.4, y - r, r * 0.8, r * 2);
    ctx.restore();
    GLINTS.forEach(([gx, gy], i) => {
      const shine = Math.max(0, Math.sin(t * 3.1 + i * 1.9)) ** 6;
      if (shine < 0.02) return;
      const s = 14 * (0.6 + shine * 0.6);
      ctx.globalAlpha = shine;
      ctx.drawImage(look.star, P(BALL.x + gx) - s / 2, P(BALL.y + gy) - s / 2, s, s);
    });
    ctx.restore();
  }

  // Bandeau lumineux sous l'écran : le titre qui passe, en LED.
  const TICKER = { x: P(725), y: P(459), w: P(279), h: P(29) };
  let tickerText = { title: "", canvas: null };
  function tickerSprite(title) {
    if (tickerText.title === title) return tickerText.canvas;
    const measure = document.createElement("canvas").getContext("2d");
    const font = `600 ${Math.round(TICKER.h * 0.62)}px ${SIGN}`;
    measure.font = font;
    const width = Math.ceil(measure.measureText(title).width) + 8;
    const canvas = sprite(width, TICKER.h, (c) => {
      c.font = font;
      c.textBaseline = "middle";
      c.fillStyle = "#ffb3e0";
      c.shadowColor = "#ff2e9a";
      c.shadowBlur = 6;
      c.fillText(title, 4, TICKER.h / 2 + 1);
      c.shadowBlur = 0;
      c.fillStyle = "#fff0f8";
      c.fillText(title, 4, TICKER.h / 2 + 1);
    }, 3);
    tickerText = { title, canvas, width };
    return canvas;
  }

  function ticker(ctx, look, t) {
    const title = `♪  ${window.WorldScreen?.nowPlaying(t) || "KAFBOÎTE"}   ★   KAFBOÎTE   ★   `;
    const canvas = tickerSprite(title);
    const { width } = tickerText;
    const { x, y, w, h } = TICKER;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const offset = (t * 38) % width;
    for (let px = x - offset; px < x + w; px += width) ctx.drawImage(canvas, px, y, width, h);
    ctx.drawImage(look.led, x, y, w, h);
    ctx.restore();
  }

  Maps.define({
    id: "boite",
    name: "La Kafboîte",
    indoor: true,
    art: { salle: "/assets/monde/kafboite/salle.webp?v=1" },
    spawn: { x: P(300), y: FLOOR, d: 1 },
    surfaces,
    screen: SCREEN,
    // Le KafBar : on commande devant le comptoir ou sur un tabouret ; le verre glisse depuis la tireuse.
    bar: { x1: P(1215), x2: W, top: P(605), tap: P(TAP), nozzle: P(588), slide: [P(1225), P(1655)] },
    // La cabine du DJ : devant ou sur l'estrade, on lance confettis, fumée ou lasers.
    dj: { x1: P(700), x2: P(1023), floor: FLOOR },
    exits: [
      { to: "kafville", door: { x: DOOR.x - P(20), w: P(110), y: DOOR.y }, spawn: { x: 1166, y: 508, d: -1 } },
      { side: "right", to: "vieilleboite", spawn: { x: 150, y: 600, d: 1 } },
    ],
    paintSky,
    animate,
    // Chaque perso est repeint sous les lumières de la salle (piste, projecteurs, bar), voir lightPerson.
    lightPerson,
  });
})();
