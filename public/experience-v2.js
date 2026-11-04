/* Immigré V2: one shared home for the public site and the Capacitor app. */
(() => {
  "use strict";
  const host = document.getElementById("hubHomeView") || document.getElementById("homePage");
  if (!host) return;
  const app = Boolean(document.getElementById("hubHomeView"));
  const profileOnly = app && document.body.classList.contains("classic-app-home");
  const $ = (selector, root = document) => root.querySelector(selector);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const number = (value) => Math.max(0, Number(value) || 0).toLocaleString("fr-FR");
  const date = (value, options = { day: "numeric", month: "short" }) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat("fr-FR", options).format(new Date(value)) : "—";
  const fallbackArt = "/assets/logos/immigre-production-logo-poster.png";
  const safeImage = (value) => {
    try { const url = new URL(value || fallbackArt, location.origin); return ["http:", "https:"].includes(url.protocol) ? url.href : fallbackArt; } catch { return fallbackArt; }
  };
  const icons = {
    home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
    music: '<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/>',
    social: '<path d="M21 11a9 9 0 0 1-9 9H4l-2 2V11a9 9 0 0 1 18-4"/><path d="M7 10h7M7 14h5"/>',
    games: '<path d="M7 7h10c3 0 5 12 2 13-2 1-4-3-5-3h-4c-1 0-3 4-5 3C2 19 4 7 7 7Z"/><path d="M7 10v5M4.5 12.5h5M15 11h.01M18 14h.01"/>',
    passport: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17h8M12 7v6M9 10h6"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4M7 14h3M14 14h3M7 17h3"/>',
    play: '<path d="m8 4 13 8-13 8Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    star: '<path d="m12 3 3 6 6 1-4.5 4.5 1 6-5.5-3-5.5 3 1-6L3 10l6-1Z"/>',
    vinyl: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3a9 9 0 0 1 9 9M12 6.5a5.5 5.5 0 0 1 5.5 5.5"/>',
    daily: '<path d="M12 2.5v2M4.6 5.6 6 7M2.5 13h2M19.5 13h2M18 7l1.4-1.4"/><path d="M7 15a5 5 0 0 1 10 0"/><path d="M3 19h18"/><path d="M14 15v-3.5l3-.8"/>',
    bubbles: '<path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="M19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v2.5L16 18h-3"/>',
    pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    pad: '<path d="M6 8h12a4 4 0 0 1 4 4v2.5a3.5 3.5 0 0 1-6.3 2.1L14.5 15h-5l-1.2 1.6A3.5 3.5 0 0 1 2 14.5V12a4 4 0 0 1 4-4Z"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.5" r=".6"/><circle cx="18" cy="13.5" r=".6"/>',
    heart: '<path d="M12 20s-7.5-4.6-9-9.4C2 7.2 4.4 4.5 7.4 4.5c2 0 3.5 1.2 4.6 2.8 1.1-1.6 2.6-2.8 4.6-2.8 3 0 5.4 2.7 4.4 6.1-1.5 4.8-9 9.4-9 9.4Z"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  };
  // Famille d'une mission : décide de son icône et de sa couleur.
  const missionKind = (m) => m?.action === "daily-vote" ? "vote" : m?.destination === "daily-kafmusic" ? "daily" : m?.destination === "social-post" ? "post" : m?.destination?.includes("social") ? "social" : m?.destination === "games" ? "games" : "music";
  const kindIcon = { vote: "heart", daily: "daily", post: "pen", social: "bubbles", games: "pad", music: "vinyl" };
  const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.arrow}</svg>`;
  const action = (destination, label, className = "exp-link") => `<button type="button" class="${className}" data-exp-go="${escape(destination)}">${label}</button>`;
  const localDayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const state = { data: null, recap: null, error: false, recapError: false, busy: null, generation: 0, focus: "all", search: "", lastLoaded: 0 };
  const dailyRhythmKey = "immigre-daily-rhythm-v1";
  const shell = document.createElement("div");
  shell.className = "experience-shell";
  shell.innerHTML = `<aside class="exp-rail" aria-label="Raccourcis Immigré">
    <div class="exp-edition"><span>IP</span><div>IMMIGRÉ<br><b>PRODUCTION</b></div><small>VOL. 02</small></div>
    <nav aria-label="Explorer">${[["home", "Ton accueil"], ["music", "Musique"], ["social", "La kommu"], ["games", "Les jeux"], ["passport", "Mon passeport"]].map(([id, label]) => action(id, `${icon(id)}<span>${label}</span>`, `exp-rail-link ${id === "home" ? "is-current" : ""}`)).join("")}</nav>
    <div class="exp-rail-bottom"><small>LES RENDEZ-VOUS</small>${action("calendar", `${icon("calendar")} Le Kalendar`, "exp-rail-link")}${action("ideas", `${icon("star")} Boîte à Kafidées`, "exp-rail-link")}<p>Souvent imité,<br>jamais égalé.</p><span>FAIT PAR LA KOMMU.</span></div>
  </aside><div class="exp-main">
    <div id="expHistoricHero"></div>
    <div class="exp-status" id="expStatus" role="status" hidden></div>
    <div class="exp-lead-grid">
    <section class="exp-today" aria-labelledby="expTodayTitle"><header><p class="exp-eyebrow">UN PEU CHAQUE JOUR</p><h2 id="expTodayTitle">Ton programme<span>.</span></h2></header><div id="expMissions"><p class="exp-empty">Tes missions arrivent…</p></div></section></div>
    <div class="exp-community-grid"><section class="exp-season" id="expSeason" aria-label="Saisons de la Kommu"></section><section class="exp-passport" aria-labelledby="expPassportTitle"><div class="exp-passport-top"><span>TON PASSEPORT</span>${icon("passport")}</div><p>UNIQUE. COMME TOI.</p><h2 id="expPassportTitle">Ton histoire<br>laisse une trace.</h2><div class="exp-stamp-preview" aria-hidden="true"><span>IMMIGRÉ<br><b>MEMBRE</b><small>DEPUIS LE PREMIER JOUR</small></span><span>LA KOMMU<br><b>C’EST NOUS</b><small>PASSEPORT PERSONNEL</small></span></div><div id="expPassportInfo"></div><div class="exp-passport-actions">${action("carnet", `Ouvrir mon carnet ${icon("arrow")}`, "exp-button")}${action("passport", "Mon passeport", "exp-link")}</div></section></div>
    <footer class="exp-footer"><span>IMMIGRÉ PRODUCTION <b>VOL. 02</b></span><div>${action("social", "Retrouver la kommu")}${action("contact", "Une idée, un souci ?")}</div></footer>
  </div>`;
  if (!profileOnly) {
    host.prepend(shell);
    const historicHero = $(".hub-preview-hero") || $(".web-app-member-hero");
    if (historicHero) $("#expHistoricHero").append(historicHero);
  } else {
    const programHost = $("#hubV2ProgramV2");
    const program = $(".exp-today", shell);
    if (programHost && program) {
      programHost.append(program);
      program.addEventListener("click", click);
    }
  }
  $(".exp-community-grid", shell)?.remove();

  const resume = document.createElement("div");
  resume.className = "exp-resume";
  resume.hidden = true;
  $("#expStatus", shell).after(resume);
  const dialog = document.createElement("dialog");
  dialog.className = "exp-dialog";
  dialog.setAttribute("aria-labelledby", "expDialogTitle");
  dialog.innerHTML = `<header><div><p class="exp-eyebrow">IMMIGRÉ PRODUCTION</p><h2 id="expDialogTitle"></h2></div><button type="button" data-exp-close aria-label="Fermer">×</button></header><div id="expDialogContent"></div>`;
  document.body.appendChild(dialog);

  const bridge = () => window.ImmigreExperienceBridge;
  const catalog = () => (bridge()?.catalog?.() || []).filter((track) => track.id && track.title);
  function go(destination) {
    if (destination === "carnet") return openCarnet();
    if (dialog.open) dialog.close();
    if (destination === "home") { host.scrollIntoView({ block: "start" }); return; }
    if (destination === "shop" || destination === "points") {
      if (!state.data?.user) return bridge()?.navigate("account");
      window.ImmigreKafcenter?.open(destination === "shop" ? "shop" : "overview");
      return;
    }
    bridge()?.navigate(destination);
  }

  function renderTracks() {}

  function renderResume() {
    if (profileOnly) return;
    const current = bridge()?.current?.();
    resume.hidden = !current?.track;
    if (!current?.track) return;
    resume.innerHTML = `<img src="${escape(safeImage(current.track.artwork))}" alt=""><span><small>${current.playing ? "EN ÉCOUTE" : "ON REPREND ?"}</small><strong>${escape(current.track.title)}</strong></span><button type="button" class="exp-button" data-exp-resume>${current.playing ? "Mettre en pause" : "Reprendre l’écoute"}</button>`;
  }

  function knownAccount() {
    if (window.ImmigreSocialKit?.user?.()) return true;
    try { return Boolean(JSON.parse(localStorage.getItem("immigre-v2-identity") || "null")?.id); } catch { return false; }
  }

  function renderMissions() {
    const target = $("#expMissions");
    if (!target) return;
    // Tant que la session n'a pas répondu, un compte déjà connu sur cet appareil voit un chargement, jamais l'accueil invité.
    if (!state.data?.user && (!state.data || state.error) && knownAccount()) {
      target.innerHTML = `<div class="exp-missions-loading" aria-busy="true"><i></i><i></i><i></i></div>`;
      return;
    }
    if (!state.data?.user) {
      target.innerHTML = `<div class="exp-guest-program">${icon("star")}<h3>Fais comme chez toi.</h3><p>Écoute, joue, découvre. Avec un compte, retrouve aussi tes missions et ta collection.</p>${action("account", "Rejoindre la kommu", "exp-button")}${action("social", "Découvrir le Social", "exp-link")}</div>`;
      return;
    }
    if (!state.recap) { target.innerHTML = `<p class="exp-empty">${state.recapError ? "Tes missions sont momentanément indisponibles." : "Chargement de tes missions…"}</p><button type="button" class="exp-link" data-exp-retry>Actualiser</button>`; return; }
    const missions = state.recap.missions || [];
    const complete = missions.filter((m) => m.complete).length;
    const hour = new Date().getHours();
    // Same clock as the home sky: real sunrise and sunset (sun-times.js), fixed hours as a fallback.
    const period = window.ImmigreSun?.period?.() || (hour < 5 ? "night" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening");
    const moment = period === "night" && hour < 12 ? { label: "CETTE NUIT", copy: "Une dernière écoute avant de dormir ?", destination: "music", icon: "music" }
      : period === "morning" ? { label: "CE MATIN", copy: "Commence doucement avec une écoute.", destination: "music", icon: "music" }
      : period === "afternoon" ? { label: "CET APRÈS-MIDI", copy: "Un passage dans la kommu ferait avancer ta journée.", destination: "social", icon: "social" }
        : { label: "CE SOIR", copy: "Termine en musique ou sur le plateau.", destination: "games", icon: "games" };
    const activity = { music: Number(state.recap.listens || 0), games: Number(state.recap.games || 0), social: Number(state.recap.posts || 0) + Number(state.recap.comments || 0) };
    const quietest = Object.entries(activity).sort((a, b) => a[1] - b[1])[0]?.[0] || moment.destination;
    const suggested = missions.find((mission) => !mission.complete && (mission.destination === moment.destination || mission.destination === quietest)) || missions.find((mission) => !mission.complete);
    const rhythm = (() => { try { return JSON.parse(localStorage.getItem(dailyRhythmKey) || "{}") || {}; } catch { return {}; } })();
    const today = localDayKey();
    rhythm[today] = { complete, total: missions.length, updatedAt: new Date().toISOString() };
    try { localStorage.setItem(dailyRhythmKey, JSON.stringify(Object.fromEntries(Object.entries(rhythm).slice(-21)))); } catch {}
    const week = Array.from({ length: 7 }, (_, offset) => { const day = new Date(); day.setDate(day.getDate() - (6 - offset)); const key = localDayKey(day); return { key, label: new Intl.DateTimeFormat("fr-FR", { weekday: "narrow" }).format(day), value: rhythm[key] }; });
    const dailyLoop = window.ImmigreRuntime?.enabled?.("dailyLoop") !== false;
    // Consecutive days with at least one mission done, counted from today (or yesterday while today is still empty).
    const streak = (() => {
      let count = 0;
      const day = new Date();
      if (!(rhythm[localDayKey(day)]?.complete > 0)) day.setDate(day.getDate() - 1);
      while (rhythm[localDayKey(day)]?.complete > 0 && count < 21) { count += 1; day.setDate(day.getDate() - 1); }
      return count;
    })();
    const streakMarkup = streak >= 2 ? `<b class="exp-streak" title="Jours consécutifs avec au moins une mission"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.6 3.4 4.8 5.6 4.8 10.7A4.8 4.8 0 0 1 12 18a4.8 4.8 0 0 1-4.8-4.8c0-2.4 1.3-4 2.4-5 .2 1.7 1 2.9 2.2 3.4C11.5 9.2 11.3 5.6 12 2.5z"/><path d="M12 21.5a3 3 0 0 1-3-3c0-1.6 1.4-2.7 1.9-4 .9 1.1 1.4 1.6 2.3 1.9.3-.9.4-1.6.4-2.4 1 .9 1.4 2.4 1.4 3.6a3 3 0 0 1-3 3z" opacity=".55"/></svg>${streak} jours</b>` : "";
    const priority = (m) => state.focus === "all" || (state.focus === "music" ? ["music", "daily-kafmusic"].includes(m.destination) : state.focus === "games" ? m.destination === "games" : ["social", "social-post"].includes(m.destination));
    const sorted = [...missions].sort((a, b) => Number(a.complete) - Number(b.complete) || Number(b === suggested) - Number(a === suggested) || Number(priority(b)) - Number(priority(a)));
    target.innerHTML = `${dailyLoop ? `<div class="exp-day-context" data-period="${period}"><span class="exp-mission-icon" data-kind="${suggested ? missionKind(suggested) : "music"}">${icon(period === "night" || period === "evening" ? "moon" : "sun")}</span><span><small>${moment.label}</small><strong>${escape(suggested ? `À toi de jouer : ${suggested.label}` : complete === missions.length ? "Programme terminé. Bien joué." : moment.copy)}</strong></span></div><div class="exp-week-rhythm" aria-label="Rythme des sept derniers jours">${week.map((day) => `<span class="${day.value?.total && day.value.complete >= day.value.total ? "is-complete" : day.value?.complete ? "is-active" : ""}" title="${day.key}"><i style="--exp-day-progress:${day.value?.total ? Math.round(day.value.complete / day.value.total * 100) : 0}%"></i><small>${escape(day.label)}</small></span>`).join("")}</div>` : ""}<div class="exp-mission-total"><strong>${complete}<span> / ${missions.length}</span></strong><span>missions accomplies</span>${streakMarkup}<progress max="${Math.max(1, missions.length)}" value="${complete}" aria-label="Missions accomplies"></progress><span class="exp-mission-segments" aria-hidden="true">${missions.map((m) => `<i class="${m.complete ? "is-on" : ""}" data-kind="${missionKind(m)}"></i>`).join("")}</span></div>${sorted.slice(0, 3).map((m) => `<button type="button" class="exp-mission ${m.complete ? "is-complete" : ""}${dailyLoop && m === suggested ? " is-suggested" : ""}" data-exp-go="${escape(m.action === "daily-vote" ? "vote" : m.destination || "home")}"><span class="exp-mission-icon" data-kind="${missionKind(m)}" style="--exp-p:${m.complete ? 100 : Math.min(100, Math.round(Number(m.progress || 0) / Math.max(1, Number(m.goal || 1)) * 100))}%">${icon(m.complete ? "check" : kindIcon[missionKind(m)])}</span><span><strong>${escape(m.label)}</strong><small>${m.complete ? "Accomplie" : `${number(m.progress)} / ${number(m.goal)}`}</small></span><b class="exp-mission-reward">${m.complete ? icon("check") : escape(m.rewardLabel || "")}</b></button>`).join("")}<button type="button" class="exp-link exp-all-missions" data-exp-missions>Voir toutes mes missions ${icon("arrow")}</button>`;
  }

  function seasonMarkup(season, full = false) {
    const phase = season.phase === "active" ? "EN CE MOMENT" : season.phase === "scheduled" ? "PROCHAIN RENDEZ-VOUS" : "DANS LES ARCHIVES";
    return `<div class="exp-season-heading"><span class="exp-label">LA SAISON DE LA KOMMU</span><span>${phase}</span></div><h2>${escape(season.title)}</h2><p>${escape(season.description)}</p><div class="exp-season-dates">${date(season.startsAt)} — ${date(season.endsAt, { day: "numeric", month: "long", year: "numeric" })}</div>${season.available ? `<div class="exp-season-count"><strong>${number(season.current)}<span> / ${number(season.goal)}</span></strong><span>membres participants</span></div><progress max="${season.goal}" value="${Math.min(season.goal, season.current)}" aria-label="Objectif collectif"></progress><p class="exp-season-note">${season.complete ? "Objectif collectif atteint !" : "Chaque membre compte une fois."}${season.participated ? " Tu fais partie de l’aventure." : ""}</p>` : '<p class="exp-empty">Le compteur est momentanément indisponible.</p>'}${full ? '<p class="exp-season-rules">Une écoute, un post, un commentaire, une playlist ou un résultat de jeu récompensé pendant la période suffit. Les participations sont comptées dans l’historique Kafpoints. Cette saison n’ajoute pas de récompense en KP.</p>' : ""}<div class="exp-season-actions">${season.phase === "active" ? action(season.destination, `Rejoindre le mouvement ${icon("arrow")}`, "exp-button") : action("calendar", "Voir le Kalendar", "exp-button")}${!full ? '<button type="button" class="exp-link" data-exp-season>Le rendez-vous en détail</button>' : '<button type="button" class="exp-link" data-exp-share>Copier le lien du rendez-vous</button>'}</div>`;
  }

  function renderSeason() {
    const season = state.data?.seasons?.[0];
    $("#expSeason").innerHTML = season ? seasonMarkup(season) : `<div class="exp-season-heading"><span class="exp-label">ÇA SE VIT ENSEMBLE</span>${icon("social")}</div><h2>La kommu,<br>c’est vous.</h2><p>Une playlist à partager, un rendez-vous à proposer, une idée un peu folle. Fais vivre la maison à ta façon.</p><div class="exp-community-links">${action("social-post", `${icon("social")} Partager quelque chose ${icon("arrow")}`, "exp-community-link")}${action("calendar", `${icon("calendar")} Retrouver les rendez-vous ${icon("arrow")}`, "exp-community-link")}${action("ideas", `${icon("star")} Proposer une Kafidée ${icon("arrow")}`, "exp-community-link")}</div>${state.data?.seasonsAvailable === false ? '<small>Les saisons ne sont pas disponibles pour le moment.</small>' : ''}`;
  }

  function render() {
    const status = $("#expStatus");
    if (!profileOnly && status) {
      status.hidden = !state.error;
      status.innerHTML = `Ton espace n’a pas pu être actualisé. La musique et les rubriques restent accessibles. <button type="button" data-exp-retry>Réessayer</button>`;
    }
    const earned = (state.data?.stamps || []).filter((stamp) => stamp.earnedAt).length;
    const passportInfo = $("#expPassportInfo");
    if (passportInfo) passportInfo.textContent = state.data?.user ? `${earned} souvenir${earned > 1 ? "s" : ""} retrouvé${earned > 1 ? "s" : ""} dans ton parcours.` : "Tes découvertes, tes premières fois, tes souvenirs.";
    renderMissions();
    if (!profileOnly) renderResume();
    if (dialog.open && dialog.dataset.view === "carnet") { fillCarnet(); appendSeasonMemories(); }
  }

  async function requestJson(path, signal) {
    const response = await fetch(path, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal });
    if (!response.ok) throw new Error("Unavailable");
    return response.json();
  }

  async function refresh(force = false) {
    if (state.busy || (!force && Date.now() - state.lastLoaded < 45000)) return state.busy;
    const generation = state.generation;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    state.busy = (async () => {
      const [data, recap] = await Promise.allSettled([
        requestJson("/api/experience", controller.signal),
        window.ImmigreCommunityRecap?.load
          ? window.ImmigreCommunityRecap.load({ force })
          : requestJson("/api/community?view=personal-recap", controller.signal),
      ]);
      if (generation !== state.generation) return;
      state.error = data.status !== "fulfilled";
      if (!state.error) {
        if (state.data?.user?.id !== data.value.user?.id) state.recap = null;
        state.data = data.value;
      }
      state.recapError = recap.status !== "fulfilled";
      if (!state.recapError) state.recap = recap.value.personalRecap || null;
      state.lastLoaded = Date.now();
      render();
    })().finally(() => { clearTimeout(timeout); state.busy = null; });
    return state.busy;
  }

  function openDialog(view, title, content) {
    dialog.dataset.view = view;
    $("#expDialogTitle").textContent = title;
    $("#expDialogContent").innerHTML = content;
    if (!dialog.open) dialog.showModal();
    document.body.classList.add("exp-dialog-open");
  }
  function fillCarnet() {
    const user = state.data?.user, stamps = state.data?.stamps || [];
    $("#expDialogContent").innerHTML = !user ? `<p class="exp-dialog-intro">Tes premières écoutes, ta première playlist, ton entrée sur le plateau. Retrouve les moments qui font ton histoire.</p>${action("account", "Me connecter pour ouvrir mon carnet", "exp-button")}` : state.data.carnetAvailable === false ? `<p class="exp-empty">Ton carnet est momentanément indisponible.</p><button type="button" data-exp-retry class="exp-button">Réessayer</button>` : `<div class="exp-carnet-owner"><span>${escape(user.displayName)}</span><small>Membre depuis le ${date(user.createdAt, { day: "numeric", month: "long", year: "numeric" })}</small></div><p class="exp-dialog-intro">Tes premières fois, retrouvées dans ton historique. Les tampons se révèlent au fil de tes activités.</p><div class="exp-stamps">${stamps.map((stamp) => `<button type="button" class="exp-stamp ${stamp.earnedAt ? "is-earned" : ""}" data-exp-stamp="${escape(stamp.id)}"><span>${escape(stamp.symbol)}</span><strong>${escape(stamp.title)}</strong><small>${stamp.earnedAt ? date(stamp.earnedAt, { day: "numeric", month: "short", year: "numeric" }) : "À découvrir"}</small>${stamp.earnedAt ? icon("check") : icon("arrow")}</button>`).join("")}</div><p class="exp-fineprint">Le carnet reflète les données conservées dans ton compte. Aucun point n’est ajouté ou dépensé en l’ouvrant.</p>${action("passport", `Personnaliser mon passeport ${icon("arrow")}`, "exp-button")}`;
  }
  function openCarnet() { openDialog("carnet", "Le carnet de la kommu", ""); fillCarnet(); appendSeasonMemories(); }
  function appendSeasonMemories() {
    if (!state.data?.user) return;
    const memories = (state.data.seasons || []).filter((season) => season.available && season.participated && season.complete && season.phase !== "scheduled");
    if (!memories.length) return;
    const section = document.createElement("section");
    section.className = "exp-season-memories";
    section.innerHTML = `<h3>On l’a fait ensemble</h3><p class="exp-fineprint">Les objectifs collectifs auxquels tu as contribué.</p>${memories.map((season) => `<button type="button" class="exp-search-result" data-exp-memory="${escape(season.id)}">${icon("star")}<span><strong>${escape(season.title)}</strong><small>${date(season.startsAt)} — ${date(season.endsAt)} · Objectif atteint</small></span>${icon("arrow")}</button>`).join("")}`;
    $("#expDialogContent").appendChild(section);
  }
  function openSeason(id) {
    const season = state.data?.seasons?.find((item) => item.id === id) || state.data?.seasons?.[0];
    if (!season) return;
    openDialog("season", "Le rendez-vous", `<div class="exp-season exp-season-detail">${seasonMarkup(season, true)}</div>`);
    dialog.dataset.season = season.id;
  }
  function openMissions() {
    const missions = state.recap?.missions || [];
    openDialog("missions", "Tes missions du jour", missions.length ? `<p class="exp-dialog-intro">À ton rythme. Les progrès se mettent à jour après validation de l’activité.</p>${missions.map((m) => `<button type="button" class="exp-mission" data-exp-go="${escape(m.action === "daily-vote" ? "vote" : m.destination || "home")}"><span class="exp-mission-icon">${icon(m.complete ? "check" : "star")}</span><span><strong>${escape(m.label)}</strong><small>${escape(m.hint || "")} · ${number(m.progress)} / ${number(m.goal)}</small></span><b>${escape(m.rewardLabel || "")}</b></button>`).join("")}` : `<p class="exp-empty">Connecte-toi pour retrouver tes missions.</p>${action("account", "Me connecter", "exp-button")}`);
  }

  function click(event) {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-exp-close")) return dialog.close();
    if (button.hasAttribute("data-exp-resume")) { bridge()?.toggle?.(); return; }
    if (button.dataset.expMemory) return openSeason(button.dataset.expMemory);
    if (button.hasAttribute("data-exp-release")) return openDialog("release", "Bienvenue dans la V2", '<p class="exp-dialog-intro">La musique, les jeux et la kommu ont une nouvelle maison.</p><ul class="exp-release-list"><li>Un accueil commun au site et à l’app, avec tes missions du jour.</li><li>Une bibliothèque musicale avec recherche, pagination et affichage en mosaïque ou en lignes.</li><li>Un carnet qui retrouve tes premières fois dans ton historique.</li><li>Des saisons collectives, programmées par la production.</li></ul><p class="exp-fineprint">Tes Kafpoints, tes objets et ton compte restent les mêmes.</p>');
    if (button.hasAttribute("data-exp-retry")) return void refresh(true);
    if (button.hasAttribute("data-exp-missions")) return openMissions();
    if (button.hasAttribute("data-exp-season")) return openSeason();
    if (button.dataset.expGo) return go(button.dataset.expGo);
    if (button.dataset.expPlay) {
      if (dialog.open) dialog.close();
      bridge()?.play(button.dataset.expPlay);
      return;
    }
    if (button.dataset.expStamp) {
      const stamp = state.data?.stamps?.find((item) => item.id === button.dataset.expStamp);
      if (stamp) openDialog("stamp", stamp.title, `<div class="exp-stamp-detail">${icon(stamp.earnedAt ? "check" : "star")}<p>${escape(stamp.description)}</p><strong>${stamp.earnedAt ? `Souvenir du ${date(stamp.earnedAt, { day: "numeric", month: "long", year: "numeric" })}` : "Ton prochain souvenir commence ici."}</strong></div>${action(stamp.destination, "Explorer cette activité", "exp-button")}<button class="exp-link" type="button" data-exp-go="carnet">Retour au carnet</button>`);
      return;
    }
    if (button.hasAttribute("data-exp-share")) {
      const url = new URL(location.origin + (app ? "/social-app/" : "/"));
      url.searchParams.set("season", dialog.dataset.season);
      navigator.clipboard?.writeText(url.href).then(() => { button.textContent = "Lien copié !"; }).catch(() => { button.textContent = "Copie le lien ci-dessous"; });
      let link = $(".exp-share-url", dialog);
      if (!link) { link = document.createElement("input"); link.className = "exp-share-url"; link.readOnly = true; link.setAttribute("aria-label", "Lien du rendez-vous"); button.after(link); }
      link.value = url.href;
    }
  }
  shell.addEventListener("click", click); dialog.addEventListener("click", click);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } });
  dialog.addEventListener("close", () => document.body.classList.remove("exp-dialog-open"));
  dialog.addEventListener("keydown", (event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); dialog.close(); } });
  const resetIdentity = () => { state.generation += 1; state.data = null; state.recap = null; state.lastLoaded = 0; if (["stamp", "missions", "season"].includes(dialog.dataset.view)) { dialog.close(); $("#expDialogContent").replaceChildren(); } render(); const pending = state.busy; if (pending) pending.finally(() => refresh(true)); else void refresh(true); };
  window.addEventListener("immigre:authchange", resetIdentity);
  window.addEventListener("immigre:site-user", (event) => { if (state.data?.user?.id !== event.detail?.user?.id) resetIdentity(); });
  window.addEventListener("immigre:catalog", renderTracks);
  window.addEventListener("immigre:playerchange", renderResume);
  window.addEventListener("immigre:activity-refresh", () => refresh(true));
  window.addEventListener("immigre:kafpoints-refresh", () => refresh(true));
  window.addEventListener("immigre:runtime-ready", render);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.addEventListener("immigre:viewchange", (event) => { if (event.detail?.view === "home") refresh(); });
  document.addEventListener("error", (event) => { if (event.target.tagName === "IMG" && (shell.contains(event.target) || dialog.contains(event.target)) && !event.target.dataset.expFallback) { event.target.dataset.expFallback = "1"; event.target.src = fallbackArt; } }, true);
  $("#adminSeasonPreview")?.addEventListener("click", () => {
    const title = $("#adminOperationTitle").value || "Ta prochaine saison";
    openDialog("preview", "Aperçu · non publié", `<div class="exp-season exp-season-detail">${seasonMarkup({ title, description: $("#adminSeasonDescription").value, goal: Math.max(2, Number($("#adminOperationValue").value) || 25), current: 0, phase: "scheduled", startsAt: $("#adminOperationStart").value, endsAt: $("#adminOperationEnd").value, available: true }, true)}</div>`);
    dialog.querySelector("[data-exp-share]")?.remove();
  });
  if (!profileOnly) {
    document.body.classList.add("experience-v2");
    const release = document.createElement("button");
    release.className = "exp-link"; release.type = "button"; release.dataset.expRelease = ""; release.textContent = "Nouveautés V2";
    $(".exp-footer > div", shell).prepend(release);
  }
  const passportHost = $("#hubPassportView") || $("#webPassportSection");
  if (passportHost && !profileOnly) {
    const entry = document.createElement("div");
    entry.className = "exp-carnet-entry";
    entry.innerHTML = `<span>${icon("passport")} <strong>Chaque première fois compte.</strong></span><button type="button" data-exp-go="carnet">Ouvrir mon carnet ${icon("arrow")}</button>`;
    entry.addEventListener("click", click); passportHost.prepend(entry);
  }
  if (app) document.body.classList.remove("app-v2-boot");
  render();
  void refresh().then(() => {
    const seasonId = new URLSearchParams(location.search).get("season");
    if (seasonId && state.data?.seasons?.some((season) => season.id === seasonId)) openSeason(seasonId);
  });
})();
