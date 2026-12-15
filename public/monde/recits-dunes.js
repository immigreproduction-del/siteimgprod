// dunes · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function breakers(f,a){
    const t=f.quiet?0:f.elapsed, w=a.winter;
    const foam=w?"#e1f9ff":"#e0ffec", crest=w?"#8daedb":"#45c5ab", depth=w?"#365f9f":"#208797";
    a.local(944,509+3*sin(t*1.1),-.018*sin(t*1.1),1,()=>{
      a.path("M-113 19C-60 12-51-17-23-50C0-80 32-87 60-72C91-56 77-24 58-19C71-44 44-50 26-35C6-18 17 2 45 12Q70 22 107 11Q88 41 22 43Q-72 47-113 19Z",depth,2,"#235e8b");
      a.path("M-102 21C-52 15-49-32-16-60C17-92 59-87 75-62C84-46 75-26 58-19C72-44 40-53 21-33C-2-9-24 32-102 21Z",crest,0);
      a.path("M-61 7C-29-12-29-57 13-72Q49-89 73-64Q85-49 70-32Q73-57 47-61Q15-67-11-34Q-27-13-61 7Z",foam,0);
      a.path("M-47 20C-24 9-14-14-7-25M69 4Q48 0 42-19M33 25Q59 35 87 23M-14 31Q6 36 28 35",null,2.1,foam);
      a.path("M-110 25Q-83 43-59 35Q-50 31-37 34M44 12Q61 24 106 11",null,3.8,foam);
      for(const [x,y,r,p] of [[81,-67,4,.2],[67,-91,3,1],[43,-97,4,2],[96,-80,2.5,2.7],[101,-44,3.5,4],[110,-22,2,5],[-95,12,4,6]])a.dot(x+3*sin(t*2+p),y+5*sin(t*1.6+p),r,foam);
    });
    for(const [x,y,s] of [[372,529,.68],[534,550,.78],[838,554,.77],[1027,561,.52]]){
      a.local(x+5*sin(t*.8+x),y+3*cos(t*1.4+x),0,s,()=>{
        a.path("M-78 3Q-58-6-40-2Q-22 3-10-3Q11-13 34-4Q50 2 76-5Q61 9 38 8Q16 3 0 11Q-16 17-44 9Q-57 6-78 3Z",foam+"af",0);
        a.path("M-50 16Q-34 19-24 16M28 17Q48 20 57 16",null,1.9,foam);
      });
    }
  }

  function lotusBasin(f,a){
    const t=f.quiet?0:f.elapsed,w=a.winter;
    const foam=w?"#dbfaff":"#e2ffd8", water=w?"#96d4fd":"#49d8bd";
    a.local(1049,464,.027*sin(t*1.8),1,()=>{
      a.path("M-21-46Q4-50 27-43Q22-27 4-14Q-9-3-15 18Q-22 42-57 65Q-78 77-104 74Q-68 57-58 24Q-43-10-21-46Z",w?"#528cbd":"#319f9b",2,water);
      a.path("M-13-45Q-20-23-35-6Q-47 14-50 29Q-57 52-78 66M13-43Q4-23-13-8Q-28 1-30 20Q-36 37-54 52",null,4,foam);
      a.path("M-53 65Q-85 83-121 71M-67 81Q-104 95-134 84M-20-46Q7-51 28-43",null,3,foam);
      for(const [x,y,r] of [[-85,64,5],[-106,55,3],[-112,71,2.3],[-50,57,3],[-59,43,2]])a.dot(x,y+5*sin(t*3+x),r,foam);
    });
    for(const [x,y,s,tilt] of [[558,552,.77,-.12],[654,583,1.12,-.09],[798,573,.88,.14],[895,548,.62,-.13]]){
      a.local(x,y+3*sin(t*1.65+x),tilt+.044*sin(t*1.45+x),s,()=>{
        a.oval(-2,9,47,10,null,2,foam+"9a");
        a.path("M17 1Q36-17 58-5Q76 3 55 11Q31 20 11 12L37 5Z",w?"#72bfc7":"#62aa72",2);
        a.path("M-50 5Q-67-11-36-14Q-6-15 3 3Q-12 17-36 13L-23 4Z",w?"#65aca9":"#498451",2);
        a.path("M-3 5Q-29-1-36-24Q-16-30-5-14Q-19-33-3-49Q15-45 12-23Q23-39 41-33Q42-13 23-5Q44-14 49 1Q29 19 1 11Z",w?"#897fc6":"#d8649f",2);
        a.path("M-3 8Q-37 3-46-13Q-19-14-8-4Q-14-18-1-32Q12-26 15-7Q27-14 40-7Q28 9 5 12Z",w?"#b5dcff":"#ff9bb9",1.3);
        a.path("M-7 6Q-17-9-6-14Q4-7 4 2Q5-14 17-14Q22-3 7 9Z",w?"#f2faff":"#fff0c1",1.2);
        a.dot(4,4,3.8,a.gold);
      });
    }
  }

  function camel(a,x,y,scale,phase,moving){
    const w=a.winter;
    a.local(x,y,0,scale,()=>{
      a.oval(-3,4,61,6,w?"#2d294b85":"#73423858");
      for(const [lx,ly,angle] of [[-43,-46,.25],[-29,-42,-.22],[24,-43,-.22],[39,-50,.2]]){
        a.local(lx,ly,angle+(moving?.15*sin(phase+lx):0),1,()=>{
          a.path("M-7 0H7L5 22 2 44H11L10 50H-5L-5 25Z",w?"#987e96":"#b77b50",2);
        });
      }
      a.path("M-57-52Q-60-80-41-88Q-25-103-8-85Q4-109 24-89Q37-73 47-71Q49-91 62-116Q69-127 89-122L106-112Q108-101 96-98L79-106Q67-81 64-58Q55-37 25-35H-23Q-47-35-57-52Z",w?"#bea3a8":"#cc9561",2.5);
      a.path("M-56-63Q-68-57-67-44L-72-40M75-119L71-132Q80-135 84-122M91-117L92-126Q100-126 99-117",w?"#9b7895":"#a46748",2.2);
      a.path("M-51-63Q-44-44-21-42Q0-34 25-43Q46-45 56-55",null,2,w?"#746383":"#9d624c");
      a.path("M-41-82Q-15-72 28-83L36-50Q1-38-37-52Z",w?"#2c7471":"#913e67",2.2);
      a.path("M-41-76Q-6-64 29-78M-37-57Q-1-46 34-55",null,2.1,a.gold);
      a.path("M-23-65-13-71-3-63-13-55ZM5-63 15-71 25-63 15-55Z",w?"#d96764":"#ffb96e",1.1);
      a.path("M-27-80L-26-96Q-8-103 15-96L23-81Z",w?"#ad4f5c":"#a46749",1.9);
      a.path("M-22-91H16M-7-97V-81",null,2.4,a.gold);
      a.path("M82-107Q94-103 98-106M64-88Q76-83 82-105",null,1.8,w?"#efb164":"#76444e");
      a.dot(89,-114,2.5,a.ink);
      if(w){
        a.path("M56-93Q66-87 72-92L70-84Q61-80 54-85L49-67 43-68 48-86Z","#bc555c",1.55);
        a.dot(68,-82,3.7,a.gold);a.halo(68,-82,15,"#ffca7b91");
      }
    });
  }

  function ergArrival(f,a){
    const t=f.quiet?0:f.elapsed;
    const floor=x=>f.map.sceneFloor?.(x)??548;
    for(const [x,s,p] of [[570,.68,2],[438,.9,1],[299,1,0]]){
      const X=x+(f.quiet?0:11*sin(t*.36-p*.23));
      camel(a,X,floor(X)-3,s,t*2+p,!f.quiet);
    }
  }

  function sandRibbons(f,a){
    const w=a.winter,t=f.quiet?0:f.elapsed;
    const colors=w?["#aa8dd58a","#e3aed672","#fff2bf88"]:["#e1774578","#fbb351a8","#fff09cba"];
    a.local(675,370+5*sin(t*.75),.03*sin(t*.43),1,()=>{
      a.path("M-553 26Q-426-44-307-19Q-157 16-53-36C107-111 223-153 393-113Q470-95 581-112Q512-70 391-88C222-114 128-58 7-6Q-130 55-299 10Q-426-22-553 26Z",colors[0],0);
      a.path("M-454-1Q-367-34-272-7Q-149 27-56-22C112-109 209-135 373-107Q446-95 531-100Q451-83 371-93C212-114 122-71-34-8Q-159 43-277 4Q-372-26-454-1Z",colors[1],0);
      a.path("M-236 2Q-142 28-41-20Q65-71 127-87M193-103Q267-126 363-104M415-94Q466-87 510-94",null,2.2,colors[2]);
    });
    const dust=[[580,326],[616,312],[650,300],[710,279],[765,264],[838,256],[870,257],[919,268],[983,279],[1075,267]];
    for(const [i,[x,y]] of dust.entries()){
      const X=x+11*sin(t*.62+i),Y=y+8*sin(t*1.3+i);
      a.oval(X,Y,7+i%3*3,1.45,colors[2],0,a.ink,-.22);
    }
  }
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
  const night=a=>1-a.light;
  function ray(f,a){
    const t=f.quiet?0:f.elapsed;
    const x=735+106*sin(t*.58);
    const swimmer=f.people.some(p=>p.body.swim&&abs(p.body.x-x)<112);
    const y=608+12*sin(t*.78)+(swimmer?9*sin(t*2):0);
    // Arrondir les coordonnées des tracés réutilisés au quart de pixel.
    const wing=Math.round(sin(t*(swimmer?4.8:2.5)+.6)*44)/4;
    const color=a.winter?"#63adb9":"#458d91";
    a.local(x,y,.06*sin(t*1.6),.95,()=>{
      a.c.scale(cos(t*.58)>=0?1:-1,1);
      a.c.globalAlpha=.91;
      a.path(`M-12 9Q-41 22-62 6Q-75-3-88 4M-16 10Q-43 27-65 10`,null,2.1,a.ink);
      a.path(`M-20 1Q-8-12-29 ${-27-wing}Q-4-25 16-10Q41-16 55-2Q42 18 15 14Q-3 15-46 ${21-wing}Q-38 10-20 1Z`,color,2.3);
      a.path(`M-24 ${-24-wing}Q-11-14 3-9M-42 ${19-wing}Q-20 16 0 8M18 11Q43 10 54-2`,null,2.05,a.winter?"#bef6e8":"#94d9d3");
      for(const [sx,sy,r] of [[-8,3,2.9],[1,-3,2.25],[9,5,3],[16,-6,2.4],[25,4,2.1]]){
        a.dot(sx,sy,r,a.winter?"#cfefdb":"#c3e8b3");
      }
      a.oval(33,-5,4.7,3.8,"#f8f2bf",1.3);
      a.dot(35,-5,1.8,a.ink);
      if(night(a)>.4)a.halo(7,3,34,"#87e2d35e");
    });
  }
  register("plage","Le vol du déjeuner","Plonge sous la mouette, près des poissons à gauche du toboggan.","Un ami peut rebondir sur le tremplin pendant que la pieuvre sort de l’eau.",(f,a)=>{
    breakers(f,a);
    const {t,age,act}=f,u=a.loop(t/14);
    for(const v of f.changed){
      if(v.b.swim&&abs(v.x-603)<103&&(v.dive||v.down)&&u>.32&&u<.91)act(v.p,4);
      if(v.b.bounced!==v.old.bounce&&abs(v.x-800)<35&&age("solo")<5&&v.p!==f.actor("solo"))act(v.p,5,f.actor("solo"));
    }
    const phase=f.quiet?0:t,flight=f.quiet?.46:u;
    const solo=age("solo"),duo=age("duo"),drop=a.smooth((flight-.73)/.17);
    const perch=a.winter?(f.quiet?1:a.smooth((flight-.76)/.095)*(1-a.smooth((flight-.89)/.07))):0;
    const grab=f.quiet?0:1-a.smooth(flight/.13);
    const plate=f.map.sceneLunch??[245,475];
    const returnFlight=a.smooth((flight-.75)/.25);
    const flyX=plate[0]+(1053-plate[0])*a.smooth(flight/.75)*(1-returnFlight);
    const flyY=318-98*sin(flight*PI)+8*cos(phase*3)+(plate[1]-332)*returnFlight**4;
    const x=flyX*(1-perch)+528*perch;
    const y=(flyY*(1-grab)+(plate[1]-14)*grab)*(1-perch)+449*perch;
    const surf=f.map.waters?.[0]??{y:550,x2:1074};
    const turnAt=.9;
    for(let i=0;i<7;i++){
      const v=a.loop(phase*.17+i/7),px=603+344*v,py=surf.y+12+i%3*26+4*sin(phase*2+i);
      a.oval(px,py,12+11*v,2.4,null,1.4,a.winter?"#b6e0f9b0":"#a1f3ebd0");
    }
    for(let i=0;i<3;i++){
      const turn=flight<turnAt?1:-1;
      const drift=35*(flight<turnAt?flight/turnAt:(1-flight)/(1-turnAt));
      const tilt=.12*sin(phase*4+i);
      a.local(605+i*60+drift+4*sin(phase*1.6+i*.22),surf.y+18+i%3*22,tilt,.69+i%2*.14,()=>{
        a.c.globalAlpha=a.winter?.81:.72;
        a.c.scale(turn>=0?1:-1,1);
        const body=a.winter?"#70cce5":"#39bcae";
        a.path("M-12 0-28-12-24 0-27 12Z",a.winter?"#a3d8e6":a.gold,1.6);
        a.oval(1,0,18,10,body,1.7);
        a.path("M-10-6Q-8-16 5-7M-9-5-6 4",null,2,a.cream);
        a.dot(10,-2,3.8,a.cream,1);a.dot(12,-2,1.7,a.ink);
      });
    }
    ray(f,a);
    for(const [i,sx] of [250,306,380].entries())shell(a,sx,537-i*4,-.21+i*.25,.63+i*.06);
    if(flight<.06||flight>.8){
      a.oval(plate[0],plate[1],17,4,a.cream,1.4);
      if(flight<.045||flight>.94)snack(a,plate[0],plate[1]-7,0,.61);
    }
    if(x>593&&x<surf.x2-44)
      a.oval(x+20,surf.y+2,22,4,a.winter?"#dcecff50":"#ecf7d542",1.2,"#dff5fe80");
    a.local(x,y,.1*sin(phase*3),1.2,()=>{
      if(flight>.78&&perch<.5)a.c.scale(-1,1);
      a.path("M-20-4-34-9-29 2Q-8 19 15 7L22-2Q21-18 6-10Q2-8 2-1Z","#fffefa");
      a.path("M18-7 33-4 19 0Z",a.gold);a.dot(14,-7,2.2,a.ink);
      a.local(-3,0,.53*sin(phase*7)*(1-perch)+perch*.63,1,()=>{
        a.path("M-13 1Q-33-16-28-33Q-18-28-16-19Q-13-21-9-15L6-4Q3 6-13 1Z","#d2e7fb");
        a.path("M-27-29-19-20M-24-20-13-11M-16-13-8-7",null,1.6,"#8299b6");
      });
      if(a.winter){
        a.hat(10,-10,.55,a.rose);
        a.path("M1 0Q15 4 20-1L22 4Q13 11 1 4L-9 12-10 7Z","#4ab69c",1);
      }
      if(flight>.04&&flight<.76&&perch<.5)snack(a,25,11,.2*sin(phase*5),.64);
      if(perch>.48)for(const leg of [-15,-5]){
        a.path(`M${leg} 7l2 8h7`,null,1.6,a.gold);
      }
    });
    if(f.quiet)return;
    if(duo<5){
      const k=a.smooth(duo/2.5);
      const dish=f.map.sceneFriteAt?.(t,duo)??[239,470];
      if(k<1)a.oval(796-193*k,surf.y+2,4+89*k,2+14*k,null,3,"#aeffff");
      if(k<1)frite(a,603+(dish[0]-603)*k,537+(dish[1]-537)*k-242*sin(k*PI),k*PI*3,.91);
      else{
        a.oval(dish[0],dish[1]+4,16,5,a.cream,1.4);
        frite(a,dish[0],dish[1],-.14,.8);
      }
    }else if(flight>.73){
      const X=1019-416*drop,Y=245+(surf.y-245)*drop*drop;
      frite(a,X,Y,t*2,.76);
      if(flight>turnAt)a.oval(X,surf.y+3,4+24*drop,2+4*drop,null,1.8,a.cream);
    }
    if(solo<5){
      const k=sin(solo*PI/5),reach=sin(solo*PI/5)**2;
      a.local(635,607-64*k,.1*sin(t*7),Math.max(.05,k),()=>{
        for(let i=-2;i<=2;i++)a.line(i*6,7,i*14,18+sin(t*8+i)*6,7,"#ff748e");
        a.local(-20,-6,reach,1,()=>{
          a.path("M1 0Q-26 7-25-16T-40-26",null,8,"#ff748e");
          a.dot(-40,-26,4,"#ffc5b5");
        });
        a.oval(0,0,22,19,"#ee6388",2);
        for(let i of [-1,1]){a.dot(i*8,-3,6,"white",1.3);a.dot(i*8-2,-2,3,a.ink)}
      });
      const turtle=a.smooth(solo/4);
      const X=746-136*turtle,Y=surf.y+49+16*turtle;
      a.oval(X,Y+10,25,3,"#307d8b63");
      a.local(X,Y,.05*sin(solo*6),.84,()=>{
        a.oval(14,8,11,4,"#73ac65",1.5,a.ink,-.5);
        a.oval(-9,8,10,4,"#96c87c",1.5,a.ink,.5);
        a.dot(-21,-1,8,"#a6cb69",1.8);a.dot(-24,-3,1.8,a.ink);
        a.oval(1,0,19,11,"#528c68",2);
        a.path("M-12 3-7-6H4L11 1 4 8H-5Z",null,1.65,"#aed28b");
      });
    }
  },true);

  function dateLights(f,a){
    const t=f.quiet?0:f.elapsed;
    const dark=night(a);
    a.path("M593 349Q725 469 865 376",null,3.1,"#66473f");
    a.path("M595 351Q725 472 865 378",null,1.2,"#b3814d");
    for(let i=0;i<8;i++){
      const u=(i+1)/9;
      const x=593+272*u;
      const y=(1-u)**2*349+2*u*(1-u)*469+u*u*376;
      const swing=.12*sin(t*2.7+i*.54);
      a.local(x,y,swing,.86,()=>{
        a.line(0,0,0,10,1.8,a.ink);
        const color=a.winter?["#c35153","#65a08d","#e9ac60"][i%3]:["#e9a658","#5ba7a0","#c47173"][i%3];
        a.path("M-6 10Q-14 17-11 25L0 33 11 25Q14 17 6 10Z",color,1.85);
        a.path("M-3 12Q-9 20-4 26L0 29 4 26Q8 21 3 12Z",dark>.4?"#ffe6aa":"#f2cd84",1.1);
        a.line(-4,10,4,10,2,"#865b48");
        if(dark>.23)a.halo(0,21,24+2*sin(t*2+i),"#ffd0757b");
        if(a.winter)a.gleam(1,21,4);
      });
      if(dark>.35)a.oval(x,542+i%3*13,13+i%2*4,2.2,i%3===1?"#9df9e291":"#ffe9b680");
    }
  }

  register("oasis","Le mirage affamé","Entre dans le bassin entre les palmiers et plonge sous le reflet.","Nagez l’un vers l’autre sous les palmes.",(f,a)=>{
    lotusBasin(f,a);
    for(const v of f.changed){
      if(!v.b.swim||v.x<493||v.x>930)continue;
      if(v.dive||v.down)f.act(v.p,3);
      const q=f.other(v.p,b=>b.swim&&abs(b.x-v.x)<175&&b.vx*v.b.vx< -150);
      if(q)f.act(v.p,6,q);
    }
    const phase=f.quiet?0:f.t;
    const X=670+126*sin(phase*.63),rise=f.age("solo"),d=f.age("duo");
    dateLights(f,a);
    for(let i=0;i<4;i++){
      const x=581+90*i, y=557+11*(i%2);
      a.oval(x,y,33+5*sin(phase*1.55+i),4,null,1.4,a.winter?"#b5fbeaa0":"#f3ffe597");
    }
    if(a.winter)for(let i=0;i<6;i++){
      const v=f.quiet?.46:a.loop(phase*.52+i/6),x=553+i*61+5*sin(phase*1.8+i);
      a.local(x,476+58*v,0,1,()=>{
        a.c.globalAlpha=clamp((1-v)*1.6);
        if(v<.84)a.gleam(0,0,5-3*v);
        else a.oval(0,0,2+9*(v-.84),1,null,1,a.cream);
      });
    }
    const water=f.map.waters?.[0]??{x1:439,x2:971,y:524,bottom:619};
    const mirrored=d<6;
    const spread=mirrored?a.smooth(d/.72)*a.smooth((6-d)/.72):0;
    const reveal=rise<3.6?(rise<.44?1-a.smooth(rise/.44):a.smooth((rise-1.6)/2)):1;
    const targets=mirrored?[X-69*spread,790+52*sin(phase*.63+1.25)]:[X];
    a.c.save();
    a.c.beginPath();a.c.rect(water.x1,water.y,water.x2-water.x1,water.bottom-water.y);a.c.clip();
    for(let n=0;n<targets.length;n++){
      const x=targets[n],alpha=(.61+night(a)*.24)*(mirrored?(n===1?spread:1):reveal);
      a.c.globalAlpha=alpha;
      a.local(x,566,.035*sin(phase*1.8),1,()=>{
        a.c.scale(1,-.45);
        a.oval(0,8,66,33,a.winter?"#81f1de78":"#ffcf6f68",2,"#c4f6e1");
        snack(a,0,0,.12*sin(phase*3),1.95);
      });
      a.c.globalAlpha=(mirrored?spread:1-reveal)*.65;
      for(let i=0;i<5;i++){
        const w=17+sin(phase*3+i)*8+i*7;
        a.line(x-w,550+i*8,x+w,550+i*8,2.5,i%2?a.cyan:a.cream);
      }
    }
    a.c.restore();
    for(let i=0;i<3;i++){
      const x=514+39*i,y=532+3*sin(phase*3+i);
      const look=mirrored&&d>.9+i*.12&&d<2.6+i*.12?(i===2?-1:1):Math.sign(670+126*sin((phase-i*.22)*.63)-x);
      a.oval(x,y+3,19,4,null,1.4,"#cbfae065");
      a.oval(x,y,15,7,"#65af4a",1.5);
      for(const side of [-1,1]){
        a.dot(x+side*7,y-6,5,"#f9ffc9",1.6);
        a.dot(x+side*7+2*look,y-6+sin(phase-i),2.5,a.ink);
      }
      if(a.winter){
        const bubble=a.loop(phase*.46+i*.19);
        a.oval(x+3+6*bubble,y-12-23*bubble,3.8,3.8,null,1.4,"#b8f5e1");
      }
    }
  },true);

  function wellCanopy(f,a){
    const t=f.quiet?0:f.elapsed;
    const lift=2.2*sin(t*2.6);
    const broad=a.winter?"#598b75":"#ad5e4d";
    const trim=a.winter?"#e9c977":"#efbd76";
    a.local(731,412,0,1,()=>{
      a.path("M-49 14V-27H-44V12M53 15V-27H48V15", "#a36646",2);
      a.path("M-68-10L-48-28H46L67-10Z",broad,2.45);
      a.path("M-48-27-33-27-41-10H-59ZM-17-27H0L-1-10H-19ZM18-27H33L46-10H27Z",trim,1,"#9f6849");
      for(let i=0;i<7;i++){
        a.local(-58+i*19,-10,0,1,()=>{
          const sag=11+Math.round(4*lift*sin(i*.82+1))/4;
          a.path(`M-9 0H10V5Q1 ${sag} -9 5Z`,i%2?trim:broad,1.3);
        });
      }
      a.local(54,0,.15*sin(t*2.3),.82,()=>{
        a.line(0,0,0,13,1.9);
        a.path("M-7 14H7L5 29H-5Z",a.winter?"#fbe39a":"#ffc675",1.7);
        if(a.winter||night(a)>.5)a.halo(0,22,32,"#ffd28b9e");
        if(a.winter)a.gleam(0,21,4.2);
      });
    });
  }

  register("erg","La caravane minuscule","Cours vers la boule du scarabée ou regarde-la monter de loin.","Encadrez la boule sur les deux versants pour faire monter le scarabée.",(f,a)=>{
    ergArrival(f,a);
    const {t,map,age}=f;
    const ridge=map.sceneRidge;
    const floor=X=>ridge?.heightAt(X)??map.sceneFloor?.(X)??544;
    const step=f.quiet?0:a.loop(t/16);
    const x=ridge?ridge.left+(ridge.crest-ridge.left)*a.smooth(step/.7):510+136*sin(t*.42);
    const onRidge=b=>!ridge||abs(b.y-floor(b.x))<42;
    for(const v of f.changed){
      if(!v.b.ground)continue;
      const dx=x-v.x;
      if((onRidge(v.b)&&abs(dx)<150&&v.b.vx*Math.sign(dx)>100)||(Math.hypot(dx,v.y-floor(x))>155&&v.still>6&&(ridge?step>.72:sin(t*.42)>.92))){
        if(f.act(v.p,7))f.d.roll={x,dir:Math.sign(v.x-x)||-1,scared:abs(dx)<150&&onRidge(v.b)};
      }
      if(onRidge(v.b)&&abs(dx)<156){
        const q=f.other(v.p,b=>b.ground&&onRidge(b)&&abs(b.x-x)<156&&(b.x-x)*dx>0);
        if(q)f.act(v.p,6,q);
      }
    }
    const phase=f.quiet?0:t,duo=age("duo"),solo=age("solo");
    const roll=f.d.roll;
    const crest=ridge?.crest??x;
    const chase=!f.quiet&&solo<4&&roll?.scared;
    const rally=!f.quiet&&duo<6;
    const sign=rally?Math.sign(cos(duo*PI))||1:chase?-roll.dir:1;
    const start=ridge?(f.quiet?ridge.crest-42:x):f.quiet?510:x;
    const X=rally?crest+64*sin(duo*PI):chase?roll.x+(crest-roll.x)*a.smooth(solo/.9)-roll.dir*116*a.smooth((solo-.9)/2):start;
    const y=floor(X)-27;
    wellCanopy(f,a);
    for(let j=1;j<=9;j++){
      const px=X-(23+j*16)*sign,py=floor(px);
      a.oval(px,py-4+j%2*4,5+j*.35,2.2,a.winter?"#ead8bdab":"#8c4c335e",0,a.ink,.14*sign);
    }
    const fox=ridge?Math.max(ridge.left-9,X-49*sign):X-115*sign;
    if(f.quiet)a.local(fox,floor(fox),0,1.21,()=>{
      a.path("M-12-9Q-25-5-34-22Q-23-15-16-18L-7-13Z","#e08747");
      a.oval(-5,-10,17,9,"#f2a159",1.8);
      a.path("M-5-18-11-40 4-32 16-31 26-40 24-19Q19-5 9-10Z","#f2a159");
      a.path("M-4-20Q4-24 10-15Q18-22 24-20Q19-7 9-10Z",a.cream,0);
      for(const x of [6,17])a.dot(x,-23,2,a.ink);
      a.dot(12,-16,2.4,a.ink);
      if(a.winter)a.line(2,-12,20,-11,4,a.rose);
    });
    else a.smallFox(fox,floor(fox)-5*abs(sin(t*4.3)),1.21,sign,step>.7&&!chase&&!rally?.08:.83);
    a.local(X,y,X/28,1,()=>{
      a.dot(0,0,28,a.winter?"#b04b58":"#cb763e",2.6);
      a.path("M-17-10Q4-23 15-10T1 14Q-15 17-11 0Q-7-7 2-5",null,2.8,a.winter?a.gold:"#88452e");
      a.path("M-19-13Q-13-21-7-21",null,2,"#f9cb8b");
      if(a.winter){
        a.path("M-24 0Q-2-9 24 0Q15 9-5 8Q-15 7-24 4Z","#eed895",1.1);
        a.path("M0 0-3-9Q-19-15-16-5Q-10 1 0 0Q11 2 17-4Q20-13 5-10Z","#489f80",1.3);
      }
    });
    const beetle=rally?X:X-38*sign;
    a.local(beetle,rally?y-35-9*sin(duo*PI/3):floor(beetle)-13,0,1.35,()=>{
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
    const dark=night(a);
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
        c.scale(1+blowing*.55,1);
        const flutter=Math.round(sin(t*8.6)*blowing*32)/4;
        path(`M0-4Q-24 5-44 ${-4+flutter}L-35 ${6+flutter}L-53 ${14+flutter}Q-23 23 0 12Z`,sun);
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
      if(dark>.24){
        c.save();c.globalAlpha=.72;halo(-37,13,83,"#ffbe7759");c.restore();
      }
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

  function windsock(f,a,wind){
    const t=f.quiet?0:f.elapsed;
    const force=f.quiet?.44:clamp(abs(wind)/160);
    const shade=a.winter?"#a94e54":"#a95147";
    a.local(999,334,0,1,()=>{
      a.oval(2,1,33,5,"#5e3a5084");
      a.path("M-5 0L-2-88H3L5 0Z","#a87656",2);
      a.path("M-3-39L-32 9M3-40L24 15",null,1.45,a.cream);
      a.dot(0,-89,4.7,a.gold,1.6);
      a.local(-5,-79,-.08+.31*(1-force),1,()=>{
        a.c.scale(.65+.73*force,1);
        const tip=Math.round(sin(t*9.5)*28*force)/4;
        a.path(`M0-9Q-30-13-83 ${-6+tip}L-85 ${3+tip}Q-34 7 0 12Z`,shade,2);
        a.path(`M-17-10L-30-10-33 9-21 11ZM-50-8L-62 ${-8+tip*.45}-65 ${4+tip*.45}-54 6Z`,a.cream,1,shade);
        a.oval(0,1,3.4,10,"#ffc879",1.5);
      });
      if(a.winter||night(a)>.48){
        a.dot(0,-32,6.2,"#ffe397",1.7);
        a.halo(0,-32,31,"#ffc97392");
      }
    });
  }

  register("sahara","Le panneau qui voyage","Remonte le vent sur la dune, vers la droite.","Rejoignez ensemble la pancarte qui glisse dans le sable.",(f,a)=>{
    sandRibbons(f,a);
    const {map,t,age}=f,floor=X=>map.sceneFloor?.(X)??525;
    const gust=map.weather?.(t).gust;
    const x=f.quiet?973:gust===undefined?973+98*sin(t*.27):1050-135*gust;
    const wind=map.wind?.(x,floor(x)-12,t)??-1;
    f.d.walk??=new WeakMap();
    for(const v of f.changed){
      const dx=v.x-v.old.x;
      const dist=v.b.ground&&dx>0&&dx<60&&wind<0?(f.d.walk.get(v.p)||0)+dx:0;
      f.d.walk.set(v.p,dist);
      if(dist>70&&abs(v.y-floor(v.x))<42)f.act(v.p,7);
      if(abs(v.x-x)<110&&v.b.ground){
        const q=f.other(v.p,b=>abs(b.x-x)<110&&b.ground);
        if(q)f.act(v.p,7,q);
      }
    }
    bivouac(f,a,wind);
    windsock(f,a,wind);
    const phase=f.quiet?0:t,duo=age("duo"),n=!f.quiet&&duo<6?sin(PI*duo/6):0;
    const windward=Math.sign(wind)||-1;
    const X=x+54*n*windward;
    const traceCount=age("solo")<7?18+Math.floor(8*a.smooth(age("solo")/4)):18;
    const uncovered=f.quiet?1:1-.81*(gust??0);
    a.c.save();a.c.globalAlpha=uncovered;
    for(let i=0;i<traceCount;i++){
      const px=1140-34*i,py=floor(px)-14+i%2*8;
      a.oval(px,py,11,4.6,a.winter?"#784e6baf":"#8d452789",0,a.ink,.24);
      for(let j=0;j<3;j++)a.dot(px-10+j*3,py-4-j,1.8,a.winter?"#815b77":"#a65d3b");
    }
    a.c.restore();
    for(let i=0;i<7;i++){
      const v=f.quiet?.44:a.loop(phase*(.12+Math.min(.2,abs(wind)*.1))+i*.127);
      const px=289+i*103+85*v*windward,py=floor(px)-36-i%3*12;
      a.oval(px,py,12+21*v,1.3,null,1.6,a.winter?"#e9bdab79":"#fada878d",-.09);
    }
    a.local(X,floor(X)-90*n,-.14+.09*sin(phase*3)+.35*n*windward,1.36,()=>{
      a.line(0,1,0,-84,6,a.brown);
      a.c.scale(cos(n*PI),1);
      a.path("M-46-86H32L51-66 33-47H-42Z",a.winter?"#87627b":"#c78648",2.6);
      a.path("M-37-79H28L42-66M-36-54H28",null,1.6,a.winter?"#f2c5bd":"#eead63");
      a.path("M-23-66H29M14-75 29-66 14-58",null,4,a.cream);
      a.dot(-33,-67,3,a.ink);
      if(a.winter){
        a.path("M-45-87H32L42-77Q21-73-2-79Q-23-72-45-80Z","#fff4d8",1);
        a.path("M-4-44H9L7-34-4-35Z","#cb4766",1);
      }
    });
    if(night(a)>.28)a.local(646,430,-.28,1,()=>{
      a.halo(0,0,46,"#ffd48b6b");
      a.c.fillStyle="#fff0b3";a.c.font="bold 11px sans-serif";a.c.textAlign="center";
      a.c.fillText("ARMADILLO →",0,3);
    });
    if(!f.quiet&&wind<0)a.trail(X,floor(X),8,a.winter?"#ecc8ad":"#fddb84");
  },true);
})();
