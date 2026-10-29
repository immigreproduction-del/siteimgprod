/* Kafmonde — le plan : tous les lieux en miniature, combien de monde dans chacun, où sont tes amis et
   où tu es. Pas de raccourci : on y va à pied. Les comptes viennent du serveur (message « pop », à
   chaque arrivée ou départ), les amis de leur liste (redemandée en ouvrant le plan). Chaque miniature
   est le vrai décor de la carte, dessiné une fois à l'heure qu'il est. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const Maps = window.WorldMaps;
  const THUMB = { w: 320, h: 180 };
  // Le Kafmonde vu de loin : la grande rue dans l'ordre où on y marche (de gauche à droite), le Plateau
  // au-dessus des Toits, puis ce qui se visite à l'intérieur. Un lieu pas encore placé ici va avec
  // les intérieurs.
  const STREET = ["gare", "toits", "foret", "kafville", "plage", "oasis", "erg", "armadillo"];
  const ABOVE = { plateau: "toits" };
  const INSIDE = ["boite", "vieilleboite", "kafkanap", "kafkuisine", "oubliettes", "coffre", "trone", "studio", "supermarche", "kafe", "egouts"];
  const thumbs = new Map();
  let options = null;

  // Le décor d'une carte en petit, à l'heure qu'il est (voile du soir, ciel derrière).
  function paint(canvas, map) {
    const c = canvas.getContext("2d");
    const k = canvas.width / Maps.W;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(k, 0, 0, k, 0, 0);
    for (const layer of [map.paintSky, map.paintBack, map.paintFront]) {
      if (!layer) continue;
      c.save();
      try { layer(c, Maps.W, Maps.H); } catch {}
      c.restore();
    }
    const Sky = window.WorldSky;
    if (Sky && !map.indoor) {
      Sky.veil(c);
      Sky.backdrop(c, options.clock(), map.sky);
    }
    // Ce que le décor laisse vide (intérieurs) : la nuit du Kafmonde.
    c.save();
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = "#120d1f";
    c.fillRect(0, 0, Maps.W, Maps.H);
    c.restore();
  }

  function thumb(id) {
    const map = Maps[id];
    let canvas = thumbs.get(id);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = THUMB.w;
      canvas.height = THUMB.h;
      canvas.setAttribute("aria-hidden", "true");
      thumbs.set(id, canvas);
      paint(canvas, map);
      // Lieu illustré : on repeint quand son image est là, puis elle repart (la vignette suffit).
      if (map.art && !map.artLoaded) Maps.loadArt(map).then(() => { paint(canvas, map); setTimeout(() => Maps.keepArt?.(), 0); });
    }
    return canvas;
  }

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

  // Un lieu : sa miniature, son nom, combien y sont, les amis qui y sont, et « Tu es ici ».
  function place(id, counts, friends) {
    const map = Maps[id];
    const item = document.createElement("li");
    item.className = "monde-plan-place";
    const here = id === options.mapId();
    const count = here ? Math.max(counts[id] || 0, options.hereCount()) : counts[id] || 0;
    item.dataset.here = String(here);
    item.dataset.empty = String(!count);
    const mates = friends.filter((friend) => friend.map === id);
    item.title = `${map.name} : ${count ? `${count} présent${count > 1 ? "s" : ""}` : "personne"}${mates.length ? ` (${mates.map((friend) => friend.name).join(", ")})` : ""}`;
    const name = document.createElement("span");
    name.className = "monde-plan-name";
    name.textContent = map.name;
    item.append(thumb(id), name);
    if (count && !here) {
      const badge = document.createElement("span");
      badge.className = "monde-plan-count";
      badge.textContent = String(count);
      badge.setAttribute("aria-label", `${count} présent${count > 1 ? "s" : ""}`);
      item.append(badge);
    }
    // Kafkalino en direct : son live passe sur l'écran géant de Kafville.
    if (id === "kafville" && options.live?.()) {
      const tag = document.createElement("span");
      tag.className = "monde-plan-live";
      tag.textContent = "En direct";
      item.title += " — Kafkalino en direct sur l'écran géant";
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
    return item;
  }

  const isOpen = () => !$("#mondePlan").hidden;

  function render() {
    if (!isOpen()) return;
    const counts = options.counts();
    const friends = options.friends();
    // Seulement les lieux (Maps porte aussi des outils, comme share).
    const known = (id) => Boolean(Maps[id]?.name);
    const street = STREET.filter(known);
    const placed = new Set([...street, ...Object.keys(ABOVE), ...INSIDE]);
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
    rooms.style.setProperty("--n", Math.max(4, inside.length));
    rooms.append(...inside.map((id) => place(id, counts, friends)));
    $("#mondePlanBody").replaceChildren(top, road, title, rooms);

    const total = Math.max(options.total(), 1);
    const online = friends.filter((friend) => friend.map).length;
    $("#mondePlanSum").textContent = `${total} présent${total > 1 ? "s" : ""} dans le Kafmonde${online ? `, dont ${online} ami${online > 1 ? "s" : ""}` : ""}.`;
  }

  function open() {
    // Les miniatures à l'heure qu'il est : redessinées à chaque ouverture.
    for (const [id, canvas] of thumbs) paint(canvas, Maps[id]);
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
  // refreshFriends() (promesse), live() (Kafkalino en direct), clock() (secondes, l'heure commune).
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
