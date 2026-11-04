/* Kafmonde — la carte du saloon d'Armadillo, dessinée : le whisky et ses cousins dans leur petit verre, le moonshine
   dans son bocal, la bière tiède et la salsepareille dans un gobelet de fer, le ragoût et les haricots dans leur
   gamelle (art.js, drawDrink : le pied en (0, 0), level = ce qu'il en reste).
   Firefox : ni dégradé ni shadowBlur, des aplats et des traits. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  if (!Art?.defineDrinks) return;
  const LINE = "#1f1226";
  const GLASS = "rgba(220, 235, 255, .35)";
  const clock = () => performance.now() / 1000;

  // Le petit verre : un fond épais, de l'ambre qui tangue.
  function shot(ctx, s, level) {
    const h = 12;
    const fill = Math.max(0.8, h * 0.8 * level);
    const lean = Math.sin(clock() * 2.2) * 0.5;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-4.1, -2);
    ctx.lineTo(4.1, -2);
    ctx.lineTo(4.5 + 0.1 * fill, -2 - fill + lean);
    ctx.lineTo(-4.5 - 0.1 * fill, -2 - fill - lean);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = GLASS;
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.4, -h);
    ctx.lineTo(5.4, -h);
    ctx.lineTo(4.5, 0);
    ctx.lineTo(-4.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4.3, -2);
    ctx.lineTo(4.3, -2);
    ctx.stroke();
  }

  // Le bocal de moonshine : presque de l'eau, avec des bulles qui ne devraient pas être là.
  function jar(ctx, s, level) {
    const h = 17;
    ctx.fillStyle = s.body;
    ctx.fillRect(-5.6, -1.5 - (h - 4) * level, 11.2, (h - 4) * level);
    ctx.fillStyle = GLASS;
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-6.2, -h, 12.4, h, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a8f96";
    ctx.beginPath();
    ctx.roundRect(-5, -h - 2.4, 10, 3, 1);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .8)";
    const t = clock();
    for (let i = 0; i < 3; i += 1) {
      const p = (t * 0.5 + i / 3) % 1;
      if (p > level) continue;
      ctx.beginPath();
      ctx.arc(-3 + i * 3, -2 - p * (h - 5), 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Le gobelet de fer : on ne voit pas dedans, sauf la mousse.
  function tin(ctx, s, level, handle = 1) {
    const h = 15;
    if (s.top && level > 0.15) {
      ctx.fillStyle = s.top;
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, -h, 5.8, 2.2 + level, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#9aa2a8";
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-6, -h, 12, h, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c2c9ce";
    ctx.fillRect(-4.2, -h + 2, 2, h - 4);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(handle * 6, -h + 3);
    ctx.quadraticCurveTo(handle * 11, -h / 2, handle * 6, -3);
    ctx.stroke();
  }

  // La gamelle : du marron, des morceaux, de la vapeur ; plus on mange, moins il y en a.
  function pan(ctx, s, level) {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.2;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.ellipse(0, -7, 11, 2.2 + 2.6 * level, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = s.bits;
    const n = Math.ceil(5 * level);
    for (let i = 0; i < n; i += 1) {
      ctx.beginPath();
      ctx.arc(-7 + i * 3.4, -7.4 + (i % 2) * 1.4, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#7f868c";
    ctx.beginPath();
    ctx.moveTo(-11, -6);
    ctx.lineTo(11, -6);
    ctx.lineTo(8, 0);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (level < 0.1) return;
    const t = clock();
    ctx.strokeStyle = "rgba(255, 255, 255, .7)";
    ctx.lineCap = "round";
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(k * 4, -11);
      ctx.quadraticCurveTo(k * 4 + Math.sin(t * 2 + k) * 3, -15, k * 4, -19);
      ctx.stroke();
    }
  }

  Art.defineDrinks({
    whisky: { glass: "shot", body: "#c87a24" },
    bourbon: { glass: "shot", body: "#8c4a18" },
    rhum: { glass: "shot", body: "#5e2c10" },
    moonshine: { glass: "jar", body: "rgba(226, 232, 190, .75)" },
    "biere-tiede": { glass: "tin", top: "#f4ead0" },
    salsepareille: { glass: "tin", top: "#c9a06a" },
    ragout: { glass: "pan", body: "#6e3a1c", bits: "#c8743a", size: 1.6 },
    haricots: { glass: "pan", body: "#8e3f22", bits: "#e2c090", size: 1.1 },
  }, { shot, jar, tin, pan });
})();
