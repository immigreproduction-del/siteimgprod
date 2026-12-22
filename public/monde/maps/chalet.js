/* L'intérieur du chalet, en haut du télésiège : on y entre par la porte du chalet de la Station (↓ devant elle), et l'on
   en ressort par la porte de gauche (↑ contre elle, ou en fonçant vers la gauche).
   Le décor est une illustration (assets/monde/chalet/salle.webp) : ses vitres sont découpées, le vrai ciel et la
   montagne enneigée passent derrière, à l'heure réelle (WorldSky). Ce qui bouge en a été découpé (objets.webp : le
   lustre roue, les deux suspensions, la luge, les skis, les raquettes, les pommes de pin des guirlandes) et le fond
   repeint derrière. devant.webp garde, objet par objet, ce qui repasse devant qui est derrière : la table, les deux
   bancs, le comptoir et ses plats, la rambarde de la mezzanine, les côtés de l'escalier, le tambour, le pouf, le
   coussin (COVERS : un détourage et un pied chacun ; le fauteuil n'en a pas, on s'assoit devant lui).
   Deux niveaux en 2,5D, comme au saloon (physics.js, zone walk auto) : ← / → de côté, ↑ / ↓ en profondeur.
   - En bas : la porte, le portemanteau, le comptoir « coin bouffe » (fondue, raclette, charcuterie, patates, marmite,
     chocolats), la table de ferme collée au comptoir et ses deux bancs en long ; sous la mezzanine, le fauteuil sous la
     fenêtre, le phonographe sur son meuble, le tas de bûches ; au milieu, le coin salon sur sa peau de mouton (le
     tambour qui sert de table basse, sa lanterne, ses livres, sa tasse ; le pouf ; le coussin) : on passe derrière.
   - En haut, la mezzanine : le canapé, la table basse et sa lampe, la fenêtre, les bois de cerf, la cheminée.
   - L'escalier, à droite : ↑ / ↓ marche après marche, sans rien d'automatique ; ← / → s'arrêtent à la rampe et au
     poteau. On y entre par ↑ au pied, ou par ↓ au palier (ailleurs sur la mezzanine, ↓ ne fait rien : la rambarde).
   Ce qui sert (la flèche jaune le dit) :
   - ↑ contre le comptoir (de chaque côté de la table) : la carte du chalet (map.bar, menu « chalet » : fondue, raclette, tartiflette, croûte au
     fromage, tarte aux myrtilles, chocolat chaud, vin chaud, génépi, payés en Kafpoints) ; le serveur y court ;
   - ↑ contre le fond : la porte (on sort), le portemanteau, les chaussures de ski, la lanterne, la fenêtre, le
     fauteuil, le phonographe (le disque suivant), les bûches ; en haut : la fenêtre, la lampe (on l'allume, on
     l'éteint), les bois de cerf, la cheminée (des étincelles), le tableau ;
   - debout sur le comptoir, ↓ : les skis, les raquettes, la luge, la lanterne, l'affiche, les chocolats ; debout sur le
     tambour, ↓ : les livres, la lanterne, la tasse ;
   - s'asseoir (↓) : au bout de chaque banc (devant lui), dans le fauteuil (contre lui), sur le pouf et le coussin
     (devant eux), sur le canapé ; sauter (Espace contre le fond, ou devant un meuble) sur le comptoir, les étagères, la
     table, le tambour, les bûches, la table basse, la tablette de la cheminée.
   - Un coup de tête dans une suspension, une pomme de pin ou la cloche (pendue au-dessus des bûches) : elle se balance
     (ou sonne).
   La vie du lieu, la même chez tout le monde (horloge commune) : le serveur, en bonnet nordique, écharpe et pull de
   montagne (serverDress), racle la raclette et surveille la marmite derrière le comptoir, sert la table par devant,
   monte porter un chocolat sur la mezzanine et revient par derrière le coin salon ; deux clients, chacun sur son banc,
   trempent leur pain dans la fondue et se racontent leur journée (TABLE_TALKS : des répliques qui se répondent),
   une lectrice se chauffe au coin du feu. Le feu crépite (braises, étincelles, lueur sur les murs), le lustre et les
   lampes se balancent, les pommes de pin aussi, la fondue et les tasses fument, le fromage de la raclette coule, la
   bougie vacille, il neige derrière les vitres. Le soir le chalet garde sa lumière ; à minuit (WorldSky.deepNight) la
   salle passe en nuit, le lustre et les suspensions en veilleuse ; la tablée et la lectrice sont parties, et le serveur
   dort derrière son comptoir jusqu'à ce qu'on commande (nightAt).
   Le son : sound.js, ambiance « chalet » (le feu, les couverts, les voix basses, le vent dehors).
   Firefox : pas de shadowBlur ; les lueurs sont des calques faits une fois. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const A = window.Appartakaf;
  const KEY = window.WorldPhysics.KEY;
  const { W } = Maps;
  const { TAU, clamp } = A;

  // La Station : c'est elle qui dit où l'on ressort (fromChalet), devant la porte du chalet.
  const STATION = "station";

  // Les positions sont relevées sur l'illustration (2000 × 1126) puis ramenées à la carte (1280 × 720).
  const K = W / 2000;
  const P = (v) => v * K;
  const span = (x1, x2, y, extra = {}) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...extra });
  const art = () => Maps.chalet?.img || {};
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
  const asleep = (seed, t) => Boolean(window.WorldSky?.asleep?.(`chalet-${seed}`, t));
  // La nuit du chalet (de minuit à 8 h, heure de Paris, sur l'horloge commune) : plus de clients, plus de lectrice ; le
  // serveur dort derrière son comptoir et ne se lève que pour une commande.
  const nightAt = (t) => {
    const h = window.WorldSky?.parisHour?.(t);
    return Number.isFinite(h) && (h >= 23.9 || h < 8);
  };
  const deep = () => window.WorldSky?.deepNight?.() ?? 0;
  const lerpLine = (points, x) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x1, y1] = points[i - 1];
      const [x2, y2] = points[i];
      if (x <= x2) return y1 + (y2 - y1) * clamp((x - x1) / (x2 - x1 || 1), 0, 1);
    }
    return points[points.length - 1][1];
  };

  // ---------- Géométrie ----------
  // Relevée sur l'illustration : le pied de chaque mur et de chaque meuble, là où il touche le plancher.
  // La mezzanine : une bande étroite derrière sa rambarde (on y marche de côté seulement ; top : on y est encore).
  const MEZ = { x1: 1010, x2: 1944, back: 496, front: 497, top: 500 };
  const FRONT = 1112;
  // Le pied de l'escalier : la première marche, entre ses deux poteaux (lane : le sol juste devant elle).
  const FOOT = { x1: 1712, x2: 1830, lane: 858 };
  // Le pied du fond, de gauche à droite : la porte (son seuil), le pilier de pierre, le portemanteau, les chaussures de
  // ski, le comptoir, le mur sous la mezzanine (avec la fenêtre), le fauteuil, le meuble du phonographe, le tas de
  // bûches, le poteau du bas de l'escalier, la première marche, le poteau de droite.
  const BACK = [[20, 912], [160, 912], [162, 892], [200, 892], [202, 886], [264, 886], [266, 898], [384, 898], [386, 880], [1026, 880],
    [1030, 795], [1302, 795], [1304, 845], [1480, 845], [1482, 824], [1576, 824], [1578, 842], [1626, 842], [1628, 880], [1710, 880],
    [1712, 858], [1845, 858], [1847, 908], [1935, 908]];
  // À Noël, le sapin peint tient le côté gauche de l'alcôve sous la mezzanine : on s'arrête à sa droite, devant la
  // fenêtre, et l'on passe devant ses cadeaux (866), jamais dans ses branches.
  const BACK_NOEL = BACK.flatMap((p) => (p[0] === 1030 ? [[1030, 866], [1205, 866], [1207, 795]] : [p]));
  const backLine = () => (noel ? BACK_NOEL : BACK);
  // Les meubles posés dans la salle : on passe derrière (y1) ou devant (y2), jamais dedans. La table et ses bancs sont
  // collés au comptoir : on ne passe que devant eux (et l'on commande de chaque côté). Le coin salon est au milieu : on
  // passe derrière le tambour et le pouf, entre eux et le fauteuil.
  const COLS = [
    { id: "tablee", x1: 432, x2: 916, y1: 880, y2: 1046 },
    { id: "salon", x1: 1066, x2: 1508, y1: 968, y2: 1022 },
  ];
  const onMezz = (x, lane) => lane <= MEZ.top && x >= MEZ.x1 - 1 && x <= MEZ.x2 + 1;
  function backAt(x, lane) {
    if (onMezz(x, lane)) return MEZ.back;
    // Au pied de l'escalier, ↑ avance jusque sur la première marche (l'escalier prend la suite, STAIR).
    if (x >= FOOT.x1 && x <= FOOT.x2) return FOOT.lane - 5;
    let y = lerpLine(backLine(), x);
    for (const f of COLS) if (x >= f.x1 && x <= f.x2 && lane > f.y1 && lane <= f.y2 + 2) y = Math.max(y, f.y2);
    return y;
  }

  // La taille : à l'échelle des meubles (la tête dépasse du comptoir, on passe sous les lampes). La mezzanine est à la
  // profondeur du mur du fond ; l'escalier monte de l'une à l'autre ; devant, on grandit un peu. (Un cran plus petits
  // qu'avant, -12 % partout : 1,25 / 1,32 / 1,75, les persos prenaient trop de place.)
  const MEZ_SIZE = 1.1;
  const WALL_SIZE = 1.16;
  const NEAR_SIZE = 1.54;
  function scaleAt(lane) {
    if (lane <= 503) return MEZ_SIZE;
    if (lane <= 795) return mix(MEZ_SIZE, WALL_SIZE, (lane - 503) / 292);
    return mix(WALL_SIZE, NEAR_SIZE, clamp((lane - 795) / (FRONT - 795), 0, 1));
  }
  // La profondeur où l'on est : celle de l'allée, celle de la surface sous les pieds, et en l'air celle d'où l'on a sauté.
  const laneOf = (body) => (body.hop ? body.lane : body.y);
  const seenLane = new WeakMap();
  // Le siège de qui est assis. Un autre joueur arrive avec sa place seulement (pas son siège, et encore marqué dans
  // l'allée) : on retrouve le siège sous lui, sinon le meuble repasserait devant lui comme s'il était au sol derrière.
  function seatOf(body) {
    if (!body.sit) return null;
    if (SEATS.includes(body.ground)) return body.ground;
    return SEATS.find((s) => Math.abs(s.y1 - body.y) < 3 && body.x >= s.x1 - 3 && body.x <= s.x2 + 3) || null;
  }
  function depthLane(body) {
    let lane;
    const seat = seatOf(body);
    if (seat) lane = seat.lane;
    else if (body.aisle) lane = laneOf(body) / K;
    else if (body.ground) lane = body.ground.lane ?? body.ground.y1 / K;
    if (!Number.isFinite(lane)) lane = seenLane.get(body) ?? lerpLine(backLine(), body.x / K);
    seenLane.set(body, lane);
    return lane;
  }
  // Assis (ou debout sur un meuble), la taille suit la profondeur du siège (size), pas celle qui décide qui passe devant.
  const sizeLane = (body) => seatOf(body)?.size || (!body.aisle && body.ground?.size) || depthLane(body);
  const bodyScale = (body) => scaleAt(sizeLane(body));
  // Un changement de profondeur (poser le pied sur un meuble) se fait en douceur.
  const shown = new WeakMap();
  function easedScale(body) {
    const size = bodyScale(body);
    const clock = performance.now();
    const last = shown.get(body);
    const value = last ? last.size + (size - last.size) * (1 - Math.exp(-(clock - last.at) / 70)) : size;
    shown.set(body, { size: value, at: clock });
    return value;
  }

  // Le sol solide du fond, coupé sous les meubles : en sautant devant eux, on retombe sur eux (ou devant), pas sur le
  // mur du fond (derrière le coin salon, la salle reprend pied à la profondeur d'où l'on a sauté : fallBack).
  const WALLED = COLS;
  function pieces() {
    const out = [];
    for (let i = 1; i < BACK.length; i += 1) {
      const [a, b] = [BACK[i - 1], BACK[i]];
      const cuts = [a[0], ...WALLED.flatMap((c) => [c.x1, c.x2]).filter((x) => x > a[0] && x < b[0]), b[0]].sort((u, v) => u - v);
      for (let j = 1; j < cuts.length; j += 1) {
        const [u, v] = [cuts[j - 1], cuts[j]];
        if (WALLED.some((c) => (u + v) / 2 >= c.x1 && (u + v) / 2 <= c.x2)) continue;
        out.push({ x1: P(u), x2: P(v), y1: P(lerpLine(BACK, u)), y2: P(lerpLine(BACK, v)), solid: true });
      }
    }
    return out;
  }
  const footSurfaces = COLS.map((c) => span(c.x1, c.x2, c.y2, { hold: true }));
  const floors = [...pieces(), ...footSurfaces];

  // L'escalier : on le monte et on le descend soi-même (↑ / ↓), marche après marche, et ← / → ne vont que d'un bout à
  // l'autre de la marche où l'on est : la rampe à gauche, le mur et le poteau à droite, on ne les traverse pas.
  // Les deux bouts de chaque marche, relevés sur l'illustration (profondeur, x) : en bas, elles vont de la rampe au
  // poteau de droite ; en haut, elles s'élargissent jusqu'au mur, sous le palier.
  // Au-dessus de la dernière marche (527), il n'y a que le mur : on monte sur la mezzanine en glissant vers la gauche,
  // derrière le poteau du haut ; la mezzanine s'arrête juste avant lui (MEZ_END), pour qu'on n'y reste pas caché.
  const MEZ_END = 1812;
  // RAIL_LEFT : le pied de la rampe sur chaque marche. On marche à une bonne largeur de corps à droite de la rampe
  // (STEP_LEFT), jamais contre ses barreaux ni le poteau du bas : sinon ils nous coupent en deux.
  const RAIL_LEFT = [[501, 1806], [527, 1848], [567, 1822], [606, 1796], [650, 1770], [692, 1745], [737, 1716], [784, 1692], [833, 1668], [856, 1668]];
  const STEP_LEFT = [[501, 1780], [527, 1926], [567, 1868], [606, 1842], [650, 1816], [692, 1791], [737, 1762], [784, 1738], [833, 1714], [856, 1714]];
  const STEP_RIGHT = [[501, MEZ_END], [527, 1935], [567, 1925], [606, 1905], [650, 1872], [692, 1818], [856, 1812]];
  const stepEdge = (points, lane) => {
    for (let i = 1; i < points.length; i += 1) {
      const [l1, x1] = points[i - 1];
      const [l2, x2] = points[i];
      if (lane <= l2) return mix(x1, x2, clamp((lane - l1) / (l2 - l1), 0, 1));
    }
    return points[points.length - 1][1];
  };
  // Le milieu des marches (le serveur y passe).
  const stairX = (lane) => (stepEdge(STEP_LEFT, lane) + stepEdge(STEP_RIGHT, lane)) / 2;
  // L'escalier commence juste derrière le sol du pied (FOOT.lane) : ↑ y entre (backAt laisse avancer jusque-là), ↓ en
  // ressort et l'on retrouve le sol, quelques pixels plus bas. Il va jusqu'au plancher de la mezzanine, en haut.
  const STAIR = {
    x1: P(1650), x2: P(1945), y1: P(MEZ.back), y2: P(FOOT.lane - 3), walk: true, follow: true, floor: {},
    edges: (y) => {
      const v = y / K;
      // Tout en haut, c'est la mezzanine : on y marche de côté, et l'on sort de l'escalier par la gauche.
      if (v <= MEZ.top) return [P(MEZ.x1), P(MEZ_END)];
      return [P(stepEdge(STEP_LEFT, v)), P(stepEdge(STEP_RIGHT, v))];
    },
    scale: (y) => scaleAt(y / K),
  };

  const ZONE = {
    x1: P(22), x2: P(1935), y1: P(MEZ.back), y2: P(FRONT), walk: true, auto: true, stay: true, fallBack: true, floors,
    back: (x, y) => P(backAt(x / K, y === undefined ? 9999 : y / K)),
    catchY: (x, y) => P(backAt(x / K, y / K)),
    // ↑ contre le fond sert aux objets, au comptoir, à la porte et au pied de l'escalier : là, pas de saut.
    upLeap: (x, y) => !upUse(x / K, y / K),
    scale: (y) => scaleAt(y / K),
  };

  // ---------- Où l'on se pose ----------
  // lane : la profondeur de qui se tient dessus (la taille, et qui repasse devant qui).
  const atLane = (lane, ...list) => list.forEach((s) => { s.lane = lane; });
  // Les bancs sont en long : deux places sur chacun. Devant, au bout du banc ; au fond, contre le comptoir, plus petit et
  // derrière qui est assis devant. Le jour, les deux clients tiennent les places du fond : ils les laissent à qui s'y
  // assoit. Assis, on passe devant le banc et le bord de la table. size : la profondeur du siège (la taille) ; place : où
  // attend son plat, sur la table (le milieu de son assiette peinte).
  const LANE = { bench: 1032, table: 1034, counter: 881, mezz: MEZ.front };
  const benchFront = [
    span(470, 518, 945, { seat: true, size: 985, place: [604, 919], face: 1, stand: [null, 1052] }),
    span(822, 870, 945, { seat: true, size: 985, place: [746, 919], face: -1, stand: [null, 1052] }),
  ];
  const benchBack = [
    span(506, 522, 884, { seat: true, size: 925, place: [610, 829], face: 1, stand: [null, 896] }),
    span(818, 834, 884, { seat: true, size: 925, place: [731, 830], face: -1, stand: [null, 896] }),
  ];
  const benchSeats = [...benchFront, ...benchBack];
  // Le fauteuil, sous la fenêtre (assis, on est devant lui, les jambes qui pendent) ; le pouf et le coussin du coin salon.
  const armchair = span(1372, 1418, 792, { seat: true, size: 830, stand: [null, 852] });
  const pouf = span(1396, 1450, 914, { seat: true, size: 975, stand: [null, 1030] });
  const cushion = span(1112, 1160, 972, { seat: true, size: 1000, stand: [null, 1030] });
  const sofa = span(1188, 1300, 432, { seat: true });
  // En haut, on ne s'assoit que sur le canapé (↓ devant lui) : pas sur la rambarde.
  const SEATS = [...benchSeats, armchair, pouf, cushion, sofa];
  const counterTop = span(310, 1000, 732, { keep: true });
  const shelves = [span(340, 692, 548), span(334, 698, 458)];
  const tableTop = span(560, 798, 884, { size: 905 });
  const drumTop = span(1136, 1326, 904, { size: 950, keep: true });
  const logsTop = span(1584, 1634, 700);
  const sideTable = span(1372, 1508, 424);
  const mantel = span(1568, 1836, 283);
  // Le dessus des deux suspensions (leur abat-jour) : on peut s'y poser, et sauter dessus (le secret de la veillée).
  const lampTops = { lampe1: span(232, 334, 363, { keep: true }), lampe2: span(424, 494, 428, { keep: true }) };
  const mezzFloor = span(MEZ.x1, MEZ.x2, MEZ.back + 1);
  atLane(LANE.bench, ...benchFront);
  atLane(LANE.bench - 0.5, ...benchBack);
  atLane(LANE.table, tableTop);
  atLane(LANE.counter, counterTop, ...shelves, lampTops.lampe1, lampTops.lampe2);
  atLane(843, armchair, logsTop);
  atLane(999, pouf);
  atLane(997, drumTop);
  atLane(1017, cushion);
  atLane(LANE.mezz, sideTable, mezzFloor);
  // Assis sur le canapé : un cran derrière qui marche sur la mezzanine, pour que le devant du canapé ne cache que lui.
  atLane(LANE.mezz - 0.5, sofa);
  atLane(MEZ.back, mantel);
  const surfaces = [...floors, mezzFloor, ...SEATS, counterTop, ...shelves, tableTop, drumTop, logsTop, sideTable, mantel, lampTops.lampe1, lampTops.lampe2];

  // ---------- Le comptoir, la porte, les objets du fond ----------
  // On commande contre le comptoir, de chaque côté de la table (devant elle, c'est la table, pas le comptoir).
  const COUNTER = { x1: 386, x2: 1026 };
  const atCounterXY = (x, lane) => x >= COUNTER.x1 && x <= COUNTER.x2 && lane > 800 && lane <= 900 && lane <= backAt(x, lane) + 1.5;
  const atCounter = (body) => body.aisle && !body.hop && !body.sit && atCounterXY(body.x / K, laneOf(body) / K);
  const BAR = {
    x1: P(COUNTER.x1), x2: P(COUNTER.x2), top: P(736), tap: P(640), slide: [P(330), P(1000)], menu: "chalet",
    reach: (body) => atCounter(body),
    up: (body) => atCounter(body),
  };
  const DOOR = { x1: 30, x2: 170 };
  const atDoorXY = (x, lane) => x >= DOOR.x1 && x <= DOOR.x2 && lane <= 915;
  const atFootXY = (x, lane) => x >= FOOT.x1 && x <= FOOT.x2 && lane >= FOOT.lane - 8 && lane <= FOOT.lane + 6;

  // ↑ contre le fond : par étage (le sol, la mezzanine).
  const SPOTS = [
    { id: "portemanteau", level: "floor", x1: 180, x2: 300, lines: ["Un bonnet à pompon. Il a déjà une tête, merci.", "L'écharpe sent la fondue.", "Une veste. Dans la poche, un forfait périmé.", "Tout est mouillé. Il neige, dehors."] },
    { id: "chaussures", level: "floor", x1: 300, x2: 392, lines: ["Pointure 46. Pas la tienne.", "Des chaussures de ski. Personne ne marche bien avec.", "Encore de la neige dedans."] },
    { id: "lanterne-g", level: "floor", x1: 1030, x2: 1100, lines: ["Une vraie flamme. Ne souffle pas.", "Elle fume un peu. C'est l'ambiance.", "Une lanterne. Le chalet n'a pas l'électricité. Si, en fait."] },
    { id: "fenetre", level: "floor", x1: 1100, x2: 1304 },
    { id: "fauteuil", level: "floor", x1: 1304, x2: 1480, lines: ["Le fauteuil du patron. Il le sait, que tu es là ?", "La lanterne au-dessus tremble quand la porte s'ouvre.", "Un plaid, une peau de mouton, un coussin. Il manque une sieste."] },
    { id: "phono", level: "floor", x1: 1480, x2: 1578 },
    { id: "buches", level: "floor", x1: 1578, x2: 1628 },
    { id: "fenetre-haut", level: "mezz", x1: 1190, x2: 1372 },
    { id: "lampe", level: "mezz", x1: 1372, x2: 1462 },
    { id: "cerf", level: "mezz", x1: 1462, x2: 1600, lines: ["Il te regarde. Il regarde tout le monde.", "Ses bois servent de portemanteau, parfois.", "Il s'appelle Gérard. Personne ne sait pourquoi."] },
    { id: "cheminee", level: "mezz", x1: 1600, x2: 1770 },
    { id: "tableau", level: "mezz", x1: 1850, x2: 1944, lines: ["Les Kafmontagnes. On est dedans.", "Un sommet, au coucher du soleil. Le peintre avait froid.", "Il penche. Le chalet aussi."] },
  ];
  function spotFor(x, lane) {
    if (lane > backAt(x, lane) + 1.5) return null;
    const level = lane <= MEZ.top ? "mezz" : "floor";
    return SPOTS.find((s) => s.level === level && x >= s.x1 && x < s.x2) || null;
  }
  const spotAt = (body) => (body.aisle && !body.hop ? spotFor(body.x / K, laneOf(body) / K) : null);
  const upUse = (x, lane) => Boolean(spotFor(x, lane)) || atCounterXY(x, lane) || atDoorXY(x, lane) || atFootXY(x, lane) || (lane <= MEZ.top && x >= LANDING);

  // Debout sur le comptoir, ↓ : ce qui est accroché au-dessus, ou ce qui est posé sous les pieds.
  const ON_COUNTER = [
    { id: "skis", x1: 310, x2: 476, lines: ["Des skis en bois. Ils ont connu la guerre. Une bataille de boules de neige.", "Croisés. Comme les doigts du moniteur.", "Fartés en 1974."] },
    { id: "raquettes", x1: 476, x2: 606, lines: ["Des raquettes. Pour marcher sur la neige sans y entrer.", "Elles servent aussi au tennis. Non.", "Le cordage tient. Ça te rassure ?"] },
    { id: "luge", x1: 606, x2: 742, lines: ["La luge du patron. Elle a gagné une course. Contre un sapin.", "Vroum. Elle ne bouge pas. Elle est clouée.", "Des patins rouges. Pas de freins."] },
    { id: "lanterne", x1: 742, x2: 838, lines: ["La lanterne de secours. Pour quand le feu s'éteint.", "Elle chauffe la main.", "Ne la décroche pas, elle est ancienne. Comme le serveur."] },
    { id: "affiche", x1: 838, x2: 950, lines: ["Un skieur. Il a l'air de savoir ce qu'il fait.", "« Venez skier ». On est venus. On mange.", "L'affiche est plus vieille que la piste."] },
    { id: "chocolats", x1: 950, x2: 1000, lines: ["Pas touche, c'est pour la mezzanine.", "La chantilly fond. Comme ta dignité, debout sur un comptoir.", "Deux chocolats. Pour quelqu'un d'autre."] },
  ];
  const onCounter = (body) => (body.ground === counterTop && !body.sit ? ON_COUNTER.find((o) => body.x / K >= o.x1 && body.x / K < o.x2) || null : null);
  // Debout sur le tambour, ↓ : ce qui est posé dessus.
  const ON_DRUM = [
    { id: "livres", x1: 1100, x2: 1212, lines: ["Deux livres. « La fondue pour les nuls », tome 2.", "Un roman de montagne. Tout le monde meurt de froid à la fin.", "Les pages sentent le feu de bois."] },
    { id: "lanterne-salon", x1: 1212, x2: 1274, lines: ["Elle chauffe les chevilles. Pas le reste.", "Une lanterne posée sur un tambour. Le chalet a des idées.", "Ne la renverse pas. La peau de mouton n'aimerait pas."] },
    { id: "tasse", x1: 1274, x2: 1360, lines: ["Un vin chaud. Froid, maintenant.", "Une tasse avec une fleur. Elle n'est à personne. Tout le monde dit ça.", "Il reste un fond. Tu n'y touches pas."] },
  ];
  const onDrum = (body) => (body.ground === drumTop && !body.sit ? ON_DRUM.find((o) => body.x / K >= o.x1 && body.x / K < o.x2) || null : null);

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
  const FIRE = "255, 140, 50";
  const SNOW = "236, 244, 255";

  const bubbles = A.bubbles();
  const say = (key, x, y, text, t, extra) => bubbles.say(key, P(x), P(y), text, t, extra);

  // Un objet découpé (objets.webp), à sa place, tourné autour de son point d'accroche.
  const META = {
    lustre: { x: 780.24, y: 0, w: 387.43, h: 303.59, sx: 0, sy: 0, sw: 647, sh: 507, pivot: [972, 0] },
    lampe1: { x: 206.59, y: 0, w: 156.89, h: 449.7, sx: 651, sy: 0, sw: 262, sh: 751, pivot: [284, 0] },
    // La petite suspension pend à sa chaîne (drawChain), accrochée sous la poutre : elle tourne autour de ce crochet.
    lampe2: { x: 398.8, y: 390.42, w: 116.77, h: 102.99, sx: 917, sy: 0, sw: 195, sh: 172, pivot: [458, 212], chain: 394 },
    luge: { x: 624.55, y: 234.73, w: 113.17, h: 186.83, sx: 1116, sy: 0, sw: 189, sh: 312, pivot: [680, 240] },
    skis: { x: 336.53, y: 274.25, w: 138.92, h: 187.43, sx: 0, sy: 755, sw: 232, sh: 313, pivot: [405, 366] },
    raquettes: { x: 478.44, y: 290.42, w: 125.15, h: 143.11, sx: 236, sy: 755, sw: 209, sh: 239, pivot: [541, 296] },
  };
  const CONES = [
    [301.8, 188.62, 36.53, 52.69, 449, 755, 61, 88, 320, 197], [348.5, 218.56, 37.13, 52.69, 514, 755, 62, 88, 367, 226],
    [395.21, 236.53, 37.13, 52.69, 580, 755, 62, 88, 414, 242], [448.5, 241.32, 37.13, 53.29, 646, 755, 62, 89, 467, 247],
    [499.4, 235.33, 37.13, 53.29, 712, 755, 62, 89, 518, 244], [544.31, 218.56, 37.13, 52.69, 778, 755, 62, 88, 563, 229],
    [599.4, 191.62, 37.13, 52.69, 844, 755, 62, 88, 618, 200],
  ].map(([x, y, w, h, sx, sy, sw, sh, px, py], i) => ({ id: `pomme${i}`, x, y, w, h, sx, sy, sw, sh, pivot: [px, py] }));
  function drawCut(c, m, angle, image = art().objets) {
    if (!image) return;
    const [px, py] = m.pivot;
    c.save();
    c.translate(px, py);
    c.rotate(angle);
    if (m.chain) drawChain(c, m.chain - py);
    c.drawImage(image, m.sx, m.sy, m.sw, m.sh, m.x - px, m.y - py, m.w, m.h);
    c.restore();
  }
  // Une chaîne de fer qui descend du crochet (0, 0) jusqu'à len : des maillons tour à tour de face et de profil.
  function drawChain(c, len) {
    c.save();
    c.lineJoin = "round";
    c.strokeStyle = "#1a0f0a";
    // Le crochet, planté dans la poutre.
    c.fillStyle = "#3b2b24";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-4, -5, 8, 6, 2);
    c.fill();
    c.stroke();
    for (let y = 0, i = 0; y < len - 3; y += 6.5, i += 1) {
      c.beginPath();
      if (i % 2 === 0) c.ellipse(0, y + 4, 3.1, 4.8, 0, 0, TAU);
      else {
        c.roundRect(-1.3, y, 2.6, 8.5, 1.3);
        c.fillStyle = "#5a4236";
        c.fill();
      }
      c.lineWidth = 2;
      c.stroke();
      if (i % 2 === 0) {
        // Le reflet du fer, sur le maillon de face.
        c.strokeStyle = "#6e5244";
        c.lineWidth = 1.2;
        c.stroke();
        c.strokeStyle = "#1a0f0a";
      }
    }
    c.restore();
  }

  // Ce qui se balance : chaque objet a son élan (un coup reçu à l'instant at, de force power), qui s'amortit.
  const swings = new Map();
  const bump = (id, t, power = 1) => {
    const s = swings.get(id);
    if (s && t - s.at < 0.4) return;
    swings.set(id, { at: t, power });
  };
  function swingOf(id, t, rest, freq = 2.4, damp = 0.9) {
    const s = swings.get(id);
    if (!s) return rest;
    const age = t - s.at;
    if (age < 0 || age > 8) return rest;
    return rest + s.power * Math.sin(age * freq * TAU / 2) * Math.exp(-age * damp);
  }

  // ---------- Les personnages du lieu ----------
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
  // Le serveur : bonnet nordique, écharpe et pull de montagne (serverDress). Les clients : deux à la fondue, une lectrice au coin du feu.
  // Pas de sac à dos ni d'ailes pour le serveur (art.js en donne parfois aux PNJ) : il est en service.
  const SERVER = npc("serveur", "Le serveur", { c: 7, e: 0, h: 0, p: 2, bs: 0, ai: 0, dress: (ctx, st, H, col) => serverDress(ctx, st, H, col) });
  const EATER_L = npc("client1", "Un skieur", { c: 3, e: 1, h: 3, p: 0 }, true);
  const EATER_R = npc("client2", "Une skieuse", { c: 8, e: 2, h: 0, p: 7 }, true);
  const READER = npc("lectrice", "La lectrice", { c: 5, e: 2, h: 0, p: 4 }, true);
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
  // La tenue du serveur, dessinée dans le dessin même du Haricot (parts.js appelle look.dress juste avant le chapeau,
  // dans le repère du corps : elle suit ses pas, ses sauts, son sommeil). Unités du dessin : les pieds en 0, tourné à droite.
  const WOOL = "#f4efe6";
  const RED = "#c8262e";
  const BLUE = "#2f6fb4";
  function beanShape(ctx) {
    ctx.beginPath();
    ctx.moveTo(1, -56);
    ctx.bezierCurveTo(11, -56, 15, -46, 13.5, -34);
    ctx.bezierCurveTo(12.5, -22, 15, -9, 1, -9);
    ctx.bezierCurveTo(-12, -9, -13, -20, -12.5, -32);
    ctx.bezierCurveTo(-12, -47, -8, -56, 1, -56);
    ctx.closePath();
  }
  const ink = (ctx, w) => { ctx.lineWidth = w; ctx.strokeStyle = Ink.INK; ctx.stroke(); };
  // Une tenue de montagne (o : ses couleurs) : un pull à bande nordique ou une doudoune matelassée (coat), l'écharpe
  // rayée, le bonnet à revers et à pompon (flap : le cache-oreille tressé). Le serveur a la sienne ; les invités de la
  // veillée chacun la leur.
  function mountainDress(o) {
    let light = null;
    let dark = null;
    return (ctx, s) => {
    light ||= o.hatLight || window.WorldArt?.shade?.(o.hat, 0.3) || o.hat;
    dark ||= o.hatDark || window.WorldArt?.shade?.(o.hat, -0.35) || o.hat;
    const t = s.t || 0;
    const run = clamp(s.speed || 0, 0, 1.5);
    const asleepNow = s.pose === "sleep";
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Le pull : une bande nordique crème et ses losanges rouges, autour du ventre.
    ctx.save();
    beanShape(ctx);
    ctx.clip();
    if (o.coat) {
      // La doudoune : des boudins matelassés, la fermeture éclair, un reflet.
      ctx.fillStyle = o.coat;
      ctx.fillRect(-16, -29, 34, 21);
      ctx.strokeStyle = "rgba(20, 12, 30, .35)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (const y of [-23, -17, -11.5]) {
        ctx.moveTo(-16, y);
        ctx.quadraticCurveTo(1, y + 1.6, 18, y);
      }
      ctx.moveTo(2.5, -27);
      ctx.lineTo(2.5, -8);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, .22)";
      ctx.beginPath();
      ctx.ellipse(-6, -20, 4, 1.6, -0.1, 0, TAU);
      ctx.ellipse(-6, -14.2, 3.4, 1.3, -0.1, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = o.band || o.wool;
    if (!o.coat) ctx.fillRect(-16, -22.5, 34, 6);
    ctx.fillStyle = o.motif || o.hat;
    for (let x = -14; x <= 16 && !o.coat; x += 4.2) {
      ctx.beginPath();
      ctx.moveTo(x, -21.6);
      ctx.lineTo(x + 1.7, -19.5);
      ctx.lineTo(x, -17.4);
      ctx.lineTo(x - 1.7, -19.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "rgba(42, 20, 12, .4)";
    if (!o.coat) {
      ctx.fillRect(-16, -22.9, 34, 0.8);
      ctx.fillRect(-16, -16.9, 34, 0.8);
    }
    ctx.restore();

    // L'écharpe : deux tours au cou, rayés bleu et blanc, le nœud sur le devant et deux pans qui pendent (et volent
    // derrière lui quand il court).
    const flow = -run * 5.5 + Math.sin(t * 7) * run * 1.4 + Math.sin(t * 1.7) * 0.5;
    const tail = (x0, y0, len, w, lean, phase) => {
      const tip = x0 + lean + flow * (0.8 + phase * 0.3);
      const mid = x0 + (lean + flow * 0.5) * 0.5 + Math.sin(t * 6 + phase) * run * 0.8;
      const y1 = y0 + len - Math.abs(flow) * 0.6;
      ctx.beginPath();
      ctx.moveTo(x0 - w / 2, y0);
      ctx.quadraticCurveTo(mid - w / 2, (y0 + y1) / 2, tip - w / 2, y1);
      ctx.lineTo(tip + w / 2, y1);
      ctx.quadraticCurveTo(mid + w / 2, (y0 + y1) / 2, x0 + w / 2, y0);
      ctx.closePath();
      ctx.fillStyle = o.scarf;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = o.wool;
      for (let k = 0.28; k < 1; k += 0.32) ctx.fillRect(Math.min(x0, tip) - 6, mix(y0, y1, k), Math.abs(tip - x0) + 12, 1.6);
      ctx.restore();
      ink(ctx, 1.1);
      // La frange.
      ctx.strokeStyle = o.wool;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const fx0 = tip - w / 2 + (i + 0.5) * w / 4;
        ctx.moveTo(fx0, y1);
        ctx.lineTo(fx0 + flow * 0.15, y1 + 2.2);
      }
      ctx.stroke();
    };
    tail(5.5, -27, asleepNow ? 9 : 13, 4.6, -1.2, 0);
    // Le tour du cou.
    const collar = () => {
      ctx.beginPath();
      ctx.moveTo(-13.6, -32.6);
      ctx.quadraticCurveTo(0.5, -27.4, 15.2, -32.8);
      ctx.lineTo(14.8, -25.6);
      ctx.quadraticCurveTo(0.5, -20.6, -13.2, -25.8);
      ctx.closePath();
    };
    collar();
    ctx.fillStyle = o.scarf;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = o.wool;
    for (let x = -12; x < 16; x += 5.2) {
      ctx.beginPath();
      ctx.moveTo(x, -34);
      ctx.lineTo(x + 2, -34);
      ctx.lineTo(x + 3, -20);
      ctx.lineTo(x + 1, -20);
      ctx.closePath();
      ctx.fill();
    }
    // Le pli du deuxième tour.
    ctx.strokeStyle = "rgba(20, 40, 80, .55)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-13.4, -29.2);
    ctx.quadraticCurveTo(0.5, -24.2, 15, -29.4);
    ctx.stroke();
    ctx.restore();
    collar();
    ink(ctx, 1.3);
    tail(9.6, -26.4, asleepNow ? 7 : 10.5, 4.2, 1.4, 1.3);
    // Le nœud.
    ctx.beginPath();
    ctx.ellipse(8, -27.4, 3.4, 2.8, -0.2, 0, TAU);
    ctx.fillStyle = o.scarf;
    ctx.fill();
    ink(ctx, 1.1);
    ctx.fillStyle = o.wool;
    ctx.fillRect(7, -29, 1.4, 3.2);

    // Le bonnet : de la laine rouge à motif, un revers crème torsadé, un gros pompon, et un cache-oreille tressé derrière.
    const nod = asleepNow ? 0 : Math.sin(t * 2.2) * 0.4;
    // Le cache-oreille, derrière la tête, et sa tresse qui se balance.
    const swing = Math.sin(t * 3.1) * (0.6 + run * 1.6) - flow * 0.3;
    if (o.flap) {
    ctx.beginPath();
    ctx.moveTo(-12.4, -52);
    ctx.quadraticCurveTo(-14.6, -45, -11.4, -41.4);
    ctx.quadraticCurveTo(-8, -40.8, -7.4, -44);
    ctx.lineTo(-7.6, -52);
    ctx.closePath();
    ctx.fillStyle = o.hat;
    ctx.fill();
    ink(ctx, 1.1);
    ctx.strokeStyle = "#e9dcc4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -41.4);
    ctx.quadraticCurveTo(-10.4 + swing * 0.5, -37, -10 + swing, -33.2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(90, 60, 40, .6)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const y = -40.4 + i * 1.9;
      const x = -10 + swing * (i / 4);
      ctx.moveTo(x - 0.8, y);
      ctx.lineTo(x + 0.8, y + 0.9);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-10 + swing, -32.4, 1.8, 0, TAU);
    ctx.fillStyle = o.wool;
    ctx.fill();
    ink(ctx, 0.8);
    }
    // La calotte.
    const dome = () => {
      ctx.beginPath();
      ctx.moveTo(-13, -53);
      ctx.bezierCurveTo(-13.6, -64, -6.4, -70.4, 1.6 + nod, -70.6);
      ctx.bezierCurveTo(9.6 + nod, -70.4, 16.2, -64, 15.6, -53);
      ctx.closePath();
    };
    dome();
    const g = ctx.createLinearGradient(-10, -70, 10, -52);
    g.addColorStop(0, light);
    g.addColorStop(0.55, o.hat);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // La bande à motif : des zigzags crème et une rangée de points.
    ctx.strokeStyle = o.wool;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i <= 8; i += 1) {
      const x = -14 + i * 3.8;
      ctx[i ? "lineTo" : "moveTo"](x, i % 2 ? -63.4 : -60.6);
    }
    ctx.stroke();
    ctx.fillStyle = o.wool;
    for (let x = -11; x < 16; x += 3.8) {
      ctx.beginPath();
      ctx.arc(x, -66.6, 0.75, 0, TAU);
      ctx.fill();
    }
    // Les côtes de la laine.
    ctx.strokeStyle = "rgba(90, 10, 20, .3)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let x = -12; x < 16; x += 2.6) {
      ctx.moveTo(x, -58);
      ctx.lineTo(x + (x - 1.5) * 0.08, -54);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .18)";
    ctx.beginPath();
    ctx.ellipse(-5, -64, 3, 4.6, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    dome();
    ink(ctx, 1.3);
    // Le revers, torsadé.
    const cuff = () => {
      ctx.beginPath();
      ctx.moveTo(-13.8, -57.6);
      ctx.quadraticCurveTo(1, -60.4, 16.2, -57.6);
      ctx.lineTo(16, -51.4);
      ctx.quadraticCurveTo(1, -54.2, -13.4, -51.2);
      ctx.closePath();
    };
    cuff();
    ctx.fillStyle = o.wool;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(150, 120, 90, .55)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let x = -13; x < 17; x += 3) {
      ctx.moveTo(x, -59);
      ctx.quadraticCurveTo(x + 1.6, -55.6, x, -51);
    }
    ctx.stroke();
    ctx.restore();
    cuff();
    ink(ctx, 1.2);
    // Le pompon : une boule de laine qui rebondit à chaque pas.
    const bob = run * Math.abs(Math.sin(t * 9)) * 1.4;
    const px = 1.8 + nod * 1.4 - flow * 0.12;
    const py = -73.2 - bob;
    ctx.fillStyle = o.pom || o.wool;
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = i / 9 * TAU;
      ctx.arc(px + Math.cos(a) * 3.6, py + Math.sin(a) * 3.4, 2.2, 0, TAU);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 4.6, 0, TAU);
    ctx.fill();
    ink(ctx, 1);
    ctx.fillStyle = "#e3d6bf";
    ctx.beginPath();
    ctx.arc(px + 1.4, py + 1.4, 2, 0, TAU);
    ctx.fill();
    ctx.restore();
    };
  }
  const serverDress = mountainDress({ hat: RED, hatLight: "#f0545a", hatDark: "#8e1a22", scarf: BLUE, wool: WOOL, flap: true });
  function snores(ctx, x, head, s, now) {
    ctx.save();
    ctx.font = `800 15px ${window.WorldArt?.FONT || "sans-serif"}`;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const p = (now / 2400 + i / 3) % 1;
      const size = (0.7 + p * 0.7) * Math.min(1.4, s * 0.7);
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 4) * (1 - p);
      ctx.translate(x + (14 + p * 20 + Math.sin(p * 6 + i) * 4) * s * 0.6, head - (8 + p * 32) * s * 0.6);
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

  // Sa tournée, sur un chemin qui ne traverse aucun meuble : derrière le comptoir (la raclette, la marmite), au bout du
  // comptoir, à droite du banc, devant la table (il sert), devant le coin salon, l'escalier (le milieu des marches), la
  // mezzanine (un chocolat pour le canapé), puis retour par derrière le coin salon, devant le fauteuil.
  // [x, profondeur, attente, nom de l'arrêt, ce qu'il porte en repartant, où il regarde pendant l'arrêt]
  // Derrière le comptoir, il s'arrête là où ce qui est posé dessus est le plus bas : le plateau de charcuterie (à côté de la
  // raclette, qu'il racle), la marmite.
  const STEPS_UP = [833, 784, 737, 692, 650, 606, 567, 527].map((lane) => [Math.round(stairX(lane)), lane]);
  const SERVER_STOPS = [
    [624, 796, 12, "raclette", null, -1], [846, 796, 5, "marmite", "fondue"], [1045, 812, 0, null, "fondue"], [962, 962, 0, null, "fondue"],
    [962, 1068, 0, null, "fondue"], [674, 1068, 7, "table"],
    [962, 1068, 0], [1540, 1068, 0], [1602, 900, 0, null, "chocolat-chalet"], [1752, 862, 0, null, "chocolat-chalet"],
    ...STEPS_UP.map(([x, y]) => [x, y, 0, null, "chocolat-chalet"]),
    [1796, MEZ.front, 0, null, "chocolat-chalet"], [1200, MEZ.front, 8, "canape"], [1796, MEZ.front, 0],
    ...STEPS_UP.slice().reverse().map(([x, y]) => [x, y, 0]),
    [1752, 862, 0], [1602, 900, 0], [1050, 900, 0], [1045, 812, 0], [1040, 796, 0],
  ];
  // Une tournée : des arrêts parcourus à vitesse fixe ; at(local) dit où il en est.
  function route(points, speed) {
    const legs = points.map(([x, y, wait = 0, name = null, carry = null, face = 0], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return { x, y, wait, name, carry, face, nx, ny, go: Math.hypot(nx - x, (ny - y) * 1.2) / speed };
    });
    const period = legs.reduce((sum, leg) => sum + leg.wait + leg.go, 0);
    // L'heure de la tournée où il arrive à un arrêt.
    const starts = {};
    legs.reduce((acc, leg) => { if (leg.name && !(leg.name in starts)) starts[leg.name] = acc; return acc + leg.wait + leg.go; }, 0);
    return {
      period,
      startOf: (name) => starts[name] ?? 0,
      at(local) {
        let acc = 0;
        for (const leg of legs) {
          const d = leg.nx > leg.x + 0.5 ? 1 : leg.nx < leg.x - 0.5 ? -1 : 0;
          if (local < acc + leg.wait) return { x: leg.x, y: leg.y, moving: false, d: leg.face || d, stop: leg.name, since: local - acc };
          acc += leg.wait;
          if (local < acc + leg.go) {
            const k = (local - acc) / leg.go;
            return { x: mix(leg.x, leg.nx, k), y: mix(leg.y, leg.ny, k), moving: true, d, stop: null, carry: leg.carry };
          }
          acc += leg.go;
        }
        return { x: legs[0].x, y: legs[0].y, moving: false, d: 1, stop: legs[0].name, since: 0 };
      },
    };
  }
  const SERVER_ROUTE = route(SERVER_STOPS, 105);
  // Personne à table (la nuit, la tablée est partie) : il reste derrière son comptoir, de la raclette à la marmite.
  const COUNTER_ROUTE = route([[624, 796, 14, "raclette", null, -1], [846, 796, 8, "marmite", null, 1]], 70);
  const SERVER_LINES = window.WorldMaps.noel(["Chaud devant !", "Qui a commandé la fondue ? Tout le monde.", "On ne court pas dans un chalet. Sauf moi.", "Le génépi, c'est pour la digestion. Officiellement.", "Attention, ça fond.", "Encore un qui a perdu son pain dans le caquelon."], ["Chaud devant ! Et joyeux Noël !", "Qui a commandé la fondue de Noël ? Tout le monde.", "On ne court pas dans un chalet. Sauf moi. Et le Père Noël.", "Le génépi, c'est pour le réveillon. Officiellement.", "Attention, ça fond. Comme la neige sur ton bonnet.", "Encore un qui a perdu son pain dans le caquelon. Un cadeau pour le fromage."]);
  const SERVER_AT = { raclette: ["Je racle, je racle.", "Raclette pour la 2 !", "Ce fromage a un caractère."], table: ["Et une fondue, une !", "Qui perd son pain paie la tournée.", "Remuez en huit, pas en rond."], canape: ["Un chocolat, au coin du feu.", "Attention, c'est chaud.", "Pas de miettes sur le canapé."] };
  const WAKE_FOR = 40;
  const fx = { order: -99, served: -99, wake: -99, lamp: true, lampAt: -99, sparks: -99, door: -99, bell: -99 };

  // ---------- Ce qu'on fait ----------
  const puffs = [];
  function puff(kind, x, y, t, { n = 1, spread = 10, up = 20, r = 8, life = 1.2, vx = 0, color = null } = {}) {
    for (let i = 0; i < n; i += 1) {
      if (puffs.length > 140) puffs.shift();
      puffs.push({ kind, x: x + (Math.random() - 0.5) * spread, y: y - Math.random() * 6, vx: vx + (Math.random() - 0.5) * 24, vy: -up * (0.6 + Math.random() * 0.6), r: r * (0.7 + Math.random() * 0.6), at: t, life: life * (0.7 + Math.random() * 0.6), color });
    }
  }
  function drawPuffs(c, t, dt) {
    for (let i = puffs.length - 1; i >= 0; i -= 1) {
      const p = puffs[i];
      const age = (t - p.at) / p.life;
      if (age >= 1 || age < 0) { puffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "ember") {
        const curl = Math.sin(t * 8 + p.at * 17 + p.vx);
        p.x += curl * dt * 17;
        const r = p.r * (.47 - age * .28);
        glow(c, p.x, p.y, r * 4, .58 * (1 - age), FIRE);
        c.save();
        c.globalAlpha = 1 - age;
        c.fillStyle = age < .32 ? "#fff2a1" : "#ff9d26";
        c.beginPath();
        c.ellipse(p.x, p.y, r * .68, r * 1.8, .4 * curl, 0, TAU);
        c.fill();
        c.restore();
      } else if (p.kind === "spark") {
        p.vx += Math.sin(t * 7 + i) * 30 * dt;
        c.fillStyle = `rgba(255, ${Math.round(200 - age * 120)}, 80, ${1 - age})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r * (1 - age * 0.6), 0, TAU);
        c.fill();
      } else if (p.kind === "snow") {
        p.vy += 120 * dt;
        c.fillStyle = `rgba(244, 248, 255, ${0.9 * (1 - age)})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
      } else if (p.kind === "note") {
        c.save();
        c.globalAlpha = Math.min(1, (1 - age) * 2);
        c.font = `800 ${Math.round(p.r * 3)}px ${window.WorldArt?.FONT || "sans-serif"}`;
        c.textAlign = "center";
        c.lineWidth = 4;
        c.lineJoin = "round";
        c.strokeStyle = "#2a140c";
        c.strokeText("DING", p.x, p.y);
        c.fillStyle = "#ffd23e";
        c.fillText("DING", p.x, p.y);
        c.restore();
      } else if (p.kind === "heart") {
        // Un cœur qui monte en se balançant, puis s'efface.
        p.vx += Math.sin(t * 2.3 + i) * 8 * dt;
        p.vy *= 1 - dt * 0.3;
        c.save();
        c.globalAlpha = Math.min(1, (1 - age) * 2, age * 6);
        c.translate(p.x, p.y);
        c.rotate(Math.sin(t * 2.2 + p.at * 5) * 0.25);
        window.WorldArt?.heart?.(c, 0, 0, p.r * 2.6);
        c.fillStyle = p.color || ["#ff6b9a", "#ff8fb0", "#ff4d6d"][Math.floor(p.at * 10 + i) % 3];
        c.fill();
        c.lineWidth = 2.2;
        c.lineJoin = "round";
        c.strokeStyle = "#2a140c";
        c.stroke();
        c.restore();
      } else if (p.kind === "music") {
        c.save();
        c.globalAlpha = Math.min(1, (1 - age) * 2, age * 8);
        c.translate(p.x + Math.sin(t * 3 + p.at * 7) * 5, p.y);
        c.rotate(Math.sin(t * 2.4 + p.at) * 0.25);
        c.font = `800 ${Math.round(p.r * 3.4)}px ${window.WorldArt?.FONT || "sans-serif"}`;
        c.textAlign = "center";
        c.lineWidth = 4;
        c.lineJoin = "round";
        c.strokeStyle = "#2a140c";
        const glyph = (p.at * 10) % 2 < 1 ? "♪" : "♫";
        c.strokeText(glyph, 0, 0);
        c.fillStyle = "#ffe08a";
        c.fillText(glyph, 0, 0);
        c.restore();
      } else glow(c, p.x, p.y, p.r * (1 + age), 0.5 * (1 - age), "226, 214, 200");
    }
  }

  const headOf = (person, s) => laneOf(person.body) / K - topOf(person) * s / K;
  function useSpot(person, spot, t) {
    const x = person.body.x / K;
    const s = scaleAt(laneOf(person.body) / K);
    const head = headOf(person, s) - 34;
    const key = `${spot.id}-${person.id}`;
    switch (spot.id) {
      case "phono":
        // Les autres joueurs sont aussi animés ici. Seul l'auteur envoie la commande.
        if (!person.isMe) return;
        if (songOn(t)) {
          say(key, x, head, "Chut. C'est la veillée.", t, { dur: 2 });
          return;
        }
        // Entre 00 h 30 et 00 h 35 : la veillée, pour tout le chalet (hors ligne : pour moi seul).
        if (hourNow() >= VEILLEE.from && hourNow() < VEILLEE.until) {
          if (!Maps.share?.("veillee", { on: 1 }, true)) startVeillee(t, t);
          sfx("pop", DISC.x, 700, 0.5);
          return;
        }
        nextRecord(t);
        return;
      case "fenetre":
      case "fenetre-haut": {
        sfx("pop", x, head, 0.3);
        const hour = window.WorldSky?.parisHour?.(Date.now() / 1000) ?? new Date().getHours();
        const night = A.night() > 0.5;
        const lines = night
          ? ["Il neige. On voit les flocons, pas la piste.", "Les étoiles. Et un sapin qui fait semblant d'en être une.", `${Math.floor(hour) % 24} h ${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}. Il fait noir et froid. Ici, non.`]
          : ["La montagne. Elle ne bouge pas, elle.", "Il neige. Encore. Toujours.", "Un skieur passe. Il tombe. Il repart.", `${Math.floor(hour) % 24} h ${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}. Le soleil tape sur les sommets.`];
        say(key, x, head, pick(lines, person, t), t, { dur: 2.6 });
        return;
      }
      case "buches":
        sfx("thunk", 1606, 770, 0.6);
        puff("dust", 1606, 720, t, { n: 4, spread: 40, up: 18, r: 14 });
        say(key, x, head, pick(["Une bûche. Tu la remets. Elle était bien là.", "Du sapin. Ça crépite plus.", "Le tas tient. Ne tire pas celle du bas.", "Bonk. Du bois bien sec."], person, t), t, { dur: 2.4 });
        return;
      case "lampe":
        fx.lamp = !fx.lamp;
        fx.lampAt = t;
        sfx("pop", 1440, 330, 0.5);
        say(key, x, head, fx.lamp ? "Clic. La lumière." : "Clic. Le feu suffira.", t, { dur: 1.8 });
        return;
      case "cheminee":
        fx.sparks = t;
        sfx("crackle", 1687, 400, 1);
        puff("ember", 1687, 420, t, { n: 16, spread: 60, up: 140, r: 3, life: 1.6 });
        return;
      default:
        sfx("pop", x, head, 0.35);
    }
    if (spot.lines) say(key, x, head, pick(spot.lines, person, t), t, { dur: 2.4 });
  }
  function ringBell(t, power) {
    // Un seul « ding », puis elle se tait un moment, même si l'on repasse dessous.
    if (t - fx.bell < 4) return;
    fx.bell = t;
    bump("cloche", t, 0.5 * power);
    sfx("sonnaille", BELL.x, 620, 0.8 * power);
    puff("note", BELL.x, 570, t, { n: 1, spread: 0, up: 40, r: 6, life: 1.2 });
  }
  function touchDrum(person, item, t) {
    const x = person.body.x / K;
    const head = 904 - topOf(person) * scaleAt(950) / K - 34;
    if (item.id === "lanterne-salon") sfx("tintement", 1243, 840, 0.4);
    else sfx(item.id === "tasse" ? "clink" : "pop", x, 880, 0.4);
    say(`${item.id}-${person.id}`, x, head, pick(item.lines, person, t), t, { dur: 2.4 });
  }
  function touchCounter(person, item, t) {
    const x = person.body.x / K;
    const head = 736 - topOf(person) * scaleAt(LANE.counter) / K - 34;
    const key = `${item.id}-${person.id}`;
    if (META[item.id]) {
      bump(item.id, t, item.id === "luge" ? 0.12 : 0.16);
      sfx(item.id === "luge" ? "thunk" : "clink", x, 360, 0.5);
    } else if (item.id === "lanterne") {
      bump("lanterne", t, 1);
      sfx("tintement", 788, 360, 0.35);
    } else sfx("pop", x, head, 0.35);
    say(key, x, head, pick(item.lines, person, t), t, { dur: 2.4 });
  }
  function sitOn(person, ground, t) {
    const x = person.body.x / K;
    const y = ground?.y1 / K || 900;
    sfx("thunk", x, y, 0.3);
    const head = y - 150;
    const key = `assis-${person.id}`;
    if (ground === sofa) say(key, x, head, pick(["Moelleux. Trop. On ne se relève plus.", "La peau de mouton gratte un peu.", "Le meilleur siège du chalet. Le plus près du feu."], person, t), t, { dur: 2.4 });
    else if (benchBack.includes(ground)) {
      // Le jour, le client du fond cède sa place : c'est l'autre qui le dit.
      const other = benchBack.indexOf(ground) ? 0 : 1;
      if (!tableGone(t) && !seatTaken(benchBack[other])) say(other ? "client2" : "client1", EATERS[other][1], eaterHead(other), pick(["Il est parti chercher du pain. Assieds-toi.", "Sa fondue refroidit. Profites-en.", "Tu as pris sa place. Il ne dira rien."], person, t), t, { dur: 2.4 });
      else say(key, x, head, pick(["Au fond du banc. Dos au comptoir.", "Coincé contre le comptoir. Douillet.", "Le fromage est plus près, d'ici."], person, t), t, { dur: 2.2 });
    } else if (benchSeats.includes(ground)) say(key, x, head, pick(["En bout de banc. La place des retardataires.", "Le banc grince. C'est un ancien.", "Ça sent la fondue. C'est bon signe.", "Assis. Il ne manque que le caquelon."], person, t), t, { dur: 2.2 });
    else if (ground === armchair) say(key, x, head, pick(["Le fauteuil t'avale. Tu te laisses faire.", "Le plaid gratte. Le fauteuil s'en fiche.", "D'ici, on voit tout le chalet. Et la neige."], person, t), t, { dur: 2.2 });
    else if (ground === pouf) say(key, x, head, pick(["Le pouf s'affaisse. Toi aussi.", "Un pouf en laine. Il fait « pfff ».", "Bas, mais moelleux."], person, t), t, { dur: 2.2 });
    else if (ground === cushion) say(key, x, head, pick(["Par terre, sur un coussin. La place du chat.", "Les pieds vers la lanterne. Parfait.", "Le coussin à carreaux. Il a vu des siestes."], person, t), t, { dur: 2.2 });
  }
  function landedOn(person, ground, t) {
    const x = person.body.x / K;
    if (ground === counterTop) {
      sfx("thunk", x, 736, 0.4);
      say("serveur", serverPos.x, serverHead(), pick(["Descends de mon comptoir.", "On mange dessus, on ne danse pas dessus.", "Tes chaussures. Mon fromage. Non."], person, t), t, { dur: 2.4 });
    } else if (ground === tableTop) {
      sfx("clink", x, 800, 0.6);
      bump("lustre", t, 0.03);
      const eater = [0, 1].find((i) => !seatTaken(benchBack[i]));
      if (!tableGone(t) && eater !== undefined) say(eater ? "client2" : "client1", EATERS[eater][1], eaterHead(eater), pick(["Hé ! La fondue !", "On mange, là.", "Il marche dans les assiettes…"], person, t), t, { dur: 2.2 });
    } else if (shelves.includes(ground)) {
      sfx("clink", x, ground.y1 / K, 0.5);
    } else if (ground === mantel) {
      sfx("thunk", x, 283, 0.4);
      say(`manteau-${person.id}`, x, 140, pick(["Ça chauffe sous les pieds.", "Une tablette, pas un plongeoir."], person, t), t, { dur: 2 });
    } else if (ground === drumTop) {
      sfx("thunk", x, 904, 0.5);
      sfx("tintement", 1243, 840, 0.25);
    } else if (ground === logsTop) {
      sfx("thunk", x, 700, 0.6);
      puff("dust", x, 696, t, { n: 3, spread: 30, up: 12, r: 12 });
    } else if (ground === lampTops.lampe1 || ground === lampTops.lampe2) {
      // Sur une suspension : elle se balance et tinte ; quinze sauts sur l'une puis sur l'autre lancent la veillée.
      const id = ground === lampTops.lampe1 ? "lampe1" : "lampe2";
      bump(id, t, 0.12);
      sfx("tintement", x, ground.y1 / K, 0.3);
      if (person.isMe) lampVeillee(id, t);
    } else if (ground === sideTable) {
      sfx("clink", x, 424, 0.5);
      say("lectrice", 1110, 300, "Mes tasses !", t, { dur: 1.8 });
    }
  }

  // Ce que chacun fait : atterrir, s'asseoir, ↑ contre le fond, ↓ sur le comptoir, les coups de tête, le serveur bousculé.
  const watch = A.watcher();
  const upHeld = new Map();
  const downHeld = new Map();
  const bumpAt = new Map();
  const seenServe = new WeakMap();
  const headSeen = new Map();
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
        if (atCounter(body) && serverAsleep(t) && t - fx.wake > WAKE_FOR) {
          fx.wake = t;
          say("serveur", SLEEP_X, serverHead(), pick(["Mmh… Quoi ? Une fondue ? À cette heure ?", "J'arrive, j'arrive. Je dormais pas.", "Le fromage dort aussi, tu sais.", "On est fermés. Enfin… presque. Qu'est-ce que je te sers ?"], person, t), t, { dur: 2.6 });
        }
      }
      upHeld.set(person.id, up);
      if (down && !downHeld.get(person.id)) {
        const item = onCounter(body);
        if (item) touchCounter(person, item, t);
        const thing = onDrum(body);
        if (thing) touchDrum(person, thing, t);
      }
      downHeld.set(person.id, down);
      // La tête qui cogne : une suspension, une pomme de pin, la cloche.
      const s = scaleAt(sizeLane(body));
      const head = body.y / K - topOf(person) * s / K;
      // Seulement en y entrant (un saut, une marche) : rester dessous ne fait rien.
      const was = headSeen.get(person.id) || new Set();
      const now = new Set();
      const hits = (id, x1, x2, y1, y2) => {
        if (!(x >= x1 && x <= x2 && head >= y1 && head <= y2)) return false;
        now.add(id);
        return !was.has(id);
      };
      if (hits("lampe1", 210, 360, 330, 450)) bump("lampe1", t, 0.09);
      if (hits("lampe2", 400, 515, 392, 492)) bump("lampe2", t, 0.08);
      // La cloche pend haut : il faut sauter pour l'atteindre.
      if (hits("cloche", BELL.x - 26, BELL.x + 26, BELL.y, BELL.y + 88)) ringBell(t, 0.7);
      for (const cone of CONES) if (hits(cone.id, cone.x - 6, cone.x + cone.w + 6, cone.y, cone.y + cone.h)) bump(cone.id, t, 0.35);
      headSeen.set(person.id, now);
      // Le serveur qu'on bouscule.
      if (body.aisle && t - (bumpAt.get("serveur") ?? -9) > 6 && serverPos.lane && Math.abs(serverPos.x - x) < 50 && Math.abs(serverPos.lane - lane) < 20) {
        bumpAt.set("serveur", t);
        sfx("clink", serverPos.x, serverPos.lane, 0.5);
        say("serveur", serverPos.x, serverHead(), pick(["Attention, le plateau !", "Pardon, pardon. Non, toi : pardon.", "Ça brûle, ça brûle !"], person, t), t, { dur: 2 });
      }
      // Une commande : le serveur file au comptoir.
      const serve = person.drink?.serve;
      if (serve && seenServe.get(person) !== serve) {
        seenServe.set(person, serve);
        fx.order = t;
        if (serverAsleep(t)) say("serveur", serverPos.x, serverHead(), "Mmh… Ouais. Ça vient.", t, { dur: 2.2 });
        else say("serveur", serverPos.x, serverHead(), pick(["Ça vient !", "Bien chaud, comme d'habitude.", "Avec supplément fromage. C'est offert. Non.", "Une seconde, je racle."], person, t), t, { dur: 2 });
      }
    }
  }

  // ---------- L'escalier ----------
  // On le monte et on le descend soi-même. Sur la mezzanine, ↓ ne descend qu'au palier, en haut des marches (ailleurs,
  // c'est la rambarde).
  const LANDING = 1772;
  // Devant le canapé, ↓ fait s'y asseoir.
  const SOFA_FRONT = { x1: 1150, x2: 1320 };
  // S'asseoir d'un geste : ↓ juste devant le bout d'un banc, le pouf ou le coussin, ou contre le fauteuil. Assis là, ↑
  // (ou ← →, ou sauter) relève, à l'endroit d'où l'on vient.
  // Au fond d'un banc : ↓ le long du banc, entre lui et le comptoir.
  const QUICK = [
    { seat: benchFront[0], x1: 440, x2: 548, lane1: 1044, lane2: 1072 },
    { seat: benchFront[1], x1: 798, x2: 912, lane1: 1044, lane2: 1072 },
    { seat: benchBack[0], x1: 404, x2: 556, lane1: 884, lane2: 1012 },
    { seat: benchBack[1], x1: 790, x2: 944, lane1: 884, lane2: 1012 },
    { seat: armchair, x1: 1330, x2: 1460, lane1: 840, lane2: 866 },
    { seat: cushion, x1: 1070, x2: 1206, lane1: 1020, lane2: 1046 },
    { seat: pouf, x1: 1350, x2: 1500, lane1: 1020, lane2: 1046 },
  ];
  const QUICK_SEATS = QUICK.map((q) => q.seat);
  const downBefore = new WeakMap();
  const quickAt = (x, lane) => QUICK.find((q) => x >= q.x1 && x <= q.x2 && lane >= q.lane1 && lane <= q.lane2) || null;
  function sitQuick(body, seat, x) {
    const sx = P(x);
    Object.assign(body, { sit: true, aisle: false, climb: false, hop: false, ground: seat, x: sx, y: seat.y1, prevX: sx, prevY: seat.y1, vx: 0, vy: 0, d: seat.face || body.d });
  }
  function standQuick(body) {
    const [sx, lane] = body.ground.stand;
    const x = sx === null ? body.x : P(sx);
    Object.assign(body, { sit: false, aisle: true, climb: true, hop: false, ground: null, x, y: P(lane), lane: P(lane), prevX: x, prevY: P(lane), vx: 0, vy: 0 });
  }
  function benchKeys(body, keys) {
    const down = Boolean(keys & KEY.down);
    const pressed = down && !downBefore.get(body);
    downBefore.set(body, down);
    if (body.sit && QUICK_SEATS.includes(body.ground) && body.ground.stand) {
      const away = KEY.up | KEY.left | KEY.right | KEY.jump;
      if (!(keys & away)) return keys;
      standQuick(body);
      return keys & ~(KEY.up | KEY.jump);
    }
    if (!pressed || !body.aisle || body.hop || body.sit) return keys;
    const q = quickAt(body.x / K, laneOf(body) / K);
    if (!q) return keys;
    sitQuick(body, q.seat, clamp(body.x / K, q.seat.x1 / K, q.seat.x2 / K));
    return keys & ~KEY.down;
  }
  // Les marches (leur dessus, relevé sur l'illustration), le sol du pied, et la mezzanine en haut.
  const TREADS = [MEZ.front, 527, 567, 606, 650, 692, 737, 784, 833, FOOT.lane - 3];
  function onTread(body, keys) {
    if (!body.aisle || body.hop || body.sit || keys & (KEY.up | KEY.down | KEY.jump)) return;
    const lane = laneOf(body) / K;
    const x = body.x / K;
    if (lane <= MEZ.top || lane >= FOOT.lane - 3 || x < 1640) return;
    const tread = TREADS.reduce((best, v) => (Math.abs(v - lane) < Math.abs(best - lane) ? v : best), TREADS[0]);
    if (Math.abs(tread - lane) < 0.3) return;
    const y = P(lane + (tread - lane) * 0.35);
    Object.assign(body, { y, lane: y, prevY: y });
  }
  function stairKeys(body, keys) {
    keys = benchKeys(body, keys);
    onTread(body, keys);
    if (!(keys & KEY.down) || !body.aisle || body.hop) return keys;
    const x = body.x / K;
    if (laneOf(body) / K <= MEZ.top && x < LANDING) {
      if (x >= SOFA_FRONT.x1 && x <= SOFA_FRONT.x2 && !body.sit) {
        const sx = P(clamp(x, 1196, 1292));
        Object.assign(body, { sit: true, aisle: false, climb: false, hop: false, ground: sofa, x: sx, y: sofa.y1, prevX: sx, prevY: sofa.y1, vx: 0, vy: 0 });
      }
      return keys & ~KEY.down;
    }
    return keys;
  }

  // ---------- Qui passe devant qui ----------
  // Chaque objet qui repasse devant qui est derrière lui a son détourage sur la planche devant.webp : x, y, w, h sa place
  // sur l'illustration ; sx, sy, sw, sh sa place sur la planche ; base, la profondeur de son pied.
  const COVERS = [
    // La table et ses bancs (assis au bout d'un banc, on passe devant eux : LANE.bench).
    { id: "table", base: 1030, x: 531.74, y: 775.45, w: 283.83, h: 269.46, sx: 0, sy: 0, sw: 474, sh: 450 },
    { id: "banc-gauche", base: 1031, x: 444.91, y: 858.08, w: 97.01, h: 183.83, sx: 478, sy: 0, sw: 162, sh: 307 },
    { id: "banc-droit", base: 1031, x: 797.6, y: 859.88, w: 104.79, h: 183.23, sx: 644, sy: 0, sw: 175, sh: 306 },
    { id: "comptoir", base: 879, x: 302.4, y: 626.95, w: 731.14, h: 254.49, sx: 823, sy: 0, sw: 1221, sh: 425 },
    { id: "rambarde", base: 520, x: 952.69, y: 366.47, w: 901.8, h: 149.1, sx: 0, sy: 454, sw: 1506, sh: 249 },
    { id: "rampe-gauche", base: 876, stairs: true, x: 1619.76, y: 461.68, w: 234.13, h: 421.56, sx: 1510, sy: 454, sw: 391, sh: 704 },
    { id: "rampe-gauche-haut", base: 528, x: 1834.13, y: 359.88, w: 56.89, h: 188.02, sx: 1905, sy: 454, sw: 95, sh: 314 },
    { id: "rampe-droite", base: 907, x: 1846.11, y: 544.31, w: 125.15, h: 364.67, sx: 2004, sy: 454, sw: 209, sh: 609 },
    // Le coin salon : le tambour (sa lanterne, ses livres, sa tasse), le pouf, le coussin posé contre le tambour.
    // Le tambour monte jusqu'en haut de l'anse de sa lanterne (on passe derrière elle aussi).
    { id: "tambour", base: 996, x: 1114.97, y: 783.83, w: 235.93, h: 221.56, sx: 0, sy: 1134, sw: 394, sh: 370 },
    { id: "pouf", base: 998, x: 1341.32, y: 889.22, w: 159.28, h: 110.78, sx: 398, sy: 1162, sw: 266, sh: 185 },
    { id: "coussin", base: 1016, x: 1072.46, y: 907.19, w: 125.75, h: 114.37, sx: 668, sy: 1162, sw: 210, sh: 191 },
  ].map((c) => ({ ...c, lane: c.base, x1: c.x, y1: c.y, x2: c.x + c.w, y2: c.y + c.h, cover: true }));
  function paintCover(ctx, cv) {
    if (cv.room) {
      const room = art().salle;
      if (!room?.naturalWidth) return;
      const k = room.naturalWidth / 2000;
      ctx.drawImage(room, cv.x * k, cv.y * k, cv.w * k, cv.h * k, P(cv.x), P(cv.y), P(cv.w), P(cv.h));
      return;
    }
    const image = art().devant;
    if (image) ctx.drawImage(image, cv.sx, cv.sy, cv.sw, cv.sh, P(cv.x), P(cv.y), P(cv.w), P(cv.h));
  }
  COVERS.forEach((cv) => { cv.paint = (ctx) => paintCover(ctx, cv); });
  const touches = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  // Là où un objet repasse devant quelqu'un : sa boîte ; pour la rampe de l'escalier, seulement à gauche du bout de la marche
  // où il se tient (les barreaux des marches au-dessus sont derrière lui).
  function coverBox(cv, f) {
    if (!cv.stairs || f.lane >= FOOT.lane || f.lane < 527) return f;
    return { ...f, x2: Math.min(f.x2, stepEdge(RAIL_LEFT, f.lane) + 6) };
  }
  function clipTo(ctx, boxes) {
    ctx.beginPath();
    for (const f of boxes) ctx.rect(P(f.x1), P(f.y1), P(f.x2 - f.x1), P(f.y2 - f.y1));
    ctx.clip();
  }
  // La demi-largeur d'une boîte (px de carte, à la taille 1) : le corps, et ce qui dépasse sur le côté (le bras tendu, le
  // verre, la queue d'un minou). Plus étroite, un meuble devant ne cachait que le corps : la main et le verre restaient
  // devant le poteau de la rampe ou les barreaux de la rambarde.
  const HALF = 50;
  // Les joueurs : la profondeur de leurs pieds, leur boîte.
  function figureOf(p) {
    const b = p.body;
    const x = (b.x + (p.offsetX || 0)) / K;
    const y = (b.y + (p.offsetY || 0)) / K;
    const s = bodyScale(b);
    const half = HALF * s / K;
    // Assis, on est devant son siège (le fauteuil compris), les jambes qui pendent comme sur une chaise. Sur le canapé de la
    // mezzanine seulement, la rambarde est devant : la boîte descend jusqu'aux pieds. Debout, elle descend sous les pieds
    // de toute l'ombre au sol (l'ellipse sous le perso) : derrière la table ou le tambour, le meuble la recouvre aussi.
    const y2 = seatOf(b) === sofa ? y + 22 * s / K : y + 10 * s / K;
    return { lane: depthLane(b), x1: x - half, x2: x + half, y1: y - (topOf(p) + 30) * s / K, y2 };
  }
  // Un seul ordre de profondeur pour toute l'image, du fond vers l'avant.
  // À profondeur égale, le meuble précède les habitants, puis viennent les joueurs.
  let scene = [];
  let cursor = 0;
  let lastCrowd = [];
  let lastT = 0;
  const add = (lane, x1, y1, x2, y2, paint) => scene.push({ lane, x1, y1, x2, y2, paint });

  function prepareScene(crowd) {
    for (const person of crowd) scene.push({ ...figureOf(person), person });
    scene.sort((a, b) => {
      if (a.lane !== b.lane) return a.lane - b.lane;
      if (!a.person || !b.person) return Number(!!a.person) - Number(!!b.person);
      return a.person.body.y - b.person.body.y || Number(!!a.person.isMe) - Number(!!b.person.isMe);
    });
    cursor = 0;
  }

  function peopleOrder() {
    return scene.filter(item => item.person).map(item => item.person);
  }

  // La salle contient déjà les meubles. Repeindre chaque détourage une seule fois
  // sur la réunion des silhouettes derrière lui, même si plusieurs se chevauchent.
  function coverBehind(ctx, cover) {
    const boxes = [];
    for (let i = 0; i < cursor - 1; i++) {
      const item = scene[i];
      if (item.cover || item.lane >= cover.lane || !touches(item, cover)) continue;
      const box = coverBox(cover, item);
      if (box.x2 > box.x1) boxes.push(box);
    }
    if (!boxes.length) return;
    ctx.save();
    clipTo(ctx, boxes);
    cover.paint(ctx);
    ctx.restore();
  }

  // app.js dessine chaque joueur avec sa tenue et ses effets. Lui laisser la main
  // à sa place dans la scène, puis reprendre au premier élément qui le suit.
  function paintUntilPlayer(ctx) {
    while (cursor < scene.length) {
      const item = scene[cursor++];
      if (item.person) return;
      if (item.cover) coverBehind(ctx, item);
      else item.paint(ctx);
    }
  }

  // ---------- Le serveur ----------
  // Il suit sa tournée sur l'horloge commune (le même partout). Une commande : il presse le pas, toujours sur son chemin,
  // jusqu'à la raclette derrière le comptoir. Quand il n'y a personne à table, il reste derrière son comptoir ; la nuit, il
  // s'y endort, assis sur son tabouret, la tête qui dodeline au-dessus du plateau de charcuterie.
  const serverPos = { x: 624, lane: 796, s: scaleAt(796), stop: "raclette", since: 0, lift: 0, d: 1 };
  // Derrière le comptoir, il se tient sur un caillebotis : assez haut pour qu'on le voie par-dessus les plats.
  const CAILLEBOTIS = 40;
  // Endormi : il s'assoit sur un tabouret, accoudé : on ne voit que sa tête et ses épaules au-dessus des plats.
  const SLEEP_X = 624;
  const SLEEP_LIFT = 14;
  const liftAt = (x, lane) => (lane < 850 ? CAILLEBOTIS * (1 - smooth(1000, 1040, x)) : 0);
  const serverHead = () => serverPos.lane - serverPos.lift - topOf(SERVER.person) * serverPos.s / K - 40;
  const serverAsleep = (t) => (nightAt(t) || asleep("serveur", Math.floor(t / 60) * 60)) && t - fx.order > 12 && t - fx.wake > WAKE_FOR && !songOn(t);
  const RUSH = 3.2;
  let serverLocal = null;
  let serverSaid = "";
  let serverRoute = null;
  function placeServer(t, dt, gap) {
    // Sa tournée ne sert que s'il y a des clients à table ; sinon, il reste au comptoir (la tournée finie, ou tout de suite
    // s'il dort, ou qu'on arrive).
    const wanted = tableGone(t) && !songOn(t) ? COUNTER_ROUTE : SERVER_ROUTE;
    if (serverRoute === null || gap > 2) {
      serverRoute = wanted;
      serverLocal = null;
    } else if (serverRoute !== wanted && !serverPos.moving && (serverPos.stop === "raclette" || serverPos.stop === "marmite")) {
      // On change de tournée à un arrêt du comptoir, là où il est : pas de saut.
      serverLocal = wanted.startOf(serverPos.stop) + Math.min(serverPos.since ?? 0, 1);
      serverRoute = wanted;
    }
    const ROUTE = serverRoute;
    const period = ROUTE.period;
    const shared = ((t % period) + period) % period;
    // Revenu d'un onglet en arrière-plan (ou à l'arrivée) : là où en est la tournée de tout le monde.
    const sleeping = serverAsleep(t);
    // Arrivé en pleine nuit : il dort déjà, derrière son comptoir.
    if (serverLocal === null || gap > 2) serverLocal = sleeping ? ROUTE.startOf("raclette") : shared;
    const rushing = t - fx.order < 25 && fx.served < fx.order;
    let r = ROUTE.at(serverLocal);
    let rate = 1;
    if (rushing) {
      if (r.stop === "raclette") fx.served = t;
      else rate = RUSH;
    } else if (sleeping && r.stop === "raclette") rate = 0;
    else if (Math.abs(serverLocal - shared) > 0.5 && !sleeping) {
      // Rattraper doucement la tournée commune (après une course).
      const ahead = ((serverLocal - shared) % period + period) % period;
      rate = ahead < period / 2 ? 0.6 : 1.6;
    }
    serverLocal = (serverLocal + dt * rate) % period;
    r = ROUTE.at(serverLocal);
    const { x, y: lane, moving } = r;
    const d = r.d || serverPos.d || 1;
    serverPos.x = x;
    serverPos.lane = lane;
    serverPos.lift = liftAt(x, lane);
    serverPos.s = scaleAt(lane);
    serverPos.moving = moving;
    serverPos.d = d;
    serverPos.stop = r.stop;
    serverPos.since = r.since;
    serverPos.carry = moving ? r.carry : null;
    serverPos.sleeping = sleeping && !rushing && r.stop === "raclette";
    SERVER.person.anim.asleep = serverPos.sleeping ? 1 : 0;
    SERVER.person.body.sit = serverPos.sleeping;
    pose(SERVER, moving, d, moving ? 80 * rate : 0, dt);
    const key = `${Math.floor(t / period)}-${r.stop}`;
    const nobody = (r.stop === "table" && tableGone(t)) || (r.stop === "canape" && (readerGone(t) || readerAsleep(t)));
    if (r.stop && SERVER_AT[r.stop] && r.since < 0.3 && serverSaid !== key && !serverPos.sleeping && !nobody) {
      serverSaid = key;
      const lines = SERVER_AT[r.stop];
      if (hash(`s${key}`) % 2 === 0) say("serveur", x, serverHead(), lines[hash(`l${key}`) % lines.length], t, { dur: 2.6 });
    }
    const slot = Math.floor(t / 31);
    if (!serverPos.sleeping && !moving && t % 31 < 0.05 && hash(`sv${slot}`) % 3 === 0) say("serveur", x, serverHead(), SERVER_LINES[hash(`svl${slot}`) % SERVER_LINES.length], t, { dur: 2.8 });
  }
  function addServer(t, now) {
    const { s, d, lift, lane } = serverPos;
    // Endormi : assis sur son tabouret derrière le comptoir, juste derrière le plateau de charcuterie (le plat le plus bas).
    const x = serverPos.sleeping ? SLEEP_X : serverPos.x;
    const feet = lane - lift - (serverPos.sleeping ? SLEEP_LIFT : 0);
    const half = HALF * s / K;
    const top = feet - (topOf(SERVER.person) + 40) * s / K;
    // Assis, ses jambes passent devant ses pieds : la boîte (que le comptoir recouvre) descend d'autant.
    // Ce qu'il porte (un caquelon vers la table, un chocolat vers la mezzanine), dans la main, sans y goûter.
    const carry = !serverPos.sleeping && serverPos.carry;
    if (!carry) SERVER.person.drink = null;
    else if (SERVER.person.drink?.i !== carry) SERVER.person.drink = { i: carry, at: now, until: now + 1e9, ready: 0, carry: true };
    add(lane, x - half, top, x + half, feet + (serverPos.sleeping ? 60 : 10 * s / K), (ctx) => {
      drawPerson(ctx, SERVER, x, feet, s, now);
      if (serverPos.sleeping) snores(ctx, P(x), P(feet) - topOf(SERVER.person) * s, s, now);
    });
  }

  // ---------- Les clients ----------
  const tableGone = (t) => nightAt(t) || asleep("tablee", Math.floor(t / 60) * 60);
  const readerAsleep = (t) => asleep("lectrice", Math.floor(t / 60) * 60);
  const readerGone = (t) => nightAt(t);
  // Les deux clients, au fond de chaque banc (leur profondeur : 925), devant leur assiette.
  const EATERS = [[EATER_L, 514, 1], [EATER_R, 826, -1]];
  const EATER_Y = 884;
  const EATER_SIZE = 925;
  const EATER_LINES = window.WorldMaps.noel(["Mon pain ! Il est tombé !", "Qui perd son pain fait la vaisselle.", "Encore un peu de fromage ?", "On commande une raclette après ?", "Il fait bon, ici.", "Ma fourchette, c'est la bleue."], ["Mon pain ! Il est tombé ! Joyeux Noël, petit pain.", "Qui perd son pain fait la vaisselle du réveillon.", "Encore un peu de fromage ? C'est Noël.", "On commande une bûche après ?", "Il fait bon, ici. Dehors, il gèle.", "Ma fourchette, c'est la rouge. Pour Noël."]);
  const seatTaken = (seat) => lastCrowd.some((p) => seatOf(p.body) === seat);
  // Où parle un client : juste au-dessus de sa tête.
  const eaterHead = (i) => EATER_Y - (topOf(EATERS[i][0].person) + 16) * scaleAt(EATER_SIZE) / K;
  // Ce que se racontent les deux clients, à table : une conversation par créneau (TABLE_TALK.slot), les répliques
  // alternent (le skieur, la skieuse, le skieur…), une toutes les TABLE_TALK.gap secondes, puis on se tait et on mange
  // (un mot isolé, parfois). Sur l'horloge commune : tout le chalet entend la même chose au même moment. Chaque liste est
  // battue comme un jeu de cartes (deal) : on ne réentend une conversation qu'une fois toutes les autres passées.
  const TABLE_TALKS = window.WorldMaps.noel([
    ["Tu as vu la piste noire ?", "Je l'ai vue. De loin. Assise.", "Moi, je l'ai descendue.", "Sur les fesses.", "Ça compte.", "Ça compte double, même."],
    ["Passe-moi le pain.", "Il est au fond du caquelon.", "Encore ?", "Il voulait du fromage. Il y est resté.", "Repose en paix, petit pain.", "On lui doit une minute de fondue."],
    ["Kafkalino était au télésiège, ce matin.", "Il a dit bonjour ?", "Il a dit « keur keur ».", "C'est bonjour, chez lui.", "Puis il a raté l'arrivée.", "Ça, c'est au revoir."],
    ["Il te reste combien de Kafpoints ?", "Assez pour une fondue.", "Et une raclette ?", "Assez pour regarder une raclette.", "On partage ?", "On partage le regard. Pas le fromage."],
    ["Il neige encore.", "Il neige toujours, ici.", "Demain, on monte au sommet.", "Demain, on monte au chalet.", "C'est pareil.", "Non. Au chalet, il y a la fondue."],
    ["Mr SkyJames, il skie ?", "Il fait du snow. En costume.", "Personne ne fait du snow en costume.", "Lui, si. Et il tombe avec classe.", "Il tombe ?", "Ouin ouin. Mais avec classe."],
    ["Mes chaussettes sont trempées.", "Mets-les près du feu.", "Elles sont encore à mes pieds.", "Alors mets tes pieds près du feu.", "La lectrice va râler.", "Elle râle déjà. Elle lit."],
    ["Remue en huit, pas en rond.", "Pourquoi en huit ?", "Le serveur l'a dit.", "Il dit aussi que le génépi soigne.", "Ça soigne, non ?", "Ça soigne le moral. Pas le genou."],
    ["La kommu monte, ce soir ?", "Toute la kommu. Par le télésiège.", "Il n'y aura jamais assez de fromage.", "Il y a toujours assez de fromage.", "Tu dis ça avant chaque fondue.", "Et j'ai toujours raison."],
    ["Tu as entendu la cloche ?", "Quelqu'un s'est cogné la tête.", "Encore ?", "Elle pend trop bas.", "Ou on saute trop haut.", "Ici, tout le monde saute trop haut."],
    ["Demain, je prends la luge.", "Celle du patron ? Elle est clouée.", "Je la décloue.", "Elle a battu un sapin, tu sais.", "Moi, j'en battrai deux.", "Je préviens les sapins."],
    ["Tu entends le phonographe ?", "C'est la valse du chalet.", "On danse ?", "Avec les chaussures de ski ?", "On danse lentement.", "On danse assis. Et on mange."],
  ], [
    ["Tu as ouvert ton cadeau, sous le sapin ?", "Du charbon.", "Du charbon ?", "J'ai été ouin ouin, paraît-il.", "Il te chauffera, au moins.", "Je le mets dans la cheminée. Recyclage de Noël."],
    ["Passe-moi le pain.", "Il est au fond du caquelon.", "Encore ?", "Il voulait passer Noël au chaud.", "Joyeux Noël, petit pain.", "On lui laisse une part de bûche."],
    ["Kafkalino était au télésiège, ce matin.", "Avec un bonnet de Père Noël ?", "Avec un bonnet ET une barbe.", "Il a dit « ho ho ho » ?", "Il a dit « keur keur ».", "C'est « ho ho ho », chez lui."],
    ["Tu offres quoi, cette année ?", "Une fondue.", "À qui ?", "À moi.", "C'est pas un cadeau, ça.", "C'est le meilleur des cadeaux."],
    ["Il neige encore.", "C'est Noël. Il neige toujours, à Noël.", "Demain, on fait un bonhomme de neige.", "Demain, on fait une raclette.", "On peut faire les deux.", "On fait un bonhomme de raclette."],
    ["Mr SkyJames, il fait quoi pour Noël ?", "Du snow. En costume de Père Noël.", "Personne ne fait du snow en costume de Père Noël.", "Lui, si. Et il tombe avec classe.", "Avec la hotte ?", "Avec la hotte. Les cadeaux ont volé partout."],
    ["Mes chaussettes sont trempées.", "Accroche-les à la cheminée.", "Pour le Père Noël ?", "Pour qu'elles sèchent.", "S'il met un cadeau dedans ?", "Il ne mettra rien dedans. Elles sentent la fondue."],
    ["Il faut un vin chaud pour le réveillon.", "Cannelle, orange, badiane.", "Et du vin.", "Ah oui. Surtout du vin.", "Le serveur dit que ça soigne.", "Ça soigne le froid. Pas le ski."],
    ["La kommu monte réveillonner, ce soir ?", "Toute la kommu. Par le télésiège.", "Il n'y aura jamais assez de bûche.", "Il y a toujours assez de bûche.", "Tu dis ça à chaque Noël.", "Et j'ai toujours raison."],
    ["Tu as entendu les grelots ?", "C'est la cloche du chalet.", "Non, dehors. Dans le ciel.", "Un traîneau ?", "Je dis rien. Je dis juste : grelots.", "Mange ta fondue. Tu fatigues."],
    ["Demain, je descends en luge.", "Celle du patron ? Elle est clouée.", "Je la décloue. C'est Noël.", "Le patron va râler.", "Je lui offre une fondue.", "Alors il te prête la luge et le chalet."],
    ["Tu entends le phonographe ?", "C'est Douce nuit.", "On danse ?", "Avec les chaussures de ski ?", "On danse lentement. C'est Noël.", "On danse assis. Et on mange la bûche."],
  ]);
  const TABLE_TALK = { slot: 70, start: 5, gap: 3.6, dur: 3.1, alone: 52 };
  function deal(list, n) {
    const round = Math.floor(n / list.length);
    const order = list.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = hash(`chalet-${round}-${i}`) % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return list[order[n % list.length]];
  }
  // La réplique du moment : [qui parle, quoi, clé] ; null entre deux. Celui dont un joueur a pris la place ne dit rien.
  let tableSaid = "";
  function tableTalk(t) {
    const slot = Math.floor(t / TABLE_TALK.slot);
    const local = t - slot * TABLE_TALK.slot;
    const lines = deal(TABLE_TALKS, slot);
    const k = Math.floor((local - TABLE_TALK.start) / TABLE_TALK.gap);
    let line = null;
    if (k >= 0 && k < lines.length) line = [k % 2, lines[k], `${slot}-${k}`, local - TABLE_TALK.start - k * TABLE_TALK.gap];
    // Après la conversation, un mot isolé de temps en temps.
    else if (local >= TABLE_TALK.alone && local < TABLE_TALK.alone + TABLE_TALK.dur && hash(`seul${slot}`) % 2 === 0) {
      line = [hash(`qui${slot}`) % 2, EATER_LINES[hash(`e${slot}`) % EATER_LINES.length], `${slot}-seul`, local - TABLE_TALK.alone];
    }
    if (!line) return;
    const [who, text, key, since] = line;
    // Arrivé en pleine réplique, on l'entend encore (le temps qu'il lui reste) ; jamais deux fois.
    if (key === tableSaid || since > TABLE_TALK.dur - 0.6 || seatTaken(benchBack[who])) return;
    tableSaid = key;
    say(who ? "client2" : "client1", EATERS[who][1], eaterHead(who), text, t, { dur: TABLE_TALK.dur - since });
  }
  function addClients(t, now, dt) {
    if (!tableGone(t)) {
      pose(EATER_L, false, 1, 0, dt);
      pose(EATER_R, false, -1, 0, dt);
      EATER_L.person.body.sit = true;
      EATER_R.person.body.sit = true;
      const s = scaleAt(EATER_SIZE);
      for (const [i, [n, x, d]] of EATERS.entries()) {
        // Un joueur assis à sa place : il s'est levé (chercher du pain), il revient quand elle se libère.
        if (seatTaken(benchBack[i])) continue;
        const half = HALF * s / K;
        add(LANE.bench, x - half, EATER_Y - (topOf(n.person) + 30) * s / K, x + half, EATER_Y + 6, (ctx) => {
          drawPerson(ctx, n, x, EATER_Y, s, now);
        });
      }
      tableTalk(t);
    }
    // La lectrice, sur le canapé, au coin du feu ; tard, elle dort sous la peau de mouton ; la nuit, elle est partie.
    if (readerGone(t)) return;
    pose(READER, false, 1, 0, dt);
    READER.person.body.sit = true;
    const sleeping = readerAsleep(t);
    // Son chocolat, dans la patte : une gorgée de temps en temps (art.js, toutes les 9 s), déjà à moitié bu.
    if (sleeping) READER.person.drink = null;
    else READER.person.drink ||= { i: "chocolat-chalet", at: performance.now() - 4e8, until: performance.now() + 5e8, ready: 0 };
    const s = scaleAt(LANE.mezz);
    // Sa boîte descend jusqu'aux pattes et à la queue : la rambarde repasse devant elles, comme devant un joueur assis.
    add(LANE.mezz, 1110 - HALF * s / K, 432 - (topOf(READER.person) + 30) * s / K, 1110 + HALF * s / K, 432 + 30 * s / K, (ctx) => {
      drawPerson(ctx, READER, 1110, 432 + (sleeping ? 4 : 0), s, now);
      if (sleeping) snores(ctx, P(1110), P(432) - topOf(READER.person) * s, s, now);
    });
    if (!sleeping && t % 27 < 0.05) say("lectrice", 1110, 300, window.WorldMaps.noel(["Chut. Le chapitre est bon.", "Ce feu, c'est mieux que la télé.", "Le serveur m'a promis un autre chocolat.", "Encore trois pages. Puis trois autres."], ["Chut. C'est un conte de Noël.", "Ce feu, c'est mieux que la télé de Noël.", "Le serveur m'a promis un vin chaud.", "Encore trois pages. Puis on ouvre les cadeaux."])[Math.floor(t / 27) % 4], t, { dur: 2.6 });
  }

  // ---------- Les animations du décor ----------
  // L'âtre est déjà allumé dans les deux illustrations. Recouvrir seulement le foyer,
  // sous les pommes de pin et entre les pierres, en gardant la lumière peinte sur les bords.
  const HEARTH = { x: 1690, y: 424 };
  let hearth;
  function makeHearth() {
    // Une petite texture de bruit continu, échantillonnée à plusieurs échelles.
    // Les bords se raccordent pour que le courant puisse monter indéfiniment.
    const tile = new Float32Array(256 * 256);
    const knots = Float32Array.from({ length: 256 }, (_, i) => rand(31 + i) * 2 - 1);
    const point = (i, j) => knots[(i & 15) + 16 * (j & 15)];
    for (let y = 0; y < 256; y++) {
      const row = y >> 4, v = smooth(0, 16, y & 15);
      for (let x = 0; x < 256; x++) {
        const col = x >> 4, u = smooth(0, 16, x & 15);
        tile[y * 256 + x] = mix(mix(point(col, row), point(col + 1, row), u),
          mix(point(col, row + 1), point(col + 1, row + 1), u), v);
      }
    }
    const canvas = document.createElement("canvas");
    canvas.width = 112;
    canvas.height = 98;
    const ctx = canvas.getContext("2d");
    const pixels = ctx.createImageData(canvas.width, canvas.height);
    const colors = new Uint8ClampedArray(256 * 4);
    const stops = [
      [0, 80, 10, 4, 0], [25, 197, 28, 4, 45], [53, 246, 55, 3, 134],
      [75, 255, 104, 7, 222], [112, 255, 164, 15, 250], [156, 255, 209, 44, 255],
      [195, 255, 237, 114, 255], [235, 255, 249, 200, 255], [255, 255, 255, 243, 255],
    ];
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1], b = stops[i];
      for (let j = a[0]; j <= b[0]; j++) {
        for (let k = 0; k < 4; k++) colors[4 * j + k] = mix(a[k + 1], b[k + 1], (j - a[0]) / (b[0] - a[0]));
      }
    }
    // Le dégradé suit la voûte, plus haut entre les deux pommes de pin.
    const back = document.createElement("canvas");
    back.width = 288;
    back.height = 252;
    const wall = back.getContext("2d");
    const soot = wall.createImageData(back.width, back.height);
    for (let i = 0; i < back.width; i++) {
      const x = i / 3 - 48;
      const arch = 64 + 12 * Math.exp(-x * x / 62) - 13 * smooth(29, 47, Math.abs(x));
      for (let j = 0; j < back.height; j++) {
        const y = 75 - j / 3;
        const k = (j * back.width + i) * 4;
        const warmth = smooth(69, 0, Math.hypot(x, y));
        soot.data[k] = 39 + 134 * warmth;
        soot.data[k + 1] = 10 + 24 * warmth;
        soot.data[k + 2] = 8;
        soot.data[k + 3] = 255 * smooth(48, 34, Math.abs(x)) * smooth(arch + 5, arch - 6, y) * smooth(-9, -7, y);
      }
    }
    wall.putImageData(soot, 0, 0);
    // Écorce, bois carbonisé et lit de braises, dessinés une seule fois.
    const wood = document.createElement("canvas");
    wood.width = 288;
    wood.height = 90;
    const g = wood.getContext("2d");
    g.setTransform(3, 0, 0, 3, 144, 63);
    g.lineCap = "round";
    const bed = g.createLinearGradient(0, 0, 0, 9);
    bed.addColorStop(0, "#94270900");
    bed.addColorStop(.64, "#af2809");
    bed.addColorStop(1, "#310f08");
    g.fillStyle = bed;
    g.fillRect(-41, 0, 82, 9);
    function log(x, y, angle, length, r, seed) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      const bark = g.createLinearGradient(0, -r, 0, r);
      for (const [k, color] of [[0, "#ffb436"], [.12, "#d94c16"], [.39, "#783324"], [.68, "#34181a"], [1, "#1c0c10"]]) bark.addColorStop(k, color);
      g.beginPath();
      g.moveTo(0, -r);
      g.lineTo(length * .24, -r * .86);
      g.lineTo(length * .32, -r * 1.12);
      g.lineTo(length * .61, -r * .78);
      g.lineTo(length * .72, -r * 1.02);
      g.lineTo(length - 2, -r * .84);
      g.lineTo(length, r * .38);
      g.lineTo(length - 4, r);
      g.lineTo(0, r);
      g.closePath();
      g.fillStyle = bark;
      g.fill();
      g.save();
      g.clip();
      for (let i = 0; i < 42; ++i) {
        const n = seed + i * 7;
        const u = rand(n) * length, v = (rand(n + 1) * 2 - 1) * r;
        g.lineWidth = .24 + rand(n + 4) * .85;
        g.strokeStyle = i % 6 === 0 ? "#eb541b" : i % 3 === 0 ? "#90371a" : "#1d0c12b8";
        g.beginPath();
        g.moveTo(u, v);
        g.lineTo(u + 3, v + rand(n + 2) * 1.6 - .8);
        g.lineTo(u + 4 + rand(n + 3) * 6, v - .5);
        g.stroke();
      }
      g.restore();
      g.fillStyle = "#210e10";
      g.strokeStyle = "#7b3119";
      g.lineWidth = .65;
      g.beginPath();
      for (let i = 0; i < 13; i++) {
        const a = i * TAU / 13, d = r * (.84 + .24 * rand(seed + i));
        g.lineTo(.64 * Math.cos(a) * d, Math.sin(a) * d);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-r * .3, -r * .8);
      g.lineTo(0, -r * .16);
      g.lineTo(-r * .24, r * .26);
      g.stroke();
      g.restore();
    }
    log(37, -5, Math.PI - .19, 51, 5.2, 31);
    log(-36, -6.5, .23, 49, 6.1, 384);
    log(14, 2, -2.82, 33, 4.1, 787);
    for (let i = 0; i < 65; i++) {
      const x = rand(i + 8) * 84 - 42, y = 4 + rand(i + 157) * 4;
      g.fillStyle = ["#280f12", "#52211a", "#391015", "#e7410c", "#ff8e14"][i % 5];
      g.beginPath();
      g.ellipse(x, y, .7 + rand(i) * 2.2, .5 + rand(i + 74), rand(i + 89) - .5, 0, TAU);
      g.fill();
    }
    // Une seule copie par pixel pour les quatre composantes RGBA.
    const palette = new Uint32Array(colors.buffer);
    const rgba = new Uint32Array(pixels.data.buffer);
    return { canvas, ctx, pixels, tile, palette, rgba, back, wood, light: .85 };
  }

  // Les grandes volutes déplacent l'air chaud, les petits tourbillons étirent le bord
  // des flammes. Chaque couche monte à sa propre vitesse, selon l'horloge de la carte.
  function flames(h, t, power) {
    const { ctx, pixels, tile, palette, rgba } = h;
    const { width, height } = pixels;
    const noise = (x, y) => {
      const row = Math.floor(y), col = Math.floor(x);
      const a = ((row & 255) << 8) | (col & 255);
      const b = (a & 65280) | ((col + 1) & 255);
      return mix(mix(tile[a], tile[b], x - col),
        mix(tile[(a + 256) & 65535], tile[(b + 256) & 65535], x - col), y - row);
    };
    let energy = 0;
    const wind = 6 * Math.sin(t * 2.4) + 3 * Math.sin(t * 5.1);
    const rise = t * 90 % 256, drift = t * 46 % 256, fine = t * 167 % 256;
    const step = 144 / width;
    const draft = 1 + .58 * (power - 1);
    for (let j = 0, out = 0; j < height; j++) {
      const z = 1 - j / height;
      const cooling = .94 * z / draft + .82 * smooth(.77, 1, z);
      const y = j * step;
      const flow = y * .52 + drift, eddy = y * .95 + rise, curl = y * 2.02 + fine;
      const base = smooth(0, .145, z);
      const sway = wind * z;
      for (let i = 0; i < width; i++, out++) {
        const x = (i - width / 2) * step;
        const wave = noise(140 + x * .71, flow) * 13 + noise(108 + x * 1.57, eddy) * 6;
        const u = x + sway + wave * (.4 + z) + noise(i * step * 3, curl) * 2.35;
        const v = eddy + wave * .49;
        const fuel = .735 - u * u * .000265 + .285 * noise(146 + u * 1.65, v)
          + .18 * noise(127 + u * 3.19, flow * 2 + wave) + .075 * noise(320 + u * 6.3, curl);
        const heat = Math.min(1, Math.max(0, (fuel - cooling) * 1.76));
        energy += heat;
        rgba[out] = palette[heat * (54 + 201 * base) | 0];
      }
    }
    // La surface incandescente pilote aussi les reflets et l'éclairage de nuit.
    h.light = clamp(.5 + 2.05 * energy / (width * height), .69, 1.09);
    ctx.putImageData(pixels, 0, 0);
  }

  const fireFlick = () => hearth?.light ?? .85;
  function drawFire(c, t, dt, power) {
    const h = hearth ??= makeHearth();
    // Téléphone : les flammes (calculées pixel par pixel) changent 30 fois par seconde au plus, sans que ça se voie.
    if (!window.MondeMobile?.phone || h.at === undefined || Math.abs(t - h.at) > 0.03) { h.at = t; flames(h, t, power); }
    const f = h.light;
    c.save();
    c.translate(HEARTH.x, HEARTH.y);
    c.drawImage(h.back, -48, -75, 96, 84);
    glow(c, 0, -20, 58, f * .72, "255, 82, 4", 1.1);
    c.drawImage(h.canvas, -48, -75, 96, 84);
    c.drawImage(h.wood, -48, -21, 96, 30);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = .28 * f;
    c.drawImage(h.canvas, -34, -27, 55, 33);
    c.globalAlpha = 1;
    glow(c, 0, -9, 41, f * .28, FIRE, .38);
    for (let i = 0; i < 13; i++) {
      const heat = .5 + .5 * Math.sin(t * (2 + rand(i) * 3) + i * 4);
      glow(c, -37 + rand(i + 80) * 74, 3 + rand(i + 43) * 4, 3 + 5 * heat, heat * .84, "255, 65, 4", .59);
    }
    c.restore();
    if (Math.random() < dt * 2 * power) puff("ember", HEARTH.x + (Math.random() - .5) * 54, HEARTH.y - 14, t, { n: 1, spread: 7, up: 69, r: 1.85, life: 1 });
  }

  // La vapeur : les tasses, la marmite, la fondue du comptoir, le canapé.
  const STEAMS = [[400, 650, 1], [840, 652, 1.3], [917, 660, 0.7], [969, 660, 0.7], [1402, 400, 0.5], [1490, 400, 0.5], [1302, 850, 0.45]];
  function drawSteam(c, t) {
    STEAMS.forEach(([x, y, size], j) => {
      for (let i = 0; i < 3; i += 1) {
        const p = (t * 0.32 + i / 3 + j * 0.13) % 1;
        glow(c, x + Math.sin(p * 6 + i + j) * 8 * size, y - p * 80 * size, (8 + p * 18) * size, 0.32 * (1 - p) * Math.min(1, p * 5), SNOW);
      }
    });
  }
  // ---------- Le comptoir qui vit ----------
  // Des bulles qui gonflent, brillent et éclatent (un petit anneau), sur une surface (un fromage, une mousse).
  function froth(c, t, { x, y, rx, ry, n, color, edge, size = 3.4, speed = 1, seed = 0 }) {
    for (let i = 0; i < n; i += 1) {
      const life = 0.9 + rand(seed + i * 7) * 1.1;
      const local = (t * speed + rand(seed + i) * 10) / life;
      const k = local % 1;
      const cycle = Math.floor(local);
      const a = rand(seed + i * 3 + cycle * 13) * TAU;
      const d = Math.sqrt(rand(seed + i * 5 + cycle * 17));
      const bx = x + Math.cos(a) * rx * d;
      const by = y + Math.sin(a) * ry * d;
      const r = size * (0.5 + rand(seed + i * 11 + cycle) * 0.8);
      if (k < 0.82) {
        const g = smooth(0, 0.82, k) * r;
        c.beginPath();
        c.arc(bx, by - g * 0.3, g, 0, TAU);
        c.fillStyle = color;
        c.fill();
        c.lineWidth = 1.1;
        c.strokeStyle = edge;
        c.stroke();
        c.fillStyle = "rgba(255, 255, 255, .8)";
        c.beginPath();
        c.arc(bx - g * 0.35, by - g * 0.65, g * 0.28, 0, TAU);
        c.fill();
      } else {
        // L'éclatement : un anneau qui s'ouvre et s'efface.
        const p = (k - 0.82) / 0.18;
        c.beginPath();
        c.ellipse(bx, by, r * (1 + p * 0.9), r * (0.4 + p * 0.3), 0, 0, TAU);
        c.lineWidth = 1;
        c.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - p)})`;
        c.stroke();
      }
    }
  }
  // Une coulée : un filet épais qui part d'en haut, s'affine, et une goutte qui gonfle au bout puis tombe.
  function drip(c, t, { x, y, len, w, color, light, edge, period = 2.6, seed = 0 }) {
    const k = ((t + seed) / period) % 1;
    const grow = smooth(0, 0.7, k);
    const reach = len * (0.35 + 0.65 * grow);
    const sway = Math.sin(t * 1.7 + seed) * 0.8;
    c.save();
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w * 0.45, y + reach * 0.5, x - w * 0.18 + sway, y + reach * 0.75, x - w * 0.22 + sway, y + reach);
    c.arc(x + sway, y + reach, w * 0.3 + grow * w * 0.18, Math.PI, 0, true);
    c.bezierCurveTo(x + w * 0.18 + sway, y + reach * 0.75, x + w * 0.45, y + reach * 0.5, x + w / 2, y);
    c.closePath();
    const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, color);
    g.addColorStop(0.35, light);
    g.addColorStop(1, color);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = edge;
    c.stroke();
    // Le reflet qui glisse le long du filet.
    const gy = y + ((t * 0.9 + seed) % 1) * reach;
    c.fillStyle = "rgba(255, 255, 255, .75)";
    c.beginPath();
    c.ellipse(x - w * 0.12 + sway * (gy - y) / reach, gy, w * 0.1, w * 0.45, 0, 0, TAU);
    c.fill();
    c.restore();
    // La goutte qui se détache et tombe.
    if (k > 0.7) {
      const f = (k - 0.7) / 0.3;
      const fy = y + reach + f * f * 26;
      c.beginPath();
      c.ellipse(x + sway, fy, w * 0.32 * (1 - f * 0.3), w * 0.42 * (1 + f * 0.4), 0, 0, TAU);
      c.fillStyle = light;
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = edge;
      c.stroke();
    }
    return k;
  }
  const CHEESE = "#f4b938";
  const CHEESE_LIGHT = "#ffe796";
  const CHEESE_EDGE = "#a5600f";
  // La raclette : le fromage grésille sous la résistance (des bulles), coule en un filet doré dans l'assiette, où une
  // flaque s'étale ; quand le serveur est là, il racle : une nappe se roule et glisse dans l'assiette.
  function drawRaclette(c, t) {
    froth(c, t, { x: 541, y: 684, rx: 36, ry: 9, n: 7, color: "#ffd257", edge: CHEESE_EDGE, size: 3.2, speed: 1.1, seed: 3 });
    // La flaque dans l'assiette, qui s'étale puis fige.
    const pool = (t * 0.12) % 1;
    c.beginPath();
    c.ellipse(538, 726, 12 + pool * 14, 3.4 + pool * 1.6, 0, 0, TAU);
    c.fillStyle = CHEESE;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = CHEESE_EDGE;
    c.stroke();
    c.fillStyle = "rgba(255, 246, 200, .8)";
    c.beginPath();
    c.ellipse(533, 725, 4 + pool * 4, 1.1, 0, 0, TAU);
    c.fill();
    drip(c, t, { x: 538, y: 697, len: 22, w: 9, color: CHEESE, light: CHEESE_LIGHT, edge: CHEESE_EDGE, period: 2.4 });
    const scrape = serverPos.stop === "raclette" && !serverPos.moving && !serverPos.sleeping ? (serverPos.since ?? 0) : -1;
    if (scrape < 0) return;
    // Le raclage, toutes les trois secondes : la nappe se décolle du bord, se roule, et tombe dans l'assiette.
    const p = (scrape % 3) / 3;
    if (p > 0.85) return;
    const roll = smooth(0, 0.5, p);
    const fall = smooth(0.45, 0.85, p);
    const cx = mix(566, 548, fall);
    const cy = mix(690, 722, fall);
    c.save();
    c.translate(cx, cy);
    c.rotate(mix(-0.5, 0.2, fall));
    c.beginPath();
    c.moveTo(-22, 0);
    c.quadraticCurveTo(-4, -10 - roll * 6, 18, -4);
    c.quadraticCurveTo(24 - roll * 8, 6, 12 - roll * 6, 6 + roll * 2);
    c.quadraticCurveTo(-4, 8, -22, 0);
    c.closePath();
    c.fillStyle = CHEESE;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = CHEESE_EDGE;
    c.stroke();
    c.strokeStyle = CHEESE_LIGHT;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-14, -1);
    c.quadraticCurveTo(-2, -6 - roll * 4, 12, -3);
    c.stroke();
    c.restore();
  }
  // La fondue du comptoir : le fromage frémit, des bulles crèvent la surface, un fil de fromage remonte avec une fourchette.
  function drawFondue(c, t) {
    c.save();
    c.beginPath();
    c.ellipse(400, 664, 27, 4.6, 0, 0, TAU);
    c.clip();
    c.fillStyle = "#f6cf5a";
    c.fillRect(370, 656, 60, 14);
    c.fillStyle = "rgba(255, 240, 170, .9)";
    c.beginPath();
    c.ellipse(392 + Math.sin(t * 1.3) * 4, 663, 10, 1.6, 0, 0, TAU);
    c.fill();
    c.restore();
    froth(c, t, { x: 400, y: 664, rx: 22, ry: 3, n: 6, color: "#ffd660", edge: CHEESE_EDGE, size: 3.3, speed: 1.4, seed: 21 });
    // Un fil de fromage accroché à la fourchette de droite, qui s'étire et se rompt.
    const k = (t * 0.33) % 1;
    if (k < 0.6) {
      const up = smooth(0, 0.6, k);
      c.strokeStyle = "#f6cf4e";
      c.lineWidth = 2.2 - up * 1.3;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(414, 664);
      c.quadraticCurveTo(422, 658 - up * 6, 425 + up * 3, 650 - up * 10);
      c.stroke();
    }
  }
  // La marmite : la mousse déborde doucement, gonfle, crève en bulles ; une coulée descend le long du flanc.
  function drawFoam(c, t) {
    const breathe = Math.sin(t * 1.6) * 1.4;
    c.fillStyle = "#fbf5ec";
    c.strokeStyle = "#8a7a6a";
    c.lineWidth = 1.3;
    for (let i = 0; i < 7; i += 1) {
      const bx = 812 + i * 9.5;
      const by = 670 - Math.sin(i / 6 * Math.PI) * 6 - breathe * Math.sin(t * 2 + i);
      const r = 5.4 + Math.sin(t * 2.4 + i * 1.7) * 1.2;
      c.beginPath();
      c.arc(bx, by, r, Math.PI, 0);
      c.fill();
      c.stroke();
    }
    c.fillStyle = "#fbf5ec";
    c.fillRect(806, 668, 68, 5);
    froth(c, t, { x: 840, y: 664, rx: 26, ry: 4, n: 6, color: "#fffdf8", edge: "#a09080", size: 3, speed: 0.9, seed: 40 });
    drip(c, t, { x: 812, y: 674, len: 18, w: 7, color: "#f1e8da", light: "#ffffff", edge: "#8a7a6a", period: 4.2, seed: 1.3 });
    drip(c, t, { x: 868, y: 674, len: 14, w: 6, color: "#f1e8da", light: "#ffffff", edge: "#8a7a6a", period: 5.1, seed: 2.9 });
  }
  // Les deux chocolats : la chantilly respire, une goutte de chocolat glisse le long de la tasse.
  function drawCocoa(c, t) {
    for (const [x, seed] of [[917, 0.4], [969, 2.2]]) {
      const lean = Math.sin(t * 0.9 + seed) * 1.2;
      c.fillStyle = "#fffaf2";
      c.strokeStyle = "#9a8a7a";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - 6, 676);
      c.quadraticCurveTo(x + lean, 664 - Math.sin(t * 1.4 + seed), x + 6, 676);
      c.closePath();
      c.fill();
      c.stroke();
      drip(c, t, { x: x + 8, y: 700, len: 9, w: 4.5, color: "#6a3518", light: "#a8653a", edge: "#3a1a0a", period: 5.5, seed });
    }
  }
  const COUNTER_ANIMS = [
    [360, 640, 440, 676, drawFondue],
    [480, 660, 600, 760, drawRaclette],
    [790, 640, 890, 702, drawFoam],
    [880, 650, 1000, 720, drawCocoa],
  ];
  // ---------- Le phonographe ----------
  // Contre le mur du fond, entre la lanterne et les bûches. ↑ devant lui : le disque suivant, puis il s'arrête, puis il
  // repart. Le disque posé (n, à l'heure at de l'horloge commune) est partagé : tout le chalet entend la même chose.
  // Dans l'ordre des airs du phonographe (sound.js, CAROLS).
  const RECORDS = [
    "Vive le vent", "Douce nuit", "Deck the Halls", "La valse du chalet", "Joyeux Noël à tous", "Mon beau sapin",
    "God Rest Ye Merry Gentlemen", "Le chant des clochettes", "Le premier Noël", "Les anges chantent", "La berceuse du chalet",
    "La polka des moufles", "Le chocolat chaud", "Rockin' Around the Christmas Tree",
  ];
  // L'ordre de passage, par thème (sound.js, phonoOrder) : les chants de Noël connus, nos airs du chalet, puis Rockin'.
  const ORDER = () => window.WorldSound?.phonoOrder || RECORDS.map((_, i) => i);
  let record = { n: 0, at: 0 };
  const playingNow = (t) => {
    if (record.n < 0) return -1;
    const tune = window.WorldSound?.phonoTune?.(t);
    return Number.isInteger(tune) && tune >= 0 ? tune : record.n;
  };
  // Deux appuis peuvent précéder le premier retour du serveur. Seul le choix suivant
  // est anticipé, le son et le titre partent ensemble au retour, pour toute la salle.
  let pendingRecord = null;
  function nextRecord(t) {
    const playing = pendingRecord && t - pendingRecord.sent < 2 ? pendingRecord.n : playingNow(t);
    const order = ORDER();
    const n = order[order.indexOf(playing) + 1] ?? -1;
    if (Maps.share?.("phono", { n }, true)) pendingRecord = { n, sent: t };
    else {
      pendingRecord = null;
      putRecord(n, t, t);
    }
  }
  function putRecord(n, at, t) {
    record = { n, at };
    setRecordSound();
    if (songOn(t)) return;
    sfx("pop", DISC.x, 700, 0.4);
    if (n >= 0) puff("music", MOUTH.x, MOUTH.y - 6, t, { n: 2, spread: 10, up: 30, r: 6, life: 2.2, vx: -14 });
    say("phono", DISC.x, MOUTH.y - 44, n < 0 ? "Clic. Le disque s'arrête." : "♪ " + RECORDS[n], t, { dur: 2.4 });
  }
  function onShare(o, state, at, person, t) {
    const now = Number.isFinite(t) ? t : at;
    if (o === "veillee" && state?.on) startVeillee(at, now);
    if (o !== "phono" || !Number.isInteger(state?.n) || state.n < -1 || state.n >= RECORDS.length || !Number.isFinite(at)) return;
    if (person?.isMe && state.n === pendingRecord?.n) pendingRecord = null;
    if (at < record.at || (at === record.at && state.n === record.n)) return;
    putRecord(state.n, at, now);
  }
  // En arrivant : le dernier disque posé (par défaut, il tourne depuis toujours).
  function shared(props, t) {
    pendingRecord = null;
    const v = props?.veillee;
    if (v?.s?.on && Number.isFinite(v.at)) startVeillee(v.at / 1000, t);
    record = { n: 0, at: 0 };
    const p = props?.phono;
    if (Number.isInteger(p?.s?.n) && p.s.n >= -1 && p.s.n < RECORDS.length && Number.isFinite(p.at)) record = { n: p.s.n, at: p.at / 1000 };
    // Le phonographe part tout de suite sur le bon disque (sound.js attend l'accueil du lieu pour jouer).
    setRecordSound();
  }
  const setRecordSound = () => window.WorldSound?.setPhono?.(record.n, record.at);
  // Le phonographe est dans l'illustration, sur son petit meuble : quand il joue, le disque tourne (l'étiquette rouge, un
  // reflet qui file), le pavillon bat la mesure d'une lueur, et des notes s'envolent de sa bouche.
  const DISC = { x: 1515, y: 693, rx: 21, ry: 4 };
  const MOUTH = { x: 1484, y: 632 };
  function drawPhono(c, t) {
    if (record.n < 0 && !songOn(t)) return;
    const spin = t * 3.4;
    c.save();
    c.fillStyle = "#c8342c";
    c.beginPath();
    c.ellipse(DISC.x + Math.cos(spin) * 3, DISC.y + Math.sin(spin) * 0.7, 5, 1.3, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(255, 255, 255, .45)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(DISC.x, DISC.y, DISC.rx * 0.7, DISC.ry * 0.7, 0, Math.PI + (spin % 0.6), Math.PI + 0.9 + (spin % 0.6));
    c.stroke();
    c.restore();
    glow(c, MOUTH.x + 6, MOUTH.y + 4, 34, 0.12 * Math.max(0, Math.sin(t * TAU * 1.1)), "255, 220, 140");
    // Les notes qui s'envolent de la bouche pendant qu'il joue.
    if (t - (fx.noteAt ?? -99) > 1.1) {
      fx.noteAt = t;
      puff("music", MOUTH.x, MOUTH.y - 6, t, { n: 1, spread: 10, up: 24, r: 5.5, life: 2.4, vx: -12 });
    }
  }

  // La bougie de la table.
  const CANDLE = { x: 676, y: 776 };
  function drawCandle(c, t) {
    const sway = Math.sin(t * 5) * 0.8 + Math.sin(t * 11.3) * 0.5;
    c.save();
    c.translate(CANDLE.x, CANDLE.y);
    c.scale(1.2, 1.2);
    c.fillStyle = "#ffb63e";
    c.strokeStyle = "#5a2a08";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sway * 2, 0);
    c.quadraticCurveTo(9, 14, 0, 23);
    c.quadraticCurveTo(-9, 14, sway * 2, 0);
    c.fill();
    c.stroke();
    c.fillStyle = "#fff4c4";
    c.beginPath();
    c.ellipse(0, 16, 3, 5, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  // Ce qui est transparent (le halo de la bougie) se dessine une seule fois, après les joueurs : la bougie repasse devant
  // qui est derrière elle, et un halo repeint dans sa boîte s'y ajouterait en rectangle.
  function drawHalos(c, t, n) {
    glow(c, CANDLE.x, CANDLE.y + 15, 60, 0.35 * (0.85 + 0.15 * Math.sin(t * 9)), FLAME);
  }
  // L'ardoise derrière le comptoir : la carte du chalet, écrite à la craie (les vrais plats et leurs prix en Kafpoints),
  // une montagne et un flocon griffonnés. Dessinée une fois sur une petite toile, posée sur le noir du tableau.
  const BOARD = { x: 722, y: 503, w: 166, h: 113 };
  const BOARD_K = 3;
  const MENU = [["Fondue", 12], ["Raclette", 12], ["Tartiflette", 10], ["Croûte", 8], ["Tarte myrt.", 4], ["Chocolat", 5], ["Vin chaud", 7], ["Génépi", 8]];
  let boardArt = null;
  function chalkBoard() {
    const canvas = document.createElement("canvas");
    canvas.width = BOARD.w * BOARD_K;
    canvas.height = BOARD.h * BOARD_K;
    const c = canvas.getContext("2d");
    c.scale(BOARD_K, BOARD_K);
    const hand = '"Segoe Print", "Comic Sans MS", "Chalkboard SE", "Marker Felt", cursive';
    const chalk = "rgba(238, 236, 226, .9)";
    c.fillStyle = chalk;
    c.strokeStyle = chalk;
    c.lineCap = "round";
    c.textBaseline = "alphabetic";
    // Le titre, souligné d'un trait qui tremble.
    c.save();
    c.translate(BOARD.w / 2, 20);
    c.rotate(-0.03);
    c.font = `700 17px ${hand}`;
    c.textAlign = "center";
    c.fillText("La carte", 0, 0);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-38, 5);
    c.quadraticCurveTo(0, 8, 40, 3);
    c.stroke();
    c.restore();
    // Deux colonnes : le plat, et son prix en KP.
    c.font = `600 8.6px ${hand}`;
    MENU.forEach(([name, cost], i) => {
      const col = i < 4 ? 0 : 1;
      const x = 8 + col * 80;
      const y = 42 + (i % 4) * 15 + col * 1.5;
      c.save();
      c.translate(x, y);
      c.rotate(-0.015 + rand(i + 3) * 0.03);
      c.textAlign = "left";
      c.fillText(name, 0, 0);
      c.textAlign = "right";
      c.fillText(`${cost}`, 72, 0);
      c.restore();
    });
    // Une petite montagne et un flocon, dans les coins.
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(8, 108);
    c.lineTo(20, 94);
    c.lineTo(26, 101);
    c.lineTo(33, 90);
    c.lineTo(46, 108);
    c.stroke();
    c.beginPath();
    c.moveTo(29, 95);
    c.lineTo(33, 90);
    c.lineTo(37, 96);
    c.stroke();
    c.save();
    c.translate(150, 101);
    for (let k = 0; k < 3; k += 1) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.moveTo(-6, 0);
      c.lineTo(6, 0);
      c.stroke();
    }
    c.restore();
    c.font = `600 7px ${hand}`;
    c.textAlign = "center";
    c.fillText("prix en KP", BOARD.w / 2 + 6, 106);
    // Le grain de la craie : des petits trous au hasard.
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 900; i += 1) {
      c.globalAlpha = 0.25 + rand(i * 7.3) * 0.5;
      c.fillRect(rand(i * 1.7) * BOARD.w, rand(i * 2.9 + 5) * BOARD.h, 0.7, 0.7);
    }
    return canvas;
  }
  function drawBoard(c) {
    if (!boardArt) boardArt = chalkBoard();
    c.drawImage(boardArt, BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  }
  // La cloche de vache, pendue sous la mezzanine à sa courroie brodée, au-dessus du tas de bûches.
  const BELL = { x: 1594, y: 558 };
  function drawBell(c, t) {
    const a = swingOf("cloche", t, Math.sin(t * 0.8) * 0.015, 2.2, 0.7);
    c.save();
    c.translate(BELL.x, BELL.y);
    c.rotate(a);
    c.lineJoin = "round";
    // La courroie.
    c.fillStyle = "#b8322c";
    c.strokeStyle = "#2a140c";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-7, 0, 14, 52, 3);
    c.fill();
    c.stroke();
    c.fillStyle = "#f4efe6";
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.arc(0, 8 + i * 12, 2.4, 0, TAU);
      c.fill();
    }
    // La cloche : bronze, large en bas, son battant.
    const clap = Math.sin((t - (swings.get("cloche")?.at ?? -99)) * 14) * 5 * Math.exp(-(t - (swings.get("cloche")?.at ?? -99)) * 1.5);
    c.fillStyle = "#3a2410";
    c.beginPath();
    c.arc(clap, 98, 6, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = "#c99a3c";
    c.beginPath();
    c.moveTo(-14, 52);
    c.lineTo(14, 52);
    c.quadraticCurveTo(20, 74, 24, 96);
    c.quadraticCurveTo(0, 104, -24, 96);
    c.quadraticCurveTo(-20, 74, -14, 52);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "rgba(255, 236, 170, .55)";
    c.fillRect(-10, 58, 4, 30);
    c.restore();
  }
  // La lanterne murale au-dessus du comptoir : elle se balance si on la touche.
  function lanternAngle(t) { return swingOf("lanterne", t, 0, 2.6, 1.1) * 0.08; }

  // ---------- Derrière les vitres : la montagne, la neige, l'heure ----------
  const WINDOWS = [[1237, 272, 98, 83], [1167, 599, 120, 104]];
  const flakes = Array.from({ length: 40 }, (_, i) => ({ x: rand(i + 1), y: rand(i + 50), r: 1 + rand(i + 99) * 1.8, v: 0.06 + rand(i + 7) * 0.08, sway: rand(i + 13) * TAU }));
  function animateSky(ctx, t) {
    if (!art().salle || !window.WorldSky) return;
    const s = window.WorldSky.state();
    const light = s.light ?? 1;
    for (const [x, y, w, h] of WINDOWS) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(P(x - 2), P(y - 2), P(w + 4), P(h + 4));
      ctx.clip();
      onImage(ctx, (c) => {
        // Les sommets : le lointain bleuté, puis le proche bien blanc, plus sombres la nuit.
        const far = `rgb(${Math.round(mix(40, 176, light))}, ${Math.round(mix(52, 196, light))}, ${Math.round(mix(92, 228, light))})`;
        const near = `rgb(${Math.round(mix(70, 244, light))}, ${Math.round(mix(84, 248, light))}, ${Math.round(mix(122, 255, light))})`;
        const shade = `rgb(${Math.round(mix(44, 168, light))}, ${Math.round(mix(56, 186, light))}, ${Math.round(mix(100, 222, light))})`;
        c.fillStyle = far;
        c.beginPath();
        c.moveTo(x - 4, y + h * 0.7);
        c.lineTo(x + w * 0.2, y + h * 0.38);
        c.lineTo(x + w * 0.42, y + h * 0.6);
        c.lineTo(x + w * 0.68, y + h * 0.28);
        c.lineTo(x + w + 4, y + h * 0.62);
        c.lineTo(x + w + 4, y + h + 4);
        c.lineTo(x - 4, y + h + 4);
        c.closePath();
        c.fill();
        c.fillStyle = near;
        c.beginPath();
        c.moveTo(x - 4, y + h * 0.86);
        c.lineTo(x + w * 0.34, y + h * 0.55);
        c.lineTo(x + w * 0.62, y + h * 0.8);
        c.lineTo(x + w + 4, y + h * 0.7);
        c.lineTo(x + w + 4, y + h + 4);
        c.lineTo(x - 4, y + h + 4);
        c.closePath();
        c.fill();
        c.fillStyle = shade;
        c.beginPath();
        c.moveTo(x + w * 0.34, y + h * 0.55);
        c.lineTo(x + w * 0.62, y + h * 0.8);
        c.lineTo(x + w * 0.4, y + h + 4);
        c.closePath();
        c.fill();
        // Une rangée de sapins en bas.
        c.fillStyle = `rgb(${Math.round(mix(14, 40, light))}, ${Math.round(mix(30, 86, light))}, ${Math.round(mix(40, 70, light))})`;
        for (let i = 0; i < 7; i += 1) {
          const tx = x + (i + 0.3) * w / 6.5;
          const th = h * (0.18 + rand(i + x) * 0.1);
          c.beginPath();
          c.moveTo(tx - th * 0.32, y + h + 2);
          c.lineTo(tx, y + h + 2 - th);
          c.lineTo(tx + th * 0.32, y + h + 2);
          c.closePath();
          c.fill();
        }
        // La neige qui tombe.
        c.fillStyle = "rgba(250, 252, 255, .92)";
        for (const f of flakes) {
          const fy = y + (((f.y + t * f.v) % 1) * (h + 10)) - 5;
          const fxp = x + ((f.x + Math.sin(t * 0.8 + f.sway) * 0.04) % 1) * w;
          c.beginPath();
          c.arc(fxp, fy, f.r, 0, TAU);
          c.fill();
        }
      });
      // Le ciel, peint par-dessous ce qu'on vient de dessiner.
      window.WorldSky.backdrop(ctx, t);
      ctx.restore();
    }
  }

  // ---------- La veillée de minuit et demie ----------
  // Un slow au coin du feu, sur le vrai morceau (assets/monde/chalet/veillee.mp3, sound.js : setChaletVeillee). Entre
  // 00 h 30 et 00 h 35, ↑ devant le phonographe la lance pour tout le chalet (Maps.share « veillee », gardé par le serveur :
  // qui entre en cours de route la retrouve où elle en est) ; à toute heure, quinze sauts sur la grande suspension
  // de gauche, puis quinze sur la petite à sa droite, aussi.
  // Le morceau, analysé sur le fichier (énergie des graves et des aigus, mesure par mesure) : 96,55 à la noire, premier
  // temps à 0,075 s, une mesure = 2,486 s. Intro jusqu'à 10 s, couplet, refrain 1 de 39,8 à 59,7 s, couplet 2, refrain 2 de
  // 87,1 s qui s'enchaîne sur la grande montée jusqu'à 136,8 s (le plus fort de 126,8 à 131,8 s), une respiration (une
  // mesure presque vide), le final de 139,3 à 159,2 s, puis la dernière note qui s'éteint jusqu'à 160,8 s.
  // Ce qui se passe : la salle se tamise à la lueur du feu ; des invités de tous les persos, en tenue de montagne (habits.js),
  // entrent par la porte en secouant la neige de leurs bottes : six couples, un accordéoniste, trois sous un plaid sur le
  // canapé de la mezzanine, un spectateur à la fenêtre, et un timide qui attend contre le mur avant d'oser (au 2e refrain).
  // Aux couplets, les couples se promènent et bavardent ; aux refrains, ils dansent un slow (un tour l'un autour de
  // l'autre, un tour sous le bras, une révérence en fin de phrase), des cœurs montent, il neige doucement dans la salle ;
  // au couplet 2, le serveur fait sa tournée et chacun reçoit son chocolat (les joueurs aussi) ; à la grande montée, tout
  // le monde se met en ligne à l'avant et se balance ensemble, une aurore boréale apparaît derrière les vitres ; à la
  // respiration, tout se fige ; au final, les couples se retrouvent, l'aurore envahit le plafond, le lustre s'embrase, un
  // grand flocon descend du plafond et éclate sur la dernière note, où tout le monde lève sa tasse. Les joueurs qui se
  // tiennent près de quelqu'un pendant un refrain dansent aussi.
  // Tout se déduit du départ (horloge commune) : chacun voit les mêmes invités, aux mêmes places, au même moment.
  const VEILLEE = { len: 161, bpm: 96.55, first: 0.075, from: 0.5, until: 0.5 + 5 / 60 };
  const TUNE = { dances: [[39.8, 59.7], [87.1, 136.8], [139.3, 159.2]], cocoa: 62.2, lift: 107, peak: [126.8, 131.8], breath: [136.8, 139.3], finale: 139.3, last: 159.2, end: 160.8 };
  const BAR_LEN = 240 / VEILLEE.bpm;
  const tuneBeat = (age) => ((age - VEILLEE.first) * VEILLEE.bpm) / 60;
  const danceAt = (age) => TUNE.dances.find(([a, b]) => age >= a && age < b) || null;
  // { at : son départ, en secondes sur l'horloge commune ; bar : la dernière mesure jouée ; cocoa, last, over : déjà fait }
  let veillee = null;
  const songOn = (t) => Boolean(veillee) && t - veillee.at >= 0 && t - veillee.at < VEILLEE.len;
  // L'heure du ciel (elle suit ?heure= quand on la force), sinon celle de l'appareil.
  const hourNow = () => {
    const hour = window.WorldSky?.state?.().hour;
    if (Number.isFinite(hour)) return hour;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  };

  // Un tirage de 0 à 1, le même chez tous pour une même veillée (seed) et un même numéro.
  const draw = (seed, n) => {
    let h = hash(`${seed}|${n}`);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x45d9f3b) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const shuffled = (list, seed, key) => list.map((v, i) => [draw(seed, key + i), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

  // Les invités : six couples sur le plancher, un musicien à l'accordéon près des bûches, trois sur le canapé de la
  // mezzanine sous un plaid, et un timide qui attend contre le mur avant d'oser rejoindre sa cavalière (au 2e refrain).
  // Tous les persos du Kafmonde (le Haricot, le Kafantôme, le Minou, le Gloop, le Bidule, Mochi), en habits d'hiver
  // (habits.js : bonnet, bonnet de lutin, chapka, bandeau, cache-oreilles, lunettes de ski, écharpe, snood, doudoune, pull).
  const COUPLE_SPOTS = [[330, 1082], [1012, 1094], [1215, 936], [1372, 1086], [1640, 1004], [668, 1102]];
  const COUPLE_GAP = 36;
  const ACCORDION = [1548, 905];
  const SOFA_SEATS = [1205, 1247, 1289];
  const SOFA_Y = 432;
  const SHY_WALL = [250, 965];
  const SHY_GO = 83.6;
  const ROW_LANE = 1078;
  const VEIL_NAMES = ["Gaspard", "Léonie", "Jules", "Margaux", "Basile", "Capucine", "Anatole", "Zélie", "Firmin", "Rosalie", "Augustin", "Mila",
    "Victor", "Lison", "Hector", "Albane", "Célestin", "Romy", "Barnabé", "Suzon", "Edmond", "Iris", "Marius", "Apolline", "Félicien", "Gisèle",
    "Ernest", "Philomène"];
  const WINTER = ["#c8262e", "#2f6fb4", "#f2c230", "#2e8f6a", "#6b3fa0", "#ff8fb0", "#e8743b", "#1f7a6b", "#24324f", "#efe8da", "#8a3b2a", "#4f8fd9"];
  const HAT_KINDS = ["bonnet", "bonnet", "bonnet-long", "chapka", "bandeau", "cache-oreilles"];
  // La tenue de l'invité i (habits.js), tirée pour cette veillée.
  function outfitOf(seed, i) {
    const r = (k) => draw(seed, k + i);
    const pickOf = (list, k) => list[Math.floor(r(k) * list.length)];
    const hatColor2 = pickOf(["#f4efe6", "#f4efe6", "#f2c230", "#e9e0d0"], "h2");
    return {
      hat: pickOf(HAT_KINDS, "hat"), hatColor: pickOf(WINTER, "hc"), hatColor2, pom: pickOf(["#f4efe6", "#f4efe6", hatColor2, "#ff8fb0"], "pom"),
      scarf: r("sc") < 0.12 ? null : r("sn") < 0.3 ? "snood" : "echarpe", scarfColor: pickOf(WINTER, "scc"), scarfStripe: pickOf(["#f4efe6", "#f2c230", "#24324f"], "scs"),
      top: r("top") < 0.15 ? null : r("tp") < 0.6 ? "doudoune" : "pull", topColor: pickOf(WINTER, "tc"), topColor2: "#f4efe6",
      goggles: r("gg") < 0.22 ? pickOf(["#ffb347", "#7ee0ff", "#c9a5ff"], "ggc") : null,
    };
  }
  const VEIL_COUNT = COUPLE_SPOTS.length * 2 + 2 + SOFA_SEATS.length;
  const VEIL_PEOPLE = Array.from({ length: VEIL_COUNT }, (_, i) => npc(`veillee-${i}`, "", { c: 0 }));
  let VEIL_GUESTS = [];
  const ENTRY = [[110, 922], [170, 1086]];
  const WALK = 250;
  const STOMP = 1.1;
  // Le chemin d'un point du plancher à un autre sans traverser de meuble : par l'avant de la salle quand l'un des deux est
  // plus au fond, et par la droite du coin salon (x 1540) pour ce qui est derrière lui.
  const behindSalon = ([x, lane]) => lane < 1050 && x > 1060 && x < 1530;
  function link(a, b) {
    const pts = [a];
    if (a[1] < 1050 || b[1] < 1050) {
      if (behindSalon(a)) pts.push([1540, a[1]], [1540, 1086]);
      else if (a[1] < 1050) pts.push([a[0], 1086]);
      if (behindSalon(b)) pts.push([1540, 1086], [1540, b[1]]);
      else if (b[1] < 1050) pts.push([b[0], 1086]);
    }
    pts.push(b);
    return pts;
  }
  // Par l'escalier jusqu'à la mezzanine (le chemin du serveur).
  const STAIRS_UP = [[1540, 1068], [1602, 900], [1752, 862], ...STEPS_UP, [1796, MEZ.front]];
  const lengthOf = (pts) => pts.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
  function along(pts, dist) {
    for (let i = 1; i < pts.length; i += 1) {
      const [x1, y1] = pts[i - 1];
      const [x2, y2] = pts[i];
      const seg = Math.hypot(x2 - x1, y2 - y1);
      if (dist <= seg || i === pts.length - 1) {
        const k = seg ? clamp(dist / seg, 0, 1) : 1;
        return { x: x1 + (x2 - x1) * k, lane: y1 + (y2 - y1) * k, d: x2 > x1 + 1 ? 1 : x2 < x1 - 1 ? -1 : 0 };
      }
      dist -= seg;
    }
    const [x, lane] = pts[pts.length - 1];
    return { x, lane, d: 0 };
  }
  // Un trajet fait en un temps donné (k de 0 à 1).
  const walked = (pts, k) => { const at = along(pts, lengthOf(pts) * clamp(k, 0, 1)); return { x: at.x, lane: at.lane, d: at.d || 1, moving: k > 0 && k < 1, tilt: 0, bob: 0 }; };

  // Le tirage d'une veillée : qui vient, quel perso, quelle tenue, quel rôle, avec qui, à quelle place, dans quel ordre.
  function lineupVeillee(seed) {
    const names = shuffled(VEIL_NAMES, seed, "nom");
    const spots = shuffled(COUPLE_SPOTS, seed, "piste");
    const order = shuffled(VEIL_PEOPLE.map((_, i) => i), seed, "porte");
    const persoShift = Math.floor(draw(seed, "perso") * 6);
    const shyCouple = Math.floor(draw(seed, "timide") * spots.length);
    VEIL_GUESTS = [];
    VEIL_PEOPLE.forEach((n, i) => {
      // Les six persos, à tour de rôle (le tirage décale qui commence).
      const p = 2 + ((i + persoShift) % 6);
      const look = { c: Math.floor(draw(seed, "c" + i) * (window.WorldArt?.COLORS?.length || 12)), e: Math.floor(draw(seed, "e" + i) * 3), h: 0, p, dress: window.WorldHabits?.dress(outfitOf(seed, i)) };
      n.name = n.person.name = names[i];
      n.look = n.person.look = look;
      n.person.drink = null;
      n.person.tchin = 0;
      n.person.emote = null;
      n.person.body.sit = false;
      const rank = order.indexOf(i);
      const g = { n, i, rank, enter: 0.8 + rank * 0.62, exit: TUNE.end + 1.2 + rank * 0.42, couple: -1, side: 0 };
      if (i < spots.length * 2) {
        const k = Math.floor(i / 2);
        const [cx, lane] = spots[k];
        g.side = i % 2 ? 1 : -1;
        g.couple = k;
        g.cx = cx;
        g.lane = lane;
        g.home = [cx + g.side * COUPLE_GAP, lane];
        g.role = k === shyCouple && g.side > 0 ? "shy" : "couple";
        g.alone = k === shyCouple && g.side < 0;
        g.stand = g.role === "shy" ? SHY_WALL : g.home;
        if (g.role === "shy") g.join = link(SHY_WALL, g.home);
      } else if (i === spots.length * 2) {
        g.role = "accordion";
        g.stand = ACCORDION;
        g.cx = ACCORDION[0];
        g.lane = ACCORDION[1];
      } else if (i === spots.length * 2 + 1) {
        // Un spectateur qui se réchauffe devant la fenêtre et applaudit les danseurs.
        g.role = "fan";
        g.stand = [1240, 870];
        g.cx = 1240;
        g.lane = 870;
      } else {
        g.role = "sofa";
        g.seat = SOFA_SEATS[i - spots.length * 2 - 2];
        g.cx = g.seat;
        g.lane = LANE.mezz;
      }
      g.path = g.role === "sofa" ? [...ENTRY, ...STAIRS_UP, [g.seat, MEZ.front]] : [ENTRY[0], ...link(ENTRY[1], g.stand)];
      g.back = g.path.slice().reverse();
      g.trip = lengthOf(g.path) / WALK;
      VEIL_GUESTS.push(g);
    });
    // La grande ligne de la montée : ceux du plancher, rangés de gauche à droite comme ils sont, au bord de l'avant.
    const floor = VEIL_GUESTS.filter((g) => g.home).sort((a, b) => a.home[0] - b.home[0]);
    floor.forEach((g, k) => {
      g.row = [250 + (k * 1450) / Math.max(1, floor.length - 1), ROW_LANE + (k % 2 ? 12 : -4)];
      g.toRow = link(g.home, g.row);
      g.fromRow = link(g.row, g.home);
    });
  }
  const VEIL_DONE = TUNE.end + 1.2 + VEIL_COUNT * 0.42 + 24;
  const ROW_IN = 3.4;
  const ROW_OUT = 2.6;

  // Le balancement commun (sw : de -1 à 1, une mesure pour aller et revenir) ; figé à la respiration.
  const frozen = (age) => (age >= TUNE.breath[0] && age < TUNE.breath[1] ? TUNE.breath[0] : age);
  function swayAt(age) {
    const a = frozen(age);
    const beat = tuneBeat(a);
    const dance = danceAt(a);
    const amp = dance ? clamp(Math.min((a - dance[0]) / 1.2, (dance[1] - a) / 1.2), 0.35, 1) : 0.35;
    return { sw: Math.sin((beat * Math.PI) / 2) * amp, amp, beat, a };
  }
  // Un couple (ou le timide, ou sa cavalière) chez lui : le slow aux refrains, la promenade aux couplets.
  function coupleAt(g, age) {
    const { sw, amp, beat, a } = swayAt(age);
    const dance = danceAt(a);
    const alone = g.alone && a < SHY_GO + 3.4;
    // Promenade : le couple glisse doucement d'un côté puis de l'autre (aux couplets), ou dérive (aux refrains).
    const drift = (dance ? 26 : 44) * Math.sin(((a - VEILLEE.first) / BAR_LEN / 8) * TAU + g.couple * 1.3);
    const speed = Math.abs((dance ? 26 : 44) * Math.cos(((a - VEILLEE.first) / BAR_LEN / 8) * TAU + g.couple * 1.3) * (TAU / (BAR_LEN * 8)));
    let spin = 0;
    let twirl = 0;
    let dip = 0;
    if (dance && !alone) {
      const bars = (a - dance[0]) / BAR_LEN;
      const finale = dance[0] >= TUNE.finale;
      const phrase = finale ? (bars % 2) * 2 : bars % 4;
      if (phrase < 2) spin = smooth(0, 2, phrase);
      else if (phrase < 3) twirl = phrase - 2;
      else if (phrase >= 3.5) dip = Math.sin(((phrase - 3.5) / 0.5) * Math.PI);
    }
    const th = spin * TAU;
    const x = (alone ? g.cx : g.cx + g.side * COUPLE_GAP * Math.cos(th)) + drift + sw * 7;
    const lane = g.lane + g.side * 15 * Math.sin(th);
    let d = alone ? (Math.sin(a * 0.5) > 0 ? 1 : -1) : -g.side * Math.sign(Math.cos(th) || 1);
    let tilt = sw * 0.065;
    let emote = dance ? [2, 0, 4, 2][(g.couple + Math.floor(a / 3.4)) % 4] : null;
    // Le tour sous le bras : la cavalière (side +1) tourne sur elle-même, le cavalier lève le bras.
    if (twirl > 0) {
      if (g.side > 0) d = Math.sin(twirl * Math.PI * 4) >= 0 ? -1 : 1;
      else emote = 0;
    }
    // La révérence en fin de phrase : elle se penche en arrière, il se penche vers elle.
    if (dip > 0) tilt += g.side > 0 ? 0.34 * dip : 0.12 * dip;
    if (alone) emote = a > 70 ? 7 : null;
    return { x, lane, d, moving: !dance && speed > 9, speed: 60, tilt, bob: (1 - Math.cos(beat * Math.PI)) * 1.2 * amp, emote };
  }
  // Où est l'invité g à l'âge age, et ce qu'il fait : null s'il n'est pas (encore, ou plus) là.
  function veilGuestAt(g, age) {
    if (age < g.enter) return null;
    if (age >= g.exit) {
      const dist = (age - g.exit) * WALK;
      if (dist >= g.trip * WALK) return null;
      const at = along(g.back, dist);
      return { x: at.x, lane: at.lane, d: at.d || -1, moving: true, tilt: 0, bob: 0 };
    }
    // En entrant : on tape ses bottes et on secoue la neige, puis on marche jusqu'à sa place.
    const since = age - g.enter;
    if (since < STOMP) {
      const [x, lane] = ENTRY[0];
      return { x, lane, d: 1, moving: false, tilt: Math.sin(since * 26) * 0.07, bob: Math.abs(Math.sin(since * 16)) * 3, stomp: true };
    }
    const dist = (since - STOMP) * WALK;
    if (dist < g.trip * WALK) {
      const at = along(g.path, dist);
      return { x: at.x, lane: at.lane, d: at.d || 1, moving: true, tilt: 0, bob: 0 };
    }
    const { sw, beat, a } = swayAt(age);
    const dance = danceAt(a);
    if (g.role === "sofa") {
      // Assis sous le plaid : on se balance d'une épaule à l'autre, on lève les bras au plus fort du morceau.
      const peak = a >= TUNE.peak[0] && a < TUNE.peak[1];
      return { x: g.seat, lane: LANE.mezz, y: SOFA_Y, d: g.seat < 1247 ? 1 : -1, sit: true, tilt: sw * (dance ? 0.08 : 0.03), bob: 0, emote: peak ? 0 : dance ? 2 : null };
    }
    if (g.role === "accordion") {
      const playing = a >= 6;
      return { x: ACCORDION[0], lane: ACCORDION[1], d: -1, moving: false, tilt: sw * 0.09, bob: playing ? Math.abs(Math.sin(beat * Math.PI)) * 2.4 : 0, accordion: playing, beat, emote: dance ? 0 : null };
    }
    if (g.role === "fan") {
      // Le spectateur : il se réchauffe à la fenêtre, se retourne pour regarder danser, applaudit aux refrains.
      return { x: g.cx + sw * 4, lane: g.lane, d: dance ? -1 : (Math.floor(a / 9) % 2 ? 1 : -1), moving: false, tilt: sw * 0.05, bob: dance ? Math.abs(Math.sin(beat * Math.PI * 2)) * 2 : 0, emote: dance ? 1 : null, clap: Boolean(dance) };
    }
    // Ceux du plancher : la grande ligne de la montée, et le retour en couple au final.
    if (g.row) {
      if (a >= TUNE.lift && a < TUNE.lift + ROW_IN) return walked(g.toRow, (a - TUNE.lift) / ROW_IN);
      if (a >= TUNE.lift + ROW_IN && a < TUNE.finale) {
        // Tous ensemble, épaule contre épaule, face au milieu de la salle : le même balancement, plus grand au plus fort.
        const peak = a >= TUNE.peak[0] && a < TUNE.peak[1];
        const big = peak ? 1.8 : 1;
        return { x: g.row[0] + sw * 9 * big, lane: g.row[1], d: g.row[0] < 980 ? 1 : -1, moving: false, tilt: sw * 0.1 * big, bob: (1 - Math.cos(beat * Math.PI)) * 2 * big, emote: peak ? 1 : 2 };
      }
      if (a >= TUNE.finale && a < TUNE.finale + ROW_OUT) return walked(g.fromRow, (a - TUNE.finale) / ROW_OUT);
    }
    // Le timide : il attend contre le mur, puis traverse la salle pour rejoindre sa cavalière, juste avant le 2e refrain.
    if (g.role === "shy" && a < SHY_GO + 3.4) {
      if (a < SHY_GO) return { x: SHY_WALL[0], lane: SHY_WALL[1], d: Math.sin(a * 0.4) > 0 ? 1 : -1, moving: false, tilt: sw * 0.03, bob: 0, emote: a > 60 ? 7 : null };
      return walked(g.join, (a - SHY_GO) / 3.4);
    }
    return coupleAt(g, age);
  }

  // L'accordéon, dans les mains du musicien (dans le repère du perso, tourné à droite) : deux claviers et un soufflet qui
  // s'ouvre et se ferme sur les temps.
  function drawAccordion(ctx, person, beat) {
    const top = topOf(person);
    const open = 9 + 7 * (0.5 + 0.5 * Math.sin(beat * Math.PI));
    ctx.save();
    ctx.translate(6, -top * 0.4);
    ctx.scale(1.3, 1.3);
    ctx.lineJoin = "round";
    // Le soufflet : des plis clairs et foncés.
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-open / 2 + (i * open) / n, -9);
      ctx.lineTo(-open / 2 + ((i + 0.5) * open) / n, -10.5);
      ctx.lineTo(-open / 2 + ((i + 1) * open) / n, -9);
      ctx.lineTo(-open / 2 + ((i + 1) * open) / n, 9);
      ctx.lineTo(-open / 2 + ((i + 0.5) * open) / n, 10.5);
      ctx.lineTo(-open / 2 + (i * open) / n, 9);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? "#3a2a4a" : "#c8262e";
      ctx.fill();
    }
    ctx.strokeStyle = Ink.INK;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-open / 2, -10, open, 20);
    // Les deux claviers.
    for (const side of [-1, 1]) {
      const x = side * (open / 2 + 3);
      ctx.beginPath();
      ctx.roundRect(x - 3, -11, 6, 22, 1.5);
      ctx.fillStyle = "#f4efe6";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = side > 0 ? "#1f1226" : "#c9a24a";
      for (let k = 0; k < 4; k += 1) {
        ctx.beginPath();
        ctx.arc(x, -7 + k * 4.6, 1.1, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // Le plaid sur les genoux des trois du canapé : un tartan rouge, une frange.
  function drawPlaid(c) {
    {
      c.save();
      c.scale(K, K);
      c.beginPath();
      c.moveTo(1180, 410);
      c.quadraticCurveTo(1246, 398, 1314, 410);
      c.lineTo(1310, 442);
      c.quadraticCurveTo(1246, 450, 1184, 442);
      c.closePath();
      c.fillStyle = "#b8232c";
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "rgba(20, 30, 60, .35)";
      for (let x = 1186; x < 1314; x += 18) c.fillRect(x, 400, 6, 50);
      for (let y = 412; y < 448; y += 12) c.fillRect(1176, y, 140, 4);
      c.fillStyle = "rgba(255, 230, 160, .45)";
      for (let x = 1193; x < 1314; x += 18) c.fillRect(x, 400, 1.4, 50);
      c.restore();
      c.lineWidth = 2.4;
      c.strokeStyle = Ink.INK;
      c.stroke();
      c.strokeStyle = "#f4efe6";
      c.lineWidth = 1.4;
      c.beginPath();
      for (let x = 1188; x < 1310; x += 5) {
        c.moveTo(x, 444);
        c.lineTo(x + 0.6, 450);
      }
      c.stroke();
      c.restore();
    }
  }
  function addVeilGuests(t, now, dt) {
    if (!veillee) return;
    const age = t - veillee.at;
    const Art = window.WorldArt;
    if (!Art) return;
    let seated = 0;
    for (const g of VEIL_GUESTS) {
      const at = veilGuestAt(g, age);
      g.now = null;
      if (!at) continue;
      const { n } = g;
      pose(n, at.moving, at.d, at.moving ? at.speed || 150 : 0, dt);
      n.person.body.sit = Boolean(at.sit);
      if (at.emote !== undefined && at.emote !== null) n.person.emote = { e: at.emote, at: now - ((age % 3.4) * 1000), until: now + 500 };
      else n.person.emote = null;
      // Les mains qui applaudissent (gestes.js) pour le spectateur, aux refrains.
      const clap = window.WorldGestes?.LIST?.findIndex?.((x) => x?.id === "clap") ?? -1;
      if (at.clap && clap >= 0 && !(n.person.gesture && now < n.person.gesture.until)) n.person.gesture = { g: clap, at: now, until: now + 2000 };
      if (at.sit) seated += 1;
      // En entrant, la neige tombe de ses épaules.
      if (at.stomp && g.stomped !== veillee.at) {
        g.stomped = veillee.at;
        puff("snow", at.x, at.lane - 120, t, { n: 9, spread: 40, up: 30, r: 3.2, life: 1 });
      }
      const sc = scaleAt(at.lane);
      const feet = at.y ?? at.lane;
      const half = HALF * sc / K;
      const top = feet - (topOf(n.person) + 30) * sc / K;
      g.now = { x: at.x, lane: at.lane, head: top + 20 };
      add(at.lane, at.x - half, top, at.x + half, feet + (at.sit ? 30 : 10) * sc / K, (ctx) => {
        ctx.save();
        ctx.translate(P(at.x), P(feet) - at.bob);
        ctx.rotate(at.tilt);
        ctx.scale(sc, sc);
        Art.drawCharacter(ctx, n.person, 0, 0, now);
        if (at.accordion) {
          ctx.scale(at.d, 1);
          drawAccordion(ctx, n.person, at.beat);
        }
        ctx.restore();
      });
    }
    if (seated >= 2) add(LANE.mezz + 0.2, 1176, 396, 1318, 452, drawPlaid);
  }

  function startVeillee(at, t) {
    if (!Number.isFinite(at) || !Number.isFinite(t) || t - at >= VEILLEE.len || veillee?.at === at) return;
    const fresh = t - at < 3;
    veillee = { at, bar: null, cocoa: t - at > TUNE.cocoa, last: t - at > TUNE.last, over: false };
    lineupVeillee(at);
    window.WorldSound?.setChaletVeillee?.(at * 1000);
    if (fresh) {
      say("veillee", 1000, 170, "♪ LA VEILLÉE COMMENCE…", t, { big: true, dur: 3.6, color: "#ffd98a" });
      puff("heart", 1000, 260, t, { n: 10, spread: 260, up: 40, r: 7, life: 3.2 });
    }
  }

  // Le secret des suspensions : quinze sauts sur la grande (à gauche), puis quinze sur la petite (à sa droite).
  // Le compte est le mien ; il repart de zéro si je reste LAMP_VEILLEE.gap secondes sans retoucher la bonne. Elles
  // donnent des indices.
  const LAMP_VEILLEE = { steps: [["lampe1", 15], ["lampe2", 15]], gap: 40 };
  const LAMP_TIP = { lampe1: [284, 330], lampe2: [458, 372] };
  const lampCount = { step: 0, n: 0, at: -99 };
  function lampVeillee(id, t) {
    if (songOn(t)) return;
    if (t - lampCount.at > LAMP_VEILLEE.gap) Object.assign(lampCount, { step: 0, n: 0 });
    const [want, hits] = LAMP_VEILLEE.steps[lampCount.step];
    if (id !== want) return;
    lampCount.at = t;
    lampCount.n += 1;
    const n = lampCount.n;
    const hint = (lamp, text) => say("lampe-secret", LAMP_TIP[lamp][0], LAMP_TIP[lamp][1], text, t, { dur: 2, color: "#ffd98a" });
    if (lampCount.step === 0 && n === 8) hint(id, "Elle tinte…");
    if (lampCount.step === 1 && n === 8) hint(id, "Elle aussi, elle tinte…");
    if (lampCount.step === 1 && n === 13) hint(id, "Encore un peu…");
    if (n < hits) return;
    lampCount.step += 1;
    lampCount.n = 0;
    sfx("tintement", LAMP_TIP[id][0], LAMP_TIP[id][1], 0.6);
    if (lampCount.step < LAMP_VEILLEE.steps.length) {
      hint(LAMP_VEILLEE.steps[lampCount.step][0], "Et moi ?");
      return;
    }
    Object.assign(lampCount, { step: 0, n: 0 });
    if (!Maps.share?.("veillee", { on: 1 }, true)) startVeillee(t, t);
  }

  // Ce qui suit la musique : une fois par mesure (les suspensions, les cœurs, les braises), le chocolat, la dernière note.
  // Les joueurs qui se tiennent tout près d'un invité ou d'un autre joueur, immobiles, pendant un refrain : ils dansent
  // (body.dance, comme la touche danse ; on ne défait que ce qu'on a fait).
  const veilDancers = new Set();
  function veilDance(crowd, t) {
    const age = veillee ? t - veillee.at : -1;
    const on = Boolean(veillee) && danceAt(age) && age < VEILLEE.len;
    for (const person of crowd) {
      const b = person.body;
      let near = false;
      if (on && b.ground && !b.sit && Math.abs(b.vx) < 5) {
        near = crowd.some((o) => o !== person && Math.abs(o.body.x - b.x) < P(110) && Math.abs(o.body.y - b.y) < P(40))
          || VEIL_GUESTS.some((g) => g.now && Math.abs(P(g.now.x) - b.x) < P(110) && Math.abs(P(g.now.lane) - b.y) < P(40));
      }
      if (near && !b.dance) {
        b.dance = true;
        veilDancers.add(person);
      } else if (!near && veilDancers.has(person)) {
        b.dance = false;
        veilDancers.delete(person);
      }
    }
    for (const person of veilDancers) if (!crowd.includes(person)) veilDancers.delete(person);
  }
  // Ce qu'on se dit entre deux refrains.
  const VEIL_CHAT = window.WorldMaps.noel(["Tu danses ?", "Il neige encore.", "Ce chocolat…", "Chut. J'adore ce passage.", "T'as froid ?", "Elle te va bien, ta chapka.",
    "On reste jusqu'à la fin ?", "Regarde le feu.", "Mes bottes sont trempées.", "Demain, on skie ?", "Tu sens la cannelle ?", "Encore une chanson."], ["Tu danses ? C'est Noël.", "Il neige encore.", "Ce chocolat… c'est un cadeau.", "Chut. J'adore ce chant.", "T'as froid ? Prends mon écharpe.", "Il te va bien, ton bonnet de Noël.",
    "On reste jusqu'à minuit ?", "Regarde le sapin.", "Mes bottes sont pleines de neige.", "Demain, on ouvre les cadeaux ?", "Tu sens le pain d'épices ?", "Encore un chant de Noël."]);
  function veilleeStep(t, now, crowd) {
    veilDance(crowd, t);
    if (!veillee) return;
    const age = t - veillee.at;
    if (age >= VEILLEE.len && !veillee.over) {
      veillee.over = true;
      window.WorldSound?.setChaletVeillee?.(null);
      say("veillee", 1000, 170, "Bonne nuit, le chalet.", t, { dur: 3, color: "#ffd98a" });
    }
    if (age > VEIL_DONE) {
      veillee = null;
      for (const g of VEIL_GUESTS) {
        g.n.person.drink = null;
        g.now = null;
      }
      return;
    }
    if (age < 0 || age >= VEILLEE.len) return;
    const dance = danceAt(age);
    const bar = Math.floor((age - VEILLEE.first) / BAR_LEN);
    const half = Math.floor((age - VEILLEE.first) / (BAR_LEN / 2));
    const finale = age >= TUNE.finale && age < TUNE.last;
    if (veillee.bar !== (finale ? half : bar)) {
      veillee.bar = finale ? half : bar;
      if (dance) {
        // Les suspensions, le lustre et les pommes de pin se balancent en mesure.
        bump("lampe1", t, 0.05);
        bump("lampe2", t, 0.06);
        bump("lustre", t, 0.012);
        CONES.forEach((cone, i) => { if ((bar + i) % 2 === 0) bump(cone.id, t, 0.18); });
        // Des cœurs au-dessus de chaque couple (plus nombreux au fil du morceau), et des joueurs qui dansent à deux.
        const many = dance === TUNE.dances[0] ? 1 : dance === TUNE.dances[1] ? (age >= TUNE.lift ? 2 : 1) : 2;
        const row = age >= TUNE.lift && age < TUNE.finale;
        const seen = new Set();
        for (const g of VEIL_GUESTS) {
          if (!g.now || age < g.enter + STOMP + g.trip) continue;
          if (row) {
            // En ligne : des cœurs ici et là au-dessus de la rangée.
            if (g.row && (g.i + bar) % 3 === 0) puff("heart", g.now.x, g.now.head - 14, t, { n: 1, spread: 20, up: 34, r: 9 + Math.random() * 3, life: 3 });
            continue;
          }
          if (g.couple < 0 || seen.has(g.couple) || (g.couple >= 0 && VEIL_GUESTS.some((o) => o.couple === g.couple && o.role === "shy" && age < SHY_GO + 3.4))) continue;
          seen.add(g.couple);
          puff("heart", g.now.x - g.side * COUPLE_GAP * 0.8, g.now.head - 14, t, { n: many, spread: 40, up: 34, r: 9 + Math.random() * 3, life: 3 });
        }
        for (const person of crowd) {
          const b = person.body;
          if (!b.dance) continue;
          const sc = scaleAt(laneOf(b) / K);
          puff("heart", b.x / K, headOf(person, sc) - 20, t, { n: 1, spread: 16, up: 30, r: 9, life: 2.6 });
        }
        // Des braises qui montent du feu.
        puff("ember", 1687, 420, t, { n: finale ? 7 : 4, spread: 60, up: 120, r: 3, life: 1.8 });
      } else if (bar % 2 === 0 && age > 12 && age < TUNE.lift) {
        // Entre deux refrains : on bavarde, deux par deux.
        const talkers = VEIL_GUESTS.filter((g) => g.now && g.couple >= 0 && g.role === "couple" && age > g.enter + STOMP + g.trip);
        if (talkers.length) {
          const g = talkers[Math.floor(draw(veillee.at, "parle" + bar) * talkers.length)];
          say(`veil-${g.i}`, g.now.x, g.now.head - 6, VEIL_CHAT[Math.floor(draw(veillee.at, "phrase" + bar) * VEIL_CHAT.length)], t, { dur: 2.6 });
        }
      }
      // L'accordéon : des notes qui s'envolent.
      const acc = VEIL_GUESTS.find((g) => g.role === "accordion" && g.now);
      if (acc && age >= 6 && !(age >= TUNE.breath[0] && age < TUNE.breath[1])) puff("music", acc.now.x - 24, acc.now.head + 46, t, { n: 1, spread: 10, up: 26, r: 5.5, life: 2.4, vx: -10 });
    }
    // Le chocolat de la maison : à tous les invités, et aux joueurs qui n'ont rien en main (le serveur en ligne le donne).
    if (!veillee.cocoa && age >= TUNE.cocoa) {
      veillee.cocoa = true;
      say("serveur", serverPos.x, serverHead(), "Chocolat chaud pour tout le monde !", t, { dur: 3.4 });
      sfx("clink", serverPos.x, 780, 0.7);
    }
    // Le mien : à l'annonce, ou en arrivant après (une fois par veillée, le serveur en ligne y veille).
    if (age >= TUNE.cocoa && age < VEILLEE.len - 10 && veillee.mine !== veillee.at) {
      veillee.mine = veillee.at;
      Maps.round?.("chocolat-chalet");
    }
    if (age >= TUNE.cocoa) {
      for (const g of VEIL_GUESTS) {
        // Le serveur passe de l'un à l'autre : chacun reçoit sa tasse à son tour (sauf le musicien, les mains prises).
        if (g.n.person.drink || g.role === "accordion" || age < g.enter + STOMP + g.trip || age < TUNE.cocoa + 1 + g.rank * 0.5) continue;
        g.n.person.drink = { i: "chocolat-chalet", at: now, until: now + (TUNE.end + 8 - age) * 1000, ready: now + 300 };
        if (g.now) puff("snow", g.now.x, g.now.head + 20, t, { n: 3, spread: 12, up: 40, r: 2.2, life: 0.8 });
      }
    }
    // La dernière note : tout le monde lève sa tasse.
    if (!veillee.last && age >= TUNE.last) {
      veillee.last = true;
      for (const g of VEIL_GUESTS) g.n.person.tchin = now + g.rank * 50;
      // Le grand flocon éclate.
      puff("snow", 1000, FLAKE_STOP, t, { n: 46, spread: 120, up: 200, r: 3.4, life: 2.6 });
      puff("spark", 1000, FLAKE_STOP, t, { n: 24, spread: 80, up: 160, r: 3.2, life: 1.8 });
      say("veillee", 1000, 170, "♥ DOUCE NUIT ♥", t, { big: true, dur: 4, color: "#ffb3c8" });
      puff("heart", 1000, 520, t, { n: 26, spread: 900, up: 70, r: 8, life: 3.6 });
      sfx("tintement", 1000, 700, 0.9);
      sfx("clink", 800, 900, 0.6);
    }
  }

  // ---------- Les lumières de la veillée ----------
  // La part de pénombre (la salle tamisée à la lueur du feu), de 0 à 1 ; elle revient doucement après la dernière note.
  function veilDim(t) {
    if (!veillee) return 0;
    const age = t - veillee.at;
    if (age < 0) return 0;
    const breath = age >= TUNE.breath[0] && age < TUNE.breath[1] ? 0.12 : 0;
    return Math.min(smooth(0, 6, age), 1 - smooth(TUNE.end - 0.5, TUNE.end + 4, age)) * (0.48 + breath);
  }
  // L'aurore boréale : derrière les vitres à la grande montée, partout au final.
  function auroraAt(t) {
    if (!veillee) return 0;
    const age = t - veillee.at;
    return Math.min(smooth(TUNE.lift - 2, TUNE.lift + 6, age) * 0.6 + smooth(TUNE.finale - 0.3, TUNE.finale + 2.5, age) * 0.4, 1 - smooth(TUNE.end, TUNE.end + 5, age));
  }
  // Au plafond, seulement au final.
  function ceilingAurora(t) {
    if (!veillee) return 0;
    const age = t - veillee.at;
    return Math.min(smooth(TUNE.finale - 0.3, TUNE.finale + 3, age), 1 - smooth(TUNE.end - 1, TUNE.end + 4, age));
  }
  // Le feu attisé : plus haut aux refrains, et qui bat la mesure.
  function veilFire(t) {
    if (!songOn(t)) return 0;
    const age = t - veillee.at;
    const beat = tuneBeat(age);
    const pulse = Math.pow(Math.max(0, Math.cos(beat * Math.PI)), 6);
    if (age >= TUNE.breath[0] && age < TUNE.breath[1]) return -0.35;
    return danceAt(age) ? 0.35 + 0.18 * pulse : 0.15;
  }
  // Le lustre qui s'embrase au final, sur chaque temps.
  function veilLustre(t) {
    if (!songOn(t)) return 0;
    const age = t - veillee.at;
    if (age < TUNE.finale) return 0;
    const beat = tuneBeat(age);
    return 0.5 + 0.35 * Math.pow(Math.max(0, Math.cos(beat * Math.PI)), 4);
  }
  // La neige dans la salle (de 0 à 1) : légère au couplet, plus dense aux refrains, abondante au final.
  function snowAt(t) {
    if (!veillee) return 0;
    const age = t - veillee.at;
    if (age < 6) return 0;
    let v = 0.25;
    for (const [a, b] of TUNE.dances) v = Math.max(v, Math.min(smooth(a - 1, a + 1.5, age), 1 - smooth(b - 0.5, b + 2, age)) * (a >= TUNE.finale ? 1 : a >= 80 ? 0.85 : 0.65));
    return v * (1 - smooth(TUNE.end, TUNE.end + 6, age)) * smooth(6, 10, age);
  }
  const ROOM_FLAKES = Array.from({ length: 150 }, (_, i) => ({ x: rand(i + 301), y: rand(i + 401), r: 2 + rand(i + 501) * 3.4, v: 0.018 + rand(i + 601) * 0.03, sway: rand(i + 701) * TAU, near: rand(i + 801) }));
  const MOTES = Array.from({ length: 34 }, (_, i) => ({ x: rand(i + 901), y: rand(i + 951), v: 0.012 + rand(i + 999) * 0.02, sway: rand(i + 1049) * TAU }));
  // L'horloge de la neige : elle s'arrête presque à la respiration (tout se fige), et repart.
  let flakeClock = 0;
  let flakeAt = null;
  function veilleeFront(c, t) {
    if (!veillee) return;
    const age = t - veillee.at;
    const dt = flakeAt === null ? 0 : clamp(t - flakeAt, 0, 0.1);
    flakeAt = t;
    const breath = age >= TUNE.breath[0] && age < TUNE.breath[1];
    flakeClock += dt * (breath ? 0.04 : 1);
    const fc = flakeClock;
    // Le début du final : une vague de lumière dorée qui part du feu et envahit la salle.
    if (age >= TUNE.finale && age < TUNE.finale + 2.4) {
      const k = (age - TUNE.finale) / 2.4;
      glow(c, 1687, 420, 300 + k * 1500, 0.55 * (1 - k), "255, 210, 140", 0.8);
    }
    // Le plafond : des voiles d'aurore qui ondulent (vert, turquoise, violet).
    const ceil = ceilingAurora(t);
    if (ceil > 0.01) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const bands = [["90, 255, 170", 70, 0], ["80, 220, 255", 140, 1.7], ["190, 120, 255", 215, 3.1]];
      // Peint en petit puis agrandi : les bords des voiles se fondent d'eux-mêmes.
      const soft = softLayer("plafond", 2040, 560, 0.08, (o) => {
        o.translate(20, 0);
        for (const [rgb, y0, ph] of bands) {
          // Trois plis par voile, décalés : d'un seul tenant chacun (pas de bandes qui se chevauchent).
          for (let f = 0; f < 3; f += 1) {
            const q = ph + f * 0.9;
            const topAt = (x) => y0 + f * 12 + Math.sin(x * 0.004 + t * 0.5 + q) * 46 + Math.sin(x * 0.011 - t * 0.8 + q) * 18;
            auroraVeil(o, -20, 2020, 40, topAt, 120 + f * 20, rgb, (f ? 0.11 : 0.19) * ceil * (0.85 + 0.15 * Math.sin(t * 1.3 + q)));
          }
        }
      });
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(soft, -20, 0, 2040, 560);
      c.restore();
    }
    // La lumière de l'aurore qui entre par les vitres (dessinée ici, par-dessus la pénombre : la nuit l'éteindrait), et
    // ses rideaux dans le haut des vitres, au-dessus des montagnes.
    const au = auroraAt(t);
    for (const [x, y, w, h] of WINDOWS) auroraWindow(c, x, y, w, h, t);
    if (au > 0.01) {
      const shift = (Math.sin(t * 0.7) + 1) / 2;
      const rgb = `${Math.round(mix(90, 170, shift))}, ${Math.round(mix(255, 140, shift))}, ${Math.round(mix(180, 255, shift))}`;
      glow(c, 1227, 660, 260, 0.22 * au, rgb, 0.9);
      glow(c, 1286, 320, 200, 0.2 * au, rgb, 0.9);
      glow(c, 100, 640, 220, 0.12 * au, rgb, 1.4);
    }
    // Le grand flocon du final : il descend lentement du plafond jusqu'à la dernière note, où il éclate.
    if (age >= FLAKE_FROM && age < TUNE.last) {
      const k = smooth(FLAKE_FROM, TUNE.last, age);
      const a = smooth(FLAKE_FROM, FLAKE_FROM + 2, age);
      giantFlake(c, 1000 + Math.sin(age * 0.7) * 34, mix(-70, FLAKE_STOP, k), 38 + 6 * Math.sin(tuneBeat(age) * Math.PI), age * 0.35, a);
    }
    // La lueur du feu et des bougies sur la piste : les danseurs ressortent de la pénombre (plus chaude aux refrains).
    const warm = Math.min(smooth(0, 6, age), 1 - smooth(TUNE.end - 0.5, TUNE.end + 4, age));
    if (warm > 0.01) {
      c.save();
      c.globalCompositeOperation = "screen";
      const lift = danceAt(age) ? 1 : 0.75;
      glow(c, 1000, 1030, 1050, 0.24 * warm * lift, WARM, 0.32);
      glow(c, 1500, 900, 520, 0.22 * warm * lift, FIRE, 0.5);
      glow(c, 420, 980, 480, 0.18 * warm * lift, FLAME, 0.45);
      glow(c, 1250, 470, 420, 0.16 * warm, WARM, 0.4);
      c.restore();
    }
    // La respiration : tout se fige, les bords de la salle s'assombrissent.
    const hold = Math.min(smooth(TUNE.breath[0] - 0.2, TUNE.breath[0] + 0.5, age), 1 - smooth(TUNE.breath[1] - 0.4, TUNE.breath[1] + 0.3, age));
    if (hold > 0.01) {
      const v = c.createRadialGradient(1000, 640, 260, 1000, 640, 1150);
      v.addColorStop(0, "rgba(8, 6, 20, 0)");
      v.addColorStop(1, `rgba(8, 6, 20, ${(0.62 * hold).toFixed(3)})`);
      c.fillStyle = v;
      c.fillRect(0, 0, 2000, 1126);
    }
    // Les braises dorées qui flottent dans la salle.
    const sn = snowAt(t);
    if (sn > 0.01) {
      c.save();
      c.globalCompositeOperation = "lighter";
      for (const m of MOTES) {
        const y = 1126 - ((m.y + fc * m.v) % 1) * 1200;
        const x = m.x * 2000 + Math.sin(fc * 0.6 + m.sway) * 26;
        const tw = 0.5 + 0.5 * Math.sin(t * 3 + m.sway * 5);
        glow(c, x, y, 9 + tw * 5, 0.5 * sn * tw, "255, 196, 110");
      }
      c.restore();
      // La neige : des flocons lents, éclairés en doré près du feu et des lampes.
      for (const f of ROOM_FLAKES) {
        const y = ((f.y + fc * f.v) % 1) * 1200 - 60;
        const x = ((f.x + Math.sin(fc * 0.5 + f.sway) * 0.012) % 1) * 2000;
        const r = f.r * (0.7 + f.near * 0.7);
        c.fillStyle = `rgba(255, 246, 232, ${(0.9 * sn * (0.55 + f.near * 0.45)).toFixed(3)})`;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
    }
  }
  // Derrière les vitres : les rideaux de l'aurore, entre le ciel et les montagnes.
  function auroraWindow(c, x, y, w, h, t) {
    const au = auroraAt(t);
    if (au < 0.01) return;
    c.save();
    c.beginPath();
    c.rect(x - 2, y - 2, w + 4, h * 0.62);
    c.clip();
    c.globalCompositeOperation = "lighter";
    const soft = softLayer(`vitre-${x}`, w + 8, h, 0.3, (o) => {
      o.translate(-(x - 4), -y);
      for (const [rgb, ph, base] of [["90, 255, 170", 0, 0.1], ["120, 200, 255", 2.1, 0.24], ["200, 130, 255", 4.2, 0.03]]) {
        const topAt = (xx) => y + h * base + Math.sin(xx * 0.06 + t * 0.9 + ph) * 7 + Math.sin(xx * 0.13 - t * 1.4) * 3;
        auroraVeil(o, x - 4, x + w + 4, 6, topAt, h * 0.3, rgb, 0.5 * au);
      }
    });
    c.imageSmoothingEnabled = true;
    c.drawImage(soft, x - 4, y, w + 8, h);
    c.restore();
  }
  // Un petit calque de travail (un par usage), effacé puis repeint à l'échelle k, en lumière additive.
  const softBufs = new Map();
  function softLayer(key, w, h, k, paint) {
    let b = softBufs.get(key);
    if (!b) {
      const cv = document.createElement("canvas");
      cv.width = Math.max(2, Math.ceil(w * k));
      cv.height = Math.max(2, Math.ceil(h * k));
      b = { cv, c: cv.getContext("2d") };
      softBufs.set(key, b);
    }
    b.c.setTransform(1, 0, 0, 1, 0, 0);
    b.c.clearRect(0, 0, b.cv.width, b.cv.height);
    b.c.setTransform(k, 0, 0, k, 0, 0);
    b.c.globalCompositeOperation = "lighter";
    paint(b.c);
    return b.cv;
  }
  // Un voile d'aurore : d'un seul tenant, le haut qui ondule (topAt), la lumière qui s'éteint vers le bas sur tall.
  function auroraVeil(c, x0, x1, step, topAt, tall, rgb, alpha) {
    if (alpha < 0.005) return;
    let mean = 0;
    let n = 0;
    c.beginPath();
    for (let x = x0; ; x += step) {
      const xx = Math.min(x, x1);
      const y = topAt(xx);
      mean += y;
      n += 1;
      if (n === 1) c.moveTo(xx, y);
      else c.lineTo(xx, y);
      if (xx >= x1) break;
    }
    mean /= n;
    c.lineTo(x1, mean + tall * 1.6);
    c.lineTo(x0, mean + tall * 1.6);
    c.closePath();
    const g = c.createLinearGradient(0, mean - tall * 0.35, 0, mean + tall * 1.3);
    g.addColorStop(0, `rgba(${rgb}, 0)`);
    g.addColorStop(0.28, `rgba(${rgb}, ${alpha.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(${rgb}, ${(alpha * 0.55).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fill();
  }
  // Le grand flocon : six branches, deux paires de rameaux par branche, un halo bleuté.
  const FLAKE_FROM = TUNE.last - 14;
  const FLAKE_STOP = 470;
  function giantFlake(c, x, y, r, rot, a) {
    glow(c, x, y, r * 3.4, 0.5 * a, "200, 230, 255");
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.strokeStyle = `rgba(246, 250, 255, ${a.toFixed(3)})`;
    c.lineCap = "round";
    c.lineWidth = r * 0.12;
    for (let k = 0; k < 6; k += 1) {
      c.rotate(TAU / 6);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -r);
      for (const f of [0.42, 0.7]) {
        const s = r * (f === 0.42 ? 0.26 : 0.18);
        c.moveTo(0, -r * f);
        c.lineTo(s, -r * f - s);
        c.moveTo(0, -r * f);
        c.lineTo(-s, -r * f - s);
      }
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, r * 0.12, 0, TAU);
    c.fillStyle = c.strokeStyle;
    c.fill();
    c.restore();
  }

  // ---------- Le dessin ----------
  function animate(ctx, t, crowd) {
    seasonSync();
    if (noel) onImage(ctx, (c) => fairyAnim(c, t));
    const gap = t - lastT;
    const dt = Math.min(0.1, Math.max(0, gap));
    lastT = t;
    lastCrowd = crowd;
    const now = performance.now();
    people(crowd, t);
    placeServer(t, dt, gap);
    scene = COVERS.slice();
    const n = deep();
    onImage(ctx, (c) => {
      // Le feu et sa lueur sur les pierres.
      drawFire(c, t, dt, Math.max(0.5, 1 + 0.25 * Math.max(0, 1 - (t - fx.sparks) / 2) + veilFire(t)));
      // Ce qui pend : la guirlande, le lustre, les suspensions, les objets du mur.
      CONES.forEach((cone, i) => drawCut(c, cone, swingOf(cone.id, t, Math.sin(t * (0.7 + rand(i) * 0.5) + i * 1.3) * 0.045, 1.8, 0.8)));
      drawCut(c, META.skis, swingOf("skis", t, 0));
      drawCut(c, META.raquettes, swingOf("raquettes", t, 0));
      drawCut(c, META.luge, swingOf("luge", t, 0, 1.8));
      const hung = [
        [META.lampe1, swingOf("lampe1", t, Math.sin(t * 0.6) * 0.012, 1.1, 0.5)],
        [META.lampe2, swingOf("lampe2", t, Math.sin(t * 0.7 + 1) * 0.015, 1.3, 0.5)],
        [META.lustre, swingOf("lustre", t, Math.sin(t * 0.45) * 0.006, 0.8, 0.35)],
      ];
      for (const [m, angle] of hung) drawCut(c, m, angle);
      drawBoard(c);
      drawBell(c, t);
      drawPhono(c, t);
      drawSteam(c, t);
    });
    // Ce qui bouge sur le comptoir : posé dessus, devant le serveur quand il est derrière.
    for (const [x1, y1, x2, y2, paint] of COUNTER_ANIMS) {
      add(LANE.counter - 1.5, x1, y1, x2, y2, c => onImage(c, g => paint(g, t)));
    }
    setRecordSound();
    // Les habitants et les meubles qui passent devant eux.
    addServer(t, now);
    addClients(t, now, dt);
    veilleeStep(t, now, crowd);
    addVeilGuests(t, now, dt);
    // La bougie : elle est posée sur la table (devant qui est derrière elle).
    add(LANE.table + 0.5, CANDLE.x - 22, CANDLE.y - 10, CANDLE.x + 22, CANDLE.y + 70, (c) => onImage(c, (g) => drawCandle(g, t)));
    drinksOnTables(crowd, now);
    if (n > 0.02) castShadows(ctx, crowd, n);
    // Les cœurs et les flocons restent au premier plan quand un joueur change de profondeur.
    scene.push({ lane: Infinity, paint: (c) => onImage(c, (g) => drawPuffs(g, t, dt)) });
    prepareScene(crowd);
    paintUntilPlayer(ctx);
  }

  // Assis à la table : le plat attend devant soi, sur la table, et revient en main le temps d'une bouchée (art.js).
  const tabledAt = new Map();
  const REACH_MOVE = 0.15;
  function tableSeat(body) {
    if (!body.sit) return null;
    const seat = seatOf(body);
    return benchSeats.includes(seat) ? seat : null;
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
      const toHand = (-Art.SIP_REACH - p) / REACH_MOVE;
      const fromHand = (p - 1 - Art.SIP_REACH) / REACH_MOVE;
      const k = clamp(Math.min((now - tabledAt.get(person.id)) / 280, p < 0 ? toHand : fromHand), 0, 1);
      const body = person.body;
      const [tx, ty] = seat.place;
      const size = scaleAt(seat.size);
      // Posé au milieu de l'assiette : le dessin centré (une anse, un manche le décalaient), et ce qui dépasse sous son pied remonté.
      const box = Art.boxOf?.(drink.i, seat.face || 1);
      const cx = box ? (box.x1 + box.x2) / 2 : 0;
      const below = box ? Math.max(0, box.y2) : 0;
      const x = mix(body.x + body.d * 16 * size, P(tx) - cx * size, k);
      const y = mix(body.y - 34 * size, P(ty) - below * size, k);
      const level = 1 - 0.9 * clamp((now - drink.at) / (drink.until - drink.at), 0, 1);
      const item = { lane: LANE.table + 0.6, x1: tx - 50, y1: ty - 70, x2: tx + 50, y2: ty + 8 };
      item.paint = (c) => {
        c.save();
        c.translate(x, y);
        c.scale(size, size);
        Art.drawDrink(c, drink.i, 0, 0, level, 0, seat.face || 1);
        c.restore();
      };
      scene.push(item);
    }
  }

  // Les ombres au sol, la nuit : une par lumière proche (le feu, la bougie, les lanternes), à l'opposé d'elle.
  const SHADOW_LIGHTS = [{ x: 676, lane: 900, r: 520, a: 0.7 }, { x: 1052, lane: 800, r: 420, a: 0.5 }, { x: 1402, lane: 800, r: 420, a: 0.5 }, { x: 1243, lane: 985, r: 420, a: 0.6 }];
  const lampSprites = new Map();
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
  function floorShadow(c, sprite, x, lane, size, n) {
    let drew = false;
    for (const lamp of SHADOW_LIGHTS) {
      const dx = x - lamp.x;
      const dz = (lane - lamp.lane) * 1.6;
      const dist = Math.hypot(dx, dz);
      const power = lamp.a * (1 - dist / lamp.r);
      if (power < 0.05) continue;
      drew = true;
      const length = (46 + dist * 0.2) * size;
      c.save();
      c.translate(x, lane);
      c.rotate(Math.atan2(dz * 0.42, dx || 0.01));
      c.globalAlpha = Math.min(0.5, power * 0.8) * n;
      c.drawImage(sprite, -14 * size, -13 * size, length + 28 * size, 26 * size);
      c.restore();
    }
    return drew;
  }
  function floorShadows(c, crowd, n) {
    const sprite = lampSprite("5, 5, 22");
    let any = false;
    for (const person of crowd) {
      const b = person.body;
      const lane = b.y / K;
      // Derrière la table ou le coin salon, les pieds sont cachés : pas d'ombre (elle tomberait sur le meuble).
      const hidden = COLS.some((f) => b.x / K >= f.x1 && b.x / K <= f.x2 && lane < f.y2);
      if (b.aisle && !b.hop && !b.sit && !hidden && lane > BACK_MIN) any = floorShadow(c, sprite, b.x / K, lane, scaleAt(lane), n) || any;
    }
    if (serverPos.lane > BACK_MIN) any = floorShadow(c, sprite, serverPos.x, serverPos.lane, serverPos.s, n) || any;
    return any;
  }
  // Les ombres se font sur un calque à part : seulement sur le plancher (sous la ligne du fond : ni le mur, ni le comptoir,
  // ni les marches), et jamais sous un meuble qui repasse devant quelqu'un (sinon, repeint dans la boîte d'un joueur, il
  // effacerait l'ombre en rectangle).
  const BACK_MIN = Math.min(...BACK.map(([, y]) => y));
  let shadowLayer = null;
  function castShadows(ctx, crowd, n) {
    const { width, height } = ctx.canvas;
    if (!shadowLayer) shadowLayer = document.createElement("canvas");
    if (shadowLayer.width !== width || shadowLayer.height !== height) {
      shadowLayer.width = width;
      shadowLayer.height = height;
    }
    const g = shadowLayer.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, width, height);
    g.setTransform(ctx.getTransform());
    let any = false;
    onImage(g, (c) => {
      c.beginPath();
      c.moveTo(0, 1126);
      c.lineTo(0, BACK[0][1]);
      for (const [x, y] of BACK) c.lineTo(x, y);
      c.lineTo(2000, BACK[BACK.length - 1][1]);
      c.lineTo(2000, 1126);
      c.closePath();
      c.clip();
      any = floorShadows(c, crowd, n);
    });
    if (!any) return;
    g.globalCompositeOperation = "destination-out";
    for (const cv of COVERS) cv.paint(g);
    g.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(shadowLayer, 0, 0);
    ctx.restore();
  }

  // ---------- La nuit (à minuit) ----------
  // Une carte de lumière posée en « multiply » sur tout : la salle dans un bleu de nuit, et autour des vraies lumières qui
  // restent (le feu, la bougie, les lanternes, la lampe de la mezzanine si on la laisse), le décor retrouve ses couleurs.
  const NIGHT_AMBIENT = [52, 54, 104];
  const MAP_W = 800;
  const MAP_H = 450;
  const MAP_K = MAP_W / 2000;
  let nightMap = null;
  function paintNightMap(t, n) {
    if (!nightMap) {
      nightMap = document.createElement("canvas");
      nightMap.width = MAP_W;
      nightMap.height = MAP_H;
    }
    const c = nightMap.getContext("2d");
    const warm = lampSprite("255, 190, 120");
    const fire = lampSprite("255, 150, 70");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = `rgb(${NIGHT_AMBIENT.map((v) => Math.round(255 + (v - 255) * n)).join(", ")})`;
    c.fillRect(0, 0, MAP_W, MAP_H);
    c.setTransform(MAP_K, 0, 0, MAP_K, 0, 0);
    c.globalCompositeOperation = "lighter";
    const pool = (sprite, x, y, r, a, sy = 1) => {
      c.globalAlpha = Math.min(1, a * n);
      c.drawImage(sprite, x - r, y - r * sy, r * 2, r * 2 * sy);
    };
    const f = fireFlick();
    pool(fire, 1687, 390, 640 * f, 0.95);
    pool(fire, 1687, 700, 520 * f, 0.55, 0.6);
    pool(warm, 676, 800, 340, 0.8 * (0.9 + 0.1 * Math.sin(t * 9)), 0.8);
    pool(warm, 1052, 620, 200, 0.6);
    pool(warm, 1402, 620, 200, 0.6);
    pool(warm, 1243, 860, 260, 0.75 * (0.9 + 0.1 * Math.sin(t * 7)), 0.8);
    pool(warm, 788, 330, 170, 0.5);
    // Le lustre et les deux suspensions, en veilleuse.
    pool(warm, 972, 250, 330, 0.55);
    pool(warm, 270, 420, 170, 0.5);
    pool(warm, 452, 470, 130, 0.45);
    if (fx.lamp) pool(warm, 1440, 300, 300, 0.8);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  }
  function nightOver(c, t) {
    const n = Math.max(deep(), veilDim(t));
    if (n < 0.02) return;
    paintNightMap(t, n);
    c.save();
    c.globalCompositeOperation = "multiply";
    c.drawImage(nightMap, 0, 0, 2000, 1126);
    c.restore();
  }

  // Les lumières, de jour comme de nuit : le lustre et les suspensions (plus doux à minuit), les lanternes, la bougie, le feu.
  const LUSTRE_LIGHTS = [[825, 248], [975, 252], [1115, 244]];
  function lights(c, t) {
    const n = Math.max(deep(), veilDim(t));
    // La nuit, le lustre et les suspensions restent allumés, en veilleuse ; au final de la veillée, ils s'embrasent.
    const on = (1 - 0.45 * n) * (1 + veilLustre(t));
    c.save();
    c.globalCompositeOperation = "lighter";
    const flick = (i) => 0.85 + 0.15 * Math.sin(t * (3 + i * 0.7) + i) * Math.sin(t * 1.3 + i * 2);
    // Le lustre suit son balancement.
    const a = swingOf("lustre", t, Math.sin(t * 0.45) * 0.006, 0.8, 0.35);
    LUSTRE_LIGHTS.forEach(([x, y], i) => {
      const dx = x - 972;
      const lx = 972 + dx * Math.cos(a) - y * Math.sin(a);
      const ly = dx * Math.sin(a) + y * Math.cos(a);
      glow(c, lx, ly, 120, 0.3 * on * flick(i), FLAME);
    });
    glow(c, 972, 280, 420, 0.1 * on, WARM, 0.8);
    const a1 = swingOf("lampe1", t, Math.sin(t * 0.6) * 0.012, 1.1, 0.5);
    glow(c, 284 - Math.sin(a1) * 420, 420, 150, 0.34 * on, FLAME, 0.9);
    const a2 = swingOf("lampe2", t, Math.sin(t * 0.7 + 1) * 0.015, 1.3, 0.5);
    glow(c, 458 - Math.sin(a2) * 258, 470, 120, 0.3 * on, FLAME, 0.9);
    // Les lanternes et la lampe de la mezzanine (elle s'allume et s'éteint).
    for (const [x, y, r, i] of [[1052, 625, 80, 4], [1402, 625, 80, 5], [788, 330, 70, 6], [1243, 852, 84, 7]]) glow(c, x, y, r, 0.36 * flick(i), FLAME);
    const lampK = fx.lamp ? smooth(0, 0.15, t - fx.lampAt) : 1 - smooth(0, 0.15, t - fx.lampAt);
    glow(c, 1440, 300, 130, 0.36 * lampK, FLAME);
    // Le feu : sur la cheminée, le mur, le canapé, le plancher de la mezzanine.
    const f = fireFlick();
    glow(c, 1637, 404, 36, .22 * f, FIRE, 1.4);
    glow(c, 1743, 404, 36, .22 * f, FIRE, 1.4);
    glow(c, 1690, 397, 145 * f, .16 * f, FIRE, .9);
    glow(c, 1604, 400, 420 * f, .11 * f, FIRE, .6);
    glow(c, 1687, 500, 260, 0.1 * f, FIRE, 0.4);
    // La bougie.
    glow(c, CANDLE.x, CANDLE.y + 20, 90, 0.22 * flick(9), FLAME);
    // Le jour : un peu de lumière froide qui entre par les vitres.
    const day = window.WorldSky?.state?.().light ?? 1;
    if (day > 0.3) {
      glow(c, 1227, 700, 200, 0.06 * day, "220, 236, 255", 0.8);
      glow(c, 1284, 330, 160, 0.05 * day, "220, 236, 255", 0.8);
    }
    c.restore();
  }

  function animateFront(ctx, t, crowd) {
    onImage(ctx, (c) => {
      drawHalos(c, t, deep());
      nightOver(c, t);
      lights(c, t);
      if (noel) fairyLights(c, Math.max(deep(), veilDim(t)));
      veilleeFront(c, t);
    });
    window.WorldNoel?.lightInside?.(ctx, t, performance.now(), Maps.chalet, deep());
    // Les bulles et les flèches.
    bubbles.draw(ctx, t);
    A.hints(ctx, t, crowd, [], (me) => SEATS.includes(me.body.ground) && !me.body.sit);
    const me = crowd.find((p) => p.isMe);
    const b = me?.body;
    if (!b || b.hop || b.sit || Math.abs(b.vx) > 30 || Math.abs(b.vy) > 30) return;
    const x = b.x / K;
    const lane = laneOf(b) / K;
    const s = bodyScale(b);
    const y = b.y - topOf(me) * s - 14 + Math.sin(t * 6) * 4;
    if (b.aisle && (spotAt(b) || atCounter(b) || atDoorXY(x, lane) || atFootXY(x, lane))) A.chip(ctx, b.x, y, -1);
    else if (b.aisle && lane <= MEZ.top && x >= LANDING) A.chip(ctx, b.x, y, 1);
    else if (b.aisle && quickAt(x, lane)) A.chip(ctx, b.x, y, 1);
    else if (onCounter(b) || onDrum(b)) A.chip(ctx, b.x, y, 1);
  }

  function paintBack(ctx) {
    seasonSync();
    const image = art().salle;
    if (!image) {
      ctx.fillStyle = "#8a4a24";
      ctx.fillRect(0, 0, W, Maps.H);
      return;
    }
    ctx.imageSmoothingQuality = "high";
    // À l'échelle de sa largeur, sans l'écraser : l'illustration fait 3340 × 1884, un poil plus haute que 2000 × 1126 (les
    // deux derniers px de référence sortent en bas). Tout le reste (devant.webp, objets.webp, les relevés) est sur cette
    // échelle-là ; étirée à 1126, un meuble repeint devant ou derrière un joueur tombait 1 à 3 px plus bas, en rectangle.
    ctx.drawImage(image, 0, 0, W, W * image.naturalHeight / image.naturalWidth);
  }

  // ---------- Noël : le chalet décoré, dessiné ----------
  // À Noël (Fete.season), le chalet a son propre dessin (salle-noel.webp), calé sur celui de l'année : guirlandes
  // d'ampoules au plafond, guirlandes de sapin au mur, sur l'étagère, la rambarde et la cheminée, le sapin sous la
  // mezzanine, des chaussettes, des paquets. Comme dans l'autre, les vitres y sont trouées et ce qui se balance
  // (objets.webp) a son fond repeint derrière ; devant-noel.webp reprend du dessin de Noël les meubles qui repassent
  // devant (la rambarde a sa guirlande). L'image change en cours de route si la saison change.
  const SRC = {
    salle: ["/assets/monde/chalet/salle.webp?v=3", "/assets/monde/chalet/salle-noel.webp?v=4"],
    devant: ["/assets/monde/chalet/devant.webp?v=8", "/assets/monde/chalet/devant-noel.webp?v=3"],
  };
  const OBJETS_SRC = "/assets/monde/chalet/objets.webp?v=3";
  const wantNoel = () => window.WorldFete?.season?.() === "noel";
  const isNoelImage = (image) => /-noel/.test(image?.src || "");
  let noel = false;
  function setSeason(on) {
    if (on === noel) return;
    noel = on;
    fairy = null;
  }
  let swapping = false;
  let swapFailed = -Infinity;
  function seasonSync() {
    const want = wantNoel();
    const image = art().salle;
    setSeason(image ? isNoelImage(image) : want);
    if (!image || isNoelImage(image) === want || swapping || performance.now() - swapFailed < 60000) return;
    swapping = true;
    // Les deux images ensemble : la salle et ses meubles de devant changent d'un coup.
    const load = (src) => new Promise((resolve, reject) => {
      const next = new Image();
      next.onload = () => resolve(next);
      next.onerror = reject;
      next.src = src;
    });
    const k = want ? 1 : 0;
    Promise.all([load(SRC.salle[k]), load(SRC.devant[k])]).then(([salle, devant]) => {
      swapping = false;
      const map = Maps.chalet;
      if (!map.img || wantNoel() !== want) return;
      map.img.salle = salle;
      map.img.devant = devant;
      window.dispatchEvent(new Event("monde:repaint"));
    }, () => {
      swapping = false;
      swapFailed = performance.now();
    });
  }

  // Les ampoules des guirlandes : un petit halo qui scintille sur chacune (plus fort le soir de la veillée et à
  // minuit), et la nuit leurs pixels repris de l'image, reposés par-dessus la pénombre. Seulement là où pendent les
  // guirlandes (le plafond, le mur de gauche, l'étagère, la rambarde, la cheminée, les deux sapins) ; pas les
  // lanternes, les lampes, le feu, la bougie, les fromages ni les tableaux.
  const FAIRY_ZONES = [[0, 0, 2000, 235], [0, 280, 330, 190], [250, 440, 700, 70], [920, 420, 1080, 170], [1540, 250, 330, 80], [1020, 550, 190, 300], [1880, 780, 120, 180]];
  const FAIRY_SKIP = [[0, 150, 100, 120], [1925, 140, 75, 110], [740, 250, 100, 200], [1390, 310, 100, 110], [1570, 330, 240, 120], [1020, 570, 70, 100], [1093, 548, 42, 44],
    [1370, 570, 70, 100], [1180, 770, 110, 110], [640, 740, 80, 110], [360, 480, 160, 50], [470, 620, 120, 100], [960, 600, 60, 40], [85, 150, 110, 210], [1845, 165, 105, 205]];
  const FAIRY = (r, g, b) => r > 238 && g > 205 && b > 90 && b < 232 && r - b > 60;
  // Autour de ce cœur blanc, l'ampoule entière et sa lueur peinte (le verre jaune, orangé au bord) : c'est elle que
  // la nuit rallume, pas seulement le point blanc du milieu.
  const FAIRY_GLOW = (r, g, b) => r > 215 && g > 120 && r - b > 45;
  const FAIRY_REACH = 9;
  let fairy = null;
  function buildFairy(image) {
    const s = image.naturalWidth / 2000;
    const pieces = [];
    const spots = [];
    for (const [x, y, w, h] of FAIRY_ZONES) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * s);
        canvas.height = Math.round(h * s);
        const g = canvas.getContext("2d", { willReadFrequently: true });
        g.drawImage(image, x * s, y * s, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        const data = g.getImageData(0, 0, canvas.width, canvas.height);
        const px = data.data;
        const cw = canvas.width;
        const ch = canvas.height;
        // Les cœurs (une ampoule est là), puis une table de sommes pour savoir vite si un pixel est près d'un cœur.
        const core = new Uint8Array(cw * ch);
        for (let n = 0, k = 0; n < cw * ch; n += 1, k += 4) if (px[k + 3] >= 110 && FAIRY(px[k], px[k + 1], px[k + 2])) core[n] = 1;
        // Les zones écartées, vidées d'un bloc (plus vite que de les tester à chaque pixel).
        for (const [sx, sy, sw, sh] of FAIRY_SKIP) {
          const i0 = Math.max(0, Math.ceil((sx - x) * s)), i1 = Math.min(cw, Math.ceil((sx + sw - x) * s));
          const j0 = Math.max(0, Math.ceil((sy - y) * s)), j1 = Math.min(ch, Math.ceil((sy + sh - y) * s));
          for (let j = j0; j < j1; j += 1) core.fill(0, j * cw + i0, j * cw + Math.max(i0, i1));
        }
        const sum = new Uint32Array((cw + 1) * (ch + 1));
        for (let j = 0; j < ch; j += 1) {
          let row = 0;
          for (let i = 0; i < cw; i += 1) {
            row += core[j * cw + i];
            sum[(j + 1) * (cw + 1) + i + 1] = sum[j * (cw + 1) + i + 1] + row;
          }
        }
        const reach = Math.round(FAIRY_REACH * s);
        const near = (i, j) => {
          const i0 = Math.max(0, i - reach), i1 = Math.min(cw, i + reach + 1);
          const j0 = Math.max(0, j - reach), j1 = Math.min(ch, j + reach + 1);
          return sum[j1 * (cw + 1) + i1] - sum[j0 * (cw + 1) + i1] - sum[j1 * (cw + 1) + i0] + sum[j0 * (cw + 1) + i0] > 0;
        };
        for (let j = 0; j < ch; j += 1) {
          for (let i = 0; i < cw; i += 1) {
            const k = (j * cw + i) * 4;
            if (core[j * cw + i]) continue;
            if (px[k + 3] < 110 || !FAIRY_GLOW(px[k], px[k + 1], px[k + 2]) || !near(i, j)) px[k + 3] = 0;
          }
        }
        const spotData = new Uint8ClampedArray(px);
        for (let n = 0; n < core.length; n += 1) spotData[n * 4 + 3] = core[n] ? 255 : 0;
        g.putImageData(data, 0, 0);
        pieces.push({ canvas, x, y, w, h });
        const cell = Math.max(2, Math.round(8 * s));
        for (let cy = 0; cy < canvas.height; cy += cell) {
          for (let cx = 0; cx < canvas.width; cx += cell) {
            let n = 0;
            for (let j = cy; j < Math.min(canvas.height, cy + cell); j += 1) {
              for (let i = cx; i < Math.min(canvas.width, cx + cell); i += 1) if (spotData[(j * canvas.width + i) * 4 + 3]) n += 1;
            }
            if (n >= Math.max(4, cell * cell * 0.04)) spots.push({ x: x + (cx + cell / 2) / s, y: y + (cy + cell / 2) / s, i: spots.length });
          }
        }
      } catch {}
    }
    return { pieces, spots };
  }
  // Derrière les joueurs, les guirlandes vivent toute la journée (NoelDeco.fairy : le programme du boîtier, les
  // ampoules qui s'éteignent et qui brillent) ; à la veillée et à minuit, fairyLights les rallume par-dessus la pénombre,
  // toutes allumées : elles ne font plus que scintiller doucement (calm), une guirlande éteinte dans le noir, c'est un trou.
  function fairyAnim(c, t) {
    const image = art().salle;
    if (!image?.naturalWidth || !window.NoelDeco) return;
    fairy ||= buildFairy(image);
    fairy.anim ||= window.NoelDeco.fairyBulbs(fairy.spots, 8, 2000);
    window.NoelDeco.fairy(c, fairy.anim, t, 0, 5, Math.min(1, Math.max(deep(), veilDim(t)) * 1.5));
  }
  // La nuit, les ampoules du dessin reviennent par-dessus la pénombre : un calque fait à l'avance (lumieres-noel.webp,
  // la salle de Noël où l'on n'a gardé que chaque ampoule, dans un disque fondu, sans le bois ni la neige autour),
  // posé d'un bloc ; puis le halo de chaque ampoule, qui scintille (pieces vides : fairyFront ne fait que les halos).
  const LIGHTS_SRC = "/assets/monde/chalet/lumieres-noel.webp?v=2";
  // L'étoile du sapin : redessinée nette dans salle-noel.webp, allumée dans lumieres-noel.webp ; son halo suit ses
  // branches (etoile-halo-noel.webp, en « lighter »), ce n'est plus une boule de lumière.
  const STAR_HALO_SRC = "/assets/monde/chalet/etoile-halo-noel.webp?v=1";
  let starHalo = null;
  let lightsImage = null;
  const NO_PIECES = [];
  function litLayer() {
    if (!lightsImage) {
      lightsImage = new Image();
      lightsImage.src = LIGHTS_SRC;
    }
    return lightsImage.complete && lightsImage.naturalWidth ? lightsImage : null;
  }
  function fairyLights(c, n) {
    if (!fairy?.anim || n < 0.02) return;
    const alpha = Math.min(1, n * 1.3);
    const layer = litLayer();
    if (layer) {
      c.save();
      c.globalAlpha = alpha;
      c.drawImage(layer, 0, 0, 2000, (2000 * layer.naturalHeight) / layer.naturalWidth);
      if (!starHalo) {
        starHalo = new Image();
        starHalo.src = STAR_HALO_SRC;
      }
      if (starHalo.complete && starHalo.naturalWidth) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = alpha * (0.8 + 0.2 * Math.sin(performance.now() / 770));
        c.drawImage(starHalo, 0, 0, 2000, (2000 * starHalo.naturalHeight) / starHalo.naturalWidth);
      }
      c.restore();
    }
    window.NoelDeco.fairyFront(c, fairy.anim, NO_PIECES, alpha, n);
  }

  const FROM_STATION = { x: P(120), y: P(940), d: 1 };
  Maps.define({
    id: "chalet",
    name: "Le Chalet",
    // Le carnet (H) : ce qu'on peut faire ici.
    tips: [
      "↑ contre le comptoir : la carte du chalet. ↑ devant le phonographe : le disque suivant.",
      "↓ pour t'asseoir : bancs, fauteuil, pouf, coussin, canapé de la mezzanine.",
      "Un coup de tête dans la cloche, une suspension ou une pomme de pin : elle se balance.",
      "On dit qu'il se passe quelque chose ici, vers minuit et demie.",
    ],
    indoor: true,
    spawn: FROM_STATION,
    // Où la Station pose qui entre : juste derrière la porte.
    fromStation: FROM_STATION,
    surfaces,
    climbs: [STAIR, ZONE],
    walls: [P(22), P(1935)],
    keys: stairKeys,
    peopleOrder,
    afterPerson: paintUntilPlayer,
    depth: (y, body) => easedScale(body),
    bar: BAR,
    exits: [
      // La porte : ↑ contre elle, ou foncer vers la gauche à travers elle (au bord gauche, sur le plancher).
      { side: "top", x1: P(DOOR.x1), x2: P(DOOR.x2), y: P(915), to: STATION, get spawn() { return Maps[STATION]?.fromChalet; }, aisle: true, maskUp: true },
      { side: "left", to: STATION, get spawn() { return Maps[STATION]?.fromChalet; }, when: (body) => body.aisle, hold: true },
    ],
    paintSky() {},
    animateSky,
    paintBack,
    animate,
    animateFront,
    onShare,
    shared,
  });
  // Les images, relues à chaque chargement : le chalet de l'année ou celui de Noël, selon la saison du moment.
  Object.defineProperty(Maps.chalet, "art", { enumerable: true, configurable: true, get: () => ({ salle: SRC.salle[wantNoel() ? 1 : 0], devant: SRC.devant[wantNoel() ? 1 : 0], objets: OBJETS_SRC }) });
})();
