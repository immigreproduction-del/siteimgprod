/* Armadillo en 3D — l'atelier du pays : un fil à part (Web Worker) qui fait les précalculs (precalculs.js) pendant que le Kafmonde roule
   vers le premier banc de brume. Il reçoit la liste de ce qu'on veut et renvoie chaque tableau dès qu'il est fait (donné, pas copié).
   Les fonctions sont celles de la page, appelées telles quelles. */
import * as R from "./relief.js";
import { donneesDuSable, donneesDesRoutes, hauteursDesAnneaux } from "./terrain.js";
import { donneesDesNuages } from "./ciel.js";

const FAIRE = {
  // La grille des hauteurs (la première visite : ensuite, le navigateur la garde, memoire.js).
  grille: () => R.grilleDesHauteurs(),
  // Les hauteurs des anneaux du terrain, pour la qualité de la page.
  anneaux: (q) => hauteursDesAnneaux(q),
  sable: () => donneesDuSable(),
  routes: () => donneesDesRoutes(),
  nuages: (q) => (q.nuages ? donneesDesNuages(64) : undefined),
};
onmessage = (e) => {
  const { noms = [], qualite = {} } = e.data || {};
  for (const nom of noms) {
    let valeur;
    try { valeur = FAIRE[nom]?.(qualite); } catch { valeur = undefined; }
    if (valeur && valeur.buffer instanceof ArrayBuffer) postMessage({ nom, valeur }, [valeur.buffer]);
    else postMessage({ nom });
  }
};
