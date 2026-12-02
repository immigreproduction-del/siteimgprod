import { ensureKafpointsSchema, kafDay } from "./_kafpoints.js";
import { linkedAvatarUrl } from "./_avatars.js";

// Kafmonde : l'XP gagnée en étant actif dans le monde (un simple nombre, sans niveaux, comme sur
// Blablaland), et la carte du KafBar payée en Kafpoints.
// L'activité est comptée par le serveur online (autre compte Cloudflare) par tranches de 30 s
// éveillées, puis envoyée ici signée avec le secret des tickets. Une commande au bar renvoie un reçu
// signé que le serveur online vérifie avant de mettre le verre dans la main du joueur. Pareil pour
// les effets de la cabine du DJ (confettis, fumée, lasers), que toute la salle voit. Les vœux de l'Oasis
// (une pièce jetée dans le bassin) se paient aussi ici, sans reçu : la pièce part avec la touche ↓.

export const UNITS_PER_XP = 6;     // trois minutes éveillées (six tranches de 30 s : bouger, parler, danser…) = 1 XP ; au dodo, rien
export const DAILY_UNITS = 240;    // au plus 2 h d'activité comptées par jour (40 XP)
export const DRINK_SECONDS = 240;  // un verre reste en main 4 minutes
const ROUND_SECONDS = 60;          // une tournée se donne tout de suite, dans le lieu où on l'a payée

