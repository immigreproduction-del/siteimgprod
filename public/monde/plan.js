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
  const SCENES = { pistes:"ski", gare:"train", toits:"roof", foret:"tree", kafville:"town", plage:"beach", oasis:"palm", erg:"dune", sahara:"dune", armadillo:"town", armaville:"town", armagare:"train", plateau:"hill", lac:"lake", piste:"ski", station:"house", chalet:"house", sommet:"peak", qg:"house", boite:"stage", vieilleboite:"stage", kafkanap:"house", kafkuisine:"house", oubliettes:"cave", coffre:"cave", trone:"house", studio:"stage", supermarche:"town", kafe:"house", egouts:"cave", saloon:"house", sherif:"house" };
  const SCENE_GLYPH = { ski:"❄", train:"🚂", roof:"⌂", tree:"♣", town:"⌂", beach:"≈", palm:"♣", dune:"〰", hill:"⌂", lake:"≈", house:"⌂", peak:"▲", stage:"♫", cave:"◆" };
  let options = null;
  let destination = "";
  let routePath = [];
  let guidedMap = "";

  // Le trajet suit les sorties effectivement jouables, y compris les portes. Il ne
  // fabrique aucun raccourci : le guidage indique une sortie à la fois.
  function findRoute(from, to) {
    if (!from || !to || !Maps[from] || !Maps[to]) return [];
    const queue = [[from]], seen = new Set([from]);
    while (queue.length) {
      const path = queue.shift();
      if (path[path.length - 1] === to) return path;
      for (const exit of Maps[path[path.length - 1]]?.exits || []) {
        if (Maps[exit.to]?.name && !seen.has(exit.to)) {
          seen.add(exit.to);
          queue.push([...path, exit.to]);
        }
      }
    }
    return [];
  }

  function choose(id) {
    if (!Maps[id]?.name) return;
    destination = id;
    routePath = [];
    guidedMap = "";
    render();
  }

  const rail = (a,b) => (a === "gare" && b === "armagare") || (a === "armagare" && b === "gare");
  function routeMessage(mapId) {
    if (!destination) return "Choisis un lieu pour préparer ton trajet à pied.";
    if (mapId === destination) return `Destination atteinte · ${Maps[destination].name}`;
    if (routePath.length < 2) return `Aucun chemin praticable trouvé vers ${Maps[destination].name}.`;
    const next = routePath[1];
    const via = rail(mapId,next) ? "En train" : [mapId,next].includes("telesiege") ? "En télésiège" : "À pied";
    return `${via} : ${Maps[next]?.name || next} · ${routePath.length - 1} sortie${routePath.length > 2 ? "s" : ""} · Destination : ${Maps[destination].name}.`;
  }

  function routePanel(mapId = options?.mapId()) {
    let panel = $("#mondeRouteStatus");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "mondeRouteStatus";
      panel.className = "monde-route-status";
      $("#mondePlanSum").after(panel);
    }
    const current = mapId;
    if (!guidedMap || guidedMap !== current || panel.dataset.target !== destination) {
      guidedMap = current;
      panel.dataset.target = destination;
      routePath = destination ? findRoute(current, destination) : [];
    }
    const path = routePath;
    panel.replaceChildren();
    const summary = document.createElement("p");
    summary.className = "monde-route-summary";
    summary.textContent = routeMessage(current);
    panel.append(summary);
    if (path.length > 1) {
      const steps = document.createElement("ol");
      steps.className = "monde-route-steps";
      steps.setAttribute("aria-label", "Étapes du trajet");
      for (const id of path.slice(1)) {
        const step = document.createElement("li");
        step.textContent = Maps[id]?.name || id;
        if (id === destination) step.dataset.arrival = "true";
        steps.append(step);
      }
      panel.append(steps);
    }
    if (destination) {
      const stop = document.createElement("button");
      stop.type = "button";
      stop.className = "monde-button";
      stop.textContent = current === destination ? "Terminer" : "Arrêter le guidage";
      stop.onclick = () => window.WorldRoute.clear();
      panel.append(stop);
    }
    panel.dataset.active = String(Boolean(destination));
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

  // Un lieu : son nom, combien y sont, les amis qui y sont, et « Tu es ici ».
  function place(id, counts, friends) {
    const map = Maps[id];
    const item = document.createElement("li");
    item.className = "monde-plan-place";
    if (document.documentElement.classList.contains("kafapp")) {
      item.dataset.map = id;
      item.tabIndex = 0;
      item.setAttribute("role", "button");
      item.setAttribute("aria-label", `Choisir ${map.name} comme destination`);
    }
    const here = id === options.mapId();
    const count = here ? Math.max(counts[id] || 0, options.hereCount()) : counts[id] || 0;
    item.dataset.here = String(here);
    item.dataset.empty = String(!count);
    item.dataset.scene = SCENES[id] || "town";
    const mates = friends.filter((friend) => friend.map === id);
    item.title = `${map.name} : ${count ? `${count} présent${count > 1 ? "s" : ""}` : "personne"}${mates.length ? ` (${mates.map((friend) => friend.name).join(", ")})` : ""}`;
    const name = document.createElement("span");
    name.className = "monde-plan-name";
    name.textContent = map.name;
    const art = document.createElement("span");
    art.className = "monde-plan-art";
    art.setAttribute("aria-hidden", "true");
    const glyph = SCENE_GLYPH[item.dataset.scene] || "⌂";
    art.innerHTML = `<svg viewBox="0 0 120 58" focusable="false"><path class="plan-hill" d="M0 49 Q25 28 48 43 T88 37 T120 45 V58 H0Z"/><circle class="plan-sun" cx="93" cy="15" r="8"/><path class="plan-mark" d="M45 43V26l14-11 15 11v17M39 27l20-16 21 16M56 43V31h9v12"/><text x="94" y="47">${glyph}</text></svg>`;
    if (Maps.desktop) {
      const symbol = {
        plateau:"★", studio:"🎹", coffre:"🪙", oubliettes:"⛓", trone:"👑", egouts:"🦆",
        kafkuisine:"🍳", kafkanap:"🛋", kafsetup:"🎙", boite:"🪩", vieilleboite:"💿",
        kafe:"☕", supermarche:"🛒", saloon:"🎻", sherif:"⭐", qg:"☎", chalet:"🔥",
        armadillo:"🌵", armaville:"🐎", foret:"🌲", plage:"⛱", oasis:"🌴", toits:"🐦",
        gare:"🚂", armagare:"🚂", sommet:"🏔", station:"🎿", pistes:"⛷", piste:"🛷",
        lac:"🐟", erg:"🏜", sahara:"🐪", kafville:"🏰"
      }[id];
      const icon = art.querySelector("text");
      if (symbol && icon) {
        icon.textContent = symbol;
        icon.setAttribute("x","60"); icon.setAttribute("y","42");
        icon.style.cssText = "text-anchor:middle;font-size:30px";
        art.querySelector(".plan-mark")?.remove();
      }
      item.append(art);
    }
    item.append(name);
    if (destination === id) item.dataset.destination = "true";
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
    return item;
  }

  const isOpen = () => !$("#mondePlan").hidden;

  // Dessine uniquement les liaisons déclarées par les cartes. Une liaison est
  // normalisée pour ne tracer qu'un seul trait entre deux destinations visibles.
  function drawConnections() {
    if (!Maps.desktop || !isOpen()) return;
    const body = $("#mondePlanBody");
    const nodes = new Map([...body.querySelectorAll("[data-map]")].map((node) => [node.dataset.map, node]));
    let svg = body.querySelector(".monde-plan-connections");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("monde-plan-connections");
      svg.setAttribute("aria-hidden", "true");
      body.prepend(svg);
    }
    const bounds = body.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
    svg.setAttribute("width", String(bounds.width));
    svg.setAttribute("height", String(bounds.height));
    const edges = new Map();
    for (const [from, node] of nodes) {
      for (const exit of Maps[from]?.exits || []) {
        if (!nodes.has(exit.to) || from === exit.to) continue;
        const key = [from, exit.to].sort().join("|");
        if (!edges.has(key)) edges.set(key, [from, exit.to]);
      }
    }
    const lines = [];
    for (const [from, to] of edges.values()) {
      const a = nodes.get(from).getBoundingClientRect(), b = nodes.get(to).getBoundingClientRect();
      const x1 = a.left + a.width / 2 - bounds.left, y1 = a.top + a.height / 2 - bounds.top;
      const x2 = b.left + b.width / 2 - bounds.left, y2 = b.top + b.height / 2 - bounds.top;
      const bend = Math.max(18, Math.min(64, Math.abs(x2 - x1) * .16));
      const d = `M${x1},${y1} C${x1},${y1 - bend} ${x2},${y2 - bend} ${x2},${y2}`;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.dataset.from = from; path.dataset.to = to;
      lines.push(path);
    }
    svg.replaceChildren(...lines);
    svg.dataset.connections = String(lines.length);
  }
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
    if (Maps.desktop) {
      const atlas = $("#mondePlanBody");
      atlas.dataset.dark = String((window.WorldSky?.state()?.light ?? 1) < .45);
      atlas.dataset.season = window.WorldFete?.season?.() || "normal";
      routePanel();
      requestAnimationFrame(drawConnections);
    }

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
    if (Maps.desktop && !document.querySelector('link[data-monde-itineraire]')) {
      const style = document.createElement("link");
      style.rel = "stylesheet";
      style.href = "/monde/itineraire.css?v=3";
      style.onload = drawConnections;
      let pending = 0;
      window.addEventListener("resize", () => {
        if (isOpen() && !pending) pending = requestAnimationFrame(() => { pending = 0; drawConnections(); });
      });
      style.dataset.mondeItineraire = "";
      document.head.append(style);
    }
    $("#mondeCount").addEventListener("click", toggle);
    $("#mondePlanClose").addEventListener("click", close);
    $("#mondePlanFriends")?.addEventListener("click", () => { close(); window.WorldAmis?.open(); });
    $("#mondePlanBody").addEventListener("click", (event) => {
      const item = event.target.closest("[data-map]");
      if (item) choose(item.dataset.map);
    });
    $("#mondePlanBody").addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-map]")) {
        event.preventDefault(); choose(event.target.dataset.map);
      }
    });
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

  // À appeler en fin de dessin du monde : WorldRoute.draw(ctx, map, t, me).
  // Dessine un repère discret vers la prochaine sortie réelle de la carte.
  window.WorldRoute = {
    select: choose,
    between: findRoute,
    clear() { destination = ""; routePath = []; render(); },
    path() { return routePath.slice(); },
    draw(ctx, map, t, me) {
      if (!destination || !map?.id) return;
      if (guidedMap !== map.id) {
        routePanel(map.id);
      }
      if (!ctx || map.id === destination) return;
      const path = routePath;
      if (path.length < 2) return;
      const exit = (map.exits || []).find((item) => item.to === path[1]);
      if (!exit) return;
      const person = me?.body || me || {};
      const px = Number(person.x ?? 640), py = Number(person.y ?? 620);
      let x = px, y = py;
      const train = rail(map.id, exit.to), lift = exit.to === "telesiege";
      if (map.id === "telesiege") return;
      if (train) {
        const quai = map.trainDoor?.(1);
        x = quai?.x ?? 640; y = (quai?.y ?? 540) - 48;
      } else if (lift) {
        x = map.id === "pistes" ? 337 : 1040;
        y = map.id === "pistes" ? 380 : 465;
      } else if (exit.door) { x = exit.door.x; y = exit.door.y ?? 650; }
      else if (exit.side === "left") { x = 56; y = 360; }
      else if (exit.side === "right") { x = 1224; y = 360; }
      else if (exit.side === "top") { x = ((exit.x1 || 0) + (exit.x2 || 1280)) / 2; y = Math.max(32, Math.min(650, (exit.y ?? 85) - 33)); }
      else if (exit.side === "bottom") { x = ((exit.x1 || 0) + (exit.x2 || 1280)) / 2; y = 668; }
      ctx.save();
      const dx = x - px, dy = y - py;
      const angle = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? Math.PI : 0) : (dy < 0 ? -Math.PI / 2 : Math.PI / 2);
      ctx.globalAlpha = 0.78 + Math.sin((Number(t) || 0) * 4) * 0.14;
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "#241632";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      if (!exit.door && !train && !lift) ctx.rotate(angle);
      ctx.fillStyle = "#241632";
      ctx.font = 'bold 21px "Monde Oswald", sans-serif';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(train ? "🚂" : lift ? "🚡" : exit.door ? "↓" : "➜", 0, 1);
      ctx.restore();
      ctx.restore();
    },
  };
})();
