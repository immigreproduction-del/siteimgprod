/* Kafmonde — l'arrosoir et le pommier de Kafville, communs à tout le monde.
   Le pommier ne pousse que si on l'arrose : 32 arrosages pour qu'il soit adulte, un toutes les 2 heures au
   plus et 3 par jour (jour de Paris), pour tout le Kafmonde ensemble. Il n'y a qu'un arrosoir : il attend au
   bord du plancher de la cabane du QG Kommu (forêt) ; ↓ le prend, on le remplit en nageant dans la mare juste
   en dessous, on va arroser le pommier (Kafville, ↓ sur la butte), puis on le rend à sa place (↓ au même
   endroit). Tant qu'on le garde, personne d'autre ne peut le prendre. Tout est décidé par le serveur du jeu
   (tree.js, un seul pour tous les lieux) : ici on envoie les gestes, on reçoit l'état, et on dessine
   l'arrosoir (posé, porté à la main du côté où l'on regarde, qui verse).
   Chaque lieu appelle frame() à chaque image avec ses repères (forêt : la place de l'arrosoir et la mare ;
   Kafville : le pommier). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const FONT = '"Monde Oswald", Impact, sans-serif';
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });
  // Horloge de la page, en secondes (les durées du serveur sont relatives : pas de souci d'heure d'appareil).
  const clock = () => performance.now() / 1000;

  // L'état venu du serveur : { w, need, today, per, ago, wait, by, can: { id, name, full } }, et quand on l'a reçu.
  let tree = null;
  let got = 0;
  let pourStart = -99;    // quand on a vu verser (horloge de la page)
  let toast = null;       // { text, until }
  let was = { down: true };
  let askedAt = -99;

  const state = () => tree;
  // Le pommier vit sur ses arrosages : trois arrosages valent une étape.
  const age = () => (tree ? tree.w / 3 : 0);
  const holds = (person) => Boolean(tree?.can?.id && person?.id === tree.can.id);
  // Secondes depuis le dernier arrosage, et avant le prochain possible.
  const sinceWater = () => (tree && tree.ago !== null ? tree.ago / 1000 + clock() - got : Infinity);
  const waitLeft = () => (tree ? Math.max(0, tree.wait / 1000 - (clock() - got)) : 0);
  const thirsty = () => Boolean(tree && tree.w < tree.need && tree.today < tree.per && waitLeft() <= 0);

  const duration = (seconds) => {
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, "0")}` : ""}`;
  };

  function say(text) { toast = { text, until: clock() + 3.2 }; }

  const WHY = {
    pris: () => `L'arrosoir est à ${tree?.can?.name || "quelqu'un"}.`,
    "pas-a-toi": () => "Ce n'est pas ton arrosoir.",
    plein: () => "Il est déjà plein.",
    vide: () => "Il est vide : va le remplir dans la mare de la forêt.",
    tot: () => `Il vient d'être arrosé : reviens dans ${duration(waitLeft())}.`,
    assez: () => "Le pommier a assez bu pour aujourd'hui.",
    adulte: () => "Le pommier n'a plus soif.",
    lieu: () => "Pas ici.",
    action: () => "Pas ici.",
  };

  // Où en est le pommier, en une ligne (Kafville l'affiche quand on appuie sur ↓ devant lui).
  function status() {
    if (!tree) return "LE POMMIER A BESOIN D'ÊTRE ARROSÉ";
    if (tree.w >= tree.need) return "LE POMMIER EST ADULTE";
    const count = `ARROSAGES ${tree.w}/${tree.need}`;
    if (tree.today >= tree.per) return `${count} · ASSEZ BU POUR AUJOURD'HUI`;
    if (waitLeft() > 0) return `${count} · PROCHAIN DANS ${duration(waitLeft()).toUpperCase()}`;
    if (tree.can?.id) return `${count} · IL A SOIF : ${String(tree.can.name || "QUELQU'UN").toUpperCase()} A L'ARROSOIR`;
    return `${count} · IL A SOIF : L'ARROSOIR EST DANS LA FORÊT`;
  }

  function receive(view, first = false) {
    if (!view || typeof view !== "object") return;
    const before = tree;
    tree = view;
    got = clock();
    // Quelqu'un vient d'arroser (pas l'état reçu en arrivant) : l'eau coule, pour tous ceux qui sont là.
    if (!first && before && view.w > before.w) pourStart = got;
  }

  function refused(why) { say((WHY[why] || WHY.action)()); }

  // ---------- Dessin ----------

  // L'arrosoir, à l'échelle 1 : 24 de large (bec compris, vers la droite), 26 de haut, posé sur (0, 0).
  // level : le niveau d'eau (0 à 1).
  function can(ctx, level = 0, t = 0) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // L'anse, par-dessus.
    ctx.beginPath();
    ctx.moveTo(-6, -16);
    ctx.bezierCurveTo(-7, -27, 6, -27, 5, -16);
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#9fdcff";
    ctx.stroke();
    // Le bec, long et fin, et sa pomme d'arrosoir.
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.lineTo(16, -15);
    ctx.lineWidth = 4.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#4fb3e8";
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(17, -16, 2.6, 3.8, -0.75, 0, TAU);
    ctx.fillStyle = "#4fb3e8";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Le corps, un peu bombé.
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.quadraticCurveTo(-10, -8, -7, 0);
    ctx.lineTo(7, 0);
    ctx.quadraticCurveTo(10, -8, 8, -16);
    ctx.closePath();
    ctx.fillStyle = "#6cc7f5";
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (level > 0) {
      const top = -1 - level * 14;
      ctx.beginPath();
      ctx.moveTo(-11, 1);
      for (let x = -11; x <= 11; x += 3) ctx.lineTo(x, top + Math.sin(t * 6 + x * 0.6) * 0.7);
      ctx.lineTo(11, 1);
      ctx.closePath();
      ctx.fillStyle = "#2a8fdc";
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.fillRect(-6, -14, 2, 11);
    ctx.fillStyle = "rgba(20, 70, 140, .3)";
    ctx.fillRect(3.5, -16, 6, 17);
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Le bord du haut.
    ctx.beginPath();
    ctx.ellipse(0, -16, 8, 2.2, 0, 0, TAU);
    ctx.fillStyle = level > 0 ? "#2a8fdc" : "#2f6c99";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Porté : l'anse dans la main, du côté où le personnage regarde (le bec devant lui). En versant, il penche
  // le bec vers le bas et l'eau tombe en pluie fine.
  const HELD = 0.8;
  function drawHeld(ctx, person, x, y, now) {
    if (!holds(person)) return;
    const t = now / 1000;
    const body = person.body;
    const side = (person.anim?.turn ?? body.d) >= 0 ? 1 : -1;
    const tall = window.WorldPersos?.height(person) || 50;
    const pouring = clock() - pourStart < 2.4;
    const walk = body.ground ? Math.sin((person.anim?.walk || 0) * 2) * Math.min(1, Math.abs(body.vx) / 250) * 0.08 : 0;
    const tilt = pouring ? 0.85 : walk;
    // La main : celle que le perso vient de dessiner (persos.js, en pixels de la toile, ramenée ici), sinon
    // au flanc, à mi-hauteur (l'œuf).
    let hx = x + side * (tall * 0.36 + 3);
    let hy = y - tall * 0.42;
    const grip = person.anim?.hand;
    if (grip && grip.at === now) {
      const m = ctx.getTransform().invertSelf();
      [hx, hy] = [m.a * grip.x + m.c * grip.y + m.e, m.b * grip.x + m.d * grip.y + m.f];
    }
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(side * HELD, HELD);
    ctx.rotate(tilt);
    ctx.translate(0, 25);
    can(ctx, pouring ? 0.25 : tree.can.full ? 0.8 : 0, t);
    ctx.restore();
    if (pouring) {
      // Le bout du bec, dans le monde (même transformation que ci-dessus).
      const [lx, ly] = [17, -16 + 25];
      const sx = hx + side * HELD * (lx * Math.cos(tilt) - ly * Math.sin(tilt));
      const sy = hy + HELD * (lx * Math.sin(tilt) + ly * Math.cos(tilt));
      const k = clock() - pourStart;
      for (let i = 0; i < 7; i++) {
        const u = (k * 2.6 + i / 7) % 1;
        const dx = sx + side * (u * 6 + (i % 3) * 2), dy = sy + u * 34;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 1.4 - u * 0.3, 2.6 + u * 1.2, -side * 0.14, 0, TAU);
        ctx.fillStyle = `rgba(92, 176, 246, ${0.95 - u * 0.5})`;
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(dx - 0.4, dy - 0.6, 0.45, 1.1, 0, 0, TAU);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 - u * 0.5})`;
        ctx.fill();
      }
    }
  }

  // Posé à sa place : debout, le bec vers la cabane, une petite ombre.
  function drawRest(ctx, x, y, t) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 11, 2.6, 0, 0, TAU);
    ctx.fillStyle = "rgba(20, 10, 5, .3)";
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.72, 0.72);
    can(ctx, 0, t);
    ctx.restore();
  }

  function drawToast(ctx, x, y) {
    if (!toast || clock() > toast.until) { toast = null; return; }
    const alpha = Math.min(1, (toast.until - clock()) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 14px ${FONT}`;
    const w = ctx.measureText(toast.text).width + 20;
    const left = Math.max(6, Math.min(1280 - w - 6, x - w / 2));
    ctx.beginPath();
    ctx.roundRect(left, y - 13, w, 26, 9);
    ctx.fillStyle = "rgba(255, 252, 240, .96)";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(toast.text, left + w / 2, y);
    ctx.restore();
  }

  // La petite flèche ↓ jaune au-dessus de la tête, devant ce qu'on peut faire, avec ce que ça fait.
  function arrow(ctx, t, x, y, label) {
    const yy = y + Math.sin(t * 6) * 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, yy, 13, 0, TAU);
    ctx.fillStyle = "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, yy - 6);
    ctx.lineTo(x, yy + 5);
    ctx.moveTo(x - 5, yy);
    ctx.lineTo(x, yy + 6);
    ctx.lineTo(x + 5, yy);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeText(label, x, yy - 20);
    ctx.fillText(label, x, yy - 20);
    ctx.restore();
  }

  // ---------- Un lieu, une image ----------
  // spec : { map: "foret", rest: { x, y, half }, pond: { x1, x2 } }  ou  { map: "kafville", tree: { x, half } }
  // (positions en pixels de la carte). Gère ↓, la flèche, l'arrosoir posé, et la bulle de réponse.
  function frame(ctx, t, crowd, spec) {
    const act = (action) => {
      if (!window.WorldMaps.treeAct?.(action)) say("Hors ligne : l'arrosoir ne marche qu'en ligne.");
    };
    if (spec.map === "foret" && !tree?.can?.id) drawRest(ctx, spec.rest.x, spec.rest.y, t);
    const me = crowd.find((person) => person.isMe);
    if (!me) return;
    const body = me.body;
    const mine = holds(me);
    const down = Boolean(body.k & 4);
    const pressed = down && !was.down;
    was = { down };
    const still = body.ground && !body.sit && !body.climb && !body.swim && Math.abs(body.vx) < 60;
    let hint = "";
    let go = null;

    if (spec.map === "foret") {
      const { rest, pond } = spec;
      if (still && Math.abs(body.x - rest.x) < rest.half && Math.abs(body.y - rest.y) < 20) {
        // Pris par quelqu'un d'autre : on le demande quand même (le serveur le libère si son porteur est parti).
        hint = mine ? "RANGER L'ARROSOIR" : tree?.can?.id ? "" : "PRENDRE L'ARROSOIR";
        go = mine ? "drop" : "take";
      }
      // Dans la mare avec l'arrosoir vide : il se remplit tout seul.
      if (mine && !tree.can.full && body.swim && body.x > pond.x1 && body.x < pond.x2 && t - askedAt > 1.5) {
        askedAt = t;
        act("fill");
        sfx("splash", body.x, body.y);
      }
    } else if (spec.map === "kafville" && mine && tree.can.full && still && Math.abs(body.x - spec.tree.x) < spec.tree.half) {
      // Devant le pommier, l'arrosoir plein : ↓ arrose (ou dit pourquoi pas encore).
      hint = thirsty() ? "ARROSER" : "";
      go = "water";
    }

    if (pressed && go && t - askedAt > 0.4) {
      askedAt = t;
      if (go === "water" && !thirsty()) say(tree.w >= tree.need ? WHY.adulte() : tree.today >= tree.per ? WHY.assez() : WHY.tot());
      else act(go);
    }
    if (hint) arrow(ctx, t, body.x, body.y - 92, hint);
    drawToast(ctx, body.x, body.y - 128);
  }

  // Mon geste a réussi : un petit mot.
  function done(action, view) {
    if (view) receive(view);
    if (action === "take") say("Tu as l'arrosoir : remplis-le dans la mare, juste en dessous.");
    else if (action === "fill") say("Rempli ! Va arroser le pommier, à Kafville.");
    else if (action === "drop") say("Arrosoir rangé. Merci !");
    else if (action === "water") say(`Arrosé ! Ramène l'arrosoir au QG Kommu. (${tree ? tree.w : ""}/${tree?.need || 32})`);
  }

  window.WorldArrosoir = { receive, refused, done, frame, drawHeld, state, age, holds, sinceWater, waitLeft, thirsty, status };
})();
