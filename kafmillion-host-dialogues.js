(() => {
  "use strict";

  window.KAFMILLION_HOST = Object.freeze({
    name: "MR SKYJAMES",
    typewriter: true,
    typewriterDelay: 12,
    assets: {
      menu: ["/assets/games/kafmillion-media/menu.png"],
      idle: ["/assets/games/kafmillion-media/presenter/01_pointe_camera.png", "/assets/games/kafmillion-media/presenter/02_pouce_leve_casque.png", "/assets/games/kafmillion-media/presenter/06_pointe_sur_le_cote.png"],
      intro: ["/assets/games/kafmillion-media/presenter/01_pointe_camera.png", "/assets/games/kafmillion-media/presenter/06_pointe_sur_le_cote.png", "/assets/games/kafmillion-media/presenter/14_surprise.png"],
      asking: ["/assets/games/kafmillion-media/question.png", "/assets/games/kafmillion-media/presenter/04_reflexion.png", "/assets/games/kafmillion-media/presenter/13_tasse.png", "/assets/games/kafmillion-media/presenter/15_idee_tempe.png"],
      waiting: ["/assets/games/kafmillion-media/attentereponse.png", "/assets/games/kafmillion-media/presenter/13_tasse.png", "/assets/games/kafmillion-media/presenter/04_reflexion.png", "/assets/games/kafmillion-media/presenter/11_chut.png"],
      suspense: ["/assets/games/kafmillion-media/presenter/11_chut.png", "/assets/games/kafmillion-media/presenter/05_machiavelique.png", "/assets/games/kafmillion-media/presenter/14_surprise.png"],
      correct: ["/assets/games/kafmillion-media/bravo.png", "/assets/games/kafmillion-media/presenter/09_pouce_simple.png", "/assets/games/kafmillion-media/presenter/02_pouce_leve_casque.png", "/assets/games/kafmillion-media/presenter/10_double_pouce.png"],
      wrong: ["/assets/games/kafmillion-media/tromper.png", "/assets/games/kafmillion-media/presenter/07_stop.png", "/assets/games/kafmillion-media/presenter/05_machiavelique.png", "/assets/games/kafmillion-media/presenter/11_chut.png"],
      milestone: ["/assets/games/kafmillion-media/bravo.png", "/assets/games/kafmillion-media/presenter/10_double_pouce.png", "/assets/games/kafmillion-media/presenter/08_argent.png", "/assets/games/kafmillion-media/presenter/12_coeur_mains.png"],
      lifeline: ["/assets/games/kafmillion-media/presenter/15_idee_tempe.png", "/assets/games/kafmillion-media/presenter/03_ajuste_casque.png", "/assets/games/kafmillion-media/presenter/16_lunettes.png"],
      fifty: ["/assets/games/kafmillion-media/presenter/15_idee_tempe.png", "/assets/games/kafmillion-media/presenter/06_pointe_sur_le_cote.png"],
      phone: ["/assets/games/kafmillion-media/presenter/03_ajuste_casque.png", "/assets/games/kafmillion-media/presenter/12_coeur_mains.png"],
      audience: ["/assets/games/kafmillion-media/presenter/16_lunettes.png", "/assets/games/kafmillion-media/presenter/14_surprise.png", "/assets/games/kafmillion-media/presenter/13_tasse.png"],
      finalQuestion: ["/assets/games/kafmillion-media/presenter/14_surprise.png", "/assets/games/kafmillion-media/presenter/05_machiavelique.png", "/assets/games/kafmillion-media/presenter/11_chut.png"],
      victory: ["/assets/games/kafmillion-media/bravo.png", "/assets/games/kafmillion-media/presenter/17_victoire.png", "/assets/games/kafmillion-media/presenter/12_coeur_mains.png", "/assets/games/kafmillion-media/presenter/10_double_pouce.png"],
      quit: ["/assets/games/kafmillion-media/presenter/08_argent.png", "/assets/games/kafmillion-media/presenter/12_coeur_mains.png", "/assets/games/kafmillion-media/presenter/02_pouce_leve_casque.png"],
    },
    dialogues: {
      menu: [
        "Le plateau est prêt. Quand tu veux.",
        "Quinze questions. Mille Kafpoints. Une seule kafouille à la fois.",
        "Les lumières sont allumées. À toi d'entrer sur le plateau.",
      ],
      intro: [
        "Bonsoir et bienvenue dans Qui veut gagner des Kafpoints !",
        "Ce soir, 1 000 Kafpoints sont en jeu.",
        "Installe-toi. La partie va commencer.",
      ],
      easyQuestion: [
        "On commence tranquillement.",
        "Pour l'instant, rien de bien méchant… normalement.",
        "Voyons si tu connais celle-ci.",
        "Voici ta prochaine question.",
      ],
      mediumQuestion: [
        "Nous entrons dans une autre partie du jeu.",
        "Réfléchis bien. Chaque choix commence à compter.",
        "Là, ça devient sérieux.",
        "Prends ton temps avant de répondre.",
      ],
      hardQuestion: [
        "À partir de maintenant, chaque erreur peut coûter cher.",
        "Le plateau se tait. Cette question mérite toute ton attention.",
        "Tu joues maintenant pour {amount} Kafpoints.",
        "Nous approchons du sommet.",
      ],
      finalQuestion: [
        "Nous y sommes.",
        "Une seule question te sépare des 1 000 Kafpoints.",
        "Toute la salle retient son souffle.",
      ],
      answerSelected: [
        "Tu pars donc sur {selectedAnswer}…",
        "Tu sembles plutôt sûr de toi.",
        "Réfléchis bien. Après validation, impossible de revenir en arrière.",
        "C'est votre dernière kafouille ?",
      ],
      suspense: [
        "Le choix est fait.",
        "Voyons maintenant si tu as raison.",
        "Il n'est désormais plus possible de revenir en arrière.",
        "Le plateau attend la réponse…",
      ],
      correct: [
        "C'est la bonne réponse !",
        "Exactement ! Tu continues ton parcours.",
        "Très belle réponse !",
        "Les Kafpoints commencent à s'accumuler.",
      ],
      wrong: [
        "Malheureusement… ce n'était pas la bonne réponse.",
        "La partie s'arrête ici.",
        "La bonne réponse était ailleurs.",
        "Tu étais pourtant si proche…",
      ],
      milestone: [
        "Félicitations ! Ce palier est désormais sécurisé.",
        "Quoi qu'il arrive maintenant, ces Kafpoints sont à toi.",
        "Palier atteint. Ceux-là, personne ne pourra te les enlever.",
      ],
      fiftyFifty: [
        "On va enlever deux mauvaises réponses.",
        "Ordinateur, retire-nous deux propositions inutiles.",
      ],
      fiftyDone: [
        "Il ne t'en reste plus que deux.",
        "Deux réponses ont disparu. À toi de jouer.",
      ],
      phoneAFriend: [
        "Espérons que ton ami connaisse la réponse…",
        "La ligne sonne. Faisons confiance à la kommu.",
      ],
      audience: [
        "Demandons l'avis du public.",
        "La kommu des bobots va se prononcer.",
      ],
      audienceDone: [
        "Voilà ce qu'en pense le public.",
        "Le public a parlé. À toi de décider.",
      ],
      changeAnswer: [
        "Tu as encore le droit de changer.",
        "Prends le temps de choisir. La pyramide ne bouge pas.",
      ],
      quit: [
        "Bravo pour ce parcours !",
        "Excellent candidat. Tu repars avec {amount} Kafpoints bien mérités.",
        "Tu as très bien joué. Le plateau te félicite pour ce parcours.",
        "Belle partie ! Tu peux être fier de tes réponses.",
      ],
      victory: [
        "Incroyable ! Tu es allé jusqu'au bout !",
        "Tu viens de remporter les 1 000 Kafpoints !",
        "Le sommet est à toi. Quelle partie !",
      ],
      defeat: [
        "La partie s'arrête ici, mais le plateau se souviendra de ton passage.",
        "Tu repars avec {safeAmount} Kafpoints.",
      ],
    },
  });
})();
