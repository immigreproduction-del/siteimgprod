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

  // Les scènes laissent libres les écrans, les pupitres et les sorties.
  function arrivalScene(f,a,kind){
    const t=f.quiet?0:f.elapsed;
    const {local,path,line,dot,oval,halo,cream,gold,cyan,rose,ink,winter}=a;
    const ruby=winter?"#cb264e":"#ae426b";
    const mint=winter?"#35e4ac":cyan;
    if(kind==="plateau"){
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const color=i%2?mint:winter?rose:gold;
        local(640+side*(336+i*94),88+12*i,side*(.29+.17*sin(t*.71+i*1.3)),1,()=>{
          const beam=a.c.createLinearGradient(0,20,0,410);
          beam.addColorStop(0,color+"91");
          beam.addColorStop(1,color+"00");
          path("M-12 21H12L98 410H-98Z",beam,0);
          path("M-23-23H23L30 14H-30Z","#3f3058",3);
          line(-27,4,27,4,4,gold);
          oval(0,16,30,10,color,3);
          oval(0,16,19,6,cream);
          halo(0,18,53,color+"91");
          if(winter)rosette(a,0,-13,.67);
        });
      }
    }else if(kind==="boite"||kind==="vieilleboite"){
      const retro=kind==="vieilleboite";
      for(const side of [-1,1]){
        const x=640+side*(retro?337:372);
        const y=retro?157:174;
        line(x,0,x,y,4,ink);line(x,0,x,y,1.3,gold);
        const tint=side<0?mint:winter?gold:"#ff6ec1";
        local(x,y,.07*sin(t+side),1,()=>{
          halo(0,0,118,tint+"7f");
          if(retro){
            dot(0,0,68,"#241c4d",3);
            for(let j=0;j<6;j++)oval(0,0,32+6*j,32+6*j,null,j===5?4:1.5,j===5?tint:"#665393");
            local(0,0,t*side*.77,1,()=>{
              path("M-51-35L-30-55-8-28-22-17ZM51 35L30 55 8 28 22 17Z","#ffecfe55",0);
              dot(0,0,23,tint,2);dot(0,0,5,ink);
              if(winter)rosette(a,0,0,.7);
            });
            line(65,-52,59,12,6,cream);line(59,12,35,34,6,cream);
            oval(34,35,7,10,ruby,2,ink,.68);
          }else{
            dot(0,0,53,"#311b50",3);
            for(let j=-4;j<=4;j++){
              const r=Math.sqrt(49*49-(j*10)**2);
              for(let k=0;k<8;k++){
                const angle=PI*a.loop(t*.19*side+k/8);
                const c=cos(angle),s=sin(angle);
                const color=c<-.52?"#8852c2":abs(c-.36)<.2?cream:tint;
                line(r*c-r*.15*s,10*j,r*c+r*.15*s,10*j,7.8,color);
              }
            }
            if(winter)rosette(a,0,-45,1.02);
            a.gleam(18,-23,14+5*sin(t));
          }
        });
      }
    }else if(kind==="oubliettes"){
      const lift=32*sin(.83*t);
      for(const side of [-1,1])for(let j=0;j<15;j++){
        const shift=a.loop(j*15+side*lift,225);
        oval(314+side*74,33+shift,4.2,8,null,3,"#b5947b");
      }
      local(314,180,lift/74,1,()=>{
        dot(0,0,67,"#49273f",4);
        for(let j=0;j<12;j++)local(0,0,j*PI/6,1,()=>{
          path("M-9-56L-10-78H10L9-56Z",winter?"#79acae":"#c87946",2);
          line(0,-56,0,-17,9,"#bd784b");
        });
        oval(0,0,57,57,null,9,"#ffc575");
        dot(0,0,21,"#a14b3d",3);dot(0,0,10,gold,2);
        if(winter)rosette(a,0,0,.85);
      });
      local(240,302-lift,0,1,()=>{
        line(0,-75,0,-30,4);
        halo(0,0,57,"#ffca5688");
        path("M-24 23V-6Q-24-30 0-30Q24-30 24-6V23Z","#3a264b",2.5,gold);
        oval(-5,-6,9,9,null,4,gold);line(0,1,10,14,4,gold);line(8,11,14,6,3,gold);
        for(let j=-1;j<=1;j++)line(14*j,-22,14*j,20,2,"#ecc58b");
        line(-29,21,29,21,6,ink);
      });
    }else if(kind==="egouts"){
      for(const x of [165,640,1115])local(x,468,0,1,()=>{
        path("M-63 92V-3A63 63 0 0 1 63-3V92H42V-3A42 42 0 0 0-42-3V92Z","#305963",3,"#93b7ae");
        for(let j=0;j<=8;j++)dot(-53*cos(PI*j/8),-3-53*sin(PI*j/8),4,j%2?gold:cream,1);
        const foam=winter?"#95effc":"#a6fc98";
        path("M-37 16Q0 5 37 16L49 98Q0 110-49 98Z",winter?"#5eeaff8f":"#69e89d80",0);
        for(let j=0;j<9;j++){
          const u=a.loop(t*.92+j*.37),sx=j*9-36;
          line(sx,17+57*u,sx*1.12,35+58*u,3,foam);
          oval(sx,94+5*sin(t*3+j),12,5,foam);
        }
        if(winter)for(let j=-3;j<=3;j++)local(13*j,-17,0,1,()=>{
          path("M-7 0H7L0 27Z","#d8ffff",1.3,"#569ab9");
        });
      });
    }else if(kind==="trone"){
      for(const x of [234,510])local(x,270,0,1,()=>{
        path("M-39 74V-28Q-39-69 0-84Q39-69 39-28V74Z",winter?"#25627b":"#56459d",4,gold);
        path("M0-78V68M-36 25H36M-34-27H34M-35 65L35-25M35 65L-35-25",null,3,"#f8b055");
        for(let j=0;j<8;j++)local(0,-19,j*PI/4,1,()=>{
          path("M0 0L-10-20 0-35 10-20Z",j%2?mint:rose,1.6,gold);
        });
        dot(0,-19,10,gold,1.8);
        halo(0,-19,76,"#ffdd8744");
        if(winter)rosette(a,0,59,1);
        else a.gleam(0,51,14);
        path("M-34 74H34L198 271H85Z",winter?"#80fff924":"#ffdc7f2e",0);
        for(let i=0;i<10;i++)a.gleam(32+i*10,100+129*a.loop(t*.12+i*.26),3+2*sin(t+i));
      });
    }else if(kind==="kafkanap"){
      local(1043,193,-.16,.85,()=>{
        line(-88,-6,96,-6,50,ink);
        for(let i=0;i<12;i++){
          const x=-86+a.loop(t*27+i*15,180);
          for(const d of [-1,1])line(x,-6+18*d,x+4,-6+18*d,4,cream);
        }
        filmReel(a,-83,-7,t*.43,2.1);
        filmReel(a,88,-7,t*.43,2.1);
        if(winter)rosette(a,0,-6,1.3);
      });
    }else if(kind==="kafkuisine"){
      line(287,140,539,140,9,ink);
      line(287,138,539,138,4,gold);
      for(let j=0;j<5;j++)local(316+j*49,141,.13*sin(t*1.6+j),1,()=>{
        const length=69+23*cos(j*2);
        line(0,0,0,length,10,ink);line(0,0,0,length,5,cream);
        dot(0,0,6,gold,2);
        oval(0,length+17,19,26,j%2?ruby:mint,3);
        if(j%2)for(let i=-1;i<=1;i++)line(i*8,length+8,i*8,length+25,3,ink);
        else oval(-6,length+12,5,11,"#ffffff78");
        if(winter)rosette(a,0,20,.62);
      });
    }else if(kind==="kafsetup"){
      local(764,211,-.36,1,()=>{
        halo(0,0,105,mint+"74");
        dot(0,0,66,"#271e46",3);
        dot(0,0,57,winter?"#167974":"#7746b2",2);
        path("M-53-16Q-24-34 54-18M-43 33Q-16 20 52 30",null,8,winter?mint:rose);
        oval(0,0,117,18,null,5,gold);
        const x=112*cos(t*.85);
        dot(x,17*sin(t*.85),12,cream,2);
        if(winter)rosette(a,0,0,1.3);
        else a.gleam(13,-6,25);
      });
    }
  }



  // Miette collectionne les bobines. Son regard se tourne vers le visiteur.
  function mouse(f,a,x,y,scale,dir,pose="watch"){
    const {path,oval,line,dot,local,ink,cream,winter}=a;
    const t=f.quiet?0:f.t;
    const nearby=f.near(x,y,128,96)[0];
    const facing=nearby?(nearby.body.x<x?-1:1):dir;
    const excited=f.age("solo")<4||f.age("duo")<5;
    const nod=f.quiet?0:excited?abs(sin(t*6))*4:sin(t*2.7)*1.3;
    const coat=winter?"#187a70":"#bd405c";
    local(x,y,0,scale,()=>{
      a.c.scale(facing,1);a.shadow(0,0,22);
      local(-11,-9,.14*sin(t*2.3),1,()=>{
        path("M0 1C-35 7-30-13-20-10C-15-8-18-4-21-5",null,5.4);
        path("M0 1C-35 7-30-13-20-10C-15-8-18-4-21-5",null,2.4,"#ff9b96");
      });
      for(const side of [-1,1])oval(side*7,-3,7,3.8,"#ffab9d",1.9);
      local(0,-nod,0,1,()=>{
        path("M-15-5Q-19-20-4-27Q11-26 14-7Q5-1-15-5Z",coat,2.4);
        line(-10,-8,3,-8,2,"#f4af53");
        dot(7,-13,1.8,"#ffe787");
        local(1,-28,nearby?-.18:.045*sin(t*1.6),1,()=>{
          dot(8,-13,7.8,"#9c7095",2);
          path("M-15 2Q-19-16-2-17Q10-18 17-5L23-2Q19 11 1 11Q-14 11-15 2Z","#b38bb4",2.5);
          path("M-3 5Q2-2 9 2L22-2Q19 9 3 10Z","#ffdbb8",0);
          dot(-12,-10,11.6,"#d69bb7",2.5);dot(-12,-10,7.5,"#f57e8e",1.3);
          dot(-14,-13,2.7,"#ffb4b1");
          if(!f.quiet&&a.loop(t/4.2)>.966)line(3,-6,9,-6,2.7);
          else{oval(6,-6,4.9,6.6,cream,1.5);dot(8,-6,3,ink);dot(8,-8,1.1,"white");}
          oval(21,-2,4,3.3,ink);dot(21,-3,1,"white");
          path("M8 6Q13 9 16 4",null,1.4);oval(-1,1,3.3,2.1,"#e56a78");
          if(winter)a.hat(-2,-16,.71,"#ec3753");
          else{
            path("M-14-17Q-13-28-3-26L8-21 9-16Z","#336491",2);
            path("M-12-19Q6-19 18-16Q14-12-10-15Z","#eda83e",1.5);
          }
        });
        if(pose==="key"){
          dot(19,-13,6.5,"#ffcf50",2);dot(19,-13,2.7,ink);
          line(23,-9,34,2,6);line(23,-9,34,2,3.1,"#ffcd50");
          line(33,0,37,-4,3.5,"#ffcd50");
        }else if(pose==="film")filmReel(a,18,-9,t*.5,.34);
        else if(pose==="music"){
          path("M-16-31Q-7-55 13-36",null,4.4);
          dot(-11,-31,9,ink);dot(-11,-31,6.6,a.cyan);dot(-11,-31,3,coat);
        }
        local(9,-12,nearby||excited?-.92+.22*sin(t*7):.24,1,()=>{
          line(0,0,7,-4,7);line(0,0,7,-4,4,"#da97a7");dot(8,-5,3.6,"#ffb7a3",1.4);
        });
      });
    });
  }

  function cell(f,a){
    const {path,line,dot,local,gold,cream}=a;
    // Un seul plan d'évasion sur le mur, relié au verrou par sa bobine.
    local(977,241,-.048,1,()=>{
      path("M-50-37H55V42H-50Z","#5c234164",0);
      path("M-53-41H49L44 36H-49Z","#be7a4d",2.2);
      path("M-46-34H45L37 29H-44Z",a.winter?"#b2e3d8":"#ffdd9b",1.5);
      path("M-35-23H-3V-5H22V-14H31 M-34 7H-20V-11M-8 9V16H23V6",null,3,"#a76752");
      for(let j=0;j<12;j++)dot(-34+5.7*j,17-j*2+5*cos(j*.8),1.6,"#a43946");
      line(24,-14,35,-4,3,"#be283d");line(24,-4,35,-14,3,"#be283d");
      for(const x of [-43,41]){dot(x,-33,4,gold,1.6);dot(x-1,-35,1.5,cream);}
      if(a.winter)rosette(a,44,31,.64);
    });
    const t=f.quiet?0:f.t;
    const jump=f.quiet?0:sin(PI*clamp(f.age("solo")/1.5));
    mouse(f,a,752-32*jump,277-48*jump,1, -1,"key");
    if(f.age("duo")<4){
      a.halo(671,471,62,"#ffca50a0");
      for(let i=0;i<5;i++)a.gleam(645+i*13,446+6*sin(3*t+i),4);
    }
    // Condensation autour de la grille haute, sans recouvrir le mécanisme.
    if(a.quality&&!f.quiet)for(let i=0;i<7;i++){
      const u=a.loop(t*.16+i*.18);
      a.dot(580+13*i+sin(i+4*u)*5,220+54*u,1.5,"#ffdc9c96");
    }
  }

  function gauges(f,a){
    const {line,oval,dot,path,local,ink,cream,winter}=a;
    const t=f.quiet?0:f.t, open=f.age("solo")<6;
    for(const [j,x] of [515,834].entries())local(x,374,0,1,()=>{
      oval(1,4,26,26,"#15142f68");
      dot(0,0,24,"#a35638",2.6);dot(0,0,20,"#ffca6c",1.7);
      dot(0,0,16.7,"#f5e6bf",1.6);
      for(let k=0;k<9;k++)local(0,0,(k-4)*.51,1,()=>line(0,-13,0,-10,1.9,k>6?"#ae2447":ink));
      local(0,0,open?1.5+.24*sin(t*13):-.62+.47*sin(t*1.4+j),1,()=>{
        path("M-2 2L0-13 2 2Z","#ce3940",1);
      });
      dot(0,0,3.6,ink);dot(-1,-1,1.2,cream);
      if(winter)rosette(a,19,14,.49);
    });
    // Miette s'abrite au sec sur la passerelle ouest.
    mouse(f,a,330,301,.96,1);
    if(!f.quiet&&a.quality)for(let i=0;i<9;i++){
      const q=a.loop(t*.37+i*.321),x=440+(i*113)%413;
      oval(x+sin(i+6*q)*6,566-96*q,2+2*q,2+2*q,null,1,"#affff682");
    }
  }

  function throne(f,a){
    const {path,line,dot,oval,local,gold,cream,winter}=a;
    const phase=f.quiet?0:f.t;
    // Trois portraits transmettent un mime de cadre en cadre; le dernier
    // emprunte la couronne du roi quand celui-ci regarde ailleurs.
    const relay=f.age("solo")<5&&!f.quiet?abs(sin(phase*2.2)):0;
    for(let i=0;i<3;i++)local(876+i*91,285,0,.78,()=>{
      const blush=relay>.45&&i===2;
      path("M-35-48H35V44H-35Z",winter?"#176b60":"#7c3d53",2.5,gold);
      path("M-28-40H28V35H-28Z",winter?"#b7dfd1":"#f2d293",1.4);
      oval(0,-6,16,19,i===2?"#bd8b69":"#d3a078",1.6,"#52394c");
      oval(-6,-9,2.1,2.8,"#30213c");oval(6,-9,2.1,2.8,"#30213c");
      path("M-10 5Q0 9 10 5",null,1.8,blush?"#a32949":"#573147");
      if(i===2||blush){
        path("M-19-24L-14-36-5-27 0-40 6-27 15-36 19-23Z",gold,1.4);
        for(const x of [-10,0,10])dot(x,-30,2.1,winter?"#fa5571":"#48cbbb");
      }else path("M-17-21Q0-29 17-21",null,4,"#51334e");
      if(winter)rosette(a,23,31,.38);
    });
    mouse(f,a,1119,297,.89,cos(phase*.56)<0?-1:1);
    if(f.age("solo")<4){
      a.halo(709,284,77,"#ffc75083");
      for(let j=0;j<5;j++)a.gleam(668+j*19,287-21*sin(j*.8),5+2*cos(phase*4+j));
    }
    if(winter)for(const p of [256,450])a.halo(p,450,44,"#ffaa4463");
  }

  register("plateau","Retour d’antenne","Saute sur le buzzer pour rejoindre le quiz.","Répondez à plusieurs. La caméra attend la révélation avant de cadrer les pupitres.",(f,a)=>{
    arrivalScene(f,a,"plateau");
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
    // Les retours sont suspendus aux cintres, sans masquer le logo du jeu.
    mouse(f,a,892,501,1.08,-1,"music");
    for(const [i,x] of [266,1002].entries())a.local(x,247,0,.91,()=>{
      for(const pin of [-44,44]){
        a.line(pin,-150,pin,-28,6);
        a.line(pin-1,-150,pin-1,-28,1.6,"#cb95ae");
        a.dot(pin,-30,6,a.gold,2);
      }
      a.path("M-66-22Q-66-32-53-32H53Q66-32 66-22V24Q66 39 52 39H-52Q-66 39-66 24Z","#55375c",3);
      a.path("M-57-23H57V23H-57Z",a.winter?"#124446":"#132e58",2,a.gold);
      for(let j=0;j<4;j++){
        const count=xs.filter(p=>p===j).length;
        const height=xs.length?2+32*count/xs.length:8+21*abs(sin(phase*2+j*.76+i));
        const left=-39+26*j;
        a.line(left,15,left,15-height,12, count||!xs.length&&j===i?a.gold:a.cyan);
        a.line(left-3,12,left-3,16-height,2,"#fff9ce90");
        a.dot(left,31,2.4,count?a.rose:a.cream);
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
      if(a.loop(t/9)<.28){
        const aim=cue>0?583:820;
        a.local(aim,415,0,1,()=>{
          a.path("M-29-12V-27H-13 M13-27H29V-12 M29 10V25H13 M-13 25H-29V10",null,3,a.gold);
          a.dot(0,0,5,a.rose);
        });
        label(a,"ESSAI",aim,361,72);
      }
      a.runner(630+cue*208,524,.84,cos(t*.72)>0?1:-1,a.cyan,()=>a.envelope(25,-18,.32,.56));
    }
    if(regie?.left>0){
      label(a,String(Math.ceil(regie.left)),498,396,36);
      for(let j=0;j<4;j++)a.dot(473+16*j,417,4,regie.left<=4-j?a.gold:a.ink,1);
    }else if(xs.length){
      label(a,d.wide?"À L’UNANIMITÉ":"RÉVÉLATION",701,367,144);
      for(const sign of [-1,1]){
        const left=focus+sign*(d.wide?183:38);
        a.line(left,428,left-sign*15,428,3,a.cream);a.line(left,428,left,411,3,a.cream);
      }
    }
  },true);

  function danceFloor(retro){
    return (f,a)=>{
      arrivalScene(f,a,f.id);
      const {people,t,d,act,quiet}=f;
      const {oval,local,line,dot,runner,ink,rose,cyan,gold,winter,cream}=a;
      const y=retro?640:605;
      const dancers=people.filter(p=>p.body.dance&&abs(p.body.y-y)<65&&abs(p.body.x-640)<260);
      const beat=Math.floor(t*2),phase=t*2-beat;
      d.moves??=new WeakMap();
      for(const p of dancers){
        const prev=d.moves.get(p),consecutive=prev&&beat-prev.beat===1;
        if(prev?.beat===beat)continue;
        const combo=consecutive?prev.combo+1:1;
        d.moves.set(p,{beat,combo});
        d.lastStep={x:p.body.x,y:p.body.y,beat,side:beat%2?1:-1};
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
        mouse(f,a,1097,552-6*abs(sin(phaseTime*6)),1.08,1,"music");
        // Les deux bobines tournent dans leurs étriers, au pied de la cabine.
        for(const x of [471,812]){
          local(x,583,0,1,()=>{
            a.shadow(0,43,38);
            a.path("M-32 42L-12-5H12L32 42Z","#6d3463",2);
            filmReel(a,0,0,(x===471?1:-1)*phaseTime*1.1,1.2);
          });
        }
        if(!quiet&&dancers.length){
          const djx=640+(dancers.length===1?-82:82);
          local(djx,528,.12*sin(phaseTime*3),1,()=>{
            a.path("M-8-4Q0-17 8-4L13 19H-13Z",winter?"#bd375c":"#544070",1.5);
            line(0,-6,26,-18,4);dot(27,-19,4,gold);
            if(dancers.length>1){line(16,2,35,-8,3,cream);dot(36,-9,3,cream);}
          });
        }
        if(!quiet&&f.age("solo")<3.2){
          const n=f.age("duo")<3?Math.max(2,Math.min(4,dancers.length)):1;
          for(let j=0;j<n;j++){
            const x=640+(j-(n-1)/2)*87;
            a.c.save();a.c.globalAlpha=.72;
            const last=d.moves.get(dancers[j]);
            const dir=last?(last.beat%2?1:-1)*(dancers[j].body.d||1):j%2?-1:1;
            runner(x+7*dir,537-18*abs(sin(t*6-j)),1.18,dir,[rose,gold,cyan,cream][j]);
            a.c.restore();
          }
          if(n>1)label(a,winter?"NUIT DE NOËL":"LE GÉNÉRIQUE",640,448,148);
        }
        if(!quiet){
          const u=a.loop(t/8),turn=a.smooth((u-.15)*6);
          local(640,495,-.16,.85,()=>{
            a.c.save();
            a.c.scale(1,Math.max(.05,abs(cos(turn*PI))));
            dot(0,0,25,winter?"#bd375c":"#3b315a",2.2,gold);
            dot(0,0,17,null,1.4,cream);dot(0,0,6,turn>.5?cyan:rose,1);
            a.c.restore();
            const tip=22-44*a.smooth((u-.42)*3);
            line(24,-28,tip,-5,3,cream);
            if(u>.42&&u<.76)for(let k=0;k<4;k++)dot(tip-4*k,-8-abs(sin(t*5+k))*17,1.7,cream);
          });
        }
      }else{
        mouse(f,a,741,458-5*abs(sin(phaseTime*6)),1,-1,"music");
        const amp=quiet?.43:(1-phase)**2;
        for(const [i,x] of [446,872].entries()){
          const color=winter?(i?gold:"#ef648c"):(i?cyan:"#ff63c0");
          for(const [yy,radius] of [[443,24],[518,31]]){
            const r=radius+amp*(dancers.length?7:3);
            oval(x,yy,r,r,null,2.3,color);
            oval(x,yy,r*.54,r*.54,null,1.4,color);
            if(a.quality)a.halo(x,yy,r+4,color+"40");
          }
          if(winter)rosette(a,x+27,396,.7);
        }
        const r=62+Math.min(4,dancers.length)*36;
        oval(640,609,r*1.32,25+5*dancers.length,null,3,winter?gold:cyan);
        if(d.lastStep&&t-d.lastStep.beat/2<1.2){
          const age=clamp(1.2-(t-d.lastStep.beat/2));
          oval(d.lastStep.x+d.lastStep.side*12,d.lastStep.y+8,18+24*(1-age),5+8*(1-age),null,2.4,winter?gold:rose);
          dot(d.lastStep.x+d.lastStep.side*12,d.lastStep.y+8,3+3*age,cream);
        }
        if(quiet)return;
        if(!dancers.length)d.takeover=null;
        else d.takeover??=t;
        const leave=d.takeover==null?0:a.smooth((t-d.takeover)/.94);
        if(leave<1)runner(640-176*leave,610-9*abs(sin(t*6))-35*sin(leave*PI),.9*(1-.45*leave),leave?-1:1,rose,()=>a.music(19,-44,.77));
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
    arrivalScene(f,a,"oubliettes");
    for(const e of f.events)if(e.key==="levier"){
      f.act(e.actor);
      if(e.value)f.act(e.actor,2,e.value);
    }
    cell(f,a);
    if(!f.quiet&&f.age("duo")<6){
      const page=f.age("duo")<3?0:1,flip=sin(PI*clamp(f.age("duo")/6));
      a.path("M878 477H1033V575H878Z",page?"#b94553":"#60456c",2,a.gold);
      a.path("M889 487H1022V565H889Z",page?"#f5d69c":"#e8c690",1);
      a.line(955,489,955,563,2,"#8d624d");
      if(page){
        a.path("M903 548Q926 509 947 532Q964 496 1008 524",null,4,"#b93c4d");
        label(a,"PAGE 2",955,506,75);
      }else label(a,"PLAN",933,525,57);
      a.local(955,574,0,1,()=>{a.c.scale(1,flip);a.path("M-34 0L0-19 34 0",a.cream,1)});
    }
    if(!f.quiet&&f.age("solo")<5)for(let i=0;i<6;i++)a.oval(635-19*i,569-6*(i%2),5,2,"#ffe5aca3");
  },true);

  register("egouts","La régate des objets perdus","Tourne une des deux vannes et regarde la chaussette.","Installe-toi sur la baignoire et demande à un ami de tourner la vanne.",(f,a)=>{
    arrivalScene(f,a,"egouts");
    for(const e of f.events){
      if(e.key==="vanne"){f.act(e.actor);if(e.value)f.act(e.actor,2,e.value)}
      if(e.key==="bain")f.d.tub=e.value;
    }
    const {t,age,d}=f,{loop,local,line,oval,dot,sock,ink,cream,gold,rose}=a;
    const phase=f.quiet?0:t;
    gauges(f,a);
    for(let i=0;i<4;i++){
      const v=loop(phase*.33+i*.25);
      oval(945-24*v,573+27*v,15+17*v,2+2*v,null,1.4,a.winter?"#c3f5ec":"#b8ee74");
    }
    if(f.quiet)return;
    const v=clamp(age("solo")/2),duo=age("duo")<6;
    const x=age("solo")<7?(588+(d.tub-588||0)*v):640+380*sin(t*.4);
    if(duo){
      const flow=sin(PI*clamp(age("duo")/6));
      const bank=d.tub??588;
      for(let j=0;j<6&&flow>.01;j++){
        const sx=bank-56+j*13, sy=417+144*loop(t*1.6+j*.37);
        line(sx,414,sx+3,565,(4+2*(j%3))*flow,"#9de9ed83");
        line(sx,sy,sx+1,sy+16,2*flow,"#edffffcb");
        oval(sx,567,8+9*flow,4*flow,null,1.5,cream);
      }
    }
    const y=age("solo")<7?323+237*v-110*sin(v*PI):573+5*sin(t*3);
    if(v>=1||age("solo")>7){
      for(let j=1;j<=4;j++){
        const px=x-j*(duo?17:33),py=597+4*sin(t*5+j)-(duo?33*clamp((age("duo")-j*.7)):0);
        const rescued=duo&&age("duo")>j*.7;
        oval(px,py+4,15,3,null,1.8,"#a4efcf");
        if(rescued){
          local(px,py,0,1,()=>a.path("M-10 0Q-11-8 0-7Q10-7 10 0Q5 8-6 5Z",gold,1.4));
          dot(px+6,py-8,5,gold,1);dot(px+7,py-9,1,ink);line(px+10,py-7,px+14,py-7,2,rose);
          if(j===1||j===3)a.gleam(px,py-12,4);
        }else{
          oval(px,py,11,6,gold,1.5);dot(px+6,py-7,5,gold,1);dot(px+7,py-8,1,ink);line(px+10,py-6,px+14,py-6,2,rose);
        }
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
    arrivalScene(f,a,"trone");
    for(const {gesture,p,x} of f.changed)if((gesture===7||gesture===0)&&abs(x-704)<295){
      const prev=f.actor("solo");
      if(prev&&prev!==p&&f.age("solo")<3&&(prev.body.x-704)*(x-704)<0)f.act(p,3,prev);
      if(f.act(p,.25)&&!f.quiet)f.map.sceneBow?.(f.t);
    }
    const {t,age}=f;
    throne(f,a);
    if(f.quiet)return;
    const group=age("duo")<5;
    for(const [i,x] of [922,1030,1145].entries()){
      const v=clamp((age("solo")-i*.36)/1.9);
      if(v>0&&v<1){
        a.halo(x,415,39,"#ffdf8080");
        for(const side of [-1,1])a.gleam(x+side*9,416,6*sin(v*PI));
      }
    }
    if(group)for(let i=0;i<5;i++)a.mug(195+i*60,475-12*abs(sin(t*4+i)),1.12);
  },true);

  // Le film est projeté sur la partie de mur libre, en amont du clap et de la LED.
  // Deux bobines entraînent la pellicule. Les prises déclenchent un décompte.
  function cinema(f,a,phase){
    const {c,local,line,path,dot,oval,gleam,halo,ink,cream,gold,rose,cyan,winter}=a;
    const take=f.age("solo"),roll=phase*1.1;
    local(371,288,-.05,1,()=>{
      a.shadow(0,0,45);
      for(const x of [-26,0,28]){
        line(0,-39,x,0,6);line(0,-39,x,0,2.4,gold);
        oval(x,0,6,2.5,ink);
      }
      path("M-19-74H29V-36H-19Z",winter?"#187a76":"#8e3458",3);
      path("M-19-44H29V-36H-19Z","#1f203a88",0);
      for(let j=0;j<4;j++)line(8+j*4,-63,8+j*4,-54,2);
      dot(-6,-56,6,gold,2);dot(-7,-57,2,cream);
      path("M-19-62H-29L-43-70V-44L-29-51H-19Z","#574671");
      line(-31,-63,-31,-51,3,gold);oval(-44,-57,4,14,cream,2.3);
      line(-13,-91,24,-86,2);
      filmReel(a,-11,-87,roll,.65);filmReel(a,24,-83,-roll,.52);
      if(winter)rosette(a,23,-42,.5);
    });
    local(174,172,-.055,1,()=>{
      const beam=c.createLinearGradient(98,0,157,0);
      beam.addColorStop(0,"#fff9b119");beam.addColorStop(1,"#fffbc596");
      path("M103-66L154 55V76L103 62Z",beam,0);
      halo(154,65,41,"#fff1a8ac");
      for(let j=0;j<8;j++){
        const u=a.loop(phase*.28+j*.37), v=sin(j*3.7);
        dot(152-46*u,64*(1-u)+v*54*u,.7+u,"#fffdd699");
      }
      path("M-119-70H116V72H-119Z","#39163465",0);
      path("M-120-75H113V67H-120Z","#22182f",2,cream);
      for(let j=-112;j<108;j+=12){
        line(j,-69,j+4,-69,4,"#ffe7bb");line(j,61,j+4,61,4,"#ffe7bb");
      }
      const sky=c.createLinearGradient(0,-60,0,52);
      sky.addColorStop(0,winter?"#192252":"#4a2961");
      sky.addColorStop(.63,winter?"#277b99":"#f3876b");
      sky.addColorStop(1,winter?"#9ae6dd":"#ffdb8d");
      path("M-116-63H109V55H-116Z",sky,0);
      if(!f.quiet&&take<2.1){
        dot(-4,-5,51,"#ffdfae");oval(-4,-5,45,45,null,2,ink);
        line(-113,-5,106,-5,1.3);line(-4,53,-4,-62,1.3);
        local(-4,-5,take*PI*2/.7,1,()=>line(0,0,0,-49,3,rose));
        c.textAlign="center";c.textBaseline="middle";c.font="900 66px system-ui";c.fillStyle=ink;
        c.fillText(String(3-Math.floor(take/.7)), -4,-7);
        return;
      }
      halo(-78,-24,36,"#fff99099");dot(-78,-24,17,cream);
      if(winter)dot(-71,-30,14,"#214573");
      for(let i=0;i<12;i++)gleam(-105+i*18,-48+(i*29%37),2.6+1.5*sin(phase*2+i));
      path("M-116 29L-75 3-32 28 9 2 43 23 85 1 109 26V54H-116Z",winter?"#6ca2c8":"#9d5569",0);
      path("M-116 41Q-93 24-62 38Q-33 10 5 31Q39 9 67 34Q90 21 109 28V55H-116Z","#263256",0);
      // Le château rose et le ballon de Kafville.
      path("M-51 49V16H5V49Z","#ef8aa2");
      for(const [x,y,s] of [[-25,10,1.1],[-52,27,.84],[4,27,.84]])local(x,y,0,s,()=>{
        path("M-10-10H10V19H-10Z","#ffb5ad");
        path("M3-10H10V18H3Z","#9e537e",0);
        path("M-15-9L0-33 15-9Z",winter?"#259380":"#d93762");
        if(winter)path("M-15-10L-8-20-4-16-2-22 4-18 7-21 15-10Z",cream,1);
        line(0,-32,0,-44,1.7);
        path("M1-44L12-41 1-37Z",gold,1);
        oval(0,1,3.8,5.6,cream,1.7);
      });
      path("M-36 49V37Q-25 17-14 37V49Z","#372245",2,gold);
      local(56+20*sin(phase*.58),-19+5*cos(phase*1.3),.08*sin(phase),1,()=>{
        line(-7,10,-4,20,1.6);line(7,10,4,20,1.6);
        path("M-7 18H7L5 25H-5Z",gold,1.6);
        oval(0,-5,19,17,winter?"#df4058":"#a550a8",2);
        oval(0,-5,9,17,cream,1.5);oval(0,-5,4,16,winter?"#138682":rose);
        line(-18,0,18,0,2,gold);
        if(winter)a.hat(0,-19,.72,rose);
      });
      for(const x of [-98,-73,29,79,97])local(x,48,0,.7+abs(sin(x))*.32,()=>{
        path("M0-29L-10-12H-6L-14 1H14L6-12H10Z",winter?"#218378":"#67406b",1.3);
        if(winter)path("M0-29L-8-16-2-18 3-15 7-17Z",cream,0);
      });
      path("M-116 48Q-61 37-34 47Q-7 37 37 46Q72 37 109 46V55H-116Z",winter?"#d3fff6":"#422747",0);
      if(winter)for(let i=0;i<23;i++)dot(i*67%214-110,-60+a.loop(phase*.17+.31*i)*110,1.4,"#ffffffdb");
    });
  }

  // Le kiosque repose sur la vraie poignée inclinée du chariot. Le linge est
  // accroché au mur de gauche et s'envole du côté du ventilateur.
  function pastryStall(f,a,phase){
    const {path,local,line,oval,dot,ink,cream,rose,gold,winter}=a;
    const wind=f.quiet?0:sin(PI*clamp(f.age("solo")/6));
    const stripe=winter?"#bf304b":"#1d978e",wood="#a5533b", glaze=winter?"#eb6371":"#ffba43";
    local(162,339,-.082,1,()=>{
      a.shadow(0,0,89);
      path("M-79-97H79V-8H-79Z","#35193155",0);
      path("M-75-99H75V-16H-75Z",winter?"#163d4b":"#673147",2.4);
      for(const x of [-71,71]){
        line(x,-96,x,-11,11);line(x,-96,x,-11,7,wood);line(x-1,-85,x-1,-21,1.8,"#ffbf74");
      }
      for(let j=0;j<7;j++){
        const x=-55+18*j;
        a.halo(x,-72,13,"#ffce6199");dot(x,-72,3.8,cream,1.5);
      }
      // Le pâtissier suit du regard les chaussettes de la corde.
      local(-30,-17-3*sin(phase*3),-.06+wind*.22,1,()=>{
        oval(0,-16,20,19,glaze,2.4);
        for(const x of [-5,7]){
          oval(x,-17,6,7,"#fff9ec",1.3);
          dot(x+1+1.5*sin(phase*2),-19,2.5,ink);
        }
        path("M-2-8Q3-4 7-9",null,1.8);
        if(winter)a.hat(0,-31,1,rose);
        else{
          path("M-14-29L-15-40C-30-45-14-61-8-53C-8-66 11-63 10-53C22-62 28-43 15-41L14-29Z","#fff8e4");
          line(-14,-35,14,-35,2,"#bca3ab");
        }
        line(-19,-11,-30,-24-5*sin(phase*3),5);
        dot(-30,-24-5*sin(phase*3),5,cream,1.8);
        line(18,-12,28,-19,4);dot(28,-19,5,cream,1.8);
      });
      // Plateau de brioches ou de petits sablés glacés.
      for(const [x,y] of [[11,-24],[33,-24],[54,-24],[22,-38],[44,-38],[33,-52]]){
        oval(x,y,11,8,winter?"#ae5635":"#e9973c",1.9);
        if(winter){
          line(x-6,y-2,x+6,y-2,2.5,cream);line(x,y-6,x,y+3,2.5,cream);dot(x,y-2,2.6,rose);
        }else{
          line(x-5,y-3,x-3,y+1,2.5,cream);line(x+1,y-4,x+4,y,2.5,cream);
        }
      }
      path("M-83-19H83V-10H-83Z",wood,2.7);line(-79,-16,79,-16,2,"#f7be69");
      path("M-75-10H75V-2H-75Z",stripe,2);line(-62,-6,62,-6,1.9,cream);
      path("M-88-97L-71-126H71L88-97Z",cream,2.5);
      for(let i=0;i<9;i++){
        const x=i-4,color=i%2?cream:stripe;
        local(x*19,-99,0,1,()=>{
          path("M-9.5 0H9.5V6Q9 16 0 16Q-9 16-9.5 6Z",color,1.6);
          line(-5,5,-4,9,1.8,i%2?"#edb884":"#ffffff83");
        });
        if(i%2===0)line(x*15.3,-120,x*18.6,-104,10,stripe);
      }
      if(winter){
        path("M-74-126Q-53-137-27-129Q0-136 21-130Q61-137 74-126L77-121Q58-125 52-118Q45-111 42-121H-31Q-43-110-48-121H-77Z","#fff7e2",1.8);
        rosette(a,0,-117,.65);
      }else{
        path("M-23-124Q-27-133-18-138Q-16-151-5-147Q4-160 12-145Q24-145 24-124Z",glaze,2);
        line(-12,-134,-9,-127,3,cream);line(0,-136,2,-127,3,cream);line(11,-135,12,-128,3,cream);
      }
    });
    local(47,93,-.03,1,()=>{
      path("M0 0Q82 51 164 0",null,3);
      for(const x of [0,164]){dot(x,0,6,wood,1.8);dot(x-1,-1,2,gold);}
      for(const x of [25,79,133])local(x,102*(x/164)*(1-x/164),-.14*sin(phase*2+x)-wind*(.95+.13*sin(phase*13)),1,()=>{
        if(x===79){
          path("M-17 1H17L20 41Q12 50 0 44Q-9 40-17 47Z",winter?"#247466":"#ff977d",2);
          line(-10,6,-8,35,3,cream);line(10,6,12,35,3,cream);line(-14,38,16,38,2,cream);
          if(winter)rosette(a,1,21,.39);else a.gleam(1,21,9);
        }else a.sock(0,21,.13,1.02);
        line(-2,-4,-1,5,5,ink);line(-2,-4,-1,5,2.5,gold);
      });
    });
  }

  // Le lanceur décolle au signal de la webcam du décor. Le micro du second
  // joueur active la parabole de droite. Aucun des deux ne lit d'appareil réel.
  function radioWall(f,a,phase){
    const {path,local,line,oval,dot,halo,gleam,ink,cream,rose,cyan,gold,winter}=a;
    const live=f.age("solo")<9,duo=f.age("duo")<6;
    const launch=live&&!f.quiet?sin(PI*f.age("solo")/9):0;
    const primary=winter?"#76ffce":"#73e8ff",red=winter?"#ff4a67":"#ff65b6";
    for(const [x,y,angle] of [[968,206,.043],[1117,191,.062]])local(x,y,angle,1,()=>{
      const left=x<1000,col=left?primary:red;
      const frame="M-45-84Q0-129 45-84V84Q0 129-45 84Z";
      halo(0,0,124,left?"#75ccff77":"#ef50c981");
      local(5,9,0,1,()=>path(frame,"#34193977",0));
      path(frame,"#251d44",4);local(0,0,0,.91,()=>path(frame,winter?"#10274b":"#1c193d",2,col));
      for(const j of [-1,1])line(-34,j*60,34,j*60,1.8,col);
      for(let j=0;j<7;j++){
        const h=3+abs(sin(phase*(live?6:1.6)+j*.76))*(j*(6-j)+1)*(duo?2:1.35);
        const x=-21+j*7;
        line(x,77+h*.5,x,77-h*.5,3.8,j%2?col:gold);
      }
      for(let j=0;j<6;j++){
        const x=(j%2?-1:1)*(24+(j*13%9));
        gleam(x,-42+17*j,3+1.6*sin(phase*1.7+j));
      }
      if(winter)rosette(a,0,-78,.56);
      else{
        oval(0,-77,14,9,red,1.8);
        oval(0,-77,24,4,null,2,gold,-.23);
      }
      if(left){
        local(0,14-36*launch+2.6*sin(phase*2),.045*sin(phase),.93,()=>{
          halo(0,23,42,"#ff7562cb");
          local(0,24,0,.85+.3*launch+.08*sin(phase*9),()=>{
            path("M-12 0Q-10 14 0 25Q12 11 12 0Z",gold,1.8);
            path("M-5 0Q-6 7 0 17Q7 7 5 0Z",cream,0);
          });
          path("M-12 0Q-26 8-24 28L-10 18H10L24 28Q26 8 12 0Z",red,2.4);
          path("M-13 20Q-21-19 0-40Q21-19 13 20Z","#fff4d6",2.5);
          path("M-11-22Q-7-33 0-40Q8-32 11-22Z",red,1.6);
          path("M-14 17H14L10 23H-10Z",col,1.9);
          dot(0,-5,9,"#352155",2);dot(0,-5,6,cyan);dot(-2,-7,2.4,cream);
          if(winter)a.hat(-1,-30,.62,rose);
        });
      }else{
        path("M-37 47Q0 6 37 47V55H-37Z",winter?"#c8f6ff":"#704fa0",2.4);
        oval(-21,45,9,3,"#34215585");oval(12,48,7,3,"#34215585");
        path("M-11 38L0 8 11 38Z",primary,2);
        local(0,10,-.62+.2*sin(phase*1.5),1,()=>{
          path("M-26-12Q0 23 26-12Z",gold,2.5);
          oval(0,-12,26,6,cream,2);
          line(0,-10,0,-28,3);dot(0,-28,5,duo?primary:rose,2);
          for(let j=0;j<3;j++)local(0,-29-j*7,0,.59+j*.21,()=>{
            path("M-12-5Q0-16 12-5",null,3,duo||a.loop(phase*.65)>.26*j?primary:"#665488");
          });
        });
      }
      dot(0,-61,4,live?gold:ink,1.5);
      if(live)halo(0,-60,15,"#ffcd54be");
    });
  }

  register("kafkanap","Silence, on tourne","Saute sur le clap. Rebondis ensuite sur un coussin.","Asseyez-vous à gauche et à droite du canapé pour composer l’affiche.",(f,a)=>{
    arrivalScene(f,a,"kafkanap");
    for(const e of f.events)if(e.key==="clap")f.act(e.actor,.6);
    const left=f.people.find(p=>p.body.sit&&p.body.x<610&&p.body.y>385);
    const right=f.people.find(p=>p.body.sit&&p.body.x>=610&&p.body.y>385);
    if(left&&right)f.act(left,5,right);
    for(const s of f.changed)if(s.hit&&s.y>410&&f.age("solo")<7)f.d.spot=s.x;
    const {d,t,age}=f,{local,line,cream,ink,dot,halo,runner,winter}=a;
    const phase=f.quiet?0:t;
    cinema(f,a,phase);
    mouse(f,a,562,293,1.22,1,"film");
    // Écusson brodé sur le coussin de velours.
    local(884,427,.25,.89,()=>{
      a.oval(0,0,35,28,"#692c3f91",1.3,"#e7af86");
      for(let j=0;j<24;j++)a.dot(cos(j*PI/12)*30,sin(j*PI/12)*24,1.4,"#ffddac");
      if(winter)rosette(a,0,0,.76);
      else filmReel(a,0,0,0,.62);
    });
    // L'accessoiriste suit la couture sans cacher son visage sous le clap.
    const x=427+117*sin(phase*.71),u=clamp(age("solo")/4);
    const seam=a.smooth((x-364)/26)+a.smooth((x-460)/23);
    const stride=f.quiet?0:abs(sin(t*6))*4;
    const rise=15*seam+stride+10*sin(PI*(seam%1));
    if(u<1){
      a.c.beginPath();a.c.moveTo(1174,343);a.c.lineTo((d.spot||620)-85,588);a.c.lineTo((d.spot||620)+85,588);
      a.c.fillStyle="#ffed9325";a.c.fill();halo(d.spot||620,561,107,"#ffde8670");
    }
    runner(x,576-(x-427)*.07-rise,.91,cos(phase*.71)>0?1:-1,a.cyan,()=>{
      local(40,-13,f.quiet?0:sin(PI*u)*PI,1,()=>{
        a.path("M-24-11H24V16H-24Z",ink);
        for(let i=-21;i<20;i+=10)line(i,-14,i+7,-18,4,cream);
        line(-16,-5,18,-5,1.8,cream);line(-16,4,9,4,1.8,cream);
      });
    },f.quiet?0:1);
    if(age("duo")<5){
      const posing=[left||f.actor("duo"),right||d.partner].filter(p=>p?.gesture&&p.gesture.until>performance.now()).length;
      const title=(winter?["Noël sur le canapé","Le lutin en retard","Les deux réveillons"]:["Les rois du coussin","Double jeu","Les deux font la paire"])[posing];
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
    arrivalScene(f,a,"kafkuisine");
    for(const e of f.events)if(e.key==="vent"&&f.act(e.actor,.4))f.d.crossed=null;
    const rinsing=f.people.find(p=>p!==f.actor("solo")&&(f.map.sceneTap?.(p,f.t)??(p.body.sit&&abs(p.body.y-425)<15&&abs(p.body.x-791)<109)));
    if(rinsing&&f.age("solo")<30&&f.d.crossed!==f.actor("solo")&&f.act(f.actor("solo"),6,rinsing))f.d.crossed=f.actor("solo");
    const {t,age}=f,{dot,oval,runner,mug,sock,local,cyan,cream,loop,rose}=a;
    const phase=f.quiet?0:t;
    pastryStall(f,a,phase);
    const lift=f.quiet?0:sin(PI*clamp(age("solo")/3));
    mouse(f,a,929,506,1.08,-1);
    local(857,526,-.15,1,()=>{
      oval(1,6,56,17,"#43243d70");
      oval(0,0,55,17,cream,2.3);
      oval(0,-2,49,12,"#ffdeaa",1.5,a.winter?"#127767":"#bd593b");
      for(let i=0;i<3;i++)local((i-1)*25-i*lift*9,-6-(i===1?10:0)-i*lift*31,i*lift*4,1,()=>{
        oval(0,2,16,9,"#bc6438",1.8);
        oval(0,-1,16,9,"#ffb860",1.6);
        if(a.winter)a.path("M-10 0L-4-4 3 3 10-2",null,3,cream);
        else for(let j=0;j<4;j++)dot(-9+j*6,j%2?-4:1,2,"#763128");
      });
    });
    for(let i=0;i<4;i++){
      const u=loop(phase*.56+i*.25);
      oval(832+39*u,450-26*sin(u*PI),2+u*2,4+u*2,null,1.35,cream);
    }
    // La même tasse traverse l’évier puis passe par la hotte.
    const ride=age("duo"),back=f.quiet?0:a.smooth((ride-2.6)/3.2);
    const across=f.quiet?0:a.smooth(ride/2.6);
    if(!f.quiet&&ride<6){
      oval(619,244,28,8,null,2,a.winter?cream:rose);
      a.line(597,243,641,243,3,a.winter?a.gold:cream);
    }
    const gust=f.quiet?Number(age("solo")<6):sin(PI*clamp(age("solo")/6));
    const duo=f.quiet?Number(age("duo")<6):sin(PI*clamp(age("duo")/6)),u=f.quiet ? .65 : loop(t*.7);
    dot(802+gust*99*u,345+82*u*u,4,cyan,1);
    oval(802+gust*99,425,20*u,4*u,null,1.3,cream);
    const cupX=729+128*across*(1-back)-174*sin(PI*back);
    const cupY=418-25*duo-161*sin(PI*back);
    local(cupX,cupY,.16*sin(phase*4),1,()=>{
      runner(0,-8,.65,1,a.gold,null,0);
      if(f.quiet){
        oval(17,-4,9,7,null,4,cream);
        a.path("M-17-10H17Q16 10 8 11H-8Q-15 10-17-10Z",cream);
        a.line(-9,-5,-7,1,3,"white");
      }else mug(0,9,1.55);
    });
    if(gust>0){
      sock(522,430-gust*61,.23*sin(phase*6),1);
      local(484,420-gust*100,-.4*gust,1,()=>{
        a.path("M-21-19H21L44 36Q21 27 9 44L-33 38Z",a.winter?rose:"#84d7d3");
        a.line(-22,26,34,32,3,cream);
      });
    }
  },true);

  register("kafsetup","Le direct de poche","Assieds-toi sur la webcam du décor.","Le second joueur s’assoit sur le micro pendant le générique.",(f,a)=>{
    arrivalScene(f,a,"kafsetup");
    for(const e of f.events){
      if(e.key==="camera")f.act(e.actor,.2);
      if(e.key==="micro")f.mark("micro",e.actor);
    }
    if(f.age("solo")<10&&f.age("micro")<10&&f.actor("solo")!==f.actor("micro")
      &&f.act(f.actor("solo"),10,f.actor("micro")))f.d.waiting=true;
    if(f.d.waiting&&f.age("duo")>2.2){
      if(f.age("duo")>10)f.d.waiting=false;
      else if(f.map.sceneQuiet?.()){
        f.d.waiting=false;
        f.map.sceneReply?.(f.t);
      }
    }
    const {age,t}=f,{c,local,runner,line,rose,cyan,gold,ink}=a;
    const phase=f.quiet?0:t;
    radioWall(f,a,phase);
    mouse(f,a,358,341,1.03,1,"music");
    local(975,510,.10,.9,()=>{
      a.shadow(0,36,82);
      for(const pin of [-57,57]){
        a.oval(pin,31,12,6,ink);
        a.line(pin,24,pin,29,17,"#563663");
      }
      a.path("M-43-25V-42Q-43-49-33-49H33Q43-49 43-42V-25",null,9);
      a.path("M-43-25V-42Q-43-49-33-49H33Q43-49 43-42V-25",null,3,gold);
      a.path("M-74-29H74Q83-29 83-18V19Q83 29 74 29H-74Q-83 29-83 19V-18Q-83-29-74-29Z",a.winter?"#17555c":"#714777",3);
      a.path("M-36-17H36V17H-36Z","#14182d",2,gold);
      for(const pin of [-59,59]){
        a.dot(pin,0,18,ink,1.5,a.cream);a.dot(pin,0,12,"#49416c",1.5);
        a.dot(pin,0,5+abs(sin(phase*4))*2,cyan);
      }
      for(let j=0;j<11;j++){
        const h=4+18*abs(sin(.67*j+phase*2)*cos(.22*j-phase*.67));
        line(-29+5.8*j,11,-29+5.8*j,11-h,3,j%3?cyan:rose);
      }
      if(a.winter)rosette(a,54,-26,.65);
    });
    // Les techniciens longent la pente du bureau en verre devant la manette.
    const rewind=a.smooth((sin(phase*.72)-.55)/.4);
    const x=397+55*sin(phase*.72),edge=x=>487-(x-320)*142/233;
    const plugX=246+88*rewind,plugY=522-78*rewind;
    if(!f.quiet&&rewind>.75)label(a,"L’autre bout !",x,edge(x)-74,124);
    c.beginPath();c.moveTo(plugX,plugY);c.bezierCurveTo(292,556,322,edge(x)+8,x,edge(x)-12);
    c.lineWidth=9;c.strokeStyle=ink;c.stroke();
    c.lineWidth=2.6;c.strokeStyle=a.winter?"#4ba88c":"#6586c1";c.stroke();
    a.local(plugX,plugY,-.45*rewind,1,()=>{
      a.path("M-15-7H12V7H-15Z",a.winter?"#17555c":"#714777",2,gold);
      a.line(-7,-3,-7,3,2,a.cream);a.line(2,-3,2,3,2,a.cream);
      a.path("M-20-10L-15-7V7L-20 10Z",rose,1.5);
    });
    for(let i=0;i<2;i++){
      const step=x+i*34;
      runner(step,edge(step),.69,cos(phase*.72)>0?1:-1,i?gold:rose,()=>{
        line(14,-18,22,-21,6);line(20,-19,25,-20,3,a.cream);
      },f.quiet?0:1);
    }
    if(age("solo")<9){
      const txt=age("duo")<6?"EN DUO":a.winter?"DIRECT DE NOËL":"EN DIRECT";
      label(a,txt,490,485,155);a.dot(427,484,5,rose);
      c.save();c.globalAlpha=.22;local(490,515,0,1,()=>{c.scale(1,-.54);label(a,txt,0,0,155)});c.restore();
      if(age("duo")<6)for(let i=0;i<16;i++)line(584+i*9,485,584+i*9,483-29*abs(sin(phase*7+i)),6,cyan);
    }
  },true);
})();
