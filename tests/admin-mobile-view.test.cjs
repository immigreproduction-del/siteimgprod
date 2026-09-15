const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const script = fs.readFileSync(path.join(root, "app-admin.js"), "utf8");
const markup = fs.readFileSync(path.join(root, "social-app/index.html"), "utf8");
const ids = [...script.matchAll(/\$\("#(appAdmin[^" ]+)"\)/g)].map((match) => match[1]);
for (const id of ids) assert.match(markup, new RegExp(`id="${id}"`), `${id} must exist in the mobile app`);

function node(extra = {}) {
  return { hidden: false, textContent: "", innerHTML: "", dataset: {}, disabled: false, handlers: new Map(),
    addEventListener(name, handler) { this.handlers.set(name, handler); }, scrollIntoView() {}, querySelector() { return node(); }, ...extra };
}

const elements = new Map();
for (const id of ids) elements.set(id, node());
const operationForm = elements.get("appAdminOperationForm");
operationForm.elements = { startsAt: node({ value: "" }), endsAt: node({ value: "" }), type: node({ value: "kafmillion_bonus" }), value: node({ value: "3" }), title: node({ value: "" }) };
elements.get("appAdminKafpointsForm").elements = { member: node({ value: "" }), points: node({ value: "" }), reason: node({ value: "" }) };
elements.get("appAdminEnrollForm").elements = { username: node({ value: "" }), password: node({ value: "" }) };
elements.get("appAdminAnnouncementForm").elements = { title: node({ value: "" }), message: node({ value: "" }), audience: node({ value: "all" }), url: node({ value: "/social-app/" }), sendPush: node({ checked: false }) };
elements.get("appAdminAnnouncementForm").reportValidity = () => true;

const listeners = new Map();
let resolveFirstStatus;
let dashboardCalls = 0;
let authorized = true;
let enrollmentCalls = 0;
let publishCalls = 0;
const view = node({
  querySelector(selector) { return elements.get(selector.slice(1)) || null; },
  querySelectorAll() { return []; },
});
const context = {
  document: { querySelector: () => view, body: { dataset: { appScreen: "admin" } } },
  window: { addEventListener(name, handler) { listeners.set(name, handler); }, confirm: () => true },
  fetch: async (url, options) => {
    if (url === "/api/admin-session") {
      if (!resolveFirstStatus) return await new Promise((resolve) => { resolveFirstStatus = resolve; });
      if (options.method === "POST") {
        enrollmentCalls += 1;
        assert.deepEqual(JSON.parse(options.body), { username: "admin", password: "admin-secret" });
        authorized = true;
      }
      return { ok: true, json: async () => ({ eligible: true, authorized }) };
    }
    assert.equal(url, "/api/admin-control");
    assert.equal(options.credentials, "same-origin");
    const action = JSON.parse(options.body).action;
    if (action === "dashboard") {
      dashboardCalls += 1;
      return { ok: true, json: async () => ({ stats: { users: 2 }, members: [], operations: [], audits: [] }) };
    }
    if (action === "health") return { ok: true, json: async () => ({ health: { overall: { status: "ok", label: "OK" }, services: [] } }) };
    if (action === "load-announcement-draft") return { ok: true, json: async () => ({ draft: null }) };
    if (action === "preview-announcement") {
      const payload = JSON.parse(options.body);
      return { ok: true, json: async () => ({ announcement: payload, sendPush: payload.sendPush, audienceCountKnown: true, registeredMembers: 2, pushCandidates: 2 }) };
    }
    if (action === "create-announcement") {
      publishCalls += 1;
      return { ok: true, json: async () => ({ dashboard: { stats: {}, members: [], operations: [], audits: [] } }) };
    }
    throw new Error(`Unexpected action: ${action}`);
  },
  Date, Number, String, Promise, console,
};

(async () => {
  vm.runInNewContext(script, context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(resolveFirstStatus, "The initial authorization request should start");
  listeners.get("immigre:authchange")({ detail: { user: null } });
  assert.equal(elements.get("appAdminContent").hidden, true);
  resolveFirstStatus({ ok: true, json: async () => ({ eligible: true, authorized: true }) });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(dashboardCalls, 0, "An old response must not load admin data after logout");
  assert.equal(elements.get("appAdminContent").hidden, true);

  listeners.get("immigre:authchange")({ detail: { user: { id: "luigi-id" } } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(dashboardCalls, 1);
  assert.equal(elements.get("appAdminContent").hidden, false);
  assert.match(elements.get("appAdminKpis").innerHTML, /Membres/);

  authorized = false;
  listeners.get("immigre:authchange")({ detail: { user: { id: "luigi-id" } } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(elements.get("appAdminSetup").hidden, false);
  const enrollment = elements.get("appAdminEnrollForm");
  enrollment.elements.username.value = "admin";
  enrollment.elements.password.value = "admin-secret";
  await enrollment.handlers.get("submit")({ preventDefault() {} });
  assert.equal(enrollmentCalls, 1);
  assert.equal(enrollment.elements.password.value, "", "the password must be cleared after association");
  assert.equal(elements.get("appAdminContent").hidden, false);

  const announcement = elements.get("appAdminAnnouncementForm");
  announcement.elements.title.value = "Annonce test";
  announcement.elements.message.value = "Voici le message";
  announcement.elements.audience.value = "members";
  await announcement.handlers.get("submit")({ preventDefault() {} });
  assert.equal(publishCalls, 0, "a draft cannot be published without a fresh preview");
  await elements.get("appAdminAnnouncementPreviewButton").handlers.get("click")();
  assert.equal(elements.get("appAdminAnnouncementPublish").disabled, false);
  announcement.elements.message.value = "Message modifié";
  announcement.handlers.get("input")();
  assert.equal(elements.get("appAdminAnnouncementPublish").disabled, true, "editing should invalidate the preview");
  await elements.get("appAdminAnnouncementPreviewButton").handlers.get("click")();
  await announcement.handlers.get("submit")({ preventDefault() {} });
  assert.equal(publishCalls, 1);
  console.log("The mobile admin view enrolls Luigi in place and requires a fresh preview before publishing.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
