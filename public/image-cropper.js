/* Image cropper for profile pictures and banners: drag to move, pinch or slider to zoom.
   ImmigreCropper.open(file, options) resolves with a JPEG data URL, or rejects with an AbortError. */
(() => {
  "use strict";

  const readImage = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire cette image."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Cette image ne peut pas être utilisée."));
      image.onload = () => resolve(image);
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  function open(file, { modal = false, aspect = 1, round = false, width = 640, height = 640, title = "Recadrer", maxLength = 900000 } = {}) {
    return readImage(file).then((image) => new Promise((resolve, reject) => {
      const useDialog = modal && typeof HTMLDialogElement !== "undefined" && HTMLDialogElement.prototype.showModal;
      const sheet = document.createElement(useDialog ? "dialog" : "div");
      sheet.className = "image-cropper";
      sheet.setAttribute("role", "dialog");
      sheet.setAttribute("aria-modal", "true");
      sheet.setAttribute("aria-label", title);
      sheet.innerHTML = `
        <div class="image-cropper-panel">
          <header><strong>${title}</strong><small>Déplace l'image avec le doigt, pince ou utilise le curseur pour zoomer.</small></header>
          <div class="image-cropper-frame${round ? " is-round" : ""}" style="aspect-ratio:${aspect}"><img alt="" draggable="false" /></div>
          <label class="image-cropper-zoom"><span aria-hidden="true">−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom" /><span aria-hidden="true">+</span></label>
          <div class="image-cropper-actions"><button type="button" data-crop-cancel>Annuler</button><button type="button" class="is-primary" data-crop-confirm>Valider</button></div>
        </div>`;
      document.body.append(sheet);
      if (useDialog) {
        sheet.addEventListener("cancel", event => {
          event.preventDefault();
          sheet.querySelector("[data-crop-cancel]").click();
        });
        sheet.showModal();
      }
      const frame = sheet.querySelector(".image-cropper-frame");
      const view = frame.querySelector("img");
      const slider = sheet.querySelector('input[type="range"]');
      view.src = image.src;

      const state = { zoom: 1, x: 0, y: 0 };
      const frameSize = () => { const rect = frame.getBoundingClientRect(); return { w: rect.width, h: rect.height }; };
      // At zoom 1 the image just covers the frame; x/y are the image centre offsets in frame pixels.
      const baseScale = () => { const { w, h } = frameSize(); return Math.max(w / image.naturalWidth, h / image.naturalHeight); };
      const clampOffsets = () => {
        const { w, h } = frameSize();
        const scale = baseScale() * state.zoom;
        const maxX = Math.max(0, (image.naturalWidth * scale - w) / 2), maxY = Math.max(0, (image.naturalHeight * scale - h) / 2);
        state.x = Math.min(maxX, Math.max(-maxX, state.x));
        state.y = Math.min(maxY, Math.max(-maxY, state.y));
      };
      const render = () => {
        clampOffsets();
        const scale = baseScale() * state.zoom;
        view.style.width = `${image.naturalWidth * scale}px`;
        view.style.height = `${image.naturalHeight * scale}px`;
        view.style.transform = `translate(calc(-50% + ${state.x}px), calc(-50% + ${state.y}px))`;
        slider.value = String(state.zoom);
      };
      if (modal) {
        frame.tabIndex = 0;
        frame.setAttribute("aria-label", "Repositionne l’image avec les flèches");
        frame.addEventListener("keydown", event => {
          const delta = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[event.key];
          if (!delta) return;
          event.preventDefault();
          event.stopPropagation();
          state.x += delta[0];
          state.y += delta[1];
          render();
        });
      }
      if (modal) render();
      else requestAnimationFrame(render);
      window.addEventListener("resize", render);

      const pointers = new Map();
      let pinch = null;
      frame.addEventListener("pointerdown", (event) => { frame.setPointerCapture?.(event.pointerId); pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: state.zoom }; } });
      frame.addEventListener("pointermove", (event) => {
        const previous = pointers.get(event.pointerId);
        if (!previous) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.size === 2 && pinch) {
          const [a, b] = [...pointers.values()];
          state.zoom = Math.min(4, Math.max(1, pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.distance)));
        } else if (pointers.size === 1) {
          state.x += event.clientX - previous.x;
          state.y += event.clientY - previous.y;
        }
        render();
      });
      const lift = (event) => { pointers.delete(event.pointerId); if (pointers.size < 2) pinch = null; };
      frame.addEventListener("pointerup", lift);
      frame.addEventListener("pointercancel", lift);
      frame.addEventListener("wheel", (event) => { event.preventDefault(); state.zoom = Math.min(4, Math.max(1, state.zoom * (event.deltaY < 0 ? 1.08 : 0.92))); render(); }, { passive: false });
      slider.addEventListener("input", () => { state.zoom = Number(slider.value) || 1; render(); });

      const close = () => {
        window.removeEventListener("resize", render);
        if (useDialog) sheet.close();
        sheet.remove();
      };
      sheet.querySelector("[data-crop-cancel]").addEventListener("click", () => { close(); const error = new Error("Recadrage annulé."); error.name = "AbortError"; reject(error); });
      sheet.querySelector("[data-crop-confirm]").addEventListener("click", () => {
        const { w, h } = frameSize();
        const scale = baseScale() * state.zoom;
        // Frame rectangle expressed in source-image pixels.
        const sourceWidth = w / scale, sourceHeight = h / scale;
        const sourceX = image.naturalWidth / 2 - state.x / scale - sourceWidth / 2;
        const sourceY = image.naturalHeight / 2 - state.y / scale - sourceHeight / 2;
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const context = canvas.getContext("2d");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
        let result = "";
        for (const quality of [0.86, 0.78, 0.68, 0.58, 0.5]) {
          result = canvas.toDataURL("image/jpeg", quality);
          if (result.length <= maxLength) break;
        }
        close();
        if (result.length > maxLength) reject(new Error("Cette image reste trop lourde après compression."));
        else resolve(result);
      });
    }));
  }

  window.ImmigreCropper = { open };
})();
