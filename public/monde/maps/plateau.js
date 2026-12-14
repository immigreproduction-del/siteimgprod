/* Le Plateau — l'intérieur du studio TV de « Qui veut gagner des Kafpoints ».
   On y entre par la loge des Toits (la porte de gauche, la seule).
   Le décor est une illustration (assets/monde/plateau/studio.webp) : l'écran rond et sa couronne
   d'ampoules, les gradins de velours rouge, le pupitre du présentateur, le buzzer, les quatre pupitres
   de réponse, la grue caméra, la régie et son échelle. La rambarde de la passerelle est aussi détourée (rambarde.png) et
   repeinte devant les joueurs qui y sont : ils passent derrière. Tout ce qui bouge est posé par-dessus : le logo
   du jeu et le quiz sur l'écran, les ampoules (chenillard, puis chrono), le public, les lettres A B C D,
   le petit voyant de la caméra, Mr SkyJames qui passe derrière son pupitre.
   Le quiz se joue à plusieurs : on saute sur le buzzer pour dire qu'on est prêt, la partie part quand
   tout le monde ici l'est (ou 20 s après le premier). Cinq questions de la vraie banque du jeu, les
   mêmes pour tout le monde au même moment ; on répond en se tenant sur le pupitre de sa réponse, et
   tout se bloque à la fin du temps. Mr SkyJames présente, le tableau de gauche garde les scores.
   Tout passe par les objets partagés du lieu (Maps.share) : « quiz » (qui joue, quand ça part) et
   « r0 »…« r7 » (les réponses de chaque candidat, à l'heure du serveur). Hors ligne, on joue seul.
   Hors partie, Mr SkyJames se balade sur la scène à l'heure commune (tout le monde le voit au même endroit).
   Musique : les thèmes du jeu (WorldSound, ambiance « plateau ») et ses jingles pendant le quiz.
   Chemins : sol → marche des gradins → scène → pupitres et buzzer (saute dessus) ; marche → rangées du
   public ; sol → caisses → bras de la grue → passerelle de la régie ; échelle → passerelle. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Ink = window.Ink;
  const Art = window.WorldArt;
  const Props = window.Props;
  const { sparkle } = Props;
  const { W, H, SIGN, IMG } = Maps;
  const { INK, paint, hand, stroke, seeded, lerp, circlesPath } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const ease = (p) => p * p * (3 - 2 * p);
  const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];
  const sound = () => window.WorldSound;

  // ---------- Géométrie ----------

  // Les positions sont relevées sur l'illustration (1672 × 941) puis ramenées à la carte (1280 × 720).
  const K = W / 1672;
  const P = (v) => v * K;
  const span = (x1, x2, y, more) => ({ x1: P(x1), x2: P(x2), y1: P(y), y2: P(y), ...more });

  const FLOOR = P(754);
  const STAGE = P(665);
  // L'écran (l'ovale bleu dans la couronne) et ses ampoules, de bas à gauche jusqu'en bas à droite par le haut.
  const SCREEN = { x: P(836), y: P(370), rx: P(249), ry: P(203) };
  const BULBS = [
    [662, 557], [625, 523], [597, 480], [577, 427], [572, 370], [585, 311], [614, 259], [650, 220],
    [692, 191], [736, 170], [783, 157], [833, 153], [881, 156], [929, 168], [976, 190], [1018, 219],
    [1055, 258], [1084, 311], [1097, 371], [1091, 429], [1070, 481], [1041, 523], [1002, 558],
  ].map(([x, y]) => [P(x), P(y)]);
  // Les rangées des gradins : le dessus de la marche (on s'y assoit), le haut des dossiers, le public dessiné.
  const ROWS = [
    { x1: 195, x2: 405, y: 608, back: 544, fans: [210, 262, 316] },
    { x1: 110, x2: 338, y: 536, back: 476, fans: [172, 230, 287] },
    { x1: 10, x2: 240, y: 466, back: 424, fans: [65, 161] },
    { x1: 0, x2: 165, y: 418, back: 392, fans: [] },
  ];
  const BUZZER = { x: P(650), top: P(576) };
  // Les pupitres de réponse, à droite du buzzer. On répond debout dessus ; la lettre va sur leur face.
  const PODIUMS = [761, 864.5, 968, 1072].map((x, i) => ({ x: P(x), top: P(577), half: P(44), face: P(608), letter: "ABCD"[i] }));
  // Le pupitre du présentateur : sa place pendant une partie, et son contour pour passer derrière.
  const LECTERN = { x: P(571.5), box: [517, 532, 626, 666] };
  const LECTERN_SHAPE = [[538, 532], [596, 532], [596, 545], [626, 545], [626, 563], [619, 563], [615, 647], [614, 666], [529, 666], [530, 647], [526, 563], [517, 563], [517, 545], [538, 545]]
    .map(([x, y]) => [P(x), P(y)]);
  const CATWALK = P(397);
  const LADDER = { x1: P(1585), x2: P(1640) };
  const DOOR = { x: P(60), w: P(82) };
  const BOARD = { x1: 172, x2: 398, y: 110 };
  // Le voyant de la caméra (la grue est dessinée, elle ne bouge pas).
  const VOYANT = { x: P(1214.5), y: P(544.5) };

  const buzzer = { x1: BUZZER.x - 15, x2: BUZZER.x + 15, y1: BUZZER.top, y2: BUZZER.top };
  const podiums = PODIUMS.map((p) => ({ x1: p.x - p.half, x2: p.x + p.half, y1: p.top, y2: p.top }));

  const surfaces = [
    { x1: -40, x2: W + 40, y1: FLOOR, y2: FLOOR, solid: true },
    // La marche au pied des gradins, puis les rangées du public.
    span(257, 487, 679),
    ...ROWS.map((row) => span(row.x1, row.x2, row.y, { seat: true })),
    // La marche devant la scène, la scène ronde, ce qui est posé dessus.
    span(588, 1102, 693),
    span(470, 1225, 665),
    ...podiums,
    buzzer,
    // Les caisses de matériel, le bras de la grue, la passerelle de la régie.
    span(1311, 1352, 648),
    span(1472, 1555, 633),
    { x1: P(1222), y1: P(478), x2: P(1420), y2: P(566) },
    { x1: P(1279), x2: W + 40, y1: CATWALK, y2: CATWALK },
  ];

  const climbs = [
    { x1: LADDER.x1, x2: LADDER.x2, y1: CATWALK + 2, y2: FLOOR + 2 },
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
  const TALK = window.WorldMaps.noel([
    ["Bonsoir et bienvenue dans Qui veut gagner des Kafpoints !", "heart"],
    ["Cinq questions. Un seul gagnant.", "money"],
    ["Saute sur le buzzer si t'es prêt.", "side"],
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
    ["Un joker ? Ça se mérite.", "point"],
    ["Les Kafpoints, ça ne se gagne pas en dormant.", "money"],
    ["La kommu a voté : t'es prêt.", "thumbs"],
    ["Kafkalino te regarde. Ne tremble pas.", "evil"],
    ["Keur keur si c'est bon, ouin ouin sinon.", "heart"],
    ["Ne regarde pas le public, regarde la question.", "side"],
    ["Cinquante-cinquante ? Même pas en rêve.", "stop"],
    ["Sourire, on tourne !", "cool"],
    ["Bonne réponse, et le plateau applaudit.", "win"],
    ["Mauvaise réponse ? Ouin ouin.", "surprise"],
    ["Un appel à un ami ? Il dort sûrement.", "cup"],
    ["Pas de panique, c'est juste de la télé.", "shush"],
    ["Ici, on joue pour les Kafpoints. Et pour l'honneur.", "money"],
    ["Mes lunettes ne mentent jamais.", "cool"],
    ["Pose ton doigt sur le buzzer, pas sur ton nez.", "think"],
    ["Plus qu'une question et c'est la gloire.", "idea"],
    ["Silence, ça va être beau.", "headset"],
  ], [
    ["Bonsoir et bienvenue dans Qui veut gagner des Kafpoints, spécial Noël !", "heart"],
    ["Cinq questions. Un seul gagnant. Et un cadeau.", "money"],
    ["Saute sur le buzzer si t'es prêt. Comme un renne.", "side"],
    ["Le plateau se tait… On entend les grelots.", "shush"],
    ["C'est votre dernière kafouille de l'année ?", "evil"],
    ["Toute la salle retient son souffle. Et sa bûche.", "surprise"],
    ["Applaudissez bien fort ! C'est Noël !", "thumbs"],
    ["On se retrouve après la pub de Noël.", "cup"],
    ["Réfléchis bien. Le Père Noël regarde.", "think"],
    ["Le buzzer, là. T'oses pas ? Même à Noël ?", "point"],
    ["J'ai une idée de question… sur les rennes.", "idea"],
    ["Lunettes. Bonnet. Plateau. Classe.", "cool"],
    ["Le casque, c'est pour la régie. Le bonnet, c'est pour moi.", "headset"],
    ["Un joker ? Demande-le au Père Noël.", "point"],
    ["Les Kafpoints, ça ne tombe pas du sapin.", "money"],
    ["La kommu a voté : t'as été sage.", "thumbs"],
    ["Kafkalino te regarde. Il a une barbe blanche. Ne tremble pas.", "evil"],
    ["Keur keur si c'est bon, charbon sinon.", "heart"],
    ["Ne regarde pas le sapin, regarde la question.", "side"],
    ["Cinquante-cinquante ? Même pas pour Noël.", "stop"],
    ["Sourire, on tourne le spécial Noël !", "cool"],
    ["Bonne réponse ! C'est mieux qu'un cadeau.", "win"],
    ["Mauvaise réponse ? Du charbon.", "surprise"],
    ["Un appel à un ami ? Il réveillonne sûrement.", "cup"],
    ["Pas de panique, c'est juste la télé de Noël.", "shush"],
    ["Ici, on joue pour les Kafpoints. Et pour la bûche.", "money"],
    ["Mes lunettes ne mentent jamais. Mon bonnet non plus.", "cool"],
    ["Pose ton doigt sur le buzzer, pas dans la bûche.", "think"],
    ["Plus qu'une question et c'est le plus beau des cadeaux.", "idea"],
    ["Silence, ça va être beau. Comme une nuit de Noël.", "headset"],
  ]);
  // Les répliques défilent par paquets mélangés (même ordre chez tous) : aucune ne revient deux fois de suite.
  const lineOf = (n) => {
    const deck = (k) => {
      const random = seeded(k * 31 + 7);
      const list = TALK.map((_, i) => i);
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    const k = Math.floor(n / TALK.length);
    const list = deck(k);
    // Au début d'un paquet, on évite de répéter la dernière réplique du précédent.
    if (k > 0 && n % TALK.length === 0 && list[0] === deck(k - 1)[TALK.length - 1]) return TALK[list[1]];
    if (k > 0 && n % TALK.length === 1 && list[0] === deck(k - 1)[TALK.length - 1]) return TALK[list[0]];
    return TALK[list[n % TALK.length]];
  };
  // Ses arrêts sur la scène : son pupitre, entre les pupitres de réponse, au bout (jamais devant le buzzer).
  // La nuit (WorldSky.asleep), il descend de la scène par la droite et sort ; il revient le matin, ou pour
  // présenter une partie.
  const STOPS = [LECTERN.x, P(813), P(916), P(1020), P(1150)];
  const OFF = W + 90;
  const LEG = 12;
  const stopAt = (n) => (window.WorldSky?.asleep("Mr SkyJames", n * LEG) ? OFF : STOPS[Math.floor(seeded(n * 7 + 3)() * STOPS.length)]);
  // Derrière son pupitre, il monte sur une petite marche : on le voit dépasser. Au bout de la scène, il en descend.
  const hostY = (x) => STAGE - 30 * ease(clamp(1 - Math.abs(x - LECTERN.x) / 40, 0, 1)) + (FLOOR - STAGE) * ease(clamp((x - P(1225)) / P(40), 0, 1));

  // Où il est à l'instant t : chaque tranche de 12 s, il marche d'un arrêt au suivant puis parle.
  function wander(t) {
    const n = Math.floor(t / LEG);
    const k = t - n * LEG;
    const from = stopAt(n);
    const next = stopAt(n + 1);
    const to = next === from && from !== OFF ? STOPS[(STOPS.indexOf(from) + 2) % STOPS.length] : next;
    const walk = clamp(Math.abs(to - from) / 75, 1.5, from === OFF || to === OFF ? 9 : 6);
    const p = clamp(k / walk, 0, 1);
    const x = lerp(from, to, ease(p));
    const [text, pose] = lineOf(n);
    return {
      x, y: hostY(x), walking: p < 1, dir: Math.sign(to - from) || 1, step: k,
      line: to !== OFF && k > walk + 0.4 && k < walk + 5 ? text : "", pose: p < 1 ? "thumb" : pose,
    };
  }

  // Pendant une partie, il rejoint son pupitre, face aux candidats, puis y retourne flâner.
  function host(t, phase) {
    const free = wander(t);
    const game = quiz.game;
    if (!game) return free;
    const from = game.f / 1000;
    const to = finishAt(game) + QUIZ.results;
    if (t < from || t > to + 6) return free;
    // De la coulisse (la nuit), le chemin est plus long.
    const run = clamp(Math.abs(free.x - LECTERN.x) / 150, 2.5, 6);
    const going = clamp((t - from) / run, 0, 1);
    const leaving = clamp((t - to) / run, 0, 1);
    const k = ease(going) * (1 - ease(leaving));
    const x = lerp(free.x, LECTERN.x, k);
    const walking = (going > 0 && going < 1) || (leaving > 0 && leaving < 1);
    const pose = { lobby: "point", ask: "think", reveal: "evil", results: "win" }[phase.kind] || "thumb";
    // À sa place, ses bulles s'ouvrent vers la gauche, au-dessus du public, pas sur les candidats.
    return { x, y: hostY(x), walking, dir: leaving > 0 ? Math.sign(free.x - LECTERN.x) || 1 : Math.sign(LECTERN.x - free.x) || 1, step: t, line: "", pose: walking ? "thumb" : pose, side: k > 0.9 ? -1 : 0 };
  }

  // ---------- Décor fixe : l'illustration ----------

  const studio = () => Maps.plateau?.img?.studio || null;

  function paintSky(ctx) {
    const image = studio();
    if (!image) {
      ctx.fillStyle = "#140c3a";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, H);
    // Le panneau vert au-dessus de la porte.
    ctx.font = `700 12px ${SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0d4a24";
    ctx.fillText("TOITS", P(63.7), P(569.3) + 1.5);
  }

  // ---------- Le quiz ----------

  // ask : temps pour répondre ; reveal : la réponse (show : le suspense avant qu'elle s'allume) ;
  // wait : le plus longtemps qu'on attend les retardataires ; ready : le compte à rebours quand tout le
  // monde est prêt ; grace : ce qu'une réponse peut mettre à arriver au lieu après la fin du temps.
  const QUIZ = { count: 5, ask: 15, reveal: 5, show: 1.4, wait: 20, ready: 4, results: 10, max: 8, grace: 0.6 };
  const LEVELS = [0, 1, 3, 5, 8];
  const BANK_URL = "/assets/data/kafmillion-questions-fr.json?v=1";   // celle du vrai jeu (même cache)
  const STEP = QUIZ.ask + QUIZ.reveal;
  // La récompense, créditée par le serveur online à la fin (3 parties récompensées par jour).
  const REWARD_LINES = ["10 Kafpoints par bonne réponse", "+50 au gagnant (à 2 ou plus)"];

  // La banque de questions, chargée en arrivant sur le plateau (pas avant : elle est lourde).
  const bank = { state: "idle", levels: null, retry: 0 };
  function loadBank(now) {
    if (bank.state !== "idle" || now < bank.retry) return;
    bank.state = "loading";
    fetch(BANK_URL)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data) => {
        if (!data?.levels?.[0]?.length) throw new Error("banque vide");
        bank.levels = data.levels;
        bank.state = "ready";
      })
      .catch(() => { bank.state = "idle"; bank.retry = performance.now() / 1000 + 10; });
  }

  // Pseudo court d'un joueur (les ids du site sont trop longs pour l'objet partagé).
  const hash = (text) => {
    let h = 2166136261;
    for (const char of String(text)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const tags = new Map();
  const tag = (id) => {
    if (!tags.has(id)) tags.set(id, hash(id).toString(36));
    return tags.get(id);
  };

  // Les cinq questions d'une partie : tirées de son nom, donc les mêmes chez tout le monde.
  const picked = new Map();
  function questionsOf(g) {
    if (!bank.levels) return null;
    if (!picked.has(g)) {
      const random = seeded(hash(g));
      picked.set(g, LEVELS.map((level) => {
        const list = (bank.levels[level] || bank.levels[0]).filter((q) => q.answers?.length === 4);
        const q = list[Math.floor(random() * list.length)];
        return { text: q.question, answers: q.answers, correct: q.correct };
      }));
    }
    return picked.get(g);
  }

  const quiz = {
    game: null,         // { g, f, go, p } : la partie (f, go : heure du serveur en ms ; p : pseudos des candidats)
    answers: [],        // par place : une réponse par question (-1 : rien)
    mine: null,         // mes réponses à moi : { g, slot, a, sent, at }
    want: 0,            // quand j'ai sauté sur le buzzer (je me réinscris si mon inscription s'est perdue)
    retry: 0,
    heard: new Set(),   // ce que cette partie a déjà joué ici (jingles, répliques)
    names: new Map(),   // pseudo → nom, gardé même quand le joueur est parti
    paid: null,         // ce que le site a crédité à la fin (objet « paid » posé par le serveur) : { g, k: { pseudo: Kafpoints }, c: [pseudos plafonnés] }
    me: null,
  };

  const startOf = (game, i) => game.go / 1000 + i * STEP;
  const lockOf = (game, i) => startOf(game, i) + QUIZ.ask;
  const finishAt = (game) => startOf(game, QUIZ.count);

  function phaseAt(t) {
    const game = quiz.game;
    if (!game) return { kind: "idle" };
    if (t < game.go / 1000) return { kind: "lobby", left: game.go / 1000 - t };
    const i = Math.floor((t - game.go / 1000) / STEP);
    if (i < QUIZ.count) {
      const k = t - startOf(game, i);
      return k < QUIZ.ask ? { kind: "ask", i, k, left: QUIZ.ask - k } : { kind: "reveal", i, k: k - QUIZ.ask };
    }
    const k = t - finishAt(game);
    return k < QUIZ.results ? { kind: "results", k } : { kind: "idle" };
  }

  // Combien de bonnes réponses sont déjà dévoilées.
  const revealedAt = (game, t) => {
    let n = 0;
    while (n < QUIZ.count && t >= lockOf(game, n) + QUIZ.show) n += 1;
    return n;
  };

  function standings(t) {
    const game = quiz.game;
    const questions = game && questionsOf(game.g);
    if (!game) return [];
    const shown = questions ? revealedAt(game, t) : 0;
    return game.p.map((id, slot) => {
      let score = 0;
      for (let i = 0; i < shown; i += 1) if (quiz.answers[slot]?.[i] === questions[i].correct) score += 1;
      return { id, slot, score, name: quiz.names.get(id) || "?" };
    });
  }

  function cleanGame(s) {
    const ok = s && typeof s.g === "string" && /^[a-z0-9]{1,12}$/.test(s.g) && Number.isFinite(s.f) && Number.isFinite(s.go)
      && s.go >= s.f && s.go - s.f <= 60_000 && Array.isArray(s.p) && s.p.length >= 1 && s.p.length <= QUIZ.max
      && s.p.every((id) => typeof id === "string" && /^[a-z0-9]{1,8}$/.test(id));
    return ok ? { g: s.g, f: s.f, go: s.go, p: [...s.p] } : null;
  }

  function setGame(game) {
    if (game.g !== quiz.game?.g) {
      quiz.answers = [];
      quiz.heard = new Set();
      quiz.paid = null;
      if (quiz.mine?.g !== game.g) quiz.mine = null;
    }
    quiz.game = game;
  }

  // Les réponses d'une place (a : un caractère par question, « - » pour rien). Une réponse ne compte que
  // si elle est arrivée au lieu avant la fin de son temps ; en arrivant en cours de partie, on reprend tout.
  function takeAnswers(slot, state, at, catchUp) {
    const game = quiz.game;
    if (!game || state.g !== game.g || slot >= game.p.length || typeof state.a !== "string") return;
    const list = quiz.answers[slot] || (quiz.answers[slot] = Array(QUIZ.count).fill(-1));
    state.a.slice(0, QUIZ.count).split("").forEach((char, i) => {
      if (catchUp || at <= lockOf(game, i) + QUIZ.grace) list[i] = "0123".includes(char) ? Number(char) : -1;
    });
  }

  // En ligne, le lieu renvoie tout à tout le monde (moi compris) ; hors ligne, on s'applique tout seul.
  // Gardés (keep) : le lieu s'endort dès que personne ne bouge, et n'oublie pas la partie pour autant.
  function share(o, state, me, t) {
    if (!Maps.share?.(o, state, true)) onShare(o, state, t, me, t);
  }

  const newGameId = () => Math.floor(Math.random() * 36 ** 6).toString(36);

  // J'atterris sur le buzzer : je suis prêt.
  function join(me, crowd, t) {
    const phase = phaseAt(t);
    const refuse = (text) => {
      quiz.want = 0;
      note(text);
    };
    if (phase.kind === "ask" || phase.kind === "reveal" || (phase.kind === "results" && phase.k < 5)) return refuse("Partie en cours… attends la suivante.");
    if (bank.state !== "ready") return refuse("Les questions arrivent… resaute dans un instant.");
    const id = tag(me.id);
    const game = phase.kind === "lobby" ? quiz.game : null;
    if (game?.p.includes(id)) return refuse("T'es prêt. On attend les autres.");
    if (game && game.p.length >= QUIZ.max) return refuse("Complet ! Prochaine partie.");
    quiz.want ||= t;
    quiz.retry = t + 1 + Math.random() * 0.6;
    const now = Math.round(t * 1000);
    const next = game ? { ...game, p: [...game.p, id] } : { g: newGameId(), f: now, go: now + QUIZ.wait * 1000, p: [id] };
    // Tout le monde ici est prêt : on part tout de suite, le temps d'un compte à rebours.
    if (crowd.every((person) => next.p.includes(tag(person.id)))) next.go = Math.min(next.go, Math.max(next.f, now + QUIZ.ready * 1000));
    share("quiz", next, me, t);
    if (Maps.desktop && crowd.filter((p) => Math.abs(p.body.x - BUZZER.x) < P(150)).length > 1 && !quiz.heard.has(`desk-ready-${next.g}`)) {
      quiz.heard.add(`desk-ready-${next.g}`);
      say("Le public est prêt aussi !", "thumbs", performance.now() / 1000, 2.4);
      show.flash = { color: "#ffd23e", until: performance.now() / 1000 + 0.8 };
    }
  }

  // Le pupitre sous mes pieds (ou juste en dessous, si je saute sur place).
  function podiumUnder(body) {
    const i = podiums.indexOf(body.ground);
    if (i >= 0) return i;
    return podiums.findIndex((p) => !body.ground && body.x >= p.x1 && body.x <= p.x2 && body.y <= p.y1 && body.y > p.y1 - 170);
  }

  // À chaque image : mon inscription, mes réponses, et ce que la partie fait entendre ici.
  function tick(t, now, crowd) {
    const me = crowd.find((person) => person.isMe) || null;
    quiz.me = me;
    for (const person of crowd) quiz.names.set(tag(person.id), person.name || "?");
    const phase = phaseAt(t);
    if (Maps.desktop && phase.kind === "ask" && phase.k > 3 && phase.left > 7 && quiz.game) {
      const active = crowd.filter((p) => quiz.game.p.includes(tag(p.id))).map((p) => podiumUnder(p.body)).filter((i) => i >= 0);
      const key = `desk-podium-${quiz.game.g}-${phase.i}`;
      if (new Set(active).size > 1 && !quiz.heard.has(key)) {
        quiz.heard.add(key);
        say("Les pupitres se consultent…", "think", now, 2.2);
        show.flash = { color: "#7de8ff", until: now + 0.7 };
      }
    }
    if (me) {
      const body = me.body;
      if (body.ground === buzzer && show.lastLand !== null && body.landed !== show.lastLand) join(me, crowd, t);
      show.lastLand = body.landed;
      const id = tag(me.id);
      const game = quiz.game;
      // Mon inscription perdue (deux joueurs au même instant : le lieu n'a gardé que l'autre) : je recommence.
      if (quiz.want && phase.kind === "lobby" && game.p.includes(id)) quiz.want = 0;
      else if (quiz.want && t - quiz.want > 6) quiz.want = 0;
      else if (quiz.want && t > quiz.retry) join(me, crowd, t);
      const slot = game ? game.p.indexOf(id) : -1;
      if (phase.kind === "ask" && slot >= 0) {
        if (quiz.mine?.g !== game.g) quiz.mine = { g: game.g, slot, a: [...(quiz.answers[slot] || Array(QUIZ.count).fill(-1))], sent: "", at: -9 };
        const mine = quiz.mine;
        mine.slot = slot;
        mine.a[phase.i] = podiumUnder(body);
        const text = mine.a.slice(0, phase.i + 1).map((c) => (c < 0 ? "-" : String(c))).join("");
        if (text !== mine.sent && t - mine.at > 0.15) {
          mine.sent = text;
          mine.at = t;
          share(`r${slot}`, { g: game.g, a: text }, me, t);
        }
      }
    }
    if (quiz.game) cues(t, now, phase);
  }

  // Les moments de la partie : chacun ne se joue qu'une fois, et seulement s'il vient d'arriver.
  function cues(t, now, phase) {
    const game = quiz.game;
    const cue = (key, at, play) => {
      if (quiz.heard.has(key) || t < at) return;
      quiz.heard.add(key);
      if (t - at < 1.5) play();
    };
    const questions = questionsOf(game.g);
    if (phase.kind === "ask") {
      const last = phase.i === QUIZ.count - 1;
      cue(`ask${phase.i}`, startOf(game, phase.i), () => {
        // Le même court jingle pour toutes (celui de la question à 1000 du jeu dure près de 5 minutes :
        // il couvrait la fin de la partie et suivait les joueurs hors du plateau).
        sound()?.jingle("nouvelle-question");
        say(last ? "Dernière question !" : `Question ${phase.i + 1} !`, last ? "evil" : "think", now, 3);
      });
      cue(`hurry${phase.i}`, lockOf(game, phase.i) - 5, () => say("Plus que 5 secondes…", "stop", now, 3));
    } else if (phase.kind === "reveal" && questions) {
      const i = phase.i;
      cue(`lock${i}`, lockOf(game, i), () => {
        sound()?.jingle("dernier-mot");
        say("Les réponses sont bloquées.", "shush", now, 1.6);
      });
      cue(`show${i}`, lockOf(game, i) + QUIZ.show, () => {
        const correct = questions[i].correct;
        const winners = game.p.filter((id, slot) => quiz.answers[slot]?.[i] === correct);
        const mineSlot = quiz.me ? game.p.indexOf(tag(quiz.me.id)) : -1;
        const good = mineSlot >= 0 ? quiz.answers[mineSlot]?.[i] === correct : winners.length > 0;
        sound()?.jingle(good ? "reponse-bonne" : "reponse-perdue");
        say(`C'était la ${"ABCD"[correct]} : ${questions[i].answers[correct]}`, winners.length ? "win" : "surprise", now, 3.4);
        show.flash = { color: good ? "#3ad07a" : "#ff4d5a", until: now + 1.4 };
        for (const id of game.p) show.pops.push({ id, good: winners.includes(id), until: now + 2.4 });
        if (winners.length) {
          cheer(now, 2.4);
          confetti(now, 40, PODIUMS[correct].x, 120);
        }
      });
    } else if (phase.kind === "results") {
      cue("results", finishAt(game), () => {
        const table = standings(t);
        const best = Math.max(0, ...table.map((row) => row.score));
        const top = table.filter((row) => row.score === best && best > 0);
        sound()?.jingle(top.length ? "gagne-1000-kp" : "perdu");
        if (top.length) {
          say(top.length === 1 ? `Bravo ${top[0].name} !` : `Égalité ! Bravo ${top.map((row) => row.name).join(" et ")} !`, "win", now, 5);
          cheer(now, 4);
          confetti(now, 120);
        } else say("Zéro partout. Sérieux ?", "stop", now, 4);
      });
    }
  }

  // Les objets partagés du lieu : la partie et les réponses.
  function onShare(o, state, at, person, t) {
    const now = performance.now() / 1000;
    if (o === "quiz") {
      const game = cleanGame(state);
      if (!game) return;
      const before = quiz.game?.g === game.g ? quiz.game.p.length : 0;
      setGame(game);
      if (game.p.length > before && t < game.go / 1000) {
        const mine = person?.isMe;
        const hurried = game.go - game.f < QUIZ.wait * 1000;
        if (!before && hurried) {
          sound()?.jingle("transition");
          say("Seul sur le plateau ? Courageux.", "evil", now, 3.4);
        } else if (!before) {
          sound()?.jingle("transition");
          say(mine ? "Un candidat ! Qui d'autre ?" : `${quiz.names.get(game.p[0]) || "Quelqu'un"} est prêt. Qui d'autre ?`, "point", now, 3.4);
        } else if (hurried) say("Tout le monde est prêt. C'est parti !", "thumbs", now, 3);
        else say(pick(["Encore un candidat !", "Ça se remplit !", "Bienvenue sur le plateau !"]), "heart", now, 2.6);
        cheer(now, 1.4);
      }
    } else if (/^r[0-7]$/.test(o) && state) takeAnswers(Number(o[1]), state, at, false);
    else if (o === "paid") {
      // Le serveur a réglé la partie : les Kafpoints sont crédités sur le site.
      const paid = cleanPaid(state);
      if (!paid || paid.g !== quiz.game?.g) return;
      quiz.paid = paid;
      const id = quiz.me ? tag(quiz.me.id) : null;
      if (id && paid.k[id] > 0) {
        note(`+${paid.k[id]} Kafpoints !`, 4);
        sound()?.play("coin");
        window.WorldHud?.load?.();
      } else if (id && paid.c.includes(id)) note("Plafond du jour atteint : pas de Kafpoints cette fois.", 4);
    }
  }

  // En arrivant : la partie en cours (ou la dernière) et toutes ses réponses, sans rien rejouer.
  function shared(props, t) {
    quiz.game = null;
    quiz.answers = [];
    quiz.mine = null;
    quiz.want = 0;
    quiz.heard = new Set();
    show.pops = [];
    const game = props.quiz?.s ? cleanGame(props.quiz.s) : null;
    if (!game) return;
    setGame(game);
    for (let slot = 0; slot < game.p.length; slot += 1) {
      const entry = props[`r${slot}`];
      if (entry?.s && Number.isFinite(entry.at)) takeAnswers(slot, entry.s, entry.at / 1000, true);
    }
    quiz.heard = new Set(["results"]);
    for (let i = 0; i < QUIZ.count; i += 1) {
      for (const [key, at] of [[`ask${i}`, startOf(game, i)], [`hurry${i}`, lockOf(game, i) - 5], [`lock${i}`, lockOf(game, i)], [`show${i}`, lockOf(game, i) + QUIZ.show]]) {
        if (t >= at) quiz.heard.add(key);
      }
    }
    if (t < finishAt(game)) quiz.heard.delete("results");
    const paid = props.paid?.s ? cleanPaid(props.paid.s) : null;
    if (paid?.g === game.g) quiz.paid = paid;
  }

  function cleanPaid(s) {
    if (!s || typeof s.g !== "string" || !s.k || typeof s.k !== "object" || Array.isArray(s.k)) return null;
    const k = {};
    for (const [id, n] of Object.entries(s.k)) if (/^[a-z0-9]{1,8}$/.test(id) && Number.isInteger(n) && n >= 0 && n <= 1000) k[id] = n;
    return { g: s.g, k, c: Array.isArray(s.c) ? s.c.filter((id) => typeof id === "string") : [] };
  }

  // ---------- Ce qui bouge ----------

  // Le public : de vrais persos du Kafmonde (un skin, une couleur, des yeux, parfois un chapeau ; art.js leur ajoute
  // cheveux, sourcils, cou, sac… comme à tous les PNJ), assis dans les fauteuils, tournés vers la scène. Ils
  // respirent, clignent, et applaudissent pour de vrai (le geste Bravo) quand ça se passe. La nuit, chacun rentre se
  // coucher à son heure (WorldSky.asleep) : il s'efface. Un joueur qui s'assoit à sa place la lui prend.
  const AUDIENCE = (() => {
    const random = seeded(77);
    const skins = window.WorldPersos?.LIST?.map((p) => p.value) || [0];
    const hats = (Art.HATS || []).map((hat, i) => (i && !hat.gone && !hat.season ? i : 0)).filter(Boolean);
    const colors = Math.max(1, (Art.COLORS || []).length);
    return ROWS.flatMap((row) => row.fans.map((x) => ({ x: P(x), seat: P(row.y) }))).map((fan, i) => {
      const look = { c: Math.floor(random() * colors), e: Math.floor(random() * 5), h: random() < 0.45 ? pick(hats, random) || 0 : 0, p: pick(skins, random) };
      const body = window.WorldPhysics.create({ x: 0, y: 0, d: 1 });
      Object.assign(body, { ground: { seat: true }, sit: true, time: 0 });
      const person = {
        id: `pnj-public${i}`, name: "", look, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, gesture: null,
        anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 0.35 + random() * 0.3, gazeX: 0.5, gazeY: 0, breath: random() * 6, still: 0 },
      };
      return { ...fan, person, phase: random() * TAU, delay: random() * 0.35, clapAt: 0, seed: `public${i}`, here: -1, taken: 0 };
    }).sort((a, b) => a.seat - b.seat);   // les rangs du haut d'abord : ceux de devant passent devant
  })();
  // Chaque figurant est peint à part puis teinté de la lumière de la salle (violet sombre, un peu de rouge des
  // fauteuils en bas) : il fait partie des gradins au lieu d'être collé dessus.
  const fanLayer = document.createElement("canvas");
  const FAN_BOX = { w: 110, h: 130, foot: 112, res: 2 };
  let audienceAt = 0;

  const show = {
    applause: 0,         // fin des applaudissements (horloge locale, s)
    flash: null,         // { color, until }
    reaction: null,      // ce que dit Mr SkyJames : { text, pose, until }
    note: null,          // un mot pour moi seul, au-dessus de ma tête : { text, until }
    pops: [],            // « +1 » ou croix rouge au-dessus des candidats : { id, good, until }
    confetti: [],
    lastLand: null,
  };

  function say(text, pose, now, seconds) {
    show.reaction = { text, pose, until: now + seconds };
  }
  function note(text, seconds = 2.4) {
    show.note = { text, until: performance.now() / 1000 + seconds };
  }
  function cheer(now, seconds) {
    show.applause = Math.max(show.applause, now + seconds);
    sound()?.play("applause", { x: 300 });
  }
  function confetti(now, count, x = 640, spread = 440) {
    for (let i = 0; i < count; i += 1) {
      show.confetti.push({ x: x - spread + Math.random() * spread * 2, y: -10 - Math.random() * 120, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, spin: Math.random() * TAU, color: pick(["#ffd23e", "#ff6a8a", "#5aa0ff", "#3ad07a", "#fff"]), until: now + 5 });
    }
  }

  // Pendant une partie (des questions aux résultats), palier-2 remplace les thèmes, à la même seconde pour
  // tout le monde ici, candidat ou non. Le moteur l'oublie quand on quitte le lieu : après une absence
  // (plus d'image depuis une seconde), on le redemande.
  const music = { game: null, seen: 0 };
  function gameMusic(now, phase) {
    if (now - music.seen > 1) music.game = null;
    music.seen = now;
    const game = phase.kind === "ask" || phase.kind === "reveal" || phase.kind === "results" ? quiz.game : null;
    const key = game ? game.g : "";
    if (key === music.game) return;
    music.game = key;
    sound()?.gameMusic?.(game ? "palier-2" : null, game ? game.go : 0);
  }

  function animate(ctx, t, crowd) {
    const now = performance.now() / 1000;
    loadBank(now);
    tick(t, now, crowd);
    const phase = phaseAt(t);
    gameMusic(now, phase);
    if(window.KafRecits){
      // Ne transmettre au décor les choix qu'après leur révélation à l'écran.
      const shown=phase.kind==="reveal"&&phase.k>=QUIZ.show;
      const votes=shown ? quiz.game.p.map((id,i)=>quiz.answers[i]?.[phase.i]).filter(v=>Number.isInteger(v)&&v>=0&&v<4) : [];
      window.KafRecits.cue("plateau","regie",null,{left:phase.kind==="lobby"?phase.left:null,votes});
    }
    screen(ctx, t, now, phase);
    onAir(ctx, t, now);
    audience(ctx, t, now, crowd);
    scoreboard(ctx, t, phase);
    podiumStands(ctx, t, phase);
    buzzerButton(ctx, t, crowd);
    voyant(ctx, t);
    graphic(ctx, t, phase);
    skyJames(ctx, t, now, phase);
    lectern(ctx);
    readySign(ctx, t, crowd, phase);
  }

  // L'écran : le logo du jeu (assombri pendant une partie) ; la couronne d'ampoules en chenillard, qui
  // devient le chrono pendant une question (elles s'éteignent une à une, rouges les 5 dernières secondes).
  function screen(ctx, t, now, phase) {
    const { x, y, rx, ry } = SCREEN;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.clip();
    if (IMG.qvgdk) {
      const size = ry * 2.12;
      ctx.drawImage(IMG.qvgdk, x - size / 2, y - size / 2, size, size);
      // Les bords carrés du logo fondus dans le bleu de l'écran.
      const fade = ctx.createRadialGradient(x, y, size * 0.455, x, y, size * 0.5);
      fade.addColorStop(0, "rgba(13, 31, 100, 0)");
      fade.addColorStop(1, "rgba(13, 31, 100, 1)");
      ctx.fillStyle = fade;
      ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
    }
    if (phase.kind !== "idle") {
      ctx.fillStyle = "rgba(8, 10, 40, .82)";
      ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
    }
    ctx.restore();

    const flash = show.flash && now < show.flash.until ? show.flash : null;
    const lit = phase.kind === "ask" ? Math.ceil((phase.left / QUIZ.ask) * BULBS.length) : 0;
    const bulbs = BULBS.map(([bx, by], i) => {
      // Hors partie : chenillard doux, les ampoules éteintes à peine voilées.
      let on = Math.floor(t * 8 + i) % 5 === 0;
      let color = "#fff3b0";
      let dim = 0.35;
      if (flash) {
        on = Math.floor(now * 10) % 2 === 0;
        color = flash.color;
        dim = 0.7;
      } else if (phase.kind === "ask") {
        on = i < lit;
        color = phase.left < 5 ? "#ff4d5a" : "#ffd23e";
        dim = 0.8;
      } else if (phase.kind === "lobby") on = Math.floor(t * 16 + i) % 4 === 0;
      else if (phase.kind === "reveal") {
        on = Math.floor(t * 3) % 2 === 0;
        color = "#ff8a3d";
        dim = 0.6;
      }
      return { bx, by, on, color, dim };
    });
    for (const { bx, by, on, dim } of bulbs) {
      if (on) continue;
      ctx.beginPath();
      ctx.arc(bx, by, 8.6, 0, TAU);
      ctx.fillStyle = `rgba(18, 10, 40, ${dim})`;
      ctx.fill();
    }
    for (const { bx, by, on, color } of bulbs) {
      if (!on) continue;
      if (color !== "#fff3b0") {
        ctx.beginPath();
        ctx.arc(bx, by, 6.6, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 18);
      glow.addColorStop(0, `${color}cc`);
      glow.addColorStop(1, `${color}00`);
      ctx.fillStyle = glow;
      ctx.fillRect(bx - 18, by - 18, 36, 36);
      ctx.restore();
    }
  }

  // ON AIR entre les projecteurs du haut (rouge qui clignote) et APPLAUDISSEZ, au-dessus des gradins,
  // qui s'allume avec la salle.
  function onAir(ctx, t, now) {
    const lit = Math.cos((t * TAU) / 1.3) > -0.2;
    sign(ctx, SCREEN.x, 58, "ON AIR", lit ? "#ee2a35" : "#4a2028", lit ? "#fff6d8" : "#a8737a", lit);
    const clap = now < show.applause && Math.floor(now * 4) % 2 === 0;
    sign(ctx, 92, 292, "APPLAUDISSEZ !", clap ? "#ffd23e" : "#3a3420", clap ? "#2a1a00" : "#7a6a40", clap);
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

  function audience(ctx, t, now, crowd) {
    const clapping = now < show.applause;
    const dt = clamp(now - audienceAt, 0, 0.1);
    audienceAt = now;
    const ms = now * 1000;
    const CLAP = 3;   // gestes.js : Bravo
    for (const fan of AUDIENCE) {
      const there = window.WorldSky?.asleep(fan.seed, t) ? 0 : 1;
      fan.here = fan.here < 0 ? there : clamp(fan.here + Math.sign(there - fan.here) * dt / 3, 0, 1);
      // Un joueur assis sur son fauteuil : le figurant lui laisse la place.
      const sat = (crowd || []).some((p) => p.body?.sit && Math.abs(p.body.x - fan.x) < 22 && Math.abs(p.body.y - fan.seat) < 8);
      fan.taken = clamp(fan.taken + (sat ? dt : -dt) / 0.35, 0, 1);
      const alpha = fan.here * (1 - fan.taken);
      if (alpha < 0.01) continue;
      const person = fan.person;
      // Les applaudissements : chacun s'y met avec un petit retard, et relance le geste tant que ça dure ; il sourit.
      if (clapping && now > fan.clapAt) {
        fan.clapAt = now + 1.6;
        person.gesture = { g: CLAP, at: ms + fan.delay * 1000, until: ms + (fan.delay + 2) * 1000 };
        person.emote = { e: fan.phase > Math.PI ? 1 : 0, at: ms, until: ms + 2200 };
      }
      if (!clapping) fan.clapAt = 0;
      // Il cligne des yeux de temps en temps.
      if (ms > person.anim.blinkUntil + 2500 + (fan.phase * 700)) { person.anim.blinkAt = ms; person.anim.blinkUntil = ms + 140; }
      const bob = clapping ? Math.abs(Math.sin(t * 9 + fan.phase)) * 2.5 : 0;
      const { w, h, foot, res } = FAN_BOX;
      fanLayer.width = w * res;
      fanLayer.height = h * res;
      const f = fanLayer.getContext("2d");
      f.setTransform(res, 0, 0, res, 0, 0);
      f.translate(w / 2, foot - bob);
      try { Art.drawCharacter(f, person, 0, 0, ms); } catch {}
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.globalCompositeOperation = "source-atop";
      const tint = f.createLinearGradient(0, 0, 0, h * res);
      tint.addColorStop(0, "rgba(70, 40, 120, .16)");
      tint.addColorStop(0.7, "rgba(40, 18, 70, .26)");
      tint.addColorStop(1, "rgba(60, 10, 30, .38)");
      f.fillStyle = tint;
      f.fillRect(0, 0, w * res, h * res);
      f.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.globalAlpha *= alpha;
      // L'ombre du figurant sur le dossier et l'assise.
      ctx.beginPath();
      ctx.ellipse(fan.x + 3, fan.seat - 14, 17, 16, 0, 0, TAU);
      ctx.fillStyle = "rgba(20, 4, 20, .22)";
      ctx.fill();
      ctx.drawImage(fanLayer, fan.x - w / 2, fan.seat - foot, w, h);
      ctx.restore();
    }
  }

  // Le tableau des candidats, pendu à la rampe au-dessus des gradins : qui est prêt, puis les scores.
  function scoreboard(ctx, t, phase) {
    if (phase.kind === "idle") return;
    const rows = standings(t);
    if (phase.kind === "results" || phase.kind === "reveal" || phase.kind === "ask") rows.sort((a, b) => b.score - a.score || a.slot - b.slot);
    const best = Math.max(0, ...rows.map((row) => row.score));
    const { x1, x2, y } = BOARD;
    const h = 40 + rows.length * 22;
    for (const cx of [x1 + 20, x2 - 20]) stroke(ctx, [[cx, 30], [cx, y]], { width: 3, color: INK, inner: "#9aa0c0", innerWidth: 1.2 });
    Art.roundRect(ctx, x1, y, x2 - x1, h, 10);
    ctx.fillStyle = "rgba(10, 12, 50, .92)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    Art.roundRect(ctx, x1 + 4, y + 4, x2 - x1 - 8, h - 8, 7);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#c9a24a";
    ctx.stroke();
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = `800 13px ${Art.FONT}`;
    ctx.fillStyle = "#ffd23e";
    ctx.fillText(phase.kind === "lobby" ? "CANDIDATS" : "SCORES", (x1 + x2) / 2, y + 20);
    const myId = quiz.me ? tag(quiz.me.id) : null;
    rows.forEach((row, n) => {
      const ry = y + 42 + n * 22;
      if (row.id === myId) {
        ctx.fillStyle = "rgba(255, 211, 46, .14)";
        ctx.fillRect(x1 + 8, ry - 10, x2 - x1 - 16, 20);
      }
      // Les Kafpoints crédités, une fois la partie réglée par le serveur.
      const won = quiz.paid?.g === quiz.game.g ? quiz.paid.k[row.id] : 0;
      ctx.textAlign = "left";
      ctx.font = `700 13px ${Art.FONT}`;
      ctx.fillStyle = "#fff";
      const lead = phase.kind !== "lobby" && best > 0 && row.score === best ? "★ " : "";
      ctx.fillText(clip(ctx, lead + row.name, x2 - x1 - (won > 0 ? 112 : 70)), x1 + 14, ry);
      ctx.textAlign = "right";
      ctx.font = `800 13px ${Art.FONT}`;
      ctx.fillStyle = phase.kind === "lobby" ? "#3ad07a" : "#ffd23e";
      ctx.fillText(phase.kind === "lobby" ? "PRÊT" : `${row.score}`, x2 - 14, ry);
      if (won > 0) {
        ctx.font = `800 11px ${Art.FONT}`;
        ctx.fillStyle = "#3ad07a";
        ctx.fillText(`+${won} KP`, x2 - 32, ry);
      }
    });
  }

  // Les pupitres : la lettre sur leur face ; ils s'allument pendant la question, ma réponse en orange,
  // la bonne en vert quand elle tombe.
  function podiumStands(ctx, t, phase) {
    const questions = quiz.game && questionsOf(quiz.game.g);
    const playing = (phase.kind === "ask" || phase.kind === "reveal") && questions;
    const shown = playing && phase.kind === "reveal" && phase.k >= QUIZ.show;
    const correct = playing ? questions[phase.i].correct : -1;
    const mine = playing && quiz.mine?.g === quiz.game.g ? quiz.mine.a[phase.i] : -1;
    PODIUMS.forEach((p, i) => {
      let face = null;
      let glow = null;
      if (shown && i === correct) {
        face = Math.floor(t * 6) % 2 ? "#2fbf6a" : "#3ad07a";
        glow = "#3ad07a";
      } else if (shown) face = "rgba(10, 12, 40, .75)";
      else if (playing && i === mine) {
        face = "#ff8a3d";
        glow = "#ff8a3d";
      } else if (phase.kind === "ask") {
        face = `rgb(${40 + Math.sin(t * 3 + i) * 10}, ${70 + Math.sin(t * 3 + i) * 15}, 200)`;
        glow = "#5a8cff";
      }
      if (glow) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const halo = ctx.createRadialGradient(p.x, p.face, 4, p.x, p.face, 56);
        halo.addColorStop(0, `${glow}55`);
        halo.addColorStop(1, `${glow}00`);
        ctx.fillStyle = halo;
        ctx.fillRect(p.x - 56, p.face - 56, 112, 112);
        ctx.restore();
      }
      if (face) {
        Art.roundRect(ctx, p.x - 24, p.face - 12.5, 48, 25, 4);
        ctx.fillStyle = face;
        ctx.fill();
      }
      ctx.font = `900 17px ${Art.FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(p.letter, p.x, p.face + 1);
      ctx.fillStyle = face || shown ? "#fff" : "#ffd23e";
      ctx.fillText(p.letter, p.x, p.face + 1);
    });
  }

  // Le buzzer de l'illustration : il rougeoie, et s'allume franchement quand quelqu'un est dessus.
  function buzzerButton(ctx, t, crowd) {
    const pressed = crowd.some((p) => p.body.ground === buzzer);
    const x = BUZZER.x;
    const y = BUZZER.top + 8;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const r = pressed ? 46 : 26 + pulse * 6;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r);
    glow.addColorStop(0, pressed ? "rgba(255, 120, 110, .9)" : `rgba(255, 60, 60, ${0.25 + pulse * 0.25})`);
    glow.addColorStop(1, "rgba(255, 40, 40, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    if (!pressed) sparkle(ctx, x + 8, BUZZER.top - 2, 4 + pulse * 2);
  }

  // « PRÊT ? » qui sautille au-dessus du buzzer, tant qu'on peut encore s'inscrire et que je ne le suis pas.
  function readySign(ctx, t, crowd, phase) {
    const x = BUZZER.x;
    const pressed = crowd.some((p) => p.body.ground === buzzer);
    const open = phase.kind === "idle" || phase.kind === "lobby" || (phase.kind === "results" && phase.k >= 5);
    const ready = phase.kind === "lobby" && quiz.me && quiz.game.p.includes(tag(quiz.me.id));
    if (open && !ready && !pressed) {
      const bob = Math.abs(Math.sin(t * 3.2)) * 6;
      sign(ctx, x, BUZZER.top - 44 - bob, "PRÊT ?", "#ffd23e", "#2a1a00", true);
      ctx.beginPath();
      ctx.moveTo(x - 7, BUZZER.top - 28 - bob);
      ctx.lineTo(x + 7, BUZZER.top - 28 - bob);
      ctx.lineTo(x, BUZZER.top - 19 - bob);
      ctx.closePath();
      ctx.fillStyle = "#ffd23e";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // Le petit voyant rouge de la caméra : on tourne.
  function voyant(ctx, t) {
    const { x, y } = VOYANT;
    const on = Math.floor(t * 1.25) % 2 === 0;
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, TAU);
    ctx.fillStyle = on ? "#ff4a4a" : "#3a0f14";
    ctx.fill();
    if (!on) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 11);
    glow.addColorStop(0, "rgba(255, 70, 70, .9)");
    glow.addColorStop(1, "rgba(255, 40, 40, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 11, y - 11, 22, 22);
    ctx.restore();
  }

  // Le pupitre de l'illustration, redessiné par-dessus Mr SkyJames : il passe derrière.
  function lectern(ctx) {
    const image = studio();
    if (!image) return;
    const s = image.width / 1672;
    const [x1, y1, x2, y2] = LECTERN.box;
    ctx.save();
    ctx.beginPath();
    LECTERN_SHAPE.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(image, x1 * s, y1 * s, (x2 - x1) * s, (y2 - y1) * s, P(x1), P(y1), P(x2 - x1), P(y2 - y1));
    ctx.restore();
  }

  // La rambarde de la passerelle (détourée de l'illustration : rambarde.png, 1240–1672 × 270–450), repeinte
  // par-dessus ceux qui sont sur la passerelle (ou qui en sautent) : ils passent derrière.
  const RAIL = { x: P(1240), y: P(270), w: P(432), h: P(180) };
  function railing(ctx, list) {
    const image = Maps.plateau?.img?.rambarde;
    if (!image) return;
    for (const person of list) {
      const body = person.body;
      if (body.x < P(1250) || body.y > CATWALK + 4 || body.y < CATWALK - 160) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(body.x - 70, body.y - 150, 140, 156);
      ctx.clip();
      ctx.drawImage(image, RAIL.x, RAIL.y, RAIL.w, RAIL.h);
      ctx.restore();
    }
  }

  // Mr SkyJames : sa photo du jeu (selon ce qu'il dit) posée sur des jambes de costume qui marchent.
  function skyJames(ctx, t, now, phase) {
    const me = host(t, phase);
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
    if (text) bubble(ctx, text, x, head - 22, me.side || 0);
  }

  // Les lignes d'un texte coupé à une largeur donnée (police déjà posée sur ctx).
  function wrap(ctx, text, max) {
    const lines = [];
    let line = "";
    // Espace insécable devant ? ! : ; » (et après «) : jamais un « ? » tout seul en début de ligne.
    const words = String(text).replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ").split(" ");
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > max && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
    return lines;
  }
  // Un texte raccourci (…) pour tenir dans une largeur.
  function clip(ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1);
    return `${cut}…`;
  }

  // side : -1 pour une bulle qui s'ouvre vers la gauche de celui qui parle.
  function bubble(ctx, text, x, bottom, side = 0) {
    ctx.save();
    ctx.font = `700 13px ${Art.FONT}`;
    const lines = wrap(ctx, text, 200);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
    const h = lines.length * 16 + 12;
    const bx = clamp(side < 0 ? x - w + 30 : x - w / 2, 6, W - w - 6);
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

  // Un losange du jeu (bouts pointus), comme à la télé.
  function lozenge(ctx, x, y, w, h, fill, line, width = 2) {
    const n = Math.min(h / 2, w / 4);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x - w / 2 + n, y - h / 2);
    ctx.lineTo(x + w / 2 - n, y - h / 2);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w / 2 - n, y + h / 2);
    ctx.lineTo(x - w / 2 + n, y + h / 2);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = width;
    ctx.strokeStyle = line;
    ctx.stroke();
  }

  // L'habillage du jeu par-dessus l'écran : l'attente des candidats, la question et ses quatre
  // réponses, le chrono, puis le vainqueur.
  function graphic(ctx, t, phase) {
    const game = quiz.game;
    if (!game || phase.kind === "idle") return;
    const cx = SCREEN.x;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (phase.kind === "lobby") {
      const left = Math.ceil(phase.left);
      lozenge(ctx, cx, 176, 320, 42, "rgba(13, 20, 80, .94)", "#c9d4ff", 2.4);
      ctx.font = `900 19px ${Art.FONT}`;
      ctx.fillStyle = "#ffd23e";
      ctx.fillText("QUI VEUT JOUER ?", cx, 177);
      lozenge(ctx, cx, 222, 300, 30, "rgba(13, 20, 80, .94)", "#8fb0ff");
      ctx.font = `700 13px ${Art.FONT}`;
      ctx.fillStyle = "#fff";
      const count = `${game.p.length} candidat${game.p.length > 1 ? "s" : ""}`;
      ctx.fillText(`${count} · début dans ${left} s`, cx, 223);
      if (phase.left <= 3.2) {
        ctx.beginPath();
        ctx.arc(cx, 280, 38, 0, TAU);
        ctx.fillStyle = "rgba(13, 20, 80, .94)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffd23e";
        ctx.stroke();
        ctx.font = `900 60px ${Art.FONT}`;
        ctx.lineWidth = 6;
        ctx.strokeStyle = INK;
        ctx.strokeText(String(left), cx, 282);
        ctx.fillStyle = "#ffd23e";
        ctx.fillText(String(left), cx, 282);
      } else {
        lozenge(ctx, cx, 260, 250, 26, "rgba(60, 40, 0, .94)", "#ffd23e");
        ctx.font = `700 12px ${Art.FONT}`;
        ctx.fillStyle = "#ffd23e";
        ctx.fillText("Saute sur le buzzer pour jouer", cx, 261);
        lozenge(ctx, cx, 302, 290, 40, "rgba(8, 44, 26, .95)", "#3ad07a");
        ctx.fillStyle = "#b8ffd6";
        REWARD_LINES.forEach((line, i) => ctx.fillText(line, cx, 296 + i * 14));
      }
    } else if (phase.kind === "ask" || phase.kind === "reveal") {
      const questions = questionsOf(game.g);
      if (!questions) {
        lozenge(ctx, cx, 230, 320, 40, "rgba(13, 20, 80, .94)", "#c9d4ff");
        ctx.font = `700 14px ${Art.FONT}`;
        ctx.fillStyle = "#fff";
        ctx.fillText("Les questions arrivent…", cx, 231);
      } else questionCard(ctx, t, phase, questions[phase.i]);
    } else if (phase.kind === "results") {
      const table = standings(t);
      const best = Math.max(0, ...table.map((row) => row.score));
      const top = table.filter((row) => row.score === best && best > 0);
      lozenge(ctx, cx, 206, 350, 46, "rgba(60, 40, 0, .94)", "#ffd23e", 3);
      ctx.font = `900 19px ${Art.FONT}`;
      ctx.fillStyle = "#ffd23e";
      ctx.fillText(clip(ctx, top.length ? `BRAVO ${top.map((row) => row.name).join(" & ").toUpperCase()} !` : "PERSONNE N'A GAGNÉ", 290), cx, 207);
      lozenge(ctx, cx, 258, 290, 30, "rgba(13, 20, 80, .94)", "#8fb0ff");
      ctx.font = `700 13px ${Art.FONT}`;
      ctx.fillStyle = "#fff";
      ctx.fillText(top.length ? `${best} bonne${best > 1 ? "s" : ""} réponse${best > 1 ? "s" : ""} sur ${QUIZ.count}` : `0 sur ${QUIZ.count}… on recommence ?`, cx, 259);
    }
    ctx.restore();
  }

  // Tout tient dans l'écran ovale, au-dessus des têtes des candidats debout sur leur pupitre.
  const CARD = { head: 156, question: 210, answers: [266, 302], gap: 95 };
  // Demi-largeur de l'écran à une hauteur donnée (pour les filets qui le traversent).
  const screenHalf = (y) => SCREEN.rx * Math.sqrt(Math.max(0, 1 - ((y - SCREEN.y) / SCREEN.ry) ** 2));

  function questionCard(ctx, t, phase, question) {
    const cx = SCREEN.x;
    const shown = phase.kind === "reveal" && phase.k >= QUIZ.show;
    const mine = quiz.mine?.g === quiz.game.g ? quiz.mine.a[phase.i] : -1;
    // Les filets qui traversent l'écran, derrière les losanges.
    ctx.strokeStyle = "rgba(201, 212, 255, .7)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const y of [CARD.question, ...CARD.answers]) {
      const half = screenHalf(y) - 4;
      ctx.moveTo(cx - half, y);
      ctx.lineTo(cx + half, y);
    }
    ctx.stroke();
    // Le numéro et, pendant qu'on répond, le chrono à côté.
    const ask = phase.kind === "ask";
    const hx = ask ? cx - 18 : cx;
    lozenge(ctx, hx, CARD.head, 156, 24, "rgba(60, 40, 0, .94)", "#ffd23e");
    ctx.font = `800 12px ${Art.FONT}`;
    ctx.fillStyle = "#ffd23e";
    ctx.fillText(`QUESTION ${phase.i + 1} / ${QUIZ.count}`, hx, CARD.head + 1);
    if (ask) {
      const left = Math.ceil(phase.left);
      ctx.beginPath();
      ctx.arc(cx + 80, CARD.head, 15, 0, TAU);
      ctx.fillStyle = phase.left < 5 ? "#ee2a35" : "#0d1450";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#ffd23e";
      ctx.stroke();
      ctx.font = `900 14px ${Art.FONT}`;
      ctx.fillStyle = "#fff";
      ctx.fillText(String(left), cx + 80, CARD.head + 1);
    }
    // La question (jusqu'à quatre lignes, la police rapetisse si besoin).
    let size = 15;
    let lines;
    do {
      size -= 1;
      ctx.font = `700 ${size}px ${Art.FONT}`;
      lines = wrap(ctx, question.text, 276);
    } while (lines.length > 3 && size > 11);
    const qh = lines.length * (size + 4) + 14;
    lozenge(ctx, cx, CARD.question, 340, Math.max(40, qh), "rgba(13, 20, 80, .95)", "#c9d4ff", 2.4);
    ctx.fillStyle = "#fff";
    lines.forEach((line, i) => ctx.fillText(line, cx, CARD.question + (i - (lines.length - 1) / 2) * (size + 4)));
    // Les quatre réponses, deux par ligne.
    question.answers.forEach((answer, i) => {
      const ax = cx + (i % 2 ? CARD.gap : -CARD.gap);
      const ay = CARD.answers[i < 2 ? 0 : 1];
      let fill = "rgba(13, 20, 80, .95)";
      let ink = "#fff";
      if (shown && i === question.correct) fill = Math.floor(t * 6) % 2 ? "#2fbf6a" : "#3ad07a";
      else if (i === mine && phase.kind === "ask") fill = "#ff8a3d";
      else if (i === mine) { fill = "#ff8a3d"; ink = "#2a1200"; }
      else if (shown) ink = "#7f86b8";
      lozenge(ctx, ax, ay, 186, 30, fill, "#c9d4ff");
      ctx.textAlign = "left";
      ctx.font = `800 12px ${Art.FONT}`;
      ctx.fillStyle = shown && i === question.correct ? "#fff" : "#ffd23e";
      ctx.fillText(`${"ABCD"[i]} :`, ax - 76, ay + 1);
      // Combien de candidats l'ont choisie (une fois la bonne dévoilée).
      const count = shown ? quiz.game.p.filter((id, slot) => quiz.answers[slot]?.[phase.i] === i).length : 0;
      const room = count ? 112 : 132;
      let fit = 12;
      ctx.font = `700 ${fit}px ${Art.FONT}`;
      while (fit > 10 && ctx.measureText(String(answer)).width > room) {
        fit -= 1;
        ctx.font = `700 ${fit}px ${Art.FONT}`;
      }
      ctx.fillStyle = ink;
      ctx.fillText(clip(ctx, String(answer), room), ax - 57, ay + 1);
      if (count) {
        ctx.textAlign = "right";
        ctx.font = `800 11px ${Art.FONT}`;
        ctx.fillStyle = "#fff";
        ctx.fillText(`×${count}`, ax + 80, ay + 1);
      }
      ctx.textAlign = "center";
    });
  }

  // Devant les personnages : les faisceaux des projecteurs qui balaient, les « +1 », mon petit mot, les confettis.
  let lastFront = 0;
  function animateFront(ctx, t, list) {
    railing(ctx, list);
    if (Maps.desktop && list.some((p) => Math.abs(p.body.x - BUZZER.x) < P(90) && Math.abs(p.body.y - BUZZER.top) < P(150))) {
      const pulse = (Math.sin(t * 7) + 1) / 2;
      ctx.save(); ctx.globalAlpha = 0.18 + pulse * 0.32; ctx.strokeStyle = "#ffe46b"; ctx.lineWidth = 2 + pulse * 2;
      ctx.beginPath(); ctx.ellipse(BUZZER.x, BUZZER.top - P(4), P(24 + pulse * 12), P(9 + pulse * 4), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, Math.max(0, now - lastFront));
    lastFront = now;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const flash = show.flash && now < show.flash.until ? show.flash.color : null;
    // Quatre projecteurs de la rampe (ceux de l'illustration) balaient la salle.
    [[172, 0.7], [605, 1.3], [1068, 2.1], [1510, 2.9]].forEach(([spot, phase], i) => {
      const x = P(spot);
      const y = P(86);
      const a = Math.sin(t * 0.5 + phase) * 0.45;
      const tx = x + Math.sin(a) * 600;
      const beam = ctx.createLinearGradient(x, y, tx, FLOOR);
      const color = flash || ["#5a8cff", "#ff6ad5", "#ffd23e", "#5affd0"][i];
      beam.addColorStop(0, `${color}38`);
      beam.addColorStop(1, `${color}00`);
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 7, y);
      ctx.lineTo(x + 7, y);
      ctx.lineTo(tx + 70, FLOOR);
      ctx.lineTo(tx - 70, FLOOR);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
    // Au-dessus de chaque candidat, quand la réponse tombe : « +1 » qui monte, ou une croix rouge. Puis mon petit mot.
    show.pops = show.pops.filter((pop) => now < pop.until);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const pop of show.pops) {
      const person = list.find((p) => tag(p.id) === pop.id);
      if (!person) continue;
      const k = 1 - (pop.until - now) / 2.4;
      const px = person.body.x;
      const py = person.body.y - 110 - (pop.good ? k * 30 : 0);
      ctx.globalAlpha = clamp((pop.until - now) / 0.5, 0, 1);
      if (pop.good) {
        ctx.font = `900 22px ${Art.FONT}`;
        ctx.lineWidth = 5;
        ctx.strokeStyle = INK;
        ctx.strokeText("+1", px, py);
        ctx.fillStyle = "#3ad07a";
        ctx.fillText("+1", px, py);
      } else {
        const s = 8 * (1 + 0.25 * Math.max(0, 1 - k * 4));
        for (const [width, color] of [[7, INK], [3.6, "#ff4d5a"]]) {
          ctx.lineWidth = width;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(px - s, py - s);
          ctx.lineTo(px + s, py + s);
          ctx.moveTo(px + s, py - s);
          ctx.lineTo(px - s, py + s);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    const me = list.find((p) => p.isMe);
    if (me && show.note && now < show.note.until) {
      ctx.font = `700 13px ${Art.FONT}`;
      const w = ctx.measureText(show.note.text).width + 20;
      const bx = clamp(me.body.x - w / 2, 6, W - w - 6);
      const by = me.body.y - 150;
      Art.roundRect(ctx, bx, by - 13, w, 26, 9);
      ctx.fillStyle = "rgba(13, 20, 80, .94)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffd23e";
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillText(show.note.text, bx + w / 2, by + 1);
    }
    ctx.restore();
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
    spawn: { x: DOOR.x + 40, y: FLOOR },
    surfaces,
    climbs,
    exits: [
      { to: "toits", door: { x: DOOR.x, w: DOOR.w }, spawn: { x: 240, y: 218, d: 1 } },
    ],
    art: { studio: "/assets/monde/plateau/studio.webp?v=1", rambarde: "/assets/monde/plateau/rambarde.png?v=1" },
    paintSky,
    animate,
    animateFront,
    shared,
    onShare,
  });
})();
