// Kafbouffe: Luigi's weekly meal plan. Private: served only by /api/kafbouffe
// to the accounts listed in KAFBOUFFE_MEMBERS (see kafbouffe.js), never from public/.
// Quantities are for one person. Classic, easy dishes, no fish.

export const KAFBOUFFE_PLAN = {
  title: "Kafbouffe",
  subtitle: "Perte de gras et énergie : un petit déj, 1 vrai repas par jour et 4 collations prévues, des plats simples et un budget serré.",
  // First Monday of the programme (local date). Before it, the view shows the first week to come.
  weekStart: "2026-12-07",
  targets: [
    { value: "≈ 1 850", label: "kcal par jour" },
    { value: "≈ 125 g", label: "protéines par jour" },
    { value: "0,5–1 kg", label: "perte visée par semaine" },
    { value: "≈ 72 €", label: "courses par semaine (+ ≈ 17 € de placard la 1re fois)" },
  ],
  dayNote: "Le petit déj, puis le gros repas (≈ 800–975 kcal avec le dessert), qui fait la moitié de la journée. Les 4 collations remplacent le grignotage.",
  breakfast: { title: "Fromage blanc + café", detail: "200 g de fromage blanc 0 % (+ 1 c. à c. de confiture si tu veux) et un café, sans sucre ou avec 1 sucre maximum", kcal: 110, protein: 15 },
  dessert: "Dessert : 150 g de fromage blanc 0 % + 1 fruit. Pas de resservi : l'assiette est déjà calculée.",
  meals: [
    { day: "Lundi", title: "Poulet rôti, pommes de terre et haricots verts au beurre", kcal: 905, protein: 64, time: "55 min", color: "#e0902f",
      ingredients: ["2 cuisses de poulet, sans la peau", "300 g de pommes de terre", "250 g de haricots verts surgelés", "10 g de beurre (1 belle noisette)", "1 c. à c. d'huile", "Sel, poivre, herbes de Provence"],
      steps: ["Préchauffe le four à 200 °C.", "Enlève la peau des cuisses : elle se tire facilement.", "Sur la plaque : les cuisses, les pommes de terre en quartiers, l'huile, le sel, le poivre et les herbes. Mélange avec les mains.", "45 min au four. Retourne tout à mi-cuisson.", "Les haricots verts : 10 min dans l'eau bouillante salée, égouttés, puis le beurre dessus."],
      tomorrow: "Demain, spaghetti bolognaise. Les steaks vont directement du congélateur à la poêle." },
    { day: "Mardi", title: "Spaghetti bolognaise aux carottes et haricots verts", kcal: 975, protein: 61, time: "30 min", color: "#c8402a", tag: "Le plus copieux",
      ingredients: ["2 steaks hachés 15 % (même surgelés)", "60 g de spaghetti", "½ boîte de tomates concassées", "1 oignon, 2 carottes", "150 g de haricots verts surgelés", "5 g de beurre"],
      steps: ["Fais dorer les steaks dans la poêle en les écrasant à la spatule. Pas besoin d'huile : la viande a son gras.", "Ajoute l'oignon et les carottes en petits dés : 5 min.", "Ajoute les tomates, le sel, le poivre et les herbes : 15 min à feu doux.", "Pendant ce temps, cuis les spaghetti et les haricots verts (dans la même eau, les 10 dernières minutes).", "Les haricots verts à côté avec le beurre. Moins de pâtes, plus de légumes : l'assiette reste pleine."],
      tomorrow: "Demain : omelette, 15 min chrono. Et c'est le jour du caddie 2." },
    { day: "Mercredi", title: "Omelette jambon-fromage, salade et tomates cerises", kcal: 795, protein: 58, time: "15 min", color: "#e8a317", tag: "Express",
      ingredients: ["3 œufs", "2 tranches de jambon blanc", "20 g d'emmental râpé", "Salade verte + 6 tomates cerises", "1 c. à s. de sauce salade", "2 tranches de pain complet"],
      steps: ["Bats les œufs avec du sel et du poivre.", "Fais chauffer le jambon en morceaux 1 min dans la poêle, puis verse les œufs.", "Mets le fromage dessus et plie l'omelette en deux quand le dessus est presque pris.", "Sers avec la salade, les tomates cerises, la sauce (1 cuillère, mesurée) et le pain."],
      tomorrow: "Demain, poulet et poêlée de légumes : tout se fait dans une seule poêle." },
    { day: "Jeudi", title: "Poulet sauté, poêlée de légumes et riz", kcal: 830, protein: 69, time: "25 min", color: "#5a9e4b",
      ingredients: ["200 g de filet de poulet", "300 g de poêlée de légumes surgelée", "70 g de riz", "5 g de beurre", "1 c. à c. d'huile", "1 c. à s. de sauce soja (ou sel, poivre, paprika)"],
      steps: ["Lance le riz.", "Coupe le poulet en dés et fais-le dorer 5 à 6 min dans l'huile.", "Ajoute la poêlée surgelée : 8 à 10 min en remuant.", "La sauce soja à la fin, et le beurre dans le riz."],
      tomorrow: "Demain, steak-frites maison : des frites au four, sans friteuse." },
    { day: "Vendredi", title: "Steak haché, frites au four et salade", kcal: 840, protein: 54, time: "40 min", color: "#b5562c",
      ingredients: ["2 steaks hachés 15 %", "250 g de pommes de terre", "1 c. à c. d'huile", "Salade verte", "1 c. à s. de ketchup ou de moutarde"],
      steps: ["Préchauffe le four à 220 °C. Coupe les pommes de terre en frites, mélange-les bien avec l'huile et le sel.", "Étale-les sur du papier cuisson : 30 à 35 min au four, en les retournant une fois.", "Fais cuire les steaks 3 à 4 min de chaque côté à la poêle, sans matière grasse.", "Salade à côté. 1 c. à s. de ketchup, sans culpabiliser."],
      tomorrow: "Demain, dinde aux champignons : 25 min, rien de compliqué." },
    { day: "Samedi", title: "Escalope de dinde aux champignons et pâtes", kcal: 840, protein: 74, time: "25 min", color: "#8a6a3a",
      ingredients: ["2 escalopes de dinde (≈ 200 g)", "200 g de champignons de Paris", "1 oignon", "3 c. à s. de crème légère", "80 g de pâtes", "1 c. à c. d'huile"],
      steps: ["Lance les pâtes.", "Coupe la dinde en lanières et fais-la dorer 5 min dans l'huile, puis mets-la de côté.", "Dans la même poêle, fais revenir l'oignon et les champignons émincés pendant 5 min.", "Remets la dinde, ajoute la crème, le sel et le poivre, et laisse 2 min. Sers avec les pâtes."],
      tomorrow: "Demain, côte de porc : 35 min, et le four fait le gros du travail." },
    { day: "Dimanche", title: "Côte de porc échine, pommes de terre et carottes", kcal: 865, protein: 49, time: "35 min", color: "#9c4a3a",
      ingredients: ["1 côte de porc échine (≈ 200 g avec l'os)", "300 g de pommes de terre", "2 carottes", "1 c. à c. d'huile", "Sel, poivre, herbes"],
      steps: ["Préchauffe le four à 200 °C.", "Pommes de terre et carottes en rondelles sur la plaque, avec l'huile, le sel, le poivre et les herbes : 35 min au four.", "15 min avant la fin, fais cuire la côte à la poêle sans matière grasse, 5 à 6 min de chaque côté.", "Laisse-la reposer 2 min avant de couper."],
      tomorrow: "Demain, poulet rôti. Le caddie 1 de la semaine, c'est aujourd'hui." },
  ],
  // A dish to swap in on any day, as long as it replaces that day's meal.
  joker: {
    title: "Grande salade tomates-mozza",
    kcal: 890, protein: 57,
    detail: "Elle remplace le plat de n'importe quel jour : salade verte, ≈ 15 tomates cerises, 1 boule de mozzarella (125 g), 2 tranches de jambon, 2 c. à s. de sauce salade et 2 tranches de pain complet. Le dessert reste le même. La sauce se mesure à la cuillère : c'est elle qui fait grimper.",
  },
  snacksRule: "4 collations par jour, dont au moins 2 avec des protéines (A, B, D, G ou H). Faim en dehors ? Un grand verre d'eau, 15 min d'attente, puis des carottes ou des tomates cerises à volonté. Biscuits, chips et sodas ne vont pas dans le caddie.",
  snacks: [
    { key: "A", title: "Fromage blanc + flocons d'avoine", detail: "150 g de fromage blanc 0 %, 30 g de flocons, 1 c. à c. de confiture", kcal: 230, protein: 16 },
    { key: "B", title: "2 œufs durs + 1 pomme", detail: "La plus pratique à emporter", kcal: 230, protein: 13 },
    { key: "C", title: "Yaourt nature + banane", detail: "1 yaourt nature + 1 banane", kcal: 170, protein: 6 },
    { key: "D", title: "Tartines au jambon", detail: "2 tranches de pain complet, 2 tranches de jambon, moutarde", kcal: 250, protein: 20 },
    { key: "E", title: "Carottes, tomates cerises + fromage", detail: "Bâtonnets de carotte, une poignée de tomates cerises + 30 g d'emmental", kcal: 160, protein: 9 },
    { key: "F", title: "Pop-corn maison", detail: "25 g de maïs à la poêle, 5 g de beurre fondu, une pincée de sel", kcal: 140, protein: 3 },
    { key: "G", title: "Verre de lait + fruit", detail: "300 ml de lait demi-écrémé + 1 fruit", kcal: 220, protein: 10 },
    { key: "H", title: "Petite salade tomates-mozza", detail: "Salade, 8 tomates cerises, ½ boule de mozzarella, 1 c. à s. de sauce salade", kcal: 235, protein: 11 },
  ],
  // Two shops a week so fresh food stays fresh. offset: days from the week's Monday
  // (-1 = the Sunday before, 2 = Wednesday).
  shopping: [
    { title: "Caddie 1", offset: -1, covers: "Lundi → mercredi, et tout ce qui se garde", groups: [
      { group: "Viande, œufs, frais", items: [
        ["Cuisses de poulet", "2", 3], ["Steaks hachés 15 % surgelés", "boîte de 10", 7], ["Jambon blanc", "8 tranches", 3.2],
        ["Œufs", "18", 4], ["Fromage blanc 0 %", "2 pots de 1 kg", 3.5], ["Yaourts nature", "8", 1.5],
        ["Emmental râpé", "200 g", 2], ["Mozzarella", "2 boules", 1.8], ["Lait demi-écrémé", "1 L", 1]] },
      { group: "Féculents", items: [
        ["Pommes de terre", "2,5 kg", 2.5], ["Pâtes (spaghetti)", "500 g", 0.9], ["Riz", "1 kg", 1.5],
        ["Pain complet tranché", "1 paquet", 1.6], ["Flocons d'avoine", "500 g", 1]] },
      { group: "Fruits et légumes", items: [
        ["Haricots verts surgelés", "1 kg", 2], ["Poêlée de légumes surgelée", "1 kg", 2.5], ["Oignons", "1 kg", 1.3], ["Carottes", "1 kg", 1.2],
        ["Tomates concassées", "1 boîte", 0.8], ["Salade verte", "1", 1], ["Tomates cerises", "250 g", 1.8], ["Pommes", "1 kg", 2], ["Bananes", "1 kg", 1.8]] },
      { group: "Placard (seulement si tu n'en as pas)", items: [
        ["Huile d'olive ou de colza", "1 bouteille", 3], ["Beurre", "250 g", 2.2], ["Sauce salade", "1 bouteille", 1.8], ["Moutarde et ketchup", "1 de chaque", 2],
        ["Sauce soja", "1 bouteille", 1.2], ["Herbes de Provence, sel, poivre", "", 2], ["Confiture", "1 pot", 1.8], ["Maïs à pop-corn", "500 g", 1.5], ["Papier cuisson", "1 rouleau", 1]] },
    ] },
    { title: "Caddie 2", offset: 2, covers: "Jeudi → dimanche, le frais", groups: [
      { group: "Viande, frais", items: [
        ["Filets de poulet", "200 g", 3.2], ["Escalopes de dinde", "2", 3], ["Côte de porc échine", "1 (≈ 200 g)", 2],
        ["Crème légère 15 %", "20 cl", 1], ["Fromage blanc 0 %", "1 pot de 1 kg", 1.75], ["Lait demi-écrémé", "1 L", 1]] },
      { group: "Fruits et légumes", items: [
        ["Champignons de Paris", "250 g", 1.4], ["Carottes", "1 kg", 1.2], ["Salade verte", "1", 1], ["Tomates cerises", "250 g", 1.8],
        ["Pommes ou clémentines", "1 kg", 2], ["Bananes", "1 kg", 1.8]] },
      { group: "Pain", items: [["Pain complet tranché", "1 paquet", 1.6]] },
    ] },
  ],
  prepNote: "Pas de grosse prépa : 20 minutes après chaque caddie suffisent.",
  prep: [
    "Après le caddie 1 : cuis 6 œufs durs (10 min dans l'eau bouillante, ils se gardent 5 jours au frigo dans leur coquille).",
    "Toujours après le caddie 1 : coupe des bâtonnets de carotte et range-les dans une boîte au frigo, avec les tomates cerises lavées. C'est ta réserve de grignotage.",
    "Les steaks hachés restent au congélateur et se cuisent sans décongeler. Il en restera 6 pour la semaine suivante.",
    "Après le caddie 2 : 6 œufs durs de plus.",
  ],
  tips: [
    "Pèse-toi 1 fois par semaine, le même jour, à jeun. Regarde la tendance sur 2 à 3 semaines.",
    "Crevé, affamé le soir, ou plus de 1 kg perdu par semaine ? Ajoute une collation. Rien ne bouge après 3 semaines ? Remplace une collation par des carottes ou des tomates cerises.",
    "Un plat ne te plaît pas ? Échange deux jours entre eux, ou prends la salade joker : tant que les quantités restent les mêmes, ça marche.",
    "Beurre, sauce salade, huile : ce sont les petites quantités qui comptent le plus. Mesure-les à la cuillère plutôt qu'à l'œil.",
    "L'énergie vient aussi d'ailleurs : 2 L d'eau par jour, 7 à 8 h de sommeil, 30 min de marche en plus du sport.",
    "Boissons : de l'eau, du café ou du thé sans sucre. Les sodas, les jus et l'alcool sont les calories les plus faciles à couper.",
    "Un écart ne fout rien en l'air : reprends au repas suivant, sans sauter de repas pour compenser.",
  ],
  footnote: "Les quantités sont pour une personne : à deux, double le gros repas. Ce sont des estimations pour un homme de 31 ans, 1,87 m et ≈ 97 kg, avec une activité légère et un peu de sport (il dépense ≈ 2 800 kcal par jour, soit un déficit d'environ 950 kcal par jour). Ce sont des repères, pas une prescription : si tu as pris du poids rapidement et que tu es fatigué, fais un bilan chez le médecin.",
};
