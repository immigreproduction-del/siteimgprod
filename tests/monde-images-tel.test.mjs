// Les versions téléphone des illustrations du Kafmonde (scripts/monde-images-tel.py) : toutes là, et refaites quand la source change.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const maps = read("public/monde/maps.js").toString();
const names = [...maps.match(/const TEL = new Set\(\[([\s\S]*?)\]\)/)[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const prints = JSON.parse(read("scripts/monde-images-tel.json"));

test("chaque illustration de la liste a sa version téléphone, à jour", () => {
  assert.ok(names.length > 40);
  for (const name of names) {
    assert.ok(existsSync(new URL(`public/assets/monde/${name}-tel.webp`, root)), `${name}-tel.webp manque`);
    const print = createHash("sha256").update(read(`public/assets/monde/${name}.webp`)).digest("hex").slice(0, 16);
    assert.equal(prints[name], print, `${name} a changé : relancer python scripts/monde-images-tel.py`);
  }
});

test("une image de décor n'est jamais peinte avant d'être décompressée (Safari dessinerait du vide)", () => {
  assert.match(maps, /if \(decode\) arrived\(image, keep\)/);
  for (const name of ["foret", "gare", "kafe", "kafville", "plage", "studio", "supermarche", "toits", "chalet", "pistes", "saloon"]) {
    const map = read(`public/monde/maps/${name}.js`).toString();
    assert.match(map, /Maps\.arrived\(next, /, name);
    assert.doesNotMatch(map, /next\.onload =/, name);
  }
});
