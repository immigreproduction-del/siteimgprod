/* Armadillo en 3D — les réglages fins : un curseur pour chaque nombre qu'on a rangé dans un objet REGLAGES_* (scenes.js, cadres.js, rendu.js…), de la
   forme { cle: { nom, v, min, max, pas } } (ou { nom, v, choix: [...] }). Chaque module lit .v à chaque usage : le curseur change l'image en direct.
   Ce que l'équipe a choisi reste le préréglage par défaut ; on peut s'en écarter, curseur par curseur, ou d'un coup par un préréglage nommé (Net,
   Cinéma, Économie), et revenir en arrière. Les écarts sont gardés dans le navigateur et repris au chargement ; « Copier mes réglages » les met
   dans le presse-papiers, en JSON, pour les envoyer à l'équipe, et « Coller des réglages » les applique.
   On l'ouvre par la touche K, ou par le panneau R (« Réglages fins »). Fermé, il ne coûte rien : on ne construit le panneau qu'à la première
   ouverture, et rien ne tourne à chaque image. Le haut du fichier ne dépend ni du navigateur ni de Three.js (les essais le lisent dans node). */

// Les modules qui rangent des réglages. Un nouveau module qui exporte un REGLAGES_* s'ajoute ici : tous ses REGLAGES_* viennent alors au panneau.
export const MODULES = ["rendu", "ciel", "meteo", "scenes", "cadres", "scene", "cavaliere", "portes", "portails", "routes", "directeur", "physique", "pianistes"];

// L'ordre et le titre des groupes : d'abord ce qui fait l'image, puis la caméra, puis la ville. Un groupe inconnu vient à la fin, sous son nom.
export const TITRES = {
  REGLAGES_RENDU: "Le rendu : les grands effets",
  REGLAGES_HORIZON: "Le lointain et la neige des sommets",
  REGLAGES_METEO: "Le vent",
  REGLAGES_SCENES: "Les scènes du dehors (la vue par défaut)",
  REGLAGES_DECOR: "Le plan de décor (dedans)",
  REGLAGES_ENTREE: "Dedans : d'un plan à l'autre",
  REGLAGES_VUE: "Les autres vues (illustration, de côté, cavalière…)",
  REGLAGES_EFFACEMENT: "Ce qui cache le perso",
  REGLAGES_CAVALIERE: "La vue cavalière",
  REGLAGES_PORTES: "Les repères des portes",
  REGLAGES_PORTAILS: "La porte du saloon (le dedans vu de la rue)",
  REGLAGES_ROUTES: "Les routes et le pays",
  REGLAGES_VIE: "La vie de la ville",
  REGLAGES_VOIE: "Le bord de la voie",
  REGLAGES_PIANO: "Le piano du saloon (ses pianistes, jusqu'où on l'entend)",
};

// Ce qu'un choix du panneau R tient déjà, avec sa touche et sa mémoire (la transition, touche P ; dedans en cavalière, touche I ; entrer et sortir en cavalière) : pas en double ici.
export const AILLEURS = { REGLAGES_SCENES: ["transition"], REGLAGES_CAVALIERE: ["solution", "transition"] };

// Un réglage qui ne sert qu'au chargement (il pose des objets) : son nom le dit (« au chargement »), ou il porte charge: true.
export const auChargement = (r) => Boolean(r.charge) || /au chargement/i.test(r.nom);
export const estReglage = (r) => Boolean(r) && typeof r === "object" && typeof r.nom === "string" && "v" in r && (Array.isArray(r.choix) || (Number.isFinite(r.min) && Number.isFinite(r.max)));

/* Les groupes : sources, des paires [nom du module, ce qu'il exporte]. Chaque export REGLAGES_* devient un groupe ; seuls y entrent les réglages
   bien formés, et pas ceux que tient le panneau R. */
