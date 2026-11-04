(() => {
  if (location.pathname.replace(/\/$/, "") === "/social-app/admin") {
    document.documentElement.classList.add("app-admin-mode");
  }
  document.documentElement.classList.add("public-site-redesign");
  // One shared session request for the first page load (script.js, site-app-features.js and
  // app-runtime.js all need it): saves two Cloudflare Functions calls per visit.
  let sessionRequest = null;
  window.ImmigreSessionOnce = () => {
    sessionRequest ||= fetch("/api/community?view=session", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}));
    return sessionRequest;
  };
  if ((location.pathname.split("/").filter(Boolean)[0] || "home") !== "social") {
    document.documentElement.classList.add("web-home-boot");
    window.setTimeout(() => document.documentElement.classList.remove("web-home-boot"), 4000);
  }
})();
