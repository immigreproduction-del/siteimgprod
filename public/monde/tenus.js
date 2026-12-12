/* Kafmonde — l'animation propre à chaque verre et chaque plat des comptoirs, tant qu'on l'a en main ou sur la table :
   la mousse qui monte dans la chope, les bulles des canettes, le fromage qui fait des bulles dans le caquelon, le
   glaçon qui tinte dans le whisky, la sauce qui coule du kebab, les miettes des viennoiseries…
   (art.js, drawDrink : le pied du verre en (0, 0), level = ce qu'il en reste ; WorldArt.defineFx.)
   Les produits du sac à dos ont les leurs dans inventaire.js. Firefox : ni dégradé ni shadowBlur, des aplats. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  if (!Art?.defineFx) return;
  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const cycle = (t, speed, shift = 0) => (((t * speed + shift) % 1) + 1) % 1;
  const pulse = (t, speed, shift = 0) => Math.max(0, Math.sin(t * speed + shift));

  // ---------- Le petit kit (unités d'un verre : une chope fait ~16 de haut) ----------

  function bubble(c, x, y, r, alpha = 1, color = "rgba(255, 255, 255, .95)") {
    if (alpha <= 0.02) return;
    c.save();
    c.globalAlpha *= alpha;
    c.lineWidth = 0.7;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.restore();
  }
  function dot(c, x, y, r, color, alpha = 1, line = true) {
    if (alpha <= 0.02) return;
    c.save();
    c.globalAlpha *= alpha;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = color;
    c.fill();
    if (line) {
      c.lineWidth = 0.6;
      c.strokeStyle = INK;
      c.stroke();
    }
    c.restore();
  }
  function drop(c, x, y, r, color, alpha = 1) {
    if (alpha <= 0.02) return;
    c.save();
    c.globalAlpha *= alpha;
    c.beginPath();
    c.moveTo(x, y - r * 1.9);
    c.bezierCurveTo(x + r * 1.1, y - r * 0.4, x + r, y + r, x, y + r);
    c.bezierCurveTo(x - r, y + r, x - r * 1.1, y - r * 0.4, x, y - r * 1.9);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 0.6;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
  }
  function sparkle(c, x, y, s, color = "#fff", alpha = 1) {
    if (s <= 0.05 || alpha <= 0.02) return;
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -s);
    c.quadraticCurveTo(0, 0, s, 0);
    c.quadraticCurveTo(0, 0, 0, s);
    c.quadraticCurveTo(0, 0, -s, 0);
    c.quadraticCurveTo(0, 0, 0, -s);
    c.fillStyle = color;
    c.fill();
    c.restore();
  }
  // Des bulles qui montent dans le liquide, du fond jusqu'à sa surface.
  function rising(c, t, { x1, x2, bottom, top, n = 4, r = 0.6, speed = 0.7, color }) {
    for (let k = 0; k < n; k += 1) {
      const p = cycle(t, speed, k / n + k * 0.13);
      const x = x1 + ((k * 0.618) % 1) * (x2 - x1) + Math.sin(t * 4 + k) * 0.4;
      bubble(c, x, bottom - p * (bottom - top), r + p * 0.4, 1 - p * 0.5, color);
    }
  }
  // Ça pétille au-dessus d'une canette ou d'un goulot ouvert.
  function fizz(c, t, x, top, n = 4, spread = 2.6) {
    for (let k = 0; k < n; k += 1) {
      const p = cycle(t, 1.15, k / n);
      bubble(c, x + Math.sin(k * 2.3 + t * 3) * spread, top - 0.6 - p * 6.5, 0.45 + p * 0.55, 1 - p);
    }
  }
  // Des bulles qui crèvent à la surface d'un plat (fromage, ragoût, soupe).
  function blurps(c, t, x1, x2, y, color, n = 3) {
    for (let k = 0; k < n; k += 1) {
      const p = cycle(t, 0.8, k / n + 0.21 * k);
      const x = x1 + ((k * 0.618 + 0.2) % 1) * (x2 - x1);
      const r = p < 0.8 ? 0.4 + p * 1.2 : 1.36 * (1 - (p - 0.8) * 5);
      if (p < 0.8) dot(c, x, y - r * 0.5, r, color, 1);
      else bubble(c, x, y - 1 - (p - 0.8) * 6, 0.5 + (p - 0.8) * 3, 1 - (p - 0.8) * 5);
    }
  }
  function crumbs(c, t, x, y, color, n = 3, spread = 4) {
    for (let k = 0; k < n; k += 1) {
      const p = cycle(t, 0.6, k / n);
      c.save();
      c.globalAlpha = 1 - p;
      c.translate(x + Math.sin(k * 2.7) * spread * 0.5 + p * Math.cos(k * 1.9) * 1.6, y + p * p * 9);
      c.rotate(k + t * 3);
      c.fillStyle = color;
      c.fillRect(-0.6, -0.5, 1.2, 1);
      c.restore();
    }
  }
  function wisps(c, t, x, y, spread, color, n = 2, width = 0.9) {
    c.save();
    c.lineWidth = width;
    c.lineCap = "round";
    c.strokeStyle = color;
    for (let k = 0; k < n; k += 1) {
      const rise = cycle(t, 0.5, k / n);
      c.globalAlpha = Math.sin(Math.PI * rise) * 0.9;
      c.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const yy = y - i * 1.3 - rise * 3.5;
        const xx = x + (k - (n - 1) / 2) * spread + Math.sin(t * 3.4 + i * 0.9 + k * 2) * 0.9;
        if (i) c.lineTo(xx, yy);
        else c.moveTo(xx, yy);
      }
      c.stroke();
    }
    c.restore();
  }
  // Un petit glaçon qui flotte et tinte contre le verre.
  function ice(c, t, x, y, s = 2.2) {
    c.save();
    c.translate(x + Math.sin(t * 1.8) * 0.8, y + Math.sin(t * 2.6) * 0.5);
    c.rotate(Math.sin(t * 1.3) * 0.3);
    c.fillStyle = "rgba(235, 248, 255, .85)";
    c.strokeStyle = INK;
    c.lineWidth = 0.6;
    c.beginPath();
    c.rect(-s / 2, -s / 2, s, s);
    c.fill();
    c.stroke();
    c.restore();
    sparkle(c, x + 1.4, y - 1.2, 1.2 * pulse(t, 2.6), "#fff");
  }
  // Une mouche qui tourne autour (la bière tiède du saloon).
  function fly(c, t, x, y) {
    const a = t * 3.1;
    const fx = x + Math.cos(a) * 5;
    const fy = y + Math.sin(a * 2) * 2;
    dot(c, fx, fy, 0.7, INK, 1, false);
    c.save();
    c.globalAlpha = 0.7;
    c.fillStyle = "#e8f4ff";
    const flap = Math.sin(t * 60) * 0.5 + 0.8;
    c.beginPath();
    c.ellipse(fx - 0.5, fy - 0.8, 0.6, flap, -0.4, 0, TAU);
    c.ellipse(fx + 0.5, fy - 0.8, 0.6, flap, 0.4, 0, TAU);
    c.fill();
    c.restore();
  }
  // Le reflet qui glisse sur le verre ou la bouteille.
  function glint(c, t, x, y1, y2, speed = 0.3) {
    const p = cycle(t, speed);
    sparkle(c, x, y1 + (y2 - y1) * p, 1.4 * Math.sin(Math.PI * p), "#fff");
  }

  // ---------- Les animations, verre par verre ----------

  const beer = (top) => (c, level, t) => {
    const surface = -1.5 - (top - 3.5) * level;
    rising(c, t, { x1: -4.4, x2: 2.6, bottom: -1.6, top: surface + 2, n: 5, r: 0.45, speed: 0.8 });
    // De temps en temps, la mousse déborde et coule le long de la chope.
    const p = cycle(t, 0.18);
    if (level > 0.5 && p < 0.6) drop(c, 4.6, surface + 1 + (p / 0.6) * 6, 0.7 + p * 0.5, "#fffaf0", 1 - p / 0.6);
  };
  const canFx = (t, color) => (c, level, t2) => {
    fizz(c, t2, 0, -15.3, 4, 2);
    if (level < 0.4) return;
    // La buée qui perle sur la canette.
    const p = cycle(t2, 0.22);
    drop(c, -2.6, -11 + p * 9, 0.55, "rgba(235, 248, 255, .9)", Math.sin(Math.PI * p));
    sparkle(c, 2.6, -12, 1.2 * pulse(t2, 2.2), color);
  };
  const pastry = (color, extra) => (c, level, t) => {
    crumbs(c, t, 2, -4, color, 3, 6);
    extra?.(c, level, t);
  };

  const FX = {
    pression: beer(16),
    brune: beer(16),
    neon(c, level, t) {
      // Le cocktail fluo luit et lâche des étincelles roses.
      c.save();
      c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3);
      c.lineWidth = 0.9;
      c.strokeStyle = "#ff8fd0";
      c.beginPath();
      c.ellipse(0, -12.5, 7 + Math.sin(t * 3) * 0.6, 2.2, 0, 0, TAU);
      c.stroke();
      c.restore();
      for (let k = 0; k < 3; k += 1) {
        const p = cycle(t, 0.7, k / 3);
        sparkle(c, -5 + k * 5 + Math.sin(t * 2 + k) * 1.5, -14 - p * 7, 1.3 * Math.sin(Math.PI * p), ["#ff9ad6", "#fff2a0", "#9fe6ff"][k]);
      }
    },
    diabolo(c, level, t) {
      rising(c, t, { x1: -2.6, x2: 2.6, bottom: -2, top: -2 - 15 * level, n: 5, r: 0.45, speed: 0.9 });
    },
    cafe(c, level, t) {
      // Un grain de café qui sautille sur la soucoupe.
      const p = cycle(t, 0.5);
      c.save();
      c.translate(5.6, -1.6 - Math.sin(Math.PI * p) * 2.6);
      c.rotate(p * TAU);
      c.fillStyle = "#5a3420";
      c.beginPath();
      c.ellipse(0, 0, 1.1, 0.75, 0, 0, TAU);
      c.fill();
      c.restore();
    },
    soupe(c, level, t) { if (level > 0.15) blurps(c, t, -5, 4, -9.5, "#ffb060"); },
    kebab(c, level, t) {
      const p = cycle(t, 0.35);
      drop(c, -3, -2 + p * p * 8, 0.8, "#ff5f9e", 1 - p);
      crumbs(c, t, 3, -5, "#e6a24a", 2, 4);
    },
    kebabalg(c, level, t) {
      const p = cycle(t, 0.35, 0.5);
      drop(c, -3, -2 + p * p * 8, 0.8, "#ffa21f", 1 - p);
      crumbs(c, t, 3, -5, "#e6a24a", 2, 4);
    },
    the(c, level, t) {
      // Le sucre qui fond : des petites étincelles dorées dans le verre.
      for (let k = 0; k < 2; k += 1) sparkle(c, -2 + k * 4, -6 - k * 3, 1.1 * pulse(t, 2.4, k * 2), "#fff3c0");
    },
    "cappu-pistache": (c, level, t) => { if (level > 0.3) sparkle(c, 0, -13, 1.4 * pulse(t, 2.2), "#d8f5b0"); },
    "cappu-vanille": (c, level, t) => { if (level > 0.3) sparkle(c, 1, -13, 1.4 * pulse(t, 2.2, 1), "#fff6d0"); },
    "cappu-noisette": (c, level, t) => { if (level > 0.3) sparkle(c, -1, -13, 1.4 * pulse(t, 2.2, 2), "#f0d2a8"); },
    // Le chocolat de Noël : le sucre d'orge scintille.
    "chocolat-noel": (c, level, t) => { if (level > 0.2) sparkle(c, -4.2, -21, 1.3 * pulse(t, 2.3), "#fff6f0"); },
    chocolat(c, level, t) {
      // La guimauve qui flotte et danse sur le chocolat.
      if (level < 0.2) return;
      c.save();
      c.translate(-1.5 + Math.sin(t * 1.6) * 1.2, -13.4 + Math.sin(t * 2.4) * 0.4);
      c.rotate(Math.sin(t * 1.2) * 0.4);
      c.fillStyle = "#fff4f8";
      c.strokeStyle = INK;
      c.lineWidth = 0.6;
      c.beginPath();
      c.rect(-1.2, -1, 2.4, 2);
      c.fill();
      c.stroke();
      c.restore();
    },
    macchiato(c, level, t) {
      // Le lait qui descend en volutes dans l'expresso.
      c.save();
      c.globalAlpha = 0.8;
      c.strokeStyle = "#fff6ec";
      c.lineWidth = 0.7;
      c.beginPath();
      for (let i = 0; i <= 8; i += 1) {
        const y = -17 + i * 1.6 * level;
        const x = Math.sin(t * 2 + i * 0.9) * 1.6;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
      c.restore();
    },
    "the-cannelle": (c, level, t) => {
      // L'étoile de badiane qui tourne doucement à la surface.
      if (level < 0.2) return;
      c.save();
      c.translate(-2, -10.6);
      c.rotate(t * 0.8);
      c.fillStyle = "#8a4a22";
      for (let k = 0; k < 6; k += 1) {
        c.rotate(TAU / 6);
        c.beginPath();
        c.ellipse(0.9, 0, 0.9, 0.35, 0, 0, TAU);
        c.fill();
      }
      c.restore();
    },
    croissant: pastry("#f7bf5a", (c, level, t) => sparkle(c, -2, -8, 1.2 * pulse(t, 2.1), "#fff6d0")),
    cookie: pastry("#d9a05b", (c, level, t) => sparkle(c, -3, -10, 1.1 * pulse(t, 2.5), "#fff")),
    muffin: pastry("#c99a6a", (c, level, t) => {
      // La myrtille du dessus qui roule un peu.
      dot(c, 1.5 + Math.sin(t * 1.7) * 0.8, -15.5, 0.9, "#4a3a9a");
    }),
    "pain-epice": pastry("#b8692e", (c, level, t) => sparkle(c, 2, -19, 1.2 * pulse(t, 2.6), "#fff6e0")),
    buche: pastry("#5a2c16", (c, level, t) => sparkle(c, 4, -15, 1.2 * pulse(t, 2.2), "#fff")),
    "etoile-cannelle": pastry("#b7743a", (c, level, t) => sparkle(c, 0, -11, 1.3 * pulse(t, 1.9), "#fff")),
    fraisier: pastry("#fff6e8", (c, level, t) => sparkle(c, 2.5, -15, 1.3 * pulse(t, 2.3), "#fff")),
    fondant(c, level, t) {
      // Le cœur coulant qui s'échappe du fondant.
      const p = cycle(t, 0.25);
      c.save();
      c.fillStyle = "#4a2410";
      c.strokeStyle = INK;
      c.lineWidth = 0.5;
      c.beginPath();
      c.ellipse(3 + p * 2.5, -2.2, 1 + p * 2.4, 0.7 + p * 0.3, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
      crumbs(c, t, -1, -6, "#3a1a0a", 2, 4);
    },
    whisky(c, level, t) { if (level > 0.15) ice(c, t, 0, -2 - 5 * level, 2); },
    bourbon(c, level, t) {
      if (level > 0.15) ice(c, t, -1.2, -2 - 4 * level, 1.8);
      glint(c, t, 4, -6, -1, 0.35);
    },
    rhum(c, level, t) {
      // Le rhum ballotte dans la bouteille (un reflet qui passe) et une goutte perle au goulot.
      glint(c, t, -2.2, -16, -3, 0.28);
      const p = cycle(t, 0.3, 0.4);
      drop(c, 1.6, -19 + p * 4, 0.6, "#c9772a", Math.sin(Math.PI * p));
    },
    moonshine(c, level, t) {
      // Les vapeurs vertes du tord-boyaux.
      wisps(c, t, 0, -19.5, 2.2, "rgba(150, 255, 120, .85)", 2, 0.9);
      if (pulse(t, 1.3) > 0.97) sparkle(c, 3, -24, 1.4, "#c8ff90");
    },
    "biere-tiede": (c, level, t) => {
      rising(c, t, { x1: -4, x2: 2.4, bottom: -2, top: -2 - 10 * level, n: 2, r: 0.4, speed: 0.3 });
      fly(c, t, 0, -17);
    },
    salsepareille: (c, level, t) => fizz(c, t, 0, -23, 4, 1.4),
    ragout(c, level, t) { if (level > 0.15) blurps(c, t, -5, 4, -8.5, "#a5502a"); },
    haricots(c, level, t) {
      // Un haricot saute de la boîte.
      const p = cycle(t, 0.45);
      c.save();
      c.translate(-1 + p * 3.5, -14.5 - Math.sin(Math.PI * p) * 5);
      c.rotate(p * TAU * 1.5);
      c.fillStyle = "#c8582c";
      c.strokeStyle = INK;
      c.lineWidth = 0.5;
      c.beginPath();
      c.ellipse(0, 0, 1.1, 0.7, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
    },
    fondue(c, level, t) { if (level > 0.15) blurps(c, t, -6, 2, -8.6, "#ffe066", 4); },
    raclette(c, level, t) {
      // Le fromage fondu qui file de la raclette.
      const p = cycle(t, 0.3);
      drop(c, 4.5, -5 + Math.min(1, p / 0.7) * 2.5 + Math.max(0, p - 0.7) * 10, 0.9, "#ffd23e", p > 0.7 ? 1 - (p - 0.7) * 3.3 : 1);
    },
    tartiflette(c, level, t) { if (level > 0.15) blurps(c, t, -5, 5, -7.5, "#ffe9a0", 3); },
    croute(c, level, t) {
      const p = cycle(t, 0.28, 0.3);
      drop(c, -4.5, -4 + Math.min(1, p / 0.7) * 2 + Math.max(0, p - 0.7) * 10, 0.85, "#ffd23e", p > 0.7 ? 1 - (p - 0.7) * 3.3 : 1);
    },
    "tarte-myrtilles": (c, level, t) => {
      // Une myrtille qui roule sur l'assiette.
      const p = cycle(t, 0.25);
      dot(c, -7 + p * 14, -1.4 - Math.abs(Math.sin(p * Math.PI * 3)) * 1.2, 0.9, "#4a3a9a");
    },
    "chocolat-chalet": (c, level, t) => {
      if (level < 0.2) return;
      for (let k = 0; k < 2; k += 1) {
        c.save();
        c.translate(-2 + k * 3 + Math.sin(t * 1.5 + k * 2) * 0.8, -14.6 + Math.sin(t * 2.2 + k) * 0.4);
        c.rotate(Math.sin(t + k) * 0.5);
        c.fillStyle = k ? "#ffd0e2" : "#fff4f8";
        c.strokeStyle = INK;
        c.lineWidth = 0.5;
        c.beginPath();
        c.rect(-1, -0.9, 2, 1.8);
        c.fill();
        c.stroke();
        c.restore();
      }
    },
    "vin-chaud": (c, level, t) => {
      // La rondelle d'orange tourne au bord, une étoile d'épice brille.
      sparkle(c, -3, -12, 1.2 * pulse(t, 2.4), "#ffd28a");
      c.save();
      c.translate(4.6, -12.8);
      c.rotate(t * 0.9);
      c.strokeStyle = "#fff0b0";
      c.lineWidth = 0.4;
      for (let k = 0; k < 3; k += 1) {
        c.rotate(TAU / 6);
        c.beginPath();
        c.moveTo(-1.4, 0);
        c.lineTo(1.4, 0);
        c.stroke();
      }
      c.restore();
    },
    genepi(c, level, t) {
      // Le génépi scintille, vert des glaciers.
      sparkle(c, -2, -13, 1.3 * pulse(t, 2.6), "#e6ffb0");
      sparkle(c, 2.5, -9, 1 * pulse(t, 2.6, 2), "#fff");
      if (level > 0.2) rising(c, t, { x1: -1.6, x2: 1.6, bottom: -9.5, top: -13, n: 2, r: 0.35, speed: 0.6 });
    },
    eau(c, level, t) {
      const p = cycle(t, 0.25);
      drop(c, 3, -12 + p * 10, 0.6, "rgba(225, 245, 255, .95)", Math.sin(Math.PI * p));
      glint(c, t, -2, -13, -3, 0.3);
    },
    "eau-gazeuse": (c, level, t) => { if (level >= 0.1) rising(c, t, { x1: -2.2, x2: 2.2, bottom: -2, top: -2 - 12 * level, n: 5, r: 0.4, speed: 1 }); },
  };
  // Les canettes (distributeur de la Gare, frigo du studio) : elles pétillent, chacune avec la lueur de sa couleur.
  const CANS = { kafcola: "#ffb0a0", "kafcola-zero": "#d0d0d0", "orange-bulles": "#ffd090", limonade: "#fff6a0", "pomme-bulles": "#d0ffa0",
    "soda-fraise": "#ffb0d0", tropical: "#ffe090", "menthe-glacee": "#b0ffe0", "the-peche": "#ffd0b0", "kafe-glace": "#e0c0a0",
    kafeine: "#b0ff80", soda0: "#ffb0dc", soda1: "#fff0a0", soda2: "#ffc890", soda3: "#c0ffb0", soda4: "#b0f0ff" };
  for (const [id, color] of Object.entries(CANS)) FX[id] = canFx(0, color);
  // Les plus remuants ont un petit plus : le café glacé a son glaçon, la kaféine fait trembler la canette.
  const kafeGlace = FX["kafe-glace"];
  FX["kafe-glace"] = (c, level, t) => { kafeGlace(c, level, t); ice(c, t, 0, -17.5, 1.6); };
  const kafeine = FX.kafeine;
  FX.kafeine = (c, level, t) => { kafeine(c, level, t); sparkle(c, -4.5 + Math.sin(t * 30) * 0.4, -8, 1.3 * pulse(t, 6), "#e8ff60"); };

  Art.defineFx(FX);
})();
