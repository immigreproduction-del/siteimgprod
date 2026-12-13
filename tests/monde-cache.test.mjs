// Vérifie le préchauffage des ressources de cartes avec le réseau coupé et un cache HTTP simulé.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../public/monde/appli.js", import.meta.url), "utf8");
const start = source.indexOf("    const prepareMaps = async () => {");
const end = source.indexOf("\n    let warming;", start);
assert.ok(start >= 0 && end > start, "prepareMaps doit rester repérable pour le test hors ligne");
const code = source.slice(start, end);
const origin = "https://kafmonde.test";
const local = new Map();
const localStorage = {
  getItem(key) { return local.get(key) ?? null; },
  setItem(key, value) { local.set(key, String(value)); },
};
const scripts = [
  { src: `${origin}/monde/maps/lac.js?v=8` },
  { src: "https://elsewhere.test/monde/maps/externe.js" },
  { src: `${origin}/autre/app.js` },
];
const resources = ["/assets/monde/lac.webp?v=3", "/monde/maps/lac-extra.png", "/assets/monde/absent.webp"];
local.set("kafapp-catalogue-v1", JSON.stringify({ [scripts[0].src]: resources }));
local.set("kafapp-cartes", JSON.stringify({
  [resources[0]]: Date.now(),
  [resources[1]]: 0,
  [resources[2]]: 0,
}));

let requests = [];
let cacheHits = 0;
const httpCache = new Map([[`${origin}${resources[1]}`, "image-bytes"]]);
const fetch = async (input, options = {}) => {
  const url = new URL(input, `${origin}/`).href;
  requests.push({ url, options });
  if (httpCache.has(url)) {
    cacheHits += 1;
    const body = httpCache.get(url);
    if (typeof body === "string") return { ok: true, text: async () => body };
    let read = false;
    return { ok: true, body: { getReader: () => ({ read: async () => read ? { done: true } : (read = true, { done: false, value: new Uint8Array([1, 2, 3]) }) }) } };
  }
  throw new TypeError("offline: cache miss");
};
const now = Date.now();
const context = vm.createContext({
  URL,
  location: { origin, href: `${origin}/monde/` },
  document: { scripts },
  localStorage,
  fetch,
  Date: { now: () => now },
  setTimeout: (callback) => { callback(); return 1; },
  Promise,
  Object,
  Set,
  JSON,
});
const prepareMaps = vm.runInContext(`(async () => { ${code}\n return prepareMaps; })()`, context);
const run = await prepareMaps;

const result = await run();
assert.deepEqual(JSON.parse(JSON.stringify(result)), { files: 3, fetched: 2 });
assert.equal(requests.length, 2, "seules les ressources périmées doivent être demandées");
assert.deepEqual(requests.map(({ url }) => url), [`${origin}${resources[1]}`, `${origin}${resources[2]}`]);
assert.equal(cacheHits, 1, "la ressource est servie par le cache simulé");
assert.equal(JSON.parse(local.get("kafapp-cartes"))[resources[1]], now, "une lecture du cache renouvelle la date locale");
assert.equal(JSON.parse(local.get("kafapp-cartes"))[resources[2]], 0, "un cache manquant hors ligne n'est pas marqué comme téléchargé");
assert.equal(requests.some(({ url }) => url.includes("elsewhere") || url.includes("autre/app")), false);

// Catalogue invalide : le script lui-même est relu du cache HTTP, ses constantes d'URL sont analysées,
// puis les médias locaux sont réutilisés sans appeler le réseau.
local.set("kafapp-catalogue-v1", JSON.stringify({ [scripts[0].src]: ["https://elsewhere.test/private.webp"] }));
local.set("kafapp-cartes", "{}");
httpCache.set(scripts[0].src, 'const IMG = "/assets/monde/"; const photo = `${IMG}lac.webp?v=3`;');
requests = [];
cacheHits = 0;
const second = await run();
assert.deepEqual(JSON.parse(JSON.stringify(second)), { files: 1, fetched: 1 });
assert.equal(requests.length, 2);
assert.deepEqual(requests.map(({ url }) => url), [scripts[0].src, `${origin}/assets/monde/lac.webp?v=3`]);
assert.equal(requests[0].options.cache, "force-cache", "le catalogue est reconstruit en favorisant le cache HTTP");
assert.deepEqual(JSON.parse(local.get("kafapp-catalogue-v1"))[scripts[0].src], ["/assets/monde/lac.webp?v=3"]);
console.log("Cache cartes hors ligne : catalogue local, filtrage same-origin et ressources en cache vérifiés.");
