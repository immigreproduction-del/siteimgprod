// Deux clients du jeu et les requêtes SQL de la fonction Pages en mémoire.
import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {validCarnet,readCarnet,writeCarnet} from "../functions/api/_monde-carnet.js";

const sql=new DatabaseSync(":memory:");
const db={prepare(query){
  const stmt=sql.prepare(query);
  return {run:()=>stmt.run(),bind(...params){
    return {first:()=>stmt.get(...params),run:()=>stmt.run(...params)};
  }};
}};
const files=new URL("../public/monde/",import.meta.url);
const book="monde-carnet-exploration-v1:";
const text=f=>fs.readFileSync(new URL(f,files),"utf8");
const modules=["recits.js",...fs.readdirSync(files).filter(f=>/^recits-.*\.js$/.test(f)),
  "saynetes.js","carnet.js","carnet-compte.js","compte.js"];
const copy=x=>JSON.parse(JSON.stringify(x));
function device(data={},desktop=true) {
  const values=new Map(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]));
  const posts=[],getHeaders=[];
  const storage={
    get length(){return values.size;},key:i=>[...values.keys()][i],
    setItem:(k,v)=>values.set(k,String(v)),getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k)
  };
  const ctx={localStorage:storage,WorldMaps:{desktop},document:{addEventListener(){}},
    addEventListener(){},setInterval(){},setTimeout,clearTimeout,AbortController,
    fetch:async(url,params)=>{
      assert.equal(url,"/api/monde-save");
      if(params.method==="POST"){
        posts.push(JSON.parse(params.body));
        return {ok:!ctx.fail};
      }
      getHeaders.push(params.headers);
      return {ok:true,json:async()=>ctx.server};
    }
  };
  ctx.window=ctx;
  vm.createContext(ctx);
  for(const name of modules)vm.runInContext(text(name),ctx,{filename:name});
  return {ctx,posts,getHeaders,storage,progress:()=>ctx.KafCarnetCompte.snapshot("alice")};
}
const first=await readCarnet(db,"alice");
const a=device({
  "kaf-scenes-alice":{kafville:1,coffre:4},
  [book+"alice"]:{places:[{id:"coffre"}],visits:{coffre:9},titles:["melodie"],post:[0,1,2,3,4,5],seasons:{noel:["coffre"]},
    bestiary:["fennec"],objects:[{id:"rare-gare-noel"}],journal:[{text:"texte privé"}],machines:["coffre-813"]},
  "kaf-scenes-bob":{studio:15},"kaf-chaussette-alice":2
});
const b=device({"kaf-scenes-alice":{kafville:8,studio:2},[book+"alice"]:{places:[],titles:[],post:[0,6,7,8,9,10,11]}});
for(const d of [a,b]){
  d.ctx.server={data:{},at:Date.now(),carnet:first};
  await d.ctx.WorldCompte.sync();
  assert.equal(d.getHeaders[0]["X-Kaf-Carnet"],"1");
  assert.equal(d.posts.length,1);
  assert.deepEqual(Object.keys(d.posts[0]),["carnet"]);
  assert.ok(!JSON.stringify(d.posts).includes("privé"));
  assert.ok(Buffer.byteLength(JSON.stringify(d.posts[0]))<256);
  d.ctx.WorldCompte.push();
  assert.equal(d.posts.length,1);
}
await writeCarnet(db,"alice",b.posts[0].carnet);
await writeCarnet(db,"alice",a.posts[0].carnet);
const before=sql.prepare("SELECT total_changes() AS n").get().n;
await writeCarnet(db,"alice",b.posts[0].carnet);
assert.equal(sql.prepare("SELECT total_changes() AS n").get().n,before);
assert.deepEqual((await readCarnet(db,"bob")).bits,first.bits);
const merged=await readCarnet(db,"alice");
const c=device();
c.ctx.server={data:{},at:Date.now(),carnet:merged};
await c.ctx.WorldCompte.sync();
assert.deepEqual(copy(c.progress()),merged);
assert.equal(c.ctx.WorldCompte.bookStatus("alice"),"saved");
assert.equal(c.ctx.WorldCompte.bookStatus("bob"),"local");
assert.equal(c.posts.length,0);
const restored=JSON.parse(c.storage.getItem(book+"alice"));
assert.deepEqual(JSON.parse(c.storage.getItem("kaf-scenes-alice")),{kafville:9,studio:2,coffre:4});
assert.deepEqual(restored.titles,["melodie"]);
assert.deepEqual(restored.post,Array.from({length:12},(_,i)=>i));
assert.deepEqual(restored.machines,["coffre-813"]);
assert.equal(restored.visits.coffre,3);
assert.deepEqual(restored.seasons.noel,["coffre"]);
assert.deepEqual(restored.bestiary,["fennec"]);
assert.equal(restored.journal.length,0);
assert.deepEqual(restored.objects.map(o=>o.id).sort(),["noel-coffre","noel-kafville","rare-gare-noel"]);
assert.equal(c.storage.getItem("kaf-chaussette-alice"),"2");
assert.equal(c.storage.getItem("kaf-scenes-bob"),null);
assert.ok(!validCarnet(merged,"bob"));
for(const x of [-1,1.5,2**30,"1",null]) {
  const bad=copy(merged);bad.bits[2]=x;
  await assert.rejects(writeCarnet(db,"alice",bad));
}
assert.ok(!validCarnet({...merged,bits:[]},"alice"));
c.storage.setItem("kaf-chaussette-alice","3");
assert.equal(c.ctx.WorldCompte.bookStatus("alice"),"pending");
c.ctx.fail=true;c.ctx.WorldCompte.push();await new Promise(r=>setImmediate(r));
assert.equal(c.ctx.WorldCompte.bookStatus("alice"),"failed");
c.ctx.fail=false;c.ctx.WorldCompte.push();await new Promise(r=>setImmediate(r));
assert.equal(c.ctx.WorldCompte.bookStatus("alice"),"saved");
assert.equal(c.posts.length,2);
assert.deepEqual(c.posts[0],c.posts[1]);
const legacy=device({},false);
legacy.ctx.server={data:{},at:Date.now()};
await legacy.ctx.WorldCompte.sync();
assert.equal(legacy.getHeaders[0]["X-Kaf-Carnet"],undefined);
assert.equal(legacy.posts.length,0);
assert.equal(legacy.ctx.WorldCompte.bookStatus("alice"),"local");
// 20 échéances de la sauvegarde existante. Les deux premiers jalons sont
// regroupés avec la tenue, le dernier est envoyé seul sans réécrire le joueur.
const trial=device();
trial.ctx.server={data:{},at:Date.now(),carnet:first};
await trial.ctx.WorldCompte.sync();
for(let interval=0;interval<20;interval++){
  if(interval===2){
    trial.storage.setItem("monde-look",'{"c":2}');
    trial.storage.setItem("kaf-scenes-alice",'{"studio":1,"coffre":8}');
  }
  if(interval===15)trial.storage.setItem("kaf-scenes-alice",'{"studio":3,"coffre":8}');
  trial.ctx.WorldCompte.push();
  await new Promise(resolve=>setImmediate(resolve));
}
assert.equal(trial.posts.length,2);
assert.deepEqual(trial.posts[0].data,{"monde-look":'{"c":2}'});
assert.ok(trial.posts[0].carnet);
assert.deepEqual(Object.keys(trial.posts[1]),["carnet"]);
const added=trial.posts.reduce((sum,post)=>sum+Buffer.byteLength(JSON.stringify(post))-
  (post.data?Buffer.byteLength(JSON.stringify({data:post.data,at:post.at})):0),0);
console.log("20 échéances · 1 POST partagé, 1 POST carnet seul, "+added+" octets supplémentaires en JSON.");
sql.close();
console.log("Carnet · fusion SQLite des appareils, Noël, isolation, reprise, envoi minimal et compatibilité vérifiés.");
