// Immigré Prod V4 — enhancements for the existing site player and community.
(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const player = get("globalMusicPlayer");
  const bridge = window.ImmigreSiteBridge;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const economy = !!navigator.connection?.saveData;
  const animated = () => !reduced.matches && !economy && !document.hidden;
  const member = () => String(bridge.user()?.id || "");
  const shelf = get("listeningShelf");
  const byId = id => tracks.find(song => song.id === id);
  // Bundled and catalogued versions of the same recording can have different ids.
  // Keep the new id for the next visit without restarting the current player.
  let currentId = "";
  function resolvePlayingSong() {
    const song = bridge.track();
    const previous = currentId;
    currentId = song ? (tracks.find(item => sameSong(item, song))?.id || song.id) : "";
    if (previous && previous !== currentId && previous === mark?.id && song?.id === previous) {
      mark.id = currentId;
      dirty = true;
      persist();
    }
  }
  const clamp = n => Math.max(0, Math.min(1, n));

  // One local slot per member. No audio, profile data or signed media URLs.
  let owner = "", playerOwner = "", enabled = true, mark = null, resume = null;
  let variation = 0, lastSaved = 0, dirty = false, shelfKey = "";
  const storageKey = () => "immigre-v4-listening:" + owner;
  function persist() {
    if (!owner || owner !== member() || !dirty) return;
    try {
      localStorage.setItem(storageKey(), JSON.stringify(enabled ? { mark } : { disabled:true }));
      lastSaved = Date.now();
      dirty = false;
    } catch {
      get("personalStatus").textContent = "Le navigateur ne permet pas d’enregistrer la reprise sur cet appareil.";
    }
  }
  function loadPreferences() {
    let saved;
    try { if (owner) saved = JSON.parse(localStorage.getItem(storageKey())); } catch {}
    enabled = !saved?.disabled;
    const slot = saved?.mark;
    mark = enabled && typeof slot?.id === "string" && Number.isFinite(slot.seconds)
      && Number.isFinite(slot.duration) && slot.seconds >= 6 && slot.duration - slot.seconds > 10
      ? slot : null;
    dirty = false;
    resume = null;
    lastSaved = variation = 0;
    shelfKey = "";
  }
  function controls() {
    get("enableListening").setAttribute("aria-pressed", String(enabled));
    get("enableListening").textContent = enabled ? "Personnalisation activée" : "Personnalisation désactivée";
    get("forgetPosition").disabled = !mark;
  }
  function forget() {
    playerOwner = "";
    resume = mark = null;
    dirty = true;
    persist();
    renderShelf();
  }
  get("enableListening").addEventListener("click", () => {
    enabled = !enabled;
    get("personalStatus").textContent = enabled ? "Ta sélection est activée." : "Sélection masquée et position effacée.";
    forget();
  });
  get("forgetPosition").addEventListener("click", () => {
    get("personalStatus").textContent = "Position effacée. La reprise reviendra au prochain titre écouté.";
    forget();
  });
  get("listeningSettings").addEventListener("click", () => {
    setPage("account");
    get("memberSettings").open = true;
    requestAnimationFrame(() => {
      get("enableListening").focus({preventScroll:true});
      get("personalControls").scrollIntoView({block:"center", behavior:animated() ? "smooth" : "instant"});
    });
  });
  const rotate = get("moreSuggestions");
  rotate.addEventListener("click", () => {
    variation++;
    renderShelf();
  });

  // Score unseen tracks first, then affinities from the last 12 distinct listens.
  // Catalogue relationships are indexed only when a member has a listening history.
  let albumIndex;
  function releases() {
    if (!albumIndex) {
      albumIndex = new Map();
      for (const album of albums) for (const song of playableAlbum(album)) {
        if (!albumIndex.has(song.id)) albumIndex.set(song.id, new Set());
        albumIndex.get(song.id).add(album.id);
      }
    }
    return albumIndex;
  }
  function recommendations(seeds, count) {
    const index = releases();
    const seen = new Set(listeningEvents.map(event => event.id));
    const recently = new Set(seeds.map(song => song.id));
    const first = seeds[0];
    const affinities = new Map();
    seeds.forEach((song, i) => {
      const weight = 1 / (1 + i);
      for (const key of ["tag","account"]) {
        if (!song[key]) continue;
        const k = key + ":" + song[key];
        affinities.set(k, (affinities.get(k) || 0) + weight);
      }
    });
    const selections = [];
    const candidates = tracks.filter(song => !sameSong(song, first) && !isCurrentSong(song))
      .map(song => {
        const related = [...(index.get(song.id) || [])].some(album => index.get(first.id)?.has(album));
        const score = (related ? 6 : 0) + (affinities.get("tag:" + song.tag) || 0) * 2
          + (affinities.get("account:" + song.account) || 0)
          + (song.activeUploadAccount ? .4 : 0) - (recently.has(song.id) ? 20 : seen.has(song.id) ? 8 : 0);
        const reason = related ? "Même album" : seen.has(song.id) || recently.has(song.id) ? "À réécouter"
          : song.account === first.account ? "Même chaîne" : "À découvrir";
        return { song, reason, score };
      }).sort((a,b) => b.score - a.score);
    rotate.hidden = candidates.length <= count;
    const start = variation * count % (candidates.length || 1);
    for (let i = 0; i < candidates.length && selections.length < count; i++) {
      const entry = candidates[(start + i) % candidates.length];
      if (!selections.some(other => sameSong(other.song, entry.song))) selections.push(entry);
    }
    return selections;
  }

  function renderShelf() {
    controls();
    const section = get("homeListening");
    const saved = mark && byId(mark.id);
    const seeds = owner && enabled && owner === member()
      ? [...new Set([saved?.id, ...listeningHistory])].map(byId).filter(Boolean) : [];
    section.hidden = !seeds.length;
    if (section.hidden) {
      shelf.replaceChildren();
      shelfKey = "";
      return;
    }
    const key = JSON.stringify([seeds.map(song => song.id), saved?.id, variation, currentId]);
    if (shelfKey !== key) {
      const selection = recommendations(seeds, saved ? 3 : 4);
      if (saved) selection.unshift({ song:saved, reason:"Reprendre", resume:true });
      section.hidden = selection.length === 0;
      const focus = [...shelf.children].indexOf(document.activeElement);
      shelf.innerHTML = selection.map(({song,reason,resume}) =>
        `<button type="button" class="listen-cut" data-suggestion="${escapeHtml(song.id)}"${resume ? " data-resume" : ""}>
          <img alt="" width="68" height="68" loading="lazy" decoding="async" src="${thumbnailArtwork(song.artwork)}">
          <span><small>${reason}</small><strong>${escapeHtml(song.title)}</strong></span>
          <b aria-hidden="true">▶</b>
        </button>`).join("");
      if (focus !== -1) (shelf.children[focus] || shelf.firstElementChild)?.focus({preventScroll:true});
      shelfKey = key;
    }
    updateMark();
  }
  function updateMark() {
    const button = shelf.querySelector("[data-resume]");
    if (!button || mark?.id !== button.dataset.suggestion) return;
    const live = currentId === mark.id && playerOwner === owner && bridge.playing();
    const text = (live ? "En écoute · " : "Reprendre à ") + formatMediaTime(mark.seconds);
    const label = button.querySelector("small");
    if (label.textContent === text) return;
    label.textContent = text;
    button.classList.toggle("live", live);
    button.querySelector("b").textContent = live ? "↗" : "▶";
    button.style.setProperty("--elapsed", clamp(mark.seconds / mark.duration));
    button.setAttribute("aria-label", (live ? "Ouvrir la platine" : text) + " · " + button.querySelector("strong").textContent);
  }
  shelf.addEventListener("click", event => {
    const button = event.target.closest("[data-suggestion]");
    if (!button || !enabled || !owner || owner !== member()) return;
    const song = byId(button.dataset.suggestion);
    if (!song) return;
    const saved = button.hasAttribute("data-resume") && song.id === mark?.id;
    if (saved && isCurrentSong(song) && playerOwner === owner && bridge.duration() > 0) {
      player.classList.remove("is-collapsed");
      if (bridge.playing()) get("deckLaunch")?.click();
      else toggleActiveTrackPlayback();
      return;
    }
    resume = saved ? {...mark, until:Date.now() + 20000} : null;
    leaveStation();
    playCatalogTrack(song, {restart:true});
  });
  let tick = -1;
  window.addEventListener("immigre:player-progress", ({detail}) => {
    const {trackId, current, duration, playing} = detail;
    if (!trackId || !(duration > 0) || !Number.isFinite(duration) || !Number.isFinite(current)) return;
    if (trackId !== bridge.track()?.id) return;
    if (playing && resume && resume.id === trackId && playerOwner === owner && owner === member()) {
      const pending = resume;
      resume = null; // seek emits the progress event synchronously.
      if (Date.now() < pending.until && pending.seconds < duration - 10) {
        bridge.seek(pending.seconds);
        return;
      }
    }
    if (Math.floor(current) !== tick) {
      tick = Math.floor(current);
      if (!document.hidden) updateSharedProgress(current, duration);
    }
    if (!owner || playerOwner !== owner || member() !== owner || !enabled || !playing) return;
    if (duration - current <= 10) {
      if (mark?.id === currentId) {
        mark = null;
        dirty = true;
        persist();
        renderShelf();
      }
      return;
    }
    if (current < 6) return;
    const changed = mark?.id !== currentId;
    if (!changed && mark.seconds === Math.floor(current) && mark.duration === duration) return;
    mark = {id:currentId, seconds:Math.floor(current), duration};
    dirty = true;
    if (changed || Date.now() - lastSaved >= 5000) persist();
    if (changed) renderShelf();
    else if (!document.hidden && document.body.dataset.page === "home") updateMark();
  });
  window.addEventListener("pagehide", persist);

  // Both the app and the site use the public profile fields. Never send an
  // untouched field: the lightweight session response may omit either one.
  const banner = get("bannerPreview");
  const fileInput = get("bannerFile");
  const removeBanner = get("removeBanner");
  const pick = get("featuredSong");
  const status = get("sleeveStatus");
  const editForm = get("communityProfileForm");
  let draft;
  function showBanner(src) {
    banner.hidden = removeBanner.hidden = !src;
    get("bannerAction").textContent = src ? "Changer l’image" : "Choisir une image";
    if (src) banner.src = src;
    else banner.removeAttribute("src");
  }
  function populateSongs(value) {
    const list = [...tracks].sort((a,b) => a.title.localeCompare(b.title,"fr"));
    const options = [new Option("Aucun titre","")];
    if (value && !byId(value)) options.push(new Option("Titre actuel · hors catalogue", value));
    for (const [i,song] of list.entries()) {
      const duplicate = list[i-1]?.title === song.title || list[i+1]?.title === song.title;
      options.push(new Option(duplicate && song.account ? song.title + " · " + song.account : song.title, song.id));
    }
    pick.replaceChildren(...options);
    pick.value = value || "";
  }
  async function openEditor() {
    if (!member() || draft?.id === member()) return;
    const editing = draft = { id:member(), changes:{}, cropping:false };
    status.textContent = "";
    populateSongs("");
    showBanner("");
    try {
      const data = await communityApi(null, "?view=profile&userId=" + encodeURIComponent(editing.id));
      if (draft !== editing || member() !== editing.id) return;
      if (String(data.profile?.id) !== editing.id) throw new Error();
      const { bannerUrl, profileTrackId } = data.profile;
      if (!("bannerUrl" in editing.changes)) showBanner(bannerUrl);
      if (!("profileTrackId" in editing.changes)) populateSongs(profileTrackId);
    } catch {
      if (draft === editing) status.textContent = "Aperçu indisponible. Tes choix actuels seront conservés si tu ne les modifies pas.";
    }
  }
  function profileChanges() {
    if (draft?.cropping) throw new Error("Termine le recadrage de ta bannière.");
    return draft?.id === member() ? draft.changes : {};
  }
  function profileSaved() {
    draft = null;
    fileInput.value = "";
    status.textContent = "";
    showBanner("");
    pick.replaceChildren(new Option("Aucun titre",""));
  }
  pick.addEventListener("change", () => {
    if (draft) draft.changes.profileTrackId = pick.value;
  });
  removeBanner.addEventListener("click", () => {
    if (!draft) return;
    draft.changes.bannerUrl = "";
    showBanner("");
    status.textContent = "Bannière retirée à l’enregistrement.";
    fileInput.focus();
  });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    const editing = draft;
    fileInput.value = "";
    if (!file || !editing || editing.cropping) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024) {
      status.textContent = "Choisis une image JPG, PNG ou WebP de 12 Mo maximum.";
      return;
    }
    editing.cropping = true;
    status.textContent = "";
    try {
      const src = await window.ImmigreCropper.open(file, {
        modal:true, aspect:3, width:1200, height:400, title:"Recadre ta bannière", maxLength:440000
      });
      if (editing !== draft || member() !== editing.id) return;
      editing.changes.bannerUrl = src;
      showBanner(src);
      status.textContent = "Enregistre le profil pour publier ta bannière.";
    } catch (error) {
      if (draft === editing && error.name !== "AbortError") status.textContent = "Impossible de recadrer cette image. Essaie une autre photo.";
    } finally {
      editing.cropping = false;
      if (draft === editing) fileInput.focus({preventScroll:true});
    }
  });
  function profile(data) {
    const heading = get("profileDetail")?.querySelector(".profile-detail-heading");
    if (!heading) return;
    if (data.bannerUrl) {
      const strip = new Image(1200,400);
      strip.alt = "";
      strip.className = "profile-strip";
      strip.decoding = "async";
      strip.onerror = () => strip.remove();
      strip.src = data.bannerUrl;
      heading.prepend(strip);
    }
    if (data.profileTrackId) {
      const featured = document.createElement("section");
      featured.className = "profile-featured";
      featured.innerHTML = '<h2>Titre du moment</h2>' + socialSharedTrackMarkup(data.profileTrackId);
      heading.querySelector(".profile-detail-actions").before(featured);
      paintSocial();
    }
  }
  function react(button) {
    if (!animated() || !button.animate) return;
    const icon = button.querySelector("img");
    if (!icon) return;
    const rect = icon.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight || !rect.width) return;
    const burst = document.createElement("div");
    burst.className = "reaction-burst";
    burst.setAttribute("aria-hidden", "true");
    burst.style.left = rect.left + rect.width / 2 + "px";
    burst.style.top = rect.top + rect.height / 2 + "px";
    document.body.append(burst);
    for (let i = -3; i <= 3; i++) {
      const spark = i % 2 ? document.createElement("i") : icon.cloneNode(false);
      if (spark.tagName === "IMG") spark.loading = "eager";
      burst.append(spark);
      const x = i * 19;
      const y = 98 - i * i * 6;
      spark.animate([
        { opacity:0, transform:"translate(-50%,-50%) scale(.36)" },
        { opacity:1, offset:.2 },
        { opacity:1, offset:.55, transform:"translate(" + (x * .8 - 10) + "px," + (-y * .85) + "px) rotate(" + x + "deg)" },
        { opacity:0, transform:"translate(" + x + "px," + (-y) + "px) scale(.5) rotate(" + (x * 1.4) + "deg)" }
      ], {duration:640 - 30 * Math.abs(i), easing:"cubic-bezier(.15,.55,.44,1)", fill:"both"});
    }
    setTimeout(() => burst.remove(), 680);
  }
  let shared = [];
  function updateSharedProgress(seconds, duration) {
    if (!shared.length) return;
    const elapsed = duration > 0 ? clamp(seconds / duration) : 0;
    for (const button of shared) button.style.setProperty("--elapsed", elapsed.toFixed(4));
  }
  function paintSocial() {
    for (const button of shared) {
      button.classList.remove("now-playing");
      button.style.removeProperty("--elapsed");
      button.setAttribute("aria-label", "Lire " + button.querySelector("strong").textContent);
      button.querySelector("b").textContent = "▶";
    }
    const song = bridge.track();
    shared = song && !player.hidden
      ? Array.from(document.querySelectorAll(".social-shared-track")).filter(button => button.dataset.playTrack === currentId) : [];
    for (const button of shared) {
      const playing = bridge.playing();
      button.classList.toggle("now-playing", playing);
      button.setAttribute("aria-label", (playing ? "Pause · " : "Reprendre · ") + song.title);
      button.querySelector("b").textContent = playing ? "Ⅱ" : "▶";
    }
    updateSharedProgress(bridge.position(),bridge.duration());
  }

  // Sample a tiny thumbnail, picking a cluster instead of averaging the whole
  // image to grey. The lighting stays warm if the image cannot be sampled.
  const palette = new Map();
  const cover = get("globalPlayerArtwork");
  let artKey = "";
  function dominantHue(image) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const context = canvas.getContext("2d", {willReadFrequently:true});
    context.drawImage(image, 0, 0, 24, 24);
    const pixels = context.getImageData(0,0,24,24).data;
    const weights = new Float32Array(24);
    for (let i=0; i<pixels.length; i+=4) {
      const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
      const high=Math.max(r,g,b), low=Math.min(r,g,b), range=high-low;
      if (pixels[i+3] < 180 || range < 22 || high < 54) continue;
      const sector = high === r ? (g-b)/range : high === g ? 2+(b-r)/range : 4+(r-g)/range;
      const bin = (Math.round(sector * 4)+24)%24;
      weights[bin] += range * (1-Math.abs(255-high-low)/360);
    }
    const best = Math.max(...weights);
    return best ? weights.indexOf(best) * 15 : 39;
  }
  function applyHue(hue) {
    player.style.setProperty("--cover-hue", hue);
    player.style.setProperty("--groove-light", "hsl(" + hue + " 94% 81%)");
  }
  async function lightDeck(song) {
    const src = song?.artwork || "";
    if (src === artKey) return;
    artKey = src;
    if (palette.has(src)) return applyHue(palette.get(src));
    applyHue(39);
    if (!src || economy) return;
    try {
      const url = new URL(src, location.href);
      let image = cover;
      if (url.origin !== location.origin) {
        if (url.protocol !== "https:" || !url.hostname.endsWith(".sndcdn.com")) return;
        image = new Image();
        image.crossOrigin = "anonymous";
        image.referrerPolicy = "no-referrer";
        image.fetchPriority = "low";
        image.src = soundCloudArtworkSize(src,"large");
      }
      await image.decode();
      if (src !== artKey) return;
      const hue = dominantHue(image);
      if (palette.size >= 24) palette.delete(palette.keys().next().value);
      palette.set(src, hue);
      applyHue(hue);
    } catch { /* The original gold is also the offline and CORS fallback. */ }
  }

  // Scroll depth runs only while the physical sleeve is actually in view.
  const art = document.querySelector(".pressing-art");
  let frame = 0, inView = false;
  function depth() {
    frame = 0;
    const offset = inView && animated() && document.body.dataset.page === "home"
      ? Math.min(1, Math.max(0, window.scrollY) / Math.max(1,art.offsetHeight)) : 0;
    art.style.setProperty("--depth", offset.toFixed(3));
  }
  function queueDepth() {
    if (!frame && inView && animated()) frame = requestAnimationFrame(depth);
  }
  if ("IntersectionObserver" in window && !economy) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      depth();
      if (inView) window.addEventListener("scroll",queueDepth,{passive:true});
      else window.removeEventListener("scroll",queueDepth);
    }).observe(art);
    const reveal = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        reveal.unobserve(target);
        if (!animated() || !target.animate) continue;
        target.animate([{opacity:.42,translate:"0 20px"},{opacity:1,translate:"0 0"}],
          {duration:520,easing:"cubic-bezier(.16,.76,.22,1)"});
      }
    },{rootMargin:"0px 0px -24px"});
    document.querySelectorAll("#homePage :is(.label-shelf,.label-links,.label-app,.pressing-vote)").forEach(el => reveal.observe(el));
    reduced.addEventListener("change", depth);
  }
  function refresh(catalog = false) {
    if (catalog) {
      resolvePlayingSong();
      shelfKey = "";
      albumIndex = null;
      if (draft) populateSongs(pick.value);
      for (const slot of document.querySelectorAll("[data-pending-song]")) {
        const id = slot.dataset.pendingSong;
        if (byId(id)) slot.outerHTML = socialSharedTrackMarkup(id);
      }
      paintSocial();
    }
    renderShelf();
  }
  function track(song) {
    persist();
    resolvePlayingSong();
    playerOwner = owner && enabled && owner === member() && song ? owner : "";
    if (resume?.id !== song?.id) resume = null;
    tick = -1;
    lightDeck(song);
    paintSocial();
    if (mark || !get("homeListening").hidden) renderShelf();
  }
  function playing(on) {
    if (!on) persist();
    updateMark();
    paintSocial();
  }
  function session() {
    if (member() !== owner) {
      owner = member();
      playerOwner = "";
      profileSaved();
      get("personalStatus").textContent = "";
      loadPreferences();
    }
    renderShelf();
  }
  window.addEventListener("immigre:site-user", session);
  window.addEventListener("storage", event => {
    if (!owner || (event.key !== storageKey() && event.key !== null)) return;
    // Keep this tab's active playhead. Opt-out and deletion still propagate.
    if (event.newValue && playerOwner === owner && bridge.playing()) {
      try {
        const saved = JSON.parse(event.newValue);
        if (!saved.disabled && saved.mark) return;
      } catch {}
    }
    loadPreferences();
    if (!enabled || !mark) playerOwner = "";
    renderShelf();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) persist();
    else {
      updateMark();
      updateSharedProgress(bridge.position(),bridge.duration());
      queueDepth();
    }
  });
  window.ImmigreStudio = {refresh, track, playing, profile, profileChanges, profileSaved, openEditor, react, paintSocial, home:updateMark};
  session();
  if (bridge.track()) track(bridge.track());
})();
