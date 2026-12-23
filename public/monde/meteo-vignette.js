/* Kafmonde — le petit ciel du Kafmétéo (kafmeteo.js) : le vrai ciel et le vrai temps du jeu (meteo.js, sky.js), sans rien montrer
   des lieux : on les découvre en y allant (plan.js). */
(() => {
  "use strict";

  /* id : un lieu du dehors ; t : l'heure commune ; l : la largeur de ciel montrée, en pixels de carte ; gros : épaissit ce qui
     tombe, le cadre étant petit. Le soleil ou la lune reste dans le cadre, à « place » de la gauche et « haute » du haut (0 à 1). */
  function peint(canvas, { id, t, l, place = 0.5, haute = 0.45, gros = 1 }) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    const L = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== L || canvas.height !== H) { canvas.width = L; canvas.height = H; }
    const S = window.WorldSky.state(), astre = S.light > 0.3 || !S.moon ? S.sun : S.moon, haut = (l * h) / w;
    let x = Math.max(0, Math.min(1280 - l, astre.x - l * place));
    const y = Math.max(0, Math.min(540 - haut, astre.y - haut * haute));
    // Trop bas ou trop au bord, il passerait derrière les textes ; sous un ciel bouché, il ferait une tache : on cadre le ciel d'à côté.
    const loin = (astre.x - x) / l < place - 0.25 || (astre.y - y) / haut > haute + 0.13 ? 1 : window.WorldClimat.lisse(0.6, 0.85, window.WorldClimat.a(id, t).p.nuage);
    if (loin) x += loin * ((astre.x > 640 ? Math.max(0, astre.x - l - 80) : Math.min(1280 - l, Math.max(0, astre.x + 80))) - x);
    const ctx = canvas.getContext("2d"), k = L / l;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, L, H);
    ctx.setTransform(k, 0, 0, k, -x * k, -y * k);
    window.WorldMeteo.apercu(ctx, { id, heure: t, gros, cadre: { x, y, l, h: haut } });
  }

  window.WorldMeteoVignette = { peint };
})();
