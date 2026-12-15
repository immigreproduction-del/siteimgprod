// western · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const sceneTime=f=>f.quiet?0:f.elapsed;

  function distillery(f,a){
    const t=sceneTime(f), w=a.winter;
    a.local(1041,530,0,1.08,()=>{
      a.oval(3,3,101,12,"#39304070");
      a.path("M-80 1L-68-22H59L83 0Z","#65433d",2.5);
      a.path("M-65-5V-54M54-6V-52M-63-31L53-7M54-30L-65-7",null,7,"#754b3a");
      a.path("M-63-39Q-75-52-67-98Q-64-126-36-129H3Q31-117 32-89V-41Q21-25-14-26Q-49-25-63-39Z",w?"#598882":"#b07548",3);
      a.path("M-66-101Q-54-113-20-111Q10-111 30-102M-67-64Q-25-45 32-64M-65-48Q-18-29 31-49",null,4,w?"#abd0ba":"#e6b476");
      a.path("M-42-125V-156Q-41-175-23-176H21Q43-176 43-153V-124Q43-115 53-115H71V-100H53Q28-100 28-123V-153Q27-162 19-162H-23Q-29-162-29-155V-125Z",w?"#8eae9d":"#d18b4f",2.6);
      a.path("M-37-131V-155Q-37-170-22-170H18Q38-170 38-155",null,2.4,w?"#ccedde":"#ffcf92");
      a.path("M62-121H83V-100H62Z","#6e5558",2);
      a.path("M34-14L42-80H89L98-14Q68 1 34-14Z","#75523f",2.6);
      a.path("M42-64Q65-53 93-64M37-25Q69-13 95-25",null,4,w?"#98c9bc":"#c99362");
      a.oval(65,-79,24,7,w?"#9de0ce":"#d99454",2.2);
      a.dot(-17,-82,22,"#765344",2.6);
      a.dot(-17,-82,16,w?"#bce3d6":"#ffe1a3",2);
      a.local(-17,-82,-.4+.2*sin(t*2),1,()=>{
        a.line(0,0,0,-12,2.6,"#a34d48");a.dot(0,0,3,"#815648");
      });
      if(w){
        a.path("M-54-119Q-29-110-7-119L9-95-5-91-12-103-27-105-44-99Z","#a84559",2);
        a.halo(65,-80,51,"#c6ffe993");
      }
      for(const [i,[x,y,r]] of [[70,-94,8],[79,-110,11],[69,-126,14],[91,-138,15],[113,-149,13]].entries()){
        a.oval(x+7*sin(t*1.6+i),y+5*sin(t*.9+i),r,r*.59,w?"#dceffc8a":"#ffefcc99",0,a.ink,-.22);
      }
    });
  }

  function alleySails(f,a){
    const t=sceneTime(f),w=a.winter;
    a.path("M766 170Q924 176 1080 203L1278 163M887 231Q1100 253 1280 216",null,2.6,"#4d384b");
    a.local(1066,205,.024*sin(t*1.48),1,()=>{
      a.path("M-157-24Q-27-20 174-34Q147 2 70 38Q-12 55-103 18Q-120 12-157-24Z",w?"#71508a":"#a85565",2.7,"#674151");
      a.path("M-157-24Q-62-22 174-34Q108-21 77 13Q13 35-45 14Q-110-11-157-24Z",w?"#b282bd":"#ee906e",1.3);
      a.path("M-121-15Q-75-1-20 15Q29 28 107-5M-117 9Q-59 42-11 38M38 40Q105 25 144-4",null,2.4,w?"#e1bdde":"#ffd28b");
      a.path("M-29 11Q-2 12 23 14L21 26Q-6 28-28 22ZM-92-4Q-62 1-49 6L-47 20-82 10ZM61 4Q81-5 106-12L96 5 64 18Z",w?"#6aab9e":"#d76f5b",1.1);
      a.path("M-111 18Q1 65 96 24",null,3,a.gold);
    });
    for(const [x,y,s] of [[944,241,.77],[1027,259,1],[1134,254,.91],[1247,231,.73]]){
      a.local(x,y,.1*sin(t*2+x),s,()=>{
        a.line(0,-12,0,4,2.3,"#493748");
        a.path("M-12 10L0 0 12 10 10 31 0 40-10 31Z",w?"#5f9c87":"#b97849",2);
        a.path("M-7 12H7L5 29 0 34-5 29Z",w?"#fff0c1":"#ffe498",1.4);
        if(w||a.light<.5)a.halo(0,20,45,"#ffd188a2");
      });
    }
  }

  function stageCurtains(f,a){
    const t=sceneTime(f),w=a.winter;
    const shade=w?"#226258":"#762f4b",cloth=w?"#378774":"#a74760", trim=w?"#ddbd84":"#ebac69";
    for(const [x,side] of [[142,1],[1134,-1]])a.local(x,79,.009*sin(t*1.25+x),1,()=>{
      a.c.scale(side,1);
      a.path("M-113-33Q14 5 195-33Q166 43 90 59Q43 73-3 54Q-45 37-45 100Q-50 150-87 164Q-69 111-84 61Q-95 21-113-33Z",shade,3);
      a.path("M-111-33Q19 3 195-33Q142 12 56 33Q4 44-40 24Q-38 63-62 105Q-67 130-87 163Q-70 109-87 58Z",cloth,2);
      a.path("M-101-22Q21 20 154-13M-65 9Q24 56 139 5M-43 35Q-57 71-56 103M-69 24Q-70 49-64 75",null,2.3,w?"#80ad8e":"#e98b83");
      a.path("M-110-33Q13 5 194-33M-89 143Q-58 126-51 108M-56 58Q23 88 100 59Q161 41 194-33",null,3,trim);
      a.path("M-72 81Q-64 86-47 78",null,5.4,trim);
      a.local(-55,83,.12*sin(t*1.7+x),1,()=>{
        a.path("M0-2Q4 11-2 23L-9 44H6L2 25Q9 9 2-2Z",trim,1.45);
        a.path("M-5 34L-6 43M0 33V43M3 35L4 43",null,1,"#a36749");
      });
      if(w)for(const [x,y] of [[-67,14],[-30,28],[6,33],[44,34],[81,29],[117,18]])a.gleam(x,y,5);
    });
  }

  function investigationLamp(f,a){
    const t=sceneTime(f),w=a.winter;
    a.local(1112,552,0,1,()=>{
      a.oval(-1,15,68,9,"#36273f76");
      a.path("M-8-69L-40 13-27 17-2-29 3 15H15L11-20 36 14 49 12 16-70Z","#6c413b",2.5);
      a.path("M-13-57L-32 10M5-39L8 9M24-38L42 11",null,2.5,"#db9e61");
      a.path("M-37-56L-35-88H35L37-56Z",w?"#5a8073":"#7f4e3e",3);
      a.path("M-35-84H34M-35-61H35",null,2.8,"#e0ad68");
      a.local(-6,-84,-.13+.055*sin(t*1.15),1,()=>{
        a.path("M-42 9L-205 36Q-241 13-229-30L-48-18Z",w?"#a8def742":"#ffda8257",0);
        a.path("M-44 4L-199 28M-48-15L-210-23",null,1.7,w?"#d4f7ff75":"#ffeabe80");
        a.path("M-46-25L-22-43H28Q45-23 27 2L-19 7-46 17Z",w?"#5c797e":"#9d6343",2.9);
        a.path("M-9-35H19M-16-30-13-9M4-30 7-11M20-30 23-10",null,2.5,"#ebbc78");
        a.oval(-46,-4,9,21,"#7e5142",2);
        a.oval(-50,-4,6,16,w?"#c3edf4":"#ffeeb4",1.4);
        a.halo(-51,-4,38,w?"#b8e4ed83":"#ffe29989");
      });
      if(w){
        a.path("M-34-62Q-18-55-8-59Q9-55 27-61",null,5,"#507a65");
        a.dot(-18,-59,3.8,"#c35560",1);
        a.dot(14,-58,3.8,"#c35560",1);
      }
    });
  }

  function platformCrane(f,a){
    const t=sceneTime(f),w=a.winter;
    a.local(970,410,0,1,()=>{
      a.oval(12,10,89,10,"#56314565");
      a.path("M-16 11L-6-94-54-126-49-139 12-113 17 10Z","#67463e",3);
      a.path("M-11 7L-3-93-52-130M12 5L8-95",null,3,"#e8a36a");
      a.path("M-51-130L-1-174 72-142 12-110Z",w?"#638b83":"#a1644c",3);
      a.path("M-38-131L-4-160 55-140 10-118ZM-2-158L14-123M23-150L-13-131",null,2.6,w?"#b2d8be":"#efbd76");
      a.dot(72,-142,13,"#60463e",2.5);
      a.dot(72,-142,8,"#e3ac69",2);
      a.path("M13-110L73-145",null,2,"#f4cc93");
      a.local(72,-139,.048*sin(t*1.25),1,()=>{
        a.path("M0 2V56M3 2V56",null,1.6,"#4d3e48");
        a.path("M-4 54H7L10 67Q11 75 4 77Q-3 78-7 71",null,3.3,"#62484a");
        a.path("M-29 94L3 68 39 94",null,2.3,"#82563f");
        a.path("M-36 93L29 90 52 103V137L-14 145-36 129Z",w?"#9d4d60":"#bb895a",2.5);
        a.path("M-36 93L-14 105 52 103M-14 104V145M-31 117L-19 127M-9 134L46 110",null,2.3,w?"#efbf80":"#805744");
        a.path("M-22 98L-4 107V142H4V105L-14 96Z",w?"#f2cd84":"#694c47",1.4);
        if(w)a.path("M-7 100Q-30 87-20 83Q-8 80 1 98Q20 78 28 86Q35 94 0 103Z","#eac47f",1.8);
      });
      a.local(-46,-120,.095*sin(t*1.6),.83,()=>{
        a.line(0,0,0,10,2.1);
        a.path("M-10 11L0 7 11 11 8 29H-7Z","#784a48",2.1);
        a.path("M-6 13H7L5 26H-4Z","#ffe3a0",1);
        if(w||a.light<.5)a.halo(1,19,43,"#ffd488a2");
      });
    });
  }

  function medicineTrolley(f,a){
    const t=sceneTime(f),pumping=f.age("solo")<5;
    const wood=a.winter?"#557c66":"#93614b";
    a.local(700,568,0,1,()=>{
      a.oval(-3,4,70,7,"#502b3e50");
      a.path("M31-18L66-28 75-28M-40-26L-56-1 48 2",null,5,"#48333b");
      a.path("M-49-54H42L40-20H-47Z",wood,2.4);
      a.path("M-49-57L-42-66H35L44-57 43-49H-48Z","#c88a5b",2);
      a.path("M-43-44H38M-43-24H38",null,1.35,"#e1ac79");
      for(const i of [-32,30])a.dot(i,-34,3,"#eabb72",1.3);
      a.path("M-15-45H12L10-24H-14Z","#f1d0a2",1.45);
      a.path("M-4-42H2V-37H7V-31H2V-26H-4V-31H-10V-37H-4Z","#b35651",0);
      for(const [x,r] of [[-32,14],[29,12]]){
        a.dot(x,-9,r,"#473039",2);
        a.dot(x,-9,r-4,"#be8156",1.7);
        for(let i=0;i<5;i++){
          const ang=i*2*PI/5;
          a.line(x,-9,x+(r-4)*cos(ang),-9+(r-4)*sin(ang),1.6,"#633f3a");
        }
        a.dot(x,-9,3.8,"#e5af62",1.35);
      }
      for(const [i,x] of [-32,-12,8].entries())a.local(x,-66,pumping?.08*sin(t*9+i):0,1,()=>{
        const colors=a.winter?["#9a584d","#7a9d77","#e5a165"]:["#54838b","#a57e4f","#b0615f"];
        a.path("M-4-23H4V-14Q10-13 9-5V1H-9V-7Q-9-13-4-14Z",colors[i],1.6);
        a.path("M-4-23V-26H4V-23ZM-8-10H8V-6H-8Z","#f5d6a1",1);
        a.line(-5,-4,-5,-1,1.3,"#fde7af");
      });
      a.local(26,-67,0,1,()=>{
        a.path("M-9-8H10V0H-9ZM-8-8Q-12-11-8-14H9Q13-12 9-8Z","#e3b279",1.45);
        if(a.winter||a.light<.5){
          a.line(-5,-9,-5,-2,2,"#fdf1cf");
          a.halo(0,-7,43,"#ffbf7292");
        }
      });
    });
  }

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
      const step=26.3;
      const beam=a.winter?"#4d635b":"#654136";
      a.path("M-109-7L-96-36H92L108-7 103 12H-104Z",beam,2.5);
      for(let i=0;i<8;i++){
        const left=-105+i*step, ridge=-93+i*23.2;
        const color=a.winter?(i%2?"#a8574f":"#658d70"):(i%2?"#b07751":"#713e35");
        const trim=a.winter?"#edc68a":"#deb27c";
        const lift=(open?4:1.7)*sin(t*3.4+i*.7);
        a.path(`M${ridge}-34h23L${left+step}-7H${left}Z`,color,1,beam);
        a.local(left,-7+lift*.5,0,1,()=>{
          a.path("M0 0H26.3V14Q14 25 0 15Z",color,1.2);
          a.path("M1 13Q13 22 25 12",null,1.4,trim);
          if(a.winter||a.light<.5){
            a.dot(13,15,2.9,"#ffe2a0",1);
            if(a.light<.5)a.halo(13,16,17,"#ffc78385");
          }
        });
      }
      a.path("M-99-35H94",null,2.1,a.winter?"#eacfa4":"#e7ba78");
    });
  }

  function ciderCart(f,a){
    const t=sceneTime(f);
    const focus=f.people.some(p=>abs(p.body.x-1162)<98&&abs(p.body.y-555)<86);
    const wood=a.winter?"#56796a":"#8c5643";
    a.local(1161,554,0,.74,()=>{
      a.oval(3,3,68,9,"#663a3b58");
      a.path("M-50-38H49L40-7H-44Z",wood,2.5);
      a.path("M-44-11H40M-52-43H50M-45-39H42",null,3.6,"#d4a36a");
      a.path("M-45-43V-91M44-43V-91",null,3.3,a.brown);
      a.path("M-53-81-39-98H37L53-81Z",wood,1.8);
      for(let i=0;i<6;i++)a.local(-45+i*18,-82+sin(t*3+i*.7)*1.2,0,1,()=>{
        a.path("M-8 0H9V7Q0 13-8 7Z",i%2?"#e3b277":a.winter?"#b4584e":"#ae694b",1.45);
      });
      a.dot(-27,-9,17,"#563943",2.5);
      a.dot(-27,-9,12,"#c18a57",1.6);
      for(let i=0;i<6;i++)a.line(-27,-9,-27+11*cos(i*PI/3),-9+11*sin(i*PI/3),1.5,"#624139");
      a.dot(-27,-9,4,"#e6b874",1.3);
      a.path("M-5-27H23V-13H-5Z","#e2b87d",1.45);
      a.path("M1-16Q-1-26 8-24Q17-25 16-16Q10-11 1-16Z",a.winter?"#b65958":"#b77d49",1.25);
      a.path("M7-23Q9-29 13-27",null,1.3,"#466253");
      a.path("M-36-46Q-39-60-30-63H-17Q-10-60-13-46Z","#5b5248",2);
      a.path("M-37-61Q-25-67-11-61M-30-66H-19",null,2.1,"#e3b578");
      for(const x of [13,29])a.local(x,-52,0,.62,()=>{
        a.path("M8-9H13Q18-8 16-3L9-1M-10-10H10L8 1H-8Z",a.cream,1.6);
        a.oval(0,-10,10,2.6,"#704637",1.35);
      });
      if(a.winter||a.light<.58)a.halo(-25,-57,41,"#ffc6787e");
      for(let i=0;i<4;i++){
        const p=f.quiet?.18+i*.22:a.loop(t*(focus?.48:.23)+i*.25);
        a.c.save();a.c.globalAlpha=.6*sin(p*PI);
        a.oval(-24-24*p+sin(p*8+i)*4,-67-31*p,4+10*p,2+6*p,a.winter?"#ffedcd":"#fff0c8");
        a.c.restore();
      }
    });
    const cycle=a.loop(t/22);
    const step=f.quiet?0:a.smooth((cycle-.13)/.31)*(1-a.smooth((cycle-.58)/.28));
    a.runner(1107-66*step,555+28*step,.53+.11*step,cycle<.5?-1:1,wood,()=>{
      a.cap(0,-41,.14,.67);
      a.mug(-22,-17,1.15);
      if(a.winter)a.line(-9,-25,9,-25,5,"#bd635b");
    },step>.01&&step<.99?1:0);
  }

  function galleryBunting(f,a){
    const t=sceneTime(f);
    const playing=f.age("solo")<18;
    a.path("M388 294Q631 364 889 293",null,2.9,"#6e442e");
    for(let i=0;i<13;i++){
      const u=(i+1)/14;
      const x=388+501*u,y=(1-u)**2*294+2*u*(1-u)*364+u*u*293;
      const color=a.winter?["#63866d","#b96055","#d5a26c"][i%3]:["#a25542","#ab744f","#c49754","#747951"][i%4];
      a.local(x,y,(playing?.17:.06)*sin(t*4+i*.46),.78,()=>{
        a.path("M-10 0H10L8 16 0 23-9 16Z",color,1.5);
        a.path("M-8 4H8M-5 17 0 20 5 17",null,1.2,"#efd08b");
        if(a.winter)a.gleam(0,11,4.7);
        else a.dot(0,10,2.6,"#efd08b");
        if(a.light<.65)a.halo(0,10,23,"#ffc96b58");
      });
    }
  }

  function melodyFigure(f,a){
    const t=sceneTime(f),score=f.age("solo")<18;
    // Boîte à musique accrochée dans la partie haute du mur.
    a.local(938,222,0,1.12,()=>{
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
      for(const dx of [-1,1]){
        a.path(`M${dx*36} -15Q${dx*52} -19 ${dx*49} -36L${dx*56} -44  ${dx*65} -28Q${dx*53} -25 ${dx*54} -23Q${dx*52} -11 ${dx*36} -7Z`,"#b48352",1.8);
        a.oval(dx*59,-35,7,10,"#755344",2.2,"#efc378",dx*.52);
        a.oval(dx*60,-34,4,7,"#442f35",0,"#efc378",dx*.52);
        a.line(dx*39,-12,dx*48,-17,1.4,"#f4cb7e");
      }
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
    a.local(232,542,0,1.12,()=>{
      a.path("M-75 34L-83 52H-74L-65 37M74 34L84 52H91L82 34", "#84543c",2.1);
      a.path("M-81-36H92L99 19 91 45H-83Z","#583929",3);
      a.path("M-76-30H86L90 35H-74Z",a.winter?"#5d6554":"#8d6250",1.4,"#bf9060");
      a.path("M-74 29H86M-70-25H78",null,1.2,"#c79765");
      a.path("M-54-16L45 14-7-16 40-12",null,1.7,a.winter?"#e1ae6d":"#b94b4a");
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
      a.path("M-64 21L-37 16H-12V28L-45 33Z","#b9936e",1.2);
      a.line(-36,24,-19,21,1.4,"#6d5046");
      a.dot(-39,21,2.3,"#9f4f43");
    });
  }

  function evidenceCase(f,a){
    const t=sceneTime(f);
    const opened=f.age("solo")<6;
    const lens=f.age("duo")<6?1:0;
    a.local(1059,451,0,1,()=>{
      a.path("M-60-17H58L52 9H-54Z","#593b3a",2);
      a.path("M-64-21L-55-39H55L65-21 59-11H-57Z","#9f6647",2.6);
      a.path("M-59-22H59M-52-14H54",null,1.7,"#dcac73");
      a.path("M-52-26L-45-79Q0-91 45-79L52-26Z",a.winter?"#6f7d68":"#7f5a46",2.65);
      a.path("M-47-29L-40-73Q0-84 40-73L46-29Z","#dbc093",1.5);
      a.path("M-40-34Q-18-57-5-48Q12-55 36-33M-11-67L2-48 21-62",null,1.25,"#b08a66");
      a.path("M-39-36Q-25-66-14-55Q-7-41 13-52T37-39",null,1.4,"#9f5747");
      const swing=(opened?.21:.045)*sin(t*(opened?4:1.17));
      a.local(-15,-53,swing,.65,()=>{
        a.path("M0-15L4-6 15-6 8 2 11 13 0 7-11 13-8 2-15-6-4-6Z","#eab867",2);
        a.dot(0,0,4,"#a56739",1.2);
      });
      a.local(20+14*lens,-44-12*lens,swing,.8,()=>{
        a.path("M3 11H10L15 30H7Z","#926543",2);
        a.oval(0,0,12,12,"#d5e5d276",3,"#694939");
        a.path("M-7 0Q-6-6 0-7",null,2,"#f7e4c4");
      });
      if(a.winter){
        a.path("M-46-76Q-25-72-14-82Q0-79 13-83Q23-76 45-77",null,3,"#48715e");
        for(const x of [-36,-18,0,18,36])a.dot(x,-76-4*cos(x*.08),2.6,"#cc6454",.9);
      }
      if(a.light<.53)a.halo(0,-44,77,"#ffc47869");
    });
  }

  function freightScale(f,a,active){
    const t=sceneTime(f);
    const wood=a.winter?"#67816d":"#9b683f";
    a.local(900,532,0,1,()=>{
      a.oval(4,4,73,8,"#57353c60");
      a.path("M-63-8L-48-19H41L62-7 52 3H-58Z","#846348",2.2);
      a.path("M-51-7H52M-44-14H35",null,1.65,"#dcac72");
      a.path("M-46-16L-41-70H-31L-30-15Z",wood,1.85);
      a.dot(-36,-73,15.2,"#7f5741",2);
      a.dot(-36,-73,11.3,"#e8c994",1.5);
      for(let i=0;i<3;i++)a.dot(-42+i*6,-78-(i%2)*2,1.4,"#7b5541");
      const angle=-1.42+sin(t*2.7)*(active?.52:.075)+(active?.55:0);
      a.line(-36,-70,-36+8*cos(angle),-70+8*sin(angle),1.8,"#ad5744");
      const [color,ribbon]=a.winter?["#934f4a","#e6bd78"]:["#b48655","#755741"];
      for(const [x,y,w,h,tilt] of [[-12,-12,44,32,-.035],[19,-42,33,23,.06],[-24,-43,26,19,-.17]]){
        a.local(x,y,tilt,1,()=>{
          a.path(`M${-w/2} ${-h}H${w/2}V0H${-w/2}Z`,color,1.75);
          a.path(`M${-w/2+1} ${-h+5}H${w/2-1}M0 ${-h}V-1`,null,2.7,ribbon);
          a.path(`M4 ${-h+7}h9v7H4Z`,"#f3d9aa",1);
          if(a.winter)a.path(`M0 ${-h}q-11 0-7-6q5-2 7 6q6-10 10-4q1 4-10 4Z`,ribbon,1.25);
        });
      }
      if(active||a.light<.5)a.halo(-36,-73,35,"#ffd08987");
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
  function queueTicket(a,x,y,number,angle){
    a.local(x,y,angle,.8,()=>{
      a.path("M-17-12H17Q12 0 17 12H-17Q-12 0-17-12Z",a.cream,1.8);
      a.c.font="bold 13px sans-serif";
      a.c.textAlign="center";a.c.fillStyle=a.brown;
      a.c.fillText(number,0,4);
    });
  }

  register("armadillo","La consultation express","Bois au robinet de la citerne et surveille le verre de Sky James.","Un joueur attend sur un banc pendant que l’autre boit à la citerne.",(f,a)=>{
    for(const e of f.events)if(e.key==="eau")f.act(e.actor,4);
    if(f.age("solo")<5){
      const p=f.actor("solo"),q=f.other(p,b=>f.map.sceneBench?.(b)??(b.sit&&b.x<686&&b.y<500));
      if(q)f.act(p,6,q);
    }
    distillery(f,a);
    waterGauge(f,a);
    medicineTrolley(f,a);
    const {t,age}=f,u=age("solo"),k=age("duo"),phase=sceneTime(f);
    const visit=a.loop(phase/26);
    const walk=f.quiet?0:a.smooth((visit-.12)/.24)*(1-a.smooth((visit-.63)/.25));
    const listening=f.quiet?0:a.smooth((visit-.32)/.09)*(1-a.smooth((visit-.53)/.08));
    const writing=f.quiet?0:a.smooth((visit-.55)/.05)*(1-a.smooth((visit-.67)/.05));
    const reaction=f.quiet?0:Math.max(
      a.smooth((visit-.53)/.06)*(1-a.smooth((visit-.67)/.11)),
      k<5?a.smooth((k-.45)/.45)*(1-a.smooth((k-3.1)/.8)):0
    );
    f.map.scenePatientStand?.(t,reaction);
    const x=704+126*walk,y=479;
    a.runner(x,y,.9,u<5||visit<.6?1:-1,"#98c7d6",()=>{
      if(u<5||a.winter)a.mug(24,-20,1.13);
      a.path("M-12-40Q-10-62 7-57Q22-54 15-39Z",a.cream);
      a.line(3,-54,3,-44,3,a.rose);a.line(-2,-49,8,-49,3,a.rose);
      a.path("M-10-33Q-18-8-4-11Q4-11-2-26",null,2);
      if(listening>.03){
        a.line(0,-29,19,-21,2.4);
        a.line(19,-21,33+12*listening,-23,2.4);
        a.dot(33+12*listening,-23,4.2,a.gold,1.6);
      }
      if(writing>.03)a.local(26,-22,-.13,.77,()=>{
        a.path("M-14-19H15V18H-14Z",a.cream,2);
        a.line(-9,-7,8,-7,1.6);a.line(-9,-1,7,-1,1.6);
        a.path("M-7 9-2 13 8 4",null,2,a.cyan);
      });
    },walk>.01&&walk<.99?1:0);
    if(f.quiet)return;
    if(listening>.15||u<5){
      const twitch=sin(t*(u<5?12:5))*(u<5?10:4);
      a.local(895,435,u<5?.07*sin(t*9):0,1,()=>{
        a.path("M0-38V-16Q14-5 7 6H2",null,8,"#66483e");
        a.path("M0-37V-17Q"+(12+twitch)+" -6 6 6H2",null,4,a.winter?"#c18a64":"#bea278");
        a.oval(1,8,7.5,4,a.winter?"#784736":"#7394a1",2);
      });
    }
    if(u<5){
      for(let i=0;i<24;i++){
        const d=clamp((u-i*.08)*.55);
        if(d>0&&d<1)a.dot(895+(x+24-895)*d,416+(y-28-416)*d-80*sin(d*PI)+3*sin(i),3.2,a.winter?"#984936":a.cyan,1);
      }
      if(u>2&&a.winter)for(let i=0;i<3;i++)a.oval(x+21+sin(t*3+i)*6,y-38-i*9,5+i,6,"#fff2dc99");
    }
    if(k<5){
      const v=a.smooth((k-.35)/3);
      const bench=f.d.partner?.body;
      const bx=bench?.x??580,by=(bench?.y??443)-57;
      const direction=bx<460?1:-1;
      const colors=a.winter?["#9f5552","#6e8f74","#a77e4b"]:["#b77f56","#628a91","#a37384"];
      for(let j=2;j>=0;j--){
        const arrive=a.smooth((k-.20*j)/(.75+.19*j));
        const depart=a.smooth((k-3.65-.22*j)/.83);
        const shuffle=arrive-depart;
        if(shuffle<=.01)continue;
        const xx=bx+direction*(47+j*31+52*(1-shuffle));
        const yy=(bench?.y??443)+33+j*2;
        a.c.save();a.c.globalAlpha=clamp(shuffle*1.6);
        a.runner(xx,yy,.65,-direction,colors[j],()=>{
          if(!a.winter)a.cap(0,-42,-.08,.72);
          queueTicket(a,20,-16,String(j+3),-.12);
        },shuffle>.98?0:.8);
        a.c.restore();
      }
      queueTicket(a,bx+(895-bx)*v,by+(442-by)*v-51*sin(v*PI),"1",.18*v);
      queueTicket(a,895+(bx-895)*v,442+(by-442)*v+26*sin(v*PI),"2",-.22*v);
    }
  },true);

  register("armaville","Le courant d’air","Frôle les battants du Saloon depuis le porche.","Un ami peut renvoyer le chapeau depuis le balcon.",(f,a)=>{
    for(const e of f.events)if(e.key==="porte")f.act(e.actor,4);
    if(f.age("solo")<5){
      const p=f.actor("solo"),q=f.other(p,b=>b.x>313&&b.x<900&&abs(b.y-382)<29&&b.ground);
      if(q)f.act(p,6,q);
    }
    alleySails(f,a);
    saloonAwning(f,a);
    ciderCart(f,a);
    if(f.quiet)return;
    const u=f.age("solo"),v=f.age("duo"),k=a.loop(f.t/18);
    let x,y,lane,spin;
    if(v<5){
      const step=a.smooth(v/4);
      x=643+217*step;y=348+257*step-97*sin(PI*step);lane=180+435*step;spin=step*PI*7;
      a.runner(894,605,.82,-1,"#ad7251",()=>a.cap(0,-42,-.1,.78),0);
    }else if(u<5){
      const step=a.smooth((u-1.6)/3);
      x=650+19*sin(u*8)*(1-step)+87*step;y=520+55*step-30*sin(step*PI);
      lane=577;spin=u<1.6?u*8:12.8+step*PI*5;
    }else if(k<.55){
      const step=a.smooth(k/.55);
      x=646-430*step;y=538+66*step-24*abs(sin(step*PI*2));
      lane=568+29*step;spin=-step*PI*10;
    }else{
      const step=a.smooth((k-.55)/.45);
      x=216+427*step;y=604-310*step-65*sin(step*PI);lane=460-265*step;spin=step*PI*11;
      const tree=a.winter&&window.WorldNoel?.cactuses?.()[0];
      if(tree){
        const caught=a.smooth((k-.73)/.08)*a.smooth((.98-k)/.07);
        x+=(tree.x+tree.h*.24-x)*caught;
        y+=(tree.y-tree.h*.58-y)*caught;
        lane+=(tree.y+4-lane)*caught;
        spin*=1-caught;
      }
    }
    const fade=u<5||v<5?1:Math.min(1,k*35,(1-k)*26);
    a.c.save();a.c.globalAlpha=fade;
    if(y>540)a.shadow(x,Math.max(y+8,lane),20);
    a.cap(x,y,spin,.89);
    a.c.restore();
    f.map.sceneHatCover?.(a.c,x,y,lane,f.t);
  },true);

  register("saloon","La dernière mesure","Quand le tabouret se libère, joue un air au piano.","Deux convives peuvent trinquer, ou l’un peut lever son verre avec le pianiste.",(f,a)=>{
    const {age,t}=f;
    const sound=window.WorldSound;
    const cadence=sound?.pianoFinale?.(t);
    f.d.glasses??=new WeakMap();
    for(const e of f.events)if(e.key==="piano"&&f.act(e.actor,3))f.d.toast=null;
    for(const p of f.people){
      if(p.tchin&&p.tchin!==f.d.glasses.get(p)&&(cadence||age("solo")<18)){
        const q=f.other(p,(b,other)=>other.tchin===p.tchin&&Math.hypot(b.x-p.body.x,b.y-p.body.y)<220);
        const musician=f.actor("solo");
        const pair=q?[p,q]:musician&&p!==musician?[musician,p]:null;
        if(pair&&f.act(pair[0],5,pair[1])){
          const next=cadence&&cadence.at<t-.09?sound.pianoFinale(cadence.end+.02):cadence;
          f.d.toast={at:next?.at??t,pair,heard:false};
        }
      }
      f.d.glasses.set(p,p.tchin);
    }
    stageCurtains(f,a);
    melodyFigure(f,a);
    galleryBunting(f,a);
    const toast=f.d.toast,after=toast?t-toast.at:Infinity;
    const cheers=after>=-.28&&after<3.7&&(cadence||!sound?.pianoFinale);
    const table=cheers&&f.map.sceneToastTable?.(toast.pair[0].body,toast.pair[1].body);
    if(cheers&&after>=0&&after<.6&&!toast.heard){
      toast.heard=true;
      sound?.play?.("clink",{x:table?.x??671,y:table?.y??586,vol:.33});
    }
    if(f.quiet)return;
    if(cadence&&(t-f.d.lastFinale>.95||!(f.d.lastFinale<=t)))f.d.lastFinale=cadence.at;
    if(!cadence&&f.d.lastFinale>t)f.d.lastFinale=null;
    const finale=cheers?toast.at:f.d.lastFinale??-Infinity;
    const since=t-finale;
    const hold=since>-2.8&&since<.95;
    const frozen=hold?finale-2.8:t;
    const x=cheers?671:652+215*sin(frozen*.43),y=cheers?586:622;
    a.runner(x,y,cheers?.77:1,cheers?1:cos(t*.43)>0?1:-1,"#d68855",()=>{
      a.cap(0,-41,-.09,.77);a.line(-24,-21,28,-21,4);
      const sip=a.smooth(since*5)*(1-a.smooth((since-.46)*2.4));
      if(cheers){
        const salute=a.smooth(after/.27)*(1-a.smooth((after-2.45)/.6));
        a.mug(-22,-25,.85);
        a.line(13,-18,25,-25-18*salute,7,"#d68855");
        a.local(27,-28-20*salute,.2*sin(after*9)*salute,.76,()=>{
          a.path("M-5 5Q-10-1-8-4L-4-3-3-10Q-1-13 1-9L2-6 4-10Q6-11 7-7L5 2 3 6Z",a.cream,1.7);
        });
        a.path("M-19-24Q0-8 19-24L12-17Q0-9-12-17Z",a.cream,1.4);
      }else for(const i of [-1,1])a.mug(13*i,-24-(hold?10+19*sip:0),.85);
    },cheers||hold?0:1);
    if(cheers){
      const rise=a.smooth((after+.28)/.28)*(1-a.smooth((after-.28)/.6));
      if(rise>.01){
        if(table)for(const d of [-1,1])a.local(table.x+d*(26-13*rise),table.y-8-28*rise,-d*.24*rise,.78,()=>a.mug(0,0,1));
        a.gleam(table?.x??671,(table?.y??579)-38,7*rise);
      }
    }
    if(age("solo")<18&&since<.8){
      for(let i=0;i<5;i++){
        const k=a.loop(t*.41+i*.2);
        a.music(132+213*k,415-92*k+17*sin(i+t*3),.82);
      }
    }
    if(hold){
      const turn=a.smooth((since+.65)*2.5);
      for(let i=0;i<3;i++)a.local(1031+i*14,535-4*i,-.37+i*.3+(i===1?turn*PI:0),.82,()=>{
        a.c.scale(i===1?Math.max(.09,abs(cos(turn*PI))):1,1);
        a.path("M-11-15H11V15H-11Z",a.cream);
        if(i===1&&turn>.5&&a.winter)a.gleam(0,0,9);
        else if(i===1&&turn>.5)a.path("M0-10L7 0 0 10-7 0Z",a.rose,1);
        else a.path("M-7-10H7V10H-7ZM-7-10 7 10M7-10-7 10",null,1.1,a.brown);
      });
    }
  },true);

  register("sherif","L’affaire du portrait","Examine une lettre sur le bureau du shérif.","Lis un avis de recherche pendant qu’un autre joueur pose dans la cellule.",(f,a)=>{
    for(const e of f.events){
      if(e.key==="lettre")f.act(e.actor);
      if(e.key==="portrait"&&e.value&&f.act(e.actor,5,e.value)&&!f.quiet)f.map.scenePortrait?.(e.value,e.actor,f.t);
    }
    investigationLamp(f,a);
    evidenceBoard(f,a);
    evidenceCase(f,a);
    if(f.quiet)return;
    const {age,t}=f,v=age("duo"),u=age("solo"),k=a.loop(t/13);
    if(u<6){
      for(let i=0;i<16;i++){
        const z=i/16;
        if(z*3<u)a.oval(260+z*783,423-151*z-167*sin(z*PI),3+i%3,2.4,"#533744bd",0,a.ink,-.5);
      }
      a.local(260,423,-.22,.84,()=>{
        a.envelope(0,0,.06,1.3);
        for(let i=0;i<4;i++)a.oval(-5+i*4,-5-abs(i-1.5)*2,2.3,3.8,"#533744",0,a.ink,i*.18);
        a.oval(1,1,6.6,4.2,"#533744");
      });
    }
    const gust=a.smooth((k-.1)/.095)*(1-a.smooth((k-.31)/.13));
    const comparison=a.smooth((k-.23)/.12)*(1-a.smooth((k-.61)/.12));
    const comparing=v>=6&&u>=6&&comparison>.01;
    if(v>=6&&u>=6&&gust===0&&!comparing)return;
    const flip=v<6?a.smooth((v-3)/1.9):u<6?1:gust;
    const spin=.1*sin(t*3)+flip*PI;
    const lift=v<6?a.smooth(v/.6)*a.smooth((4-v)/.8):0;
    const X=comparing?1006-79*comparison:1006+58*flip;
    const Y=comparing?271+178*comparison:271+62*flip;
    if(comparing)a.runner(902,506,.96,1,"#a16a49",()=>{
      a.cap(0,-42,0,.98);
      a.oval(8,-21,10,3.4,a.ink,0,a.ink,-.12);
      a.line(18,-23,30,-31,5,a.cream);
    },0);
    a.local(X,Y,comparing?.15*sin(t*2):spin,.65,()=>{
      a.path("M-34-44L30-46 36 33 8 43-33 40Z","#ffdda1");
      a.oval(0,1,20,23,"#ca976c",2);
      for(let i of [-1,1]){
        a.dot(i*7,-1,3,a.ink);
        a.oval(i*9,10,12,5,a.ink,0,a.ink,i*.36);
      }
      if(a.winter)a.hat(0,-14,1.26,a.rose);else a.cap(0,-15,0,.92);
      if(lift>.02)a.local(22,5-16*lift,-.4*lift,1,()=>{
        a.path("M3 16Q-1 13-1 7L-12 2Q-13-2-9-3L3 1Q7 1 7 6L8 16Z","#d2a381",1.65);
        a.line(-8,0,2,4,1.3,a.brown);
      });
      a.line(-17,28,17,28,3,a.brown);
    });
  },true);

  register("armagare","Le télégramme en retard","De jour, approche-toi du télégraphe à la fenêtre et demande le message.","Consultez le tableau et la fenêtre à deux, à moins de six secondes d’intervalle.",(f,a)=>{
    const train=f.map.sceneTrain?.(f.t);
    for(const e of f.events){
      const other=e.key==="morse"?"tableau":"morse";
      if(e.key==="morse"&&f.act(e.actor,3))f.d.late=Boolean(train?.departed);
      if(f.age(other)<6&&f.actor(other)!==e.actor)f.act(e.actor,6,f.actor(other));
      f.mark(e.key,e.actor);
    }
    const duo=f.age("duo"),read=f.age("solo");
    const approaching=Boolean(train?.approaching);
    const active=duo<6||read<6||approaching;
    platformCrane(f,a);
    signalMast(f,a,active);
    freightScale(f,a,active);
    const release=approaching?train.release:0;
    const length=duo<6?1-a.smooth(duo/5):read<6?1-a.smooth((read-4.5)/1.5):release;
    const travel=f.quiet?0:length;
    const parcelX=380+426*travel,parcelY=489+44*travel;
    a.runner(parcelX,parcelY,.9,duo<6?-1:1,"#9f7da5",()=>{
      a.cap(0,-40,.12,.74);
      a.envelope(20,-19,.04,.68);
      if(a.winter)a.line(-8,-27,9,-27,4,"#bf6658");
    },travel>.01&&travel<.99?1:0);
    if(f.quiet||length<=.02)return;
    const point=k=>[
      281+(parcelX-299)*k,
      359+(parcelY-383)*k+61*sin(k*PI)**.42+11*sin(k*PI*4-f.t*5)*sin(k*PI)
    ];
    let [x,y]=point(0);
    for(let i=1;i<=28;i++){
      const [xx,yy]=point(i/28);
      a.line(x,y,xx,yy,8,a.ink);
      a.line(x,y,xx,yy,5,a.winter?"#ffe0a6":"#fae3b2");
      if(i%2===0)a.line(x,y,(x+xx)/2,(y+yy)/2,1.3,"#865b51");
      x=xx;y=yy;
    }
    if(read<6&&(f.d.late||duo<6))a.local(parcelX+35,parcelY-65,-.08,1.04,()=>{
      a.path("M-45-24H45V23H-45Q-38 0-45-24Z","#f8dda6",2);
      a.c.font="bold 11px sans-serif";
      a.c.textAlign="center";a.c.fillStyle="#765344";
      a.c.fillText("MORSE",0,-9);
      a.c.fillText(duo<6?"MESSAGE À TEMPS":"LE TRAIN VA ARRIVER",0,7);
    });
  },true);
})();
