/* Carnet personnel. Seuls les jalons passent par la sauvegarde du compte. */
(() => {
  "use strict";

  const KEY = "monde-carnet-exploration-v1:";
  const BADGES = [
    { id: "piano", title: "Premier accord", note: "Jouer une note au Studio.", test: s => s.piano },
    { id: "melodie", title: "Mozart du bled", note: "Jouer une phrase de six notes au Studio.", test: s => s.secrets?.melodie },
    { id: "habitue", title: "Encore toi ?", note: "Saluer la grenouille de Kafville trois fois.", test: s => s.secrets?.grenouille>=3 },
    { id: "vendeur", title: "Employé du mois", note: "Faire rouler les fruits trois fois au supermarché.", test: s => s.secrets?.primeurs>=3 },
    { id: "retard", title: "Correspondance ratée", note: "Arriver juste après la fermeture des portes à la gare.", test:s=>s.secrets?.retard },
    { id: "dernier", title: "Dernier client", note: "Rester jusqu’à la fin de la fête du Kafé.", test:s=>s.secrets?.fermeture },
    { id: "paire", title: "Comme les deux pieds", note: "Réunir la paire de chaussettes de Kafville.", test:s=>s.secrets?.paire },
    { id: "photographe", title: "Reporter de la Kommu", note: "Réaliser le grand reportage du trophée.", test:s=>s.secrets?.reportage },
    { id: "minuit", title: "Oiseau de nuit", note: "Visiter les Toits à minuit.", test: s => s.minuit },
    { id: "plouf", title: "Comme un poisson", note: "Nager à la plage et à l’oasis.", test: s => s.plage && s.oasis },
    { id: "or", title: "Le contribuable", note: "Trouver le Koffre du Bon Roi.", test: s => s.places.some(p => p.id === "coffre") },
    { id: "soleil", title: "Il est où le soleil ?", note: "Assister au matin depuis le sommet.", test: s => s.secrets?.sunrise },
    { id: "visiteur-de-noel", title: "Invité du sapin", note: "Passer au chalet pendant les fêtes.", test: s => s.secrets?.noel },
    { id: "chut", title: "Chut, la chouette dort", note: "Rester immobile près du vieux tronc.", test: s => s.secrets?.owlQuiet },
    { id: "premiers-pas", title: "Flâneur", note: "Découvrir un premier lieu.", test: (s) => s.places.length >= 1 },
    { id: "curieux", title: "Curieux", note: "Explorer trois lieux différents.", test: (s) => s.places.length >= 3 },
    { id: "grand-tour", title: "Touriste professionnel", note: "Découvrir les cinq régions du Kafmonde.", test: (s) => Object.keys(REGIONS).every((region) => (REGIONS[region] || []).some((id) => (s.visits || {})[id])) },
    { id: "promeneur", title: "Promeneur", note: "Faire 2 000 pas dans le monde.", test: (s) => s.distance >= 2000 },
    { id: "habitant", title: "Du coin", note: "Passer dix minutes dans un même lieu.", test: (s) => s.longStay >= 600 },
    { id: "encore-toi", title: "Un visage familier", note: "Revenir trois fois dans un refuge animalier.", test: (s) => BESTIARY.some(entry => s.bestiary?.includes(entry.id) && s.visits?.[entry.map] >= 3) },
    { id: "menagerie", title: "Petit naturaliste", note: "Rencontrer toutes les créatures du carnet.", test: (s) => (s.bestiary || []).length >= BESTIARY.length },
    { id: "bien-emmitoufle", title: "Frileux mais prévoyant", note: "Porter une tenue d’hiver complète au sommet.", test: s => s.secrets?.tenueSommet },
    { id: "vacances-en-doudoune", title: "Vacances en doudoune", note: "Se baigner avec une tenue d’hiver au bord de la plage.", test: s => s.secrets?.tenuePlage },
    { id: "sav", title: "Service après-vente", note: "Actionner deux installations différentes du Koffre avec ↓.", test: s => new Set(s.machines || []).size >= 2 },
    { id: "inspecteur-royal", title: "Inspecteur royal", note: "Essayer trois installations différentes du Koffre.", test: s => (s.machines || []).length >= 3 },
    { id: "comptable-du-roi", title: "Comptable du roi", note: "Inspecter cinq installations du Koffre.", test: s => (s.machines || []).length >= 5 },
    { id: "guirlande", title: "Allumeur de guirlandes", note: "Accrocher sept décorations différentes au sapin.", test: s => (s.winterCount||0) >= 7 },
    { id: "reveillon", title: "Étoile du réveillon", note: "Réunir les 34 décorations du Kafmonde.", test: s => s.winterCount >= 34 },
  ];
  // Indices sans divulguer le titre. La solution reste au choix du joueur.
  const CLUES = {
    piano:["studio","Une seule touche suffit à réveiller la cabine."],
    melodie:["studio","Au piano, six notes, un peu de rythme et au moins trois touches différentes."],
    habitue:["kafville","La grenouille te reconnaîtra au troisième bonjour."],
    vendeur:["supermarche","Au rayon des fruits, jamais deux sans trois."],
    retard:["gare","Certains billets se gagnent quand les portes viennent de se fermer."],
    dernier:["kafe","Reste pour la dernière note du spectacle."],
    paire:["toits","La lessive a pris le vent. Regarde sur les Toits."],
    photographe:["","Trois lieux, trois clichés. Cherche le trophée du grand reportage."],
    minuit:["toits","Quand l’horloge revient à zéro, prends de la hauteur."],
    plouf:["plage","Commence dans l’eau salée et finis entre les palmiers."],
    or:["coffre","Derrière les barreaux, une fortune t’attend."],
    soleil:["sommet","Il faut se lever tôt pour être le premier au-dessus des nuages."],
    "visiteur-de-noel":["chalet","En décembre, viens te réchauffer près du feu."],
    chut:["foret","Près du vieux tronc, ne bouge plus. Compte jusqu’à cinq."],
    "premiers-pas":["kafville","Chaque grand voyage commence par une escale."],
    curieux:["","Trois décors différents pour un même voyageur."],
    "grand-tour":["","Ville, nature, montagne, maison et fête. Quelle région te manque ?"],
    promeneur:["","La marche compte. Regarde le compteur de pas dans le journal."],
    habitant:["","Une dizaine de minutes sans changer de paysage."],
    "encore-toi":["foret","Les habitués reviennent voir la même créature."],
    menagerie:["","Feuillette le bestiaire et cherche les silhouettes manquantes."],
    "bien-emmitoufle":["sommet","Bonnet, écharpe et manteau. Es-tu prêt pour le sommet ?"],
    "vacances-en-doudoune":["plage","Oublie de retirer ta tenue d’hiver avant de plonger."],
    sav:["coffre","Une visite technique commence par deux mécanismes."],
    "inspecteur-royal":["coffre","Trois installations à essayer sous les yeux du roi."],
    "comptable-du-roi":["coffre","Continue ton inspection au-delà de la quatrième machine."],
    guirlande:["","Une semaine de décembre, une décoration par jour. Tu peux aussi toutes les trouver ce soir."],
    reveillon:["","La dernière boule du sapin cache une distinction."],
  };
  const REGIONS = {
    ville: ["kafville", "gare", "armaville", "armagare"],
    nature: ["foret", "plage", "oasis", "erg", "sahara"],
    montagne: ["pistes", "piste", "station", "sommet", "lac", "chalet"],
    maison: ["kafkanap", "kafkuisine", "kafsetup", "appartakaf"],
    fete: ["boite", "vieilleboite", "kafe", "studio"],
  };
  const BESTIARY = [
    { id: "chouette", name: "La chouette du vieux tronc", map: "foret", icon: "🦉", hint: "Près du grand arbre, ouvre l’œil et avance doucement.", seen: (b) => Math.hypot(b.x - 867, b.y - 370) < 145 },
    { id: "poissons-oasis", name: "Les poissons du bassin", map: "oasis", icon: "🐟", hint: "Une petite nage dans le bassin de l’oasis.", seen: (b) => b.swim && b.x > 430 && b.x < 970 && b.y > 500 },
    { id: "tortue", name: "La tortue de la plage", map: "plage", icon: "🐢", hint: "Nager au large, là où le fond devient bleu.", seen: (b) => b.swim && b.x > 570 && b.y > 555 },
    { id: "fennec", name: "Le fennec timide", map: "erg", icon: "🦊", hint: "Près du rocher bas, la patience paie.", seen: (b) => b.x < 190 && b.y > 450 && b.y < 555 },
    { id: "luciole", name: "Les lucioles de la forêt", map: "foret", icon: "✨", hint: "Revenir dans la forêt quand la nuit tombe.", seen: (b, hour) => hour >= 20 || hour < 6 },
  ];
  const SOUVENIRS = [
    { id: "kafville", title: "Premier pas", icon: "🏘️", color: "#ffd23e", text: "La grande rue s’ouvre devant toi." },
    { id: "foret", title: "Sous les branches", icon: "🌲", color: "#71d69b", text: "Un coin tranquille, plein de petits yeux." },
    { id: "plage", title: "Les pieds dans l’eau", icon: "🌊", color: "#62d9ff", text: "Le bruit des vagues, et le temps qui ralentit." },
    { id: "oasis", title: "Pause à l’ombre", icon: "🌴", color: "#8ee28e", text: "Un bassin frais au milieu du sable." },
    { id: "erg", title: "Le désert doré", icon: "🌵", color: "#f4b76f", text: "Le vent efface les traces derrière toi." },
    { id: "studio", title: "Dans le rythme", icon: "🎹", color: "#d2a7ff", text: "Une note suffit pour réveiller la pièce." },
    { id: "coffre", title: "La salle du trésor", icon: "👑", color: "#ffd23e", text: "Le Bon Roi n’a pas tout caché." },
    { id: "sommet", title: "Tout en haut", icon: "❄️", color: "#a9d8ff", text: "L’air est frais, la vue est immense." },
  ];
  const fresh = () => ({ places: [], visits: {}, bestiary: [], secrets: {}, machines: [], journal: [], characters: [], objects: [], anecdotes: [], seasons: {}, stats: { swim: 0, night: 0 }, distance: 0, longStay: 0, titles: [], current: "", stay: 0, owlStill: 0, x: null, y: null });
  let account = "";
  let state = fresh();
  let dirty = false;
  let pendingPiano = false;
  const phrase=[];
  let lastDown = false;
  let lastSavedAt = -Infinity;
  let panel;
  let drawTree;
  let drawMail;
  let newMail=false;
  function mailNotice(on){
    newMail=on;
    const book=document.querySelector("#kmBook");
    if(!book)return;
    book.classList.toggle("wc-new-mail",on);
    book.title=on?"Courrier reçu · Ouvrir mes souvenirs":"Carnet d’exploration";
    book.setAttribute("aria-label",book.title);
  }
  let backdrop;

  function load(accountId) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY + accountId) || "null");
      if (saved && Array.isArray(saved.places) && Array.isArray(saved.titles)) {
        const state = { ...fresh(), ...saved, current: "", stay: 0, x: null, y: null };
        state.visits = saved.visits && typeof saved.visits === "object" ? saved.visits : {};
        state.bestiary = Array.isArray(saved.bestiary) ? saved.bestiary : [];
        state.machines = Array.isArray(saved.machines) ? saved.machines : [];
        state.post = Array.isArray(saved.post) ? [...new Set(saved.post.filter(i=>Number.isInteger(i)&&i>=0&&i<12))] : [];
        state.secrets = saved.secrets && typeof saved.secrets === "object" ? saved.secrets : {};
        for (const key of ["journal", "characters", "objects", "anecdotes"]) state[key] = Array.isArray(saved[key]) ? saved[key] : [];
        state.seasons = saved.seasons && typeof saved.seasons === "object" ? saved.seasons : {};
        state.stats = { ...fresh().stats, ...(saved.stats || {}) };
        return state;
      }
    } catch {}
    return fresh();
  }
  function save(force = false, now = 0) {
    if (!account || !dirty || (!force && now - lastSavedAt < 15)) return;
    try { localStorage.setItem(KEY + account, JSON.stringify(state)); dirty = false; lastSavedAt = now; } catch {}
  }
  function log(type, data, now = 0) {
    const entry = { type, at: Math.max(0, Number(now) || 0), ...data };
    state.journal.push(entry);
    if (state.journal.length > 240) state.journal.splice(0, state.journal.length - 240);
    dirty = true;
    return entry;
  }
  const currentSeason = () => String(window.WorldFete?.season?.() || "normal");
  const recordTime = () => Number(window.KafAgenda?.now?.()) || Date.now() / 1000;
  function regionFor(mapId) {
    if(window.KafBobines)return window.KafBobines.region(mapId)||"autres";
    if(["trone","coffre","plateau","oubliettes","egouts"].includes(mapId))return "palais";
    if(["armaville","armadillo","armagare","saloon","sherif"].includes(mapId))return "ouest";
    if(["toits","supermarche"].includes(mapId))return "ville";
    if(mapId==="qg")return "nature";
    if(mapId==="telesiege")return "montagne";
    return Object.entries(REGIONS).find(([, ids]) => ids.includes(mapId))?.[0] || "autres";
  }
  const REGION_NAMES = { ville: "Kafville", palais: "Palais", ouest: "Armadillo", nature: "Nature", montagne: "Montagne", maison: "Maisons", fete: "Sorties", autres: "Autres lieux" };
  let selectedSceneRegion = "";
  function safe(value) {
    const node = document.createElement("span");
    node.textContent = String(value ?? "");
    return node.innerHTML.replaceAll('"',"&quot;");
  }
  function addPage(key, number, title, intro) {
    const section = document.createElement("section");
    section.dataset.page = key;
    section.hidden = true;
    const heading = document.createElement("div");
    heading.className = "wc-page-heading";
    const small = document.createElement("small"), name = document.createElement("h3"), note = document.createElement("p");
    small.textContent = number; name.textContent = title; note.className = "wc-intro"; note.textContent = intro;
    heading.append(small, name, note);
    section.append(heading);
    panel.querySelector(".wc-pages").append(section);
    return section;
  }
  function currentMapId() {
    return window.KafAgenda?.here?.() || window.KafRecits?.status?.()?.id || "";
  }
  function formatMoment(value) {
    if (!Number.isFinite(Number(value)) || Number(value) <= 0) return "Date non enregistrée";
    return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(Number(value) * 1000));
  }
  function appendEmpty(container, text) {
    const empty = document.createElement("p");
    empty.className = "wc-empty";
    empty.textContent = text;
    container.append(empty);
  }
  function renderScenes() {
    const root = panel?.querySelector(".wc-scenes");
    if (!root) return;
    const scripts = (window.KafRecits?.list?.() || []).filter(item => item && item.id && item.title);
    const regions = [...new Set(scripts.map(item => regionFor(String(item.id))))];
    if (!selectedSceneRegion || !regions.includes(selectedSceneRegion)) selectedSceneRegion = regions.includes(regionFor(currentMapId())) ? regionFor(currentMapId()) : regions[0] || "";
    const filters = panel.querySelector(".wc-scene-regions");
    filters.replaceChildren(...regions.map(region => {
      const button = document.createElement("button");
      button.type = "button"; button.className = "wc-scene-filter";
      button.textContent = REGION_NAMES[region] || REGION_NAMES.autres;
      button.setAttribute("aria-pressed", String(region === selectedSceneRegion));
      button.addEventListener("click", () => { selectedSceneRegion = region; renderScenes(); });
      return button;
    }));
    const currentSeason = window.WorldFete?.season?.() === "noel" ? "noel" : "normal";
    const progress = scripts.reduce((total, item) => total + ((Number(item.mask) || 0) & 15).toString(2).replaceAll("0", "").length, 0);
    const total = scripts.length * 4;
    panel.querySelector(".wc-scene-count").textContent = `${progress} / ${total} défis réussis · ${scripts.filter(r=>r.mask&12).length} / ${scripts.length} décorations de Noël`;
    window.KafBobines?.render(filters,scripts,currentSeason==="noel",selectedSceneRegion,currentMapId());
    const visible = scripts.filter(item => regionFor(String(item.id)) === selectedSceneRegion).sort((a,b)=>Number(b.id===currentMapId())-Number(a.id===currentMapId()));
    const cards = visible.map(item => {
      const id = String(item.id), mask = Number(item.mask) || 0;
      const mapName = window.WorldMaps?.[id]?.name || id;
      const variant = (label, bit, text) => `<li class="${mask & bit ? "is-done" : ""}"><span aria-hidden="true">${mask & bit ? "✓" : "○"}</span><b>${label}</b><small>${safe(text || "À découvrir")}</small></li>`;
      const selectedClass = currentSeason === "normal" ? "wc-scene-classic" : "wc-scene-holiday";
      return `<article class="wc-scene-card ${selectedClass}"><header><span class="wc-scene-icon" aria-hidden="true">${currentSeason === "noel" ? "❄️" : "🎬"}</span><div><h4>${safe(item.title)}</h4><small>${safe(mapName)} · ${safe(REGION_NAMES[regionFor(id)] || "Autres lieux")}</small></div><button type="button" class="wc-destination" data-destination="${safe(id)}">${id===currentMapId()?"Sur place":"Itinéraire ↗"}</button></header><div class="wc-scene-modes"><section><h5>☀️ Monde habituel</h5><ul>${variant("Solo", 1, item.solo)}${variant("À deux", 2, item.duo)}</ul></section><section><h5>🎄 Édition de Noël</h5><ul>${variant("Solo", 4, item.solo)}${variant("À deux", 8, item.duo)}</ul></section></div><aside class="wc-bauble">${mask&12?"✦ "+safe(item.ornament):"Décoration surprise · joue cette scène à Noël"}</aside></article>`;
    });
    root.replaceChildren();
    if (!scripts.length) appendEmpty(root, "Les petites scènes de ce monde apparaîtront ici quand elles seront disponibles.");
    else if (!cards.length) appendEmpty(root, "Aucune scène dans cette région pour le moment.");
    else root.innerHTML = cards.join("");
  }
  function unlockBadges() {
    let changed = false;
    for (const badge of BADGES) if (!state.titles.includes(badge.id) && badge.test(state)) {
      state.titles.push(badge.id);
      changed = true;
    }
    return changed;
  }
  function renderTitles(){
    const list=panel.querySelector(".wc-titles");
    const worn=window.WorldStatus?.title?.()||"";
    list.replaceChildren();
    for(const badge of BADGES){
      if(!state.titles.includes(badge.id))continue;
      const active=badge.title===worn;
      const b=document.createElement("button");
      b.type="button";b.dataset.badge=badge.id;
      b.textContent=active?"Retirer · "+badge.title:"✦ "+badge.title;
      b.title=badge.note;
      b.setAttribute("aria-pressed",String(active));
      b.onclick=()=>{
        if(!window.WorldStatus?.wearTitle?.(active?"":badge.title))return;
        renderTitles();
        list.querySelector('[data-badge="'+badge.id+'"]')?.focus({preventScroll:true});
      };
      list.append(b);
    }
    list.parentElement.hidden=!list.children.length;
  }
  function render() {
    if (!panel) return;
    const unlocked = new Set(state.titles);
    const beastSet = new Set(state.bestiary || []);
    const count = (value) => Number(value || 0).toLocaleString("fr-FR");
    panel.querySelector(".wc-count").textContent = `${state.places.length} lieu${state.places.length>1?"x":""} · ${state.titles.length} titre${state.titles.length>1?"s":""} · ${beastSet.size}/${BESTIARY.length} rencontres`;
    panel.querySelector(".wc-journal").innerHTML = (state.journal || []).slice(-24).reverse().map(entry => {
      const labels = { visit: "Escale", creature: "Rencontre", secret: "Secret", anecdote: "Anecdote", character: "Personnage", object: "Objet" };
      const title = entry.name || entry.title || entry.mapId || "Une trace de ton voyage";
      const place = window.WorldMaps?.[entry.mapId]?.name || entry.mapId || "Kafmonde";
      return `<li><span class="wc-mark">${entry.type === "visit" ? "⌂" : entry.type === "creature" ? "🐾" : "✦"}</span><span><b>${safe(labels[entry.type] || "Souvenir")} · ${safe(title)}</b><small>${safe(place)} · ${safe(formatMoment(entry.at))}${entry.season === "noel" ? " · Noël" : ""}</small></span></li>`;
    }).join("") || "";
    if (!state.journal.length) appendEmpty(panel.querySelector(".wc-journal"), "Tes prochaines découvertes écriront les premières lignes.");
    panel.querySelector(".wc-characters").innerHTML = (state.characters || []).slice(-12).reverse().map(entry => `<li><span class="wc-mark">☺</span><span><b>${safe(entry.name)}</b><small>${safe(window.WorldMaps?.[entry.mapId]?.name || entry.mapId)} · ${safe(formatMoment(entry.at))}</small></span></li>`).join("") || "";
    if (!state.characters.length) appendEmpty(panel.querySelector(".wc-characters"), "Les habitants que tu croises apparaîtront ici.");
    panel.querySelector(".wc-objects").innerHTML = (state.objects || []).slice(-12).reverse().map(entry => `<li><span class="wc-mark">✧</span><span><b>${safe(entry.name)}</b><small>${safe(entry.anecdote || window.WorldMaps?.[entry.mapId]?.name || entry.mapId)} · ${safe(formatMoment(entry.at))}</small></span></li>`).join("") || "";
    if (!state.objects.length) appendEmpty(panel.querySelector(".wc-objects"), "Les objets insolites découverts s’ajouteront à cette collection.");
    panel.querySelector(".wc-season-note").textContent = (state.seasons?.noel?.length || 0) ? `Noël : ${state.seasons.noel.length} lieu${state.seasons.noel.length > 1 ? "x" : ""} exploré${state.seasons.noel.length > 1 ? "s" : ""}.` : "Les pages de Noël se rempliront lors de tes promenades pendant les fêtes.";
    const progress = panel.querySelector(".wc-progress");
    const maps=Object.values(window.WorldMaps).filter(map=>map?.id&&map.name);
    const places=maps.filter(map=>state.visits[map.id]).length;
    const percent = Math.round(Math.min(1, (places + state.titles.length + beastSet.size) / (maps.length + BADGES.length + BESTIARY.length)) * 100);
    progress.style.setProperty("--progress", `${percent}%`);
    progress.querySelector("b").textContent = `${percent}%`;
    progress.querySelector("small").textContent = places+" / "+maps.length+" lieux visités";
    const totalVisits = Object.values(state.visits || {}).reduce((sum, value) => sum + Number(value || 0), 0);
    panel.querySelector(".wc-regions").replaceChildren(...Object.entries(REGIONS).map(([region,ids])=>{
      const item=document.createElement("span");
      item.textContent=({ville:"Villes",nature:"Nature",montagne:"Montagne",maison:"Maisons",fete:"Sorties"})[region];
      item.classList.toggle("is-found",ids.some(id=>state.visits[id]));
      return item;
    }));
    panel.querySelector(".wc-stats").innerHTML = [
      [count(totalVisits), "escales", "🧭"], [count(Math.floor(state.distance)), "pas de balade", "👣"],
      [count(beastSet.size), "rencontres", "🐾"], [count(Math.floor((state.stats?.swim || 0) / 60)), "min dans l’eau", "💧"],
    ].map(([value, label, icon]) => `<article class="wc-stat"><span>${icon}</span><b>${value}</b><small>${label}</small></article>`).join("");
    const earned=BADGES.filter(b=>unlocked.has(b.id));
    panel.querySelector(".wc-list").innerHTML=earned.map(b=>`<li class="is-found"><span class="wc-mark">✦</span><span><b>${safe(b.title)}</b><small>${safe(b.note)}</small></span></li>`).join("");
    const secrets=panel.querySelector(".wc-secret-list");
    const revealed=new Set([...secrets.querySelectorAll("[aria-expanded=true]")].map(b=>b.dataset.clue));
    secrets.replaceChildren();
    const missing=BADGES.filter(b=>!unlocked.has(b.id));
    panel.querySelector(".wc-clue-count").textContent=missing.length?"Pistes à suivre · "+missing.length:"Toutes les distinctions sont réunies !";
    for(const [i,badge] of missing.entries()){
      const [mapId,clue]=CLUES[badge.id];
      const row=document.createElement("li"),label=window.WorldMaps?.[mapId]?.name||"Kafmonde";
      row.innerHTML=`<header><span>${String(i+1).padStart(2,"0")}</span><b>${safe(label)}</b></header><p>${safe(clue)}</p><div><button type="button" class="wc-reveal"></button></div>`;
      const button=row.querySelector("button");
      button.dataset.clue=badge.id;
      const reveal=on=>{
        button.textContent=on?"Revoir l’indice":"Voir la solution";
        button.setAttribute("aria-expanded",String(on));
        row.querySelector("p").textContent=on?badge.note:clue;
      };
      button.onclick=()=>reveal(button.getAttribute("aria-expanded")!=="true");
      reveal(revealed.has(badge.id));
      if(mapId&&mapId!==currentMapId()){
        const route=document.createElement("button");route.type="button";route.dataset.destination=mapId;
        route.textContent="Itinéraire ↗";button.after(route);
      }
      secrets.append(row);
    }
    renderTitles();
    panel.querySelector(".wc-beasts").innerHTML = BESTIARY.map((beast) => {
      const found = beastSet.has(beast.id);
      return `<article class="wc-beast ${found ? "is-found" : "is-hidden"}"><span class="wc-beast-art">${found ? beast.icon : "?"}</span><b>${found ? safe(beast.name) : "Silhouette inconnue"}</b><small>${found ? "Rencontré · " + safe(beast.map) : safe(beast.hint)}</small></article>`;
    }).join("");
    const stamps=maps.map(map=>SOUVENIRS.find(item=>item.id===map.id)||{
      id:map.id,title:map.name,icon:map.indoor?"🗝️":"🧭",color:map.indoor?"#dfa477":"#66c5ab",
      text:(state.visits[map.id]||0)>1?count(state.visits[map.id])+" passages":"Première visite"
    });
    panel.querySelector(".wc-memories").innerHTML = stamps.map((memory) => {
      const place = state.places.find((item) => item.id === memory.id);
      return `<article class="wc-memory ${place ? "is-found" : "is-locked"}" style="--memory:${memory.color}"><span class="wc-memory-art" data-scene="${memory.id}"><i>${place ? memory.icon : "✦"}</i></span><b>${place ? safe(memory.title) : "Souvenir à trouver"}</b><small>${place ? safe(memory.text) : "Explore un nouveau lieu pour révéler cette illustration."}</small></article>`;
    }).join("");
    if(!panel.querySelector('[data-page="scenes"]').hidden)renderScenes();
    drawTree?.(account);
    if(!panel.querySelector('[data-page="souvenirs"]').hidden)drawMail?.(account,state.post);
    panel.querySelector(".wc-places").innerHTML = state.places.map((place) => `<button type="button" class="wc-destination" data-destination="${safe(place.id)}"><span>✦</span>${safe(place.name)}<small>Reprendre la route</small></button>`).join("") || `<p class="wc-empty">Ton premier souvenir attend au bout du chemin.</p>`;
    refreshSave();
    if (!panel.querySelector(".wc-tabs [aria-selected=true]")) selectView("journal");
  }
  function refreshSave(){
    if(!panel)return;
    const status=window.WorldCompte?.bookStatus?.(account)||"local";
    const message={
      local:"Carnet sur cet appareil",
      visit:"Visite hors ligne · découvertes conservées sur ce PC",
      visitError:"Visite hors ligne · sauvegarde indisponible",
      pending:"Découvertes en attente de sauvegarde sur ton compte",
      saved:"Découvertes sauvegardées sur ton compte",
      failed:"Découvertes sur cet appareil · nouvel essai automatique",
    };
    const footer=panel.querySelector("footer");
    footer.textContent=`Record sur place · ${Math.floor(state.longStay/60)} min   ·   ${state.stats?.night||0} visites nocturnes   ·   ${message[status]}`;
    footer.title="Le journal détaillé, les photos, les records et les statistiques précises restent sur cet appareil.";
    if(status.startsWith("visit"))footer.title="Visite hors ligne · les photos, les records et le journal détaillé disparaissent à la fermeture.";
  }
  function selectView(view) {
    if (!panel) return;
    for (const button of panel.querySelectorAll(".wc-tabs button")) {
      const selected = button.dataset.view === view;
      button.setAttribute("aria-selected", selected ? "true" : "false");
    }
    for (const section of panel.querySelectorAll("[data-page]")) section.hidden = section.dataset.page !== view;
    if(view==="scenes")renderScenes();
    if(view==="sapin")drawTree?.(account);
    if(view==="souvenirs"){
      window.KafAlpages?.render(panel.querySelector(".wc-alpine"),account);
      drawMail?.(account,state.post);
      if(newMail)mailNotice(false);
    }
    if(view==="souvenirs"&&drawMail){
      const top=panel.querySelector(".wc-post").getBoundingClientRect().top-panel.getBoundingClientRect().top;
      panel.scrollTop+=top-panel.querySelector(".wc-tabs").offsetHeight-12;
    }else panel.scrollTop=view==="sapin"&&innerHeight<600?panel.querySelector(".wc-cover").offsetHeight:0;
  }
  function ensurePanel() {
    if (panel?.isConnected) return;
    backdrop = document.createElement("button");
    backdrop.type = "button";
    backdrop.className = "wc-backdrop";
    backdrop.setAttribute("aria-label", "Fermer le carnet");
    backdrop.hidden = true;
    backdrop.addEventListener("click", () => { panel.hidden = backdrop.hidden = true; });
    panel = document.createElement("section");
    panel.className = "wc-panel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Carnet d’exploration");
      panel.innerHTML = `<div class="wc-book"><header class="wc-cover"><div class="wc-cover-copy"><small>KAFMONDE · EXPLORATION</small><h2>Mon carnet<br><i>d’aventures</i></h2><p class="wc-count"></p><div class="wc-progress"><span><i></i></span><b>0%</b><small></small></div></div><div class="wc-cover-art" aria-hidden="true"><span>☀</span><i>🏰</i><em>〰〰〰</em></div><button type="button" class="wc-close" aria-label="Fermer le carnet">×</button></header><nav class="wc-tabs" aria-label="Onglets du carnet"><button type="button" data-view="journal" aria-selected="true"><span>01</span>Journal</button><button type="button" data-view="souvenirs"><span>02</span>Souvenirs</button><button type="button" data-view="bestiaire"><span>03</span>Bestiaire</button><button type="button" data-view="secrets"><span>04</span>Secrets</button><button type="button" data-view="scenes"><span>05</span>Scènes</button></nav><div class="wc-spread"><aside class="wc-margin"><span class="wc-stamp">✦</span><p>Chaque détour<br>écrit une page.</p><div class="wc-marginalia">KAFMONDE<br></div></aside><main class="wc-pages"><section data-page="journal"><div class="wc-page-heading"><small>CHAPITRE I · LE CHEMIN</small><h3>Ton voyage</h3><p class="wc-intro">Les traces que tu laisses dans le monde.</p></div><div class="wc-stats"></div><h4>Escales découvertes</h4><div class="wc-places"></div><h4>Badges & petits exploits</h4><ul class="wc-list"></ul><h4>Journal de voyage</h4><ul class="wc-list wc-journal"></ul><h4>Personnages rencontrés</h4><ul class="wc-list wc-characters"></ul><h4>Objets insolites</h4><ul class="wc-list wc-objects"></ul></section><section data-page="bestiaire" hidden><div class="wc-page-heading"><small>CHAPITRE II · LES RENCONTRES</small><h3>Le bestiaire</h3><p class="wc-intro">Prends le temps d’observer les habitants discrets.</p></div><div class="wc-beasts"></div></section><section data-page="secrets" hidden><div class="wc-page-heading"><small>CHAPITRE III · LES MYSTÈRES</small><h3>À mots couverts</h3><p class="wc-intro">Les titres secrets se révèlent au fil de tes habitudes.</p></div><ul class="wc-secret-list"></ul><div class="wc-holiday-note"><span>🎄</span><b>Édition des fêtes</b><small class="wc-season-note"></small><button type="button" data-destination="chalet">Suivre la piste du chalet ↗</button></div></section><section data-page="souvenirs" hidden><div class="wc-page-heading"><small>CHAPITRE IV · CARTES POSTALES</small><h3>Souvenirs</h3><p class="wc-intro">Tes lieux prennent des couleurs à mesure que tu les explores.</p></div><div class="wc-memories"></div></section><section data-page="scenes" hidden><div class="wc-page-heading"><small>CHAPITRE V · PETITES HISTOIRES</small><h3>Scènes du Kafmonde</h3><p class="wc-intro">Gagne un cadre photo par région en jouant une scène solo ou duo dans chaque lieu. À Noël, retrouve les sept bobines sous la neige.</p></div><p class="wc-scene-count"></p><nav class="wc-scene-regions" aria-label="Filtrer les scènes par région"></nav><div class="wc-scenes"></div></section></main></div><footer>Un carnet à toi, sauvegardé sur cet appareil.</footer></div>`;
    const art=panel.querySelector(".wc-cover-art");
    const regionLine=document.createElement("div");regionLine.className="wc-regions";
    drawTree=window.KafSapin?.mount(panel,currentMapId);
    const rack=document.createElement("section");
    rack.className="wc-title-rack";
    rack.innerHTML='<h4>Mes titres</h4><p>Choisis un titre pour l’afficher à la place de ton statut pendant cette session. Retire-le pour retrouver ton texte.</p><div class="wc-titles"></div>';
    panel.querySelector(".wc-secret-list").before(rack);
    const missing=document.createElement("h4");missing.className="wc-clue-count";rack.after(missing);
    panel.querySelector(".wc-stats").after(regionLine);
    const photos=document.createElement("button");
    photos.type="button";photos.className="wc-destination";photos.textContent="Voir mes photos sur cet appareil";
    photos.onclick=()=>{
      panel.hidden=backdrop.hidden=true;
      window.WorldSouvenir.open();
      document.querySelector(".souvenir-gallery-open")?.click();
    };
    panel.querySelector(".wc-memories").before(photos);
    drawMail=window.KafPoste?.mount(panel,currentMapId);
    const prints=document.createElement("section");
    prints.className="wc-alpine";prints.hidden=true;
    panel.querySelector(".wc-memories").before(prints);
    art.innerHTML='<svg viewBox="0 0 220 165" aria-hidden="true"><g stroke="#45273a" stroke-linejoin="round" stroke-width="3"><path d="M5 160Q40 77 103 107Q183 76 220 159Z" fill="#639668"/><path d="M75 132V58H149V132Z" fill="#f7889e"/><path d="M67 59L112 16L157 59Z" fill="#ce365b"/><path d="M89 36L83 11L102 25L111 4L121 23L143 11L134 36Z" fill="#ffd165"/><path d="M43 69H77V130H43ZM146 69H180V130H146Z" fill="#ffd0b6"/><path d="M35 72L59 32L85 72ZM138 72L163 32L187 72Z" fill="#ea4966"/><circle cx="60" cy="33" r="5" fill="#ffe480"/><circle cx="163" cy="33" r="5" fill="#ffe480"/><path d="M93 131V108A18 18 0 0 1 129 108V131Z" fill="#673359"/><path d="M101 131L51 169H145L119 131" fill="#ffda91"/><path d="M55 86H65V101H55ZM157 86H167V101H157Z" fill="#7d4352"/><circle cx="112" cy="74" r="10" fill="#ffe595"/></g></svg>';
    panel.querySelector(".wc-tabs").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-view]");
      if (button) selectView(button.dataset.view);
    });
    panel.addEventListener("click", event => {
      const destination = event.target.closest("[data-destination]");
      if (!destination) return;
      if (typeof window.WorldRoute?.select !== "function") return;
      window.WorldRoute.select(destination.dataset.destination);
      panel.hidden = backdrop.hidden = true;
    });
    panel.querySelector(".wc-close").addEventListener("click", () => { panel.hidden = backdrop.hidden = true; });
    panel.addEventListener("click", (event) => { if (event.target === panel) panel.hidden = backdrop.hidden = true; });
    document.body.append(backdrop);
    document.body.append(panel);
    document.addEventListener("keydown", event => {
      if (panel.hidden) return;
      if (event.key === "Escape") panel.hidden = backdrop.hidden = true;
      if(event.key==="Tab"){
        const controls=Array.from(panel.querySelectorAll("button")).filter(b=>b.offsetWidth&&!b.disabled&&b.tabIndex>=0);
        const index=controls.indexOf(document.activeElement);
        event.preventDefault();
        controls[(index+(event.shiftKey?-1:1)+controls.length)%controls.length]?.focus();
      }
      event.stopPropagation();
    }, true);
  }

  window.WorldCarnet = {
    refreshSave,
    deliver(owner,index) {
      if(!owner||owner!==account||!Number.isInteger(index)||index<0||index>=12)return false;
      state.post??=[];
      if(state.post.includes(index))return false;
      state.post.push(index);
      mailNotice(true);
      dirty=true;
      save(true,recordTime());
      if(panel&&!panel.hidden)render();
      return true;
    },
    titles(id) { return String(id)===account ? BADGES.filter(b=>state.titles.includes(b.id)).map(b=>b.title) : []; },
    // La reprise se fait avant le premier tick. Les instantanés suivants peuvent
    // inclure les découvertes des quinze dernières secondes encore en mémoire.
    progress(owner) { return account === owner ? state : load(owner); },
    open(view) {
      if (!document.documentElement.classList.contains("kafapp")) return false;
      if(view==="scenes")selectedSceneRegion=regionFor(currentMapId());
      ensurePanel(); render(); panel.hidden = backdrop.hidden = false;
      panel.scrollTop=0;panel.classList.toggle("wc-winter",window.WorldFete?.season?.()==="noel");
      panel.querySelector(".wc-close").focus();
      if(view==="alpages"){
        selectView("souvenirs");
        const prints=panel.querySelector(".wc-alpine");
        prints.querySelector("button")?.focus({preventScroll:true});
        prints.scrollIntoView({block:"center"});
      }else if(view==="scenes"){
        selectView("scenes");
        panel.querySelector('[data-view="scenes"]').focus({preventScroll:true});
      }else if(newMail){
        selectView("souvenirs");
        panel.querySelector('.wc-post nav button[aria-pressed=true]')?.focus({preventScroll:true});
      }
      return true;
    },
    souvenir(key){
      if(!account||!["grenouille","primeurs","retard","fermeture","paire","reportage"].includes(key))return 0;
      state.secrets[key]=Math.min(999,(Number(state.secrets[key])||0)+1);
      const notes = {
        grenouille: ["Tu as salué la grenouille de Kafville.", "kafville"],
        primeurs: ["Tu as fait rouler les fruits au supermarché.", "supermarche"],
        retard: ["Tu as manqué le train de peu à la Gare.", "gare"],
        fermeture: ["Tu étais encore au Kafé à la fermeture.", "kafe"],
        paire: ["Tu as réuni la paire de chaussettes de Kafville.", "kafville"],
        reportage: ["Tu as terminé le reportage photo du trophée.", "studio"],
      }[key];
      log("anecdote", { key, name: notes[0], mapId: notes[1], count: state.secrets[key], season: currentSeason() }, recordTime());
      dirty=true;
      const changed=unlockBadges();save(true,recordTime());
      if(changed&&panel&&!panel.hidden)render();
      return state.secrets[key];
    },
    piano(midi) {
      if (!document.documentElement.classList.contains("kafapp")) return;
      if (!account) { pendingPiano = true; return; }
      if(Number.isFinite(midi)&&!state.secrets.melodie){
        const now=performance.now();
        if(phrase.length&&now-phrase.at(-1).time>2400)phrase.length=0;
        phrase.push({time:now,midi});
        if(phrase.length>6)phrase.shift();
        if(phrase.length===6&&now-phrase[0].time>500&&new Set(phrase.map(x=>x.midi)).size>=3)state.secrets.melodie=true;
      }
      if(state.piano&&(!state.secrets.melodie||state.titles.includes("melodie")))return;
      const firstNote = !state.piano;
      state.piano = true;
      if (firstNote) log("anecdote", { key: "piano", name: "Première note jouée au Studio", mapId: "studio", season: currentSeason() }, recordTime());
      if (state.secrets.melodie && !state.journal.some((entry) => entry.key === "melodie")) log("anecdote", { key: "melodie", name: "Phrase de six notes jouée au Studio", mapId: "studio", season: currentSeason() }, recordTime());
      dirty = true;
      unlockBadges();
      save(true, lastSavedAt);
      if (panel && !panel.hidden) render();
    },
    character(id, name, mapId) {
      if (!account || !id || !name || !mapId) return false;
      const key = String(id).slice(0, 100), place = String(mapId).slice(0, 100);
      if (state.characters.some((entry) => entry.id === key && entry.mapId === place)) return false;
      const entry = { id: key, name: String(name).slice(0, 120), mapId: place, at: recordTime() };
      state.characters.push(entry);
      log("character", { ...entry, season: currentSeason() }, entry.at);
      save(true, entry.at);
      if (panel && !panel.hidden) render();
      return true;
    },
    object(id, name, mapId, anecdote = "") {
      if (!account || !id || !name || !mapId) return false;
      const key = String(id).slice(0, 100), place = String(mapId).slice(0, 100);
      if (state.objects.some((entry) => entry.id === key && entry.mapId === place)) return false;
      const entry = { id: key, name: String(name).slice(0, 120), mapId: place, anecdote: String(anecdote || "").slice(0, 280), at: recordTime() };
      state.objects.push(entry);
      if(key.startsWith("noel-")){
        state.winterCount=state.objects.filter(o=>o.id?.startsWith("noel-")).length;
        unlockBadges();
      }
      log("object", { ...entry, season: currentSeason() }, entry.at);
      save(true, entry.at);
      if (panel && !panel.hidden) render();
      return true;
    },
    tick(map, me, t, dt) {
      if (!document.documentElement.classList.contains("kafapp") || !map || !me?.body) return;
      const accountId = String(me.id || "local").slice(0, 100);
      const now = Math.max(0, Number(t) || 0);
      if (accountId !== account) {
        save(true, now);
        account = accountId;
        if(newMail)mailNotice(false);
        phrase.length=0;
        lastDown = false;
        state = load(account);
        state.winterCount=state.objects.filter(o=>o.id?.startsWith("noel-")).length;
        dirty = false;
        lastSavedAt = now;
        if (pendingPiano) { state.piano = true; dirty = true; pendingPiano = false; }
      }
      const mapId = String(map.id || map.name || "lieu");
      const name = String(map.name || mapId);
      const sky = window.WorldSky?.state?.() || {};
      const hour = Number(sky.hour);
      const season = currentSeason();
      const step = Math.min(Math.max(Number(dt) || 0, 0), 1);
      if (mapId !== state.current) {
        state.current = mapId; state.stay = 0;
        state.owlStill = 0;
        state.x = Number(me.body.x); state.y = Number(me.body.y);
        state.visits[mapId] = (state.visits[mapId] || 0) + 1;
        if (!state.places.some((place) => place.id === mapId)) state.places.push({ id: mapId, name });
        log("visit", { mapId, name, season, first: state.visits[mapId] === 1 }, now);
        if (season !== "normal") {
          const seen = state.seasons[season] || (state.seasons[season] = []);
          if (!seen.includes(mapId)) seen.push(mapId);
        }
        if (Number.isFinite(hour) && (hour >= 20 || hour < 6)) state.stats.night += 1;
      } else {
        state.stay += step;
        const x = Number(me.body.x), y = Number(me.body.y);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(state.x) && Number.isFinite(state.y)) {
          if (me.body.ground && !me.body.sit) state.distance += Math.min(Math.abs(x - state.x), 100) / 60;
        }
        state.x = x; state.y = y;
      }
      if (Number.isFinite(hour) && mapId === "toits" && hour < 1) state.minuit = state.secrets.midnight = true;
      if (Number.isFinite(hour) && mapId === "sommet" && hour >= 5 && hour < 8) state.secrets.sunrise = true;
      if ((mapId === "plage" || mapId === "oasis") && me.body.swim) {
        state[mapId] = true;
        state.stats.swim += step;
      }
      if (mapId === "coffre") state.secrets.treasury = true;
      // These match the wardrobe fields used by WorldHabits (0 means no item).
      const look = me.look || {};
      const winterFit = Boolean((look.wh | 0) && (look.ws | 0) && (look.wt | 0));
      if (winterFit && mapId === "sommet") state.secrets.tenueSommet = true;
      if (winterFit && mapId === "plage" && me.body.swim) state.secrets.tenuePlage = true;
      // Record only a fresh ↓ press, in the same object zones as coffre.js USES.
      // Image-space coordinates are recovered from the map's 1280/1672 scale.
      if (mapId === "coffre") {
        const pressed = Boolean(me.body.k & (window.WorldPhysics?.KEY?.down || 0));
        if (pressed && !lastDown && me.body.ground && !me.body.sit && !me.body.climb && Math.abs(me.body.vx || 0) <= 60) {
          const zone = map.stationAt?.(me);
          if (zone && !state.machines.includes(zone)) state.machines.push(zone);
        }
        lastDown = pressed;
      } else lastDown = false;
      const animal = BESTIARY.find((entry) => entry.map === mapId && entry.seen(me.body, hour));
      if (animal && !state.bestiary.includes(animal.id)) {
        state.bestiary.push(animal.id);
        log("creature", { id: animal.id, name: animal.name, mapId, season }, now);
      }
      if (mapId === "foret" && Math.hypot(me.body.x - 867, me.body.y - 370) < 145 && Math.abs(me.body.vx || 0) < 8) state.owlStill += step;
      else if (mapId === "foret") state.owlStill = 0;
      if (state.owlStill >= 5 && !state.secrets.owlQuiet) {
        state.secrets.owlQuiet = true;
        log("secret", { key: "owlQuiet", name: "La chouette est restée tranquille", mapId, season }, now);
      }
      if (mapId === "chalet" && season === "noel" && !state.secrets.noel) {
        state.secrets.noel = true;
        log("secret", { key: "noel", name: "Visite du Chalet à Noël", mapId, season }, now);
      }
      state.longStay = Math.max(state.longStay, state.stay);
      const changed = unlockBadges();
      if (step > 0 || changed) dirty = true;
      save(changed, now);
      if (changed && panel && !panel.hidden) render();
    },
  };
  addEventListener("pagehide", () => save(true));
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(true, lastSavedAt); });
})();