export function collecter(sources) {
  const groupes = [];
  for (const [module, ns] of sources) {
    for (const [id, R] of Object.entries(ns || {})) {
      if (!/^REGLAGES_/.test(id) || !R || typeof R !== "object" || groupes.some((g) => g.R === R)) continue;
      const cles = Object.keys(R).filter((k) => estReglage(R[k]) && !(AILLEURS[id] || []).includes(k));
      if (cles.length) groupes.push({ id, module, titre: TITRES[id] || id.replace(/^REGLAGES_/, "").toLowerCase(), R, cles });
    }
  }
  const rang = (id) => { const i = Object.keys(TITRES).indexOf(id); return i < 0 ? 1e3 : i; };
  return groupes.sort((a, b) => rang(a.id) - rang(b.id));
}

// Les valeurs de tous les réglages, à cet instant : { REGLAGES_X: { cle: v } }.
export function instantane(groupes) {
  return Object.fromEntries(groupes.map((g) => [g.id, Object.fromEntries(g.cles.map((k) => [k, g.R[k].v]))]));
}
// Une valeur ramenée à ce que le réglage accepte (dans ses bornes, ou l'un de ses choix) ; undefined si elle n'a pas de sens.
export function borner(r, v) {
  if (Array.isArray(r.choix)) return r.choix.includes(v) ? v : undefined;
  const n = Number(v);
  if (v === null || v === "" || !Number.isFinite(n)) return undefined;
  return Math.max(r.min, Math.min(r.max, n));
}
// Deux valeurs sont les mêmes à un millième de pas près (les curseurs rendent leurs nombres en texte).
export const memes = (r, a, b) => (Array.isArray(r.choix) || typeof a !== "number" || typeof b !== "number" ? a === b : Math.abs(a - b) <= (r.pas || 1e-3) * 1e-3);

// Ce qui s'écarte du préréglage de l'équipe (defauts, un instantané) : seulement les valeurs changées.
export function ecarts(groupes, defauts) {
  const sortie = {};
  for (const g of groupes) {
    for (const k of g.cles) {
      const d = defauts[g.id]?.[k];
      if (d !== undefined && !memes(g.R[k], g.R[k].v, d)) (sortie[g.id] ??= {})[k] = g.R[k].v;
    }
  }
  return sortie;
}
// Poser des valeurs ({ REGLAGES_X: { cle: v } }) : on ignore ce qu'on ne connaît pas, on borne le reste. Rend le nombre de valeurs posées.
export function appliquer(groupes, valeurs) {
  let n = 0;
  for (const g of groupes) {
    const vg = valeurs?.[g.id];
    if (!vg || typeof vg !== "object") continue;
    for (const k of g.cles) {
      if (!(k in vg)) continue;
      const v = borner(g.R[k], vg[k]);
      if (v === undefined) continue;
      g.R[k].v = v;
      n += 1;
    }
  }
  return n;
}
// Revenir au préréglage de l'équipe : tout, ou un groupe (id), ou un réglage (id, cle).
export function remettre(groupes, defauts, id = null, cle = null) {
  for (const g of groupes) {
    if (id && g.id !== id) continue;
    for (const k of g.cles) if ((!cle || k === cle) && defauts[g.id]?.[k] !== undefined) g.R[k].v = defauts[g.id][k];
  }
}

/* Le texte qu'on copie : le JSON des seules valeurs changées, avec ce qu'on regardait (la vue, le style, l'heure…) pour qu'on sache où les
   juger. On relit aussi un texte collé tel quel dans un message (on prend du premier « { » au dernier « } »), ou les seules valeurs. */
