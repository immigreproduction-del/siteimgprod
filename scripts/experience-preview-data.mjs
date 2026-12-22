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

// Kalendar, Kafidées, Membres and Kafchampions of the web Social (site-kommu-suite.js, kafgames-web).
function previewMembers() {
  const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
  return [
    { ...previewUser, lastSeenAt: minutesAgo(0), status: "En train d'écouter la radio" },
    { id: "preview-kamui", username: "kamui", displayName: "Kamui", avatarUrl: "", createdAt: iso(-120), lastSeenAt: minutesAgo(2), status: "" },
    { id: "preview-misty", username: "mistyxo", displayName: "Mistyxo", avatarUrl: "", createdAt: iso(-200), lastSeenAt: minutesAgo(45), status: "" },
    { id: "preview-luigi", username: "luigi", displayName: "Luigi", avatarUrl: "/assets/logos/immigre-production-logo-192.webp", createdAt: iso(-300), lastSeenAt: minutesAgo(60 * 26), status: "" },
    { id: "preview-elzen", username: "elzen", displayName: "Elzen", avatarUrl: "", createdAt: iso(-80), lastSeenAt: "", status: "" },
    { id: "preview-kafka", username: "kafka", displayName: "Kafka", avatarUrl: "", createdAt: iso(-60), lastSeenAt: minutesAgo(60 * 5), status: "" },
  ].map((member) => ({ kafFrameImage: "", ...member }));
}

function previewCalendar(month) {
  const now = new Date();
  const safeMonth = /^\d{4}-\d{2}$/.test(month || "") ? month : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const day = (value) => `${safeMonth}-${String(value).padStart(2, "0")}`;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const events = [
    { id: "preview-event-1", title: "Anniversaire de Kamui", description: "Gâteau et Rocket League.", date: day(4), time: "", category: "birthday", repeatsYearly: true, author: "mistyxo", canDelete: false },
    { id: "preview-event-2", title: "Stream du vendredi", description: "", date: day(12), time: "21:00", category: "stream", repeatsYearly: false, author: "luigi", canDelete: false },
    { id: "preview-event-3", title: "Sortie de Summer Mix", description: "Le nouvel album sur toutes les plateformes.", date: day(18), time: "18:00", category: "release", repeatsYearly: false, author: "camille_demo", canDelete: true },
    { id: "preview-event-4", title: "Soirée Kafblindtest", description: "", date: day(18), time: "22:00", category: "event", repeatsYearly: false, author: "kafka", canDelete: false },
  ];
  if (today.startsWith(safeMonth)) events.push({ id: "preview-event-today", title: "Radio de la kommu", description: "Deux stations, une seule ambiance.", date: today, time: "20:30", category: "other", repeatsYearly: false, author: "elzen", canDelete: false });
  return { user: previewUser, events, reminders: { enabled: false, asked: true } };
}

function previewIdeas(status, sort) {
  const comments = [{ id: "preview-comment-1", username: "kamui", displayName: "Kamui", avatarUrl: "", body: "Validé, surtout pour la nuit.", canDelete: false }];
  const ideas = status === "validated"
    ? [{ id: "preview-idea-v", title: "Un Kalendar partagé", description: "Pour ne plus rater les anniversaires.", author: "mistyxo", displayName: "Mistyxo", avatarUrl: "", status: "validated", votes: 9, upVotes: 10, downVotes: 1, viewerVote: 1, createdAt: iso(-40), comments: [], canDelete: false, canValidate: false }]
    : [
      { id: "preview-idea-1", title: "Un mode soirée dans la radio", description: "Des sons plus calmes après minuit.", author: "kafka", displayName: "Kafka", avatarUrl: "", status: "new", votes: 6, upVotes: 7, downVotes: 1, viewerVote: 0, createdAt: iso(-3), comments, canDelete: false, canValidate: false },
      { id: "preview-idea-2", title: "Des badges pour le Kafblindtest", description: "", author: "camille_demo", displayName: "Camille", avatarUrl: previewUser.avatarUrl, status: "new", votes: 2, upVotes: 3, downVotes: 1, viewerVote: 1, createdAt: iso(-1), comments: [], canDelete: true, canValidate: false },
    ];
  if (sort === "new") ideas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { user: previewUser, ideas, canManageIdeas: false };
}

