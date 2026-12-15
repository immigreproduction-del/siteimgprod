/* Interface du bureau. Les commandes d'origine gardent leurs gestionnaires et leur état. */
(() => {
  "use strict";
  const html = document.documentElement;
  if (!html.classList.contains("kafapp")) return;
  const $ = (s, root=document) => root.querySelector(s);
  const el = (tag, cls, markup="") => {
    const node = document.createElement(tag);
    node.className = cls;
    node.innerHTML = markup;
    return node;
  };
  const art = window.KafInsigne;
  const btn = (label, icon, action) => {
    const node = el("button","km-button",art(icon));
    node.type = "button";
    node.setAttribute("aria-label",label);
    node.dataset.tip = label;
    node.onclick = action;
    return node;
  };
  const store = (key,value) => {
    try {
      if (value === undefined) return localStorage.getItem("kaf-ui-"+key);
      localStorage.setItem("kaf-ui-"+key,value);
    } catch {}
  };
  const clamp = (x,min,max) => Math.max(min, Math.min(max,x));
  function mount(){
    if (html.classList.contains("km")) return;
    const top = $(".monde-top"), tools = $(".monde-tools"), me = $("#mondeMe");
    const profile = el("div","km-player"), place = el("div","km-place");
    const face = el("canvas","km-face");
    face.width = face.height = 144;
    const nick = el("strong","km-name");
    const personal = el("div","km-stats");
    personal.append(nick,$(".monde-me-text"),$(".monde-me-kp"));
    me.prepend(face,personal);
    profile.append(me,$("#mondeNeeds"));
    const guide = $("#mondeCount");
    const plaque = el("button","km-plaque",'<span class="km-sky"></span><span><strong></strong><small></small></span>');
    plaque.type = "button";
    plaque.onclick = () => window.KafJeux?.agenda();
    place.append(plaque,guide);
    const friends = $("#mondeFriendsOpen");
    const book = btn("Carnet d’exploration","book",()=>window.WorldCarnet?.open());
    book.id = "kmBook";
    const camera = btn("Mode photo","camera",()=>window.WorldSouvenir?.open());
    camera.id = "kmPhoto";
    const drawer = el("div","km-overflow");
    drawer.hidden = true;
    drawer.id = "kmOptions";
    const toggle = btn("Autres commandes","more",()=>menu(drawer.hidden));
    toggle.setAttribute("aria-controls",drawer.id);
    function menu(on){
      drawer.hidden = !on;
      toggle.setAttribute("aria-expanded",String(on));
    }
    menu(false);
    for(const selector of [".app-search",".app-keys-open",".app-dnd-btn","#mondeHelpOpen","#mondeRefresh",".app-full","#mondeBack"]){
      const control = $(selector);
      if (control) drawer.append(control);
    }
    const primary = [friends,$("#mondeLookOpen"),$("#mondeMissionsOpen"),book,camera,$("#mondeSoundOpen"),toggle];
    tools.prepend(...primary);
    tools.append(drawer);
    $(".monde-nav").hidden = true;
    top.prepend(profile,place);
    const live = $("#mondeLive");
    profile.append(live);
    for (const [selector,key] of Object.entries({
      "#mondeCount":"plan","#mondeFriendsOpen":"friends","#mondeBagOpen":"bag",
      "#mondeNeedFood":"food","#mondeNeedThirst":"water","#mondeMissionsOpen":"missions",
      "#mondeLookOpen":"look","#mondeSoundOpen":"settings","#mondeLogOpen":"chat"
    })) {
      const holder=$(selector);
      holder.querySelector("svg")?.remove();
      holder.insertAdjacentHTML("afterbegin",art(key));
    }
    document.addEventListener("pointerdown",e=>{
      if(!drawer.hidden&&!drawer.contains(e.target)&&!toggle.contains(e.target))menu(false);
    },true);
    drawer.addEventListener("click",()=>menu(false));
    window.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&!drawer.hidden){
        menu(false);toggle.focus();event.stopImmediatePropagation();
      }
    },true);
    const wheel = btn("Roue des actions · E","wheel",()=>window.WorldPoses?.wheel());
    wheel.id="kmWheel";
    const games=btn("Jeux libres et rendez-vous","trophy",()=>window.KafJeux?.open());
    games.id="kmGames";
    $("#mondeSide").prepend(games,wheel);
    $("#mondeInput").placeholder="Entrée pour parler…";
    const updatePlace = () => {
      const mapName = $("#mondeMapName").textContent;
      const state = window.WorldSky.state();
      const winter = window.WorldFete?.season()==="noel";
      plaque.title = winter ? "Tournée des sapins et spectacles" : "Programme des spectacles";
      const mins = Math.floor(state.hour * 60) % 1440;
      const key = winter ? "winter" : state.light < .5 ? "moon" : "sun";
      const icon = $(".km-sky",plaque);
      if(icon.dataset.art!==key){icon.innerHTML=art(key);icon.dataset.art=key}
      html.classList.toggle("km-winter",winter);
      $("strong",plaque).textContent=mapName==="Accueil"?"Kafville":mapName;
      $("small",plaque).textContent=[Math.floor(mins/60),mins%60].map(n=>String(n).padStart(2,"0")).join(" h ")+(winter?"  ·  Noël":"");
    };
    new MutationObserver(updatePlace).observe($("#mondeMapName"),{childList:true});
    updatePlace();
    setInterval(()=>{if(!document.hidden)updatePlace()},10000);
    let last="", lastBlink=0;
    const portrait=()=>{
      if(me.hidden||document.hidden||!window.WorldLook?.portrait)return;
      const who=window.WorldPoses.myName()||"Mon profil";
      if(nick.textContent!==who){nick.textContent=who;me.title=who+" · Mon profil"}
      const now=performance.now(), look=JSON.stringify(window.WorldLook.get());
      const blink=!window.kafMotionReduced&&now%4000>3860;
      if(last===look&&lastBlink===blink)return;
      window.WorldLook.portrait(face,now);
      last=look;lastBlink=blink;
    };
    portrait();
    setInterval(portrait,110);
    html.classList.add("km");
    const restorePanels=panels();
    const settings=$("#mondeSound");
    const box=el("section","km-display",'<h2>Mon interface</h2>');
    function choice(name,label,options,defaultKey,apply){
      const row = el("label","km-pref");
      row.append(label);
      const select = el("select","");
      for(const [key,text] of Object.entries(options)) select.add(new Option(text,key));
      const saved = store(name);
      select.value = Object.hasOwn(options,saved)?saved:defaultKey;
      select.onchange=()=>{store(name,select.value);apply(select.value)};
      apply(select.value);
      row.append(select); box.append(row);
      return select;
    }
    const mode=choice("mode","Disposition",{classic:"Classique",compact:"Compacte",cinema:"Immersive"},"classic",value=>html.dataset.kmMode=value);
    choice("taille","Taille des commandes",{small:"Petite",normal:"Normale",large:"Grande"},"normal",value=>html.dataset.kmSize=value);
    // La languette suit le lieu réellement dessiné, y compris au retour d’un voyage.
    const arrival=el("section","km-story");
    const pin=el("button","km-story-pin",art("book")+"<b></b><small></small>");
    pin.type="button";pin.setAttribute("aria-controls","kmStoryPage");
    const note=el("div","km-story-paper",'<div class="km-story-tabs"></div><p></p>');
    note.id="kmStoryPage";
    const solo=el("button",""),duo=el("button","");
    for(const tab of [solo,duo]){
      tab.type="button";$(".km-story-tabs",note).append(tab);
      tab.onclick=()=>{team=tab===duo;describe();clearTimeout(fold)};
    }
    let scene,team=false,fold,preference="pin";
    const film=el("button","km-story-film");
    film.type="button";
    film.onclick=()=>{unfold(false);window.WorldCarnet?.open("scenes")};
    const dancePhoto=el("button","km-story-film");
    dancePhoto.type="button";
    dancePhoto.textContent="Proposer une photo de groupe";
    dancePhoto.onclick=()=>{unfold(false);window.KafPhoto?.invite?.()};
    note.append(film,dancePhoto);
    let rewardTimer;
    function describe(){
      if(!scene)return;
      const noel=window.WorldFete?.season()==="noel";
      const flags=(scene.mask>>(noel?2:0))&3;
      dancePhoto.hidden=scene.id!=="boite"||!team||!(flags&2)||!window.KafPhoto?.invite;
      const chapter=window.KafBobines?.chapters(window.KafRecits.list(),noel).find(ch=>ch.ids.includes(scene.id));
      film.hidden=!chapter;
      if(chapter)film.textContent=chapter.missing.length
        ?"Bobines de Miette · "+chapter.count+"/"+chapter.ids.length+" ↗"
        :"Cadre débloqué · "+chapter.title+" ↗";
      $("b",pin).textContent=scene.title;
      $("small",pin).textContent=flags===3?"✓":(flags?1:0)+"/2";
      solo.textContent=(flags&1?"✓ ":"")+"En solo";
      duo.textContent=(flags&2?"✓ ":"")+"À plusieurs";
      solo.setAttribute("aria-pressed",String(!team));
      duo.setAttribute("aria-pressed",String(team));
      $("p",note).textContent=team?scene.duo:scene.solo;
      pin.title="Scène du lieu · "+scene.title+(noel?" · Noël":"");
      arrival.classList.toggle("km-complete",flags===3);
    }
    function unfold(open,temporary=false){
      clearTimeout(fold);
      pin.setAttribute("aria-expanded",String(open));note.hidden=!open;
      if(open&&temporary)fold=setTimeout(()=>{if(!arrival.matches(":hover,:focus-within"))unfold(false)},5200);
    }
    function announce(item,completed){
      if(!item)return;
      clearTimeout(rewardTimer);
      scene=item;team=completed==="duo"||(!completed&&Boolean(item.mask&(html.classList.contains("km-winter")?4:1)));
      describe();
      const flags=(item.mask>>(window.WorldFete?.season()==="noel"?2:0))&3;
      if(completed&&flags!==3&&!film.hidden&&window.KafBobines.earned(window.KafRecits.list())
        .some(ch=>ch.winter===(window.WorldFete?.season()==="noel")&&ch.ids.includes(item.id))){
        $("b",pin).textContent="Cadre photo débloqué !";
        rewardTimer=setTimeout(()=>{$("b",pin).textContent=scene.title},5200);
      }
      const auto=preference==="auto"&&html.dataset.kmMode==="classic"&&innerWidth>=860;
      if(completed==="duo"&&!dancePhoto.hidden&&!auto){
        clearTimeout(rewardTimer);
        $("b",pin).textContent="Photo de groupe ?";
        rewardTimer=setTimeout(()=>{$("b",pin).textContent=scene.title},6500);
      }
      unfold(auto,true);
    }
    pin.onclick=()=>unfold(note.hidden);
    arrival.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&!note.hidden){event.stopPropagation();unfold(false);pin.focus()}
    });
    document.addEventListener("pointerdown",event=>{
      if(!note.hidden&&!arrival.contains(event.target))unfold(false);
    },true);
    arrival.append(pin,note);place.append(arrival);
    unfold(false);
    window.addEventListener("keydown",event=>{
      if(!note.hidden&&["ArrowRight","ArrowLeft","ArrowUp","ArrowDown","Space"].includes(event.code)&&!arrival.contains(event.target))unfold(false);
    });
    window.KafRecits?.onScene(announce);
    choice("scene","Indices du lieu",{auto:"À l’arrivée",pin:"Titre seul",off:"Masqués"},"pin",value=>{
      preference=value;arrival.hidden=value==="off";if(value!=="auto")unfold(false);
    });
    function profiles(){
      const quality=window.KafRendu;
      const row=el("label","km-pref","Qualité graphique");
      const select=el("select","km-quality");
      for(const [key,name] of Object.entries({lite:"Léger · 30 i/s",balanced:"Équilibré · auto",high:"Élevé",ultra:"Ultra · jusqu’à 4K"}))select.add(new Option(name,key));
      select.value=quality.current();
      select.onchange=()=>quality.choose(select.value);
      window.addEventListener("kaf-rendu",()=>select.value=quality.current());
      row.append(select);box.insertBefore(row,box.querySelector("button"));
      $("#mondeLite").closest("label").hidden=true;$("#mondeLiteHelp").hidden=true;
    }
    if(window.KafRendu)profiles();
    else window.addEventListener("kaf-rendu-pret",profiles,{once:true});
    const reset=el("button","monde-button","Replacer les fenêtres");
    reset.type="button";reset.onclick=restorePanels;box.append(reset);
    $(".km-grip",settings).after(box);
    const close=el("button","monde-close","×");
    close.type="button";close.setAttribute("aria-label","Fermer");close.onclick=()=>$("#mondeSoundOpen").click();
    settings.prepend(close);
    let idle, lastMode = "classic";
    function wake(event){
      if(mode.value!=="cinema")return;
      if(event?.type==="pointermove"&&event.clientY>78&&event.clientY<innerHeight-88)return;
      html.classList.add("km-awake");
      clearTimeout(idle);
      idle=setTimeout(()=>html.classList.remove("km-awake"),2000);
    }
    window.addEventListener("pointermove",wake,{passive:true});
    window.addEventListener("keydown",event=>{
      if(event.code==="F8" && !event.defaultPrevented && !event.repeat && !event.target.closest?.("input,textarea,select,dialog") && !$(".app-keys-listen:not([hidden])")){
        if(mode.value!=="cinema")lastMode=mode.value;
        mode.value=mode.value==="cinema"?lastMode:"cinema";
        mode.onchange();
        event.preventDefault();
      }
      wake(event);
    });
  }

  function panels(){
    const sheets=[];
    let depth=7;
    for(const [id,title] of Object.entries({mondeFriends:"La Kommu",mondeMissions:"Le tableau des missions",mondeProfile:"Mon profil",mondeSound:"Réglages",mondeBag:"Mon sac"})){
      const pane=document.getElementById(id);
      if(!pane)continue;
      const handle=el("div","km-grip");
      handle.append(title);
      pane.prepend(handle);
      pane.classList.add("km-sheet");
      const key="position-"+id;
      let saved=null;
      try{saved=JSON.parse(store(key))}catch{}
      const raise=()=>{
        // Les fenêtres du jeu restent sous les voiles du carnet, de la photo et des modales.
        sheets.forEach(s=>s.pane.style.zIndex="6");
        pane.style.zIndex=String(depth);
      };
      pane.addEventListener("pointerdown",raise,true);
      const move=(x,y)=>{
        const left=clamp(x,4,innerWidth-pane.offsetWidth-4);
        const top=clamp(y,Math.min(68,innerHeight-pane.offsetHeight-4),innerHeight-pane.offsetHeight-4);
        Object.assign(pane.style,{left:left+"px",top:top+"px",right:"auto",bottom:"auto"});
      };
      const restore=()=>{
        if(pane.hidden)return;
        if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y))move(saved.x,saved.y);
      };
      new MutationObserver(()=>{if(!pane.hidden){raise();restore()}}).observe(pane,{attributes:true,attributeFilter:["hidden"]});
      const save=()=>{
        const rect=pane.getBoundingClientRect();
        saved={x:rect.x,y:rect.y};
        store(key,JSON.stringify(saved));
      };
      if(id==="mondeFriends"){
        const pin=el("button","km-pin","Épingler");
        pin.type="button";
        const setPin=on=>{
          pane.classList.toggle("km-pinned",on);
          pin.setAttribute("aria-pressed",String(on));
          pin.textContent=on?"Détacher":"Épingler";
          if(on&&!saved){move(12,82);save()}
        };
        pin.onclick=()=>{setPin(!pane.classList.contains("km-pinned"));store("pin",pane.classList.contains("km-pinned")?"1":"0")};
        handle.append(pin);
        if(store("pin")==="1")pane.classList.add("km-pinned");
        pin.textContent=pane.classList.contains("km-pinned")?"Détacher":"Épingler";
      }
      let drag;
      handle.onpointerdown=e=>{
        if(e.button!==0||e.target.closest("button"))return;
        const rect=pane.getBoundingClientRect();
        drag=[e.clientX-rect.x,e.clientY-rect.y];
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
      };
      handle.onpointermove=e=>{if(drag)move(e.clientX-drag[0],e.clientY-drag[1])};
      handle.onlostpointercapture=()=>{if(drag)save();drag=null};
      const reset=()=>{
        saved=null;store(key,"");
        for(const k of ["left","right","top","bottom","width","height"])pane.style.removeProperty(k);
        if(pane.classList.contains("km-pinned"))$(".km-pin",pane).click();
      };
      handle.ondblclick=e=>{if(!e.target.closest("button"))reset()};
      handle.title="Déplacer · Double-clic pour réinitialiser";
      sheets.push({pane,restore,reset});
    }
    window.addEventListener("resize",()=>sheets.forEach(s=>s.restore()));
    return ()=>sheets.forEach(s=>s.reset());
  }
  window.KafBoussole={mount};
})();
