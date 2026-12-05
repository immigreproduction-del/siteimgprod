/* « Ton Wrap Immigré Prod » : l'année de chaque membre en histoires animées plein écran, avec son son de l'année en fond.
   Données : /api/community?view=year-wrap (functions/api/_wrap.js). Ouverture : carte de l'accueil, bouton du profil,
   ?wrap=1 dans l'adresse, ou window.ImmigreWrap.open(). ?wrap-demo=1 rejoue une année d'exemple sans compte. */
(() => {
  "use strict";

  const MUTE_KEY = "immigre-wrap-muted";
  const params = new URLSearchParams(window.location.search);
  const demo = params.get("wrap-demo") === "1";
  // ?wrap-motion=1 force les animations (pour tester sur un poste réglé sur « réduire les animations »).
  const reduced = () => params.get("wrap-motion") !== "1" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const fmt = (value) => new Intl.NumberFormat("fr-FR").format(Math.round(Number(value) || 0));
  const plural = (count, one, many) => `${fmt(count)} ${Math.abs(count) > 1 ? many : one}`;
  // Comme dans le fil : les photos Cloudinary passent par le proxy du site (formats compatibles partout).
  const cloudinaryImage = (url) => {
    try {
      const source = new URL(String(url || ""));
      return source.hostname === "res.cloudinary.com" ? `/api/cloudinary-image?source=${encodeURIComponent(source.href)}` : source.href;
    } catch { return ""; }
  };
  const MONTHS_SHORT = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  // L'année affichée : celle qui se termine. En janvier, on revoit encore l'année d'avant.
  function wrapYear(date = new Date()) {
    return date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear();
  }
  // La carte de l'accueil n'apparaît qu'en décembre et en janvier ; le profil et ?wrap=1 l'ouvrent toute l'année.
  function inSeason(date = new Date()) {
    return date.getMonth() === 11 || date.getMonth() === 0;
  }

  const PERSONAS = {
    noctambule: ["Le Noctambule", "Quand la kommu dort, toi tu montes le son.", "🌙"],
    melomane: ["Le Mélomane", "Le catalogue Immigré Prod n'a plus de secret pour toi.", "🎧"],
    kommentateur: ["Le Kommentateur", "Pas un post sans ton avis. La kommu t'entend.", "💬"],
    kompetiteur: ["Le Kompétiteur", "Tu ne joues pas. Tu gagnes.", "🏆"],
    explorateur: ["L'Explorateur", "Chaque recoin du Kafmonde porte tes pas.", "🧭"],
    fidele: ["Le Fidèle", "Toujours là. Jour après jour.", "🔥"],
    observateur: ["L'Observateur", "Discret, mais toujours dans les parages.", "👀"],
  };

  function hourMood(hour) {
    if (hour >= 5 && hour <= 10) return ["Lève-tôt", "Tu lances la journée en musique.", "day"];
    if (hour >= 11 && hour <= 13) return ["Pause de midi", "La musique, c'est ton vrai déjeuner.", "day"];
    if (hour >= 14 && hour <= 17) return ["L'après-midi", "Tes après-midis ont une bande-son.", "day"];
    if (hour >= 18 && hour <= 21) return ["La soirée", "Le soir, c'est ton heure.", "dusk"];
    return ["Noctambule", "Quand tout le monde dort, toi tu écoutes.", "night"];
  }

  // ---------- Données d'exemple (?wrap-demo=1) ----------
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
      kommu: { topTrack: { title: "Nuit blanche à Kafville", plays: 5210, listeners: 88, artwork: art }, plays: 48200, listeners: 120 },
      social: { posts: 37, reposts: 9, likesReceived: 412, reactionsReceived: 96, comments: 158, kapsules: 23, bestPost: { body: "Pas besoin de GTA 6 pour jouer à l'une des meilleures histoires de GTA.", likes: 31, mediaUrl: "" }, topFan: { name: "Fafanou", likes: 44 } },
      votes: { total: 214, keur: 141, ouin: 73, team: "keur" },
      kafpoints: { earned: 12840, spent: 4200, purchases: 6, rank: 7, topPercent: 6 },
      games: { total: 96, favorite: { key: "kafmillion", name: "Qui veut gagner des Kafpoints", games: 54, best: 25000, unit: "KP" }, list: [], kafmillionBest: 25000, kafmillionQuestion: 12 },
      monde: { xp: 8600 },
      persona: "noctambule",
    };
  }

  // ---------- Musique de fond ----------
  function createMusic() {
    const audio = new Audio();
    audio.preload = "auto";
    audio.loop = true;
    let current = "";
    let muted = (() => { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } })();
    let fade = 0;
    const fadeTo = (target, ms, then) => {
      clearInterval(fade);
      const start = audio.volume;
      const began = performance.now();
      fade = setInterval(() => {
        const t = Math.min(1, (performance.now() - began) / ms);
        try { audio.volume = start + (target - start) * t; } catch {}
        if (t >= 1) { clearInterval(fade); then?.(); }
      }, 40);
    };
    return {
      get muted() { return muted; },
      play(track) {
        if (!track?.streamUrl || !window.ImmigreAudio) return;
        if (current === track.streamUrl) { if (!muted && audio.paused) audio.play().catch(() => {}); return; }
        current = track.streamUrl;
        const start = () => {
          window.ImmigreAudio.attach(audio, { streamUrl: track.streamUrl, streamFormat: track.streamFormat || "" }, () => {});
          const seek = () => {
            // On démarre vers le refrain (un gros tiers du morceau), pas sur l'intro.
            const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (Number(track.durationMs) || 0) / 1000;
            if (duration > 60) { try { audio.currentTime = duration * .34; } catch {} }
          };
          audio.addEventListener("loadedmetadata", seek, { once: true });
          try { audio.volume = 0; } catch {}
          if (!muted) audio.play().then(() => fadeTo(.85, 1400)).catch(() => {});
        };
        if (!audio.paused) fadeTo(0, 450, start); else start();
      },
      toggleMute() {
        muted = !muted;
        try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
        if (muted) fadeTo(0, 250, () => audio.pause());
        else if (current) audio.play().then(() => fadeTo(.85, 600)).catch(() => {});
        return muted;
      },
      pause() { audio.pause(); },
      resume() { if (!muted && current) audio.play().catch(() => {}); },
      stop() {
        fadeTo(0, 500, () => { audio.pause(); window.ImmigreAudio?.detach(audio); audio.removeAttribute("src"); });
        current = "";
      },
    };
  }

  // ---------- Briques des diapositives ----------
  // Mots qui montent un par un dans leur ligne.
  function words(text, delay = 0, step = 70) {
    return String(text).split(" ").map((word, index) => `<span class="iw-w"><span style="--d:${delay + index * step}ms">${esc(word)}</span></span>`).join(" ");
  }
  const counter = (value, extra = "") => `<b class="iw-count${extra ? ` ${extra}` : ""}" data-count="${Math.round(Number(value) || 0)}">0</b>`;
  const shapes = (kind) => `<div class="iw-shapes iw-shapes-${kind}" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
  const cover = (track, extra = "") => track?.artwork
    ? `<img class="iw-cover${extra ? ` ${extra}` : ""}" src="${esc(track.artwork)}" alt="" decoding="async" />`
    : `<span class="iw-cover iw-cover-empty${extra ? ` ${extra}` : ""}" aria-hidden="true">♫</span>`;

  function buildSlides(data) {
    const { music, kommu, social, votes, kafpoints, games, monde, user, year } = data;
    const name = user?.name || "toi";
    const top = music.top || [];
    const slides = [];
    const add = (slide) => slides.push({ duration: 7000, music: top[0], ...slide });

    add({
      key: "intro", theme: "intro", duration: 6500,
      html: `${shapes("intro")}
        <div class="iw-intro-year" aria-label="${year}">${String(year).split("").map((digit, index) => `<span style="--d:${200 + index * 180}ms">${digit}</span>`).join("")}</div>
        <p class="iw-kicker iw-pop" style="--d:1100ms">IMMIGRÉ PROD</p>
        <h2 class="iw-title">${words("Ton Wrap Immigré Prod", 1300)}</h2>
        <p class="iw-sub iw-pop" style="--d:2300ms">${esc(name)}, on rembobine ton année ?</p>`,
    });

    if (music.plays > 0) {
      const days = music.minutes / 1440;
      add({
        key: "minutes", theme: "minutes",
        html: `${shapes("eq")}<div class="iw-eq" aria-hidden="true">${Array.from({ length: 18 }, (_, index) => `<i style="--i:${index}"></i>`).join("")}</div>
          <p class="iw-lead">${words("Cette année, tu as écouté")}</p>
          <div class="iw-giant">${counter(music.minutes)}</div>
          <p class="iw-unit iw-pop" style="--d:900ms">minutes d'Immigré Prod</p>
          <p class="iw-sub iw-pop" style="--d:2600ms">${days >= 1 ? `Soit ${fmt(Math.floor(days))} jour${days >= 2 ? "s" : ""} de son non-stop.` : `${plural(music.plays, "écoute", "écoutes")} au compteur.`}${music.topPercent ? ` Tu fais partie du <strong>top ${music.topPercent} %</strong> de la kommu.` : ""}</p>`,
      });
    }

    if (music.firstTrack) {
      const date = new Date(music.firstTrack.at);
      add({
        key: "first", theme: "first", duration: 6000,
        html: `${shapes("dots")}
          <p class="iw-lead">${words("Ton année a commencé avec")}</p>
          <div class="iw-first">${cover(music.firstTrack, "iw-drop")}<strong class="iw-pop" style="--d:900ms">${esc(music.firstTrack.title)}</strong></div>
          <p class="iw-sub iw-pop" style="--d:1500ms">le ${date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, à ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.</p>`,
      });
    }

    if (top[0]) {
      add({
        key: "tease", theme: "tease", duration: 4200,
        html: `<div class="iw-pulse" aria-hidden="true"><i></i><i></i><i></i></div>
          <p class="iw-lead iw-center">${words("Un son t'a suivi")}<br />${words("toute l'année…", 500)}</p>`,
      });
      add({
        key: "top1", theme: "top1", duration: 8000,
        html: `${shapes("burst")}
          <p class="iw-kicker iw-pop" style="--d:100ms">TON SON DE L'ANNÉE</p>
          <div class="iw-vinyl">${cover(top[0], "iw-vinyl-cover")}<span class="iw-vinyl-disc" aria-hidden="true"></span></div>
          <h2 class="iw-title iw-center">${words(top[0].title, 700, 90)}</h2>
          <p class="iw-sub iw-center iw-pop" style="--d:1500ms">${counter(top[0].plays, "iw-inline")} écoutes. Il ne t'a jamais lâché.</p>`,
      });
    }

    if (top.length >= 2) {
      add({
        key: "top5", theme: "top5", duration: 8500,
        html: `${shapes("rings")}
          <p class="iw-lead">${words("Tes sons les plus écoutés")}</p>
          <ol class="iw-top5">${top.map((track, index) => `<li style="--d:${600 + index * 380}ms"><b>${index + 1}</b>${cover(track)}<span><strong>${esc(track.title)}</strong><small>${plural(track.plays, "écoute", "écoutes")}</small></span></li>`).join("")}</ol>`,
      });
    }

    if (music.peakHour >= 0 && music.plays >= 5) {
      const [label, text, sky] = hourMood(music.peakHour);
      add({
        key: "hour", theme: `hour-${sky}`,
        html: `${shapes("stars")}
          <p class="iw-lead">${words("Ton heure préférée pour écouter")}</p>
          <div class="iw-clock" style="--turn:${(music.peakHour % 12) * 30 + 360}deg" aria-hidden="true"><i class="iw-clock-hand"></i>${Array.from({ length: 12 }, (_, index) => `<b style="--t:${index * 30}deg"></b>`).join("")}</div>
          <div class="iw-giant iw-pop" style="--d:1600ms">${String(music.peakHour).padStart(2, "0")}h</div>
          <h2 class="iw-title">${words(label, 2000)}</h2>
          <p class="iw-sub iw-pop" style="--d:2600ms">${esc(text)}</p>`,
      });
    }

    if (music.peakMonth >= 0 && music.plays >= 10) {
      const max = Math.max(...music.months, 1);
      add({
        key: "months", theme: "months",
        html: `<p class="iw-lead">${words("Ton année, mois par mois")}</p>
          <div class="iw-bars" aria-hidden="true">${music.months.map((value, index) => `<span class="${index === music.peakMonth ? "is-peak" : ""}" style="--h:${Math.max(4, Math.round((value / max) * 100))}%;--d:${300 + index * 90}ms"><i></i><small>${MONTHS_SHORT[index]}</small></span>`).join("")}</div>
          <h2 class="iw-title">${words(`En ${music.peakMonthLabel}, tu étais à fond.`, 1600)}</h2>`,
      });
    }

    if (music.activeDays > 0) {
      const dots = Math.min(365, music.activeDays);
      add({
        key: "days", theme: "days",
        html: `<div class="iw-days" aria-hidden="true">${Array.from({ length: 182 }, (_, index) => `<i class="${index < Math.round((dots / 365) * 182) ? "is-on" : ""}" style="--d:${Math.round(index * 9)}ms"></i>`).join("")}</div>
          <div class="iw-giant">${counter(music.activeDays)}</div>
          <p class="iw-unit iw-pop" style="--d:600ms">jours en musique avec nous</p>
          ${music.streak >= 2 ? `<p class="iw-sub iw-pop" style="--d:2000ms">Ta plus longue série : <strong>${plural(music.streak, "jour", "jours")} d'affilée</strong>.</p>` : ""}`,
      });
    }

    if (kommu?.topTrack) {
      add({
        key: "kommu", theme: "kommu", duration: 7000, music: kommu.topTrack.streamUrl ? kommu.topTrack : top[0],
        html: `${shapes("blobs")}
          <p class="iw-lead">${words("Et toute la kommu, elle, a écouté en boucle")}</p>
          <div class="iw-first">${cover(kommu.topTrack, "iw-drop")}<strong class="iw-pop" style="--d:1100ms">${esc(kommu.topTrack.title)}</strong></div>
          <p class="iw-sub iw-pop" style="--d:1700ms">${counter(kommu.topTrack.plays, "iw-inline")} écoutes, par ${plural(kommu.topTrack.listeners, "membre", "membres")}.${top[0] && top[0].id === kommu.topTrack.id ? " <strong>Comme toi.</strong>" : ""}</p>`,
      });
    }

    if (social.posts + social.comments + social.kapsules + social.likesReceived > 0) {
      add({
        key: "social", theme: "social", duration: 8000,
        html: `${shapes("hearts")}
          <p class="iw-lead">${words("Sur le Social, tu n'as pas chômé")}</p>
          <div class="iw-tiles">
            <div style="--d:500ms">${counter(social.posts)}<small>post${social.posts > 1 ? "s" : ""}</small></div>
            <div style="--d:750ms">${counter(social.likesReceived)}<small>likes reçus</small></div>
            <div style="--d:1000ms">${counter(social.comments)}<small>commentaires</small></div>
            <div style="--d:1250ms">${counter(social.kapsules)}<small>Kapsules</small></div>
          </div>
          ${social.bestPost ? `<figure class="iw-post" style="--d:2000ms">${social.bestPost.mediaUrl ? `<img src="${esc(cloudinaryImage(social.bestPost.mediaUrl))}" alt="" />` : ""}<blockquote>${esc(social.bestPost.body || "Ton post en image")}</blockquote><figcaption><span class="iw-heart" aria-hidden="true">♥</span> ${plural(social.bestPost.likes, "like", "likes")} · ton post le plus aimé</figcaption></figure>` : ""}
          ${social.topFan ? `<p class="iw-sub iw-pop" style="--d:3000ms">Ton plus grand fan : <strong>${esc(social.topFan.name)}</strong>, ${plural(social.topFan.likes, "like", "likes")}.</p>` : ""}`,
      });
    }

    if (votes.total > 0) {
      const keurShare = Math.round((votes.keur / votes.total) * 100);
      add({
        key: "votes", theme: `votes-${votes.team}`,
        html: `<p class="iw-lead">${words(`${plural(votes.total, "vote", "votes")} du jour. Le verdict :`)}</p>
          <div class="iw-versus" style="--k:${keurShare}%">
            <div class="iw-team iw-team-keur"><img src="/assets/daily-vote/keur-keur-160.webp" alt="" /><b>${keurShare} %</b><small>keur keur</small></div>
            <div class="iw-team iw-team-ouin"><img src="/assets/daily-vote/ouin-ouin-160.webp" alt="" /><b>${100 - keurShare} %</b><small>ouin ouin</small></div>
          </div>
          <h2 class="iw-title iw-center">${words(votes.team === "keur" ? "Team keur keur, pour toujours." : "Team ouin ouin, et fier de l'être.", 1800)}</h2>`,
      });
    }

    if (kafpoints.earned > 0) {
      add({
        key: "kafpoints", theme: "kafpoints", coins: true,
        html: `<p class="iw-lead">${words("Côté Kafpoints, tu as amassé")}</p>
          <div class="iw-giant iw-gold">${counter(kafpoints.earned)}</div>
          <p class="iw-unit iw-pop" style="--d:700ms">KP gagnés cette année</p>
          <p class="iw-sub iw-pop" style="--d:2400ms">${kafpoints.rank && kafpoints.rank <= 10 ? `<strong>${kafpoints.rank}${kafpoints.rank === 1 ? "er" : "e"}</strong> de la kommu. ` : kafpoints.topPercent ? `Top <strong>${kafpoints.topPercent} %</strong> de la kommu. ` : ""}${kafpoints.spent ? `Et ${fmt(kafpoints.spent)} KP dépensés sans regret.` : ""}</p>`,
      });
    }

    if (games.total > 0 && games.favorite) {
      add({
        key: "games", theme: "games",
        html: `${shapes("pixels")}
          <p class="iw-lead">${words(`${plural(games.total, "partie jouée", "parties jouées")}. Ton jeu :`)}</p>
          <h2 class="iw-title iw-huge">${words(games.favorite.name, 700, 110)}</h2>
          <p class="iw-sub iw-pop" style="--d:1800ms">${plural(games.favorite.games, "partie", "parties")}${games.favorite.best ? `, record à <strong>${fmt(games.favorite.best)} ${esc(games.favorite.unit)}</strong>` : ""}.</p>
          ${games.kafmillionBest && games.favorite.key !== "kafmillion" ? `<p class="iw-sub iw-pop" style="--d:2600ms">Au QVGDK, ton plus gros chèque : <strong>${fmt(games.kafmillionBest)} KP</strong>.</p>` : ""}`,
      });
    }

    if (monde.xp > 0) {
      add({
        key: "monde", theme: "monde",
        html: `${shapes("clouds")}
          <p class="iw-lead">${words("Dans le Kafmonde, tu as gagné")}</p>
          <div class="iw-giant">${counter(monde.xp)}</div>
          <p class="iw-unit iw-pop" style="--d:700ms">points d'expérience</p>
          <p class="iw-sub iw-pop" style="--d:2200ms">Kafville se souvient de toi.</p>`,
      });
    }

    const [personaName, personaText, personaIcon] = PERSONAS[data.persona] || PERSONAS.observateur;
    add({
      key: "persona", theme: "persona", duration: 8500,
      html: `<p class="iw-lead iw-center">${words("Ton profil Immigré Prod de l'année")}</p>
        <div class="iw-card-flip"><div class="iw-card"><div class="iw-card-back" aria-hidden="true"><img src="/assets/logos/immigre-production-logo.png" alt="" /></div><div class="iw-card-front"><span aria-hidden="true">${personaIcon}</span><strong>${esc(personaName)}</strong><p>${esc(personaText)}</p><small>${year} · ${esc(name)}</small></div></div></div>`,
    });

    add({
      key: "summary", theme: "summary", duration: 0,
      html: `<div class="iw-summary">
          <div class="iw-summary-card" id="iwSummaryCard">
            <p class="iw-kicker">MON WRAP IMMIGRÉ PROD ${year}</p>
            <strong class="iw-summary-name">${esc(name)}</strong>
            <div class="iw-summary-grid">
              <section><small>Mes sons</small><ol>${(top.length ? top : [{ title: "—" }]).slice(0, 5).map((track) => `<li>${esc(track.title)}</li>`).join("")}</ol></section>
              <section><small>Minutes</small><b>${fmt(music.minutes)}</b><small>Profil</small><b class="iw-summary-persona">${esc(personaName)}</b>${votes.team ? `<small>Team</small><b>${votes.team === "keur" ? "Keur keur" : "Ouin ouin"}</b>` : ""}</section>
            </div>
          </div>
          <div class="iw-summary-actions">
            <button type="button" class="iw-share" data-iw-share>Partager mon Wrap</button>
            <button type="button" class="iw-replay" data-iw-replay>Revoir</button>
          </div>
          <p class="iw-share-status" data-iw-share-status role="status"></p>
        </div>`,
    });
    return slides;
  }

  // ---------- Image à partager (1080 × 1920, sans pochettes : elles viennent d'un autre site et bloqueraient l'export) ----------
  function loadImage(src) {
    return new Promise((resolve) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src; });
  }

  async function shareImage(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const c = canvas.getContext("2d");
    const font = (size, weight = 900) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const gradient = c.createLinearGradient(0, 0, 1080, 1920);
    gradient.addColorStop(0, "#ff6a3d");
    gradient.addColorStop(.55, "#ff2fd0");
    gradient.addColorStop(1, "#5b2bff");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 1920);
    c.globalAlpha = .18;
    c.fillStyle = "#000";
    c.beginPath(); c.arc(980, 260, 360, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(80, 1720, 420, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
    const logo = await loadImage("/assets/logos/immigre-production-logo.png");
    if (logo) c.drawImage(logo, 90, 110, 120, 120);
    c.fillStyle = "#fff";
    c.font = font(40);
    c.fillText(`MON WRAP IMMIGRÉ PROD ${data.year}`, 240, 186);
    c.font = font(120);
    c.fillText(String(data.user?.name || "").slice(0, 16), 90, 400);
    const top = (data.music.top || []).slice(0, 5);
    c.font = font(38, 800);
    c.globalAlpha = .75;
    c.fillText("MES SONS", 90, 520);
    c.globalAlpha = 1;
    top.forEach((track, index) => {
      c.font = font(64);
      c.fillText(`${index + 1}`, 90, 610 + index * 104);
      c.font = font(54, 800);
      let title = String(track.title || "");
      while (c.measureText(title).width > 840 && title.length > 4) title = `${title.slice(0, -2)}…`;
      c.fillText(title, 170, 610 + index * 104);
    });
    const [personaName] = PERSONAS[data.persona] || PERSONAS.observateur;
    const rows = [["MINUTES", fmt(data.music.minutes)], ["PROFIL", personaName]];
    if (data.votes?.team) rows.push(["TEAM", data.votes.team === "keur" ? "Keur keur" : "Ouin ouin"]);
    if (data.kafpoints?.earned) rows.push(["KAFPOINTS", `${fmt(data.kafpoints.earned)} KP`]);
    rows.forEach(([label, value], index) => {
      const y = 1200 + index * 150;
      c.globalAlpha = .75; c.font = font(36, 800); c.fillText(label, 90, y); c.globalAlpha = 1;
      c.font = font(76); c.fillText(value, 90, y + 84);
    });
    c.font = font(34, 700);
    c.globalAlpha = .8;
    c.fillText("immigreprod.pages.dev", 90, 1840);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  // ---------- Lecteur d'histoires ----------
  let root = null;

  async function fetchWrap() {
    if (demo) return demoData();
    const response = await fetch(`/api/community?view=year-wrap&year=${wrapYear()}`, { credentials: "same-origin", cache: "no-store" });
    if (response.status === 401) throw Object.assign(new Error("login"), { login: true });
    if (!response.ok) throw new Error("unavailable");
    return response.json();
  }

  function open() {
    if (root) return;
    const quiet = reduced();
    const music = createMusic();
    const pausedOthers = [...document.querySelectorAll("audio, video")].filter((media) => !media.paused);
    pausedOthers.forEach((media) => media.pause());
    root = document.createElement("div");
    root.className = `iw${quiet ? " is-quiet" : ""}`;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Ton Wrap Immigré Prod");
    root.innerHTML = `
      <div class="iw-stage">
        <div class="iw-bars-top" aria-hidden="true"></div>
        <div class="iw-top">
          <span class="iw-brand"><img src="/assets/logos/immigre-production-logo.png" alt="" />Wrap ${wrapYear()}</span>
          <button type="button" class="iw-btn" data-iw-mute aria-label="Couper le son">${music.muted ? "🔇" : "🔊"}</button>
          <button type="button" class="iw-btn" data-iw-close aria-label="Fermer">×</button>
        </div>
        <div class="iw-viewport" data-iw-viewport>
          <section class="iw-slide iw-theme-loading is-in"><div class="iw-loader" aria-hidden="true"><span></span></div><p class="iw-lead iw-center">On rembobine ton année…</p></section>
        </div>
        <canvas class="iw-fx" aria-hidden="true"></canvas>
        <p class="iw-hint" aria-hidden="true">Touche à droite pour avancer · maintiens pour mettre en pause</p>
      </div>`;
    document.body.append(root);
    document.body.classList.add("iw-open");
    const viewport = root.querySelector("[data-iw-viewport]");
    const barsTop = root.querySelector(".iw-bars-top");
    const fx = createFx(root.querySelector(".iw-fx"), quiet);

    let slides = [];
    let index = 0;
    let elapsed = 0;
    let last = 0;
    let frame = 0;
    let paused = false;
    let data = null;
    let shareBlob = null;

    const close = () => {
      if (!root) return;
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      music.stop();
      fx.stop();
      root.classList.add("is-leaving");
      const node = root;
      root = null;
      setTimeout(() => {
        node.remove();
        document.body.classList.remove("iw-open");
        pausedOthers.forEach((media) => media.play?.().catch(() => {}));
      }, quiet ? 0 : 320);
    };

    function renderBars() {
      barsTop.innerHTML = slides.map((_, i) => `<i class="${i < index ? "is-done" : ""}"><b></b></i>`).join("");
    }

    function show(next) {
      if (!slides.length) return;
      index = Math.max(0, Math.min(slides.length - 1, next));
      elapsed = 0;
      const slide = slides[index];
      viewport.innerHTML = `<section class="iw-slide iw-theme-${slide.theme}" data-key="${slide.key}">${slide.html}</section>`;
      const node = viewport.firstElementChild;
      renderBars();
      requestAnimationFrame(() => node.classList.add("is-in"));
      music.play(slide.music);
      fx.mode(slide.coins ? "coins" : slide.key === "intro" || slide.key === "persona" ? "confetti" : "");
      if (slide.key === "top1" || slide.key === "persona") haptic("success");
      else haptic("light");
      if (slide.key === "summary") prepareShare(node);
    }

    async function prepareShare(node) {
      const status = node.querySelector("[data-iw-share-status]");
      try { shareBlob = await shareImage(data); } catch { shareBlob = null; }
      if (!shareBlob && status) status.textContent = "L'image n'a pas pu être préparée.";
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
          return;
        }
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
      // Sans partage natif : l'image s'affiche, un appui long l'enregistre ; sur ordinateur elle se télécharge aussi.
      const url = URL.createObjectURL(shareBlob);
      const card = node.querySelector("#iwSummaryCard");
      if (card && !card.querySelector(".iw-share-image")) card.insertAdjacentHTML("beforeend", `<img class="iw-share-image" src="${url}" alt="Mon Wrap Immigré Prod ${data.year}" />`);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      if (status) status.textContent = "Image prête : appui long dessus pour l'enregistrer.";
    }

    // Compteurs et barre de progression suivent la même horloge : une pause fige tout.
    function tick(time) {
      frame = requestAnimationFrame(tick);
      const step = last ? Math.min(250, time - last) : 0;
      last = time;
      if (!slides.length || paused) return;
      const slide = slides[index];
      elapsed += step;
      const node = viewport.firstElementChild;
      node?.querySelectorAll("[data-count]").forEach((element) => {
        const target = Number(element.dataset.count) || 0;
        const delay = Number(element.closest("[style*='--d']")?.style.getPropertyValue("--d").replace("ms", "")) || 300;
        const t = quiet ? 1 : Math.max(0, Math.min(1, (elapsed - delay) / 1800));
        const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
        element.textContent = fmt(target * eased);
      });
      const bar = barsTop.children[index]?.firstElementChild;
      if (slide.duration) {
        if (bar) bar.style.width = `${Math.min(100, (elapsed / slide.duration) * 100)}%`;
        if (elapsed >= slide.duration) show(index + 1);
      } else if (bar) bar.style.width = "100%";
    }

    const setPaused = (value) => {
      paused = value;
      root?.classList.toggle("is-paused", value);
      if (value) music.pause(); else music.resume();
    };
    const onKey = (event) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") show(index + 1);
      else if (event.key === "ArrowLeft") show(index - 1);
      else if (event.key === " ") { event.preventDefault(); setPaused(!paused); }
    };
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);

    root.querySelector("[data-iw-close]").addEventListener("click", close);
    root.querySelector("[data-iw-mute]").addEventListener("click", (event) => {
      const muted = music.toggleMute();
      event.currentTarget.textContent = muted ? "🔇" : "🔊";
      event.currentTarget.setAttribute("aria-label", muted ? "Remettre le son" : "Couper le son");
    });

    // Gestes : toucher à droite = suivant, à gauche = précédent, maintenir = pause, glisser vers le bas = fermer.
    let press = null;
    viewport.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button, a")) return;
      press = { x: event.clientX, y: event.clientY, at: performance.now(), held: false };
      press.timer = setTimeout(() => { if (press) { press.held = true; setPaused(true); } }, 220);
    });
    viewport.addEventListener("pointermove", (event) => {
      if (press && event.clientY - press.y > 110) { clearTimeout(press.timer); press = null; close(); }
    });
    const release = (event) => {
      if (!press) return;
      clearTimeout(press.timer);
      const { held, x } = press;
      press = null;
      if (held) { setPaused(false); return; }
      if (event.type === "pointercancel" || !slides.length) return;
      const rect = viewport.getBoundingClientRect();
      show(x - rect.left < rect.width * .32 ? index - 1 : index + 1);
    };
    viewport.addEventListener("pointerup", release);
    viewport.addEventListener("pointercancel", release);
    viewport.addEventListener("click", (event) => {
      const node = viewport.firstElementChild;
      if (event.target.closest("[data-iw-share]")) share(node);
      if (event.target.closest("[data-iw-replay]")) show(0);
    });

    frame = requestAnimationFrame(tick);
    const startedAt = performance.now();
    fetchWrap().then((payload) => {
      data = payload;
      slides = buildSlides(payload);
      // Laisse le rembobinage tourner au moins un instant : l'entrée en scène compte.
      setTimeout(() => { if (root) show(0); }, Math.max(0, (quiet ? 0 : 1300) - (performance.now() - startedAt)));
    }).catch((error) => {
      if (!root) return;
      viewport.innerHTML = error.login
        ? `<section class="iw-slide iw-theme-intro is-in">${shapes("intro")}<h2 class="iw-title">Ton Wrap t'attend.</h2><p class="iw-sub">Konnecte-toi pour découvrir ton année Immigré Prod.</p><button type="button" class="iw-share" data-iw-login>Se konnecter</button></section>`
        : `<section class="iw-slide iw-theme-minutes is-in"><h2 class="iw-title">Pas de Wrap pour l'instant.</h2><p class="iw-sub">Le serveur ne répond pas. Réessaie dans un moment.</p></section>`;
      viewport.querySelector("[data-iw-login]")?.addEventListener("click", () => {
        close();
        document.querySelector('[data-open-auth="login"]')?.click();
      });
    });
  }

  // ---------- Effets : confettis et pluie de Kafpoints ----------
  function createFx(canvas, quiet) {
    const context = canvas.getContext("2d");
    const bits = [];
    let kind = "";
    let frame = 0;
    let coin = null;
    loadImage("/assets/icons/kafpoints.png").then((image) => { coin = image; });
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const colors = ["#ff6a3d", "#ff2fd0", "#2fe7ff", "#ffd66f", "#c6ff3a", "#ffffff"];
    function burst() {
      const width = canvas.clientWidth;
      for (let i = 0; i < 110; i += 1) {
        const angle = -Math.PI / 2 + (Math.random() - .5) * 2.2;
        const force = 7 + Math.random() * 9;
        bits.push({ x: width / 2, y: canvas.clientHeight * .62, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, r: Math.random() * 6, spin: (Math.random() - .5) * .3, age: 0, life: 90, color: colors[i % colors.length], coin: false });
      }
    }
    function draw() {
      frame = requestAnimationFrame(draw);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);
      if (kind === "coins" && bits.length < 34 && Math.random() < .35) {
        bits.push({ x: Math.random() * width, y: -30, vx: (Math.random() - .5) * .6, vy: 2 + Math.random() * 3, r: Math.random() * 6, spin: (Math.random() - .5) * .1, age: 0, life: 400, coin: true, size: 18 + Math.random() * 18 });
      }
      for (let i = bits.length - 1; i >= 0; i -= 1) {
        const bit = bits[i];
        bit.age += 1;
        if (!bit.coin) { bit.vy += .22; bit.vx *= .985; }
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.r += bit.spin;
        context.save();
        context.translate(bit.x, bit.y);
        context.rotate(bit.r);
        context.globalAlpha = bit.coin ? Math.max(0, Math.min(1, (bit.life - bit.age) / 14)) : Math.max(0, 1 - bit.age / bit.life);
        if (bit.coin && coin) {
          const squash = Math.abs(Math.cos(bit.age * .06));
          context.drawImage(coin, -bit.size / 2 * squash, -bit.size / 2, bit.size * squash, bit.size);
        } else if (!bit.coin) {
          context.fillStyle = bit.color;
          context.fillRect(-5, -2.5, 10, 5);
        }
        context.restore();
        if (bit.age > bit.life || bit.y > height + 40) bits.splice(i, 1);
      }
      if (!bits.length && !kind) { cancelAnimationFrame(frame); frame = 0; context.clearRect(0, 0, width, height); }
    }
    window.addEventListener("resize", resize);
    resize();
    return {
      mode(next) {
        if (quiet) return;
        kind = next === "coins" ? "coins" : "";
        // Les pièces d'un écran précédent s'effacent vite au lieu de pleuvoir sur le suivant.
        if (!kind) bits.forEach((bit) => { if (bit.coin) bit.life = Math.min(bit.life, bit.age + 14); });
        if (next === "confetti") setTimeout(burst, 900);
        if (!frame) frame = requestAnimationFrame(draw);
      },
      stop() { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); },
    };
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
      teaser.innerHTML = `<span class="iw-teaser-year" aria-hidden="true">${year}</span><span class="iw-teaser-copy"><small>C'EST L'HEURE DU BILAN</small><strong>Ton Wrap Immigré Prod</strong><em>Ton année en sons, en posts et en Kafpoints.</em></span><b aria-hidden="true">▶</b>`;
      const anchor = dashboard.querySelector(".kafmonde-teaser") || dashboard.querySelector(".hub-preview-hero");
      anchor?.after(teaser);
    }
    const heading = document.querySelector(".app-profile-heading");
    if (heading && !heading.querySelector(".iw-profile-button")) {
      heading.insertAdjacentHTML("beforeend", `<button type="button" class="iw-profile-button" data-iw-open>Mon Wrap ${year}</button>`);
    }
  }

  document.addEventListener("click", (event) => {
    if (event.target.closest?.("[data-iw-open]")) { event.preventDefault(); open(); }
  });

  window.ImmigreWrap = { open, year: wrapYear, shareImage, demoData };
  const boot = () => {
    addEntries();
    if (params.get("wrap") === "1" || demo) setTimeout(open, 600);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
