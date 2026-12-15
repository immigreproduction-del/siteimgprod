// Essais du moteur des récits avec deux acteurs et horloge déterministe.
// Chaque étape traverse les vraies routines de dessin. Les positions et entrées sont simulées.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const dir=path.join(__dirname,"../public/monde");
const noOp=()=>{};
const pen=new Proxy({createLinearGradient:()=>({addColorStop:noOp}),createRadialGradient:()=>({addColorStop:noOp})},{
  get:(o,k)=>k in o?o[k]:(...args)=>{for(const n of args)if(typeof n==="number")assert(Number.isFinite(n),"Coordonnée invalide "+k)}
});
if(require.main===module)for(const winter of [false,true])for(const reduced of [false,true]){
  const storage=new Map();
  const env={console,Path2D:class{},WorldMaps:{desktop:true},WorldFete:{season:()=>winter?"noel":"normal"},
    WorldSky:{state:()=>({light:winter?.1:1})},WorldPhysics:{KEY:{up:1,down:2}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},WorldSound:{play:noOp}};
  env.kafMotionReduced=reduced;
  env.window=env;vm.createContext(env);
  for(const name of ["recits.js",...fs.readdirSync(dir).filter(f=>/^recits-.*\.js$/.test(f)),"saynetes.js"])
    vm.runInContext(fs.readFileSync(path.join(dir,name),"utf8"),env,{filename:name});
  exercise(env,pen,winter,assert);
  if(!reduced){
    let paths=0;
    env.Path2D=class{constructor(){paths++}};
    const guest={id:"extra",player:true,look:{},anim:{},body:{x:82,y:550,d:1,vx:0,vy:0,ground:{solid:true}}};
    for(const id of ["plage","oasis","erg","sahara","pistes","station","piste","lac"]){
      const map={id,displayLift:()=>0,wind:(_x,_y,t)=>125*Math.sin(2*t)};
      const draw=i=>env.KafScenes.draw(pen,map,420000245+i/30,[guest],false,guest);
      for(let i=0;i<300;i++)draw(i);
      const warm=paths;
      for(let i=300;i<900;i++)draw(i);
      assert(paths-warm<90,id+" · "+(paths-warm)+" nouveaux tracés en 600 images après chauffe");
    }
    console.log("Tracés sur 7 200 images ·",paths,"créations");
  }
}
module.exports=exercise;

