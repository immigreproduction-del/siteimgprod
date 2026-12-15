// Tirages de montagne. Quatre emplacements en mémoire par session, aucune écriture à distance.
(() => {
  "use strict";
  if(!window.WorldMaps?.desktop)return;
  const album=new Map();
  let owner="",pending=null,notice=null;
  function account(id){
    if(owner===String(id))return;
    owner=String(id);pending=null;album.clear();notice?.remove();notice=null;
  }
  function queue(id,actors,me,winter,poses){
    if(!me?.id||!actors.includes(me)||actors[0].id===actors[1].id)return;
    account(me.id);
    // Figer la tenue au moment du salut, avant la sortie du siège.
    const portraits=actors.map((p,i)=>{
      const shot=document.createElement("canvas");
      shot.width=shot.height=288;
      return window.WorldLook?.portraitOf?.(shot,p.id,performance.now(),poses[i])?shot:null;
    });
    if(portraits.some(p=>!p))return;
    pending={id,portraits,winter};
  }
  function card(source,{id,portraits,winter}){
    const peak=id==="sommet";
    const canvas=document.createElement("canvas");canvas.width=1440;canvas.height=900;
    const c=canvas.getContext("2d");
    const ink=winter?"#123047":"#442342",gold=winter?"#ffcd72":"#ffcf84";
    const paper=c.createLinearGradient(0,0,1440,900);
    paper.addColorStop(0,winter?"#e1fffa":"#fff7dd");paper.addColorStop(1,winter?"#94d4db":"#efbe9b");
    c.fillStyle=paper;c.fillRect(0,0,1440,900);
    c.strokeStyle=ink;c.lineWidth=5;c.strokeRect(21,21,1398,858);
    c.fillStyle=ink;c.fillRect(46,45,1348,638);
    // Prélever le paysage avant les noms, les bulles et les commandes de jeu.
    const sx=source.width/1280,sy=source.height/720;
    c.drawImage(source,34*sx,(peak?128:194)*sy,1124*sx,524*sy,55,54,1330,620);
    const label=(txt,x,y,size,color,align="left")=>{
      c.font="900 "+size+"px Georgia";c.textAlign=align;c.fillStyle=color;c.fillText(txt,x,y);
    };
    for(let i=0;i<2;i++){
      c.save();
      const x=peak?252+i*250:426+i*588;
      c.translate(x,peak?512:385);
      c.rotate(i?.058:-.058);
      c.shadowColor="#1c122d80";c.shadowBlur=15;c.shadowOffsetY=9;
      const r=peak?111:164;
      c.fillStyle="#fff6de";c.fillRect(-r-11,-r-11,2*r+22,2*r+46);
      c.shadowColor="transparent";c.fillStyle=i?"#9ad8d8":"#ffbb86";c.fillRect(-r,-r,r*2,r*2);
      c.drawImage(portraits[i],-r,-r,r*2,r*2);
      c.fillStyle=ink;c.fillRect(-42,r+13,84,5);
      c.restore();
    }
    label(peak?"Le salut de l’aube":"La photo du pylône",62,780,70,ink);
    label(peak?"LE SOMMET   /   PREMIERS RAYONS":"LE TÉLÉSIÈGE   /   DEUX SIÈGES DE SUITE",65,838,26,ink);
    c.fillStyle=ink;c.beginPath();c.roundRect(983,728,377,104,17);c.fill();
    label("KAFMONDE",1172,777,39,gold,"center");
    label(winter?"NOËL EN ALTITUDE":"CARNET DES ALPAGES",1172,813,21,"#fff5dd","center");
    return canvas;
  }
  function capture(source,map,me){
    account(me?.id||"");
    const item=pending;
    if(!item)return;
    pending=null;
    if(map.id!==item.id||map.cachee?.()||!source.width)return;
    const key=item.id+(item.winter?"-noel":"");
    const title=(item.id==="sommet"?"Le salut de l’aube":"La photo du pylône")+(item.winter?" · Noël":"");
    album.set(key,{title,image:card(source,item)});
    if(document.querySelector(".wc-alpine"))render(document.querySelector(".wc-alpine"),owner);
    notice?.remove();
    const button=document.createElement("button");
    button.className="wc-print-alert";button.type="button";
    button.textContent=title+" · Voir le tirage";
    button.onclick=()=>{button.remove();window.WorldCarnet?.open("alpages")};
    document.body.append(button);notice=button;
    setTimeout(()=>button.remove(),9500);
  }
  function render(box,id){
    box.hidden=String(id)!==owner||!album.size;
    box.replaceChildren();
    if(box.hidden)return;
    const heading=document.createElement("h4"),help=document.createElement("p");
    heading.textContent="Les tirages des alpages";
    help.textContent="Le dernier tirage de chaque lieu et saison reste ici jusqu’à la fermeture du jeu. Exporte-le pour le garder.";
    box.append(heading,help);
    for(const [key,entry] of album){
      const fig=document.createElement("figure"),save=document.createElement("button");
      fig.append(entry.image);save.className="wc-destination";save.type="button";
      save.textContent=entry.title+" · Exporter PNG";
      save.onclick=()=>{
        const link=document.createElement("a");
        link.download="Kafmonde-"+key+".png";link.href=entry.image.toDataURL();link.click();
      };
      fig.append(save);box.append(fig);
    }
  }
  window.KafAlpages=Object.freeze({queue,capture,render});
})();
