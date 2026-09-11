// In-memory, read-only demonstration. Imported only by the local development server
// with IMMIGRE_PREVIEW_V2=1. Never imported by a Cloudflare Pages function.
import { DatabaseSync } from "node:sqlite";
import { onRequestGet } from "../functions/api/experience.js";
import { sha256 } from "../functions/api/_security.js";

const database = new DatabaseSync(":memory:");
const now = Date.now(), day = 86400000;
const iso = (offset) => new Date(now + offset * day).toISOString();
export const previewUser = { id: "preview-member", username: "camille_demo", displayName: "Camille", avatarUrl: "/assets/logos/immigre-production-logo.png", createdAt: iso(-32), activityConsent: true, kafpoints: { level: 3, name: "Habitué de la kommu", lifetime: 420, balance: 220 } };
export const previewRecap = { listens: 8, games: 3, posts: 2, comments: 4, missions: [
  { action: "daily-app-open", destination: "home", label: "Lancer Immigré App", hint: "Ta présence du jour", goal: 1, progress: 1, complete: true, rewardLabel: "+10 KP" },
  { action: "daily-kafmusic", destination: "daily-kafmusic", label: "Écouter la Kafmusique du jour", hint: "Écoute au moins la moitié", goal: 1, progress: 0, complete: false, rewardLabel: "+20 KP" },
  { action: "listen-three", destination: "music", label: "Découvrir 3 titres", hint: "Trois découvertes différentes", goal: 3, progress: 2, complete: false, rewardLabel: "+6 KP" },
  { action: "social-post", destination: "social-post", label: "Partager avec la kommu", hint: "Publie sur le Social", goal: 1, progress: 0, complete: false, rewardLabel: "+30 KP" },
  { action: "blindtest-play", destination: "games", label: "Jouer au Kafblindtest", hint: "Termine une partie", goal: 1, progress: 1, complete: true, rewardLabel: "+1 à +10 KP" },
] };
database.exec(`
  CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT, display_name TEXT, avatar_url TEXT, created_at TEXT);
  CREATE TABLE community_sessions (token_hash TEXT, user_id TEXT, expires_at INTEGER);
  CREATE TABLE community_kafpoints_ledger (user_id TEXT, action TEXT, points INTEGER, created_at TEXT);
  CREATE TABLE community_kafpoints_inventory (user_id TEXT, acquired_at TEXT);
  CREATE TABLE community_admin_operations (id TEXT, type TEXT, title TEXT, status TEXT, starts_at TEXT, ends_at TEXT, config_json TEXT);
`);
database.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run(previewUser.id, previewUser.username, previewUser.displayName, previewUser.avatarUrl, previewUser.createdAt);
database.prepare("INSERT INTO community_sessions VALUES (?, ?, ?)").run(await sha256("local-preview-only"), previewUser.id, now + day);
const entry = database.prepare("INSERT INTO community_kafpoints_ledger VALUES (?, ?, ?, ?)");
for (const [action, offset] of [["unique-listen", -25], ["social-post", -20], ["blindtest-score", -5]]) entry.run(previewUser.id, action, 10, iso(offset));
for (let i = 0; i < 17; i++) entry.run(i === 0 ? previewUser.id : `demo-${i}`, "unique-listen", 2, iso(-1));
database.prepare("INSERT INTO community_admin_operations VALUES (?, 'kommu_season', ?, 'active', ?, ?, ?)").run("demo-premiere-face", "Première face. Même kommu.", iso(-3), iso(10), JSON.stringify({ goal: 25, destination: "music", description: "On compose la bande-son de cette nouvelle aventure. Découvre un titre, partage une playlist ou entre sur le plateau. L’objectif : réunir 25 membres." }));
const db = { prepare(sql) { return { bind(...params) { return {
  async all() { return { results: database.prepare(sql).all(...params) }; },
  async first() { return database.prepare(sql).get(...params) || null; },
}; } }; } };

function previewAdminHealth() {
  const generatedAt = new Date().toISOString();
  const services = [
    { id: "api", label: "API Immigré", status: "ok", statusLabel: "Opérationnel", summary: "Le contrôle sécurisé répond.", metrics: { region: "aperçu local" } },
    { id: "database", label: "Base de données", status: "ok", statusLabel: "Opérationnel", summary: "D1 répond correctement.", metrics: { latency: "8 ms" } },
    { id: "audio", label: "Catalogue audio", status: "ok", statusLabel: "Opérationnel", summary: "Catalogue et flux directs disponibles.", metrics: { tracks: 48, directStreams: 48, updatedAt: generatedAt } },
    { id: "images", label: "Images sociales", status: "ok", statusLabel: "Opérationnel", summary: "Compte principal et secours Klip configurés.", metrics: { primary: true, fallback: true } },
    { id: "clips", label: "Vidéos et Klips", status: "ok", statusLabel: "Opérationnel", summary: "Le fournisseur vidéo signé est configuré.", metrics: { configured: true } },
    { id: "notifications", label: "Notifications", status: "warning", statusLabel: "À surveiller", summary: "Web Push fonctionne ; Firebase Android est incomplet.", metrics: { webPush: true, firebase: false, registeredDevices: 12 } },
    { id: "diagnostics", label: "Diagnostics anonymes", status: "ok", statusLabel: "Opérationnel", summary: "4 incidents clients regroupés sur 24 h.", metrics: { incidents24h: 4, installed: true } },
  ];
  return {
    generatedAt,
    overall: { status: "warning", label: "Certains services sont à surveiller", summary: "6/7 services opérationnels" },
    services,
    alerts: [{ id: "notifications", severity: "warning", title: "Notifications", detail: "Web Push fonctionne ; Firebase Android est incomplet." }],
    diagnostics: { installed: true, total24h: 4, latestAt: generatedAt, groups: [
      { type: "audio:direct-fallback", count: 3, latestAt: generatedAt },
      { type: "network:offline", count: 1, latestAt: generatedAt },
    ] },
  };
}

