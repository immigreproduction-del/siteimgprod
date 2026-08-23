import fs from "node:fs";
import path from "node:path";

const sourcePath = process.argv[2];
const outputPath = process.argv[3] || path.resolve("kafmillion-questions.js");

if (!sourcePath) {
  throw new Error("Usage: node scripts/import-kafmillion-questions.mjs <banque.txt> [sortie.js]");
}

const lines = fs.readFileSync(sourcePath, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
const questions = [];

for (let index = 0; index < lines.length; index += 1) {
  const header = lines[index].trim().match(/^Question\s+(\d+)\s+\(([^)]+)\)\s*:\s*$/i);
  if (!header) continue;

  const number = Number(header[1]);
  const difficulty = header[2].trim();
  const block = [];

  index += 1;
  while (index < lines.length && !/^Question\s+\d+\s+\([^)]+\)\s*:\s*$/i.test(lines[index].trim())) {
    const value = lines[index].trim();
    if (value) block.push(value);
    index += 1;
  }
  index -= 1;

  const answerStart = block.findIndex((line) => /^A\)\s*/.test(line));
  const correctLine = block.find((line) => /^Bonne réponse\s*:\s*[A-D]\s*$/i.test(line));
  const answers = ["A", "B", "C", "D"].map((letter) => {
    const line = block.find((entry) => new RegExp(`^${letter}\\)\\s*`).test(entry));
    return line ? line.replace(new RegExp(`^${letter}\\)\\s*`), "").trim() : "";
  });
  const question = block.slice(0, answerStart).join(" ").trim();

  if (!question || answers.some((answer) => !answer) || !correctLine) {
    throw new Error(`Question ${number} incomplète ou invalide.`);
  }

  const normalizedDifficulty = difficulty.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const tier = normalizedDifficulty.includes("difficile")
    ? 3
    : normalizedDifficulty.includes("moyen")
      ? 2
      : normalizedDifficulty.includes("facile")
        ? 1
        : 0;

  if (!tier) throw new Error(`Difficulté inconnue pour la question ${number}: ${difficulty}`);

  questions.push({
    number,
    tier,
    category: "Banque officielle",
    difficulty,
    question,
    answers,
    correct: "ABCD".indexOf(correctLine.match(/[A-D]\s*$/i)[0].trim().toUpperCase()),
  });
}

const numbers = new Set(questions.map(({ number }) => number));
const texts = new Set(questions.map(({ question }) => question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));
if (questions.length !== 250) throw new Error(`250 questions attendues, ${questions.length} trouvées.`);
if (numbers.size !== questions.length) throw new Error("La banque contient des numéros de question en double.");
const duplicateCount = questions.length - texts.size;
if (duplicateCount) console.warn(`Attention: ${duplicateCount} question(s) identique(s) conservée(s) depuis la banque source.`);

const tiers = { 1: [], 2: [], 3: [] };
questions.forEach(({ number, tier, ...question }) => tiers[tier].push(question));
if (Object.values(tiers).some((tier) => tier.length < 5)) {
  throw new Error("Chaque palier doit contenir au moins cinq questions.");
}

const generated = `(() => {
  "use strict";

  // Fichier généré depuis la banque fournie par Luigi.
  const tiers = ${JSON.stringify(tiers, null, 2)};

  globalThis.ImmigreKafmillionQuestionBank = {
    tiers,
    total: tiers[1].length + tiers[2].length + tiers[3].length,
    version: "luigi-250-v1",
  };
})();
`;

fs.writeFileSync(outputPath, generated, "utf8");
console.log(`Banque importée: ${questions.length} questions (${tiers[1].length} faciles, ${tiers[2].length} moyennes, ${tiers[3].length} difficiles).`);
