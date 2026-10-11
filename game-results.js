(() => {
  "use strict";
  let flushing = null;
  async function request(body, url = "/api/community-suite") {
    const response = await fetch(url, { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(10000),
      method: body ? "POST" : "GET", headers: body ? { "Content-Type": "application/json" } : { Accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Enregistrement indisponible.");
    return data;
  }
  async function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      const user = (await request(null, "/api/community?view=session")).user;
      if (!user) return {};
      const key = `immigre-blindtest-pending-${user.id}`;
      const results = {};
      for (const runId of JSON.parse(localStorage.getItem(key) || "[]")) {
        const data = await request({ action: "submit-blindtest-score", runId });
        localStorage.setItem(key, JSON.stringify(JSON.parse(localStorage.getItem(key) || "[]").filter((id) => id !== runId)));
        results[runId] = data;
        window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
      }
      return results;
    })().finally(() => { flushing = null; });
    return flushing;
  }
  window.ImmigreGameResults = {
    async startBlind() {
      const user = (await request(null, "/api/community?view=session")).user;
      return user ? request({ action: "start-blindtest" }) : null;
    },
    answerBlind: (runId, round, answer) => request({ action: "answer-blindtest", runId, round, answer }),
    async submitBlind(runId, userId) {
      if (!runId || !userId) return null;
      const key = `immigre-blindtest-pending-${userId}`;
      const queue = JSON.parse(localStorage.getItem(key) || "[]");
      if (!queue.includes(runId)) queue.push(runId);
      localStorage.setItem(key, JSON.stringify(queue));
      const results = await flush();
      if (results[runId]) return results[runId];
      // A flush already running may have taken its snapshot before this result was queued.
      const remaining = JSON.parse(localStorage.getItem(key) || "[]");
      return remaining.includes(runId) ? (await flush())[runId] || null : null;
    },
  };
  window.addEventListener("online", () => { void flush().catch(() => {}); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void flush().catch(() => {}); });
  void flush().catch(() => {});
})();
