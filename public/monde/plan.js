/* Kafmonde — le plan : tous les lieux, combien de monde dans chacun, où sont tes amis et
   où tu es. Pas de raccourci : on y va à pied. Les comptes viennent du serveur (message « pop », à
   chaque arrivée ou départ), les amis de leur liste (tenue à jour en direct). Seulement les noms : le plan
   ne dévoile pas les décors, on les découvre en y allant. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const Maps = window.WorldMaps;
  // Le Kafmonde vu de loin : la grande rue dans l'ordre où on y marche (de gauche à droite), le Plateau
  // au-dessus des Toits, puis ce qui se visite à l'intérieur. Un lieu pas encore placé ici va avec
  // les intérieurs.
  const STREET = ["pistes", "gare", "toits", "foret", "kafville", "plage", "oasis", "erg", "sahara", "armadillo", "armaville", "armagare"];
  const ABOVE = { plateau: "toits" };
  // La montagne, en haut du télésiège (de gauche à droite) : une rangée à part, au-dessus de la rue.
  const MOUNTAIN = ["lac", "piste", "station", "chalet", "sommet"];
  const INSIDE = ["qg", "boite", "vieilleboite", "kafkanap", "kafkuisine", "oubliettes", "coffre", "trone", "studio", "supermarche", "kafe", "egouts", "saloon", "sherif"];
  // La couleur de sa case (mobile.css) : de quoi se repérer sans montrer le lieu.
  const ZONES = Object.fromEntries(Object.entries({
    neige: ["pistes", ...MOUNTAIN], foret: ["foret", "qg"], mer: ["plage", "oasis"], desert: ["erg", "sahara", "armadillo", "armaville", "armagare", "saloon", "sherif"],
    chateau: ["kafkanap", "kafkuisine", "oubliettes", "coffre", "trone", "kafville"], sousterre: ["egouts"],
  }).flatMap(([zone, ids]) => ids.map((id) => [id, zone])));
  let options = null;

  function face(friend) {
    const dot = document.createElement("span");
    dot.className = "monde-plan-face";
    dot.title = friend.name;
    const letter = () => { dot.textContent = (friend.name || "?").charAt(0).toUpperCase(); };
    if (friend.avatar) {
      const image = document.createElement("img");
      image.src = friend.avatar;
      image.alt = "";
      image.addEventListener("error", letter);
      dot.append(image);
    } else letter();
    return dot;
  }

  // Un lieu : son nom, combien y sont, les amis qui y sont, et « Tu es ici ».
  function place(id, counts, friends) {
    const map = Maps[id];
    const item = document.createElement("li");
    item.className = "monde-plan-place";
    const here = id === options.mapId();
    const count = here ? Math.max(counts[id] || 0, options.hereCount()) : counts[id] || 0;
    item.dataset.here = String(here);
    item.dataset.zone = ZONES[id] || "ville";
    item.dataset.empty = String(!count);
    const mates = friends.filter((friend) => friend.map === id);
    item.title = `${map.name} : ${count ? `${count} présent${count > 1 ? "s" : ""}` : "personne"}${mates.length ? ` (${mates.map((friend) => friend.name).join(", ")})` : ""}`;
    const name = document.createElement("span");
    name.className = "monde-plan-name";
    name.textContent = map.name;
    item.append(name);
    if (count && !here) {
      const badge = document.createElement("span");
      badge.className = "monde-plan-count";
      badge.textContent = String(count);
      badge.setAttribute("aria-label", `${count} présent${count > 1 ? "s" : ""}`);
      item.append(badge);
    }
    // Kafkalino en direct : son live passe sur le panneau de l'Accueil.
    if (id === "kafville" && options.live?.()) {
      const tag = document.createElement("span");
      tag.className = "monde-plan-live";
      tag.textContent = "En direct";
      item.title += " — Kafkalino en direct sur le panneau";
      item.append(tag);
    }
    if (mates.length) {
      const faces = document.createElement("span");
      faces.className = "monde-plan-faces";
      faces.append(...mates.slice(0, 3).map(face));
      if (mates.length > 3) {
        const more = document.createElement("span");
        more.className = "monde-plan-face is-more";
        more.textContent = `+${mates.length - 3}`;
        faces.append(more);
      }
      item.append(faces);
    }
    if (here) {
      const you = document.createElement("span");
      you.className = "monde-plan-you";
      you.textContent = count > 1 ? `Tu es ici · ${count}` : "Tu es ici";
      item.append(you);
    }
    if (window.WorldSoirees?.map === id && window.WorldSoirees.party(Date.now() / 1000)) {
      const party = document.createElement("span");
      party.className = "monde-plan-live";
      party.textContent = "Soirée";
      item.append(party);
    }
    return item;
  }

  const isOpen = () => !$("#mondePlan").hidden;

  function render() {
    if (!isOpen()) return;
    const counts = options.counts();
    const friends = options.friends();
    // Seulement les lieux (Maps porte aussi des outils, comme share), pas les trajets (le Télésiège : map.trip).
    const known = (id) => Boolean(Maps[id]?.name) && !Maps[id].trip;
    const street = STREET.filter(known);
    const mountain = MOUNTAIN.filter(known);
    const placed = new Set([...street, ...Object.keys(ABOVE), ...MOUNTAIN, ...INSIDE]);
    const inside = [...INSIDE.filter(known), ...Object.keys(Maps).filter((id) => known(id) && !placed.has(id))];

    const top = document.createElement("ul");
    top.className = "monde-plan-row is-above";
    top.style.setProperty("--n", street.length);
    for (const [id, below] of Object.entries(ABOVE)) {
      if (!known(id) || !street.includes(below)) continue;
      const item = place(id, counts, friends);
      item.style.gridColumn = String(street.indexOf(below) + 1);
      top.append(item);
    }
    const road = document.createElement("ul");
    road.className = "monde-plan-row is-street";
    road.style.setProperty("--n", street.length);
    road.append(...street.map((id) => place(id, counts, friends)));
    const title = document.createElement("h3");
    title.textContent = "À l'intérieur";
    const rooms = document.createElement("ul");
    rooms.className = "monde-plan-row is-inside";
    rooms.style.setProperty("--n", 6);
    rooms.append(...inside.map((id) => place(id, counts, friends)));
    const peaks = [];
    if (mountain.length) {
      const heading = document.createElement("h3");
      heading.textContent = "Montagne";
      const row = document.createElement("ul");
      row.className = "monde-plan-row is-street";
      row.style.setProperty("--n", mountain.length);
      row.append(...mountain.map((id) => place(id, counts, friends)));
      peaks.push(heading, row);
    }
    $("#mondePlanBody").replaceChildren(...peaks, top, road, title, rooms);

    const total = Math.max(options.total(), 1);
    const online = friends.filter((friend) => friend.map).length;
    $("#mondePlanSum").textContent = `${total} présent${total > 1 ? "s" : ""} dans le Kafmonde${online ? `, dont ${online} ami${online > 1 ? "s" : ""}` : ""}.`;
  }

  function open() {
    $("#mondePlan").hidden = false;
    $("#mondeCount").setAttribute("aria-expanded", "true");
    render();
    options.refreshFriends().then(render);
  }
  function close() {
    $("#mondePlan").hidden = true;
    $("#mondeCount").setAttribute("aria-expanded", "false");
  }
  const toggle = () => (isOpen() ? close() : open());

  // options : counts() (id → présents), total(), mapId(), hereCount(), friends() ([{ id, name, avatar, map }]),
  // refreshFriends() (promesse), live() (Kafkalino en direct).
  function build(config) {
    options = config;
    $("#mondeCount").addEventListener("click", toggle);
    $("#mondePlanClose").addEventListener("click", close);
    $("#mondePlanFriends")?.addEventListener("click", () => { close(); window.WorldAmis?.open(); });
    document.addEventListener("pointerdown", (event) => {
      if (isOpen() && !$("#mondePlan").contains(event.target) && !$("#mondeCount").contains(event.target)) close();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }

  // Combien de monde dans chaque lieu (le tableau des départs de la Gare l'affiche), ici compris.
  function counts() {
    if (!options) return {};
    const all = { ...options.counts() };
    const here = options.mapId();
    all[here] = Math.max(all[here] || 0, options.hereCount());
    return all;
  }

  window.WorldPlan = { build, open, close, toggle, update: render, isOpen, counts };
})();
