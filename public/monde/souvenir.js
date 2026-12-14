/* Appareil photo libre du Kafmonde. Indépendant de la séance du Photomaton. */
(() => {
  "use strict";
  const FILTERS = [
    ["normal", "Naturel", "none"], ["mono", "N&B", "grayscale(1)"],
    ["sepia", "Sépia", "sepia(.85) contrast(1.05)"], ["pop", "Pop", "saturate(1.65) contrast(1.08)"],
    ["cool", "Froid", "saturate(1.15) hue-rotate(16deg)"],
  ];
  const state = { zoom: 1, filter: FILTERS[0], timer: 3, preview: null, shot: null, close: null, mapName: "" };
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
    state.filter = FILTERS[0];
    state.timer = 3;
    state.mapName = "";
    state.frameReady = false;
    let centerX = 0.5, centerY = 0.5;
    let grip;
    const live = document.createElement("canvas");
    const previousFocus = document.activeElement;
    state.lastFrame = -Infinity;
    state.source = live;
    if (!$("#mondeCanvas")) { state.source = null; return; }
    const veil = document.createElement("div"); veil.className = "souvenir-veil";
    veil.innerHTML = `<section class="souvenir-dialog" role="dialog" aria-modal="true" aria-labelledby="souvenir-title"><header><div><span class="souvenir-kicker">KAFMONDE · SOUVENIR</span><h2 id="souvenir-title">L’instant présent</h2></div><button class="souvenir-close" type="button" aria-label="Fermer">×</button></header><canvas class="souvenir-view" width="1280" height="720" aria-label="Aperçu de la photo"></canvas><div class="souvenir-tools"><label class="souvenir-zoom">Cadrage <input class="souvenir-range" type="range" min="1" max="2.5" step="0.01" value="1" aria-label="Zoom du cadrage"><output>1,0×</output></label><div class="souvenir-control"><span>Filtre</span><div class="souvenir-filters" role="group" aria-label="Filtre photo"></div></div><div class="souvenir-control"><span>Retardateur</span><div class="souvenir-timers" role="group" aria-label="Retardateur"></div></div><fieldset class="souvenir-meta"><legend>Sur la photo</legend><label><input class="souvenir-frame-toggle" type="checkbox" checked> Cadre Immigré</label><label><input class="souvenir-place-toggle" type="checkbox" checked> Nom du lieu</label><label><input class="souvenir-date-toggle" type="checkbox" checked> Date</label></fieldset><div class="souvenir-control souvenir-poses"><span>Pose</span><div class="souvenir-pose-groups"></div></div></div><footer><p class="souvenir-status" role="status">Ajuste le cadre et choisis une pose.</p><button class="souvenir-shoot" type="button">Prendre la photo</button><button class="souvenir-export" type="button" disabled>Exporter en PNG</button></footer></section>`;
    document.body.append(veil);
    const root = document.documentElement;
    root.classList.add("souvenir-open");
    const view = $(".souvenir-view", veil), ctx = view.getContext("2d");
    const zoom = $(".souvenir-range", veil), output = $("output", veil), status = $(".souvenir-status", veil);
    const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });
    let dateLabel = dateFormat.format(new Date()), dateCheckedAt = performance.now();
    view.style.cursor = "grab";
    view.onpointerdown = e => {
      view.setPointerCapture(e.pointerId);
      grip = { x: e.clientX, y: e.clientY, centerX, centerY };
    };
    view.onlostpointercapture = () => { grip = null; };
    view.onpointermove = e => {
      if (!grip || state.shot) return;
      const edge = 0.5 / state.zoom;
      const scale = Math.min(view.clientWidth / 16, view.clientHeight / 9) * state.zoom;
      centerX = Math.max(edge, Math.min(1 - edge, grip.centerX + (grip.x - e.clientX) / (16 * scale)));
      centerY = Math.max(edge, Math.min(1 - edge, grip.centerY + (grip.y - e.clientY) / (9 * scale)));
    };
    const close = () => { state.duoAt = 0; state.source = null; state.shot = null; state.preview = null; state.close = null; root.classList.remove("souvenir-open"); veil.remove(); document.removeEventListener("keydown", onKey, true); if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true}); };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if (e.key === "Tab") {
        const tabbable = [...veil.querySelectorAll("button:enabled,input:enabled")].filter(el => el.getClientRects().length);
        const first = tabbable[0], last = tabbable.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
      // Les flèches du zoom et les raccourcis ne doivent pas déplacer le personnage.
      e.stopPropagation();
    };
    state.close = close; state.shot = null;
    $(".souvenir-close", veil).addEventListener("click", close);
    veil.addEventListener("click", (e) => { if (e.target === veil) close(); });
    document.addEventListener("keydown", onKey, true);
    zoom.addEventListener("input", () => { state.zoom = Number(zoom.value); output.value = `${state.zoom.toFixed(1).replace(".", ",")}×`; state.shot = null; copy.disabled = exportButton.disabled = true; });
    const frameToggle = $(".souvenir-frame-toggle", veil), placeToggle = $(".souvenir-place-toggle", veil), dateToggle = $(".souvenir-date-toggle", veil);
    const stamp = () => {
      if (performance.now() - dateCheckedAt > 60_000) { dateLabel = dateFormat.format(new Date()); dateCheckedAt = performance.now(); }
      return { place: placeToggle.checked ? state.mapName : "", date: dateToggle.checked ? dateLabel : "" };
    };
    function decorate(target, width, height, meta) {
      const c = target;
      const scale = width / 1280;
      c.save(); c.scale(scale, scale);
      if (frameToggle.checked) {
        c.lineWidth = 3; c.strokeStyle = "rgba(255, 210, 62, .96)"; c.strokeRect(18, 18, 1244, 684);
        c.lineWidth = 1; c.strokeStyle = "rgba(255, 244, 200, .7)"; c.strokeRect(25, 25, 1230, 670);
        c.fillStyle = "rgba(18, 12, 31, .76)"; c.fillRect(28, 28, 360, 42);
        c.fillStyle = "#ffe28a"; c.font = "800 17px system-ui, sans-serif"; c.textAlign = "left"; c.textBaseline = "middle";
        c.fillText("✦  IMMIGRÉ PRODUCTION", 42, 49);
        c.fillStyle = "rgba(255, 210, 62, .95)";
        for (const [x, y] of [[34, 34], [1246, 34], [34, 686], [1246, 686]]) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
      }
      if (meta.place || meta.date) {
        c.fillStyle = "rgba(18, 12, 31, .76)"; c.fillRect(28, 650, 1224, 42);
        c.font = "700 16px system-ui, sans-serif"; c.textBaseline = "middle";
        if (meta.place) { c.textAlign = "left"; c.fillStyle = "#fff7e2"; c.fillText(meta.place, 44, 671, 820); }
        if (meta.date) { c.textAlign = "right"; c.fillStyle = "#ffe28a"; c.fillText(meta.date, 1236, 671, 360); }
      }
      c.restore();
    }
    function paint(source = live, target = ctx) {
      const sw = source.width, sh = source.height, width = target.canvas.width, height = target.canvas.height, ratio = width / height;
      let cw = sw, ch = cw / ratio;
      if (ch > sh) { ch = sh; cw = ch * ratio; }
      cw /= state.zoom; ch /= state.zoom;
      const sx = Math.max(0, Math.min(sw - cw, sw * centerX - cw / 2));
      const sy = Math.max(0, Math.min(sh - ch, sh * centerY - ch / 2));
      target.save(); target.clearRect(0, 0, view.width, view.height);
      target.filter = state.filter[2];
      target.drawImage(source, sx, sy, cw, ch, 0, 0, width, height);
      target.restore();
      decorate(target, width, height, stamp());
    }
    function tick() {
      if (state.close !== close) return;
      if (state.shot) return;
      try { paint(); } catch { status.textContent = "Le viseur n’est pas encore prêt."; }
    }
    function selectGroup(container, items, run, emoji = (x) => x) {
      for (const [i, item] of items.entries()) {
        if (!item) continue;
        const b = button(emoji(item, i), () => { state.shot = null; copy.disabled = exportButton.disabled = true; run(i); status.textContent = `${item.label || item.name || "Pose"} sélectionnée.`; });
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
      const b = button(f[1], () => { state.filter = f; state.shot = null; copy.disabled = exportButton.disabled = true; status.textContent = "Filtre appliqué."; });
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
    $(".souvenir-shoot", veil).addEventListener("click", async (e) => {
      state.shot = null;
      copy.disabled = exportButton.disabled = true;
      const shoot = e.currentTarget; shoot.disabled = true;
      for (let left = state.timer; left > 0; left -= 1) { status.textContent = `Photo dans ${left}…`; await new Promise((resolve) => setTimeout(resolve, 1000)); if (state.close !== close) return; }
      try {
        if (!state.frameReady) throw Error("Carte indisponible");
        const image = document.createElement("canvas"); image.width = 2560; image.height = 1440;
        paint(live, image.getContext("2d")); state.shot = image;
        window.KafJeux?.shot(state.mapId);
        ctx.clearRect(0, 0, view.width, view.height); ctx.drawImage(image, 0, 0, view.width, view.height);
        status.textContent = "Photo prise. Prête à garder ?"; copy.disabled = exportButton.disabled = false;
      } catch { status.textContent = "Impossible de capturer la scène pour le moment."; }
      shoot.disabled = false;
    });
    // Copie native pour coller la photo dans une discussion, sans téléversement.
    const copy = document.createElement("button");
    const exportButton = $(".souvenir-export", veil);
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
    const width = Math.min(2560, Math.max(1280, canvas.width));
    const height = Math.round(width * 9 / 16);
    if (source.width !== width) { source.width = width; source.height = height; }
    const c = source.getContext("2d");
    c.fillStyle = "#100c19";
    c.fillRect(0, 0, width, height);
    c.drawImage(canvas, 0, 0, width, height);
    state.frameReady = true;
    state.preview?.();
    if (state.duoAt && Date.now() >= state.duoAt) {
      state.duoAt = 0;
      const veil = $(".souvenir-veil");
      if (veil) {
        $(".souvenir-timers button:last-child",veil).click();
        $(".souvenir-shoot",veil).click();
      }
    }
  }
  function duo(at) {
    if (state.close) return;
    open();
    if (state.close) state.duoAt = at;
  }
  window.WorldSouvenir = Object.freeze({ open, capture, duo });
})();
