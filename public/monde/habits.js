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
  const FIT = { 4: { cat: true }, 6: { robot: true }, 7: { cat: true }, 9: { k: 0.74, dy: 1.6 } };
  const EGG_FIT = { k: 0.75, dy: 7 };
  function headFrame(ctx, H, p, draw) {
    const fit = { ...(H.front ? EGG_FIT : null), ...FIT[p], front: Boolean(H.front) };
    const u = ((HEAD_W[p] || H.rx * 2 - 1) / 24) * (fit.k || 1);
    ctx.save();
    ctx.translate(H.x, H.y - H.ry + (0.5 + (fit.dy || 0)) * u);
    ctx.scale(u, u);
    draw(12.5, fit);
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
    // Le bonnet de lutin : long, il retombe derrière la tête et se balance ; un grelot de laine au bout.
    "bonnet-long"(ctx, o, w, t, run, fit) {
      const color = o.hatColor;
      const sway = Math.sin(t * 2.4) * 1.6 - run * 3;
      ctx.beginPath();
      ctx.moveTo(-w, 4);
      ctx.bezierCurveTo(-w - 1, -8, -6, -15, 2, -15);
      ctx.bezierCurveTo(-6 + sway, -22, -18 + sway, -20, -22 + sway, -6);
      ctx.lineTo(-19 + sway, -6.5);
      ctx.bezierCurveTo(-15 + sway, -14, -6, -11, w * 0.4, -12);
      ctx.bezierCurveTo(w + 1, -9, w + 0.8, -4, w + 0.4, 4);
      ctx.closePath();
      ctx.fillStyle = knit(ctx, w, color, shade(color, 0.3), shade(color, -0.35));
      ctx.fill();
      ink(ctx, 1.3);
      ctx.strokeStyle = "rgba(0, 0, 0, .18)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.quadraticCurveTo(-12 + sway, -14, -19 + sway, -8);
      ctx.stroke();
      cuff(ctx, w, o.hatColor2 || WOOL, fit);
      pompon(ctx, -21 + sway, -4.5, 3.6, o.pom || WOOL);
    },
    // La chapka : de la fourrure tout autour, le dessus en cuir, les oreillettes qui pendent.
    chapka(ctx, o, w, t, run, fit) {
      const fur = o.hatColor2 || "#e9e0d0";
      const leather = o.hatColor;
      const flap = Math.sin(t * 3) * 0.6;
      // Les oreillettes, sur les oreilles : de profil, une seule (l'autre est cachée par la tête) ; de face, les deux.
      for (const side of fit?.front ? [-1, 1] : [-1]) {
        ctx.beginPath();
        const fx = fit?.front ? side * (w + 2.4) : -w + 2;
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
    // Les cache-oreilles : un arceau fin qui passe sur le crâne, une grosse boule de fourrure sur l'oreille (de profil,
    // l'autre est derrière la tête : elle ne cache plus les yeux).
    "cache-oreilles"(ctx, o, w, t, run, fit) {
      const front = fit?.front;
      ctx.beginPath();
      ctx.moveTo(-w + 2, 9);
      if (front) { ctx.moveTo(-w - 3, 9); ctx.bezierCurveTo(-w - 2, -9, w + 2, -9, w + 3, 9); }
      else ctx.bezierCurveTo(-w, -5, w * 0.1, -4.2, w * 0.45, -0.6);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = o.hatColor2 || "#c0c4cc";
      ctx.stroke();
      for (const [x, r] of front ? [[-w - 3, 5], [w + 3, 5]] : [[-w + 2, 5.6]]) {
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * TAU;
          ctx.arc(x + Math.cos(a) * r * 0.7, 10 + Math.sin(a) * r * 0.7, r * 0.45, 0, TAU);
        }
        ctx.fillStyle = o.hatColor;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, 10, r, 0, TAU);
        ctx.fill();
        ink(ctx, 1);
        ctx.fillStyle = "rgba(255, 255, 255, .3)";
        ctx.beginPath();
        ctx.arc(x - r * 0.3, 10 - r * 0.35, r * 0.38, 0, TAU);
        ctx.fill();
      }
    },
  };
  // Les lunettes de ski, relevées sur le front (par-dessus le bonnet).
  function goggles(ctx, o, w) {
    ctx.beginPath();
    ctx.moveTo(-w - 0.5, -1);
    ctx.quadraticCurveTo(0, -4, w + 0.5, -1);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#2b2f3a";
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(w * 0.05, -6.4, w * 0.95, 6.6, 3);
    const g = ctx.createLinearGradient(w * 0.05, -6, w, 0);
    g.addColorStop(0, o.goggles || "#ffb347");
    g.addColorStop(0.5, "#ff5fa2");
    g.addColorStop(1, "#7a5cff");
    ctx.fillStyle = g;
    ctx.fill();
    ink(ctx, 1.3);
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.beginPath();
    ctx.ellipse(w * 0.32, -4.2, 2.2, 0.9, -0.2, 0, TAU);
    ctx.fill();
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
    const roll = kind === "snood" ? 1.45 : 1;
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
      const flow = -run * 5.5 + Math.sin(t * 7) * run * 1.4 + Math.sin(t * 1.7) * 0.5;
      const x0 = f + 1;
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
  // B, donné par chaque perso (persos.js, art.js) juste après avoir peint son corps : clip(ctx) sa silhouette (dans son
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
    const hemline = (dy = 0, move = true) => {
      const [e, m] = hemY(dy);
      if (move) ctx.moveTo(W, e); else ctx.lineTo(W, e);
      ctx.quadraticCurveTo(f * 0.4, m, -W, e);
    };
    const hemBack = (dy) => { const [e, m] = hemY(dy); ctx.lineTo(-W, e); ctx.quadraticCurveTo(f * 0.4, m, W, e); };
    const body = () => { ctx.setTransform(outer); B.clip(ctx); ctx.setTransform(local); };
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
    // 2. Les détails, dans le corps.
    body();
    ctx.clip();
    if (puffy) quilt(ctx, B, u, w, h, f, sag, W);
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
    if (B.collar !== false) rib(0, puffy ? 3.2 * u : 2.6 * u, true);
    rib(puffy ? -2.6 * u : -2.8 * u, 0, false);
    ctx.beginPath();
    neckline();
    hemline();
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  // La doudoune : des boudins cousus (chacun gonflé, un reflet en haut, une ombre en bas), la fermeture devant.
  function quilt(ctx, B, u, w, h, f, sag, W) {
    const n = Math.max(2, Math.round(h / (6.4 * u)));
    const seam = (k) => h * k / n;
    for (let i = 0; i < n; i += 1) {
      const y = seam(i + 0.5);
      ctx.fillStyle = "rgba(255, 255, 255, .26)";
      ctx.beginPath();
      ctx.ellipse(-w * 0.28 + f * 0.2, y - 0.9 * u + sag * 0.5, w * 0.42, 1.05 * u, -0.04, 0, TAU);
      ctx.fill();
    }
    for (let i = 1; i < n; i += 1) {
      const y = seam(i);
      ctx.beginPath();
      ctx.moveTo(-W, y - sag * 0.4 - u);
      ctx.quadraticCurveTo(f * 0.5, y + sag * 1.3 - u, W, y - sag * 0.4 - u);
      ctx.lineWidth = 2 * u;
      ctx.strokeStyle = "rgba(10, 4, 20, .13)";
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-W, y - sag * 0.4);
      ctx.quadraticCurveTo(f * 0.5, y + sag * 1.3, W, y - sag * 0.4);
      ctx.lineWidth = 0.85 * u;
      ctx.strokeStyle = "rgba(20, 10, 30, .5)";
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
      const hat = HATS[o.hat];
      // De dos (l'œuf qui grimpe), les lunettes sont devant le visage : on ne voit que le bonnet.
      if (hat || (o.goggles && !s.back)) {
        headFrame(ctx, H, s.look?.p, (w0, fit) => {
          const w = w0 + 0.6;
          hat?.(ctx, o, w, t, run, fit);
          if (o.goggles && !s.back) goggles(ctx, o, w, fit);
        });
      }
      ctx.restore();
    };
    // Le haut : le perso le passe juste après avoir peint son corps (sous ses bras, sa tête, son sac).
    fn.coat = (ctx, s, B) => {
      const C = B.neck ? { u: B.u, a: B.a, f: B.f, ...B.neck } : { x: B.x, y: B.y, w: B.sw || B.w, f: B.f, u: B.su || B.u, a: B.a, pan: B.pan };
      s.collar = o.scarf ? { C, m: ctx.getTransform() } : null;
      if (!o.top || !B.clip) return;
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      coat(ctx, o, B);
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
        top: WARDROBE.wt[look.wt | 0]?.id, topColor: color, topColor2: light ? "#c8262e" : WOOL,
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
  function start(id, look) {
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
    saveOwn();
    window.dispatchEvent(new CustomEvent("monde:habits"));
  }
  const owns = (key, value) => !(value | 0) || !LOCKS.includes(key) || own.set.has(tag(key, value));
  // Ce qui reste à gagner : [clé, valeur].
  const missing = () => LOCKS.flatMap((key) => WARDROBE[key].flatMap((item, value) => (value && !owns(key, value) ? [[key, value]] : [])));
  // Gagner une pièce (le sapin) : renvoie son nom.
  function unlock(key, value) {
    if (!own.id || owns(key, value)) return "";
    own.set.add(tag(key, value));
    saveOwn();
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

  window.WorldHabits = { CATALOG, HATS: Object.keys(HATS), dress, WARDROBE, forLook, LOCKS, start, owns, missing, unlock, keep };
})();
