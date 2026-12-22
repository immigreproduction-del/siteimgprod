/* Édition Noël d'Immigré App, du 1er décembre au 6 janvier : neige sur tous les écrans, accueil de saison,
   compte à rebours, guirlande, bonnets et pop-up V3 enneigée. Tout s'éteint seul le 7 janvier.
   Pour tester une autre date : ?noel=2026-12-24 (ou ?noel=off pour couper). */
(() => {
  "use strict";

  const DAY = 86_400_000;
  const SNOW_KEY = "immigre-noel-snow";
  const params = new URLSearchParams(window.location.search);
  const forced = params.get("noel") || "";
  const forcedDate = /^\d{4}-\d{2}-\d{2}$/.test(forced) ? forced.split("-").map(Number) : null;

  function today() {
    const now = new Date();
    if (!forcedDate) return now;
    return new Date(forcedDate[0], forcedDate[1] - 1, forcedDate[2], now.getHours(), now.getMinutes());
  }

  function isActive(date = today()) {
    if (forced === "off") return false;
    const month = date.getMonth();
    return month === 11 || (month === 0 && date.getDate() <= 6);
  }

  function daysUntil(date, month, day) {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    let target = new Date(date.getFullYear(), month, day);
    if (target < start) target = new Date(date.getFullYear() + 1, month, day);
    return Math.round((target - start) / DAY);
  }

  // Remplace « Bonjour » / « Bonsoir » / « Bienvenue » pendant les fêtes.
  function greeting(date = today()) {
    if (!isActive(date)) return "";
    const month = date.getMonth();
    const day = date.getDate();
    const hour = date.getHours();
    if (month === 0) return "Bonne année";
    if (day === 24 && hour >= 18) return "Joyeux réveillon";
    if (day <= 25) return "Joyeux Noël";
    if (day === 31 && hour >= 18) return "Bon réveillon";
    return "Bonnes fêtes";
  }

  const TAGLINES = {
    morning: ["Un chocolat chaud ce matin ?", "Il a neigé sur l'appli cette nuit.", "Le sapin est fait ?", "Lettre au Père Noël envoyée ?"],
    afternoon: ["Les cadeaux sont emballés ?", "Pause chocolat ?", "Il neige sur l'appli.", "Un vin chaud plus tard ?"],
    evening: ["Soirée plaid et guirlandes ?", "Le sapin brille ce soir.", "Un film de Noël ce soir ?", "Il neige encore dehors."],
    night: ["Tu guettes le traîneau ?", "Tout dort, sauf toi.", "Nuit blanche, neige aussi.", "Le Père Noël veille aussi."],
  };
  const AFTER_CHRISTMAS = ["Encore des chocolats ?", "Il reste de la bûche ?", "Ça sent la fin d'année.", "Bonnes fêtes à toi."];
  const NEW_YEAR = ["Bonne année à toi.", "Des bonnes résolutions ?", "L'année commence bien.", "Encore un peu de neige."];

  function tagline(period = "", date = today()) {
    if (!isActive(date)) return "";
    const month = date.getMonth();
    const day = date.getDate();
    const pick = (list) => list[Math.floor(Date.UTC(date.getFullYear(), month, day) / DAY) % list.length];
    if (month === 0) return pick(NEW_YEAR);
    if (day === 24) return "Le Père Noël passe cette nuit.";
    if (day === 25) return "Il est passé cette nuit ?";
    if (day > 25) return pick(AFTER_CHRISTMAS);
    return pick(TAGLINES[period] || TAGLINES.evening);
  }

  function countdown(date = today()) {
    if (!isActive(date)) return "";
    const month = date.getMonth();
    const day = date.getDate();
    if (month === 0) return `Bonne année ${date.getFullYear()}`;
    if (day < 24) {
      const left = daysUntil(date, 11, 25);
      return `J-${left} avant Noël`;
    }
    if (day === 24) return "C'est le réveillon";
    if (day === 25) return "C'est Noël";
    if (day === 31) return "Dernier jour de l'année";
    return `J-${daysUntil(date, 0, 1)} avant ${date.getFullYear() + 1}`;
  }

  window.ImmigreNoel = { isActive: () => isActive(), greeting: () => greeting(), hat: () => HAT, tagline: (period) => tagline(period), countdown: () => countdown() };
  if (!isActive()) return;

  const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const readSnowPref = () => { try { return localStorage.getItem(SNOW_KEY) !== "off"; } catch { return true; } };
  const writeSnowPref = (on) => { try { localStorage.setItem(SNOW_KEY, on ? "on" : "off"); } catch {} };
  const HAT = `<svg viewBox="0 0 34 28" aria-hidden="true"><path d="M5 21C6 12 11 5 19 4c4.5-.4 8 2.6 9.5 7.5l-4.2 1.4C23.4 10 21.8 8.6 20 8.8 15.6 9.4 13 14.2 12.3 21z" fill="#e2233b"/><path d="M12.3 21c.7-6.8 3.3-11.6 7.7-12.2" stroke="#9e1027" stroke-width="1.2" fill="none" opacity=".55"/><rect x="2" y="19" width="22" height="7.5" rx="3.75" fill="#fff"/><circle cx="28.4" cy="12.6" r="3.8" fill="#fff"/></svg>`;

  // ---------- Neige ----------
  // Au-dessus des écrans, sous la barre du bas et sous toutes les fenêtres (lecteur, photos, jeux…).
  const BLOCKED_SCREENS = new Set(["kafmillion", "blindtest", "admin"]);
  const BLOCKED_CLASSES = ["kqm-immersive", "amt-open", "jkp-open", "hub-player-open", "app-media-lightbox-open", "app-post-detail-open", "app-sheet-open", "hub-native-update-open", "v3w-open", "v4w-open", "kmw-open"];

  function snowBlocked() {
    const body = document.body;
    if (!body || document.hidden) return true;
    if (document.documentElement.classList.contains("kafmonde-open")) return true;
    if (BLOCKED_SCREENS.has(body.dataset.appScreen)) return true;
    return BLOCKED_CLASSES.some((name) => body.classList.contains(name));
  }

  // Le dessin est dans social-noel-snow.js, si possible hors de la page : la neige tombe même quand l'app travaille.
  // still : « réduire les animations » activé, la neige reste posée dans l'air sans tomber.
  function startSnow(still) {
    const canvas = document.createElement("canvas");
    canvas.className = "noel-snow";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    const options = { still, weak: (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2 };
    let on = readSnowPref();
    let send;
    try {
      const worker = new Worker("/social-noel-snow.js?v=1");
      const surface = canvas.transferControlToOffscreen();
      worker.postMessage(["start", surface, options], [surface]);
      send = (...message) => worker.postMessage(message);
    } catch {
      const snow = window.ImmigreSnow?.(canvas, options);
      send = (name, ...args) => snow?.[name](...args);
    }

    let shown = "";
    function sync() {
      const running = on && !snowBlocked();
      // Pleine neige à l'accueil et dans les jeux ; ailleurs on lit, donc deux fois moins de flocons et plus discrets.
      const quiet = !["home", "games"].includes(document.body.dataset.appScreen);
      const next = `${running}|${quiet}`;
      if (next === shown) return;
      shown = next;
      canvas.hidden = !running;
      send("state", running, quiet);
    }
    const resize = () => send("size", window.innerWidth, window.innerHeight);
    resize();
    sync();
    const watch = new MutationObserver(sync);
    watch.observe(document.body, { attributes: true, attributeFilter: ["class", "data-app-screen"] });
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("resize", resize, { passive: true });
    return {
      get on() { return on; },
      hold: () => send("hold"),
      follow: (dx) => send("follow", dx),
      settle: (dx, duration) => send("settle", dx, duration),
      // Une bourrasque quand on change d'écran sans glisser.
      gust: (side) => send("gust", side * window.innerWidth * .8, 900),
      toggle() {
        on = !on;
        writeSnowPref(on);
        sync();
        return on;
      },
    };
  }

  // ---------- Petites touches ----------
  function decorateHero(snow) {
    const hero = document.querySelector(".hub-preview-hero");
    if (hero && !hero.querySelector(".noel-garland")) {
      const bulbs = Array.from({ length: 15 }, (_, index) => {
        const x = 3 + index * (94 / 14);
        const y = 8 + Math.sin((index / 14) * Math.PI) * 14;
        return `<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}px;--i:${index % 4};--d:${(index * .37) % 1.6}s"></i>`;
      }).join("");
      hero.insertAdjacentHTML("afterbegin", `<div class="noel-garland" aria-hidden="true"><svg viewBox="0 0 100 30" preserveAspectRatio="none"><path d="M0 6 Q50 40 100 6" /></svg>${bulbs}</div>`);
    }
    const tools = document.querySelector(".hub-preview-hero-tools");
    if (tools && !tools.querySelector(".noel-countdown")) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "noel-countdown";
      const paint = () => {
        const on = snow ? snow.on : false;
        chip.classList.toggle("is-snow-off", !on);
        chip.innerHTML = `<b aria-hidden="true">❄</b><span>${countdown()}</span>`;
        chip.setAttribute("aria-label", `${countdown()}. ${on ? "Couper la neige" : "Remettre la neige"}`);
        chip.title = on ? "Couper la neige" : "Remettre la neige";
      };
      paint();
      chip.addEventListener("click", (event) => {
        event.stopPropagation();
        if (!snow) return;
        snow.toggle();
        paint();
        window.ImmigreFx?.haptic?.("light");
      });
      tools.append(chip);
    }
  }

  function decorateChrome() {
    const brand = document.querySelector(".app-brand");
    if (brand && !brand.querySelector(".noel-hat")) brand.insertAdjacentHTML("beforeend", `<span class="noel-hat noel-hat-brand">${HAT}</span>`);
    const home = document.querySelector('.app-bottom-nav [data-app-view="home"] .app-nav-icon');
    if (home && !home.querySelector(".noel-hat")) home.insertAdjacentHTML("beforeend", `<span class="noel-hat noel-hat-nav">${HAT}</span>`);
    const launch = document.querySelector("#appV2Launch");
    if (launch && !launch.querySelector(".noel-hat")) launch.insertAdjacentHTML("afterbegin", `<span class="noel-hat noel-hat-launch">${HAT}</span>`);
    const teaser = document.querySelector(".kafmonde-teaser");
    if (teaser) {
      const small = teaser.querySelector(".kafmonde-teaser-copy small");
      if (small && !small.dataset.noel) { small.dataset.noel = "1"; small.innerHTML = `<i aria-hidden="true"></i>ÉDITION NOËL · EN LIGNE`; }
      const em = teaser.querySelector(".kafmonde-teaser-copy em");
      if (em) em.textContent = "La kommu fête Noël dans le monde de Kafkalino.";
    }
  }

  function boot() {
    document.documentElement.classList.add("is-noel");
    document.body.classList.add("is-noel");
    const snow = startSnow(reduced());
    window.ImmigreNoel.gust = (side) => snow.gust(side);
    window.ImmigreNoel.snow = snow;
    decorateChrome();
    decorateHero(snow);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
