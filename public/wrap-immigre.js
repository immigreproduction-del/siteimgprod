/* « Ton Wrap Immigré Prod » v2 : l'année de chaque membre en histoires animées plein écran, avec son son de l'année en fond.
   Données : /api/community?view=year-wrap (functions/api/_wrap.js).
   Réservé à l'appli (APK Android ou web app ajoutée à l'écran d'accueil de l'iPhone) : ailleurs, on renvoie vers l'appli.
   Ouverture : carte de l'accueil, bouton du profil, ?wrap=1, ou window.ImmigreWrap.open().
   Tests : ?wrap-demo=1 (année d'exemple), ?wrap-anywhere=1 (hors appli), ?wrap-gate=1 (écran « dans l'appli »),
   ?wrap-motion=1 (animations même avec « réduire les animations »).
   Toutes les animations bougent transform / opacity (ou une toile) : le téléphone les calcule sur la carte graphique, sans saccades. */
(() => {
  "use strict";

  const MUTE_KEY = "immigre-wrap-muted";
  const APK_URL = "/assets/downloads/Immigre-App-latest.apk";
  const APP_URL = "https://immigreprod.pages.dev/social-app/?wrap=1";
  const params = new URLSearchParams(window.location.search);
  const demo = params.get("wrap-demo") === "1";
  const html = document.documentElement;
  const isLocal = /^(localhost|127\.|\[::1\])/.test(window.location.hostname);
  const reduced = () => params.get("wrap-motion") !== "1" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const weakDevice = () => (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const fmt = (value) => new Intl.NumberFormat("fr-FR").format(Math.round(Number(value) || 0));
  const plural = (count, one, many) => `${fmt(count)} ${Math.abs(count) > 1 ? many : one}`;
  const MONTHS_SHORT = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const ua = navigator.userAgent || "";
  const device = /android/i.test(ua) ? "android" : /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : "desktop";

  // Dans l'appli : l'APK Android (Capacitor) ou la web app lancée depuis l'écran d'accueil.
  function inApp() {
    if (params.get("wrap-gate") === "1") return false;
    if (params.get("wrap-anywhere") === "1" || isLocal) return true;
    return html.classList.contains("app-standalone") || html.classList.contains("app-android-apk") || Boolean(window.navigator.standalone)
      || Boolean(window.matchMedia?.("(display-mode: standalone)").matches) || Boolean(window.Capacitor?.isNativePlatform?.());
  }

  // L'année affichée : celle qui se termine. En janvier, on revoit encore l'année d'avant.
  const wrapYear = (date = new Date()) => (date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear());
  const inSeason = (date = new Date()) => date.getMonth() === 11 || date.getMonth() === 0;

  const cloudinaryImage = (url) => {
    try {
      const source = new URL(String(url || ""));
      return source.hostname === "res.cloudinary.com" ? `/api/cloudinary-image?source=${encodeURIComponent(source.href)}` : source.href;
    } catch { return ""; }
  };

  const PERSONAS = {
    noctambule: ["Le Noctambule", "Quand la kommu dort, toi tu montes le son.", "🌙", ["#3b2cff", "#ff2fd0", "#0b0a2a"]],
    melomane: ["Le Mélomane", "Le catalogue Immigré Prod n'a plus de secret pour toi.", "🎧", ["#ff6a3d", "#ff2fd0", "#ffd23f"]],
    kommentateur: ["Le Kommentateur", "Pas un post sans ton avis. La kommu t'entend.", "💬", ["#ffd23f", "#ff6a3d", "#ff2f6d"]],
    kompetiteur: ["Le Kompétiteur", "Tu ne joues pas. Tu gagnes.", "🏆", ["#b6ff3a", "#2fe7ff", "#1b8a3a"]],
    explorateur: ["L'Explorateur", "Chaque recoin du Kafmonde porte tes pas.", "🧭", ["#5ccbff", "#b6ff3a", "#1c5bff"]],
    fidele: ["Le Fidèle", "Toujours là. Jour après jour.", "🔥", ["#ff4d2e", "#ffb347", "#ff2fd0"]],
    observateur: ["L'Observateur", "Discret, mais toujours dans les parages.", "👀", ["#8a5bff", "#2fe7ff", "#ff2fd0"]],
  };

  function hourMood(hour) {
    if (hour >= 5 && hour <= 10) return ["Lève-tôt", "Tu lances la journée en musique.", "dawn"];
    if (hour >= 11 && hour <= 16) return [hour <= 13 ? "Pause de midi" : "L'après-midi", hour <= 13 ? "La musique, c'est ton vrai déjeuner." : "Tes après-midis ont une bande-son.", "day"];
    if (hour >= 17 && hour <= 21) return ["La soirée", "Le soir, c'est ton heure.", "dusk"];
    return ["Noctambule", "Quand tout le monde dort, toi tu écoutes.", "night"];
  }

  // ---------- Données ----------
  function demoData() {
    const art = "/assets/logos/immigre-production-logo-poster.png";
    const year = wrapYear();
    return {
      year,
      user: { name: "Camille", username: "camille", memberSince: `${year - 1}-03-12T10:00:00Z`, newThisYear: false },
      music: {
        plays: 1284, minutes: 4312, distinctTracks: 61, activeDays: 203, streak: 19, peakMonth: 6, peakMonthLabel: "juillet", peakHour: 23, nightShare: 41,
        months: [40, 62, 88, 71, 95, 120, 168, 140, 101, 133, 150, 116], hours: Array(24).fill(1),
        top: [
          { id: "a", title: "Kafkalino", plays: 142, artwork: art }, { id: "b", title: "Nuit blanche à Kafville", plays: 118, artwork: art },
          { id: "c", title: "Ouin ouin", plays: 97, artwork: art }, { id: "d", title: "Le retour du Kaf", plays: 81, artwork: art }, { id: "e", title: "Keur keur", plays: 64, artwork: art },
        ],
        firstTrack: { title: "Kafkalino", at: `${year}-01-01T00:12:00Z`, artwork: art }, topPercent: 4, listenersCount: 120,
      },
      kommu: { topTrack: { id: "b", title: "Nuit blanche à Kafville", plays: 5210, listeners: 88, artwork: art }, plays: 48200, listeners: 120 },
      social: { posts: 37, reposts: 9, likesReceived: 412, reactionsReceived: 96, comments: 158, kapsules: 23, bestPost: { body: "Pas besoin de GTA 6 pour jouer à l'une des meilleures histoires de GTA.", likes: 31, mediaUrl: "" }, topFan: { name: "Fafanou", likes: 44 } },
      votes: { total: 214, keur: 141, ouin: 73, team: "keur" },
      kafpoints: { earned: 12840, spent: 4200, purchases: 6, rank: 7, topPercent: 6 },
      games: { total: 96, favorite: { key: "kafmillion", name: "Qui veut gagner des Kafpoints", games: 54, best: 25000, unit: "KP" }, list: [], kafmillionBest: 25000, kafmillionQuestion: 12 },
      monde: { xp: 8600 },
      persona: "noctambule",
    };
  }

  // Préchargé dès que l'appli est au calme : à l'ouverture, le Wrap est déjà là.
  let prefetched = null;
  function fetchWrap({ fresh = false } = {}) {
    if (demo) return Promise.resolve(demoData());
    if (prefetched && !fresh && Date.now() - prefetched.at < 5 * 60_000) return prefetched.promise;
    const promise = fetch(`/api/community?view=year-wrap&year=${wrapYear()}`, { credentials: "same-origin", cache: "no-store" }).then(async (response) => {
      if (response.status === 401) throw Object.assign(new Error("login"), { login: true });
      if (!response.ok) throw new Error("unavailable");
      return response.json();
    });
    prefetched = { at: Date.now(), promise };
    promise.catch(() => { if (prefetched?.promise === promise) prefetched = null; });
    return promise;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const image = new Image();
      image.decoding = "async";
      image.onload = () => (image.decode ? image.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(image));
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }
  const timeout = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ---------- Musique de fond ----------
  function createMusic() {
    const audio = new Audio();
    audio.preload = "auto";
    audio.loop = true;
    audio.setAttribute("playsinline", "");
    let current = "";
    let wanted = null;
    let muted = (() => { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } })();
    let fade = 0;
    let started = false;
    const setVolume = (value) => { try { audio.volume = Math.max(0, Math.min(1, value)); } catch {} };
    const fadeTo = (target, ms, then) => {
      clearInterval(fade);
      const start = audio.volume;
      const began = performance.now();
      fade = setInterval(() => {
        const t = Math.min(1, (performance.now() - began) / ms);
        setVolume(start + (target - start) * t * t * (3 - 2 * t));
        if (t >= 1) { clearInterval(fade); then?.(); }
      }, 30);
    };
    const load = (track) => {
      if (!track?.streamUrl || !window.ImmigreAudio) return false;
      if (current === track.streamUrl) return true;
      current = track.streamUrl;
      window.ImmigreAudio.attach(audio, { streamUrl: track.streamUrl, streamFormat: track.streamFormat || "" }, () => {});
      const seek = () => {
        // On démarre vers le refrain (un gros tiers du morceau), pas sur l'intro.
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (Number(track.durationMs) || 0) / 1000;
        if (duration > 60) { try { audio.currentTime = duration * .34; } catch {} }
      };
      audio.addEventListener("loadedmetadata", seek, { once: true });
      return true;
    };
    return {
      get muted() { return muted; },
      prepare(track) { wanted = track; load(track); },
      // Appelé dans le geste de l'utilisateur (le bouton « Lancer ») : iOS n'autorise le son qu'à ce moment-là.
      begin() {
        started = true;
        setVolume(0);
        if (!muted && current) audio.play().then(() => fadeTo(.9, 1600)).catch(() => {});
      },
      play(track) {
        if (!track?.streamUrl || track.streamUrl === current) { if (started && !muted && current && audio.paused) audio.play().catch(() => {}); return; }
        wanted = track;
        const swap = () => {
          if (wanted !== track) return;
          load(track);
          setVolume(0);
          if (started && !muted) audio.play().then(() => fadeTo(.9, 1100)).catch(() => {});
        };
        if (started && !audio.paused) fadeTo(0, 500, swap); else swap();
      },
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
        if (muted) fadeTo(0, 250, () => audio.pause());
        else if (current) { started = true; audio.play().then(() => fadeTo(.9, 600)).catch(() => {}); }
        return muted;
      },
      pause() { audio.pause(); },
      resume() { if (started && !muted && current) audio.play().catch(() => {}); },
      duck(on) { if (started && !muted && !audio.paused) fadeTo(on ? .35 : .9, 400); },
      stop() {
        fadeTo(0, 450, () => { audio.pause(); window.ImmigreAudio?.detach(audio); audio.removeAttribute("src"); });
        current = "";
      },
    };
  }

  // Icônes dessinées en SVG : certains Android n'ont pas les symboles ♫ ♥ ❚❚ dans leurs polices et affichent des carrés.
  const ICONS = {
    note: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5.5l11-2.5v12a3 3 0 1 1-2-2.83V7.6L9 9.2z"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.9 0 6 4.1 4.5 7.4C19.5 16.4 12 21 12 21z"/></svg>`,
    soundOn: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16.5 9.5l5 5m0-5l-5 5"/></svg>`,
    play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l13-7.5z"/></svg>`,
    close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>`,
  };

  // ---------- Briques de texte et de décor ----------
  // Mots qui montent un par un dans leur ligne.
  const words = (text, delay = 0, step = 70) => String(text).split(" ").map((word, index) => `<span class="iw-w"><span style="--d:${delay + index * step}ms">${esc(word)}</span></span>`).join(" ");
  // Lettres qui tombent en 3D, une par une.
  const chars = (text, delay = 0, step = 38) => String(text).split(" ").map((word, wordIndex, all) => {
    const offset = all.slice(0, wordIndex).join(" ").length + (wordIndex ? 1 : 0);
    return `<span class="iw-word">${[...word].map((char, index) => `<span class="iw-c" style="--d:${delay + (offset + index) * step}ms">${esc(char)}</span>`).join("")}</span>`;
  }).join(" ");
  // Compteur à rouleaux : chaque chiffre fait un tour complet avant de s'arrêter, de gauche à droite.
  function odometer(value, delay = 300) {
    const text = fmt(value);
    let digitIndex = 0;
    return `<span class="iw-odo" aria-label="${esc(text)}">${[...text].map((char) => {
      if (!/\d/.test(char)) return `<span class="iw-odo-sep" aria-hidden="true">${/\s/.test(char) ? "&#8239;" : esc(char)}</span>`;
      const index = digitIndex++;
      return `<span class="iw-odo-d" aria-hidden="true"><span class="iw-odo-strip" style="--to:${-(10 + Number(char))}em;--d:${delay + index * 120}ms">${"01234567890123456789".split("").map((digit) => `<b>${digit}</b>`).join("")}</span></span>`;
    }).join("")}</span>`;
  }
  const counter = (value, delay = 300) => `<b class="iw-count" data-count="${Math.round(Number(value) || 0)}" data-delay="${delay}">0</b>`;
  const aurora = () => `<div class="iw-aurora" aria-hidden="true"><i></i><i></i><i></i></div>`;
  const shapes = (kind) => `<div class="iw-shapes iw-shapes-${kind}" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
  const cover = (track, extra = "") => track?.artwork
    ? `<img class="iw-cover${extra ? ` ${extra}` : ""}" src="${esc(track.artwork)}" alt="" decoding="async" />`
    : `<span class="iw-cover iw-cover-empty${extra ? ` ${extra}` : ""}" aria-hidden="true">${ICONS.note}</span>`;

  // ---------- Les écrans ----------
  function buildSlides(data) {
    const { music, kommu, social, votes, kafpoints, games, monde, user, year } = data;
    const name = user?.name || "toi";
    const top = music.top || [];
    const slides = [];
    const add = (slide) => slides.push({ duration: 7000, music: top[0], ambient: "", ...slide });

    add({
      key: "intro", theme: "intro", duration: 7200, burst: 1150, shake: 1150, ambient: "sparkles",
      html: `${aurora()}${shapes("intro")}
        <div class="iw-shock" aria-hidden="true" style="--d:1050ms"></div>
        <div class="iw-intro-year" aria-label="${year}">${String(year).split("").map((digit, index) => `<span style="--d:${250 + index * 240}ms">${digit}</span>`).join("")}</div>
        <p class="iw-kicker iw-pop" style="--d:1500ms">IMMIGRÉ PROD PRÉSENTE</p>
        <h2 class="iw-title iw-title-xl">${chars("Ton Wrap", 1650)}<br />${chars("Immigré Prod", 1950)}</h2>
        <p class="iw-sub iw-pop" style="--d:2700ms">${esc(name)}, on rembobine ton année.</p>`,
    });

    if (music.plays > 0) {
      const days = music.minutes / 1440;
      add({
        key: "minutes", theme: "minutes", duration: 7800, ambient: "notes",
        html: `${aurora()}<div class="iw-eq" aria-hidden="true">${Array.from({ length: 14 }, (_, index) => `<i style="--i:${index};--h:${.35 + ((index * 37) % 11) / 14}"></i>`).join("")}</div>
          <p class="iw-lead">${words("Cette année, tu as écouté")}</p>
          <div class="iw-giant iw-giant-glow">${odometer(music.minutes, 500)}</div>
          <p class="iw-unit iw-pop" style="--d:900ms">minutes d'Immigré Prod</p>
          <p class="iw-sub iw-pop" style="--d:2900ms">${days >= 1 ? `Soit <strong>${fmt(Math.floor(days))} jour${days >= 2 ? "s" : ""}</strong> de son non-stop.` : `${plural(music.plays, "écoute", "écoutes")} au compteur.`}</p>
          ${music.topPercent ? `<div class="iw-stamp" style="--d:3600ms"><small>TOP</small><b>${music.topPercent} %</b><small>de la kommu</small></div>` : ""}`,
      });
    }

    if (music.firstTrack) {
      const date = new Date(music.firstTrack.at);
      add({
        key: "first", theme: "first", duration: 6400, ambient: "sparkles",
        html: `${aurora()}${shapes("dots")}
          <p class="iw-lead">${words("Ton année a commencé avec")}</p>
          <div class="iw-first"><div class="iw-tilt">${cover(music.firstTrack, "iw-drop")}<span class="iw-glare" aria-hidden="true"></span></div><strong class="iw-pop" style="--d:1000ms">${esc(music.firstTrack.title)}</strong></div>
          <p class="iw-sub iw-pop" style="--d:1600ms">le ${date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, à ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.</p>`,
      });
    }

    if (top[0]) {
      add({
        key: "tease", theme: "tease", duration: 4600, ambient: "", duck: true,
        html: `${aurora()}<div class="iw-pulse" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <p class="iw-lead iw-center iw-tease-text">${words("Un son t'a suivi")}<br />${words("toute l'année…", 600)}</p>
          <div class="iw-countdown" aria-hidden="true"><b style="--d:2000ms">3</b><b style="--d:2700ms">2</b><b style="--d:3400ms">1</b></div>`,
      });
      add({
        key: "top1", theme: "top1", duration: 8600, burst: 700, ambient: "embers",
        html: `${aurora()}<div class="iw-rays" aria-hidden="true"></div>
          <p class="iw-kicker iw-pop" style="--d:100ms">TON SON DE L'ANNÉE</p>
          <div class="iw-vinyl"><span class="iw-vinyl-disc" aria-hidden="true"></span><div class="iw-vinyl-sleeve">${cover(top[0], "iw-vinyl-cover")}<span class="iw-glare" aria-hidden="true"></span></div></div>
          <h2 class="iw-title iw-center">${chars(top[0].title, 900, 45)}</h2>
          <p class="iw-sub iw-center iw-pop" style="--d:1900ms"><strong>${counter(top[0].plays, 1900)} écoutes.</strong> Il ne t'a jamais lâché.</p>`,
      });
    }

    if (top.length >= 2) {
      add({
        key: "top5", theme: "top5", duration: 9000, ambient: "notes",
        html: `${aurora()}${shapes("rings")}
          <p class="iw-lead">${words("Tes sons les plus écoutés")}</p>
          <ol class="iw-top5">${top.map((track, index) => `<li class="${index === 0 ? "is-first" : ""}" style="--d:${700 + index * 420}ms"><b>${index + 1}</b><span class="iw-top5-cover">${cover(track)}</span><span class="iw-top5-text"><strong>${esc(track.title)}</strong><small>${plural(track.plays, "écoute", "écoutes")}</small></span>${index === 0 ? `<i class="iw-crown" aria-hidden="true">👑</i>` : ""}</li>`).join("")}</ol>`,
      });
    }

    if (music.peakHour >= 0 && music.plays >= 5) {
      const [label, text, sky] = hourMood(music.peakHour);
      const night = sky === "night";
      // Le soleil (ou la lune) suit un arc : à gauche au lever, en haut à midi (ou minuit), à droite au coucher.
      const angle = night ? ((music.peakHour + 6) % 24) / 12 * 180 - 90 : (music.peakHour - 6) / 12 * 180 - 90;
      add({
        key: "hour", theme: `hour-${sky}`, duration: 7600, ambient: night ? "stars" : "sparkles",
        html: `<div class="iw-sky" aria-hidden="true"></div>
          <div class="iw-arc" aria-hidden="true" style="--angle:${Math.max(-95, Math.min(95, angle)).toFixed(1)}deg"><span class="iw-arc-line"></span><span class="iw-orbit"><i class="iw-orb ${night ? "is-moon" : "is-sun"}"></i></span></div>
          <p class="iw-lead">${words("Ton heure préférée pour écouter")}</p>
          <div class="iw-giant iw-pop" style="--d:1900ms">${String(music.peakHour).padStart(2, "0")}h</div>
          <h2 class="iw-title">${chars(label, 2200)}</h2>
          <p class="iw-sub iw-pop" style="--d:2900ms">${esc(text)}</p>`,
      });
    }

    if (music.peakMonth >= 0 && music.plays >= 10) {
      const max = Math.max(...music.months, 1);
      const heights = music.months.map((value) => Math.max(4, Math.round((value / max) * 100)));
      const points = heights.map((height, index) => `${((index + .5) * (100 / 12)).toFixed(2)},${Math.max(2, 100 - height - 4)}`).join(" ");
      add({
        key: "months", theme: "months", duration: 7600, ambient: "",
        html: `${aurora()}<p class="iw-lead">${words("Ton année, mois par mois")}</p>
          <div class="iw-chart">
            <div class="iw-bars" aria-hidden="true">${music.months.map((value, index) => `<span class="${index === music.peakMonth ? "is-peak" : ""}" style="--h:${Math.max(4, Math.round((value / max) * 100))}%;--d:${300 + index * 85}ms"><i>${index === music.peakMonth ? `<em class="iw-bubble">${fmt(value)}</em>` : ""}</i><small>${MONTHS_SHORT[index]}</small></span>`).join("")}</div>
            <svg class="iw-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" pathLength="1" /></svg>
          </div>
          <h2 class="iw-title">${words(`En ${music.peakMonthLabel}, tu étais à fond.`, 1900)}</h2>`,
      });
    }

    if (music.activeDays > 0) {
      const lit = Math.round((Math.min(365, music.activeDays) / 365) * 182);
      // Les jours s'allument en vague diagonale, pas dans l'ordre de lecture.
      // 13 rangées qui tombent l'une après l'autre (13 animations, pas 182 : Android sature vite en calques).
      const cells = Array.from({ length: 13 }, (_, row) => `<div style="--d:${row * 70}ms">${Array.from({ length: 14 }, (_, col) => {
        const index = row * 14 + col;
        return `<i class="${((index * 7919) % 182) < lit ? "is-on" : ""}"></i>`;
      }).join("")}</div>`).join("");
      add({
        key: "days", theme: "days", duration: 7200, ambient: "",
        html: `<div class="iw-days" aria-hidden="true">${cells}</div>
          <div class="iw-days-copy"><div class="iw-giant">${odometer(music.activeDays, 600)}</div>
          <p class="iw-unit iw-pop" style="--d:800ms">jours en musique avec nous</p>
          ${music.streak >= 2 ? `<p class="iw-streak iw-pop" style="--d:2300ms"><span aria-hidden="true">🔥</span> Ta plus longue série : <strong>${plural(music.streak, "jour", "jours")} d'affilée</strong></p>` : ""}</div>`,
      });
    }

    if (kommu?.topTrack) {
      const dots = Math.max(6, Math.min(26, kommu.topTrack.listeners || 6));
      const ring = (count) => Array.from({ length: count }, (_, index) => `<i style="--r:${((360 / count) * index).toFixed(1)}deg"></i>`).join("");
      add({
        key: "kommu", theme: "kommu", duration: 7600, ambient: "notes", music: kommu.topTrack.streamUrl ? kommu.topTrack : top[0],
        html: `${aurora()}
          <p class="iw-lead">${words("Et toute la kommu, elle, a écouté en boucle")}</p>
          <div class="iw-orbitals"><div class="iw-ring iw-ring-a" aria-hidden="true">${ring(Math.ceil(dots / 2))}</div><div class="iw-ring iw-ring-b" aria-hidden="true">${ring(Math.floor(dots / 2))}</div>${cover(kommu.topTrack, "iw-drop iw-orbit-cover")}</div>
          <strong class="iw-big-name iw-pop" style="--d:1200ms">${esc(kommu.topTrack.title)}</strong>
          <p class="iw-sub iw-pop" style="--d:1800ms"><strong>${counter(kommu.topTrack.plays, 1800)} écoutes</strong>, par ${plural(kommu.topTrack.listeners, "membre", "membres")}.${top[0] && top[0].id === kommu.topTrack.id ? " <strong>Comme toi.</strong>" : ""}</p>`,
      });
    }

    if (social.posts + social.comments + social.reposts + social.likesReceived > 0) {
      add({
        key: "social", theme: "social", duration: 8600, ambient: "hearts",
        html: `${aurora()}
          <p class="iw-lead">${words("Sur le Social, tu n'as pas chômé")}</p>
          <div class="iw-tiles">
            <div style="--d:500ms">${counter(social.posts, 500)}<small>post${social.posts > 1 ? "s" : ""}</small></div>
            <div class="iw-tile-keur" style="--d:700ms"><img src="/assets/daily-vote/keur-keur-160.webp" alt="" />${counter(social.likesReceived, 700)}<small>keurs reçus</small></div>
            <div style="--d:900ms">${counter(social.comments, 900)}<small>commentaires</small></div>
            <div style="--d:1100ms">${counter(social.reposts, 1100)}<small>repost${social.reposts > 1 ? "s" : ""}</small></div>
          </div>
          ${social.bestPost ? `<figure class="iw-post" style="--d:2000ms">${social.bestPost.mediaUrl ? `<img src="${esc(cloudinaryImage(social.bestPost.mediaUrl))}" alt="" />` : ""}<blockquote>${esc(social.bestPost.body || "Ton post en image")}</blockquote><figcaption><span class="iw-heart" aria-hidden="true">${ICONS.heart}</span> ${plural(social.bestPost.likes, "keur", "keurs")} · ton post le plus aimé</figcaption></figure>` : ""}
          ${social.topFan ? `<p class="iw-sub iw-pop" style="--d:3000ms">Ton plus grand fan : <strong>${esc(social.topFan.name)}</strong>, ${plural(social.topFan.likes, "keur", "keurs")}.</p>` : ""}`,
      });
    }

    if (votes.total > 0) {
      const keurShare = Math.round((votes.keur / votes.total) * 100);
      add({
        key: "votes", theme: `votes-${votes.team}`, duration: 7400, ambient: "", shake: 1950,
        html: `${aurora()}<p class="iw-lead">${words(`${plural(votes.total, "vote", "votes")} du jour. Le verdict :`)}</p>
          <div class="iw-versus" style="--k:${keurShare}%">
            <div class="iw-team iw-team-keur"><img src="/assets/daily-vote/keur-keur-160.webp" alt="" /><b>${keurShare} %</b><small>keur keur</small></div>
            <div class="iw-team iw-team-ouin"><img src="/assets/daily-vote/ouin-ouin-160.webp" alt="" /><b>${100 - keurShare} %</b><small>ouin ouin</small></div>
            <span class="iw-vs" aria-hidden="true">VS</span><span class="iw-spark" aria-hidden="true"></span>
          </div>
          <h2 class="iw-title iw-center">${words(votes.team === "keur" ? "Team keur keur, pour toujours." : "Team ouin ouin, et fier de l'être.", 2300)}</h2>`,
      });
    }

    if (kafpoints.earned > 0) {
      add({
        key: "kafpoints", theme: "kafpoints", duration: 7400, ambient: "coins",
        html: `${aurora()}<p class="iw-lead">${words("Côté Kafpoints, tu as amassé")}</p>
          <div class="iw-giant iw-gold">${odometer(kafpoints.earned, 500)}</div>
          <p class="iw-unit iw-pop" style="--d:900ms">KP gagnés cette année</p>
          ${kafpoints.rank && kafpoints.rank <= 10 ? `<div class="iw-medal" style="--d:2600ms"><b>${kafpoints.rank}${kafpoints.rank === 1 ? "er" : "e"}</b><small>de la kommu</small></div>` : kafpoints.topPercent ? `<p class="iw-sub iw-pop" style="--d:2600ms">Top <strong>${kafpoints.topPercent} %</strong> de la kommu.</p>` : ""}
          ${kafpoints.spent ? `<p class="iw-sub iw-pop" style="--d:3200ms">Et ${fmt(kafpoints.spent)} KP dépensés sans regret.</p>` : ""}`,
      });
    }

    if (games.total > 0 && games.favorite) {
      add({
        key: "games", theme: "games", duration: 7400, ambient: "sparkles", shake: 2600,
        html: `${aurora()}${shapes("pixels")}
          <p class="iw-lead">${words(`${plural(games.total, "partie jouée", "parties jouées")}. Ton jeu :`)}</p>
          <h2 class="iw-title iw-title-xl iw-neon">${chars(games.favorite.name, 700, 32)}</h2>
          <p class="iw-sub iw-pop" style="--d:1900ms">${plural(games.favorite.games, "partie", "parties")}${games.favorite.best ? `, record à <strong>${fmt(games.favorite.best)} ${esc(games.favorite.unit)}</strong>` : ""}.</p>
          ${games.favorite.best ? `<div class="iw-record" style="--d:2500ms">RECORD</div>` : ""}
          ${games.kafmillionBest && games.favorite.key !== "kafmillion" ? `<p class="iw-sub iw-pop" style="--d:3100ms">Au QVGDK, ton plus gros chèque : <strong>${fmt(games.kafmillionBest)} KP</strong>.</p>` : ""}`,
      });
    }

    if (monde.xp > 0) {
      add({
        key: "monde", theme: "monde", duration: 7000, ambient: "sparkles",
        html: `${shapes("clouds")}
          <p class="iw-lead">${words("Dans le Kafmonde, tu as gagné")}</p>
          <div class="iw-giant">${odometer(monde.xp, 500)}</div>
          <p class="iw-unit iw-pop" style="--d:800ms">points d'expérience</p>
          <div class="iw-xp" aria-hidden="true"><i></i></div>
          <p class="iw-sub iw-pop" style="--d:2600ms">Kafville se souvient de toi.</p>`,
      });
    }

    const [personaName, personaText, personaIcon, personaColors] = PERSONAS[data.persona] || PERSONAS.observateur;
    add({
      key: "persona", theme: "persona", duration: 9000, burst: 2700, ambient: "sparkles",
      html: `${aurora()}<p class="iw-lead iw-center">${words("Ton profil Immigré Prod de l'année")}</p>
        <div class="iw-card-flip"><div class="iw-card" style="--p1:${personaColors[0]};--p2:${personaColors[1]};--p3:${personaColors[2]}"><div class="iw-card-back" aria-hidden="true"><img src="/assets/logos/immigre-production-logo.png" alt="" /></div><div class="iw-card-front"><span class="iw-card-icon" aria-hidden="true">${personaIcon}</span><strong>${esc(personaName)}</strong><p>${esc(personaText)}</p><small>${year} · ${esc(name)}</small><i class="iw-holo" aria-hidden="true"></i></div></div></div>`,
    });

    add({
      key: "rdv", theme: "rdv", duration: 7600, burst: 2300, shake: 2250, ambient: "stars",
      html: `${aurora()}<div class="iw-firework" aria-hidden="true">${Array.from({ length: 12 }, (_, index) => `<i style="--r:${index * 30}deg"></i>`).join("")}</div>
        <p class="iw-kicker iw-pop iw-center" style="--d:200ms">MERCI D'AVOIR FAIT VIBRER ${year}</p>
        <h2 class="iw-title iw-title-xl iw-center">${chars("Rendez-vous", 500)}</h2>
        <div class="iw-rdv-year" aria-label="fin ${year + 1}"><span class="iw-rdv-fin">fin</span><span class="iw-rdv-num">${String(year).slice(0, 3)}<span class="iw-rdv-flip"><span><b>${String(year).slice(3)}</b><b>${String(year + 1).slice(3)}</b></span></span></span></div>
        <p class="iw-sub iw-center iw-pop" style="--d:3000ms">Même kommu, encore plus de sons.<br />On remet ça, ${esc(name)}.</p>`,
    });

    const stats = [
      ["Minutes", fmt(music.minutes)],
      music.activeDays ? ["Jours", fmt(music.activeDays)] : null,
      social.likesReceived ? ["Keurs", fmt(social.likesReceived)] : ["Posts", fmt(social.posts)],
      kafpoints.earned ? ["Kafpoints", fmt(kafpoints.earned)] : null,
    ].filter(Boolean).slice(0, 4);
    add({
      key: "summary", theme: "summary", duration: 0, burst: 900, ambient: "sparkles",
      html: `${aurora()}<div class="iw-summary">
          <article class="iw-poster" style="--p1:${personaColors[0]};--p2:${personaColors[1]};--p3:${personaColors[2]}">
            <i class="iw-holo" aria-hidden="true"></i>
            <header class="iw-poster-head" style="--d:300ms"><img src="/assets/logos/immigre-production-logo.png" alt="" /><span>WRAP IMMIGRÉ PROD</span><b>${year}</b></header>
            <div class="iw-poster-hero" style="--d:450ms">
              <div class="iw-poster-cover">${cover(top[0] || null)}</div>
              <div class="iw-poster-id"><small>LE WRAP DE</small><strong>${esc(name)}</strong><span class="iw-poster-persona">${personaIcon} ${esc(personaName)}</span></div>
            </div>
            <div class="iw-poster-body">
              <section class="iw-poster-top" style="--d:650ms"><small>MES SONS</small><ol>${(top.length ? top : [{ title: "—" }]).slice(0, 5).map((track, index) => `<li style="--i:${index}"><b>${index + 1}</b><span>${esc(track.title)}</span></li>`).join("")}</ol></section>
              <section class="iw-poster-stats" style="--d:850ms">${stats.map(([label, value], index) => `<div style="--i:${index}"><small>${label.toUpperCase()}</small><b>${value}</b></div>`).join("")}</section>
            </div>
            <footer class="iw-poster-foot" style="--d:1100ms">${votes.team ? `<span class="iw-poster-team"><img src="/assets/daily-vote/${votes.team === "keur" ? "keur-keur" : "ouin-ouin"}-160.webp" alt="" />Team ${votes.team === "keur" ? "keur keur" : "ouin ouin"}</span>` : "<span>Immigré App</span>"}<span class="iw-poster-rdv">RDV fin ${year + 1}</span></footer>
          </article>
          <div class="iw-summary-actions">
            <button type="button" class="iw-cta" data-iw-share><span>Partager mon Wrap</span></button>
            <button type="button" class="iw-link" data-iw-replay>Revoir depuis le début</button>
          </div>
          <p class="iw-share-status" data-iw-share-status role="status"></p>
        </div>`,
    });
    return slides;
  }

  // ---------- Image à partager (1080 × 1920, sans pochettes : elles viennent d'un autre site et bloqueraient l'export) ----------
  async function shareImage(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const c = canvas.getContext("2d");
    const font = (size, weight = 900) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const gradient = c.createLinearGradient(0, 0, 1080, 1920);
    gradient.addColorStop(0, "#ff4d2e");
    gradient.addColorStop(.5, "#ff2fd0");
    gradient.addColorStop(1, "#4b1fff");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 1920);
    const blob = (x, y, r, color) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    blob(900, 300, 520, "rgba(255, 210, 63, .55)");
    blob(120, 1500, 620, "rgba(47, 231, 255, .35)");
    blob(700, 1100, 420, "rgba(20, 0, 30, .35)");
    const logo = await loadImage("/assets/logos/immigre-production-logo.png");
    if (logo) c.drawImage(logo, 90, 110, 120, 120);
    c.fillStyle = "#fff";
    c.font = font(40);
    c.fillText(`MON WRAP IMMIGRÉ PROD ${data.year}`, 240, 186);
    c.font = font(132);
    c.fillText(String(data.user?.name || "").slice(0, 14), 86, 410);
    const top = (data.music.top || []).slice(0, 5);
    c.font = font(38, 800);
    c.globalAlpha = .8;
    c.fillText("MES SONS", 90, 530);
    c.globalAlpha = 1;
    top.forEach((track, index) => {
      c.font = font(64);
      c.fillText(`${index + 1}`, 90, 620 + index * 104);
      c.font = font(54, 800);
      let title = String(track.title || "");
      while (c.measureText(title).width > 840 && title.length > 4) title = `${title.slice(0, -2)}…`;
      c.fillText(title, 170, 620 + index * 104);
    });
    const [personaName] = PERSONAS[data.persona] || PERSONAS.observateur;
    const rows = [["MINUTES", fmt(data.music.minutes)], ["PROFIL", personaName]];
    if (data.votes?.team) rows.push(["TEAM", data.votes.team === "keur" ? "Keur keur" : "Ouin ouin"]);
    if (data.kafpoints?.earned) rows.push(["KAFPOINTS", `${fmt(data.kafpoints.earned)} KP`]);
    if (rows.length < 4 && data.social?.likesReceived) rows.push(["KEURS REÇUS", fmt(data.social.likesReceived)]);
    rows.forEach(([label, value], index) => {
      const y = 1210 + index * 150;
      c.globalAlpha = .8; c.font = font(36, 800); c.fillText(label, 90, y); c.globalAlpha = 1;
      c.font = font(76); c.fillText(value, 90, y + 84);
    });
    c.font = font(34, 700);
    c.globalAlpha = .85;
    c.fillText(`Rendez-vous fin ${Number(data.year) + 1} · Immigré App`, 90, 1840);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  // ---------- Effets en toile : confettis, ambiances, pluie de Kafpoints ----------
  function createFx(canvas, quiet) {
    const context = canvas.getContext("2d");
    // Toile plein écran : sur Android on plafonne la définition, la différence ne se voit pas et ça reste à 60 images/s.
    const ratioCap = weakDevice() ? 1.1 : device === "android" ? 1.5 : 2;
    // Notes et cœurs dessinés une fois dans de petites images, puis simplement recopiés : jamais de police
    // (sur certains Android, ♪ et ♥ n'existent pas et deviennent des carrés).
    const sprites = new Map();
    const SHAPES = {
      note: "M9 18.5a3 3 0 1 1-2-2.83V5.5l11-2.5v12a3 3 0 1 1-2-2.83V7.6L9 9.2z",
      heart: "M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.9 0 6 4.1 4.5 7.4C19.5 16.4 12 21 12 21z",
    };
    const sprite = (shape, color) => {
      const key = `${shape}:${color}`;
      if (sprites.has(key)) return sprites.get(key);
      const size = 64;
      const art = document.createElement("canvas");
      art.width = size;
      art.height = size;
      const g = art.getContext("2d");
      g.scale(size / 24, size / 24);
      g.fillStyle = color;
      g.fill(new Path2D(SHAPES[shape]));
      sprites.set(key, art);
      return art;
    };
    const bits = [];
    let ambient = "";
    let frame = 0;
    let paused = false;
    let width = 0;
    let height = 0;
    let coin = null;
    loadImage("/assets/icons/kafpoints.png").then((image) => { coin = image; });
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, ratioCap);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const palette = ["#ff4d2e", "#ff2fd0", "#2fe7ff", "#ffd23f", "#b6ff3a", "#ffffff", "#8a5bff"];
    const spawnAmbient = () => {
      const base = { age: 0, kind: ambient, spin: (Math.random() - .5) * .04, r: Math.random() * 6.28 };
      if (ambient === "coins") return { ...base, x: Math.random() * width, y: -30, vx: (Math.random() - .5) * .5, vy: 2.2 + Math.random() * 3, size: 20 + Math.random() * 20, life: 520 };
      if (ambient === "notes") return { ...base, x: Math.random() * width, y: height + 20, vx: (Math.random() - .5) * .4, vy: -(.6 + Math.random() * 1.1), size: 16 + Math.random() * 14, life: 700, glyph: "note", color: palette[Math.floor(Math.random() * palette.length)] };
      if (ambient === "hearts") return { ...base, x: Math.random() * width, y: height + 20, vx: (Math.random() - .5) * .5, vy: -(.8 + Math.random() * 1.3), size: 14 + Math.random() * 20, life: 600, glyph: "heart", color: Math.random() < .7 ? "#ff2f6d" : "#ffffff" };
      if (ambient === "embers") return { ...base, x: width / 2 + (Math.random() - .5) * width * .8, y: height + 10, vx: (Math.random() - .5) * .8, vy: -(1 + Math.random() * 2.2), size: 2 + Math.random() * 3, life: 360, color: Math.random() < .5 ? "#ffd23f" : "#ff6a3d" };
      if (ambient === "stars") return { ...base, x: Math.random() * width, y: Math.random() * height * .7, vx: 0, vy: 0, size: .8 + Math.random() * 1.8, life: 240 + Math.random() * 200, twinkle: true, color: "#ffffff" };
      return { ...base, x: Math.random() * width, y: Math.random() * height, vx: (Math.random() - .5) * .25, vy: -(.15 + Math.random() * .35), size: 1.2 + Math.random() * 2.6, life: 300 + Math.random() * 200, twinkle: true, color: "#ffffff" };
    };
    const targetAmbient = () => ({ coins: 26, notes: 16, hearts: 18, embers: 40, stars: 60, sparkles: 30 }[ambient] || 0) * (weakDevice() ? .55 : device === "android" ? .8 : 1);
    function draw() {
      frame = 0;
      if (paused) return;
      context.clearRect(0, 0, width, height);
      const ambientCount = bits.reduce((sum, bit) => sum + (bit.kind && bit.kind === ambient ? 1 : 0), 0);
      if (ambient && ambientCount < targetAmbient() && Math.random() < .5) bits.push(spawnAmbient());
      for (let i = bits.length - 1; i >= 0; i -= 1) {
        const bit = bits[i];
        bit.age += 1;
        if (bit.kind === "confetti") { bit.vy += .2; bit.vx *= .985; bit.vy *= .995; }
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.r += bit.spin;
        const fadeIn = Math.min(1, bit.age / 18);
        const fadeOut = Math.max(0, Math.min(1, (bit.life - bit.age) / 24));
        let alpha = Math.min(fadeIn, fadeOut);
        if (bit.twinkle) alpha *= .45 + .55 * Math.abs(Math.sin(bit.age * .05 + bit.r));
        context.globalAlpha = alpha;
        if (bit.kind === "confetti") {
          context.save();
          context.translate(bit.x, bit.y);
          context.rotate(bit.r);
          context.scale(1, Math.cos(bit.age * .2 + bit.r));
          context.fillStyle = bit.color;
          context.fillRect(-6, -3, 12, 6);
          context.restore();
        } else if (bit.kind === "coins") {
          if (coin) {
            const squash = Math.abs(Math.cos(bit.age * .06 + bit.r));
            context.drawImage(coin, bit.x - (bit.size / 2) * squash, bit.y - bit.size / 2, bit.size * squash, bit.size);
          }
        } else if (bit.glyph) {
          context.drawImage(sprite(bit.glyph, bit.color), bit.x + Math.sin(bit.age * .03 + bit.r) * 10 - bit.size / 2, bit.y - bit.size / 2, bit.size, bit.size);
        } else {
          context.fillStyle = bit.color;
          context.beginPath();
          context.arc(bit.x, bit.y, bit.size, 0, Math.PI * 2);
          context.fill();
        }
        if (bit.age > bit.life || bit.y > height + 60 || bit.y < -60) bits.splice(i, 1);
      }
      context.globalAlpha = 1;
      if (bits.length || ambient) frame = requestAnimationFrame(draw);
    }
    const run = () => { if (!frame && !paused && !quiet) frame = requestAnimationFrame(draw); };
    window.addEventListener("resize", resize);
    resize();
    return {
      ambient(next) {
        ambient = quiet ? "" : next || "";
        // Les particules de l'écran précédent s'effacent vite au lieu de déborder sur le suivant.
        bits.forEach((bit) => { if (bit.kind !== ambient) bit.life = Math.min(bit.life, bit.age + 22); });
        run();
      },
      burst(x = width / 2, y = height * .55, count = 140) {
        if (quiet) return;
        const total = Math.round(count * (weakDevice() ? .6 : 1));
        for (let i = 0; i < total; i += 1) {
          const angle = -Math.PI / 2 + (Math.random() - .5) * 2.6;
          const force = 7 + Math.random() * 11;
          bits.push({ kind: "confetti", x, y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, r: Math.random() * 6, spin: (Math.random() - .5) * .35, age: 0, life: 120 + Math.random() * 40, color: palette[i % palette.length] });
        }
        run();
      },
      pause(value) { paused = value; if (!value) run(); },
      stop() { paused = true; cancelAnimationFrame(frame); window.removeEventListener("resize", resize); },
    };
  }

  // ---------- Écran « c'est dans l'appli » (navigateur, site web) ----------
  function gateMarkup() {
    const android = `<a class="iw-cta" href="${APK_URL}" download><span>Télécharger l'appli Android</span></a>`;
    const ios = `<ol class="iw-steps"><li><b>1</b>Ouvre <strong>immigreprod.pages.dev/social-app</strong> dans <strong>Safari</strong></li><li><b>2</b>Touche <strong>Partager</strong></li><li><b>3</b>Choisis <strong>Sur l'écran d'accueil</strong></li></ol><a class="iw-cta" href="/social-app/"><span>Ouvrir Immigré App</span></a>`;
    const body = device === "android" ? android : device === "ios" ? ios
      : `<div class="iw-gate-qr"><canvas data-iw-qr width="180" height="180" aria-label="QR code vers Immigré App"></canvas><p>Scanne avec ton téléphone.</p></div><div class="iw-gate-both"><div><small>ANDROID</small><a class="iw-link" href="${APK_URL}" download>Télécharger l'APK</a></div><div><small>IPHONE</small><span>Safari › Partager › Sur l'écran d'accueil</span></div></div>`;
    return `<div class="iw-gate">
        <div class="iw-gate-phone" aria-hidden="true"><span>${wrapYear()}</span><i></i></div>
        <p class="iw-kicker">TON WRAP ${wrapYear()}</p>
        <h2 class="iw-title">Le Wrap, ça se vit dans l'appli.</h2>
        <p class="iw-sub">Pas d'appli, pas de Wrap. Installe Immigré App, c'est gratuit et ça prend trente secondes.</p>
        ${body}
      </div>`;
  }
  function paintQr(scope) {
    const canvas = scope.querySelector("[data-iw-qr]");
    if (canvas && window.ImmigreQRCode?.toCanvas) window.ImmigreQRCode.toCanvas(canvas, APP_URL, { width: 180, margin: 1, color: { dark: "#12060a", light: "#ffffff" } }).catch(() => {});
  }
  // Pour la page Wrapped du site : la même invitation, dans la page.
  function renderGate(container) {
    if (!container) return;
    container.innerHTML = `<section class="iw-gate-page iw-theme-intro">${aurora()}${gateMarkup()}</section>`;
    paintQr(container);
  }

  // ---------- Lecteur d'histoires ----------
  let current = null;

  function open() {
    if (current) return;
    const quiet = reduced();
    const appMode = inApp();
    const music = createMusic();
    // Le lecteur de l'appli (natif sur Android) se met en pause : le Wrap a sa propre bande-son.
    if (appMode) {
      try { window.ImmigreHub?.pause?.(); } catch {}
    }
    const pausedOthers = appMode ? [...document.querySelectorAll("audio, video")].filter((media) => !media.paused) : [];
    pausedOthers.forEach((media) => media.pause());
    const root = document.createElement("div");
    root.className = `iw${quiet ? " is-quiet" : ""}${weakDevice() ? " is-weak" : ""}`;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Ton Wrap Immigré Prod");
    root.innerHTML = `
      <div class="iw-stage" data-iw-stage>
        <div class="iw-viewport" data-iw-viewport></div>
        <canvas class="iw-fx" aria-hidden="true"></canvas>
        <div class="iw-chrome">
          <div class="iw-bars-top" aria-hidden="true"></div>
          <div class="iw-top">
            <span class="iw-brand"><img src="/assets/logos/immigre-production-logo.png" alt="" /><span>Wrap ${wrapYear()}</span></span>
            <button type="button" class="iw-btn" data-iw-mute aria-label="${music.muted ? "Remettre le son" : "Couper le son"}" hidden>${music.muted ? ICONS.soundOff : ICONS.soundOn}</button>
            <button type="button" class="iw-btn iw-btn-close" data-iw-close aria-label="Fermer">${ICONS.close}</button>
          </div>
        </div>
        <div class="iw-paused-badge" aria-hidden="true"><i></i><i></i></div>
      </div>`;
    document.body.append(root);
    document.body.classList.add("iw-open");
    const stage = root.querySelector("[data-iw-stage]");
    const viewport = root.querySelector("[data-iw-viewport]");
    const barsTop = root.querySelector(".iw-bars-top");
    const muteButton = root.querySelector("[data-iw-mute]");
    const fx = createFx(root.querySelector(".iw-fx"), quiet);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const themeBefore = themeMeta?.getAttribute("content") || "";

    let slides = [];
    let index = -1;
    let elapsed = 0;
    let last = 0;
    let frame = 0;
    let paused = false;
    let data = null;
    let shareBlob = null;
    let counters = [];
    let timers = [];
    let origin = null;

    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    function close() {
      if (!current) return;
      current = null;
      cancelAnimationFrame(frame);
      clearTimers();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      music.stop();
      fx.stop();
      if (themeMeta && themeBefore) themeMeta.setAttribute("content", themeBefore);
      root.classList.add("is-leaving");
      setTimeout(() => {
        root.remove();
        document.body.classList.remove("iw-open");
        pausedOthers.forEach((media) => media.play?.().catch(() => {}));
      }, quiet ? 0 : 420);
    }

    // Un écran fixe (chargement, prêt, erreur, appli requise) : pas de barres, pas d'horloge.
    function showStatic(markup, theme) {
      const node = document.createElement("section");
      node.className = `iw-slide iw-theme-${theme} is-current is-static`;
      node.innerHTML = `<div class="iw-content">${markup}</div>`;
      viewport.querySelectorAll(".iw-slide").forEach((old) => { old.classList.remove("is-current"); old.classList.add("is-out"); setTimeout(() => old.remove(), 500); });
      viewport.append(node);
      requestAnimationFrame(() => node.classList.add("is-in"));
      return node;
    }

    function renderBars() {
      barsTop.innerHTML = slides.map(() => "<i><b></b></i>").join("");
    }
    function paintBars() {
      [...barsTop.children].forEach((bar, i) => {
        bar.firstElementChild.style.transform = `scaleX(${i < index ? 1 : 0})`;
      });
    }

    function show(next, direction = 1) {
      if (!slides.length) return;
      const target = Math.max(0, Math.min(slides.length - 1, next));
      if (target === index && direction !== 0) return;
      index = target;
      elapsed = 0;
      clearTimers();
      const slide = slides[index];
      const node = document.createElement("section");
      node.className = `iw-slide iw-theme-${slide.theme} is-current ${direction < 0 ? "from-back" : "from-front"}`;
      node.dataset.key = slide.key;
      // La révélation en cercle part de l'endroit touché (ou du bord droit quand l'écran avance tout seul).
      const rect = viewport.getBoundingClientRect();
      const ox = origin ? origin.x - rect.left : rect.width * .85;
      const oy = origin ? origin.y - rect.top : rect.height * .5;
      node.style.setProperty("--ox", `${Math.round(ox)}px`);
      node.style.setProperty("--oy", `${Math.round(oy)}px`);
      // Un petit disque de 40 px agrandi jusqu'au coin le plus loin : la carte graphique l'étire sans redessiner,
      // là où un clip-path ferait tout repeindre à chaque image (saccades sur Android).
      const far = Math.max(Math.hypot(ox, oy), Math.hypot(rect.width - ox, oy), Math.hypot(ox, rect.height - oy), Math.hypot(rect.width - ox, rect.height - oy));
      node.style.setProperty("--iris", ((far / 20) * 1.04).toFixed(2));
      origin = null;
      node.innerHTML = `<i class="iw-iris" aria-hidden="true"></i><div class="iw-content">${slide.html}</div>`;
      viewport.querySelectorAll(".iw-slide").forEach((old) => {
        old.classList.remove("is-current");
        old.classList.add(direction < 0 ? "is-out-back" : "is-out");
        setTimeout(() => old.remove(), 800);
      });
      viewport.append(node);
      counters = [...node.querySelectorAll("[data-count]")].map((element) => ({ element, target: Number(element.dataset.count) || 0, delay: Number(element.dataset.delay) || 300, shown: -1 }));
      paintBars();
      requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add("is-in")));
      const style = getComputedStyle(node);
      const bg = style.getPropertyValue("--bg").trim();
      if (themeMeta && bg) themeMeta.setAttribute("content", bg);
      music.play(slide.music);
      music.duck(Boolean(slide.duck));
      fx.ambient(slide.ambient);
      if (slide.burst) later(() => fx.burst(), quiet ? 0 : slide.burst);
      if (slide.shake && !quiet) later(() => { stage.classList.remove("is-shake"); void stage.offsetWidth; stage.classList.add("is-shake"); haptic("heavy"); }, slide.shake);
      haptic(["top1", "persona", "intro"].includes(slide.key) ? "success" : "light");
      if (slide.key === "summary") {
        prepareShare();
        if (!demo) { try { localStorage.setItem(`immigre-wrap-done-${wrapYear()}`, "1"); } catch {} }
      }
    }

    async function prepareShare() {
      try { shareBlob = await shareImage(data); } catch { shareBlob = null; }
    }

    async function share(node) {
      const status = node.querySelector("[data-iw-share-status]");
      if (!shareBlob) shareBlob = await shareImage(data).catch(() => null);
      if (!shareBlob) { if (status) status.textContent = "L'image n'a pas pu être préparée."; return; }
      const file = new File([shareBlob], `wrap-immigre-prod-${data.year}.png`, { type: "image/png" });
      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: `Mon Wrap Immigré Prod ${data.year}`, text: "Mon année Immigré Prod 🔥" });
          if (status) status.textContent = "Partagé !";
          haptic("success");
          return;
        }
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
      // Sans partage natif : l'image s'affiche, un appui long l'enregistre.
      const url = URL.createObjectURL(shareBlob);
      const card = node.querySelector(".iw-poster");
      if (card && !node.querySelector(".iw-share-image")) card.insertAdjacentHTML("afterend", `<img class="iw-share-image" src="${url}" alt="Mon Wrap Immigré Prod ${data.year}" />`);
      if (device === "desktop") {
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.append(link);
        link.click();
        link.remove();
      }
      if (status) status.textContent = "Image prête : appui long dessus pour l'enregistrer.";
    }

    // Une seule horloge pour la barre de progression et les compteurs : une pause fige tout.
    function tick(time) {
      frame = requestAnimationFrame(tick);
      const step = last ? Math.min(250, time - last) : 0;
      last = time;
      if (index < 0 || paused) return;
      const slide = slides[index];
      elapsed += step;
      for (const item of counters) {
        const t = quiet ? 1 : Math.max(0, Math.min(1, (elapsed - item.delay) / 1700));
        const value = Math.round(item.target * (t === 1 ? 1 : 1 - 2 ** (-10 * t)));
        if (value !== item.shown) { item.shown = value; item.element.textContent = fmt(value); }
      }
      const bar = barsTop.children[index]?.firstElementChild;
      if (slide.duration) {
        if (bar) bar.style.transform = `scaleX(${Math.min(1, elapsed / slide.duration)})`;
        if (elapsed >= slide.duration) show(index + 1);
      } else if (bar) bar.style.transform = "scaleX(1)";
    }

    const setPaused = (value) => {
      if (paused === value) return;
      paused = value;
      root.classList.toggle("is-paused", value);
      fx.pause(value);
      if (value) music.pause(); else music.resume();
    };
    const onKey = (event) => {
      if (event.key === "Escape") close();
      else if (index >= 0 && event.key === "ArrowRight") show(index + 1, 1);
      else if (index >= 0 && event.key === "ArrowLeft") show(index - 1, -1);
      else if (index >= 0 && event.key === " ") { event.preventDefault(); setPaused(!paused); }
    };
    const onVisibility = () => { if (index >= 0) setPaused(document.hidden); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);

    root.querySelector("[data-iw-close]").addEventListener("click", close);
    muteButton.addEventListener("click", () => {
      const muted = music.toggleMute();
      muteButton.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
      muteButton.setAttribute("aria-label", muted ? "Remettre le son" : "Couper le son");
    });

    // Gestes : toucher à droite = suivant, à gauche = précédent, glisser à gauche/droite = pareil,
    // maintenir = pause (tout se fige), tirer vers le bas = l'écran suit le doigt puis se ferme.
    let press = null;
    viewport.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button, a, canvas[data-iw-qr]")) return;
      press = { x: event.clientX, y: event.clientY, at: performance.now(), held: false, drag: "" };
      press.timer = setTimeout(() => { if (press && !press.drag) { press.held = true; setPaused(true); } }, 200);
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!press) return;
      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      if (!press.drag && Math.hypot(dx, dy) > 12) {
        press.drag = Math.abs(dy) > Math.abs(dx) && dy > 0 ? "down" : Math.abs(dx) > Math.abs(dy) ? "side" : "none";
        clearTimeout(press.timer);
        if (press.held) { press.held = false; setPaused(false); }
        if (press.drag === "down") { stage.classList.add("is-dragging"); setPaused(true); }
      }
      if (press.drag === "down") {
        const pull = Math.max(0, dy);
        stage.style.transform = `translate3d(0, ${pull * .85}px, 0) scale(${1 - Math.min(.12, pull / 2600)})`;
        stage.style.borderRadius = `${Math.min(28, pull / 6)}px`;
        root.style.setProperty("--drag", String(Math.min(1, pull / 400)));
      }
    });
    const release = (event) => {
      if (!press) return;
      clearTimeout(press.timer);
      const { held, x, y, drag } = press;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      press = null;
      if (drag === "down") {
        stage.classList.remove("is-dragging");
        if (dy > 130 && event.type !== "pointercancel") { stage.classList.add("is-dismissing"); close(); return; }
        stage.style.transform = "";
        stage.style.borderRadius = "";
        root.style.removeProperty("--drag");
        setPaused(false);
        return;
      }
      if (held) { setPaused(false); return; }
      if (event.type === "pointercancel" || index < 0) return;
      if (drag === "side") {
        if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        return;
      }
      if (drag) return;
      const rect = viewport.getBoundingClientRect();
      const back = x - rect.left < rect.width * .3;
      origin = { x: event.clientX, y: event.clientY };
      show(index + (back ? -1 : 1), back ? -1 : 1);
    };
    viewport.addEventListener("pointerup", release);
    viewport.addEventListener("pointercancel", release);
    viewport.addEventListener("click", (event) => {
      const node = event.target.closest(".iw-slide");
      if (event.target.closest("[data-iw-share]")) share(node);
      if (event.target.closest("[data-iw-replay]")) show(0, -1);
      if (event.target.closest("[data-iw-start]")) start();
      if (event.target.closest("[data-iw-login]")) { close(); document.querySelector('[data-open-auth="login"]')?.click(); }
    });

    function start() {
      if (!data || index >= 0) return;
      music.begin();
      muteButton.hidden = false;
      renderBars();
      root.classList.add("is-playing");
      show(0, 1);
    }

    current = { close };
    frame = requestAnimationFrame(tick);

    if (!appMode) {
      const node = showStatic(gateMarkup(), "gate");
      paintQr(node);
      return;
    }

    showStatic(`${aurora()}<div class="iw-loader" aria-hidden="true"><span></span><i></i></div><p class="iw-lead iw-center">${words("On rembobine ton année…")}</p>`, "loading");
    const startedAt = performance.now();
    fetchWrap().then(async (payload) => {
      data = payload;
      slides = buildSlides(payload);
      const top = payload.music?.top || [];
      music.prepare(top[0]);
      // Pochettes et images décodées d'avance : rien n'apparaît en retard pendant les histoires.
      const images = [...top.map((track) => track.artwork), payload.music?.firstTrack?.artwork, payload.kommu?.topTrack?.artwork, "/assets/logos/immigre-production-logo.png", "/assets/daily-vote/keur-keur-160.webp", "/assets/daily-vote/ouin-ouin-160.webp"].filter(Boolean);
      await Promise.race([Promise.all([...new Set(images)].map(loadImage)), timeout(2500)]);
      await timeout(Math.max(0, (quiet ? 0 : 1400) - (performance.now() - startedAt)));
      if (current?.close !== close) return;
      const covers = top.slice(0, 3).map((track, i) => `<span class="iw-fan-${i}">${cover(track)}</span>`).join("");
      showStatic(`${aurora()}
        <div class="iw-fan" aria-hidden="true">${covers}</div>
        <p class="iw-kicker iw-pop" style="--d:200ms">${esc(payload.user?.name || "")}</p>
        <h2 class="iw-title iw-title-xl">${chars(`Ton ${payload.year}`, 300)}<br />${chars("est prêt.", 650)}</h2>
        <p class="iw-sub iw-pop" style="--d:1200ms">Monte le son. Touche pour avancer, maintiens pour faire pause.</p>
        <button type="button" class="iw-cta iw-start iw-pop" style="--d:1500ms" data-iw-start><span>Lancer mon Wrap</span><i class="iw-cta-icon">${ICONS.play}</i></button>`, "ready");
      haptic("success");
    }).catch((error) => {
      if (!error?.login) console.warn("[wrap]", error);
      if (current?.close !== close) return;
      showStatic(error.login
        ? `${aurora()}<h2 class="iw-title iw-title-xl">${chars("Ton Wrap", 100)}<br />${chars("t'attend.", 400)}</h2><p class="iw-sub iw-pop" style="--d:900ms">Konnecte-toi pour découvrir ton année Immigré Prod.</p><button type="button" class="iw-cta iw-pop" style="--d:1200ms" data-iw-login><span>Se konnecter</span></button>`
        : `${aurora()}<h2 class="iw-title">Pas de Wrap pour l'instant.</h2><p class="iw-sub">Le serveur ne répond pas. Réessaie dans un moment.</p>`, error.login ? "ready" : "minutes");
    });
  }

  // ---------- Points d'entrée ----------
  function addEntries() {
    const year = wrapYear();
    const dashboard = document.querySelector("#hubV2Dashboard");
    if (dashboard && inSeason() && !dashboard.querySelector(".iw-teaser")) {
      const teaser = document.createElement("button");
      teaser.type = "button";
      teaser.className = "iw-teaser";
      teaser.setAttribute("data-iw-open", "");
      teaser.innerHTML = `<span class="iw-teaser-glow" aria-hidden="true"></span><span class="iw-teaser-year" aria-hidden="true">${year}</span><span class="iw-teaser-copy"><small>C'EST L'HEURE DU BILAN</small><strong>Ton Wrap Immigré Prod</strong><em>Ton année en sons, en posts et en Kafpoints.</em></span><b aria-hidden="true">${ICONS.play}</b>`;
      const anchor = dashboard.querySelector(".kafmonde-teaser") || dashboard.querySelector(".hub-preview-hero");
      anchor?.after(teaser);
    }
    const heading = document.querySelector(".app-profile-heading");
    if (heading && !heading.querySelector(".iw-profile-button")) {
      heading.insertAdjacentHTML("beforeend", `<button type="button" class="iw-profile-button" data-iw-open>Mon Wrap ${year}</button>`);
    }
    // Préchargement discret quelques secondes après l'ouverture de l'appli.
    if (inSeason() && inApp() && dashboard) setTimeout(() => fetchWrap().catch(() => {}), 5000);
  }

  document.addEventListener("click", (event) => {
    if (event.target.closest?.("[data-iw-open]")) { event.preventDefault(); open(); }
  });

  // Ouverture automatique, une fois par jour tant que le Wrap n'a pas été vu jusqu'au bout :
  // juste après le vote du jour, ou dès l'arrivée si le membre a déjà voté (social-app.js prévient).
  function autoOpen() {
    if (!inSeason() || !inApp() || current) return;
    const year = wrapYear();
    const today = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(`immigre-wrap-done-${year}`) === "1" || localStorage.getItem(`immigre-wrap-auto-${year}`) === today) return;
    } catch { return; }
    let tries = 0;
    const busy = () => document.body.classList.contains("app-daily-vote-open") || document.body.classList.contains("kqm-immersive")
      || document.body.dataset.appScreen === "kafmillion" || Boolean(window.ImmigreKafmonde?.isOpen?.())
      || [...document.querySelectorAll('[role="dialog"]:not([hidden]), [aria-modal="true"]:not([hidden])')].some((node) => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== "hidden");
    const attempt = () => {
      if (current) return;
      // Une autre fenêtre (nouveautés, vote, Kafmonde…) est ouverte : on attend qu'elle se ferme.
      if (busy()) { if (++tries < 60) setTimeout(attempt, 1500); return; }
      try { localStorage.setItem(`immigre-wrap-auto-${year}`, today); } catch {}
      open();
    };
    setTimeout(attempt, 800);
  }
  document.addEventListener("immigre:daily-vote-state", (event) => { if (event.detail?.voted) autoOpen(); });
  document.addEventListener("immigre:daily-vote-closed", autoOpen);

  window.ImmigreWrap = { open, close: () => current?.close(), isOpen: () => Boolean(current), year: wrapYear, inApp, renderGate, shareImage, demoData };
  const boot = () => {
    addEntries();
    if (params.get("wrap") === "1" || demo) setTimeout(open, 600);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
