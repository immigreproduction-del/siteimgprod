/* Le virevoltant (boule d'herbe sèche), le même dans tout le désert : une boule creuse et irrégulière de brindilles
   emmêlées, les branches du fond plus sombres, quelques pointes qui dépassent. Dessiné une fois, tourné ensuite. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const SIZE = 256;
  const R = 96;
  const sprites = new Map();

  function sprite(variant) {
    if (sprites.has(variant)) return sprites.get(variant);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const c = canvas.getContext("2d");
    c.translate(SIZE / 2, SIZE / 2);
    c.lineCap = "round";
    const layers = [
      { n: 30, color: "#5a3d22", width: 3, reach: 0.92 },
      { n: 24, color: "#94693a", width: 2.6, reach: 1 },
      { n: 14, color: "#c79f62", width: 2, reach: 0.96 },
    ];
    // Chaque couche : le trait d'encre d'abord, la brindille par-dessus, avec les mêmes tirages.
    for (const layer of layers) {
      for (const pass of [0, 1]) {
        let seed = (variant + 1) * 7919 + layer.n * 131;
        const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        c.strokeStyle = pass ? layer.color : "rgba(42, 26, 18, .75)";
        c.lineWidth = pass ? layer.width : layer.width + 1.8;
        for (let i = 0; i < layer.n; i += 1) {
          // Un arc de grand cercle : c'est ce qui donne le volume d'une sphère.
          const turn = random() * TAU;
          const flat = 0.15 + random() * 0.85;
          const from = random() * TAU;
          const span = 1 + random() * 2;
          const size = R * layer.reach * (0.82 + random() * 0.18);
          c.beginPath();
          c.ellipse(0, 0, size, size * flat, turn, from, from + span);
          c.stroke();
          // Ses rameaux : de petites pointes qui partent vers l'extérieur.
          for (let j = 0; j < 3; j += 1) {
            const a = from + span * random();
            const px = Math.cos(a) * size;
            const py = Math.sin(a) * size * flat;
            const x = px * Math.cos(turn) - py * Math.sin(turn);
            const y = px * Math.sin(turn) + py * Math.cos(turn);
            const out = Math.atan2(y, x) + (random() - 0.5) * 1.5;
            const long = 8 + random() * 22;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + Math.cos(out) * long, y + Math.sin(out) * long);
            c.stroke();
          }
        }
      }
    }
    sprites.set(variant, canvas);
    return canvas;
  }

  // x, y : le centre de la boule ; r : son rayon ; spin : sa rotation.
  function draw(c, x, y, r, spin, seed = 0) {
    const size = (r * SIZE) / R;
    c.save();
    c.translate(x, y);
    c.rotate(spin);
    c.drawImage(sprite(Math.abs(seed) % 3), -size / 2, -size / 2, size, size);
    c.restore();
  }

  window.Virevoltant = { draw };
})();
