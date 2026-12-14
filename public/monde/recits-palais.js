// Trois scènes déclenchées directement par les objets originaux.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  // La scène est accrochée aux deux lampadaires. La voie du train passe
  // au-dessus des cadeaux et laisse le tronc du sapin accessible.
  function bandstand(f,a,duet,splash){
    const {c,local,path,oval,dot,line,halo,gleam,ink,gold,cream,rose,cyan,winter}=a;
    const t=f.quiet?0:f.t;
    const beat=abs(sin(t*4.8)),flash=duet?1:0;
    const ribbon=winter?"#078b76":"#804ac5";
    function garland(x,y,end,h,drop,n){
      const point=u=>[x+(end-x)*u,y+(h-y)*u+4*u*(1-u)*drop];
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+end)*.5,(y+h)*.5+drop*2,end,h);
      c.lineWidth=2;c.strokeStyle=ink;c.stroke();
      for(let j=1;j<n;j++){
        const u=j/n,[px,py]=point(u);
        local(px,py,Math.atan2(h-y+4*(1-2*u)*drop,end-x)+.13*sin(t*2+j),.85,()=>{
          path("M-9 0H9V12L0 21L-9 12Z",[ribbon,gold,rose,cyan][j%4],1.6);
          path("M-6 2H6V5H-6Z",cream,0);
          dot(0,10,2,cream);
        });
      }
    }
    if(!winter){
      garland(339,207,558,292,55,9);
      garland(757,288,942,225,53,8);
      // Kiosque de cuivre au fond de la mare, le ponton reste au premier plan.
      local(693,524,0,1,()=>{
        a.shadow(0,6,75);
        for(const s of [-1,1]){
          line(s*56,-9,s*56,-62,9,ink);
          line(s*56,-9,s*56,-62,6,"#ce673c");
          line(s*56-1,-14,s*56-1,-59,2,gold);
          for(const y of [-12,-55])oval(s*56,y,6,4,gold,1.5);
        }
        path("M-62-6V-67H62V-6Z","#43265d",2);
        path("M-53-5V-54Q0-84 53-54V-5Z","#623877",0);
        for(const x of [-56,56]){line(x,-9,x,-54,5,"#c96937");line(x-1,-9,x-1,-54,2,gold)}
        path("M-67-61Q0-118 67-61V-54H-67Z","#b32f52",2.5);
        path("M-61-62Q0-110 61-62Z",rose,0);
        path("M-48-61Q-32-82-9-87L-25-61ZM48-61Q32-82 9-87L25-61Z",cream,1.4);
        path("M-68-61H68V-54Q57-41 45-53Q34-41 22-53Q11-41 0-53Q-11-41-22-53Q-34-41-45-53Q-57-41-68-54Z",ribbon);
        line(-67,-61,67,-61,3,gold);
        dot(0,-86,7,gold,2);gleam(-2,-88,5);
        for(let i=-5;i<=5;i++){
          const x=i*12,col=(i+Math.floor(t*4))%3?cream:gold;
          dot(x,-56,2.4,col);if(duet||a.light<.5)halo(x,-56,10,"#ffc54d99");
        }
        for(const s of [-1,1]){
          const x=s*34;
          a.runner(x,-7,.76,-s,s>0?cyan:rose,()=>{
            oval(2,-11,15,8,gold,2);oval(2,-15,15,5,cream,1.8);
            for(const d of [-1,1])line(d*16,-24,d*6,-16-10*(.5+.5*sin(t*9+s*d*1.5)),2.8,ink);
          },0);
        }
        local(0,-22-3*beat,0,.8,()=>{
          dot(0,0,20,"#c23761",2);dot(0,0,16,gold,1.6);
          path("M-12 5Q-4 0 2 6T12 4L12 1Q4-4-1 0T-12 1Z",ink,0);
          line(0,-12,0,12,2,ink);
        });
        path("M-73-9H73V0H-73Z","#aa4b35",2);
        line(-71,-7,71,-7,2.6,gold);
      });
    }else{
      // Locomotive sur une voie courbe, fumée et roues suivent le même axe.
      const rail=u=>[532+179*u,404+36*sin(PI*u)];
      for(const dy of [0,5]){
        c.beginPath();for(let i=0;i<=24;i++){const [x,y]=rail(i/24);c.lineTo(x,y+dy)}
        c.strokeStyle=dy?ink:"#f8d67c";c.lineWidth=3;c.stroke();
      }
      for(let i=0;i<=22;i++){const [x,y]=rail(i/22);line(x,y-1,x,y+5,3,"#874337")}
      const cycle=f.quiet?.68:a.loop(t/9);
      for(let j=3;j>=0;j--){
        const u=cycle*1.94-j*.23-.08;
        if(u<=0||u>=1)continue;
        const [x,y]=rail(u);
        local(x,y,Math.atan(.63*cos(PI*u)),.82,()=>{
          c.globalAlpha*=Math.min(1,12*u,12*(1-u));
          if(j){
            path("M-20-24H20L16-6H-16Z",j===2?rose:ribbon);
            for(let k=-1;k<=1;k++){
              const d=k*11;
              line(d,-22,d,-12,8,[gold,cyan,rose][k+1]);line(d,-26,d,-10,2,cream);
            }
            line(-19,-24,19,-24,3,gold);
          }else{
            path("M-19-7V-34H0V-26H17Q26-22 19-9L20-7Z",rose);
            path("M-22-34Q-18-43 3-37L5-33Z",ribbon,1.6);
            path("M-14-29H-5V-19H-14ZM9-26L6-36H19L16-26Z",gold,1.6);
            dot(20,-19,4,cream,1);halo(24,-19,19,"#ffd665be");
            if(!f.quiet)for(let k=0;k<4;k++){
              const v=a.loop(t*1.3+k*.25);oval(12-36*v,-37-22*v,3+6*v,3+4*v,"rgba(255,251,245,"+(.8*(1-v))+")");
            }
          }
          line(-22,-7,21,-7,4,ink);
          for(const dx of [-12,11]){
            dot(dx,-5,6,gold,2);dot(dx,-5,2,ink);
            line(dx,-5,dx+4*cos(t*7),-5+4*sin(t*7),1.6,rose);
          }
        });
      }
    }
    // Rubans de lumière sur l'eau sous le bois, divisés par les remous.
    if(a.quality)for(let j=0;j<13;j++){
      const x=697+19*sin(j*4+t*2),y=563+j*3.5;
      line(x-8-j*.6,y,x+12+sin(j)*7,y,2,j%2?"#fff4c581":"#fa78ad69");
    }
    if(f.quiet)return;
    for(let i=0;i<5+flash*6;i++){
      const v=a.loop(t*(.36+flash*.2)+i*.194);
      const x=691+(i%2?1:-1)*(57+26*v)+sin(t*3+i)*8;
      local(x,(winter?423:486)-52*v-splash*12,0,1,()=>{
        c.globalAlpha*=sin(v*PI);a.music(0,0,.64+v*.34);
      });
    }
  }

  function mint(f,a,elapsed){
    const {c,local,path,oval,dot,line,halo,gleam,ink,gold,cream,rose,cyan,winter}=a;
    const active=elapsed<4.8&&!f.quiet;
    const cycle=f.quiet?.05:a.loop(f.t*.39+(active?Math.min(elapsed,4)*.5:0));
    const punch=Math.pow(Math.max(0,cos((cycle-.56)*2*PI)),4);
    const metal=winter?"#148c8f":"#b44b39",trim=winter?"#baffea":"#ffd074";
    function gear(x,y,angle,s){
      local(x,y,angle,s,()=>{
        dot(0,0,20,"#7d3840",3);
        for(let i=0;i<8;i++){
          c.rotate(PI/4);
          path("M-4-18L-3-24H3L4-18",gold,1.8);
        }
        dot(0,0,16,gold,2);
        dot(0,0,12,"#ad4e30",1.3);
        for(let i=0;i<3;i++){c.rotate(2*PI/3);line(0,0,0,12,4,gold)}
        dot(0,0,5,cream,2);
      });
    }
    // Atelier sur le côté du tas d'or. L'espace de la grande pièce est dégagé.
    local(460,536,0,1,()=>{
      a.shadow(0,4,126);
      path("M-75-7V-91Q-75-108-54-108H-6Q16-108 16-91V-79H-53V-8Z",metal,3);
      path("M-68-10V-90Q-68-101-56-101H-8Q8-101 8-89",null,3,trim);
      for(const x of [-60,-42,-23,0])dot(x,-95,3,gold,1);
      path("M-19-78H11V-59H-19Z","#63394c",2);
      const y=-56+punch*24;
      line(-4,-76,-4,y-8,12,ink);line(-4,-76,-4,y-8,9,"#d69d4c");
      path("M-74-22H97Q108-22 108-11Q108 0 97 0H-74Q-86 0-86-11Q-86-22-74-22Z","#6a2b3a",3);
      for(let j=0;j<12;j++){
        const x=-73+j*15;
        dot(x,-11,5.8,"#b06249",1.5);dot(x+cos(cycle*PI*4)*2,-11+sin(cycle*PI*4)*2,2,gold);
      }
      line(-74,-22,96,-22,3,trim);
      // L'avance s'arrête pendant la frappe du poinçon.
      const offset=cycle<.5?a.smooth(cycle*2):1;
      for(let j=-1;j<3;j++){
        const x=-4+41*(j-1+offset);
        if(x< -68)continue;
        if(winter&&x>12){
          local(x,-33,0,1,()=>{
            path("M-12-9H12V9H-12Z",rose,2);
            path("M-14-12H14V-6H-14Z",trim,1.3);
            line(0,-11,0,9,4,gold);oval(4,-15,5,3,null,2,cream,-.5);oval(-4,-15,5,3,null,2,cream,.5);
          });
        }else{
          oval(x,-26,13,4,"#bf6d29",1.8);oval(x,-29,13,4,gold,1.5);
          if(x>12)line(x-6,-30,x+6,-30,1.6,cream);
        }
      }
      local(-4,y,0,1,()=>{
        path("M-8-17H8V0H-8Z","#ffce75");
        path("M-23 0L-18-11H18L23 0Z",metal,2.4);
        line(-20,-2,20,-2,3,gold);
      });
      gear(-65,-64,cycle*2*PI,1.12);gear(-41,-39,-cycle*2*PI,.65);
      if(!f.quiet&&punch>.58)for(const d of [-1,1]){
        halo(-4+23*d,-32,23,"#ffdf67b8");gleam(-4+25*d,-35,7*punch);
      }
      a.runner(78,-24,1.02,-1,winter?cyan:"#9e69ce",()=>{
        // Loupe d'inspection, monture en laiton et verre bleuté.
        local(19,-26,active?-.25+punch*.45:.13,1,()=>{
          line(0,8,4,20,5,ink);dot(0,0,11,"#74e3f7ac",2);
          oval(0,0,9.5,9.5,null,2,gold);line(-5,-4,-1,-7,2.5,cream);
        });
      },0);
      if(active)for(let j=0;j<4;j++){
        const u=a.loop(elapsed*1.7-j*.25);
        const x=94+55*u,y=-29-75*sin(u*PI)+24*u;
        oval(x,y,3+6*abs(cos(u*11)),9,gold,1.5);gleam(x,y,4);
      }
    });
    // Les piliers coupent les reflets. L'écume se reforme après chacun.
    if(a.quality&&!f.quiet)for(const x of [133,372,575,834,1104]){
      for(let i=0;i<6;i++){
        const dx=sin(f.t*2+i)*13;
        const y=678+6*i;
        line(x-23+dx,y,x+15+dx,y,2,i%2?"#f5b5307a":"#fff6b456");
      }
      for(let j=0;j<6;j++){
        const u=a.loop(f.t*.7+j/6);
        oval(x-80+56*u,675-10*sin(u*PI)*(1+j%2),1+2*u,2,"#b3f3ffac");
      }
    }
  }

  function concert(f,a,duet,seated){
    const {c,local,path,oval,dot,line,halo,gleam,ink,gold,cream,rose,cyan,winter}=a;
    const t=f.quiet?0:f.t;
    const note=f.d.notes.at(-1),pitch=note?note.midi:60;
    const power=f.quiet?0:Math.max(0,1-f.age("note")*1.6,duet?.7:0);
    const colors=winter?["#60efd2","#ff606f","#ffdb76"]:["#6ff6ff","#ff5de8","#a692ff"];
    // Les poursuites éclairent les tapis. Garder la vidéo et la cabine lisibles.
    for(const [i,x] of [266,638,810,1193].entries()){
      const y=i<2?273:292;
      const col=colors[(i+pitch)%3];
      const target=(i<2?432:960)+(i%2?1:-1)*(104+62*sin(t*.71+i))+(pitch-60)*power*3;
      const radius=60+28*power;
      if(a.quality){
        const beam=c.createLinearGradient(0,y,0,632);
        beam.addColorStop(0,col+"54");beam.addColorStop(.54,col+"16");beam.addColorStop(1,col+"36");
        c.save();c.globalAlpha*=(seated?.45:.76)+power*.22;
        c.globalCompositeOperation="screen";
        c.beginPath();c.moveTo(x-9,y);c.lineTo(target-radius,630);c.lineTo(target+radius,630);c.lineTo(x+9,y);c.closePath();
        c.fillStyle=beam;c.fill();oval(target,631,radius,10,col+"65");
        c.restore();
      }
      local(x,y,Math.atan((x-target)/(630-y)),1,()=>{
        path("M-14-19Q-20-10-12 5H12Q20-12 14-19Z","#42345f",2.4);
        path("M-15-6H15L20 6H-20Z","#251e39",2);
        oval(0,6,17,5,col,1.8);
        oval(-4,6,9,2,cream);
        line(-10,-13,10,-13,2,col);
        halo(0,7,23+12*power,col+"88");
      });
      if(a.quality&&!f.quiet)for(let k=0;k<6;k++){
        const u=a.loop(k*.163+t*.14);
        const px=x+(target-x)*u+sin(k*32+i)*u*32;
        const py=y+(626-y)*u;
        dot(px,py,.9+power,col+"aa");
      }
    }
    // Rampe à diodes de la mezzanine, alimentée par les notes locales et distantes.
    local(904,224,0,1,()=>{
      path("M-135-16H135V16H-135Z","#261935",2.4);
      for(let j=0;j<39;j++){
        const x=-130+j*6.8;
        let level=1;
        for(const n of f.d.notes){
          const strength=1-(f.t-n.at)*1.3;
          if(strength<=0)continue;
          level=Math.max(level,Math.ceil(5*strength-abs(j-(n.midi-48)*1.6)*.67));
        }
        for(let v=0;v<5;v++){
          const color=v===4?cream:colors[(v+Math.floor(j/13))%3];
          c.fillStyle=v<level?color:"#483152";c.fillRect(x,9-5*v,5,3);
        }
      }
      if(winter)for(const d of [-1,1])a.sock(d*118,13,d*.13,.68);
    });
    // Boule à facettes entre les enceintes, animée à la pulsation du piano.
    local(571,205,0,1,()=>{
      line(0,-54,0,-29,3,ink);
      dot(0,0,32,"#281b53",2);
      c.save();c.beginPath();c.arc(0,0,30,0,2*PI);c.clip();
      for(let j=-4;j<=4;j++)for(let k=-5;k<=5;k++){
        const angle=(k+a.loop(t*.6))*PI/10;
        const rad=Math.sqrt(930-j*j*42);
        const x=rad*sin(angle),y=j*6.5;
        c.fillStyle=colors[(j*4+k+36)%3];
        c.globalAlpha=.6+.35*sin(t*2+k+j);c.fillRect(x-3,y-3,Math.max(2,rad*.28*cos(angle)),5.6);
      }
      c.restore();gleam(-12,-12,9+power*7);gleam(17,9,6);
      if(winter)a.hat(0,-24,1.22,rose);
    });
  }

  register("kafville","La tournée de Kafky","Rebondis sur le cochon-bouée. Suis la vague jusqu’au ponton.","À deux, alternez les rebonds avant que la vague ne s’éteigne.",(f,a)=>{
    const {events,age,actor,act,mark,t,quiet}=f;
    const {oval,line,dot,local,path,cream,ink,rose,gold,cyan,runner,winter,loop,smooth,gleam,music}=a;
    for(const e of events)if(e.key==="bouee"){
      const prev=actor("souffle");
      act(e.actor,.2);
      if(prev&&prev.id!==e.actor?.id&&age("souffle")<4)act(e.actor,.25,prev);
      mark("souffle",e.actor);
    }
    const ageWave=age("souffle"),duet=age("duo")<5;
    const u=loop(t/31);
    const onBridge=u<.29;
    const phase=clamp((ageWave-1.05)/1.1);
    const splash=sin(PI*phase);
    bandstand(f,a,duet,splash);
    if(quiet)return;
    const x=onBridge?590+135*smooth(u/.29):650;
    // Le chef de fanfare traverse le ponton. Son cuivre reste devant le parapet.
    if(onBridge){
      a.c.save();a.c.globalAlpha*=Math.min(1,u*45,(.29-u)*45);
      for(let j=2;j>=0;j--){
        const px=x-j*27;
        if(px<602||px>721)continue;
        runner(px,535-7*splash,.74,1,[rose,cyan,gold][j],()=>{
          if(j===0){
            path("M8-22H22L36-32V-12L22-18H8Z",gold);
            oval(36,-22,4,10,"#97432b",2);
            line(21,-26,24,-26,3,gold);
          }else{
            oval(21,-10,11,11,cream,2);line(14,-22,27,-11,2);
          }
        });
      }
      if(x>620)music(x+23,482-10*sin(t*5),.72);
      a.c.restore();
    }
    if(ageWave<2.6){
      for(const [i,[px,py]] of [[749,603],[651,606],[626,583],[598,601]].entries()){
        const v=clamp((ageWave-.24*i)/.8);
        if(v<=0||v>=1)continue;
        oval(px,py-2,7+36*v,4+10*v,null,3*(1-v),"#cffcff");
        for(let j=-2;j<=2;j++)dot(px+j*15*v,py-30*sin(PI*v)*(1-.14*abs(j)),2.6*(1-v)+1,"#eaffff");
      }
      if(splash>0)for(let i=0;i<14;i++){
        const v=clamp(phase*1.35-i*.027);
        dot(601+(x-601+8*sin(i*3))*v,598-93*v-(65+18*cos(i))*sin(PI*v),1+3*sin(PI*v),winter?cream:cyan,1);
      }
      if(winter&&splash>0){a.halo(646,358,37,"#ffe98297");gleam(646,358,10*splash)}
    }
    // Une fausse note fait s'envoler les oiseaux. Le cadran est seulement décoratif.
    const birds=Math.min(ageWave-1.2,onBridge?-1:(u-.29)*31);
    if(birds>0&&birds<4)for(let j=0;j<4;j++){
      const v=clamp((birds-j*.16)/3.2);
      if(v<=0||v>=1)continue;
      local(339+200*v+j*30,285-319*v+14*sin(j+v*6),-.4,1-v*.5,()=>{
        const flap=8*sin(t*15+j);
        line(-10,flap,0,0,3,ink);line(0,0,9,flap,3,ink);dot(1,0,3,cream,1);
      });
    }
    if(duet&&age("duo")<1.6){
      for(let i=0;i<5;i++)music(457+i*23,382-22*abs(sin(t*4+i)),.68);
    }
  });

  register("coffre","La monnaie du Bon Roi","Tourne la grande pièce K avec ↓ et surveille la goulotte.","Pendant que l’un tourne la pièce, que l’autre se place sur la balance.",(f,a)=>{
    const {events,people,act,age,actor,quiet,d,t}=f;
    const {local,path,oval,dot,line,cream,ink,gold,rose,cyan,winter,gleam,halo,smooth}=a;
    for(const e of events)if(e.key==="piece"&&act(e.actor,4.9))d.fork=false;
    const elapsed=age("solo");
    const partner=people.find(p=>p.id!==actor("solo")?.id&&f.map.displayLift&&p.body.ground?.seat&&p.body.x>1140&&abs(p.body.y-507)<26);
    if(partner&&elapsed<1.65&&!d.fork){act(actor("solo"),0,partner);d.fork=true}
    mint(f,a,elapsed);
    if(quiet)return;
    // Un écu ébréché sous la bouche de la goulotte, puis deux tracés suivant les tas d'or.
    function coin(x,y,k,turn){
      local(x,y,turn,k,()=>{
        a.c.scale(.44+.56*abs(cos(turn*.8)),1);
        path("M-8-16Q4-23 16-11L11-7L19-5Q22 12 7 18Q-9 24-17 9Q-25-6-8-16Z","#b76020",2.5);
        oval(-1,-2,16,16,gold,1.8,"#ffed76");
        oval(-1,-2,12,12,"#e88c24",1.3,"#aa5224");
        for(const [x1,y1,x2,y2] of [[-5,-9,-5,5],[-5,0,4,-9],[-3,-2,5,5]])line(x1,y1,x2,y2,3,cream);
        gleam(-12,-12,4);
      });
    }
    if(elapsed>5.6){
      const shake=sin(t*3);
      for(let j=0;j<3;j++)oval(678+j*8,71-j*4+shake,11,4,gold,1);
      coin(686+shake,84,1.03,shake*.12);return;
    }
    const route=d.fork?[[687,84],[687,170],[617,260],[539,292],[477,275],[420,281],[504,330],[546,405],[585,522],[586,655]]:
      [[687,84],[687,170],[764,241],[796,325],[826,369],[883,412],[900,477],[924,541],[924,620],[924,665]];
    const k=clamp(elapsed/3)*9, i=Math.min(8,Math.floor(k)),u=k-i;
    const [x0,y0]=route[i],[x1,y1]=route[i+1];
    const x=x0+(x1-x0)*u,y=y0+(y1-y0)*u-(i<2?0:18)*sin(PI*u);
    if(elapsed<3&&!(y>597&&y<638))coin(x,y,1-.28*k/9,elapsed*7);
    if(elapsed<1.1){
      for(let j=0;j<7;j++)oval(874+11*sin(elapsed*8)*j/7,6+j*9,4,6,null,2.4,"#a65024",j%2?.28:-.24);
    }
    if(elapsed<2.75)return;
    const v=clamp((elapsed-2.75)/2.85);
    const dx=(d.fork?561:810)+155*smooth(v);
    const dy=663+sin(t*5)*3+45*(1-clamp(v*6));
    if((dx>645&&dx<767)||dx>984)return;
    a.c.save();a.c.globalAlpha*=Math.min(1,(1-v)*6);
    oval(dx,dy+5,28,5,null,2,"#b4eff3");
    local(dx,dy,.08*sin(t*5),.91,()=>{
      oval(0,-7,22,12,gold,2);oval(-6,-9,10,6,"#ffdf67",1.5);
      dot(13,-22,11,gold,2);dot(17,-24,2,ink);
      path("M22-22L37-19L23-15Z",rose,1.5);
      if(d.fork) local(11,-32-100*(1-smooth(v*2)),.12,.8,()=>{
        path("M-16 0L-21-19L-7-10L0-24L8-10L21-19L16 0Z",gold);dot(0,-7,4,winter?cyan:rose,1.4);
      });
      if(winter&&!d.fork)a.hat(12,-32,.67,rose);
    });
    halo(dx+28,dy-14,24,"#ffad4277");coin(dx+28,dy-14,.48,v*4);
    a.c.restore();
  });

  register("studio","La session du canapé","Joue six notes de suite au piano. La lumière remonte vers le canapé.","Un autre joueur peut répondre sur les pads ou applaudir juste après la phrase.",(f,a)=>{
    const {d,events,changed,age,act,t,mark,actor,quiet}=f;
    const {dot,oval,local,line,halo,gleam,cream,rose,cyan,gold,ink,winter,smooth,music}=a;
    d.notes??=[];
    for(const e of events)if(e.key==="piano"){
      if(age("note")>2||actor("note")!==e.actor)d.n=0;
      mark("note",e.actor);
      d.n=(d.n||0)+1;
      d.notes.push({at:t,midi:e.value});
      if(d.n>=6){act(e.actor,1.7);d.n=0}
    }
    while(d.notes.length>16||d.notes.length&&t-d.notes[0].at>2.6)d.notes.shift();
    for(const {p,gesture,x,y,hit} of changed){
      if(age("solo")<5&&actor("solo")?.id!==p.id&&(gesture===3||hit&&x>=1034&&x<=1128&&abs(y-482)<36))act(actor("solo"),2.5,p);
    }
    const seated=f.people.some(p=>p.body.sit&&abs(p.body.x-1006)<44&&abs(p.body.y-562)<30);
    const volume=seated?.25:1;
    const duet=age("duo")<3;
    concert(f,a,duet,seated);
    if(quiet)return;
    // Ombres projetées sur les deux panneaux latéraux, sans recouvrir la vidéo.
    for(const [i,x] of [807,1004].entries())local(x,484,0,.92,()=>{
      const tilt=sin(t*4+i)*.15*volume;
      a.c.globalAlpha*=.33;
      oval(0,-22,16,21,ink);dot(22*tilt,-48,14,ink);
      line(-10,-31,-18,-49-12*tilt,7);line(10,-31,17,-20+52*tilt,6);
      if(!seated)music(8,-76-9*tilt,.75);
    });
    for(const n of d.notes){
      const v=clamp((t-n.at)/2.4);
      const x=967+(n.midi-48)*4.27+(792+(n.midi-48)*8.5-967-(n.midi-48)*4.27)*smooth(v);
      const y=532-335*smooth(v)-33*sin(PI*v);
      const col=[rose,cyan,gold,"#8cf9ad"][n.midi%4];
      a.c.save();a.c.globalAlpha*=Math.min(1,(1-v)*6);
      halo(x,y,21,col+"88");dot(x,y,5,col,1.5);line(x+4,y,x+4,y-15,2,cream);
      if(winter)gleam(x+2,251,5*sin(v*PI));
      a.c.restore();
    }
    if(age("solo")<2.8){
      const power=1-smooth((age("solo")-1.4)/1.4);
      for(let j=0;j<2;j++){
        const x=388+j*127,y=464;
        const tilt=-1.05+power*1.7;
        line(x,y,x+sin(tilt)*12,y-cos(tilt)*12,2,cream);dot(x,y,2,rose,1);
      }
    }
    if(duet)for(let i=0;i<5;i++){
      const v=(i/5+age("duo"))%1;
      halo(1059+13*i,487,15,"#75fff988");
      music(1059+i*13,474-58*v,.7);
    }
  });
})();
