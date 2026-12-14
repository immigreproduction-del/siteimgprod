/* Appareil photo libre du Kafmonde. Indépendant de la séance du Photomaton. */
(() => {
  "use strict";
  const FILTERS = [
    ["normal", "Naturel", "none"], ["mono", "N&B", "grayscale(1)"],
    ["sepia", "Sépia", "sepia(.85) contrast(1.05)"], ["pop", "Pop", "saturate(1.65) contrast(1.08)"],
    ["cool", "Froid", "saturate(1.15) hue-rotate(16deg)"],
  ];
  const state = { zoom: 1, filter: FILTERS[0], timer: 3, format: "paysage", preview: null, shot: null, close: null, mapName: "", people: new Set(), gallery: [] };
  const FORMATS = { paysage: { label: "Paysage", width: 2560, height: 1440 }, portrait: { label: "Portrait", width: 1440, height: 2560 }, carre: { label: "Carré", width: 2048, height: 2048 } };
  const REGIONS = { ville: ["kafville","gare","armaville","armagare","armadillo","supermarche"], nature: ["foret","plage","oasis","erg","sahara","lac"], montagne: ["pistes","piste","station","sommet","chalet","telesiege"], maison: ["kafkanap","kafkuisine","kafsetup","qg","appartakaf"], fete: ["boite","vieilleboite","kafe","studio"] };
  const regionOf = id => Object.entries(REGIONS).find(([, ids]) => ids.includes(id))?.[0] || "autre";
  const localDay = value => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
    return `${parts.find(part => part.type === "year")?.value}-${parts.find(part => part.type === "month")?.value}-${parts.find(part => part.type === "day")?.value}`;
  };
  function cropRect(source, width, height) {
    const sw = source.width, sh = source.height, ratio = width / height;
    let cw = sw, ch = cw / ratio;
    if (ch > sh) { ch = sh; cw = ch * ratio; }
    cw /= state.zoom; ch /= state.zoom;
    return { cw, ch, sx: Math.max(0, Math.min(sw - cw, sw * state.centerX - cw / 2)), sy: Math.max(0, Math.min(sh - ch, sh * state.centerY - ch / 2)) };
  }
  const personKey = (person) => person.id || person.name;
  function selectedPeople() {
    return state.peopleAvailable?.filter(person => state.people.has(personKey(person))) || [];
  }
  function galleryDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("kafmonde-souvenirs", 2);
      request.onupgradeneeded = () => {
        const db=request.result;
        const table=db.objectStoreNames.contains("photos")?request.transaction.objectStore("photos"):db.createObjectStore("photos",{keyPath:"id"});
        if(!table.indexNames.contains("account"))table.createIndex("account","account");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function galleryRequest(mode, run) {
    const db = await galleryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("photos", mode), request = run(tx.objectStore("photos"));
      let result;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("IndexedDB abort")); };
    });
  }
  const $ = (s, root = document) => root.querySelector(s);
  const button = (label, action, className = "") => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = label;
    if (className) b.className = className;
    b.addEventListener("click", action); return b;
  };
  function open() {
    if (state.close) { $(".souvenir-dialog")?.querySelector(".souvenir-close")?.focus(); return; }
    if (!document.documentElement.classList.contains("kafapp")) return;
    const danceIcons = ["✨", "🤖", "🪩", "⚡", "🌀", "🌙", "🤘", "💃", "🐇", "🌊", "🍭", "🎎"];
    state.zoom = 1;
    state.format = "paysage";
    state.filter = FILTERS[0];
    state.timer = 3;
    state.mapName = "";
    state.frameReady = false;
    state.centerX = 0.5; state.centerY = 0.5;
    let grip;
    const live = document.createElement("canvas");
    const previousFocus = document.activeElement;
    state.lastFrame = -Infinity;
    state.source = live;
    if (!$("#mondeCanvas")) { state.source = null; return; }
    const veil = document.createElement("div"); veil.className = "souvenir-veil";
    veil.innerHTML = `<section class="souvenir-dialog" role="dialog" aria-modal="true" aria-labelledby="souvenir-title"><header><div><h2 id="souvenir-title">Appareil photo</h2></div><button class="souvenir-group-open" type="button">Photo de groupe</button><button class="souvenir-gallery-open" type="button">Galerie locale</button><button class="souvenir-close" type="button" aria-label="Fermer">×</button></header><div class="souvenir-finder"><canvas class="souvenir-view" width="1280" height="720" tabindex="0" aria-label="Aperçu de la photo, flèches pour cadrer"></canvas><output class="souvenir-count" hidden></output></div><div class="souvenir-tools"><div class="souvenir-control"><span>Format</span><div class="souvenir-formats" role="group" aria-label="Format de photo"></div></div><label class="souvenir-zoom">Cadrage <input class="souvenir-range" type="range" min="1" max="2.5" step="0.01" value="1" aria-label="Zoom du cadrage"><output>1,0×</output></label><div class="souvenir-control"><span>Filtre</span><div class="souvenir-filters" role="group" aria-label="Filtre photo"></div></div><div class="souvenir-control"><span>Retardateur</span><div class="souvenir-timers" role="group" aria-label="Retardateur"></div></div><fieldset class="souvenir-meta"><legend>Sur la photo</legend><label><input class="souvenir-frame-toggle" type="checkbox" checked> Cadre</label><select class="souvenir-frame-style" aria-label="Style du cadre"><option value="immigre">Immigré</option><option value="instantane">Instantané</option><option value="botanique">Botanique</option></select><label><input class="souvenir-place-toggle" type="checkbox" checked> Nom du lieu</label><label><input class="souvenir-date-toggle" type="checkbox" checked> Date</label></fieldset><fieldset class="souvenir-meta souvenir-people"><legend>Pseudos à afficher</legend><div class="souvenir-people-list"><small>Les joueurs présents apparaîtront ici.</small></div></fieldset><div class="souvenir-control souvenir-poses"><span>Pose</span><div class="souvenir-pose-groups"></div></div></div><footer><p class="souvenir-status" role="status">Ajuste le cadre et choisis une pose.</p><button class="souvenir-shoot" type="button">Prendre la photo</button><button class="souvenir-keep" type="button" disabled>Garder en local</button><button class="souvenir-export" type="button" disabled>Exporter PNG</button></footer><section class="souvenir-gallery" hidden aria-label="Galerie locale"></section></section>`;
    document.body.append(veil);
    const root = document.documentElement;
    root.classList.add("souvenir-open");
    const view = $(".souvenir-view", veil), ctx = view.getContext("2d");
    const zoom = $(".souvenir-range", veil), output = $(".souvenir-zoom output", veil), status = $(".souvenir-status", veil);
    const count = $(".souvenir-count", veil), style = $(".souvenir-frame-style", veil);
    const films = new Map();
    for (const film of window.KafBobines?.earned(window.KafRecits?.list() || []) || []) {
      films.set(film.code, film);
      style.add(new Option(film.title + (film.winter ? " · Noël" : ""), film.code));
    }
    const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });
    let dateLabel = dateFormat.format(new Date()), dateCheckedAt = performance.now();
    const setCenter = (x, y) => {
      const area = cropRect(live, view.width, view.height);
      const halfX = area.cw / live.width / 2, halfY = area.ch / live.height / 2;
      state.centerX = Math.max(halfX, Math.min(1 - halfX, x));
      state.centerY = Math.max(halfY, Math.min(1 - halfY, y));
    };
    view.addEventListener("wheel", (event) => {
      if (state.shot || !state.frameReady) return;
      event.preventDefault();
      zoom.value = String(Math.max(1, Math.min(2.5, state.zoom - Math.sign(event.deltaY) * 0.08)));
      zoom.dispatchEvent(new Event("input"));
    }, { passive: false });
    view.onpointerdown = e => {
      view.setPointerCapture(e.pointerId);
      grip = { x: e.clientX, y: e.clientY, centerX: state.centerX, centerY: state.centerY };
    };
    view.onlostpointercapture = () => { grip = null; };
    view.onpointermove = e => {
      if (!grip || state.shot || !state.frameReady) return;
      const area = cropRect(live, view.width, view.height);
      const ratio = view.width / view.height;
      const displayedWidth = Math.min(view.clientWidth, view.clientHeight * ratio);
      const displayedHeight = displayedWidth / ratio;
      setCenter(grip.centerX + (grip.x - e.clientX) / Math.max(1, displayedWidth) * area.cw / live.width,
        grip.centerY + (grip.y - e.clientY) / Math.max(1, displayedHeight) * area.ch / live.height);
    };
    const close = () => {
      const session = state.session;
      state.session = null;
      state.source = null;
      state.gallery = [];
      state.peopleSignature = null;
      state.shot = null;
      state.preview = state.updatePeople = state.schedule = state.cancel = null;
      state.galleryUrls?.forEach(URL.revokeObjectURL);
      state.galleryUrls = [];
      state.close = null;
      root.classList.remove("souvenir-open");
      veil.remove();
      document.removeEventListener("keydown", onKey, true);
      session?.leave?.();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if (e.key === "Tab") {
        const tabbable = [...veil.querySelectorAll("button:enabled,input:enabled,select:enabled,canvas[tabindex]")].filter(el => el.getClientRects().length);
        const first = tabbable[0], last = tabbable.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
      if (e.target === view && e.key.startsWith("Arrow") && !state.shot && state.frameReady) {
        const x = e.key === "ArrowLeft" ? -0.035 : e.key === "ArrowRight" ? 0.035 : 0;
        const y = e.key === "ArrowUp" ? -0.035 : e.key === "ArrowDown" ? 0.035 : 0;
        e.preventDefault();
        setCenter(state.centerX + x, state.centerY + y);
      }
      e.stopPropagation();
    };
    state.close = close; state.shot = null;
    $(".souvenir-close", veil).addEventListener("click", close);
    veil.addEventListener("click", (e) => { if (e.target === veil) close(); });
    document.addEventListener("keydown", onKey, true);
    const lockFormat = locked => formatGroup.querySelectorAll("button").forEach(button => { button.disabled = locked; });
    zoom.addEventListener("input", () => { state.zoom = Number(zoom.value); output.value = `${state.zoom.toFixed(1).replace(".", ",")}×`; state.shot = null; lockFormat(false); copy.disabled = exportButton.disabled = keepButton.disabled = true; });
    const frameToggle = $(".souvenir-frame-toggle", veil), placeToggle = $(".souvenir-place-toggle", veil), dateToggle = $(".souvenir-date-toggle", veil);
    const groupOpen = $(".souvenir-group-open", veil);
    groupOpen.hidden = !window.KafPhoto?.invite;
    groupOpen.addEventListener("click", () => window.KafPhoto?.invite?.());
    state.people = new Set(); state.peopleAvailable = [];
    function syncPeople(people) {
      state.peopleAvailable = Array.isArray(people) ? people.filter(person => Number.isFinite(Number(person.x)) && Number.isFinite(Number(person.y)) && person.name).map(person => ({ ...person, name: String(person.name) })) : [];
      const list = $(".souvenir-people-list", veil); list.replaceChildren();
      if (!state.peopleAvailable.length) { const note = document.createElement("small"); note.textContent = "Aucun pseudo à proposer ici."; list.append(note); return; }
      for (const person of state.peopleAvailable) {
        const label = document.createElement("label"), input = document.createElement("input"); input.type = "checkbox"; input.checked = state.people.has(personKey(person));
        input.addEventListener("change", () => { input.checked ? state.people.add(personKey(person)) : state.people.delete(personKey(person)); state.shot = null; lockFormat(false); copy.disabled = exportButton.disabled = keepButton.disabled = true; });
        label.append(input, document.createTextNode(person.name)); list.append(label);
      }
    }
    const formatGroup = $(".souvenir-formats", veil);
    Object.entries(FORMATS).forEach(([id, format]) => {
      const b = button(format.label, () => {
        state.format = id; view.width = 1280; view.height = Math.round(1280 * format.height / format.width);
        formatGroup.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        state.shot = null; lockFormat(false); copy.disabled = exportButton.disabled = keepButton.disabled = true; tick();
      });
      b.setAttribute("aria-pressed", String(id === state.format)); formatGroup.append(b);
    });
    syncPeople(window.KafPhoto?.people?.() || []);
    state.updatePeople = syncPeople;
    const gallery = $(".souvenir-gallery", veil), galleryOpen = $(".souvenir-gallery-open", veil);
    async function showGallery() {
      gallery.hidden = false; gallery.dataset.open = "true"; gallery.replaceChildren();
      state.galleryUrls?.forEach(URL.revokeObjectURL); state.galleryUrls = [];
      veil.querySelector(".souvenir-dialog").dataset.gallery = "true";
      const heading = document.createElement("div"); heading.className = "souvenir-gallery-head";
      heading.innerHTML = `<button type="button" class="souvenir-gallery-back">← Retour à l’appareil</button><h3>Galerie sur cet appareil</h3><div><label>Région <select class="souvenir-region"><option value="">Toutes</option><option value="ville">Ville</option><option value="nature">Nature</option><option value="montagne">Montagne</option><option value="maison">Maison</option><option value="fete">Fête</option><option value="autre">Autre</option></select></label><label>Date <input class="souvenir-date-filter" type="date"></label></div>`;
      const list = document.createElement("div"); list.className = "souvenir-gallery-grid"; gallery.append(heading, list);
      $(".souvenir-gallery-back", gallery).addEventListener("click", () => { veil.querySelector(".souvenir-dialog").dataset.gallery = "false"; gallery.hidden = true; gallery.dataset.open = "false"; list.replaceChildren();state.gallery=[]; state.galleryUrls?.forEach(URL.revokeObjectURL); state.galleryUrls = []; });
      try {
        const account = String(window.KafPhoto?.account?.() || "local").slice(0,100);
        const mine=await galleryRequest("readonly",store=>store.index("account").getAll(account));
        if(state.close!==close||gallery.hidden||!list.isConnected)return;
        state.gallery=mine.sort((a,b)=>b.created-a.created);
        const draw = () => {
          state.galleryUrls?.forEach(URL.revokeObjectURL); state.galleryUrls = [];
          list.replaceChildren(); const region = $(".souvenir-region", gallery).value, date = $(".souvenir-date-filter", gallery).value;
          const photos = state.gallery.filter(photo => (!region || photo.region === region) && (!date || photo.day === date));
          if (!photos.length) { const empty = document.createElement("p"); empty.className = "souvenir-gallery-empty"; empty.textContent = "Aucune photo pour ce filtre. Garde une photo depuis l’aperçu."; list.append(empty); }
          for (const photo of photos) {
            const card = document.createElement("article"), image = document.createElement("img"), caption = document.createElement("p"), actions = document.createElement("div");
            card.className = "souvenir-gallery-card"; image.loading="lazy"; image.src = URL.createObjectURL(photo.blob); state.galleryUrls.push(image.src); image.alt = `${photo.place} · ${photo.day}`; caption.textContent = `${photo.place} · ${new Date(photo.created).toLocaleDateString("fr-FR")}`;
            const exportOne = button("Exporter", () => { const a = document.createElement("a"), href = URL.createObjectURL(photo.blob); a.href = href; a.download = `kafmonde-${photo.day}-${photo.place.replace(/[^\p{L}\p{N}-]+/gu,"-")}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(href), 30000); });
            const remove = button("Supprimer", async () => { if (!window.confirm("Supprimer définitivement cette photo de la galerie locale ?")) return; await galleryRequest("readwrite", store => store.delete(photo.id)); showGallery(); });
            actions.append(exportOne, remove); card.append(image, caption, actions); list.append(card);
          }
        };
        $(".souvenir-region", gallery).addEventListener("change", draw); $(".souvenir-date-filter", gallery).addEventListener("change", draw); draw();
      } catch { const error = document.createElement("p"); error.textContent = "La galerie locale n’est pas disponible sur cet appareil."; gallery.append(error); }
    }
    galleryOpen.addEventListener("click", showGallery);
    const stamp = () => {
      if (performance.now() - dateCheckedAt > 60_000) { dateLabel = dateFormat.format(new Date()); dateCheckedAt = performance.now(); }
      return { place: placeToggle.checked ? state.mapName : "", date: dateToggle.checked ? dateLabel : "", season: window.WorldFete?.season?.() || "" };
    };
    function decorate(target, width, height, meta, crop) {
      const c = target;
      const scaleX = width / 1280;
      const logicalHeight = height / scaleX;
      c.save(); c.scale(scaleX, scaleX);
      if (frameToggle.checked && films.has(style.value)) window.KafBobines.frame(c, films.get(style.value), logicalHeight);
      if (frameToggle.checked && style.value === "immigre") {
        c.lineWidth = 3; c.strokeStyle = "rgba(255, 210, 62, .96)"; c.strokeRect(18, 18, 1244, logicalHeight - 36);
        c.lineWidth = 1; c.strokeStyle = "rgba(255, 244, 200, .7)"; c.strokeRect(25, 25, 1230, logicalHeight - 50);
        c.fillStyle = "rgba(18, 12, 31, .76)"; c.fillRect(28, 28, 360, 42);
        c.fillStyle = "#ffe28a"; c.font = "800 17px system-ui, sans-serif"; c.textAlign = "left"; c.textBaseline = "middle";
        c.fillText("✦  IMMIGRÉ PRODUCTION", 42, 49);
        c.fillStyle = "rgba(255, 210, 62, .95)";
        for (const [x, y] of [[34, 34], [1246, 34], [34, logicalHeight - 34], [1246, logicalHeight - 34]]) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
        const seasonal = { noel: "❄  NOËL", halloween: "☾  HALLOWEEN", ete: "☀  ÉTÉ", printemps: "✿  PRINTEMPS" }[meta.season];
        if (seasonal) { c.textAlign = "right"; c.fillStyle = "#fff0c7"; c.font = "800 16px system-ui, sans-serif"; c.fillText(seasonal, 1236, 51); }
      }
      if (frameToggle.checked && style.value === "instantane") {
        c.fillStyle = "#fff4d8";
        c.fillRect(0, 0, 1280, 28);
        c.fillRect(0, 28, 27, logicalHeight - 28);
        c.fillRect(1253, 28, 27, logicalHeight - 28);
        c.fillRect(0, logicalHeight - 79, 1280, 79);
        c.strokeStyle = "#be9c71"; c.lineWidth = 2;
        c.strokeRect(35, 36, 1210, logicalHeight - 123);
      }
      if (frameToggle.checked && style.value === "botanique") {
        c.strokeStyle = "#e7ecc7"; c.lineWidth = 2;
        c.strokeRect(18, 18, 1244, logicalHeight - 36);
        for (const [x, y, dx, dy] of [[22, 22, 1, 1], [1258, 22, -1, 1], [22, logicalHeight - 22, 1, -1], [1258, logicalHeight - 22, -1, -1]]) {
          c.save(); c.translate(x, y); c.scale(dx, dy);
          c.beginPath(); c.moveTo(5, 74); c.quadraticCurveTo(13, 17, 91, 4);
          c.strokeStyle = "#9bc58b"; c.stroke();
          for (let k = 0; k < 5; k += 1) {
            c.beginPath(); c.ellipse(16 + k * 12, 45 - k * 8, 11 - k, 4, k % 2 ? -0.6 : -1.3, 0, Math.PI * 2);
            c.fillStyle = k % 2 ? "#cef0a6" : "#75a57b"; c.fill();
          }
          c.restore();
        }
      }
      if (meta.place || meta.date) {
        c.fillStyle = "rgba(18, 12, 31, .76)"; c.fillRect(28, logicalHeight - 70, 1224, 42);
        c.font = "700 16px system-ui, sans-serif"; c.textBaseline = "middle";
        if (meta.place) { c.textAlign = "left"; c.fillStyle = "#fff7e2"; c.fillText(meta.place, 44, logicalHeight - 49, 820); }
        if (meta.date) { c.textAlign = "right"; c.fillStyle = "#ffe28a"; c.fillText(meta.date, 1236, logicalHeight - 49, 360); }
      }
      for (const person of selectedPeople()) {
        const px = (Number(person.x) / 1280 * live.width - crop.sx) / crop.cw * width;
        const py = (Number(person.top ?? person.y - 48) / 720 * live.height - crop.sy) / crop.ch * height;
        if (px < 0 || px > width || py < 0 || py > height) continue;
        c.font = "800 15px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "bottom";
        c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = "#171021";
        c.fillStyle = "#fff3d3";
        c.strokeText(person.name, px / scaleX, py / scaleX - 6, 200);
        c.fillText(person.name, px / scaleX, py / scaleX - 6, 200);
      }
      c.restore();
    }
    function paint(source = live, target = ctx) {
      const width = target.canvas.width, height = target.canvas.height, { sx, sy, cw, ch } = cropRect(source, width, height);
      target.save(); target.clearRect(0, 0, width, height);
      target.filter = state.filter[2];
      target.drawImage(source, sx, sy, cw, ch, 0, 0, width, height);
      target.restore();
      decorate(target, width, height, stamp(), { sx, sy, cw, ch });
    }
    function tick() {
      if (state.close !== close || state.shot) return;
      const session = state.session;
      if (session) {
        const remaining = Math.ceil((session.at - Date.now()) / 1000);
        if (remaining <= 0) { take(); return; }
        const text = String(remaining);
        if (count.textContent !== text) count.textContent = text;
      }
      try { paint(); } catch { status.textContent = "Le viseur n’est pas encore prêt."; }
    }
    function selectGroup(container, items, run, emoji = (x) => x) {
      for (const [i, item] of items.entries()) {
        if (!item) continue;
        const b = button(emoji(item, i), () => { state.shot = null; copy.disabled = exportButton.disabled = keepButton.disabled = true; run(i); status.textContent = `${item.label || item.name || "Pose"} sélectionnée.`; });
        if (items === emotes) {
          const face = document.createElement("canvas");
          face.width = face.height = 64;
          face.style.cssText = "width:26px;height:26px;display:block";
          art.drawEmoteIcon(face.getContext("2d"), i, 32, 32, 26);
          b.replaceChildren(face);
        }
        b.title = item.label || item.name || `Pose ${i + 1}`; b.setAttribute("aria-label", b.title); container.append(b);
      }
    }
    FILTERS.forEach((f, index) => {
      const b = button(f[1], () => { state.filter = f; state.shot = null; copy.disabled = exportButton.disabled = keepButton.disabled = true; status.textContent = "Filtre appliqué."; });
      b.setAttribute("aria-pressed", String(index === 0));
      b.addEventListener("click", () => $(".souvenir-filters", veil).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))));
      $(".souvenir-filters", veil).append(b);
    });
    [3, 5, 10, 0].forEach((seconds, index) => {
      const b = button(seconds ? `${seconds} s` : "Direct", () => { state.timer = seconds; $(".souvenir-timers", veil).querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); });
      b.setAttribute("aria-pressed", String(index === 0)); $(".souvenir-timers", veil).append(b);
    });
    const poses = $(".souvenir-pose-groups", veil), api = window.WorldPoses;
    const art = window.WorldArt, emotes = art?.EMOTES || [], gestures = window.WorldGestes?.LIST || [], dances = window.WorldPersos?.DANCES || [];
    const addPoses = (name, items, run, icon) => {
      if (!items.length) return;
      const group = document.createElement("div"), title = document.createElement("b"), row = document.createElement("div");
      group.className = "souvenir-pose-group"; title.textContent = name; row.className = "souvenir-pose-row";
      selectGroup(row, items, run, icon); group.append(title, row); poses.append(group);
    };
    if (api) {
      addPoses("Smileys", emotes, (i) => api.emote(i), (x) => x.emoji || x.short || "☺");
      addPoses("Gestes", gestures, (i) => api.gesture(i), (x) => x.short || "✦");
      addPoses("Danses", dances, (i) => api.dance(i), (x, i) => danceIcons[i] || "♪");
    }
    if (!poses.childElementCount) poses.closest(".souvenir-control").hidden = true;
    const shoot = $(".souvenir-shoot", veil);
    const invalidate = () => {
      state.shot = null;
      lockFormat(false);
      copy.disabled = exportButton.disabled = keepButton.disabled = true;
    };
    function clearSession() {
      state.session = null;
      count.hidden = true;
      shoot.disabled = false;
      groupOpen.disabled = false;
      galleryOpen.disabled = false;
      $(".souvenir-timers", veil).querySelectorAll("button").forEach(button => { button.disabled = false; });
    }
    function take() {
      const when = state.session?.at || Date.now();
      clearSession();
      try {
        if (!state.frameReady) throw Error("Carte indisponible");
        const format = FORMATS[state.format], image = document.createElement("canvas");
        image.width = format.width; image.height = format.height;
        paint(live, image.getContext("2d"));
        state.shot = image;
        state.photoMeta = { created: when, mapId: state.mapId, place: state.mapName || state.mapId };
        lockFormat(true);
        window.KafJeux?.shot(state.mapId);
        ctx.clearRect(0, 0, view.width, view.height);
        ctx.drawImage(image, 0, 0, view.width, view.height);
        status.textContent = "Photo prise. Prête à garder ?";
        copy.disabled = exportButton.disabled = keepButton.disabled = false;
      } catch {
        lockFormat(false);
        status.textContent = "Impossible de capturer la scène pour le moment.";
      }
    }
    function schedule(session) {
      if (gallery.dataset.open === "true") $(".souvenir-gallery-back", gallery)?.click();
      invalidate();
      state.session = session;
      shoot.disabled = groupOpen.disabled = galleryOpen.disabled = true;
      $(".souvenir-timers", veil).querySelectorAll("button").forEach(button => { button.disabled = true; });
      count.hidden = false;
      const seconds = Math.max(0, Math.ceil((session.at - Date.now()) / 1000));
      count.textContent = seconds ? String(seconds) : "";
      status.textContent = session.ids?.length ? "Photo de groupe. À chacun sa pose !" : "Retardateur en cours.";
    }
    shoot.addEventListener("click", () => {
      if (state.timer) schedule({ at: Date.now() + state.timer * 1000 });
      else { invalidate(); take(); }
    });
    frameToggle.addEventListener("change", invalidate);
    placeToggle.addEventListener("change", invalidate);
    dateToggle.addEventListener("change", invalidate);
    style.addEventListener("change", () => { frameToggle.checked = true; invalidate(); });
    state.schedule = schedule;
    state.cancel = () => {
      if (!state.session?.ids?.length) return;
      clearSession();
      status.textContent = "La photo de groupe a été annulée.";
    };
    // Copie native pour coller la photo dans une discussion, sans téléversement.
    const copy = document.createElement("button");
    const exportButton = $(".souvenir-export", veil), keepButton = $(".souvenir-keep", veil);
    keepButton.addEventListener("click", async () => {
      const shot = state.shot, meta = state.photoMeta;
      if (!shot || !meta) return;
      const { created, mapId, place } = meta;
      const account = String(window.KafPhoto?.account?.() || "local").slice(0, 100);
      keepButton.disabled = true;
      try {
        const blob = await png(shot);
        await galleryRequest("readwrite", store => store.put({ id: `${account}:${created}:${Math.random().toString(36).slice(2)}`, account, created, day: localDay(created), mapId, place, region: regionOf(mapId), width: shot.width, height: shot.height, blob }));
        if (state.close === close && state.shot === shot) status.textContent = "Photo gardée dans ta galerie locale.";
      } catch {
        if (state.close !== close || state.shot !== shot) return;
        keepButton.disabled = false;
        status.textContent = "Impossible d’enregistrer dans la galerie locale.";
      }
    });
    if (window.kafmondeApp && navigator.clipboard?.write && window.ClipboardItem) {
      copy.type = "button";
      copy.textContent = "Copier";
      copy.disabled = true;
      exportButton.before(copy);
      copy.onclick = async () => {
        if (!state.shot) return;
        try {
          const image = png(state.shot);
          await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
          status.textContent = "Photo copiée dans le presse-papiers.";
        } catch { status.textContent = "Copie indisponible. Utilise l’export PNG."; }
      };
    }
    function png(surface) {
      return new Promise((resolve,reject) => surface.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG")), "image/png"));
    }
    exportButton.addEventListener("click", async () => {
      if (!state.shot) return;
      const a = document.createElement("a"); a.download = `kafmonde-souvenir-${new Date().toISOString().replace(/[:.]/g, "-")}.png`;
      try {
        const blob = await png(state.shot);
        if (state.close !== close) return;
        a.href = URL.createObjectURL(blob);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        status.textContent = "Export PNG lancé.";
      } catch { status.textContent = "Export impossible. Reprends la photo."; }
    });
    state.preview = tick;
    $(".souvenir-close", veil).focus();
  }
  function capture(canvas, map) {
    const source = state.source;
    if (!source || state.shot || map.cachee?.()) return;
    state.mapName = map.name || "";
    state.mapId = map.id;
    const frame = performance.now();
    if (frame - state.lastFrame < 1000 / 30 - 1) return;
    state.lastFrame = frame;
    const people = window.KafPhoto?.people?.() || [];
    const signature=JSON.stringify(people.map(p=>[personKey(p),p.name]));
    if(signature!==state.peopleSignature){
      state.peopleSignature=signature;state.updatePeople?.(people);
    }else state.peopleAvailable=people;
    if (state.session?.ids?.length && !state.session.framed) {
      const group = people.filter(person => state.session.ids.includes(personKey(person)));
      if (group.length > 1) {
        const coordinates = group.map(person => person.x);
        state.centerX = (Math.min(...coordinates) + Math.max(...coordinates)) / 2560;
        const levels = group.map(person => person.y);
        state.centerY = (Math.min(...levels) + Math.max(...levels) - 74) / 1440;
        state.session.framed = true;
      }
    }
    const width=Math.min(2560,Math.max(1280,canvas.width));
    const height=Math.round(width*9/16);
    if (source.width !== width) { source.width = width; source.height = height; }
    const c = source.getContext("2d");
    c.fillStyle = "#100c19";
    c.fillRect(0, 0, width, height);
    c.drawImage(canvas, 0, 0, width, height);
    state.frameReady = true;
    state.preview?.();
  }
  function group(session) {
    if (!Number.isFinite(session?.at)) return;
    if (!state.close) open();
    state.schedule?.(session);
  }
  function duo(at) {
    if (state.close) return;
    group({ at });
  }
  function cancelGroup() { state.cancel?.(); }
  window.WorldSouvenir = Object.freeze({ open, capture, duo, group, cancelGroup });
})();
