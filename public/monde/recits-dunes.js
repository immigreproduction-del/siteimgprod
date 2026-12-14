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

  function shell(a,x,y,r,s){
    a.local(x,y,r,s,()=>{
      a.path("M-18 2Q-22-9-13-12Q-10-19-3-15Q3-21 8-14Q17-17 19-9Q24-6 18 2L5 12H-5Z",
        a.winter?"#a5e1e2":"#ff9b85",1.9);
      a.path("M-14-6-4 7M-6-11-2 7M4-12 0 7M13-7 3 7",null,1.3,a.cream);
    });
  }

  function frite(a,x,y,angle,size){
    a.local(x,y,angle,size,()=>{
      a.path("M-16-3-13-6H16V4H-16Z",a.gold,1.4);
      a.line(-12,-2,12,-2,1.2,a.cream);
    });
  }
  register("plage","Le vol du déjeuner","Plonge sous la mouette, près des poissons à gauche du toboggan.","Un ami peut rebondir sur le tremplin pendant que la pieuvre sort de l’eau.",(f,a)=>{
    const {t,age,act}=f,u=a.loop(t/14);
    for(const v of f.changed){
      if(v.b.swim&&abs(v.x-603)<103&&(v.dive||v.down)&&u>.32&&u<.91)act(v.p,4);
      if(v.b.bounced!==v.old.bounce&&abs(v.x-800)<35&&age("solo")<5&&v.p!==f.actor("solo"))act(v.p,5,f.actor("solo"));
    }
    const phase=f.quiet?0:t,flight=f.quiet?.46:u;
    const perch=a.winter&&!f.quiet?a.smooth(1-abs(flight-.26)/.095):0;
    const x=(185+980*flight)*(1-perch)+528*perch;
    const y=(366-191*sin(flight*PI)+8*cos(phase*3))*(1-perch)+429*perch;
    const surf=f.map.waters?.[0]??{y:550,x2:1074};
    for(let i=0;i<7;i++){
      const v=a.loop(phase*.17+i/7),px=603+344*v,py=surf.y+12+i%3*26+4*sin(phase*2+i);
      a.oval(px,py,12+11*v,2.4,null,1.4,a.winter?"#b6e0f9b0":"#a1f3ebd0");
    }
    for(let i=0;i<6;i++){
      const turn=sin(phase*1.6+i*.22);
      a.local(605+i*60+17*turn,surf.y+18+i%3*22,turn*.11,.69+i%2*.14,()=>{
        a.c.globalAlpha=a.winter?.81:.72;
        a.c.scale(turn>=0?1:-1,1);
        const body=a.winter?"#70cce5":"#39bcae";
        a.path("M-12 0-28-12-24 0-27 12Z",a.winter?"#a3d8e6":a.gold,1.6);
        a.oval(1,0,18,10,body,1.7);
        a.path("M-10-6Q-8-16 5-7M-9-5-6 4",null,2,a.cream);
        a.dot(10,-2,3.8,a.cream,1);a.dot(12,-2,1.7,a.ink);
      });
    }
    for(const [i,sx] of [254,313,365].entries())shell(a,sx,537-i*4,-.21+i*.25,.82);
    if(x>593&&x<surf.x2-28)
      a.oval(x+20,surf.y+2,22,4,a.winter?"#dcecff50":"#ecf7d542",1.2,"#dff5fe80");
    a.local(x,y,.1*sin(phase*3),1.65,()=>{
      a.path("M-20-4-34-9-29 2Q-8 19 15 7L22-2Q21-18 6-10Q2-8 2-1Z","#fffefa");
      a.path("M18-7 33-4 19 0Z",a.gold);a.dot(14,-7,2.2,a.ink);
      a.local(-3,0,.53*sin(phase*7),1,()=>{
        a.path("M-13 1Q-33-16-28-33Q-18-28-16-19Q-13-21-9-15L6-4Q3 6-13 1Z","#d2e7fb");
        a.path("M-27-29-19-20M-24-20-13-11M-16-13-8-7",null,1.6,"#8299b6");
      });
      if(a.winter){
        a.hat(10,-10,.55,a.rose);
        a.path("M1 0Q15 4 20-1L22 4Q13 11 1 4L-9 12-10 7Z","#4ab69c",1);
      }
      snack(a,25,11,.2*sin(phase*5),.64);
    });
    if(f.quiet)return;
    const duo=age("duo"),solo=age("solo"),v=clamp((u-.35)*6);
    if(duo<2.8){
      const k=a.smooth(duo/2.5);
      a.oval(620,551,90*k,18*k,null,3,"#aeffff");
      frite(a,603-374*k,537-242*sin(k*PI)-91*k,k*10,1.1);
    }else if(u>.35&&u<.91){
      const X=555+48*v,Y=192+361*v*v;
      frite(a,X,Y,t*2,.76);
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
    const phase=f.quiet?0:f.t;
    const X=707+106*sin(phase*.63),rise=f.age("solo"),d=f.age("duo");
    for(let i=0;i<4;i++){
      const x=581+90*i, y=557+11*(i%2);
      a.oval(x,y,33+5*sin(phase*1.55+i),4,null,1.4,a.winter?"#b5fbeaa0":"#f3ffe597");
    }
    if(a.winter)for(let i=0;i<6;i++){
      const v=f.quiet?.46:a.loop(phase*.52+i/6),x=553+i*61+5*sin(phase*1.8+i);
      a.local(x,476+58*v,0,1,()=>{
        a.c.globalAlpha=clamp((1-v)*1.6);
        a.gleam(0,0,5-2*v);
      });
    }
    a.c.save();
    a.c.globalAlpha=.72*(rise<3?abs(cos(rise*PI/3)):1);
    for(const x of d<6?[X,1414-X]:[X]){
      a.local(x,566,0,1,()=>{
        a.c.scale(1,-.45);
        a.oval(0,8,66,33,a.winter?"#81f1de78":"#ffcf6f68",2,"#c4f6e1");
        snack(a,0,0,.1*sin(phase*3),2.15);
      });
      for(let i=0;i<5;i++){
        const w=17+sin(phase*3+i)*8+i*7;
        a.line(x-w,550+i*8,x+w,550+i*8,2.5,i%2?a.cyan:a.cream);
      }
    }
    a.c.restore();
    for(let i=0;i<3;i++){
      const x=514+39*i,y=532+3*sin(phase*3+i);
      a.oval(x,y+3,19,4,null,1.4,"#cbfae065");
      a.oval(x,y,15,7,"#65af4a",1.5);
      for(const side of [-1,1]){
        a.dot(x+side*7,y-6,5,"#f9ffc9",1.6);
        a.dot(x+side*7+(d<5&&i===2?-2:2)*Math.sign(X-x),y-6+sin(phase-i),2.5,a.ink);
      }
      if(a.winter){
        const bubble=a.loop(phase*.46+i*.19);
        a.oval(x+3+6*bubble,y-12-23*bubble,3.8,3.8,null,1.4,"#b8f5e1");
      }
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
    const phase=f.quiet?0:t,duo=age("duo"),solo=age("solo"),sign=cos(phase*.42)<0?-1:1;
    const X=(f.quiet?510:x)+(duo<6?64*sin(duo*PI):solo<4?85*sin(solo*PI/4)*sign:0),y=floor(X)-29;
    for(let j=1;j<=9;j++){
      const px=X-(23+j*16)*sign,py=floor(px);
      a.oval(px,py-4+j%2*4,5+j*.35,2.2,a.winter?"#ead8bdab":"#8c4c335e",0,a.ink,.14*sign);
    }
    const fox=X-115*sign;
    if(f.quiet)a.local(fox,floor(fox),0,1.21,()=>{
      a.path("M-12-9Q-25-5-34-22Q-23-15-16-18L-7-13Z","#e08747");
      a.oval(-5,-10,17,9,"#f2a159",1.8);
      a.path("M-5-18-11-40 4-32 16-31 26-40 24-19Q19-5 9-10Z","#f2a159");
      a.path("M-4-20Q4-24 10-15Q18-22 24-20Q19-7 9-10Z",a.cream,0);
      for(const x of [6,17])a.dot(x,-23,2,a.ink);
      a.dot(12,-16,2.4,a.ink);
      if(a.winter)a.line(2,-12,20,-11,4,a.rose);
    });
    else a.smallFox(fox,floor(fox),1.21,sign,.83);
    a.local(X,y,X/28,1,()=>{
      a.dot(0,0,28,a.winter?"#b04b58":"#cb763e",2.6);
      a.path("M-17-10Q4-23 15-10T1 14Q-15 17-11 0Q-7-7 2-5",null,2.8,a.winter?a.gold:"#88452e");
      a.path("M-19-13Q-13-21-7-21",null,2,"#f9cb8b");
      if(a.winter){
        a.path("M-24 0Q-2-9 24 0Q15 9-5 8Q-15 7-24 4Z","#eed895",1.1);
        a.path("M0 0-3-9Q-19-15-16-5Q-10 1 0 0Q11 2 17-4Q20-13 5-10Z","#489f80",1.3);
      }
    });
    a.local(X-(duo<6?0:43*sign),duo<6?y-38:floor(X-43*sign)-13,0,1.35,()=>{
      for(let i=-1;i<=1;i++)a.line(i*6,0,i*7+sin(phase*12)*3,8,2);
      a.oval(0,0,11,7,"#37828d",2);a.dot(sign*9,-3,4,a.ink);a.dot(sign*10,-4,1.8,a.cream);
      a.path("M-6-1Q1-8 7-2",null,1.2,a.cyan);
      if(a.winter)a.hat(0,-6,.43,a.rose);
    });
  },true);

  // Une halte sous le vent sur la crête de gauche. Les piquets suivent la pente.
  function bivouac(f,a,wind){
    const {c,local,oval,path,line,halo,gleam,dot,ink,gold,cream,rose,cyan,winter}=a;
    const t=f.quiet?0:f.t;
    const cloth=winter?"#21665f":"#904163",sun=winter?"#c44343":"#eb6958";
    const blowing=f.quiet?.25:Math.min(1,abs(wind)*.005);
    local(279,311,0,1,()=>{
      oval(-17,5,121,11,"#602a4355",0,ink,-.16);
      path("M-113 19L-74-53L5-95L58-41L67 2Z","#653555",2.4);
      path("M-88 12L4-81L61-1Z","#301f3e",2);
      path("M-113 19L-81-46L-40-54L-84 14Z",cloth);
      path("M-67 13L-44-44L-15-51L-28 7Z",sun);
      path("M48-44L67 2L38 0L22-52Z",cloth);
      line(-72,-46,-80,15,4,ink);line(57,-44,67,2,4,ink);
      line(5,-93,5,-125,4,ink);
      local(5,-119,-.09+sin(t*6)*.06,.96,()=>{
        c.scale(1+blowing*.13,1);
        path("M0-4Q-24 5-44-4L-35 6L-53 14Q-23 23 0 12Z",sun);
        line(-9,2,-9,11,3,gold);gleam(-23,7,5);
      });
      dot(5,-126,4.6,gold,1.8);
      path("M-108-38Q-23-61 5-99Q29-67 83-42Q26-30-108-38Z",sun,2.7);
      path("M-84-39Q-12-63 5-96Q-11-59-42-37ZM5-96Q12-61 34-37L61-40Q21-63 5-96Z",cream,1.5);
      path("M-108-39Q-13-34 83-42L80-32Q65-21 51-32Q36-20 21-31Q6-19-9-30Q-24-19-39-31Q-54-20-69-32Q-84-22-101-30Z",cloth);
      path("M-106-38Q-10-33 81-41",null,3,gold);
      const lantern=(x,y,k)=>local(x,y,.18+.18*blowing*sin(t*4+x),k,()=>{
        line(0,0,0,14,2,ink);
        path("M-8 19L0 10L8 19L7 35L0 42L-7 35Z",gold,2);
        path("M-5 20H5L4 33L0 37L-4 33Z",cream,1);
        halo(0,26,34+sin(5*t)*3,"#ffd254b8");
      });
      lantern(-61,-33,.84);lantern(47,-34,.7);
      if(winter)for(let k=0;k<11;k++){
        const x=-89+k*15,y=-33-k*.2;
        dot(x,y,3.8,[gold,cyan,rose][k%3],1);
        halo(x,y,12,"#ffc58da5");
      }
      a.runner(7,-1,.78,-1,winter?rose:cyan,()=>a.mug(18,-12,.72),0);
      path("M-80 12L33-3L41 6L-87 26Z",sun,2);
      for(let j=0;j<7;j++){
        const x=-70+j*15;
        local(x,17-j*2.35,-.15,.85,()=>path("M-7 0L0-4L7 0L0 4Z",j%2?gold:cream,1));
      }
      if(winter)for(let i=0;i<3;i++){
        local(67+i*16,-i%2*4,0,.8,()=>{
          path("M-11-20H11V0H-11Z",i===1?cyan:rose);
          line(0,-24,0,-1,4,cream);line(-11,-17,11,-17,3,gold);
        });
      }
      if(!f.quiet&&a.quality)for(let i=0;i<3;i++){
        const u=a.loop(t*.38+i/3);
        oval(-28-24*u,-25*u,8*u+1,5*u+1,"rgba(255,235,172,"+.4*(1-u)+")");
      }
    });
  }

  register("sahara","Le panneau qui voyage","Remonte le vent sur la dune, vers la droite.","Rejoignez ensemble la pancarte qui glisse dans le sable.",(f,a)=>{
    const {map,t,age}=f,x=f.quiet?973:973+98*sin(t*.27),floor=X=>map.sceneFloor?.(X)??525;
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
    bivouac(f,a,wind);
    const phase=f.quiet?0:t,duo=age("duo"),n=duo<6?sin(PI*duo/6):0,X=x-54*n;
    const windward=Math.sign(wind)||-1;
    for(let i=0;i<(age("solo")<6?25:18);i++){
      const px=1140-34*i,py=floor(px)-14+i%2*8;
      a.oval(px,py,11,4.6,a.winter?"#784e6baf":"#8d452789",0,a.ink,.24);
      for(let j=0;j<3;j++)a.dot(px-10+j*3,py-4-j,1.8,a.winter?"#815b77":"#a65d3b");
    }
    for(let i=0;i<7;i++){
      const v=f.quiet?.44:a.loop(phase*(.12+Math.min(.2,abs(wind)*.1))+i*.127);
      const px=289+i*103+85*v*windward,py=floor(px)-36-i%3*12;
      a.oval(px,py,12+21*v,1.3,null,1.6,a.winter?"#e9bdab79":"#fada878d",-.09);
    }
    a.local(X,floor(X)-90*n,-.14+.09*sin(phase*3)-.35*n,1.36,()=>{
      a.line(0,1,0,-84,6,a.brown);
      a.c.scale(cos(n*PI),1);
      a.path("M-51-66-32-86H46L42-47H-33Z",a.winter?"#87627b":"#c78648",2.6);
      a.path("M-42-66-28-79H37M-28-54H36",null,1.6,a.winter?"#f2c5bd":"#eead63");
      a.path("M-29-66H23M-14-75-29-66-14-58",null,4,a.cream);
      a.dot(33,-67,3,a.ink);
      if(a.winter){
        a.path("M-40-77-32-87H46L43-80Q23-72 2-79Q-19-73-40-77Z","#fff4d8",1);
        a.path("M-4-44H9L7-34-4-35Z","#cb4766",1);
      }
    });
    if(!f.quiet&&wind<0)a.trail(X,floor(X),8,a.winter?"#ecc8ad":"#fddb84");
  },true);
})();
