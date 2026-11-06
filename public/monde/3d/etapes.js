/* Armadillo en 3D — le chargement par étapes. Ouverte dans le Kafmonde (le train fantôme de la gare d'Armadillo, maps/armagare.js), la page
   partage le fil du Kafmonde : tant qu'elle fabrique la ville, le Kafmonde ne dessine plus rien. Elle fabrique donc par morceaux, et
   chaque morceau attend la permission (armadillo3d:feu) : le Kafmonde ne la donne que dans un moment sombre de son trajet (un banc de
   brume, le noir entre deux lanternes du tunnel), où une image qui reste figée ne se voit pas. La permission vaut un temps (ms) : on
   enchaîne les morceaux tant qu'il n'est pas passé, puis on redemande (armadillo3d:charge). Ouverte seule, la page ne demande rien. */
const parametres = new URLSearchParams(location.search);
export const duKafmonde = parametres.get("depuis") === "kafmonde" && window.parent !== window;

let finPermis = 0, attente = null, minuteur = 0, faites = 0;
const demander = (nom) => {
  try { window.parent.postMessage({ type: "armadillo3d:charge", nom, faites }, location.origin); } catch {}
};
const avancer = (ms) => {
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
    // Un Kafmonde qui ne répond pas (une ancienne version, un onglet en arrière-plan qui revient) : on n'attend pas indéfiniment.
    minuteur = setTimeout(() => avancer(150), 12000);
  });
}
