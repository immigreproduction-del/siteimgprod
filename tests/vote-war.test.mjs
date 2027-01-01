import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestGet } from "../functions/api/community.js";
import { VOTE_WAR, canSeeVoteWar, summarizeVoteWar, voteSeasonStart } from "../functions/api/_vote-war.js";

// ---------- Calculs ----------
const vote = (day, user, choice) => ({ vote_day: day, user_id: user, choice, name: user, avatar: "" });
const rows = [
  vote("2026-08-01", "ana", "keur"), vote("2026-08-01", "bob", "ouin"),                                   // égalité
  vote("2026-08-02", "ana", "ouin"), vote("2026-08-02", "bob", "ouin"), vote("2026-08-02", "cat", "keur"), // ouin, d'une voix
  vote("2026-08-03", "ana", "keur"), vote("2026-08-03", "cat", "keur"),                                   // keur
  vote("2026-08-05", "ana", "ouin"), vote("2026-08-05", "bob", "ouin"),                                   // ouin
];
const war = summarizeVoteWar(rows, "bob", 2026);
assert.deepEqual(war.votes, { keur: 4, ouin: 5 });
assert.deepEqual(war.wins, { keur: 1, ouin: 2, ties: 1 });
assert.equal(war.winner, "ouin");
assert.equal(war.voters, 3);
assert.equal(war.oneVote, 1);
assert.deepEqual(war.days.map(([day]) => day), ["2026-08-01", "2026-08-02", "2026-08-03", "2026-08-05"]);
assert.deepEqual(war.top.map((person) => [person.name, person.rank, person.votes]), [["ana", 1, 4], ["bob", 2, 3], ["cat", 3, 2]]);
assert.equal(war.streak.name, "ana");
assert.equal(war.streak.value, 3, "Un jour sans vote coupe la série");
assert.deepEqual([war.switcher.name, war.switcher.value], ["ana", 3]);
assert.deepEqual(war.me, { votes: 3, keur: 0, ouin: 3, rank: 2, streak: 2 });
assert.equal(war.champions.keur.name, "cat", "Le plus keur est un vrai supporter, pas un indécis");
assert.equal(war.champions.ouin.name, "bob");
assert.equal(war.record.day, "2026-08-02");
assert.ok(!JSON.stringify(war).includes("user_id"), "Les identifiants internes restent sur le serveur");

const tied = summarizeVoteWar([vote("2026-08-01", "ana", "keur"), vote("2026-08-02", "bob", "ouin"), vote("2026-08-03", "cat", "keur"), vote("2026-08-03", "dan", "ouin")]);
assert.deepEqual(tied.top.map((person) => person.rank), [1, 1, 1, 1], "Même nombre de votes, même rang");
assert.equal(tied.winner, "tie");
assert.equal(summarizeVoteWar([], "x").me.votes, 0);

// ---------- Qui voit quoi ----------
const closed = { year: 2026, released: false };
const opened = { year: 2026, released: true };
assert.equal(canSeeVoteWar({ username: "Luigi" }, closed), true);
assert.equal(canSeeVoteWar({ username: "misty" }, closed), false);
assert.equal(canSeeVoteWar(null, opened), false);
assert.equal(canSeeVoteWar({ username: "misty" }, opened), true);
assert.equal(voteSeasonStart(closed), "", "Tant que le film n'est pas sorti, le classement ne bouge pas");
assert.equal(voteSeasonStart(opened), "2027-01-01");

// ---------- Par l'API ----------
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
  CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT, display_name TEXT, bio TEXT, avatar_url TEXT, created_at TEXT, last_seen_at TEXT, activity_consent INTEGER, community_status TEXT, community_status_expires_at TEXT);
  CREATE TABLE community_posts (id TEXT PRIMARY KEY, user_id TEXT, author_id TEXT, body TEXT, media_url TEXT, media_type TEXT, media_public_id TEXT, created_at TEXT);
  CREATE TABLE community_post_comments (id TEXT PRIMARY KEY, post_id TEXT, user_id TEXT, body TEXT, media_url TEXT, media_type TEXT, media_public_id TEXT, parent_comment_id TEXT, created_at TEXT);
  CREATE TABLE community_sessions (token_hash TEXT, user_id TEXT, expires_at INTEGER);
  CREATE TABLE community_daily_votes (vote_day TEXT, user_id TEXT, choice TEXT, created_at TEXT, PRIMARY KEY (vote_day, user_id));
`);
const db = {
  prepare(sql) {
    const bound = (...values) => ({
      async all() { return { results: sqlite.prepare(sql).all(...values) }; },
      async first() { return sqlite.prepare(sql).get(...values) || null; },
      async run() { const info = sqlite.prepare(sql).run(...values); return { meta: { changes: info.changes } }; },
    });
    return { bind: bound, ...bound() };
  },
  async batch(statements) { return Promise.all(statements.map((statement) => statement.run())); },
};
const hash = async (text) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))).toString("base64url");
const inline = `data:image/png;base64,${"A".repeat(400)}`;
for (const [id, name] of [["u1", "luigi"], ["u2", "misty"]]) {
  sqlite.prepare("INSERT INTO community_users (id, username, display_name, avatar_url, created_at) VALUES (?, ?, ?, ?, ?)").run(id, name, "", inline, "2026-01-01T00:00:00Z");
  sqlite.prepare("INSERT INTO community_sessions VALUES (?, ?, ?)").run(await hash(`session-${name}`), id, Date.now() + 86_400_000);
}
const insert = sqlite.prepare("INSERT INTO community_daily_votes VALUES (?, ?, ?, ?)");
insert.run("2026-12-30", "u1", "ouin", "x");
insert.run("2026-12-31", "u1", "ouin", "x");
insert.run("2026-12-31", "u2", "keur", "x");
insert.run("2027-01-01", "u2", "keur", "x");
const get = (view, name) => onRequestGet({ request: new Request(`https://example.com/api/community?view=${view}`, { headers: name ? { Cookie: `immigre_session=session-${name}` } : {} }), env: { IMMIGRE_DB: db } });

assert.equal((await get("vote-war")).status, 401);
const luigi = await get("vote-war", "luigi");
assert.equal(luigi.status, 200);
const text = await luigi.text();
assert.ok(!text.includes("base64"), "Les avatars sont liés, jamais recopiés");
const film = JSON.parse(text);
assert.deepEqual(film.votes, { keur: 1, ouin: 2 }, "Un vote de 2027 n'entre pas dans le bilan 2026");
assert.equal((await get("vote-war", "misty")).status, VOTE_WAR.released ? 200 : 403);

const daily = await (await get("daily-votes", "misty")).json();
assert.equal(Boolean(daily.war), VOTE_WAR.released);
assert.equal(daily.standings.ouin, VOTE_WAR.released ? 0 : 1, "Le classement ne repart de zéro qu'à la sortie du film");
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM community_daily_votes").get().n, 4, "Aucun vote n'est effacé");
console.log("vote-war ok");
