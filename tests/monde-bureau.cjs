// Rendu de l'application complète sans compte et sans connexion externe.
const {app, BrowserWindow} = require("electron");
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const assert = require("node:assert/strict");
const out = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"kaf-bureau-"));
const root = path.resolve(process.env.KAF_PUBLIC || path.join(__dirname,"../public"));
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
app.setPath("userData",path.join(out,"profile"));
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("force-device-scale-factor","1");
app.on("window-all-closed",()=>{});
function fixture(){
  const date = new Date();
  localStorage.setItem("monde-look",JSON.stringify({v:2,c:3,e:0,h:0}));
  for (const key of ["monde-tuto-v1","monde-help-seen"]) localStorage.setItem(key,"1");
  localStorage.setItem("kafmonde-noel-bienvenue",(date.getFullYear() - (date.getMonth()===0?1:0))+"-2");
  window.kafmondeApp = {frameless:true};
  window.ImmigreOnline = {
    open(_,cb){
      const timer=setTimeout(()=>{
        cb.onStatus("online");
        cb.onMessage({t:"welcome",me:{id:"test-local",name:"Explorateur",xp:236},people:[],history:[],now:Date.now()});
      },50);
      return {send(){return true},close(){clearTimeout(timer)},online:true};
    }
  };
}
const mime={".css":"text/css",".js":"text/javascript",".html":"text/html",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ttf":"font/ttf",".mp3":"audio/mpeg"};
const server=http.createServer((req,res)=>{
  const uri=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  if(uri==="/essai-jeux"){
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.end('<!doctype html><body><script>window.WorldMaps={desktop:true}</script><script src="/monde/activites.js"></script></body>');
  }
  if(uri==="/online-client.js"){
    res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"});
    return res.end("("+fixture.toString()+")()");
  }
  if(uri.startsWith("/api/")){
    res.writeHead(200,{"Content-Type":"application/json"});
    return res.end(JSON.stringify(uri==="/api/monde"?{xp:236,balance:1824,today:24}:uri==="/api/tracks"?[]:{live:false}));
  }
  const file=path.resolve(root,"."+uri+(uri.endsWith("/")?"index.html":""));
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end()}
  res.setHeader("Content-Type",mime[path.extname(file)]||"application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
app.whenReady().then(()=>server.listen(0,"127.0.0.1",async()=>{
  console.log(out);
  const base="http://127.0.0.1:"+server.address().port+"/";
  const win=new BrowserWindow({width:1280,height:720,show:false,frame:false,webPreferences:{backgroundThrottling:false,offscreen:true}});
  const wc=win.webContents, run=code=>wc.executeJavaScript(code);
  const errors=[];
  wc.session.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith(base)&&!d.url.startsWith("data:")&&!d.url.startsWith("blob:")}));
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
      await win.loadURL(base+"monde/?appli&carte="+id+"&fete="+season+"&heure="+hour);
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
      if(process.env.KAF_INTERACTIONS==="1")console.log(await run("("+require("./monde-interactions.cjs").toString()+")()"));
    }
    assert.deepEqual(errors,[]);
  }catch(e){console.error(e,errors);process.exitCode=1}
  finally{win.destroy();server.close();app.exit(process.exitCode||0)}
}));
