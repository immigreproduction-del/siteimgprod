(() => {
  if (!document.documentElement.classList.contains("app-admin-mode")) return;
  const gate = document.querySelector("#adminAppGate");
  fetch("/api/admin-session", { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then((response) => response.ok ? response.json() : Promise.reject(new Error("Session indisponible")))
    .then((data) => {
      if (!data.eligible) {
        throw new Error("Compte Luigi requis pour ouvrir le panel depuis l’app.");
      }
      document.documentElement.classList.add("app-admin-verified");
      if (data.authorized) {
        gate.hidden = true;
        window.ImmigreAdminUnlock?.();
      } else {
        gate.textContent = "Associe ton compte Luigi une seule fois avec les identifiants admin actuels.";
      }
    })
    .catch((error) => {
      gate.textContent = error.message || "Accès au panel indisponible.";
    });
})();
