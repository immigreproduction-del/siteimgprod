/* L'Appartakaf — ce que ses pièces (le Kafkanap, la Kafkuisine…) ont en commun : les morceaux de la
   photo du stream qu'on anime (en px de carte), l'heure qu'il est dehors, les petites flèches au-dessus
   de la tête (↑ pour grimper, ↓ pour redescendre ou se servir d'un objet), les bulles de texte, et le
   suivi de ce que fait chacun (appui sur ↓, atterrissage, rebond, s'asseoir).
   Les touches de chacun partent avec ses gestes : ce qui se déclenche ainsi se voit chez tout le monde. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Art = window.WorldArt;
  const { W } = Maps;
  const KEY = window.WorldPhysics.KEY;
  const TAU = Math.PI * 2;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const sfx = (name, x, y, vol = 1) => window.WorldSound?.play(name, { x, y, vol });

  // 0 en plein jour, 1 au cœur de la nuit : l'heure réelle, comme dehors.
  const night = () => clamp(1 - (window.WorldSky?.state().light ?? 1), 0, 1);

  // Un morceau de la photo, en px de carte, redessiné à sa place ou ailleurs (le contexte peut être
  // déplacé ou tourné).
  function patch(ctx, photo, crop, x, y, w, h, dx = x, dy = y, dw = w, dh = h) {
    const s = crop.w / W;
    ctx.drawImage(photo, crop.x + x * s, crop.y + y * s, w * s, h * s, dx, dy, dw, dh);
  }

  // La pastille jaune au-dessus de la tête, comme devant une porte : ↓ (dir 1) ou ↑ (dir -1).
  function chip(ctx, x, y, dir = 1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1a1030";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 6 * dir);
    ctx.lineTo(x, y + 5 * dir);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y + 6 * dir);
    ctx.lineTo(x + 5, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // Les flèches de ma tête : ↑ au pied d'un endroit où l'on grimpe, ↓ en haut (on y redescend) ou devant
  // un objet qui sert (spot(me) le dit). Seulement à l'arrêt, pour ne pas clignoter en courant.
  function hints(ctx, t, crowd, climbs, spot) {
    const me = crowd.find((p) => p.isMe);
    const body = me?.body;
    if (!body || body.climb || body.sit || !body.ground || Math.abs(body.vx) > 60) return;
    const y = body.y - 92 + Math.sin(t * 6) * 4;
    const zone = climbs.find((z) => body.x >= z.x1 && body.x <= z.x2 && body.y >= z.y1 - 16 && body.y <= z.y2);
    if (zone) chip(ctx, body.x, y, body.y < zone.y1 ? 1 : -1);
    else if (spot?.(me)) chip(ctx, body.x, y, 1);
  }

  // Ce que chacun fait, d'une image à l'autre. on = { down, land, bounce, sit } : ↓ appuyé debout sur un
  // sol plein, atterrissage sur une surface, rebond, et le moment où l'on s'assoit.
  function watcher() {
    const seen = new WeakMap();
    const seatedAt = new WeakMap();
    return (crowd, on) => {
      for (const person of crowd) {
        const body = person.body;
        const now = { down: Boolean(body.k & KEY.down), landed: body.landed, bounced: body.bounced, sit: body.sit };
        const was = seen.get(person);
        seen.set(person, now);
        if (!was) continue;
        if (now.down && !was.down && body.ground?.solid && !body.sit && !body.climb) on.down?.(person);
        if (now.landed !== was.landed && body.ground) on.land?.(person, body.ground);
        if (now.bounced !== was.bounced) on.bounce?.(person);
        if (now.sit && !was.sit) {
          on.sit?.(person, body.ground);
          // Deux personnes qui s'assoient ensemble sur le même meuble se répondent par un petit tintement.
          const ground = body.ground;
          const prior = ground && typeof ground === "object" ? seatedAt.get(ground) : null;
          if (window.WorldMaps.desktop && prior && crowd.t >= prior.at && crowd.t - prior.at < 1.25 && prior.id !== person.id) {
            sfx("clink", body.x, body.y, 0.32);
            seatedAt.delete(ground);
          } else if (ground && typeof ground === "object") seatedAt.set(ground, { id: person.id, at: crowd.t });
        }
      }
    };
  }

  // Qui est assis sur cette surface (ou l'une de ces surfaces) en ce moment.
  const seated = (crowd, surfaces) => crowd.some((p) => p.body.sit && surfaces.includes(p.body.ground));

  // Petites bulles de texte posées dans le décor, une par objet (big : en grand, sur fond sombre).
  function bubbles() {
    const list = new Map();
    return {
      say(key, x, y, text, t, { big = false, color = "#ffd23e", dur = 2.2 } = {}) {
        list.set(key, { x, y, text, at: t, big, color, dur });
      },
      draw(ctx, t) {
        for (const [key, n] of list) {
          const age = t - n.at;
          if (age > n.dur || age < -1) {
            list.delete(key);
            continue;
          }
          if (age < 0) continue;
          ctx.save();
          ctx.globalAlpha = Math.min(1, age * 6, (n.dur - age) * 3);
          ctx.font = n.big ? `800 20px ${Maps.SIGN}` : `500 12px ${Art.FONT}`;
          const w = ctx.measureText(n.text).width + (n.big ? 24 : 18);
          const h = n.big ? 32 : 22;
          const pop = n.big ? 1 + 0.25 * Math.max(0, 1 - age * 4) : 1;
          ctx.translate(clamp(n.x, w / 2 + 4, W - w / 2 - 4), Math.max(h / 2 + 4, n.y - h / 2));
          ctx.scale(pop, pop);
          Art.roundRect(ctx, -w / 2, -h / 2, w, h, n.big ? 12 : 9);
          ctx.fillStyle = n.big ? "rgba(26, 16, 34, .92)" : "rgba(244, 236, 226, .95)";
          ctx.fill();
          ctx.lineWidth = n.big ? 2.4 : 1.4;
          ctx.strokeStyle = n.big ? n.color : "#5b4a3c";
          ctx.stroke();
          ctx.fillStyle = n.big ? n.color : "#2a2230";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(n.text, 0, 1);
          ctx.restore();
        }
      },
    };
  }

  // Le voile du soir d'une pièce, avec des trous de lumière (lampes, LED…) : peint sur un calque à
  // demi-résolution (il est flou), refait seulement quand quelque chose a changé.
  function veil() {
    let canvas = null;
    let c = null;
    let last = "";
    // lights : [{x, y, r, k}] — k de 0 (rien) à 1 (le voile disparaît au centre).
    return (ctx, color, alpha, lights) => {
      if (alpha < 0.01) return;
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = W / 2;
        canvas.height = Maps.H / 2;
        c = canvas.getContext("2d");
      }
      const key = `${color}|${alpha.toFixed(2)}|${lights.map((l) => `${l.x},${l.y},${l.r},${l.k.toFixed(2)}`).join(";")}`;
      if (key !== last) {
        last = key;
        c.setTransform(0.5, 0, 0, 0.5, 0, 0);
        c.globalCompositeOperation = "source-over";
        c.clearRect(0, 0, W, Maps.H);
        c.globalAlpha = alpha;
        c.fillStyle = color;
        c.fillRect(0, 0, W, Maps.H);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "destination-out";
        for (const l of lights) {
          if (l.k < 0.01) continue;
          const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
          g.addColorStop(0, `rgba(0, 0, 0, ${l.k})`);
          g.addColorStop(0.45, `rgba(0, 0, 0, ${l.k * 0.6})`);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          c.fillStyle = g;
          c.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
        }
      }
      ctx.drawImage(canvas, 0, 0, W, Maps.H);
    };
  }

  window.Appartakaf = { TAU, clamp, sfx, night, patch, chip, hints, watcher, seated, bubbles, veil };
})();
