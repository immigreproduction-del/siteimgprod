(() => {
  "use strict";
  const forms = ".app-comment-form,.social-comment-form";
  const escape = value => String(value || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const key = form => `${form.dataset.postId || form.dataset.socialCommentForm || ""}:${form.dataset.parentCommentId || "root"}`;
  const storageKey = "immigre-comment-drafts-v1";
  let owner = () => "", activeOwner = "";
  function drafts() { try { return JSON.parse(sessionStorage.getItem(storageKey) || "{}"); } catch { return {}; } }
  function save(form) {
    if (!owner()) return;
    const values = drafts(), id = `${owner()}:${key(form)}`;
    const text = form.querySelector('[name="body"]')?.value || "";
    if (text) values[id] = { text: text.slice(0, 500), at: Date.now() }; else delete values[id];
    const recent = Object.fromEntries(Object.entries(values).filter(([, value]) => Date.now() - value.at < 86400000).sort((a, b) => b[1].at - a[1].at).slice(0, 50));
    try { sessionStorage.setItem(storageKey, JSON.stringify(recent)); } catch {}
  }
  // Un fil contient des centaines de formulaires de réponse, presque jamais ouverts, et le navigateur les réexamine tous
  // à chaque changement (plus d'une seconde sur un téléphone modeste). Leurs champs attendent donc dans un <template>.
  function wake(form) {
    const fields = form?.querySelector(":scope > template[data-fields]");
    if (fields) fields.replaceWith(fields.content);
    return form;
  }
  function hydrate(root) {
    const values = drafts();
    root.querySelectorAll(forms).forEach(form => {
      if (form.dataset.draftHydrated) return;
      form.dataset.draftHydrated = "true";
      const draft = values[`${owner()}:${key(form)}`];
      if (draft) wake(form);
      const input = form.querySelector('[name="body"]');
      if (input && !input.value && draft && Date.now() - draft.at < 86400000) input.value = draft.text;
      if (input?.value) {
        if (form.dataset.parentCommentId) { form.hidden = false; form.classList.remove("is-hidden"); }
        for (let parent = form.parentElement; parent && parent !== root; parent = parent.parentElement) { if (parent.tagName === "DETAILS") parent.open = true; }
      }
    });
  }
  function detailKey(details) {
    return details.dataset.discussionKey || `${details.closest('[data-app-post],[data-social-post]')?.getAttribute('data-app-post') || details.closest('[data-social-post]')?.dataset.socialPost || ""}:comments`;
  }
  // Move live form/player nodes into the refreshed markup: their microphone,
  // attachment WeakMaps, focus and playback belong to the node, not its HTML.
  function render(root, html) {
    if (!root) return;
    const nextOwner = String(owner() || "");
    const retain = nextOwner === activeOwner;
    activeOwner = nextOwner;
    const previous = new Map(), players = new Map(), opened = new Set(), expanded = new Set();
    const postKey = node => node.closest('[data-app-post],[data-social-post]')?.getAttribute('data-app-post') || node.closest('[data-social-post]')?.dataset.socialPost || "";
    const focused = root.contains(document.activeElement) ? document.activeElement : null;
    const selection = focused && typeof focused.selectionStart === "number" ? [focused.selectionStart, focused.selectionEnd] : null;
    if (retain) {
      root.querySelectorAll(forms).forEach(form => { save(form); form.dataset.draftHydrated = "true"; const id = key(form); if (!previous.has(id)) previous.set(id, []); previous.get(id).push(form); });
      root.querySelectorAll("details.app-comments[open],details.social-comments[open],details[data-discussion-key][open]").forEach(detail => opened.add(detailKey(detail)));
      root.querySelectorAll(".social-readable-text.is-expanded").forEach(node => expanded.add(postKey(node)));
      root.querySelectorAll("[data-voice-player]").forEach(player => { const src = player.querySelector("audio")?.getAttribute("src"); if (!src || player.closest(forms)) return; if (!players.has(src)) players.set(src, []); players.get(src).push(player); });
    }
    const template = document.createElement("template"); template.innerHTML = html;
    template.content.querySelectorAll(forms).forEach(form => { const old = previous.get(key(form))?.shift(); if (old) form.replaceWith(old); });
    template.content.querySelectorAll("[data-voice-player]").forEach(player => { if (player.closest(forms)) return; const old = players.get(player.querySelector("audio")?.getAttribute("src"))?.shift(); if (old) player.replaceWith(old); });
    root.replaceChildren(template.content);
    root.querySelectorAll("details").forEach(detail => { if (opened.has(detailKey(detail))) detail.open = true; });
    root.querySelectorAll(".social-readable-text").forEach(node => { if (expanded.has(postKey(node))) { node.classList.add("is-expanded"); const button = node.querySelector("[data-social-text-expand]"); button.setAttribute("aria-expanded", "true"); button.textContent = "Voir moins"; } });
    hydrate(root);
    if (focused?.isConnected) { focused.focus({ preventScroll: true }); if (selection) focused.setSelectionRange(...selection); }
  }
  function fold(parts, id) {
    if (parts.length <= 3) return parts.join("");
    return `${parts.slice(0, 3).join("")}<details class="social-more-replies" data-discussion-key="${escape(id)}"><summary>Voir les ${parts.length - 3} autres réponses</summary><div>${parts.slice(3).join("")}</div></details>`;
  }
  function text(raw, html) {
    if (String(raw || "").length < 320 && String(raw || "").split("\n").length < 7) return html;
    return `<span class="social-readable-text"><span class="social-text-content">${html}</span><button type="button" class="social-text-expand" data-social-text-expand aria-expanded="false">Voir plus</button></span>`;
  }
  function status(form, phase, message) {
    let node = form.querySelector("[data-comment-feedback]");
    if (!node) { node = document.createElement("p"); node.className = "social-comment-feedback"; node.dataset.commentFeedback = ""; form.append(node); }
    node.dataset.phase = phase; node.setAttribute("role", phase === "error" ? "alert" : "status");
    node.replaceChildren(document.createTextNode(message));
    if (phase === "error") { const retry = document.createElement("button"); retry.type = "button"; retry.dataset.commentRetry = ""; retry.textContent = "Réessayer"; node.append(retry); }
    form.setAttribute("aria-busy", String(phase === "sending"));
  }
  function clear(form) {
    const input = form.querySelector('[name="body"]'); if (input) input.value = "";
    save(form);
    form.querySelectorAll(".app-comment-media-preview,.social-comment-media-preview,.app-comment-youtube-preview,.app-emote-input-preview,.social-emote-input-preview").forEach(node => { node.hidden = true; node.replaceChildren(); });
    status(form, "success", "Réponse envoyée.");
  }
  function pending(root, count, accept) {
    const pendingOwner = owner();
    const id = `${root.id}-updates`;
    let button = document.getElementById(id);
    if (!button) { button = document.createElement("button"); button.id = id; button.className = "social-new-posts"; button.type = "button"; root.before(button); }
    button.textContent = count ? `↑ ${count} nouveau${count > 1 ? "x" : ""} post${count > 1 ? "s" : ""}` : "↑ Fil mis à jour";
    button.hidden = false; button.onclick = () => { button.hidden = true; button.onclick = null; if (owner() === pendingOwner) accept(); };
  }
  function hidePending(root) { if (!root) return; const button = document.getElementById(`${root.id}-updates`); if (button) { button.hidden = true; button.onclick = null; } }
  function init(options) { owner = options.owner; activeOwner = String(owner() || ""); }
  document.addEventListener("input", event => { const form = event.target.closest?.(forms); if (form && event.target.name === "body") save(form); });
  document.addEventListener("click", event => {
    const expand = event.target.closest?.("[data-social-text-expand]");
    if (expand) { event.preventDefault(); event.stopPropagation(); const open = expand.getAttribute("aria-expanded") !== "true"; expand.setAttribute("aria-expanded", String(open)); expand.textContent = open ? "Voir moins" : "Voir plus"; expand.closest(".social-readable-text").classList.toggle("is-expanded", open); return; }
    const cancel = event.target.closest?.("[data-cancel-comment-reply]");
    if (cancel) { event.preventDefault(); event.stopPropagation(); const form = cancel.closest(forms); save(form); window.ImmigreVoice?.pauseComment(form); form.hidden = true; form.classList.add("is-hidden"); return; }
    const retry = event.target.closest?.("[data-comment-retry]"); if (retry) retry.closest(forms)?.requestSubmit();
  }, true);
  window.ImmigreSocialComfort = { init, render, fold, text, status, clear, pending, hidePending, hydrate, wake };
})();
