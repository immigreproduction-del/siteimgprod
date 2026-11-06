/* Armadillo en 3D — l'atelier des chevaux : un fil à part (Web Worker) qui fabrique leurs modèles pendant que la page fait le reste
   (cheval.js, lancerAtelierChevaux). Il reçoit la liste de ce qui manque et renvoie chaque modèle dès qu'il est fait, en tableaux. */
import { fabriquerModele, couleursDeLaPeau } from "./cheval.js";

/* Pour chaque niveau, avec son premier modèle : la couleur de la peau pour toutes les robes (couleursDeLaPeau). Un modèle déjà gardé en
   mémoire n'est pas renvoyé ; on le refait ici seulement s'il faut sa peau. */
onmessage = (e) => {
  const peaux = new Set();
  for (const { cle, lod, tenue, couv, peau } of e.data || []) {
    const r = fabriquerModele(lod, tenue, couv);
    if (peau && !peaux.has(lod)) {
      peaux.add(lod);
      const couleurs = couleursDeLaPeau(r, lod);
      postMessage({ peau: lod, couleurs }, Object.values(couleurs).map((t) => t.buffer));
    }
    // L'ombre des creux est partagée par les modèles d'un même niveau : elle est copiée, le reste est donné.
    postMessage({ cle, r }, [r.pos.buffer, r.nor.buffer, r.iOs.buffer, r.pOs.buffer, r.idx.buffer, r.teinte.buffer, r.zones.buffer]);
  }
  postMessage({ fini: true });
};
