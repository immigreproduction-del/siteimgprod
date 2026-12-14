/* Jalons du carnet de bureau. Les identifiants sont rangés dans un ordre
   immuable pour que les anciennes versions et deux appareils puissent fusionner
   par OU. Aucun nom de joueur, photo, texte de journal ou score n'est transmis. */
(() => {
  "use strict";
  if (!window.WorldMaps?.desktop) return;
  const maps = ["kafville","foret","qg","toits","gare","supermarche","kafe","studio","plateau","boite","vieilleboite","oubliettes","egouts","trone","coffre","kafkanap","kafkuisine","kafsetup","plage","oasis","erg","sahara","armadillo","armaville","saloon","sherif","armagare","pistes","station","chalet","piste","lac","sommet","telesiege"];
  const titles = ["piano","melodie","habitue","vendeur","retard","dernier","paire","photographe","minuit","plouf","or","soleil","visiteur-de-noel","chut","premiers-pas","curieux","grand-tour","promeneur","habitant","encore-toi","menagerie","bien-emmitoufle","vacances-en-doudoune","sav","inspecteur-royal","comptable-du-roi","guirlande","reveillon"];
  const animals = ["chouette","poissons-oasis","tortue","fennec","luciole"];
  const stations = [40,600,813,236,1150,1246,1318,1500,1206,1338,1426].map(x=>"coffre-"+x);
  const rare = ["sommet","foret","gare","plage","toits","armagare","egouts"];
  const get = key => localStorage.getItem(key);
  const has = (bits,n) => Boolean(bits[Math.floor(n/30)] & (1 << n%30));
  const add = (bits,n) => { bits[Math.floor(n/30)] |= 1 << n%30; };
  const decode = key => {
    try {
      const o=JSON.parse(get(key));
      return o && typeof o==="object" && !Array.isArray(o) ? o : {};
    } catch { return {}; }
  };
  function snapshot(owner) {
    const s=window.WorldCarnet.progress(owner), scenes=decode("kaf-scenes-"+owner);
    const bits=Array(12).fill(0);
    maps.forEach((id,i)=>{
      const mask=scenes[id]|0;
      for(let j=0;j<4;j++) if(mask & (1<<j)) add(bits,8*i+j);
      for(let j=0;j<3;j++) if(s.visits[id]>j) add(bits,8*i+4+j);
      if(s.seasons.noel?.includes(id)) add(bits,8*i+7);
    });
    function collect(list,items,start){
      list.forEach((id,j)=>{if(items.includes(id)) add(bits,start+j);});
    }
    collect(titles,s.titles,272);
    collect(animals,s.bestiary,304);
    collect(stations,s.machines,310);
    const objects=new Set(s.objects.map(o=>o.id));
    rare.forEach((id,i)=>{
      if(objects.has("rare-"+id))add(bits,322+i*2);
      if(objects.has("rare-"+id+"-noel"))add(bits,323+i*2);
    });
    const page=Number(get("kaf-chaussette-"+owner));
    for(let i=0;i<3;i++){
      if(page>i)add(bits,336+i);
      if(s.secrets.grenouille>i)add(bits,339+i);
      if(s.secrets.primeurs>i)add(bits,342+i);
    }
    if(s.plage)add(bits,345);
    if(s.oasis)add(bits,346);
    // Deux séries de six lettres, même ordre que les escales de poste.js.
    for(let i=0;i<12;i++)if(s.post?.includes(i))add(bits,347+i);
    return {v:1,owner,bits};
  }
  // Appelé avant la création du personnage et la première lecture des récits.
  function restore(remote) {
    const {owner,bits}=remote;
    if(remote.v!==1||typeof owner!=="string"||!owner||owner.length>100||
        !Array.isArray(bits)||bits.length!==12||bits.some(n=>!Number.isInteger(n)||n<0||n>=2**30))return false;
    if(!bits.some(Boolean))return true;
    const s=window.WorldCarnet.progress(owner), scenes=decode("kaf-scenes-"+owner);
    const registry=new Map(window.KafRecits.list().map(r=>[r.id,r]));
    const found=i=>has(bits,i);
    const remember=(items,id)=>{ if(!items.includes(id))items.push(id); };
    const object=(id,name,mapId,anecdote)=>{
      if(!s.objects.some(o=>o.id===id))s.objects.push({id,name,mapId,anecdote,at:0});
    };
    maps.forEach((id,i)=>{
      let mask=scenes[id]|0;
      for(let j=0;j<4;j++)if(found(i*8+j))mask|=1<<j;
      if(mask)scenes[id]=mask;
      const r=registry.get(id);
      if((mask&12)&&r?.ornament)object("noel-"+id,r.ornament,id,"Décoration de Noël · "+r.title);
      for(let j=0;j<3;j++)if(found(8*i+4+j))s.visits[id]=Math.max(s.visits[id]||0,j+1);
      if(s.visits[id]&&!s.places.some(p=>p.id===id))s.places.push({id,name:window.WorldMaps[id]?.name||id});
      if(found(8*i+7))remember(s.seasons.noel??=[],id);
    });
    function merge(list,items,start){
      list.forEach((id,j)=>{if(found(start+j))remember(items,id);});
    }
    merge(titles,s.titles,272);
    merge(animals,s.bestiary,304);
    merge(stations,s.machines,310);
    for(const entry of window.KafAgenda.rareObjects()){
      const i=rare.indexOf(entry.id);
      if(i<0)continue;
      for(const winter of [0,1])if(found(322+i*2+winter))
        object("rare-"+entry.id+(winter?"-noel":""),entry.name+(winter?" de Noël":""),entry.id,entry.story);
    }
    const key="kaf-chaussette-"+owner;
    let page=Number(get(key))||0;
    for(let i=0;i<3;i++){
      if(found(336+i))page=Math.max(page,i+1);
      if(found(339+i))s.secrets.grenouille=Math.max(s.secrets.grenouille||0,i+1);
      if(found(342+i))s.secrets.primeurs=Math.max(s.secrets.primeurs||0,i+1);
    }
    if(found(345))s.plage=true;
    if(found(346))s.oasis=true;
    for(let i=0;i<12;i++)if(found(347+i))remember(s.post??=[],i);
    if(page)localStorage.setItem(key,String(page));
    localStorage.setItem("kaf-scenes-"+owner,JSON.stringify(scenes));
    localStorage.setItem("monde-carnet-exploration-v1:"+owner,JSON.stringify(s));
    return true;
  }
  window.KafCarnetCompte=Object.freeze({restore,snapshot});
})();
