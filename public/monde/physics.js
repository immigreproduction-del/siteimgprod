/* Monde 2D — physique des personnages, identique sur tous les écrans.
   Les autres joueurs ne sont pas envoyés en continu : on reçoit leur état au moment d'un geste
   (départ, arrêt, saut) et on rejoue la même physique ici. Pas fixe de 1/120 s pour que
   deux écrans tombent au même pixel.

   Une carte décrit :
   - surfaces : segments où l'on marche (solid = sol qu'on ne traverse pas ; sinon plateforme
     qu'on traverse par en dessous). Options : bounce (rebond, vitesse en px/s), slide (toboggan ;
     slideSpeed, en px/s le long de la pente, pour un toboggan plus lent que d'habitude),
     seat (on peut s'y asseoir avec ↓), keep (↓ n'en fait pas descendre : il sert à un objet posé là), move(t) → [dx, dy] (plateforme mobile, horloge commune),
     stairs (volée d'escalier : on la suit jusqu'au bout, à vitesse de marche le long des marches,
     sans en tomber ni la traverser avec ↓ ; au palier où deux volées se rejoignent, faire demi-tour
     prend l'autre volée, pour monter ou descendre en zigzag).
   - climbs : zones où l'on grimpe (liane, échelle, filet) avec ↑ / ↓. walk : une allée qui s'enfonce dans
     le décor (2,5D) : depuis le sol, ↑ y entre, ↑ / ↓ avancent en profondeur et ← / → de côté, sans gravité
     ni saut ; edges(y) → [x1, x2] les bords à cette profondeur, scale(y) la taille (et la vitesse) au loin,
     floor la surface prêtée aux pieds (pour marcher comme au sol) ; revenu en bas, on retrouve le sol. follow : ↑ / ↓
     suivent une allée en biais (on glisse le long de ses bords au lieu d'y buter).
     auto : tout un sol en profondeur, où l'on est dès qu'on a les pieds sur floor ou l'un des floors (stay :
     on n'en sort pas par le bas). back : la profondeur du fond (un nombre, ou back(x) → y : le pied de chaque
     meuble ; on longe ce contour et on bute de côté contre un meuble qui avance). Sauter y saute sur place et
     retombe à la même profondeur, sauf contre le fond (leap(x, y) le permet) : un vrai saut, vers les plateformes.
     catchY(x, y) : où l'on reprend pied en retombant, si ce n'est pas le fond (devant une table posée dans la salle).
   - waters : zones d'eau où l'on nage.
   - launchers : jets (vapeur, geyser) qui propulsent vers le haut quand ils sont actifs.
   - wind(x, y, t) → px/s : un vent (négatif : vers la gauche) qui s'ajoute à la marche et aux sauts, sur
     l'horloge commune. Au sol, à l'arrêt, seule une rafale (au-delà de 100 px/s) fait glisser, et à moitié.
   - glide (option de surface) : de la neige où l'on glisse vraiment quand on est équipé (body.gear : "ski" ou
     "luge", posé par la carte, envoyé aux autres avec les drapeaux). La pente accélère, ← / → freinent (body.braking)
     ou poussent, un changement de pente franc à pleine vitesse fait décoller, un atterrissage trop dur fait tomber
     (body.crash : l'heure de la chute ; on se relève au bout de CRASH_T). glide: 16 (un nombre > 1) : une neige tassée
     où l'on ralentit d'autant plus vite. Sans équipement, c'est un sol ordinaire.
   - hold (option de surface) : une plateforme qu'on ne rejoint ni en tombant ni en marchant : seulement si la carte
     nous y pose (body.ground = elle) ; on y reste ensuite comme sur une autre (une perche de tire-fesse).
   - slip (option de surface) : une pente qu'on ne remonte pas (au-delà de SLIP_MIN) : à pied, on glisse en arrière
     : à pied, on tombe et on roule (body.rolling, ROLL) jusqu'en bas, sans pouvoir se diriger ; à skis ou en luge, on ne peut plus pousser vers le haut ; en sautant, on
     ne gagne rien vers le haut (body.slipSlope garde la pente quittée).
   - ice (option de surface) : de la glace, où tout le monde glisse sans rien aux pieds (GEAR.glace) : on garde son
     élan, on dérape en faisant demi-tour (body.braking), on tombe si l'on fait demi-tour trop vite (tumble) ou si
     l'on atterrit trop dur. En l'air, on se pilote comme d'habitude. */
