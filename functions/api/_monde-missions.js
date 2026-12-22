import { awardKafpoints, ensureKafpointsSchema, kafDay, kafDayStart } from "./_kafpoints.js";

// Kafmonde — les missions du jour. Chaque jour (minuit, heure de Paris), chaque joueur tire 3 missions : une facile, une
// moyenne et une « aventure », chacune d'un genre différent (explorer, manger et boire, la kommu, bouger, jouer). Le tirage
// vient de son id et du jour : il retombe pareil toute la journée, sans rien écrire. 10 Kafpoints par mission, 30 de bonus
// quand les trois sont faites.
// Le catalogue est fait de modèles croisés avec les lieux, les comptoirs et leurs plats : plusieurs centaines de missions.
// Ce que le site voit lui-même (les commandes au comptoir, le supermarché, les vœux, les effets du DJ, le quiz) est vérifié
// ici avant de payer ; le reste (aller quelque part, danser, parler…) est compté par le jeu (monde/missions.js), et le
// plafond du jour (3 missions, 1 bonus) borne ce qu'on peut en tirer.

export const MISSION_POINTS = 10;
export const MISSION_BONUS = 30;
export const MISSIONS_PER_DAY = 3;
const ACTION = "monde-mission";
const BONUS_ACTION = "monde-mission-bonus";

// ---------- Les lieux ----------
// [id, « à la Plage », tier (1 : à deux pas de l'Accueil, 3 : le bout du monde), le petit mot de la mission]
const PLACES = [
  ["kafville", "à l'Accueil", 1, "Le Kafmonde commence ici. Il recommence aussi."],
  ["plage", "à la Plage", 1, "Le sable, les vagues, et quelqu'un qui a oublié sa serviette."],
  ["foret", "à la Forêt", 1, "Les arbres te regardent passer. Polis."],
  ["toits", "sur les Toits", 1, "Plus haut, la vue est meilleure. Le vertige aussi."],
  ["oasis", "à l'Oasis", 1, "De l'eau en plein désert. Personne ne sait d'où elle vient."],
  ["studio", "au studio Immigré", 1, "Là où les sons sont fabriqués. Ne touche à rien. Touche à tout."],
  ["plateau", "au Plateau", 1, "Les projecteurs sont allumés. Pour toi, peut-être."],
  ["boite", "à la Kafboîte", 1, "La musique tape, le sol aussi."],
  ["kafe", "au Kafé Chez Kaf", 1, "Ça sent le kafé et les potins."],
  ["gare", "à la Gare Kafville", 1, "Les trains partent. Toi aussi, peut-être."],
  ["supermarche", "au Supermarché", 1, "Les rayons sont pleins, le caddie grince."],
  ["vieilleboite", "à l'ancienne Kafboîte", 2, "Là où tout a commencé. La poussière s'en souvient."],
  ["kafkanap", "au Kafkanap", 2, "Le canapé le plus célèbre du Kafmonde."],
  ["kafkuisine", "à la Kafkuisine", 2, "Quelque chose mijote. Ne demande pas quoi."],
  ["kafsetup", "au Kafsetup", 2, "Des écrans, des câbles, et une chaise qui en a vu."],
  ["trone", "dans la Salle du trône", 2, "Assieds-toi pas sur le trône. Ou si, mais vite."],
  ["coffre", "au Koffre", 2, "Des Kafpoints à perte de vue. Pas les tiens."],
  ["egouts", "aux Égouts", 2, "Ça sent mauvais. C'est l'aventure."],
  ["erg", "au Grand Erg", 2, "Du sable, du vent, et un puits."],
  ["pistes", "au Pied des pistes", 2, "La neige commence ici. Le froid aussi."],
  ["station", "à la Station", 2, "Les skieurs se racontent leurs chutes."],
  ["telesiege", "dans le Télésiège", 2, "Assis dans le vide. Détends-toi."],
  ["oubliettes", "aux Oubliettes", 3, "On y descend. On n'en parle pas."],
  ["sahara", "au Sahara", 3, "Le bout du sable. Prends à boire."],
  ["armaville", "à Armadillo", 3, "Une ville de l'Ouest, son saloon, son shérif."],
  ["armadillo", "au Dispensaire d'Armadillo", 3, "Le docteur est là. Sobre, on espère."],
  ["armagare", "à la Gare d'Armadillo", 3, "Le train arrive à l'heure. Presque."],
  ["saloon", "au Saloon", 3, "Les portes battent. Le piano aussi."],
  ["sherif", "au Bureau du shérif", 3, "Entre de toi-même, c'est mieux."],
  ["piste", "sur les Pistes", 3, "Ça glisse. C'est le principe."],
  ["chalet", "au Chalet", 3, "Le feu crépite, la fondue t'attend."],
  ["lac", "au Lac gelé", 3, "La glace tient. Normalement."],
  ["sommet", "au Sommet", 3, "Tout en haut du Kafmonde. Respire."],
];
const PLACE = Object.fromEntries(PLACES.map(([id, at, tier, line]) => [id, { id, at, tier, line }]));