function exercise(env,pen,winter,assert){
  const rec=env.KafRecits;
  const still=env.kafMotionReduced??env.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let map,t=700000*600+245,p,q;
  const person=id=>({id,player:true,isMe:id==="a",look:{},anim:{turn:1,walk:0,breath:1,climb:0,still:0},bubbles:[],offsetX:0,offsetY:0,body:{d:1,time:10,x:12,y:600,vx:0,vy:0,ground:{solid:true},landed:0,bounced:0}});
  function frame(dt=.1){t+=dt;env.KafScenes.draw(pen,map,t,[p,q],false,p)}
  function set(a,x,y,body={}){Object.assign(a.body,{x,y},body)}
  function gesture(a,g){a.gesture={g,at:t*1000,until:t*1000+1200}}
  function cue(key,a=p,value){rec.cue(map.id,key,a,value)}
  function start(id){map={id,displayLift:()=>0,sceneFloor:env.WorldMaps[id]?.sceneFloor,wind:env.WorldMaps[id]?.wind};p=person("a");q=person("b");frame()}
  function finish(){
    for(let i=0;i<101;i++)frame(.08);
    const record=rec.list().find(r=>r.id===map.id);
    assert.equal(record.mask,winter?12:3,map.id+" • "+JSON.stringify(rec.status()));
  }
  start("kafville");cue("bouee");frame();cue("bouee",q);frame();finish();
  start("coffre");cue("piece");set(q,1170,507,{ground:{seat:true}});finish();
  start("studio");for(let j=0;j<6;j++){cue("piano",p,j+60);frame()}gesture(q,3);finish();
  start("foret");set(p,600,524);frame();frame(2.2);set(p,399,420,{bounced:1});frame();set(q,464,469,{bounced:1});finish();
  start("qg");cue("rideau");frame();cue("lampe",q);finish();
  start("toits");cue("tole");frame();cue("tole",q);finish();
  if(env.KafLine)t=env.KafLine.next("gare",t).at+1;
  start("gare");cue("cloche");gesture(p,0);gesture(q,7);finish();
  start("supermarche");cue("primeurs");frame();cue("caddies",q);finish();
  start("kafe");cue("micro");frame();gesture(q,3);finish();
  start("plateau");set(p,498,441,{landed:1});frame();set(p,580,441);set(q,677,441);cue("regie",null,{votes:[1,1]});finish();
  for(const id of ["boite","vieilleboite"]){start(id);set(p,588,624,{dance:true});set(q,687,624,{dance:true});finish()}
  start("oubliettes");cue("levier",p,q);finish();
  start("egouts");cue("bain",null,430);cue("vanne",p,q);finish();
  start("trone");let bows=0;map.sceneBow=()=>bows++;
  set(p,592,512);set(q,792,512);gesture(p,7);gesture(q,7);finish();
  assert.equal(bows,still?0:1,"Une révérence en cascade, hors mouvements réduits");
  start("kafkanap");cue("clap");set(p,484,580,{sit:true});set(q,755,590,{sit:true});finish();
  start("kafkuisine");cue("vent");set(q,780,425,{sit:true});
  map.sceneTap=()=>false;frame();
  assert.equal(rec.status().marks.includes("duo"),false,"Robinet fermé");
  map.sceneTap=actor=>actor===q;finish();
  start("kafsetup");cue("camera");cue("micro",q);
  let replies=0;
  map.sceneReply=()=>replies++;map.sceneQuiet=()=>false;
  frame();frame(3);assert.equal(replies,0,"Attendre le silence");
  map.sceneQuiet=()=>true;finish();assert.equal(replies,1,"Une seule réponse de la statue");
  t=14*Math.ceil(t/14)+7;start("plage");set(p,607,553,{swim:true});frame();set(q,800,500,{bounced:1});finish();
  start("oasis");set(p,610,532,{swim:true,vx:90});set(q,710,532,{swim:true,vx:-90});finish();
  start("erg");const ball=510+136*Math.sin(t*.42);set(p,ball-55,544,{vx:155});set(q,ball+55,544);finish();
  start("sahara");
  map.weather=env.WorldMaps.sahara?.weather;
  const gust=map.weather?.(t).gust;
  const sign=still?973:gust===undefined?973+98*Math.sin(t*.27):1050-135*gust;
  const dune=x=>map.sceneFloor?.(x)??525;
  set(q,sign+45,dune(sign+45));
  for(let i=0;i<8;i++){
    const x=sign-92+i*14;
    set(p,x,dune(x),{vx:140});frame();
  }
  finish();
  start("armadillo");cue("eau");set(q,580,443,{sit:true});finish();
  start("armaville");cue("porte");set(q,644,382);finish();
  start("saloon");cue("piano",p,2);frame();q.tchin=730;finish();
  start("sherif");cue("lettre");frame();cue("portrait",p,q);finish();
  start("armagare");cue("tableau",q);frame();cue("morse");finish();
  start("pistes");map.sceneChair=()=>({phase:"stop"});set(p,328,428);set(q,419,428);frame();frame(1.7);cue("depart");finish();
  start("telesiege");p.onSeat=q.onSeat=true;p.sceneRide={up:true,j:21};q.sceneRide={up:true,j:22};gesture(p,0);frame();gesture(q,3);finish();
  start("station");set(p,1016,533);gesture(p,0);frame();set(p,302,604);set(q,342,604);finish();
  start("chalet");set(p,317,605,{sit:true});set(q,536,605,{sit:true});finish();
  start("piste");set(p,311,325,{gear:"ski",vx:210});set(q,377,363,{gear:"luge",vx:228});cue("envol");finish();
  start("lac");set(p,350,618,{ground:{ice:true},vx:152});frame();set(p,335,618,{vx:-110});frame();map.sceneFishing=()=>true;finish();
  start("sommet");set(p,510,282);set(q,465,280);cue("vue");gesture(p,7);frame();gesture(q,0);finish();
  assert.equal(rec.list().length,34);
  assert.equal(new Set(rec.list().map(r=>r.ornament).filter(Boolean)).size,34);
  const finds=new Set();
  const previous=env.WorldCarnet;
  env.WorldCarnet={object:key=>finds.add(key)};
  for(let i=0;i<7;i++){
    const slot=(1200003+i)*1020;
    assert.equal(env.KafAgenda.rareAt(slot+388),null);
    assert.equal(env.KafAgenda.rareAt(slot+485),null);
    t=slot+390;start(env.KafAgenda.rareAt(t).id);frame();frame(2);
  }
  env.WorldCarnet=previous;
  assert.equal(finds.size,7);
  console.log(winter?"Noël":"Classique",still?"mouvements réduits":"animé",rec.list().length,"lieux enregistrés");
}
