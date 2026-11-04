import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { CATALOG } from "../functions/api/_juste-kafpoint-catalog.js";
import * as Game from "../functions/api/_juste-kafpoint.js";
import { onRequestGet, onRequestPost } from "../functions/api/juste-kafpoint.js";

const price = (id) => CATALOG.find((product) => product.id === id).price;
assert.equal(new Set(CATALOG.map((product) => product.id)).size, CATALOG.length, "Unique product ids");
for (const product of CATALOG.filter((item) => item.image)) {
  const file = new URL(`../public${product.image.split("?")[0]}`, import.meta.url);
  assert.ok(existsSync(file), `Photo ${product.id}`);
}

// The phone never sees a price that hasn't been played yet.
const state = Game.newGame(7, [], 0);
const prices = new Set(CATALOG.map((product) => String(product.price)));
const leaked = (round) => JSON.stringify(round.products).match(/"price"/);
assert.ok(!leaked(Game.publicRound(state, 0)));
assert.ok(state.r2.options.includes(price(state.r2.id)) && new Set(state.r2.options).size === 4);
assert.ok(Game.usedIds(state).length === 17 && new Set(Game.usedIds(state)).size === 17, "17 different products a game");
// "Le bon prix" decoys never give the answer away through their cents.
const whole = (value) => Math.round(value * 100) % 100 === 0;
for (let seed = 1; seed <= 400; seed++) {
  const game = Game.newGame(seed, [], 0);
  const real = price(game.r2.id);
  for (const option of game.r2.options) assert.equal(whole(option), whole(real), `${game.r2.id}: ${option} vs ${real}`);
}
// Duels are close calls: never a Ferrari against a roll of Sopalin.
const ratios = [];
for (let seed = 1; seed <= 400; seed++) {
  for (const [a, b] of Game.newGame(seed, [], 0).r3.duels) {
    const ratio = Math.max(price(a), price(b)) / Math.min(price(a), price(b));
    assert.ok(ratio >= 1.06 && ratio <= 4, `${a} vs ${b}: x${ratio.toFixed(2)}`);
    ratios.push(ratio);
  }
}
assert.ok(ratios.filter((ratio) => ratio <= 1.4).length / ratios.length > .75, "Most duels within x1.4");
// The duel always asks for the most expensive product (mixing in "the cheapest" confused players).
for (let seed = 1; seed <= 50; seed++) {
  const asks = Game.newGame(seed, [], 0).r3.asks;
  assert.ok(asks.every((ask) => ask === "plus"), `seed ${seed}: ${asks}`);
}
const duel = Game.newGame(3, [], 0);
Object.assign(duel, { step: 2 });
duel.r3.asks = ["moins", "plus", "plus", "plus", "plus"];
const [d1, d2] = duel.r3.duels[0];
assert.equal(Game.publicRound(duel).ask, "moins");
assert.equal(Game.answer(structuredClone(duel), { value: price(d1) <= price(d2) ? 0 : 1 }).correct, true, "Cheapest when asked");
assert.equal(Game.answer(structuredClone(duel), { value: price(d1) <= price(d2) ? 1 : 0 }).correct, false, "Not the dearest when asked the cheapest");

// Round rules.
const r1 = Game.newGame(1, [], 0);
const target = Math.round(price(r1.r1.id));
assert.equal(Game.answer(r1, { value: target - 1 }).hint, "plus");
assert.equal(Game.answer(r1, { value: target + 1 }).hint, "moins");
const found = Game.answer(r1, { value: target });
assert.equal(found.hint, "juste");
assert.equal(found.points, 550, "3rd try, no timer");
assert.ok(!("seconds" in Game.publicRound(Game.newGame(4, [], 0))), "No timer any more");
const vitrine = Game.newGame(2, [], 0);
Object.assign(vitrine, { step: 4 });
assert.equal(Game.answer(structuredClone(vitrine), { value: Math.round(price(vitrine.r5.id)) + 1 }).points, 0, "Over the price: 0");
assert.equal(Game.answer(structuredClone(vitrine), { value: Math.round(price(vitrine.r5.id)) }).points, 2500, "Exact: bonus");

