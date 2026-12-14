// Depuis la racine du site, lancer avec le binaire Electron du Kafmonde.
// Serveur local uniquement. Les planches de contrôle restent dans un dossier temporaire.
const {app, BrowserWindow} = require("electron");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
// KAF_REFERENCE pointe vers le dossier public de la version de départ.
// Dans ce mode on mesure uniquement le rendu commun aux deux versions.
const reference=Boolean(process.env.KAF_REFERENCE);
const root=path.resolve(process.env.KAF_REFERENCE||path.join(__dirname,"../public"));
const out=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"kaf-rendu-"));
app.setPath("userData",path.join(out,"profile"));
app.commandLine.appendSwitch("disable-background-networking");
const index=fs.readFileSync(path.join(root,"monde/index.html"),"utf8");
const files=Array.from(index.matchAll(/<script src="(\/monde\/[^"?]+\.js)\?v=/g),m=>m[1]);
const scripts=files.slice(0,files.indexOf("/monde/screen.js")).concat("/monde/fete.js","/monde/noel-deco.js","/monde/noel.js","/monde/escales.js","/monde/souvenir.js","/monde/plan.js","/monde/carnet.js");
if(!reference)scripts.push("/monde/compagnie.js");
async function render(night,exercise,reference){
  const Original=Date;
  const winter=location.search.includes("fete=noel");
  const instant=Original.UTC(2026,winter?11:8,winter?14:7,night?22:12);
  if(WorldNoel.on()!==winter)throw Error("Saison incorrecte");
  window.Date=class extends Original{
    constructor(...args){super(...(args.length?args:[instant]))}
    static now(){return instant}
  };
  const sheet=document.createElement("canvas");
  sheet.width=4*320;sheet.height=9*200;
  const grid=sheet.getContext("2d");
  const canvas=document.createElement("canvas");
  canvas.width=1280;canvas.height=720;
  const ctx=canvas.getContext("2d");
  const errors=[],timings=[];
  if(exercise){
    // Même scénario que le banc Node, cette fois avec Path2D, le vrai canevas et les profils du terrain.
    localStorage.removeItem("kaf-scenes-a");
    const verify={equal(actual,expected,details){
      if(actual!==expected)throw new Error((details||"Récits")+" • "+actual+" au lieu de "+expected);
    }};
    try{exercise(window,ctx,winter,verify)}
    catch(error){errors.push("Récits "+error.stack.slice(0,460))}
    ctx.reset();
  }
  if(!reference){
    WorldPlan.build({mapId:()=>"plage",hereCount:()=>1,total:()=>2,counts:()=>({studio:1}),friends:()=>[{map:"studio",name:"Test"}],refreshFriends:async()=>{}});
    WorldPlan.open();
    document.querySelector('#mondePlanBody [data-map="studio"]').click();
    if(!document.querySelector("#mondeRouteStatus")?.textContent.includes(WorldMaps.studio.name))errors.push("Guidage absent");
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(!document.querySelector(".monde-plan-connections path"))errors.push("Connexions absentes");
    WorldPlan.close();
  }
  let i=0;
  for(const map of Object.values(WorldMaps)){
    try{
      await WorldMaps.loadArt(map);
      for(const key of Object.keys(map.art||{})) if(!map.img[key])errors.push(map.id+" image "+key);
      const crowd=[0,1,2].map(n=>({id:"test"+n,name:"Test "+n,isMe:!n,player:true,look:{c:0,dn:5},anim:{},bubbles:[],offsetX:0,offsetY:0,
        body:WorldPhysics.create({x:map.spawn.x+45*n,y:map.spawn.y})}));
      if(!reference&&map.id==="kafville"){
        const occupied=[];
        for (const [j,p] of crowd.entries()){
          p.anim={walk:0,turn:1,breath:1,still:0};
          p.typingUntil=1e5;
          if(j<2)p.bubbles=[{text:"Tous à la plage !",at:300,until:5000}];
          WorldArt.drawLabel(ctx,p,600+j*10,450,1000,false,occupied);
          p.body.dance=true; p.body.ground={};
        }
        if(occupied.length!==2 || occupied[1].y2>occupied[0].y1 && occupied[1].x1<occupied[0].x2 && occupied[0].x1<occupied[1].x2)errors.push("Bulles superposées");
        WorldEscales.ensemble(ctx,crowd,100,170,false);
        if(crowd.every(p=>p.anim.parade)===location.search.includes("quiet"))errors.push("Chenille absente "+JSON.stringify(crowd.map(p=>[p.body.x,p.body.y,p.look.dn])));
        for(const p of crowd){p.body.dance=false;p.bubbles=[];}
      }
      if(!reference)WorldCarnet.tick(map,crowd[0],instant/1000,.1);
      if(!reference&&map.id==="kafville"){
        WorldCarnet.open();
        document.querySelector(".wc-close").click();
      }
      for(const exit of map.exits||[]){
        WorldEscales.depart(map,exit);
        for(const leaving of [true,false]){
          const next=leaving?map:WorldMaps[exit.to];
          if(!next)continue;
          next.t=instant/1000;
          WorldEscales.curtain(ctx,{map:next,mapId:next.id,me:crowd[0],leaving,fade:.45});
        }
      }
      const layers=["paintSky","paintBack","paintFront"].map(key=>{
        const c=document.createElement("canvas");c.width=1280;c.height=720;
        map[key]?.(c.getContext("2d"));return c;
      });
      const slot=["kafville","kafe","supermarche","piste","saloon","sommet","studio"].indexOf(map.id);
      if(!reference&&slot>=0){
        for(const age of [0,70,209,210,599]){
          const time=600*(700000+slot)+age;
          const event=KafAgenda.eventAt(time);
          if(event.id!==map.id||event.active!==(age<210))errors.push("Rendez-vous "+map.id+" à "+age);
          KafScenes.draw(ctx,map,time,crowd,false);
        }
      }
      let start;
      for(let f=0;f<15;f++){
        if(f===5)start=performance.now();
        const t=map.t=crowd.t=instant/1000+f/60;
        ctx.reset();ctx.drawImage(layers[0],0,0);map.animateSky?.(ctx,t);
        ctx.drawImage(layers[1],0,0);map.animate?.(ctx,t,crowd);
        WorldNoel.back(ctx,t,performance.now(),map.id,map,crowd);
        if(!reference){
          KafLumieres.ground(ctx,map,t,crowd,false);
          KafScenes.draw(ctx,map,t,crowd,false);
          KafPoste.draw(ctx,map,t,crowd[0],false);
        }
        ctx.drawImage(layers[2],0,0);map.animateFront?.(ctx,t,crowd);
        if(!map.indoor){
          WorldSky.veil(ctx,typeof map.ownNight==="function"?map.ownNight():map.ownNight);
          if(WorldSky.state().light<.8)map.animateLight?.(ctx,t,WorldSky.state());
          WorldNoel.light(ctx,t,performance.now(),map,WorldSky.state());
          WorldSky.backdrop(ctx,t,map.sky);
        }
        WorldEscales.draw(ctx,map,t,crowd,false);
        if(!reference){
          KafCompagnie.draw(ctx,map,t,crowd,performance.now(),false);
          KafLumieres.finish(ctx,map,t,crowd,false,true);
        }
      }
      timings.push([map.id,(performance.now()-start)/10]);
      if(!reference&&map.id==="kafville"){
        WorldSouvenir.duo(instant-1);
        WorldSouvenir.capture(canvas,map);
        if(document.querySelector(".souvenir-export").disabled)errors.push("Duo non capturé");
        document.querySelector(".souvenir-close").click();
        WorldSouvenir.open();
        WorldSouvenir.capture(canvas,map);
        const button=s=>document.querySelector(".souvenir-"+s);
        for(const opt of ["frame","date","place"]){
          const box=button(opt+"-toggle"); if(!box.checked)box.click();
        }
        button("timers button:last-child").click();
        button("shoot").click();
        const png=new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error("Export PNG non reçu")),5000);
          HTMLAnchorElement.prototype.click=async function(){
            const blob=await (await fetch(this.href)).blob();
            const bitmap=await createImageBitmap(blob);
            clearTimeout(timeout);
            resolve(blob.type==="image/png"&&bitmap.width===2560&&bitmap.height===1440);
          };
        });
        button("export").click();
        if(!await png)errors.push("PNG incorrect");
        button("close").click();
      }
      const x=i%4*320,y=Math.floor(i/4)*200;
      grid.drawImage(canvas,x,y,320,180);
      grid.fillStyle="white";grid.font="15px sans-serif";grid.fillText(map.id,x+4,y+195);
      for(const c of layers)c.width=0;
    }catch(e){errors.push(map.id+" "+e.stack.slice(0,240))}
    i++;
  }
  if(!reference&&winter){
    // Profil du banc uniquement. Le chemin hors ligne doit accepter les quatre
    // emplacements actifs, refuser les doublons et laisser les décors tranquilles.
    localStorage.removeItem("kafmonde-noel-cadeaux");
    const sites={kafville:[698,544],kafe:[889,617],chalet:[715,552],saloon:[264,506]};
    const opened=()=>WorldNoel.tour().filter(s=>s.opened).length;
    if(WorldNoel.tour().length!==4||opened())errors.push("Tournée initiale");
    let ms=100000;
    for(const [id,[x,y]] of Object.entries(sites)){
      const map=WorldMaps[id];
      const me={body:{...WorldPhysics.create({x,y}),x,y,vx:0,ground:{solid:true}},isMe:true,anim:{},look:{}};
      const before=opened();
      for(const attempt of [0,1]){
        me.spell=null;
        for(const k of [0,WorldPhysics.KEY.down]){
          me.body.k=k;ms+=12000;
          WorldNoel.back(ctx,instant/1000,ms,id,map,[me]);
        }
        if(opened()!==before+1||Boolean(me.spell)!==(attempt===0))errors.push("Paquet "+id+" essai "+attempt);
      }
    }
    if(opened()!==4)errors.push("Tournée incomplète");
  }else if(!reference&&WorldNoel.tour().length)errors.push("Tournée hors saison");
  return {image:sheet.toDataURL("image/jpeg",.88),errors,timings,light:WorldSky.state().light};
}
const missing=new Set();
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(url.pathname==="/"){
    res.setHeader("Content-Type","text/html; charset=utf-8");
    // Fixer l’horloge AVANT sky.js, qui prend l’heure de démarrage pour origine.
    const ref=Date.UTC(2026,...(url.searchParams.get("fete")==="noel"?[11,14]:[8,7]),url.searchParams.get("heure")==="23"?22:12);
    res.write('<!doctype html><html class="kafapp"><script>Date.now=()=>'+ref+';</script>');
    return res.end('<script>const nativeMatch=window.matchMedia.bind(window);window.matchMedia=q=>nativeMatch(q.includes("prefers-reduced-motion")?(location.search.includes("quiet")?"all":"not all"):q);</script>'+index.slice(index.indexOf("<body"),index.indexOf("</body>")).replace(/<script[\s\S]*?<\/script>/g,"").replace(/\s(src|poster)="[^"]*"/g,"")+scripts.map(s=>'<script src="'+s+'"></script>').join("")+'</body></html>');
  }
  // Le panneau de Kafville lit le scrutin du jour après son premier délai.
  if(req.method==="GET"&&url.pathname==="/api/community"&&url.searchParams.get("view")==="daily-votes"){
    res.writeHead(200,{"Content-Type":"application/json"});
    return res.end('{"counts":{},"day":"essai"}');
  }
  if(url.pathname==="/api/live"||url.pathname==="/api/tracks"){
    res.writeHead(200,{"Content-Type":"application/json"});
    return res.end(url.pathname==="/api/live"?'{"live":false}':'[]');
  }
  const file=path.resolve(root,"."+decodeURIComponent(url.pathname));
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){
    missing.add(url.pathname);res.writeHead(404);return res.end();
  }
  if(file.endsWith(".js"))res.setHeader("Content-Type","text/javascript; charset=utf-8");
  fs.createReadStream(file).pipe(res);
});
app.on("window-all-closed",()=>{});
app.whenReady().then(()=>server.listen(0,"127.0.0.1",async()=>{
  const base="http://127.0.0.1:"+server.address().port+"/";
  console.log(out);let failed=false;
  try{
    const views=[["jour",13],["crepuscule",20.15],["nuit",23],["reduit",13]];
    for(const season of ["normal","noel"])for(const [name,hour] of views){
      const quiet=name==="reduit",night=name==="nuit";
      const win=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false,partition:"qa"+Number(night)+quiet}});
      const wc=win.webContents;
      wc.session.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith(base)&&!d.url.startsWith("data:")&&!d.url.startsWith("blob:")}));
      wc.on("console-message",(d)=>{if(d.level==="error"){console.error(d.message);failed=true}});
      await win.loadURL(base+"?appli&fete="+season+"&heure="+(name==="crepuscule"&&season==="noel"?16.9:hour)+(quiet?"&quiet":""));
      const exercise=!reference&&(name==="jour"||quiet)?require("./monde-recits.cjs").toString():"null";
      const {image,errors,timings,light}=await wc.executeJavaScript("("+render.toString()+")("+night+","+exercise+","+reference+")");
      fs.writeFileSync(path.join(out,season+"-"+name+".jpg"),Buffer.from(image.split(",")[1],"base64"));
      fs.writeFileSync(path.join(out,season+"-"+name+".json"),JSON.stringify({season,name,light,errors,drawMs:Object.fromEntries(timings)},null,2));
      console.log(light,timings.length,errors,timings.sort((a,b)=>b[1]-a[1]).slice(0,3));
      if(errors.length||timings.length<34||(name==="crepuscule"?light<=0||light>=1:(light<.5)!==night))failed=true;
      win.destroy();
    }
    if(missing.size){console.log([...missing]);failed=true}
  }catch(e){console.error(e);failed=true}
  finally{server.close();app.exit(failed?1:0)}
}));