// ---------- Les comptoirs et leurs plats (les prix et les noms vivent dans _monde.js) ----------
// [bar, lieu, tier, la mission du comptoir, la liste des plats]
const COUNTERS = [
  ["kafbar", "boite", 1, "Commande au KafBar de la Kafboîte", [["pression", "une Pression Immigré"], ["brune", "une Brune du Château"], ["neon", "un Cocktail Néon"], ["diabolo", "un Diabolo menthe"]]],
  ["kafe", "kafe", 1, "Commande au comptoir du Kafé", [["cappu-pistache", "un Cappuccino pistache"], ["cappu-vanille", "un Cappuccino vanille"], ["cappu-noisette", "un Cappuccino noisette"], ["chocolat", "un Chocolat chaud"], ["macchiato", "un Macchiato caramel"], ["the-cannelle", "un Thé à la cannelle"]]],
  ["kafevitrine", "kafe", 1, "Prends une douceur à la vitrine du Kafé", [["croissant", "un Croissant"], ["cookie", "un Cookie"], ["muffin", "un Muffin"], ["fraisier", "une Part de fraisier"], ["fondant", "un Fondant au chocolat"]]],
  ["distributeur", "gare", 1, "Prends une boisson au distributeur de la Gare", [["kafcola", "un Kaf Cola"], ["kafcola-zero", "un Kaf Cola Zéro"], ["orange-bulles", "une Orange à bulles"], ["limonade", "une Limonade"], ["pomme-bulles", "une Pomme pétillante"], ["soda-fraise", "un Soda fraise"], ["tropical", "un Tropical"], ["menthe-glacee", "une Menthe glacée"], ["the-peche", "un Thé glacé pêche"], ["kafe-glace", "un Kafé glacé"], ["kafeine", "une Kaféine"], ["eau", "une Eau minérale"], ["eau-gazeuse", "une Eau gazeuse"]]],
  ["kafkebab", "oasis", 1, "Commande au Kafkebab de l'Oasis", [["kebab", "un Kebab samouraï"], ["kebabalg", "un Kebab algérienne"], ["the", "un Thé à la menthe"]]],
  ["kafkafe", "kafkuisine", 2, "Commande à la Kafkuisine", [["cafe", "un Kafé serré"], ["soupe", "une Soupe maison"]]],
  ["saloon", "saloon", 3, "Commande au comptoir du Saloon", [["whisky", "un Whisky d'Armadillo"], ["bourbon", "un Bourbon du Docteur"], ["rhum", "un Rhum de contrebande"], ["moonshine", "un Moonshine"], ["biere-tiede", "une Bière tiède"], ["salsepareille", "une Salsepareille"], ["ragout", "un Ragoût de la maison"], ["haricots", "des Haricots au lard"]]],
  ["chalet", "chalet", 3, "Commande à la carte du Chalet", [["fondue", "une Fondue savoyarde"], ["raclette", "une Raclette"], ["tartiflette", "une Tartiflette"], ["croute", "une Croûte au fromage"], ["tarte-myrtilles", "une Tarte aux myrtilles"], ["chocolat-chalet", "un Chocolat du chalet"], ["vin-chaud", "un Vin chaud"], ["genepi", "un Génépi"]]],
];
const ORDER_LINES = ["Tu l'as bien mérité.", "Paye, bois, repars.", "Le serveur t'attend.", "C'est pour la bonne cause : la tienne.", "Sers-toi. Enfin, fais-toi servir."];

