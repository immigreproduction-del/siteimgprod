// Exerce les mêmes flaques que le jeu, sans exposer de fonctions de test dans le client.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function meteo(phone = true) {
  let jeu;
  const vide = () => {};
  const env = vm.createContext({
    URLSearchParams, location: { search: "?meteo=pluie" },
    document: { documentElement: { classList: { contains: () => false } } },
    matchMedia: () => ({ matches: false }), MondeMobile: { phone },
    WorldMeteoScene: { creer: () => ({ arrive: vide, tick: vide, foudre: vide }) },
    WorldMeteoJeu: { creer(options) { jeu = options; return { arrive: vide, tick: vide, pres: 0 }; } },
    console: { error(message, error) { throw error; } },
  });
  env.window = env;
  for (const nom of ["climat", "meteo"]) {
    vm.runInContext(fs.readFileSync(new URL("../public/monde/" + nom + ".js", import.meta.url), "utf8"), env);
  }
  let now = 0;
  const tick = (map, dt = 16) => {
    now += dt;
    env.WorldMeteo.tick([], dt / 1000, now, 1782043200 + now / 1000, "kafville", map);
    Object.assign(env.WorldMeteo.etatSol, { eau: 1, neige: 0, glace: 0 });
  };
  return { env, tick, jeu, meteo: env.WorldMeteo };
}

const { tick, jeu, meteo: temps } = meteo();
const sol = { x1: 0, x2: 800, y1: 500, y2: 500, solid: true };
const place = { x: 200, r: 30 };
const carte = { surfaces: [sol], puddles: [place] };
tick(carte);
assert.equal(jeu.flaques().length, 1);
assert.equal(jeu.flaques()[0].y, 503);
assert.equal(jeu.flaques(), jeu.flaques(), "même liste pour le jeu et le rendu");
temps.etatSol.glace = 0.6;
assert.equal(jeu.flaques().length, 0);
for (const modif of [
  { puddles: undefined }, { puddles: [{ x: 30, r: 30 }] },
  { surfaces: [{ ...sol, solid: false }] }, { surfaces: [{ ...sol, seat: true }] },
  { surfaces: [{ ...sol, y2: 680 }] }, { surfaces: [{ ...sol, x2: 232 }] },
  { surfaces: [sol, { ...sol, x1: 215, y1: 390, y2: 390 }] },
  { waters: [{ x1: 232, x2: 450, y: 510 }] },
]) {
  tick({ ...carte, ...modif });
  assert.equal(jeu.flaques().length, 0, JSON.stringify(modif));
}
tick({ ...carte, puddles: [place, { x: 262, r: 30 }] });
assert.equal(jeu.flaques().length, 1, "les contours ne se chevauchent pas");
const allee = { walk: true, x1: 50, x2: 600, y1: 440, y2: 550, back: (x) => x > 225 ? 510 : 455 };
tick({ depth: () => 1, climbs: [allee], puddles: [
  { ...place, y: 500 }, { ...place, y: 548 }, { ...place, x: 65, y: 510 }, { ...place, y: 530 },
] });
assert.deepEqual(Array.from(jeu.flaques(), (f) => f.y), [530]);

for (const phone of [true, false]) {
  const w = meteo(phone), normal = w.jeu.qualite();
  w.tick(carte, 900);
  assert.equal(w.jeu.qualite(), normal);
  for (let i = 0; i < 20; i++) w.tick(carte, 100);
  assert.equal(w.jeu.qualite() < normal, phone);
  for (let i = 0; i < 500; i++) w.tick(carte, 16);
  assert.equal(w.jeu.qualite(), normal);
}
// À la réception d’un saut, le bord ne mouille les pieds que si la flaque est assez pleine.
function eclabousse(x, eau) {
  const { env } = meteo();
  let splash = false;
  env.WorldPhysics = { KEY: { jump: 1 } };
  env.WorldSound = { play: (nom) => { splash = nom === "splash"; } };
  env.WorldClimat = { ...env.WorldClimat, tornadeA: () => null };
  vm.runInContext(fs.readFileSync(new URL("../public/monde/meteo-jeu.js", import.meta.url), "utf8"), env);
  const jeu = env.WorldMeteoJeu.creer({
    flaques: () => [{ x: 200, y: 503, r: 30, h: 4.2, seuil: 0.2 }],
    eau: () => eau, qualite: () => 1,
  });
  const p = { body: { x, y: 492, ground: false, vx: 0, vy: 500 } };
  const m = { region: "ville", lieu: "kafville", p: { vent: 0 }, souffle: 0 };
  jeu.tick([p], 0.016, 123, m, {});
  Object.assign(p.body, { y: 500, ground: true, vy: 0 });
  jeu.tick([p], 0.016, 123.016, m, {});
  return splash;
}
assert.equal(eclabousse(200, 0), false);
assert.equal(eclabousse(200, 0.3), true);
assert.equal(eclabousse(222, 0.3), false);
assert.equal(eclabousse(222, 1), true);
assert.equal(eclabousse(232, 1), false);
console.log("Météo, placement et cadence OK");
