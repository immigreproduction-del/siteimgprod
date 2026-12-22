/* Kafmonde — les aperçus du Kafmétéo (kafmeteo.js) : un lieu du dehors, son vrai décor, sous le vrai ciel et le vrai temps du jeu
   (meteo.js, sky.js), à l'heure demandée. Les décors sont des copies légères des illustrations (assets/monde/meteo/<lieu>.webp,
   -noel à Noël) ; <lieu>-nuit.webp porte ses fenêtres allumées. */
(() => {
  "use strict";

  const NOEL = new Set(["pistes", "gare", "toits", "foret", "kafville", "plage"]);
  const NUIT = new Set(["lac", "piste", "station", "pistes", "gare", "toits", "foret", "kafville", "plage", "armaville"]);
  const images = new Map();
  function image(nom) {
    let i = images.get(nom);
    if (!i) {
      i = { prete: false, img: new Image() };
      images.set(nom, i);
      i.img.src = `/assets/monde/meteo/${nom}.webp?v=1`;
      // Safari ne dessine rien tant qu'elle n'est pas décompressée ; une page en arrière-plan peut ne jamais répondre : 1,5 s au plus.
      const pret = () => { i.prete = true; };
      i.img.onload = () => { Promise.resolve(i.img.decode?.()).catch(() => {}).then(pret); setTimeout(pret, 1500); };
      // Pas reçue : on la redemandera.
      i.img.onerror = () => setTimeout(() => images.delete(nom), 5000);
    }
    return i.prete ? i.img : null;
  }

  // Un lieu pas encore visité : son décor réduit à presque rien, puis agrandi en deux fois (sans filter : l'iPhone ne l'a pas).
  const flous = new Map();
  function floue(nom, decor) {
    if (flous.has(nom)) return flous.get(nom);
    let c = decor;
    for (const [w, h] of [[256, 144], [96, 54], [40, 23], [80, 45], [160, 90], [320, 180]]) {
      const n = document.createElement("canvas"); n.width = w; n.height = h;
      const g = n.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h);
      c = n;
    }
    flous.set(nom, c);
    return c;
  }
  const nomDe = (id) => (NOEL.has(id) && window.WorldFete?.season?.() === "noel" ? `${id}-noel` : id);
  // Demandée d'avance : la fiche ne s'ouvre pas sur du vide.
  function charge(id) { image(nomDe(id)); if (NUIT.has(id)) image(`${nomDe(id)}-nuit`); }

  /* id : un lieu du dehors ; t : l'heure commune ; S : WorldSky.state ; x, y, l : le coin et la largeur du cadre, en pixels de carte ;
     ombre : flou, on devine sans voir ; gros : épaissit ce qui tombe, le cadre étant petit ; attente : ms entre deux nuages. */
  function peint(canvas, { id, t, S, x, y, l, ombre = false, gros = 1, attente = 60 }) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return false;
    const nom = nomDe(id);
    const decor = image(nom), nuit = NUIT.has(id) && !ombre ? image(`${nom}-nuit`) : null;
    if (!decor) return false;
    const L = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== L || canvas.height !== H) { canvas.width = L; canvas.height = H; }
    const ctx = canvas.getContext("2d"), k = L / l;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, L, H);
    ctx.setTransform(k, 0, 0, k, -x * k, -y * k);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(ombre ? floue(nom, decor) : decor, 0, 0, 1280, 720);
    window.WorldMeteo.apercu(ctx, { id, heure: t, S, nuit, ombre, gros, attente });
    canvas.dataset.pret = "true";
    return true;
  }

  window.WorldMeteoVignette = { peint, charge };
})();