export function texteDe(valeurs, contexte = null) {
  return JSON.stringify({ armadillo3d: "réglages fins", ...(contexte ? { contexte } : {}), reglages: valeurs }, null, 2);
}
export function lireTexte(texte) {
  const s = String(texte || ""), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let o;
  try { o = JSON.parse(s.slice(a, b + 1)); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  if (o.reglages && typeof o.reglages === "object") return o.reglages;
  return Object.keys(o).some((k) => /^REGLAGES_/.test(k)) ? o : null;
}

/* Les préréglages nommés : chacun part de celui de l'équipe et change quelques curseurs d'un coup (v : les écarts). Le premier est le défaut.
   - L'équipe : les choix d'aujourd'hui, tels quels.
   - Net : l'air s'éclaircit (moins de brume, moins de poussière dans les rayons, le lointain moins voilé), l'encre est plus franche et plus fine,
     l'image plus piquée : la ville se lit comme une planche bien imprimée.
   - Cinéma : plus d'air et de lumière (les rayons dans la poussière, la brume, le halo), un peu plus de contraste et de vignette, le lointain qui
     bleuit plus tôt : un plan de western au soleil bas.
   - Économie : les effets les plus chers pour la carte graphique coupés (l'ombre des recoins, la lumière renvoyée, les reflets, les rayons et le
     halo des lampes) : quatre à cinq passes de moins par image, l'encre et les couleurs gardées ; et l'image calculée aux trois quarts de la
     définition de l'écran (un peu moins de six pixels sur dix), reconstruite à la définition de l'écran par le TAA (rendu.js, « definition »). */
export const PRESETS = {
  equipe: { nom: "L'équipe (par défaut)", resume: "Les choix d'aujourd'hui, tels quels : c'est le point de départ de tous les curseurs.", v: {} },
  net: {
    nom: "Net",
    resume: "L'air s'éclaircit (trois fois moins de brume et de poussière dans les rayons, le lointain moins voilé), l'encre plus franche et plus fine, l'image plus piquée.",
    v: {
      REGLAGES_RENDU: { brume: 0.35, vol: 0.35, encre: 1.2, largeur: 0.85, nettete: 1.8, bloom: 0.6 },
      REGLAGES_HORIZON: { plafond: 0.6, debut: 1400 },
    },
  },
  cinema: {
    nom: "Cinéma",
    resume: "Plus d'air : les rayons dans la poussière, la brume, le halo des lumières ; plus de contraste, une vignette, la lumière qui rebondit davantage, et le lointain qui bleuit plus tôt.",
    v: {
      REGLAGES_RENDU: { vol: 2.2, brume: 2, bloom: 1.8, contraste: 1.14, sat: 0.94, vignette: 0.2, gi: 1.3, ao: 1.2 },
      REGLAGES_HORIZON: { debut: 750, plafond: 0.82 },
    },
  },
  economie: {
    nom: "Économie",
    resume: "Pour la carte graphique : sans l'ombre des recoins (AO), la lumière qui rebondit (GI), les reflets (SSR), ni les rayons et le halo des lampes ; l'image calculée aux trois quarts de la définition de l'écran, puis reconstruite. L'encre et les couleurs restent.",
    v: { REGLAGES_RENDU: { ao: 0, gi: 0, reflet: 0, vol: 0, definition: 0.75 } },
  },
};
// Le préréglage dont les écarts sont exactement ceux-là (null : des réglages à soi).
export function presetDe(groupes, defauts, actuels) {
  for (const [id, p] of Object.entries(PRESETS)) {
    const attendu = instantane(groupes);
    remettreDans(attendu, defauts);
    for (const [gid, vg] of Object.entries(p.v)) for (const [k, v] of Object.entries(vg)) if (attendu[gid] && k in attendu[gid]) attendu[gid][k] = v;
    if (groupes.every((g) => g.cles.every((k) => memes(g.R[k], actuels[g.id][k], attendu[g.id][k])))) return id;
  }
  return null;
}
function remettreDans(valeurs, defauts) {
  for (const [gid, vg] of Object.entries(valeurs)) for (const k of Object.keys(vg)) if (defauts[gid]?.[k] !== undefined) vg[k] = defauts[gid][k];
}

// Le nombre affiché, avec autant de décimales que le pas en demande.
export function afficher(r, v) {
  if (Array.isArray(r.choix)) return String(v);
  const d = Math.max(0, Math.min(4, Math.ceil(-Math.log10(r.pas || 0.01) - 1e-9)));
  return Number(v).toFixed(d).replace(".", ",");
}

const CLE_MEMOIRE = "armadillo3d-curseurs", CLE_OUVERTS = "armadillo3d-curseurs-ouverts";
const lireMemoire = (cle) => { try { return JSON.parse(localStorage.getItem(cle) || "null"); } catch { return null; } };
const ecrireMemoire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch {} };