// Server: only Luigi can play for now.
const sqlite = new DatabaseSync(":memory:");
const db = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    const bound = (...values) => ({
      async run() { const result = statement.run(...values); return { meta: { changes: result.changes } }; },
      async first() { return statement.get(...values) || null; },
      async all() { return { results: statement.all(...values) }; },
    });
    return { bind: bound, ...bound() };
  },
  async batch(statements) { const out = []; for (const statement of statements) out.push(await statement.run()); return out; },
};
await db.prepare("CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT NOT NULL, display_name TEXT, avatar_url TEXT)").run();
await db.prepare("CREATE TABLE community_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)").run();
const LUIGI = "83171108-0177-446b-a4c1-acda5da7a07f";
for (const [id, name, token] of [[LUIGI, "Luigi", "token-l"], ["u2", "Misty", "token-m"]]) {
  await db.prepare("INSERT INTO community_users (id, username, display_name) VALUES (?, ?, ?)").bind(id, name, name).run();
  await db.prepare("INSERT INTO community_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(createHash("sha256").update(token).digest("base64url"), id, Date.now() + 3600_000).run();
}
const env = { IMMIGRE_DB: db };
const url = "https://immigreprod.pages.dev/api/juste-kafpoint";
const get = async (token) => (await onRequestGet({ env, request: new Request(url, { headers: { Cookie: `immigre_session=${token}` } }) })).json();
const post = async (token, body) => {
  const response = await onRequestPost({ env, request: new Request(url, { method: "POST", headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json", Cookie: `immigre_session=${token}` }, body: JSON.stringify(body) }) });
  return { status: response.status, data: await response.json() };
};
assert.equal((await get("")).allowed, false, "Guests must log in");
assert.equal((await get("token-m")).allowed, true, "Public beta: every member can play");
assert.equal((await post("token-m", { action: "start" })).status, 200);
assert.equal((await get("token-l")).allowed, true);

const started = await post("token-l", { action: "start" });
assert.equal(started.status, 200, JSON.stringify(started.data));
assert.ok(!JSON.stringify(started.data).includes('"price"'), "No price before the answer");
const runId = started.data.runId;
const run = async () => JSON.parse((await db.prepare("SELECT state FROM community_justekaf_runs WHERE id = ?").bind(runId).first()).state);
let round = started.data.round;
let last = null;
while (round) {
  const current = await run();
  let value;
  if (round.kind === "plusmoins") value = Math.round(price(current.r1.id));
  if (round.kind === "bonprix") value = current.r2.options.indexOf(price(current.r2.id));
  if (round.kind === "duel") { const [a, b] = current.r3.duels[current.r3.index]; value = (round.ask === "moins" ? price(a) <= price(b) : price(a) >= price(b)) ? 0 : 1; }
  if (round.kind === "caddie") value = Math.round(current.r4.ids.reduce((sum, id) => sum + price(id), 0));
  if (round.kind === "vitrine") value = Math.round(price(current.r5.id));
  last = await post("token-l", { action: "answer", runId, value });
  assert.equal(last.status, 200, JSON.stringify(last.data));
  round = last.data.round;
}
assert.ok(last.data.result.score >= 5500, `perfect game ${last.data.result.score}`);
assert.equal(last.data.reward.awarded, 50, "Perfect game: top tier KP");
assert.equal(last.data.me.rewards, true);
assert.equal(last.data.me.rewardsLeft, 2);
assert.equal(last.data.leaderboard[0].displayName, "Luigi");
assert.equal((await post("token-l", { action: "answer", runId, value: 1 })).status, 409, "A finished game can't be replayed");
sqlite.close();
console.log("Le Juste Kafpoint: prices stay on the server, 5 rounds scored, public beta with KP.");
