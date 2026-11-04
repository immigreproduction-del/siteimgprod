const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const fallbackTracks = [
  { id: "prod2-cykablyat", title: "СУКА БЛЯТЬ", account: "Immigré Production 2", accountNumber: 2, date: "2026-05-10T14:11:19Z", plays: 16, artwork: "https://i1.sndcdn.com/artworks-z82aoXQv6EEEbKRy-w0cMWw-t500x500.jpg", srcUrl: "https://soundcloud.com/immigreproduction2/cykablyat" },
  { id: "prod2-fxximmigreprod", title: "FXXK IMMIGRE PROD", account: "Immigré Production 2", accountNumber: 2, date: "2026-05-10T02:05:38Z", plays: 20, artwork: "https://i1.sndcdn.com/artworks-yvqDPpD6EMyWFLMF-peJw0w-t500x500.png", srcUrl: "https://soundcloud.com/immigreproduction2/fxximmigreprod" },
  { id: "prod1-alerte-k", title: "Alerte K", account: "Immigré Production", accountNumber: 1, date: "2025-02-28T15:13:41Z", plays: 16, artwork: "https://i1.sndcdn.com/artworks-2zVetFPNUMd5DPSV-1mqSTw-t500x500.png", srcUrl: "https://soundcloud.com/immigreproduction/alerte-k" },
  { id: "prod1-team-sexe", title: "TEAM SEXE (speed lo-fi beats)", account: "Immigré Production", accountNumber: 1, date: "2025-02-28T15:12:28Z", plays: 12, artwork: "https://i1.sndcdn.com/artworks-TjzmLonko8DUxXYc-yuNxHQ-t500x500.jpg", srcUrl: "https://soundcloud.com/immigreproduction/team-sexe-speed-lo-fi-beats" },
];

const albums = [
  { title: "Kronikes Anciennes", year: "Album", url: "https://soundcloud.com/immigreproduction2/sets/kronikes-anciennes", artwork: "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", description: "Les archives qui ont forgé l'univers.", accent: "green" },
  { title: "Summer Mix 2026", year: "2026", url: "https://soundcloud.com/immigreproduction2/sets/summer-mix-2026", artwork: "https://i1.sndcdn.com/artworks-KQD4rcbmOMr50N8X-nfZByg-t500x500.jpg", description: "Les remixes et les sorties de l'été.", accent: "orange" },
];

const fallbackProducts = [
  { name: "Kronikes Anciennes album", kind: "Kronikes Anciennes", price: "24,99 EUR", image: "../assets/kronikesanciennes/kronikes-1.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes t-shirt", kind: "Kronikes Anciennes", price: "39,99 EUR", image: "../assets/kronikesanciennes/kronikes-2.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes hoodie", kind: "Kronikes Anciennes", price: "79,99 EUR", image: "../assets/kronikesanciennes/kronikes-3.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes mug", kind: "Kronikes Anciennes", price: "19,99 EUR", image: "../assets/kronikesanciennes/kronikes-4.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Summer Mix 2026 album", kind: "Album", price: "24,99 EUR", image: "../assets/merch/merch-1.png", description: "album immigré prod" },
  { name: "T-shirt Immigré Prod", kind: "Merch", price: "39,99 EUR", image: "../assets/merch/merch-2.png", description: "t-shirt immigré prod" },
  { name: "Hoodie Immigré Prod", kind: "Merch", price: "79,99 EUR", image: "../assets/merch/merch-3.png", description: "hoodie immigré prod" },
  { name: "Mug Immigré Prod", kind: "Merch", price: "14,99 EUR", image: "../assets/merch/merch-4.png", description: "mug immigré prod" },
];

