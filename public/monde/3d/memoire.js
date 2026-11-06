/* Armadillo en 3D — la mémoire du navigateur. Ce qui est long à fabriquer et ne change pas d'une visite à l'autre (les chevaux, les hauteurs du
   terrain) est gardé dans IndexedDB : la deuxième visite ne le refait pas. Chaque groupe porte l'empreinte des fichiers qui le fabriquent ;
   qu'on modifie l'un d'eux, ce qui était gardé ne sert plus : on refait, et l'on garde la nouvelle version (l'ancienne est effacée).
   Tout est facultatif : sans IndexedDB (navigation privée, quota plein), on fabrique comme avant. */
const BASE = "armadillo3d", MAGASIN = "fabrique";
let base = null;
const empreintes = {};
const lu = new Map();
const aGarder = new Map();

const ouvrir = () => new Promise((ok) => {
  try {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
    r.onblocked = () => ok(null);
  } catch { ok(null); }
});
// L'empreinte d'un groupe : le texte de ses fichiers (déjà dans le cache du navigateur, puisqu'ils viennent d'être chargés).
async function empreinte(fichiers) {
  const textes = await Promise.all(fichiers.map((f) => fetch(new URL(f, import.meta.url)).then((r) => (r.ok ? r.text() : "")).catch(() => "")));
  let h = 2166136261;
  for (const t of textes) for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
const cle = (groupe, nom) => `${groupe}:${empreintes[groupe]}:${nom}`;

/* Avant de construire : on ouvre la base et on lit ce qui sert encore. groupes : { nom: [fichiers…] }. */
export async function preparerMemoire(groupes) {
  try {
    base = await ouvrir();
    if (!base) return;
    for (const [g, f] of Object.entries(groupes)) empreintes[g] = await empreinte(f);
    await new Promise((ok) => {
      const req = base.transaction(MAGASIN, "readonly").objectStore(MAGASIN).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) { ok(); return; }
        const [g, e] = String(c.key).split(":");
        if (empreintes[g] === e) lu.set(c.key, c.value);
        c.continue();
      };
      req.onerror = () => ok();
    });
  } catch { base = null; }
}
export const lire = (groupe, nom) => (base ? lu.get(cle(groupe, nom)) : undefined);
export function garder(groupe, nom, valeur) {
  if (base && empreintes[groupe]) aGarder.set(cle(groupe, nom), valeur);
}
/* Une fois le monde montré : on écrit ce qu'on a fabriqué, et l'on efface les anciennes versions. */
export function ecrireMemoire() {
  if (!base || !aGarder.size) return;
  try {
    const tx = base.transaction(MAGASIN, "readwrite"), st = tx.objectStore(MAGASIN);
    const req = st.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) {
        for (const [k, v] of aGarder) st.put(v, k);
        aGarder.clear();
        return;
      }
      const [g, e] = String(c.key).split(":");
      if (g in empreintes && empreintes[g] !== e) c.delete();
      c.continue();
    };
  } catch {}
}
