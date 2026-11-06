/* Armadillo en 3D — le chargement par étapes. Ouverte dans le Kafmonde (le train fantôme de la gare d'Armadillo, maps/armagare.js), la page
   partage le fil du Kafmonde : tant qu'elle fabrique la ville, le Kafmonde ne dessine plus rien. Elle fabrique donc par morceaux, et
   chaque morceau attend la permission (armadillo3d:feu) : le Kafmonde ne la donne que dans un banc de brume de son trajet, quand la
   vitre est toute blanche et que rien ne bouge : une image qui reste figée ne s'y voit pas. La permission vaut un temps (ms) : on
   enchaîne les morceaux tant qu'il n'est pas passé, puis on redemande (armadillo3d:charge). Ouverte seule, la page ne demande rien. */
const parametres = new URLSearchParams(location.search);
export const duKafmonde = parametres.get("depuis") === "kafmonde" && window.parent !== window;

let finPermis = 0, attente = null, minuteur = 0, faites = 0, permis = false;
// Le temps de travail : de chaque permission à la demande suivante (ce que le Kafmonde a dû laisser figé), mis bout à bout.
let travail = 0, debutPermis = 0;
const compter = () => { if (debutPermis) { travail += performance.now() - debutPermis; debutPermis = 0; } };
const demander = (nom) => {
  compter();
  try { window.parent.postMessage({ type: "armadillo3d:charge", nom, faites }, location.origin); } catch {}
};
const avancer = (ms) => {
  permis = true;
  debutPermis = performance.now();
  finPermis = performance.now() + ms;
  clearTimeout(minuteur);
  const ok = attente;
  attente = null;
  ok?.();
};
if (duKafmonde) {
  addEventListener("message", (e) => {
    if (e.source !== window.parent || e.origin !== location.origin || e.data?.type !== "armadillo3d:feu") return;
    avancer(Math.max(0, Number(e.data.ms) || 250));
  });
}

/* Avant chaque morceau : await etape("nom"). Rend la main tout de suite si l'on a encore le droit (ou hors du Kafmonde). */
export function etape(nom) {
  performance.mark(`a3d:${nom}`);
  faites += 1;
  if (!duKafmonde || performance.now() < finPermis) return null;
  return new Promise((ok) => {
    attente = ok;
    demander(nom);
    /* Un Kafmonde qui ne répond plus en route (un onglet en arrière-plan qui revient) : on n'attend pas indéfiniment. Mais avant la
       première permission, on attend sans fin : le cadre s'ouvre dès la sonnette, et le trajet (où l'on fabrique) ne commence
       qu'une fois à bord ; si l'on ne monte pas, le Kafmonde retire le cadre. */
    if (permis) minuteur = setTimeout(() => avancer(150), 12000);
  });
}

/* Tout est prêt (main.js) : le temps de travail de ce chargement est gardé pour le Kafmonde. La prochaine fois, son banc de brume tiendra
   ce qu'il faut pour tout faire d'un coup (maps/armagare.js, tenueDeLaBrume) ; il se lève de toute façon dès que la 3D est prête. */
export function finirTravail() {
  compter();
  if (!duKafmonde) return;
  try { localStorage.setItem("armadillo3d-travail", String(Math.round(travail))); } catch {}
}
