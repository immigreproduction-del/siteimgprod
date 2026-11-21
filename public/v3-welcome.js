/* Bienvenue dans la V3 : saut en hyperespace, chiffre qui passe de 2 à 3, nouveautés en cartes. */
(() => {
  "use strict";

  const FEATURES = [
    ["✦", "Refonte totale", "Chaque écran redessiné, plus simple et plus vivant."],
    ["📸", "Kapsules", "Tes moments du jour, visibles 24 h puis disparus."],
    ["💰", "QVGDK en studio TV", "Jokers mis en scène, pyramide qui grimpe, chèque géant."],
    ["🎧", "Kafblindtest néon", "Platine, minuteur circulaire, séries et note de fin."],
    ["▶", "Lecteur V3", "La pochette respire, les couleurs suivent le son. Et un mode soirée."],
    ["👆", "Navigation au swipe", "Glisse entre les onglets, reviens en arrière depuis le bord."],
    ["🪙", "Nouvelles missions", "Six missions du jour pour tester les nouveautés."],
    ["🙂", "Profil minimaliste", "L’essentiel en haut, le reste rangé dans Infos."],
  ];
  const COLORS = ["#ff6a3d", "#ff2fd0", "#2fe7ff", "#ffd66f", "#b6ff3a", "#ffffff"];
  const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const escapeText = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

  let root = null;

  // done : appelé une fois la fenêtre fermée (la fenêtre suivante, celle du Kafmonde, s'enchaîne dessus).
  function open(config = {}, done) {
    if (root) return;
    const quiet = reduced();
    root = document.createElement("div");
    root.className = `v3w${quiet ? " is-quiet" : ""}`;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "v3wTitle");
    root.innerHTML = `
      <canvas class="v3w-sky" aria-hidden="true"></canvas>
      <div class="v3w-rays" aria-hidden="true"></div>
      <div class="v3w-content">
        <div class="v3w-hero">
          <img class="v3w-logo" src="/assets/app-icons/social-192.png" alt="" />
          <div class="v3w-digit" aria-hidden="true"><span><b>1</b><b>2</b><b>3</b></span></div>
          <p class="v3w-kicker">IMMIGRÉ APP · VERSION 3</p>
          <h2 id="v3wTitle">Bienvenue dans la V3</h2>
          <p class="v3w-lead">${escapeText(config.contentMessage || "La refonte totale. Tout a été repensé, du premier écran au dernier bouton.")}</p>
        </div>
        <div class="v3w-cards" tabindex="0" aria-label="Nouveautés">
          ${FEATURES.map(([icon, title, text], index) => `<article style="--i:${index}"><i aria-hidden="true">${icon}</i><strong>${escapeText(title)}</strong><span>${escapeText(text)}</span></article>`).join("")}
        </div>
        <div class="v3w-dots" aria-hidden="true">${FEATURES.map(() => "<i></i>").join("")}</div>
        <div class="v3w-actions">
          <button type="button" class="v3w-go">C’est parti</button>
          <button type="button" class="v3w-notes">${escapeText(config.contentActionLabel || "Voir le patch note")}</button>
        </div>
      </div>`;
    document.body.append(root);
    document.body.classList.add("v3w-open");
    document.documentElement.dataset.launchPromptShown = "1";

    const sky = startSky(root.querySelector(".v3w-sky"), quiet);
    const cards = root.querySelector(".v3w-cards");
    const dots = [...root.querySelectorAll(".v3w-dots i")];
    let index = 0;
    let timer = 0;
    const markDot = () => {
      const width = cards.firstElementChild?.offsetWidth || 1;
      index = Math.round(cards.scrollLeft / (width + 12));
      dots.forEach((dot, dotIndex) => dot.classList.toggle("is-on", dotIndex === index));
    };
    const advance = () => {
      const width = cards.firstElementChild?.offsetWidth || 0;
      const next = index + 1 >= FEATURES.length ? 0 : index + 1;
      cards.scrollTo({ left: next * (width + 12), behavior: quiet ? "auto" : "smooth" });
    };
    const autoplay = () => { clearInterval(timer); timer = setInterval(advance, 3400); };
    cards.addEventListener("scroll", markDot, { passive: true });
    cards.addEventListener("pointerdown", () => clearInterval(timer));
    markDot();

    // Séquence d'entrée : hyperespace, flash, puis le 3 qui tombe.
    const steps = quiet ? [[0, "is-revealed"], [0, "is-landed"], [0, "is-ready"]] : [[1300, "is-revealed"], [2300, "is-landed"], [2900, "is-ready"]];
    const timeouts = steps.map(([delay, name]) => setTimeout(() => {
      root?.classList.add(name);
      if (name === "is-revealed") { sky.slow(); haptic("success"); }
      if (name === "is-ready") autoplay();
    }, delay));

    const close = (then) => {
      if (!root || root.classList.contains("is-leaving")) return;
      clearInterval(timer);
      timeouts.forEach(clearTimeout);
      root.classList.add("is-leaving");
      document.removeEventListener("keydown", onKey);
      if (!quiet) sky.confetti();
      haptic("light");
      setTimeout(() => {
        sky.stop();
        root?.remove();
        root = null;
        document.body.classList.remove("v3w-open");
        then?.();
        done?.();
      }, quiet ? 150 : 1100);
    };
    const onKey = (event) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    root.querySelector(".v3w-go").addEventListener("click", () => close());
    root.querySelector(".v3w-notes").addEventListener("click", () => close(() => window.dispatchEvent(new CustomEvent("immigre:open-version-history"))));
    setTimeout(() => root?.querySelector(".v3w-go")?.focus({ preventScroll: true }), quiet ? 50 : 3000);
  }

  // Ciel en canvas : étoiles en hyperespace qui ralentissent, puis dérive lente, puis confettis au départ.
  function startSky(canvas, quiet) {
    const context = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    let speed = quiet ? .4 : 42;
    let target = quiet ? .4 : 42;
    let frame = 0;
    let running = true;
    const stars = Array.from({ length: 160 }, () => spawn(true));
    const bits = [];
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function spawn(anywhere) {
      return { x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, z: anywhere ? Math.random() * 1000 + 1 : 1000, color: Math.random() < .2 ? COLORS[Math.floor(Math.random() * 3)] : "#ffffff" };
    }
    function draw() {
      if (!running) return;
      speed += (target - speed) * .045;
      context.fillStyle = speed > 6 ? "rgba(4, 2, 10, .35)" : "rgba(4, 2, 10, .9)";
      context.fillRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height * .36;
      const scale = Math.max(width, height) * .6;
      for (const star of stars) {
        const previous = star.z;
        star.z -= speed;
        if (star.z < 1) { Object.assign(star, spawn(false)); continue; }
        const x = cx + (star.x * scale) / (star.z / 400);
        const y = cy + (star.y * scale) / (star.z / 400);
        const px = cx + (star.x * scale) / (previous / 400);
        const py = cy + (star.y * scale) / (previous / 400);
        if (x < -50 || x > width + 50 || y < -50 || y > height + 50) { Object.assign(star, spawn(false)); continue; }
        const glow = Math.min(1, (1000 - star.z) / 600);
        context.strokeStyle = star.color;
        context.globalAlpha = glow;
        context.lineWidth = Math.max(.6, 2.2 - star.z / 500);
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(x + .1, y + .1);
        context.stroke();
      }
      for (let i = bits.length - 1; i >= 0; i -= 1) {
        const bit = bits[i];
        bit.vy += .28;
        bit.vx *= .985;
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.turn += bit.spin;
        context.globalAlpha = Math.max(0, 1 - bit.age++ / 70);
        context.fillStyle = bit.color;
        context.save();
        context.translate(bit.x, bit.y);
        context.rotate(bit.turn);
        context.fillRect(-4, -2, 8, 4);
        context.restore();
        if (bit.age > 70) bits.splice(i, 1);
      }
      context.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    }
    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return {
      slow() { target = .5; },
      confetti() {
        for (let i = 0; i < 140; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const force = 6 + Math.random() * 10;
          bits.push({ x: width / 2, y: height * .55, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force - 6, turn: Math.random() * 6, spin: (Math.random() - .5) * .4, age: 0, color: COLORS[i % COLORS.length] });
        }
      },
      stop() { running = false; cancelAnimationFrame(frame); window.removeEventListener("resize", resize); },
    };
  }

  window.ImmigreV3Welcome = { open };
  // TEMPORAIRE : bouton « Revoir la pop-up V3 » de l'accueil.
  document.getElementById("v3wReplay")?.addEventListener("click", () => open());
  if (new URLSearchParams(window.location.search).get("v3-welcome") === "1") {
    const start = () => setTimeout(() => open(), 400);
    if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
  }
})();
