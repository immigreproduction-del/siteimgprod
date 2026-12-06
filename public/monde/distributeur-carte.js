/* Kafmonde — les boissons du distributeur de la Gare Kafville, toutes à 2 KP : des canettes (le corps de leur couleur,
   une bande, un petit logo rond) et deux bouteilles d'eau en plastique bleuté, bouchon de couleur.
   (art.js, drawDrink : le pied en (0, 0), level = ce qu'il en reste.) La façade de la machine les reprend une à une.
   Firefox : ni dégradé ni shadowBlur, des aplats et des traits. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  if (!Art?.defineDrinks) return;
  const LINE = "#1f1226";
  const TAU = Math.PI * 2;

  function round(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Une canette : le corps, sa bande, un rond de logo, le dessus en alu et sa languette. Presque vide, le haut s'assombrit.
  function canette(ctx, s, level) {
    const w = 8.6;
    const h = 15;
    round(ctx, -w / 2, -h, w, h, 2.2);
    ctx.fillStyle = s.body;
    ctx.fill();
    ctx.fillStyle = s.band;
    ctx.fillRect(-w / 2 + 0.6, -h * 0.62, w - 1.2, 3.4);
    // Le logo : un rond de la couleur de la bande, avec la couleur de la canette au cœur.
    ctx.beginPath();
    ctx.arc(0, -h * 0.3, 1.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.arc(0, -h * 0.3, 0.8, 0, TAU);
    ctx.fill();
    // Le métal arrondi : l'ombre du côté droit, le cerclage du bas.
    ctx.fillStyle = "rgba(20, 8, 30, .2)";
    ctx.fillRect(w / 2 - 2.6, -h + 1.2, 2.2, h - 2.2);
    ctx.fillRect(-w / 2 + 0.6, -2.2, w - 1.2, 0.9);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = LINE;
    round(ctx, -w / 2, -h, w, h, 2.2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.fillRect(-w / 2 + 1.1, -h + 2.2, 1.2, h - 5);
    ctx.fillStyle = "#e6e8f2";
    ctx.beginPath();
    ctx.ellipse(0, -h, w / 2, 1.5, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.6, -h - 0.2);
    ctx.lineTo(1.6, -h - 0.2);
    ctx.stroke();
    if (level < 0.35) {
      ctx.fillStyle = "rgba(20, 8, 30, .22)";
      round(ctx, -w / 2, -h, w, h * 0.4, 2.2);
      ctx.fill();
    }
  }

  // Une petite bouteille d'eau : le plastique bleuté, l'eau qui baisse, l'étiquette, le goulot et son bouchon.
  function bouteille(ctx, s, level) {
    const w = 7.4;
    const h = 13;
    round(ctx, -w / 2, -h, w, h, 2.4);
    ctx.fillStyle = "rgba(220, 240, 255, .55)";
    ctx.fill();
    const water = (h - 2) * Math.max(0.08, level);
    ctx.fillStyle = s.body;
    round(ctx, -w / 2 + 0.8, -water - 0.8, w - 1.6, water, 1.6);
    ctx.fill();
    ctx.fillStyle = s.band;
    ctx.fillRect(-w / 2 + 0.4, -h * 0.62, w - 0.8, 3.2);
    // Les cerclages du plastique, et le côté droit dans l'ombre.
    ctx.fillStyle = "rgba(20, 60, 110, .25)";
    ctx.fillRect(-w / 2 + 0.6, -h * 0.25, w - 1.2, 0.7);
    ctx.fillRect(-w / 2 + 0.6, -h * 0.85, w - 1.2, 0.7);
    ctx.fillStyle = "rgba(20, 8, 30, .14)";
    ctx.fillRect(w / 2 - 2.2, -h + 1.4, 1.6, h - 2.6);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = LINE;
    round(ctx, -w / 2, -h, w, h, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 1, -h + 0.6);
    ctx.lineTo(-1.6, -h - 2.4);
    ctx.lineTo(1.6, -h - 2.4);
    ctx.lineTo(w / 2 - 1, -h + 0.6);
    ctx.fillStyle = "rgba(220, 240, 255, .7)";
    ctx.fill();
    ctx.stroke();
    round(ctx, -2, -h - 4.6, 4, 2.6, 0.8);
    ctx.fillStyle = s.cap;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .7)";
    ctx.fillRect(-w / 2 + 1.2, -h + 2.4, 1.1, h - 5);
  }

  // Dans l'ordre de la carte et des rayons de la machine.
  const VENDING = {
    kafcola: { glass: "canette", body: "#d6362c", band: "#fff4ec" },
    "kafcola-zero": { glass: "canette", body: "#26212c", band: "#e8423a" },
    "orange-bulles": { glass: "canette", body: "#ff8a1f", band: "#fff3c4" },
    limonade: { glass: "canette", body: "#f4e25a", band: "#3c9a4a" },
    "pomme-bulles": { glass: "canette", body: "#9bd43a", band: "#fff8e0" },
    "soda-fraise": { glass: "canette", body: "#ff5f9e", band: "#ffffff" },
    tropical: { glass: "canette", body: "#ffc531", band: "#ff5f3c" },
    "menthe-glacee": { glass: "canette", body: "#3fcf8e", band: "#e8fff3" },
    "the-peche": { glass: "canette", body: "#f39a5b", band: "#ffe7c8" },
    "kafe-glace": { glass: "canette", body: "#6b4226", band: "#e9c79a" },
    kafeine: { glass: "canette", body: "#2b2d8a", band: "#7dff4a" },
    eau: { glass: "bouteille", body: "#8fd3ff", band: "#2e7fd8", cap: "#2e7fd8" },
    "eau-gazeuse": { glass: "bouteille", body: "#bfe9ff", band: "#2fbf71", cap: "#2fbf71" },
  };
  Art.defineDrinks(VENDING, { canette, bouteille });
  window.WorldVending = Object.keys(VENDING);
})();
