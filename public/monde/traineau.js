/* Kafmonde — le traîneau du Père Noël (à Noël, la nuit, un événement rare du ciel : evenements.js).
   Trois rennes au galop (celui de tête a le nez rouge qui luit), le Père Noël, sa hotte pleine de cadeaux, et une
   traînée de poussière d'étoiles qui suit exactement le chemin parcouru, semée de petites étoiles qui scintillent et
   retombent. Tout est dessiné au trait, comme le soleil et la lune (sky.js).

   WorldTraineau.draw(ctx, age, k, t) : age, les secondes depuis le début du passage ; k, la force (fondu d'entrée et
   de sortie) ; dessiné sous ce qui est déjà peint (destination-over), comme le reste du ciel. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#2a1630";
  const W = 1280;
  const LEN = 17;          // la durée du passage (s)
  const SIZE = 0.82;       // l'échelle du dessin (le groupe fait ~ 250 unités de long)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ink = (c, w = 2) => { c.lineWidth = w; c.strokeStyle = INK; c.stroke(); };
  const fill = (c, color) => { c.fillStyle = color; c.fill(); };
  const lin = (c, x0, y0, x1, y1, stops) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  };
  const rad = (c, x, y, r, stops, x0 = x, y0 = y) => {
    const g = c.createRadialGradient(x0, y0, 0, x, y, r);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    return g;
  };
  const hash = (text) => {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 100003) / 100003;
  };

  // ---------- Le chemin ----------
  // De gauche à droite ou l'inverse (tiré du numéro du passage), en arc doux, avec une petite houle.
  function path(age, dir, seed) {
    const u = age / LEN;
    const x = dir > 0 ? -300 + u * (W + 600) : W + 300 - u * (W + 600);
    const top = 110 + hash(`${seed}·h`) * 70;
    const y = top + 70 - Math.sin(clamp(u, -0.2, 1.2) * Math.PI) * 70 + Math.sin(age * 1.9) * 5;
    return { x, y };
  }

  // ---------- Le renne ----------
  // Repère : les sabots vers y = 0 au repos, le corps vers y = -22, la tête à droite. p : la phase du galop.
  const FUR = "#9a6440", FUR_LIGHT = "#d9a777", FUR_DARK = "#5f3a24", ANTLER = "#ecd3a2", HOOF = "#3a2218";
  function leg(c, x, y, a1, a2, l1, l2, color) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const fx = kx + Math.sin(a2) * l2, fy = ky + Math.cos(a2) * l2;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(kx, ky);
    c.lineTo(fx, fy);
    c.lineWidth = 5.6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = color;
    c.stroke();
    // Le sabot.
    c.beginPath();
    c.ellipse(fx + Math.sin(a2) * 0.8, fy + Math.cos(a2) * 0.8, 2.3, 1.7, -a2, 0, TAU);
    fill(c, HOOF);
    ink(c, 1.2);
  }
  function antler(c, side) {
    // Un bois : la perche qui monte en arrière, trois andouillers vers l'avant.
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    const beam = () => {
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-2, -6, -8, -10, -9, -17);
      c.moveTo(-3.2, -6.4);
      c.quadraticCurveTo(1, -9, 3.2, -12);
      c.moveTo(-6.4, -11);
      c.quadraticCurveTo(-3, -14.5, -1.4, -18.5);
      c.moveTo(-8.6, -15.2);
      c.quadraticCurveTo(-11.6, -17, -13.4, -19.6);
    };
    beam();
    c.lineWidth = side ? 4.6 : 4.4;
    c.strokeStyle = INK;
    c.stroke();
    beam();
    c.lineWidth = 2.4;
    c.strokeStyle = side ? ANTLER : "#cdb184";
    c.stroke();
    c.restore();
  }
  function reindeer(c, p, lead, t) {
    // Le galop volant : les pattes de devant s'étirent quand celles de derrière se replient, et l'inverse.
    const s = Math.sin(p), co = Math.cos(p);
    const lift = s * 1.6;
    c.save();
    c.translate(0, -lift);
    c.rotate(-0.06 * co);
    // Les pattes de l'autre côté (plus sombres), derrière le corps.
    leg(c, 9, -17, 0.9 + 0.55 * s, 0.2 + 0.7 * s, 7.5, 7.5, FUR_DARK);
    leg(c, -10, -17, -0.9 - 0.5 * s, -0.1 - 0.9 * s, 7.5, 7.5, FUR_DARK);
    // Le bois du fond.
    c.save();
    c.translate(18.4, -44.5);
    c.rotate(-0.15);
    antler(c, false);
    c.restore();
    // La queue : une touffe blanche.
    c.beginPath();
    c.moveTo(-15, -26);
    c.quadraticCurveTo(-21, -30, -22, -25);
    c.quadraticCurveTo(-20, -21.5, -15.5, -22.5);
    c.closePath();
    fill(c, "#fff6ea");
    ink(c, 1.4);
    // Le corps, le cou et la tête d'une seule forme.
    const body = () => {
      c.beginPath();
      c.moveTo(-15.5, -20);
      c.bezierCurveTo(-18.5, -27, -12, -31, -4, -30);
      c.bezierCurveTo(4, -29.5, 9, -31, 12, -35);
      c.bezierCurveTo(14, -39, 16.5, -44, 20.5, -45.5);
      c.bezierCurveTo(24, -46.5, 27.5, -44.5, 30, -41);
      c.bezierCurveTo(31.8, -38.6, 30.6, -36, 28, -36.2);
      c.bezierCurveTo(25, -36.4, 22.5, -36.6, 20.5, -35.4);
      c.bezierCurveTo(18.5, -33, 17.6, -27, 15.5, -21.5);
      c.bezierCurveTo(13, -15.6, 4, -14.4, -3, -14.6);
      c.bezierCurveTo(-10, -14.8, -14.4, -15.6, -15.5, -20);
      c.closePath();
    };
    body();
    fill(c, lin(c, 0, -46, 0, -14, [[0, "#b87a4f"], [0.55, FUR], [1, "#7c4c30"]]));
    c.save();
    body();
    c.clip();
    // Le ventre et le poitrail clairs, le reflet du dos.
    c.beginPath();
    c.ellipse(1, -14.5, 15, 5.4, 0.03, 0, TAU);
    fill(c, FUR_LIGHT);
    c.beginPath();
    c.ellipse(17, -27, 3.6, 8, -0.35, 0, TAU);
    fill(c, FUR_LIGHT);
    c.beginPath();
    c.ellipse(-3, -28.6, 10, 1.6, -0.05, 0, TAU);
    fill(c, "rgba(255, 225, 190, .45)");
    // Le museau plus clair.
    c.beginPath();
    c.ellipse(28.4, -38.4, 3.8, 3, 0.3, 0, TAU);
    fill(c, "#e7bf93");
    c.restore();
    body();
    ink(c, 2);
    // Le collier rouge et ses grelots d'or.
    c.beginPath();
    c.moveTo(13, -36.6);
    c.quadraticCurveTo(17.2, -31.4, 19.8, -34.8);
    c.lineWidth = 4.6;
    c.strokeStyle = INK;
    c.lineCap = "round";
    c.stroke();
    c.lineWidth = 2.8;
    c.strokeStyle = "#d62637";
    c.stroke();
    for (const [bx, by] of [[14.6, -34], [17.4, -32.6]]) {
      c.beginPath();
      c.arc(bx, by + 1.6, 1.8, 0, TAU);
      fill(c, rad(c, bx, by + 1.6, 1.8, [[0, "#fff4b0"], [0.5, "#ffc52e"], [1, "#b97808"]], bx - 0.6, by + 1));
      ink(c, 1);
    }
    // L'oreille, l'œil, le nez.
    c.beginPath();
    c.moveTo(18.6, -43.4);
    c.quadraticCurveTo(13.4, -46.8, 11.2, -44.2);
    c.quadraticCurveTo(14.2, -41.4, 18.6, -41.6);
    c.closePath();
    fill(c, "#b97a4c");
    ink(c, 1.5);
    c.beginPath();
    c.ellipse(23.4, -41.6, 1.25, 1.6, 0, 0, TAU);
    fill(c, INK);
    c.beginPath();
    c.arc(23.8, -42.2, 0.45, 0, TAU);
    fill(c, "#fff");
    c.beginPath();
    c.moveTo(21.4, -43.8);
    c.quadraticCurveTo(23.4, -44.9, 25.2, -43.9);
    c.lineWidth = 0.9;
    c.strokeStyle = INK;
    c.stroke();
    if (lead) {
      // Le nez rouge qui luit.
      const glow = 0.7 + 0.3 * Math.sin(t * 5);
      c.beginPath();
      c.arc(31, -38.4, 7.5, 0, TAU);
      fill(c, rad(c, 31, -38.4, 7.5, [[0, `rgba(255, 90, 90, ${0.55 * glow})`], [1, "rgba(255, 60, 60, 0)"]]));
      c.beginPath();
      c.arc(31, -38.4, 2.7, 0, TAU);
      fill(c, rad(c, 31, -38.4, 2.7, [[0, "#ffb0a8"], [0.45, "#ff2d3c"], [1, "#a80f1e"]], 30.2, -39.4));
      ink(c, 1.2);
    } else {
      c.beginPath();
      c.ellipse(30.6, -38.6, 1.9, 1.5, 0.3, 0, TAU);
      fill(c, "#3a2026");
    }
    // Le bois de devant.
    c.save();
    c.translate(20.6, -45);
    antler(c, true);
    c.restore();
    // Les pattes de ce côté, par-dessus le corps.
    leg(c, 11, -18, 0.7 - 0.6 * s, -0.2 - 0.8 * s, 7.5, 7.5, "#8a5636");
    leg(c, -8, -18, -0.7 + 0.55 * s, 0.2 + 0.8 * s, 7.5, 7.5, "#8a5636");
    c.restore();
  }

  // ---------- Le Père Noël ----------
  const RED = "#d8202f", RED_LIGHT = "#ff5560", RED_DARK = "#8c0f1b", FUR_W = "#fbf6ef", SKIN = "#ffd0ad";
  function fluff(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      c.moveTo(x + Math.cos(a) * r * 0.7 + r * 0.42, y + Math.sin(a) * r * 0.7);
      c.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.42, 0, TAU);
    }
    c.moveTo(x + r * 0.8, y);
    c.arc(x, y, r * 0.8, 0, TAU);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    fill(c, rad(c, x, y, r * 1.1, [[0, "#ffffff"], [0.6, FUR_W], [1, "#d8d0e6"]], x - r * 0.3, y - r * 0.4));
  }
  function santa(c, t, rein) {
    // La hotte, derrière lui : un gros sac de toile, des cadeaux qui dépassent.
    c.save();
    const gift = (x, y, w, h, rot, color, ribbon) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      c.roundRect(-w / 2, -h / 2, w, h, 1.4);
      fill(c, lin(c, -w / 2, -h / 2, w / 2, h / 2, [[0, color[0]], [1, color[1]]]));
      ink(c, 1.6);
      c.fillStyle = ribbon;
      c.fillRect(-1.3, -h / 2 + 0.8, 2.6, h - 1.6);
      c.fillRect(-w / 2 + 0.8, -1.2, w - 1.6, 2.4);
      c.beginPath();
      c.ellipse(-2.6, -h / 2 - 1.2, 2.6, 1.6, -0.5, 0, TAU);
      c.ellipse(2.6, -h / 2 - 1.2, 2.6, 1.6, 0.5, 0, TAU);
      fill(c, ribbon);
      ink(c, 1.1);
      c.restore();
    };
    gift(-30, -42, 9, 9, -0.28, ["#4fc36a", "#1f7a3e"], "#ffd34a");
    gift(-21, -47, 8, 10, 0.18, ["#6aa8ff", "#2b5fc4"], "#ff4d6d");
    gift(-26.5, -50.5, 7, 7, -0.05, ["#ffde5a", "#e09a12"], "#d8202f");
    c.beginPath();
    c.moveTo(-36, -27);
    c.bezierCurveTo(-41, -34, -38, -44, -31, -44);
    c.bezierCurveTo(-27, -40.5, -21, -41, -17, -44.5);
    c.bezierCurveTo(-12, -40, -12, -32, -15, -27);
    c.closePath();
    fill(c, lin(c, -38, -44, -15, -27, [[0, "#b4733f"], [0.6, "#8a4f27"], [1, "#5e3317"]]));
    ink(c, 2);
    // Le pli et la couture du sac.
    c.beginPath();
    c.moveTo(-30, -41);
    c.quadraticCurveTo(-27, -35, -29, -29);
    c.moveTo(-34, -42.5);
    c.quadraticCurveTo(-27, -40, -18.5, -42.6);
    c.lineWidth = 1;
    c.strokeStyle = "rgba(40, 18, 8, .55)";
    c.stroke();
    c.restore();

    // Le bras de derrière, tendu vers les rênes.
    c.beginPath();
    c.moveTo(-6, -38);
    c.quadraticCurveTo(0, -36, 6, -33.5);
    c.lineWidth = 7.4;
    c.strokeStyle = INK;
    c.lineCap = "round";
    c.stroke();
    c.lineWidth = 5.2;
    c.strokeStyle = RED_DARK;
    c.stroke();
    c.beginPath();
    c.arc(6.6, -33.4, 2.6, 0, TAU);
    fill(c, "#2b2330");
    ink(c, 1.2);
    // Le corps : le manteau rouge, bien rond.
    const coat = () => {
      c.beginPath();
      c.moveTo(-17, -24);
      c.bezierCurveTo(-19, -34, -15, -44, -7, -45);
      c.bezierCurveTo(1, -45.5, 5, -38, 4.6, -30);
      c.bezierCurveTo(4.4, -26.5, 3, -24.4, 1, -24);
      c.closePath();
    };
    coat();
    fill(c, lin(c, -16, -45, 4, -24, [[0, RED_LIGHT], [0.5, RED], [1, RED_DARK]]));
    c.save();
    coat();
    c.clip();
    // La ceinture noire, sa boucle d'or ; la bande de fourrure du devant.
    c.fillStyle = "#231a26";
    c.fillRect(-20, -31.6, 26, 4.2);
    c.beginPath();
    c.roundRect(-2.6, -32.4, 5.2, 5.8, 1);
    c.lineWidth = 1.7;
    c.strokeStyle = "#ffcc3a";
    c.stroke();
    c.beginPath();
    c.moveTo(3.6, -45);
    c.lineTo(3.6, -24);
    c.lineWidth = 4.4;
    c.strokeStyle = FUR_W;
    c.stroke();
    c.beginPath();
    c.ellipse(-11, -38, 3.2, 5, 0.3, 0, TAU);
    fill(c, "rgba(255, 190, 190, .35)");
    c.restore();
    coat();
    ink(c, 2);
    // La tête : le visage rose, la barbe en nuage, la moustache, le bonnet qui vole en arrière.
    const hx = -4, hy = -51;
    c.beginPath();
    c.arc(hx, hy, 6.8, 0, TAU);
    fill(c, rad(c, hx, hy, 6.8, [[0, "#ffe2c8"], [1, SKIN]], hx - 2, hy - 2));
    ink(c, 1.8);
    // La barbe : une grosse nuée blanche sous le visage, jusqu'à la poitrine.
    c.beginPath();
    c.moveTo(hx - 6.6, hy + 0.5);
    c.bezierCurveTo(hx - 9, hy + 6, hx - 6, hy + 13, hx + 1, hy + 13.5);
    c.bezierCurveTo(hx + 7, hy + 13, hx + 9.6, hy + 7, hx + 7.4, hy + 1.6);
    c.bezierCurveTo(hx + 5, hy + 4.4, hx + 2, hy + 3, hx + 0.4, hy + 3.4);
    c.bezierCurveTo(hx - 2.6, hy + 4, hx - 5, hy + 3, hx - 6.6, hy + 0.5);
    c.closePath();
    fill(c, rad(c, hx + 1, hy + 6, 10, [[0, "#ffffff"], [0.7, FUR_W], [1, "#ddd6ea"]], hx - 1, hy + 4));
    ink(c, 1.8);
    c.beginPath();
    c.moveTo(hx - 2, hy + 7);
    c.quadraticCurveTo(hx + 0.4, hy + 9.6, hx + 3, hy + 7.4);
    c.moveTo(hx - 3.4, hy + 10.4);
    c.quadraticCurveTo(hx - 1, hy + 12, hx + 1, hy + 11);
    c.lineWidth = 0.9;
    c.strokeStyle = "rgba(150, 140, 180, .7)";
    c.stroke();
    // Les joues, l'œil rieur, le nez rond, la moustache.
    c.beginPath();
    c.ellipse(hx + 3.6, hy + 1, 2.2, 1.4, 0, 0, TAU);
    fill(c, "rgba(255, 110, 120, .5)");
    c.beginPath();
    c.arc(hx + 2.8, hy - 2, 1.5, Math.PI * 1.1, Math.PI * 1.9);
    c.lineWidth = 1.3;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.moveTo(hx + 0.6, hy - 4.6);
    c.quadraticCurveTo(hx + 2.8, hy - 5.8, hx + 4.8, hy - 4.4);
    c.lineWidth = 1.6;
    c.strokeStyle = "#f4efe8";
    c.stroke();
    c.beginPath();
    c.moveTo(hx - 1, hy + 2.6);
    c.bezierCurveTo(hx + 1, hy + 0.6, hx + 4.6, hy + 0.6, hx + 6.6, hy + 2);
    c.bezierCurveTo(hx + 8.6, hy + 3.4, hx + 9.4, hy + 5.4, hx + 8.2, hy + 5);
    c.bezierCurveTo(hx + 6, hy + 4.4, hx + 4.4, hy + 4.2, hx + 2.6, hy + 4.4);
    c.bezierCurveTo(hx + 0.6, hy + 4.6, hx - 1.4, hy + 4.4, hx - 1, hy + 2.6);
    c.closePath();
    fill(c, "#ffffff");
    ink(c, 1.3);
    c.beginPath();
    c.arc(hx + 6, hy + 0.2, 2, 0, TAU);
    fill(c, rad(c, hx + 6, hy + 0.2, 2, [[0, "#ffb4a4"], [1, "#f0727a"]], hx + 5.4, hy - 0.4));
    ink(c, 1.2);
    // Le bonnet : la pointe flotte en arrière avec le vent, le pompon au bout.
    const flap = Math.sin(t * 6) * 1.6;
    c.beginPath();
    c.moveTo(hx - 7.6, hy - 3);
    c.bezierCurveTo(hx - 7, hy - 11, hx - 1, hy - 14.4, hx + 5, hy - 12.4);
    c.bezierCurveTo(hx + 3, hy - 16, hx - 5, hy - 19, hx - 11, hy - 18 + flap);
    c.bezierCurveTo(hx - 15, hy - 17.5 + flap, hx - 18.5, hy - 15 + flap, hx - 20, hy - 12 + flap);
    c.bezierCurveTo(hx - 15.5, hy - 13 + flap * 0.6, hx - 11, hy - 9, hx - 7.6, hy - 3);
    c.closePath();
    fill(c, lin(c, hx - 20, hy - 16, hx + 5, hy - 4, [[0, RED_DARK], [0.45, RED], [1, RED_LIGHT]]));
    ink(c, 1.9);
    c.beginPath();
    c.moveTo(hx - 8.8, hy - 2.6);
    c.quadraticCurveTo(hx - 1.6, hy - 9.6, hx + 7.4, hy - 6.4);
    c.lineWidth = 6.8;
    c.strokeStyle = INK;
    c.lineCap = "round";
    c.stroke();
    c.lineWidth = 4.4;
    c.strokeStyle = FUR_W;
    c.stroke();
    fluff(c, hx - 20.6, hy - 11 + flap, 3.4);
    // Le bras de devant, la main gantée qui tient les rênes.
    c.beginPath();
    c.moveTo(-5, -36);
    c.quadraticCurveTo(-1, -31, 5, -30.4);
    c.lineWidth = 8;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 5.8;
    c.strokeStyle = RED;
    c.stroke();
    c.beginPath();
    c.moveTo(3.2, -32.4);
    c.lineTo(3.4, -28.6);
    c.lineWidth = 3.4;
    c.strokeStyle = FUR_W;
    c.stroke();
    c.beginPath();
    c.arc(6.4, -30.4, 2.9, 0, TAU);
    fill(c, "#2b2330");
    ink(c, 1.2);
    rein.push([6.6, -31.4]);
  }

  // ---------- Le traîneau ----------
  const GOLD = (c, x0, y0, x1, y1) => lin(c, x0, y0, x1, y1, [[0, "#fff2a8"], [0.45, "#ffc531"], [1, "#b8780a"]]);
  function sleigh(c, t, rein) {
    // Les patins d'or, la boucle de l'avant.
    const runner = () => {
      c.beginPath();
      c.moveTo(-40, 1);
      c.lineTo(28, 1);
      c.bezierCurveTo(40, 1, 46, -5, 44, -11);
      c.bezierCurveTo(42.6, -15.6, 37, -15.4, 36.6, -11.6);
      c.bezierCurveTo(36.4, -9, 39.2, -8.2, 40.2, -10);
    };
    c.lineCap = "round";
    c.lineJoin = "round";
    // Les montants entre la caisse et les patins.
    c.beginPath();
    for (const [x0, x1] of [[-24, -27], [-2, -2], [18, 21]]) { c.moveTo(x0, -9); c.lineTo(x1, 1); }
    c.lineWidth = 5.4;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = "#e0a524";
    c.stroke();
    runner();
    c.lineWidth = 6.4;
    c.strokeStyle = INK;
    c.stroke();
    runner();
    c.lineWidth = 3.8;
    c.strokeStyle = GOLD(c, 0, -14, 0, 3);
    c.stroke();
    runner();
    c.lineWidth = 1.1;
    c.strokeStyle = "rgba(255, 255, 230, .85)";
    c.save();
    c.translate(0, -0.9);
    c.stroke();
    c.restore();

    santa(c, t, rein);

    // La caisse : le dossier haut à l'arrière, le creux du siège, l'avant qui monte en volute.
    const box = () => {
      c.beginPath();
      c.moveTo(-34, -8);
      c.bezierCurveTo(-41, -11, -44, -26, -38, -34);
      c.bezierCurveTo(-34, -39, -27, -38, -27, -33.5);
      c.bezierCurveTo(-27, -29.5, -31, -29, -31.6, -31.6);
      c.bezierCurveTo(-27, -26, -22, -24, -14, -24);
      c.lineTo(12, -24);
      c.bezierCurveTo(22, -24, 27, -29, 29, -36);
      c.bezierCurveTo(30.6, -41.4, 37.6, -43, 40, -38.6);
      c.bezierCurveTo(42, -34.6, 38, -31, 35.4, -33.6);
      c.bezierCurveTo(34, -24, 31, -10, 18, -8);
      c.closePath();
    };
    box();
    c.fillStyle = lin(c, 0, -40, 0, -8, [[0, "#ff4a58"], [0.5, "#d11f2f"], [1, "#7e0d18"]]);
    c.fill();
    c.save();
    box();
    c.clip();
    // Le reflet laqué le long du haut, l'ombre du bas.
    c.beginPath();
    c.moveTo(-36, -26);
    c.bezierCurveTo(-30, -20, -20, -19.4, -8, -19.4);
    c.lineTo(14, -19.4);
    c.bezierCurveTo(24, -19.4, 29, -24, 31, -31);
    c.lineWidth = 2.2;
    c.strokeStyle = "rgba(255, 210, 210, .55)";
    c.stroke();
    c.fillStyle = "rgba(60, 0, 10, .3)";
    c.fillRect(-46, -12.5, 90, 6);
    // Le filet d'or qui court sur la caisse, et ses volutes peintes.
    c.beginPath();
    c.moveTo(-35, -15);
    c.bezierCurveTo(-24, -14, 10, -14, 26, -15.4);
    c.lineWidth = 3.4;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = GOLD(c, 0, -17, 0, -13);
    c.stroke();
    const swirl = (x, y, r, d) => {
      c.beginPath();
      for (let i = 0; i <= 26; i += 1) {
        const a = (i / 26) * TAU * 1.15;
        const rr = r * (1 - i / 32);
        c.lineTo(x + Math.cos(a * d) * rr, y + Math.sin(a * d) * rr);
      }
      c.lineWidth = 1.6;
      c.strokeStyle = "#ffcf45";
      c.stroke();
    };
    swirl(-14, -19.6, 3.2, 1);
    swirl(6, -19.6, 3.2, -1);
    c.restore();
    box();
    ink(c, 2.2);
    // Les volutes d'or au bout du dossier et de l'avant.
    for (const [x, y] of [[-31, -33.6], [37.6, -37]]) {
      c.beginPath();
      c.arc(x, y, 2.7, 0, TAU);
      fill(c, GOLD(c, x - 2, y - 2, x + 2, y + 2));
      ink(c, 1.4);
    }
    // Une lanterne à l'avant, qui brille.
    c.beginPath();
    c.moveTo(31, -33);
    c.lineTo(31, -27);
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    const lamp = 0.8 + 0.2 * Math.sin(t * 7);
    c.beginPath();
    c.arc(31, -23.4, 7, 0, TAU);
    fill(c, rad(c, 31, -23.4, 7, [[0, `rgba(255, 236, 160, ${0.6 * lamp})`], [1, "rgba(255, 210, 120, 0)"]]));
    c.beginPath();
    c.roundRect(28.6, -27, 4.8, 6, 1.4);
    fill(c, rad(c, 31, -24, 4, [[0, "#fffbe0"], [1, "#ffc93a"]]));
    ink(c, 1.3);
    rein.push([33, -22]);
  }

  // ---------- Le groupe ----------
  // Repère : le traîneau à gauche (le bas des patins en y = 0), les rennes devant, à droite.
  const DEER = [{ x: 82, ph: 0.9 }, { x: 140, ph: 0.45 }, { x: 198, ph: 0, lead: true }];
  function group(c, t) {
    const gallop = t * 8;
    const rein = [];
    // Les rennes, du plus loin (devant) au plus proche : chacun suit un peu la houle de celui de devant.
    const at = DEER.map((d) => ({ ...d, y: -6 + Math.sin(gallop * 0.25 + d.ph * 2) * 2.2 }));
    sleigh(c, t, rein);
    // Les traits : du traîneau au premier renne, puis de renne en renne ; les rênes, de la main aux colliers.
    c.save();
    c.lineCap = "round";
    const line = (pts, w, color) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.lineWidth = w + 1.8;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke();
    };
    const [hand, front] = rein;
    let prev = front;
    for (const d of at) {
      const chest = [d.x - 15, d.y - 22];
      line([prev, [(prev[0] + chest[0]) / 2, (prev[1] + chest[1]) / 2 + 3], chest], 1.6, "#7a3b1c");
      prev = [d.x + 13, d.y - 33];
    }
    const lead = at[0];
    line([hand, [hand[0] + 30, hand[1] + 2], [lead.x + 13, lead.y - 33]], 1, "#c42032");
    c.restore();
    for (const d of at) {
      c.save();
      c.translate(d.x, d.y);
      reindeer(c, gallop + d.ph * 3, d.lead, t);
      c.restore();
    }
  }

  // Le groupe est d'abord peint sur une toile à part (normalement, par couches), puis posé d'un coup sous le ciel.
  let board = null;
  function frame(ctx, t) {
    const ratio = Math.min(3, Math.max(1, Math.hypot(ctx.getTransform().a, ctx.getTransform().b))) * SIZE;
    const w = 300, h = 92, ox = 52, oy = 80;
    const px = Math.ceil(w * ratio), py = Math.ceil(h * ratio);
    if (!board) board = document.createElement("canvas");
    if (board.width !== px || board.height !== py) { board.width = px; board.height = py; }
    const c = board.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, px, py);
    c.setTransform(ratio, 0, 0, ratio, ox * ratio, oy * ratio);
    group(c, t);
    return { canvas: board, w, h, ox, oy };
  }

  // ---------- La traînée ----------
  // Le point d'où part la poussière d'étoiles : l'arrière des patins, dans le repère de la carte.
  function tailAt(age, dir, seed) {
    const p = path(age, dir, seed);
    const q = path(age + 0.05, dir, seed);
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    // 40 unités derrière, le long de la course, et un peu au-dessus du bas des patins.
    return { x: p.x - 40 * SIZE * Math.cos(a), y: p.y - 40 * SIZE * Math.sin(a) - 4 * SIZE, a };
  }
  function sparkle(ctx, x, y, s, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 ? s * 0.22 : s;
      const an = (i * Math.PI) / 4;
      ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Sous le ciel (destination-over) : ce qui est peint d'abord passe devant.
  function trail(ctx, age, k, t, dir, seed) {
    const SPAN = 2.6, STEP = 0.04;
    // Les étoiles semées : elles naissent derrière les patins, scintillent, retombent et s'éteignent.
    for (let n = Math.floor((age - SPAN) / 0.07); n <= Math.floor(age / 0.07); n += 1) {
      const born = n * 0.07;
      const life = (age - born) / SPAN;
      if (born < 0 || life < 0 || life >= 1) continue;
      const r = hash(`${seed}·${n}`);
      const p = tailAt(born, dir, seed);
      const x = p.x + (hash(`${seed}·x${n}`) - 0.5) * 16 - dir * life * 10;
      const y = p.y + (r - 0.5) * 12 + life * life * 46;
      const size = (2 + hash(`${seed}·s${n}`) * 3.4) * (1 - life * 0.7);
      const tw = 0.55 + 0.45 * Math.sin(t * 14 + n * 2.3);
      const color = r < 0.55 ? "255, 226, 120" : r < 0.8 ? "255, 255, 240" : r < 0.92 ? "255, 170, 220" : "190, 200, 255";
      sparkle(ctx, x, y, size, n + t * 1.5, `rgba(${color}, ${k * tw * (1 - life) ** 1.2})`);
    }
    // Le ruban de poussière : un cœur lumineux qui s'affine, et un voile plus large autour.
    const pts = [];
    for (let tau = 0; tau <= SPAN; tau += STEP) {
      if (age - tau < 0) break;
      const p = tailAt(age - tau, dir, seed);
      pts.push({ x: p.x, y: p.y + (tau / SPAN) ** 2 * 18, q: tau / SPAN });
    }
    if (pts.length < 3) return;
    // Un fuseau plein (pas de segments qui se chevauchent) : large près des patins, en pointe au bout, en dégradé.
    const band = (width, stops) => {
      const left = [], right = [];
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        const r = Math.min(1, i / 7);
        const w = width * (1 - p.q) ** 0.8 * (0.15 + 0.85 * r * r * (3 - 2 * r));
        left.push([p.x - (dy / l) * w, p.y + (dx / l) * w]);
        right.push([p.x + (dy / l) * w, p.y - (dx / l) * w]);
      });
      ctx.beginPath();
      left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      for (let i = right.length - 1; i >= 0; i -= 1) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      const end = pts[pts.length - 1];
      const g = ctx.createLinearGradient(pts[0].x, pts[0].y, end.x, end.y);
      stops.forEach(([at, color]) => g.addColorStop(at, color));
      ctx.fillStyle = g;
      ctx.fill();
    };
    ctx.save();
    band(1.4, [[0, `rgba(255, 255, 250, ${k})`], [0.35, `rgba(255, 236, 160, ${0.8 * k})`], [1, "rgba(255, 190, 220, 0)"]]);
    band(4, [[0, `rgba(255, 220, 130, ${0.6 * k})`], [0.5, `rgba(255, 150, 210, ${0.28 * k})`], [1, "rgba(200, 150, 255, 0)"]]);
    band(10, [[0, `rgba(255, 210, 150, ${0.22 * k})`], [0.5, `rgba(190, 150, 255, ${0.1 * k})`], [1, "rgba(150, 140, 255, 0)"]]);
    // L'éclat d'où sort la poussière, juste derrière les patins.
    const head = pts[0];
    const halo = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 9);
    halo.addColorStop(0, `rgba(255, 245, 210, ${0.5 * k})`);
    halo.addColorStop(1, "rgba(255, 220, 160, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(head.x - 9, head.y - 9, 18, 18);
    ctx.restore();
  }

  function draw(ctx, age, k, t, n = 0) {
    const dir = hash(`traineau·${n}`) < 0.5 ? 1 : -1;
    const seed = n;
    const p = path(age, dir, seed);
    const q = path(age + 0.05, dir, seed);
    const angle = Math.atan2(q.y - p.y, Math.abs(q.x - p.x)) * dir;
    const f = frame(ctx, t);
    ctx.save();
    // Le groupe, devant sa traînée : peint d'abord.
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.translate(p.x, p.y);
    ctx.rotate(angle * 0.8);
    ctx.scale(dir * SIZE, SIZE);
    ctx.drawImage(f.canvas, -f.ox, -f.oy, f.w, f.h);
    // Une douce lueur dorée autour du traîneau (la lanterne, la poussière d'étoiles).
    const glow = ctx.createRadialGradient(-8, -28, 0, -8, -28, 70);
    glow.addColorStop(0, "rgba(255, 214, 140, .16)");
    glow.addColorStop(0.5, "rgba(255, 200, 140, .06)");
    glow.addColorStop(1, "rgba(255, 200, 140, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-80, -100, 145, 145);
    ctx.restore();
    trail(ctx, age, k, t, dir, seed);
    ctx.restore();
  }

  window.WorldTraineau = { draw, LEN };
})();