/* Le panneau. extra : des réglages qui ne sont pas dans un module (REGLAGES_VUE, dans main.js). dire(titre, texte) : le bandeau de la page.
   contexte() : ce qu'on regarde, joint à la copie. On prend l'instantané du préréglage de l'équipe avant de reprendre ce que le navigateur a gardé ;
   main.js nous crée donc tôt, avant de construire la ville (certains réglages des routes ne valent qu'au chargement). */
export async function creerCurseurs({ extra = {}, dire = () => {}, contexte = () => null } = {}) {
  const sources = [];
  for (const m of MODULES) { try { sources.push([m, await import(`./${m}.js`)]); } catch (e) { console.warn(`curseurs : ${m}.js`, e); } }
  sources.push(["main", extra]);
  const groupes = collecter(sources);
  const defauts = instantane(groupes);
  const garde = lireMemoire(CLE_MEMOIRE);
  if (garde) appliquer(groupes, garde);
  const ouverts = new Set(lireMemoire(CLE_OUVERTS) || ["REGLAGES_RENDU"]);

  let racine = null, minuterie = 0, tEcrire = 0;
  const lignes = new Map(), tetes = new Map();
  const garder = () => { clearTimeout(tEcrire); tEcrire = setTimeout(() => ecrireMemoire(CLE_MEMOIRE, ecarts(groupes, defauts)), 250); };

  // Montrer les valeurs telles qu'elles sont (un autre réglage, un préréglage du panneau R, peut les avoir changées).
  function rafraichir() {
    if (!racine) return;
    for (const g of groupes) {
      let n = 0;
      for (const k of g.cles) {
        const r = g.R[k], l = lignes.get(r), change = !memes(r, r.v, defauts[g.id][k]);
        if (change) n += 1;
        if (!l) continue;
        l.ligne.classList.toggle("change", change);
        if (document.activeElement !== l.entree && String(l.entree.value) !== String(r.v)) l.entree.value = r.v;
        l.valeur.textContent = afficher(r, r.v);
      }
      const t = tetes.get(g.id);
      t.nb.textContent = n ? `${n} changé${n > 1 ? "s" : ""}` : "";
      t.section.classList.toggle("change", n > 0);
    }
    const p = presetDe(groupes, defauts, instantane(groupes));
    for (const b of racine.querySelectorAll(".presets button")) b.classList.toggle("choisi", b.dataset.id === p);
    montrerPreset(p);
  }
  function changer() { garder(); rafraichir(); }

  let resumePreset = null;
  function montrerPreset(id) {
    if (!resumePreset) return;
    const p = PRESETS[id];
    resumePreset.textContent = p ? p.resume : "Vos réglages : ils s'écartent du préréglage de l'équipe (les points jaunes).";
  }
  function choisirPreset(id) {
    const p = PRESETS[id];
    if (!p) return;
    remettre(groupes, defauts);
    appliquer(groupes, p.v);
    changer();
    dire(`Réglages fins : ${p.nom}`, p.resume);
  }

  async function copier() {
    const texte = texteDe(ecarts(groupes, defauts), contexte());
    let ok = false;
    try { await navigator.clipboard.writeText(texte); ok = true; } catch {}
    if (!ok) {
      // Sans le presse-papiers (une page dans un cadre, un navigateur prudent) : le texte, tout sélectionné, à copier soi-même.
      zone.hidden = false;
      zone.querySelector("textarea").value = texte;
      zone.querySelector("textarea").select();
      try { ok = document.execCommand("copy"); } catch {}
    }
    const n = Object.values(ecarts(groupes, defauts)).reduce((s, g) => s + Object.keys(g).length, 0);
    dire(ok ? "Réglages copiés" : "Réglages prêts à copier", `${n} valeur${n > 1 ? "s" : ""} changée${n > 1 ? "s" : ""}${ok ? " dans le presse-papiers : collez-les dans un message à l'équipe." : " : copiez le texte du panneau (Ctrl+C)."}`);
  }
  let zone = null;
  async function ouvrirColler() {
    zone.hidden = false;
    const t = zone.querySelector("textarea");
    t.value = "";
    try { t.value = await navigator.clipboard.readText(); } catch {}
    t.focus();
    t.select();
  }
  function collerTexte(texte) {
    const valeurs = lireTexte(texte);
    if (!valeurs) { dire("Rien à coller", "Le texte n'est pas un JSON de réglages (celui que donne « Copier mes réglages »)."); return 0; }
    remettre(groupes, defauts);
    const n = appliquer(groupes, valeurs);
    changer();
    dire("Réglages collés", `${n} valeur${n > 1 ? "s" : ""} appliquée${n > 1 ? "s" : ""} ; le reste revient au préréglage de l'équipe.`);
    return n;
  }

  const el = (tag, cls, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte !== undefined) e.textContent = texte; return e; };
  function bouton(texte, quoi, cls = "") { const b = el("button", cls, texte); b.type = "button"; b.addEventListener("click", (e) => { e.stopPropagation(); quoi(); b.blur(); }); return b; }

  function construire() {
    racine = el("aside", "curseurs");
    racine.id = "curseurs";
    const tete = el("div", "tete");
    tete.append(el("strong", "", "Réglages fins"), bouton("×", () => fermer(), "fermer"));
    racine.append(tete, el("p", "aide-curseurs", "K ouvre et ferme ce panneau. Tout change en direct ; un point jaune : ce qui n'est plus au préréglage de l'équipe. Double-clic sur un curseur, ou ↺ : il y revient."));

    const presets = el("div", "presets");
    for (const [id, p] of Object.entries(PRESETS)) { const b = bouton(p.nom, () => choisirPreset(id)); b.dataset.id = id; presets.append(b); }
    resumePreset = el("p", "resume-preset");
    racine.append(el("h3", "", "Préréglages"), presets, resumePreset);

    const actions = el("div", "actions");
    actions.append(bouton("Tout remettre", () => { remettre(groupes, defauts); changer(); dire("Réglages fins", "Tout revient au préréglage de l'équipe."); }), bouton("Copier mes réglages", copier, "fort"), bouton("Coller des réglages", ouvrirColler));
    zone = el("div", "coller");
    zone.hidden = true;
    const ta = el("textarea");
    ta.rows = 5;
    ta.placeholder = "Collez ici le JSON de « Copier mes réglages » (Ctrl+V), puis « Appliquer ».";
    ta.spellcheck = false;
    const za = el("div", "actions");
    za.append(bouton("Appliquer", () => { if (collerTexte(ta.value)) zone.hidden = true; }, "fort"), bouton("Fermer", () => { zone.hidden = true; }));
    zone.append(ta, za);
    racine.append(actions, zone);

    for (const g of groupes) {
      const section = el("section", "groupe");
      section.classList.toggle("ouvert", ouverts.has(g.id));
      const h = el("div", "titre");
      const fl = el("button", "plier");
      fl.type = "button";
      fl.append(el("span", "fleche", "▸"), el("span", "", g.titre));
      const nb = el("span", "nb");
      fl.append(nb);
      fl.addEventListener("click", () => {
        section.classList.toggle("ouvert");
        if (section.classList.contains("ouvert")) ouverts.add(g.id); else ouverts.delete(g.id);
        ecrireMemoire(CLE_OUVERTS, [...ouverts]);
        fl.blur();
      });
      h.append(fl, bouton("remettre", () => { remettre(groupes, defauts, g.id); changer(); }, "remettre-groupe"));
      const corps = el("div", "lignes");
      for (const k of g.cles) corps.append(ligneDe(g, k));
      section.append(h, corps);
      racine.append(section);
      tetes.set(g.id, { section, nb });
    }
    // Les touches tapées dans le panneau y restent : une flèche sur un curseur ne fait pas marcher le perso, une lettre dans la zone à coller ne
    // change pas la vue. K et Échap, hors de la zone de texte, le ferment.
    const garderTouches = (e) => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement)) return;
      if (e.type === "keydown" && t.tagName !== "TEXTAREA" && (e.key === "k" || e.key === "K" || e.key === "Escape")) return;
      e.stopPropagation();
    };
    racine.addEventListener("keydown", garderTouches);
    racine.addEventListener("keyup", garderTouches);
    document.body.append(racine);
  }

  function ligneDe(g, k) {
    const r = g.R[k];
    const ligne = el("div", "ligne");
    const haut = el("div", "haut");
    const nom = el("span", "nom", r.nom.replace(/\s*\(au chargement\)|, au chargement/i, ""));
    const valeur = el("output", "valeur");
    const un = bouton("↺", () => { remettre(groupes, defauts, g.id, k); changer(); }, "un");
    un.title = `Revenir au préréglage de l'équipe (${afficher(r, defauts[g.id][k])})`;
    haut.append(el("span", "point"), nom, valeur, un);
    let entree;
    if (Array.isArray(r.choix)) {
      entree = el("select");
      for (const c of r.choix) { const o = el("option", "", c); o.value = c; entree.append(o); }
      entree.addEventListener("change", () => { r.v = borner(r, entree.value) ?? r.v; changer(); entree.blur(); });
    } else {
      entree = el("input");
      Object.assign(entree, { type: "range", min: r.min, max: r.max, step: r.pas || "any" });
      entree.addEventListener("input", () => { const v = borner(r, entree.value); if (v !== undefined) r.v = v; changer(); });
      // Le curseur lâché, le clavier revient au jeu.
      entree.addEventListener("change", () => entree.blur());
    }
    entree.value = r.v;
    entree.setAttribute("aria-label", r.nom);
    entree.addEventListener("dblclick", () => { remettre(groupes, defauts, g.id, k); changer(); entree.blur(); });
    ligne.append(haut, entree);
    if (auChargement(r)) ligne.append(el("small", "charge", "au prochain chargement"));
    lignes.set(r, { ligne, entree, valeur });
    return ligne;
  }

  function ouvrir() {
    if (!racine) construire();
    racine.classList.add("ouvert");
    rafraichir();
    // Ouvert, on suit ce que d'autres changent (deux fois par seconde) ; fermé, plus rien ne tourne.
    clearInterval(minuterie);
    minuterie = setInterval(rafraichir, 500);
  }
  function fermer() {
    if (!racine) return;
    racine.classList.remove("ouvert");
    clearInterval(minuterie);
    minuterie = 0;
  }
  const ouvert = () => Boolean(racine?.classList.contains("ouvert"));
  return {
    groupes, defauts, PRESETS,
    get ouvert() { return ouvert(); },
    ouvrir, fermer,
    basculer() { if (ouvert()) fermer(); else ouvrir(); },
    // Reprendre ce que le navigateur a gardé (après que main.js a posé ses propres choix, les portes par exemple).
    reprendre() { const g = lireMemoire(CLE_MEMOIRE); if (g) appliquer(groupes, g); },
    choisirPreset,
    ecarts: () => ecarts(groupes, defauts),
    texte: () => texteDe(ecarts(groupes, defauts), contexte()),
    coller: collerTexte,
    remettre: (id, cle) => { remettre(groupes, defauts, id, cle); changer(); },
  };
}
