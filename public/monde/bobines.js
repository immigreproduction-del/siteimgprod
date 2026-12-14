// Le carnet et le tirage utilisent les mêmes sept paysages. La progression
// est déduite des scènes synchronisées, sans seconde sauvegarde des prix.
(() => {
  "use strict";
  if(!window.WorldMaps?.desktop)return;
  const films={
    ville:["Le premier train","kafville toits supermarche gare","#ffac73","#40294e",
      "M0 83V51H13V33L28 21 43 33V43H52V25L67 14 82 25V55H91V37H106V46H120V84Z",
      "Miette a perdu son film. Un bout de pellicule s’est accroché aux toits. Quelqu’un l’a glissé dans le train du matin.",
      "Sur le quai, une souris salue le train. Elle porte une couronne en papier.",
      "Dans la neige du quai, deux traces de pattes et le dessin d’une couronne."],
    palais:["La clé du roi","trone coffre oubliettes egouts plateau","#fcca67","#632545",
      "M0 83V59H8V24H17V32H24V24H32V51H43V29L60 8 77 29V51H88V24H96V32H103V24H112V59H120V84Z",
      "Le roi se souvient du tournage. La boîte a roulé jusqu’aux cachots quand le lion a éternué.",
      "La clé ouvre une boîte à musique. Dans le couvercle, un ticket de bal.",
      "La clé remonte un automate. Il bat la mesure avec deux sucres d’orge."],
    fete:["Le dernier slow","studio kafe boite vieilleboite","#fd89a9","#432464",
      "M0 84V60L8 52 16 60 24 40 33 60 45 45 58 60 72 26 85 60 100 48 110 60 120 52V84ZM35 33V13L59 7V28A7 6 0 1 1 55 23V15L39 19V33A7 6 0 1 1 35 33Z",
      "Sur la bande son, le piano joue à l’envers. Au dernier accord, on entend un drôle de clapotis.",
      "En ralentissant le disque, Miette reconnaît une tortue qui remonte la plage.",
      "Sous les grelots, une tortue frappe le sable avec une boule de sapin."],
    nature:["Le grand bleu","foret qg plage oasis erg sahara","#77e0d1","#134359",
      "M0 84V53Q20 29 44 50Q79 77 120 44V84ZM78 59Q83 29 74 25Q60 25 54 38Q55 21 70 21Q56 16 48 21Q61 6 76 17Q90 2 103 17Q91 13 83 21Q99 19 103 34Q93 26 83 26Q91 39 85 59Z",
      "Une pellicule supporte mal l’eau. La tortue a caché la sienne sous le sable, là où le soleil se couche.",
      "À contre-jour, les dunes ressemblent à un chapeau de cow-boy. Un cheval passe au galop.",
      "Au milieu des dunes, le cheval du shérif tire une luge pleine de paquets."],
    ouest:["Le convoi fantôme","armadillo armaville sherif saloon armagare","#ff945d","#542945",
      "M0 83V52H16L22 28H40L49 53H60V41H69V50H89V36Q77 36 77 26V20H83V27Q83 31 89 30V12Q93 5 97 12V34Q103 34 103 28V24H109V32Q109 41 97 41V53H120V83Z",
      "Le shérif a reçu une photo sans expéditeur. Au dos, le numéro d’un wagon qui n’existe plus.",
      "Un passager minuscule descend du wagon avec deux skis et une caméra.",
      "Sous la selle du cheval, un billet pour la première remontée de Noël."],
    montagne:["Par-dessus les nuages","pistes telesiege station chalet piste lac sommet","#8fcaf9","#293663",
      "M0 84V55L25 20 40 42 60 9 88 47 101 29 120 55V84ZM47 36L59 28 68 33 60 19Z",
      "La caméra pointe vers la vallée. Miette cherche un dernier plan pour son film. D’où peut-on voir sa maison ?",
      "Au fond de la vallée, trois fenêtres s’allument. Un clap géant dépasse du canapé.",
      "Sous les aurores, trois fenêtres s’allument. On dirait un petit cinéma dans la neige."],
    maison:["La séance de minuit","kafkuisine kafsetup kafkanap","#ffcc9a","#522343",
      "M0 83V56H14V35L55 7 76 21V10H86V28L100 37V55H120V83ZM33 35V48H46V35ZM62 35V48H75V35Z",
      "Trois prises manquent au générique. Il faut le goûter, le son et le clap. Miette a déjà réservé le canapé.",
      "La dernière image montre un fauteuil vide au premier rang. Il est à ta taille.",
      "Une étiquette pend au fauteuil du premier rang. Ton cadeau t’attend sous le coussin."]
  };
  const regions=new Map(Object.entries(films).flatMap(([region,data])=>data[1].split(" ").map(id=>[id,region])));
  function chapters(items,winter){
    const scenes=new Map(items.map(item=>[item.id,item.mask]));
    return Object.entries(films).map(([region,[title,order,sky,ink,outline,hint,story,frost]],index)=>{
      const ids=order.split(" ");
      const missing=ids.filter(id=>!(scenes.get(id)&(winter?12:3)));
      return {region,title,sky,ink,outline,ids,winter,index,code:"film-"+region+(winter?"-noel":""),
        count:ids.length-missing.length,missing,text:missing.length?hint:winter?frost:story};
    });
  }
  function earned(items){
    return [false,true].flatMap(winter=>chapters(items,winter).filter(ch=>!ch.missing.length));
  }
  function vignette(c,ch){
    c.save();c.beginPath();c.rect(0,0,120,72);c.clip();
    const sky=c.createLinearGradient(0,0,0,60);
    sky.addColorStop(0,ch.winter?"#295184":ch.sky);
    sky.addColorStop(1,ch.winter?"#a0f4e3":"#ffeaba");
    c.fillStyle=sky;c.fillRect(0,0,120,72);
    c.fillStyle="#fff6d0";c.beginPath();c.arc(94,16,10,0,Math.PI*2);c.fill();
    c.fillStyle=ch.ink;
    const skyline=new Path2D(ch.outline);
    c.fill(skyline,"evenodd");
    if(ch.winter){
      c.strokeStyle="#eefffe";c.lineWidth=2;c.lineJoin="round";c.stroke(skyline);
      for(let i=0;i<27;i++){
        c.fillStyle=i%3?"#fffeef":"#b9edff";
        c.beginPath();c.arc((i*37+4)%120,(i*i*3+i*5+4)%55,1+(i%3)*.35,0,Math.PI*2);c.fill();
      }
    }
    c.translate(60,61);
    const circ=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
    c.strokeStyle="#301d37";c.lineWidth=3;
    c.beginPath();c.moveTo(-2,3);c.bezierCurveTo(-29,4,-35,-16,-19,-8);c.stroke();
    circ(-1,-1,9,"#301d37");circ(-1,-3,6,ch.winter?"#15aa97":"#fa594f");
    circ(1,-13,10,"#301d37");circ(-7,-19,7,"#301d37");circ(-7,-19,4.5,"#f99293");
    circ(7,-12,6,"#301d37");circ(13,-11,2,"#f59392");circ(5,-16,2,"#fff8ec");
    c.restore();
  }
  function frame(c,ch,h){
    c.save();
    const accent=ch.winter?"#9debd9":ch.sky;
    for(const y of [0,h-18]){
      c.fillStyle=ch.ink;c.fillRect(0,y,1280,18);
      c.fillStyle=accent;
      for(let x=6;x<1280;x+=20)c.fillRect(x,y+5,9,7);
    }
    c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(11,19,1258,h-38);
    c.translate(36,28);
    c.fillStyle=ch.ink;c.beginPath();c.roundRect(-5,-5,344,82,9);c.fill();
    vignette(c,ch);
    c.fillStyle=accent;c.font="800 13px system-ui";c.textAlign="left";c.textBaseline="middle";
    c.fillText("MIETTE   /   0"+(ch.index+1)+(ch.winter?"   ❄   NOËL":""),132,22);
    c.fillStyle="#fff8d7";c.font="bold 20px Georgia";c.fillText(ch.title,132,47,197);
    c.restore();
  }

  function render(anchor,items,winter,region,here){
    const series=chapters(items,winter),ch=series.find(a=>a.region===region);
    let box=anchor.parentElement.querySelector(".wc-film");
    if(!ch){box?.remove();return}
    if(!box){
      box=document.createElement("article");box.className="wc-film";
      anchor.after(box);
    }
    const done=series.filter(a=>!a.missing.length).length;
    const finale=done===series.length;
    box.innerHTML='<canvas aria-hidden="true" width="240" height="144"></canvas><div><small></small><strong></strong><p></p><button type="button"></button></div>';
    const c=box.querySelector("canvas").getContext("2d");c.scale(2,2);vignette(c,ch);
    box.querySelector("small").textContent="Les bobines de Miette · "+(winter?"Noël":"Classique")+" · "+done+"/7";
    box.querySelector("strong").textContent=ch.title+" · "+ch.count+"/"+ch.ids.length;
    box.querySelector("p").textContent=ch.text+(finale?(winter?" Miette déballe le projecteur. Ce soir, il neige jusque dans le salon.":" Les sept bobines défilent. Au générique, Miette a écrit « Avec toi » à la main."):"");
    const go=box.querySelector("button");
    if(ch.missing.length){
      const target=ch.missing.includes(here)?here:ch.missing[0];
      go.dataset.destination=target;
      go.textContent=target===here?"Jouer la scène ici":"Suite du film · "+(window.WorldMaps[target]?.name||target)+" ↗";
    }else{
      go.textContent="Essayer le cadre photo";
      go.onclick=()=>{
        box.closest(".wc-panel")?.querySelector(".wc-close")?.click();
        window.WorldSouvenir?.open();
        const style=document.querySelector(".souvenir-frame-style");
        if(style){style.value=ch.code;style.dispatchEvent(new Event("change"))}
      };
    }
  }
  window.KafBobines=Object.freeze({chapters,earned,frame,render,region:id=>regions.get(id)});
})();
