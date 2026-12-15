/* Le Kafsetup — la troisième pièce de l'Appartakaf : le coin stream de Kafkalino, de l'autre côté du
   Kafkanap (on voit le canapé par la porte). Le décor est la vraie photo, prise sur son stream, laissée
   telle quelle : on la recadre seulement pour faire sortir l'interface du stream (pseudo, SUBGOAL) par
   le haut et par la droite. Les persos y sont minuscules et tout ce qu'on voit se piétine.
   Chemins : bureau en verre → Kafki (↑ pour lui grimper dessus ; sa tête fait rebondir) → livres →
   décibelmètre → ampoule → tête de la statue ; décibelmètre → boîte noire → webcam, nez de la
   statue ; bras du micro (un bond pour monter dessus, au-dessus du casque) → arête du bureau →
   manette, souris ; pied du bureau (↑) → souris ; boîte noire → poignée de la porte. À droite :
   micro, boîte blanche → enceinte → boule à facettes → boîte d'Elden Ring → guirlande (↑) →
   interrupteur, ou le grand lampadaire (attention, il chauffe) ; plinthe LED ; pied du lampadaire.
   Ce qui sert : le décibelmètre mesure le bruit qu'on fait ; s'asseoir (↓) sur l'ampoule l'allume, sur
   la webcam lance le live, sur la statue (ou sur son nez) la fait parler, sur la manette la fait
   vibrer, sur la souris la fait cliquer, sur le micro fait un essai de voix, sur la boule à facettes
   lance la fête, sur la boîte d'Elden Ring découvre un site de grâce, sur l'interrupteur éteint le
   lampadaire ; ↓ debout sur le casque en fait sortir la musique. La porte (↓ devant) ramène au
   Kafkanap. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const { W, H } = Maps;
  const A = window.Appartakaf;
  const { TAU, clamp } = A;

  // La photo fait 1920 × 1080. On en garde une bande 16:9 sous le pseudo (y ≥ 62) et à gauche du
  // SUBGOAL (x < 1600), ramenée à la carte : 1 px de carte = 1,25 px de photo. Les positions
  // ci-dessous sont en px de carte.
  const CROP = { x: 0, y: 62, w: 1600, h: 900 };
  const photo = () => Maps.kafsetup?.img?.photo;

  // Une ligne brisée (de gauche à droite) → ses segments de surface.
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1, y1, x2, y2, ...extra };
  });

  // Un arc du haut d'un cercle (de x1 à x2), en points.
  const arcTop = (cx, cy, r, xs) => xs.map((x) => [x, Math.round(cy - Math.sqrt(r * r - (x - cx) ** 2))]);

  // ---------- Géométrie ----------

  // Le sol : le bureau en verre à gauche (Kafki y est assis, le casque pend devant), puis le parquet
  // devant la porte et les boîtes.
  const FLOOR = 585;
  const ground = path([[-40, 571], [130, 567], [210, 569], [300, 573], [400, 580], [470, FLOOR], [W + 40, FLOOR]], { solid: true });

  // Kafki : on lui grimpe dessus, et sa tête fait rebondir jusqu'au décibelmètre.
  const kafkiHead = path([[14, 428], [38, 416], [70, 412], [100, 416], [118, 430]], { bounce: 1050 });

  // Les livres (devant le décibelmètre), le décibelmètre, l'ampoule, la boîte noire et sa webcam, la
  // tête de la statue.
  const BULB = { x: 225, y: 152, r: 47 };
  const books = path([[22, 352], [120, 349], [228, 347], [300, 346]]);
  const meterTop = path([[32, 233], [229, 231]]);
  const bulbSeats = path(arcTop(BULB.x, BULB.y, BULB.r, [186, 200, 214, 225, 236, 250, 264]), { seat: true });
  const boxTop = path([[280, 191], [437, 187]]);
  const webcamSeat = { x1: 347, y1: 168, x2: 404, y2: 168, seat: true };
  // Sur la tête de la statue, on dépasse du haut de l'image : on peut aussi s'asseoir sur son nez.
  const statueSeats = [
    ...path([[296, 42], [312, 30], [336, 22], [362, 19], [386, 26], [406, 40], [420, 62]], { seat: true }),
    { x1: 420, y1: 100, x2: 438, y2: 108, seat: true },
  ];

  // Le bras du micro (on y monte d'un bond : il ne touche pas le sol), l'arête du bureau qui monte vers
  // le fond, la manette sur son support, le bord du fond et la souris.
  const micArm = path([[105, 552], [185, 404], [245, 398], [320, 482], [392, 562]]);
  const deskEdge = path([[212, 550], [320, 487], [553, 345]]);
  const padSeats = path([[306, 326], [338, 314], [394, 311], [423, 326]], { seat: true });
  const deskBack = { x1: 428, y1: 344, x2: 553, y2: 344 };
  const mouseSeat = { x1: 455, y1: 337, x2: 516, y2: 337, seat: true };

  // La poignée de la porte, le micro (son dos rond, devant la porte).
  const handleSeat = { x1: 519, y1: 171, x2: 568, y2: 171, seat: true };
  const micSeats = path([[566, 552], [590, 532], [620, 522], [650, 520], [678, 526], [702, 542], [720, 566]], { seat: true });

  // Le coin de droite : la boîte blanche, l'enceinte ronde posée dessus, la boule à facettes, le carton,
  // la boîte d'Elden Ring, l'interrupteur, le bord du grand lampadaire, la plinthe LED, son pied.
  const whiteBox = path([[904, 528], [1062, 530]]);
  const speakerTop = { x1: 905, y1: 489, x2: 962, y2: 489 };
  const discoSeat = { x1: 932, y1: 448, x2: 964, y2: 448, seat: true };
  const cardboard = { x1: 944, y1: 385, x2: 968, y2: 385 };
  const eldenSeat = { x1: 968, y1: 399, x2: 1063, y2: 405, seat: true };
  const switchSeat = { x1: 1045, y1: 81, x2: 1075, y2: 81, seat: true };
  const bowlRim = path([[1168, 58], [1182, 50], [1200, 34], [1225, 16], [1252, 4]]);
  const ledStrip = path([[1064, 533], [1192, 540]]);
  const tripod = path([[1118, 560], [1266, 248]]);
  const tripodBar = { x1: 1170, y1: 461, x2: 1216, y2: 481 };

  const surfaces = [
    ...ground,
    ...kafkiHead,
    ...books,
    ...meterTop,
    ...bulbSeats,
    ...boxTop,
    webcamSeat,
    ...statueSeats,
    ...micArm,
    ...deskEdge,
    ...padSeats,
    deskBack,
    mouseSeat,
    handleSeat,
    ...micSeats,
    ...whiteBox,
    speakerTop,
    discoSeat,
    cardboard,
    eldenSeat,
    switchSeat,
    ...bowlRim,
    ...ledStrip,
    ...tripod,
    tripodBar,
  ];

  // On grimpe (↑ devant) à Kafki, au pied du bureau et à la guirlande. Le haut de chaque zone est 3 px
  // sous ce qui est au-dessus : ↓ là-haut fait passer à travers, et l'on se raccroche.
  const climbs = [
    { x1: 40, x2: 96, y1: 419, y2: 572 },
    { x1: 541, x2: 566, y1: 347, y2: FLOOR + 3 },
    { x1: 1022, x2: 1050, y1: 46, y2: 406 },
  ];

  const SEATS = surfaces.filter((s) => s.seat);

  // ---------- Le décibelmètre ----------
  // Il mesure pour de vrai le bruit qu'on fait dans la pièce, comme celui de Kafville : un fond calme
  // qui respire, puis chacun ajoute son bruit, d'autant plus qu'il est près. Passer, courir, sauter,
  // retomber, danser, parler (ÉCRIRE EN MAJUSCULES crie bien plus fort, les « ! » en rajoutent), un
  // smiley, un son de la soundboard ; et ce qu'on fait sonner ici (le micro, la boule à facettes…).
  // Bulles, sons et gestes sont partagés : tout le monde voit à peu près le même chiffre. Il monte d'un
  // coup, redescend doucement, et l'affichage change quatre fois par seconde (au-delà de 99.9 : trois
  // chiffres, sans la virgule).
  const METER = { x: 49, y: 253, w: 168, h: 70 };
  const DIGITS = [{ x: 52, w: 42 }, { x: 110, w: 40 }, { x: 170, w: 40 }];
  const DOT = { x: 158, y: 317 };
  const SEGMENTS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
  const EAR = { x: 130, y: 290 };
  const HEARING = 650;
  const meter = { db: 44, kick: 0, shown: 44, next: 0, loudAt: -99 };
  const noise = (db) => { meter.kick = Math.min(60, meter.kick + db); };

  // Au moins 4 lettres, presque toutes en capitales.
  function shouting(text) {
    const letters = [...text.replace(/[^\p{L}]/gu, "")];
    if (letters.length < 4) return false;
    return letters.filter((ch) => ch !== ch.toLowerCase()).length / letters.length > 0.7;
  }

  // Les dates des bulles, smileys et sons sont en millisecondes (performance.now()), celles du corps en
  // secondes (son horloge à lui).
  function noiseOf(person, now) {
    const body = person.body;
    const near = clamp(1 - Math.hypot(body.x - EAR.x, (body.y - EAR.y) * 0.8) / HEARING, 0, 1);
    if (!near) return 0;
    const since = (time) => (time ? body.time - time : 99);
    let level = 3;
    if (body.ground && Math.abs(body.vx) > 60) level += 5;
    if (body.vy < -250) level += 10;
    if (since(body.landed) < 0.25) level += 9;
    if (body.dance) level += 10;
    for (const bubble of person.bubbles || []) {
      const age = (now - bubble.at) / 1000;
      if (age > 4) continue;
      const bangs = Math.min(3, (bubble.text.match(/!/g) || []).length) * 3;
      level += ((shouting(bubble.text) ? 36 : 14) + bangs) * Math.exp(-age / 1.4);
    }
    if (person.emote) level += 6 * Math.exp(-(now - person.emote.at) / 1200);
    if (person.sound) level += 30 * Math.exp(-(now - person.sound.at) / 1400);
    return level * near;
  }

  function stepMeter(t, dt, crowd) {
    const now = performance.now();
    meter.kick *= Math.exp(-dt * 0.55);
    // La fête de la boule à facettes et la musique du casque font du bruit tant qu'elles durent.
    let target = 44 + Math.sin(t * 0.7) * 2.5 + Math.sin(t * 2.3) * 1.2 + meter.kick + 14 * disco.level + (t < music.until ? 6 : 0);
    for (const person of crowd) target += noiseOf(person, now);
    target = Math.min(target, 128);
    meter.db += (target - meter.db) * Math.min(1, dt * (target > meter.db ? 7 : 1.6));
    if (t < meter.next) return;
    meter.next = t + 0.25;
    meter.shown = Math.round(meter.db * 10) / 10;
    if (meter.shown >= 85 && t - meter.loudAt > 4) {
      meter.loudAt = t;
      A.sfx("bleep", 130, 288, 0.5);
      notes.say("meter", 130, 222, "Trop fort !", t, { big: true, color: "#ff6a2a", dur: 1.8 });
    }
  }

  function segment(ctx, x, y, w, h, name) {
    const m = h / 2;
    const ends = {
      a: [x + 4, y, x + w - 4, y],
      b: [x + w, y + 4, x + w, y + m - 3],
      c: [x + w, y + m + 3, x + w, y + h - 4],
      d: [x + 4, y + h, x + w - 4, y + h],
      e: [x, y + m + 3, x, y + h - 4],
      f: [x, y + 4, x, y + m - 3],
      g: [x + 4, y + m, x + w - 4, y + m],
    }[name];
    ctx.moveTo(ends[0], ends[1]);
    ctx.lineTo(ends[2], ends[3]);
  }

  function drawMeter(ctx) {
    const big = meter.shown >= 99.95;
    const digits = big ? String(Math.round(meter.shown)).split("") : meter.shown.toFixed(1).padStart(4, " ").replace(".", "").split("");
    ctx.save();
    // L'écran noir par-dessus les chiffres de la photo, puis les nouveaux chiffres.
    ctx.fillStyle = "rgb(26, 9, 8)";
    ctx.fillRect(METER.x, METER.y, METER.w, METER.h);
    ctx.strokeStyle = "rgb(250, 88, 18)";
    ctx.fillStyle = "rgb(250, 88, 18)";
    ctx.shadowColor = "rgba(255, 90, 20, .85)";
    ctx.shadowBlur = 9;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    digits.forEach((ch, i) => {
      if (ch === " ") return;
      const { x, w } = DIGITS[i];
      for (const name of SEGMENTS[Number(ch)]) segment(ctx, x + 3, METER.y + 5, w - 6, 60, name);
    });
    ctx.stroke();
    if (!big) {
      ctx.beginPath();
      ctx.arc(DOT.x, DOT.y, 3.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Kafki ----------
  // La peluche cochon de Kafkalino. Quand on rebondit sur sa tête, elle gonfle et couine. Le morceau de
  // photo est redessiné en plus grand, jamais en plus petit : la vraie peluche reste cachée dessous.
  const KAFKI = { x: -4, y: 392, w: 136, h: 180 };
  const kafki = { at: -99 };

  function squeeze(t) {
    if (t - kafki.at < 0.5) return;
    kafki.at = t;
    A.sfx("squeak", 64, 470);
    notes.say("kafki", 70, 382, "Grouik !", t, { dur: 1.4 });
    noise(5);
  }

  function drawKafki(ctx, t) {
    const a = t - kafki.at;
    const image = photo();
    if (a < 0 || a > 0.8 || !image) return;
    const wave = Math.exp(-a * 6) * Math.sin(a * 26);
    const sx = 1.01 + 0.08 * Math.max(0, wave) + 0.02 * Math.max(0, -wave);
    const sy = 1.01 + 0.05 * Math.max(0, -wave);
    const fx = KAFKI.x + KAFKI.w / 2;
    const fy = KAFKI.y + KAFKI.h;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(sx, sy);
    A.patch(ctx, image, CROP, KAFKI.x, KAFKI.y, KAFKI.w, KAFKI.h, -KAFKI.w / 2, -KAFKI.h);
    ctx.restore();
  }

  // ---------- L'ampoule ----------
  // Allumée le soir, éteinte le jour. S'asseoir dessus l'allume ou l'éteint (pour cinq minutes, puis
  // elle revient à l'heure).
  const bulb = { flip: false, until: 0, level: 0 };
  const bulbOn = (t) => (A.night() > 0.3) !== (bulb.flip && t < bulb.until);

  function toggleBulb(t) {
    bulb.flip = t < bulb.until ? !bulb.flip : true;
    bulb.until = t + 300;
    A.sfx("pop", BULB.x, BULB.y);
  }

  function drawBulb(ctx, dark) {
    const level = bulb.level;
    if (level < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const reach = 300;
    const halo = ctx.createRadialGradient(BULB.x, BULB.y, 20, BULB.x, BULB.y, reach);
    halo.addColorStop(0, `rgba(255, 190, 110, ${(0.2 + 0.3 * dark) * level})`);
    halo.addColorStop(1, "rgba(255, 150, 60, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(BULB.x - reach, BULB.y - reach, reach * 2, reach * 2);
    // Le verre qui s'illumine autour du filament.
    ctx.beginPath();
    ctx.arc(BULB.x, BULB.y, BULB.r - 1, 0, TAU);
    ctx.clip();
    const glass = ctx.createRadialGradient(BULB.x, BULB.y - 2, 0, BULB.x, BULB.y, BULB.r * 1.2);
    glass.addColorStop(0, `rgba(255, 246, 215, ${0.95 * level})`);
    glass.addColorStop(0.3, `rgba(255, 200, 110, ${0.55 * level})`);
    glass.addColorStop(1, `rgba(255, 150, 50, ${0.15 * level})`);
    ctx.fillStyle = glass;
    ctx.fillRect(BULB.x - BULB.r, BULB.y - BULB.r, BULB.r * 2, BULB.r * 2);
    ctx.restore();
  }

  // ---------- La webcam, la statue, la manette, la souris, la poignée, le micro ----------

  const cam = { at: -99 };
  const pad = { at: -99 };
  const mouse = { at: -99 };
  const handle = { at: -99 };
  let statueLine = 0;
  const STATUE_LINES = window.WorldMaps.noel(["Chut, il est en live.", "Je ne vois rien. Je ne dis rien.", "Encore un qui me prend pour un tabouret.", "Pas sur la tête !"], ["Chut, il est en live de Noël.", "Je ne vois rien. J'ai un bonnet sur les yeux.", "Encore un qui me prend pour un sapin.", "Pas sur la tête ! Il y a le bonnet."]);

  function startLive(t) {
    cam.at = t;
    A.sfx("blip", 375, 176);
    notes.say("cam", 470, 150, "En direct !", t, { big: true, color: "#ff4d4d", dur: 1.6 });
  }

  function statueSpeaks(t) {
    A.sfx("psst", 360, 60);
    notes.say("statue", 560, 72, STATUE_LINES[statueLine % STATUE_LINES.length], t, { dur: 2.6 });
    statueLine += 1;
  }

  function rumble(t) {
    if (t - pad.at < 0.5) return;
    pad.at = t;
    A.sfx("buzzer", 365, 350, 0.45);
    noise(5);
  }

  function click(t) {
    if (t - mouse.at < 0.25) return;
    mouse.at = t;
    A.sfx("pop", 486, 350, 0.7);
    noise(2);
  }

  function pressHandle(t) {
    if (t - handle.at < 0.6) return;
    handle.at = t;
    A.sfx("clink", 545, 175, 0.7);
  }

  function testMic(t) {
    A.sfx("hey", 650, 560);
    notes.say("mic", 650, 410, "Un, deux… un, deux !", t, { dur: 2.2 });
    noise(34);
  }

  // Une manette secouée : son morceau de photo redessiné un peu de travers, quelques instants.
  function drawPad(ctx, t) {
    const a = t - pad.at;
    const image = photo();
    if (a < 0 || a > 0.7 || !image) return;
    const k = 1 - a / 0.7;
    const dx = Math.sin(t * 90) * 1.6 * k;
    const dy = Math.cos(t * 77) * 0.9 * k;
    A.patch(ctx, image, CROP, 300, 300, 130, 98, 300 + dx, 300 + dy);
  }

  // La poignée s'abaisse puis remonte : là où elle était, on recopie la porte juste au-dessus.
  function handleAngle(a) {
    if (a < 0 || a > 0.6) return 0;
    if (a < 0.08) return 0.42 * (a / 0.08);
    if (a < 0.22) return 0.42;
    return 0.42 * Math.exp(-(a - 0.22) * 9) * Math.cos((a - 0.22) * 16);
  }

  function drawHandle(ctx, t) {
    const angle = handleAngle(t - handle.at);
    const image = photo();
    if (Math.abs(angle) < 0.005 || !image) return;
    A.patch(ctx, image, CROP, 530, 144, 42, 20, 530, 163, 42, 22);
    ctx.save();
    ctx.translate(528, 174);
    ctx.rotate(angle);
    A.patch(ctx, image, CROP, 529, 163, 43, 22, 1, -11);
    ctx.restore();
  }

  // Le voyant rouge de la webcam, tant que quelqu'un est assis dessus (et un peu après).
  function drawCam(ctx, t, live) {
    if (!live && t - cam.at > 1.6) return;
    if (Math.sin(t * 7) < -0.2) return;
    ctx.save();
    ctx.shadowColor = "rgba(255, 40, 40, .95)";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#ff3b30";
    ctx.beginPath();
    ctx.arc(398, 176, 2.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // La souris : un éclair de couleur quand on clique.
  function drawMouse(ctx, t) {
    const a = t - mouse.at;
    if (a < 0 || a > 0.6) return;
    const hue = Math.round((t * 240) % 360);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(486, 352, 2, 486, 352, 34);
    glow.addColorStop(0, `hsla(${hue}, 95%, 60%, ${0.75 * (1 - a / 0.6)})`);
    glow.addColorStop(1, `hsla(${hue}, 95%, 60%, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(452, 318, 68, 68);
    ctx.restore();
  }

  // ---------- Le casque ----------
  // ↓ debout dessus : la musique sort des écouteurs, en petites notes, quelques secondes.
  const PHONES = { x1: 195, x2: 325 };
  const music = { until: -99, next: 0, list: [] };

  function playMusic(t) {
    music.until = t + 6;
    A.sfx("blip", 260, 650);
    noise(8);
  }

  function drawNotes(ctx, t) {
    if (t < music.until && t >= music.next) {
      music.next = t + 0.35;
      const left = music.list.length % 2 === 0;
      music.list.push({ x: left ? 215 : 300, at: t, glyph: Math.random() < 0.5 ? "♪" : "♫", hue: Math.round(Math.random() * 360) });
    }
    music.list = music.list.filter((n) => t - n.at < 1.6 && t >= n.at - 1);
    if (!music.list.length) return;
    ctx.save();
    ctx.font = `700 22px ${window.WorldArt.FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const n of music.list) {
      const a = t - n.at;
      if (a < 0) continue;
      ctx.globalAlpha = Math.min(1, a * 5, (1.6 - a) * 2);
      ctx.fillStyle = `hsl(${n.hue}, 90%, 72%)`;
      ctx.strokeStyle = "rgba(26, 16, 34, .8)";
      ctx.lineWidth = 3;
      const x = n.x + Math.sin(a * 5 + n.hue) * 8;
      const y = 640 - a * 55;
      ctx.strokeText(n.glyph, x, y);
      ctx.fillText(n.glyph, x, y);
    }
    ctx.restore();
  }

  // ---------- La boule à facettes ----------
  // S'asseoir dessus : des taches de couleur tournent sur les murs pendant vingt secondes.
  const DISCO = { x: 948, y: 462 };
  const DISCO_COLORS = ["255, 79, 216", "79, 216, 255", "255, 225, 79", "125, 255, 79", "255, 106, 79", "164, 107, 255"];
  const disco = { at: -99, level: 0 };

  function startDisco(t) {
    if (t - disco.at < 1) return;
    disco.at = t;
    A.sfx("jackpot", DISCO.x, DISCO.y, 0.8);
    noise(10);
  }

  function drawDisco(ctx, t) {
    const k = disco.level;
    if (k < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 26; i += 1) {
      const turn = i * (TAU / 26) + t * 0.45;
      const reach = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7));
      const x = DISCO.x + Math.cos(turn) * 620 * reach;
      const y = 300 + Math.sin(turn + i) * 260 * reach;
      if (x < -30 || x > W + 30) continue;
      const r = 16 + (i % 4) * 5;
      const color = DISCO_COLORS[i % DISCO_COLORS.length];
      const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, `rgba(${color}, ${0.7 * k})`);
      spot.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = spot;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // La boule elle-même brille.
    const ball = ctx.createRadialGradient(DISCO.x, DISCO.y - 6, 2, DISCO.x, DISCO.y - 6, 40);
    ball.addColorStop(0, `rgba(255, 255, 255, ${0.7 * k})`);
    ball.addColorStop(1, "rgba(200, 220, 255, 0)");
    ctx.fillStyle = ball;
    ctx.fillRect(DISCO.x - 40, DISCO.y - 46, 80, 80);
    ctx.restore();
  }

  // ---------- Elden Ring ----------
  // S'asseoir sur la boîte : son sceau s'illumine. Et la chute de trop haut a son message.
  const grace = { at: -99 };

  function findGrace(t) {
    if (t - grace.at < 3) return;
    grace.at = t;
    A.sfx("spell", 1015, 470);
    notes.say("grace", 1015, 288, "Site de grâce découvert", t, { big: true, color: "#e8c36a", dur: 2.6 });
  }

  function drawGrace(ctx, t) {
    const a = t - grace.at;
    if (a < 0 || a > 3) return;
    const k = Math.min(1, a * 4, (3 - a) * 1.5);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(1015, 468, 4, 1015, 468, 70);
    glow.addColorStop(0, `rgba(255, 220, 140, ${0.75 * k})`);
    glow.addColorStop(1, "rgba(255, 190, 90, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(945, 398, 140, 140);
    ctx.restore();
  }

  function died(person, t) {
    A.sfx("boo", person.body.x, person.body.y, 0.8);
    notes.say(person, person.body.x, person.body.y - 112, "VOUS ÊTES MORT", t, { big: true, color: "#c8202a", dur: 2.6 });
    noise(15);
  }

  // ---------- Le grand lampadaire et l'interrupteur ----------
  // L'interrupteur l'éteint (trois minutes, puis il se rallume) : la pièce plonge dans le noir. Allumé,
  // son bord chauffe.
  const BOWL = [[1182, 50], [1190, 30], [1215, 8], [1240, 0], [W, 0], [W, 95], [1250, 90], [1225, 82], [1200, 70], [1186, 60]];
  const lamp = { flip: false, until: 0, level: 1, hotAt: -99 };
  const lampOff = (t) => lamp.flip && t < lamp.until;

  function flipSwitch(t) {
    lamp.flip = t < lamp.until ? !lamp.flip : true;
    lamp.until = t + 180;
    A.sfx("thunk", 1060, 95);
  }

  function burn(t) {
    if (lamp.level < 0.5 || t - lamp.hotAt < 1.5) return;
    lamp.hotAt = t;
    A.sfx("steam", 1210, 40, 0.7);
    notes.say("bowl", 1190, 100, "Aïe ! Ça chauffe !", t, { dur: 1.8 });
  }

  // Éteint : le verre orange du lampadaire s'assombrit.
  function drawBowl(ctx) {
    const off = 1 - lamp.level;
    if (off < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.85 * off;
    ctx.fillStyle = "rgb(62, 48, 58)";
    ctx.beginPath();
    BOWL.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- Les lumières ----------
  // Les pompons lumineux de la guirlande scintillent ; la plinthe LED s'éclaire sous les pieds.
  const POMPOMS = [[1050, 40, 1], [1037, 100, 0], [1035, 160, 1], [1037, 217, 0], [1037, 277, 1], [1035, 332, 0], [1025, 383, 1]];

  function drawPompoms(ctx, t, dark) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    POMPOMS.forEach(([x, y, red], i) => {
      const k = (0.1 + 0.3 * dark) * (0.6 + 0.4 * Math.sin(t * 1.6 + i * 1.9));
      const color = red ? "255, 70, 70" : "255, 236, 215";
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 20);
      glow.addColorStop(0, `rgba(${color}, ${k})`);
      glow.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - 20, y - 20, 40, 40);
    });
    ctx.restore();
  }

  function drawLedFeet(ctx, crowd, t) {
    const on = crowd.filter((p) => ledStrip.includes(p.body.ground));
    if (!on.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const p of on) {
      const { x, y } = p.body;
      const desktop = window.WorldMaps.desktop;
      const pulse = desktop ? 0.5 + 0.5 * Math.sin(t * 3.2 + x * 0.03) : 0;
      const radius = 46 + pulse * 12;
      const glow = ctx.createRadialGradient(x, y + 4, 2, x, y + 4, radius);
      glow.addColorStop(0, `rgba(80, 240, 255, ${desktop ? 0.42 + pulse * 0.16 : 0.5})`);
      glow.addColorStop(1, "rgba(80, 240, 255, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y + 4 - radius, radius * 2, radius * 2);
    }
    ctx.restore();
  }

  // Le soir (ou le lampadaire éteint), la pièce s'assombrit ; les lumières y font des trous.
  const veil = A.veil();

  function drawEvening(ctx, dark) {
    veil(ctx, "#110c1b", 0.64 * dark, [
      { x: 1240, y: 50, r: 360, k: 0.92 * lamp.level },
      { x: BULB.x, y: BULB.y, r: 280, k: 0.9 * bulb.level },
      { x: 130, y: 288, r: 130, k: 0.55 },
      { x: 1036, y: 210, r: 190, k: 0.45 },
      { x: 1128, y: 545, r: 190, k: 0.55 },
      { x: 775, y: 200, r: 260, k: 0.35 },
      { x: DISCO.x, y: DISCO.y, r: 240, k: 0.6 * disco.level },
    ]);
  }

  // ---------- Ce qu'on fait dans la pièce ----------

  const notes = A.bubbles();
  const watch = A.watcher();
  const desktopSeen = new WeakMap();
  const desktopPulses = [];
  let micChoir = false;
  let micChoirAt = -99;
  let lastT = 0;
  let dark = 0;

  // ↓ debout : seulement sur le casque.
  const onPhones = (body) => ground.includes(body.ground) && body.x >= PHONES.x1 && body.x <= PHONES.x2;

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    watch(crowd, {
      down: (person) => { if (onPhones(person.body)) playMusic(t); },
      land: (person, surface) => {
        const speed = person.body.landSpeed || 0;
        if (speed >= 1400) died(person, t);
        else if (padSeats.includes(surface)) rumble(t);
        else if (surface === mouseSeat) click(t);
        else if (surface === handleSeat) pressHandle(t);
        else if (bowlRim.includes(surface)) burn(t);
      },
      bounce: (person) => {
        const { x, y } = person.body;
        if (x < 130 && y < 450) squeeze(t);
      },
      sit: (person, surface) => {
        if (bulbSeats.includes(surface)) toggleBulb(t);
        else if (surface === webcamSeat) {startLive(t);window.KafRecits?.cue("kafsetup","camera",person)}
        else if (statueSeats.includes(surface)) statueSpeaks(t);
        else if (padSeats.includes(surface)) rumble(t);
        else if (surface === mouseSeat) click(t);
        else if (surface === handleSeat) pressHandle(t);
        else if (micSeats.includes(surface)) {testMic(t);window.KafRecits?.cue("kafsetup","micro",person)}
        else if (surface === discoSeat) startDisco(t);
        else if (surface === eldenSeat) findGrace(t);
        else if (surface === switchSeat) flipSwitch(t);
      },
    });
    setupDesktopMoments(ctx, t, crowd, dt);
    const ease = 1 - Math.exp(-dt * 9);
    bulb.level += ((bulbOn(t) ? 1 : 0) - bulb.level) * ease;
    lamp.level += ((lampOff(t) ? 0 : 1) - lamp.level) * ease;
    disco.level += ((t - disco.at < 20 ? 1 : 0) - disco.level) * (1 - Math.exp(-dt * 3));
    // L'éclairage de nuit n'arrive qu'à minuit ; avant, la pièce garde sa lumière.
    dark += (Math.max(window.WorldSky?.deepNight?.() ?? 0, 1 - lamp.level) - dark) * ease;
    stepMeter(t, dt, crowd);

    drawKafki(ctx, t);
    drawMeter(ctx);
    drawPad(ctx, t);
    drawHandle(ctx, t);
    drawBowl(ctx);
    drawEvening(ctx, dark);
    drawCam(ctx, t, A.seated(crowd, [webcamSeat]));
    drawMouse(ctx, t);
    drawGrace(ctx, t);
    drawPompoms(ctx, t, dark);
    drawLedFeet(ctx, crowd, t);
    drawBulb(ctx, dark);
    drawDisco(ctx, t);
  }

  // Les objets du setup répondent aux gestes dans l'appli : pads lumineux, micro, et chœur improvisé.
  function setupDesktopMoments(ctx, t, crowd, dt) {
    if (!window.WorldMaps.desktop) return;
    for (const person of crowd) {
      const body = person.body;
      const was = desktopSeen.get(person);
      if (was && body.landed !== was.landed && body.ground) {
        const x = body.x, y = body.y;
        let color = null;
        if (padSeats.includes(body.ground)) color = "#ff5fb4";
        else if (micSeats.includes(body.ground)) color = "#62d9ff";
        else if (body.ground === discoSeat) color = "#ffd23e";
        if (color) {
          desktopPulses.push({ x, y, at: t, color, seed: window.Ink.seeded(Math.floor(x * 13 + t * 7))() });
          if (desktopPulses.length > 12) desktopPulses.shift();
        }
      }
      desktopSeen.set(person, { landed: body.landed });
    }
    for (let i = desktopPulses.length - 1; i >= 0; i -= 1) {
      const pulse = desktopPulses[i], age = t - pulse.at;
      if (age > 0.9) { desktopPulses.splice(i, 1); continue; }
      if (age < 0) continue;
      const k = age / 0.9;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y - 5, 6 + k * (18 + pulse.seed * 8), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const singers = crowd.filter((p) => p.body.sit && micSeats.includes(p.body.ground)).length;
    if (singers >= 2 && !micChoir) micChoirAt = t;
    micChoir = singers >= 2;
    const age = t - micChoirAt;
    if (age >= 0 && age < 2.5) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, age * 4, (2.5 - age) * 1.5);
      ctx.textAlign = "center";
      ctx.font = `700 18px ${Maps.SIGN}`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(25, 16, 34, .9)";
      ctx.fillStyle = "#62d9ff";
      ctx.strokeText("DUO IMPROVISÉ !", 625, 475 - age * 9);
      ctx.fillText("DUO IMPROVISÉ !", 625, 475 - age * 9);
      ctx.restore();
    }
  }

  // Devant les persos : les notes du casque, les bulles, et les flèches au-dessus de ma tête.
  function animateFront(ctx, t, crowd) {
    drawNotes(ctx, t);
    notes.draw(ctx, t);
    A.hints(ctx, t, crowd, climbs, (me) => SEATS.includes(me.body.ground) || onPhones(me.body));
  }

  // ---------- Décor ----------

  function paintSky(ctx) {
    const image = photo();
    if (!image) {
      ctx.fillStyle = "#3a3340";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, W, H);
  }

  Maps.define({
    id: "kafsetup",
    sceneQuiet: () => meter.shown < 54 && meter.kick < 8,
    sceneReply(t) {
      A.sfx("psst", 360, 60);
      notes.say("statue", 560, 72, window.WorldFete?.season() === "noel"
        ? "… trois ! Et joyeux No… On a coupé ?" : "… trois ! À vous les stu… Vous m’entendez ?", t, { dur: 3.2 });
    },
    name: "Le Kafsetup",
    indoor: true,
    art: { photo: "/assets/monde/appartakaf/kafsetup.webp?v=1" },
    spawn: { x: 815, y: FLOOR - 2, d: -1 },
    surfaces,
    climbs,
    exits: [
      { to: "kafkanap", door: { x: 815, w: 130, y: FLOOR }, spawn: { x: 1240, y: 688, d: -1 } },
    ],
    paintSky,
    animate,
    animateFront,
  });
})();