// Kapsules and Kafmoments of the demonstration: kept in memory until the preview server stops.
const hourAgo = (hours) => new Date(now - hours * 3600000).toISOString();
const demoKapsules = [
  { userId: "preview-lina", username: "lina_demo", displayName: "Lina", avatarUrl: "/assets/logos/immigre-production-logo-192.webp", items: [
    { id: "kapsule-demo-1", mediaType: "image", mediaUrl: "/assets/app-preview/home-evening.webp?v=2", caption: "Soirée tranquille", createdAt: hourAgo(2), expiresAt: new Date(now + 22 * 3600000).toISOString(), likes: 3 },
    { id: "kapsule-demo-2", mediaType: "image", mediaUrl: "/assets/app-preview/home-night-clear.webp?v=1", caption: "", createdAt: hourAgo(1), expiresAt: new Date(now + 23 * 3600000).toISOString(), likes: 1 },
  ] },
  { userId: "preview-sam", username: "sam_demo", displayName: "Sam", avatarUrl: "/assets/logos/immigre-production-logo-192.webp", items: [
    { id: "kapsule-demo-3", mediaType: "image", mediaUrl: "/assets/app-preview/home-morning.webp?v=2", caption: "Bon matin la kommu", createdAt: hourAgo(5), expiresAt: new Date(now + 19 * 3600000).toISOString(), likes: 0 },
  ] },
];
const demoMoments = new Map([["preview-track-1", [
  { id: "moment-demo-1", trackId: "preview-track-1", userId: "preview-lina", positionMs: 4000, kind: "keur", body: "", displayName: "Lina", avatarUrl: "/assets/logos/immigre-production-logo-192.webp", createdAt: hourAgo(3) },
  { id: "moment-demo-2", trackId: "preview-track-1", userId: "preview-sam", positionMs: 9000, kind: "text", body: "Le drop arrive", displayName: "Sam", avatarUrl: "/assets/logos/immigre-production-logo-192.webp", createdAt: hourAgo(2) },
]]]);
function previewSocialAction(body) {
  if (body?.action === "add-track-moment") {
    const list = demoMoments.get(body.trackId) || [];
    list.push({ id: `moment-${Date.now()}`, trackId: body.trackId, userId: previewUser.id, positionMs: Number(body.positionMs) || 0, kind: body.kind, body: String(body.body || "").slice(0, 60), displayName: previewUser.displayName, avatarUrl: previewUser.avatarUrl, createdAt: new Date().toISOString() });
    list.sort((a, b) => a.positionMs - b.positionMs);
    demoMoments.set(body.trackId, list);
    return { data: { moments: list } };
  }
  if (body?.action === "delete-track-moment") {
    const list = (demoMoments.get(body.trackId) || []).filter((moment) => moment.id !== body.momentId);
    demoMoments.set(body.trackId, list);
    return { data: { moments: list } };
  }
  if (body?.action === "add-kapsule") {
    let mine = demoKapsules.find((group) => group.userId === previewUser.id);
    if (!mine) { mine = { userId: previewUser.id, username: previewUser.username, displayName: previewUser.displayName, avatarUrl: previewUser.avatarUrl, items: [] }; demoKapsules.unshift(mine); }
    mine.items.push({ id: `kapsule-${Date.now()}`, mediaType: body.media?.type || "image", mediaUrl: body.media?.url || "", caption: String(body.caption || "").slice(0, 120), createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 24 * 3600000).toISOString(), likes: 0 });
    return { data: { kapsules: demoKapsules } };
  }
  if (["view-kapsules", "like-kapsule"].includes(body?.action)) return { data: { ok: true } };
  if (body?.action === "kapsule-viewers") return { data: { viewers: [] } };
  return null;
}

const previewPosts = [
  ["preview-kamui", "kamui", "Kamui", "Qui est chaud pour un Rocket League ce soir ?", 1, "", 4],
  ["preview-luigi", "luigi", "Luigi", "La nouvelle version de l’app est prête à tester.", 3, "/assets/app-preview/home-evening.webp", 11],
  [previewUser.id, previewUser.username, previewUser.displayName, "Premier post de démonstration.", 9, "", 2],
  ["preview-kafka", "kafka", "Kafka", "Le Kafblindtest d’hier, encore à un point de la première place…", 20, "", 6],
].map(([authorId, author, displayName, body, hours, mediaUrl, keur], index) => ({
  id: `preview-post-${index}`, authorId, author, displayName, avatarUrl: authorId === "preview-kamui" || authorId === "preview-kafka" ? "" : previewUser.avatarUrl,
  body, createdAt: hourAgo(hours), mediaUrl, mediaType: "image", comments: [], repostCount: index, reactionKeurCount: keur, reactionOuinouinCount: 0, reaction: "", reposted: false,
}));

