// Banc hors ligne du moteur 2D. Le Canvas factice vérifie les appels, pas le rendu des pixels.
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
  Image:class { set src(s){ this.width=1672; this.height=941; this.complete=true; this.onload?.(); } decode(){return Promise.resolve()} },
  fetch:async()=>({ok:false}), DOMMatrix:class {translateSelf(){return this} scaleSelf(){return this}},
  CanvasRenderingContext2D:class {get shadowBlur(){return 0} set shadowBlur(v){}}, Path2D: class {constructor(){return ctx}}, requestAnimationFrame:noop, addEventListener:noop,
  setTimeout:noop, clearTimeout:noop, setInterval:noop, clearInterval:noop, matchMedia:()=>({matches:false}) });
env.window = env;
const run = file => vm.runInContext(read(file),env,{filename:file});
for (const [,file] of read("index.html").matchAll(/<script src="\/monde\/([^"?]+\.js)\?v=/g)) {
  if(file === "screen.js") break;
  run(file);
}
for (const name of ["escales","carnet","plan","mouvement"]) run(name+".js");
const skyState = env.WorldSky.state();
let night = false;
env.WorldSky.state = () => ({...skyState, light:night?0:1, hour:night?0:14, night:night?1:0});
const maps = Object.values(env.WorldMaps);
assert.ok(maps.length>=30);
const errors=[];
let positions=0;
for(const map of maps) {
  try {
    await env.WorldMaps.loadArt(map);
    const crowd = [0,1,2].map(n=>({id:"test"+n, name:"Joueur "+n, isMe:n===0,player:true,look:{c:0,dn:5},anim:{},bubbles:[],offsetX:0,offsetY:0,
      body:env.WorldPhysics.create({x:map.spawn.x+45*n,y:map.spawn.y})}));
    for(const paint of ["paintSky","paintBack","paintFront"]) map[paint]?.(ctx);
    for(let i=0;i<6;i++) {
      night=!!(i%2);
      const t=1800000015+i/30;
      crowd.t=map.t=t;
      for(const {body:b} of crowd) {
        b.ground=map.surfaces?.[0]; b.vx=i===1?230:0; b.dance=i===2;
        b.k=i===3?env.WorldPhysics.KEY.down:0; b.swim=i===4; b.sit=i===5;
        if(i===1)b.landed=t;
      }
      map.animateSky?.(ctx,t); map.animate?.(ctx,t,crowd); map.animateFront?.(ctx,t,crowd);
      map.animateLight?.(ctx,t,env.WorldSky.state());
      env.WorldEscales.draw(ctx,map,t,crowd,false);
      if(i===2)env.WorldEscales.ensemble(ctx,crowd,t,170,false);
      env.WorldCarnet.tick(map,crowd[0],t,1/30);
    }
    // Passer sur chaque plateforme, puis actionner ↓ à plusieurs. L'horloge avance même hors réseau.
    if(process.argv.includes("--parcours")) {
      const people = new Map(crowd.map(p=>[p.id,p]));
      const floors = (map.surfaces||[]).filter(s=>Number.isFinite(s.x1+s.x2+s.y1));
      for(const ground of floors) {
        const stops=Math.max(1,Math.ceil(Math.abs(ground.x2-ground.x1)/70));
        for(let stop=0;stop<stops;stop++){
          const x=ground.x1+(ground.x2-ground.x1)*(stop+.5)/stops;
          positions++;
          night = process.argv.includes("--nuit");
          for(let action=0;action<3;action++){
            const t=map.t+=0.08;
            crowd.t=t;
            for(const [j,p] of crowd.entries()){
              const b=p.body;
              b.x=x+(j===2?-35:j*38); b.y=env.WorldPhysics.surfaceY(ground,b.x,t) ?? ground.y1;
              b.prevX=b.x; b.prevY=b.y; b.time=t; b.ground=ground;
              b.k=action?env.WorldPhysics.KEY.down:0; b.dance=action===1&&j===2; b.swim=!!env.WorldPhysics.waterAt(map,b.x,b.y);
              b.sit=action===2 || (action===1&&j===1); b.vx=action?0:245; b.vy=0;
              if(!action) b.landed=t;
              if(action===2) b.bounced=t;
              env.WorldMotion.step(p,0.08,t*1000,people);
            }
            map.animate?.(ctx,t,crowd); map.animateFront?.(ctx,t,crowd);
          }
        }
      }
    }
  } catch(e) {errors.push(map.id+" "+e.stack.split("\n").slice(0,2).join(" "));}
}
if(positions)console.log(positions+" positions simulées");
assert.deepEqual(errors,[]);
console.log(maps.length+" cartes, 3 personnages simulés, couches jour/nuit OK");

