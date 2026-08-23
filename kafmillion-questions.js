(() => {
  "use strict";

  const question = (category, difficulty, text, answers, correct) => ({
    category,
    difficulty,
    question: text,
    answers,
    correct,
  });

  const tiers = {
    1: [
      question("Géographie", "Très facile", "Quelle est la capitale de la France ?", ["Paris", "Lyon", "Marseille", "Bordeaux"], 0),
      question("Sciences et nature", "Très facile", "Quelle planète est surnommée la planète rouge ?", ["Vénus", "Mars", "Jupiter", "Mercure"], 1),
      question("Culture générale", "Très facile", "Combien de jours compte une semaine ?", ["5", "6", "7", "8"], 2),
      question("Littérature", "Très facile", "Qui a écrit « Le Petit Prince » ?", ["Jules Verne", "Victor Hugo", "Albert Camus", "Antoine de Saint-Exupéry"], 3),
      question("Géographie", "Très facile", "Quel océan sépare principalement l'Europe de l'Amérique ?", ["L'océan Atlantique", "L'océan Indien", "L'océan Pacifique", "L'océan Arctique"], 0),
      question("Sport", "Très facile", "Dans quel sport dispute-t-on le Tour de France ?", ["La course à pied", "Le cyclisme", "La natation", "Le tennis"], 1),
      question("Sciences et nature", "Très facile", "Quel est le plus grand animal terrestre actuel ?", ["Le rhinocéros", "La girafe", "L'éléphant d'Afrique", "L'hippopotame"], 2),
      question("Musique", "Très facile", "Quelle chanteuse française a rendu célèbre « La Vie en rose » ?", ["Dalida", "France Gall", "Mylène Farmer", "Édith Piaf"], 3),
      question("Expressions françaises", "Très facile", "Que signifie « donner sa langue au chat » ?", ["Renoncer à trouver une réponse", "Parler trop vite", "Mentir à quelqu'un", "Raconter un secret"], 0),
      question("Cinéma", "Très facile", "Quel jeune sorcier porte une cicatrice en forme d'éclair ?", ["Merlin", "Harry Potter", "Gandalf", "Docteur Strange"], 1),
      question("Culture générale", "Très facile", "Quelles sont les trois couleurs du drapeau français ?", ["Vert, blanc, rouge", "Bleu, jaune, rouge", "Bleu, blanc, rouge", "Noir, blanc, rouge"], 2),
      question("Calcul simple", "Très facile", "Combien font 6 + 7 ?", ["11", "12", "14", "13"], 3),
      question("Séries", "Très facile", "Dans quelle ville vivent les Simpson ?", ["Springfield", "South Park", "Riverdale", "Smallville"], 0),
      question("Sciences et nature", "Très facile", "À quoi correspond la formule H₂O ?", ["Au sel", "À l'eau", "À l'oxygène", "Au sucre"], 1),
      question("Histoire de France", "Très facile", "Quelle fête nationale française a lieu le 14 juillet ?", ["La fête du Travail", "L'Armistice", "La fête nationale", "La Toussaint"], 2),
      question("Question absurde", "Très facile", "Lequel de ces objets n'est clairement pas un fruit ?", ["Une pomme", "Une poire", "Une banane", "Une chaise"], 3),
      question("Géographie", "Très facile", "Quel pays est souvent comparé à une botte sur une carte ?", ["L'Italie", "Le Portugal", "La Grèce", "La Croatie"], 0),
      question("Sport", "Très facile", "Combien de joueurs une équipe de football aligne-t-elle au coup d'envoi ?", ["10", "11", "12", "15"], 1),
    ],
    2: [
      question("Histoire", "Difficulté moyenne", "Quels royaumes se sont principalement affrontés pendant la guerre de Cent Ans ?", ["L'Espagne et le Portugal", "La France et l'Allemagne", "La France et l'Angleterre", "L'Italie et l'Autriche"], 2),
      question("Géographie", "Difficulté moyenne", "Quelle est la capitale du Canada ?", ["Toronto", "Montréal", "Vancouver", "Ottawa"], 3),
      question("Cinéma", "Difficulté moyenne", "Qui a réalisé le film « Titanic » sorti en 1997 ?", ["James Cameron", "Steven Spielberg", "Ridley Scott", "Peter Jackson"], 0),
      question("Sciences", "Difficulté moyenne", "Quel élément chimique porte le symbole Fe ?", ["Le fluor", "Le fer", "Le francium", "Le fermium"], 1),
      question("Sport", "Difficulté moyenne", "Sur quelle surface se joue traditionnellement Roland-Garros ?", ["Le gazon", "Le parquet", "La terre battue", "La moquette"], 2),
      question("Expressions françaises", "Difficulté moyenne", "Que signifie « poser un lapin » à quelqu'un ?", ["Lui faire un cadeau", "Lui raconter un mensonge", "Lui préparer un repas", "Ne pas venir à un rendez-vous"], 3),
      question("Littérature", "Difficulté moyenne", "Quel était le véritable nom de Molière ?", ["Jean-Baptiste Poquelin", "François-Marie Arouet", "Honoré Balzac", "Louis-Ferdinand Destouches"], 0),
      question("Géographie", "Difficulté moyenne", "Quel est le plus grand désert chaud du monde ?", ["Le désert de Gobi", "Le Sahara", "Le Kalahari", "Le désert d'Atacama"], 1),
      question("Musique", "Difficulté moyenne", "De quel groupe Freddie Mercury était-il le chanteur ?", ["The Beatles", "Pink Floyd", "Queen", "The Rolling Stones"], 2),
      question("Sciences et nature", "Difficulté moyenne", "Quel organe produit notamment l'insuline ?", ["Le foie", "La rate", "La thyroïde", "Le pancréas"], 3),
      question("Histoire", "Difficulté moyenne", "En quelle année le mur de Berlin est-il tombé ?", ["1989", "1975", "1991", "1968"], 0),
      question("Mythologie", "Difficulté moyenne", "Dans la mythologie grecque, quelle créature avait des serpents à la place des cheveux ?", ["La Chimère", "Méduse", "La Sphinge", "Circé"], 1),
      question("Culture française", "Difficulté moyenne", "À quel département correspond le numéro 13 ?", ["Le Rhône", "Le Var", "Les Bouches-du-Rhône", "Le Vaucluse"], 2),
      question("Séries", "Difficulté moyenne", "Dans quelle série trouve-t-on les continents de Westeros et d'Essos ?", ["Vikings", "The Witcher", "The Last Kingdom", "Game of Thrones"], 3),
      question("Sciences et nature", "Difficulté moyenne", "Lequel de ces mammifères pond des œufs ?", ["L'ornithorynque", "Le koala", "Le paresseux", "Le tatou"], 0),
      question("Calcul simple", "Difficulté moyenne", "Quelle est la moitié de 90 ?", ["40", "45", "50", "55"], 1),
      question("Argot français", "Difficulté moyenne", "Dans l'argot récent, « avoir le seum » signifie surtout…", ["Avoir très faim", "Être très fatigué", "Être dégoûté ou frustré", "Avoir beaucoup de chance"], 2),
    ],
    3: [
      question("Histoire", "Question difficile", "Les traités de Westphalie de 1648 mettent notamment fin à quel conflit européen ?", ["La guerre de Sept Ans", "La guerre de Crimée", "La guerre de Succession d'Espagne", "La guerre de Trente Ans"], 3),
      question("Géographie", "Question difficile", "Quelle est la capitale du Bhoutan ?", ["Thimphou", "Katmandou", "Dacca", "Vientiane"], 0),
      question("Cinéma", "Question difficile", "Quel cinéaste japonais a réalisé « Rashōmon » ?", ["Yasujirō Ozu", "Akira Kurosawa", "Hayao Miyazaki", "Takeshi Kitano"], 1),
      question("Sciences", "Question difficile", "Quel élément chimique porte le symbole W ?", ["Le vanadium", "Le zirconium", "Le tungstène", "Le tellure"], 2),
      question("Histoire des sciences", "Question difficile", "Qui fut la première femme à recevoir un prix Nobel ?", ["Ada Lovelace", "Rosalind Franklin", "Lise Meitner", "Marie Curie"], 3),
      question("Histoire", "Question difficile", "Quel événement est raconté par la tapisserie de Bayeux ?", ["La conquête de l'Angleterre par Guillaume le Conquérant", "La première croisade", "Le sacre de Charlemagne", "La bataille de Waterloo"], 0),
      question("Sciences", "Question difficile", "Quelle propriété de la Terre le pendule de Foucault met-il en évidence ?", ["Sa révolution autour du Soleil", "Sa rotation sur elle-même", "Son champ magnétique", "La dérive des continents"], 1),
      question("Arts", "Question difficile", "Dans quelle ville le mouvement Dada est-il né autour du Cabaret Voltaire ?", ["Berlin", "Paris", "Zurich", "Vienne"], 2),
      question("Vocabulaire français", "Question très difficile", "Qu'est-ce qu'un « hobereau » ?", ["Un artisan itinérant", "Un oiseau de mer", "Un officier de justice", "Un petit noble de campagne"], 3),
      question("Sport", "Question difficile", "Laquelle de ces armes n'appartient pas à l'escrime sportive moderne ?", ["La rapière", "Le fleuret", "L'épée", "Le sabre"], 0),
      question("Biologie", "Question difficile", "Laquelle de ces bases azotées n'entre normalement pas dans la composition de l'ADN ?", ["La thymine", "L'uracile", "La cytosine", "La guanine"], 1),
      question("Histoire", "Question difficile", "Quel nom de code désignait l'opération alliée du débarquement en Normandie ?", ["Market Garden", "Torch", "Overlord", "Barbarossa"], 2),
      question("Musique", "Question très difficile", "Quel compositeur a créé le ballet « Le Sacre du printemps » ?", ["Claude Debussy", "Maurice Ravel", "Sergueï Prokofiev", "Igor Stravinsky"], 3),
      question("Expressions françaises", "Question très difficile", "Que signifie l'expression « être Gros-Jean comme devant » ?", ["Se retrouver déçu après avoir espéré un avantage", "Être particulièrement rassasié", "Refuser d'admettre une erreur", "Prendre une décision trop rapidement"], 0),
      question("Géographie", "Question très difficile", "Quelle est la capitale du Suriname ?", ["Georgetown", "Paramaribo", "Cayenne", "Belmopan"], 1),
    ],
  };

  globalThis.ImmigreKafmillionQuestionBank = {
    tiers,
    total: tiers[1].length + tiers[2].length + tiers[3].length,
    version: "curated-50-v1",
  };
})();
