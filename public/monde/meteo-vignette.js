/* Kafmonde — le petit ciel du Kafmétéo (kafmeteo.js) : le vrai ciel et le vrai temps du jeu (meteo.js, sky.js), sans rien montrer
   des lieux : on les découvre en y allant (plan.js). */
(() => {
  "use strict";

  /* id : un lieu du dehors ; t : l'heure commune ; l : la largeur de ciel montrée, en pixels de carte ; gros : épaissit ce qui
     tombe, le cadre étant petit ; attente : ms entre deux nuages. Le soleil ou la lune reste dans le cadre, à « place » (0 à 1). */
  function peint(canvas, { id, t, l, place = 0.5, gros = 1, attente = 60 }) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    const L = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== L || canvas.height !== H) { canvas.width = L; canvas.height = H; }
    const S = window.WorldSky.state(), astre = S.light > 0.3 || !S.moon ? S.sun : S.moon, haut = (l * h) / w;
    const x = Math.max(0, Math.min(1280 - l, astre.x - l * place)), y = Math.max(0, Math.min(470 - haut, astre.y - haut * 0.45));
    const ctx = canvas.getContext("2d"), k = L / l;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, L, H);
    ctx.setTransform(k, 0, 0, k, -x * k, -y * k);
    window.WorldMeteo.apercu(ctx, { id, heure: t, gros, attente });
  }

  window.WorldMeteoVignette = { peint };
})();
