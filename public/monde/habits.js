/* Les habits d'hiver : bonnets, chapka, bandeau, cache-oreilles, lunettes de ski, écharpes, snood, doudoune, pull
   jacquard. Dessinés pour TOUS les persos (le Haricot, le Kafantôme, le Minou, le Gloop, le Bidule, Mochi) : chaque
   pièce se cale sur la tête du perso (H : son centre x, y et ses rayons rx, ry, donnés par persos.js à parts.js), pas
   sur une forme fixe. Le haut du corps (doudoune, pull) suit la silhouette du Haricot seulement.
   Aujourd'hui, les invités de la veillée du Chalet les portent (maps/chalet.js) ; ils sont rangés ici pour devenir des
   objets de l'inventaire / de l'apparence des joueurs (la période de Noël) : WorldHabits.CATALOG les liste, avec leur
   nom, et WorldHabits.dress(tenue) rend la fonction de dessin (look.dress, appelée par parts.js dans le repère du perso).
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
    { id: "echarpe", name: "Écharpe rayée", slot: "neck", not: "gloop" },
    { id: "snood", name: "Snood en grosse maille", slot: "neck", not: "gloop" },
    { id: "doudoune", name: "Doudoune", slot: "top", only: "haricot" },
    { id: "pull", name: "Pull jacquard", slot: "top", only: "haricot" },
  ];

  // ---------- La tête ----------
  // La largeur du crâne de chaque perso, là où se pose un chapeau (les mêmes que les chapeaux de persos.js) : le Haricot,
  // le Kafantôme, le Minou, le Gloop, le Bidule, Mochi.
  const HEAD_W = { 2: 24, 3: 27, 4: 21, 5: 21, 6: 27, 7: 22 };
  // Repère de la tête : (0, 0) au sommet du crâne, au milieu ; x vers le visage ; une seule échelle (le Haricot = 1), pour
  // que rien ne s'étire sur une tête ovale (le Gloop).
  function headFrame(ctx, H, p, draw) {
    const u = (HEAD_W[p] || H.rx * 2 - 1) / 24;
    ctx.save();
    ctx.translate(H.x, H.y - H.ry + 0.5 * u);
    ctx.scale(u, u);
    draw(12.5);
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
  // Le revers torsadé.
  function cuff(ctx, w, color) {
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(-w - 0.8, -1.6);
      ctx.quadraticCurveTo(0, -4.4, w + 1, -1.6);
      ctx.lineTo(w + 0.8, 4.6);
      ctx.quadraticCurveTo(0, 1.8, -w - 0.4, 4.8);
      ctx.closePath();
    };
    path();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(90, 60, 40, .4)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let x = -w; x < w + 2; x += 3) {
      ctx.moveTo(x, -3);
      ctx.quadraticCurveTo(x + 1.6, 0.4, x, 5);
    }
    ctx.stroke();
    ctx.restore();
    path();
    ink(ctx, 1.2);
  }
  const HATS = {
    // Le bonnet à pompon : une bande à zigzags, des points, un revers, un gros pompon.
    bonnet(ctx, o, w, t, run) {
      const color = o.hatColor;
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
      ctx.restore();
      dome(ctx, w);
      ink(ctx, 1.3);
      cuff(ctx, w, o.hatColor2 || WOOL);
      pompon(ctx, 0.4, -17.4 - run * Math.abs(Math.sin(t * 9)) * 1.4, 4.6, o.pom || WOOL);
    },
    // Le bonnet de lutin : long, il retombe derrière la tête et se balance ; un grelot de laine au bout.
    "bonnet-long"(ctx, o, w, t, run) {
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
      cuff(ctx, w, o.hatColor2 || WOOL);
      pompon(ctx, -21 + sway, -4.5, 3.6, o.pom || WOOL);
    },
    // La chapka : de la fourrure tout autour, le dessus en cuir, les oreillettes qui pendent.
    chapka(ctx, o, w, t) {
      const fur = o.hatColor2 || "#e9e0d0";
      const leather = o.hatColor;
      const flap = Math.sin(t * 3) * 0.6;
      // L'oreillette, sur l'oreille (on est de profil : l'autre est cachée par la tête).
      ctx.beginPath();
      ctx.ellipse(-w + 2, 9 + flap, 4.6, 8, 0.15, 0, TAU);
      ctx.fillStyle = fur;
      ctx.fill();
      ink(ctx, 1.1);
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
      // Le bourrelet de fourrure, ébouriffé.
      ctx.beginPath();
      for (let i = 0; i <= 12; i += 1) {
        const x = -w - 1.5 + i * ((w + 1.6) * 2) / 12;
        const y = -3.4 + Math.sin(i * 2.1) * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.quadraticCurveTo(x - 1.2, y - 2.2, x, y);
      }
      ctx.lineTo(w + 1.4, 4.2);
      for (let i = 12; i >= 0; i -= 1) ctx.lineTo(-w - 1.5 + i * ((w + 1.6) * 2) / 12, 4.4 + Math.sin(i * 1.7) * 0.7);
      ctx.closePath();
      ctx.fillStyle = fur;
      ctx.fill();
      ink(ctx, 1.2);
    },
    // Le bandeau tricoté : il couvre les oreilles, le crâne reste à l'air.
    bandeau(ctx, o, w) {
      const color = o.hatColor;
      ctx.beginPath();
      ctx.moveTo(-w - 1.4, 0);
      ctx.quadraticCurveTo(0, -5, w + 1.4, 0);
      ctx.lineTo(w + 1.2, 7.4);
      ctx.quadraticCurveTo(0, 2.2, -w - 1.2, 7.6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = shade(color, -0.3);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let x = -w; x < w + 2; x += 2.6) {
        ctx.moveTo(x, -3);
        ctx.lineTo(x + 1, 8);
      }
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-w - 1.4, 0);
      ctx.quadraticCurveTo(0, -5, w + 1.4, 0);
      ctx.lineTo(w + 1.2, 7.4);
      ctx.quadraticCurveTo(0, 2.2, -w - 1.2, 7.6);
      ctx.closePath();
      ink(ctx, 1.2);
      // Le nœud torsadé, sur le côté.
      ctx.beginPath();
      ctx.ellipse(-w * 0.45, 0.8, 3.2, 2.4, -0.3, 0, TAU);
      ctx.fillStyle = o.hatColor2 || shade(color, 0.2);
      ctx.fill();
      ink(ctx, 1);
    },
    // Les cache-oreilles : un arceau fin qui passe sur le crâne, une grosse boule de fourrure sur l'oreille (de profil,
    // l'autre est derrière la tête : elle ne cache plus les yeux).
    "cache-oreilles"(ctx, o, w) {
      ctx.beginPath();
      ctx.moveTo(-w + 2, 9);
      ctx.bezierCurveTo(-w, -5, w * 0.1, -4.2, w * 0.45, -0.6);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = o.hatColor2 || "#c0c4cc";
      ctx.stroke();
      for (const [x, r] of [[-w + 2, 5.6]]) {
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
  // L'écharpe : deux tours, rayée, un pan qui pend devant et vole derrière en courant.
  function scarf(ctx, o, H, t, run, kind) {
    const y = H.y + H.ry * 0.86;
    const w = H.rx * 1.08;
    const color = o.scarfColor;
    const stripe = o.scarfStripe || WOOL;
    const roll = kind === "snood" ? 1.5 : 1;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(-w + H.x, y - 3.4 * roll);
      ctx.quadraticCurveTo(H.x, y + 1.4 * roll, w + H.x, y - 3.6 * roll);
      ctx.lineTo(w + H.x - 0.3, y + 3.2 * roll);
      ctx.quadraticCurveTo(H.x, y + 7.6 * roll, -w + H.x + 0.3, y + 3.2 * roll);
      ctx.closePath();
    };
    path();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (kind === "snood") {
      // La grosse maille : des torsades.
      ctx.strokeStyle = shade(color, -0.3);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let x = -w; x < w; x += 3.4) {
        ctx.moveTo(H.x + x, y - 4);
        ctx.quadraticCurveTo(H.x + x + 2, y + 1, H.x + x, y + 10);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = stripe;
      for (let x = -w; x < w; x += 5.2) ctx.fillRect(H.x + x, y - 6, 2, 16);
    }
    ctx.restore();
    path();
    ink(ctx, 1.2);
    if (kind === "snood") return;
    // Le pan, devant.
    const flow = -run * 5.5 + Math.sin(t * 7) * run * 1.4 + Math.sin(t * 1.7) * 0.5;
    const x0 = H.x + w * 0.45;
    const y0 = y + 2;
    const len = H.ry * 0.85;
    const tip = x0 + 1.2 + flow;
    ctx.beginPath();
    ctx.moveTo(x0 - 2.2, y0);
    ctx.quadraticCurveTo(x0 - 2.2 + flow * 0.4, y0 + len / 2, tip - 2.2, y0 + len);
    ctx.lineTo(tip + 2.2, y0 + len);
    ctx.quadraticCurveTo(x0 + 2.2 + flow * 0.4, y0 + len / 2, x0 + 2.2, y0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = stripe;
    for (let k = 0.3; k < 1; k += 0.33) ctx.fillRect(Math.min(x0, tip) - 6, y0 + len * k, Math.abs(tip - x0) + 12, 1.6);
    ctx.restore();
    ink(ctx, 1.1);
    ctx.strokeStyle = stripe;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const fx = tip - 2.2 + (i + 0.5) * 1.1;
      ctx.moveTo(fx, y0 + len);
      ctx.lineTo(fx + flow * 0.15, y0 + len + 2.2);
    }
    ctx.stroke();
  }

  // ---------- Le haut du corps (le Haricot) ----------
  function beanShape(ctx) {
    ctx.beginPath();
    ctx.moveTo(1, -56);
    ctx.bezierCurveTo(11, -56, 15, -46, 13.5, -34);
    ctx.bezierCurveTo(12.5, -22, 15, -9, 1, -9);
    ctx.bezierCurveTo(-12, -9, -13, -20, -12.5, -32);
    ctx.bezierCurveTo(-12, -46, -9, -56, 1, -56);
    ctx.closePath();
  }
  function top(ctx, o) {
    ctx.save();
    beanShape(ctx);
    ctx.clip();
    if (o.top === "doudoune") {
      ctx.fillStyle = o.topColor;
      ctx.fillRect(-16, -34, 34, 26);
      ctx.strokeStyle = "rgba(20, 12, 30, .35)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (const y of [-27, -21, -15]) {
        ctx.moveTo(-16, y);
        ctx.quadraticCurveTo(1, y + 1.6, 18, y);
      }
      ctx.moveTo(2.5, -32);
      ctx.lineTo(2.5, -8);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, .22)";
      ctx.beginPath();
      ctx.ellipse(-6, -24, 4, 1.6, -0.1, 0, TAU);
      ctx.ellipse(-6, -18.2, 3.4, 1.3, -0.1, 0, TAU);
      ctx.fill();
    } else if (o.top === "pull") {
      ctx.fillStyle = o.topColor;
      ctx.fillRect(-16, -34, 34, 26);
      ctx.fillStyle = o.topColor2 || WOOL;
      ctx.fillRect(-16, -22.5, 34, 6);
      ctx.fillStyle = o.topColor;
      for (let x = -14; x <= 16; x += 4.2) {
        ctx.beginPath();
        ctx.moveTo(x, -21.6);
        ctx.lineTo(x + 1.7, -19.5);
        ctx.lineTo(x, -17.4);
        ctx.lineTo(x - 1.7, -19.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(42, 20, 12, .35)";
      ctx.fillRect(-16, -22.9, 34, 0.8);
      ctx.fillRect(-16, -16.9, 34, 0.8);
      // Les côtes du bas.
      ctx.strokeStyle = "rgba(0, 0, 0, .2)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let x = -14; x < 16; x += 2.2) {
        ctx.moveTo(x, -12.5);
        ctx.lineTo(x, -9);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // La fonction de dessin d'une tenue (look.dress) : appelée par parts.js dans le repère du perso, avant le chapeau.
  function dress(o) {
    return (ctx, s, H) => {
      if (!H) return;
      const t = s.t || 0;
      const run = Math.max(0, Math.min(1.5, s.speed || 0));
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      // Le haut ne va qu'au Haricot (look.p 2), seul perso dont on connaît la silhouette.
      if (o.top && s.look?.p === 2 && s.pose !== "sleep") top(ctx, o);
      // Le Gloop n'a pas de cou : une écharpe lui ferait une jupe.
      if (o.scarf && s.look?.p !== 5) scarf(ctx, o, H, t, run, o.scarf);
      const hat = HATS[o.hat];
      if (hat || o.goggles) {
        headFrame(ctx, H, s.look?.p, (w0) => {
          const w = w0 + 0.6;
          hat?.(ctx, o, w, t, run);
          if (o.goggles) goggles(ctx, o, w);
        });
      }
      ctx.restore();
    };
  }

  // ---------- Le vestiaire des joueurs (Apparence → Hiver, à Noël) ----------
  // Dans l'apparence du joueur (look, gardée par le serveur online : LOOK de world.js) : wh le bonnet, ws le cou, wg les
  // lunettes de ski, wt le haut (le Haricot seulement), wc la couleur de la laine. 0 : rien. Portés pendant la saison de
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
    wt: [{ label: "Pas de haut (le Haricot seulement)", short: "Aucun" }, { label: "Doudoune (le Haricot seulement)", short: "Doudoune", id: "doudoune" }, { label: "Pull jacquard (le Haricot seulement)", short: "Pull", id: "pull" }],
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

  window.WorldHabits = { CATALOG, HATS: Object.keys(HATS), dress, WARDROBE, forLook };
})();
