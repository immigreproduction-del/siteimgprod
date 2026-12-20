// Le calcul des ondes et la nage doivent fonctionner sans Canvas ni horloge système.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const env = vm.createContext({});
env.window = env;
for (const name of ["physics", "eau"]) {
  const file = new URL("../public/monde/" + name + ".js", import.meta.url);
  vm.runInContext(fs.readFileSync(file, "utf8"), env);
}
const { WorldWater: water, WorldPhysics: physics } = env;
const zone = () => ({ x1: 0, x2: 480, y: 120, bottom: 270, kind: "sea" });
const residual = (z, x, t) => water.offset(z, x, t) - water.swell(z, x, t);

function wave(hz) {
  const z = zone();
  water.update(z, 0, []);
  water.impulse(z, 240, 400, 28);
  const samples = [];
  for (let frame = 1; frame <= hz * 6; frame++) {
    const t = frame / hz;
    water.update(z, t, []);
    assert.equal(water.surface(z, 0, t), z.y);
    assert.equal(water.surface(z, z.x2, t), z.y);
    if (frame % (hz / 6) === 0) samples.push(residual(z, 312, t));
    assert.ok(Math.abs(residual(z, 168, t) - residual(z, 312, t)) < 1e-5);
  }
  assert.ok(Math.abs(samples[1]) > 0.1, "l'onde rejoint un point distant");
  assert.ok(Math.abs(samples.at(-1)) < 0.08, "l'eau redevient calme");
  return samples;
}
assert.deepEqual(wave(30), wave(144));

// Une berge en pente doit freiner le front d'onde sans modifier la houle
// utilisée pour les collisions ni dépendre du sens de propagation.
function arrival(depth, reverse) {
  const z = zone();
  const bed = [[0, z.y + depth], [480, z.y + depth]];
  const x = reverse ? 300 : 180;
  water.update(z, 0, [], bed);
  water.impulse(z, reverse ? 400 : 80, 400, 28);
  for (let frame = 1; frame <= 120; frame++) {
    const t = frame / 60;
    water.update(z, t, [], bed);
    if (Math.abs(residual(z, x, t)) > 0.5) return frame;
  }
  assert.fail("le front d'onde n'a pas atteint la sonde");
}
const shallow = arrival(15, false);
assert.ok(shallow > arrival(90, false) * 1.5);
assert.equal(shallow, arrival(15, true));

// Deux écrans, dont un seul a vu une perturbation locale. Même trajectoire
// du personnage, vitesse d'entrée mesurée avant le freinage, puis sortie par saut.
function dive(disturbed) {
  const z = zone();
  const map = { waters: [z], walls: [0, 480], surfaces: [], t: 0 };
  const body = physics.create({ x: 240, y: 30 });
  body.time = 5;
  const crowd = [{ body }];
  const path = [];
  let peak = 0;
  for (let frame = 0; frame < 180; frame++) {
    map.t = frame / 60;
    physics.advance(body, map, 1 / 60);
    water.update(z, map.t, crowd);
    if (disturbed && frame === 40) water.impulse(z, 210, 510);
    peak = Math.max(peak, Math.abs(residual(z, 276, map.t)));
    path.push(body.y);
  }
  assert.ok(peak > 0.5 && body.splashSpeed > 600);
  assert.ok(body.swim && Math.abs(body.y - z.y - 18) < 7);
  body.k = physics.KEY.jump;
  physics.advance(body, map, 0.1);
  assert.ok(!body.swim && body.y < z.y);
  water.update(z, 90, []);
  assert.ok(Math.abs(residual(z, 240, 90)) < 1e-5, "pas de remous périmés au retour");
  return path;
}
assert.deepEqual(dive(false), dive(true));
console.log("Eau 2D : propagation, amortissement, cadence, nage et saut vérifiés.");
