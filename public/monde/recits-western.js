// western · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  register("armadillo","La consultation du docteur","Bois au robinet de la citerne et surveille le verre de Sky James.","Un joueur attend sur un banc pendant que l’autre boit à la citerne.",(f,a)=>{
    for(const e of f.events)if(e.key==="eau")f.act(e.actor,4);
    if(f.age("solo")<5){
      const p=f.actor("solo"),q=f.other(p,b=>b.sit&&b.x<686&&b.y<500);
      if(q)f.act(p,6,q);
    }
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
    if(f.quiet)return;
    const train=window.KafLine?.nearest("armagare",f.t);
    const remaining=train?train.at-f.t:Infinity;
    const duo=f.age("duo"),read=f.age("solo"),active=duo<6||read<6||abs(remaining)<22;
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
