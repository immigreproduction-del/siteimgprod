import assert from "node:assert/strict";
import {createTestWorld} from "./monde-banc.mjs";
const {env,ctx,run} = createTestWorld();

run("fete.js");
run("carnet.js");
const postalStops = [
  ["kafville", 1005, 523],
  ["foret", 410, 521],
  ["toits", 475, 631],
  ["plage", 157, 533],
  ["sahara", 763, 511],
  ["sommet", 810, 442],
];
const postman = { id: "facteur-terrain" };
const { create, step, STEP, KEY } = env.WorldPhysics;
const collected = [];
for (const [seasonIndex, season] of ["normal", "noel"].entries()) {
  env.WorldFete.choose(season);
  for (const [stopIndex, [id, x, y]] of postalStops.entries()) {
    const map = env.WorldMaps[id];
    await env.WorldMaps.loadArt(map);
    // Le premier rendu lance le chargement du décor, le second applique sa géométrie.
    map.paintBack(ctx);
    map.paintBack(ctx);
    if (["kafville", "foret", "toits"].includes(id)) {
      assert.equal((map.img.place ?? map.img.decor).src.includes("-noel"), season === "noel", id);
    }
    const body = create(map.spawn);
    postman.body = body;
    const departure = 100;
    env.WorldCarnet.tick(map, postman, departure, STEP);
    env.KafPoste.draw(ctx, map, departure, postman, true);
    let holdJumpUntil = 0;
    const reached = () => body.ground && Math.abs(body.x - x) < 10 && Math.abs(body.y - y) < 12;
    for (let frame = 1; frame <= 12 / STEP && !reached(); frame++) {
      const dx = x - body.x;
      body.k = Math.abs(dx) < 9 ? 0 : dx < 0 ? KEY.left : KEY.right;
      if (id === "sommet" && body.y > y) body.k |= KEY.up;
      // Sur les cartes en coupe, un obstacle qui arrête la marche se franchit d'un saut.
      if (id !== "sommet" && body.k && frame > 30 && body.ground &&
          Math.abs(body.vx) < 20 && holdJumpUntil < frame) {
        holdJumpUntil = frame + 45;
      }
      if (holdJumpUntil >= frame) body.k |= KEY.jump;
      map.t = departure + frame * STEP;
      step(body, map);
    }
    const label = id + " (" + season + ")";
    assert.ok(reached(), label + " · position atteinte : " + body.x + ", " + body.y);
    if (id === "sommet") assert.ok(body.aisle, label + " · sentier en profondeur");
    assert.deepEqual(Array.from(env.WorldCarnet.progress(postman.id).post ?? []), collected, label);
    env.KafPoste.draw(ctx, map, Math.max(map.t, departure + 5), postman, true);
    collected.push(stopIndex + 6 * seasonIndex);
    assert.deepEqual(Array.from(env.WorldCarnet.progress(postman.id).post ?? []), collected, label);
  }
}
env.WorldFete.choose("normal");
console.log("Douze livraisons atteintes et ramassées depuis les points d’arrivée.");