const route = (from, to) => Array.from(env.WorldRoute.between(from, to));
const way = route("kafville","studio");
assert.equal(way[0], "kafville");
assert.equal(way.at(-1), "studio");
assert.deepEqual(route("kafville","inconnue"), []);
let paths=0;
for(const from of maps) for(const to of maps) {
  const path=route(from.id,to.id);
  if(!path.length)continue;
  assert.equal(path[0],from.id);
  assert.equal(path.at(-1),to.id);
  assert.equal(new Set(path).size,path.length);
  for(let i=1;i<path.length;i++)assert.ok(env.WorldMaps[path[i-1]].exits.some(exit=>exit.to===path[i]));
  paths++;
}
const player={id:"test0",body:{x:1,y:1,ground:{}}};
env.WorldCarnet.piano();
env.WorldCarnet.tick(env.WorldMaps.studio,player,1800000100,0.1);
const record = id => JSON.parse(storage.get("monde-carnet-exploration-v1:"+id));
assert.ok(record("test0").titles.includes("piano"));
assert.equal(record("test0").places.length,maps.length);
player.id="second";
env.WorldCarnet.tick(env.WorldMaps.studio,player,1800000101,0.1);
assert.deepEqual(record("second").titles,["premiers-pas"]);
console.log(paths+" itinéraires valides, carnets des deux comptes indépendants.");

const actor={body:env.WorldPhysics.create({x:120,y:20}),anim:{}};
for(const hz of [30,60,144]){
  actor.anim={};
  for(let n=0;n<3*hz;n++){
    const b=actor.body; b.vx=n<hz?310:0; b.vy=n<hz?400:0; b.ground=n>=hz?{}:null;
    const before=JSON.stringify(b);
    env.WorldMotion.step(actor,1/hz,n/hz*1000,new Map());
    assert.equal(JSON.stringify(b),before);
    assert.ok(Math.abs(actor.anim.impulse.lean)<=.16);
    assert.ok(Math.abs(actor.anim.impulse.press)<=.085);
  }
  assert.ok(Math.abs(actor.anim.impulse.lean)<1e-4);
}
console.log("Inertie à 30, 60 et 144 Hz sans modification de la physique.");

for(const g of [5,6]){
  const a={id:"a",gesture:{to:"b",g,at:4000}}, b={id:"b",gesture:{to:"a",g,at:100}};
  assert.equal(env.WorldMotion.pair(a,b,4000,1800),true);
  assert.deepEqual(a.gesture.until,b.gesture.until);
  assert.equal(env.WorldMotion.pair(a,b,4100,1800),false);
  for(const [to,kind,at] of [["c",g,500],["a",g===5?6:5,500],["a",g,0]]){
    const c={id:"a",gesture:{to:"b",g,at:6200}}, d={id:"b",gesture:{to,g:kind,at}};
    assert.equal(env.WorldMotion.pair(c,d,6200,1800),false);
  }
}
let offers=0, replies=0;
env.document.body.append=bar=>{offers++;env.bar=bar;};
env.document.createElement=()=>({...element(),remove:noop, append(...kids){this.kids=kids;}});
env.kafappDnd={get:()=>true};
env.WorldMotion.invite({name:"A"},5,()=>replies++);
assert.equal(offers,0);
env.kafappDnd.get=()=>false;
env.WorldMotion.invite({name:"A"},5,()=>replies++);
assert.equal(offers,1);
assert.equal(replies,0);
env.bar.kids[2].onclick();
env.bar.kids[1].onclick();
assert.equal(replies,0);
env.WorldMotion.invite({name:"B"},6,()=>replies++);
env.bar.kids[1].onclick();
env.bar.kids[1].onclick();
assert.equal(replies,1);
console.log("Duos : accord, refus, silence, expiration et double clic OK.");

// Un échec pendant le préchargement ne doit ni bloquer la carte ni retélécharger le reste.
const calls=[];
env.Image=class {set src(s){calls.push(s);if(s==="B"&&calls.length===2)this.onerror();else this.onload()}};
const sample={art:{a:"A",b:"B"}};
await env.WorldMaps.loadArt(sample);
assert.deepEqual(calls,["A","B"]);
await Promise.all([env.WorldMaps.loadArt(sample,true),env.WorldMaps.loadArt(sample,true)]);
assert.deepEqual(calls,["A","B","B"]);
assert.ok(sample.img.b);
const observer={id:"test",anim:{still:5},body:{ground:{},x:50,y:5,vx:0,vy:0}};
const visitor={id:"ami",body:{x:212,y:5}};
const nearby=new Map([["test",observer],["ami",visitor]]);
env.WorldMotion.step(observer,.05,11000,nearby);
visitor.body.x=104;
env.WorldMotion.step(observer,.05,11300,nearby);
assert.equal(observer.anim.reaction.kind,"notice");
console.log("Reprise d'image ciblée et réaction à l'approche OK.");

