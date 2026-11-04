const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}
const response = (data) => ({ ok: true, json: async () => data });
const status = (used) => ({ rewardedGames: used, remaining: 3 - used, limit: 3, day: "2026-10-16" });

async function check(file) {
  const source = fs.readFileSync(path.join(__dirname, "..", "public", file), "utf8");
  const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  const counter = { textContent: "", parentElement: null };
  const requests = [];
  const fetch = (...args) => {
    const pending = deferred();
    requests.push({ ...pending, args });
    return pending.promise;
  };
  const context = vm.createContext({
    state: { rewardStatus: status(0), startingGame: false, selectedThemes: new Set() },
    $: () => counter, fetch, fetchWithTimeout: fetch,
    REWARD_STATUS_TIMEOUT_MS: 4500,
    scheduleRewardReset() {}, showDailyBonusNotice() {},
  });
  vm.runInContext(`let QUESTIONS;
    ${section("  let rewardStatusRevision = 0;", "  let rewardResetTimer")}
    ${section("  async function loadRewardStatus()", "  function isActiveRound()")}
    ${section("  async function startRewardedRun()", "  function finish(")}
    globalThis.api = { loadRewardStatus, startRewardedRun, updateRewardCounter };`, context);
  const { api, state } = context;

  const oldRead = api.loadRewardStatus();
  state.startingGame = true;
  const start = api.startRewardedRun();
  requests[1].resolve(response({ ok: true, result: { ...status(1), runId: "server-run", questions: [] } }));
  await start;
  assert.equal(counter.textContent, "2 / 3", `${file}: reservation immediately consumes one attempt`);
  requests[0].resolve(response(status(0)));
  await oldRead;
  assert.equal(counter.textContent, "2 / 3", `${file}: delayed pre-start GET cannot restore 3/3`);
  const count = requests.length;
  await api.loadRewardStatus();
  assert.equal(requests.length, count, `${file}: no stale GET during reservation`);
  state.startingGame = false;

  for (const used of [2, 3, 3]) {
    const next = api.startRewardedRun();
    requests.at(-1).resolve(response({ ok: true, result: { ...status(used), runId: `run-${used}`, questions: [] } }));
    await next;
    assert.equal(counter.textContent, `${3 - used} / 3`, `${file}: consecutive games consume the quota and stop at zero`);
  }

  const readIndex = requests.length;
  const first = api.loadRewardStatus();
  const second = api.loadRewardStatus();
  requests[readIndex + 1].resolve(response(status(3)));
  await second;
  requests[readIndex].resolve(response(status(1)));
  await first;
  assert.equal(counter.textContent, "0 / 3", `${file}: out-of-order reads cannot resurrect attempts`);

  api.updateRewardCounter({ ...status(3), remaining: 2, limit: 5, personalBonusGames: 2 });
  assert.equal(counter.textContent, "2 / 5", `${file}: personal gifts remain available`);
  api.updateRewardCounter(status(0));
  assert.equal(counter.textContent, "3 / 3", `${file}: a new authoritative quota can increase again`);

  state.rewardStatus.day = "";
  const unavailable = api.loadRewardStatus();
  requests.at(-1).resolve({ ok: false });
  await unavailable;
  assert.equal(counter.textContent, "—", `${file}: failed authentication/network must not promise 3/3`);
}

(async () => {
  await check("kafpoints-web/game.js");
  await check("kafmillion-game.js");
  console.log("Web/mobile QVGDK counters resist stale responses and preserve authoritative quotas.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
