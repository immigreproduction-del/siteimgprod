/* Le Kafkanap — la première pièce de l'Appartakaf, dans le château du Bon Roi (on y entre par la
   grande porte de Kafville). Le décor est la vraie photo du canapé de Kafkalino, prise sur son stream,
   laissée telle quelle : on la recadre seulement pour faire sortir l'interface du stream (pseudo,
   SUBGOAL) par le haut. Les persos y sont minuscules et tout ce qu'on voit se piétine.
   Chemins : assise (↓ pour s'asseoir) → on grimpe aux coussins (↑, et ↓ pour en redescendre) ; le
   coussin rayé de gauche et le gros velours rouge de droite font rebondir jusqu'au dossier → clap
   (↓ pour s'y asseoir : il claque) ; coin du dossier → lampe boule (↓ dessus : on l'allume ou
   l'éteint) ; dossier → accoudoir droit → parquet.
   Ce qui vit : la LED derrière le canapé change lentement de couleur ; le soir, la pièce s'assombrit
   et la lampe s'allume toute seule. Bord gauche : Kafville ; bord droit : la Kafkuisine ; ↓ sur le
   parquet, juste avant : le Kafsetup. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const { W, H } = Maps;
  const A = window.Appartakaf;
  const { TAU } = A;

  // La photo fait 1920 × 1080. On en garde une bande 16:9 sous l'interface du stream (y ≥ 120),
  // ramenée à la carte : 1 px de carte = 4/3 px de photo. Les positions ci-dessous sont en px de carte.
  const CROP = { x: 106, y: 120, w: (960 * 16) / 9, h: 960 };
  const photo = () => Maps.kafkanap?.img?.photo;

  // Une ligne brisée (de gauche à droite) → ses segments de surface.
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1, y1, x2, y2, ...extra };
  });

  // Le haut de la lampe boule : un arc du bord de son verre, mesuré sur la photo (une ellipse, coupée à
  // droite par l'image). L'ampoule est dedans.
  const LAMP = { x: 1243, y: 347, rx: 146, ry: 130 };
  const BULB = { x: 1232, y: 388 };
  const lampTop = [1112, 1122, 1135, 1150, 1170, 1195, 1220, 1243, 1270, 1300]
    .map((x) => [x, Math.round(LAMP.y - LAMP.ry * Math.sqrt(1 - ((x - LAMP.x) / LAMP.rx) ** 2))]);

  // ---------- Géométrie ----------

  // Les coussins qui font rebondir : on y retombe et on repart vers le dossier (plus haut en tenant le saut).
  const BOUNCE = 900;
  const clapSeat = { x1: 795, x2: 962, y1: 131, y2: 131, seat: true };
  const lampSeats = path(lampTop, { seat: true });

  const surfaces = [
    // L'assise, qui suit la courbe du canapé, puis le parquet à droite derrière l'accoudoir.
    ...path([[-40, 668], [150, 655], [330, 636], [520, 622], [760, 620], [960, 628], [1100, 645]], { solid: true, seat: true }),
    ...path([[1100, 645], [1217, 690], [W + 40, 690]], { solid: true }),
    // Le haut du dossier, son coin arrondi, puis l'arête de l'accoudoir droit jusqu'au-dessus du parquet.
    ...path([[-40, 337], [0, 330], [100, 312], [200, 302], [300, 295], [400, 288], [520, 280], [650, 274],
      [790, 269], [950, 266], [980, 283], [1000, 308], [1015, 345], [1060, 398], [1110, 450], [1160, 515],
      [1195, 580], [1217, 650]]),
    // Coussins de gauche : le velours rouge devant, le rayé derrière (il fait rebondir).
    ...path([[0, 465], [75, 455], [165, 455], [178, 460]]),
    ...path([[150, 421], [210, 415], [260, 402], [272, 400]], { bounce: BOUNCE }),
    // Coussins de droite : le rayé, puis le gros velours rouge (il fait rebondir) qui rejoint l'accoudoir.
    ...path([[655, 363], [700, 368], [790, 383]]),
    ...path([[795, 352], [870, 372], [950, 393], [1058, 396]], { bounce: BOUNCE }),
    // Le clap, debout sur le dossier, et le haut de la lampe : on peut s'y asseoir.
    clapSeat,
    ...lampSeats,
  ];

  // On grimpe aux coussins (↑ devant) : velours rouge à gauche, rayé à droite. Le haut de chaque zone
  // est 3 px sous le dessus du coussin : ↓ là-haut fait passer à travers, et l'on se raccroche.
  const climbs = [
    { x1: 70, x2: 150, y1: 459, y2: 663 },
    { x1: 660, x2: 700, y1: 371, y2: 624 },
  ];

  // ---------- La LED ----------
  // La lueur verte de la LED, derrière le canapé, change lentement de couleur. Une fois la photo
  // chargée, on y repère les pixels teintés par la LED (verts et assez saturés) ; chaque couleur est un
  // calque de ces pixels, teinte tournée et même lumière, qu'on fond dans le suivant. La couleur suit
  // l'heure commune : tout le monde voit la même.
  const LED = { x: 0, y: 0, w: 720, h: 345, hue: 135 };
  const LED_SHIFTS = [0, 50, 95, 140, 180, 220, 255];   // vert, cyan, bleu, violet, rose, rouge, orange
  const LED_HOLD = 9;
  const LED_FADE = 6;
  const led = { pixels: null, layers: new Map() };

  function hsv(h, s, v) {
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    };
    return [f(5), f(3), f(1)];
  }

  function ledPixels() {
    if (led.pixels) return led.pixels;
    const image = photo();
    if (!image) return null;
    const s = CROP.w / W;
    const width = Math.round(LED.w * s);
    const height = Math.round(LED.h * s);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    c.drawImage(image, CROP.x + LED.x * s, CROP.y + LED.y * s, width, height, 0, 0, width, height);
    const data = c.getImageData(0, 0, width, height).data;
    const count = width * height;
    const hue = new Float32Array(count);
    const sat = new Float32Array(count);
    const val = new Float32Array(count);
    const weight = new Float32Array(count);
    const smooth = (a, b, x) => {
      const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    for (let i = 0; i < count; i += 1) {
      const r = data[i * 4] / 255;
      const g = data[i * 4 + 1] / 255;
      const b = data[i * 4 + 2] / 255;
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      if (!d || !max) continue;
      let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
      const away = Math.abs(((h - LED.hue + 540) % 360) - 180);
      const w = smooth(85, 55, away) * smooth(0.1, 0.3, d / max);
      if (!w) continue;
      hue[i] = h;
      sat[i] = d / max;
      val[i] = max;
      weight[i] = w;
    }
    led.pixels = { width, height, hue, sat, val, weight };
    return led.pixels;
  }

  // Le calque d'une couleur (null pour le vert d'origine : la photo elle-même).
  function ledLayer(shift) {
    if (!shift) return null;
    if (led.layers.has(shift)) return led.layers.get(shift);
    const px = ledPixels();
    if (!px) return null;
    const canvas = document.createElement("canvas");
    canvas.width = px.width;
    canvas.height = px.height;
    const c = canvas.getContext("2d");
    const out = c.createImageData(px.width, px.height);
    for (let i = 0; i < px.weight.length; i += 1) {
      if (!px.weight[i]) continue;
      const [r, g, b] = hsv((px.hue[i] + shift) % 360, px.sat[i], px.val[i]);
      out.data[i * 4] = r * 255;
      out.data[i * 4 + 1] = g * 255;
      out.data[i * 4 + 2] = b * 255;
      out.data[i * 4 + 3] = px.weight[i] * 255;
    }
    c.putImageData(out, 0, 0);
    led.layers.set(shift, canvas);
    return canvas;
  }

  // Où en est la LED : la couleur d'avant, celle d'après, et le fondu entre les deux (0 → 1).
  function ledNow(t) {
    const period = LED_HOLD + LED_FADE;
    const step = Math.floor(t / period);
    const into = t - step * period;
    const k = Math.max(0, (into - LED_HOLD) / LED_FADE);
    const n = LED_SHIFTS.length;
    return { from: LED_SHIFTS[((step % n) + n) % n], to: LED_SHIFTS[(((step + 1) % n) + n) % n], f: k * k * (3 - 2 * k) };
  }

  function drawLed(ctx, t) {
    const { from, to, f } = ledNow(t);
    const a = ledLayer(from);
    const b = f > 0 ? ledLayer(to) : null;
    ctx.save();
    if (a) {
      ctx.globalAlpha = b || f === 0 ? 1 : 1 - f;
      ctx.drawImage(a, LED.x, LED.y, LED.w, LED.h);
    }
    if (b) {
      ctx.globalAlpha = f;
      ctx.drawImage(b, LED.x, LED.y, LED.w, LED.h);
    }
    ctx.restore();
  }

  // La couleur de la LED en ce moment, pour sa lueur du soir.
  function ledColor(t) {
    const { from, to, f } = ledNow(t);
    const a = hsv((LED.hue + from) % 360, 0.85, 1);
    const b = hsv((LED.hue + to) % 360, 0.85, 1);
    return a.map((v, i) => Math.round((v + (b[i] - v) * f) * 255));
  }

  // ---------- Le clap ----------
  // Quand on atterrit ou s'assoit dessus, sa barre s'ouvre (elle pivote autour de sa charnière, à
  // gauche) puis claque : « Action ! ».
  const CLAP = { x: 795, y: 126, w: 170, h: 28, hinge: [799, 154] };
  const clap = { at: -99, sounded: true };
  const clapper = { id: null, at: -99 };
  const cushionPuffs = [];
  let retakeAt = -99;
  let coupleWasHere = false;
  let coupleAt = -99;

  function clapIt(t, person) {
    if (person && clapper.id !== person.id && t - clapper.at >= 0 && t - clapper.at < 2.2) retakeAt = t;
    if (person) Object.assign(clapper, { id: person.id, at: t });
    if (t - clap.at < 0.8) return;
    clap.at = t;
    window.KafRecits?.cue("kafkanap","clap",person);
    clap.sounded = false;
  }

  function clapAngle(a) {
    if (a < 0 || a > 0.42) return 0;
    if (a < 0.1) return -0.34 * (a / 0.1);
    if (a < 0.16) return -0.34;
    if (a < 0.21) return -0.34 * (1 - (a - 0.16) / 0.05);
    return -0.05 * Math.sin(((a - 0.21) / 0.21) * Math.PI);
  }

  function drawClap(ctx, t) {
    const a = t - clap.at;
    if (!clap.sounded && a >= 0.21) {
      clap.sounded = true;
      A.sfx("thunk", 880, 140);
      notes.say("clap", 1022, 176, "Action !", t, { big: true, dur: 1.6 });
    }
    const angle = clapAngle(a);
    const image = photo();
    if (!angle || !image) return;
    ctx.save();
    // Là où était la barre : le mur juste au-dessus, étiré.
    A.patch(ctx, image, CROP, CLAP.x, CLAP.y - 26, CLAP.w, 26, CLAP.x, CLAP.y, CLAP.w, CLAP.h);
    const [hx, hy] = CLAP.hinge;
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    A.patch(ctx, image, CROP, CLAP.x, CLAP.y, CLAP.w, CLAP.h, CLAP.x - hx, CLAP.y - hy);
    ctx.restore();
  }

  // ---------- La lampe ----------
  // Allumée le soir, éteinte le jour. S'asseoir dessus l'allume ou l'éteint (pour cinq minutes, puis
  // elle revient à l'heure).
  const lamp = { flip: false, until: 0, level: 0 };
  const lampOn = (t) => (A.night() > 0.3) !== (lamp.flip && t < lamp.until);

  function toggleLamp(t) {
    lamp.flip = t < lamp.until ? !lamp.flip : true;
    lamp.until = t + 300;
    A.sfx("pop", LAMP.x, LAMP.y);
  }

  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.25, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.25, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  }

  function drawLamp(ctx, level, dark) {
    if (level < 0.01) return;
    const image = photo();
    ctx.save();
    // La lumière sur le mur, le canapé et le guéridon (surtout le soir).
    ctx.globalCompositeOperation = "screen";
    const reach = 400;
    const halo = ctx.createRadialGradient(BULB.x, BULB.y, 40, BULB.x, BULB.y, reach);
    halo.addColorStop(0, `rgba(255, 170, 80, ${(0.14 + 0.3 * dark) * level})`);
    halo.addColorStop(1, "rgba(255, 140, 40, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(BULB.x - reach, BULB.y - reach, reach * 2, reach * 2);
    // Le verre, exactement à sa place : la photo sans le voile du soir, éclairée de l'intérieur (ses
    // reflets restent visibles).
    ctx.globalCompositeOperation = "source-over";
    ctx.beginPath();
    ctx.ellipse(LAMP.x, LAMP.y, LAMP.rx, LAMP.ry, 0, 0, TAU);
    ctx.clip();
    if (image) {
      ctx.globalAlpha = level;
      A.patch(ctx, image, CROP, LAMP.x - LAMP.rx, LAMP.y - LAMP.ry, W - LAMP.x + LAMP.rx, LAMP.ry * 2);
      ctx.globalAlpha = 1;
    }
    const size = LAMP.rx * 1.25;
    const left = BULB.x - size;
    const top = BULB.y - size;
    ctx.globalCompositeOperation = "color-dodge";
    const glass = ctx.createRadialGradient(BULB.x, BULB.y, 0, BULB.x, BULB.y, size);
    glass.addColorStop(0, `rgba(235, 175, 115, ${0.55 * level})`);
    glass.addColorStop(0.45, `rgba(205, 115, 55, ${0.34 * level})`);
    glass.addColorStop(1, `rgba(150, 70, 25, ${0.16 * level})`);
    ctx.fillStyle = glass;
    ctx.fillRect(left, top, size * 2, size * 2);
    // Le cœur de la lumière, autour de l'ampoule.
    ctx.globalCompositeOperation = "screen";
    const core = ctx.createRadialGradient(BULB.x, BULB.y, 0, BULB.x, BULB.y, 85);
    core.addColorStop(0, `rgba(255, 244, 215, ${0.8 * level})`);
    core.addColorStop(0.35, `rgba(255, 215, 140, ${0.32 * level})`);
    core.addColorStop(1, "rgba(255, 190, 90, 0)");
    ctx.fillStyle = core;
    ctx.fillRect(BULB.x - 85, BULB.y - 85, 170, 170);
    ctx.restore();
    // L'ampoule, en forme de cœur.
    ctx.save();
    ctx.globalAlpha = level;
    ctx.shadowColor = "rgba(255, 200, 100, .95)";
    ctx.shadowBlur = 18;
    heart(ctx, BULB.x, BULB.y, 12);
    ctx.fillStyle = "rgba(255, 236, 190, .4)";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "rgba(255, 252, 232, .98)";
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Le soir ----------
  // La pièce s'assombrit avec l'heure ; la LED et la lampe (si elle est allumée) y font des trous de lumière.
  const veil = A.veil();

  function drawEvening(ctx, t, dark) {
    if (dark < 0.01) return;
    veil(ctx, "#120d1c", 0.62 * dark, [
      { x: 250, y: 150, r: 460, k: 0.7 },
      { x: BULB.x, y: BULB.y, r: 330, k: 0.9 * lamp.level },
    ]);
    // La LED paraît plus vive dans le noir.
    const [r, g, b] = ledColor(t);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(240, 150, 20, 240, 150, 470);
    glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.32 * dark})`);
    glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 720, 620);
    ctx.restore();
  }

  // ---------- Ce qu'on fait dans la pièce ----------

  const notes = A.bubbles();
  const watch = A.watcher();
  let lastT = 0;

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    watch(crowd, {
      land: (person, ground) => { if (ground === clapSeat) clapIt(t, person); },
      bounce: (person) => {
        const { x, y } = person.body;
        if ((x >= 140 && x <= 285 && y >= 380 && y <= 450) || (x >= 780 && x <= 1080 && y >= 330 && y <= 420)) {
          cushionPuffs.push({ x, y, at: t, seed: String(person.id || "sofa").length * 0.71 });
          if (cushionPuffs.length > 10) cushionPuffs.shift();
        }
      },
      sit: (person, ground) => {
        if (ground === clapSeat) clapIt(t, person);
        else if (lampSeats.includes(ground)) toggleLamp(t);
      },
    });
    lamp.level += ((lampOn(t) ? 1 : 0) - lamp.level) * (1 - Math.exp(-dt * 9));

    // L'éclairage de nuit n'arrive qu'à minuit ; avant, la pièce garde sa lumière.
    const dark = window.WorldSky?.deepNight?.() ?? 0;
    drawLed(ctx, t);
    couchWarmth(ctx, t, crowd);
    drawClap(ctx, t);
    sofaMoments(ctx, t, crowd);
    drawEvening(ctx, t, dark);
    drawLamp(ctx, lamp.level, dark);
  }

  // Les coussins font voler un peu de poussière ; deux claps rapprochés lancent une « deuxième prise ».
  function sofaMoments(ctx, t, crowd) {
    if (!Maps.desktop) return;
    for (let i = cushionPuffs.length - 1; i >= 0; i -= 1) {
      const puff = cushionPuffs[i];
      const age = t - puff.at;
      if (age > 0.75) { cushionPuffs.splice(i, 1); continue; }
      const k = age / 0.75;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.65;
      ctx.strokeStyle = "#fff0d6";
      ctx.lineWidth = 2;
      for (let j = 0; j < 3; j += 1) {
        const a = puff.seed + j * TAU / 3;
        const x = puff.x + Math.cos(a) * (12 + k * 22);
        const y = puff.y - 6 - k * 24 + Math.sin(a) * (5 + k * 6);
        ctx.beginPath(); ctx.arc(x, y, 3 + k * 3, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
    const age = t - retakeAt;
    if (age >= 0 && age < 1.8) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, age * 5, (1.8 - age) * 2);
      ctx.font = `700 18px ${Maps.SIGN}`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(26,16,34,.9)";
      ctx.fillStyle = "#ffd23e";
      ctx.strokeText("ON LA REFAIT !", 880, 204 - age * 8);
      ctx.fillText("ON LA REFAIT !", 880, 204 - age * 8);
      ctx.restore();
    }
    const paired = crowd.some((p) => p.body.sit && (p.body.ground === clapSeat || lampSeats.includes(p.body.ground)))
      && crowd.some((p) => p.body.sit && p.body.ground?.seat && p.body.y > 580 && p.body.x < 1100);
    if (paired && !coupleWasHere) coupleAt = t;
    coupleWasHere = paired;
    const together = t - coupleAt;
    if (together >= 0 && together < 2.4) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, together * 4, (2.4 - together) * 1.5);
      heart(ctx, BULB.x + 14, BULB.y - 54 - together * 7, 8);
      ctx.fillStyle = "#ff78c8";
      ctx.fill();
      heart(ctx, BULB.x - 12, BULB.y - 62 - together * 5, 5);
      ctx.fillStyle = "#ffd23e";
      ctx.fill();
      ctx.restore();
    }
  }

  // Dans l'appli, une présence sur le canapé fait doucement rayonner ses coussins.
  function couchWarmth(ctx, t, crowd) {
    if (!Maps.desktop) return;
    const seated = crowd.filter((p) => p.body.ground?.seat && p.body.y > 560 && p.body.x < 1120);
    if (!seated.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const [i, p] of seated.entries()) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.8 + i * 0.9);
      const r = 46 + pulse * 12;
      const glow = ctx.createRadialGradient(p.body.x, p.body.y - 7, 2, p.body.x, p.body.y - 7, r);
      glow.addColorStop(0, `rgba(255, 190, 112, ${0.12 + pulse * 0.07})`);
      glow.addColorStop(1, "rgba(255, 190, 112, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(p.body.x - r, p.body.y - 7 - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // Devant les persos : les bulles, et les flèches au-dessus de ma tête.
  function animateFront(ctx, t, crowd) {
    notes.draw(ctx, t);
    A.hints(ctx, t, crowd, climbs, (me) => me.body.ground === clapSeat || lampSeats.includes(me.body.ground));
  }

  // ---------- Décor ----------

  function paintSky(ctx) {
    const image = photo();
    if (!image) {
      ctx.fillStyle = "#3a3733";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, W, H);
  }

  Maps.define({
    id: "kafkanap",
    name: "Le Kafkanap",
    indoor: true,
    art: { photo: "/assets/monde/appartakaf/kafkanap.webp?v=1" },
    spawn: { x: 90, y: 659, d: 1 },
    surfaces,
    climbs,
    exits: [
      { side: "left", to: "kafville", spawn: { x: 185, y: 442, d: 1 } },
      { side: "right", to: "kafkuisine", spawn: { x: 40, y: 655, d: 1 } },
      { to: "kafsetup", door: { x: 1241, w: 44, y: 690 }, spawn: { x: 815, y: 583, d: -1 } },
    ],
    paintSky,
    animate,
    animateFront,
  });
})();
