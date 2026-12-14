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

  function filmReel(a,x,y,angle,size){
    const {local,dot,gold,ink,cream,winter}=a;
    local(x,y,angle,size,()=>{
      dot(0,0,29,winter?"#bd375c":"#50406e",2.5);
      a.oval(0,0,24,24,null,1.8,gold);
      for(let j=0;j<5;j++)dot(15*cos(j*PI*.4),15*sin(j*PI*.4),6.2,ink);
      dot(0,0,4,cream,1.5);
    });
  }

  function rosette(a,x,y,r){
    a.local(x,y,0,r,()=>{
      for(let j=0;j<6;j++)a.local(0,0,j*PI/3,1,()=>{
        a.path("M0 0-5-10-2-26 4-24 7-10Z","#30947e",1);
        a.line(0,-5,1,-22,1.5,"#a4e7b0");
      });
      for(const [x,y] of [[-5,0],[4,-3],[3,6]])a.dot(x,y,5,"#e54d6b",1);
    });
  }

  function footlights(a,x,y,count,spacing,t){
    const {local,path,cream,gold,winter}=a;
    for(let i=0;i<count;i++)local(x+i*spacing,y,0,1,()=>{
      const on=(i+Math.floor(t))%4<2;
      path("M-12 5Q-11-8 0-8Q11-8 12 5Z",on?(winter?"#dc5c80":gold):"#5d4260",1.3);
      if(on)path("M-6 0Q0-8 6 0",null,1.5,cream);
    });
  }

  register("plateau","Retour d’antenne","Saute sur le buzzer pour rejoindre le quiz.","Répondez à plusieurs. La caméra attend la révélation avant de cadrer les pupitres.",(f,a)=>{
    const {t,d,events,act,changed,quiet}=f;
    const regie=events.find(e=>e.key==="regie")?.value;
    for(const s of changed)if(s.hit&&abs(s.x-498)<18&&abs(s.y-441)<25)act(s.p,1);
    const xs=regie?.votes||[];
    if(xs.length){
      const picks=xs.filter(i=>xs.indexOf(i)===xs.lastIndexOf(i));
      d.target=picks.length===1?583+picks[0]*79:701;
      d.wide=xs.length>1&&xs.every(i=>i===xs[0]);
      if(xs.length>1){
        const cast=f.people.filter(p=>p.body.x>532&&p.body.x<880&&p.body.y<520);
        if(cast.length>1)act(cast[0],5,cast[1]);
      }
    }
    const phase=quiet?0:t;
    footlights(a,351,547,9,65,phase*.82);
    footlights(a,365,164,9,68,phase*.82);
    for(const [i,x] of [268,1002].entries())a.local(x,247,0,1,()=>{
      a.path("M-62-29H62V38H-62Z","#332447",3,a.gold);
      a.path("M-54-20H54V28H-54Z",a.winter?"#184a50":"#132e58",0);
      for(let j=0;j<11;j++){
        const height=7+16*abs(sin(phase*2+j*.76+i));
        a.line(-43+8.6*j,21,-43+8.6*j,21-height,3,j%3===0?a.gold:a.cyan);
      }
      if(a.winter)rosette(a,0,-28,.71);
    });
    if(quiet)return;
    const focus=xs.length?d.target:regie?.left>0?498:640+181*sin(t*.71);
    const x=focus+55*sin(t*1.7);
    a.line(342,65,913,65,4,a.ink);a.line(x,65,x,109,4,a.ink);
    a.camera(x,110,(focus-x)*.005,xs.length&&d.wide?1.18:1.55);
    if(!xs.length&&!regie?.left){
      const cue=sin(t*.72);
      a.runner(630+cue*208,524,.84,cos(t*.72)>0?1:-1,a.cyan,()=>a.envelope(25,-18,.32,.56));
    }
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
      const {oval,local,line,runner,ink,rose,cyan,gold,winter,cream}=a;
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
      const phaseTime=quiet?0:t;
      if(retro){
        const open=quiet?1:a.smooth(f.elapsed/2.1);
        for(const sign of [-1,1]){
          const x=640+sign*(322+83*open);
          for(let j=0;j<5;j++)local(x+sign*j*17,82,0,1,()=>{
            a.path("M-13 0H16L11 306Q2 329-11 311Z",j%2?"#842747":"#bb395b",1.3);
            line(-6,9,-3,296,3,"#e66c87");
          });
          line(x-11,318,x+sign*78,324,7,gold);
          if(winter)rosette(a,x+16*sign,327,.9);
        }
        footlights(a,402,515,8,68,phaseTime*.6);
        filmReel(a,471,583,phaseTime*1.1,1.2);
        filmReel(a,812,583,-phaseTime*1.1,1.2);
        if(!quiet&&f.age("solo")<3.2){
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
        for(const [i,x] of [390,889].entries())local(x,401,0,1,()=>{
          const color=winter?(i?gold:"#ef648c"):(i?cyan:"#ff63c0");
          line(0,-72,0,-33,2,cream);
          a.path("M0-31 31-15 33 12 0 30-33 12-31-15Z",winter?"#50224d":"#2d2758",2.3,color);
          a.path("M0-31-15-9 0 9 15-9Z M-31-15-15-9-33 12M31-15 15-9 33 12M-33 12 0 9 33 12M0 9 0 30",null,1.7,color);
          a.gleam(14*sin(phaseTime*1.25+i),5,7);
        });
        for(let j=0;j<8;j++){
          const color=(j+Math.floor(phaseTime*.9))%3===0?(winter?gold:rose):winter?"#4ba88c":cyan;
          local(453+j*53,594,0,1,()=>a.path("M-22 0H17L25 13H-27Z",color,1.3,ink));
        }
        const r=62+Math.min(4,dancers.length)*36;
        oval(640,609,r*1.32,25+5*dancers.length,null,3,winter?gold:cyan);
        if(quiet)return;
        if(!dancers.length)runner(640,610-9*abs(sin(t*6)),.9,1,rose,()=>a.music(19,-44,.77));
        for(const p of dancers){
          const x=p.body.x,pulse=1-phase;
          oval(x+12*(beat%2?1:-1),y+5,18+16*pulse,7+pulse*3,"#fff8bc80",1,cream);
          a.halo(beat%2?882:411,547,57+22*pulse,winter?"#fbe88680":"#eb7eff75");
        }
      }
    };
  }
  register("boite","Le solo de la piste","Lance ta danse au centre des dalles.","Dansez ensemble au milieu de la piste pour étendre le cercle.",danceFloor(false),true);
  register("vieilleboite","La soirée rétro","Tiens trois temps de danse sur la piste.","Gardez le rythme à deux pendant trois temps pour lancer le générique.",danceFloor(true),true);

  register("oubliettes","L’évasion de Tocar","Actionne le levier quand le verrou le permet.","Une personne s’installe sur la chaîne pendant que l’autre ouvre.",(f,a)=>{
    for(const e of f.events)if(e.key==="levier"){
      f.act(e.actor);
      if(e.value)f.act(e.actor,2,e.value);
    }
    const {age,t}=f,{path,line,dot,oval,cream,ink,rose,local}=a;
    const phase=f.quiet?0:t;
    for(let j=0;j<3;j++)local(373+j*37,274+j%2*34,.07*(j-1),1,()=>{
      path("M-28-25H28V28H-28Z","#552743",2,a.gold);
      path("M-22-20H22V18H-22Z",a.winter?"#b5dfcd":"#e7b577",1);
      path("M-14 3H-4V-10H12V7H3M-5-5-1-10-5-15",null,2,"#7e514c");
      dot(18,16,2,rose);
    });
    local(553,345,.05*sin(phase*1.6),1,()=>{
      line(0,-40,0,-26,3,a.gold);
      path("M-19-24H19L15 21H-15Z",a.winter?"#a8e7cb":"#f48b50",3,"#814b61");
      path("M-12 13H11M-11-15H10",null,2,cream);
      dot(0,4,6+sin(phase*1.2),cream);
      if(a.winter)rosette(a,0,-24,.64);
    });
    if(f.quiet)return;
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
    const {t,age,d}=f,{loop,local,line,oval,dot,sock,ink,cream,gold,rose}=a;
    const phase=f.quiet?0:t;
    for(const [i,x] of [411,902,1095].entries())local(x,454+(i%2)*18,0,1,()=>{
      const color=a.winter?"#4bc5a7":"#bd803f";
      a.path("M-35-9H35V13H-35Z","#362d40",2,ink);
      a.path("M-26-17H26V20H-26Z",color,2,ink);
      line(-20,-8,20,-8,2,cream);
      for(const side of [-19,19])dot(side,7,3.8,gold,1);
      dot(0,8,4,"#9befaa",1.5);
      if(a.winter)rosette(a,0,-16,.57);
    });
    for(let i=0;i<4;i++){
      const v=loop(phase*.33+i*.25);
      oval(945-24*v,573+27*v,15+17*v,2+2*v,null,1.4,a.winter?"#c3f5ec":"#b8ee74");
    }
    if(f.quiet)return;
    const v=clamp(age("solo")/2),duo=age("duo")<6;
    const x=age("solo")<7?(588+(d.tub-588||0)*v):640+380*sin(t*.4);
    const y=age("solo")<7?323+237*v-110*sin(v*PI):573+5*sin(t*3);
    if(v>=1||age("solo")>7){
      for(let j=1;j<=4;j++){
        const px=x-j*(duo?17:33),py=597+4*sin(t*5+j)-(duo?33*clamp((age("duo")-j*.7)):0);
        oval(px,py+4,15,3,null,1.8,"#a4efcf");oval(px,py,11,6,gold,1.5);
        dot(px+6,py-7,5,gold,1);dot(px+7,py-8,1,ink);line(px+10,py-6,px+14,py-6,2,rose);
      }
    }
    local(x,y,.06*sin(t*4),1,()=>{
      if(age("solo")>7){
        a.path("M-51-13Q0-2 51-13L32 13H-31Z",a.winter?"#bd4162":"#996343",2.6);
        line(-34,-4,34,-4,2,gold);
      }
      line(0,-8,0,-62,4);sock(17,-48,-.42+.16*sin(t*5),1.58);
      if(duo)for(let i=0;i<7;i++)dot(-15*i,4-12*sin(i+t*7),2,cream);
    });
  },true);

  register("trone","L’audience royale","Fais le geste Salut devant le trône.","Saluez de part et d’autre du trône en moins de trois secondes.",(f,a)=>{
    for(const {gesture,p,x} of f.changed)if((gesture===7||gesture===0)&&abs(x-704)<295){
      const prev=f.actor("solo");
      if(prev&&prev!==p&&f.age("solo")<3&&(prev.body.x-704)*(x-704)<0)f.act(p,3,prev);
      f.act(p,.25);
    }
    const {t,age}=f;
    const {line,oval,dot,ink,gold,cream,local,rose}=a;
    const phase=f.quiet?0:t;
    local(553,463,0,1,()=>{
      a.path("M-80 40-57-30H57L80 40Q0 57-80 40Z",a.winter?"#16645a":"#89244d",2,gold);
      for(const side of [-1,1])line(side*52,-11,side*64,36,2,gold);
      a.oval(0,11,30,18,"#d1a96a",2,ink);
      a.path("M-16 13-21-5-8 1 0-10 8 1 21-5 16 13Z",gold,1.5);
      if(a.winter)for(const x of [-43,43])rosette(a,x,20,.62);
    });
    for(let j=0;j<3;j++){
      const x=965+75*j,y=216;
      a.envelope(x,y-8*abs(sin(phase*1.65-j)),.16*sin(phase*1.65-j),.84);
      if(a.winter)rosette(a,x+20,y+4,.41);
    }
    if(f.quiet)return;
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
    const {d,t,age}=f,{local,line,cream,ink,dot,halo,runner,winter}=a;
    const phase=f.quiet?0:t;
    local(1036,414,-.22,1,()=>{
      a.path("M-82-47 60-47 87 69-71 69Z",winter?"#752945":"#393248",2,"#f1d5b3");
      for(let j=0;j<4;j++)line(-59+j*38,-38,-53+j*38,-24,5,cream);
      a.path("M-54-12H50L60 50H-45Z",winter?"#206859":"#39838c",1);
      a.path("M-37 34Q-38 9-21 7Q-8 9-11 21H25Q43 18 42 37Z","#e8b38f",1.3);
      a.path("M-42 38H47",null,1.8,"#fff1c8");
      if(winter)rosette(a,51,17,.59);
      else a.gleam(35,0,6+sin(phase*2));
    });
    if(f.quiet)return;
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
    const {t,age}=f,{dot,oval,runner,mug,sock,local,cyan,cream,loop,rose}=a;
    const phase=f.quiet?0:t;
    local(1079,502,.13,1,()=>{
      a.path("M-71-34 34-48 61 10-46 28Z","#351d31a0",0);
      a.path("M-70-39 33-55 59 3-46 22Z",a.winter?"#f6dcb1":"#91c5be",2,"#463442");
      for(let i=0;i<5;i++)a.line(16+i*7,-46+i*10,28+i*7,-48+i*10,2.4,a.winter?"#ac3d58":"#e7e6be");
      a.path("M-49-33-10-39 12 8-29 14Z",a.winter?"#a84b5f":"#377a81",1);
      if(a.winter)rosette(a,-14,-13,.63);
      else for(let j=0;j<3;j++)a.line(-34+j*9,-13,-31+j*9,-5,2,"#b5dfd1");
    });
    for(let i=0;i<4;i++){
      const u=loop(phase*.56+i*.25);
      oval(832+39*u,450-26*sin(u*PI),2+u*2,4+u*2,null,1.35,cream);
    }
    if(f.quiet)return;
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
    const {age,t}=f,{c,local,runner,line,rose,cyan,gold,ink}=a;
    const phase=f.quiet?0:t;
    local(1039,513,.14,1,()=>{
      a.path("M-91 15H91V42H-91Z","#21162eb5",0);
      a.path("M-91-28H92V23H-91Z",a.winter?"#203f49":"#282644",2,a.cream);
      a.path("M-82-19H81V13H-82Z","#14182d",0);
      for(let j=0;j<17;j++){
        const height=4+23*abs(sin(.67*j+phase*2)*cos(.22*j-phase*.67));
        line(-74+9.4*j,9,-74+9.4*j,9-height,3,a.winter?(j%3?cyan:rose):(j%3?gold:rose));
      }
      if(a.winter)rosette(a,86,-23,.62);
      else a.dot(83,-21,3,gold);
    });
    if(f.quiet)return;
    const x=583+110*sin(t*.72);
    c.beginPath();c.moveTo(330,510);c.bezierCurveTo(456,634,494,530,x,536);
    c.lineWidth=9;c.strokeStyle=ink;c.stroke();
    c.lineWidth=2.6;c.strokeStyle=a.winter?"#4ba88c":"#6586c1";c.stroke();
    for(let i=0;i<2;i++)runner(x+i*34,558,.69,cos(t*.72)>0?1:-1,i?gold:rose,()=>line(14,-18,22,-21,6));
    if(age("solo")<9){
      const txt=age("duo")<6?"EN DUO":a.winter?"DIRECT DE NOËL":"EN DIRECT";
      label(a,txt,398,454,155);a.dot(335,453,5,rose);
      c.save();c.globalAlpha=.22;local(398,486,0,1,()=>{c.scale(1,-.54);label(a,txt,0,0,155)});c.restore();
      if(age("duo")<6)for(let i=0;i<16;i++)line(539+i*10,450,539+i*10,448-29*abs(sin(t*7+i)),6,cyan);
    }
  },true);
})();
