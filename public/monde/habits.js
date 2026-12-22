/* Les habits d'hiver : bonnets, chapka, bandeau, cache-oreilles, lunettes de ski, écharpes, snood, doudoune, pull
   jacquard. Dessinés pour TOUS les persos (le Haricot, le Kafantôme, le Minou, le Gloop, le Bidule, Mochi, et ceux de
   l'œuf) : chaque pièce se cale sur le perso, pas sur une forme fixe. Le bonnet sur sa tête (H, donné par persos.js à
   parts.js, et sa coupe : FIT) ; le haut et l'écharpe sur sa silhouette et son cou (B, qu'il donne à WorldParts.coat
   juste après avoir peint son corps).
   Les joueurs les gagnent sous les sapins (noel.js) et les portent à Noël (Apparence → Hiver) ; les invités de la
   veillée du Chalet aussi (maps/chalet.js). WorldHabits.dress(tenue) rend la fonction de dessin (look.dress).
   Une tenue : { hat, hatColor, hatColor2, pom, scarf, scarfColor, scarfStripe, top, topColor, topColor2, goggles }. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const WOOL = "#f4efe6";
  const shade = (hex, k) => window.WorldArt?.shade?.(hex, k) || hex;
  const ink = (ctx, w) => { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.stroke(); };
  const mix = (a, b, k) => a + (b - a) * k;

  // Ce qu'on peut porter (pour l'inventaire à venir) : id, nom, emplacement.
  const CATALOG = [
    { id: "bonnet", name: "Bonnet à pompon", slot: "hat" },
    { id: "bonnet-long", name: "Bonnet de lutin", slot: "hat" },
    { id: "chapka", name: "Chapka", slot: "hat" },
    { id: "bandeau", name: "Bandeau tricoté", slot: "hat" },
    { id: "cache-oreilles", name: "Cache-oreilles en fourrure", slot: "hat" },
    { id: "lunettes", name: "Lunettes de ski", slot: "face" },
    { id: "echarpe", name: "Écharpe rayée", slot: "neck" },
    { id: "snood", name: "Snood en grosse maille", slot: "neck" },
    { id: "doudoune", name: "Doudoune", slot: "top" },
    { id: "pull", name: "Pull jacquard", slot: "top" },
  ];

  // ---------- La tête ----------
  // La largeur du crâne de chaque perso, là où se pose un chapeau (les mêmes que les chapeaux de persos.js) : le Haricot,
  // le Kafantôme, le Minou, le Gloop, le Bidule, Mochi.
  const HEAD_W = { 2: 24, 3: 27, 4: 21, 5: 21, 6: 27, 7: 22 };
  // Repère de la tête : (0, 0) au sommet du crâne, au milieu ; x vers le visage ; une seule échelle (le Haricot = 1), pour
  // que rien ne s'étire sur une tête ovale (le Gloop).
  // Chaque perso a sa coupe : les chats (le Minou, Mochi) ont des oreilles tricotées, le Bidule son antenne qui sort du
  // bonnet ; les persos de l'œuf (vus de face, le crâne en pointe) l'ont plus petit et enfoncé, symétrique.
  // Le Petit gris (9) a de grands yeux tout en haut : son bonnet reste plus haut.
  // ear : de combien les oreillettes et les cache-oreilles s'écartent (vers l'arrière de profil, vers l'extérieur de face)
  // pour ne pas cacher un œil ou l'écran.
  const FIT = { 4: { cat: true }, 6: { robot: true, ear: -4 }, 7: { cat: true, ear: -3.4 }, 9: { k: 0.74, dy: 1.6, ear: 5.5, muff: { ear: 4.6, y: 9.5, k: 0.8, top: -2.2 } } };
  const EGG_FIT = { k: 0.75, dy: 7 };
  function headFrame(ctx, H, p, draw) {
    const fit = { ...(H.front ? EGG_FIT : null), ...FIT[p], front: Boolean(H.front) };
    const u = ((HEAD_W[p] || H.rx * 2 - 1) / 24) * (fit.k || 1);
    // De quoi retrouver la vraie tête depuis ce repère (le cache-oreilles en suit le contour).
    Object.assign(fit, { H, p, u, tx: H.x, ty: H.y - H.ry + (0.5 + (fit.dy || 0)) * u });
    ctx.save();
    ctx.translate(H.x, H.y - H.ry + (0.5 + (fit.dy || 0)) * u);
    ctx.scale(u, u);
    draw(12.5, fit);
    ctx.restore();
  }
  // Dans le repère du bonnet, un cristal se pose sur la laine, se tasse et fond.
  function snowflake(ctx, time, x, y, scale = 1) {
    if (time == null) return;
    const age = time % 5.8;
    if (age > 4.2) return;
    const fall = Math.max(0, 1 - age / 0.85);
    const melt = Math.min(1, (4.2 - age) / 1.6);
    ctx.save();
    ctx.translate(x + 2.5 * Math.sin(fall * 4), y - fall * 12);
    ctx.rotate(fall * 2.8);
    ctx.scale(scale * melt, scale * melt * (0.65 + 0.35 * fall));
    ctx.globalAlpha *= Math.min(1, age * 5, melt * 2);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(-2, 0);
      ctx.lineTo(2, 0);
      ctx.rotate(Math.PI / 3);
    }
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "rgba(54,110,164,.45)";
    ctx.stroke();
    ctx.lineWidth = 1.05;
    ctx.strokeStyle = "#f4ffff";
    ctx.stroke();
    ctx.restore();
  }

  // La calotte d'un bonnet : du front (y = 6) au-dessus du crâne (y = -14).
  function dome(ctx, w, top = -14.6) {
    ctx.beginPath();
    ctx.moveTo(-w, 4);
    ctx.bezierCurveTo(-w - 0.6, -7, -w * 0.5, top, 0, top);
    ctx.bezierCurveTo(w * 0.6, top, w + 0.6, -7, w + 0.4, 4);
    ctx.closePath();
  }
  function knit(ctx, w, color, light, dark) {
    const g = ctx.createLinearGradient(-w, -14, w, 4);
    g.addColorStop(0, light);
    g.addColorStop(0.55, color);
    g.addColorStop(1, dark);
    return g;
  }
  function pompon(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      ctx.arc(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.74, r * 0.48, 0, TAU);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ink(ctx, 1);
    ctx.fillStyle = "rgba(0, 0, 0, .12)";
    ctx.beginPath();
    ctx.arc(x + r * 0.3, y + r * 0.3, r * 0.45, 0, TAU);
    ctx.fill();
  }
  // Le revers : il fait le tour de la tête, vu un peu d'en haut (un ∪ dont le creux est côté visage), côtelé.
  function cuff(ctx, w, color, fit) {
    const lo = fit?.front ? 0 : w * 0.3;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(-w - 0.8, -2.8);
      ctx.quadraticCurveTo(lo, 0.4, w + 0.8, -2.8);
      ctx.quadraticCurveTo(w + 2, 0.6, w + 0.4, 4);
      ctx.quadraticCurveTo(lo, 7.8, -w - 0.4, 4);
      ctx.quadraticCurveTo(-w - 2, 0.6, -w - 0.8, -2.8);
      ctx.closePath();
    };
    path();
    const g = ctx.createLinearGradient(0, -3, 0, 7);
    g.addColorStop(0, shade(color, 0.12));
    g.addColorStop(1, shade(color, -0.16));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Les côtes suivent la courbe du revers (plus serrées vers les bords, qui tournent).
    ctx.strokeStyle = "rgba(90, 60, 40, .32)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = -7; i <= 7; i += 1) {
      const q = i / 7;
      const x = lo * (1 - q * q) + Math.sin(q * Math.PI / 2) * (w + 1);
      const dip = 3.2 * (1 - q * q);
      ctx.moveTo(x, -3 + dip);
      ctx.lineTo(x + q * 0.6, 4.4 + dip);
    }
    ctx.stroke();
    ctx.restore();
    path();
    ink(ctx, 1.2);
  }
  // Les côtes de la maille, de fines lignes qui montent vers le sommet.
  function ribs(ctx, w) {
    ctx.strokeStyle = "rgba(0, 0, 0, .1)";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = -5; i <= 5; i += 1) {
      const x = (i / 5) * (w + 1);
      ctx.moveTo(x, 4);
      ctx.quadraticCurveTo(x * 1.02, -8, x * 0.25, -15);
    }
    ctx.stroke();
  }
  // Une oreille de chat tricotée, l'intérieur dans la couleur du revers.
  function catEar(ctx, x, y, tilt, color, inner) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-5.2, 3);
    ctx.quadraticCurveTo(-3.6, -5.4, -0.4, -9.6);
    ctx.quadraticCurveTo(2.4, -5.4, 5.2, 3);
    ctx.closePath();
    ctx.fillStyle = knit(ctx, 5, color, shade(color, 0.3), shade(color, -0.35));
    ctx.fill();
    ink(ctx, 1.2);
    ctx.beginPath();
    ctx.moveTo(-2.6, 1.6);
    ctx.quadraticCurveTo(-1.8, -3.4, -0.4, -6);
    ctx.quadraticCurveTo(1.2, -3.4, 2.6, 1.6);
    ctx.closePath();
    ctx.fillStyle = inner;
    ctx.fill();
    ctx.restore();
  }
  // L'antenne du Bidule passe au travers du bonnet : un ressort, sa diode qui clignote.
  function antenna(ctx, t) {
    ctx.beginPath();
    ctx.moveTo(0.4, -14.4);
    for (let k = 1; k <= 6; k += 1) ctx.lineTo(0.4 + (k % 2 ? 1.1 : -1.1), -14.4 - k * 1.15);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#6a7282";
    ctx.stroke();
    const on = Math.sin(t * 4) > 0;
    if (on) {
      ctx.fillStyle = "rgba(255, 92, 138, .28)";
      ctx.beginPath();
      ctx.arc(0.4, -22.6, 4.6, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0.4, -22.6, 2.4, 0, TAU);
    ctx.fillStyle = on ? "#ff5c8a" : "#7a2440";
    ctx.fill();
    ink(ctx, 1);
    ctx.fillStyle = "rgba(255, 255, 255, .6)";
    ctx.beginPath();
    ctx.arc(-0.3, -23.3, 0.8, 0, TAU);
    ctx.fill();
  }
  // Une moumoute de cache-oreilles : un gros coussin ovale de fourrure longue et soyeuse. Le bord n'est pas un trait net :
  // des mèches fines le débordent tout autour ; dedans, le poil est peigné vers le bas, clair en haut, plus sombre en bas.
  function muff(ctx, x, y, rx, ry, color, seed, t) {
    const rnd = (k) => { const v = Math.sin(seed * 91.7 + k * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const breeze = Math.sin(t * 1.8 + seed) * 0.05;
    const n = 22;
    const edge = (grow = 0) => {
      ctx.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const a = (i / n) * TAU, am = ((i - 0.5) / n) * TAU;
        const px = x + Math.cos(a) * (rx + grow), py = y + Math.sin(a) * (ry + grow);
        const bump = 1.07 + rnd(i % n) * 0.05;
        if (!i) ctx.moveTo(px, py);
        else ctx.quadraticCurveTo(x + Math.cos(am) * (rx + grow) * bump, y + Math.sin(am) * (ry + grow) * bump, px, py);
      }
      ctx.closePath();
    };
    const light = shade(color, 0.4), dark = shade(color, -0.32);
    edge();
    const g = ctx.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 0.5, x, y, Math.max(rx, ry) * 1.15);
    g.addColorStop(0, light);
    g.addColorStop(0.6, color);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.fill();
    ink(ctx, 1);
    // Les mèches du bord : de fines touffes qui sortent du contour (elles en mangent une partie), dans le sens du poil.
    ctx.lineCap = "round";
    for (let k = 0; k < 28; k += 1) {
      const a = (k / 28) * TAU + rnd(k + 60) * 0.12 + breeze;
      const ex = x + Math.cos(a) * rx * 0.9, ey = y + Math.sin(a) * ry * 0.9;
      const len = 1.3 + rnd(k + 70) * 1.3;
      const droop = 0.35;   // le poil retombe un peu
      const dx = Math.cos(a), dy = Math.sin(a) + droop;
      const l = Math.hypot(dx, dy);
      const tx = ex + (dx / l) * len, ty = ey + (dy / l) * len;
      const top = Math.sin(a) < -0.2;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.quadraticCurveTo(ex + (dx / l) * len * 0.6 + Math.sin(a) * 0.5, ey + (dy / l) * len * 0.6, tx, ty);
      ctx.lineWidth = 2.3;
      ctx.strokeStyle = top ? shade(color, 0.1) : shade(color, -0.14);
      ctx.stroke();
    }
    // Dedans : le poil peigné, en longues virgules qui tombent, et un reflet soyeux.
    ctx.save();
    edge();
    ctx.clip();
    for (let k = 0; k < 30; k += 1) {
      const sx = x + (rnd(k + 100) - 0.5) * rx * 1.8, sy = y + (rnd(k + 200) - 0.6) * ry * 1.8;
      const len = 2.4 + rnd(k + 300) * 2.4;
      const bend = (sx - x) / rx * 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + bend, sy + len * 0.6, sx + bend * 1.6, sy + len);
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = sy < y - ry * 0.1 ? "rgba(255, 255, 255, .38)" : "rgba(30, 15, 25, .16)";
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255, 255, 255, .25)";
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.28, y - ry * 0.42, rx * 0.4, ry * 0.24, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  const HATS = {
    // Le bonnet à pompon : une bande à zigzags, des points, un revers, un gros pompon.
    bonnet(ctx, o, w, t, run, fit) {
      const color = o.hatColor;
      // Les chats : deux oreilles tricotées sur la calotte (leurs vraies oreilles sont dedans), pas de pompon.
      if (fit?.cat) for (const [x, tilt] of [[-6.4, -0.32], [4.8, 0.26]]) catEar(ctx, x, -10.5, tilt, color, o.hatColor2 || WOOL);
      dome(ctx, w);
      ctx.fillStyle = knit(ctx, w, color, shade(color, 0.3), shade(color, -0.35));
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = o.hatColor2 || WOOL;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= 9; i += 1) ctx[i ? "lineTo" : "moveTo"](-w - 1 + i * (w * 2 + 2) / 9, i % 2 ? -7.4 : -4.6);
      ctx.stroke();
      ctx.fillStyle = o.hatColor2 || WOOL;
      for (let x = -w + 2; x < w; x += 3.8) {
        ctx.beginPath();
        ctx.arc(x, -10.6, 0.75, 0, TAU);
        ctx.fill();
      }
      ribs(ctx, w);
      ctx.restore();
      dome(ctx, w);
      ink(ctx, 1.3);
      cuff(ctx, w, o.hatColor2 || WOOL, fit);
      if (fit?.robot) antenna(ctx, t);
      else if (!fit?.cat) pompon(ctx, 0.4, -17.4 - run * Math.abs(Math.sin(t * 9)) * 1.4, 4.6, o.pom || WOOL);
    },
    // Le bonnet de lutin : un cône de feutre très haut, rayé, dont la pointe s'enroule vers l'arrière ; un grelot doré au
    // bout, et un col en pointes de feutre (pas de revers en laine ni de pompon : ce n'est pas un bonnet de Père Noël).
    "bonnet-long"(ctx, o, w, t, run, fit) {
      const color = o.hatColor;
      const trim = o.hatColor2 || WOOL;
      const sway = Math.sin(t * 2.2) * 1.4 - run * 2.6;
      const lift = run * 1.6;
      const hook = [-13.6 + sway, -27.2 - lift];          // le bout de la pointe enroulée, où pend le grelot
      const shape = () => {
        ctx.beginPath();
        ctx.moveTo(w + 0.2, 1);
        ctx.bezierCurveTo(w + 0.6, -9, 3.5, -21, -5 + sway * 0.7, -29.5 - lift);
        // La pointe qui s'enroule : elle passe par-dessus et retombe.
        ctx.bezierCurveTo(-9 + sway, -33.4 - lift, -15.4 + sway, -31.6 - lift, hook[0], hook[1]);
        ctx.quadraticCurveTo(-12.8 + sway, -28.6 - lift, -10.2 + sway * 0.8, -27.2 - lift);
        ctx.bezierCurveTo(-8.6 + sway * 0.5, -21 - lift * 0.5, -w - 0.8, -11, -w - 0.2, 1);
        ctx.closePath();
      };
      shape();
      ctx.fillStyle = knit(ctx, w, color, shade(color, 0.28), shade(color, -0.32));
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Deux rayures en biais, de la couleur du col, et l'ombre du creux de la pointe.
      ctx.fillStyle = trim;
      for (const y0 of [-9.5, -19.5]) {
        ctx.beginPath();
        ctx.moveTo(-w - 4, y0 + 3.4);
        ctx.lineTo(w + 4, y0 - 1.6);
        ctx.lineTo(w + 4, y0 + 2.2);
        ctx.lineTo(-w - 4, y0 + 7.2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(0, 0, 0, .16)";
      ctx.beginPath();
      ctx.ellipse(-9 + sway * 0.8, -28.4 - lift, 4.2, 2, -0.5, 0, TAU);
      ctx.fill();
      // Un reflet le long du devant, et les points de couture du feutre.
      ctx.strokeStyle = "rgba(255, 255, 255, .28)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w - 1.4, -2);
      ctx.bezierCurveTo(w - 1.6, -10, 2.6, -19, -4 + sway * 0.7, -27 - lift);
      ctx.stroke();
      ctx.strokeStyle = "rgba(0, 0, 0, .28)";
      ctx.lineWidth = 0.6;
      ctx.setLineDash([1.2, 1.4]);
      ctx.beginPath();
      ctx.moveTo(-w + 1.6, -2);
      ctx.bezierCurveTo(-w + 0.6, -11, -7.6 + sway * 0.5, -20 - lift * 0.5, -9 + sway * 0.8, -26 - lift);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      shape();
      ink(ctx, 1.3);
      // Le grelot : une boule dorée qui se balance, sa fente, son reflet.
      const bx = hook[0] - 0.6 + Math.sin(t * 4.4) * 0.6, by = hook[1] + 3.6;
      ctx.beginPath();
      ctx.moveTo(hook[0], hook[1]);
      ctx.lineTo(bx, by - 2.6);
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, 2.9, 0, TAU);
      const gold = ctx.createRadialGradient(bx - 1, by - 1.2, 0.3, bx, by, 3);
      gold.addColorStop(0, "#fff3b0");
      gold.addColorStop(0.5, "#f2c230");
      gold.addColorStop(1, "#b07a10");
      ctx.fillStyle = gold;
      ctx.fill();
      ink(ctx, 1);
      ctx.beginPath();
      ctx.moveTo(bx - 1.6, by + 0.6);
      ctx.lineTo(bx + 1.6, by + 0.6);
      ctx.moveTo(bx, by + 0.6);
      ctx.lineTo(bx, by + 2.4);
      ctx.lineWidth = 0.7;
      ctx.stroke();
      // Le col : une bande de feutre et ses pointes qui retombent sur le front, chacune son petit reflet.
      const lo = fit?.front ? 0 : w * 0.3;
      const n = 5;
      const span = w * 2 + 2;
      const collar = () => {
        ctx.beginPath();
        ctx.moveTo(-w - 1, -2.6);
        ctx.quadraticCurveTo(lo, 0.8, w + 1, -2.6);
        ctx.lineTo(w + 1.1, 1);
        // Les pointes, larges et arrondies au bout (des feuilles de feutre), qui suivent le tour de tête.
        for (let i = n; i > 0; i -= 1) {
          const x0 = -w - 1 + (i / n) * span, x1 = -w - 1 + ((i - 1) / n) * span, xm = (x0 + x1) / 2;
          const q = (xm + w + 1) / span;
          const dip = 2.6 * (1 - (q * 2 - 1) ** 2) * (lo ? 1 : 0.7);
          ctx.quadraticCurveTo(x0 - span / n * 0.12, 3.4 + dip, xm, 5 + dip);
          ctx.quadraticCurveTo(x1 + span / n * 0.12, 3.4 + dip, x1, 1 + dip * 0.6);
        }
        ctx.closePath();
      };
      collar();
      const g = ctx.createLinearGradient(0, -3, 0, 8);
      g.addColorStop(0, shade(trim, 0.1));
      g.addColorStop(1, shade(trim, -0.18));
      ctx.fillStyle = g;
      ctx.fill();
      ink(ctx, 1.1);
    },
    // La chapka : de la fourrure tout autour, le dessus en cuir, les oreillettes qui pendent.
    chapka(ctx, o, w, t, run, fit) {
      const fur = o.hatColor2 || "#e9e0d0";
      const leather = o.hatColor;
      const flap = Math.sin(t * 3) * 0.6;
      // Les oreillettes, sur les oreilles : de profil, une seule (l'autre est cachée par la tête) ; de face, les deux.
      for (const side of fit?.front ? [-1, 1] : [-1]) {
        ctx.beginPath();
        const fx = fit?.front ? side * (w + 2.4 + (fit.ear || 0)) : -w + 2 + (fit?.ear || 0);
        ctx.ellipse(fx, 9 + flap * side, fit?.front ? 3.8 : 4.6, fit?.front ? 7 : 8, -0.15 * side, 0, TAU);
        ctx.fillStyle = fur;
        ctx.fill();
        ink(ctx, 1.1);
        ctx.strokeStyle = "rgba(120, 100, 80, .35)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (let k = -1; k <= 1; k += 1) { ctx.moveTo(fx + k * 1.4, 5 + flap); ctx.lineTo(fx + k * 1.6, 14 + flap); }
        ctx.stroke();
      }
      dome(ctx, w * 0.95, -13);
      ctx.fillStyle = knit(ctx, w, leather, shade(leather, 0.25), shade(leather, -0.35));
      ctx.fill();
      ink(ctx, 1.3);
      ctx.strokeStyle = "rgba(0, 0, 0, .25)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(0, -3);
      ctx.stroke();
      // Le bourrelet de fourrure : il fait le tour de la tête (un ∪, comme le revers d'un bonnet), festonné en haut, poils
      // peignés, un reflet.
      const lo = fit?.front ? 0 : w * 0.3;
      const roll = () => {
        ctx.beginPath();
        ctx.moveTo(-w - 1.8, -2.4);
        const n = 9;
        for (let i = 1; i <= n; i += 1) {
          const q = i / n;
          const x = -w - 1.8 + q * (w * 2 + 3.6);
          const k = (x - lo) / (w + 2);
          const y = -2.4 + 3 * (1 - Math.min(1, k * k));
          ctx.quadraticCurveTo(x - (w * 2 + 3.6) / n / 2, y - 2.6, x, y);
        }
        ctx.quadraticCurveTo(w + 3.4, 1.4, w + 1.2, 5.8);
        ctx.quadraticCurveTo(lo, 10, -w - 1.2, 5.8);
        ctx.quadraticCurveTo(-w - 3.4, 1.4, -w - 1.8, -2.4);
        ctx.closePath();
      };
      roll();
      const fg = ctx.createLinearGradient(0, -4, 0, 9);
      fg.addColorStop(0, shade(fur, 0.1));
      fg.addColorStop(1, shade(fur, -0.2));
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 22; i += 1) {
        const q = i / 21;
        const x = -w - 1 + q * (w * 2 + 2);
        const k = (x - lo) / (w + 2);
        const y = 3 * (1 - Math.min(1, k * k));
        ctx.strokeStyle = i % 2 ? "rgba(120, 96, 70, .35)" : "rgba(255, 255, 255, .45)";
        ctx.beginPath();
        ctx.moveTo(x, y - 2 + (i % 3) * 0.8);
        ctx.quadraticCurveTo(x + 0.8, y + 0.4, x + 0.2, y + 2.4 + (i % 2));
        ctx.stroke();
      }
      ctx.restore();
      roll();
      ink(ctx, 1.2);
    },
    // Le bandeau tricoté : il couvre les oreilles, le crâne reste à l'air.
    bandeau(ctx, o, w, t, run, fit) {
      const color = o.hatColor;
      const lo = fit?.front ? 0 : w * 0.3;
      ctx.beginPath();
      ctx.moveTo(-w - 1.4, -0.6);
      ctx.quadraticCurveTo(lo, 3, w + 1.4, -0.6);
      ctx.quadraticCurveTo(w + 2.6, 3, w + 1.2, 6.6);
      ctx.quadraticCurveTo(lo, 10.6, -w - 1.2, 6.6);
      ctx.quadraticCurveTo(-w - 2.6, 3, -w - 1.4, -0.6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = shade(color, -0.3);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let x = -w; x < w + 2; x += 2.6) {
        const q = Math.max(-1, Math.min(1, (x - lo) / (w + 2)));
        ctx.moveTo(x, -1 + 2.6 * (1 - q * q));
        ctx.lineTo(x + q * 0.8, 7 + 2.6 * (1 - q * q));
      }
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-w - 1.4, -0.6);
      ctx.quadraticCurveTo(lo, 3, w + 1.4, -0.6);
      ctx.quadraticCurveTo(w + 2.6, 3, w + 1.2, 6.6);
      ctx.quadraticCurveTo(lo, 10.6, -w - 1.2, 6.6);
      ctx.quadraticCurveTo(-w - 2.6, 3, -w - 1.4, -0.6);
      ctx.closePath();
      ink(ctx, 1.2);
      // La torsade, sur le côté : la bande pincée, deux plis qui s'évasent de part et d'autre.
      const knot = shade(color, 0.14);
      const kx = -w * 0.45;
      ctx.save();
      ctx.translate(0, 2.4 * (1 - Math.pow((kx - lo) / (w + 2), 2)) + 0.6);
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(kx, -0.8);
        ctx.quadraticCurveTo(kx + d * 3.6, -2.4 + d * 0.3, kx + d * 4.2, 1.4);
        ctx.quadraticCurveTo(kx + d * 3.4, 4.8, kx, 3.6);
        ctx.closePath();
        ctx.fillStyle = knot;
        ctx.fill();
        ink(ctx, 0.9);
        ctx.strokeStyle = "rgba(0, 0, 0, .2)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(kx + d * 0.8, 0.2);
        ctx.quadraticCurveTo(kx + d * 2.6, 0.6, kx + d * 3.4, 1.6);
        ctx.moveTo(kx + d * 0.8, 2.6);
        ctx.quadraticCurveTo(kx + d * 2.4, 2.8, kx + d * 3.2, 2.2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.roundRect(kx - 1.3, -1.4, 2.6, 5.6, 1.2);
      ctx.fillStyle = shade(color, 0.04);
      ctx.fill();
      ink(ctx, 0.9);
      ctx.strokeStyle = "rgba(255, 255, 255, .35)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(kx - 0.7, 0);
      ctx.lineTo(kx + 0.6, 1.4);
      ctx.moveTo(kx - 0.7, 2);
      ctx.lineTo(kx + 0.6, 3.4);
      ctx.stroke();
      ctx.restore();
    },
    // Les cache-oreilles : un arceau fin et lisse qui passe sur le crâne, et deux grosses moumoutes ovales sur les oreilles
    // (de profil, l'autre est derrière la tête : elle ne cache pas les yeux).
    "cache-oreilles"(ctx, o, w, t, run, fit) {
      const front = fit?.front;
      // Le Petit gris : sa grosse tête n'a pas d'oreilles qui dépassent, les moumoutes se posent contre elle, plus petites.
      const mf = fit?.muff || {};
      const e = mf.ear ?? fit?.ear ?? 0;
      const mk = mf.k || 1;
      const my = mf.y || (front ? 11.4 : 10);
      const mx = front ? w + 3.8 + e : -w + 2.6 + e;
      const color = o.hatColor;
      // L'arceau : il suit le haut du crâne d'un peu au-dessus, fin, de la couleur des moumoutes, un reflet dessus.
      const arch = () => {
        ctx.beginPath();
        if (front && mf.top != null) {
          // Le Petit gris : l'arceau épouse le haut de son crâne large (un quart d'ellipse de chaque côté).
          const tp = mf.top, yb = my - 6.4, cx = mx - 1.2;
          ctx.moveTo(-mx, yb); ctx.bezierCurveTo(-cx, yb - (yb - tp) * 0.62, -cx * 0.55, tp, 0, tp);
          ctx.bezierCurveTo(cx * 0.55, tp, cx, yb - (yb - tp) * 0.62, mx, yb);
        } else if (front) { ctx.moveTo(-mx, my - 6.4); ctx.bezierCurveTo(-mx - 0.4, -6.5, -w * 0.55, -6.2, 0, -6.2); ctx.bezierCurveTo(w * 0.55, -6.2, mx + 0.4, -6.5, mx, my - 6.4); }
        else { ctx.moveTo(mx, 4); ctx.bezierCurveTo(mx - 1, -2.5, mx + 2.5, -5.5, mx + 7.5, -5.6); }
      };
      ctx.lineCap = "round";
      if (front && fit.H) {
        // De face : l'arceau, c'est le contour du crâne lui-même, un peu agrandi, coupé sous le haut des moumoutes.
        const { H, p, u } = fit;
        const k = 1 + (1.5 * u) / Math.min(H.rx, H.ry);
        const cut = my - 3.5;
        const band = (lw, col, dy = 0) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(-60, -80, 120, cut + 80);
          ctx.clip();
          ctx.translate(0, dy);
          ctx.scale(1 / u, 1 / u);
          ctx.translate(-fit.tx, -fit.ty);
          ctx.translate(H.x, H.y);
          ctx.scale(k, k);
          ctx.translate(-H.x, -H.y);
          skull(ctx, H, p);
          ctx.lineWidth = (lw * u) / k;
          ctx.strokeStyle = col;
          ctx.stroke();
          ctx.restore();
        };
        band(3.4, INK);
        band(1.8, shade(color, -0.12));
        band(0.6, "rgba(255, 255, 255, .55)", -0.45);
      } else {
        arch(); ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
        arch(); ctx.lineWidth = 1.8; ctx.strokeStyle = shade(color, -0.12); ctx.stroke();
        ctx.save(); ctx.translate(0, -0.45);
        arch(); ctx.lineWidth = 0.6; ctx.strokeStyle = "rgba(255, 255, 255, .55)"; ctx.stroke();
        ctx.restore();
      }
      // Les moumoutes, grosses : elles couvrent l'oreille, plus hautes que larges.
      for (const [x, seed] of front ? [[-mx, 1], [mx, 2]] : [[mx, 3]]) muff(ctx, x, my, (front ? 6.6 : 7.4) * mk, (front ? 8.4 : 9.2) * mk, color, seed, t);
    },
  };
  // Le verre : un écran arrondi en dégradé, son reflet.
  function lens(ctx, o, x, y, lw, lh) {
    ctx.beginPath();
    ctx.roundRect(x, y, lw, lh, Math.min(3, lh / 2));
    const g = ctx.createLinearGradient(x, y, x + lw, y + lh);
    g.addColorStop(0, o.goggles || "#ffb347");
    g.addColorStop(0.5, "#ff5fa2");
    g.addColorStop(1, "#7a5cff");
    ctx.fillStyle = g;
    ctx.fill();
    ink(ctx, 1.3);
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.beginPath();
    ctx.ellipse(x + lw * 0.3, y + lh * 0.33, Math.min(2.2, lw * 0.2), 0.9, -0.2, 0, TAU);
    ctx.fill();
  }

  // ---------- Sur la tête nue : bandeau, lunettes (repère du corps) ----------
  // Ce qui serre la tête (et pas un bonnet posé dessus) suit son contour : on le découpe dans l'ovale de la tête H
  // (la boîte du Bidule), un rien plus grand, et ses bouts tombent pile sur le bord.
  const DOMES = new Set(["bonnet", "bonnet-long", "chapka"]);
  function headScale(H, p) {
    const fit = { ...(H.front ? EGG_FIT : null), ...FIT[p] };
    return ((HEAD_W[p] || H.rx * 2 - 1) / 24) * (fit.k || 1);
  }
  function skull(ctx, H, p, out = 0) {
    if (H.skull) { H.skull(ctx); return; }
    ctx.beginPath();
    if (FIT[p]?.robot) ctx.roundRect(H.x - H.rx - out, H.y - H.ry - out, (H.rx + out) * 2, (H.ry + out) * 2, 4 + out);
    else ctx.ellipse(H.x, H.y, H.rx + out, H.ry + out, 0, 0, TAU);
  }
  // Le haut des yeux (pour passer juste au-dessus) et la demi-largeur de la tête à une hauteur y.
  const eyeTop = (H) => Math.min(...(H.E || [[0, H.y - H.ry * 0.2, 0, 0]]).map((e) => e[1] - e[3]));
  function halfAt(H, p, y) {
    if (FIT[p]?.robot) return H.rx;
    const k = (y - H.y) / H.ry;
    return H.rx * Math.sqrt(Math.max(0, 1 - k * k));
  }
  // Une bande qui fait le tour de la tête : line, sa ligne du milieu (derrière, contrôle, devant), épaisseur th ;
  // paint() la remplit (découpée dans la tête), puis ses bords et ses bouts (sur le bord de la tête) sont cernés.
  function band(ctx, H, p, line, th, paint) {
    const [[xb, yb], [xc, yc], [xf, yf]] = line;
    const strip = () => {
      ctx.beginPath();
      ctx.moveTo(xb, yb - th / 2);
      ctx.quadraticCurveTo(xc, yc - th / 2, xf, yf - th / 2);
      ctx.lineTo(xf, yf + th / 2);
      ctx.quadraticCurveTo(xc, yc + th / 2, xb, yb + th / 2);
      ctx.closePath();
    };
    ctx.save();
    skull(ctx, H, p, -0.6);
    ctx.clip();
    strip();
    ctx.save();
    ctx.clip();
    paint();
    ctx.restore();
    strip();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    strip();
    ctx.clip();
    skull(ctx, H, p, -0.6);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }
  // La ligne du milieu d'une bande : à la hauteur y devant, plus basse de drop derrière (sur les oreilles). De face,
  // un ∪ symétrique.
  function bandLine(H, p, y, drop) {
    if (H.front) {
      const hw = H.rx + 4;
      return [[H.x - hw, y], [H.x, y + drop * 2], [H.x + hw, y]];
    }
    const hw = H.rx + 4;
    return [[H.x - hw, y + drop], [H.x, y + drop * 0.55 + 1], [H.x + hw, y]];
  }
  const along = ([[xb, yb], [xc, yc], [xf, yf]], k) => [
    (1 - k) * (1 - k) * xb + 2 * k * (1 - k) * xc + k * k * xf,
    (1 - k) * (1 - k) * yb + 2 * k * (1 - k) * yc + k * k * yf,
  ];
  // Le bandeau tricoté : serré sur le front et les oreilles, juste au-dessus des yeux ; côtes, torsade sur le côté.
  function headband(ctx, o, H, p) {
    const u = headScale(H, p);
    const th = 6.4 * u;
    const y = eyeTop(H) - th * 0.5 - 0.4 * u;
    const line = bandLine(H, p, y, H.front ? 1.2 * u : 3.4 * u);
    const color = o.hatColor;
    band(ctx, H, p, line, th, () => {
      const g = ctx.createLinearGradient(0, y - th, 0, y + th);
      g.addColorStop(0, shade(color, 0.16));
      g.addColorStop(1, shade(color, -0.2));
      ctx.fillStyle = g;
      ctx.fillRect(H.x - H.rx - 8, y - th * 3, H.rx * 2 + 16, th * 6);
      ctx.strokeStyle = shade(color, -0.32);
      ctx.lineWidth = 0.7 * u;
      ctx.beginPath();
      for (let x = H.x - H.rx - 4; x < H.x + H.rx + 4; x += 2.4 * u) {
        ctx.moveTo(x, y - th * 2);
        ctx.lineTo(x + 0.6 * u, y + th * 2);
      }
      ctx.stroke();
    });
    // La torsade : la bande pincée, deux plis de part et d'autre (derrière l'œil de profil, au milieu de face).
    const [kx, ky] = along(line, H.front ? 0.5 : 0.36);
    const color2 = shade(color, 0.14);
    ctx.save();
    ctx.translate(kx, ky);
    ctx.scale(u, u);
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -2.6);
      ctx.quadraticCurveTo(d * 3.6, -4, d * 4.2, -0.4);
      ctx.quadraticCurveTo(d * 3.4, 3, 0, 2);
      ctx.closePath();
      ctx.fillStyle = color2;
      ctx.fill();
      ink(ctx, 0.9);
      ctx.strokeStyle = "rgba(0, 0, 0, .2)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(d * 0.8, -1.6);
      ctx.quadraticCurveTo(d * 2.6, -1.2, d * 3.4, -0.2);
      ctx.moveTo(d * 0.8, 0.8);
      ctx.quadraticCurveTo(d * 2.4, 1, d * 3.2, 0.4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(-1.3, -3.2, 2.6, 5.6, 1.2);
    ctx.fillStyle = shade(color, 0.04);
    ctx.fill();
    ink(ctx, 0.9);
    ctx.restore();
  }
  // Les lunettes de ski sur la tête nue : la sangle serre le crâne juste au-dessus des yeux, le verre sur le front,
  // centré au-dessus des yeux et aussi large qu'eux (H.E), jamais en dehors de la tête à cette hauteur.
  // Les lunettes de ski, sur les yeux : un masque qui couvre les deux yeux (cerclé de mousse sombre), tenu par une
  // sangle qui fait le tour de la tête à leur hauteur. Par-dessus un bonnet ou un bandeau comme sur la tête nue.
  function eyeGoggles(ctx, o, H, p) {
    const u = headScale(H, p);
    const E = H.E || [[H.x, H.y, 3, 3]];
    const left = Math.min(...E.map((e) => e[0] - e[2]));
    const right = Math.max(...E.map((e) => e[0] + e[2]));
    const top = Math.min(...E.map((e) => e[1] - e[3]));
    const bottom = Math.max(...E.map((e) => e[1] + e[3]));
    const y = (top + bottom) / 2;
    // Un masque plus large que haut, même sur un grand œil (le Cyclope) : il déborde un peu en haut et en bas.
    const lh = Math.max(6.4 * u, Math.min(bottom - top + 1.6 * u, 8.4 * u));
    const line = bandLine(H, p, y, H.front ? 0.8 * u : 2.2 * u);
    band(ctx, H, p, line, 2.4 * u, () => {
      ctx.fillStyle = "#2b2f3a";
      ctx.fillRect(H.x - H.rx - 8, y - 30, H.rx * 2 + 16, 60);
    });
    const half = halfAt(H, p, y);
    const inL = H.x - half + 0.4 * u, inR = H.x + half - 0.4 * u;
    const lw = Math.min(Math.max(right - left + 3.4 * u, lh * 1.7), inR - inL + 2 * u, 24 * u);
    const cx = Math.max(inL + lw / 2 - u, Math.min(inR - lw / 2 + u, (left + right) / 2));
    const rim = 1.3 * u;
    ctx.save();
    ctx.translate(cx, y);
    ctx.beginPath();
    ctx.roundRect(-lw / 2 - rim, -lh / 2 - rim, lw + rim * 2, lh + rim * 2, Math.min(4 * u, lh / 2 + rim));
    ctx.fillStyle = "#2b2f3a";
    ctx.fill();
    ink(ctx, 1.4);
    lens(ctx, o, -lw / 2, -lh / 2, lw, lh);
    // Le pont du nez, entre les deux verres.
    ctx.beginPath();
    ctx.moveTo(0, lh / 2 + rim * 0.6);
    ctx.quadraticCurveTo(0, lh * 0.18, 1.6 * u, lh / 2 + rim * 0.6);
    ctx.fillStyle = "#2b2f3a";
    ctx.fill();
    ctx.restore();
  }

  // ---------- Le cou ----------
  // L'écharpe : deux tours, rayée, un pan qui pend devant et vole derrière en courant. C : le cou du perso (posé par son
  // coat, voir plus bas) : { x, y } le milieu, w la demi-largeur du tour, f l'abscisse du devant, u l'échelle, a l'angle.
  function scarf(ctx, o, C, t, run, kind, back = false) {
    const u = C.u || 1;
    ctx.save();
    ctx.translate(C.x, C.y);
    ctx.rotate(C.a || 0);
    ctx.scale(u, u);
    const w = C.w / u;
    const f = C.f == null ? w * 0.45 : Math.max(-w * 0.6, Math.min(w * 0.6, (C.f - C.x) / u));
    const color = o.scarfColor;
    const stripe = o.scarfStripe || WOOL;
    const roll = kind === "snood" ? C.roll || 1.45 : 1;
    // Le snood est plus haut : il descend d'autant, pour ne pas manger le menton.
    ctx.translate(0, (roll - 1) * 3.6);
    // Le tour du cou, vu un peu d'en haut : il descend devant (un ∪), ses bouts s'arrondissent sur les côtés.
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(-w, -3.2 * roll);
      ctx.quadraticCurveTo(f * 0.5, 0.6 * roll, w, -3.4 * roll);
      ctx.quadraticCurveTo(w + 1.6, 0, w - 0.2, 3 * roll);
      ctx.quadraticCurveTo(f * 0.5, 7.4 * roll, -w + 0.2, 3 * roll);
      ctx.quadraticCurveTo(-w - 1.6, 0, -w, -3.2 * roll);
      ctx.closePath();
    };
    path();
    const g = ctx.createLinearGradient(0, -4 * roll, 0, 7 * roll);
    g.addColorStop(0, shade(color, 0.18));
    g.addColorStop(1, shade(color, -0.25));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (kind === "snood") {
      // La grosse maille : des torsades, deux brins qui se croisent.
      ctx.lineWidth = 1;
      for (let x = -w + 1.5; x < w; x += 4.2) {
        ctx.strokeStyle = shade(color, -0.32);
        ctx.beginPath();
        ctx.moveTo(x - 1.2, -6);
        for (let y = -6, i = 0; y < 10; y += 3, i += 1) ctx.quadraticCurveTo(x + (i % 2 ? 1.6 : -1.6), y + 1.5, x + (i % 2 ? -1.2 : 1.2), y + 3);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 255, 255, .22)";
        ctx.beginPath();
        ctx.moveTo(x - 0.6, -2.4 * roll);
        ctx.lineTo(x - 0.6, 3 * roll);
        ctx.stroke();
      }
    } else {
      // Les rayures suivent l'enroulement : obliques.
      ctx.fillStyle = stripe;
      for (let x = -w - 2; x < w + 2; x += 5.4) {
        ctx.beginPath();
        ctx.moveTo(x, -6);
        ctx.lineTo(x + 2.2, -6);
        ctx.lineTo(x + 3.4, 9);
        ctx.lineTo(x + 1.2, 9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(0, 0, 0, .18)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-w, 0.2);
      ctx.quadraticCurveTo(f * 0.5, 4, w, 0);
      ctx.stroke();
    }
    ctx.restore();
    path();
    ink(ctx, 1.2);
    if (kind !== "snood" && !back) {
      // Le pan, devant : il pend, se balance, et vole en arrière en courant ; des franges au bout.
      const flow = -run * 4 + (s.sway || 0) * (s.face || 1) * 4 + Math.sin(t * 7) * run * 1.4 + Math.sin(t * 1.7) * 0.5;
      const x0 = C.sideKnot ? f * 0.35 - w * 0.56 : f + 1;
      const y0 = 2.6;
      const len = C.pan || 12;
      const tip = x0 + 1 + flow;
      const tail = () => {
        ctx.beginPath();
        ctx.moveTo(x0 - 2.4, y0);
        ctx.quadraticCurveTo(x0 - 2.4 + flow * 0.4, y0 + len / 2, tip - 2.4, y0 + len);
        ctx.lineTo(tip + 2.4, y0 + len);
        ctx.quadraticCurveTo(x0 + 2.4 + flow * 0.4, y0 + len / 2, x0 + 2.4, y0);
        ctx.closePath();
      };
      tail();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = stripe;
      for (const k of [0.32, 0.62, 0.86]) ctx.fillRect(Math.min(x0, tip) - 6, y0 + len * k, Math.abs(tip - x0) + 12, 1.9);
      ctx.fillStyle = "rgba(0, 0, 0, .14)";
      ctx.fillRect(Math.min(x0, tip) + 0.6, y0 - 1, Math.abs(tip - x0) + 6, len + 2);
      ctx.restore();
      tail();
      ink(ctx, 1.1);
      const fringe = () => {
        ctx.beginPath();
        for (let i = 0; i < 4; i += 1) {
          const fx = tip - 1.8 + i * 1.2;
          ctx.moveTo(fx, y0 + len + 0.4);
          ctx.lineTo(fx + flow * 0.15, y0 + len + 2.6);
        }
        ctx.stroke();
      };
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      fringe();
      ctx.strokeStyle = stripe;
      ctx.lineWidth = 0.7;
      fringe();
      // Le nœud : le tour passe par-dessus le haut du pan.
      ctx.beginPath();
      ctx.ellipse(x0, y0 + 0.4, 3, 2.2, 0.2, 0, TAU);
      ctx.fillStyle = shade(color, 0.08);
      ctx.fill();
      ink(ctx, 1);
    }
    ctx.restore();
  }

  // ---------- Le haut du corps : doudoune, pull jacquard ----------
  // L'œuf n'a pas de taille : le vêtement a son propre volume, des épaules jusqu'aux pieds.
  // Les courbes se creusent vers le visage en haut et se recentrent sur le ventre en bas.
  function eggCoat(ctx, o, B) {
    ctx.translate(B.x, B.y);
    const puff = o.top === "doudoune", color = o.topColor;
    const w = B.w + (puff ? 0.9 : 0), h = B.y1 - B.y, f = B.f - B.x;
    const seam = h * 0.56, pinch = w * 0.94, bottom = w * 0.66;
    const curve = (y, dip, x = f) => {
      ctx.beginPath();
      ctx.moveTo(-w, y - dip);
      ctx.quadraticCurveTo(mix(-w, x, 0.32), y, x, y);
      ctx.quadraticCurveTo(mix(w, x, 0.32), y, w, y - dip);
    };
    const stitch = (paint, width) => {
      ctx.strokeStyle = paint;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const shape = () => {
      curve(0, B.sag);
      if (puff) {
        ctx.bezierCurveTo(w + 3, -B.sag + 1, w + 2.8, seam - 6, pinch, seam - 4);
        ctx.bezierCurveTo(w + 2.4, seam - 2, w, h - 4, bottom, h - 2);
      } else ctx.bezierCurveTo(w + 1.6, 0, w - 1, h - 5, bottom, h - 2);
      ctx.bezierCurveTo(bottom * 0.55, h + 0.65, -bottom * 0.55, h + 0.65, -bottom, h - 2);
      // Même profil à gauche, en remontant de l'ourlet.
      if (puff) {
        ctx.bezierCurveTo(-w, h - 4, -w - 2.4, seam - 2, -pinch, seam - 4);
        ctx.bezierCurveTo(-w - 2.8, seam - 6, -w - 3, -B.sag + 1, -w, -B.sag);
      } else ctx.bezierCurveTo(-w + 1, h - 5, -w - 1.6, 0, -w, -B.sag);
      ctx.closePath();
    };
    shape();
    const fabric = ctx.createLinearGradient(-w, 0, w, h * 0.5);
    fabric.addColorStop(0, shade(color, -0.23));
    fabric.addColorStop(0.26, shade(color, 0.18));
    fabric.addColorStop(0.6, color);
    fabric.addColorStop(1, shade(color, -0.36));
    ctx.fillStyle = fabric;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (puff) {
      // Deux gros caissons arrondis, avec le reflet qui suit la couture.
      for (const [y, dip] of [[seam, 4], [h, 4.3]]) {
        curve(y - 1, dip, 0);
        stitch("rgba(24,7,32,.13)", 4);
        curve(y - 0.35, dip, 0);
        stitch("rgba(24,7,32,.22)", 2);
        curve(y - h * 0.3, dip + 0.5, 0);
        stitch("rgba(255,255,255,.12)", 2.6);
        ctx.beginPath();
        ctx.ellipse(-w * 0.52, y - h * 0.31 - 1.5, w * 0.22, 0.65, 0.22, 0, TAU);
        ctx.fillStyle = "rgba(255,255,255,.32)";
        ctx.fill();
      }
      curve(seam, 4, 0);
      stitch(shade(color, -0.55), 0.95);
      // Revers en laine écrue.
      curve(0, B.sag);
      stitch(shade(color, -0.55), 7.6);
      stitch("#d7c3b4", 6.4);
      ctx.setLineDash([0.2, 3.8]);
      stitch("#fff5de", 5.9);
      ctx.setLineDash([]);
      if (B.zip) {
        // Une petite broche de houx sur la poitrine.
        if (w > 15 && !o.scarf) {
          ctx.save();
          ctx.translate(-w * 0.57 + f * 0.36, seam - 3.6);
          for (const s of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(s * 1.65, -0.75, 1.9, 0.98, -s * 0.68, 0, TAU);
            ctx.fillStyle = "#4dc082";
            ctx.fill();
            ink(ctx, 0.5);
          }
          ctx.beginPath();
          ctx.arc(0, 0.4, 1.2, 0, TAU);
          ctx.fillStyle = "#ff4350";
          ctx.fill();
          ink(ctx, 0.55);
          ctx.restore();
        }
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(s * w * 0.49, h * 0.6);
          ctx.lineTo(s * w * 0.63, h * 0.76);
          stitch(shade(color, -0.55), 1.9);
          stitch(shade(color, 0.24), 0.83);
        }
        ctx.beginPath();
        ctx.moveTo(f, 0);
        ctx.lineTo(f, h);
        stitch(INK, 2.1);
        ctx.beginPath();
        for (let y = 1; y < h; y += 1.3) {
          ctx.moveTo(f - 0.48, y);
          ctx.lineTo(f + 0.48, y);
        }
        stitch("#ffe6a3", 0.6);
        ctx.beginPath();
        const pullY = o.scarf ? 8.3 : 5.3;
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5, r = i % 2 ? 1.55 : 3.1;
          ctx.lineTo(f + Math.sin(a) * r, pullY - Math.cos(a) * r);
        }
        ctx.closePath();
        ctx.fillStyle = "#ffca3d";
        ctx.fill();
        ink(ctx, 0.76);
      }
    } else {
      // Petites mailles en V, puis le col et l'ourlet en côtes.
      ctx.beginPath();
      for (let x = -w; x < w; x += 2) {
        for (let y = -B.sag; y < h; y += 2) {
          ctx.moveTo(x - 0.55, y);
          ctx.lineTo(x, y + 0.8);
          ctx.lineTo(x + 0.55, y);
        }
      }
      stitch("rgba(40,8,24,.13)", 0.46);
      for (const [y, dip, x] of [[0, B.sag, f], [h, 3.7, 0]]) {
        curve(y, dip, x);
        stitch(shade(color, -0.5), 6.4);
        stitch(color, 5.1);
        ctx.setLineDash([0.6, 1.1]);
        ctx.lineCap = "butt";
        stitch(shade(color, -0.24), 5.1);
        ctx.setLineDash([]);
        ctx.lineCap = "round";
      }
      eggJacquard(ctx, o.topColor2 || WOOL, w, h, f);
    }
    ctx.restore();
    shape();
    ink(ctx, 1.8);
  }

  function eggJacquard(ctx, wool, w, h, f) {
    const r = Math.min(4.15, (h - 7.4) / 2);
    const mid = h / 2;
    ctx.translate(f * 0.35, mid);
    // Flocon à six branches et sapins de part et d'autre.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(-r * 0.29, -r * 0.8);
      ctx.lineTo(0, -r * 0.51);
      ctx.lineTo(r * 0.29, -r * 0.8);
      ctx.rotate(Math.PI / 3);
    }
    ctx.lineWidth = 0.88;
    ctx.strokeStyle = wool;
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      const step = w * 0.52;
      ctx.fillStyle = wool;
      for (const x of w < 15 ? [step] : [step * 0.56, step * 1.45]) {
        for (const dy of [-2, 1.7]) {
          ctx.beginPath();
          ctx.arc(x, dy - 4 * (x / w) ** 2, 0.72, 0, TAU);
          ctx.fill();
        }
      }
      if (w < 15) { ctx.restore(); continue; }
      ctx.translate(step, -1.1);
      ctx.rotate(-0.2);
      ctx.scale(1, 0.91);
      ctx.beginPath();
      ctx.moveTo(0, -3.55);
      ctx.lineTo(2.4, 0.4);
      ctx.lineTo(1.45, 0.4);
      ctx.lineTo(3.35, 2.8);
      ctx.lineTo(-3.35, 2.8);
      ctx.lineTo(-1.45, 0.4);
      ctx.lineTo(-2.4, 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-0.63, 2.5, 1.26, 1.4);
      ctx.fillStyle = "#ffcf54";
      ctx.beginPath();
      ctx.arc(0, -3.72, 0.83, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // B, donné par les autres persos (persos.js) juste après avoir peint leur corps : clip(ctx) la silhouette (dans son
  // repère), { x, y } le milieu de l'encolure, w sa demi-largeur, f l'abscisse du devant (la fermeture), sag de combien
  // l'encolure descend devant, y1 l'ourlet, u l'échelle des détails, a l'angle (Mochi à quatre pattes : le manteau part
  // de son cou vers sa croupe), zip: false sans fermeture, neck : le cou de l'écharpe s'il n'est pas l'encolure.
  // Le vêtement, c'est la silhouette entre l'encolure et l'ourlet, gonflée d'un rien et cernée : il se lit comme un
  // habit posé sur le perso, pas comme une couleur peinte dessus.
  function coat(ctx, o, B) {
    const u = B.u || 1;
    const w = B.w;
    const sag = B.sag ?? 2;
    const h = B.y1 - B.y;
    const f = B.f == null ? 0 : B.f - B.x;
    const W = w * 3 + 30;
    const color = o.topColor;
    const puffy = o.top === "doudoune";
    const pad = (puffy ? 1.1 : 0.55) * u;
    const lw = 1.25 * u;
    const outer = ctx.getTransform();
    ctx.save();
    ctx.translate(B.x, B.y);
    ctx.rotate(B.a || 0);
    const local = ctx.getTransform();
    const neckY = (dy) => [-sag * 0.9 + dy, sag * 1.9 + dy];
    const hemY = (dy) => [h - sag * 0.5 + dy, h + sag + dy];
    const neckline = (dy = 0, move = true) => {
      const [e, m] = neckY(dy);
      if (move) ctx.moveTo(-W, e); else ctx.lineTo(-W, e);
      ctx.quadraticCurveTo(f * 0.7, m, W, e);
    };
    const neckBack = (dy) => { const [e, m] = neckY(dy); ctx.lineTo(W, e); ctx.quadraticCurveTo(f * 0.7, m, -W, e); };
    // Un ourlet arrondi (B.hem) : il descend devant et remonte sur les côtés du corps, au lieu d'une ligne droite.
    const span = w * 1.15;
    const hemline = (dy = 0, move = true) => {
      const [e, m] = hemY(dy);
      if (move) ctx.moveTo(W, e); else ctx.lineTo(W, e);
      if (B.hem) { ctx.lineTo(span, e - B.hem); ctx.quadraticCurveTo(f * 0.4, e + B.hem, -span, e - B.hem); ctx.lineTo(-W, e - B.hem); }
      else ctx.quadraticCurveTo(f * 0.4, m, -W, e);
    };
    const hemBack = (dy) => {
      const [e, m] = hemY(dy);
      if (B.hem) { ctx.lineTo(-W, e - B.hem); ctx.lineTo(-span, e - B.hem); ctx.quadraticCurveTo(f * 0.4, e + B.hem, span, e - B.hem); ctx.lineTo(W, e); }
      else { ctx.lineTo(-W, e); ctx.quadraticCurveTo(f * 0.4, m, W, e); }
    };
    const body = () => { ctx.setTransform(outer); B.clip(ctx); ctx.setTransform(local); };
    // Le col et le bas élastique à la mesure du torse pour laisser la place aux boudins.
    const collarH = Math.min((puffy ? 3.2 : 2.6) * u, h * 0.17);
    const hemH = Math.min((puffy ? 2.6 : 2.8) * u, h * 0.14);
    // Le dégradé : la lumière vient d'en haut à gauche.
    const g = ctx.createLinearGradient(-w * 1.1, 0, w * 1.2, h);
    g.addColorStop(0, shade(color, puffy ? 0.26 : 0.14));
    g.addColorStop(0.5, color);
    g.addColorStop(1, shade(color, puffy ? -0.34 : -0.26));

    // 1. La silhouette gonflée et son contour (débordent un peu du corps), entre l'encolure et l'ourlet.
    ctx.save();
    ctx.beginPath();
    neckline();
    hemline(0, false);
    ctx.closePath();
    ctx.clip();
    body();
    ctx.lineJoin = "round";
    ctx.lineWidth = 2 * (pad + lw);
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2 * pad;
    ctx.strokeStyle = g;
    ctx.stroke();
    ctx.fillStyle = g;
    ctx.fill();
    // La doudoune gonfle : chaque boudin déborde en arrondi des deux côtés de la silhouette (on cherche le bord du
    // corps à sa hauteur), au lieu d'un contour lisse rayé de coutures.
    if (puffy) {
      const y0 = B.collar === false ? 0 : collarH, y1 = h - hemH;
      const n = Math.max(2, Math.round((y1 - y0) / (5.6 * u)));
      const inside = (x, y) => { const p = local.transformPoint({ x, y }); return ctx.isPointInPath(p.x, p.y); };
      ctx.save();
      ctx.setTransform(outer);
      B.clip(ctx);
      ctx.setTransform(local);
      const edges = [];
      for (let i = 0; i < n; i += 1) {
        const ym = y0 + ((y1 - y0) * (i + 0.5)) / n + sag * 0.45;
        const half = (y1 - y0) / n / 2;
        for (const side of [-1, 1]) {
          if (!inside(f * 0.5, ym)) continue;
          let lo = 0, hi = w * 2.4;
          for (let k = 0; k < 11; k += 1) { const mid = (lo + hi) / 2; if (inside(f * 0.5 + side * mid, ym)) lo = mid; else hi = mid; }
          edges.push([f * 0.5 + side * lo, ym, half, side]);
        }
      }
      ctx.restore();
      for (const [x, y, half, side] of edges) {
        const rx = Math.min(1.9 * u, half * 0.62), ry = half * 1.02;
        const bx = x + side * (pad + lw * 0.5);
        ctx.beginPath();
        ctx.ellipse(bx, y, rx, ry, 0, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        const sh = ctx.createLinearGradient(0, y - ry, 0, y + ry);
        sh.addColorStop(0, "rgba(255, 255, 255, .2)");
        sh.addColorStop(1, "rgba(10, 4, 20, .24)");
        ctx.fillStyle = sh;
        ctx.fill();
        ctx.beginPath();
        if (side < 0) ctx.ellipse(bx, y, rx, ry, 0, Math.PI / 2 * 0.96, Math.PI * 1.5 * 1.013);
        else ctx.ellipse(bx, y, rx, ry, 0, -Math.PI / 2 * 0.96, Math.PI / 2 * 0.96);
        ctx.lineWidth = lw;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    // 2. Les détails, dans le corps.
    body();
    ctx.clip();
    if (puffy) quilt(ctx, B, u, w, h, f, sag, W, B.collar === false ? 0 : collarH, hemH);
    else jumper(ctx, o, u, w, h, sag, W);
    ctx.restore();

    // 3. Le col (montant pour la doudoune, côtelé pour le pull) et le bas élastique, puis les deux bords cernés.
    ctx.save();
    body();
    ctx.clip();
    const rib = (y0, y1, neck) => {
      ctx.save();
      ctx.beginPath();
      if (neck) { neckline(y0); neckBack(y1); } else { hemline(y0); hemBack(y1); }
      ctx.closePath();
      ctx.fillStyle = shade(color, puffy && neck ? 0.14 : -0.12);
      ctx.fill();
      ctx.clip();
      if (!puffy) {
        ctx.strokeStyle = "rgba(0, 0, 0, .2)";
        ctx.lineWidth = 0.55 * u;
        ctx.beginPath();
        const base = neck ? 0 : h;
        for (let x = -w * 1.8; x < w * 1.8; x += 1.5 * u) { ctx.moveTo(x, base - sag - 5 * u); ctx.lineTo(x + 0.3 * u, base + sag * 2 + 5 * u); }
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, .22)";
        ctx.beginPath();
        if (neck) { neckline(y0 + 0.5 * u); neckBack(y0 + 1.3 * u); } else { hemline(y0 + 0.4 * u); hemBack(y0 + 1 * u); }
        ctx.fill();
      }
      ctx.restore();
      ctx.beginPath();
      if (neck) neckline(y1); else hemline(y0);
      ctx.lineWidth = 0.8 * u;
      ctx.strokeStyle = "rgba(20, 12, 30, .45)";
      ctx.stroke();
    };
    if (B.collar !== false) rib(0, collarH, true);
    rib(-hemH, 0, false);
    ctx.beginPath();
    neckline();
    hemline();
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  // La doudoune : des boudins cousus, chacun gonflé (clair en haut, ombré en bas, un reflet), entre le col et le bas ;
  // leur nombre suit la hauteur du torse, la fermeture devant.
  function quilt(ctx, B, u, w, h, f, sag, W, top = 0, hem = 0) {
    const y0 = top, y1 = h - hem;
    const n = Math.max(2, Math.round((y1 - y0) / (5.6 * u)));
    const seam = (k) => y0 + ((y1 - y0) * k) / n;
    const curve = (y, dy = 0) => {
      ctx.moveTo(-W, y - sag * 0.4 + dy);
      ctx.quadraticCurveTo(f * 0.5, y + sag * 1.3 + dy, W, y - sag * 0.4 + dy);
    };
    for (let i = 0; i < n; i += 1) {
      const a = seam(i), b = seam(i + 1), mid = (a + b) / 2, half = (b - a) / 2;
      // Le boudin : un dégradé du haut (clair) au bas (sombre), le long de sa couture.
      ctx.save();
      ctx.beginPath();
      curve(a);
      ctx.lineTo(W, b - sag * 0.4);
      ctx.quadraticCurveTo(f * 0.5, b + sag * 1.3, -W, b - sag * 0.4);
      ctx.closePath();
      ctx.clip();
      const g = ctx.createLinearGradient(0, a + sag * 0.5, 0, b + sag * 0.5);
      g.addColorStop(0, "rgba(255, 255, 255, .2)");
      g.addColorStop(0.45, "rgba(255, 255, 255, 0)");
      g.addColorStop(1, "rgba(10, 4, 20, .24)");
      ctx.fillStyle = g;
      ctx.fillRect(-W, a - sag - 2, W * 2, b - a + sag * 3 + 4);
      // Son reflet, une virgule claire en haut à gauche.
      ctx.fillStyle = "rgba(255, 255, 255, .3)";
      ctx.beginPath();
      ctx.ellipse(-w * 0.3 + f * 0.2, mid - half * 0.35 + sag * 0.5, w * 0.36, Math.max(0.6 * u, half * 0.22), -0.05, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // Les coutures, pincées : un trait sombre, un liseré clair juste dessous.
    for (let i = 1; i < n; i += 1) {
      const y = seam(i);
      ctx.beginPath();
      curve(y);
      ctx.lineWidth = 0.9 * u;
      ctx.strokeStyle = "rgba(20, 10, 30, .55)";
      ctx.stroke();
      ctx.beginPath();
      curve(y, 0.75 * u);
      ctx.lineWidth = 0.5 * u;
      ctx.strokeStyle = "rgba(255, 255, 255, .25)";
      ctx.stroke();
    }
    if (B.zip === false) return;
    // La fermeture éclair : une ligne de dents, la tirette en haut.
    const x = f;
    ctx.beginPath();
    ctx.moveTo(x, sag * 1.2);
    ctx.lineTo(x, h + sag);
    ctx.lineWidth = 1.4 * u;
    ctx.strokeStyle = "rgba(20, 10, 30, .55)";
    ctx.stroke();
    ctx.beginPath();
    for (let y = sag * 1.2 + u; y < h + sag; y += 1.3 * u) { ctx.moveTo(x - 0.7 * u, y); ctx.lineTo(x + 0.7 * u, y); }
    ctx.lineWidth = 0.45 * u;
    ctx.strokeStyle = "#d9dce4";
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - 0.9 * u, sag * 1.4 + 0.6 * u, 1.8 * u, 3.2 * u, 0.6 * u);
    ctx.fillStyle = "#e9ecf2";
    ctx.fill();
    ink(ctx, 0.55 * u);
  }
  // Le pull jacquard : la maille en petits V, une frise de losanges entre deux rangs de points.
  function jumper(ctx, o, u, w, h, sag, W) {
    const color = o.topColor;
    const two = o.topColor2 || WOOL;
    ctx.strokeStyle = "rgba(0, 0, 0, .1)";
    ctx.lineWidth = 0.45 * u;
    ctx.beginPath();
    for (let y = 0; y < h + sag * 2; y += 2 * u) {
      for (let x = -w * 1.4; x < w * 1.4; x += 2 * u) {
        ctx.moveTo(x - 0.6 * u, y);
        ctx.lineTo(x, y + 0.9 * u);
        ctx.lineTo(x + 0.6 * u, y);
      }
    }
    ctx.stroke();
    const yb = h * 0.48 + sag * 0.9;
    const bh = Math.min(6 * u, h * 0.3);
    ctx.fillStyle = two;
    ctx.fillRect(-W, yb - bh / 2, W * 2, bh);
    ctx.fillStyle = color;
    for (let x = -w * 1.4; x < w * 1.4; x += bh * 0.8) {
      ctx.beginPath();
      ctx.moveTo(x, yb - bh * 0.36);
      ctx.lineTo(x + bh * 0.3, yb);
      ctx.lineTo(x, yb + bh * 0.36);
      ctx.lineTo(x - bh * 0.3, yb);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = shade(two, -0.1);
    for (let x = -w * 1.4 + bh * 0.4; x < w * 1.4; x += bh * 0.8) {
      ctx.beginPath();
      ctx.arc(x, yb, 0.5 * u, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(30, 14, 20, .38)";
    ctx.fillRect(-W, yb - bh / 2 - 0.4 * u, W * 2, 0.7 * u);
    ctx.fillRect(-W, yb + bh / 2 - 0.3 * u, W * 2, 0.7 * u);
    ctx.fillStyle = two;
    for (const dy of [-bh / 2 - 2 * u, bh / 2 + 2 * u]) {
      if (yb + dy < sag * 2 + 2.6 * u || yb + dy > h - 2.4 * u) continue;
      for (let x = -w * 1.4 + (dy > 0 ? 1.4 * u : 0); x < w * 1.4; x += 2.8 * u) {
        ctx.beginPath();
        ctx.arc(x, yb + dy, 0.55 * u, 0, TAU);
        ctx.fill();
      }
    }
  }

  // La fonction de dessin d'une tenue (look.dress) : appelée par parts.js dans le repère du perso, avant le chapeau.
  // Elle porte aussi .coat (le haut, passé par le perso juste après son corps) et .sleeve (la couleur des manches).
  function dress(o) {
    const fn = (ctx, s, H) => {
      if (!H) return;
      const t = s.t || 0;
      const run = Math.max(0, Math.min(1.5, s.speed || 0));
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      // Le cou : celui que le perso a posé avec son haut (s.collar), sinon sous la tête.
      const collar = s.collar;
      s.collar = null;
      if (o.scarf) {
        if (collar) {
          ctx.save();
          ctx.setTransform(collar.m);
          scarf(ctx, o, collar.C, t, run, o.scarf, s.back);
          ctx.restore();
        } else scarf(ctx, o, { x: H.x, y: H.y + H.ry * 0.86, w: H.rx * 1.08, u: 1, f: H.x + H.rx * 0.45 }, t, run, o.scarf, s.back);
      }
      const p = s.look?.p;
      // Le bandeau et les lunettes sur la tête nue serrent la tête (repère du corps) ; les bonnets se posent dessus.
      if (o.hat === "bandeau") headband(ctx, o, H, p);
      const hat = o.hat === "bandeau" ? null : HATS[o.hat];
      const domed = DOMES.has(o.hat);
      // De dos (l'œuf qui grimpe), les lunettes sont devant le visage : on ne voit que le bonnet.
      const specs = o.goggles && !s.back;
      if (hat) headFrame(ctx, H, p, (w0, fit) => {
        hat(ctx, o, w0 + 0.6, t, run, fit);
        if (!domed || s.hatSnow == null || s.look.h || s.swim) return;
        const tall = o.hat === "bonnet-long";
        snowflake(ctx, s.hatSnow, tall ? 3.8 : 7.4, tall ? -16 : -11.8);
        snowflake(ctx, s.hatSnow + 2.65, -8.6, tall ? -13 : -10, 0.72);
      });
      if (specs) eyeGoggles(ctx, o, H, p);
      ctx.restore();
    };
    // Le haut : le perso le passe juste après avoir peint son corps (sous ses bras, sa tête, son sac).
    fn.coat = (ctx, s, B) => {
      const C = B.neck ? { u: B.u, a: B.a, f: B.f, ...B.neck } : { x: B.x, y: B.y, w: B.sw || B.w, f: B.f, u: B.su || B.u, a: B.a, pan: B.pan, roll: B.roll };
      s.collar = o.scarf ? { C, m: ctx.getTransform() } : null;
      if (!o.top || (!B.egg && !B.clip)) return;
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (B.egg) eggCoat(ctx, o, B);
      else coat(ctx, o, B);
      ctx.restore();
    };
    // L'œuf a des bras ovales : on habille le tracé courant en laissant dépasser la main.
    fn.top = o.top;
    if (o.top) fn.eggSleeve = (ctx, back) => {
      ctx.save();
      ctx.clip();
      const end = back ? 19 : 11.5;
      const puff = o.top === "doudoune";
      const g = ctx.createLinearGradient(-5, 0, 5, 0);
      g.addColorStop(0, shade(o.topColor, -0.28));
      g.addColorStop(0.35, shade(o.topColor, puff ? 0.27 : 0.12));
      g.addColorStop(1, shade(o.topColor, -0.22));
      ctx.fillStyle = g;
      ctx.fillRect(-6, -2, 12, end + 2);
      ctx.fillStyle = shade(o.topColor, -0.45);
      if (puff) ctx.fillRect(-6, end * 0.45, 12, 0.85);
      ctx.fillRect(-6, end - 2.5, 12, 2.8);
      ctx.fillStyle = puff ? "#fff5de" : o.topColor2 || WOOL;
      ctx.fillRect(-6, end - 2.1, 12, puff ? 1.8 : 1.1);
      ctx.restore();
    };
    // Les manches : la couleur du haut sur les bras (k : plus sombre pour le bras de derrière).
    fn.sleeve = (k = 0) => (o.top ? shade(o.topColor, k + (o.top === "doudoune" ? 0.06 : -0.04)) : null);
    return fn;
  }

  // ---------- Le vestiaire des joueurs (Apparence → Hiver, à Noël) ----------
  // Dans l'apparence du joueur (look, gardée par le serveur online : LOOK de world.js) : wh le bonnet, ws le cou, wg les
  // lunettes de ski, wt le haut, wc la couleur de la laine. 0 : rien. Portés pendant la saison de
  // Noël seulement (fete.js), comme le bonnet de Noël.
  const COLORS = [
    { label: "Rouge", color: "#c8262e" }, { label: "Bleu", color: "#2f6fb4" }, { label: "Jaune", color: "#f2c230" },
    { label: "Sapin", color: "#2e8f6a" }, { label: "Violet", color: "#6b3fa0" }, { label: "Rose", color: "#ff8fb0" },
    { label: "Orange", color: "#e8743b" }, { label: "Canard", color: "#1f7a6b" }, { label: "Nuit", color: "#24324f" },
    { label: "Crème", color: "#efe8da" }, { label: "Brique", color: "#8a3b2a" }, { label: "Ciel", color: "#4f8fd9" },
    { label: "Orchidée", color: "#dd6faf" },
    { label: "Barbe à papa", color: "#ea78b3" },
  ];
  const WARDROBE = {
    wh: [{ label: "Pas de bonnet", short: "Aucun" }, { label: "Bonnet à pompon", short: "Pompon", id: "bonnet" }, { label: "Bonnet de lutin", short: "Lutin", id: "bonnet-long" },
      { label: "Chapka", short: "Chapka", id: "chapka" }, { label: "Bandeau tricoté", short: "Bandeau", id: "bandeau" }, { label: "Cache-oreilles", short: "Cache-oreilles", id: "cache-oreilles" }],
    ws: [{ label: "Rien au cou", short: "Aucun" }, { label: "Écharpe rayée", short: "Écharpe", id: "echarpe" }, { label: "Snood", short: "Snood", id: "snood" }],
    wg: [{ label: "Pas de lunettes", short: "Aucune" }, { label: "Lunettes de ski orange", color: "#ffb347" }, { label: "Lunettes de ski bleues", color: "#7ee0ff" }, { label: "Lunettes de ski violettes", color: "#c9a5ff" }],
    wt: [{ label: "Pas de haut", short: "Aucun" }, { label: "Doudoune", short: "Doudoune", id: "doudoune" }, { label: "Pull jacquard", short: "Pull", id: "pull" }],
    wc: COLORS,
  };
  // Le haut dans un ton à lui (plus sombre, ou plus clair pour une laine déjà sombre) : l'écharpe et le bonnet, de la
  // même laine, se détachent dessus.
  function topTone(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const k = lum < 0.3 ? 0.28 : -0.2;
    const to = k > 0 ? 1 : 0;
    const out = [r, g, b].map((v) => Math.round((v + (to - v) * Math.abs(k)) * 255).toString(16).padStart(2, "0"));
    return `#${out.join("")}`;
  }
  const outfits = new Map();
  function forLook(look) {
    if (!look || !(look.wh || look.ws || look.wg || look.wt) || window.WorldFete?.season?.() !== "noel") return null;
    const key = `${look.wh | 0}-${look.ws | 0}-${look.wg | 0}-${look.wt | 0}-${look.wc | 0}`;
    if (!outfits.has(key)) {
      const color = (COLORS[look.wc | 0] || COLORS[0]).color;
      const light = color === "#efe8da";
      outfits.set(key, dress({
        hat: WARDROBE.wh[look.wh | 0]?.id, hatColor: color, hatColor2: light ? "#c8262e" : WOOL, pom: light ? "#c8262e" : WOOL,
        scarf: WARDROBE.ws[look.ws | 0]?.id, scarfColor: color, scarfStripe: light ? "#c8262e" : WOOL,
        goggles: WARDROBE.wg[look.wg | 0]?.color || null,
        top: WARDROBE.wt[look.wt | 0]?.id, topColor: topTone(color), topColor2: light ? "#c8262e" : WOOL,
      }));
    }
    return outfits.get(key);
  }

  // ---------- Les habits gagnés ----------
  // Bonnets, écharpes, lunettes et hauts se gagnent sous les sapins (noel.js) ; les couleurs de laine restent libres.
  // Gardés dans ce navigateur, par compte (comme le sac, inventaire.js). Ce qu'on portait déjà avant reste à soi.
  const LOCKS = ["wh", "ws", "wg", "wt"];
  const STORE = "monde-habits";
  const own = { id: null, set: new Set() };
  const tag = (key, value) => `${key}${value | 0}`;
  function saveOwn() {
    if (!own.id) return;
    try { localStorage.setItem(`${STORE}-${own.id}`, JSON.stringify([...own.set])); } catch {}
  }
  // server : ce que son compte a déjà (le serveur, presence.js), ajouté à ce que ce navigateur gardait.
  function start(id, look, server) {
    const who = id || "anonyme";
    if (own.id !== who) {
      own.id = who;
      own.set = new Set();
      try {
        const saved = JSON.parse(localStorage.getItem(`${STORE}-${who}`) || "[]");
        for (const item of Array.isArray(saved) ? saved : []) if (typeof item === "string") own.set.add(item);
      } catch {}
    }
    for (const key of LOCKS) if (look?.[key] | 0) own.set.add(tag(key, look[key]));
    for (const item of Array.isArray(server) ? server : []) if (typeof item === "string") own.set.add(item);
    saveOwn();
    window.dispatchEvent(new CustomEvent("monde:habits"));
  }
  // Le serveur renvoie tout ce que le compte a gagné : on l'ajoute (rien ne s'enlève).
  function merge(server) {
    const size = own.set.size;
    for (const item of Array.isArray(server) ? server : []) if (typeof item === "string") own.set.add(item);
    if (own.set.size === size) return;
    saveOwn();
    window.dispatchEvent(new CustomEvent("monde:habits"));
  }
  const list = () => [...own.set];
  const owns = (key, value) => !(value | 0) || !LOCKS.includes(key) || own.set.has(tag(key, value));
  // Étalées sur tout Noël (du 1er décembre au 6 janvier) : une pièce de plus permise tous les 3 jours (la
  // dernière vers le 3 janvier), et jamais plus d'une par jour, même pour qui arrive en retard. Noël forcé hors
  // saison (Luigi, ?fete=noel) : tout est permis, toujours une par jour.
  const today = () => new Date().toDateString();
  function budget() {
    const date = new Date();
    const month = date.getMonth();
    const day = date.getDate();
    const since = month === 11 ? day - 1 : month === 0 && day <= 6 ? 30 + day : -1;
    const total = LOCKS.reduce((sum, key) => sum + WARDROBE[key].length - 1, 0);
    return since < 0 ? total : Math.min(total, 1 + Math.floor(since / 3));
  }
  function ready() {
    if (!own.id) return false;
    try { if (localStorage.getItem(`${STORE}-${own.id}-jour`) === today()) return false; } catch {}
    return own.set.size < budget();
  }
  // Ce qui reste à gagner : [clé, valeur].
  const missing = () => LOCKS.flatMap((key) => WARDROBE[key].flatMap((item, value) => (value && !owns(key, value) ? [[key, value]] : [])));
  // Gagner une pièce (le sapin) : renvoie son nom.
  function unlock(key, value) {
    if (!own.id || owns(key, value)) return "";
    own.set.add(tag(key, value));
    saveOwn();
    try { localStorage.setItem(`${STORE}-${own.id}-jour`, today()); } catch {}
    window.dispatchEvent(new CustomEvent("monde:habits", { detail: { key, value } }));
    return WARDROBE[key][value].label;
  }
  // Une apparence sans ce qu'on n'a pas encore gagné (tenue au hasard, tenue rangée…).
  function keep(look) {
    if (!look || !own.id) return look;
    const out = { ...look };
    for (const key of LOCKS) if (!owns(key, out[key])) out[key] = 0;
    return out;
  }

  window.WorldHabits = { snowflake, CATALOG, HATS: Object.keys(HATS), dress, WARDROBE, forLook, LOCKS, start, merge, list, owns, missing, ready, unlock, keep };
})();
