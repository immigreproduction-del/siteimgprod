// L'ouverture du Kafmonde (public/monde/ouverture.js) : elle demande le décor de l'Accueil à l'adresse exacte de sa carte.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../public/monde/${path}`, import.meta.url), "utf8");

test("le décor demandé d'avance est bien celui de Kafville", () => {
  const early = read("ouverture.js");
  const map = read("maps/kafville.js");
  for (const [key, name] of [["normal", "PLACE_SRC"], ["noel", "NOEL_SRC"]]) {
    const src = map.match(new RegExp(`const ${name} = "([^"]+)"`))[1];
    assert.ok(early.includes(`${key}: "${src}"`), `${key} : ${src} attendu dans ouverture.js`);
    const phone = src.split("?")[0].replace(".webp", "-tel.webp");
    assert.ok(existsSync(new URL(`../public${phone}`, import.meta.url)), `${phone} manque`);
  }
});

test("ouverture.js passe avant tout le reste, sans defer", () => {
  const page = read("index.html");
  assert.match(page, /<script src="\/monde\/ouverture\.js\?v=\d+"><\/script>/);
  assert.ok(page.indexOf("ouverture.js") < page.indexOf("<body>"));
});
