/* Kafmonde — le Photomaton de la Gare Kafville.
   ↑ devant la cabine (maps/gare.js) : le rideau se referme sur tous ceux qui sont dedans (on ne voit plus que leurs
   pieds dessous), un décompte, puis quatre flashs. Entre deux flashs on change de pose : les smileys, les gestes, la
   danse, un verre en main, tout compte. Chacun est pris tel qu'il est au moment du flash, et regarde l'objectif.
   La séance est la même pour tout le monde (l'heure commune) : chaque joueur prend les photos de son côté, à partir de
   ce qu'il voit, et ceux qui étaient dans la cabine reçoivent leur bande à l'écran.
   L'écran (#mondePhoto) : le viseur en direct pendant la séance, puis la bande qui se développe. On choisit le fond
   (rideau, rose, ciel, nuit, la gare, néon), le format (bande de quatre, carré 2 × 2, polaroid d'une seule photo) et
   le filtre (couleur, noir et blanc, sépia, pop) : tout se redessine aussitôt, même après coup. Puis on l'enregistre
   en PNG. Le dernier style choisi est gardé pour la prochaine fois.
   Pas de flou nulle part (ni fondu de pose, ni filtre flou) : des aplats et des traits. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = (sel) => document.querySelector(sel);
  const Art = () => window.WorldArt;
  const SIGN = () => window.WorldMaps?.SIGN || "Impact, sans-serif";

  // ---------- La séance (secondes depuis ↑) ----------
  // Quatre flashs, chacun après un décompte 5, 4, 3, 2, 1 (le temps de changer de pose avec les boutons du viseur) ;
  // l'impression ; la bande sort de la fente ; on ressort.
  const SHOTS = [5.2, 10.2, 15.2, 20.2];
  const PRINT = 21;
  const DEVELOP = 2.4;
  const OUT = 22.6;
  const END = 27.6;
  const COUNT = 5;
  const MAX_PEOPLE = 4;

  // ---------- Les fonds ----------
  const rnd = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function cloud(c, x, y, s) {
    c.beginPath();
    c.arc(x, y, 14 * s, 0, TAU);
    c.arc(x + 16 * s, y - 8 * s, 17 * s, 0, TAU);
    c.arc(x + 34 * s, y, 13 * s, 0, TAU);
    c.rect(x, y, 34 * s, 13 * s);
    c.fill();
  }
  const BACKGROUNDS = [
    {
      id: "rideau", label: "Rideau",
      paint(c, w, h) {
        // Le rideau rouge de la cabine : des plis verticaux, clairs et sombres.
        c.fillStyle = "#b3122e";
        c.fillRect(0, 0, w, h);
        const folds = 7;
        for (let i = 0; i < folds; i += 1) {
          const x = (i + 0.5) * w / folds;
          c.fillStyle = "#8a0c22";
          c.beginPath();
          c.moveTo(x - w * 0.02, 0);
          c.quadraticCurveTo(x + w * 0.025, h * 0.5, x - w * 0.015, h);
          c.lineTo(x + w * 0.03, h);
          c.quadraticCurveTo(x + w * 0.06, h * 0.5, x + w * 0.03, 0);
          c.fill();
          c.fillStyle = "rgba(255, 120, 140, .28)";
          c.fillRect(x - w * 0.075, 0, w * 0.018, h);
        }
        c.fillStyle = "rgba(0, 0, 0, .18)";
        c.fillRect(0, 0, w, h * 0.06);
      },
    },
    {
      id: "rose", label: "Rose",
      paint(c, w, h) {
        c.fillStyle = "#ffb3d1";
        c.fillRect(0, 0, w, h);
        const r = rnd(7);
        for (let i = 0; i < 9; i += 1) {
          c.fillStyle = i % 2 ? "rgba(255, 255, 255, .28)" : "rgba(255, 130, 190, .35)";
          c.beginPath();
          c.arc(r() * w, r() * h, (0.06 + r() * 0.12) * w, 0, TAU);
          c.fill();
        }
        // De petits cœurs.
        c.fillStyle = "#ff5fa2";
        for (let i = 0; i < 7; i += 1) {
          const x = r() * w, y = r() * h * 0.7, s = w * (0.012 + r() * 0.01);
          c.beginPath();
          c.moveTo(x, y + s * 1.6);
          c.bezierCurveTo(x - s * 2.4, y, x - s, y - s * 1.6, x, y - s * 0.4);
          c.bezierCurveTo(x + s, y - s * 1.6, x + s * 2.4, y, x, y + s * 1.6);
          c.fill();
        }
      },
    },
    {
      id: "ciel", label: "Ciel",
      paint(c, w, h) {
        c.fillStyle = "#8ec8ff";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#b5dcff";
        c.fillRect(0, h * 0.62, w, h * 0.38);
        c.fillStyle = "#ffe27a";
        c.beginPath();
        c.arc(w * 0.8, h * 0.2, w * 0.09, 0, TAU);
        c.fill();
        c.fillStyle = "#fff";
        cloud(c, w * 0.08, h * 0.22, w / 300);
        cloud(c, w * 0.52, h * 0.42, w / 380);
        cloud(c, w * 0.2, h * 0.6, w / 440);
        // Les collines de Kafville au loin.
        c.fillStyle = "#7fcf7a";
        c.beginPath();
        c.moveTo(0, h);
        c.quadraticCurveTo(w * 0.25, h * 0.7, w * 0.55, h * 0.86);
        c.quadraticCurveTo(w * 0.8, h * 0.72, w, h * 0.82);
        c.lineTo(w, h);
        c.fill();
      },
    },
    {
      id: "nuit", label: "Nuit",
      paint(c, w, h) {
        c.fillStyle = "#211848";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#2d2260";
        c.fillRect(0, h * 0.55, w, h * 0.45);
        const r = rnd(42);
        for (let i = 0; i < 40; i += 1) {
          const s = r() < 0.15 ? 2.4 : 1.2;
          c.fillStyle = r() < 0.3 ? "#ffe9a8" : "#ffffff";
          c.fillRect(r() * w, r() * h * 0.8, s * w / 300, s * w / 300);
        }
        // La lune en croissant.
        c.fillStyle = "#fff4c2";
        c.beginPath();
        c.arc(w * 0.78, h * 0.2, w * 0.08, 0, TAU);
        c.fill();
        c.fillStyle = "#211848";
        c.beginPath();
        c.arc(w * 0.82, h * 0.17, w * 0.07, 0, TAU);
        c.fill();
      },
    },
    {
      id: "gare", label: "La gare",
      paint(c, w, h) {
        // Le décor de la gare elle-même, derrière soi : le bâtiment et son horloge.
        const image = window.WorldMaps?.gare?.img?.scene;
        if (!image || !(image.naturalWidth || image.width)) return BACKGROUNDS[0].paint(c, w, h);
        const k = (image.naturalWidth || image.width) / 1672;
        c.fillStyle = "#a9c4f2";
        c.fillRect(0, 0, w, h);
        c.drawImage(image, 400 * k, 160 * k, 520 * k, 520 * k, 0, 0, w, h);
      },
    },
    {
      id: "neon", label: "Néon",
      paint(c, w, h) {
        c.fillStyle = "#170c2c";
        c.fillRect(0, 0, w, h);
        c.lineCap = "round";
        c.lineJoin = "round";
        const tube = (color, width, draw) => {
          c.strokeStyle = color;
          c.lineWidth = width;
          c.beginPath();
          draw();
          c.stroke();
        };
        // Un trait large et sombre, puis le tube clair dedans : la lumière sans flou.
        for (const [color, lw] of [["rgba(255, 95, 180, .35)", w * 0.04], ["#ff8ad0", w * 0.012]]) {
          tube(color, lw, () => c.rect(w * 0.08, h * 0.08, w * 0.84, h * 0.84));
        }
        for (const [color, lw] of [["rgba(98, 217, 255, .35)", w * 0.035], ["#9eeaff", w * 0.01]]) {
          tube(color, lw, () => {
            c.moveTo(w * 0.16, h * 0.3);
            for (let i = 1; i <= 6; i += 1) c.lineTo(w * (0.16 + i * 0.113), h * (i % 2 ? 0.2 : 0.3));
          });
        }
        c.font = `${Math.round(w * 0.09)}px ${SIGN()}`;
        c.textAlign = "center";
        c.fillStyle = "rgba(255, 226, 122, .35)";
        c.fillText("KAFVILLE", w * 0.5 + 2, h * 0.17 + 2);
        c.fillStyle = "#ffe27a";
        c.fillText("KAFVILLE", w * 0.5, h * 0.17);
      },
    },
  ];
  const FORMATS = [
    { id: "bande", label: "Bande" },
    { id: "carre", label: "Carré" },
    { id: "polaroid", label: "Polaroid" },
  ];
  const FILTERS = [
    { id: "couleur", label: "Couleur" },
    { id: "nb", label: "Noir & blanc" },
    { id: "sepia", label: "Sépia" },
    { id: "pop", label: "Pop" },
  ];

  // Le style choisi : gardé pour la prochaine séance.
  const STYLE_KEY = "kafmonde-photomaton";
  const style = { bg: "rideau", format: "bande", filter: "couleur", pick: 3 };
  try { Object.assign(style, JSON.parse(localStorage.getItem(STYLE_KEY) || "{}")); } catch {}
  const saveStyle = () => { try { localStorage.setItem(STYLE_KEY, JSON.stringify(style)); } catch {} };
  const bgOf = (id) => BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];

  // ---------- Les gens dans la photo ----------

  // Ce qu'on garde de quelqu'un au moment du flash (le perso, sa pose, son smiley, son geste, son verre).
  function snap(person) {
    return {
      id: person.id, name: "", player: person.player, tier: person.tier || 0,
      look: { ...person.look },
      body: { ...person.body },
      anim: { ...person.anim },
      emote: person.emote ? { ...person.emote } : null,
      gesture: person.gesture ? { ...person.gesture } : null,
      drink: person.drink ? { ...person.drink } : null,
    };
  }
  // Tout le monde regarde l'objectif : de face (un peu de trois quarts), les yeux droit devant, debout dans la cabine.
  function pose(p) {
    const turn = clamp(p.anim?.turn ?? 0, -1, 1) * 0.3;
    return {
      ...p, name: "", vanish: 0, appear: 0, bubbles: [], isMe: false, windLean: 0,
      body: { ...p.body, x: 0, y: 0, vx: 0, vy: 0, ground: {}, aisle: false, hop: false, sit: false, climb: false, swim: false, sliding: false, d: turn >= 0 ? 1 : -1 },
      anim: { ...p.anim, turn, gazeX: 0, gazeY: 0, walk: 0 },
    };
  }
  // Les gens dans une case (w × h) : côte à côte de gauche à droite, à la même échelle, les pieds en bas.
  function drawPeople(c, w, h, people, now) {
    const art = Art();
    if (!art || !people.length) return;
    const list = people.slice().sort((a, b) => a.body.x - b.body.x).slice(0, MAX_PEOPLE).map(pose);
    const tops = list.map((p) => art.topOf(p) || 70);
    const top = Math.max(...tops);
    const n = list.length;
    // Cadré comme une vraie cabine : grand dans la photo, les pieds tout en bas.
    const s = Math.min(h * 0.9 / top, w * 0.98 / (n * top * 0.6));
    list.forEach((p, i) => {
      c.save();
      c.translate(w * (i + 0.5) / n, h * 1.01);
      c.scale(s, s);
      try { art.drawCharacter(c, p, 0, 0, now); } catch {}
      c.restore();
    });
  }
  // Une photo de la séance : le fond, les gens, un léger éclat du flash au centre, et le filtre.
  function drawShot(c, x, y, w, h, shot, bg, filter) {
    const cell = document.createElement("canvas");
    cell.width = Math.round(w);
    cell.height = Math.round(h);
    const g = cell.getContext("2d");
    bgOf(bg).paint(g, cell.width, cell.height);
    if (shot) drawPeople(g, cell.width, cell.height, shot.people, shot.now);
    // Le flash : le centre un peu plus clair, les coins un peu plus sombres (comme une vraie cabine).
    const flash = g.createRadialGradient(cell.width * 0.5, cell.height * 0.42, 0, cell.width * 0.5, cell.height * 0.5, cell.width * 0.75);
    flash.addColorStop(0, "rgba(255, 255, 255, .12)");
    flash.addColorStop(0.6, "rgba(255, 255, 255, 0)");
    flash.addColorStop(1, "rgba(20, 0, 20, .28)");
    g.fillStyle = flash;
    g.fillRect(0, 0, cell.width, cell.height);
    applyFilter(g, cell.width, cell.height, filter);
    c.drawImage(cell, x, y, w, h);
  }
  function applyFilter(g, w, h, filter) {
    if (filter === "couleur") return;
    let data;
    try { data = g.getImageData(0, 0, w, h); } catch { return; }
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gr = d[i + 1], b = d[i + 2];
      const l = 0.3 * r + 0.59 * gr + 0.11 * b;
      if (filter === "nb") {
        const v = clamp((l - 128) * 1.18 + 128, 0, 255);
        d[i] = d[i + 1] = d[i + 2] = v;
      } else if (filter === "sepia") {
        d[i] = clamp(l * 1.07 + 38, 0, 255);
        d[i + 1] = clamp(l * 0.95 + 14, 0, 255);
        d[i + 2] = clamp(l * 0.72 - 6, 0, 255);
      } else if (filter === "pop") {
        // Plus saturé, plus contrasté, en quelques aplats.
        const sat = 1.6;
        let nr = l + (r - l) * sat, ng = l + (gr - l) * sat, nb = l + (b - l) * sat;
        nr = (nr - 128) * 1.12 + 128; ng = (ng - 128) * 1.12 + 128; nb = (nb - 128) * 1.12 + 128;
        const step = 48;
        d[i] = clamp(Math.round(nr / step) * step, 0, 255);
        d[i + 1] = clamp(Math.round(ng / step) * step, 0, 255);
        d[i + 2] = clamp(Math.round(nb / step) * step, 0, 255);
      }
    }
    g.putImageData(data, 0, 0);
  }

  // ---------- Le tirage ----------

  const pad = (n) => String(n).padStart(2, "0");
  // La date et l'heure de Paris, comme l'horloge de la gare.
  function stamp(ms) {
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
      return { date: `${parts.day}.${parts.month}.${parts.year}`, time: `${parts.hour}h${parts.minute}`, file: `${parts.year}-${parts.month}-${parts.day}-${parts.hour}h${parts.minute}` };
    } catch {
      const d = new Date(ms);
      return { date: `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`, time: `${pad(d.getHours())}h${pad(d.getMinutes())}`, file: "photo" };
    }
  }
  function paper(c, w, h) {
    c.fillStyle = "#fbf7ef";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(60, 30, 40, .12)";
    c.lineWidth = 2;
    c.strokeRect(1, 1, w - 2, h - 2);
  }
  function caption(c, x, y, text, size, color = "#5b4650") {
    c.font = `${size}px ${SIGN()}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  // La bande entière, au style demandé (fond, format, filtre, et la photo choisie pour le polaroid).
  function render(session, s = style) {
    const shots = session?.shots || [];
    const when = stamp(session?.wall || Date.now());
    const canvas = document.createElement("canvas");
    const c = canvas.getContext("2d");
    if (s.format === "carre") {
      const cell = 300, gap = 14, m = 26, foot = 92;
      canvas.width = m * 2 + cell * 2 + gap;
      canvas.height = m + cell * 2 + gap + foot;
      paper(c, canvas.width, canvas.height);
      for (let i = 0; i < 4; i += 1) drawShot(c, m + (i % 2) * (cell + gap), m + Math.floor(i / 2) * (cell + gap), cell, cell, shots[i], s.bg, s.filter);
      caption(c, canvas.width / 2, canvas.height - foot / 2 - 10, "GARE KAFVILLE", 30, "#c2185b");
      caption(c, canvas.width / 2, canvas.height - foot / 2 + 20, `${when.date} · ${when.time}`, 18);
    } else if (s.format === "polaroid") {
      const cell = 540, m = 30, foot = 150;
      canvas.width = m * 2 + cell;
      canvas.height = m + cell + foot;
      paper(c, canvas.width, canvas.height);
      const i = clamp(s.pick | 0, 0, 3);
      drawShot(c, m, m, cell, cell, shots[i] || shots[shots.length - 1], s.bg, s.filter);
      caption(c, canvas.width / 2, m + cell + foot * 0.42, "Souvenir de la Gare Kafville", 34, "#3d2b35");
      caption(c, canvas.width / 2, m + cell + foot * 0.72, `${when.date} · ${when.time}`, 20);
    } else {
      const cell = 300, gap = 14, m = 24, foot = 100;
      canvas.width = m * 2 + cell;
      canvas.height = m + (cell + gap) * 4 - gap + foot;
      paper(c, canvas.width, canvas.height);
      for (let i = 0; i < 4; i += 1) drawShot(c, m, m + i * (cell + gap), cell, cell, shots[i], s.bg, s.filter);
      caption(c, canvas.width / 2, canvas.height - foot / 2 - 12, "GARE KAFVILLE", 32, "#c2185b");
      caption(c, canvas.width / 2, canvas.height - foot / 2 + 20, `${when.date} · ${when.time}`, 18);
    }
    return canvas;
  }

  // ---------- L'écran ----------

  let ui = null;
  let current = null;       // la séance affichée
  let printed = null;       // le tirage au style du moment (redessiné quand le style change)
  let printedKey = "";
  function build() {
    if (ui) return ui;
    const panel = $("#mondePhoto");
    if (!panel) return null;
    ui = {
      panel,
      view: $("#mondePhotoCanvas"),
      step: $("#mondePhotoStep"),
      tip: $("#mondePhotoTip"),
      save: $("#mondePhotoSave"),
      pickRow: $("#mondePhotoPickRow"),
      poses: $("#mondePhotoPoses"),
      opts: $("#mondePhotoOpts"),
      dances: [],
    };
    buildPoses();
    const chips = (holder, list, key, thumb) => {
      const box = $(holder);
      box.replaceChildren();
      for (const item of list) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "monde-photo-chip";
        button.dataset.value = item.id;
        if (thumb) {
          const swatch = document.createElement("canvas");
          swatch.width = 72;
          swatch.height = 72;
          item.paint(swatch.getContext("2d"), 72, 72);
          button.append(swatch);
          button.classList.add("is-swatch");
          button.title = item.label;
          button.setAttribute("aria-label", item.label);
        } else button.textContent = item.label;
        button.addEventListener("click", () => {
          style[key] = item.id;
          saveStyle();
          sync();
        });
        box.append(button);
      }
    };
    chips("#mondePhotoBg", BACKGROUNDS, "bg", true);
    chips("#mondePhotoFormat", FORMATS, "format");
    chips("#mondePhotoFilter", FILTERS, "filter");
    const pick = $("#mondePhotoPick");
    pick.replaceChildren();
    for (let i = 0; i < 4; i += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "monde-photo-chip";
      button.dataset.value = String(i);
      button.textContent = String(i + 1);
      button.setAttribute("aria-label", `Photo ${i + 1}`);
      button.addEventListener("click", () => { style.pick = i; saveStyle(); sync(); });
      pick.append(button);
    }
    $("#mondePhotoClose").addEventListener("click", close);
    ui.save.addEventListener("click", download);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !panel.hidden) close(); });
    return ui;
  }
  // Les poses, à côté du viseur pendant la séance : un clic, et on est déjà prêt pour le flash suivant.
  function poseButton(holder, label, content, act) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monde-photo-pose";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.append(...content);
    button.addEventListener("click", act);
    holder.append(button);
    return button;
  }
  function buildPoses() {
    const Poses = window.WorldPoses;
    if (!ui.poses || !Poses) return;
    const emotes = $("#mondePhotoEmotes");
    const gestes = $("#mondePhotoGestes");
    const dances = $("#mondePhotoDances");
    emotes.replaceChildren();
    gestes.replaceChildren();
    dances.replaceChildren();
    (Art()?.EMOTES || []).forEach((item, index) => {
      const icon = document.createElement("canvas");
      icon.width = 56;
      icon.height = 56;
      Art().drawEmoteIcon(icon.getContext("2d"), index, 28, 28, 23);
      poseButton(emotes, item.label, [icon], () => Poses.emote(index));
    });
    (window.WorldGestes?.LIST || []).forEach((item, index) => {
      const emoji = document.createElement("span");
      emoji.textContent = item.short;
      const tag = document.createElement("small");
      tag.textContent = item.tag;
      poseButton(gestes, item.label, [emoji, tag], () => Poses.gesture(index));
    });
    const ICONS = ["✨", "🤖", "🪩", "⚡"];
    ui.dances = (window.WorldPersos?.DANCES || []).map((item, index) => {
      const emoji = document.createElement("span");
      emoji.textContent = ICONS[index] || "♪";
      const tag = document.createElement("small");
      tag.textContent = item.short;
      return poseButton(dances, index ? `Danser : ${item.label.toLowerCase()}` : "Danser à sa façon", [emoji, tag], () => { Poses.dance(index); markDances(); });
    });
    const stop = document.createElement("span");
    stop.textContent = "✋";
    const stopTag = document.createElement("small");
    stopTag.textContent = "Stop";
    ui.stop = poseButton(dances, "Arrêter de danser", [stop, stopTag], () => { Poses.stop(); markDances(); });
    markDances();
  }
  function markDances() {
    const Poses = window.WorldPoses;
    if (!ui?.dances || !Poses) return;
    const dancing = Poses.dancing();
    const kind = Poses.danceStyle();
    ui.dances.forEach((button, index) => button.setAttribute("aria-pressed", String(dancing && kind === index)));
    if (ui.stop) ui.stop.disabled = !dancing;
  }
  // Pendant la séance, les poses ; le tirage sorti, le fond, le format et le filtre.
  function showPoses(live) {
    if (!ui?.poses) return;
    if (ui.poses.hidden === !live) return;
    ui.poses.hidden = !live;
    ui.opts.hidden = live;
    ui.panel.classList.toggle("is-live", live);
  }
  function sync() {
    if (!ui) return;
    for (const [holder, key] of [["#mondePhotoBg", "bg"], ["#mondePhotoFormat", "format"], ["#mondePhotoFilter", "filter"], ["#mondePhotoPick", "pick"]]) {
      $(holder).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === String(style[key]))));
    }
    ui.pickRow.hidden = style.format !== "polaroid";
    printedKey = "";
    // La séance finie, plus personne ne redessine l'écran : on refait le tirage tout de suite.
    if (current?.printed && !ui.panel.hidden) drawPrint(current, PRINT + DEVELOP + 1);
  }
  function open(session) {
    if (!build()) return;
    current = session;
    printed = null;
    printedKey = "";
    ui.panel.hidden = false;
    sync();
    // Le sac, le bar ou le rayon ouverts se referment : un seul panneau à droite.
    for (const id of ["#mondeBar", "#mondeBag", "#mondeShelf"]) { const p = $(id); if (p) p.hidden = true; }
  }
  function close() {
    if (ui) ui.panel.hidden = true;
  }
  function download() {
    if (!current?.printed) return;
    const canvas = render(current);
    const name = `photomaton-gare-kafville-${stamp(current.wall).file}.png`;
    const done = (url, revoke) => {
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      if (revoke) setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    if (canvas.toBlob) canvas.toBlob((blob) => (blob ? done(URL.createObjectURL(blob), true) : done(canvas.toDataURL("image/png"))), "image/png");
    else done(canvas.toDataURL("image/png"));
    ui.tip.textContent = "Enregistrée. Encore une ? Ressors, puis ↑ devant la cabine.";
  }

  // Le viseur : le fond choisi et ceux qui sont dans la cabine, en direct ; le décompte en gros, le flash en blanc.
  function viewSize(w, h) {
    if (ui.view.width !== w) ui.view.width = w;
    if (ui.view.height !== h) ui.view.height = h;
  }
  function drawLive(session, age, inside) {
    viewSize(720, 720);
    const c = ui.view.getContext("2d");
    const w = ui.view.width, h = ui.view.height;
    const k = Math.round(w * 0.06);
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#120b1e";
    c.fillRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(k, k, w - k * 2, h - k * 2);
    c.clip();
    c.translate(k, k);
    bgOf(style.bg).paint(c, w - k * 2, h - k * 2);
    drawPeople(c, w - k * 2, h - k * 2, inside, performance.now());
    c.restore();
    // Les coins du viseur.
    c.strokeStyle = "#ffffff";
    c.lineWidth = Math.max(3, w * 0.008);
    const L = w * 0.07, m = k * 1.4;
    for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
      c.beginPath();
      c.moveTo(x, y + dy * L);
      c.lineTo(x, y);
      c.lineTo(x + dx * L, y);
      c.stroke();
    }
    // Le point rouge qui enregistre, et le numéro de la photo.
    const n = SHOTS.filter((s) => age >= s).length;
    c.fillStyle = Math.floor(age * 2) % 2 ? "#ff3b5c" : "#7a1d2e";
    c.beginPath();
    c.arc(m + w * 0.03, m + w * 0.12, w * 0.016, 0, TAU);
    c.fill();
    c.font = `${Math.round(w * 0.045)}px ${SIGN()}`;
    c.textAlign = "right";
    c.textBaseline = "top";
    c.fillStyle = "#ffffff";
    c.fillText(`${Math.min(4, n + 1)} / 4`, w - m - w * 0.02, m + w * 0.09);
    if (!inside.length) {
      c.font = `${Math.round(w * 0.05)}px ${SIGN()}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("Personne dans la cabine", w / 2, h / 2);
    }
    // Le décompte avant chaque flash.
    const next = SHOTS.find((s) => s > age);
    if (next !== undefined && next - age <= COUNT && age < PRINT) {
      const left = Math.ceil(next - age);
      const f = 1 - ((next - age) % 1);
      c.font = `${Math.round(w * (0.22 + f * 0.06))}px ${SIGN()}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineWidth = w * 0.018;
      c.strokeStyle = "rgba(20, 8, 30, .85)";
      c.strokeText(String(left), w / 2, h * 0.42);
      c.fillStyle = "#ffe27a";
      c.fillText(String(left), w / 2, h * 0.42);
    }
    // Le flash : tout l'écran blanc, qui s'éteint vite.
    for (const s of SHOTS) {
      const f = age - s;
      if (f >= 0 && f < 0.45) {
        c.fillStyle = `rgba(255, 255, 255, ${1 - f / 0.45})`;
        c.fillRect(0, 0, w, h);
      }
    }
  }
  // Le tirage, posé au milieu de l'écran ; il se développe en sortant (du blanc laiteux à ses vraies couleurs).
  function drawPrint(session, age) {
    const key = `${style.bg}|${style.format}|${style.filter}|${style.pick}`;
    if (!printed || key !== printedKey) {
      printed = render(session);
      printedKey = key;
    }
    // L'écran prend la forme du tirage (une bande est haute), avec une marge autour.
    viewSize(720, Math.round(clamp(720 * (printed.height + 60) / (printed.width + 60), 520, 1500)));
    const c = ui.view.getContext("2d");
    const w = ui.view.width, h = ui.view.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#120b1e";
    c.fillRect(0, 0, w, h);
    const k = Math.min((w * 0.92) / printed.width, (h * 0.95) / printed.height);
    const pw = printed.width * k, ph = printed.height * k;
    const out = clamp((age - PRINT) / 0.8, 0, 1);
    const x = (w - pw) / 2, y = (h - ph) / 2 - (1 - out) * h * 0.25;
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = "rgba(0, 0, 0, .35)";
    c.fillRect(x + 6, y + 8, pw, ph);
    c.drawImage(printed, x, y, pw, ph);
    const dev = clamp((age - PRINT) / DEVELOP, 0, 1);
    if (dev < 1) {
      c.fillStyle = `rgba(236, 228, 214, ${(1 - dev) * 0.92})`;
      c.fillRect(x, y, pw, ph);
    }
    c.restore();
  }

  // ---------- La séance, image par image (maps/gare.js l'appelle à chaque image, et en arrière-plan) ----------

  // at : l'heure commune de l'appui sur ↑. wall : l'heure réelle (la date sur le tirage).
  function start(at) {
    return { at, wall: Date.now(), shots: [], printed: false, seen: false };
  }
  // inside : ceux qui sont dans la cabine maintenant ; me : moi (pour savoir si l'écran s'ouvre chez moi).
  function update(session, t, inside, me) {
    if (!session) return;
    const age = t - session.at;
    // Les flashs : chacun pris dès que son heure est passée (même en retard, l'onglet en arrière-plan).
    for (let i = 0; i < SHOTS.length; i += 1) {
      if (!session.shots[i] && age >= SHOTS[i]) session.shots[i] = { now: performance.now(), people: inside.map(snap) };
    }
    if (age >= PRINT) session.printed = true;
    // Mon écran : il s'ouvre si je suis dans la cabine pendant la séance.
    const mine = me && inside.includes(me);
    if (mine && !session.seen && age < PRINT) {
      session.seen = true;
      open(session);
    }
    if (!ui || ui.panel.hidden || current !== session) return;
    showPoses(age < PRINT);
    if (age < PRINT) {
      drawLive(session, age, inside);
      markDances();
      const next = SHOTS.findIndex((s) => s > age);
      ui.step.textContent = age < SHOTS[0] ? "Souris…" : next < 0 ? "Clic !" : `Photo ${next + 1} sur 4`;
      ui.tip.textContent = age < SHOTS[0]
        ? "Regarde l'objectif. Entre deux flashs, change de pose avec les boutons ci-dessus (ou 1 à 9, 0 pour danser)."
        : "Change de pose ! Un smiley, un geste, une danse : tout compte.";
      ui.save.disabled = true;
    } else {
      drawPrint(session, age);
      const ready = age >= PRINT + DEVELOP;
      ui.step.textContent = ready ? "Tes photos" : "Ça se développe…";
      if (ready && ui.save.disabled) {
        ui.save.disabled = false;
        ui.tip.textContent = "Change le fond, le format ou le filtre : la photo se refait aussitôt.";
      }
    }
  }
  // Je quitte la gare : une séance pas finie s'arrête là ; un tirage déjà sorti reste à l'écran.
  function leave(session) {
    if (ui && current === session && !session?.printed) close();
  }
  // La petite bande dans le décor (celle qui sort de la fente) : le tirage au style par défaut, sans attendre.
  function sceneStrip(session) {
    if (!session) return null;
    if (!session.sceneStrip) session.sceneStrip = render(session, { bg: style.bg, format: "bande", filter: style.filter });
    return session.sceneStrip;
  }

  window.WorldPhotomaton = { SHOTS, PRINT, OUT, END, COUNT, MAX_PEOPLE, start, update, leave, render, sceneStrip, isOpen: () => Boolean(ui && !ui.panel.hidden) };
})();
