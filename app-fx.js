/* Visual effects only: holographic passport tilt and reaction bursts. No data or navigation logic. */
(() => {
  "use strict";

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    || document.documentElement.classList.contains("app-reduced-motion");
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // Passport: the preview card tilts with the finger, the mouse or (Android) the phone, with a moving sheen.
  function setupPassportHolo() {
    const card = document.getElementById("hubPassportPreview");
    if (!card || card.dataset.holo === "1") return;
    card.dataset.holo = "1";
    card.classList.add("is-holo", "is-holo-idle");
    const sheen = document.createElement("i");
    sheen.className = "passport-holo-sheen";
    sheen.setAttribute("aria-hidden", "true");
    card.append(sheen);

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;
    let idleTimer = 0;
    let visible = false;

    const render = () => {
      frame = 0;
      current.x += (target.x - current.x) * 0.16;
      current.y += (target.y - current.y) * 0.16;
      card.style.setProperty("--holo-x", current.x.toFixed(3));
      card.style.setProperty("--holo-y", current.y.toFixed(3));
      if (Math.abs(target.x - current.x) > 0.002 || Math.abs(target.y - current.y) > 0.002) frame = requestAnimationFrame(render);
    };
    const tilt = (x, y) => {
      if (reducedMotion()) return;
      target.x = clamp(x, -1, 1);
      target.y = clamp(y, -1, 1);
      card.classList.remove("is-holo-idle");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { tilt(0, 0); card.classList.add("is-holo-idle"); }, 2600);
      if (!frame) frame = requestAnimationFrame(render);
    };

    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tilt(((event.clientX - rect.left) / rect.width) * 2 - 1, ((event.clientY - rect.top) / rect.height) * 2 - 1);
    }, { passive: true });
    ["pointerleave", "pointercancel"].forEach((type) => card.addEventListener(type, () => tilt(0, 0), { passive: true }));

    // iOS asks for a motion permission prompt: the finger and the idle sheen are enough there.
    const gyroscope = typeof window.DeviceOrientationEvent !== "undefined" && typeof window.DeviceOrientationEvent.requestPermission !== "function";
    const onOrientation = (event) => {
      if (event.gamma == null || event.beta == null) return;
      tilt(event.gamma / 22, (event.beta - 40) / 22);
    };
    const setVisible = (next) => {
      if (next === visible) return;
      visible = next;
      if (!gyroscope) return;
      if (visible) window.addEventListener("deviceorientation", onOrientation, { passive: true });
      else window.removeEventListener("deviceorientation", onOrientation);
    };
    if (typeof IntersectionObserver === "function") {
      new IntersectionObserver((entries) => setVisible(entries.some((entry) => entry.isIntersecting))).observe(card);
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) setVisible(false); });
  }

  // Reactions: KEUR pops with hearts, OUIN OUIN wobbles with tears. Drawn in a fixed layer so the
  // button can be re-rendered by the feed without cutting the animation.
  function reactionBurst(button) {
    if (!button || reducedMotion()) return;
    if (!/^toggle-(?:post|comment)-reaction$/.test(button.dataset.action || "")) return;
    if (button.classList.contains("is-active")) return;
    const kind = button.dataset.reaction === "keur" ? "keur" : "ouin";
    const rect = button.getBoundingClientRect();
    if (!rect.width) return;
    const layer = document.createElement("div");
    layer.className = `app-fx-burst app-fx-${kind}`;
    layer.setAttribute("aria-hidden", "true");
    layer.style.left = `${rect.left + rect.width / 2}px`;
    layer.style.top = `${rect.top + rect.height / 2}px`;
    const icon = button.querySelector("img");
    if (icon) {
      const ghost = document.createElement("img");
      ghost.className = "app-fx-ghost";
      ghost.src = icon.currentSrc || icon.src;
      ghost.alt = "";
      layer.append(ghost);
    }
    const count = kind === "keur" ? 8 : 5;
    for (let index = 0; index < count; index += 1) {
      const particle = document.createElement("i");
      const angle = kind === "keur"
        ? (-90 + (index - (count - 1) / 2) * 24 + (Math.random() * 12 - 6)) * Math.PI / 180
        : (60 + index * 15 + Math.random() * 10) * Math.PI / 180;
      const distance = kind === "keur" ? 34 + Math.random() * 22 : 22 + Math.random() * 14;
      particle.style.setProperty("--fx-x", `${Math.cos(angle) * distance}px`);
      particle.style.setProperty("--fx-y", `${Math.sin(angle) * distance}px`);
      particle.style.setProperty("--fx-r", `${Math.round(Math.random() * 50 - 25)}deg`);
      particle.style.setProperty("--fx-delay", `${index * 18}ms`);
      layer.append(particle);
    }
    document.body.append(layer);
    setTimeout(() => layer.remove(), 950);
    try { navigator.vibrate?.(kind === "keur" ? 12 : [8, 40, 8]); } catch {}
  }

  window.ImmigreFx = { reactionBurst };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupPassportHolo, { once: true });
  else setupPassportHolo();
})();