// bar : le comptoir qui le sert (map.bar.menu côté monde) ; sans bar, c'est le KafBar.
export const DRINKS = Object.freeze([
  { id: "pression", name: "Pression Immigré", detail: "La blonde de la maison, bien fraîche.", cost: 10 },
  { id: "brune", name: "Brune du Château", detail: "Brassée dans la cave. Ronde, caramel.", cost: 12 },
  { id: "neon", name: "Cocktail Néon", detail: "Rose, pétillant, avec sa petite ombrelle.", cost: 15 },
  { id: "diabolo", name: "Diabolo menthe", detail: "Sans alcool, toujours stylé.", cost: 5 },
  { id: "tournee", name: "Tournée générale", detail: "Une pression pour toute la salle.", cost: 60, round: true },
  // Le Kafkafé : la cafetière de la Kafkuisine, dans l'Appartakaf. also : les autres comptoirs qui le servent
  // aussi (le Kafé Chez Kaf, sur les Toits, sert le kafé et le thé).
  { id: "cafe", name: "Kafé serré", detail: "Une tasse fumante, de quoi tenir toute la nuit.", cost: 5, bar: "kafkafe", also: ["kafe", "saloon"] },
  { id: "soupe", name: "Soupe maison", detail: "Un bol bien chaud, tout droit de la soupière.", cost: 8, bar: "kafkafe" },
  // Le Kebab des Sables : l'échoppe de l'Oasis.
  { id: "kebab", name: "Kebab samouraï", detail: "Salade, tomate, oignon, et la sauce rose qui pique.", cost: 8, bar: "kafkebab" },
  { id: "kebabalg", name: "Kebab algérienne", detail: "Le même, avec la sauce orange de la maison.", cost: 8, bar: "kafkebab" },
  { id: "the", name: "Thé à la menthe", detail: "Bien sucré, servi brûlant dans son petit verre.", cost: 4, bar: "kafkebab", also: ["kafe"] },
  // Le Kafé Chez Kaf (sur les Toits) : la machine du comptoir, puis la vitrine à pâtisseries (kafevitrine). Tout se
  // prend sur place, en main, comme un verre : rien ne va dans le sac.
  { id: "cappu-pistache", name: "Cappuccino pistache", detail: "Mousse épaisse, éclats de pistache dessus.", cost: 6, bar: "kafe" },
  { id: "cappu-vanille", name: "Cappuccino vanille", detail: "Doux, avec sa gousse et un cœur dans la mousse.", cost: 6, bar: "kafe" },
  { id: "cappu-noisette", name: "Cappuccino noisette", detail: "Noisettes grillées, comme au coin du feu.", cost: 6, bar: "kafe" },
  { id: "chocolat", name: "Chocolat chaud", detail: "Épais, chantilly et guimauves.", cost: 5, bar: "kafe" },
  { id: "macchiato", name: "Macchiato caramel", detail: "Lait, kafé, mousse, et un filet de caramel.", cost: 6, bar: "kafe" },
  { id: "the-cannelle", name: "Thé à la cannelle", detail: "Une tasse ambrée, son bâton de cannelle.", cost: 4, bar: "kafe" },
  // À Noël seulement (public/monde/bar.js, noel), avec le vin chaud du chalet.
  { id: "chocolat-noel", name: "Chocolat de Noël", detail: "Chantilly, vermicelles, et un sucre d'orge planté dedans.", cost: 6, bar: "kafe" },
  { id: "croissant", name: "Croissant", detail: "Tout chaud, il s'effeuille à chaque bouchée.", cost: 2, bar: "kafevitrine" },
  { id: "cookie", name: "Cookie", detail: "Pépites de chocolat, encore moelleux.", cost: 2, bar: "kafevitrine" },
  { id: "muffin", name: "Muffin", detail: "Myrtilles, et le dessus qui craque.", cost: 3, bar: "kafevitrine" },
  { id: "fraisier", name: "Part de fraisier", detail: "Fraises, crème, et une fraise sur le dessus.", cost: 4, bar: "kafevitrine" },
  { id: "fondant", name: "Fondant au chocolat", detail: "Le cœur coule. Toujours.", cost: 4, bar: "kafevitrine" },
  // La vitrine à Noël seulement (public/monde/bar.js, noel).
  { id: "pain-epice", name: "Bonhomme pain d'épice", detail: "Miel, cannelle, glaçage. On commence par la tête.", cost: 3, bar: "kafevitrine" },
  { id: "buche", name: "Part de bûche", detail: "Chocolat, crème roulée, un champignon en meringue.", cost: 5, bar: "kafevitrine" },
  { id: "etoile-cannelle", name: "Étoile à la cannelle", detail: "Un sablé en étoile, nappé de blanc.", cost: 2, bar: "kafevitrine" },
  // Le saloon d'Armadillo : ce qui se boit sec, ce qui se boit quand même, et de quoi tenir jusqu'à la gare.
  { id: "whisky", name: "Whisky d'Armadillo", detail: "Sec. Il n'y a pas de glace à cent lieues.", cost: 7, bar: "saloon" },
  { id: "bourbon", name: "Bourbon du Docteur", detail: "Médicinal, à ce qu'il dit. Il en prend beaucoup. Le double verre.", cost: 10, bar: "saloon" },
  { id: "rhum", name: "Rhum de contrebande", detail: "Arrivé par le train. Sous un siège.", cost: 8, bar: "saloon" },
  { id: "moonshine", name: "Moonshine", detail: "Distillé derrière l'écurie. Ça pique les yeux. Pas cher, et on comprend pourquoi.", cost: 5, bar: "saloon" },
  { id: "biere-tiede", name: "Bière tiède", detail: "Elle a traversé le désert. Au soleil.", cost: 5, bar: "saloon" },
  { id: "salsepareille", name: "Salsepareille", detail: "Sans alcool. Le barman te regarde, mais il sert.", cost: 4, bar: "saloon" },
  { id: "ragout", name: "Ragoût de la maison", detail: "Ne demande pas ce qu'il y a dedans.", cost: 9, bar: "saloon" },
  { id: "haricots", name: "Haricots au lard", detail: "Chauds. C'est déjà ça.", cost: 6, bar: "saloon" },
  // Le chalet, en haut du télésiège : de quoi tenir chaud après la piste.
  { id: "fondue", name: "Fondue savoyarde", detail: "Le caquelon, sa fourchette, et le fil qui ne casse jamais.", cost: 12, bar: "chalet" },
  { id: "raclette", name: "Raclette", detail: "Raclée devant toi, sur les patates.", cost: 12, bar: "chalet" },
  { id: "tartiflette", name: "Tartiflette", detail: "Reblochon, lardons, oignons. Le gratin croustille.", cost: 10, bar: "chalet" },
  { id: "croute", name: "Croûte au fromage", detail: "Pain, jambon, fromage fondu, et l'œuf dessus.", cost: 8, bar: "chalet" },
  { id: "tarte-myrtilles", name: "Tarte aux myrtilles", detail: "Des myrtilles de la montagne. Elles tachent.", cost: 4, bar: "chalet" },
  { id: "chocolat-chalet", name: "Chocolat du chalet", detail: "Dans la tasse rouge, chantilly et guimauves.", cost: 5, bar: "chalet" },
  { id: "vin-chaud", name: "Vin chaud", detail: "Cannelle, orange, badiane. Ça réchauffe les oreilles.", cost: 7, bar: "chalet", also: ["kafe"] },
  { id: "genepi", name: "Génépi", detail: "Un petit verre. Pour la digestion, paraît-il.", cost: 8, bar: "chalet" },
  // Le distributeur de la Gare Kafville : canettes et bouteilles, toutes à 2 KP.
  { id: "kafcola", name: "Kaf Cola", detail: "Le classique. Ça pique le nez.", cost: 2, bar: "distributeur" },
  { id: "kafcola-zero", name: "Kaf Cola Zéro", detail: "Le même goût. C'est ce qu'ils disent.", cost: 2, bar: "distributeur" },
  { id: "orange-bulles", name: "Orange à bulles", detail: "Secoue-la avant. Ou pas.", cost: 2, bar: "distributeur" },
  { id: "limonade", name: "Limonade", detail: "Citron, sucre, bulles. C'est tout.", cost: 2, bar: "distributeur" },
  { id: "pomme-bulles", name: "Pomme pétillante", detail: "Une pomme verte qui fait pschitt.", cost: 2, bar: "distributeur" },
  { id: "soda-fraise", name: "Soda fraise", detail: "Rose fluo. Goût fraise, paraît-il.", cost: 2, bar: "distributeur" },
  { id: "tropical", name: "Tropical", detail: "Mangue, ananas, et un parasol imaginaire.", cost: 2, bar: "distributeur" },
  { id: "menthe-glacee", name: "Menthe glacée", detail: "Ça rafraîchit jusqu'aux oreilles.", cost: 2, bar: "distributeur" },
  { id: "the-peche", name: "Thé glacé pêche", detail: "Ça désaltère. Ça colle aussi.", cost: 2, bar: "distributeur" },
  { id: "kafe-glace", name: "Kafé glacé", detail: "Un kafé froid en canette. Pour tenir jusqu'au train.", cost: 2, bar: "distributeur" },
  { id: "kafeine", name: "Kaféine", detail: "La boisson énergisante. Le cœur suit.", cost: 2, bar: "distributeur" },
  { id: "eau", name: "Eau minérale", detail: "De l'eau. Fraîche, au moins.", cost: 2, bar: "distributeur" },
  { id: "eau-gazeuse", name: "Eau gazeuse", detail: "De l'eau avec des bulles. Pas plus.", cost: 2, bar: "distributeur" },
]);

