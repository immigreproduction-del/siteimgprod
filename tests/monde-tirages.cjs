// Deux acteurs déterministes sur la vraie carte chargée par le banc de bureau.
module.exports=function prints(){
  const check=(ok,message)=>{if(!ok)throw Error(message)};
  const id=new URLSearchParams(location.search).get("carte");
  const map=WorldMaps[id],summit=id==="sommet";
  const q=selector=>document.querySelector(selector);
  const surface=document.createElement("canvas");
  surface.width=1280;surface.height=720;
  const c=surface.getContext("2d");
  const person=(name,index)=>({id:name,isMe:!index,player:true,look:{},anim:{},bubbles:[],
    body:{x:510-index*44,y:280,d:1,vx:0,vy:0,ground:{solid:true}},
    onSeat:!summit,sceneRide:{j:index+20,up:true}});
  const p=person("test-local",0),friend=person("test-voisin",1);
  const portrait=WorldLook.portraitOf,anchor=HTMLAnchorElement.prototype.click;
  const sky=WorldSky.state();
  const valid=!summit||sky.hour<12&&Math.abs(sky.altitude)<.18;
  let url="",time=420000010;
  const scene=dt=>{
    time+=dt;
    c.drawImage(q("#mondeCanvas"),0,0,1280,720);
    KafScenes.draw(c,map,time,[p,friend],false,p);
    KafAlpages.capture(surface,map,p);
  };
  try{
    HTMLAnchorElement.prototype.click=function(){url=this.href};
    const poses=[];
    WorldLook.portraitOf=(canvas,key,now,gesture)=>{
      if(gesture!=null)poses.push([key,gesture]);
      if(key===p.id)return portrait(canvas,key,now,gesture);
      const pen=canvas.getContext("2d");
      pen.translate(144,230);pen.scale(3.2,3.2);
      WorldArt.drawCharacter(pen,{...friend,look:{c:6,p:0},anim:{turn:1,walk:0,breath:1,climb:0,still:0}},0,0,1000);
      return true;
    };
    scene(.1);
    if(summit)KafRecits.cue("sommet","vue",p);
    p.gesture={g:7,at:400};scene(.12);
    check(!q(".wc-print-alert"),"Pas de tirage en solo");
    if(!summit){
      friend.sceneRide.j=24;friend.gesture={g:3,at:410};scene(.1);
      check(!q(".wc-print-alert"),"Sièges éloignés");
      friend.sceneRide={up:true,j:21};
    }
    friend.gesture={g:0,at:580};scene(.22);scene(2.4);
    check(!url,"Aucun téléchargement spontané");
    if(!valid){check(!q(".wc-print-alert"),"La carte est réservée à l’aube");return ""}
    check(q(".wc-print-alert"),"Tirage annoncé");
    check(JSON.stringify(poses)===JSON.stringify([[p.id,7],[friend.id,0]]),"Chaque portrait reprend la pose du bon voyageur");
    q(".wc-print-alert").click();
    const card=q(".wc-alpine canvas");
    check(card&&card.width===1440&&card.height===900,"Aperçu du tirage");
    const box=document.createElement("div");
    KafAlpages.render(box,"autre");
    check(box.hidden&&!box.childElementCount,"Confidentialité du profil");
    q(".wc-alpine button").click();
    check(url.startsWith("data:image/png;base64,")&&url.length>30000,"PNG illustré");
    return url;
  }finally{WorldLook.portraitOf=portrait;HTMLAnchorElement.prototype.click=anchor}
};
