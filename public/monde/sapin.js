/* Le sapin du carnet. Les mêmes dessins sont utilisés lors de la découverte,
   dans les branches et sur la carte de vœux exportée localement. */
(() => {
  "use strict";
  if(!window.WorldMaps?.desktop)return;
  const W=440,H=420;
  const slots=[];
  [2,4,5,6,8,9].forEach((count,row)=>{
    for(let i=0;i<count;i++){
      const side=i-(count-1)*.5;
      slots.push({row,x:220+side*43,y:88+row*51-12*(side*2/count)**2});
    }
  });
  const found=item=>Boolean(item.mask&12);
  const nameOf=item=>WorldMaps[item.id]?.name||item.id;
  function paint(canvas,items,print=false){
    const c=canvas.getContext("2d");
    c.save();c.scale(canvas.width/W,canvas.width/W);
    c.lineJoin="round";c.lineCap="round";
    function fill(color){c.fillStyle=color;c.fill()}
    function stroke(color,width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
    function oval(x,y,rx,ry,col){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(col)}
    function star(x,y,r,col){
      c.beginPath();
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5-Math.PI/2, d=j%2?r*.47:r;
        c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a));
      }
      c.closePath();fill(col);
    }
    function glow(x,y,r,col){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+"00");oval(x,y,r,r,g);
    }
    const sky=c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,"#15182f");sky.addColorStop(.52,"#344473");sky.addColorStop(1,"#86add0");
    c.fillStyle=sky;c.fillRect(0,0,W,H);
    glow(220,194,228,"#73cbd68a");
    for(let i=0;i<96;i++){
      const x=(i*1113.2)%W,y=(i*365.4)%369;
      oval(x,y,.8+i%3*.38,.8+i%3*.38,i%2?"#b7d9ff99":"#fff7dd");
      if(i%11===1)star(x,y,5,"#fef5b9");
    }
    oval(56,60,24,24,"#fff2bc");oval(65,53,21,21,"#1e2544");
    for(let i=0;i<30;i++){
      const x=i*16-7,top=255+47*Math.sin(i*1.41)+35*(i%2);
      c.beginPath();c.moveTo(x,top);c.lineTo(x+35,380);c.lineTo(x-34,380);fill(i%2?"#273f62":"#335576");
    }
    oval(225,420,340,65,"#d1ebfa");oval(12,420,235,54,"#f6fcff");oval(331,419,188,42,"#ffffff");
    oval(220,393,137,10,"#86aec55c");
    c.fillStyle="#743e4a";c.fillRect(197,352,46,43);
    for(let row=5;row>=0;row--){
      const y=95+53*row,w=[72,107,134,163,193,215][row];
      for(const [dy,col] of [[7,"#092a37"],[0,row%2?"#126257":"#117468"],[-10,"#1b886c"]]){
        c.beginPath();c.moveTo(220,Math.max(33,y-123));
        c.quadraticCurveTo(220+w*.48,y-25,220+w,y-11+dy);
        for(let i=0;i<10;i++){
          const height=dy+y-11,point=u=>height+22*Math.sin(u*Math.PI/10);
          c.quadraticCurveTo(220+w-(i+.55)*w/5,point(i+.55)+20,220+w-(i+1)*w/5,point(i+1));
        }
        c.quadraticCurveTo(220-w*.48,y-25,220,Math.max(33,y-123));
        fill(col);
      }
      for(const sign of [-1,1]){
        c.beginPath();c.moveTo(220+w*sign,y-20);
        c.quadraticCurveTo(220+w*.85*sign,y-30,220+w*.7*sign,y-47);
        c.quadraticCurveTo(220+w*.82*sign,y-20,220+w*sign,y-20);
        fill("#ade4de");
      }
    }
    const crown=items.length===34&&items.every(found);
    glow(220,33,crown?69:41,"#ffc652b0");star(220,33,27,"#8a492c");star(220,31,26,"#ffbe29");star(220,31,16,"#fff5b4");
    for(let row=0;row<6;row++){
      const places=slots.filter(p=>p.row===row),l=places[0],r=places.at(-1),y=88+row*51-17;
      c.beginPath();c.moveTo(l.x-23,y-13);c.quadraticCurveTo(220,y+11,r.x+23,y-13);stroke("#512f32",3);stroke("#ffc776",1.5);
      for(let j=0;j<=places.length;j++){
        const x=l.x-21.5+43*j,yy=y-12*(2*j/places.length-1)**2;
        glow(x,yy,11,"#ffbf43a6");oval(x,yy,2.4,2.5,"#fff8c6");
      }
    }
    items.forEach((item,i)=>{
      const {x,y}=slots[i];
      if(found(item)){
        glow(x,y,31,"#ffdd8890");c.save();c.translate(x,y);c.scale(.54,.54);
        KafRecits.paintOrnament(c,item.id);c.restore();
      }else if(!print){
        c.beginPath();c.arc(x,y,15,0,Math.PI*2);fill("#072b35bb");stroke("#a9ddd1b8",1.4);
        c.fillStyle="#dbf2d9";c.textAlign="center";c.font="bold 12px Segoe UI, sans-serif";c.fillText(String(i+1),x,y+4);
      }
    });
    for(const [x,y,w,h,col] of [[140,401,46,26,"#d63a60"],[180,402,36,32,"#f19734"],[252,402,47,25,"#77459f"],[284,402,31,32,"#fa507d"]]){
      c.fillStyle=col;c.fillRect(x-w/2,y-h,w,h);c.fillStyle="#5c16344f";c.fillRect(x-w/2,y-h+5,w,3);
      c.fillStyle="#ffe09b";c.fillRect(x-3,y-h,6,h);
      for(const d of [-1,1]){c.beginPath();c.ellipse(x+5*d,y-h-3,6,3,.42*d,0,Math.PI*2);stroke("#ffe09b",2.4)}
    }
    if(print){
      c.fillStyle="#15182f";c.fillRect(0,H,W,64);c.fillStyle="#ffda88";c.textAlign="center";
      c.font="bold 22px Georgia, serif";c.fillText("Noël au Kafmonde",220,449);
      c.fillStyle="#d8efe8";c.font="bold 13px Segoe UI, sans-serif";
      c.fillText(items.filter(found).length+" / 34 décorations  ·  Mon voyage en hiver",220,471);
    }
    c.restore();
  }

  function mount(panel,here){
    const tab=document.createElement("button");tab.type="button";tab.dataset.view="sapin";
    tab.innerHTML="<span>06</span>Mon sapin";
    panel.querySelector(".wc-tabs").append(tab);
    const page=document.createElement("section");page.hidden=true;page.dataset.page="sapin";
    panel.querySelector(".wc-pages").append(page);
    page.innerHTML=`<div class="wc-tree"><div class="wc-boughs"><canvas width="880" height="840" aria-hidden="true"></canvas>
      <div class="wc-branches" role="group" aria-label="Les 34 décorations"></div></div>
      <div class="wc-tree-side"><div class="wc-tree-head"><small>NOËL AU KAFMONDE</small><h3>Mon sapin</h3><b></b></div>
      <div class="wc-tree-info" aria-live="polite"><div class="wc-tree-id"><canvas width="184" height="184" aria-hidden="true"></canvas>
      <div><small></small><strong></strong></div></div><p></p><p></p></div>
      <button type="button" class="wc-tree-route"></button><button type="button" class="wc-tree-next">Prochaine décoration</button>
      <button type="button" class="wc-tree-save">Exporter la carte de vœux ↓</button></div></div>`;
    const el=sel=>page.querySelector(sel);
    const branch=el(".wc-branches"),route=el(".wc-tree-route"),next=el(".wc-tree-next");
    let items=[],index=0,owner="",tour=[];
    function choose(i,focus){
      index=i;
      const item=items[i];
      if(!item)return;
      const earned=found(item),name=nameOf(item);
      [...branch.children].forEach((b,j)=>{
        b.setAttribute("aria-pressed",String(i===j));b.tabIndex=i===j?0:-1;
      });
      if(focus)branch.children[i].focus({preventScroll:true});
      const c=el(".wc-tree-id canvas").getContext("2d");c.reset();c.translate(92,104);c.scale(2.21,2.21);
      KafRecits.paintOrnament(c,item.id);
      el(".wc-tree-id small").textContent=(i+1)+" · "+name;
      el(".wc-tree-id strong").textContent=item.ornament;
      el(".wc-tree-info p").textContent=earned?"Décoration obtenue à Noël":"À gagner à Noël, en solo ou à plusieurs";
      el(".wc-tree-info p+p").textContent=(item.mask&4)&&!(item.mask&8)?item.duo:item.solo;
      route.textContent=item.id===here()?"Jouer sur place":"Itinéraire vers "+name+" ↗";
      if(item.id===here())delete route.dataset.destination;
      else route.dataset.destination=item.id;
      next.hidden=!tour.some(n=>n!==index);
    }
    route.addEventListener("click",()=>{if(!route.dataset.destination)panel.querySelector(".wc-close").click()});
    next.onclick=()=>{
      const i=tour.indexOf(index);
      if(tour.length)choose(tour[(i+1)%tour.length],true);
    };
    el(".wc-tree-save").onclick=()=>{
      const canvas=document.createElement("canvas");canvas.width=W*3;canvas.height=(H+64)*3;
      paint(canvas,items,true);
      const link=document.createElement("a");link.download="Noel-au-Kafmonde.png";link.href=canvas.toDataURL();link.click();
    };
    function navigate(e){
      if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      let i=index+(e.key==="ArrowLeft"?-1:1);
      if(e.key==="Home")i=0;
      if(e.key==="End")i=items.length-1;
      if(e.key==="ArrowUp"||e.key==="ArrowDown"){
        const {x,row}=slots[index],target=(row+(e.key==="ArrowUp"?5:1))%6;
        const distances=slots.map(p=>p.row===target?Math.abs(p.x-x):Infinity);
        i=distances.indexOf(Math.min(...distances));
      }
      choose((i+items.length)%items.length,true);
    }
    // Le carnet capte les touches sur document pour suspendre les déplacements.
    // Recevoir les flèches sur ce même nœud, avant la gestion générale du carnet.
    document.addEventListener("keydown",event=>{
      if(!page.hidden&&!panel.hidden&&branch.contains(event.target))navigate(event);
    },true);
    return account=>{
      if(page.hidden)return;
      items=window.KafRecits?.list()||[];
      if(items.length!==slots.length)return;
      if(owner!==account||!branch.children.length){
        index=Math.max(0,items.findIndex(item=>item.id===here()));owner=account;
      }
      const count=items.filter(found).length;
      el(".wc-tree-head b").textContent=count===items.length?"Collection complète !":count+" / 34 décorations";
      tour=items.map((item,i)=>({i,length:window.WorldRoute?.between?.(here(),item.id)?.length||99}))
        .filter(o=>!found(items[o.i])).sort((a,b)=>a.length-b.length||a.i-b.i).map(o=>o.i);
      next.hidden=count===items.length;
      el(".wc-tree-save").disabled=!count;
      if(!branch.children.length)slots.forEach(({x,y},i)=>{
        const b=document.createElement("button");b.type="button";
        b.style.left=x/W*100+"%";b.style.top=y/H*100+"%";b.onclick=()=>choose(i,false);branch.append(b);
      });
      items.forEach((item,i)=>{
        const b=branch.children[i];
        b.title=nameOf(item)+" · "+item.ornament+(found(item)?" · Obtenue":" · À découvrir");
        b.setAttribute("aria-label",b.title);
      });
      paint(el(".wc-boughs canvas"),items);
      choose(index,false);
    };
  }
  window.KafSapin={mount};
})();
