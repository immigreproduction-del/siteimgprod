// Dans une seconde page locale, le vrai module de jeu, une horloge manuelle et un joueur simulé.
module.exports=function runGames(){
  const assert=(ok,label)=>{if(!ok)throw Error(label)};
  const canvas=document.createElement("canvas");
  canvas.width=1280;canvas.height=720;document.body.append(canvas);
  const c=canvas.getContext("2d"),box=canvas.getBoundingClientRect();
  const me={body:{x:0,y:0},id:"visiteur"};
  const maps=["lac","studio","piste","plage","boite","coffre","kafkanap","egouts","toits","photo"];
  window.WorldMaps={desktop:true};
  for(const id of maps)WorldMaps[id]={id,name:id,waters:[{x1:0,x2:1000,y:530}]};
  window.WorldFete={season:()=>"normal"};window.WorldSound={play(){},studioPiano(){}};
  window.KafInsigne=()=>"";window.WorldRoute={select(){}};
  const real=window.setTimeout,rand=Math.random;
  const timers=[];
  let now=0,id;
  const outcome=[];
  const tick=(x,y)=>{Object.assign(me.body,{x,y});KafJeux.draw(c,WorldMaps[id],me,now+=100)};
  const $=s=>document.querySelector(s);
  function click(sel){const button=$(sel);assert(button,"Bouton absent "+sel);button.click()}
  const begin=key=>{
    id=key;KafJeux.open();click('[data-game="'+id+'"]');click(".ka-dialog .ka-gold");tick(0,0);
    assert($(".ka-bar"),"Démarrage "+key);
  };
  KafJeux.build({me:()=>me,map:()=>WorldMaps[id],canvas,flash:msg=>outcome.push(msg),time:()=>0});
  try{
    Math.random=()=>.5;
    window.setTimeout=fn=>{timers.push(fn);return -1};
    for(const key of maps){
      begin(key);
      if(["kafkanap","egouts"].includes(id)){
        // On clique sur les formes réellement tracées.
        for(let i=0;i<3;i++){
          let point;
          const original=c.arc;
          c.arc=function(x,y,r,...args){
            if(!point&&(r===9||r===15))point=new DOMPoint(x,y).matrixTransform(c.getTransform());
            return original.call(c,x,y,r,...args);
          };
          tick(0,0);c.arc=original;
          canvas.dispatchEvent(new PointerEvent("pointerdown",{clientX:box.left+point.x,clientY:box.top+point.y,bubbles:true}));
        }
      }else if(["studio","boite"].includes(id)){
        const pad=2;
        for(let n=3;n<=5;n++){
          while(timers.length)timers.shift()();
          for(let j=0;j<n;j++){
            document.querySelectorAll(".ka-pad")[pad].click();
            if(j<n-1)timers.shift()();
          }
        }
        while(timers.length)timers.shift()();
      }else if(["lac","coffre"].includes(id)){
        for(let i=0;i<3;i++){
          for(let j=0;j<20&&Math.abs(parseFloat($(".ka-dial span").style.left)-50)>8;j++)tick(100,300);
          click(".ka-bar .ka-gold");
        }
      }else if(id==="plage"){
        for(const x of [530,390,660]){
          me.body.swim=false;me.body.vy=360;tick(x,490);
          me.body.swim=true;tick(x,560);
        }
      }else if(id==="photo"){
        for(const map of ["lac","lac","studio","egouts"])KafJeux.shot(map);
      }else{
        const route=id==="piste"?[[150,240],[295,342],[455,441],[595,511],[820,610]]:[[130,622],[255,224],[704,280],[1115,622]];
        for(const [x,y] of route)tick(x,y);
      }
      assert(!$(".ka-bar"),"Fin "+id);
      assert(outcome.at(-1)?.includes("record"),"Record "+id+" "+outcome.at(-1));
    }
    begin("piste");tick(150,240);id="studio";tick(0,0);
    assert(!$(".ka-bar"),"Le jeu continue hors du lieu");
    me.id="ami";KafJeux.open();assert(!$(".ka-card em"),"Record entre comptes");
    return outcome.length;
  }finally{window.setTimeout=real;Math.random=rand}
};
