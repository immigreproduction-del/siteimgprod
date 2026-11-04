(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const API = "/api/community-suite";
  const fallbackArtwork = "/assets/logos/immigre-production-logo-poster.png";
  const categoryMeta = {
    birthday: { label: "Anniversaire", icon: "🎂" },
    stream: { label: "Stream", icon: "◉" },
    release: { label: "Sortie", icon: "♫" },
    other: { label: "Autre", icon: "✦" },
    event: { label: "Événement", icon: "◆" },
  };
  const state = {
    user: null,
    calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    selectedDate: localDateKey(new Date()),
    events: [],
    calendarReminders: null,
    ideas: [],
    ideaSort: "top",
    ideaStatus: "new",
    canManageIdeas: false,
    ideaCommentsOpen: new Set(),
    tracks: [],
    pendingBlindFlush: null,
    scores: [],
    blind: {
      active: false,
      answered: false,
      sound: true,
      round: 0,
      score: 0,
      correctTimeMs: 0,
      roundStartedAt: 0,
      roundDurationMs: 9000,
      audioToken: 0,
      current: null,
      options: [],
      timer: null,
      countdownTimer: null,
      revealTimer: null,
      countdownToken: 0,
      deadline: 0,
      pool: [],
      immersiveParent: null,
      immersiveNextSibling: null,
      leavingImmersive: false,
    },
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
  }

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }

  function parseDateKey(value) {
    const [year, month, day] = String(value).split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function formatDay(value) {
    const date = parseDateKey(value);
    return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(date);
  }

  function formatShortDate(value) {
    return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(parseDateKey(value));
  }

  function formatDuration(milliseconds) {
    const seconds = Math.max(0, Math.round(Number(milliseconds || 0) / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function formatBlindTime(milliseconds) {
    return `${(Math.max(0, Number(milliseconds || 0)) / 1000).toFixed(2)} s`;
  }

  function showToast(message, tone = "") {
    const toast = $("#appToast");
    if (!toast) return;
    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 3000);
  }

  function requestLogin() {
    const login = $("[data-open-auth='login']");
    if (login) login.click();
    else showToast("Konnecte-toi pour participer.", "error");
  }

  async function api(query = "", body = null) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(`${API}${query}`, {
        method: body ? "POST" : "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      let data = {};
      try { data = await response.json(); } catch (error) { if (response.ok || error?.name === "AbortError") throw error; }
      if (!response.ok) throw new Error(data.error || "Une erreur est survenue.");
      if (body?.action) window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
      return data;
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("Le chargement a expiré. Réessaie.");
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function avatarMarkup(item) {
    const avatar = item.avatarUrl
      ? `<img src="${escapeHtml(item.avatarUrl)}" alt="" loading="lazy" decoding="async" />`
      : `<span>${escapeHtml((item.displayName || item.author || item.username || "K").slice(0, 1).toUpperCase())}</span>`;
    return `${avatar}${item.kafFrameImage ? `<img class="hub-suite-avatar-frame" src="${escapeHtml(item.kafFrameImage)}" alt="" loading="lazy" decoding="async" />` : ""}`;
  }

  function calendarReminderStorageKey(user = state.user) {
    return user?.id ? `immigre-kalendar-reminders:${user.id}` : "";
  }

  function readLocalCalendarReminderDecision(user = state.user) {
    const key = calendarReminderStorageKey(user);
    if (!key) return null;
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value?.asked === true ? { enabled: Boolean(value.enabled), asked: true } : null;
    } catch { return null; }
  }

  function saveLocalCalendarReminderDecision(enabled, user = state.user) {
    const key = calendarReminderStorageKey(user);
    if (!key) return;
    try { localStorage.setItem(key, JSON.stringify({ enabled: Boolean(enabled), asked: true })); } catch {}
  }

  function resolveCalendarReminderDecision(serverValue, user = state.user) {
    const server = serverValue || null;
    if (server?.asked) {
      saveLocalCalendarReminderDecision(server.enabled, user);
      return { enabled: Boolean(server.enabled), asked: true };
    }
    return readLocalCalendarReminderDecision(user) || server;
  }

  async function loadCalendar() {
    const container = $("#hubCalendarEvents");
    if (container) container.innerHTML = `<p class="app-loading">Chargement...</p>`;
    try {
      const data = await api(`?view=calendar&month=${encodeURIComponent(monthKey(state.calendarMonth))}`);
      state.user = data.user || null;
      state.events = data.events || [];
      state.calendarReminders = resolveCalendarReminderDecision(data.reminders, state.user);
      const selectedMonth = state.selectedDate.slice(0, 7);
      if (selectedMonth !== monthKey(state.calendarMonth)) state.selectedDate = `${monthKey(state.calendarMonth)}-01`;
      renderCalendar();
      renderCalendarReminderControls();
      renderHomeEvents();
      maybePromptCalendarReminders();
    } catch (error) {
      if (container) container.innerHTML = `<p class="hub-community-empty">${escapeHtml(error.message)}</p>`;
    }
  }

  async function loadHomeEvents() {
    try {
      const data = await api(`?view=calendar&month=${encodeURIComponent(monthKey(new Date()))}`);
      state.user = data.user || state.user;
      state.events = data.events || [];
      state.calendarReminders = resolveCalendarReminderDecision(data.reminders, state.user);
      renderHomeEvents();
      renderCalendarReminderControls();
      maybePromptCalendarReminders();
    } catch {
      const section = $("#hubHomeToday");
      if (section) section.hidden = true;
    }
  }

  function todaysUpcomingEvents() {
    const now = new Date();
    const today = localDateKey(now);
    const currentMinute = now.getHours() * 60 + now.getMinutes();
    return state.events.filter((event) => {
      if (event.date !== today) return false;
      if (!event.time) return true;
      const [hour, minute] = event.time.split(":").map(Number);
      return hour * 60 + minute >= currentMinute;
    }).sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
  }

  function renderHomeEvents() {
    const section = $("#hubHomeToday");
    const list = $("#hubHomeTodayList");
    if (!section || !list) return;
    const events = todaysUpcomingEvents();
    section.hidden = !events.length;
    if (!events.length) return;
    list.innerHTML = events.slice(0, 3).map((event) => {
      const meta = categoryMeta[event.category] || categoryMeta.event;
      return `<button type="button" data-app-view="calendar" data-home-event-date="${escapeHtml(event.date)}"><span>${meta.icon}</span><span><small>${event.time ? escapeHtml(event.time) : "Aujourd'hui"} · ${escapeHtml(meta.label)}</small><strong>${escapeHtml(event.title)}</strong></span><b>›</b></button>`;
    }).join("");
  }

  function renderCalendarReminderControls() {
    const button = $("#hubCalendarReminderToggle");
    if (!button) return;
    button.hidden = !state.user;
    const enabled = Boolean(state.calendarReminders?.enabled);
    button.classList.toggle("is-active", enabled);
    button.textContent = enabled ? "🔔" : "🔕";
    button.title = enabled ? "Rappels Kalendar activés" : "Activer les rappels Kalendar";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(enabled));
  }

  function maybePromptCalendarReminders() {
    const prompt = $("#hubCalendarPushPrompt");
    if (!prompt || !state.user || !state.calendarReminders || state.calendarReminders.asked) return;
    if (document.body.dataset.appScreen !== "calendar") return;
    const blockingPrompt = $("#appActivityConsent:not([hidden]), #appDailyVote:not([hidden]), #appPushWelcome:not([hidden])");
    if (blockingPrompt) {
      clearTimeout(maybePromptCalendarReminders.timer);
      maybePromptCalendarReminders.timer = setTimeout(maybePromptCalendarReminders, 1200);
      return;
    }
    prompt.hidden = false;
    document.body.classList.add("hub-calendar-prompt-open");
  }

  function closeCalendarReminderPrompt() {
    clearTimeout(maybePromptCalendarReminders.timer);
    const prompt = $("#hubCalendarPushPrompt");
    if (prompt) prompt.hidden = true;
    document.body.classList.remove("hub-calendar-prompt-open");
  }

  async function setCalendarReminders(enabled, { requestPush = false } = {}) {
    if (!state.user) return requestLogin();
    const previous = Boolean(state.calendarReminders?.enabled);
    // Ferme immédiatement la pop-up : la demande de permission navigateur peut être lente.
    state.calendarReminders = { enabled, asked: true };
    saveLocalCalendarReminderDecision(enabled);
    renderCalendarReminderControls();
    closeCalendarReminderPrompt();
    try {
      // D1 est mis à jour avant l'autorisation Android, qui peut recharger l'application.
      await api("", { action: "set-calendar-reminders", enabled });
      if (enabled && requestPush) {
        const pushEnabled = await window.ImmigrePush?.ensureEnabled?.();
        if (pushEnabled === false) throw new Error("Active d'abord les notifications de l'application.");
      }
      state.calendarReminders = { enabled, asked: true };
      saveLocalCalendarReminderDecision(enabled);
      renderCalendarReminderControls();
      showToast(enabled ? "Rappels du Kalendar activés." : "Rappels du Kalendar désactivés.");
    } catch (error) {
      state.calendarReminders = { enabled: previous, asked: true };
      saveLocalCalendarReminderDecision(previous);
      if (enabled !== previous) api("", { action: "set-calendar-reminders", enabled: previous }).catch(() => {});
      renderCalendarReminderControls();
      showToast(error.message, "error");
    }
  }

  function renderCalendar() {
    const year = state.calendarMonth.getFullYear();
    const month = state.calendarMonth.getMonth();
    $("#hubCalendarMonth").textContent = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(state.calendarMonth);
    const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const previousDays = new Date(year, month, 0).getDate();
    const today = localDateKey(new Date());
    const cells = [];
    for (let index = 0; index < 42; index += 1) {
      const dayNumber = index - firstOffset + 1;
      let cellDate;
      let outside = false;
      let label = dayNumber;
      if (dayNumber < 1) {
        cellDate = new Date(year, month - 1, previousDays + dayNumber);
        label = previousDays + dayNumber;
        outside = true;
      } else if (dayNumber > days) {
        cellDate = new Date(year, month + 1, dayNumber - days);
        label = dayNumber - days;
        outside = true;
      } else cellDate = new Date(year, month, dayNumber);
      const key = localDateKey(cellDate);
      const dayEvents = state.events.filter((event) => event.date === key);
      cells.push(`<button type="button" class="${outside ? "is-outside " : ""}${key === today ? "is-today " : ""}${key === state.selectedDate ? "is-selected" : ""}" data-calendar-date="${key}" aria-label="${escapeHtml(formatDay(key))}, ${dayEvents.length} événement${dayEvents.length > 1 ? "s" : ""}"><span>${label}</span>${dayEvents.length ? `<i>${dayEvents.slice(0, 3).map((event) => `<b data-category="${escapeHtml(event.category)}"></b>`).join("")}</i>` : ""}</button>`);
    }
    $("#hubCalendarGrid").innerHTML = cells.join("");
    $("#hubCalendarSelectedTitle").textContent = formatDay(state.selectedDate);
    renderCalendarEvents();
  }

  function renderCalendarEvents() {
    const events = state.events.filter((event) => event.date === state.selectedDate);
    const container = $("#hubCalendarEvents");
    if (!events.length) {
      container.innerHTML = `<div class="hub-calendar-empty"><span>○</span><strong>Rien de prévu</strong><small>Une belle journée pour ajouter un événement.</small></div>`;
      return;
    }
    container.innerHTML = events.map((event) => {
      const meta = categoryMeta[event.category] || categoryMeta.event;
      return `<article class="hub-calendar-event" data-category="${escapeHtml(event.category)}"><span class="hub-calendar-event-icon">${meta.icon}</span><div><small>${escapeHtml(meta.label)}${event.time ? ` · ${escapeHtml(event.time)}` : ""}${event.repeatsYearly ? " · Chaque année" : ""}</small><strong>${escapeHtml(event.title)}</strong>${event.description ? `<p>${escapeHtml(event.description)}</p>` : ""}<em>Ajouté par @${escapeHtml(event.author)}</em></div>${event.canDelete ? `<button type="button" data-delete-event="${escapeHtml(event.id)}" aria-label="Supprimer">×</button>` : ""}</article>`;
    }).join("");
  }

  function openCalendarForm() {
    if (!state.user) return requestLogin();
    const form = $("#hubCalendarForm");
    form.hidden = false;
    form.elements.date.value = state.selectedDate;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submitCalendar(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $(".hub-community-form-status", form);
    const button = $("button[type='submit']", form);
    button.disabled = true;
    status.textContent = "Ajout en cours...";
    try {
      await api("", {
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
      state.calendarMonth = new Date(`${addedDate.slice(0, 7)}-01T12:00:00`);
      state.selectedDate = addedDate;
      await loadCalendar();
      showToast("Date ajoutée au Kalendar.");
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  }

  async function loadIdeas() {
    const list = $("#hubIdeasList");
    if (list) list.innerHTML = `<p class="app-loading">Chargement des Kafidées...</p>`;
    try {
      const data = await api(`?view=ideas&sort=${state.ideaSort}&status=${state.ideaStatus}`);
      state.user = data.user || null;
      state.ideas = data.ideas || [];
      state.canManageIdeas = Boolean(data.canManageIdeas);
      renderIdeas();
    } catch (error) { if (list) list.innerHTML = `<p class="hub-community-empty">${escapeHtml(error.message)}</p>`; }
  }

  function renderIdeas() {
    const list = $("#hubIdeasList");
    const teaserCount = $("#hubIdeaTeaserCount");
    const pageCount = $("#hubIdeasCount");
    if (teaserCount) teaserCount.textContent = String(state.ideas.length);
    if (pageCount) pageCount.textContent = state.ideaStatus === "validated"
      ? `${state.ideas.length} Kafidée${state.ideas.length > 1 ? "s" : ""} validée${state.ideas.length > 1 ? "s" : ""}`
      : `${state.ideas.length} Kafidée${state.ideas.length > 1 ? "s" : ""} à départager`;
    if (!list) return;
    if (!state.ideas.length) {
      list.innerHTML = state.ideaStatus === "validated"
        ? `<div class="hub-ideas-empty"><span>✓</span><strong>Aucune Kafidée validée pour le moment</strong></div>`
        : `<div class="hub-ideas-empty"><span>✦</span><strong>La boîte attend sa première Kafidée</strong></div>`;
      return;
    }
    list.innerHTML = state.ideas.map((idea, index) => {
      const comments = Array.isArray(idea.comments) ? idea.comments : [];
      const commentsOpen = state.ideaCommentsOpen.has(idea.id);
      const viewerVote = Number(idea.viewerVote || 0);
      const validated = idea.status === "validated";
      const votePanel = validated
        ? `<div class="hub-idea-votes hub-idea-approved" aria-label="Kafidée validée"><span>✓</span><strong>VALIDÉE</strong><small>${idea.upVotes} pour · ${idea.downVotes} contre avant validation</small></div>`
        : `<div class="hub-idea-votes" aria-label="Votes pour cette Kafidée"><button class="hub-idea-vote-button ${viewerVote === 1 ? "is-active is-up" : ""}" type="button" data-idea-vote="1" data-idea-id="${escapeHtml(idea.id)}" aria-label="Voter pour" aria-pressed="${viewerVote === 1}">▲</button><strong class="hub-idea-score">${idea.votes}</strong><button class="hub-idea-vote-button ${viewerVote === -1 ? "is-active is-down" : ""}" type="button" data-idea-vote="-1" data-idea-id="${escapeHtml(idea.id)}" aria-label="Voter contre" aria-pressed="${viewerVote === -1}">▼</button><small>${idea.upVotes} pour · ${idea.downVotes} contre</small></div>`;
      const validationButton = idea.canValidate
        ? `<button class="hub-idea-validate ${validated ? "is-reopen" : ""}" type="button" data-set-idea-status="${validated ? "new" : "validated"}" data-idea-id="${escapeHtml(idea.id)}">${validated ? "Remettre au vote" : "✓ Marquer comme validée"}</button>`
        : "";
      return `<article class="hub-idea-card ${viewerVote ? "is-voted" : ""} ${validated ? "is-validated" : ""}">
        ${votePanel}
        <div class="hub-idea-content"><div class="hub-idea-meta"><span class="hub-suite-avatar">${avatarMarkup(idea)}</span><span><strong>${escapeHtml(idea.displayName)}</strong><small>@${escapeHtml(idea.author)} · ${escapeHtml(new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(idea.createdAt)))}</small></span>${validated ? `<b class="hub-idea-validated-badge">INTÉGRÉE À IMMIGRÉ APP</b>` : state.ideaSort === "top" && index === 0 ? `<b>TOP KAFIDÉE</b>` : ""}</div><h2>${escapeHtml(idea.title)}</h2>${idea.description ? `<p>${escapeHtml(idea.description)}</p>` : ""}
          <div class="hub-idea-actions"><button type="button" data-toggle-idea-comments="${escapeHtml(idea.id)}">${commentsOpen ? "Masquer" : "Voir"} les commentaires <span>${comments.length}</span></button>${validationButton}</div>
          <section class="hub-idea-comments" ${commentsOpen ? "" : "hidden"} aria-label="Commentaires de la Kafidée">
            ${comments.length ? `<div class="hub-idea-comment-list">${comments.map((comment) => `<article class="hub-idea-comment"><span class="hub-suite-avatar">${avatarMarkup({ ...comment, author: comment.username })}</span><div><strong>${escapeHtml(comment.displayName)}</strong><small>@${escapeHtml(comment.username)}</small><p>${escapeHtml(comment.body)}</p></div>${comment.canDelete ? `<button type="button" data-delete-idea-comment="${escapeHtml(comment.id)}" aria-label="Supprimer le commentaire">×</button>` : ""}</article>`).join("")}</div>` : `<p class="hub-idea-no-comments">Aucun commentaire pour le moment.</p>`}
            <form class="hub-idea-comment-form" data-idea-comment-form="${escapeHtml(idea.id)}"><input name="body" maxlength="500" placeholder="Donner ton avis..." aria-label="Commentaire" /><button type="submit" aria-label="Publier le commentaire">↑</button></form>
          </section>
        </div>
        ${idea.canDelete ? `<button class="hub-idea-delete" type="button" data-delete-idea="${escapeHtml(idea.id)}" aria-label="Supprimer l'idée">×</button>` : ""}
      </article>`;
    }).join("");
  }

  function openIdeaForm() {
    if (!state.user) return requestLogin();
    const form = $("#hubIdeaForm");
    form.hidden = false;
    form.elements.title.focus();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submitIdea(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $(".hub-community-form-status", form);
    const button = $("button[type='submit']", form);
    button.disabled = true;
    status.textContent = "Publication...";
    try {
      await api("", { action: "create-idea", title: form.elements.title.value, description: form.elements.description.value });
      form.reset(); form.hidden = true; await loadIdeas(); showToast("Kafidée publiée.");
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  }

  async function loadBlindtestData() {
    const start = $("#hubBlindtestStart");
    if (!state.blind.active) { start.disabled = true; start.textContent = "Préparation des titres..."; }
    try {
      const [scores, catalog] = await Promise.all([
        api("?view=blindtest-scores"),
        state.tracks.length ? Promise.resolve({ tracks: state.tracks }) : fetch("/api/tracks", { cache: "no-store" }).then((response) => response.json()),
      ]);
      state.user = scores.user || null;
      void flushBlindtestResults();
      state.scores = scores.scores || [];
      window.dispatchEvent(new CustomEvent("immigre:blindtest-status", { detail: { played: Boolean(state.user?.id && state.scores.some((score) => score.userId === state.user.id && score.gamesPlayed > 0)) } }));
      state.tracks = (catalog.tracks || []).filter((track) => track.streamUrl && track.title);
      renderBlindtestLeaderboard();
      if (!state.blind.active) {
        start.disabled = state.tracks.length < 4;
        start.textContent = state.tracks.length >= 4 ? "Lancer le Kafblindtest" : "Catalogue indisponible";
      }
    } catch (error) {
      $("#hubBlindtestLeaderboard").innerHTML = `<p class="hub-community-empty">${escapeHtml(error.message)}</p>`;
      if (!state.blind.active) { start.disabled = true; start.textContent = "Catalogue indisponible"; }
    }
  }

  function renderBlindtestLeaderboard() {
    const list = $("#hubBlindtestLeaderboard");
    if (!state.scores.length) {
      list.innerHTML = `<div class="hub-blindtest-empty"><span>?</span><strong>Aucun Kafchampion</strong><small>Le premier score t'attend.</small></div>`;
      return;
    }
    list.innerHTML = state.scores.slice(0, 10).map((score) => `<article class="${score.userId === state.user?.id ? "is-me" : ""}"><b>${score.rank}</b><span class="hub-suite-avatar">${avatarMarkup(score)}</span><div><strong>${escapeHtml(score.displayName)}</strong><small>${score.gamesPlayed} partie${score.gamesPlayed > 1 ? "s" : ""}${score.bestTimeMs ? ` · ${formatBlindTime(score.bestTimeMs)}` : ""}</small></div><em>${score.bestScore}<small>/10</small></em></article>`).join("");
  }

  function shuffled(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function uniqueTracks(tracks) {
    const titles = new Set();
    return tracks.filter((track) => {
      const key = String(track.title).trim().toLocaleLowerCase("fr");
      if (!key || titles.has(key)) return false;
      titles.add(key); return true;
    });
  }

  async function enterBlindtestImmersive() {
    const game = $("#hubBlindtestGame");
    const exit = $("#hubBlindtestExit");
    if (!game) return;
    if (!state.blind.immersiveParent) {
      state.blind.immersiveParent = game.parentNode;
      state.blind.immersiveNextSibling = game.nextSibling;
      document.body.appendChild(game);
    }
    game.classList.add("is-immersive");
    document.body.classList.add("hub-blindtest-immersive");
    if (exit) exit.hidden = false;
    try {
      if (!document.fullscreenElement && typeof game.requestFullscreen === "function") {
        await game.requestFullscreen({ navigationUI: "hide" });
      }
    } catch {
      // iOS utilise la vue immersive CSS, identique visuellement au plein écran natif.
    }
  }

  async function leaveBlindtestImmersive({ cancelGame = false, exitNative = true } = {}) {
    const game = $("#hubBlindtestGame");
    const exit = $("#hubBlindtestExit");
    if (!game || state.blind.leavingImmersive) return;
    state.blind.leavingImmersive = true;
    if (cancelGame && state.blind.active) {
      stopBlindtest(true);
      game.classList.remove("is-playing", "is-revealed", "is-correct", "is-wrong");
      $("#hubBlindtestRound").textContent = "Partie interrompue";
      $("#hubBlindtestPrompt").textContent = "Prêt pour une nouvelle partie ?";
      $("#hubBlindtestFeedback").textContent = "Relance quand tu veux.";
      $("#hubBlindtestOptions").innerHTML = "";
      const start = $("#hubBlindtestStart");
      start.hidden = false;
      start.textContent = "Relancer";
    }
    if (exitNative && document.fullscreenElement === game && typeof document.exitFullscreen === "function") {
      try { await document.exitFullscreen(); } catch {}
    }
    game.classList.remove("is-immersive");
    document.body.classList.remove("hub-blindtest-immersive");
    if (exit) exit.hidden = true;
    const parent = state.blind.immersiveParent;
    const nextSibling = state.blind.immersiveNextSibling;
    if (parent) {
      if (nextSibling?.parentNode === parent) parent.insertBefore(game, nextSibling);
      else parent.appendChild(game);
    }
    state.blind.immersiveParent = null;
    state.blind.immersiveNextSibling = null;
    state.blind.leavingImmersive = false;
  }

  async function startBlindtest() {
    if (state.blind.starting) return;
    if (state.tracks.length < 4) return showToast("Les titres sont encore en préparation.", "error");
    stopBlindtest(true);
    localStorage.setItem("immigre-kafblindtest-played", "1");
    // La demande part dans le geste utilisateur, sans retarder le premier audio.
    enterBlindtestImmersive();
    window.ImmigreHub?.pause?.();
    state.blind.active = true;
    state.blind.answered = false;
    state.blind.round = 0;
    state.blind.score = 0;
    state.blind.correctTimeMs = 0;
    state.blind.roundStartedAt = 0;
    state.blind.pool = shuffled(uniqueTracks(state.tracks)).slice(0, 10);
    state.blind.runId = "";
    state.blind.userId = "";
    const token = state.blind.countdownToken;
    // Unlock the audio element in the tap, before waiting for the server (notably on iOS).
    primeBlindtestAudio();
    if (state.user) {
      state.blind.starting = true;
      try {
        const issued = await api("", { action: "start-blindtest" });
        if (!state.blind.active || token !== state.blind.countdownToken) return;
        state.blind.runId = issued.runId;
        state.blind.userId = issued.userId;
        state.blind.pool = issued.questions;
      } catch (error) {
        if (token !== state.blind.countdownToken) return;
        state.blind.active = false;
        void leaveBlindtestImmersive({ cancelGame: true });
        showToast("Impossible de démarrer la partie. Vérifie ta connexion puis réessaie.", "error");
        return;
      } finally { state.blind.starting = false; }
    }
    $("#hubBlindtestStart").hidden = true;
    primeBlindtestAudio();
    startBlindtestCountdown();
  }

  function primeBlindtestAudio() {
    const audio = $("#hubBlindtestAudio");
    const firstTrack = state.blind.pool[0];
    if (!audio || !firstTrack?.streamUrl) return;
    audio.pause();
    audio.src = new URL(firstTrack.streamUrl, location.href).href;
    audio.muted = true;
    audio.volume = .78;
    const unlock = audio.play();
    if (unlock?.then) unlock.then(() => {
      if (state.blind.active && $("#hubBlindtestGame")?.classList.contains("is-countdown")) audio.pause();
    }).catch(() => {});
  }

  function startBlindtestCountdown() {
    clearTimeout(state.blind.countdownTimer);
    const token = ++state.blind.countdownToken;
    const game = $("#hubBlindtestGame");
    const countdown = $("#hubBlindtestCountdown");
    const number = countdown?.querySelector("strong");
    game?.classList.remove("is-playing", "is-revealed", "is-correct", "is-wrong");
    game?.classList.add("is-countdown");
    if (countdown) countdown.hidden = false;
    let value = 3;
    const render = () => {
      if (!state.blind.active || token !== state.blind.countdownToken) return;
      if (number) {
        number.textContent = String(value);
        number.classList.remove("is-popping");
        void number.offsetWidth;
        number.classList.add("is-popping");
      }
      if (value === 1) {
        state.blind.countdownTimer = setTimeout(() => {
          if (!state.blind.active || token !== state.blind.countdownToken) return;
          game?.classList.remove("is-countdown");
          game?.classList.add("is-playing");
          if (countdown) countdown.hidden = true;
          nextBlindtestRound();
        }, 1000);
        return;
      }
      value -= 1;
      state.blind.countdownTimer = setTimeout(render, 1000);
    };
    render();
  }

  function nextBlindtestRound() {
    if (!state.blind.active) return;
    if (state.blind.round >= state.blind.pool.length) return finishBlindtest();
    state.blind.answered = false;
    state.blind.current = state.blind.pool[state.blind.round];
    const optionCount = state.blind.round < 3 ? 4 : state.blind.round < 7 ? 5 : 6;
    const decoys = shuffled(state.tracks.filter((track) => track.id !== state.blind.current.id && track.title !== state.blind.current.title)).slice(0, optionCount - 1);
    state.blind.options = shuffled([state.blind.current, ...decoys]);
    state.blind.round += 1;
    $("#hubBlindtestRound").textContent = `Manche ${state.blind.round} / ${state.blind.pool.length}`;
    $("#hubBlindtestScore").textContent = `${state.blind.score} point${state.blind.score > 1 ? "s" : ""}`;
    $("#hubBlindtestPrompt").textContent = "Quel est ce titre ?";
    state.blind.roundDurationMs = Math.max(5000, 9500 - state.blind.round * 450);
    state.blind.roundStartedAt = 0;
    $("#hubBlindtestFeedback").textContent = "Chargement de l'extrait surprise...";
    $("#hubBlindtestArtwork").src = state.blind.current.artwork || fallbackArtwork;
    $("#hubBlindtestGame").classList.remove("is-revealed", "is-correct", "is-wrong");
    $("#hubBlindtestOptions").innerHTML = state.blind.options.map((track, index) => `<button type="button" data-blind-answer="${escapeHtml(track.id)}" disabled><span>${String.fromCharCode(65 + index)}</span><strong>${escapeHtml(track.title)}</strong></button>`).join("");
    playBlindtestAudio(state.blind.current);
  }

  function playBlindtestAudio(track) {
    const audio = $("#hubBlindtestAudio");
    const token = ++state.blind.audioToken;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    audio.src = new URL(track.streamUrl, location.href).href;
    audio.muted = true;
    audio.volume = .78;
    let started = false;
    const begin = async () => {
      if (started) return;
      if (token !== state.blind.audioToken || !state.blind.active || state.blind.answered) return;
      started = true;
      const duration = Number(audio.duration);
      let seekPromise = Promise.resolve();
      if (Number.isFinite(duration) && duration > 24) {
        const earliest = Math.min(10, duration * .18);
        const latest = Math.max(earliest, duration - Math.max(12, state.blind.roundDurationMs / 1000 + 3));
        seekPromise = new Promise((resolve) => {
          const timeout = setTimeout(resolve, 900);
          audio.addEventListener("seeked", () => { clearTimeout(timeout); resolve(); }, { once: true });
        });
        audio.currentTime = earliest + Math.random() * Math.max(0, latest - earliest);
      }
      try {
        await playPromise;
        await seekPromise;
        if (token === state.blind.audioToken) {
          audio.muted = !state.blind.sound;
          startBlindtestTimer();
        }
      } catch {
        if (token !== state.blind.audioToken || !state.blind.active) return;
        showToast("Le navigateur a bloqué l'extrait. Relance la partie.", "error");
        stopBlindtest(true);
        $("#hubBlindtestGame")?.classList.remove("is-playing", "is-revealed", "is-correct", "is-wrong");
        $("#hubBlindtestPrompt").textContent = "Extrait indisponible";
        $("#hubBlindtestFeedback").textContent = "Relance la partie pour charger un nouvel extrait.";
        $("#hubBlindtestOptions").innerHTML = "";
        const start = $("#hubBlindtestStart");
        start.hidden = false;
        start.textContent = "Réessayer";
      }
    };
    audio.addEventListener("loadedmetadata", begin, { once: true });
    audio.load();
    const playPromise = audio.play();
  }

  function startBlindtestTimer() {
    cancelAnimationFrame(state.blind.timer);
    state.blind.roundStartedAt = performance.now();
    state.blind.deadline = state.blind.roundStartedAt + state.blind.roundDurationMs;
    $("#hubBlindtestFeedback").textContent = `${state.blind.options.length} choix · ${(state.blind.roundDurationMs / 1000).toFixed(1).replace(".0", "")} secondes.`;
    $$('[data-blind-answer]', $("#hubBlindtestOptions")).forEach((button) => { button.disabled = false; });
    const update = () => {
      const remaining = Math.max(0, state.blind.deadline - performance.now());
      $("#hubBlindtestTimer").style.width = `${(remaining / state.blind.roundDurationMs) * 100}%`;
      $("#hubBlindtestGame")?.style.setProperty("--blind-left", String(Math.max(0, Math.min(1, remaining / state.blind.roundDurationMs))));
      if (remaining <= 0) return answerBlindtest("");
      state.blind.timer = requestAnimationFrame(update);
    };
    update();
  }

  async function answerBlindtest(trackId) {
    if (!state.blind.active || state.blind.answered || !state.blind.roundStartedAt) return;
    const runId = state.blind.runId;
    const round = state.blind.round;
    const answerTime = Math.max(0, Math.min(state.blind.roundDurationMs, performance.now() - state.blind.roundStartedAt));
    state.blind.answered = true;
    cancelAnimationFrame(state.blind.timer);
    $("#hubBlindtestAudio").pause();
    let correct = trackId === state.blind.current.id;
    if (state.blind.runId) {
      try {
        const data = await api("", { action: "answer-blindtest", runId: state.blind.runId, round: state.blind.round - 1, answer: trackId });
        if (!state.blind.active || state.blind.runId !== runId || state.blind.round !== round) return;
        correct = data.result.isCorrect;
      } catch (error) {
        if (!state.blind.active || state.blind.runId !== runId || state.blind.round !== round) return;
        $("#hubBlindtestFeedback").textContent = "Connexion interrompue. Réessaie l’enregistrement de cette réponse.";
        $("#hubBlindtestOptions").innerHTML = '<button type="button" data-blind-retry>Réessayer</button>';
        $("[data-blind-retry]").addEventListener("click", () => { state.blind.answered = false; void answerBlindtest(trackId); }, { once: true });
        return;
      }
    }
    if (correct) {
      state.blind.score += 1;
      state.blind.correctTimeMs += answerTime;
    }
    $("#hubBlindtestScore").textContent = `${state.blind.score} point${state.blind.score > 1 ? "s" : ""}`;
    $("#hubBlindtestGame").classList.add("is-revealed", correct ? "is-correct" : "is-wrong");
    $("#hubBlindtestPrompt").textContent = state.blind.current.title;
    $("#hubBlindtestFeedback").textContent = correct ? `Bonne réponse en ${(answerTime / 1000).toFixed(2)} s !` : "Raté. Voilà le titre qu'il fallait trouver.";
    $$('[data-blind-answer]', $("#hubBlindtestOptions")).forEach((button) => {
      button.disabled = true;
      if (button.dataset.blindAnswer === state.blind.current.id) button.classList.add("is-answer");
      else if (button.dataset.blindAnswer === trackId) button.classList.add("is-wrong-answer");
    });
    clearTimeout(state.blind.revealTimer);
    state.blind.revealTimer = setTimeout(() => {
      state.blind.revealTimer = null;
      nextBlindtestRound();
    }, 1500);
  }

  async function finishBlindtest() {
    cancelAnimationFrame(state.blind.timer);
    clearTimeout(state.blind.revealTimer);
    state.blind.revealTimer = null;
    $("#hubBlindtestAudio").pause();
    state.blind.active = false;
    $("#hubBlindtestGame").classList.remove("is-playing");
    $("#hubBlindtestGame").classList.add("is-revealed");
    $("#hubBlindtestRound").textContent = "Partie terminée";
    $("#hubBlindtestPrompt").textContent = `${state.blind.score} / ${state.blind.pool.length}`;
    $("#hubBlindtestFeedback").textContent = state.blind.score >= 8 ? "Kafmaster. Tes oreilles sont officiellement homologuées." : state.blind.score >= 5 ? "Pas mal du tout. Encore une partie ?" : "Il va falloir réviser le catalogue Immigré Prod.";
    $("#hubBlindtestOptions").innerHTML = "";
    const start = $("#hubBlindtestStart");
    start.hidden = false;
    start.textContent = "Rejouer";
    if (!state.blind.userId) {
      showToast("Konnecte-toi pour enregistrer ton score.");
      return;
    }
    const pendingKey = `immigre-blindtest-pending-${state.blind.userId}`;
    const pending = JSON.parse(localStorage.getItem(pendingKey) || "[]");
    if (!pending.includes(state.blind.runId)) pending.push(state.blind.runId);
    localStorage.setItem(pendingKey, JSON.stringify(pending));
    await flushBlindtestResults();
  }

  async function flushBlindtestResults() {
    if (!state.user) return;
    if (state.pendingBlindFlush) await state.pendingBlindFlush;
    if (!state.user) return;
    const userId = state.user.id;
    const key = `immigre-blindtest-pending-${userId}`;
    state.pendingBlindFlush = (async () => {
    for (const runId of JSON.parse(localStorage.getItem(key) || "[]")) {
    try {
      const data = await api("", { action: "submit-blindtest-score", runId });
      const remaining = JSON.parse(localStorage.getItem(key) || "[]").filter((id) => id !== runId);
      localStorage.setItem(key, JSON.stringify(remaining));
      if (state.user?.id !== userId) return;
      state.scores = data.scores || state.scores;
      renderBlindtestLeaderboard();
      const awarded = Number(data.reward?.awarded || 0);
      showToast(awarded > 0 ? "Score enregistré." : data.reward?.capped ? "Score enregistré. Limite quotidienne atteinte." : "Score enregistré dans le classement.");
    } catch (error) { showToast("Résultat conservé. Il sera envoyé au retour de la connexion.", "error"); break; }
    }
    })().finally(() => { state.pendingBlindFlush = null; });
    return state.pendingBlindFlush;
  }

  window.addEventListener("online", () => { void flushBlindtestResults(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void flushBlindtestResults(); });

  function stopBlindtest(reset = false) {
    cancelAnimationFrame(state.blind.timer);
    clearTimeout(state.blind.countdownTimer);
    clearTimeout(state.blind.revealTimer);
    state.blind.revealTimer = null;
    state.blind.countdownToken += 1;
    state.blind.audioToken += 1;
    state.blind.roundStartedAt = 0;
    state.blind.deadline = 0;
    $("#hubBlindtestAudio")?.pause();
    const countdown = $("#hubBlindtestCountdown");
    if (countdown) countdown.hidden = true;
    $("#hubBlindtestGame")?.classList.remove("is-countdown");
    if (reset) state.blind.active = false;
  }

  function bindEvents() {
    $("#hubCalendarAdd")?.addEventListener("click", openCalendarForm);
    $("#hubCalendarCancel")?.addEventListener("click", () => { $("#hubCalendarForm").hidden = true; });
    $("#hubCalendarForm")?.addEventListener("submit", submitCalendar);
    $("#hubCalendarReminderToggle")?.addEventListener("click", () => setCalendarReminders(!Boolean(state.calendarReminders?.enabled), { requestPush: !state.calendarReminders?.enabled }));
    $("#hubCalendarPushEnable")?.addEventListener("click", () => setCalendarReminders(true, { requestPush: true }));
    $("#hubCalendarPushDecline")?.addEventListener("click", () => setCalendarReminders(false));
    $("#hubCalendarPrevious")?.addEventListener("click", () => { state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() - 1, 1); state.selectedDate = `${monthKey(state.calendarMonth)}-01`; loadCalendar(); });
    $("#hubCalendarNext")?.addEventListener("click", () => { state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + 1, 1); state.selectedDate = `${monthKey(state.calendarMonth)}-01`; loadCalendar(); });
    $("#hubCalendarGrid")?.addEventListener("click", (event) => { const day = event.target.closest("[data-calendar-date]"); if (!day) return; const key = day.dataset.calendarDate; if (key.slice(0, 7) !== monthKey(state.calendarMonth)) { state.calendarMonth = new Date(`${key.slice(0, 7)}-01T12:00:00`); state.selectedDate = key; loadCalendar(); } else { state.selectedDate = key; renderCalendar(); } });
    $("#hubCalendarEvents")?.addEventListener("click", async (event) => { const button = event.target.closest("[data-delete-event]"); if (!button || !confirm("Supprimer cet événement ?")) return; try { await api("", { action: "delete-event", id: button.dataset.deleteEvent }); await loadCalendar(); showToast("Événement supprimé."); } catch (error) { showToast(error.message, "error"); } });

    $("#hubIdeaAdd")?.addEventListener("click", openIdeaForm);
    $("#hubIdeaCancel")?.addEventListener("click", () => { $("#hubIdeaForm").hidden = true; });
    $("#hubIdeaForm")?.addEventListener("submit", submitIdea);
    $("#hubIdeasRefresh")?.addEventListener("click", loadIdeas);
    $$('[data-hub-idea-sort]').forEach((button) => button.addEventListener("click", () => { state.ideaSort = button.dataset.hubIdeaSort; $$('[data-hub-idea-sort]').forEach((item) => item.classList.toggle("is-active", item === button)); loadIdeas(); }));
    $$('[data-hub-idea-status]').forEach((button) => button.addEventListener("click", () => {
      state.ideaStatus = button.dataset.hubIdeaStatus;
      state.ideaCommentsOpen.clear();
      $$('[data-hub-idea-status]').forEach((item) => {
        const selected = item === button;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-selected", String(selected));
      });
      loadIdeas();
    }));
    $("#hubIdeasList")?.addEventListener("click", async (event) => {
      const toggleComments = event.target.closest("[data-toggle-idea-comments]");
      if (toggleComments) {
        const id = toggleComments.dataset.toggleIdeaComments;
        if (state.ideaCommentsOpen.has(id)) state.ideaCommentsOpen.delete(id); else state.ideaCommentsOpen.add(id);
        renderIdeas();
        return;
      }
      const statusButton = event.target.closest("[data-set-idea-status]");
      if (statusButton) {
        const nextStatus = statusButton.dataset.setIdeaStatus;
        const label = nextStatus === "validated" ? "Valider cette Kafidée et arrêter les votes ?" : "Remettre cette Kafidée au vote ?";
        if (!confirm(label)) return;
        statusButton.disabled = true;
        try {
          await api("", { action: "set-idea-status", id: statusButton.dataset.ideaId, status: nextStatus });
          await loadIdeas();
          showToast(nextStatus === "validated" ? "Kafidée déplacée dans les idées validées." : "Kafidée remise au vote.");
        } catch (error) {
          statusButton.disabled = false;
          showToast(error.message, "error");
        }
        return;
      }
      const vote = event.target.closest("[data-idea-vote]");
      if (vote) {
        if (!state.user) return requestLogin();
        const idea = state.ideas.find((item) => item.id === vote.dataset.ideaId);
        if (!idea) return;
        const nextVote = Number(vote.dataset.ideaVote);
        const previousVote = Number(idea.viewerVote || 0);
        const requestedVote = previousVote === nextVote ? 0 : nextVote;
        idea.viewerVote = requestedVote;
        idea.upVotes = Math.max(0, Number(idea.upVotes || 0) - (previousVote === 1 ? 1 : 0) + (requestedVote === 1 ? 1 : 0));
        idea.downVotes = Math.max(0, Number(idea.downVotes || 0) - (previousVote === -1 ? 1 : 0) + (requestedVote === -1 ? 1 : 0));
        idea.votes = idea.upVotes - idea.downVotes;
        renderIdeas();
        try { await api("", { action: "toggle-idea-vote", id: idea.id, vote: requestedVote }); if (state.ideaSort === "top") await loadIdeas(); }
        catch (error) { idea.viewerVote = previousVote; idea.upVotes += previousVote === 1 ? 1 : requestedVote === 1 ? -1 : 0; idea.downVotes += previousVote === -1 ? 1 : requestedVote === -1 ? -1 : 0; idea.votes = idea.upVotes - idea.downVotes; renderIdeas(); showToast(error.message, "error"); }
        return;
      }
      const removeComment = event.target.closest("[data-delete-idea-comment]");
      if (removeComment && confirm("Supprimer ce commentaire ?")) {
        try { await api("", { action: "delete-idea-comment", id: removeComment.dataset.deleteIdeaComment }); await loadIdeas(); showToast("Commentaire supprimé."); }
        catch (error) { showToast(error.message, "error"); }
        return;
      }
      const remove = event.target.closest("[data-delete-idea]");
      if (remove && confirm("Supprimer cette Kafidée ?")) {
        try { await api("", { action: "delete-idea", id: remove.dataset.deleteIdea }); await loadIdeas(); showToast("Kafidée supprimée."); }
        catch (error) { showToast(error.message, "error"); }
      }
    });
    $("#hubIdeasList")?.addEventListener("submit", async (event) => {
      const form = event.target.closest("[data-idea-comment-form]");
      if (!form) return;
      event.preventDefault();
      if (!state.user) return requestLogin();
      const input = form.elements.body;
      const body = input.value.trim();
      if (!body) return;
      const button = form.querySelector("button");
      button.disabled = true;
      try { state.ideaCommentsOpen.add(form.dataset.ideaCommentForm); await api("", { action: "add-idea-comment", id: form.dataset.ideaCommentForm, body }); await loadIdeas(); }
      catch (error) { showToast(error.message, "error"); }
      finally { button.disabled = false; }
    });

    $("#hubBlindtestStart")?.addEventListener("click", startBlindtest);
    $("#hubBlindtestExit")?.addEventListener("click", () => leaveBlindtestImmersive({ cancelGame: true }));
    $("#hubBlindtestOptions")?.addEventListener("click", (event) => { const answer = event.target.closest("[data-blind-answer]"); if (answer) answerBlindtest(answer.dataset.blindAnswer); });
    $("#hubBlindtestSound")?.addEventListener("click", (event) => { state.blind.sound = !state.blind.sound; event.currentTarget.setAttribute("aria-pressed", state.blind.sound); event.currentTarget.textContent = state.blind.sound ? "♪" : "×"; $("#hubBlindtestAudio").muted = !state.blind.sound; });
    window.addEventListener("immigre:authchange", (event) => { state.user = event.detail?.user || null; void flushBlindtestResults(); const view = document.body.dataset.appScreen; loadHomeEvents(); loadIdeas(); if (view === "calendar") loadCalendar(); if (view === "blindtest") loadBlindtestData(); });
    window.addEventListener("immigre:viewchange", (event) => {
      const view = event.detail?.view;
      if (view !== "blindtest") {
        stopBlindtest(true);
        leaveBlindtestImmersive({ exitNative: true });
      }
      if (view === "home") { loadHomeEvents(); loadIdeas(); }
      if (view === "calendar") loadCalendar();
      if (view === "ideas") loadIdeas();
      if (view === "blindtest") loadBlindtestData();
    });
    document.addEventListener("fullscreenchange", () => {
      const game = $("#hubBlindtestGame");
      if (!document.fullscreenElement && game?.classList.contains("is-immersive")) {
        leaveBlindtestImmersive({ cancelGame: true, exitNative: false });
      }
    });
  }

  function init() {
    if (!$("#hubCalendarView")) return;
    bindEvents();
    loadHomeEvents();
    loadIdeas();
    loadBlindtestData();
  }

  init();
  window.ImmigreCommunitySuite = {
    refresh(view = document.body.dataset.appScreen) {
      if (view === "calendar") return loadCalendar();
      if (view === "ideas") return loadIdeas();
      if (view === "blindtest") return loadBlindtestData();
      return Promise.resolve();
    },
  };
})();
