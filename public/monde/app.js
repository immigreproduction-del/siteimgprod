/* Monde 2D en ligne — boucle d'affichage, clavier, réseau, bulles, changements de carte.
   La physique est dans physics.js, les dessins dans art.js, les cartes dans maps.js. */
(() => {
  "use strict";

  const { STEP, KEY, FLAG, TIRED_SHIFT, PACE, JUMP_PACE, create, step } = window.WorldPhysics;
  const Art = window.WorldArt;
  const Maps = window.WorldMaps;
  const desktop = document.documentElement.classList.contains("kafapp");
  const Sound = window.WorldSound;
  const Sky = window.WorldSky;
  const Board = window.WorldBoard;
  const Hud = window.WorldHud;
  const Bar = window.WorldBar;
  const Chat = window.WorldChat;
  const Needs = window.WorldNeeds;
  const Missions = window.WorldMissions;
  const Inventory = window.WorldInventory;
  const Arrosoir = window.WorldArrosoir;
  const Gestes = window.WorldGestes;
  // Les habitants qui vivent leur journée d'un lieu à l'autre (habitants.js), et les événements rares (evenements.js).
  const Habitants = window.WorldHabitants;
  const Events = window.WorldEvenements;
  const Amis = window.WorldAmis;
  const Plan = window.WorldPlan;
  const Fete = window.WorldFete;
  const Noel = window.WorldNoel;
  const Duels = window.WorldDuels;
  const W = 1280;
  const H = 720;
  const LOOK_KEY = "monde-look";
  // Le statut sous le pseudo (« fait la cuisine ») : /statut dans le tchat, ou le bouton à côté des gestes. Gardé ici,
  // renvoyé en arrivant dans chaque lieu ; le serveur le montre aux autres.
  const STATUS_KEY = "monde-statut";
  let myStatus = "";
  try { myStatus = String(localStorage.getItem(STATUS_KEY) || "").slice(0, 32); } catch {}
  // AFK : plus rien touché depuis 5 minutes (clavier, souris, doigt), le statut passe tout seul à « AFK », sauf si
  // on en a déjà mis un. Il repart au premier geste. Jamais gardé : c'est un état, pas un choix.
  let afk = false;
  // Un titre est un statut choisi pour la session. Le texte personnel reste intact.
  let wornTitle = "", titleOwner = "";
  const shownStatus = () => wornTitle || myStatus || (afk ? "AFK" : "");
  // Pendant le chargement : une astuce au hasard sous la roue.
  const TIPS = [
    "Devant un objet qui brille, <b>↓</b> pour t'en servir.",
    "Le plan du Kafmonde te montre où sont les autres joueurs.",
    "À minuit pile, il se passe toujours quelque chose au Kafé.",
    "À minuit et demi, le Chalet veille au coin du feu.",
    "Clique sur un joueur pour voir son profil ou lui chuchoter.",
    "Le Kafexpress part à heure fixe : regarde le panneau de la gare.",
    "Ton perso se change dans <b>Apparence</b>.",
    "Le bouton 🔊 cache aussi les réglages : pseudos, mode léger…",
    "Range jusqu'à trois tenues dans <b>Apparence</b>, et change de look en un clic.",
  ];
  {
    const box = document.getElementById("mondeLoading");
    if (box && !box.querySelector("p")) {
      const tip = document.createElement("p");
      tip.innerHTML = TIPS[Math.floor(Math.random() * TIPS.length)];
      box.append(tip);
    }
  }
  const LOOK_AUTO_KEY = "monde-look-auto";   // l'apparence est encore celle tirée au hasard
  // Cette page : le serveur n'en garde qu'une en ligne par compte (une nouvelle page coupe l'ancienne).
  const TAB = Array.from(crypto.getRandomValues(new Uint8Array(9)), (byte) => (byte % 36).toString(36)).join("");
  const PLACE_KEY = "monde-place";      // où j'étais en partant (carte et position), sur cet appareil
  const RECEIPT_KEY = "monde-verre";    // le reçu de mon verre en cours, pour cet onglet
  const RESYNC_MS = 1500;           // en mouvement, un rappel de position de temps en temps
  const RESYNC_AIR_MS = 400;        // en l'air ou sur ce qui bouge (télésiège, perche, train) : les écarts grandissent vite
  // Sur téléphone, en mouvement : un rappel tous les quarts de seconde. Le wifi d'un téléphone s'endort entre deux envois
  // espacés et retient alors le suivant (on le voyait saccader chez les autres) ; des envois réguliers le gardent éveillé.
  const RESYNC_TOUCH_MS = 250;
  const BUBBLE_MS = 6500;

  const SOUND_MS = 1500;            // le nom d'un son de la soundboard au-dessus de la tête
  const TIRED_EYES = [0, 0.5, 0.8, 1];  // paupières mi-closes selon la fatigue (faim, soif)
  const ASLEEP_AFTER = 30;          // secondes sans bouger ni parler avant de piquer du nez
  const HEAR = 760;                 // au-delà, on n'entend plus les autres
  const SERVE_MS = 1800;            // le verre commandé : rempli, glissé sur le comptoir, attrapé
  const CLINK_MS = 1000;
  const ARRIVE_MS = 2500;           // en arrivant sur une carte, le noir attend l'accueil du lieu au plus ce temps-là
  const FX_SECONDS = { confettis: 10, fumee: 20, laser: 15 };   // effets de la cabine du DJ (comme sur le site)
  const TCHIN_REACH = 150;          // pour trinquer, assez près (le serveur tolère un peu plus)
  const GESTURE_REACH = 280;        // un geste s'adresse tout seul au joueur le plus proche, jusqu'à cette distance
  const GESTURE_LIMIT = { max: 4, window: 20_000 };   // pas de flood : 4 gestes par 20 s (le serveur vérifie aussi)
  // Smileys tapés dans le tchat : le visage suit (dans cet ordre, « >:( » avant « :( »).
  const TYPED_EMOTES = [
    [/(^|\s)(>:-?\(|grr+)(?=\s|[!.?]|$)/i, 6],
    [/(^|\s);-?\)(?=\s|[!.?]|$)/, 4],
    [/(^|\s)(:-?D|x-?D|mdr+|ptdr+|lol)(?=\s|[!.?]|$)/i, 1],
    [/(^|\s)(:-?\)|=\)|\^\^)(?=\s|[!.?]|$)/, 0],
    [/(^|\s)(:-?\(|:'\()(?=\s|[!.?]|$)/, 3],
    [/(^|\s)(:-?[oO]|[oO]_[oO])(?=\s|[!.?]|$)/, 5],
    [/<3|❤/, 2],
    [/(^|\s)(:\$|\^\^'|>_<)(?=\s|[!.?]|$)/, 7],
    [/(^|\s)(B-?\)|8-?\))(?=\s|[!.?]|$)/, 8],
    [/(^|\s)zz+(?=\s|[!.?]|$)/i, 9],
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const canvas = $("#mondeCanvas");
  // Avec transparence : le ciel est peint par-dessous le décor (destination-over), voir draw().
  const ctx = canvas.getContext("2d");
  const stage = $("#mondeStage");
  const root = $("#monde");
  const narrow = matchMedia("(max-width: 700px)");
  // Écran tactile (téléphone, tablette) : manette au doigt, 📱 devant le pseudo dans le tchat des autres.
  // Sur téléphone, mobile.js pose sa propre interface (debout ou couché, mobile.css).
  const Mobile = window.MondeMobile || { touch: false, phone: false, orientation: () => null, typing: () => false };
  const TOUCH = Mobile.touch;

  const world = {
    map: null,
    mapId: "",
    layers: null,            // décor pré-dessiné (fond, avant-plan) à la bonne résolution
    scale: 1,
    dpr: 1,
    me: null,
    people: new Map(),       // id → personnage (moi compris)
    population: 0,           // joueurs dans tout le Kafmonde (toutes cartes), donné par le serveur
    mapCounts: {},           // et sur chaque carte (id → présents), pour le plan
    connection: null,
    online: false,
    keys: 0,
    sentKeys: -1,
    lastSent: 0,
    fade: 1,                 // fondu d'entrée/sortie de carte
    leaving: null,
    muted: new Set(),
    downHeld: false,         // ↓ déjà enfoncé (le comptoir s'ouvre à l'appui, pas en continu)
    actionAt: 0,             // depuis quand le bouton du moment a changé
    receipt: loadReceipt(),  // mon verre en cours (payé ou offert) : reprend sa place dans ma main partout
    gifts: new Map(),        // verres offerts pas encore remis (l'autre était parti) : id → { r, until, name }
    clinks: [],              // verres qui trinquent (éclat et « Tchin ! »)
    dust: [],                // la poussière des pas (kickDust)
    fx: [],                  // effets de la cabine du DJ en cours : { fx, at, until, seconds, seed }
    action: "",              // bouton du moment : KafBar ou trinquer
    partner: null,
    admin: false,
    look: loadLook(),
    selected: "",
    clockOffset: 0,          // écart avec l'horloge du serveur (plateformes mobiles synchronisées)
  };

  const clock = () => (Date.now() + world.clockOffset) / 1000;
  let group = null;

  function loadReceipt() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(RECEIPT_KEY) || "null");
      return saved && typeof saved.r === "string" && saved.until > Date.now() ? saved : null;
    } catch {
      return null;
    }
  }

  function loadLook() {
    try {
      const saved = JSON.parse(localStorage.getItem(LOOK_KEY) || "null");
      if (saved && [saved.c, saved.e, saved.h].every(Number.isInteger)) {
        // Avant : les lunettes étaient des yeux (2 et 3, maintenant des accessoires) et le Bonhomme (1) un perso.
        if (!saved.v) {
          if (saved.e === 2 || saved.e === 3) { saved.a = saved.e - 1; saved.e = 0; }
          saved.v = 2;
        }
        if (saved.p === 1) saved.p = 0;
        return saved;
      }
    } catch {}
    // Tirée au hasard, et marquée comme telle : une apparence choisie sur un autre appareil passe devant (compte.js).
    const look = { c: Math.floor(Math.random() * Art.COLORS.length), e: 0, h: 0 };
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); localStorage.setItem(LOOK_AUTO_KEY, "1"); } catch {}
    return look;
  }

  // Dernier endroit où je me tenais : on y revient à la prochaine visite (rien n'est envoyé au serveur).
  function loadPlace() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLACE_KEY) || "null");
      const map = saved && Maps[saved.map];
      if (!map || ![saved.x, saved.y].every(Number.isFinite)) return null;
      if (saved.x < map.walls[0] || saved.x > map.walls[1] || saved.y < 0 || saved.y > H) return null;
      return { map: saved.map, spawn: { x: saved.x, y: saved.y - 2, d: saved.d === -1 ? -1 : 1 } };
    } catch { return null; }
  }
  let placeSavedAt = 0;
  function savePlace(now, force = false) {
    const body = world.me?.body;
    if (!body || world.leaving || (!force && (now - placeSavedAt < 2000 || !body.ground || body.ground.move))) return;
    placeSavedAt = now;
    try { localStorage.setItem(PLACE_KEY, JSON.stringify({ map: world.mapId, x: Math.round(body.x), y: Math.round(body.y), d: body.d })); } catch {}
  }
  // picked : choisie dans l'apparence (elle n'est plus tirée au hasard).
  function saveLook(picked = false) {
    try {
      localStorage.setItem(LOOK_KEY, JSON.stringify(world.look));
      if (picked) localStorage.removeItem(LOOK_AUTO_KEY);
    } catch {}
    // Le sac ouvert suit l'apparence (le bouton de la soucoupe ou de la tranche dépend du perso choisi).
    window.dispatchEvent(new CustomEvent("monde:look"));
  }
  // Changer un bout de l'apparence depuis ailleurs (le sac : le montrer sur le dos ou le ranger) : gardée, montrée aux autres.
  window.WorldLook = {
    get: () => world.look || {},
    set(patch) {
      world.look = { ...world.look, ...patch };
      saveLook(true);
      if (world.me) world.me.look = world.look;
      send({ t: "look", look: world.look });
    },
  };

  // ---------- Personnages ----------

  // Le Petit gris dans sa soucoupe (art.js, ridesUfo ; le sac la sort ou la range) : il file plus vite.
  const UFO_BOOST = 1.7;
  const boostOf = (look) => (window.WorldArt?.ridesUfo?.(look) ? UFO_BOOST : 1);

  // Sur un sol en profondeur (2.5D : Armadillo, sa gare, le supermarché…), physics.js marque climb avec aisle : on y
  // marche, on ne grimpe pas. deep : on y avance vers le fond ou vers l'avant (vy), ce que vx ne dit pas.
  const climbing = (body) => body.climb && !body.aisle;
  const deep = (body) => body.aisle && Math.abs(body.vy) > 20;

  function character(person, state) {
    const body = create(state);
    body.prevX = body.x;
    body.prevY = body.y;
    return {
      // player : un vrai joueur (ou l'aperçu de l'Apparence) ; les autres persos dessinés sont des PNJ (art.js les habille).
      id: person.id, name: person.name || "Anonyme", avatar: person.avatar || "", look: person.look || { c: 0, e: 0, h: 0 }, player: true,
      xp: person.xp || 0, drink: person.drink ? drinkFrom(person.drink) : null, mob: Boolean(person.mob),
      status: typeof person.status === "string" ? person.status.slice(0, 32) : "",
      body, offsetX: 0, offsetY: 0,
      // still : déjà immobile depuis un moment (le serveur le dit) : il dort peut-être déjà.
      anim: { walk: 0, climb: 0, blinkAt: performance.now() + 1500 + Math.random() * 3000, blinkUntil: 0, turn: body.d, breath: Math.random() * 6, still: (person.idle || 0) / 1000, settling: person.idle > 2000 },
      bubbles: [], emote: null, joinedAt: performance.now(),
    };
  }

  // Un verre tel que le serveur le décrit (ce qu'il reste, depuis quand), sur l'horloge de cette page.
  function drinkFrom({ i, left, age }, serve = 0) {
    const now = performance.now();
    return { i, at: now - age, until: now + left, serve, ready: serve ? serve + SERVE_MS : 0 };
  }
  const holding = (person, now = performance.now()) => Boolean(person?.drink && now < person.drink.until);
  // Couleur du perso, éclaircie pour rester lisible sur le fond sombre du tchat.
  // Dans le tchat : la couleur choisie pour le pseudo, sinon celle du perso, éclaircie.
  const colorOf = (person) => (person ? Art.NAME_COLORS?.[person.look?.pc]?.color || Art.shade(Art.COLORS[person.look?.c]?.body || Art.COLORS[0].body, 0.3) : "");
  const who = (person) => ({ id: person.id, name: person.name, color: colorOf(person), mob: person.mob });

  // age : depuis combien de secondes cet état est parti de chez lui (le trajet réseau). On rejoue ce temps-là avec la
  // même physique, pour le voir là où il est vraiment, et pas là où il était quand il a appuyé.
  function applyState(person, s, smooth = true, age = 0) {
    const body = person.body;
    const beforeX = body.x + person.offsetX;
    const beforeY = body.y + person.offsetY;
    Object.assign(body, { x: s.x, y: s.y, vx: s.vx, vy: s.vy, d: s.d, k: s.k & (KEY.left | KEY.right | KEY.down | KEY.jump | KEY.up | KEY.run) });
    body.jumpHeld = Boolean(s.k & KEY.jump);
    body.downHeld = Boolean(s.k & KEY.down);
    body.upHeld = Boolean(s.k & KEY.up);
    body.climb = Boolean(s.k & FLAG.climb);
    body.sit = Boolean(s.k & FLAG.sit);
    body.dance = Boolean(s.k & FLAG.dance);
    // Ce qu'il dit de sa danse : la physique d'ici l'arrêterait s'il n'a pas encore de sol sous les pieds (il arrive
    // pendant mon fondu, le sol n'est pas retrouvé tout de suite) ; on la lui rend dès qu'il est posé (frame).
    person.netDance = body.dance;
    // À skis ou en luge (physics.js, glide) : posé par la carte chez lui, il glisse ici aussi.
    body.gear = s.k & FLAG.ski ? "ski" : s.k & FLAG.luge ? "luge" : null;
    // Des skis loués sur le dos (maps/pistes.js) : ceux qui arrivent après les voient aussi.
    body.carry = Boolean(s.k & FLAG.carry);
    // Affamé ou assoiffé : il va plus lentement ici aussi (physics.js), et il a l'air fatigué.
    person.tier = (s.k >> TIRED_SHIFT) & 3;
    body.pace = PACE[person.tier];
    body.jumpPace = JUMP_PACE[person.tier];
    body.boost = boostOf(person.look);
    body.hover = boostOf(person.look) > 1;
    body.ground = null;
    if (s.k & FLAG.ground) {
      // Au sol chez lui : on le pose sur la même surface ici, sans fausse retombée. Sur une plateforme qui bouge (le
      // siège du télésiège, une perche du tire-fesse), son état est parti un peu avant d'arriver ici et la plateforme a
      // avancé entre-temps : on le remet dessus, là où elle est maintenant, au lieu de le laisser tomber dans le vide.
      const ground = nearestSurface(body.x, body.y) || rideOf(person, body.x, body.y);
      if (ground) { body.ground = ground.surface; body.x = ground.x ?? body.x; body.y = ground.y; }
    }
    // Rattraper le trajet : seulement s'il bouge, et pas sur une plateforme mobile (rideOf l'y remet déjà où elle est).
    const moving = Math.abs(body.vx) > 1 || !body.ground;
    // Jamais sur une carte immobile (le Télésiège) : personne n'y a de physique, et sa position y est un code (son départ,
    // son heure d'embarquement) que la gravité rejouée faussait, d'où des passagers rangés autrement chez chacun.
    if (age > 0 && moving && !body.ground?.move && !body.sit && world.map && !world.map.still) {
      // Jusqu'à 0,4 s de trajet rattrapé (48 pas de 1/120 s). Avant, 15 pas seulement (0,125 s) : un joueur sur
      // téléphone, souvent plus loin que ça en wifi, restait toujours un peu en retard puis sautait en avant.
      const steps = Math.min(48, Math.round(Math.min(age, 0.4) / STEP));
      for (let i = 0; i < steps; i += 1) step(body, world.map);
      body.prevX = body.x;
      body.prevY = body.y;
    }
    person.ride = body.ground?.move ? body.ground : null;
    // Assis au bord d'un sol en profondeur (dans le train qui entre en gare, devant sa porte) : pas de surface sous
    // lui, mais le sol de la zone le porte ; sans lui, la physique le relèverait aussitôt ici.
    if (body.sit && !body.ground) body.ground = zoneFloor(body);
    if (smooth) { person.offsetX = beforeX - body.x; person.offsetY = beforeY - body.y; }
    else { person.offsetX = 0; person.offsetY = 0; body.prevX = body.x; body.prevY = body.y; }
  }

  // Le sol de la zone en profondeur (walk + auto) où l'on est, ou null.
  function zoneFloor(body) {
    const zone = world.map.climbs?.find((z) => z.walk && z.auto && body.x >= z.x1 && body.x <= z.x2 && body.y >= z.y1 - 1 && body.y <= z.y2 + 1);
    return zone?.floor || zone?.floors?.[0] || null;
  }

  // La plateforme mobile qui porte un joueur d'ailleurs : celle d'avant s'il y était déjà (une perche ne se change pas
  // en une autre), sinon la plus proche ; x ramené dessus si le retard l'en a fait sortir. null : aucune assez près.
  const RIDE_REACH = { x: 48, y: 64 };
  function rideOf(person, x, y) {
    const t = world.map.t || clock();
    let best = null;
    for (const surface of world.map.surfaces) {
      if (!surface.move) continue;
      const [ox] = surface.move(t);
      const lx = Math.max(surface.x1, Math.min(surface.x2, x - ox));
      if (Math.abs(lx - (x - ox)) > RIDE_REACH.x) continue;
      const sy = window.WorldPhysics.surfaceY(surface, lx + ox, t);
      if (sy === null || Math.abs(sy - y) > RIDE_REACH.y) continue;
      const score = Math.abs(sy - y) + Math.abs(lx - (x - ox)) - (surface === person.ride ? 1000 : 0);
      if (!best || score < best.score) best = { surface, x: lx + ox, y: sy, score };
    }
    return best;
  }

  function nearestSurface(x, y) {
    let best = null;
    for (const surface of world.map.surfaces) {
      const sy = window.WorldPhysics.surfaceY(surface, x, world.map.t || clock());
      if (sy === null || Math.abs(sy - y) > 3) continue;
      if (!best || Math.abs(sy - y) < Math.abs(best.y - y)) best = { surface, y: sy };
    }
    return best;
  }

  // Point d'arrivée sur une carte (sortie, porte, dernier endroit gardé) : s'il est passé sous le
  // sol (carte redessinée, sol remonté), on le remet sur la surface la plus proche au lieu de
  // laisser tomber dans le vide. Plus haut que le sol, on tombe simplement dessus.
  function arrival(map, start) {
    const { surfaceY, waterAt } = window.WorldPhysics;
    if (waterAt(map, start.x, start.y)) return start;
    // Dans un sol en profondeur (walk + auto), le point d'arrivée est une profondeur où l'on tient déjà debout.
    if (map.climbs?.some((z) => z.walk && z.auto && start.x >= z.x1 && start.x <= z.x2 && start.y >= z.y1 && start.y <= z.y2)) return start;
    let best = null;
    for (const surface of map.surfaces) {
      if (surface.move) continue;
      const y = surfaceY(surface, start.x, 0);
      if (y !== null && (best === null || Math.abs(y - start.y) < Math.abs(best - start.y))) best = y;
    }
    return best !== null && best < start.y ? { ...start, y: best - 2 } : start;
  }

  // Les touches qui arrêtent une danse (physics.js) : un pas, un saut, ↑ ou ↓.
  const DANCE_STOP = KEY.left | KEY.right | KEY.jump | KEY.up | KEY.down;
  function stateOf(body) {
    return { x: Math.round(body.x * 10) / 10, y: Math.round(body.y * 10) / 10, vx: Math.round(body.vx), vy: Math.round(body.vy), d: body.d, k: body.k | (body.ground ? FLAG.ground : 0) | (body.climb ? FLAG.climb : 0) | (body.sit ? FLAG.sit : 0) | (body.dance ? FLAG.dance : 0) | ((body.tier || 0) << TIRED_SHIFT) | (body.gear === "ski" ? FLAG.ski : body.gear === "luge" ? FLAG.luge : 0) | (body.carry ? FLAG.carry : 0) };
  }

  // ---------- Réseau ----------

  function connect(mapId, spawn) {
    // Le lieu d'arrivée a pu être ouvert pendant le fondu (leave) : on reprend sa connexion.
    let next = world.next;
    world.next = null;
    if (next && next.mapId !== mapId) { next.connection.close(); next = null; }
    world.connection?.close();
    world.people.clear();
    if (world.selected) openCard(null);
    // La carte quittée range tout de suite ce qu'elle a posé hors de la toile (le live de Kafville).
    if (world.map && world.map !== Maps[mapId]) world.map.leave?.();
    pendingDuo = scheduledDuo = null;
    group?.reset();
    window.WorldMotion?.dismiss();
    world.mapId = mapId;
    world.map = Maps[mapId];
    world.clinks = [];
    world.dust = [];
    world.fx = [];
    Chat.reset();
    Bar.close();
    buildLayers();
    // Lieu illustré : on repeint dès que l'image est là (le fondu attend), puis on prépare les lieux voisins.
    const map = world.map;
    Maps.keepArt?.([mapId, ...(map.exits || []).map((exit) => exit.to)]);
    checkVersion();
    Maps.loadArt(map, true).then(() => {
      if (world.map === map && map.art) buildLayers();
      prepareNeighbours(map);
    });
    const start = arrival(world.map, spawn || world.map.spawn);
    const before = world.me;
    world.me = character({ id: "me", name: before?.name, avatar: before?.avatar, look: world.look, xp: before?.xp, mob: TOUCH, status: shownStatus() }, { x: start.x, y: start.y, d: start.d || 1 });
    world.me.isMe = true;
    // Un point d'arrivée peut nous poser assis (à la fenêtre du train qui entre en gare) : « hello » le dit déjà.
    if (start.sit) Object.assign(world.me.body, { sit: true, ground: zoneFloor(start) });
    // Mon verre payé me suit d'un lieu à l'autre (le serveur le confirme avec le reçu, à l'arrivée).
    if (holding(before) && world.receipt?.until > Date.now()) world.me.drink = { ...before.drink, serve: 0, ready: 0 };
    // Mon sort d'Halloween aussi (tête de citrouille, fantôme…) : le lieu d'arrivée le montre aux autres.
    Fete?.wear(world.me, Fete.carry(before, performance.now()), performance.now());
    world.fade = 0;
    world.leaving = null;
    // La carte reste dans le noir jusqu'à l'accueil du lieu, pour arriver avec les joueurs déjà là.
    world.arriving = performance.now();
    Net.joining(world.arriving);
    setStatus("connecting");
    $("#mondeMapName").textContent = world.map.name;
    Chat.setTitle(`${world.map.name} — Monde`);
    Sound?.setAmbience(mapId);
    // Écran géant (la Kafboîte) : la vidéo passe sous la toile, par le trou du mur.
    if (world.map.screen) window.WorldScreen?.enter({ stage: $("#mondeStage"), canvas, rect: world.map.screen, clock });
    else window.WorldScreen?.leave();

    next = next || open(mapId);
    world.connection = next.connection;
    if (next.status) {
      world.online = next.status[0] === "online";
      setStatus(...next.status);
    }
    for (const message of next.messages.splice(0)) receive(message);
  }

  // Les lieux voisins (ceux où mènent les sorties) : leurs illustrations se chargent une à une, quand le jeu est libre,
  // la sortie la plus proche de moi d'abord. Les autres restent prêtes en mémoire (Maps.keepArt les garde).
  function prepareNeighbours(map) {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 300));
    const next = () => {
      if (world.map !== map) return;
      const me = world.me?.body;
      const exits = (map.exits || []).filter((exit) => Maps[exit.to]?.art && !Maps[exit.to].artReady);
      if (!exits.length) return;
      const where = (exit) => (exit.door ? exit.door.x : exit.side === "left" ? 0 : exit.side === "right" ? W : me?.x ?? W / 2);
      exits.sort((a, b) => Math.abs(where(a) - (me?.x ?? 0)) - Math.abs(where(b) - (me?.x ?? 0)));
      Maps.loadArt(Maps[exits[0].to]).then(() => idle(next, { timeout: 1500 }));
    };
    setTimeout(() => idle(next, { timeout: 1500 }), 600);
  }

  // Connexion à un lieu. Ouverte d'avance (pendant le fondu du départ), elle garde son état et ses
  // messages (l'accueil, les joueurs déjà là) jusqu'à ce que connect() la reprenne.
  function open(mapId) {
    const next = { mapId, messages: [], status: null };
    const live = () => world.connection === next.connection;
    // tab : cette page (une reconnexion d'ici n'est pas « une autre page ») ; background : on reste
    // dans le Kafmonde même onglet caché ou appli réduite.
    next.connection = window.ImmigreOnline.open(`/world/${mapId}`, {
      onStatus: (status, detail) => {
        if (!live()) { next.status = [status, detail]; return; }
        world.online = status === "online";
        setStatus(status, detail);
      },
      onRefused: (message) => { if (live()) setStatus("off", message.message); },
      onMessage: (message) => { if (live()) receive(message); else next.messages.push(message); },
      onPing: (ms) => {
        if (!live()) return;
        // Ping lissé ; un pic isolé (onglet qui reprend la main) compte peu.
        world.rtt = world.rtt ? world.rtt * 0.75 + Math.min(ms, world.rtt * 2) * 0.25 : ms;
        Net.ping(ms);
      },
    }, { query: `tab=${TAB}`, background: true });
    return next;
  }

  function send(message) {
    const ok = world.connection?.send(message) || false;
    if (ok) Missions?.sent(message);
    if (ok && message.t === "say") world.said = (world.said || 0) + 1;
    return ok;
  }

  // Les mots du tchat qui font quelque chose (le message part quand même, tout le monde le lit).
  const LOVE = /^!love\b/i;
  const PRISON = /^!prison\b/i;
  // Au cachot : la carte des Oubliettes lit Maps.jail (la fin de la peine, en secondes sur l'horloge commune) en m'accueillant.
  function toJail() {
    if (!world.me || world.leaving || !Maps.oubliettes) return;
    Maps.jail = clock() + 60;
    if (world.mapId === "oubliettes") return;
    leave({ to: "oubliettes", spawn: Maps.oubliettes.jailSpawn || Maps.oubliettes.spawn }, performance.now());
    Object.assign(world.me.body, { vx: 0, vy: 0 });
  }

  // L'aura de « !love » : un halo rose qui bat comme un cœur, et des cœurs qui montent en tournant autour du perso.
  // Derrière lui (back) puis devant : la moitié des cœurs passe dans son dos.
  function loveAura(ctx, person, x, y, now, back) {
    const love = person.love;
    if (!love) return;
    if (now >= love.until) { person.love = null; return; }
    const age = (now - love.at) / 1000;
    const k = Math.min(1, age / 0.6, (love.until - now) / 1500);
    const top = Art?.topOf?.(person) || 60;
    const beat = 1 + 0.08 * Math.max(0, Math.sin(age * 7.2)) ** 3;
    ctx.save();
    ctx.translate(x, y);
    if (back) {
      const glow = ctx.createRadialGradient(0, -top * 0.5, 4, 0, -top * 0.5, top * 1.05 * beat);
      glow.addColorStop(0, `rgba(255, 110, 170, ${0.5 * k})`);
      glow.addColorStop(0.6, `rgba(255, 90, 160, ${0.2 * k})`);
      glow.addColorStop(1, "rgba(255, 90, 160, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -top * 0.5, top * 1.05 * beat, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 9; i += 1) {
      // Chaque cœur monte en spirale, du sol au-dessus de la tête, puis recommence.
      const u = (age * 0.32 + i / 9) % 1;
      const angle = age * 1.9 + i * 2.4;
      const behind = Math.sin(angle) < 0;
      if (behind !== back) continue;
      const hx = Math.cos(angle) * (24 + 8 * Math.sin(u * Math.PI));
      const hy = -u * (top + 26) + 4;
      const size = (5 + (i % 3) * 1.6) * (behind ? 0.8 : 1) * (0.6 + 0.4 * Math.sin(u * Math.PI));
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(Math.sin(age * 3 + i) * 0.25);
      ctx.globalAlpha = k * Math.min(1, u * 6, (1 - u) * 4) * (behind ? 0.7 : 1);
      ctx.beginPath();
      ctx.moveTo(0, size * 0.9);
      ctx.bezierCurveTo(-size * 1.5, -size * 0.2, -size * 0.7, -size * 1.2, 0, -size * 0.35);
      ctx.bezierCurveTo(size * 0.7, -size * 1.2, size * 1.5, -size * 0.2, 0, size * 0.9);
      ctx.fillStyle = i % 3 ? "#ff4f8f" : "#ff9ac4";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#7a1440";
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, .75)";
      ctx.beginPath();
      ctx.arc(-size * 0.4, -size * 0.35, size * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Les objets d'une carte (le ballon de la plage…) : celui qui en bouge un partage son nouvel état
  // (o : le nom de l'objet, s : son état, keep : à retrouver en revenant). Le lieu le relaie aux
  // autres avec son heure (map.onShare) et le redonne à ceux qui arrivent (map.shared).
  // Le pommier et l'arrosoir (arrosoir.js, serveur tree.js) : un geste (take, fill, water, drop) ; vrai si envoyé.
  Maps.treeAct = (a) => Boolean(world.online && send({ t: "tree", a }));
  Maps.share = (o, s, keep = false) => world.online && send({ t: "prop", o, s, ...(keep && { keep: true }) });
  // Un ailleurs du lieu, sans changer de carte (« 3d » : la 3D d'Armadillo, maps/armagare.js) : ses amis le voient dans
  // leur liste. Redit après une reconnexion ; une autre carte l'efface (le serveur aussi).
  Maps.zone = (zone) => {
    world.zone = zone || "";
    if (world.online) send({ t: "zone", z: world.zone });
  };

  // De quoi manger ou boire trouvé dans un lieu (le banquet du Trône…) : { f: faim, t: soif } en points sur 100.
  Maps.nourish = (gain) => Needs?.give(gain);

  // Une canette gratuite du frigo du studio (color : 0 à 4) : le serveur la met dans ma main, comme un verre du
  // KafBar (tout le lieu la voit, on peut trinquer), et son reçu me suit de lieu en lieu. Rend un message si
  // elle ne part pas, sinon rien.
  Maps.soda = (color) => {
    if (!world.online) return "hors ligne";
    if (holding(world.me)) return "ton verre d'abord";
    return send({ t: "soda", c: color }) ? "" : "hors ligne";
  };

  // La tournée de la maison, à la fête du Kafé (maps/kafe.js) : le serveur me met en main une boisson de la carte du Kafé,
  // une seule par fête, seulement au Kafé et pendant la fête ; pas si je tiens déjà quelque chose.
  Maps.round = (item) => {
    if (!world.online || holding(world.me)) return false;
    return send({ t: "tournee", i: item });
  };

  // Un habit d'hiver gagné sous un sapin (habits.js) : gardé tout de suite sur le compte.
  window.addEventListener("monde:habits", (event) => {
    if (event.detail?.key && window.WorldHabits?.list) send({ t: "habits", own: window.WorldHabits.list() });
  });

  function receive(message) {
    const now = performance.now();
    switch (message.t) {
      case "welcome": {
        const me = world.me;
        Net.joined();
        world.arriving = 0;
        if (titleOwner !== message.me.id) {
          wornTitle = "";
          titleOwner = message.me.id;
          me.status = shownStatus();
        }
        Needs?.start(message.me.id);
        Inventory?.start(message.me.id);
        // Les habits d'hiver gagnés sous les sapins (habits.js), par compte ; ce qu'on porte déjà reste à soi.
        // Gardés aussi sur le compte (le serveur) : ce que ce navigateur a en plus lui est envoyé plus bas.
        window.WorldHabits?.start?.(message.me.id, world.look, message.habits);
        Object.assign(me, { id: message.me.id, name: message.me.name, avatar: message.me.avatar, xp: Math.max(message.me.xp || 0, Hud.state.ready ? Hud.state.xp : 0) });
        world.admin = Boolean(message.admin);
        // L'heure du serveur, reçue avec un petit retard (le trajet) : la mesure la plus haute est la plus juste. On la garde
        // d'un lieu à l'autre (les musiques calées dessus ne sautent pas à chaque arrivée), sauf vrai décalage (l'horloge
        // de l'appareil a changé).
        if (Number.isFinite(message.now)) {
          const offset = message.now - Date.now();
          world.clockOffset = world.clockSet && Math.abs(offset - world.clockOffset) < 1500 ? Math.max(world.clockOffset, offset) : offset;
          world.clockSet = true;
        }
        for (const [id] of world.people) if (id !== me.id) world.people.delete(id);
        world.people.set(me.id, me);
        for (const person of message.people) {
          if (person.id === me.id || !person.s) continue;
          const other = character(person, person.s);
          applyState(other, person.s, false);
          if (!world.muted.has(person.id)) Fete?.wear(other, person.spell, now);
          world.people.set(person.id, other);
        }
        Chat.reset(message.history || [], (id) => colorOf(world.people.get(id)));
        world.map.shared?.(message.props || {}, clock());
        // Les musiques du lieu (disques, fête, carillon) partent maintenant, sur la bonne heure et le bon disque.
        Sound?.placeReady?.();
        Arrosoir?.receive(message.tree, true);
        // Mes amis et mes demandes en attente (le serveur les a lus en m'ouvrant la porte).
        Amis?.welcome(message);
        Fete?.welcome();
        Noel?.welcome();
        // Les défis en cours dans ce lieu (morpion, chifoumi).
        Duels?.welcome(message.duels || []);
        // idle : déjà immobile depuis un moment (reconnexion en plein dodo) ; le lieu le redit à ceux qui arrivent.
        // spell : mon sort en cours, venu avec moi d'un autre lieu.
        const spell = Fete?.carry(me, now);
        me.mob = TOUCH;
        send({ t: "hello", look: world.look, s: stateOf(me.body), idle: Math.round((me.anim.still || 0) * 1000), ...(spell && { spell }), ...(TOUCH && { mobile: true }), ...(shownStatus() && { status: shownStatus() }) });
        // Toujours dans la 3D d'Armadillo après une reconnexion : on le redit (Maps.zone).
        if (world.zone) send({ t: "zone", z: world.zone });
        // Ce que ce navigateur a gagné et que le compte n'a pas encore (après hello : le lieu l'attend).
        if (window.WorldHabits?.list && Array.isArray(message.habits)) {
          const own = window.WorldHabits.list();
          if (own.some((item) => !message.habits.includes(item))) send({ t: "habits", own });
        }
        world.sentMoving = true;
        // Mon verre payé, toujours en cours : il reprend sa place dans ma main ici aussi.
        if (world.receipt?.until > Date.now()) send({ t: "drink", r: world.receipt.r, again: true });
        deliverGifts();
        // Des tranches pas encore confirmées : le lieu d'avant les a envoyées en nous voyant partir,
        // mais sa réponse (XP exacte) ne nous trouve plus. On relit au site.
        if (Hud.state.pending) setTimeout(() => Hud.load(), 4000);
        world.sentKeys = me.body.k;
        world.sentSit = Boolean(me.body.sit);
        world.lastSent = now;
        updateCount();
        break;
      }
      case "join":
      case "back": {
        const person = message.player;
        if (!person?.s || person.id === world.me.id) return;
        const known = world.people.get(person.id);
        // Son sort en cours (tête de citrouille, fantôme…), venu avec lui d'un autre lieu.
        const spell = world.muted.has(person.id) ? null : person.spell;
        if (known) {
          // Revenu juste après être parti (page rechargée) : on annule sa disparition en cours.
          Object.assign(known, { look: person.look, xp: person.xp ?? known.xp, mob: Boolean(person.mob), status: typeof person.status === "string" ? person.status : "", drink: person.drink ? drinkFrom(person.drink) : null, vanish: 0 });
          Fete?.wear(known, spell, now);
          applyState(known, person.s, true);
          return;
        }
        const other = character(person, person.s);
        applyState(other, person.s, false);
        Fete?.wear(other, spell, now);
        if (message.t === "join") {
          other.appear = now;   // plus de « X arrive. » dans le tchat : on le voit apparaître, ça suffit
          setTimeout(() => deliverGifts(person.id), 0);
        }
        world.people.set(person.id, other);
        updateCount();
        break;
      }
      case "leave": {
        const person = world.people.get(message.id);
        if (!person || person.isMe) return;
        person.vanish = now;   // ni de « X s'en va. »
        setTimeout(() => { if (world.people.get(message.id) === person && person.vanish) { world.people.delete(message.id); updateCount(); } }, 380);
        break;
      }
      // Le total du Kafmonde a changé (quelqu'un est arrivé ou parti, n'importe où).
      case "pop":
        world.population = Number.isInteger(message.n) ? message.n : 0;
        if (message.maps && typeof message.maps === "object") world.mapCounts = message.maps;
        if ("live" in message) setLive(message.live);
        // La saison choisie dans le centre de contrôle (Automatique, Normal, Halloween, Noël).
        if (message.season) Fete?.choose(message.season);
        updateCount();
        break;
      // Des tranches de 30 s éveillées viennent d'être comptées.
      case "act":
        Hud.unit(Number.isInteger(message.n) && message.n > 0 ? message.n : 1);
        break;
      // Le compte exact d'XP, après un envoi au site.
      case "xp":
        Hud.confirm(message);
        break;
      // L'XP de quelqu'un d'ici vient d'être comptée (pour sa fiche).
      case "pxp": {
        const person = world.people.get(message.id);
        if (person && !person.isMe && Number.isFinite(message.xp)) person.xp = message.xp;
        break;
      }
      case "drink": {
        const person = world.people.get(message.id);
        if (!person) return;
        const bar = world.map.bar;
        // Tout juste commandé au comptoir d'ici : le barman le sert. Sinon, il arrive dans la main.
        const served = message.fresh && bar && person.body.x >= bar.x1 - 40;
        person.drink = drinkFrom(message, served ? now : 0);
        // Mon verre ou mon plat, tout juste servi : ça remplit la soif ou la faim (une seule fois par verre).
        if (person.isMe && message.age < 20_000) Needs?.consume(message.i, Math.round((Date.now() - message.age) / 1000));
        // Un verre offert : celui qui l'a payé n'a plus à le garder, et tout le lieu le voit (pas le
        // tchat : les verres et les effets du bar n'y sont plus écrits, c'était envahissant).
        const giver = message.from ? world.people.get(message.from) : null;
        if (message.from === world.me.id) world.gifts.delete(person.id);
        if (giver) {
          world.clinks.push({ x: person.body.x, y: person.body.y - 70, at: now + (served ? SERVE_MS : 0), text: "Cadeau !" });
          if (!served) Sound?.play("clink", { x: person.body.x, vol: person.isMe || giver.isMe ? 1 : hearing(person) });
        }
        if (served) Sound?.play(bar.pour || "pour", { x: bar.tap, vol: person.isMe || giver?.isMe ? 1 : hearing(person) });
        break;
      }
      // On m'a offert un verre : son reçu me suit, il reste dans ma main d'un lieu à l'autre.
      case "gifted": {
        const until = typeof message.r === "string" ? receiptUntil(message.r) : 0;
        if (until > Date.now()) keepReceipt({ r: message.r, until });
        break;
      }
      // Un effet de la cabine du DJ, pour toute la salle.
      case "fx": {
        const seconds = FX_SECONDS[message.fx];
        if (!seconds) return;
        world.fx.push({ fx: message.fx, at: now, until: now + (seconds + 2) * 1000, seconds, seed: message.seed | 0 });
        Sound?.play("jackpot");
        break;
      }
      // Le verre offert n'a trouvé personne : l'autre est parti entre-temps.
      case "gift-miss": {
        const gift = world.gifts.get(message.to);
        if (gift) flash(`${gift.name} n'est plus là. Son verre l'attend s'il revient dans les ${Math.max(1, Math.round((gift.until - Date.now()) / 60000))} min.`);
        break;
      }
      // Tournée générale : une pression pour chaque personne du lieu.
      case "round": {
        for (const id of message.ids || []) {
          const person = world.people.get(id);
          if (person) person.drink = drinkFrom(message);
        }
        const host = world.people.get(message.id);
        Sound?.play("jackpot", { x: host?.body.x, vol: host ? Math.max(0.4, hearing(host)) : 0.6 });
        if (host) world.clinks.push({ x: host.body.x, y: host.body.y - 70, at: now, text: "Tournée !" });
        break;
      }
      case "tchin": {
        const a = world.people.get(message.a);
        if (!a) return;
        const b = message.b ? world.people.get(message.b) : null;
        a.tchin = now;
        if (b) b.tchin = now;
        const x = b ? (a.body.x + b.body.x) / 2 : a.body.x + (a.anim.turn >= 0 ? 24 : -24);
        const y = Math.min(a.body.y, b ? b.body.y : a.body.y) - 46;
        // En chaîne : tous ceux qui ont un verre en main tout près (même étage) lèvent le leur, un peu après, de proche
        // en proche. Rien d'envoyé : chacun le voit chez soi avec les mêmes places.
        let crowd = 0;
        for (const other of world.people.values()) {
          if (other === a || other === b || other.vanish || !holding(other, now) || world.muted.has(other.id)) continue;
          const dx = Math.abs(other.body.x - x);
          if (dx > TCHIN_REACH * 1.4 || Math.abs(other.body.y - a.body.y) > 80) continue;
          other.tchin = now + 120 + dx * 1.6;
          crowd += 1;
          // Son verre qui touche les autres : un petit éclat sans texte, et un « tink » plus doux, l'un après l'autre.
          const gx = other.body.x + (other.anim.turn >= 0 ? 14 : -14);
          world.clinks.push({ x: gx, y: other.body.y - 46, at: other.tchin + 260, text: "" });
          setTimeout(() => Sound?.play("clink", { x: gx, vol: (other.isMe ? 1 : hearing(other)) * 0.55 }), other.tchin + 260 - now);
        }
        const many = crowd + (b ? 2 : 1);
        world.clinks.push({ x, y, at: now + 180, text: many > 2 ? `Santé ! ×${many}` : b ? "Tchin !" : "Santé !" });
        setTimeout(() => Sound?.play("clink", { x, vol: a.isMe || b?.isMe ? 1 : hearing(a) }), 180);
        break;
      }
      case "m": {
        const person = world.people.get(message.id);
        // Son trajet jusqu'au serveur (l, qu'il mesure lui-même) plus le mien depuis le serveur : la moitié de mon ping.
        // sv : l'heure d'envoi du serveur. Comme lui à l'aller, on garde le plus court trajet vu (base) et ce qui dépasse
        // est le retard en plus de ce message-là au retour (mon wifi qui somnolait).
        let back = 0;
        const sv = Number(message.sv);
        if (Number.isFinite(sv)) {
          const seen = Date.now() - sv;
          const at = performance.now();
          world.backBase = Number.isFinite(world.backBase) ? Math.min(world.backBase + (at - world.backBaseAt) * 0.002, seen) : seen;
          world.backBaseAt = at;
          back = Math.max(0, Math.min(400, seen - world.backBase));
        }
        if (person && !person.isMe) applyState(person, message, true, ((Number(message.l) || 0) + (world.rtt || 0) / 2 + back) / 1000);
        break;
      }
      case "look": {
        const person = world.people.get(message.id);
        if (person) person.look = message.look;
        break;
      }
      case "status": {
        const person = world.people.get(message.id);
        if (person) person.status = typeof message.text === "string" ? message.text.slice(0, 32) : "";
        break;
      }
      case "emo": {
        const person = world.people.get(message.id);
        if (person && !world.muted.has(person.id)) {
          person.emote = held(person, message.e, now);
          Sound?.play("pop", { x: person.body.x, vol: hearing(person) });
        }
        break;
      }
      case "ges": {
        const person = world.people.get(message.id);
        if (!person || world.muted.has(person.id) || !Gestes?.LIST[message.g]) break;
        startGesture(person, message.g, message.to, now);
        const target = message.to ? world.people.get(message.to) : null;
        if (target) Chat.system([who(person), ` ${Gestes.LIST[message.g].to} `, who(target), "."], { icon: Gestes.LIST[message.g].short });
        break;
      }
      case "duo": case "duo-ready": receiveDuo(message); break;
      case "typing": {
        const writer = world.people.get(message.id);
        if (desktop && writer && !writer.isMe && !world.muted.has(message.id))
          writer.typingUntil = performance.now() + 4800;
        break;
      }
      case "say": {
        const person = world.people.get(message.id);
        if (person) person.typingUntil = 0;
        Chat.say(message, { color: colorOf(person), mine: message.id === world.me?.id });
        if (person && !world.muted.has(message.id)) addBubble(person, message.text);
        // « !love » : une aura d'amour autour de lui pendant une minute (loveAura), vue de tout le lieu.
        if (person && LOVE.test(message.text)) person.love = { at: performance.now(), until: performance.now() + 60_000 };
        // « !prison » : je file au cachot des Oubliettes, enfermé une minute avec le prisonnier (maps/oubliettes.js).
        if (person === world.me && PRISON.test(message.text)) toJail();
        break;
      }
      case "snd": {
        const person = world.people.get(message.id);
        if (person && !world.muted.has(person.id) && Board?.SOUNDS[message.s]) soundFx(person, message.s);
        break;
      }
      // Halloween : bonbon ou sort tiré par quelqu'un devant une citrouille (ou, à Noël, le paquet ouvert
      // devant un sapin : fete.js le passe à noel.js).
      case "sort": {
        const person = world.people.get(message.id);
        if (person && !world.muted.has(person.id)) Fete?.cast(person, message.k, now);
        break;
      }
      // Mon paquet du sapin : accepté ou refusé par le lieu (un par jour et par compte, noel.js).
      case "cadeau": {
        Noel?.answer(message);
        break;
      }
      // Mes habits d'hiver gagnés, tels que mon compte les garde.
      case "habits":
        window.WorldHabits?.merge?.(message.habits);
        break;
      // Le pommier ou l'arrosoir a changé (pour tout le monde), ou mon geste est accepté / refusé.
      case "tree":
        Arrosoir?.receive(message.s);
        break;
      case "tree-ok":
        Arrosoir?.done(message.a, message.s);
        break;
      case "tree-no":
        Arrosoir?.refused(message.why);
        break;
      // Un objet de la carte bougé (par un autre, ou mon propre coup que le lieu me renvoie).
      case "prop": {
        if (message.o === "groupe") { group?.receive(message); break; }
        if (typeof message.o === "string" && message.s && typeof message.s === "object" && Number.isFinite(message.at)) world.map.onShare?.(message.o, message.s, message.at / 1000, world.people.get(message.id) || null, clock());
        break;
      }
      // Un défi lancé, accepté, joué ou fini (duels.js).
      case "duel":
      case "duel-no":
        Duels?.receive(message);
        break;
      case "slow":
        flash(message.what === "snd" ? "Doucement avec la soundboard." : message.what === "social" ? "Doucement, une chose à la fois." : "Doucement, une bulle à la fois.");
        break;
      // Amis, chuchotements (amis.js).
      default:
        Amis?.receive(message);
    }
  }

  function addBubble(person, text) {
    const now = performance.now();
    person.bubbles = [...person.bubbles.filter((bubble) => bubble.until > now), { text, at: now, until: now + BUBBLE_MS + Math.min(4000, text.length * 40) }].slice(-3);
    if (person.isMe) Sound?.play("send", { x: person.body.x });
    // Quelqu'un d'autre parle : la clochette, toujours bien audible (même de loin) ; onglet caché : à fond.
    else Sound?.play("chime", { x: person.body.x, vol: document.hidden ? 1 : Math.max(0.65, hearing(person)) });
  }

  // Envoie mon état à chaque geste (et un rappel de temps en temps quand je bouge).
  function syncMe(now) {
    const body = world.me.body;
    const moving = Math.abs(body.vx) > 1 || !body.ground || body.ground.move;
    // Assis ou relevé par la carte sans toucher (arriver en train, en descendre) : les autres le voient aussi.
    // Sur une carte immobile (le Télésiège), c'est la carte qui me place (mon siège) : chaque nouvelle place part aussitôt.
    const placed = Boolean(world.map?.still) && (body.x !== world.sentX || body.y !== world.sentY);
    const changed = placed || body.k !== world.sentKeys || (body.tier || 0) !== world.sentTier || (body.gear || null) !== world.sentGear || Boolean(body.sit) !== world.sentSit || Boolean(body.carry) !== world.sentCarry;
    // Arrêté (glissade finie, retombé) : un dernier envoi, pour que ceux qui arrivent me voient au
    // repos. Sinon ils rejouent ma glissade, et je ne dors plus pour eux même si je dors depuis longtemps.
    const settled = !moving && world.sentMoving;
    const every = TOUCH ? RESYNC_TOUCH_MS : !body.ground || body.ground.move ? RESYNC_AIR_MS : RESYNC_MS;
    if (!changed && !settled && !(moving && now - world.lastSent > every)) return;
    if (!world.online) return;
    // l : mon trajet jusqu'au serveur (la moitié de mon ping), pour que les autres le rattrapent.
    // ts : mon heure d'envoi ; le serveur en tire le retard de ce message-là (bot/online/src/world.js).
    if (send({ t: "m", ...stateOf(body), l: Math.round((world.rtt || 0) / 2), ts: Date.now() })) {
      world.sentKeys = body.k;
      world.sentTier = body.tier || 0;
      world.sentGear = body.gear || null;
      world.sentCarry = Boolean(body.carry);
      world.sentSit = Boolean(body.sit);
      world.sentX = body.x;
      world.sentY = body.y;
      world.lastSent = now;
      world.sentMoving = moving;
    }
  }

  // ---------- Clavier ----------

  const BINDINGS = {
    ArrowLeft: KEY.left, KeyA: KEY.left, KeyQ: KEY.left,
    ArrowRight: KEY.right, KeyD: KEY.right,
    ArrowDown: KEY.down, KeyS: KEY.down,
    ArrowUp: KEY.up, KeyW: KEY.up, KeyZ: KEY.up, Space: KEY.jump,
    ShiftLeft: KEY.run, ShiftRight: KEY.run,
  };
  const typing = () => document.activeElement === $("#mondeInput");

  document.addEventListener("keydown", (event) => {
    if (desktop && event.target.closest?.("select,textarea,input:not(#mondeInput),[contenteditable=true]")) return;
    if (event.key === "Enter" && !typing() && !event.repeat) {
      event.preventDefault();
      $("#mondeInput").focus();
      return;
    }
    if (typing()) {
      if (event.key === "Escape") $("#mondeInput").blur();
      return;
    }
    const bit = BINDINGS[event.code];
    if (!bit) return;
    event.preventDefault();
    world.keys |= bit;
  });
  document.addEventListener("keyup", (event) => {
    const bit = BINDINGS[event.code];
    if (bit) world.keys &= ~bit;
  });
  // Fenêtre quittée : on lâche tout, sinon le personnage file tout seul.
  window.addEventListener("blur", () => { world.keys = 0; });

  // Manette tactile : chaque bouton tient sa touche tant qu'un doigt reste dessus (plusieurs doigts
  // à la fois : marcher et sauter). Un appui long n'ouvre ni menu ni loupe.
  for (const button of document.querySelectorAll("#mondeMove [data-key]")) {
    const bit = KEY[button.dataset.key];
    const fingers = new Set();
    // ← / → : deux appuis rapprochés (le second tenu) font courir, comme Maj au clavier.
    const sideways = bit === KEY.left || bit === KEY.right;
    let liftedAt = 0;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      fingers.add(event.pointerId);
      world.keys |= bit;
      if (sideways && performance.now() - liftedAt < 320) world.keys |= KEY.run;
      button.classList.add("is-held");
    });
    const lift = (event) => {
      fingers.delete(event.pointerId);
      if (fingers.size) return;
      world.keys &= ~bit;
      if (sideways) {
        liftedAt = performance.now();
        if (!(world.keys & (KEY.left | KEY.right))) world.keys &= ~KEY.run;
      }
      button.classList.remove("is-held");
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, lift);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }
  $("#mondeInput").addEventListener("focus", () => { world.keys = 0; });
  if (desktop) {
    let nextTyping = 0;
    $("#mondeInput").addEventListener("input", event => {
      const now = performance.now();
      if (!world.online || world.leaving || document.hidden || now < nextTyping ||
          event.isComposing || !$("#mondeWhisper").hidden || world.people.size < 2) return;
      const text = event.target.value.trimStart();
      if (!text || /^[\/!]/.test(text)) return;
      if (send({t:"typing"})) nextTyping = now + 5500;
    });
  }

  $("#mondeChat").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#mondeInput");
    const text = input.value.replace(/\s+/g, " ").trim();
    if (!text) { input.blur(); return; }
    // « /nouveau » : revivre l'arrivée d'un nouveau joueur (le tuto, puis la carte de saison), comme ?nouveau dans
    // l'adresse (tour.js) ; marche aussi dans l'appli, sans barre d'adresse. Le perso et le sac restent.
    if (/^\/nouveau$/i.test(text)) {
      try { ["monde-tuto-v1", "monde-help-seen", "kafmonde-noel-bienvenue"].forEach((key) => localStorage.removeItem(key)); } catch {}
      input.value = "";
      reloadGame();
      return;
    }
    if (!world.online) return flash("Pas de connexion pour l'instant.");
    // Chuchoté (étiquette « À … » devant le champ, ou « /r ») : seul l'autre le voit.
    // Envoyé : on quitte le champ (le tchat se replie), les flèches refont marcher sans repasser par Entrée.
    // « /statut fait la cuisine » : le statut sous son pseudo (« /statut » tout seul l'enlève).
    const command = text.match(/^\/(?:statut|status)(?:\s+(.*))?$/i);
    if (command) { if (setMyStatus(command[1] || "")) { input.value = ""; input.blur(); } return; }
    if (Amis?.submit(text)) { input.value = ""; input.blur(); return; }
    if (!send({ t: "say", text })) return;
    input.value = "";
    input.blur();
    // Un smiley tapé : le visage suit, comme avec le bouton.
    const typed = TYPED_EMOTES.find(([pattern]) => pattern.test(text));
    if (typed) emote(typed[1]);
  });

  // ---------- KafBar et verres ----------

  // Devant le comptoir (au sol ou sur un tabouret), pas dessus. Une carte peut dire elle-même d'où l'on y
  // arrive (bar.reach) : contre le comptoir au fond d'un sol en profondeur, par exemple.
  function atBar(person) {
    const bar = world.map?.bar;
    const body = person?.body;
    return Boolean(bar && body && body.x >= bar.x1 && body.x <= bar.x2 && body.y > bar.top + 8 && !body.swim && (bar.reach ? bar.reach(body) : !body.climb));
  }

  // Quelqu'un tout près avec un verre, pour trinquer.
  function drinkingPartner(now) {
    const me = world.me;
    if (!holding(me, now)) return null;
    let best = null;
    for (const person of world.people.values()) {
      if (person === me || person.vanish || !holding(person, now) || world.muted.has(person.id)) continue;
      const dx = Math.abs(person.body.x - me.body.x);
      if (dx <= TCHIN_REACH && Math.abs(person.body.y - me.body.y) < 80 && (!best || dx < Math.abs(best.body.x - me.body.x))) best = person;
    }
    return best;
  }

  function atDj(person) {
    const dj = world.map?.dj;
    const body = person?.body;
    return Boolean(dj && body && body.x >= dj.x1 && body.x <= dj.x2 && Math.abs(body.y - dj.floor) < 30 && !body.climb && !body.swim);
  }

  function openBar() {
    if (atDj(world.me) && !atBar(world.me)) return Bar.toggle({ counter: "dj" });
    if (!atBar(world.me)) return flash(world.map?.bar ? `Approche-toi du comptoir du ${Bar.counter(world.map.bar.menu).title}.` : "Il n'y a pas de comptoir ici.");
    Bar.toggle({ menu: world.map.bar.menu });
  }

  function tchin(partner = world.partner) {
    if (!holding(world.me)) return flash("Il te faut un verre pour trinquer.");
    if (!world.online) return;
    send({ t: "tchin", to: partner?.id || "" });
  }

  // Le bouton du moment, en bas à droite de la scène : trinquer avec quelqu'un, sinon commander.
  function updateAction(now) {
    const partner = drinkingPartner(now);
    const action = partner ? "tchin" : world.leaving ? "" : atBar(world.me) ? "bar" : atDj(world.me) ? "dj" : "";
    world.partner = partner;
    const open = Bar.mode();
    if ((open === "bar" && !atBar(world.me)) || (open === "dj" && !atDj(world.me))) Bar.close();
    // Un même comptoir peut changer de carte selon l'endroit (la vitrine puis la machine du Kafé) : on ferme et on renomme.
    const key = `${action}:${partner?.id || ""}:${action === "bar" ? world.map.bar?.menu || "" : ""}`;
    if (key === world.action) return;
    if (open === "bar" && action === "bar") Bar.close();
    world.action = key;
    world.actionAt = now;
    const button = $("#mondeAction");
    button.hidden = !action;
    if (!action) return;
    button.dataset.action = action;
    const place = Bar.counter(world.map.bar?.menu);
    $("#mondeActionLabel").textContent = action === "bar" ? place.title : action === "dj" ? "Cabine du DJ" : `Trinquer avec ${partner.name}`;
    // Un comptoir où l'on commande avec ↑ (bar.up : le saloon, le chalet) l'annonce avec la bonne touche.
    $("#mondeActionKey").textContent = action === "tchin" ? "T" : action === "bar" && world.map.bar?.up ? "↑" : "↓";
    const icon = $("#mondeActionIcon").getContext("2d");
    icon.setTransform(1, 0, 0, 1, 0, 0);
    icon.clearRect(0, 0, 48, 48);
    icon.setTransform(1.9, 0, 0, 1.9, 0, 0);
    if (action === "bar") Art.drawDrink(icon, place.icon, 12.6, 21.5, 1, 0, 1);
    else if (action === "dj") drawVinyl(icon);
    else {
      Art.drawDrink(icon, world.me.drink.i, 8, 21.5, 0.8, 0.25, -1);
      Art.drawDrink(icon, partner.drink.i, 17.5, 21.5, 0.8, -0.25, 1);
    }
  }

  // Le verre commandé : il se remplit sous la tireuse, glisse sur le comptoir jusqu'au client, puis
  // saute dans sa main (il n'y apparaît qu'à la fin, voir drink.ready).
  function drawServes(now) {
    const bar = world.map.bar;
    if (!bar) return;
    for (const person of people()) {
      const drink = person.drink;
      if (!drink?.serve) continue;
      const k = (now - drink.serve) / SERVE_MS;
      if (k < 0 || k >= 1) continue;
      // Un comptoir qui sert à sa façon (le distributeur de la gare : la canette tombe dans le bac).
      if (bar.serve) { bar.serve(ctx, person, drink, k); continue; }
      const stop = clamp(person.body.x, bar.slide[0], bar.slide[1]);
      let x = bar.tap;
      let y = bar.top;
      let level = 1;
      let alpha = 1;
      if (k < 0.3) {
        level = k / 0.3;
        alpha = Math.min(1, k / 0.06);
        // Le filet de la tireuse.
        if (bar.nozzle) {
          ctx.fillStyle = "rgba(255, 190, 60, .85)";
          ctx.fillRect(bar.tap - 0.9, bar.nozzle, 1.8, Math.max(0, bar.top - bar.nozzle - 14 * level));
        }
      } else if (k < 0.75) {
        const s = (k - 0.3) / 0.45;
        x = bar.tap + (stop - bar.tap) * s * s * (3 - 2 * s);
      } else {
        // Attrapé : petit saut jusqu'à la main.
        const s = (k - 0.75) / 0.25;
        x = stop + (person.body.x + (person.anim.turn >= 0 ? 16 : -16) - stop) * s;
        y = bar.top + (person.body.y - 14 - bar.top) * s - Math.sin(Math.PI * s) * 24;
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      Art.drawDrink(ctx, drink.i, x, y, level);
      ctx.restore();
    }
  }

  document.addEventListener("keydown", (event) => {
    if (typing() || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !world.me) return;
    if (event.code === "KeyT" && holding(world.me)) { event.preventDefault(); tchin(); }
    if (event.key === "m" || event.key === "M") { event.preventDefault(); Plan?.toggle(); }
    if (event.key === "h" || event.key === "H") { event.preventDefault(); toggleHelp(); }
  });

  // Les effets de la cabine du DJ, par-dessus la salle et les fêtards.
  function drawEffects(now) {
    if (!world.fx.length) return;
    world.fx = world.fx.filter((effect) => now < effect.until);
    const floor = world.map.dj?.floor ?? H - 80;
    for (const effect of world.fx) Art.drawEffect(ctx, effect.fx, (now - effect.at) / 1000, effect.seconds, effect.seed, floor, W);
  }

  // L'icône du bouton de la cabine : un vinyle.
  function drawVinyl(icon) {
    icon.fillStyle = "#121018";
    icon.beginPath();
    icon.arc(12.6, 12.6, 9.5, 0, Math.PI * 2);
    icon.fill();
    icon.strokeStyle = "rgba(255, 255, 255, .18)";
    icon.lineWidth = 0.6;
    for (const r of [4.5, 6.5, 8.2]) { icon.beginPath(); icon.arc(12.6, 12.6, r, 0, Math.PI * 2); icon.stroke(); }
    icon.fillStyle = "#ff5fb4";
    icon.beginPath();
    icon.arc(12.6, 12.6, 3.2, 0, Math.PI * 2);
    icon.fill();
  }

  // ---------- Les effets de chaque danse ----------
  // Chaque chorégraphie a son petit effet (art.js, CHOREO, fx), calculé d'après l'heure (rien à garder) : tout le monde
  // voit le même. sparkle : des étincelles qui tournent ; glide : des étoiles sous les pieds qui glissent ; bolt : des
  // éclairs sur les coups de tête ; heart : des cœurs qui montent ; hop : un petit nuage à chaque atterrissage ;
  // ripple : des ronds sous les pieds ; confetti : des confettis sur le saut ; sweat : des gouttes de sueur.
  function star4(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fill();
  }
  function drawDanceFx(ctx, crowd, now) {
    ctx.save();
    for (const person of crowd) {
      const dn = person.look?.dn | 0;
      if (dn < 4 || !person.body.dance || !person.body.ground || person.vanish) continue;
      const pose = Art.dancePose?.(dn, now);
      if (!pose) continue;
      const size = person.depthScale || 1;
      const d = person.body.d || 1;
      const x = person.body.x + (person.offsetX || 0) + pose.dx * d * size;
      const feet = person.body.y + (person.offsetY || 0);
      const tall = (Art.topOf?.(person) || 60) * size;
      const c = pose.count;
      const t = now / 1000;
      switch (pose.fx) {
        case "sparkle":
          for (let i = 0; i < 5; i += 1) {
            const k = (t * 0.45 + i / 5) % 1;
            const a = k * Math.PI * 4 + i;
            ctx.globalAlpha = Math.sin(Math.PI * k) * 0.95;
            ctx.fillStyle = i % 2 ? "#fff3b0" : "#ffffff";
            star4(ctx, x + Math.cos(a) * 24 * size, feet - tall * (0.1 + 0.9 * k), (2.5 + 2 * Math.sin(t * 9 + i)) * size);
          }
          break;
        case "glide":
          if (c < 4) for (let i = 0; i < 3; i += 1) {
            const k = (t * 1.6 + i / 3) % 1;
            ctx.globalAlpha = (1 - k) * 0.9;
            ctx.fillStyle = "#e9f3ff";
            star4(ctx, x + d * (8 + k * 26) * size, feet - 2 - k * 4, (3 - k * 2) * size);
          }
          break;
        case "bolt": {
          const hit = pose.hit || 0;
          if (hit < 0.4) break;
          ctx.globalAlpha = hit;
          ctx.fillStyle = "#ffe14a";
          ctx.strokeStyle = "#3a2410";
          ctx.lineWidth = 1.2;
          for (const side of [-1, 1]) {
            const bx = x + side * 18 * size, by = feet - tall * 0.95;
            ctx.beginPath();
            ctx.moveTo(bx, by - 8 * size);
            ctx.lineTo(bx + side * 5 * size, by - 1 * size);
            ctx.lineTo(bx + side * 1 * size, by - 1 * size);
            ctx.lineTo(bx + side * 6 * size, by + 7 * size);
            ctx.lineTo(bx - side * 2 * size, by + 0.5 * size);
            ctx.lineTo(bx + side * 1.5 * size, by + 0.5 * size);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          break;
        }
        case "heart":
          for (let i = 0; i < 3; i += 1) {
            const k = (t * 0.35 + i / 3) % 1;
            ctx.globalAlpha = Math.sin(Math.PI * k) * 0.9;
            ctx.fillStyle = i % 2 ? "#ff5f9e" : "#ff8fc0";
            Art.heart(ctx, x + Math.sin(k * 6 + i * 2) * 14 * size + (i - 1) * 8 * size, feet - tall * (0.6 + k * 0.8), (6 + i) * size);
            ctx.fill();
          }
          break;
        case "hop": {
          // Juste à l'atterrissage : deux petits nuages qui s'écartent.
          const since = (c % 1) * 500 / ((pose.tempo || 1));
          const k = Math.min(1, since / 260);
          if (k >= 1) break;
          ctx.globalAlpha = (1 - k) * 0.8;
          ctx.fillStyle = "#f3ece2";
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(x + side * (8 + k * 14) * size, feet - 3 - k * 3, (4 + k * 3) * size, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case "ripple":
          ctx.strokeStyle = "#8fe3ff";
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 2; i += 1) {
            const k = (t * 0.7 + i / 2) % 1;
            ctx.globalAlpha = (1 - k) * 0.8;
            ctx.beginPath();
            ctx.ellipse(x, feet, (8 + k * 30) * size, (2 + k * 6) * size, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        case "confetti":
          if (c > 7 && c < 7.95) {
            const k = (c - 7) / 0.95;
            for (let i = 0; i < 12; i += 1) {
              const a = (i / 12) * Math.PI * 2 + i;
              ctx.globalAlpha = 1 - k;
              ctx.fillStyle = ["#ff5f9e", "#ffe14a", "#5fd3ff", "#8dff7a"][i % 4];
              const px = x + Math.cos(a) * 30 * k * size;
              const py = feet - tall * 1.05 + (Math.sin(a) * 18 * k + 40 * k * k) * size;
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(k * 8 + i);
              ctx.fillRect(-2 * size, -1 * size, 4 * size, 2 * size);
              ctx.restore();
            }
          }
          break;
        case "sweat":
          for (let i = 0; i < 2; i += 1) {
            const k = (t * 1.1 + i / 2) % 1;
            const side = i ? 1 : -1;
            ctx.globalAlpha = (1 - k) * 0.9;
            ctx.fillStyle = "#9fdcff";
            ctx.beginPath();
            ctx.ellipse(x + side * (10 + k * 18) * size, feet - tall * 0.95 + (-10 * k + 30 * k * k) * size, 1.8 * size, 2.6 * size, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
      }
    }
    ctx.restore();
  }

  function drawClinks(now) {
    world.clinks = world.clinks.filter((clink) => now - clink.at < CLINK_MS);
    for (const clink of world.clinks) if (now >= clink.at) Art.drawClink(ctx, clink.x, clink.y, (now - clink.at) / CLINK_MS, clink.text);
  }

  // Reçu du site : le serveur online met le verre en main (et le montre à tout le lieu).
  // to : { id, name } quand le verre est offert.
  function drinkPaid(receipt, drink, to = null) {
    Sound?.play("coin");
    const until = receiptUntil(receipt);
    // Offert : gardé ici jusqu'à ce qu'il soit dans sa main (s'il part, il l'aura en revenant).
    if (to) world.gifts.set(to.id, { r: receipt, until, name: to.name });
    else if (!drink.round) keepReceipt(until ? { r: receipt, until } : null);
    if (!world.online || !send({ t: "drink", r: receipt })) flash(to ? "Le verre partira dès que la connexion revient." : "Ton verre t'attend : il arrive dès que la connexion revient.");
  }

  // Le reçu du verre en cours est aussi gardé pour l'onglet : recharger la page ne le vide pas.
  function keepReceipt(receipt) {
    world.receipt = receipt;
    try {
      if (receipt) sessionStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
      else sessionStorage.removeItem(RECEIPT_KEY);
    } catch {}
  }

  // Fin d'un verre d'après son reçu (l'heure de la commande est dedans).
  function receiptUntil(receipt) {
    try {
      const paid = JSON.parse(atob(receipt.split(".")[0].replace(/-/g, "+").replace(/_/g, "/")));
      // Un produit du sac (« sac-… ») ne reste que 10 à 30 secondes en main, selon sa taille.
      return paid.iat * 1000 + (String(paid.item).startsWith("sac-") ? bagSeconds(String(paid.item).slice(4)) : Hud.state.rules.drinkSeconds) * 1000;
    } catch {
      return 0;
    }
  }

  // Un produit du sac, mangé ou bu : le serveur online le met 10, 20 ou 30 secondes dans la main (selon sa taille, inventaire.js), vu de tout le lieu (son reçu
  // revient par « gifted » et le suit d'un lieu à l'autre). Hors ligne, il reste dans ma main ici seulement.
  // Ce que le décor donne (pas dans les rayons) : sa durée en main, la même que BAG côté serveur online.
  const FREE_SECONDS = { poulet: 40 };
  const bagSeconds = (id) => FREE_SECONDS[id] || Inventory?.seconds(id) || 30;
  function holdFromBag(id) {
    // Tout de suite dans ma main (pas de double clic qui mangerait deux produits) ; le serveur le redit à tout le lieu.
    const now = performance.now();
    world.me.drink = { i: `sac-${id}`, at: now, until: now + bagSeconds(id) * 1000, serve: 0, ready: 0 };
    if (world.online) send({ t: "sac", i: id });
  }

  // Ce que le décor donne à manger ou à boire (la cuisse du banquet du trône, la pomme du pommier, le chocolat du
  // perchman) : en main comme un produit du sac, vu de tout le lieu, et il suit d'un lieu à l'autre. false : on tient
  // déjà quelque chose.
  Maps.hold = (id) => {
    if (holding(world.me)) return false;
    holdFromBag(id);
    return true;
  };

  // Un effet payé à la cabine du DJ : le serveur online le lance pour toute la salle.
  function effectPaid(receipt) {
    Sound?.play("coin");
    if (!world.online || !send({ t: "fx", r: receipt })) flash("Pas de connexion : l'effet n'a pas pu partir.");
  }

  // Les verres offerts pas encore remis repartent quand la personne est là (id : seulement elle).
  function deliverGifts(id = "") {
    const now = Date.now();
    for (const [to, gift] of world.gifts) {
      if (gift.until <= now) world.gifts.delete(to);
      else if ((!id || id === to) && world.people.has(to)) send({ t: "drink", r: gift.r });
    }
  }

  // ---------- Boucle ----------

  let last = performance.now();
  let accumulator = 0;

  // Onglet en arrière-plan (ou fenêtre réduite) : le navigateur ne donne plus d'images et tout le jeu s'arrête. Un trajet
  // (le Télésiège, et les sièges du Pied des pistes et de la Station) doit pourtant finir à l'heure : ce minuteur
  // (ralenti à une fois par seconde par le navigateur) demande à la carte où en est le trajet (map.away) et prend la
  // sortie, sans attendre le fondu.
  let framedAt = 0;
  // Mesurer le coût du dessin et non l'intervalle de l'écran (30/60/144 Hz).
  let drawCost=0,pressure=0,adaptive=false;
  function measureDraw(ms){
    drawCost+=.08*(Math.min(80,ms)-drawCost);
    if(world.quality!=="balanced"||document.hidden)return;
    pressure=Math.max(-260,Math.min(65,pressure+(drawCost>14?1:drawCost<9?-1:0)));
    if(!adaptive&&pressure>=65){adaptive=true;pressure=0}
    else if(adaptive&&pressure<=-260){adaptive=false;pressure=0}
  }
  setInterval(() => {
    if (!world.map?.away || !world.me || performance.now() - framedAt < 700) return;
    const now = performance.now();
    if (!world.leaving) {
      world.map.away(clock(), people());
      checkExits(now);
    }
    if (world.leaving) {
      world.fade = 0;
      checkExits(now);
    }
  }, 500);

  function frame(now) {
    framedAt = performance.now();
    // Une image qui traîne (téléphone qui rame un instant) : on rattrape jusqu'à un quart de seconde, sinon mon perso
    // avançait moins vite que le temps chez moi que chez les autres, et ils le voyaient sauter à chaque rappel.
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (world.map && world.me) {
      accumulator += dt;
      group?.step();
      enterDoor(now);
      enterCounter();
      // Une carte immobile (le Télésiège) : on y est assis, ni touches ni physique ; la carte place les persos.
      const still = Boolean(world.map.still);
      // maskUp : une porte prise en poussant ↑ ; à l'arrivée, ↑ encore tenu ne compte pas tant qu'il n'est pas relâché (sinon on repasserait aussitôt la porte d'en face).
      if (!(world.keys & KEY.up)) world.upMask = false;
      world.me.body.k = world.leaving || still ? 0 : world.upMask ? world.keys & ~KEY.up : world.keys;
      // keys : une carte peut marcher à la place du joueur (l'escalier du saloon) ; ces touches partent en ligne comme les vraies.
      if (world.map.keys && !world.leaving) world.me.body.k = world.map.keys(world.me.body, world.me.body.k);
      let t = clock() - accumulator;
      while (accumulator >= STEP) {
        t += STEP;
        world.map.t = t;
        if (scheduledDuo) playDuo(t);
        if (still) { accumulator -= STEP; continue; }
        for (const person of world.people.values()) {
          person.body.prevX = person.body.x;
          person.body.prevY = person.body.y;
          step(person.body, world.map);
          // Il danse chez lui et ne bouge pas : il danse ici aussi, même si la physique l'a arrêté le temps de
          // retrouver le sol (sinon ceux qui arrivent ne le voyaient pas danser tant qu'il ne renvoyait rien).
          const body = person.body;
          if (!person.isMe && person.netDance && !body.dance && body.ground && !body.sit && !body.swim && !(body.k & DANCE_STOP)) body.dance = true;
        }
        // En partant, on reste figé pendant le fondu.
        if (!world.people.has(world.me.id) && !world.leaving) {
          world.me.body.prevX = world.me.body.x;
          world.me.body.prevY = world.me.body.y;
          step(world.me.body, world.map);
        }
        accumulator -= STEP;
      }
      world.map.t = clock();
      // Tombé sous la carte (vieille position gardée d'un décor qui a changé) : retour au point d'arrivée.
      if (world.me.body.y > H + 80) {
        const { x, y, d = 1 } = world.map.spawn;
        Object.assign(world.me.body, { x, y, prevX: x, prevY: y, vx: 0, vy: 0, d });
      }
      if (desktop && !document.hidden && !world.leaving && !world.map.cachee?.() && (!world.arriving || now - world.arriving > 3000)) window.WorldCarnet?.tick(world.map, world.me, world.map.t, dt);
      needs(dt);
      syncMe(now);
      savePlace(now);
      checkExits(now);
      updateAction(now);
      animate(dt, now);
      world.habitants = (world.fade > 0 || !world.leaving) && Habitants ? Habitants.list(world.mapId, world.map, clock(), dt, now) : [];
      /* Une carte peut cacher la toile sous autre chose (map.cachee : Armadillo en 3D, maps/armagare.js) : on ne la peint plus, rien ne la
         verrait, et la 3D, sur le même fil, a besoin de chaque milliseconde. La carte vit quand même (map.animate, sans toile : ctx null). */
      if (world.map.cachee?.()) world.map.animate?.(null, clock(), people());
      // Mode léger (réglages) : une image sur deux environ, 30 par seconde ; le jeu, lui, avance toujours au même pas.
      else if ((!desktop || !document.hidden || now - (world.drawnAt || 0) >= 200) && (!world.lite || now - (world.drawnAt || 0) >= 31)) {
        world.drawnAt = now;
        const start=desktop?performance.now():0;
        draw(now, accumulator / STEP); panCamera();
        if(desktop)measureDraw(performance.now()-start);
      }
    }
    requestAnimationFrame(frame);
  }

  // La faim et la soif suivent mon activité : éveillé ou en dodo, en marche ou planté là, un saut de plus.
  function needs(dt) {
    const me = world.me;
    // Le corps est refait à chaque lieu : on lui remet sa fatigue à chaque image.
    const level = Needs ? Needs.tier() : 0;
    me.tier = me.body.tier = level;
    me.body.pace = PACE[level];
    me.body.jumpPace = JUMP_PACE[level];
    me.body.boost = boostOf(me.look);
    me.body.hover = me.body.boost > 1;
    const jumps = me.body.jumped !== world.lastJumped ? 1 : 0;
    world.lastJumped = me.body.jumped;
    // Grimper, nager ou être en l'air (sans être porté par ce qui bouge : télésiège, train) coûte plus que marcher ; assis, on ne bouge pas.
    const body = me.body;
    const effort = !body.sit && (climbing(body) || Boolean(body.swim) || (!body.ground && !body.ground?.move && !me.ride));
    const moving = !body.sit && (Math.abs(body.vx) > 20 || deep(body) || effort);
    const awake = (me.anim.still || 0) < ASLEEP_AFTER;
    Needs?.tick(dt, { awake, moving, effort, jumps });
    // Les missions du jour : les lieux, les secondes de danse, de nage…, les pas, les sauts, les autres joueurs autour.
    if (Missions && !world.leaving) {
      let others = 0;
      for (const person of world.people.values()) if (!person.isMe && person.id !== me.id) others += 1;
      Missions.tick(dt, { map: world.mapId, body, jumps, others, awake, climbing: climbing(body), riding: Boolean(me.ride) });
    }
  }
  // On joue ailleurs dans le Kafmonde (Armadillo en 3D, maps/armagare.js) : pas de dodo ici. envoyer : mon état repart vers le
  // serveur, qui compte la tranche de 30 s comme éveillée, comme quand on bouge (l'XP).
  window.WorldEveil = (envoyer) => {
    const me = world.me;
    if (!me) return;
    me.anim.still = 0;
    if (envoyer) world.sentKeys = -1;
  };

  function animate(dt, now) {
    // Le rattrapage d'un autre joueur dépend de l'écart : un petit se fond lentement (on ne le voit pas), un moyen en
    // un dixième de seconde, un grand vite ; un énorme (téléporté, revenu d'ailleurs) se règle d'un coup, sans glissade.
    for (const person of people()) {
      const { body, anim } = person;
      const gap = Math.hypot(person.offsetX, person.offsetY);
      const smoothing = gap > 160 ? 0 : Math.exp(-dt / (gap < 8 ? 0.22 : gap < 48 ? 0.12 : 0.07));
      person.offsetX *= smoothing;
      person.offsetY *= smoothing;
      if (Math.abs(person.offsetX) < 0.05) person.offsetX = 0;
      if (Math.abs(person.offsetY) < 0.05) person.offsetY = 0;
      // Dans une allée en profondeur (physics.js, walk), avancer vers le fond fait aussi marcher.
      const deep = body.aisle ? Math.abs(body.vy) * 1.4 : 0;
      anim.walk += body.ground ? (Math.abs(body.vx) + deep) * dt * 0.052 : 0;
      if (body.climb && !body.aisle) anim.climb += (Math.abs(body.vy) + Math.abs(body.vx)) * dt * 0.06;
      if (Math.abs(body.vx) < 5 && deep < 5 && body.ground) anim.walk += (Math.round(anim.walk / Math.PI) * Math.PI - anim.walk) * Math.min(1, dt * 12);
      anim.turn += (body.d - anim.turn) * Math.min(1, dt * 14);
      if (desktop) window.WorldMotion?.step(person, dt, now, world.people, world.map);
      // Hors saison, le bonnet de Noël n'existe pas : on le retire à celui qui le portait encore. Les chapeaux
      // d'Halloween (12, 13) ne se portent plus du tout.
      if (person.isMe && ((person.look?.h === 14 && Fete?.season() !== "noel") || person.look?.h === 12 || person.look?.h === 13)) {
        world.look = { ...world.look, h: 0 };
        saveLook();
        person.look = world.look;
        send({ t: "look", look: world.look });
      }
      anim.breath += dt;
      if (now > anim.blinkAt) {
        anim.blinkUntil = now + 130;
        // Parfois deux clignements de suite.
        anim.blinkAt = now + (Math.random() < 0.22 ? 260 : 1800 + Math.random() * 4200);
      }
      gaze(person, dt, now);
      listen(person);
      kickDust(person, now);
      if (person.emote && emoteOver(person, now)) person.emote = null;
      if (person.gesture && now > person.gesture.until) person.gesture = null;
      if (person.sound && now > person.sound.until) person.sound = null;
      if (person.bubbles.length) person.bubbles = person.bubbles.filter((bubble) => bubble.until > now);
    }
    const loading = (world.map.art && !world.map.artLoaded) || (world.arriving && now - world.arriving < ARRIVE_MS);
    world.fade = world.leaving ? Math.max(0, world.fade - dt * 4.2) : loading ? 0 : Math.min(1, world.fade + dt * 3.4);
    ears();
  }

  // ---------- Ce que soulèvent les pas ----------
  // En démarrant, en faisant demi-tour, en courant (toutes les DUST_RUN s) et en atterrissant fort, le sol réagit selon
  // ce qu'il est (groundOf) : le sable gicle en grains, la neige en flocons, l'herbe en brins, la pierre en gravillons,
  // le sol mouillé des égouts en gouttes, la piste de danse et l'or du coffre en paillettes, la rue en poussière ; dans
  // une maison (planches, carrelage, tapis), rien en marchant, seulement un petit choc à l'atterrissage.
  // Pas dans l'eau, ni sur une échelle, ni à skis (la neige a ses gerbes), ni assis.
  const DUST_RUN = 0.16;
  const GROUND = {
    erg: "sand", sahara: "sand", plage: "sand", oasis: "sand", armadillo: "sand", armaville: "sand", armagare: "sand",
    pistes: "snow", telesiege: "snow", station: "snow", piste: "snow", lac: "snow", sommet: "snow",
    kafville: "grass", foret: "grass",
    toits: "street", gare: "street",
    oubliettes: "stone", trone: "stone",
    egouts: "wet",
    boite: "glitter", vieilleboite: "glitter", coffre: "gold",
  };
  // Les cartes de neige où l'on marche aussi sur des planches (map.steps dit où il y a de la neige).
  const SNOW_MAPS = new Set(["pistes", "telesiege", "station", "piste", "lac", "sommet"]);
  function groundOf(person) {
    const map = world.map;
    const body = person.body;
    if (body.ground?.ice) return "ice";
    let kind = GROUND[world.mapId] || (map.indoor ? "floor" : "street");
    if (SNOW_MAPS.has(world.mapId)) {
      const steps = typeof map.steps === "function" ? map.steps(body) : map.steps;
      kind = steps === "snow" ? "snow" : "floor";
    }
    // Les marches, partout : du dur.
    if (body.ground?.stairs && kind !== "snow") kind = kind === "sand" || kind === "grass" ? "street" : "floor";
    // À Noël, la neige couvre l'herbe et les rues (au désert, elle fond).
    if (Noel?.on?.() && !map.indoor && (kind === "grass" || kind === "street")) kind = "snow";
    return kind;
  }
  // Une particule : kind (puff, grain, flake, blade, pebble, drop, spark, thump), vitesse, poids (g), durée (life ms).
  const LIFE = { puff: 520, grain: 520, flake: 900, blade: 650, pebble: 560, drop: 520, spark: 700, thump: 300 };
  const GRAVITY = { puff: 0, grain: 700, flake: 260, blade: 520, pebble: 1100, drop: 900, spark: -30, thump: 0 };
  function spray(person, x, kind, n, power, now, opt = {}) {
    const y = person.body.y + (person.offsetY || 0) - (opt.lift || 0);
    const size = person.depthScale || world.map.depth?.(null, person.body) || 1;
    for (let i = 0; i < n; i += 1) {
      const side = opt.back ? -person.body.d : i % 2 ? 1 : -1;
      const up = kind === "puff" ? 18 + Math.random() * 30 : kind === "flake" ? 60 + Math.random() * 90 : 110 + Math.random() * 170;
      world.dust.push({
        kind, x: x + side * Math.random() * (opt.spread || 6) * size, y: y - 2,
        vx: side * (kind === "puff" ? 30 + Math.random() * 50 : 40 + Math.random() * 110) * power * size,
        vy: -up * power * size, r: (kind === "puff" ? 5 + Math.random() * 4 : 2 + Math.random() * 2) * size,
        spin: Math.random() * 6, color: opt.color || "", at: now + i * (kind === "puff" ? 18 : 6),
      });
    }
    if (world.dust.length > 220) world.dust.splice(0, world.dust.length - 220);
  }
  // Ce que fait chaque sol, pour chaque pas : start (démarrage, demi-tour), run (une foulée), land (atterrissage, power selon la vitesse).
  function groundFx(person, x, event, power, now) {
    const kind = groundOf(person);
    if (event === "jump") {
      // Au décollage, plus aucun sol sous les pieds : le sol d'où l'on part, comme un démarrage, sans le choc des planches.
      if (kind === "floor") return;
    }
    const back = event === "run";
    // Le saut entre le démarrage et l'atterrissage.
    const many = (start, run, land) => (event === "land" ? land : event === "run" ? run : event === "jump" ? Math.round((start + land) * 0.6) : start);
    switch (kind) {
      case "sand":
        spray(person, x, "grain", many(5, 3, 12), power, now, { back, color: "#e8b866", spread: 8 });
        if (event !== "run") spray(person, x, "puff", many(1, 0, 2), power * 0.6, now, { color: "#f2d9a4" });
        break;
      case "snow":
        spray(person, x, "flake", many(4, 2, 10), power, now, { back });
        spray(person, x, "puff", many(1, 1, 3), power * 0.7, now, { back, color: "#ffffff" });
        break;
      case "ice":
        spray(person, x, "spark", many(1, 1, 5), power * 0.6, now, { back, color: "#e6f6ff" });
        if (event === "land") spray(person, x, "flake", 4, power, now);
        break;
      case "grass":
        if (event !== "run" || Math.random() < 0.6) spray(person, x, "blade", many(2, 1, 6), power, now, { back });
        if (event === "land" || event === "jump") spray(person, x, "grain", 3, power * 0.8, now, { color: "#7a5332" });
        break;
      case "stone":
        if (event !== "run" || Math.random() < 0.35) spray(person, x, "pebble", many(1, 1, 4), power * 0.8, now, { back });
        if (event === "land" || event === "jump") spray(person, x, "puff", 2, power * 0.5, now, { color: "#cfc6d6" });
        break;
      case "wet":
        spray(person, x, "drop", many(3, 2, 9), power, now, { back });
        if (event === "land") spray(person, x, "thump", 1, power, now, { color: "#9fe8d8" });
        break;
      case "glitter":
        if (event !== "start") spray(person, x, "spark", many(0, 1, 7), power * 0.6, now, { back });
        if (event === "land") spray(person, x, "thump", 1, power, now, { color: "#ff7ad9" });
        break;
      case "gold":
        if (event !== "start") spray(person, x, "spark", many(0, 1, 6), power * 0.7, now, { back, color: "#ffd84a" });
        break;
      case "floor":
        if (event === "land") spray(person, x, "thump", 1, power, now);
        break;
      default:
        spray(person, x, "puff", many(2, 1, 6), power, now, { back, spread: event === "land" ? 10 : 6 });
    }
  }
  function kickDust(person, now) {
    const { body, anim } = person;
    const x = body.x + (person.offsetX || 0);
    const grounded = Boolean(body.ground) && !body.swim && !body.climb && !body.sit && !(body.gear && body.ground.glide) && !body.hover;
    const was = anim.dust || (anim.dust = { vx: body.vx, landed: body.landed, runAt: 0 });
    // Le verre (ou le plat) fini : un petit nuage à la main, et un « pop » discret pour le sien.
    const drink = person.drink;
    // (Il a d'abord rétréci dans la main, art.js DRINK_END : le nuage part quand il a disparu.)
    if (drink && drink !== was.drink && now >= drink.until + 380 && now - drink.until < 1500 && !drink.carry) {
      const hand = (window.WorldPersos?.height(person) || 60) * 0.45;
      spray(person, x + (anim.turn >= 0 ? 16 : -16), "puff", 4, 0.5, now, { lift: hand });
      if (person.isMe) Sound?.play("pop", { vol: 0.35 });
    }
    if (drink && now >= drink.until + 380) was.drink = drink;
    if (grounded && body.landed !== was.landed && (body.landSpeed || 0) > 620) groundFx(person, x, "land", Math.min(1.6, (body.landSpeed || 0) / 900), now);
    was.landed = body.landed;
    // Le saut : le pied pousse le sol au décollage (le sol de là où l'on part, pas dans l'eau ni sur une échelle).
    if (was.jumped !== undefined && body.jumped !== was.jumped && body.jumped > 0 && !body.swim && !body.climb && !body.sit && !body.gear && body.vy < -300) {
      groundFx(person, x, "jump", 0.75, now);
    }
    was.jumped = body.jumped;
    if (grounded) {
      const speed = Math.abs(body.vx);
      // Démarrage franc, ou demi-tour : le pied pousse.
      if ((Math.abs(was.vx) < 40 && speed > 120) || (Math.sign(was.vx) !== Math.sign(body.vx) && Math.abs(was.vx) > 160 && speed > 40)) groundFx(person, x - Math.sign(body.vx) * 6, "start", 0.8, now);
      // En courant : à chaque foulée, derrière soi.
      if (speed > window.WorldPhysics.WALK * 1.2 && now - was.runAt > DUST_RUN * 1000) {
        was.runAt = now;
        groundFx(person, x - Math.sign(body.vx) * 10, "run", 0.6, now);
      }
    }
    was.vx = body.vx;
  }
  const BLADES = ["#5fbf4a", "#7fd35a", "#3f9a3a"];
  const PEBBLES = ["#8d8496", "#a79fae", "#6f6878"];
  function drawDust(ctx, now) {
    if (!world.dust.length) return;
    world.dust = world.dust.filter((d) => now - d.at < LIFE[d.kind || "puff"]);
    ctx.save();
    for (const d of world.dust) {
      const kind = d.kind || "puff";
      const age = (now - d.at) / 1000;
      if (age < 0) continue;
      const k = age / (LIFE[kind] / 1000);
      let x, y;
      if (kind === "puff") {
        x = d.x + d.vx * age * (1 - k * 0.5);
        y = d.y + d.vy * age * (1 - k * 0.6);
      } else {
        // Les grains, flocons, brins et gouttes retombent ; les flocons flottent un peu de côté.
        x = d.x + d.vx * age + (kind === "flake" ? Math.sin(age * 8 + d.spin) * 4 : 0);
        y = d.y + d.vy * age + 0.5 * GRAVITY[kind] * age * age;
        // Pas sous le sol (le sol est à d.y + 2) : ça s'y pose.
        if (GRAVITY[kind] > 0) y = Math.min(y, d.y + 2);
      }
      const seed = Math.floor(d.spin * 100);
      ctx.globalAlpha = (kind === "puff" ? 0.85 : 0.95) * (1 - k * k);
      ctx.lineWidth = 1.4;
      switch (kind) {
        case "puff":
          ctx.fillStyle = d.color || "#f3ece2";
          ctx.strokeStyle = "rgba(31, 18, 38, .45)";
          ctx.beginPath();
          ctx.arc(x, y, d.r * (0.7 + k * 0.9), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case "grain":
          // Un grain à contour sombre : du sable sur du sable, sinon, ne se voit pas.
          ctx.fillStyle = d.color || "#e8b866";
          ctx.strokeStyle = "rgba(90, 50, 20, .7)";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(x, y, d.r * 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case "flake":
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "rgba(80, 110, 160, .5)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(x, y, d.r * 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case "blade":
          ctx.strokeStyle = BLADES[seed % 3];
          ctx.lineWidth = 2.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(d.spin + age * 12) * 6.5, y + Math.sin(d.spin + age * 12) * 6.5);
          ctx.stroke();
          break;
        case "pebble":
          ctx.fillStyle = PEBBLES[seed % 3];
          ctx.strokeStyle = "rgba(31, 18, 38, .6)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(x, y, d.r * 1.3, d.r, d.spin, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case "drop":
          ctx.fillStyle = "rgba(170, 236, 220, .9)";
          ctx.beginPath();
          ctx.ellipse(x, y, d.r * 0.8, d.r * 1.3, Math.atan2(d.vy + GRAVITY.drop * age, d.vx) + Math.PI / 2, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "spark": {
          // Une paillette à quatre branches qui scintille.
          const twinkle = 0.6 + 0.4 * Math.sin(age * 30 + d.spin);
          const s = d.r * 2.4 * twinkle;
          ctx.fillStyle = d.color || ["#ff7ad9", "#7af0ff", "#ffe066", "#b98bff"][seed % 4];
          ctx.beginPath();
          ctx.moveTo(x, y - s);
          ctx.quadraticCurveTo(x, y, x + s, y);
          ctx.quadraticCurveTo(x, y, x, y + s);
          ctx.quadraticCurveTo(x, y, x - s, y);
          ctx.quadraticCurveTo(x, y, x, y - s);
          ctx.fill();
          break;
        }
        case "thump": {
          // Le petit choc d'un atterrissage sur du dur : deux traits qui s'écartent au ras du sol.
          ctx.strokeStyle = d.color || "rgba(255, 255, 255, .8)";
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          const w = 10 + k * 16;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(d.x + side * w, y - 1);
            ctx.lineTo(d.x + side * (w + 7), y - 4 - k * 3);
            ctx.stroke();
          }
          break;
        }
      }
    }
    ctx.restore();
  }

  // ---------- Danser ensemble ----------
  // Deux qui dansent à moins de TOGETHER px l'un de l'autre (au sol) : une lueur colorée sous leurs pieds, qui change de
  // couleur en rythme. Plus ils sont nombreux, plus elle est vive. (Le tempo est le même pour tous sur un écran : ils
  // dansent déjà en mesure.)
  const TOGETHER = 170;
  function danceFloor(ctx, crowd, now) {
    const dancers = crowd.filter((p) => p.body.dance && p.body.ground && !p.vanish);
    if (desktop && window.WorldEscales) {
      window.WorldEscales.ensemble(ctx, dancers, now / 1000, TOGETHER, world.lite);
      return;
    }
    if (dancers.length < 2) return;
    const beat = now / 1000 * Math.PI * 4;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const person of dancers) {
      const near = dancers.filter((other) => other !== person && Math.abs(other.body.x - person.body.x) < TOGETHER && Math.abs(other.body.y - person.body.y) < 60).length;
      if (!near) continue;
      // Elle suit le danseur là où sa danse l'emmène (le moonwalk recule, le chaloupé va et vient).
      const pose = (person.look?.dn | 0) >= 4 ? Art.dancePose?.(person.look.dn | 0, now) : null;
      const x = person.body.x + (person.offsetX || 0) + (pose ? pose.dx * (person.body.d || 1) * (person.depthScale || 1) : 0);
      const y = person.body.y + (person.offsetY || 0);
      // Un éclat sur chaque temps (le même tempo que les danses), qui retombe aussitôt.
      const hit = Math.pow(Math.max(0, Math.cos(beat)), 6);
      const size = (person.depthScale || 1) * (26 + Math.min(4, near) * 5) * (1 + hit * 0.18);
      // Chacun sa couleur de départ (selon son id), qui change toutes les deux mesures : la piste est bariolée.
      let seed = 0;
      for (const ch of String(person.id)) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
      const hue = (Math.floor(now / 1000) * 67 + Math.abs(seed) % 360) % 360;
      const g = ctx.createRadialGradient(x, y, 2, x, y, size);
      g.addColorStop(0, `hsla(${hue}, 95%, 65%, ${0.34 + Math.min(4, near) * 0.07 + hit * 0.22})`);
      g.addColorStop(1, `hsla(${hue}, 95%, 60%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, size, size * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      // À trois ou plus, un faisceau descend sur chacun, qui balaie doucement.
      if (near >= 2) {
        const top = y - 260;
        const sway = Math.sin(now / 900 + seed) * 40;
        const beam = ctx.createLinearGradient(x, top, x, y);
        beam.addColorStop(0, `hsla(${hue}, 95%, 70%, 0)`);
        beam.addColorStop(1, `hsla(${hue}, 95%, 70%, ${0.12 + hit * 0.08})`);
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(x + sway - 6, top);
        ctx.lineTo(x + sway + 6, top);
        ctx.lineTo(x + size * 0.8, y);
        ctx.lineTo(x - size * 0.8, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ---------- Son ----------

  // Plus on est loin, moins on entend (soi-même : toujours plein pot).
  function hearing(person) {
    if (person.isMe) return 1;
    const me = world.me.body;
    return Math.max(0, 1 - Math.hypot(person.body.x - me.x, person.body.y - me.y) / HEAR) * 0.7;
  }

  // Les gestes de chacun font du bruit : saut, atterrissage, rebond, jet, plouf.
  const GESTURES = [["bounced", "bounce"], ["launched", "launch"], ["splashed", "splash"], ["jumped", "jump"], ["landed", "land"]];
  function listen(person) {
    if (!Sound) return;
    const { body, anim } = person;
    const heard = anim.heard || (anim.heard = Object.fromEntries(GESTURES.map(([key]) => [key, body[key]])));
    const vol = hearing(person);
    for (const [key, name] of GESTURES) {
      const at = body[key];
      if (at === heard[key]) continue;
      // Un jet pousse à chaque pas tant qu'on est dedans : un seul son par poussée.
      const fresh = at - heard[key] > 0.3;
      heard[key] = at;
      if (!fresh && key === "launched") continue;
      if (key === "jumped" && Math.abs(body.bounced - at) < 0.05) continue;
      if (key === "landed" && (Math.abs(body.bounced - at) < 0.05 || body.swim)) continue;
      Sound.play(name, { x: body.x, y: body.y-30, vol, other:desktop&&!person.isMe, k: Math.max(0, Math.min(1, (body.landSpeed || 0) / 1100)) });
    }
    footsteps(person, vol);
  }

  // Bruits de pas : une carte qui le dit (map.steps : "snow", ou (body) => "snow" | null selon l'endroit)
  // fait craquer chaque pas de ceux qui marchent au sol. Un pas tous les STRIDE px parcourus (≈ 4 pas/s en marchant).
  const STRIDE = 60;
  // Le son des pas se règle séparément sur le bureau.
  const STEP_SOUNDS = { snow: "footSnow", grass: "footGrass", sand: "footSand", wet: "footWet", stone: "footHard", street: "footStreet", ice: "footIce" };
  function footsteps(person, vol) {
    const { body, anim } = person;
    const last = anim.stepX ?? body.x;
    anim.stepX = body.x;
    // Skis ou luge sur une neige de glisse : ça file, pas de pas.
    if (!desktop || !window.WorldEscales?.steps() || !body.ground || body.swim || body.sit || (body.gear && body.ground.glide) || vol <= 0) { anim.stride = 0; return; }
    const kind = groundOf(person);
    const name = STEP_SOUNDS[kind] || "footWood";
    anim.stride = (anim.stride || 0) + Math.abs(body.x - last);
    if (anim.stride < STRIDE) return;
    anim.stride = 0;
    Sound.play(name, { x: body.x, y: body.y-30, other:!person.isMe, vol: vol * 0.32, k: Math.min(1, Math.abs(body.vx) / 250) });
  }

  // Ce que j'entends depuis là où je suis : étouffé sous l'eau, la radio près des antennes.
  // Une antenne peut être un mât (y → y2) : on mesure la distance au mât entier. Plein volume à
  // `full` px, plus rien à `range`. Collé au mât, les bruits autour s'effacent.
  // Avec une `zone` (rectangle d'écoute) : `zone.level` partout dedans, plein volume en approchant
  // du mât (à `peak` px), et hors de la zone ça tombe vite (plus rien à `range` px du bord).
  function ears() {
    if (!Sound) return;
    const body = world.me.body;
    Sound.setListener(body.x, body.y - 30);
    const water = body.swim && world.map.waters?.find((zone) => body.x >= zone.x1 && body.x <= zone.x2);
    Sound.setUnderwater(Boolean(water && body.y - water.y > 26));
    let level = 0;
    let focus = 0;
    for (const antenna of world.map.radios || []) {
      const ear = body.y - 30;
      const y = Math.max(antenna.y, Math.min(antenna.y2 ?? antenna.y, ear));
      const d = Math.hypot(body.x - antenna.x, ear - y);
      const full = antenna.full ?? 0;
      const { zone } = antenna;
      if (zone) {
        const out = Math.hypot(Math.max(zone.x1 - body.x, 0, body.x - zone.x2), Math.max(zone.y1 - ear, 0, ear - zone.y2));
        const base = zone.level * clamp(1 - out / antenna.range, 0, 1) ** 2;
        const mast = clamp(1 - (d - full) / (antenna.peak - full), 0, 1);
        level = Math.max(level, base + (1 - base) * mast);
      } else level = Math.max(level, clamp(1 - (d - full) / (antenna.range - full), 0, 1));
      focus = Math.max(focus, clamp(1 - (d - full) / 70, 0, 1));
    }
    Sound.setRadio(world.leaving ? 0 : level);
    Sound.setFocus?.(world.leaving ? 0 : focus);
  }

  // Regard : en mouvement, devant soi. À l'arrêt, vers quelqu'un de proche (d'abord celui qui parle),
  // sinon un coup d'œil ailleurs de temps en temps. Immobile longtemps : paupières lourdes.
  function gaze(person, dt, now) {
    const { body, anim } = person;
    // Trouvé déjà immobile en arrivant : il finit de glisser ou de retomber sans se réveiller,
    // jusqu'à ce qu'il touche vraiment une touche.
    if (anim.settling && body.k & (KEY.left | KEY.right | KEY.jump | KEY.up | KEY.down)) anim.settling = false;
    const moving = !anim.settling && (Math.abs(body.vx) > 20 || deep(body) || !body.ground || climbing(body));
    const busy = person.bubbles.length || person.emote || person.gesture;
    anim.still = moving || busy ? 0 : (anim.still || 0) + dt;
    if (moving) {
      anim.gazeTX = body.d * 0.8;
      anim.gazeTY = climbing(body) ? -0.6 : body.vy > 300 ? 0.5 : 0;
      anim.gazeAt = now + 400;
    } else if (now > (anim.gazeAt || 0)) {
      let target = null;
      let best = Infinity;
      for (const other of world.people.values()) {
        if (other === person) continue;
        const d = Math.hypot(other.body.x - body.x, other.body.y - body.y) - (other.bubbles.length ? 200 : 0);
        if (d < 260 && d < best) { best = d; target = other; }
      }
      if (target && Math.random() < 0.75) {
        anim.gazeTX = Math.max(-1, Math.min(1, (target.body.x - body.x) / 90));
        anim.gazeTY = Math.max(-0.6, Math.min(0.6, (target.body.y - body.y) / 140));
      } else {
        anim.gazeTX = (Math.random() * 2 - 1) * 0.9;
        anim.gazeTY = Math.random() * -0.6 + 0.15;
      }
      anim.gazeAt = now + 1200 + Math.random() * 2800;
    }
    const k = Math.min(1, dt * 9);
    anim.gazeX = (anim.gazeX ?? body.d) + ((anim.gazeTX ?? body.d) - (anim.gazeX ?? body.d)) * k;
    anim.gazeY = (anim.gazeY ?? 0) + ((anim.gazeTY ?? 0) - (anim.gazeY ?? 0)) * k;
    anim.sleepy = Math.max(0, Math.min(1, (anim.still - 14) / 3), TIRED_EYES[person.tier || 0]);
    // Dodo : yeux fermés, des Z qui s'envolent, un petit ronflement de temps en temps.
    // AFK (5 min sans rien toucher, ou /statut AFK) : il dort quoi qu'il fasse, et s'assoit par terre (art.js).
    const asleep = person.status === "AFK" && !moving ? Math.min(1, (anim.asleep || 0) + dt / 1.5) : Math.max(0, Math.min(1, (anim.still - ASLEEP_AFTER) / 1.5));
    if (asleep >= 1 && !(anim.asleep >= 1)) anim.snoreAt = now + 1500;
    anim.asleep = asleep;
    if (asleep >= 1 && now > (anim.snoreAt || 0)) {
      Sound?.play("snore", { x: body.x, y: body.y-30, other:desktop&&!person.isMe, vol: hearing(person) * 0.8 });
      anim.snoreAt = now + 4200 + Math.random() * 2000;
    }
  }

  const people = () => {
    const list = [...world.people.values()];
    if (!world.people.has(world.me.id)) list.push(world.me);
    return list;
  };
  if(desktop)window.KafPhoto=Object.freeze({
    account:()=>world.me?.id,
    people: () => world.me ? people().filter(p => p.body && !p.vanish && p.name && !world.muted.has(p.id)).map(p => ({
      id: p.id, name: p.name, x: p.body.x + (p.offsetX || 0), y: p.body.y + (p.offsetY || 0),
      top: p.body.y + (p.offsetY || 0) - (window.WorldPersos?.height(p) || 60) * (p.depthScale || 1),
    })) : [],
    invite: () => group?.open("photo"),
  });

  // Sorties : marcher contre le bord d'une carte qui en a une emmène sur la carte voisine.
  // Devant une porte, à sa hauteur (elle peut être en étage).
  const atDoor = (body, door) => Math.abs(body.x - door.x) < door.w / 2 && (door.y === undefined || Math.abs(body.y - door.y) < 30);

  // Porte : ↓ devant (et à sa hauteur, si elle est en étage). Vérifié avant la physique pour que
  // ↓ ne fasse pas d'abord descendre de la plateforme : on entre sans tomber.
  function enterDoor(now) {
    const body = world.me.body;
    if (world.leaving || !(world.keys & KEY.down) || body.climb) return;
    const exit = (world.map.exits || []).find((item) => item.door && Maps[item.to] && atDoor(body, item.door));
    if (!exit) return;
    leave(exit, now);
    body.vx = 0;
    body.vy = 0;
  }

  // Départ vers un autre lieu : on s'y connecte et on charge son illustration pendant le fondu,
  // pour arriver sur une carte prête, avec les joueurs déjà là.
  function leave(exit, now) {
    savePlace(now, true);
    window.WorldEscales?.depart(world.map, exit);
    world.leaving = { to: exit.to, spawn: exit.spawn, at: now };
    // Un passage qui fait demi-tour (on sort à droite, on arrive au bord droit de l'autre carte) : tant que la touche reste
    // enfoncée, ce bord ne ramène pas en arrière.
    const spawnX = exit.spawn?.x;
    // exit.hold : la carte d'arrivée a une sortie du même côté, pas loin (le chalet → la Station) : idem, tant qu'on tient la touche.
    world.exitHold = exit.side === "left" && (exit.hold || spawnX < 200) ? "left" : exit.side === "right" && (exit.hold || spawnX > W - 200) ? "right" : null;
    Sound?.play("whoosh");
    Maps.loadArt(Maps[exit.to]);
    if (world.next?.mapId === exit.to) return;
    world.next?.connection.close();
    world.next = open(exit.to);
  }

  // Comptoir du KafBar ou cabine du DJ : ↓ devant ouvre la carte, comme on entre par une porte.
  // Sur un sol en profondeur, ↓ ramène dans la salle : la carte dit où ↑ l'ouvre, contre le comptoir (bar.up).
  function enterCounter() {
    const up = world.map?.bar?.up;
    const down = Boolean(world.keys & (up ? KEY.up : KEY.down));
    const pressed = down && !world.downHeld;
    world.downHeld = down;
    if (pressed && !world.leaving && !Bar.isOpen() && (up ? atBar(world.me) && up(world.me.body) : atBar(world.me) || atDj(world.me))) openBar();
  }

  function checkExits(now) {
    const body = world.me.body;
    if (world.leaving) {
      if (world.fade <= 0) {
        const { to, spawn } = world.leaving;
        connect(to, spawn);
      }
      return;
    }
    if (world.exitHold && !(world.keys & (world.exitHold === "left" ? KEY.left : KEY.right))) world.exitHold = null;
    // Une sortie en profondeur se prend en poussant ↑ ; arrivé par l'une d'elles, ↑ encore tenu, il faut d'abord le relâcher (sinon on repartirait aussitôt).
    if (!(world.keys & KEY.up)) world.upLock = false;
    for (const exit of world.map.exits || []) {
      if (exit.side === world.exitHold) continue;
      const inRange = (exit.x1 === undefined || body.x >= exit.x1) && (exit.x2 === undefined || body.x <= exit.x2);
      const atEdge = exit.side === "left" ? body.x <= world.map.walls[0] + 0.5 && body.k & KEY.left
        : exit.side === "right" ? body.x >= world.map.walls[1] - 0.5 && body.k & KEY.right
        : exit.side === "bottom" ? inRange && body.y >= exit.y
        : exit.side === "top" ? inRange && body.y <= exit.y && (!exit.aisle || (body.aisle && !body.hop && world.keys & KEY.up && !world.upLock))
        : false;
      if (atEdge && Maps[exit.to] && (!exit.when || exit.when(body))) {
        if (exit.aisle) world.upLock = true;
        if (exit.maskUp) world.upMask = true;
        return leave(exit, now);
      }
    }
  }

  // ---------- Affichage ----------

  // La toile garde son 16:9 et la page se cale sur elle, centrée : l'en-tête au-dessus, la barre du
  // tchat dessous (--cw / --ch dans monde.css). Sur téléphone, elle prend toute la largeur et le fil
  // du tchat, toujours ouvert, remplit la place qui reste sous elle.
  function resize() {
    // Téléphone : la scène a sa place fixée par mobile.css (toute la largeur debout, tout l'écran couché),
    // la toile s'y cale. Pendant qu'on écrit, le clavier écrase la hauteur : on ne touche à rien.
    const phone = Mobile.orientation();
    if (phone && Mobile.typing()) return;
    const style = getComputedStyle(root);
    const px = (name) => parseFloat(style[name]) || 0;
    const rows = [$(".monde-top"), $(".monde-bottom"), narrow.matches ? $("#mondeMove") : null].filter((element) => element?.offsetHeight);
    // Appli Windows (appli.css) : la scène est toute la fenêtre sous la barre de titre, la fenêtre de
    // l'appli 1.3.1 et plus est en 16:9 comme les cartes, la toile la remplit donc à l'échelle juste, carte entière.
    // Agrandie (barre des tâches), il reste quelques pixels sur les côtés : appli.js y prolonge les bords de la carte.
    const fill = !phone && !narrow.matches && document.documentElement.classList.contains("kafapp");
    const width = phone || fill ? stage.clientWidth : narrow.matches ? stage.clientWidth : root.clientWidth - px("paddingLeft") - px("paddingRight");
    const height = phone || fill ? stage.clientHeight : root.clientHeight - px("paddingTop") - px("paddingBottom") - rows.reduce((sum, element) => sum + element.offsetHeight + px("rowGap"), 0);
    // Le fil du tchat reste ouvert sous la scène sur un écran étroit (téléphone debout compris), pas couché.
    Chat.keepOpen(phone ? phone === "port" : narrow.matches);
    // Téléphone debout : la scène est plus haute que le 16:9. La toile prend toute sa hauteur, déborde sur
    // les côtés et suit mon perso (panCamera). Pas en 3D : la gare d'Armadillo a sa propre vue.
    world.panning = phone === "port" && !root.classList.contains("en-3d");
    world.viewW = width;
    if (!world.panning && world.panShown) { world.panShown = 0; world.panX = 0; canvas.style.transform = ""; }
    const fit = Math.min(width / W, height / H);
    const scale = world.panning ? Math.max(width / W, height / H) : fit;
    if (!(scale > 0)) return;
    // Mode léger : 1,5 au plus (un téléphone en a 3 : à 1, tout baverait sur ces petits écrans).
    // Une scène comporte plusieurs surfaces plein écran. Sur un grand écran HiDPI,
    // borner les pixels du jeu, tout en laissant les textes HTML à la définition native.
    const maxPixels = world.lite ? 1920 * 1080 : world.quality==="balanced" ? 2560 * 1440 : world.quality==="ultra" ? 3840 * 2160 : 3200 * 1800;
    const density = desktop ? Math.sqrt(maxPixels / (W * H)) / scale : Infinity;
    const dpr = Math.min(world.lite ? 1.5 : 2, window.devicePixelRatio || 1, density);
    // Moins d'un pixel d'écart au 16:9 (arrondis de la fenêtre) : la toile prend tout, sans liseré.
    const exact = fill && Math.abs(width / height - W / H) < 2 / height;
    const cssW = exact ? Math.round(width) : Math.floor(W * scale);
    const cssH = exact ? Math.round(height) : Math.floor(H * scale);
    if (cssW === world.cssW && cssH === world.cssH && dpr === world.dpr && scale === world.scale) return placeMove();
    world.cssW = cssW;
    world.cssH = cssH;
    root.style.setProperty("--cw", `${cssW}px`);
    root.style.setProperty("--ch", `${cssH}px`);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    world.scale = scale;
    world.dpr = dpr;
    buildLayers();
    placeMove();
    panCamera(true);
  }

  // La caméra du téléphone debout : la toile glisse pour garder mon perso au milieu, sans sortir du décor.
  // Ce qui est posé sur la toile en HTML (l'écran géant, le live) suit grâce à l'évènement « monde-pan ».
  function panCamera(snap = false) {
    if (!world.panning) return;
    const me = world.me;
    const max = Math.max(0, (world.cssW || 0) - (world.viewW || 0));
    // Elle regarde un peu devant, dans le sens de la marche (lead, lissé : pas de saut à chaque demi-tour).
    const moving = me && Math.abs(me.body.vx) > 60 ? Math.sign(me.body.vx) : 0;
    world.lead = (world.lead || 0) + (moving * world.viewW * 0.14 - (world.lead || 0)) * 0.04;
    const target = me ? clamp((me.body.x + (me.offsetX || 0)) * world.scale - world.viewW / 2 + world.lead, 0, max) : max / 2;
    // Un grand saut (changement de lieu, téléportation) : on y va d'un coup plutôt que de balayer tout le décor.
    if (snap || !Number.isFinite(world.panX) || Math.abs(target - world.panX) > world.viewW * 0.75) world.panX = target;
    else world.panX += (target - world.panX) * 0.14;
    const shown = Math.round(world.panX);
    if (shown === world.panShown) return;
    world.panShown = shown;
    canvas.style.transform = `translateX(${-shown}px)`;
    window.dispatchEvent(new Event("monde-pan"));
  }

  // Manette tactile hors téléphone debout (tablette, téléphone couché) : posée sur les coins bas
  // de la scène. Sur téléphone debout, elle a sa propre ligne sous la scène (CSS).
  function placeMove() {
    const pad = $("#mondeMove");
    // Téléphone : mobile.css place la manette lui-même.
    const floating = !Mobile.phone && getComputedStyle(pad).position === "fixed";
    root.classList.toggle("has-move-float", floating);
    if (!floating) { pad.removeAttribute("style"); return; }
    const rect = canvas.getBoundingClientRect();
    Object.assign(pad.style, { left: `${rect.left + 10}px`, width: `${rect.width - 20}px`, top: `${rect.bottom - pad.offsetHeight - 10}px` });
  }

  function buildLayers() {
    if (!world.map) return;
    const ratio = world.scale * world.dpr;
    // Safari (iPhone) a un budget de mémoire pour toutes les toiles : on rend tout de suite celle des anciens
    // calques au lieu d'attendre le ménage du navigateur, sinon les nouveaux restent vides (le décor manquait).
    releaseLayers();
    const layer = (paint) => {
      if (!paint) return null;
      const surface = document.createElement("canvas");
      surface.width = Math.round(W * ratio);
      surface.height = Math.round(H * ratio);
      const layerCtx = surface.getContext("2d");
      // Budget dépassé quand même : pas de calque, le décor sera peint directement à chaque image (paintLayer).
      if (!layerCtx) { surface.width = surface.height = 0; return { paint }; }
      layerCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint(layerCtx, W, H);
      return surface;
    };
    world.layers = { sky: layer(world.map.paintSky), back: layer(world.map.paintBack), front: layer(world.map.paintFront) };
  }
  // Une carte qui change d'image en cours de route (Kafville et sa version de Noël) demande un décor repeint.
  let repaintTask = 0;
  window.addEventListener("monde:repaint", () => {
    if (!desktop) return buildLayers();
    if (!repaintTask) repaintTask = requestAnimationFrame(() => { repaintTask = 0; buildLayers(); });
  });
  function releaseLayers() {
    for (const surface of Object.values(world.layers || {})) if (surface?.getContext) { surface.width = 0; surface.height = 0; }
    world.layers = null;
  }
  // Un calque (toile toute prête) ou, faute de place, sa peinture refaite sur la toile.
  function paintLayer(layer, target = ctx) {
    if (!layer) return;
    if (layer.getContext) { target.drawImage(layer, 0, 0); return; }
    const ratio = world.scale * world.dpr;
    target.save();
    target.setTransform(ratio, 0, 0, ratio, 0, 0);
    layer.paint(target, W, H);
    target.restore();
  }

  // Calques de travail de la taille de la toile, vidés à chaque fois qu'on les reprend.
  const spares = {};
  if (desktop) {
    // Libérer les surfaces de nuit après une longue réduction de la fenêtre.
    let retire = 0;
    window.addEventListener("kaf-display", ({detail}) => {
      if (detail?.wake) {
        world.keys = 0;
        last = performance.now();
        accumulator = drawCost = pressure = 0;
      }
      if (!document.hidden) resize();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) world.keys = 0;
      else {
        last=performance.now();accumulator=0;
        drawCost=pressure=0;
        resize();
      }
      clearTimeout(retire);
      if (document.hidden) retire = setTimeout(() => {
        if (document.hidden) releaseSpareLayers();
      }, 12000);
    });
  }
  function releaseSpareLayers() {
    for (const name of Object.keys(spares)) {
      const surface = spares[name].canvas;
      surface.width = surface.height = 0;
      delete spares[name];
    }
  }
  function spare(name) {
    const layer = spares[name] || (spares[name] = document.createElement("canvas").getContext("2d"));
    const surface = layer.canvas;
    if (surface.width !== canvas.width || surface.height !== canvas.height) {
      surface.width = canvas.width;
      surface.height = canvas.height;
    } else {
      layer.setTransform(1, 0, 0, 1, 0, 0);
      layer.clearRect(0, 0, surface.width, surface.height);
    }
    layer.globalCompositeOperation = "source-over";
    layer.globalAlpha = 1;
    return layer;
  }

  const bubbleBounds = [];
  function draw(now, alpha) {
    const ratio = world.scale * world.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Le ciel est peint à la fin, par-dessous le décor (WorldSky.backdrop) : on part d'une toile vide.
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (world.layers?.sky) {
      paintLayer(world.layers.sky);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      world.map.animateSky?.(ctx, clock());
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    paintLayer(world.layers?.back);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const crowd = [...people(), ...(world.habitants || [])];
    crowd.t = world.map.t;
    // Une horloge commune pour les poses, sans décaler les gestes et les émotes locaux.
    const danceClock = desktop ? crowd.t * 1000 : now;
    const troupe = desktop && !window.kafMotionReduced && !world.map.drawsPeople && group?.state();
    const showTime = troupe?.members ? Date.now() + world.clockOffset : 0;
    if (desktop) for (const p of crowd) {
      if (!p.anim) continue;
      const pose = p.body.dance && showTime && p.body.ground && !p.body.sit && !p.body.swim && !p.body.climb
        ? window.WorldGroupe.dancePose(troupe,p.id,showTime) : null;
      p.anim.troupe = pose;
      p.anim.danceClock = p.body.dance ? (pose?.clock ?? danceClock) : undefined;
    }
    world.map.animate?.(ctx, crowd.t, crowd);
    drawServes(now);
    // Les fêtes (Halloween, Noël) : citrouilles, sapins et décor de saison, derrière les joueurs.
    Fete?.back(ctx, clock(), now, world.mapId, world.map, crowd);
    Noel?.back(ctx, clock(), now, world.mapId, world.map, crowd);
    if(desktop)window.KafLumieres?.ground(ctx,world.map,crowd.t,crowd,world.lite||adaptive,groundOf);
    if (desktop) window.KafScenes?.draw(ctx,world.map,crowd.t,crowd,world.lite||adaptive,world.me,flash);
    drawDust(ctx, now);
    danceFloor(ctx, crowd, danceClock);

    // Les lumières de la carte (vitres, arche, néons…) sont peintes à la fin, par-dessus tout : les
    // persos passeraient dessous et auraient l'air transparents devant. Le soir, on les dessine donc
    // sur un calque à part, qui sert ensuite à les remettre par-dessus les lumières.
    const lit = Boolean(Sky && !world.map.indoor && (world.map.animateLight || Fete?.on() || Noel?.on()) && Sky.state().light < 0.8);
    if (desktop) {
      if (lit) world.lastLit = now;
      else if (spares.people && now - world.lastLit > 10000) releaseSpareLayers();
    }
    const peopleCtx = lit ? spare("people") : ctx;
    if (lit) peopleCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // L'avion et la lettre passent derrière les personnages, sur le même calque
    // pour garder leurs couleurs devant les vitres éclairées de Kafville.
    if (desktop) window.KafPoste?.draw(peopleCtx,world.map,crowd.t,world.me,world.lite||adaptive,flash);

    // Les personnages, du fond vers l'avant (les plus bas devant).
    // Une carte en profondeur donne son ordre (map.peopleOrder), et repeint ses meubles entre deux joueurs (map.afterPerson).
    const list = world.map.peopleOrder?.(crowd) || crowd.sort((left, right) => left.body.y - right.body.y || (left.isMe ? 1 : 0) - (right.isMe ? 1 : 0));
    // Une carte qui les dessine elle-même (map.drawsPeople, dans animate) : seulement les pseudos et bulles ici.
    for (const [order, person] of (world.map.drawsPeople ? [] : list).entries()) {
      const body = person.body;
      const x = body.prevX + (body.x - body.prevX) * alpha + person.offsetX;
      // Sur la terre, les pieds s'enfoncent un peu dans l'herbe (en douceur, pour ne pas sauter au décollage).
      person.sink = (person.sink || 0) + ((body.ground?.sink || 0) - (person.sink || 0)) * 0.3;
      const y = body.prevY + (body.y - body.prevY) * alpha + person.offsetY + person.sink + (world.map.displayLift?.(person)||0);
      // Au fond d'une allée en profondeur, on rapetisse (map.depth) ; le pseudo et les bulles suivent (plus bas).
      // Hors de l'allée (sur le décor), la carte donne la taille du fond sous les pieds (y null).
      const depth = world.map.depth?.(body.aisle ? (body.hop ? body.lane : y) : null, body) || 1;
      person.depthScale = depth;
      if (depth !== 1) {
        peopleCtx.save();
        peopleCtx.translate(x, y);
        peopleCtx.scale(depth, depth);
        peopleCtx.translate(-x, -y);
      }
      loveAura(peopleCtx, person, x, y, now, true);
      if (Fete) Fete.person(peopleCtx, person, x, y, now);
      else Art.drawCharacter(peopleCtx, person, x, y, now);
      Arrosoir?.drawHeld(peopleCtx, person, x, y, now);
      loveAura(peopleCtx, person, x, y, now, false);
      // Une carte qui éclaire les persos à sa façon (map.lightPerson : la piste de la Kafboîte) : elle
      // reçoit de quoi les redessiner à l'identique, pour les teinter de ses lumières.
      world.map.lightPerson?.(peopleCtx, person, x, y, (target) => {
        if (Fete) Fete.person(target, person, x, y, now);
        else Art.drawCharacter(target, person, x, y, now);
        Arrosoir?.drawHeld(target, person, x, y, now);
      });
      if (depth !== 1) peopleCtx.restore();
      world.map.afterPerson?.(peopleCtx, order);
    }
    if (lit) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(peopleCtx.canvas, 0, 0);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    // Ce qui passe devant les personnages et bouge (surface de l'eau, feuillage…).
    world.map.animateFront?.(ctx, clock(), list);
    // Ce qui les cache en bougeant (le train de la Gare) : effacé aussi du calque qui repasse devant les lumières.
    if (lit && world.map.hideFront) {
      peopleCtx.save();
      peopleCtx.globalCompositeOperation = "destination-out";
      world.map.hideFront(peopleCtx, clock());
      peopleCtx.restore();
    }
    drawEffects(now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (world.layers?.front) {
      paintLayer(world.layers.front);
      // Caché derrière le décor de devant : ce bout-là n'a pas à repasser devant les lumières.
      if (lit) {
        peopleCtx.setTransform(1, 0, 0, 1, 0, 0);
        peopleCtx.globalCompositeOperation = "destination-out";
        paintLayer(world.layers.front, peopleCtx);
        peopleCtx.globalCompositeOperation = "source-over";
      }
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Heure réelle : voile du soir et de la nuit sur le décor, puis le ciel derrière tout (pas en intérieur).
    if (Sky && !world.map.indoor) {
      const own = world.map.ownNight;
      Sky.veil(ctx, typeof own === "function" ? own() : own);
      // Les persos tels qu'ils sont sous le voile, avant les lumières.
      const shade = lit ? spare("shade") : null;
      if (shade) {
        shade.setTransform(1, 0, 0, 1, 0, 0);
        shade.drawImage(canvas, 0, 0);
      }
      // Lumières de la carte (lampadaires…), peintes après le voile pour briller dans la nuit.
      world.map.animateLight?.(ctx, clock(), Sky.state());
      Fete?.light(ctx, clock(), now, world.map, Sky.state());
      Noel?.light(ctx, clock(), now, world.map, Sky.state());
      if (shade) {
        shade.globalCompositeOperation = "destination-in";
        shade.drawImage(peopleCtx.canvas, 0, 0);
        shade.globalCompositeOperation = "source-over";
        if (desktop && !world.lite && !adaptive) window.KafLumieres?.tint(shade,world.map,ratio,crowd.t);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(shade.canvas, 0, 0);
        // Un peu de leur vraie couleur par-dessus : la lumière de la carte ne les éclaire plus, ils
        // resteraient plus sombres que le décor autour.
        ctx.globalAlpha = 0.35 * Math.min(1, (0.8 - Sky.state().light) / 0.5);
        ctx.drawImage(peopleCtx.canvas, 0, 0);
        ctx.globalAlpha = 1;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      // Un lecteur sous la toile (le live de Kafville) : le ciel ne bouche pas son trou, et tout ce qui
      // est peint avant (persos, bulles, effets) passe devant lui.
      const hole = world.map.skyHole?.();
      if (hole) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-10, -10, W + 20, H + 20);
        hole.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.clip("evenodd");
      }
      Events?.sky(ctx, world.mapId, world.map, clock());
      Sky.backdrop(ctx, clock(), world.map.sky);
      if (hole) ctx.restore();
    }
    Events?.front(ctx, world.mapId, world.map, clock(), (text, icon) => { if (world.fade > 0.5) Chat.system([text], { icon }); });
    if (desktop) {
      ctx.save();
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      window.WorldEscales?.draw(ctx, world.map, world.map.t, crowd, world.lite||adaptive);
      window.KafLumieres?.finish(ctx,world.map,crowd.t,crowd,world.lite||adaptive,window.WorldEscales?.weather());
      window.KafCompagnie?.draw(ctx,world.map,crowd.t,crowd,now,world.lite||adaptive);
      window.KafAlpages?.capture(canvas,world.map,world.me);
      window.WorldSouvenir?.capture?.(canvas, world.map);
      group?.draw(ctx);
      window.WorldRoute?.draw(ctx, world.map, world.map.t, world.me);
      window.KafJeux?.draw(ctx, world.map, world.me, now);
      ctx.restore();
    }
    doorHint(now);
    bubbleBounds.length = 0;
    // Noms et bulles toujours lisibles, au-dessus du décor.
    for (const person of list) {
      const body = person.body;
      const x = body.prevX + (body.x - body.prevX) * alpha + person.offsetX;
      const feet = body.prevY + (body.y - body.prevY) * alpha + person.offsetY + person.sink + (world.map.displayLift?.(person)||0);
      Fete?.over(ctx, person, x, feet, now);
      // Un sort d'Halloween peut rétrécir ou faire flotter : le pseudo suit.
      // Au fond d'une allée, la tête est plus bas (perso rapetissé) : le pseudo descend d'autant.
      const y = (Fete ? Fete.labelY(person, feet, now) : feet) + Art.topOf(person) * (1 - (person.depthScale || 1));
      Art.drawLabel(ctx, person, x, y, now, person.id === world.selected, desktop ? bubbleBounds : null);
      if (person.gesture?.until > now && Gestes) {
        const target = person.gesture.to ? world.people.get(person.gesture.to) : null;
        Gestes.fx(ctx, person, x, y, y - Art.topOf(person), now, target && { x: target.body.x, top: target.body.y - Art.topOf(target), person: target });
      }
    }
    Fete?.top(ctx, now, world.me);
    Noel?.top(ctx, now, world.me);
    drawDanceFx(ctx, crowd, danceClock);
    drawClinks(now);
    drawWayfinding(now);
    if (world.fade < 1) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (window.WorldEscales?.curtain(ctx, world)) return;
      ctx.fillStyle = `rgba(6, 4, 18, ${1 - easeOut(world.fade)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  const easeOut = (value) => 1 - (1 - value) ** 3;

  // Se repérer : le nom du lieu en grand à l'arrivée.
  function drawWayfinding(now) {
    const me = world.me;
    if (!me || !world.map) return;
    const ratio = world.scale * world.dpr;
    ctx.save();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.textBaseline = "middle";
    // Le titre : une fois par lieu nouveau, quand le fondu d'arrivée est presque fini.
    if (world.titleMap !== world.mapId && world.fade > 0.6 && !world.leaving) { world.titleMap = world.mapId; world.titleAt = now; }
    const since = now - (world.titleAt || -1e9);
    if (since < 2800 && world.map.name && !document.documentElement.classList.contains("km")) {
      const a = Math.min(1, since / 350) * Math.min(1, (2800 - since) / 600);
      const rise = (1 - Math.min(1, since / 450)) * 10;
      ctx.globalAlpha = a;
      ctx.textAlign = "center";
      ctx.font = `700 42px "Monde Oswald", Impact, sans-serif`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "rgba(14, 8, 26, .8)";
      const label = world.map.name.toUpperCase();
      ctx.strokeText(label, W / 2, 74 + rise);
      const glow = ctx.createLinearGradient(0, 52, 0, 96);
      glow.addColorStop(0, "#fff6d6");
      glow.addColorStop(1, "#ffd23e");
      ctx.fillStyle = glow;
      ctx.fillText(label, W / 2, 74 + rise);
      const width = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(255, 210, 62, .75)";
      ctx.fillRect(W / 2 - width / 2, 100 + rise, width, 2);
    }
    ctx.restore();
  }

  // Devant une porte : une petite flèche ↓ qui sautille au-dessus de la tête. Pareil en arrivant au
  // comptoir du KafBar ou à la cabine du DJ, quelques secondes (on y reste longtemps).
  function doorHint(now) {
    const me = world.me;
    if (!me || world.leaving || me.body.climb) return;
    const door = (world.map.exits || []).find((exit) => exit.door && Maps[exit.to] && atDoor(me.body, exit.door))?.door;
    const counter = !door && !world.map.bar?.up && !Bar.isOpen() && now - world.actionAt < 5000 && (atBar(me) || atDj(me));
    if (!door && !counter) return;
    const x = door ? door.x : me.body.x;
    const y = me.body.y - 92 + Math.sin(now / 160) * 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1a1030";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 5);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x + 5, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Interface ----------

  function setStatus(status, detail = "") {
    // Pas de lieu (hors ligne, refusé) : inutile d'attendre son accueil dans le noir.
    if (status === "off") {
      world.arriving = 0;
      Sound?.placeReady?.();
    }
    const badge = $("#mondeStatus");
    badge.dataset.status = status;
    badge.textContent = { connecting: "Connexion…", retry: "Reconnexion…", online: "", off: detail || "Déconnecté", paused: "En pause" }[status] ?? "";
    badge.hidden = status === "online";
    // Ouvert dans une autre page : on peut reprendre ici (c'est alors l'autre page qui s'arrête).
    if (status === "off" && detail === "Ouvert ailleurs.") {
      badge.textContent = "Le Kafmonde est ouvert dans une autre page. ";
      const here = document.createElement("button");
      here.type = "button";
      here.className = "monde-status-here";
      here.textContent = "Jouer ici";
      here.addEventListener("click", () => {
        const body = world.me?.body;
        connect(world.mapId, body ? { x: body.x, y: body.y - 2, d: body.d } : undefined);
      });
      badge.append(here);
    }
  }

  // En haut : tout le Kafmonde, toutes cartes confondues. Au survol : combien sur cette carte.
  function updateCount() {
    const here = world.people.size || 1;
    const count = Math.max(world.population, here);
    const badge = $("#mondeCount");
    $("#mondeCountN").textContent = String(count);
    $("#mondeCountUnit").textContent = ` présent${count > 1 ? "s" : ""}`;
    badge.title = `${count} dans le Kafmonde, dont ${here} ici. Le plan (M)`;
    badge.setAttribute("aria-label", `Le plan du Kafmonde : ${count} présent${count > 1 ? "s" : ""}`);
    Plan?.update();
  }

  // Kafkalino en direct : le serveur du jeu le dit à tout le monde (message « pop »). Le badge en haut (vers
  // sa chaîne Twitch), une annonce quand le live commence ou en arrivant pendant, la mention sur le plan,
  // et Kafville qui s'allume (kafville.js lit WorldLive). null : on ne sait pas (hors ligne).
  const WorldLive = (window.WorldLive = { on: null });
  let liveTold = false;
  function setLive(value) {
    const on = typeof value === "boolean" ? value : null;
    if (on === WorldLive.on) return;
    const starting = WorldLive.on === false;
    WorldLive.on = on;
    $("#mondeLive").hidden = on !== true;
    if (on === false) liveTold = false;
    if (on && !liveTold) {
      liveTold = true;
      const here = world.mapId === "kafville";
      if (starting) flash(here ? "Kafkalino lance le live, sur le panneau !" : "Kafkalino lance le live ! Va voir le panneau de l'Accueil.", 6000);
      else flash(here ? "Kafkalino est en live sur le panneau !" : "Kafkalino est en live sur le panneau de l'Accueil !", 6000);
    }
    Plan?.update();
  }

  let flashTimer = 0;
  function flash(text, ms = 2200) {
    const toast = $("#mondeToast");
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { toast.hidden = true; }, ms);
  }

  // Les rendez-vous de la nuit : quand la fenêtre d'une fête s'ouvre (à l'heure du ciel), tout le Kafmonde est prévenu,
  // sauf ceux qui y sont déjà. Une fois par nuit et par fête (on ne déclenche rien : il faut y aller).
  const RENDEZVOUS = [
    { map: "kafe", from: 0, until: 5 / 60, text: "Minuit ! Au Kafé chez Kaf, la fête n'attend que toi (jusqu'à 0 h 05).", icon: "🎉" },
    { map: "chalet", from: 0.5, until: 0.5 + 5 / 60, text: "Minuit et demie : au Chalet, c'est l'heure de la veillée (jusqu'à 0 h 35).", icon: "🕯️" },
  ];
  const told = new Set();
  function rendezvous() {
    const hour = window.WorldSky?.state?.().hour;
    if (!Number.isFinite(hour) || !world.me || world.leaving) return;
    const night = new Date(Date.now() - 6 * 3600_000).toDateString();
    for (const meet of RENDEZVOUS) {
      const key = `${meet.map}|${night}`;
      if (hour < meet.from || hour >= meet.until || told.has(key)) continue;
      told.add(key);
      if (world.mapId === meet.map) continue;
      flash(`${meet.icon} ${meet.text}`, 7000);
      Chat?.system([meet.text], { icon: meet.icon });
      Sound?.play?.("pop");
    }
  }
  setInterval(rendezvous, 4000);
  // Le ping, mesuré toutes les 6 s (le serveur répond tout seul, sans se réveiller) : sert à rattraper le retard des autres.
  setInterval(() => { if (!document.hidden) world.connection?.ping?.(); }, 6000);

  // Le visage reste jusqu'à ce que le perso bouge (une touche, un pas, une échelle) ; le plafond ci-dessous n'est
  // que pour un perso qu'on ne verrait jamais bouger (veille, hors champ).
  const EMOTE_MAX_MS = 10 * 60_000;
  function held(person, e, now) {
    const { x, y } = person.body;
    return { e, at: now, until: now + EMOTE_MAX_MS, x, y };
  }
  function emoteOver(person, now) {
    const { emote, body } = person;
    if (now > emote.until) return true;
    // 250 ms de grâce : la touche qui a lancé le smiley peut encore être enfoncée.
    if (now - emote.at < 250) return false;
    return Boolean(body.k & (KEY.left | KEY.right | KEY.jump | KEY.up)) || climbing(body)
      || Math.abs(body.x - emote.x) > 8 || Math.abs(body.y - emote.y) > 8;
  }

  // Smileys : barre de boutons + touches 1 à 9.
  function emote(index) {
    const me = world.me;
    if (!me || !world.online) return;
    me.emote = held(me, index, performance.now());
    Sound?.play("pop", { x: me.body.x });
    send({ t: "emo", e: index });
  }
  // Le joueur le plus proche (pas trop loin, à peu près à la même hauteur) : celui à qui va un geste.
  function nearestTo(me) {
    let best = null;
    for (const person of world.people.values()) {
      if (person === me || person.vanish || world.muted.has(person.id)) continue;
      const dx = Math.abs(person.body.x - me.body.x);
      if (dx <= GESTURE_REACH && Math.abs(person.body.y - me.body.y) < 140 && (!best || dx < Math.abs(best.body.x - me.body.x))) best = person;
    }
    return best;
  }

  // Geste (coucou, doigt, bisou, bravo, prout), adressé à quelqu'un : celui choisi sur sa fiche, sinon
  // le plus proche. On se tourne vers lui, et la ligne s'écrit dans le tchat.
  function gesture(index, target = null, nearby = true) {
    const me = world.me;
    if (!me || !world.online || !Gestes?.LIST[index]) return;
    const now = performance.now();
    // Un geste à la fois (le précédent va jusqu'au bout), et pas plus de GESTURE_LIMIT.max d'affilée.
    if (me.gesture && now < me.gesture.until) return;
    const recent = (world.gestureTimes || []).filter((at) => now - at < GESTURE_LIMIT.window);
    world.gestureTimes = recent;
    if (recent.length >= GESTURE_LIMIT.max) return flash(`Doucement : prochain geste dans ${Math.ceil((GESTURE_LIMIT.window - (now - recent[0])) / 1000)} s.`);
    recent.push(now);
    if (nearby && !target) target = nearestTo(me);
    if (target) {
      const d = target.body.x >= me.body.x ? 1 : -1;
      if (me.body.d !== d && !climbing(me.body)) { me.body.d = d; world.sentKeys = -1; }
      Chat.system([who(me), ` ${Gestes.LIST[index].to} `, who(target), "."], { icon: Gestes.LIST[index].short });
    }
    startGesture(me, index, target?.id, now);
    send({ t: "ges", g: index, ...(target && { to: target.id }) });
  }
  function startGesture(person, index, to, now) {
    const def = Gestes.LIST[index];
    person.gesture = { g: index, to: to || "", at: now, until: now + def.ms };
    Sound?.play(def.sound, { x: person.body.x, y: person.body.y-30, other:desktop&&!person.isMe, vol: person.isMe ? 1 : hearing(person) });
    if (!desktop || !to || (index !== 5 && index !== 6)) return;
    const target = world.people.get(to);
    if (!target || target === person || world.muted.has(to)) return;
    if (window.WorldMotion?.pair(person, target, now, def.ms)) {
      if (target.isMe || person.isMe) window.WorldMotion?.dismiss();
    } else if (target.isMe && !person.isMe) {
      const offer = person.gesture;
      window.WorldMotion?.invite(person, index, () => {
        if (world.people.get(person.id) !== person || person.gesture !== offer || world.muted.has(person.id) ||
            !world.online || world.leaving || performance.now() - now > 5800) return flash("Invitation terminée.");
        if (world.me.gesture?.until > performance.now()) return flash("Un geste est déjà en cours.");
        gesture(index, person);
      });
    }
  }
  // Soundboard : toute la carte entend le son (5 au plus par tranche de 20 s, vérifié aussi par le serveur).
  function soundboard(index) {
    const me = world.me;
    if (!me || !world.online || !Board) return;
    if (!Board.take()) return flash(`Doucement : prochain son dans ${Board.wait()} s.`);
    soundFx(me, index);
    send({ t: "snd", s: index });
  }
  function soundFx(person, index) {
    const now = performance.now();
    const sound = Board.SOUNDS[index];
    person.sound = { label: sound.label, at: now, until: now + SOUND_MS };
    Sound?.sample?.(sound.files, { x: person.body.x });
  }
  // Danse : on danse jusqu'à ce qu'on bouge. Les autres le voient (et ceux qui arrivent aussi).
  function dance() {
    const body = world.me?.body;
    if (!body || !world.online || !body.ground || climbing(body) || body.swim) return;
    body.dance = !body.dance;
    world.sentKeys = -1;
    if (body.dance) Sound?.play("pop", { x: body.x });
  }
  // Le Photomaton (photomaton.js) a ses propres boutons à côté du viseur : smileys, gestes et danses sans fermer
  // l'écran ni courir après les menus entre deux flashs.
  window.WorldPoses = {
    wheel: () => toggleWheel(),
    myName: () => world.me?.name || "",
    emote: (index) => emote(index),
    gesture: (index) => gesture(index),
    dance(index) {
      if (index !== undefined && (world.look.dn | 0) !== index) window.WorldLook.set({ dn: index });
      if (!world.me?.body?.dance) dance();
    },
    stop() { if (world.me?.body?.dance) dance(); },
    dancing: () => Boolean(world.me?.body?.dance),
    danceStyle: () => world.look?.dn | 0,
  };
  function setMyStatus(text) {
    const value = String(text || "").replace(/\s+/g, " ").trim().replace(/^\((.*)\)$/, "$1").trim().slice(0, 32);
    if (!world.online) { flash("Pas de connexion pour l'instant."); return false; }
    if (!send({ t: "status", text: value })) return false;
    wornTitle = "";
    myStatus = value;
    try { localStorage.setItem(STATUS_KEY, value); } catch {}
    if (world.me) world.me.status = shownStatus();
    if (!value && afk) send({ t: "status", text: shownStatus() });
    flash(value ? `Ton statut : (${value})` : "Statut enlevé.");
    return true;
  }
  const AFK_MS = 5 * 60 * 1000;
  let lastActive = Date.now();
  function setAfk(on) {
    if (afk === on) return;
    afk = on;
    if (myStatus || wornTitle) return;
    if (world.me) world.me.status = shownStatus();
    if (world.online) send({ t: "status", text: shownStatus() });
  }
  function active() {
    lastActive = Date.now();
    if (afk) setAfk(false);
  }
  let lastMove = 0;
  for (const type of ["keydown", "pointerdown", "wheel", "touchstart"]) window.addEventListener(type, active, { passive: true, capture: true });
  window.addEventListener("pointermove", () => {
    const now = Date.now();
    if (now - lastMove > 2000) { lastMove = now; active(); }
  }, { passive: true, capture: true });
  setInterval(() => { if (!afk && Date.now() - lastActive > AFK_MS) setAfk(true); }, 15000);
  function wearTitle(title) {
    if (!world.online || !world.me || titleOwner !== world.me.id) {
      flash("Rejoins le monde pour afficher ton titre.");
      return false;
    }
    if (title && !window.WorldCarnet?.titles?.(world.me.id).includes(title)) return false;
    const value = title ? "✦ " + title : "";
    if (value.length > 32 || !send({ t: "status", text: value || myStatus || (afk ? "AFK" : "") })) return false;
    wornTitle = value;
    world.me.status = shownStatus();
    flash(title ? "Titre affiché sous ton pseudo" : "Statut habituel rétabli");
    return true;
  }
  window.WorldStatus = { get: () => myStatus, set: setMyStatus, afk: () => afk, setAfk, wearTitle, title: () => wornTitle.slice(2) };

  // À côté du tchat : danse, smileys dans un petit menu (touches 0 à 9), puis la soundboard.
  function buildEmotes() {
    const menu = $("#mondeEmotes");
    const toggle = $("#mondeEmotesOpen");
    const icon = (draw) => {
      const surface = document.createElement("canvas");
      surface.width = 64;
      surface.height = 64;
      draw(surface.getContext("2d"));
      return surface;
    };
    const danceButton = document.createElement("button");
    danceButton.type = "button";
    danceButton.className = "monde-dance";
    danceButton.title = "Danser (0)";
    danceButton.setAttribute("aria-label", "Danser");
    danceButton.append(icon((surface) => Art.drawDanceIcon(surface, 32, 32, 26)));
    if (!window.WorldPersos?.DANCES) danceButton.addEventListener("click", dance);
    toggle.before(danceButton);
    // À gauche de Danser : la transformation du perso, quand il en a une (le Petit gris monte dans sa soucoupe ou
    // en descend, la Pastèque se coupe en tranche ou redevient ronde). L'icône montre ce qu'on va devenir.
    const FORMS = { 9: { key: "sc", on: "Descendre de la soucoupe", off: "Monter dans la soucoupe" }, 10: { key: "pf", on: "Redevenir ronde", off: "Se couper en tranche" } };
    const formButton = document.createElement("button");
    formButton.type = "button";
    formButton.className = "monde-form";
    formButton.hidden = true;
    const formIcon = icon(() => {});
    formButton.append(formIcon);
    danceButton.before(formButton);
    const syncForm = () => {
      const look = window.WorldLook?.get() || {};
      const form = FORMS[look.p | 0];
      formButton.hidden = !form;
      if (!form) return;
      const active = (look[form.key] | 0) === 1;
      const label = active ? form.on : form.off;
      formButton.setAttribute("aria-label", label);
      formButton.setAttribute("aria-pressed", String(active));
      formButton.title = label;
      // Le perso tel qu'il sera après le clic, en petit, de face.
      // Sans chapeau, cheveux ni accessoires : la forme se lit mieux à cette taille.
      const next = { ...look, [form.key]: active ? 0 : 1, h: 0, hr: 0, bs: 0, ai: 0, k: 0, a: 0, q: 0 };
      const ctx = formIcon.getContext("2d");
      ctx.clearRect(0, 0, 64, 64);
      const person = { id: "form-icon", name: "", look: next, body: { x: 0, y: 0, vx: 0, vy: 0, ground: {}, time: 10 }, anim: { turn: 0.25, walk: 0, breath: 0, climb: 0, blinkUntil: 0, gazeX: 0.25, gazeY: 0 }, bubbles: [], player: true };
      const top = (Art.topOf?.(person) || 70) + 6;
      const k = Math.min(1.1, 58 / top);
      ctx.save();
      ctx.translate(32, 61);
      ctx.scale(k, k);
      try { Art.drawCharacter(ctx, person, 0, 0, 1000); } catch {}
      ctx.restore();
    };
    formButton.addEventListener("click", () => {
      const look = window.WorldLook?.get() || {};
      const form = FORMS[look.p | 0];
      if (!form) return;
      window.WorldLook.set({ [form.key]: (look[form.key] | 0) === 1 ? 0 : 1 });
      Sound?.play("pop", { x: world.me?.body?.x });
    });
    window.addEventListener("monde:look", syncForm);
    syncForm();
    toggle.append(icon((surface) => Art.drawEmoteIcon(surface, 0, 32, 32, 26)));
    // Les petits menus (smileys, gestes) : un seul ouvert à la fois ; un clic ailleurs ou Échap les referme.
    const menus = [];
    const openMenu = (panel, open = true) => {
      for (const [button, item] of menus) {
        const shown = open && item === panel;
        item.hidden = !shown;
        button.setAttribute("aria-expanded", String(shown));
      }
    };
    const addMenu = (button, panel) => {
      menus.push([button, panel]);
      button.addEventListener("click", () => openMenu(panel, panel.hidden));
    };
    addMenu(toggle, menu);
    // Danser : le bouton lance la danse tout de suite (la dernière choisie) et ouvre à côté le petit menu des danses
    // (la sienne, le robot, le disco, la rave) pour en changer en dansant. Le menu reste ouvert tant qu'on ne le ferme
    // pas (✕ ou Échap) : un clic dans le monde ne le referme pas. Rappuyer sur Danser arrête la danse. 0 au clavier
    // danse directement, sans menu. Sur téléphone, les danses sont déjà affichées dans le panneau.
    const Dances = window.WorldPersos?.DANCES;
    if (Dances) {
      const ICONS = ["✨", "🤖", "🪩", "⚡", "🌀", "🌙", "🤘", "💃", "🐇", "🌊", "🍭", "🎎"];
      const danceMenu = document.createElement("div");
      danceMenu.className = "monde-emotes monde-gestes monde-danses monde-panel";
      danceMenu.setAttribute("role", "group");
      danceMenu.setAttribute("aria-label", "Danses");
      danceMenu.hidden = true;
      const choices = Dances.map((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.title = index ? `Danser : ${item.label.toLowerCase()}` : "Danser à sa façon";
        button.setAttribute("aria-label", button.title);
        const emoji = document.createElement("span");
        emoji.textContent = ICONS[index] || "♪";
        const tag = document.createElement("small");
        tag.textContent = item.short;
        button.append(emoji, tag);
        button.addEventListener("click", () => {
          if ((world.look.dn | 0) !== index) window.WorldLook.set({ dn: index });
          if (!world.me?.body?.dance) dance();
          refresh();
        });
        danceMenu.append(button);
        return button;
      });
      const mark = () => choices.forEach((button, index) => button.setAttribute("aria-pressed", String((world.look.dn | 0) === index)));
      mark();
      const stop = document.createElement("button");
      stop.type = "button";
      stop.title = "Arrêter de danser (0)";
      stop.setAttribute("aria-label", "Arrêter de danser");
      const stopIcon = document.createElement("span");
      stopIcon.textContent = "✋";
      const stopTag = document.createElement("small");
      stopTag.textContent = "Stop";
      stop.append(stopIcon, stopTag);
      stop.addEventListener("click", () => { if (world.me?.body?.dance) dance(); refresh(); });
      const close = document.createElement("button");
      close.type = "button";
      close.className = "monde-danses-close";
      close.title = "Fermer le menu des danses";
      close.setAttribute("aria-label", close.title);
      close.textContent = "✕";
      close.addEventListener("click", () => openMenu(null));
      danceMenu.append(stop, close);
      // La danse choisie est entourée ; « Stop » n'apparaît que pendant qu'on danse (on s'arrête aussi en bougeant).
      const refresh = () => { mark(); stop.hidden = !world.me?.body?.dance; };
      setInterval(() => { if (!danceMenu.hidden) refresh(); }, 250);
      danceMenu.dataset.sticky = "1";
      danceButton.title = "Danser (0)";
      danceButton.after(danceMenu);
      menus.push([danceButton, danceMenu]);
      danceButton.addEventListener("click", () => {
        const was = Boolean(world.me?.body?.dance);
        dance();
        if (document.documentElement.classList.contains("is-phone")) return;
        // On se met à danser : le menu s'ouvre (s'il était fermé). On s'arrête : il reste comme il est.
        if (!was && danceMenu.hidden) openMenu(danceMenu);
        refresh();
      });
    }
    // Un clic ailleurs referme les petits menus, sauf celui des danses (il se ferme avec sa croix ou Échap).
    document.addEventListener("pointerdown", (event) => {
      if (menus.some(([button, panel]) => !panel.hidden && (panel.contains(event.target) || button.contains(event.target)))) return;
      for (const [button, panel] of menus) {
        if (panel.dataset.sticky || panel.hidden) continue;
        panel.hidden = true;
        button.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") openMenu(null); });
    // Les indices restent ceux du protocole et des raccourcis 1–9.
    const stars = new Set();
    if (desktop) {
      try {
        for (const id of JSON.parse(localStorage.getItem("kafapp-emotes") || "[]"))
          if (Number.isInteger(id) && Art.EMOTES[id]) stars.add(id);
      } catch {}
    }
    Art.EMOTES.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.title = `${item.label}${index < 9 ? ` (${index + 1})` : ""}`;
      if (index < 9) button.dataset.key = String(index + 1);
      button.setAttribute("aria-label", item.label);
      const preview = document.createElement("canvas");
      preview.width = 64;
      preview.height = 64;
      Art.drawEmoteIcon(preview.getContext("2d"), index, 32, 32, 26);
      button.append(preview);
      if (desktop) {
        const label = button.title;
        const mark = () => {
          const pinned = stars.has(index);
          button.style.order = pinned ? "-1" : "";
          button.style.boxShadow = pinned ? "inset 0 0 0 2px #ffc85c" : "";
          button.title = (pinned ? "★ " : "") + label + " · Clic droit ou Maj + Entrée pour " + (pinned ? "retirer des favoris" : "épingler");
          button.setAttribute("aria-label",button.title);
        };
        const toggleStar = event => {
          event.preventDefault();
          event.stopPropagation();
          if (stars.has(index)) stars.delete(index); else stars.add(index);
          try { localStorage.setItem("kafapp-emotes",JSON.stringify([...stars])); } catch {}
          mark();
          flash(stars.has(index) ? "★ " + item.label + " épinglé" : item.label + " retiré des favoris");
        };
        button.addEventListener("contextmenu",toggleStar);
        button.addEventListener("keydown",event => {
          if (event.shiftKey && event.key === "Enter" && !event.repeat) toggleStar(event);
        });
        mark();
      }
      button.addEventListener("click", () => { emote(index); openMenu(null); });
      menu.append(button);
    });
    // Les gestes ont leur bouton : adressés tout seuls au joueur le plus proche, sans passer par sa fiche.
    if (Gestes) {
      const gestesToggle = document.createElement("button");
      gestesToggle.type = "button";
      gestesToggle.className = "monde-quick monde-gestes-open";
      gestesToggle.title = "Gestes (au joueur le plus proche)";
      gestesToggle.setAttribute("aria-label", "Gestes");
      gestesToggle.textContent = Gestes.LIST[0].short;
      const gestesMenu = document.createElement("div");
      gestesMenu.className = "monde-emotes monde-gestes monde-panel";
      gestesMenu.setAttribute("role", "group");
      gestesMenu.setAttribute("aria-label", "Gestes");
      gestesMenu.hidden = true;
      Gestes.LIST.forEach((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.title = item.label;
        button.setAttribute("aria-label", item.label);
        const emoji = document.createElement("span");
        emoji.textContent = item.short;
        const tag = document.createElement("small");
        tag.textContent = item.tag;
        button.append(emoji, tag);
        button.addEventListener("click", () => { gesture(index); openMenu(null); });
        gestesMenu.append(button);
      });
      toggle.after(gestesToggle, gestesMenu);
      addMenu(gestesToggle, gestesMenu);
    }
    // Le statut sous le pseudo : un champ, quelques idées toutes prêtes, et l'enlever.
    const statusToggle = document.createElement("button");
    statusToggle.type = "button";
    statusToggle.className = "monde-quick monde-statut-open";
    statusToggle.title = "Statut sous ton pseudo (ou /statut dans le tchat)";
    statusToggle.setAttribute("aria-label", "Statut");
    statusToggle.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 5h16v10H10l-4 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 10h.01M12 10h.01M15.5 10h.01" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
    const statusMenu = document.createElement("form");
    statusMenu.className = "monde-emotes monde-statut monde-panel";
    statusMenu.setAttribute("aria-label", "Statut");
    statusMenu.hidden = true;
    statusMenu.innerHTML = `<label class="monde-statut-label" for="mondeStatutField">Ton statut, sous ton pseudo</label>
      <div class="monde-statut-row"><input id="mondeStatutField" maxlength="32" autocomplete="off" spellcheck="false" placeholder="fait la cuisine" /><button type="submit">OK</button></div>
      <div class="monde-statut-chips"></div>
      <button type="button" class="monde-statut-clear">Enlever mon statut</button>`;
    const statusField = statusMenu.querySelector("input");
    for (const idea of ["AFK", "fait la cuisine", "au téléphone", "mange", "en stream", "de retour dans 5 min", "dort debout"]) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = idea;
      chip.addEventListener("click", () => { if (setMyStatus(idea)) openMenu(null); });
      statusMenu.querySelector(".monde-statut-chips").append(chip);
    }
    statusMenu.addEventListener("submit", (event) => { event.preventDefault(); if (setMyStatus(statusField.value)) openMenu(null); });
    statusMenu.querySelector(".monde-statut-clear").addEventListener("click", () => { if (wornTitle ? wearTitle("") : setMyStatus("")) openMenu(null); });
    // Ce qu'on tape dans le champ ne fait pas marcher le perso.
    statusField.addEventListener("keydown", (event) => { if (event.key !== "Escape") event.stopPropagation(); });
    statusToggle.addEventListener("click", () => {
      statusField.value = myStatus;
      const clear = statusMenu.querySelector(".monde-statut-clear");
      clear.hidden = !myStatus && !wornTitle;
      clear.textContent = wornTitle ? "Retirer le titre · " + wornTitle.slice(2) : "Enlever mon statut";
      setTimeout(() => { if (!statusMenu.hidden && !TOUCH) statusField.focus(); }, 30);
    });
    $("#mondeBoard").before(statusToggle, statusMenu);
    addMenu(statusToggle, statusMenu);
    if (Board) Board.build($("#mondeBoard"), { onPlay: soundboard });
    else $("#mondeBoard").hidden = true;
    buildWheel();
    document.addEventListener("keydown", (event) => {
      if (typing() || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      if (event.key === "0") return dance();
      const index = Number(event.key) - 1;
      if (index >= 0 && index < 9 && index < Art.EMOTES.length) emote(index);
    });
  }

  // La roue affiche les actions autour du personnage. Un appui bref conserve la roue à l’écran.
  let wheel = null;
  function buildWheel() {
    const stage = $("#mondeCanvas")?.parentElement;
    if (!stage) return;
    const box = document.createElement("div");
    box.className = "monde-wheel";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Roue des interactions");
    const ring = document.createElement("div");
    ring.className = "monde-wheel-ring";
    const tabs = document.createElement("div");
    tabs.className = "monde-wheel-tabs";
    box.append(ring);
    ring.append(tabs);
    const DANCE_ICONS = ["✨", "🤖", "🪩", "⚡", "🌀", "🌙", "🤘", "💃", "🐇", "🌊", "🍭", "🎎"];
    const sets = {
      smileys: () => Art.EMOTES.map((item, index) => ({ id: `smileys:${index}`, pose: index, label: item.label, draw: (c) => Art.drawEmoteIcon(c, index, 32, 32, 26), run: () => emote(index) })),
      gestes: () => (Gestes?.LIST || []).map((item, index) => item && { id: `gestes:${index}`, pose: index, label: item.label, text: item.short, run: () => gesture(index) }).filter(Boolean),
      danses: () => (window.WorldPersos?.DANCES || []).map((item, index) => ({ id: `danses:${index}`, pose: index, label: item.label, text: DANCE_ICONS[index] || "♪", run: () => window.WorldPoses.dance(index), on: (world.look.dn | 0) === index && world.me?.body?.dance })),
    };
    const names = { smileys: "Expressions", gestes: "Gestes", danses: "Danses" };
    const shortcuts = new Map([["KeyE", "E"], ["KeyV", "V"], ["KeyB", "B"], ["KeyJ", "J"], ["KeyU", "U"]]);
    let shortcut = "KeyE";
    let pins = [];
    if (desktop) {
      try {
        const savedKey = localStorage.getItem("monde-roue-touche");
        if (shortcuts.has(savedKey)) shortcut = savedKey;
        const savedPins = JSON.parse(localStorage.getItem("monde-roue-favoris") || "[]");
        if (Array.isArray(savedPins)) pins = [...new Set(savedPins.filter(id => typeof id === "string"))].slice(0, 8);
      } catch {}
      sets.sons = () => (Board?.SOUNDS || []).map((sound, index) => ({
        id: "sons:" + sound.id,
        label: sound.title || sound.label,
        text: "♫",
        run: () => soundboard(index),
      }));
      names.sons = "Sons";
      sets.social = () => [
        ...(group ? [
          { id: "social:groupe", label: "Former un groupe", text: "🪩", run: () => group.open("choregraphie") },
          { id: "social:photo", label: "Photo de groupe", text: "📷", run: () => group.open("photo") },
        ] : []),
        { id: "social:fiche", label: "Fiche du joueur proche", text: "👤", run: () => {
          const person = world.me && nearestTo(world.me);
          if (person) openCard(person); else flash("Approche-toi d’un joueur en ligne.");
        } },
        { id: "social:tchin", label: "Trinquer", text: "🥂", run: () => {
          if (holding(world.me)) tchin();
          else flash("Prends un verre pour trinquer.");
        } },
      ];
      names.social = "Social";
      const available = Object.values(sets);
      sets.raccourcis = () => {
        const catalog = new Map(available.flatMap(read => read().map(item => [item.id, item])));
        return pins.map(id => catalog.get(id)).filter(Boolean);
      };
      names.raccourcis = "Favoris";
    }
    // L'onglet de la dernière fois, gardé sur cet appareil.
    let current = "smileys";
    try { const saved = localStorage.getItem("monde-roue"); if (Object.hasOwn(sets, saved)) current = saved; } catch {}
    // Au milieu : son propre perso, qui fait ce qu'on survole (la danse, le geste, le smiley), en boucle.
    const stagePreview = document.createElement("canvas");
    stagePreview.className = "monde-wheel-preview";
    stagePreview.width = 200;
    stagePreview.height = 200;
    let preview = { set: "", i: -1, at: 0 };
    let frame = 0, returnFocus = null, pressedAt = 0;
    const drawPreview = (now) => {
      const c = stagePreview.getContext("2d");
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, 200, 200);
      const look = { ...world.look };
      if (preview.set === "danses") look.dn = preview.i;
      const fake = character({ id: world.me?.id || "preview", name: "", look }, { x: 0, y: 0 });
      fake.body.ground = {};
      fake.anim.breath = now / 1000;
      fake.anim.turn = 1;
      const tall = window.WorldPersos?.height(fake) || 60;
      const zoom = Math.min(2.6, 150 / tall);
      if (preview.set === "danses") fake.body.dance = true;
      if (preview.set === "gestes") {
        const ms = (Gestes?.LIST[preview.i]?.ms || 1500) + 500;
        fake.gesture = { g: preview.i, until: preview.at + ms * (Math.floor((now - preview.at) / ms) + 1) - 500 };
      }
      if (preview.set === "smileys") fake.emote = { e: preview.i, until: now + 500 };
      c.setTransform(zoom, 0, 0, zoom, 0, 0);
      Art.drawCharacter(c, fake, 100 / zoom, 186 / zoom, now);
    };
    const loop = (now) => {
      if (box.hidden) { frame = 0; return; }
      try { drawPreview(now); } catch {}
      frame = window.kafMotionReduced ? 0 : requestAnimationFrame(loop);
    };
    let items = [];
    const fill = () => {
      ring.querySelectorAll(".monde-wheel-item, .kaf-wheel-social-empty").forEach((el) => el.remove());
      items = sets[current]();
      if (!items.length && current === "raccourcis") {
        const empty = document.createElement("p");
        empty.className = "kaf-wheel-social-empty";
        empty.textContent = "Clic droit ou Maj + Entrée sur une action pour l’épingler.";
        ring.append(empty);
      }
      preview = { set: "", i: -1, at: performance.now() };
      items.forEach((item, i) => {
        // Les dix premiers ont leur chiffre (1 à 9, puis 0), au clavier tant que la roue est ouverte.
        item.num = i < 9 ? String(i + 1) : i === 9 ? "0" : "";
        const angle = (i / items.length) * Math.PI * 2 - Math.PI / 2;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "monde-wheel-item";
        button.title = item.num ? `${item.label} (${item.num})` : item.label;
        button.setAttribute("aria-label", item.label);
        if (item.on) button.setAttribute("aria-pressed", "true");
        button.style.setProperty("--x", `${Math.cos(angle) * 140}px`);
        button.style.setProperty("--y", `${Math.sin(angle) * 140}px`);
        if (item.draw) {
          const c = document.createElement("canvas");
          c.width = 64;
          c.height = 64;
          item.draw(c.getContext("2d"));
          button.append(c);
        } else {
          const span = document.createElement("span");
          span.textContent = item.text;
          button.append(span);
        }
        if (item.num) {
          const num = document.createElement("b");
          num.className = "monde-wheel-num";
          num.textContent = item.num;
          button.append(num);
        }
        button.dataset.action = item.id;
        button.addEventListener("click", () => run(item));
        if (desktop && item.id) {
          const pinned = pins.includes(item.id);
          button.title += pinned ? " · Clic droit pour retirer des favoris" : " · Clic droit pour épingler";
          if (pinned) {
            const star = document.createElement("span");
            star.className = "kaf-wheel-favorite";
            star.setAttribute("aria-hidden", "true");
            star.textContent = "★";
            button.append(star);
          }
          button.setAttribute("aria-label", item.label + (pinned ? " · Favori" : ""));
          button.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            event.stopPropagation();
            pin(item.id);
          });
        }
        const hover = () => {
          hint.textContent = item.label;
          const set = item.id.split(":")[0];
          if (preview.set !== set || preview.i !== item.pose) preview = { set, i: item.pose, at: performance.now() };
          if (window.kafMotionReduced) drawPreview(performance.now());
        };
        button.addEventListener("pointerenter", hover);
        button.addEventListener("focus", hover);
        button.addEventListener("pointerleave", () => { hint.textContent = HINT; });
        ring.append(button);
      });
      tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.set === current)));
    };
    for (const id of Object.keys(sets)) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.dataset.set = id;
      tab.textContent = names[id];
      tab.addEventListener("click", () => pick(id));
      tabs.append(tab);
    }
    const pick = (id) => {
      current = id;
      try { localStorage.setItem("monde-roue", id); } catch {}
      fill();
    };
    const HINT = "Chiffres · choisir";
    const hint = document.createElement("small");
    hint.textContent = HINT;
    tabs.prepend(stagePreview);
    tabs.append(hint);
    if (desktop) {
      const field = document.createElement("label");
      field.className = "kaf-wheel-settings";
      field.append("Touche");
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Touche de la roue");
      for (const [code, label] of shortcuts) select.append(new Option(label, code));
      select.value = shortcut;
      select.addEventListener("change", () => {
        shortcut = select.value;
        try { localStorage.setItem("monde-roue-touche", shortcut); } catch {}
      });
      field.append(select);
      tabs.append(field);
    }
    const pin = (id) => {
      const focused = box.contains(document.activeElement);
      if (pins.includes(id)) pins = pins.filter(pinId => pinId !== id);
      else {
        if (pins.length >= 8) { hint.textContent = "Huit favoris maximum"; return; }
        pins.push(id);
      }
      try { localStorage.setItem("monde-roue-favoris", JSON.stringify(pins)); } catch {}
      fill();
      if (focused) {
        const item = [...ring.querySelectorAll(".monde-wheel-item")].find(button => button.dataset.action === id);
        (item || tabs.querySelector('[aria-pressed="true"]'))?.focus({ preventScroll: true });
      }
      hint.textContent = pins.includes(id) ? "Ajouté aux favoris" : "Retiré des favoris";
    };
    const locate = () => {
      const me = world.me?.body;
      const area = stage.getBoundingClientRect(), scene = canvas.getBoundingClientRect();
      if (!desktop || !me || area.width < 430 || area.height < 330) return;
      const bound = (value, limit) => {
        const margin = Math.min(214, limit / 2);
        return Math.max(margin, Math.min(limit - margin, value));
      };
      ring.style.setProperty("--kaf-wheel-x", bound(scene.left - area.left + me.x / W * scene.width, area.width) + "px");
      ring.style.setProperty("--kaf-wheel-y", bound(scene.top - area.top + (me.y - 46) / H * scene.height, area.height) + "px");
      box.dataset.near = "";
    };
    const show = (open, keyboard = false) => {
      if (open) {
        returnFocus = document.activeElement;
        world.keys = 0;
        delete box.dataset.near;
        locate();
        hint.textContent = HINT;
        fill();
      }
      const hadFocus = box.contains(document.activeElement);
      box.hidden = !open;
      if (open && keyboard) tabs.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      if (!open && hadFocus && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      if (open && !frame) frame = requestAnimationFrame(loop);
    };
    const run = (item) => { show(false); item.run(); };
    // Roue ouverte : les chiffres choisissent, les flèches changent d'onglet (et ne font pas marcher).
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !box.hidden) {
        show(false);
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      if ($(".souvenir-veil,.kaf-groupe-picker:not([hidden]),.app-keys:not([hidden]),.app-palette:not([hidden]),dialog[open]")) return;
      if (event.code === shortcut) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        pressedAt = box.hidden ? performance.now() : 0;
        show(box.hidden, true);
        return;
      }
      if (box.hidden) return;
      const order = Object.keys(sets);
      const target = event.target?.closest?.(".monde-wheel-item");
      let used = true;
      if (/^(Digit|Numpad)[0-9]$/.test(event.code)) {
        const item = items.find((it) => it.num === event.code.slice(-1));
        if (item && !event.repeat) run(item);
      } else if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
        const step = event.code === "ArrowLeft" ? -1 : 1;
        pick(order[(order.indexOf(current) + step + order.length) % order.length]);
        tabs.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      } else if (event.key === "Enter" && event.shiftKey && desktop && target) pin(target.dataset.action);
      else if (event.key === "Enter" && box.contains(document.activeElement)) {
        event.stopImmediatePropagation();
        return;
      } else used = ["Space", "ArrowUp", "ArrowDown", "Enter", ...Object.keys(BINDINGS)].includes(event.code) &&
        !(event.code === "Space" && box.contains(document.activeElement));
      if (used) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, true);
    window.addEventListener("keyup", (event) => {
      if (event.code !== shortcut || !pressedAt) return;
      if (performance.now() - pressedAt > 250 && !box.hidden) show(false);
      pressedAt = 0;
    }, true);
    window.addEventListener("blur", () => {
      if (pressedAt && !box.hidden) show(false);
      pressedAt = 0;
    });
    box.addEventListener("pointerdown", (event) => { if (event.target === box && event.button === 0) show(false); });
    // Clic droit sur la roue (hors d'un bouton) : elle se referme, comme elle s'est ouverte.
    box.addEventListener("contextmenu", (event) => { event.preventDefault(); if (event.target === box) show(false); });
    stage.append(box);
    wheel = { show, open: () => !box.hidden };
  }
  function toggleWheel() {
    if (wheel) wheel.show(!wheel.open());
  }

  // Apparence, en onglets : perso et couleur, yeux et cils, oreilles, nez, queue (chacun avec sa couleur),
  // accessoires, chapeau. Gardée sur cet appareil.
  function buildLook() {
    const panel = $("#mondeLook");
    const preview = $("#mondeLookPreview");
    let pose = "idle";
    let orientation = 1;
    let opened = null;
    let fitting = null, compare = false;
    const edits=[];
    let pins=new Set();
    const pinKey=()=>"kaf-dressing-"+(world.me?.id||"local");
    const pinId=button=>button.dataset.look+"-"+button.dataset.value;
    function updatePins(){
      for(const item of panel.querySelectorAll("button[data-look]"))item.classList.toggle("km-kept",pins.has(pinId(item)));
      for(const star of panel.querySelectorAll(".km-star")){
        const selected=star.closest(".monde-look-group").querySelector("button[data-look][aria-pressed=true]");
        const on=!!selected&&pins.has(pinId(selected));
        star.textContent=on?"★ Favori":"☆ Ajouter";
        star.setAttribute("aria-pressed",String(on));
        star.disabled=!selected||selected.disabled;
        star.title=selected?(on?"Retirer des favoris • ":"Ajouter aux favoris • ")+selected.title:"Choisis un article";
      }
    }
    const model = () => desktop && fitting ? fitting : world.look;
    // Un perso dessiné dans une petite toile (l'aperçu, les tenues rangées), debout, en marche ou en danse.
    const portrait = (target, look, how, now, gesture) => {
      const c = target.getContext("2d");
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, target.width, target.height);
      // Agrandi pour l'aperçu (les personnages sont à la taille du monde, petits), moins pour les
      // grands persos et les chapeaux hauts, qui doivent tenir en entier.
      const fake = character({ id: "preview", name: "", look }, { x: 0, y: 0 });
      if (target === preview && desktop) {
        fake.body.d = fake.anim.turn = orientation;
        fake.previewBack = how === "back";
      }
      const hatLift = desktop && look?.wh && window.WorldHabits?.forLook?.(look)
        ? [0, 22, 31, 10, 0, 4][look.wh] || 0 : 0;
      const tall = (window.WorldPersos?.height(fake) || 0) + hatLift * 1.65;
      const room = target.height * 0.12;
      const zoom = Math.min(3.4 * target.width / 300, tall ? (target.height - room * 1.8) / tall : Infinity);
      c.setTransform(zoom, 0, 0, zoom, 0, 0);
      fake.body.ground = {};
      if(gesture===0||gesture===3||gesture===7){
        const ms=window.WorldGestes?.LIST?.[gesture]?.ms||1600;
        fake.gesture={g:gesture,at:now-ms*.36,until:now+ms*.64};
      }
      // Le perso est refait à chaque image : sa respiration suit l'horloge (au hasard, l'œuf tremblotait d'une image à
      // l'autre), et il cligne des yeux de temps en temps.
      fake.anim.breath = now / 1000;
      fake.anim.blinkUntil = now % 4000 > 3860 ? now + 1 : 0;
      if (how === "dance") fake.body.dance = true;
      if (how === "back") fake.body.climb = true;
      if (how === "walk") { fake.body.vx = fake.body.d * 230; fake.anim.walk = now / 1000 * 10; }
      Art.drawCharacter(c, fake, target.width / 2 / zoom, (target.height - room) / zoom, now);
    };
    if (desktop) window.WorldLook.portrait = (target, now) => portrait(target, world.look, "idle", now);
    if (desktop) window.WorldLook.portraitOf = (target, id, now = performance.now(), gesture) => {
      const person = String(world.me?.id) === String(id) ? world.me : world.people.get(id) || world.people.get(String(id));
      if (!person?.look) return false;
      portrait(target, person.look, "idle", now, gesture);
      return true;
    };
    const render = () => {
      const look = model();
      portrait(preview, compare ? opened : look, pose, performance.now());
      panel.querySelectorAll("[data-season]").forEach((button) => { button.hidden = Fete?.season() !== button.dataset.season; });
      panel.querySelectorAll("[data-look]").forEach((button) => button.setAttribute("aria-pressed", String((look[button.dataset.look] || 0) === Number(button.dataset.value))));
      $("#mondeLookUndo").disabled = desktop?!edits.length:!opened || JSON.stringify(opened) === JSON.stringify(look);
      if(desktop)updatePins();
    };
    // Sur ordinateur, les essais restent dans la cabine jusqu’à la validation.
    const wear = (look, confirm = false) => {
      if (desktop && !confirm) {
        const next={ ...(window.WorldHabits?.keep?.(look) || look) };
        if(JSON.stringify(next)!==JSON.stringify(model())){
          edits.push({...model()});if(edits.length>48)edits.shift();
        }
        fitting=next;
        if(compare)$("#kmBefore").click();
        render();
        return;
      }
      // Pas d'habit d'hiver qu'on n'a pas encore gagné (une tenue au hasard, une tenue rangée…).
      world.look = { ...(window.WorldHabits?.keep?.(look) || look), dd: world.look.dd | 0 };
      saveLook(true);
      if (world.me) world.me.look = world.look;
      send({ t: "look", look: world.look });
      render();
    };
    const group = (page, key, items, label) => {
      const box = document.createElement("div");
      box.className = "monde-look-group";
      const title = document.createElement("small");
      title.textContent = label;
      if(desktop){
        const star=document.createElement("button");
        star.type="button";star.className="km-star";
        star.onclick=()=>{
          const current=box.querySelector("button[data-look][aria-pressed=true]");
          if(!current||current.disabled)return;
          const id=pinId(current);
          if(pins.has(id))pins.delete(id);else pins.add(id);
          try{localStorage.setItem(pinKey(),JSON.stringify([...pins]))}catch{}
          updatePins();
        };
        title.append(star);
      }
      box.append(title);
      // Les couleurs sont rangées par nuance (rouge, orange, jaune… jusqu'au rose, puis les gris du clair au foncé),
      // après le choix « Naturel » ou « Origine ». Seul l'affichage change : chaque couleur garde son numéro.
      const hueOf = (hex) => {
        const n = parseInt(hex.slice(1, 7), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
        const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
        const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        // Les gris et les très pâles à la fin, du plus clair au plus foncé ; les autres par teinte (le rose juste
        // avant de reboucler sur le rouge), puis du clair au foncé.
        return s < 0.14 || (l > 0.9 && s < 0.5) ? 1000 + (1 - l) * 100 : Math.round(((h * 60 + 12) % 360) / 12) * 12 + (1 - l) * 10;
      };
      const order = items.map((item, index) => [item, index]);
      if (items.some((item) => item.color)) order.sort(([a, i], [b, j]) => (a.color ? hueOf(a.color) : -1) - (b.color ? hueOf(b.color) : -1) || i - j);
      order.forEach(([item, index]) => {
        const value = item.value ?? index;
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.look = key;
        button.dataset.value = String(value);
        button.title = item.label;
        button.setAttribute("aria-label", item.label);
        // Un objet retiré (les chapeaux d'Halloween) n'est plus proposé ; un objet de saison (le bonnet de Noël),
        // seulement pendant sa saison.
        if (item.gone) return;
        if (item.season) { button.dataset.season = item.season; button.hidden = Fete?.season() !== item.season; }
        if (item.color) button.style.setProperty("--swatch", item.color);
        else button.textContent = item.short || item.label;
        // Le dos ne porte qu'une chose : les ailes rangent le sac, montrer le sac range les ailes.
        const freed = key === "ai" && value ? { bs: 0 } : key === "bs" && value ? { ai: 0 } : null;
        if (desktop && key === "p") {
          const face = document.createElement("canvas");
          face.width = face.height = 120;
          portrait(face, { p: value, c: 0 }, "idle", 0);
          button.prepend(face);
        }
        button.addEventListener("click", () => wear({ ...model(), [key]: value, ...freed }));
        box.append(button);
      });
      page.append(box);
    };
    // Le perso d'abord (l'œuf ou un des persos dessinés), puis ce qu'il porte : tous prennent tout le reste.
    const Parts = window.WorldParts;
    const Gear = window.WorldGear;
    const Head = window.WorldHead;
    const paint =Parts ? Parts.PAINT.map((color) => (color.body ? { label: color.label, color: color.body } : { label: "Couleur naturelle", short: "Naturel" })) : [];
    const pages = [
      ["Perso", [["p", window.WorldPersos?.LIST || [], "PERSO"], ["c", Art.COLORS.map((color) => ({ label: color.label, color: color.body })), "COULEUR"]]],
      ["Yeux", [["e", Parts?.EYES || [], "YEUX"], ...(Parts?.EYE_SHAPES ? [["ef", Parts.EYE_SHAPES, "LEUR FORME"]] : []), ["ec", (Parts?.IRIS || []).map((color) => (color.body ? { label: color.label, color: color.body } : { label: "Couleur naturelle", short: "Naturel" })), "LEUR COULEUR"], ["l", [{ label: "Sans cils", short: "Sans" }, { label: "Avec cils", short: "Avec" }], "CILS"]]],
      ["Oreilles", [["o", Parts?.EARS || [], "OREILLES"], ["oc", paint, "LEUR COULEUR"]]],
      ["Nez", [["n", Parts?.NOSES || [], "NEZ OU MOUSTACHE"], ["nc", paint, "SA COULEUR"]]],
      ["Queue", [["q", Parts?.TAILS || [], "QUEUE"], ["qc", paint, "SA COULEUR"]]],
      ["Accessoires", [["a", Parts?.WEAR || [], "ACCESSOIRES"]]],
      // La tête (tete.js) : les cheveux posés sur le crâne de chaque perso, les sourcils, un détail à la bouche.
      ...(Head ? [
        ["Cheveux", [["hr", Head.HAIRS, "COIFFURE"], ["hc", Head.HAIR_COLORS, "LEUR COULEUR"]]],
        ["Sourcils", [["sb", Head.BROWS, "SOURCILS"], ["bc", Head.BROW_COLORS, "LEUR COULEUR"]]],
        ["Bouche", [["bo", Head.MOUTHS, "UN DÉTAIL"]]],
      ] : []),
      ["Chapeau", [["h", Art.HATS, "CHAPEAU"], ...(Art.HAT_COLORS ? [["hk", Art.HAT_COLORS, "SA COULEUR"]] : [])]],
      // Le sac à dos (c'est l'inventaire : on choisit de le montrer ou non), les ailes à la place, et ce qu'on porte
      // au cou (equipement.js).
      ...(Gear ? [
        ["Sac à dos", [["bs", Gear.SHOW, "SUR LE DOS"], ["b", Gear.PACKS, "COULEUR DU SAC"]]],
        ["Ailes", [["ai", Gear.WINGS, "AILES (À LA PLACE DU SAC)"]]],
        ["Cou", [["k", Gear.NECKS, "AU COU"], ["kc", Gear.NECK_COLORS, "SA COULEUR"]]],
      ] : []),
      // La danse se choisit au bouton Danser (à côté du tchat) ; « Danse » dans l'aperçu montre celle qu'on a choisie.
      // La couleur du pseudo, au-dessus du perso et dans le tchat (le petit téléphone des joueurs sur mobile la prend aussi).
      ["Pseudo", [["pc", Art.NAME_COLORS || [], "COULEUR DU PSEUDO"]]],
    ];
    // Le vestiaire d'hiver (habits.js) : son onglet n'apparaît qu'à Noël.
    const Wardrobe = window.WorldHabits?.WARDROBE;
    if (Wardrobe) pages.push(["Hiver", [["wh", Wardrobe.wh, "BONNET"], ["ws", Wardrobe.ws, "AU COU"], ["wg", Wardrobe.wg, "LUNETTES DE SKI"], ["wt", Wardrobe.wt, "LE HAUT"], ["wc", Wardrobe.wc, "COULEUR DE LA LAINE"]], "noel"]);
    const options = panel.querySelector(".monde-look-options");
    const tabs = document.createElement("div");
    tabs.className = "monde-look-tabs";
    tabs.setAttribute("role", "tablist");
    options.append(tabs);
    const show = (name) => {
      for (const tab of tabs.children) tab.setAttribute("aria-selected", String(tab.textContent === name));
      for (const page of options.querySelectorAll(".monde-look-page")) page.hidden = page.dataset.page !== name;
    };
    for (const [name, groups, season] of pages) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.textContent = name;
      if (season) { tab.dataset.season = season; tab.hidden = Fete?.season() !== season; }
      tab.addEventListener("click", () => show(name));
      tabs.append(tab);
      const page = document.createElement("div");
      page.className = "monde-look-page";
      page.dataset.page = name;
      page.setAttribute("role", "tabpanel");
      options.append(page);
      for (const [key, items, label] of groups) group(page, key, items, label);
    }
    show("Perso");
    // Les habits d'hiver pas encore gagnés : grisés, « à gagner sous un sapin » ; débloqués dès qu'on en gagne un.
    const Habits = window.WorldHabits;
    const lockWinter = () => {
      if (!Habits?.owns) return;
      for (const button of options.querySelectorAll("button[data-look]")) {
        const key = button.dataset.look;
        if (!Habits.LOCKS.includes(key)) continue;
        const value = Number(button.dataset.value);
        const locked = !Habits.owns(key, value);
        const label = Habits.WARDROBE[key][value]?.label || "";
        button.disabled = locked;
        button.classList.toggle("is-locked", locked);
        button.title = locked ? `${label} : à gagner sous un sapin` : label;
        button.setAttribute("aria-label", button.title);
      }
    };
    lockWinter();
    window.addEventListener("monde:habits", lockWinter);

    // La pose de l'aperçu.
    const poses = $("#mondeLookPoses");
    poses?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-pose]");
      if (!button) return;
      pose = button.dataset.pose;
      for (const other of poses.children) other.setAttribute("aria-pressed", String(other === button));
      if (desktop) portrait(preview, compare ? opened : model(), pose, performance.now());
    });

    // Au hasard : un choix dans chaque liste de l'année (le vestiaire de saison reste tel quel).
    $("#mondeLookRandom")?.addEventListener("click", () => {
      const look = { ...model() };
      for (const [, groups, season] of pages) {
        if (season) continue;
        for (const [key, items] of groups) {
          // La couleur du pseudo reste celle qu'on a choisie.
          if (key === "pc") continue;
          const choices = items.map((item, index) => item.value ?? index).filter((value, index) => !items[index].season && !items[index].gone);
          // Un peu de retenue : la moitié du temps, pas d'oreilles, de nez, de queue, d'accessoire ni de chapeau en plus.
          const plain = ["o", "n", "q", "a", "h", "hr", "sb", "bo", "ai", "ef"].includes(key) && Math.random() < 0.5;
          if (choices.length) look[key] = plain ? 0 : choices[Math.floor(Math.random() * choices.length)];
        }
      }
      if(desktop&&look.ai)look.bs=0;
      wear(look);
    });
    $("#mondeLookUndo")?.addEventListener("click", () => {
      if(!desktop){if(opened)wear(opened);return}
      if(!edits.length)return;
      fitting=edits.pop();
      if(compare)$("#kmBefore").click();
      render();
    });

    // Trois tenues rangées sur cet appareil : clic pour la mettre, ＋ pour y ranger le look du moment.
    const OUTFITS_KEY = "monde-tenues";
    let outfits = [null, null, null];
    try { const kept = JSON.parse(localStorage.getItem(OUTFITS_KEY) || "null"); if (Array.isArray(kept)) outfits = [0, 1, 2].map((i) => (kept[i] && typeof kept[i] === "object" ? kept[i] : null)); } catch {}
    const slots = $("#mondeLookSlots");
    const drawSlots = () => {
      if (!slots) return;
      slots.replaceChildren();
      outfits.forEach((look, index) => {
        const slot = document.createElement("div");
        slot.className = "monde-look-slot";
        const put = document.createElement("button");
        put.type = "button";
        put.className = "monde-look-slot-wear";
        if (look) {
          put.title = `Mettre la tenue ${index + 1}`;
          put.setAttribute("aria-label", put.title);
          const face = document.createElement("canvas");
          face.width = 120; face.height = 120;
          portrait(face, look, "idle", 0);
          put.append(face);
          put.addEventListener("click", () => wear(look));
        } else {
          put.disabled = true;
          put.textContent = "Vide";
        }
        const keep = document.createElement("button");
        keep.type = "button";
        keep.className = "monde-look-slot-keep";
        keep.textContent = "＋";
        keep.title = look ? `Remplacer la tenue ${index + 1} par ton look actuel` : `Ranger ton look actuel dans la tenue ${index + 1}`;
        keep.setAttribute("aria-label", keep.title);
        keep.addEventListener("click", () => {
          outfits[index] = { ...model() };
          try { localStorage.setItem(OUTFITS_KEY, JSON.stringify(outfits)); } catch {}
          drawSlots();
          flash(`Tenue ${index + 1} rangée.`, 1800);
        });
        slot.append(put, keep);
        slots.append(slot);
      });
    };

    if (desktop) {
      $("#mondeLookTitle").textContent = "La cabine d’essayage";
      poses.insertAdjacentHTML("beforeend", '<button type="button" data-pose="back" aria-pressed="false">Dos</button>');
      const controls = document.createElement("div");
      controls.className = "km-fitting";
      controls.innerHTML = '<button class="monde-button" type="button" id="kmBefore" aria-pressed="false">Comparer</button><button type="button" class="monde-primary" id="kmWear">Porter cette tenue</button>';
      $("#mondeLookClose").before(controls);
      const restore=document.createElement("button");
      restore.className="monde-button";restore.type="button";restore.textContent="Tout rétablir";
      restore.id="kmResetLook";restore.onclick=()=>wear(opened);controls.prepend(restore);
      $("#mondeLookUndo").title="Annuler le dernier changement";
      const before = $("#kmBefore");
      before.onclick = () => {
        compare = !compare;
        before.setAttribute("aria-pressed",String(compare));
        before.textContent = compare ? "Revoir l’essai" : "Comparer";
        render();
      };
      $("#kmWear").onclick = () => {
        wear(model(), true);
        panel.hidden = true;
      };
      const tools = document.createElement("div");
      tools.className = "km-look-tools";
      tools.innerHTML = '<label>Fond <select aria-label="Fond de la cabine"><option value="stage">Scène</option><option value="place">Kafville</option><option value="plage">La Plage</option><option value="noel">Noël</option></select></label>';
      preview.before(tools);
      // Seul le mannequin tourne. Un glissement ou les deux flèches parcourent
      // les trois angles dessinés, sans toucher à la direction en jeu.
      const turntable = document.createElement("div");
      turntable.className = "km-turntable";
      preview.before(turntable);
      turntable.append(preview);
      const turn = step => {
        const angle = pose === "back" ? 1 : orientation < 0 ? 0 : 2;
        const next = (angle + step + 3) % 3;
        if (next !== 1) orientation = next === 0 ? -1 : 1;
        const nextPose = next === 1 ? "back" : pose === "back" ? "idle" : pose;
        poses.querySelector('[data-pose="' + nextPose + '"]').click();
        render();
      };
      for (const step of [-1, 1]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "km-rotate";
        button.textContent = step < 0 ? "↶" : "↷";
        button.title = "Tourner vers la " + (step < 0 ? "gauche" : "droite");
        button.setAttribute("aria-label", button.title);
        button.onclick = () => turn(step);
        turntable.append(button);
      }
      preview.title = "Fais glisser pour tourner";
      let turnDrag = null;
      preview.addEventListener("pointerdown", event => {
        if (event.button !== 0 || !event.isPrimary) return;
        preview.setPointerCapture(event.pointerId);
        turnDrag = { id: event.pointerId, x: event.clientX };
      });
      preview.addEventListener("pointermove", event => {
        if (turnDrag?.id !== event.pointerId || Math.abs(event.clientX - turnDrag.x) < 44) return;
        turn(Math.sign(event.clientX - turnDrag.x));
        turnDrag.x = event.clientX;
      });
      preview.addEventListener("lostpointercapture", () => { turnDrag = null; });
      const bg = tools.querySelector("select");
      bg.onchange = () => { preview.dataset.backdrop = bg.value; };
      const search = document.createElement("input");
      search.type = "search";
      search.placeholder = "Filtrer la catégorie…";
      search.setAttribute("aria-label","Filtrer les articles de la catégorie");
      search.className = "km-filter";
      tools.append(search);
      const only=document.createElement("button");
      only.className="km-only";only.type="button";only.textContent="★";
      only.title="Voir les favoris de la catégorie";only.setAttribute("aria-label",only.title);
      only.setAttribute("aria-pressed","false");
      tools.append(only);
      only.onclick=()=>{only.setAttribute("aria-pressed",String(only.getAttribute("aria-pressed")!=="true"));filter()};
      const filter = () => {
        const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
        const q = normalize(search.value.trim());
        const pinned=only.getAttribute("aria-pressed")==="true";
        for (const item of options.querySelectorAll("[data-look]")) item.classList.toggle("km-miss", (pinned&&!pins.has(pinId(item)))||!!q && !normalize(item.getAttribute("aria-label")).includes(q));
        for (const group of options.querySelectorAll(".monde-look-group")) group.classList.toggle("km-miss", !group.querySelector("button[data-look]:not(.km-miss):not([hidden])"));
        panel.classList.toggle("km-no-items",!options.querySelector(".monde-look-page:not([hidden]) .monde-look-group:not(.km-miss)"));
      };
      search.addEventListener("input",filter);
      search.addEventListener("keydown",event => { if (event.key !== "Escape") event.stopPropagation(); });
      tabs.addEventListener("click",()=>{search.value="";filter()});
    }
    const open = () => {
      panel.hidden = false;
      opened = { ...world.look };
      if (desktop) {
        fitting = { ...opened };
        edits.length=0;lockWinter();
        try{pins=new Set(JSON.parse(localStorage.getItem(pinKey())||"[]"))}catch{pins=new Set()}
        panel.querySelector(".km-only").setAttribute("aria-pressed","false");
        panel.classList.remove("km-no-items");
        if(tabs.querySelector('[aria-selected=true][data-season]')?.dataset.season!==Fete?.season()&&tabs.querySelector('[aria-selected=true][data-season]'))show("Perso");
        compare = false;
        $("#kmBefore").textContent = "Comparer";
        $("#kmBefore").setAttribute("aria-pressed","false");
        const search = panel.querySelector(".km-filter");
        search.value = "";
        panel.querySelectorAll(".km-miss").forEach(item => item.classList.remove("km-miss"));
        const bg = panel.querySelector(".km-look-tools select");
        bg.value = Fete?.season() === "noel" ? "noel" : "stage";
        bg.onchange();
      }
      drawSlots();
      render();
    };
    $("#mondeLookOpen").addEventListener("click", () => { if (panel.hidden) open(); else panel.hidden = true; });
    $("#mondeLookClose").addEventListener("click", () => { panel.hidden = true; });
    // Seul le personnage bouge, pas les centaines de boutons de la cabine.
    setInterval(() => {
      if (!panel.hidden && !document.hidden) portrait(preview, compare ? opened : model(), pose, performance.now());
    }, 1000 / 30);
  }

  // Clic droit sur la scène : la roue des expressions (comme E), sans le menu du navigateur.
  canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    toggleWheel();
  });

  // Clic sur quelqu'un : sa fiche (ignorer, retirer pour un admin).
  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;
    // Jusqu'en haut de la tête (les persos dessinés peuvent être plus grands que l'œuf).
    // Au doigt, sur un petit écran, un perso fait 15 px de large : on vise large (26 px à l'écran au moins), pseudo compris.
    const reach = Math.max(32, TOUCH ? 26 / world.scale : 0);
    const above = TOUCH ? 30 : 8;
    const hit = people().filter((person) => !person.isMe && Math.abs(person.body.x - x) < reach && y < person.body.y + 6 && y > person.body.y - Math.max(72, (window.WorldPersos?.height(person) || 0) + above))
      .sort((left, right) => Math.abs(left.body.x - x) - Math.abs(right.body.x - x))[0];
    // Un clic sur le comptoir ou le barman, quand on est au bar : la carte.
    const bar = world.map?.bar;
    if (!hit && bar && atBar(world.me) && x >= bar.x1 && y > bar.top - 160 && y < bar.top + 30) { openCard(null); openBar(); return; }
    openCard(hit || null);
  });

  // Le portrait reprend la tenue du joueur sans modifier son animation dans le monde.
  function wardrobePortrait(avatar, person) {
    const portrait = document.createElement("canvas");
    portrait.width = portrait.height = 160;
    portrait.style.cssText = "width:100%;height:100%;min-width:0;min-height:0";
    portrait.setAttribute("aria-label", "Tenue de " + person.name);
    const c = portrait.getContext("2d");
    const reduced = {matches: window.kafMotionReduced ?? matchMedia("(prefers-reduced-motion: reduce)").matches};
    const model = character({ id: person.id, name: "", look: {...person.look} }, { x: 0, y: 0 });
    model.body.ground = {};
    let last = 0;
    function paint(now) {
      const current = world.me?.id === person.id ? world.me : world.people.get(person.id);
      if (!current || !portrait.isConnected || world.selected !== person.id || $("#mondeCard").hidden) return;
      if (!document.hidden && (!last || now - last >= 65)) {
        Object.assign(model.look, current.look);
        model.body.dance = !reduced.matches && current.body.dance;
        model.anim = {...current.anim, turn: 1, impulse: null};
        const zoom = Math.min(2.4, 119 / (window.WorldPersos?.height(model) || 60));
        c.setTransform(1,0,0,1,0,0);
        c.clearRect(0,0,160,160);
        c.save();
        c.setTransform(zoom,0,0,zoom,80,140);
        Art.drawCharacter(c,model,0,0,now);
        c.restore();
        last = now;
      }
      if (!reduced.matches) requestAnimationFrame(paint);
    }
    avatar.replaceChildren(portrait);
    requestAnimationFrame(paint);
  }

  function buildGroup() {
    const nearby = (person) => {
      const me = world.me;
      return Boolean(me?.body && person?.body && !person.isMe && person.id !== me.id &&
        !person.mob && !person.vanish && !person.look?.dd && !world.muted.has(person.id) &&
        Math.abs(person.body.x - me.body.x) <= 360 && Math.abs(person.body.y - me.body.y) <= 135);
    };
    const position = (id) => {
      const person = id === world.me?.id ? world.me : world.people.get(id);
      if (!person?.body || (!person.isMe && id !== world.me?.id && !nearby(person))) return null;
      return {
        id, x: person.body.x + (person.offsetX || 0), y: person.body.y + (person.offsetY || 0), facing: person.body.d || 1,
        height: (window.WorldPersos?.height(person) || 60) * (person.depthScale || 1),
        color: (Art.COLORS[person.look?.c] || Art.COLORS[0]).body,
      };
    };
    group = window.WorldGroupe.mount({
      now: () => Date.now() + world.clockOffset,
      me: () => world.me?.id,
      near: (id) => nearby(world.people.get(id)),
      people: () => [...world.people.values()].filter(nearby).sort((a, b) => Math.abs(a.body.x - world.me.body.x) - Math.abs(b.body.x - world.me.body.x)),
      name: (id) => world.people.get(id)?.name || "Joueur",
      token: () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(36).padStart(7, "0")).join("-"),
      available: () => Boolean(world.online && world.me && !document.hidden && !world.leaving && !window.kafappDnd?.get()),
      send,
      flash,
      position,
      contact: ([a, b]) => Boolean(a && b && Math.abs(a.x - b.x) <= 115 && Math.abs(a.y - b.y) <= 35),
      photo: (session, leave) => {
        world.keys = 0;
        window.WorldSouvenir?.group?.({ at: session.startAt - world.clockOffset, ids: session.members, leave });
      },
      cancelPhoto: () => window.WorldSouvenir?.cancelGroup?.(),
      isDancing: () => window.WorldPoses.dancing(),
      finishDance: () => window.WorldPoses.stop(),
      play(session) {
        if (session.mode === "ola" || session.mode === "bravo") gesture(session.mode === "ola" ? 0 : 3, null, false);
        else if (session.mode === "concert") {
          if (world.me) world.me.emote = held(world.me, 8, performance.now());
        } else if (session.mode !== "poignee") window.WorldPoses.dance();
      },
      note(id, number) {
        const seat = position(id);
        if (!seat) return;
        const melody = [60, 64, 67, 71, 74, 76];
        Sound?.studioPiano?.(melody[number], seat.x, seat.y);
      },
    });
  }

  // Les deux joueurs choisissent leur place. Aucun déplacement automatique.
  let pendingDuo = null, scheduledDuo = null, duoCooldown = 0;
  function canSitTogether(other) {
    const a = world.me?.body, b = other?.body;
    if (!a?.ground?.seat || !b?.ground?.seat || world.map.still) return false;
    const dx = Math.abs(a.x-b.x);
    return dx >= 20 && dx <= 100 && Math.abs(a.y-b.y) < 30 &&
      !a.swim && !b.swim && !a.climb && !b.climb && Math.abs(a.vx)<20 && Math.abs(b.vx)<20;
  }
  function askDuo(person, kind) {
    const now = performance.now();
    if (window.kafappDnd?.get()) return flash("Désactive le mode tranquille pour recevoir la réponse.");
    if (now < duoCooldown || pendingDuo?.until > now || scheduledDuo) return flash("Une invitation à la fois.");
    if (!world.online || world.muted.has(person.id) || world.people.get(person.id)!==person) return;
    if (kind==="seat" && !canSitTogether(person)) return flash("Placez-vous côte à côte sur des sièges libres.");
    if (kind==="photo" && Math.abs(person.body.x-world.me.body.x)>260) return flash("Rapprochez-vous pour la photo.");
    if (send({t:"duo",to:person.id,kind})) {
      pendingDuo={person,kind,until:now+8500};
      duoCooldown=now+6500;
      openCard(null);
      flash("Invitation envoyée à "+person.name);
    }
  }
  function receiveDuo(msg) {
    const person=world.people.get(msg.id), now=performance.now();
    if (!desktop || !person || person.isMe || document.hidden || world.muted.has(msg.id) ||
        world.leaving || window.kafappDnd?.get() || scheduledDuo) return;
    if (msg.t==="duo-ready") {
      if (pendingDuo?.person!==person || pendingDuo.kind!==msg.kind || pendingDuo.until<now) return;
      scheduledDuo={...pendingDuo,at:msg.at};
      pendingDuo=null;
      flash(msg.kind==="seat" ? "On s’assoit ensemble !" : "Souriez !",950);
      return;
    }
    if (pendingDuo?.until>now || !["photo","seat"].includes(msg.kind)) return;
    window.WorldMotion?.invite(person,msg.kind,()=>{
      if (world.people.get(msg.id)!==person || world.muted.has(msg.id) || world.leaving ||
          pendingDuo?.until>performance.now() || scheduledDuo || !world.online) return;
      if (msg.kind==="seat" && !canSitTogether(person)) return flash("Il faut deux places côte à côte.");
      if (send({t:"duo",reply:true,to:msg.id,kind:msg.kind,at:msg.at}))
        pendingDuo={person,kind:msg.kind,until:performance.now()+3500};
    });
  }
  function playDuo(t) {
    const action=scheduledDuo;
    if (!action || t*1000<action.at) return;
    scheduledDuo=null;
    const p=action.person;
    if (document.hidden || world.leaving || !world.online || world.people.get(p.id)!==p ||
        world.muted.has(p.id) || t*1000-action.at>700) return;
    if (action.kind==="photo") {
      emote(0);
      window.WorldSouvenir?.duo(action.at + 850 - world.clockOffset);
    } else if (canSitTogether(p) && !world.me.body.sit && !world.keys) {
      world.me.body.k |= KEY.down;
    }
  }

  function openCard(person) {
    const card = $("#mondeCard");
    world.selected = person?.id || "";
    clearInterval(world.cardTick);
    if (!person) { card.hidden = true; return; }
    $("#mondeCardName").textContent = person.name;
    // L'XP, et la place au classement du Kafmonde quand il est dans le top 50 (lue après coup, sans bloquer la fiche).
    const level = $("#mondeCardLevel");
    level.textContent = `${Hud.format(person.xp || 0)} XP`;
    Hud.rankOf?.(person.id).then(({ rank }) => {
      const medal = ["", "🥇 ", "🥈 ", "🥉 "][rank] || "";
      if (rank && world.selected === person.id) level.textContent = `${Hud.format(person.xp || 0)} XP · ${medal}${rank === 1 ? "1er" : `${rank}e`} du Kafmonde`;
    }).catch(() => {});
    // Ce qu'il fait là, tout de suite : la danse, le verre, assis, en dodo.
    const doing = $("#mondeCardDoing");
    // L'étiquette est déclarative, au même titre que les autres statuts.
    const ribbon = $("#mondeCardTitle");
    const updateTitle = p => {
      const title = desktop && p.status?.startsWith("✦ ") ? p.status : "";
      if (title !== ribbon.textContent) ribbon.textContent = title;
      ribbon.hidden = !title;
    };
    updateTitle(person);
    doing.textContent = cardDoing(person);
    doing.hidden = !doing.textContent;
    // Tant que sa fiche est ouverte, la ligne suit ce qu'il fait (il se met à danser, il finit son verre…).
    clearInterval(world.cardTick);
    world.cardTick = setInterval(() => {
      const live = world.people.get(person.id);
      if (card.hidden || world.selected !== person.id || !live) { clearInterval(world.cardTick); return; }
      const text = cardDoing(live);
      updateTitle(live);
      const danceJoin = desktop && $("#mondeCardDance");
      if (danceJoin) danceJoin.hidden = !live.body.dance || live.isMe;
      if (text !== doing.textContent) { doing.textContent = text; doing.hidden = !text; }
    }, 400);
    if (desktop) {
      let join = $("#mondeCardDance");
      if (!join) {
        join = document.createElement("button");
        join.id = "mondeCardDance";
        join.type = "button";
        join.className = "monde-button";
        join.textContent = "Rejoindre la danse";
        $("#mondeCardGestes").after(join);
      }
      for (const [kind,label] of [["photo","Poser ensemble"],["seat","S’asseoir ensemble"]]) {
        const id = "kafDuo"+kind;
        let btn = document.getElementById(id);
        if (!btn) {
          btn=document.createElement("button");
          btn.id=id; btn.className="monde-button"; btn.type="button";
          btn.textContent=label; join.after(btn);
        }
        btn.hidden=person.isMe || !world.online || (kind==="seat" && !world.map.surfaces?.some(s=>s.seat));
        btn.onclick=()=>askDuo(person,kind);
      }
      let gather = $("#mondeCardGroupe");
      if (!gather && group) {
        gather = document.createElement("button");
        gather.id = "mondeCardGroupe";
        gather.type = "button";
        gather.className = "monde-button";
        gather.textContent = "Former un groupe";
        join.after(gather);
      }
      if (gather) {
        gather.hidden = person.isMe || !world.online;
        gather.onclick = () => { openCard(null); group.open("photo", person.id); };
      }
      join.hidden = !person.body.dance || person.isMe;
      join.onclick = () => {
        if (person.body.dance && world.people.has(person.id)) window.WorldPoses.dance(person.look?.dn | 0);
        openCard(null);
      };
    }
    const cheers = $("#mondeCardTchin");
    cheers.hidden = !(holding(world.me) && holding(person));
    cheers.onclick = () => { tchin(person); openCard(null); };
    // Offrir un verre : dans un lieu qui a un bar, à quelqu'un qui n'en a pas déjà un en main.
    const gift = $("#mondeCardGift");
    gift.hidden = !(world.map?.bar && Hud.state.ready && !person.isMe);
    gift.disabled = holding(person);
    gift.textContent = holding(person) ? "A déjà les mains prises" : Bar.counter(world.map?.bar?.menu).offer;
    gift.onclick = () => { openCard(null); Bar.open({ to: { id: person.id, name: person.name }, menu: world.map?.bar?.menu }); };
    const avatar = $("#mondeCardAvatar");
    avatar.replaceChildren();
    $("#mondeCardProgress")?.remove();
    $("#mondeCardOutfit")?.remove();
    if (desktop && person.look) {
      wardrobePortrait(avatar, person);
      // L'XP reste le score serveur. Ce repère visuel ne donne aucun droit ni gain.
      const xp = Math.max(0, Math.floor(person.xp || 0));
      const next = xp - xp % 1000 + 1000;
      const meter = document.createElement("progress");
      meter.max = 1000;
      meter.value = xp % 1000;
      meter.style.cssText = "display:block;width:120px;height:7px;accent-color:#ffc85c";
      meter.title = "Prochain palier · " + Hud.format(next) + " XP";
      meter.setAttribute("aria-label",meter.title);
      meter.id = "mondeCardProgress";
      level.after(meter);
      const details = document.createElement("div");
      details.id = "mondeCardOutfit";
      details.className = "kaf-card-details";
      details.setAttribute("aria-label", "Tenue actuelle");
      const labels = [
        window.WorldPersos?.LIST.find(item => item.value === (person.look.p || 0))?.label,
        Art.COLORS[person.look.c]?.label,
        person.look.h && Art.HATS[person.look.h]?.label,
      ];
      if (Fete?.season() === "noel") {
        for (const key of ["wh", "ws", "wg", "wt"]) {
          const id = person.look[key];
          const item = id && window.WorldHabits?.WARDROBE?.[key]?.[id];
          if (item?.label || item?.name) labels.push(item.label || item.name);
        }
      }
      for (const label of labels.filter(Boolean)) {
        const detail = document.createElement("span");
        detail.textContent = label;
        details.append(detail);
      }
      if (details.children.length) meter.after(details);
    } else if (person.avatar) {
      const image = document.createElement("img");
      image.src = person.avatar;
      image.alt = "";
      image.addEventListener("error", () => { avatar.textContent = person.name.charAt(0).toUpperCase(); });
      avatar.append(image);
    } else avatar.textContent = person.name.charAt(0).toUpperCase();
    // Chuchoter, et devenir amis (il faut être au même endroit pour le demander).
    const whisper = $("#mondeCardWhisper");
    whisper.hidden = !Amis || person.isMe;
    whisper.onclick = () => { openCard(null); Amis.whisperTo(person); };
    // Dans l'appli : envoyer son perso se promener sur le bureau de l'autre (appli.js, s'il a l'appli réduite).
    let visit = $("#mondeCardVisit");
    if (!visit && window.kafappVisit) {
      visit = whisper.cloneNode(false);
      visit.id = "mondeCardVisit";
      visit.textContent = "🚶 Envoyer mon perso sur son bureau";
      whisper.after(visit);
    }
    if (visit) {
      visit.hidden = person.isMe;
      visit.onclick = () => { openCard(null); window.kafappVisit.send(person); };
    }
    const friend = $("#mondeCardFriend");
    const relation = Amis?.relation(person.id) || "";
    friend.hidden = !Amis || person.isMe;
    friend.disabled = relation === "friend" || relation === "sent";
    friend.textContent = { friend: "Dans tes amis ✓", sent: "Demande envoyée", asking: "Accepter sa demande d'ami" }[relation] || "Ajouter en ami";
    friend.onclick = () => Amis.ask(person);
    const mute = $("#mondeCardMute");
    mute.textContent = world.muted.has(person.id) ? "Ne plus ignorer" : "Ignorer";
    mute.onclick = () => {
      if (world.muted.has(person.id)) world.muted.delete(person.id);
      else { world.muted.add(person.id); person.bubbles = []; }
      Chat.mute(world.muted);
      openCard(person);
    };
    const gestes = $("#mondeCardGestes");
    gestes.replaceChildren();
    gestes.hidden = !Gestes || person.isMe;
    Gestes?.LIST.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.short;
      button.title = `${item.label} à ${person.name}`;
      button.setAttribute("aria-label", button.title);
      button.addEventListener("click", () => gesture(index, person));
      gestes.append(button);
    });
    // Défier au morpion ou au chifoumi : quelqu'un du même lieu, une partie à la fois.
    $("#mondeCardDuel").hidden = !Duels || person.isMe || !world.online;
    for (const [id, game] of [["#mondeCardMorpion", "morpion"], ["#mondeCardChifoumi", "chifoumi"]]) {
      const button = $(id);
      button.disabled = Boolean(Duels?.busy());
      button.title = button.disabled ? "Finis d'abord ta partie" : `Défier ${person.name}`;
      button.onclick = () => { openCard(null); Duels.challenge(person, game); };
    }
    const kick = $("#mondeCardKick");
    kick.hidden = !world.admin;
    kick.onclick = () => { send({ t: "kick", id: person.id }); openCard(null); };
    card.hidden = false;
  }
  $("#mondeCardClose").addEventListener("click", () => openCard(null));
  function cardDoing(person) {
    const label = window.WorldPersos?.DANCES?.[person.look?.dn | 0]?.label;
    if (person.body?.dance) return label ? `Danse : ${label.toLowerCase()}` : "Danse";
    if ((person.anim?.asleep || 0) > 0.5) return "En dodo";
    if (holding(person)) return "Un verre à la main";
    if (person.body?.sit) return "Assis";
    return desktop && !person.status?.startsWith("✦ ") ? person.status || "" : "";
  }

  // Aide : affichée à la première visite, puis via le bouton « ? ».
  const HELP_KEY = "monde-help-seen";
  const TOUR_KEY = "monde-tuto-v1";
  // Le tuto remplace l'ancienne aide d'arrivée : tout le monde le voit une fois, anciens compris.
  function startTour() {
    if (!window.WorldTour) { $("#mondeHelp").hidden = false; return; }
    window.WorldTour.start({
      // De quoi suivre le joueur : mon perso, où il est à l'écran (pour l'entourer), combien de messages envoyés.
      game: {
        me: () => world.me,
        said: () => world.said || 0,
        rect: () => {
          const me = world.me;
          if (!me) return null;
          const box = canvas.getBoundingClientRect();
          const sx = box.width / W, sy = box.height / H;
          const tall = Math.max(60, window.WorldPersos?.height(me) || 0) + 20;
          return { left: box.left + (me.body.x - 26) * sx, top: box.top + (me.body.y - tall) * sy, width: 52 * sx, height: (tall + 6) * sy };
        },
      },
      onDone: () => {
        try { localStorage.setItem(TOUR_KEY, "1"); localStorage.setItem(HELP_KEY, "1"); } catch {}
        canvas.focus?.();
      },
    });
  }
  // Le carnet : ouvert, il dit aussi ce qu'il y a à faire dans le lieu où l'on est (map.tips).
  function toggleHelp(open) {
    const help = $("#mondeHelp");
    const show = open ?? help.hidden;
    if (show) {
      const tips = world.map?.tips || [];
      const title = $("#mondeHelpHereTitle");
      const here = $("#mondeHelpHereList");
      if (title && here) {
        title.hidden = here.hidden = !tips.length;
        title.textContent = `Ici : ${world.map?.name || ""}`;
        here.replaceChildren(...tips.map((tip) => Object.assign(document.createElement("li"), { textContent: tip })));
      }
    }
    help.hidden = !show;
  }
  function buildHelp() {
    const help = $("#mondeHelp");
    const close = () => {
      help.hidden = true;
      try { localStorage.setItem(HELP_KEY, "1"); } catch {}
      canvas.focus?.();
    };
    $("#mondeHelpOpen").addEventListener("click", () => toggleHelp());
    $("#mondeHelpClose").addEventListener("click", close);
    $("#mondeHelpTour").addEventListener("click", () => { help.hidden = true; startTour(); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") { close(); $("#mondeLook").hidden = true; openCard(null); } });
    let seen = false;
    try { seen = localStorage.getItem(TOUR_KEY) === "1"; } catch {}
    help.hidden = true;
    // Un instant après l'arrivée, le temps que le monde s'affiche.
    if (!seen) setTimeout(startTour, 700);
  }

  // Son : volume du monde, volume d'Immigré FM, coupure.
  // Bouton ⟳ : recharge le jeu sans perdre sa place (gardée au pagehide), pour prendre une mise à jour sans tout fermer.
  // Une nouvelle version en ligne (la page du jeu, statique, elle ne coûte rien au serveur du jeu, cite un script ou un
  // style ?v= que celle-ci n'a pas) s'affiche en grand, puis le jeu s'actualise tout seul : sur le site comme dans
  // l'appli Windows, tout le monde passe à la nouvelle version. On regarde toutes les 2 minutes, en revenant sur
  // l'onglet et en changeant de lieu.
  const UPDATE_WAIT = 10;
  const UPDATE_KEY = "monde-maj";
  let checkVersion = () => {};
  function reloadGame(bust = false) {
    // Sans ?carte= : on revient là où on était, pas sur la carte du lien. ?maj= force une page neuve.
    const url = new URL(location.href);
    url.searchParams.delete("maj");
    if (bust) url.searchParams.set("maj", Date.now().toString(36));
    if (bust || url.searchParams.has("carte")) { url.searchParams.delete("carte"); location.replace(url); }
    else location.reload();
  }
  // Le ?maj= a fait son travail : on le retire de l'adresse.
  if (new URL(location.href).searchParams.has("maj")) {
    const url = new URL(location.href);
    url.searchParams.delete("maj");
    history.replaceState(history.state, "", url);
  }
  // Toute nouvelle version s'annonce en grand. Si l'actualisation a ramené l'ancienne page (le CDN n'avait pas
  // encore suivi), on retente en contournant le cache ; au troisième essai pour la même version, on attend
  // 3 minutes avant de réessayer, pour ne jamais recharger en boucle.
  function announceUpdate(version) {
    let tried = { version: "", count: 0, at: 0 };
    try { tried = JSON.parse(sessionStorage.getItem(UPDATE_KEY)) || tried; } catch {}
    const again = tried.version === version ? tried.count : 0;
    if (again >= 2 && Date.now() - tried.at < 3 * 60000) return false;
    const screen = $("#mondeUpdate");
    const count = $("#mondeUpdateCount");
    let left = UPDATE_WAIT;
    const go = () => {
      clearInterval(timer);
      try { sessionStorage.setItem(UPDATE_KEY, JSON.stringify({ version, count: again >= 2 ? 1 : again + 1, at: Date.now() })); } catch {}
      reloadGame(again > 0);
    };
    const tick = () => { count.textContent = String(Math.max(left, 0)); if (left-- <= 0) go(); };
    const timer = setInterval(tick, 1000);
    tick();
    screen.hidden = false;
    $("#mondeUpdateNow").addEventListener("click", go, { once: true });
    $("#mondeUpdateNow").focus();
    return true;
  }
  function buildRefresh() {
    const button = $("#mondeRefresh");
    if (!button) return;
    const loaded = new Set([...document.querySelectorAll("script[src], link[href]")].map((element) => element.getAttribute("src") || element.getAttribute("href")));
    let checkedAt = 0, fresh = false;
    const check = async () => {
      if (fresh || document.hidden || Date.now() - checkedAt < 60000) return;
      checkedAt = Date.now();
      try {
        const page = await (await fetch(location.pathname, { cache: "no-store" })).text();
        const cited = [...page.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)].map((match) => match[1]);
        if (!cited.length || cited.every((url) => loaded.has(url))) return;
        button.classList.add("is-new");
        button.title = "Nouvelle version du Kafmonde : actualiser";
        fresh = announceUpdate(cited.join(" "));
      } catch {}
    };
    checkVersion = check;
    setInterval(check, 2 * 60000);
    document.addEventListener("visibilitychange", check);
    button.addEventListener("click", () => {
      button.classList.add("is-spinning");
      reloadGame();
    });
  }

  // L'appli Windows du Kafmonde (dossier kafmonde-app, Releases GitHub) : proposée sur un ordinateur Windows,
  // pas sur téléphone ni dans l'appli elle-même (Electron).
  function buildAppli() {
    const open = $("#mondeAppliOpen"), panel = $("#mondeAppli");
    const agent = navigator.userAgent;
    if (!open || !panel || !/Windows/.test(agent) || /Electron/.test(agent) || matchMedia("(pointer: coarse)").matches) return;
    open.hidden = false;
    $("#mondeHelpAppli").hidden = false;
    const show = (on) => { panel.hidden = !on; open.setAttribute("aria-expanded", String(on)); };
    open.addEventListener("click", () => show(panel.hidden));
    document.addEventListener("pointerdown", (event) => { if (!panel.hidden && !panel.contains(event.target) && !open.contains(event.target)) show(false); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") show(false); });
  }

  function buildSound() {
    const panel = $("#mondeSound");
    const open = $("#mondeSoundOpen");
    const volume = $("#mondeSoundVolume");
    const value = $("#mondeSoundValue");
    const mute = $("#mondeSoundMute");
    const radio = $("#mondeSoundRadio");
    const radioValue = $("#mondeSoundRadioValue");
    const board = $("#mondeSoundBoard");
    const boardValue = $("#mondeSoundBoardValue");
    const alerts = $("#mondeSoundAlerts");
    if (!Sound) { open.hidden = true; return; }
    const render = () => {
      const { settings } = Sound;
      volume.value = String(Math.round(settings.volume * 100));
      value.textContent = volume.value;
      radio.value = String(Math.round(settings.radioVolume * 100));
      radioValue.textContent = radio.value;
      board.value = String(Math.round(settings.boardVolume * 100));
      boardValue.textContent = board.value;
      alerts.checked = settings.alerts;
      mute.textContent = settings.muted ? "Remettre le son" : settings.alerts ? "Couper le son (sauf les messages)" : "Couper le son";
      open.dataset.muted = String(settings.muted || settings.volume === 0);
    };
    open.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      open.setAttribute("aria-expanded", String(!panel.hidden));
    });
    volume.addEventListener("input", () => {
      Sound.setVolume(Number(volume.value) / 100);
      if (Sound.settings.muted) Sound.setMuted(false);
      render();
    });
    volume.addEventListener("change", () => Sound.play("blip"));
    mute.addEventListener("click", () => { Sound.setMuted(!Sound.settings.muted); window.WorldScreen?.refresh(); render(); });
    radio.addEventListener("input", () => { Sound.setRadioVolume(Number(radio.value) / 100); window.WorldScreen?.refresh(); render(); });
    board.addEventListener("input", () => { Sound.setBoardVolume(Number(board.value) / 100); render(); });
    alerts.addEventListener("change", () => { Sound.setAlerts(alerts.checked); if (alerts.checked) Sound.play("chime"); render(); });
    // Un aperçu (pour soi seul) en lâchant le curseur.
    board.addEventListener("change", () => { if (Board) Sound.sample?.(Board.SOUNDS[0].files); });
    // Tant que le navigateur bloque le son (pas encore de clic ni de touche), le bouton le signale.
    Sound.onLock?.((locked) => {
      open.dataset.locked = String(locked);
      open.title = locked ? "Le son démarre dès ton premier clic ou ta première touche" : "Son";
    });
    document.addEventListener("pointerdown", (event) => {
      if (!panel.hidden && !panel.contains(event.target) && !open.contains(event.target)) {
        panel.hidden = true;
        open.setAttribute("aria-expanded", "false");
      }
    });
    // Échap le ferme, comme les autres panneaux (en 3D aussi : armagare.js renvoie la touche à la page).
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || panel.hidden) return;
      if (panel.contains(document.activeElement)) open.focus();
      panel.hidden = true;
      open.setAttribute("aria-expanded", "false");
    });
    render();
  }

  // Connexion (case à cocher du panneau son) : l'aller-retour jusqu'au serveur du jeu, mesuré toutes les 5 s,
  // et le temps qu'a pris l'arrivée dans le lieu (ticket du site, ouverture, accueil). Pour voir d'où vient
  // un retard : un ping bas mais une arrivée lente, c'est le site ou l'ouverture, pas la ligne.
  const Net = (() => {
    const KEY = "monde-connexion";
    let shown = false, ms = 0, joinAt = 0, joinMs = 0, timer = 0;
    const badge = () => $("#mondeNet");
    const render = () => {
      const el = badge();
      if (!el) return;
      el.hidden = !shown;
      if (!shown) return;
      el.dataset.tone = !ms ? "wait" : ms < 150 ? "good" : ms < 400 ? "slow" : "bad";
      const join = joinMs ? ` · arrivée ${(joinMs / 1000).toFixed(1).replace(".", ",")} s` : "";
      el.textContent = `${ms ? `Ping ${ms} ms` : "Ping…"}${join}`;
      el.title = "Aller-retour jusqu'au serveur du jeu, et temps de la dernière arrivée dans un lieu";
    };
    const measure = () => { if (!document.hidden) world.connection?.ping?.(); };
    function show(on) {
      shown = on;
      try { localStorage.setItem(KEY, on ? "1" : "0"); } catch {}
      clearInterval(timer);
      if (on) { measure(); timer = setInterval(measure, 5000); }
      render();
    }
    function build() {
      const box = $("#mondeNetShow");
      let saved = false;
      try { saved = localStorage.getItem(KEY) === "1"; } catch {}
      if (box) { box.checked = saved; box.addEventListener("change", () => show(box.checked)); }
      show(saved);
    }
    return {
      build,
      ping(value) { ms = value; render(); },
      joining(at) { joinAt = at; },
      joined() { if (joinAt) { joinMs = performance.now() - joinAt; joinAt = 0; render(); if (shown) setTimeout(measure, 300); } },
    };
  })();

  // Ouvert dans un cadre (app ou hub) : le bouton retour ferme le cadre au lieu de naviguer.
  $("#mondeBack").addEventListener("click", (event) => {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage("immigre-game-close", location.origin);
  });

  // ---------- Démarrage ----------

  async function start() {
    if (!window.ImmigreOnline) return setStatus("off", "Le mode en ligne n'est pas disponible.");
    setStatus("connecting");
    await Maps.ready;
    // Ma sauvegarde du compte (apparence, sac, jauges, dernier endroit) arrive avant qu'on lise quoi que ce soit.
    await window.WorldCompte?.sync();
    world.look = loadLook();
    // « Ne pas déranger » (la lune à côté du pseudo) : un réglage de l'appli (appli.js), jamais gardé ailleurs.
    try { world.look.dd = document.documentElement.classList.contains("kafapp") && localStorage.getItem("kafapp-dnd") === "1" ? 1 : 0; } catch { world.look.dd = 0; }
    $("#mondeLoading")?.remove();
    if (desktop && window.WorldGroupe) buildGroup();
    buildEmotes();
    buildLook();
    buildHelp();
    buildRefresh();
    buildAppli();
    buildSound();
    Net.build();
    // Masquer les pseudos des autres (le sien et celui qu'on sélectionne restent).
    {
      const box = $("#mondeNamesHide");
      let hidden = false;
      try { hidden = localStorage.getItem("monde-pseudos") === "0"; } catch {}
      Art.hideNames?.(hidden);
      if (box) {
        box.checked = hidden;
        box.addEventListener("change", () => {
          Art.hideNames?.(box.checked);
          try { localStorage.setItem("monde-pseudos", box.checked ? "0" : "1"); } catch {}
        });
      }
    }
    // Gros textes : pseudos et bulles agrandis (art.js), le tchat aussi (classe sur #monde).
    {
      const box = $("#mondeBigText");
      let big = false;
      try { big = localStorage.getItem("monde-gros-textes") === "1"; } catch {}
      const apply = (on) => { Art.bigText?.(on); document.querySelector("#monde")?.classList.toggle("is-bigtext", on); };
      apply(big);
      if (box) {
        box.checked = big;
        box.addEventListener("change", () => {
          apply(box.checked);
          try { localStorage.setItem("monde-gros-textes", box.checked ? "1" : "0"); } catch {}
        });
      }
    }
    // Mode léger (Performance) : image moins fine et 30 images par seconde, pour les petits PC et les vieux téléphones.
    {
      const box = $("#mondeLite");
      // Jamais choisi : allumé d'office sur un téléphone, où la batterie et la chauffe comptent.
      world.lite = Mobile.phone;
      try { const saved = localStorage.getItem("monde-leger"); if (saved) world.lite = saved === "1"; } catch {}
      // ?rendu=perf ou ?rendu=qualite : le choix fait dans l'app Immigré Prod juste avant d'entrer, gardé ensuite.
      const asked = new URLSearchParams(location.search).get("rendu");
      if (asked === "perf" || asked === "qualite") {
        world.lite = asked === "perf";
        try { localStorage.setItem("monde-leger", world.lite ? "1" : "0"); } catch {}
      }
      if(desktop){
        const profiles=["lite","balanced","high","ultra"];
        const choose=value=>{
          world.quality=profiles.includes(value)?value:"balanced";
          world.lite=world.quality==="lite";
          adaptive=false;pressure=0;
          if(box)box.checked=world.lite;
          resize();
        };
        let saved="";
        try{saved=localStorage.getItem("kaf-ui-qualite")}catch{}
        choose(world.lite?"lite":asked==="qualite"?"high":saved==="lite"?"balanced":saved);
        window.KafRendu={
          current:()=>world.quality,
          choose(value){
            choose(value);
            try{
              localStorage.setItem("monde-leger",world.lite?"1":"0");
              localStorage.setItem("kaf-ui-qualite",world.quality);
            }catch{}
            window.dispatchEvent(new Event("kaf-rendu"));
          },
          cost:()=>({ms:drawCost,adaptive,pixels:canvas.width*canvas.height})
        };
        window.dispatchEvent(new Event("kaf-rendu-pret"));
      }else if (world.lite) resize();
      if (box) {
        box.checked = world.lite;
        box.addEventListener("change", () => {
          if(desktop)return window.KafRendu.choose(box.checked?"lite":"high");
          world.lite = box.checked;
          try { localStorage.setItem("monde-leger", world.lite ? "1" : "0"); } catch {}
          world.dpr = 0;   // force le recalcul de la toile
          resize();
        });
      }
    }
    // Immigré FM suit l'horloge du serveur : même titre, même seconde pour tout le monde.
    Sound?.setClock(() => clock() * 1000);
    Chat.build({
      onName: (id) => {
        const person = world.people.get(id);
        if (person && !person.isMe) openCard(person);
        else if (!person) flash("Cette personne n'est plus dans le coin.");
      },
      onWhisper: (person) => Amis?.whisperTo(person),
    });
    // Sans clavier, « Appuie sur Entrée » ne veut rien dire.
    if (TOUCH) $("#mondeInput").placeholder = "Écris un message…";
    const placeholder = $("#mondeInput").placeholder;
    // Amis et chuchotements, puis le plan (le nombre de présents en haut, ou M).
    Amis?.build({
      send, flash, placeholder: () => placeholder,
      online: () => world.online,
      me: () => world.me,
      people: () => world.people,
      muted: () => world.muted,
      colorOf: (id) => colorOf(world.people.get(id)),
      mapName: (id) => Maps[id]?.name || "quelque part",
      mapId: () => world.mapId,
    });
    Fete?.build({ send, me: () => world.me });
    Noel?.build({ send, me: () => world.me });
    if(desktop)window.KafJeux?.build({canvas,flash,time:clock,me:()=>world.me,map:()=>world.map});
    Missions?.build({ flash, sound: (name) => Sound.play(name), mapId: () => world.mapId });
    // Les défis entre joueurs : leur résultat s'annonce dans le t'chat du lieu.
    Duels?.build({
      send, flash,
      me: () => world.me,
      people: () => world.people,
      sound: (name) => Sound.play(name),
      announce: (parts, icon) => Chat.system(parts.map((part) => (typeof part === "string" ? part : who(world.people.get(part.id) || part))), { icon }),
    });
    Plan?.build({
      counts: () => world.mapCounts,
      total: () => Math.max(world.population, world.people.size || 1),
      mapId: () => world.mapId,
      hereCount: () => world.people.size || 1,
      friends: () => Amis?.friends() || [],
      refreshFriends: () => Amis?.refresh() || Promise.resolve([]),
      live: () => WorldLive.on === true,
      clock,
    });
    // La fiche ouverte suit les nouvelles (demande envoyée, amis acceptés).
    Amis?.on("change", () => { Plan?.update(); if (world.selected) openCard(world.people.get(world.selected) || null); });
    // XP et Kafpoints (en haut), le KafBar et le bouton du moment.
    Hud.build();
    Hud.on("change", (state) => { if (world.me) world.me.xp = state.xp; });
    Hud.load();
    Needs?.build({
      // Une bulle rien que pour moi (le ventre qui gargouille), sans le « fwip » d'un message envoyé.
      murmur: (text) => { const me = world.me; if (me) me.bubbles = [...me.bubbles.filter((bubble) => bubble.until > performance.now()), { text, at: performance.now(), until: performance.now() + 3500 }].slice(-3); },
      flash,
      sound: (name) => Sound?.play(name, { x: world.me.body.x }),
      change: (level) => {
        const me = world.me;
        if (!me) return;
        me.tier = level;
        me.body.tier = level;
        me.body.pace = PACE[level];
        me.body.jumpPace = JUMP_PACE[level];
      },
    });
    Inventory?.build({ flash, sound: (name) => Sound?.play(name, { x: world.me?.body.x }), holding: () => holding(world.me), hold: holdFromBag });
    Art.place = () => world.mapId;
    Bar.build({ map: () => world.mapId, holding: () => holding(world.me), onReceipt: drinkPaid, onEffect: effectPaid });
    $("#mondeAction").addEventListener("click", () => (world.action.startsWith("tchin") ? tchin() : openBar()));
    // Une seule reconstruction par rafale pendant le redimensionnement de la fenêtre.
    let pendingResize;
    const watcher = new ResizeObserver(() => {
      if (!desktop || !world.scale) return resize();
      clearTimeout(pendingResize);
      pendingResize = setTimeout(resize, 95);
    });
    for (const element of [root, stage, $(".monde-top"), $(".monde-bottom"), $("#mondeSide")]) watcher.observe(element);
    narrow.addEventListener?.("change", resize);
    const wanted = new URLSearchParams(location.search).get("carte");
    const place = Maps[wanted] ? null : loadPlace();
    if (place) connect(place.map, place.spawn);
    else connect(Maps[wanted] ? wanted : "kafville");
    addEventListener("pagehide", () => savePlace(performance.now(), true));
    resize();
    requestAnimationFrame((now) => { last = now; requestAnimationFrame(frame); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
