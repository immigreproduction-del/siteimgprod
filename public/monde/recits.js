/* Histoires des quartiers. Le décor observe les actions déjà reçues. Aucune
   commande de déplacement, aucun envoi et aucune attribution de monnaie. */
(() => {
  "use strict";
  if(!window.WorldMaps?.desktop)return;
  const scripts=new Map(),pending=[];
  let running,owner="",book={};
  let listener,shown;
  const entry=({id,title,solo,duo})=>({id,title,solo,duo,mask:book[id]|0});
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
      listener?.(entry(script),group?"duo":"solo");
      try{localStorage.setItem("kaf-scenes-"+owner,JSON.stringify(book))}catch{}
    }
    const act=(p,lock=2,partner=null)=>{
      const group=partner&&p&&partner.id!==p.id;
      const key=group?"duo":"solo";
      if(!mark(key,p,lock))return false;
      if(group)s.data.partner=partner;
      complete(p,partner);
      return true;
    };
    const f={id,map,people,me,t,elapsed:t-s.start,d:s.data,events,changed,age,actor,mark,act,
      near:(x,y,r=70,h=85)=>people.filter(p=>Math.abs(p.body.x-x)<=r&&Math.abs(p.body.y-y)<=h),
      other:(p,fn)=>people.find(q=>q.id!==p.id&&fn(q.body,q)),quiet};
    art.c.save();
    try{script.paint(f,art)}finally{art.c.restore()}
    return script.replace;
  }
  function list(){return Array.from(scripts.values(),entry)}
  function status(){return running?{id:running.id,marks:Array.from(running.marks.keys())}:null}
  window.KafRecits=Object.freeze({onScene,register,cue,draw,list,status});
})();