// ---------- Les modèles ----------
// family : le genre (jamais deux fois le même genre le même jour). server : vérifié par le site avant de payer.
function catalog(day) {
  const list = [];
  const add = (mission) => list.push(mission);
  const pick = (lines, seed) => lines[Math.abs(seed) % lines.length];

  // Explorer.
  for (const place of PLACES) {
    if (place[0] === "kafville") continue;
    const [id, at, tier, line] = place;
    add({ id: `visit-${id}`, family: "explore", kind: "visit", map: id, tier, goal: 1, label: id === "telesiege" ? "Monte dans le Télésiège" : `Va ${at}`, hint: line });
  }
  add({ id: "maps-4", family: "explore", kind: "maps", tier: 1, goal: 4, label: "Passe par 4 lieux différents", hint: "Une petite balade. Rien de fou." });
  add({ id: "maps-7", family: "explore", kind: "maps", tier: 2, goal: 7, label: "Passe par 7 lieux différents", hint: "Le Kafmonde est grand. Prouve-le." });
  add({ id: "maps-12", family: "explore", kind: "maps", tier: 3, goal: 12, label: "Passe par 12 lieux différents", hint: "Le grand tour. Prends des chaussures." });

  // Manger et boire : un plat précis, n'importe quoi au comptoir, le supermarché, les vœux, la cabine du DJ.
  COUNTERS.forEach(([bar, map, tier, label, items], b) => {
    add({ id: `bar-${bar}`, family: "food", kind: "orderBar", bar, map, items: items.map(([item]) => item), tier, goal: 1, label, hint: PLACE[map].line, server: true });
    items.forEach(([item, name], i) => add({ id: `order-${item}`, family: "food", kind: "order", item, map, tier: Math.min(3, tier + (i % 3 === 2 ? 1 : 0)), goal: 1, label: `Commande ${name} ${PLACE[map].at}`, hint: pick(ORDER_LINES, b * 7 + i), server: true }));
  });
  add({ id: "shop-1", family: "food", kind: "shop", tier: 1, goal: 1, label: "Achète quelque chose au Supermarché", hint: "Mets-le dans ton sac. Mange-le plus tard.", server: true });
  add({ id: "shop-3", family: "food", kind: "shop", tier: 2, goal: 3, label: "Achète 3 produits au Supermarché", hint: "Un vrai caddie. Ou trois bonbons.", server: true });
  add({ id: "wish-1", family: "food", kind: "wish", tier: 1, goal: 1, label: "Fais un vœu dans le bassin de l'Oasis", hint: "Une pièce, un vœu. Tu ne le dis à personne.", server: true });
  add({ id: "wish-3", family: "food", kind: "wish", tier: 2, goal: 3, label: "Fais 3 vœux dans le bassin de l'Oasis", hint: "Trois vœux. Comme dans les contes.", server: true });
  add({ id: "fx-fumee", family: "food", kind: "fx", item: "fumee", tier: 2, goal: 1, label: "Lance la machine à fumée à la Kafboîte", hint: "Monte à la cabine du DJ. Brouillard garanti.", server: true });
  add({ id: "fx-confettis", family: "food", kind: "fx", item: "confettis", tier: 3, goal: 1, label: "Lance le canon à confettis à la Kafboîte", hint: "Toute la salle sous les confettis. Grâce à toi.", server: true });
  add({ id: "soda", family: "food", kind: "soda", tier: 1, goal: 1, label: "Prends une canette au frigo du studio", hint: "Elles sont gratuites. Profite." });
  add({ id: "soda-3", family: "food", kind: "soda", tier: 2, goal: 3, label: "Prends 3 canettes au frigo du studio", hint: "Une de chaque couleur, si tu peux." });

  // La kommu.
  add({ id: "say-3", family: "social", kind: "say", tier: 1, goal: 3, label: "Écris 3 messages dans le tchat", hint: "Dis bonjour. Ou n'importe quoi." });
  add({ id: "say-10", family: "social", kind: "say", tier: 2, goal: 10, label: "Écris 10 messages dans le tchat", hint: "Lance une vraie discussion." });
  add({ id: "emo-5", family: "social", kind: "emo", tier: 1, goal: 5, label: "Envoie 5 émotes", hint: "Montre ce que tu ressens. Sans mots." });
  add({ id: "emo-15", family: "social", kind: "emo", tier: 2, goal: 15, label: "Envoie 15 émotes", hint: "Ton visage parle pour toi." });
  add({ id: "ges-3", family: "social", kind: "ges", tier: 1, goal: 3, label: "Fais 3 gestes", hint: "Un coucou, un bisou, ce que tu veux." });
  add({ id: "ges-10", family: "social", kind: "ges", tier: 2, goal: 10, label: "Fais 10 gestes", hint: "Tes mains ne s'arrêtent plus." });
  add({ id: "crowd-1", family: "social", kind: "crowd", tier: 1, goal: 60, others: 1, label: "Passe 1 minute dans un lieu avec quelqu'un", hint: "Seul, c'est bien. À deux, c'est mieux." });
  add({ id: "crowd-2", family: "social", kind: "crowd", tier: 3, goal: 90, others: 2, label: "Passe 1 min 30 dans un lieu avec 2 autres joueurs", hint: "Trouve où ça bouge." });
  add({ id: "tchin", family: "social", kind: "tchin", tier: 2, goal: 1, label: "Trinque avec quelqu'un", hint: "Un verre en main, la fiche d'un joueur, Trinquer." });
  add({ id: "tchin-3", family: "social", kind: "tchin", tier: 3, goal: 3, label: "Trinque 3 fois", hint: "Tchin. Tchin. Tchin." });

  // Bouger.
  const DANCE = ["boite", "vieilleboite", "kafe", "plage", "plateau", "sommet", "saloon", "chalet", "lac", "toits", "oasis", "sahara", "egouts", "trone"];
  for (const id of DANCE) add({ id: `dance-${id}`, family: "move", kind: "dance", map: id, tier: PLACE[id].tier, goal: 30, label: `Danse 30 secondes ${PLACE[id].at}`, hint: "Personne ne regarde. Enfin, si." });
  add({ id: "dance-60", family: "move", kind: "dance", tier: 1, goal: 60, label: "Danse 1 minute, où tu veux", hint: "La touche de la danse, et c'est parti." });
  const SIT = ["kafe", "chalet", "saloon", "kafkanap", "plage", "sommet", "station", "gare", "trone", "oasis"];
  for (const id of SIT) add({ id: `sit-${id}`, family: "move", kind: "sit", map: id, tier: PLACE[id].tier, goal: 60, label: `Assieds-toi 1 minute ${PLACE[id].at}`, hint: "Repose tes pieds. Tu l'as mérité." });
  add({ id: "swim-30", family: "move", kind: "swim", tier: 1, goal: 30, label: "Nage 30 secondes", hint: "Là où il y a de l'eau. Et pas de la glace." });
  add({ id: "swim-plage", family: "move", kind: "swim", map: "plage", tier: 1, goal: 60, label: "Nage 1 minute à la Plage", hint: "L'eau est bonne. Elle l'est toujours." });
  add({ id: "climb-30", family: "move", kind: "climb", tier: 2, goal: 30, label: "Grimpe pendant 30 secondes", hint: "Échelles, cordes, tout ce qui monte." });
  add({ id: "jump-30", family: "move", kind: "jump", tier: 1, goal: 30, label: "Fais 30 sauts", hint: "Ça creuse, mais c'est bon pour le moral." });
  add({ id: "jump-100", family: "move", kind: "jump", tier: 2, goal: 100, label: "Fais 100 sauts", hint: "Tes jambes vont te détester." });
  add({ id: "walk-500", family: "move", kind: "walk", tier: 1, goal: 500, label: "Fais 500 pas", hint: "Une petite marche. Ça creuse." });
  add({ id: "walk-2000", family: "move", kind: "walk", tier: 2, goal: 2000, label: "Fais 2 000 pas", hint: "Une vraie randonnée." });
  add({ id: "walk-5000", family: "move", kind: "walk", tier: 3, goal: 5000, label: "Fais 5 000 pas", hint: "Le marathon du Kafmonde." });
  add({ id: "ski-60", family: "move", kind: "ski", tier: 3, goal: 60, label: "Skie 1 minute", hint: "Chausse les skis à la Station. Tiens-toi droit." });
  add({ id: "luge-30", family: "move", kind: "luge", tier: 3, goal: 30, label: "Fais 30 secondes de luge", hint: "Les freins, c'est pour les autres." });
  add({ id: "awake-10", family: "move", kind: "awake", tier: 1, goal: 600, label: "Reste 10 minutes dans le Kafmonde", hint: "Éveillé. Le dodo ne compte pas." });
  add({ id: "awake-30", family: "move", kind: "awake", tier: 2, goal: 1800, label: "Reste 30 minutes dans le Kafmonde", hint: "Éveillé. Prends un kafé." });

  // Jouer.
  add({ id: "duel", family: "games", kind: "duel", tier: 2, goal: 1, label: "Joue une partie de morpion ou de chifoumi", hint: "La fiche d'un joueur, Défier." });
  add({ id: "duel-win", family: "games", kind: "duelWin", tier: 3, goal: 1, label: "Gagne une partie de morpion ou de chifoumi", hint: "Contre un vrai joueur. Pas de pitié." });
  add({ id: "duel-3", family: "games", kind: "duel", tier: 3, goal: 3, label: "Joue 3 parties de morpion ou de chifoumi", hint: "Revanche. Re-revanche." });
  add({ id: "quiz", family: "games", kind: "quiz", tier: 2, goal: 1, label: "Gagne des Kafpoints au quiz du Plateau", hint: "Au moins une bonne réponse.", server: true });

  // Les fêtes : seulement pendant leur saison (les dates de fete.js).
  const [year, month, date] = day.split("-").map(Number);
  if (month === 12 || (month === 1 && date <= 6)) {
    add({ id: "noel-1", family: "games", kind: "present", tier: 1, goal: 1, label: "Ouvre un paquet sous un Kafsapin", hint: "↓ devant un sapin. Croise les doigts." });
    add({ id: "noel-3", family: "games", kind: "present", tier: 2, goal: 3, label: "Ouvre 3 paquets sous les Kafsapins", hint: "Un par lieu, si tu veux tout voir." });
    // Depuis le 24 décembre 2026 : ajoutées un jour déjà commencé, elles auraient changé le tirage en cours.
    if (day >= "2026-12-24") {
      if (month === 12) add({ id: "noel-voeux", family: "social", kind: "word", words: ["joyeux noel"], tier: 1, goal: 1, label: "Souhaite un joyeux Noël dans le tchat", hint: "Même à ceux qui ont été ouin ouin." });
      add({ id: "noel-tchin", family: "social", kind: "tchin", map: "chalet", tier: 3, goal: 1, label: "Trinque au Chalet", hint: "Un verre en main, quelqu'un en face, le feu derrière." });
      add({ id: "noel-4", family: "games", kind: "present", tier: 3, goal: 4, label: "Ouvre les 4 cadeaux du jour", hint: "L'Accueil, le Kafé, le Chalet, le Saloon. Bonne route." });
      if ((month === 12 && date === 31) || month === 1) add({ id: "nouvel-an", family: "social", kind: "word", words: ["bonne annee"], tier: 1, goal: 1, label: "Souhaite la bonne année dans le tchat", hint: "Elle ne peut pas être pire. Si ?" });
    }
  }
  if ((month === 10 && date >= 20) || (month === 11 && date <= 2)) {
    add({ id: "halloween-1", family: "games", kind: "trick", tier: 1, goal: 1, label: "Bonbon ou sort devant une citrouille", hint: "↓ devant une citrouille. Ose." });
  }
  void year;
  return list;
}

