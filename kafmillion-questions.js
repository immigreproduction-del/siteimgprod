(() => {
  "use strict";

  const hash = (value) => {
    let result = 2166136261;
    for (const character of String(value)) {
      result ^= character.charCodeAt(0);
      result = Math.imul(result, 16777619);
    }
    return result >>> 0;
  };

  const unique = (values) => [...new Set(values.map((value) => String(value)))];

  function question({ tier, difficulty, category, text, correct, wrong }) {
    const correctText = String(correct);
    const alternatives = unique(wrong).filter((answer) => answer !== correctText).slice(0, 3);
    let offset = 1;
    while (alternatives.length < 3) {
      const numeric = Number(correct);
      const fallback = Number.isFinite(numeric) ? String(numeric + offset) : `Autre réponse ${offset}`;
      if (fallback !== correctText && !alternatives.includes(fallback)) alternatives.push(fallback);
      offset += 1;
    }
    const correctIndex = hash(text) % 4;
    const answers = [...alternatives];
    answers.splice(correctIndex, 0, correctText);
    return { tier, difficulty, category, question: text, answers, correct: correctIndex };
  }

  function numeric({ tier, difficulty, category, text, correct, spread = 1 }) {
    const value = Number(correct);
    const candidates = [value + spread, value - spread, value + spread * 2, value - spread * 2, value + spread * 3]
      .filter((candidate) => candidate >= 0 && candidate !== value);
    return question({ tier, difficulty, category, text, correct: value, wrong: candidates });
  }

  const tiers = { 1: [], 2: [], 3: [] };
  const seen = new Set();
  const add = (item) => {
    if (!item?.question || seen.has(item.question)) return;
    seen.add(item.question);
    tiers[item.tier].push(item);
  };

  for (let index = 0; index < 140; index += 1) {
    const left = 2 + (index % 29);
    const right = 1 + ((index * 7) % 24);
    add(numeric({ tier: 1, difficulty: "Question facile", category: "calcul", text: `Combien font ${left} + ${right} ?`, correct: left + right }));
  }
  for (let index = 0; index < 120; index += 1) {
    const right = 2 + ((index * 5) % 18);
    const left = right + 5 + index;
    add(numeric({ tier: 1, difficulty: "Question facile", category: "calcul", text: `Combien font ${left} - ${right} ?`, correct: left - right }));
  }
  for (let index = 0; index < 120; index += 1) {
    const left = 2 + (index % 11);
    const right = 2 + ((index * 3) % 10);
    add(numeric({ tier: 1, difficulty: "Question d'échauffement", category: "calcul", text: `Combien font ${left} × ${right} ?`, correct: left * right, spread: Math.max(1, left) }));
  }
  for (let index = 0; index < 60; index += 1) {
    const minutes = 1 + (index % 30);
    const seconds = (index % 12) * 5;
    const total = minutes * 60 + seconds;
    add(numeric({ tier: 1, difficulty: "Question chrono", category: "conversion", text: `${minutes} min ${String(seconds).padStart(2, "0")} s représentent combien de secondes ?`, correct: total, spread: 10 }));
  }
  for (let index = 0; index < 80; index += 1) {
    const number = 4 + index * 2;
    add(numeric({ tier: 1, difficulty: "Question simple", category: "logique", text: `Quelle est la moitié de ${number} ?`, correct: number / 2, spread: 2 }));
  }

  const tierOneFacts = [
    ["Quelle planète est surnommée la planète rouge ?", "Mars", ["Vénus", "Jupiter", "Mercure"]],
    ["Combien de jours compte une semaine ?", "7", ["5", "6", "8"]],
    ["Quelle couleur obtient-on en mélangeant du bleu et du jaune ?", "Vert", ["Orange", "Violet", "Rouge"]],
    ["Quel animal produit la laine la plus couramment utilisée ?", "Le mouton", ["Le cheval", "La poule", "Le dauphin"]],
    ["Quel océan sépare principalement l'Europe de l'Amérique ?", "Atlantique", ["Pacifique", "Indien", "Arctique"]],
    ["Dans un stream, que signifie généralement AFK ?", "Absent du clavier", ["Audio fortement compressé", "À fond Kaf", "Aucune fenêtre connue"]],
    ["Combien de côtés possède un triangle ?", "3", ["2", "4", "5"]],
    ["Quel mois vient juste après janvier ?", "Février", ["Mars", "Décembre", "Avril"]],
    ["Quelle est la capitale de la France ?", "Paris", ["Lyon", "Bruxelles", "Marseille"]],
    ["Quel instrument possède habituellement des touches noires et blanches ?", "Le piano", ["La trompette", "Le violon", "La batterie"]],
    ["Combien font deux douzaines ?", "24", ["12", "18", "36"]],
    ["Quel sens utilise-t-on principalement pour écouter une musique ?", "L'ouïe", ["Le goût", "L'odorat", "Le toucher"]],
    ["Lequel de ces nombres est pair ?", "18", ["13", "17", "21"]],
    ["Quelle boisson est obtenue à partir de grains torréfiés ?", "Le café", ["Le jus d'orange", "L'eau", "Le lait"]],
    ["Combien de lettres contient le mot Kaf ?", "3", ["2", "4", "5"]],
  ];
  tierOneFacts.forEach(([text, correct, wrong], index) => add(question({ tier: 1, difficulty: index > 9 ? "Question baltrink" : "Culture générale", category: "culture", text, correct, wrong })));

  for (let index = 0; index < 140; index += 1) {
    const left = 12 + (index % 37);
    const right = 6 + ((index * 5) % 31);
    add(numeric({ tier: 2, difficulty: "Question intermédiaire", category: "calcul", text: `Combien font ${left} × ${right} ?`, correct: left * right, spread: Math.max(3, left) }));
  }
  const percentages = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75];
  for (let index = 0; index < 120; index += 1) {
    const percent = percentages[index % percentages.length];
    const base = 20 * (4 + index);
    add(numeric({ tier: 2, difficulty: "Question de pourcentage", category: "calcul", text: `Combien font ${percent} % de ${base} ?`, correct: base * percent / 100, spread: Math.max(5, base / 20) }));
  }
  for (let index = 0; index < 120; index += 1) {
    const divisor = 3 + (index % 17);
    const quotient = 8 + index;
    const dividend = divisor * quotient;
    add(numeric({ tier: 2, difficulty: "Question intermédiaire", category: "calcul", text: `Combien font ${dividend} ÷ ${divisor} ?`, correct: quotient, spread: 2 }));
  }
  for (let index = 0; index < 100; index += 1) {
    const value = 12 + index;
    add(numeric({ tier: 2, difficulty: "Question carrée", category: "logique", text: `Quel est le carré de ${value} ?`, correct: value ** 2, spread: value }));
  }
  for (let index = 0; index < 80; index += 1) {
    const start = 3 + index;
    const step = 2 + (index % 11);
    const sequence = [start, start + step, start + step * 2, start + step * 3];
    add(numeric({ tier: 2, difficulty: "Suite logique", category: "logique", text: `Quel nombre complète la suite ${sequence.join(", ")}, … ?`, correct: start + step * 4, spread: step }));
  }

  const tierTwoFacts = [
    ["Quelle est la capitale de l'Australie ?", "Canberra", ["Sydney", "Melbourne", "Perth"]],
    ["Qui a écrit Les Misérables ?", "Victor Hugo", ["Émile Zola", "Molière", "Albert Camus"]],
    ["Quel élément chimique porte le symbole Fe ?", "Le fer", ["Le fluor", "Le francium", "Le fermium"]],
    ["Quelle langue est principalement parlée au Brésil ?", "Le portugais", ["L'espagnol", "Le français", "L'italien"]],
    ["Quel organe pompe le sang dans le corps humain ?", "Le cœur", ["Le foie", "Le poumon", "Le rein"]],
    ["Quel gaz les plantes absorbent-elles principalement pour la photosynthèse ?", "Le dioxyde de carbone", ["L'oxygène", "L'hélium", "L'hydrogène"]],
    ["Quel peintre a réalisé La Nuit étoilée ?", "Vincent van Gogh", ["Claude Monet", "Pablo Picasso", "Salvador Dalí"]],
    ["Combien de bits composent généralement un octet ?", "8", ["4", "10", "16"]],
    ["Quelle mer borde notamment Nice ?", "La Méditerranée", ["La mer du Nord", "La mer Noire", "La Baltique"]],
    ["Quel est le plus grand organe du corps humain ?", "La peau", ["Le foie", "Le cerveau", "Le cœur"]],
    ["Dans quel pays se trouve la ville de Kyoto ?", "Le Japon", ["La Chine", "La Corée du Sud", "La Thaïlande"]],
    ["Quel compositeur est devenu sourd à la fin de sa vie ?", "Beethoven", ["Mozart", "Vivaldi", "Chopin"]],
    ["Quel nombre est la racine carrée de 144 ?", "12", ["10", "11", "14"]],
    ["Quel métal liquide à température ambiante porte le symbole Hg ?", "Le mercure", ["L'argent", "L'étain", "Le zinc"]],
    ["Quel navigateur a dirigé la première expédition ayant accompli un tour du monde ?", "Magellan", ["Christophe Colomb", "James Cook", "Vasco de Gama"]],
  ];
  tierTwoFacts.forEach(([text, correct, wrong]) => add(question({ tier: 2, difficulty: "Culture générale", category: "culture", text, correct, wrong })));

  for (let index = 0; index < 170; index += 1) {
    const x = 5 + index;
    const coefficient = 2 + (index % 8);
    const constant = 3 + ((index * 7) % 29);
    const result = coefficient * x + constant;
    add(numeric({ tier: 3, difficulty: "Question algébrique", category: "mathématiques", text: `Si ${coefficient}x + ${constant} = ${result}, combien vaut x ?`, correct: x, spread: 2 }));
  }
  for (let index = 0; index < 170; index += 1) {
    const value = 64 + index;
    add(numeric({ tier: 3, difficulty: "Question informatique", category: "informatique", text: `Quelle est la valeur décimale du nombre binaire ${value.toString(2)} ?`, correct: value, spread: 8 }));
  }
  for (let index = 0; index < 120; index += 1) {
    const base = 2 + (index % 8);
    const exponent = 3 + (index % 4);
    const addition = index + 1;
    const result = base ** exponent + addition;
    add(numeric({ tier: 3, difficulty: "Question de puissance", category: "mathématiques", text: `Combien font ${base} puissance ${exponent}, puis + ${addition} ?`, correct: result, spread: Math.max(2, base ** (exponent - 1)) }));
  }
  for (let index = 0; index < 110; index += 1) {
    const divisor = 5 + (index % 13);
    const value = 1000 + index * 37;
    const remainder = value % divisor;
    add(numeric({ tier: 3, difficulty: "Question de raisonnement", category: "mathématiques", text: `Quel est le reste de la division de ${value} par ${divisor} ?`, correct: remainder, spread: 1 }));
  }
  for (let index = 0; index < 100; index += 1) {
    const first = 18 + index * 2;
    const second = 24 + index * 3;
    const gcd = (left, right) => right ? gcd(right, left % right) : left;
    const answer = gcd(first, second);
    add(numeric({ tier: 3, difficulty: "Question kaflégendaire", category: "mathématiques", text: `Quel est le plus grand diviseur commun de ${first} et ${second} ?`, correct: answer, spread: 1 }));
  }

  const tierThreeFacts = [
    ["Quel traité signé en 1957 institue la Communauté économique européenne ?", "Le traité de Rome", ["Le traité de Paris", "Le traité de Lisbonne", "Le traité de Maastricht"]],
    ["Quel physicien a formulé le principe d'incertitude ?", "Werner Heisenberg", ["Niels Bohr", "Richard Feynman", "Paul Dirac"]],
    ["Dans quelle couche de l'atmosphère se trouve principalement la couche d'ozone ?", "La stratosphère", ["La troposphère", "La mésosphère", "La thermosphère"]],
    ["Quel élément chimique porte le symbole W ?", "Le tungstène", ["Le titane", "Le tantale", "Le tellure"]],
    ["Quelle unité du SI mesure l'intensité lumineuse ?", "La candela", ["Le lumen", "Le lux", "Le watt"]],
    ["Quel mathématicien a donné son nom à une célèbre suite commençant par 0, 1, 1, 2, 3 ?", "Fibonacci", ["Euclide", "Gauss", "Euler"]],
    ["Quel philosophe a écrit Critique de la raison pure ?", "Emmanuel Kant", ["René Descartes", "Friedrich Nietzsche", "Baruch Spinoza"]],
    ["Quel empire avait Constantinople pour capitale ?", "L'Empire byzantin", ["L'Empire carolingien", "L'Empire aztèque", "L'Empire perse achéménide"]],
    ["Quel ARN transporte les acides aminés vers le ribosome ?", "L'ARN de transfert", ["L'ARN messager", "L'ARN ribosomique", "L'ARN polymérase"]],
    ["Quel satellite de Saturne possède une atmosphère dense riche en azote ?", "Titan", ["Europe", "Io", "Triton"]],
    ["Quel détroit sépare l'Asie de l'Amérique du Nord ?", "Le détroit de Béring", ["Le détroit de Gibraltar", "Le Bosphore", "Le détroit de Malacca"]],
    ["À quel mouvement artistique associe-t-on principalement Piet Mondrian ?", "De Stijl", ["Le fauvisme", "Le surréalisme", "Le rococo"]],
    ["Quel scientifique a proposé les lois du mouvement planétaire portant son nom ?", "Johannes Kepler", ["Tycho Brahe", "Galilée", "Copernic"]],
    ["Quel composé possède la formule chimique NaHCO₃ ?", "Le bicarbonate de sodium", ["Le chlorure de sodium", "Le carbonate de calcium", "L'ammoniac"]],
    ["Quel écrivain a créé le personnage de Raskolnikov ?", "Fiodor Dostoïevski", ["Léon Tolstoï", "Anton Tchekhov", "Nicolas Gogol"]],
  ];
  tierThreeFacts.forEach(([text, correct, wrong]) => add(question({ tier: 3, difficulty: "Question kaflégendaire", category: "culture", text, correct, wrong })));

  globalThis.ImmigreKafmillionQuestionBank = {
    tiers,
    total: tiers[1].length + tiers[2].length + tiers[3].length,
  };
})();
