/* Kafmonde — la carte du chalet, en haut du télésiège, dessinée comme le chalet : gros traits sombres, aplats chauds.
   La fondue dans son caquelon rouge à pois (une fourchette trempe son pain, le fromage file), la raclette sur son
   assiette (deux patates, le fromage qui coule, un cornichon), la tartiflette dans son plat en terre gratiné, la croûte
   au fromage et son œuf, la part de tarte aux myrtilles, le chocolat chaud dans un gros bol à flocon (chantilly,
   guimauves), le vin chaud dans sa chope de verre (orange, cannelle, badiane) et le génépi dans son petit verre à pied.
   (art.js, drawDrink : le pied en (0, 0), level = ce qu'il en reste.) Tout fume, sauf le génépi.
   Firefox : ni dégradé ni shadowBlur, des aplats et des traits. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  if (!Art?.defineDrinks) return;
  const LINE = "#2a140c";
  const WIDTH = 1.5;
  const TAU = Math.PI * 2;
  const clock = () => performance.now() / 1000;

  function ink(ctx, width = WIDTH) {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = width;
  }
  // La vapeur : deux ou trois volutes qui ondulent.
  function steam(ctx, x, y, n = 2, spread = 4) {
    if (window.WorldArt?.measuring?.()) return; // la vapeur ne compte pas dans la prise (art.js, gripOf)
    const t = clock();
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, .78)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < n; i += 1) {
      const sx = x + (i - (n - 1) / 2) * spread;
      const rise = (t * 0.9 + i * 0.37) % 1;
      ctx.globalAlpha = 0.9 * (1 - rise * 0.6);
      ctx.beginPath();
      ctx.moveTo(sx, y - rise * 2);
      ctx.quadraticCurveTo(sx + Math.sin(t * 2.2 + i * 2) * 2.6, y - 4 - rise * 2, sx, y - 8 - rise * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Une assiette blanche à liseré bleu, vue de biais.
  function plate(ctx, w = 11) {
    ink(ctx);
    ctx.fillStyle = "#c9d2da";
    ctx.beginPath();
    ctx.ellipse(0, -1.2, w, 3, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f4f2ea";
    ctx.beginPath();
    ctx.ellipse(0, -2.2, w - 0.6, 2.6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#5b86b8";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, -2.2, w - 2.2, 1.9, 0, 0, TAU);
    ctx.stroke();
  }

  // La fondue : le caquelon rouge à pois blancs, son manche, le fromage qui bulle ; une fourchette plonge son pain
  // et le ressort avec un fil de fromage.
  function fondue(ctx, s, level) {
    const t = clock();
    const w = 8.5;
    const h = 9;
    // Le manche, derrière.
    ink(ctx, 2.6);
    ctx.beginPath();
    ctx.moveTo(-w + 1, -h + 2);
    ctx.lineTo(-w - 6, -h - 1.5);
    ctx.stroke();
    ctx.strokeStyle = s.body;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // La fourchette : elle trempe, remonte, le fil de fromage s'étire.
    const dip = (Math.sin(t * 1.6) + 1) / 2;
    const fx = 3.5;
    const fy = -h - 1 - dip * 7;
    ink(ctx, 1.1);
    ctx.strokeStyle = "#8b939b";
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 6, fy - 11);
    ctx.stroke();
    ctx.strokeStyle = "#3a6ea8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx + 5, fy - 9.5);
    ctx.lineTo(fx + 7.5, fy - 13.5);
    ctx.stroke();
    ink(ctx, 1);
    ctx.fillStyle = "#e9c27a";
    ctx.beginPath();
    ctx.roundRect(fx - 2.4, fy - 2.2, 4.6, 4.2, 1);
    ctx.fill();
    ctx.stroke();
    if (dip > 0.15 && level > 0.1) {
      ctx.strokeStyle = s.top;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(fx, fy + 2);
      ctx.quadraticCurveTo(fx + 0.8, (fy + 2 - h + 1) / 2 + 2, fx - 0.6, -h + 1);
      ctx.stroke();
    }
    // Le fromage, puis le caquelon par-devant.
    const top = -h + 1.6 - 1.4 * level;
    ink(ctx);
    ctx.fillStyle = s.top;
    ctx.beginPath();
    ctx.ellipse(0, top + 1, w - 0.6, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff3b8";
    const bub = Math.floor(t * 3) % 3;
    ctx.beginPath();
    ctx.arc(-3 + bub * 2.6, top + 0.6, 0.9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-w, -h + 2);
    ctx.quadraticCurveTo(-w - 1.2, -1.5, -w + 2.4, 0);
    ctx.lineTo(w - 2.4, 0);
    ctx.quadraticCurveTo(w + 1.2, -1.5, w, -h + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff4e8";
    for (const [x, y] of [[-5, -4.5], [-1, -2.6], [3, -5], [5.6, -2.4], [-3.4, -1.4], [1.4, -6.4]]) {
      ctx.beginPath();
      ctx.arc(x, y, 0.85, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 255, 255, .5)";
    ctx.fillRect(-w + 1.6, -h + 3, 1.2, 4);
    if (level > 0.1) steam(ctx, -2, top - 2, 2, 5);
  }

  // La raclette : deux patates en robe des champs, le fromage fondu drapé dessus qui coule, un cornichon.
  function raclette(ctx, s, level) {
    const t = clock();
    plate(ctx, 11);
    const k = Math.max(0.3, level);
    ink(ctx);
    ctx.fillStyle = "#b9824a";
    for (const [x, y, r] of [[-4, -4.4, 3.4], [2.6, -4.8, 3.6]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * k + 1, r * 0.85 * k + 0.8, 0.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    // Le fromage : une nappe, et une goutte qui s'allonge puis tombe.
    if (level > 0.1) {
      ctx.fillStyle = s.top;
      ctx.beginPath();
      ctx.moveTo(-7, -6);
      ctx.quadraticCurveTo(-1, -10.5 * k, 6, -7.4);
      ctx.quadraticCurveTo(6.4, -4.6, 4.8, -3.4);
      ctx.quadraticCurveTo(1, -5.6, -2.4, -3.6);
      ctx.quadraticCurveTo(-5.6, -4.2, -7, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const drop = (t * 0.7) % 1;
      ctx.fillStyle = s.top;
      ctx.beginPath();
      ctx.ellipse(4.6, -3.4 + drop * 2.2, 0.9, 0.6 + drop * 1.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#fff6c8";
      ctx.fillRect(-3, -8, 2.4, 0.9);
    }
    // Le cornichon, et une tranche de jambon cru.
    ctx.fillStyle = "#6f8f2e";
    ctx.beginPath();
    ctx.ellipse(-8.2, -2.6, 2.4, 1.1, -0.3, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#d8737a";
    ctx.beginPath();
    ctx.ellipse(8, -2.4, 2.6, 1.2, 0.25, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (level > 0.1) steam(ctx, -1, -11, 2, 5);
  }

  // La tartiflette : le plat ovale en terre cuite, la croûte dorée gratinée, la croûte du reblochon, les lardons.
  function tartiflette(ctx, s, level) {
    const w = 10;
    ink(ctx);
    // Les oreilles du plat.
    ctx.fillStyle = s.body;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (w + 1.2), -5, 2.4, 1.4, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    const top = -7 - 0.8 * level;
    ctx.fillStyle = s.top;
    ctx.beginPath();
    ctx.ellipse(0, top + 1, w - 0.8, 2.8 + level, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (level > 0.15) {
      // Les taches brunes du gratin et la croûte orangée du reblochon.
      ctx.fillStyle = "#c97a2a";
      for (const [x, y] of [[-5, 0.4], [-1, -0.6], [3.5, 0.6], [6, -0.4]]) {
        ctx.beginPath();
        ctx.ellipse(x, top + 1 + y, 1.5, 0.7, 0.3, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "#e89a46";
      ctx.beginPath();
      ctx.ellipse(1.6, top + 0.4, 3.4, 1.2, -0.1, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = "#c5404a";
      for (const [x, y] of [[-6.4, 1.6], [4.6, 2], [-2.6, 2.2]]) ctx.fillRect(x, top + y, 1.7, 1.2);
    }
    ink(ctx);
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-w, top + 1);
    ctx.quadraticCurveTo(-w, -0.6, -w + 3, 0);
    ctx.lineTo(w - 3, 0);
    ctx.quadraticCurveTo(w, -0.6, w, top + 1);
    ctx.quadraticCurveTo(0, top + 4.4, -w, top + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 220, 180, .55)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-w + 2, -3);
    ctx.quadraticCurveTo(0, -1.6, w - 2, -3);
    ctx.stroke();
    if (level > 0.1) steam(ctx, 0, top - 3, 3, 4.5);
  }

  // La croûte au fromage : la tranche de pain grillé, le jambon, le fromage fondu qui déborde, l'œuf au plat dessus.
  function croute(ctx, s, level) {
    plate(ctx, 10.5);
    const k = Math.max(0.35, level);
    ink(ctx);
    ctx.fillStyle = "#c98a3e";
    ctx.beginPath();
    ctx.roundRect(-7.5 * k, -6.6, 15 * k, 4.4, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e7a5a0";
    ctx.beginPath();
    ctx.roundRect(-6.6 * k, -8.2, 13.2 * k, 2, 1);
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ink(ctx);
    ctx.fillStyle = s.top;
    ctx.beginPath();
    ctx.moveTo(-7.4 * k, -8);
    ctx.quadraticCurveTo(0, -10.6, 7.4 * k, -8);
    ctx.lineTo(7.8 * k, -5.4);
    ctx.quadraticCurveTo(6 * k, -6.6, 4.8 * k, -5);
    ctx.quadraticCurveTo(0, -7.4, -5 * k, -5.6);
    ctx.lineTo(-7.8 * k, -5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (level > 0.3) {
      ctx.fillStyle = "#fbf8ef";
      ctx.beginPath();
      ctx.ellipse(0.6, -10, 4.2, 1.8, 0, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#ffb51e";
      ctx.beginPath();
      ctx.arc(0.9, -10.6, 1.6, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    if (level > 0.1) steam(ctx, -3, -12, 2, 5);
  }

  // La part de tarte aux myrtilles : la pâte dorée, le bleu profond des myrtilles, une feuille de menthe.
  function tarte(ctx, s, level) {
    plate(ctx, 10);
    const k = Math.max(0.35, level);
    ink(ctx);
    ctx.fillStyle = "#d9a356";
    ctx.beginPath();
    ctx.moveTo(-8 * k, -2.4);
    ctx.lineTo(8 * k, -2.4);
    ctx.lineTo(8 * k, -5.6);
    ctx.lineTo(-7 * k, -7.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = s.top;
    ctx.beginPath();
    ctx.moveTo(-7 * k, -7.4);
    ctx.lineTo(8 * k, -5.6);
    ctx.lineTo(7 * k, -8.6);
    ctx.lineTo(-5.4 * k, -9.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#7d5ac8";
    for (const [x, y] of [[-3.6, -8.3], [0, -8], [3.6, -7.6], [-1.8, -7.2], [1.8, -6.8], [5.4, -6.8]]) {
      if (Math.abs(x) > 8 * k) continue;
      ctx.beginPath();
      ctx.arc(x, y, 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#4f9a4a";
    ctx.beginPath();
    ctx.ellipse(1, -10.4, 1.8, 0.8, -0.5, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Le gros bol à chocolat : rouge, un flocon blanc dessus, la chantilly, deux guimauves, un peu de cannelle.
  function bol(ctx, s, level, handle = 1) {
    const h = 11;
    const w = 6.6;
    ink(ctx, 2.2);
    ctx.beginPath();
    ctx.ellipse(handle * (w + 1.6), -h / 2, 2.6, 3.2, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = s.body;
    ctx.lineWidth = 1;
    ctx.stroke();
    ink(ctx);
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-w, -h);
    ctx.lineTo(w, -h);
    ctx.quadraticCurveTo(w, -1, w - 2, 0);
    ctx.lineTo(-w + 2, 0);
    ctx.quadraticCurveTo(-w, -1, -w, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Le flocon.
    ctx.strokeStyle = "#fff6ee";
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 2.6, -5.4 + Math.sin(a) * 2.6);
      ctx.lineTo(-Math.cos(a) * 2.6, -5.4 - Math.sin(a) * 2.6);
      ctx.stroke();
    }
    // Le chocolat, la chantilly en dôme qui baisse, les guimauves.
    ink(ctx);
    ctx.fillStyle = "#6b3a1e";
    ctx.beginPath();
    ctx.ellipse(0, -h, w, 1.7, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (level > 0.2) {
      const cream = 2.2 + 3.6 * level;
      ctx.fillStyle = "#fbf6ec";
      ctx.beginPath();
      ctx.moveTo(-w + 0.6, -h);
      ctx.quadraticCurveTo(-w + 1, -h - cream, -1.2, -h - cream - 0.8);
      ctx.quadraticCurveTo(1.6, -h - cream - 2.4, 2, -h - cream);
      ctx.quadraticCurveTo(w - 0.6, -h - cream + 0.6, w - 0.6, -h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#b5652c";
      for (const [x, y] of [[-2.2, 1], [0.6, 2], [2.4, 0.6]]) ctx.fillRect(x, -h - cream + y, 0.9, 0.9);
      ctx.fillStyle = "#ffd6e2";
      ctx.lineWidth = 0.9;
      for (const [x, y] of [[-3.8, -h - 1.2], [3.6, -h - 1.6]]) {
        ctx.beginPath();
        ctx.roundRect(x - 1.4, y - 1.2, 2.8, 2.4, 0.8);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(255, 255, 255, .45)";
    ctx.fillRect(-w + 1.4, -h + 2, 1.2, 6);
    if (level > 0.1) steam(ctx, 0, -h - 4 - 3 * level, 2, 5);
  }

  // La chope de verre du vin chaud : le vin rouge sombre, la rondelle d'orange au bord, le bâton de cannelle, la badiane.
  function chope(ctx, s, level, handle = 1) {
    const h = 13;
    const w = 5.4;
    ink(ctx, 2);
    ctx.beginPath();
    ctx.moveTo(handle * w, -h + 3);
    ctx.quadraticCurveTo(handle * (w + 5), -h / 2, handle * w, -3);
    ctx.stroke();
    // La cannelle, derrière.
    ink(ctx, 1);
    ctx.fillStyle = "#9a5228";
    ctx.save();
    ctx.translate(-1.6, -h - 2);
    ctx.rotate(-0.35);
    ctx.fillRect(-0.9, -5, 1.8, 10);
    ctx.strokeRect(-0.9, -5, 1.8, 10);
    ctx.restore();
    ink(ctx);
    ctx.fillStyle = "rgba(228, 238, 245, .55)";
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h, 1.6);
    ctx.fill();
    const fill = (h - 2.4) * Math.max(0.1, level);
    ctx.fillStyle = s.body;
    ctx.fillRect(-w + 1, -1.4 - fill, w * 2 - 2, fill);
    ctx.fillStyle = "rgba(255, 180, 160, .35)";
    ctx.fillRect(-w + 1, -1.4 - fill, w * 2 - 2, 1.1);
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h, 1.6);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .6)";
    ctx.fillRect(-w + 1.3, -h + 1.6, 1, h - 4);
    // La rondelle d'orange, fendue sur le bord.
    ctx.save();
    ctx.translate(w - 0.4, -h + 0.6);
    ink(ctx, 1);
    ctx.fillStyle = "#ff9b2e";
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffd48a";
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#ff9b2e";
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(i * TAU / 8) * 2.2, Math.sin(i * TAU / 8) * 2.2);
      ctx.stroke();
    }
    ctx.restore();
    // L'étoile de badiane qui flotte.
    if (level > 0.25) {
      ctx.fillStyle = "#6a3418";
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        const r = i % 2 ? 0.8 : 2;
        ctx.lineTo(-2 + Math.cos(a) * r, -1.4 - fill + Math.sin(a) * r * 0.5);
      }
      ctx.closePath();
      ctx.fill();
    }
    if (level > 0.1) steam(ctx, -1, -h - 3, 2, 4);
  }

  // Le génépi : un petit verre à pied, une liqueur jaune-vert pâle, un brin de génépi.
  function genepi(ctx, s, level) {
    const t = clock();
    ink(ctx, 1.4);
    // Le pied et la tige.
    ctx.fillStyle = "#e6eef2";
    ctx.beginPath();
    ctx.ellipse(0, -0.6, 3.6, 1, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, -5.4);
    ctx.stroke();
    // La coupe : un cône étroit.
    const top = -13;
    ctx.fillStyle = "rgba(230, 240, 246, .6)";
    ctx.beginPath();
    ctx.moveTo(-3.8, top);
    ctx.lineTo(3.8, top);
    ctx.lineTo(0.9, -5.4);
    ctx.lineTo(-0.9, -5.4);
    ctx.closePath();
    ctx.fill();
    const fill = 6.6 * Math.max(0.1, level);
    const k = fill / 7.6;
    const lean = Math.sin(t * 2.4) * 0.3;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-0.9, -5.4);
    ctx.lineTo(0.9, -5.4);
    ctx.lineTo(0.9 + 2.9 * k, -5.4 - fill + lean);
    ctx.lineTo(-0.9 - 2.9 * k, -5.4 - fill - lean);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 1.4);
    ctx.beginPath();
    ctx.moveTo(-3.8, top);
    ctx.lineTo(3.8, top);
    ctx.lineTo(0.9, -5.4);
    ctx.lineTo(-0.9, -5.4);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 255, 255, .7)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-2.6, top + 1.4);
    ctx.lineTo(-1, -7);
    ctx.stroke();
    // Le brin, qui dépasse.
    ctx.strokeStyle = "#7c9a52";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1.6, top + 2);
    ctx.quadraticCurveTo(3.4, top - 2, 3, top - 5);
    ctx.stroke();
    ctx.fillStyle = "#c8d68a";
    for (const [x, y] of [[3.4, top - 2.4], [2.6, top - 4.4], [3.6, top - 5.4]]) {
      ctx.beginPath();
      ctx.arc(x, y, 0.8, 0, TAU);
      ctx.fill();
    }
  }

  Art.defineDrinks({
    fondue: { glass: "fondue", body: "#d8342c", top: "#f3cf5a" },
    raclette: { glass: "raclette", top: "#f6c548" },
    tartiflette: { glass: "tartiflette", body: "#b4572e", top: "#f0c25c" },
    croute: { glass: "croute", top: "#f5c64e" },
    "tarte-myrtilles": { glass: "tarte", top: "#3b2f7a" },
    "chocolat-chalet": { glass: "bol", body: "#c2342e" },
    "vin-chaud": { glass: "chope", body: "#7a1426" },
    genepi: { glass: "genepi", body: "#d9e07a" },
  }, { fondue, raclette, tartiflette, croute, tarte, bol, chope, genepi });
})();
