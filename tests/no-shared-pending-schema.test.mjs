import assert from "node:assert/strict";
import { ensureKafpointsSchema } from "../functions/api/_kafpoints.js";
import { adminGameSettings } from "../functions/api/_admin-control.js";
import { ensureGameSessions } from "../functions/api/_game-sessions.js";

// A request whose database calls never settle (cancelled request) must not block the next ones:
// Workers cannot resume I/O that belongs to another request.
const stuck = { prepare() { const statement = { bind: () => statement, run: () => new Promise(() => {}), first: () => new Promise(() => {}), all: () => new Promise(() => {}) }; return statement; }, batch: () => new Promise(() => {}) };
const working = { prepare() { const statement = { bind: () => statement, run: async () => ({ meta: { changes: 0 } }), first: async () => ({ key: "totals-v1", value_json: "{}" }), all: async () => ({ results: [] }) }; return statement; }, batch: async () => [] };

const within = (promise, label) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} stayed blocked behind a cancelled request`)), 1500))]);

void ensureKafpointsSchema(stuck);
await within(ensureKafpointsSchema(working), "Kafpoints schema");

void adminGameSettings(stuck);
await within(adminGameSettings(working), "Admin settings");

void ensureGameSessions(stuck);
await within(ensureGameSessions(working), "Game sessions schema");

console.log("Schemas never share a pending promise between requests.");
process.exit(0);
