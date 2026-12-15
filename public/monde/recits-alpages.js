// alpages · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const salut=g=>g===0||g===7;
  const sceneTime=f=>f.quiet?0:f.elapsed;
  // Même cycle que les rafales de la carte Sommet, lu sur l'horloge commune.
  function ridgeGust(t){
    const base=.45+.22*sin(t*.23)+.14*sin(t*.61+1.3)+.08*sin(t*1.7+.4);
    const burst=Math.max(0,sin(t*.097+2))**6*.45;
    return clamp(base+burst);
  }
  function ridgeWind(f,x=640,y=260){
    const t=f.quiet?0:f.t??f.elapsed;
    const local=f.map.wind?.(x,y,t);
    // 33 déformations par direction. Un pas déplace le tissu de 0,25 px au maximum.
    const gust=local==null?ridgeGust(t):clamp(abs(local)/95);
    return {t,g:Math.round(gust*32)/32,dir:local==null?-1:Math.sign(local)||-1};
  }

  // Les formes restent en coordonnées du décor. Le temps local démarre à la pose
  // d’arrivée, même lorsque le jour du monde avance pendant le chargement.
  function enamel(a,top,bottom,from,to){
    const fill=a.c.createLinearGradient(0,top,0,bottom);
    fill.addColorStop(0,from);
    fill.addColorStop(1,to);
    return fill;
  }

  function snowCrystal(a,x,y,r,angle){
    a.local(x,y,angle,r,()=>{
      for(let i=0;i<6;i++){
        a.path("M0 0V-1M-.24-.68L0-.46 .24-.68",null,.105,"#f1ffff");
        a.c.rotate(PI/3);
      }
    });
  }

  // La gare aval sert de belvédère au grand manège de la vallée.
  function valleyWheel(f,a){
    const t=sceneTime(f), steel="#443057", rim=a.winter?"#167f76":"#bf4141";
    a.local(1045,269,0,.92,()=>{
      for(const side of [-1,1]){
        a.line(0,0,side*76,184,16,steel);
        a.line(0,0,side*76,184,8,rim);
        a.line(0,0,side*76,184,2,a.cream);
      }
      a.line(-53,133,53,133,9,steel);
      a.oval(0,0,119,119,null,11,steel);
      a.oval(0,0,119,119,null,6,rim);
      a.oval(0,0,101,101,null,3,steel);
      for(let j=0;j<10;j++){
        const angle=j*PI/5+t*.117;
        const x=119*cos(angle),y=119*sin(angle);
        a.line(0,0,x,y,3,steel);
        a.line(x,y,101*cos(angle+.628),101*sin(angle+.628),2,steel);
        for(let k=1;k<=3;k++){
          const arc=angle+.157*k;
          a.dot(119*cos(arc),119*sin(arc),3.7,k===2?a.cream:a.gold);
        }
      }
      a.dot(0,0,36,steel,2);
      a.dot(0,0,30,rim,3);
      if(a.winter)snowCrystal(a,0,0,26,t*.117);
      else a.path("M-24 13-9-16 0 0 9-11 24 13Z",a.cream,1.7);
      for(let i=0;i<10;i++){
        const angle=i*PI/5+t*.117;
        const paint=i%2?(a.winter?"#ed3957":"#00b3be"):a.gold;
        a.local(119*cos(angle),119*sin(angle),.05*sin(t*1.12+i),1,()=>{
          a.line(0,-2,0,14,4,steel);
          a.path("M-16 13Q0 6 16 13L20 36Q19 47 0 47Q-19 47-20 36Z",paint,3);
          a.path("M-13 17H13L15 31H-15Z",a.winter?"#ffe589":"#a0f4ff",2);
          a.line(0,17,0,31,2,steel);
          a.path("M-19 14Q-19 6-7 8Q0 2 7 8Q19 6 19 14Z","#f6faff",1.5);
          if(a.winter)a.halo(0,25,32,"#ffdb755c");
          a.line(-11,39,9,39,2,a.cream);
        });
      }
    });
  }

  function stationBalloon(f,a){
    const t=sceneTime(f);
    const skin=a.winter?"#a92047":"#6746b0", highlight=a.winter?"#ff6861":"#cb91ff";
    a.local(952+73*sin(t*.17),172+12*sin(t*.79),.036*sin(t*.6),.89,()=>{
      const flame=10+6*cos(t*3);
      a.halo(0,58,98,"#ffa83e91");
      for(const side of [-1,1]){
        a.line(31*side,46,19*side,97,3);
        a.line(14*side,59,12*side,92,2);
      }
      a.oval(0,72,6,flame,"#ff8b23",1.6);
      a.oval(0,74,3,flame*.63,a.cream);
      a.path("M-22 60C-37 33-95 6-87-51C-79-136 79-136 87-51C95 6 37 33 22 60Z",enamel(a,-110,60,highlight,skin),4);
      a.path("M-20 57C-42 12-116-64-21-106C-79-44-31 16-11 57ZM20 57C42 12 116-64 21-106C79-44 31 16 11 57Z",a.winter?"#53d8ae":"#ffbd42",1.9);
      a.path("M-6 55Q-39-70 0-109Q39-70 6 55Z","#fff2b7",1.7);
      a.path("M-79-3Q0 36 79-3L66 16Q0 47-66 16Z",skin,2);
      for(let i=-3;i<=3;i++)a.dot(i*19,23-i*i*1.2,3.8,a.cream,1);
      a.dot(0,-33,34,"#33244e",3);
      a.dot(0,-33,29,skin,1);
      if(a.winter)snowCrystal(a,0,-33,25,t*.18);
      else a.path("M0-57L7-40 24-33 7-26 0-9-7-26-24-33-7-40Z",a.gold,2);
      a.path("M-25 51H25L20 65H-20Z",a.gold,2.4);
      a.runner(0,108,.68,1,a.cyan,null,0);
      a.path("M-27 99Q0 105 27 99L21 123H-21Z","#b65e35",3);
      a.line(-24,103,24,103,4,a.gold);
      for(let j=-1;j<=1;j++)a.line(j*12,107,j*11,119,2,a.cream);
      for(const d of [-1,1]){
        a.line(57*d,25,73*d,80,2);
        a.local(73*d,80,.11*sin(t*2+d),.7,()=>{
          if(a.winter){
            a.path("M-18-15H18V14H-18Z","#169579",3);
            a.path("M-4-15Q-22-35-16-19L0-15Q18-36 17-22L5-15",a.gold,2);
            a.line(0,-14,0,12,6,a.gold);a.line(-17,-6,17,-6,4,a.gold);
          }else a.flag(0,16,.91,d);
        });
      }
    });
  }

  function cuckoo(f,a){
    const t=sceneTime(f),paint=a.winter?"#187968":"#9d362a";
    // Sur la console du bar, le balancier anime le petit théâtre.
    a.local(386,249,0,.88,()=>{
      const sweep=.39*sin(t*2.7);
      a.local(0,31,sweep,1,()=>{
        a.line(0,0,0,92,7);a.line(0,0,0,92,3,a.gold);
        a.dot(0,91,16,a.gold,2.7);a.dot(-4,86,6,a.cream);
      });
      a.path("M-72-49L0-115 72-49V47L48 71H-48L-72 47Z",enamel(a,-80,70,"#e17e3e","#6c2423"),4);
      a.path("M-61-40L0-93 61-40V41L42 57H-42L-61 41Z",paint,3,a.gold);
      a.path("M-99-42L0-130 99-42 87-31 0-105-87-31Z","#813038",4);
      a.path("M-98-44L0-131 98-44Q89-35 76-51L0-115-70-53Q-91-30-98-44Z",a.winter?"#edfcff":"#ffb541",2);
      a.dot(0,12,38,a.cream,3);
      for(let j=0;j<12;j++)a.dot(31*sin(j*PI/6),12-31*cos(j*PI/6),j%3?1.5:3,paint);
      const hour=window.WorldSky.state().hour??12;
      for(const [angle,r] of [[hour*PI/6,17],[hour*2*PI,26]])a.line(0,12,sin(angle)*r,12-cos(angle)*r,4);
      a.dot(0,12,4,a.rose,1);
      a.path("M-22-33V-56A22 22 0 0 1 22-56V-33Z","#351a2c",2.5,a.gold);
      const out=.55+.45*cos(t*1.5);
      a.local(0,-37,0,.68+.32*out,()=>{
        a.oval(0,-15,16,19,a.winter?"#fff1c8":"#55dacf",2.2);
        a.dot(4,-20,5,"white",1);a.dot(6,-20,2,a.ink);
        a.path("M13-18L29-14 13-10Z",a.gold,1.6);
        a.oval(-12,-10,11,6,paint,1.6,a.ink,.48-.91*out);
        if(a.winter)a.hat(0,-33,.63,a.rose);
      });
      for(const d of [-1,1]){
        a.line(d*53,-24,d*53,36,2,a.gold);
        for(let j=0;j<3;j++)a.dot(d*53,24*j-18,6,a.winter?"#eb4758":"#ffc94b",1);
      }
    });
  }

  function raceArch(f,a,floor){
    const t=sceneTime(f), shell=a.winter?"#00746b":"#1955a1";
    const x=820,y=floor(x);
    a.local(x,y,0,1,()=>{
      const lift=f.age("solo")<5||f.age("duo")<6;
      for(const side of [-1,1]){
        const end=floor(x+side*96)-y;
        a.shadow(side*96,end,35);
        a.local(side*96,end,0,1,()=>{
          const top=-127-end;
          a.line(0,0,0,top,37);
          a.line(0,0,0,top,31,shell);
          for(let j=0;j<4;j++)a.line(0,-14+j*(top+27)/3,0,-13+j*(top+27)/3,29,j%2?a.cream:"#ed3c58");
          a.line(-8,-6,-8,top,4,"#ffffff78");
          a.oval(0,0,27,6,"#dff6ff",1.3);
        });
      }
      a.path("M-113-127Q-113-167-69-167H69Q113-167 113-127V-115H80Q80-129 66-129H-66Q-80-129-80-115H-113Z",shell,3);
      a.path("M-110-145Q-103-167-71-167H68Q102-167 110-145L88-154H-87Z","#edfaff",1.7);
      for(let j=-5;j<=5;j++){
        for(let row=0;row<2;row++)a.local(j*13,-151+row*11,0,1,()=>{
          a.path("M-6.5-5.5H6.5V5.5H-6.5Z",(j+row)%2?a.ink:"#fffefe",0);
        });
      }
      a.dot(0,-153,29,"#c41e48",3);
      if(a.winter)snowCrystal(a,0,-153,22,0);
      else a.path("M-17-166H17Q17-145 5-143V-138H13V-133H-13V-138H-5V-143Q-17-145-17-166Z",a.gold,1.8);
      for(const side of [-1,1]){
        a.line(side*98,-154,side*98,-224,4);
        a.local(side*98,-224,.09*sin(t*3),1,()=>{
          a.c.scale(side,1);
          a.path("M0 0Q24-6 55 5L39 16 54 29Q30 19 0 25Z",a.winter?"#df2857":"#ff8b21",2.5);
          a.path("M2 5L37 10 2 15Z",a.cream,0);
        });
        for(let j=0;j<3;j++){
          const color=lift?"#3cffbb":j===Math.floor(t*2)%3?a.gold:"#cf284a";
          a.dot(side*97,-148+j*13,5.8,color,1.8);
        }
      }
    });
  }

  function iceSerpent(f,a){
    const t=sceneTime(f), teal=a.winter?"#6359b5":"#087d8d", belly=a.winter?"#95ffed":"#ffdf8a";
    // Le dos replonge en trois vagues devant la cascade, loin des lignes de pêche.
    a.local(288+19*sin(.8*t),558,0,1,()=>{
      for(let j=0;j<3;j++){
        const x=44-58*j,height=24+13*sin(1.7*t-j);
        a.oval(x,2,47,10,"#5cc3ee99",2,"#ccfcff");
        a.local(x,0,0,1,()=>{
          a.c.scale(1,height/33);
          a.path("M-34-4Q-4-70 35-5Q3 6-34-4Z",teal,2.4);
          a.path("M-15-26L-8-44 4-33 13-38 18-21Z",belly,2);
          a.path("M-30-4Q0-12 30-4Q1 8-30-4Z","#c0ebff",1.4);
        });
      }
      a.local(82,-3,.045*sin(t*2),1,()=>{
        a.path("M-28 1C-54-43-13-69-28-102L4-110C42-49-12-52 18-1Z",teal,3.8);
        a.path("M2-93Q19-75 7-51Q-2-26 17-2L3-3Q-16-29-4-56Q7-71-5-88Z",belly,1.5);
        a.local(-15,-109,cos(t*.8)*.1,1,()=>{
          a.path("M-30-5Q-71-31-54 4L-29 21M-29-22Q-42-66-14-36L-7-22",belly,3);
          a.oval(0,0,42,38,teal,3.5);
          a.oval(23,14,39,23,belly,3);
          for(const d of [5,28]){
            a.oval(d,-9,10,14,"#feffff",2);
            a.oval(d+4,-8+3*sin(t*.7),4,7,a.ink);
            a.dot(d+2,-12,1.6,"white");
            a.dot(d+21,10,2.5,a.ink);
          }
          a.path("M-2 17Q10 35 45 21",null,2.5);
          a.oval(-19,12,9,5,"#fc7089");
          if(a.winter)a.hat(-5,-36,1.74,"#d53157");
          else a.path("M-27-31L-30-56-14-46-5-63 7-46 23-58 20-30Z","#ffc64c",2.4);
          for(let i=0;i<5;i++){
            const phase=a.loop(t*.38+i*.2);
            const bx=56+41*phase+10*sin(phase*6+i),by=-147*phase;
            a.oval(bx,by,4+10*phase,4+10*phase,"#84fdff44",1.8,"#effaff");
            if(a.winter)snowCrystal(a,bx,by,3+6*phase,phase*2);
            else a.dot(bx-3,by-3,2.2,"white");
          }
        });
        a.oval(-5,1,40,6,"#c1f3ff",1.6);
      });
    });
  }

  function cloudWhale(f,a){
    const t=sceneTime(f), night=a.winter;
    const x=164+27*sin(t*.19),y=254+16*sin(t*.53);
    a.local(x,y,.056*sin(t*.64),.91,()=>{
      a.local(-95,-4,.19*cos(t*1.1),1,()=>{
        a.path("M22 8Q-12 1-33-10Q-61-23-54-61Q-24-58-20-32Q-16-68 23-68Q29-42-3-24L27-12Z",night?"#50d5be":"#7c64c4",3);
        a.path("M-52-54L-30-29M-9-33L16-60",null,3,"#a4efff");
      });
      a.path("M-113-21Q-61 7-40-26C9-107 128-79 132 0C135 71-2 80-69 24Q-89 7-113-7Z",enamel(a,-76,53,night?"#4ce6db":"#67d9ff",night?"#3958b9":"#6355bd"),3.8);
      a.path("M-75 19Q8 51 130 4Q116 76 8 56Q-30 52-75 19Z","#fff2d6",2.5);
      for(let i=0;i<6;i++)a.line(5+i*16,36-i*2,15+i*16,55-i*i*.6,2,"#cc91aa");
      a.oval(81,-13,15,20,"#fffaf6",2.5);
      a.oval(87,-10,8,12,a.ink);a.dot(89,-16,3,"white");
      a.oval(59,5,12,6,"#f99cb3");
      a.path("M100 8Q111 17 130 3",null,2.4);
      a.local(-12,10,.21*sin(t*1.5),1,()=>{
        a.path("M20-2Q1 49-60 39Q-58 18-21 1Z",night?"#438cbe":"#5e69bc",2.2);
        a.path("M6 17Q-14 40-57 37",null,3,"#91e4f8");
      });
      for(let i=0;i<5;i++)a.gleam(-45+21*i,-11-30*sin(i*.58),5+2*cos(t+i));
      if(night){
        a.hat(47,-67,1.9,"#f3385d");
        for(let i=0;i<8;i++){
          const phase=a.loop(.15*t+i/8);
          snowCrystal(a,-48-105*phase,31+44*phase+10*cos(i),7+3*sin(i),phase*PI);
        }
      }
      for(let i=0;i<9;i++){
        const phase=a.loop(t*.48+i/9);
        const dx=(i%2?1:-1)*phase*58;
        const dy=-56-74*sin(phase*PI);
        a.oval(12+dx,dy,3+2*phase,7,night?"#ffd465":"#b3fbff",1.4,"#515594",phase*(i%2?1:-1));
      }
    });
  }

  function glider(f,a){
    const t=sceneTime(f),winter=a.winter;
    a.local(1012+66*sin(t*.23),220+18*cos(t*.62),.13*sin(t*.65),.9,()=>{
      for(const d of [-1,1]){
        for(let j=0;j<3;j++)a.line((132-41*j)*d,-31-j*21,d*17,46,1.8,"#442947");
      }
      a.path("M-145-24Q-130-132 0-129Q130-132 145-24L132-11Q0-88-132-11Z",winter?"#c11e42":"#182e77",4);
      for(let j=-5;j<=5;j++){
        const u=j/5,top=-128+66*u*u;
        a.local(25*j,top,.32*u,1,()=>{
          a.c.scale(1,1-.36*u*u);
          a.path("M-13 6Q0-4 13 6L12 77Q2 68-11 77Z",j%2?(winter?"#ed4054":"#1baec1"):(winter?"#fff1c8":"#ffbc38"),1.7);
          a.path("M-8 12H7",null,4,"#ffffff82");
        });
      }
      if(winter)snowCrystal(a,0,-87,23,t*.26);
      else a.path("M-29-90L0-69 31-90 0-80Z","#fffcdb",1.7);
      a.local(0,75,-.1*sin(t),1,()=>{
        a.runner(0,0,1.15,1,winter?a.rose:a.cyan,null,0);
        for(const d of [-1,1]){
          a.line(0,1,51*d,6,6,a.ink);
          a.line(0,0,48*d,5,3,a.gold);
        }
        a.path("M-20-19Q-59-7-89-37L-77-17-95-15Q-71-4-21-9Z",winter?"#2bb789":"#ed4b54",2);
      });
    });
  }

  function travelPennants(f,a){
    const {t,g,dir}=ridgeWind(f,510,290);
    // Ligne de fanions entre la gare aval et le kiosque, au-dessus du quai.
    a.path("M383 290Q503 350 653 253",null,3,"#503b58");
    for(let i=0;i<8;i++){
      const x=395+32*i,u=(x-383)/270,y=290+120*u-157*u*u;
      const fabric=a.winter?["#a92d55","#398b83","#ddad59"]:["#de5f64","#417d98","#e9ac51"];
      a.local(x,y,dir*(.035+.16*g)*sin(t*2.1+i*.7),.9,()=>{
        a.path("M-12 0Q"+(-5-8*g)+" 8 "+(12+dir*6*g)+" 4L12 31 1 25-11 30Z",fabric[i%3],1.7);
        a.line(-8,8,7+dir*5*g,11,1.3,a.winter?"#f8e9dc":"#fff1c8");
        if(a.winter)a.gleam(1,13,6);
        else a.path("M-7 20 1 8 9 20Z","#fff1c8",0);
      });
    }
    if(a.winter){
      a.local(577,316,.08,1,()=>{
        a.path("M-29 0H30V16Q29 23 23 23H-21Q-29 22-29 16Z","#3f6169",2.4);
        a.path("M-31-2-22-12H22L32-2Z","#e6f4ff",1.5);
        for(let i=-1;i<=1;i++)a.hat(i*16,6,.48,i%2?"#b84161":"#448c80");
      });
    }
  }

  function portraitStand(f,a){
    const {t,g,dir}=ridgeWind(f,290,245);
    const coating=a.winter?"#b4405b":"#586188";
    a.local(290,248,-.08,1,()=>{
      a.path("M-17 8-53 93M12 9 38 92M-4 9-5 76",null,8,"#3d314a");
      a.path("M-42-32H28L40-20V12H-42Z",coating,3.2);
      a.path("M-36-25H20L26-20H-36Z","#f6d69b",0);
      a.path("M-41-34-24-45H11L30-35Z",a.winter?"#f2ffff":"#a69ac2",2);
      a.oval(25,-9,24,21,"#2b243b",3);
      a.oval(25,-9,16,15,a.winter?"#75cccf":"#7686b6",2);
      a.oval(21,-13,7,5,"#defbfa",0,a.ink,-.22);
      a.dot(-29,-9,4,"#ffeab1",1.2);
      if(a.winter)a.path("M-38 4Q-4 14 29 6L20 16Q-1 20-30 12Z","#e8f8ff",0);
    });
    const ready=f.people.some(person=>person.onSeat&&person.sceneRide&&abs(person.body.x-290)<140);
    a.local(353,258,-.22,1,()=>{
      a.path("M0-29H45V27H0Z","#403849",2);
      a.path("M4-24H41V18H4Z",a.winter?"#9acdcf":"#b3d9ee",1);
      const pan=dir*(1+3*g)*sin(t*.9);
      a.local(22,pan+4,0,1,()=>{
        a.path("M-12-17-1-8 9-17M-9-5 8 12M-2-10 15 7",null,3,"#4d4164");
        if(a.winter)a.gleam(14,-12,4);
        a.line(-9,12,-9+dir*5*g,12,1.2,a.winter?"#f2ffff":"#fff1d2");
      });
      if(ready)a.line(5,22,39,22,2,a.gold);
    });
  }

  function welcomeBanners(f,a){
    const {t,g,dir}=ridgeWind(f,690,375);
    for(let i=0;i<2;i++)a.local(664+i*64,378,dir*(.018+.065*g)*sin(t*1.7+i*.5),1,()=>{
      a.path("M-23-15H25V57L0 73-25 57Z",a.winter?"#952c51":"#344f79",2.8);
      a.path("M-19-9H21V54L0 66-20 54Z",null,2,"#fbd08a");
      if(a.winter){
        a.path("M0 4 13 25H8L17 39H-17L-8 25H-13ZM-3 40H3V48H-3Z","#a7d6b7",0);
        a.gleam(0,7,6);
        a.dot(i?6:-5,29,2.4,"#ffd36d");
      }else{
        a.path("M-16 42-4 20 0 25 8 11 18 42Z","#99d3e1",1.2);
        a.path("M1 25 8 11 14 29 7 24Z","#fff1d2",0);
      }
      a.path(`M-17 49Q0 ${53+3*g} 17 49`,null,1.5,a.winter?"#f5c2a0":"#d6ecf7");
      a.line(-28,-17,27,-17,4,"#e2af6f");
    });
  }

  function fondueHanging(f,a){
    const t=sceneTime(f);
    a.local(184,338,.06*sin(t*1.5),1,()=>{
      a.line(0,-37,0,-13,3,"#6e3f36");
      a.path("M-55-12H48L59 1 48 35H-49L-61 17Z","#704132",3);
      a.path("M-51-7H44L51 1 44 29H-44L-53 16Z",a.winter?"#38675d":"#a3533e",1.5,"#e7ac65");
      a.path("M-19 8H17L12 24H-14ZM15 12H24Q30 12 27 17H15",a.winter?"#e78286":"#ffd08d",1.6);
      a.oval(-1,8,18,4,a.winter?"#823b35":"#f5e098",1.4);
      a.oval(-7+2*sin(t*1.6),7+sin(t*2.7),2.2,1.4,a.winter?"#ffd19a":"#fff2c4",0);
      a.oval(5+2*sin(t*1.6+1),8+sin(t*2.7+1),1.8,1.2,a.winter?"#ffd19a":"#fff2c4",0);
      a.path("M-7 5Q-11 0-5-5M4 5Q1 0 7-5",null,1.8,a.winter?"#ffe4b2":"#fff2c4");
      for(const d of [-1,1]){
        if(a.winter)a.path(d<0?"M-35-1-42 14H-28Z":"M38-1 31 14H45Z","#a9d8b8",0);
        else a.dot(d*38,12,4,"#ffd192",1.2);
      }
    });
  }

  function snowTunnel(f,a,ground){
    const {t,g,dir}=ridgeWind(f,475,330);
    for(let i=0;i<2;i++){
      const x=396+196*i,y=ground(x)-2;
      a.local(x,y,i?.20:.13,1,()=>{
        a.path("M-47 4Q-24-20-10-19Q18-20 45 4Q7 16-47 4Z","#acc8ed",0);
        a.path("M-43 2Q-22-35 7-25Q36-22 46 3L19 4Q6-13-11-8L-26 5Z",
          a.winter?"#c6e7ff":"#f5f7fc",2,"#7f92b0");
        a.path("M-26 4Q-17-12 0-13Q14-9 22 5Q-4 14-26 4Z",
          a.winter?"#4d629e":"#5f739c",1.3);
        const spark=dir*(4+11*g)*sin(t*2.2+i*.8);
        if(a.winter){
          a.oval(spark,0,9,2.4,"#9fddfa");
          a.oval(-10+spark,5,4,1.3,"#b8e4fc");
          a.path(`M${-28+dir*4*g} 10Q${-8+dir*7*g} ${6+g*3} ${18+dir*7*g} 10`,null,1.4,"#effaffb0");
          a.gleam(23,-17,4+2*sin(t+i));
        }else{
          a.oval(-6+spark*.28,-1,3,2.4,"#ffe7a0");
          a.oval(3+spark*.28,-2,3,2.4,"#ffe7a0");
        }
      });
    }
  }

  function thawWindow(f,a){
    const {t,g,dir}=ridgeWind(f,628,633),duo=f.age("duo")<6;
    a.local(628,633,0,1,()=>{
      a.path("M-134-5-81-21-26-16 7-25 51-18 104-19 142-5 80 13 29 9-16 21-60 12-102 13Z",
        a.winter?"#255178ba":"#50b5daba",2,a.winter?"#8dd0f6b8":"#ddf8ffff");
      a.path("M-134-5-75-3-60 12M-26-16-30-4-16 21M7-25 32-10 29 9M104-19 96-9 142-5",
        null,1.6,"#d4f7ff86");
      for(let i=0;i<4;i++){
        const x=-92+50*i+25*sin(t*1.25+i*.4);
        const y=4*sin(i*1.84+t);
      if(i===2&&duo&&!f.quiet)a.mug(x,y,.38);
      else if(f.quiet)a.local(x,y,0,.7,()=>{
        a.c.scale(i%2?1:-1,1);
        a.path("M-8 0-17-6-15 0-17 6ZM-8 0Q-1-12 13-1Q1 12-8 0Z","#67bfda",1.3,"#385d84");
      });
      else a.fish(x,y,.39,i%2?1:-1);
      }
      if(a.winter)a.path("M-91-6Q"+(-44+dir*8*g)+" "+(10+g*4)+" 5-6T"+(94+dir*6*g)+"-10",null,3,"#78ebbd89");
      else a.path("M-52-12 "+(4+dir*7*g)+"-6M42 2 "+(76+dir*6*g)+"-5",null,2,"#f4fcff96");
    });
  }

  // La crête est déjà peinte sur le rocher du virage. Les pattes restent
  // posées sur son manteau neigeux, même lorsque la marmotte se redresse.
  function marmot(a,x,y,size,t,wave,scarf){
    const fur="#ba6844",honey="#fba75d",cream="#ffe3a2";
    a.shadow(x-2,y,18*size);
    a.local(x,y,0,size,()=>{
      a.path("M7-5C15-14 17-17 21-14Q27-4 9-2Z","#82443a",1.9);
      a.path("M13-7Q19-17 21-12L20-10Z",honey,0);
      a.oval(-1,-13,13,13,fur,2);
      a.oval(-4,-12,8,10,cream);
      for(const d of [-1,1])a.oval(d*7-1,-2,6,3,"#874032",1.8);
      // La patte tourne autour de l'épaule, la moufle suit le même mouvement.
      a.local(-10,-16,-.98+wave*(.36+.30*sin(t*8)),1,()=>{
        a.line(0,0,0,-13,10);
        a.line(0,0,0,-13,6.6,fur);
        a.path("M-4-10Q-9-13-7-19Q-6-25 0-23Q4-22 4-17Q10-18 5-11Z",scarf,2);
        a.line(-4,-10,4,-11,3,cream);
      });
      a.local(0,-20-sin(t*3)*.65,.08*wave*sin(t*4),1,()=>{
        a.path("M-12-4Q-4 0 12-4L13 2Q5 6-12 3Z",scarf,2);
        a.path("M2 4Q-3 10-10 9L-8 15Q3 14 7 3Z",scarf,1.7);
        a.line(-8,10,-7,14,2,cream);
        for(const d of [-1,1]){
          a.dot(d*11,-19,5.5,fur,2);
          a.dot(d*11,-19,2.7,"#75332e");
        }
        a.path("M-15-13C-15-28 11-27 14-14Q21-1 0-1Q-21-1-15-13Z",fur,2);
        a.path("M-13-13Q-10-24 6-20Q14-17 12-8L7-8Q3-14-2-9Q-6-15-13-10Z",honey,0);
        a.oval(-4,-7,10,6,cream);
        for(const dx of [-10,2]){
          if(a.loop(t,4)>3.84)a.line(dx-1.6,-14,dx+1.6,-14,1.8);
          else{
            a.oval(dx,-14,2.1,3,a.ink);
            a.dot(dx-.5,-15,.8,"white");
          }
        }
        a.oval(-5,-10,3.8,2.4,a.ink);
        a.path("M-9-7Q-5-3 0-7",null,1.5);
        a.path("M-7-5H-3V-2H-7Z","white",.9);
        if(a.winter)a.hat(0,-22,.84,"#ed334d");
      });
      a.oval(10,-12,5,6,scarf,1.8,a.ink,.6);
      a.path("M-15 0Q-10-3-7 0L1-1 6 1Q1 3-15 0Z","#e4efff",0);
    });
  }

  // Le guide s’appuie sur son bâton. Il se retourne avant de répondre au salut.
  function guide(a,x,y,scale,t,look,arm,color){
    const {path,oval,line,dot,ink,cream,gold,local,winter}=a;
    local(x,y,0,scale,()=>{
      a.shadow(0,0,18);
      for(const side of [-1,1]){
        line(side*7,-18,side*9,-4,8,ink);
        oval(side*9-1,-3,8,4,"#9f5041",2);
        line(side*9-6,-1,side*9+5,-1,1.3,cream);
      }
      path("M7-38Q23-43 23-25L19-14H8Z","#75455b",2.3);
      path("M11-36H22L23-27H11Z","#f39348",1.6);
      path("M-16-13Q-18-32-8-37H8Q17-33 16-14Q3-8-16-13Z",color,2.4);
      line(-1,-33,-2,-13,1.9,cream);
      path("M-12-24L-7-21M10-24L6-21",null,2,ink);
      local(-12,-30,-.45+arm*(2.5+.47*sin(t*9)),1,()=>{
        line(0,0,-12,8,10);line(0,0,-12,8,6,color);
        oval(-14,8,5.6,5,winter?"#ffe589":"#7e4750",1.8);
        dot(-13,6,1.6,cream);
      });
      line(11,-30,19,-22,9);line(11,-30,19,-22,5,color);
      oval(19,-22,5,4.6,gold,1.5);
      local(0,-45+sin(t*3)*.65,.08*look,1,()=>{
        oval(0,0,16.5,15,"#fdb477",2.5);
        for(const i of [-1,1]){
          const xx=i*6+look*4;
          oval(xx,0,6,6.2,"#183455",1.7);
          line(xx-3,-2,xx,-4,2,"#bdfaff");
        }
        oval(look*5,5,3.8,2.7,"#ff766b",1);
        path("M-4 9Q0 13 4 9",null,1.6);
        if(winter)a.hat(0,-9,1.12,"#d32650");
        else{
          path("M-15-9L-10-23Q-6-27 4-22L10-24 15-8Z","#da9156",2);
          path("M-15-15L14-14 15-9H-15Z",color,1.2);
          oval(0,-8,22,4,"#f6ce79",2);
          path("M10-15Q13-33 20-30Q23-25 10-15Z","#53ccb7",1.4);
        }
      });
      path("M-14-35Q-5-29 12-36L14-30Q-3-24-14-30Z",winter?"#7ce7cf":gold,1.6);
    });
  }

  function crest(f,a,t,reply,duo){
    // La trouée ne masque ni le joueur ni le faisceau de la longue-vue.
    const open=f.quiet||reply<8?1:a.smooth((1+cos(t*.42))*.58);
    if(!f.quiet&&a.quality)for(const dir of [-1,1]){
      a.c.save();a.c.globalAlpha=(.15+.28*(1-open))*(.36+.64*a.light);
      for(let j=0;j<4;j++)a.oval(954+dir*(23+open*75+j*18),386-8*sin(j+t*.6),31,14,j%2?"#edefff":"#c7d0fa");
      a.c.restore();
    }
    const search=f.quiet?0:clamp(reply/.45)*clamp((1.65-reply)/.55);
    const wave=reply<7?(f.quiet?1:clamp((reply-1.3)*3)*clamp(7-reply)):0;
    if(duo<8)for(const side of [-1,1]){
      const phase=duo-(side+1)*.26;
      const rise=f.quiet?1:a.smooth(phase*2.7)*a.smooth((8-phase)*2.6);
      const x=side<0?886:1008,y=side<0?410:419;
      if(rise>0)a.local(x,y,0,1,()=>{
        a.c.beginPath();a.c.rect(-27,-58,54,58);a.c.clip();
        guide(a,0,(1-rise)*51,.67,t+side,-1,1,side<0?"#d9546f":"#38aa9d");
      });
    }
    const tilt=f.quiet?0:(.05+.14*wave)*sin(t*(wave?6:1.75));
    a.local(978,365,tilt,1,()=>{
      a.c.translate(-978,-365);
      summitFlag(a,t);
    });
    guide(a,957,388,1,t,search*2-1,wave,a.winter?"#cf2855":"#3388ce");
  }

  function summitFlag(a,t){
    // Même fanion d'or que dans la longue-vue, dans le vent du cairn.
    a.local(978,398,0,1,()=>{
      a.shadow(-4,0,10);
      a.line(0,0,0,-86,4.2);
      a.line(.3,0,.3,-86,1.9,"#f8ac61");
      a.local(0,-82,0,1,()=>{
        a.c.scale(-1.48,1.28);
        const g=ridgeGust(t);
        a.c.transform(.96+.04*cos(t*4),(.025+.075*g)*sin(t*5),0,1,0,0);
        a.path("M0 0C-17-6-26 8-47 7Q-31 16-18 19L0 22Z","#ffcb35",1.8);
        a.path("M-44 8Q-28 10-20 6L-23 13Q-13 9-1 15V21Q-25 18-44 8Z","#f18034",0);
        a.path("M-38 9Q-29 9-22 6M-17 4Q-11 0-4 2",null,1.6,"#fff9a6");
        if(a.winter)a.path("M-11 2L-6 10H-8L-4 16H-18L-14 10H-16Z","#198674",1.2);
        else a.path("M-21 15L-15 8-12 11-8 5-3 16Z","#fff8d5",1.2);
      });
      a.line(-2,-81,2,-81,2,a.cream);
      a.line(-2,-61,2,-61,2,a.cream);
      a.dot(0,-86,3.3,a.gold,1.5);
      if(a.winter){
        a.halo(0,-86,24,"#ffcc6aae");
        a.path("M0-95L3-89 9-89 4-84 5-78 0-81-6-78-5-84-9-89-3-89Z","#ffdf6b",1.2);
        a.gleam(0,-87,5+sin(t*3));
        a.path("M-1-56C10-45-10-45 0-34S-6-18 0-10",null,1.5,"#11675b");
        for(const [x,y,tint] of [[2,-51,"#ff786b"],[-2,-40,"#9dffe2"],[3,-28,"#ffe987"],[-1,-16,"#ff786b"]]){
          a.halo(x,y,9,tint+"bd");
          a.dot(x,y,2.3,tint,1);
          a.dot(x+.5,y-.5,1,"white");
        }
      }
      a.path("M-9 1Q-5-5 0-2Q4-3 7 0Q4 3-9 1Z","#fcf6ff",.8,"#a4a8e8");
    });
  }

  function oppositeExpedition(f,a){
    const t=sceneTime(f),duo=f.age("duo"),reply=Math.min(duo,f.age("solo"));
    const wave=reply<7||f.quiet?1:.5+.5*cos(t*1.3);
    if(a.winter&&a.light<.6)a.halo(929,377,63,"#ffc87975");
    crest(f,a,t,reply,duo);
    if(duo<8)for(const d of [-1,1]){
      const rise=f.quiet?1:a.smooth(duo*2.4)*a.smooth((8-duo)*2.6);
      marmot(a,923+d*20,410+4*d,.47*rise,t+d*.23,1,d<0?"#fa586c":"#62daff");
    }
    marmot(a,922,391,.77,t,wave,a.winter?"#3eedd0":"#f34448");
    // La bougie de la lettre de Noël, à l'abri du vent derrière sa vitre.
    if(a.winter){
      a.local(899,409,0,1,()=>{
        a.shadow(0,0,9);
        a.oval(0,-18,3.5,4,null,1.6);
        a.path("M-6-13H6L5 0H-5Z","#fc8046",2);
        a.path("M-8-13L-3-18H3L8-13Z","#dc3a4b",1.6);
        a.line(-6,0,6,0,3);
        a.line(0,-3,0,-6,4,a.cream);
        a.halo(0,-8,29+2*sin(5*t),"#ffb036e0");
        a.oval(0,-9,2,3,"#fffddd",0,a.ink,sin(7*t)*.3);
      });
    }
    if(reply>=7)return;
    // Le salut revient jusqu'à l'oculaire, puis le ciel redevient libre.
    const count=duo<8?9:5;
    for(let i=0;i<count;i++){
      const u=i/(count-1),x=912-362*u,y=340-107*u-61*sin(PI*u);
      const flash=f.quiet?1:clamp(1-abs(reply-.4-u*2.3)*1.6);
      if(flash>0){
        a.halo(x,y,18*flash,"#ffcd76a0");
        a.gleam(x,y,flash*(i%2?7:11));
      }
    }
  }

  register("pistes","Les vacances de Marcel","Patiente sur le quai jusqu’au passage d’un siège.","Pendant que l’un embarque, l’autre attend le siège suivant sur le quai.",(f,a)=>{
    const chair=f.map.sceneChair?.(f.t);
    const queue=f.near(390,428,154,40);
    for(const v of f.changed){
      if(queue.includes(v.p)&&v.still>1.3&&chair?.phase==="stop")f.act(v.p,15);
    }
    for(const e of f.events)if(e.key==="depart"){
      const q=queue.find(p=>p!==e.actor);
      if(q)f.act(e.actor,7,q);
    }
    valleyWheel(f,a);
    travelPennants(f,a);
    if(f.quiet){
      a.suitcase(527,429,0,.8);
      if(f.age("solo")<8)a.hat(527,403,.6,a.gold);
      return;
    }
    const {t,age}=f,k=age("solo"),g=age("duo"),x=537+49*sin(t*.71);
    // À Noël, la valise repart au comptoir pendant que le quai est ouvert.
    if(a.winter&&chair?.phase==="stop")
      a.suitcase(538,429,.08,.75);
    else if(chair?.phase==="down"&&chair.seatY>145)
      a.suitcase(chair.seatX+34,chair.seatY-1,.12,.68);
    else a.suitcase(x+21,429,.07,.87);
    a.runner(x,429,.82,-1,a.winter?a.rose:a.cyan,()=>{
      if(k<8)a.hat(0,-39,.53,a.winter?"#329e70":a.rose);
      if(g<6)a.flag(17,-29+sin(t*6)*8,.9,1);
    },g<6?0:.55);
    if(k<8||g<6){
      const state=f.map.sceneQueue?.(t,f.people);
      const [gaston,ines]=state?.guests||[];
      if(g<6&&state?.renter){
        const r=state.renter;
        a.local(r.x,512,0,.64,()=>a.flag(14*r.d,-12+sin(t*6)*6,1,r.d));
      }
      if(k<8){
        const aim=gaston&&gaston.y>124&&gaston.x>10?gaston:{x:490,y:382};
        const u=a.smooth(k/1.35)*a.smooth((8-k)/1.2);
        const px=548+(aim.x-548)*u,py=391+(aim.y-391)*u-55*sin(u*PI);
        a.hat(px,py,.57,a.gold);
        a.gleam(px+10,py-5,5*sin(k/8*PI));
        if(ines&&ines.y>140&&k>1.3&&k<6.8){
          const sign=ines.x>aim.x?-1:1;
          a.local(ines.x+31*sign,ines.y+16,sign*.15,.83,()=>{
            a.line(0,8,0,23,5,a.brown);
            a.oval(0,0,14,17,"#9fe0fa",2.5);
            a.oval(0,0,11,14,null,1.8,a.cream);
            a.hat(0,4,.37,a.gold);
            a.line(-7,-5,0,-12,2,"white");
          });
        }
      }
    }
  },true);

  // Un tirage en mémoire sur le câble. Seul l’appareil du joueur peut le sauvegarder.
  function portrait(p){
    if(!window.WorldLook?.portraitOf)return null;
    const c=document.createElement("canvas");
    c.width=c.height=108;
    return WorldLook.portraitOf(c,p.id)?c:null;
  }
  register("telesiege","La photo du pylône","Assis sur ton siège, salue ou applaudis pour prendre la pose.","Prenez la pose sur deux sièges successifs. Exporte le diptyque depuis les Souvenirs du carnet.",(f,a)=>{
    const poses=f.d.poses??=new WeakMap();
    for(const v of f.changed){
      const ride=v.p.sceneRide;
      if(!v.p.onSeat||!ride||(!salut(v.gesture)&&v.gesture!==3))continue;
      poses.set(v.p,{at:f.t,ride,gesture:v.gesture});
      const q=f.other(v.p,(_,p)=>{
        const last=poses.get(p);
        return p.onSeat&&last&&p.sceneRide?.j===last.ride.j&&p.sceneRide.up===last.ride.up&&f.t-last.at<15&&last.ride.up===ride.up&&abs(last.ride.j-ride.j)===1;
      });
      if(v.p.isMe||q?.isMe){
        f.act(v.p,.6);
        if(q&&f.act(v.p,.6,q)){
          const pair=[v.p,q].sort((a,b)=>a.sceneRide.j-b.sceneRide.j);
          window.KafAlpages?.queue("telesiege",pair,f.me,a.winter,pair.map(p=>poses.get(p).gesture));
        }
        if(!f.quiet)f.d.print=(q?[v.p,q]:[v.p]).map(p=>({p,img:portrait(p)}));
      }
    }
    glider(f,a);
    portraitStand(f,a);
    if(f.quiet)return;
    const age=f.age("solo");
    a.runner(262,141,.75,1,"#da6f46",()=>a.camera(15,-27,age<6?-.15:.43,.64),0);
    if(age>=11||!f.d.print)return;
    const size=f.d.print.length;
    a.local(665,132-19*clamp(1-age*3),-.05,1,()=>{
      a.c.globalAlpha=clamp(age*3)*clamp(11-age);
      for(const [i,r] of f.d.print.entries()){
        const x=94*(i-(size-1)/2);
        a.local(x,0,i?.055:-.05,1,()=>{
          a.path("M-45-49H45V55H-45Z","#fff8de",2);
          a.path("M-38-42H38V34H-38Z",a.winter?"#badde5":"#e6d7fd",1);
          if(r.img)a.c.drawImage(r.img,-38,-42,76,76);
          else a.camera(0,0,0,1.3);
          a.gleam(0,43,6);
        });
      }
    });
  },true);

  register("station","Les arrivées en fanfare","Salue l’employé à la descente du télésiège.","Retrouvez-vous sur le perron du Chalet.",(f,a)=>{
    for(const v of f.changed)if(salut(v.gesture)&&v.x>687&&v.y>368)f.act(v.p,4);
    const guests=f.near(315,604,68,31);
    if(guests.length>1)f.act(guests.find(p=>p.isMe)||guests[0],8,guests.find(p=>!p.isMe)||guests[1]);
    stationBalloon(f,a);
    welcomeBanners(f,a);
    if(f.quiet)return;
    const arrival=f.map.sceneArrival?.(f.t)??Infinity,age=f.age("solo");
    const duo=f.age("duo")<8;
    const phase=duo?1:age<5?a.smooth(age*2)*a.smooth((4.8-age)*1.8):a.smooth(arrival*2.7)*a.smooth((2-arrival)*2.5);
    const flipped=phase>.5;
    a.runner(708,626,1,1,a.cyan,null,0);
    for(let i=0;i<=(duo?1:0);i++)a.local(710+103*i,552,.04*sin(f.t*3+i),1,()=>{
      a.line(0,20,0,53,6,a.brown);
      a.c.scale(1,Math.max(.025,abs(cos(PI*phase))));
      a.path("M-53-25H53V25H-53Z",a.winter?"#9c2442":"#493b78");
      if(!flipped&&!duo){
        a.path("M-42 14-21-12-9 2 6-16 28 14Z","#b6e1f4",1);
        a.gleam(33,-7,9);
      }else if(i===0){
        a.smallFox(0,16,.69,1,0);if(a.winter)a.hat(10,-6,.49,a.rose);
        if(duo)a.line(20,1,53,8,3,a.gold);
      }else{
        a.line(-53,8,-12,-8,3,a.gold);a.suitcase(2,15,.31,.73);
      }
    });
  },true);

  register("chalet","La fondue filante","Assieds-toi sur l’un des bancs à la table de la fondue.","Asseyez-vous face à face pour faire apparaître les bois de Gérard.",(f,a)=>{
    const seated=b=>b.sit&&b.x>280&&b.x<568&&b.y>514&&b.y<625;
    for(const v of f.changed)if(seated(v.b)){
      if(v.seat||v.still>1)f.act(v.p,8);
      const q=f.other(v.p,b=>seated(b)&&(b.x-429)*(v.x-429)<0);
      if(q)f.act(v.p,8,q);
    }
    cuckoo(f,a);
    fondueHanging(f,a);
    if(f.quiet)return;
    const {t,age}=f,u=age("solo"),g=age("duo"),x=543+50*sin(t*.92);
    const hop=Math.max(0,(x-570)/23);
    a.runner(x,576-18*hop,.78,cos(t*.92)<0?-1:1,a.winter?a.rose:a.cyan,null,.7);
    function thread(X,Y){
      a.c.beginPath();a.c.moveTo(430,555);a.c.quadraticCurveTo(442,591,X,Y);
      a.c.lineWidth=5;a.c.strokeStyle="#b3591a";a.c.stroke();
      a.c.lineWidth=2.6;a.c.strokeStyle="#fff6a2";a.c.stroke();
      a.line(X,Y,X+6,Y-27,3);a.dot(X,Y,6,a.gold,2);
    }
    if(g<7){
      for(const i of [-1,1]){
        const Y=509+i*16*sin(g*PI*1.6);
        if(g<6.4)thread(430+i*51,Y);
        const horns=a.smooth((g-3.5)*1.5)*a.smooth((6.4-g)*3);
        if(horns){
          a.local(430+i*51,Y,0,horns,()=>{
            a.c.scale(i,1);
            a.path("M0 0Q20-8 22-33M11-7L5-23M17-15L32-24M20-21L15-35",null,5,"#ac531f");
            a.path("M0 0Q20-8 22-33M11-7L5-23M17-15L32-24M20-21L15-35",null,2.7,"#ffef8a");
          });
        }
        if(g>6.25)for(let j=0;j<4;j++)a.dot(430+i*(15+j*10),513+80*(g-6.25)**2+j*4,2.5,a.gold);
      }
    }else if(u<6){
      const h=a.smooth(u*2)*a.smooth(6-u),side=f.actor("solo").body.x<429?-1:1;
      const tip=430+side*h*53,y=555-h*(34+27*sin(u*PI/6));
      thread(tip,y);
      for(let j=0;j<3;j++)a.oval(tip+3,y-9-5*j,7*h,2.8*h,null,2.4,"#fff3a4");
    }else thread(x-16,560-18*hop-11*sin(t*3));
  },true);
  register("piste","La trace impossible","En skis ou en luge, décolle sur une bosse.","Dévalez la pente côte à côte pour faire jaillir le fennec.",(f,a)=>{
    for(const e of f.events)if(e.key==="envol")f.act(e.actor,4);
    for(const v of f.changed){
      if(!v.b.gear||v.b.vx<100||v.x>1050)continue;
      const q=f.other(v.p,b=>b.gear&&b.vx>100&&abs(b.x-v.x)<137&&abs(b.y-v.y)<122);
      if(q)f.act(v.p,6,q);
    }
    const floor=x=>f.map.sceneFloor?.(x)??300+x*.35;
    const {g:windG,dir}=ridgeWind(f,550,350);
    raceArch(f,a,floor);
    snowTunnel(f,a,floor);
    if(f.quiet)return;
    const duoAge=f.age("duo"),u=f.age("solo"),x=182+742*(duoAge<6?duoAge/6:a.loop(f.t/12));
    for(let i=0;i<34;i++){
      const X=194+i*21;
      if(X>335&&X<552&&u>6)continue;
      if(a.winter&&a.loop(f.elapsed*.18+i*.052)>.75)continue;
      const y=floor(X)-3+4*(i%2);
      a.oval(X+dir*windG*2,y,6*(1-.18*windG),2.4,a.winter?"#829cd886":"#745c9282",0,a.ink,.46);
    }
    if(x<335||x>552||u<6||duoAge<6){
      const y=floor(x)-abs(sin(x*.02))*13;
      a.local(x,y,duoAge<6?1.12:.17,.8,()=>{
        a.smallFox(0,0,.92,1,1);
        if(a.winter)a.hat(10,-21,.51,a.rose);
      });
      a.trail(x+dir*windG*2,y,7,"#fbffff");
    }
  },true);

  register("lac","La pêche à l’envers","Prends de l’élan et fais demi-tour sur la glace.","Lancez deux lignes dans le trou de pêche de Firmin en même temps.",(f,a)=>{
    const dirs=f.d.dirs??=new WeakMap();
    const anglers=f.people.filter(p=>f.map.sceneFishing?.(p.id));
    if(anglers.length>1){
      const p=anglers.find(p=>p.isMe)||anglers[0];
      f.act(p,6,anglers.find(q=>q!==p));
    }
    for(const v of f.changed){
      if(!v.b.ground?.ice){dirs.delete(v.p);continue}
      if(abs(v.b.vx)<44)continue;
      const dir=Math.sign(v.b.vx);
      if(dirs.get(v.p)===-dir&&f.act(v.p,4))f.d.follow=v.x;
      dirs.set(v.p,dir);
    }
    iceSerpent(f,a);
    thawWindow(f,a);
    if(f.quiet)return;
    const u=f.age("solo"),v=f.age("duo"),target=f.actor("solo")?.body;
    const firmin=f.map.sceneFirmin?.(f.t);
    const dt=Math.max(0,Math.min(.2,f.t-(f.d.tick??f.t)));
    f.d.tick=f.t;
    if(u<5&&target)f.d.follow+=(target.x-f.d.follow)*(1-Math.exp(-dt*3));
    const walk=firmin?.phase==="aller"||firmin?.phase==="retour";
    const patrol=walk?firmin.x-39*firmin.d:601+205*sin(f.t*.47);
    f.d.patrol=(f.d.patrol??patrol)+(patrol-(f.d.patrol??patrol))*(1-Math.exp(-dt*2));
    const x=v<6?483+66*sin(v*3):u<5?Math.max(34,Math.min(949,f.d.follow)):f.d.patrol;
    a.c.save();a.c.globalAlpha=.68;
    a.fish(x,636+8*sin(f.t*2),1,v<6?Math.sign(cos(v*3))||1:u<5?(target.vx<0?-1:1):walk?firmin.d:cos(f.t*.47)>0?1:-1);
    a.c.restore();
    if(v<6){
      const k=sin(v*PI/6);
      a.mug(482,617-51*k,.94);
      a.oval(482,605,30*k,6*k,null,2,"#f1ffff");
      if(a.winter)for(let i=0;i<3;i++)a.gleam(461+18*i,603-70*k+4*sin(f.t*3+i),k*5);
    }
  },true);

  register("sommet","Le salut d’en face","Regarde dans la longue-vue, puis salue depuis le promontoire.","Après la visée, saluez ensemble sur la crête. À l’aube, retrouvez la carte postale dans les Souvenirs du carnet.",(f,a)=>{
    for(const e of f.events)if(e.key==="vue")f.mark("vise",e.actor);
    for(const v of f.changed){
      if(!salut(v.gesture)||v.x>655||v.y>380)continue;
      if(f.age("vise")<24&&v.p===f.actor("vise"))f.act(v.p,3);
      const partner=f.actor("salut");
      if(f.age("vise")<24&&f.age("salut")<5&&partner!==v.p&&f.people.includes(partner)
        &&partner.body.x<=655&&partner.body.y<=380&&f.act(v.p,7,partner)){
        const sky=window.WorldSky.state();
        if(sky.hour<12&&Math.abs(sky.altitude)<.18)f.d.postcard={pair:[partner,v.p],poses:[f.d.pose,v.gesture]};
      }
      f.d.pose=v.gesture;
      f.mark("salut",v.p);
    }
    cloudWhale(f,a);
    oppositeExpedition(f,a);
    if(f.d.postcard&&(f.quiet||f.age("duo")>1.8)){
      if(f.age("duo")<7)window.KafAlpages?.queue("sommet",f.d.postcard.pair,f.me,a.winter,f.d.postcard.poses);
      f.d.postcard=null;
    }
  },true);
})();
