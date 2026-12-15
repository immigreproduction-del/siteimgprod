/* Le saloon d'Armadillo : un intérieur, sur deux niveaux, en 2,5D. On y entre depuis le centre d'Armadillo :
   - par la porte du bas : on arrive à droite de la salle (continuer vers la droite ramène dehors) ;
   - par le haut : on arrive sur la galerie, par la porte du milieu (marcher dedans ramène dehors).
   Le décor est une illustration (assets/monde/saloon/salle.webp) ; devant.webp garde chaises, tonneaux, rampe, balustrade,
   comptoir, et tables.webp les tables : ils repassent devant qui est derrière eux, du fond vers l'avant, avec les personnages
   du lieu (voir scene). lustre.webp et roue.webp bougent à part.
   Toute la carte est un sol en profondeur (physics.js, zone walk auto) : ← / → de côté, ↑ / ↓ en profondeur. On passe
   derrière les tables ; contre le fond ou juste devant une table, sauter fait un vrai saut (chaises, tables, comptoir,
   étagères, piano, horloge, galerie, rambarde, lustre, poutres). L'escalier (STAIR, stairKeys) relie le sol à la galerie : ↑ au pied, ou ← jusqu'au bord de l'image ; ↓ sur le palier. On y marche tout seul, sur les vraies marches.
   Ce qui sert :
   - ↑ devant le comptoir (jusqu'à un pas de la première table ; ↑ n'y saute pas, Espace si) : la carte du saloon (map.bar, menu « saloon » : moonshine, whisky, rhum, bourbon, bière tiède,
     salsepareille, kafé, haricots, ragoût, payés en Kafpoints ; l'alcool fort désaltère peu, les plats nourrissent) ; le barman va chercher la bouteille, le verre glisse ;
   - ↑ contre le fond : le piano (un autre air ; à la quatrième demande de suite, le pianiste s'en va, et ↑ fait s'asseoir sur son tabouret pour jouer), l'horloge, l'avis de recherche, les fusils, la table de poker (une main
     perdue d'avance), la roue (elle tourne), le canapé, les portes des chambres, les fenêtres, le tableau, les crânes ;
   - ↑ devant le canapé pour s'y asseoir ; ↓ pour s'asseoir sur les chaises libres ; ↓ derrière un tonneau ou une caisse : on y tape.
   La vie du lieu, la même chez tout le monde (réglée sur l'heure commune) : le barman essuie ses verres, deux serveurs
   font leur tournée (en bas seulement : l'étage donne sur le balcon), le pianiste joue, on triche au poker, deux costauds font un bras de fer,
   un ivrogne ronfle sur sa table, le Dr Sky James vient boire son remède,
   et toutes les cinq minutes une bagarre finit par un client jeté dehors. La nuit, le monde dort : barman et pianiste
   s'assoupissent, les fenêtres sont noires, les lampes font tout.
   Le son : sound.js, ambiance « saloon » (salle, verres, jetons) et son piano mécanique.
   Firefox : pas de shadowBlur ; les lueurs sont un calque fait une fois. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const KEY = window.WorldPhysics.KEY;
  const { W } = Maps;
  const { TAU, clamp } = A;

  // Le centre d'Armadillo : la carte voisine ; c'est elle qui dit où l'on ressort (armaville.returns, bas et haut).
  const CENTRE = "armaville";

  // Les positions sont relevées sur l'illustration (2000 × 1126) puis ramenées à la carte (1280 × 720).
  const K = W / 2000;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const art = () => Maps.saloon?.img || {};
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
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`saloon-${seed}`, t));

  // ---------- Géométrie ----------
  // Le pied de l'escalier est hors de l'image, à gauche : on sort de l'écran, et on revient sur les marches.
  const FOOT_X = -58;
  const GAL = { x1: 150, x2: 1850, back: 446, front: 454, scale: 0.98 };
  const DOOR = { x1: 955, x2: 1045, back: 440 };
  const FRONT = 1072;
  // La sortie vers la rue : le bord droit de la salle, devant le pilier.
  const EXIT_LANE = 845;
  // Le pied du fond de la salle : escalier, piano, canapé, horloge, comptoir, poker, roue.
  const BACK = [[FOOT_X - 12, 870], [125, 870], [145, 806], [160, 815], [315, 815], [370, 778], [525, 775], [535, 772], [620, 772], [628, 788], [650, 800], [1392, 800], [1420, 786], [1500, 775], [1525, 800], [1880, 800], [1900, 790], [1950, 840], [2000, 840]];
  // Les meubles posés dans la salle : on bute contre eux, on passe derrière (y1) ou devant (y2).
  const COLS = [
    { x1: 398, x2: 692, y1: 930, y2: 990 },
    { x1: 792, x2: 1208, y1: 930, y2: 990 },
    { x1: 1322, x2: 1618, y1: 930, y2: 990 },
  ];
  const STUFF = [
    { x1: 1752, x2: 2000, y1: 1000, y2: 1200, id: "tonneau", at: [1915, 960], lines: ["Bonk. Plein.", "Ça sent le whisky de l'an dernier.", "Quelqu'un a gravé un K dessus."] },
    { x1: 0, x2: 282, y1: 1000, y2: 1200, id: "caisse", at: [120, 960], lines: ["Une corde. Un lasso, plutôt.", "Bonk. Vide.", "DYNAMITE. Non, DIVERS. Ça déteint."] },
  ];
  const FEET = [...COLS, ...STUFF];
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };
  const inDoor = (x) => x >= DOOR.x1 && x <= DOOR.x2;
  const onGallery = (x, lane) => lane <= GAL.front + 1 && x >= GAL.x1 - 1 && x <= GAL.x2 + 1;
  function backAt(x, lane) {
    if (onGallery(x, lane)) return inDoor(x) ? DOOR.back : GAL.back;
    for (const f of FEET) {
      if (x >= f.x1 && x <= f.x2 && lane > f.y1 && lane <= f.y2 + 2) return f.y2;
    }
    return lerpLine(BACK, x);
  }
  const colAt = (x, margin = 0) => COLS.find((c) => x >= c.x1 - margin && x <= c.x2 + margin) || null;
  // La taille suit celle des meubles : la table du fond fait les trois quarts de celles de devant, la porte de la galerie un peu
  // plus d'un personnage.
  const FAR = 1.06;
  const NEAR = 1.42;
  function scaleAt(y) {
    if (y >= 800) return FAR + (NEAR - FAR) * clamp((y - 800) / (FRONT - 800), 0, 1);
    return mix(GAL.scale, FAR, smooth(470, 800, y));
  }
  const SEATED = FAR + (NEAR - FAR) * ((985 - 800) / (FRONT - 800));
  // La profondeur où l'on est : celle de l'allée, celle du meuble sous les pieds (surface.lane, ou la hauteur du sol lui-même),
  // et en l'air celle d'où l'on a sauté : sauter ne rapproche personne de l'écran.
  const seenLane = new WeakMap();
  function depthLane(body) {
    let lane;
    if (body.aisle) lane = (body.hop ? body.lane : body.y) / K;
    else if (body.ground) lane = body.ground.lane ?? body.ground.y1 / K;
    if (!Number.isFinite(lane)) lane = seenLane.get(body) ?? lerpLine(BACK, body.x / K);
    seenLane.set(body, lane);
    return lane;
  }
  // Très haut en l'air, on est à hauteur de la galerie.
  function bodyScale(body) {
    const size = scaleAt(depthLane(body));
    return body.aisle || body.ground ? size : mix(GAL.scale, size, smooth(380, 470, body.y / K));
  }
  // Un changement de profondeur (poser le pied sur un meuble) se fait en douceur, sans à-coup.
  const shown = new WeakMap();
  function easedScale(body) {
    const size = bodyScale(body);
    const clock = performance.now();
    const last = shown.get(body);
    const value = last ? last.size + (size - last.size) * (1 - Math.exp(-(clock - last.at) / 70)) : size;
    shown.set(body, { size: value, at: clock });
    return value;
  }
  // Le sol solide du fond, coupé sous les tables : on doit pouvoir retomber sur elles, plus bas à l'écran.
  function pieces() {
    const out = [];
    for (let i = 1; i < BACK.length; i += 1) {
      const [a, b] = [BACK[i - 1], BACK[i]];
      const cuts = [a[0], ...COLS.flatMap((c) => [c.x1, c.x2]).filter((x) => x > a[0] && x < b[0]), b[0]].sort((u, v) => u - v);
      for (let j = 1; j < cuts.length; j += 1) {
        const [u, v] = [cuts[j - 1], cuts[j]];
        if (colAt((u + v) / 2)) continue;
        out.push({ x1: P(u), x2: P(v), y1: P(lerpLine(BACK, u)), y2: P(lerpLine(BACK, v)), solid: true });
      }
    }
    return out;
  }
  // Devant une table, le sol d'où l'on saute : une surface qu'on ne rejoint qu'en y étant posé (hold).
  const footSurfaces = COLS.map((c) => span(c.x1, c.x2, c.y2, { hold: true }));
  const floors = [...pieces(), ...footSurfaces];
  const ZONE = {
    x1: P(FOOT_X - 10), x2: W - 14, y1: P(DOOR.back), y2: P(FRONT), walk: true, auto: true, stay: true, floors,
    back: (x, y) => P(backAt(x / K, y === undefined ? 9999 : y / K)),
    // Retomber : devant la table sous laquelle on est, ou contre ce qu'on a en dessous.
    catchY: (x, y) => {
      const col = colAt(x / K);
      if (col && y / K > 470) return P(col.y2);
      return P(backAt(x / K, y / K));
    },
    // Derrière une table, sauter reste un petit bond : on ne passe pas à travers.
    leap: (x, y) => {
      const col = colAt(x / K);
      return !col || y === undefined || y / K < 470 || y / K > col.y1;
    },
    // ↑ contre le fond saute, sauf là où il sert à autre chose : un objet du fond, la porte de la galerie, le pied de
    // l'escalier (on y monte), le comptoir (on y commande). Espace, lui, saute partout.
    upLeap: (x, y) => !spotFor(x / K, y / K) && !(onGallery(x / K, y / K) && inDoor(x / K)) && !atFoot(x / K, y / K) && !counterAt(x / K, y / K),
    scale: (y) => scaleAt(y / K),
  };
  // L'escalier : le milieu des vraies marches, derrière la rampe. Tout en bas, hors de l'image, on passe du sol à la première
  // marche visible. Une fois lancé on y marche tout seul (stairKeys) : ↑ pour monter, ↓ pour descendre, c'est tout ce que voit la physique.
  const STAIR_Y = [GAL.front + 1, 872];
  const STAIR_TOP = 232;
  const stairX = (y) => Math.max(FOOT_X, 160 - (y - 452) * 0.58);
  const STAIR = {
    x1: P(FOOT_X - 10), x2: P(STAIR_TOP), y1: P(GAL.back), y2: P(STAIR_Y[1]), walk: true, follow: true, floor: {},
    edges: (y) => {
      const v = y / K;
      if (v <= GAL.front + 1) return [P(GAL.x1), P(STAIR_TOP + 12)];
      const c = stairX(v);
      return [P(c - 8), P(c + 8)];
    },
    scale: (y) => scaleAt(y / K),
  };
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  // Le pied de l'escalier : ↑ y fait monter, il ne saute pas.
  const atFoot = (x, lane) => lane >= 869 && lane <= 885 && x <= 125;
  // Devant le comptoir, de tout contre lui jusqu'à un pas de la première table : là où le bouton du comptoir s'affiche.
  const COUNTER_REACH = 880;
  const counterAt = (x, lane) => x >= 660 && x <= 1390 && lane > 470 && lane <= COUNTER_REACH;
  const BAR = {
    x1: P(660), x2: P(1390), top: P(680), tap: P(745), slide: [P(680), P(1380)], menu: "saloon",
    reach: (body) => body.aisle && !body.hop && laneOf(body) <= P(COUNTER_REACH) && laneOf(body) > P(470),
    // ↑ devant le comptoir ouvre la carte, partout où il est à portée (et ↑ n'y saute pas : ZONE.upLeap).
    up: (body) => atCounter(body),
  };
  const atCounter = (body) => body.aisle && !body.hop && !body.sit && counterAt(body.x / K, laneOf(body) / K);
  let ride = 0; // -1 : on monte, 1 : on descend, 2 : on revient du pied de l'escalier
  let rideSeen = 0;
  let rideFrom = 0;
  let stoolUp = false;
  // Arrivé en haut (ou revenu en bas) en tenant ←, il faut relâcher ← avant qu'il relance l'escalier dans l'autre sens.
  let leftLock = false;
  function stairKeys(body, keys) {
    if (body.sit && body.ground === stool) {
      if (keys & KEY.up && !stoolUp) nextTune(lastT);
      stoolUp = Boolean(keys & KEY.up);
      return keys & ~KEY.up;
    }
    stoolUp = false;
    if (!(keys & KEY.left)) leftLock = false;
    const x = body.x / K;
    const lane = laneOf(body) / K;
    const clock = performance.now();
    if (clock - rideSeen > 3000) ride = 0;
    rideSeen = clock;
    const onSteps = lane > GAL.front + 1 && lane < 869 && Math.abs(x - stairX(lane)) <= 10;
    // Garde-fous : hors des marches, ou trop long (une montée dure moins de 4 s), on rend la main au joueur.
    const lost = lane > GAL.front + 1 && lane < 869 && !onSteps;
    if (ride && (lost || lane > 875 && ride !== 2 && ride !== -1 || clock - rideFrom > 7000)) ride = 0;
    const was = ride;
    const onFoot = !body.hop && lane >= 869 && lane <= 885 && x <= 125;
    const onLanding = !body.hop && lane <= GAL.front + 1 && x < STAIR_TOP;
    if (!ride) {
      if (onFoot && (keys & KEY.up || (keys & KEY.left && x <= 20 && !leftLock))) ride = -1;
      else if (onLanding && (keys & KEY.down || (keys & KEY.left && x <= GAL.x1 + 2 && !leftLock))) ride = 1;
      else if (onSteps && body.climb) ride = keys & KEY.down ? 1 : -1;
    } else if (ride < 0 && keys & KEY.down && onSteps) ride = 1;
    else if (ride === 1 && keys & KEY.up && onSteps) ride = -1;
    if (ride && !was) rideFrom = clock;
    if (ride < 0) {
      if (lane <= GAL.front + 1) { ride = 0; leftLock = Boolean(keys & KEY.left); return keys; }
      if (lane >= 869 && x > FOOT_X + 6) return lane > 871 ? KEY.left | KEY.up : KEY.left;
      if (lane >= 869 && x < FOOT_X - 6) return KEY.right;
      return KEY.up;
    }
    if (ride > 0) {
      // Revenu au sol, hors de l'image : on rentre dans la salle.
      if (lane >= 869 && !body.climb) ride = 2;
      if (ride === 2) {
        if (x >= 30) { ride = 0; leftLock = Boolean(keys & KEY.left); return keys; }
        return KEY.right;
      }
      if (lane <= GAL.front + 1) {
        const c = stairX(lane);
        if (Math.abs(x - c) > 1.5) return x > c ? KEY.left : KEY.right;
      }
      return KEY.down;
    }
    // Personne ne reste hors de l'image, et le bord n'est ouvert qu'au pied de l'escalier.
    if (x < 10) return KEY.right;
    if (x <= 16 && !onFoot) return keys & ~KEY.left;
    return keys;
  }
  const FROM_RIGHT = { x: P(1885), y: P(872), d: -1 };

  // Où l'on retombe d'un vrai saut.
  const LANE = { chairs: 975, seated: 978, table: 985, onTable: 986 };
  const seatsFree = [span(412, 498, 905, { seat: true, place: [500, 852] }), span(805, 905, 905, { seat: true, place: [925, 832] }), span(1095, 1195, 905, { seat: true, place: [1076, 832] }), span(1825, 1885, 738, { seat: true, place: [1790, 716] }), span(345, 470, 714, { seat: true })];
  const [, seatM1, seatM2, seatPoker, sofa] = seatsFree;
  const seatDrunk = span(585, 670, 905, { seat: true, place: [590, 852] });
  [seatDrunk.x1, seatDrunk.x2] = [-9999, -9998];
  const NIGHT_SEATS = [span(1335, 1420, 905, { seat: true, place: [1428, 852] }), span(1520, 1605, 905, { seat: true, place: [1514, 852] })];
  const NIGHT_SEATS_X = NIGHT_SEATS.map((seat) => [seat.x1, seat.x2]);
  const counterTop = span(648, 1392, 680);
  const shelves = [span(700, 870, 622), span(1170, 1330, 622)];
  const piano = span(165, 295, 618);
  const clockTop = span(532, 620, 530);
  const pokerTop = span(1600, 1810, 702);
  const tables = [span(452, 632, 858), span(868, 1132, 838), span(1380, 1560, 858)];
  const rail = span(248, 1866, 372);
  const lustreTop = span(905, 1095, 190);
  const beams = [span(150, 560, 215), span(1430, 1860, 215)];
  const lintels = [span(250, 372, 265), span(930, 1072, 265), span(1635, 1752, 265)];
  const stool = span(238, 298, 748, { seat: true });
  const STOOL_X = [stool.x1, stool.x2];
  [stool.x1, stool.x2] = [-9999, -9998];
  const SEATS = [...seatsFree, seatDrunk, ...NIGHT_SEATS, stool];
  // Ce qui est au fond de la salle, à la profondeur du fond ; les chaises et les tables, à la leur.
  const atLane = (lane, ...list) => list.forEach((surface) => { surface.lane = lane; });
  const gallery = span(GAL.x1, GAL.x2, GAL.back + 1);
  const sideTable = span(458, 520, 718);
  // À Noël, le sapin est dessiné à la place du canapé et de sa petite table : ni l'un ni l'autre ne servent.
  const SOFA_X = [[sofa.x1, sofa.x2], [sideTable.x1, sideTable.x2]];
  function seasonSeats(noel) {
    [[sofa.x1, sofa.x2], [sideTable.x1, sideTable.x2]] = noel ? [[-9999, -9998], [-9999, -9998]] : SOFA_X;
  }
  atLane(LANE.seated, seatsFree[0], seatM1, seatM2, seatDrunk, ...NIGHT_SEATS);
  atLane(LANE.table, ...tables);
  atLane(778, sofa, sideTable, clockTop);
  atLane(812, piano, stool);
  atLane(790, seatPoker, pokerTop);
  atLane(738, counterTop);
  atLane(700, ...shelves);
  atLane(GAL.front, gallery, rail, lustreTop, ...beams, ...lintels);
  const surfaces = [
    ...floors,
    gallery,
    ...SEATS, ...tables, counterTop, ...shelves, piano, sideTable, clockTop, pokerTop, rail, lustreTop, ...beams, ...lintels,
  ];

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
  const DUST = "226, 178, 112";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  // Un morceau du devant, repeint à sa place (un meuble repasse devant un personnage).
  function front(ctx, x1, y1, x2, y2, image = art().devant) {
    if (!image || x2 <= x1 || y2 <= y1) return;
    const s = (image.naturalWidth || image.width) / 2000;
    ctx.drawImage(image, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, P(x1), P(y1), P(x2 - x1), P(y2 - y1));
  }
  const tableFront = (ctx, x1, y1, x2, y2) => front(ctx, x1, y1, x2, y2, art().tables);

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
  const BARMAN = npc("barman", "Le barman", { c: 5, e: 0, h: 0, p: persoOf(2) });
  const WAITER = npc("serveur", "Le serveur", { c: 2, e: 1, h: 0, p: persoOf(5) });
  const WAITRESS = npc("serveuse", "La serveuse", { c: 6, e: 2, h: 0, p: persoOf(6) });
  const PIANIST = npc("pianiste", "Le pianiste", { c: 4, e: 0, h: 0, p: persoOf(7) }, true);
  const DRUNK = npc("ivrogne", "L'ivrogne", { c: 3, e: 1, h: 0, p: persoOf(4) }, true);
  const POKER = [npc("poker1", "Un joueur", { c: 1, e: 0, h: 0, p: persoOf(3) }, true), npc("poker2", "Un joueur", { c: 7, e: 2, h: 0, p: persoOf(8) }, true), npc("poker3", "Un joueur", { c: 8, e: 1, h: 0, p: persoOf(9) }, true)];
  const WRESTLERS = [npc("costaud1", "Un costaud", { c: 9, e: 0, h: 0, p: persoOf(10) }, true), npc("costaud2", "Un costaud", { c: 2, e: 2, h: 0, p: persoOf(11) }, true)];
  const SKY = npc("docteur", "Sky James", { c: 7, e: 2, h: 11, p: persoOf(1) });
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
  function hat(ctx, n, x, y, s, d, color = "#8a5a32") {
    const head = P(y) - topOf(n.person) * s;
    ctx.save();
    ctx.translate(P(x) + d * 1.5 * s, head + 8 * s);
    ctx.scale(s * d, s);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2a1a12";
    ctx.lineWidth = 2;
    ctx.fillStyle = color;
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
    ctx.fillStyle = "#4a2e1c";
    ctx.fillRect(-12.5, -4.5, 25, 3.5);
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

  // Une tournée : des arrêts [x, y, attente], parcourus à vitesse fixe, sur l'horloge commune.
  function route(points, speed) {
    const legs = points.map(([x, y, wait = 0], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return { x, y, wait, nx, ny, go: Math.hypot(nx - x, (ny - y) * 1.3) / speed };
    });
    const period = legs.reduce((sum, leg) => sum + leg.wait + leg.go, 0);
    const serves = legs.filter((leg, i) => i > 0 && leg.wait > 0).length;
    return {
      period,
      serves,
      at(local) {
        let acc = 0;
        let served = 0;
        for (let i = 0; i < legs.length; i += 1) {
          const leg = legs[i];
          if (local < acc + leg.wait) {
            const since = local - acc;
            return { x: leg.x, y: leg.y, moving: false, d: leg.nx >= leg.x ? 1 : -1, stop: i, since, served: served + (i > 0 && since > leg.wait / 2 ? 1 : 0), loaded: i ? 1 : since / leg.wait };
          }
          acc += leg.wait;
          if (i > 0 && leg.wait > 0) served += 1;
          if (local < acc + leg.go) {
            const k = (local - acc) / leg.go;
            return { x: mix(leg.x, leg.nx, k), y: mix(leg.y, leg.ny, k), moving: true, d: leg.nx >= leg.x ? 1 : -1, stop: -1, served, loaded: 1 };
          }
          acc += leg.go;
        }
        return { x: legs[0].x, y: legs[0].y, moving: false, d: 1, stop: 0, since: 0, served: 0, loaded: 0 };
      },
    };
  }
  const WAITER_ROUTE = route([[1420, 830, 4], [1500, 860, 0], [1540, 850, 5], [1640, 900, 0], [1640, 1005, 0], [1460, 1012, 4], [1000, 1022, 5], [540, 1020, 5], [360, 1010, 0], [340, 900, 4], [700, 870, 0]], 120);
  // Elle reste en bas : l'étage donne sur le balcon, la rue ; un service ne sort pas par là. Elle change de rang entre les
  // tables par les passages (x < 398, 1208–1322), jamais à travers.
  const WAITRESS_ROUTE = route([[1395, 815, 5], [1250, 870, 0], [740, 880, 4], [420, 880, 4], [330, 900, 0], [330, 1015, 0], [880, 1025, 5], [1265, 1020, 0], [1265, 900, 0], [1700, 830, 5], [1500, 820, 0]], 105);
  const WAITER_LINES = window.WorldMaps.noel(["Chaud devant.", "Et deux bières tièdes.", "La 3 veut l'addition. Elle n'a pas de 3.", "On ne court pas avec un plateau.", "Pourboire ? Non ? D'accord."], ["Chaud devant. Joyeux Noël.", "Et deux vins chauds tièdes.", "La 3 veut la bûche. Elle n'a pas de 3.", "On ne court pas avec un plateau. Ni avec une dinde.", "Pourboire ? C'est Noël. Non ? D'accord."]);
  const WAITRESS_LINES = window.WorldMaps.noel(["Tu as les mains sales, cowboy.", "La chambre 2 ne paie pas.", "Le ragoût ? Je te le déconseille.", "Si ça tire, je me baisse.", "Encore un qui cherche le docteur."], ["Tu as les mains sales, cowboy. Même à Noël.", "La chambre 2 ne paie pas. Elle attend le Père Noël.", "La dinde ? Je te la déconseille.", "Si ça tire, je me baisse. Si ça chante, aussi.", "Encore un qui cherche le docteur. Indigestion de bûche."]);

  // Le Dr Sky James : toutes les 3 minutes, il vient boire son remède, à la table du milieu.
  const SKY_PERIOD = 180;
  const SKY_LINES = window.WorldMaps.noel(["C'est médicinal.", "Trois gouttes. Ou la bouteille.", "Le patient attendra.", "Ne dites rien à mon patient.", "Je prescris. Je consomme."], ["C'est médicinal. C'est Noël.", "Trois gouttes de vin chaud. Ou la bouteille.", "Le patient attendra le Nouvel An.", "Ne dites rien à mon patient. Ni au Père Noël.", "Je prescris de la bûche. Je consomme la bûche."]);
  function skyAt(t) {
    const local = ((t + 40) % SKY_PERIOD + SKY_PERIOD) % SKY_PERIOD;
    if (local > 72 || asleep("docteur-dort", t - local)) return null;
    // Il entre par la droite, passe devant la table et s'installe.
    const way = (k) => (k < 0.45 ? { x: mix(1985, 1660, k / 0.45), y: mix(930, 1010, k / 0.45) } : { x: mix(1660, 1260, (k - 0.45) / 0.55), y: mix(1010, 1005, (k - 0.45) / 0.55) });
    if (local < 7) return { ...way(local / 7), moving: true, d: -1, local };
    if (local < 64) return { x: 1260, y: 1005, moving: false, d: -1, seated: true, local };
    if (local < 65) return { x: 1260, y: 1005, moving: false, d: 1, local };
    return { ...way(1 - (local - 65) / 7), moving: true, d: 1, local };
  }

  // Une chaise où un joueur est assis, ou debout, ne se donne pas à un PNJ. C'est sa place qui compte : chez qui vient
  // d'arriver, la surface de la chaise n'est peut-être pas encore posée sous lui.
  const chairTaken = (seat, [x1, x2]) => lastCrowd.some((p) => (p.body.sit || p.body.ground === seat) && p.body.x >= x1 && p.body.x <= x2 && Math.abs(p.body.y - seat.y1) < 8);
  // Sa chaise à lui, ou l'autre de la table si un joueur y est. Celle qu'il occupe n'est plus un siège le temps qu'il y reste.
  const SKY_CHAIRS = [{ seat: seatM2, span: [seatM2.x1, seatM2.x2], x: 1148, d: -1 }, { seat: seatM1, span: [seatM1.x1, seatM1.x2], x: 852, d: 1 }];
  let skyChair = null;
  let skyWarned = -1;
  function placeSky(t) {
    const doc = skyAt(t);
    if (!doc?.seated) skyChair = null;
    else if (!skyChair || chairTaken(skyChair.seat, skyChair.span)) {
      skyChair = SKY_CHAIRS.find((chair) => !chairTaken(chair.seat, chair.span)) || null;
      const lap = Math.floor(t / SKY_PERIOD);
      if (skyChair !== SKY_CHAIRS[0] && skyWarned !== lap) {
        skyWarned = lap;
        if (skyChair) say("docteur", skyChair.x, 760, "Ma chaise. Bon. L'autre.", t, { dur: 2.4 });
        else say("docteur", doc.x, 840, "Je boirai debout.", t, { dur: 2.4 });
      }
    }
    for (const chair of SKY_CHAIRS) [chair.seat.x1, chair.seat.x2] = chair === skyChair ? [-9999, -9998] : chair.span;
  }

  // La bagarre : toutes les 5 minutes, neuf secondes de nuage, un coup de feu au plafond, un client jeté dehors.
  const BRAWL_PERIOD = 300;
  const BRAWL = 10;
  function brawlAt(t) {
    const local = ((t + 90) % BRAWL_PERIOD + BRAWL_PERIOD) % BRAWL_PERIOD;
    return local < BRAWL && !asleep("bagarre", t - local) ? local : null;
  }

  // ---------- Ce qu'on peut faire contre le fond (↑) ----------
  const SPOTS = [
    { id: "elan", level: "gal", x1: GAL.x1, x2: 170, lines: ["L'élan a les yeux en verre. Il te suit quand même.", "Quelqu'un lui a mis un chapeau. Il l'a perdu.", "Trophée. On ne sait pas de qui."] },
    { id: "chambre1", level: "gal", x1: 256, x2: 368, room: true, lines: ["OCCUPÉ.", "Essaie la chambre d'à côté. Elle est pire.", "Va-t'en, je dors.", "Qui est là ? Le shérif ? …Non ? Alors non."] },
    { id: "tableau", level: "gal", x1: 402, x2: 492, lines: ["Monument Valley. Ou l'Erg, à l'envers.", "Le peintre n'est jamais sorti.", "Il penche. Ou c'est toi."] },
    { id: "fenetre1", level: "gal", x1: 652, x2: 756, lines: ["La rue. Personne. C'est ce qu'il y a de mieux.", "Tu vois la gare, d'ici. Presque.", "Une mouche. Grosse."] },
    { id: "fenetre2", level: "gal", x1: 1238, x2: 1342, lines: ["Un cheval attend. Depuis longtemps.", "Le dispensaire, là-bas. Toujours fermé.", "La poussière, et encore de la poussière."] },
    { id: "crane", level: "gal", x1: 1490, x2: 1600, lines: ["Il a l'air d'avoir bu ici aussi.", "Moo.", "Le dernier à ne pas avoir payé."] },
    { id: "chambre2", level: "gal", x1: 1644, x2: 1752, room: true, lines: ["Ça ronfle.", "Chambre deux. Payée en KP. Enfin, promis.", "Une voix : « Pas maintenant, je compte. »"] },
    { id: "chambre3", level: "gal", x1: 1790, x2: GAL.x2 + 2, room: true, lines: ["Fermé à clé. De l'intérieur.", "Quelqu'un chante. Mal.", "Ça sent la poudre. Et le pied."] },
    { id: "piano", level: "floor", x1: 165, x2: 328 },
    { id: "canape", level: "floor", x1: 328, x2: 456, noel: false },
    { id: "sapin", level: "floor", x1: 300, x2: 526, noel: true, lines: ["Il a poussé ici. Personne ne l'a vu entrer.", "Les boules sont en verre. Le barman compte.", "L'étoile touche presque la galerie."] },
    { id: "lampe", level: "floor", x1: 456, x2: 526, noel: false, lines: ["Elle chauffe.", "Ne pas renverser. C'est du bois, ici.", "Une lampe. Rien à signaler."] },
    { id: "horloge", level: "floor", x1: 530, x2: 622 },
    { id: "avis", level: "floor", x1: 1425, x2: 1510, lines: ["WANTED. 50 000 KP. Toujours pas attrapé.", "Mort ou vif. Le barman préfère vif, pour l'ardoise.", "Le dessin ne lui rend pas justice."] },
    { id: "fusils", level: "floor", x1: 1510, x2: 1640, lines: ["Pas chargés. D'après le barman.", "Un des deux a déjà servi. L'autre aussi.", "Pas touche."] },
    { id: "poker", level: "floor", x1: 1640, x2: 1880 },
    { id: "roue", level: "floor", x1: 1880, x2: 1960 },
  ];
  function spotFor(x, lane) {
    if (lane > backAt(x, lane) + 1.5) return null;
    const level = lane < 470 ? "gal" : "floor";
    const noel = isNoel();
    return SPOTS.find((s) => s.level === level && x >= s.x1 && x < s.x2 && (s.noel === undefined || s.noel === noel)) || null;
  }
  const spotAt = (body) => (body.aisle && !body.hop ? spotFor(body.x / K, laneOf(body) / K) : null);

  const fx = { lustre: -99, wheel: -99, pendulum: -99, shot: -99, poker: -99, wheelAngle: 0, wheelSpeed: 0.05, upper: 0, barman: -99, wake: -99, orderX: 0 };
  const seenServe = new WeakMap();
  const puffs = [];
  function puff(kind, x, y, t, { n = 1, spread = 10, up = 20, r = 8, life = 1.2, vx = 0 } = {}) {
    for (let i = 0; i < n; i += 1) {
      if (puffs.length > 90) puffs.shift();
      puffs.push({ kind, x: x + (Math.random() - 0.5) * spread, y: y - Math.random() * 6, vx: vx + (Math.random() - 0.5) * 18, vy: -up * (0.6 + Math.random() * 0.6), r: r * (0.7 + Math.random() * 0.6), at: t, life: life * (0.7 + Math.random() * 0.6) });
    }
  }
  function drawPuffs(c, t, dt) {
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = (t - p.at) / p.life;
      if (age >= 1 || age < 0) { puffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "chute") p.vy += 300 * dt;
      glow(c, p.x, p.y, p.r * (1 + age), 0.5 * (1 - age), DUST);
    }
  }

  function useSpot(person, spot, t) {
    const x = person.body.x / K;
    const y = laneOf(person.body) / K;
    const head = y - topOf(person) * scaleAt(y) / K - 30;
    const key = `${spot.id}-${person.id}`;
    switch (spot.id) {
      // Le canapé : ↑ devant, on s'y assoit (une fois ↑ relâché, sinon on se relèverait aussitôt).
      case "canape":
        if (person.isMe) sofaAsked = true;
        return;
      case "piano": {
        if (song.left) {
          if (!person.isMe) return;
          if (stoolTaken()) say("tabouret", 262, 610, "C'est pris.", t, { dur: 2 });
          else if (stoolOpen()) stoolAsked = true;
          return;
        }
        const woken = pianistAsleep(t);
        if (person.isMe && askTune(t)) return;
        sfx("thunk", 240, 700, 0.3);
        if (person.isMe && asks === 3) say("pianiste", 262, 610, "Encore une, et je m'en vais.", t, { dur: 2.4 });
        else {
          const audience = window.WorldMaps.desktop && lastCrowd.filter((p) => Math.abs(p.body.x / K - 262) < 190 && Math.abs(p.body.y / K - 700) < 170).length > 1;
          say("pianiste", 262, 610, audience ? "Un public ! Jouez doucement, le piano est déjà vieux." : woken ? "Mmh… Quoi ? Oui. Un air." : pick(window.WorldMaps.noel(["Un autre ? Comme tu veux.", "Je ne prends pas les demandes. Sauf toi.", "Celle-là, je la connais presque.", "Ne tire pas sur le pianiste."], ["Un chant de Noël ? Comme tu veux.", "Je ne prends pas les demandes. Sauf à Noël.", "Douce nuit ? Je la connais presque.", "Ne tire pas sur le pianiste. C'est Noël."]), person, t), t, { dur: 2.4 });
        }
        return;
      }
      case "horloge": {
        fx.pendulum = t;
        const hour = window.WorldSky?.parisHour?.(Date.now() / 1000) ?? new Date().getHours();
        sfx("tintement", 577, 580, 0.5);
        say(key, x, head, `${Math.floor(hour) % 24} h ${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}. Elle avance. Ou c'est toi qui retardes.`, t, { dur: 2.4 });
        return;
      }
      case "poker":
        if (pokerAsleep(t)) { say(key, x, head, pick(["Personne. Les cartes sont restées.", "La partie reprend demain. Sans toi."], person, t), t, { dur: 2.2 }); return; }
        fx.poker = t;
        sfx("jetons", 1700, 720, 0.7);
        const tableCrowd = window.WorldMaps.desktop && lastCrowd.filter((p) => Math.abs(p.body.x / K - 1700) < 230 && Math.abs(p.body.y / K - 720) < 170).length > 1;
        say("poker", 1700, 560, tableCrowd ? "La table est pleine. Les poches, bientôt vides." : pick(window.WorldMaps.noel(["Tu paies pour voir ? Non. Tu paies.", "Assieds-toi. La chaise de droite est libre. Et chaude.", "Full aux Kafkalino. Tu as perdu, de toute façon.", "Ton argent ne vaut rien, ici. Tes bottes, si."], ["Tu paies pour voir ? Non. Tu paies. Joyeux Noël.", "Assieds-toi. La chaise de droite est libre. Et décorée.", "Full aux Pères Noël. Tu as perdu, de toute façon.", "Ton argent ne vaut rien, ici. Tes cadeaux, si."]), person, t), t, { dur: 2.6 });
        return;
      case "roue":
        fx.wheel = t;
        fx.wheelSpeed = 6;
        sfx("grincement", 1918, 598, 0.7);
        say(key, x, head, pick(["Elle tourne encore.", "Il manque le chariot.", "Faites vos jeux. Non, rien."], person, t), t, { dur: 2 });
        return;
      default:
        sfx(spot.room ? "toctoc" : "pop", x, y, spot.room ? 0.8 : 0.4);
    }
    if (spot.lines) say(key, x, head, pick(spot.lines, person, t), t + (spot.room ? 0.5 : 0), { dur: 2.4 });
  }

  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    const y = ground?.y1 / K || 900;
    sfx("thunk", x, y, 0.3);
    const head = y - 130;
    if (ground === seatPoker && pokerAsleep(t)) say(`chaise-${person.id}`, x, head, pick(["Plus personne. Les cartes sont restées.", "La chaise est encore chaude.", "Personne pour te plumer. Profite."], person, t), t, { dur: 2.2 });
    else if (ground === seatPoker) {
      fx.poker = t;
      say("poker", 1700, 560, pick(["On te sert.", "Mise. Perds. Reviens.", "Ne regarde pas mes manches."], person, t), t, { dur: 2.4 });
    } else if (ground === sofa) say(`canape-${person.id}`, x, head, pick(["Ça sent la poussière et le parfum.", "Le meilleur siège d'Armadillo.", "Il y a un ressort. Là."], person, t), t, { dur: 2.2 });
    else if (ground === seatM1 || ground === seatM2) say(`chaise-${person.id}`, x, head, pick(["Elle boite.", "Ça tient.", "Une chaise, et rien à boire ?"], person, t), t, { dur: 2 });
  }
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    if (ground === lustreTop) {
      fx.lustre = t;
      sfx("tintement", x, 200, 0.6);
      if (person.isMe) say(`lustre-${person.id}`, x, 90, pick(["Il tient. Pour l'instant.", "Tout le monde te regarde.", "Tu vas le payer, celui-là."], person, t), t, { dur: 2.2 });
    } else if (ground === counterTop) {
      sfx("thunk", x, 680, 0.4);
      say("barman", barmanX, 560, pick(window.WorldMaps.noel(["Descends de mon comptoir.", "Tes bottes. Mon bois. Non.", "On boit dessus, on ne danse pas dessus."], ["Descends de mon comptoir. T'es pas l'étoile du sapin.", "Tes bottes. Ma guirlande. Non.", "On boit dessus, on ne réveillonne pas dessus."]), person, t), t, { dur: 2.4 });
    } else if (tables.includes(ground)) {
      sfx("clink", x, 850, 0.6);
    } else if (ground === piano) {
      sfx("thunk", x, 618, 0.5);
      say("pianiste", 262, 610, "Pas sur l'instrument.", t, { dur: 2 });
    } else if (ground === clockTop) {
      fx.pendulum = t;
      sfx("tintement", x, 530, 0.3);
    }
  }

  // Ce que chacun fait : atterrir, s'asseoir, ↑ contre le fond, taper sur un tonneau, passer les portes.
  const watch = A.watcher();
  const upHeld = new Map();
  const downHeld = new Map();
  const bumpAt = new Map();
  function people(crowd, t) {
    watch(crowd, {
      sit: (person, ground) => sitOn(person, ground, t),
      land: (person, ground) => landedOn(person, ground, t),
    });
    for (const person of crowd) {
      const body = person.body;
      const up = Boolean(body.k & KEY.up);
      const down = Boolean(body.k & KEY.down);
      const x = body.x / K;
      const lane = laneOf(body) / K;
      if (up && !upHeld.get(person.id) && !body.hop) {
        const spot = spotAt(body);
        if (spot) useSpot(person, spot, t);
        if (atCounter(body)) {
          if (barmanAsleep(t) && t - fx.wake > WAKE_FOR && t - fx.barman > 8) say("barman", barmanX, 560, pick(window.WorldMaps.noel(["Mmh… Quoi ? On est fermé. Non. Bon.", "Mmh… Ouais, ouais. J'arrive.", "Qui c'est ? Ah. Un client. À cette heure.", "Je dormais pas. Je surveillais."], ["Mmh… Quoi ? On est fermé. C'est Noël. Non. Bon.", "Mmh… Ouais, ouais. J'arrive. Joyeux Noël.", "Qui c'est ? Le Père Noël ? Ah. Un client.", "Je dormais pas. Je surveillais la cheminée."]), person, t), t, { dur: 2.4 });
          fx.wake = t;
        }
      }
      upHeld.set(person.id, up);
      if (person.isMe && stoolAsked && !up) {
        stoolAsked = false;
        if (stoolOpen() && !stoolTaken()) sitAtPiano(person, t);
      }
      if (person.isMe && sofaAsked && !up) {
        sofaAsked = false;
        if (spotAt(body)?.id === "canape") sitOnSofa(person);
      }
      if (down && !downHeld.get(person.id) && body.aisle && !body.hop) {
        const stuff = STUFF.find((s) => x >= s.x1 && x <= s.x2 && Math.abs(lane - s.y1) < 3);
        if (stuff) {
          sfx("thunk", stuff.at[0], stuff.at[1], 0.6);
          say(`${stuff.id}-${person.id}`, x, lane - 150, pick(stuff.lines, person, t), t, { dur: 2.2 });
        }
      }
      downHeld.set(person.id, down);
      if (body.aisle && !body.hop && x < STAIR_TOP && lane > GAL.front + 1 && lane < 869) {
        if (up) body.d = 1;
        else if (down) body.d = -1;
      }
      // Le serveur qu'on bouscule.
      if (body.aisle && t - (bumpAt.get("serveurs") ?? -9) > 6) {
        for (const w of cast) {
          if (w.n !== WAITER && w.n !== WAITRESS) continue;
          if (Math.abs(w.x - x) < 44 && Math.abs(w.y - lane) < 24) {
            bumpAt.set("serveurs", t);
            sfx("clink", w.x, w.y, 0.5);
            say(w.n.id, w.x, w.y - 150, pick(["Attention, le plateau !", "Eh, ça déborde.", "Pousse-toi, cowboy."], person, t), t, { dur: 2 });
          }
        }
      }
      // Quelqu'un vient de commander : le barman y va.
      const serve = person.drink?.serve;
      if (serve && seenServe.get(person) !== serve) {
        seenServe.set(person, serve);
        fx.barman = t;
        fx.orderX = x;
        if (barmanAsleep(t)) say("barman", barmanX, 560, "Mmh… Ouais, ouais. J'arrive.", t, { dur: 2.2 });
        else say("barman", barmanX, 560, pick(["Ça vient.", "Sec, comme d'habitude.", "Tu paies d'avance. C'est fait ? Bien.", "Un verre propre. Presque."], person, t), t, { dur: 2 });
      }
    }
  }

  // ---------- Le barman ----------
  const BAR_LANE = 722;
  const BAR_ROUTE = route([[800, BAR_LANE, 9], [1040, BAR_LANE, 12], [1270, BAR_LANE, 8], [1040, BAR_LANE, 7]], 60);
  const BAR_LINES = window.WorldMaps.noel(["Un verre ? Ou tu regardes ?", "Pas d'ardoise. Plus depuis l'incident.", "Cette bouteille-là, je la garde pour l'enterrement.", "Essuyer. Toujours essuyer.", "L'eau, c'est pour les chevaux.", "Tu cherches quelqu'un ? Tout le monde cherche quelqu'un."], ["Un vin chaud ? Ou tu regardes le sapin ?", "Pas d'ardoise. Même à Noël.", "Cette bouteille-là, je la garde pour le réveillon.", "Essuyer. Toujours essuyer. Même les boules du sapin.", "L'eau, c'est pour les rennes.", "Tu cherches quelqu'un ? Le Père Noël ? Tout le monde le cherche."]);
  let barmanX = 1040;
  let barmanDir = 1;
  const WAKE_FOR = 40;
  const barmanAsleep = (t) => asleep("barman-dort", Math.floor(t / 60) * 60);
  function drawBarman(ctx, t, dt, now) {
    const sleeping = barmanAsleep(t) && t - fx.barman > 8 && t - fx.wake > WAKE_FOR;
    const local = ((t % BAR_ROUTE.period) + BAR_ROUTE.period) % BAR_ROUTE.period;
    const r = BAR_ROUTE.at(local);
    const rushing = t - fx.barman < 5;
    const target = rushing ? 745 : sleeping ? 1040 : r.x;
    const speed = rushing ? 340 : 200;
    const dx = target - barmanX;
    const moving = Math.abs(dx) > 2;
    if (moving) barmanX += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
    if (moving) barmanDir = Math.sign(dx);
    else if (rushing) barmanDir = -1;
    else if (!sleeping) barmanDir = r.d;
    pose(BARMAN, moving, barmanDir, moving ? 80 : 0, dt);
    const s = 1.02;
    drawPerson(ctx, BARMAN, barmanX, BAR_LANE + (sleeping ? 18 : 0), s, now);
    const head = P(BAR_LANE + (sleeping ? 18 : 0)) - topOf(BARMAN.person) * s;
    if (sleeping) snores(ctx, P(barmanX), head, s, now);
    // Son verre et son torchon, ou la bouteille qu'il verse.
    const hand = barmanX + barmanDir * 30;
    onImage(ctx, (c) => {
      if (rushing && !moving) {
        c.save();
        c.translate(hand, 648);
        c.rotate(-barmanDir * 1.1);
        c.fillStyle = "#3e6b34";
        c.strokeStyle = "#1a1208";
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(-7, -32, 14, 36, 4);
        c.fill();
        c.stroke();
        c.fillRect(-3, -44, 6, 13);
        c.strokeRect(-3, -44, 6, 13);
        c.restore();
      } else if (!sleeping && !moving) {
        const wipe = Math.sin(t * 6) * 4;
        c.fillStyle = "rgba(220, 235, 255, .55)";
        c.strokeStyle = "#1a1208";
        c.lineWidth = 2.4;
        c.beginPath();
        c.roundRect(hand - 8, 648, 16, 22, 3);
        c.fill();
        c.stroke();
        c.fillStyle = "#f2e6cc";
        c.beginPath();
        c.ellipse(hand + wipe, 660, 12, 8, 0.3, 0, TAU);
        c.fill();
        c.stroke();
      }
    });
    const slot = Math.floor(t / 26);
    if (!sleeping && !moving && (hash(`bar${slot}`) % 3 === 0) && t % 26 < 0.1 && r.stop >= 0) say("barman", barmanX, 560, BAR_LINES[hash(`l${slot}`) % BAR_LINES.length], t, { dur: 3 });
    // Le comptoir repasse devant lui.
    front(ctx, 648, 612, 1396, 800);
  }

  // ---------- Le pianiste, le poker, le bras de fer, l'ivrogne ----------
  // Réveillé par une demande, il joue un moment. Tout vient de l'heure de la demande : le lieu la partage, et la redonne à qui entre.
  const PIANO_AWAKE = 180;
  let song = { n: 0, at: 0 };
  const pianistAsleep = (t) => asleep("pianiste", Math.floor(t / 60) * 60) && !(t >= song.at && t - song.at < PIANO_AWAKE);
  // L'air d'après : tout de suite ici, puis à l'heure du lieu quand il revient.
  function nextTune(t) {
    const playing = window.WorldSound?.pianoTune?.(t) ?? -1;
    const n = ((playing < 0 ? song.n : playing) + 1) % 3;
    playTune(n, t, song.left);
  }
  function playTune(n, t, left) {
    song = { n, at: t, left };
    Maps.share?.("piano", left ? { n, left } : { n }, true);
  }
  // L'option cachée : quatre demandes de suite, et il s'en va. Le tabouret est libre le temps qu'il revienne.
  const PIANO_AWAY = 240;
  const PIANO_WALK = 11;
  let asks = 0;
  let askAt = -99;
  let stoolAsked = false;
  let sofaAsked = false;
  // Sur le canapé, à l'endroit où l'on était, sans dépasser ses accoudoirs.
  function sitOnSofa(person) {
    const body = person.body;
    const x = P(clamp(body.x / K, 368, 452));
    const y = sofa.y1;
    Object.assign(body, { sit: true, aisle: false, climb: false, hop: false, ground: sofa, x, y, prevX: x, prevY: y, vx: 0, vy: 0 });
  }
  let waited = false;
  let backFrom = 0;
  function askTune(t) {
    asks = t - askAt < 60 ? asks + 1 : 1;
    askAt = t;
    if (asks < 4) {
      nextTune(t);
      return false;
    }
    asks = 0;
    pianistLeaves(t);
    playTune(song.n, t, t);
    return true;
  }
  function pianistLeaves(t) {
    backFrom = 0;
    waited = false;
    sfx("thunk", 240, 700, 0.3);
    say("pianiste", 262, 610, ["Bon. Je vais prendre l'air.", "Joue, toi, si tu es si malin.", "Le tabouret est à toi. Ne casse rien."][Math.floor(t) % 3], t, { dur: 2.8 });
  }
  const stoolTaken = () => lastCrowd.some((p) => p.body.sit && Math.abs(p.body.x - P(268)) < 4 && Math.abs(p.body.y - P(748)) < 4);
  const stoolOpen = () => Boolean(song.left) && !backFrom;
  function sitAtPiano(person, t) {
    const body = person.body;
    const x = P(268);
    const y = P(748);
    Object.assign(body, { sit: true, aisle: false, climb: false, hop: false, ground: stool, x, y, prevX: x, prevY: y, vx: 0, vy: 0, d: -1 });
    sfx("thunk", 268, 748, 0.3);
    playTune(song.n, t, song.left);
    window.KafRecits?.cue("saloon", "piano", person, song.n);
  }
  function setSong(s, at, quiet) {
    if (!Number.isInteger(s?.n) || s.n < 0 || s.n >= 3 || !Number.isFinite(at)) return;
    const left = Number.isFinite(s.left) ? s.left : 0;
    const changed = s.n !== song.n;
    if (left && left !== song.left && !quiet) pianistLeaves(left);
    song = { n: s.n, at, left };
    if (window.WorldMaps.desktop && changed && !quiet) {
      // Au premier accord, le comptoir répond au pianiste : toast bref, même événement chez tous.
      say("toast-piano", 1165, 544, ["À toi, maestro !", "Ça, c'est un air !", "Un peu fort… mais joli."][s.n], at, { dur: 2.4, color: "#ffd23e" });
      sfx("clink", 1165, 700, 0.22);
    }
  }
  function onShare(o, s, at) {
    if (o === "piano") setSong(s, at);
  }
  // En arrivant, ou après une coupure : le lieu redonne le dernier air demandé, et si le pianiste est parti.
  function shared(props) {
    song = { n: 0, at: 0, left: 0 };
    backFrom = 0;
    waited = false;
    if (props.piano?.s) setSong(props.piano.s, props.piano.at / 1000, true);
  }
  // Où il en est : il traverse la salle jusqu'à la porte, et revient une fois le temps passé et le tabouret libre.
  const pianistWay = (k) => ({ x: mix(268, 1985, k), y: mix(830, 930, k) });
  function pianistWalk(t) {
    if (!song.left) return null;
    const away = t - song.left;
    if (away < PIANO_WALK) return { ...pianistWay(Math.max(0, away) / PIANO_WALK), d: 1 };
    if (away < PIANO_AWAY) return null;
    if (stoolTaken()) {
      waited = true;
      backFrom = 0;
      return null;
    }
    if (!backFrom) backFrom = waited ? t : song.left + PIANO_AWAY;
    const k = (t - backFrom) / PIANO_WALK;
    if (k >= 1) {
      song = { ...song, left: 0 };
      backFrom = 0;
      waited = false;
      return null;
    }
    return { ...pianistWay(1 - k), d: -1 };
  }
  function drawPianist(ctx, t, dt, now) {
    [stool.x1, stool.x2] = stoolOpen() || stoolTaken() ? STOOL_X : [-9999, -9998];
    const taken = stoolTaken();
    const here = !song.left && !taken;
    const sleeping = here && pianistAsleep(t);
    const playing = here ? !sleeping : taken;
    if (playing) window.WorldSound?.setPiano?.(song.n, song.at);
    else window.WorldSound?.setPiano?.(-1);
    if (!here && !taken) return;
    const s = 1.02;
    const x = 268;
    const y = 748;
    const bob = sleeping ? 0 : Math.sin(t * 7.5) * 2;
    if (here) {
      pose(PIANIST, false, -1, 0, dt);
      PIANIST.person.body.sit = true;
      drawPerson(ctx, PIANIST, x, y + bob, s, now);
      hat(ctx, PIANIST, x, y + bob, s * 0.9, -1, "#3a2a4a");
    }
    onImage(ctx, (c) => {
      c.fillStyle = "#f2c9a0";
      c.strokeStyle = "#1a1208";
      c.lineWidth = 2.4;
      for (const side of [0, 1]) {
        const hx = x - 52 - side * 18 + (sleeping ? 0 : Math.sin(t * 8 + side * 2) * 7);
        const hy = 704 + (sleeping ? 2 : Math.abs(Math.sin(t * 11 + side * 3)) * -5);
        c.beginPath();
        c.ellipse(hx, hy, 8, 6, 0, 0, TAU);
        c.fill();
        c.stroke();
      }
      if (!sleeping) {
        // Les notes qui montent.
        c.font = `700 22px ${window.WorldArt?.FONT || "sans-serif"}`;
        c.textAlign = "center";
        c.lineJoin = "round";
        for (let i = 0; i < 3; i += 1) {
          const p = ((t * 0.32 + i / 3) % 1);
          c.globalAlpha = Math.min(1, p * 5) * (1 - p);
          c.lineWidth = 3;
          c.strokeStyle = "#2a1a12";
          c.fillStyle = "#ffe7a8";
          const tx = 210 + i * 26 + Math.sin(p * 7 + i) * 12;
          const ty = 620 - p * 90;
          c.strokeText(i % 2 ? "♪" : "♫", tx, ty);
          c.fillText(i % 2 ? "♪" : "♫", tx, ty);
        }
        c.globalAlpha = 1;
      }
    });
    if (sleeping) snores(ctx, P(x), P(y) - topOf(PIANIST.person) * s, s, now);
  }

  // Le poker : une vraie main de poker fermé en 34 secondes. On bat, on donne cinq cartes, on mise, chacun change
  // ses cartes, on remise, on abat, le pot file chez le gagnant, on ramasse. Tout se lit à l'heure du lieu : chacun
  // voit la même main au même moment. Un joueur assis sur la chaise libre au début d'une main est servi aussi.
  const POKER_SEATS = [
    { x: 1560, y: 742, d: 1, hand: [1601, 690], chips: [1634, 724], show: [1650, 724] },
    { x: 1642, y: 706, d: 1, hand: [1660, 668], chips: [1668, 706], show: [1668, 701] },
    { x: 1776, y: 706, d: -1, hand: [1758, 668], chips: [1756, 708], show: [1754, 701] },
  ];
  const POKER_YOU = { x: 1855, y: 738, d: -1, you: true, hand: [1822, 692], chips: [1798, 724], show: [1770, 724] };
  const DECK = [1712, 712];
  const POT = [1708, 720];
  const DISCARD = [1684, 716];
  const POKER_PERIOD = 34;
  const PK = { shuffle: 1.6, deal: 1.6, dealEnd: 4.6, bet1: 5, draw: 12, bet2: 16.4, show: 23.6, win: 26.6, gather: 30, end: 33.4 };
  const BET_LINES = window.WorldMaps.noel(["Je relance.", "Je suis.", "Parole.", "Je suis. Je suis toujours.", "Tu bluffes.", "Tapis. Enfin, mes bottes."], ["Je relance. C'est Noël.", "Je suis.", "Parole. Et joyeux Noël.", "Je suis. Je suis toujours.", "Tu bluffes. Comme le Père Noël.", "Tapis. Enfin, mes cadeaux."]);
  const DRAW_LINES = ["Servi.", "Une carte.", "Deux cartes.", "Trois cartes."];
  const RANKS = ["A", "R", "D", "V", "10", "9", "8", "7"];
  const SUITS = [["♠", "#1a1208"], ["♥", "#c8302a"], ["♦", "#c8302a"], ["♣", "#1a1208"]];
  let pokerEvents = new Set();
  let youLap = -1;
  let youSince = null;
  let youFan = null;
  const CARD = { w: 13, h: 18 };

  function cardBack(c) {
    c.fillStyle = "#8c2f2a";
    c.strokeStyle = "#1a1208";
    c.lineWidth = 1.6;
    c.beginPath();
    c.roundRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, 2);
    c.fill();
    c.stroke();
    c.strokeStyle = "#e9c98a";
    c.lineWidth = 0.9;
    c.beginPath();
    c.roundRect(-CARD.w / 2 + 2, -CARD.h / 2 + 2, CARD.w - 4, CARD.h - 4, 1);
    c.stroke();
  }
  function cardFace(c, rank, suit) {
    c.fillStyle = "#f6eedc";
    c.strokeStyle = "#1a1208";
    c.lineWidth = 1.6;
    c.beginPath();
    c.roundRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, 2);
    c.fill();
    c.stroke();
    const [sym, col] = SUITS[suit];
    c.fillStyle = col;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `bold ${rank.length > 1 ? 5.5 : 7}px ${window.WorldArt?.FONT || "sans-serif"}`;
    c.fillText(rank, 0, -3);
    c.font = `7px ${window.WorldArt?.FONT || "sans-serif"}`;
    c.fillText(sym, 0, 3.6);
  }
  // Une carte : à plat sur le tapis (écrasée en hauteur), ou debout dans les airs.
  function card(c, x, y, angle, face, flat = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(1, flat);
    if (face) cardFace(c, face.rank, face.suit);
    else cardBack(c);
    c.restore();
  }
  function chip(c, x, y, i) {
    c.fillStyle = ["#d84a3a", "#f2e6cc", "#3a78c8", "#2f8a4a"][i % 4];
    c.strokeStyle = "#1a1208";
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(x, y, 7.5, 3.2, 0, 0, TAU);
    c.fill();
    c.stroke();
  }
  function stack(c, x, y, n, seed) {
    for (let i = 0; i < n; i += 1) chip(c, x + ((hash(`${seed}.${i}`) % 3) - 1) * 0.8, y - i * 3.1, hash(`${seed}c${i}`));
  }
  // L'éventail que l'on tient, dos vers la salle.
  function fan(c, x, y, n, tilt) {
    if (n <= 0) return;
    for (let i = 0; i < n; i += 1) {
      const a = (i - (n - 1) / 2) * 0.26 + tilt;
      c.save();
      c.translate(x, y + 6);
      c.rotate(a);
      c.translate(0, -10);
      cardBack(c);
      c.restore();
    }
  }
  const flyArc = (a, b, k, h = 14) => [mix(a[0], b[0], k), mix(a[1], b[1], k) - Math.sin(Math.PI * k) * h];

  // Ce que la main contient à l'instant local : les cartes en main, en vol, sur le tapis, les jetons.
  function pokerHand(lap, local, seats) {
    const np = seats.length;
    const winner = hash(`gagne${lap}`) % np;
    const cheat = hash(`triche${lap}`) % 4 === 0;
    const flights = [];
    const held = seats.map(() => 0);
    // La donne : cinq cartes chacun, une par une, dans l'ordre de la table.
    const per = (PK.dealEnd - PK.deal) / (5 * np);
    for (let j = 0; j < 5 * np; j += 1) {
      const i = j % np;
      const k = (local - PK.deal - j * per) / 0.35;
      if (k >= 1) held[i] += 1;
      else if (k > 0) flights.push({ from: DECK, to: seats[i].hand, k });
    }
    // L'échange : chacun à son tour jette de zéro à trois cartes, et en reçoit autant.
    const drawn = seats.map((s, i) => hash(`ech${lap}.${i}`) % 4);
    let discard = 0;
    seats.forEach((s, i) => {
      const at = PK.draw + i * 1.1;
      for (let j = 0; j < drawn[i]; j += 1) {
        const out = (local - at - j * 0.12) / 0.3;
        if (out >= 1) { held[i] -= 1; discard += 1; } else if (out > 0) { held[i] -= 1; flights.push({ from: s.hand, to: DISCARD, k: out }); }
        const back = (local - at - 0.55 - j * 0.15) / 0.3;
        if (back >= 1) held[i] += 1;
        else if (back > 0) flights.push({ from: DECK, to: s.hand, k: back });
      }
    });
    // Les mises : un joueur à la fois, dans l'ordre, deux tours.
    const bets = [];
    const turns = [[PK.bet1, 1.7, 4], [PK.bet2, 1.4, 5]];
    for (const [start, step, count] of turns) {
      for (let j = 0; j < count; j += 1) {
        const i = (j + Math.floor(start)) % np;
        const r = hash(`mise${lap}.${start}.${j}`);
        bets.push({ i, at: start + j * step, chips: r % 3 === 0 ? 0 : 1 + (r % 3), r });
      }
    }
    const given = seats.map(() => 0);
    let pot = 0;
    for (const b of bets) {
      for (let j = 0; j < b.chips; j += 1) {
        const k = (local - b.at - j * 0.12) / 0.45;
        if (k >= 1) { given[b.i] += 1; pot += 1; } else if (k > 0) { given[b.i] += 1; flights.push({ from: seats[b.i].chips, to: POT, k, chip: j + b.r }); }
      }
    }
    // L'abattage : les mains se posent face visible ; le tricheur a cinq as.
    const shown = seats.map((s, i) => smooth(PK.show + i * 0.5, PK.show + i * 0.5 + 0.4, local));
    shown.forEach((k, i) => { if (k > 0) held[i] = 0; });
    // Le pot part chez le gagnant.
    const won = smooth(PK.win, PK.win + 0.9, local);
    // On ramasse.
    const gather = smooth(PK.gather, PK.gather + 1.6, local);
    return { winner, cheat, flights, held, discard, bets, given, pot, shown, won, gather, drawn };
  }
  function handOf(lap, i, cheat) {
    return Array.from({ length: 5 }, (_, j) => (cheat ? { rank: "A", suit: j % 4 } : { rank: RANKS[hash(`r${lap}.${i}.${j}`) % RANKS.length], suit: hash(`s${lap}.${i}.${j}`) % 4 }));
  }

  const pokerAsleep = (t) => asleep("poker", Math.floor(t / POKER_PERIOD) * POKER_PERIOD);
  function drawPoker(ctx, t, dt, now) {
    const lap = Math.floor(t / POKER_PERIOD);
    const local = t - lap * POKER_PERIOD;
    youFan = null;
    // La nuit, ils sont rentrés : il reste les cartes en tas et quelques jetons.
    if (pokerAsleep(t)) {
      onImage(ctx, (c) => {
        for (let i = 0; i < 6; i += 1) card(c, DECK[0] + i * 0.4, DECK[1] - i * 0.9, 0.1, null, 0.62);
        [[1662, 712, 0.5], [1748, 708, -0.4], [1690, 704, 1.1]].forEach(([x, y, a], i) => card(c, x, y, a, i === 1 ? { rank: "D", suit: 1 } : null, 0.62));
        stack(c, 1650, 722, 3, "nuit1");
        stack(c, 1768, 716, 2, "nuit2");
      });
      return;
    }
    // Un joueur assis sur la chaise libre au début de la main est servi ; s'il se lève, il se couche.
    const seatTaken = chairTaken(seatPoker, [seatPoker.x1, seatPoker.x2]);
    if (!seatTaken) youSince = null;
    else if (youSince === null) youSince = t;
    const youIn = seatTaken && youSince <= lap * POKER_PERIOD + PK.deal;
    if (lap !== youLap) {
      youLap = lap;
      pokerEvents = new Set();
    }
    const seats = youIn ? [...POKER_SEATS, POKER_YOU] : POKER_SEATS;
    const h = pokerHand(lap, local, seats);
    const winnerSeat = seats[h.winner];
    const accuser = h.cheat ? (h.winner + 1 + (hash(`qui${lap}`) % 2)) % 3 : -1;
    const standing = h.cheat && local > PK.win + 0.6 && local < PK.end - 1;
    // Qui joue en ce moment : il se penche un peu.
    const acting = h.bets.find((b) => local >= b.at - 0.15 && local < b.at + 0.6);
    POKER.forEach((n, i) => {
      const seat = POKER_SEATS[i];
      pose(n, false, seat.d, 0, dt);
      const up = standing && i === accuser;
      n.person.body.sit = !up;
      let lift = up ? 16 : 0;
      if (acting?.i === i) lift += Math.sin(clamp((local - acting.at + 0.15) / 0.75, 0, 1) * Math.PI) * 4;
      if (h.won > 0 && h.won < 1 && h.winner === i) lift += Math.abs(Math.sin(local * 9)) * 5;
      drawPerson(ctx, n, seat.x, seat.y - lift, FAR, now);
      hat(ctx, n, seat.x, seat.y - lift, FAR * 0.92, seat.d, i === 1 ? "#3e3a34" : i === 2 ? "#a06a38" : "#8a5a32");
    });
    // La table repasse devant eux ; les cartes et les jetons sont dessus.
    tableFront(ctx, 1590, 660, 1822, 802);
    onImage(ctx, (c) => {
      // Les tas de chacun : ce qu'il avait, moins ce qu'il a misé ; le pot, puis chez le gagnant.
      seats.forEach((s, i) => {
        const base = 5 + (hash(`banque${lap}.${i}`) % 5);
        stack(c, s.chips[0], s.chips[1], Math.max(1, base - h.given[i]), `pile${lap}.${i}`);
      });
      for (let j = 0; j < h.pot; j += 1) {
        const k = h.won;
        const delay = clamp(k * 1.6 - (j / Math.max(1, h.pot)) * 0.6, 0, 1);
        const [x, y] = flyArc([POT[0] + ((j * 5) % 9) - 4, POT[1] - Math.floor(j / 3) * 2.6], [winnerSeat.chips[0] + 7, winnerSeat.chips[1] - j * 2.2], delay, 10);
        chip(c, x, y, hash(`pot${lap}.${j}`));
      }
      // Le paquet : battu en deux moitiés au début, plus mince à mesure qu'on donne, regonflé quand on ramasse.
      const riffle = local < PK.shuffle ? Math.sin((local / PK.shuffle) * Math.PI * 3) : 0;
      const dealt = h.held.reduce((a, b) => a + b, 0);
      const thick = Math.max(2, 8 - Math.floor(dealt / 3));
      for (let i = 0; i < thick; i += 1) {
        const half = local < PK.shuffle ? (i % 2 ? 1 : -1) * Math.abs(riffle) * 7 : 0;
        card(c, DECK[0] + half + i * 0.3, DECK[1] - i * 0.8, 0.08, null, 0.62);
      }
      // La défausse, face cachée.
      const discards = Math.round(h.discard * (1 - h.gather));
      for (let i = 0; i < Math.min(discards, 6); i += 1) card(c, DISCARD[0] + ((i * 7) % 5) - 2, DISCARD[1] - i * 0.6, (hash(`df${lap}.${i}`) % 7 - 3) * 0.12, null, 0.62);
      // Les mains abattues, face visible, puis ramassées vers le paquet.
      seats.forEach((s, i) => {
        const k = h.shown[i];
        if (k <= 0 || h.gather >= 1) return;
        const faces = handOf(lap, i, h.cheat && i === h.winner);
        faces.forEach((face, j) => {
          const spot = [s.show[0] + (j - 2) * 9.5, s.show[1] + Math.abs(j - 2) * 0.6];
          const [x, y] = h.gather > 0 ? flyArc(spot, DECK, h.gather, 8) : flyArc(s.hand, spot, k, 6);
          const flip = h.gather > 0 ? 0.62 : mix(1, 0.8, k);
          card(c, x, y, (j - 2) * 0.06, k > 0.5 && h.gather < 0.5 ? face : null, flip);
        });
        // La main gagnante brille.
        if (i === h.winner && h.won > 0 && h.gather < 1) glow(c, s.show[0], s.show[1], 30, 0.35 * (1 - h.gather), "255, 220, 120");
      });
      // Ce qui vole : les cartes données ou changées, les jetons misés.
      for (const f of h.flights) {
        const [x, y] = flyArc(f.from, f.to, f.k, f.chip === undefined ? 12 : 8);
        if (f.chip !== undefined) chip(c, x, y, f.chip);
        else card(c, x, y, f.k * 5, null, mix(0.8, 1, Math.sin(Math.PI * f.k)));
      }
      // Les cartes en main, dos vers la salle.
      POKER.forEach((n, i) => {
        const s = POKER_SEATS[i];
        const lift = standing && i === accuser ? 16 : acting?.i === i ? Math.sin(clamp((local - acting.at + 0.15) / 0.75, 0, 1) * Math.PI) * 4 : 0;
        fan(c, s.hand[0], s.hand[1] - lift, h.held[i], s.d * 0.08);
      });
    });
    if (youIn) youFan = { n: h.held[3], at: POKER_YOU.hand };
    // Les bruits et les mots, une fois chacun.
    const once = (key, fn) => { if (!pokerEvents.has(key)) { pokerEvents.add(key); fn(); } };
    if (local < PK.shuffle) once("bat", () => sfx("jetons", DECK[0], DECK[1], 0.25));
    h.bets.forEach((b, j) => {
      if (local < b.at || local > b.at + 1) return;
      once(`mise${j}`, () => {
        if (b.chips) sfx("jetons", seats[b.i].chips[0], 720, 0.35);
        else sfx("thunk", seats[b.i].chips[0], 720, 0.25);
        if (b.i < 3 && b.r % 2 === 0) say(`poker${b.i}`, POKER_SEATS[b.i].x, 590, b.chips ? BET_LINES[b.r % BET_LINES.length] : "Parole.", t, { dur: 2 });
      });
    });
    seats.forEach((s, i) => {
      const at = PK.draw + i * 1.1;
      if (i < 3 && local >= at && local < at + 1) once(`ech${i}`, () => say(`poker${i}`, s.x, 590, DRAW_LINES[h.drawn[i]], t, { dur: 1.8 }));
    });
    if (local >= PK.win && local < PK.win + 1) {
      once("gagne", () => {
        sfx("jetons", winnerSeat.chips[0], 720, 0.8);
        if (h.cheat) {
          const who = POKER_SEATS[accuser];
          say("poker", who.x, 560, pick(["Tricheur !", "C'est quoi, cette manche ?", "Cinq as. Dans un jeu de quatre."], { id: `${lap}` }, 0), t, { dur: 3, color: "#ffd23e" });
          sfx("thunk", who.x, 720, 0.8);
        } else if (h.winner < 3) say(`poker${h.winner}`, winnerSeat.x, 590, pick(["Merci, messieurs.", "Brelan.", "La chance ? Non. Le talent.", "Full aux dames."], { id: `${lap}` }, 0), t, { dur: 2.2 });
        else say("poker", 1700, 560, pick(["Le nouveau gagne. Méfiance.", "Pas mal, l'étranger.", "Chance de débutant."], { id: `${lap}` }, 0), t, { dur: 2.4 });
      });
    }
    // La fumée du cigare.
    onImage(ctx, (c) => {
      for (let i = 0; i < 4; i += 1) {
        const p = (t * 0.2 + i / 4) % 1;
        glow(c, 1660 + Math.sin(p * 5 + i) * 18, 640 - p * 110, 12 + p * 22, 0.22 * (1 - p), "235, 225, 210");
      }
    });
  }
  // Les cartes du joueur assis à la table, par-dessus lui.
  function drawPokerFront(c) {
    if (youFan) fan(c, youFan.at[0], youFan.at[1], youFan.n, -0.08);
  }

  // Le bras de fer, en 18 secondes : ils posent le coude et s'empoignent, forcent en tremblant (les mains penchent
  // d'un côté puis de l'autre, la sueur perle), puis l'un plaque le bras de l'autre sur la table. Le gagnant lève
  // le poing, le perdant secoue sa main. À l'heure du lieu : tout le monde voit le même match.
  const WREST = { grip: 1.6, push: 2.4, slam: 12, slamEnd: 12.45, cheer: 12.6, rest: 16.4 };
  // Les coudes sur le devant de la table : la lampe, au milieu, reste visible derrière les mains.
  const WREST_ARMS = [{ color: "#8f99a3", shoulder: [1405, 858], elbow: [1443, 882] }, { color: "#e4c23a", shoulder: [1535, 874], elbow: [1497, 882] }];
  const WREST_HAND = [1470, 882];
  const WREST_R = 36;
  function limb(c, a, b, color, width) {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#1a1208";
    c.lineWidth = width + 4.5;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }
  function fist(c, x, y, r, color) {
    c.fillStyle = color;
    c.strokeStyle = "#1a1208";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.stroke();
    // Les doigts repliés.
    c.lineWidth = 1.5;
    for (const k of [-0.45, 0, 0.45]) {
      c.beginPath();
      c.moveTo(x + k * r - 1.2, y - r * 0.15);
      c.lineTo(x + k * r - 1.2, y + r * 0.45);
      c.stroke();
    }
  }
  function sweat(c, x, y, k) {
    c.globalAlpha = 1 - k * k;
    c.save();
    c.translate(x, y);
    c.scale(1.6, 1.6);
    c.translate(-x, -y);
    c.fillStyle = "#9fd8ff";
    c.strokeStyle = "#1a1208";
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(x, y - 5);
    c.quadraticCurveTo(x + 3.6, y + 0.5, x, y + 2.6);
    c.quadraticCurveTo(x - 3.6, y + 0.5, x, y - 5);
    c.fill();
    c.stroke();
    c.restore();
    c.globalAlpha = 1;
  }
  // Où penchent les mains : 0 au milieu, ±1 bras plaqué (du côté du perdant).
  function wrestTilt(lap, local) {
    const winner = hash(`bras${lap}`) % 2 ? 1 : -1;
    if (local < WREST.push) return { tilt: 0, effort: smooth(WREST.grip, WREST.push, local), winner };
    if (local < WREST.slam) {
      const k = local - WREST.push;
      // Ça tient, ça cède, ça revient : deux oscillations lentes, de plus en plus loin, qui finissent du côté du perdant.
      const wave = Math.sin(k * 0.9 + (hash(`bw${lap}`) % 7)) * 0.32 + Math.sin(k * 2.3 + lap) * 0.1;
      const end = smooth(WREST.slam - 2.5, WREST.slam, local) * winner * 0.55;
      return { tilt: wave * (1 - smooth(WREST.slam - 2.5, WREST.slam, local)) + end, effort: 1, winner };
    }
    if (local < WREST.slamEnd) return { tilt: mix(winner * 0.55, winner, smooth(WREST.slam, WREST.slamEnd, local)), effort: 1, winner, slam: true };
    if (local < WREST.rest) return { tilt: winner, effort: 0, winner, done: local - WREST.slamEnd };
    return { tilt: winner * (1 - smooth(WREST.rest, WREST_PERIOD, local)), effort: 0, winner, rest: true };
  }

  const WREST_PERIOD = 18;
  let wrestSlot = -1;
  function drawWrestlers(ctx, t, dt, now) {
    const lap = Math.floor(t / WREST_PERIOD);
    const local = t - lap * WREST_PERIOD;
    const seats = [{ x: 1378, y: 905, d: 1 }, { x: 1560, y: 905, d: -1 }];
    const gone = asleep("costauds", lap * WREST_PERIOD) || NIGHT_SEATS.some((seat, i) => chairTaken(seat, NIGHT_SEATS_X[i]));
    NIGHT_SEATS.forEach((seat, i) => {
      [seat.x1, seat.x2] = gone ? NIGHT_SEATS_X[i] : [-9999, -9998];
    });
    if (gone) return;
    const m = wrestTilt(lap, local);
    const holding = local >= WREST.grip - 0.6 && local < WREST.rest + 0.6;
    // Qui force : il penche vers la table et tremble ; celui qui gagne pousse, celui qui perd recule.
    const shake = (i) => (m.effort > 0 ? Math.sin(t * 47 + i * 2) * 1.4 * m.effort : 0);
    const lean = (i) => {
      const side = i ? -1 : 1;
      const cheer = m.done !== undefined && side === m.winner ? Math.abs(Math.sin(m.done * 7)) * 6 : 0;
      return { x: side * m.effort * 6 + m.tilt * 4 + shake(i), y: -cheer };
    };
    WRESTLERS.forEach((n, i) => pose(n, false, seats[i].d, 0, dt));
    add(LANE.seated, 1290, 740, 1650, 915, (ctx) => {
      WRESTLERS.forEach((n, i) => {
        const o = lean(i);
        drawPerson(ctx, n, seats[i].x + o.x, seats[i].y + o.y, SEATED, now);
        hat(ctx, n, seats[i].x + o.x, seats[i].y + o.y, SEATED * 0.92, seats[i].d, i ? "#5a3a24" : "#8a5a32");
      });
    });
    add(LANE.onTable, 1340, 700, 1600, 890, (ctx) => onImage(ctx, (c) => {
      // La main serrée tourne autour du point entre les deux coudes ; ±1 = couchée sur la table.
      const angle = m.tilt * 1.35;
      const hand = [WREST_HAND[0] + Math.sin(angle) * WREST_R, WREST_HAND[1] - Math.cos(angle) * WREST_R];
      WREST_ARMS.forEach((arm, i) => {
        const o = lean(i);
        const shoulder = [arm.shoulder[0] + o.x, arm.shoulder[1] + o.y];
        const side = i ? -1 : 1;
        // Le gagnant, après le plaquage, lève le poing ; le perdant secoue sa main.
        const winnerSide = side === m.winner;
        if (!holding && m.done === undefined) {
          limb(c, shoulder, [arm.elbow[0] - side * 14, arm.elbow[1] - 2], arm.color, 11);
          fist(c, arm.elbow[0] - side * 4, arm.elbow[1] - 6, 6.5, arm.color);
          return;
        }
        if (m.done !== undefined && m.done > 0.25) {
          if (winnerSide) {
            const up = [shoulder[0] + side * 6, shoulder[1] - 58 - Math.abs(Math.sin(m.done * 7)) * 6];
            limb(c, shoulder, [shoulder[0] + side * 16, shoulder[1] - 26], arm.color, 11);
            limb(c, [shoulder[0] + side * 16, shoulder[1] - 26], up, arm.color, 10);
            fist(c, up[0], up[1], 7.5, arm.color);
          } else {
            const wave = Math.sin(m.done * 16) * 6;
            limb(c, shoulder, [arm.elbow[0] - side * 8, arm.elbow[1] - 4], arm.color, 11);
            const tip = [arm.elbow[0] - side * 8 + side * 18, arm.elbow[1] - 22 + wave];
            limb(c, [arm.elbow[0] - side * 8, arm.elbow[1] - 4], tip, arm.color, 10);
            fist(c, tip[0], tip[1], 7, arm.color);
          }
          return;
        }
        limb(c, shoulder, arm.elbow, arm.color, 11);
        limb(c, arm.elbow, hand, arm.color, 10);
      });
      if (holding && (m.done === undefined || m.done <= 0.25)) {
        // Les deux poings serrés l'un dans l'autre.
        fist(c, hand[0] - 3.5, hand[1] + 1, 8, WREST_ARMS[0].color);
        fist(c, hand[0] + 3.5, hand[1] - 1, 8, WREST_ARMS[1].color);
      }
      // L'impact : la poussière et les traits de choc.
      if (m.slam || (m.done !== undefined && m.done < 0.6)) {
        const k = m.done === undefined ? 0 : m.done / 0.6;
        const x = WREST_HAND[0] + m.winner * WREST_R;
        c.strokeStyle = `rgba(26, 18, 8, ${0.8 * (1 - k)})`;
        c.lineWidth = 2.5;
        c.lineCap = "round";
        for (const a of [-2.4, -1.9, -1.2, -0.7]) {
          c.beginPath();
          c.moveTo(x + Math.cos(a) * (10 + k * 10), WREST_HAND[1] - 4 + Math.sin(a) * (10 + k * 10));
          c.lineTo(x + Math.cos(a) * (20 + k * 14), WREST_HAND[1] - 4 + Math.sin(a) * (20 + k * 14));
          c.stroke();
        }
        glow(c, x, WREST_HAND[1], 22 + k * 20, 0.35 * (1 - k), "235, 220, 190");
      }
      // La sueur qui perle et saute de leur front.
      if (m.effort > 0.5) {
        WRESTLERS.forEach((n, i) => {
          const o = lean(i);
          const head = seats[i].y - 78 + o.y;
          const side = i ? -1 : 1;
          for (let j = 0; j < 2; j += 1) {
            const k = (t * 0.9 + j * 0.5 + i * 0.27) % 1;
            sweat(c, seats[i].x + o.x - side * (6 + k * 30), head - k * 16 + k * k * 40, k);
          }
        });
      }
    }));
    // Les bruits et les mots.
    if (m.slam && wrestSlot !== lap) {
      wrestSlot = lap;
      const x = WREST_HAND[0] + m.winner * WREST_R;
      sfx("thunk", x, 860, 0.9);
      sfx("clink", x, 860, 0.4);
      const who = m.winner > 0 ? 0 : 1;
      say(`costaud${who}`, seats[who].x, 730, ["Encore.", "Double ou rien.", "Trop facile.", "Le meilleur en trois. En cinq."][hash(`c${lap}`) % 4], t, { dur: 2.4 });
      say(`costaud${1 - who}`, seats[1 - who].x, 760, ["Mon bras. Mon bras !", "J'avais glissé.", "Revanche.", "Aïe."][hash(`p${lap}`) % 4], t + 0.8, { dur: 2.2 });
    }
    if (local >= WREST.push && local < WREST.push + 0.6 && wrestSlot < lap) {
      wrestSlot = lap + 0.5;
      say("arbitre", 1470, 760, "Trois… deux… un… Tirez !", t, { dur: 1.8 });
    }
  }

  const DRUNK_LINES = window.WorldMaps.noel(["…et le cheval, il m'a dit…", "♪ Oh ma Kafkalina… ♪", "Une dernière. La dernière.", "C'est pas moi, c'est le tatou.", "Je connais le docteur… enfin… il me connaît.", "Elle tourne, la salle ?"], ["…et le renne, il m'a dit…", "♪ Vive le vent… d'hiver… ♪", "Un dernier vin chaud. Le dernier.", "C'est pas moi, c'est le Père Noël.", "J'ai vu un traîneau… enfin… il m'a vu.", "Elle tourne, la salle ? Ou c'est le sapin ?"]);
  function drawDrunk(ctx, t, dt, now) {
    pose(DRUNK, false, 1, 0, dt);
    const s = SEATED;
    const x = 628;
    const y = 905;
    add(LANE.seated, 540, 740, 720, 915, (ctx) => {
      drawPerson(ctx, DRUNK, x, y, s, now);
      hat(ctx, DRUNK, x, y + 10, s * 0.95, -1, "#6a5a3a");
      snores(ctx, P(x), P(y) - topOf(DRUNK.person) * s, s, now);
    });
    // Sa bouteille vide, couchée sur la table devant lui, à côté de la lampe, qui roule un peu.
    add(LANE.onTable, 550, 835, 620, 885, (ctx) => onImage(ctx, (c) => {
      c.save();
      c.translate(582 + Math.sin(t * 0.5) * 4, 868);
      c.rotate(1.4 + Math.sin(t * 0.5) * 0.25);
      c.fillStyle = "#3e6b34";
      c.strokeStyle = "#1a1208";
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-7, -22, 14, 32, 4);
      c.fill();
      c.stroke();
      c.fillRect(-3, -33, 6, 12);
      c.strokeRect(-3, -33, 6, 12);
      c.restore();
    }));
    const slot = Math.floor(t / 23);
    if (t % 23 < 0.05) say("ivrogne", x, 770, DRUNK_LINES[hash(`d${slot}`) % DRUNK_LINES.length], t, { dur: 3 });
  }

  // ---------- Le lustre, la roue, l'horloge, les portes, les fenêtres ----------
  function drawLustre(c, t) {
    const image = art().lustre;
    if (!image) return;
    const shake = Math.max(fx.lustre, fx.shot);
    const age = t - shake;
    const swing = 0.012 * Math.sin(t * 0.7) + (age < 6 ? 0.05 * Math.sin(age * 4) * Math.exp(-age * 0.6) : 0);
    c.save();
    c.translate(1000, 0);
    c.rotate(swing);
    c.drawImage(image, -165, 0, 330, 275);
    c.restore();
    fx.swing = swing;
    return swing;
  }
  // Vue de biais sur le mur de droite : un cercle écrasé (roue.webp est son visage, sans le rebord).
  const WHEEL = { x: 1915.5, y: 582.5, rx: 30, ry: 49 };
  function drawWheel(c, t, dt) {
    const image = art().roue;
    if (!image) return;
    fx.wheelSpeed += (0.05 - fx.wheelSpeed) * Math.min(1, dt * 0.5);
    fx.wheelAngle += fx.wheelSpeed * dt;
    c.save();
    c.translate(WHEEL.x, WHEEL.y);
    c.scale(1, WHEEL.ry / WHEEL.rx);
    c.rotate(fx.wheelAngle);
    c.scale(1, WHEEL.rx / WHEEL.ry);
    c.drawImage(image, -36, -55, 72, 110);
    c.restore();
  }
  // L'horloge donne l'heure de Paris, le balancier bat.
  const CLOCK = { x: 577, y: 580, r: 21 };
  function drawClock(c, t) {
    const hour = window.WorldSky?.parisHour?.(Date.now() / 1000) ?? new Date().getHours() + new Date().getMinutes() / 60;
    c.fillStyle = "#f4ead0";
    c.beginPath();
    c.arc(CLOCK.x, CLOCK.y, CLOCK.r - 3, 0, TAU);
    c.fill();
    c.strokeStyle = "#2a1a12";
    c.lineCap = "round";
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(CLOCK.x + Math.sin(a) * (CLOCK.r - 7), CLOCK.y - Math.cos(a) * (CLOCK.r - 7));
      c.lineTo(CLOCK.x + Math.sin(a) * (CLOCK.r - 4.5), CLOCK.y - Math.cos(a) * (CLOCK.r - 4.5));
      c.stroke();
    }
    const hand = (a, len, w) => {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(CLOCK.x, CLOCK.y);
      c.lineTo(CLOCK.x + Math.sin(a) * len, CLOCK.y - Math.cos(a) * len);
      c.stroke();
    };
    hand(((hour % 12) / 12) * TAU, 10, 3);
    hand((hour % 1) * TAU, 15, 2.2);
    // Le balancier, dans sa caisse.
    const age = t - fx.pendulum;
    const swing = Math.sin(t * TAU * 0.5) * (0.14 + (age < 5 ? 0.16 * (1 - age / 5) : 0));
    c.fillStyle = "#37281e";
    c.fillRect(562, 622, 30, 86);
    c.save();
    c.translate(577, 622);
    c.rotate(swing);
    c.strokeStyle = "#b8862e";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 60);
    c.stroke();
    c.fillStyle = "#e8c04a";
    c.strokeStyle = "#1a1208";
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(0, 66, 10, 13, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.restore();
  }
  const DOOR_LEAF = { x: 957, y: 282, w: 90, h: 165 };
  function drawUpperDoor(c, t, dt, near) {
    fx.upper += ((near ? 1 : 0) - fx.upper) * Math.min(1, dt * 7);
    if (fx.upper < 0.02) return false;
    const { x, y, w, h } = DOOR_LEAF;
    const n = A.night();
    c.fillStyle = n > 0.5 ? "#141a38" : "#ffd890";
    c.fillRect(x, y, w, h);
    // Le battant, vu de plus en plus de biais, et la lumière qui entre.
    const leaf = Math.max(6, w * (1 - fx.upper));
    c.fillStyle = "#6a3e22";
    c.strokeStyle = "#1f120a";
    c.lineWidth = 3;
    c.fillRect(x, y, leaf, h);
    c.strokeRect(x, y, leaf, h);
    return true;
  }
  const WINDOWS_BOX = { x: 640, y: 262, w: 710, h: 188 };
  let nightPanes = null;
  function panes(image) {
    if (nightPanes || !image) return nightPanes;
    nightPanes = document.createElement("canvas");
    nightPanes.width = image.naturalWidth || image.width;
    nightPanes.height = image.naturalHeight || image.height;
    const c = nightPanes.getContext("2d");
    c.drawImage(image, 0, 0);
    c.globalCompositeOperation = "source-in";
    const k = nightPanes.width / WINDOWS_BOX.w;
    const sky = c.createLinearGradient(0, 0, 0, nightPanes.height);
    sky.addColorStop(0, "#0c1436");
    sky.addColorStop(0.55, "#1c2c66");
    sky.addColorStop(1, "#33508f");
    c.fillStyle = sky;
    c.fillRect(0, 0, nightPanes.width, nightPanes.height);
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 90; i += 1) {
      c.globalAlpha = 0.35 + rand(i + 40) * 0.65;
      c.fillStyle = "#eaf0ff";
      c.fillRect(rand(i + 11) * nightPanes.width, rand(i + 23) * nightPanes.height * 0.7, 1.6, 1.6);
    }
    // La lune : un halo, puis le disque.
    const mx = (1312 - WINDOWS_BOX.x) * k;
    const my = 26 * k;
    const halo = c.createRadialGradient(mx, my, 0, mx, my, 44 * k);
    halo.addColorStop(0, "rgba(214, 228, 255, .75)");
    halo.addColorStop(1, "rgba(214, 228, 255, 0)");
    c.globalAlpha = 1;
    c.fillStyle = halo;
    c.fillRect(mx - 44 * k, my - 44 * k, 88 * k, 88 * k);
    c.fillStyle = "#f4f2dc";
    c.beginPath();
    c.arc(mx, my, 13 * k, 0, Math.PI * 2);
    c.fill();
    return nightPanes;
  }

  // La bagarre : un nuage roule vers la droite, on en voit sortir des poings et des chapeaux.
  let brawlLap = -1;
  let brawlStage = 0;
  function drawBrawl(c, t) {
    const local = brawlAt(t);
    if (local === null) return;
    const lap = Math.floor((t + 90) / BRAWL_PERIOD);
    if (brawlLap !== lap) {
      brawlLap = lap;
      brawlStage = 0;
      say("bagarre", 1000, 660, "BAGARRE !", t, { big: true, dur: 2.4 });
      say("barman", barmanX, 560, "Pas dans mon saloon !", t + 1, { dur: 2.4 });
    }
    if (brawlStage === 0 && local > 3.5) {
      brawlStage = 1;
      fx.shot = t;
      sfx("coupdefeu", 1400, 300, 0.9);
      puff("chute", 1400, 60, t, { n: 16, spread: 140, up: -30, r: 14, life: 1.6 });
      say("coup", 1400, 340, "PAN !", t, { big: true, dur: 1.4, color: "#ff8a4a" });
    }
    if (brawlStage === 1 && local > 8.2) {
      brawlStage = 2;
      sfx("thunk", 1900, 880, 0.8);
      say("barman", barmanX, 560, "Et ne reviens pas.", t + 0.5, { dur: 2.6 });
    }
    if (local < 8) {
      if (Math.floor(local * 3) !== Math.floor((local - 0.04) * 3)) sfx("coup", 1500, 980, 0.45);
      const k = smooth(0, 8, local);
      const cx = mix(1180, 1700, k);
      const cy = mix(1030, 1010, k);
      for (let i = 0; i < 7; i += 1) {
        const a = t * 5 + i * 1.3;
        const r = 42 + 16 * Math.sin(t * 7 + i);
        c.fillStyle = i % 2 ? "#f2dcb0" : "#e6c690";
        c.strokeStyle = "#2a1a12";
        c.lineWidth = 4;
        c.beginPath();
        c.arc(cx + Math.cos(a) * 60, cy - 60 + Math.sin(a) * 40, r, 0, TAU);
        c.fill();
        c.stroke();
      }
      c.fillStyle = "#f2dcb0";
      c.beginPath();
      c.ellipse(cx, cy - 60, 90, 62, 0, 0, TAU);
      c.fill();
      // Ce qui en sort : un poing, une botte, un chapeau, des étoiles.
      for (let i = 0; i < 4; i += 1) {
        const a = t * 3.3 + i * TAU / 4;
        const px = cx + Math.cos(a) * 98;
        const py = cy - 60 + Math.sin(a) * 66;
        c.fillStyle = i % 2 ? "#f2c9a0" : "#6a3e22";
        c.strokeStyle = "#1a1208";
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(px, py, 14, 0, TAU);
        c.fill();
        c.stroke();
        c.fillStyle = "#ffd23e";
        c.font = "700 26px sans-serif";
        c.textAlign = "center";
        c.fillText("✦", cx + Math.cos(a + 1) * 52, cy - 50 + Math.sin(a + 1) * 32);
      }
    } else if (local < BRAWL) {
      // Le client éjecté, en vol.
      const k = (local - 8) / (BRAWL - 8);
      const x = mix(1700, 2080, k);
      const y = mix(960, 870, k) - Math.sin(k * Math.PI) * 90;
      c.save();
      c.translate(x, y);
      c.rotate(k * 7);
      c.fillStyle = "#7a3c28";
      c.strokeStyle = "#1a1208";
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-14, -30, 28, 60, 10);
      c.fill();
      c.stroke();
      c.fillStyle = "#f2c9a0";
      c.beginPath();
      c.arc(0, -40, 15, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
    }
  }

  // ---------- Qui est où ----------
  const cast = [];
  function locals(t, dt) {
    cast.length = 0;
    const lap = (r, seed, shift = 0) => {
      const l = Math.floor((t + shift) / r.period);
      if (asleep(seed, l * r.period - shift)) return null;
      return { ...r.at(t + shift - l * r.period), lap: l, serves: r.serves };
    };
    const w1 = lap(WAITER_ROUTE, "serveur");
    if (w1) cast.push({ n: WAITER, ...w1, lane: w1.y, s: scaleAt(w1.y), tray: true });
    const w2 = lap(WAITRESS_ROUTE, "serveuse", 40);
    if (w2) cast.push({ n: WAITRESS, ...w2, lane: w2.y, s: scaleAt(w2.y), tray: true });
    const doc = skyAt(t);
    if (doc && !skyChair) cast.push({ n: SKY, ...doc, lane: doc.y, s: scaleAt(doc.y) });
    const pianist = pianistWalk(t);
    if (pianist) {
      PIANIST.person.body.sit = false;
      cast.push({ n: PIANIST, ...pianist, moving: true, lane: pianist.y, s: scaleAt(pianist.y), hat: "#3a2a4a" });
    }
    for (const w of cast) pose(w.n, w.moving, w.d, w.moving ? 70 : 0, dt);
    cast.sort((a, b) => a.lane - b.lane);
  }
  // Ce que les serveurs portent : la carte du saloon, la bière et le whisky plus souvent que le reste.
  const TRAY_ITEMS = ["biere-tiede", "whisky", "biere-tiede", "bourbon", "moonshine", "whisky", "salsepareille", "rhum", "biere-tiede", "ragout", "haricots"];
  // Leurs places sur le plateau, du fond vers l'avant.
  const TRAY_SPOTS = [[-10, -1], [10, -1], [-3.5, 2], [6, 2.4]];
  function drawTray(ctx, w, t) {
    const hand = P(w.x) + w.d * 22 * w.s;
    const y = P(w.y) - topOf(w.n.person) * w.s * 0.58;
    ctx.save();
    ctx.translate(hand, y + (w.moving ? Math.sin(t * 9) * 1.6 : 0));
    ctx.scale(w.s, w.s);
    // L'étain : le dessous, le dessus, le rebord.
    ctx.strokeStyle = "#1a1208";
    ctx.lineWidth = 2;
    ctx.fillStyle = "#7f858c";
    ctx.beginPath();
    ctx.ellipse(0, 1.8, 22, 6, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c4c9cf";
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 6, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#dfe3e6";
    ctx.beginPath();
    ctx.ellipse(0, 0.3, 18, 4.2, 0, 0, TAU);
    ctx.fill();
    const drawDrink = window.WorldArt?.drawDrink;
    if (drawDrink) {
      const load = Math.min(TRAY_SPOTS.length, Math.max(1, w.serves));
      const left = Math.max(0, Math.ceil(load * w.loaded) - w.served);
      TRAY_SPOTS.slice(0, left).forEach(([x, y], i) => {
        const item = TRAY_ITEMS[hash(`${w.n.id}-${w.lap}-${i}`) % TRAY_ITEMS.length];
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(0.86, 0.86);
        drawDrink(ctx, item, 0, 0, 1, 0, x < 0 ? -1 : 1);
        ctx.restore();
      });
    }
    ctx.restore();
  }
  // ---------- Qui passe devant qui ----------
  // La scène, du fond vers l'avant : chaque chose a sa profondeur (lane, le pied) et sa boîte. Les meubles ne sont repeints
  // que devant ce qui est derrière eux. Une chaise est derrière qui est assis dessus, et la table devant lui.
  const FURNITURE = [
    { lane: LANE.chairs, x1: 388, y1: 808, x2: 700, y2: 994 },
    { lane: LANE.table, x1: 388, y1: 784, x2: 700, y2: 994, tables: true },
    { lane: LANE.chairs, x1: 785, y1: 800, x2: 1215, y2: 994 },
    { lane: LANE.table, x1: 785, y1: 768, x2: 1215, y2: 994, tables: true },
    { lane: LANE.chairs, x1: 1318, y1: 808, x2: 1625, y2: 994 },
    { lane: LANE.table, x1: 1318, y1: 784, x2: 1625, y2: 994, tables: true },
    { lane: 1072, x1: 1745, y1: 892, x2: 2000, y2: 1080 },
    { lane: 1072, x1: 0, y1: 930, x2: 290, y2: 1080 },
    { lane: 870, x1: 20, y1: 340, x2: 262, y2: 870 },
    { lane: 459, x1: 240, y1: 345, x2: 1880, y2: 460 },
  ].map((f) => ({ ...f, furniture: true, paint: (ctx) => (f.tables ? tableFront : front)(ctx, f.x1, f.y1, f.x2, f.y2) }));
  let scene = [];
  const add = (lane, x1, y1, x2, y2, paint) => scene.push({ lane, x1, y1, x2, y2, paint });
  const touches = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  function addCast(t, now) {
    for (const w of cast) {
      const half = 70 * w.s;
      add(w.lane, w.x - half, w.y - (topOf(w.n.person) + 26) * w.s / K, w.x + half, w.y + 6, (ctx) => {
        drawPerson(ctx, w.n, w.x, w.y, w.s, now);
        if (w.tray) drawTray(ctx, w, t);
        if (w.hat) hat(ctx, w.n, w.x, w.y, w.s * 0.9, w.d, w.hat);
      });
    }
  }
  // Dans animate : les personnages du lieu et les meubles qui passent devant eux.
  function paintScene(ctx) {
    const moving = scene.slice();
    const list = [...scene, ...FURNITURE.filter((f) => moving.some((m) => m.lane < f.lane && touches(m, f)))].sort((a, b) => a.lane - b.lane);
    for (const item of list) item.paint(ctx);
  }
  // Les joueurs : la profondeur de leurs pieds, assis sur une chaise juste derrière sa table.
  function figures(crowd) {
    return crowd.map((p) => {
      const b = p.body;
      const x = b.x / K;
      const y = b.y / K;
      const lane = !b.aisle && !b.ground && y < 470 ? GAL.front : depthLane(b);
      const s = bodyScale(b);
      const half = 72 * s;
      return { lane, x1: x - half, x2: x + half, y1: y - (topOf(p) + 34) * s / K, y2: y + 6 };
    });
  }
  // Les joueurs et les meubles, du fond vers l'avant : les joueurs dans l'ordre de leur profondeur (peopleOrder) ; après chacun,
  // ce qui est entre lui et le suivant repasse devant ceux déjà dessinés, et seulement là où ils sont (afterPerson).
  let drawn = [];
  function peopleOrder(crowd) {
    const sorted = crowd.map((person, i) => ({ person, figure: figures([person])[0], i }))
      .sort((a, b) => a.figure.lane - b.figure.lane || a.person.body.y - b.person.body.y || (a.person.isMe ? 1 : 0) - (b.person.isMe ? 1 : 0));
    drawn = sorted.map((entry) => entry.figure);
    crowd.splice(0, crowd.length, ...sorted.map((entry) => entry.person));
    return crowd;
  }
  function afterPerson(ctx, order) {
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

  // ---------- Le dessin ----------
  let lastT = 0;
  let lastCrowd = [];
  // Assis à une table : le verre ou le plat attend devant soi, et revient en main le temps d'une gorgée (art.js, drinking).
  const tabledAt = new Map();
  const REACH_MOVE = 0.15; // en phase de gorgée (1 = 1,7 s) : le trajet de la table à la main
  function tableSeat(body) {
    if (!body.sit) return null;
    const x = body.x;
    return SEATS.find((seat) => seat.place && x >= seat.x1 && x <= seat.x2 && Math.abs(body.y - seat.y1) < 8) || null;
  }
  function sceneToastTable(left, right) {
    const first = tableSeat(left)?.place;
    const second = tableSeat(right)?.place;
    if (!first || !second || Math.abs(first[0] - second[0]) > 173 || Math.abs(first[1] - second[1]) > 5) return null;
    return { x: P((first[0] + second[0]) / 2), y: P((first[1] + second[1]) / 2) };
  }
  function drinksOnTables(crowd, now) {
    for (const person of crowd) {
      const seat = tableSeat(person.body);
      person.tabled = Boolean(seat);
      if (!seat) { tabledAt.delete(person.id); continue; }
      if (!tabledAt.has(person.id)) tabledAt.set(person.id, now);
      const drink = person.drink;
      if (!drink || now < (drink.ready || 0) || now >= drink.until) continue;
      if (person.tchin && now - person.tchin < 900) continue;
      const Art = window.WorldArt;
      const p = Art.sipPhase(drink, now);
      if (p > -Art.SIP_REACH && p < 1 + Art.SIP_REACH) continue;
      // k : 1 sur la table, 0 dans la main.
      const toHand = (-Art.SIP_REACH - p) / REACH_MOVE;
      const fromHand = (p - 1 - Art.SIP_REACH) / REACH_MOVE;
      const k = clamp(Math.min((now - tabledAt.get(person.id)) / 280, p < 0 ? toHand : fromHand), 0, 1);
      const body = person.body;
      const [tx, ty] = seat.place;
      const size = scaleAt(seat.lane);
      const x = mix(body.x + body.d * 16 * size, P(tx), k);
      const y = mix(body.y - 34 * size, P(ty), k);
      const level = 1 - 0.9 * clamp((now - drink.at) / (drink.until - drink.at), 0, 1);
      add(LANE.onTable, tx - 40, ty - 50, tx + 40, ty + 8, (c) => {
        c.save();
        c.translate(x, y);
        c.scale(size, size);
        Art.drawDrink(c, drink.i, 0, 0, level, 0, tx > (seat.x1 + seat.x2) / 2 / K ? 1 : -1);
        c.restore();
      });
    }
  }

  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    seasonSync();
    const now = performance.now();
    locals(t, dt);
    people(crowd, t);
    scene = [];
    drinksOnTables(crowd, now);
    const n = A.night();
    // Les fenêtres : noires la nuit.
    const glass = art().vitres;
    if (glass && n > 0.02) {
      ctx.globalAlpha = Math.min(1, n * 1.2);
      ctx.drawImage(panes(glass), P(WINDOWS_BOX.x), P(WINDOWS_BOX.y), P(WINDOWS_BOX.w), P(WINDOWS_BOX.h));
      ctx.globalAlpha = 1;
    }
    if (n > 0.2) add(LANE.onTable, 970, 730, 1002, 780, (c) => onImage(c, (g) => drawCandle(g, t, smooth(0.2, 0.5, n))));
    let doorOpen = false;
    onImage(ctx, (c) => {
      drawLustre(c, t);
      drawWheel(c, t, dt);
      drawClock(c, t);
      const nearDoor = [...crowd.map((p) => ({ x: p.body.x / K, lane: laneOf(p.body) / K, aisle: p.body.aisle })), ...cast.map((w) => ({ x: w.x, lane: w.lane, aisle: true }))]
        .some((f) => f.aisle && f.lane < 470 && Math.abs(f.x - 1000) < 70);
      doorOpen = drawUpperDoor(c, t, dt, nearDoor);
    });
    // La balustrade reste devant la porte ouverte.
    if (doorOpen) front(ctx, DOOR_LEAF.x - 8, 372, DOOR_LEAF.x + DOOR_LEAF.w + 8, 459);
    drawBarman(ctx, t, dt, now);
    drawPianist(ctx, t, dt, now);
    drawPoker(ctx, t, dt, now);
    drawWrestlers(ctx, t, dt, now);
    drawDrunk(ctx, t, dt, now);
    // Le docteur, assis, sa bouteille devant lui.
    placeSky(t);
    const doc = skyAt(t);
    if (doc?.seated && skyChair) {
      const { x, d } = skyChair;
      SKY.person.body.sit = true;
      pose(SKY, false, d, 0, dt);
      add(LANE.seated, x - 88, 740, x + 92, 915, (c) => drawPerson(c, SKY, x, 905, SEATED, now));
    } else SKY.person.body.sit = false;
    if (doc?.seated && doc.local % 15 < 0.05) {
      const slot = Math.floor(doc.local / 15);
      say("docteur", skyChair?.x ?? doc.x, skyChair ? 760 : 840, SKY_LINES[(slot + Math.floor(t / SKY_PERIOD)) % SKY_LINES.length], t, { dur: 2.8 });
    }
    addCast(t, now);
    if (n > 0.02) onImage(ctx, (c) => floorShadows(c, crowd, n));
    paintScene(ctx);
    onImage(ctx, (c) => drawPuffs(c, t, dt));
  }

  // Le soir tombe aussi dedans : la salle s'assombrit un peu, les lampes font le reste. Le jour, le soleil entre par les fenêtres.
  const LAMPS = [[507, 283, 70], [833, 286, 70], [1166, 286, 70], [312, 567, 74], [1688, 567, 74], [540, 835, 56], [1468, 835, 56], [488, 695, 44], [896, 648, 48], [1146, 648, 48]];
  const SHAFTS = [[652, 272, 756, 365], [1238, 272, 1342, 365]];

  // ---------- La nuit ----------
  // Une carte de lumière, recalculée à chaque image : la salle dans un bleu de nuit, et autour de chaque vraie lampe, le décor
  // retrouve ses couleurs. Elle se pose en « multiply » sur tout, joueurs compris : rien n'est repeint, le jour n'y passe pas.
  const NIGHT_AMBIENT = [56, 58, 112];
  const awake = () => window.WorldSky?.bustle?.(lastT) ?? 1;
  const MAP_W = 800;
  const MAP_H = 450;
  const MAP_K = MAP_W / 2000;
  // x, y, rayon, force, écrasement.
  const POOLS = [
    { x: 507, y: 283, r: 300, a: 0.62 }, { x: 833, y: 286, r: 300, a: 0.62 }, { x: 1166, y: 286, r: 300, a: 0.62 },
    { x: 312, y: 567, r: 400, a: 0.86 }, { x: 1688, y: 567, r: 420, a: 0.86 },
    { x: 488, y: 695, r: 210, a: 0.7 },
    { x: 896, y: 648, r: 320, a: 0.82 }, { x: 1146, y: 648, r: 320, a: 0.82 },
    { x: 540, y: 835, r: 330, a: 0.9, sy: 0.72 }, { x: 1468, y: 835, r: 330, a: 0.9, sy: 0.72 },
    { x: 986, y: 750, r: 300, a: 0.72, sy: 0.72 },
  ];
  const lampSprites = new Map();
  // Une lumière douce : pleine au centre, qui s'éteint longuement, sans bord.
  function lampSprite(rgb) {
    if (lampSprites.has(rgb)) return lampSprites.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d");
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [at, alpha] of [[0, 1], [0.18, 0.82], [0.38, 0.5], [0.6, 0.22], [0.8, 0.07], [1, 0]]) g.addColorStop(at, `rgba(${rgb}, ${alpha})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    lampSprites.set(rgb, canvas);
    return canvas;
  }
  // Ce que les lampes n'atteignent pas : sous la galerie, le haut de la charpente, les coins de la salle.
  let mapShade = null;
  function shadeCanvas() {
    if (mapShade) return mapShade;
    mapShade = document.createElement("canvas");
    mapShade.width = MAP_W;
    mapShade.height = MAP_H;
    const c = mapShade.getContext("2d");
    c.scale(MAP_K, MAP_K);
    const under = c.createLinearGradient(0, 470, 0, 650);
    under.addColorStop(0, "rgba(8, 8, 30, 0)");
    under.addColorStop(0.16, "rgba(8, 8, 30, .46)");
    under.addColorStop(1, "rgba(8, 8, 30, 0)");
    c.fillStyle = under;
    c.fillRect(0, 470, 2000, 180);
    const roof = c.createLinearGradient(0, 0, 0, 130);
    roof.addColorStop(0, "rgba(8, 8, 30, .45)");
    roof.addColorStop(1, "rgba(8, 8, 30, 0)");
    c.fillStyle = roof;
    c.fillRect(0, 0, 2000, 130);
    c.save();
    c.translate(1000, 560);
    c.scale(1, 0.58);
    const corners = c.createRadialGradient(0, 0, 620, 0, 0, 1180);
    corners.addColorStop(0, "rgba(8, 8, 30, 0)");
    corners.addColorStop(1, "rgba(8, 8, 30, .4)");
    c.fillStyle = corners;
    c.fillRect(-1100, -1100, 2200, 2200);
    c.restore();
    return mapShade;
  }
  // La bougie plantée dans la bouteille.
  function drawCandle(c, t, alpha) {
    c.save();
    c.globalAlpha = alpha;
    c.lineWidth = 2.5;
    c.strokeStyle = "#2a1408";
    c.fillStyle = "#f3e6c4";
    c.beginPath();
    c.roundRect(980.5, 752, 10, 26, 2);
    c.fill();
    c.stroke();
    const sway = Math.sin(t * 5) * 0.8 + Math.sin(t * 11.3) * 0.5;
    c.fillStyle = "#ffb63e";
    c.beginPath();
    c.moveTo(985.5 + sway * 1.6, 734);
    c.quadraticCurveTo(992, 745, 985.5, 751);
    c.quadraticCurveTo(979, 745, 985.5 + sway * 1.6, 734);
    c.fill();
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = "#fff0b8";
    c.beginPath();
    c.ellipse(985.5, 746, 2.5, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // Les carreaux gardent leur ciel : ils ne s'assombrissent pas avec la salle.
  let paneLight = null;
  function paneMask(image) {
    if (paneLight || !image) return paneLight;
    paneLight = document.createElement("canvas");
    paneLight.width = image.naturalWidth || image.width;
    paneLight.height = image.naturalHeight || image.height;
    const c = paneLight.getContext("2d");
    c.drawImage(image, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "rgb(205, 205, 190)";
    c.fillRect(0, 0, paneLight.width, paneLight.height);
    return paneLight;
  }
  let nightMap = null;
  // Le souffle d'une flamme : presque rien, et jamais deux lampes ensemble.
  const lampFlick = (t, i) => 0.95 + 0.05 * Math.sin(t * (3 + i * 0.7) + i) * Math.sin(t * 1.3 + i * 2);
  function paintNightMap(t, n) {
    if (!nightMap) {
      nightMap = document.createElement("canvas");
      nightMap.width = MAP_W;
      nightMap.height = MAP_H;
    }
    const c = nightMap.getContext("2d");
    const warm = lampSprite("255, 196, 128");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = `rgb(${NIGHT_AMBIENT.map((v) => Math.round(255 + (v - 255) * n)).join(", ")})`;
    c.fillRect(0, 0, MAP_W, MAP_H);
    c.setTransform(MAP_K, 0, 0, MAP_K, 0, 0);
    c.globalCompositeOperation = "lighter";
    const pool = (x, y, r, a, sy = 1) => {
      c.globalAlpha = Math.min(1, a * n);
      c.drawImage(warm, x - r, y - r * sy, r * 2, r * 2 * sy);
    };
    POOLS.forEach((p, i) => pool(p.x, p.y, p.r, p.a * lampFlick(t, i), p.sy));
    // Le lustre : il suit son balancement, et on le baisse quand le saloon dort.
    const lustre = 0.3 + 0.7 * awake();
    const lx = 1000 + Math.sin(fx.swing || 0) * 215;
    pool(lx, 225, 720, 0.8 * lustre * lampFlick(t, 20), 0.86);
    // La lune, par les deux fenêtres.
    const moon = lampSprite("150, 178, 255");
    c.globalAlpha = 0.34 * n;
    for (const [x1, , x2] of SHAFTS) c.drawImage(moon, (x1 + x2) / 2 - 170, 150, 340, 340);
    const glass = paneMask(art().vitres);
    if (glass) {
      c.globalAlpha = 0.9 * n;
      c.drawImage(glass, WINDOWS_BOX.x, WINDOWS_BOX.y, WINDOWS_BOX.w, WINDOWS_BOX.h);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = n;
    c.drawImage(shadeCanvas(), 0, 0);
    c.globalAlpha = 1;
  }
  // Le rayon de lune : fin, froid, et qui s'efface avant le sol.
  const moonBeams = [];
  function moonBeam(i) {
    if (moonBeams[i]) return moonBeams[i];
    const [x1, y1, x2] = SHAFTS[i];
    const canvas = document.createElement("canvas");
    canvas.width = 150;
    canvas.height = 120;
    const c = canvas.getContext("2d");
    c.scale(0.25, 0.25);
    c.translate(-(x1 - 300), -y1);
    const g = c.createLinearGradient(0, y1, 0, y1 + 470);
    g.addColorStop(0, "rgba(170, 196, 255, 1)");
    g.addColorStop(0.5, "rgba(170, 196, 255, .35)");
    g.addColorStop(1, "rgba(170, 196, 255, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y1);
    c.lineTo(x2 - 170, y1 + 470);
    c.lineTo(x1 - 260, y1 + 470);
    c.closePath();
    c.fill();
    moonBeams[i] = canvas;
    return canvas;
  }
  // Les ombres au sol : une par lampe proche, à l'opposé d'elle, plus longue quand on s'en éloigne. Sous les personnages.
  const SHADOW_LAMPS = [
    { x: 312, lane: 870, r: 560, a: 0.8 }, { x: 1688, lane: 870, r: 560, a: 0.8 },
    { x: 540, lane: 985, r: 440, a: 0.75 }, { x: 1468, lane: 985, r: 440, a: 0.75 }, { x: 986, lane: 985, r: 400, a: 0.55 },
    { x: 896, lane: 745, r: 360, a: 0.5 }, { x: 1146, lane: 745, r: 360, a: 0.5 },
  ];
  function floorShadow(c, sprite, x, lane, size, n, lustre) {
    const each = (lx, ll, r, a) => {
      const dx = x - lx;
      const dz = (lane - ll) * 1.6;
      const dist = Math.hypot(dx, dz);
      const power = a * (1 - dist / r);
      if (power < 0.05) return;
      const length = (46 + dist * 0.2) * size;
      c.save();
      c.translate(x, lane);
      c.rotate(Math.atan2(dz * 0.42, dx || 0.01));
      c.globalAlpha = Math.min(0.5, power * 0.8) * n;
      c.drawImage(sprite, -14 * size, -13 * size, length + 28 * size, 26 * size);
      c.restore();
    };
    for (const lamp of SHADOW_LAMPS) each(lamp.x, lamp.lane, lamp.r, lamp.a);
    each(1000, 900, 860, 0.55 * lustre);
  }
  function floorShadows(c, crowd, n) {
    const sprite = lampSprite("5, 5, 22");
    const lustre = 0.3 + 0.7 * awake();
    for (const person of crowd) {
      const b = person.body;
      const lane = b.y / K;
      if (b.aisle && !b.hop && !b.sit && lane > 700) floorShadow(c, sprite, b.x / K, lane, scaleAt(lane), n, lustre);
    }
    for (const w of cast) if (w.lane > 700) floorShadow(c, sprite, w.x, w.lane, w.s, n, lustre);
  }
  // L'éclairage de nuit (la carte de lumière) n'arrive qu'au cœur de la nuit, quand les gens vont dormir.
  const deep = () => window.WorldSky?.deepNight?.() ?? 0;
  // À Noël, la nuit : les ampoules des guirlandes et du sapin restent allumées par-dessus la pénombre. Un calque
  // préparé à part (lumieres-noel.webp : chaque ampoule du dessin détourée en disque doux), qui respire un peu.
  const LIGHTS_SRC = "/assets/monde/saloon/lumieres-noel.webp?v=1";
  let lightsImage = null;
  function garlandLights(c, t) {
    const n = deep();
    if (n < 0.02 || !isNoel()) return;
    if (!lightsImage) {
      lightsImage = new Image();
      lightsImage.src = LIGHTS_SRC;
    }
    if (!lightsImage.complete || !lightsImage.naturalWidth) return;
    c.save();
    c.globalAlpha = Math.min(1, n * 1.3) * (0.9 + 0.1 * Math.sin(t * 1.7));
    c.drawImage(lightsImage, 0, 0, 2000, 1126);
    c.restore();
  }
  function nightOver(c, t) {
    const n = deep();
    if (n < 0.02) return;
    paintNightMap(t, n);
    c.save();
    c.globalCompositeOperation = "multiply";
    c.drawImage(nightMap, 0, 0, 2000, 1126);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.17 * n;
    SHAFTS.forEach(([x1, y1], i) => c.drawImage(moonBeam(i), x1 - 300, y1, 600, 480));
    c.globalAlpha = 1;
    // La poussière qui traverse le rayon.
    for (let i = 0; i < 18; i += 1) {
      const shaft = SHAFTS[i % 2];
      const p = (t * (0.008 + rand(i + 60) * 0.01) + rand(i + 67)) % 1;
      const mx = shaft[0] + 10 - p * 190 + (rand(i + 63) - 0.5) * 90 + Math.sin(t * 0.3 + i) * 10;
      glow(c, mx, 290 + p * 370, 5, 0.42 * n * Math.sin(p * Math.PI), "196, 214, 255");
    }
    glow(c, 986, 744, 44, 0.42 * smooth(0.2, 0.5, n) * lampFlick(t, 9), FLAME);
    c.restore();
  }

  function lights(c, t) {
    const n = A.night();
    c.save();
    c.globalCompositeOperation = "lighter";
    const base = 0.16 + 0.1 * n;
    LAMPS.forEach(([x, y, r], i) => {
      const flick = 0.85 + 0.15 * Math.sin(t * (3 + i * 0.7) + i) * Math.sin(t * 1.3 + i * 2);
      glow(c, x, y, r * 2, base * flick, FLAME);
    });
    const flick = 0.85 + 0.15 * Math.sin(t * 2.6);
    glow(c, 1000 + Math.sin(fx.swing || 0) * 215 * n, 210, 240, (base + 0.08) * flick * (1 - n + n * (0.3 + 0.7 * awake())), WARM, 0.8);
    if (n < 0.6) {
      const day = 1 - n / 0.6;
      c.fillStyle = `rgba(255, 238, 190, ${0.075 * day})`;
      for (const [x1, y1, x2, y2] of SHAFTS) {
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y1);
        c.lineTo(x2 - 170, y2 + 360);
        c.lineTo(x1 - 260, y2 + 360);
        c.closePath();
        c.fill();
      }
      for (let i = 0; i < 14; i += 1) {
        const shaft = SHAFTS[i % 2];
        const p = (t * (0.012 + rand(i) * 0.012) + rand(i + 7)) % 1;
        const mx = shaft[0] - 120 + rand(i + 3) * 200 - p * 160 + Math.sin(t * 0.4 + i) * 10;
        glow(c, mx, 300 + p * 420, 7, 0.5 * day * Math.sin(p * Math.PI), "255, 240, 200");
      }
    }
    c.restore();
  }

  function animateFront(ctx, t, crowd) {
    onImage(ctx, (c) => {
      drawBrawl(c, t);
      drawPokerFront(c);
      nightOver(c, t);
      lights(c, t);
      garlandLights(c, t);
    });
    window.WorldNoel?.lightInside?.(ctx, t, performance.now(), Maps.saloon, deep());
    // Les bulles et les flèches.
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground) && !me.body.sit);
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    // L'escalier : la flèche au pied et sur le palier.
    if (b && !b.hop && !b.sit && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30) {
      const x = b.x / K;
      const lane = laneOf(b) / K;
      const y = b.y - 96 * scaleAt(lane) + Math.sin(t * 6) * 4;
      if (x >= 16 && x <= 125 && lane >= 869 && lane <= 885) A.chip(ctx, b.x, y, -1);
      else if (b.aisle && x >= 170 && x < STAIR_TOP && lane <= GAL.front + 1) A.chip(ctx, b.x, y, 1);
    }
    if (b && !b.hop && b.aisle && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30 && !b.sit) {
      const x = b.x / K;
      const lane = laneOf(b) / K;
      const s = scaleAt(lane);
      const y = b.y - 96 * s + Math.sin(t * 6) * 4;
      if (spotAt(b) || atCounter(b) || (lane < 470 && inDoor(x))) A.chip(ctx, b.x, y, -1);
      else if (x > 1930 && lane >= EXIT_LANE) {
        // La rue est par là : la flèche pointe à droite.
        ctx.save();
        ctx.translate(b.x, y);
        ctx.rotate(-Math.PI / 2);
        A.chip(ctx, 0, 0, 1);
        ctx.restore();
      }
    }
  }

  function paintBack(ctx) {
    const image = art().salle;
    if (!image) {
      ctx.fillStyle = "#8a5a34";
      ctx.fillRect(0, P(470), W, Maps.H - P(470));
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, Maps.H);
    // L'avis de recherche du poteau d'Armadillo, cloué ici aussi.
    const wanted = art().wanted;
    if (wanted) {
      const w = 66;
      const h = (wanted.height / wanted.width) * w;
      onImage(ctx, (c) => c.drawImage(wanted, 1442, 563, w, Math.min(h, 72)));
    }
  }

  // ---------- Noël : le saloon décoré, dessiné ----------
  // À Noël (Fete.season), le saloon a son propre dessin (salle-noel.webp), calé sur celui de l'année : guirlandes
  // à nœuds sur la balustrade et la rampe, couronnes aux portes et aux fenêtres, le sapin près du piano, les
  // chaussettes au comptoir, du houx sur les tables. Le lustre peint y est effacé (lustre.webp se balance par-dessus) ;
  // devant-noel.webp et tables-noel.webp reprennent du dessin de Noël ce qui repasse devant (avec la guirlande qui
  // en déborde), et vitres-noel.webp ne garde que le verre, pas les couronnes. L'image change en cours de route si la
  // saison change.
  const SRC = {
    salle: ["/assets/monde/saloon/salle.webp?v=1", "/assets/monde/saloon/salle-noel.webp?v=1"],
    devant: ["/assets/monde/saloon/devant.webp?v=3", "/assets/monde/saloon/devant-noel.webp?v=1"],
    tables: ["/assets/monde/saloon/tables.webp?v=1", "/assets/monde/saloon/tables-noel.webp?v=1"],
    vitres: ["/assets/monde/saloon/vitres.webp?v=2", "/assets/monde/saloon/vitres-noel.webp?v=1"],
  };
  const LAYERS = Object.keys(SRC);
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /-noel/.test(image?.src || "");
  function isNoel() {
    return isNoelImage(art().salle);
  }
  let seatsNoel = false;
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = art().salle;
    if (image && isNoelImage(image) !== seatsNoel) seasonSeats((seatsNoel = isNoelImage(image)));
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    const load = (src) => new Promise((resolve, reject) => {
      const next = new Image();
      next.onload = () => resolve(next);
      next.onerror = reject;
      next.src = src;
    });
    const k = want ? 1 : 0;
    // Toutes ensemble : la salle, ses meubles de devant et ses vitres changent d'un coup.
    Promise.all(LAYERS.map((key) => load(SRC[key][k]))).then((images) => {
      swapping = false;
      const map = Maps.saloon;
      if (!map.img || wantNoel() !== want) return;
      LAYERS.forEach((key, i) => (map.img[key] = images[i]));
      nightPanes = null;
      paneLight = null;
      window.dispatchEvent(new Event("monde:repaint"));
    }, () => {
      swapping = false;
      swapFailed = performance.now();
    });
  }

  Maps.define({
    id: "saloon",
    sceneToastTable,
    name: "Le Saloon",
    indoor: true,
    art: {
      lustre: "/assets/monde/saloon/lustre.webp?v=1",
      roue: "/assets/monde/saloon/roue.webp?v=2",
      wanted: "/assets/monde/armadillo/wanted.webp?v=1",
    },
    spawn: FROM_RIGHT,
    // Où armaville pose qui entre : par les battants du bas, à droite de la salle ; par le balcon, sur la galerie.
    fromBas: FROM_RIGHT,
    fromHaut: { x: P(1000), y: P(GAL.back + 6), d: 1 },
    surfaces,
    climbs: [STAIR, ZONE],
    walls: [P(FOOT_X - 10), W - 14],
    keys: stairKeys,
    peopleOrder,
    afterPerson,
    depth: (y, body) => easedScale(body),
    bar: BAR,
    exits: [
      // Le bord droit de la salle : la rue du centre d'Armadillo.
      { side: "right", to: CENTRE, get spawn() { return Maps[CENTRE]?.returns?.bas; }, when: (body) => body.aisle && !body.hop && laneOf(body) >= P(EXIT_LANE) },
      // La porte du milieu, sur la galerie : le haut du centre d'Armadillo.
      { side: "top", x1: P(DOOR.x1), x2: P(DOOR.x2), y: P(DOOR.back + 1), to: CENTRE, get spawn() { return Maps[CENTRE]?.returns?.haut; }, maskUp: true, when: (body) => body.aisle },
    ],
    paintSky() {},
    paintBack,
    animate,
    animateFront,
    onShare,
    shared,
  });
  // Les images, relues à chaque chargement : le saloon de l'année ou celui de Noël, selon la saison du moment.
  Object.defineProperty(Maps.saloon, "art", {
    enumerable: true,
    configurable: true,
    get: () => ({
      ...Object.fromEntries(LAYERS.map((key) => [key, SRC[key][wantNoel() ? 1 : 0]])),
      lustre: "/assets/monde/saloon/lustre.webp?v=1",
      roue: "/assets/monde/saloon/roue.webp?v=2",
      wanted: "/assets/monde/armadillo/wanted.webp?v=1",
    }),
  });
})();
