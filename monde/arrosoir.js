/* Kafmonde — l'arrosoir et le pommier de Kafville, communs à tout le monde.
   Le pommier ne pousse que si on l'arrose : 32 arrosages pour qu'il soit adulte, 3 par jour au plus (jour de
   Paris, pour tout le Kafmonde ensemble). Il n'y a qu'un arrosoir : on le prend sur le bord du plancher de
   la cabane du QG Kommu (forêt), on le remplit en nageant dans la mare (forêt), on va arroser le pommier
   (Kafville, ↓ sur la butte), puis on le rend à sa place (↓ devant le crochet). Tant qu'on le garde, personne
   d'autre ne peut le prendre. Tout est décidé par le serveur du jeu (tree.js, un seul pour tous les lieux) :
   ici on envoie les gestes, on reçoit l'état, et on dessine l'arrosoir (posé, porté, qui verse).
   Chaque lieu appelle frame() à chaque image, avec ses repères (forêt : le crochet et la mare ; Kafville :
   le pommier). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const FONT = '"Monde Oswald", Impact, sans-serif';
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });

  // L'état venu du serveur : { w, need, today, per, at, by, can: { id, name, full } }. null tant qu'on ne sait pas.
  let tree = null;
  let seenAt = null;      // la dernière heure d'arrosage vue (pour savoir quand quelqu'un vient d'arroser)
  let pourStart = -99;    // quand on a vu verser (heure de la page, secondes)
  let toast = null;       // { text, until }
  let was = { down: true };
  let askedAt = -99;

  const state = () => tree;
  // Le pommier vit sur ses arrosages : trois arrosages valent un « jour » de croissance.
  const age = () => (tree ? tree.w / 3 : 0);
  const holds = (person) => Boolean(tree?.can?.id && person?.id === tree.can.id);
  const sinceWater = () => (tree?.at ? (Date.now() - tree.at) / 1000 : Infinity);

  // Les bulles suivent l'horloge de la page (pas celle du lieu).
  const clock = () => performance.now() / 1000;
  function say(text) { toast = { text, until: clock() + 3.2 }; }

  const WHY = {
    pris: () => `L'arrosoir est à ${tree?.can?.name || "quelqu'un"}.`,
    "pas-a-toi": () => "Ce n'est pas ton arrosoir.",
    plein: () => "Il est déjà plein.",
    vide: () => "Il est vide : va le remplir dans la mare.",
    assez: () => "Le pommier a assez bu pour aujourd'hui.",
    adulte: () => "Le pommier n'a plus soif.",
    lieu: () => "Pas ici.",
    action: () => "Pas ici.",
  };

  function receive(view, first = false) {
    if (!view || typeof view !== "object") return;
    const before = tree;
    tree = view;
    // Quelqu'un vient d'arroser (et ce n'est pas l'état qu'on reçoit en arrivant) : l'eau coule, ici aussi.
    if (!first && before && view.at && view.at !== before.at) pourStart = performance.now() / 1000;
    seenAt = view.at;
  }

  function refused(why) {
    say((WHY[why] || WHY.action)());
  }

  // ---------- Dessin ----------

  // L'arrosoir : seau de zinc, bec long et pomme, anse arrondie. level : le niveau d'eau (0 à 1).
  function can(ctx, x, y, scale, tilt = 0, level = 0, t = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(tilt);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // L'anse, derrière le corps.
    ctx.beginPath();
    ctx.moveTo(-9, -22);
    ctx.bezierCurveTo(-22, -34, -2, -38, 9, -22);
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#7fd0ff";
    ctx.stroke();
    // Le bec et sa pomme.
    ctx.beginPath();
    ctx.moveTo(9, -4);
    ctx.lineTo(24, -20);
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = "#4fb3e8";
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(25, -22, 4.2, 6.2, -0.8, 0, TAU);
    ctx.fillStyle = "#4fb3e8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Le corps.
    ctx.beginPath();
    ctx.moveTo(-12, -24);
    ctx.lineTo(12, -24);
    ctx.lineTo(10, 0);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fillStyle = "#6cc7f5";
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    // L'eau qu'il contient, qui ondule.
    if (level > 0) {
      const top = -2 - level * 20;
      ctx.beginPath();
      ctx.moveTo(-14, 2);
      ctx.lineTo(-14, top);
      for (let x = -14; x <= 14; x += 4) ctx.lineTo(x, top + Math.sin(t * 6 + x * 0.5) * 1.2);
      ctx.lineTo(14, 2);
      ctx.closePath();
      ctx.fillStyle = "#1b86d6";
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.fillRect(-9, -21, 3, 17);
    ctx.fillStyle = "rgba(20, 70, 140, .35)";
    ctx.fillRect(5, -23, 6, 24);
    ctx.restore();
    // Le bord du haut.
    ctx.beginPath();
    ctx.ellipse(0, -24, 12, 3.4, 0, 0, TAU);
    ctx.fillStyle = level > 0 ? "#1b86d6" : "#2f6c99";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  // Sa place sur le bord du plancher : une ombre au sol, où l'arrosoir attend quand personne ne l'a.
  function hook(ctx, x, y) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 24, 5, 0, 0, TAU);
    ctx.fillStyle = "rgba(20, 10, 5, .3)";
    ctx.fill();
  }

  // L'arrosoir porté par quelqu'un, à sa main (côté où il regarde) ; il verse quand on vient d'arroser.
  function drawHeld(ctx, person, x, y, now) {
    if (!holds(person)) return;
    const t = now / 1000;
    const body = person.body;
    const d = body.d >= 0 ? 1 : -1;
    const pouring = performance.now() / 1000 - pourStart < 2.2 && sinceWater() < 3;
    const full = Boolean(tree.can.full);
    const swing = body.ground ? Math.sin(person.anim?.walk || 0) * Math.min(1, Math.abs(body.vx) / 250) * 2 : 0;
    const tilt = pouring ? d * 0.95 : -d * 0.08 + swing * 0.02;
    can(ctx, x + d * 26, y - 24 + swing, 1.25, tilt, pouring ? 0.3 : full ? 0.85 : 0, t);
    if (pouring) {
      const k = performance.now() / 1000 - pourStart;
      for (let i = 0; i < 6; i++) {
        const u = (k * 2.4 + i / 6) % 1;
        ctx.beginPath();
        ctx.arc(x + d * (46 + u * 8), y - 40 + u * 38, 2.2 - u * 0.6, 0, TAU);
        ctx.fillStyle = `rgba(110, 195, 255, ${0.9 - u * 0.6})`;
        ctx.fill();
      }
    }
  }

  function drawToast(ctx, x, y) {
    if (!toast || clock() > toast.until) { toast = null; return; }
    const alpha = Math.min(1, (toast.until - clock()) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 15px ${FONT}`;
    const w = ctx.measureText(toast.text).width + 22;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 14, w, 28, 10);
    ctx.fillStyle = "rgba(255, 252, 240, .96)";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(toast.text, x, y);
    ctx.restore();
  }

  // La petite flèche ↓ jaune au-dessus de la tête, devant ce qu'on peut faire.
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
    if (label) {
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeText(label, x, yy - 20);
      ctx.fillText(label, x, yy - 20);
    }
    ctx.restore();
  }

  // ---------- Un lieu, une image ----------
  // spec : { map: "foret", rest: { x, y, half }, pond: { x1, x2 } }  ou  { map: "kafville", tree: { x, half } }
  // (positions en pixels de la carte). Gère ↓, la flèche, l'arrosoir au crochet, et la bulle de réponse.
  function frame(ctx, t, crowd, spec) {
    const act = (action) => {
      if (!window.WorldMaps.treeAct?.(action)) say("Hors ligne : l'arrosoir ne marche qu'en ligne.");
    };
    const me = crowd.find((person) => person.isMe);
    if (!me) return;
    const body = me.body;
    const mine = holds(me);
    const free = !tree?.can?.id;
    const down = Boolean(body.k & 4);
    const pressed = down && !was.down;
    was = { down };
    const still = body.ground && !body.sit && !body.climb && !body.swim && Math.abs(body.vx) < 60;
    let hint = "";
    let go = null;

    if (spec.map === "foret") {
      const { rest, pond } = spec;
      // Le crochet, et l'arrosoir qui y pend (il ne l'est plus quand quelqu'un le porte).
      hook(ctx, rest.x, rest.y);
      if (free) can(ctx, rest.x, rest.y - 4, 1.5, Math.sin(t * 1.4) * 0.03, 0, t);
      const atRest = still && Math.abs(body.x - rest.x) < rest.half;
      const inPond = body.x > pond.x1 && body.x < pond.x2 && (body.swim || (body.ground && Math.abs(body.y - pond.y) < 40));
      if (atRest) {
        hint = mine ? "RANGER L'ARROSOIR" : free ? "PRENDRE L'ARROSOIR" : "";
        go = mine ? "drop" : free ? "take" : "pris";
      }
      // Dans la mare avec l'arrosoir vide : il se remplit tout seul (on nage dedans).
      if (mine && !tree.can.full && body.swim && inPond && t - askedAt > 1.5) {
        askedAt = t;
        act("fill");
        sfx("splash", body.x, body.y);
      }
    } else if (spec.map === "kafville" && mine && tree.can.full) {
      if (still && Math.abs(body.x - spec.tree.x) < spec.tree.half) {
        hint = "ARROSER";
        go = "water";
      }
    }

    if (pressed && go && t - askedAt > 0.4) {
      askedAt = t;
      // « pris » : quelqu'un d'autre l'a ; on le demande quand même (le serveur le libère si son porteur est parti).
      act(go === "pris" ? "take" : go);
    }
    if (hint) arrow(ctx, t, body.x, body.y - 92, hint);
    drawToast(ctx, body.x, body.y - 128);
  }

  // Le résultat d'une action qui a réussi : un petit mot et le son qui va avec.
  function done(action) {
    if (action === "take") say("Tu as l'arrosoir. Va le remplir dans la mare.");
    else if (action === "fill") say("Rempli ! Va arroser le pommier.");
    else if (action === "drop") say("Arrosoir rangé.");
    else if (action === "water") say(`Arrosé ! ${tree ? Math.min(tree.today, tree.per) : ""}/${tree?.per || 3} aujourd'hui`);
  }

  window.WorldArrosoir = { receive, refused, frame, drawHeld, state, age, holds, sinceWater, can, say, done, WHY };
})();
