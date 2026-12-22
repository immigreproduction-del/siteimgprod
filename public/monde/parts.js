/* Kafmonde — ce qu'on ajoute à son perso dans l'apparence, sur tous les persos (l'œuf compris) : les
   yeux d'animaux, les oreilles, le nez ou la moustache, la queue (chacun de la couleur qu'on veut) et
   les accessoires (lunettes, monocle, cache-œil, masque).
   Tout est dessiné dans les unités du perso qui les porte, de trois quarts tourné vers la droite (l'œuf :
   de face). Chaque perso donne sa tête H = { x, y, rx, ry : l'ovale de la tête ; E : ses deux yeux
   [x, y, rx, ry] (celui du fond d'abord) ; mouth : [x, y, demi-largeur] ; front : vu de face } et le
   départ de sa queue T = { x, y, a : sa direction (0 vers le bas, π/2 vers l'avant, π vers le haut), u : taille }. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const { tint, alpha, gloss, edge, oval, ball, spot, toward, taper, heart, INK } = window.WorldPersos.kit;

  // ---------------------------------------------------------------- les choix de l'apparence
  // Yeux : kind, iris, size, pupil remplacent ceux du perso (voir eye() dans persos.js).
  const EYES = [
    { label: "Ronds", short: "◉" },
    { label: "Malicieux", short: "◒" },
    { label: "Chat", short: "🐱", kind: "slit", iris: "#bfe03f", size: 0.82 },
    { label: "Chien", short: "🐶", kind: "kawaii", iris: "#b0703a" },
    { label: "Lapin", short: "🐰", kind: "round", iris: "#e8466a", size: 0.72, pupil: 0.45 },
    { label: "Souris", short: "🐭", kind: "bead" },
    { label: "Chèvre", short: "🐐", kind: "bar", iris: "#e8b23a", size: 0.86 },
    { label: "Hibou", short: "🦉", kind: "round", iris: "#ff9a1f", size: 0.95, pupil: 0.6 },
    // Les yeux « fun » : dessinés par paintIris (plus bas), pareil sur l'œuf et sur les persos.
    // shape : leur forme à eux (EYE_SHAPES), tant que la forme choisie est « Celle des yeux ».
    { label: "Étoiles", short: "⭐", kind: "star", iris: "#ffc93a", size: 0.86, shape: 12 },
    { label: "Manga", short: "✨", kind: "manga", iris: "#4f8fe8", size: 0.95, shape: 8 },
    { label: "Amoureux", short: "💗", kind: "love", iris: "#ff5c9a", size: 0.86, shape: 10 },
    { label: "Galaxie", short: "🌌", kind: "galaxy", iris: "#7a4fe0", size: 0.94, shape: 1 },
    { label: "Hypnose", short: "🌀", kind: "hypno", iris: "#3fd0c9", size: 0.92, shape: 11 },
    { label: "Dragon", short: "🐉", kind: "dragon", iris: "#ff9a1f", size: 0.9, shape: 4 },
    { label: "Fleur", short: "🌸", kind: "flower", iris: "#e86aa8", size: 0.86, shape: 5 },
    { label: "Pixel", short: "👾", kind: "pixel", iris: "#46c46a", size: 0.84, shape: 9 },
  ];
  // La forme des yeux (look.ef) : tout l'œil change, le blanc, le contour et la paupière. sx, sy : sa taille (par
  // rapport aux yeux du perso) ; path : son contour (ovale sinon) ; odd : l'œil de devant gros, celui du fond petit.
  // Toujours ajouter à la fin (un look enregistré garde son numéro ; LOOK.ef dans bot/online/src/world.js).
  const EYE_SHAPES = [
    { label: "Celle des yeux", short: "Auto" },
    { label: "Grands ronds", short: "Grands", sx: 1.22, sy: 1.22 },
    { label: "Petits points", short: "Petits", sx: 0.66, sy: 0.66 },
    { label: "En amande", short: "Amande", path: "almond", sx: 1.14, sy: 0.82 },
    { label: "Yeux de chat", short: "Chat", path: "cat", sx: 1.14, sy: 0.92 },
    { label: "Tombants", short: "Tombants", path: "droop", sx: 1.1, sy: 0.92 },
    { label: "Blasés", short: "Blasés", path: "bored", sx: 1.08, sy: 0.95 },
    { label: "Plissés", short: "Plissés", sx: 1.15, sy: 0.55 },
    { label: "Hauts", short: "Hauts", sx: 0.84, sy: 1.34 },
    { label: "Carrés", short: "Carrés", path: "square", sx: 0.98, sy: 0.98 },
    { label: "En cœur", short: "Cœurs", path: "heart", sx: 1.12, sy: 1.12 },
    { label: "Dépareillés", short: "Dépareillés", odd: true },
    { label: "En étoile", short: "Étoiles", path: "star", sx: 1.3, sy: 1.3 },
    { label: "Globuleux", short: "Globuleux", sx: 1.42, sy: 1.42 },
  ];
  // La forme d'un œil : celle choisie, sinon celle des yeux fun. d : 1 l'œil de devant (ou de droite), -1 l'autre.
  const ROUND = { sx: 1, sy: 1, path: "" };
  function eyeShape(look, d = 1) {
    const chosen = look?.ef | 0;
    const s = EYE_SHAPES[chosen || (EYES[look?.e | 0]?.shape | 0)];
    if (!s || (!s.sx && !s.odd)) return ROUND;
    const k = s.odd ? (d > 0 ? 1.24 : 0.76) : 1;
    return { sx: (s.sx || 1) * k, sy: (s.sy || 1) * k, path: s.path || "" };
  }
  // Le contour de l'œil, centré en (x, y), demi-largeur rx, demi-hauteur ry ; d : son côté extérieur.
  function shapePath(ctx, path, x, y, rx, ry, d = 1) {
    ctx.beginPath();
    if (path === "almond") {
      ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y - ry * 2, x + rx, y); ctx.quadraticCurveTo(x, y + ry * 1.8, x - rx, y);
    } else if (path === "cat") {
      // Le coin extérieur remonte en pointe.
      ctx.moveTo(x - d * rx, y + ry * 0.25);
      ctx.quadraticCurveTo(x - d * rx * 0.15, y - ry * 2.05, x + d * rx, y - ry * 0.45);
      ctx.quadraticCurveTo(x + d * rx * 0.1, y + ry * 1.85, x - d * rx, y + ry * 0.25);
    } else if (path === "droop") {
      // Le coin extérieur tombe : un regard de chien battu.
      ctx.moveTo(x - d * rx, y - ry * 0.45);
      ctx.quadraticCurveTo(x + d * rx * 0.35, y - ry * 2.2, x + d * rx * 0.95, y + ry * 0.6);
      ctx.quadraticCurveTo(x - d * rx * 0.1, y + ry * 1.5, x - d * rx, y - ry * 0.45);
    } else if (path === "bored") {
      // La paupière du haut tombe à plat : une demi-lune.
      ctx.moveTo(x - rx, y - ry * 0.15); ctx.lineTo(x + rx, y - ry * 0.15);
      ctx.ellipse(x, y - ry * 0.15, rx, ry * 1.1, 0, 0, Math.PI);
    } else if (path === "square") {
      ctx.roundRect(x - rx, y - ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.42);
      return;
    } else if (path === "heart") {
      const size = Math.max(rx * 2.5, ry * 2.2);
      heart(ctx, x, y + size * 0.09, size);
      return;
    } else if (path === "star") {
      const R = Math.max(rx, ry) * 1.02;
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.6 : R;
        ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + 0.06 * R + Math.sin(a) * rr);
      }
    } else ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.closePath();
  }
  // Cils au coin extérieur d'un œil (d : -1 à gauche, 1 à droite), plantés sur son vrai contour (path : la forme
  // choisie, ovale sinon). how : "up" (œil fermé ^), "down" (œil fermé ∪) ou la paupière (0 à 1) d'un œil ouvert.
  let probe = null;
  function lashes(ctx, x, y, rx, ry, d, how, color = "#1a0f18", path = "") {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.55, rx * 0.24);
    const L = Math.max(1.4, rx * 0.72);
    // Un cil : du point (px, py), vers l'angle a (0 vers l'extérieur, π/2 vers le haut).
    const line = (px, py, a, len) => { ctx.moveTo(px, py); ctx.lineTo(px + d * Math.cos(a) * len, py - Math.sin(a) * len); };
    // Le contour réel de la forme, tracé à part (centré en 0, 0) et sondé point par point.
    let reach = null;
    if (path && typeof how !== "string") {
      probe ||= document.createElement("canvas").getContext("2d");
      shapePath(probe, path, 0, 0, rx, ry, d);
      const inside = (px, py) => probe.isPointInPath(px, py);
      // Jusqu'où on reste dans l'œil en partant de (sx, sy) vers (ux, uy) ; null si le départ est déjà dehors.
      reach = (sx, sy, ux, uy) => {
        if (!inside(sx, sy)) return null;
        let lo = 0, hi = Math.max(rx, ry) * 3;
        for (let i = 0; i < 14; i += 1) { const m = (lo + hi) / 2; if (inside(sx + ux * m, sy + uy * m)) lo = m; else hi = m; }
        return lo;
      };
    }
    // Le haut du contour à la distance X du milieu, côté extérieur (repère : x vers l'extérieur, y vers le haut).
    const top = (X) => reach(d * X, 0, 0, -1);
    const W = reach ? reach(0, 0, d, 0) : null;
    ctx.beginPath();
    if (how === "up") { line(x + d * rx, y + ry * 0.35, 0.3, L); line(x + d * rx * 0.62, y - ry * 0.12, 0.95, L * 0.85); }
    else if (how === "down") { line(x + d * rx * 0.95, y + ry * 0.05, -0.55, L * 0.9); line(x + d * rx * 0.55, y + ry * 0.33, -1.0, L * 0.75); }
    else if (how > 0.15) {
      // Paupière mi-close : les cils partent du bout de la paupière, là où elle touche le contour.
      const yy = y - ry + ry * 2 * how;
      let hw = reach ? reach(0, yy - y, d, 0) : null;
      if (hw == null) hw = rx * Math.sqrt(Math.max(0, 1 - ((yy - y) / ry) ** 2));
      if (hw > rx * 0.12) { line(x + d * hw * 0.92, yy, 0.72, L * 0.9); line(x + d * hw * 0.55, yy, 1.12, L * 0.8); }
    } else {
      for (let k = 0; k < 3; k += 1) {
        const a = 0.18 + k * 0.42, tilt = 0.5 - k * 0.1;
        // Sur une forme : à la même place qu'en ovale (vers le coin extérieur), posé sur le haut du vrai contour.
        const X = W ? W * Math.cos(a) : 0, Y = W ? top(X) : null;
        if (Y == null) { line(x + d * rx * Math.cos(a), y - ry * Math.sin(a), a + tilt, L * (1 - k * 0.18)); continue; }
        // Le cil sort perpendiculaire au contour à cet endroit (lissé, pour les pointes de l'étoile), penché vers
        // l'extérieur comme sur un œil rond.
        const dx = W * 0.12, y0 = top(X - dx), y1 = top(Math.min(X + dx, W * 0.995));
        let n = Math.PI / 2;
        if (y0 != null && y1 != null) n = Math.atan2(Math.min(X + dx, W * 0.995) - (X - dx), -(y1 - y0));
        line(x + d * X, y - Y, Math.min(1.45, (n + a) / 2 + tilt), L * (1 - k * 0.18));
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  // Ce qui dépasse du contour : le trait d'eye-liner au coin des yeux de chat.
  function shapeExtra(ctx, path, x, y, rx, ry, d, ink, lw) {
    if (path !== "cat") return;
    ctx.beginPath(); ctx.moveTo(x + d * rx * 0.9, y - ry * 0.4);
    ctx.quadraticCurveTo(x + d * rx * 1.15, y - ry * 0.5, x + d * rx * 1.32, y - ry * 0.78);
    ctx.lineCap = "round"; ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke();
  }
  const FANCY = new Set(["star", "manga", "love", "galaxy", "hypno", "dragon", "flower", "pixel"]);
  // Couleur des yeux : « Naturel » garde celle du perso (ou des yeux d'animaux choisis).
  const IRIS = [
    { label: "Naturel", body: "" },
    { label: "Marron", body: "#7a4a26" },
    { label: "Noisette", body: "#a8782f" },
    { label: "Vert", body: "#3fae5a" },
    { label: "Citron", body: "#bfe03f" },
    { label: "Bleu", body: "#3d8fe0" },
    { label: "Turquoise", body: "#3fd0c9" },
    { label: "Gris", body: "#8a93a6" },
    { label: "Violet", body: "#9a5ce0" },
    { label: "Rose", body: "#ff6fae" },
    { label: "Rouge", body: "#e0383e" },
    { label: "Or", body: "#f2b62a" },
    { label: "Orchidée", body: "#dd6faf" },
    { label: "Barbe à papa", body: "#ea78b3" },
  ];
  const iris = (look) => (look?.ec > 0 && IRIS[look.ec]?.body) || "";

  // ---------------------------------------------------------------- les yeux fun
  // L'iris (et ce qu'il y a dedans) en (x, y), rayon r, dans le blanc de l'œil déjà découpé (clip) par l'appelant.
  // tone : la couleur de l'iris ; o.t : le temps (s) pour ce qui bouge ; o.d : côté (-1 l'œil du fond, 1 celui de devant).
  // Chaque iris a un anneau sombre au bord (le limbe) et des reflets : c'est ce qui fait un vrai œil, même rigolo.
  const INKY = "#120a16";
  function limbus(ctx, x, y, r, tone, ry = r) {
    oval(ctx, x, y, r * 0.95, ry * 0.95); ctx.lineWidth = r * 0.12; ctx.strokeStyle = alpha(tint(tone, -0.7), 0.75); ctx.stroke();
  }
  function glints(ctx, x, y, r, big = 1) {
    spot(ctx, x + r * 0.34, y - r * 0.4, r * 0.27 * big, r * 0.22 * big, "#fff", -0.5);
    spot(ctx, x - r * 0.36, y + r * 0.38, r * 0.11 * big, r * 0.11 * big, "rgba(255,255,255,.85)");
  }
  function irisDisc(ctx, x, y, r, tone, ry = r) {
    const g = ctx.createRadialGradient(x - r * 0.2, y - ry * 0.25, r * 0.05, x, y, Math.max(r, ry));
    g.addColorStop(0, tint(tone, 0.5)); g.addColorStop(0.5, tone); g.addColorStop(1, tint(tone, -0.45));
    oval(ctx, x, y, r, ry); ctx.fillStyle = g; ctx.fill();
  }
  // Une étoile à n branches (rayon extérieur R, intérieur q·R), pointe en haut.
  function starPath(ctx, x, y, R, n = 5, q = 0.45, rot = 0) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i += 1) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? R * q : R;
      ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function paintIris(ctx, kind, x, y, r, tone, o = {}) {
    const t = o.t || 0, d = o.d || 1;
    ctx.save();
    if (kind === "star") {
      // Une étoile sombre pour pupille, des paillettes autour, une petite étoile blanche qui scintille en reflet.
      irisDisc(ctx, x, y, r, tone);
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * TAU + 0.3; ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); ctx.lineTo(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88);
        ctx.lineWidth = r * 0.06; ctx.strokeStyle = alpha(tint(tone, 0.6), 0.5); ctx.stroke();
      }
      limbus(ctx, x, y, r, tone);
      starPath(ctx, x, y + r * 0.04, r * 0.6, 5, 0.46); ctx.fillStyle = INKY; ctx.fill();
      ctx.lineWidth = r * 0.06; ctx.strokeStyle = alpha(tint(tone, 0.4), 0.8); ctx.stroke();
      const k = 0.75 + 0.25 * Math.sin(t * 5 + d);
      starPath(ctx, x + r * 0.36, y - r * 0.4, r * 0.3 * k, 4, 0.32, t * 0.6); ctx.fillStyle = "#fff"; ctx.fill();
      spot(ctx, x - r * 0.38, y + r * 0.36, r * 0.1, r * 0.1, "rgba(255,255,255,.85)");
    } else if (kind === "manga") {
      // Un grand iris ovale, sombre en haut et clair en bas, une grosse pupille, une bande de lumière en bas et de gros reflets.
      const ry = r * 1.12;
      const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
      g.addColorStop(0, tint(tone, -0.75)); g.addColorStop(0.45, tint(tone, -0.2)); g.addColorStop(1, tint(tone, 0.45));
      oval(ctx, x, y, r, ry); ctx.fillStyle = g; ctx.fill();
      oval(ctx, x, y + ry * 0.55, r * 0.7, ry * 0.32); ctx.fillStyle = alpha(tint(tone, 0.7), 0.55); ctx.fill();
      oval(ctx, x, y - ry * 0.05, r * 0.46, ry * 0.52); ctx.fillStyle = alpha(INKY, 0.9); ctx.fill();
      limbus(ctx, x, y, r, tone, ry);
      spot(ctx, x + r * 0.3, y - ry * 0.42, r * 0.36, ry * 0.3, "#fff", -0.4);
      spot(ctx, x - r * 0.34, y + ry * 0.2, r * 0.16, r * 0.16, "#fff");
      spot(ctx, x + r * 0.42, y + ry * 0.36, r * 0.08, r * 0.08, "rgba(255,255,255,.9)");
    } else if (kind === "love") {
      // Un cœur pour pupille, qui bat doucement ; l'iris rosé, des petits reflets.
      irisDisc(ctx, x, y, r, tone);
      limbus(ctx, x, y, r, tone);
      const beat = 1 + Math.max(0, Math.sin(t * 7)) * 0.1;
      heart(ctx, x, y + r * 0.1, r * 1.05 * beat); ctx.fillStyle = tint(tone, -0.62); ctx.fill();
      ctx.lineWidth = r * 0.05; ctx.strokeStyle = alpha(tint(tone, 0.5), 0.7); ctx.stroke();
      glints(ctx, x, y, r, 0.9);
    } else if (kind === "galaxy") {
      // Le ciel de nuit dans l'œil : un fond très sombre, deux nuages de couleur, des étoiles qui scintillent.
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, tint(tone, -0.55)); g.addColorStop(1, "#0b0720");
      oval(ctx, x, y, r, r); ctx.fillStyle = g; ctx.fill();
      ctx.save(); oval(ctx, x, y, r, r); ctx.clip();
      const cloud = (cx, cy, cr, col) => {
        const n = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
        n.addColorStop(0, alpha(col, 0.75)); n.addColorStop(1, alpha(col, 0));
        ctx.fillStyle = n; ctx.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
      };
      cloud(x - r * 0.35 * d, y + r * 0.25, r * 0.75, tint(tone, 0.25));
      cloud(x + r * 0.4 * d, y - r * 0.3, r * 0.6, "#ff5fa8");
      for (let i = 0; i < 7; i += 1) {
        const a = i * 2.39 + d, rr = r * (0.25 + 0.6 * ((i * 0.37) % 1));
        const tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * 3 + i * 1.7));
        spot(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.06 * (1 + tw * 0.6), r * 0.06 * (1 + tw * 0.6), `rgba(255,255,255,${tw.toFixed(2)})`);
      }
      ctx.restore();
      oval(ctx, x, y, r * 0.3, r * 0.3); ctx.fillStyle = "#04020a"; ctx.fill();
      limbus(ctx, x, y, r, tone);
      starPath(ctx, x + r * 0.34, y - r * 0.4, r * 0.24, 4, 0.3); ctx.fillStyle = "#fff"; ctx.fill();
      spot(ctx, x - r * 0.36, y + r * 0.38, r * 0.09, r * 0.09, "rgba(255,255,255,.85)");
    } else if (kind === "hypno") {
      // Des anneaux qui tournent sans fin (une spirale à deux couleurs), la pupille au centre.
      irisDisc(ctx, x, y, r, tone);
      ctx.save(); oval(ctx, x, y, r * 0.92, r * 0.92); ctx.clip();
      ctx.beginPath();
      const turn = t * 4 * d;
      for (let a = 0; a < Math.PI * 7; a += 0.2) {
        const rr = (a / (Math.PI * 7)) * r, ang = a + turn;
        ctx[a ? "lineTo" : "moveTo"](x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      ctx.lineWidth = r * 0.17; ctx.lineCap = "round"; ctx.strokeStyle = tint(tone, -0.65); ctx.stroke();
      ctx.restore();
      oval(ctx, x, y, r * 0.16, r * 0.16); ctx.fillStyle = INKY; ctx.fill();
      limbus(ctx, x, y, r, tone);
      glints(ctx, x, y, r, 0.8);
    } else if (kind === "dragon") {
      // Un iris de braise : clair et chaud au centre, strié de fibres, une fente pointue, une lueur qui respire.
      const glow = 0.85 + 0.15 * Math.sin(t * 2.2);
      const g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
      g.addColorStop(0, tint("#ffe27a", 0.2 * glow)); g.addColorStop(0.45, tone); g.addColorStop(1, tint(tone, -0.6));
      oval(ctx, x, y, r, r); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = r * 0.05;
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * TAU + (i % 3) * 0.05, r0 = r * (0.25 + (i % 2) * 0.1);
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a + 0.12) * r * 0.9, y + Math.sin(a + 0.12) * r * 0.9);
        ctx.strokeStyle = i % 2 ? alpha(tint(tone, -0.55), 0.55) : alpha("#fff3b0", 0.35); ctx.stroke();
      }
      limbus(ctx, x, y, r, tone);
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.92);
      ctx.quadraticCurveTo(x + r * 0.3, y, x, y + r * 0.92); ctx.quadraticCurveTo(x - r * 0.3, y, x, y - r * 0.92);
      ctx.fillStyle = INKY; ctx.fill();
      spot(ctx, x + r * 0.38, y - r * 0.38, r * 0.2, r * 0.15, "#fff", -0.5);
      spot(ctx, x - r * 0.4, y + r * 0.4, r * 0.08, r * 0.08, "rgba(255,255,255,.8)");
    } else if (kind === "flower") {
      // Une fleur dans l'iris : des pétales clairs autour d'un cœur sombre, qui tourne très lentement.
      irisDisc(ctx, x, y, r, tone);
      limbus(ctx, x, y, r, tone);
      const spin = t * 0.4 * d;
      for (let i = 0; i < 5; i += 1) {
        const a = spin + (i / 5) * TAU;
        oval(ctx, x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.3, r * 0.18, a);
        ctx.fillStyle = alpha(tint(tone, 0.75), 0.92); ctx.fill();
        ctx.lineWidth = r * 0.04; ctx.strokeStyle = alpha(tint(tone, -0.4), 0.6); ctx.stroke();
      }
      oval(ctx, x, y, r * 0.26, r * 0.26); ctx.fillStyle = INKY; ctx.fill();
      spot(ctx, x, y, r * 0.11, r * 0.11, "#ffd23e");
      glints(ctx, x, y, r, 0.8);
    } else if (kind === "pixel") {
      // Des yeux de jeu vidéo : l'iris en gros pixels, une pupille carrée, un reflet carré ; il cligne en pixels.
      const p = r * 0.42;
      // Un rond en pixels (4 × 4 sans les coins) : le bord plus sombre, un damier léger dedans.
      for (let cy = -2; cy <= 1; cy += 1) for (let cx = -2; cx <= 1; cx += 1) {
        if ((cx === -2 || cx === 1) && (cy === -2 || cy === 1)) continue;
        const rim = cx === -2 || cx === 1 || cy === -2 || cy === 1;
        ctx.fillStyle = rim ? tint(tone, -0.45) : (cx + cy) % 2 ? tone : tint(tone, 0.25);
        ctx.fillRect(x + cx * p - 0.05, y + cy * p - 0.05, p + 0.1, p + 0.1);
      }
      ctx.fillStyle = INKY; ctx.fillRect(x - p * 0.5, y - p * 0.5, p, p);
      ctx.fillStyle = "#fff"; ctx.fillRect(x + p * 0.55, y - p * 1.55, p * 0.6, p * 0.6);
      ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x - p * 1.4, y + p * 0.6, p * 0.35, p * 0.35);
    }
    ctx.restore();
  }
  // Oreilles : at dit où elles se plantent (voir EAR_AT), rise ce qu'elles dépassent du crâne (unités de chapeau).
  const EARS = [
    { label: "Aucune", short: "—" },
    { label: "Chat", short: "🐱", at: "up", size: 1, rise: 11 },
    { label: "Chien", short: "🐶", at: "flop", size: 1, rise: 0 },
    { label: "Cochon", short: "🐷", at: "up", size: 1, rise: 10 },
    { label: "Lapin", short: "🐰", at: "long", size: 1, rise: 33 },
    { label: "Souris", short: "🐭", at: "round", size: 1, rise: 11 },
    { label: "Ours", short: "🐻", at: "round", size: 1, rise: 4 },
  ];
  // natural : la couleur « Naturel » (sinon celle du perso).
  const NOSES = [
    { label: "Aucun", short: "—" },
    { label: "Chat", short: "🐱", natural: "#ef7f9b" },
    { label: "Chien", short: "🐶", natural: "#2a2026" },
    { label: "Cochon", short: "🐷", natural: "#ff9fb6" },
    { label: "Lapin", short: "🐰", natural: "#ff8fab" },
    { label: "Souris", short: "🐭", natural: "#ff8fab" },
    { label: "Moustache", short: "🥸", natural: "#3a2418" },
    { label: "Teub", short: "🍆", natural: "#f2a48e" },
  ];
  const TAILS = [
    { label: "Aucune", short: "—" },
    { label: "Chat", short: "🐱" },
    { label: "Chien", short: "🐶" },
    { label: "Cochon", short: "🐷" },
    { label: "Lapin", short: "🐰", natural: "#fffaf6" },
    { label: "Souris", short: "🐭", natural: "#f4a9b8" },
    { label: "Renard", short: "🦊" },
    { label: "Diable", short: "😈", natural: "#e5484d" },
  ];
  // Accessoires : glass = des lunettes (le smiley Stylé met les siennes) ; dark = on ne voit plus les yeux.
  const WEAR = [
    { label: "Aucun", short: "—" },
    { label: "Lunettes rondes", short: "Rondes", glass: "round" },
    { label: "Lunettes bleues", short: "Bleues", glass: "blue", dark: true },
    { label: "Lunettes noires", short: "Noires", glass: "dark", dark: true },
    { label: "Lunettes cœur", short: "Cœur", glass: "heart", dark: true },
    { label: "Monocle", short: "Monocle", glass: "monocle" },
    { label: "Cache-œil", short: "Pirate" },
    { label: "Masque", short: "Masque" },
  ];
  // Couleurs des oreilles, du nez et de la queue : « Naturel », puis celles des persos et quelques autres.
  // L'ordre ne bouge pas (un look enregistré garde son numéro) : les 12 premières des persos, Blanc, Noir, Rose, puis les
  // couleurs de persos ajoutées après (art.js, à partir de Corail).
  const PAINT = [
    { label: "Naturel", body: "" },
    ...window.WorldArt.COLORS.slice(0, 12),
    { label: "Blanc", body: "#f7f3ee" },
    { label: "Noir", body: "#25222b" },
    { label: "Rose", body: "#ffb3c7" },
    ...window.WorldArt.COLORS.slice(15),
  ];
  const paint = (index, natural) => (index > 0 && PAINT[index]?.body) || natural;

  // Smileys qui montrent leurs propres yeux (cœurs, dodo, spirales, pièces) : pas de lunettes noires
  // par-dessus ; le smiley Stylé (8) a déjà les siennes.
  const OWN_EYES = new Set([2, 9, 10, 11]);
  const STYLE = 8;

  // ---------------------------------------------------------------- oreilles
  // Où se plantent les deux oreilles sur l'ovale de la tête (en rayons) : [x, y, penche, côté (-1 : retournée), devant la tête].
  const EAR_AT = {
    side: {
      up: [[-0.55, -0.8, -0.35, -1], [0.4, -0.9, 0.28, 1]],
      flop: [[-0.86, -0.46, 0.15, -1], [-0.3, -0.8, 0.05, -1, true]],
      long: [[-0.4, -0.88, -0.24, -1], [0.1, -0.97, 0.12, 1]],
      round: [[-0.62, -0.74, -0.45, -1], [0.3, -0.92, 0.3, 1]],
    },
    front: {
      up: [[-0.52, -0.82, -0.4, -1], [0.52, -0.82, 0.4, 1]],
      flop: [[-0.86, -0.48, 0.1, -1], [0.86, -0.48, 0.1, 1]],
      long: [[-0.34, -0.9, -0.2, -1], [0.34, -0.9, 0.2, 1]],
      round: [[-0.66, -0.72, -0.5, -1], [0.66, -0.72, 0.5, 1]],
    },
  };
  // Une oreille, plantée en (0, 0), vers le haut, l'extérieur vers la droite.
  function ear(ctx, kind, fill, far, t) {
    const base = far ? tint(fill, -0.16) : fill, pink = "#f7a3b8";
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    switch (kind) {
      case 1: // chat
        ctx.beginPath(); ctx.moveTo(-4.4, 2.5); ctx.quadraticCurveTo(-2.4, -4, -0.6, -8.4); ctx.quadraticCurveTo(2.2, -3.6, 4.6, 2.2); ctx.closePath();
        ctx.fillStyle = gloss(ctx, base, 0, -3, 7); ctx.fill(); edge(ctx, base, 1.1);
        ctx.beginPath(); ctx.moveTo(-2.3, 1.5); ctx.quadraticCurveTo(-1.4, -2.6, -0.6, -5.4); ctx.quadraticCurveTo(1, -2.2, 2.4, 1.4); ctx.closePath(); ctx.fillStyle = pink; ctx.fill();
        break;
      case 2: // chien : elle tombe
        ctx.beginPath(); ctx.moveTo(-3, -1); ctx.bezierCurveTo(1, -3.6, 5.6, -1.6, 6.4, 4); ctx.bezierCurveTo(7.4, 9, 6, 13.6, 3, 13.6);
        ctx.bezierCurveTo(0, 13.6, -1, 9, -1.6, 5); ctx.quadraticCurveTo(-2.6, 2, -3, -1); ctx.closePath();
        ctx.fillStyle = gloss(ctx, base, 2, 3, 10); ctx.fill(); edge(ctx, base, 1.1);
        spot(ctx, 3.4, 8, 1.4, 3.6, alpha(tint(base, -0.4), 0.3), -0.15);
        break;
      case 3: // cochon : la pointe retombe vers l'avant
        ctx.beginPath(); ctx.moveTo(-4.2, 2.5); ctx.quadraticCurveTo(-3.6, -4, 0.8, -7.6); ctx.quadraticCurveTo(4.6, -3, 4.6, 2.2); ctx.closePath();
        ctx.fillStyle = gloss(ctx, base, 0, -2, 7); ctx.fill(); edge(ctx, base, 1.1);
        ctx.beginPath(); ctx.moveTo(-2.2, 1.6); ctx.quadraticCurveTo(-1.8, -2.4, 0.5, -4.4); ctx.quadraticCurveTo(2.6, -2, 2.6, 1.5); ctx.closePath(); ctx.fillStyle = alpha("#ff8fab", 0.75); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-1.6, -4.6); ctx.quadraticCurveTo(1.2, -2.4, 3.8, -3.2); ctx.quadraticCurveTo(2.4, -6.6, -1.6, -4.6); ctx.closePath();
        ctx.fillStyle = tint(base, 0.12); ctx.fill(); edge(ctx, base, 0.9);
        break;
      case 4: { // lapin : longues, qui se balancent un peu
        ctx.rotate(Math.sin(t * 2.2 + (far ? 1.3 : 0)) * 0.05);
        ctx.beginPath(); ctx.moveTo(-2.6, 1.5); ctx.bezierCurveTo(-4.8, -8, -3.8, -21, 0, -23.2); ctx.bezierCurveTo(3.8, -21, 4.8, -8, 2.6, 1.5); ctx.closePath();
        ctx.fillStyle = gloss(ctx, base, -1, -12, 13); ctx.fill(); edge(ctx, base, 1.1);
        ctx.beginPath(); ctx.moveTo(-1.1, -1); ctx.bezierCurveTo(-2.4, -8, -1.9, -17, 0, -19.4); ctx.bezierCurveTo(1.9, -17, 2.4, -8, 1.1, -1); ctx.closePath();
        ctx.fillStyle = "#ffb0c6"; ctx.fill();
        break;
      }
      case 5: // souris : grandes et rondes
        oval(ctx, 0, -5.4, 6.4, 6.4); ctx.fillStyle = gloss(ctx, base, 0, -5.4, 6.4); ctx.fill(); edge(ctx, base, 1.1);
        spot(ctx, 0.5, -5, 4.2, 4.2, "#ffb0c6");
        break;
      case 6: // ours : petites et rondes
        oval(ctx, 0, -3, 4.1, 4.1); ctx.fillStyle = gloss(ctx, base, 0, -3, 4.1); ctx.fill(); edge(ctx, base, 1.1);
        spot(ctx, 0.3, -2.6, 2.2, 2.2, tint(base, -0.28));
        break;
    }
  }
  // Les oreilles derrière la tête (devant : la tombante de devant, de trois quarts).
  function ears(ctx, s, H, col, inFront) {
    const kind = s.look.o, def = EARS[kind];
    if (!kind || !def) return;
    const fill = paint(s.look.oc, col), u = (H.unit || H.rx / 12) * def.size;   // unit : la taille, quand l'ovale est étroit (tranche)
    // De temps en temps, une oreille frétille.
    const twitch = s.t % 4.7 < 0.16 ? 0.18 : 0;
    EAR_AT[H.front ? "front" : "side"][def.at].forEach(([ax, ay, tilt, side, ahead], i) => {
      if (Boolean(ahead) !== inFront) return;
      ctx.save();
      ctx.translate(H.x + ax * H.rx * 0.95, H.y + ay * H.ry * 0.95);
      ctx.rotate(tilt + (i ? twitch : 0) * side + (s.sway || 0) * (def.rise > 6 ? 0.4 : 0.26));
      ctx.scale(side * u, u);
      ear(ctx, kind, fill, i === 0 && !H.front, s.t);
      ctx.restore();
    });
  }

  // ---------------------------------------------------------------- nez et moustache
  function nose(ctx, s, H, col) {
    const kind = s.look.n, def = NOSES[kind];
    if (!kind || !def) return;
    const fill = paint(s.look.nc, def.natural || col);
    const [E0, E1] = H.E, [mx, my] = H.mouth, eyeY = (E0[1] + E1[1]) / 2;
    const u = H.unit || H.rx / 12;
    const x = H.front ? mx : mx + (E1[0] - E0[0]) * 0.2, y = eyeY + (my - eyeY) * (H.front ? 0.5 : 0.55);
    const far = H.front ? 1 : 0.6;   // de trois quarts, les moustaches du fond sont plus courtes
    ctx.save(); ctx.translate(x, y); ctx.scale(u, u);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const whiskers = (n, len, gap) => {
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const dy = (k - (n - 1) / 2) * gap, fan = (k - (n - 1) / 2) * 0.22;
        ctx.moveTo(2.4, dy * 0.4 + 0.4); ctx.lineTo(2.4 + Math.cos(fan) * len, dy * 0.4 + 0.4 + Math.sin(fan) * len);
        ctx.moveTo(-2.4, dy * 0.4 + 0.4); ctx.lineTo(-2.4 - Math.cos(fan) * len * far, dy * 0.4 + 0.4 + Math.sin(fan) * len * far);
      }
      ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(40,24,40,.6)"; ctx.stroke();
    };
    switch (kind) {
      case 1: // chat
        whiskers(3, 6.5, 1.6);
        ctx.beginPath(); ctx.moveTo(-1.7, -0.9); ctx.lineTo(1.7, -0.9); ctx.lineTo(0, 1.1); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); edge(ctx, fill, 0.6);
        break;
      case 2: // chien : une grosse truffe
        ctx.beginPath(); ctx.moveTo(0, 1.4); ctx.lineTo(0, 2.8); ctx.lineWidth = 0.7; ctx.strokeStyle = tint(fill, -0.3); ctx.stroke();
        ball(ctx, fill, 0, 0, 2.7, 1.9, 0, 0.8);
        spot(ctx, -0.8, -0.7, 0.9, 0.5, "rgba(255,255,255,.65)", -0.3);
        break;
      case 3: // cochon : le groin
        ball(ctx, fill, H.front ? 0 : 0.6, 0, 3, 2.3, 0, 0.9);
        for (const nx of [-1.05, 1.05]) spot(ctx, (H.front ? 0 : 0.7) + nx, 0.15, 0.5, 0.85, tint(fill, -0.55));
        break;
      case 4: { // lapin : petit nez, moustaches et les dents du devant
        whiskers(2, 5, 2.2);
        const tx = (mx - x) / u, ty = (my - y) / u;
        ctx.beginPath(); ctx.rect(tx - 1.2, ty + 0.2, 2.4, 2.3); ctx.fillStyle = "#fffdf8"; ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx, ty + 0.2); ctx.lineTo(tx, ty + 2.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.lineTo(0, 1.8); ctx.lineWidth = 0.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-1.3, -0.6); ctx.quadraticCurveTo(0, -1.2, 1.3, -0.6); ctx.quadraticCurveTo(0.4, 1, 0, 1); ctx.quadraticCurveTo(-0.4, 1, -1.3, -0.6); ctx.closePath();
        ctx.fillStyle = fill; ctx.fill(); edge(ctx, fill, 0.5);
        break;
      }
      case 5: // souris : une boule rose et de grandes moustaches
        whiskers(2, 8.5, 2.4);
        ball(ctx, fill, 0.3, 0, 1.5, 1.4, 0, 0.6);
        break;
      case 6: { // moustache en guidon
        const side = (d, k) => {
          ctx.save(); ctx.scale(d * k, 1);
          ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.bezierCurveTo(1.6, -0.6, 4.2, -0.6, 5.6, 0.8); ctx.quadraticCurveTo(6.8, 1.6, 7.4, -0.4);
          ctx.quadraticCurveTo(7.8, 2.8, 4.6, 2.9); ctx.quadraticCurveTo(2, 3, 0, 2); ctx.closePath();
          ctx.fillStyle = gloss(ctx, fill, 2, 0.5, 5); ctx.fill(); edge(ctx, fill, 0.6);
          ctx.restore();
        };
        ctx.translate(0, 0.8);
        side(-1, H.front ? 1 : 0.7); side(1, H.front ? 1 : 1.1);
        break;
      }
      case 7: { // teub
        ctx.rotate(Math.sin(s.t * 3) * 0.06);
        const skin = fill;
        if (H.front) {
          ball(ctx, tint(skin, -0.08), -1.9, -0.4, 2.1, 2, 0, 0.7); ball(ctx, tint(skin, -0.08), 1.9, -0.4, 2.1, 2, 0, 0.7);
          ctx.beginPath(); ctx.roundRect(-1.6, -0.6, 3.2, 6.6, 1.6); ctx.fillStyle = gloss(ctx, skin, 0, 2, 4); ctx.fill(); edge(ctx, skin, 0.7);
          ball(ctx, tint(skin, -0.12), 0, 6.4, 2.1, 1.9, 0, 0.7);
          ctx.beginPath(); ctx.moveTo(0, 7.1); ctx.lineTo(0, 8); ctx.lineWidth = 0.5; ctx.strokeStyle = tint(skin, -0.6); ctx.stroke();
        } else {
          ball(ctx, tint(skin, -0.14), -1.2, 1.5, 2, 1.9, 0, 0.7);
          ball(ctx, tint(skin, -0.06), 0.6, 1.9, 2.1, 2, 0, 0.7);
          ctx.save(); ctx.rotate(0.2);
          ctx.beginPath(); ctx.roundRect(-0.4, -1.6, 7.4, 3.2, 1.6); ctx.fillStyle = gloss(ctx, skin, 3, -0.6, 4); ctx.fill(); edge(ctx, skin, 0.7);
          ball(ctx, tint(skin, -0.12), 7.4, 0, 2.2, 2, 0, 0.7);
          ctx.beginPath(); ctx.moveTo(9, -0.2); ctx.lineTo(9.6, 0.1); ctx.lineWidth = 0.5; ctx.strokeStyle = tint(skin, -0.6); ctx.stroke();
          ctx.restore();
        }
        break;
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- accessoires
  // Lunettes : rondes, bleues, noires, cœur. De trois quarts, le verre du fond est plus étroit et la branche dépasse derrière.
  function glasses(ctx, kind, E, front, frame = INK) {
    ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = frame;
    const lw = Math.max(0.7, E[E.length - 1][2] * 0.26);
    const box = E.map(([x, y, rx, ry], i) => {
      const k = i || front ? 1 : 0.82, r = Math.max(rx, ry);
      return kind === "round" || kind === "heart" ? { x: x - (i || front ? 0 : rx * 0.15), y, w: r * 1.1 * k, h: r * 1.1 } : { x, y: y + ry * 0.05, w: rx * 1.5 * k, h: ry * 0.95 };
    });
    for (const b of box) {
      ctx.beginPath();
      if (kind === "round") { ctx.ellipse(b.x, b.y, b.w, b.h, 0, 0, TAU); ctx.fillStyle = "rgba(200,230,255,.16)"; }
      else if (kind === "heart") {
        heart(ctx, b.x, b.y + b.h * 0.25, b.h * 2.5);
        const g = ctx.createLinearGradient(0, b.y - b.h, 0, b.y + b.h); g.addColorStop(0, "#ff9cc8"); g.addColorStop(1, "#d6246e");
        ctx.fillStyle = g;
      } else {
        ctx.roundRect(b.x - b.w, b.y - b.h, b.w * 2, b.h * 1.85, b.h * 0.6);
        const g = ctx.createLinearGradient(0, b.y - b.h, 0, b.y + b.h);
        g.addColorStop(0, kind === "blue" ? "#7ff2ff" : "#4a4f63"); g.addColorStop(1, kind === "blue" ? "#1576c9" : "#111218");
        ctx.fillStyle = g;
      }
      ctx.fill(); ctx.lineWidth = lw; ctx.stroke();
      if (kind !== "round") {
        ctx.beginPath(); ctx.moveTo(b.x - b.w * 0.6, b.y - b.h * 0.45); ctx.lineTo(b.x - b.w * 0.05, b.y - b.h * 0.45);
        ctx.lineWidth = lw * 0.8; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.stroke(); ctx.strokeStyle = frame;
      }
    }
    const [f, n] = box;
    ctx.beginPath();
    if (!n) {
      // Un seul œil (le Cyclope) : un seul verre, les branches vers les côtés.
      ctx.moveTo(f.x - f.w, f.y - f.h * 0.3); ctx.lineTo(f.x - f.w * 1.7, f.y - f.h * 0.55);
      ctx.moveTo(f.x + f.w, f.y - f.h * 0.3); ctx.lineTo(f.x + f.w * 1.7, f.y - f.h * 0.55);
      ctx.lineWidth = lw; ctx.stroke(); ctx.restore();
      return;
    }
    ctx.moveTo(f.x + f.w * 0.9, f.y - f.h * 0.3); ctx.quadraticCurveTo((f.x + n.x) / 2, f.y - f.h * 0.8, n.x - n.w * 0.9, n.y - n.h * 0.3);
    if (!front) { ctx.moveTo(f.x - f.w, f.y - f.h * 0.25); ctx.lineTo(f.x - f.w - n.w * 1.1, f.y - f.h * 0.45); }
    ctx.lineWidth = lw; ctx.stroke();
    ctx.restore();
  }
  function wear(ctx, s, H) {
    const kind = s.look.a, def = WEAR[kind];
    if (!kind || !def) return;
    if (def.glass && s.em === STYLE) return;
    if (def.dark && OWN_EYES.has(s.em)) return;
    // Le Cyclope : ses deux yeux sont au même endroit, on n'en garde qu'un (un verre, un trou dans le masque).
    const one = H.E.length > 1 && Math.abs(H.E[0][0] - H.E[1][0]) < 0.5;
    const EE = one ? [H.E[1]] : H.E;
    const [E0, E1] = one ? [H.E[1], H.E[1]] : H.E, [x, y, rx, ry] = E1, r = Math.max(rx, ry);
    ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (kind <= 4) glasses(ctx, def.glass, EE, H.front, H.frame);
    else if (kind === 5) { // monocle, et sa chaîne
      ctx.beginPath(); ctx.moveTo(x + r * 1.05, y + r * 0.8); ctx.quadraticCurveTo(x + r * 2.4, y + r * 3.4, x + r * 1.2, y + r * 4.6);
      ctx.lineWidth = Math.max(0.4, r * 0.12); ctx.strokeStyle = "#c99a2e"; ctx.stroke();
      oval(ctx, x, y, r * 1.35, r * 1.35); ctx.fillStyle = "rgba(200,230,255,.18)"; ctx.fill();
      ctx.lineWidth = Math.max(0.8, r * 0.3); ctx.strokeStyle = INK; ctx.stroke();
      ctx.lineWidth = Math.max(0.5, r * 0.17); ctx.strokeStyle = "#f0c64a"; ctx.stroke();
    } else if (kind === 6) { // cache-œil de pirate (de trois quarts, le lacet passe sur le front vers l'arrière)
      ctx.beginPath();
      ctx.moveTo(x - rx * 1.1, y - ry * 0.9); ctx.lineTo(H.x - H.rx * (H.front ? 0.97 : 0.9), H.y - H.ry * (H.front ? 0.5 : 0.62));
      if (H.front) { ctx.moveTo(x + rx * 1.2, y - ry * 0.7); ctx.lineTo(H.x + H.rx * 0.97, H.y - H.ry * 0.5); }
      ctx.lineWidth = Math.max(0.6, r * 0.22); ctx.strokeStyle = "#1d1a22"; ctx.stroke();
      oval(ctx, x, y + ry * 0.05, rx * 1.5, ry * 1.25); ctx.fillStyle = "#1d1a22"; ctx.fill();
      ctx.lineWidth = Math.max(0.5, r * 0.15); ctx.strokeStyle = INK; ctx.stroke();
      spot(ctx, x - rx * 0.5, y - ry * 0.45, rx * 0.4, ry * 0.2, "rgba(255,255,255,.22)", -0.3);
    } else if (kind === 7) { // masque de bandit, les yeux dans les trous
      const left = E0[0] - E0[2] * (H.front ? 2 : 2.4), right = E1[0] + E1[2] * 2.1, top = Math.min(E0[1] - E0[3], y - ry) - ry * 0.45, bottom = Math.max(E0[1] + E0[3], y + ry) + ry * 0.35;
      ctx.beginPath(); ctx.roundRect(left, top, right - left, bottom - top, (bottom - top) * 0.45);
      for (const [ex, ey, erx, ery] of EE) { ctx.moveTo(ex + erx * 1.25, ey); ctx.ellipse(ex, ey, erx * 1.25, ery * 1.12, 0, 0, TAU); }
      ctx.fillStyle = "#1d1a22"; ctx.fill("evenodd"); ctx.lineWidth = Math.max(0.5, r * 0.15); ctx.strokeStyle = INK; ctx.stroke();
      if (!H.front) {
        ctx.beginPath(); ctx.moveTo(left + 0.5, top + (bottom - top) * 0.4);
        ctx.quadraticCurveTo(left - r * 1.6, top - r * 0.2, left - r * 2.2, top + r * 0.6); ctx.moveTo(left + 0.5, top + (bottom - top) * 0.55);
        ctx.quadraticCurveTo(left - r * 1.2, bottom + r * 0.6, left - r * 2.4, bottom + r * 0.4);
        ctx.lineWidth = Math.max(0.6, r * 0.3); ctx.strokeStyle = "#1d1a22"; ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- queues
  function tail(ctx, s, T, col) {
    const kind = s.look.q, def = TAILS[kind];
    if (!kind || !def) return;
    const fill = paint(s.look.qc, def.natural || col), t = s.t, walk = s.pose === "walk" ? s.speed || 0 : 0;
    // Une queue qui part vers le haut se relève encore (chat, diable) ; vers le bas (assis, couché), elle s'enroule devant.
    const rise = Math.cos(T.a) < 0 ? (Math.sin(T.a) < 0 ? -1 : 1) : 0;
    // Elle traîne derrière la course, et dépasse un peu quand on s'arrête (reflexes.js).
    const drag = (s.sway || 0) * (s.face || 1) * Math.cos(T.a);
    if (drag) T = { ...T, a: T.a + drag * 0.6 };
    const line = (n, len, a0, curl, amp, sp, ph = 0.6) => {
      const p = [[0, 0]];
      for (let i = 0; i < n; i++) p.push(toward(p[i][0], p[i][1], a0 + curl * i + amp * Math.sin(t * sp - i * ph), len));
      return p;
    };
    // Une queue touffue : des ronds qui se chevauchent, contour d'abord puis l'intérieur.
    const fluff = (pts, radii, color, tip = 0) => {
      pts.forEach((p, i) => { oval(ctx, p[0], p[1], radii[i] + 1.1, radii[i] + 1.1); ctx.fillStyle = tint(color, -0.62); ctx.fill(); });
      pts.forEach((p, i) => { const c = i >= pts.length - tip ? "#fffaf6" : color; oval(ctx, p[0], p[1], radii[i], radii[i]); ctx.fillStyle = gloss(ctx, c, p[0], p[1], radii[i]); ctx.fill(); });
    };
    ctx.save(); ctx.translate(T.x, T.y); ctx.scale(T.u || 1, T.u || 1);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    switch (kind) {
      case 1: taper(ctx, line(9, 2.7, T.a, rise ? 0.17 * rise : 0.24, 0.15 + 0.12 * walk, 2.4 + 2 * walk), 4.4, 2.6, fill); break;
      case 2: { // chien : courte, elle remue vite
        const wag = Math.sin(t * (walk ? 16 : 9)) * 0.35;
        taper(ctx, line(5, 2.5, T.a + 0.35 + wag, 0.12, 0, 0), 4.2, 2.4, fill);
        break;
      }
      case 3: { // cochon : en tire-bouchon
        const d = [Math.sin(T.a), Math.cos(T.a)], n = [Math.cos(T.a), -Math.sin(T.a)], spin = Math.sin(t * 3) * 0.25, pts = [[0, 0]];
        for (let i = 0; i <= 18; i++) {
          const q = i / 18 * Math.PI * 2.4 + spin, r = 2.1 * (1 - i / 40), along = 1.4 + i * 0.36;
          pts.push([d[0] * along + (n[0] * Math.cos(q) + d[0] * Math.sin(q)) * r - n[0] * 2.1, d[1] * along + (n[1] * Math.cos(q) + d[1] * Math.sin(q)) * r - n[1] * 2.1]);
        }
        taper(ctx, pts, 2.6, 1.8, fill);
        break;
      }
      case 4: { // lapin : un pompon
        const c = toward(0, 0, T.a, 2.2), puffs = [[0, 0, 3.2]];
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.4; puffs.push([Math.cos(a) * 2.2, Math.sin(a) * 2.2, 1.9]); }
        ctx.translate(c[0], c[1]); ctx.rotate(Math.sin(t * 5) * 0.08);
        for (const [x, y, r] of puffs) { oval(ctx, x, y, r + 1, r + 1); ctx.fillStyle = tint(fill, -0.55); ctx.fill(); }
        for (const [x, y, r] of puffs) spot(ctx, x, y, r, r, fill);
        spot(ctx, -1.2, -1.3, 1.4, 1, "rgba(255,255,255,.6)", -0.4);
        break;
      }
      case 5: taper(ctx, line(12, 2.6, T.a, 0.1, 0.22 + 0.1 * walk, 3 + 2 * walk), 2.2, 0.8, fill); break;
      case 6: fluff(line(6, 2.9, T.a + 0.15, 0.17, 0.1 + 0.08 * walk, 2.4 + 2 * walk), [2.3, 3.5, 4.4, 4.8, 4.4, 3.2, 1.9], fill, 2); break;
      case 7: { // diable : fine, avec un fer de lance au bout
        const play = s.mimic?.tail || 0;
        const curl = play * Math.sin(s.t * 7);
        const pts = line(8, 2.8, T.a + .31 * curl, (rise ? .2 * rise : .28) - .09 * curl, .2 + .26 * play, 3);
        taper(ctx, pts, 1.9, 1.4, fill);
        const e = pts[pts.length - 1], b = pts[pts.length - 2], dir = Math.atan2(e[1] - b[1], e[0] - b[0]);
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(dir);
        ctx.beginPath(); ctx.moveTo(4.6, 0); ctx.quadraticCurveTo(1.6, -1, 0, -2.8); ctx.quadraticCurveTo(-0.4, -0.6, -1, 0); ctx.quadraticCurveTo(-0.4, 0.6, 0, 2.8); ctx.quadraticCurveTo(1.6, 1, 4.6, 0); ctx.closePath();
        ctx.fillStyle = gloss(ctx, fill, 1.5, 0, 3); ctx.fill(); edge(ctx, fill, 0.9);
        ctx.restore();
        break;
      }
    }
    ctx.restore();
  }

  // La tenue d'un PNJ (look.dress, posée par sa carte), sinon, à Noël, le vestiaire d'hiver du joueur (habits.js).
  const outfit = (look) => (typeof look?.dress === "function" ? look.dress : window.WorldHabits?.forLook?.(look));

  // Ce qui dépasse au-dessus du crâne (unités de chapeau, la tête fait 40 de large).
  const rise = (look) => EARS[look?.o]?.rise || 0;

  window.WorldParts = {
    EYES, EARS, NOSES, TAILS, WEAR, PAINT, outfit,
    // Derrière la tête : les oreilles.
    back: (ctx, s, H, col) => ears(ctx, s, H, col, false),
    // Devant le visage, avant le chapeau : l'oreille tombante de devant, le nez, l'accessoire.
    front(ctx, s, H, col) {
      ears(ctx, s, H, col, true); nose(ctx, s, H, col); wear(ctx, s, H);
      // La tenue (bonnet, écharpe…), dans le repère du corps.
      const dress = outfit(s.look);
      if (dress) dress(ctx, s, H, col);
      else s.collar = null;
      const m = s.mimic;
      if (m && (m.flake != null || m.nap || m.knock != null)) window.WorldMimics.detail(ctx, s, H);
    },
    // De dos (l'œuf qui grimpe) : le bonnet et le tour de l'écharpe, sans le pan ni les lunettes.
    backWear(ctx, s, H) {
      const dress = outfit(s.look);
      if (dress) dress(ctx, { ...s, back: true }, H);
    },
    // Le haut (doudoune, pull), juste après le corps : B, la silhouette et le cou du perso (voir habits.js, coat).
    coat(ctx, s, B) {
      const dress = outfit(s.look);
      if (dress?.coat) dress.coat(ctx, s, B);
    },
    // La couleur des manches quand on porte un haut, sinon fallback (k : plus sombre pour le bras de derrière).
    sleeve: (s, fallback, k = 0) => outfit(s.look)?.sleeve?.(k) || fallback,
    tail,
    glasses,
    rise,
    IRIS,
    iris,
    FANCY,
    paintIris,
    EYE_SHAPES,
    eyeShape,
    shapePath,
    shapeExtra,
    lashes,
  };
})();
