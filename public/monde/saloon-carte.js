/* Kafmonde — la carte du saloon d'Armadillo, dessinée comme le saloon : gros traits sombres, aplats, pas de verre fin.
   Le whisky dans son petit verre épais, le bourbon dans un gobelet large, le rhum dans sa fiole bouchée, le moonshine
   dans sa cruche de grès marquée XXX, la bière tiède dans sa chope de verre, la salsepareille dans sa bouteille brune,
   le café dans une tasse en fer émaillé bleu, le ragoût dans son écuelle, les haricots dans leur boîte ouverte
   (art.js, drawDrink : le pied en (0, 0), level = ce qu'il en reste).
   Firefox : ni dégradé ni shadowBlur, des aplats et des traits. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  if (!Art?.defineDrinks) return;
  const LINE = "#1f1226";
  const WIDTH = 1.5;
  const SHINE = "rgba(255, 255, 255, .55)";
  const clock = () => performance.now() / 1000;
  const TAU = Math.PI * 2;

  function ink(ctx, width = WIDTH) {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = width;
  }
  function steam(ctx, x, y, n = 2) {
    if (window.WorldArt?.measuring?.()) return; // la vapeur ne compte pas dans la prise (art.js, gripOf)
    const t = clock();
    ctx.strokeStyle = "rgba(255, 255, 255, .75)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < n; i += 1) {
      const sx = x + (i - (n - 1) / 2) * 4;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.quadraticCurveTo(sx + Math.sin(t * 2 + i * 2) * 2.6, y - 3.5, sx, y - 7);
      ctx.stroke();
    }
  }
  // L'ombre du côté droit, en aplat, dans la forme en cours (le chemin déjà tracé) : x0 et plus à droite.
  function side(ctx, x0, y0 = -40, y1 = 4) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(31, 18, 38, .2)";
    ctx.fillRect(x0, y0, 20, y1 - y0);
    ctx.restore();
  }
  // Un trait de lumière sur le côté gauche.
  function shine(ctx, x, y1, y2) {
    ctx.strokeStyle = SHINE;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
  }

  // Le petit verre à whisky : un cul de verre très épais, de l'ambre vif au-dessus.
  function shot(ctx, s, level) {
    const h = 11;
    ctx.fillStyle = "#e9dfca";
    ctx.beginPath();
    ctx.moveTo(-5.2, -h);
    ctx.lineTo(5.2, -h);
    ctx.lineTo(4.4, 0);
    ctx.lineTo(-4.4, 0);
    ctx.closePath();
    ctx.fill();
    const fill = (h - 3.4) * Math.max(0.1, level);
    const lean = Math.sin(clock() * 2.2) * 0.35;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-4.2, -3);
    ctx.lineTo(4.2, -3);
    ctx.lineTo(4.2 + 0.1 * fill, -3 - fill + lean);
    ctx.lineTo(-4.2 - 0.1 * fill, -3 - fill - lean);
    ctx.closePath();
    ctx.fill();
    // Un glaçon qui flotte, et le dessus de l'ambre plus clair.
    if (level > 0.3) {
      ctx.fillStyle = "rgba(255, 255, 255, .6)";
      ctx.strokeStyle = "rgba(255, 255, 255, .9)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.roundRect(-1.4, Math.max(-h + 1.2, -3.4 - fill), 3.2, 3, 0.6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255, 230, 160, .5)";
    ctx.fillRect(-4, -3.6 - fill + 0.6, 8, 0.8);
    ctx.beginPath();
    ctx.moveTo(-5.2, -h);
    ctx.lineTo(5.2, -h);
    ctx.lineTo(4.4, 0);
    ctx.lineTo(-4.4, 0);
    ctx.closePath();
    side(ctx, 2);
    ink(ctx);
    ctx.stroke();
    ctx.strokeStyle = "rgba(31, 18, 38, .35)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4.1, -3);
    ctx.lineTo(4.1, -3);
    ctx.stroke();
    shine(ctx, -2.8, -h + 2, -4);
  }

  // Le gobelet large du bourbon : bas, carré, facetté, un ambre sombre.
  function tumbler(ctx, s, level) {
    const h = 10;
    const w = 7;
    ctx.fillStyle = "#e9dfca";
    ctx.fillRect(-w, -h, w * 2, h);
    const fill = (h - 2.6) * Math.max(0.1, level);
    ctx.fillStyle = s.body;
    ctx.fillRect(-w + 0.6, -2.6 - fill, w * 2 - 1.2, fill);
    if (level > 0.25) {
      ctx.fillStyle = "rgba(255, 255, 255, .5)";
      ctx.strokeStyle = "rgba(255, 255, 255, .9)";
      ctx.lineWidth = 0.6;
      for (const [x, y] of [[-4.2, 0], [0.6, 0.9]]) {
        ctx.beginPath();
        ctx.roundRect(x, Math.max(-h + 1 + y, -2.6 - fill + y - 1.2), 3.4, 3.2, 0.6);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h, 1.2);
    side(ctx, 3.4);
    ink(ctx);
    ctx.stroke();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(31, 18, 38, .55)";
    for (const x of [-2.4, 2.4]) {
      ctx.beginPath();
      ctx.moveTo(x, -h + 0.8);
      ctx.lineTo(x, -0.8);
      ctx.stroke();
    }
    shine(ctx, -5, -h + 2, -3.4);
  }

  // Une bouteille : le corps, le col, le bouchon, l'étiquette.
  function bottle(ctx, { glass, label, mark, cork = "#b78a52", w = 5.2, h = 15, neck = 2.2, neckH = 6 }) {
    ink(ctx);
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-neck, -h - neckH);
    ctx.lineTo(neck, -h - neckH);
    ctx.lineTo(neck, -h);
    ctx.quadraticCurveTo(w, -h + 0.5, w, -h + 3.5);
    ctx.lineTo(w, -1);
    ctx.quadraticCurveTo(w, 0, w - 1, 0);
    ctx.lineTo(-w + 1, 0);
    ctx.quadraticCurveTo(-w, 0, -w, -1);
    ctx.lineTo(-w, -h + 3.5);
    ctx.quadraticCurveTo(-w, -h + 0.5, -neck, -h);
    ctx.closePath();
    ctx.fill();
    side(ctx, w * 0.35);
    ctx.stroke();
    ctx.fillStyle = cork;
    ctx.beginPath();
    ctx.roundRect(-neck - 0.3, -h - neckH - 2.4, neck * 2 + 0.6, 3, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = label;
    ctx.fillRect(-w + 0.8, -h + 5.5, w * 2 - 1.6, 6);
    ctx.lineWidth = 1;
    ctx.strokeRect(-w + 0.8, -h + 5.5, w * 2 - 1.6, 6);
    ctx.fillStyle = LINE;
    ctx.font = "bold 5px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(mark, 0, -h + 8.7);
    ctx.fillStyle = "rgba(31, 18, 38, .45)";
    ctx.fillRect(-w + 1.6, -h + 6.3, w * 2 - 3.2, 0.5);
    ctx.fillRect(-w + 1.6, -h + 10.2, w * 2 - 3.2, 0.5);
    shine(ctx, -w + 1.6, -h + 1.8, -h + 4.6);
  }
  // La fiole de rhum, trapue, verre presque noir.
  function flask(ctx, s) {
    bottle(ctx, { glass: s.body, label: "#e8d9b0", mark: "R", w: 5.6, h: 12, neck: 2, neckH: 4 });
  }
  // La salsepareille, haute bouteille de verre brun.
  function soda(ctx, s) {
    bottle(ctx, { glass: s.body, label: "#d9463a", mark: "S", cork: "#c9cdd1", w: 4.4, h: 15, neck: 1.9, neckH: 7 });
  }

  // La cruche de moonshine : grès clair, épaules brunes, anse, trois croix.
  function jug(ctx, s) {
    ink(ctx);
    ctx.beginPath();
    ctx.moveTo(4, -15.5);
    ctx.quadraticCurveTo(10, -15, 6.5, -9.5);
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ink(ctx);
    ctx.fillStyle = s.body;
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-2.2, -18);
      ctx.lineTo(2.2, -18);
      ctx.quadraticCurveTo(2.4, -15, 6.6, -12.5);
      ctx.lineTo(6.8, -1);
      ctx.quadraticCurveTo(6.8, 0, 5.6, 0);
      ctx.lineTo(-5.6, 0);
      ctx.quadraticCurveTo(-6.8, 0, -6.8, -1);
      ctx.lineTo(-6.6, -12.5);
      ctx.quadraticCurveTo(-2.4, -15, -2.2, -18);
      ctx.closePath();
    };
    body();
    ctx.fill();
    // Les épaules et le col, trempés dans le brun.
    ctx.save();
    ctx.clip();
    // Le brun qui a coulé en vagues sur le grès.
    ctx.fillStyle = s.top;
    ctx.beginPath();
    ctx.moveTo(-8, -19);
    ctx.lineTo(8, -19);
    ctx.lineTo(8, -10.6);
    for (let x = 6; x >= -8; x -= 2) ctx.quadraticCurveTo(x + 1, x % 4 ? -8.8 : -11, x, -10.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(31, 18, 38, .2)";
    ctx.fillRect(3, -20, 6, 21);
    ctx.restore();
    body();
    ctx.stroke();
    ctx.fillStyle = "#b78a52";
    ctx.beginPath();
    ctx.roundRect(-2.4, -20.4, 4.8, 3, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = LINE;
    ctx.font = "bold 5.6px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("XXX", 0, -5.2);
  }

  // La chope de bière : verre épais, ambre pâle, une mousse maigre (elle est tiède), une grosse anse.
  function stein(ctx, s, level, handle = 1) {
    const h = 14;
    const w = 5.6;
    ink(ctx, 2.2);
    ctx.beginPath();
    ctx.moveTo(handle * w, -h + 2.5);
    ctx.quadraticCurveTo(handle * (w + 6), -h / 2, handle * w, -2.8);
    ctx.stroke();
    ctx.fillStyle = "#e9dfca";
    ctx.fillRect(-w, -h, w * 2, h);
    const fill = (h - 2.4) * Math.max(0.08, level);
    ctx.fillStyle = s.body;
    ctx.fillRect(-w + 0.6, -2 - fill, w * 2 - 1.2, fill);
    if (level > 0.15) {
      ctx.fillStyle = s.top;
      ctx.beginPath();
      ctx.roundRect(-w - 0.5, -3.2 - fill, w * 2 + 1, 2.8, 1.4);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 250, 235, .55)";
    ctx.fillRect(-w + 0.6, -2.2, w * 2 - 1.2, 1.6);
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h, 1.2);
    side(ctx, 2.6);
    ink(ctx);
    ctx.stroke();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(31, 18, 38, .4)";
    for (const x of [-1.9, 1.9]) {
      ctx.beginPath();
      ctx.moveTo(x, -h + 4);
      ctx.lineTo(x, -2.4);
      ctx.stroke();
    }
    shine(ctx, -3.7, -h + 4, -3.4);
  }

  // La tasse de fer émaillé, bleue et mouchetée, le bord en fer ; le café fume.
  function enamel(ctx, s, level, handle = 1) {
    const h = 11;
    const w = 5.6;
    ink(ctx, 2);
    ctx.beginPath();
    ctx.moveTo(handle * w, -h + 2.5);
    ctx.quadraticCurveTo(handle * (w + 5), -h / 2, handle * w, -2.5);
    ctx.stroke();
    ink(ctx);
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.roundRect(-w, -h, w * 2, h, 1.4);
    ctx.fill();
    side(ctx, 2.4);
    ctx.stroke();
    ctx.fillStyle = "#e6eef2";
    for (const [x, y] of [[-3.2, -7.5], [1.4, -8.6], [3.4, -4.4], [-1, -3.6], [-3.8, -2.2], [1.8, -2]]) ctx.fillRect(x, y, 1, 1);
    ctx.fillStyle = s.rim;
    ctx.fillRect(-w - 0.4, -h - 0.9, w * 2 + 0.8, 2);
    ctx.lineWidth = 1;
    ctx.strokeRect(-w - 0.4, -h - 0.9, w * 2 + 0.8, 2);
    if (level > 0.1) steam(ctx, 0, -h - 2.6);
  }

  // L'écuelle du ragoût : fer émaillé blanc, le ragoût en dôme, patates et carottes, une cuillère qui dépasse.
  function stew(ctx, s, level) {
    ink(ctx, 1.8);
    ctx.strokeStyle = "#7f868c";
    ctx.beginPath();
    ctx.moveTo(4, -9);
    ctx.lineTo(10.5, -16.5);
    ctx.stroke();
    ink(ctx);
    const top = -7 - 3.2 * level;
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.moveTo(-9, -7);
    ctx.quadraticCurveTo(0, top * 1.55, 9, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (level > 0.15) {
      const bits = [[-5, -8.6, "#e6b65a"], [-1, -10.6, "#d9702c"], [3.2, -9.2, "#e6b65a"], [0.8, -8, "#8a4a26"]];
      for (const [x, y, col] of bits.slice(0, Math.ceil(bits.length * level))) {
        ctx.fillStyle = col;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    ink(ctx);
    ctx.fillStyle = "#e6eef2";
    ctx.beginPath();
    ctx.moveTo(-10.5, -7);
    ctx.lineTo(10.5, -7);
    ctx.quadraticCurveTo(9.5, -1, 5.5, 0);
    ctx.lineTo(-5.5, 0);
    ctx.quadraticCurveTo(-9.5, -1, -10.5, -7);
    ctx.closePath();
    ctx.fill();
    side(ctx, 4.5);
    ctx.stroke();
    ctx.fillStyle = "#2f5f8f";
    ctx.fillRect(-10.2, -7.4, 20.4, 1.5);
    if (level > 0.1) steam(ctx, -3, top - 3);
  }

  // La boîte de haricots : le couvercle encore accroché, relevé, les haricots rouges, la cuillère plantée, l'étiquette.
  function beans(ctx, s, level) {
    const h = 13;
    const w = 6.2;
    ink(ctx, 1.8);
    ctx.strokeStyle = "#7f868c";
    ctx.beginPath();
    ctx.moveTo(1.5, -h);
    ctx.lineTo(-3, -h - 8);
    ctx.stroke();
    // Le couvercle relevé, derrière.
    ink(ctx);
    ctx.fillStyle = "#b9c0c6";
    ctx.beginPath();
    ctx.ellipse(w - 0.6, -h - 4, 2.1, 4.8, 0.22, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.ellipse(0, -h - 0.2, w, 1.9 + 1.2 * level, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = s.bits;
    for (let i = 0; i < Math.ceil(4 * level); i += 1) {
      ctx.beginPath();
      ctx.ellipse(-3.6 + i * 2.4, -h - 0.4 - (i % 2) * 0.8, 1.1, 0.8, 0.3, 0, TAU);
      ctx.fill();
    }
    ink(ctx);
    ctx.fillStyle = "#b9c0c6";
    ctx.beginPath();
    ctx.moveTo(-w, -h);
    ctx.lineTo(w, -h);
    ctx.lineTo(w, -1);
    ctx.quadraticCurveTo(0, 1.2, -w, -1);
    ctx.closePath();
    ctx.fill();
    side(ctx, 2.8);
    ctx.stroke();
    ctx.strokeStyle = "rgba(31, 18, 38, .35)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-w + 0.5, -h + 1.4);
    ctx.lineTo(w - 0.5, -h + 1.4);
    ctx.stroke();
    ctx.fillStyle = s.label;
    ctx.fillRect(-w + 0.7, -h + 2.6, w * 2 - 1.4, 7.4);
    ctx.lineWidth = 1;
    ctx.strokeRect(-w + 0.7, -h + 2.6, w * 2 - 1.4, 7.4);
    ctx.fillStyle = "#f4e6c0";
    ctx.beginPath();
    ctx.ellipse(0, -h + 6.3, 2.9, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = s.body;
    ctx.beginPath();
    ctx.ellipse(0, -h + 6.3, 1.5, 1, 0.3, 0, TAU);
    ctx.fill();
  }

  Art.defineDrinks({
    whisky: { glass: "shot", body: "#d98a22" },
    bourbon: { glass: "tumbler", body: "#8c4a18" },
    rhum: { glass: "flask", body: "#3a2016" },
    moonshine: { glass: "jug", body: "#e8dcc0", top: "#7a4a24" },
    "biere-tiede": { glass: "stein", body: "#d9a441", top: "#f4ead0" },
    salsepareille: { glass: "soda", body: "#6b3a1c" },
    ragout: { glass: "stew", body: "#6e3a1c" },
    haricots: { glass: "beans", body: "#8e2f1e", bits: "#c8583a", label: "#c8392c" },
  }, { shot, tumbler, flask, soda, jug, stein, enamel, stew, beans });

  // Le café du Far West : au saloon et dans les rues d'Armadillo, pas la jolie tasse du Kafé.
  const WEST = new Set(["saloon", "armaville", "armadillo", "armagare", "erg", "sherif"]);
  const TIN_CUP = { glass: "enamel", body: "#3f6f9f", rim: "#c9cdd1" };
  Art.localDrinks((item) => (item === "cafe" && WEST.has(Art.place?.()) ? TIN_CUP : null));
})();
