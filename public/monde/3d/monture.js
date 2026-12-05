/* Armadillo en 3D — monter à cheval. Les chevaux sellés des barres d'attache (vie.attaches) se montent : F à côté de l'un d'eux, on est en selle,
   F encore, on descend (il reste là où on l'a laissé, sans ses rênes). En selle, le perso va au trot (Maj : au galop, physique.js, CHEVAL), ne
   saute plus, ne grimpe plus, n'entre nulle part ; le cheval suit sous lui, tourné vers où il va, et son allure fait son pas (cheval.js, animer).
   Les autres le voient en selle (reseau.js : DRAPEAUX.cheval, et c, le numéro du cheval) : chez eux, c'est le même cheval de la même barre
   qui part sous lui (porter). */

export const MONTURE = {
  portee: 2.4,      // F à moins de ça (m) du milieu d'un cheval sellé
  selle: 1.02,      // la hauteur de l'assise, au-dessus du sol (m), pour un cheval d'échelle 1 (elle suit la sienne)
  cote: 1.1,        // en descendant, on se pose à côté de lui (m)
  tourne: 7,        // la vitesse à laquelle il se tourne vers où il va
};

const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* Un cheval qui porte quelqu'un (moi ou un autre) : il est posé sous lui, tourné vers où il va. h : le cheval ; corps : celui qui le monte. */
export function porter(h, corps, dt) {
  const v = Math.hypot(corps.vx, corps.vz);
  if (v > 0.4) {
    const vise = Math.atan2(-corps.vz, corps.vx);
    h.cap += angle(vise - h.cap) * Math.min(1, dt * MONTURE.tourne);
  }
  h.poser(corps.x, corps.solVu ?? corps.y, corps.z, h.cap);
  h.vitesse = v;
  h.tenueCou = 0;
  h.libre = true;
}
// La hauteur où l'on est assis sur lui (le dessin du perso y est posé : perso.js lit corps.yVu).
export const hauteurSelle = (h, sol) => sol + MONTURE.selle * (h.echelle || 0.9) / 0.9;

export function creerMonture({ corps, chevaux, person }) {
  let h = null;
  const indice = () => (h ? chevaux.indexOf(h) : -1);
  return {
    get cheval() { return h; },
    get indice() { const i = indice(); return i >= 0 ? i : undefined; },
    // Le cheval sellé le plus proche, que personne ne monte.
    proche() {
      if (h) return null;
      let mieux = null, d0 = MONTURE.portee;
      for (const c of chevaux) {
        if (c.parQui) continue;
        const d = Math.hypot(c.x - corps.x, c.z - corps.z);
        if (d < d0) { d0 = d; mieux = c; }
      }
      return mieux;
    },
    monter(c) {
      if (!c || h) return false;
      h = c;
      h.parQui = "moi";
      corps.cheval = true;
      Object.assign(corps, { x: h.x, z: h.z, vx: 0, vz: 0 });
      person.body.sit = true;
      person.body.dance = false;
      return true;
    },
    descendre() {
      if (!h) return false;
      // À côté de lui, du côté de la caméra (là où on le voit descendre), sans bouger le cheval.
      const cx = Math.sin(h.cap), cz = Math.cos(h.cap);
      Object.assign(corps, { x: h.x + cx * MONTURE.cote, z: h.z + cz * MONTURE.cote, vx: 0, vz: 0, yVu: undefined, solVu: undefined });
      corps.cheval = false;
      person.body.sit = false;
      h.vitesse = 0;
      h.parQui = null;
      h = null;
      return true;
    },
    // Chaque image, après le pas du perso : le cheval suit, et l'on est assis sur lui.
    maj(dt, sol) {
      if (!h) return;
      corps.solVu = sol;
      porter(h, corps, dt);
      corps.yVu = hauteurSelle(h, sol);
      person.body.sit = true;
    },
  };
}
