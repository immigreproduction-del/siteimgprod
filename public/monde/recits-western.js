// western · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const sceneTime=f=>f.quiet?0:f.elapsed;

  function waterGauge(f,a){
    const t=sceneTime(f),pumping=f.age("solo")<5;
    a.local(819,335,0,1,()=>{
      a.path("M-12-47V-61H12V-47M-14 40V55H14V40",a.winter?"#ac7965":"#a36848",2.5);
      a.oval(0,0,47,45,"#58382f",3);
      a.oval(0,0,41,38,"#bb835a",2);
      a.oval(0,0,35,32,a.winter?"#fbe0bc":"#e7d6a4",2);
      for(let i=0;i<9;i++){
        const n=-PI+i*PI/8;
        a.line(26*cos(n),25*sin(n),30*cos(n),29*sin(n),2,"#735044");
      }
      const needle=-1.9+.38*sin(t*4.5)*(pumping?1:.32)+(pumping?.7:0);
      a.line(0,1,24*cos(needle),24*sin(needle),4,a.winter?"#a83946":"#426e76");
      a.dot(0,1,5.5,"#5a3f3c",1);
      if(a.winter){
        a.path("M-13 12H10L8 22H-9ZM10 15H15Q19 16 15 20H9","#ab4f50",1.3);
        a.oval(-1,12,11.5,2,"#744530",1);
      }else a.path("M0 10Q11 19 6 25Q0 30-7 25Q-12 20 0 10Z","#5da0a8",1.4);
    });
    if(a.winter&&!f.quiet)for(let i=0;i<3;i++){
      const p=a.loop(t*.38+i/3);
      a.oval(848+6*sin(PI*p+i)+16*p,303-44*p,3+6*p,3+5*p,
        "rgba(255,235,194,"+(.48*(1-p))+")");
    }
  }

  function saloonAwning(f,a){
    const t=sceneTime(f);
    const open=f.age("solo")<5;
    a.local(643,488,0,1,()=>{
      a.path("M-106-7-95-33H92L106-7 102 8H-101Z",a.winter?"#4a6359":"#814c38",3);
      for(let i=0;i<8;i++)a.local(-91+i*26,-7,0,1,()=>{
        const lift=f.quiet?0:(open?3:1.3)*sin(t*3.4+i*.7);
        a.path("M-12 0H13V17Q1 23-12 17Z",
          a.winter?(i%2?"#b65b53":"#4e8d70"):(i%2?"#d09262":"#9d573c"),1.4);
        if(a.winter)a.dot(2,15+lift,2.7,"#ffdd8e");
        else a.line(-9,13+lift,10,13+lift,1.3,"#dfb47b");
      });
      a.path("M-99-31H98",null,3,a.winter?"#eacfa4":"#e7ba78");
    });
  }

  function melodyFigure(f,a){
    const t=sceneTime(f),score=f.age("solo")<18;
    // Boîte à musique accrochée dans la partie haute du mur.
    a.local(938,222,0,1,()=>{
      a.path("M-39-21Q0-60 39-21V42H-39Z","#482d34",3);
      a.path("M-32-19Q0-50 32-19V35H-32Z",a.winter?"#40685f":"#884931",1.6,"#d4a972");
      a.oval(0,3,23,23,a.winter?"#a9834e":"#c88a4d",2);
      for(let i=0;i<8;i++){
        const p=t*(score?1.8:.37)+i*PI/4;
        a.dot(17*cos(p),3+17*sin(p),2.6,a.winter?["#fbd575","#c94d5e","#aad6a0"][i%3]:"#ffde9e");
      }
      if(a.winter){
        a.path("M0-12Q-15-9-9 4L-13 12H13L9 4Q15-9 0-12Z","#ffcb7a",1.8);
        a.dot(0,14,3,"#dc9550",1);
      }else a.path("M-9 5Q-11 0-4 0V-12L10-16V1Q10 5 5 6Q0 6 1 2Q2-1 6-1V-10L0-8V5Q-2 10-7 9Z","#f8ce83",1.2);
      a.path("M-25 29H25",null,2,"#e8bc78");
    });
    if(f.quiet)return;
    for(let i=0;i<4;i++){
      const p=a.loop(t*(score?.29:.12)+i*.25);
      const x=946-162*p,y=203-47*p+8*sin(i+6*p);
      a.c.save();a.c.globalAlpha=sin(p*PI)*.74;
      if(a.winter){
        a.oval(x,y,5,7,null,2,"#ffd78d",.21);
        a.gleam(x-3,y-3,3);
      }else a.music(x,y,.6+.24*p);
      a.c.restore();
    }
  }

  function evidenceBoard(f,a){
    const t=sceneTime(f);
    const u=f.age("solo"),v=f.age("duo");
    a.local(232,542,0,1,()=>{
      a.path("M-81-36H92L99 19 91 45H-83Z","#583929",3);
      a.path("M-76-30H86L90 35H-74Z",a.winter?"#5d6554":"#8d6250",1.4,"#bf9060");
      for(let i=0;i<3;i++)a.local(-54+47*i,-2,(i-1)*.14*sin(t+1)+.08*i,1,()=>{
        a.path("M-19-20H19V18L13 23H-19Z",a.winter?"#f2d4aa":"#f0c796",1.3);
        a.dot(0,-16,2,"#954a39");
        if(i===1){
          if(a.winter)a.hat(0,3,.54,"#a44050");
          else a.cap(0,3,0,.48);
        }else if(i===0){
          a.line(-12,-4,12,-4,1.5,"#886753");a.line(-12,1,8,1,1.5,"#886753");
          a.line(-12,6,2,6,1.5,"#886753");
        }else{
          a.oval(0,3,8,9,"#ae7460",1);
          a.path("M-10 5Q-4 0 0 6Q5 0 10 5Q6 13 0 9Q-6 13-10 5Z","#442e38",0);
        }
      });
      const x=f.quiet?38:u<6?-54+91*a.smooth(u/3):38+11*sin(t*.71);
      const angle=v<6?-1.27:.54;
      a.local(x,2,angle,1,()=>{
        a.path("M4 13H11L15 34Q12 42 5 38Z","#c78659",2);
        a.oval(0,0,18,16,"#a8cdd34d",4,"#4f3d41");
        a.oval(0,0,16,14,null,1.5,"#e9b780");
        a.line(-7,-8,-2,-10,2,"#eeece0");
      });
    });
  }

  function signalMast(f,a,active){
    const t=sceneTime(f);
    const angle=(active&&!f.quiet?-.7:.14)+.13*sin(t*.9);
    a.local(963,305,0,1,()=>{
      a.path("M-7-104H5L9 33H-9Z","#71493f",2.5);
      a.path("M-3-100H1V27H-3Z","#c89069",0);
      a.oval(-2,-98,11,11,"#705261",2);
      a.local(0,-83,angle,1,()=>{
        a.path("M-4-10H67L81 0 67 11H-4Z",a.winter?"#a44b57":"#ad513d",2.6);
        a.path("M12-9H21V10H12Z",a.winter?"#f1deb0":"#edd193",0);
        if(a.winter)a.gleam(65,0,6);
        else a.oval(62,0,6,6,"#e2ab63",1.5);
      });
      a.line(-6,-56,-29,-56,3,"#784c48");
      a.path("M-32-55H-24V-49L-20-44V-30H-36V-44L-32-49Z",
        active?"#ffe09b":a.winter?"#ffbb6c":"#a0867c",2);
      if(a.winter)a.path("M-11-106Q0-113 9-106L8-101H-11Z","#e2e8e4",1.2);
    });
  }
  register("armadillo","La consultation du docteur","Bois au robinet de la citerne et surveille le verre de Sky James.","Un joueur attend sur un banc pendant que l’autre boit à la citerne.",(f,a)=>{
    for(const e of f.events)if(e.key==="eau")f.act(e.actor,4);
    if(f.age("solo")<5){
      const p=f.actor("solo"),q=f.other(p,b=>b.sit&&b.x<686&&b.y<500);
      if(q)f.act(p,6,q);
    }
    waterGauge(f,a);
    if(f.quiet)return;
    const {t,age}=f,u=age("solo"),k=age("duo"),x=707+78*sin(t*.58),y=542;
    a.runner(x,y,1,1,"#98c7d6",()=>{
      a.mug(24,-20,1.3);
      a.path("M-12-40Q-10-62 7-57Q22-54 15-39Z",a.cream);
      a.line(3,-54,3,-44,3,a.rose);a.line(-2,-49,8,-49,3,a.rose);
      a.path("M-10-33Q-18-8-4-11Q4-11-2-26",null,2);
    });
    if(u<5){
      for(let i=0;i<24;i++){
        const d=clamp((u-i*.08)*.55);
        if(d>0&&d<1)a.dot(895+(x+24-895)*d,416+97*d-110*sin(d*PI)+3*sin(i),3.7,a.winter?"#984936":a.cyan,1);
      }
      if(u>2&&a.winter)for(let i=0;i<3;i++)a.oval(x+21+sin(t*3+i)*6,510-i*9,5+i,6,"#fff2dc99");
    }
    if(k<4)for(const d of [1,-1]){
      const v=a.smooth(k/3);
      a.local(603+d*(289-578*v),398-84*sin(v*PI),.12*d,1,()=>{
        a.path("M-14-14H14V14H-14Z",a.cream);
        for(let i=0;i<(d>0?1:2);i++)a.line(4*i-2,-7,4*i-2,7,2);
      });
    }
  },true);

  register("armaville","Le courant d’air","Frôle les battants du Saloon depuis le porche.","Un ami peut renvoyer le chapeau depuis le balcon.",(f,a)=>{
    for(const e of f.events)if(e.key==="porte")f.act(e.actor,4);
    if(f.age("solo")<5){
      const p=f.actor("solo"),q=f.other(p,b=>b.x>313&&b.x<900&&abs(b.y-382)<29&&b.ground);
      if(q)f.act(p,6,q);
    }
    saloonAwning(f,a);
    if(f.quiet)return;
    const {t,age}=f,u=age("solo"),v=age("duo"),k=a.loop(t/12);
    let x=220+681*k,y=605-abs(sin(k*PI*3))*141;
    if(v<5){
      const s=a.smooth(v/4);
      x=643+291*s;y=348+246*s-105*abs(sin(PI*s*2));
      a.runner(948,609,.98,-1,"#ad7251",()=>a.cap(0,-38,-.1,.78));
    }else if(u<5){
      const s=a.smooth(u/3);
      x=648+54*sin(u*6)*(1-s);y=527-185*s+16*cos(u*6);
    }else if(a.winter&&k>.69&&k<.96){
      const tree=window.WorldNoel?.cactuses?.()[0];
      if(tree){
        // Le chapeau s’arrête sur la branche avant de reprendre sa course.
        const catchAmount=a.smooth((k-.69)/.08)*a.smooth((.96-k)/.07);
        x+=(tree.x+tree.h*.27-x)*catchAmount;
        y+=(tree.y-tree.h*.58-y)*catchAmount;
      }
    }
    a.shadow(x,612,24);
    a.cap(x,y,(u<5?u:k*3)*PI*2,1.08);
    if(a.winter)a.hat(x+6,y-9,.56,a.rose);
    a.trail(x,y,6,a.winter?"#fff1c1":"#edbd7d");
  },true);

  register("saloon","La dernière mesure","Quand le tabouret se libère, joue un air au piano.","Deux convives peuvent trinquer pendant l’air d’un troisième, ou l’un peut lever son verre avec le pianiste.",(f,a)=>{
    f.d.glasses??=new WeakMap();
    for(const e of f.events)if(e.key==="piano"&&f.act(e.actor,3))f.d.tune=e.value%3;
    for(const p of f.people){
      if(p.tchin&&p.tchin!==f.d.glasses.get(p)&&f.age("solo")<18&&p!==f.actor("solo"))f.act(f.actor("solo"),5,p);
      f.d.glasses.set(p,p.tchin);
    }
    melodyFigure(f,a);
    if(f.quiet)return;
    const {age,t}=f,playing=age("solo")<18,cheers=age("duo")<5;
    const x=cheers?671:652+215*sin(t*.43),y=cheers?490:622;
    a.runner(x,y,cheers?.77:1,cos(t*.43)>0?1:-1,"#d68855",()=>{
      a.cap(0,-41,-.09,.77);a.line(-24,-21,28,-21,4);
      for(const i of [-1,1])a.mug(13*i,-24-(cheers?22:0),.85);
    },cheers?0:1);
    if(playing){
      for(let i=0;i<5;i++){
        const k=a.loop(t*.41+i*.2);
        a.music(132+213*k,415-92*k+17*sin(i+f.d.tune*2+t*3),.82);
      }
      a.local(323,538,.35*sin(t*4),1,()=>{
        a.path("M-11-15H11V15H-11Z",a.cream);
        if(a.winter)a.gleam(0,0,9);else a.path("M0-10L7 0 0 10-7 0Z",a.rose,1);
      });
    }
  },true);

  register("sherif","L’affaire du portrait","Examine une lettre sur le bureau du shérif.","Lis un avis de recherche pendant qu’un autre joueur pose dans la cellule.",(f,a)=>{
    for(const e of f.events){
      if(e.key==="lettre")f.act(e.actor);
      if(e.key==="portrait"&&e.value)f.act(e.actor,5,e.value);
    }
    evidenceBoard(f,a);
    if(f.quiet)return;
    const {age,t}=f,v=age("duo"),u=age("solo"),k=a.loop(t/13);
    if(u<6)for(let i=0;i<16;i++){
      const z=i/16;
      if(z*3<u)a.oval(260+z*783,421-116*z-75*sin(z*PI),4+i%3,3,"#321c39b0",0,a.ink,-.5);
    }
    const spin=v<6?a.smooth(v/2)*PI:.15*sin(t*2);
    a.local(1025-68*sin(k*PI),281-25*sin(k*PI),spin,.9,()=>{
      a.path("M-34-44L30-46 36 33 8 43-33 40Z","#ffdda1");
      a.oval(0,1,20,23,"#ca976c",2);
      for(let i of [-1,1]){
        a.dot(i*7,-1,3,a.ink);
        a.oval(i*9,10,12,5,a.ink,0,a.ink,i*.36);
      }
      if(a.winter)a.hat(0,-14,1.26,a.rose);else a.cap(0,-15,0,.92);
      a.line(-17,28,17,28,3,a.brown);
    });
  },true);

  register("armagare","Le télégramme en retard","De jour, approche-toi du télégraphe à la fenêtre et demande le message.","Consultez le tableau et la fenêtre à deux, à moins de six secondes d’intervalle.",(f,a)=>{
    for(const e of f.events){
      const other=e.key==="morse"?"tableau":"morse";
      if(e.key==="morse")f.act(e.actor,3);
      if(f.age(other)<6&&f.actor(other)!==e.actor)f.act(e.actor,6,f.actor(other));
      f.mark(e.key,e.actor);
    }
    const train=window.KafLine?.nearest("armagare",f.t);
    const remaining=train?train.at-f.t:Infinity;
    const duo=f.age("duo"),read=f.age("solo"),active=duo<6||read<6||abs(remaining)<22;
    signalMast(f,a,active);
    if(f.quiet)return;
    const k=duo<6?1-a.smooth(duo/5):active?.5+.5*cos(f.t*1.1):.16+.1*sin(f.t);
    const end=308+460*k;
    for(let i=0;i<24;i++){
      const x=308+i*(end-308)/24,y=410+i*4+10*sin(i*.72-f.t*5);
      const xx=x+(end-308)/24,yy=414+i*4+10*sin((i+1)*.72-f.t*5);
      a.line(x,y,xx,yy,11,a.ink);a.line(x,y,xx,yy,8,a.cream);
      a.line(x,y,x+(xx-x)*.5,y+(yy-y)*.5,2,i%3?a.brown:a.rose);
    }
    if(active){
      a.runner(end+28,542,.9,duo<6?-1:1,"#b983ce",()=>a.envelope(20,-20,.2,.67));
      if(a.winter)a.hat(end+28,504,.72,a.rose);
      if(read<6&&remaining<0)a.flag(end+44,504,.7,1);
    }
  },true);
})();