function previewAdminDashboard() {
  return {
    stats: { users: 18, activeUsers: 6, postsToday: 3, listensToday: 21, gamesToday: 8, kafpointsToday: 146, pushDevices: 12 },
    delivery: { webPush: true, firebase: false },
    settings: { kafmillionDailyLimit: 3 },
    missionControl: { day: "", missionIds: [] },
    missionCatalog: previewRecap.missions.map((mission) => ({ id: mission.action, ...mission })),
    suggestedMissions: previewRecap.missions.map((mission) => mission.action),
    operations: [],
    audits: [],
    members: [{ id: previewUser.id, username: previewUser.username, displayName: previewUser.displayName, avatarUrl: previewUser.avatarUrl, balance: 220, lastSeenAt: new Date().toISOString() }],
  };
}

export async function previewApi(url, method, body = null) {
  if (method === "POST" && url.pathname === "/api/products" && body?.dryRun === true) return { data: { ok: true, preview: true } };
  if (method === "POST" && url.pathname === "/api/admin-control") {
    if (body?.action === "health") return { data: { health: previewAdminHealth() } };
    if (body?.action === "dashboard") return { data: previewAdminDashboard() };
    return { status: 403, data: { error: "Cet aperçu admin est en lecture seule." } };
  }
  if (method !== "GET") return { status: 403, data: { error: "Cet aperçu est en lecture seule. Aucune donnée réelle n’est modifiée." } };
  if (url.pathname === "/api/experience") {
    const response = await onRequestGet({ request: new Request(url, { headers: { Cookie: "immigre_session=local-preview-only" } }), env: { IMMIGRE_DB: db } });
    return { status: response.status, data: await response.json() };
  }
  if (url.pathname === "/api/tracks") return { data: { updatedAt: new Date().toISOString(), source: "preview", tracks: [
    { id: "preview-track-1", title: "brrrougasexe", account: "Immigré Production 3", date: iso(-5), plays: 128, durationMs: 184000, artwork: "/assets/logos/immigre-production-logo-poster.png", srcUrl: "https://soundcloud.com/immigreproduction3/brrrougasexe", streamUrl: "/api/audio?source=preview-one" },
    { id: "preview-track-2", title: "No Al Marj No Party", account: "Immigré Production 3", date: iso(-4), plays: 96, durationMs: 211000, artwork: "/assets/logos/immigre-production-logo-poster.png", srcUrl: "https://soundcloud.com/immigreproduction3/namnp", streamUrl: "/api/audio?source=preview-two" },
    ...[
      ["le-prelude-delzen-10", "Le prélude d'Elzen"], ["la-commu-de-kafka-11", "La commu de Kafka"], ["son-envie-de-rager-12", "Son envie de rager"], ["roulette-all-1", "Roulette All"], ["ne-me-ban-pas-encore-2", "Ne me ban pas encore"],
      ["epic-aeem-2026-remix-1", "EPIC AEEM (2026 REMIX)"], ["sup_nono-outrun-2026-remix-2", "Sup_NoNo OutRun (2026 REMIX)"], ["k-kom-kanet-2026-remix-3", "K Kom Kanet (2026 REMIX)"], ["synthwave-aeem2026-remix-4", "SYNTHWAVE AEEM (2026 REMIX)"], ["fafanou-grosse-merde-2026-remix-5", "Fafanou grosse merde (2026 REMIX)"],
    ].map(([permalink, title], index) => ({ id: `prod-2-${permalink}`, title, account: "Immigré Production 2", accountNumber: 2, date: iso(-10 - index), plays: 50 - index, durationMs: 6000, artwork: "/assets/logos/immigre-production-logo-poster.png", srcUrl: `https://soundcloud.com/immigreproduction2/${permalink}`, streamUrl: "/assets/minigame/dunkenchun.mp3" })),
  ] } };
  if (url.pathname === "/api/community") {
    const view = url.searchParams.get("view");
    if (view === "session") return { data: { authenticated: true, user: previewUser } };
    if (view === "personal-recap") return { data: { personalRecap: previewRecap } };
    if (view === "recent-activity") return { data: { personalRecap: previewRecap, activity: [], onlineMembers: [], popularPosts: [], summary: {}, serverTime: iso(0) } };
    if (view === "playlists") return { data: { playlists: [], user: previewUser } };
  }
  if (url.pathname === "/api/kafpoints" && !url.search) return { data: { balance: 220, lifetime: 420, today: 20, level: { level: 3, name: "Habitué de la kommu", progress: 30, next: 600 }, missions: previewRecap.missions, weeklyChallenges: [], weeklyBonus: { progress: 0, goal: 3, claimed: false }, weeklyComparison: { current: 20, previous: 0 }, shop: [], history: [], leaderboard: [], leaderboards: { all: [], daily: [], weekly: [] } } };
  return { status: 503, data: { error: "Ce service n’est pas simulé dans l’aperçu local." } };
}
