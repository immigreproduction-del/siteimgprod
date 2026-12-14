/* Le clavier du studio. Le décor gère l'assise, le son et le relais des notes. */
(() => {
  "use strict";

  const octaves = [
    { name: "Grave", first: 48 },
    { name: "Médium", first: 60 },
    { name: "Aigu", first: 72 },
  ];
  const white = [
    ["Do", 0, "S"], ["Ré", 2, "D"], ["Mi", 4, "F"], ["Fa", 5, "G"],
    ["Sol", 7, "H"], ["La", 9, "J"], ["Si", 11, "K"], ["Do", 12, "L"],
  ];
  const black = [
    ["Do♯", 1, "E", 1], ["Ré♯", 3, "R", 2], ["Fa♯", 6, "Y", 4],
    ["Sol♯", 8, "U", 5], ["La♯", 10, "I", 6],
  ];
  const keyboard = new Map();
  const fingers = new Map();
  const flashes = new Map();
  let panel, range, status;
  let octave = 1;
  let playNote = null;
  let stand = null;

  function strike(key) {
    if (!playNote) return;
    const midi=octaves[octave].first+Number(key.dataset.note);
    window.WorldCarnet?.piano(midi);
    playNote(midi);
    key.classList.add("is-played");
    clearTimeout(flashes.get(key));
    flashes.set(key, setTimeout(() => {
      key.classList.remove("is-played");
      flashes.delete(key);
    }, 140));
  }

  function close() {
    if (!panel?.open) return;
    playNote = null;
    fingers.clear();
    for (const [key, timer] of flashes) {
      clearTimeout(timer);
      key.classList.remove("is-played");
    }
    flashes.clear();
    panel.close();
    stand?.();
    stand = null;
  }

  function makeKey([name, note, shortcut, afterWhite]) {
    const key = document.createElement("button");
    key.type = "button";
    key.className = "studio-piano-key";
    if (afterWhite) {
      key.classList.add("is-sharp");
      key.style.left = `${afterWhite * 12.5}%`;
    }
    key.dataset.note = String(note);
    key.setAttribute("aria-label", note === 12 ? "Do à l’octave" : name);
    key.setAttribute("aria-keyshortcuts", shortcut);
    const label = document.createElement("span");
    label.textContent = name;
    const binding = document.createElement("kbd");
    binding.textContent = shortcut;
    binding.setAttribute("aria-hidden", "true");
    key.append(label, binding);
    key.addEventListener("click", (event) => {
      if (event.detail === 0) strike(key);
    });
    keyboard.set(shortcut, key);
    return key;
  }

  function build() {
    panel = document.createElement("dialog");
    panel.className = "studio-piano";
    panel.setAttribute("aria-labelledby", "studioPianoTitle");
    panel.innerHTML = `
      <header class="studio-piano-head">
        <div>
          <h2 id="studioPianoTitle">Piano du Studio</h2>
          <p class="studio-piano-status" role="status"></p>
        </div>
        <button type="button" class="studio-piano-close" aria-label="Fermer le piano" autofocus>×</button>
      </header>
      <div class="studio-piano-range" role="group" aria-label="Octave"></div>
      <div class="studio-piano-board" role="group" aria-label="Touches du piano"></div>
    `;
    status = panel.querySelector(".studio-piano-status");
    range = panel.querySelector(".studio-piano-range");
    octaves.forEach(({ name }, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.setAttribute("aria-pressed", String(index === octave));
      button.addEventListener("click", () => {
        range.children[octave].setAttribute("aria-pressed", "false");
        octave = index;
        button.setAttribute("aria-pressed", "true");
      });
      range.append(button);
    });

    const board = panel.querySelector(".studio-piano-board");
    board.append(...white.map(makeKey), ...black.map(makeKey));
    const pointAt = (event) => {
      const key = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-note]");
      return board.contains(key) ? key : null;
    };
    board.addEventListener("pointerdown", (event) => {
      const key = event.target.closest("[data-note]");
      if (event.button !== 0 || !key) return;
      event.preventDefault();
      board.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, key);
      strike(key);
    });
    board.addEventListener("pointermove", (event) => {
      if (!fingers.has(event.pointerId)) return;
      const key = pointAt(event);
      if (key === fingers.get(event.pointerId)) return;
      fingers.set(event.pointerId, key);
      if (key) strike(key);
    });
    board.addEventListener("lostpointercapture", (event) => fingers.delete(event.pointerId));
    board.addEventListener("contextmenu", (event) => event.preventDefault());
    panel.querySelector(".studio-piano-close").addEventListener("click", close);
    panel.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
    panel.addEventListener("click", (event) => {
      if (event.target !== panel) return;
      const { left, right, top, bottom } = panel.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
    });
    panel.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const key = keyboard.get(event.key.toUpperCase());
      if (!key) return;
      event.preventDefault();
      if (!event.repeat) strike(key);
    });
    document.body.append(panel);
  }

  function open(onNote, onClose, online) {
    if (!panel) build();
    if (panel.open) return;
    playNote = onNote;
    stand = onClose;
    panel.showModal();
    sharing(online);
  }

  function sharing(online) {
    if (!panel?.open) return;
    const text = online ? "Les joueurs dans le Studio t’entendent." : "Hors ligne · tu joues pour toi.";
    if (status.textContent !== text) status.textContent = text;
  }

  window.WorldStudioPiano = { open, close, sharing, isOpen: () => Boolean(panel?.open) };
})();
