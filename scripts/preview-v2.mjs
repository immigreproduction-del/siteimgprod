// Separate from production: no remote credentials, no persisted demonstration data.
process.env.IMMIGRE_PREVIEW_V2 = "1";
process.env.PORT ||= "5180";
await import("./dev-server.mjs");
