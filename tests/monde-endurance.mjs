// Cinq heures d'horloge de jeu échantillonnées chaque seconde, hors GPU et réseau.
import assert from "node:assert/strict";
import {createTestWorld} from "./monde-banc.mjs";

function boot(){
  const world=createTestWorld();
  for(const name of ["fete","carnet","carnet-compte"])world.run(name+".js");
  return world;
}
const {env,ctx,storage}=boot();
const maps=Object.values(env.WorldMaps);
assert.equal(maps.length,34);
const owner="essai-endurance",people=[owner,"compagnon"].map((id,i)=>({
  id,isMe:i===0,player:true,look:{},anim:{turn:1,walk:0,breath:1,climb:0,still:0},bubbles:[],offsetX:0,offsetY:0
}));
const key="monde-carnet-exploration-v1:"+owner;
const start=1_800_000_000;
let discoveries=0,previous,season;
const active=new Set();
for(let turn=0;turn<600;turn++){
  const map=maps[turn%maps.length];
  const noel=Math.floor(turn/maps.length)%2===1;
  if(season!==noel){
    env.WorldFete.choose(noel?"noel":"normal");
    season=noel;
  }
  env.kafMotionReduced=turn%3===0;
  active.add(map.id+"-"+season);
  for(const p of people)p.body=env.WorldPhysics.create(map.spawn);
  for(let second=0;second<30;second++){
    const t=start+turn*30+second;
    map.t=t;
    env.WorldCarnet.tick(map,people[0],t,1);
    env.KafScenes.draw(ctx,map,t,people,turn%2===0,people[0]);
    env.KafPoste.draw(ctx,map,t,people[0],turn%2===0);
    if(second===15&&env.WorldCarnet.deliver(owner,turn%12))discoveries++;
  }
  const state=env.WorldCarnet.progress(owner);
  assert.ok(state.journal.length<=240);
  assert.equal(new Set(state.titles).size,state.titles.length);
  const {bits}=env.KafCarnetCompte.snapshot(owner);
  if(previous)bits.forEach((v,i)=>assert.equal(v&previous[i],previous[i],"Découverte perdue au tour "+turn));
  previous=bits;
}
assert.equal(discoveries,12);
assert.equal(active.size,68);
const state=env.WorldCarnet.progress(owner);
assert.equal(state.places.length,34);
assert.equal(state.journal.length,240);
assert.equal(Object.values(state.visits).reduce((a,b)=>a+b,0),600);
const restart=boot();
restart.storage.set(key,storage.get(key));
const saved=restart.env.WorldCarnet.progress(owner);
assert.equal(saved.post.length,12);
assert.equal(saved.journal.length,240);
assert.equal(saved.places.length,34);
const remote=boot();
const packet=env.KafCarnetCompte.snapshot(owner);
assert.ok(remote.env.KafCarnetCompte.restore(packet));
const synced=remote.env.WorldCarnet.progress(owner);
assert.equal(synced.places.length,34);
assert.equal(synced.post.length,12);
assert.equal(synced.journal.length,0);
assert.equal(remote.env.WorldCarnet.progress("compagnon").places.length,0);
console.log("5 h simulées · 600 visites, 68 variantes, reprise locale et fusion sur un second appareil ·",
  Buffer.byteLength(storage.get(key)), "octets de journal local,", Buffer.byteLength(JSON.stringify(packet)), "octets de progression.");
