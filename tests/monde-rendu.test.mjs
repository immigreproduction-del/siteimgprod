import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = name => readFileSync(new URL("../public/monde/" + name + ".js", import.meta.url), "utf8");
const noop = () => {};

test("Les filaments sous l'eau gardent leur couleur et leur raccord entre deux images", () => {
  const frames = [];
  const ctx = {
    save: noop, restore: noop, translate: noop, transform: noop, drawImage: noop,
    beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop, clip: noop, ellipse: noop, fill: noop,
    getTransform: () => ({ a: 1 }), clearRect: noop, setTransform: noop,
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: image => frames.push(image.data.slice()),
  };
  const window = {};
  const document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  vm.runInNewContext(source("eau"), { window, document });
  const pond = { kind: "pond", x1: 0, x2: 480, y: 120, bottom: 270 };
  const bed = [[0, 270], [480, 270]];
  for (const t of [0, 0.01, 0.25]) {
    window.WorldWater.update(pond, t, [], bed);
    window.WorldWater.pond(ctx, pond, bed, {}, 1);
  }
  assert.equal(frames.length, 2, "la texture est réutilisée pendant le même pas de 1/24 s");
  // Valeurs de référence avant optimisation, sur les bords et au centre de la texture.
  for (const frame of frames) {
    assert.equal(frame.length, 168 * 88 * 4);
    assert.deepEqual([...frame.slice(24, 27)], [134, 246, 255]);
  }
  const alpha = frame => [6, 9 * 168, 78 * 168 + 167, 7400].map(i => frame[4 * i + 3]);
  assert.deepEqual(alpha(frames[0]), [178, 176, 3, 240]);
  assert.deepEqual(alpha(frames[1]), [187, 255, 42, 199]);
});

test("La piste respecte les distances strictes et plafonne la lueur à quatre voisins", () => {
  // Isoler le dessin sans démarrer le client réseau ni le reste de l'application.
  const app = source("app");
  const start = app.indexOf("const TOGETHER");
  const end = app.indexOf("\n  }", app.indexOf("function danceFloor", start));
  const draw = vm.runInNewContext(app.slice(start, end + 4) + "\ndanceFloor");
  const radii = [];
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    save: noop, restore: noop, beginPath: noop, fill: noop, moveTo: noop, lineTo: noop, closePath: noop,
    createRadialGradient: gradient, createLinearGradient: gradient,
    ellipse: (x, y, radius) => radii.push(radius),
  };
  const dancer = (x, y) => ({ body: { x, y, dance: true, ground: true } });
  draw(ctx, [dancer(0, 0), dancer(170, 0), dancer(0, 60), { ...dancer(1, 1), vanish: true }], 0);
  assert.deepEqual(radii, []);
  draw(ctx, [dancer(0, 0), dancer(169, 59)], 0);
  assert.deepEqual(radii, [31 * 1.18, 31 * 1.18]);
  radii.length = 0;
  draw(ctx, Array.from({ length: 8 }, (_, i) => dancer(i, 0)), 0);
  assert.deepEqual(radii, Array(8).fill(46 * 1.18));
});
