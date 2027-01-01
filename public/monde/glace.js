/* Kafmonde — pris par le froid.
   - bonhomme : resté immobile sous la neige, on devient un bonhomme de neige. Le ventre et le tas sont de la vraie neige en relief
     (vivant.js), avec des boutons de charbon, des bras en vraies branches et une carotte ronde. Le visage reste le sien.
   - derriere, devant : gelé (le cadeau piégé du sapin), on est pris dans un bloc de glace taillé, translucide, avec ses arêtes,
     ses bulles, ses fêlures et ses stalactites ; il éclate quand le sort se termine. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const rebond = (v) => { const k = clamp(v); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
  const sort = (n) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

  // ---------- Le bonhomme de neige ----------

  // Les trois morceaux de neige : le ventre (le bas du perso), le tas au pied, un petit paquet (sur les branches).
  const boule = (x, y, cx, cy, rx, ry) => { const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2; return q > 0 ? Math.sqrt(q) * Math.min(rx, ry) : 0; };
  const neige = {
    ventre: () => window.WorldVivant?.relief("glace-ventre", 220, (x, y) => {
      const a = Math.atan2(y - 0.1, x), r = 1 + 0.025 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 7);
      // Le haut est creusé : la neige monte sur les côtés et laisse la bouche libre.
      const creux = y < -0.18 - 0.34 * x * x ? 0 : 1;
      return creux * boule(x, y, 0, 0.1, 0.96 * r, 0.86 * r) * clamp((y + 0.18 + 0.34 * x * x) * 7 + 0.15);
    }),
    tas: () => window.WorldVivant?.relief("glace-tas", 260, (x, y) => Math.max(
      ...[[0, 0.3, 0.62, 0.36], [-0.56, 0.36, 0.42, 0.26], [0.58, 0.35, 0.44, 0.28], [-0.88, 0.42, 0.2, 0.13], [0.9, 0.42, 0.18, 0.12], [-0.24, 0.22, 0.34, 0.3], [0.3, 0.24, 0.3, 0.27]].map(([cx, cy, rx, ry]) => (y > 0.46 ? 0 : boule(x, y, cx, cy, rx, ry))))),
    paquet: () => window.WorldVivant?.relief("glace-paquet", 64, (x, y) => Math.max(boule(x, y, -0.3, 0.1, 0.55, 0.4), boule(x, y, 0.35, 0.12, 0.5, 0.34), boule(x, y, 0, -0.06, 0.45, 0.42))),
  };
  function pose(ctx, sprite, x, y, rx, ry, rot = 0) {
    if (!sprite) return;
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.drawImage(sprite, -rx * 1.15, -ry * 1.15, rx * 2.3, ry * 2.3);
    ctx.restore();
  }

  // Une branche : effilée, l'écorce claire du côté de la lumière, l'ombre de l'autre.
  function branche(ctx, pts, w) {
    const trait = (couleur, large, dx, dy, fin) => {
      for (let i = 1; i < pts.length; i += 1) {
        ctx.beginPath(); ctx.moveTo(pts[i - 1][0] + dx, pts[i - 1][1] + dy); ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
        ctx.lineWidth = large * (1 - (fin * (i - 1)) / pts.length); ctx.strokeStyle = couleur; ctx.stroke();
      }
    };
    trait("#2c1a14", w + 1.7, 0, 0, 0.5); trait("#6e4529", w, 0, 0, 0.55); trait("#a8744a", w * 0.34, -0.3, -w * 0.24, 0.5);
  }
  function bras(ctx, s, x, y, balance) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, 1); ctx.rotate(balance);
    branche(ctx, [[13.5, -9.4], [14.6, -17.5]], 1.6);
    branche(ctx, [[14.5, -9.8], [22.5, -9], [24.5, -10.4]], 1.6);
    branche(ctx, [[-3, 2], [5, -3.4], [10.5, -7.2], [16.5, -11.4], [22.5, -19]], 2.7);
    // La neige restée sur le coude.
    pose(ctx, neige.paquet(), 8.6, -8.4, 5, 3.2, -0.55);
    ctx.restore();
  }

  function carotte(ctx, x, y, sens, L = 19) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sens, 1); ctx.rotate(0.07);
    // Son ombre sur la joue.
    ctx.beginPath(); ctx.ellipse(4, 4.6, 7, 2.4, 0.2, 0, TAU); ctx.fillStyle = "rgba(40, 24, 70, .22)"; ctx.fill();
    const forme = () => { ctx.beginPath(); ctx.moveTo(0.6, -4.1); ctx.bezierCurveTo(6, -4.5, L * 0.66, -2.3, L, 0.5); ctx.bezierCurveTo(L * 0.96, 1.6, L * 0.5, 3.9, 0.9, 4.1); ctx.bezierCurveTo(-2.2, 2.6, -2.2, -2.8, 0.6, -4.1); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, -4.6, 0, 4.6);
    g.addColorStop(0, "#ffc074"); g.addColorStop(0.35, "#ff9436"); g.addColorStop(0.75, "#ee6a1c"); g.addColorStop(1, "#b9430f");
    forme(); ctx.fillStyle = g; ctx.fill();
    ctx.save(); forme(); ctx.clip();
    ctx.lineCap = "round"; ctx.lineWidth = 0.9; ctx.strokeStyle = "rgba(140, 48, 8, .5)";
    ctx.beginPath();
    for (const [a, h, b] of [[4, 0.1, 1], [8, -1, -0.1], [11.5, 0.5, 1]]) { ctx.moveTo(a, h * 2.4 - 0.9); ctx.quadraticCurveTo(a + 0.9, h * 2.4 + 0.2, a + 0.2, h * 2.4 + 1.5 * (b || 1)); }
    ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(1.6, -2.4); ctx.quadraticCurveTo(6.5, -2.9, L * 0.6, -1.3); ctx.lineWidth = 1.1; ctx.strokeStyle = "rgba(255, 244, 214, .8)"; ctx.stroke();
    forme(); ctx.lineWidth = 1.5; ctx.strokeStyle = "#5e230c"; ctx.lineJoin = "round"; ctx.stroke();
    ctx.restore();
  }

  function charbon(ctx, x, y, r, n) {
    ctx.beginPath(); ctx.ellipse(x + 0.3, y + r * 0.5, r * 1.25, r, 0, 0, TAU); ctx.fillStyle = "rgba(84, 112, 184, .4)"; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) { const a = (i / 7) * TAU + n, q = r * (0.86 + 0.26 * sort(i + n * 9)); ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath();
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, 0.1, x, y, r * 1.1);
    g.addColorStop(0, "#77708f"); g.addColorStop(0.4, "#322b40"); g.addColorStop(1, "#14101c");
    ctx.fillStyle = g; ctx.fill();
  }

  function eclat(ctx, x, y, r) {
    if (r < 0.3) return;
    ctx.beginPath(); ctx.moveTo(x, y - r);
    for (const [px, py] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) ctx.quadraticCurveTo(x, y, x + px * r, y + py * r);
    ctx.fill();
  }

  // La hauteur du perso sans son chapeau : c'est sur lui que se posent la carotte et les bras.
  const nu = Object.create(null);
  function taille(p) {
    const cle = p.look?.p || 0;
    if (!nu[cle]) { const q = Object.create(p); q.look = { ...(p.look || {}), h: 0, wh: 0, hr: 0, o: 0 }; q.anim = {}; nu[cle] = window.WorldArt.topOf(q); }
    return nu[cle];
  }

  // k : de 0 (encore soi-même) à 1 (bonhomme de neige). La neige monte, puis les bras et la carotte sortent d'un coup.
  function bonhomme(ctx, p, x, y, t, k, calme) {
    const haut = taille(p), sens = (p.anim?.turn ?? 1) >= 0 ? 1 : -1;
    const monte = ease(k * 1.5), sort1 = rebond((k - 0.45) / 0.4), nez = rebond((k - 0.6) / 0.4);
    const large = clamp(haut * 0.42, 17, 27), ventre = clamp(haut * 0.4, 15, 25) * (0.55 + 0.45 * monte);
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    // L'ombre bleue du tas, sur la neige.
    ctx.globalAlpha = k;
    ctx.beginPath(); ctx.ellipse(x + 2, y + 3, large * 1.75, 4.4, 0, 0, TAU); ctx.fillStyle = "rgba(60, 84, 160, .28)"; ctx.fill();
    if (sort1 > 0.02) {
      const souffle = calme ? 0 : Math.sin(t * 1.7) * 0.035;
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(x + s * large * 0.84, y - haut * 0.36); ctx.scale(sort1, sort1);
        bras(ctx, s, 0, 0, souffle * s); ctx.restore();
      }
    }
    pose(ctx, neige.ventre(), x, y - ventre * 0.82, large * 1.06, ventre);
    for (let i = 0; i < 2; i += 1) charbon(ctx, x + sens * (2.4 + i * 0.4), y - ventre * (0.98 - i * 0.44), 2.1, i + 2);
    pose(ctx, neige.tas(), x, y - 4, large * 1.72, 21 * (0.5 + 0.5 * monte));
    if (nez > 0.02) { ctx.save(); ctx.translate(x + sens * haut * 0.07, y - haut * 0.46); ctx.scale(nez, nez); carotte(ctx, 0, 0, sens, clamp(haut * 0.34, 14, 18)); ctx.restore(); }
    // Quelques cristaux qui s'allument, l'un après l'autre.
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 5; i += 1) {
      const u = (t * 0.55 + i * 0.37) % 1, n = Math.floor(t * 0.55 + i * 0.37) + i * 13;
      ctx.globalAlpha = k * Math.sin(u * Math.PI);
      eclat(ctx, x + (sort(n) - 0.5) * large * 2.6, y - 2 - sort(n + 5) * ventre * 1.1, 3.4 * Math.sin(u * Math.PI));
    }
    ctx.restore();
  }

  // ---------- Le bloc de glace ----------

  // Le bloc, taillé à la main : un contour aux angles cassés (en part de la demi-largeur et de la hauteur).
  const TAILLE = [[-0.98, 0], [-1.05, 0.28], [-0.97, 0.66], [-0.84, 0.9], [-0.46, 1.02], [0.1, 0.98], [0.58, 1.05], [0.9, 0.86], [1.03, 0.5], [0.98, 0.2], [1.04, 0]];
  const mesures = (who) => { const h = window.WorldArt.topOf(who) + 15; return { h, w: clamp(h * 0.46, 25, 36) }; };
  const point = (m, x, y, [a, b]) => [x + a * m.w, y + 2 - b * m.h];
  function contour(ctx, m, x, y) {
    ctx.beginPath();
    TAILLE.forEach((p, i) => { const [px, py] = point(m, x, y, p); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.closePath();
  }
  // De 0 à 1 : la glace prend ; fin : elle éclate (0,45 s avant la fin du sort).
  const FIN = 450;
  const etat = (now, spell) => ({ prise: rebond((now - spell.at) / 380), fin: clamp(1 - (spell.until - now) / FIN) });

  function derriere(ctx, who, x, y, now, spell) {
    const { prise, fin } = etat(now, spell), m = mesures(who);
    if (fin > 0.25) return;
    ctx.save();
    ctx.translate(x, y); ctx.scale(prise, prise); ctx.translate(-x, -y);
    ctx.beginPath(); ctx.ellipse(x + 2, y + 3, m.w * 1.25, 5, 0, 0, TAU); ctx.fillStyle = "rgba(40, 90, 170, .3)"; ctx.fill();
    contour(ctx, m, x, y);
    const g = ctx.createLinearGradient(x - m.w, y - m.h, x + m.w, y);
    g.addColorStop(0, "rgba(196, 236, 255, .78)"); g.addColorStop(0.5, "rgba(112, 190, 244, .62)"); g.addColorStop(1, "rgba(58, 126, 214, .78)");
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }

  function devant(ctx, who, x, y, now, spell) {
    const { prise, fin } = etat(now, spell), m = mesures(who), t = now / 1000;
    const P = (a, b) => point(m, x, y, [a, b]);
    const face = (pts, couleur) => { ctx.beginPath(); pts.forEach(([a, b], i) => { const q = P(a, b); if (i) ctx.lineTo(...q); else ctx.moveTo(...q); }); ctx.closePath(); ctx.fillStyle = couleur; ctx.fill(); };
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    if (fin <= 0.25) {
      if (fin > 0) ctx.translate(Math.sin(now / 9) * 1.3, 0);
      ctx.translate(x, y); ctx.scale(prise, prise); ctx.translate(-x, -y);
      ctx.save();
      contour(ctx, m, x, y); ctx.clip();
      // Les facettes : le dessus et le flanc gauche prennent la lumière, le flanc droit est à l'ombre.
      face([[-0.84, 0.9], [-0.46, 1.02], [0.1, 0.98], [0.58, 1.05], [0.9, 0.86], [0.56, 0.82], [-0.5, 0.84]], "rgba(240, 252, 255, .62)");
      face([[-1.1, 0], [-1.05, 0.28], [-0.97, 0.66], [-0.84, 0.9], [-0.5, 0.84], [-0.66, 0.5], [-0.6, 0.12], [-0.7, 0]], "rgba(214, 243, 255, .42)");
      face([[1.1, 0], [1.03, 0.5], [0.9, 0.86], [0.56, 0.82], [0.68, 0.46], [0.6, 0.1], [0.72, 0]], "rgba(40, 104, 196, .36)");
      face([[-1.1, 0], [-0.6, 0.12], [0.02, 0.07], [0.6, 0.1], [1.1, 0]], "rgba(30, 84, 176, .34)");
      const voile = ctx.createLinearGradient(x, y - m.h, x, y);
      voile.addColorStop(0, "rgba(206, 240, 255, .16)"); voile.addColorStop(0.55, "rgba(140, 210, 250, .2)"); voile.addColorStop(1, "rgba(90, 160, 232, .4)");
      ctx.fillStyle = voile; ctx.fillRect(x - m.w * 1.2, y - m.h * 1.1, m.w * 2.4, m.h * 1.2);
      // Les arêtes, à l'intérieur.
      ctx.beginPath();
      for (const ligne of [[[-0.84, 0.9], [-0.5, 0.84], [0.56, 0.82], [0.9, 0.86]], [[-0.5, 0.84], [-0.66, 0.5], [-0.6, 0.12], [-0.7, 0]], [[0.56, 0.82], [0.68, 0.46], [0.6, 0.1], [0.72, 0]], [[-0.6, 0.12], [0.02, 0.07], [0.6, 0.1]]]) ligne.forEach((q, i) => (i ? ctx.lineTo(...P(...q)) : ctx.moveTo(...P(...q))));
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(240, 252, 255, .7)"; ctx.stroke();
      // Une fêlure, en étoile.
      ctx.beginPath();
      for (const f of [[[0.3, 0.3], [0.42, 0.37], [0.5, 0.35], [0.62, 0.44]], [[0.3, 0.3], [0.22, 0.2], [0.27, 0.12]], [[0.3, 0.3], [0.44, 0.24], [0.5, 0.15]], [[0.42, 0.37], [0.4, 0.46]]]) f.forEach((q, i) => (i ? ctx.lineTo(...P(...q)) : ctx.moveTo(...P(...q))));
      ctx.lineWidth = 1.9; ctx.strokeStyle = "rgba(38, 96, 178, .3)"; ctx.stroke();
      ctx.lineWidth = 0.9; ctx.strokeStyle = "rgba(255, 255, 255, .9)"; ctx.stroke();
      // Les bulles d'air prises dedans.
      for (let i = 0; i < 9; i += 1) {
        const [bx, by] = P((sort(i) - 0.5) * 1.5, 0.08 + sort(i + 20) * 0.7), r = 0.7 + sort(i + 40) * 1.5;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.lineWidth = 0.7; ctx.strokeStyle = "rgba(255, 255, 255, .65)"; ctx.stroke();
        ctx.beginPath(); ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.28, 0, TAU); ctx.fillStyle = "#ffffff"; ctx.fill();
      }
      // Les deux grands reflets en biais, et un autre qui traverse le bloc de temps en temps.
      const reflet = (a, l, alpha) => { face([[a, 1.1], [a + l, 1.1], [a + l - 0.62, -0.1], [a - 0.62, -0.1]], `rgba(255, 255, 255, ${alpha})`); };
      reflet(0.02, 0.2, 0.26); reflet(0.32, 0.07, 0.26);
      const passe = (t * 0.45) % 2.4; if (passe < 1) reflet(-1.1 + passe * 2.9, 0.26, 0.42 * Math.sin(passe * Math.PI));
      ctx.restore();
      contour(ctx, m, x, y); ctx.lineWidth = 3; ctx.strokeStyle = "#1d3f74"; ctx.stroke();
      // Le filet de lumière, juste en dedans du contour.
      ctx.beginPath(); [[-0.94, 0.1], [-0.97, 0.3], [-0.9, 0.64], [-0.78, 0.85], [-0.45, 0.965], [0.08, 0.93]].forEach((q, i) => (i ? ctx.lineTo(...P(...q)) : ctx.moveTo(...P(...q))));
      ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255, 255, 255, .95)"; ctx.stroke();
      // Le givre et la neige au pied, un peu de neige sur le dessus, les stalactites.
      pose(ctx, neige.tas(), x, y - 2, m.w * 1.5, 13);
      pose(ctx, neige.paquet(), x - m.w * 0.18, y - m.h - 0.5, m.w * 0.62, 5.4);
      pose(ctx, neige.paquet(), x + m.w * 0.52, y - m.h * 1.01, m.w * 0.34, 4);
      for (const [a, b, l] of [[-0.9, 0.78, 11], [-0.72, 0.86, 7], [0.76, 0.84, 9], [0.94, 0.72, 12]]) {
        const [sx, sy] = P(a, b);
        ctx.beginPath(); ctx.moveTo(sx - 2.3, sy); ctx.quadraticCurveTo(sx - 0.9, sy + l * 0.55, sx, sy + l); ctx.quadraticCurveTo(sx + 0.9, sy + l * 0.55, sx + 2.3, sy); ctx.closePath();
        const g = ctx.createLinearGradient(sx - 2, 0, sx + 2, 0); g.addColorStop(0, "#f4fcff"); g.addColorStop(1, "#8cc8f2");
        ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = "#1d3f74"; ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      for (const [i, [a, b]] of [[-0.62, 0.72], [0.7, 0.62], [-0.2, 0.2], [0.34, 0.92]].entries()) eclat(ctx, ...P(a, b), 5.5 * Math.max(0, Math.sin(t * 1.9 + i * 1.7)) ** 3);
    } else {
      // Elle éclate : des morceaux taillés qui retombent, et une bouffée de givre.
      const u = (fin - 0.25) / 0.75;
      window.WorldVolutes?.draw(ctx, x, y - m.h * 0.45, m.w * (0.9 + u * 0.7), 0.7 * (1 - u), "226, 244, 255", 2, u);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * TAU + sort(i), v = 40 + 50 * sort(i + 7), r = (3 + 5 * sort(i + 3)) * (1 - u * 0.5);
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - u) * 2);
        ctx.translate(x + Math.cos(a) * (m.w * 0.6 + v * u), y - m.h * 0.5 + Math.sin(a) * (m.h * 0.35 + v * u * 0.7) + 80 * u * u);
        ctx.rotate(a + u * 7 * (i % 2 ? 1 : -1));
        ctx.beginPath(); ctx.moveTo(-r, r * 0.3); ctx.lineTo(-r * 0.2, -r); ctx.lineTo(r, -r * 0.2); ctx.lineTo(r * 0.3, r * 0.8); ctx.closePath();
        ctx.fillStyle = i % 2 ? "#bfe7ff" : "#86c9f5"; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = "#1d3f74"; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.1); ctx.lineTo(-r * 0.1, -r * 0.6); ctx.lineWidth = 1; ctx.strokeStyle = "#ffffff"; ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  window.WorldGlace = { bonhomme, derriere, devant };
})();
