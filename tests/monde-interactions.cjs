// Exécuté par monde-bureau.cjs dans le client complet, avec un profil jetable.
module.exports=async function interactions(){
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const check=(v,label)=>{if(!v)throw Error(label)};
  const click=s=>{check($(s),"Commande introuvable "+s);$(s).click()};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function until(fn,label){
    for(let i=0;i<100;i++){if(fn())return;await wait(40)}
    throw Error(label+" • "+($(".souvenir-status")?.textContent||""));
  }
  click(".km-plaque");
  check(new Set(all(".ka-show").map(b=>b.dataset.event)).size===7,"Sept spectacles");
  check(all(".ka-stop").length===(WorldNoel.on()?4:0),"Tournée saisonnière");
  if(WorldNoel.on()){
    click('.ka-stop[data-tree="chalet"]');
    check(WorldRoute.path().at(-1)==="chalet","Trajet du Chalet");
    WorldRoute.clear();
  }else click(".ka-close");
  click("#mondeSoundOpen");
  const display=$(".app-hz-move");
  check(display.hidden && !display.getClientRects().length,"Option multi-écrans sur une seule dalle");
  const state={displayHz:60,scaleFactor:1,wakeCount:0,nextDisplay:{width:1920,height:1080,hz:144}};
  window.testDisplay(state);
  check(!display.hidden && display.textContent.includes("144 Hz"),"Second écran");
  display.click();check(window.testAction==="next-display","Changement d’écran");
  window.testDisplay({...state,maximized:true});
  check(display.disabled,"Fenêtre agrandie");
  let wake=false;
  window.addEventListener("kaf-display",e=>wake=e.detail.wake,{once:true});
  window.testDisplay({...state,scaleFactor:1.5,maximized:false,wakeCount:1,nextDisplay:null});
  check(wake&&display.hidden,"Réveil et déconnexion d’écran");
  for(const key of ["lite","high","ultra","balanced"]){
    const select=$(".km-quality");select.value=key;select.dispatchEvent(new Event("change"));
    check(KafRendu.current()===key&&$("#mondeLite").checked===(key==="lite"),"Profil "+key);
  }
  for(const input of all("[id^=mixKaf]")){
    input.value=65;input.dispatchEvent(new Event("input"));
  }
  check(all("[id^=mixKaf]").length===4,"Mixage");
  click("#mondeSoundOpen");
  const original=JSON.stringify(WorldLook.get());
  click("#mondeLookOpen");
  const bodies=all('button[data-look="p"]'),poses=all("#mondeLookPoses [data-pose]");
  click(".km-rotate");
  check($('#mondeLookPoses [data-pose=back]').getAttribute("aria-pressed")==="true","Vue de dos par rotation");
  click(".km-rotate");
  check($('#mondeLookPoses [data-pose=idle]').getAttribute("aria-pressed")==="true","Retour au profil par rotation");
  check(bodies.length===WorldPersos.LIST.length && poses.length===4,"Catalogue des silhouettes et poses");
  for(const body of bodies){
    body.click();
    for(const pose of poses){
      pose.click();
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
      check(pose.getAttribute("aria-pressed")==="true","Pose "+pose.dataset.pose);
      const cv=$("#mondeLookPreview");
      const rgba=cv.getContext("2d").getImageData(0,0,cv.width,cv.height).data;
      check(rgba.some((v,i)=>i%4===3&&v>0),"Aperçu vide "+body.dataset.value);
    }
  }
  click("#mondeLookClose");
  check(original===JSON.stringify(WorldLook.get()),"Essai public involontaire");
  click("#mondeLookOpen");
  const choice='button[data-look="p"][data-value="2"]';
  click(choice);click("#mondeLookUndo");
  check($(choice).getAttribute("aria-pressed")==="false","Annulation individuelle");
  click(choice);click(".km-star");click(".km-only");
  check($(choice).classList.contains("km-kept")&&!$(choice).classList.contains("km-miss"),"Favori du dressing");
  click(".km-only");click("#kmResetLook");
  click(choice);click("#kmBefore");click("#kmBefore");
  check(original===JSON.stringify(WorldLook.get()),"Essai rendu public");
  click("#mondeLookClose");
  check(original===JSON.stringify(WorldLook.get()),"Fermeture de la cabine");
  click("#mondeLookOpen");click(choice);click("#kmWear");
  check(WorldLook.get().p===2,"Validation de la tenue");
  click("#mondeFriendsOpen");click("#mondeFriends .km-pin");click("#mondeMissionsOpen");
  check(!$("#mondeFriends").hidden&&!$("#mondeMissions").hidden,"Fenêtre épinglée");
  click("#mondeFriends .km-pin");click("#mondeFriendsClose");click("#mondeMissionsClose");
  click("#kmBook");click(".wc-tabs [data-view=secrets]");
  const clue=all(".wc-reveal")[0],line=clue.closest("li").querySelector("p"),hint=line.textContent;
  check(all(".wc-reveal").length+all(".wc-titles button").length===28,"Distinctions et indices");
  clue.click();check(hint!==line.textContent,"Solution de l’indice");
  clue.click();check(hint===line.textContent,"Indice masqué");
  click(".wc-tabs [data-view=souvenirs]");
  check(all(".wc-memory").length===34,"Nombre de cartes postales");
  click(".wc-tabs [data-view=scenes]");
  const stories=new Set();
  for(let i=0;i<all(".wc-scene-filter").length;i++){
    all(".wc-scene-filter")[i].click();
    for(const card of all(".wc-scene-card")){
      check(card.querySelectorAll("li").length===4&&card.querySelector(".wc-bauble"),"Carnet incomplet");
      stories.add(card.querySelector("button[data-destination]").dataset.destination);
    }
  }
  check(stories.size===34,"Lieux manquants dans le carnet des scènes");
  click(".wc-close");
  for(const [index,width,height] of [[0,2560,1440],[1,1440,2560],[2,2048,2048]]){
    click("#kmPhoto");await wait(200);
    all(".souvenir-formats button")[index].click();
    click(".souvenir-timers button:last-child");
    click(".souvenir-people-list input");
    click(".souvenir-shoot");
    await until(()=>!$(".souvenir-keep").disabled,"Capture "+index);
    click(".souvenir-keep");
    await until(()=>$(".souvenir-status").textContent.includes("gardée"),"Enregistrement "+index);
    click(".souvenir-gallery-open");
    await until(()=>all(".souvenir-gallery-card").length===index+1,"Galerie "+index);
    const img=$(".souvenir-gallery-card img");await img.decode();
    check(img.naturalWidth===width&&img.naturalHeight===height,"Dimensions "+index);
    if(index===2){
      const region=$(".souvenir-region");
      for(const value of ["montagne",""]){
        region.value=value;region.dispatchEvent(new Event("change"));
        check(all(".souvenir-gallery-card").length===(value?0:3),"Filtre de région");
      }
      const confirm=window.confirm;
      try{
        window.confirm=()=>false;
        click(".souvenir-gallery-card button:last-child");
        check(all(".souvenir-gallery-card").length===3,"Suppression annulée");
        window.confirm=()=>true;
        click(".souvenir-gallery-card button:last-child");
        await until(()=>all(".souvenir-gallery-card").length===2,"Suppression confirmée");
      }finally{window.confirm=confirm}
    }
    click(".souvenir-gallery-back");click(".souvenir-close");
  }
  click("#mondeLogOpen");
  const historyHandle=$("#kafEchangesTitre");
  check(historyHandle?.getAttribute("role")==="group"&&historyHandle.getAttribute("aria-label").includes("Déplacer"),"Historique déplaçable et accessible au clavier");
  const archiveBefore=$("#kafEchanges").getBoundingClientRect().left;
  historyHandle.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));
  const archiveAfter=$("#kafEchanges").getBoundingClientRect().left;
  const chatPrefs=JSON.parse(localStorage.getItem("kafapp-echanges-v1")||"{}");
  check(archiveAfter>archiveBefore&&Number.isFinite(chatPrefs.x)&&Number.isFinite(chatPrefs.y),"Position de l’historique mémorisée");
  click("#kafEchanges [data-scope=favorites]");click(".echanges-close");
  return bodies.length+" silhouettes × 4 poses, 4 profils, audio, cabine privée, validation, épingle, carnet, galerie, filtres, suppression et 3 formats PNG OK";
};
