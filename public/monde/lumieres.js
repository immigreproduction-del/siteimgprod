/* Lumières placées sur le décor et traces au sol, sans copie de la scène.
   Le même motif de lumière est partagé par toutes les cartes de la session. */
(() => {
  "use strict";
  if(!window.WorldMaps.desktop)return;
  const lamps={
    kafville:[[226,223,135],[737,405,115],[1073,360,127],[1090,466,102]],
    plage:[[252,415,166],[863,350,112],[1158,248,172]],
    gare:[[265,392,183],[759,336,125],[1040,376,121]],
    foret:[[252,229,183],[379,496,75,"#93ffab"]],
    toits:[[212,252,131],[678,405,94],[954,468,133],[1120,440,108]],
    oasis:[[226,350,132],[454,385,141]],
    erg:[[714,512,134,"#ff8935",1]],
    sahara:[[214,300,91,"#ff9338",1],[323,297,85,"#ffb743",1]],
    saloon:[[413,435,96],[690,345,120],[1126,325,86]],
    armagare:[[229,356,166],[692,414,122]],
    armaville:[[562,397,136],[819,405,109]],
    armadillo:[[351,348,97],[769,436,134]],sherif:[[627,174,172],[185,362,105]],
    trone:[[699,308,148],[923,419,121]],qg:[[384,374,130],[855,452,113]],
    plateau:[[640,279,171,"#fbd056"],[228,385,132,"#e689ff"],[1077,385,132,"#82bbee"]],
    supermarche:[[186,188,153],[674,159,153],[1061,194,163]],
    chalet:[[1009,473,203,"#ff823d",1],[497,419,148]],
    pistes:[[624,384,146],[916,411,161]],station:[[492,411,187],[160,425,131]],
    lac:[[927,503,170],[727,536,117]],
    kafe:[[204,139,112],[548,153,119],[956,125,133]],
    coffre:[[645,253,216],[427,232,96],[856,236,96]],
    oubliettes:[[254,257,163,"#ff9750",1],[980,285,182,"#ff9857",1]],
    egouts:[[153,380,137,"#89f59f"],[704,488,121,"#4dd8a0"]],
    boite:[[317,451,181,"#ff4bb6"],[837,343,186,"#36caff"]],
    vieilleboite:[[468,294,141,"#ff5dbf"],[997,341,157,"#63cfff"]],
    studio:[[420,413,167,"#ff5fb8"],[903,394,189,"#56caff"],[1078,488,125]]
  };
  const sprites=new Map();
  function glow(c,x,y,rx,ry,color,strength){
    if(strength<.005)return;
    let tile=sprites.get(color);
    if(!tile){
      tile=document.createElement("canvas");tile.width=tile.height=192;
      const pen=tile.getContext("2d"),grad=pen.createRadialGradient(96,96,0,96,96,96);
      grad.addColorStop(0,color);grad.addColorStop(.28,color+"98");grad.addColorStop(.72,color+"23");grad.addColorStop(1,color+"00");
      pen.fillStyle=grad;pen.fillRect(0,0,192,192);sprites.set(color,tile);
    }
    c.globalAlpha=strength;c.drawImage(tile,x-rx,y-ry,rx*2,ry*2);
  }
  const footprints=Array.from({length:88},()=>({end:0}));
  const last=new WeakMap();
  const skip=new Set(["kafkanap","kafkuisine","kafsetup","telesiege"]);
  const dunes=new Set(["sahara","erg","armaville","armadillo","armagare"]);
  const quiet=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const calm=()=>window.kafMotionReduced??quiet?.matches;
  const TAU=2*Math.PI;
  let index=0,place="";
  function ground(c,map,t,crowd,lite,groundOf){
    if(skip.has(map.id)||map.drawsPeople)return;
    const sky=WorldSky.state(),east=sky.hour<12;
    if(map.id!==place){place=map.id;for(const m of footprints)m.end=0}
    c.save();
    for(const p of crowd){
      if(!p.body||p.vanish||(!p.player&&!p.isMe))continue;
      const b=p.body;
      if(b.swim||b.climb||b.sit||b.hover)continue;
      const x=b.x+(p.offsetX||0),y=b.y+(p.offsetY||0);
      if(!b.ground&&!map.depth&&!lite){
        let height=200;
        for(const floor of map.surfaces||[]){
          if(!Number.isFinite(floor.x1)||!Number.isFinite(floor.y1)||floor.hover||floor.water)continue;
          const yy=WorldPhysics.surfaceY(floor,x,t);
          if(yy!=null&&yy>=y)height=Math.min(height,yy-y);
        }
        if(height<200){
          c.fillStyle="#241931";c.globalAlpha=.24*(1-height/200);
          c.beginPath();c.ellipse(x,y+height,17-height*.046,3.8,0,0,TAU);c.fill();
        }
      }
      if(!b.ground)continue;
      if(!map.indoor&&sky.light>.25&&!b.aisle){
        const len=9+22*(1-sky.altitude),sign=east?1:-1;
        c.fillStyle="#33243f";c.globalAlpha=.15*sky.light;
        c.beginPath();c.ellipse(x+len*sign*.61,y+1,len,4.6,-sign*.07,0,TAU);c.fill();
      }
      if(!groundOf||calm()||Math.abs(b.vx)<44||b.gear||b.ground.stairs)continue;
      const material=groundOf(p);
      if(material!=="snow"&&material!=="sand")continue;
      const prev=last.get(p);
      if(prev&&prev.place===place&&Math.abs(prev.x-x)<(lite?47:29))continue;
      const foot=prev||{};foot.place=place;foot.x=x;foot.right=!foot.right;
      if(!prev)last.set(p,foot);
      const mark=footprints[index++%footprints.length];
      mark.x=x;mark.y=y+(foot.right?2:-2);mark.snow=material==="snow";
      mark.duration=mark.snow?7:dunes.has(map.id)?2.3:4;
      mark.end=t+mark.duration;mark.angle=b.d*(foot.right?.17:-.17);
    }
    for(const m of footprints){
      if(t>=m.end||t<m.end-m.duration)continue;
      c.globalAlpha=.4*Math.min(1,(m.end-t)/m.duration*1.6);
      c.fillStyle=m.snow?"#54729c":"#a96330";
      c.beginPath();c.ellipse(m.x,m.y,6,2.4,m.angle,0,TAU);c.fill();
      c.fillStyle=m.snow?"#ffffff":"#ffdc8a";
      c.beginPath();c.ellipse(m.x,m.y+2,5.6,1,m.angle,0,TAU);c.fill();
    }
    c.restore();
  }
  // Après le masque des premiers plans, ce calque ne contient que les
  // silhouettes visibles. La lumière se dépose côté lampadaire, une fois
  // par source même lorsque plusieurs visiteurs se croisent.
  function tint(c,map,ratio,t){
    const sources=lamps[map.id];
    if(!sources)return;
    const strength=Math.min(1,(.8-WorldSky.state().light)*2);
    if(strength<=0)return;
    const time=calm()?0:t;
    c.save();
    c.setTransform(ratio,0,0,ratio,0,0);
    c.globalCompositeOperation="source-atop";
    for(const [x,y,r,color="#ffbe67",fire] of sources){
      const flicker=fire?.9+.1*Math.sin(time*8.3):1;
      glow(c,x,y+r*.53,r*1.14,r*1.51,color,.41*strength*flicker);
    }
    c.restore();
  }
  function finish(c,map,t,crowd,lite,weather){
    if(skip.has(map.id))return;
    const sky=WorldSky.state(),night=1-sky.light;
    const quiet=calm(),time=quiet?0:t;
    const rays=!map.indoor?Math.max(0,1-Math.abs(sky.altitude-.08)*3.5):0;
    c.save();c.globalCompositeOperation="screen";
    if(rays&&!lite){
      const x=sky.hour<12?140:1140;
      glow(c,x,335,784,434,"#ff8e4a",rays*.19);
      glow(c,1280-x,355,520,382,"#b979ff",rays*.13);
    }
    const intensity=map.indoor?.145:night*.31;
    const sources=lamps[map.id];
    if(intensity&&sources){
      for(const [x,y,r,color="#ffbd5b",fire] of sources){
        const pulse=fire?1+.12*Math.sin(time*7)+.08*Math.sin(time*11.3):1;
        glow(c,x,y,r*pulse,r,color,intensity*pulse);
        if(!lite)glow(c,x,y+r*.48,r*.6,r*.92,color,intensity*.38);
      }
    }
    if(map.id==="sommet"&&night>.05&&window.WorldFete?.season?.()==="noel"){
      const flame=night*(.87+.08*Math.sin(time*5)+.05*Math.cos(time*7));
      glow(c,899,401,53,51,"#ff9742",.7*flame);
      glow(c,899,401,8,11,"#fff4bd",flame);
      glow(c,978,312,18,18,"#ffe779",.83*night);
      if(!lite)glow(c,929,376,45,38,"#ffb35f",.2*flame);
    }
    if(map.id==="sahara"&&night>.05){
      for(const x of [214,323])glow(c,x,x===214?300:297,12,16,"#ffe99a",night*.89);
      if(window.WorldFete?.season?.()==="noel"&&!lite)for(let k=0;k<11;k++){
        glow(c,190+k*15,278-k*.2,9,10,["#ffbd5b","#6deffd","#ff7b99"][k%3],night*.78);
      }
    }
    if(!lite&&(map.id==="boite"||map.id==="vieilleboite"||map.id==="plateau")){
      // Le halo suit les danseurs. Une seule passe par avatar, sans lecture des pixels.
      for(const p of crowd){
        if(!p.body?.dance||p.vanish)continue;
        const x=p.body.x+(p.offsetX||0),y=p.body.y+(p.offsetY||0);
        const hue=Math.sin(x*.007+time*2.7)>0?"#fa54bc":"#58dfff";
        glow(c,x,y-28,41,65,hue,.21+.06*Math.sin(time*5));
        glow(c,x,y+2,61,9,hue,.34);
      }
    }
    if(!lite&&weather&&!quiet){
      if(dunes.has(map.id)&&sky.altitude>.72&&Math.floor(t/210)%3===1){
        const heat=Math.sin(t%210/210*Math.PI);
        for(let i=0;i<8;i++){
          const x=100+151*i;
          c.globalAlpha=heat*.19;c.strokeStyle="#ffe6aa";c.lineWidth=2;
          for(let j=0;j<3;j++){
            const phase=(time*.48+j/3+i*.3)%1;
            const y=520-phase*85;
            c.globalAlpha=heat*.23*Math.sin(phase*Math.PI);
            c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+14,y-10,x-14,y-17,x+5,y-30);c.stroke();
          }
        }
      }
      if(map.id==="foret"&&night>.15){
        for(let i=0;i<13;i++){
          const x=155+i*76+Math.sin(time+i*13)*34,y=422+Math.cos(i*2.7+time*.86)*94;
          glow(c,x,y,16,16,"#deff7e",.54*night);
          c.fillStyle="#efffa0";c.beginPath();c.arc(x,y,2,0,TAU);c.fill();
        }
      }
    }
    c.restore();
  }
  window.KafLumieres={ground,finish,tint};
})();
