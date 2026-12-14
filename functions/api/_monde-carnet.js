// Une ligne par compte, sans écriture par animation et sans texte fourni par un client.
// L'union atomique garde les trouvailles de deux appareils même s'ils jouent en parallèle.
const columns = Array.from({length: 12}, (_, i) => "p" + i);
const schema = "CREATE TABLE IF NOT EXISTS community_monde_carnet_v1 (user_id TEXT PRIMARY KEY, " +
  columns.map(name => name + " INTEGER NOT NULL").join(", ") + ")";
const union = `INSERT INTO community_monde_carnet_v1 (user_id, ${columns.join(", ")})
  VALUES (?, ${columns.map(() => "?").join(", ")})
  ON CONFLICT(user_id) DO UPDATE SET ${columns.map(c => c + " = " + c + " | excluded." + c).join(", ")}
  WHERE ${columns.map(c => "(" + c + " | excluded." + c + ") != " + c).join(" OR ")}`;

let ready = false;
async function ensure(db) {
  if (!ready) {
    await db.prepare(schema).run();
    ready = true;
  }
}

export function validCarnet(payload, id) {
  return payload?.v === 1 && payload.owner === String(id) &&
    Array.isArray(payload.bits) && payload.bits.length === columns.length &&
    payload.bits.every(n => Number.isInteger(n) && n >= 0 && n < 2 ** 30);
}

export async function readCarnet(db, id) {
  await ensure(db);
  const row = await db.prepare("SELECT " + columns.join(", ") + " FROM community_monde_carnet_v1 WHERE user_id = ?").bind(id).first();
  return { v: 1, owner: String(id), bits: columns.map(c => row?.[c] ?? 0) };
}

export async function writeCarnet(db, id, payload) {
  if (!validCarnet(payload, id)) throw new TypeError("Carnet illisible");
  if (!payload.bits.some(Boolean)) return;
  await ensure(db);
  await db.prepare(union).bind(id, ...payload.bits).run();
}
