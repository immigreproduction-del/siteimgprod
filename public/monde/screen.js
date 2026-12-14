/* L'écran géant de la Kafboîte : une vidéo YouTube glissée derrière la toile du monde, qui se voit par
   un trou laissé dans le mur (les personnages, leurs bulles et les lumières passent donc devant).
   La playlist (Kafkalino + les klips d'Immigré Production) est mélangée à partir de l'horloge commune :
   tout le monde voit la même vidéo au même passage, sans le moindre message réseau. Les vidéos viennent
   de YouTube (rien sur nos quotas) ; l'API YouTube n'est chargée qu'en entrant dans la boîte.
   Volume : le curseur « Musique » (le même que la radio). Si le navigateur refuse le son, l'écran
   joue muet et un bouton permet de l'activer.
   Un lieu peut aussi choisir ce qui passe (map.screen.pick(t) → { video, at }, sinon la playlist, ou rien
   avec rect.quiet) : le grand écran du studio Immigré passe la vidéo lancée à la régie, et reste éteint
   quand personne n'en a lancé. Il apprend sa durée (duration), sa
   fin (ended) ou son refus (failed), et se recale plus serré (drift). */
(() => {
  "use strict";

  // Durées en secondes (relevées sur YouTube). Les klips sont ceux de klip-library.js (Musique > Klips).
  const PLAYLIST = [
    { id: "YGsvxgVvSuo", title: "Pattern song — Kafkalino", dur: 115 },
    { id: "PyB9ag_nhfY", title: "Elle me push — Kafkalino", dur: 238 },
    { id: "W5Q9toPL_-4", title: "OUGA x REVIVE V2 — Immigré Production", dur: 218 },
    { id: "3TWZNspQWkE", title: "No Al Marj No Party — Immigré Production", dur: 247 },
    { id: "xgcZTZjWse0", title: "L'armée est en marche — Immigré Production", dur: 164 },
    { id: "VK3reWB8i5I", title: "Le médecin Sky James — Immigré Production", dur: 172 },
    { id: "anj2C_vqH_0", title: "Sky James en folie — Immigré Production", dur: 225 },
    { id: "0mDLuoDOMa4", title: "Une bière de pression — Immigré Production", dur: 185 },
  ];
  const GAP = 2; // petit noir entre deux vidéos, le temps de charger la suivante
  const CYCLE = PLAYLIST.reduce((sum, video) => sum + video.dur + GAP, 0);
  const DRIFT = 5; // écart toléré avec l'horloge commune avant de recaler la vidéo

  // Ordre du tour n : mélange tiré de n (le même partout).
  const orders = new Map();
  function order(n) {
    if (!orders.has(n)) {
      const random = window.Ink.seeded(n * 2654435761);
      const list = PLAYLIST.slice();
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      orders.clear();
      orders.set(n, list);
    }
    return orders.get(n);
  }

  // Ce qui passe à l'instant t (secondes de l'horloge commune) : la vidéo et où on en est (négatif = noir).
  function slot(t) {
    const n = Math.floor(t / CYCLE);
    let rest = t - n * CYCLE;
    for (const video of order(n)) {
      if (rest < video.dur + GAP) return { video, at: rest - GAP };
      rest -= video.dur + GAP;
    }
    return { video: order(n)[0], at: 0 };
  }

  // Ce que passe l'écran du lieu à l'instant t : son choix à lui s'il en a un, sinon la playlist (décalée
  // de rect.shift secondes, pour ne pas passer la même chose que la Kafboîte au même moment) ; rien
  // (null) pour un écran qui ne passe que ce qu'on lui choisit (rect.quiet).
  const playing = (t) => screen?.rect.pick?.(t) || (screen?.rect.quiet ? null : slot(t + (screen?.rect.shift || 0)));

  // Rien à passer : l'écran s'éteint (la vidéo s'arrête et disparaît, l'écran d'attente revient).
  function off() {
    screen.holder.classList.add("is-off");
    if (!screen.current) return;
    screen.current = null;
    screen.hasPicture = false;
    screen.player?.stopVideo?.();
    screen.holder.classList.remove("is-playing", "is-paused");
  }

  let apiReady = null;
  function loadApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!apiReady) {
      apiReady = new Promise((resolve) => {
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          previous?.();
          resolve(window.YT);
        };
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      });
    }
    return apiReady;
  }

  let screen = null;

  // Pas de sous-titres sur l'écran (YouTube n'expose le module qu'une fois la lecture lancée).
  function noCaptions(player) {
    try {
      player?.unloadModule?.("captions");
    } catch {
      // Module pas encore là : on retentera au prochain changement d'état.
    }
  }

  const musicVolume = () => window.WorldSound?.musicVolume ?? 0.8;

  // Le cadre est donné en coordonnées du monde (1280 × 720) ; on le recale sur la toile à l'écran.
  function place() {
    if (!screen) return;
    const { stage, canvas, rect, holder } = screen;
    const box = canvas.getBoundingClientRect();
    const host = stage.getBoundingClientRect();
    // Par axe : dans l'appli Windows la toile est étirée à la forme de la fenêtre.
    const kx = box.width / 1280;
    const ky = box.height / 720;
    holder.style.left = `${box.left - host.left + rect.x * kx}px`;
    holder.style.top = `${box.top - host.top + rect.y * ky}px`;
    holder.style.width = `${rect.w * kx}px`;
    holder.style.height = `${rect.h * ky}px`;
  }

  function applyVolume() {
    const player = screen?.player;
    if (!player?.setVolume) return;
    const volume = musicVolume();
    player.setVolume(Math.round(volume * 100));
    if (volume < 0.01 || screen.silenced) player.mute();
    else player.unMute();
  }

  // Le navigateur a bloqué le son : on joue muet, le bouton propose de l'activer. Le son revient aussi
  // tout seul au prochain clic ou à la prochaine touche (le navigateur l'autorise alors).
  function silence(on) {
    if (!screen) return;
    screen.silenced = on;
    screen.button.hidden = !on;
    applyVolume();
    if (on) {
      const mine = screen;
      const wake = () => {
        removeEventListener("pointerdown", wake, true);
        removeEventListener("keydown", wake, true);
        if (screen !== mine || !mine.silenced) return;
        silence(false);
        mine.player?.playVideo?.();
      };
      addEventListener("pointerdown", wake, true);
      addEventListener("keydown", wake, true);
    }
  }

  function sync() {
    if (!screen) return;
    place();
    const player = screen.player;
    if (!player?.loadVideoById) return;
    const now = playing(screen.clock());
    if (!now) return off();
    screen.holder.classList.remove("is-off");
    const { video, at, paused } = now;
    if (at < 0) return;
    if (screen.current !== video.id) {
      screen.current = video.id;
      screen.loadedAt = performance.now();
      screen.tries = 0;
      screen.timed = false;
      screen.settled = false;
      player.loadVideoById({ videoId: video.id, startSeconds: Math.max(0, at) });
      applyVolume();
      return;
    }
    const state = player.getPlayerState?.();
    const YT = window.YT;
    if (state === YT.PlayerState.PLAYING) screen.tries = 0;
    // En pause (le lieu l'a figée à `at`) : elle s'arrête là où il dit, et attend sans qu'on la relance.
    if (paused) {
      if (state === YT.PlayerState.PLAYING) player.pauseVideo();
      else if (state === YT.PlayerState.PAUSED && Math.abs((player.getCurrentTime?.() || 0) - at) > 0.5) player.seekTo(at, true);
      screen.settled = false;
      return;
    }
    // Une vidéo choisie par le lieu : il apprend sa durée en la voyant partir, et sa fin (celles de la vidéo
    // vraiment chargée : juste après un changement, le lecteur parle encore de la précédente).
    const loaded = player.getVideoData?.()?.video_id === video.id && performance.now() - screen.loadedAt > 3000;
    if (video.picked && loaded && state === YT.PlayerState.PLAYING && !screen.timed && player.getDuration?.() > 0) {
      screen.timed = true;
      screen.rect.duration?.(video.id, player.getDuration());
    }
    if (video.picked && loaded && state === YT.PlayerState.ENDED) screen.rect.ended?.(video.id);
    // Recalée si elle s'écarte de l'heure commune ; et une fois, dès qu'elle part, au tiers de seconde
    // près (le départ, lui, se fait à la seconde entière).
    const drift = Math.abs((player.getCurrentTime?.() || 0) - at);
    if (state === YT.PlayerState.PLAYING && (drift > (screen.rect.drift ?? DRIFT) || (!screen.settled && drift > 0.3))) player.seekTo(at, true);
    if (state === YT.PlayerState.PLAYING) screen.settled = true;
    // Pas parti 3 s après le chargement (ou arrêté en route) : on relance, avec le son. Seulement après
    // deux relances pour rien, c'est que le navigateur refuse le son : on retente en muet.
    // (Une vidéo finie attend la suivante, chargée ci-dessus à l'heure commune.)
    const waiting = state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING || state === YT.PlayerState.ENDED;
    if (!waiting && performance.now() - screen.loadedAt > 3000) {
      screen.tries += 1;
      if (screen.tries > 2 && !screen.silenced) silence(true);
      player.playVideo();
      screen.loadedAt = performance.now();
    }
  }

  function enter({ stage, canvas, rect, clock }) {
    if (screen) leave();
    const holder = document.createElement("div");
    holder.className = "monde-screen";
    holder.innerHTML = '<div class="monde-screen-idle" aria-hidden="true"></div><div class="monde-screen-video"></div>';
    holder.querySelector(".monde-screen-idle").textContent = rect.idle || "KAFBOÎTE";
    holder.classList.toggle("is-studio", Boolean(rect.idle));
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monde-screen-sound";
    button.textContent = "🔊 Activer le son de l'écran";
    button.hidden = true;
    holder.classList.toggle("is-cover", rect.fit === "cover");
    stage.insertBefore(holder, canvas);
    stage.appendChild(button);
    stage.classList.add("has-screen");
    screen = { stage, canvas, rect, clock, holder, button, player: null, current: null, loadedAt: 0, tries: 0, silenced: false };
    const mine = screen;
    button.addEventListener("click", () => {
      if (screen !== mine) return;
      silence(false);
      mine.player?.playVideo?.();
    });
    mine.onResize = () => place();
    window.addEventListener("resize", mine.onResize);
    // Téléphone debout : la toile glisse avec mon perso (app.js, panCamera), l'écran la suit.
    window.addEventListener("monde-pan", mine.onResize);
    place();
    mine.timer = setInterval(sync, 1000);
    loadApi().then((YT) => {
      if (screen !== mine) return;
      // Un écran éteint (rien de lancé) prépare quand même son lecteur, vide.
      const { video, at } = playing(clock()) || { video: null, at: 0 };
      mine.current = video?.id || null;
      mine.loadedAt = performance.now();
      if (!video) holder.classList.add("is-off");
      mine.player = new YT.Player(holder.querySelector(".monde-screen-video"), {
        width: "100%",
        height: "100%",
        ...(video ? { videoId: video.id } : {}),
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, start: Math.max(0, Math.floor(at)), controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, cc_load_policy: 0, hl: "fr", origin: window.location.origin },
        events: {
          onApiChange: (event) => noCaptions(event.target),
          onReady: (event) => {
            if (screen !== mine) return event.target.destroy?.();
            noCaptions(event.target);
            applyVolume();
            if (mine.current) event.target.playVideo();
          },
          onStateChange: (event) => {
            if (screen !== mine) return;
            noCaptions(event.target);
            // Conserver l'image d'une vidéo en pause ou qui attend la suite du flux.
            const state = YT.PlayerState;
            mine.hasPicture = event.data === state.PLAYING || event.data === state.PAUSED ||
              (event.data === state.BUFFERING && mine.hasPicture);
            holder.classList.toggle("is-playing", event.data === YT.PlayerState.PLAYING);
            holder.classList.toggle("is-paused", event.data === YT.PlayerState.PAUSED);
          },
          // Vidéo qui ne charge pas (réseau, YouTube) : on la recharge au prochain passage, 5 s plus tard.
          // Celle choisie par le lieu : il le sait (introuvable, privée, ou refusée hors de YouTube).
          onError: (event) => {
            if (screen !== mine) return;
            mine.hasPicture = false;
            const id = mine.current;
            const now = playing(clock());
            if (id && now?.video.id === id && now.video.picked) mine.rect.failed?.(id, event.data);
            setTimeout(() => { if (screen === mine) mine.current = null; }, 5000);
          },
        },
      });
    });
  }

  function leave() {
    if (!screen) return;
    clearInterval(screen.timer);
    window.removeEventListener("resize", screen.onResize);
    window.removeEventListener("monde-pan", screen.onResize);
    screen.player?.destroy?.();
    screen.holder.remove();
    screen.button.remove();
    screen.stage.classList.remove("has-screen");
    screen = null;
    window.WorldRegie?.close();
  }

  window.WorldScreen = {
    enter,
    leave,
    refresh: applyVolume,
    // Titre de la vidéo en cours, pour le bandeau lumineux de la boîte (celui que donne YouTube pour une
    // vidéo choisie au studio, une fois chargée).
    nowPlaying(t) {
      const now = playing(t);
      if (!now) return "";
      const { video } = now;
      if (video.title) return video.title;
      const data = screen?.current === video.id ? screen.player?.getVideoData?.() : null;
      return data?.video_id === video.id ? data.title || "" : "";
    },
    // La vidéo tourne vraiment (pas en chargement, ni en pause) : la salle peut danser dessus.
    playing: () => Boolean(screen?.holder.classList.contains("is-playing")),
    hasPicture: () => Boolean(screen?.hasPicture),
  };
})();
