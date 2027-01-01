/* Kafmonde — le dessin des petits compagnons (compagnon.js les fait vivre). Chaque animal est dessiné deux fois : d'abord le trait
   de tous ses morceaux, puis leurs couleurs par-dessus. Il n'a donc qu'une seule silhouette, sans couture entre les pattes, le
   corps et la tête. Le pelage est un dégradé chaud en haut, violet dans l'ombre. Robe, motif, yeux, accessoire : au choix. */
(() => {
  "use strict";

  const TAU = Math.PI * 2, INK = "#241430", OMBRE = "#4b2372";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  const melanges = new Map();
  function mix(a, b, k) {
    const cle = a + b + k;
    let c = melanges.get(cle);
    if (!c) {
      const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
      c = "#" + [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * k).toString(16).padStart(2, "0")).join("");
      melanges.set(cle, c);
    }
    return c;
  }

  // ---------- Les choix. Toujours ajouter à la fin : les numéros partent en ligne et restent sur le compte. ----------

  const LIST = [
    { label: "Aucun compagnon", short: "Aucun" },
    { label: "Chaton", short: "Chaton", bebe: true, body: "#f0a050", belly: "#fff2de", mark: "#c4682a", oreille: "chat", queue: "chat", motif: 2, yeux: "#5fae4a", noms: ["Caramel", "Moka", "Biscotte"] },
    { label: "Chiot", short: "Chiot", body: "#d29a64", belly: "#fff4e4", mark: "#7c4a2c", oreille: "chien", queue: "chien", motif: 3, yeux: "#6b4024", noms: ["Filou", "Kebab", "Pépite"] },
    { label: "Renardeau", short: "Renard", body: "#ec7231", belly: "#fff6ea", mark: "#43263a", oreille: "renard", queue: "touffe", motif: 0, joues: true, gants: "#43263a", yeux: "#c98420", noms: ["Roux", "Malin", "Braise"] },
    { label: "Lapin", short: "Lapin", body: "#ece6f2", belly: "#ffffff", mark: "#b9a9cf", oreille: "lapin", queue: "pompon", motif: 1, hop: true, yeux: "#a0507a", noms: ["Flocon", "Câlin", "Radis"] },
    { label: "Poussin", short: "Poussin", oiseau: "poussin", body: "#ffd648", belly: "#fff3b8", mark: "#e0992a", bec: "#ff9636", hop: true, motif: 1, yeux: "#3a2440", noms: ["Piou", "Citron", "Maïs"] },
    { label: "Petit loup", short: "Loup", body: "#8493b0", belly: "#f1f4fa", mark: "#4f5b78", oreille: "loup", queue: "touffe", motif: 0, joues: true, yeux: "#e0a52c", noms: ["Lune", "Brume", "Croc"] },
    { label: "Chat", short: "Chat", adulte: true, body: "#3d3752", belly: "#5a5276", mark: "#252034", oreille: "chat", queue: "chat", motif: 1, yeux: "#ffd83d", noms: ["Minuit", "Réglisse", "Ombre"] },
    { label: "Panda", short: "Panda", body: "#cf5a2e", belly: "#3c2030", mark: "#7d2c1c", oreille: "panda", queue: "anneaux", motif: 0, joues: true, museau: "#fff4e6", gants: "#3c2030", yeux: "#4a2a1c", noms: ["Bambou", "Cannelle", "Paprika"] },
    { label: "Pingouin", short: "Pingouin", oiseau: "pingouin", body: "#3f4f78", belly: "#ffffff", mark: "#2a3556", bec: "#ffab3a", motif: 1, yeux: "#2a1a34", noms: ["Glaçon", "Pingu", "Iceberg"] },
    { label: "Dragonneau", short: "Dragon", body: "#58b98a", belly: "#fdf0b8", mark: "#2f7f68", oreille: "cornes", queue: "dragon", motif: 1, yeux: "#e8792a", noms: ["Étincelle", "Jade", "Cendre"] },
  ];
  const ROBES = [
    { label: "D'origine" },
    { label: "Neige", body: "#f3f0f8", belly: "#ffffff", mark: "#c3bbd8" },
    { label: "Crème", body: "#f2d9b0", belly: "#fff8ea", mark: "#c79660" },
    { label: "Caramel", body: "#dc9148", belly: "#ffedd2", mark: "#95532a" },
    { label: "Chocolat", body: "#85573c", belly: "#ead0b2", mark: "#4f2f23" },
    { label: "Cendre", body: "#929bb0", belly: "#f0f3f8", mark: "#5a637c" },
    { label: "Nuit", body: "#3d3856", belly: "#736b94", mark: "#241f36" },
    { label: "Rose", body: "#f59fbd", belly: "#ffedf3", mark: "#d05c8a" },
    { label: "Menthe", body: "#85d6b5", belly: "#effff8", mark: "#3c9a7e" },
    { label: "Ciel", body: "#84b9f3", belly: "#eef7ff", mark: "#4275c2" },
    { label: "Lavande", body: "#b69cef", belly: "#f6f0ff", mark: "#7856c2" },
    { label: "Or", body: "#f4c443", belly: "#fff5cb", mark: "#c2821a" },
  ];
  const MOTIFS = ["D'origine", "Uni", "Tigré", "Tacheté", "Gants blancs", "Masque", "Bicolore"].map((label) => ({ label }));
  const YEUX = [{ label: "D'origine" }, { label: "Noisette", c: "#8f5a2a" }, { label: "Vert", c: "#45a84e" }, { label: "Bleu", c: "#3f8cea" }, { label: "Ambre", c: "#f2a62a" }, { label: "Violet", c: "#9656de" }, { label: "Rose", c: "#ec5a94" }, { label: "Vairons", c: "#3f8cea", c2: "#f2a62a" }];
  const ACCESSOIRES = ["Aucun", "Grelot", "Bandana", "Nœud papillon", "Écharpe", "Petit nœud", "Fleur", "Couronne", "Bonnet", "Lunettes"].map((label) => ({ label }));
  const TEINTES = [{ label: "Rouge", c: "#e5405f" }, { label: "Orange", c: "#ff8f33" }, { label: "Jaune", c: "#ffcf3d" }, { label: "Vert", c: "#45b36b" }, { label: "Bleu", c: "#3f86e0" }, { label: "Violet", c: "#8c5ad6" }, { label: "Rose", c: "#ff8fb8" }, { label: "Blanc", c: "#f4f1fa" }, { label: "Noir", c: "#3a3348" }];
  const TAILLES = [{ label: "Normal", k: 1 }, { label: "Petit", k: 0.84 }, { label: "Grand", k: 1.18 }];
  // l : [robe, motif, yeux, accessoire, couleur de l'accessoire, taille].
  const CHOIX = [ROBES, MOTIFS, YEUX, ACCESSOIRES, TEINTES, TAILLES];
  const propre = (l) => CHOIX.map((liste, i) => (Array.isArray(l) && Number.isInteger(l[i]) && l[i] >= 0 && l[i] < liste.length ? l[i] : 0));

  const robes = new Map();
  function robeDe(kind, l) {
    const cle = `${kind}-${l[0]}-${l[1]}-${l[2]}`;
    let r = robes.get(cle);
    if (!r) {
      const e = LIST[kind], n = l[0] ? ROBES[l[0]] : e, y = l[2] ? YEUX[l[2]] : { c: e.yeux };
      // Le ventre sombre du panda roux et les gants foncés suivent la robe.
      const belly = l[0] && e.museau ? n.mark : n.belly;
      r = { ...e, body: n.body, belly, mark: n.mark, clair: e.museau ? (l[0] ? n.belly : e.museau) : belly, gants: e.gants && (l[0] ? mix(n.mark, "#20122c", 0.45) : e.gants), m: l[1] || e.motif, oeil: y.c, oeil2: y.c2 || y.c };
      if (l[1]) r.joues = l[1] === 1 ? false : e.joues;
      if (l[1] === 4) r.gants = "#ffffff";
      r.ligne = mix(r.body, INK, 0.62);
      r.loin = mix(r.body, OMBRE, 0.26);
      robes.set(cle, r);
    }
    return r;
  }

  // ---------- Les outils ----------

  // passe 0 : le trait de tout le monde ; passe 1 : les couleurs.
  let passe = 0;
  const TRAIT = 2.9;
  const P = (d) => new Path2D(d);
  const rond = (x, y, rx, ry, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, TAU); return p; };
  const poil = (ctx, c, y0, y1) => { const g = ctx.createLinearGradient(-1.5, y0, 2, y1); g.addColorStop(0, mix(c, "#fff4dc", 0.3)); g.addColorStop(0.42, c); g.addColorStop(1, mix(c, OMBRE, 0.3)); return g; };
  // Un morceau ; filet : sa limite, fine, là où il passe devant un autre.
  function bout(ctx, chemin, couleur, filet = 0, ligne = INK) {
    if (!passe) { ctx.lineWidth = TRAIT; ctx.strokeStyle = INK; ctx.stroke(chemin); return false; }
    ctx.fillStyle = couleur; ctx.fill(chemin);
    if (filet) { ctx.lineWidth = filet; ctx.strokeStyle = ligne; ctx.stroke(chemin); }
    return true;
  }
  const dedans = (ctx, chemin, f) => { if (!passe) return; ctx.save(); ctx.clip(chemin); f(); ctx.restore(); };
  const tache = (ctx, x, y, rx, ry, c, a = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
  // Un ruban d'épaisseur variable le long d'une courbe (les queues, l'écharpe).
  function ruban(pts, large) {
    const a = [], b = [], n = pts.length - 1;
    for (let i = 0; i <= n; i += 1) {
      const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[Math.min(n, i + 1)], d = Math.hypot(x1 - x0, y1 - y0) || 1, w = large(i / n);
      a.push([pts[i][0] - ((y1 - y0) / d) * w, pts[i][1] + ((x1 - x0) / d) * w]); b.push([pts[i][0] + ((y1 - y0) / d) * w, pts[i][1] - ((x1 - x0) / d) * w]);
    }
    const [x0, y0] = pts[n - 1], [x1, y1] = pts[n], d = Math.hypot(x1 - x0, y1 - y0) || 1, w = large(1);
    const tour = [...a, [x1 + ((x1 - x0) / d) * w * 1.2, y1 + ((y1 - y0) / d) * w * 1.2], ...b.reverse()], p = new Path2D(), m = (q, r) => [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2];
    p.moveTo(...m(tour[tour.length - 1], tour[0]));
    tour.forEach((q, i) => p.quadraticCurveTo(...q, ...m(q, tour[(i + 1) % tour.length])));
    p.closePath();
    return p;
  }
  // Une courbe qui part de (x, y), l'angle qui tourne de a vers a + tourne (0 : à droite, -π/2 : en haut).
  function tige(x, y, a, tourne, longueur, n = 7) {
    const pts = [[x, y]];
    for (let i = 0; i < n; i += 1) { const q = a + tourne * (i / (n - 1)) ** 1.3, [px, py] = pts[i]; pts.push([px + (Math.cos(q) * longueur) / n, py + (Math.sin(q) * longueur) / n]); }
    return pts;
  }

  // ---------- Le visage ----------

  // Un grand œil brillant : l'iris s'éclaire vers le bas, deux reflets. fermé : il dort ou cligne ; heureux : ^.
  function oeil(ctx, x, y, rx, ry, c, st) {
    if (st.heureux || st.sleep > 0.5 || st.blink) {
      ctx.beginPath();
      if (st.heureux) ctx.arc(x, y + 1.3, rx * 1.05, Math.PI * 1.12, Math.PI * 1.88); else ctx.arc(x, y - 0.3, rx * 1.05, 0.25, Math.PI - 0.25);
      ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      return;
    }
    tache(ctx, x, y, rx, ry, INK);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, rx - 0.55, ry - 0.55, 0, 0, TAU); ctx.clip();
    const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
    g.addColorStop(0.1, mix(c, INK, 0.72)); g.addColorStop(0.62, c); g.addColorStop(1, mix(c, "#ffffff", 0.5));
    ctx.fillStyle = g; ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
    tache(ctx, x + 0.15, y - 0.1, rx * (st.adulte ? 0.24 : 0.5), ry * (st.adulte ? 0.76 : 0.62), "#1c0f26");
    ctx.restore();
    if (st.adulte) { ctx.beginPath(); ctx.moveTo(x - rx - 0.3, y - ry * 0.2); ctx.quadraticCurveTo(x, y - ry * 1.5, x + rx + 0.3, y - ry * 0.2); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); }
    tache(ctx, x - rx * 0.32, y - ry * 0.42, rx * 0.4, rx * 0.44, "#ffffff");
    tache(ctx, x + rx * 0.36, y + ry * 0.42, rx * 0.2, rx * 0.2, "rgba(255, 255, 255, .85)");
  }

  const TETE_POIL = P("M-8.6-1C-9.6-7.2-4.6-9.6.4-9.6C6-9.6 10-6.6 9.8-.6C9.9 1.2 10.6 2 11.5 2.7C10.6 3.4 10 3.5 9.6 3.9C8.4 7.6 4.6 8.9.8 8.7C-2.6 8.7-5 8-6.6 6.7C-7.8 7-9.2 6.9-10.4 6.1C-9.5 5.5-9.2 4.9-9.2 4.5C-10.3 4.1-11.3 3.3-11.8 2.2C-10.2 2.1-9 .8-8.6-1Z");
  const TETE_RONDE = P("M-9.3 0C-9.5-6.6-5-9.5.4-9.5C6-9.5 9.9-6.4 9.9-.2C9.9 5.4 6.2 8.8.6 8.8C-5 8.8-9.1 5.7-9.3 0Z");
  const JOUES = P("M-13 2.6C-8.4 1.2-5.6 3.4-3 3.9C-.4 4.2 1.6 1.2 3.1-2.2C4.5 1.2 6 3.9 7.8 3.2C9.4 2.6 10.8 1.6 13 1.8L13 11L-13 11Z");

  const OREILLES = {
    chat: ["M-4.4 2.6C-4.3-2.6-3-6.9-1.5-8.7C-.4-9.7.9-8.4 2-6.2C3.5-3.3 4.3-.6 4.6 2.2Z", "M-2.1 1.4C-2-2-1.3-4.8-.5-6C.3-6.4 1.3-4.4 2-2.4C2.4-1 2.6.3 2.7 1.2Z"],
    renard: ["M-4.6 2.6C-4.7-3.4-3.2-9-1.4-11.3C-.3-12.3 1-10.8 2.2-8C3.8-4.3 4.7-.8 5 2.2Z", "M-2.3 1.4C-2.3-2.6-1.4-6.4-.4-8.2C.5-8.4 1.6-5.6 2.3-3C2.7-1.2 2.9.2 3 1.2Z"],
    loup: ["M-4.6 2.6C-4.7-2.8-3.4-7.8-1.6-9.9C-.4-10.8.9-9.4 2.1-7C3.7-3.8 4.6-.7 4.9 2.2Z", "M-2.2 1.4C-2.2-2.2-1.4-5.4-.5-7C.4-7.3 1.5-5 2.2-2.6C2.6-1.1 2.8.2 2.9 1.2Z"],
    panda: ["M-4.8 2.4C-5.6-2.6-3.8-6.6-.4-6.9C3.2-7 5-3.4 4.8 2Z", "M-2.9 1.4C-3.2-2-2-4.4-.2-4.5C1.9-4.6 3-2 2.9 1.2Z"],
    lapin: ["M-3.2 2C-4.6-4.6-4.6-13-1.9-16.6C-.5-18.3 1.5-17.5 2.5-14.6C4-10 3.8-3.4 3 2Z", "M-1.5.6C-2.4-5-2.3-11.2-.8-14C.1-15.3 1.1-14.2 1.6-12C2.3-8.2 2-3.2 1.5.6Z"],
  };
  for (const k of Object.keys(OREILLES)) OREILLES[k] = OREILLES[k].map(P);

  function oreille(ctx, r, st, loin) {
    const forme = OREILLES[r.oreille];
    if (!forme) return;
    const mou = st.sway || 0, tic = !loin && !(st.sleep > 0.5) && st.t % 5.3 < 0.16 ? 0.24 : 0;
    ctx.save();
    ctx.translate(loin ? 5.5 : -4.9, -6.6);
    ctx.rotate(r.oreille === "lapin" ? (loin ? 0.2 : -0.16) + (st.sleep > 0.5 ? -1.15 : -0.5 * st.run) + mou * 0.6 + tic : (loin ? 0.3 : -0.3) + mou * 0.35 - st.run * 0.16 + tic);
    bout(ctx, forme[0], loin ? r.loin : poil(ctx, r.body, -9, 2));
    if (passe) { ctx.fillStyle = r.oreille === "panda" ? r.clair : loin ? "#d97f98" : "#f7a3b4"; ctx.fill(forme[1]); }
    // Le bout noir du renard et du loup.
    if (passe && (r.oreille === "renard" || r.m === 5)) dedans(ctx, forme[0], () => tache(ctx, -0.6, -11, 4.6, r.oreille === "lapin" ? 9 : 5.4, r.gants && r.gants !== "#ffffff" ? r.gants : r.mark));
    ctx.restore();
  }
  // L'oreille tombante du chiot, par-dessus la tête.
  function tombante(ctx, r, st, loin) {
    ctx.save();
    ctx.translate(loin ? 7.2 : -6.6, -6.2);
    ctx.rotate((loin ? -0.34 : 0.26) - st.run * 0.3 * (loin ? 0.4 : 1) + (st.sway || 0) * 0.7);
    const p = P("M-2.8-1.6C-5.8 1.4-6.6 7.4-4.2 10.6C-2.4 12.6.8 11.4 1.9 8.2C2.9 5 3.2 1.6 2.6-.8C1.2-3-1.4-3-2.8-1.6Z"), c = r.m === 1 ? mix(r.body, r.mark, 0.4) : r.mark;
    bout(ctx, p, loin ? mix(c, OMBRE, 0.25) : poil(ctx, c, -3, 12), 1, mix(c, INK, 0.6));
    ctx.restore();
  }
  function corne(ctx, r, x, a, loin) {
    ctx.save(); ctx.translate(x, -7.4); ctx.rotate(a);
    const p = P("M-2.5 1.6C-2.9-2.4-2-6.4.6-8.8C1.1-5.4 2.6-2 2.5 1.4Z");
    if (bout(ctx, p, loin ? "#d8b878" : "#ffe9b4")) dedans(ctx, p, () => { ctx.lineWidth = 0.8; ctx.strokeStyle = "rgba(150, 96, 40, .55)"; ctx.beginPath(); for (const y of [-1, -3.4, -5.6]) { ctx.moveTo(-3, y); ctx.quadraticCurveTo(0, y + 1.2, 3, y - 0.3); } ctx.stroke(); });
    ctx.restore();
  }

  function tete(ctx, r, st, acc, teinte) {
    const forme = r.joues || r.oreille === "chat" ? TETE_POIL : TETE_RONDE;
    const chien = r.oreille === "chien", dragon = r.oreille === "cornes";
    if (dragon) { corne(ctx, r, 5.2, 0.42, true); corne(ctx, r, -3.6, -0.3, false); } else { oreille(ctx, r, st, true); oreille(ctx, r, st, false); }
    if (chien) tombante(ctx, r, st, true);
    bout(ctx, forme, poil(ctx, r.body, -9, 9.5), 0.9, r.ligne);
    dedans(ctx, forme, () => {
      if (r.m === 2) { ctx.fillStyle = r.mark; for (const [x, h, a] of [[-2.2, 4.6, -0.16], [1.6, 5.6, 0], [5.2, 4.6, 0.16]]) { ctx.save(); ctx.translate(x, -9.9); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-1.1, 0); ctx.quadraticCurveTo(-0.5, h * 0.7, 0, h); ctx.quadraticCurveTo(0.7, h * 0.7, 1.1, 0); ctx.fill(); ctx.restore(); } for (const y of [1.2, 4.2]) { ctx.beginPath(); ctx.moveTo(-11.5, y - 0.6); ctx.quadraticCurveTo(-8, y + 0.1, -5.6, y + 0.9); ctx.quadraticCurveTo(-8, y + 1.5, -11.5, y + 1.2); ctx.fill(); } }
      if (r.m === 3) { tache(ctx, -2.4, -0.6, 4.7, 5.4, r.mark, 0.2); if (!chien) tache(ctx, 8.6, -6.6, 3.6, 3, r.mark, 0.4); }
      if (r.m === 5) { const g = ctx.createRadialGradient(3.4, 3.4, 1.5, 3.4, 3.4, 9); g.addColorStop(0, r.mark); g.addColorStop(0.55, r.mark); g.addColorStop(1, `${r.mark}00`); ctx.fillStyle = g; ctx.fillRect(-12, -10, 26, 22); }
      if (r.m === 6) { ctx.beginPath(); ctx.moveTo(1, -10); ctx.quadraticCurveTo(3.2, -3, -1.4, 2.4); ctx.quadraticCurveTo(-4, 6, -4.4, 10); ctx.lineTo(12, 10); ctx.quadraticCurveTo(10.4, 5, 7.6, 2.4); ctx.quadraticCurveTo(4.2, -3, 4.6, -10); ctx.closePath(); ctx.fillStyle = r.clair; ctx.fill(); }
      if (r.joues) {
        ctx.fillStyle = r.clair; ctx.fill(JOUES);
        if (r.oreille === "panda") { tache(ctx, -2, -4.4, 2.4, 1.5, r.clair, -0.3); tache(ctx, 7, -4.6, 2, 1.4, r.clair, 0.3); ctx.strokeStyle = r.mark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-1.8, 3); ctx.quadraticCurveTo(-2.6, 6, -4.6, 8); ctx.moveTo(8, 3); ctx.quadraticCurveTo(8.6, 5.4, 9.4, 7); ctx.stroke(); }
      }
      // Le museau : deux bosses claires ; la lumière du ciel sur le front, l'ombre sous le menton.
      if (r.m !== 5) { const c = mix(r.clair, "#ffffff", 0.25); if (chien || dragon) tache(ctx, 4.6, 5.6, 5.4, 3.9, dragon ? mix(r.body, "#fff6d0", 0.32) : c); else { tache(ctx, 2.2, 5.5, 2.9, 2.3, c); tache(ctx, 5.4, 5.5, 2.6, 2.2, c); } }
      tache(ctx, -2.6, -6.8, 5.4, 2, "rgba(255, 250, 235, .3)", -0.28);
      tache(ctx, 0, 10.2, 9, 2.4, "rgba(75, 35, 114, .2)");
    });
    if (passe) {
      oeil(ctx, -0.9, 0.5, 2.5, 3.1, r.oeil, st); oeil(ctx, 7, 0.5, 2.1, 2.95, r.oeil2, st);
      tache(ctx, -4.9, 4.4, 2.3, 1.35, "rgba(255, 104, 140, .42)"); tache(ctx, 9, 4.2, 1.2, 1.1, "rgba(255, 104, 140, .34)");
      const nx = chien ? 5.2 : dragon ? 5.4 : 3.9, ny = chien ? 3.5 : 3.7;
      ctx.lineCap = "round"; ctx.lineWidth = 1; ctx.strokeStyle = mix(r.ligne, INK, 0.5);
      if (dragon) { tache(ctx, nx - 1.5, ny + 0.6, 0.6, 0.8, INK); tache(ctx, nx + 1.3, ny + 0.5, 0.55, 0.75, INK); ctx.beginPath(); ctx.moveTo(nx - 4, ny + 3); ctx.quadraticCurveTo(nx - 0.4, ny + 4.6, nx + 3, ny + 2.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(nx - 2.6, ny + 3.5); ctx.lineTo(nx - 2, ny + 5); ctx.lineTo(nx - 1.3, ny + 3.9); ctx.fillStyle = "#ffffff"; ctx.fill(); }
      else {
        // La bouche en « ω », la langue quand il est content ou qu'il court.
        const gai = st.heureux || (st.run > 0.5 && chien);
        if (gai) { ctx.beginPath(); ctx.moveTo(nx - 1.8, ny + 2.4); ctx.quadraticCurveTo(nx, ny + 2.9, nx + 1.7, ny + 2.3); ctx.quadraticCurveTo(nx + 1.5, ny + 5.4, nx - 0.1, ny + 5.5); ctx.quadraticCurveTo(nx - 1.8, ny + 5.2, nx - 1.8, ny + 2.4); ctx.fillStyle = "#8c2340"; ctx.fill(); tache(ctx, nx, ny + 4.5, 1.2, 1.1, "#ff8aa4"); }
        ctx.beginPath(); ctx.moveTo(nx - 2.7, ny + 2); ctx.quadraticCurveTo(nx - 1.3, ny + 3.3, nx, ny + 1.8); ctx.quadraticCurveTo(nx + 1.2, ny + 3.3, nx + 2.4, ny + 1.9); ctx.stroke();
        const k = chien ? 1.35 : 1, c = chien || r.joues ? "#2e1a2e" : r.m === 5 || r.body === "#3d3752" ? "#8a5570" : "#e56f8c";
        ctx.beginPath(); ctx.moveTo(nx - 1.5 * k, ny - 0.5); ctx.quadraticCurveTo(nx, ny - 1.5 * k, nx + 1.5 * k, ny - 0.5); ctx.quadraticCurveTo(nx + 0.9 * k, ny + 1.1 * k, nx, ny + 1.3 * k); ctx.quadraticCurveTo(nx - 0.9 * k, ny + 1.1 * k, nx - 1.5 * k, ny - 0.5); ctx.fillStyle = c; ctx.fill();
        tache(ctx, nx - 0.5, ny - 0.4, 0.6, 0.3, "rgba(255, 255, 255, .75)");
      }
      if (r.oreille === "chat" || r.oreille === "lapin") { ctx.lineWidth = 0.7; ctx.strokeStyle = mix(r.body, r.body < "#7" ? "#ffffff" : INK, 0.45); ctx.beginPath(); for (const [a, b] of [[4.6, 3.8], [6, 6.4]]) { ctx.moveTo(-3.4, a); ctx.quadraticCurveTo(-7, a - 0.5, -11, b); } ctx.moveTo(9, 5); ctx.lineTo(13, 4.4); ctx.moveTo(8.8, 6.2); ctx.lineTo(12.6, 6.8); ctx.stroke(); }
    }
    if (chien) tombante(ctx, r, st, false);
    if (r.bebe && acc < 7) for (const [x, a, h] of [[-1, -0.5, 3.4], [2.4, 0.5, 3.2], [0.7, 0, 4.6]]) { ctx.save(); ctx.translate(x, -8.6); ctx.rotate(a); bout(ctx, P(`M-1.7 1.4Q-1-1.6 .3-${h}Q1.5-1.4 1.7 1.4Z`), r.body); ctx.restore(); }
    surTete(ctx, acc, teinte, st, 0, -9.2);
  }

  // ---------- Les accessoires ----------

  function surTete(ctx, acc, c, st, x, y) {
    const l = mix(c, INK, 0.6);
    ctx.save(); ctx.translate(x, y);
    if (acc === 5) { // le petit nœud, posé contre l'oreille
      ctx.translate(-3.4, 0.6); ctx.rotate(-0.3);
      for (const s of [-1, 1]) { ctx.save(); ctx.scale(s, 1); bout(ctx, P("M.6 0C2-3.6 5.6-4.6 6.6-3.2C7.4-1.6 7.4 1.8 6.4 3C5.2 4.2 2 3 .6 0Z"), poil(ctx, c, -4, 4), 0.9, l); if (passe) { ctx.beginPath(); ctx.moveTo(1.6, 0); ctx.lineTo(4.4, -0.8); ctx.moveTo(1.6, 0.4); ctx.lineTo(4, 1.2); ctx.lineWidth = 0.8; ctx.strokeStyle = l; ctx.stroke(); } ctx.restore(); }
      bout(ctx, rond(0, 0, 1.9, 2.1), mix(c, "#ffffff", 0.22), 0.9, l);
    } else if (acc === 6) { // la fleur
      ctx.translate(-4.2, 0.8);
      for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU - 1.57; bout(ctx, rond(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 2.4, 2.1, a), mix(c, "#ffffff", i % 2 ? 0.16 : 0.04), 0.8, l); }
      bout(ctx, rond(0, 0, 1.9, 1.9), c === "#ffcf3d" ? "#a8622a" : "#ffd84a", 0.8, "#a0641a");
    } else if (acc === 7) { // la couronne
      ctx.translate(0.9, 0.4); ctx.rotate(-0.06);
      const p = P("M-5.6 1.6L-6.6-5.4L-3.3-2.6L0-7.4L3.3-2.6L6.6-5.4L5.6 1.6Q0 3.4-5.6 1.6Z");
      bout(ctx, p, poil(ctx, "#ffc93a", -7, 3), 0.9, "#8a5410");
      for (const [px, py] of [[-6.6, -5.6], [0, -7.7], [6.6, -5.6]]) bout(ctx, rond(px, py, 1.2, 1.2), "#fff0b0", 0.7, "#8a5410");
      if (passe) { tache(ctx, 0, -0.6, 1.5, 1.7, c); tache(ctx, -0.5, -1.2, 0.5, 0.5, "#ffffff"); tache(ctx, -3.6, -0.3, 0.9, 0.9, "#ffffff"); tache(ctx, 3.6, -0.3, 0.9, 0.9, "#ffffff"); }
    } else if (acc === 8) { // le bonnet de laine, son pompon qui suit
      ctx.translate(0.8, 2.2); ctx.rotate(-0.08);
      const dome = P("M-7.6 0C-7.6-6.4-4-9.4 0-9.4C4.4-9.4 7.8-6.4 7.8 0Z"), rev = P("M-8.6-.6Q-9-3.2-7.4-3.4Q.2-5.2 7.6-3.4Q9.2-3.2 8.8-.6Q9 1.4 7.4 1.2Q.2-.6-7.2 1.2Q-8.8 1.4-8.6-.6Z");
      bout(ctx, rond((st.sway || 0) * 3, -11, 2.9, 2.8), "#fbf8ff");
      bout(ctx, dome, poil(ctx, c, -10, 0));
      dedans(ctx, dome, () => { ctx.lineWidth = 0.8; ctx.strokeStyle = l; ctx.globalAlpha *= 0.45; ctx.beginPath(); for (let i = -3; i <= 3; i += 1) { ctx.moveTo(i * 0.8, -9.6); ctx.quadraticCurveTo(i * 2.6, -6, i * 2.5, 0); } ctx.stroke(); });
      bout(ctx, rev, mix(c, "#ffffff", 0.3), 0.9, l);
      if (passe) { ctx.lineWidth = 0.7; ctx.strokeStyle = l; ctx.beginPath(); for (let i = -6; i <= 6; i += 2) { ctx.moveTo(i, -3.4); ctx.lineTo(i, 0); } ctx.stroke(); }
    } else if (acc === 9 && passe) { // les lunettes
      ctx.translate(0, 9.6);
      for (const [lx, w] of [[-0.9, 3.7], [7, 3.1]]) { ctx.beginPath(); ctx.ellipse(lx, 0.4, w, 3.8, 0, 0, TAU); ctx.fillStyle = "rgba(200, 236, 255, .28)"; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.1; ctx.strokeStyle = c; ctx.stroke(); ctx.beginPath(); ctx.moveTo(lx - w * 0.5, -1.2); ctx.lineTo(lx - w * 0.05, -2.4); ctx.lineWidth = 0.9; ctx.strokeStyle = "rgba(255, 255, 255, .95)"; ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-4.6, 0); ctx.lineTo(-9, -1); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 0.8; ctx.strokeStyle = c; ctx.stroke();
    }
    ctx.restore();
  }
  // Au cou, sous le menton : (x, y) le creux du cou, w sa demi-largeur.
  function auCou(ctx, acc, c, st, x, y, w) {
    if (acc < 1 || acc > 4) return;
    const l = mix(c, INK, 0.6), bal = (st.sway || 0) * 0.6 + Math.sin(st.phase * 2) * 0.16 * st.run;
    ctx.save(); ctx.translate(x, y);
    const bande = (h) => { const p = new Path2D(); p.moveTo(-w, -h); p.quadraticCurveTo(0, h * 1.7, w, -h); p.lineTo(w, h * 0.7); p.quadraticCurveTo(0, h * 3.3, -w, h * 0.7); p.closePath(); return p; };
    if (acc === 1) {
      bout(ctx, bande(1.1), c, 0.8, l);
      ctx.translate(0.6, 3.4); ctx.rotate(bal);
      bout(ctx, rond(0, 1.7, 2.5, 2.5), poil(ctx, "#ffce3e", -1, 4.4), 0.9, "#8a5410");
      if (passe) { ctx.lineWidth = 0.9; ctx.strokeStyle = "#8a5410"; ctx.beginPath(); ctx.moveTo(-2.3, 1.4); ctx.quadraticCurveTo(0, 2.3, 2.3, 1.4); ctx.moveTo(0, 2.4); ctx.lineTo(0, 3.6); ctx.stroke(); tache(ctx, -0.9, 0.5, 0.7, 0.5, "#fffbe0"); }
    } else if (acc === 2) {
      const p = new Path2D(); p.moveTo(-w, -1.6); p.quadraticCurveTo(0, 1.6, w, -1.6); p.quadraticCurveTo(w * 0.8, 1.6, w * 0.36, 4); p.quadraticCurveTo(w * 0.2 + bal * 3, 8.6, -0.2 + bal * 4, 9.4); p.quadraticCurveTo(-w * 0.5, 6, -w, 1); p.closePath();
      bout(ctx, p, poil(ctx, c, -2, 10), 0.9, l);
      dedans(ctx, p, () => { for (const [a, b] of [[-3.4, 2], [0.2, 2.8], [3.4, 1.6], [-1.2, 5.6], [1.7, 5.4]]) tache(ctx, a, b, 0.8, 0.8, "rgba(255, 255, 255, .9)"); });
    } else if (acc === 3) {
      bout(ctx, bande(0.9), mix(c, INK, 0.25), 0.7, l);
      ctx.translate(0.8, 3); ctx.rotate(bal * 0.4);
      for (const s of [-1, 1]) { ctx.save(); ctx.scale(s, 1); bout(ctx, P("M.5 0C2-2.6 4.6-3.6 5.6-2.8C6.2-1.4 6.2 1.6 5.6 2.9C4.6 3.6 2 2.6.5 0Z"), poil(ctx, c, -3, 3.4), 0.8, l); ctx.restore(); }
      bout(ctx, rond(0, 0, 1.5, 1.7), mix(c, "#ffffff", 0.25), 0.8, l);
    } else {
      const pan = ruban(tige(-w * 0.55, 2, 1.9 + bal * 0.8, 0.3 + st.run * 0.9, 9.5), () => 2.2);
      bout(ctx, pan, mix(c, OMBRE, 0.14), 0.9, l);
      dedans(ctx, pan, () => { ctx.lineWidth = 1.4; ctx.strokeStyle = "rgba(255, 255, 255, .75)"; ctx.beginPath(); for (const d of [6, 8.6]) { ctx.moveTo(-w - 6, d - 0.6); ctx.lineTo(4, d + 1); } ctx.stroke(); });
      bout(ctx, bande(2), poil(ctx, c, -2, 6), 0.9, l);
      dedans(ctx, bande(2), () => { ctx.lineWidth = 1.3; ctx.strokeStyle = "rgba(255, 255, 255, .75)"; ctx.beginPath(); for (const d of [-4.4, 0.2, 4.6]) { ctx.moveTo(d, -3); ctx.lineTo(d - 1, 7); } ctx.stroke(); });
    }
    ctx.restore();
  }

  // ---------- À quatre pattes ----------

  const CORPS = P("M-10.8-9.2C-11.6-15.2-6.4-17.6-1.4-16.8C2.6-16.4 5.4-18 8.4-16.6C11.4-13.6 10.4-6.8 6.8-5.1C2-3.7-5-3.9-8.2-5.2C-9.9-6-10.6-7.5-10.8-9.2Z");
  const ASSIS = P("M-9.4-.8C-12.6-6.6-9-14.4-4-17.8C-.6-19.8 4.8-19.6 6-15.4C7.5-10.4 6.9-5 6.4-.8Q-1 .8-9.4-.8Z");
  const COUCHE = P("M-13.4-3.2C-14.4-9.8-7.4-13.4-1.4-13C5.8-12.8 11.2-9.4 11.2-3.8C11.2-.5 8.2-.2 5-.2L-9-.2C-12.2-.2-13.2-1-13.4-3.2Z");

  function queue(ctx, r, st, pose) {
    const { t, run } = st, dort = pose === "couche";
    const vif = r.queue === "chien" ? (st.heureux ? 22 : 12) : 2.5, ampli = r.queue === "chien" ? 0.36 : 0.17;
    const b = (dort ? 0.25 : 1) * Math.sin(t * vif) * ampli + (st.sway || 0) * 0.4;
    const x = dort ? -11 : pose === "assis" ? -7.6 : -9.6, y = dort ? -4 : pose === "assis" ? -3.4 : -12.4;
    if (r.queue === "pompon") { const p = rond(x - 1.4, dort ? -5 : pose === "assis" ? -4.6 : -10.6, 3.9, 3.7); bout(ctx, p, poil(ctx, mix(r.body, "#ffffff", 0.6), y - 4, y + 4)); return; }
    let pts, large, bague = null;
    if (r.queue === "touffe" || r.queue === "anneaux") {
      pts = dort ? tige(x + 1, y - 1, 3.3, 1.7 + b, 18, 9) : tige(x, y, (pose === "assis" ? 3.05 : 3.35) + b - run * 0.25, pose === "assis" ? 1.2 + b : 0.95 + b - run * 0.7, 19, 9);
      large = r.queue === "touffe" ? (u) => 1.5 + 4.3 * Math.sin(Math.PI * clamp(u * 0.86 + 0.06)) ** 0.9 : (u) => 2 + 2.7 * Math.sin(Math.PI * clamp(u * 0.8 + 0.12));
    } else if (r.queue === "chien") { pts = tige(x + 0.4, y, (dort ? 2.9 : 3.9) + b, 1.1, 10.5, 6); large = (u) => 2.3 - 0.9 * u; }
    else if (r.queue === "dragon") { pts = dort ? tige(x + 1, y, 3.2, 1.6 + b, 16, 8) : tige(x + 1, y + 1.4, 2.75 + b * 0.6, 1.5 + b, 18, 8); large = (u) => 3.4 - 2.3 * u; }
    else { pts = dort ? tige(x, y + 1, 3.2, 1.9 + b, r.bebe ? 11 : 18, 9) : tige(x + 0.4, y, (pose === "assis" ? 3 : 3.5) + b * 0.7, (pose === "assis" ? 1.5 : r.adulte ? 2.5 : 1.7) + b * 1.6, r.bebe ? 11.5 : r.adulte ? 26 : 20, 9); large = (u) => (r.bebe ? 2.7 - 1.5 * u : 2.1 - 0.35 * u); }
    const p = ruban(pts, large);
    if (r.queue === "dragon") { const [ax, ay] = pts[pts.length - 2], [bx, by] = pts[pts.length - 1]; ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(by - ay, bx - ax)); bout(ctx, P("M-1.6 0L.2-3.6Q4.6-2.6 7 0Q4.6 2.6.2 3.6Z"), poil(ctx, r.mark, -4, 4)); ctx.restore(); }
    bout(ctx, p, poil(ctx, r.body, Math.min(...pts.map((q) => q[1])) - 4, y + 4));
    dedans(ctx, p, () => {
      const fin = pts[pts.length - 1], gant = r.queue === "touffe" ? (r.m === 1 || r.m === 5 ? r.mark : r.clair) : r.m === 5 ? r.mark : r.m === 4 || r.m === 6 ? "#ffffff" : null;
      if (r.queue === "anneaux" || (r.m === 2 && r.queue === "chat")) { bague = r.queue === "anneaux" ? mix(r.body, r.clair, 0.62) : r.mark; ctx.lineWidth = r.queue === "anneaux" ? 2.2 : 1.5; ctx.strokeStyle = bague; for (let i = 2; i < pts.length; i += 2) { const [ax, ay] = pts[i - 1], [cx, cy] = pts[i], d = Math.hypot(cx - ax, cy - ay) || 1, nx = -(cy - ay) / d * 7, ny = (cx - ax) / d * 7; ctx.beginPath(); ctx.moveTo(cx - nx, cy - ny); ctx.lineTo(cx + nx, cy + ny); ctx.stroke(); } }
      if (gant) { tache(ctx, fin[0], fin[1], r.queue === "touffe" ? 6.6 : 3.6, r.queue === "touffe" ? 6.2 : 3.6, gant); }
    });
    if (passe && r.queue === "touffe") { ctx.lineWidth = 0.8; ctx.strokeStyle = r.ligne; ctx.globalAlpha *= 0.4; const q = pts[4], s = pts[6]; ctx.beginPath(); ctx.moveTo(q[0] + 1, q[1] - 1); ctx.quadraticCurveTo((q[0] + s[0]) / 2, (q[1] + s[1]) / 2 - 1.6, s[0], s[1]); ctx.stroke(); ctx.globalAlpha /= 0.4; }
  }

  // Une patte ronde, le pied devant, deux petits doigts ; gant : la couleur du bout.
  function patte(ctx, r, x, haut, sx, leve, loin) {
    const f = x + sx, y = -leve, p = P(`M${x - 3} ${haut}L${x + 3} ${haut}C${x + 3} ${haut * 0.55} ${f + 2.5} ${y - 4} ${f + 2.7} ${y - 3.2}C${f + 4.8} ${y - 3} ${f + 4.9} ${y} ${f + 3} ${y}L${f - 1.8} ${y}C${f - 3.3} ${y} ${f - 3.1} ${y - 2.4} ${f - 2.9} ${y - 3.4}C${f - 2.8} ${y - 5} ${x - 3} ${haut * 0.55} ${x - 3} ${haut}Z`);
    bout(ctx, p, loin ? r.loin : poil(ctx, r.body, haut, 1));
    dedans(ctx, p, () => {
      const g = r.gants || (r.m === 1 || r.m === 2 ? null : r.m === 5 ? r.mark : r.belly);
      if (g) { ctx.fillStyle = loin ? mix(g, OMBRE, 0.22) : g; ctx.beginPath(); ctx.moveTo(f - 6, y - (r.gants ? 4.8 : 2.8)); ctx.quadraticCurveTo(f, y - (r.gants ? 6.4 : 3.8), f + 7, y - (r.gants ? 4.6 : 2.6)); ctx.lineTo(f + 7, 2); ctx.lineTo(f - 6, 2); ctx.fill(); }
      if (!loin) { ctx.lineWidth = 0.8; ctx.strokeStyle = r.ligne; ctx.beginPath(); ctx.moveTo(f + 1.3, y - 1.7); ctx.lineTo(f + 1.2, y); ctx.moveTo(f + 3.1, y - 1.5); ctx.lineTo(f + 3, y); ctx.stroke(); }
    });
  }

  function aile(ctx, r, st, x, y, loin) {
    ctx.save(); ctx.translate(x, y); ctx.rotate((loin ? -0.1 : -0.3) + Math.sin(st.t * (st.air ? 26 : 2.2)) * (st.air ? 0.55 : 0.08)); if (loin) ctx.scale(0.8, 0.8);
    const p = P("M1.6 1.4C-.4-3.6-4.4-9.6-11.4-11.4C-10.8-8.6-11.2-6.8-13-4.6C-10.4-4.8-8.8-3.8-8-1.6C-6.2-2.6-4.2-2-3 .2C-1.6-.2.2.2 1.6 1.4Z");
    bout(ctx, p, loin ? mix(r.mark, OMBRE, 0.3) : poil(ctx, mix(r.mark, "#ffffff", 0.16), -11, 2), 0.9, r.ligne);
    if (passe) { ctx.lineWidth = 0.8; ctx.strokeStyle = r.ligne; ctx.beginPath(); ctx.moveTo(0.6, 0.2); ctx.quadraticCurveTo(-4, -4, -8, -1.8); ctx.moveTo(0.2, -0.6); ctx.quadraticCurveTo(-5, -6.6, -12.6, -4.8); ctx.stroke(); }
    ctx.restore();
  }

  const gabarit = (r, dort) => (r.bebe ? [0.76, 0.7, 0.96] : r.adulte ? [1.06, dort ? 1 : 1.2, 0.94] : [1, 1, 1]);
  // Le haut de la tête (oreilles, couronne ou bonnet compris), au-dessus des pattes : le nom se pose là.
  const OREILLE = { chat: 16.5, renard: 19, loup: 17.5, panda: 14.5, lapin: 25, chien: 10.5, cornes: 17 };
  function haut(kind, st, l = VIDE) {
    const r = robeDe(kind, l), acc = l[3], dort = st.sleep > 0.5;
    if (r.oiseau) return (r.oiseau === "pingouin" ? 31 : 33) + (acc === 8 ? 10 : acc === 7 ? 6 : 0);
    const [, sy, tete] = gabarit(r, dort), cou = dort ? (r.bebe ? 11.8 : 8.6) : st.sit ? 25.6 : 21.4;
    return cou * sy + Math.max(dort && r.oreille === "lapin" ? 14 : OREILLE[r.oreille], acc === 8 ? 21 : acc === 7 ? 17.5 : 0) * tete;
  }

  function bete(ctx, r, st, acc, teinte) {
    const { t, run, phase } = st, dort = st.sleep > 0.5, pose = dort ? "couche" : st.sit ? "assis" : "debout";
    const pas = Math.sin(phase), bond = dort ? 0 : Math.abs(pas) * 1.9 * run, souffle = 1 + Math.sin(t * (dort ? 1.7 : 2.8)) * (dort ? 0.035 : 0.014);
    const dragon = r.oreille === "cornes";
    // Le chaton : un tout petit corps, une grosse tête. Le chat : élancé, haut sur pattes, la tête fine.
    const [sx, sy, st0] = gabarit(r, dort);
    const [hx, hy] = dort ? [8, r.bebe ? -11.8 : -8.6] : pose === "assis" ? [2.6, -25.6] : [8.2, -21.4 - bond * 0.7];
    for (passe = 0; passe < 2; passe += 1) {
      ctx.save();
      ctx.scale(sx, sy);
      const corps = pose === "couche" ? COUCHE : pose === "assis" ? ASSIS : CORPS;
      const dessus = () => {
        dedans(ctx, corps, () => {
          // Le ventre et le jabot, les marques du dos, l'ombre de la tête.
          if (pose === "debout") tache(ctx, 1, -4.6, 9.6, 3.7, r.belly); else if (pose === "assis") { ctx.beginPath(); ctx.moveTo(0.4, -19); ctx.quadraticCurveTo(-1, -12, 1, -8.6); ctx.lineTo(1.6, -9.6); ctx.lineTo(2.6, -6.6); ctx.lineTo(4, -8.8); ctx.lineTo(5, -6.6); ctx.lineTo(8, -10); ctx.lineTo(8, -19); ctx.closePath(); ctx.fillStyle = r.belly; ctx.fill(); } else tache(ctx, 2, -1.2, 10, 3, r.belly);
          if (r.m === 6) tache(ctx, 6.6, -12, 5.4, 9, r.belly);
          if (r.m === 2) { ctx.fillStyle = r.mark; const ray = pose === "debout" ? [[-8, -17, 0.2], [-4.4, -18, 0.06], [-0.8, -17.6, 0]] : pose === "assis" ? [[-11, -8, -1], [-9.6, -12, -0.8], [-7, -16, -0.6]] : [[-9.6, -12, -0.2], [-5.6, -14, 0], [-1.4, -14, 0.1]]; for (const [x, y, a] of ray) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-1.3, 0); ctx.quadraticCurveTo(-0.5, 5, 0.4, 7); ctx.quadraticCurveTo(1, 4.4, 1.3, 0); ctx.fill(); ctx.restore(); } }
          if (r.m === 3) { const s = pose === "debout" ? [[-5.4, -14.6, 4.8, 3.6], [1.6, -9, 1.8, 1.5]] : pose === "assis" ? [[-7.6, -11.6, 4.4, 4.6], [-3, -16, 1.6, 1.4]] : [[-7, -10.6, 5, 3.6], [-0.4, -5, 1.8, 1.4]]; for (const [x, y, a, b] of s) tache(ctx, x, y, a, b, r.mark, 0.3); }
          if (dragon) { ctx.lineWidth = 0.9; ctx.strokeStyle = "rgba(150, 110, 40, .45)"; ctx.beginPath(); for (let i = 0; i < 4; i += 1) if (pose === "assis") { ctx.moveTo(0, -16 + i * 3); ctx.quadraticCurveTo(4, -14.8 + i * 3, 8, -16 + i * 3); } else { ctx.moveTo(-5 + i * 3.4, -8); ctx.lineTo(-5.4 + i * 3.4, -2); } ctx.stroke(); }
          tache(ctx, hx - 0.6, hy + 9.6, 9.4, 4, "rgba(60, 24, 96, .24)");
        });
      };
      queue(ctx, r, st, pose);
      if (dragon && pose !== "couche") aile(ctx, r, st, pose === "assis" ? -2 : 1.4, pose === "assis" ? -15 : -15 - bond, true);
      // La crête du dragon, sur le dos.
      if (dragon) for (const [x, y, a] of pose === "debout" ? [[-8, -15, -0.6], [-4, -17 - bond, -0.2], [0.4, -17 - bond, 0]] : pose === "assis" ? [[-9.6, -8, -1.2], [-8, -12.6, -0.9], [-4.6, -16.8, -0.6]] : [[-9, -11, -0.5], [-4.6, -13, -0.2], [0, -13, 0]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); bout(ctx, P("M-2 1.6L0-3.2L2.2 1.6Z"), r.mark); ctx.restore(); }
      if (pose === "debout") {
        const foulee = 4.8 * run, leve = (a) => Math.max(0, Math.cos(a)) * 3 * run;
        patte(ctx, r, -5.4, -9 - bond, Math.sin(phase + Math.PI) * foulee, leve(phase + Math.PI), true); patte(ctx, r, 6.2, -9 - bond, Math.sin(phase + 0.5) * foulee, leve(phase + 0.5), true);
        ctx.save(); ctx.translate(0, -bond); ctx.rotate(st.air ? -0.16 : pas * 0.03 * run); ctx.scale(1, souffle);
        bout(ctx, corps, poil(ctx, r.body, -17, -3.5), 0.9, r.ligne); dessus(); ctx.restore();
        patte(ctx, r, -6.6, -9.4 - bond, Math.sin(phase) * foulee, leve(phase), false); patte(ctx, r, 4.6, -9.4 - bond, Math.sin(phase + Math.PI + 0.5) * foulee, leve(phase + Math.PI + 0.5), false);
        // Le haut des pattes se fond dans le corps.
        if (passe) { ctx.save(); ctx.translate(0, -bond); ctx.clip(corps); tache(ctx, -6.6, -11.4, 3.1, 3.2, r.body); tache(ctx, 4.6, -11.4, 3.1, 3.2, r.body); ctx.restore(); }
      } else if (pose === "assis") {
        patte(ctx, r, 4.8, -9, 1.4, 0, true);
        ctx.save(); ctx.scale(1, souffle); bout(ctx, corps, poil(ctx, r.body, -19, 0), 0.9, r.ligne); dessus(); ctx.restore();
        const cuisse = rond(-4.9, -5, 5.2, 4.9); bout(ctx, cuisse, poil(ctx, r.body, -10, 0), 0.9, r.ligne);
        if (r.m === 2) dedans(ctx, cuisse, () => { ctx.fillStyle = r.mark; for (const y of [-7, -4]) { ctx.beginPath(); ctx.moveTo(-11, y - 1); ctx.quadraticCurveTo(-7, y - 0.6, -5, y + 0.6); ctx.quadraticCurveTo(-8, y + 1, -11, y + 0.8); ctx.fill(); } });
        const pied = rond(-2.2, -1.7, 4, 2); bout(ctx, pied, poil(ctx, r.gants || (r.m === 5 ? r.mark : r.m === 1 || r.m === 2 ? r.body : r.belly), -4, 1), 0.9, r.ligne);
        patte(ctx, r, 2.6, -8.4, 0.8, 0, false);
      } else { ctx.save(); ctx.scale(1, souffle); bout(ctx, corps, poil(ctx, r.body, -13, 0), 0.9, r.ligne); dessus(); ctx.restore(); const p = rond(8.8, -1.6, 4, 1.9); bout(ctx, p, poil(ctx, r.gants || r.body, -3.6, 1), 0.9, r.ligne); }
      if (dragon && pose !== "couche") aile(ctx, r, st, pose === "assis" ? -2.6 : -0.6, pose === "assis" ? -13 : -14 - bond, false);
      auCou(ctx, acc, teinte, st, hx - (dort ? 2.6 : pose === "assis" ? 0.2 : 1), hy + (dort ? 5.6 : 8.4), dort ? 6.6 : 6.2);
      ctx.save(); ctx.translate(hx, hy);
      ctx.rotate(dort ? 0.2 : st.heureux ? Math.sin(t * 9) * 0.07 : pose === "assis" ? Math.sin(t * 0.8) * 0.05 + (Math.sin(t * 0.23) > 0.86 ? 0.2 : 0) : pas * 0.035 * run);
      ctx.scale(st0 / sx, st0 / sy);
      tete(ctx, r, st, acc, teinte);
      ctx.restore();
      ctx.restore();
    }
  }

  // ---------- Le poussin et le pingouin ----------

  function oiseau(ctx, r, st, acc, teinte) {
    const { t, run, phase } = st, dort = st.sleep > 0.5, bas = dort || st.sit, pin = r.oiseau === "pingouin";
    const bond = Math.abs(Math.sin(phase)) * (pin ? 1.4 : 3) * run, roulis = pin ? Math.sin(phase) * 0.14 * run : 0;
    const corps = pin ? P("M-9.6-7C-10.6-16-9-29.4.6-29.6C10-29.6 11.4-16 10.2-7C9.4-1.4 5.4-.6.2-.6C-5-.6-9-1.4-9.6-7Z") : P("M-10.6-9.4C-10.8-14-9-17-7.8-19.6C-6-24.6-2-26.4 1.4-26.4C6.6-26.4 10-22.6 10.2-18C10.4-15.4 11-13 10.8-9.6C10.4-3.4 5.6-1.2 0-1.2C-5.6-1.2-10.2-3.6-10.6-9.4Z");
    for (passe = 0; passe < 2; passe += 1) {
      ctx.save();
      for (const s of [-1, 1]) {
        const a = phase + (s > 0 ? 0 : Math.PI), x = s * 3.6 + Math.sin(a) * 3.2 * run, y = -Math.max(0, Math.cos(a)) * 2.4 * run;
        ctx.save(); ctx.translate(x + 1, y); bout(ctx, P("M-3-.4C-3.2-2.8-.6-3.6.4-3.4C2.2-3.6 5-2.2 5.2-.6Q4.4.6 3.2-.2Q2.2.8 1-.1Q-.4.8-1.4 0Q-2.6.5-3-.4Z"), poil(ctx, r.bec, -4, 1), 0.8, mix(r.bec, INK, 0.5)); ctx.restore();
      }
      ctx.translate(0, (bas ? 1.2 : -1.4) - bond); ctx.rotate(roulis); ctx.scale(1, (dort ? 0.92 : 1) * (1 + Math.sin(t * (dort ? 1.7 : 3)) * 0.018));
      // La petite queue, les ailes.
      bout(ctx, pin ? P("M-8-5L-13-2.4L-7-1.6Z") : P("M-9-10.4L-14.6-15.4Q-14-11.6-15.4-10.4Q-12.4-9.4-13-6.8L-8.6-6.4Z"), poil(ctx, r.body, -15, -2));
      if (!pin) { ctx.save(); ctx.translate(0.6, -25.6); ctx.rotate((st.sway || 0) * 0.9 + Math.sin(t * 2.2) * 0.08); for (const [a, l] of [[-0.55, 4.8], [0.5, 4.6], [0, 6]]) { ctx.save(); ctx.rotate(a); bout(ctx, rond(0, -l * 0.5, 1.4, l * 0.62), poil(ctx, r.body, -6, 0)); ctx.restore(); } ctx.restore(); }
      bout(ctx, corps, poil(ctx, r.body, pin ? -30 : -26, 0), 0.9, r.ligne);
      dedans(ctx, corps, () => {
        if (pin) { const g = ctx.createLinearGradient(0, -24, 0, 0); g.addColorStop(0, "#ffffff"); g.addColorStop(0.6, r.belly); g.addColorStop(1, mix(r.belly, "#8f9ad0", 0.45)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(3.4, -25.4); ctx.bezierCurveTo(-0.6, -28.6, -6, -25.6, -5.4, -20.4); ctx.bezierCurveTo(-5, -17.6, -7, -13, -6, -7.6); ctx.bezierCurveTo(-5, -1, 9.4, -1, 10, -8); ctx.bezierCurveTo(10.8, -13, 10.4, -17, 10.6, -20.4); ctx.bezierCurveTo(10.8, -25.4, 6.6, -28.2, 3.4, -25.4); ctx.fill(); }
        else { tache(ctx, 3.4, -6.4, 6.6, 5.4, r.belly); tache(ctx, -1.6, -22.6, 5.4, 2, "rgba(255, 255, 255, .45)", -0.4); }
        if (r.m === 2) { ctx.strokeStyle = r.mark; ctx.lineWidth = 1.5; ctx.beginPath(); for (const y of [-21, -17, -13]) { ctx.moveTo(-12, y); ctx.quadraticCurveTo(-8, y + 1.6, -5.6, y + 0.4); } ctx.stroke(); }
        if (r.m === 3) { tache(ctx, -7.4, -19, 3.4, 3, r.mark); tache(ctx, -8, -6, 2.6, 2.2, r.mark); tache(ctx, 8.6, -4, 2, 1.8, r.mark); }
        if (r.m === 5) tache(ctx, 4, -17, 8, 5, `${r.mark}cc`);
        if (r.m === 6) tache(ctx, 8, -14, 7, 13, mix(r.belly, "#ffffff", 0.3));
      });
      const ax = pin ? -7.4 : -5.6, ay = pin ? -17 : -13.6, bat = st.air || st.heureux ? Math.sin(t * 30) * 0.8 : Math.sin(phase * 2) * 0.24 * run;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(0.2 + bat); const ailette = pin ? P("M-1.4-1.6C-4.6 2-5.8 7.6-4.4 11.6C-1.4 11 1.6 6.6 2.2 1C2-1.6-.2-2.6-1.4-1.6Z") : P("M-1.8-1.8C-6.2-.8-8 2.6-7.6 5.4Q-6 4.9-5.4 6.6Q-3.8 5.6-2.8 7Q2.4 5.6 3 1C2.6-1.8.2-2.4-1.8-1.8Z");
      bout(ctx, ailette, poil(ctx, pin ? r.body : mix(r.body, r.mark, 0.32), -3, 11), 0.9, r.ligne); ctx.restore();
      // Le visage.
      const fy = pin ? -19.6 : -17.4;
      if (passe) { oeil(ctx, -0.2, fy, 2.3, 2.9, r.oeil, st); oeil(ctx, 7.4, fy, 1.9, 2.7, r.oeil2, st); tache(ctx, -3.6, fy + 3.9, 2.1, 1.3, "rgba(255, 104, 130, .5)"); tache(ctx, 9, fy + 3.8, 1.1, 1, "rgba(255, 104, 130, .4)"); }
      if (passe) { const ouvert = st.heureux ? 1.6 : 0; if (ouvert) { ctx.beginPath(); ctx.moveTo(1.8, fy + 3); ctx.quadraticCurveTo(4.6, fy + 7.4, 7, fy + 3); ctx.fillStyle = "#b5402a"; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = mix(r.bec, INK, 0.6); ctx.stroke(); } const p = new Path2D(); p.moveTo(1.4, fy + 2.6); p.quadraticCurveTo(4, fy + 0.3, 7.4, fy + 2.4); p.quadraticCurveTo(6.4, fy + 4.9 - ouvert * 0.6, 4.6, fy + 5.2 - ouvert); p.quadraticCurveTo(2.4, fy + 4.8 - ouvert * 0.6, 1.4, fy + 2.6); ctx.fillStyle = poil(ctx, r.bec, fy, fy + 5); ctx.fill(p); ctx.lineWidth = 1; ctx.strokeStyle = mix(r.bec, INK, 0.62); ctx.stroke(p); tache(ctx, 3.7, fy + 2.1, 1, 0.45, "rgba(255, 255, 255, .7)", -0.2); }
      auCou(ctx, acc, teinte, st, 1.4, fy + 7.4, pin ? 8 : 9);
      ctx.translate(0, acc === 9 ? 0 : pin ? 0.6 : 0.4);
      surTete(ctx, acc, teinte, st, acc === 9 ? 0.5 : 0.4, acc === 9 ? fy - 10 : pin ? -28.6 : -25.4);
      ctx.restore();
    }
  }

  // Tourné vers la droite, les pattes en (0, 0), une trentaine de pixels de haut.
  // st : { t, run (0 à 1), phase, sit, sleep, blink, air, sway, heureux } ; l : les choix (voir CHOIX).
  const VIDE = propre(null);
  function draw(ctx, kind, st, l = VIDE) {
    if (!LIST[kind]?.body) return;
    const r = robeDe(kind, l);
    st = { run: 0, phase: 0, sleep: 0, sway: 0, t: 0, adulte: r.adulte, ...st };
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    (r.oiseau ? oiseau : bete)(ctx, r, st, l[3], TEINTES[l[4]].c);
    ctx.restore();
  }

  window.WorldCompagnonArt = { LIST, ROBES, MOTIFS, YEUX, ACCESSOIRES, TEINTES, TAILLES, CHOIX, propre, draw, haut, robeDe };
})();
