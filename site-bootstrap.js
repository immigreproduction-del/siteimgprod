(() => {
  if (location.pathname.replace(/\/$/, "") === "/social-app/admin") {
    document.documentElement.classList.add("app-admin-mode");
  }
  document.documentElement.classList.add("public-site-redesign");
  if ((location.pathname.split("/").filter(Boolean)[0] || "home") !== "social") {
    document.documentElement.classList.add("web-home-boot");
    window.setTimeout(() => document.documentElement.classList.remove("web-home-boot"), 4000);
  }
})();
