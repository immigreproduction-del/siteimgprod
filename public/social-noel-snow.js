/* La neige d'Immigré App. Le même fichier sert deux fois :
   - dans un worker, où elle tombe sans jamais attendre la page (et sans la ralentir) ;
   - dans la page, sur les téléphones qui ne savent pas dessiner dans un worker. */
((scope) => {
  "use strict";

  function engine(canvas, { still = false, weak = false } = {}) {
    const context = canvas.getContext("2d");
    const surface = (size) => {
      if (typeof document === "undefined") return new OffscreenCanvas(size, size);
      const tile = document.createElement("canvas");
      tile.width = tile.height = size;
      return tile;
    };
    // Un rond et un flocon à six branches, dessinés une fois puis recopiés.
    const dot = surface(16);
    let pen = dot.getContext("2d");
    pen.fillStyle = "#fff";
    pen.arc(8, 8, 7, 0, Math.PI * 2);
    pen.fill();
    const star = surface(40);
    pen = star.getContext("2d");
    pen.translate(20, 20);
    pen.strokeStyle = "#fff";
    pen.lineWidth = 3;
    pen.lineCap = "round";
    for (let arm = 0; arm < 6; arm += 1) {
      pen.beginPath();
      pen.moveTo(0, 0); pen.lineTo(0, -17);
      pen.moveTo(-5, -15); pen.lineTo(0, -10); pen.lineTo(5, -15);
      pen.stroke();
      pen.rotate(Math.PI / 3);
    }

    let width = 0;
    let height = 0;
    let flakes = [];
    let running = false;
    let quiet = false;
    let frame = 0;
    let last = 0;
    // Déplacement dû au doigt : `goal` est où il en est, `seen` ce qui est déjà appliqué aux flocons.
    let goal = 0;
    let seen = 0;
    let glide = null;

    const flake = (anywhere) => {
      const depth = Math.random();
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -12,
        r: 1 + depth * 2.4,
        star: depth > .72 ? 5 + Math.random() * 5 : 0,   // les plus proches sont de vrais flocons
        turn: (Math.random() - .5) * 1.4,
        fall: 20 + depth * 46,
        sway: 6 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: .35 + depth * .5,
        pull: .12 + depth * depth * .55,   // plus un flocon est proche, plus il suit le doigt
      };
    };

    function render(step) {
      const push = goal - seen;
      seen = goal;
      context.clearRect(0, 0, width, height);
      for (let index = 0; index < flakes.length; index += quiet ? 2 : 1) {
        const item = flakes[index];
        item.phase += step * 1.3;
        item.y += item.fall * step;
        item.x += Math.sin(item.phase) * item.sway * step + push * item.pull;
        if (item.y > height + 12) Object.assign(item, flake(false));
        const span = width + 24;
        if (item.x < -12 || item.x > width + 12) item.x = ((((item.x + 12) % span) + span) % span) - 12;
        context.globalAlpha = quiet ? item.alpha * .6 : item.alpha;
        if (!item.star) {
          context.drawImage(dot, item.x - item.r, item.y - item.r, item.r * 2, item.r * 2);
          continue;
        }
        const cos = Math.cos(item.phase * item.turn), sin = Math.sin(item.phase * item.turn);
        context.setTransform(cos, sin, -sin, cos, item.x, item.y);
        context.drawImage(star, -item.star, -item.star, item.star * 2, item.star * 2);
        context.setTransform(1, 0, 0, 1, 0, 0);
      }
      context.globalAlpha = 1;
    }

    function draw(time) {
      frame = 0;
      if (!running) return;
      frame = requestAnimationFrame(draw);
      const moving = glide || goal !== seen;
      // Toutes les images pendant un geste ; sinon 60 par seconde (30 sur un petit téléphone) suffisent à de la neige.
      if (!moving && last && time - last < (weak ? 30 : 14)) return;
      const step = last ? Math.min(.05, (time - last) / 1000) : 0;
      last = time;
      if (glide) {
        glide.start ??= time;
        const part = Math.min(1, (time - glide.start) / glide.duration);
        goal = glide.from + (glide.to - glide.from) * (1 - (1 - part) ** 3);
        if (part === 1) glide = null;
      }
      render(step);
    }

    return {
      size(nextWidth, nextHeight) {
        if (nextWidth === width && nextHeight === height) return;
        width = nextWidth;
        height = nextHeight;
        // Des points flous : la résolution de l'écran ne se voit pas.
        canvas.width = width;
        canvas.height = height;
        const count = Math.round(Math.min(110, Math.max(44, (width * height) / 5200)) * (weak ? .55 : 1));
        while (flakes.length < count) flakes.push(flake(true));
        flakes.length = count;
        render(0);
      },
      state(nextRunning, nextQuiet) {
        quiet = nextQuiet;
        running = nextRunning && !still;
        last = 0;
        if (still) render(0);
        else if (running && !frame) frame = requestAnimationFrame(draw);
      },
      // Le doigt : position absolue du geste, puis fin de course avec la page.
      hold() { glide = null; goal = seen = 0; },
      follow(dx) { goal = dx; },
      settle(dx, duration) { glide = { from: goal, to: dx, duration }; },
      gust(dx, duration) { glide = { from: goal, to: goal + dx, duration }; },
    };
  }

  if (typeof document !== "undefined") { scope.ImmigreSnow = engine; return; }
  let snow = null;
  scope.onmessage = ({ data: [name, ...args] }) => {
    if (name === "start") snow = engine(...args);
    else snow?.[name](...args);
  };
})(self);
