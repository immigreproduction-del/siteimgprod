import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("Le réveil garde la session active, rétablit une connexion muette et respecte une déconnexion définitive", async () => {
  const window = new EventTarget(), document = new EventTarget();
  const sockets = [], timers = new Set();
  class WebSocket {
    static OPEN = 1;
    constructor() { sockets.push(this); }
    open() { this.readyState = 1; this.onopen(); }
    send(text) { assert.equal(text, "ping"); }
    close() { this.readyState = 3; this.onclose({ code: 1000 }); }
  }
  vm.runInNewContext(readFileSync(new URL("../public/online-client.js", import.meta.url), "utf8"), {
    window, document, WebSocket, performance, queueMicrotask,
    fetch: async () => Response.json({ ticket: "test" }),
    setTimeout: fn => { timers.add(fn); return fn; }, clearTimeout: fn => timers.delete(fn),
    setInterval: () => 1, clearInterval() {}
  });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const wake = () => window.dispatchEvent(new Event("kafmonde-resume"));
  const connection = window.ImmigreOnline.open("/world/foret", {}, { background: true });
  await flush();
  sockets[0].open();
  wake();
  sockets[0].onmessage({ data: "pong" });
  assert.equal(timers.size, 0);
  assert.equal(connection.online, true);
  wake();
  window.dispatchEvent(new Event("online"));
  assert.equal(timers.size, 1);
  [...timers][0]();
  await flush();
  assert.equal(sockets.length, 2);
  sockets[1].open();
  sockets[1].onclose({ code: 4000 });
  wake();
  await flush();
  assert.equal(sockets.length, 2);
  assert.equal(connection.online, false);
});
