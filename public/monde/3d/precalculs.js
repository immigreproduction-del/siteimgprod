/* Armadillo en 3D — les précalculs. Ouverte dans le Kafmonde, la page attend sa première permission (etapes.js) une quarantaine de secondes :
   le temps que le train fantôme arrive, qu'on monte, qu'on roule jusqu'au premier banc de brume. Ce qui n'est que du calcul (des tableaux, aucun
   dessin) se fait pendant ce temps, à part, dans un fil (atelier-pays.js) : rien n'arrête le Kafmonde, qui continue de rouler. Arrivé à la brume,
   chacun est pris tel quel ; ce qui n'est pas arrivé (un navigateur sans fil à part, un atelier en retard) est fait ici, comme avant.
   C'est le même code, sur le même moteur : les mêmes octets. */
const prets = new Map();
let atelier = null;

/* noms : ce qu'on demande (voir FAIRE dans atelier-pays.js) ; qualite : la qualité de la page (le terrain en dépend). */
export function lancerPrecalculs(noms, qualite = {}) {
  if (atelier || !noms.length || typeof Worker === "undefined") return;
  try {
    atelier = new Worker(new URL("./atelier-pays.js", import.meta.url), { type: "module" });
  } catch { atelier = null; return; }
  let reste = noms.length;
  const finir = () => { try { atelier.terminate(); } catch {} };
  atelier.onmessage = (e) => {
    const { nom, valeur } = e.data || {};
    if (nom && valeur !== undefined) prets.set(nom, valeur);
    reste -= 1;
    if (reste <= 0) finir();
  };
  // Un atelier qui ne se charge pas : tout se fera ici, comme avant.
  atelier.onerror = finir;
  atelier.postMessage({ noms, qualite: { ao: qualite.ao, nuages: qualite.nuages } });
}
// Ce qui a été calculé à part (une seule fois : on le rend et on l'oublie) ; undefined s'il faut le faire ici.
export function precalcule(nom) {
  const v = prets.get(nom);
  prets.delete(nom);
  return v;
}
