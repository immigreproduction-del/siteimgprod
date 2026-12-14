// dunes · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function snack(a,x,y,r,s){
    a.local(x,y,r,s,()=>{
      a.path("M-20-10Q-27-30 3-29Q28-28 18-9Z","#ffc267");
      a.path("M-21-9Q-25-18-11-16Q-6-27 4-17Q19-24 22-11L15-1H-13Z","#8dcc48");
      for(let i=-1;i<=1;i++)a.dot(i*11,-10,5,a.rose,1.5);
      a.path("M-18-7L18-7L7 22H-6Z","#fff0ca");
      a.path("M-15 0H15L12 7H-12Z",a.rose,0);
    });
  }
  register("plage","Le vol du déjeuner","Plonge sous la mouette, près des poissons à gauche du toboggan.","Un ami peut rebondir sur le tremplin pendant que la pieuvre sort de l’eau.",(f,a)=>{
    const {t,age,act}=f,u=a.loop(t/14);
    for(const v of f.changed){
      if(v.b.swim&&abs(v.x-603)<103&&(v.dive||v.down)&&u>.32&&u<.91)act(v.p,4);
      if(v.b.bounced!==v.old.bounce&&abs(v.x-800)<35&&age("solo")<5&&v.p!==f.actor("solo"))act(v.p,5,f.actor("solo"));
    }
    if(f.quiet)return;
    const x=185+980*u,y=384-226*sin(u*PI)+8*cos(t*3);
    a.local(x,y,.1*sin(t*3),1.2,()=>{
      a.path("M-20-4-34-9-29 2Q-8 19 15 7L22-2Q21-18 6-10Q2-8 2-1Z","#fffefa");
      a.path("M18-7 33-4 19 0Z",a.gold);a.dot(14,-7,2.2,a.ink);
      a.local(-3,0,.53*sin(t*7),1,()=>a.path("M-13 1Q-27-13-22-26Q-11-23 6-4Q3 6-13 1Z","#d2e7fb"));
      if(a.winter)a.hat(10,-10,.55,a.rose);
      snack(a,25,11,.2*sin(t*5),.64);
    });
    const duo=age("duo"),solo=age("solo"),v=clamp((u-.35)*6);
    if(duo<2.8){
      const k=a.smooth(duo/2.5);
      a.oval(620,551,90*k,18*k,null,3,"#aeffff");
      a.local(603-374*k,537-242*sin(k*PI)-91*k,k*10,1,()=>a.line(0,-12,0,12,6,a.gold));
    }else if(u>.35&&u<.91){
      const X=555+48*v,Y=192+361*v*v;
      a.line(X,Y,X+19,Y-7,6,a.gold);
      for(let i=-1;i<2;i++)a.fish(619+i*54+sin(t*3)*25,579+i*18,.6,i<0?-1:1);
    }
    if(solo<5){
      const k=sin(solo*PI/5);
      a.local(635,607-69*k,.1*sin(t*7),k,()=>{
        for(let i=-2;i<=2;i++)a.line(i*6,7,i*14,18+sin(t*8+i)*6,7,"#ff748e");
        a.oval(0,0,22,19,"#ee6388",2);
        for(let i of [-1,1]){a.dot(i*8,-3,6,"white",1.3);a.dot(i*8-2,-2,3,a.ink)}
      });
      const X=716-48*solo;
      a.dot(X-17,581,7,"#9fda68",1.8);a.oval(X,579,16,10,"#498468",2);a.dot(X-19,580,1,a.ink);
    }
  },true);

  register("oasis","Le mirage affamé","Entre dans le bassin entre les palmiers et plonge sous le reflet.","Nagez l’un vers l’autre sous les palmes.",(f,a)=>{
    for(const v of f.changed){
      if(!v.b.swim||v.x<493||v.x>930)continue;
      if(v.dive||v.down)f.act(v.p,3);
      const q=f.other(v.p,b=>b.swim&&abs(b.x-v.x)<175&&b.vx*v.b.vx< -150);
      if(q)f.act(v.p,6,q);
    }
    if(f.quiet)return;
    const X=707+125*sin(f.t*.63),rise=f.age("solo"),d=f.age("duo");
    a.c.save();
    a.c.globalAlpha=.72*(rise<3?abs(cos(rise*PI/3)):1);
    for(const x of d<6?[X,1414-X]:[X]){
      a.local(x,566,0,1,()=>{
        a.c.scale(1,-.72);snack(a,0,0,.1*sin(f.t*3),1.6);
      });
      for(let i=0;i<5;i++){
        const w=17+sin(f.t*3+i)*8+i*7;
        a.line(x-w,550+i*10,x+w,550+i*10,2.5,i%2?a.cyan:a.cream);
      }
    }
    a.c.restore();
    for(let i=0;i<3;i++){
      const x=507+35*i,y=532+3*sin(f.t*3+i);
      a.oval(x,y,15,7,"#65af4a",1.5);
      for(const side of [-1,1]){
        a.dot(x+side*7,y-6,5,"#f9ffc9",1.6);
        a.dot(x+side*7+(d<5&&i===2?-2:2),y-6+sin(f.t-i),2.5,a.ink);
      }
      if(a.winter)a.gleam(x+3,y-12-9*abs(sin(f.t+i)),3);
    }
  },true);

  register("erg","La caravane minuscule","Cours vers la boule du scarabée ou regarde-la monter de loin.","Encadrez la boule sur les deux versants pour faire monter le scarabée.",(f,a)=>{
    const {t,map,age}=f,x=510+136*sin(t*.42);
    const floor=X=>map.sceneFloor?.(X)??544;
    for(const v of f.changed){
      if(!v.b.ground)continue;
      const dx=x-v.x;
      if((abs(dx)<150&&v.b.vx*Math.sign(dx)>100)||(abs(dx)>180&&v.still>6&&sin(t*.42)>.92))f.act(v.p,7);
      if(abs(dx)<156){
        const q=f.other(v.p,b=>b.ground&&abs(b.x-x)<156&&(b.x-x)*dx>0);
        if(q)f.act(v.p,6,q);
      }
    }
    if(f.quiet)return;
    const duo=age("duo"),solo=age("solo"),sign=cos(t*.42)<0?-1:1;
    const X=x+(duo<6?64*sin(duo*PI):solo<4?85*sin(solo*PI/4)*sign:0),y=floor(X)-19;
    const fox=X-78*sign;
    a.smallFox(fox,floor(fox),.85,sign,1);
    a.local(X,y,X/19,1,()=>{
      a.dot(0,0,19,a.winter?"#ffe09b":"#cd7238",2.5);
      a.path("M-10-7Q4-18 9-5T-3 6Q-7-4 1-4",null,2,"#88452e");
    });
    a.local(X-(duo<6?0:30*sign),duo<6?y-27:floor(X-30*sign)-9,0,1,()=>{
      for(let i=-1;i<=1;i++)a.line(i*6,0,i*7+sin(t*12)*3,8,2);
      a.oval(0,0,11,7,"#37828d",2);a.dot(sign*9,-3,4,a.ink);a.dot(sign*10,-4,1.8,a.cream);
      if(a.winter)a.hat(0,-6,.43,a.rose);
    });
  },true);

  register("sahara","Le panneau qui voyage","Remonte le vent sur la dune, vers la droite.","Rejoignez ensemble la pancarte qui glisse dans le sable.",(f,a)=>{
    const {map,t,age}=f,x=740+144*sin(t*.27),floor=X=>map.sceneFloor?.(X)??525;
    const wind=map.wind?.(x,floor(x)-12,t)??-1;
    f.d.walk??=new WeakMap();
    for(const v of f.changed){
      const dx=v.x-v.old.x;
      const dist=v.b.ground&&dx>0&&dx<60&&wind<0?(f.d.walk.get(v.p)||0)+dx:0;
      f.d.walk.set(v.p,dist);
      if(dist>70)f.act(v.p,7);
      if(abs(v.x-x)<110&&v.b.ground){
        const q=f.other(v.p,b=>abs(b.x-x)<110&&b.ground);
        if(q)f.act(v.p,7,q);
      }
    }
    if(f.quiet)return;
    const duo=age("duo"),n=duo<6?sin(PI*duo/6):0,X=x-164*n;
    for(let i=0;i<(age("solo")<6?17:8);i++){
      const px=924-31*i;
      a.oval(px,floor(px)-5+i%2*4,9,3.8,"#8d452789",0,a.ink,.16);
    }
    a.local(X,floor(X)-90*n,-.14+.09*sin(t*3)-.35*n,1,()=>{
      a.line(0,1,0,-84,6,a.brown);
      a.c.scale(cos(n*PI),1);
      a.path("M-48-66-31-83H42V-49H-31Z","#c78648");
      a.path("M-29-66H23M-14-75-29-66-14-58",null,4,a.cream);
      if(a.winter)a.path("M-38-76L-31-84H43L43-78Q22-72 1-78Z","#fff4d8",1);
    });
    if(wind<0)a.trail(X,floor(X),8,"#fddb84");
  },true);
})();