const clips = [
  { title: "OUGA x REVIVE V2", tag: "Clip 01", creator: "Clip officiel", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1786977116/OUGA_x_REVIVE_V2_CLIP_OFFICIEL__1_npmqux.mp4" },
  { title: "No Al Marj No Party (Official Lyrics)", tag: "Clip 02", creator: "Official Lyrics Video", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1786465204/Immigr%C3%A9_Prod_-_No_Al_Marj_No_Party_Official_Lyric_Video__1_dcbti0.mp4" },
  { title: "L'armée est en marche", tag: "Clip 03", creator: "Montage officiel", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1778699804/larmee-est-en-marche_ju4a7i.mp4" },
  { title: "Le médecin Sky James", tag: "Clip 04", creator: "Clip officiel", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1778699194/medecin-sky-james_gnamme.mp4" },
  { title: "Sup_NoNo Outrun", tag: "Clip 05", creator: "Feat Kavinsky", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1778699195/sup-nono-outrun_aichii.mp4" },
  { title: "Sky James en folie", tag: "Clip 06", creator: "mr_skyfalltv", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1778700201/skyjamesenfolie_nev0pg.mp4" },
  { title: "Une bière de pression", tag: "Clip 07", creator: "Clip officiel", src: "https://res.cloudinary.com/dsgdvjsxr/video/upload/v1778701016/bieredepression_aepzvx.mp4" },
];
const directOnlyClipIds = new Set([
  "dcbti0",
  "larmee-est-en-marche_ju4a7i",
  "skyjamesenfolie_nev0pg",
  "bieredepression_aepzvx",
]);

const state = {
  route: "home",
  tracks: [],
  products: [],
  filteredTracks: [],
  playerList: [],
  playerIndex: -1,
  currentTrack: null,
  widget: null,
  widgetReady: false,
  isPlaying: false,
  nativeAudio: false,
  muted: localStorage.getItem("immigre-app-muted") === "true",
  playbackToken: 0,
  playRequested: false,
  loadingTrack: false,
  volume: Number(localStorage.getItem("immigre-app-volume") || 72),
  cart: JSON.parse(localStorage.getItem("immigre-app-cart") || "[]"),
  game: { active: false, score: 0, time: 30, timer: null },
};

let deferredInstallPrompt = null;
let lastDataLoadedAt = 0;
let dataRefreshPromise = null;

const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
const formatDate = (value) => new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
const formatPrice = (value) => String(value || "0,00 EUR");
const trackPlayerUrl = (url) => `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23ff6843&auto_play=true&hide_related=true&show_comments=false&show_user=false&show_reposts=false&show_teaser=false&visual=false`;
const compatibleVideoUrl = (url) => String(url).replace("/video/upload/", "/video/upload/f_mp4,vc_h264,ac_aac,fl_progressive,q_auto/");
const clipPosterUrl = (url) => [...directOnlyClipIds].some((id) => String(url).includes(id)) ? "" : compatibleVideoUrl(url).replace(".mp4", ".jpg").replace("f_mp4,vc_h264,ac_aac,fl_progressive,q_auto", "so_0,f_jpg,q_auto");
const clipFallbackUrl = (url) => {
  const value = String(url || "");
  return [...directOnlyClipIds].some((id) => value.includes(id)) ? "" : compatibleVideoUrl(value);
};
const assetUrl = (value) => { const source = String(value || ""); if (/^(?:https?:|data:|\/)/i.test(source)) return source; return source.startsWith("assets/") ? `../${source}` : source; };

function toast(message) {
  const element = $("#appToast");
  element.textContent = message;
  element.classList.add("is-visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("is-visible"), 2800);
}

function setRoute(route) {
  const target = $("#view-" + route) ? route : "home";
  const previousRoute = state.route;
  state.route = target;
  document.body.classList.toggle("player-open", target === "player");
  $$(".app-view").forEach((view) => view.classList.toggle("is-active", view.dataset.view === target));
  const musicNavButton = $("#musicNavButton");
  if (musicNavButton) {
    musicNavButton.querySelector("small").textContent = state.currentTrack ? "Lecteur" : "Musique";
    musicNavButton.classList.toggle("is-active", state.currentTrack ? ["music", "player"].includes(target) : target === "music");
  }
  $$("[data-route]").forEach((button) => {
    if (button === musicNavButton) return;
    button.classList.toggle("is-active", button.dataset.route === target && button.classList.contains("bottom-nav-button"));
  });
  $("#moreSheet").hidden = true;
  if (previousRoute !== target) window.scrollTo({ top: 0, behavior: "auto" });
  if (target === "cart") renderCart();
}

function renderHome() {
  const first = state.tracks[0];
  $("#homeTrackCount").textContent = state.tracks.length || "0";
  $("#homeFeaturedTitle").textContent = first?.title || "Les dernières sorties";
  $("#homeFeaturedName").textContent = first?.title || "Le catalogue se prépare";
  $("#homeFeaturedAccount").textContent = first?.account || "Immigré Production";
  $("#homeFeaturedDate").textContent = first?.date ? formatDate(first.date) : "Catalogue dynamique";
  $("#homeFeaturedArtwork").src = first?.artwork || "../assets/logos/immigre-production-logo-poster.png";
  $("#homeFeaturedTrack").onclick = () => first && playTrack(first, state.tracks, 0);
  $("#syncState").textContent = `${state.tracks.length} titres synchronisés`;
}

function renderMusic() {
  const search = $("#musicSearch").value.trim().toLocaleLowerCase("fr");
  state.filteredTracks = state.tracks.filter((track) => !search || `${track.title} ${track.account}`.toLocaleLowerCase("fr").includes(search));
  $("#appTrackGrid").innerHTML = state.filteredTracks.length ? state.filteredTracks.map((track, index) => `
    <article class="track-card">
      <div class="track-card-art"><img loading="lazy" decoding="async" src="${escapeHtml(track.artwork || "../assets/logos/immigre-production-logo-poster.png")}" alt="Pochette de ${escapeHtml(track.title)}" /><button class="track-play" type="button" data-play-track="${escapeHtml(track.id)}" aria-label="Lire ${escapeHtml(track.title)}">▶</button></div>
      <div class="track-card-body"><small>${escapeHtml(track.account || "Immigré Production")}</small><strong>${escapeHtml(track.title)}</strong><span>${formatDate(track.date)} · ${Number(track.plays || 0).toLocaleString("fr-FR")} écoutes</span><button class="track-add" type="button" data-add-track="${escapeHtml(track.id)}">＋ Ajouter à la file</button></div>
    </article>`).join("") : `<div class="empty-state">Aucun titre trouvé.</div>`;
  const activateTrack = (element, event) => {
    event.stopPropagation();
    const id = element.dataset.playTrack || element.querySelector("[data-play-track]")?.dataset.playTrack;
    const track = state.tracks.find((item) => item.id === id);
    if (track) playTrack(track, state.filteredTracks, state.filteredTracks.indexOf(track));
  };
  const trackGestures = new WeakMap();
  const beginTrackGesture = (element, event) => {
    trackGestures.set(element, { x: event.clientX, y: event.clientY, moved: false });
  };
  const moveTrackGesture = (element, event) => {
    const gesture = trackGestures.get(element);
    if (!gesture) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 12) gesture.moved = true;
  };
  const endTrackGesture = (element, event) => {
    const gesture = trackGestures.get(element);
    trackGestures.delete(element);
    if (!gesture || gesture.moved) return;
    element.dataset.activatedAt = String(Date.now());
    event.preventDefault();
    activateTrack(element, event);
  };
  const cancelTrackGesture = (element) => trackGestures.delete(element);
  const handleTrackClick = (element, event) => {
    if (Number(element.dataset.activatedAt || 0) > Date.now() - 700) return;
    activateTrack(element, event);
  };
  $$('[data-play-track]').forEach((button) => {
    button.addEventListener("pointerdown", (event) => beginTrackGesture(button, event));
    button.addEventListener("pointermove", (event) => moveTrackGesture(button, event));
    button.addEventListener("pointerup", (event) => endTrackGesture(button, event));
    button.addEventListener("pointercancel", () => cancelTrackGesture(button));
    button.addEventListener("click", (event) => handleTrackClick(button, event));
  });
  $$(".track-card-art").forEach((art) => {
    art.addEventListener("pointerdown", (event) => { if (!event.target.closest("button")) beginTrackGesture(art, event); });
    art.addEventListener("pointermove", (event) => { if (!event.target.closest("button")) moveTrackGesture(art, event); });
    art.addEventListener("pointerup", (event) => { if (!event.target.closest("button")) endTrackGesture(art, event); });
    art.addEventListener("pointercancel", () => cancelTrackGesture(art));
    art.addEventListener("click", (event) => { if (!event.target.closest("button")) handleTrackClick(art, event); });
  });
  $$("[data-add-track]").forEach((button) => button.addEventListener("click", () => { const track = state.tracks.find((item) => item.id === button.dataset.addTrack); if (track) { state.playerList.push(track); toast(`${track.title} ajouté à la file`); } }));
  renderAlbums();
}

function renderAlbums() {
  $("#appAlbumGrid").innerHTML = albums.map((album) => `<article class="album-card"><img loading="lazy" src="${escapeHtml(album.artwork)}" alt="Pochette ${escapeHtml(album.title)}" /><div><small>${escapeHtml(album.year)}</small><h2>${escapeHtml(album.title)}</h2><p>${escapeHtml(album.description)}</p><a class="action-button action-ghost compact" href="${escapeHtml(album.url)}" target="_blank" rel="noreferrer">Ouvrir l'album ↗</a></div></article>`).join("");
}

function renderClips() {
  $("#appClipGrid").innerHTML = clips.map((clip) => {
    const fallback = clipFallbackUrl(clip.src);
    return `<article class="app-clip-card"><video controls playsinline webkit-playsinline preload="metadata" src="${escapeHtml(clip.src)}" data-original-src="${escapeHtml(clip.src)}"${fallback ? ` data-fallback-src="${escapeHtml(fallback)}"` : ""} poster="${clipPosterUrl(clip.src)}"></video><div class="clip-card-copy"><div><small>${clip.tag}</small><h2>${escapeHtml(clip.title)}</h2></div><span>${escapeHtml(clip.creator)}</span></div></article>`;
  }).join("");
  $$("#appClipGrid video").forEach((video) => video.addEventListener("error", () => {
    if (video.dataset.fallbackUsed === "true" || !video.dataset.fallbackSrc || video.src === video.dataset.fallbackSrc) return;
    video.dataset.fallbackUsed = "true";
    video.src = video.dataset.fallbackSrc;
    video.load();
  }));
}

function renderStore() {
  $("#appStoreGrid").innerHTML = state.products.map((product, index) => `<article class="store-card"><img loading="lazy" decoding="async" src="${escapeHtml(assetUrl(product.image || "../assets/logos/immigre-production-logo-poster.png"))}" alt="${escapeHtml(product.name)}" /><div class="store-card-copy"><small>${escapeHtml(product.kind || "Merch")}</small><strong>${escapeHtml(product.name)}</strong><span>${escapeHtml(product.description || "t-shirt immigré prod")}</span><span>${escapeHtml(product.price)}</span><button type="button" data-add-product="${index}">Ajouter au panier</button></div></article>`).join("");
  $$("[data-add-product]").forEach((button) => button.addEventListener("click", () => addToCart(state.products[Number(button.dataset.addProduct)])));
  updateCartCount();
}

function addToCart(product) { state.cart.push({ ...product, cartId: `${Date.now()}-${Math.random()}` }); saveCart(); toast(`${product.name} ajouté au panier`); }
function saveCart() { localStorage.setItem("immigre-app-cart", JSON.stringify(state.cart)); updateCartCount(); }
function updateCartCount() { $("#storeCartCount").textContent = state.cart.length; }
function productNumber(price) { return Number.parseFloat(String(price).replace("EUR", "").replace(",", ".").replace(/[^0-9.]/g, "")) || 0; }
function renderCart() {
  const container = $("#appCartItems");
  container.innerHTML = state.cart.length ? state.cart.map((product) => `<div class="cart-line"><img src="${escapeHtml(assetUrl(product.image))}" alt="" /><div><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.kind || "Merch")}</small></div><span>${escapeHtml(product.price)}</span><button type="button" data-remove-cart="${escapeHtml(product.cartId)}" aria-label="Retirer ${escapeHtml(product.name)}">×</button></div>`).join("") : `<div class="empty-state">Ton panier est vide pour le moment.</div>`;
  const total = state.cart.reduce((sum, product) => sum + productNumber(product.price), 0);
  $("#appCartTotal").textContent = `${total.toFixed(2).replace(".", ",")} EUR`;
  $$("[data-remove-cart]").forEach((button) => button.addEventListener("click", () => { state.cart = state.cart.filter((product) => product.cartId !== button.dataset.removeCart); saveCart(); renderCart(); }));
}

function showPlayer() { setRoute("player"); }

function formatTime(milliseconds) {
  const seconds = Math.max(0, Math.floor(Number(milliseconds || 0) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function updatePlayerUi() {
  const track = state.currentTrack;
  if (!track) return;
  const artwork = track.artwork || "../assets/logos/immigre-production-logo-poster.png";
  $("#playerArtwork").src = artwork;
  $("#playerScreenBg").style.backgroundImage = `url("${artwork}")`;
  $("#playerTitle").textContent = track.title;
  $("#playerAccount").textContent = track.account || "Immigré Production";
  $("#playerState").textContent = !state.widgetReady ? "Connexion au lecteur..." : state.isPlaying ? "Lecture en cours" : "En pause";
  const playIcon = $("#playerToggle .play-icon");
  if (playIcon) playIcon.textContent = state.isPlaying ? "Ⅱ" : "▶";
  $("#playerToggle").classList.toggle("is-playing", state.isPlaying);
  $("#playerToggle").setAttribute("aria-label", state.isPlaying ? "Mettre en pause" : "Lire");
  $("#playerVolume").value = state.volume;
  $("#playerVolumeValue").textContent = state.volume;
  const muteButton = $("#playerMuteToggle");
  if (muteButton) {
    muteButton.setAttribute("aria-pressed", String(state.muted));
    muteButton.setAttribute("aria-label", state.muted ? "Rétablir le son" : "Couper le son");
    muteButton.classList.toggle("is-muted", state.muted);
  }
  updateMediaSession();
}

function updateMediaSession() {
  if (!("mediaSession" in navigator)) return;
  const track = state.currentTrack;
  try {
    navigator.mediaSession.metadata = track ? new MediaMetadata({
      title: track.title,
      artist: track.account || "Immigré Production",
      album: "Immigré Production",
      artwork: track.artwork ? [{ src: new URL(track.artwork, location.href).href, sizes: "500x500", type: "image/jpeg" }] : [],
    }) : null;
    navigator.mediaSession.playbackState = state.isPlaying ? "playing" : "paused";
  } catch {}
}

function setupMediaSession() {
  if (!("mediaSession" in navigator) || !navigator.mediaSession.setActionHandler) return;
  const handlers = {
    play: () => {
      if (state.nativeAudio) $("#audioEngine").play().catch(() => {});
      else if (state.widget) state.widget.play();
    },
    pause: () => {
      if (state.nativeAudio) $("#audioEngine").pause();
      else state.widget?.pause();
    },
    nexttrack: () => playNextTrack(),
    previoustrack: () => playPreviousTrack(),
    seekbackward: (details) => {
      const audio = $("#audioEngine");
      if (state.nativeAudio) audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10));
      else state.widget?.getPosition((position) => state.widget?.seekTo(Math.max(0, position - (details.seekOffset || 10) * 1000)));
    },
    seekforward: (details) => {
      const audio = $("#audioEngine");
      if (state.nativeAudio) audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + (details.seekOffset || 10));
      else state.widget?.getDuration((duration) => state.widget?.getPosition((position) => state.widget?.seekTo(Math.min(duration, position + (details.seekOffset || 10) * 1000))));
    },
    seekto: (details) => {
      const audio = $("#audioEngine");
      if (state.nativeAudio && Number.isFinite(details.seekTime)) audio.currentTime = details.seekTime;
      else if (Number.isFinite(details.seekTime)) state.widget?.seekTo(details.seekTime * 1000);
    },
  };
  Object.entries(handlers).forEach(([action, handler]) => {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
  });
}

function animatePlayerTrackChange() {
  const view = $("#view-player");
  view.classList.remove("is-changing");
  void view.offsetWidth;
  view.classList.add("is-changing");
  clearTimeout(animatePlayerTrackChange.timer);
  animatePlayerTrackChange.timer = setTimeout(() => view.classList.remove("is-changing"), 460);
}

function applyVolume(value) {
  state.volume = Math.max(0, Math.min(100, Number(value) || 0));
  state.muted = state.volume === 0;
  const audio = $("#audioEngine");
  audio.volume = state.volume / 100;
  audio.muted = state.muted;
  if (state.widget) state.widget.setVolume(state.muted ? 0 : state.volume);
  localStorage.setItem("immigre-app-volume", String(state.volume));
  localStorage.setItem("immigre-app-muted", String(state.muted));
  updatePlayerUi();
}

function toggleMute() {
  state.muted = !state.muted;
  const audio = $("#audioEngine");
  audio.muted = state.muted;
  if (state.widget) state.widget.setVolume(state.muted ? 0 : state.volume);
  localStorage.setItem("immigre-app-muted", String(state.muted));
  updatePlayerUi();
}

function setPlayerProgress(currentPosition, duration) {
  const current = Number(currentPosition || 0);
  const total = Number(duration || 0);
  $("#playerProgressRange").value = total ? Math.min(100, (current / total) * 100) : 0;
  $("#playerElapsed").textContent = formatTime(current);
  $("#playerDuration").textContent = total ? formatTime(total) : "--:--";
  if ("mediaSession" in navigator && navigator.mediaSession.setPositionState && total > 0 && current <= total) {
    try {
      navigator.mediaSession.setPositionState({
        duration: total / 1000,
        playbackRate: 1,
        position: Math.max(0, Math.min(current / 1000, total / 1000)),
      });
    } catch {}
  }
}

function bindNativeAudio() {
  const audio = $("#audioEngine");
  audio.addEventListener("loadedmetadata", () => { state.widgetReady = true; setPlayerProgress(0, audio.duration * 1000); updatePlayerUi(); });
  audio.addEventListener("play", () => {
    if (!state.nativeAudio) return;
    state.widgetReady = true;
    state.playRequested = true;
    state.isPlaying = true;
    state.loadingTrack = false;
    updatePlayerUi();
  });
  audio.addEventListener("pause", () => {
    if (!state.nativeAudio) return;
    state.playRequested = false;
    state.isPlaying = false;
    updatePlayerUi();
  });
  audio.addEventListener("timeupdate", () => setPlayerProgress(audio.currentTime * 1000, audio.duration * 1000));
  audio.addEventListener("ended", () => { if (state.nativeAudio) playNextTrack(); });
  audio.addEventListener("error", () => {
    if (!state.currentTrack?.srcUrl || !state.nativeAudio) return;
    state.nativeAudio = false;
    state.widgetReady = false;
    state.isPlaying = false;
    state.playRequested = true;
    toast("Le flux natif est indisponible, lecteur de secours activé");
    const engine = $("#soundcloudEngine");
    const token = state.playbackToken;
    engine.onload = () => bindWidget(token);
    engine.src = trackPlayerUrl(state.currentTrack.srcUrl);
  });
}

function unbindWidget(widget) {
  if (!widget || !window.SC?.Widget?.Events) return;
  Object.values(window.SC.Widget.Events).forEach((eventName) => {
    try { widget.unbind(eventName); } catch {}
  });
}

function enforceWidgetVolume(widget, token = state.playbackToken) {
  const apply = () => {
    if (token === state.playbackToken && state.widget === widget) widget.setVolume(state.muted ? 0 : state.volume);
  };
  apply();
  [80, 240, 600].forEach((delay) => window.setTimeout(apply, delay));
}

function bindWidgetEvents(widget, token = state.playbackToken) {
  unbindWidget(widget);
  state.widget = widget;
  widget.bind(window.SC.Widget.Events.READY, () => {
    if (token !== state.playbackToken || state.widget !== widget) return;
    state.widgetReady = true;
    state.isPlaying = false;
    enforceWidgetVolume(widget, token);
    updatePlayerUi();
    if (state.playRequested) widget.play();
  });
  widget.bind(window.SC.Widget.Events.PLAY, () => {
    if (token !== state.playbackToken || state.widget !== widget) return;
    state.widgetReady = true;
    state.playRequested = true;
    state.isPlaying = true;
    state.loadingTrack = false;
    enforceWidgetVolume(widget, token);
    updatePlayerUi();
  });
  widget.bind(window.SC.Widget.Events.PAUSE, () => {
    if (token !== state.playbackToken || state.widget !== widget) return;
    if (state.loadingTrack && state.playRequested) return;
    state.playRequested = false;
    state.isPlaying = false;
    updatePlayerUi();
  });
  widget.bind(window.SC.Widget.Events.FINISH, () => {
    if (token === state.playbackToken && state.widget === widget) playNextTrack();
  });
  widget.bind(window.SC.Widget.Events.PLAY_PROGRESS, (event) => {
    if (token === state.playbackToken && state.widget === widget) setPlayerProgress(event?.currentPosition, event?.duration);
  });
}

function bindWidget(token = state.playbackToken) {
  if (token !== state.playbackToken || !window.SC || !window.SC.Widget || !$("#soundcloudEngine").src || state.widget) return;
  const widget = window.SC.Widget($("#soundcloudEngine"));
  bindWidgetEvents(widget, token);
}

function loadTrackInWidget(widget, track, token) {
  bindWidgetEvents(widget, token);
  state.widgetReady = true;
  state.loadingTrack = true;
  const startLoadedTrack = () => {
    if (token !== state.playbackToken || state.widget !== widget || !state.playRequested) return;
    enforceWidgetVolume(widget, token);
    widget.play();
  };
  widget.load(track.srcUrl, {
    auto_play: true,
    hide_related: true,
    show_comments: false,
    show_user: false,
    show_reposts: false,
    show_teaser: false,
    visual: false,
  }, () => {
    if (token !== state.playbackToken || state.widget !== widget) return;
    state.widgetReady = true;
    state.playRequested = true;
    enforceWidgetVolume(widget, token);
    widget.seekTo(0);
    widget.play();
  });
  // Keep the first call inside the original tap. Safari otherwise treats the
  // asynchronous SoundCloud load as a new, unauthorized autoplay request.
  startLoadedTrack();
  [120, 360, 780].forEach((delay) => window.setTimeout(startLoadedTrack, delay));
  window.setTimeout(() => {
    if (token !== state.playbackToken || !state.loadingTrack) return;
    state.loadingTrack = false;
    state.isPlaying = false;
    updatePlayerUi();
  }, 2600);
}

function playTrack(track, list = state.tracks, index = list.indexOf(track)) {
  if (!track?.srcUrl) return;
  if (state.currentTrack && state.route === "player") animatePlayerTrackChange();
  const oldWidget = state.widget;
  const canReuseWidget = Boolean(oldWidget && state.widgetReady && !state.nativeAudio);
  if (oldWidget) {
    unbindWidget(oldWidget);
    if (!canReuseWidget) oldWidget.pause?.();
  }
  const token = ++state.playbackToken;
  state.currentTrack = track;
  state.playerList = list.length ? [...list] : [track];
  state.playerIndex = index >= 0 ? index : 0;
  state.widget = canReuseWidget ? oldWidget : null;
  state.widgetReady = canReuseWidget;
  state.isPlaying = false;
  state.playRequested = true;
  state.loadingTrack = !track.streamUrl;
  state.nativeAudio = Boolean(track.streamUrl);
  setRoute("player");
  updatePlayerUi();
  const audio = $("#audioEngine");
  const engine = $("#soundcloudEngine");
  if (track.streamUrl) {
    engine.src = "";
    audio.pause();
    audio.dataset.trackId = track.id;
    audio.src = track.streamUrl;
    audio.volume = state.volume / 100;
    audio.muted = state.muted;
    audio.autoplay = true;
    audio.load();
    state.playRequested = true;
    audio.play().catch(() => { state.playRequested = false; state.isPlaying = false; updatePlayerUi(); });
    return;
  }
  audio.pause();
  state.playRequested = true;
  audio.dataset.trackId = track.id;
  audio.autoplay = false;
  audio.removeAttribute("src");
  audio.load();
  if (canReuseWidget) {
    loadTrackInWidget(oldWidget, track, token);
    return;
  }
  engine.onload = () => bindWidget(token);
  engine.src = trackPlayerUrl(track.srcUrl);
}

function playNextTrack() {
  if (!state.playerList.length) return;
  const nextIndex = (state.playerIndex + 1) % state.playerList.length;
  playTrack(state.playerList[nextIndex], state.playerList, nextIndex);
}

function playPreviousTrack() {
  if (!state.currentTrack) return;
  const audio = $("#audioEngine");
  if (state.nativeAudio) {
    if (audio.currentTime > 5) { audio.currentTime = 0; return; }
    const previousIndex = (state.playerIndex - 1 + state.playerList.length) % state.playerList.length;
    playTrack(state.playerList[previousIndex], state.playerList, previousIndex);
    return;
  }
  if (!state.widget) return;
  state.widget.getPosition((position) => {
    if (position > 5000) { state.widget.seekTo(0); return; }
    const previousIndex = (state.playerIndex - 1 + state.playerList.length) % state.playerList.length;
    playTrack(state.playerList[previousIndex], state.playerList, previousIndex);
  });
}

async function loadData() {
  const [tracksResponse, productsResponse] = await Promise.allSettled([fetch("../api/tracks", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject()), fetch("../api/products", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject())]);
  state.tracks = tracksResponse.status === "fulfilled" && Array.isArray(tracksResponse.value.tracks) && tracksResponse.value.tracks.length ? tracksResponse.value.tracks : fallbackTracks;
  state.products = productsResponse.status === "fulfilled" && Array.isArray(productsResponse.value.products) && productsResponse.value.products.length ? productsResponse.value.products : fallbackProducts;
  renderHome(); renderMusic(); renderStore(); renderClips();
  lastDataLoadedAt = Date.now();
}

function refreshAppData({ force = false } = {}) {
  if (!force && Date.now() - lastDataLoadedAt < 120_000) return Promise.resolve();
  if (dataRefreshPromise) return dataRefreshPromise;
  dataRefreshPromise = Promise.allSettled([loadData(), loadRadioQueue()]).finally(() => { dataRefreshPromise = null; });
  return dataRefreshPromise;
}

async function loadRadioQueue() {
  const list = $("#appRadioQueue");
  try {
    const response = await fetch("../api/radio-queue", { cache: "no-store" });
    const data = await response.json();
    const queue = Array.isArray(data.queue) ? data.queue : [];
    list.innerHTML = queue.length ? queue.map((item, index) => `<div class="queue-item"><small>${String(index + 1).padStart(2, "0")}</small><button type="button" data-queue-url="${escapeHtml(item.url)}" data-queue-title="${escapeHtml(item.title || getUrlTitle(item.url))}">${escapeHtml(item.title || getUrlTitle(item.url))}</button><small>${escapeHtml(item.pseudo || "Anonyme")}</small></div>`).join("") : `<span class="empty-state">Aucune demande en attente.</span>`;
    $$("[data-queue-url]").forEach((button) => button.addEventListener("click", () => {
      const queuedTrack = {
        id: `queue-${button.dataset.queueUrl}`,
        title: button.dataset.queueTitle,
        account: "Twitch Queue",
        artwork: "../assets/logos/immigre-production-logo-poster.png",
        srcUrl: button.dataset.queueUrl,
      };
      playTrack(queuedTrack, [queuedTrack], 0);
    }));
  } catch { list.innerHTML = `<span class="empty-state">La file interactive est indisponible.</span>`; }
}
function getUrlTitle(url) { try { return decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() || "Demande Twitch").replace(/[-_]+/g, " "); } catch { return "Demande Twitch"; } }

function startRadio() { if (!state.tracks.length) return; playTrack(state.tracks[0], state.tracks, 0); toast("La radio Immigré Prod est lancée"); }

function moveGameTarget() {
  const target = $("#appGameTarget");
  const stage = $("#appGameStage");
  const x = 9 + Math.random() * 82;
  const y = 12 + Math.random() * 76;
  target.style.left = `${x}%`; target.style.top = `${y}%`;
  target.hidden = false;
  stage.dataset.target = "ready";
}
function finishGame() { clearInterval(state.game.timer); state.game.active = false; $("#appGameTarget").hidden = true; $("#appGameFinished").hidden = false; $("#appGameFinalScore").textContent = state.game.score; }
function playGameSound(id) { const audio = $(id); if (!audio) return; audio.currentTime = 0; audio.play().catch(() => {}); }
function startGame() { state.game = { active: true, score: 0, time: 30, timer: null }; $("#appGameScore").textContent = "0"; $("#appGameTime").textContent = "30"; $("#appGameStart").hidden = true; $("#appGameFinished").hidden = true; playGameSound("#gameStartAudio"); moveGameTarget(); state.game.timer = setInterval(() => { state.game.time -= 1; $("#appGameTime").textContent = state.game.time; if (state.game.time <= 0) finishGame(); }, 1000); }

function closePlayerView() {
  const view = $("#view-player");
  const player = $(".full-player", view);
  view.classList.add("is-closing");
  setTimeout(() => { view.classList.remove("is-closing", "is-swiping", "is-changing"); player.style.transform = ""; setRoute("music"); }, 280);
}

function bindEvents() {
  $$("[data-route]").forEach((button) => button.addEventListener("click", () => {
    if (button.id === "musicNavButton" && state.currentTrack) {
      setRoute(state.route === "player" ? "music" : "player");
      return;
    }
    setRoute(button.dataset.route);
  }));
  $("#openSocialButton").addEventListener("click", () => { window.location.href = "../social-app/"; });
  $("#moreSocialButton").addEventListener("click", () => { window.location.href = "../social-app/"; });
  $("#openContactButton").addEventListener("click", () => setRoute("contact"));
  $("#moreButton").addEventListener("click", () => { $("#moreSheet").hidden = false; });
  $("#closeMoreButton").addEventListener("click", () => { $("#moreSheet").hidden = true; });
  $("#sheetBackdrop").addEventListener("click", () => { $("#moreSheet").hidden = true; });
  $("#musicSearch").addEventListener("input", renderMusic);
  $$('[data-music-tab]').forEach((button) => button.addEventListener("click", () => { $$('[data-music-tab]').forEach((tab) => tab.classList.toggle("is-active", tab === button)); $("#musicTracksView").hidden = button.dataset.musicTab !== "tracks"; $("#musicAlbumsView").hidden = button.dataset.musicTab !== "albums"; }));
  $("#randomTrackButton").addEventListener("click", () => { if (!state.tracks.length) return; const index = Math.floor(Math.random() * state.tracks.length); playTrack(state.tracks[index], state.tracks, index); });
  $("#startLabelRadio").addEventListener("click", startRadio);
  $("#refreshRadioQueue").addEventListener("click", loadRadioQueue);
  $("#playerToggle").addEventListener("click", () => {
    if (state.nativeAudio) {
      const audio = $("#audioEngine");
      state.playRequested = audio.paused;
      state.loadingTrack = false;
      const playback = audio.paused ? audio.play() : Promise.resolve(audio.pause());
      playback?.catch?.(() => { $("#playerState").textContent = "Appuie sur lecture"; });
      return;
    }
    if (!state.widget) {
      state.playRequested = true;
      if (state.currentTrack && $("#soundcloudEngine").src) bindWidget(state.playbackToken);
      return;
    }
    state.playRequested = !state.isPlaying;
    if (!state.playRequested) state.loadingTrack = false;
    if (state.playRequested) {
      state.widget.play();
      enforceWidgetVolume(state.widget);
      setTimeout(() => enforceWidgetVolume(state.widget), 120);
    } else {
      state.widget.pause();
    }
    state.isPlaying = state.playRequested;
    updatePlayerUi();
  });
  $("#playerNext").addEventListener("click", playNextTrack);
  $("#playerPrevious").addEventListener("click", playPreviousTrack);
  $("#playerVolume").value = state.volume;
  $("#playerVolumeValue").textContent = state.volume;
  $("#playerVolume").addEventListener("input", (event) => applyVolume(event.target.value));
  $("#playerMuteToggle").addEventListener("click", toggleMute);
  $("#playerProgressRange").addEventListener("input", (event) => {
    if (state.nativeAudio) {
      const audio = $("#audioEngine");
      if (Number.isFinite(audio.duration)) audio.currentTime = (Number(event.target.value) / 100) * audio.duration;
      return;
    }
    if (state.widget) state.widget.getDuration((duration) => state.widget.seekTo((Number(event.target.value) / 100) * duration));
  });
  $("#playerClose").addEventListener("click", closePlayerView);
  $("#playerBrowseMusic").addEventListener("click", () => setRoute("music"));
  $("#playerBrowseMusicSecondary").addEventListener("click", () => setRoute("music"));
  $("#playerNightMode").addEventListener("click", () => {
    const active = document.body.classList.toggle("player-night");
    $("#playerNightMode").setAttribute("aria-pressed", String(active));
  });
  $("#clearCartButton").addEventListener("click", () => { state.cart = []; saveCart(); renderCart(); });
  $("#fakeCheckoutButton").addEventListener("click", () => toast("Commande fictive : aucun paiement ne sera effectué."));
  $("#appContactForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = form.querySelector("button[type='submit']");
    const result = $("#appContactResult");
    result.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = "Envoi en cours...";
    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Envoi impossible");
      form.reset();
      result.className = "contact-result is-success";
      result.innerHTML = "<strong>Message envoyé</strong><span>Ton message a bien été transmis à Immigré Production.</span>";
    } catch {
      result.className = "contact-result is-error";
      result.innerHTML = "<strong>Envoi impossible</strong><span>Réessaie dans un instant.</span>";
    } finally {
      result.hidden = false;
      submitButton.disabled = false;
      submitButton.textContent = "Envoyer le message";
    }
  });
  $("#appGameStartButton").addEventListener("click", startGame); $("#appGameRestart").addEventListener("click", startGame);
  $("#appGameTarget").addEventListener("click", (event) => { event.stopPropagation(); if (!state.game.active) return; state.game.score += 1; $("#appGameScore").textContent = state.game.score; playGameSound("#gameHitAudio"); moveGameTarget(); });
  $("#appGameStage").addEventListener("click", (event) => { if (!state.game.active || event.target.closest("button")) return; state.game.score = Math.max(0, state.game.score - 1); $("#appGameScore").textContent = state.game.score; });
  bindNativeAudio();
  let playerTouchStartX = null;
  let playerTouchStartY = null;
  let playerTouchCurrentX = null;
  let playerTouchCurrentY = null;
  let playerSwipeAxis = null;
  const playerView = $("#view-player");
  playerView.addEventListener("touchstart", (event) => {
    if (event.target.closest("input, #playerToggle, #playerPrevious, #playerNext, #playerMuteToggle, #playerClose, #playerBrowseMusic, #playerBrowseMusicSecondary, #playerNightMode")) { playerTouchStartX = null; playerTouchStartY = null; return; }
    const touch = event.touches[0];
    playerTouchStartX = playerTouchCurrentX = touch?.clientX ?? null;
    playerTouchStartY = playerTouchCurrentY = touch?.clientY ?? null;
    playerSwipeAxis = null;
  }, { passive: true });
  playerView.addEventListener("touchmove", (event) => {
    if (playerTouchStartX === null || playerTouchStartY === null) return;
    const touch = event.touches[0];
    playerTouchCurrentX = touch?.clientX ?? playerTouchStartX;
    playerTouchCurrentY = touch?.clientY ?? playerTouchStartY;
    const dx = playerTouchCurrentX - playerTouchStartX;
    const dy = playerTouchCurrentY - playerTouchStartY;
    if (!playerSwipeAxis && Math.max(Math.abs(dx), Math.abs(dy)) > 10) playerSwipeAxis = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
    if (playerSwipeAxis === "horizontal") {
      event.preventDefault();
      playerView.classList.add("is-swiping", "is-swiping-horizontal");
      $(".full-player", playerView).style.transform = "translateX(" + dx + "px)";
    } else if (playerSwipeAxis === "vertical" && dy > 0) {
      event.preventDefault();
      playerView.classList.add("is-swiping");
      $(".full-player", playerView).style.transform = "translateY(" + Math.min(dy, window.innerHeight) + "px)";
    }
  }, { passive: false });
  playerView.addEventListener("touchend", () => {
    if (playerTouchStartX === null || playerTouchStartY === null) return;
    const dx = (playerTouchCurrentX ?? playerTouchStartX) - playerTouchStartX;
    const dy = (playerTouchCurrentY ?? playerTouchStartY) - playerTouchStartY;
    if (playerSwipeAxis === "horizontal" && Math.abs(dx) > 80) {
      playerView.classList.remove("is-swiping", "is-swiping-horizontal");
      $(".full-player", playerView).style.transform = "";
      dx < 0 ? playNextTrack() : playPreviousTrack();
    } else if (playerSwipeAxis === "vertical" && dy > 90) {
      closePlayerView();
    } else {
      playerView.classList.remove("is-swiping", "is-swiping-horizontal");
      $(".full-player", playerView).style.transform = "";
    }
    playerTouchStartX = playerTouchStartY = playerTouchCurrentX = playerTouchCurrentY = null;
    playerSwipeAxis = null;
  }, { passive: true });
  $("#appThemeToggle").addEventListener("click", () => { document.documentElement.classList.toggle("light-app"); });
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); deferredInstallPrompt = event; $("#installButton").hidden = false; });
  $("#installButton").addEventListener("click", async () => { if (!deferredInstallPrompt) return toast("Dans Safari, ajoute l'app depuis le menu Partager."); deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; $("#installButton").hidden = true; });
  window.addEventListener("online", () => { toast("Connexion rétablie"); refreshAppData({ force: true }); });
  window.addEventListener("offline", () => toast("Mode hors connexion : certains médias peuvent être indisponibles"));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshAppData();
  });
  document.addEventListener("contextmenu", (event) => { if (event.target.closest(".app-shell")) event.preventDefault(); });
  document.addEventListener("dragstart", (event) => { if (event.target.closest(".app-shell img")) event.preventDefault(); });
  window.addEventListener("popstate", () => setRoute(location.hash.slice(1) || "home"));
}

function registerApp() { if ("serviceWorker" in navigator) navigator.serviceWorker.register("app-sw.js?v=5", { scope: "./" }).catch(() => {}); }

bindEvents(); setupMediaSession(); renderAlbums(); loadData(); loadRadioQueue(); registerApp();
window.setInterval(() => {
  if (document.visibilityState === "visible" && state.route === "radio") loadRadioQueue();
}, 30_000);
