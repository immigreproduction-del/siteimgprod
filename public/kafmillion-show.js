/* Qui veut gagner des Kafpoints : mise en scène télé (icônes de jokers, pyramide, montée des gains,
   confettis, chèque géant, vibrations). Ne touche jamais aux règles : tout suit les états du jeu. */
(() => {
  "use strict";

  const game = document.getElementById("kqmGame");
  if (!game) return;
  const $ = (selector, root = game) => root.querySelector(selector);
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);

  // Jokers: the oval icons of the show instead of text glyphs.
  const ICONS = {
    phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>`,
    audience: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zm-6.5 1.2a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm13 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 12.6c-3 0-6 1.5-6 3.7V19h12v-2.7c0-2.2-3-3.7-6-3.7zm-6.6.9c-2.4.1-4.4 1.3-4.4 2.9V19h3.4v-2.7c0-1 .4-2 1-2.8zm13.2 0c.6.8 1 1.8 1 2.8V19H23v-2.6c0-1.6-2-2.8-4.4-2.9z"/></svg>`,
  };
  const phoneIcon = $("#kqmPhone > span");
  if (phoneIcon) phoneIcon.innerHTML = ICONS.phone;
  const audienceIcon = $("#kqmAudienceButton > span");
  if (audienceIcon) audienceIcon.innerHTML = ICONS.audience;

  // Pyramid: on phones it becomes a drawer opened from the question counter.
  const counter = $(".kqm-question-counter");
  if (counter) {
    counter.setAttribute("role", "button");
    counter.setAttribute("tabindex", "0");
    counter.setAttribute("aria-label", "Voir la pyramide des gains");
    counter.insertAdjacentHTML("beforeend", `<i class="kqm-pyramid-hint" aria-hidden="true"></i>`);
    const toggle = () => {
      const open = !game.classList.contains("is-ladder-open");
      game.classList.toggle("is-ladder-open", open);
      if (open) haptic("light");
    };
    counter.addEventListener("click", toggle);
    counter.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(); } });
    game.addEventListener("click", (event) => {
      if (!game.classList.contains("is-ladder-open") || event.target.closest(".kqm-question-counter")) return;
      game.classList.remove("is-ladder-open");
    });
  }

  // Climb: after a good answer, the pyramid rises to the amount just won, like on TV.
  function readLadder() {
    return [...game.querySelectorAll("#kqmLadder li")].map((item) => ({
      label: item.querySelector("strong")?.textContent || "",
      number: item.querySelector("span")?.textContent || "",
      safe: item.classList.contains("is-safe"),
      current: item.classList.contains("is-current"),
    }));
  }

  function amountOf(label) {
    return Number(String(label).replace(/[^\d]/g, "")) || 0;
  }

  let climb = null;
  function showClimb() {
    hideClimb();
    const rows = readLadder().filter((row) => row.number !== "—");
    const target = rows.findIndex((row) => row.current);
    if (target < 0) return;
    // First tier (1 → 20 KP): no pyramid, the game moves straight on. It shows from 40 KP.
    if (amountOf(rows[target].label) < 40) return;
    const from = Math.min(rows.length - 1, target + 1);
    const node = document.createElement("div");
    node.className = "kqm-climb";
    node.setAttribute("aria-hidden", "true");
    node.innerHTML = `<div class="kqm-climb-card"><small>BONNE RÉPONSE</small><strong class="kqm-climb-amount">${rows[from] && from !== target ? rows[from].label : "0 KP"}</strong>
      <ol>${rows.map((row, index) => `<li style="--row:${rows.length - index}" class="${row.safe ? "is-safe" : ""}${index > target ? " is-passed" : ""}"><span>${row.number}</span><b>${row.label}</b></li>`).join("")}<i class="kqm-climb-marker"></i></ol></div>`;
    game.append(node);
    climb = { node, timers: [] };
    const list = node.querySelector("ol");
    const marker = node.querySelector(".kqm-climb-marker");
    const items = [...list.querySelectorAll("li")];
    const place = (index) => {
      const item = items[index];
      if (!item) return;
      marker.style.transform = `translateY(${item.offsetTop}px)`;
      marker.style.height = `${item.offsetHeight}px`;
    };
    place(from);
    requestAnimationFrame(() => node.classList.add("is-visible"));
    climb.timers.push(setTimeout(() => {
      node.classList.add("is-rising");
      place(target);
      items[target]?.classList.add("is-reached");
      countUp(node.querySelector(".kqm-climb-amount"), amountOf(rows[from]?.label), amountOf(rows[target].label));
      haptic("success");
    }, reducedMotion() ? 0 : 380));
  }

  function countUp(node, start, end) {
    if (!node) return;
    if (reducedMotion() || end <= start) { node.textContent = `${end.toLocaleString("fr-FR")} KP`; return; }
    const startedAt = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / 700);
      const eased = 1 - (1 - progress) ** 3;
      node.textContent = `${Math.round(start + (end - start) * eased).toLocaleString("fr-FR")} KP`;
      if (progress < 1 && climb) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function hideClimb() {
    if (!climb) return;
    climb.timers.forEach(clearTimeout);
    const { node } = climb;
    climb = null;
    node.classList.remove("is-visible");
    setTimeout(() => node.remove(), 260);
  }

  // Gold confetti for milestones and the final victory.
  function confetti(container, count = 34) {
    if (!container || reducedMotion()) return;
    container.querySelectorAll(".kqm-confetti").forEach((piece) => piece.remove());
    const colors = ["#ffe08a", "#f5c85b", "#fff6d1", "#d99a2b", "#8fd0ff"];
    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement("i");
      piece.className = "kqm-confetti";
      piece.style.setProperty("--x", `${Math.random() * 100}%`);
      piece.style.setProperty("--drift", `${(Math.random() - .5) * 140}px`);
      piece.style.setProperty("--spin", `${(Math.random() - .5) * 1080}deg`);
      piece.style.setProperty("--delay", `${Math.random() * 600}ms`);
      piece.style.setProperty("--duration", `${1800 + Math.random() * 1400}ms`);
      piece.style.background = colors[index % colors.length];
      container.append(piece);
    }
    setTimeout(() => container.querySelectorAll(".kqm-confetti").forEach((piece) => piece.remove()), 4000);
  }

  // Giant cheque for the 1 000 KP winner.
  function decorateFinalResult() {
    const card = $(".kqm-final-result-card");
    if (!card) return;
    card.querySelector(".kqm-cheque")?.remove();
    if (!["finalAnswerCorrect", "finalVictory", "victory"].includes(game.dataset.phase)) return;
    const name = ($("#kqmFinalPlayer")?.textContent || "Candidat").trim();
    const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
    card.insertAdjacentHTML("beforeend", `<div class="kqm-cheque"><header><small>BANQUE DES KAFPOINTS</small><em>${date}</em></header><p>Payez à l'ordre de <b></b></p><strong>1 000 KAFPOINTS</strong><span>Mille Kafpoints</span><footer><i>Mr SkyJames</i></footer></div>`);
    card.querySelector(".kqm-cheque b").textContent = name;
    confetti($("#kqmFinalResult"), 60);
    haptic("success");
  }

  // The question appears like a TV graphic.
  const questionText = $("#kqmQuestionText");
  if (questionText) {
    new MutationObserver(() => {
      if (reducedMotion()) return;
      questionText.classList.remove("is-revealing");
      void questionText.offsetWidth;
      questionText.classList.add("is-revealing");
    }).observe(questionText, { childList: true, characterData: true, subtree: true });
  }

  // Heartbeat on the final answer.
  let heartbeat = 0;
  function setHeartbeat(on) {
    clearInterval(heartbeat);
    heartbeat = on ? setInterval(() => haptic("light"), 900) : 0;
  }

  let previousPhase = game.dataset.phase;
  new MutationObserver(() => {
    const phase = game.dataset.phase;
    if (phase === previousPhase) return;
    previousPhase = phase;
    if (phase === "correct") showClimb();
    else hideClimb();
    if (phase === "wrong" || phase === "finalAnswerWrong" || phase === "abandonWrong") haptic("medium");
    if (phase === "answerSelected" || phase === "suspense") haptic("light");
    setHeartbeat(phase === "finalSuspense" || phase === "finalSilence");
    if (phase === "milestone") { confetti($("#kqmMilestone")); haptic("success"); }
    if (phase !== "question" && phase !== "answering") game.classList.remove("is-ladder-open");
  }).observe(game, { attributes: true, attributeFilter: ["data-phase"] });

  const finalResult = $("#kqmFinalResult");
  if (finalResult) {
    new MutationObserver(() => { if (!finalResult.hidden) decorateFinalResult(); }).observe(finalResult, { attributes: true, attributeFilter: ["hidden"] });
  }
})();

