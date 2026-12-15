// ville · coordonnées du monde, en 1 280 × 720.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));

  function moths(f,a){
    const {c,local,path,halo,oval,dot,gleam,winter,cream,gold,ink}=a,t=f.quiet?0:f.t;
    for(const [x,y,s] of [[466,384,.69],[642,416,1],[763,349,.38],[1046,250,.51]]){
      local(x+22*cos(t*.77+x),y+17*sin(t*1.1+x),.25*sin(x+t),s,()=>{
        halo(0,0,133,winter?"#7fecff99":"#ffe26480");
        for(const d of [-1,1])local(0,0,0,1,()=>{
          c.scale(d*(.73+.26*cos(t*4+x)),1);
          path("M0-9C18-58 81-81 101-64Q95-20 62-7Q98 31 51 71Q38 38 22 42Q2 36 0 9Z",winter?"#6152bf":"#6c216e",3);
          path("M7-5Q33-57 93-61Q74-14 7-5M9 6Q70-21 56 48Z",winter?"#62ebff":"#ff9569",2);
          path("M17-10L79-49L50-22ZM18 7L52 7L49 31Z",cream,0);
          dot(37,13,12,ink);dot(37,13,8,gold);gleam(37,12,7);
          path("M0-14Q8-44 25-43",null,3);dot(25,-43,5,gold,2);
        });
        oval(0,0,8,28,ink);oval(0,5,4,14,gold);
        for(let i=0;i<6;i++)gleam(94*cos(i*4+x+t*.4),63*sin(i*4+x+t*.4),6+4*sin(i+t*2));
      });
    }
  }

  function velvet(f,a){
    const {c,local,path,halo,dot,winter,gold,cream}=a,t=f.quiet?0:f.t;
    const cloth=winter?"#b3193e":"#4e3197",fold=winter?"#f64652":"#9763ed";
    for(const d of [-1,1])local(d<0?0:1280,0,0,1,()=>{
      c.scale(-d,1);
      path("M0 0H401Q317 154 203 116Q141 197 0 173Z",cloth,4);
      path("M0 146Q130 172 206 90Q289 134 385 4M0 167Q118 199 206 111Q317 152 404 0",null,6,gold);
      path("M27 50Q137 143 219 34Q178 155 27 125M184 37Q250 98 344 37Q281 132 184 37",fold,0);
      local(0,0,.011*sin(t*2),1,()=>{
        path("M0 0H193Q170 174 61 332Q127 529 117 609Q61 576 0 621Z",cloth,4);
        path("M51 316Q119 97 170 57Q141 182 51 316M31 335Q35 537 10 585Q80 552 31 335M57 356Q100 523 97 579L65 560Z",fold,0);
        path("M0 301Q32 331 76 312L71 355Q28 370 0 339Z",gold,3);
        path("M72 344Q121 353 103 405",null,5,gold);
        path("M101 389L80 451L123 447Z",gold,3);
        halo(65,332,58,"#ffec8980");dot(65,332,22,gold,3);dot(65,332,14,winter?"#06b484":"#f73e86",2);dot(60,327,5,cream);
      });
    });
  }

  function kite(f,a){
    const {c,local,path,halo,oval,dot,winter,cream,gold,ink}=a,t=f.quiet?0:f.t;
    const x=915+35*sin(t*.71),y=153+18*cos(t);
    c.beginPath();c.moveTo(1062,235);c.quadraticCurveTo(892,232,x,y);c.strokeStyle=ink;c.lineWidth=2;c.stroke();
    local(x,y,-.19+.09*cos(t),1,()=>{
      halo(0,0,124,"#ffc66966");
      for(let j=0;j<3;j++)local(60,j*17-15,.2*j-.17+.11*sin(t*3+j),1,()=>{
        path("M0-12Q55-39 97-13L155-31L137-4L162 10Q98-6 79 4L0 10Z",[gold,cream,"#f74370"][j],2);
      });
      path("M-107 0Q-97-77 65-37L86 32Q-75 87-107 0Z",winter?"#059e8d":"#ee4457",4);
      path("M-39-45Q-3 0-30 47L-5 44Q25 0-13-44ZM9-45Q43 0 17 42L44 36Q64 2 31-41Z",cream,2);
      oval(-94,0,13,30,ink,4,gold,-.15);
      dot(-59,-12,20,cream,3);dot(-65,-14,11,ink);dot(-69,-19,4,cream);
      path("M-54 16Q-15-6-3 18L-29 34Z",gold,2);
    });
  }

  function express(f,a){
    const {local,path,oval,dot,halo,winter,cream,gold,ink}=a,t=f.quiet?0:f.t;
    local(269+68*sin(t*.29),146+10*cos(t),-.07+.04*sin(t),1,()=>{
      for(let i=1;i<=7;i++)oval(-108-i*19,8-5*i+5*sin(t+i),13+i,7+i, "#fffae39a");
      path("M-71 14H79L52 57H-48Z","#65364c",3);
      path("M-54 30H63L52 53H-45Z",gold,2);
      for(let i=-2;i<=2;i++)dot(i*18,41,6,"#20798e",2);
      path("M-72-16L-138-47L-121 2L-135 30L-65 14Z",winter?"#ce214c":"#005f97",3);
      oval(0,-5,115,41,winter?"#168476":"#258aca",3);
      path("M-108-8Q-12-52 112-9Q14-28-108 4Z",cream,0);
      path("M-105 8Q0 45 110 6Q16 62-105 8Z",gold,0);
      path("M-63-38Q-96-3-58 30M65-38Q30-6 64 29",null,6,gold);
      path("M-42-9L-4 0L42-10L31 2L11 5L25 8L0 14L-28 9L-16 5L-33 2Z",cream,2);
      dot(0,1,13,gold,2);dot(0,1,7,ink);
      halo(111,-4,52,"#ffdb7499");dot(111,-4,6,cream);
    });
  }
  function sorbet(f,a){
    const {c,local,path,oval,dot,line,halo,winter,cream,gold,ink}=a,t=f.quiet?0:f.t;
    local(227,492,0,.92,()=>{
      const paint=winter?"#167965":"#ef4973";
      oval(0,104,144,14,"#43204466");
      for(const d of [-1,1]){
        line(95*d,-124,95*d,11,8,ink);line(95*d,-124,95*d,11,4,gold);
        dot(d*75,78,32,ink);dot(d*75,78,24,cream);dot(d*75,78,16,paint);dot(d*75,78,7,gold,2);
      }
      path("M-126-15H126L108 65H-109Z",paint,4);
      path("M-115 0H115L110 18H-111Z",cream,1);
      path("M-129-25H129V-8H-129Z",gold,3);
      for(const [x,col] of [[-60,"#ffad38"],[0,"#80eac6"],[61,"#ff739e"]]){
        oval(x,-46,30,26,col,3);oval(x-8,-60,11,4,cream);dot(x+4,-71,9,"#d41f43",2);
      }
      local(0,-153,.018*cos(t*2),1,()=>{
        path("M-138 0Q-94-48 0-48Q98-48 138 0V20H-138Z",paint,4);
        for(let i=-3;i<=3;i++)local(i*39,0,0,1,()=>{
          path("M-20 0H20V19Q1 56-20 19Z",i%2?cream:paint,2);
        });
        halo(0,-45,60,"#ffbb6caa");
        path("M-22-47H22L0-6Z",gold,3);dot(0,-55,26,winter?"#fff1c7":"#ff8baf",3);dot(5,-81,11,paint,2);
      });
      path("M-30 0L-16 17L0-5L16 17L30 0L21 43H-21Z",gold,3);
    });
  }

  function brass(f,a){
    const {local,path,oval,dot,halo,winter,cream,gold,ink}=a,t=f.quiet?0:f.t;
    local(135,350,0,.91,()=>{
      path("M-105-5H104V58H-105Z","#812f33",4);
      path("M-113-9H112V6H-113ZM-110 48H110V62H-110Z",gold,3);
      oval(0,26,51,17,ink,3,gold);
      for(let j=-4;j<=4;j++)oval(j*9,26,2,12-2*abs(j),gold);
      oval(-9,-12,80,11,ink,2);oval(-9,-13,28,5,winter?"#31e1bc":"#f34769");
      dot(-9+19*cos(t*4),-14+3*sin(t*4),2,cream);
      path("M63-12C134-44 98-103 18-94L-33-45C29-79 93-56 49-17Z",gold,4);
      local(-34,-107,.42+.03*sin(t*3),1,()=>{
        halo(0,0,112,"#ffca5977");
        path("M-54-51Q-49-91-12-84Q15-102 39-66Q74-55 59-15Q82 22 51 45Q48 81 9 79Q-23 98-43 62Q-79 56-63 12Q-83-24-54-51Z",gold,4);
        oval(0,0,51,69,winter?"#167967":"#cf5023",3);
        oval(8,3,33,46,"#76283b",3);oval(16,6,19,29,ink);
        path("M-42-10Q-35-57 2-59Q-23-44-42-10",cream,0);
      });
      for(let j=0;j<3;j++)local(46+j*38,-123-j*22+9*sin(t*2+j),.13*j,1,()=>{
        halo(0,0,34,"#ffcd5888");path("M0 0V-31L19-22V-14L6-19V0Z",gold,2);oval(-5,0,11,8,gold,2);
      });
    });
  }

  register("foret","Les yeux dans le feuillage","Reste immobile deux secondes sur le tronc au-dessus du ruisseau.","Rebondissez à deux sur les champignons en moins de trois secondes.",(f,a)=>{
    moths(f,a);
    const {t,act,changed,age,actor,mark,quiet}=f;
    const {smallFox,smooth,loop,local,oval,halo,dot,line,ink,cream,winter,light}=a;
    for(const {p,b,x,y,old,still} of changed){
      if(still>2&&b.ground&&(f.map.sceneLog?.(b.ground)??(x>480&&x<815&&abs(y-524)<20)))act(p,9);
      if(old.bounce!==b.bounced&&(f.map.sceneMushroom?.(x,y)??(x>345&&x<500&&y>370&&y<495))){
        if(age("bond")<3&&actor("bond")!==p)act(p,3,actor("bond"));
        mark("bond",p);
      }
    }
    // La navette relie le garde-corps du QG à la fourche sous le hibou.
    // La poulie suit la dérivée de la courbe, le panier reste vertical.
    const {c,path,gold,rose,cyan}=a;
    const run=age("duo"),approach=age("solo");
    const mt=quiet?0:t,down=quiet?0:smooth(approach/1.5)*(1-smooth((approach-5)/2));
    const u=quiet?.52:.5-.5*cos(mt*.33);
    const flight=quiet?0:smooth(run/2.5)*(1-smooth((run-3.1)/2));
    const point=k=>[355+438*k,225+57*k+173*k*(1-k)];
    const k=((.07+.86*u)*(1-down)+.584*down)*(1-flight);
    const [x,y]=point(k);
    const branch=winter?"#337974":"#448c40";
    const day=light>.52;
    const near=f.near(608,520,142,88).length>0;
    for(const dy of [0,5]){
      c.beginPath();c.moveTo(355,225+dy);c.quadraticCurveTo(574,340+dy,793,282+dy);
      c.lineWidth=dy?1.8:3.3;c.strokeStyle=dy?"#8a5335":ink;c.stroke();
    }
    for(const [px,py] of [point(0),point(1)]){
      dot(px,py,8,gold,2);dot(px,py,3,ink);
    }
    for(let i=1;i<12;i++){
      const [px,py]=point(i/12);
      if(abs(x-px)<47)continue;
      local(px,py,.18*sin(mt*2+i),.8,()=>{
        line(0,0,0,13,2);
        oval(-5,9,7,3,branch,1.3,ink,.5);oval(6,7,8,3,branch,1.3,ink,-.6);
        if(i%2===1){
          const col=winter&&i%4===1?cyan:gold;
          halo(0,19,day?17:33,col+"99");
          oval(0,19,8,11,col,1.8);line(-3,15,-3,20,2,cream);
          path("M-9 12Q-5 2 0 7Q5 2 9 12Z",branch,1.6);dot(0,31,2,ink);
        }
      });
    }
    local(x,y,Math.atan((230-346*k)/438),1,()=>{
      dot(0,0,12,"#ad532e",2.5);dot(0,0,8,gold,1.6);
      c.rotate(x/9);line(-7,0,7,0,2);line(0,-7,0,7,2);dot(0,0,3,cream,1);
    });
    const deck=y+76+down*(437-y)*(1-flight)+near*3+sin(mt*2)*2;
    const sway=.04*sin(mt*2)+flight*.19*sin(mt*7);
    // À la fourche il longe la branche haute, puis disparaît derrière le totem.
    const excursion=quiet||flight||down?0:smooth((u-.75)*4);
    const fx=x+excursion*(1090-x),fy=deck-14-144*sin(PI*excursion)-16*excursion;
    for(const d of [-1,1]){
      line(x,y+6,x+33*d,deck-13,3.8,ink);
      line(x,y+6,x+33*d,deck-13,1.8,gold);
    }
    local(x,deck,sway,1,()=>{
      path("M-37-23H37L30 2H-30Z","#9e4929",2.4);
      if(!quiet){
        if(!excursion&&!down)smallFox(0,-14,.98,flight?-1:sin(mt*.33)>0?1:-1,0);
      }
      else {
        path("M-19-33L-25-57L-10-49H10L25-57L19-33Q0-8-19-33Z","#f39348");
        for(const d of [-1,1])dot(d*9,-37,2.4,ink);dot(0,-30,3,ink);
      }
      path("M-38-22H38L33 2Q0 9-33 2Z","#e69845");
      for(let j=-3;j<=3;j++)line(j*10,-19,j*9,1,2,"#a9522f");
      line(-37,-20,37,-20,5,ink);line(-37,-20,37,-20,2.6,gold);
      if(winter){
        path("M-14-19H14V2H-14Z",rose,1.8);line(0,-19,0,2,4,cream);
        for(const d of [-1,1])oval(d*6,-23,7,4,null,2.5,cream,-d*.4);
      }else a.envelope(0,-8,-.12,.73);
    });
    if(excursion){
      c.save();c.globalAlpha*=1-smooth((excursion-.9)*10);
      smallFox(fx,fy,.98,sin(mt*.33)>0?1:-1,1);
      c.restore();
    }
    if(down){
      const lean=down*(1-flight),reach=lean*(.5+.5*sin(mt*4));
      smallFox(x+24*lean,deck-14+38*lean,1,1,0);
      line(x+35*lean,deck+7*lean,x+44*lean,deck+(19+20*reach)*lean,6,"#ffa355");
      if(lean>.7){
        // Le reflet est découpé en bandes à la surface du ruisseau.
        c.save();c.beginPath();
        for(let i=0;i<8;i++)c.rect(x-31,558+i*4,107,3);
        c.clip();c.globalAlpha*=.47*lean;
        c.translate(x+24+sin(mt*4)*3,558);c.scale(1,-.69);
        smallFox(0,0,1,1,0);c.restore();
      }
      if(reach>.65)oval(x+44,558,8+14*reach,4,null,1.8,"#a6efff");
    }
    if(a.quality){
      const reflect=day?"#ffe58988":"#c7ffff99";
      for(let j=0;j<7;j++){
        const px=654+12*sin(mt*2+j*4),py=561+j*4;
        line(px-8-j,py,px+9+j,py,1.6,reflect);
      }
    }
    if(!day||winter||flight||down)for(let j=0;j<11;j++){
      const px=fx+flight*j*19+sin(mt*1.3+j*3)*(68-33*down),py=fy-4+cos(mt*2+j)*(57-18*down);
      halo(px,py,14,"#dfff8399");dot(px,py,2.5,"#ecff9a");
    }
    // Les branches plient en réponse aux sauts sur les champignons.
    for(const [px,py,dir] of [[387,344,-1],[798,408,1]]){
      const delay=dir<0?0:.63,beat=loop(mt-delay,8);
      const bond=age("bond")-delay;
      const hit=quiet?0:Math.max(bond<0?0:1-smooth(bond/1.5),1-smooth(beat/1.5));
      local(px,py,dir*.14+hit*.3*sin(mt*9),1,()=>{
        for(let j=-1;j<=1;j++){
          oval(j*10,-5-abs(j)*3,14,6,winter?"#dceeff":"#83bd42",1.3,ink,j*.66);
        }
        for(const d of [-1,1])dot(d*5,-11,5,rose,1.5);
      });
      if(hit&&winter)for(let j=0;j<4;j++)dot(px+9*j-13,py+(1-hit)*(52+j*11),3*hit,cream);
    }
    for(let i=0;i<2;i++){
      const bx=quiet?355+i*427:578+229*sin(mt*.51+i*PI);
      const by=quiet?211+i*53:196+18*sin(mt*2+i*PI);
      local(bx,by,0,1,()=>{
        c.scale(quiet?1:cos(mt*.51+i*PI)>0?1:-1,1);
        line(-6,0,-13,-5,3);oval(0,0,9,6,gold,1.6);
        oval(-3,-2,7,4,"#5ba4c3",1.3,ink,.47+.6*sin(mt*12));
        dot(7,-4,6,"#337094",1.4);dot(9,-5,1.7,cream);
        path("M12-6L18-3L12-2Z",gold,1.2);
      });
    }
  },true);

  register("qg","Le théâtre du hublot","Actionne le rideau à gauche du hublot avec ↓.","L’un joue avec la lanterne et l’autre tire le rideau dans les six secondes.",(f,a)=>{
    velvet(f,a);
    const {age,actor,act,mark,events,quiet,t}=f;
    for(const e of events){
      const other=e.key==="rideau"?"lampe":"rideau";
      mark(e.key,e.actor);
      if(e.key==="rideau")act(e.actor,.2);
      if(age(other)<6&&actor(other)!==e.actor)act(e.actor,.5,actor(other));
    }
    const {c,oval,local,smooth,halo,ink,cream,winter,gold,rose,cyan,path,line,dot,gleam}=a;
    const mt=quiet?0:t;
    const {curtain=false,lantern=true,left=true,bulbs=true}=f.map.sceneLights?.()||{};
    const duo=age("duo")<6;
    const reveal=quiet?0:1-smooth((age("solo")-3.8)/1.2);
    const projection=lantern||left;
    const accent=winter?"#157e72":"#853ba9";
    const night=a.light<.5;
    // Le même animal dort sur la mezzanine et se réveille dans la projection.
    const awake=reveal>0||duo;
    if(awake||!f.near(970,177,101,44).length)local(awake?822:971,awake?481:177,-.06,awake?.48:.96,()=>{
      a.shadow(0,0,50);
      oval(5,-16,41,20,"#c0a3de",2.5);
      local(-18,-31+2*sin(mt*2)-8*reveal,-.12,1,()=>{
        for(const d of [-1,1]){
          oval(10*d,-24,8,22,cream,2,ink,.31*d);oval(10*d,-24,4,16,"#ef9fad",0,ink,.31*d);
        }
        oval(0,0,23,20,cream,2.4);
        for(const d of [-1,1]){
          if(awake||!projection)oval(d*10,0,3.3,5,ink);
          else local(d*10,1,0,1,()=>path("M-5 0Q0 5 5 0",null,2));
          dot(d*14,7,3,"#fb9d98");
        }
        oval(0,5,4,3,rose,1.3);
      });
      path("M-49-22Q-20-9 13-27Q36-39 49-18L44 0L6 5L-43 1Z",accent,2);
      path("M-34-12Q0 0 31-23",null,2.4,gold);
      for(const x of [-18,3,18])gleam(x,-7-abs(x*.2),5);
    });
    // Les ampoules du cadre sont alimentées par la guirlande de la pièce.
    local(678,349,0,1,()=>{
      if(!curtain)for(let i=0;i<16;i++){
        const angle=i*PI/8;
        const x=89*cos(angle),y=89*sin(angle);
        const color=bulbs?(i%2?(winter?cyan:rose):cream):"#966647";
        dot(x,y,4.7,color,1.6);
        if(bulbs)halo(x,y,duo?23:12,color+"99");
      }
      if(!curtain){
        c.save();c.beginPath();c.arc(0,0,77,0,PI*2);c.clip();
        if(night){
          for(const [x,y] of [[-43,-36],[-26,-47],[26,-26],[46,-19]])gleam(x,y,3);
          path("M42-54C9-49 14-13 43-20Q22-32 42-54Z",cream,1,ink);
        }
        local(37+4*sin(mt),76-22*reveal,0,1,()=>{
          path("M-23-14L-25-57L-11-46Q2-50 13-46L24-56L20-10Z","#ed8848",2);
          path("M-23-30Q-4-31 0-19Q6-30 20-30Q18 3-23-4Z",cream,0);
          dot(0,-22,4,ink);
          for(const d of [-1,1])dot(d*10,-34,3,ink);
          if(winter)line(-23,-10,20,-11,6,rose);
        });
        c.restore();
      }else if(projection){
        halo(0,0,127,"#ffdd9ad9");
        c.save();c.globalAlpha*=.73;
        local(-12+sin(mt)*14,57,.09*sin(mt*3),1,()=>{
          oval(0,-10,29,25,ink);oval(0,-46,36,32,ink);
          for(const d of [-1,1]){
            oval(16*d,-84,11,30,ink,0,ink,d*(.32+.14*sin(mt*3)));
            oval(12*d,-46,4,6,cream);
            oval(d*30,-18,8,19,ink,0,ink,d*(.85+.36*sin(mt*5)));
          }
        });c.restore();
      }
      // Quand le rideau s'ouvre en duo, les ombres restent sur le rebord.
      if(projection&&(curtain||duo)){
        const seats=f.people.filter(p=>p.body.sit).sort((p,q)=>p.body.x-q.body.x).slice(0,5);
        for(const [i,p] of seats.entries())local(38*(i-(seats.length-1)/2),103,0,1,()=>{
          oval(0,-8,17,11,ink);dot(0,-26,13,ink);
          dot(11*p.body.d,-24,4,ink);
          if(p.gesture)line(-10,-13,-20,-28,6);
        });
        if(duo)for(let j=0;j<7;j++)gleam(80*cos(j+mt),74*sin(j+mt),6);
      }
    });
    local(670,236,0,1,()=>{
      path("M-131-7H120Q99 26 64 6Q32 37 0 8Q-34 37-62 7Q-99 31-131-7Z",accent,2.5);
      path("M-123-3Q-99 22-62 2Q-34 30 0 3Q32 31 64 1Q94 21 112-3",null,2.1,gold);
      for(const x of [-62,0,64]){
        dot(x,5,7,gold,1.7);line(x,11,x,22,3,gold);dot(x,23,4,cream,1.4);
      }
    });
    // La lanterne éclaire le drap depuis sa caisse, jamais depuis une lampe éteinte.
    if(curtain&&lantern)path("M865 443L584 276L572 419Z","#ffda6742",0);
    if(curtain&&!lantern&&left)path("M137 348L745 276L760 428Z","#ffda6726",0);
  },true);

  register("toits","Le grand séchage","Atterris de haut sur la tôle au-dessus du supermarché.","Un partenaire doit retomber sur le toit avant que la chaussette ne touche la benne.",(f,a)=>{
    kite(f,a);
    for(const e of f.events)if(e.key==="tole"){
      if(f.age("solo")<3.2&&f.actor("solo")!==e.actor)f.act(e.actor,2,f.actor("solo"));
      f.act(e.actor,.4);
    }
    const {t,age,quiet}=f;
    const {loop,local,line,oval,dot,sock,ink,cream,rose,cyan,gold,path,winter,gleam,halo}=a;
    const mt=quiet?0:t;
    const pair=age("duo")<4,thump=quiet?0:1-a.smooth(age("solo")/2);
    const gust=age("solo")<4,drift=loop(mt/19);
    const v=quiet?0:pair?age("duo")/4:gust?age("solo")/4:clamp((drift-.2)*1.6);
    // La chaussette se pose sur la benne, remonte à la fenêtre au premier saut
    // et revient sur le fil au second. Le pigeon l'emporte derrière l'antenne.
    const lift=pair?clamp(v*1.6):v,pluck=pair?clamp((v-.7)/.3):0;
    const x=pair?145+453*a.smooth(lift)-280*pluck:gust?145+105*sin(v*PI):598-453*a.smooth(v);
    const y=pair?518-171*lift-167*sin(lift*PI)-239*pluck:
      gust?518-164*sin(PI*v):347+171*a.smooth(v)-307*sin(PI*v);
    // Le toit bleu porte l'essoreuse à vent. Le tambour et ses pales
    // partagent le même axe, même après un atterrissage sur la tôle.
    local(517,299,0,1,()=>{
      path("M-12 0L-5-47H5L12 0Z","#775065");
      line(0,-39,0,-8,3,gold);
      local(0,-59,mt*.56+thump*PI*2,1,()=>{
        for(let i=0;i<6;i++){
          a.c.rotate(PI/3);
          path("M-4-7L-12-43L-1-52L12-42L5-12Z",i%2?(winter?"#4ecaa9":cyan):cream,2);
          path("M-6-12L-11-43L-2-50L0-10Z",i%2?"#4588b7":rose,1.3);
          dot(4,-39,2,gold,1);
        }
      });
      dot(0,-59,13,gold,2);dot(0,-59,7,"#c74a45",1.5);gleam(-2,-62,5);
      if(a.light<.5)halo(0,-59,47,"#ffbe5e70");
    });
    // Un raton laveur trie la lessive devant la citerne.
    local(410,424-12*thump,.04*sin(mt*2),1,()=>{
      a.shadow(0,0,58);
      path("M14-10Q48-56 59-33Q71-11 30-7Z","#8b88a8",2);
      path("M29-25L39-11M42-35L53-17",null,8,ink);
      oval(5,-20,22,18,"#777390",2);
      local(0,-42-3*sin(mt*2),.08*sin(mt*2),1,()=>{
        for(const d of [-1,1]){dot(17*d,-15,9,"#918ca8",2);dot(17*d,-15,5,ink)}
        oval(0,0,27,22,"#afa7bc",2);
        path("M-26-3Q-14-12 0-5Q14-12 26-3Q15 16 0 7Q-16 16-26-3Z",ink,0);
        for(const d of [-1,1]){
          dot(d*11,0,5,cream);dot(d*11+clamp((x-330)/110)*5-2,-1,2.7,ink);
        }
        oval(0,10,10,7,cream,1.4);oval(0,7,5,3,ink);
        if(winter)a.hat(-2,-20,1.05,rose);
      });
      const beat=sin(mt*4);
      for(const d of [-1,1])line(d*14,-20,d*24,-28+d*beat*5,10,ink);
      sock(-26,-27-5*beat,-.13,.77);
      path("M-37-22H36L28 1H-30Z","#e68e42",2.4);
      for(let j=-2;j<=2;j++)line(14*j,-19,11*j,-2,3,"#a65036");
      line(-37,-20,36,-20,3,gold);
      for(let i=0;i<5;i++)dot(-22+11*i,-22+3*sin(mt*4+i),8,winter?"#ccf6ff":"#fff7dd",1.4);
      if(!quiet&&a.quality)for(let i=0;i<7;i++){
        const u=loop(mt*.37+i/7);
        oval(-28+10*i+u*24,-30-75*u,3+u*4,3+u*4,"#bcf4ff55",1.4,"#ffffffe0");
      }
    });
    if(!quiet&&pair&&v>.55){
      oval(x+3,y-17,16,10,"#8184a9",2);dot(x-10,y-24,9,"#716097",2);
      dot(x-13,y-25,2,cream);line(x-16,y-20,x-20,y-16,3,gold);
      oval(x+6,y-19,12,6,"#aaa4cb",1.5,ink,-.5+.6*sin(mt*13));
    }
    if(!quiet&&gust&&!pair)local(264,397,0,.79,()=>{
      path("M-18 2Q-22-29 0-27Q23-27 18 2Z","#75497f",2);
      dot(0,-29,16,"#efa578",2);
      for(const d of [-1,1]){
        dot(14*d,-35,6,cream,1.3);dot(7*d,-30,6,"#d1ebfa",1.7);dot(6*d,-30,2,ink);
        oval(5*d,-20,7,3,cream,1,ink,.25*d);
      }
      line(-12,-11,-30,-12-28*sin(PI*v),7,"#75497f");dot(-30,-12-28*sin(PI*v),5,"#efa578",1.5);
    });
    if(x<192)local(145,553,0,1,()=>{
      path("M-17 0L-18-28L-7-22Q0-25 7-22L18-28L17 0Z","#241d30");
      for(const d of [-1,1])dot(d*7,-13,3,gold);
    });
    sock(x,y,2*PI*v,.95);
    if(winter)gleam(x+12,y-11,4);
  },true);

  register("gare","Le passager en retard","Sonne la cloche du quai pour rappeler le voyageur.","À deux, saluez le train ou asseyez-vous au départ pour la photo.",(f,a)=>{
    express(f,a);
    const {events,t,age,act,people,quiet}=f;
    const {phase=2,dir=1}=window.KafLine?.visit("gare",t)??{};
    for(const e of events)if(e.key==="cloche")act(e.actor,2);
    const poses=people.filter(p=>p.body.sit||p.gesture?.g===0||p.gesture?.g===7);
    if(phase<6&&poses.length>1){
      for(const p of poses.slice(1))act(poses[0],6,p);
    }
    const {runner,cap,suitcase,dash,loop,local,path,dot,winter,cream,ink,rose,cyan,gold,line}=a;
    const mt=quiet?0:t,hurry=phase<6,turn=age("solo")<5,u=loop(mt/19);
    const walk=166+866*(.5-.5*cos(u*PI*2));
    const chase=dash(dir===1?401:996,dir===1?1032:224,phase/5);
    const current=hurry?chase:walk;
    if(turn&&f.d.bell!==t-age("solo")){
      f.d.bell=t-age("solo");f.d.start=f.d.lastX??current;
    }
    const returnTrip=age("solo")<2?dash(f.d.start,778,age("solo")/2):dash(778,current,(age("solo")-3.5)/1.5);
    const x=quiet?859:turn?returnTrip:current;
    f.d.lastX=x;
    const open=quiet?.52:.5+.5*cos(mt*5);
    const facing=turn?(age("solo")<3.5?Math.sign(778-f.d.start)||1:Math.sign(current-778)||1):hurry?dir:u>.5?-1:1;
    runner(x,539,.98,facing,cyan,()=>{
      local(-37,-2,.12*sin(mt*10),.83,()=>{
        local(-23,-24,-open*.93,1,()=>{
          path("M0 0V-8H47V0Z",winter?rose:"#b96e3e",2);
          line(6,-6,41,-6,2,gold);
        });
        if(winter){
          path("M-12-24V-48H12V-24Z","#198877",2);
          line(0,-47,0,-24,4,cream);
          for(const d of [-1,1])a.oval(d*5,-50,6,3,null,2,gold,-.5*d);
        }else a.envelope(0,-22-open*10,.18,.65);
        suitcase(0,0,0,1);
      });
    },quiet||turn&&age("solo")>2&&age("solo")<3.5||hurry&&phase>5?0:1);
    // Le chapeau attend devant le Photomaton et saute sur la tête du voyageur.
    const grab=turn&&!quiet?clamp((age("solo")-1.6)/.7):0;
    cap(772+(x-772)*grab,525-33*grab-43*sin(PI*grab),-.18+.32*grab,.78);
    if(age("duo")<5||turn&&age("solo")>2)local(751,373,-.14,.91,()=>{
      path("M-39-26H39V35H-39Z",cream);path("M-33-20H33V22H-33Z","#675279",0);
      if(age("duo")<5){
        dot(3,-5,10,cyan,1.7);
        for(const k of [-17,17]){
          dot(k,9,12,k<0?gold:rose,2);dot(k-4,7,2,ink);dot(k+4,7,2,ink);
        }
      }else{dot(22,9,11,cyan,2);dot(18,9,2,ink);dot(26,9,2,ink)}
      cap(3,-11,-.14,.6);
    });
    // Le panache sort de la cheminée de la gare, au-dessus du cadran.
    if(!quiet&&a.quality)for(let i=0;i<3;i++){
      const q=loop(mt*.23+i/3);
      a.oval(330+q*29,122-q*56,5+q*8,4+q*6,winter?"#e6efff88":"#fff5d477",0);
    }
    if(winter){
      path("M392 177Q435 137 483 177",null,4,"#c6eadc");
      for(const [x,y] of [[413,163],[435,157],[455,161]]){
        dot(x,y,5,"#bf3752",1.4);a.oval(x+6,y-2,7,3,"#56bb78",1,ink,-.5);
      }
    }
  },true);

  register("supermarche","La fuite des oranges","Saute sur le bac de fruits ou assieds-toi sur son bord.","À deux, l’un saute sur le bac et l’autre se pose sur les chariots à droite.",(f,a)=>{
    sorbet(f,a);
    for(const e of f.events){
      if(e.key==="primeurs")f.act(e.actor,1);
      if(e.key==="caddies")f.mark("caddie",e.actor);
    }
    for(const {hit,p,b} of f.changed){
      if(!hit)continue;
      const shelf=f.map.sceneShelf?.(b.ground);
      if(shelf==="primeurs")f.act(p,1);
      if(shelf==="caddies")f.mark("caddie",p);
    }
    if(f.age("caddie")<4&&f.age("solo")<4&&f.actor("caddie")!==f.actor("solo"))f.act(f.actor("solo"),5,f.actor("caddie"));
    const {age,t,quiet}=f,{oval,dot,line,ink,loop,cream,winter,local,smooth,gleam}=a;
    const mt=quiet?0:t;
    const duo=age("duo")<5,active=duo||age("solo")<5;
    const orange=(x,y,s=1)=>local(x,y,0,s,()=>{
      dot(0,0,10,winter?"#ff7327":"#ffb32b",1.9);
      oval(3,-10,6,3,winter?"#77cf72":"#89cc51",1,ink,-.44);
      dot(-3,-4,2,cream);
      if(winter){line(-6,4,5,5,1.3,"#f6b74e");dot(5,1,1.5,"#fff1bc")}
    });
    const pos=f.map.sceneMarket?.()||{};
    // Le magasinier lance le dernier fruit de son carton. La pyramide
    // se redresse à la réception, puis se remet à pencher vers la caisse.
    const toss=quiet||!pos.clerk?1:clamp(loop(mt,9)/1.4);
    if(!active||quiet){
      const sway=quiet?2:(2+sin(mt*2)*2)*smooth(toss);
      for(let i=0;i<4;i++)for(let j=0;j<4-i;j++){
        const x=834+21*j+(10.5+sway)*i,y=406-18*i;
        if(i===3&&toss<1){
          const {x:cx,y:cy}=pos.clerk;
          orange(cx+(x-cx)*toss,cy-26+(y-cy+26)*toss-109*sin(PI*toss),.64+.36*toss);
        }else orange(x,y);
      }
      if(winter)for(let j=0;j<3;j++)gleam(843+24*j,396-13*j,4);
    }
    if(quiet||!active){f.d.lastCart=null;return}
    const elapsed=age(duo?"duo":"solo");
    if(duo){
      // Deux chariots vides viennent se caler sur les deux rebonds. Le même
      // dessin sert aux clients du magasin, sans modifier ce qu'ils transportent.
      const offset=85*(1-smooth(elapsed/.8));
      a.c.save();
      a.c.globalAlpha*=smooth(elapsed/.4)*(1-smooth(elapsed-4));
      f.map.sceneCart?.(a.c,765-offset,562,1);
      f.map.sceneCart?.(a.c,895+offset,588,-1);
      a.c.restore();
    }
    if(pos.cart)f.d.lastCart=pos.cart;
    const cart=pos.cart||(elapsed>1?f.d.lastCart:null);
    // Le passage suit le bord du bac puis le sol, devant l'étal. Si Mamie
    // est sortie, les oranges poursuivent simplement leur route dans l'allée.
    for(let j=0;j<6;j++){
      const u=clamp((elapsed-.15*j)/3.3);
      if(u>=1)continue;
      const back=smooth(u/.28),roll=clamp((u-.28)/.72);
      const x=878-89*back+(duo?148:-230)*roll+5*j;
      const bounce=duo&&u>.28?44*abs(sin(PI*clamp(roll/.42))):31*(1-u)*abs(sin(PI*u*5));
      const y=380+143*back+57*roll-bounce-7*j*(1-u);
      if(!duo&&j===0&&cart){
        const hop=smooth((u-.3)/.65);
        orange(x+(cart.x-x)*hop,y+(cart.y-y)*hop-98*sin(PI*hop),1+(cart.s-1)*hop);
      }else if(duo&&roll>.42){
        const k=smooth((roll-.42)/.58);
        orange(x+(1102-x)*k,y+(368-y)*k-66*sin(PI*k));
      }else orange(x,y);
    }
    if(duo&&elapsed>3.1){
      // Même tracé que les articles réels du tapis, sans toucher à la caisse.
      const k=loop((elapsed-3.1)*1.8);
      orange(1102-67*k,368-5*sin(k*PI));
    }
  },true);

  register("kafe","Le service impossible","Prends le micro de la scène du Kafé.","Pendant la prestation, un autre joueur applaudit pour faire saluer la barista.",(f,a)=>{
    brass(f,a);
    const {age,t,quiet,d}=f;
    if(f.map.sceneParty?.(t))return;
    for(const e of f.events)if(e.key==="micro"&&f.act(e.actor,.5)){
      d.pauseAt=t-(d.delay||0);
    }
    for(const s of f.changed)if(s.gesture===3&&age("solo")<9&&s.p!==f.actor("solo"))f.act(f.actor("solo"),3,s.p);
    const {runner,mug,local,line,winter,ink,gold,cream,rose,oval,dot,path}=a;
    const k=quiet?1:clamp(age("solo")/3),bow=quiet?0:sin(PI*clamp(age("duo")/2)),flip=sin(PI*k);
    // Garder la position d'arrêt au micro et reprendre le parcours sans saut.
    if(d.pauseAt!==undefined){
      d.delay=t-d.pauseAt;
      if(k===1)delete d.pauseAt;
    }
    const at=quiet?0:t-(d.delay||0);
    const center=winter?566:676,reach=winter?98:217;
    const x=center+reach*sin(at*.38),dir=cos(at*.38)>0?1:-1;
    const pace=quiet||k<1?0:abs(cos(at*.38));
    // Le poète reste une demi-seconde en retard, y compris au demi-tour.
    const trail=cos(at*.38),side=Math.tanh(6*trail);
    const behind=center+reach*sin((at-.56)*.38)-62*side;
    runner(behind,608-36*(1-abs(side)),.93,dir,"#a279d5",()=>{
      oval(0,-39,19,7,"#583964",2);dot(5,-46,3,rose,1);
      if(!quiet&&age("duo")<3){
        line(12,-18,24,-19,5,ink);
        mug(26,-18,1);
      }else{
        path("M10-25L23-27L25-10L12-8Z",cream,1.5);
        for(let i=0;i<3;i++)line(14,-22+i*4,21,-23+i*4,1,ink);
      }
    },pace);
    local(x,611,dir*.31*bow,1,()=>runner(0,0,1.07,dir,"#f7a7be",()=>{
      path("M-12-19Q-2-15 12-19L15-7Q0-3-13-7Z",winter?"#087b70":"#aa3b5f",1.6);
      dot(0,-12,3,cream);
      line(5,-20,53,-20,6,ink);line(5,-20,53,-20,3,gold);
      const count=!quiet&&age("duo")<3?3:4;
      for(let j=0;j<count;j++)local(31+j*sin(at*6),-23-j*13-(j===3?52*flip:0),j===3?k*PI*2:0,1,()=>{
        if(!quiet)mug(0,0,1);
        else{
          oval(10,-6,6,5,null,3,cream);
          path("M-11-11H11Q10 1 6 2H-6Q-10 1-11-11Z",cream);
          oval(0,-11,11,3,"#713931",1.5);
        }
        if(winter)line(-7,-5,6,-5,2,rose);
      });
    },pace));
  },true);
})();