// La cabine du DJ de la Kafboîte : un effet payé une fois, pour toute la salle.
export const EFFECTS = Object.freeze([
  { id: "confettis", name: "Canon à confettis", detail: "Une pluie de confettis sur toute la salle.", cost: 15, seconds: 10 },
  { id: "fumee", name: "Machine à fumée", detail: "Un brouillard bas sur la piste, ambiance club.", cost: 10, seconds: 20 },
  { id: "laser", name: "Show laser", detail: "Des rayons qui balaient la salle en rythme.", cost: 20, seconds: 15 },
]);
// Le supermarché (monde/maps/supermarche.js) : le prix de chaque produit du sac, en Kafpoints. Les produits eux-mêmes
// (noms, faim et soif rendues) vivent côté monde, dans inventaire.js ; ici seulement ce qu'ils coûtent.
export const SHOP = Object.freeze({
  "eau-s": 2, "eau-m": 3, "eau-g": 5, "jus-pomme": 3, "jus-tomate": 3, "jus-orange": 3, lait: 3, cola: 3, "the-glace": 3,
  "sirop-menthe": 2, "sirop-grenadine": 2, pizza: 6, glace: 3, "glace-baton": 2, chips: 3, bonbons: 1, compote: 2,
  conserve: 3, saucisson: 4, biscuits: 2, baguette: 2, tarte: 6, muffin: 3, pomme: 1, banane: 1, orange: 1, tomate: 1,
  carotte: 1, salade: 2, fromage: 4, yaourt: 2,
});

