import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { SHOP } from "./_monde.js";
import { kafDayStart } from "./_kafpoints.js";

// Le signal de la carte ne contient que l'identifiant de la proposition.
// Les deux joueurs authentifiés valident la même offre immuable, un produit chacun au plus.
const products = new Set([...Object.keys(SHOP), "croissant", "fraisier", "choco-kp", "pain-epices",
  "clementine", "chocolat-chaud", "buche", "sucre-orge", "kebab"]);
const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error, code = 409) => reply({ error }, code);
const ttl = 45000;
// Le sac est écrit par le navigateur : ce qu'on cède doit donc avoir été payé (les achats sont chez nous) ou reçu d'un
// autre. Le reste (repêché aux Égouts, trouvé sous un sapin) passe aussi, mais six fois par jour au plus.
const FREE_PER_DAY = 6;

let schemaReady = false;
async function createTable(db) {
  if (schemaReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_monde_trades (
    id TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL,
    item TEXT NOT NULL, wanted TEXT NOT NULL, expires INTEGER NOT NULL,
    state TEXT NOT NULL DEFAULT 'pending', receipt TEXT
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS monde_trade_expiry ON community_monde_trades(expires)").run();
  // free_sender, free_recipient : 1 si le produit cédé n'avait pas de preuve d'achat.
  for (const column of ["free_sender", "free_recipient"]) {
    try { await db.prepare(`ALTER TABLE community_monde_trades ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`).run(); }
    catch (error) { if (!/duplicate column/i.test(String(error?.message))) throw error; }
  }
  await db.prepare("CREATE INDEX IF NOT EXISTS monde_trade_sender ON community_monde_trades(sender, state)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS monde_trade_recipient ON community_monde_trades(recipient, state)").run();
  schemaReady = true;
}

// D'où vient ce produit ? 0 : payé ou reçu ; 1 : sans preuve, dans la limite du jour ; null : au-delà.
async function origin(db, user, item) {
  if (!item) return 0;
  const since = Date.parse(kafDayStart());
  const row = await db.prepare(`SELECT
    (SELECT COUNT(*) FROM community_kafpoints_purchases WHERE user_id = ?1 AND item_id LIKE 'supermarche:' || ?2 || ':%')
    + (SELECT COUNT(*) FROM community_monde_trades WHERE state = 'done' AND recipient = ?1 AND item = ?2)
    + (SELECT COUNT(*) FROM community_monde_trades WHERE state = 'done' AND sender = ?1 AND wanted = ?2)
    - (SELECT COUNT(*) FROM community_monde_trades WHERE state = 'done' AND sender = ?1 AND item = ?2 AND free_sender = 0)
    - (SELECT COUNT(*) FROM community_monde_trades WHERE state = 'done' AND recipient = ?1 AND wanted = ?2 AND free_recipient = 0) AS proven,
    (SELECT COUNT(*) FROM community_monde_trades WHERE state = 'done' AND expires >= ?3 AND sender = ?1 AND free_sender = 1)
    + (SELECT COUNT(*) FROM community_monde_trades WHERE state = 'done' AND expires >= ?3 AND recipient = ?1 AND free_recipient = 1) AS free`)
    .bind(user, item, since).first();
  if (Number(row?.proven || 0) > 0) return 0;
  return Number(row?.free || 0) < FREE_PER_DAY ? 1 : null;
}
const TOO_MANY = "Assez de cadeaux trouvés pour aujourd'hui. Reviens demain.";

// Toujours relire les sacs du compte, jamais ceux décrits par un autre joueur.
async function change(db, user, remove, add) {
  const row = await db.prepare("SELECT data_json FROM community_monde_saves WHERE user_id = ?").bind(user).first();
  const data = JSON.parse(row?.data_json || "{}");
  const key = "monde-sac-" + user;
  let items;
  try { items = JSON.parse(data[key] || "{}"); } catch { return { error: "Le sac doit être synchronisé. Rouvre le jeu." }; }
  if (!row || !items || Array.isArray(items) || typeof items !== "object" ||
    Object.entries(items).some(([k, n]) => !products.has(k) || !Number.isInteger(n) || n < 1 || n > 6))
    return { error: "Le sac doit être synchronisé. Rouvre le jeu." };
  if (remove) {
    if (!items[remove]) return { error: "Un des produits manque dans le sac." };
    if (!--items[remove]) delete items[remove];
  }
  if (add) {
    items[add] = (items[add] || 0) + 1;
    if (items[add] > 6) return { error: "Le sac contient déjà six exemplaires de ce produit." };
  }
  if (Object.values(items).reduce((a, n) => a + n, 0) > 20) return { error: "Le sac est plein." };
  data[key] = JSON.stringify(items);
  return { user, before: row.data_json, data };
}

function view(row) {
  return { id: row.id, from: row.sender, to: row.recipient, item: row.item, want: row.wanted,
    state: row.state === "pending" && row.expires <= Date.now() ? "expired" : row.state,
    remaining: Math.max(0, row.expires - Date.now()) };
}

async function trade(db, user, body) {
  const { action, to, item, want = "", id } = body;
  const now = Date.now();
  if (action === "offer") {
    if (typeof to !== "string" || !/^[\w-]{1,64}$/.test(to) || to === user ||
      !products.has(item) || (want !== "" && !products.has(want)) || want === item) return fail("Proposition invalide.", 400);
    const check = await change(db, user, item, want);
    if (check.error) return fail(check.error);
    if (await origin(db, user, item) === null) return fail(TOO_MANY);
    const key = crypto.randomUUID();
    await db.prepare("DELETE FROM community_monde_trades WHERE expires < ? AND state != 'done'").bind(now - 86400000).run();
    const result = await db.prepare(`INSERT INTO community_monde_trades(id,sender,recipient,item,wanted,expires)
      SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM community_monde_trades
      WHERE expires > ? AND state = 'pending' AND sender = ?)`)
      .bind(key, user, to, item, want, now + ttl, now, user).run();
    if (!result.meta.changes) return fail("Une proposition est déjà en cours.");
    return reply({ id: key, remaining: ttl });
  }
  if (!["status", "accept", "cancel"].includes(action) || typeof id !== "string" || id.length !== 36) return fail("Demande invalide.", 400);
  const load = () => db.prepare("SELECT * FROM community_monde_trades WHERE id = ? AND (sender = ? OR recipient = ?)")
    .bind(id, user, user).first();
  const row = await load();
  if (!row) return fail("Proposition introuvable.", 404);
  if (action === "status" || view(row).state !== "pending") return reply(view(row));
  if (action === "cancel") {
    await db.prepare("UPDATE community_monde_trades SET state = ? WHERE id = ? AND state = 'pending'")
      .bind(user === row.sender ? "cancelled" : "declined", id).run();
    return reply(view(await load()));
  }
  if (row.recipient !== user) return fail("Seul le destinataire peut accepter.", 403);
  const [a, b] = await Promise.all([change(db, row.sender, row.item, row.wanted), change(db, user, row.wanted, row.item)]);
  if (a.error || b.error) return fail(a.error || b.error);
  const [freeSender, freeRecipient] = await Promise.all([origin(db, row.sender, row.item), origin(db, user, row.wanted)]);
  if (freeSender === null || freeRecipient === null) return fail(TOO_MANY);
  // D1 exécute batch en transaction. Un reçu unique conditionne les deux écritures
  // au succès de la première, même si deux clics ou une sauvegarde se croisent.
  const receipt = crypto.randomUUID();
  const stamp = Date.now();
  const confirm = db.prepare(`UPDATE community_monde_trades SET state = 'done', receipt = ?, free_sender = ?, free_recipient = ?
    WHERE id = ? AND state = 'pending' AND expires > ?
    AND EXISTS (SELECT 1 FROM community_monde_saves WHERE user_id = ? AND data_json = ?)
    AND EXISTS (SELECT 1 FROM community_monde_saves WHERE user_id = ? AND data_json = ?)`)
    .bind(receipt, freeSender, freeRecipient, id, stamp, a.user, a.before, b.user, b.before);
  const write = bag => {
    bag.data["monde-sac-rev-" + bag.user] = id;
    return db.prepare(`UPDATE community_monde_saves SET data_json = ?, at = max(at, ?), updated_at = ?
      WHERE user_id = ? AND EXISTS (SELECT 1 FROM community_monde_trades WHERE id = ? AND receipt = ?)`)
      .bind(JSON.stringify(bag.data), stamp, new Date(stamp).toISOString(), bag.user, id, receipt);
  };
  await db.batch([confirm, write(a), write(b)]);
  const result = view(await load());
  return result.state === "pending" ? fail("Le contenu du sac a changé. Réessaie.") : reply(result);
}

export async function onRequestPost({ request, env }) {
  const origin = sameOriginError(request);
  if (origin) return origin;
  const db = env.IMMIGRE_DB;
  if (!db) return fail("Échanges indisponibles.", 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return fail("Connecte-toi pour échanger.", 401);
  const body = await readLimitedJson(request, 1024);
  const offer = body?.action === "offer";
  const limited = await rateLimit(request, env, { scope: offer ? "sac-offre" : "sac-reponse",
    limit: offer ? 8 : 80, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  await createTable(db);
  return trade(db, String(user.id), body || {});
}
