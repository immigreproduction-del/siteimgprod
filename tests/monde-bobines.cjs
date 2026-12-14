// Profil isolé de monde-bureau. Ne jamais modifier les vraies réussites du compte.
module.exports=async function checkFilms(step){
  const check=(ok,name)=>{if(!ok)throw new Error(name)};
  const q=selector=>document.querySelector(selector);
  const original=window.KafRecits,items=original.list(),winter=WorldFete.season()==="noel";
  try{
    const fixture=mask=>items.map(item=>({...item,mask}));
    const ch=KafBobines.chapters([],winter);
    const all=ch.flatMap(a=>a.ids);
    check(ch.length===7&&all.length===34&&items.length===34&&items.every(i=>all.includes(i.id)),"Découpage des bobines");
    for(const mask of [0,1,2,3,4,8,12,15]){
      const films=KafBobines.earned(fixture(mask));
      check(films.length===7*(!!(mask&3)+!!(mask&12)),"Gains "+mask);
      check(films.every(f=>mask&(f.winter?12:3)),"Saison "+mask);
    }
    const partial=fixture(15);partial[0].mask=0;
    check(KafBobines.earned(partial).length===12,"Étape manquante");
    if(step===1){
      window.KafRecits={...original,list:()=>fixture(0)};
      q(".km-story-pin").click();
      check(q(".km-story-film").textContent.includes("Bobines de Miette"),"Indice de la région");
      q(".km-story-film").click();
      check(!q('[data-page="scenes"]').hidden,"Ouverture depuis la scène du lieu");
      check(q(".wc-film button").dataset.destination,"Itinéraire");
      check(q(".wc-film small").textContent.includes("0/7"),"Début du film");
      const places=[...document.querySelectorAll(".wc-scene-filter")];
      check(places.length===7,"Sept filtres");
      for(const button of places){
        const index=places.indexOf(button);
        document.querySelectorAll(".wc-scene-filter")[index].click();
        const ids=[...document.querySelectorAll(".wc-scenes [data-destination]")].map(b=>b.dataset.destination);
        const group=ch.find(a=>a.ids.includes(ids[0]));
        check(group&&group.ids.length===ids.length&&group.ids.every(id=>ids.includes(id)),"Lieux du chapitre "+index);
      }
      q(".wc-scene-filter").click();
      return true;
    }
    window.KafRecits={...original,list:()=>fixture(15)};
    q(".wc-scene-filter").click();
    check(q(".wc-film small").textContent.includes("7/7"),"Générique complet");
    q(".wc-film button").click();
    const style=q(".souvenir-frame-style");
    check(style.value.startsWith("film-")&&style.value.endsWith("-noel")===winter,"Cadre appliqué");
    check(q(".souvenir-frame-toggle").checked,"Cadre coché");
    check(style.querySelectorAll('option[value^="film-"]').length===14,"14 choix");
    const shots=new Set();
    const canvas=document.createElement("canvas");canvas.width=1280;canvas.height=720;
    const c=canvas.getContext("2d");
    for(const f of KafBobines.earned(fixture(15))){
      c.clearRect(0,0,1280,720);KafBobines.frame(c,f,720);
      shots.add(canvas.toDataURL());
    }
    check(shots.size===14,"14 tirages différents");
    return true;
  }finally{window.KafRecits=original}
};