const motion = env.WorldMotion;
const makeActor = (look = {}) => ({
  id: "animation", player: true, look, anim: { turn: 1, walk: 0, breath: 1 }, bubbles: [],
  body: { ...env.WorldPhysics.create({ x: 120, y: 170, d: 1 }), ground: {} },
});
const room = { id: "essai-animation", indoor: true };
let frame = 5000;
const recentPerformance = env.performance;
env.performance = { now: () => frame };
function animateMotion(p, map = room, steps = 1) {
  for (let i = 0; i < steps; i++) {
    frame += 1000 / 60;
    const body = JSON.stringify(p.body), look = JSON.stringify(p.look);
    motion.step(p, 1 / 60, frame, new Map(), map);
    assert.equal(JSON.stringify(p.body), body);
    assert.equal(JSON.stringify(p.look), look);
  }
}
const runner = makeActor();
const { right, left, run: runKey } = env.WorldPhysics.KEY;
Object.assign(runner.body, { vx: 365, k: right | runKey });
animateMotion(runner, room, 52);
Object.assign(runner.body, { vx: 0, k: right | runKey });
animateMotion(runner);
assert.equal(runner.anim.impulse.bump.side, 1, "Choc à droite tant que la touche est maintenue");
const turner = makeActor();
Object.assign(turner.body, { vx: 280, k: right });
animateMotion(turner);
Object.assign(turner.body, { vx: 0, k: left });
animateMotion(turner);
assert.equal(turner.anim.impulse.bump, undefined, "Un demi-tour ne simule pas de choc");
runner.body.k = 0;
animateMotion(runner, room, 30);
assert.equal(runner.anim.reaction.kind, "pant", "Reprise de souffle après une vraie course");

function landOn(silhouette, speed) {
  const person = makeActor(silhouette);
  Object.assign(person.body, { ground: null, vy: speed });
  animateMotion(person);
  Object.assign(person.body, { ground: {}, vy: 0, landSpeed: speed, landed: 1 });
  animateMotion(person, room, 3);
  return person.anim.impulse.press;
}
assert.ok(landOn({}, 680) > landOn({}, 210) * 2, "Réception graduée selon la chute");
assert.ok(landOn({ p: 9, sc: 1 }, 680) < landOn({}, 680) * .5, "La soucoupe conserve sa forme");

const swimmer = makeActor();
Object.assign(swimmer.body, { swim: true, ground: null });
animateMotion(swimmer, room, 15);
swimmer.body.swim = false;
animateMotion(swimmer, room, 3);
assert.ok(swimmer.anim.impulse.wet.until > frame);
assert.equal(swimmer.anim.impulse.wet.shakeAt, undefined, "Sortie de l’eau en suspension");
swimmer.body.ground = {};
animateMotion(swimmer);
assert.equal(swimmer.anim.impulse.wet.shakeAt, frame);
let painted = 0;
const costumePen = Object.create(ctx);
Object.assign(costumePen, { globalAlpha: 1, fill: () => painted++ });
motion.drawFx(costumePen, swimmer, 120, 170, frame + 100);
assert.ok(painted > 0, "Les gouttelettes sont dessinées");

const watcher = makeActor();
const plage = { id: "plage" };
const nut = { x: 176, y: 142, state: "free" };
motion.cue(plage, "drop", nut);
animateMotion(watcher, plage);
assert.ok(watcher.anim.gazeTX > .5);
nut.x = 65;
animateMotion(watcher, plage);
assert.ok(watcher.anim.gazeTX < -.5, "Le regard suit la position réelle de l’objet");
assert.equal(watcher.anim.reaction.kind, "notice");
const studio = { id: "studio", indoor: true };
motion.cue(studio, "note", { x: 190, y: 155 });
animateMotion(watcher, studio, 4);
assert.ok(watcher.anim.gazeTX > .5 && Math.abs(watcher.anim.impulse.lean) > .005, "Regard et appui réagissent à la note");
env.kafMotionReduced = true;
animateMotion(watcher, studio);
assert.equal(watcher.anim.impulse, null);
assert.equal(watcher.anim.personality, null);
assert.ok(watcher.anim.gazeAt < frame);
env.kafMotionReduced = false;

const feteBefore = env.WorldFete;
const skyBefore = env.WorldSky.state;
env.WorldFete = { season: () => "noel" };
const winterMap = { id: "foret" };
const withoutCoat = makeActor(), withCoat = makeActor({ wt: 1 });
let bareShiver = 0, coatShiver = 0;
for (let i = 0; i < 16 * 60; i++) {
  winterMap.t = i / 60;
  animateMotion(withoutCoat, winterMap);
  animateMotion(withCoat, winterMap);
  bareShiver = Math.max(bareShiver, Math.abs(withoutCoat.anim.impulse.lean));
  coatShiver = Math.max(coatShiver, Math.abs(withCoat.anim.impulse.lean));
}
assert.ok(coatShiver > .010 && coatShiver < bareShiver * .45, "La doudoune tempère le frisson de Noël");
const desert = { id: "erg" };
const hot = makeActor();
env.WorldSky.state = () => ({ altitude: .98 });
function sweats() {
  for (let i = 0; i < 240; i++) {
    desert.t = i / 20;
    animateMotion(hot, desert);
    if (hot.anim.impulse.sweat) return true;
  }
  return false;
}
assert.equal(sweats(), false, "Pas de sueur de canicule pendant Noël");
env.WorldFete.season = () => "normal";
assert.equal(sweats(), true, "La sueur dépend de la chaleur");
env.WorldFete = feteBefore;
env.WorldSky.state = skyBefore;
env.performance = recentPerformance;
console.log("Choc, course, réception, soucoupe, sortie d’eau, regard et réactions météo à Noël vérifiés.");
