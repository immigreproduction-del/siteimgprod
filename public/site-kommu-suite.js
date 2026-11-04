(() => {
  "use strict";

  // Kalendar, Kafidées and Membres of Immigré App, as Social surfaces of the website.
  // Same endpoints as the app (social-community-suite.js, social-app.js); GET answers are kept a short while
  // in sessionStorage so switching tabs does not cost D1 reads, and every write clears the matching cache.
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const SUITE_API = "/api/community-suite";
  const CACHE_PREFIX = "immigre-web-suite:";
  const categoryMeta = {
    birthday: { label: "Anniversaire", icon: "🎂" },
    stream: { label: "Stream", icon: "◉" },
    release: { label: "Sortie", icon: "♫" },
    other: { label: "Autre", icon: "✦" },
    event: { label: "Événement", icon: "◆" },
  };
  const state = {
    user: typeof communityUser !== "undefined" ? communityUser : null,
    surface: "",
    calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    selectedDate: localDateKey(new Date()),
    events: [],
    ideas: [],
    ideaSort: "top",
    ideaStatus: "new",
    ideaCommentsOpen: new Set(),
    members: [],
    membersQuery: "",
    membersLoaded: false,
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
  }
  function localDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function monthKey(date) { return localDateKey(date).slice(0, 7); }
  function formatDay(value) {
    const label = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${value}T12:00:00`));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  function lastSeenLabel(value) {
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) return { text: "Activité masquée", online: false };
    const minutes = (Date.now() - date.getTime()) / 60_000;
    if (minutes < 5) return { text: "Actif maintenant", online: true };
    if (minutes < 60) return { text: `Vu il y a ${Math.round(minutes)} min`, online: false };
    if (minutes < 1440) return { text: `Vu il y a ${Math.round(minutes / 60)} h`, online: false };
    return { text: `Vu le ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date)}`, online: false };
  }
  function avatarMarkup(item) {
    const name = item.displayName || item.author || item.username || "K";
    const avatar = item.avatarUrl
      ? `<img src="${escapeHtml(item.avatarUrl)}" alt="" loading="lazy" decoding="async" />`
      : `<span>${escapeHtml(String(name).slice(0, 1).toUpperCase())}</span>`;
    return `${avatar}${item.kafFrameImage ? `<img class="web-suite-frame" src="${escapeHtml(item.kafFrameImage)}" alt="" loading="lazy" decoding="async" />` : ""}`;
  }
  function requestLogin() {
    if (typeof openAccountAuth === "function") openAccountAuth("login");
    else if (typeof setPage === "function") setPage("account");
  }
  function flash(message, tone = "") {
    let toast = $("#webSuiteToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "webSuiteToast";
      toast.className = "web-suite-toast";
      toast.setAttribute("role", "status");
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.classList.add("is-visible");
    clearTimeout(flash.timer);
    flash.timer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }

  function readCache(key, ttl) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_PREFIX + key) || "null");
      return cached && Date.now() - cached.at < ttl && cached.userId === (state.user?.id || "") ? cached.data : null;
    } catch { return null; }
  }
  function writeCache(key, data) {
    try { sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), userId: state.user?.id || "", data })); } catch {}
  }
  function clearCache(prefix) {
    try { Object.keys(sessionStorage).filter((key) => key.startsWith(CACHE_PREFIX + prefix)).forEach((key) => sessionStorage.removeItem(key)); } catch {}
  }

  async function request(url, body = null) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(url, {
        method: body ? "POST" : "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.error || "Une erreur est survenue.");
        error.status = response.status;
        throw error;
      }
      if (body?.action) window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
      return data;
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("Le chargement a expiré. Réessaie.");
      throw error;
    } finally { clearTimeout(timeout); }
  }
  async function cachedGet(key, url, ttl, force = false) {
    const cached = force ? null : readCache(key, ttl);
    if (cached) return cached;
    const data = await request(url);
    writeCache(key, data);
    return data;
  }
  const suitePost = (body) => request(SUITE_API, body);

  /* ---------------- Kalendar ---------------- */
  async function loadCalendar(force = false) {
    const month = monthKey(state.calendarMonth);
    const container = $("#webCalendarEvents");
    if (!state.events.length && container) container.innerHTML = `<p class="social-sidebar-empty">Chargement du Kalendar...</p>`;
    try {
      const data = await cachedGet(`calendar:${month}`, `${SUITE_API}?view=calendar&month=${encodeURIComponent(month)}`, 120_000, force);
      if (month !== monthKey(state.calendarMonth)) return;
      state.events = Array.isArray(data.events) ? data.events : [];
      renderCalendar();
    } catch (error) {
      if (container) container.innerHTML = `<p class="social-sidebar-empty">${escapeHtml(error.message)}</p>`;
    }
  }

  function renderCalendar() {
    const year = state.calendarMonth.getFullYear();
    const month = state.calendarMonth.getMonth();
    $("#webCalendarMonth").textContent = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(state.calendarMonth);
    const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const today = localDateKey(new Date());
    const cells = [];
    for (let index = 0; index < 42; index += 1) {
      const cellDate = new Date(year, month, index - firstOffset + 1);
      const key = localDateKey(cellDate);
      const outside = cellDate.getMonth() !== month;
      const dayEvents = state.events.filter((event) => event.date === key);
      const classes = [outside && "is-outside", key === today && "is-today", key === state.selectedDate && "is-selected", dayEvents.length && "has-events"].filter(Boolean).join(" ");
      cells.push(`<button type="button" class="${classes}" data-web-calendar-date="${key}" aria-label="${escapeHtml(formatDay(key))}, ${dayEvents.length} événement${dayEvents.length > 1 ? "s" : ""}"><span>${cellDate.getDate()}</span>${dayEvents.length ? `<i>${dayEvents.slice(0, 3).map((event) => `<b data-category="${escapeHtml(event.category)}"></b>`).join("")}</i>` : ""}</button>`);
    }
    $("#webCalendarGrid").innerHTML = cells.join("");
    $("#webCalendarSelectedTitle").textContent = state.selectedDate === today ? `Aujourd’hui · ${formatDay(state.selectedDate)}` : formatDay(state.selectedDate);
    renderCalendarEvents();
  }

  function renderCalendarEvents() {
    const container = $("#webCalendarEvents");
    const events = state.events.filter((event) => event.date === state.selectedDate).sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
    if (!events.length) {
      container.innerHTML = `<div class="web-suite-empty"><span>○</span><strong>Rien de prévu</strong><small>Une belle journée pour ajouter un événement.</small></div>`;
      return;
    }
    container.innerHTML = events.map((event) => {
      const meta = categoryMeta[event.category] || categoryMeta.event;
      return `<article class="web-calendar-event" data-category="${escapeHtml(event.category)}"><span class="web-calendar-event-icon" aria-hidden="true">${meta.icon}</span><div><small>${escapeHtml(meta.label)}${event.time ? ` · ${escapeHtml(event.time)}` : ""}${event.repeatsYearly ? " · Chaque année" : ""}</small><strong>${escapeHtml(event.title)}</strong>${event.description ? `<p>${escapeHtml(event.description)}</p>` : ""}<em>Ajouté par @${escapeHtml(event.author)}</em></div>${event.canDelete ? `<button type="button" data-web-delete-event="${escapeHtml(event.id)}" aria-label="Supprimer l’événement">×</button>` : ""}</article>`;
    }).join("");
  }

  function shiftCalendarMonth(step) {
    state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + step, 1);
    const current = monthKey(state.calendarMonth) === monthKey(new Date());
    state.selectedDate = current ? localDateKey(new Date()) : `${monthKey(state.calendarMonth)}-01`;
    state.events = [];
    renderCalendar();
    loadCalendar();
  }

  async function submitCalendar(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $(".web-suite-form-status", form);
    const button = $("button[type='submit']", form);
    button.disabled = true;
    status.textContent = "Ajout en cours...";
    try {
      await suitePost({
        action: "create-event",
        title: form.elements.title.value,
        description: form.elements.description.value,
        date: form.elements.date.value,
        time: form.elements.time.value,
        category: form.elements.category.value,
        repeatsYearly: form.elements.repeatsYearly.checked,
      });
      const addedDate = form.elements.date.value;
      form.reset();
      form.hidden = true;
      status.textContent = "";
      clearCache("calendar:");
      state.calendarMonth = new Date(`${addedDate.slice(0, 7)}-01T12:00:00`);
      state.selectedDate = addedDate;
      await loadCalendar(true);
      flash("Date ajoutée au Kalendar.");
    } catch (error) {
      if (error.status === 401) requestLogin();
      status.textContent = error.message;
    } finally { button.disabled = false; }
  }

  /* ---------------- Kafidées ---------------- */
  async function loadIdeas(force = false) {
    const list = $("#webIdeasList");
    if (!state.ideas.length && list) list.innerHTML = `<p class="social-sidebar-empty">Chargement des Kafidées...</p>`;
    const key = `ideas:${state.ideaStatus}:${state.ideaSort}`;
    try {
      const data = await cachedGet(key, `${SUITE_API}?view=ideas&sort=${state.ideaSort}&status=${state.ideaStatus}`, 60_000, force);
      if (key !== `ideas:${state.ideaStatus}:${state.ideaSort}`) return;
      state.ideas = Array.isArray(data.ideas) ? data.ideas : [];
      renderIdeas();
    } catch (error) {
      if (list) list.innerHTML = `<p class="social-sidebar-empty">${escapeHtml(error.message)}</p>`;
    }
  }

  function renderIdeas() {
    const list = $("#webIdeasList");
    const count = state.ideas.length;
    $("#webIdeasCount").textContent = state.ideaStatus === "validated"
      ? `${count} Kafidée${count > 1 ? "s" : ""} validée${count > 1 ? "s" : ""}`
      : `${count} Kafidée${count > 1 ? "s" : ""} à départager`;
    if (!count) {
      list.innerHTML = state.ideaStatus === "validated"
        ? `<div class="web-suite-empty"><span>✓</span><strong>Aucune Kafidée validée pour le moment</strong></div>`
        : `<div class="web-suite-empty"><span>✦</span><strong>La boîte attend sa première Kafidée</strong></div>`;
      return;
    }
    list.innerHTML = state.ideas.map((idea, index) => {
      const comments = Array.isArray(idea.comments) ? idea.comments : [];
      const open = state.ideaCommentsOpen.has(idea.id);
      const vote = Number(idea.viewerVote || 0);
      const validated = idea.status === "validated";
      const id = escapeHtml(idea.id);
      const votes = validated
        ? `<div class="web-idea-votes is-approved" aria-label="Kafidée validée"><span>✓</span><strong>Validée</strong><small>${Number(idea.upVotes || 0)} pour · ${Number(idea.downVotes || 0)} contre</small></div>`
        : `<div class="web-idea-votes" aria-label="Votes"><button type="button" class="${vote === 1 ? "is-active is-up" : ""}" data-web-idea-vote="1" data-idea-id="${id}" aria-label="Voter pour" aria-pressed="${vote === 1}">▲</button><strong>${Number(idea.votes || 0)}</strong><button type="button" class="${vote === -1 ? "is-active is-down" : ""}" data-web-idea-vote="-1" data-idea-id="${id}" aria-label="Voter contre" aria-pressed="${vote === -1}">▼</button><small>${Number(idea.upVotes || 0)} pour · ${Number(idea.downVotes || 0)} contre</small></div>`;
      const badge = validated ? `<b class="is-validated">Intégrée à Immigré App</b>` : state.ideaSort === "top" && index === 0 && Number(idea.votes || 0) > 0 ? `<b>Top Kafidée</b>` : "";
      const validation = idea.canValidate ? `<button class="web-idea-validate" type="button" data-web-idea-status-set="${validated ? "new" : "validated"}" data-idea-id="${id}">${validated ? "Remettre au vote" : "✓ Marquer comme validée"}</button>` : "";
      const commentList = comments.length
        ? comments.map((comment) => `<article class="web-idea-comment"><span class="web-suite-avatar">${avatarMarkup({ ...comment, author: comment.username })}</span><div><strong>${escapeHtml(comment.displayName || comment.username)}</strong><small>@${escapeHtml(comment.username)}</small><p>${escapeHtml(comment.body)}</p></div>${comment.canDelete ? `<button type="button" data-web-delete-idea-comment="${escapeHtml(comment.id)}" aria-label="Supprimer le commentaire">×</button>` : ""}</article>`).join("")
        : `<p class="web-idea-no-comments">Aucun commentaire pour le moment.</p>`;
      const date = new Date(idea.createdAt);
      const dateLabel = Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date) : "";
      return `<article class="web-idea-card${vote ? " is-voted" : ""}${validated ? " is-validated" : ""}">
        ${votes}
        <div class="web-idea-content">
          <div class="web-idea-meta"><span class="web-suite-avatar">${avatarMarkup(idea)}</span><span><strong>${escapeHtml(idea.displayName || idea.author)}</strong><small>@${escapeHtml(idea.author)}${dateLabel ? ` · ${escapeHtml(dateLabel)}` : ""}</small></span>${badge}</div>
          <h3>${escapeHtml(idea.title)}</h3>${idea.description ? `<p>${escapeHtml(idea.description)}</p>` : ""}
          <div class="web-idea-actions"><button type="button" data-web-toggle-idea-comments="${id}">${open ? "Masquer" : "Voir"} les commentaires <span>${comments.length}</span></button>${validation}${idea.canDelete ? `<button class="web-idea-delete" type="button" data-web-delete-idea="${id}">Supprimer</button>` : ""}</div>
          <section class="web-idea-comments" ${open ? "" : "hidden"} aria-label="Commentaires">
            ${commentList}
            <form class="web-idea-comment-form" data-web-idea-comment-form="${id}"><input name="body" maxlength="500" placeholder="Donner ton avis..." aria-label="Commentaire" /><button type="submit" aria-label="Publier le commentaire">↑</button></form>
          </section>
        </div>
      </article>`;
    }).join("");
  }

  async function submitIdea(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $(".web-suite-form-status", form);
    const button = $("button[type='submit']", form);
    button.disabled = true;
    status.textContent = "Publication...";
    try {
      await suitePost({ action: "create-idea", title: form.elements.title.value, description: form.elements.description.value });
      form.reset();
      form.hidden = true;
      status.textContent = "";
      clearCache("ideas:");
      await loadIdeas(true);
      flash("Kafidée publiée.");
    } catch (error) {
      if (error.status === 401) requestLogin();
      status.textContent = error.message;
    } finally { button.disabled = false; }
  }

  async function ideaWrite(body, success) {
    try {
      await suitePost(body);
      clearCache("ideas:");
      await loadIdeas(true);
      if (success) flash(success);
    } catch (error) {
      if (error.status === 401) requestLogin();
      flash(error.message, "error");
    }
  }

  async function voteIdea(button) {
    if (!state.user) return requestLogin();
    const idea = state.ideas.find((item) => item.id === button.dataset.ideaId);
    if (!idea) return;
    const previous = { viewerVote: idea.viewerVote, upVotes: idea.upVotes, downVotes: idea.downVotes, votes: idea.votes };
    const before = Number(idea.viewerVote || 0);
    const wanted = Number(button.dataset.webIdeaVote);
    const next = before === wanted ? 0 : wanted;
    idea.viewerVote = next;
    idea.upVotes = Math.max(0, Number(idea.upVotes || 0) - (before === 1 ? 1 : 0) + (next === 1 ? 1 : 0));
    idea.downVotes = Math.max(0, Number(idea.downVotes || 0) - (before === -1 ? 1 : 0) + (next === -1 ? 1 : 0));
    idea.votes = idea.upVotes - idea.downVotes;
    renderIdeas();
    try {
      await suitePost({ action: "toggle-idea-vote", id: idea.id, vote: next });
      clearCache("ideas:");
    } catch (error) {
      Object.assign(idea, previous);
      renderIdeas();
      flash(error.message, "error");
    }
  }

  /* ---------------- Membres ---------------- */
  async function loadMembers(force = false) {
    const list = $("#webMembersList");
    if (!state.user) {
      state.members = [];
      state.membersLoaded = false;
      $("#webMembersCount").textContent = "Réservé aux membres konnectés.";
      list.innerHTML = `<div class="web-suite-empty"><span>◎</span><strong>Konnecte-toi pour voir la kommu</strong><small>La liste des membres n’est visible que pour les komptes.</small><button class="web-suite-cta" type="button" data-web-suite-login>Se konnecter</button></div>`;
      return;
    }
    if (!state.membersLoaded) list.innerHTML = `<p class="social-sidebar-empty">Chargement des membres...</p>`;
    try {
      const data = await cachedGet("members", "/api/community?view=community-dashboard", 120_000, force);
      state.members = Array.isArray(data.members) ? data.members : [];
      state.membersLoaded = true;
      renderMembers();
    } catch (error) {
      list.innerHTML = `<div class="web-suite-empty"><span>!</span><strong>Membres indisponibles</strong><small>${escapeHtml(error.message)}</small></div>`;
    }
  }

  function renderMembers() {
    const list = $("#webMembersList");
    const query = state.membersQuery.trim().toLowerCase();
    const members = query
      ? state.members.filter((member) => `${member.username} ${member.displayName || ""}`.toLowerCase().includes(query))
      : state.members;
    const online = state.members.filter((member) => lastSeenLabel(member.lastSeenAt).online).length;
    $("#webMembersCount").textContent = `${state.members.length} membre${state.members.length > 1 ? "s" : ""} · ${online} actif${online > 1 ? "s" : ""} maintenant`;
    if (!members.length) {
      list.innerHTML = `<div class="web-suite-empty"><span>?</span><strong>${query ? "Aucun membre trouvé" : "Aucun membre pour le moment"}</strong></div>`;
      return;
    }
    list.innerHTML = members.map((member, index) => {
      const seen = lastSeenLabel(member.lastSeenAt);
      const since = member.createdAt ? new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric" }).format(new Date(member.createdAt)) : "";
      return `<button type="button" class="web-member-card${seen.online ? " is-online" : ""}" data-community-profile-id="${escapeHtml(member.id)}" data-community-profile-username="${escapeHtml(member.username)}" style="--web-suite-delay:${Math.min(index, 12) * 25}ms"><span class="web-suite-avatar is-large">${avatarMarkup(member)}${seen.online ? `<b aria-label="En ligne"></b>` : ""}</span><span class="web-member-copy"><strong>${escapeHtml(member.displayName || member.username)}</strong><small>@${escapeHtml(member.username)}</small>${member.status ? `<em>${escapeHtml(member.status)}</em>` : ""}</span><span class="web-member-seen"><i>${escapeHtml(seen.text)}</i>${since ? `<small>Membre depuis ${escapeHtml(since)}</small>` : ""}</span></button>`;
    }).join("");
  }

  /* ---------------- Surfaces ---------------- */
  function revealActiveTab() {
    const tabs = $(".social-surface-tabs");
    const active = $(".social-surface-tabs .is-active");
    if (!tabs || !active || tabs.scrollWidth <= tabs.clientWidth) return;
    tabs.scrollTo({ left: active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2, behavior: "smooth" });
  }

  function showSurface(surface) {
    state.surface = surface;
    revealActiveTab();
    if (surface === "calendar") { renderCalendar(); loadCalendar(); }
    if (surface === "ideas") loadIdeas();
    if (surface === "members") loadMembers();
  }

  function bind() {
    window.addEventListener("immigre:social-surface", (event) => showSurface(event.detail?.surface || ""));
    window.addEventListener("immigre:site-user", (event) => {
      const next = event.detail?.user || null;
      if ((next?.id || "") === (state.user?.id || "")) return;
      state.user = next;
      if (state.surface === "members") loadMembers(true);
      if (state.surface === "ideas") loadIdeas(true);
      if (state.surface === "calendar") loadCalendar(true);
    });

    $("#webCalendarPrevious")?.addEventListener("click", () => shiftCalendarMonth(-1));
    $("#webCalendarNext")?.addEventListener("click", () => shiftCalendarMonth(1));
    $("#webCalendarGrid")?.addEventListener("click", (event) => {
      const day = event.target.closest("[data-web-calendar-date]");
      if (!day) return;
      const key = day.dataset.webCalendarDate;
      state.selectedDate = key;
      if (key.slice(0, 7) !== monthKey(state.calendarMonth)) {
        state.calendarMonth = new Date(`${key.slice(0, 7)}-01T12:00:00`);
        state.events = [];
        renderCalendar();
        loadCalendar();
      } else renderCalendar();
    });
    $("#webCalendarAdd")?.addEventListener("click", () => {
      if (!state.user) return requestLogin();
      const form = $("#webCalendarForm");
      form.hidden = false;
      form.elements.date.value = state.selectedDate;
      form.elements.title.focus();
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("#webCalendarCancel")?.addEventListener("click", () => { $("#webCalendarForm").hidden = true; });
    $("#webCalendarForm")?.addEventListener("submit", submitCalendar);
    $("#webCalendarEvents")?.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-web-delete-event]");
      if (!button || !confirm("Supprimer cet événement ?")) return;
      try {
        await suitePost({ action: "delete-event", id: button.dataset.webDeleteEvent });
        clearCache("calendar:");
        await loadCalendar(true);
        flash("Événement supprimé.");
      } catch (error) { flash(error.message, "error"); }
    });

    $("#webIdeaAdd")?.addEventListener("click", () => {
      if (!state.user) return requestLogin();
      const form = $("#webIdeaForm");
      form.hidden = false;
      form.elements.title.focus();
    });
    $("#webIdeaCancel")?.addEventListener("click", () => { $("#webIdeaForm").hidden = true; });
    $("#webIdeaForm")?.addEventListener("submit", submitIdea);
    $$("[data-web-idea-status]").forEach((button) => button.addEventListener("click", () => {
      state.ideaStatus = button.dataset.webIdeaStatus;
      state.ideaCommentsOpen.clear();
      state.ideas = [];
      $$("[data-web-idea-status]").forEach((item) => { item.classList.toggle("is-active", item === button); item.setAttribute("aria-selected", String(item === button)); });
      loadIdeas();
    }));
    $$("[data-web-idea-sort]").forEach((button) => button.addEventListener("click", () => {
      state.ideaSort = button.dataset.webIdeaSort;
      $$("[data-web-idea-sort]").forEach((item) => item.classList.toggle("is-active", item === button));
      loadIdeas();
    }));
    $("#webIdeasList")?.addEventListener("click", (event) => {
      const toggle = event.target.closest("[data-web-toggle-idea-comments]");
      if (toggle) {
        const id = toggle.dataset.webToggleIdeaComments;
        if (state.ideaCommentsOpen.has(id)) state.ideaCommentsOpen.delete(id); else state.ideaCommentsOpen.add(id);
        renderIdeas();
        return;
      }
      const vote = event.target.closest("[data-web-idea-vote]");
      if (vote) { voteIdea(vote); return; }
      const statusButton = event.target.closest("[data-web-idea-status-set]");
      if (statusButton) {
        const next = statusButton.dataset.webIdeaStatusSet;
        if (!confirm(next === "validated" ? "Valider cette Kafidée et arrêter les votes ?" : "Remettre cette Kafidée au vote ?")) return;
        ideaWrite({ action: "set-idea-status", id: statusButton.dataset.ideaId, status: next }, next === "validated" ? "Kafidée validée." : "Kafidée remise au vote.");
        return;
      }
      const removeComment = event.target.closest("[data-web-delete-idea-comment]");
      if (removeComment) {
        if (confirm("Supprimer ce commentaire ?")) ideaWrite({ action: "delete-idea-comment", id: removeComment.dataset.webDeleteIdeaComment }, "Commentaire supprimé.");
        return;
      }
      const remove = event.target.closest("[data-web-delete-idea]");
      if (remove && confirm("Supprimer cette Kafidée ?")) ideaWrite({ action: "delete-idea", id: remove.dataset.webDeleteIdea }, "Kafidée supprimée.");
    });
    $("#webIdeasList")?.addEventListener("submit", async (event) => {
      const form = event.target.closest("[data-web-idea-comment-form]");
      if (!form) return;
      event.preventDefault();
      if (!state.user) return requestLogin();
      const body = form.elements.body.value.trim();
      if (!body) return;
      const button = $("button", form);
      button.disabled = true;
      state.ideaCommentsOpen.add(form.dataset.webIdeaCommentForm);
      await ideaWrite({ action: "add-idea-comment", id: form.dataset.webIdeaCommentForm, body });
      button.disabled = false;
    });

    $("#webMembersSearch")?.addEventListener("input", (event) => { state.membersQuery = event.target.value; if (state.membersLoaded) renderMembers(); });
    document.querySelector("[data-social-suite-panel='members']")?.addEventListener("click", (event) => {
      if (event.target.closest("[data-web-suite-login]")) requestLogin();
    });
  }

  bind();
  // script.js may already have opened a surface (/social?view=calendar) before this file loaded.
  const initial = document.body.dataset.socialSurface;
  if (document.body.dataset.page === "social" && ["calendar", "ideas", "members"].includes(initial)) showSurface(initial);
})();
