import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { adminRequestIdentity } from "../functions/api/_security.js";
import { onRequestGet, onRequestPost } from "../functions/api/admin-session.js";
import { onRequestPost as adminControlPost } from "../functions/api/admin-control.js";
import { onRequestPost as productsPost } from "../functions/api/products.js";
import { onRequestPost as communityPost } from "../functions/api/community.js";
import { onRequestPost as passportCalibrationPost } from "../functions/api/passport-calibration.js";
import { onRequestDelete as scoreboardDelete } from "../functions/api/scoreboard.js";

function fakeDb() {
  const state = { user: { id: "luigi-permanent-id", username: "Luigi" }, ownerId: "", tableReady: false, draftPayload: "", draftUpdatedAt: "", passwordHash: "", rateCount: 1 };
  return {
    state,
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...items) { values = items; return statement; },
        async first() {
          if (/FROM community_sessions/i.test(sql)) return state.user;
          if (/FROM community_admin_owner/i.test(sql)) {
            if (!state.tableReady) throw new Error("no such table: community_admin_owner");
            return state.ownerId ? { user_id: state.ownerId } : null;
          }
          if (/SELECT password_hash FROM community_users WHERE id/i.test(sql)) {
            return values[0] === "luigi-permanent-id" ? { password_hash: state.passwordHash } : null;
          }
          if (/FROM community_admin_announcement_drafts/i.test(sql)) {
            return state.draftPayload ? { payload_json: state.draftPayload, updated_at: state.draftUpdatedAt } : null;
          }
          if (/SELECT COUNT\(\*\) AS count FROM community_users/i.test(sql)) return { count: 2 };
          if (/SELECT count FROM security_rate_limits/i.test(sql)) return { count: state.rateCount };
          return null;
        },
        async run() {
          if (/CREATE TABLE IF NOT EXISTS community_admin_owner/i.test(sql)) state.tableReady = true;
          if (/INSERT INTO community_admin_owner/i.test(sql)) state.ownerId = values[0];
          if (/INSERT INTO community_admin_announcement_drafts/i.test(sql)) {
            state.draftPayload = values[1];
            state.draftUpdatedAt = values[2];
          }
          if (/DELETE FROM community_admin_announcement_drafts/i.test(sql)) state.draftPayload = "";
          return { success: true, meta: { changes: 1 } };
        },
        async all() { return { results: [] }; },
      };
      return statement;
    },
  };
}

function request(method = "GET", body = null, cookie = true) {
  return new Request("https://immigreprod.pages.dev/api/admin-session", {
    method,
    headers: {
      ...(cookie ? { Cookie: "immigre_session=member-token" } : {}),
      ...(["POST", "DELETE"].includes(method) ? { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

const db = fakeDb();
const salt = new Uint8Array(16).fill(7);
const material = await webcrypto.subtle.importKey("raw", new TextEncoder().encode("luigi-secret"), "PBKDF2", false, ["deriveBits"]);
const bits = await webcrypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, material, 256);
db.state.passwordHash = `${Buffer.from(salt).toString("base64url")}.${Buffer.from(bits).toString("base64url")}`;
const env = { ADMIN_PASSWORD: "admin-secret", IMMIGRE_DB: db, PRODUCTS_KV: { async get() { return null; }, async put() {} } };
let status = await onRequestGet({ request: request(), env });
assert.deepEqual(await status.json(), { eligible: true, enrolled: false, authorized: false });

let enrollment = await onRequestPost({ request: request("POST", { password: "wrong" }), env });
assert.equal(enrollment.status, 401);
assert.equal(db.state.ownerId, "");
db.state.rateCount = 6;
enrollment = await onRequestPost({ request: request("POST", { password: "luigi-secret" }), env });
assert.equal(enrollment.status, 429);
assert.match((await enrollment.json()).error, /Réessaie dans/);
assert.ok(Number(enrollment.headers.get("Retry-After")) > 0);
db.state.rateCount = 1;

db.state.user = { id: "other-member", username: "autre" };
enrollment = await onRequestPost({ request: request("POST", { password: "luigi-secret" }), env });
assert.equal(enrollment.status, 403);
assert.equal(db.state.ownerId, "");

db.state.user = { id: "luigi-permanent-id", username: "Luigi" };
enrollment = await onRequestPost({ request: request("POST", { password: "luigi-secret" }), env });
assert.equal(enrollment.status, 200);
assert.equal(db.state.ownerId, "luigi-permanent-id");

status = await onRequestGet({ request: request(), env });
assert.equal((await status.json()).authorized, true);
assert.deepEqual(await adminRequestIdentity(request(), env, "", ""), {
  actor: "Luigi", method: "member-session", userId: "luigi-permanent-id",
});
const dashboardResponse = await adminControlPost({ request: request("POST", { action: "dashboard" }), env });
assert.equal(dashboardResponse.status, 200, "the full control API must accept Luigi's enrolled member session");
const draftSave = await adminControlPost({ request: request("POST", { action: "save-announcement-draft", title: "Brouillon", message: "Texte à préparer", audience: "members", sendPush: true }), env });
assert.equal(draftSave.status, 200);
const draftLoad = await adminControlPost({ request: request("POST", { action: "load-announcement-draft" }), env });
assert.equal((await draftLoad.json()).draft.title, "Brouillon");
const previewResponse = await adminControlPost({ request: request("POST", { action: "preview-announcement", title: "Annonce test", message: "Voici le message", audience: "members", sendPush: true }), env });
assert.deepEqual((await previewResponse.json()).pushCandidates, 2);
const unsafePreview = await adminControlPost({ request: request("POST", { action: "preview-announcement", title: "Annonce test", message: "Voici le message", audience: "guests", sendPush: true }), env });
assert.equal(unsafePreview.status, 400);
const publishResponse = await adminControlPost({ request: request("POST", { action: "create-announcement", title: "Annonce test", message: "Voici le message", audience: "members", inApp: true, sendPush: false }), env });
assert.equal(publishResponse.status, 200);
assert.equal(db.state.draftPayload, "", "publishing should clear Luigi's stored draft");
const productsResponse = await productsPost({ request: request("POST", { products: [], dryRun: true }), env });
assert.equal(productsResponse.status, 200, "legacy admin tools must also accept the enrolled session");
const playlistsResponse = await communityPost({ request: request("POST", { action: "admin-list-playlists" }), env });
assert.equal(playlistsResponse.status, 200);
const passportResponse = await passportCalibrationPost({ request: request("POST", { action: "reset", seriesId: "test-series" }), env });
assert.equal(passportResponse.status, 200);
const scoreboardResponse = await scoreboardDelete({ request: request("DELETE", { pseudo: "nobody" }), env });
assert.equal(scoreboardResponse.status, 200);

db.state.user = { id: "other-member", username: "Luigi" };
assert.equal(await adminRequestIdentity(request(), env, "", ""), null, "a reused Luigi pseudo must not gain admin rights");
const deniedDashboard = await adminControlPost({ request: request("POST", { action: "dashboard" }), env });
assert.equal(deniedDashboard.status, 401);
db.state.user = { id: "luigi-permanent-id", username: "NouveauPseudo" };
assert.equal((await onRequestGet({ request: request(), env })).status, 200);
assert.equal((await adminRequestIdentity(request(), env, "", "")).userId, "luigi-permanent-id");
assert.equal(await adminRequestIdentity(request("GET", null, false), env, "", ""), null);
assert.equal((await adminRequestIdentity(request("GET", null, false), env, "admin", "admin-secret")).method, "password");

console.log("Admin single sign-on is bound to Luigi's permanent member ID and keeps legacy credentials for setup.");
