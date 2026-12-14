/* Activités libres. La position et le temps du monde sont lus, jamais modifiés.
   Les scores sont des souvenirs sur cet appareil, sans envoi ni monnaie. */
(() => {
  "use strict";
  if(!window.WorldMaps.desktop)return;
  const games = {
    lac:["Ça mord !","Ferre quand le bouchon traverse le banc bleu. Trois lancers, trois poissons à attraper.","water"],
    studio:["Répète après moi","Écoute, puis rejoue la mélodie. Les notes s’allongent à chaque tour.","wheel"],
    piste:["La grande glisse","Remonte par le tire-fesse, puis traverse les cinq portes de gauche à droite. Chrono dès la première.","winter"],
    plage:["À l’eau !","Saute depuis la plage ou le plongeoir et entre dans l’eau entre les bouées. Trois essais.","sun"],
    boite:["Piste de mémoire","Observe les couleurs, puis reproduis la suite de spots. Trois manches.","moon"],
    coffre:["Au gramme près","Arrête l’aiguille au centre du fléau. Les trois pesées s’additionnent.","bag"],
    kafkanap:["Sur le Kafkanap","Trouve les trois passagers clandestins cachés dans le salon. Clique sur leurs yeux.","friends"],
    egouts:["Objets perdus","Retrouve trois clés dorées dans le décor et clique dessus pour les ramasser.","plan"],
    toits:["Le facteur pressé","Passe les balises dans l’ordre. Le temps démarre à la première. Monte sur les toits pour les deux du milieu.","missions"],
    photo:["Le grand reportage","Prends un cliché dans trois lieux différents avec le mode photo. Le défi continue pendant tes voyages.","camera"],
  };
  const tracks = {
    piste:[[150,240],[295,342],[455,441],[595,511],[820,610]],
    toits:[[130,622],[255,224],[704,280],[1115,622]]
  };
  const hides = {
    egouts:[[164,292],[365,475],[540,236],[769,387],[998,514],[1142,205],[493,602],[935,218]],
    kafkanap:[[190,536],[387,457],[742,513],[914,469],[1040,381],[1100,592],[892,209],[263,248]]
  };
  const $=s=>document.querySelector(s);
  const el=(tag,cls,label)=>{
    const node=document.createElement(tag);node.className=cls;
    if(label!=null)node.textContent=label;
    return node;
  };
  const button=(label,fn,cls="ka-gold")=>{
    const b=el("button",cls,label);b.type="button";b.onclick=fn;return b;
  };
  const format=(id,n)=>tracks[id]||hides[id]?(n/1000).toFixed(2).replace(".",",")+" s":id==="photo"?n+" lieux":n+" pts";
  let api,dialog,info,game,bar,sheet,prior,uid,records={};
  function account(){
    const key="kaf-activites-v1-"+String(api.me()?.id||"local").slice(0,100);
    if(key===uid)return;
    cancel();uid=key;
    try{records=JSON.parse(localStorage.getItem(key))||{}}catch{records={}}
    if(typeof records!=="object"||Array.isArray(records))records={};
  }
  function save(){try{localStorage.setItem(uid,JSON.stringify(records))}catch{}}
  function cancel(){
    if(!game)return;
    clearTimeout(game.timer);game=null;bar.remove();bar.replaceChildren();
  }
  let agendaTimer;
  function close(){
    clearInterval(agendaTimer);
    if(dialog.open)dialog.close();
    if(prior?.isConnected)prior.focus({preventScroll:true});
  }
  function display(title){
    clearInterval(agendaTimer);
    if(!dialog.open){prior=document.activeElement;dialog.showModal()}
    dialog.replaceChildren();
    const head=el("header","");
    const text=el("div","");
    text.append(el("small","","KAFMONDE   /   JEUX LIBRES"),el("h2","",title));
    const cross=button("×",close,"ka-close");cross.setAttribute("aria-label","Fermer");
    head.append(text,cross);dialog.append(head);
    sheet=el("div","ka-content");dialog.append(sheet);cross.focus();
  }
  function agenda(){
    if(!api?.me() || !window.KafAgenda)return;
    account();
    const tour=window.WorldNoel?.tour?.()||[];
    display(tour.length?"La tournée des sapins":"Les rendez-vous");
    dialog.querySelector("header small").textContent=tour.length?"KAFMONDE   /   NOËL":"KAFMONDE   /   SPECTACLES";
    const travel=(id,hint)=>{
      if(api.map().id!==id)return go(id);
      close();api.flash(hint);
    };
    if(tour.length){
      const spots={kafville:"Sur le ponton",kafe:"Au bout du comptoir",chalet:"Sous la mezzanine",saloon:"Près du piano"};
      const row=el("div","ka-tour");
      for(const {id,opened} of tour){
        const label=spots[id]||"Devant le sapin";
        const stop=button("",()=>travel(id,label+" • Appuie sur ↓ devant les paquets."),"ka-stop");
        stop.dataset.tree=id;
        stop.classList.toggle("ka-done",opened);
        stop.innerHTML='<svg viewBox="0 0 80 67" aria-hidden="true"><g stroke="#281835" stroke-width="3" stroke-linejoin="round"><ellipse cx="40" cy="58" rx="33" ry="5" fill="#12173244" stroke="none"/><rect x="14" y="27" width="52" height="31" rx="5" fill="currentColor"/><path d="M17 31H63V38H17Z" fill="#45194244" stroke="none"/><path d="M34 28H46V58H34Z" fill="#ffdb59"/><g class="ka-lid"><path d="M40 23C-10 14 29-19 40 23C54-17 84 16 40 23Z" fill="#ffce49"/><rect x="9" y="19" width="62" height="14" rx="4" fill="currentColor"/><path d="M33 19H47V33H33Z" fill="#fff49c"/><path d="M14 23H29M51 23H66" stroke="#fff9cd" stroke-linecap="round"/></g></g></svg>';
        stop.append(el("strong","",id==="kafville"?"Kafville":WorldMaps[id].name),el("span","",opened?"✓ Déjà ouvert":label));
        row.append(stop);
      }
      const count=tour.filter(item=>item.opened).length;
      sheet.append(row,el("p","ka-note",count+" / "+tour.length+" ouverts ici aujourd’hui · "+(count===tour.length?"À demain !":"↓ pour ouvrir un paquet au pied du sapin.")));
    }
    const unusual=button("",()=>{
      const rare=KafAgenda.rareAt(api.time());
      if(rare)travel(rare.id,rare.title);
    },"ka-agenda");
    unusual.hidden=true;sheet.append(unusual);
    const board=el("div","ka-programme");
    sheet.append(el("h3","",tour.length?"Les spectacles de Noël":"Les sept prochaines séances"),board);
    let first=-1;
    const format=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit"});
    function update(){
      if(!dialog.open || !board.isConnected){clearInterval(agendaTimer);return}
      const now=api.time(),current=KafAgenda.eventAt(now);
      const rare=KafAgenda.rareAt(now);
      unusual.hidden=!rare;
      if(rare)unusual.textContent="✦ Phénomène rare · "+rare.title+" · "+WorldMaps[rare.id].name+" ›";
      const slot=current.slot+(current.active?0:1);
      if(slot!==first){
        const focus=document.activeElement?.dataset?.event;
        first=slot;
        board.replaceChildren();
        for(let i=0;i<7;i++){
          const when=(slot+i)*600;
          const event=KafAgenda.eventAt(when);
          const stop=button("",()=>travel(event.id,"Tu es sur place • "+event.title),"ka-show");
          stop.dataset.event=event.id;
          stop.append(el("time","",format.format(new Date(when*1000))),el("strong","",event.title),
            el("span","",WorldMaps[event.id].name+(api.map().id===event.id?" · ici":" ›")));
          board.append(stop);
          if(focus===event.id)stop.focus({preventScroll:true});
        }
      }
      const next=board.firstElementChild;
      next.classList.toggle("ka-live",current.active);
      next.firstChild.textContent=current.active?"En cours":"Dans "+Math.ceil((slot*600-now)/60)+" min";
    }
    update();
    agendaTimer=setInterval(update,1000);
    sheet.append(el("p","ka-note","Heure locale · Choisis un lieu pour afficher le trajet."),button("Jeux libres",catalogue,"ka-gold"));
  }
  function catalogue(){
    if(!api.me())return;
    account();display("À toi de jouer !");
    const here=api.map().id;
    const items=el("div","ka-cards");
    const keys=Object.keys(games).sort((a,b)=>Number(b===here)-Number(a===here));
    for(const id of keys){
      const [name,,icon]=games[id];
      const b=button("",()=>details(id),"ka-card");
      b.dataset.game=id;
      const place=id==="photo"?"Partout":id===here?"Ici  ·  "+api.map().name:WorldMaps[id].name;
      const info=el("span","");
      b.innerHTML=KafInsigne(icon);
      info.append(el("small","",place),el("strong","",name));
      if(records[id])info.append(el("em","","Record • "+format(id,records[id])));
      b.append(info);items.append(b);
      if(id===here)b.classList.add("ka-here");
    }
    if(game)sheet.append(button("Reprendre   ·   "+games[game.id][0],close),button("Abandonner",()=>{cancel();catalogue()},"ka-link"));
    if(window.KafAgenda){
      sheet.append(window.KafAgenda.list(api.time(),go));
      sheet.append(button(window.WorldNoel?.on?.()?"Les quatre sapins et les spectacles":"Voir le programme complet",agenda,"ka-link"));
    }
    sheet.append(items,el("p","ka-note","Records sur cet appareil • Aucun Kafpoint en jeu"));
  }
  function go(id){
    close();WorldRoute.select(id);api.flash("Direction "+WorldMaps[id].name+" • Suis les flèches du plan.");
  }
  function details(id){
    const [name,desc,icon]=games[id];
    display(name);
    const big=el("div","ka-emblem");big.innerHTML=KafInsigne(icon);
    sheet.append(big,el("p","",desc));
    const can=id===api.map().id||id==="photo";
    if(game&&game.id!==id&&can)sheet.append(el("p","ka-note","Jouer terminera la partie en cours."));
    sheet.append(button(game?.id===id?"Reprendre":can?"Jouer":"Me guider vers "+WorldMaps[id].name,()=>{
      if(game?.id===id)return close();
      if(!can)return go(id);
      if(id!=="photo"&&id!==api.map().id)return catalogue();
      start(id);
    }),button("Tous les jeux",catalogue,"ka-link"));
  }
  function finish(points){
    const id=game.id;
    const best=records[id],record=points>0&&(!best||(tracks[id]||hides[id]?points<best:points>best));
    if(record){records[id]=points;save()}
    cancel();
    api.flash(games[id][0]+" • "+format(id,points)+(record?"  ★  Nouveau record !":""));
    if(points>0)WorldSound?.play("pop");
  }
  function say(text){if(info.textContent!==text)info.textContent=text}
  function start(id){
    cancel();close();
    const b=api.me().body;
    const g=game={id,owner:api.me().id,i:0,score:0,elapsed:0,was:b.swim,targets:[],photos:new Set(),start:null};
    document.body.append(bar);
    info=el("strong","");info.role="status";
    const end=button("×",cancel,"ka-close");end.setAttribute("aria-label","Abandonner le jeu");
    bar.append(info,end);
    if(hides[id]){
      const bag=hides[id].slice();
      while(g.targets.length<3)g.targets.push(bag.splice(Math.floor(Math.random()*bag.length),1)[0]);
      say("Trouve "+(id==="egouts"?"les clés":"les yeux")+"   •   0 / 3");
    }else if(tracks[id]){
      say(id==="piste"?"Départ en haut à gauche • Prends le tire-fesse":"Départ à gauche • Balise 1");
    }else if(id==="plage"){
      say("Saute entre les bouées   •   1 / 3");
    }else if(id==="photo"){
      say("Reportage   •   0 / 3");
      bar.insertBefore(button("Photographier",()=>WorldSouvenir.open()),end);
    }else if(id==="lac"||id==="coffre"){
      const action=button(id==="lac"?"Ferrer":"Peser",()=>{
        const delta=Math.abs(g.value-g.goal);
        g.score+=id==="lac"?Number(delta<=.23):Math.max(0,100-Math.round(130*delta));
        if(++g.i===3)return finish(g.score);
        aim(g);
      });
      const dial=el("div","ka-dial");
      g.target=el("i","");g.pointer=el("span","");
      dial.append(g.target,g.pointer);
      bar.insertBefore(dial,end);bar.insertBefore(action,end);aim(g);
    }else{
      const pads=el("div","ka-pads");
      const labels=id==="studio"?["Do","Ré","Mi","Sol","La"]:["1","2","3","4"];
      g.pads=labels.map((n,i)=>{
        const btn=button(n,()=>tap(g,i),"ka-pad");
        btn.style.setProperty("--pad",["#ff6878","#64cafa","#ffcf47","#86ebaa","#cea7ff"][i]);
        pads.append(btn);return btn;
      });
      g.seq=[];bar.insertBefore(pads,end);sequence(g);
    }
  }
  function aim(g){
    g.goal=g.id==="lac"?Math.random()*1.28-.64:0;
    g.target.style.left=(50+40*g.goal)+"%";
    g.value=-1;g.epoch=g.elapsed;
    say((g.id==="lac"?"Pêche":"Balance")+"  "+(g.i+1)+"/3  •  "+g.score+" pts");
  }
  function play(g,i){
    for(const pad of g.pads)pad.classList.remove("ka-on");
    g.pads[i].classList.add("ka-on");
    if(g.id==="studio"){
      const b=api.me().body;
      WorldSound.studioPiano([60,62,64,67,69][i],b.x,b.y);
    }else WorldSound.play("pop");
  }
  function sequence(g){
    g.ready=false;g.i=0;
    const winter=WorldFete.season()==="noel";
    const length=g.seq.length?g.seq.length+1:3;
    while(g.seq.length<length)g.seq.push(g.id==="studio"&&winter?[2,2,2,2,3][g.seq.length]:Math.floor(Math.random()*g.pads.length));
    const pulse=i=>{
      if(g!==game)return;
      if(i===g.seq.length){g.ready=true;say("À toi  •  0 / "+length);return}
      say("Observe  •  "+(i+1)+" / "+length);
      play(g,g.seq[i]);
      g.timer=setTimeout(()=>{
        g.pads[g.seq[i]].classList.remove("ka-on");
        g.timer=setTimeout(()=>pulse(i+1),180);
      },450);
    };
    say("Prépare-toi…");g.timer=setTimeout(()=>pulse(0),640);
  }
  function tap(g,i){
    if(!g.ready||g!==game)return;
    clearTimeout(g.timer);play(g,i);
    if(g.seq[g.i]!==i){api.flash("La bonne touche était "+g.pads[g.seq[g.i]].textContent);return finish(g.score)}
    ++g.i;++g.score;
    say("À toi  •  "+g.i+" / "+g.seq.length);
    const done=g.i===g.seq.length;
    g.ready=!done;
    g.timer=setTimeout(()=>{
      g.pads[i].classList.remove("ka-on");
      if(done){if(g.seq.length===5)finish(g.score);else sequence(g)}
    },230);
  }
  function draw(ctx,map,me,now){
    const g=game;
    if(!g||!me||document.hidden)return;
    if((g.id!=="photo"&&g.id!==map.id)||g.owner!==me.id){cancel();return}
    const b=me.body;
    if(g.id==="photo")return;
    if(!dialog.open)g.elapsed+=Math.min(250,Math.max(0,now-(g.last??now)));
    g.last=now;
    if(g.pointer){
      g.value=-Math.cos((g.elapsed-g.epoch)*(.003+.0007*g.i));
      g.pointer.style.left=(50+40*g.value)+"%";
      return;
    }
    const track=tracks[g.id];
    ctx.save();ctx.lineJoin="round";ctx.lineWidth=3;ctx.strokeStyle="#291933";ctx.fillStyle="#ffcc47";
    const dot=(x,y,r,fill)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.stroke();
    };
    if(track){
      const [x,y]=track[g.i];
      if(!dialog.open&&Math.abs(b.x-x)<48&&Math.abs(b.y-y)<(g.id==="piste"?135:84)){
        g.start??=g.elapsed;g.i++;WorldSound.play("pop");
        if(g.i===track.length){ctx.restore();return finish(Math.round(g.elapsed-g.start))}
      }
      if(g.i)say("Balise "+(g.i+1)+" / "+track.length+"   •   "+format(g.id,g.elapsed-g.start));
      for(let i=track.length-1;i>=g.i;i--){
        const [px,py]=track[i];
        ctx.globalAlpha=g.i===i?1:.64;
        ctx.fillStyle="#381b42";ctx.fillRect(px-2,py-55,4,55);
        dot(px,py-55,19,i===g.i?"#ffcd43":"#fff7dd");
        ctx.fillStyle="#381b42";ctx.font="bold 21px sans-serif";ctx.textAlign="center";ctx.fillText(String(i+1),px,py-48);
      }
    }else if(g.id==="plage"){
      const water=map.waters[0],x=water.x1+(water.x2-water.x1)*[.53,.39,.66][g.i];
      const y=water.y-8;
      if(!dialog.open&&b.swim&&!g.was&&g.air){
        g.score+=Math.max(0,100-Math.round(Math.abs(b.x-x)*1.5));
        if(++g.i===3){ctx.restore();return finish(g.score)}
        say("Reviens au sec et saute   •   "+(g.i+1)+"/3   •   "+g.score+" pts");
      }
      g.air=!b.swim&&!b.ground&&b.vy>0;g.was=b.swim;
      for(const dir of [-1,1]){
        const px=x+dir*66;dot(px,y,12,"#f95365");ctx.fillStyle="#fff";ctx.fillRect(px-10,y-3,20,6);
      }
    }else if(hides[g.id]){
      for(const [x,y] of g.targets){
        if(g.id==="egouts"){
          ctx.save();ctx.translate(x,y);ctx.rotate(-.56);
          ctx.fillStyle="#ffce55";ctx.beginPath();ctx.rect(-3,0,6,24);ctx.fill();ctx.stroke();
          ctx.fillRect(0,16,10,5);dot(0,0,9,"#ffcf40");dot(0,0,3,"#432044");ctx.restore();
        }else{
          dot(x,y,15,"#5a3850");
          for(const d of [-1,1]){dot(x+d*6,y-2,5.6,"#fffde8");dot(x+1+d*6,y-2,1.3,"#2f1e2c")}
        }
      }
    }
    ctx.restore();
  }
  function hunt(e){
    if(!game?.targets.length||e.button!==0||e.target!==api.canvas)return;
    e.stopImmediatePropagation();e.preventDefault();
    const box=api.canvas.getBoundingClientRect();
    const x=(e.clientX-box.left)*1280/box.width,y=(e.clientY-box.top)*720/box.height;
    const i=game.targets.findIndex(([tx,ty])=>Math.hypot(tx-x,ty-y)<32);
    if(i<0){game.elapsed+=1500;say("Raté  + 1,5 s   •   "+(3-game.targets.length)+" / 3");return}
    game.targets.splice(i,1);
    if(game.targets.length){say("Trouvé !   •   "+(3-game.targets.length)+" / 3");WorldSound.play("pop")}
    else finish(Math.max(1,Math.round(game.elapsed)));
  }
  function shot(id){
    if(game?.id!=="photo"||!id||api.me()?.id!==game.owner)return;
    game.photos.add(id);
    say("Reportage   •   "+game.photos.size+" / 3");
    if(game.photos.size===3){window.WorldCarnet?.souvenir("reportage");finish(3)}
  }
  function build(input){
    api=input;
    if(window.KafAgenda){window.KafAgenda.here=()=>api.map()?.id;window.KafAgenda.now=api.time}
    bar=el("section","ka-bar");
    dialog=el("dialog","ka-dialog");dialog.setAttribute("aria-label","Jeux libres");
    document.body.append(dialog);
    dialog.oncancel=e=>{e.preventDefault();close()};
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close();
    };
    window.addEventListener("pointerdown",hunt,true);
    window.addEventListener("keydown",e=>{
      if(dialog.open){
        if(e.key==="Escape"){e.preventDefault();close()}
        e.stopImmediatePropagation();return;
      }
    },true);
  }
  window.KafJeux=Object.freeze({build,open:catalogue,agenda,draw,shot});
})();