// ---------- Le tirage ----------

function hash(text) {
  let h = 2166136261;
  for (const char of String(text)) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Les 3 missions du jour d'un joueur : tier 1, 2, 3, chacune d'un genre tiré parmi ceux qui restent.
export function missionsFor(userId, day = kafDay()) {
  const all = catalog(day);
  const random = seeded(hash(`${userId}:${day}:missions`));
  const used = new Set();
  const chosen = [];
  for (const tier of [1, 2, 3]) {
    const families = [...new Set(all.filter((m) => m.tier === tier && !used.has(m.family)).map((m) => m.family))];
    if (!families.length) continue;
    const family = families[Math.floor(random() * families.length)];
    const pool = all.filter((m) => m.tier === tier && m.family === family);
    const mission = pool[Math.floor(random() * pool.length)];
    used.add(family);
    chosen.push(mission);
  }
  return chosen;
}

export function catalogSize(day = kafDay()) {
  return catalog(day).length;
}

// ---------- Ce que le site vérifie ----------

async function serverProgress(db, userId, missions, since) {
  const needed = missions.filter((m) => m.server);
  const progress = {};
  if (!needed.length) return progress;
  const purchases = needed.some((m) => m.kind !== "quiz")
    ? (await db.prepare("SELECT item_id FROM community_kafpoints_purchases WHERE user_id = ? AND created_at >= ? LIMIT 400").bind(userId, since).all()).results || []
    : [];
  const items = purchases.map((row) => String(row.item_id || "").split(":"));
  for (const m of needed) {
    if (m.kind === "order") progress[m.id] = items.filter(([shop, item]) => shop === "kafbar" && item === m.item).length;
    else if (m.kind === "orderBar") progress[m.id] = items.filter(([shop, item]) => shop === "kafbar" && m.items.includes(item)).length;
    else if (m.kind === "shop") progress[m.id] = items.filter(([shop]) => shop === "supermarche").length;
    else if (m.kind === "wish") progress[m.id] = items.filter(([shop, item]) => shop === "oasis" && item === "voeu").length;
    else if (m.kind === "fx") progress[m.id] = items.filter(([shop, item]) => shop === "kafdj" && item === m.item).length;
    else if (m.kind === "quiz") {
      const row = await db.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'monde-quiz' AND created_at >= ?").bind(userId, since).first();
      progress[m.id] = Number(row?.n || 0);
    }
  }
  return progress;
}

// Ce que le jeu affiche : les 3 missions, ce que le site a déjà vu, ce qui est déjà payé.
export async function missionState(db, userId) {
  await ensureKafpointsSchema(db);
  const day = kafDay();
  const since = kafDayStart();
  const missions = missionsFor(userId, day);
  const [progress, paid] = await Promise.all([
    serverProgress(db, userId, missions, since),
    db.prepare("SELECT action, reference_key FROM community_kafpoints_ledger WHERE user_id = ? AND action IN (?, ?) AND created_at >= ?").bind(userId, ACTION, BONUS_ACTION, since).all(),
  ]);
  const rows = paid.results || [];
  const done = new Set(rows.filter((row) => row.action === ACTION).map((row) => String(row.reference_key).split(":").slice(1).join(":")));
  return {
    day,
    reward: MISSION_POINTS,
    bonus: MISSION_BONUS,
    bonusDone: rows.some((row) => row.action === BONUS_ACTION),
    missions: missions.map(({ family, ...m }) => ({ ...m, family, done: done.has(m.id), ...(m.server ? { progress: Math.min(m.goal, progress[m.id] || 0) } : {}) })),
  };
}

// Une mission réussie : payée une fois. Le bonus tombe avec la troisième.
export async function claimMission(db, userId, missionId) {
  await ensureKafpointsSchema(db);
  const day = kafDay();
  const since = kafDayStart();
  const missions = missionsFor(userId, day);
  const mission = missions.find((m) => m.id === missionId);
  if (!mission) throw new Error("Cette mission n'est pas pour aujourd'hui.");
  if (mission.server) {
    const progress = await serverProgress(db, userId, [mission], since);
    if ((progress[mission.id] || 0) < mission.goal) throw new Error(mission.kind === "quiz" ? "Pas encore : le quiz ne t'a rien rapporté aujourd'hui." : "Pas encore : la caisse n'a rien vu passer.");
  }
  const award = await awardKafpoints(db, { userId, action: ACTION, referenceKey: `${day}:${mission.id}`, points: MISSION_POINTS, label: `Mission du jour : ${mission.label}`, maxAwardsPerDay: MISSIONS_PER_DAY });
  let bonus = 0;
  const row = await db.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE user_id = ? AND action = ? AND created_at >= ?").bind(userId, ACTION, since).first();
  if (Number(row?.n || 0) >= MISSIONS_PER_DAY) {
    const extra = await awardKafpoints(db, { userId, action: BONUS_ACTION, referenceKey: day, points: MISSION_BONUS, label: "Missions du jour : les trois !", maxAwardsPerDay: 1 });
    bonus = extra.awarded;
  }
  return { credited: award.awarded, bonus };
}