(() => {
  "use strict";

  const STEP = 1 / 120;
  const GRAVITY = 2700;
  const WALK = 250;          // px/s
  const RUN = 1.5;           // en courant (Maj tenue, KEY.run) : au sol seulement (en 2,5D aussi) ; un saut garde ensuite son élan
  const ACCEL = 2600;        // mise en marche et freinage, sec mais pas instantané
  const AIR_ACCEL = 1500;
  const JUMP = 930;          // ≈ 160 px de haut
  const JUMP_CUT = 0.45;     // relâcher la touche tôt coupe le saut
  const MAX_FALL = 1500;
  const STEP_UP = 14;        // marche montée sans sauter
  const SNAP_DOWN = 18;      // suit une pente qui descend sans « décoller »
  const COYOTE = 0.08;       // on peut encore sauter juste après avoir quitté un rebord
  const BUFFER = 0.1;        // saut demandé juste avant d'atterrir
  const CLIMB = 150;         // vitesse de grimpe
  const CLIMB_SIDE = 90;
  const SWIM = 170;
  const FLOAT = 18;          // profondeur des pieds quand on flotte : les yeux juste hors de l'eau
  const SLIDE_ACCEL = 1700;
  const SLIDE_MAX = 560;
  const MAX_SLOPE = 2.2;     // sol plein plus raide (≈ 65°) : c'est une falaise, elle fait mur
  // La glisse (surfaces glide, body.gear) : pull, la pente qui entraîne (px/s²) ; friction et drag (× v²) qui
  // retiennent ; brake, ← / → contre le sens de la glisse ; push et pushMax, avancer à plat ou remonter un peu ;
  // jump, la part d'un saut normal ; crash, la vitesse d'impact (perpendiculaire à la pente) qui fait tomber.
  // Les skis se pilotent (chasse-neige, pas de patineur, petits sauts) ; la luge file, freine mal et ne saute pas.
  const GEAR = {
    ski: { pull: 1300, friction: 70, drag: 0.0007, brake: 1100, push: 900, pushMax: 260, max: 820, jump: 0.62, crash: 620 },
    luge: { pull: 1450, friction: 45, drag: 0.0005, brake: 420, push: 700, pushMax: 170, max: 900, jump: 0.3, crash: 740 },
    // La glace (surfaces ice), à pied : on pousse lentement, on garde son élan, on freine mal ; tumble, la vitesse au-delà
    // de laquelle un demi-tour fait tomber ; fall, ce qui retient pendant la chute (on glisse encore sur les fesses).
    glace: { pull: 300, friction: 160, drag: 0.0003, brake: 330, push: 560, pushMax: 430, max: 720, jump: 0.95, crash: 950, tumble: 340, fall: 170 },
  };
  const CRASH_T = 1.3;
  const LAUNCH = 90;          // décollage : saut de pente (sens de la glisse) × vitesse au-delà duquel on quitte le sol

  // Touches tenues, et drapeaux d'état envoyés avec elles sur le réseau.
  // run : courir (Maj, ou tenir la flèche sur l'écran tactile), envoyé avec les autres touches.
  const KEY = { left: 1, right: 2, down: 4, jump: 8, up: 32, run: 16384 };
  // carry : une paire de skis louée sur le dos (le guichet du Pied des pistes), pour que ceux qui arrivent après la voient.
  const FLAG = { ground: 16, climb: 64, sit: 128, dance: 256, ski: 2048, luge: 4096, carry: 8192 };
  // Faim et soif : le niveau de fatigue (0 en forme, 3 épuisé) voyage sur deux bits des drapeaux (512 et 1024),
  // pour que chacun rejoue la lenteur des autres. Marche, grimpe et nage ×PACE, saut ×JUMP_PACE.
  const TIRED_SHIFT = 9;
  const PACE = [1, 0.4, 0.15, 0.05];
  const JUMP_PACE = [1, 0.8, 0.55, 0.35];

  // Décalage d'une plateforme mobile à l'instant t.
  const offset = (surface, t) => (surface.move ? surface.move(t) : ZERO);
  const ZERO = [0, 0];

  // Hauteur d'une surface à l'abscisse x (segment éventuellement en pente, éventuellement mobile), ou null.
  function surfaceY(surface, x, t = 0) {
    const [ox, oy] = offset(surface, t);
    const lx = x - ox;
    if (lx < surface.x1 || lx > surface.x2) return null;
    if (surface.y1 === surface.y2) return surface.y1 + oy;
    return surface.y1 + (surface.y2 - surface.y1) * ((lx - surface.x1) / (surface.x2 - surface.x1)) + oy;
  }

  // Contourner un coin : il avance de ROUND_CORNER au plus, et l'on peut descendre jusqu'à son pied sans rien traverser.
  const ROUND_CORNER = 56;
  function canRound(zone, x, from, to) {
    if (to > from + ROUND_CORNER || to > zone.y2) return false;
    for (let y = from; y < to; y += 4) if (zone.back(x, y) > y + 1 || !within(zone, x, y)) return false;
    return zone.back(x, to) <= to + 1 && within(zone, x, to);
  }

  function create(state = {}) {
    return {
      x: state.x ?? 0, y: state.y ?? 0, vx: state.vx ?? 0, vy: state.vy ?? 0,
      d: state.d === -1 ? -1 : 1, k: state.k ?? 0,
      ground: null, air: 0, jumpBuffer: 0, dropUntil: 0, dropY: 0, jumpHeld: false, downHeld: false, upHeld: false,
      climb: false, sit: false, swim: false, sliding: false,
      landed: 0, jumped: 0, bounced: 0, launched: 0, splashed: 0, time: 0,
      pace: 1, jumpPace: 1,   // faim et soif (besoins.js) : marche, grimpe et nage plus lentement, saute moins haut
      boost: 1,               // le Petit gris dans sa soucoupe (app.js) : il file plus vite, au sol et en l'air
    };
  }

  // ROUND : les positions des autres arrivent arrondies au dixième (app.js, stateOf) ; posé au bord d'une zone (le bord
  // d'un quai en profondeur), on y reste chez eux au lieu de tomber juste à côté.
  const ROUND = 0.05;
  const inside = (zone, x, y) => x >= zone.x1 - ROUND && x <= zone.x2 + ROUND && y >= zone.y1 - ROUND && y <= zone.y2 + ROUND;
  // Une allée en profondeur (walk) n'occupe que l'espace devant son fond (back(x)) ou entre ses bords à cette profondeur.
  // back(x, y) peut dépendre de la profondeur où l'on est : un sol à plusieurs niveaux (le plancher d'un porche
  // au-dessus de la terre, reliés par des marches), où le fond change selon qu'on est en haut ou en bas.
  const backOf = (zone, x, y) => (typeof zone.back === "function" ? zone.back(x, y) : zone.back);
  const within = (zone, x, y) => {
    if (typeof zone.back === "function") return y >= zone.back(x, y) - 0.5;
    if (!zone.edges) return true;
    const [lo, hi] = zone.edges(y);
    return x >= lo - 0.5 && x <= hi + 0.5;
  };
  const find = (zones, x, y) => zones?.find((zone) => inside(zone, x, y) && within(zone, x, y)) || null;
  const waterAt = (map, x, y) => map.waters?.find((zone) => x >= zone.x1 && x <= zone.x2 && y > zone.y && y <= zone.bottom) || null;

  // Juste après ↓ sur une plateforme : on traverse celle qu'on quitte (et ses bouts voisins, à la même hauteur
  // à DROP_GAP près), pas celles d'en dessous, sur lesquelles on atterrit.
  const DROP_GAP = 12;
  const passing = (body, surface, y) => !surface.solid && body.dropUntil > body.time && y <= body.dropY + DROP_GAP;

  // Sol le plus proche sous les pieds (entre y - STEP_UP et y + range).
  // La soucoupe du Petit gris (body.hover, app.js) plane au-dessus de l'eau : la surface de chaque zone d'eau devient
  // pour elle un sol plein, qu'on ne traverse pas. Les autres nagent comme avant.
  const hoverMemo = new WeakMap();
  function surfacesOf(body, map) {
    if (!body.hover || !map.waters?.length) return map.surfaces;
    const memo = hoverMemo.get(map);
    if (memo && memo.surfaces === map.surfaces && memo.waters === map.waters && memo.count === map.waters.length) return memo.list;
    const pads = map.waters.map((zone) => ({ x1: zone.x1, x2: zone.x2, y1: zone.y, y2: zone.y, solid: true, water: true, hover: true }));
    const list = [...map.surfaces, ...pads];
    hoverMemo.set(map, { surfaces: map.surfaces, waters: map.waters, count: map.waters.length, list });
    return list;
  }
  function findGround(body, map, range, t) {
    let best = null;
    let bestY = Infinity;
    for (const surface of surfacesOf(body, map)) {
      if (surface.hold && body.ground !== surface) continue;
      const y = surfaceY(surface, body.x, t);
      if (y === null || y < body.y - STEP_UP || y > body.y + range || passing(body, surface, y)) continue;
      if (y < bestY) { best = surface; bestY = y; }
    }
    return best ? { surface: best, y: bestY } : null;
  }

  // Atterrissage : surface traversée en descendant pendant ce pas.
  function landing(body, map, before, t) {
    let best = null;
    for (const surface of surfacesOf(body, map)) {
      if (surface.hold) continue;
      const y = surfaceY(surface, body.x, t);
      // Un sol plein ne se traverse jamais : en tombant contre une pente raide, on remonte dessus.
      const lift = surface.solid ? STEP_UP : surface.move ? 6 : 1;
      if (y === null || before > y + lift || body.y < y || passing(body, surface, y)) continue;
      if (!best || y < best.y) best = { surface, y };
    }
    return best;
  }

  function land(body, ground) {
    body.landed = body.time;
    body.landSpeed = body.vy;
    // Équipé, sur la neige : un impact trop dur (perpendiculaire à la pente) fait tomber.
    const gear = body.gear && ground.surface.glide ? GEAR[body.gear] : !body.gear && ground.surface.ice ? GEAR.glace : null;
    if (gear) {
      const s = slopeOf(ground.surface);
      if ((body.vy - s * body.vx) / Math.hypot(1, s) > gear.crash) {
        body.crash = body.time;
        body.vx *= 0.35;
      }
    }
    body.y = ground.y;
    body.vy = 0;
    body.ground = ground.surface;
    bounce(body);
  }
  const slopeOf = (surface) => (surface.x2 > surface.x1 ? (surface.y2 - surface.y1) / (surface.x2 - surface.x1) : 0);
  // Les pentes qu'on ne remonte pas (surface slip) : à partir de quelle raideur, et à quelle vitesse on redescend.
  const SLIP_MIN = 0.12;
  // À pied sur une pente slip : on tombe et on roule jusqu'en bas (roulé-boulé), de plus en plus vite.
  const ROLL = { pull: 1100, friction: 110, max: 520 };
  const slipOf = (surface) => (surface?.slip && Math.abs(slopeOf(surface)) > SLIP_MIN ? slopeOf(surface) : 0);

  // Glisse sur la neige (surface glide, body.gear) : voir GEAR.
  function glideStep(body, gear, dir, dt) {
    const s = slopeOf(body.ground);
    body.vx += gear.pull * (s / (1 + s * s)) * dt;
    const sign = Math.sign(body.vx);
    // glide: un nombre > 1, c'est de la neige plus lente (une route tassée) : la friction est multipliée d'autant.
    let hold = gear.friction * (body.ground.glide > 1 ? body.ground.glide : 1) + gear.drag * body.vx * body.vx;
    body.braking = Boolean(dir && sign && dir !== sign && Math.abs(body.vx) > 30);
    if (body.braking && gear.tumble && Math.abs(body.vx) > gear.tumble && body.time - (body.crash ?? -9) >= CRASH_T) body.crash = body.time;
    if (body.braking) hold += gear.brake;
    else if (dir && body.vx * dir < gear.pushMax && !(dir * slipOf(body.ground) < 0)) {
      body.vx += dir * gear.push * dt;
      hold = dir === sign ? 0 : hold;
    }
    if (body.time - (body.crash ?? -9) < CRASH_T) hold += gear.fall ?? 900;
    body.vx -= sign * Math.min(Math.abs(body.vx), hold * dt);
    body.vx = Math.max(-gear.max, Math.min(gear.max, body.vx));
  }

  // Champignon, bouée, trampoline : on repart vers le haut (plus haut si on tient le saut).
  function bounce(body) {
    const power = body.ground?.bounce;
    if (!power) return;
    body.vy = -power * (body.jumpHeld ? 1.12 : 1);
    body.ground = null;
    body.air = COYOTE;
    body.bounced = body.time;
    body.jumped = body.time;
  }

  function step(body, map, dt = STEP) {
    body.time += dt;
    const t = map.t || 0;
    // Tombé à skis ou en luge : plus de touches le temps de se relever. Sur une plateforme hold (la perche), seul ↓
    // compte (la carte s'en sert pour lâcher) : ← → et le saut feraient tomber de la perche.
    const fallen = body.time - (body.crash ?? -9) < CRASH_T;
    const k = fallen ? 0 : body.ground?.hold ? body.k & KEY.down : body.k;
    const dir = (k & KEY.right ? 1 : 0) - (k & KEY.left ? 1 : 0);
    const up = Boolean(k & KEY.up);
    const down = Boolean(k & KEY.down);
    const downPressed = down && !body.downHeld;
    body.downHeld = down;
    if (dir) body.d = dir;

    const upPressed = up && !body.upHeld;
    body.upHeld = up;

    // Pendant un petit bond dans une allée en profondeur, on reste à la profondeur de ses pieds (lane).
    const climbZone = find(map.climbs, body.x, body.hop ? body.lane : body.y);
    const water = waterAt(map, body.x, body.y);
    // ↑ fait sauter, sauf là où il sert à grimper. Dans l'eau aussi, comme Espace : on bondit hors de
    // l'eau près de la surface. Seul un nouvel appui compte : arrivé en haut d'une échelle en tenant ↑,
    // on ne saute pas tout seul.
    const upJumps = !climbZone || (climbZone.fallBack && body.fromLane !== undefined);
    const jumpKey = Boolean(k & KEY.jump) || (up && upJumps);
    const jumpPressed = (Boolean(k & KEY.jump) || (upPressed && upJumps)) && !body.jumpHeld;

    // --- Danse : on s'arrête dès qu'on bouge ou qu'on quitte le sol ---
    // Sauf ↓ là où la carte en fait un geste qui va avec la fête (map.danceDown : la console du studio, qui change
    // la musique) : on continue de danser.
    const downStops = k & KEY.down && !map.danceDown?.(body);
    if (body.dance && (dir || jumpKey || up || downStops || !body.ground || body.sit)) body.dance = false;

    // --- Assis : on se lève dès qu'on bouge ---
    if (body.sit) {
      if (dir || jumpKey || up || !body.ground) body.sit = false;
      else {
        // Assis sur quelque chose qui bouge (balançoire) : on suit.
        if (body.ground.move) {
          const [ax, ay] = body.ground.move(t - dt);
          const [bx, by] = body.ground.move(t);
          body.x += bx - ax;
          body.y += by - ay;
        }
        body.jumpHeld = jumpKey;
        return;
      }
    }

    // --- Allée en profondeur (zone de grimpe walk) : depuis le sol, ↑ y entre (ou on y est d'office : auto) ---
    body.aisle = false;
    const onFloor = body.ground && (climbZone?.auto ? body.ground === climbZone.floor || climbZone.floors?.includes(body.ground) : up && !jumpKey);
    // Dans un sol en profondeur, on ne tombe jamais plus bas que lui : en retombant (ou en arrivant) devant le
    // fond, on y reprend pied à la profondeur où l'on est.
    // fallBack : avec des objets posés au milieu du sol, on ne reprend pied qu'une fois revenu à la profondeur d'où l'on a
    // sauté (fromLane), pas derrière l'objet qu'on vient de sauter.
    const caught = climbZone?.auto && !body.climb && body.vy >= 0 && body.y >= (climbZone.catchY ? climbZone.catchY(body.x, body.y) : backOf(climbZone, body.x, body.y)) + 0.5
      && !(climbZone.fallBack && body.y < (body.fromLane ?? -Infinity) - 0.5);
    if (climbZone?.walk && (body.climb || onFloor || caught)) {
      const jumpNow = Boolean(k & KEY.jump) && !body.jumpHeld;
      // Maj : on court aussi en profondeur, de côté comme vers le fond.
      const running = k & KEY.run ? RUN : 1;
      const backY = backOf(climbZone, body.x, body.hop ? body.lane : body.y);
      const atBack = !body.hop && backY !== undefined && body.y <= backY + 1.5 && (!climbZone.leap || climbZone.leap(body.x, body.y));
      // Un nouvel appui sur ↑ contre le fond saute, comme Espace. Arriver au fond en tenant ↑ ne fait jamais sauter :
      // on s'y arrête, et il faut relâcher ↑ pour sauter.
      // upLeap(x, y) : une carte peut garder ↑ pour un objet du fond (frapper à une porte…) là où il y en a un.
      const upLeap = upPressed && atBack && (!climbZone.upLeap || climbZone.upLeap(body.x, body.y));
      if ((jumpNow || upLeap) && atBack && climbZone.fallBack) {
        // Le saut part d'ici et tout de suite : le sol de cette zone n'est pas une surface sous les pieds.
        Object.assign(body, { fromLane: body.y, y: backY, vy: -JUMP * (body.jumpPace || 1), ground: null, climb: false, air: COYOTE, jumped: body.time, jumpBuffer: 0, jumpHeld: jumpKey });
        body.vx = dir * WALK * running * (body.pace || 1);
        body.y += body.vy * dt;
        return;
      }
      if ((jumpNow || upLeap) && atBack) {
        // Contre le fond : un vrai saut, depuis le sol du décor (la suite du pas s'en charge).
        if (upLeap) body.jumpBuffer = BUFFER;
        // Encore lancé vers le fond (↑ tenu) : le saut ne part que d'un perso posé.
        body.vy = Math.max(0, body.vy);
        body.climb = false;
        body.y = backY;
        body.ground = climbZone.floors?.find((f) => body.x >= f.x1 && body.x <= f.x2) || climbZone.floor;
      } else {
        const s = climbZone.scale ? climbZone.scale(body.y, body.x) : 1;
        const pace = (body.pace || 1) * running;
        body.climb = true;
        body.aisle = true;
        body.sit = false;
        body.fromLane = undefined;
        if (!body.hop) body.lane = body.y;
        // Sauter, ailleurs : un saut sur place, aussi haut qu'au sol (on retombe à la même profondeur).
        if (jumpNow && !body.hop && climbZone.auto) {
          body.hop = true;
          body.hopZ = 0;
          body.hopV = JUMP * (body.jumpPace || 1) * (climbZone.hopScale?.(body.lane) ?? 1);
          body.jumped = body.time;
        }
        body.vx = dir * WALK * (climbZone.auto ? 1 : 0.7) * s * pace;
        // En profondeur, la carte peut ralentir plus que de côté (depthScale) : au loin, un pas vers le fond couvre peu d'écran.
        const sd = climbZone.depthScale ? climbZone.depthScale(body.y, body.x) : s;
        body.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * CLIMB * (climbZone.auto ? 1.2 : 0.85) * sd * pace;
        const lane = body.lane;
        let next = Math.max(climbZone.y1, Math.min(climbZone.stay ? climbZone.y2 : Infinity, lane + body.vy * dt));
        if (typeof climbZone.back === "function") {
          // Le fond suit le pied des meubles : on y bute en avançant, on le longe de côté, et un meuble qui
          // avance plus que ça arrête de côté.
          next = Math.max(next, climbZone.back(body.x, lane));
          // Hors du sol (le soubassement sous un plancher) : on reste au bord.
          if (!within(climbZone, body.x, next)) next = lane;
          const nx = Math.max(climbZone.x1, Math.min(climbZone.x2, body.x + body.vx * dt));
          const wall = climbZone.back(nx, next);
          if (wall > next + 4) {
            // Un coin de meuble qui avance un peu : en poussant de côté, on le contourne tout seul par devant.
            if (dir && !up && !body.hop && canRound(climbZone, body.x, next, wall)) {
              body.vy = CLIMB * 1.2 * s * pace;
              next = Math.min(wall, next + body.vy * dt);
            }
            body.vx = 0;
          } else {
            body.x = nx;
            next = Math.max(next, wall);
          }
        } else {
          // Hors de l'allée, le fond est un mur (les rayons) : on y bute. follow : une allée en biais (un sentier qui
          // monte en diagonale), ↑ / ↓ la suivent et l'on glisse de côté le long de son bord.
          if (!climbZone.follow && !within(climbZone, body.x, next)) next = lane;
          const [lo, hi] = climbZone.edges ? climbZone.edges(next) : [climbZone.x1, climbZone.x2];
          body.x = Math.max(lo, Math.min(hi, body.x + body.vx * dt));
        }
        body.lane = next;
        if (body.hop) {
          // Relâcher Espace tôt coupe le petit saut, comme un saut ordinaire : on dose sa hauteur.
          if (!(k & KEY.jump) && body.hopV > JUMP * JUMP_CUT) body.hopV = JUMP * JUMP_CUT;
          body.hopV -= GRAVITY * dt;
          body.hopZ += body.hopV * dt;
          if (body.hopZ <= 0) {
            body.hop = false;
            body.hopZ = 0;
            body.landed = body.time;
            body.landSpeed = -body.hopV;
          }
        }
        body.y = next - (body.hopZ || 0);
        if (!climbZone.stay && next >= climbZone.y2) {
          // Revenu au bord de l'allée : on reprend pied sur le sol.
          body.y = climbZone.y2;
          body.climb = false;
          body.aisle = false;
          const floor = findGround(body, map, 4, t);
          if (floor) { body.y = floor.y; body.ground = floor.surface; body.vy = 0; }
        } else body.ground = body.hop ? null : climbZone.floor || climbZone.floors?.[0] || null;
        body.jumpHeld = jumpKey;
        return;
      }
    }

    // --- Grimpe ---
    if (!body.climb && climbZone && !climbZone.walk && !jumpKey) {
      const below = climbZone.y2 > body.y + 4;
      if ((up && body.y > climbZone.y1 + 2) || (down && below && (!body.ground || downPressed))) {
        body.climb = true;
        body.ground = null;
        body.vx = 0;
        body.vy = 0;
      }
    }
    if (body.climb) {
      if (!climbZone) body.climb = false;
      else if (jumpPressed) {
        body.climb = false;
        body.vy = -JUMP * 0.72;
        body.vx = dir * WALK;
        body.jumped = body.time;
        body.jumpHeld = true;
        return;
      } else {
        body.vx = dir * CLIMB_SIDE * (body.pace || 1);
        body.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * CLIMB * (body.pace || 1);
        const nx = body.x + body.vx * dt;
        if (nx < climbZone.x1 || nx > climbZone.x2) {
          // Pousser sur le côté au bord de l'échelle : on lâche prise.
          body.climb = false;
          body.x = nx;
          body.vx = dir * WALK * 0.6;
          body.vy = 0;
          body.jumpHeld = jumpKey;
          return;
        }
        body.x = nx;
        const before = body.y;
        body.y += body.vy * dt;
        if (body.y <= climbZone.y1) {
          // En haut : si une plateforme est là, on monte dessus.
          body.y = climbZone.y1;
          const top = findGround(body, map, 3, t);
          if (top && up) { body.climb = false; body.y = top.y; body.ground = top.surface; body.vy = 0; }
        }
        if (body.vy > 0) {
          const floor = landing(body, map, before, t);
          if (floor) { body.climb = false; land(body, floor); }
        }
        if (body.y > climbZone.y2) body.y = climbZone.y2;
        body.jumpHeld = jumpKey;
        return;
      }
    }

    // --- Nage ---
    // La soucoupe passée sous la surface (sortie dans l'eau, ou poussée dedans) : elle remonte se poser dessus.
    if (water && body.hover) {
      body.y = water.y;
      body.vy = 0;
      body.swim = false;
      body.ground = surfacesOf(body, map).find((surface) => surface.hover && surfaceY(surface, body.x, t) === water.y) || null;
      body.jumpHeld = jumpKey;
      return;
    }
    const depth = water ? body.y - water.y : 0;
    const swimming = Boolean(water) && depth > 8 && !(body.ground && depth < FLOAT - 6);
    // Plouf seulement en entrant par la surface (pas en se relevant d'un siège au fond).
    if (swimming && !body.swim && depth < 40) {
      body.splashed = body.time;
      body.splashSpeed = Math.max(0, body.vy); // avant le freinage dans l’eau
    }
    body.swim = swimming;
    if (swimming) {
      const seat = body.ground?.seat ? body.ground : null;
      body.ground = null;
      body.air = 0;
      // Pieds sur un siège au fond de l'eau, ↓ tenu (on vient de plonger dessus) : on s'y assoit.
      // Lâcher ↓ ferait remonter avant d'avoir pu réappuyer, d'où la touche tenue et pas un nouvel appui.
      if (seat && down && !dir && !up && !(k & KEY.jump) && Math.abs(body.vx) < 60) {
        Object.assign(body, { sit: true, swim: false, ground: seat, vx: 0, vy: 0, jumpHeld: jumpKey });
        return;
      }
      const target = dir * SWIM * (body.pace || 1);
      body.vx += Math.sign(target - body.vx) * Math.min(Math.abs(target - body.vx), 900 * dt);
      // Flottaison : la vitesse verticale tend vers celle qui ramène les pieds à FLOAT sous la surface
      // et ralentit en approchant (pas d'effet bouchon). ↑ sort un peu plus la tête, ↓ nage vers le fond.
      // Juste après un saut, on laisse l'élan et la pesanteur faire.
      const leaping = body.time - body.jumped < 0.35;
      if (leaping) body.vy += GRAVITY * dt;
      else {
        // La houle porte le nageur sans déplacer les seuils de sortie ni le fond.
        const wave = window.WorldWater?.swell(water, body.x, t) || 0;
        const rest = up ? FLOAT - 10 : FLOAT + Math.max(-6, Math.min(6, wave));
        const target = down ? 210 : Math.max(-300, Math.min(300, (rest - depth) * 7));
        body.vy += (target - body.vy) * (1 - Math.exp(-8 * dt));
      }
      // Vitesse de nage limitée, sauf l'élan d'un saut pour sortir de l'eau.
      body.vy = Math.max(leaping ? -JUMP : -420, Math.min(420, body.vy));
      if (jumpPressed && depth < FLOAT + 34) {
        body.vy = -JUMP * 0.86;
        body.jumped = body.time;
      }
      moveX(body, map, body.vx * dt, t);
      // Le fond remonte vers la berge : on remonte avec lui au lieu de passer dessous.
      const bank = findGround(body, map, 0, t);
      if (bank && bank.surface.solid && bank.y < body.y) body.y = bank.y;
      const before = body.y;
      body.y += body.vy * dt;
      if (body.vy >= 0) {
        // Pieds sur le fond : compte comme un sol, en eau peu profonde on ressort en marchant.
        const floor = landing(body, map, before, t);
        if (floor) { body.y = floor.y; body.vy = 0; body.ground = floor.surface; }
      }
      body.jumpHeld = jumpKey;
      return;
    }

    // --- Sur la terre ferme ou en l'air ---
    if (body.ground?.stairs) turnOnLanding(body, map, dir);
    const slide = body.ground?.slide;
    // Équipé sur la neige, ou en l'air juste après (on garde l'élan de la glisse).
    const gear = body.gear ? GEAR[body.gear] : body.ground?.ice ? GEAR.glace : null;
    const gliding = gear && (body.ground ? body.ground.glide || (body.ground.ice && gear === GEAR.glace) : body.airGlide);
    body.airGlide = Boolean(gliding);
    body.braking = false;
    body.sliding = Boolean(slide) || Boolean(gliding && body.gear === "luge");
    if (body.ground) body.slipSlope = slipOf(body.ground);
    const uphill = Boolean(dir && body.slipSlope && dir * body.slipSlope < 0);
    // Roulé-boulé : à pied sur une pente slip, et en l'air juste après ; sur un replat de la même piste, on roule
    // encore tant qu'il reste de l'élan.
    const rollOn = body.ground && (body.slipSlope || (body.ground.slip && body.rolling && Math.abs(body.vx) > 40));
    body.rolling = Boolean(!gliding && (body.ground ? rollOn : body.rolling));
    if (gliding && body.ground) glideStep(body, gear, dir, dt);
    else if (gliding) body.vx -= Math.sign(body.vx) * Math.min(Math.abs(body.vx), 30 * dt);
    else if (slide) {
      // On part tout seul dans le sens de la pente.
      const { x1, x2, y1, y2, slideSpeed } = body.ground;
      const slope = Math.sign(y2 - y1) || Math.sign(slide);
      if (slideSpeed) {
        // Toboggan lent : vitesse plafonnée le long de la pente (plus la pente est raide, moins on
        // avance en largeur), et départ plus doux.
        const max = slideSpeed / Math.hypot(1, (y2 - y1) / Math.max(1, x2 - x1));
        body.vx = Math.max(-max, Math.min(max, body.vx + slope * SLIDE_ACCEL * 0.35 * dt));
      } else body.vx = Math.max(-SLIDE_MAX, Math.min(SLIDE_MAX, body.vx + slope * SLIDE_ACCEL * dt));
    } else if (body.rolling) {
      // On roule dans la neige : la pente entraîne, les touches ne servent plus à rien.
      if (body.ground) {
        const s = body.slipSlope;
        body.vx += ROLL.pull * (s / (1 + s * s)) * dt;
        body.vx -= Math.sign(body.vx) * Math.min(Math.abs(body.vx), ROLL.friction * dt);
        body.vx = Math.max(-ROLL.max, Math.min(ROLL.max, body.vx));
      } else body.vx -= Math.sign(body.vx) * Math.min(Math.abs(body.vx), 30 * dt);
    } else {
      // Le vent de la carte ; sinon celui d'une tempête (meteo.js), le même chez tous.
      const blow = map.wind ? map.wind(body.x, body.y, t) : window.WorldMeteo?.push?.(map, t) || 0;
      const running = body.k & KEY.run && body.ground && !body.ground.stairs && !body.gear ? RUN : 1;
      const target = (uphill ? 0 : dir) * WALK * running * (body.pace || 1) * (body.boost || 1) * (body.ground?.stairs ? pace(body.ground) : 1) + (dir || !body.ground ? blow : Math.sign(blow) * Math.max(0, Math.abs(blow) - 100) * 0.5);
      const accel = body.ground ? ACCEL : AIR_ACCEL;
      // En l'air, on garde l'élan d'un toboggan ou d'un jet tant qu'on va dans le même sens.
      const keep = !body.ground && Math.abs(body.vx) > WALK && Math.sign(body.vx) === (dir || Math.sign(body.vx));
      if (!keep) {
        if (body.vx < target) body.vx = Math.min(target, body.vx + accel * dt);
        else if (body.vx > target) body.vx = Math.max(target, body.vx - accel * dt);
      } else body.vx -= Math.sign(body.vx) * 200 * dt;
    }

    // Saut : tampon (appui un peu avant l'atterrissage) et « coyote » (un peu après le rebord).
    if (jumpPressed) body.jumpBuffer = BUFFER;
    body.jumpHeld = jumpKey;
    body.jumpBuffer = Math.max(0, body.jumpBuffer - dt);
    body.air = body.ground ? 0 : body.air + dt;

    // ↓ au sol : s'asseoir sur un siège, sinon descendre d'une plateforme.
    if (body.ground && downPressed && !jumpKey) {
      if (body.ground.seat && Math.abs(body.vx) < 30) {
        body.sit = true;
        body.vx = 0;
        return;
      }
      if (!body.ground.solid && !body.ground.stairs && !body.ground.keep) {
        body.dropUntil = body.time + 0.25;
        body.dropY = body.y;
        body.ground = null;
        body.y += 2;
      }
    }

    if (body.jumpBuffer > 0 && (body.ground || body.air < COYOTE) && body.vy >= 0) {
      body.vy = -JUMP * (body.jumpPace || 1) * (gliding ? gear.jump : 1);
      body.ground = null;
      body.air = COYOTE;
      body.jumpBuffer = 0;
      body.jumped = body.time;
    }
    if (!jumpKey && body.vy < -JUMP * JUMP_CUT && body.time - body.bounced > 0.3 && body.time - body.launched > 0.3) body.vy = -JUMP * JUMP_CUT;

    // Jets : vapeur, geyser…
    const jet = find(map.launchers, body.x, body.y);
    if (jet && (!jet.active || jet.active(t)) && body.vy > -jet.power) {
      body.vy = -jet.power;
      body.ground = null;
      body.air = COYOTE;
      body.launched = body.time;
    }

    // Une plateforme mobile emporte ceux qui sont dessus. Sur une plateforme hold, on suit exactement là où elle est
    // allée depuis le pas d'avant, même après un saut d'horloge (image lente, onglet en arrière-plan), au lieu de
    // la laisser filer sans nous ; au premier pas, la carte vient de nous y poser : rien à suivre (une perche prise
    // pile quand elle repasse au départ sautait sinon du haut de la boucle au bas, et nous jetait hors de la carte).
    if (body.ground?.move) {
      const [bx, by] = body.ground.move(t);
      const [ax, ay] = !body.ground.hold ? body.ground.move(t - dt) : body.heldOn === body.ground ? body.heldAt : [bx, by];
      body.x += bx - ax;
      body.y += by - ay;
      if (body.ground.hold) { body.heldOn = body.ground; body.heldAt = [bx, by]; }
    }
    if (!body.ground?.hold) body.heldOn = null;

    // Mouvement horizontal, bloqué par les bords de la carte et les falaises.
    const from = body.ground && (gliding || body.rolling) ? { x: body.x, y: body.y, s: slopeOf(body.ground) } : null;
    moveX(body, map, body.vx * dt, t);

    if (body.ground) {
      // Au sol : on colle à la surface (pentes, marches), sinon on tombe. Dans un escalier, on suit
      // sa volée tant qu'elle continue, même si une autre passe juste au-dessus (au palier).
      const flight = body.ground.stairs ? surfaceY(body.ground, body.x, t) : null;
      const ground = flight !== null ? { surface: body.ground, y: flight } : findGround(body, map, body.sliding ? SNAP_DOWN * 1.6 : SNAP_DOWN, t);
      // En glissant, une bosse franchie vite fait décoller : on part dans le prolongement de la pente quittée.
      const lip = from && ground && ground.surface !== body.ground ? (slopeOf(ground.surface) - from.s) * Math.sign(body.vx) : 0;
      if (lip * Math.abs(body.vx) > LAUNCH && Math.abs(body.vx) > 180) {
        body.y = from.y + from.s * (body.x - from.x);
        body.vy = body.vx * from.s;
        body.ground = null;
        body.jumped = body.time;
        body.lip = body.time;
      } else if (ground) {
        const was = body.ground;
        body.y = ground.y;
        body.vy = 0;
        body.ground = ground.surface;
        if (ground.surface !== was && ground.surface.bounce) bounce(body);
      } else if (body.ground.stairs) {
        // Bout d'une volée sans suite (palier, mur) : on s'arrête au bord au lieu de tomber.
        const edge = body.x < body.ground.x1 ? body.ground.x1 : body.ground.x2;
        body.x = edge;
        body.y = surfaceY(body.ground, edge, t);
        body.vx = 0;
      } else {
        body.ground = null;
        if (from) body.vy = body.vx * from.s;
      }
    }
    if (!body.ground) {
      const before = body.y;
      body.vy = Math.min(MAX_FALL, body.vy + GRAVITY * dt);
      body.y += body.vy * dt;
      if (body.vy >= 0) {
        const ground = landing(body, map, before, t);
        if (ground) land(body, ground);
      }
      if (body.y > map.height + 400) Object.assign(body, { x: map.spawn.x, y: map.spawn.y, vx: 0, vy: 0, ground: null, climb: false });
    }
  }

  // Vitesse dans un escalier : on marche à vitesse normale le long des marches, donc moins vite en
  // largeur quand c'est raide.
  const pace = (flight) => {
    const slope = (flight.y2 - flight.y1) / (flight.x2 - flight.x1);
    return 1 / Math.sqrt(1 + slope * slope);
  };

  // Palier : arrêté au bout d'une volée, repartir dans l'autre sens fait prendre la volée qui part du
  // même palier (quelques pixels plus haut ou plus bas, pour que les autres écrans sachent laquelle
  // on suit). Seulement depuis l'arrêt : celui qui vient d'en changer ne rebascule pas.
  function turnOnLanding(body, map, dir) {
    const flight = body.ground;
    if (!dir || body.vx * dir > 0) return;
    const left = dir > 0 && Math.abs(body.x - flight.x1) < 0.5;
    const right = dir < 0 && Math.abs(body.x - flight.x2) < 0.5;
    if (!left && !right) return;
    const [end, high] = left ? ["x1", "y1"] : ["x2", "y2"];
    const next = map.surfaces.find((other) => other !== flight && other.stairs && Math.abs(other[end] - flight[end]) < 1 && Math.abs(other[high] - flight[high]) < 4);
    if (next) body.ground = next;
  }

  // Haut du sol plein (le terrain) à l'abscisse x, ou Infinity s'il n'y en a pas.
  function solidTop(map, x, t) {
    let best = Infinity;
    for (const surface of map.surfaces) {
      if (!surface.solid) continue;
      const y = surfaceY(surface, x, t);
      if (y !== null && y < best) best = y;
    }
    return best;
  }

  // Avance horizontale : une pente de sol plein trop raide (falaise, rocher) arrête, comme les bords de la carte.
  function moveX(body, map, dx, t) {
    if (dx) {
      const rise = body.y - solidTop(map, body.x + dx, t);
      if (rise > Math.abs(dx) * MAX_SLOPE + 0.5) body.vx = 0;
      else body.x += dx;
    }
    clampWalls(body, map);
  }

  function clampWalls(body, map) {
    const [minX, maxX] = map.walls;
    if (body.x < minX) { body.x = minX; body.vx = 0; }
    if (body.x > maxX) { body.x = maxX; body.vx = 0; }
  }

  // Avance un corps de dt secondes par pas fixes (sert à rattraper le retard d'un message reçu).
  function advance(body, map, seconds) {
    let left = Math.min(seconds, 0.5);
    while (left > 1e-6) { step(body, map, Math.min(STEP, left)); left -= STEP; }
  }

  window.WorldPhysics = { STEP, KEY, FLAG, TIRED_SHIFT, PACE, JUMP_PACE, WALK, RUN, JUMP, GEAR, CRASH_T, create, step, advance, surfaceY, waterAt };
})();
