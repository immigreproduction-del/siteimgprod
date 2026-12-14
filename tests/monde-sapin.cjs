// Les 34 trophées sont simulés dans cette fenêtre d'essai uniquement.
module.exports=async function treeFixture(){
  const check=(ok,label)=>{if(!ok)throw new Error(label)};
  const original=window.KafRecits,items=original.list(),q=selector=>document.querySelector(selector);
  check(items.length===34,"Nombre de scènes");
  const pictures=new Set();
  for(const item of items){
    const c=document.createElement("canvas");c.width=96;c.height=96;
    const p=c.getContext("2d");p.translate(48,52);original.paintOrnament(p,item.id);
    pictures.add(c.toDataURL());
  }
  check(pictures.size===34,"Illustrations distinctes · "+pictures.size);
  const oldClick=HTMLAnchorElement.prototype.click;
  let url="";
  try{
    let earned=0;
    window.KafRecits={...original,list:()=>items.map((item,i)=>({...item,mask:i<earned?4:0}))};
    WorldCarnet.open();
    q('[data-view="sapin"]').click();
    const pins=document.querySelectorAll(".wc-branches button");
    check(pins.length===34&&q(".wc-tree-save").disabled,"Sapin vide");
    pins[0].focus();pins[0].click();
    pins[0].dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",bubbles:true}));
    check(document.activeElement!==pins[0]&&document.activeElement.getAttribute("aria-pressed")==="true","Navigation verticale");
    pins[0].dispatchEvent(new KeyboardEvent("keydown",{key:"End",bubbles:true}));
    check(document.activeElement===pins[33],"Dernière branche");
    pins[0].click();
    q(".wc-tree-next").click();
    check(q(".wc-tree-route").dataset.destination,"Une nouvelle destination");
    q(".wc-tree-route").click();
    check(q(".wc-panel").hidden&&WorldRoute.path().length>=2,"Itinéraire du sapin");
    WorldRoute.clear();
    earned=34;
    WorldCarnet.open();q('[data-view="sapin"]').click();pins[0].click();
    check(!q(".wc-tree-save").disabled&&q(".wc-tree-next").hidden,"Sapin terminé");
    HTMLAnchorElement.prototype.click=function(){url=this.href};
    q(".wc-tree-save").click();
    const image=new Image();image.src=url;await image.decode();
    check(image.width===1320&&image.height===1452,"Dimensions de la carte");
    const panel=q(".wc-panel");
    check(panel.scrollWidth<=panel.clientWidth+1,"Débordement horizontal du carnet");
    panel.scrollTop=0;
    return url;
  }finally{
    HTMLAnchorElement.prototype.click=oldClick;
    window.KafRecits=original;
  }
};
