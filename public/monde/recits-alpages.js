// alpages · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const salut=g=>g===0||g===7;
  register("pistes","Les vacances de Marcel","Patiente sur le quai jusqu’au passage d’un siège.","Pendant que l’un embarque, l’autre attend le siège suivant sur le quai.",(f,a)=>{
    const chair=f.map.sceneChair?.(f.t);
    const queue=f.near(390,428,154,40);
    for(const v of f.changed){
      if(queue.includes(v.p)&&v.still>1.3&&chair?.phase==="stop")f.act(v.p,15);
    }
    for(const e of f.events)if(e.key==="depart"){
      const q=queue.find(p=>p!==e.actor);
      if(q)f.act(e.actor,7,q);
    }
    if(f.quiet)return;
    const {t,age}=f,k=age("solo"),g=age("duo"),x=537+49*sin(t*.71);
    // La valise quitte le quai dès qu’un passager peut embarquer.
    if(chair&&chair.phase!=="stop"&&chair.phase==="down"&&chair.seatY>145)
      a.suitcase(chair.seatX+34,chair.seatY-1,.12,.68);
    else a.suitcase(x+21,429,.07,.87);
    a.runner(x,429,.82,-1,a.winter?a.rose:a.cyan,()=>{
      if(k<8)a.hat(0,-39,.53,a.winter?"#329e70":a.rose);
      if(g<6)a.flag(17,-29+sin(t*6)*8,.9,1);
    },g<6?0:.55);
    if(k<8){
      const h=sin(PI*k/8);
      a.hat(556-39*h,390-h*77,.65,a.gold);
      a.gleam(569-39*h,378-h*77,7*h);
    }
  },true);

  // Un tirage en mémoire sur le câble. Seul l’appareil du joueur peut le sauvegarder.
  function portrait(p){
    if(!window.WorldLook?.portraitOf)return null;
    const c=document.createElement("canvas");
    c.width=c.height=108;
    return WorldLook.portraitOf(c,p.id)?c:null;
  }
  register("telesiege","La photo du pylône","Assis sur ton siège, salue ou applaudis pour prendre la pose.","Prenez la pose sur deux sièges successifs. Ouvre l’appareil photo pour garder le diptyque.",(f,a)=>{
    const poses=f.d.poses??=new WeakMap();
    for(const v of f.changed){
      const ride=v.p.sceneRide;
      if(!v.p.onSeat||!ride||(!salut(v.gesture)&&v.gesture!==3))continue;
      poses.set(v.p,{at:f.t,ride});
      const q=f.other(v.p,(_,p)=>{
        const last=poses.get(p);
        return p.onSeat&&last&&f.t-last.at<15&&last.ride.up===ride.up&&abs(last.ride.j-ride.j)===1;
      });
      if(v.p.isMe||q?.isMe){
        f.act(v.p,.6);
        if(q)f.act(v.p,.6,q);
        if(!f.quiet)f.d.print=(q?[v.p,q]:[v.p]).map(p=>({p,img:portrait(p)}));
      }
    }
    if(f.quiet)return;
    const age=f.age("solo");
    a.runner(262,141,.75,1,"#da6f46",()=>a.camera(15,-27,age<6?-.15:.43,.64),0);
    if(age>=11||!f.d.print)return;
    const size=f.d.print.length;
    a.local(665,132-19*clamp(1-age*3),-.05,1,()=>{
      a.c.globalAlpha=clamp(age*3)*clamp(11-age);
      for(const [i,r] of f.d.print.entries()){
        const x=94*(i-(size-1)/2);
        a.local(x,0,i?.055:-.05,1,()=>{
          a.path("M-45-49H45V55H-45Z","#fff8de",2);
          a.path("M-38-42H38V34H-38Z",a.winter?"#badde5":"#e6d7fd",1);
          if(r.img)a.c.drawImage(r.img,-38,-42,76,76);
          else a.camera(0,0,0,1.3);
          a.gleam(0,43,6);
        });
      }
    });
  },true);

  register("station","Les arrivées en fanfare","Salue l’employé à la descente du télésiège.","Retrouvez-vous sur le perron du Chalet.",(f,a)=>{
    for(const v of f.changed)if(salut(v.gesture)&&v.x>687&&v.y>368)f.act(v.p,4);
    const guests=f.near(315,604,68,31);
    if(guests.length>1)f.act(guests.find(p=>p.isMe)||guests[0],8,guests.find(p=>!p.isMe)||guests[1]);
    if(f.quiet)return;
    const flipped=f.age("solo")<5,duo=f.age("duo")<8;
    a.runner(708,626,1,1,a.cyan,null,0);
    for(let i=0;i<=(duo?1:0);i++)a.local(710+103*i,552,.04*sin(f.t*3+i),1,()=>{
      a.line(0,20,0,53,6,a.brown);
      a.c.scale(1,flipped?abs(cos(PI*clamp(f.age("solo")*1.6))):1);
      a.path("M-53-25H53V25H-53Z",a.winter?"#9c2442":"#493b78");
      if(!flipped&&!duo){
        a.path("M-42 14-21-12-9 2 6-16 28 14Z","#b6e1f4",1);
        a.gleam(33,-7,9);
      }else if(i===0){
        a.smallFox(0,16,.69,1,0);if(a.winter)a.hat(10,-6,.49,a.rose);
        if(duo)a.line(20,1,53,8,3,a.gold);
      }else{
        a.line(-53,8,-12,-8,3,a.gold);a.suitcase(2,15,.31,.73);
      }
    });
  },true);

  register("chalet","La fondue filante","Assieds-toi sur l’un des bancs à la table de la fondue.","Asseyez-vous face à face pour faire apparaître les bois de Gérard.",(f,a)=>{
    const seated=b=>b.sit&&b.x>280&&b.x<568&&b.y>514&&b.y<625;
    for(const v of f.changed)if(seated(v.b)){
      if(v.seat||v.still>1)f.act(v.p,8);
      const q=f.other(v.p,b=>seated(b)&&(b.x-429)*(v.x-429)<0);
      if(q)f.act(v.p,8,q);
    }
    if(f.quiet)return;
    const {t,age}=f,u=age("solo"),g=age("duo"),x=543+50*sin(t*.92);
    a.runner(x,576,.78,-1,a.winter?a.rose:a.cyan,null,.7);
    function thread(X,Y){
      a.c.beginPath();a.c.moveTo(430,555);a.c.quadraticCurveTo(442,591,X,Y);
      a.c.lineWidth=5;a.c.strokeStyle="#b3591a";a.c.stroke();
      a.c.lineWidth=2.6;a.c.strokeStyle="#fff6a2";a.c.stroke();
      a.line(X,Y,X+6,Y-27,3);a.dot(X,Y,6,a.gold,2);
    }
    if(g<7){
      for(const i of [-1,1]){
        const Y=497+14*sin(t*4+i);
        thread(430+i*51,Y);
        a.line(430+i*51,Y,430+i*67,Y-20,4,a.gold);
        a.line(430+i*55,Y-6,430+i*48,Y-20,4,a.gold);
      }
    }else if(u<6)thread(f.actor("solo").body.x<429?377:483,521-27*sin(u*PI/6));
    else thread(x-16,560-11*sin(t*3));
  },true);
  register("piste","La trace impossible","En skis ou en luge, décolle sur une bosse.","Dévalez la pente côte à côte pour faire jaillir le fennec.",(f,a)=>{
    for(const e of f.events)if(e.key==="envol")f.act(e.actor,4);
    for(const v of f.changed){
      if(!v.b.gear||v.b.vx<100||v.x>1050)continue;
      const q=f.other(v.p,b=>b.gear&&b.vx>100&&abs(b.x-v.x)<137&&abs(b.y-v.y)<122);
      if(q)f.act(v.p,6,q);
    }
    if(f.quiet)return;
    const floor=x=>f.map.sceneFloor?.(x)??300+x*.35;
    const g=f.age("duo"),u=f.age("solo"),x=182+742*(g<6?g/6:a.loop(f.t/12));
    for(let i=0;i<34;i++){
      const X=194+i*21;
      if(X>335&&X<552&&u>6)continue;
      const y=floor(X)-3+4*(i%2);
      a.oval(X,y,6,2.4,a.winter?"#829cd886":"#745c9282",0,a.ink,.46);
    }
    if(x<335||x>552||u<6||g<6){
      const y=floor(x)-abs(sin(x*.02))*13;
      a.local(x,y,g<6?1.12:.17,.8,()=>{
        a.smallFox(0,0,.92,1,1);
        if(a.winter)a.hat(10,-21,.51,a.rose);
      });
      a.trail(x,y,7,"#fbffff");
    }
  },true);

  register("lac","La pêche à l’envers","Prends de l’élan et fais demi-tour sur la glace.","Lancez deux lignes dans le trou de pêche de Firmin en même temps.",(f,a)=>{
    const dirs=f.d.dirs??=new WeakMap();
    const anglers=f.people.filter(p=>f.map.sceneFishing?.(p.id));
    if(anglers.length>1){
      const p=anglers.find(p=>p.isMe)||anglers[0];
      f.act(p,6,anglers.find(q=>q!==p));
    }
    for(const v of f.changed){
      if(!v.b.ground?.ice){dirs.delete(v.p);continue}
      if(abs(v.b.vx)<44)continue;
      const dir=Math.sign(v.b.vx);
      if(dirs.get(v.p)===-dir&&f.act(v.p,4))f.d.follow=v.x;
      dirs.set(v.p,dir);
    }
    if(f.quiet)return;
    const u=f.age("solo"),v=f.age("duo"),target=f.actor("solo")?.body;
    if(u<5&&target)f.d.follow+=(target.x-f.d.follow)*.048;
    const x=v<6?483+66*sin(v*3):u<5?Math.max(34,Math.min(949,f.d.follow)):601+205*sin(f.t*.47);
    a.c.save();a.c.globalAlpha=.68;
    a.fish(x,636+8*sin(f.t*2),1,v<6?Math.sign(cos(v*3))||1:u<5?(target.vx<0?-1:1):cos(f.t*.47)>0?1:-1);
    a.c.restore();
    if(v<6){
      const k=sin(v*PI/6);
      a.mug(482,617-51*k,.94);
      a.oval(482,605,30*k,6*k,null,2,"#f1ffff");
      if(a.winter)for(let i=0;i<3;i++)a.gleam(461+18*i,603-70*k+4*sin(f.t*3+i),k*5);
    }
  },true);

  register("sommet","Le salut d’en face","Regarde dans la longue-vue, puis salue depuis le promontoire.","Après la visée, saluez ensemble près du fanion ou de la longue-vue.",(f,a)=>{
    for(const e of f.events)if(e.key==="vue")f.mark("vise",e.actor);
    for(const v of f.changed){
      if(!salut(v.gesture)||v.x>655||v.y>380)continue;
      if(f.age("vise")<24&&v.p===f.actor("vise"))f.act(v.p,3);
      if(f.age("vise")<24&&f.age("salut")<5&&f.actor("salut")!==v.p)f.act(v.p,7,f.actor("salut"));
      f.mark("salut",v.p);
    }
    if(f.quiet)return;
    const {t,age}=f,k=age("solo"),g=age("duo");
    const sky=sin(t*.54);
    for(const side of [-1,1])a.oval(924+side*(75+sky*32),349,96,19,"#fff4ef50");
    const n=g<8?2:0;
    for(let i=-n;i<=n;i++){
      const x=915+i*29,y=325+abs(i)*7;
      a.runner(x,y,.59,i>0?-1:1,i%2?a.gold:a.rose,()=>{
        if(a.winter)a.hat(0,-39,.8,a.cyan);
        if(i===0)a.flag(0,-28+(k<7?12*sin(t*6):0),1.68,-1);
      },0);
    }
    if(g<8){
      for(let i=0;i<7;i++)a.gleam(798+i*39,255-21*sin(i*.49),4+3*sin(t*3+i));
    }
  },true);
})();
