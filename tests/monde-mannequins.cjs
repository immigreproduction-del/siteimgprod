// Planche de contrôle du dessin réel des profils et du dos dans la cabine.
module.exports = async function mannequins(){
  const $=s=>document.querySelector(s);
  const pause=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  const sheet=document.createElement("canvas");
  sheet.width=1300;sheet.height=570;
  const pen=sheet.getContext("2d");
  const original=JSON.stringify(WorldLook.get());
  const clipped=[];
  $("#mondeLookOpen").click();
  const preview=$("#mondeLookPreview");
  if(WorldNoel.on()){
    $('[data-look="wt"][data-value="1"]').click();
    $('[data-look="wh"][data-value="1"]').click();
    if (!$('[data-look="wt"][data-value="1"][aria-pressed=true]') ||
        !$('[data-look="wh"][data-value="1"][aria-pressed=true]')) throw Error("Tenue de Noël absente");
  }
  let i=0;
  for(const entry of WorldPersos.LIST){
    const x=(i%5)*260,y=Math.floor(i/5)*285;
    pen.fillStyle="#3c2958";pen.fillRect(x+2,y+2,256,281);
    pen.font="bold 17px sans-serif";pen.textAlign="center";pen.fillStyle="#ffe098";
    pen.fillText(entry.label,x+130,y+30);
    $('[data-look="p"][data-value="'+entry.value+'"]').click();
    const poses=[];
    for (const [j,angle] of ["idle","back"].entries()){
      $('[data-pose="'+angle+'"]').click();
      await pause();
      const top=preview.getContext("2d").getImageData(0,0,preview.width,1).data;
      if(top.some((v,i)=>i%4===3 && v>0))clipped.push(entry.label+" "+angle);
      poses.push(preview.toDataURL());
      pen.drawImage(preview,x+3+j*127,y+40,127,127);
    }
    if(poses[0]===poses[1])throw new Error(entry.label+" de dos identique au profil");
    const pack=$('[data-look="bs"][data-value="1"]');
    pack?.click();
    await pause();
    pen.drawImage(preview,x+75,y+164,110,110);
    if(pack)$("#mondeLookUndo").click();
    i++;
  }
  $("#mondeLookClose").click();
  if(i!==10||JSON.stringify(WorldLook.get())!==original)throw new Error("Isolation de la cabine");
  if(clipped.length)throw Error("Hors cadre · "+clipped.join(", "));
  return sheet.toDataURL();
};
