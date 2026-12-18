// Petites scènes muettes. Les temps sont en millisecondes, les poses ne modifient
// ni la physique, ni l'apparence enregistrée, ni les smileys envoyés aux autres.
(() => {
  const duration = {
    nod: 880, smile: 1540, taste: 1860, yawn: 2420, snow: 2940,
    curious: 1490, sulk: 4320, balance: 2450, knock: 2130, habit: 2440,
  };
  const ease = (t) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  function pose(kind, t, look, d) {
    if (t < 0 || t >= duration[kind]) return null;
    const pulse = (a, b, c, e) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (e - c)));
    const hold = pulse(0, 340, duration[kind] - 420, duration[kind]);
    switch (kind) {
      case "nod": {
        const dip = pulse(120, 350, 380, 740);
        return { rot: d * .066 * dip, sy: 1 - .067 * dip, lid: .82 * pulse(190, 310, 350, 495), grin: hold };
      }
      case "smile": {
        const laugh = pulse(220, 485, 990, 1470);
        return { grin: laugh, lid: .55 * laugh, rot: -d * .04 * laugh,
          dy: -1.65 * laugh * Math.sin((t - 180) / 110) ** 2 };
      }
      case "taste":
        return { rot: d * .062 * hold, sy: 1 + .035 * hold, open: .48 * pulse(360, 800, 1120, 1490) };
      case "yawn": {
        const breath = pulse(20, 980, 1210, 2110);
        return { sy: 1 + .084 * breath - .028 * pulse(1760, 2060, 2090, 2410),
          sx: 1 - .045 * breath, rot: -d * .084 * breath, lid: pulse(0, 730, 1650, 2290),
          open: pulse(200, 980, 1300, 1920) };
      }
      case "snow": {
        const inhale = pulse(1320, 1880, 1900, 2110);
        const sneeze = pulse(1910, 2070, 2090, 2420);
        return { flake: t, cross: pulse(520, 1020, 1770, 1950), gy: hold * .78,
          gx: 0, lid: pulse(1660, 1910, 2190, 2520), open: .6 * inhale + .75 * sneeze,
          rot: d * (.175 * sneeze - .085 * inhale - .035 * pulse(2200, 2460, 2480, 2870)),
          sx: 1 + .074 * sneeze, sy: 1 + .052 * inhale - .115 * sneeze };
      }
      case "curious": {
        const shake = pulse(530, 710, 900, 1380) * Math.sin((t - 520) / 67);
        return { rot: .065 * d * pulse(0, 225, 390, 650) + .064 * shake, dx: 1.65 * shake,
          lid: pulse(530, 670, 930, 1100) };
      }
      case "sulk": {
        const back = pulse(350, 645, 2210, 2530) + pulse(3070, 3340, 3900, 4280);
        const peek = pulse(2320, 2570, 3020, 3220);
        return { back: back > .5, sx: 1 - .62 * Math.sin(back * Math.PI),
          gy: .28 * hold, gx: -d * peek, focus: peek, lid: .55 * hold, frown: true,
          rot: d * (.065 * hold - .14 * peek), dy: -2.6 * Math.sin(back * Math.PI) };
      }
      case "balance": {
        const lean = pulse(75, 710, 1120, 1460), catchUp = pulse(1320, 1540, 1570, 2060);
        return { gx: d * hold, gy: lean, focus: hold, rot: d * (.203 * lean - .132 * catchUp
          + .028 * pulse(630, 825, 1160, 1390) * Math.sin(t / 40)), open: .9 * pulse(800, 1070, 1450, 1730),
          sy: 1 - .069 * catchUp, lid: pulse(1280, 1430, 1540, 1770) };
      }
      case "knock": {
        const tap = pulse(640, 750, 775, 954) + pulse(985, 1095, 1125, 1350);
        return { gx: 0, gy: 0, focus: hold, knock: t, hand: .52 * pulse(235, 600, 1290, 1720) + .22 * tap,
          sy: 1 + .037 * tap, rot: d * (.03 * hold + .038 * tap), grin: pulse(1210, 1490, 1760, 2120) };
      }
    }
    // Une queue de diablotin équipée devient un jouet, quelle que soit la silhouette.
    if (look.q === 7) return { tail: hold, gx: -d * hold, gy: .38 * hold, focus: hold,
      rot: -d * .096 * hold, grin: pulse(1110, 1470, 1860, 2310) };
    const beat = hold * Math.sin(t / 158);
    switch (look.p) {
      case 2: return { rot: .087 * beat, stretch: beat, gy: -.65 * hold, sy: 1 + .046 * hold }; // Haricot
      case 3: return { drift: hold, dy: -6 * hold, dx: 3 * beat, rot: .069 * beat }; // Kafantôme
      case 4: return { ears: .5 * pulse(210, 405, 430, 640) + .33 * pulse(710, 845, 891, 1150),
        gx: -d * hold, focus: hold, rot: -.087 * d * hold }; // Minou, aux aguets
      case 5: return { ripple: beat, sy: 1 - .093 * beat, sx: 1 + .11 * beat }; // Gloop
      case 6: return { antenna: hold * Math.sin(t / 77), lid: pulse(690, 810, 920, 1080), gx: 0, gy: -hold, focus: hold };
      case 7: return { lick: pulse(280, 475, 540, 770) + pulse(935, 1170, 1210, 1470),
        lid: .96 * pulse(230, 530, 1250, 1770), rot: .075 * d * beat }; // Mochi
      case 8: return { rub: pulse(170, 655, 1610, 2200), scrub: Math.sin(t / 81),
        lid: pulse(350, 630, 1750, 2150), rot: .065 * d * hold };
      case 9: return { gx: d * (2 * ease((t - 815) / 405) - 1) * hold, gy: -.55 * hold, focus: hold,
        rot: d * (.156 * pulse(920, 1370, 1770, 2300) - .129 * pulse(0, 475, 730, 1120)) };
      case 10: return { rot: .14 * beat, dx: 3.2 * beat, dy: -1.55 * Math.abs(beat), gx: -beat }; // Pastèque
      default: return { rot: .158 * beat, dy: -1.25 * Math.abs(beat), gx: -beat, gy: .35 * hold };
    }
  }

  // Dans le repère du visage, après ses accessoires. Suit aussi le flottement du fantôme,
  // les têtes inclinées et les variantes assises. Aucune coordonnée d'écran fixe.
  // Point d'impact de la main levée, relatif au nez. Les avant-bras du Minou
  // et de Mochi se replient devant le menton, le Bidule frappe plus bas.
  const knuckles = { 2: [10, 0], 3: [5, 2], 4: [-2, 1], 5: [10, 2], 6: [10, 9], 7: [3, 1], 9: [10, 4] };
  function detail(ctx, s, head) {
    const m = s.mimic;
    const [mx, my] = head.mouth, eyes = head.E;
    const dir = head.front ? m.dir : 1;
    const u = head.front ? 1.24 : 1;
    ctx.save();
    ctx.translate(mx, (eyes[0][1] + my * 2) / 3);
    ctx.scale(dir * u, u);
    ctx.lineCap = "round";
    if (m.flake != null) {
      const t = m.flake;
      const fall = 1 - ease(t / 940);
      const fly = ease((t - 1970) / 670);
      ctx.translate(fall * (9 + 5 * Math.sin(t / 136)) + fly * 29, -fall * 33 - fly * (22 - fly * 12));
      ctx.rotate(fall * 3 + fly * 6);
      ctx.scale(.8, .8);
      ctx.globalAlpha *= ease(t / 230) * (1 - fly);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0); ctx.lineTo(0, -3.4);
        ctx.moveTo(-.96, -2.54); ctx.lineTo(0, -1.75); ctx.lineTo(.96, -2.54);
      }
      ctx.lineWidth = 1.66; ctx.strokeStyle = "#5285bf"; ctx.stroke();
      ctx.lineWidth = .98; ctx.strokeStyle = "#edffff"; ctx.stroke();
    } else if (m.nap) {
      const r = 2.4 + (1 - Math.cos(m.nap.time / 736)) * 2.38;
      ctx.translate(2.4 + r * .76, .2 - r * .36);
      // Le réveil peut être un lancer. Mémoriser le dernier point de contact sur la vitre.
      m.nap.origin = ctx.getTransform();
      m.nap.radius = r;
      const light = ctx.createRadialGradient(-r * .33, -r * .42, 0, 0, 0, r);
      light.addColorStop(0, "#e5ffffce"); light.addColorStop(.58, "#a4dbff60"); light.addColorStop(1, "#bdb9ffa1");
      ctx.fillStyle = light; ctx.strokeStyle = "#e0f6ff"; ctx.lineWidth = .65;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      ctx.lineWidth = .98; ctx.strokeStyle = "#fff";
      ctx.beginPath(); ctx.arc(0, 0, r * .7, 3.64, 4.42); ctx.stroke();
    } else if (m.knock != null) {
      for (const beat of [750, 1095]) {
        const f = (m.knock - beat) / 370;
        if (f < 0 || f >= 1) continue;
        ctx.save();
        const [x, y] = knuckles[s.look.p] || [14, -2];
        ctx.translate(x, y);
        ctx.globalAlpha *= (1 - f) ** 2;
        ctx.strokeStyle = "#d4f5ff"; ctx.lineWidth = 1.08 - f;
        ctx.beginPath(); ctx.arc(0, 0, 3 + f * 13, 0, 2 * Math.PI); ctx.stroke();
        ctx.strokeStyle = "#fff5bd"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = i * .81 - 1.14, r = 4 + 8 * f;
          ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        }
        ctx.stroke(); ctx.restore();
      }
    }
    ctx.restore();
  }

  // Réduire l'amplitude sans ralentir le dessin ni supprimer les expressions.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function sample(kind, t, look, dir) {
    const m = pose(kind, t, look, dir);
    if (!m) return null;
    m.dir = dir;
    if (reduced.matches) {
      if (m.rot) m.rot *= .36;
      if (m.dy) m.dy *= .35;
      if (m.dx) m.dx *= .35;
      if (m.sy) m.sy = 1 + (m.sy - 1) * .4;
      if (m.sx) m.sx = 1 + (m.sx - 1) * .4;
      if (m.tail) m.tail *= .5;
      if (m.antenna) m.antenna *= .5;
      if (m.drift) m.drift *= .5;
      if (m.stretch) m.stretch *= .4;
      if (m.ripple) m.ripple *= .4;
    }
    return m;
  }
  window.WorldMimics = { duration, pose: sample, detail };
})();
