import { getTrackCatalog } from "./tracks.js";

const schemas = new WeakMap();
const ladder = [0, 1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 750, 1000];
let bankPromise;
export async function ensureGameSessions(db) {
  if (!schemas.has(db)) schemas.set(db, (async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_game_sessions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, questions_json TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '[]', score INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      time_ms INTEGER NOT NULL DEFAULT 0, stats_recorded INTEGER NOT NULL DEFAULT 0, expires_at TEXT NOT NULL
    )`).run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_game_user_idx ON community_game_sessions(user_id, kind, status, created_at)").run();
  })().catch((error) => { schemas.delete(db); throw error; }));
  return schemas.get(db);
}
const shuffled = (values) => {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
};
export async function millionQuestions(env, request, themes = []) {
  if (!bankPromise) {
    const url = new URL("/assets/data/kafmillion-questions-fr.json", request.url);
    bankPromise = (env.ASSETS ? env.ASSETS.fetch(new Request(url, { signal: AbortSignal.timeout(10000) })) : fetch(url, { signal: AbortSignal.timeout(10000) })).then(async (response) => {
      if (!response.ok) throw new Error("Banque de questions indisponible.");
      return response.json();
    }).catch((error) => { bankPromise = null; throw error; });
  }
  const bank = await bankPromise;
  const categories = new Set(["BD française", "Cuisine du monde", "Football", "Mangas", "Disney", "Super-héros", "Séries TV", "Star Wars", "Harry Potter"]);
  const chosen = new Set(Array.isArray(themes) ? themes.map(String).slice(0, 20) : []);
  const seen = new Set();
  return Array.from({ length: 15 }, (_, level) => {
    const pool = (bank.levels[level] || []).filter((q) => (chosen.size ? chosen.has(q.category) : !categories.has(q.category)) && !seen.has(q.question));
    const question = shuffled(pool)[0];
    if (!question) throw new Error("Les thèmes choisis ne couvrent pas tous les niveaux.");
    seen.add(question.question);
    return question;
  });
}
export async function blindQuestions(env) {
  const tracks = (await getTrackCatalog(env)).tracks || [];
  const unique = [...new Map(tracks.filter((track) => track.streamUrl).map((track) => [track.title, track])).values()];
  if (unique.length < 10) throw new Error("Catalogue blindtest incomplet.");
  return shuffled(unique).slice(0, 10);
}
export async function createGameSession(db, userId, kind, questions, id = crypto.randomUUID()) {
  await ensureGameSessions(db);
  const now = new Date().toISOString();
  await db.prepare("INSERT INTO community_game_sessions (id,user_id,kind,questions_json,created_at,updated_at,expires_at) VALUES (?,?,?,?,?,?,?)")
    .bind(id, userId, kind, JSON.stringify(questions), now, now, new Date(Date.now() + 6 * 3600000).toISOString()).run();
  return { runId: id, userId, questions };
}
export async function gameSession(db, userId, id, kind) {
  await ensureGameSessions(db);
  const row = await db.prepare("SELECT * FROM community_game_sessions WHERE id = ? AND user_id = ? AND kind = ?").bind(String(id || ""), userId, kind).first();
  if (!row) throw Object.assign(new Error("Partie introuvable. Relance une nouvelle partie."), { status: 409 });
  return { ...row, questions: JSON.parse(row.questions_json), answers: JSON.parse(row.answers_json) };
}
export async function answerGame(db, userId, kind, { runId, round, answer }) {
  const session = await gameSession(db, userId, runId, kind);
  const index = Number(round);
  if (!Number.isInteger(index) || index < 0 || index >= session.questions.length) throw new Error("Manche invalide.");
  if (session.answers[index]) {
    if (String(session.answers[index].answer) !== String(answer)) throw new Error("Cette réponse est déjà définitive.");
    return { ...session.answers[index], score: session.score };
  }
  if (index !== session.answers.length || session.status !== "active" || Date.parse(session.expires_at) < Date.now()) throw new Error("Partie expirée ou manche hors séquence.");
  const elapsed = Date.now() - Date.parse(session.updated_at);
  if (elapsed < 250) throw new Error("Réponse trop rapide. Réessaie.");
  const correct = kind === "million" ? session.questions[index].correct : session.questions[index].id;
  if (kind === "million" && (!Number.isInteger(answer) || answer < 0 || answer > 3)) throw new Error("Réponse invalide.");
  const result = { answer, correct, accepted: true, isCorrect: String(answer) === String(correct) };
  const answers = [...session.answers, result];
  const score = session.score + (result.isCorrect ? 1 : 0);
  const completed = answers.length === session.questions.length || (kind === "million" && !result.isCorrect);
  const timeMs = session.time_ms + (result.isCorrect ? Math.min(elapsed, 600000) : 0);
  const update = await db.prepare("UPDATE community_game_sessions SET answers_json=?,score=?,status=?,updated_at=?,time_ms=? WHERE id=? AND user_id=? AND answers_json=? AND status='active'")
    .bind(JSON.stringify(answers), score, completed ? "completed" : "active", new Date().toISOString(), timeMs, runId, userId, session.answers_json).run();
  if (!Number(update.meta?.changes)) return answerGame(db, userId, kind, { runId, round, answer });
  return { ...result, score };
}
export function millionResult(session) {
  const correctAnswers = session.score;
  const failed = session.answers.some((answer) => !answer.isCorrect);
  const outcome = correctAnswers === 15 ? "victory" : failed ? "defeat" : "quit";
  const gain = failed ? correctAnswers >= 10 ? 200 : correctAnswers >= 5 ? 20 : 0 : ladder[correctAnswers];
  return { gain, outcome, correctAnswers, reachedQuestion: Math.min(15, session.answers.length + (failed ? 0 : 1)), reachedTier: Math.min(3, Math.floor(correctAnswers / 5) + 1) };
}
