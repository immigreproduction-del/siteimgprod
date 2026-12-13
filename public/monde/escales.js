/* Ambiances locales du bureau. L'heure du lieu suffit, aucun tirage réseau. */
(() => {
  "use strict";
  if (!document.documentElement.classList.contains("kafapp")) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const motionReduced = () => window.kafMotionReduced ?? reduced.matches;
  const random = window.Ink.seeded(9571);
  const grains = Array.from({ length: 104 }, () => ({
    x: random() * 1280, y: random() * 720, speed: 0.6 + random() * 0.6, phase: random() * 6.28,
  }));
  const regions = {
    // La Station, les Pistes, le Lac et le trajet dessinent leurs propres flocons.
    sommet: "neige", pistes: "neige",
    erg: "sable", sahara: "sable", toits: "vent", foret: "brume",
    kafville: "pluie", plage: "pluie", gare: "pluie", armaville: "pluie",
  };
  const enabled = document.createElement("input");
  enabled.type = "checkbox";
  enabled.checked = true;
  try { enabled.checked = localStorage.getItem("kafapp-meteo") !== "0"; } catch {}
  enabled.onchange = () => {
    try { localStorage.setItem("kafapp-meteo", enabled.checked ? "1" : "0"); } catch {}
  };
  const row = document.createElement("label");
  row.className = "monde-sound-row";
  row.append("Météo du monde", enabled);
  document.getElementById("mondeSound").append(row);
  let cost = 0;
  let previous = 0;
  const wet = new WeakMap();
  const puddles = new WeakMap();
  const fract = n => n - Math.floor(n);
  function draw(c, map, t, crowd, lite) {
    if (motionReduced()) return;
    const frame = performance.now();
    const delta = frame - previous;
    previous = frame;
    if (delta < 150) cost += (delta - cost) * 0.04;
    if (!enabled.checked) return;
    const winter = window.WorldFete?.season?.() === "noel";
    const local = regions[map.id];
    // En décembre, noel.js place déjà la neige avec les bons masques par lieu.
    const kind = map.indoor || (winter && (local === "neige" || local === "pluie")) ? null : local;
    // Fenêtre météo calculée sur l'horloge serveur partagée : aucun message ni tirage réseau.
    const slot = Math.floor(t / 240);
    const age = ((t % 240) + 240) % 240;
    const strength = Math.max(0, Math.min(1, age / 12, (100 - age) / 12));
    const gust = 0.5 + 0.5 * Math.sin(t * 0.21 + (slot % 7));
    c.save();
    const active = kind && strength && (slot + kind.length) % 3 !== 0;
    if (active) {
      const rain = kind === "pluie";
      const snow = kind === "neige";
      const fog = kind === "brume";
      const sand = kind === "sable";
      const wind = kind === "vent";
      const count = lite || cost > 25 ? 30 : 82;
      c.globalAlpha = strength * (fog ? 0.065 : wind ? 0.24 + gust * 0.2 : 0.48);
      c.fillStyle = sand ? "#ffcd76" : "#dfedff";
      c.strokeStyle = rain ? "#bcdafa" : sand ? "#ffe0a6" : wind ? "#e4f0ff" : "#fff";
      c.lineWidth = wind ? 1.2 : 1.4;
      c.beginPath();
      for (let i = 0; i < (fog ? 9 : count); i++) {
        const p = grains[i];
        const speed = rain ? 530 : snow ? 50 : 2;
        const x = (p.x + t * (fog ? 12 : sand ? 240 : wind ? 300 + gust * 230 : 90) * p.speed) % 1400 - 60;
        const y = (p.y + t * speed * p.speed) % 740 - 10;
        if (fog) {
          const layer = i % 3;
          c.moveTo(x + 150 + layer * 50, 408 + y * 0.22 + layer * 52);
          c.ellipse(x, 408 + y * 0.22 + layer * 52, 150 + layer * 50, 18 + layer * 3, 0, 0, 6.29);
        } else if (snow) {
          const drift = x + (10 + gust * 20) * Math.sin(t * 0.8 + p.phase);
          c.moveTo(drift + 2, y);
          c.arc(drift, y, (1.3 + strength * 1.6) * p.speed, 0, 6.29);
        } else if (rain) {
          c.moveTo(x, y);
          c.lineTo(x + 2, y + 10 * p.speed);
        } else if (wind) {
          c.moveTo(x, y);
          c.quadraticCurveTo(x + 12 * gust, y - 3, x + 24 * gust, y);
        } else if (i % 4 === 0) {
          const h = y + 8 * Math.sin(t * 2 + p.phase);
          c.moveTo(x, h);
          c.quadraticCurveTo(x + 13, h - 4, x + 30, h);
        }
      }
      if (snow || fog) c.fill();
      else c.stroke();
      if (wind && map.id === "toits") {
        // Quelques palmes s'ébouriffent au-dessus du panneau ON AIR pendant les rafales.
        const crowns = [[895, 262], [913, 278], [1068, 265]];
        const leaves = lite || cost > 25 ? 4 : 9;
        c.fillStyle = "#83a96b";
        for (let i = 0; i < leaves; i++) {
          const p = grains[80 + i], phase = fract(t * 0.28 + p.phase);
          const crown = crowns[i % crowns.length];
          const x = crown[0] + phase * (44 + gust * 58);
          const y = crown[1] + Math.sin(t * 1.7 + p.phase) * (4 + gust * 5) + phase * 25;
          c.globalAlpha = strength * (1 - phase * 0.55) * 0.72;
          c.save(); c.translate(x, y); c.rotate(0.35 + gust * 0.7 + p.phase);
          c.beginPath(); c.ellipse(0, 0, 4.5, 1.8, 0, 0, Math.PI * 2); c.fill(); c.restore();
        }
      }
      if (rain) {
        let floor = puddles.get(map);
        if (floor === undefined) {
          floor = map.surfaces?.find(s => s.solid && s.x2 - s.x1 > 500 && s.y1 === s.y2) || null;
          puddles.set(map, floor);
        }
        if (floor) for (let i = 0; i < 12; i++) {
          const p = grains[i];
          const phase = fract(t * 1.7 + p.phase);
          c.globalAlpha = strength * (1 - phase) * 0.42;
          c.beginPath();
          c.ellipse(floor.x1 + p.x / 1280 * (floor.x2 - floor.x1), floor.y1, 2 + 9 * phase, 1 + 2 * phase, 0, 0, 6.29);
          c.stroke();
        }
        if (floor) {
          // De fins éclats froids et chauds étirent les lumières sur le sol mouillé.
          c.lineWidth = 1.5;
          for (let i = 0; i < 10; i++) {
            const p = grains[20 + i], x = floor.x1 + p.x / 1280 * (floor.x2 - floor.x1);
            const glint = fract(t * 0.37 + p.phase);
            c.globalAlpha = strength * (1 - glint) * 0.22;
            c.strokeStyle = i % 3 ? "#b8dfff" : "#ffd98a";
            c.beginPath(); c.moveTo(x, floor.y1 - 1 - i % 3); c.lineTo(x + 5 + glint * 8, floor.y1 - 1 - i % 3); c.stroke();
          }
        }
        // L'orage reste au large : double éclair bref, partagé par l'horloge, sans flash plein écran.
        if (map.id === "plage" && age >= 46 && age < 47) {
          const storm = age - 46;
          const flash = storm < 0.12 ? 0.82 : storm > 0.2 && storm < 0.34 ? 0.56 : 0;
          if (flash) {
            c.globalAlpha = flash * strength;
            c.strokeStyle = "#dcecff"; c.lineWidth = 2.5;
            c.beginPath(); c.moveTo(1070, 116); c.lineTo(1058, 142); c.lineTo(1074, 140);
            c.lineTo(1048, 180); c.lineTo(1061, 154); c.lineTo(1046, 156); c.lineTo(1070, 116); c.stroke();
            c.globalAlpha = flash * strength * 0.14; c.fillStyle = "#a9c8ed";
            c.beginPath(); c.ellipse(1060, 119, 86, 13, 0, Math.PI, Math.PI * 2); c.fill();
          }
        }
      }
      // Une étoile filante rare, aux heures nocturnes UTC communes à tous les visiteurs.
      const utcHour = window.WorldSky?.state?.().hour ?? ((Math.floor(t / 3600) % 24) + 24) % 24;
      const night = utcHour >= 20 || utcHour < 5;
      if (map.id === "plage" && night && !lite && cost <= 25) {
        const meteorPhase = fract((t + 37) / 193);
        if (meteorPhase < 0.035) {
          const q = meteorPhase / 0.035;
          const x = 1190 - q * 380, y = 82 + q * 125;
          c.globalAlpha = strength * Math.sin(q * Math.PI) * 0.8;
          c.strokeStyle = "#fff7d5"; c.lineWidth = 2;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - 36, y - 12); c.stroke();
        }
      }
    }
    for (const person of crowd) {
      const b = person.body;
      if (!b || person.vanish) continue;
      if (b.swim) wet.set(person, t);
      const since = t - (wet.get(person) ?? -10);
      if (!b.swim && since >= 0 && since < 0.7) {
        c.fillStyle = "#9ce5ff";
        c.globalAlpha = 1 - since / 0.7;
        for (let i = 0; i < 6; i++) {
          const dx = (i % 2 ? -1 : 1) * (12 + since * (20 + i * 7));
          c.fillRect(b.x + dx, b.y - 27 - i * 3 + since * since * 90, 2, 4);
        }
      }
      // Sous la pluie, un pas pressé fait éclater une ride au sol, calée sur l'horloge commune.
      if (active && kind === "pluie" && strength > 0.2 && b.ground && !b.swim && Math.abs(b.vx || 0) > 38) {
        const phase = fract(t * 1.65 + b.x * 0.071);
        c.globalAlpha = strength * (1 - phase) * 0.5;
        c.strokeStyle = "#d8f3ff"; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(b.x, b.ground.y ?? b.y, 3 + phase * 12, 1 + phase * 2.5, 0, 0, Math.PI * 2); c.stroke();
      }
      if (!b.ground || b.dance || b.swim) continue;
      const phase = (t + b.x * 0.013) % 5;
      if (phase > 1.3) continue;
      if (kind === "sable") {
        c.fillStyle = "#8bdeff";
        c.globalAlpha = Math.sin(phase * 2.4);
        c.beginPath();
        c.ellipse(b.x - b.d * 17, b.y - 34 + phase * 14, 2, 3, 0, 0, 6.29);
        c.fill();
      }
    }
    c.restore();
  }

  let passage;
  function passageKind(from, to, exit) {
    const pair = [from, to];
    if (pair.includes("coffre")) return "vault";
    if (pair.includes("egouts") || pair.includes("oubliettes")) return "sewer";
    if (pair.includes("studio")) return "studio";
    if (pair.includes("erg") || pair.includes("sahara")) return "sand";
    if (["sommet", "station", "pistes", "piste", "telesiege", "chalet", "lac"].some(id => pair.includes(id))) return "snow";
    if (exit.door || window.WorldMaps?.[to]?.indoor || window.WorldMaps?.[from]?.indoor) return "door";
    return exit.side ? "street" : "door";
  }
  function depart(map, exit) {
    passage = { from: map.id, to: exit.to, side: exit.side, door: exit.door || null, x: exit.door?.x, y: exit.door?.y, kind: passageKind(map.id, exit.to, exit) };
  }
  function curtain(c, world) {
    if (!passage || motionReduced() || world.fade <= 0) return false;
    const { from, to, side } = passage;
    if (world.mapId !== from && world.mapId !== to) return false;
    const w = c.canvas.width, h = c.canvas.height;
    const k = world.fade ** 2 * (3 - 2 * world.fade), cover = 1 - k;
    const leaving = Boolean(world.leaving);
    const transition = passage.kind;
    c.save();
    const px = v => v * w / 1280, py = v => v * h / 720;
    const sx = leaving ? passage.x ?? (side === "left" ? 0 : side === "right" ? 1280 : 640) : world.me.body.x;
    const sy = leaving ? passage.y ?? 360 : world.me.body.y;
    if (transition === "vault") {
      const x = px(sx), y = py(sy), r = Math.hypot(w, h) * k;
      c.fillStyle = "#0e091b";
      c.beginPath(); c.rect(0, 0, w, h); c.moveTo(x + r, y); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
      c.fill("evenodd");
      c.strokeStyle = `rgba(255,207,99,${cover})`; c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); c.stroke();
      // Les crans du mécanisme tournent avec l'ouverture du coffre.
      c.save(); c.translate(x, y); c.rotate((leaving ? 1 : -1) * k * Math.PI * 0.65);
      c.strokeStyle = `rgba(255,207,99,${cover * 0.8})`; c.lineWidth = 2;
      for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(r * 0.9, 0); c.lineTo(r, 0); c.stroke(); }
      c.restore();
    } else if (transition === "sewer") {
      c.fillStyle = "#090914";
      const y = h * cover;
      c.fillRect(0, 0, w, y);
      c.fillStyle = `rgba(35,25,48,${cover * 0.8})`;
      c.fillRect(0, Math.max(0, y - h * 0.12), w, h * 0.12);
      if (cover > 0.12) {
        c.globalAlpha = cover * 0.7; c.fillStyle = "#b4d7ce";
        for (let i = 0; i < 9; i++) {
          const x = (i * 163 + 71) % w, yy = (y + (i % 3) * h / 30) % h;
          c.beginPath(); c.arc(x, yy, 1.5 + (i % 3), 0, Math.PI * 2); c.fill();
        }
      }
    } else if (transition === "studio") {
      const bars = 18, barW = w / bars;
      c.fillStyle = "#100b20"; c.globalAlpha = cover * 0.9;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < bars; i++) {
        const wave = 0.5 + 0.5 * Math.sin(i * 1.7 + (leaving ? 1 - k : k) * Math.PI * 5);
        const bh = h * cover * (0.12 + 0.64 * wave);
        c.fillStyle = `hsl(${(i * 22 + 270) % 360} 88% 67%)`;
        c.globalAlpha = cover * 0.72;
        c.fillRect(i * barW, h - bh, Math.max(1, barW - 3), bh);
      }
    } else if (transition === "sand") {
      const edge = w * cover;
      c.fillStyle = "#8f5b2c";
      c.fillRect(0, 0, edge, h);
      c.globalAlpha = cover * 0.55; c.fillStyle = "#ffd18a";
      for (let i = 0; i < 20; i++) {
        const y = (i * 43 + tmod(world.map.t, 140)) % h;
        c.fillRect(edge - 18 + Math.sin(i * 7) * 12, y, 14 + i % 9, 2);
      }
    } else if (transition === "snow") {
      c.fillStyle = "#17233b";
      if (side === "left" || side === "right") {
        const x = side === "right" ? (leaving ? 0 : w * k) : (leaving ? w * k : 0);
        c.fillRect(x, 0, w * cover, h);
      }
      else c.fillRect(0, 0, w, h * cover);
      c.fillStyle = "#f2f8ff"; c.globalAlpha = cover * 0.8;
      for (let i = 0; i < 24; i++) {
        const p = grains[i], x = (p.x + world.map.t * 160 * p.speed) % w;
        const y = (p.y + world.map.t * 65 * p.speed) % h;
        c.beginPath(); c.arc(x, y, 1 + p.speed * 1.5, 0, Math.PI * 2); c.fill();
      }
    } else if (transition === "door") {
      const x = px(sx), y = py(sy), r = Math.hypot(w, h) * k;
      c.fillStyle = "#100b20";
      c.beginPath(); c.rect(0, 0, w, h); c.moveTo(x + r * 0.72, y); c.ellipse(x, y, Math.max(0, r * 0.72), Math.max(0, r), 0, 0, Math.PI * 2);
      c.fill("evenodd");
      c.strokeStyle = `rgba(255,211,113,${cover * 0.7})`; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, y, Math.max(0, r * 0.72), Math.max(0, r), 0, 0, Math.PI * 2); c.stroke();
    } else if (side) {
      const x = side === "left" ? (leaving ? w * k : 0) : side === "right" ? (leaving ? 0 : w * k) : 0;
      const width = side === "left" || side === "right" ? w * cover : w;
      const y = side === "top" ? (leaving ? h * k : 0) : side === "bottom" ? (leaving ? 0 : h * k) : 0;
      const height = side === "top" || side === "bottom" ? h * cover : h;
      c.fillStyle = "#171024"; c.fillRect(x, y, width, height);
    }
    c.restore();
    return true;
  }
  function tmod(t, n) { return ((t % n) + n) % n; }
  const carnet = document.getElementById("ouvrirCarnet");
  carnet.hidden = false;
  carnet.onclick = () => {
    document.getElementById("mondeMissionsClose").click();
    window.WorldCarnet.open();
  };
  const photo = document.createElement("button");
  photo.type = "button";
  photo.className = "monde-button";
  photo.textContent = "Prendre une photo";
  photo.onclick = () => {
    document.getElementById("mondeMissionsClose").click();
    window.WorldSouvenir.open();
  };
  carnet.after(photo);
  const steps = document.createElement("input");
  steps.type = "checkbox";
  try { steps.checked = localStorage.getItem("kafapp-pas") === "1"; } catch {}
  steps.onchange = () => {
    try { localStorage.setItem("kafapp-pas", steps.checked ? "1" : "0"); } catch {}
  };
  const pas = document.createElement("label");
  pas.className = "monde-sound-row";
  pas.append("Bruits de pas", steps);
  const mute = document.getElementById("mondeSoundMute");
  mute.before(pas);
  const levels = ["Ambiance", "Effets du jeu"].map((label, index) => {
    const input = document.createElement("input");
    input.type = "range";
    input.id = "mixKaf" + index;
    input.value = "100";
    try { input.value = localStorage.getItem(input.id) ?? "100"; } catch {}
    const line = document.createElement("label");
    line.htmlFor = input.id;
    line.className = "monde-sound-row";
    const value = document.createElement("output");
    value.textContent = input.value + " %";
    line.append(label, value);
    input.oninput = () => {
      value.textContent = input.value + " %";
      applyMix();
    };
    input.onchange = () => {
      try { localStorage.setItem(input.id, input.value); } catch {}
    };
    mute.before(line, input);
    return input;
  });
  function applyMix() {
    window.WorldSound.mixStudio(levels[0].value / 100, levels[1].value / 100);
  }
  applyMix();

  // Le titre sert de poignée. Un double-clic remet la fiche à sa place.
  for (const id of ["mondeFriends", "mondeMissions", "mondeBag", "mondeSound", "mondeProfile"]) {
    const panel = document.getElementById(id);
    const grip = panel?.querySelector("h2, h3");
    if (!grip) continue;
    grip.style.cursor = "grab";
    grip.title = "Déplacer · Double-clic pour réinitialiser";
    panel.style.resize = "horizontal";
    panel.style.minWidth = "min(300px, 85vw)";
    panel.style.maxWidth = "min(640px, 94vw)";
    function reset() {
      for (const key of ["left", "top", "right", "width"]) panel.style.removeProperty(key);
    }
    grip.addEventListener("dblclick", reset);
    window.addEventListener("resize", reset);
    let drag;
    grip.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button")) return;
      const rect = panel.getBoundingClientRect();
      drag = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      grip.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    grip.addEventListener("lostpointercapture", () => { drag = null; });
    grip.addEventListener("pointermove", event => {
      if (!drag) return;
      const box = (panel.offsetParent || document.documentElement).getBoundingClientRect();
      const left = Math.max(4, Math.min(box.width - panel.offsetWidth - 4, event.clientX - drag.x - box.left));
      const top = Math.max(4, Math.min(box.height - panel.offsetHeight - 4, event.clientY - drag.y - box.top));
      Object.assign(panel.style, { left: left + "px", top: top + "px", right: "auto" });
    });
  }
  // Spots encrés préparés au premier usage. Quatre voisins suffisent au maximum d'intensité.
  const spots = [];
  function spot(index) {
    if (spots[index]) return spots[index];
    const tile = document.createElement("canvas");
    tile.width = 120; tile.height = 300;
    const c = tile.getContext("2d"), color = "hsl(" + index * 30 + " 94% 67%)";
    const beam = c.createLinearGradient(0, 0, 0, 260);
    beam.addColorStop(0, "transparent"); beam.addColorStop(1, color);
    c.fillStyle = beam; c.globalAlpha = 0.22;
    c.beginPath(); c.moveTo(54, 0); c.lineTo(66, 0);
    c.lineTo(108, 260); c.lineTo(12, 260); c.fill();
    c.globalAlpha = 1;
    c.translate(60, 280); c.scale(1, 0.3);
    const pool = c.createRadialGradient(0, 0, 1, 0, 0, 59);
    pool.addColorStop(0, color); pool.addColorStop(1, "transparent");
    c.fillStyle = pool; c.fillRect(-60, -60, 120, 120);
    spots[index] = tile;
    return tile;
  }
  function ensemble(c, dancers, t, reach, lite) {
    if (dancers.length < 2 || motionReduced()) return;
    const ordered = dancers.slice().sort((a,b) => a.body.x - b.body.x);
    // La chenille ne déplace personne. Trois danseurs voisins qui ont choisi
    // le même pas se passent une vague de gauche à droite.
    for (let first = 0; first < ordered.length;) {
      let end = first + 1;
      while (end < ordered.length) {
        const a = ordered[end-1], b = ordered[end];
        if (b.look?.dn !== a.look?.dn || b.body.x-a.body.x > 95 || Math.abs(b.body.y-a.body.y) > 24) break;
        end++;
      }
      if (end-first >= 3) {
        for (let j = first; j < end; j++) {
          const dancer = ordered[j];
          const pulse = Math.max(0, Math.sin(t*Math.PI*2 - (j-first)*.82));
          if (dancer.anim) dancer.anim.parade = { at:t*1000, lift:pulse*pulse };
          if (j === first) continue;
          const previous = ordered[j-1].body;
          c.save();
          c.strokeStyle = "#ffda78"; c.lineWidth = 2; c.globalAlpha = .45 + pulse*.4;
          c.beginPath(); c.moveTo(previous.x,previous.y-19);
          c.quadraticCurveTo((previous.x+dancer.body.x)*.5,previous.y-5-pulse*29,dancer.body.x,dancer.body.y-19);
          c.stroke(); c.restore();
        }
      }
      first = end;
    }
    const pulse = motionReduced() ? 0 : Math.max(0, Math.cos(t * Math.PI * 4)) ** 6;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0, start = 0; i < ordered.length; i++) {
      const p = ordered[i], b = p.body;
      while (start < i && b.x - ordered[start].body.x >= reach) start++;
      let near = 0, partner;
      for (let j = start; j < ordered.length && near < 4; j++) {
        const q = ordered[j];
        if (q.body.x - b.x >= reach) break;
        if (j === i || Math.abs(q.body.y - b.y) >= 60) continue;
        near++;
        if (j > i && !partner && q.look?.dn === p.look?.dn) partner = q;
      }
      if (!near) continue;
      const pose = window.WorldArt.dancePose(p.look?.dn | 0, t * 1000);
      const depth = p.depthScale || 1;
      const x = b.x + (p.offsetX || 0) + (pose?.dx || 0) * (b.d || 1) * depth;
      const y = b.y + (p.offsetY || 0);
      const size = depth * (26 + near * 5) * (1 + pulse * 0.18);
      const tile = spot((i * 3 + (motionReduced() ? 0 : Math.floor(t) * 2)) % 12);
      c.globalAlpha = 0.34 + near * 0.07 + pulse * 0.22;
      c.drawImage(tile, 0, 260, 120, 40, x-size, y-size/3, size*2, 2*size/3);
      if (lite || cost > 25 || motionReduced()) continue;
      if (near >= 2) {
        c.save(); c.translate(x, y); c.transform(1,0,Math.sin(t + i)*0.14,1,0,0);
        c.drawImage(tile,0,0,120,260,-size,-260*depth,2*size,260*depth); c.restore();
      }
      // Même danse : une étoile passe d'un partenaire à l'autre sur quatre temps.
      if (partner && partner.body.x - b.x > 30) {
        const k = 0.5 - 0.5*Math.cos(t*Math.PI);
        c.save(); c.translate(b.x+(partner.body.x-b.x)*k, y + (partner.body.y-b.y)*k - depth*(65+130*k*(1-k)));
        c.rotate(t*3); c.fillStyle = "#ffda64"; c.globalAlpha = 0.9;
        c.beginPath(); for(let n=0;n<8;n++){ const r=n%2?2:6; c.lineTo(r*Math.cos(n*Math.PI/4),r*Math.sin(n*Math.PI/4)); }
        c.closePath(); c.fill(); c.restore();
      }
    }
    c.restore();
  }
  window.WorldEscales = { ensemble, draw, depart, curtain, steps: () => steps.checked };
})();
