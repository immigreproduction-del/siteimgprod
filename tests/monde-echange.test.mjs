import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { sha256 } from "../functions/api/_security.js";
import * as save from "../functions/api/monde-save.js";
import * as trade from "../functions/api/monde-echange.js";

// Exécute les requêtes des deux routes sur une même base éphémère, avec les transactions de D1.
test("Le sac ne transfère que les produits acceptés, une seule fois", async t => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(`CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT);
    CREATE TABLE community_kafpoints_purchases (id TEXT, user_id TEXT, item_id TEXT);
    CREATE TABLE community_sessions (token_hash TEXT, user_id TEXT, expires_at INTEGER)`);
  const db = {
    prepare(query) {
      const stmt = sql.prepare(query);
      let params = [];
      return {
        bind(...args) { params = args; return this; },
        run() { return { meta: stmt.run(...params) }; },
        first() { return stmt.get(...params); }
      };
    },
    batch(statements) {
      sql.exec("BEGIN");
      try {
        const results = statements.map(stmt => stmt.run());
        sql.exec("COMMIT");
        return results;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    }
  };
  for (const id of ["alice", "bob", "eve"]) {
    sql.prepare("INSERT INTO community_users VALUES (?, ?)").run(id, id);
    sql.prepare("INSERT INTO community_sessions VALUES (?, ?, ?)").run(await sha256(id), id, Date.now() + 60000);
  }
  async function call(who, route, body) {
    const request = new Request("http://localhost/api/" + (route === save ? "monde-save" : "monde-echange"), {
      headers: { Cookie: "immigre_session=" + who },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body)
    });
    const handle = body ? route.onRequestPost : route.onRequestGet;
    const response = await handle({ request, env: { IMMIGRE_DB: db } });
    return { status: response.status, ...await response.json() };
  }
  const store = (who, items, rev = "") => call(who, save, { at: Date.now(), data: {
    ["monde-sac-" + who]: JSON.stringify(items), ["monde-sac-rev-" + who]: rev
  } });
  const bag = async who => JSON.parse((await call(who, save)).data["monde-sac-" + who]);
  const act = (who, action, id) => call(who, trade, { action, id });
  async function offer(want = "") {
    const result = await call("alice", trade, { action: "offer", to: "bob", item: "pomme", want });
    assert.equal(result.status, 200, result.error);
    return result.id;
  }

  await store("alice", { pomme: 3 });
  await store("bob", { cola: 2 });
  const swap = await offer("cola");
  assert.equal((await act("eve", "accept", swap)).status, 404);
  assert.equal((await act("alice", "accept", swap)).status, 403);
  const responses = await Promise.all([act("bob", "accept", swap), act("bob", "accept", swap)]);
  assert.deepEqual(responses.map(r => r.state), ["done", "done"]);
  assert.deepEqual(await bag("alice"), { pomme: 2, cola: 1 });
  assert.deepEqual(await bag("bob"), { pomme: 1, cola: 1 });
  assert.equal((await store("alice", { pomme: 3 })).status, 409);

  const declined = await offer();
  await act("bob", "cancel", declined);
  assert.equal((await act("bob", "accept", declined)).state, "declined");
  const expired = await offer();
  sql.prepare("UPDATE community_monde_trades SET expires = 0 WHERE id = ?").run(expired);
  assert.equal((await act("bob", "accept", expired)).state, "expired");
  const gift = await offer();
  assert.equal((await act("bob", "accept", gift)).state, "done");
  assert.deepEqual(await bag("alice"), { pomme: 1, cola: 1 });
  assert.deepEqual(await bag("bob"), { pomme: 2, cola: 1 });

  const full = { pomme: 5, cola: 5, banane: 5, salade: 5 };
  assert.equal((await store("bob", full, gift)).status, 200);
  const refused = await offer();
  assert.equal((await act("bob", "accept", refused)).status, 409);
  assert.deepEqual(await bag("bob"), full);
  assert.equal((await act("alice", "cancel", refused)).state, "cancelled");
  assert.equal((await act("bob", "accept", await offer("cola"))).state, "done");
  assert.deepEqual(await bag("bob"), { ...full, pomme: 6, cola: 4 });
  assert.deepEqual(await bag("alice"), { cola: 2 });

  // Un sac inventé : six produits sans preuve d'achat par jour, pas un de plus ; ce qui est payé passe toujours.
  const give = async item => {
    const made = await call("eve", trade, { action: "offer", to: "bob", item });
    if (made.status !== 200) return made.status;
    return (await act("bob", "accept", made.id)).state;
  };
  await store("bob", {}, (await call("bob", save)).data["monde-sac-rev-bob"]);
  await store("eve", { pizza: 4, tarte: 4 });
  for (const item of ["pizza", "pizza", "pizza", "tarte", "tarte", "tarte"]) assert.equal(await give(item), "done");
  assert.equal(await give("pizza"), 409);
  sql.prepare("INSERT INTO community_kafpoints_purchases VALUES ('1', 'eve', 'supermarche:pizza:1')").run();
  assert.equal(await give("pizza"), "done");
});
