/* Petites scènes du Kafmonde. Les objets appartiennent au décor, derrière les joueurs.
   Horloge du lieu pour les cycles. Seuls les gestes déjà relayés déclenchent les gags. */
(() => {
  "use strict";
  if (!window.WorldMaps.desktop) return;
  const TAU = Math.PI*2, {sin,cos,abs}=Math;
  const ink="#28152e", cream="#fff1bc", gold="#ffbc36", rose="#fa5175", cyan="#61daea", brown="#984936";
  const pathCache = new Map();
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const loop = (n,len=1)=>((n%len)+len)%len;
  const smooth = n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)};
  let c,t,winter,people,scene,light,quality;
  const local=(x,y,r,s,fn)=>{
    c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);fn();c.restore();
  };
  function path(d,color,weight=2,outline=ink){
    let shape=pathCache.get(d);
    if(!shape){shape=new Path2D(d);pathCache.set(d,shape)}
    if(color){c.fillStyle=color;c.fill(shape)}
    if(weight){c.lineWidth=weight;c.strokeStyle=outline;c.stroke(shape)}
  }
  function oval(x,y,rx,ry,color,stroke=0,edge=ink,angle=0){
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.lineWidth=stroke;c.strokeStyle=edge;c.stroke()}
  }
  function line(x,y,x1,y1,w,color=ink){
    c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.lineWidth=w;c.strokeStyle=color;c.stroke();
  }
  const dot=(x,y,r,color,stroke=0)=>oval(x,y,r,r,color,stroke);
  const gleam=(x,y,r)=>local(x,y,0,r,()=>path("M0 -1Q.1 0 1 0Q.1 .1 0 1Q-.1 .1-1 0Q-.1 0 0-1","#fff9c8",0));
  function halo(x,y,r,color){
    if(quality===0)return;
    const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
    oval(x,y,r,r,g);
  }
  const shadow=(x,y,rx)=>oval(x,y,rx,rx*.19,"#3215384a");
  function hat(x,y,s,color){
    local(x,y,-.09,s,()=>{
      path("M-16 1Q-9-24 0-18L23-14Q9-11 13 3Z",color);
      path("M-14-4Q0-8 15-3Q21 2 15 5L-15 4Q-21-1-14-4Z",cream);
      dot(21,-13,5,cream,1.8);
    });
  }
  // Les figurants ont leur propre silhouette et ne sont jamais comptés parmi les joueurs.
  function runner(x,y,scale,dir,color,carry,pace=1){
    const step=sin(t*12)*pace;
    shadow(x,y+1,19*scale);
    local(x,y-abs(step)*3*scale,0,scale,()=>{
      c.scale(dir,1);
      for(const s of [-1,1])oval(s*8+step*6,-3-abs(Math.min(0,s*step))*6,7,4,ink);
      oval(0,-23,18,21,color,2.4);
      path("M-16-16Q0-6 16-16L13-9Q0-1-13-9Z","#00000032",0);
      oval(-14,-18+step*5,5,7,color,2);oval(16,-17-step*5,5,7,color,2);
      for(const i of [1,11]){oval(i,-28,5,6,"white",1.3);dot(i+1,-28,2.5,ink)}
      path("M3-20Q8-16 12-21",null,1.8);
      if(winter)hat(0,-41,.92,rose);
      else{path("M-17-35Q-5-56 13-38L20-36Q17-33-17-35Z",gold);line(-9,-42,-6,-43,2,cream)}
      if(carry)carry();
    });
  }
  function mug(x,y,s){
    local(x,y,0,s,()=>{
      oval(10,-6,6,5,null,3,cream);
      path("M-11-11H11Q10 1 6 2H-6Q-10 1-11-11Z",cream);
      oval(0,-11,11,3,brown,1.5);
      line(-6,-6,-5,-3,2,"white");
      if(quality)for(let i=0;i<2;i++){
        const u=loop(t*.65+i*.5);
        oval(i*6-4+sin(u*7)*4,-16-20*u,2+u*3,3+u*2,"rgba(255,251,226,"+(.55*(1-u))+")");
      }
    });
  }
  function sock(x,y,r,s){
    local(x,y,r,s,()=>{
      path("M-9-17H8V1Q24 1 22 11Q21 19 9 19H-1Q-10 18-9 10Z",winter?rose:"#b378eb",2.5);
      path("M-12-19H11V-10H-12Z",cream);
      line(-7,-3,6,-3,3,cream);line(-7,4,6,4,3,cream);
      path("M13 3Q24 4 21 13Q18 19 12 17Q7 11 13 3Z",cream,1.5);
    });
  }
  function suitcase(x,y,r,s){
    local(x,y,r,s,()=>{
      path("M-8-26V-34H8V-26",null,4);
      path("M-22-27H22Q26-27 26-21V-4Q26 0 21 0H-21Q-26 0-26-5V-21Q-26-27-22-27Z",winter?rose:"#b96e3e",2.5);
      for(const a of [-15,15]){line(a,-26,a,-1,5,ink);line(a,-26,a,-1,2.5,gold)}
      path("M-7-17 3-21 7-10-4-6Z",cream,1);dot(0,-14,2,rose);
    });
  }
  function envelope(x,y,r,s){
    local(x,y,r,s,()=>{
      path("M-22-14H22V14H-22Z",cream);path("M-21-13 0 3 21-13",null,1.5);
      dot(0,3,4,rose,1.5);
    });
  }
  function cap(x,y,r,s){
    local(x,y,r,s,()=>{
      path("M-20 1Q-16-21-11-20Q-1-15 10-20Q16-22 20 1Z","#b96c37");
      path("M-17-5Q0 0 17-5V1H-17Z",rose,1.5);
      path("M-30-4Q0 6 30-4Q28 10 0 10Q-28 10-30-4Z","#e49645");
      line(-19,3,-7,6,2,cream);
    });
  }
  function fish(x,y,s,dir){
    local(x,y,.1*sin(t*4),s,()=>{
      c.scale(dir,1);
      path("M-12 0-29-12-25 1-29 12Z",gold);
      oval(1,0,20,11,cyan,2);path("M-10-9Q-14-21 5-11Z",rose);
      dot(12,-2,5,cream,1.5);dot(14,-2,2,ink);line(-7,-6,-10,3,3,"#1d91b7");
    });
  }
  function flag(x,y,s,dir){
    local(x,y,dir*.15,s,()=>{
      c.scale(dir,1);line(0,0,0,-49,3);
      local(0,-48,sin(t*4)*.1,1,()=>{
        path("M0 0Q13 7 39 2L30 12 40 22Q20 27 0 20Z",winter?"#37ab94":rose);
        path("M12 5V17M21 5 12 11 22 18",null,3,cream);
      });
    });
  }
  function smallFox(x,y,s,dir,run){
    shadow(x,y,25*s);
    local(x,y-abs(sin(t*12))*run*4*s,0,s,()=>{
      c.scale(dir,1);
      local(-11,-9,.19*sin(t*6),1,()=>{
        path("M0 1Q-27 8-34-19Q-20-10-14-16Q-5-16 0 1Z","#f39348");
        path("M-31-16-18-13-24-9-19-4Q-28-7-31-16Z",cream,0);
      });
      for(const i of [-1,1])oval(i*(7+run*4*sin(t*12)),-3,6,3,ink);
      oval(-1,-12,16,10,"#ed8848",2);
      path("M-5-20-11-42 4-34Q10-36 17-32L28-40 24-19Q23-9 10-10Q-4-11-5-20Z","#ffa355");
      path("M-4-22Q7-21 10-15Q14-22 24-22Q19-5 5-12Z",cream,0);
      dot(5,-24,2.3,ink);dot(19,-24,2.3,ink);dot(12,-18,2.5,ink);
      if(winter)line(-4,-13,18,-10,5,"#db3459");
    });
  }
  function camera(x,y,angle,s){
    local(x,y,angle,s,()=>{
      path("M-20-11H-11L-8-16H6L10-11H20V14H-20Z","#595277");
      dot(1,1,11,gold,2);dot(1,1,7,"#343052",1.4);dot(4,-2,3,cyan);
      dot(-14,-5,2.8,rose);
    });
  }
  const near=(x,y,r)=>people.some(p=>abs(p.body.x-x)<r && abs(p.body.y-y)<110);
  const nudge=()=>scene.at>t-3.5?smooth((t-scene.at)*2)*(1-smooth((t-scene.at-2.5))):0;
  const clock=(period,offset=0)=>loop((t+offset)/period);
  const dash=(x0,x1,u)=>x0+(x1-x0)*smooth(u);
  function trail(x,y,n,color){
    if(!quality)return;
    for(let i=0;i<n;i++){
      const u=loop(t*.9+i/n);
      oval(x-45*u,y+6*sin(12*u+i),3*(1-u),3*(1-u),color);
    }
  }
  const scenes = {
    foret(){
      const u=clock(18), run=u<.37||u>.63, x=u<.5?dash(475,827,u/.37):dash(827,475,(u-.63)/.37);
      const leap=Math.max(0,1-((x-650)/172)**2);
      const y=545-leap*118-abs(sin(u*TAU*3))*6-nudge()*38;
      smallFox(x,y,.88,u<.5?1:-1,+run);
      if(light<.6||winter)for(let i=0;i<7;i++){
        const a=t*.95+i*2.7,px=x+sin(a)*(38+i*5),py=y-40+cos(2*a)*28;
        halo(px,py,12,"#d1ff8599");dot(px,py,2.6,"#efffaf");
      }
    },
    qg(){
      const x=667+sin(t*.72)*25;
      c.save();c.beginPath();c.arc(658,281,84,0,TAU);c.clip();
      c.globalAlpha=.74;smallFox(x,367-40*nudge(),1.85+sin(t*.9)*.3,-1,0);
      c.restore();
    },
    toits(){
      const a=clock(13),x=115+850*a, y=495-335*sin(a*Math.PI)+26*sin(a*22);
      sock(x,y,a*10+nudge()*5,1.05);trail(x,y,6,cream);
    },
    gare(){
      const u=clock(23),dir=u<.5?1:-1;
      const x=125+990*(.5-.5*cos(u*TAU));
      runner(x,552,.95,dir,cyan,()=>suitcase(-27,-2,.2*sin(t*12),.65));
      envelope(x-dir*56,502+sin(t*3)*13,.4*sin(t*4),.62);
      if(nudge())cap(x,489-65*nudge(),t*3,.65);
    },
    supermarche(){
      const a=clock(10),x=595+295*a;
      runner(550+270*a,590,.94,1,"#f2a353",()=>{line(9,-24,25,-20,4,cream)});
      for(let i=0;i<5;i++){
        const u=loop(a+i*.052),px=x+39*i,py=593-(28+45*nudge())*abs(sin(14*u+i));
        shadow(px,606,13);dot(px,py,13,winter?"#f78835":"#ffa12a",2);
        oval(px+4,py-13,6,3,"#62bd52",1.3,ink,-.6);dot(px-5,py-4,2.8,cream);
      }
    },
    kafe(){
      const a=t*.38, x=615+205*sin(a), dir=cos(a)>0?1:-1;
      runner(x,633,.95,dir,"#f7a7be",()=>{
        local(21,-20, .09*sin(t*5)+nudge()*.22,1,()=>{
          line(-20,0,25,0,5,ink);line(-19,-1,24,-1,2,gold);
          for(let i=0;i<4;i++) mug(i*1.6*sin(t*4),-2-12*i-(i===3?18*nudge():0),.95);
        });
      });
    },
    plateau(){
      const a=sin(t*.63),x=292+710*(a+1)*.5;
      line(x,52,x,103,4);line(x-8,53,x-8,96,2);
      camera(x,109,.22*a+.32*nudge(),1.3);
      if(nudge())gleam(x+27,96,10*nudge());
    },
    vieilleboite(){
      const u=clock(12);
      for(let i=0;i<3;i++){
        const x=470+i*118,y=627-20*abs(sin(t*3+i));
        c.save();c.globalAlpha=.56+nudge()*.38;
        runner(x,y,1.18,cos(t*3+i)>0?1:-1,[cyan,rose,gold][i]);
        c.restore();
      }
      gleam(470+240*u,520-60*sin(u*Math.PI),10);
    },
    boite(){
      const x=500+180*sin(t*.4);
      for(let i=0;i<3;i++){
        const u=loop(t*.42+i/3);
        oval(x,610,44+u*120,12+u*32,null,4,[rose,cyan,gold][i]);
      }
      for(const p of people)if(p.body.dance){
        const {x,y}=p.body;
        halo(x,y-30,68,"#ef65fe66");gleam(x+29,y-50+12*sin(t*5),7);
      }
    },
    oubliettes(){
      const x=608+90*sin(t*.7);
      local(x,495-22*nudge(),.13*sin(t*3),1,()=>{
        path("M-43-32 40-28 45 26-39 31Z",cream);
        path("M-26 7Q-34-22 3-15Q31-8 23 10Q20 21-10 16L-2 9M-10 16-4 23",null,3,brown);
        line(-28,-7,-17,4,3,rose);line(-18,-6,-27,4,3,rose);
        dot(-41,1,7,gold,1.8);dot(43,3,7,gold,1.8);
      });
    },
    egouts(){
      const u=clock(16),x=90+1060*u;
      for(let i=0;i<3;i++)oval(x-24*i,609+i*5,27-i*4,5,null,2,"#b8ec979c");
      local(x,596+5*sin(t*3),sin(t*3)*.07,1,()=>{
        path("M-42-10Q0-1 42-10L26 10H-25Z",brown);
        line(0,-8,0,-72,4);sock(15,-51,-.4+nudge(),1.35);
      });
    },
    trone(){
      const x=707+105*sin(t*.6);
      runner(x,552,1,cos(t*.6)>0?1:-1,"#af7bcf",()=>{
        line(-22,-45,22,-45,6,gold);
        local(0,-50-13*nudge(),.07*sin(t*4),.8,()=>{
          path("M-20 0-25-23-12-13 0-27 12-13 25-23 20 0Z",gold);dot(0,-11,5,rose,2);
        });
      });
    },
    kafkanap(){
      const a=clock(19),x=331+615*(.5-.5*cos(a*TAU));
      runner(x,604-14*nudge(),.85, a<.5?1:-1,cyan,()=>{
        path("M-17-24H20V-3H-17Z",ink);
        for(let i=-12;i<=13;i+=9)line(i,-23,i+4,-28,4,cream);
        line(-11,-14,12,-14,1.7,cream);line(-11,-9,4,-9,1.7,cream);
      });
    },
    kafkuisine(){
      const x=703+54*sin(t*1.15);
      local(x,424+6*sin(t*2)-16*nudge(),.11*sin(t*3),1.25,()=>{
        runner(0,0,.54,1,gold,null,0);mug(0,12,1.5);
      });
      if(nudge())sock(517,465-91*nudge(),t,.8);
    },
    kafsetup(){
      const x=600+124*sin(t*.53);
      c.beginPath();c.moveTo(341,513);c.bezierCurveTo(505,600,x-74,504,x,543);c.lineWidth=4;c.strokeStyle="#291a3d";c.stroke();
      runner(x,558,.72,cos(t*.53)>0?1:-1,rose,()=>{line(12,-17,30,-21,8);line(28,-21,36,-24,5,gold)});
      if(nudge())gleam(x+24,540,nudge()*12);
    },
    plage(){
      const u=clock(14),x=78+1115*u,y=231-95*sin(Math.PI*u)+28*cos(t*1.4);
      const wing=sin(t*7)*14;
      local(x,y,.12*sin(t*1.4),1.1,()=>{
        path("M-20-4-34-9-29 2Q-8 19 15 7L22-2Q21-18 6-10Q2-8 2-1Z","#fffefa");
        path("M18-7 33-4 19 0Z",gold);dot(14,-7,2.2,ink);
        local(-3,0,.035*wing,1,()=>path("M-13 1Q-27-13-22-26Q-11-23 6-4Q3 6-13 1Z","#d2e7fb"));
        line(23,1,25,14,4,gold);
      });
      if(u>.4&&u<.72){
        const v=(u-.4)/.32;line(540+v*116,250+v*v*255,558+v*116,242+v*v*255,6,gold);
        if(v>.55)fish(680-76*v,555-60*sin((v-.55)*7),.62,-1);
      }
    },
    oasis(){
      const x=345+130*sin(t*.73);
      c.save();c.globalAlpha=.8;
      fish(x,573+14*sin(t*2),.82,cos(t*.73)>0?1:-1);
      for(let i=0;i<4;i++)oval(370,542+i*7,48+26*i+sin(t*3)*10,7+i*2,null,1.7,"#c9ffffb8");
      c.restore();
      if(near(400,580,140))fish(323-123*sin(t*.73),583-6*sin(t*2),.63,cos(t*.73)>0?-1:1);
    },
    erg(){
      const x=347+300*(.5-.5*cos(t*.6));
      const d=sin(t*.6)>0?1:-1;
      smallFox(x-58*d,547,.83,d,1);
      local(x,525,t*2,1,()=>{
        dot(0,0,18,"#c77539",2.3);path("M-10-7Q4-18 9-5T-3 6Q-7-4 1-4",null,2,"#88452e");
      });
      oval(x-23*d,534,9,7,"#4d487e",2);
    },
    sahara(){
      const x=1240-clock(15)*1180,y=468+32*sin(x*.009);
      for(let i=0;i<8;i++)oval(x+i*31,y+sin(i*3)*11,9,4,"#9f532662",0,ink,.2);
      local(x,y,-.26+.2*sin(t*3),1,()=>{
        line(0,1,0,-84,6,brown);
        path("M-48-66-31-83H42V-49H-31Z","#c78648");
        path("M-29-66H23M-14-75-29-66-14-58",null,4,cream);
      });
      trail(x,y,8,"#fddb84");
    },
    armadillo(){
      const x=483+120*sin(t*.48);
      runner(x,588,.95,cos(t*.48)>0?1:-1,"#9dcbe3",()=>{
        mug(23,-17,1.3);
        path("M-2-39Q-2-55 12-54Q19-52 16-43Z",cream);
        line(4,-48,11,-48,2,rose);line(8,-51,8,-45,2,rose);
      });
    },
    armaville(){
      const u=clock(10),x=256+690*u,y=602-abs(sin(Math.PI*3*u))*(78+122*nudge());
      shadow(x,612,27);cap(x,y,u*TAU*3,1.13);
      trail(x,y,8,"#edbd7d");
    },
    saloon(){
      const x=625+225*sin(t*.41);
      runner(x,622,.9,cos(t*.41)>0?1:-1,"#d68855",()=>{
        cap(0,-41,-.09,.77);line(-24,-21,28,-21,4);
        for(const i of [-1,1])mug(13*i,-24-7*nudge(),.85);
      });
    },
    sherif(){
      const u=clock(10),x=287+565*u;
      envelope(x,414-98*sin(u*Math.PI)+17*sin(u*23),sin(t*2)*.7,.98);
      if(nudge())gleam(430,405,9*nudge());
    },
    armagare(){
      const x=695+136*sin(t*.45), y=542;
      runner(x,y,.85,cos(t*.45)>0?1:-1,"#b983ce",()=>envelope(20,-20,.2,.67));
      for(let i=1;i<4;i++)envelope(x-i*62,y-37-22*sin(t*3+i),.23*cos(i+t),.6);
    },
    pistes(){
      const v=clock(17),x=598+205*(.5-.5*cos(v*TAU));
      runner(x,601,.86,v<.5?1:-1,rose,()=>suitcase(32,-1,-.12,.89));
      if(nudge())hat(x,539-34*nudge(),.8,cyan);
    },
    telesiege(){
      const u=clock(14);
      runner(291,141,.73,-1,"#da6f46",()=>camera(15,-27,.14*sin(t*4),.58),0);
      if(u<.16)gleam(279,118,9*sin(u/.16*Math.PI));
    },
    station(){
      const dir=cos(t*.7)>0?1:-1;
      runner(724,571,.97,dir,cyan,()=>flag(12,-19,1,1),0);
    },
    chalet(){
      const u=clock(9),x=421+45*sin(u*TAU);
      const y=512-38*nudge()-18*sin(u*TAU*2);
      runner(x+28,y-7,.76,-1,cyan,null,0);
      c.beginPath();c.moveTo(338,545);c.quadraticCurveTo(404,584,x,y);c.strokeStyle="#e49a23";c.lineWidth=5;c.stroke();
      c.strokeStyle="#ffee9e";c.lineWidth=2;c.stroke();
      local(x,y,.6,.84,()=>{line(0,0,0,-32,4);path("M-10-7L10-10 14 3-8 9Z",gold);dot(4,-2,2,"#b94e21")});
    },
    piste(){
      const u=clock(12),x=920-u*622,y=370+187*u-abs(sin(u*9))*43;
      smallFox(x,y,.85,-1,1);trail(x,y,10,"#fff");
    },
    lac(){
      const x=780+235*sin(t*.62),dir=cos(t*.62)>0?1:-1;
      c.save();c.globalAlpha=.62;
      fish(x,589+13*sin(t*2)-45*nudge(),.95,dir);
      c.restore();trail(x,571,6,"#defbff");
    },
    sommet(){
      const x=359+19*sin(t*.6);
      runner(x,260,.61,cos(t*.6)>0?1:-1,rose,()=>flag(0,-29,1.45,-1),.3);
      if(nudge())gleam(x,211,nudge()*8);
    }
  };
  function draw(ctx,map,time,crowd,lite){
    const play=scenes[map.id];
    if(!play||(window.kafMotionReduced??reduced?.matches)||!Number.isFinite(time))return;
    c=ctx;t=time;
    winter=window.WorldFete?.season()==="noel";
    light=window.WorldSky.state().light;
    quality=lite?0:1;
    if(scene?.id!==map.id)scene={id:map.id,at:-Infinity,was:new WeakMap()};
    people=crowd.filter(p=>p.body&&!p.vanish&&(p.player||p.isMe));
    for(const p of people){
      const b=p.body,was=scene.was.get(p);
      const use=b.k & (window.WorldPhysics.KEY.up|window.WorldPhysics.KEY.down);
      if(was && ((!was.use&&use)||was.landed!==b.landed||(!was.dance&&b.dance)))scene.at=t;
      const last=was||{};
      last.use=use;last.landed=b.landed;last.dance=b.dance;
      if(!was)scene.was.set(p,last);
    }
    c.save();c.lineJoin="round";c.lineCap="round";
    try{play()}finally{c.restore();c=null;people=null}
  }
  window.KafScenes=Object.freeze({draw,ids:Object.freeze(Object.keys(scenes))});
})();
