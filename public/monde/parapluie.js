/* Kafmonde — le parapluie (meteo.js l'ouvre quand il pleut). Un vrai : une toile tendue sur huit baleines, qu'on voit un peu par
   en dessous (l'intérieur sombre, les tringles), un manche en acier, une crosse en bois. La pluie rebondit dessus, coule le long
   des baleines et goutte au bout. */
(() => {
  "use strict";

  const INK = "#1f1226";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const fract = (v) => v - Math.floor(v);
  const ease = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const tons = new Map();
  function mix(a, b, k) {
    const cle = a + b + k;
    let c = tons.get(cle);
    if (!c) {
      const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
      c = "#" + [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * k).toString(16).padStart(2, "0")).join("");
      tons.set(cle, c);
    }
    return c;
  }
  // La toile, son liseré.
  const TISSUS = [["#b3263f", "#f0b8a8"], ["#24508f", "#a9cdf2"], ["#d99a25", "#fff0c0"], ["#653596", "#d3b2f0"], ["#1f7660", "#b4e6d0"], ["#cb5f2b", "#ffdcb8"], ["#363348", "#a8a2c4"]];
  // Les baleines qu'on voit de face (angle sur le bord : π à gauche, 0 à droite), et celles du fond.
  const DEVANT = [Math.PI, 2.45, 1.62, 0.78, 0], FOND = [Math.PI, 2.2, 1.4, 0.68, 0];

  /* (0, 0) : le bord de la toile, sur le manche ; main : où on le tient, plus bas. k : ouverture (0 à 1). pluie : 0 à 1.
     graine : un nombre à lui (sa couleur, ses gouttes) ; envers : retourné par le vent ; calme : sans gouttes qui bougent. */
  function draw(ctx, { main = 40, k = 1, graine = 0, envers = false, t = 0, pluie = 0, r: grand = 36, calme = false }) {
    const [base, lisere] = TISSUS[Math.abs(Math.floor(graine)) % TISSUS.length];
    const o = ease(k), r = grand * (0.13 + 0.87 * o), ry = r * 0.17;
    const haut = envers ? 3 : -(grand * 0.64 + (1 - o) * 9), bord = envers ? -17 : 3 + (1 - o) * 5;
    const bout = (a, sens) => [Math.cos(a) * r, bord + sens * Math.sin(a) * ry];
    const devant = DEVANT.map((a) => bout(a, envers ? 1 : -1)), fond = FOND.map((a) => bout(a, envers ? -1 : 1));
    // Une baleine, du sommet au bord : bombée.
    const galbe = ([x, y]) => [x * 0.86, haut + (y - haut) * 0.1];
    const ourlet = (p, [ax, ay], [bx, by], creux) => p.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - creux, bx, by);
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";

    // ---------- L'intérieur : la toile du fond, à l'ombre, et les tringles ----------
    const dessous = new Path2D();
    dessous.moveTo(...fond[0]);
    for (let i = 1; i < fond.length; i += 1) ourlet(dessous, fond[i - 1], fond[i], 2.4 * o);
    dessous.quadraticCurveTo(...galbe(fond[4]), 0, haut); dessous.quadraticCurveTo(...galbe(fond[0]), ...fond[0]);
    dessous.closePath();
    const ombre = ctx.createLinearGradient(0, haut, 0, bord + ry);
    ombre.addColorStop(0, mix(base, "#150a22", 0.78)); ombre.addColorStop(1, mix(base, "#150a22", 0.42));
    ctx.fillStyle = ombre; ctx.fill(dessous);
    ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(dessous);
    if (o > 0.4) {
      ctx.lineWidth = 0.9; ctx.strokeStyle = "#a9adc0";
      ctx.beginPath();
      for (const [x, y] of fond) { ctx.moveTo(0, bord + 2.5); ctx.lineTo(x * 0.62, y - 3); }
      ctx.stroke();
    }

    // ---------- Le manche : l'acier, puis la crosse en bois ----------
    const acier = ctx.createLinearGradient(-1.6, 0, 1.6, 0);
    acier.addColorStop(0, "#6d7186"); acier.addColorStop(0.35, "#f4f6ff"); acier.addColorStop(1, "#585b70");
    ctx.lineWidth = 4.4; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(0, haut); ctx.lineTo(0, main - 4); ctx.stroke();
    ctx.fillStyle = acier; ctx.fillRect(-1.15, haut, 2.3, main - 4 - haut);
    // Le coulisseau, là où les tringles se rejoignent.
    ctx.fillStyle = "#3a3648"; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-2.4, bord + 0.5, 4.8, 5.4, 1.4); ctx.fill(); ctx.stroke();
    const crosse = () => { ctx.beginPath(); ctx.moveTo(0, main - 8); ctx.lineTo(0, main + 7); ctx.arc(-4.4, main + 7, 4.4, 0, Math.PI * 0.94); };
    crosse(); ctx.lineWidth = 6.4; ctx.strokeStyle = INK; ctx.stroke();
    crosse(); ctx.lineWidth = 3.8; ctx.strokeStyle = "#8a4b25"; ctx.stroke();
    ctx.translate(-0.8, -0.4); crosse(); ctx.lineWidth = 1.1; ctx.strokeStyle = "#dd9a5e"; ctx.stroke(); ctx.translate(0.8, 0.4);
    ctx.lineWidth = 4.6; ctx.lineCap = "butt"; ctx.strokeStyle = "#e3bd5c"; ctx.beginPath(); ctx.moveTo(0, main - 9.4); ctx.lineTo(0, main - 7.4); ctx.stroke(); ctx.lineCap = "round";

    // ---------- La toile : quatre pans tendus ----------
    const toile = new Path2D(), pans = [];
    toile.moveTo(0, haut); toile.quadraticCurveTo(...galbe(devant[0]), ...devant[0]);
    for (let i = 1; i < devant.length; i += 1) {
      ourlet(toile, devant[i - 1], devant[i], 3.4 * o * (envers ? -1 : 1));
      const pan = new Path2D();
      pan.moveTo(0, haut); pan.quadraticCurveTo(...galbe(devant[i - 1]), ...devant[i - 1]);
      ourlet(pan, devant[i - 1], devant[i], 3.4 * o * (envers ? -1 : 1));
      pan.quadraticCurveTo(...galbe(devant[i]), 0, haut);
      pans.push(pan);
    }
    toile.quadraticCurveTo(...galbe(devant[4]), 0, haut);
    toile.closePath();
    ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke(toile);
    // La lumière vient d'en haut à gauche : chaque pan a la sienne, et se creuse entre ses deux baleines.
    const jour = [0.16, 0.3, 0.04, -0.24];
    pans.forEach((pan, i) => {
      const [ax] = devant[i], [bx] = devant[i + 1], ton = jour[i] >= 0 ? mix(base, "#fff1dc", jour[i]) : mix(base, "#1c0d33", -jour[i]);
      const g = ctx.createLinearGradient(ax, 0, bx, 0);
      g.addColorStop(0, mix(ton, "#1c0d33", 0.2)); g.addColorStop(0.3, mix(ton, "#fff1dc", 0.08)); g.addColorStop(0.72, ton); g.addColorStop(1, mix(ton, "#1c0d33", 0.3));
      ctx.fillStyle = g; ctx.fill(pan);
    });
    ctx.save();
    ctx.clip(toile);
    // Plus sombre vers le bord, le reflet mouillé en haut, le liseré cousu.
    const bas = ctx.createLinearGradient(0, haut, 0, bord + 2);
    bas.addColorStop(0, "rgba(255, 244, 226, .2)"); bas.addColorStop(0.45, "rgba(255, 244, 226, 0)"); bas.addColorStop(1, "rgba(28, 13, 51, .34)");
    ctx.fillStyle = bas; ctx.fillRect(-r - 4, Math.min(haut, bord) - 8, r * 2 + 8, Math.abs(bord - haut) + 20);
    const ligne = (creux, dy) => { ctx.beginPath(); ctx.moveTo(devant[0][0], devant[0][1] + dy); for (let i = 1; i < devant.length; i += 1) ctx.quadraticCurveTo((devant[i - 1][0] + devant[i][0]) / 2, (devant[i - 1][1] + devant[i][1]) / 2 - creux + dy, devant[i][0], devant[i][1] + dy); };
    if (o > 0.5) { ligne(3.4 * (envers ? -1 : 1), -2.6); ctx.lineWidth = 1.3; ctx.strokeStyle = lisere; ctx.globalAlpha *= 0.75; ctx.stroke(); ctx.globalAlpha /= 0.75; }
    if (!envers) {
      ctx.lineWidth = 2.6; ctx.strokeStyle = "rgba(255, 255, 255, .42)";
      ctx.beginPath(); ctx.moveTo(-r * 0.66, haut * 0.42); ctx.quadraticCurveTo(-r * 0.5, haut * 0.78, -r * 0.2, haut * 0.9); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-r * 0.76, haut * 0.18); ctx.lineTo(-r * 0.71, haut * 0.32); ctx.stroke();
    }
    ctx.restore();
    // Les baleines : une couture sombre, un fil de lumière à côté.
    for (let i = 1; i < 4; i += 1) {
      const p = devant[i], g = galbe(p);
      ctx.beginPath(); ctx.moveTo(0, haut); ctx.quadraticCurveTo(...g, ...p); ctx.lineWidth = 1.1; ctx.strokeStyle = mix(base, "#150a22", 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.9, haut + 1); ctx.quadraticCurveTo(g[0] - 1.1, g[1] + 0.6, p[0] - 1.1, p[1] - 1); ctx.lineWidth = 0.6; ctx.strokeStyle = "rgba(255, 240, 220, .4)"; ctx.stroke();
    }

    // ---------- La pointe, et le bout des baleines ----------
    const sens = envers ? 1 : -1;
    ctx.fillStyle = "#e3bd5c"; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-1.9, haut); ctx.lineTo(-0.9, haut + sens * 7.5); ctx.lineTo(0.9, haut + sens * 7.5); ctx.lineTo(1.9, haut); ctx.closePath(); if (!envers) { ctx.stroke(); ctx.fill(); }
    for (const [x, y] of devant) { ctx.beginPath(); ctx.arc(x, y + 0.6, 1.35, 0, 7); ctx.stroke(); ctx.fillStyle = "#eef0fa"; ctx.fill(); }

    // ---------- L'eau ----------
    if (pluie > 0.05 && o > 0.8 && !calme) {
      const a = ctx.globalAlpha;
      ctx.lineCap = "round";
      // Une goutte grossit au bout de chaque baleine, puis tombe.
      devant.forEach(([x, y], i) => {
        const u = fract(t * (0.7 + 0.25 * fract(graine * 0.37 + i * 0.61)) + fract(graine * 0.13 + i * 0.47));
        if (fract(graine * 0.71 + i * 0.29 + Math.floor(t * 0.7)) > 0.4 + pluie * 0.6) return;
        const gonfle = clamp(u / 0.35), chute = clamp((u - 0.35) / 0.65), py = y + 3 + chute * chute * 52, s = 1.7 * gonfle;
        ctx.globalAlpha = a * (1 - ease((chute - 0.7) / 0.3)) * 0.95;
        ctx.beginPath(); ctx.moveTo(x, py - s * 2.2 - chute * 3); ctx.quadraticCurveTo(x + s * 1.1, py, x, py + s * 0.9); ctx.quadraticCurveTo(x - s * 1.1, py, x, py - s * 2.2 - chute * 3);
        ctx.fillStyle = "#cfeaff"; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = "#4f78b0"; ctx.stroke();
      });
      // Les éclaboussures : de petites couronnes sur la toile.
      if (!envers) for (let i = 0; i < Math.round(3 + pluie * 5); i += 1) {
        const pas = t * 3.4 + i * 0.37, u = fract(pas), n = Math.floor(pas), q = (fract(Math.sin(n * 12.9 + i * 78.2 + graine) * 43758.5) * 2 - 1) * 0.9;
        const x = q * r, y = haut + (bord - haut) * Math.abs(q) ** 2.3, e = 2 + u * 5;
        ctx.globalAlpha = a * (1 - u) * 0.9; ctx.lineWidth = 1; ctx.strokeStyle = "#e8f5ff";
        ctx.beginPath(); ctx.moveTo(x - 1, y - 1); ctx.lineTo(x - e * 0.8, y - e); ctx.moveTo(x, y - 1.5); ctx.lineTo(x + q, y - e * 1.3); ctx.moveTo(x + 1, y - 1); ctx.lineTo(x + e * 0.8, y - e); ctx.stroke();
      }
      ctx.globalAlpha = a;
    }
    ctx.restore();
  }

  window.WorldParapluie = { draw };
})();
