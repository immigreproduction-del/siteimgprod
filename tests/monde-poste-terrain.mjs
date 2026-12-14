import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const root = new URL("../public/monde/", import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), "utf8");
const noop = () => {};
const gradient = { addColorStop: noop };
class ImageData {constructor(w,h){ this.data = new Uint8ClampedArray(w*h*4); }}
const ctx = new Proxy({
  createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  measureText: text => ({ width: String(text).length * 8 }),
  createImageData:(w,h)=>new ImageData(w,h), getImageData: (x,y,w,h) => new ImageData(w,h),
  getTransform: () => ({ a:1, d:1, e:0, f:0 }),
}, { get: (o,k) => o[k] ?? noop });
function element() {
  return { style: {setProperty:noop}, classList: { contains: x => x === "kafapp", add:noop, remove:noop, toggle:noop },
    getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720}), width:1280, height:720, dataset:{}, getContext:()=>Object.create(ctx), appendChild:noop, append:noop, before:noop, after:noop,
    addEventListener:noop, setAttribute:noop, querySelector:()=>null, querySelectorAll:()=>[] };
}
ctx.canvas = element();
const storage = new Map();
const env = vm.createContext({console, Event, dispatchEvent:noop, ImageData, location:new URL("http://localhost/monde/?appli"), URL, URLSearchParams, performance,
  navigator:{userAgent:""}, localStorage:{ getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v) },
  document:{ ...element(), body:element(), documentElement:element(), createElement:element, getElementById:element },
  Image:class { get src(){return this.uri} set src(s){ this.uri=s; this.width=1672; this.height=941; this.complete=true; this.onload?.(); } decode(){return Promise.resolve()} },
  fetch:async()=>({ok:false}), DOMMatrix:class {translateSelf(){return this} scaleSelf(){return this}},
  CanvasRenderingContext2D:class {get shadowBlur(){return 0} set shadowBlur(v){}}, Path2D: class {constructor(){return ctx}}, requestAnimationFrame:noop, addEventListener:noop,
  setTimeout:noop, clearTimeout:noop, setInterval:noop, clearInterval:noop, matchMedia:()=>({matches:false}) });
env.window = env;
const run = file => vm.runInContext(read(file),env,{filename:file});
for (const [,file] of read("index.html").matchAll(/<script src="\/monde\/([^"?]+\.js)\?v=/g)) {
  if(file === "screen.js") break;
  run(file);
}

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

