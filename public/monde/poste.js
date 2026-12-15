/* Le courrier des nuages. Les colis sont personnels. Le vol décoratif n'envoie
   rien au relais. Les positions correspondent au sol en coordonnées du monde. */
(() => {
  "use strict";
  if (!window.WorldMaps?.desktop) return;

  // Ordre conservé dans les deux séries de six bits du carnet.
  const stops = [
    ["kafville", 1005, 523, "Kafville", "Au pied du cerisier", "Le guetteur du château",
      "De ma tour, j’ai vu le cochon faire trois tours de mare. Il a toujours le même sourire. Tu crois qu’il sait nager ?",
      "Le roi a voulu accrocher l’étoile tout seul. On vient de retrouver sa couronne dans le sapin. Lui, on le cherche encore."],
    ["foret", 410, 521, "La Forêt", "Entre la cabane et le ruisseau", "La chouette",
      "Je t’ai laissé la chambre du haut. Si tu entends quelqu’un gratter au volet, c’est le chêne qui veut entrer.",
      "J’avais commandé une paire de moufles. Le facteur a compté mes plumes. Il m’en a livré tout un traîneau."],
    ["toits", 475, 631, "Les Toits", "Sur le trottoir, sous les antennes", "La girouette",
      "On me demande toujours d’où vient le vent. Si tu croises mon cousin du port, demande-lui où il va.",
      "Tout le quartier s’est endormi. Je suis la seule à avoir vu les rennes se garer en double file."],
    ["plage", 157, 533, "La Plage", "Sur le sable à gauche du bar", "La mouette du phare",
      "Le patron dit que les frites disparaissent dès qu’il a le dos tourné. J’ai proposé de monter la garde. Il a refusé.",
      "Les bonshommes de neige fondent sur la plage. Celui du maître-nageur a pris un pédalo pour rentrer au frais."],
    ["sahara", 763, 511, "Le Sahara", "Sur la dune à droite du campement", "Le gardien du bivouac",
      "Le vent a encore déplacé la dune cette nuit. Si tu vois dépasser un bout de tapis, c’est notre salle à manger.",
      "On a planté un sapin dans le sable. Ce matin, il avait deux bosses et il demandait de l’eau."],
    ["sommet", 810, 442, "Le Sommet", "Dans le grand virage du sentier", "Le voisin d’en face",
      "Je t’ai fait signe depuis l’autre pic. Tu m’as répondu avec une minute de retard. C’est donc ça, l’écho des mains ?",
      "J’ai posé une bougie sur la corniche. Depuis, chaque étoile qui passe s’arrête pour se réchauffer."]
  ];
  const byId = new Map(stops.map((s, i) => [s[0], i]));
  const skyway = new Set(["oasis","erg","gare","pistes","station","piste","lac","armagare"]);
  const tau = 2 * Math.PI, ink = "#2d1936";
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const winter = () => window.WorldFete?.season?.() === "noel";
  const reduced = () => window.kafMotionReduced ?? calm?.matches;
  const tiles = new Map();
  function paint(c, fill, width=0, edge=ink) {
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (width) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
  }
  function oval(c,x,y,rx,ry,fill,width=0,angle=0) {
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,tau); paint(c,fill,width);
  }
  function line(c,d,fill,width=0,edge=ink) {
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(width){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p);}
  }
  function tile(key,w,h,draw) {
    if(!tiles.has(key)){
      const image=document.createElement("canvas");
      image.width=w*2;image.height=h*2;
      const c=image.getContext("2d");
      c.scale(2,2);c.translate(w/2,h/2);c.lineJoin=c.lineCap="round";
      draw(c);tiles.set(key,image);
    }
    return tiles.get(key);
  }
  function envelope(c,snow) {
    const tint=snow?"#c72f53":"#126997";
    c.beginPath(); c.roundRect(-20,-14,40,28,3);paint(c,"#fff4cd",2);
    line(c,"M-19 12L0 -3 19 12","#ffcc82",1.3,"#a14b4b");
    line(c,"M-19 -12Q-2 7 0 6Q3 6 19 -12Z","#fffced",1.5,"#a14b4b");
    for(let i=0;i<5;i++){
      line(c,"M-16 -12l4 0M-16 12l4 0",null,2,i%2?tint:"#ea4153");c.translate(7,0);
    }
    c.translate(-35,0);
    oval(c,0,3,6,6,tint,1.3);
    line(c,"M0 -1L1 2 4 3 1 4 0 7 -1 4 -4 3 -1 2Z","#ffe778");
  }
  function plane(c,snow) {
    const red=snow?"#c32842":"#1367aa",light=snow?"#ff6861":"#52c8ed",dark=snow?"#7f1a42":"#283e82";
    // Aile arrière, train d’atterrissage et pont de chargement.
    line(c,"M-37 12L-70 -12Q-68 -21 -33 -11L26 10Z",dark,2.7);
    line(c,"M-25 16L-40 34H33L47 18M-10 18L13 34 22 17",null,4);
    if(snow){
      line(c,"M-63 30 Q-58 38 -39 38H42Q67 38 59 22Q54 28 44 29H-57Z","#ffbe44",2.5);
      line(c,"M-45 33H40Q53 33 56 29",null,1.7,"#ffefad");
    }else for(const x of [-35,33]){
      oval(c,x,32,9,10,ink);oval(c,x,32,5,5,"#a4b9d1");oval(c,x,32,2.4,2.5,dark);
    }
    line(c,"M-81 4L-91 -25Q-89 -35 -75 -31L-49 -7 26 -6Q53 -28 67 -8L67 14Q44 35 -20 20L-84 6Z",red,3);
    line(c,"M-87 -24L-77 -25 -60 -9 -80 -12Z",light);
    line(c,"M-78 -3Q0 21 55 -4L56 2Q14 26 -78 1Z","#ffe68c");
    line(c,"M-69 7Q25 32 57 7L57 18Q38 34 -17 20Z",dark);
    line(c,"M-89 1L-101 0Q-111 7 -95 10L-68 8Z",light,2);
    c.save();c.translate(-45,0);c.rotate(.14);c.scale(.65,.65);envelope(c,snow);c.restore();
    // Facteur à bec jaune, lunettes, casquette et col.
    oval(c,9,-7,26,8,ink,1.6);
    line(c,"M-13 -6Q-15 -28 7 -29Q26 -29 29 -6Q10 1 -13 -6",snow?"#168574":"#aa5739",2.5);
    oval(c,6,-29,20,19,"#ffcb48",2.5);
    oval(c,11,-26,15,12,"#fff3c8");
    line(c,"M19 -29Q32 -31 36 -24Q29 -17 18 -22L16 -25Z","#ff8b38",2);
    line(c,"M-13 -33Q-7 -40 17 -38",null,6);
    oval(c,14,-33,8,9,"#87edee",2.7);oval(c,13,-33,4,6,ink);oval(c,15,-36,2,2,"white");
    line(c,"M-15 -40Q-11 -61 11 -52L21 -44 20 -40Z",red,2.5);
    line(c,"M-12 -43Q3 -47 23 -43L35 -39Q25 -35 10 -39L-14 -36Z","#ffcc4b",2);
    oval(c,5,-47,3,3,"#fff7b2",1);
    line(c,"M-12 -19Q-1 -13 14 -16L12 -9Q0 -6 -15 -13Z","#e93c47",2);
    oval(c,21,-4,9,6,"#ffbc37",2);
    // Moteur émaillé et aile en raccourci.
    line(c,"M53 -13Q62 -18 69 -9L69 14Q62 22 53 18Z","#ffc640",2.4);
    line(c,"M57 -9V6",null,3,"#fff39c");
    line(c,"M-2 5Q17 2 39 8L-5 29Q-47 34 -50 24Z",light,2.8);
    line(c,"M-44 24Q-36 28 -7 25L30 10",null,2.2,"#fff5b2");
    line(c,"M-28 16L-15 26M-20 13L-6 25",null,3,red);
    if(snow){
      line(c,"M-30 -6L-26 -21 -11 -17 -14 -5Z","#53bc82",1.8);
      line(c,"M-20 -19L-23 -7",null,3,"#ffe98e");
      oval(c,-13,-50,5,5,"#fff7ed",1.5);
    }
  }
  function fly(c,x,y,scale,dir,t,snow,still,lite){
    c.save();c.translate(x,y);c.scale(dir*scale,scale);c.rotate(still?0:.052*Math.cos(t*2.7));
    const wave=still?0:Math.sin(7*t)*5;
    c.lineJoin=c.lineCap="round";
    line(c,"M-8 -14 Q-27 "+(-36+wave)+" -47 -25L-42 -19 -50 -15Q-27 "+(-26+wave)+" -8 -9Z","#e93948",2);
    c.drawImage(tile("plane"+snow,220,128,p=>plane(p,snow)),-110,-64,220,128);
    if(!lite&&!still) oval(c,74,2,8,33,"#fffee946");
    const blade=still?28:29*Math.cos(t*30);
    oval(c,74,1,4,Math.abs(blade)+4,"#ffe494",2,blade*.006);
    oval(c,75,1,8,7,"#e34042",2);
    oval(c,77,-1,3,2,"#fff1c8");
    c.restore();
  }
  function parcel(c,x,y,phase,snow,still,t,scale,lite){
    c.save();c.translate(x,y);c.scale(scale,scale);
    if(phase<1){
      c.rotate(Math.sin(phase*10)*.19);
      const open=Math.min(1,phase*9,(1-phase)*16);
      c.save();c.translate(0,-10);c.scale(open,open);
      line(c,"M-36 -36L-16 0M36 -36L16 0M-13 -35L-6 0M13 -35L6 0",null,1.7);
      line(c,"M-37 -34C-35 -80 35 -80 37 -34Q25 -44 12 -34Q0 -44 -12 -34Q-25 -44 -37 -34Z",snow?"#c51d47":"#23b5ce",2.5);
      line(c,"M-28 -38Q-20 -66 0 -68Q-10 -59 -12 -35Q-18 -40 -28 -38M28 -38Q20 -66 0 -68Q10 -59 12 -35Q18 -40 28 -38","#fff2b7",1.3);
      c.restore();
    }else{
      oval(c,0,31,24,4,"#3615444f");
      c.translate(0,still?0:Math.sin(t*3)*3);
      if(!lite){
        c.drawImage(tile("gold",96,96,p=>{
          const g=p.createRadialGradient(0,0,5,0,0,48);
          g.addColorStop(0,"#fff577");g.addColorStop(1,"#ffdf2200");p.fillStyle=g;p.fillRect(-48,-48,96,96);
        }),-48,-48,96,96);
      }
      line(c,"M-10 -33L0 -23 10 -33Z","#ffe555",2.3);
      for(const d of [-1,1]){
        const v=still?0:Math.sin(t*4+d)*5;
        c.save();c.translate(d*28,v);line(c,"M0 -7L2 -1 6 0 2 2 0 7 -2 1 -6 0 -2 -1Z","#fff9ad",1.3);c.restore();
      }
    }
    c.drawImage(tile("letter"+snow,48,36,p=>envelope(p,snow)),-24,-18,48,36);
    c.restore();
  }

  // Récompense cosmétique de session. Le compagnon reste local et n'entre
  // jamais dans la liste des joueurs ni dans le calcul des collisions.
  const complete=(mail,edition)=>stops.every((_,i)=>mail.includes(i+edition*6));
  let escort=null;
  function follow(c,map,t,me,lite){
    if(!escort)return;
    if(escort.owner!==String(me.id)){escort=null;return;}
    const b=me.body;
    if(me.vanish||me.ride||map.drawsPeople||map.trip){escort.map=null;return;}
    const still=reduced(),depth=me.depthScale||1;
    const dir=b.x<74?-1:b.x>1206?1:b.d<0?-1:1;
    const tx=b.x+(me.offsetX||0)-dir*69*depth;
    const ty=Math.max(68,b.y+(me.offsetY||0)-(b.swim?57:36)*depth);
    const dt=t-escort.time;
    // Lissage indépendant des FPS. Les téléportations réinitialisent la position.
    if(still||escort.map!==map.id||!Number.isFinite(dt)||dt<0||dt>.35||
        Math.hypot(tx-escort.x,ty-escort.y)>290){
      escort.x=tx;escort.y=ty;
    }else{
      const step=1-Math.exp(-dt*9);
      escort.x+=(tx-escort.x)*step;
      escort.y+=(ty-escort.y)*step;
    }
    escort.map=map.id;escort.time=t;
    const bob=still?0:Math.sin(t*(b.dance?8:3.2))*(b.dance?11:4);
    fly(c,escort.x,escort.y+bob*depth,.355*depth,dir,t,escort.edition===1,still,lite);
  }
  let route=null;
  function draw(c,map,t,me,lite,flash,visible=true) {
    if(!me?.body||!me.id||!Number.isFinite(t))return;
    if(visible)follow(c,map,t,me,lite);
    const n=byId.get(map.id);
    if(n===undefined&&!skyway.has(map.id)){route=null;return;}
    const snow=winter(),still=reduced(),stop=stops[n],index=n+(snow?6:0);
    if(!route||route.map!==map.id||route.owner!==me.id||route.snow!==snow||t<route.start){
      const mail=stop&&window.WorldCarnet?.progress?.(String(me.id))?.post;
      route={map:map.id,owner:me.id,snow,start:t,first:!!stop&&!mail?.includes(index),got:!stop||!!mail?.includes(index)};
    }
    const age=t-route.start;
    const dir=stop&&stop[1]>640?-1:1;
    const target=stop?stop[1]:640;
    const height=map.id==="foret"?187:map.id==="sommet"?152:map.id==="kafville"?126:164;
    // Le premier vol vient du bord le plus proche. Les suivants sont espacés
    // et passent en arrière-plan, même après la collecte.
    const distant=!route.first||age>10;
    const repeat=(t+map.id.length*9)%54;
    const dx=distant?(repeat*205-125):(age-2.25)*210+(dir>0?target:1280-target);
    const x=dir>0?dx:1280-dx;
    if(visible&&!still&&dx>-115&&dx<1395){
      const y=height+Math.sin((x-target)*.007)*13;
      fly(c,x,y,distant?.51:.82,dir,t,snow,false,lite);
    }
    if(route.got)return;
    if(visible&&still)fly(c,[838,566,922,858,925,837][n],n===1?258:height,.77,dir,0,snow,true,lite);
    const phase=still?1:Math.min(1,(age-2.25)/2.5);
    if(phase<0)return;
    const y=stop[2],scale=map.id==="sommet"?.75:1;
    const mailX=target+Math.sin(tau*phase)*36*(1-phase);
    const mailY=height+30+(y-31*scale-height-30)*phase;
    if(phase===1&&Math.abs(me.body.x-target)<=38&&Math.abs(me.body.y-y)<=62&&!me.vanish){
      if(window.WorldCarnet?.deliver?.(String(me.id),index)){
        route.got=true;
        const mail=window.WorldCarnet.progress(String(me.id)).post;
        const reward=complete(mail,Number(snow));
        flash?.((reward?"Avion miniature débloqué":"Courrier reçu · "+stop[3])+" · Carnet › Souvenirs",4800);
        return;
      }
    }
    if(visible)parcel(c,mailX,mailY,phase,snow,still,t,scale,lite);
  }
  // La carte est redessinée en haute définition à partir de la destination.
  // Seul le numéro de la lettre est enregistré, sans image ni texte de joueur.
  function landscape(c,n,snow){
    c.save();c.beginPath();c.rect(0,0,500,500);c.clip();
    const skies=["#589edf","#38a29d","#8857a4","#17afda","#d7694b","#5564b1"];
    const g=c.createLinearGradient(0,0,0,500);
    g.addColorStop(0,snow?"#1a245d":skies[n]);g.addColorStop(.67,snow?"#64c3c4":"#ffd28b");g.addColorStop(1,snow?"#ffc4c4":"#ff8b67");
    c.fillStyle=g;c.fillRect(0,0,500,500);
    oval(c,371,145,73,73,snow?"#fff1c3":"#fff7ac");
    for(let i=0;i<36;i++){
      const x=(i*827+34)%500,y=(i*i*73+20)%325;
      oval(c,x,y,1+i%3,1+i%3,"#fffde4b5");
    }
    const dark=snow?"#203160":"#2e345f", pale=snow?"#dbffff":"#fff2b0";
    if(n===4){
      line(c,"M0 330Q175 229 322 347L394 312 346 270 389 193 420 317 510 320V500H0Z",snow?"#676897":"#d0684b");
      line(c,"M0 423Q100 262 399 387L500 308V500H0Z",snow?"#fbba8d":"#ffc059");
      line(c,"M64 383L199 273 284 363Z","#ac3357",4);
      line(c,"M85 366L179 307 163 373Z",pale,3);
      line(c,"M199 273L208 228 253 247 205 252",dark,4);
      line(c,"M250 387Q321 315 441 382L500 348V500H0V467Z",dark);
    }else if(n===3){
      line(c,"M0 310Q153 325 500 304V500H0Z","#137e9b");
      for(let i=0;i<11;i++)oval(c,368+Math.sin(i*17)*23,310+12*i,54-i*3,3,pale);
      line(c,"M93 387L129 184H196L218 389Z",pale,5);
      line(c,"M109 290L204 262 209 297 101 329ZM122 232L197 206 201 238 116 266Z","#dd3953");
      line(c,"M115 188V132L162 91 211 132V188Z",dark,4);
      c.fillStyle="#ffda50";c.fillRect(132,139,62,34);
      line(c,"M0 372Q131 317 311 409L500 433V500H0Z",dark);
    }else if(n===5){
      line(c,"M0 311L93 215 136 272 203 147 334 325 445 241 500 280V500H0Z","#646196");
      line(c,"M112 319L203 147 306 288 231 241 225 283 186 243 145 311Z",pale);
      line(c,"M0 370L100 297 149 369 301 308 500 421V500H0Z",dark);
      line(c,"M261 390V279L343 307 262 331","#e83b5c",6);
    }else{
      line(c,"M0 330Q101 201 240 328Q331 221 500 281V500H0Z",snow?"#9ec9db":"#7086a1");
      if(n===1){
        for(const [x,y,h] of [[420,411,224],[60,416,336],[166,418,265],[337,425,203],[447,470,140],[243,457,193]]){
          c.save();c.translate(x,y);c.scale(h/250,h/250);
          line(c,"M0 -246L-65 -122H-39L-89 -65H-55L-111 0H111L55 -65H89L39 -122H65Z",x%2?"#246379":"#1d5360",3);
          if(snow)line(c,"M0 -246L-56 -141 -12 -162 9 -142 22 -175 54 -143Z",pale);
          c.restore();
        }
      }else for(const [j,x,h] of (n===0?[[0,35,221],[1,147,154],[2,260,233]]:[[0,-19,275],[1,94,226],[2,207,298],[3,320,220],[4,433,264]])){
        const hue=["#d1446d","#e77a62","#934772","#634476","#724d72"][j];
        c.fillStyle=hue;c.fillRect(x,h,111,420-h);
        line(c,"M"+(x-12)+" "+h+"l68 "+(n===0?-104:-37)+" 68 "+(n===0?104:37)+"Z",dark,4);
        for(let l=0;l<4;l++){
          c.fillStyle=l%3===0?pale:dark;
          c.fillRect(x+19+(l%2)*49,h+22+Math.floor(l/2)*58,24,39);
        }
        if(snow){c.fillStyle="#dcfdff";c.fillRect(x-9,h,129,8);}
      }
      line(c,"M0 392Q179 355 281 387T500 354V500H0Z",dark);
    }
    fly(c,n===5?325:283,n===5?125:194,1.3,1,0,snow,true,false);
    c.textAlign="center";c.fillStyle="#fff6d4";c.font="bold 44px Georgia";
    c.fillText(stops[n][3],250,454,465);
    c.font="bold 16px Arial";c.fillText(snow?"TOURNÉE DE NOËL":"K A F M O N D E",250,482);
    c.restore();
  }

  function postcard(canvas,index,found) {
    const n=index%6, snow=index>=6, s=stops[n];
    const c=canvas.getContext("2d");c.save();c.scale(1.5,1.5);
    c.fillStyle="#fff7df";c.fillRect(0,0,1080,540);
    for(let i=0;i<40;i++){
      c.fillStyle=i%2?"#ce4353":"#216288";
      for(const y of [0,529]){
        c.beginPath();c.moveTo(i*28-8,y);c.lineTo(i*28+6,y);c.lineTo(i*28+14,y+11);c.lineTo(i*28,y+11);c.fill();
      }
    }
    c.save();c.translate(20,20);landscape(c,n,snow);c.restore();
    c.textAlign="left";c.fillStyle="#a03949";c.font="bold 19px Arial";
    c.fillText("LA POSTE DES NUAGES",559,76);
    c.fillStyle="#423051";c.font="bold 36px Georgia";
    c.fillText(found?s[3]:"En attente",558,134,355);
    c.save();c.translate(985,97);c.rotate(.12);
    c.fillStyle=snow?"#d0ecf0":"#ffdea4";c.fillRect(-53,-59,106,118);
    c.strokeStyle="#995269";c.lineWidth=2;c.setLineDash([4,5]);c.strokeRect(-48,-54,96,108);
    c.scale(1.8,1.8);envelope(c,snow);c.restore();
    c.font="italic 30px Georgia";c.fillStyle="#403049";
    const message=found?s[snow?7:6]:s[4]+". "+(snow!==winter()?"Reviens en "+(snow?"version Noël.":"saison classique."):"Passe sur l’enveloppe dorée pour ouvrir ta lettre.");
    let row="",y=207;
    for(const word of message.split(" ")){
      const next=row?row+" "+word:word;
      if(c.measureText(next).width>466){c.fillText(row,559,y);y+=42;row=word;}
      else row=next;
    }
    c.fillText(row,559,y);
    c.fillStyle="#195561";c.font="bold italic 27px Georgia";c.textAlign="right";
    c.fillText(found?s[5]:"Le facteur",1030,452,471);
    c.fillStyle="#994154";c.font="bold 17px Arial";
    c.fillText((snow?"NOËL":"CLASSIQUE")+"    /    "+(n+1)+" SUR 6",1030,498);
    c.restore();
    canvas.setAttribute("aria-label",s[3]+" · "+message+(found?" "+s[5]:""));
  }
  function mount(panel,here){
    const box=document.createElement("section");box.className="wc-post";
    box.innerHTML='<header><b>La poste des nuages</b><span></span><button type="button">Classique</button><button type="button">Noël</button></header><nav aria-label="Courrier des six escales"></nav><canvas width="1620" height="810" role="img"></canvas><div><button type="button" class="wc-post-go"></button><button type="button" class="wc-post-export">Exporter en PNG ↓</button></div>';
    panel.querySelector(".wc-memories").before(box);
    const tabs=box.querySelectorAll("header button"),nav=box.querySelector("nav"),card=box.querySelector("canvas");
    const go=box.querySelector(".wc-post-go"),save=box.querySelector(".wc-post-export");
    const pilot=document.createElement("button");
    pilot.type="button";pilot.className="wc-post-pilot";
    pilot.title="Compagnon visible sur ton écran pendant cette session";
    go.after(pilot);
    const hint=document.createElement("p");hint.className="wc-post-hint";
    box.append(hint);
    let index=0,owner="",mail=[];
    function reward(){
      const edition=Number(index>=6);
      const unlocked=complete(mail,edition);
      const active=escort?.owner===owner&&escort.edition===edition;
      pilot.hidden=!unlocked;
      pilot.setAttribute("aria-pressed",String(active));
      pilot.textContent=active?(edition?"Ranger le traîneau":"Ranger l’avion"):edition?"Faire voler le traîneau":"Faire voler l’avion";
      hint.textContent=unlocked?(active?"Ton compagnon te suit sur cet écran jusqu’à la fin de la session.":"Fais voler ton compagnon pour qu’il te suive sur cet écran pendant la session."):(edition?
        "Réunis les six lettres de Noël pour débloquer le traîneau miniature.":
        "Réunis les six lettres classiques pour débloquer l’avion miniature.");
    }
    pilot.onclick=()=>{
      const edition=Number(index>=6);
      if(!owner||!complete(mail,edition))return;
      escort=escort?.owner===owner&&escort.edition===edition?null:{owner,edition};
      reward();
    };
    function choose(i){
      index=i;
      const n=i%6,found=mail.includes(i),snow=i>=6;
      tabs.forEach((b,k)=>b.setAttribute("aria-pressed",String(k===Number(snow))));
      [...nav.children].forEach((b,k)=>{
        b.textContent=(mail.includes(k+(snow?6:0))?"✓ ":"")+stops[k][3];
        b.setAttribute("aria-pressed",String(n===k));
      });
      box.querySelector("header span").textContent=mail.length+" / 12";
      reward();
      save.hidden=!found;
      const same=stops[n][0]===here();
      go.hidden=!found&&snow!==winter();
      go.textContent=same?"Retour au jeu":"Itinéraire vers "+stops[n][3]+" ↗";
      if(same)delete go.dataset.destination;else go.dataset.destination=stops[n][0];
      postcard(card,index,found);
    }
    tabs.forEach((b,k)=>b.onclick=()=>choose(index%6+k*6));
    stops.forEach((s,i)=>{
      const b=document.createElement("button");b.type="button";
      b.onclick=()=>choose(i+(index>=6?6:0));nav.append(b);
    });
    go.onclick=()=>{if(!go.dataset.destination)panel.querySelector(".wc-close").click();};
    save.onclick=()=>{
      if(!mail.includes(index))return;
      const a=document.createElement("a");
      a.download="Kafmonde-"+stops[index%6][0]+(index>=6?"-noel":"")+".png";
      a.href=card.toDataURL();a.click();
    };
    return (id,post)=>{
      const next=post||[];
      const fresh=owner!==id||next.length!==mail.length;
      owner=id;mail=next.slice();
      choose(fresh?(mail.at(-1)??((byId.get(here())??0)+(winter()?6:0))):index);
    };
  }
  window.KafPoste=Object.freeze({draw,mount});
})();
