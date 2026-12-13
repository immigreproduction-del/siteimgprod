/* Carnet d'exploration personnel. Tout est observé localement, sans échange réseau. */
(() => {
  "use strict";

  const KEY = "monde-carnet-exploration-v1:";
  const BADGES = [
    { id: "piano", title: "Mozart du bled", note: "Jouer une note au Studio.", test: s => s.piano },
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
    { id: "encore-toi", title: "Encore toi ?", note: "Revenir trois fois dans un refuge animalier.", test: (s) => BESTIARY.some(entry => s.bestiary?.includes(entry.id) && s.visits?.[entry.map] >= 3) },
    { id: "menagerie", title: "Petit naturaliste", note: "Rencontrer toutes les créatures du carnet.", test: (s) => (s.bestiary || []).length >= BESTIARY.length },
    { id: "bien-emmitoufle", title: "Frileux mais prévoyant", note: "Porter une tenue d’hiver complète au sommet.", test: s => s.secrets?.tenueSommet },
    { id: "vacances-en-doudoune", title: "Vacances en doudoune", note: "Se baigner avec une tenue d’hiver au bord de la plage.", test: s => s.secrets?.tenuePlage },
    { id: "inspecteur-royal", title: "Inspecteur royal", note: "Essayer trois installations différentes du Koffre.", test: s => (s.machines || []).length >= 3 },
    { id: "comptable-du-roi", title: "Comptable du roi", note: "Inspecter cinq installations du Koffre.", test: s => (s.machines || []).length >= 5 },
  ];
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
  const fresh = () => ({ places: [], visits: {}, bestiary: [], secrets: {}, machines: [], stats: { swim: 0, night: 0 }, distance: 0, longStay: 0, titles: [], current: "", stay: 0, owlStill: 0, x: null, y: null });
  let account = "";
  let state = fresh();
  let dirty = false;
  let pendingPiano = false;
  let lastDown = false;
  let lastSavedAt = -Infinity;
  let panel;
  let backdrop;

  function load(accountId) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY + accountId) || "null");
      if (saved && Array.isArray(saved.places) && Array.isArray(saved.titles)) {
        const state = { ...fresh(), ...saved, current: "", stay: 0, x: null, y: null };
        state.visits = saved.visits && typeof saved.visits === "object" ? saved.visits : {};
        state.bestiary = Array.isArray(saved.bestiary) ? saved.bestiary : [];
        state.machines = Array.isArray(saved.machines) ? saved.machines : [];
        state.secrets = saved.secrets && typeof saved.secrets === "object" ? saved.secrets : {};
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
  function safe(value) {
    const node = document.createElement("span");
    node.textContent = String(value ?? "");
    return node.innerHTML;
  }
  function unlockBadges() {
    let changed = false;
    for (const badge of BADGES) if (!state.titles.includes(badge.id) && badge.test(state)) {
      state.titles.push(badge.id);
      changed = true;
    }
    return changed;
  }
  function render() {
    if (!panel) return;
    const unlocked = new Set(state.titles);
    const beastSet = new Set(state.bestiary || []);
    const count = (value) => Number(value || 0).toLocaleString("fr-FR");
    panel.querySelector(".wc-count").textContent = `${state.places.length} lieux · ${state.titles.length} titres · ${beastSet.size}/${BESTIARY.length} rencontres`;
    const totalVisits = Object.values(state.visits || {}).reduce((sum, value) => sum + Number(value || 0), 0);
    panel.querySelector(".wc-stats").innerHTML = [
      [count(totalVisits), "escales", "🧭"], [count(Math.floor(state.distance)), "pas de balade", "👣"],
      [count(beastSet.size), "rencontres", "🐾"], [count(Math.floor((state.stats?.swim || 0) / 60)), "min dans l’eau", "💧"],
    ].map(([value, label, icon]) => `<article class="wc-stat"><span>${icon}</span><b>${value}</b><small>${label}</small></article>`).join("");
    const badges = BADGES.map((badge) => `<li class="${unlocked.has(badge.id) ? "is-found" : ""}"><span class="wc-mark">${unlocked.has(badge.id) ? "✦" : "?"}</span><span><b>${unlocked.has(badge.id) ? safe(badge.title) : "Secret à découvrir"}</b><small>${unlocked.has(badge.id) ? safe(badge.note) : "Une surprise t’attend quelque part…"}</small></span></li>`).join("");
    panel.querySelector(".wc-list").innerHTML = badges;
    panel.querySelector(".wc-secret-list").innerHTML = badges;
    panel.querySelector(".wc-beasts").innerHTML = BESTIARY.map((beast) => {
      const found = beastSet.has(beast.id);
      return `<article class="wc-beast ${found ? "is-found" : "is-hidden"}"><span class="wc-beast-art">${found ? beast.icon : "?"}</span><b>${found ? safe(beast.name) : "Silhouette inconnue"}</b><small>${found ? "Rencontré · " + safe(beast.map) : safe(beast.hint)}</small></article>`;
    }).join("");
    panel.querySelector(".wc-memories").innerHTML = SOUVENIRS.map((memory) => {
      const place = state.places.find((item) => item.id === memory.id);
      return `<article class="wc-memory ${place ? "is-found" : "is-locked"}" style="--memory:${memory.color}"><span class="wc-memory-art" data-scene="${memory.id}"><i>${place ? memory.icon : "✦"}</i></span><b>${place ? safe(memory.title) : "Souvenir à trouver"}</b><small>${place ? safe(memory.text) : "Explore un nouveau lieu pour révéler cette illustration."}</small></article>`;
    }).join("");
    panel.querySelector(".wc-places").textContent = state.places.map((place) => place.name).join(" · ") || "Tes lieux découverts apparaîtront ici.";
    panel.querySelector("footer").textContent = `Record sur place : ${Math.floor(state.longStay / 60)} min · Visites nocturnes : ${count(state.stats?.night || 0)} · Sauvegardé sur cet appareil`;
    if (!panel.querySelector(".wc-tabs [aria-selected=true]")) selectView("journal");
  }
  function selectView(view) {
    if (!panel) return;
    for (const button of panel.querySelectorAll(".wc-tabs button")) {
      const selected = button.dataset.view === view;
      button.setAttribute("aria-selected", selected ? "true" : "false");
    }
    for (const section of panel.querySelectorAll("[data-page]")) section.hidden = section.dataset.page !== view;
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
    panel.innerHTML = `<header><div><small>TON HISTOIRE, SUR CET APPAREIL</small><h2>Carnet d’exploration</h2><p class="wc-count"></p></div><button type="button" class="wc-close" aria-label="Fermer">×</button></header><nav class="wc-tabs" aria-label="Pages du carnet"><button type="button" data-view="journal">Journal</button><button type="button" data-view="bestiaire">Bestiaire</button><button type="button" data-view="secrets">Secrets</button><button type="button" data-view="souvenirs">Souvenirs</button></nav><section data-page="journal"><div class="wc-stats"></div><h3>Ton itinéraire</h3><p class="wc-places"></p><h3>Pages gagnées</h3><ul class="wc-list"></ul></section><section data-page="bestiaire" hidden><p class="wc-intro">Quelques habitants se montrent quand tu prends le temps de regarder autour de toi.</p><div class="wc-beasts"></div></section><section data-page="secrets" hidden><p class="wc-intro">Les titres cachés se révèlent au fil de tes habitudes.</p><ul class="wc-secret-list"></ul></section><section data-page="souvenirs" hidden><p class="wc-intro">Des petites cartes postales des lieux où tu t’es arrêté.</p><div class="wc-memories"></div></section><footer>Les découvertes restent sur cet appareil.</footer>`;
    panel.querySelector(".wc-tabs").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-view]");
      if (button) selectView(button.dataset.view);
    });
    panel.querySelector(".wc-close").addEventListener("click", () => { panel.hidden = backdrop.hidden = true; });
    panel.addEventListener("click", (event) => { if (event.target === panel) panel.hidden = backdrop.hidden = true; });
    document.body.append(backdrop);
    document.body.append(panel);
    document.addEventListener("keydown", event => {
      if (panel.hidden) return;
      if (event.key === "Escape") panel.hidden = backdrop.hidden = true;
      if (event.key === "Tab") { event.preventDefault(); panel.querySelector(".wc-close").focus(); }
      event.stopPropagation();
    }, true);
  }

  window.WorldCarnet = {
    open() {
      if (!document.documentElement.classList.contains("kafapp")) return false;
      ensurePanel(); render(); panel.hidden = backdrop.hidden = false;
      panel.querySelector(".wc-close").focus();
      return true;
    },
    piano() {
      if (!document.documentElement.classList.contains("kafapp")) return;
      if (!account) { pendingPiano = true; return; }
      state.piano = true;
      dirty = true;
      unlockBadges();
      save(true, lastSavedAt);
      if (panel && !panel.hidden) render();
    },
    tick(map, me, t, dt) {
      if (!document.documentElement.classList.contains("kafapp") || !map || !me?.body) return;
      const accountId = String(me.id || "local").slice(0, 100);
      const now = Math.max(0, Number(t) || 0);
      if (accountId !== account) {
        save(true, now);
        account = accountId;
        lastDown = false;
        state = load(account);
        dirty = false;
        lastSavedAt = now;
        if (pendingPiano) { state.piano = true; dirty = true; pendingPiano = false; }
      }
      const mapId = String(map.id || map.name || "lieu");
      const name = String(map.name || mapId);
      const sky = window.WorldSky?.state?.() || {};
      const hour = Number(sky.hour);
      const step = Math.min(Math.max(Number(dt) || 0, 0), 1);
      if (mapId !== state.current) {
        state.current = mapId; state.stay = 0;
        state.owlStill = 0;
        state.x = Number(me.body.x); state.y = Number(me.body.y);
        state.visits[mapId] = (state.visits[mapId] || 0) + 1;
        if (!state.places.some((place) => place.id === mapId)) state.places.push({ id: mapId, name });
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
      if (animal && !state.bestiary.includes(animal.id)) state.bestiary.push(animal.id);
      if (mapId === "foret" && Math.hypot(me.body.x - 867, me.body.y - 370) < 145 && Math.abs(me.body.vx || 0) < 8) state.owlStill += step;
      else if (mapId === "foret") state.owlStill = 0;
      if (state.owlStill >= 5) state.secrets.owlQuiet = true;
      if (mapId === "chalet" && window.WorldFete?.season?.() === "noel") state.secrets.noel = true;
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
