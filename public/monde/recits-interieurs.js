// interieurs · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function label(a,text,x,y,w=100,fill="#30203c"){
    const {c}=a;
    c.save();c.fillStyle=fill;c.strokeStyle=a.cream;c.lineWidth=1.5;
    c.beginPath();c.roundRect(x-w/2,y-14,w,27,6);c.fill();c.stroke();
    c.textAlign="center";c.textBaseline="middle";c.font="900 15px system-ui";
    c.fillStyle=a.cream;c.fillText(text,x,y,w-9);c.restore();
  }

  register("plateau","Retour d’antenne","Saute sur le buzzer pour rejoindre le quiz.","Répondez à plusieurs. La caméra attend la révélation avant de cadrer les pupitres.",(f,a)=>{
    const {t,d,events,act,changed,quiet}=f;
    const regie=events.find(e=>e.key==="regie")?.value;
    for(const s of changed)if(s.hit&&abs(s.x-498)<18&&abs(s.y-441)<25)act(s.p,1);
    const xs=regie?.votes||[];
    if(xs.length>=2){
      const picks=xs.filter(i=>xs.indexOf(i)===xs.lastIndexOf(i));
      d.target=picks.length===1?583+picks[0]*79:701;
      d.wide=new Set(xs).size===1;
      const cast=f.people.filter(p=>p.body.x>532&&p.body.x<880&&p.body.y<520);
      if(cast.length>1)act(cast[0],5,cast[1]);
    }
    if(quiet)return;
    const focus=xs.length?d.target:regie?.left>0?498:640+181*sin(t*.71);
    const x=focus+55*sin(t*1.7);
    a.line(342,65,913,65,4,a.ink);a.line(x,65,x,109,4,a.ink);
    a.camera(x,110,(focus-x)*.005,xs.length&&d.wide?.86:1.13);
    if(regie?.left>0){
      label(a,String(Math.ceil(regie.left)),498,396,36);
      for(let j=0;j<4;j++)a.dot(473+16*j,417,4,regie.left<=4-j?a.gold:a.ink,1);
    }else if(xs.length){
      for(const sign of [-1,1]){
        const left=focus+sign*(d.wide?183:38);
        a.line(left,428,left-sign*15,428,3,a.cream);a.line(left,428,left,411,3,a.cream);
      }
    }
  },true);

  function danceFloor(retro){
    return (f,a)=>{
      const {people,t,d,act,quiet}=f;
      const {oval,local,dot,line,runner,ink,rose,cyan,gold,winter,cream}=a;
      const y=retro?640:605;
      const dancers=people.filter(p=>p.body.dance&&abs(p.body.y-y)<65&&abs(p.body.x-640)<260);
      const beat=Math.floor(t*2),phase=t*2-beat;
      d.moves??=new WeakMap();
      for(const p of dancers){
        const prev=d.moves.get(p),consecutive=prev&&beat-prev.beat===1;
        if(prev?.beat===beat)continue;
        const combo=consecutive?prev.combo+1:1;
        d.moves.set(p,{beat,combo});
        if(!retro||combo>=3){
          act(p,.45);
          const buddy=dancers.find(q=>q!==p&&(!retro||d.moves.get(q)?.combo>=3));
          if(buddy)act(p,.45,buddy);
        }
      }
      if(quiet)return;
      if(retro){
        const open=a.smooth(f.elapsed/2.1);
        for(const sign of [-1,1]){
          const x=640+sign*460;
          for(let j=0;j<5;j++)local(x+sign*j*16,70,0,1,()=>{
            a.path("M-12 0H15L9 334Q0 360-10 340Z",j%2?"#932348":"#b33158",1.3);
            line(-5,12,-4,310,2,"#ee668a");
          });
          line(x,300,x+sign*69,300,6,gold);
        }
        // La tenture s'écarte des côtés de la scène, sans recouvrir l'écran vidéo.
        for(let i=0;i<6;i++)a.oval(180+i*184,82-open*22,98,28,"#972447",2,ink);
        if(f.age("solo")<3.2){
          const n=f.age("duo")<3?4:1;
          for(let j=0;j<n;j++){
            const x=640+(j-(n-1)/2)*87;
            a.c.save();a.c.globalAlpha=.72;
            runner(x,537-18*abs(sin(t*6-j)),1.18,j%2?-1:1,[rose,gold,cyan,cream][j]);
            a.c.restore();
          }
          if(n>1)label(a,winter?"NUIT DE NOËL":"LE GÉNÉRIQUE",640,448,148);
        }
      }else{
        const r=62+Math.min(4,dancers.length)*36;
        oval(640,609,r*1.32,25+5*dancers.length,null,3,winter?gold:cyan);
        if(!dancers.length)runner(640,610-9*abs(sin(t*6)),.9,1,rose,()=>a.music(19,-44,.77));
        for(const p of dancers){
          const x=p.body.x,pulse=1-phase;
          oval(x+12*(beat%2?1:-1),y+5,18+16*pulse,7+pulse*3,"#fff8bc80",1,cream);
          a.halo(beat%2?882:411,547,57+22*pulse,winter?"#fbe88680":"#eb7eff75");
        }
      }
      if(winter)for(let i=0;i<17;i++)dot(361+i*35,100+12*sin(i*.36),3,i%2?rose:gold);
    };
  }
  register("boite","Le solo de la piste","Lance ta danse au centre des dalles.","Dansez ensemble au milieu de la piste pour étendre le cercle.",danceFloor(false),true);
  register("vieilleboite","La soirée rétro","Tiens trois temps de danse sur la piste.","Gardez le rythme à deux pendant trois temps pour lancer le générique.",danceFloor(true),true);

  register("oubliettes","L’évasion de Tocar","Actionne le levier quand le verrou le permet.","Une personne s’installe sur la chaîne pendant que l’autre ouvre.",(f,a)=>{
    for(const e of f.events)if(e.key==="levier"){
      f.act(e.actor);
      if(e.value)f.act(e.actor,2,e.value);
    }
    if(f.quiet)return;
    const {age,t}=f,{path,line,dot,oval,cream,ink,rose,local}=a;
    const u=clamp(age("solo")/5),two=age("duo")<6;
    if(two)a.halo(634,443,107,"#ffdf8490");
    local(558+97*sin(u*PI),470-24*sin(u*PI),.08*sin(t*2),1,()=>{
      if(two){path("M32-27L97-34L93 20L30 23Z","#fff7cf");line(48,-6,77,-14,2);dot(75,-14,4,rose)}
      path("M-43-32L40-28L45 26L-39 31Z",cream);
      path("M-26 7Q-34-22 3-15Q31-8 23 10Q20 21-10 16L-2 9M-10 16L-4 23",null,3,"#984936");
      dot(-41,1,6,a.gold,2);dot(43,3,6,a.gold,2);
      const p=1-u;
      dot(-26+50*sin(PI*p),-15*cos(PI*p),4,rose,1);
    });
    if(u<1)for(let i=0;i<6;i++)oval(635-19*i,569-6*(i%2),5,2,"#ffe5aca3");
  },true);

  register("egouts","La régate des objets perdus","Tourne une des deux vannes et regarde la chaussette.","Installe-toi sur la baignoire et demande à un ami de tourner la vanne.",(f,a)=>{
    for(const e of f.events){
      if(e.key==="vanne"){f.act(e.actor);if(e.value)f.act(e.actor,2,e.value)}
      if(e.key==="bain")f.d.tub=e.value;
    }
    if(f.quiet)return;
    const {t,age,d}=f,{loop,local,line,oval,dot,sock,ink,cream,gold,rose}=a;
    const v=clamp(age("solo")/2),duo=age("duo")<6;
    const x=age("solo")<7?(588+(d.tub-588||0)*v):1280*loop(t/19);
    const y=age("solo")<7?323+237*v-110*sin(v*PI):572+5*sin(t*3);
    if(v>=1||age("solo")>7){
      for(let j=1;j<=4;j++){
        const px=x-j*(duo?17:33),py=597+4*sin(t*5+j)-(duo?33*clamp((age("duo")-j*.7)):0);
        oval(px,py+4,15,3,null,1.8,"#a4efcf");oval(px,py,11,6,gold,1.5);
        dot(px+6,py-7,5,gold,1);dot(px+7,py-8,1,ink);line(px+10,py-6,px+14,py-6,2,rose);
      }
    }
    local(x,y,.06*sin(t*4),1,()=>{
      if(age("solo")>7)a.path("M-42-10Q0-1 42-10L26 10H-25Z",a.brown);
      line(0,-8,0,-53,4);sock(14,-40,-.42+.2*sin(t*6),1.2);
      if(duo)for(let i=0;i<7;i++)dot(-15*i,4-12*sin(i+t*7),2,cream);
    });
  },true);

  register("trone","L’audience royale","Fais le geste Salut devant le trône.","Saluez de part et d’autre du trône en moins de trois secondes.",(f,a)=>{
    for(const {gesture,p,x} of f.changed)if((gesture===7||gesture===0)&&abs(x-704)<295){
      const prev=f.actor("solo");
      if(prev&&prev!==p&&f.age("solo")<3&&(prev.body.x-704)*(x-704)<0)f.act(p,3,prev);
      f.act(p,.25);
    }
    if(f.quiet)return;
    const {t,age}=f,{sin:s}=Math;
    const {line,oval,dot,ink,gold,cream,local,rose}=a;
    const group=age("duo")<5;
    for(let i=0;i<3;i++){
      const v=clamp((age("solo")-i*.36)/1.9);
      const x=920+i*110,y=467;
      if(v<1&&v>0)local(x,y,sin(v*PI)*(i===2?.76:.33),1,()=>{
        a.path("M-29-10Q-31-59 0-58Q31-59 29-10L20 12H-20Z","#a39bb4",3);
        oval(0,-17,27,12,ink);for(let j=-2;j<=2;j++)line(8*j,-26,8*j,-9,3,cream);
        line(-21,-37,18,-41,3,cream);oval(2,-66,6,17,rose,2,ink,.38);
      });
      const px=966+66*i,py=161+5*sin(t*3+i);
      if(group||Math.floor(t/2)%3===i)a.envelope(px,py,.12*sin(t*4),.75);
    }
    if(group)for(let i=0;i<6;i++)a.mug(191+i*60,522-12*abs(sin(t*4+i)),1.2);
  },true);

  register("kafkanap","Silence, on tourne","Saute sur le clap. Rebondis ensuite sur un coussin.","Asseyez-vous à gauche et à droite du canapé pour composer l’affiche.",(f,a)=>{
    for(const e of f.events)if(e.key==="clap")f.act(e.actor,.6);
    const left=f.people.find(p=>p.body.sit&&p.body.x<610&&p.body.y>385);
    const right=f.people.find(p=>p.body.sit&&p.body.x>=610&&p.body.y>385);
    if(left&&right)f.act(left,5,right);
    for(const s of f.changed)if(s.hit&&s.y>410&&f.age("solo")<7)f.d.spot=s.x;
    if(f.quiet)return;
    const {d,t,age}=f,{local,line,cream,ink,dot,halo,runner,winter}=a;
    const x=460+171*sin(t*.71),u=clamp(age("solo")/4);
    if(u<1){
      a.c.beginPath();a.c.moveTo(1174,343);a.c.lineTo((d.spot||620)-85,588);a.c.lineTo((d.spot||620)+85,588);
      a.c.fillStyle="#ffed9325";a.c.fill();halo(d.spot||620,561,107,"#ffde8670");
    }
    runner(x,585-43*sin(t*.68),.85,cos(t*.71)>0?1:-1,a.cyan,()=>{
      local(12,-22,sin(PI*u)*PI,1,()=>{
        a.path("M-24-11H24V16H-24Z",ink);
        for(let i=-21;i<20;i+=10)line(i,-14,i+7,-18,4,cream);
        line(-16,-5,18,-5,1.8,cream);line(-16,4,9,4,1.8,cream);
      });
    });
    if(age("duo")<5){
      const title=winter?"Noël sur le canapé":left?.gesture||right?.gesture?"Double jeu":"Les rois du coussin";
      local(657,310,-.06,1,()=>{
        a.path("M-124-65H124V66H-124Z",cream);
        a.path("M-115-57H115V57H-115Z","#472943",0);
        for(const [j,p] of [left||f.actor("duo"),right||d.partner].entries()){
          if(!p)continue;
          if(window.WorldArt?.drawCharacter){
            const copy={...p,body:{...p.body,sit:false,d:j?-1:1},anim:{...p.anim,turn:j?-1:1}};
            window.WorldArt.drawCharacter(a.c,copy,j?47:-47,18,performance.now());
          }else dot(j?47:-47,-12,21,a.rose);
        }
        label(a,title,0,39,204);
      });
    }
  },true);

  register("kafkuisine","La grande lessive","Mets en marche le ventilateur à gauche de la cuisine.","Un joueur allume le ventilateur pendant qu’un autre fait couler le robinet.",(f,a)=>{
    for(const e of f.events)if(e.key==="vent")f.act(e.actor,.4);
    const rinsing=f.people.find(p=>p.body.sit&&abs(p.body.y-425)<15&&abs(p.body.x-791)<109);
    if(rinsing&&f.age("solo")<12&&rinsing!==f.actor("solo"))f.act(f.actor("solo"),6,rinsing);
    if(f.quiet)return;
    const {t,age}=f,{dot,oval,runner,mug,sock,local,cyan,cream,loop,rose}=a;
    const gust=sin(PI*clamp(age("solo")/6)),duo=sin(PI*clamp(age("duo")/6)),u=loop(t*.7);
    dot(802+gust*99*u,345+82*u*u,4,cyan,1);
    oval(802+gust*99,425,20*u,4*u,null,1.3,cream);
    local(729+96*duo,421-47*duo,.16*sin(t*4),1,()=>{
      runner(0,0,.49,1,a.gold,null,0);mug(0,9,1.55);
    });
    if(gust>0){
      sock(522,430-gust*61,.23*sin(t*6),1);
      local(484,420-gust*100,-.4*gust,1,()=>{
        a.path("M-21-19H21L44 36Q21 27 9 44L-33 38Z",a.winter?rose:"#84d7d3");
        a.line(-22,26,34,32,3,cream);
      });
    }
  },true);

  register("kafsetup","Le direct de poche","Assieds-toi sur la webcam du décor.","Le second joueur s’assoit sur le micro pendant le générique.",(f,a)=>{
    for(const e of f.events){
      if(e.key==="camera")f.act(e.actor,.2);
      if(e.key==="micro")f.mark("micro",e.actor);
    }
    if(f.age("solo")<10&&f.age("micro")<10&&f.actor("solo")!==f.actor("micro"))f.act(f.actor("solo"),8,f.actor("micro"));
    if(f.quiet)return;
    const {age,t}=f,{c,local,runner,line,rose,cyan,gold,ink}=a;
    const x=583+110*sin(t*.72);
    c.beginPath();c.moveTo(330,510);c.bezierCurveTo(456,634,494,530,x,536);c.lineWidth=5;c.strokeStyle=ink;c.stroke();
    for(let i=0;i<2;i++)runner(x+i*34,558,.69,cos(t*.72)>0?1:-1,i?gold:rose,()=>line(14,-18,22,-21,6));
    if(age("solo")<9){
      const txt=age("duo")<6?"EN DUO":a.winter?"DIRECT DE NOËL":"EN DIRECT";
      label(a,txt,398,454,155);a.dot(335,453,5,rose);
      c.save();c.globalAlpha=.22;local(398,486,0,1,()=>{c.scale(1,-.54);label(a,txt,0,0,155)});c.restore();
      if(age("duo")<6)for(let i=0;i<16;i++)line(539+i*10,450,539+i*10,448-29*abs(sin(t*7+i)),6,cyan);
    }
  },true);
})();
