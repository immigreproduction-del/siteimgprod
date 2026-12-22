import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../public/monde/compte.js", import.meta.url), "utf8");

// Un appareil : son localStorage, et un compte partagé qui répond comme /api/monde-save.
function device(account) {
  const map = new Map();
  const localStorage = {
    get length() { return map.size; }, key: i => [...map.keys()][i],
    getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k)
  };
  const window = {};
  vm.runInNewContext(source, {
    window, localStorage, document: { addEventListener() {} }, navigator: {}, addEventListener() {}, setInterval() {},
    setTimeout, clearTimeout, AbortController, AbortSignal: { timeout: () => undefined }, Blob,
    fetch: async (url, options) => {
      if (options.method !== "POST") return Response.json({ userId: "a", at: account.at, data: account.data });
      const body = JSON.parse(options.body);
      const rev = data => data?.["monde-sac-rev-a"] || "";
      if (account.data && (body.at < account.at || rev(body.data) !== rev(account.data))) return Response.json({}, { status: 409 });
      Object.assign(account, body);
      return Response.json({ ok: true });
    }
  });
  const bag = value => value ? map.set("monde-sac-a", JSON.stringify(value)) : JSON.parse(map.get("monde-sac-a"));
  return { map, bag, ...window.WorldCompte };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 20));

test("Un achat fait sur un autre appareil survit à un échange", async () => {
  const account = { at: 0, data: null };
  const pc = device(account), phone = device(account);
  pc.bag({ pomme: 2 });
  await pc.sync(); await settle();
  await phone.sync(); await settle();
  assert.deepEqual(phone.bag(), { pomme: 2 });

  // Le serveur transfère une pomme contre un cola ; le PC l'apprend, le téléphone non.
  account.data = { "monde-sac-a": JSON.stringify({ pomme: 1, cola: 1 }), "monde-sac-rev-a": "echange-1" };
  pc.bag({ pomme: 1, cola: 1 });
  pc.map.set("monde-sac-rev-a", "echange-1");
  pc.traded("pomme", "cola");
  assert.equal(await pc.push(false, true), true);
  assert.deepEqual(pc.bag(), { pomme: 1, cola: 1 });

  phone.bag({ pomme: 2, pizza: 1 });
  assert.equal(await phone.push(), true);
  assert.deepEqual(phone.bag(), { pomme: 1, cola: 1, pizza: 1 });
  assert.deepEqual(JSON.parse(account.data["monde-sac-a"]), { pomme: 1, cola: 1, pizza: 1 });
});

test("Un achat gardé avant de recharger la page n'est pas écrasé par l'échange", async () => {
  const account = { at: 0, data: null };
  const phone = device(account);
  phone.bag({ pomme: 2 });
  await phone.sync(); await settle();
  account.at = Date.now() + 1000;
  account.data = { "monde-sac-a": JSON.stringify({ pomme: 1 }), "monde-sac-rev-a": "echange-2" };
  phone.bag({ pomme: 2, pizza: 1 });
  await phone.sync(); await settle();
  assert.deepEqual(phone.bag(), { pomme: 1, pizza: 1 });
});

test("Les missions gardent le compteur le plus avancé", async () => {
  const key = "kafmonde-missions:2026-12-22:walk-500,maps-7";
  const account = { at: Date.now() + 1000, data: { [key]: JSON.stringify({ p: { "walk-500": 300 }, maps: ["plage"] }) } };
  const phone = device(account);
  phone.map.set(key, JSON.stringify({ p: { "walk-500": 120, "jump-30": 4 }, maps: ["foret"] }));
  await phone.sync(); await settle();
  assert.deepEqual(JSON.parse(phone.map.get(key)), { p: { "walk-500": 300, "jump-30": 4 }, maps: ["plage", "foret"] });
});