/* Jokers : mise en scène de chaque joker (50:50, appel à un ami, vote du public). */
(() => {
  "use strict";

  const game = document.getElementById("kqmGame");
  const overlay = document.getElementById("kqmJokerSequence");
  if (!game || !overlay) return;
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const JOKERS = { kqmFifty: "fifty", kqmPhone: "phone", kqmAudienceButton: "audience" };

  // Which joker is running: noted on tap, confirmed when the game enters its lifeline phase.
  let pendingJoker = "";
  game.addEventListener("click", (event) => {
    const button = event.target.closest("#kqmFifty, #kqmPhone, #kqmAudienceButton");
    if (button && !button.disabled && !button.classList.contains("is-used")) pendingJoker = JOKERS[button.id];
  }, true);
  new MutationObserver(() => {
    if (game.dataset.phase === "lifeline") {
      if (pendingJoker) { game.dataset.joker = pendingJoker; haptic("medium"); }
      pendingJoker = "";
    } else if (game.dataset.phase !== "lifeline" && game.dataset.joker && overlay.hidden) {
      delete game.dataset.joker;
    }
  }).observe(game, { attributes: true, attributeFilter: ["data-phase"] });

  // Decorations living inside the joker overlay; CSS shows the one of the running joker.
  const stage = overlay.querySelector(":scope > div");
  const keypad = Array.from({ length: 60 }, () => `<i style="--blink:${(Math.random() * 1.6).toFixed(2)}s;--speed:${(.5 + Math.random() * .9).toFixed(2)}s"></i>`).join("");
  stage?.insertAdjacentHTML("afterbegin", `
    <div class="kqm-fx-fifty" aria-hidden="true"><b class="is-left">50</b><em>:</em><b class="is-right">50</b><i></i></div>
    <div class="kqm-fx-call" aria-hidden="true"><div class="kqm-fx-call-rings"><i></i><i></i><i></i></div><div class="kqm-fx-call-state">Appel en cours</div><time class="kqm-fx-call-timer">00:00</time><div class="kqm-fx-call-buttons"><i class="is-mute"></i><i class="is-hang"></i><i class="is-speaker"></i></div></div>
    <div class="kqm-fx-vote" aria-hidden="true"><div class="kqm-fx-keypad">${keypad}</div><div class="kqm-fx-vote-label">Les boîtiers de vote sont ouverts</div></div>`);

  // Call timer: counts the seconds of the call, like a phone screen.
  const timer = overlay.querySelector(".kqm-fx-call-timer");
  const callState = overlay.querySelector(".kqm-fx-call-state");
  let callStarted = 0;
  let callInterval = 0;
  const image = document.getElementById("kqmJokerSequenceImage");
  const syncCall = () => {
    const connected = !overlay.hidden && game.dataset.joker === "phone" && image && !image.hidden;
    overlay.classList.toggle("is-connected", connected);
    if (connected && !callInterval) {
      callStarted = Date.now();
      haptic("light");
      if (callState) callState.textContent = "Connecté";
      callInterval = setInterval(() => {
        const seconds = Math.floor((Date.now() - callStarted) / 1000);
        if (timer) timer.textContent = `00:${String(seconds).padStart(2, "0")}`;
      }, 250);
    } else if (!connected && callInterval) {
      clearInterval(callInterval);
      callInterval = 0;
      if (timer) timer.textContent = "00:00";
      if (callState) callState.textContent = "Appel en cours";
    }
  };
  new MutationObserver(syncCall).observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
  if (image) new MutationObserver(syncCall).observe(image, { attributes: true, attributeFilter: ["hidden", "src"] });

  // The friend's answer: a call card. It takes the presenter's place so the answers never need a scroll.
  // (No countdown bar: nothing happened when it ran out.)
  const hint = document.getElementById("kqmFriendHint");
  if (hint) {
    const syncHint = () => {
      const visible = !hint.hidden;
      if (game.classList.contains("has-friend-hint") !== visible) game.classList.toggle("has-friend-hint", visible);
      if (visible && !hint.dataset.buzzed) { hint.dataset.buzzed = "1"; haptic("light"); }
      if (!visible && hint.dataset.buzzed) delete hint.dataset.buzzed;
    };
    new MutationObserver(syncHint).observe(hint, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  }

  // Public vote: bars rise one after the other and the percentages count up.
  const chart = document.getElementById("kqmAudience");
  if (chart) {
    new MutationObserver(() => {
      if (chart.hidden || chart.classList.contains("is-pending") || chart.dataset.counted === chart.innerHTML.length + "") return;
      const labels = [...chart.querySelectorAll(":scope > div:not(.is-eliminated) > b")];
      const targets = labels.map((label) => Number.parseInt(label.textContent, 10) || 0);
      const best = Math.max(...targets);
      chart.querySelectorAll(":scope > div").forEach((column, index) => column.style.setProperty("--bar-delay", `${index * 420}ms`));
      labels.forEach((label, index) => label.parentElement.classList.toggle("is-top", targets[index] === best && best > 0));
      chart.dataset.counted = chart.innerHTML.length + "";
      haptic("success");
      if (reducedMotion()) return;
      const startedAt = performance.now();
      const step = (now) => {
        const progress = Math.min(1, (now - startedAt) / 2600);
        const eased = 1 - (1 - progress) ** 3;
        labels.forEach((label, index) => { label.textContent = `${Math.round(targets[index] * eased)}%`; });
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }).observe(chart, { childList: true, attributes: true, attributeFilter: ["hidden", "class"] });
  }
})();

/* Habillage télé avant chaque question : bandeau « QUESTION 9 · POUR 75 KP » qui traverse l'écran. */
(() => {
  "use strict";

  const game = document.getElementById("kqmGame");
  if (!game) return;
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");
  let lastQuestion = "";
  new MutationObserver(() => {
    if (game.dataset.phase !== "questionEntering" || game.dataset.final === "true" || reducedMotion()) return;
    const number = (document.getElementById("kqmQuestionCounter")?.textContent || "").split("/")[0].trim();
    if (!number || number === lastQuestion) return;
    lastQuestion = number;
    const gain = document.getElementById("kqmCurrentGain")?.textContent || "";
    const palier = document.getElementById("kqmCurrentPalier")?.textContent || "";
    game.querySelector(".kqm-qcard")?.remove();
    const card = document.createElement("div");
    card.className = "kqm-qcard";
    card.setAttribute("aria-hidden", "true");
    card.innerHTML = `<div><small></small><strong></strong><em></em></div>`;
    card.querySelector("small").textContent = palier;
    card.querySelector("strong").textContent = `QUESTION ${number}`;
    card.querySelector("em").textContent = gain ? `POUR ${gain}` : "";
    game.append(card);
    setTimeout(() => card.remove(), 1500);
  }).observe(game, { attributes: true, attributeFilter: ["data-phase"] });
  game.addEventListener("click", () => { if (game.dataset.screen === "menu") lastQuestion = ""; }, true);
})();
