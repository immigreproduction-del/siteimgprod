// Rendu de l'application complète sans compte et sans connexion externe.
const {app, BrowserWindow} = require("electron");
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const assert = require("node:assert/strict");
const preview=process.argv.includes("--visite")||process.env.KAF_VISITE==="essai";
const smoke=process.env.KAF_VISITE==="essai";
const out = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"kaf-bureau-"));
const root = path.resolve(process.env.KAF_PUBLIC || path.join(__dirname,"../public"));
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
app.setPath("userData",path.join(out,"profile"));
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("force-device-scale-factor","1");
app.on("window-all-closed",()=>{});
function fixture(visit,animate){
  if(!visit&&animate)localStorage.setItem("kafapp-reduced-motion","0");
  const companion = visit && new URLSearchParams(location.search).get("visiteur") === "compagnon";
  const date = new Date();
  if(!visit||!localStorage.getItem("monde-look"))localStorage.setItem("monde-look",JSON.stringify({v:2,c:companion?6:3,e:0,h:0}));
  for (const key of ["monde-tuto-v1","monde-help-seen"]) localStorage.setItem(key,"1");
  localStorage.setItem("kafmonde-noel-bienvenue",(date.getFullYear() - (date.getMonth()===0?1:0))+"-2");
  window.kafmondeApp = {frameless:!visit};
  if(!visit){
    const stateListeners=[];
    window.kafmondeApp.onState=cb=>stateListeners.push(cb);
    window.testDisplay=state=>stateListeners.forEach(cb=>cb(state));
    window.kafmondeApp.window=action=>window.testAction=action;
  }
  if(visit)document.title="Kafmonde • Visite hors ligne";
  window.ImmigreOnline = {
    open(route,cb){
      const relay = visit && window.KafVisiteTransport;
      if (relay && route.startsWith("/world/")) {
        let online = false;
        const key = relay.open(route, (kind, value) => {
          if (kind === "status") { online = value === "online"; cb.onStatus(value); }
          else if (kind === "message") cb.onMessage(value);
        });
        return {
          get online() { return online; },
          send(message) { return online && message.t !== "sort" && relay.send(key, message); },
          close() { online = false; relay.close(key); },
        };
      }
      const timer=setTimeout(()=>{
        cb.onStatus("online");
        cb.onMessage({t:"welcome",me:{id:"test-local",name:"Explorateur",xp:236},people:[],history:[],
          habits:["wh1","wt1"],now:Date.now()});
      },50);
      // Laisser le jeu prendre son chemin hors ligne pour les paquets de Noël.
      return {send(message){return message.t!=="sort"},close(){clearTimeout(timer)},online:true};
    }
  };
}
const mime={".css":"text/css",".js":"text/javascript",".html":"text/html",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ttf":"font/ttf",".mp3":"audio/mpeg"};
const server=http.createServer((req,res)=>{
  const uri=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  if(preview && uri==="/monde/compte.js"){
    const { offlineAccount } = require("./monde-visite-carnet.cjs");
    res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"});
    return res.end("("+offlineAccount.toString()+")()");
  }
  if(uri==="/essai-jeux"){
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.end('<!doctype html><body><script>window.WorldMaps={desktop:true}</script><script src="/monde/activites.js"></script></body>');
  }
  if(uri==="/online-client.js"){
    res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"});
    return res.end("("+fixture.toString()+")("+preview+","+(process.env.KAF_ANIMATE==="1")+")");
  }
  if(uri.startsWith("/api/")){
    res.writeHead(200,{"Content-Type":"application/json"});
    return res.end(JSON.stringify(uri==="/api/monde"?{xp:236,balance:1824,today:24}:uri==="/api/tracks"?[]:{live:false}));
  }
  const file=path.resolve(root,"."+uri+(uri.endsWith("/")?"index.html":""));
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end()}
  res.setHeader("Content-Type",mime[path.extname(file)]||"application/octet-stream");
  // Pour contrôler les deux retouches locales de la copie de travail sans les importer.
  const clothes = process.env.KAF_CLOTHES;
  const override = clothes && /^\/monde\/(art|habits)\.js$/.test(uri);
  if (override && uri === "/monde/art.js" && !process.env.KAF_PUBLIC) {
    // Conserver les réactions de la branche quand l'essai charge la coupe de manteau de la copie locale.
    const source = fs.readFileSync(path.join(clothes, "art.js"), "utf8");
    const branch = fs.readFileSync(file, "utf8");
    const coat = /    \/\/ Le haut d'hiver \(habits\.js\)[\s\S]*?(?=\r?\n    if \(back\) \{)/;
    const fit = source.match(coat)?.[0];
    if (!fit || !coat.test(branch)) { res.writeHead(500); return res.end("Coupe introuvable"); }
    return res.end(branch.replace(coat, () => fit));
  }
  fs.createReadStream(override ? path.join(clothes,path.basename(file)) : file).on("error",()=>res.destroy()).pipe(res);
});
app.whenReady().then(()=>server.listen(0,"127.0.0.1",async()=>{
  console.log(out);
  const base="http://127.0.0.1:"+server.address().port+"/";
  const visitOptions = (slot) => ({
    backgroundThrottling: false, offscreen: smoke, partition: "kaf-visite-" + slot,
    preload: path.join(__dirname, "monde-visite-preload.cjs"),
  });
  const win = new BrowserWindow({
    width: 1280, height: 720, useContentSize: true, minWidth: preview ? 920 : 0, minHeight: preview ? 540 : 0,
    show: false, frame: preview, webPreferences: preview ? visitOptions("principale") : { backgroundThrottling: false, offscreen: true },
  });
  const wc=win.webContents, run=code=>wc.executeJavaScript(code);
  const errors=[];
  const guard = (contents) => {
    contents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !d.url.startsWith(base) && !d.url.startsWith("data:") && !d.url.startsWith("blob:") }));
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    if (preview) contents.on("will-navigate", (event, url) => { if (!url.startsWith(base)) event.preventDefault(); });
  };
  guard(wc);
  if (preview) {
    const { Menu, screen } = require("electron");
    const { createVisitRelay } = require("./monde-visite-relais.cjs");
    const directory = path.join(smoke ? out : app.getPath("appData"), "Kafmonde-visite");
    const relay = createVisitRelay(base, directory);
    let companion = null, opening = null;
    relay.register(wc, "principale");

    const destination = (target) => new URL(target.webContents.getURL() || base).searchParams;
    const here = (target) => target.webContents.executeJavaScript(
      'window.KafAgenda?.here?.() || new URLSearchParams(location.search).get("carte") || "kafville"'
    ).catch(() => "kafville");
    const load = (target, map, season, hour) => {
      const query = new URLSearchParams({
        appli: "", carte: map, fete: season, heure: hour,
        visiteur: target === win ? "principale" : "compagnon",
      });
      return target.loadURL(base + "monde/?" + query);
    };
    const travel = (target, map) => {
      const view = destination(target);
      return load(target, map, view.get("fete") || "normal", view.get("heure") || "13");
    };
    const change = async (target, season, hour) => load(target, await here(target), season, hour);
    const sunrise = async target => {
      const rise = await target.webContents.executeJavaScript("WorldSky.state().rise");
      return change(target, destination(target).get("fete") || "normal", rise);
    };
    const showFilms = target => target.webContents.executeJavaScript('window.WorldCarnet?.open("scenes")');
    const toggleMotion = target => target.webContents.executeJavaScript('document.querySelector(".app-reduced-motion")?.click()');
    const follow = async () => {
      if (!companion) return openCompanion();
      if (opening) await opening;
      if (!companion || win.isDestroyed()) return null;
      const view = destination(win);
      await load(companion, await here(win), view.get("fete") || "normal", view.get("heure") || "13");
      if (!smoke) companion.show();
      return companion;
    };
    const openCompanion = async () => {
      if (opening) return opening;
      if (companion && !companion.isDestroyed()) {
        if (!smoke) companion.show();
        return companion;
      }
      const area = screen.getDisplayMatching(win.getBounds()).workArea;
      const width = Math.min(1100, area.width), height = Math.min(620, area.height);
      const target = new BrowserWindow({
        width, height, minWidth: 920, minHeight: 540,
        x: Math.max(area.x, Math.min(win.getBounds().x + 124, area.x + area.width - width)),
        y: Math.max(area.y, Math.min(win.getBounds().y + 60, area.y + area.height - height)),
        show: false, frame: true, webPreferences: visitOptions("compagnon"),
      });
      companion = target;
      guard(target.webContents);
      relay.register(target.webContents, "compagnon");
      target.once("closed", () => { if (companion === target) companion = null; });
      const view = destination(win);
      opening = here(win).then(map => load(target, map, view.get("fete") || "normal", view.get("heure") || "13"))
        .then(() => { if (!smoke) target.show(); return target; })
        .catch(error => { if (!target.isDestroyed()) target.destroy(); throw error; })
        .finally(() => { opening = null; });
      return opening;
    };
    const focused = (target) => target === companion ? companion : win;
    const menuAction = (work) => (_item, target) => {
      Promise.resolve(work(focused(target))).catch(error => console.error("Visite hors ligne", error));
    };
    win.on("close", event => {
      if (!companion || companion.isDestroyed()) return;
      event.preventDefault();
      companion.once("closed", () => { if (!win.isDestroyed()) win.close(); });
      companion.close();
    });
    win.once("closed", () => {
      relay.dispose();
      server.close();
      app.quit();
    });
    try {
      await load(win, "kafville", "normal", 13);
      const maps = await run("Object.values(WorldMaps).filter(m=>m.id&&!m.trip).map(m=>[m.id,m.name])");
      const menu = Menu.buildFromTemplate([
        { label: "Visite hors ligne", submenu: [
          { label: "Jour", accelerator: "F2", click: menuAction(target => change(target, "normal", 13)) },
          { label: "Noël • nuit", accelerator: "F3", click: menuAction(target => change(target, "noel", 20)) },
          { label: "Noël • jour", accelerator: "F4", click: menuAction(target => change(target, "noel", 13)) },
          { label: "Nuit", accelerator: "F6", click: menuAction(target => change(target, "normal", 23)) },
          { label: "Lever du soleil", accelerator: "CmdOrCtrl+Shift+L", click: menuAction(sunrise) },
          { type: "separator" },
          { id: "visite-compagnon", label: "Ouvrir la deuxième fenêtre", accelerator: "F7", click: menuAction(openCompanion) },
          { id: "visite-suivi", label: "Rejoindre la fenêtre principale", accelerator: "F9", click: menuAction(follow) },
          { label: "Fermer la deuxième fenêtre", click: () => companion?.close() },
          { type: "separator" },
          { label: "Fermer cette fenêtre", role: "close" },
        ] },
        { label: "Aller directement à…", submenu: maps.map(([id, label]) => ({ label, click: menuAction(target => travel(target, id)) })) },
        { label: "Découvrir", submenu: [
          { id: "visite-bobines", label: "Les bobines de Miette", accelerator: "CmdOrCtrl+Shift+B", click: menuAction(showFilms) },
          { label: "Alterner animations complètes et réduites", accelerator: "CmdOrCtrl+Shift+M", click: menuAction(toggleMotion) },
        ] },
        { label: "Affichage", submenu: [{ label: "Plein écran", role: "togglefullscreen" }, { label: "Recharger", role: "reload" }] },
      ]);
      Menu.setApplicationMenu(menu);
      if (!smoke) { win.show(); return; }
      assert.equal(menu.getMenuItemById("visite-compagnon").accelerator, "F7");
      assert.equal(menu.getMenuItemById("visite-suivi").accelerator, "F9");
      assert.equal(await showFilms(win),true);
      assert.equal(await run('!!document.querySelector(".wc-film") && !document.querySelector("[data-page=scenes]").hidden'),true);
      await run('document.querySelector(".wc-close").click()');
      const reduced=await run("window.kafMotionReduced");
      await toggleMotion(win);
      assert.equal(await run("window.kafMotionReduced"),!reduced);
      await toggleMotion(win);
      const second = await openCompanion();
      await require("./monde-visite-essai.cjs")({ win, second, follow, load });
      assert.equal(await run('!!document.querySelector("#kmGames")'), true);
      console.log("Visite hors ligne à deux, changement de saison et menu", maps.length);
      const closed = new Promise(resolve => win.once("closed", resolve));
      win.close();
      await closed;
      assert.equal(second.isDestroyed(), true, "La fermeture principale ferme aussi le compagnon");
      const { visitBook } = require("./monde-visite-carnet.cjs");
      assert.equal(visitBook(directory, "test-compagnon").bits[0] & 4, 4, "Dernière décoration du compagnon à la fermeture");
      return;
    } catch (error) {
      console.error(error);
      app.exit(1);
      return;
    }
  }
  wc.on("console-message",d=>{if(d.level==="error" && !d.message.startsWith("Failed to load resource")) errors.push([d.message,d.sourceId,d.lineNumber])});
  const capture=async name=>{
    await wait(350);
    const shot=await wc.capturePage();
    assert.ok(!shot.isEmpty());
    fs.writeFileSync(path.join(out,name+".png"),shot.toPNG());
    console.log(name,await run('Array.from(document.querySelectorAll(".monde-panel:not([hidden]),.monde-top,.monde-bottom")).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])'));
  };
  try{
    if(!process.env.KAF_PUBLIC){
      await win.loadURL(base+"essai-jeux");
      const result=await run("("+require("./monde-activites.cjs").toString()+")()");
      assert.equal(result,10);
      console.log("10 jeux terminés, changement de carte et isolation des records OK");
    }
    for(const args of (process.env.KAF_VIEWS || "kafville:normal:13:1280,kafville:noel:20:960").split(",")){
      const [id,season,hour,width,actions]=args.split(":");
      win.setContentSize(+width,Math.round(+width*9/16));
      const location=base+"monde/?appli&carte="+id+"&fete="+season+"&heure=";
      await win.loadURL(location+(hour==="aube"?7:hour));
      if(hour==="aube")await win.loadURL(location+await run("WorldSky.state().rise"));
      await run('document.fonts.ready.then(()=>true)');
      for(let j=0;j<90 && !await run('!document.querySelector("#mondeLoading") && document.querySelector("#mondeStatus").hidden && !!document.querySelector(".app-hotbar")');j++)await wait(100);
      assert.equal(await run('WorldFete.season()'),season);
      const name=[id,season,hour,width].join("-");
      assert.equal(await run('document.querySelector("#mondeStatus").hidden && !document.querySelector("#mondeLoading")'),true);
      await run('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))');
      await wait(1700);
      await capture(name);
      for(const selector of (actions||"").split("+").filter(Boolean)){
        await run('document.querySelector('+JSON.stringify(selector)+').click()');
        await capture(name+"-"+selector.replace(/[^a-z0-9]/gi,""));
      }
      if(process.env.KAF_DANSE==="1"&&id==="boite"){
        assert.equal(await run(`(()=>{
          const q=s=>document.querySelector(s);
          const player=(id,x,isMe)=>({id,isMe,player:true,look:{},anim:{},bubbles:[],
            body:{x,y:603,vx:0,vy:0,d:1,ground:{solid:true},dance:true}});
          const p=player("test-local",588,true),other=player("autre",690,false);
          const c=document.createElement("canvas").getContext("2d");
          const tick=t=>KafScenes.draw(c,WorldMaps.boite,t,[p,other],false,p);
          tick(420000010);tick(420000010.6);
          const btn=q("#kmStoryPage > button:last-child");
          if(!q(".kaf-groupe-picker").hidden)throw Error("Ouverture spontanée");
          if(btn.hidden)throw Error("Proposition absente "+JSON.stringify(KafRecits.status()));
          if(q("#kmStoryPage").hidden)q(".km-story-pin").click();
          btn.click();
          return !q(".kaf-groupe-picker").hidden;
        })()`),true,"La photo attend une action explicite après la danse");
        await capture(name+"-invitation");
        await run('document.querySelector(".kaf-groupe-close").click()');
      }
      if(process.env.KAF_TIRAGES==="1"){
        const url=await run("("+require("./monde-tirages.cjs").toString()+")()");
        if(hour==="aube")assert.ok(url,"Le lever du soleil doit produire une carte postale");
        if(url){
          fs.writeFileSync(path.join(out,name+"-tirage.png"),Buffer.from(url.split(",")[1],"base64"));
          await capture(name+"-carnet");
          await run('document.querySelector(".wc-close").click()');
        }
        console.log("Contrôle des tirages",id,season,url?"PNG vérifié":"aucun tirage hors créneau");
      }
      if(process.env.KAF_LIGHT==="1")console.log(await run("("+require("./monde-eclairage.cjs").toString()+")()"));
      if(process.env.KAF_BOBINES==="1"){
        for(const step of [1,2]){
          await run("("+require("./monde-bobines.cjs").toString()+")("+step+")");
          await wait(550);
          await capture(name+(step===1?"-bobines":"-cadre"));
        }
        await run('document.querySelector(".souvenir-close").click()');
        console.log("7 régions, 34 scènes, 14 tirages et cadre préselectionné contrôlés");
      }
      if(process.env.KAF_POSTE==="1"){
        const url=await run("("+require("./monde-poste.cjs").toString()+")()");
        fs.writeFileSync(path.join(out,"courrier-"+season+".png"),Buffer.from(url.split(",")[1],"base64"));
        await capture(name+"-courrier");
        await run('document.querySelector(".wc-close").click()');
        await capture(name+"-compagnon");
        console.log("Courrier "+season+" · 6 collectes, carnet, trajet, doublons et PNG vérifiés");
      }
      if(process.env.KAF_SAPIN==="1"){
        const url=await run("("+require("./monde-sapin.cjs").toString()+")()");
        fs.writeFileSync(path.join(out,"carte-de-voeux.png"),Buffer.from(url.split(",")[1],"base64"));
        await capture(name+"-sapin-complet");
        console.log("34 illustrations, guidage, sélection au clavier et carte de vœux contrôlés");
      }
      if(process.env.KAF_MANNEQUINS==="1"){
        const views=await run("("+require("./monde-mannequins.cjs").toString()+")()");
        fs.writeFileSync(path.join(out,"mannequins-"+season+".png"),Buffer.from(views.split(",")[1],"base64"));
      }
      if(process.env.KAF_INTERACTIONS==="1")console.log(await run("("+require("./monde-interactions.cjs").toString()+")()"));
    }
    assert.deepEqual(errors,[]);
  }catch(e){console.error(e,errors);process.exitCode=1}
  finally{win.destroy();server.close();app.exit(process.exitCode||0)}
}));
