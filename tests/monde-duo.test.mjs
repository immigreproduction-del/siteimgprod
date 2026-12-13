// Deux clients Kafmonde isolés : le relais des messages est simulé en mémoire,
// sans serveur, socket ni réseau. On charge les modules de gestes dans chaque client.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../public/monde/", import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), "utf8");
const source = read("app.js");

function client() {
  const calls = [];
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const ctx2d = new Proxy({
    createRadialGradient: () => gradient,
    roundRect: noop,
    fillText: (...args) => calls.push(["text", ...args]),
    arc: (...args) => calls.push(["arc", ...args]),
  }, { get: (target, key) => target[key] ?? noop, set: (target, key, value) => (target[key] = value, true) });
  const window = {
    WorldMaps: { desktop: true },
    WorldPersos: { kit: { tint: (_color, _amount) => "#fff", gloss: () => "#fff", edge: noop, oval: noop } },
    WorldArt: { FONT: "sans-serif", INK: "#111", COLORS: [{ body: "#987654" }], heart: noop },
    addEventListener: noop,
  };
  const context = vm.createContext({ window, document: { hidden: false, addEventListener: noop, createElement: noop }, matchMedia: () => ({ matches: false }), clearTimeout: noop, setTimeout: noop, Math, String, Number });
  vm.runInContext(read("gestes.js"), context, { filename: "gestes.js" });
  vm.runInContext(read("mouvement.js"), context, { filename: "mouvement.js" });
  return { window, calls, ctx2d };
}

const A = client();
const B = client();
assert.notEqual(A.window, B.window, "Each simulated client must have an isolated window");
assert.notEqual(A.window.WorldGestes, B.window.WorldGestes, "Gesture modules must not share client state");

// Assert the production sender and receiver still use the protocol exercised below.
assert.match(source, /send\(\{\s*t:\s*"ges",\s*g:\s*index,\s*\.\.\.\(target && \{ to: target\.id \}\)\s*\}\)/);
assert.match(source, /case "ges":\s*\{[\s\S]*?startGesture\(person, message\.g, message\.to, now\)/);
assert.match(source, /person\.gesture = \{ g: index, to: to \|\| "", at: now, until: now \+ def\.ms \}/);

const actorA = { id: "A", isMe: true, name: "Ada", look: { c: 0 }, anim: { turn: 1 }, body: { x: 100, y: 200 } };
const actorB = { id: "B", isMe: true, name: "Blaise", look: { c: 0 }, anim: { turn: -1 }, body: { x: 180, y: 204 } };
const remoteA = { ...actorA, isMe: false, anim: { turn: 1 }, body: { ...actorA.body } };
const remoteB = { ...actorB, isMe: false, anim: { turn: -1 }, body: { ...actorB.body } };
const relay = (from, to, target) => {
  const g = from.gesture;
  to.gesture = { g: g.g, to: g.to, at: g.at, until: g.until };
  if (target) to.gesture.to = target;
};

// A proposes a check; B replies. Both isolated clients independently pair the same two gestures.
actorA.gesture = { g: 5, to: "B", at: 1000, until: 2750 };
relay(actorA, remoteA, "B");
actorB.gesture = { g: 5, to: "A", at: 1120, until: 2870 };
relay(actorB, remoteB, "A");
assert.equal(B.window.WorldMotion.pair(actorB, remoteA, 1200, 1750), true);
assert.equal(A.window.WorldMotion.pair(actorA, remoteB, 1200, 1750), true);
assert.equal(actorA.gesture.until, 2950);
assert.equal(actorB.gesture.until, 2950);
assert.equal(actorA.gesture.paired, true);
assert.equal(actorB.gesture.paired, true);
assert.equal(A.window.WorldGestes.active(actorA, 1300), "check");
assert.equal(B.window.WorldGestes.active(remoteA, 1300), "check");

// Every gesture renders on the remote client, with an addressed target when supplied.
for (let index = 0; index < A.window.WorldGestes.LIST.length; index += 1) {
  const person = { ...remoteA, anim: { turn: 1 }, gesture: { g: index, to: "B", at: 1000, until: 5000 } };
  const target = { ...actorB, anim: { turn: -1 }, gesture: { g: index, to: "A", at: 1000, until: 5000 } };
  A.window.WorldGestes.fx(A.ctx2d, person, person.body.x, person.body.y, 160, 1800, { x: target.body.x, top: 160, person: target });
  assert.equal(A.window.WorldGestes.active(person, 1800), A.window.WorldGestes.LIST[index].id);
}
assert.ok(A.calls.length > 0, "Gesture rendering should issue canvas drawing calls");

// Unaddressed gesture remains local to its sender and is received independently by the other client.
actorA.gesture = { g: 0, to: "", at: 4000, until: 5800 };
actorB.gesture = { g: 2, to: "", at: 4000, until: 5900 };
relay(actorA, remoteA);
assert.equal(A.window.WorldGestes.active(actorA, 4100), "wave");
assert.equal(B.window.WorldGestes.active(remoteA, 4100), "wave");
assert.equal(B.window.WorldGestes.active(actorB, 4100), "kiss");

console.log("Gestes entre deux clients isolés : relais, duo check, rendu des 8 gestes OK.");