const EFFECT_SECONDS = 60;         // un effet se lance tout de suite, dans le lieu où on l'a payé

const MAP_ID = /^[a-z]{2,24}$/;
const USER_ID = /^[A-Za-z0-9-]{1,64}$/;

// L'XP vit dans community_monde_exp. L'ancienne table (community_monde_xp, du temps des niveaux)
// n'est plus lue : tout le monde est reparti de zéro le 22 octobre 2026.
let schemaReady = false;
export async function ensureMondeSchema(db) {
  if (schemaReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS community_monde_exp (user_id TEXT PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0, day TEXT NOT NULL DEFAULT '', day_units INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS community_monde_batches (batch_id TEXT PRIMARY KEY, results_json TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  schemaReady = true;
}

export async function balanceOf(db, userId) {
  const row = await db.prepare(`SELECT COALESCE((SELECT total FROM community_kafpoints_totals WHERE user_id = ?), 0)
    - COALESCE((SELECT SUM(cost) FROM community_kafpoints_purchases WHERE user_id = ?), 0) AS balance`).bind(userId, userId).first();
  return Math.max(0, Number(row?.balance || 0));
}

function progress(row, day = kafDay()) {
  return { xp: Number(row?.xp || 0), today: row?.day === day ? Number(row.day_units || 0) : 0 };
}

// Ce que la page du monde affiche : XP, solde et la carte du bar.
export async function mondeState(db, userId) {
  await ensureKafpointsSchema(db);
  await ensureMondeSchema(db);
  const [row, balance] = await Promise.all([
    db.prepare("SELECT xp, day, day_units FROM community_monde_exp WHERE user_id = ?").bind(userId).first(),
    balanceOf(db, userId),
  ]);
  return {
    ...progress(row), balance,
    rules: { unitsPerXp: UNITS_PER_XP, unitSeconds: 30, dailyUnits: DAILY_UNITS, drinkSeconds: DRINK_SECONDS },
    menu: DRINKS,
    effects: EFFECTS,
    shop: SHOP,
  };
}

// Le classement XP de tout le Kafmonde (la fiche « XP » du monde) : les 50 premiers, et ma place à moi.
// À égalité d'XP, même place (et rangés par pseudo).
export async function mondeLeaderboard(db, userId) {
  await ensureMondeSchema(db);
  const [rows, mine, count] = await Promise.all([
    db.prepare(`SELECT e.user_id, e.xp, COALESCE(u.display_name, u.username) AS name, u.avatar_url
      FROM community_monde_exp e JOIN community_users u ON u.id = e.user_id
      WHERE e.xp > 0 ORDER BY e.xp DESC, name COLLATE NOCASE ASC LIMIT 50`).all(),
    db.prepare("SELECT xp FROM community_monde_exp WHERE user_id = ?").bind(userId).first(),
    db.prepare("SELECT COUNT(*) AS n FROM community_monde_exp WHERE xp > 0").first(),
  ]);
  let rank = 0;
  const top = (rows.results || []).map((row, index, all) => ({
    rank: (rank = index && Number(all[index - 1].xp) === Number(row.xp) ? rank : index + 1),
    id: row.user_id,
    name: String(row.name || "Membre").slice(0, 40),
    avatar: linkedAvatarUrl(row.avatar_url, row.user_id),
    xp: Number(row.xp || 0),
  }));
  let me = null;
  const xp = Number(mine?.xp || 0);
  if (xp > 0) {
    const ahead = await db.prepare("SELECT COUNT(*) AS n FROM community_monde_exp WHERE xp > ?").bind(xp).first();
    me = { rank: Number(ahead?.n || 0) + 1, xp };
  }
  return { top, me, you: String(userId), players: Number(count?.n || 0) };
}

// XP glissée dans le ticket d'entrée : les autres la voient sur la fiche du joueur.
export async function mondeXp(db, userId) {
  try {
    await ensureMondeSchema(db);
    const row = await db.prepare("SELECT xp FROM community_monde_exp WHERE user_id = ?").bind(userId).first();
    return Number(row?.xp || 0);
  } catch {
    return 0;
  }
}

// Tranches d'activité d'un joueur, dans la limite du jour : 1 XP chaque fois que le total du jour passe
// un multiple de UNITS_PER_XP. Tout est calculé dans la requête, pour que deux lieux qui envoient en même
// temps ne dépassent pas la limite ni ne comptent deux fois la même minute.
export async function addActivity(db, userId, units) {
  const day = kafDay();
  const before = Number((await db.prepare("SELECT xp FROM community_monde_exp WHERE user_id = ?").bind(userId).first())?.xp || 0);
  const kept = "CASE WHEN day = ?4 THEN day_units ELSE 0 END";
  const added = `MAX(0, MIN(CAST(?2 AS INTEGER), CAST(?3 AS INTEGER) - ${kept}))`;
  const row = await db.prepare(`INSERT INTO community_monde_exp (user_id, xp, day, day_units, updated_at)
    VALUES (?1, MIN(CAST(?2 AS INTEGER), CAST(?3 AS INTEGER)) / ${UNITS_PER_XP}, ?4, MIN(CAST(?2 AS INTEGER), CAST(?3 AS INTEGER)), ?5)
    ON CONFLICT(user_id) DO UPDATE SET
      xp = xp + (${kept} + ${added}) / ${UNITS_PER_XP} - ${kept} / ${UNITS_PER_XP},
      day_units = ${kept} + ${added},
      day = ?4, updated_at = ?5
    RETURNING xp, day, day_units`).bind(userId, units, DAILY_UNITS, day, new Date().toISOString()).first();
  const after = progress(row, day);
  return { ...after, gained: Math.max(0, after.xp - before) };
}

// Commande au KafBar : payée seulement si le solde suffit au moment d'écrire (comme la Kafboutique).
// toId : un verre offert à quelqu'un (pas la tournée). Le reçu dit pour qui ; le serveur online
// le met dans sa main à lui, s'il est là.
export async function orderDrink(db, userId, drinkId, mapId, toId = "") {
  await ensureKafpointsSchema(db);
  const drink = DRINKS.find((entry) => entry.id === drinkId);
  if (!drink) throw new Error("Ce n'est pas à la carte.");
  let guest = null;
  if (toId) {
    if (drink.round) throw new Error("La tournée, c'est déjà pour tout le monde.");
    if (!USER_ID.test(toId) || toId === String(userId)) throw new Error("Pour qui, ce verre ?");
    guest = await db.prepare("SELECT id, COALESCE(NULLIF(display_name, ''), username) AS name FROM community_users WHERE id = ?").bind(toId).first();
    if (!guest) throw new Error("Pour qui, ce verre ?");
  }
  const id = crypto.randomUUID();
  const label = guest ? `KafBar : ${drink.name} pour ${guest.name}` : `KafBar : ${drink.name}`;
  if (!(await buy(db, userId, id, `kafbar:${drink.id}:${id}`, drink.cost, label))) throw new Error("Pas assez de Kafpoints pour ce verre.");
  const now = Math.floor(Date.now() / 1000);
  const receipt = { typ: "drink", sub: String(userId), item: drink.id, id, iat: now, exp: now + (drink.round ? ROUND_SECONDS : DRINK_SECONDS) };
  if (drink.round) receipt.map = MAP_ID.test(mapId || "") ? mapId : "";
  if (guest) receipt.to = String(guest.id);
  return { drink, receipt, balance: await balanceOf(db, userId) };
}

export async function orderEffect(db, userId, effectId, mapId) {
  await ensureKafpointsSchema(db);
  const effect = EFFECTS.find((entry) => entry.id === effectId);
  if (!effect) throw new Error("Le DJ ne connaît pas ce morceau.");
  if (!MAP_ID.test(mapId || "")) throw new Error("La cabine du DJ est dans la Kafboîte.");
  const id = crypto.randomUUID();
  if (!(await buy(db, userId, id, `kafdj:${effect.id}:${id}`, effect.cost, `Kafboîte : ${effect.name}`))) throw new Error("Pas assez de Kafpoints pour ça.");
  const now = Math.floor(Date.now() / 1000);
  const receipt = { typ: "fx", sub: String(userId), item: effect.id, id, iat: now, exp: now + EFFECT_SECONDS, map: mapId };
  return { effect, receipt, balance: await balanceOf(db, userId) };
}

// Un produit du supermarché : payé au prix de SHOP ; le sac, lui, reste sur l'appareil.
export async function buyProduct(db, userId, productId) {
  await ensureKafpointsSchema(db);
  const cost = Object.hasOwn(SHOP, productId) ? SHOP[productId] : 0;
  if (!cost) throw new Error("Ce produit n'est pas en rayon.");
  const id = crypto.randomUUID();
  if (!(await buy(db, userId, id, `supermarche:${productId}:${id}`, cost, `Supermarché : ${productId}`))) throw new Error(`Il te faut ${cost} Kafpoint${cost > 1 ? "s" : ""} pour ça.`);
  return { balance: await balanceOf(db, userId), cost };
}

// Un vœu dans le bassin de l'Oasis : une pièce jetée, 1 Kafpoint.
export const WISH_COST = 1;
export async function makeWish(db, userId) {
  await ensureKafpointsSchema(db);
  const id = crypto.randomUUID();
  if (!(await buy(db, userId, id, `oasis:voeu:${id}`, WISH_COST, "Oasis : un vœu dans le bassin"))) throw new Error("Il te faut 1 Kafpoint pour faire un vœu.");
  return { balance: await balanceOf(db, userId) };
}

// Achat en Kafpoints, écrit seulement si le solde suffit (vérification et écriture d'un seul coup).
async function buy(db, userId, id, itemId, cost, label) {
  const result = await db.prepare(`INSERT INTO community_kafpoints_purchases (id, user_id, item_id, cost, label, created_at)
    SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(points), 0) FROM community_kafpoints_ledger WHERE user_id = ?) - (SELECT COALESCE(SUM(cost), 0) FROM community_kafpoints_purchases WHERE user_id = ?) >= ?`)
    .bind(id, userId, itemId, cost, label, new Date().toISOString(), userId, userId, cost).run();
  return Number(result.meta?.changes || 0) > 0;
}

// ---------- Signatures partagées avec le serveur online (HMAC-SHA256, base64url) ----------

const encoder = new TextEncoder();
const toBase64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=")), (char) => char.charCodeAt(0));
const hmacKey = (secret, usage) => crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);

export async function signOnline(payload, secret) {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  return `${body}.${toBase64Url(await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), encoder.encode(body)))}`;
}

export async function validOnlineSignature(body, signature, secret) {
  if (!signature || !secret) return false;
  try {
    return await crypto.subtle.verify("HMAC", await hmacKey(secret, "verify"), fromBase64Url(signature), encoder.encode(body));
  } catch {
    return false;
  }
}
