// L'ouverture du Kafmonde. Chargé tout de suite (sans defer), avant que la page se dessine :
//   - dit si c'est un téléphone, debout ou couché : sa mise en page est là dès la première image (mobile.js s'en sert) ;
//   - demande le décor du premier lieu pendant que les scripts arrivent, au lieu d'attendre qu'ils soient tous là ;
//   - sur téléphone, tient l'écran d'accueil (sa barre avance avec les scripts) jusqu'à ce que le lieu soit prêt.
(() => {
  const html = document.documentElement;
  const query = new URLSearchParams(location.search);
  const forced = query.has("tactile");
  const ua = navigator.userAgent || "";
  // Certains Android (Honor, Huawei, Samsung avec stylet) disent « survol possible » : on se fie aussi à l'appareil.
  const touch = forced
    || matchMedia("(hover: none) and (pointer: coarse)").matches
    || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(ua))
    || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const phone = forced ? query.get("tactile") !== "tablette" : touch && Math.min(screen.width, screen.height) <= 600;
  html.classList.toggle("is-touch", touch);
  html.classList.toggle("is-phone", phone);
  if (phone) html.classList.add(innerWidth > innerHeight ? "is-land" : "is-port");

  // ---------- Le décor du premier lieu ----------
  // Celui où l'on était en partant (ses images, gardées par remember), sinon l'Accueil. Les adresses sont celles de
  // maps/kafville.js (tests/monde-ouverture.test.mjs le vérifie) : une autre version se téléchargerait deux fois.
  const HOME = { normal: "/assets/monde/kafville/place.webp?v=5", noel: "/assets/monde/kafville/place-noel.webp?v=6" };
  const KEY = "monde-decor";
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };
  function home() {
    let season = query.get("fete") || "auto";
    if (season === "auto") try { season = localStorage.getItem("kafmonde-saison") || "auto"; } catch {}
    const [month, day] = [new Date().getMonth(), new Date().getDate()];
    if (season === "auto") season = month === 11 || (month === 0 && day <= 6) ? "noel" : "normal";
    const src = season === "noel" ? HOME.noel : HOME.normal;
    return [phone ? src.replace(".webp", "-tel.webp") : src];
  }
  const place = query.get("carte") || read("monde-place")?.map || "kafville";
  const kept = read(KEY);
  const list = kept?.map === place && Array.isArray(kept.list) ? kept.list : place === "kafville" ? home() : [];
  // Le logo de l'écran d'accueil d'abord : quelques Ko.
  for (const src of ["/assets/monde/immigre-logo.webp", ...list.slice(0, 4)]) {
    if (typeof src !== "string" || !src.startsWith("/assets/monde/")) continue;
    const link = document.createElement("link");
    Object.assign(link, { rel: "preload", as: "image", href: src });
    document.head.append(link);
  }
  // Les images du lieu où l'on est : redemandées en premier à la prochaine visite.
  function remember(map) {
    const srcs = Object.values(map?.img || {}).map((image) => image?.src).filter(Boolean)
      .map((src) => new URL(src, location.href)).filter((url) => url.origin === location.origin).map((url) => url.pathname + url.search);
    try { localStorage.setItem(KEY, JSON.stringify({ map: map.id, list: srcs.slice(0, 4) })); } catch {}
  }

  // ---------- L'écran d'accueil ----------
  let open = !phone;
  const waiting = [];
  const box = () => document.getElementById("mondeLoading");
  // Quand le lieu est à l'écran (tout de suite ailleurs que sur téléphone).
  const whenOpen = (run) => { if (open) run(); else waiting.push(run); };
  function reveal() {
    if (open) return;
    open = true;
    const it = box();
    if (it) {
      it.style.setProperty("--k", 1);
      it.classList.add("is-leaving");
      setTimeout(() => it.remove(), 420);
    }
    for (const run of waiting.splice(0)) run();
  }
  window.MondeOuverture = { touch, phone, remember, whenOpen, reveal, get open() { return open; } };
  if (!phone) return;

  // La barre : la part des scripts arrivés, puis le décor. Elle ne recule jamais.
  let shown = 0;
  const seen = new Set();
  function advance() {
    if (open) return;
    const it = box();
    const all = document.querySelectorAll("script[src]").length;
    if (!it || !all) return;
    shown = Math.max(shown, Math.min(0.92, 0.06 + 0.86 * seen.size / Math.max(all, 40)));
    it.style.setProperty("--k", shown.toFixed(3));
  }
  try {
    new PerformanceObserver((entries) => {
      for (const { name } of entries.getEntries()) if (/\/monde\/.*\.js/.test(name)) seen.add(name);
      advance();
    }).observe({ type: "resource", buffered: true });
  } catch {}
  document.addEventListener("DOMContentLoaded", advance);
  // Un réseau trop lent : de quoi repartir.
  setTimeout(() => {
    const it = box();
    if (open || !it) return;
    const back = document.createElement("button");
    back.type = "button";
    back.className = "monde-loading-back";
    back.textContent = "Revenir";
    back.addEventListener("click", () => {
      if (window.parent !== window) window.parent.postMessage("immigre-game-close", location.origin);
      else location.href = "/";
    });
    it.removeAttribute("aria-hidden");
    it.append(back);
  }, 9000);
})();
