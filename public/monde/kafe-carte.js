/* Kafmonde — la carte du Kafé Chez Kaf, dessinée : les boissons de la machine (trois cappuccinos, le chocolat chaud,
   le macchiato caramel, le thé à la cannelle ; à Noël, le chocolat de Noël, et le vin chaud de chalet-carte.js) et les pâtisseries de la vitrine (croissant, cookie, muffin, fraisier,
   fondant au chocolat). Tout se prend sur place et se tient en main comme un verre (art.js, drawDrink) : le pied en
   (0, 0), level = ce qu'il en reste (de 1 à 0,1 en quatre minutes).
   Ça vit : les boissons fument, la mousse frémit et le dessin de lait tangue, la chantilly tremble et les guimauves
   flottent, le caramel coule le long du verre, l'étoile de badiane tourne sur le thé ; les pâtisseries s'entament
   bouchée après bouchée en semant des miettes, le croissant fume encore, le sucre du muffin scintille, la fraise
   brille, le cœur du fondant coule de plus en plus.
   Firefox : ni dégradé ni shadowBlur, des aplats et des traits. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  if (!Art?.defineDrinks) return;
  const TAU = Math.PI * 2;
  const LINE = "#1f1226";
  const GLASS = "rgba(220, 235, 255, .3)";
  const clock = () => performance.now() / 1000;

  function ell(ctx, x, y, rx, ry, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  }
  function paint(ctx, fill, width = 1.2) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = width;
    ctx.strokeStyle = LINE;
    ctx.stroke();
  }
  // De la vapeur qui ondule (moins quand il n'en reste plus beaucoup).
  function steam(ctx, y, spread, level) {
    if (window.WorldArt?.measuring?.()) return; // la vapeur ne compte pas dans la prise (art.js, gripOf)
    if (level < 0.05) return;
    const t = clock();
    ctx.save();
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, .78)";
    for (let k = 0; k < 3; k += 1) {
      const x0 = (k - 1) * spread;
      const rise = (t * 0.9 + k * 0.37) % 1;
      ctx.globalAlpha = Math.min(1, level * 1.5) * Math.sin(Math.PI * rise);
      ctx.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const yy = y - 1 - i * 1.6 - rise * 3;
        const xx = x0 + Math.sin(t * 4 + i * 0.9 + k * 2) * 1.2;
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // Les bouchées : un rond de moins à chaque fois (cuts, dans l'ordre où l'on mord), selon ce qu'il reste.
  function bite(ctx, level, cuts) {
    const n = Math.min(cuts.length, Math.floor((1 - level) * (cuts.length + 0.4)));
    for (let k = 0; k < n; k += 1) {
      const [x, y, r] = cuts[k];
      ctx.beginPath();
      ctx.rect(-40, -50, 80, 70);
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip("evenodd");
    }
  }
  // Une fois entamé, de temps en temps une miette tombe.
  function crumbs(ctx, x, y, color, level) {
    if (level > 0.97 || level < 0.04) return;
    const t = clock();
    ctx.save();
    ctx.fillStyle = color;
    for (let k = 0; k < 3; k += 1) {
      const p = (t * 0.55 + k * 0.37) % 1;
      if (p > 0.6) continue;
      ctx.globalAlpha = 1 - p / 0.6;
      ctx.fillRect(x + (k - 1) * 2.4 + Math.sin(t * 5 + k) * 0.6, y + p * 22, 1.3, 1.3);
    }
    ctx.restore();
  }
  // Un petit éclat blanc qui s'allume et s'éteint (period secondes, décalé de phase).
  function glint(ctx, x, y, size, period = 2.6, phase = 0) {
    const p = ((clock() + phase) % period) / period;
    if (p > 0.25) return;
    const k = Math.sin((p / 0.25) * Math.PI);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * k})`;
    ctx.lineWidth = 0.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - size * k, y);
    ctx.lineTo(x + size * k, y);
    ctx.moveTo(x, y - size * k);
    ctx.lineTo(x, y + size * k);
    ctx.stroke();
    ctx.restore();
  }
  function plate(ctx) {
    ell(ctx, 0, -1, 9.6, 2.3);
    paint(ctx, "#fbf7ff", 1.3);
    ell(ctx, 0, -1.2, 6.6, 1.3);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "rgba(31, 18, 38, .25)";
    ctx.stroke();
  }
  function heart(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.6, -r * 1.1, 0, -r * 0.35);
    ctx.bezierCurveTo(r * 0.6, -r * 1.1, r * 1.4, -r * 0.1, 0, r * 0.9);
    ctx.closePath();
  }

  // ---------- Les boissons ----------

  // Cappuccino : grande tasse évasée sur sa soucoupe, mousse épaisse, un cœur de lait qui tangue, la garniture
  // du parfum (éclats de pistache, grains de vanille et sa gousse, noisettes concassées et deux noisettes).
  function cappu(ctx, s, level, handle) {
    const t = clock();
    const rim = -10;
    ell(ctx, 0, -1, 9.6, 2.2);
    paint(ctx, "#fdf6ea", 1.4);
    if (s.garnish === "vanille") {
      ctx.save();
      ctx.translate(-5.6, -1.7);
      ctx.rotate(-0.12);
      ell(ctx, 0, 0, 3.4, 0.7);
      paint(ctx, "#4a2a16", 0.8);
      ctx.restore();
    } else if (s.garnish === "noisette") {
      for (const [x, y] of [[-7.2, -1.9], [-5, -1.4]]) {
        ell(ctx, x, y, 1.3, 1.1);
        paint(ctx, "#b06a32", 0.8);
      }
    } else {
      for (const [x, y] of [[-7, -1.6], [-5.4, -1.2], [-6.2, -2.1]]) {
        ctx.fillStyle = "#7cc04a";
        ctx.fillRect(x, y, 1.2, 0.9);
      }
    }
    ell(ctx, handle * 6.9, -6, 2.6, 2.8);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "#fdf6ea";
    ctx.stroke();
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-7, rim);
      ctx.bezierCurveTo(-7, -4, -4, -1.6, 0, -1.6);
      ctx.bezierCurveTo(4, -1.6, 7, -4, 7, rim);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = "#fdf6ea";
    ctx.fill();
    ctx.save();
    body();
    ctx.clip();
    ctx.fillStyle = s.band;
    ctx.fillRect(-8, -6.6, 16, 1.9);
    ctx.restore();
    body();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ell(ctx, 0, rim, 7, 1.9);
    ctx.fillStyle = "#e6d6c0";
    ctx.fill();
    if (level > 0.02) {
      const surface = rim + (1 - level) * 1.8;
      ctx.save();
      ell(ctx, 0, rim, 7, 1.9);
      ctx.clip();
      ell(ctx, 0, surface, 6.4, 1.6);
      ctx.fillStyle = "#f7e8d0";
      ctx.fill();
      // Le cœur de lait, sur la crème brune, qui tangue doucement.
      ctx.save();
      ctx.translate(0, surface);
      ctx.scale(1, 0.3);
      ell(ctx, 0, 0, 4.4, 4.4);
      ctx.fillStyle = "#c08a58";
      ctx.fill();
      ctx.rotate(Math.sin(t * 0.7) * 0.35);
      heart(ctx, 3);
      ctx.fillStyle = "#fff8ec";
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = s.bits;
      for (const [x, y] of [[-4.6, -0.5], [3.8, -0.2], [-2.2, 0.7], [4.9, 0.6], [1.6, -0.8]]) ctx.fillRect(x, surface + y, s.garnish === "vanille" ? 0.6 : 1, s.garnish === "vanille" ? 0.6 : 0.8);
      // Des bulles de mousse qui crèvent.
      ctx.fillStyle = "rgba(255, 255, 255, .9)";
      for (let k = 0; k < 3; k += 1) {
        const p = (t * 0.5 + k * 0.33) % 1;
        if (p < 0.7) ctx.fillRect(-4 + k * 3.6, surface - 0.5 + (k % 2) * 0.8, 0.9 * (1 - p), 0.9 * (1 - p));
      }
      ctx.restore();
    }
    ell(ctx, 0, rim, 7, 1.9);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .75)";
    ctx.fillRect(-5.2, rim + 2.4, 1.2, 3.8);
    steam(ctx, rim - 1.5, 2.6, level);
  }

  // Un flocon blanc à six branches (le mug du chocolat de Noël).
  function flake(ctx, r) {
    ctx.save();
    ctx.strokeStyle = "#fff4ea";
    ctx.lineCap = "round";
    ctx.lineWidth = 0.75;
    for (let k = 0; k < 6; k += 1) {
      ctx.rotate(TAU / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.28, -r * 0.8);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.28, -r * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Le sucre d'orge : une crosse rayée rouge et blanc, plantée de biais, qui oscille avec la chantilly.
  function cane(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.38 + Math.sin(t * 1.4) * 0.04);
    ctx.scale(0.8, 0.8);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(0, -6);
      ctx.arc(2.2, -6, 2.2, Math.PI, 0);
      ctx.lineTo(4.4, -4.6);
    };
    path();
    ctx.lineCap = "round";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    path();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fff8f2";
    ctx.stroke();
    path();
    ctx.lineCap = "butt";
    ctx.setLineDash([1, 1.3]);
    ctx.strokeStyle = "#d8264a";
    ctx.stroke();
    ctx.restore();
  }

  // Chocolat chaud : un mug rouge à cœur blanc, une tour de chantilly qui tremble (et fond à mesure), un filet de
  // chocolat, deux guimauves qui flottent.
  function choco(ctx, s, level, handle) {
    const t = clock();
    const w = 6;
    const top = -12;
    ell(ctx, handle * (w + 1.9), -6.5, 2.8, 3.4);
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = s.body;
    ctx.stroke();
    Art.roundRect(ctx, -w, top, w * 2, -top, 2.2);
    paint(ctx, s.body, 1.5);
    ctx.save();
    ctx.translate(0, -5.6);
    if (s.noel) flake(ctx, 2.6);
    else {
      heart(ctx, 2.2);
      ctx.fillStyle = "#fff4ea";
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.fillRect(-w + 1.3, top + 2, 1.2, 7);
    ell(ctx, 0, top, w, 1.6);
    paint(ctx, "#5a2a14", 1.3);
    if (level > 0.02) {
      const k = 0.35 + 0.65 * level;
      ctx.save();
      ctx.translate(0, top);
      ctx.scale(1 + Math.sin(t * 3.1) * 0.03, 1 + Math.sin(t * 3.1 + 1) * 0.06);
      for (const [x, y, rx, ry] of [[0, -1.3, 5.6, 2.3], [0.6, -3.6, 4.2, 2.1], [1.1, -5.7, 2.7, 1.8]]) {
        ell(ctx, x, y * k, rx, ry * Math.max(0.5, k));
        paint(ctx, "#fffaf2", 1);
      }
      // La pointe de la chantilly.
      ctx.beginPath();
      ctx.moveTo(0.2, -6.6 * k);
      ctx.quadraticCurveTo(1.6, -9.2 * k, 3.2, -8.4 * k);
      ctx.quadraticCurveTo(2.4, -7.2 * k, 2.4, -6.2 * k);
      paint(ctx, "#fffaf2", 1);
      ctx.beginPath();
      ctx.moveTo(-4.6, -1.8 * k);
      for (let i = 0; i <= 6; i += 1) ctx.lineTo(-4.6 + i * 1.5, (i % 2 ? -3.9 : -1.4) * k);
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = "#6a3218";
      ctx.stroke();
      // Noël : des vermicelles rouges et verts sur la chantilly, et le sucre d'orge planté dedans.
      if (s.noel) {
        for (const [x, y, rot, color] of [[-3.4, -2.6, 0.6, "#d8264a"], [-1.2, -4.4, -0.4, "#2fa35e"], [1.8, -3, 1.1, "#d8264a"], [3.6, -1.9, -0.9, "#2fa35e"], [0.4, -6.1, 0.2, "#d8264a"], [-2.2, -1.2, -1.2, "#ffd23e"]]) {
          ctx.save();
          ctx.translate(x, y * k);
          ctx.rotate(rot);
          ctx.fillStyle = color;
          ctx.fillRect(-0.7, -0.25, 1.4, 0.5);
          ctx.restore();
        }
      }
      ctx.restore();
      if (s.noel) cane(ctx, -2.4, top - 4.4 * k, t);
      for (const [x, color, phase] of s.noel ? [] : [[-3.6, "#ffb3cf", 0], [3.9, "#fff4ea", 1.7]]) {
        const bob = Math.sin(t * 2.2 + phase) * 0.6;
        ctx.save();
        ctx.translate(x, top - 1.4 + bob);
        ctx.rotate(Math.sin(t * 1.3 + phase) * 0.25);
        Art.roundRect(ctx, -1.3, -1.1, 2.6, 2.2, 0.6);
        paint(ctx, color, 0.8);
        ctx.restore();
      }
    }
    steam(ctx, top - 5.5 * (0.35 + 0.65 * level), 2.4, level);
  }

  // Macchiato caramel : un grand verre droit où l'on voit les couches (lait, kafé, mousse), le caramel en
  // treillis sur la mousse, et une goutte de caramel qui glisse le long de la paroi.
  function macchiato(ctx, s, level) {
    const t = clock();
    const top = -19;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(-4.8, top);
      ctx.lineTo(-4, -1.2);
      ctx.quadraticCurveTo(-4, 0, -2.6, 0);
      ctx.lineTo(2.6, 0);
      ctx.quadraticCurveTo(4, 0, 4, -1.2);
      ctx.lineTo(4.8, top);
      ctx.closePath();
    };
    // La longue cuillère, derrière.
    ctx.beginPath();
    ctx.moveTo(1.4, top + 4);
    ctx.lineTo(3.6, top - 5);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#d9dee8";
    ctx.stroke();
    shape();
    ctx.fillStyle = GLASS;
    ctx.fill();
    ctx.save();
    shape();
    ctx.clip();
    if (level > 0.02) {
      const surface = top + 1.6 + (1 - level) * 12;
      const depth = -surface;
      ctx.fillStyle = "#f6ead6";
      ctx.fillRect(-6, surface, 12, depth);
      ctx.fillStyle = "#c58a5c";
      ctx.fillRect(-6, surface + depth * 0.36, 12, depth * 0.24);
      ctx.fillStyle = "#8a4a22";
      ctx.fillRect(-6, surface + depth * 0.42, 12, depth * 0.13);
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect(-6, surface, 12, Math.min(3.2, depth * 0.3));
      // Le caramel qui a coulé le long de la paroi, et la goutte qui descend.
      ctx.strokeStyle = "#e09a2c";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3.6, surface + 1);
      ctx.quadraticCurveTo(-3.1, surface + 3.5, -3.5, surface + 5.5);
      ctx.moveTo(3.3, surface + 1);
      ctx.lineTo(3.2, surface + 3.6);
      ctx.stroke();
      const p = (t * 0.32) % 1;
      ctx.fillStyle = "#e8a536";
      ell(ctx, 3.2, surface + 3.6 + p * (depth - 5), 0.8, 1.1);
      ctx.fill();
    }
    ctx.restore();
    if (level > 0.02) {
      const surface = top + 1.6 + (1 - level) * 12;
      ctx.save();
      ell(ctx, 0, surface, 4.6, 1.1);
      ctx.fillStyle = "#fffaf0";
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = "#e09a2c";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = -2; i <= 2; i += 1) {
        ctx.moveTo(i * 2 - 1.6, surface - 1.2);
        ctx.lineTo(i * 2 + 1.6, surface + 1.2);
        ctx.moveTo(i * 2 + 1.6, surface - 1.2);
        ctx.lineTo(i * 2 - 1.6, surface + 1.2);
      }
      ctx.stroke();
      ctx.restore();
    }
    shape();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ell(ctx, 0, top, 4.8, 1.1);
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .75)";
    ctx.fillRect(-3.4, top + 3, 1, 11);
    steam(ctx, top - 1, 1.8, level * 0.8);
  }

  // Thé à la cannelle : tasse de porcelaine à fleurs bleues sur sa soucoupe, thé ambré qui frissonne, une étoile
  // de badiane qui tourne, le bâton de cannelle plongé dedans.
  function teacup(ctx, s, level, handle) {
    const t = clock();
    const rim = -8.6;
    ell(ctx, 0, -1, 9.2, 2.1);
    paint(ctx, "#f4f1ff", 1.4);
    ell(ctx, handle * 7.1, -5, 2.3, 2.4);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#f4f1ff";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6.9, rim);
    ctx.bezierCurveTo(-6.5, -2.4, -3, -1.8, 0, -1.8);
    ctx.bezierCurveTo(3, -1.8, 6.5, -2.4, 6.9, rim);
    ctx.closePath();
    paint(ctx, "#f4f1ff", 1.4);
    ctx.fillStyle = "#5b8fe8";
    for (const x of [-4.2, 0, 4.2]) {
      for (let p = 0; p < 4; p += 1) ctx.fillRect(x - 0.4 + Math.cos(p * 1.57) * 0.9, -5.2 + Math.sin(p * 1.57) * 0.9, 0.8, 0.8);
    }
    ell(ctx, 0, rim, 6.9, 1.7);
    ctx.fillStyle = "#ddd6ee";
    ctx.fill();
    if (level > 0.02) {
      const surface = rim + (1 - level) * 1.5;
      ctx.save();
      ell(ctx, 0, rim, 6.9, 1.7);
      ctx.clip();
      ell(ctx, 0, surface, 6.1, 1.4);
      ctx.fillStyle = s.top;
      ctx.fill();
      const ring = (t * 0.6) % 1;
      ell(ctx, -1, surface, 1 + ring * 4.5, 0.3 + ring * 1);
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = `rgba(255, 228, 170, ${0.8 * (1 - ring)})`;
      ctx.stroke();
      // L'étoile de badiane.
      ctx.save();
      ctx.translate(-2.8, surface);
      ctx.scale(1, 0.4);
      ctx.rotate(t * 0.4);
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 ? 0.8 : 2.1;
        ctx.lineTo(Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r);
      }
      ctx.closePath();
      ctx.fillStyle = "#7a3a1a";
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }
    // Le bâton de cannelle, roulé, plongé dans la tasse.
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(1.4, rim + 0.6);
    ctx.lineTo(6.6, rim - 6.4);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#a4502a";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1.8, rim + 0.1);
    ctx.lineTo(6.4, rim - 6.1);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "#d27a44";
    ctx.stroke();
    ctx.restore();
    ell(ctx, 0, rim, 6.9, 1.7);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    steam(ctx, rim - 1.5, 2.3, level);
  }

  // ---------- Les pâtisseries ----------

  // Croissant : cinq boudins dorés en croissant de lune, feuilletés ; il fume encore, il s'effeuille.
  function croissant(ctx, s, level) {
    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(-0.22);
    bite(ctx, level, [[9.4, 0.4, 3.4], [6.4, -2.6, 3.6], [3, -4, 3.8]]);
    const parts = [[-7.3, 1.6, 2.6, 2.1, -0.6], [7.3, 1.6, 2.6, 2.1, 0.6], [-4.2, -0.4, 3.3, 3.1, -0.3], [4.2, -0.4, 3.3, 3.1, 0.3], [0, -1.2, 3.8, 3.9, 0]];
    parts.forEach(([x, y, rx, ry, a], i) => {
      ell(ctx, x, y, rx, ry, a);
      paint(ctx, i % 2 ? "#e9a23e" : "#f0b04e", 1.1);
      ctx.beginPath();
      ctx.ellipse(x - 0.4, y - ry * 0.25, rx * 0.6, ry * 0.45, a, Math.PI * 1.1, Math.PI * 1.75);
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = "#ffd98a";
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y + ry * 0.2, rx * 0.75, ry * 0.5, a, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = "#b8661c";
      ctx.lineWidth = 0.7;
      ctx.stroke();
    });
    ctx.restore();
    glint(ctx, -1.4, -10.2, 1.6, 3.1, 0.4);
    steam(ctx, -11, 2.8, level > 0.45 ? level * 0.55 : 0);
    crumbs(ctx, 4, -3, "#e09a3a", level);
  }

  // Cookie : un grand rond doré, craquelé, des pépites ; une pépite brille ; il se croque par le haut.
  function cookie(ctx, s, level) {
    ctx.save();
    bite(ctx, level, [[6.2, -14, 3.6], [2, -15.8, 3.8], [-2.6, -15, 3.8]]);
    ell(ctx, 0, -8.4, 7.6, 7.3);
    paint(ctx, "#d99a4e", 1.3);
    ctx.strokeStyle = "#b5742f";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.lineTo(-2, -9.6);
    ctx.lineTo(-2.6, -7.4);
    ctx.moveTo(2.4, -5);
    ctx.lineTo(4, -6.2);
    ctx.moveTo(1, -12.4);
    ctx.lineTo(2.6, -11);
    ctx.stroke();
    for (const [x, y, r] of [[-3.6, -12.2, 1.3], [2.6, -9.6, 1.5], [-1, -6.2, 1.3], [4.6, -12.6, 1.1], [-4.8, -6.6, 1.1], [1.8, -3.8, 1.2]]) {
      ell(ctx, x, y, r, r * 0.85, 0.4);
      ctx.fillStyle = "#4a2410";
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 238, 200, .7)";
    ctx.fillRect(-5.2, -11.4, 1.2, 2.6);
    ctx.restore();
    glint(ctx, 3.1, -10.1, 1.5, 2.4, 1.1);
    crumbs(ctx, 3, -4, "#c98a40", level);
  }

  // Muffin : la caisse de papier rose plissée, le dôme doré et ses myrtilles, le sucre qui scintille.
  function muffin(ctx, s, level) {
    ctx.beginPath();
    ctx.moveTo(-5.4, -7);
    ctx.lineTo(-4.1, 0);
    ctx.lineTo(4.1, 0);
    ctx.lineTo(5.4, -7);
    ctx.closePath();
    paint(ctx, "#ff8fb3", 1.3);
    ctx.strokeStyle = "#e0567e";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = -2; i <= 2; i += 1) {
      ctx.moveTo(i * 2.1, -6.8);
      ctx.lineTo(i * 1.65, -0.4);
    }
    ctx.stroke();
    ctx.save();
    bite(ctx, level, [[5.4, -11, 3.4], [1.6, -13, 3.6], [-2.4, -12.6, 3.6]]);
    ctx.beginPath();
    ctx.moveTo(-6.4, -6.6);
    ctx.bezierCurveTo(-8.2, -10, -5.4, -14.6, 0, -14.4);
    ctx.bezierCurveTo(5.4, -14.6, 8.2, -10, 6.4, -6.6);
    ctx.quadraticCurveTo(0, -5.4, -6.4, -6.6);
    ctx.closePath();
    paint(ctx, "#cf8f4c", 1.3);
    for (const [x, y] of [[-3.4, -10.2], [1.8, -12], [3.8, -8.6], [-0.6, -8], [-4.6, -7.6]]) {
      ell(ctx, x, y, 1.2, 1.1);
      ctx.fillStyle = "#3b3a8f";
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 238, 200, .65)";
    ctx.fillRect(-3.2, -13, 2.6, 1);
    ctx.restore();
    glint(ctx, -1.6, -12.6, 1.3, 1.9, 0);
    glint(ctx, 3.2, -11.4, 1.1, 2.3, 0.9);
    crumbs(ctx, 3, -6, "#b97a3a", level);
  }

  // Part de fraisier, sur son assiette : génoise, crème et fraises coupées en coupe, glaçage rose, une fraise
  // entière dessus qui brille.
  function fraisier(ctx, s, level) {
    plate(ctx);
    ctx.save();
    bite(ctx, level, [[-6.6, -7.8, 3.4], [-3.4, -8.6, 3.6], [0, -8.4, 3.8]]);
    const slab = (y, h, color) => {
      ctx.beginPath();
      ctx.rect(-6.4, y, 12.8, h);
      ctx.fillStyle = color;
      ctx.fill();
    };
    slab(-4.4, 3, "#f3d49a");
    slab(-9.4, 5, "#fff6e6");
    for (const x of [-4.6, -0.8, 3]) {
      ctx.beginPath();
      ctx.arc(x + 1.4, -6.6, 1.7, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = "#ee3b4f";
      ctx.fill();
      ctx.fillStyle = "#ffd1d8";
      ctx.fillRect(x + 1.1, -7.7, 0.6, 1);
    }
    slab(-10.6, 1.4, "#f3d49a");
    slab(-12.6, 2, "#ff8fb3");
    ctx.beginPath();
    ctx.rect(-6.4, -12.6, 12.8, 11.2);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.restore();
    // La fraise du dessus, son chapeau vert.
    ctx.beginPath();
    ctx.moveTo(2.6, -12.4);
    ctx.bezierCurveTo(-0.6, -13, -0.4, -17.6, 2.6, -17.4);
    ctx.bezierCurveTo(5.6, -17.6, 5.8, -13, 2.6, -12.4);
    paint(ctx, "#ee3b4f", 1.1);
    ctx.fillStyle = "#ffe08a";
    for (const [x, y] of [[1.6, -15.6], [3.4, -15], [2.4, -13.8]]) ctx.fillRect(x, y, 0.6, 0.6);
    ctx.beginPath();
    ctx.moveTo(0.8, -17.6);
    ctx.lineTo(2.6, -16.6);
    ctx.lineTo(4.4, -17.8);
    ctx.lineTo(2.6, -18.6);
    ctx.closePath();
    paint(ctx, "#58b84a", 0.8);
    glint(ctx, 1.4, -16.2, 1.4, 2.2, 0.3);
    crumbs(ctx, -3, -3, "#f3d49a", level);
  }

  // Fondant au chocolat, sur son assiette : sucre glace, une framboise et sa feuille de menthe ; son cœur coule
  // sur l'assiette, de plus en plus à mesure qu'on l'entame.
  function fondant(ctx, s, level) {
    const t = clock();
    plate(ctx);
    const ooze = 2.4 + (1 - level) * 2.4 + Math.sin(t * 1.8) * 0.3;
    ell(ctx, 3.2, -1.6, ooze, 0.9 + ooze * 0.18);
    paint(ctx, "#4a1e0c", 0.9);
    ctx.save();
    bite(ctx, level, [[5.6, -8.4, 3.4], [2.4, -10, 3.6], [-1.6, -10, 3.6]]);
    Art.roundRect(ctx, -5.6, -10, 11.2, 8.4, 2.4);
    paint(ctx, "#4a2414", 1.3);
    ell(ctx, 0, -10, 5.6, 1.6);
    paint(ctx, "#5e2e18", 1.1);
    ctx.fillStyle = "#fff8f0";
    for (const [x, y] of [[-3.4, -10.4], [-1.2, -9.4], [1.4, -10.6], [3.2, -9.8], [0, -10.2], [-2.2, -10.9]]) ctx.fillRect(x, y, 0.8, 0.6);
    ctx.fillStyle = "rgba(255, 220, 200, .25)";
    ctx.fillRect(-4.4, -8, 1.1, 5);
    // La coulure qui descend du bord, côté entame.
    const drip = 1.6 + Math.sin(t * 1.8) * 0.4 + (1 - level) * 1.2;
    ctx.beginPath();
    ctx.moveTo(1.6, -6);
    ctx.quadraticCurveTo(2.2, -3, 2.6 + drip * 0.2, -1.8);
    ctx.lineTo(4.4, -1.8);
    ctx.quadraticCurveTo(4.6, -4, 4.4, -6);
    ctx.closePath();
    ctx.fillStyle = "#3a1408";
    ctx.fill();
    ctx.restore();
    ell(ctx, -1.6, -11.8, 1.6, 1.5);
    paint(ctx, "#d8264a", 0.9);
    ctx.fillStyle = "#ff8aa0";
    ctx.fillRect(-2.2, -12.6, 0.6, 0.6);
    ctx.beginPath();
    ctx.ellipse(0.8, -12.4, 1.8, 0.8, -0.5, 0, TAU);
    paint(ctx, "#4fb84a", 0.7);
    glint(ctx, 3.6, -1.9, 1.1, 2.8, 1.4);
    crumbs(ctx, -2, -2, "#5e2e18", level);
  }

  // ---------- Les douceurs de Noël (bar.js, kafevitrine.noel) ----------

  // Bonhomme en pain d'épice, debout : la tête ronde, les bras et les jambes en boudins, le glaçage blanc en zigzag aux
  // poignets et aux chevilles, deux boutons en sucre (rouge et vert), un sourire. On commence par la tête, forcément.
  function painEpice(ctx, s, level) {
    const t = clock();
    ctx.save();
    bite(ctx, level, [[0, -21.6, 3.8], [-2.6, -18.6, 3.4], [3.2, -18.4, 3.4]]);
    const DOUGH = "#b8692e";
    ctx.beginPath();
    ctx.arc(0, -17.4, 4.2, 0, TAU);
    ctx.moveTo(-3.6, -13.6);
    ctx.lineTo(-7.8, -12.4);
    ctx.quadraticCurveTo(-9.6, -10.4, -7.4, -9.6);
    ctx.lineTo(-3.8, -10.4);
    ctx.lineTo(-4.8, -2.6);
    ctx.quadraticCurveTo(-4.6, 0.2, -2.2, -0.4);
    ctx.lineTo(0, -5);
    ctx.lineTo(2.2, -0.4);
    ctx.quadraticCurveTo(4.6, 0.2, 4.8, -2.6);
    ctx.lineTo(3.8, -10.4);
    ctx.lineTo(7.4, -9.6);
    ctx.quadraticCurveTo(9.6, -10.4, 7.8, -12.4);
    ctx.lineTo(3.6, -13.6);
    ctx.closePath();
    ctx.fillStyle = DOUGH;
    ctx.fill("nonzero");
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    // Le bord un peu plus cuit, le cœur plus clair.
    ctx.fillStyle = "rgba(255, 205, 150, .28)";
    ell(ctx, -1.2, -18.4, 2, 1.6);
    ctx.fill();
    // Le glaçage : des zigzags blancs aux poignets et aux chevilles.
    ctx.strokeStyle = "#fffaf2";
    ctx.lineWidth = 0.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [x, y, dir] of [[-7.2, -12.2, 1], [7.2, -12.2, -1], [-3.6, -2.6, 1], [3.6, -2.6, -1]]) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * 0.6, y + 0.9);
      ctx.lineTo(x + dir * 1.2, y);
      ctx.lineTo(x + dir * 1.8, y + 0.9);
    }
    ctx.stroke();
    // Les yeux, le sourire en glaçage, les boutons en sucre.
    ctx.fillStyle = LINE;
    ell(ctx, -1.5, -18.2, 0.55, 0.65);
    ctx.fill();
    ell(ctx, 1.5, -18.2, 0.55, 0.65);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -16.6, 1.7, 0.25, Math.PI - 0.25);
    ctx.strokeStyle = "#fffaf2";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    for (const [y, color] of [[-11.4, "#e0303e"], [-8.4, "#2f9a4e"]]) {
      ell(ctx, 0, y, 1.05, 1);
      paint(ctx, color, 0.6);
    }
    ctx.restore();
    // Il sent bon : une pointe de cannelle qui brille, puis des miettes une fois entamé.
    glint(ctx, 2.4, -19.6, 1.3, 2.7, 0.6 + Math.sin(t) * 0.01);
    crumbs(ctx, 0, -6, "#a85e28", level);
  }

  // Part de bûche de Noël, sur son assiette : un tronçon de bûche couché, vu de trois quarts. À gauche, la tranche :
  // la génoise au chocolat roulée en spirale avec sa crème, cerclée d'écorce. Le long du tronçon, l'écorce en ganache
  // striée à la fourchette, un nœud de branche coupé, la neige de sucre glace sur le dessus ; un brin de houx planté
  // dessus qui brille, et un champignon en meringue au pied. On la mange par la tranche.
  function buche(ctx, s, level) {
    const t = clock();
    plate(ctx);
    ctx.save();
    bite(ctx, level, [[-8.4, -7.4, 3.6], [-6, -11.4, 3.4], [-4.6, -3.4, 3.4], [-1.6, -8, 3.8]]);
    // Le tronçon : l'écorce de ganache, bombée dessus.
    ctx.beginPath();
    ctx.moveTo(-4.8, -13.4);
    ctx.lineTo(7.2, -13.4);
    ctx.quadraticCurveTo(10.6, -13.2, 10.4, -7.6);
    ctx.quadraticCurveTo(10.6, -2, 7.2, -1.8);
    ctx.lineTo(-4.8, -1.8);
    ctx.closePath();
    paint(ctx, "#6b3519", 1.3);
    // Les stries de fourchette, un peu ondulées, et leur reflet.
    ctx.lineCap = "round";
    for (const [y, w] of [[-11.4, 0.4], [-9.2, -0.3], [-7, 0.3], [-4.8, -0.4], [-3, 0.2]]) {
      ctx.beginPath();
      ctx.moveTo(-3.4, y);
      ctx.bezierCurveTo(0, y + w * 2, 4, y - w * 2, 9.4, y + w);
      ctx.strokeStyle = "#3d1a08";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3, y - 0.8);
      ctx.bezierCurveTo(0, y - 0.8 + w * 2, 3, y - 0.8 - w * 2, 6, y - 0.8 + w);
      ctx.strokeStyle = "rgba(255, 190, 140, .22)";
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    // Le nœud : une petite branche coupée sur le dessus, avec ses cernes.
    ctx.beginPath();
    ctx.moveTo(4.2, -12.8);
    ctx.lineTo(4.6, -15.6);
    ctx.lineTo(7.8, -15.6);
    ctx.lineTo(8, -12.8);
    ctx.closePath();
    paint(ctx, "#6b3519", 1);
    ell(ctx, 6.2, -15.6, 1.6, 0.8);
    paint(ctx, "#f2dcb4", 0.8);
    ell(ctx, 6.2, -15.6, 0.7, 0.35);
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "#8a5428";
    ctx.stroke();
    // La neige de sucre glace qui coule sur le dessus de l'écorce.
    ctx.beginPath();
    ctx.moveTo(-4.6, -13.4);
    for (let i = 0; i <= 8; i += 1) {
      const x = -4.6 + i * 1.6;
      ctx.lineTo(x, -13.4 + (i % 2 ? 1.5 : 0.6));
    }
    ctx.lineTo(8.4, -13.2);
    ctx.quadraticCurveTo(2, -14.4, -4.6, -13.4);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    // La tranche : un ovale (vu de trois quarts) cerclé d'écorce, la génoise et la crème roulées en spirale.
    ell(ctx, -4.8, -7.6, 4.6, 5.9);
    paint(ctx, "#4e230e", 1.3);
    ell(ctx, -4.8, -7.6, 3.8, 5.1);
    ctx.fillStyle = "#8a4a24";
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= 44; i += 1) {
      const a = i * 0.3;
      const r = 0.2 + a * 0.36;
      const x = -4.8 + Math.cos(a) * r * 0.75;
      const y = -7.6 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#fff0d6";
    ctx.lineWidth = 1;
    ctx.stroke();
    // Le reflet de la ganache sur le bord de l'écorce.
    ctx.beginPath();
    ctx.ellipse(-4.8, -7.6, 4.2, 5.5, 0, Math.PI * 1.15, Math.PI * 1.45);
    ctx.strokeStyle = "rgba(255, 190, 140, .5)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
    // Le houx planté sur le dessus : deux feuilles dentelées et trois baies rouges.
    for (const [x, a] of [[-0.6, -0.35], [2.4, 0.4]]) {
      ctx.save();
      ctx.translate(x, -14.6);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-2.4, 0);
      for (let i = 1; i <= 4; i += 1) ctx.quadraticCurveTo(-2.4 + i * 1.2 - 0.6, -0.4, -2.4 + i * 1.2, -1.1 * (i % 2 ? 1 : 0.6));
      ctx.lineTo(2.4, 0);
      for (let i = 3; i >= 0; i -= 1) ctx.quadraticCurveTo(-2.4 + i * 1.2 + 0.6, 0.4, -2.4 + i * 1.2, 1.1 * (i % 2 ? 1 : 0.6));
      ctx.closePath();
      paint(ctx, "#2f8a3e", 0.7);
      ctx.restore();
    }
    for (const [x, y] of [[0.4, -15.4], [1.7, -15.6], [1, -16.6]]) {
      ell(ctx, x, y, 0.85, 0.85);
      paint(ctx, "#e0303e", 0.5);
      ctx.fillStyle = "#ffb3b8";
      ctx.fillRect(x - 0.45, y - 0.5, 0.4, 0.4);
    }
    glint(ctx, 1.4, -16.2, 1.4, 2.4, 0.2);
    // Le champignon en meringue, posé sur l'assiette au pied de la bûche.
    ctx.beginPath();
    ctx.rect(7.6, -3.2, 1.6, 2.2);
    paint(ctx, "#fff6ea", 0.7);
    ctx.beginPath();
    ctx.arc(8.4, -3.2, 2.3, Math.PI, 0);
    ctx.closePath();
    paint(ctx, "#e9cfae", 0.8);
    ctx.fillStyle = "#fffaf2";
    ctx.fillRect(7.4, -4.4, 0.7, 0.5);
    ctx.fillRect(8.9, -4.8, 0.6, 0.5);
    // Le sucre glace qui scintille un peu.
    glint(ctx, 6.6, -13.6, 1, 3.1, 1.3 + Math.sin(t) * 0.01);
    crumbs(ctx, -4, -3, "#6b3519", level);
  }

  // Étoile à la cannelle : un sablé en étoile à cinq branches, debout, nappé de meringue blanche, et une perle argentée
  // au milieu qui scintille. On la croque branche par branche.
  function etoile(ctx, s, level) {
    ctx.save();
    bite(ctx, level, [[0, -19.6, 3.2], [7, -14.2, 3.2], [-7, -14.2, 3.2], [4.4, -4, 3.2]]);
    const star = (R, r) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r : R;
        const x = Math.cos(a) * rr;
        const y = -10.4 + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    star(9.6, 4.4);
    ctx.lineJoin = "round";
    paint(ctx, "#b7743a", 1.3);
    star(8.2, 3.7);
    ctx.fillStyle = "#fffaf4";
    ctx.fill();
    ctx.fillStyle = "rgba(200, 180, 210, .35)";
    ctx.fillRect(-0.6, -14, 1.2, 6.4);
    ell(ctx, 0, -10.4, 1.3, 1.3);
    paint(ctx, "#d8dde8", 0.7);
    ctx.restore();
    glint(ctx, 0.3, -10.8, 1.8, 2, 0.5);
    glint(ctx, -4.4, -13.4, 1.1, 2.9, 1.4);
    crumbs(ctx, 0, -5, "#b7743a", level);
  }

  const PASTRY = { croissant, cookie, muffin, fraisier, fondant, "pain-epice": painEpice, buche, etoile };
  Art.defineDrinks({
    "cappu-pistache": { glass: "cappu", garnish: "pistache", band: "#8fcf5a", bits: "#6fb63e" },
    "cappu-vanille": { glass: "cappu", garnish: "vanille", band: "#f4d27a", bits: "#2a1408" },
    "cappu-noisette": { glass: "cappu", garnish: "noisette", band: "#b8763e", bits: "#8a5428" },
    chocolat: { glass: "choco", body: "#d8423f" },
    "chocolat-noel": { glass: "choco", body: "#1d7a52", noel: true },
    macchiato: { glass: "macchiato" },
    "the-cannelle": { glass: "teacup", top: "#c8742a" },
    croissant: { glass: "pastry", kind: "croissant" },
    cookie: { glass: "pastry", kind: "cookie" },
    muffin: { glass: "pastry", kind: "muffin" },
    fraisier: { glass: "pastry", kind: "fraisier" },
    fondant: { glass: "pastry", kind: "fondant" },
    "pain-epice": { glass: "pastry", kind: "pain-epice" },
    buche: { glass: "pastry", kind: "buche" },
    "etoile-cannelle": { glass: "pastry", kind: "etoile" },
  }, {
    cappu,
    choco,
    macchiato,
    teacup,
    pastry: (ctx, s, level) => PASTRY[s.kind]?.(ctx, s, level),
  });
})();
