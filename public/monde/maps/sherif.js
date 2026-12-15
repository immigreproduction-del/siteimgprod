/* Le bureau du shérif, à Armadillo : un intérieur en 2,5D. On y entre par la porte tout au fond de la grande rue du centre :
   on arrive à gauche de la pièce, devant la fenêtre, et continuer vers la gauche (tout devant) ramène dehors ; le shérif sort et
   rentre par là aussi.
   Le décor est une illustration (assets/monde/sherif/salle.webp, rallongée d'un plancher par le bas ; les portraits des deux avis
   de recherche y sont repeints en sépia : Mr SkyJames, avec le visuel du Kafmonde, et Fafanou). En sont découpés, pour
   repasser devant qui est derrière eux : le bureau (bureau.webp), la chaise, les barreaux, et pour bouger : la grille de la
   cellule, la lanterne. La fenêtre donne sur un vrai dehors, qui suit l'heure ; les vitres de la cellule s'éteignent la nuit.
   Toute la carte est un sol en profondeur (physics.js, zone walk auto) : ← / → de côté, ↑ / ↓ en profondeur. On passe derrière
   le bureau et la chaise, et dans la cellule, où l'on est derrière les barreaux. Contre le fond ou juste devant le bureau, sauter
   fait un vrai saut : bureau, chaise, affiches, bois de cerf, dessus de la cellule, lanterne ; banc, dossier, portemanteau.
   Dans la cellule, on ne fait que de petits bonds : les barreaux tiennent.
   Ce qui sert :
   - ↑ devant la grille l'ouvre, depuis la pièce ; ↓ tout contre elle, depuis la cellule. Elle se referme seule, et ne retient
     personne : on ne peut enfermer que soi-même ;
   - ↑ contre le fond : les barreaux, les affiches, les avis de recherche (on les lit en grand), le portemanteau, la fenêtre, le trophée ;
     devant le bureau : la lampe, les livres, les lettres (la convocation du juge, sur papier déchiré), la plume, le coffret ;
   - dans la cellule, ↑ contre le fond : le lit (tout du long), le tabouret, le bord de la table (on s'y assoit), la cruche, le règlement ;
   - ↓ derrière le bureau : le fauteuil du shérif, s'il n'y est pas ; ↓ sur le banc : on s'y assoit.
   La vie du lieu, la même chez tout le monde (réglée sur l'heure commune) : la cellule est vide. Le shérif part faire sa ronde (on le voit
   ensuite dans la rue du centre, sur la même horloge) et revient. Entre deux rondes, un programme tiré de la ronde : il lit à
   l'envers, tamponne, boit son kafé, pique un somme, va voir les avis, la grille, la fenêtre, son manteau, fait les cent pas ;
   si quelqu'un a pris son fauteuil, il attend à côté puis le pousse. La nuit, il dort à son bureau et parle en dormant.
   Le son : sound.js, ambiance « sherif », sous l'air western de la zone.
   La nuit : une carte de lumière calculée une fois, posée en « multiply » sur tout (voir buildNightMap).
   Firefox : pas de shadowBlur ; les lueurs sont un calque fait une fois. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const KEY = window.WorldPhysics.KEY;
  const { W } = Maps;
  const { TAU, clamp } = A;

  // Le centre d'Armadillo : la carte voisine ; c'est elle qui dit où l'on ressort (armaville.returns.sherif).
  const CENTRE = "armaville";

  // Les positions sont relevées sur l'illustration (2000 × 1125) puis ramenées à la carte (1280 × 720).
  const K = W / 2000;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const art = () => Maps.sherif?.img || {};
  const onImage = (ctx, draw) => {
    ctx.save();
    ctx.scale(K, K);
    draw(ctx);
    ctx.restore();
  };
  const sfx = (name, x, y, vol = 1) => A.sfx(name, P(x), P(y), vol);
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const mix = (a, b, k) => a + (b - a) * k;
  const hash = (text) => { let h = 7; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const pick = (list, person, t) => list[(hash(person.id) + Math.floor(t / 2)) % list.length];
  const rand = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`sherif-${seed}`, t));

  // ---------- Géométrie ----------
  const FRONT = 1112;
  const EXIT_LANE = 860;
  // Le pied du fond de la pièce : le pilier, le mur en biais, la cellule, le banc, le portemanteau, le pilier.
  const BACK = [[0, 866], [58, 866], [64, 838], [150, 812], [250, 792], [540, 772], [1490, 772], [1500, 786], [1558, 786], [1566, 828], [1838, 828], [1848, 852], [1945, 852], [1952, 866], [2000, 866]];
  // Le bureau, posé dans la pièce : on bute contre lui, on passe derrière (y1) ou devant (y2).
  const DESK = { x1: 152, x2: 662, y1: 826, y2: 882 };
  const CHAIR_LANE = 804;
  // Derrière le bureau, on longe un rail plus haut que le sol : les pieds y sont cachés, et la tête dépasse du plateau.
  const RAIL = [[150, 812], [258, 680], [530, 680], [628, 772], [662, 772]];
  // La cellule : son sol, entre le pied des meubles et les barreaux. La grille laisse passer sur GATE quand elle est ouverte.
  const CELL = { x1: 672, x2: 1462, front: 738, lane: 716 };
  const CELL_BACK = [[672, 716], [905, 716], [915, 696], [1232, 696], [1242, 716], [1462, 716]];
  const GATE = { x1: 950, x2: 1088, hinge: 1141, x: 932, y: 355, w: 212, h: 403 };
  const BARS_LANE = 748;
  const lerpLine = (points, x) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const gate = { open: 0, until: -99, want: false };
  const passable = () => gate.open > 0.7;
  const inCell = (x) => x >= CELL.x1 && x <= CELL.x2;
  const inGate = (x) => x >= GATE.x1 && x <= GATE.x2;
  const inDesk = (x) => x >= DESK.x1 && x <= DESK.x2;
  const behindDesk = (x, lane) => inDesk(x) && lane <= DESK.y1 + 1;
  const cellBack = (x) => lerpLine(CELL_BACK, x);
  function backAt(x, lane) {
    if (inGate(x) && passable()) return cellBack(x);
    if (inCell(x) && lane <= CELL.front + 1) return cellBack(x);
    if (inDesk(x) && lane > DESK.y1 && lane <= DESK.y2 + 2) return DESK.y2;
    return inDesk(x) ? lerpLine(RAIL, x) : lerpLine(BACK, x);
  }
  // Moi, dans la cellule : on y reprend pied en quittant le lit ou le tabouret, et on n'y fait pas de vrai saut.
  let meInCell = false;
  const inCellLane = (x, lane) => inCell(x) && lane <= CELL.front + 1;
  const salute = window.WorldGestes?.LIST.findIndex((gesture) => gesture.id === "salute") ?? -1;
  let portraitScene = null;
  let drawnPose = null;
  function scenePortrait(person, reader, at) {
    portraitScene = { person, readerX: reader.body.x, at };
  }
  // La taille : la perspective de l'illustration (relevée sur le tapis), adoucie tout devant.
  const CURVE = [[696, 0.92], [772, 1.12], [882, 1.42], [960, 1.62], [FRONT, 1.95]];
  const scaleAt = (y) => lerpLine(CURVE, y);
  const scaleBehind = (x, lane) => scaleAt(Math.max(lane, lerpLine(BACK, x)));
  const depthAt = (x, lane) => (behindDesk(x, lane) ? scaleBehind(x, lane) : scaleAt(lane));
  // En l'air ou sur un meuble : à la profondeur de ce qu'il y a dessous, un peu plus petit tout en haut.
  function airScale(x, y) {
    const below = inDesk(x) ? DESK.y2 : lerpLine(BACK, x);
    return mix(0.92, scaleAt(below), smooth(300, 660, y));
  }
  // Le sol solide du fond, coupé sous le bureau.
  function pieces() {
    const out = [];
    for (let i = 1; i < BACK.length; i += 1) {
      const [a, b] = [BACK[i - 1], BACK[i]];
      const cuts = [a[0], ...[DESK.x1, DESK.x2].filter((x) => x > a[0] && x < b[0]), b[0]].sort((u, v) => u - v);
      for (let j = 1; j < cuts.length; j += 1) {
        const [u, v] = [cuts[j - 1], cuts[j]];
        if (inDesk((u + v) / 2)) continue;
        out.push({ x1: P(u), x2: P(v), y1: P(lerpLine(BACK, u)), y2: P(lerpLine(BACK, v)), solid: true });
      }
    }
    return out;
  }
  const floors = [...pieces(), span(DESK.x1, DESK.x2, DESK.y2, { hold: true })];
  const ZONE = {
    x1: 14, x2: W - 14, y1: P(RAIL[1][1] - 6), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x, y) => P(backAt(x / K, y === undefined ? 9999 : y / K)),
    // Retomber : à sa place dans la cellule, devant le bureau, ou contre le fond.
    catchY: (x) => {
      const v = x / K;
      if (meInCell && inCell(v)) return P(CELL.lane);
      if (inDesk(v)) return P(DESK.y2);
      return P(lerpLine(BACK, v));
    },
    // Derrière le bureau et dans la cellule, sauter reste un petit bond : on ne passe pas à travers.
    leap: (x, y) => {
      const v = x / K;
      const lane = y === undefined ? 9999 : y / K;
      if (inCellLane(v, lane)) return false;
      if (inGate(v) && lane < lerpLine(BACK, v) - 1) return false;
      return !inDesk(v) || lane > DESK.y1;
    },
    upLeap: (x, y) => !spotFor(x / K, y / K),
    // La vitesse : plus lente au fond, sans s'y endormir.
    scale: (y) => mix(0.82, 1.25, clamp((y / K - CELL.lane) / (FRONT - CELL.lane), 0, 1)),
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  // La porte de la rue est à gauche (le bureau est au fond de la grande rue du centre) : on arrive devant le pilier, sous la fenêtre.
  const FROM_LEFT = { x: P(100), y: P(960), d: 1 };

  // Où l'on retombe d'un vrai saut.
  const bench = span(1572, 1834, 700, { seat: true });
  const benchBack = span(1568, 1838, 598);
  const deskTop = span(166, 655, 684);
  const lanternTop = span(976, 1036, 132);
  const surfaces = [
    ...floors,
    bench, benchBack, deskTop,
    span(345, 470, 562), // le haut de la chaise
    span(218, 282, 540), // la lampe
    span(295, 378, 428), span(398, 516, 362), // les deux affiches
    span(270, 410, 252), // les bois du trophée
    span(70, 238, 262), // le haut de la fenêtre
    span(536, 1496, 283), // le dessus de la cellule
    span(1500, 1810, 240), // la poutre de droite
    span(1510, 1640, 300), span(1656, 1786, 320), // le haut des avis de recherche
    span(1852, 1926, 372), // le portemanteau
    lanternTop,
  ];
  // Les sièges de la cellule et le fauteuil : posés derrière quelque chose, on n'y arrive pas en sautant (hold) ; la carte nous y assoit,
  // là où l'on est le long du siège (tout le lit, le tabouret, le bord de la table de la cruche), à plusieurs s'il le faut.
  const bedSeat = span(712, 866, 612, { hold: true, seat: true, keep: true, exit: CELL.lane });
  const stoolSeat = span(1266, 1330, 640, { hold: true, seat: true, keep: true, exit: CELL.lane });
  const tableSeat = span(1354, 1398, 614, { hold: true, seat: true, keep: true, exit: CELL.lane });
  const armchair = span(400, 416, 668, { hold: true, seat: true, keep: true, exit: 680 });
  const HELD = [bedSeat, stoolSeat, tableSeat, armchair];
  surfaces.push(...HELD);

  // ---------- Petits outils de dessin ----------
  const sprites = new Map();
  function glowSprite(rgb) {
    if (sprites.has(rgb)) return sprites.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.35, `rgba(${rgb}, .55)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    sprites.set(rgb, canvas);
    return canvas;
  }
  function glow(c, x, y, r, alpha, rgb, sy = 1) {
    if (alpha < 0.01) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(glowSprite(rgb), x - r, y - r * sy, r * 2, r * 2 * sy);
    c.globalAlpha = 1;
  }
  const WARM = "255, 186, 92";
  const FLAME = "255, 214, 130";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  // Un découpage, à sa place dans l'illustration.
  const BOXES = {
    bureau: { x: 140, y: 525, w: 530, h: 360 },
    chaise: { x: 325, y: 555, w: 165, h: 105 },
    barreaux: { x: 530, y: 275, w: 970, h: 497 },
    lanterne: { x: 945, y: 88, w: 123, h: 210 },
    fenetre: { x: 80, y: 280, w: 125, h: 315 },
    carreaux: { x: 735, y: 410, w: 610, h: 135 },
    taches1: { x: 50, y: 878, w: 300, h: 80 },
    taches2: { x: 1425, y: 830, w: 360, h: 85 },
  };
  function cutout(ctx, name) {
    const image = art()[name];
    const b = BOXES[name];
    if (image) ctx.drawImage(image, P(b.x), P(b.y), P(b.w), P(b.h));
  }

  // ---------- Les personnages du lieu ----------
  const LIST = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
  const persoOf = (i) => LIST[i % LIST.length] || 0;
  function npc(id, name, look, sit = false) {
    const body = window.WorldPhysics.create({ x: 0, y: 0, d: 1 });
    body.ground = {};
    body.time = 0;
    body.sit = sit;
    return {
      id, name, look,
      person: {
        id: `pnj-${id}`, name, look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: Math.random() * 6, still: 0 },
      },
    };
  }
  // Le même que dans la rue du centre et au saloon.
  const SHERIFF = npc("sherif", "Le shérif", { c: 6, e: 0, h: 1, p: persoOf(6) });
  const topOf = (person) => window.WorldArt?.topOf?.(person) || 60;
  function pose(n, moving, d, speed, dt) {
    const { body, anim } = n.person;
    body.vx = moving ? d * speed : 0;
    body.d = d;
    body.time += dt;
    anim.walk += Math.abs(body.vx) * dt * 0.052;
    anim.turn += (d - anim.turn) * Math.min(1, dt * 10);
    anim.breath += dt;
  }
  function drawPerson(ctx, n, x, y, s, now) {
    const Art = window.WorldArt;
    if (!Art) return;
    ctx.save();
    ctx.translate(P(x), P(y));
    ctx.scale(s, s);
    Art.drawCharacter(ctx, n.person, 0, 0, now);
    ctx.restore();
  }
  function hat(ctx, x, y, s, d, felt = "#3a2a22", band = "#c79a3a") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * d, s);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 2;
    ctx.fillStyle = felt;
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 5.5, -0.06, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, -1);
    ctx.bezierCurveTo(-14, -17, -6, -19, 0, -14);
    ctx.bezierCurveTo(6, -19, 14, -17, 13, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = band;
    ctx.fillRect(-12.5, -4.5, 25, 3.5);
    ctx.restore();
  }
  function star(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 2.6 : 6;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffd23e";
    ctx.fill();
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  // Le journal du shérif : un avis à l'en-tête rouge. Une fois sur deux, il le tient à l'envers.
  function journal(ctx, x, y, s, upside) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.rotate(upside ? Math.PI - 0.08 : -0.08);
    ctx.lineJoin = "round";
    ctx.fillStyle = "#efe0bc";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.rect(-11, -15, 22, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b8352a";
    ctx.fillRect(-8, -12, 16, 5);
    ctx.fillStyle = "#7a6248";
    for (let i = 0; i < 4; i += 1) ctx.fillRect(-8, -3 + i * 4, i % 2 ? 11 : 16, 1.6);
    ctx.restore();
  }
  function caseFile(ctx, x, y, scale, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(angle);
    ctx.strokeStyle = "#39291e";
    ctx.lineWidth = 1.65;
    ctx.lineJoin = "round";
    ctx.fillStyle = "#c89352";
    ctx.beginPath();
    ctx.moveTo(-26, -11);
    ctx.lineTo(-14, -11);
    ctx.lineTo(-11, -16);
    ctx.lineTo(9, -16);
    ctx.lineTo(13, -11);
    ctx.lineTo(26, -11);
    ctx.lineTo(25, 12);
    ctx.lineTo(-25, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f4d8a0";
    ctx.fillRect(-18, -7, 36, 12);
    ctx.fillStyle = "#69432c";
    ctx.font = "bold 7px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DOSSIER", 0, 2);
    ctx.restore();
  }
  // Le tampon : il monte, il tape, toutes les 1,6 s.
  function stamp(ctx, x, y, s, since) {
    const p = (since % 1.6) / 1.6;
    const lift = p < 0.8 ? Math.sin(Math.PI * p / 0.8) * 16 : 0;
    ctx.save();
    ctx.translate(x, y - lift * s);
    ctx.scale(s, s);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 1.6;
    ctx.fillStyle = "#8a5a34";
    ctx.beginPath();
    ctx.ellipse(0, -11, 4.5, 4.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-2, -8, 4, 7);
    ctx.strokeRect(-2, -8, 4, 7);
    ctx.fillStyle = "#b8352a";
    ctx.fillRect(-7, -2, 14, 4);
    ctx.strokeRect(-7, -2, 14, 4);
    ctx.restore();
  }
  function snores(ctx, x, head, s, now) {
    ctx.save();
    ctx.font = `800 15px ${window.WorldArt?.FONT || "sans-serif"}`;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (now / 2400 + i / 3) % 1;
      const size = (0.7 + p * 0.7) * s;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 4) * (1 - p);
      ctx.translate(x + (14 + p * 20 + Math.sin(p * 6 + i) * 4) * s, head - (8 + p * 32) * s);
      ctx.scale(size, size);
      ctx.rotate(-0.2);
      ctx.strokeStyle = Ink.INK;
      ctx.strokeText("Z", 0, 0);
      ctx.fillStyle = "#f2f6ff";
      ctx.fillText("Z", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  // Une tournée : des arrêts [x, y, attente, assis], parcourus à vitesse fixe, sur l'horloge commune.
  function route(points, speed) {
    const legs = points.map(([x, y, wait = 0, seated = false], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return { x, y, wait, seated, nx, ny, go: Math.hypot(nx - x, ny - y) / speed };
    });
    const period = legs.reduce((sum, leg) => sum + leg.wait + leg.go, 0);
    return {
      period,
      at(local) {
        let acc = 0;
        for (let i = 0; i < legs.length; i += 1) {
          const leg = legs[i];
          if (local < acc + leg.wait) return { x: leg.x, y: leg.y, moving: false, seated: leg.seated, d: leg.nx >= leg.x ? 1 : -1, stop: i, since: local - acc };
          acc += leg.wait;
          if (local < acc + leg.go) {
            const k = (local - acc) / leg.go;
            return { x: mix(leg.x, leg.nx, k), y: mix(leg.y, leg.ny, k), moving: true, d: leg.nx >= leg.x ? 1 : -1, stop: -1, since: 0 };
          }
          acc += leg.go;
        }
        return { x: legs[0].x, y: legs[0].y, moving: false, seated: legs[0].seated, d: 1, stop: 0, since: 0 };
      },
    };
  }

  // Le shérif : la même ronde que dans la rue du centre (armaville.js : période 120 s, décalage 40 s, 25 s dehors). Avant de
  // sortir et après être rentré, il longe le mur de la fenêtre jusqu'à la porte de gauche. Entre les deux (77 s), un programme tiré de la ronde : le même chez tout
  // le monde, jamais le même deux rondes de suite. Assis : il lit (à l'envers), tamponne, boit son kafé, pique un somme. Debout :
  // il va voir les avis de recherche, secoue la grille, regarde la rue, fouille son manteau, fait les cent pas sur le tapis.
  const SH_PERIOD = 120;
  const SH_OUT = 25;
  const SH_WALK = 9;
  const SH_IN = SH_OUT + SH_WALK;
  const SH_LEAVE = SH_PERIOD - SH_WALK;
  const SH_CHAIR = { x: 408, y: 672 };
  // Sa sortie : de son fauteuil, le long du mur de la fenêtre, puis par la porte de gauche, comme les joueurs.
  const SH_ROUTE = [[408, 680], [258, 680], [150, 812], [60, 920], [-150, 960]];
  // Debout à côté de son fauteuil, quand quelqu'un s'y est mis.
  const SH_BESIDE = { x: 486, y: 680 };
  const SH_STEP = 165;
  const FROM_DESK = [[408, 680], [530, 680], [628, 772], [700, 800]];
  const OUTINGS = {
    affiches: { path: [...FROM_DESK, [1120, 872], [1652, 846]], d: 1, stay: [7, 10] },
    grille: { path: [...FROM_DESK, [1012, 790]], d: 1, stay: [6, 8] },
    fenetre: { path: [[408, 680], [258, 680], [150, 812], [112, 846]], d: -1, stay: [6, 9] },
    manteau: { path: [...FROM_DESK, [1320, 902], [1886, 872]], d: 1, stay: [5, 7] },
    tapis: { path: [...FROM_DESK, [880, 900]], d: 1, stay: [8.4, 8.4], pace: true },
  };
  const pathLength = (points) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
  for (const o of Object.values(OUTINGS)) o.go = pathLength(o.path) / SH_STEP;
  // La traversée vers la porte, au même pas : le reste de SH_WALK, il est dehors (en sortant) ou pas encore entré.
  const SH_GO = Math.min(SH_WALK, pathLength(SH_ROUTE) / SH_STEP);
  const SEATED = ["lire", "tampon", "kafe", "lire", "tampon", "kafe", "sieste"];
  const SH_SAY = {
    lire: ["« W… A… N… » Wagon ?", "« Mort ou vif. » Non : « Mort ou neuf. »", "Je lis. Ne me dérange pas.", "Ce mot-là, je le connais. C'est… un mot.", "Il manque des lettres, dans ce journal.", "Page 3. Il y a un dessin. Enfin."],
    tampon: ["Refusé.", "Accordé. Je crois.", "Tamponné. Je sais pas quoi, mais c'est tamponné.", "Un coup de tampon, et c'est la loi.", "Celui-là, deux fois. Il l'a mérité."],
    kafe: ["Le kafé de la ville. Il a goût de cartouche.", "Froid. Comme la justice.", "Le troisième. La loi ne dort jamais.", "Qui a mis du sel dedans ?"],
    sieste: ["Je ne dormais pas. Je réfléchissais les yeux fermés.", "Hein ? Qui a dit « shérif » ?", "Je surveillais. Avec les paupières."],
    affiches: ["Celui-là, je l'ai vu. Ou son frère.", "Mille kafs. Ça fait combien de bières ?", "Il a une tête de Wagon, celui-là.", "Recherché. Par moi. Pas très fort.", "Lui, s'il entre, je fais semblant de dormir."],
    grille: ["Ça tient.", "Cellule vide. Ça m'inquiète.", "Bonne grille. Mauvaise serrure.", "Personne ne s'est évadé. Personne n'est entré non plus."],
    fenetre: ["La rue est calme. Trop calme.", "Le cheval me regarde encore.", "Rien. Rien. Un chien. Rien.", "Si quelqu'un vient, je ne suis pas là."],
    manteau: ["Elle est où, cette clé…", "Un mouchoir. Une balle. Un vieux biscuit.", "Ma poche droite me ment depuis des années.", "Il me va encore. Presque."],
    tapis: ["Réfléchir. Ça fatigue.", "Un shérif, ça arpente.", "Encore un tour. Ça fait travailler.", "Ce tapis sonne creux. Je ne veux pas savoir."],
    entre: ["Rien à signaler. Comme d'hab.", "La rue est à moi. Le fauteuil aussi.", "Ma ronde est faite. Ma journée aussi.", "Ça sent le kafé froid, ici."],
    sort: ["Je vais faire ma ronde. Touchez à rien.", "La ville a besoin de moi. Elle ne le sait pas.", "Je reviens. Ne vous évadez pas.", "Ronde. Personne ne bouge."],
    debout: ["Mon fauteuil. Debout.", "Tu es assis sur trente ans de carrière.", "Je compte jusqu'à trois. Je sais compter jusqu'à trois.", "C'est le fauteuil de la loi. Pas un banc."],
    prisonnier: ["Le prisonnier, au calme.", "Toi, là-dedans, tu restes là.", "Profite du lit. Il est compris.", "Tu as droit à un repas. Je l'ai mangé."],
    nuit: ["Mmh… mort ou… neuf…", "Pas… le cheval…", "W… A… N… Wanda ?", "Maman… je sais lire…", "Lâche… ce tampon…", "Touchez… à rien…"],
  };
  const programs = new Map();
  // Le programme d'une ronde : des activités bout à bout, sur l'horloge locale de la ronde (de SH_IN à SH_LEAVE).
  function programFor(lap) {
    if (programs.has(lap)) return programs.get(lap);
    let i = 0;
    const r = () => rand(lap * 7.31 + (i += 1) * 1.913);
    const acts = [];
    let t = SH_IN;
    let last = "";
    let napped = false;
    let lastOut = "";
    const seated = (dur) => {
      const kinds = SEATED.filter((k) => k !== last && !(k === "sieste" && napped));
      const kind = kinds[Math.floor(r() * kinds.length)];
      napped ||= kind === "sieste";
      acts.push({ kind, seated: true, t0: t, t1: t + dur });
      last = kind;
      t += dur;
    };
    seated(6 + r() * 6);
    while (SH_LEAVE - t > 6) {
      const names = Object.keys(OUTINGS).filter((k) => k !== lastOut);
      const name = names[Math.floor(r() * names.length)];
      const out = OUTINGS[name];
      const stay = mix(out.stay[0], out.stay[1], r());
      if (r() < 0.85 && out.go * 2 + stay + 6 <= SH_LEAVE - t) {
        acts.push({ kind: name, out, go: out.go, stay, t0: t, t1: t + out.go * 2 + stay });
        last = name;
        lastOut = name;
        t += out.go * 2 + stay;
      }
      seated(Math.min(SH_LEAVE - t, 6 + r() * 5));
    }
    acts[acts.length - 1].t1 = SH_LEAVE;
    programs.set(lap, acts);
    if (programs.size > 4) programs.delete(programs.keys().next().value);
    return acts;
  }
  // Quelqu'un dans son fauteuil (mis à jour par people()) : il reste debout à côté.
  let chairTaken = false;
  function pathAt(points, k) {
    const legs = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    let left = legs.reduce((a, b) => a + b, 0) * clamp(k, 0, 1);
    for (let i = 0; i < legs.length; i += 1) {
      if (left <= legs[i] || i === legs.length - 1) {
        const u = clamp(left / (legs[i] || 1), 0, 1);
        return { x: mix(points[i][0], points[i + 1][0], u), y: mix(points[i][1], points[i + 1][1], u) };
      }
      left -= legs[i];
    }
    return { x: points[0][0], y: points[0][1] };
  }
  // Le sens de la marche le long d'un chemin, à la fraction k.
  function headingAt(points, k, back) {
    const a = pathAt(points, k);
    const b = pathAt(points, back ? k - 0.01 : k + 0.01);
    return b.x >= a.x ? 1 : -1;
  }
  function sheriffAt(t) {
    const lap = Math.floor((t + 40) / SH_PERIOD);
    const start = lap * SH_PERIOD - 40;
    const local = t - start;
    // Comme la rue : la nuit, il ne sort pas. Il dort à son bureau.
    const sleeping = Boolean(window.WorldSky?.asleep?.("armaville-sherif", start));
    if (sleeping) return { ...SH_CHAIR, seated: true, asleep: true, moving: false, d: 1, lap, act: { kind: "nuit" }, seg: -1, since: local };
    if (local < SH_OUT) return null;
    if (local < SH_IN) {
      const k = clamp((SH_IN - local) / SH_GO, 0, 1);
      return { ...pathAt(SH_ROUTE, k), moving: k < 1, d: headingAt(SH_ROUTE, k, true), lap, act: { kind: "entre" }, seg: -2, since: local - (SH_IN - SH_GO) };
    }
    if (local > SH_LEAVE) {
      const k = clamp((local - SH_LEAVE) / SH_GO, 0, 1);
      return { ...pathAt(SH_ROUTE, k), moving: k < 1, d: k < 1 ? headingAt(SH_ROUTE, k) : -1, lap, act: { kind: "sort" }, seg: -3, since: local - SH_LEAVE };
    }
    const acts = programFor(lap);
    let seg = acts.findIndex((a) => local < a.t1);
    if (seg < 0) seg = acts.length - 1;
    const act = acts[seg];
    const since = local - act.t0;
    const base = { lap, act, seg, since };
    if (act.seated) {
      if (chairTaken) return { ...SH_BESIDE, seated: false, moving: false, d: -1, cross: true, ...base };
      return { ...SH_CHAIR, seated: true, moving: false, d: 1, asleep: act.kind === "sieste" && since > 1.2 && since < act.t1 - act.t0 - 1.5, ...base };
    }
    const { out, go, stay } = act;
    if (since < go) return { ...pathAt(out.path, since / go), moving: true, d: headingAt(out.path, since / go), ...base };
    if (since > go + stay) {
      const k = 1 - (since - go - stay) / go;
      return { ...pathAt(out.path, k), moving: true, d: headingAt(out.path, k, true), ...base };
    }
    const [x, y] = out.path[out.path.length - 1];
    // Les cent pas : un aller-retour sur le tapis, d'un bout de l'étoile à l'autre.
    if (out.pace) {
      const u = (since - go) / 4.2;
      const k = Math.abs(((u + 1) % 2) - 1);
      return { x: x + k * 300, y, moving: true, d: Math.floor(u) % 2 ? -1 : 1, there: true, ...base };
    }
    return { x, y, moving: false, d: out.d, there: true, ...base };
  }

  // ---------- Ce qu'on peut faire (↑ contre le fond) ----------
  const SPOTS = [
    { id: "fenetre", level: "floor", x1: 50, x2: 150, lines: ["Dehors, la rue. Le shérif t'y a vu.", "Une mouche. Elle a l'air de purger une peine.", "Les vitres sont propres. C'est le seul truc propre, ici."] },
    { id: "fenetre", level: "floor", x1: 150, x2: 258, lines: ["La rue. Personne. C'est bon signe, ou c'est mauvais.", "Il y a un cheval. Il te regarde."] },
    { id: "trophee", level: "floor", x1: 258, x2: 330, lines: ["Le cerf a l'air d'avoir compris. Trop tard.", "Il a des yeux en verre. Il te suit quand même.", "Coupable d'avoir traversé hors des clous."] },
    { id: "note", level: "floor", x1: 330, x2: 396, lines: ["Une note de service, signée d'une croix.", "« Penser à apprendre à lire. » Écrit par quelqu'un d'autre.", "Une liste de courses. Ou un mandat d'arrêt."] },
    { id: "affiche", level: "floor", x1: 396, x2: 530, lines: ["SHERIFF. Ça au moins, il le reconnaît. C'est la forme de l'étoile.", "Il l'a accrochée lui-même. À l'envers, au début.", "Une étoile, un mot. Le programme tient en ça."] },
    { id: "barreaux", level: "floor", x1: 530, x2: 937 },
    { id: "grille", level: "floor", x1: 937, x2: 1139 },
    { id: "barreaux", level: "floor", x1: 1139, x2: 1496 },
    { id: "avis", level: "floor", x1: 1496, x2: 1648, page: 0 },
    { id: "avis", level: "floor", x1: 1648, x2: 1800, page: 1 },
    { id: "manteau", level: "floor", x1: 1800, x2: 1950 },
    { id: "lampe", level: "desk", x1: DESK.x1, x2: 292 },
    { id: "livres", level: "desk", x1: 292, x2: 372, lines: ["« Apprendre à lire en 30 jours. » Marque-page : page 1.", "« Le Code de l'Ouest. » Il sert à caler la table.", "Le tome 2 n'a jamais servi non plus."] },
    { id: "lettres", level: "desk", x1: 372, x2: 490 },
    { id: "plume", level: "desk", x1: 490, x2: 548, lines: ["La plume. Sèche. Comme l'instruction.", "Elle n'a jamais écrit qu'une croix."] },
    { id: "coffret", level: "desk", x1: 548, x2: DESK.x2 + 2 },
    { id: "lit", level: "cell", x1: CELL.x1, x2: 905 },
    { id: "cellule", level: "cell", x1: 905, x2: 990, lines: ["Quelqu'un a compté les jours. Il s'est arrêté à 3.", "Le mur est froid. Pas toi ?"] },
    { id: "reglement", level: "cell", x1: 990, x2: 1082, lines: ["Règlement : article 1, ne pas sortir. Article 2, voir article 1.", "Le shérif l'a fait écrire. Il le croit plus sévère.", "En bas, à la main : « le lit n'est pas compris »."] },
    { id: "cellule", level: "cell", x1: 1082, x2: 1242, lines: ["Une fenêtre à barreaux. Par-dessus d'autres barreaux. On n'est jamais trop sûr.", "Ça sent le remède. Et le pied."] },
    { id: "tabouret", level: "cell", x1: 1242, x2: 1342 },
    { id: "table", level: "cell", x1: 1342, x2: 1404 },
    { id: "cruche", level: "cell", x1: 1404, x2: CELL.x2 + 2 },
  ];
  function levelAt(x, lane) {
    if (inCellLane(x, lane)) return "cell";
    if (inDesk(x) && lane > DESK.y1 + 2) return "desk";
    return "floor";
  }
  function spotFor(x, lane) {
    const level = levelAt(x, lane);
    if (lane > backAt(x, lane) + 1.5) return null;
    return SPOTS.find((s) => s.level === level && x >= s.x1 && x < s.x2) || null;
  }
  const spotAt = (body) => (body.aisle && !body.hop ? spotFor(body.x / K, laneOf(body) / K) : null);

  const fx = { lantern: -99, lamp: -99, bars: -99, barsX: 0, barsPress: -99, coffre: 0, bump: -99, cross: null };

  function openGate(t) {
    if (!gate.want) sfx("grincement", 1040, 560, 0.8);
    gate.want = true;
    gate.until = t + 9;
  }
  function shakeBars(x, t) {
    fx.bars = t;
    fx.barsX = x;
    sfx("clink", x, 560, 0.7);
  }
  function seatOn(person, seat) {
    const b = person.body;
    if (!person.isMe) return;
    b.ground = seat;
    b.climb = false;
    b.aisle = false;
    b.hop = false;
    b.x = clamp(b.x, seat.x1, seat.x2);
    b.y = seat.y1;
    b.vx = 0;
    b.vy = 0;
    b.sit = true;
  }
  // Se lever d'un siège posé : on reprend pied à la profondeur d'où l'on y est venu.
  function leaveSeat(b) {
    const seat = b.ground;
    b.sit = false;
    b.y = P(seat.exit);
    b.lane = b.y;
    b.climb = true;
    b.aisle = true;
    b.ground = floors[0];
    b.vy = 0;
  }
  // ---------- Les papiers : les lettres du bureau et les avis de recherche, qu'on lit en grand ----------
  // Une feuille par-dessus la toile. Tant qu'elle est ouverte, les touches lui reviennent : ← / → tournent, ↓ repose.
  const paperUrl = (name) => `/assets/monde/sherif/${name}.webp?v=2`;
  const LETTERS = { pages: ["lettre1", "lettre2", "lettre3"], alt: ["La sommation du juge Duncan.", "La convocation du juge Duncan, adressée à Sky James.", "Une lettre de menaces anonyme, adressée à Sky James."], more: "autre lettre", lines: ["C'est pour un certain Sky. Je crois.", "Ça dit quoi ? Non. Je sais. Je vérifiais.", "Repose ça. C'est de la justice.", "Le juge écrit beaucoup. Je réponds par une croix."] };
  // Les deux avis : Mr SkyJames (le visuel du Kafmonde, SOURCES.sky de maps.js) et Fafanou (SOURCES.fafanou), en sépia.
  const POSTERS = { pages: ["wanted1", "wanted2"], alt: ["Avis de recherche : Mr SkyJames, 50 000 KP.", "Avis de recherche : Fafanou, 50 000 KP."], more: "autre affiche", lines: ["Si tu les croises : 50 000 KP. Pour moi.", "Je les reconnaîtrais entre mille. Sauf de face.", "Mort ou neuf, c'est écrit.", "Le monsieur au casque, il sourit trop pour être honnête."] };
  const paper = { set: null, i: 0, held: 0, mute: 0, seen: 0, box: null, image: null, help: null };
  function paperBox() {
    if (paper.box) return paper.box;
    const box = document.createElement("div");
    box.className = "monde-papier";
    box.hidden = true;
    paper.image = document.createElement("img");
    paper.image.alt = "";
    paper.help = document.createElement("p");
    box.append(paper.image, paper.help);
    // Un clic sur la feuille la tourne ; à côté, on la repose.
    box.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (event.target === paper.image && paper.set.pages.length > 1) turnPaper(1);
      else closePaper();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closePaper(); });
    document.getElementById("mondeStage").append(box);
    paper.box = box;
    return box;
  }
  function showPage() {
    paper.image.src = paperUrl(paper.set.pages[paper.i]);
    paper.image.alt = paper.set.alt[paper.i];
    // La feuille arrive de nouveau : on rejoue son entrée.
    paper.image.classList.remove("monde-papier-in");
    void paper.image.offsetWidth;
    paper.image.classList.add("monde-papier-in");
  }
  function openPaper(person, set, page) {
    if (!person.isMe || paper.set) return;
    const box = paperBox();
    paper.set = set;
    paper.i = page;
    paper.held = person.body.k;
    paper.seen = performance.now();
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    paper.help.textContent = touch ? `Touche la feuille : ${set.more}  ·  à côté : reposer` : `← → ${set.more}  ·  ↓ reposer`;
    showPage();
    box.hidden = false;
    sfx("papier", person.body.x / K, 660, 0.9);
    // Si l'on change de carte sans la reposer (le plan, un retour à l'accueil), elle ne reste pas là.
    const check = () => {
      if (!paper.set) return;
      if (performance.now() - paper.seen > 2500) closePaper(false);
      else setTimeout(check, 400);
    };
    setTimeout(check, 400);
  }
  function turnPaper(step) {
    const n = paper.set.pages.length;
    if (n < 2) return;
    paper.i = (paper.i + step + n) % n;
    showPage();
    sfx("papier", 400, 660, 0.7);
  }
  function closePaper(aloud = true) {
    if (!paper.set) return;
    const set = paper.set;
    paper.set = null;
    paper.box.hidden = true;
    paper.mute = paper.held;
    if (!aloud) return;
    sfx("papier", 400, 660, 0.5);
    const t = lastT;
    const boss = sheriffAt(t);
    if (boss?.seated && !boss.asleep) say("sherif-pnj", 408, 520, set.lines[Math.floor(t / 5) % set.lines.length], t, { dur: 2.6 });
  }
  // Les touches de qui joue ici : celles de la feuille si elle est ouverte ; derrière le bureau, on remonte sur le rail.
  function steerKeys(body, keys) {
    if (paper.set) {
      paper.seen = performance.now();
      const fresh = keys & ~paper.held;
      paper.held = keys;
      if (fresh & (KEY.down | KEY.up | KEY.jump)) closePaper();
      else if (fresh & KEY.left) turnPaper(-1);
      else if (fresh & KEY.right) turnPaper(1);
      return 0;
    }
    // La touche qui a reposé la feuille ne fait rien d'autre tant qu'on ne l'a pas lâchée.
    if (paper.mute) {
      paper.mute &= keys;
      keys &= ~paper.mute;
    }
    const x = body.x / K;
    const lane = laneOf(body) / K;
    if (body.aisle && !body.hop && behindDesk(x, lane) && !(keys & KEY.down) && lane > lerpLine(RAIL, x) + 2) return keys | KEY.up;
    return keys;
  }

  function useSpot(person, spot, t, crowd = []) {
    const x = person.body.x / K;
    const y = laneOf(person.body) / K;
    const head = y - topOf(person) * depthAt(x, y) / K - 30;
    const key = `${spot.id}-${person.id}`;
    const boss = sheriffAt(t);
    switch (spot.id) {
      case "grille":
        openGate(t);
        if (boss?.seated && !boss.asleep) say("sherif-pnj", 408, 520, pick(window.WorldMaps.noel(["Qui touche à ma grille ?", "C'est pas une porte de saloon.", "Tu entres, tu restes. C'est le principe."], ["Qui touche à ma grille ? Elle a une guirlande.", "C'est pas une porte de saloon. Ni une cheminée.", "Tu entres, tu restes. Même pour le réveillon."]), person, t), t, { dur: 2.2 });
        return;
      case "lettres":
        window.KafRecits?.cue("sherif", "lettre", person);
        openPaper(person, LETTERS, 0);
        return;
      case "avis":
        window.KafRecits?.cue("sherif", "portrait", person,
          crowd.find(p => p !== person && p.player && p.body.aisle && inCellLane(p.body.x / K, laneOf(p.body) / K)));
        openPaper(person, POSTERS, spot.page);
        return;
      case "barreaux":
        shakeBars(x, t);
        say(key, x, head, pick(["Personne. Pour l'instant.", "Ça tient.", "Cellule libre. S'adresser au shérif.", "Le lit est fait. Ça ne présage rien de bon."], person, t), t, { dur: 2.2 });
        return;
      case "lampe":
        fx.lamp = t;
        sfx("pop", 250, 620, 0.4);
        say(key, x, head, pick(["Elle chauffe.", "Ne pas renverser. Tout est en bois, ici. Le shérif aussi.", "Elle éclaire. Il lit quand même pas."], person, t), t, { dur: 2.2 });
        return;
      case "coffret":
        sfx("toctoc", 590, 640, 0.7);
        fx.coffre += 1;
        say(key, x, head, window.WorldMaps.desktop && crowd.filter((p) => Math.abs(p.body.x / K - x) < 120 && Math.abs(p.body.y / K - person.body.y / K) < 110).length > 1
          ? "La commission d'enquête a trouvé une botte. Toujours une seule."
          : ["Pièces à conviction : une seringue, un dentier, une kafetière.", "Une carte à jouer. Un cinquième as.", "Une gourde de moonshine. Scellée. Enfin, ouverte.", "Une botte. Une seule. Affaire en cours."][fx.coffre % 4], t, { dur: 2.6 });
        return;
      case "manteau":
        sfx("thunk", 1890, 560, 0.3);
        say(key, x, head, boss?.seated ? pick(["Pas touche, c'est celui de rechange.", "Il sent le vieux cheval."], person, t) : pick(["Il n'est pas à ta taille.", "Il y a un trou de balle dans la manche. Et un mouchoir.", "Dans la poche : la clé de la cellule. Il la cherche depuis mars."], person, t), t, { dur: 2.4 });
        return;
      case "lit":
        seatOn(person, bedSeat);
        sfx("thunk", 800, 640, 0.3);
        return;
      case "tabouret":
        seatOn(person, stoolSeat);
        sfx("thunk", 1298, 640, 0.3);
        return;
      case "table":
        seatOn(person, tableSeat);
        sfx("thunk", 1376, 614, 0.3);
        if (person.isMe) say(key, 1376, 470, pick(["Assis sur la table. Le règlement ne l'interdit pas. Il ne dit rien du tout.", "La cruche te regarde de haut.", "D'ici, on voit la rue. Elle ne te voit pas."], person, t), t, { dur: 2.4 });
        return;
      case "cruche":
        sfx("clink", 1410, 540, 0.5);
        say(key, x, head, pick(["De l'eau. Tiède. On a connu pire.", "Tu bois. Ça a un goût de cuivre.", "Une mouche nage dedans. Elle a l'air d'y purger une peine."], person, t), t, { dur: 2.2 });
        return;
      default:
        sfx("pop", x, y, 0.4);
    }
    if (spot.lines) say(key, x, head, pick(spot.lines, person, t), t, { dur: 2.6 });
  }
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    if (ground === lanternTop) {
      fx.lantern = t;
      sfx("tintement", x, 200, 0.6);
      if (person.isMe) say(`lanterne-${person.id}`, x, 70, pick(["Elle tient. Pour l'instant.", "D'ici, tout le monde a l'air coupable.", "Ça balance."], person, t), t, { dur: 2.2 });
    } else if (ground === deskTop) {
      sfx("thunk", x, 684, 0.4);
      const boss = sheriffAt(t);
      if (boss?.seated && !boss.asleep) say("sherif-pnj", 408, 520, pick(window.WorldMaps.noel(["Descends de là. C'est un meuble de l'État.", "Tes bottes sur mes dossiers.", "Tu marches sur la loi."], ["Descends de là. C'est un meuble de l'État. Décoré.", "Tes bottes sur ma liste des pas sages.", "Tu marches sur la loi. Et sur le papier cadeau."]), person, t), t, { dur: 2.4 });
      else if (boss?.asleep) say("sherif-pnj", 408, 520, pick(["Mmh… descends…", "Zz… la loi… zz…"], person, t), t, { dur: 2 });
    } else if (ground === bench) sfx("thunk", x, 700, 0.3);
  }

  const watch = A.watcher();
  const upHeld = new Map();
  const downHeld = new Map();
  const standing = new Map();
  const inChair = (b) => b.sit && (b.ground === armchair || (b.x / K > 365 && b.x / K < 455 && b.y / K > 640 && b.y / K < 690));
  function people(crowd, t) {
    watch(crowd, { land: (person, ground) => landedOn(person, ground, t) });
    chairTaken = crowd.some((p) => inChair(p.body));
    prisoner = crowd.some((p) => inCell(p.body.x / K) && (p.body.sit ? p.body.y / K > 560 : laneOf(p.body) / K <= CELL.front + 1));
    for (const person of crowd) {
      const body = person.body;
      const up = Boolean(body.k & KEY.up);
      const down = Boolean(body.k & KEY.down);
      const x = body.x / K;
      const lane = laneOf(body) / K;
      if (person.isMe) {
        if (body.aisle) meInCell = inCellLane(x, lane);
        // Assis dans son fauteuil quand il revient : il attend un peu à côté, puis il te pousse.
        if (inChair(body) && fx.cross !== null && t - fx.cross > 6) {
          leaveSeat(body);
          body.x = P(318);
          sfx("thunk", 408, 668, 0.5);
          say("sherif-pnj", 408, 500, pick(["Merci. La loi se rassoit.", "Dehors. Enfin, debout.", "Tu me l'as chauffé. C'est déjà ça."], person, t), t, { dur: 2.4 });
          fx.cross = null;
          continue;
        }
        if (body.sit && HELD.includes(body.ground) && (body.k & (KEY.left | KEY.right | KEY.up | KEY.jump))) {
          if (!upHeld.get(person.id)) {
            leaveSeat(body);
            upHeld.set(person.id, up);
            downHeld.set(person.id, down);
            continue;
          }
        }
      }
      if (up && !upHeld.get(person.id) && !body.hop) {
        const spot = spotAt(body);
        if (spot) useSpot(person, spot, t, crowd);
      }
      upHeld.set(person.id, up);
      if (down && !downHeld.get(person.id) && body.aisle && !body.hop) {
        // ↓ tout contre les barreaux, depuis la cellule : on secoue ; contre la grille, elle s'ouvre.
        if (inCell(x) && lane <= CELL.front + 1 && lane >= CELL.front - 3) {
          if (inGate(x)) {
            openGate(t);
            say(`grille-${person.id}`, x, lane - 130, pick(["La serrure ne ferme pas. Elle n'a jamais fermé.", "Elle s'ouvre. C'est presque vexant.", "Un coup d'épaule. Ça suffit."], person, t), t, { dur: 2.2 });
          } else {
            shakeBars(x, t);
            const cellmates = window.WorldMaps.desktop ? crowd.filter((p) => p.body.aisle && inCell(p.body.x / K) && Math.abs(laneOf(p.body) / K - lane) < 70).length : 0;
            if (cellmates > 1) {
              fx.bars = t;
              fx.barsX = 1040;
              say(`cellule-coop-${person.id}`, x, lane - 148, "À plusieurs, ça reste une cellule. Mais ça résonne mieux.", t, { dur: 2.4 });
            }
            if (person.isMe && cellmates < 2) say(`barreaux-${person.id}`, x, lane - 130, pick(["Ça tient.", "Innocent ! Enfin, pas tout à fait.", "La grille, c'est plus loin."], person, t), t, { dur: 2 });
          }
        }
        // ↓ derrière le bureau : le fauteuil.
        if (x >= 370 && x <= 450 && behindDesk(x, lane)) {
          const boss = sheriffAt(t);
          if (boss?.seated) say("sherif-pnj", 408, 520, boss.asleep ? "Mmh… mon… fauteuil…" : pick(["Mon fauteuil. Mon bureau. Ma ville.", "Il est pris. Par la loi.", "Tu vois quelqu'un assis ? C'est moi."], person, t), t, { dur: 2.2 });
          else {
            seatOn(person, armchair);
            sfx("thunk", 408, 668, 0.3);
            if (person.isMe) say(`fauteuil-${person.id}`, 408, 520, pick(["Encore chaud. Le pouvoir, ça tient chaud.", "Shérif par intérim. Tu ne sais pas lire non plus ?", "On voit bien la cellule, d'ici. Elle t'attend."], person, t), t, { dur: 2.4 });
          }
        }
      }
      downHeld.set(person.id, down);
      // Rester planté sur l'étoile du tapis : quelque chose sonne creux.
      const idle = body.aisle && !body.hop && Math.abs(body.vx) < 20 && Math.abs(lane - 880) < 28 && Math.abs(x - 1012) < 70;
      const since = idle ? (standing.get(person.id) ?? t) : null;
      if (since === null) standing.delete(person.id);
      else {
        standing.set(person.id, since);
        if (person.isMe && t - since > 4) {
          standing.set(person.id, t + 12);
          sfx("toctoc", x, lane, 0.5);
          say(`tapis-${person.id}`, x, lane - 190, pick(["Ça sonne creux, là-dessous.", "Une trappe, sous le tapis ? Non. Rien. Oublie.", "L'étoile a été lavée. Pas le reste."], person, t), t, { dur: 2.6 });
        }
      }
      // Et le shérif, sur son chemin.
      if (body.aisle && t - fx.bump > 7) {
        const boss = sheriffAt(t);
        if (boss && boss.moving && Math.abs(boss.x - x) < 60 && Math.abs(boss.y - lane) < 36) {
          fx.bump = t;
          say("sherif-pnj", boss.x, boss.y - 180, pick(["Attention où tu marches.", "Tes papiers. Non, je plaisante.", "Tu veux une cellule ?", "Je t'ai à l'œil. Le gauche."], person, t), t, { dur: 2.4 });
        }
      }
    }
  }

  // ---------- La grille ----------
  // Elle pivote vers l'intérieur de la cellule, sur ses charnières de droite. Dessinée en tranches : plus elle s'ouvre, plus le
  // bord libre s'éloigne, donc rapetisse vers la ligne d'horizon de la pièce.
  const HORIZON = 500;
  function updateGate(crowd, t, dt) {
    const pressing = window.WorldMaps.desktop && crowd.find((p) => {
      const b = p.body;
      const x = b.x / K;
      const lane = laneOf(b) / K;
      return b.aisle && Math.abs(x - 1040) < 150 && lane > CELL.front - 4 && lane < lerpLine(BACK, x) + 2
        && (x < 1040 ? b.k & KEY.right : b.k & KEY.left);
    });
    if (pressing && gate.open < 0.18 && t - fx.barsPress > 0.8) {
      fx.barsPress = fx.bars = t;
      fx.barsX = 1040;
      sfx("clink", 1040, 560, 0.3);
    }
    const blocked = crowd.some((p) => {
      const x = p.body.x / K;
      const lane = laneOf(p.body) / K;
      return p.body.aisle && inGate(x) && lane > CELL.front - 4 && lane < lerpLine(BACK, x) + 2;
    });
    if (gate.want && blocked) gate.until = Math.max(gate.until, t + 1.5);
    if (gate.want && t > gate.until) gate.want = false;
    const was = gate.open;
    gate.open = clamp(gate.open + (gate.want ? 1 : -1) * dt * 2.2, 0, 1);
    if (was > 0 && gate.open === 0) {
      sfx("thunk", 1040, 640, 0.9);
      sfx("clink", 1040, 560, 0.7);
      fx.bars = t;
      fx.barsX = 1040;
    }
  }
  function drawGate(ctx, t) {
    const image = art().grille;
    if (!image) return;
    const shake = Math.max(0, 1 - (t - fx.bars) * 3) * Math.sin(t * 60) * (Math.abs(fx.barsX - 1040) < 110 ? 1.2 : 0);
    const a = smooth(0, 1, gate.open) * 1.32;
    const sw = image.naturalWidth || image.width;
    const sh = image.naturalHeight || image.height;
    if (a < 0.004) {
      ctx.drawImage(image, P(GATE.x + shake), P(GATE.y), P(GATE.w), P(GATE.h));
      return;
    }
    const N = 40;
    const hinge = GATE.hinge;
    const leaf = hinge - GATE.x;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Le morceau à droite des charnières ne bouge pas.
    const fixedW = GATE.x + GATE.w - hinge;
    const scale = sw / GATE.w;
    ctx.drawImage(image, leaf * scale, 0, fixedW * scale, sh, P(hinge), P(GATE.y), P(fixedW), P(GATE.h));
    for (let i = 0; i < N; i += 1) {
      const u1 = i / N;
      const u2 = (i + 1) / N;
      const x2 = hinge - leaf * u1 * cos;
      const x1 = hinge - leaf * u2 * cos;
      const shrink = 1 - u1 * sin * 0.17;
      const top = HORIZON + (GATE.y - HORIZON) * shrink;
      const height = GATE.h * shrink;
      const sx = (leaf * (1 - u2)) * scale;
      const sx2 = (leaf * (1 - u1)) * scale;
      ctx.drawImage(image, sx, 0, Math.max(1, sx2 - sx), sh, P(x1), P(top), P(x2 - x1) + 0.6, P(height));
    }
  }

  // ---------- La lanterne, les lampes, la fenêtre ----------
  // La lanterne balance un peu, toujours (courant d'air), plus fort si l'on vient de sauter dessus.
  const PIVOT = [1005, 66];
  function lanternAngle(t) {
    const since = t - fx.lantern;
    const hit = since >= 0 && since < 7 ? Math.exp(-since * 0.55) * 0.13 * Math.sin(since * 3.4) : 0;
    return Math.sin(t * 0.7) * 0.016 + Math.sin(t * 0.29 + 1) * 0.012 + hit;
  }
  function drawLantern(ctx, t) {
    const image = art().lanterne;
    if (!image) return;
    const b = BOXES.lanterne;
    ctx.save();
    ctx.translate(P(PIVOT[0]), P(PIVOT[1]));
    ctx.rotate(lanternAngle(t));
    ctx.translate(-P(PIVOT[0]), -P(PIVOT[1]));
    ctx.drawImage(image, P(b.x), P(b.y), P(b.w), P(b.h));
    ctx.restore();
  }
  // La position de la flamme : c'est d'elle que partent les ombres.
  function flame(t) {
    const a = lanternAngle(t);
    const r = 150;
    return [PIVOT[0] + Math.sin(-a) * r * -1, PIVOT[1] + Math.cos(a) * r];
  }

  // La fenêtre : le dehors, à l'heure qu'il est. Une petite toile, découpée par la forme du vitrage.
  let viewCanvas = null;
  function drawView(ctx, t, n) {
    const shape = art().fenetre;
    if (!shape) return;
    const b = BOXES.fenetre;
    if (!viewCanvas) {
      viewCanvas = document.createElement("canvas");
      viewCanvas.width = 160;
      viewCanvas.height = 404;
    }
    const c = viewCanvas.getContext("2d");
    const w = viewCanvas.width;
    const h = viewCanvas.height;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    const dusk = Math.sin(clamp(n * 1.25, 0, 1) * Math.PI);
    const shade = (day, soir, nuit) => (n < 0.4 ? `rgb(${day.map((v, i) => mix(v, soir[i], n / 0.4)).join(",")})` : `rgb(${soir.map((v, i) => mix(v, nuit[i], (n - 0.4) / 0.6)).join(",")})`);
    const sky = c.createLinearGradient(0, 0, 0, h * 0.7);
    sky.addColorStop(0, shade([92, 168, 226], [78, 74, 142], [12, 18, 54]));
    sky.addColorStop(1, shade([206, 232, 240], [244, 150, 104], [36, 34, 84]));
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    // Les étoiles.
    if (n > 0.5) {
      c.fillStyle = "#fff";
      for (let i = 0; i < 26; i += 1) {
        c.globalAlpha = (n - 0.5) * 2 * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i)));
        c.fillRect(rand(i) * w, rand(i + 40) * h * 0.55, 2, 2);
      }
      c.globalAlpha = 1;
    }
    // Les nuages.
    if (n < 0.8) {
      c.globalAlpha = (1 - n / 0.8) * 0.8 + dusk * 0.1;
      c.fillStyle = "#fff";
      for (let i = 0; i < 3; i += 1) {
        const x = ((t * (2.5 + i) + rand(i) * 400) % (w + 120)) - 60;
        const y = 40 + i * 62;
        c.beginPath();
        c.ellipse(x, y, 40, 11, 0, 0, TAU);
        c.ellipse(x + 22, y - 8, 24, 11, 0, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    // Les mesas, le sable.
    c.fillStyle = shade([186, 104, 66], [108, 62, 88], [24, 22, 56]);
    c.beginPath();
    c.moveTo(0, h * 0.72);
    c.lineTo(0, h * 0.54);
    c.lineTo(26, h * 0.53);
    c.lineTo(38, h * 0.6);
    c.lineTo(84, h * 0.61);
    c.lineTo(94, h * 0.48);
    c.lineTo(140, h * 0.47);
    c.lineTo(150, h * 0.6);
    c.lineTo(w, h * 0.62);
    c.lineTo(w, h * 0.72);
    c.closePath();
    c.fill();
    c.fillStyle = shade([226, 176, 104], [140, 92, 96], [34, 28, 62]);
    c.fillRect(0, h * 0.7, w, h * 0.3);
    c.globalCompositeOperation = "destination-in";
    c.drawImage(shape, 0, 0, w, h);
    c.globalCompositeOperation = "source-over";
    ctx.drawImage(viewCanvas, P(b.x), P(b.y), P(b.w), P(b.h));
  }
  // Les vitres de la cellule : noires la nuit.
  let nightPanes = null;
  function panes(image) {
    if (nightPanes || !image) return nightPanes;
    nightPanes = document.createElement("canvas");
    nightPanes.width = image.naturalWidth || image.width;
    nightPanes.height = image.naturalHeight || image.height;
    const c = nightPanes.getContext("2d");
    c.drawImage(image, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#2c3c7c";
    c.fillRect(0, 0, nightPanes.width, nightPanes.height);
    return nightPanes;
  }

  // ---------- Les ombres ----------
  // Chacun a son ombre au sol, tirée à l'opposé de la flamme : c'est elle qui colle les gens au plancher.
  function shadow(ctx, x, lane, s, from, lift = 0, long = true) {
    const dx = x - from[0];
    const dy = Math.max(120, lane - from[1]);
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    // Sous la lanterne, l'ombre est courte ; elle s'allonge en s'en éloignant.
    const reach = 34 * s * mix(0.5, 1.15, Math.abs(ux));
    const fade = clamp(1 - lift / 170, 0, 1);
    if (fade <= 0) return;
    ctx.save();
    ctx.translate(P(x), P(lane));
    // Le contact, sous les pieds.
    ctx.fillStyle = `rgba(30, 14, 8, ${0.34 * fade})`;
    ctx.beginPath();
    ctx.ellipse(0, -1, 25 * s, 7 * s, 0, 0, TAU);
    ctx.fill();
    if (!long) { ctx.restore(); return; }
    // L'ombre portée, écrasée par la perspective.
    ctx.rotate(Math.atan2(uy * 0.34, ux));
    ctx.fillStyle = `rgba(30, 14, 8, ${0.16 * fade})`;
    ctx.beginPath();
    ctx.ellipse(reach * 0.72, 0, reach, 11 * s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------- Qui est où ----------
  const cast = [];
  let prisoner = false;
  let fxKey = "";
  let stamps = -1;
  function locals(t, dt) {
    cast.length = 0;
    const boss = sheriffAt(t);
    const now = performance.now();
    const me = SHERIFF.person;
    // Son kafé : en main tant qu'il le boit (art.js le porte à la bouche toutes les 9 s).
    if (boss?.act?.kind === "kafe" && boss.seated) me.drink ||= { i: "cafe", at: now - 4000, until: now + 1e9, ready: 0 };
    else me.drink = null;
    // Quelqu'un dans son fauteuil : il fume.
    fx.cross = boss?.cross ? (fx.cross ?? t) : null;
    if (boss?.cross && !(me.emote && me.emote.until > now + 100)) me.emote = { e: 6, at: now, until: now + 1600 };
    // Une fois arrivé quelque part : ce qu'il y fait.
    const key = boss ? `${boss.lap}:${boss.seg}:${boss.there ? 1 : 0}` : "";
    if (boss && key !== fxKey) {
      fxKey = key;
      const kind = boss.act?.kind;
      if (boss.there && kind === "affiches") me.emote = { e: 5, at: now, until: now + 1600 };
      if (boss.there && kind === "grille") shakeBars(1012, t);
      if (boss.there && kind === "manteau") sfx("thunk", 1890, 560, 0.3);
      if (kind === "sort" && boss.since < 1) me.gesture = { g: 0, at: now, until: now + 1800 };
    }
    // Il secoue la grille une deuxième fois, pour être sûr.
    if (boss?.there && boss.act.kind === "grille" && boss.since - boss.act.go > 3.4 && fx.bars < t - 3) shakeBars(1012, t);
    // Le tampon : un coup toutes les 1,6 s.
    if (boss?.seated && !boss.asleep && boss.act?.kind === "tampon") {
      const n = Math.floor(boss.since / 1.6);
      if (n !== stamps) {
        stamps = n;
        sfx("thunk", 470, 660, 0.3);
      }
    }
    if (boss) {
      const bossLane = boss.seated ? CHAIR_LANE + 2 : boss.y;
      SHERIFF.person.body.sit = Boolean(boss.seated);
      pose(SHERIFF, boss.moving, boss.d, boss.moving ? 100 : 0, dt);
      cast.push({ n: SHERIFF, ...boss, lane: bossLane, s: boss.seated ? scaleBehind(boss.x, bossLane) : depthAt(boss.x, bossLane) });
    }
  }
  // Ce que dit le shérif : une réplique en arrivant à chaque activité, puis de loin en loin. Tirée de la ronde et de l'activité,
  // donc la même chez tout le monde, et jamais la même boucle. Il remarque aussi qui est en cellule ; la nuit, il parle en dormant.
  let lastSaid = "";
  function chatter(t) {
    const boss = sheriffAt(t);
    if (!boss) return;
    const act = boss.act || {};
    const kind = act.kind;
    const since = boss.since || 0;
    let slot = -1;
    let at = 0;
    let list = SH_SAY[kind];
    if (kind === "nuit") {
      slot = Math.floor(since / 21);
      at = slot * 21 + 4;
      if (hash(`${boss.lap}:${slot}`) % 3) return;
    } else if (kind === "entre") {
      at = 4;
      slot = hash(`${boss.lap}:entre`) % 5 < 3 ? 0 : -1;
    } else if (kind === "sort") {
      at = 0.2;
      slot = 0;
    } else if (boss.cross) {
      list = SH_SAY.debout;
      slot = 100 + Math.floor(since / 6);
      at = since;
    } else if (kind === "sieste") {
      at = act.t1 - act.t0 - 1.4;
      slot = 0;
    } else if (act.seated) {
      slot = Math.max(0, Math.floor((since - 1) / 11));
      at = 1 + slot * 11;
      if (since > act.t1 - act.t0 - 2) return;
      if (slot > 0 && prisoner) list = SH_SAY.prisonnier;
    } else if (boss.there) {
      const there = since - act.go;
      slot = there < 5 ? 0 : 1;
      at = act.go + (slot ? 5.5 : 0.6);
      if (slot && (act.stay < 8 || kind === "grille")) return;
      if (slot && kind === "grille" && prisoner) list = SH_SAY.prisonnier;
    }
    if (slot < 0 || since < at || since > at + 2 || !list) return;
    const key = `${boss.lap}:${boss.seg}:${kind}:${slot}`;
    if (key === lastSaid) return;
    lastSaid = key;
    const w = cast.find((c) => c.n === SHERIFF);
    const s = w?.s || 1;
    const y = boss.seated ? 520 : boss.y - (topOf(SHERIFF.person) + 46) * s / K;
    say("sherif-pnj", boss.x, y, list[hash(key) % list.length], t, { dur: kind === "nuit" ? 2.4 : 3 });
  }

  // ---------- Qui passe devant qui ----------
  // La scène, du fond vers l'avant : chaque chose a sa profondeur (lane, le pied) et sa boîte. Le décor découpé n'est repeint
  // que devant ce qui est derrière lui.
  const FURNITURE = [
    { lane: CHAIR_LANE, x1: 325, y1: 555, x2: 490, y2: 660, paint: (ctx) => cutout(ctx, "chaise") },
    { lane: DESK.y2, x1: 140, y1: 525, x2: 670, y2: 885, paint: (ctx) => cutout(ctx, "bureau") },
    { lane: BARS_LANE, x1: 530, y1: 275, x2: 1500, y2: 772, paint: (ctx) => cutout(ctx, "barreaux") },
  ].map((f) => ({ ...f, furniture: true }));
  let scene = [];
  const add = (lane, x1, y1, x2, y2, paint) => scene.push({ lane, x1, y1, x2, y2, paint });
  const touches = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  function addCast(now, t) {
    const filing = t - (portraitScene?.at ?? -Infinity);
    for (const w of cast) {
      const half = 70 * w.s;
      add(w.lane, w.x - half, w.y - (topOf(w.n.person) + 34) * w.s / K, w.x + half, w.y + 6, (ctx) => {
        drawPerson(ctx, w.n, w.x, w.y, w.s, now);
        const head = P(w.y) - topOf(w.n.person) * w.s;
        if (w.n === SHERIFF) {
          // Le chat est de profil : la tête est devant, le chapeau s'y pose ; l'étoile au collier. Assis, il est de face.
          hat(ctx, P(w.x) + w.d * (w.seated ? 2 : 13) * w.s, head + (w.seated ? 11 : 17) * w.s, w.s, w.d);
          star(ctx, P(w.x) + w.d * (w.seated ? 2 : 4) * w.s, P(w.y) - 16 * w.s, w.s);
          if (w.seated && !w.asleep && w.act?.kind === "lire") journal(ctx, P(w.x) + w.d * 17 * w.s, P(w.y) - 34 * w.s, w.s, Math.floor(w.since / 6) % 2);
          if (w.seated && !w.asleep && w.act?.kind === "tampon") stamp(ctx, P(w.x) + w.d * 20 * w.s, P(w.y) - 22 * w.s, w.s, w.since);
          if (filing > 2.1 && filing < 4.9) {
            const turn = smooth(2.85, 3.9, filing);
            const lower = smooth(4.05, 4.9, filing);
            caseFile(ctx, P(w.x) + w.d * (23 + lower * 11) * w.s, P(w.y) - (42 - lower * 28) * w.s, .88 * w.s, -.14 + Math.PI * turn);
          }
        }
        if (w.asleep) snores(ctx, P(w.x), head, w.s * 0.8, now);
      });
    }
  }
  function paintScene(ctx) {
    const moving = scene.slice();
    const list = [...scene, ...FURNITURE.filter((f) => moving.some((m) => m.lane < f.lane && touches(m, f)))].sort((a, b) => a.lane - b.lane);
    for (const item of list) item.paint(ctx);
  }
  // Les joueurs et le décor, du fond vers l'avant : les joueurs dans l'ordre de leur profondeur (peopleOrder) ; après chacun, ce
  // qui est entre lui et le suivant repasse devant ceux déjà dessinés, et seulement là où ils sont (afterPerson).
  let drawn = [];
  function peopleOrder(crowd) {
    const sorted = crowd.map((person) => ({ person, figure: figures([person])[0] }))
      .sort((a, b) => a.figure.lane - b.figure.lane || a.person.body.y - b.person.body.y || (a.person.isMe ? 1 : 0) - (b.person.isMe ? 1 : 0));
    drawn = sorted.map((entry) => entry.figure);
    crowd.splice(0, crowd.length, ...sorted.map((entry) => entry.person));
    const posed = portraitScene?.person;
    const index = crowd.indexOf(posed);
    const age = lastT - (portraitScene?.at ?? -Infinity);
    const duration = window.WorldGestes?.LIST[salute]?.ms ?? 0;
    const elapsed = (age - 0.18) * 1000;
    const now = performance.now();
    if (index >= 0 && elapsed >= 0 && elapsed < duration) {
      const { body, anim, gesture } = posed;
      if (body.aisle && !body.hop && inCellLane(body.x / K, laneOf(body) / K)
        && Math.abs(body.vx) < 44 && Math.abs(body.vy) < 44 && !(gesture?.until > now)) {
        drawnPose = { index, person: posed, gesture, turn: anim.turn };
        anim.turn = portraitScene.readerX < body.x ? -1 : 1;
        posed.gesture = { g: salute, at: now - elapsed, until: now + duration - elapsed };
      }
    }
    return crowd;
  }
  function afterPerson(ctx, order) {
    if (drawnPose?.index === order) {
      drawnPose.person.gesture = drawnPose.gesture;
      drawnPose.person.anim.turn = drawnPose.turn;
      drawnPose = null;
    }
    const lane = drawn[order]?.lane;
    if (lane === undefined) return;
    const next = drawn[order + 1]?.lane ?? Infinity;
    if (next <= lane) return;
    const done = drawn.slice(0, order + 1);
    const items = [...scene, ...FURNITURE].filter((item) => item.lane > lane && item.lane <= next && done.some((f) => touches(item, f)))
      .sort((a, b) => a.lane - b.lane);
    if (!items.length) return;
    ctx.save();
    ctx.beginPath();
    for (const f of done) ctx.rect(P(f.x1), P(f.y1), P(f.x2 - f.x1), P(f.y2 - f.y1));
    ctx.clip();
    for (const item of items) item.paint(ctx);
    ctx.restore();
  }
  // Les joueurs : la profondeur de leurs pieds.
  function figures(crowd) {
    return crowd.map((p) => {
      const b = p.body;
      const x = b.x / K;
      const y = b.y / K;
      let lane;
      if (b.aisle) lane = laneOf(b) / K;
      else if (b.ground === armchair || (b.sit && x > 365 && x < 455 && y > 640 && y < 690)) lane = CHAIR_LANE + 2;
      else if (HELD.includes(b.ground) || (b.sit && inCell(x) && y > 600 && y < 700)) lane = CELL.lane;
      else if (meInCell && p.isMe && inCell(x) && y > 500) lane = CELL.lane;
      else if (y < 300) lane = 790;
      else lane = inDesk(x) ? DESK.y2 : lerpLine(BACK, x);
      const s = b.aisle ? depthAt(x, lane) : mapDepth(b);
      const half = 72 * s;
      return { lane, x1: x - half, x2: x + half, y1: y - (topOf(p) + 44) * s / K, y2: y + 8 };
    });
  }
  function mapDepth(body) {
    const x = body.x / K;
    const y = body.y / K;
    if (body.ground === armchair || (body.sit && x > 365 && x < 455 && y > 640 && y < 690)) return scaleBehind(x, CHAIR_LANE + 2);
    if (HELD.includes(body.ground) || (body.sit && inCell(x) && y > 600 && y < 700)) return scaleAt(CELL.lane);
    return airScale(x, y);
  }

  // ---------- Le dessin ----------
  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const now = performance.now();
    locals(t, dt);
    people(crowd, t);
    chatter(t);
    updateGate(crowd, t, dt);
    const n = A.night();
    drawView(ctx, t, n);
    if (n > 0.02) {
      const glass = art().carreaux;
      if (glass) {
        ctx.globalAlpha = Math.min(1, n * 1.2);
        const b = BOXES.carreaux;
        ctx.drawImage(panes(glass), P(b.x), P(b.y), P(b.w), P(b.h));
        ctx.globalAlpha = 1;
      }
      // Les taches de soleil s'éteignent.
      ctx.globalAlpha = Math.min(1, n * 1.6);
      cutout(ctx, "taches1");
      cutout(ctx, "taches2");
      ctx.globalAlpha = 1;
    }
    // Les ombres, sur le plancher, sous tout le monde.
    const from = flame(t);
    for (const person of crowd) {
      const b = person.body;
      if (b.aisle && behindDesk(b.x / K, laneOf(b) / K)) continue;
      if (b.aisle) shadow(ctx, b.x / K, laneOf(b) / K, scaleAt(laneOf(b) / K), from, b.hop ? (b.hopZ || 0) / K : 0, !inCellLane(b.x / K, laneOf(b) / K));
      else if (!b.sit && !b.ground) shadow(ctx, b.x / K, inDesk(b.x / K) ? DESK.y2 : lerpLine(BACK, b.x / K), scaleAt(lerpLine(BACK, b.x / K)), from, (lerpLine(BACK, b.x / K) - b.y / K));
    }
    for (const w of cast) if (!w.seated && !behindDesk(w.x, w.lane)) shadow(ctx, w.x, w.lane, w.s, from);
    scene = [];
    addCast(now, t);
    const filed = t - (portraitScene?.at ?? -Infinity);
    if (filed >= 4.9 && filed < 8) {
      add(DESK.y2 + 0.1, 494, 643, 573, 680, (c) => caseFile(c, P(535), P(661), .85, Math.PI - .08));
    }
    if (filed >= 8) portraitScene = null;
    // La grille : devant la cellule, fermée ; ouverte, elle est rabattue au fond, derrière qui entre.
    add(gate.open > 0.5 ? 702 : BARS_LANE, 932, 355, 1144, 758, (c) => drawGate(c, t));
    add(900, 945, 88, 1068, 298, (c) => drawLantern(c, t));
    // Les barreaux tremblent quand on les secoue.
    const since = t - fx.bars;
    if (since >= 0 && since < 0.35 && Math.abs(fx.barsX - 1040) >= 110) {
      const shake = (1 - since / 0.35) * Math.sin(t * 60) * 1.4;
      add(BARS_LANE - 0.1, 530, 275, 1500, 772, (c) => { c.save(); c.translate(shake, 0); cutout(c, "barreaux"); c.restore(); });
    }
    paintScene(ctx);
  }

  // ---------- La nuit ----------
  // Une carte de lumière calculée une fois (coordonnées de l'image, demi-résolution) : un bleu profond partout, et chaque vraie
  // source y creuse sa flaque : la lanterne, la lampe du bureau, la lune par les fenêtres. Posée en « multiply » tout à la fin, sur
  // le décor comme sur les personnages : rien n'est repeint, et le jour n'y passe jamais.
  const NIGHT_AMBIENT = "rgb(50, 48, 104)";
  let nightMap = null;
  function buildNightMap() {
    const { fenetre, carreaux, taches1 } = art();
    if (!fenetre || !carreaux || !taches1) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 563;
    const c = canvas.getContext("2d");
    c.scale(0.5, 0.5);
    c.fillStyle = NIGHT_AMBIENT;
    c.fillRect(0, 0, 2000, 1125);
    c.globalCompositeOperation = "lighter";
    // Les pans de lumière : peints tout petits puis agrandis, leurs bords s'adoucissent tout seuls.
    const soft = document.createElement("canvas");
    soft.width = 250;
    soft.height = 141;
    const s = soft.getContext("2d");
    s.scale(0.125, 0.125);
    const pan = (points, fill) => {
      s.fillStyle = fill;
      s.beginPath();
      points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.fill();
    };
    // La lune, par la fenêtre du bureau et par celles de la cellule.
    pan([[90, 292], [198, 292], [348, 952], [56, 952]], "rgb(36, 54, 118)");
    pan([[745, 420], [866, 420], [900, 716], [716, 716]], "rgb(28, 40, 92)");
    pan([[1238, 425], [1330, 425], [1362, 716], [1206, 716]], "rgb(28, 40, 92)");
    // Le cône de la lanterne, jusqu'au tapis.
    const cone = s.createLinearGradient(0, 230, 0, 1040);
    cone.addColorStop(0, "rgba(255, 186, 110, .42)");
    cone.addColorStop(1, "rgba(255, 186, 110, .02)");
    pan([[980, 230], [1030, 230], [1600, 1040], [410, 1040]], cone);
    c.drawImage(soft, 0, 0, 2000, 1125);
    // La lanterne : le sol sous elle, les murs autour, son cœur.
    glow(c, 1005, 880, 560, 0.5, WARM, 0.32);
    glow(c, 1005, 500, 470, 0.36, WARM, 0.86);
    glow(c, 1005, 216, 230, 0.85, WARM);
    glow(c, 1005, 216, 100, 1, "255, 236, 200");
    // La lampe du bureau : le plateau, le mur, le fauteuil et qui y dort.
    glow(c, 252, 625, 360, 0.5, WARM, 0.72);
    glow(c, 400, 680, 300, 0.45, WARM, 0.3);
    glow(c, 252, 605, 140, 0.95, FLAME);
    // Un reste de lanterne sur les avis de recherche.
    glow(c, 1650, 420, 270, 0.16, WARM);
    // Les vitres gardent leur dehors ; les carreaux de soleil du plancher deviennent des carreaux de lune.
    const tinted = (name, image, color) => {
      const b = BOXES[name];
      const layer = document.createElement("canvas");
      layer.width = b.w;
      layer.height = b.h;
      const l = layer.getContext("2d");
      l.drawImage(image, 0, 0, b.w, b.h);
      l.globalCompositeOperation = "source-in";
      l.fillStyle = color;
      l.fillRect(0, 0, b.w, b.h);
      c.drawImage(layer, b.x, b.y);
    };
    tinted("fenetre", fenetre, "rgb(205, 207, 151)");
    tinted("carreaux", carreaux, "rgb(205, 207, 151)");
    tinted("taches1", taches1, "rgb(120, 150, 235)");
    // Les bords de la pièce et le plancher de devant tombent dans le noir.
    c.globalCompositeOperation = "multiply";
    const round = c.createRadialGradient(1000, 560, 560, 1000, 560, 1230);
    round.addColorStop(0, "rgb(255, 255, 255)");
    round.addColorStop(1, "rgb(150, 146, 186)");
    c.fillStyle = round;
    c.fillRect(0, 0, 2000, 1125);
    const ground = c.createLinearGradient(0, 960, 0, 1125);
    ground.addColorStop(0, "rgb(255, 255, 255)");
    ground.addColorStop(1, "rgb(116, 110, 150)");
    c.fillStyle = ground;
    c.fillRect(0, 960, 2000, 165);
    return canvas;
  }
  // L'éclairage de nuit (la carte de lumière) n'arrive qu'au cœur de la nuit, quand les gens vont dormir.
  const deep = () => window.WorldSky?.deepNight?.() ?? 0;
  function paintNight(ctx, n) {
    if (n <= 0.01) return;
    nightMap ||= buildNightMap();
    if (!nightMap) return;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = n;
    ctx.drawImage(nightMap, 0, 0, W, Maps.H);
    ctx.restore();
  }

  // Les lampes vivent par-dessus la carte de lumière. Le jour, le soleil entre par la fenêtre.
  function lights(c, t) {
    const n = A.night();
    c.save();
    c.globalCompositeOperation = "lighter";
    const base = 0.14 + 0.08 * n;
    const [fx1, fy1] = flame(t);
    const flick = 0.85 + 0.15 * Math.sin(t * 2.6) * Math.sin(t * 7.1);
    glow(c, fx1, fy1, 300, (base + 0.1) * flick, WARM, 0.82);
    glow(c, fx1, fy1, 60, 0.5 * flick, FLAME);
    const lamp = Math.max(0, 1 - (t - fx.lamp) * 0.8);
    glow(c, 252, 610, 110 + lamp * 40, (base + 0.04 + lamp * 0.3) * (0.9 + 0.1 * Math.sin(t * 5.3)), FLAME);
    if (n < 0.6) {
      const day = 1 - n / 0.6;
      const ray = c.createLinearGradient(0, 292, 0, 952);
      ray.addColorStop(0, `rgba(255, 238, 190, ${0.1 * day})`);
      ray.addColorStop(1, "rgba(255, 238, 190, 0)");
      c.fillStyle = ray;
      c.beginPath();
      c.moveTo(90, 292);
      c.lineTo(198, 292);
      c.lineTo(348, 952);
      c.lineTo(56, 952);
      c.closePath();
      c.fill();
      for (let i = 0; i < 12; i += 1) {
        const p = (t * (0.012 + rand(i) * 0.012) + rand(i + 7)) % 1;
        const mx = 90 + rand(i + 3) * 170 + p * 70 + Math.sin(t * 0.4 + i) * 10;
        glow(c, mx, 320 + p * 580, 7, 0.45 * day * Math.sin(p * Math.PI), "255, 240, 200");
      }
    }
    c.restore();
  }

  function animateFront(ctx, t, crowd) {
    paintNight(ctx, deep());
    // La nuit, le sapin et les guirlandes restent allumés.
    window.WorldNoel?.lightInside?.(ctx, t, performance.now(), Maps.sherif, deep());
    onImage(ctx, (c) => lights(c, t));
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => me.body.ground === bench && !me.body.sit);
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (b && !b.hop && b.aisle && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30 && !b.sit) {
      const x = b.x / K;
      const lane = laneOf(b) / K;
      const y = b.y - (topOf(me) + 26) * depthAt(x, lane) + Math.sin(t * 6) * 4;
      const inner = inCellLane(x, lane);
      if (x >= 370 && x <= 450 && behindDesk(x, lane) && !sheriffAt(t)?.seated) A.chip(ctx, b.x, y, 1);
      else if (spotAt(b)) A.chip(ctx, b.x, y, -1);
      else if (inner && lane >= CELL.front - 3) A.chip(ctx, b.x, y, 1);
      else if (x < 120 && lane >= EXIT_LANE) {
        // La rue est par là : la flèche pointe à gauche.
        ctx.save();
        ctx.translate(b.x, y);
        ctx.rotate(Math.PI / 2);
        A.chip(ctx, 0, 0, 1);
        ctx.restore();
      }
    }
  }

  function paintBack(ctx) {
    const image = art().salle;
    if (!image) {
      ctx.fillStyle = "#8a5a34";
      ctx.fillRect(0, P(772), W, Maps.H - P(772));
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
  }

  Maps.define({
    id: "sherif",
    scenePortrait,
    name: "Le Bureau du shérif",
    indoor: true,
    art: {
      salle: "/assets/monde/sherif/salle.webp?v=3",
      bureau: "/assets/monde/sherif/bureau.webp?v=2",
      chaise: "/assets/monde/sherif/chaise.webp?v=1",
      barreaux: "/assets/monde/sherif/barreaux.webp?v=1",
      grille: "/assets/monde/sherif/grille.webp?v=1",
      lanterne: "/assets/monde/sherif/lanterne.webp?v=1",
      fenetre: "/assets/monde/sherif/fenetre.webp?v=1",
      carreaux: "/assets/monde/sherif/carreaux.webp?v=1",
      taches1: "/assets/monde/sherif/taches1.webp?v=1",
      taches2: "/assets/monde/sherif/taches2.webp?v=1",
    },
    spawn: FROM_LEFT,
    // Où armaville pose qui entre : à gauche de la pièce.
    fromCentre: FROM_LEFT,
    surfaces,
    climbs: [ZONE],
    depth: (y, body) => (y === null ? mapDepth(body) : depthAt(body.x / K, y / K)),
    keys: steerKeys,
    peopleOrder,
    afterPerson,
    exits: [
      // Le bord gauche de la pièce : la grande rue du centre d'Armadillo.
      { side: "left", to: CENTRE, get spawn() { return Maps[CENTRE]?.returns?.sherif; }, when: (body) => body.aisle && !body.hop && laneOf(body) >= P(EXIT_LANE) },
    ],
    paintSky() {},
    paintBack,
    animate,
    animateFront,
  });

})();
