/* Kafmonde — les gestes entre persos : coucou (avec un petit « hey ! »), doigt d'honneur (bip de
   censure), bisou (un cœur qui s'envole vers l'autre), bravo et prout. Lancés depuis le menu des
   smileys, ou depuis la fiche de quelqu'un : le geste lui est adressé et on se tourne vers lui.
   Le serveur les relaie ; ici, ce qu'on voit (la main du doigt d'honneur, les effets) et ce qu'on
   entend (les sons de sound.js). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  // id : la pose (persos.js, art.js) ; tag : le nom court du menu ; sound : le bruitage ; ms : sa durée ;
  // to : la ligne du tchat quand il est adressé.
  const LIST = [
    { id: "wave", label: "Coucou", tag: "Coucou", short: "👋", sound: "hey", ms: 1800, to: "fait coucou à" },
    { id: "finger", label: "Doigt d'honneur", tag: "Doigt", short: "🖕", sound: "bleep", ms: 2400, to: "fait un doigt d'honneur à" },
    { id: "kiss", label: "Bisou", tag: "Bisou", short: "😘", sound: "mwah", ms: 1900, to: "fait un bisou à" },
    { id: "clap", label: "Bravo", tag: "Bravo", short: "👏", sound: "clap", ms: 2000, to: "applaudit" },
    { id: "fart", label: "Prout", tag: "Prout", short: "💨", sound: "prout", ms: 2300, to: "pète au nez de" },
    { id: "check", label: "Tape là", tag: "Check", short: "🖐️", sound: "clap", ms: 1750, to: "propose un check à" },
    { id: "hug", label: "Câlin", tag: "Câlin", short: "🫂", sound: "pop", ms: 2200, to: "envoie un câlin à" },
    // 7. Le salut : la main au front, bien droit.
    { id: "salute", label: "Salut", tag: "Salut", short: "🫡", sound: "pop", ms: 1800, to: "salue" },
  ];
  const easeOutBack = (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Le geste en cours de quelqu'un (son id), ou null.
  const active = (person, now) => (person.gesture && now < person.gesture.until ? LIST[person.gesture.g]?.id || null : null);

  // La main du doigt d'honneur, le poignet en (x, y), le doigt vers ang (0 : vers le bas, π : vers le haut).
  function hand(ctx, x, y, ang, fill, k = 1) {
    const { tint, gloss, edge, oval } = window.WorldPersos.kit;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI - ang); ctx.scale(k, k);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    // Le majeur levé, puis le poing (les autres doigts repliés) et le pouce.
    ctx.beginPath(); ctx.roundRect(-0.95, -8.6, 1.9, 6.4, 0.95); ctx.fillStyle = gloss(ctx, fill, -0.3, -6, 3); ctx.fill(); edge(ctx, fill, 0.9);
    ctx.beginPath(); ctx.roundRect(-2.7, -3.4, 5.4, 4.6, 1.7); ctx.fillStyle = gloss(ctx, fill, -0.8, -2, 4); ctx.fill(); edge(ctx, fill, 0.9);
    ctx.beginPath(); for (const fx of [-1.8, 1.8]) { ctx.moveTo(fx + 0.9, -3.1); ctx.arc(fx, -3.1, 0.9, 0, Math.PI, true); }
    ctx.fillStyle = fill; ctx.fill(); edge(ctx, fill, 0.7);
    oval(ctx, -2.6, -0.6, 1.1, 1.8, 0.5); ctx.fillStyle = tint(fill, -0.06); ctx.fill(); edge(ctx, fill, 0.7);
    ctx.restore();
  }

  // Ce qui accompagne le geste, au-dessus du décor : le grand doigt d'honneur, la bulle « Hey ! », les
  // cœurs du bisou (vers celui à qui il est adressé), les mains qui applaudissent, le nuage du prout.
  // top : le haut de la tête ; to : { x, top, person } de celui à qui c'est adressé.
  function fx(ctx, person, x, y, top, now, to) {
    const id = active(person, now);
    if (!id) return;
    const Art = window.WorldArt, { heart } = Art;
    const g = person.gesture, age = (now - g.at) / 1000, life = (now - g.at) / (g.until - g.at);
    const face = to ? (to.x >= x ? 1 : -1) : person.anim.turn >= 0 ? 1 : -1;
    const fade = clamp((1 - life) / 0.25, 0, 1);
    ctx.save();
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (id === "check" || id === "hug") {
      const together = g.paired && to?.person?.gesture?.to === person.id && active(to.person, now) === id;
      const left = together && String(person.id) < String(to.person.id);
      const travel = Math.min(1, age / 0.48);
      const reach = together ? (to.x - x) / 2 : to ? clamp((to.x - x) / 2, -60, 60) : face * 24;
      const px = x + reach * easeOutBack(travel);
      const py = top - 8 + (together ? (Math.min(top, to.top) - top) * travel : 0) - Math.sin(Math.PI * travel) * 15;
      ctx.globalAlpha = fade;
      ctx.textAlign = "center";
      ctx.font = "22px sans-serif";
      if (!together || left || travel < 1) ctx.fillText(id === "check" ? "🖐️" : "🫂", px, py);
      if (left && travel === 1) {
        ctx.fillStyle = id === "check" ? "#ffd23e" : "#fc79ad";
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6;
          ctx.fillText(id === "check" ? "✦" : "♥", px + Math.cos(a) * life * 36, py + Math.sin(a) * life * 36);
        }
      }
    } else if (id === "finger") {
      // Un grand doigt qui surgit à côté de la tête et tremble de rage (celui de la main est petit de loin).
      const pop = easeOutBack(clamp(age / 0.25, 0, 1));
      const color = Art.COLORS[person.look?.c]?.body || Art.COLORS[0].body;
      ctx.globalAlpha = fade;
      ctx.translate(x + face * 36 + Math.sin(age * 40) * 0.8, top + 22);
      ctx.rotate(0.18 * face);
      ctx.scale(pop, pop);
      hand(ctx, 0, 0, Math.PI, color, 2.6);
    } else if (id === "wave") {
      const pop = easeOutBack(clamp(age / 0.3, 0, 1));
      // À côté de la tête, sous le pseudo.
      ctx.translate(x + face * 38, top + 12 - age * 5); ctx.rotate(-0.12 * face); ctx.scale(pop, pop);
      ctx.globalAlpha = fade;
      ctx.font = `900 15px ${Art.FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 4; ctx.strokeStyle = Art.INK; ctx.strokeText("Hey !", 0, 0);
      ctx.fillStyle = "#ffe14d"; ctx.fillText("Hey !", 0, 0);
    } else if (id === "kiss") {
      // Deux cœurs, l'un après l'autre, de la bouche vers l'autre (ou devant soi).
      for (let k = 0; k < 2; k++) {
        const u = clamp((age - 0.25 - k * 0.35) / 1.1, 0, 1);
        if (u <= 0 || u >= 1) continue;
        const sx = x + face * 10, sy = top + 16, ex = to ? to.x : x + face * 80, ey = to ? to.top + 10 : top - 10;
        const hx = sx + (ex - sx) * u, hy = sy + (ey - sy) * u - Math.sin(u * Math.PI) * 26;
        ctx.globalAlpha = clamp((1 - u) / 0.2, 0, 1);
        heart(ctx, hx, hy, 14 + 7 * Math.sin(u * Math.PI) + Math.sin(age * 14) * 1.2);
        ctx.fillStyle = "#ff4f8b"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = Art.INK; ctx.stroke();
      }
    } else if (id === "clap") {
      // Deux mains qui se tapent à côté de la tête, et des petits traits quand elles se touchent.
      const beat = (age * 3.4) % 1, d = 4 + 7 * Math.abs(Math.cos(beat * Math.PI));
      ctx.globalAlpha = fade;
      ctx.translate(x + face * 36, top + 18);
      ctx.fillStyle = Art.COLORS[person.look?.c]?.body || Art.COLORS[0].body; ctx.strokeStyle = Art.INK;
      for (const side of [-1, 1]) {
        // Le pouce vers l'extérieur, la paume, les doigts vers le haut (penchés l'un vers l'autre).
        ctx.save(); ctx.translate(side * d, 0); ctx.rotate(-side * 0.22);
        ctx.beginPath(); ctx.ellipse(side * 4.6, 1.5, 2, 3.8, side * 0.7, 0, TAU); ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-4, -9, 8, 16, 4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); for (const fx of [-1.4, 1.4]) { ctx.moveTo(fx, -8); ctx.lineTo(fx, -4.5); }
        ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
      }
      if (d < 5.5) {
        ctx.beginPath(); for (const a of [-2.4, -1.57, -0.74]) { ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13 - 3); ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20 - 3); }
        ctx.lineWidth = 2.6; ctx.strokeStyle = "#ffe14d"; ctx.stroke();
      }
      // Quand il est adressé, chaque applaudissement fait aussi scintiller le joueur salué.
      if (to) {
        const pulse = Math.max(0, Math.cos(beat * Math.PI));
        ctx.globalAlpha = fade * pulse;
        ctx.fillStyle = "#ffd23e";
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3 + age * 1.8;
          ctx.fillText("✦", to.x + Math.cos(a) * 16, to.top - 10 + Math.sin(a) * 9);
        }
      }
    } else if (id === "salute" && to) {
      // La main au front s'accompagne d'une petite révérence visuelle vers son destinataire.
      const bow = Math.sin(Math.PI * clamp(age / 0.6, 0, 1));
      ctx.globalAlpha = fade * (0.55 + bow * 0.45);
      ctx.strokeStyle = "#ffd23e";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + face * 18, top + 8);
      ctx.quadraticCurveTo((x + to.x) / 2, Math.min(top, to.top) - 25 - bow * 8, to.x - face * 12, to.top + 5);
      ctx.stroke();
      ctx.fillStyle = "#fff0ae";
      ctx.font = "12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("✦", (x + to.x) / 2, Math.min(top, to.top) - 22 - bow * 8);
    } else if (id === "fart") {
      // Des bouffées verdâtres qui sortent par derrière, enflent et s'en vont, avec des traits qui ondulent.
      const bx = x - face * 14, by = y - 12;
      for (let k = 0; k < 7; k++) {
        const u = clamp((age - k * 0.1) / 1.6, 0, 1);
        if (u <= 0 || u >= 1) continue;
        const px = bx - face * (6 + u * 44 + k * 4), py = by - u * 30 + Math.sin(k * 2.1) * 6, r = 7 + u * 16;
        ctx.globalAlpha = 0.85 * Math.min(1, (1 - u) / 0.45);
        const cloud = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r);
        cloud.addColorStop(0, k % 2 ? "#cddc7e" : "#bccd68"); cloud.addColorStop(1, "rgba(122, 146, 52, 0.55)");
        ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fillStyle = cloud; ctx.fill();
      }
      ctx.globalAlpha = fade;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const sx = bx - face * (18 + k * 12), sy = by - 22 - k * 5 - age * 10;
        ctx.moveTo(sx, sy);
        for (let i = 1; i <= 5; i++) ctx.lineTo(sx + Math.sin(age * 8 + i + k) * 3.2, sy - i * 5);
      }
      ctx.lineWidth = 2.4; ctx.strokeStyle = "#4f6a1c"; ctx.stroke();
    }
    ctx.restore();
  }

  window.WorldGestes = { LIST, active, hand, fx };
})();
