/* Le Kafmonde arrive sur téléphone : un téléphone monte dans la nuit, s'allume sur un vrai bout du Kafmonde
   (décors et persos du jeu), se couche en paysage, change de lieu… et on peut y jouer avant même d'entrer.
   « Entrer » plonge dans l'écran du téléphone et ouvre le vrai Kafmonde. */
(() => {
  "use strict";

  const ASSETS = "/assets/announcements/kafmonde";
  // Feuille des persos (rendus par art.js) : 18 colonnes de 90 × 132, pieds à 126 px.
  // 0-7 marche, 8-15 danse, 16 saut, 17 repos. Une ligne par perso.
  const CELL_W = 90;
  const CELL_H = 132;
  const FOOT = 126;
  const BODY = 52;   // hauteur d'un perso dans la feuille, chapeau à part

  // Des endroits plats de chaque décor (fractions de l'image) où les persos se posent et marchent.
  const SCENES = [
    { id: "kafville", name: "Kafville", sky: "day", spots: [[.17, .705, .1], [.52, .43, .035], [.83, .72, .08]] },
    { id: "plage", name: "La Plage", sky: "sunset", spots: [[.18, .8, .1], [.55, .715, .07], [.9, .565, .05]] },
    { id: "armaville", name: "Armadillo", sky: "gold", spots: [[.25, .9, .14], [.53, .8, .05], [.78, .9, .12]] },
    { id: "kafe", name: "Le Kafé", sky: "", spots: [[.3, .915, .13], [.82, .745, .06], [.6, .915, .08]], dance: true },
    { id: "sommet", name: "Le Sommet", sky: "dawn", spots: [[.35, .385, .035], [.76, .665, .03]] },
    { id: "lac", name: "Le Lac gelé", sky: "night", spots: [[.42, .875, .14], [.67, .79, .07]] },
  ];
  // Toi (le perso qu'on dirige) et quatre autres : juste les persos, sans pseudo ni tchat.
  const CAST = [{ row: 2 }, { row: 1 }, { row: 0 }, { row: 4 }, { row: 3 }];
  const SKIES = {
    day: ["#5fb8ff", "#bfe6ff"], sunset: ["#43307a", "#ff8a5c"], gold: ["#ffb35c", "#ffe2a6"],
    dawn: ["#7a6cff", "#ffc2d9"], night: ["#0b0a24", "#2d2463"],
  };
  const FEATURES = [
    ["📱", "Pensé pour le téléphone", "Debout ou couché, l’écran s’adapte à ton tel, du plus petit au plus grand."],
    ["⚡", "Qualité ou Performance", "Mode Performance pour les vieux tels, Qualité pour les récents. Tu choisis en entrant."],
    ["🎨", "Ta couleur de pseudo", "Seize couleurs, au choix dans le Look. Le petit téléphone suit ta couleur."],
    ["💬", "Tchat qui suit", "Le clavier ne cache plus rien. Couché, les messages passent en haut de l’écran."],
    ["🔊", "Le son dès l’entrée", "Musiques des lieux, Immigré FM, le train : tout se lance, même sur iPhone."],
    ["◁", "Retour malin", "Le retour ferme d’abord le panneau ouvert, puis le Kafmonde."],
  ];
  const COLORS = ["#ffd23e", "#ff7ac8", "#7fdcff", "#8dffb8", "#b07cff", "#ffffff"];
  const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const escapeText = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const load = (src) => new Promise((resolve) => { const image = new Image(); image.decoding = "async"; image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src; });

  let root = null;

  // true : la fenêtre ne s'ouvre plus (on passe directement à la suite).
  const DISABLED = false;
  function open(config = {}, done) {
    if (DISABLED) { done?.(false); return; }
    if (root) return;
    const quiet = reduced();
    root = document.createElement("div");
    root.className = `kmw${quiet ? " is-quiet" : ""}`;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "kmwTitle");
    root.innerHTML = `
      <canvas class="kmw-night" aria-hidden="true"></canvas>
      <div class="kmw-glow" aria-hidden="true"></div>
      <div class="kmw-scroll">
        <div class="kmw-stage">
          <div class="kmw-phone" aria-label="Aperçu du Kafmonde : touche l’écran pour sauter">
            <span class="kmw-island" aria-hidden="true"></span>
            <div class="kmw-screen">
              <div class="kmw-boot" aria-hidden="true"><img src="/assets/monde/immigre-logo.webp" alt="" /></div>
              <div class="kmw-top"><button type="button" class="kmw-x" tabindex="-1" aria-hidden="true">‹</button><b class="kmw-place">Kafville</b><i class="kmw-me" aria-hidden="true"></i></div>
              <canvas class="kmw-game"></canvas>
              <div class="kmw-pad">
                <button type="button" data-k="-1" aria-label="Aller à gauche">‹</button>
                <button type="button" data-k="1" aria-label="Aller à droite">›</button>
                <button type="button" class="kmw-jump" data-k="jump" aria-label="Sauter">SAUTER</button>
              </div>
            </div>
          </div>
          <p class="kmw-hint" aria-hidden="true">Touche le téléphone : c’est déjà jouable</p>
        </div>
        <div class="kmw-text">
          <p class="kmw-kicker">${escapeText(config.contentLabel || "LE KAFMONDE · SUR TON TÉLÉPHONE")}</p>
          <h2 id="kmwTitle">${escapeText(config.contentTitle || "Le Kafmonde dans ta poche")}</h2>
          <p class="kmw-lead">${escapeText(config.contentMessage || "Le monde de la kommu s’ouvre à tout le monde, sur Android comme sur iPhone. Balade-toi, tchatte, danse, où que tu sois.")}</p>
        </div>
        <div class="kmw-cards" tabindex="0" aria-label="Nouveautés">
          ${FEATURES.map(([icon, title, text], index) => `<article style="--i:${index}"><i aria-hidden="true">${icon}</i><strong>${escapeText(title)}</strong><span>${escapeText(text)}</span></article>`).join("")}
        </div>
        <div class="kmw-dots" aria-hidden="true">${FEATURES.map(() => "<i></i>").join("")}</div>
        <div class="kmw-actions">
          <button type="button" class="kmw-go"><span>${escapeText(config.contentActionLabel || "Entrer dans le Kafmonde")}</span></button>
          <button type="button" class="kmw-later">Plus tard</button>
        </div>
      </div>
      <canvas class="kmw-burst" aria-hidden="true"></canvas>`;
    document.body.append(root);
    document.body.classList.add("kmw-open");
    document.documentElement.dataset.launchPromptShown = "1";

    const phone = root.querySelector(".kmw-phone");
    const night = startNight(root.querySelector(".kmw-night"), quiet);
    const game = startGame(root, quiet);
    const burst = startBurst(root.querySelector(".kmw-burst"));

    // Cartes qui défilent seules, points qui suivent.
    const cards = root.querySelector(".kmw-cards");
    const dots = [...root.querySelectorAll(".kmw-dots i")];
    let cardIndex = 0;
    let cardTimer = 0;
    const markDot = () => {
      const width = cards.firstElementChild?.offsetWidth || 1;
      cardIndex = Math.round(cards.scrollLeft / (width + 12));
      dots.forEach((dot, index) => dot.classList.toggle("is-on", index === cardIndex));
    };
    const nextCard = () => {
      const width = cards.firstElementChild?.offsetWidth || 0;
      const next = cardIndex + 1 >= FEATURES.length ? 0 : cardIndex + 1;
      cards.scrollTo({ left: next * (width + 12), behavior: quiet ? "auto" : "smooth" });
    };
    cards.addEventListener("scroll", markDot, { passive: true });
    cards.addEventListener("pointerdown", () => clearInterval(cardTimer));
    markDot();

    // La séquence : le téléphone monte, s'allume, le titre arrive, puis il se couche en paysage.
    const timeouts = [];
    const at = (delay, run) => timeouts.push(setTimeout(() => { if (root) run(); }, quiet ? 0 : delay));
    at(150, () => root.classList.add("is-rising"));
    at(1100, () => { root.classList.add("is-on"); haptic("light"); game.start(); });
    at(2300, () => root.classList.add("is-titled"));
    at(3300, () => { root.classList.add("is-ready"); cardTimer = setInterval(nextCard, 3600); });
    at(4600, () => game.turn(true));
    setTimeout(() => root?.querySelector(".kmw-go")?.focus({ preventScroll: true }), quiet ? 50 : 3400);

    const close = (enter) => {
      if (!root || root.classList.contains("is-leaving")) return;
      clearInterval(cardTimer);
      timeouts.forEach(clearTimeout);
      document.removeEventListener("keydown", onKey);
      root.classList.add("is-leaving", enter ? "is-diving" : "is-dropping");
      haptic(enter ? "success" : "light");
      if (!quiet && !enter) burst.fire(COLORS);
      // Entrer : on plonge dans l'écran du téléphone, qui grandit jusqu'à remplir l'écran.
      if (enter && !quiet) {
        const box = phone.getBoundingClientRect();
        const scale = Math.max(innerWidth / box.width, innerHeight / box.height) * 1.25;
        phone.style.setProperty("--dive", String(scale));
        phone.style.setProperty("--dive-x", `${innerWidth / 2 - (box.left + box.width / 2)}px`);
        phone.style.setProperty("--dive-y", `${innerHeight / 2 - (box.top + box.height / 2)}px`);
      }
      setTimeout(() => {
        game.stop();
        night.stop();
        burst.stop();
        root?.remove();
        root = null;
        document.body.classList.remove("kmw-open");
        if (enter) window.ImmigreKafmonde?.open?.();
        done?.(enter);
      }, quiet ? 150 : enter ? 950 : 1100);
    };
    const onKey = (event) => {
      if (event.key === "Escape") return close(false);
      game.key(event);
    };
    document.addEventListener("keydown", onKey);
    root.querySelector(".kmw-go").addEventListener("click", () => close(true));
    root.querySelector(".kmw-later").addEventListener("click", () => close(false));
  }

  // ---------- Le ciel de nuit autour : étoiles qui scintillent, quelques étoiles filantes ----------
  function startNight(canvas, quiet) {
    const context = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    let frame = 0;
    let running = true;
    const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + .3, phase: Math.random() * 6, speed: .6 + Math.random() * 1.6 }));
    let shooting = null;
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function draw(now) {
      if (!running) return;
      const time = now / 1000;
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        context.globalAlpha = .25 + .75 * Math.abs(Math.sin(star.phase + time * star.speed));
        context.fillStyle = "#fff";
        context.beginPath();
        context.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
        context.fill();
      }
      if (!shooting && Math.random() < .006) shooting = { x: Math.random() * width * .8, y: Math.random() * height * .4, t: 0 };
      if (shooting) {
        shooting.t += 1;
        const length = 90;
        const x = shooting.x + shooting.t * 9;
        const y = shooting.y + shooting.t * 4;
        const gradient = context.createLinearGradient(x - length, y - length * .44, x, y);
        gradient.addColorStop(0, "rgba(255,255,255,0)");
        gradient.addColorStop(1, "rgba(255,255,255,.9)");
        context.globalAlpha = Math.max(0, 1 - shooting.t / 40);
        context.strokeStyle = gradient;
        context.lineWidth = 1.6;
        context.beginPath();
        context.moveTo(x - length, y - length * .44);
        context.lineTo(x, y);
        context.stroke();
        if (shooting.t > 40) shooting = null;
      }
      context.globalAlpha = 1;
      if (!quiet) frame = requestAnimationFrame(draw);
    }
    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return { stop() { running = false; cancelAnimationFrame(frame); window.removeEventListener("resize", resize); } };
  }

  // ---------- Le mini Kafmonde dans le téléphone ----------
  function startGame(root, quiet) {
    const phone = root.querySelector(".kmw-phone");
    const canvas = root.querySelector(".kmw-game");
    const context = canvas.getContext("2d");
    const place = root.querySelector(".kmw-place");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const images = {};
    let sheet = null;
    let scene = 0;
    let previous = -1;     // le lieu d'avant, qui s'efface sous le nouveau
    let fade = 1;          // 0 → 1 : le nouveau décor apparaît
    let running = false;
    let frame = 0;
    let last = 0;
    let width = 0;
    let height = 0;
    let land = false;
    let camera = SCENES[0].spots[0][0];
    let sceneTimer = 0;
    let turns = 0;
    const held = { left: false, right: false };
    let touched = 0;       // dernier moment où quelqu'un a joué : Toi arrête de marcher seul

    // Chacun sur un endroit du décor, qui marche, danse ou attend.
    const people = CAST.map((who, index) => ({ ...who, spot: 0, at: 0, dir: index % 2 ? -1 : 1, walk: Math.random() * 8, pause: Math.random() * 2, jump: -1 }));

    load(`${ASSETS}/persos.webp`).then((image) => { sheet = image; });
    SCENES.forEach((item, index) => {
      // Les deux premiers tout de suite, les autres un peu après pour ne pas charger tout d'un coup.
      setTimeout(() => load(`${ASSETS}/${item.id}.webp`).then((image) => { images[item.id] = image; }), index < 2 ? 0 : 1800);
    });

    function placePeople() {
      const spots = SCENES[scene].spots;
      people.forEach((person, index) => {
        person.spot = index === 0 ? 0 : index % spots.length;
        // Répartis sur la largeur de leur endroit (debout, tous sur celui de Toi), pour ne pas s'empiler.
        person.at = -.85 + (index / (people.length - 1)) * 1.7 + (Math.random() - .5) * .2;
        person.jump = -1;
      });
    }

    function resize() {
      // clientWidth, pas getBoundingClientRect : le téléphone penche en montant et tourne, et la boîte d'un élément
      // tourné est plus grande que lui (le décor sortait alors du cadre).
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }

    // Le cadrage : le décor un peu zoomé, centré sur Toi (camera, en fraction de l'image), le sol où il se tient aux
    // trois quarts de la hauteur, sans jamais montrer le bord du décor.
    function view(index = scene) {
      const image = images[SCENES[index].id];
      const aspect = image ? image.width / image.height : 16 / 9;
      const drawHeight = Math.max(height, width / aspect) * (land ? 1.3 : 1.2);
      const drawWidth = drawHeight * aspect;
      const focus = index === scene ? camera : SCENES[index].spots[0][0];
      const x = Math.max(width - drawWidth, Math.min(0, width / 2 - focus * drawWidth));
      const ground = SCENES[index].spots[0][1];
      const y = Math.max(height - drawHeight, Math.min(0, height * (land ? .62 : .74) - ground * drawHeight));
      return { x, y, w: drawWidth, h: drawHeight };
    }

    function showScene(index) {
      previous = running && fade > .5 ? scene : -1;
      scene = index % SCENES.length;
      place.textContent = SCENES[scene].name;
      placePeople();
      camera = SCENES[scene].spots[0][0];
      fade = 0;
    }

    function nextScene() {
      showScene(scene + 1);
      turns += 1;
      // Tous les deux lieux, le téléphone se retourne : on voit les deux façons de jouer.
      if (turns % 2 === 0) turn(!land);
    }

    function turn(toLand) {
      if (toLand === land || phone.classList.contains("is-turning")) return;
      if (quiet) { land = toLand; phone.classList.toggle("is-land", land); resize(); return; }
      phone.classList.add("is-turning", toLand ? "to-land" : "to-port");
      haptic("light");
      setTimeout(() => {
        phone.classList.add("no-anim");
        phone.classList.remove("is-turning", "to-land", "to-port");
        land = toLand;
        phone.classList.toggle("is-land", land);
        void phone.offsetWidth;
        phone.classList.remove("no-anim");
        resize();
      }, 720);
    }

    const me = people[0];
    function jump(person = me) { if (person.jump < 0) { person.jump = 0; if (person === me) haptic("light"); } }

    function update(dt) {
      const now = performance.now();
      const spots = SCENES[scene].spots;
      const dance = SCENES[scene].dance;
      for (const person of people) {
        // Debout, l'écran est étroit : tout le monde reste autour de Toi, sinon on ne verrait que lui.
        const spot = (land && spots[person.spot]) || spots[0];
        const manual = person === me && now - touched < 4000;
        let moving = false;
        if (manual) {
          const want = (held.right ? 1 : 0) - (held.left ? 1 : 0);
          if (want) { person.dir = want; person.at += want * dt * 1.1; moving = true; }
        } else if (dance && person.spot === 1) {
          moving = false;
        } else if (person.pause > 0) {
          person.pause -= dt;
        } else {
          person.at += person.dir * dt * .55;
          moving = true;
          if (Math.abs(person.at) > 1) { person.at = Math.sign(person.at); person.dir *= -1; person.pause = .8 + Math.random() * 2.2; }
          if (Math.random() < dt * .12) jump(person);
        }
        person.at = Math.max(-1, Math.min(1, person.at));
        person.moving = moving;
        if (moving) person.walk += dt * 9;
        if (person.jump >= 0) { person.jump += dt; if (person.jump > .55) person.jump = -1; }
        person.dancing = dance && person.spot === 1;
        person.x = spot[0] + person.at * spot[2];
        person.y = spot[1];
      }
      // La caméra suit Toi, doucement.
      camera += (me.x - camera) * Math.min(1, dt * 1.8);
      if (fade < 1) fade = Math.min(1, fade + dt * 2.2);
    }

    function drawSky(box, time, index = scene) {
      const kind = SCENES[index].sky;
      if (!kind) return;
      const [top, bottom] = SKIES[kind];
      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, top);
      gradient.addColorStop(1, bottom);
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
      if (kind === "night") {
        for (let i = 0; i < 40; i += 1) {
          context.globalAlpha = .4 + .6 * Math.abs(Math.sin(i * 7.3 + time * 1.5));
          context.fillStyle = "#fff";
          context.fillRect((i * 97.3) % width, (i * 37.1) % (height * .6), 1.4, 1.4);
        }
        context.globalAlpha = 1;
        context.fillStyle = "#fff6d8";
        context.shadowColor = "#fff6d8";
        context.shadowBlur = 16;
        context.beginPath();
        context.arc(box.x + box.w * .8, height * .16, Math.max(7, height * .05), 0, Math.PI * 2);
        context.fill();
        context.shadowBlur = 0;
      } else if (kind === "sunset" || kind === "gold" || kind === "dawn" || kind === "day") {
        const sun = kind === "day" ? "#fff6b0" : kind === "dawn" ? "#ffe0f0" : "#ffd27a";
        context.fillStyle = sun;
        context.shadowColor = sun;
        context.shadowBlur = 24;
        context.beginPath();
        context.arc(box.x + box.w * (kind === "sunset" ? .36 : .62), height * (kind === "sunset" ? .42 : .17), Math.max(9, height * .065), 0, Math.PI * 2);
        context.fill();
        context.shadowBlur = 0;
        // Deux nuages qui glissent.
        context.fillStyle = "rgba(255,255,255,.75)";
        for (let i = 0; i < 2; i += 1) {
          const cx = ((time * 6 + i * 170) % (width + 120)) - 60;
          const cy = height * (.1 + i * .09);
          context.beginPath();
          context.ellipse(cx, cy, 22, 7, 0, 0, Math.PI * 2);
          context.ellipse(cx + 14, cy - 5, 14, 8, 0, 0, Math.PI * 2);
          context.fill();
        }
      }
    }

    function drawPerson(person, box, now) {
      if (!sheet) return;
      const scale = (box.h * .075) / BODY;
      const footX = box.x + person.x * box.w;
      let footY = box.y + person.y * box.h;
      let column = 17;
      if (person.dancing) column = 8 + (Math.floor(now / 62.5) % 8);
      else if (person.jump >= 0) { column = 16; footY -= Math.sin(Math.PI * person.jump / .55) * box.h * .07; }
      else if (person.moving) column = Math.floor(person.walk) % 8;
      const drawW = CELL_W * scale;
      const drawH = CELL_H * scale;
      context.save();
      context.translate(footX, footY);
      if (person.dir < 0 && !person.dancing) context.scale(-1, 1);
      context.drawImage(sheet, column * CELL_W, person.row * CELL_H, CELL_W, CELL_H, -drawW / 2, -FOOT * scale, drawW, drawH);
      context.restore();
    }

    function draw(now) {
      if (!running) return;
      const dt = Math.min(.05, (now - (last || now)) / 1000);
      last = now;
      update(dt);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.fillStyle = "#0d0a16";
      context.fillRect(0, 0, width, height);
      // Changement de lieu : l'ancien reste dessous pendant que le nouveau apparaît.
      if (fade < 1 && previous >= 0) {
        const before = view(previous);
        drawSky(before, now / 1000, previous);
        const old = images[SCENES[previous].id];
        if (old) context.drawImage(old, before.x, before.y, before.w, before.h);
      }
      const box = view();
      context.globalAlpha = fade;
      drawSky(box, now / 1000);
      const image = images[SCENES[scene].id];
      if (image) context.drawImage(image, box.x, box.y, box.w, box.h);
      // Derrière d'abord, devant ensuite (on trie par hauteur des pieds).
      [...people].sort((a, b) => a.y - b.y).forEach((person) => drawPerson(person, box, now));
      context.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    }

    // Les commandes du téléphone marchent pour de vrai.
    const pad = root.querySelector(".kmw-pad");
    const press = (event, down) => {
      const button = event.target.closest?.("[data-k]");
      if (!button) return;
      event.preventDefault();
      touched = performance.now();
      const key = button.dataset.k;
      if (key === "jump") { if (down) jump(); return; }
      if (key === "-1") held.left = down;
      if (key === "1") held.right = down;
      button.classList.toggle("is-down", down);
    };
    pad.addEventListener("pointerdown", (event) => { press(event, true); event.target.closest?.("[data-k]")?.setPointerCapture?.(event.pointerId); });
    pad.addEventListener("pointerup", (event) => press(event, false));
    pad.addEventListener("pointercancel", (event) => press(event, false));
    canvas.addEventListener("pointerdown", () => { touched = performance.now(); jump(); });

    const onResize = () => resize();
    return {
      start() {
        if (running) return;
        running = true;
        resize();
        window.addEventListener("resize", onResize);
        showScene(0);
        sceneTimer = setInterval(() => { if (performance.now() - touched > 2500) nextScene(); }, quiet ? 7000 : 5600);
        frame = requestAnimationFrame(draw);
      },
      turn,
      key(event) {
        if (!running) return;
        const down = event.type === "keydown";
        if (event.key === "ArrowLeft") { held.left = down; touched = performance.now(); }
        if (event.key === "ArrowRight") { held.right = down; touched = performance.now(); }
        if (event.key === "ArrowUp" || event.key === " ") { touched = performance.now(); jump(); }
        if (down) setTimeout(() => { held.left = false; held.right = false; }, 260);
      },
      stop() {
        running = false;
        cancelAnimationFrame(frame);
        clearInterval(sceneTimer);
        window.removeEventListener("resize", onResize);
      },
    };
  }

  // ---------- Au revoir : une gerbe de confettis et de petites pièces K ----------
  function startBurst(canvas) {
    const context = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const bits = [];
    let frame = 0;
    let running = true;
    function draw() {
      if (!running) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      for (let i = bits.length - 1; i >= 0; i -= 1) {
        const bit = bits[i];
        bit.vy += .3;
        bit.vx *= .985;
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.turn += bit.spin;
        context.globalAlpha = Math.max(0, 1 - bit.age++ / 75);
        context.save();
        context.translate(bit.x, bit.y);
        context.rotate(bit.turn);
        if (bit.coin) {
          context.fillStyle = "#ffd23e";
          context.beginPath();
          context.ellipse(0, 0, 6 * Math.abs(Math.cos(bit.turn)) + 1, 6, 0, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = "#b8860b";
          context.font = "900 8px system-ui";
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText("K", 0, .5);
        } else {
          context.fillStyle = bit.color;
          context.fillRect(-4, -2, 8, 4);
        }
        context.restore();
        if (bit.age > 75) bits.splice(i, 1);
      }
      context.globalAlpha = 1;
      frame = bits.length ? requestAnimationFrame(draw) : 0;
    }
    return {
      fire(colors) {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        for (let i = 0; i < 150; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const force = 6 + Math.random() * 11;
          bits.push({ x: width / 2, y: height * .35, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force - 6, turn: Math.random() * 6, spin: (Math.random() - .5) * .4, age: 0, coin: i % 6 === 0, color: colors[i % colors.length] });
        }
        if (!frame) frame = requestAnimationFrame(draw);
      },
      stop() { running = false; cancelAnimationFrame(frame); },
    };
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    if (context.roundRect) { context.roundRect(x, y, w, h, r); return; }
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  window.ImmigreKafmondeWelcome = { open };
  if (new URLSearchParams(window.location.search).get("kafmonde-welcome") === "1") {
    const start = () => setTimeout(() => open(), 400);
    if (document.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
  }
})();
