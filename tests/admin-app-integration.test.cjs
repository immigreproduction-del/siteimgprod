const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

async function checkGate({ appMode, username, authorized = false, responseOk = true }) {
  const classes = new Set(appMode ? ["app-admin-mode"] : []);
  const gate = { hidden: false, textContent: "Vérification du compte Luigi…" };
  let requests = 0;
  let unlocks = 0;
  vm.runInNewContext(read("admin-app-gate.js"), {
    document: {
      documentElement: { classList: {
        contains: (name) => classes.has(name),
        add: (name) => classes.add(name),
      } },
      querySelector: (selector) => selector === "#adminAppGate" ? gate : null,
    },
    window: { ImmigreAdminUnlock: () => { unlocks += 1; } },
    fetch: async (url, options) => {
      requests += 1;
      assert.equal(url, "/api/admin-session");
      assert.equal(options.credentials, "same-origin");
      return { ok: responseOk, json: async () => ({ eligible: String(username || "").toLowerCase() === "luigi", authorized }) };
    },
  });
  await new Promise((resolve) => setImmediate(resolve));
  return { classes, gate, requests, unlocks };
}

(async () => {
  const luigi = await checkGate({ appMode: true, username: "Luigi", authorized: true });
  assert.equal(luigi.requests, 1);
  assert.ok(luigi.classes.has("app-admin-verified"));
  assert.equal(luigi.gate.hidden, true);
  assert.equal(luigi.unlocks, 1);

  const setup = await checkGate({ appMode: true, username: "Luigi" });
  assert.ok(setup.classes.has("app-admin-verified"));
  assert.equal(setup.unlocks, 0);
  assert.match(setup.gate.textContent, /Associe ton compte Luigi/);

  for (const username of ["autre", null]) {
    const denied = await checkGate({ appMode: true, username });
    assert.ok(!denied.classes.has("app-admin-verified"));
    assert.match(denied.gate.textContent, /Compte Luigi requis/);
  }
  const unavailable = await checkGate({ appMode: true, username: "Luigi", authorized: true, responseOk: false });
  assert.ok(!unavailable.classes.has("app-admin-verified"));
  assert.match(unavailable.gate.textContent, /Session indisponible/);

  const site = await checkGate({ appMode: false, username: "Luigi" });
  assert.equal(site.requests, 0);

  assert.match(read("_redirects"), /^\/social-app\/admin \/index\.html 200$/m);
  assert.match(read("social-app.js"), /setView\("admin"\)/);
  assert.match(read("social-app/index.html"), /id="appAdminView" data-app-screen="admin"/);
  assert.equal(JSON.parse(read("social-app.webmanifest")).scope, "/social-app/");
  console.log("Luigi-only admin entry stays within the installed app and requires enrollment before single sign-on.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
