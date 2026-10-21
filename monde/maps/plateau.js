/* Le Plateau — l'intérieur du studio TV de « Qui veut gagner des Kafpoints ».
   On y entre par la porte du studio de Kafville (à droite) ou par la loge des Toits (à gauche).
   L'écran rond au logo du jeu, les gradins et leur public, les deux fauteuils (Mr SkyJames et le
   candidat), le buzzer doré, la grue caméra qui balance sa nacelle, la passerelle de la régie.
   Mr SkyJames se balade sur le plateau à l'heure commune (tout le monde le voit au même endroit) ;
   ses réactions au buzzer et au fauteuil du candidat, elles, sont jouées chez chacun.
   Musique : les thèmes du jeu (WorldSound, ambiance « plateau ») et ses jingles au buzzer.
   Chemins : sol → gradins ; scène → buzzer (saute dessus) ; sol → nacelle de la grue → passerelle ; échelle → passerelle. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { sparkle } = Props;
  const { W, H, IMG } = Maps;
  const { INK, paint, hand, stroke, vertical, terrain, seeded, lerp, circlesPath } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];
  const sound = () => window.WorldSound;

  // ---------- Géométrie ----------

  const FLOOR = 640;
  const STAGE = { x1: 460, x2: 820, y: 606 };
  const land = terrain([[-40, FLOOR], [420, FLOOR], [STAGE.x1, STAGE.y], [STAGE.x2, STAGE.y], [860, FLOOR], [1320, FLOOR]], { step: 4, every: 10 });
  const gy = land.heightAt;

  const SCREEN = { x: 640, y: 292, r: 150 };
  const TIERS = [
    { x1: 170, x2: 420, y: 598 },
    { x1: 170, x2: 340, y: 556 },
    { x1: 170, x2: 262, y: 514 },
  ];
  const HOST_CHAIR = { x: 560, seat: 572 };
  const HOT_SEAT = { x: 720, seat: 572 };
  const BUZZER = { x: 640, top: 584 };
  const GANTRY = { x1: 900, x2: 1266, y: 250 };
  const LADDER = { x1: 1238, x2: 1260 };
  const DOOR_LEFT = { x: 80, w: 56 };
  const DOOR_RIGHT = { x: 1176, w: 56 };

  // La grue : un bras qui pivote lentement, sa nacelle suit (plateforme mobile sur l'horloge commune).
  const CRANE = { x: 1104, y: 430, arm: 214 };
  const craneAngle = (t) => -0.12 + Math.sin(t * 0.32) * 0.48;
  const craneEnd = (t) => {
    const a = craneAngle(t);
    return [CRANE.x - Math.cos(a) * CRANE.arm, CRANE.y - Math.sin(a) * CRANE.arm];
  };
  const [restX, restY] = craneEnd(0);
  const craneMove = (t) => {
    const [x, y] = craneEnd(t);
    return [x - restX, y - restY];
  };

  const hotSeat = { x1: HOT_SEAT.x - 14, x2: HOT_SEAT.x + 14, y1: HOT_SEAT.seat, y2: HOT_SEAT.seat, seat: true };
  const buzzer = { x1: BUZZER.x - 17, x2: BUZZER.x + 17, y1: BUZZER.top, y2: BUZZER.top };

  const surfaces = [
    ...land.surfaces,
    ...TIERS.map((tier) => ({ x1: tier.x1, x2: tier.x2, y1: tier.y, y2: tier.y, seat: true })),
    { x1: HOST_CHAIR.x - 14, x2: HOST_CHAIR.x + 14, y1: HOST_CHAIR.seat, y2: HOST_CHAIR.seat, seat: true },
    hotSeat,
    buzzer,
    { x1: restX - 26, x2: restX + 26, y1: restY + 14, y2: restY + 14, move: craneMove },
    { x1: GANTRY.x1, x2: GANTRY.x2, y1: GANTRY.y, y2: GANTRY.y },
  ];

  const climbs = [
    { x1: LADDER.x1, x2: LADDER.x2, y1: GANTRY.y + 2, y2: FLOOR + 2 },
  ];

  // ---------- Mr SkyJames ----------

  const POSE_FILES = {
    point: "01_pointe_camera", headset: "02_pouce_leve_casque", think: "04_reflexion", evil: "05_machiavelique",
    side: "06_pointe_sur_le_cote", stop: "07_stop", money: "08_argent", thumb: "09_pouce_simple", thumbs: "10_double_pouce",
    shush: "11_chut", heart: "12_coeur_mains", cup: "13_tasse", surprise: "14_surprise", idea: "15_idee_tempe",
    cool: "16_lunettes", win: "17_victoire",
  };
  // Chargées à part (pas besoin de les attendre pour afficher les autres cartes).
  const POSES = {};
  for (const [key, file] of Object.entries(POSE_FILES)) {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => { POSES[key] = image; };
    image.src = `/assets/games/kafmillion-media/presenter/${file}.png`;
  }

  // Ce qu'il raconte en se baladant (une réplique par arrêt, la même pour tout le monde).
  const TALK = [
    ["Bonsoir et bienvenue dans Qui veut gagner des Kafpoints !", "heart"],
    ["Ce soir, 1 000 Kafpoints sont en jeu.", "money"],
    ["Installe-toi dans le fauteuil, on commence.", "side"],
    ["Le plateau se tait…", "shush"],
    ["C'est votre dernière kafouille ?", "evil"],
    ["Toute la salle retient son souffle.", "surprise"],
    ["Applaudissez bien fort !", "thumbs"],
    ["On se retrouve après la pub.", "cup"],
    ["Réfléchis bien.", "think"],
    ["Le buzzer, là. T'oses pas.", "point"],
    ["J'ai une idée de question…", "idea"],
    ["Lunettes. Plateau. Classe.", "cool"],
    ["Le casque, c'est pour la régie.", "headset"],
  ];
  const STOPS = [500, 560, 640, 720, 800, 900, 1000];
  const LEG = 12;
  const stopAt = (n) => STOPS[Math.floor(seeded(n * 7 + 3)() * STOPS.length)];

  // Où il est à l'instant t : chaque tranche de 12 s, il marche d'un arrêt au suivant puis parle.
  function host(t) {
    const n = Math.floor(t / LEG);
    const k = t - n * LEG;
    const from = stopAt(n);
    const to = stopAt(n + 1) === from ? STOPS[(STOPS.indexOf(from) + 3) % STOPS.length] : stopAt(n + 1);
    const walk = clamp(Math.abs(to - from) / 75, 1.5, 6);
    const p = clamp(k / walk, 0, 1);
    const eased = p * p * (3 - 2 * p);
    const x = lerp(from, to, eased);
    const [text, pose] = TALK[Math.floor(seeded(n * 13 + 5)() * TALK.length)];
    return {
      x, y: gy(x), walking: p < 1, dir: Math.sign(to - from) || 1, step: k,
      line: k > walk + 0.4 && k < walk + 5 ? text : "", pose: p < 1 ? "thumb" : pose,
    };
  }

  // ---------- Fond (intérieur : pas de ciel, le studio est toujours éclairé) ----------

  function paintSky(ctx) {
    ctx.fillStyle = vertical(ctx, 0, H, [[0, "#0a0824"], [0.5, "#1c1450"], [1, "#2a1a62"]]);
    ctx.fillRect(0, 0, W, H);
    // Arches de lumière bleue derrière l'écran.
    for (let i = 0; i < 9; i += 1) {
      const a = Math.PI + (i / 8) * Math.PI;
      ctx.save();
      ctx.translate(SCREEN.x, SCREEN.y + 40);
      ctx.rotate(a + Math.PI / 2);
      const beam = ctx.createLinearGradient(0, 0, 0, -620);
      beam.addColorStop(0, "rgba(80, 120, 255, .28)");
      beam.addColorStop(1, "rgba(80, 120, 255, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(70, -620);
      ctx.lineTo(-70, -620);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Panneaux du mur du fond.
    const random = seeded(4);
    for (let x = 0; x < W; x += 80) {
      ctx.fillStyle = `rgba(120, 100, 255, ${0.04 + random() * 0.05})`;
      ctx.fillRect(x + 4, 90, 72, 470);
    }
    // Rampe de projecteurs en haut.
    ctx.fillStyle = "#3a3a52";
    ctx.fillRect(0, 34, W, 12);
    ctx.fillRect(0, 62, W, 8);
    ctx.strokeStyle = "#55557a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x < W; x += 28) {
      ctx.moveTo(x, 46);
      ctx.lineTo(x + 14, 62);
      ctx.lineTo(x + 28, 46);
    }
    ctx.stroke();
  }

  // ---------- Décor fixe ----------

  function paintBack(ctx) {
    screenFrame(ctx);
    gantry(ctx);
    doors(ctx);
    bleachers(ctx);
    floor(ctx);
    stage(ctx);
    craneBase(ctx);
  }

  function screenFrame(ctx) {
    const { x, y, r } = SCREEN;
    paint(ctx, circlesPath([[x, y, r + 22]]), { fill: "#2c2a48", dark: "rgba(0,0,0,.5)", light: "rgba(200, 200, 255, .3)", shadow: [8, 8], shine: [4, 4], line: 3.4 });
    paint(ctx, circlesPath([[x, y, r + 6]]), { fill: "#0b0a1e", line: 3, heavy: false });
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    const glow = ctx.createRadialGradient(x, y, 10, x, y, r);
    glow.addColorStop(0, "#3a4fd8");
    glow.addColorStop(1, "#140f48");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    if (IMG.qvgdk) Maps.imageCover(ctx, IMG.qvgdk, x - r, y - r, r * 2, r * 2, 0.5);
    ctx.restore();
    // Le pied de l'écran.
    paint(ctx, hand([[x - 30, y + r + 18], [x + 30, y + r + 18], [x + 44, STAGE.y - 2], [x - 44, STAGE.y - 2]], { seed: 6, amp: 0.4 }), { fill: "#2c2a48", dark: "rgba(0,0,0,.45)", shadow: [5, 0], line: 3 });
  }

  function gantry(ctx) {
    // Passerelle de la régie et sa vitre, l'échelle qui y monte.
    paint(ctx, hand([[GANTRY.x1 + 40, 120], [GANTRY.x2 - 10, 116], [GANTRY.x2 - 8, GANTRY.y - 8], [GANTRY.x1 + 42, GANTRY.y - 6]], { seed: 21, amp: 0.8 }), { fill: "#241c4a", dark: "rgba(0,0,0,.45)", light: "rgba(160, 150, 255, .3)", shadow: [5, 5], line: 3 });
    const glass = hand([[GANTRY.x1 + 60, 136], [GANTRY.x2 - 30, 133], [GANTRY.x2 - 28, 214], [GANTRY.x1 + 62, 216]], { seed: 22, amp: 0.5 });
    paint(ctx, glass, { fill: "#16305a", light: "rgba(160, 220, 255, .45)", shine: [6, 6], line: 2.6 });
    ctx.save();
    ctx.clip(Ink.pathOf(glass));
    // Les écrans de la régie.
    const random = seeded(23);
    for (let x = GANTRY.x1 + 74; x < GANTRY.x2 - 50; x += 44) {
      ctx.fillStyle = ["#2fd6a0", "#5aa0ff", "#ffd23e", "#ff6a8a"][Math.floor(random() * 4)];
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, 160 + random() * 12, 34, 22);
    }
    ctx.restore();
    Ink.signText(ctx, "RÉGIE", (GANTRY.x1 + GANTRY.x2) / 2 + 20, 100, { size: 18, color: "#9fb4ff", seed: 24 });
    Props.board(ctx, GANTRY.x1 - 4, GANTRY.y + 4, GANTRY.x2 + 6, GANTRY.y - 2, 12, 25, { fill: "#6a6f8c", dark: "rgba(20, 20, 50, .5)", light: "rgba(230, 235, 255, .5)" });
    for (let x = GANTRY.x1 + 6; x < GANTRY.x2; x += 30) stroke(ctx, [[x, GANTRY.y - 2], [x, GANTRY.y - 26]], { width: 3, color: INK, inner: "#9aa0c0", innerWidth: 1.4 });
    stroke(ctx, [[GANTRY.x1, GANTRY.y - 26], [GANTRY.x2, GANTRY.y - 26]], { width: 4, color: INK, inner: "#9aa0c0", innerWidth: 2 });
    Props.ladder(ctx, LADDER.x1, GANTRY.y - 4, LADDER.x2, FLOOR, 26);
  }

  function doors(ctx) {
    for (const [door, label, seed] of [[DOOR_LEFT, "LES TOITS", 30], [DOOR_RIGHT, "KAFVILLE", 31]]) {
      const x = door.x;
      paint(ctx, hand([[x - 32, FLOOR + 2], [x - 32, FLOOR - 112], [x + 32, FLOOR - 114], [x + 32, FLOOR + 2]], { seed, amp: 0.6 }), { fill: "#3a2a20", dark: "rgba(0,0,0,.5)", shadow: [4, 0], line: 3 });
      paint(ctx, hand([[x - 25, FLOOR], [x - 25, FLOOR - 104], [x + 25, FLOOR - 105], [x + 25, FLOOR]], { seed: seed + 2, amp: 0.4 }), { fill: "#5a3a8a", dark: "rgba(0,0,0,.4)", light: "rgba(200, 170, 255, .3)", shadow: [3, 0], line: 2.4 });
      paint(ctx, circlesPath([[x + 14, FLOOR - 50, 4]]), { fill: "#ffd23e", line: 1.8, heavy: false });
      // Panneau vert de sortie.
      paint(ctx, hand([[x - 38, FLOOR - 146], [x + 38, FLOOR - 147], [x + 38, FLOOR - 124], [x - 38, FLOOR - 123]], { seed: seed + 4, amp: 0.3 }), { fill: "#1fae5a", dark: "rgba(0, 60, 20, .4)", line: 2.2 });
      Ink.signText(ctx, label, x, FLOOR - 135, { size: 13, color: "#eafff0", seed: seed + 5 });
    }
  }

  function bleachers(ctx) {
    // Les gradins : marches de bois, sièges de velours rouge.
    for (let i = TIERS.length - 1; i >= 0; i -= 1) {
      const tier = TIERS[i];
      const bottom = i === 0 ? FLOOR + 2 : TIERS[i - 1].y + 4;
      paint(ctx, hand([[tier.x1 - 4, tier.y], [tier.x2, tier.y - 1], [tier.x2 + 2, bottom], [tier.x1 - 4, bottom]], { seed: 40 + i, amp: 0.6 }), {
        fill: "#5a2a3a", dark: "rgba(20, 0, 10, .5)", light: "rgba(255, 160, 180, .3)", shadow: [6, 0], line: 3,
        texture: (c) => Ink.planks(c, tier.x1, tier.x2, tier.y, bottom, { gap: 18, seed: 44 + i, color: "rgba(0, 0, 0, .25)" }),
      });
      Props.board(ctx, tier.x1 - 8, tier.y + 3, tier.x2 + 4, tier.y - 3, 10, 48 + i, { fill: "#b8233a", dark: "rgba(80, 0, 10, .5)", light: "rgba(255, 180, 190, .5)" });
    }
    Ink.signText(ctx, "PUBLIC", 300, 470, { size: 16, color: "#ff9fb2", seed: 47 });
  }

  function floor(ctx) {
    ctx.fillStyle = vertical(ctx, FLOOR, H, [[0, "#241a4a"], [1, "#0e0a24"]]);
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    // Reflets brillants du sol.
    for (let x = 30; x < W; x += 90) {
      const shine = ctx.createLinearGradient(0, FLOOR, 0, H);
      shine.addColorStop(0, "rgba(160, 150, 255, .16)");
      shine.addColorStop(1, "rgba(160, 150, 255, 0)");
      ctx.fillStyle = shine;
      ctx.fillRect(x, FLOOR + 2, 22, H - FLOOR);
    }
    stroke(ctx, [[-10, FLOOR], [W + 10, FLOOR]], { width: 4, color: INK, inner: "#6a5acd", innerWidth: 2 });
  }

  function stage(ctx) {
    // La scène ronde : un plateau sombre, liseré doré, rampes douces de chaque côté.
    const top = [];
    for (let x = 420; x <= 860; x += 6) top.push([x, gy(x)]);
    paint(ctx, [...top, [860, FLOOR + 4], [420, FLOOR + 4]], {
      fill: "#1a1440", dark: "rgba(0,0,0,.5)", light: "rgba(150, 140, 255, .35)", shadow: [0, 8], shine: [0, 3], line: 3,
    });
    stroke(ctx, top, { width: 5, color: INK, inner: "#ffd23e", innerWidth: 2.4 });
    // Anneaux lumineux vus de profil.
    for (const [rx, color] of [[150, "rgba(90, 160, 255, .5)"], [100, "rgba(255, 211, 46, .45)"], [52, "rgba(90, 160, 255, .55)"]]) {
      ctx.beginPath();
      ctx.ellipse(640, STAGE.y + 2, rx, 5, 0, 0, TAU);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    // Fauteuils : celui de Mr SkyJames (bleu) et le fauteuil du candidat (doré).
    chair(ctx, HOST_CHAIR.x, HOST_CHAIR.seat, "#2a4fd8", 1);
    chair(ctx, HOT_SEAT.x, HOT_SEAT.seat, "#e0a020", -1);
    // La console entre les deux, ses deux écrans.
    paint(ctx, hand([[606, STAGE.y], [612, 556], [668, 556], [674, STAGE.y]], { seed: 60, amp: 0.4 }), { fill: "#2c2a48", dark: "rgba(0,0,0,.45)", light: "rgba(200, 200, 255, .3)", shadow: [4, 0], line: 2.8 });
    for (const sx of [624, 656]) paint(ctx, hand([[sx - 9, 540], [sx + 9, 540], [sx + 11, 556], [sx - 11, 556]], { seed: sx, amp: 0.3 }), { fill: "#5aa0ff", light: "rgba(255,255,255,.6)", shine: [2, 2], line: 2, heavy: false });
  }

  function chair(ctx, x, seat, color, face) {
    stroke(ctx, [[x, seat + 4], [x, STAGE.y - 1]], { width: 7, color: INK, inner: "#c9cfe0", innerWidth: 3.6 });
    paint(ctx, hand([[x - 16, STAGE.y], [x + 16, STAGE.y], [x + 12, STAGE.y - 5], [x - 12, STAGE.y - 5]], { seed: x, amp: 0.2 }), { fill: "#c9cfe0", line: 2, heavy: false });
    paint(ctx, hand([[x - 17, seat], [x + 17, seat], [x + 15, seat + 8], [x - 15, seat + 8]], { seed: x + 1, amp: 0.3 }), { fill: color, dark: "rgba(0,0,0,.35)", light: "rgba(255,255,255,.4)", shadow: [2, 2], shine: [2, 2], line: 2.6 });
    const back = x + face * 15;
    paint(ctx, hand([[back - 4, seat + 2], [back + 4, seat + 2], [back + 6, seat - 38], [back - 2, seat - 40]], { seed: x + 2, amp: 0.3 }), { fill: color, dark: "rgba(0,0,0,.35)", light: "rgba(255,255,255,.35)", shadow: [2, 0], line: 2.4 });
  }

  function craneBase(ctx) {
    paint(ctx, hand([[CRANE.x - 40, FLOOR], [CRANE.x + 40, FLOOR], [CRANE.x + 30, FLOOR - 24], [CRANE.x - 30, FLOOR - 24]], { seed: 70, amp: 0.4 }), { fill: "#3a3a52", dark: "rgba(0,0,0,.45)", shadow: [4, 0], line: 3 });
    for (const wx of [CRANE.x - 28, CRANE.x + 28]) paint(ctx, circlesPath([[wx, FLOOR - 4, 7]]), { fill: "#1a1a24", line: 2.2, heavy: false });
    paint(ctx, hand([[CRANE.x - 9, FLOOR - 24], [CRANE.x + 9, FLOOR - 24], [CRANE.x + 7, CRANE.y], [CRANE.x - 7, CRANE.y]], { seed: 71, amp: 0.3 }), { fill: "#4a4a66", dark: "rgba(0,0,0,.4)", light: "rgba(220, 220, 255, .35)", shadow: [3, 0], line: 2.6 });
  }

  function paintFront(ctx) {
    // Le bord du sol au premier plan.
    ctx.fillStyle = "rgba(6, 4, 20, .45)";
    ctx.fillRect(0, H - 14, W, 14);
  }

  // ---------- Ce qui bouge ----------

  // Le public : des petites têtes rondes qui se dandinent, applaudissent quand ça se passe.
  const AUDIENCE = (() => {
    const random = seeded(77);
    const colors = ["#ff8fae", "#7fd0ff", "#ffd23e", "#9be37a", "#c49cff", "#ffb38a", "#6fe0c8"];
    const spots = [[198, 0], [262, 0], [300, 0], [392, 0], [192, 1], [236, 1], [312, 1], [204, 2], [244, 2]];
    return spots.map(([x, tier]) => ({ x, y: TIERS[tier].y, color: pick(colors, random), phase: random() * TAU, size: 0.85 + random() * 0.25 }));
  })();

  const show = {
    applause: 0,         // fin des applaudissements (horloge locale, s)
    flash: null,         // { color, until }
    card: 0,             // fin de l'affichage « question » sur l'écran
    reaction: null,      // { text, pose, until }
    confetti: [],
    buzzAt: 0,
    seated: false,
    lastLand: new WeakMap(),
  };

  const BUZZES = [
    ["reponse-bonne", "C'est la bonne réponse !", "win", "#3ad07a", true],
    ["reponse-perdue", "Malheureusement… ce n'était pas la bonne réponse.", "stop", "#ff4d5a", false],
    ["fifty", "On enlève deux mauvaises réponses.", "idea", "#5aa0ff", false],
    ["appel-ami", "On appelle un ami ?", "point", "#5aa0ff", false],
    ["vote-public", "Le public a voté !", "side", "#c49cff", true],
    ["palier-1", "Palier atteint ! Ceux-là sont à toi.", "thumbs", "#ffd23e", true],
    ["palier-2", "Deuxième palier !", "thumbs", "#ffd23e", true],
    ["dernier-mot", "C'est votre dernière kafouille ?", "evil", "#ff8a3d", false],
    ["transition", "On continue !", "thumb", "#5aa0ff", false],
    ["gagne-1000-kp", "1 000 KAFPOINTS !!!", "win", "#ffd23e", true],
    ["perdu", "Dommage… la partie s'arrête ici.", "surprise", "#ff4d5a", false],
  ];

  function cheer(now, seconds) {
    show.applause = Math.max(show.applause, now + seconds);
    sound()?.play("applause", { x: 300 });
  }
  function confetti(now, count) {
    for (let i = 0; i < count; i += 1) {
      show.confetti.push({ x: 200 + Math.random() * 880, y: -10 - Math.random() * 120, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, spin: Math.random() * TAU, color: pick(["#ffd23e", "#ff6a8a", "#5aa0ff", "#3ad07a", "#fff"]), until: now + 5 });
    }
  }

  // Le buzzer : quelqu'un atterrit dessus → un jingle du jeu, la réaction de Mr SkyJames, la salle suit.
  function react(now, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const last = show.lastLand.get(body);
      show.lastLand.set(body, body.landed);
      if (body.ground === buzzer && last !== undefined && body.landed !== last && now - show.buzzAt > 4) {
        show.buzzAt = now;
        const [jingle, text, pose, color, good] = pick(BUZZES);
        sound()?.jingle(jingle);
        show.reaction = { text, pose, until: now + 4 };
        show.flash = { color, until: now + 1.4 };
        if (good) setTimeout(() => cheer(performance.now() / 1000, 3), 900);
        if (jingle === "gagne-1000-kp" || jingle === "reponse-bonne") confetti(now, jingle === "gagne-1000-kp" ? 120 : 50);
      }
    }
    // Quelqu'un s'installe dans le fauteuil du candidat : nouvelle question.
    const seated = crowd.some((person) => person.body.sit && person.body.ground === hotSeat);
    if (seated && !show.seated) {
      sound()?.jingle("nouvelle-question");
      show.card = now + 7;
      show.reaction = { text: pick(["Voici ta première question.", "Installe-toi. La partie va commencer.", "Bonsoir ! On joue pour 1 000 Kafpoints."]), pose: "point", until: now + 4 };
      cheer(now, 2);
    }
    show.seated = seated;
  }

  function animate(ctx, t, crowd) {
    const now = performance.now() / 1000;
    react(now, crowd);
    screen(ctx, t, now);
    onAir(ctx, t, now);
    audience(ctx, t, now);
    buzzerButton(ctx, t, crowd);
    crane(ctx, t);
    skyJames(ctx, t, now);
  }

  // L'écran rond : couronne de lumières en chenillard, la carte « question » quand quelqu'un s'assoit.
  function screen(ctx, t, now) {
    const { x, y, r } = SCREEN;
    const flash = show.flash && now < show.flash.until ? show.flash : null;
    for (let i = 0; i < 40; i += 1) {
      const a = (i / 40) * TAU;
      const on = flash ? Math.floor(now * 10) % 2 === 0 : Math.floor(t * 8 + i) % 5 === 0;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * (r + 14), y + Math.sin(a) * (r + 14), on ? 3.6 : 2.6, 0, TAU);
      ctx.fillStyle = on ? flash?.color || "#fff3b0" : "#5a5a7a";
      ctx.fill();
    }
    if (now < show.card) {
      const k = clamp((show.card - now) / 0.4, 0, 1) * clamp((7 - (show.card - now)) / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip();
      ctx.fillStyle = "rgba(10, 8, 40, .82)";
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.font = `800 17px ${Art.FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffd23e";
      ctx.fillText("QUESTION 1 · 10 KP", x, y - 62);
      ctx.fillStyle = "#fff";
      ctx.font = `700 14px ${Art.FONT}`;
      ctx.fillText("Combien de sauces dans", x, y - 32);
      ctx.fillText("un kebab de Kafville ?", x, y - 14);
      ["A : une", "B : deux", "C : trois", "D : blanche"].forEach((answer, i) => {
        const ax = x + (i % 2 ? 58 : -58);
        const ay = y + 22 + Math.floor(i / 2) * 32;
        Art.roundRect(ctx, ax - 52, ay - 12, 104, 24, 12);
        ctx.fillStyle = "#1d2a8a";
        ctx.fill();
        ctx.strokeStyle = "#8fb0ff";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = `700 12px ${Art.FONT}`;
        ctx.fillText(answer, ax, ay + 0.5);
      });
      ctx.restore();
    }
  }

  // ON AIR au-dessus de l'écran (rouge qui clignote) et APPLAUDISSEZ qui s'allume avec la salle.
  function onAir(ctx, t, now) {
    const lit = Math.cos((t * TAU) / 1.3) > -0.2;
    sign(ctx, SCREEN.x, 96, "ON AIR", lit ? "#ee2a35" : "#4a2028", lit ? "#fff6d8" : "#a8737a", lit);
    const clap = now < show.applause && Math.floor(now * 4) % 2 === 0;
    sign(ctx, 300, 410, "APPLAUDISSEZ !", clap ? "#ffd23e" : "#3a3420", clap ? "#2a1a00" : "#7a6a40", clap);
  }
  function sign(ctx, x, y, text, fill, color, glow) {
    ctx.font = `800 14px ${Art.FONT}`;
    const w = ctx.measureText(text).width + 26;
    if (glow) {
      const halo = ctx.createRadialGradient(x, y, 6, x, y, w);
      halo.addColorStop(0, `${fill}66`);
      halo.addColorStop(1, `${fill}00`);
      ctx.fillStyle = halo;
      ctx.fillRect(x - w, y - w, w * 2, w * 2);
    }
    Art.roundRect(ctx, x - w / 2, y - 14, w, 28, 6);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 1);
  }

  function audience(ctx, t, now) {
    const clapping = now < show.applause;
    for (const fan of AUDIENCE) {
      const bob = clapping ? Math.abs(Math.sin(t * 9 + fan.phase)) * 6 : Math.sin(t * 1.6 + fan.phase) * 1.4;
      const s = fan.size;
      ctx.save();
      ctx.translate(fan.x, fan.y - bob);
      ctx.scale(s, s);
      paint(ctx, circlesPath([[0, -16, 15]]), { fill: fan.color, dark: "rgba(0,0,0,.3)", light: "rgba(255,255,255,.45)", shadow: [3, 3], shine: [3, 3], line: 2.4 });
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 5, -19, 2.6, 3.4, 0, 0, TAU);
        ctx.fillStyle = INK;
        ctx.fill();
      }
      ctx.beginPath();
      if (clapping) ctx.ellipse(0, -9, 4, 3.4, 0, 0, TAU);
      else ctx.arc(0, -11, 4, 0.2, Math.PI - 0.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      if (clapping) { ctx.fillStyle = "#5a1a14"; ctx.fill(); }
      ctx.stroke();
      if (clapping) {
        const gap = Math.abs(Math.sin(t * 18 + fan.phase)) * 6;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(side * (2 + gap), -38, 4, 0, TAU);
          ctx.fillStyle = fan.color;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function buzzerButton(ctx, t, crowd) {
    const pressed = crowd.some((p) => p.body.ground === buzzer);
    const x = BUZZER.x;
    paint(ctx, hand([[x - 14, STAGE.y], [x + 14, STAGE.y], [x + 11, BUZZER.top + 8], [x - 11, BUZZER.top + 8]], { seed: 80, amp: 0.3 }), { fill: "#2c2a48", dark: "rgba(0,0,0,.4)", line: 2.4 });
    const dip = pressed ? 4 : 0;
    ctx.beginPath();
    ctx.ellipse(x, BUZZER.top + 8, 19, 6, 0, 0, TAU);
    ctx.fillStyle = "#c9a24a";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, BUZZER.top + 2 + dip, 15, 8 - dip * 0.6, 0, Math.PI, TAU);
    ctx.lineTo(x + 15, BUZZER.top + 7);
    ctx.ellipse(x, BUZZER.top + 7, 15, 4, 0, 0, Math.PI);
    ctx.closePath();
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.fillStyle = `rgb(${Math.round(220 + pulse * 35)}, ${Math.round(40 + pulse * 30)}, 50)`;
    ctx.fill();
    ctx.stroke();
    if (!pressed) sparkle(ctx, x + 8, BUZZER.top - 8, 4 + pulse * 2);
  }

  function crane(ctx, t) {
    const [ex, ey] = craneEnd(t);
    // Le bras, le contrepoids, la nacelle avec sa caméra.
    const back = [CRANE.x + Math.cos(craneAngle(t)) * 52, CRANE.y + Math.sin(craneAngle(t)) * 52];
    stroke(ctx, [back, [ex, ey]], { width: 10, color: INK, inner: "#6a6f8c", innerWidth: 6 });
    paint(ctx, circlesPath([[back[0], back[1], 12]]), { fill: "#2a2a3a", line: 2.4, heavy: false });
    paint(ctx, circlesPath([[CRANE.x, CRANE.y, 8]]), { fill: "#9aa0c0", line: 2.4, heavy: false });
    stroke(ctx, [[ex, ey], [ex, ey + 12]], { width: 5, color: INK, inner: "#9aa0c0", innerWidth: 2.4 });
    paint(ctx, hand([[ex - 28, ey + 12], [ex + 28, ey + 12], [ex + 24, ey + 22], [ex - 24, ey + 22]], { seed: 72, amp: 0.3 }), { fill: "#6a6f8c", dark: "rgba(0,0,0,.4)", light: "rgba(230, 235, 255, .5)", line: 2.6 });
    // La caméra, objectif tourné vers la scène, voyant rouge.
    paint(ctx, hand([[ex - 4, ey - 18], [ex + 22, ey - 18], [ex + 22, ey - 2], [ex - 4, ey - 2]], { seed: 73, amp: 0.3 }), { fill: "#1a1a24", light: "rgba(200, 200, 255, .3)", line: 2.4 });
    paint(ctx, hand([[ex - 18, ey - 15], [ex - 4, ey - 17], [ex - 4, ey - 3], [ex - 18, ey - 5]], { seed: 74, amp: 0.2 }), { fill: "#2a2a3a", line: 2.2, heavy: false });
    ctx.beginPath();
    ctx.arc(ex + 16, ey - 14, 2.4, 0, TAU);
    ctx.fillStyle = Math.floor(t * 2) % 2 ? "#ff3a3a" : "#5a1a1a";
    ctx.fill();
  }

  // Mr SkyJames : sa photo du jeu (selon ce qu'il dit) posée sur des jambes de costume qui marchent.
  function skyJames(ctx, t, now) {
    const me = host(t);
    const reaction = show.reaction && now < show.reaction.until ? show.reaction : null;
    const pose = POSES[reaction?.pose || me.pose] || POSES.thumb || IMG.sky;
    const swing = me.walking ? Math.sin(me.step * 9) : 0;
    const bob = me.walking ? Math.abs(Math.cos(me.step * 9)) * 3 : Math.sin(t * 2) * 0.8;
    const x = me.x;
    const y = me.y + 3;
    ctx.save();
    ctx.translate(x, y);
    // Ombre.
    ctx.beginPath();
    ctx.ellipse(0, -1, 26, 5, 0, 0, TAU);
    ctx.fillStyle = "rgba(0, 0, 0, .3)";
    ctx.fill();
    // Jambes et chaussures.
    for (const side of [-1, 1]) {
      const kick = swing * side * 7;
      stroke(ctx, [[side * 8, -36 - bob], [side * 8 + kick, -6]], { width: 13, color: INK, inner: "#1d2650", innerWidth: 9 });
      paint(ctx, hand([[side * 8 + kick - 8, -8], [side * 8 + kick + 10, -8], [side * 8 + kick + 12, 0], [side * 8 + kick - 8, 0]], { seed: 90 + side, amp: 0.2 }), { fill: "#141418", light: "rgba(255,255,255,.3)", line: 2, heavy: false });
    }
    // La photo, à peu près 90 px de haut, retournée selon où il va.
    if (pose) {
      const h = 92;
      const w = (pose.width / pose.height) * h;
      ctx.save();
      ctx.translate(0, -34 - bob);
      if (me.walking && me.dir < 0) ctx.scale(-1, 1);
      ctx.drawImage(pose, -w / 2, -h, w, h);
      ctx.restore();
    }
    ctx.restore();
    // Nom et réplique.
    const head = y - 34 - bob - 92;
    ctx.save();
    ctx.font = `800 12px ${Art.FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(14, 10, 26, .9)";
    ctx.strokeText("Mr SkyJames", x, head - 8);
    ctx.fillStyle = "#ffd23e";
    ctx.fillText("Mr SkyJames", x, head - 8);
    ctx.restore();
    const text = reaction?.text || me.line;
    if (text) say(ctx, text, x, head - 22);
  }

  function say(ctx, text, x, bottom) {
    ctx.save();
    ctx.font = `700 13px ${Art.FONT}`;
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > 200 && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
    const h = lines.length * 16 + 12;
    const bx = clamp(x - w / 2, 6, W - w - 6);
    Art.roundRect(ctx, bx, bottom - h, w, h, 11);
    ctx.fillStyle = "rgba(255, 252, 246, .97)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1d2a8a";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 6, bottom - 1);
    ctx.lineTo(x, bottom + 8);
    ctx.lineTo(x + 6, bottom - 1);
    ctx.fill();
    ctx.fillStyle = "#17131c";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    lines.forEach((l, i) => ctx.fillText(l, bx + 10, bottom - h + 14 + i * 16));
    ctx.restore();
  }

  // Devant les personnages : les faisceaux des projecteurs qui balaient, les confettis.
  let lastFront = 0;
  function animateFront(ctx, t) {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, Math.max(0, now - lastFront));
    lastFront = now;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const flash = show.flash && now < show.flash.until ? show.flash.color : null;
    [[160, 0.7], [420, 1.3], [860, 2.1], [1120, 2.9]].forEach(([x, phase], i) => {
      const a = Math.sin(t * 0.5 + phase) * 0.45;
      const tx = x + Math.sin(a) * 600;
      const beam = ctx.createLinearGradient(x, 70, tx, FLOOR);
      const color = flash || ["#5a8cff", "#ff6ad5", "#ffd23e", "#5affd0"][i];
      beam.addColorStop(0, `${color}38`);
      beam.addColorStop(1, `${color}00`);
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 8, 70);
      ctx.lineTo(x + 8, 70);
      ctx.lineTo(tx + 70, FLOOR);
      ctx.lineTo(tx - 70, FLOOR);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
    // Les projecteurs eux-mêmes, accrochés à la rampe.
    for (const x of [160, 420, 860, 1120]) {
      paint(ctx, hand([[x - 12, 64], [x + 12, 64], [x + 9, 82], [x - 9, 82]], { seed: x, amp: 0.2 }), { fill: "#2a2a3a", line: 2.2, heavy: false });
      ctx.beginPath();
      ctx.ellipse(x, 82, 8, 3, 0, 0, TAU);
      ctx.fillStyle = "#fff6c8";
      ctx.fill();
    }
    // Confettis.
    show.confetti = show.confetti.filter((bit) => now < bit.until && bit.y < H + 20);
    for (const bit of show.confetti) {
      bit.vy = Math.min(140, bit.vy + 30 * dt);
      bit.x += (bit.vx + Math.sin(now * 3 + bit.spin) * 30) * dt;
      bit.y += bit.vy * dt;
      bit.spin += dt * 6;
      ctx.save();
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.spin);
      ctx.scale(1, Math.cos(bit.spin * 1.7));
      ctx.fillStyle = bit.color;
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
  }

  Maps.define({
    id: "plateau",
    name: "Le Plateau",
    indoor: true,
    spawn: { x: DOOR_RIGHT.x, y: FLOOR },
    surfaces,
    climbs,
    exits: [
      { to: "toits", door: { x: DOOR_LEFT.x, w: DOOR_LEFT.w }, spawn: { x: 253, y: 280, d: 1 } },
      { to: "kafville", door: { x: DOOR_RIGHT.x, w: DOOR_RIGHT.w }, spawn: { x: 1187, y: 560, d: -1 } },
    ],
    paintSky,
    paintBack,
    paintFront,
    animate,
    animateFront,
  });
})();
