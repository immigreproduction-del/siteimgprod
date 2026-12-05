// Kafbouffe: Luigi's weekly meal plan. Private: served only by /api/kafbouffe
// to the accounts listed in KAFBOUFFE_MEMBERS (see kafbouffe.js), never from public/.
// Quantities are for one person. Classic, easy dishes; the only fish is cod.

export const KAFBOUFFE_PLAN = {
  title: "Kafbouffe",
  subtitle: "Perte de gras et énergie : 1 vrai repas par jour, 4 collations prévues, des plats simples et un budget serré.",
  // First Monday of the programme (local date). Before it, the view shows the first week to come.
  weekStart: "2026-12-07",
  targets: [
    { value: "≈ 1 850", label: "kcal par jour" },
    { value: "≈ 120 g", label: "protéines par jour" },
    { value: "0,5–1 kg", label: "perte visée par semaine" },
    { value: "≈ 67 €", label: "courses par semaine (+ ≈ 12 € de placard la 1re fois)" },
  ],
  dayNote: "Le gros repas (≈ 750–900 kcal avec le dessert) fait la moitié de la journée. Les 4 collations remplacent le grignotage.",
  dessert: "Dessert : 150 g de fromage blanc 0 % + 1 fruit. Pas de resservi : l'assiette est déjà calculée.",
  meals: [
    { day: "Lundi", title: "Poulet rôti, pommes de terre et haricots verts", kcal: 875, protein: 64, time: "55 min", color: "#e0902f",
      ingredients: ["2 cuisses de poulet, sans la peau", "300 g de pommes de terre", "250 g de haricots verts surgelés", "1 c. à s. d'huile", "Sel, poivre, herbes de Provence"],
      steps: ["Préchauffe le four à 200 °C.", "Enlève la peau des cuisses : elle se tire facilement.", "Sur la plaque, les cuisses et les pommes de terre en quartiers, avec l'huile, le sel, le poivre et les herbes.", "45 min au four. Retourne tout à mi-cuisson.", "Les haricots verts : 10 min dans l'eau bouillante salée."],
      tomorrow: "Demain, spaghetti bolognaise. Les steaks vont directement du congélateur à la poêle." },
    { day: "Mardi", title: "Spaghetti bolognaise", kcal: 860, protein: 68, time: "30 min", color: "#c8402a",
      ingredients: ["90 g de spaghetti", "2 steaks hachés 5 % (même surgelés)", "½ boîte de tomates concassées", "1 oignon, 1 carotte", "1 c. à c. d'huile", "10 g d'emmental râpé"],
      steps: ["Coupe l'oignon et la carotte en petits dés et fais-les revenir 5 min dans l'huile.", "Ajoute les steaks et écrase-les à la spatule jusqu'à ce qu'ils soient cuits.", "Ajoute les tomates, le sel, le poivre et les herbes : 15 min à feu doux.", "Pendant ce temps, cuis les spaghetti. 90 g, c'est une vraie portion, pas une montagne.", "Mets l'emmental par-dessus."],
      tomorrow: "Demain : omelette, 15 min chrono. Et c'est le jour du caddie 2." },
    { day: "Mercredi", title: "Omelette jambon-fromage et salade", kcal: 765, protein: 58, time: "15 min", color: "#e8a317", tag: "Express",
      ingredients: ["3 œufs", "2 tranches de jambon blanc", "20 g d'emmental râpé", "Salade verte", "1 c. à c. d'huile + moutarde", "2 tranches de pain complet"],
      steps: ["Bats les œufs avec du sel et du poivre.", "Fais chauffer le jambon en morceaux 1 min dans la poêle, puis verse les œufs.", "Mets le fromage dessus et plie l'omelette en deux quand le dessus est presque pris.", "Sers avec la salade (vinaigrette : l'huile et un peu de moutarde) et le pain."],
      tomorrow: "Demain, cabillaud en papillote. Garde-le au frigo, en bas." },
    { day: "Jeudi", title: "Cabillaud en papillote, riz et petits légumes", kcal: 750, protein: 57, time: "30 min", color: "#3a8fb7",
      ingredients: ["200 g de cabillaud (frais ou surgelé)", "90 g de riz", "1 courgette, 1 carotte", "½ citron", "1 c. à c. d'huile", "Sel, poivre, herbes"],
      steps: ["Préchauffe le four à 200 °C et lance le riz.", "Coupe la courgette et la carotte en rondelles fines et pose-les sur une grande feuille de papier cuisson.", "Mets le cabillaud dessus, avec les rondelles de citron, le sel, le poivre, les herbes et l'huile.", "Ferme bien la papillote et laisse 20 min au four (25 min si le cabillaud est surgelé)."],
      tomorrow: "Demain, steak-frites maison : des frites au four, sans friteuse." },
    { day: "Vendredi", title: "Steak haché, frites au four et salade", kcal: 755, protein: 59, time: "40 min", color: "#b5562c",
      ingredients: ["2 steaks hachés 5 %", "300 g de pommes de terre", "1 c. à s. d'huile", "Salade verte", "1 c. à s. de ketchup ou de moutarde"],
      steps: ["Préchauffe le four à 220 °C. Coupe les pommes de terre en frites, mélange-les avec l'huile et le sel.", "Étale-les sur du papier cuisson : 30 à 35 min au four, en les retournant une fois.", "Fais cuire les steaks 3 à 4 min de chaque côté à la poêle, sans matière grasse.", "Salade à côté. 1 c. à s. de ketchup, sans culpabiliser."],
      tomorrow: "Demain, dinde aux champignons : 25 min, rien de compliqué." },
    { day: "Samedi", title: "Escalope de dinde aux champignons et pâtes", kcal: 840, protein: 74, time: "25 min", color: "#8a6a3a",
      ingredients: ["2 escalopes de dinde (≈ 200 g)", "200 g de champignons de Paris", "1 oignon", "3 c. à s. de crème légère", "80 g de pâtes", "1 c. à c. d'huile"],
      steps: ["Lance les pâtes.", "Coupe la dinde en lanières et fais-la dorer 5 min dans l'huile, puis mets-la de côté.", "Dans la même poêle, fais revenir l'oignon et les champignons émincés pendant 5 min.", "Remets la dinde, ajoute la crème, le sel et le poivre, et laisse 2 min. Sers avec les pâtes."],
      tomorrow: "Demain, rôti de porc : 1 h de four, et tu n'as rien d'autre à faire." },
    { day: "Dimanche", title: "Rôti de porc, pommes de terre et carottes", kcal: 845, protein: 71, time: "1 h 10", color: "#9c4a3a",
      ingredients: ["1 rôti de porc (≈ 500 g, tu en manges 200 g)", "300 g de pommes de terre", "2 carottes", "1 c. à s. d'huile", "Sel, poivre, herbes"],
      steps: ["Préchauffe le four à 180 °C.", "Mets le rôti au milieu du plat, avec les pommes de terre et les carottes en morceaux autour. Ajoute l'huile, le sel, le poivre et les herbes.", "1 h au four. Arrose avec le jus à mi-cuisson.", "Coupe 200 g pour toi. Le reste va au frigo en tranches, pour les tartines (collation D)."],
      tomorrow: "Demain, poulet rôti. Le caddie 1 de la semaine, c'est aujourd'hui." },
  ],
  snacksRule: "4 collations par jour, dont au moins 2 avec des protéines (A, B, D ou G). Faim en dehors ? Un grand verre d'eau, 15 min d'attente, puis des crudités à volonté. Biscuits, chips et sodas ne vont pas dans le caddie.",
  snacks: [
    { key: "A", title: "Fromage blanc + flocons d'avoine", detail: "150 g de fromage blanc 0 %, 30 g de flocons, 1 c. à c. de miel", kcal: 230, protein: 16 },
    { key: "B", title: "2 œufs durs + 1 pomme", detail: "La plus pratique à emporter", kcal: 230, protein: 13 },
    { key: "C", title: "Yaourt nature + banane", detail: "1 yaourt nature + 1 banane", kcal: 170, protein: 6 },
    { key: "D", title: "Tartines au jambon", detail: "2 tranches de pain complet, 2 tranches de jambon (ou du rôti), moutarde", kcal: 250, protein: 20 },
    { key: "E", title: "Crudités + fromage", detail: "Bâtonnets de carotte et de concombre + 30 g d'emmental", kcal: 160, protein: 9 },
    { key: "F", title: "Pop-corn maison", detail: "25 g de maïs à la poêle, sans beurre, un peu de sel", kcal: 100, protein: 3 },
    { key: "G", title: "Verre de lait + fruit", detail: "300 ml de lait demi-écrémé + 1 fruit", kcal: 220, protein: 10 },
  ],
  // Two shops a week so fresh food stays fresh. offset: days from the week's Monday
  // (-1 = the Sunday before, 2 = Wednesday).
  shopping: [
    { title: "Caddie 1", offset: -1, covers: "Lundi → mercredi, et tout ce qui se garde", groups: [
      { group: "Viande, œufs, frais", items: [
        ["Cuisses de poulet", "2", 3], ["Steaks hachés 5 % surgelés", "boîte de 10", 7], ["Jambon blanc", "8 tranches", 3.2],
        ["Œufs", "18", 4], ["Fromage blanc 0 %", "2 pots de 1 kg", 3.5], ["Yaourts nature", "8", 1.5],
        ["Emmental râpé", "200 g", 2], ["Lait demi-écrémé", "1 L", 1]] },
      { group: "Féculents", items: [
        ["Pommes de terre", "2,5 kg", 2.5], ["Pâtes (spaghetti)", "500 g", 0.9], ["Riz", "1 kg", 1.5],
        ["Pain complet tranché", "1 paquet", 1.6], ["Flocons d'avoine", "500 g", 1]] },
      { group: "Fruits et légumes", items: [
        ["Haricots verts surgelés", "1 kg", 2], ["Oignons", "1 kg", 1.3], ["Carottes", "1 kg", 1.2], ["Tomates concassées", "1 boîte", 0.8],
        ["Salade verte", "1", 1], ["Concombre", "1", 0.9], ["Pommes", "1 kg", 2], ["Bananes", "1 kg", 1.8]] },
      { group: "Placard (seulement si tu n'en as pas)", items: [
        ["Huile d'olive ou de colza", "1 bouteille", 3], ["Moutarde et ketchup", "1 de chaque", 2], ["Herbes de Provence, sel, poivre", "", 2],
        ["Miel", "1 pot", 2.5], ["Maïs à pop-corn", "500 g", 1.5], ["Papier cuisson", "1 rouleau", 1]] },
    ] },
    { title: "Caddie 2", offset: 2, covers: "Jeudi → dimanche, le frais", groups: [
      { group: "Viande, poisson, frais", items: [
        ["Cabillaud (frais ou surgelé)", "200 g", 3.5], ["Escalopes de dinde", "2", 3], ["Rôti de porc", "≈ 500 g", 4.5],
        ["Crème légère 15 %", "20 cl", 1], ["Lait demi-écrémé", "1 L", 1]] },
      { group: "Fruits et légumes", items: [
        ["Champignons de Paris", "250 g", 1.4], ["Courgette", "1", 0.7], ["Carottes", "1 kg", 1.2], ["Salade verte", "1", 1],
        ["Citron", "1", 0.4], ["Pommes ou clémentines", "1 kg", 2], ["Bananes", "1 kg", 1.8]] },
      { group: "Pain", items: [["Pain complet tranché", "1 paquet", 1.6]] },
    ] },
  ],
  prepNote: "Pas de grosse prépa : 20 minutes après chaque caddie suffisent.",
  prep: [
    "Après le caddie 1 : cuis 6 œufs durs (10 min dans l'eau bouillante, ils se gardent 5 jours au frigo dans leur coquille).",
    "Toujours après le caddie 1 : coupe des bâtonnets de carotte et de concombre et range-les dans une boîte au frigo, pour les collations.",
    "Les steaks hachés restent au congélateur et se cuisent sans décongeler. Il en restera pour la semaine suivante.",
    "Après le caddie 2 : 6 œufs durs de plus.",
    "Le reste du rôti de dimanche : en tranches au frigo (3 jours maximum), à la place du jambon dans les tartines.",
  ],
  tips: [
    "Pèse-toi 1 fois par semaine, le même jour, à jeun. Regarde la tendance sur 2 à 3 semaines.",
    "Crevé, affamé le soir, ou plus de 1 kg perdu par semaine ? Ajoute une collation. Rien ne bouge après 3 semaines ? Remplace une collation par des crudités.",
    "Un plat ne te plaît pas ? Échange deux jours entre eux ou refais un plat que tu aimes : tant que les quantités restent les mêmes, ça marche.",
    "L'énergie vient aussi d'ailleurs : 2 L d'eau par jour, 7 à 8 h de sommeil, 30 min de marche en plus du sport.",
    "Boissons : de l'eau, du café ou du thé sans sucre. Les sodas, les jus et l'alcool sont les calories les plus faciles à couper.",
    "Un écart ne fout rien en l'air : reprends au repas suivant, sans sauter de repas pour compenser.",
  ],
  footnote: "Les quantités sont pour une personne : à deux, double le gros repas. Ce sont des estimations pour un homme de 31 ans, 1,87 m et ≈ 97 kg, avec une activité légère et un peu de sport (il dépense ≈ 2 800 kcal par jour, soit un déficit d'environ 900 kcal par jour). Ce sont des repères, pas une prescription : si tu as pris du poids rapidement et que tu es fatigué, fais un bilan chez le médecin.",
};
