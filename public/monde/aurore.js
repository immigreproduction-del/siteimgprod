/* Kafmonde — l'aurore boréale, la même partout (meteo.js, Lac gelé, Sommet, fête du Chalet). Elle est calculée point par point
   dans une petite image, puis agrandie en lissant : aucune colonne, aucune couture. Chaque rideau s'éteint de lui-même avant
   le haut et le bas de l'image : rien n'est jamais coupé net. */
(() => {
  "use strict";

  const L = 320, H = 120, HAUT = 480;     // 1 point = 4 px de carte ; l'image couvre le ciel jusqu'à y = HAUT
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lisse = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const sort = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  // Un bruit doux à une dimension (0 à 1).
  const bruit = (x, g) => { const i = Math.floor(x), u = lisse(x - i); return sort(i + g * 57) * (1 - u) + sort(i + 1 + g * 57) * u; };

  // Chaque rideau : où il se tient (y du bas, en points), sa hauteur, sa force, sa vitesse, ses couleurs du bas vers le haut.
  const RIDEAUX = [
    { y: 63, h: 54, force: 0.95, v: 1, g: 1, bas: [120, 255, 176], milieu: [64, 232, 168], haut: [150, 92, 255] },
    { y: 50, h: 46, force: 0.62, v: -0.7, g: 2, bas: [110, 244, 226], milieu: [72, 176, 255], haut: [176, 104, 255] },
    { y: 77, h: 50, force: 0.5, v: 0.55, g: 3, bas: [150, 255, 190], milieu: [96, 214, 210], haut: [232, 104, 214] },
  ];

  // La lumière le long d'un rayon : de plus en plus ténue en montant. Le bord du bas, lui, s'allume sur une douzaine de points
  // (OURLET) : plus serré, l'agrandissement y dessinait des grains qui glissaient avec le rideau.
  const FIN = 1024, DESSOUS = 7, DESSUS = 6;
  const PROFIL = Float32Array.from({ length: FIN + 1 }, (_, i) => { const u = i / FIN; return Math.exp(-1.35 * u) * (1 - lisse(u)); });
  const OURLET = Float32Array.from({ length: FIN + 1 }, (_, i) => { const u = i / FIN; return u * u * u * (u * (u * 6 - 15) + 10); });
  // Un grain invisible : sans lui, un dégradé aussi pâle se découpe en marches.
  const GRAIN = Float32Array.from({ length: L * H }, (_, i) => sort(i * 1.37) - 0.5);
  const BORD = Float32Array.from({ length: H }, (_, y) => lisse(y / 20) * lisse((H - 1 - y) / 16));

  const somme = new Float32Array(L * H * 3);
  let toile = null, pinceau = null, image = null, peinteA = -1e9;

  // L'image de l'aurore à l'instant t (secondes) ; à poser sur (0, 0, 1280, HAUT), à l'opacité voulue.
  function layer(t) {
    const pas = window.MondeMobile?.phone ? 0.07 : 0.033;
    if (toile && t >= peinteA && t - peinteA < pas) return toile;
    peinteA = t;
    if (!toile) {
      toile = document.createElement("canvas");
      toile.width = L; toile.height = H;
      pinceau = toile.getContext("2d");
      image = pinceau.createImageData(L, H);
    }
    somme.fill(0);
    for (const r of RIDEAUX) {
      const d = t * r.v;
      for (let x = 0; x < L; x += 1) {
        // Le rideau serpente, et se replie un peu sur lui-même.
        const pli = x + 9 * Math.sin(x * 0.021 + d * 0.11 + r.g * 2);
        const bas = r.y + 9 * Math.sin(pli * 0.0165 + d * 0.06 + r.g * 1.9) + 4.5 * Math.sin(pli * 0.041 - d * 0.09 + r.g);
        const nappe = lisse((bruit(x / 62 + d * 0.035, r.g) - 0.2) / 0.55);
        if (nappe < 0.004) continue;
        const rayon = bruit(pli / 11 + d * 0.16, r.g + 4) * 0.65 + bruit(pli / 24 - d * 0.1, r.g + 9) * 0.35;
        const force = r.force * nappe * (0.5 + 0.62 * rayon);
        const haut = Math.min(bas - 2, r.h * (0.62 + 0.6 * rayon));
        for (let y = Math.max(0, Math.floor(bas - haut)); y < Math.min(H, bas + DESSOUS); y += 1) {
          const u = (bas - y) / haut;
          const allume = (bas + DESSOUS - y) / (DESSOUS + DESSUS);
          const k = force * PROFIL[u <= 0 ? 0 : Math.min(FIN, Math.round(u * FIN))] * (allume >= 1 ? 1 : OURLET[Math.round(allume * FIN)]) * BORD[y];
          const v = clamp(u), a = v < 0.4 ? r.bas : r.milieu, b = v < 0.4 ? r.milieu : r.haut, m = lisse(v < 0.4 ? v / 0.4 : (v - 0.4) / 0.6);
          const i = (y * L + x) * 3;
          somme[i] += k * (a[0] + (b[0] - a[0]) * m);
          somme[i + 1] += k * (a[1] + (b[1] - a[1]) * m);
          somme[i + 2] += k * (a[2] + (b[2] - a[2]) * m);
        }
      }
    }
    const o = image.data;
    for (let i = 0; i < L * H; i += 1) {
      const r = somme[i * 3], g = somme[i * 3 + 1], b = somme[i * 3 + 2], fort = Math.max(r, g, b);
      const j = i * 4;
      if (fort < 0.02) { o[j + 3] = 0; continue; }
      const k = 255 / fort;
      o[j] = r * k; o[j + 1] = g * k; o[j + 2] = b * k;
      o[j + 3] = Math.min(245, fort) + GRAIN[i];
    }
    pinceau.putImageData(image, 0, 0);
    return toile;
  }

  // Posée dans le ciel d'un lieu, à la force k.
  function draw(ctx, t, k, y = 0, h = HAUT, x = 0, w = 1280) {
    if (!(k > 0.01)) return;
    const avant = ctx.globalAlpha;
    ctx.globalAlpha = avant * Math.min(1, k);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(layer(t), x, y, w, h);
    ctx.globalAlpha = avant;
  }

  window.WorldAurore = { layer, draw, HAUT };
})();
