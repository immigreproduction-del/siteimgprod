/* Histoires des quartiers. Le décor observe les actions déjà reçues. Aucune
   commande de déplacement, aucun envoi et aucune attribution de monnaie. */
(() => {
  "use strict";
  if(!window.WorldMaps?.desktop)return;
  const scripts=new Map(),pending=[];
  // Les objets restent dans le carnet du joueur, sans inventaire ni récompense monétaire.
  // Nom et position d'apparition près de l'élément du décor.
  const editions={
    kafville:["Le grelot du ponton",622,451],
    coffre:["La couronne de givre",684,343],
    studio:["Le disque du réveillon",842,350],
    foret:["La plume du solstice",573,337],
    qg:["La lune du hublot",671,278],
    toits:["La chaussette du facteur",418,211],
    gare:["Le billet de minuit",802,297],
    supermarche:["La clémentine givrée",720,291],
    kafe:["La tasse de cannelle",569,384],
    plateau:["L’étoile du générique",641,233],
    boite:["La boule à facettes",821,389],
    vieilleboite:["Le disque de décembre",640,412],
    oubliettes:["La clef en sucre",554,300],
    egouts:["La botte du capitaine",490,406],
    trone:["Le diadème du banquet",713,267],
    kafkanap:["La carte du canapé",661,191],
    kafkuisine:["La moufle du marmiton",379,333],
    kafsetup:["Le voyant du direct",711,252],
    plage:["Le goûter de la mouette",616,416],
    oasis:["La palme de glace",704,429],
    erg:["La datte du scarabée",526,422],
    sahara:["La lune de sable",744,338],
    armadillo:["Le chocolat du docteur",839,344],
    armaville:["L’étoile du porche",709,253],
    saloon:["La dernière blanche",234,275],
    sherif:["La clef de la cellule",710,272],
    armagare:["Le télégramme polaire",362,293],
    pistes:["La cloche du départ",445,269],
    telesiege:["La photo des cimes",543,245],
    station:["Le flocon de bienvenue",661,391],
    chalet:["La tasse de Gérard",449,393],
    piste:["Le grelot du fennec",533,255],
    lac:["La lune sous la glace",476,417],
    sommet:["L’étoile du matin",883,217]
  };
  // Chaque motif est émaillé en aplats pour rester lisible sur une branche.
  const gold="#ffcf77", cream="#fff1d2", ink="#241d3f", snow="#d9f9ff";
  const mint="#91efd0", pink="#ff96ad", coral="#fc695e", ice="#85dae9";
  const motifs={
    kafville:["#a52c4e",[
      [gold,"M-15 5Q-10 3-10-4Q-9-16 0-16Q10-16 10-4Q10 1 15 5Q5 11-15 5Z"],
      [cream,"M-10 1Q0 5 10 1L12 4Q0 8-12 4Z M-4 9H4Q3 16 0 16Q-3 16-4 9Z"],
      [ice,"M-19 15Q-14 11-9 15Q-5 18 2 17Q9 17 13 13L16 15Q8 23-3 20Q-11 17-17 19Z"]]],
    coffre:["#186961",[
      [mint,"M0-17A17 17 0 1 1 0 17A17 17 0 1 1 0-17Z M0-10A10 10 0 1 0 0 10A10 10 0 1 0 0-10Z"],
      [snow,"M-15-9L-19-13-10-14-12-19-4-16-5-12-10-12-9-8Z M6-14L9-17 12-11 17-11 16-5 20-2 15 1 12-6Z"],
      [pink,"M0 10Q-18 2-13 14Q-9 20 0 15Q12 21 15 13Q16 4 0 10Z M0 12L9 22 2 20 0 17-4 22-9 21Z"]]],
    studio:["#642852",[
      [cream,"M0-18A18 18 0 1 1 0 18A18 18 0 1 1 0-18Z"],
      [ink,"M0-15A15 15 0 1 1 0 15A15 15 0 1 1 0-15Z"],
      [pink,"M0-7A7 7 0 1 1 0 7A7 7 0 1 1 0-7Z"],
      [cream,"M0-3L1-1 4 0 1 1 0 4-1 1-4 0-1-1Z M-12 2Q-11 11-2 12L-3 10Q-9 9-10 2Z"],
      [ice,"M13-17L15-12 20-10 15-8 13-3 11-8 6-10 11-12Z"]]],
    foret:["#344c6c",[
      [pink,"M-14 17Q-24-11 15-18Q23 10-14 17Z"],
      [snow,"M-17 19Q-8 6 12-14L14-12Q4-2-2 5L4 5 1 8-5 9-15 21Z M-6 10L-11 6-10 2-3 6Z"],
      [gold,"M-14-14L-12-10-8-8-12-7-14-3-15-7-20-8-15-10Z"]]],
    qg:["#214d75",[
      [ice,"M0-19A19 19 0 1 1 0 19A19 19 0 1 1 0-19Z"],
      [ink,"M0-14A14 14 0 1 1 0 14A14 14 0 1 1 0-14Z"],
      [cream,"M3-10C-14-12-14 12 4 10Q-3 5 3-10Z M7-4L9-1 12 0 9 2 7 5 6 2 3 0 6-1Z"],
      [snow,"M-2-19H2V-16H-2Z M-2 16H2V19H-2Z M16-2H19V2H16Z M-19-2H-16V2H-19Z"]]],
    toits:["#8b354f",[
      [coral,"M-9-16H8L7 0Q7 6 13 5Q22 7 17 16Q10 22-4 19Q-13 18-12 10Z"],
      [snow,"M-11-18H10V-11H-11Z M-10-5L-6-2-2-6 2-2 7-6V-1L2 3-2-1-6 3-11 0Z M13 5Q22 7 17 16L12 18Q8 12 13 5Z"],
      [gold,"M-4 8L-2 12 2 14-2 15-4 18-6 15-9 14-6 12Z"]]],
    gare:["#753f3e",[
      [cream,"M-19-3L13-16 17-9Q13-6 18-5L21 2-11 15-14 8Q-10 5-15 4Z"],
      [ink,"M-12 0L2-6 3-3-11 3Z M-9 6L5 0 6 3-8 9Z"],
      [coral,"M6-9L8-10 10-5 8-4Z M10 1L12 0 14 5 12 6Z"],
      [gold,"M4 13L6 17 10 18 6 20 4 24 2 20-2 18 2 17Z"]]],
    supermarche:["#276865",[
      [coral,"M1-9Q15-14 17 0Q19 17 1 18Q-16 20-18 6Q-20-7-6-10Z"],
      [gold,"M0-6Q-14-6-14 5Q-12 16 0 15Q11 14 13 5Q12-7 0-6Z"],
      [cream,"M-1 3L-9-2-8-4 0 0 6-5 8-4 3 2 11 5 10 7 2 5 3 14 0 15-1 6-8 12-10 10Z"],
      [mint,"M-3-11Q-16-10-16-20Q-7-21-3-14Q2-21 11-18Q6-11-3-11Z"],
      [snow,"M16-15L17-11 21-9 17-8 16-4 14-8 11-9 14-11Z"]]],
    kafe:["#723e55",[
      [gold,"M10-7Q24-9 20 1Q18 7 10 7V3Q17 2 17-3Q16-5 10-3Z M-18 11Q-1 13 17 11Q16 17-1 17Q-16 17-18 11Z"],
      [cream,"M-15-8H13L11 5Q10 12-2 12Q-12 12-13 5Z"],
      [coral,"M-15-8Q-1-13 13-8Q2-4-15-8Z M-8-11L5-22 8-19-4-9Z"],
      [pink,"M-7 0Q-7-4-2-1Q4-4 5 0Q6 4-1 8Q-7 4-7 0Z"]]],
    plateau:["#474285",[
      [pink,"M-20 1L-14-3-12 4-18 8Z M13-13L20-10 18-5 13-9Z M11 13L16 12 19 17 14 19Z"],
      [gold,"M0-20L5-7 19-6 8 3 11 17 0 10-12 17-9 3-20-6-6-7Z"],
      [cream,"M0-12L2-4 10-3 4 2 5 9 0 5-6 9-4 2-10-3-2-4Z"]]],
    boite:["#563c85",[
      [ice,"M-2-20H2V-15H-2Z M0-16L13-10 18 1 12 13 0 18-13 13-18 1-13-10Z"],
      [snow,"M0-15L6-8 0-4-6-8Z M-13-9L-7-7-10 0-17 1Z M14-8L17 0 10 0 7-7Z M0-2L7 2 0 8-7 2Z"],
      [pink,"M-17 3L-10 2-6 10-13 12Z M17 3L12 12 6 10 10 2Z M0 10L5 14 0 17-5 14Z"],
      [cream,"M-19-17L-17-13-13-11-17-10-19-6-20-10-23-11-20-13Z M20 6L21 10 24 11 21 13 20 16 18 13 15 11 18 10Z"]]],
    vieilleboite:["#663747",[
      [cream,"M-17-16L15-18 18 15-15 18Z"],
      [coral,"M-14-13L12-15 14 11-12 14Z"],
      [ink,"M-1-12A12 12 0 1 1-1 12A12 12 0 1 1-1-12Z"],
      [gold,"M-1-5A5 5 0 1 1-1 5A5 5 0 1 1-1-5Z M15-8L18-6 8 5 6 3Z"],
      [pink,"M-11 1Q-11-7-4-9L-4-7Q-9-5-9 1Z"]]],
    oubliettes:["#41587a",[
      [snow,"M-1 1L11-13Q19-15 19-10L15-6 17-3 14 0 11-2 5 6Q6 13 0 17Q-8 22-14 16Q-20 9-13 3Q-7-2-1 1Z M-8 5A5 5 0 1 0-8 15A5 5 0 1 0-8 5Z"],
      [coral,"M3-4L7-8 13-6 10-3Z M-1 1L3-4 8-1 5 3Z M-16 7L-12 4-11 7-14 11Z M-13 17L-13 13-10 15-9 19Z"],
      [pink,"M-10-9L-8-5-4-4-8-2-10 2-12-2-16-4-12-5Z"]]],
    egouts:["#246358",[
      [gold,"M-12-17H7L5 3Q10 8 15 6Q21 9 17 16Q5 21-15 17Z"],
      [ink,"M-17 14Q0 18 17 13L16 18Q4 22-17 18Z M-12-13H6V-9H-12Z"],
      [mint,"M-15 22Q-11 19-7 22Q-4 24 0 21Q4 19 8 21Q12 23 16 20L17 23Q12 26 7 24Q4 22 0 24Q-5 27-9 24Q-12 22-15 24Z"],
      [cream,"M-7-3H-4V6L1 3 2 6Q-5 13-12 6L-11 3-7 6Z"]]],
    trone:["#842a53",[
      [gold,"M-21-6L-11-3-8-11-2-6 0-18 8-6 12-11 15-2 21-6 16 10Q0 16-16 10Z"],
      [cream,"M-16 7Q0 11 16 7L15 10Q0 14-15 10Z"],
      [ice,"M0-9L5-2 0 6-5-2Z"],
      [coral,"M-10-3L-7 0-10 4-13 0Z M11-3L14 0 11 4 8 0Z"],
      [cream,"M-9-11L-8-14-7-11-8-8Z M11-11L12-14 13-11 12-8Z"]]],
    kafkanap:["#754069",[
      [cream,"M-19-11L13-16 19 10-13 16Z"],
      [pink,"M-14-8L10-12 15 7-10 12Z"],
      [coral,"M-12 0Q-14-4-10-5L-8-5-8-8 7-11 9-7Q14-8 14-3L14 3-11 7Z"],
      [ink,"M-7 6L-6 10-8 10-10 6Z M11 3L12 6 10 7 9 4Z M0-7L2-7 3-2 1-2Z"],
      [snow,"M-18 11L-16 15-11 16-15 18-17 22-18 18-22 17-18 15Z"]]],
    kafkuisine:["#7b344f",[
      [pink,"M-10 8L-16-1Q-18-8-12-7L-7-4V-12Q-6-21 3-20Q13-20 14-11L13 7Z"],
      [cream,"M-10 8Q1 10 13 7L13 16Q2 21-10 16Z M3-15L5-10 10-8 5-6 3-1 1-6-4-8 1-10Z"],
      [coral,"M-8 12H-6V16H-8Z M-3 12H-1V17H-3Z M2 12H4V17H2Z M7 11H9V16H7Z"]]],
    kafsetup:["#3f356a",[
      [gold,"M-20-10H12L20-4V10H-20Z"],
      [ink,"M-17-7H11L17-3V7H-17Z"],
      [coral,"M-8-4A5 5 0 1 1-8 6A5 5 0 1 1-8-4Z M1-2H12V1H1Z M1 3H9V5H1Z"],
      [pink,"M-10-13Q0-24 10-13L8-11Q0-20-8-11Z M-6-11Q0-15 6-11L4-9Q0-12-4-9Z"],
      [cream,"M-9-3H-7V-1H-9Z M9 13H14V16H9Z M2 13H6V16H2Z"]]],
    plage:["#246887",[
      [gold,"M-18 14Q-18 5-12 4Q-7-1-2 3Q3 0 8 6Q14 5 16 13Q13 19-17 19Z"],
      [coral,"M-15 13Q-7 12-6 16L-13 16Z M1 11L5 9 8 12 4 14Z"],
      [snow,"M-18-10Q-9-17-2-9Q2-5 4-8Q8-13 20-12Q11-9 10-5Q17-5 20-2Q11-3 5-1Q-1 4-5-2Q-8-7-18-10Z"],
      [ink,"M9-6H11V-4H9Z"],
      [cream,"M-17 4L-15 8-11 9-15 11-17 15-19 11-22 9-19 8Z"]]],
    oasis:["#235d69",[
      [ice,"M-5 18Q0 6-2-5L2-6Q6 5 1 18Z M-2-5Q-14-9-21-1Q-20-14-6-11Q-8-18-14-19Q-3-22 1-12Q6-19 15-18Q10-15 6-10Q17-12 21-2Q12-7 5-4Q13-3 14 6Q8-1 2 0Q-4-1-12 5Q-11-3-2-5Z"],
      [snow,"M-6 17L0 15 10 17 15 21H-15Z M2-10L6-12 13-12 7-9Z M-4-9L-8-10-15-8-8-7Z"],
      [gold,"M11 8L13 11 16 12 13 14 11 17 10 14 6 12 10 11Z"]]],
    erg:["#78504c",[
      [mint,"M-8-7L-14-13-16-11-9-3Z M8-7L14-13 16-11 9-3Z M-11 1L-18 0-19 3-11 5Z M11 1L18 0 19 3 11 5Z M-8 11L-14 17-12 19-5 14Z M8 11L14 17 12 19 5 14Z M-5-12Q-5-19 0-19Q5-19 5-12Z"],
      [ice,"M0-12Q12-12 12 1Q13 15 0 17Q-13 15-12 1Q-12-12 0-12Z"],
      [gold,"M0-7Q8-9 8 2Q8 13 0 14Q-9 13-8 2Q-8-9 0-7Z"],
      [cream,"M-4-4Q-6 0-4 8L-2 9Q-3 3-2-4Z"]]],
    sahara:["#494777",[
      [gold,"M6-19C-20-22-19 12 3 8Q-9-2 6-19Z"],
      [coral,"M-22 12Q-9 4 1 11Q12 15 21 8L18 15Q6 21-3 16Q-11 12-20 17Z"],
      [gold,"M-18 18Q-12 14-3 18Q7 22 16 17L11 23Q1 27-9 22Z"],
      [cream,"M11-11L13-7 18-5 13-3 11 2 9-3 5-5 9-7Z"]]],
    armadillo:["#653848",[
      [gold,"M-18 4L11-12 20 3-10 20Z"],
      [coral,"M-18 4L-9 0-1 14-10 20Z M3-8L11-12 20 3 11 8Z"],
      [cream,"M-1-5L3-7 6-2 11-5 13-1 8 2 11 7 7 9 4 4-1 7-3 3 2 0Z"],
      [pink,"M-22-6L-17-10-15-5-12-2-19 0Z M11-16L17-19 20-12 15-13Z"]]],
    armaville:["#774f38",[
      [gold,"M0-19L5-8 17-11 13 0 20 9 8 11 0 19-8 11-20 9-13 0-17-11-5-8Z"],
      [cream,"M0-13L3-4 12-7 9 1 14 7 5 7 0 13-5 7-14 7-9 1-12-7-3-4Z"],
      [coral,"M0-7L6-1 0 8-6-1Z"],
      [ink,"M-19 14H-9V16H-19Z M9 14H19V16H9Z"]]],
    saloon:["#73364a",[
      [gold,"M-19-11H18V13Q0 20-19 13Z"],
      [cream,"M-16-8H15V11Q0 15-16 11Z"],
      [ink,"M-13-9H-8V3H-13Z M-4-9H1V3H-4Z M8-9H13V3H8Z M-11 4H-9V11H-11Z M-3 4H-1V12H-3Z M6 4H8V11H6Z"],
      [pink,"M-4-17L5-21V-11Q2-8-1-11Q-2-14 2-15V-17L-4-14Z"]]],
    sherif:["#526172",[
      [gold,"M-13-15Q-6-19-1-11Q2-7-1-2L16 10 18 15 14 18 10 15 8 17 4 14 6 11-5 3Q-12 6-17 0Q-22-9-13-15Z M-11-11A5 5 0 1 0-11-1A5 5 0 1 0-11-11Z"],
      [cream,"M-3 0L15 13 14 15-5 2Z"],
      [ice,"M-18 6Q-17 14-8 12L-8 15Q-20 17-21 7Z"],
      [pink,"M12-16L13-12 17-11 13-9 12-5 10-9 6-11 10-12Z"]]],
    armagare:["#2c6076",[
      [snow,"M-19-12H12L18-6V14H-19Z"],
      [ice,"M12-12V-6H18Z M-19-12H12V-8H-19Z M-19 10H18V14H-19Z"],
      [ink,"M-15-2H-10V1H-15Z M-7-2H1V1H-7Z M4-2H8V1H4Z M-15 4H-8V7H-15Z M-5 4H2V7H-5Z"],
      [coral,"M12 2L22 1 16 7 20 7 10 17 13 9H8Z"]]],
    pistes:["#305994",[
      [cream,"M-9-13Q-14-15-8-19Q-4-21 0-16Q4-21 8-19Q14-15 9-13Q4-12 0-14Q-4-12-9-13Z"],
      [gold,"M-16 9L-10 1Q-8-14 0-14Q8-14 10 1L16 9Q0 17-16 9Z"],
      [coral,"M-13 6Q0 11 13 6L16 9Q0 16-16 9Z"],
      [cream,"M-4 14H4Q4 20 0 20Q-4 20-4 14Z M-17-6L-12-4-13-1-19-4Z M13-4L18-7 20-4 14-1Z"]]],
    telesiege:["#4c5184",[
      [cream,"M-19-12L15-17 20 13-14 18Z"],
      [ice,"M-15-9L12-13 15 7-12 11Z"],
      [ink,"M-13 9L-5-7 0 1 5-9 14 5 15 7-12 11Z"],
      [snow,"M-9 1L-5-7-1 0-5-1Z M2-3L5-9 10-2 6-4Z"],
      [gold,"M7 11L13 10 13 12 7 13Z M-15-17L5-21 5-17-15-13Z"]]],
    station:["#286789",[
      [snow,"M-1-20H1V-13L6-17 8-15 1-9V-2L7-5 9-13 12-12 11-7 17-11 19-9 13-5 19-3 18 0 9-2 3 1 9 5 18 3 19 6 13 7 19 11 17 13 11 9 12 15 9 15 7 7 1 4V10L8 16 6 18 1 14V21H-1V14L-6 18-8 16-1 10V4L-7 7-9 15-12 15-11 9-17 13-19 11-13 7-19 6-18 3-9 5-3 1-9-2-18 0-19-3-13-5-19-9-17-11-11-7-12-12-9-13-7-5-1-2V-9L-8-15-6-17-1-13Z"],
      [gold,"M0-4L4 1 0 6-4 1Z"]]],
    chalet:["#683947",[
      [ice,"M10-3Q23-6 20 4Q18 9 10 10V6Q17 5 16 1Q15-1 10 2Z M-14-6H13L11 11Q-1 16-12 11Z"],
      [snow,"M-14-6Q0-10 13-6V-1Q0 2-14-1Z"],
      [mint,"M-11 4L-6 1-2 5 2 1 7 5 11 2V6L7 9 2 6-2 10-6 6-11 8Z"],
      [cream,"M-7-9Q-15-15-7-21L-4-19Q-9-15-4-11Z M3-10Q-3-15 5-19L7-17Q3-14 6-12Z"],
      [gold,"M-17 14Q0 16 17 13L19 17Q1 20-18 17Z"]]],
    piste:["#725349",[
      [gold,"M-12 3Q-22-4-21-19Q-9-17-4-6H4Q9-17 21-19Q22-6 12 3Q8 13 0 15Q-8 13-12 3Z"],
      [pink,"M-13-2Q-18-8-18-15Q-11-12-8-5Z M13-2Q18-8 18-15Q11-12 8-5Z"],
      [cream,"M-11 2Q-4 4 0 9Q4 4 11 2Q7 13 0 15Q-7 13-11 2Z"],
      [ink,"M-9-1L-5 0-6 3-10 2Z M9-1L10 2 6 3 5 0Z M-3 8Q0 6 3 8L0 11Z"],
      [coral,"M-8 15L8 15V18H-8Z"],
      [gold,"M0 16A4 4 0 1 1 0 24A4 4 0 1 1 0 16Z"],
      [ink,"M-2 21H2V22H-2Z"]]],
    lac:["#244b76",[
      [ice,"M-22 1L-13-3-6 0 2-3 10 0 20-2 19 2 10 4 2 1-6 4-13 1-21 5Z M-15 11L-12 8-5 9-1 7 6 9 11 7 16 9 14 12 10 11 6 13-1 11-5 14-12 12-15 14Z"],
      [cream,"M5 5C-9 6-12 22 3 22Q-2 17 5 5Z"],
      [snow,"M-12-14L-10-10-6-8-10-7-12-3-14-7-18-8-14-10Z M9-19L10-15 14-14 10-12 9-8 7-12 3-14 7-15Z"]]],
    sommet:["#515681",[
      [pink,"M-23 13L-12 2-5 9 4-1 22 14 16 19-16 19Z"],
      [snow,"M-15 5L-12 2-7 7-11 6Z M-1 5L4-1 12 6 6 4 3 7Z"],
      [gold,"M1-23L3-14 10-18 6-12 16-10 6-8 10-3 3-6 1 0-1-6-8-3-4-8-14-10-4-12-8-18-1-14Z"],
      [cream,"M1-16L2-12 7-10 2-9 1-5-1-9-6-10-1-12Z"]]]
  };
  const ornamentPaths=new Map();
  function paintOrnament(c,id){
    if(!Object.hasOwn(motifs,id))return;
    const [enamel,motif]=motifs[id];
    function path(d,fill,stroke,width=1){
      let shape=ornamentPaths.get(d);
      if(!shape){shape=new Path2D(d);ornamentPaths.set(d,shape)}
      if(fill){c.fillStyle=fill;c.fill(shape)}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(shape)}
    }
    c.save();
    try{
      c.lineJoin="round";
      c.lineCap="round";
      path("M-1-32C-13-36-5-45 0-44C7-44 10-36 3-32",null,gold,2.4);
      path("M-9-31Q0-34 9-31L10-25H-10Z",gold,ink,1.8);
      path("M-5-30V-27M0-31V-27M5-30V-27",null,"#ac674e",1.3);
      const shine=c.createRadialGradient(-12,-16,1,1,2,35);
      shine.addColorStop(0,"#fff4cd");
      shine.addColorStop(.51,enamel);
      shine.addColorStop(.85,enamel);
      shine.addColorStop(1,"#221830");
      path("M0-29C18-29 32-16 32 1C32 19 18 32 0 32C-18 32-32 19-32 1C-32-16-18-29 0-29Z",shine,ink,2.8);
      path("M0-26C16-26 29-14 29 1C29 17 16 29 0 29C-16 29-29 17-29 1C-29-14-16-26 0-26Z",null,"#ffe9b680",1.3);
      path("M-24-7Q-22-17-12-21M19 18L22 14",null,"#fff2dcba",1.8);
      for(const [fill,d] of motif)path(d,fill,"#201b3f44",.75);
    }finally{c.restore()}
  }
  function ornament(a,id,elapsed){
    if(!(elapsed>=0&&elapsed<3.6)||!editions[id])return;
    const [,x,y]=editions[id];
    const show=Math.min(1,elapsed*3,(3.6-elapsed)*2);
    a.local(x,y+24*(1-show)-6*Math.sin(elapsed*3),.12*Math.sin(elapsed*4),show,()=>{
      a.halo(0,0,80,"#ffdd7999");
      paintOrnament(a.c,id);
      for(let j=0;j<5;j++){
        const angle=j*1.257+elapsed*.5,d=44+5*Math.sin(elapsed*4+j);
        a.gleam(Math.cos(angle)*d,Math.sin(angle)*d,5);
      }
    });
  }
  let running,owner="",book={};
  let listener,shown;
  const entry=({id,title,solo,duo})=>({id,title,solo,duo,ornament:editions[id]?.[0],mask:book[id]|0});
  function onScene(fn){
    listener=fn;
    const script=scripts.get(running?.id);
    if(script)listener(entry(script));
  }
  function register(id,title,solo,duo,paint,replace=false){
    scripts.set(id,{id,title,solo,duo,paint,replace});
  }
  function cue(id,key,actor,value){
    if(!scripts.has(id)||pending.length>=64)return;
    pending.push({id,key,actor,value});
  }
  function draw(map,people,t,me,quiet,art){
    const id=map.id,script=scripts.get(id);
    if(!running||id!==running.id||running.map!==map||running.me!==me||t<running.last||t-running.last>10){
      running={id,map,me,last:t,start:t,prev:new WeakMap(),data:{},marks:new Map(),locks:new Map()};
    }
    const s=running;
    s.last=t;
    if(!script){pending.length=0;return false}
    const who=me?.id?String(me.id):"";
    if(owner!==who){
      owner=who;book={};shown=null;
      try{const saved=JSON.parse(localStorage.getItem("kaf-scenes-"+owner));if(saved&&typeof saved==="object"&&!Array.isArray(saved))book=saved}catch{}
    }
    if(listener&&me&&shown!==s){shown=s;listener(entry(script))}
    const events=pending.splice(0).filter(e=>e.id===id);
    const changed=[];
    for(const p of people){
      const b=p.body, old=s.prev.get(p);
      const now={x:b.x,y:b.y,land:b.landed,bounce:b.bounced,sit:b.sit,dance:b.dance,swim:b.swim,
        use:!!(b.k&WorldPhysics.KEY.down),gesture:p.gesture?.at,ground:b.ground,still:old?.still??t};
      if(!old||Math.abs(b.vx)>6||Math.abs(b.vy)>6||Math.abs(old.x-b.x)>2)now.still=t;
      s.prev.set(p,now);
      if(!old)continue;
      changed.push({p,b,x:b.x,y:b.y,old,still:t-now.still,
        hit:old.land!==now.land||old.bounce!==now.bounce,down:now.use&&!old.use,seat:now.sit&&!old.sit,
        dive:now.swim&&!old.swim,step:now.dance&&!old.dance,
        gesture:p.gesture&&p.gesture.at!==old.gesture?p.gesture.g:-1});
    }
    const age=key=>t-(s.marks.get(key)?.time??-Infinity);
    const actor=key=>s.marks.get(key)?.p;
    const mark=(key,p,lock=0)=>{
      if(age(key)<lock)return false;
      s.marks.set(key,{time:t,p});return true;
    };
    function complete(p,q){
      if(!p||!owner||(!p.isMe&&!q?.isMe))return;
      const group=q&&q.id!==p.id;
      const flag=(art.winter?4:1)*(group?2:1);
      const mask=Number(book[id])||0;
      if(mask&flag)return;
      book[id]=mask|flag;
      if(art.winter&&editions[id]){
        if(!(mask&12))window.WorldCarnet?.object("noel-"+id,editions[id][0],id,"Décoration de Noël · "+script.title);
        s.decoration=t;
      }
      listener?.(entry(script),group?"duo":"solo");
      try{localStorage.setItem("kaf-scenes-"+owner,JSON.stringify(book))}catch{}
    }
    const act=(p,lock=2,partner=null)=>{
      const group=partner&&p&&partner.id!==p.id;
      const key=group?"duo":"solo";
      // Le délai concerne le dessin partagé. Chaque joueur garde sa propre découverte.
      complete(p,partner);
      if(!mark(key,p,lock))return false;
      if(group)s.data.partner=partner;
      return true;
    };
    const f={id,map,people,me,t,elapsed:t-s.start,d:s.data,events,changed,age,actor,mark,act,
      near:(x,y,r=70,h=85)=>people.filter(p=>Math.abs(p.body.x-x)<=r&&Math.abs(p.body.y-y)<=h),
      other:(p,fn)=>people.find(q=>q.id!==p.id&&fn(q.body,q)),quiet};
    art.c.save();
    try{
      script.paint(f,art);
      if(art.winter&&!quiet&&s.decoration!==undefined)ornament(art,id,t-s.decoration);
    }finally{art.c.restore()}
    return script.replace;
  }
  function list(){return Array.from(scripts.values(),entry)}
  function status(){return running?{id:running.id,marks:Array.from(running.marks.keys())}:null}
  window.KafRecits=Object.freeze({onScene,register,cue,draw,list,status,paintOrnament});
})();
