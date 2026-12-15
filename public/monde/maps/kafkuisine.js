/* La Kafkuisine — la deuxième pièce de l'Appartakaf, à droite du Kafkanap. Le décor est la vraie photo
   de la cuisine de Kafkalino, prise sur son stream, laissée telle quelle : on la recadre seulement pour
   faire sortir l'interface du stream (pseudo, SUBGOAL) par le haut. Les persos y sont minuscules et
   tout ce qu'on voit se piétine.
   Chemins : carrelage → paniers du chariot → poignée → couvercle de la poubelle (ou d'un bond sur sa
   pédale) → radiateur → rebord de la fenêtre de toit → son cadre, d'où l'on saute dehors, sur le
   chemin de ronde du château ; radiateur → sac de courses → plan de travail. Le plan de travail se
   gagne aussi en grimpant au torchon (↑, et ↓ pour en redescendre) : égouttoir → manche de la poêle
   → saladiers ; évier → planche à découper → cafetière → blender → hotte ; planche → bord du plan
   de travail → plaques de cuisson. Bord gauche : le Kafkanap.
   Ce qui sert : ↓ devant le ventilateur, le chariot ou la poubelle, et sur les plaques ; s'asseoir
   (↓) dans l'évier fait couler le robinet ; sur la cafetière, elle se lance et la carte du Kafkafé
   s'ouvre (café ou soupe) ; sur le blender, il tourne ; sur la hotte, elle s'allume. Le robinet
   goutte tout seul. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const { W, H } = Maps;
  const A = window.Appartakaf;
  const { TAU } = A;

  // La photo fait 1920 × 1080. On en garde une bande 16:9 sous l'interface du stream (y ≥ 120),
  // ramenée à la carte : 1 px de carte = 4/3 px de photo. Les positions ci-dessous sont en px de carte.
  const CROP = { x: 0, y: 120, w: (960 * 16) / 9, h: 960 };
  const photo = () => Maps.kafkuisine?.img?.photo;

  // Une ligne brisée (de gauche à droite) → ses segments de surface.
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1, y1, x2, y2, ...extra };
  });

  // ---------- Géométrie ----------

  const FLOOR = 655;
  // Le carrelage s'arrête aux meubles bas : un mur invisible (un sol plein étroit, plus haut que le
  // sommet d'un saut) empêche de passer de là sur les plaques. Il reste sous le plan de travail, qu'on
  // gagne par le torchon. Derrière lui, au niveau des plaques, un sol rattrape ceux qui en tombent.
  const WALL = { x: 700, top: 470 };
  const HOB = 652;

  const floor = { x1: -40, x2: WALL.x, y1: FLOOR, y2: FLOOR, solid: true };
  const hobLane = { x1: WALL.x + 2, x2: W + 40, y1: HOB, y2: HOB, solid: true };
  const pedal = { x1: 362, x2: 382, y1: 599, y2: 599, bounce: 1180 };
  const sinkSeat = { x1: 694, x2: 888, y1: 425, y2: 425, seat: true };
  const coffeeSeat = { x1: 898, x2: 946, y1: 312, y2: 312, seat: true };
  const soupSeats = path([[948, 326], [1030, 321]], { seat: true });
  const hoodSeats = path([[896, 178], [W + 40, 312]], { seat: true });

  const surfaces = [
    floor,
    { x1: WALL.x, x2: WALL.x + 2, y1: WALL.top, y2: WALL.top, solid: true },
    hobLane,
    // Le ventilateur.
    { x1: 22, x2: 78, y1: 451, y2: 451 },
    // Le chariot : trois paniers, le saladier du haut, la râpe et la poignée en bois.
    ...path([[115, 607], [275, 595]]),
    ...path([[105, 515], [260, 500]]),
    ...path([[90, 422], [250, 407]]),
    ...path([[95, 362], [190, 355]]),
    { x1: 196, x2: 242, y1: 372, y2: 372 },
    ...path([[85, 346], [243, 332]]),
    // La poubelle : couvercle bombé, et sa pédale qui fait rebondir jusque dessus.
    ...path([[280, 385], [305, 368], [330, 362], [355, 366], [383, 384]]),
    pedal,
    // Le radiateur, puis le sac de courses dans la caisse bleue.
    { x1: 386, x2: 495, y1: 348, y2: 348 },
    ...path([[468, 430], [572, 425]]),
    // La fenêtre de toit : le rebord de l'embrasure (on peut s'y asseoir), puis le bas du cadre.
    { x1: 262, x2: 510, y1: 262, y2: 262, seat: true },
    ...path([[262, 172], [490, 170]]),
    // Le plan de travail devant l'égouttoir, le manche de la poêle, les deux saladiers.
    { x1: 552, x2: 692, y1: 333, y2: 333 },
    ...path([[548, 273], [615, 272]]),
    ...path([[722, 232], [745, 219], [765, 216], [788, 222]]),
    ...path([[612, 152], [638, 139], [665, 134], [690, 137], [712, 150]]),
    // Le fond de l'évier (on s'y assoit), la planche à découper (son bord du fond, puis celui de droite
    // qui descend).
    sinkSeat,
    ...path([[707, 452], [860, 437], [968, 553]]),
    // La cafetière, le couvercle du blender, la hotte : on s'assoit dessus.
    coffeeSeat,
    ...soupSeats,
    ...hoodSeats,
    // Le plan de travail sous le blender, puis son bord le long du mur jusqu'au-dessus des plaques.
    ...path([[972, 522], [1095, 522], [1225, 622]]),
  ];

  // Le torchon pendu au tiroir : on y grimpe (↑) jusqu'au plan de travail. Le haut de la zone est 3 px
  // sous le plan de travail : ↓ là-haut fait passer à travers, et l'on se raccroche au torchon.
  const climbs = [{ x1: 628, x2: 678, y1: 336, y2: FLOOR + 2 }];

  // ---------- Les objets ----------

  const notes = A.bubbles();
  const watch = A.watcher();
  const binSurprise = { at: -99, seed: 0 };
  let sinkDuo = false;
  // Un bruit qui revient tant que l'objet tourne : le premier tout de suite, puis tous les « every ».
  const loop = (state, name, x, y, vol, every, t) => {
    if (t < state.next) return;
    state.next = t + every;
    A.sfx(name, x, y, vol);
  };

  // La poubelle : sa pédale (d'un bond) ou ↓ devant soulève le couvercle, qui retombe : « clong ».
  const BIN = {
    lid: [[274, 396], [279, 383], [304, 364], [330, 357], [356, 361], [385, 380], [394, 394], [394, 424], [274, 424]],
    hinge: [394, 424],
    mouth: { x: 334, y: 417, rx: 59, ry: 8 },
  };
  const bin = { at: -99, closed: true };

  function openBin(t) {
    if (t - bin.at < 1.3) bin.at = t - 0.1;
    else {
      bin.at = t;
      A.sfx("thunk", 334, 400, 0.4);
    }
    bin.closed = false;
  }

  function drawBin(ctx, t, image) {
    const a = t - bin.at;
    if (!bin.closed && a >= 1.45) {
      bin.closed = true;
      A.sfx("clong", 334, 400);
    }
    const open = a < 0 ? 0 : a < 0.1 ? a / 0.1 : a < 1.3 ? 1 : Math.max(0, 1 - (a - 1.3) / 0.15);
    if (!open || !image) return;
    ctx.save();
    // L'intérieur, sombre, sous le couvercle levé.
    ctx.beginPath();
    ctx.ellipse(BIN.mouth.x, BIN.mouth.y, BIN.mouth.rx, BIN.mouth.ry * open, 0, 0, TAU);
    ctx.fillStyle = "#1c1a19";
    ctx.fill();
    const [hx, hy] = BIN.hinge;
    ctx.translate(hx, hy - 22 * open);
    ctx.rotate(-0.16 * open);
    ctx.translate(-hx, -hy);
    ctx.beginPath();
    BIN.lid.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    A.patch(ctx, image, CROP, 272, 352, 124, 74);
    ctx.restore();
  }

  // Le chariot : ↓ devant le fait trembler, et tout ce qu'il porte tinte.
  const CART = { x: 82, y: 322, w: 202, h: 326 };
  let cartAt = -99;

  function rattle(t) {
    if (t - cartAt < 0.5) return;
    cartAt = t;
    A.sfx("clink", 180, 480);
  }

  function drawCart(ctx, t, image) {
    const a = t - cartAt;
    if (a < 0 || a > 0.6 || !image) return;
    const shake = Math.sin(a * 70) * 2.2 * (1 - a / 0.6);
    A.patch(ctx, image, CROP, CART.x, CART.y, CART.w, CART.h, CART.x + shake, CART.y);
  }

  // Le ventilateur : ↓ devant l'allume (trente secondes) ou l'éteint ; il vibre et souffle vers la droite.
  const FAN = { x: 8, y: 438, w: 78, h: 80, head: [46, 478] };
  const fan = { until: -99, next: 0 };

  function toggleFan(t) {
    fan.until = t < fan.until ? t : t + 30;
    fan.next = t;
    A.sfx("pop", FAN.head[0], FAN.head[1], 0.6);
  }

  function drawFan(ctx, t, image) {
    if (t >= fan.until || !image) return;
    loop(fan, "whoosh", FAN.head[0], FAN.head[1], 0.25, 1.6, t);
    A.patch(ctx, image, CROP, FAN.x, FAN.y, FAN.w, FAN.h, FAN.x + Math.sin(t * 90) * 0.8, FAN.y);
  }

  function drawWind(ctx, t) {
    if (t >= fan.until) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const p = (t * 1.1 + i / 7) % 1;
      const x = 88 + p * 300;
      const y = 470 + Math.sin(i * 2.1) * 30 + Math.sin(p * 6 + i) * 6;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55;
      ctx.strokeStyle = "#f4fbff";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 22, y - 6, x + 44, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Le robinet : il coule tant que quelqu'un est assis dans l'évier ; sinon il goutte, de temps en temps.
  const TAP = { x: 802, y: 343, bottom: 427 };
  const tap = { next: 0, running: false };
  const DRIP = 4.7;

  function drawTap(ctx, t, running) {
    if (running) {
      if (!tap.running) tap.next = t;
      loop(tap, "pour", TAP.x, TAP.y, 0.45, 0.85, t);
      ctx.save();
      const wobble = Math.sin(t * 31) * 0.6;
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = "rgba(214, 236, 255, 1)";
      ctx.fillRect(TAP.x - 2.5 + wobble, TAP.y, 5, TAP.bottom - TAP.y);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 4; i += 1) {
        const y = TAP.y + (((t * 260 + i * 23) % (TAP.bottom - TAP.y)));
        ctx.fillRect(TAP.x - 1 + wobble, y, 2, 7);
      }
      // L'eau qui rejaillit au fond de l'évier.
      for (let i = 0; i < 6; i += 1) {
        const p = (t * 2.4 + i / 6) % 1;
        const side = i % 2 ? 1 : -1;
        ctx.globalAlpha = (1 - p) * 0.8;
        ctx.beginPath();
        ctx.arc(TAP.x + side * (4 + p * 16 + i), TAP.bottom - 2 - Math.sin(p * Math.PI) * 10, 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Une goutte se forme, tombe, fait « ploc » (le même rythme chez tout le monde).
      const k = t % DRIP;
      const last = t - k;
      ctx.save();
      ctx.fillStyle = "rgba(225, 242, 255, .85)";
      if (k < 0.6) {
        ctx.beginPath();
        ctx.arc(TAP.x, TAP.y + 1, 1 + 1.6 * (k / 0.6), 0, TAU);
        ctx.fill();
      } else if (k < 0.85) {
        const f = (k - 0.6) / 0.25;
        ctx.beginPath();
        ctx.ellipse(TAP.x, TAP.y + f * f * (TAP.bottom - TAP.y), 2, 3, 0, 0, TAU);
        ctx.fill();
      } else if (k < 1.4) {
        const f = (k - 0.85) / 0.55;
        ctx.globalAlpha = 1 - f;
        ctx.strokeStyle = "rgba(225, 242, 255, .9)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(TAP.x, TAP.bottom, 3 + f * 14, 1 + f * 3, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      if (k >= 0.85 && tap.drip !== last) {
        tap.drip = last;
        A.sfx("plop", TAP.x, TAP.bottom, 0.18);
      }
    }
    tap.running = running;
  }

  // La cafetière : quelqu'un s'assoit dessus, elle gargouille et fume (la vapeur passe devant lui, sur
  // le bord gauche du couvercle).
  const COFFEE = { x: 921, y: 302, steam: 904 };
  const coffee = { next: 0, running: false };

  function runCoffee(t, running) {
    if (!running) {
      coffee.running = false;
      return;
    }
    if (!coffee.running) {
      coffee.running = true;
      coffee.next = t + 1;
      A.sfx("pour", COFFEE.x, COFFEE.y, 0.5);
    }
    loop(coffee, "steam", COFFEE.x, COFFEE.y, 0.3, 2.4, t);
  }

  function steam(ctx, t, x, y) {
    ctx.save();
    for (let i = 0; i < 5; i += 1) {
      const p = (t * 0.55 + i / 5) % 1;
      const r = 6 + p * 16;
      const px = x + Math.sin(p * 5 + i * 1.7) * 8;
      const py = y - 8 - p * 80;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.42 * (1 - p)})`);
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // Le blender à soupe : quelqu'un s'assoit sur son couvercle, il tourne (il tremble et vrombit).
  const SOUP = { x: 936, y: 290, w: 134, h: 240, mid: [1003, 420] };
  const soup = { next: 0, running: false };

  function drawSoup(ctx, t, running, image) {
    if (!running || !image) {
      soup.running = false;
      return;
    }
    if (!soup.running) {
      soup.running = true;
      soup.next = t;
    }
    loop(soup, "buzzer", SOUP.mid[0], SOUP.mid[1], 0.3, 0.5, t);
    A.patch(ctx, image, CROP, SOUP.x, SOUP.y, SOUP.w, SOUP.h, SOUP.x + Math.sin(t * 97) * 1.3, SOUP.y + Math.cos(t * 83) * 0.8);
  }

  function drawSoupLines(ctx, t, running) {
    if (!running) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, .7)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        const x = SOUP.mid[0] + side * (78 + i * 7);
        const y = 370 + i * 30 + Math.sin(t * 40 + i) * 2;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 25 + i * 2);
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.quadraticCurveTo(x + side * 4, y, x, y + 7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // La hotte : quelqu'un s'assoit dessus, elle s'allume (lumière sur le plan de travail) et souffle.
  const hood = { next: 0, level: 0, running: false };
  const HOOD_LIGHT = [[905, 232], [1270, 404], [1280, 720], [850, 720]];

  function drawHood(ctx, t, running) {
    if (running) {
      if (!hood.running) hood.next = t;
      loop(hood, "whoosh", 1090, 300, 0.2, 0.75, t);
    }
    hood.running = running;
    if (hood.level < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createLinearGradient(0, 240, 0, 720);
    g.addColorStop(0, `rgba(255, 244, 214, ${0.34 * hood.level})`);
    g.addColorStop(1, `rgba(255, 244, 214, ${0.06 * hood.level})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    HOOD_LIGHT.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    // Les ampoules sous la hotte.
    ctx.strokeStyle = `rgba(255, 250, 230, ${0.85 * hood.level})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = "rgba(255, 240, 200, .9)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(990, 276);
    ctx.lineTo(1200, 375);
    ctx.stroke();
    ctx.restore();
  }

  // Les plaques : ↓ dessus les allume (vingt secondes) ou les éteint ; elles rougissent, et ça grésille.
  // Les foyers suivent les cercles imprimés sur le verre, mesurés sur la photo (en perspective, donc
  // des ellipses penchées) ; le troisième est coupé par le bas de l'image.
  const ZONES = [
    { x: 967, y: 641, rx: 65, ry: 36, tilt: 0.24 },
    { x: 1091, y: 615, rx: 64, ry: 33, tilt: 0.21 },
    { x: 1200, y: 735, rx: 66, ry: 38, tilt: 0.21 },
  ];
  const hob = { until: -99, level: 0 };
  const onHob = (body) => body.ground === hobLane && body.x >= 820;

  function toggleHob(t) {
    hob.until = t < hob.until ? t : t + 20;
    if (t < hob.until) A.sfx("steam", 1020, 630, 0.6);
  }

  // Le rouge du verre chauffé, puis la spirale de la résistance, à peine plus vive, et la lueur autour.
  function drawHob(ctx, t) {
    if (hob.level < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const [i, z] of ZONES.entries()) {
      const k = hob.level * (0.92 + 0.08 * Math.sin(t * 2.2 + i * 2));
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.tilt);
      ctx.scale(1, z.ry / z.rx);
      const around = ctx.createRadialGradient(0, 0, z.rx * 0.8, 0, 0, z.rx * 1.4);
      around.addColorStop(0, `rgba(255, 50, 15, ${0.16 * k})`);
      around.addColorStop(1, "rgba(255, 40, 10, 0)");
      ctx.fillStyle = around;
      ctx.fillRect(-z.rx * 1.4, -z.rx * 1.4, z.rx * 2.8, z.rx * 2.8);
      const heat = ctx.createRadialGradient(0, 0, 0, 0, 0, z.rx);
      heat.addColorStop(0, `rgba(255, 70, 20, ${0.5 * k})`);
      heat.addColorStop(0.55, `rgba(255, 55, 12, ${0.72 * k})`);
      heat.addColorStop(0.9, `rgba(240, 40, 8, ${0.6 * k})`);
      heat.addColorStop(1, "rgba(220, 30, 0, 0)");
      ctx.fillStyle = heat;
      ctx.fillRect(-z.rx, -z.rx, z.rx * 2, z.rx * 2);
      ctx.strokeStyle = `rgba(255, 135, 60, ${0.2 * k})`;
      ctx.lineWidth = 3;
      for (const r of [0.2, 0.38, 0.56, 0.74]) {
        ctx.beginPath();
        ctx.arc(0, 0, z.rx * r, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ↓ debout devant un objet : ce qu'il fait, ou null.
  function useAt(body) {
    if (body.ground === floor) {
      if (body.x <= 90) return toggleFan;
      if (body.x >= 95 && body.x <= 274) return rattle;
      if (body.x >= 282 && body.x <= 392) return openBin;
    }
    if (onHob(body)) return toggleHob;
    return null;
  }

  // ---------- Le soir ----------
  // La cuisine s'assombrit avec l'heure ; la hotte et les plaques y font des trous de lumière.
  const veil = A.veil();

  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    watch(crowd, {
      down: (person) => {
        const use=useAt(person.body);
        use?.(t);
        if(use===toggleFan&&t<fan.until)window.KafRecits?.cue("kafkuisine","vent",person);
      },
      bounce: (person) => {
        const body = person.body;
        if (body.x >= pedal.x1 - 8 && body.x <= pedal.x2 + 8 && body.y > 540) {
          openBin(t);
          binSurprise.at = t;
          binSurprise.seed = String(person.id || "cuisine").length;
        }
      },
      land: (person, ground) => {
        if (t < hob.until && onHob(person.body)) {
          notes.say(`aie-${person.id}`, person.body.x, person.body.y - 70, "Aïe ! Ça brûle !", t, { dur: 1.6 });
          A.sfx("gasp", person.body.x, person.body.y, 0.7);
        }
      },
    });
    const hoodOn = A.seated(crowd, hoodSeats);
    const ease = 1 - Math.exp(-dt * 6);
    hood.level += ((hoodOn ? 1 : 0) - hood.level) * ease;
    hob.level += ((t < hob.until ? 1 : 0) - hob.level) * (1 - Math.exp(-dt * 1.8));

    const image = photo();
    const soupOn = A.seated(crowd, soupSeats);
    drawCart(ctx, t, image);
    drawFan(ctx, t, image);
    drawBin(ctx, t, image);
    drawBinSurprise(ctx, t);
    drawSoup(ctx, t, soupOn, image);

    // L'éclairage de nuit n'arrive qu'à minuit ; avant, la pièce garde sa lumière.
    const dark = window.WorldSky?.deepNight?.() ?? 0;
    veil(ctx, "#0f0e18", 0.55 * dark, [
      { x: 1080, y: 520, r: 380, k: 0.85 * hood.level },
      { x: 1080, y: 650, r: 270, k: 0.5 * hob.level },
    ]);
    drawHood(ctx, t, hoodOn);
    drawHob(ctx, t);
    drawTap(ctx, t, A.seated(crowd, [sinkSeat]));
    runCoffee(t, A.seated(crowd, [coffeeSeat]));
    drawSoupLines(ctx, t, soupOn);
    tasteAroma(ctx, t, crowd);
    sinkSplash(ctx, t, crowd);
    drawWind(ctx, t);
  }

  // Le bond sur la pédale expulse une chaussette qui fait un petit vol plané hors de la poubelle.
  function drawBinSurprise(ctx, t) {
    if (!Maps.desktop) return;
    const age = t - binSurprise.at;
    if (age < 0 || age > 1.25) return;
    const k = age / 1.25;
    const x = BIN.mouth.x + Math.sin(age * 5 + binSurprise.seed) * 28;
    const y = BIN.mouth.y - 12 - Math.sin(k * Math.PI) * 76;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
    ctx.translate(x, y);
    ctx.rotate(Math.sin(age * 9 + binSurprise.seed) * 0.55);
    ctx.fillStyle = "#f1e8d8";
    ctx.strokeStyle = "#55475a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -13); ctx.lineTo(7, -13); ctx.lineTo(7, 4); ctx.lineTo(16, 8);
    ctx.quadraticCurveTo(20, 17, 9, 18); ctx.lineTo(-8, 14); ctx.lineTo(-9, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // À deux dans l'évier, le robinet fait une petite couronne d'éclaboussures.
  function sinkSplash(ctx, t, crowd) {
    if (!Maps.desktop) return;
    const duo = crowd.filter((p) => p.body.sit && p.body.ground === sinkSeat).length >= 2;
    sinkDuo = duo;
    if (!duo) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 7; i += 1) {
      const phase = (t * 1.7 + i / 7) % 1;
      const side = i % 2 ? 1 : -1;
      const x = TAP.x + side * (18 + phase * 54);
      const y = TAP.bottom - 5 - Math.sin(phase * Math.PI) * (18 + (i % 3) * 4);
      ctx.globalAlpha = (1 - phase) * 0.72;
      ctx.fillStyle = i % 2 ? "#d8f6ff" : "#8de8ff";
      ctx.beginPath(); ctx.ellipse(x, y, 2 + phase * 2, 4 + phase * 3, side * 0.35, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // Dans l'appli, le blender embaume doucement la pièce quand quelqu'un s'y installe.
  function tasteAroma(ctx, t, crowd) {
    if (!Maps.desktop) return;
    const cooks = crowd.filter((p) => soupSeats.includes(p.body.ground)).length;
    if (!cooks) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let i = 0; i < Math.min(cooks + 1, 3); i += 1) {
      const x = SOUP.mid[0] - 18 + i * 18;
      const drift = Math.sin(t * 1.7 + i * 2) * 7;
      const rise = (t * 22 + i * 29) % 54;
      ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 2 + i);
      ctx.strokeStyle = i % 2 ? "#ffd895" : "#d4f4ff";
      ctx.beginPath();
      ctx.moveTo(x, SOUP.y + 16 - rise);
      ctx.bezierCurveTo(x + drift - 10, SOUP.y + 4 - rise, x + drift + 10, SOUP.y - 8 - rise, x + drift, SOUP.y - 20 - rise);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Devant les persos : la vapeur de la cafetière, les bulles, et les flèches au-dessus de ma tête.
  const SEATS = [sinkSeat, coffeeSeat, ...soupSeats, ...hoodSeats];
  function animateFront(ctx, t, crowd) {
    if (coffee.running) steam(ctx, t, COFFEE.steam, COFFEE.y);
    notes.draw(ctx, t);
    A.hints(ctx, t, crowd, climbs, (me) => Boolean(useAt(me.body)) || SEATS.includes(me.body.ground));
  }

  // ---------- Décor ----------

  function paintSky(ctx) {
    const image = photo();
    if (!image) {
      ctx.fillStyle = "#3a3d38";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, W, H);
  }

  Maps.define({
    id: "kafkuisine",
    sceneTap: (p, t) => t < fan.until && p.body.sit && p.body.ground === sinkSeat,
    name: "La Kafkuisine",
    indoor: true,
    art: { photo: "/assets/monde/appartakaf/kafkuisine.webp?v=1" },
    spawn: { x: 40, y: FLOOR, d: 1 },
    surfaces,
    climbs,
    // Le Kafkafé : assis sur la cafetière (↓), on commande un café ou une soupe ; la tasse part du bec.
    bar: { x1: 898, x2: 946, top: 300, tap: 922, slide: [898, 946], menu: "kafkafe" },
    exits: [
      { side: "left", to: "kafkanap", spawn: { x: 1240, y: 690, d: -1 } },
      // D'un saut depuis le cadre de la fenêtre de toit : dehors, par la trappe du chemin de ronde.
      { side: "top", x1: 262, x2: 490, y: 50, to: "kafville", spawn: { x: 253, y: 275, d: -1 } },
    ],
    paintSky,
    animate,
    animateFront,
  });
})();
