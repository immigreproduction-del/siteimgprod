const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const http = require("node:http");
const root = path.resolve(__dirname, "..");
const source = (name) => fs.readFileSync(path.join(root, name), "utf8");
const block = (text, start, end) => {
  const from = text.indexOf(start), to = text.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from);
  return text.slice(from, to);
};
const app = source("public/social-app.js");

async function responseDeadlines() {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url === "/api/slow") {
      res.write('{"ok":');
      const timer = setTimeout(() => res.end("true}"), 500);
      res.on("close", () => clearTimeout(timer));
    } else res.end('{"ok":true}');
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const [text, end] of [[app, "  async function api("], [source("public/social-hub.js"), "  function readShuffleCycle("]]) {
      const activeReadRequests = new Map();
      const context = vm.createContext({
        setTimeout: (callback, ms) => setTimeout(callback, ms).unref(), clearTimeout,
        fetch: (url, opts) => fetch(new URL(url, origin), opts), AbortController, activeReadRequests,
        URL, Request, DOMException, location: new URL(origin), navigator: {}, matchMedia: () => ({ matches: true }),
        document: { documentElement: { classList: { add() {} } } },
      });
      context.window = context;
      vm.runInContext(source("public/social-app-bootstrap.js"), context);
      vm.runInContext(block(text, "  async function fetchWithTimeout(", end), context);
      await assert.rejects(context.fetchWithTimeout(`${origin}/api/slow`, {}, 120), /abort|chargement/i);
      assert.equal(activeReadRequests.size, 0, "A timed-out read must release its loading lock");
      const response = await context.fetchWithTimeout(`${origin}/api/fast`, {}, 1000);
      assert.deepEqual(await response.json(), { ok: true }, "A later request must recover");
    }
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

async function profileRaces() {
  const pending = [];
  const state = { user: { id: "me" }, profileId: "", profileUsername: "", profilePayload: null, profileRequestId: 0 };
  const view = { innerHTML: "" };
  const context = vm.createContext({ state, $: () => view, escapeHtml: String, showToast() {}, renderProfileView() { view.innerHTML = state.profilePayload.profile.id; }, api: () => new Promise((resolve, reject) => pending.push({ resolve, reject })) });
  vm.runInContext(block(app, "  function loadProfile(", "  function renderProfileView("), context);
  const first = context.loadProfile("a"), second = context.loadProfile("b");
  assert.equal(context.loadProfile("b"), second, "Identical concurrent reads must share a request");
  pending[1].resolve({ profile: { id: "b" } });
  await second;
  pending[0].resolve({ profile: { id: "a" } });
  await first;
  assert.equal(state.profilePayload.profile.id, "b", "An older response must not replace the selected profile");
  const refresh = context.loadProfile("b");
  pending[2].reject(Object.assign(new Error("Offline"), { status: 503 }));
  await refresh;
  assert.equal(view.innerHTML, "b", "A temporary failure must preserve the displayed profile");
  const missing = context.loadProfile("missing");
  pending[3].reject(Object.assign(new Error("Missing"), { status: 404 }));
  await missing;
  assert.match(view.innerHTML, /Profil introuvable/);
  const unavailable = context.loadProfile("unavailable");
  pending[4].reject(Object.assign(new Error("Offline"), { status: 503 }));
  await unavailable;
  assert.doesNotMatch(view.innerHTML, /Profil introuvable/);
  assert.match(view.innerHTML, /Réessayer/);
}

function imageGestures() {
  const handlers = {};
  let closed = 0;
  const mediaZoom = { pointers: new Map(), scale: 1 };
  const image = { addEventListener(name, handler) { handlers[name] = handler; }, setPointerCapture() {} };
  const context = vm.createContext({ mediaZoom, performance: { now: () => 100 }, resetMediaZoom() { mediaZoom.pointers.clear(); mediaZoom.scale = 1; }, renderMediaZoom() {}, mediaPointerDistance: () => 20, clampMediaZoomScale: (scale) => scale, closeMediaLightbox() { closed += 1; } });
  vm.runInContext(block(app, "  function bindMediaZoom(", "  function openMediaLightbox("), context);
  const send = (type, pointerId, clientX = 0, clientY = 0) => handlers[type]({ type, pointerId, clientX, clientY });
  context.bindMediaZoom(image);
  send("pointerdown", 1); send("pointerup", 1);
  assert.equal(closed, 1, "A simple tap must close the photo");
  context.bindMediaZoom(image);
  send("pointerdown", 1); send("pointermove", 1, 25); send("pointerup", 1, 25);
  assert.equal(closed, 1, "Dragging must not close the photo");
  context.bindMediaZoom(image);
  send("pointerdown", 1); send("pointerdown", 2, 20); send("pointerup", 2, 20); send("pointerup", 1);
  assert.equal(closed, 1, "Pinching must not close the photo");
  context.bindMediaZoom(image);
  send("pointerdown", 1); send("pointercancel", 1); send("pointerup", 1);
  assert.equal(closed, 1, "A cancelled gesture must not close the photo");
}

(async () => {
  await responseDeadlines();
  await profileRaces();
  imageGestures();
  console.log("Interrupted response bodies recover; profile races, deduplication and transient failures verified.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
