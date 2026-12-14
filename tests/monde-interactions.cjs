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
  click("#mondeSoundOpen");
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
  click("#kmBook");click(".wc-tabs [data-view=souvenirs]");
  check(all(".wc-memory").length===34,"Nombre de cartes postales");click(".wc-close");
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
    click(".souvenir-gallery-back");click(".souvenir-close");
  }
  click("#mondeLogOpen");click("#kafEchanges [data-scope=favorites]");click(".echanges-close");
  return "4 profils, audio, cabine privée, validation, épingle, carnet, galerie et 3 formats PNG OK";
};
