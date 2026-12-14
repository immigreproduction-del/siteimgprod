module.exports=function checkLighting(){
  const check=(ok,name)=>{if(!ok)throw new Error(name)};
  const winter=WorldFete.season()==="noel";
  const old=window.kafMotionReduced;
  const canvas=document.createElement("canvas"),c=canvas.getContext("2d",{willReadFrequently:true});
  const map=WorldMaps.kafville;
  try{
    window.kafMotionReduced=false;
    check(WorldEscales.breeze("toits",42)>0&&WorldEscales.breeze("toits",160)===0,"Rafale et accalmie");
    check(WorldEscales.breeze("erg",42)>0&&WorldEscales.breeze("sahara",42)<0,"Direction du sable");
    window.kafMotionReduced=true;
    check(WorldEscales.breeze("toits",42)===0,"Arrêt du vent en mouvements réduits");
    for(const scale of [.75,1,1.5]){
      canvas.width=1280*scale;canvas.height=720*scale;
      const pixel=(x,y)=>c.getImageData(x*scale,y*scale,1,1).data;
      const draw=(age,reduced=false,lite=false)=>{
        window.kafMotionReduced=reduced;
        c.reset();c.scale(scale,scale);
        c.fillStyle="#ff0022";c.fillRect(170,275,138,150);
        WorldEscales.draw(c,map,age,[],lite);
        check(c.getTransform().a===scale&&c.globalAlpha===1,"Transformation météo");
        return pixel(239,447);
      };
      const wet=draw(115);
      check(winter?!wet[3]:wet[0]>wet[2]&&wet[3]>15,"Reflet après la pluie à "+scale);
      for(const args of [[160],[355],[115,true],[115,false,true]])check(!draw(...args)[3],"Sol sec "+args);
      c.reset();
      c.fillStyle="#151515";c.fillRect(220*scale,260*scale,30*scale,32*scale);
      KafLumieres.tint(c,map,scale,0);
      check(!pixel(219,274)[3]&&!pixel(251,274)[3],"Lumière hors silhouette");
      const color=pixel(232,274);
      check(WorldSky.state().light<.7?color[0]>color[2]:color[0]===21,"Teinte nocturne");
      check(c.globalCompositeOperation==="source-over"&&c.getTransform().a===1,"Restauration du calque");
    }
  }finally{window.kafMotionReduced=old}
  return "Reflets et masques du soir contrôlés à trois échelles";
};
