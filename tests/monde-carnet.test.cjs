const assert = require("node:assert/strict");
const fs = require("node:fs");
const carnet = fs.readFileSync("public/monde/carnet.js", "utf8");
const css = fs.readFileSync("public/monde/carnet.css", "utf8");
const badges = carnet.match(/const BADGES = \[([\s\S]*?)\n  \];/)[1];
const labels = [...badges.matchAll(/title: "([^"]+)"/g)].map(m => m[1]);
assert.ok(labels.includes("Service après-vente"));
assert.equal(new Set(labels).size, labels.length, "Deux distinctions portent le même nom");

assert.match(carnet, /data-view="scenes"[^>]*>[^<]*<span>05<\/span>Scènes/);
assert.match(carnet, /window\.KafRecits\?\.list\?\.\(\)\s*\|\|\s*\[\]/);
assert.match(carnet, /variant\("Solo",\s*1,/);
assert.match(carnet, /variant\("À deux",\s*2,/);
assert.match(carnet, /variant\("Solo",\s*4,/);
assert.match(carnet, /variant\("À deux",\s*8,/);
assert.match(carnet, /window\.WorldRoute\.select\(destination\.dataset\.destination\)/);
for (const section of ["wc-journal", "wc-characters", "wc-objects", "wc-season-note", "wc-scenes"]) {
  assert.ok(carnet.includes(section), `la section ${section} est reliée au rendu`);
}
assert.match(css, /\.wc-scene-card\.wc-scene-holiday/);
assert.match(css, /\.wc-panel\.wc-winter \.wc-scene-card/);
console.log("Carnet Kafmonde : sections, progressions scènes et habillage Noël présents.");
