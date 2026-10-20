/* Kafmoments: reactions pinned to a precise second of a track. Bubbles appear for every listener at
   that second, markers show them on the timeline, and a composer lets members leave their own. */
(() => {
  "use strict";
  // The app's full player by default; the website gives its own player through ImmigreKafmomentsHost.
  const appHost = () => {
    const screen = document.getElementById("hubPlayerScreen");
    const stage = screen?.querySelector(".hub-player-art-stage");
    const timeline = screen?.querySelector(".hub-player-timeline");
    if (!screen || !stage || !timeline) return null;
    return {
      stage,
      timeline,
      extras: () => window.ImmigrePlayerExtras?.() || stage,
      panel: screen.querySelector(".hub-full-player") || stage,
      seek(seconds, duration) {
        const slider = document.getElementById("hubPlayerSeek");
        if (!slider) return;
        slider.value = String(Math.round((seconds / duration) * 1000));
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        slider.dispatchEvent(new Event("change", { bubbles: true }));
      },
    };
  };
  const host = window.ImmigreKafmomentsHost?.() || appHost();
  if (!host) return;
  const { stage, timeline } = host;

  const SHOW_KEY = "immigre-kafmoments-visible";
  const KEUR_IMAGE = "/assets/daily-vote/keur-keur.png";
  const OUIN_IMAGE = "/assets/daily-vote/ouin-ouin.jpg";
  const state = { trackId: "", moments: [], duration: 0, current: 0, anchor: 0, lastTime: -1, playing: false, user: null, loading: "", sending: false };
  let visible = true;
  try { visible = localStorage.getItem(SHOW_KEY) !== "0"; } catch {}

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  const formatTime = (seconds) => { const total = Math.max(0, Math.floor(seconds)); return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`; };
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");
  const toast = (message) => window.dispatchEvent(new CustomEvent("immigre:toast", { detail: message }));

  // Markup: markers over the timeline, a bubble layer over the artwork, a button and its composer.
  const markers = document.createElement("div");
  markers.className = "kafmoment-markers";
  markers.setAttribute("aria-hidden", "true");
  timeline.prepend(markers);
  const layer = document.createElement("div");
  layer.className = "kafmoment-layer";
  layer.setAttribute("aria-live", "polite");
  stage.append(layer);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "hub-player-chip kafmoment-open";
  button.setAttribute("aria-expanded", "false");
  button.title = "Kafmoment : réagir à cette seconde du titre";
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2 5.1 5.5.4-4.2 3.6 1.3 5.4L12 15.1 7.4 18l1.3-5.4L4.5 9l5.5-.4z"/></svg><span>Kafmoment</span><b hidden></b>';
  host.extras().prepend(button);
  const composer = document.createElement("div");
  composer.className = "kafmoment-composer";
  composer.hidden = true;
  composer.setAttribute("role", "dialog");
  composer.setAttribute("aria-label", "Laisser un Kafmoment");
  composer.innerHTML = `
    <header><strong>Kafmoment <em data-km-time>à 0:00</em></strong><button type="button" data-km-close aria-label="Fermer">×</button></header>
    <div class="kafmoment-quick">
      <button type="button" data-km-kind="keur" aria-label="Laisser un KEUR"><img src="${KEUR_IMAGE}" alt="" /></button>
      <button type="button" data-km-kind="ouin" aria-label="Laisser un OUIN OUIN"><img src="${OUIN_IMAGE}" alt="" /></button>
      <form data-km-form><input name="body" maxlength="60" autocomplete="off" placeholder="Un petit mot…" aria-label="Ton Kafmoment" /><button type="submit" aria-label="Envoyer">➤</button></form>
    </div>
    <label class="kafmoment-toggle"><input type="checkbox" data-km-visible /> <span>Voir les Kafmoments pendant l'écoute</span></label>
    <ul class="kafmoment-list" data-km-list></ul>`;
  host.panel.append(composer);
  const visibleBox = composer.querySelector("[data-km-visible]");
  visibleBox.checked = visible;

  function renderMarkers() {
    const duration = state.duration;
    markers.innerHTML = visible && duration > 0
      ? state.moments.map((moment) => `<i class="is-${moment.kind}" style="left:${Math.min(100, (moment.positionMs / 1000 / duration) * 100).toFixed(2)}%"></i>`).join("")
      : "";
    const count = button.querySelector("b");
    count.hidden = !state.moments.length;
    count.textContent = String(state.moments.length);
  }

  function renderList() {
    const list = composer.querySelector("[data-km-list]");
    const recent = [...state.moments].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 30);
    const canDelete = (moment) => state.user && (moment.userId === state.user.id || String(state.user.username || "").toLowerCase() === "luigi");
    list.innerHTML = recent.length
      ? recent.map((moment) => `<li><button type="button" class="kafmoment-seek" data-km-seek="${moment.positionMs}">${formatTime(moment.positionMs / 1000)}</button><img src="${escapeHtml(moment.avatarUrl || "/assets/logos/immigre-production-logo.png")}" alt="" loading="lazy" /><span><strong>${escapeHtml(moment.displayName)}</strong> ${momentContent(moment, true)}</span>${canDelete(moment) ? `<button type="button" class="kafmoment-delete" data-km-delete="${escapeHtml(moment.id)}" aria-label="Supprimer ce Kafmoment">×</button>` : ""}</li>`).join("")
      : '<li class="kafmoment-empty">Aucun Kafmoment sur ce titre. Lance le premier !</li>';
  }

  function momentContent(moment, compact = false) {
    if (moment.kind === "keur") return `<img class="kafmoment-reaction" src="${KEUR_IMAGE}" alt="KEUR" />`;
    if (moment.kind === "ouin") return `<img class="kafmoment-reaction" src="${OUIN_IMAGE}" alt="OUIN OUIN" />`;
    return compact ? `<q>${escapeHtml(moment.body)}</q>` : `<q>${escapeHtml(moment.body)}</q>`;
  }

  function showBubble(moment) {
    if (!visible || layer.childElementCount >= 3) return;
    const bubble = document.createElement("div");
    bubble.className = `kafmoment-bubble is-${moment.kind}`;
    bubble.style.setProperty("--km-x", `${12 + Math.random() * 56}%`);
    bubble.innerHTML = `<img class="kafmoment-avatar" src="${escapeHtml(moment.avatarUrl || "/assets/logos/immigre-production-logo.png")}" alt="" /><span><small>${escapeHtml(moment.displayName)}</small>${momentContent(moment)}</span>`;
    layer.append(bubble);
    setTimeout(() => bubble.remove(), reducedMotion() ? 2600 : 3400);
  }

  async function load(trackId) {
    state.loading = trackId;
    try {
      const response = await fetch(`/api/community?view=track-moments&track=${encodeURIComponent(trackId)}`, { credentials: "same-origin" });
      const data = await response.json().catch(() => ({}));
      if (state.loading !== trackId || state.trackId !== trackId) return;
      state.moments = Array.isArray(data.moments) ? data.moments : [];
    } catch {
      if (state.trackId === trackId) state.moments = [];
    }
    renderMarkers();
    if (!composer.hidden) renderList();
  }

  async function send(kind, body = "") {
    if (state.sending || !state.trackId) return;
    if (!state.user) { toast("Konnecte-toi pour laisser un Kafmoment."); return; }
    state.sending = true;
    // The moment is the second shown when the composer opened, not the second of the tap on "send".
    const positionMs = Math.round(state.anchor * 1000);
    try {
      const response = await fetch("/api/community", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "add-track-moment", trackId: state.trackId, positionMs, kind, body }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Kafmoment indisponible pour le moment.");
      state.moments = Array.isArray(data.moments) ? data.moments : state.moments;
      renderMarkers();
      renderList();
      const mine = { kind, body, positionMs, displayName: state.user.displayName || state.user.username, avatarUrl: state.user.avatarUrl || "" };
      const wasVisible = visible; visible = true; showBubble(mine); visible = wasVisible;
      composer.querySelector("[data-km-form]").reset();
    } catch (error) {
      toast(error.message);
    } finally {
      state.sending = false;
    }
  }

  async function remove(momentId) {
    try {
      const response = await fetch("/api/community", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete-track-moment", trackId: state.trackId, momentId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Suppression impossible.");
      state.moments = Array.isArray(data.moments) ? data.moments : state.moments.filter((moment) => moment.id !== momentId);
      renderMarkers();
      renderList();
    } catch (error) {
      toast(error.message);
    }
  }

  const setOpen = (open) => {
    composer.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) {
      state.anchor = state.current;
      composer.querySelector("[data-km-time]").textContent = `à ${formatTime(state.anchor)}`;
      renderList();
    }
  };

  button.addEventListener("click", (event) => { event.stopPropagation(); setOpen(composer.hidden); });
  composer.addEventListener("click", (event) => {
    event.stopPropagation();
    if (event.target.closest("[data-km-close]")) { setOpen(false); return; }
    const kind = event.target.closest("[data-km-kind]")?.dataset.kmKind;
    if (kind) { void send(kind); return; }
    const remover = event.target.closest("[data-km-delete]");
    if (remover) { void remove(remover.dataset.kmDelete); return; }
    const seek = event.target.closest("[data-km-seek]");
    if (seek && state.duration > 0) host.seek(Number(seek.dataset.kmSeek) / 1000, state.duration);
  });
  composer.addEventListener("pointerdown", (event) => event.stopPropagation());
  composer.querySelector("[data-km-form]").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = event.currentTarget.elements.body.value.trim();
    if (text) void send("text", text);
  });
  visibleBox.addEventListener("change", () => {
    visible = visibleBox.checked;
    try { localStorage.setItem(SHOW_KEY, visible ? "1" : "0"); } catch {}
    if (!visible) layer.replaceChildren();
    renderMarkers();
  });

  const setUser = (event) => { state.user = event.detail?.user || null; if (!composer.hidden) renderList(); };
  window.addEventListener("immigre:authchange", setUser);
  window.addEventListener("immigre:site-user", setUser);
  state.user = host.user?.() || null;
  window.addEventListener("immigre:player-progress", (event) => {
    const { trackId, current, duration, playing } = event.detail || {};
    if (!trackId) return;
    if (trackId !== state.trackId) {
      state.trackId = trackId;
      state.moments = [];
      state.lastTime = -1;
      layer.replaceChildren();
      setOpen(false);
      renderMarkers();
      void load(trackId);
    }
    if (duration && duration !== state.duration) { state.duration = duration; renderMarkers(); }
    const previous = state.lastTime;
    state.current = Number(current) || 0;
    state.playing = Boolean(playing);
    state.lastTime = state.current;
    // Only a natural forward step triggers bubbles: seeking or pausing never floods the screen.
    if (!state.playing || previous < 0 || state.current <= previous || state.current - previous > 1.6) return;
    const from = previous * 1000, to = state.current * 1000;
    state.moments.filter((moment) => moment.positionMs > from && moment.positionMs <= to).slice(0, 3).forEach(showBubble);
  });
})();
