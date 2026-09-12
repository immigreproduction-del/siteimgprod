/* Shared, deduplicated access to the personal V2 recap. */
(() => {
  "use strict";

  const cacheTtl = 45_000;
  const forcedRefreshCooldown = 2_500;
  let request = null;
  let cached = null;
  let fetchedAt = 0;

  async function load({ force = false } = {}) {
    if (request) return request;
    const age = Date.now() - fetchedAt;
    if (cached && ((!force && age < cacheTtl) || (force && age < forcedRefreshCooldown))) return cached;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    request = fetch("/api/community?view=personal-recap", {
      credentials: "same-origin",
      cache: "no-cache",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Récapitulatif indisponible");
      cached = await response.json();
      fetchedAt = Date.now();
      return cached;
    }).finally(() => { window.clearTimeout(timeout); request = null; });
    return request;
  }

  function clear() {
    cached = null;
    fetchedAt = 0;
  }

  window.ImmigreCommunityRecap = { load, clear };
  window.addEventListener("immigre:authchange", clear);
})();
