/* Histoires des quartiers. Le décor observe les actions déjà reçues. Aucune
   commande de déplacement, aucun envoi et aucune attribution de monnaie. */
(() => {
  "use strict";
  if(!window.WorldMaps?.desktop)return;
  const scripts=new Map(),pending=[];
  // Les objets restent dans le carnet du joueur, sans inventaire ni récompense monétaire.
  // Nom, motif de la pendeloque et position d'apparition près de l'élément du décor.
  const editions={
    kafville:["Le grelot du ponton","cloche",622,451],
    coffre:["La couronne de givre","couronne",684,343],
    studio:["Le disque du réveillon","note",842,350],
    foret:["La plume du solstice","feuille",573,337],
    qg:["La lune du hublot","lune",671,278],
    toits:["La chaussette du facteur","bas",418,211],
    gare:["Le billet de minuit","lettre",802,297],
    supermarche:["La clémentine givrée","fruit",720,291],
    kafe:["La tasse de cannelle","tasse",569,384],
    plateau:["L’étoile du générique","etoile",641,233],
    boite:["La boule à facettes","note",821,389],
    vieilleboite:["Le disque de décembre","note",640,412],
    oubliettes:["La clef en sucre","clef",554,300],
    egouts:["La botte du capitaine","bas",490,406],
    trone:["Le diadème du banquet","couronne",713,267],
    kafkanap:["La carte du canapé","lettre",661,191],
    kafkuisine:["La moufle du marmiton","bas",379,333],
    kafsetup:["Le voyant du direct","etoile",711,252],
    plage:["Le goûter de la mouette","fruit",616,416],
    oasis:["La palme de glace","feuille",704,429],
    erg:["La datte du scarabée","fruit",526,422],
    sahara:["La lune de sable","lune",744,338],
    armadillo:["Le chocolat du docteur","tasse",839,344],
    armaville:["L’étoile du porche","etoile",709,253],
    saloon:["La dernière blanche","note",234,275],
    sherif:["La clef de la cellule","clef",710,272],
    armagare:["Le télégramme polaire","lettre",362,293],
    pistes:["La cloche du départ","cloche",445,269],
    telesiege:["La photo des cimes","lettre",543,245],
    station:["Le flocon de bienvenue","etoile",661,391],
    chalet:["La tasse de Gérard","tasse",449,393],
    piste:["Le grelot du fennec","cloche",533,255],
    lac:["La lune sous la glace","lune",476,417],
    sommet:["L’étoile du matin","etoile",883,217]
  };
  function ornament(a,id,elapsed){
    if(!(elapsed>=0&&elapsed<3.6)||!editions[id])return;
    const [,shape,x,y]=editions[id];
    const {gold,cream,ink,rose,cyan}=a;
    const show=Math.min(1,elapsed*3,(3.6-elapsed)*2);
    a.local(x,y+24*(1-show)-6*Math.sin(elapsed*3),.12*Math.sin(elapsed*4),show,()=>{
      a.halo(0,0,80,"#ffdd7999");
      a.oval(0,-35,7,10,null,3,gold);
      a.dot(0,0,32,"#2b1539",2.5);
      a.dot(0,0,28,"#bc2854",3,gold);
      a.path("M-19-12Q-15-23-3-22",null,3,"#ffe2c4");
      switch(shape){
        case "cloche":
          a.dot(0,13,5,cream,1.8);
          a.path("M-16 9Q-11 6-10-4C-9-19 9-19 10-4Q11 6 16 9Z",gold);break;
        case "couronne":
          a.path("M-15 10-19-10-8-3 0-16 8-3 19-10 15 10Z",gold);a.dot(0,2,4,cyan,1.6);break;
        case "note":a.music(4,8,.95);break;
        case "feuille":
          a.path("M-16 12Q-20-15 15-15Q18 19-16 12Z","#8ce5b2");a.line(-15,12,8,-8,2,ink);break;
        case "lune":
          a.path("M6-17C-23-16-18 25 12 13Q-5 5 6-17Z",cream);a.gleam(10,-6,6);break;
        case "bas":a.sock(1,0,.1,.76);break;
        case "lettre":a.envelope(0,0,-.16,.85);break;
        case "fruit":
          a.dot(0,3,13,"#ff9b23",2);a.oval(-5,-10,9,4,"#73e897",1.5,ink,.45);a.gleam(6,1,5);break;
        case "tasse":a.mug(0,7,1.25);break;
        case "clef":
          a.line(-4,4,12,-12,6,gold);a.line(11,-11,15,-6,4,gold);
          a.dot(-7,7,8,gold,1.8);a.dot(-7,7,4,rose);break;
        default:a.path("M0-18 5-6 18-5 9 4 11 17 0 11-11 17-9 4-18-5-5-6Z",gold);
      }
      for(let j=0;j<5;j++){
        const angle=j*1.257+elapsed*.5,d=44+5*Math.sin(elapsed*4+j);
        a.gleam(Math.cos(angle)*d,Math.sin(angle)*d,5);
      }
    });
  }
  let running,owner="",book={};
  let listener,shown;
  const entry=({id,title,solo,duo})=>({id,title,solo,duo,ornament:editions[id]?.[0],mask:book[id]|0});
  function onScene(fn){
    listener=fn;
    const script=scripts.get(running?.id);
    if(script)listener(entry(script));
  }
  function register(id,title,solo,duo,paint,replace=false){
    scripts.set(id,{id,title,solo,duo,paint,replace});
  }
  function cue(id,key,actor,value){
    if(!scripts.has(id)||pending.length>=64)return;
    pending.push({id,key,actor,value});
  }
  function draw(map,people,t,me,quiet,art){
    const id=map.id,script=scripts.get(id);
    if(!running||id!==running.id||running.map!==map||running.me!==me||t<running.last||t-running.last>10){
      running={id,map,me,last:t,start:t,prev:new WeakMap(),data:{},marks:new Map(),locks:new Map()};
    }
    const s=running;
    s.last=t;
    if(!script){pending.length=0;return false}
    const who=me?.id?String(me.id):"";
    if(owner!==who){
      owner=who;book={};
      try{const saved=JSON.parse(localStorage.getItem("kaf-scenes-"+owner));if(saved&&typeof saved==="object"&&!Array.isArray(saved))book=saved}catch{}
    }
    if(listener&&me&&shown!==s){shown=s;listener(entry(script))}
    const events=pending.splice(0).filter(e=>e.id===id);
    const changed=[];
    for(const p of people){
      const b=p.body, old=s.prev.get(p);
      const now={x:b.x,y:b.y,land:b.landed,bounce:b.bounced,sit:b.sit,dance:b.dance,swim:b.swim,
        use:!!(b.k&WorldPhysics.KEY.down),gesture:p.gesture?.at,ground:b.ground,still:old?.still??t};
      if(!old||Math.abs(b.vx)>6||Math.abs(b.vy)>6||Math.abs(old.x-b.x)>2)now.still=t;
      s.prev.set(p,now);
      if(!old)continue;
      changed.push({p,b,x:b.x,y:b.y,old,still:t-now.still,
        hit:old.land!==now.land||old.bounce!==now.bounce,down:now.use&&!old.use,seat:now.sit&&!old.sit,
        dive:now.swim&&!old.swim,step:now.dance&&!old.dance,
        gesture:p.gesture&&p.gesture.at!==old.gesture?p.gesture.g:-1});
    }
    const age=key=>t-(s.marks.get(key)?.time??-Infinity);
    const actor=key=>s.marks.get(key)?.p;
    const mark=(key,p,lock=0)=>{
      if(age(key)<lock)return false;
      s.marks.set(key,{time:t,p});return true;
    };
    function complete(p,q){
      if(!p||!owner||(!p.isMe&&!q?.isMe))return;
      const group=q&&q.id!==p.id;
      const flag=(art.winter?4:1)*(group?2:1);
      const mask=Number(book[id])||0;
      if(mask&flag)return;
      book[id]=mask|flag;
      if(art.winter&&editions[id]){
        if(!(mask&12))window.WorldCarnet?.object("noel-"+id,editions[id][0],id,"Décoration de Noël · "+script.title);
        s.decoration=t;
      }
      listener?.(entry(script),group?"duo":"solo");
      try{localStorage.setItem("kaf-scenes-"+owner,JSON.stringify(book))}catch{}
    }
    const act=(p,lock=2,partner=null)=>{
      const group=partner&&p&&partner.id!==p.id;
      const key=group?"duo":"solo";
      // Le délai concerne le dessin partagé. Chaque joueur garde sa propre découverte.
      complete(p,partner);
      if(!mark(key,p,lock))return false;
      if(group)s.data.partner=partner;
      return true;
    };
    const f={id,map,people,me,t,elapsed:t-s.start,d:s.data,events,changed,age,actor,mark,act,
      near:(x,y,r=70,h=85)=>people.filter(p=>Math.abs(p.body.x-x)<=r&&Math.abs(p.body.y-y)<=h),
      other:(p,fn)=>people.find(q=>q.id!==p.id&&fn(q.body,q)),quiet};
    art.c.save();
    try{
      script.paint(f,art);
      if(art.winter&&!quiet&&s.decoration!==undefined)ornament(art,id,t-s.decoration);
    }finally{art.c.restore()}
    return script.replace;
  }
  function list(){return Array.from(scripts.values(),entry)}
  function status(){return running?{id:running.id,marks:Array.from(running.marks.keys())}:null}
  window.KafRecits=Object.freeze({onScene,register,cue,draw,list,status});
})();
