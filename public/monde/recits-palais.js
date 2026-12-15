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

  // Dans l'embrasure, les domestiques passent derrière les vantaux.
  function courtyard(f,a,wave){
    const {c,local,path,oval,dot,line,halo,gleam,gold,cream,rose,cyan,ink,winter,loop,smooth}=a;
    const t=f.quiet?0:f.t;
    const night=a.light<.48;
    const flag=winter?"#078675":"#b02d6e";
    const lining=winter?"#055660":"#842152";
    const near=f.near(183,432,60,54).length>0;
    for(const {p,gesture,x,y} of f.changed){
      if(x<350&&y<476&&gesture===0)f.mark("parade",p,4);
    }
    const salute=f.quiet?0:1-smooth((f.age("parade")-2)/2);
    // Bannières de soie sur les deux tours. Les rubans sortent vers la droite.
    for(const [j,x,y] of [[0,70,95],[1,324,124]]){
      local(x,y,0,1,()=>{
        line(0,0,0,-29,5);line(0,0,0,-29,2.4,gold);
        dot(0,-29,4.5,gold,1.5);
        local(1,-24,.06*sin(t*2+j)+salute*.16,1,()=>{
          c.transform(1,.06*sin(t*2.7+j),0,1,0,0);
          path("M0 0C27-10 42 13 77 2L64 17L76 30C39 40 29 15 0 25Z",flag,1.8);
          path("M40 11Q53 19 75 4L63 17L74 29Q54 33 41 27L51 25Z",lining,0);
          path("M3 3Q19-2 38 7M3 21Q19 16 39 24M48 27Q58 31 71 27",null,1.8,gold);
          path("M9 8L15 12L19 5L23 12L30 9L27 17L12 16Z",cream,1,lining);
          if(winter)gleam(55,18,6);
        });
      });
    }
    for(const [x,y,turn] of [[71,242,-.07],[305,259,.16],[299,379,.12]]){
      local(x,y,turn,1,()=>{
        path("M-17 0H17L13 9H-13ZM-20-2H20V2H-20Z",flag,1.4);
        line(-12,5,12,5,1.5,gold);
        for(let j=-2;j<=2;j++){
          const dx=j*7,dy=-3+sin(t*3+x+j)*(1+salute*4);
          oval(dx,dy,5,3,winter?"#258567":"#72b63b",1,ink,j*.45);
          dot(dx,dy-1,2.8,j%2?rose:cream,1);dot(dx,dy-2,1.2,gold);
        }
        if(night)halo(0,-14,34,"#ffa04163");
      });
    }
    local(183,433,.045,1,()=>{
      const arch="M-34 0L-34-49C-34-94 32-94 34-49L35 0Z";
      const light=c.createLinearGradient(0,-78,0,1);
      light.addColorStop(0,lining);light.addColorStop(.7,night?"#ffc474":"#ff9569");light.addColorStop(1,"#863c52");
      path(arch,light,2.3);
      c.clip(new Path2D(arch));
      path("M-16-29V-45A16 16 0 1 1 16-45V-29Z",winter?"#6ef5db":cream,1.6,lining);
      path("M-9-31V-56M0-31V-60M9-31V-56M-15-45H15",null,2,lining);
      for(let j=0;j<5;j++){
        const w=17+j*4,y=-28+5*j;
        line(-w,y,w,y,5,lining);line(-w,y-2,w,y-2,1.8,gold);
      }
      path("M-7-31H7L21 1H-21Z",flag,1.2,gold);
      const u=loop(t/13);
      if(u<.55||salute){
        const px=salute?0:-49+98*smooth(u/.55);
        a.runner(px,-10,.6,1,cyan,()=>{
          a.envelope(16,-17,-.2,.73);
          if(salute)oval(-20,-33+8*cos(t*13),5,7,cyan,2);
        },f.quiet||salute?0:1);
      }
      const open=f.quiet?.7:Math.max(salute,near?1:0,.51+.42*cos(t*.85-1.6));
      for(const d of [-1,1])local(0,0,0,1,()=>{
        c.scale(d,1);c.translate(13+15*open,0);
        path("M0-87H27V3H0Z",lining,2);
        path("M3-80V0M8-80V0M14-80V0",null,1.5,flag);
        path("M1-60H28M1-14H28",null,4,gold);
        oval(5,-34,3,5,null,2,gold);
      });
      if(a.quality)halo(0,-32,45,"#ffd77855");
    });
    if(night)halo(181,429,62,"#ffab4266");
    // Les carpes fuient l'onde de la bouée et reviennent sous le reflet.
    for(let i=0;i<3;i++){
      const v=t*.51+i*1.93,dir=cos(v)>0?1:-1;
      const x=711+sin(v)*(49+i*9)-(f.quiet?0:32*(1-smooth(wave/2)));
      const y=623+6*cos(v)+i*4;
      local(x,y,.19*sin(v),.88-i*.12,()=>{
        c.globalAlpha*=.78;c.scale(dir,1);
        oval(0,4,15,4,"#15467d9c");
        local(-10,0,.4*sin(t*8+i),1,()=>path("M2 0L-10-7Q-8 0-10 7Z",rose,1.3));
        oval(0,0,13,6,i===1?cream:gold,1.4);
        oval(-4,0,3,5,"#f77341");dot(7,-1,1.6,ink);
        line(-2,-3,3,-4,1.5,"#fff4d8");
      });
    }
  }

  // Le lion d'airain mord la goulotte. La bielle commune tend les chaînes
  // avant la décharge, puis les mâchoires retombent sur leurs butées.
  function foundry(f,a,elapsed){
    const {c,local,path,oval,dot,line,halo,gleam,gold,cream,rose,ink,winter,loop,smooth}=a;
    const t=f.quiet?0:f.t;
    const age=f.map.royalCycle?.(f.t);
    const rush=!f.quiet&&!!age?.open;
    const wind=f.quiet?0:Math.max(age?.tension||0,age?.load||0,1-smooth(elapsed/3));
    const accent=winter?"#14776b":"#992d4b";
    const metal=c.createLinearGradient(0,-32,0,50);
    metal.addColorStop(0,"#ec9229");metal.addColorStop(.31,"#fff09c");
    metal.addColorStop(.58,"#ffbe3d");metal.addColorStop(1,"#b64f1f");
    const shine=winter?"#9affe9":"#fff6b8";
    if(rush){
      local(694,271,t*.21,1,()=>{
        c.globalCompositeOperation="screen";
        for(let i=0;i<12;i++){
          c.rotate(PI/6);
          path("M0-72L-19-207H19Z","#ffcb4938",0);
        }
      });
    }
    const lift=2*sin(t*4)+wind*(7+3*sin(t*16));
    local(686,124-lift,0,.81,()=>{
      for(const d of [-1,1])local(0,0,0,1,()=>{
        c.scale(d,1);
        // Maillons entre le flanc et le plafond.
        for(let j=0;j<17;j++){
          const x=47+5*j+(1-wind)*sin(j*.2)*8;
          const y=-15-j*(9-lift/13);
          oval(x,y,j%2?2:5,7,null,4.2,ink,.56);
          oval(x,y,j%2?2:5,7,null,2.4,gold,.56);
        }
        path("M-1-35Q37-50 52-31L63-12L56-10L66 8L53 5L57 25L42 18L44 36L31 28L24 45L13 34H-1Z",accent,2.6);
        path("M3-34Q47-44 53-18L44-17L54-3L43-6L46 10L32 5L34 21L21 13L16 32L2 17Z",metal,1.8);
        dot(28,-21,11,metal,2);dot(28,-21,6,"#953b29",1.3);
      });
      path("M-27 4Q-39-29 0-30Q39-29 27 4L24 29H-24Z",metal,2);
      path("M-21 13Q0 3 21 13V34H-21Z","#682333",2);
      for(const d of [-1,1])local(0,0,0,1,()=>{
        c.scale(d,1);
        path("M6-9L24-15Q22 1 11-2Z",rush?shine:cream,1.6);
        dot(14,-8,3,ink);
        path("M13 16L19 30L23 14Z",cream,1.6);
        oval(10,9,13,9,metal,1.8);
        line(7,7,14,6,2,cream);
      });
      path("M-9 3Q0-3 9 3L0 10Z","#5f2630",1.6);
      path("M-16-26L-20-42L-7-35L0-48L7-35L20-42L16-26Z",gold,2);
      dot(0,-33,4,accent,1);gleam(-1,-35,4);
      local(0,32+lift*.78,0,1,()=>{
        path("M-28-3Q0-8 28-3L23 5Q0 12-23 5Z",metal,2);
        line(-18,1,18,1,2.4,cream);
      });
      if(winter)a.hat(29,-21,.79,rose);
    });
    // Le gardien du trône dort sous son sceptre jusqu'au roulement.
    if(!f.near(1180,290,48,54).length)local(1174,278,0,.98,()=>{
      const awake=wind>.2||f.near(1170,280,178,98).length;
      const nod=awake?0:sin(t*1.6)*2;
      a.shadow(0,3,31);
      path("M-10-29Q-38-25-33 0Q-26 7 28 3L22-18Z",accent,2);
      oval(0,-17,21,21,"#ef9b27",2);
      oval(1,-13,15,14,cream,1.4);
      local(-4,-36+nod,awake?-.1:-.22,.96,()=>{
        dot(0,0,17,"#ffcf53",2);
        for(const x of [-10,2])local(x,-2,0,1,()=>{
          if(awake){oval(0,0,4,6,cream,1.3);dot(-1,0,2,ink)}
          else path("M-4 0Q0 4 4 0",null,2);
        });
        path("M-5 4Q-20 1-24 7Q-12 15 1 10Q6 6-5 4Z","#fc7833",1.6);
        if(winter)a.hat(0,-14,.85,rose);
        else path("M-13-13L-18-27L-8-22L-4-32L3-21L13-26L10-13Z",metal,2);
      });
      for(const d of [-1,1])oval(d*10,-1,8,4,"#ec722d",1.6);
      line(-23,-2,-29,-38,4,ink);line(-23,-2,-29,-38,2,gold);
      dot(-30,-41,6,winter?shine:rose,2);
      if(awake){halo(-30,-41,26,"#ffcc6e99");gleam(-30,-41,9)}
      else if(!f.quiet){
        const u=loop(t*.5);
        oval(-28-10*u,-28-37*u,2+6*u,2+6*u,"#ffeecd55",1.2,"#fff4bf");
      }
    });
    return rush;
  }

  function mint(f,a,elapsed){
    const {c,local,path,oval,dot,line,halo,gleam,ink,gold,cream,rose,cyan,winter}=a;
    const jackpot=foundry(f,a,elapsed);
    const active=(elapsed<4.8||jackpot)&&!f.quiet;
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
        const u=a.loop(f.t*1.7-j*.25);
        const x=94+55*u,y=-29-75*sin(u*PI)+24*u;
        oval(x,y,3+6*abs(cos(u*11)),9,gold,1.5);gleam(x,y,4);
      }
    });
    // Les piliers coupent les reflets. L'écume se reforme après chacun.
    if(!a.quality||f.quiet)return;
    c.save();
    f.map.sceneArches?.(c);
    for(const x of [218,579,882,1139]){
      for(let i=0;i<6;i++){
        const dx=sin(f.t*2+i)*13;
        const y=(f.map.sceneWater?.(x+dx,f.t)??676)+3+6*i;
        line(x-23+dx,y,x+15+dx,y,2,i%2?"#f5b5307a":winter?"#99fff5ad":"#fff6b456");
      }
      for(let j=0;j<6;j++){
        const u=a.loop(f.t*.7+j/6);
        const px=x-80+56*u;
        oval(px,(f.map.sceneWater?.(px,f.t)??675)-10*sin(u*PI)*(1+j%2),1+2*u,2,"#b3f3ffac");
      }
    }
    c.restore();
  }

  function spectators(f,a,power,duet){
    const {c,local,path,oval,dot,line,halo,ink,gold,cream,rose,cyan,winter}=a;
    const t=f.quiet?0:f.t;
    const encore=!f.quiet&&(duet||f.age("solo")<3||f.age("clap")<2);
    // Chaque coussin est rendu au visiteur dès qu'il arrive.
    for(const [j,x,color] of [[0,824,rose],[1,898,winter?"#4eb893":"#9467e6"],[2,981,cyan]]){
      if(f.near(x,192,42,44).length)continue;
      const jump=encore?abs(sin(t*7+j))*14:power*6;
      local(x,198-jump,.07*sin(3*t+j),.94,()=>{
        a.shadow(0,0,27);
        if(j===0)path("M-18-32L-22-58L-6-47H6L21-58L17-30Z",color,2);
        if(j===1)for(const d of [-1,1])oval(d*10,-46,6,16,color,2,ink,d*.24);
        if(j===2)for(const d of [-1,1])dot(d*15,-40,9,color,2);
        oval(0,-24,21,24,color,2.4);oval(0,-12,14,10,cream);
        for(const d of [-1,1]){
          const eye=d*7;
          if(encore) local(eye,-30,0,1,()=>path("M-4 0Q0-8 4 0",null,2));
          else {oval(eye,-30,6,7,"#fffbef",1.3);dot(eye+1,-28,3,ink)}
          oval(d*11,-3,8,4,ink);
          const clap=encore?.5+.5*sin(t*16):0;
          oval(d*(20-13*clap),-16-3*clap+sin(t*3+j+d)*2,6,8,color,2,ink,d*.46);
        }
        path("M-4-21Q0-17 5-22",null,2);
        if(winter){path("M-14-15Q0-10 14-15V-9Q0-4-14-9Z","#ba2550",1.5);line(-10,-11,10,-10,1.5,cream)}
        if(j===1){
          path("M-22-25Q-26-52 0-51Q26-52 22-25",null,5);
          for(const d of [-1,1])oval(d*21,-27,6,10,gold,2);
        }
        if(encore)a.music(20,-56-9*sin(t*4+j),.81);
      });
    }
    // Casque de la régie, de dos devant le pupitre. Il disparaît si la place est prise.
    if(!f.near(404,552,74,95).length)local(407,484-3*power,.065*sin(t*2),.9,()=>{
      const band=winter?"#18b892":"#7857d0";
      path("M-27 4Q-4-27 27 4L41 6Q10 19-30 11Z",band,2);
      for(const d of [-1,1]){
        dot(d*23,-28,12,"#683a34",2.4);dot(d*23,-28,7,"#dc8654",1.5);
      }
      oval(0,-13,30,26,"#b56436",2.4);
      path("M-25-24Q-20-42 9-37Q32-25 23-26Q-1-16-25-24Z","#e5924a",0);
      path("M-32-12C-38-56 38-60 32-12",null,10);
      path("M-32-12C-38-56 38-60 32-12",null,5,band);
      for(const d of [-1,1]){
        oval(d*30,-12,9,15,ink,2);
        oval(d*33,-12,5,11,band,1.3);
        line(d*34,-17,d*34,-9,2,cyan);
        halo(d*34,-12,9+power*20,"#89f3ff7e");
      }
      path("M30 2Q49 21 5 35",null,2.5);
      path("M-32 31Q-37 12-29 8Q0 3 28 8L33 27Q0 22-32 31Z","#58253a",2);
      path("M-31 13Q0 5 28 11",null,3,"#a84e5a");
      if(winter)for(const d of [-1,1])a.gleam(33*d,-14,5);
    });
  }

  function concert(f,a,duet,seated){
    const {c,local,path,oval,dot,line,halo,gleam,ink,gold,cream,rose,cyan,winter}=a;
    const t=f.quiet?0:f.t;
    const note=f.d.notes.at(-1),pitch=f.age("pad")<f.age("note")?48+2*f.d.pad:note?note.midi:60;
    const power=f.quiet?0:Math.max(0,1-f.age("note")*1.6,1-f.age("pad")*2.7,duet?.7:0);
    spectators(f,a,power,duet);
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
          level=Math.max(level,Math.ceil(5*strength-abs(j-(n.midi-48)*38/36)*.67));
        }
        for(let v=0;v<5;v++){
          const color=v===4?cream:colors[(v+Math.floor(j/13))%3];
          c.fillStyle=v<level?color:"#483152";c.fillRect(x,9-5*v,5,3);
        }
      }
      if(winter)for(const d of [-1,1])a.sock(d*118,13,d*.13,.68);
      if(winter){
        // Chaque ampoule garde une traîne douce plutôt qu'un flash à l'attaque.
        path("M-128 17Q0 61 128 17",null,2,ink);
        for(let j=0;j<=12;j++){
          const x=(j-6)*21,y=39-22*((j-6)/6)**2;
          let shine=0;
          for(const n of f.d.notes)if(n.midi%12===j%12){
            const age=t-n.at;
            shine=Math.max(shine,a.smooth(age/.23)*(1-a.smooth((age-.32)/1.1)));
          }
          line(x,y,x,y+5,2,ink);dot(x,y+8,5,colors[j%3],1.3);
          if(shine&&!f.quiet){halo(x,y+8,9+20*shine,colors[j%3]+"99");dot(x,y+7,3*shine,cream)}
        }
      }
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

  // Massifs au premier plan. Les corolles suivent la vague du ponton.
  function banks(f,a){
    const {c,local,path,dot,oval,halo,gleam,winter,gold,cream}=a;
    const t=f.quiet?0:f.t;
    for(const d of [-1,1])local(d<0?0:1280,664,0,1,()=>{
      c.scale(-d,1);
      path("M0-94Q44-115 79-72Q112-84 144-42Q201-65 240-29Q299-63 363-9L475 6H0Z",winter?"#305386":"#136060",4);
      for(const [x,y,r,s] of [[5,-12,.2,1.3],[81,-16,.55,.92],[154,3,-.24,.86],[240,4,.65,.68],[337,1,.62,.56],[422,8,1,.49]]){
        local(x,y,r+.06*sin(t*2+x),s,()=>{
          for(const j of [-1,1])local(0,0,j*.9,1,()=>{
            path("M0 0Q-42-38 0-90Q35-36 0 0Z",winter?"#57aec1":"#59bf57",3);
            path("M0-7L-3-50L-15-64L-2-56L0-82Q6-30 0-7",winter?cream:"#c1ec64",0);
          });
          local(0,-65,.12*sin(t+x),1,()=>{
            halo(0,0,65,"#ffbc5888");
            for(let k=0;k<6;k++){
              c.rotate(PI/3);
              path("M0-3Q-28-24 0-47Q27-24 0-3Z",winter?"#e62c51":x%3?"#ff7196":"#ed75d3",2.5);
              path("M-8-27L0-43L7-27L0-34Z",winter?cream:"#ffd2be",0);
            }
            dot(0,0,16,gold,3);dot(0,0,10,"#ed8922");gleam(-5,-6,9);
          });
        });
      }
      for(let j=0;j<9;j++){
        const x=38+j*51+10*cos(t+j),y=-93+36*sin(j*4+t*.6);
        halo(x,y,20,"#ffef7aaa");gleam(x,y,6+4*sin(t*3+j));
      }
    });
  }

  // Dragon de rivière, entre les piles sous le dallage.
  function dragon(f,a){
    const {c,local,path,dot,oval,halo,gleam,winter,gold,cream,ink}=a;
    const t=f.quiet?0:f.t,scale=winter?"#63d6ff":"#1acaa9";
    local(648+114*sin(.42*t),594,0,1,()=>{
      for(let j=0;j<4;j++)local(387-j*181,26+7*sin(t*2-j),0,1-j*.06,()=>{
        path("M-78 3Q-68-22-47-33L-51-53L-26-43L-11-68L5-47L29-61L36-39L63-44L55-24L78 3Z",gold,3);
        path("M-81 4C-52-54 42-65 81 4",scale,3);
        path("M-67 0Q0-60 69 0Q4-24-67 0","#125377",0);
        for(let i=-1;i<=1;i++)dot(i*21,-30+6*i*i,5,cream,1.5);
        oval(0,3,102,4,"#9efcffae");
      });
      local(-306,-2+6*cos(t*2),.04*sin(t),1,()=>{
        path("M-60 18Q-80-30-27-43L-59-79L-8-59L17-90L28-56L92-75L68-37L115-36L76 0L91 21Z",winter?"#e63f56":"#e57325",4);
        path("M-83 9Q-117-25-63-31C-61-82 29-78 43-27Q48-10 73 18H-50Z",scale,4);
        path("M-99-9Q-43 13-21-19Q-20 1 4 20H-77Z",cream,2);
        oval(-78,-25,7,4,ink);oval(-32,-40,15,19,cream,3);dot(-37,-39,9,ink);dot(-40,-43,3,cream);
        path("M-54-56L-67-88L-40-78L-26-107L-8-79L19-91L3-57Z",gold,3);
        dot(-26,-74,9,winter?"#1fc598":"#d32260",2);gleam(-29,-78,7);
        path("M-77-17Q-145-52-147-3Q-144 12-132-2M-52-10Q-13 12 23-25Q42-44 66-26",null,4,gold);
        halo(-23,-77,66,"#ffca6366");
      });
      for(let i=0;i<14;i++)oval(-410+63*i,21+4*sin(i*7+t*2),24+i%4*6,3,"#a3ebffac");
    });
  }

  function neon(f,a){
    const {c,local,path,oval,halo,winter,ink,cream}=a;
    const t=f.quiet?0:f.t,p=f.quiet?0:clamp(1-Math.min(f.age("note"),f.age("pad"))*2);
    const hue=winter?["#69ffe0","#ff5168"]:["#38eaff","#ff59e6"];
    // Les rubans lumineux courent sous les deux pupitres.
    for(const [i,x] of [437,984].entries())local(x,611,0,1,()=>{
      c.globalCompositeOperation="screen";
      for(let j=0;j<2;j++){
        halo(0,0,145,hue[j]+"44");
        c.beginPath();
        for(let k=-196;k<=196;k+=4){
          const y=(1-k*k/38416)*(30+20*p)*sin(k*.041+t*2+j*PI)*cos(k*.018+t);
          c.lineTo(k,y);
        }
        for(const [w,col] of [[13,hue[j]+"44"],[4,hue[j]],[1.3,cream]]){
          c.strokeStyle=col;c.lineWidth=w;c.stroke();
        }
      }
    });
    for(const [i,x] of [54,1224].entries())local(x,263,0,.92,()=>{
      halo(0,0,115,hue[i]+"88");
      oval(0,0,54,54,ink,4,hue[i]);
      for(let k=0;k<4;k++)oval(0,0,47-k*6,47-k*6,null,2,"#726195");
      local(0,0,t*(i?1:-1),1,()=>{
        path("M-43-13A45 45 0 0 1-15-43L-7-23L-22-7ZM43 13A45 45 0 0 1 15 43L7 23L22 7Z",hue[i],0);
        oval(0,0,19+4*p,19+4*p,hue[1-i],2);oval(0,0,6,6,ink);
      });
    });
  }

  register("kafville","La tournée de Kafky","Rebondis sur le cochon-bouée. Suis la vague jusqu’au ponton.","À deux, alternez les rebonds avant que la vague ne s’éteigne.",(f,a)=>{
    banks(f,a);
    const {events,age,actor,act,mark,t,quiet}=f;
    const {oval,line,dot,local,path,cream,ink,rose,gold,cyan,runner,winter,loop,smooth,gleam,music}=a;
    for(const e of events)if(e.key==="bouee"){
      const prev=actor("souffle");
      act(e.actor,.2);
      if(prev&&prev.id!==e.actor?.id&&age("souffle")<4&&act(e.actor,.25,prev)){
        f.d.tempo=Math.max(.3,Math.min(.85,age("souffle")));
        f.map.sceneFinale?.(t+1.55);
      }
      mark("souffle",e.actor);
    }
    const ageWave=age("souffle"),duet=age("duo")<5;
    const u=loop(t/31);
    const onBridge=u<.29||duet;
    const phase=clamp((ageWave-1.05)/1.1);
    const splash=sin(PI*phase);
    courtyard(f,a,ageWave);
    bandstand(f,a,duet,splash);
    if(quiet)return;
    const finale=duet?1-smooth(abs(age("duo")-1.6)/.55):0;
    const x=duet?672+33*smooth(age("duo")/5):590+135*smooth(u/.29);
    const step=duet?sin(PI*age("duo")/f.d.tempo):0;
    // À Noël la troupe longe le bord droit du sapin, hors du ponton et des paquets.
    const routeY=winter?516:535,detour=winter?138:0;
    if(duet&&age("duo")>=1.55&&age("duo")<1.9&&mark("couac",actor("duo"),1.1))
      window.WorldSound?.play("pouet",{x:x+detour,y:routeY,vol:.48});
    // Le chef de fanfare traverse le ponton. Son cuivre reste devant le parapet.
    if(onBridge){
      a.c.save();a.c.globalAlpha*=duet?Math.min(1,(5-age("duo"))*4):Math.min(1,u*45,(.29-u)*45);
      for(let j=2;j>=0;j--){
        const px=x-j*27;
        if(px<602||px>721)continue;
        const py=winter?routeY+9*sin((px-602)*PI/119):routeY;
        runner(px+detour,py-7*splash-7*abs(step),.74,1,[rose,cyan,gold][j],()=>{
          if(j===0){
            a.c.translate(8,-22);a.c.rotate(.56*finale-.29*splash);a.c.translate(-8,22);
            path("M8-22H22L36-32V-12L22-18H8Z",gold);
            oval(36,-22,4,10,"#97432b",2);
            line(21,-26,24,-26,3,gold);
          }else{
            oval(21,-10,11,11,cream,2);line(14,-22-13*abs(step),27,-11,2);
          }
        });
      }
      if(x>620)music(x+detour+23,routeY-53-10*sin(t*5),.72);
      a.c.restore();
    }
    if(ageWave<2.6){
      const pads=f.map.sceneWave?.(t)??[[749,603],[651,606],[626,583],[598,601]];
      for(const [i,[px,py]] of pads.entries()){
        const v=clamp((ageWave-.24*i)/.8);
        if(v<=0||v>=1)continue;
        oval(px,py-2,7+36*v,4+10*v,null,3*(1-v),"#cffcff");
        for(let j=-2;j<=2;j++)dot(px+j*15*v,py-30*sin(PI*v)*(1-.14*abs(j)),2.6*(1-v)+1,"#eaffff");
      }
      if(splash>0)for(let i=0;i<14;i++){
        const v=clamp(phase*1.35-i*.027);
        const endX=onBridge?x+detour:610,endY=onBridge?routeY-(winter?25:32):573;
        dot(pads[3][0]+(endX-pads[3][0]+8*sin(i*3))*v,pads[3][1]+(endY-pads[3][1])*v-(65+18*cos(i))*sin(PI*v),1+3*sin(PI*v),winter?cream:cyan,1);
      }
      if(winter&&splash>0)local(646,330,splash*.72*sin(ageWave*9),1,()=>{
        line(0,0,0,24,2,gold);dot(0,28,10,rose,2);a.halo(0,28,37,"#ffe98297");gleam(-3,25,9*splash);
      });
    }
    // Le même groupe s'envole du rempart et revient s'y poser.
    const birds=duet?age("duo")-1.55:Math.min(ageWave-1.2,loop(t-9,31));
    for(let j=0;j<4;j++){
      const v=sin(PI*clamp((birds-j*.16)/4.5));
      local(223+180*v+j*28,267+j*2-319*v+v*14*sin(j+v*6),-.4*v,1-v*.5,()=>{
        line(-7,1,-13,-3,3,ink);oval(0,0,9,5,cream,1.6);
        oval(-3,-2-6*v,7,4,cyan,1.3,ink,.3+v*sin(t*15+j));
        dot(6,-5,5,cream,1.4);dot(8,-6,1.4,ink);line(11,-4,14,-4,2,gold);
      });
    }
    if(duet&&age("duo")<1.6){
      for(let i=0;i<5;i++)music(457+i*23,382-22*abs(sin(t*4+i)),.68);
    }
  });

  register("coffre","La monnaie du Bon Roi","Tourne la grande pièce K avec ↓ et surveille la goulotte.","Pendant que l’un tourne la pièce, que l’autre se place sur la balance.",(f,a)=>{
    dragon(f,a);
    const {events,people,act,age,actor,quiet,d,t}=f;
    const {local,path,oval,dot,line,cream,ink,gold,rose,cyan,winter,gleam,halo,smooth}=a;
    for(const e of events)if(e.key==="piece"&&act(e.actor,5.6)){
      d.fork=false;
      f.map.sceneRelease?.(t);
    }
    const elapsed=age("solo");
    // Figée à la sortie de la goulotte, la trajectoire ne peut plus changer de pente à mi-course.
    if(elapsed<.55&&!d.fork){
      const partner=people.find(p=>p.id!==actor("solo")?.id&&!p.vanish&&
        (f.map.scenePan?.(p.body.ground)??(p.body.ground?.seat&&p.body.x>1140&&abs(p.body.y-507)<26)));
      if(partner){act(actor("solo"),0,partner);d.fork=true}
    }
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
    // File visible à l'arrêt, comprimée sous la mâchoire. La pièce de tête revient après la plongée.
    const load=f.map.royalCycle?.(t)?.load??smooth((elapsed-3)/4);
    const jam=smooth((elapsed-3.1)/.8);
    if(jam){
      for(let j=0;j<2+Math.floor(6*load);j++){
        const px=686+(j%2?7:-7)+sin(t*7+j)*1.5;
        oval(px,159-j*3.4,11,4,gold,1.4,ink,j%2?.13:-.13);
      }
      coin(687,144+29*jam+sin(t*7),jam,.13+.06*sin(t*7));
    }
    if(elapsed>5.6)return;
    const fallX=d.fork?574:912;
    const water=x=>f.map.sceneWater?.(x,t)??675;
    if(elapsed<3){
      const route=d.fork?[[687,173],[687,199],[615,241],[518,253],[421,276],[502,308],[559,401],[574,528]]:
        [[687,173],[687,199],[762,250],[787,324],[830,353],[876,381],[908,409],[912,528]];
      const k=1+Math.max(0,elapsed-.55)*6/1.82;
      const i=elapsed<.55?0:Math.min(7,Math.floor(k)),u=i===0?(elapsed/.55)**2:clamp(k-i);
      const [x0,y0]=route[i],[x1,y1]=route[i+1]||[fallX,water(fallX)];
      const x=x0+(x1-x0)*u;
      let y=y0+(y1-y0)*u-(i?23:0)*sin(PI*u);
      if(!d.fork&&i>=3&&i<=5&&f.map.sceneSlope)y=f.map.sceneSlope(x)-15-11*abs(sin(PI*u));
      if(i===7)y=y0+(y1-y0)*clamp((elapsed-2.37)/.63)**2;
      a.c.save();
      if(y>565)f.map.sceneArches?.(a.c);
      coin(x,y,1-.28*i/7,elapsed*7+.13);
      a.c.restore();
      return;
    }
    const v=clamp((elapsed-3)/2.6);
    const dx=fallX-28+156*v;
    const dy=water(dx)-2+47*(1-smooth(v*5));
    a.c.save();a.c.globalAlpha*=Math.min(1,(1-v)*6);
    f.map.sceneArches?.(a.c);
    if(v<.29)for(let j=-4;j<=4;j++){
      const u=v/.29;
      dot(fallX+12*j*u,water(fallX)-(32-4*abs(j))*sin(PI*u),3*(1-u),cream);
    }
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
    neon(f,a);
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
    for(const e of events)if(e.key==="pad"){
      mark("pad",e.actor);
      d.pad=Number.isInteger(e.value)?e.value:0;
      if(age("solo")<5&&actor("solo")?.id!==e.actor?.id)act(actor("solo"),2.5,e.actor);
    }
    while(d.notes.length>16||d.notes.length&&t-d.notes[0].at>2.6)d.notes.shift();
    for(const {p,gesture} of changed){
      if(gesture===3)mark("clap",p);
      if(age("solo")<5&&actor("solo")?.id!==p.id&&gesture===3)act(actor("solo"),2.5,p);
    }
    const seated=f.people.some(p=>f.map.scenePianist?.(p.body)??(p.body.sit&&abs(p.body.x-1006)<44&&abs(p.body.y-562)<30));
    const volume=seated?0:1;
    const duet=age("duo")<3;
    concert(f,a,duet,seated);
    if(quiet)return;
    if(age("pad")<.65){
      const v=age("pad")/.65;
      const [x,y]=f.map.scenePad?.(d.pad)??[1080,490];
      const px=x+(790+d.pad*16-x)*smooth(v),py=y-255*smooth(v);
      halo(px,py,22,duet?"#fff094ad":"#83efffaf");
      music(px,py,.55+.23*sin(v*PI));
    }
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
      a.c.restore();
    }
    if(age("solo")<2.8){
      const power=1-smooth((age("solo")-1.4)/1.4);
      for(let j=0;j<2;j++){
        const x=388+j*127,y=464;
        const tilt=-1.05+power*1.7;
        oval(x,y-4,17,13,"#462238",1.6);oval(x,y-5,14,9,"#fbd287",1);
        for(let j=-2;j<=2;j++)line(x+j*5,y-11+abs(j),x+j*4.4,y-8+abs(j),1.2,ink);
        line(x,y,x+sin(tilt)*12,y-cos(tilt)*12,3,ink);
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