export async function previewApi(url, method, body = null) {
  if (method === "POST" && url.pathname === "/api/products" && body?.dryRun === true) return { data: { ok: true, preview: true } };
  if (method === "POST" && url.pathname === "/api/admin-control") {
    if (body?.action === "health") return { data: { health: previewAdminHealth() } };
    if (body?.action === "dashboard") return { data: previewAdminDashboard() };
    return { status: 403, data: { error: "Cet aperçu admin est en lecture seule." } };
  }
  if (method === "POST" && url.pathname === "/api/community") { const handled = previewSocialAction(body); if (handled) return handled; }
  if (method !== "GET") return { status: 403, data: { error: "Cet aperçu est en lecture seule. Aucune donnée réelle n’est modifiée." } };
  if (url.pathname === "/api/experience") {
    const response = await onRequestGet({ request: new Request(url, { headers: { Cookie: "immigre_session=local-preview-only" } }), env: { IMMIGRE_DB: db } });
    return { status: response.status, data: await response.json() };
  }
  if (url.pathname === "/api/tracks") return { data: { updatedAt: new Date().toISOString(), source: "preview", tracks: [
    { id: "preview-track-1", title: "brrrougasexe", account: "Immigré Production 3", date: iso(-5), plays: 128, durationMs: 184000, artwork: "/assets/logos/immigre-production-logo-poster.png", srcUrl: "https://soundcloud.com/immigreproduction3/brrrougasexe", streamUrl: "/assets/games/kafmillion-media/question-1000-kp.mp3" },
    { id: "preview-track-2", title: "No Al Marj No Party", account: "Immigré Production 3", date: iso(-4), plays: 96, durationMs: 211000, artwork: "/assets/logos/immigre-production-logo-poster.png", srcUrl: "https://soundcloud.com/immigreproduction3/namnp", streamUrl: "/api/audio?source=preview-two" },
    ...[
      ["le-prelude-delzen-10", "Le prélude d'Elzen"], ["la-commu-de-kafka-11", "La commu de Kafka"], ["son-envie-de-rager-12", "Son envie de rager"], ["roulette-all-1", "Roulette All"], ["ne-me-ban-pas-encore-2", "Ne me ban pas encore"],
      ["epic-aeem-2026-remix-1", "EPIC AEEM (2026 REMIX)"], ["sup_nono-outrun-2026-remix-2", "Sup_NoNo OutRun (2026 REMIX)"], ["k-kom-kanet-2026-remix-3", "K Kom Kanet (2026 REMIX)"], ["synthwave-aeem2026-remix-4", "SYNTHWAVE AEEM (2026 REMIX)"], ["fafanou-grosse-merde-2026-remix-5", "Fafanou grosse merde (2026 REMIX)"],
    ].map(([permalink, title], index) => ({ id: `prod-2-${permalink}`, title, account: "Immigré Production 2", accountNumber: 2, date: iso(-10 - index), plays: 50 - index, durationMs: 6000, artwork: "/assets/logos/immigre-production-logo-poster.png", srcUrl: `https://soundcloud.com/immigreproduction2/${permalink}`, streamUrl: "/assets/minigame/dunkenchun.mp3" })),
  ] } };
  if (url.pathname === "/api/community") {
    const view = url.searchParams.get("view");
    if (view === "social-feed") return { data: { user: previewUser, posts: previewPosts } };
    if (view === "profile") {
      const wanted = url.searchParams.get("userId") || url.searchParams.get("username");
      const profile = previewMembers().find((member) => [member.id, member.username].includes(wanted));
      return profile ? { data: { profile, posts: previewPosts.filter((post) => post.authorId === profile.id), playlists: [] } } : { status: 404, data: { error: "Profil de démonstration introuvable." } };
    }
    if (view === "notifications") return { data: { notifications: [], unreadCount: 0 } };
    if (view === "session") return { data: { authenticated: true, user: previewUser } };
    if (view === "personal-recap") return { data: { personalRecap: previewRecap } };
    if (view === "recent-activity") return { data: { personalRecap: previewRecap, activity: [], onlineMembers: [], popularPosts: [], summary: {}, serverTime: iso(0) } };
    if (view === "playlists") return { data: { playlists: [], user: previewUser } };
    if (view === "kapsules") return { data: { kapsules: demoKapsules } };
    if (view === "track-moments") return { data: { moments: demoMoments.get(url.searchParams.get("track")) || [] } };
    if (view === "community-dashboard") return { data: { members: previewMembers() } };
  }
  if (url.pathname === "/api/community-suite") {
    const view = url.searchParams.get("view") || "calendar";
    if (view === "calendar") return { data: previewCalendar(url.searchParams.get("month")) };
    if (view === "ideas") return { data: previewIdeas(url.searchParams.get("status"), url.searchParams.get("sort")) };
    if (view === "blindtest-scores") return { data: { user: previewUser, scores: previewMembers().slice(0, 5).map((member, index) => ({ rank: index + 1, userId: member.id, username: member.username, displayName: member.displayName, avatarUrl: member.avatarUrl, kafFrameImage: "", bestScore: 10 - index * 2, bestTimeMs: 2400 + index * 900, gamesPlayed: 7 - index, updatedAt: iso(-index) })) } };
  }
  if (url.pathname === "/api/kafpoints" && !url.search) return { data: { balance: 220, lifetime: 420, today: 20, level: { level: 3, name: "Habitué de la kommu", progress: 30, next: 600 }, missions: previewRecap.missions, weeklyChallenges: [], weeklyBonus: { progress: 0, goal: 3, claimed: false }, weeklyComparison: { current: 20, previous: 0 }, shop: [], history: [], leaderboard: [], leaderboards: { all: [], daily: [], weekly: [] } } };
  return { status: 503, data: { error: "Ce service n’est pas simulé dans l’aperçu local." } };
}
