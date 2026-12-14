// Exercise the live renderer and journal in a disposable Electron profile.
module.exports=async function verifyPost(){
  const q=s=>document.querySelector(s),ok=(value,label)=>{if(!value)throw Error(label)};
  const id="test-local",winter=WorldFete.season()==="noel",offset=winter?6:0;
  const stops=[["kafville",1005,523],["foret",410,521],["toits",475,631],["plage",157,533],["sahara",763,511],["sommet",810,442]];
  const c=document.createElement("canvas").getContext("2d");
  c.canvas.width=1280;c.canvas.height=720;
  const old=window.kafMotionReduced,click=HTMLAnchorElement.prototype.click;
  const sent=[],pictures=new Set();
  try{
    HTMLAnchorElement.prototype.click=function(){sent.push({name:this.download,url:this.href})};
    const owner=WorldCarnet.progress(id);
    ok(!WorldCarnet.deliver("test-compagnon",offset),"Isolation des visiteurs");
    ok(!WorldCarnet.deliver(id,12)&&!WorldCarnet.deliver(id,-1),"Indices hors limites");
    for(const [i,[map,x,y]] of stops.entries()){
      const notices=[],start=2000+i*100;
      const me={body:{x:x+90,y},id};
      const frame=age=>KafPoste.draw(c,WorldMaps[map],start+age,me,i%2===0,m=>notices.push(m));
      window.kafMotionReduced=i%2===1;
      frame(0);frame(2.35);frame(3.9);frame(5.1);
      ok(!notices.length,"Livraison hors de portée à "+map);
      me.body.x=x;
      frame(5.5);frame(6);
      ok(notices.length===1&&owner.post.includes(offset+i),"Une seule livraison à "+map);
      ok(!WorldCarnet.deliver(id,offset+i),"Doublon à "+map);
    }
    ok(q("#kmBook.wc-new-mail"),"Notification");
    q("#kmBook").click();
    ok(!q('[data-page=souvenirs]').hidden&&!q("#kmBook.wc-new-mail"),"Lecture à l’ouverture");
    const pins=document.querySelectorAll(".wc-post nav button");
    ok(pins.length===6&&pins[5].getAttribute("aria-pressed")==="true","Dernière lettre");
    const pilot=q(".wc-post-pilot");
    const flight=()=>{
      c.clearRect(0,0,1280,720);
      KafPoste.draw(c,WorldMaps.qg,3000,{body:{x:260,y:310},id},false);
      return c.getImageData(120,215,260,150).data.some(Boolean);
    };
    ok(!pilot.hidden&&!flight(),"Le compagnon reste facultatif");
    pilot.click();ok(flight(),"Compagnon dans une autre carte");
    pilot.click();ok(!flight(),"Rangement du compagnon");
    for(const b of pins){
      b.click();
      const card=q(".wc-post canvas");
      ok(card.getAttribute("aria-label")?.length>50&&!q(".wc-post-export").hidden,"Légende et export");
      q(".wc-post-export").click();
      pictures.add(sent.at(-1)?.url);
    }
    ok(pictures.size===6,"Six illustrations différentes");
    const tabs=document.querySelectorAll(".wc-post header button");
    tabs[Number(!winter)].click();
    const previous=sent.length;
    if(q(".wc-post-export").hidden){
      ok(pilot.hidden,"Série incomplète");
      q(".wc-post-export").click();
      ok(sent.length===previous&&q(".wc-post-go").hidden,"Pas d’export ou d’itinéraire hors saison pour les lettres fermées");
    }
    tabs[Number(winter)].click();
    pins[1].click();q(".wc-post-go").click();
    ok(q(".wc-panel").hidden&&WorldRoute.path().at(-1)==="foret","Guidage postal");
    WorldRoute.clear();
    q("#kmBook").click();q("[data-view=souvenirs]").click();pins[0].click();
    pilot.click();
    const img=new Image();img.src=sent[0].url;await img.decode();
    ok(img.width===1620&&img.height===810,"Format exporté");
    const panel=q(".wc-panel");
    ok(panel.scrollWidth<=panel.clientWidth+1,"Carnet trop large");
    return sent[0].url;
  }finally{window.kafMotionReduced=old;HTMLAnchorElement.prototype.click=click;}
};
