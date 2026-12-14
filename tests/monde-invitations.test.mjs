// Deux clients isolés et le relais réel, sans Worker en production.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read = file=>fs.readFileSync(new URL(file,import.meta.url),"utf8");
const app=read("../public/monde/app.js");
const server=process.env.KAF_ONLINE?fs.readFileSync(process.env.KAF_ONLINE+"/src/world.js","utf8"):read("../../online/src/world.js");
const start=server.indexOf('if (message?.t === "duo")');
const end=server.indexOf('if (message?.t === "m")',start);
assert(start>0 && end>start);
let now=100000;
const deliver=[], messages=[];
const room={duoOffers:new Map(),typingAt:new Map(),gesturesLimited:()=>false,
  notify(id,m){deliver.push([id,m]);return true},
  send(id,m){deliver.push([id,m])},
  broadcast(m){messages.push(m)}};
const relay=vm.runInNewContext('(function(socket,player,message){'+server.slice(start,end)+'})',{Date:{now:()=>now}});
function client(id){
  const person=id=>({id,body:{x:id==="a"?40:90,y:200,vx:0,ground:{seat:true},k:0}});
  const people=new Map(["a","b"].map(k=>[k,person(k)]));
  const env={document:{hidden:false},desktop:true,performance:{now:()=>now},KEY:{down:8},
    world:{me:people.get(id),people,map:{},muted:new Set(),online:true,clockOffset:0},
    send:m=>{relay.call(room,id,{id},m);return true},openCard(){},flash(){},emote(){},
    WorldMotion:{invite(p,kind,reply){env.accept=reply}},
    WorldSouvenir:{duo(at){env.photo=at}}};
  env.window=env;
  vm.runInNewContext(app.slice(app.indexOf("  let pendingDuo"),app.indexOf("  function openCard(person)")),env);
  return env;
}
const a=client("a"),b=client("b");
function flush(){while(deliver.length){const [id,m]=deliver.shift();(id==="a"?a:b).receiveDuo(m)}}
for(const kind of ["seat","photo"]){
  a.askDuo(a.world.people.get("b"),kind); flush();
  assert.equal(a.world.me.body.k,0); assert.equal(b.world.me.body.k,0);
  assert.equal(a.photo,undefined);
  b.accept();flush();
  now+=1250;
  for(const c of [a,b]){
    c.playDuo(now/1000);
    if(kind==="seat")assert.equal(c.world.me.body.k,8);
    else assert.equal(c.photo,now+800);
    c.world.me.body.k=0;
  }
  now+=9000;
}
a.askDuo(a.world.people.get("b"),"seat");flush();now+=7000;b.accept();
assert.equal(deliver.length,0);
for(let i=0;i<100;i++){relay.call(room,"a",{id:"a"},{t:"typing",text:"privé"});now+=100}
assert.equal(messages.length,2);
assert(messages.every(m=>Object.keys(m).sort().join()==="id,t"));
console.log("Accord explicite, sièges, photo synchronisée, expiration et saisie limitée OK.");
