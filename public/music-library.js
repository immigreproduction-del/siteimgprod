/* Shared catalogue controls; playback remains owned by each existing player. */
(() => {
  const libraries = new WeakMap();
  const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
  const applyLayout = (grid, library) => {
    const list = library.layout === "list";
    grid.dataset.musicLayout = list ? "list" : "grid";
    grid.classList.toggle("is-list-layout", list);
    grid.classList.toggle("is-grid-layout", !list);
    // The inline column rule is intentional: it keeps the control reliable in
    // Capacitor/PWA shells even when an older stylesheet is still resident.
    if (list) grid.style.setProperty("grid-template-columns", "minmax(0, 1fr)", "important");
    else grid.style.removeProperty("grid-template-columns");
    library.toolbar.querySelectorAll("[data-layout]").forEach((button) => {
      const active = button.dataset.layout === library.layout;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  };
  window.ImmigreMusicLibrary = {
    select(grid, tracks, redraw, searchInput) {
      let library = libraries.get(grid);
      if (!library) {
        let layout = "grid";
        try { layout = localStorage.getItem("immigre-music-layout") === "list" ? "list" : "grid"; } catch {}
        const toolbar = document.createElement("div");
        toolbar.className = "music-library-tools";
        toolbar.innerHTML = `${searchInput ? "" : '<label>Rechercher<input type="search" placeholder="Titre ou artiste" aria-label="Rechercher un titre ou un artiste"></label>'}<div role="group" aria-label="Présentation des titres"><button type="button" data-layout="grid">▦ Mosaïque</button><button type="button" data-layout="list">☷ Lignes</button></div>`;
        const pagination = document.createElement("nav");
        pagination.className = "music-library-pages";
        pagination.setAttribute("aria-label", "Pages du catalogue musical");
        grid.before(toolbar); grid.after(pagination);
        library = { page: 1, layout, signature: "", toolbar, pagination, search: searchInput || toolbar.querySelector("input") };
        libraries.set(grid, library);
        library.search.placeholder = "Titre ou artiste";
        library.search.setAttribute("aria-label", "Rechercher un titre ou un artiste");
        if (!searchInput) library.search.addEventListener("input", () => { library.page = 1; redraw(); });
        toolbar.querySelectorAll("[data-layout]").forEach((button) => button.addEventListener("click", () => {
          const nextLayout = button.dataset.layout === "list" ? "list" : "grid";
          if (library.layout === nextLayout) { applyLayout(grid, library); return; }
          library.layout = nextLayout;
          library.page = 1;
          try { localStorage.setItem("immigre-music-layout", library.layout); } catch {}
          applyLayout(grid, library);
          redraw();
          window.requestAnimationFrame(() => applyLayout(grid, library));
        }));
        pagination.addEventListener("click", event => {
          const button = event.target.closest("[data-music-page]");
          if (!button || button.disabled) return;
          library.page = Number(button.dataset.musicPage); redraw();
          toolbar.scrollIntoView({ block: "start", behavior: "instant" });
          pagination.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
        });
        const syncVisibility = () => { toolbar.hidden = grid.hidden; pagination.hidden = grid.hidden; };
        new MutationObserver(syncVisibility).observe(grid, { attributes: true, attributeFilter: ["hidden"] });
        syncVisibility();
      }
      const query = normalize(library.search.value.trim());
      const filtered = tracks.filter(track => normalize(`${track.title} ${track.account || ""} ${track.album || ""}`).includes(query));
      const signature = query + "|" + filtered.map(track => track.id).join("|");
      if (signature !== library.signature) { library.page = 1; library.signature = signature; }
      const pages = Math.max(1, Math.ceil(filtered.length / 12));
      library.page = Math.min(library.page, pages);
      applyLayout(grid, library);
      const pageButton = (page, label, disabled = false) => `<button type="button" data-music-page="${page}" ${disabled ? "disabled" : ""} ${page === library.page && typeof label === "number" ? 'aria-current="page"' : ""} aria-label="${typeof label === "number" ? `Page ${page}` : label}">${label}</button>`;
      const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter(page => page === 1 || page === pages || Math.abs(page - library.page) <= 1);
      let previous = 0;
      library.pagination.innerHTML = `<span role="status">${filtered.length ? `${(library.page - 1) * 12 + 1}–${Math.min(library.page * 12, filtered.length)} sur ${filtered.length} titres` : "Aucun titre trouvé"}</span><div>${pages > 1 ? pageButton(library.page - 1, "Précédent", library.page === 1) + numbers.map(page => { const gap = previous && page - previous > 1 ? '<span aria-hidden="true">…</span>' : ""; previous = page; return gap + pageButton(page, page); }).join("") + pageButton(library.page + 1, "Suivant", library.page === pages) : ""}</div>`;
      return filtered.slice((library.page - 1) * 12, library.page * 12);
    },
  };
  document.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.target.isContentEditable) return;
    const input = document.querySelector('#hubMusicSearch') || document.querySelector('.music-library-tools input');
    if (input?.getClientRects().length) { event.preventDefault(); input.focus(); }
  });
})();
