/* Kafmonde — le petit ciel du Kafmétéo (kafmeteo.js) : le vrai ciel et le vrai temps du jeu (meteo.js, sky.js), sans rien montrer
   des lieux : on les découvre en y allant (plan.js). */
(() => {
  "use strict";

  /* id : un lieu du dehors ; t : l'heure commune ; l : la largeur de ciel montrée, en pixels de carte ; gros : épaissit ce qui
     tombe, le cadre étant petit. Le soleil ou la lune reste dans le cadre, à « place » de la gauche et « haute » du haut (0 à 1). */
  const cadres = new WeakMap();   // canvas : le cadre du dernier dessin
  function peint(canvas, { id, t, l, place = 0.5, haute = 0.45, gros = 1, file = false }) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    const L = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== L || canvas.height !== H) { canvas.width = L; canvas.height = H; }
    const S = window.WorldSky.state(), astre = S.light > 0.3 || !S.moon ? S.sun : S.moon, haut = (l * h) / w;
    let x = Math.max(0, Math.min(1280 - l, astre.x - l * place));
    let y = Math.max(0, Math.min(540 - haut, astre.y - haut * haute));
    // Trop bas ou trop au bord, il passerait derrière les textes ; sous un ciel bouché, il ferait une tache : on cadre le ciel d'à côté.
    const loin = Math.abs((astre.x - x) / l - place) > 0.25 || (astre.y - y) / haut > haute + 0.13 ? 1 : window.WorldClimat.lisse(0.6, 0.85, window.WorldClimat.a(id, t).p.nuage);
    if (loin) x += loin * ((astre.x > 640 ? Math.max(0, astre.x - l - 80) : Math.min(1280 - l, Math.max(0, astre.x + 80))) - x);
    // Le cadre glisse au lieu de sauter (du soleil à la lune, d'un ciel dégagé à un ciel bouché).
    const c = cadres.get(canvas), now = performance.now();
    if (c && c.id === id && now - c.vu < 500) { const pas = 1 - Math.exp(-(now - c.vu) / 260); x = c.x + (x - c.x) * pas; y = c.y + (y - c.y) * pas; }
    cadres.set(canvas, { id, x, y, vu: now });
    const ctx = canvas.getContext("2d"), k = L / l;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, L, H);
    ctx.setTransform(k, 0, 0, k, -x * k, -y * k);
    window.WorldMeteo.apercu(ctx, { id, heure: t, gros, file, cadre: { x, y, l, h: haut } });
  }

  // ---------- La vitre de la fiche : des gouttes, du givre, un peu de neige posée ----------

  const goutte = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 48;
    const g = c.getContext("2d"), corps = g.createLinearGradient(0, 4, 0, 44);
    corps.addColorStop(0, "rgba(12, 10, 40, .5)"); corps.addColorStop(0.5, "rgba(120, 150, 215, .16)"); corps.addColorStop(1, "rgba(235, 246, 255, .72)");
    g.fillStyle = corps; g.beginPath(); g.arc(24, 24, 20, 0, 7); g.fill();
    g.fillStyle = "rgba(255, 255, 255, .95)"; g.beginPath(); g.ellipse(17, 15, 4.6, 3, -0.6, 0, 7); g.fill();
    return c;
  })();
  let gouttes = [], vu = 0, givre = null, vide = true;

  // Des fougères de givre qui partent des bords, dessinées une fois par taille de fiche.
  function fougeres(L, H, dpr) {
    if (givre?.width === L && givre.height === H) return givre;
    givre = document.createElement("canvas"); givre.width = L; givre.height = H;
    const g = givre.getContext("2d"), w = L / dpr, h = H / dpr, r = window.Ink.seeded(77);
    g.scale(dpr, dpr); g.strokeStyle = "#eef8ff"; g.lineCap = "round";
    const pousse = (x, y, a, long, rang) => {
      const n = Math.max(3, Math.round(long / 4));
      for (let i = 0; i < n; i += 1) {
        const x2 = x + Math.cos(a) * (long / n), y2 = y + Math.sin(a) * (long / n), reste = 1 - i / n;
        g.globalAlpha = 0.75 * reste; g.lineWidth = (rang ? 0.7 : 1.1) * (0.4 + reste * 0.6);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        if (rang < 2 && i) for (const cote of [-1, 1]) pousse(x2, y2, a + cote * 1.02, long * 0.36 * reste, rang + 1);
        x = x2; y = y2; a += (r() - 0.5) * 0.16;
      }
    };
    for (const [x, y, a] of [[w, 0, 2.36], [w, h, -2.36], [0, h, -0.78]]) for (let i = 0; i < 5; i += 1) pousse(x, y, a + (i - 2) * 0.36, 34 + r() * 26, 0);
    return givre;
  }

  // Un bourrelet de neige posé sur une ligne, de x0 à x1.
  function congere(ctx, x0, x1, y, haut) {
    if (haut < 0.4) return;
    const large = x1 - x0;
    ctx.beginPath(); ctx.moveTo(x0, y);
    for (let i = 0; i <= 40; i += 1) {
      const k = i / 40, bord = Math.min(1, Math.sqrt(Math.min(k, 1 - k) * 9));
      ctx.lineTo(x0 + k * large, y - haut * bord * (0.72 + 0.17 * Math.sin(k * 11 + 1) + 0.11 * Math.sin(k * 23)));
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y - haut, 0, y);
    g.addColorStop(0, "#fff"); g.addColorStop(1, "#c3d6f4");
    ctx.fillStyle = g; ctx.fill();
  }

  /* pluie, neige (posée), gel : 0 à 1 ; ligne : { x0, x1, y }, là où la neige se pose ; calme : rien ne coule. */
  function vitre(canvas, { pluie, neige, gel, ligne, calme }) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    const now = performance.now(), dt = Math.min(0.1, (now - vu) / 1000), L = Math.round(w * dpr), H = Math.round(h * dpr);
    if (now - vu > 500) gouttes = [];
    // À l'ouverture, la vitre est déjà mouillée.
    const neuve = !gouttes.length && pluie > 0.1;
    vu = now;
    if (!neuve && !gouttes.length && neige < 0.05 && gel < 0.02) { if (!vide) { vide = true; canvas.width = L; } return; }
    vide = false;
    if (canvas.width !== L || canvas.height !== H) { canvas.width = L; canvas.height = H; }
    const nee = (age) => gouttes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.9 + 2.3 * Math.random() ** 2.4, vie: 5 + Math.random() * 7, age, v: 0, trace: 0 });
    if (neuve) for (let i = 0; i < 60 * pluie; i += 1) nee(Math.random() * 5);
    else if (pluie > 0.05 && gouttes.length < 110 && Math.random() < dt * 11 * pluie) nee(0);
    if (!calme && pluie > 0.15 && gouttes.filter((g) => g.v).length < 3 && Math.random() < dt * 0.8 * pluie) gouttes.push({ x: 8 + Math.random() * (w - 16), y: -4, r: 2.7 + Math.random(), vie: 99, age: 1, v: 30 + Math.random() * 30, trace: 0 });
    const filles = [];
    for (const g of gouttes) {
      g.age += dt;
      if (!g.v) continue;
      // Elle descend par à-coups, avale les gouttes de son chemin et en sème de plus petites.
      const pas = g.v * dt * (0.35 + 0.65 * Math.abs(Math.sin(g.age * 1.7 + g.r * 9)));
      g.y += pas; g.x += Math.sin(g.y * 0.06 + g.r * 20) * pas * 0.14; g.trace += pas;
      for (const autre of gouttes) if (!autre.v && Math.abs(autre.x - g.x) < g.r + autre.r && Math.abs(autre.y - g.y) < g.r + autre.r) { autre.vie = 0; g.r = Math.min(4.2, g.r + 0.08); }
      if (g.trace > 9) { g.trace = 0; filles.push({ x: g.x + (Math.random() - 0.5), y: g.y - g.r * 2.4, r: 0.6 + Math.random() * 0.6, vie: 2.5 + Math.random() * 2, age: 0.3, v: 0, trace: 0 }); }
    }
    gouttes = gouttes.concat(filles).filter((g) => g.age < g.vie && g.y < h + 8);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, L, H);
    if (gel > 0.02) { ctx.globalAlpha = gel; ctx.drawImage(fougeres(L, H, dpr), 0, 0); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const g of gouttes) {
      ctx.globalAlpha = 0.85 * Math.min(1, g.age * 4, (g.vie - g.age) * 1.2);
      const r = g.r * 1.2, long = g.v ? 1.35 : 1.06;
      ctx.drawImage(goutte, g.x - r, g.y - r * long, r * 2, r * 2 * long);
    }
    ctx.globalAlpha = 1;
    if (neige >= 0.05) congere(ctx, ligne.x0, ligne.x1, ligne.y, 9 * neige ** 0.6);
  }

  window.WorldMeteoVignette = { peint, vitre };
})();
