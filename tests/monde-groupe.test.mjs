// Exerce les clients de groupe avec le relais d'objet de la salle en mémoire.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync(new URL("../public/monde/groupe.js", import.meta.url), "utf8");
{
  const window = {};
  vm.runInNewContext(code, {window});
  const pose=window.WorldGroupe.dancePose;
  const group={mode:"choregraphie",members:["a","b","c"],order:["a","b","c"],startAt:5000,until:15000};
  assert.equal(pose(group,"d",5200),null);
  assert.equal(pose(group,"a",4999),null);
  assert.equal(pose(group,"a",13500),null);
  assert.deepEqual([5050,7010,9100,12980].map(t=>pose(group,"a",t).style),[1,2,6,3]);
  assert.equal(pose(group,"a",12980).dy,-23);
  assert.equal(pose(group,"a",5450).dx,-pose(group,"b",5450).dx);
  group.mode="chenille";
  assert.equal(pose(group,"b",5300),null);
  assert.equal(pose(group,"b",5800).clock,pose(group,"a",5420).clock);
  group.mode="cercle";
  assert.notEqual(pose(group,"a",6000).dy,pose(group,"b",6000).dy);
}
const clients = new Map(), packets = [], moves = [], shutters = [], notes = [];
const distant = new Set(), unavailable = new Set();
let now = 280000, sequence = 0;
const traffic = { sent: 0, bytesOut: 0, received: 0, bytesIn: 0 };

for (const id of ["alice", "bilel", "cleo", "dora"]) {
  const window = {};
  vm.runInNewContext(code, { window });
  clients.set(id, window.WorldGroupe.create({
    me: () => id,
    now: () => now,
    near: (other) => other !== id && clients.has(other) && !distant.has(other),
    available: () => !unavailable.has(id),
    token: () => "essai-" + String(++sequence).padStart(6, "0"),
    send: (packet) => {
      assert.equal(packet.t, "prop");
      assert.equal(packet.o, "groupe");
      assert.equal(packet.keep, undefined);
      assert.ok(JSON.stringify(packet.s).length <= 640);
      traffic.sent++;
      traffic.bytesOut += Buffer.byteLength(JSON.stringify(packet));
      packets.push({ ...packet, id, at: now });
      return true;
    },
    changed() {},
    photo: (session) => shutters.push([id, session.startAt, Array.from(session.members)]),
    cancelPhoto: () => shutters.push([id, "annulée"]),
    play: (session, index) => moves.push([id, session.mode, index, now]),
    note: (player, index) => notes.push([id, player, index]),
    position: (player) => player && { x: player === "alice" ? 0 : 80, y: 200 },
    contact: ([a, b]) => Boolean(a && b && Math.abs(a.x - b.x) <= 115),
  }));
}

const [alice, bilel, cleo, dora] = clients.values();
function deliver() {
  while (packets.length) {
    const packet = packets.shift();
    traffic.received += clients.size;
    traffic.bytesIn += clients.size * Buffer.byteLength(JSON.stringify(packet));
    for (const client of clients.values()) client.receive(packet);
  }
}
function advance(ms) { now += ms; for (const client of clients.values()) client.step(); deliver(); }

assert.ok(alice.invite("photo", ["bilel", "cleo"]));
deliver();
assert.equal(bilel.state().stage, "offer");
assert.equal(dora.state(), null);
assert.equal(shutters.length, 0);
assert.equal(alice.launch(), false);
assert.ok(bilel.answer(true));
assert.ok(cleo.answer(false));
deliver();
assert.ok(alice.launch());
deliver();
assert.equal(shutters.length, 2);
assert.deepEqual(shutters[0].slice(1), shutters[1].slice(1));
assert.deepEqual(shutters[0][2], ["alice", "bilel"]);
assert.equal(traffic.sent, 4);
assert.equal(traffic.received, 16);
console.log("Photo avant déclenchement · JSON du relais simulé à quatre clients", traffic);
assert.equal(cleo.state(), null);
assert.equal(dora.state(), null);
bilel.stop();
deliver();
assert.deepEqual(shutters.slice(-2), [["bilel", "annulée"], ["alice", "annulée"]]);
advance(7500);

assert.ok(alice.invite("ola", ["bilel", "cleo"]));
deliver();
assert.ok(bilel.answer(true));
assert.ok(cleo.answer(true));
deliver();
assert.ok(alice.launch());
deliver();
advance(5199);
assert.equal(moves.length, 0);
advance(1);
advance(500);
advance(500);
assert.deepEqual(moves.map(([id,, index]) => [id, index]), [["alice", 0], ["bilel", 1], ["cleo", 2]]);
assert.equal(moves[1][3] - moves[0][3], 500);
assert.equal(moves[2][3] - moves[1][3], 500);
advance(4000);

assert.equal(alice.invite("poignee", ["bilel", "cleo"]), false);
assert.ok(alice.invite("poignee", ["bilel"]));
deliver();
assert.ok(bilel.answer(true));
deliver();
distant.add("bilel");
assert.equal(alice.launch(), false);
distant.clear();
assert.ok(alice.launch());
deliver();
advance(5200);
assert.deepEqual(moves.slice(-2).map(([id, mode]) => [id, mode]), [["alice", "poignee"], ["bilel", "poignee"]]);
advance(2500);

assert.ok(alice.invite("concert", ["bilel"]));
deliver();
assert.ok(bilel.answer(true));
deliver();
assert.ok(alice.launch());
deliver();
advance(5200);
advance(650);
assert.deepEqual(notes, [["alice", "alice", 0], ["bilel", "alice", 0], ["alice", "bilel", 1], ["bilel", "bilel", 1]]);
advance(3500);

unavailable.add("cleo");
assert.ok(alice.invite("photo", ["cleo", "bilel"]));
const expired = packets[0];
deliver();
assert.equal(cleo.state(), null);
assert.equal(bilel.state().stage, "offer");
const fake = { ...expired, id: "dora", s: { a: "start", key: expired.s.key, host: "alice", members: ["bilel"] } };
assert.ok(bilel.receive(fake));
assert.equal(bilel.state().stage, "offer");
advance(14001);
assert.equal(alice.state(), null);
assert.equal(bilel.state(), null);
assert.equal(bilel.answer(true), false);
assert.ok(bilel.receive(expired));
assert.equal(bilel.state(), null);

console.log("Groupe · accord, refus, départ, horloge commune, poignée de main, concert et expiration vérifiés.");
