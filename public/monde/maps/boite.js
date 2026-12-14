/* L'ancienne Kafboîte, la version dessinée : on y passe par le bout droit de la nouvelle (maps/kafboite.js),
   le temps de choisir laquelle on garde. Le bord gauche ramène à la nouvelle, la porte remonte à Kafville.
   L'écran géant passe Kafkalino et les klips d'Immigré Production (screen.js : la vidéo est sous la
   toile, vue par un trou dans le mur ; même vidéo au même moment pour tout le monde). DJ Kafka aux
   platines, piste qui s'allume sous les pieds, enceintes qui cognent, boule à facettes, bar et tabourets.
   Chemins : sol → enceintes (deux étages) ; sol → cabine du DJ ; sol → comptoir du bar ; tabourets (↓). */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Props = window.Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, stroke, vertical, terrain, seeded, circlesPath } = Ink;
  const TAU = Math.PI * 2;

  // ---------- Géométrie ----------

  const FLOOR = 640;
  const land = terrain([[-40, FLOOR], [1320, FLOOR]], { step: 8, every: 16 });
  const SCREEN = { x: 416, y: 56, w: 448, h: 252 };
  const DANCE = { x1: 396, x2: 884 };
  const BOOTH = { x1: 540, x2: 740, top: 572 };
  const SPEAKERS = [{ x: 340 }, { x: 940 }];
  const LOW = 556;
  const HIGH = 468;
  const BAR = { x1: 1010, x2: 1256, top: 548 };
  const STOOLS = [1052, 1112, 1172];
  const DOOR = { x: 80, w: 60 };
  const BALL = { x: 990, y: 118, r: 20 };
  const BPM = 124;

  const surfaces = [
    ...land.surfaces,
    { x1: BOOTH.x1, x2: BOOTH.x2, y1: BOOTH.top, y2: BOOTH.top },
    ...SPEAKERS.flatMap(({ x }) => [
      { x1: x - 44, x2: x + 44, y1: LOW, y2: LOW },
      { x1: x - 34, x2: x + 34, y1: HIGH, y2: HIGH },
    ]),
    { x1: BAR.x1, x2: BAR.x2, y1: BAR.top, y2: BAR.top },
    ...STOOLS.map((x) => ({ x1: x - 13, x2: x + 13, y1: 598, y2: 598, seat: true })),
  ];

  const beatOf = (t) => (t * BPM) / 60;
  // 1 juste sur le temps, retombe vite : pour faire cogner les enceintes et clignoter la piste.
  const kick = (t) => Math.exp(-((beatOf(t) % 1) * 6));

  // Tout ce qui brille passe à côté de l'écran (sinon on teinterait la vidéo).
  function outsideScreen(ctx) {
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(SCREEN.x - 6, SCREEN.y - 6, SCREEN.w + 12, SCREEN.h + 12);
    ctx.clip("evenodd");
  }

  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    c.closePath();
  }

  function neonText(ctx, text, x, y, size, color, glow) {
    ctx.save();
    ctx.font = `800 ${size}px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, .75)";
    ctx.fillText(text, x, y - 0.6);
    ctx.restore();
  }

  // ---------- Murs et sol (avec le trou de l'écran) ----------

  function paintSky(ctx) {
    ctx.fillStyle = vertical(ctx, 0, FLOOR, [[0, "#12081f"], [0.6, "#24103a"], [1, "#331650"]]);
    ctx.fillRect(0, 0, W, FLOOR);
    // Panneaux acoustiques du mur du fond.
    ctx.strokeStyle = "rgba(255, 255, 255, .045)";
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 40);
      ctx.lineTo(x, FLOOR);
      ctx.stroke();
    }
    // Bande néon rose qui fait le tour de la salle.
    ctx.fillStyle = "#ff4fb0";
    ctx.fillRect(0, 404, W, 3);
    ctx.fillStyle = "rgba(255, 80, 190, .18)";
    ctx.fillRect(0, 396, W, 19);
    // Plafond et poutre d'éclairage.
    ctx.fillStyle = "#0a0512";
    ctx.fillRect(0, 0, W, 34);
    // Sol : parquet sombre et brillant.
    ctx.fillStyle = vertical(ctx, FLOOR, H, [[0, "#2a1636"], [1, "#120a18"]]);
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.strokeStyle = "rgba(255, 255, 255, .05)";
    for (let y = FLOOR + 14; y < H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Le trou où passe la vidéo (screen.js la glisse sous la toile).
    ctx.clearRect(SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h);
  }

  // ---------- Décor fixe ----------

  // Les rideaux de la séance rétro glissent entre les enseignes et l'écran.
  // Le panorama sous la corniche reste visible même pendant une projection.
  function marquee(ctx) {
    ctx.save();
    const winter = !!window.WorldNoel?.on();
    const ice = winter ? "#62fee0" : "#71cfff", rose = winter ? "#ff8668" : "#ff69c7";
    ctx.fillStyle = vertical(ctx, 421, 633, [[0, "#181238"], [.55, winter ? "#22577d" : "#60226f"], [1, "#291234"]]);
    ctx.fillRect(357, 418, 566, 222);
    ctx.beginPath(); ctx.arc(640, 554, 103, Math.PI, TAU);
    ctx.fillStyle = vertical(ctx, 451, 554, [[0, winter ? "#8de1e0" : "#ffc87c"], [1, "#b32372"]]);
    ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = "#301b58";
    for (let y = 472; y < 554; y += 9) ctx.fillRect(535, y, 210, 3);
    ctx.restore();
    const random = seeded(91);
    for (let x = 363; x < 914; x += 22) {
      const top = 546 - Math.abs(640 - x) * .28 + random() * 44;
      ctx.fillStyle = "#20123b"; ctx.fillRect(x, top, 23, 640 - top);
      ctx.fillStyle = random() < .5 ? "#fdc37499" : "#64dbff66";
      for (let y = top + 5; y < 632; y += 10) ctx.fillRect(x + (random() < .5 ? 4 : 11), y, 6, 3);
    }
    for (const side of [-1, 1]) {
      const x = 640 + side * 564, y = side < 0 ? 160 : 188;
      const color = side < 0 ? rose : ice;
      ctx.lineWidth = 3; ctx.strokeStyle = "#5f467e";
      for (const dx of [-38, 38]) {
        ctx.beginPath(); ctx.moveTo(x + dx, 36); ctx.lineTo(x + dx, y); ctx.stroke();
      }
      ctx.fillStyle = "#140c29"; ctx.beginPath(); ctx.roundRect(x-64,y-52,128,104,17);
      ctx.fill(); ctx.strokeStyle = color; ctx.stroke();
      for (const dy of [-42,42]) for (let i = -4; i <= 4; i++) {
        ctx.fillStyle = i % 2 ? "#ffe282" : color;
        ctx.beginPath(); ctx.arc(x + i * 12, y + dy, 2.4, 0, TAU); ctx.fill();
      }
      neonText(ctx, side < 0 ? "KAFBOÎTE" : "KAFBAR", x, y-12, 24, color, color);
      neonText(ctx, side < 0 ? "♥ !love ♥" : "★ ★ ★", x, y+17, 16, "#fff1bd", color);
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const px = 640 + side * (95 + 22 * i);
        ctx.beginPath(); ctx.moveTo(px, 493); ctx.lineTo(px + side * 45, 445);
        ctx.lineTo(640 + side * 243, 445); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function paintBack(ctx) {
    if (Maps.desktop) marquee(ctx);
    truss(ctx);
    bezel(ctx);
    exitDoor(ctx);
    standee(ctx);
    for (const { x } of SPEAKERS) speakerStack(ctx, x);
    booth(ctx);
    bar(ctx);
    if (!Maps.desktop) {
      neonText(ctx, "KAFBOÎTE", 208, 120, 44, "#ff6fc4", "#ff2e9a");
      neonText(ctx, "♥ !love ♥", 208, 168, 20, "#ffd1ea", "#ff4fb0");
      neonText(ctx, "KAFBAR", 1133, 262, 36, "#62d9ff", "#1aa8ff");
    }
    neonText(ctx, "‹ NOUVELLE KAFBOÎTE", 150, 686, 14, "#ffd1ea", "#ff4fb0");
  }

  // La poutre d'éclairage au plafond et ses projecteurs.
  function truss(ctx) {
    stroke(ctx, [[0, 30], [W, 30]], { width: 10, color: INK, inner: "#4a4458", innerWidth: 6 });
    for (let x = 10; x < W; x += 22) stroke(ctx, [[x, 26], [x + 11, 34]], { width: 2, color: "rgba(160, 150, 190, .5)" });
    for (const x of HEADS) {
      paint(ctx, hand([[x - 9, 34], [x + 9, 34], [x + 7, 50], [x - 7, 50]], { seed: x, amp: 0.2 }), { fill: "#2a2533", light: "rgba(255,255,255,.2)", shine: [1, 1], line: 2 });
    }
    stroke(ctx, [[BALL.x, 34], [BALL.x, BALL.y - BALL.r]], { width: 2.4, color: INK });
  }
  const HEADS = [150, 320, 960, 1130];

  // Cadre de l'écran géant, et le bandeau lumineux en dessous (le titre défile, voir animate).
  function bezel(ctx) {
    const { x, y, w, h } = SCREEN;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 14, y - 14, w + 28, h + 28);
    ctx.rect(x, y, w, h);
    ctx.fillStyle = "#0d0b12";
    ctx.fill("evenodd");
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x - 14, y - 14, w + 28, h + 28);
    ctx.strokeStyle = "rgba(255, 79, 176, .8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 8, y - 8, w + 16, h + 16);
    ctx.restore();
    paint(ctx, hand([[x - 4, y + h + 18], [x + w + 4, y + h + 18], [x + w + 4, y + h + 42], [x - 4, y + h + 42]], { seed: 3, amp: 0.2 }), { fill: "#07040b", line: 2.6, heavy: false });
    // Petite plaque Immigré Production sous le bandeau.
    paint(ctx, hand([[x + w / 2 - 40, y + h + 48], [x + w / 2 + 40, y + h + 48], [x + w / 2 + 40, y + h + 76], [x + w / 2 - 40, y + h + 76]], { seed: 4, amp: 0.2 }), { fill: "#d6b77c", line: 2, heavy: false });
    Maps.imageContain(ctx, IMG.plaque, x + w / 2 - 38, y + h + 49, 76, 26);
  }

  function exitDoor(ctx) {
    const { x } = DOOR;
    // Escalier qui remonte vers la rue.
    for (let i = 0; i < 6; i += 1) {
      paint(ctx, hand([[x - 28 + i * 2, FLOOR - 16 - i * 18], [x + 28 - i * 2, FLOOR - 16 - i * 18], [x + 28 - i * 2, FLOOR - 4 - i * 18], [x - 28 + i * 2, FLOOR - 4 - i * 18]], { seed: 10 + i, amp: 0.2 }), { fill: "#5a3a6e", line: 1.8, heavy: false });
    }
    const frame = hand([[x - 36, FLOOR + 2], [x - 36, 470], [x, 446], [x + 36, 470], [x + 36, FLOOR + 2]], { seed: 9, amp: 0.4, round: 1 });
    stroke(ctx, frame, { width: 7, color: INK, inner: "#c06a96", innerWidth: 4 });
    paint(ctx, hand([[x - 30, 418], [x + 30, 418], [x + 30, 436], [x - 30, 436]], { seed: 8, amp: 0.2, round: 2 }), { fill: "#0b1a10", line: 2, heavy: false });
    neonText(ctx, "SORTIE", x, 427.5, 12, "#5dff8a", "#22ff66");
  }

  // Le grand panneau découpé de Kafkalino et sa bande : le pied en carton et l'ombre au sol ici,
  // le panneau lui-même dans animate (il se dandine en rythme).
  const STANDEE = { x: 212, h: 168 };
  function standee(ctx) {
    if (!IMG.fete) return;
    ctx.save();
    ctx.translate(STANDEE.x, FLOOR);
    ctx.scale(1, 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, TAU);
    ctx.fillStyle = "rgba(0, 0, 0, .35)";
    ctx.fill();
    ctx.restore();
    paint(ctx, hand([[STANDEE.x - 8, FLOOR], [STANDEE.x + 8, FLOOR], [STANDEE.x + 26, FLOOR - 50], [STANDEE.x + 14, FLOOR - 52]], { seed: 20, amp: 0.2 }), { fill: "#9c7a52", line: 1.8, heavy: false });
  }

  function standeeDance(ctx, t) {
    const image = IMG.fete;
    if (!image) return;
    const w = (image.width / image.height) * STANDEE.h;
    const hit = kick(t);
    ctx.save();
    ctx.translate(STANDEE.x, FLOOR - 2);
    ctx.rotate(Math.sin(beatOf(t) * Math.PI) * 0.035);
    ctx.scale(1 + hit * 0.015, 1 - hit * 0.02);
    ctx.drawImage(image, -w / 2, -STANDEE.h, w, STANDEE.h);
    ctx.restore();
  }

  function speakerStack(ctx, x) {
    const box = (x1, x2, top, bottom, seed) => paint(ctx, hand([[x1, top], [x2, top], [x2, bottom], [x1, bottom]], { seed, amp: 0.4 }), { fill: "#1c1a22", dark: "rgba(0,0,0,.4)", light: "rgba(255,255,255,.12)", shadow: [5, 0], shine: [3, 0], line: 3 });
    box(x - 44, x + 44, LOW, FLOOR + 2, x);
    box(x - 34, x + 34, HIGH, LOW, x + 1);
    // Plaque Immigré sur le caisson du bas.
    Maps.imageContain(ctx, IMG.ip, x - 10, FLOOR - 26, 20, 20);
  }

  // La cabine du DJ : platines, logo rond d'Immigré Production sur la façade.
  function booth(ctx) {
    const { x1, x2, top } = BOOTH;
    paint(ctx, hand([[x1, top], [x2, top], [x2 - 8, FLOOR + 2], [x1 + 8, FLOOR + 2]], { seed: 30, amp: 0.4 }), {
      fill: "#2a1640", dark: "rgba(0,0,0,.45)", light: "rgba(255, 150, 230, .2)", shadow: [6, 0], shine: [3, 0], line: 3,
      texture: (c) => {
        c.strokeStyle = "rgba(255, 79, 176, .35)";
        c.lineWidth = 2;
        for (let x = x1 + 18; x < x2; x += 18) {
          c.beginPath();
          c.moveTo(x, top + 8);
          c.lineTo(x - 8, FLOOR);
          c.stroke();
        }
      },
    });
    board(ctx, x1 - 6, top, x2 + 6, top, 8);
    const cx = (x1 + x2) / 2;
    paint(ctx, circlesPath([[cx, top + 36, 24]]), { fill: "#d6b77c", line: 2.6, heavy: false });
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, top + 36, 22, 0, TAU);
    ctx.clip();
    Maps.imageCover(ctx, IMG.ip, cx - 22, top + 14, 44, 44);
    ctx.restore();
  }

  function board(ctx, x1, y1, x2, y2, thick) {
    Props.board(ctx, x1, y1, x2, y2, thick, 31, { fill: "#4b2b66", dark: "rgba(0,0,0,.4)", light: "rgba(255, 190, 240, .35)" });
  }

  // Le bar : comptoir, étagères de bouteilles, chopes (!tchinetchine), tabourets.
  function bar(ctx) {
    const { x1, x2, top } = BAR;
    // Étagères et bouteilles au mur.
    const random = seeded(40);
    for (const shelf of [326, 380]) {
      Props.board(ctx, x1 + 10, shelf, x2 - 6, shelf, 6, shelf, { fill: "#6b4a7e", dark: "rgba(0,0,0,.4)", light: "rgba(255,255,255,.2)" });
      for (let x = x1 + 22; x < x2 - 14; x += 16 + random() * 6) {
        const h = 22 + random() * 14;
        const color = ["#3fae6a", "#c94a4a", "#e0b04a", "#5a7ad6", "#b05ad6"][Math.floor(random() * 5)];
        paint(ctx, hand([[x - 4, shelf - h * 0.6], [x - 2, shelf - h], [x + 2, shelf - h], [x + 4, shelf - h * 0.6], [x + 5, shelf], [x - 5, shelf]], { seed: x, amp: 0.1 }), { fill: color, light: "rgba(255,255,255,.5)", shine: [1, 1], line: 1.6, heavy: false });
      }
    }
    paint(ctx, hand([[x1, top + 4], [x2, top + 4], [x2, FLOOR + 2], [x1, FLOOR + 2]], { seed: 41, amp: 0.4 }), {
      fill: "#3a1f4f", dark: "rgba(0,0,0,.45)", light: "rgba(98, 217, 255, .18)", shadow: [6, 0], shine: [3, 0], line: 3,
      texture: (c) => {
        c.fillStyle = "rgba(98, 217, 255, .5)";
        c.fillRect(x1, top + 30, x2 - x1, 3);
      },
    });
    Props.board(ctx, x1 - 8, top, x2 + 8, top, 10, 42, { fill: "#b9773e", dark: "rgba(90, 40, 10, .45)", light: "rgba(255, 210, 150, .45)" });
    // Deux chopes sur le comptoir.
    for (const x of [1060, 1196]) {
      paint(ctx, hand([[x - 8, top - 22], [x + 8, top - 22], [x + 8, top], [x - 8, top]], { seed: x, amp: 0.2 }), { fill: "rgba(255, 200, 60, .9)", light: "rgba(255,255,255,.5)", shine: [1, 1], line: 2, heavy: false });
      paint(ctx, circlesPath([[x - 4, top - 24, 5], [x + 3, top - 25, 5]]), { fill: "#fffaf0", line: 1.6, heavy: false, union: true });
    }
    if (IMG.tchin) Maps.imageContain(ctx, IMG.tchin, 1112, top - 44, 40, 40);
    for (const x of STOOLS) {
      stroke(ctx, [[x, 598], [x, FLOOR]], { width: 5, color: INK, inner: "#9aa0b4", innerWidth: 2.6 });
      stroke(ctx, [[x - 10, FLOOR], [x + 10, FLOOR]], { width: 4, color: INK, inner: "#9aa0b4", innerWidth: 2 });
      paint(ctx, hand([[x - 15, 594], [x + 15, 594], [x + 13, 602], [x - 13, 602]], { seed: x + 2, amp: 0.2, round: 2 }), { fill: "#ff4fa3", light: "rgba(255,255,255,.4)", shine: [1, 1], line: 2.2 });
    }
  }

  // ---------- Ce qui bouge ----------

  let ticker = 0;
  let lastT = 0;
  const objectSeen = new WeakMap();
  const objectHits = [];
  let crowdDance = false;
  let crowdDanceAt = -99;
  let stoolToastAt = -99;
  let stoolsBefore = 0;

  // Face B · une virée en synthwave. Le ciel et la ville restent en mémoire,
  // seuls la route, la voiture et les flocons changent entre deux images.
  let highway;
  const calmShow = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function clubSky(c, winter) {
    const sky = c.createLinearGradient(0, 0, 0, 180);
    sky.addColorStop(0, "#120c41");
    sky.addColorStop(.5, winter ? "#2253a3" : "#6e269a");
    sky.addColorStop(.84, winter ? "#34d7ca" : "#fa4588");
    sky.addColorStop(1, winter ? "#dfffee" : "#ffbc5f");
    c.fillStyle = sky; c.fillRect(0, 0, 448, 180);
    for (let i = 0; i < 80; i++) {
      const x = i * 139 % 448, y = i*i * 13 % 133;
      c.fillStyle = i % 2 ? "#ffffffae" : "#ffd980";
      c.fillRect(x, y, 2, 2);
      if (i % 7 === 0) { c.fillRect(x-2, y, 6, 1); c.fillRect(x, y-3, 1, 7); }
    }
    c.save();
    c.beginPath(); c.arc(224, 124, 66, 0, TAU);
    c.shadowBlur = 32; c.shadowColor = winter ? "#c0fffb" : "#ff862d";
    const sun = c.createLinearGradient(0, 73, 0, 170);
    sun.addColorStop(0, winter ? "#ffffed" : "#fffca6");
    sun.addColorStop(1, winter ? "#89def9" : "#ff734b");
    c.fillStyle = sun; c.fill(); c.clip(); c.shadowBlur = 0;
    for (let y = 103; y < 175; y += 11) {
      c.fillStyle = sky; c.fillRect(150, y, 150, 2 + (y-100) / 17);
    }
    c.restore();
    // Les fenêtres suivent une trame stable, même lorsque la salle est rechargée.
    for (const side of [-1, 1]) {
      c.save(); c.translate(224, 173); c.scale(side, 1);
      for (let i = 0; i < 17; i++) {
        const x = 26 + i * 13, h = 3 + x * (.24 + .18 * Math.sin(i*21 + side));
        c.fillStyle = winter ? "#234182" : "#451978";
        c.fillRect(x,-h,15,h+1); c.fillRect(x+6,-h-9,2,11);
        c.fillStyle = winter ? "#b3fff5" : "#ff81ce";
        c.fillRect(x,-h,15,2);
        for (let y = 7; y < h; y += 6) c.fillRect(x + (y % 4 ? 3 : 7), y-h, 6, 2);
      }
      for (let i = 0; i < 4; i++) {
        c.save(); c.translate(76+i*44,1); c.scale(.34+i*.31,.34+i*.31);
        c.fillStyle = "#14113c";
        c.fillRect(-3,-96,6,96);
        if (winter) {
          for (let y = -53; y >= -123; y -= 18) {
            const w = 28+(y+53)*.21;
            c.beginPath(); c.moveTo(0,y); c.lineTo(w,y+40); c.lineTo(-w,y+40); c.fill();
            c.fillStyle = "#c5faff"; c.beginPath(); c.moveTo(0,y); c.lineTo(w*.7,y+28);
            c.lineTo(1,y+19); c.lineTo(-w*.8,y+30); c.fill(); c.fillStyle = "#14113c";
          }
        } else {
          c.translate(0,-95);
          for (let j = 0; j < 7; j++) {
            c.rotate(TAU/7);
            c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(22,-31,47,-2);
            c.quadraticCurveTo(23,-10,0,4); c.fill();
          }
        }
        c.restore();
      }
      c.restore();
    }
    c.fillStyle = "#1c144d"; c.fillRect(0,173,448,79);
    for (let i = -10; i <= 10; i++) {
      c.beginPath(); c.moveTo(224 + i*6,173); c.lineTo(224 + i*94,252);
      c.strokeStyle = Math.abs(i) === 2 ? "#ffd577" : winter ? "#4cb8f7" : "#cc45cc";
      c.lineWidth = Math.abs(i) === 2 ? 3 : 1.3; c.stroke();
    }
  }

  function retroShow(ctx, t) {
    if (!Maps.desktop || window.WorldScreen?.hasPicture?.()) return;
    const winter = !!window.WorldNoel?.on();
    const calm = window.kafMotionReduced ?? calmShow?.matches;
    if (!highway || highway.winter !== winter) {
      const sky = document.createElement("canvas");
      sky.width = SCREEN.w; sky.height = SCREEN.h;
      clubSky(sky.getContext("2d"), winter);
      highway = { sky, winter, canvas: sky.cloneNode() };
    }
    const frame = calm ? 0 : Math.floor(t * 24);
    if (frame !== highway.frame) {
      highway.frame = frame;
      const c = highway.canvas.getContext("2d");
      c.drawImage(highway.sky, 0, 0);
      cruise(c, frame / 24, winter);
    }
    ctx.drawImage(highway.canvas, SCREEN.x, SCREEN.y);
  }

  function cruise(c, t, winter) {
    c.fillStyle = winter ? "#81fff7" : "#ff5eca";
    for (let i = 0; i < 8; i++) {
      const f = (i + t * 5) % 8 / 8;
      c.fillRect(0, 173 + f*f*79, 448, .6 + 2*f);
    }
    c.save(); c.translate(224 + 24 * Math.sin(t * .93), 218 + Math.sin(t*7));
    const ink = "#150932", body = winter ? "#e73559" : "#a633e2";
    c.lineJoin = "round"; c.strokeStyle = ink; c.lineWidth = 3;
    c.fillStyle = "#66dbff88"; c.beginPath(); c.ellipse(0,15,77,9,0,0,TAU); c.fill();
    c.fillStyle = ink;
    for (const x of [-52,36]) c.fillRect(x,0,16,19);
    if (winter) {
      for (const x of [-19,1]) {
        c.fillStyle = x < 0 ? "#ed3654" : "#01988a"; c.fillRect(x,-45,18,16);
        c.fillStyle = "#ffe078"; c.fillRect(x+7,-47,4,18); c.fillRect(x-2,-44,22,4);
      }
    }
    c.fillStyle = body;
    c.beginPath(); c.moveTo(-57,10); c.lineTo(-61,-9); c.lineTo(-46,-14);
    c.lineTo(-31,-31); c.lineTo(31,-31); c.lineTo(46,-14); c.lineTo(61,-9); c.lineTo(57,10);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#29215e"; c.beginPath(); c.moveTo(-39,-14); c.lineTo(-29,-28);
    c.lineTo(29,-28); c.lineTo(39,-14); c.fill();
    c.fillStyle = "#85f8ff"; c.fillRect(-31,-24,62,2); c.fillRect(-34,-20,68,2);
    c.fillStyle = ink; c.fillRect(-57,-6,114,14);
    for (const side of [-1,1]) {
      c.fillStyle = "#ff446e";
      for (let i = 0; i < 3; i++) c.fillRect(side*(29 + i*10)-4,-4,8,7);
      c.fillStyle = "#fff1bd"; c.fillRect(side*39-14,-3,28,2);
    }
    c.fillStyle = "#fff3c3"; c.fillRect(-21,-5,42,12);
    c.textAlign = "center"; c.font = "900 9px Arial"; c.fillStyle = ink; c.fillText("KAF 85",0,4);
    c.fillStyle = winter ? "#f7ffff" : "#ff96ff"; c.fillRect(-60,-11,120,3);
    c.restore();
    if (winter) for (let i = 0; i < 42; i++) {
      c.fillStyle = "#ffffffcf"; const r = 1 + i % 3;
      c.fillRect((i*37 + t*8) % 448, (i*57 + t*(20+r*7)) % 252, r, r);
    }
    c.fillStyle = "#18043e23";
    for (let y = 0; y < 252; y += 4) c.fillRect(0,y,448,1);
  }

  function animate(ctx, t, crowd) {
    retroShow(ctx, t);
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const hit = kick(t);
    oldClubMoments(ctx, t, crowd, dt);
    danceFloor(ctx, t, crowd);
    partyRipples(ctx, t, crowd);
    standeeDance(ctx, t);
    dj(ctx, t);
    for (const { x } of SPEAKERS) cones(ctx, x, hit);
    tickerText(ctx, t, dt);
    discoBall(ctx, t);
    loveSconces(ctx, t);
    // Faisceaux des projecteurs et taches de la boule à facettes, à côté de l'écran.
    ctx.save();
    outsideScreen(ctx);
    ctx.globalCompositeOperation = "screen";
    HEADS.forEach((x, i) => beam(ctx, x, t, i, hit));
    spots(ctx, t);
    ctx.restore();
  }

  // Les caissons répondent aux bonds, la piste s'allume en chœur et les tabourets font trinquer.
  function oldClubMoments(ctx, t, crowd, dt) {
    if (!Maps.desktop) return;
    for (const person of crowd) {
      const body = person.body;
      const was = objectSeen.get(person);
      if (was && body.landed !== was.landed && body.ground) {
        const x = body.x, y = body.y;
        const speaker = SPEAKERS.find(({ x: sx }) => Math.abs(x - sx) < 50 && (Math.abs(y - LOW) < 10 || Math.abs(y - HIGH) < 10));
        if (speaker) {
          objectHits.push({ x: speaker.x, y, at: t, side: speaker.x < W / 2 ? -1 : 1 });
          if (objectHits.length > 8) objectHits.shift();
        }
        if (body.ground.x1 === BOOTH.x1 && body.ground.x2 === BOOTH.x2) {
          objectHits.push({ x: (BOOTH.x1 + BOOTH.x2) / 2, y: BOOTH.top, at: t, side: 0 });
          if (objectHits.length > 8) objectHits.shift();
        }
      }
      objectSeen.set(person, { landed: body.landed });
    }
    for (let i = objectHits.length - 1; i >= 0; i -= 1) {
      const pulse = objectHits[i], age = t - pulse.at;
      if (age > 0.9) { objectHits.splice(i, 1); continue; }
      if (age < 0) continue;
      const k = age / 0.9;
      ctx.save();
      outsideScreen(ctx);
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = pulse.side ? "#62d9ff" : "#ffd23e";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(pulse.x, pulse.y, 12 + k * 48, 4 + k * 14, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    const dancers = crowd.filter((p) => p.body.dance && p.body.x >= DANCE.x1 && p.body.x <= DANCE.x2 && Math.abs(p.body.y - FLOOR) < 48).length;
    if (dancers >= 3 && !crowdDance) crowdDanceAt = t;
    crowdDance = dancers >= 3;
    const chorus = t - crowdDanceAt;
    if (chorus >= 0 && chorus < 1.8) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, chorus * 4, (1.8 - chorus) * 2) * Math.min(1, dt * 12 + 0.35);
      ctx.textAlign = "center"; ctx.font = `700 18px ${SIGN}`;
      ctx.fillStyle = "#ff5fb4"; ctx.strokeStyle = "rgba(26,16,34,.9)"; ctx.lineWidth = 4;
      ctx.strokeText("LA PISTE EST À VOUS !", (DANCE.x1 + DANCE.x2) / 2, FLOOR - 68);
      ctx.fillText("LA PISTE EST À VOUS !", (DANCE.x1 + DANCE.x2) / 2, FLOOR - 68);
      ctx.restore();
    }
    const stools = crowd.filter((p) => p.body.sit && STOOLS.some((x) => Math.abs(p.body.x - x) < 18)).length;
    if (stools >= 2 && stoolsBefore < 2) stoolToastAt = t;
    stoolsBefore = stools;
    const toast = t - stoolToastAt;
    if (toast >= 0 && toast < 1.6) {
      ctx.save(); ctx.globalAlpha = Math.min(1, toast * 5, (1.6 - toast) * 2);
      ctx.fillStyle = "#ffd23e"; ctx.textAlign = "center"; ctx.font = `700 15px ${SIGN}`;
      ctx.fillText("SERVICE AU COMPTOIR !", (BAR.x1 + BAR.x2) / 2, BAR.top - 24 - toast * 8);
      ctx.restore();
    }
  }

  // Dans l'appli, chaque danseur lance une onde lumineuse sur les dalles au rythme du morceau.
  function partyRipples(ctx, t, crowd) {
    if (!Maps.desktop) return;
    const dancers = crowd.filter((p) => Math.abs(p.body.y - FLOOR) < 5 && p.body.x >= DANCE.x1 && p.body.x <= DANCE.x2);
    if (!dancers.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.lineWidth = 2;
    dancers.forEach((p, i) => {
      const phase = ((t * 44 + i * 17) % 42) / 42;
      ctx.globalAlpha = (1 - phase) * 0.24;
      ctx.strokeStyle = i % 2 ? "#62d9ff" : "#ff5fb4";
      ctx.beginPath();
      ctx.ellipse(p.body.x, FLOOR + 10, 5 + phase * 25, 2 + phase * 7, 0, 0, TAU);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Piste : dalles qui changent de couleur à chaque temps, plus vives sous ceux qui y sont.
  const TILE = 32;
  const TILE_COLORS = ["255, 79, 176", "98, 217, 255", "255, 210, 62", "142, 105, 255"];
  function danceFloor(ctx, t, crowd) {
    const beat = Math.floor(beatOf(t));
    const hit = kick(t);
    for (let x = DANCE.x1, i = 0; x < DANCE.x2; x += TILE, i += 1) {
      const under = crowd.some((p) => Math.abs(p.body.x - (x + TILE / 2)) < TILE * 0.6 && Math.abs(p.body.y - FLOOR) < 4);
      const color = TILE_COLORS[(i + beat) % TILE_COLORS.length];
      const lit = (i + beat) % 3 === 0;
      const alpha = under ? 0.85 : lit ? 0.35 + hit * 0.3 : 0.1;
      ctx.fillStyle = `rgba(${color}, ${alpha})`;
      ctx.fillRect(x + 2, FLOOR + 2, TILE - 4, 18);
      if (under || lit) {
        const glow = ctx.createLinearGradient(0, FLOOR, 0, FLOOR - 60);
        glow.addColorStop(0, `rgba(${color}, ${alpha * 0.35})`);
        glow.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(x, FLOOR - 60, TILE, 60);
      }
    }
  }

  // DJ Kafka : la tête du live (lunettes bleues), casque sur les oreilles, qui hoche la tête en rythme.
  function dj(ctx, t) {
    const x = (BOOTH.x1 + BOOTH.x2) / 2;
    const nod = kick(t) * 4;
    const sway = Math.sin(beatOf(t) * Math.PI) * 3;
    // Le corps (chemise à carreaux), derrière la cabine.
    paint(ctx, hand([[x - 24 + sway, BOOTH.top - 34], [x + 24 + sway, BOOTH.top - 34], [x + 28, BOOTH.top + 2], [x - 28, BOOTH.top + 2]], { seed: 50, amp: 0.3, round: 4 }), {
      fill: "#d9724a", line: 2.6, heavy: false,
      texture: (c) => {
        c.strokeStyle = "rgba(255, 240, 220, .55)";
        c.lineWidth = 2;
        for (let k = -30; k < 30; k += 9) {
          c.beginPath();
          c.moveTo(x + k, BOOTH.top - 40);
          c.lineTo(x + k, BOOTH.top + 4);
          c.moveTo(x - 32, BOOTH.top - 30 + (k + 30) * 0.6);
          c.lineTo(x + 32, BOOTH.top - 30 + (k + 30) * 0.6);
          c.stroke();
        }
      },
    });
    // Bras sur les platines (l'un scratche).
    const scratch = Math.sin(t * 9) * 5;
    stroke(ctx, [[x - 20 + sway, BOOTH.top - 26], [x - 40, BOOTH.top - 10], [x - 52 + scratch, BOOTH.top - 4]], { width: 7, color: INK, inner: "#f0c19a", innerWidth: 4 });
    stroke(ctx, [[x + 20 + sway, BOOTH.top - 26], [x + 40, BOOTH.top - 12], [x + 50, BOOTH.top - 4]], { width: 7, color: INK, inner: "#f0c19a", innerWidth: 4 });
    // La tête.
    const hy = BOOTH.top - 58 + nod;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + sway, hy, 22, 0, TAU);
    ctx.fillStyle = "#3a2a20";
    ctx.fill();
    ctx.clip();
    if (IMG.star) Maps.imageCover(ctx, IMG.star, x + sway - 22, hy - 22, 44, 44);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x + sway, hy, 22, 0, TAU);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Casque.
    ctx.beginPath();
    ctx.arc(x + sway, hy - 2, 25, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#1a1a1f";
    ctx.stroke();
    for (const side of [-1, 1]) paint(ctx, circlesPath([[x + sway + side * 23, hy + 2, 7]]), { fill: "#26262e", line: 2, heavy: false });
    // Platines devant lui.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x + side * 52, BOOTH.top - 4);
      ctx.scale(1, 0.32);
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, TAU);
      ctx.fillStyle = "#121016";
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.rotate(t * 4 * side);
      ctx.fillStyle = "#ff4fa3";
      ctx.fillRect(-2, -14, 4, 8);
      ctx.restore();
    }
  }

  // Membranes des enceintes qui cognent sur le temps.
  function cones(ctx, x, hit) {
    for (const [cy, r] of [[LOW + 28, 22], [HIGH + 30, 17], [HIGH + 66, 9]]) {
      const k = 1 + hit * 0.12;
      paint(ctx, circlesPath([[x, cy, r * k]]), { fill: "#2e2b36", light: "rgba(255,255,255,.18)", shine: [2, 2], line: 2.4, heavy: false });
      paint(ctx, circlesPath([[x, cy, r * 0.38 * k]]), { fill: "#0f0d13", line: 1.6, heavy: false });
    }
  }

  // Bandeau sous l'écran : le titre en cours qui défile.
  function tickerText(ctx, t, dt) {
    const { x, y, w, h } = SCREEN;
    const title = `♪  ${window.WorldScreen?.nowPlaying(t) || "KAFBOÎTE"}  ♪  `;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y + h + 19, w, 22);
    ctx.clip();
    ctx.font = `700 14px ${SIGN}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const width = ctx.measureText(title).width;
    ticker = (ticker + dt * 60) % width;
    ctx.fillStyle = "#ff6fc4";
    ctx.shadowColor = "#ff2e9a";
    ctx.shadowBlur = 8;
    for (let px = x - ticker; px < x + w; px += width) ctx.fillText(title, px, y + h + 30.5);
    ctx.restore();
  }

  // La boule à facettes qui tourne.
  function discoBall(ctx, t) {
    const { x, y, r } = BALL;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = "#9aa0b4";
    ctx.fill();
    ctx.clip();
    const spin = (t * 0.8) % 1;
    for (let row = -3; row <= 3; row += 1) {
      for (let col = -4; col <= 4; col += 1) {
        const fx = x + (col + spin) * 6;
        const fy = y + row * 6;
        const shine = Math.sin(col * 1.7 + row * 2.3 + t * 3) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(${shine > 0.7 ? "255, 230, 250" : "120, 125, 150"}, 1)`;
        ctx.fillRect(fx - 2.6, fy - 2.6, 5.2, 5.2);
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Petites taches de lumière renvoyées par la boule, qui balaient les murs.
  const SPOTS = Array.from({ length: 26 }, (_, i) => {
    const random = seeded(300 + i);
    return { a: random() * TAU, d: 120 + random() * 520, hue: Math.floor(random() * 4) };
  });
  function spots(ctx, t) {
    for (const spot of SPOTS) {
      const a = spot.a + t * 0.35;
      const x = BALL.x + Math.cos(a) * spot.d * 1.4;
      const y = BALL.y + 200 + Math.sin(a * 1.3) * spot.d * 0.45;
      if (x < -20 || x > W + 20) continue;
      ctx.fillStyle = `rgba(${TILE_COLORS[spot.hue]}, .3)`;
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 4.5, 0, 0, TAU);
      ctx.fill();
    }
  }

  // Faisceaux des projecteurs : ils balaient la salle, changent de couleur toutes les 8 mesures.
  function beam(ctx, x, t, i, hit) {
    const angle = Math.sin(t * 0.7 + i * 1.9) * 0.55;
    const color = TILE_COLORS[(i + Math.floor(beatOf(t) / 32)) % TILE_COLORS.length];
    const length = 700;
    const spread = 0.09;
    ctx.save();
    ctx.translate(x, 50);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, 0, 0, length);
    g.addColorStop(0, `rgba(${color}, ${0.32 + hit * 0.2})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
    ctx.lineTo(Math.tan(spread) * length, length);
    ctx.lineTo(-Math.tan(spread) * length, length);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Appliques « ampoule du Love » le long des murs, avec leur lueur rose.
  const SCONCES = [[300, 372], [980, 372], [40, 300], [1240, 300]];
  function loveSconces(ctx, t) {
    SCONCES.forEach(([x, y], i) => {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const flick = 0.85 + 0.15 * Math.sin(t * 17 + i * 2);
      const glow = ctx.createRadialGradient(x, y - 18, 2, x, y - 18, 90);
      glow.addColorStop(0, `rgba(255, 110, 210, ${0.5 * flick})`);
      glow.addColorStop(1, "rgba(255, 60, 170, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 90, y - 108, 180, 180);
      ctx.restore();
      if (IMG.love) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.3);
        ctx.drawImage(IMG.love, -34 * 0.2, -224 * 0.2, 164 * 0.2, 230 * 0.2);
        ctx.restore();
      }
      heart(ctx, x + 2, y + 8, 5);
      ctx.fillStyle = "#3a2140";
      ctx.fill();
    });
  }

  Maps.define({
    id: "vieilleboite",
    name: "L'ancienne Kafboîte",
    indoor: true,
    spawn: { x: 150, y: FLOOR },
    surfaces,
    climbs: [],
    screen: SCREEN,
    bar: { x1: BAR.x1 - 20, x2: W, top: BAR.top, tap: 1133, slide: [BAR.x1 + 14, BAR.x2 - 14] },
    exits: [
      { to: "kafville", door: { x: DOOR.x, w: DOOR.w }, spawn: { x: 1166, y: 508, d: -1 } },
      { side: "left", to: "boite", spawn: { x: 1236, y: 600, d: -1 } },
    ],
    paintSky,
    paintBack,
    animate,
  });

})();
