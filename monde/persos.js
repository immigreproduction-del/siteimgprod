/* Kafmonde — les personnages dessinés, à la place de l'œuf quand l'apparence en choisit un (look.p).
   Chaque perso vient d'une planche de pièces (ChatGPT), réduite dans une petite image : tête normale,
   yeux fermés, bouche ouverte, torse, bras droit et plié, jambes droite et pliée (celles du fond
   assombries). On l'anime comme une marionnette en papier découpé : les jambes et le bras pivotent
   à la hanche et à l'épaule, la tête au cou. Les points d'attache sont en pixels de la planche
   d'origine ; le perso est dessiné tourné vers la droite (retourné pour aller à gauche). */
(() => {
  "use strict";

  const HEIGHT = 74;          // taille dans le monde, des semelles au sommet du crâne (l'œuf : ~50)
  const SEAT = 30;            // assis : sous la hanche, ce qui touche le siège
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  // Pièces : [x, y, l, h] dans l'image réduite, puis [x, y, l, h] sur la planche d'origine.
  const PERSOS = [
    null,                     // 0 : l'œuf, dessiné par art.js
    {
      label: "N°2",
      src: "/assets/monde/persos/p2.webp?v=1",
      parts: {
        head: [1, 1, 130, 139, 47, 19, 433, 463],
        blink: [134, 1, 129, 139, 47, 19, 430, 463],
        talk: [266, 1, 130, 139, 47, 19, 433, 463],
        torso: [399, 1, 103, 84, 80, 531, 343, 280],
        arm: [505, 1, 58, 79, 496, 604, 193, 263],
        armbent: [566, 1, 81, 75, 739, 603, 270, 250],
        leg: [650, 1, 66, 104, 1021, 646, 220, 347],
        legfar: [719, 1, 66, 104, 1021, 646, 220, 347],
        legbent: [788, 1, 69, 97, 1268, 655, 230, 323],
        legbentfar: [860, 1, 69, 97, 1268, 655, 230, 323],
      },
      // Où chaque pièce s'accroche (sur la pièce), puis où elle se pose sur le torse.
      pins: { head: [215, 455], arm: [550, 645], armbent: [800, 648], leg: [1112, 705], legbent: [1350, 690] },
      neck: [250, 590],
      shoulder: [148, 700],
      hips: { far: 178, near: 262, y: 711 },
      fist: [962, 800],       // poing du bras plié : le verre y est tenu
      ground: [225, 990],     // entre les semelles
      top: 160,               // sommet du crâne
    },
  ];

  const images = new Map();
  function image(rig) {
    if (!images.has(rig.src)) {
      const img = new Image();
      img.decoding = "async";
      img.src = rig.src;
      images.set(rig.src, img);
    }
    const img = images.get(rig.src);
    return img.complete && img.naturalWidth ? img : null;
  }

  const rigOf = (person) => PERSOS[person?.look?.p] || null;
  const scaleOf = (rig) => HEIGHT / (rig.ground[1] - rig.top);

  // Une pièce, accrochée par son point d'attache à l'origine du moment.
  function part(ctx, img, rig, name, pin = [0, 0]) {
    const [ax, ay, aw, ah, x, y, w, h] = rig.parts[name];
    ctx.drawImage(img, ax, ay, aw, ah, x - pin[0], y - pin[1], w, h);
  }

  // Posture du moment. Angles positifs : sens des aiguilles d'une montre (pied ou main vers l'arrière),
  // le perso regardant à droite. hop : sautillement (px de la planche).
  function posture(person, s, now) {
    const time = now / 1000;
    const p = { near: 0, far: 0, bent: false, arm: 0.06, armbent: false, sit: false, hop: 0, lean: 0, head: 0, spin: 0 };
    switch (s.pose) {
      case "sit":
        // Assis sur le siège, les jambes tendues devant.
        p.sit = true;
        p.near = -1.25;
        p.far = -1.1;
        p.arm = -0.25;
        break;
      case "slide":
        p.sit = true;
        p.near = -1.4;
        p.far = -1.3;
        p.arm = -2.6 + Math.sin(time * 20) * 0.08;
        p.lean = -0.2;
        break;
      case "dance": {
        // Les bras en l'air, petits pas et sautillements sur le tempo.
        const swing = Math.sin(s.beat / 2);
        p.hop = Math.abs(swing) * 24;
        p.near = swing * 0.2;
        p.far = -swing * 0.2;
        p.arm = -2.7 + swing * 0.4;
        p.head = Math.sin(s.beat) * 0.07;
        p.lean = swing * 0.08;
        break;
      }
      case "climb": {
        const reach = Math.sin(s.phase);
        p.arm = -2.85 + reach * 0.25;
        p.near = reach * 0.3;
        p.far = -reach * 0.3;
        p.hop = reach * 8;
        break;
      }
      case "swim":
        p.spin = 0.95;
        p.near = Math.sin(time * 11) * 0.35;
        p.far = -p.near;
        p.arm = -(time * 7) % (Math.PI * 2);
        break;
      default:
        if (!s.grounded) {
          // En l'air : genoux repliés, bras levé.
          p.bent = true;
          p.near = -0.2;
          p.far = 0.25;
          p.armbent = true;
          p.arm = -0.9;
        } else {
          // Marche : jambes et bras en balancier, opposés ; à l'arrêt, il respire.
          const a = Math.sin(s.phase) * 0.45 * clamp(s.speed, 0, 1);
          p.near = a;
          p.far = -a;
          p.arm = 0.06 - a * 1.2;
          p.lean = clamp(s.speed, 0, 1) * 0.06;
          p.head = Math.sin((person.anim.breath || 0) * 2.6) * 0.012;
        }
    }
    return p;
  }

  // Dessine le perso de cette personne ; false s'il n'en a pas (ou pas encore chargé) : l'œuf prend le relais.
  function draw(ctx, person, x, y, now, s) {
    const rig = rigOf(person);
    const img = rig && image(rig);
    if (!img) return false;
    const { anim } = person;
    const k = scaleOf(rig);
    const face = s.turn >= 0 ? 1 : -1;
    // En se retournant, il pivote comme un carton découpé.
    const flip = Math.max(0.15, Math.abs(s.turn));
    const p = posture(person, s, now);

    // Visage : yeux fermés (clignement, dodo), bouche qui bouge en parlant ou en riant.
    const last = person.bubbles?.[person.bubbles.length - 1];
    const talking = (last && now - last.at < 1500) || s.emote === 1;
    const asleep = anim.asleep || 0;
    const closed = performance.now() < anim.blinkUntil || asleep > 0.5 || (anim.sleepy || 0) > 0.85;
    const face2 = closed ? "blink" : talking && Math.floor(now / 120) % 2 ? "talk" : "head";
    p.head += asleep * 0.14;

    // Verre en main : bras plié devant soi, levé pendant la gorgée, en l'air quand on trinque.
    if (s.drink && !p.sit) {
      p.armbent = true;
      p.arm = -0.3 - s.sip * 0.7 - s.cheer * 1.5;
    } else if (s.emote === 0 && !p.sit && !s.drink) {
      p.arm = -2.5 + Math.sin(now / 1000 * 12) * 0.35;
    }

    ctx.save();
    ctx.translate(x + s.shake, y - s.laugh);
    if (s.grounded) {
      ctx.beginPath();
      ctx.ellipse(0, 1, 19 * s.squashX * s.appear, 4.5 * s.appear, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(10, 6, 24, .28)";
      ctx.fill();
    }
    ctx.scale(s.appear * face * flip * s.squashX * k, s.appear * s.stretch * k);
    // Jambes écartées : le bassin descend pour que les pieds restent au sol. Assis : le bassin se
    // pose sur le siège (à la hauteur des pieds).
    const spread = Math.max(Math.abs(p.near), Math.abs(p.far));
    const drop = p.sit || p.bent ? 0 : (1 - Math.cos(spread)) * (rig.ground[1] - rig.hips.y);
    ctx.translate(-rig.ground[0], -(p.sit ? rig.hips.y + SEAT : rig.ground[1]) + drop - p.hop);
    if (p.spin) {
      ctx.translate(rig.ground[0], rig.hips.y);
      ctx.rotate(p.spin);
      ctx.translate(-rig.ground[0], -rig.hips.y);
    }

    // Jambes (sous l'ourlet du sweat), celle du fond d'abord.
    const leg = p.bent ? "legbent" : "leg";
    for (const [hip, angle, name] of [[rig.hips.far, p.far, `${leg}far`], [rig.hips.near, p.near, leg]]) {
      ctx.save();
      ctx.translate(hip, rig.hips.y);
      ctx.rotate(angle);
      part(ctx, img, rig, name, rig.pins[leg]);
      ctx.restore();
    }

    // Le haut du corps se penche autour des hanches.
    ctx.translate(rig.ground[0], rig.hips.y);
    ctx.rotate(p.lean);
    ctx.translate(-rig.ground[0], -rig.hips.y);
    part(ctx, img, rig, "torso");
    ctx.save();
    ctx.translate(rig.neck[0], rig.neck[1]);
    ctx.rotate(p.head);
    part(ctx, img, rig, face2, rig.pins.head);
    ctx.restore();

    // Le bras du devant (l'autre a la main dans la poche).
    const arm = p.armbent ? "armbent" : "arm";
    ctx.translate(rig.shoulder[0], rig.shoulder[1]);
    ctx.rotate(p.arm);
    part(ctx, img, rig, arm, rig.pins[arm]);
    if (s.drink && p.armbent) {
      // Le verre reste droit (penché vers la bouche pendant la gorgée), à la taille du monde.
      ctx.translate(rig.fist[0] - rig.pins.armbent[0], rig.fist[1] - rig.pins.armbent[1]);
      ctx.rotate(-p.arm - p.lean + s.sip * 1.05 - s.cheer * 0.12);
      ctx.scale(1 / k, 1 / k);
      const level = 1 - 0.9 * clamp((now - s.drink.at) / (s.drink.until - s.drink.at), 0, 1);
      window.WorldArt.drawDrink(ctx, s.drink.i, s.mug ? 5 : 1.5, 3, level, 0, -1);
    }
    ctx.restore();
    return true;
  }

  // Hauteur du sommet du crâne au-dessus des pieds (pour le pseudo, les bulles, les smileys), 0 sans perso.
  function height(person) {
    const rig = rigOf(person);
    if (!rig || !image(rig)) return 0;
    return person.body?.sit ? (rig.hips.y + SEAT - rig.top) * scaleOf(rig) : HEIGHT;
  }

  window.WorldPersos = { LIST: PERSOS.map((rig) => ({ label: rig ? rig.label : "Œuf", short: rig ? rig.label : "Œuf" })), draw, height };
})();
