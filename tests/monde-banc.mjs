// Banc hors ligne du moteur 2D. Chaque appel crée un monde et un stockage isolés.
import fs from "node:fs";
import vm from "node:vm";

export function createTestWorld() {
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
    return { cloneNode(){return {...element(),width:this.width,height:this.height};}, style: {setProperty:noop}, classList: { contains: x => x === "kafapp", add:noop, remove:noop, toggle:noop },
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
  return {env,ctx,run,storage,element,noop};
}
