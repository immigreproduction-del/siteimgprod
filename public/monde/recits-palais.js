// Trois scènes déclenchées directement par les objets originaux.
(() => {
  "use strict";
  if(!window.KafRecits)return;
  const {register}=KafRecits;
  const {sin,cos,abs,PI}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  register("kafville","La tournée de Kafky","Rebondis sur le cochon-bouée. Suis la vague jusqu’au ponton.","À deux, alternez les rebonds avant que la vague ne s’éteigne.",(f,a)=>{
    const {events,age,actor,act,mark,t,quiet}=f;
    const {oval,line,dot,local,path,cream,ink,rose,gold,cyan,runner,winter,loop,smooth,gleam,music}=a;
    for(const e of events)if(e.key==="bouee"){
      const prev=actor("souffle");
      act(e.actor,.2);
      if(prev&&prev.id!==e.actor?.id&&age("souffle")<4)act(e.actor,.25,prev);
      mark("souffle",e.actor);
    }
    if(quiet)return;
    const ageWave=age("souffle"),duet=age("duo")<5;
    const u=loop(t/31);
    const onBridge=u<.29;
    const phase=clamp((ageWave-1.05)/1.1);
    const splash=sin(PI*phase);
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
    if(quiet)return;
    const seated=f.people.some(p=>p.body.sit&&abs(p.body.x-1006)<44&&abs(p.body.y-562)<30);
    const volume=seated?.25:1;
    const duet=age("duo")<3;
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
