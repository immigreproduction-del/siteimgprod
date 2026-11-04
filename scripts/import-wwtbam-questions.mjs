import fs from "node:fs";
import path from "node:path";

const sourcePath = process.argv[2];
const outputPath = process.argv[3] || path.resolve("public/assets/data/kafmillion-questions-fr.json");

if (!sourcePath) {
  throw new Error("Usage: node scripts/import-wwtbam-questions.mjs <questions_library.json> [sortie.json]");
}

const source = JSON.parse(fs.readFileSync(sourcePath, "utf8").replace(/^\uFEFF/, ""));
const structure = source.m_Structure || source;
const french = structure.mAllQuestion?.find((entry) => Number(entry.mLanguage) === 2);

if (!french) throw new Error("Le bloc francais mLanguage: 2 est introuvable.");

const CATEGORY_NAMES = [
  "Arts et littérature",
  "Divertissement",
  "Géographie",
  "Histoire",
  "Langue",
  "Art de vivre",
  "Sciences et nature",
  "Sports et loisirs",
  "BD française",
  "Cuisine du monde",
  "Football",
  "Mangas",
  "Disney",
  "Super-héros",
  "Séries TV",
  "Star Wars",
  "Harry Potter",
];

const levels = Object.fromEntries(Array.from({ length: 15 }, (_, level) => [level, []]));
const sourceCounts = { general: 0, expert: 0, enfant: 0, online: 0 };

function normalizeQuestion(record, sourceName, categoryId) {
  const level = Number(record.Level);
  const correct = Number(record.RightAnswer);
  const answers = Array.isArray(record.Answers) && record.Answers.length === 4
    ? record.Answers.map(String)
    : [record.A, record.B, record.C, record.D].map((answer) => String(answer ?? ""));

  if (!Number.isInteger(level) || level < 0 || level > 14) {
    throw new Error(`Niveau invalide pour la question ${record.Number}: ${record.Level}`);
  }
  if (!String(record.Question || "").trim() || answers.some((answer) => !answer.trim())) {
    throw new Error(`Question ${record.Number} incomplète.`);
  }
  if (!Number.isInteger(correct) || correct < 0 || correct > 3) {
    throw new Error(`Bonne réponse invalide pour la question ${record.Number}.`);
  }

  let fiftyWrong = Number(record.FiftyWrong);
  if (!Number.isInteger(fiftyWrong) || fiftyWrong < 0 || fiftyWrong > 3 || fiftyWrong === correct) {
    fiftyWrong = [0, 1, 2, 3].find((index) => index !== correct);
  }

  const category = sourceName === "enfant"
    ? "Questions enfant"
    : sourceName === "online"
      ? "Questions online"
      : CATEGORY_NAMES[categoryId] || `Catégorie ${categoryId}`;

  return {
    id: Number(record.Number),
    level,
    source: sourceName,
    category,
    difficulty: `Niveau ${level + 1} · ${category}`,
    question: String(record.Question).trim(),
    answers,
    correct,
    fiftyWrong,
  };
}

function addPacks(packs, sourceName) {
  for (const pack of packs || []) {
    const categoryId = Number(pack.mCategory);
    for (const record of pack.mQuestions || []) {
      levels[Number(record.Level)].push(normalizeQuestion(record, sourceName, categoryId));
      sourceCounts[sourceName] += 1;
    }
  }
}

function addFlat(records, sourceName) {
  for (const record of records || []) {
    levels[Number(record.Level)].push(normalizeQuestion(record, sourceName, Number(record.Category)));
    sourceCounts[sourceName] += 1;
  }
}

addPacks(french.mGeneralQuestion, "general");
addPacks(french.mExpertQuestion, "expert");
addFlat(french.mChildQuestion, "enfant");
addFlat(french.mOnlineQuestion, "online");

const allQuestions = Object.values(levels).flat();
if (allQuestions.length !== 6385) {
  throw new Error(`6 385 questions françaises attendues, ${allQuestions.length} trouvées.`);
}
if (Object.values(levels).some((questions) => questions.length === 0)) {
  throw new Error("Au moins un des quinze niveaux ne contient aucune question.");
}
if (new Set(allQuestions.map(({ id }) => id)).size !== allQuestions.length) {
  throw new Error("La banque française contient des identifiants en double.");
}

const output = {
  version: "wwtbam-fr-6385-v1",
  language: "fr",
  total: allQuestions.length,
  sourceCounts,
  levels,
};

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(output), "utf8");

const levelSummary = Object.entries(levels).map(([level, questions]) => `${level}:${questions.length}`).join(", ");
console.log(`Banque française importée: ${allQuestions.length} questions.`);
console.log(`Sources: ${JSON.stringify(sourceCounts)}`);
console.log(`Niveaux: ${levelSummary}`);
