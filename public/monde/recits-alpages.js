// alpages · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const salut=g=>g===0||g===7;
  const sceneTime=f=>f.quiet?0:f.elapsed;

  function travelPennants(f,a){
    const t=sceneTime(f);
    // Ligne de fanions entre la gare aval et le kiosque, au-dessus du quai.
    a.path("M383 290Q503 350 653 253",null,3,"#503b58");
    for(let i=0;i<8;i++){
      const x=395+32*i,u=(x-383)/270,y=290+120*u-157*u*u;
      const fabric=a.winter?["#a92d55","#398b83","#ddad59"]:["#de5f64","#417d98","#e9ac51"];
      a.local(x,y,.17*sin(t*2.7+i*.8),.9,()=>{
        a.path("M-12 0H15L12 31 1 25-11 30Z",fabric[i%3],1.7);
        if(a.winter)a.gleam(1,13,6);
        else a.path("M-7 20 1 8 9 20Z","#fff1c8",0);
      });
    }
    if(a.winter){
      a.local(577,316,.08,1,()=>{
        a.path("M-29 0H30V16Q29 23 23 23H-21Q-29 22-29 16Z","#3f6169",2.4);
        a.path("M-31-2-22-12H22L32-2Z","#e6f4ff",1.5);
        for(let i=-1;i<=1;i++)a.hat(i*16,6,.48,i%2?"#b84161":"#448c80");
      });
    }
  }

  function portraitStand(f,a){
    const t=sceneTime(f);
    const coating=a.winter?"#b4405b":"#586188";
    a.local(290,248,-.08,1,()=>{
      a.path("M-17 8-53 93M12 9 38 92M-4 9-5 76",null,8,"#3d314a");
      a.path("M-42-32H28L40-20V12H-42Z",coating,3.2);
      a.path("M-36-25H20L26-20H-36Z","#f6d69b",0);
      a.path("M-41-34-24-45H11L30-35Z",a.winter?"#f2ffff":"#a69ac2",2);
      a.oval(25,-9,24,21,"#2b243b",3);
      a.oval(25,-9,16,15,a.winter?"#75cccf":"#7686b6",2);
      a.oval(21,-13,7,5,"#defbfa",0,a.ink,-.22);
      a.dot(-29,-9,4,"#ffeab1",1.2);
      if(a.winter)a.path("M-38 4Q-4 14 29 6L20 16Q-1 20-30 12Z","#e8f8ff",0);
    });
    const ready=f.people.some(person=>person.onSeat&&person.sceneRide&&abs(person.body.x-290)<140);
    a.local(353,258,-.22,1,()=>{
      a.path("M0-29H45V27H0Z","#403849",2);
      a.path("M4-24H41V18H4Z",a.winter?"#9acdcf":"#b3d9ee",1);
      const pan=3*sin(t*.9);
      a.local(22,pan+4,0,1,()=>{
        a.path("M-12-17-1-8 9-17M-9-5 8 12M-2-10 15 7",null,3,"#4d4164");
        if(a.winter)a.gleam(14,-12,4);
      });
      if(ready)a.line(5,22,39,22,2,a.gold);
    });
  }

  function welcomeBanners(f,a){
    const t=sceneTime(f);
    for(let i=0;i<2;i++)a.local(664+i*64,378,.08*sin(t*1.6+i*1.2),1,()=>{
      a.path("M-23-15H25V57L0 73-25 57Z",a.winter?"#952c51":"#344f79",2.8);
      a.path("M-19-9H21V54L0 66-20 54Z",null,2,"#fbd08a");
      if(a.winter){
        a.path("M0 4 13 25H8L17 39H-17L-8 25H-13ZM-3 40H3V48H-3Z","#a7d6b7",0);
        a.gleam(0,7,6);
        a.dot(i?6:-5,29,2.4,"#ffd36d");
      }else{
        a.path("M-16 42-4 20 0 25 8 11 18 42Z","#99d3e1",1.2);
        a.path("M1 25 8 11 14 29 7 24Z","#fff1d2",0);
      }
      a.line(-28,-17,27,-17,4,"#e2af6f");
    });
  }

  function fondueHanging(f,a){
    const t=sceneTime(f);
    a.local(184,338,.06*sin(t*1.5),1,()=>{
      a.line(0,-37,0,-13,3,"#6e3f36");
      a.path("M-55-12H48L59 1 48 35H-49L-61 17Z","#704132",3);
      a.path("M-51-7H44L51 1 44 29H-44L-53 16Z",a.winter?"#38675d":"#a3533e",1.5,"#e7ac65");
      a.path("M-19 8H17L12 24H-14ZM15 12H24Q30 12 27 17H15",a.winter?"#e78286":"#ffd08d",1.6);
      a.oval(-1,8,18,4,a.winter?"#823b35":"#f5e098",1.4);
      a.path("M-7 5Q-11 0-5-5M4 5Q1 0 7-5",null,1.8,"#fff2c4");
      for(const d of [-1,1]){
        if(a.winter)a.path(d<0?"M-35-1-42 14H-28Z":"M38-1 31 14H45Z","#a9d8b8",0);
        else a.dot(d*38,12,4,"#ffd192",1.2);
      }
    });
  }

  function snowTunnel(f,a,ground){
    const t=sceneTime(f);
    for(let i=0;i<2;i++){
      const x=396+196*i,y=ground(x)-2;
      a.local(x,y,i?.20:.13,1,()=>{
        a.path("M-47 4Q-24-20-10-19Q18-20 45 4Q7 16-47 4Z","#acc8ed",0);
        a.path("M-43 2Q-22-35 7-25Q36-22 46 3L19 4Q6-13-11-8L-26 5Z",
          a.winter?"#c6e7ff":"#f5f7fc",2,"#7f92b0");
        a.path("M-26 4Q-17-12 0-13Q14-9 22 5Q-4 14-26 4Z",
          a.winter?"#4d629e":"#5f739c",1.3);
        const spark=12*sin(t*2.7+i);
        if(a.winter){
          a.oval(spark,0,9,2.4,"#9fddfa");
          a.oval(-10+spark,5,4,1.3,"#b8e4fc");
          a.gleam(23,-17,4+2*sin(t+i));
        }else{
          a.oval(-6+spark*.28,-1,3,2.4,"#ffe7a0");
          a.oval(3+spark*.28,-2,3,2.4,"#ffe7a0");
        }
      });
    }
  }

  function thawWindow(f,a){
    const t=sceneTime(f),duo=f.age("duo")<6;
    a.local(628,633,0,1,()=>{
      a.path("M-134-5-81-21-26-16 7-25 51-18 104-19 142-5 80 13 29 9-16 21-60 12-102 13Z",
        a.winter?"#255178ba":"#50b5daba",2,a.winter?"#8dd0f6b8":"#ddf8ffff");
      a.path("M-134-5-75-3-60 12M-26-16-30-4-16 21M7-25 32-10 29 9M104-19 96-9 142-5",
        null,1.6,"#d4f7ff86");
      for(let i=0;i<4;i++){
        const x=-92+50*i+25*sin(t*1.25+i*.4);
        const y=4*sin(i*1.84+t);
      if(i===2&&duo&&!f.quiet)a.mug(x,y,.38);
      else if(f.quiet)a.local(x,y,0,.7,()=>{
        a.c.scale(i%2?1:-1,1);
        a.path("M-8 0-17-6-15 0-17 6ZM-8 0Q-1-12 13-1Q1 12-8 0Z","#67bfda",1.3,"#385d84");
      });
      else a.fish(x,y,.39,i%2?1:-1);
      }
      if(a.winter)a.path("M-91-6Q-44 10 5-6T94-10",null,3,"#78ebbd89");
      else a.path("M-52-12 4-6M42 2 76-5",null,2,"#f4fcff96");
    });
  }

  function oppositeExpedition(f,a){
    const t=sceneTime(f);
    a.local(964,385,0,1,()=>{
      a.path("M-116 26-87 5-62 7-42-9-24-7 11-27 53 5 65-1 116 25 86 37 17 47-42 46Z",
        a.winter?"#56578b":"#768abd",2,a.winter?"#515688":"#6577ad");
      a.path("M-116 26-87 5-62 7-42-9-24-7 11-27 53 5 65-1 116 25 66 19 53 16 31 16 8 0-9 12-24 5-40 9-63 17-92 15Z",
        a.winter?"#acbbd8":"#ffdcdd",0);
      a.path("M-15 17 4 25-8 39-41 38ZM45 20 68 27 48 36 29 36Z",
        a.winter?"#3e4c78":"#697eaf",0);
    });
    a.local(988,345,0,1,()=>{
      a.line(0,-95,0,8,4,a.winter?"#bab2cc":"#503b58");
      // Le motif de saison reste stable tandis que le tissu prend le vent.
      a.local(1,-69,0,1,()=>{
        a.c.scale(.88+.12*cos(t*2.7),1);
        a.path("M0-24Q24-32 58-19L44-4 59 12Q25 1 0 11Z",
          a.winter?"#9c395d":"#bf515d",2.4);
        if(a.winter){
          a.path("M27-22 37-6H32L41 6H14L21-7H17Z","#a7d7b4",1.2);
          a.gleam(26,-22,4);
        }else a.path("M13 1 24-16 32-4 39-13 48 3Z","#ffe2a9",1.2);
      });
    });
  }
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
    travelPennants(f,a);
    if(f.quiet)return;
    const {t,age}=f,k=age("solo"),g=age("duo"),x=537+49*sin(t*.71);
    // À Noël, la valise repart au comptoir pendant que le quai est ouvert.
    if(a.winter&&chair?.phase==="stop")
      a.suitcase(579,352,.08,.75);
    else if(chair?.phase==="down"&&chair.seatY>145)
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
    portraitStand(f,a);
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
    welcomeBanners(f,a);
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
    fondueHanging(f,a);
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
    const floor=x=>f.map.sceneFloor?.(x)??300+x*.35;
    snowTunnel(f,a,floor);
    if(f.quiet)return;
    const g=f.age("duo"),u=f.age("solo"),x=182+742*(g<6?g/6:a.loop(f.t/12));
    for(let i=0;i<34;i++){
      const X=194+i*21;
      if(X>335&&X<552&&u>6)continue;
      if(a.winter&&a.loop(f.elapsed*.18+i*.052)>.75)continue;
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
    thawWindow(f,a);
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
    oppositeExpedition(f,a);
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
