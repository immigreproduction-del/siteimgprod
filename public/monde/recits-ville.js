// ville · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const clock=t=>window.kafMotionReduced?0:t;
  register("foret","Les yeux dans le feuillage","Reste immobile deux secondes sur le tronc au-dessus du ruisseau.","Rebondissez à deux sur les champignons en moins de trois secondes.",(f,a)=>{
    const {t,act,changed,age,actor,mark,quiet}=f;
    const {smallFox,smooth,loop,local,oval,halo,dot,line,ink,cream,winter,light}=a;
    for(const {p,b,x,y,hit,still} of changed){
      if(still>2&&x>480&&x<815&&abs(y-524)<20&&b.ground)act(p,9);
      if(hit&&x>345&&x<500&&y>370&&y<495){
        if(age("bond")<3&&actor("bond")!==p)act(p,3,actor("bond"));
        mark("bond",p);
      }
    }
    if(quiet)return;
    const run=age("duo"),approach=age("solo");
    const mt=clock(t),u=loop(mt/19),v=clamp(run/3.3),down=smooth(approach/1.5)*(1-smooth((approach-5)/2));
    let x=402+685*(.5-.5*cos(u*PI*2)),y=292-40*abs(sin(t*3))+45*sin(u*6);
    x+=(615-x)*down;y+=(560-y)*down;
    if(v<1){x=560-326*v;y=495-225*v-90*abs(sin(v*3*PI))}
    // Le feuillage s'écarte au passage. La lumière se reflète dans l'eau.
    for(let i=0;i<8;i++){
      const xx=410+i*89,py=265+43*sin(i*.88)+sin(mt*1.1+i*.7)*3;
      const pressure=clamp(1-abs(x-xx)/120);
      if(pressure>0)for(let k=-1;k<=1;k++){
        oval(xx+22*k,py-16*pressure+5*abs(k),20,7,winter?"#f1ffff":"#71bb57",1.3,ink,.38*k);
        if(winter){
          dot(xx+k*13,py+79*loop(mt*.83+i*.4+k*.18),3*pressure,cream);
          // La neige glisse de branche en branche, sans tomber dans le ruisseau.
          if(i<7){const fall=loop(mt*.34+i*.19);dot(xx+28+fall*31,py+8+fall*43,2.2,cream)}
        }
      }
    }
    if(down>.6){
      a.c.save();a.c.globalAlpha*=.28;
      local(x,575,0,1,()=>{a.c.scale(1,-.44);smallFox(0,0,.8,-1,0)});
      a.c.restore();oval(x-24,569,24+6*sin(5*t),4,null,2,"#b5fefa");
    }
    smallFox(x,y+down*6*sin(t*3),.86,v<1||down>.5||u>.5?-1:1,down<.5?1:0);
    if(light<.63||winter||v<1)for(let j=0;j<11;j++){
      const px=x+sin(mt*1.3+j*3)*52+(v<1?j*14:0),py=y-14+cos(mt*2+j)*47;
      halo(px,py,12,"#caff8177");dot(px,py,2.4,"#ecff9a");
    }
    // Deux petites mésanges font la navette entre la cabane et le totem.
    for(let i=0;i<2;i++){
      const bx=250+loop(mt/18+i*.5)*760,by=191+18*sin(mt*2+i*PI);
      a.local(bx,by,0,1,()=>{a.oval(0,0,7,4,winter?"#d9f3ff":"#4f7482");a.dot(6,-2,3,winter?cream:"#f4c95c");a.line(-6,-1,-11,-5,2,a.ink)});
    }
  },true);

  register("qg","Le théâtre du hublot","Actionne le rideau à gauche du hublot avec ↓.","L’un joue avec la lanterne et l’autre tire le rideau dans les six secondes.",(f,a)=>{
    const {age,actor,act,mark,events,quiet,t}=f;
    for(const e of events){
      const other=e.key==="rideau"?"lampe":"rideau";
      mark(e.key,e.actor);
      if(e.key==="rideau")act(e.actor,.2);
      if(age(other)<6&&actor(other)!==e.actor)act(e.actor,.5,actor(other));
    }
    if(quiet)return;
    const {smallFox,oval,local,smooth,halo,ink,cream,winter}=a,mt=clock(t);
    const seen=age("solo")<5,duo=age("duo")<6;
    const k=seen?smooth(age("solo")*2):0;
    a.c.save();a.c.beginPath();a.c.arc(678,349,75,0,PI*2);a.c.clip();
    a.c.globalAlpha*=.56;
    local(675+sin(mt)*14,400,0,1,()=>{
      a.c.scale(1-.8*k,1-.8*k);
      oval(0,-54,49,56,ink);oval(-28,-95,15,37,ink,0,ink,-.47);oval(28,-95,15,37,ink,0,ink,.47);
      for(const s of [-1,1])oval(s*18,-61,5,8,cream);
    });
    if(duo)for(const p of f.people)if(p.body.sit)oval(620+p.body.x*.09,389,12,24,ink);
    a.c.restore();
    // La petite bête reste visible dès l'arrivée; le rideau ne masque ni joueurs ni sorties.
    halo(863,437,70,winter?"#7af2fc55":"#ffd47366");
    smallFox(828+10*sin(mt*3),476,.59,1,0);
    if(winter){
      // Le hublot devient une nuit de décembre avec étoiles fixes et un croissant.
      a.c.save();a.c.beginPath();a.c.arc(678,349,69,0,PI*2);a.c.clip();
      a.oval(681,347,65,63,"#17264a",0);for(const [sx,sy] of [[637,322],[702,319],[648,363],[714,370]])a.gleam(sx-678,sy-349,3);
      a.path("M18-30C-5-27-4 4 20 9Q5-3 18-30Z",cream,0);a.c.restore();
    }
  },true);

  register("toits","Le grand séchage","Atterris sur la tôle au-dessus de la laverie.","Un partenaire doit retomber sur le toit avant que la chaussette ne touche la benne.",(f,a)=>{
    for(const e of f.events)if(e.key==="tole"){
      if(f.age("solo")<3.2&&f.actor("solo")!==e.actor)f.act(e.actor,2,f.actor("solo"));
      f.act(e.actor,.4);
    }
    if(f.quiet)return;
    const {t,age}=f,{loop,local,line,oval,dot,sock,ink,cream,rose,cyan,winter}=a,mt=clock(t);
    const pair=age("duo")<4,v=pair?age("duo")/4:age("solo")<4?age("solo")/4:loop(t/16);
    for(let i=0;i<3;i++)local(571+28*i,327+6*sin(i),-.23+.29*sin(mt*3+i),.82,()=>{
      a.path("M-12 0H12L18 29H-8Z",[rose,cream,cyan][i]);line(-9,0,-9,6,3,ink);
    });
    const x=pair?115+492*clamp(v*1.5):590-488*a.smooth(v);
    const y=pair?521-204*clamp(v*1.5)-120*abs(sin(v*PI*1.5)):349+169*v-148*sin(PI*v);
    if(pair&&v>.6){
      oval(x+3,y-17,16,10,"#8184a9",2);dot(x-10,y-24,9,"#716097",2);
      dot(x-13,y-25,2,cream);line(x-16,y-20,x-20,y-16,3,a.gold);
    }
    if(abs(x-116)<38){oval(107,531,18,14,"#574159",2);for(const d of [-1,1])dot(107+7*d,528,3,cream)}
    if(age("solo")<3)line(183,312,202,303+14*sin(t*6),6,"#ffcc91");
    sock(x,y,6*v,.95);if(winter){
      a.gleam(x+12,y-11,4);
      // Une petite chaussette décorative reste près du fil; la chaussette jouée garde sa trajectoire.
      local(702+10*sin(mt*.7),293,0,.42,()=>sock(0,0,0,1));
      if(!window.kafMotionReduced)for(let i=0;i<3;i++)a.dot(687+i*15,310+5*sin(mt*2+i),2,cream);
    }
  },true);

  register("gare","Le passager en retard","Sonne la cloche du quai pour rappeler le voyageur.","À deux, saluez le train ou asseyez-vous au départ pour la photo.",(f,a)=>{
    const {events,t,age,act,people,quiet}=f;
    const phase=window.KafLine?.visit("gare",t)?.phase??2;
    for(const e of events)if(e.key==="cloche")act(e.actor,2);
    const poses=people.filter(p=>p.body.sit||p.gesture?.g===0||p.gesture?.g===7);
    if(phase<6&&poses.length>1)act(poses[0],6,poses[1]);
    if(quiet)return;
    const {runner,cap,suitcase,dash,loop,local,path,dot,winter,cream,ink,rose,cyan}=a,mt=clock(t);
    const hurry=phase<6,turn=age("solo")<5,u=loop(t/19);
    const x=turn?dash(965,704,age("solo")/2):hurry?dash(912,498,phase/5):160+870*(.5-.5*cos(u*PI*2));
    runner(x,540,.88,turn||hurry||u>.5?-1:1,cyan,()=>{
      suitcase(-32,-2,.16*sin(t*10),.78);
      if(winter){path("M-45-24H-23V-42H-45Z",rose);a.line(-34,-43,-34,-23,4,cream)}
    },turn&&age("solo")>2?0:1);
    if(turn)cap(x,490-53*sin(PI*clamp(age("solo")/2)),.6*sin(t*4),.84);
    if(age("duo")<5||turn&&age("solo")>2)local(708,428,-.14,1,()=>{
      path("M-39-26H39V35H-39Z",cream);path("M-33-20H33V22H-33Z","#675279",0);
      for(const k of age("duo")<5?[-20,0,20]:[23]){
        dot(k,6,11,k?cyan:rose,2);dot(k-4,5,2,ink);dot(k+4,5,2,ink);
      }
      cap(3,-11,-.14,.6);
    });
    // La vapeur au-dessus de la locomotive ponctue le quai, loin du tableau et de la bande d'embarquement.
    for(let i=0;i<3;i++){
      const q=loop(mt*.23+i*.34),sx=275+i*13,sy=249-q*47;
      a.oval(sx+q*7,sy,5+q*5,4+q*3,winter?"#e6efff88":"#fff5d477",0);
    }
    if(winter){
      // Un ruban de houx habille le haut de l'horloge, au-dessus des aiguilles.
      a.path("M342 181Q389 153 439 180",null,4,"#c6eadc");
      for(const x of [365,389,413]){a.dot(x,169,4,"#bf3752");a.oval(x+5,168,5,2,"#56bb78",0,ink,-.5)}
    }
  },true);

  register("supermarche","La fuite des oranges","Appuie sur ↓ au rayon des fruits.","Un second joueur secoue les chariots à droite pendant la fuite.",(f,a)=>{
    for(const e of f.events){
      if(e.key==="primeurs")f.act(e.actor,1);
      if(e.key==="caddies")f.mark("caddie",e.actor);
    }
    if(f.age("caddie")<4&&f.age("solo")<4&&f.actor("caddie")!==f.actor("solo"))f.act(f.actor("solo"),5,f.actor("caddie"));
    if(f.quiet)return;
    const {age,t}=f,{oval,dot,line,runner,ink,loop,cream,winter}=a,mt=clock(t);
    const duo=age("duo")<5,active=age("solo")<5;
    const orange=(x,y)=>{dot(x,y,11,winter?"#ff7327":"#ffb32b",2);oval(x+3,y-11,6,3,winter?"#77cf72":"#89cc51",1,ink,-.44);dot(x-3,y-4,2,cream);if(winter){line(x-6,y+4,x+5,y+5,1.3,"#f6b74e");dot(x+5,y+1,1.5,"#fff1bc")}};
    if(!active)for(let i=0;i<3;i++)for(let j=0;j<3-i;j++)orange(818+23*j+12*i+i*sin(mt*2)*2,460-19*i);
    else{
      const px=duo?996:653;
      for(let j=0;j<5;j++){
        const u=clamp((age("solo")-.14*j)/3.2);
        if(u>=1)continue;
        orange(845+(px-845)*u,446+132*u-45*abs(sin(PI*u*4))-12*j*(1-u));
      }
      if(duo)orange(966+loop(t*.6)*85,491);
      runner(px-36,603,.83,1,"#e78aba",()=>{
        a.path("M10-31H59L53-7H16Z","#abc1d4");
        for(let i=0;i<4;i++)line(21+9*i,-28,23+9*i,-10,2,cream);
        for(const x of [22,48])dot(x,-4,4,ink);
      });
    }
    // La pyramide de clémentines prend une lente inspiration; aucun fruit n'entre dans l'inventaire.
    const sway=window.kafMotionReduced?0:sin(mt*1.4)*2;
    for(let i=0;i<3;i++)orange(822+23*i+sway,383-17*i);
    if(winter){
      a.path("M786 368Q820 346 856 368",null,4,"#367b59");
      for(const x of [796,819,844]){a.oval(x,364,6,3,"#ce3651",0,ink,-.4);a.gleam(x,363,2.5)}
    }
  },true);

  register("kafe","Le service impossible","Prends le micro de la scène du Kafé.","Pendant la prestation, un autre joueur applaudit pour faire saluer la barista.",(f,a)=>{
    for(const e of f.events)if(e.key==="micro")f.act(e.actor,.5);
    for(const s of f.changed)if(s.gesture===3&&f.age("solo")<9&&s.p!==f.actor("solo"))f.act(f.actor("solo"),3,s.p);
    if(f.quiet)return;
    const {t,age}=f,{runner,mug,local,line,winter,ink,gold}=a,mt=clock(t);
    const k=clamp(age("solo")/3),bow=sin(PI*clamp(age("duo")/2)),flip=sin(PI*k);
    const at=k<1?t-age("solo"):t;
    const x=555+(winter?154:210)*sin((window.kafMotionReduced?0:at)*.38),dir=cos((window.kafMotionReduced?0:at)*.38)>0?1:-1;
    local(x,631,.26*bow,1,()=>runner(0,0,.91,dir,"#f7a7be",()=>{
      line(5,-20,53,-20,6,ink);line(5,-20,53,-20,3,gold);
      for(let j=0;j<4;j++)local(31+j*sin(at*6),-23-j*13-(j===3?52*flip:0),j===3?k*PI*2:0,1,()=>mug(0,0,1));
    },k<1?0:1));
    runner(x-70*dir+15*sin(t*2),632,.75,dir,"#a279d5",()=>{if(bow>0)mug(20,-19,1)});
    // La tour de tasses occupe son propre coin de scène et reste sous les commandes.
    local(1032,525,window.kafMotionReduced?0:.05*sin(mt*1.3),1,()=>{
      for(let i=0;i<4;i++){
        const wobble=i===3&&!window.kafMotionReduced?4*sin(mt*2):0;
        mug(wobble,-i*29, winter?1.12:.94);
      }
      if(winter){a.dot(0,-115,5,"#b82e48",1.5);a.path("M-12-114Q0-130 13-114",null,3,"#4a9b60");
        for(let i=0;i<2;i++)a.oval(-4+i*8,-80+a.loop(mt*.38+i*.5)*18,1.8,5,"#fff3d4",0)}
    });
  },true);
})();
