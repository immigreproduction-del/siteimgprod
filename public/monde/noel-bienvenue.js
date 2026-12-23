/* Kafmonde — la carte de bienvenue de Noël. La première fois qu'on se connecte pendant Noël (en automatique
   du 1er décembre au 6 janvier, ou choisi par Luigi), une carte s'ouvre par-dessus le jeu : la nuit, la neige,
   le Kafsapin, et les quatre sapins où l'on ouvre un cadeau par jour (noel.js). « Bien compris » la ferme, et
   elle ne revient plus de l'hiver (gardé dans ce navigateur, par hiver : décembre et janvier comptent pour la
   même année). Le style est dans monde.css (.noel-hello).
   EDITION : relancée une fois pour tout le monde (certains ne l'avaient pas eue, et le saloon a rejoint les
   sapins à cadeaux) ; la carte le dit en haut. Pour la relancer encore, augmenter EDITION. */
(() => {
  "use strict";

  const STORE = "kafmonde-noel-bienvenue";
  const EDITION = 2;
  const winter = () => {
    const date = new Date();
    return `${date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear()}-${EDITION}`;
  };
  const seen = () => {
    try { return localStorage.getItem(STORE) === winter(); } catch { return false; }
  };
  const remember = () => {
    try { localStorage.setItem(STORE, winter()); } catch {}
  };

  // Les ampoules de la guirlande en haut de la carte : la corde pend un peu entre deux crochets.
  function lights() {
    const colors = ["#ff4d5e", "#ffd23e", "#5fd6ff", "#7dff9a", "#ff8ad8"];
    const n = 15;
    let wire = "M0 6";
    let bulbs = "";
    for (let i = 0; i < n; i += 1) {
      const x0 = (i / n) * 520, x1 = ((i + 1) / n) * 520, xm = (x0 + x1) / 2;
      wire += ` Q${xm.toFixed(1)} 22 ${x1.toFixed(1)} 6`;
      const color = colors[i % colors.length];
      bulbs += `<g class="noel-hello-bulb" style="--c:${color};--d:${((i * 0.37) % 1.6).toFixed(2)}s" transform="translate(${xm.toFixed(1)} 14)">`
        + `<rect x="-2.6" y="-1" width="5.2" height="4" rx="1" fill="#2a3446"/>`
        + `<path d="M0 3 C5 3 5.6 10 3.4 14 C2.4 16 -2.4 16 -3.4 14 C-5.6 10 -5 3 0 3Z" fill="var(--c)"/>`
        + `<ellipse cx="-1.4" cy="7.6" rx="1.1" ry="2.4" fill="#fff" opacity=".55"/></g>`;
    }
    return `<svg class="noel-hello-lights" viewBox="0 0 520 34" preserveAspectRatio="none" aria-hidden="true">`
      + `<path d="${wire}" fill="none" stroke="#1c2433" stroke-width="2"/>${bulbs}</svg>`;
  }

  // La scène : nuit bleue, lune, étoiles, collines enneigées, le Kafsapin et ses paquets, deux maisons allumées.
  const SCENE = `
<svg class="noel-hello-scene" viewBox="0 0 520 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="nhSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1230"/><stop offset=".6" stop-color="#1b2d63"/><stop offset="1" stop-color="#3a4f8f"/></linearGradient>
    <radialGradient id="nhMoon" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#fff8dc" stop-opacity=".55"/><stop offset="1" stop-color="#fff8dc" stop-opacity="0"/></radialGradient>
    <radialGradient id="nhStar" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff2a8"/><stop offset=".35" stop-color="#ffd23e" stop-opacity=".6"/><stop offset="1" stop-color="#ffd23e" stop-opacity="0"/></radialGradient>
    <linearGradient id="nhSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c7dcf5"/></linearGradient>
    <linearGradient id="nhSnow2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeeff"/><stop offset="1" stop-color="#9fbbe0"/></linearGradient>
    <linearGradient id="nhTree" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0f5a3c"/><stop offset=".55" stop-color="#1c8a58"/><stop offset="1" stop-color="#0c4a32"/></linearGradient>
    <linearGradient id="nhWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a0"/><stop offset="1" stop-color="#ffb347"/></linearGradient>
    <clipPath id="nhClip"><rect width="520" height="190" rx="14"/></clipPath>
  </defs>
  <g clip-path="url(#nhClip)">
    <rect width="520" height="190" fill="url(#nhSky)"/>
    <g class="noel-hello-stars" fill="#fff">
      <circle cx="40" cy="28" r="1.3"/><circle cx="92" cy="58" r="1"/><circle cx="130" cy="20" r="1.6"/><circle cx="176" cy="44" r="1"/>
      <circle cx="214" cy="16" r="1.2"/><circle cx="300" cy="26" r="1"/><circle cx="336" cy="54" r="1.4"/><circle cx="372" cy="18" r="1"/>
      <circle cx="470" cy="70" r="1.2"/><circle cx="500" cy="30" r="1"/><circle cx="62" cy="88" r="1"/><circle cx="246" cy="64" r="1"/>
    </g>
    <circle cx="430" cy="44" r="40" fill="url(#nhMoon)"/>
    <path d="M430 22 a22 22 0 1 0 18 34 a18 18 0 1 1 -18 -34z" fill="#fff6d6"/>
    <path d="M-10 150 C60 120 130 128 200 142 C260 154 300 126 380 124 C440 122 490 136 540 128 V200 H-10z" fill="url(#nhSnow2)"/>
    <g>
      <path d="M58 132 l22 -18 22 18 v24 h-44z" fill="#3c2a4a"/><path d="M52 134 l28 -24 28 24" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <rect class="noel-hello-win" x="66" y="136" width="10" height="10" rx="1.5" fill="url(#nhWin)"/><rect class="noel-hello-win" x="84" y="136" width="10" height="10" rx="1.5" fill="url(#nhWin)" style="--d:1.3s"/>
      <path d="M398 128 l18 -15 18 15 v20 h-36z" fill="#2f3a5c"/><path d="M393 130 l23 -20 23 20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect class="noel-hello-win" x="410" y="132" width="12" height="9" rx="1.5" fill="url(#nhWin)" style="--d:.6s"/>
    </g>
    <path d="M-10 170 C80 150 170 160 260 166 C350 172 430 152 540 160 V200 H-10z" fill="url(#nhSnow)"/>
    <g transform="translate(260 0)">
      <circle cx="0" cy="34" r="30" fill="url(#nhStar)" class="noel-hello-glow"/>
      <path d="M0 40 L-30 82 H-14 L-44 120 H-22 L-56 160 H56 L22 120 H44 L14 82 H30Z" fill="url(#nhTree)"/>
      <path d="M-30 82 Q0 92 30 82 M-44 120 Q0 132 44 120 M-56 160 Q0 172 56 160" fill="none" stroke="#e9f6ff" stroke-width="5" stroke-linecap="round" opacity=".9"/>
      <path d="M-22 70 Q4 80 20 66 M-34 106 Q0 118 36 102 M-46 144 Q0 156 48 140" fill="none" stroke="#ffd23e" stroke-width="1.4" opacity=".8"/>
      <g class="noel-hello-balls">
        <circle cx="-12" cy="74" r="4" fill="#ff4d5e"/><circle cx="14" cy="69" r="3.6" fill="#5fd6ff"/>
        <circle cx="-26" cy="108" r="4.4" fill="#ffd23e"/><circle cx="4" cy="113" r="4" fill="#ff8ad8"/><circle cx="28" cy="104" r="4.2" fill="#7dff9a"/>
        <circle cx="-36" cy="146" r="4.6" fill="#5fd6ff"/><circle cx="-8" cy="150" r="4.4" fill="#ff4d5e"/><circle cx="22" cy="148" r="4.6" fill="#ffd23e"/><circle cx="44" cy="142" r="4" fill="#ff8ad8"/>
      </g>
      <rect x="-7" y="160" width="14" height="12" fill="#5a3a26"/>
      <path class="noel-hello-star" d="M0 20 l4.4 9 9.9 1.4 -7.2 7 1.7 9.9 -8.8 -4.7 -8.8 4.7 1.7 -9.9 -7.2 -7 9.9 -1.4z" fill="#ffd23e" stroke="#fff3b0" stroke-width="1.2" stroke-linejoin="round"/>
      <g transform="translate(-62 156)"><rect width="30" height="22" rx="2.5" fill="#d8344a"/><rect x="12" width="6" height="22" fill="#ffd23e"/><rect y="-6" width="30" height="7" rx="2" fill="#ef4a60"/><path d="M15 -6 C6 -16 2 -8 15 -6 C28 -8 24 -16 15 -6Z" fill="#ffd23e"/></g>
      <g transform="translate(32 162)"><rect width="26" height="17" rx="2.5" fill="#3d7bff"/><rect x="10" width="6" height="17" fill="#f2f6ff"/><rect y="-5" width="26" height="6" rx="2" fill="#5a90ff"/><path d="M13 -5 C5 -13 2 -6 13 -5 C24 -6 21 -13 13 -5Z" fill="#f2f6ff"/></g>
      <g transform="translate(-24 170)"><rect width="20" height="13" rx="2" fill="#1fa86b"/><rect x="7.5" width="5" height="13" fill="#ff4d5e"/></g>
    </g>
  </g>
</svg>`;

  // Les quatre lieux qui ont leur sapin à cadeaux.
  const PLACES = [
    { name: "L'Accueil", sub: "Kafville", icon: `<path d="M4 11 12 4l8 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.5 10v9.5h11V10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10.2 19.5v-5h3.6v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>` },
    { name: "Le Kafé", sub: "chez Kaf", icon: `<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 3.5c-1 1.2 1 2 0 3.2M12.5 3.5c-1 1.2 1 2 0 3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>` },
    { name: "Le Chalet", sub: "à la montagne", icon: `<path d="M3 12 12 4.5 21 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 10.5V19.5h13v-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M5.5 14h13M5.5 17h13" stroke="currentColor" stroke-width="1.2" opacity=".55"/><rect x="10" y="12.5" width="4" height="7" fill="currentColor" opacity=".9"/><path d="M15.5 6.5V4h2.2v4.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>` },
    { name: "Le Saloon", sub: "à Armadillo", icon: `<path d="M4 12.5c0-2.2 1.8-3 3.2-3 .6-2.8 2.4-4.5 4.8-4.5s4.2 1.7 4.8 4.5c1.4 0 3.2.8 3.2 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 13.5c2.5 2.2 6 3 9.5 3s7-.8 9.5-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.4 10.6c1.4.7 3 1 4.6 1s3.2-.3 4.6-1" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".6"/>` },
  ];
  const GIFT = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="1.5" fill="currentColor" opacity=".9"/><rect x="3" y="7" width="18" height="4" rx="1.2" fill="currentColor"/><path d="M12 7v13" stroke="#1a1030" stroke-width="2"/><path d="M12 7C9 2.5 5.5 5.5 8.5 7M12 7c3-4.5 6.5-1.5 3.5 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

  function markup() {
    const places = PLACES.map((place) => `<li><svg viewBox="0 0 24 24" aria-hidden="true">${place.icon}</svg><strong>${place.name}</strong><small>${place.sub}</small></li>`).join("");
    return `
<canvas class="noel-hello-snow" aria-hidden="true"></canvas>
<div class="noel-hello-card">
  ${lights()}
  ${SCENE}
  ${newcomer ? "" : `<p class="noel-hello-back">La carte est de retour : certains ne l'avaient pas eue, et il y a maintenant un 4e sapin.</p>`}
  <p class="noel-hello-kicker">Le Kafmonde passe en mode Noël</p>
  <h2 id="noelHelloTitle">Joyeux Noël</h2>
  <p class="noel-hello-lead" id="noelHelloText">Bienvenue dans le Kafmonde de Noël ! La neige a recouvert les cartes, les guirlandes s'allument à la nuit tombée… et certaines nuits, lève les yeux : il se passe quelque chose dans le ciel.</p>
  <section class="noel-hello-gifts" aria-labelledby="noelHelloGifts">
    <h3 id="noelHelloGifts">${GIFT}<span>4 cadeaux par jour</span></h3>
    <p>Une récompense quotidienne : chaque jour, un cadeau t'attend sous le sapin de chacun de ces quatre lieux. Fais la tournée, ils reviennent tous à minuit.</p>
    <ul>${places}</ul>
    <p class="noel-hello-how">Devant le sapin, appuie sur <kbd>↓</kbd>. Ce qu'il y a dedans est tiré au hasard : une gourmandise, un habit d'hiver, une surprise… ou du charbon, si t'as été ouin ouin.</p>
  </section>
  <button class="noel-hello-ok" type="button">Bien compris</button>
</div>`;
  }

  // La neige derrière la carte : des flocons doux, plus gros devant, qui dérivent.
  function snow(canvas) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};
    const g = canvas.getContext("2d");
    const flakes = [];
    let w = 0, h = 0, frame = 0, last = performance.now();
    const size = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    size();
    const count = Math.round(Math.min(140, (w * h) / 9000));
    for (let i = 0; i < count; i += 1) {
      const z = Math.random();
      flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + z * 2.6, v: 18 + z * 46, a: 0.35 + z * 0.55, p: Math.random() * 6.28, s: 0.4 + Math.random() * 0.8 });
    }
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, w, h);
      for (const flake of flakes) {
        flake.y += flake.v * dt;
        flake.p += flake.s * dt;
        flake.x += Math.sin(flake.p) * 14 * dt;
        if (flake.y > h + 6) { flake.y = -6; flake.x = Math.random() * w; }
        g.globalAlpha = flake.a;
        g.fillStyle = "#f4f9ff";
        g.beginPath();
        g.arc(flake.x, flake.y, flake.r, 0, 6.2832);
        g.fill();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", size);
    };
  }

  // Un nouveau venu (le tuto de la première visite pas encore fait en arrivant, app.js) : la carte attend la fin du
  // tuto pour ne pas s'ouvrir par-dessus, et ne lui parle pas d'un « retour ».
  const TUTO_KEY = "monde-tuto-v1";
  const tutoDone = () => { try { return localStorage.getItem(TUTO_KEY) === "1"; } catch { return true; } };
  const newcomer = !tutoDone();
  let shown = false;
  let waiting = 0;
  function show({ force = false } = {}) {
    if (shown || (!force && seen())) return;
    if (!force && (window.WorldTour?.running || !tutoDone())) {
      if (!waiting) waiting = setInterval(() => {
        if (window.WorldTour?.running || !tutoDone()) return;
        clearInterval(waiting);
        setTimeout(() => show(), 1200);
      }, 1000);
      return;
    }
    // Pas par-dessus l'écran d'accueil du téléphone (ouverture.js).
    const opening = window.MondeOuverture;
    if (opening && !opening.open) { opening.whenOpen(() => setTimeout(() => show({ force }), 900)); return; }
    shown = true;
    const box = document.createElement("section");
    box.className = "noel-hello";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "noelHelloTitle");
    box.setAttribute("aria-describedby", "noelHelloText");
    box.innerHTML = markup();
    document.body.append(box);
    const stop = snow(box.querySelector(".noel-hello-snow"));
    const ok = box.querySelector(".noel-hello-ok");
    // Tant que la carte est ouverte, le clavier est pour elle : le perso ne bouge pas derrière.
    const keys = (event) => {
      event.stopImmediatePropagation();
      if (event.key === "Escape" || ((event.key === "Enter" || event.key === " ") && document.activeElement !== ok)) {
        event.preventDefault();
        close();
      }
    };
    let closing = false;
    function close() {
      if (closing) return;
      closing = true;
      remember();
      window.removeEventListener("keydown", keys, true);
      box.classList.add("is-leaving");
      setTimeout(() => { stop(); box.remove(); }, 320);
    }
    window.addEventListener("keydown", keys, true);
    ok.addEventListener("click", close, { once: true });
    requestAnimationFrame(() => ok.focus({ preventScroll: true }));
  }

  window.WorldNoelHello = { show, seen };
})();
